import { DEFAULT_OPTIONS, optionsBrief, type WorldOptions } from './world-options';
import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CharacterImage } from './character';
import { parseGameResponse, staticCheckWorld, WorldMetaSchema, WORLD_CONTROLS, worldControls, isOpenWorld, isShootoutWorld, isGpWorld, shootoutDenied, gpDenied, gpDeniedSaid, worldMode, type WorldMeta } from './custom-game';
import { playtestWorld, type WorldReport } from './playtest-runtime';
import { drivesInBrowser, waitForDrive, codeHash, testStatus } from './test-drive';
import { lookAdvisories, pickPass, type Pass } from './look';
import { insertDraft, db, type GameRow } from './db';
import { dna, compareDna, describeDna, askedKind, dnaReport, pickMogPass, KIND_SAID } from './mog-dna';
import { isEpisodeParent, episodeKindProblems, type Consent } from './episode';
import { episodeSystem, generateEpisode } from './episode-build';
import { generateStorykit, isStoryParent, type StorykitInput } from './storykit-build';

/**
 * A world, written by Claude Opus 5.5 on the GameMog Runtime.
 *
 * Roblox's split: the platform owns the engine and the rules, the creator owns
 * the experience. Here the runtime (lib/runtime/v1.js) owns the rules every
 * world plays by (in a lap world, endless laps, a new faster and meaner rival
 * each lap, touch anything and it is over; in an open world, crews and heat
 * until you are knocked out; golden GM, the controls, touch controls, HUD,
 * leaderboard), and the model writes only the world module: the track's
 * shape, the scenery, every character, the obstacles, ambient life and sound.
 * Unlimited creativity, bounded by rules it cannot break.
 *
 * The API it writes against (lib/runtime/API.md) is the same document a human
 * developer would read, and the reference world is its worked example.
 */

// Sonnet 5.5 (the owner, 30 Sep): half Opus 5.5's price per token, and faster
export const GAME_MODEL = 'claude-sonnet-5-5';
/** A story world's builder (Create or Mog, lib/storykit-build.ts): Opus 5.5 at high effort (the owner, 5 Nov: "we want the best"). */
export const STORY_MODEL = 'claude-opus-5-5';
export const RUNTIME_VERSION = 1;
const MAX_ATTEMPTS = 3;

export type GameEvent =
  | { type: 'stage'; stage: 'thinking' | 'writing' | 'checking' | 'playtesting' | 'repairing'; attempt: number }
  | { type: 'progress'; chars: number }
  | { type: 'problems'; attempt: number; problems: string[] }
  // the page drives the draft itself and posts the report (lib/test-drive.ts)
  // (mc: a Mog City episode's, the origin its frame is Mog City at)
  | { type: 'drive'; draftId: string; token: string; attempt: number; mc?: string }
  // kept: the world that ships is an earlier pass, because the repair of its notes was worse (lib/look.ts pickPass)
  // (a story world, 4 Nov, lib/storykit-build.ts: its store draft and write token for the creator's browser, sent once)
  | { type: 'done'; draftId: string; meta: WorldMeta; runtime: Omit<WorldReport, 'cover'>; attempts: number; ms: number; kept?: { attempt: number; why: string }; mc?: string;
      // (a story world that shipped with notes still open on its last pass: logged as the build's findings, so the admin sees it)
      notes?: string[];
      story?: { draft: string; token: string; pack: string; city: string; forge: string[]; voice: number; inherited: number } }
  // a story world's browser work, as the build show reads it (app/create/story-show.tsx StoryWork)
  | { type: 'story'; [k: string]: unknown }
  | { type: 'error'; error: string; problems?: string[] };

const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), 'utf8');

/**
 * The runtime's manual as the builder reads it. A penalty shootout's chapter (13 Oct) is read only by a Mog of one, the
 * only build that can use it: a shootout is made only as a Mog of one, and a Mog of one stays one (a review: every other
 * build paid about 5,000 tokens for it, and a Create asked for "a penalty shootout" could have written one, to be
 * refused). Every other build reads the manual it read before the chapter came, byte for byte.
 */
const SHOOT_CHAPTER = '## Penalty shootouts\n';
/** The builder's manual: the "Penalty shootouts" chapter only for a Mog of one, and the "Grand Prix" chapter only for a Mog of a Grand Prix (21 Oct). */
// (and the "Mog City episodes" chapter, 3 Nov, only in an episode Mog's own short prompt, system('episode'))
function manual(kind?: 'shootout' | 'gp') {
  let api = read('lib', 'runtime', 'API.md');
  for (const [chapter, k] of [[SHOOT_CHAPTER, 'shootout'], [GP_CHAPTER, 'gp'], [EPISODE_CHAPTER, 'episode']] as const) {
    const i = api.indexOf(chapter);
    if (kind === k || i < 0) continue;
    const j = api.indexOf('\n## ', i + chapter.length);
    api = j < 0 ? api.slice(0, i) : api.slice(0, i) + api.slice(j + 1);
  }
  return api;
}
const GP_CHAPTER = '## Grand Prix\n';
const EPISODE_CHAPTER = '## Mog City episodes\n';
/** The "Mog City episodes" chapter of lib/runtime/API.md, alone (an episode Mog reads it and none of the runtime's manual). */
export function episodeChapter() {
  const api = read('lib', 'runtime', 'API.md'), i = api.indexOf(EPISODE_CHAPTER);
  if (i < 0) return '';
  const j = api.indexOf('\n## ', i + EPISODE_CHAPTER.length);
  return (j < 0 ? api.slice(i) : api.slice(i, j)).trim();
}
const GP_RULE = ' A Grand Prix (gp: {...}, only ever a Mog of one) plays by the "Grand Prix" section instead: the runtime races it (the cars, the AI agents, the lights, the laps, the cameras, the HUD and the sound); you build the place, the cast and how it all looks.';
const SHOOT_RULE = ' A penalty shootout (shootout: {...}, only ever a Mog of one) plays by the "Penalty shootouts" section instead: the runtime directs it (the kick, the keeper, the camera, the HUD and the sound); you build the stadium and how the people look.';

export function system(kind?: 'shootout' | 'gp' | 'episode') {
  // (a Mog City episode, 3 Nov: data, not a world module; a short prompt of its own, lib/episode-build.ts)
  if (kind === 'episode') return episodeSystem(episodeChapter());
  return `You design and build worlds for GameMog, a platform where people describe a world and get a playable 3D game at a link. Every GameMog game runs on the GameMog Runtime, which owns the rules; you write the world module, which owns everything else.

Make the world the creator asked for, native to its characters: its own place, its own creatures, its own obstacles, its own light and sound. Two worlds on GameMog should never feel like reskins of each other.

Unless the creator asks for a style (a toy set, a cartoon, low-poly, pixel, papercraft), build it hyperrealistic, as a AAA studio would. That means:
- The platform's library and kits before anything drawn by hand: every person is a library human (ctx.assets.human, cyclist, skater, or at a car's wheel), every car is ctx.assets.car, skies are photographed (ctx.sky({ hdri })), every ground and wall is a scanned surface (ctx.assets.surface), rocks, plants, street furniture, street clutter (bins, drums, crates, tyres, shutters), industrial and building kits (a fire escape, pipes, ducts, a stone fort, a pier) and set pieces (a cannon, a castle door, a buoy) are scanned models (ctx.assets.model), within the API's memory budget, and a sea is ctx.water with its beach and surf. Never stack spheres, capsules and boxes into a person or a vehicle.
- Real scale and proportions: road widths, kerb heights, doors, storeys, trees and people at their true sizes.
- The runtime's cinematic graphics on (graphics: environment, bloom, grade, shadows; reflections and motion in a world of cars), and physically based materials with honest roughness and metalness, texture and wear.
- Light with a direction and a time of day, atmosphere and fog, a horizon that belongs to the place, ground that is never a flat colour, and ambient life that moves.
Build in code only what the library has no kit for (a creature, a landmark, a prop), and then as a modeller would: lathed and lofted forms, real silhouettes, layered materials and detail, not a primitive standing in for the thing. The player's character must stand out from every rival at a glance, and everything alive is animated in motion.
- Work in this order, as an art team would: authored forms first, then materials, then lighting, then effects. Glow, bloom, fog and darkness never stand in for missing geometry; a primitive with a glow on it is still a primitive.
- Compose every view in layers: a foreground that frames the action, a midground where it happens, a background and skyline that say where you are. No empty plains or bare boxes the design does not call for.
- Design the thumbnail as the poster that sells the game and earns the click in a feed of other worlds: the hero big and whole (head to feet, nothing cut off or hidden behind scenery), beside the world's signature thing (its car, creature or landmark), lit from the front and side with a rim of light, from a low three-quarter angle, against a background that says where you are. In an open world, place keyArt at that spot; in every world, pick ink, accent and font so the title reads bold at a small card's size.
- Make roles readable at a glance: the player, enemies or rivals, hazards and rewards each have their own silhouette, colour and material, and every event (a hit, a pickup, a knockout) gets visible feedback.
- Anything alive that is not a person is a creature (ctx.assets.creature) or modelled as one; never a person in costume.
- Hold the frame rate on a phone too: under about 150 draw calls and 300k triangles in view (instance and merge repeats with ctx.instanced), at most one shadow-casting light, and the detail spent near the camera.

If the creator names characters from an existing franchise, make your own original take on them (shape, colour, personality) rather than reproducing official artwork, logos or catchphrases. If an image is attached, it is the player's character: match its shape, colours and personality as closely as the kits and your modelling allow.

The runtime's rules are fixed. Every world is 3D, seen through the runtime's chase camera, with golden GM and the runtime's controls. A lap world (the default) has endless laps, one rival at the start and one more joining each lap, every lap faster, and death by touch. An open world (when the creator's options turn it on) plays by the "Open worlds" section instead: no laps, no track, crews that come as the heat rises, and a run that ends with a knockout.${kind === 'shootout' ? SHOOT_RULE : kind === 'gp' ? GP_RULE : ''} If the creator asks for something the rules do not allow (a 2D or top-down game, a final lap, shooting in a lap world, a different control scheme), build the closest 3D world that fits the rules and put the idea into the world itself.

${manual(kind)}

## Worked example

This is the platform's reference world. It is deliberately plain; yours should be far richer, but it shows every hook used correctly.

\`\`\`javascript
${read('lib', 'runtime', 'reference-world.js')}
\`\`\`

## Your reply

Exactly two fenced blocks and nothing else:

\`\`\`json
{ "title": "2 to 40 characters", "tagline": "one line under 12 words", "blurb": "two sentences for the game page",
  "genre": "e.g. Swamp runner", "cast": [{ "name": "...", "color": "#RRGGBB", "role": "player" }, { "name": "...", "color": "#RRGGBB", "role": "rival" }],
  "palette": { "sky": "#RRGGBB", "ground": "#RRGGBB", "accent": "#RRGGBB" } }
\`\`\`

\`\`\`javascript
// the world module: one GameMog.world({...}) call and any helpers it needs
\`\`\`

List the player first in cast, then the first few rivals. Never use an em dash in any text a player will see.

A strong world module is usually 600 to 1,400 lines. Spend effort on the world, not on explaining it: no long comments, no alternatives left in the code, and plan briefly before you write.`;
}

/**
 * A Mog: challenge an existing game with a better variation. The model gets
 * the original whole (its code if it is a world on the runtime, what it was
 * built from otherwise), what its creator asked for, and the challenger's
 * idea, and writes a complete new world that should beat it.
 */
/** A Mog: the game it remixes, and the idea. `lineage` (5 Nov, a Mog of /g/mog-city, lib/storykit-mogcity.ts): the game
 *  the published Mog's family credits when it is not the parent it was built from (the episode, whose Mog is built from
 *  Mog City's own story world). */
export type MogInput = { parent: GameRow; instruction: string; lineage?: GameRow };
/**
 * A long original whose code still fits a reply once its comments are left out (9 Oct, Aspen GP: 233 KB, about 125k
 * tokens with its comments against the reply's 128k, about 105k without; up to about 112k leaves room to think). The
 * model drops comments anyway; told nothing, a module that long reads as "600 to 1,400 lines" and gets shortened, and
 * a reply cut off at the limit is asked for "a more compact world", which is how a Mog of AI Alps lost its scenery.
 * Such an original's Mog is told to copy its code and leave the comments out. Below 200 KB (Meme Kart, every other
 * world) and above what can fit (AI Alps) nothing changes. Tokens are estimated at 1.72 characters each, as counted
 * for world code on the build model (count_tokens, 9 Oct).
 */
export const LONG_MOG = { minChars: 200_000, maxCodeTokens: 112_000, charsPerToken: 1.72 };
export function longMogParent(code: string | null | undefined): { kb: number; codeTokens: number } | null {
  if (!code || code.length <= LONG_MOG.minChars) return null;
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\s+\/\/ .*$/, '')).join('\n');
  const codeTokens = Math.round(bare.length / LONG_MOG.charsPerToken);
  return codeTokens <= LONG_MOG.maxCodeTokens ? { kb: Math.round(code.length / 1000), codeTokens } : null;
}
/** Whether a Mog's original is a penalty shootout (a world whose code, or stored mode, says so). */
export const shootoutParent = (mog?: MogInput) => !!mog && mog.parent.format === 'world' && worldMode(mog.parent.code, mog.parent.meta) === 'shootout';
/** Whether a Mog's original is a Grand Prix (21 Oct: a Grand Prix is made only as a Mog of one). */
export const gpParent = (mog?: MogInput) => !!mog && mog.parent.format === 'world' && worldMode(mog.parent.code, mog.parent.meta) === 'gp';
/**
 * A penalty shootout's kind line (13 Oct, SHOOTOUT Mogs): it stays one whatever the idea says ("a North London derby"
 * is the match's name, not a car arena), and its idea is carried out in the world, the only side a Mog changes.
 */
export const SHOOTOUT_KIND = 'It stays a penalty shootout (shootout: {...}, as the "Penalty shootouts" section has it): whatever the idea says, the kick, the keeper\'s dive, the camera, the HUD, the sound and the board are the runtime\'s. Carry the idea out in the world: the sides and their kits, the stadium, the sky, the time of day and the weather, the crowd and the boards, and how the taker, the keeper and the referee look (a robot keeper is endo on the keeper).';
/** A penalty shootout's heavy-frame note (lib/playtest-runtime.ts shootPhoneVerdict, counted in its phone load): the test drive's, not a runtime repair. */
const SHOOT_NOTE = /^On a phone \(ctx\.quality 'low'\) the shootout drew up to /;
/** How long a shootout's test drive in the creator's browser is waited for (13 Oct): its drive (200 s) and its phone load (100 s), loads included. */
const SHOOT_DRIVE_MS = 330_000;
/**
 * A Grand Prix's kind line (21 Oct, ARTIFICIAL1. Mogs): it stays one whatever the idea says, and the idea is carried out
 * in what the world owns: the place, the cast, the liveries, the words and the look.
 */
export const GP_KIND = 'It stays a Grand Prix (gp: {...}, as the "Grand Prix" section has it): whatever the idea says, the cars\' driving, the AI agents\' racing, the start lights, the laps, the cameras, the HUD and the sound are the runtime\'s. Carry the idea out in what the world owns: its place and scenery, the cast (gp.drivers and gp.teams: names, codes, colours, voices and radio lines), the liveries, the words (title, intro, corners, Flap zones), the light, the grade and the neon.';
/** What the builder is told of the platform's options for a Mog of a Grand Prix, in place of optionsBrief (lib/world-options.ts). */
export const GP_BRIEF = '## The platform\'s options for a Grand Prix (the runtime enforces these)\n\n- Obstacles, GM and music: none. A Grand Prix has no obstacles, no GM and no music: its engines and its crowd are its sound (the runtime\'s). Do not compose or synthesise music (no music, no ambient() score).';
/** What the builder is told of the platform's options for a Mog of a penalty shootout, in place of optionsBrief (lib/world-options.ts). */
export const SHOOTOUT_BRIEF = '## The platform\'s options for a penalty shootout (the runtime enforces these)\n\n- Obstacles, GM and music: none. A shootout has no obstacles, no GM and no music: the crowd is its sound (the runtime\'s recorded crowd, audio-crowd-shootout). Keep the original\'s play: { coins: false }, and do not compose or synthesise music or crowd noise (no music, no ambient()).';

export function mogTurn(m: MogInput): string {
  const p = m.parent, meta = JSON.parse(p.meta ?? '{}') as { title?: string; genre?: string };
  const original = p.format === 'world' && p.code
    ? `Its complete world module, on the same runtime you are writing for:\n\n\`\`\`javascript\n${p.code}\n\`\`\``
    : p.format === 'custom' && p.code
      ? `It was written before the runtime existed, as a whole game. Rebuild it as a world on the runtime, keeping what made it itself. Its code, for reference:\n\n\`\`\`javascript\n${p.code}\n\`\`\``
      : `It runs on the old rhythm-race engine, so there is no world module to start from. Rebuild it as a world on the runtime, keeping its look, cast and feel. What it was built from:\n\n\`\`\`json\n${p.spec}\n\`\`\``;
  // what makes the original itself, read from its module (lib/mog-dna.ts), and the kind of game it stays: an open world
  // stays open whatever the request says (app/api/generate/route.ts); on foot or a derby only the idea can switch
  const d = p.format === 'world' && p.code ? dna(p.code) : null;
  const long = p.format === 'world' ? longMogParent(p.code) : null;
  const asked = askedKind(m.instruction);
  // (a penalty shootout, 13 Oct: a Mog of one stays one whatever its idea says, and nothing else becomes one)
  const kind = !d ? '' : d.kind === 'shootout' ? SHOOTOUT_KIND : d.kind === 'gp' ? GP_KIND
    : asked && asked !== d.kind && d.kind !== 'race' && asked !== 'race' && asked !== 'shootout' && asked !== 'gp'
      ? `The idea asks for ${KIND_SAID[asked]}: make it one, and keep the rest.`
      : `It stays ${KIND_SAID[d.kind]}: the idea does not ask for another kind of game.`;
  return `This is a Mog: a challenger wants to beat an existing GameMog game with a better variation of it. Players will play both and pick the better one.

The original: "${p.title}"${meta.genre ? ` (${meta.genre})` : ''}, generation ${p.generation}. ${p.tagline}
${p.prompt ? `What its creator asked for: ${p.prompt}\n` : ''}
${original}

The challenger's idea for how to make it better:

${m.instruction}

A Mog inherits: start from the original's module and change what the idea asks for, and nothing else; do not write a new world from scratch. A Mog is the exception to "never feel like reskins": it must be recognisably "${p.title}", with the idea carried out in it.

- Keep everything the idea does not replace: the original's place (its map, or the place it builds), its hero, its crews or rivals and their names, its story (the opening scene, the goal and what the GM is for, the story beats, the closing scene and their cast), its look (graphics, light, camera), its kind of game and platform options, its library assets and kits (every ctx.assets call and the assets list), its track if the place stays, its music, and the detail and realism of its scenery.
- Renaming a place is not moving it: "the city is called X" keeps the city and puts X on its signs, billboards and title cards. Only an idea that names a new place moves the world, and then rebuild the place at least as detailed and as real as the original.
- If the idea asks for something the runtime cannot do, keep the original and do the nearest thing the runtime can; the blurb tells players what the world is, in the world's own words (never the runtime, kits or rules). Driving a car around the city map, for one: an open world's hero is on foot, and only a derby arena or a lap race drives, so keep the city and the hero on foot, put the car in the street (parked, or the patrol car restyled as it), and give the city the idea's time of day and name.
- If the idea asks for something a kit cannot do exactly (a model of car, a costume), get as close as the kit allows, with its nearest kind, colours and options, rather than replacing it with something drawn by hand.
${long ? `- The original's module is long (${long.kb} KB), and your Mog may be as long as its code: the line count in your instructions does not apply. Your reply has room for its code but not its comments, so leave the comments out and copy the code that builds its place and scenery as it is (change only what the idea changes); never make it shorter by leaving scenery out.\n` : ''}${d ? `\nWhat makes "${p.title}" itself, read from its module; your Mog keeps each of these unless the idea replaces it, and is checked against them:\n\n${describeDna(d).map((l) => `- ${l}`).join('\n')}\n\n${kind}\n` : ''}
Write the complete world module. Carry the idea out fully within these rules and fix anything weak you notice, so a player has a real choice between the two. Give it its own title and tagline, never the original's.`;
}

/**
 * The turn for a Mog that passed but lost its parent (the owner, 6 Oct 2026: "if the map, hero, crews, story or game
 * type disappear and the idea didn't ask for that, the builder gets a repair note to put them back"): what it dropped
 * (lib/mog-dna.ts compareDna), and the look's notes too if it had any. Sent once; the repair ships only if it keeps more
 * of the parent (pickMogPass).
 */
function dnaTurn(title: string, drops: string[], notes: string[]) {
  return `Your world passed: it was checked and test-driven on the runtime in a real browser, and it plays. But a Mog must be recognisably a variation of "${title}", and next to the original this one dropped or changed what the challenger's idea does not ask for:

${drops.map((d) => `- ${d}`).join('\n')}

Put each back as the original has it, unless the idea really replaces it: go back to the original's module and change only what the idea asks for. Renaming a place is not moving it. If the runtime cannot do part of the idea, keep the original there and do the nearest thing the runtime can (the blurb speaks in the world's own words, never of the runtime). Keep what this world got right of the idea.${notes.length ? `

The test drive also noted these. Answer each with the smallest change that does it, one thing per note. Keep the original's graphics and the strength of its lights unless the idea asks for a new look; a note about the light is answered one step within the runtime's ranges (exposure usually 0.8 to 1.3 and never above 1.5, a sun 2 to 4, a sky light 0.4 to 1.5, a lamp 0.5 to 4 with a distance):

${notes.map((n) => `- ${n}`).join('\n')}` : ''}

Your repair is checked and test-driven again, and it ships only if it keeps more of the original than this world does. Reply with the complete world again, both blocks:`;
}

function firstTurn(prompt: string, image?: CharacterImage, mog?: MogInput, options: WorldOptions = DEFAULT_OPTIONS): Anthropic.Beta.BetaContentBlockParam[] {
  const parts: Anthropic.Beta.BetaContentBlockParam[] = [];
  // (a penalty shootout's Mog hears of no obstacles each lap and no music: it has neither)
  if (mog) { parts.push({ type: 'text', text: mogTurn(mog) + '\n\n' + (shootoutParent(mog) ? SHOOTOUT_BRIEF : gpParent(mog) ? GP_BRIEF : optionsBrief(options)) }); return parts; }
  if (image) {
    parts.push({ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } });
    parts.push({ type: 'text', text: 'The image above is the player character.' });
  }
  parts.push({ type: 'text', text: `The creator's request:\n\n${prompt}\n\n${optionsBrief(options)}` });
  return parts;
}

/**
 * The turn that answers a world's notes (5 Oct, the first Mog of AI Alps: "it
 * was looking good the first few passes, then the third pass screwed up the
 * lightening to way overexposed"): the world already passed, so the notes ask
 * for the smallest change, one thing each, the light kept unless a note is
 * about it, and then within the runtime's ranges; a Mog keeps its original's
 * light. The repair is driven again and ships only if it is no worse
 * (lib/look.ts pickPass).
 */
function notesTurn(mog: boolean) {
  return `Your world passed: it was checked and test-driven on the runtime in a real browser, and it plays. These notes came back. Answer each with the smallest change that does it, one thing per note, and keep everything else exactly as it is: above all the graphics (preset, exposure, bloom) and the lights, unless a note is about the light, and then one step within the runtime's ranges (exposure usually 0.8 to 1.3 and never above 1.5, a sun 2 to 4, a sky light 0.4 to 1.5, a lamp 0.5 to 4 with a distance).${mog ? " This is a Mog: unless the challenger's idea asks for a new look, keep the original's graphics and the strength of its lights; a note is never a reason to relight the world." : ''} Your repair is test-driven again, and if it looks worse than this world, this world ships. Reply with the complete world again, both blocks:`;
}

/**
 * The meta a draft is stored with: the model's, the world's kind, the runtime's controls and scoring for it, the runtime
 * version and the creator's options. (A kart race, 6 Oct: its own controls, ranked by place. A penalty shootout, 13 Oct:
 * its own controls, ranked by the goals scored, and no obstacles each lap or music whatever the options said, as the
 * build route sends them: the crowd is its sound.)
 */
export function storedMeta(meta: WorldMeta, code: string, options: WorldOptions = DEFAULT_OPTIONS) {
  const openWorld = isOpenWorld(code), mode = worldMode(code), kart = mode === 'kart', shootout = mode === 'shootout', gp = mode === 'gp';
  const { soundtrack: _s, ...quiet } = options;
  // (a Grand Prix, 21 Oct: its own controls, ranked by its race time, and no obstacles or music, as a shootout's)
  return { ...meta, mode, controls: openWorld || kart || shootout || gp ? worldControls(code) : WORLD_CONTROLS, scoring: kart ? 'place' : shootout ? 'score' : gp ? 'time' : openWorld ? 'survival' : 'level', runtime: RUNTIME_VERSION, options: shootout || gp ? { ...quiet, hazards: 'same' as const, music: null, open: false } : { ...options, open: openWorld } };
}

/**
 * What a pass gets wrong of a penalty shootout's kind (13 Oct, SHOOTOUT Mogs; the owner's default: a shootout is made
 * only as a Mog of one, and a Mog of one stays one, whatever its idea says): a shootout built from Create or as a Mog of
 * another kind, a Mog of one that is another kind, and a shootout whose title, tagline, blurb, genre or cast names a real
 * competition or player (its code's strings are lib/custom-game.ts staticCheckWorld's). Fresh shootouts from Create:
 * delete the first line.
 */
export function shootoutKindProblems(meta: WorldMeta | undefined, code: string, mog?: MogInput): string[] {
  const is = isShootoutWorld(code), parent = shootoutParent(mog), out: string[] = [];
  if (is && !parent) out.push('A penalty shootout is only made as a Mog of one; build the closest world of the other kinds instead.');
  if (parent && !is) out.push('This is a Mog of a penalty shootout, and it stays one: write shootout: { ... } inline among GameMog.world\'s own keys, as the original does, and follow the "Penalty shootouts" section.');
  const w = is && meta ? shootoutDenied([meta.title, meta.tagline, meta.blurb, meta.genre, ...meta.cast.map((c) => c.name)].join('\n'), true) : null;
  if (w) out.push(`The title, tagline, blurb, genre or cast names a real competition, federation, league or player (found: "${w}"): a penalty shootout gives the match and its people names of the world's own. Country names and colours are fine.`);
  return out;
}

/**
 * What a pass gets wrong of a Grand Prix's kind (21 Oct, ARTIFICIAL1. Mogs; as a penalty shootout's, 13 Oct): a Grand
 * Prix is made only as a Mog of one, and a Mog of one stays one, whatever its idea says. A Create, or a Mog of another
 * kind, that writes gp: { ... } is sent back for the nearest other kind; a Mog of a Grand Prix that is not one is sent
 * back to write it as its original does. The race's words are staticCheckWorld's (GP4); its title, tagline, blurb and
 * cast are read here the same way.
 */
export function gpKindProblems(code: string, mog?: MogInput, meta?: WorldMeta): string[] {
  const is = isGpWorld(code), parent = gpParent(mog), out: string[] = [];
  if (is && !parent) out.push('A Grand Prix (gp: { ... }) is only made as a Mog of one; build the closest world of the other kinds instead (a lap race or a kart race).');
  if (parent && !is) out.push('This is a Mog of a Grand Prix, and it stays one: write gp: { ... } inline among GameMog.world\'s own keys, as the original does, and follow the "Grand Prix" section.');
  const w = is && meta ? gpDenied([meta.title, meta.tagline, meta.blurb, meta.genre, ...meta.cast.map((c) => c.name)].join('\n')) : null;
  if (w) out.push(gpDeniedSaid(w));
  return out;
}

/**
 * The build's two safety hooks (the owner, 9 Oct; lib/build-limits.ts). `signal` aborts when the creator has left
 * (app/api/generate/route.ts): the pass being written is cut off at the model, a test drive being waited for is let
 * go, and no further pass runs; the build just ends, with nothing more to say to a page that is gone. `usage` hears
 * what each pass used, as the model reported it (a pass cut short: as much as it had reported, `partial`).
 */
export type BuildHooks = { signal?: AbortSignal; usage?: (pass: { attempt: number; model: string; usage: Anthropic.Beta.BetaUsage; partial?: boolean }) => void };

export async function generateGame(
  input: { prompt: string; image?: CharacterImage; origin: string; mog?: MogInput; options?: WorldOptions; consent?: Consent | null; storykit?: Pick<StorykitInput, 'city' | 'hero' | 'car' | 'town'> } & BuildHooks,
  emit: (e: GameEvent) => void
) {
  // a Story Kit world (4 Nov, behind STORYKIT=on; lib/storykit-build.ts): a Create in a picked city, or a Mog of one, is a
  // story pack built by its own loop (it refuses at once while the switch is off)
  if (input.storykit || (input.mog && isStoryParent(input.mog.parent))) {
    return generateStorykit({ prompt: input.prompt, model: STORY_MODEL, signal: input.signal, usage: input.usage, consent: input.consent ?? null, storykit: input.mog ? { mog: input.mog } : { city: input.storykit!.city, hero: input.storykit!.hero ?? null, ...(input.storykit!.car ? { car: input.storykit!.car } : {}), ...(input.storykit!.town ? { town: input.storykit!.town } : {}) } }, emit);
  }
  // a Mog of a Mog City episode (3 Nov) is a story pack, built by its own loop
  if (input.mog && isEpisodeParent(input.mog.parent)) return generateEpisode({ ...input, mog: input.mog, model: GAME_MODEL, system: system('episode') }, emit);
  const stopped = () => !!input.signal?.aborted;
  const started = Date.now();
  const client = new Anthropic();
  const SYSTEM = system(shootoutParent(input.mog) ? 'shootout' : gpParent(input.mog) ? 'gp' : undefined);
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: firstTurn(input.prompt, input.image, input.mog, input.options) }];
  const draftId = randomUUID();
  let lastProblems: string[] = [];
  // the latest pictures any pass's test drive took (cover and key art)
  // (and the hero's portrait, 4 Nov: shot in the key art's pass, lib/key-art.ts capturePortrait)
  const shots: { cover?: Uint8Array; artIcon?: Uint8Array; artWide?: Uint8Array; avatar?: Uint8Array; hash?: string } = {};
  // a Mog's parent, read from its module (lib/mog-dna.ts): every pass that passes is compared with it, and one that
  // dropped what the idea does not ask for goes back once to put it back (the owner, 6 Oct: "Mogs keep their parent")
  const parentDna = input.mog?.parent.format === 'world' && input.mog.parent.code ? dna(input.mog.parent.code) : null;
  // a pass that passed and went back once, for its notes or its parent's DNA: everything it would ship with, so it still can
  type Kept = Pass & { attempt: number; meta: WorldMeta; stored: unknown; code: string; report: Omit<WorldReport, 'cover' | 'artIcon' | 'artWide' | 'avatar'>; shots: typeof shots; dropped: number };
  let kept: Kept | null = null;
  // every pass's own account, kept with the report that ships (drafts.report.trail): what stopped it, how long its
  // reply was, what it was sent back with, its verdict and its best frame; and why the pass that shipped did
  const trail: { attempt: number; stop: string | null; replyChars: number; sentBack: string[]; status?: string; look?: unknown; advisories?: string[]; codeHash?: string }[] = [];
  const keepTrail = (extra: Record<string, unknown> = {}) => db.prepare("UPDATE drafts SET report = json_set(report, '$.trail', json(?)) WHERE id = ?").run(JSON.stringify({ passes: trail, ...extra }), draftId);
  /** Ships the kept pass: its draft (code, meta, report, cover and key art) back in the row the page publishes from. */
  const keep = (k: Kept, why: string, attempts: number) => {
    // a pass that went back for its parent's DNA says so in its report, and why it shipped all the same
    const report = k.dropped && k.report.dna ? { ...k.report, dna: { ...k.report.dna, repair: `sent back once to put the parent back; this pass ships: ${why}` } } : k.report;
    db.prepare('DELETE FROM drafts WHERE id = ?').run(draftId);
    insertDraft({ id: draftId, prompt: input.prompt, meta: k.stored, code: k.code, report, format: 'world', parentId: input.mog?.parent.id ?? null, mogPrompt: input.mog?.instruction ?? null });
    db.prepare('UPDATE drafts SET cover = ?, art_icon = ?, art_wide = ?, art_avatar = ? WHERE id = ?').run(k.shots.cover ?? null, k.shots.artIcon ?? null, k.shots.artWide ?? null, k.shots.avatar ?? null, draftId);
    keepTrail({ shipped: k.attempt, why });
    return emit({ type: 'done', draftId, meta: k.meta, runtime: report, attempts, ms: Date.now() - started, kept: { attempt: k.attempt, why } });
  };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (stopped()) return;
    emit({ type: 'stage', stage: attempt === 1 ? 'thinking' : 'repairing', attempt });
    // this pass is the repair of a world that already passed
    const prior = kept;

    let final: Anthropic.Beta.BetaMessage;
    // (the pass's stream, for what it had counted if it is cut short)
    let live: { currentMessage: Anthropic.Beta.BetaMessage | undefined } | undefined;
    try {
      const stream = live = client.beta.messages.stream({
        model: GAME_MODEL,
        max_tokens: 128_000,
        system: SYSTEM,
        messages,
        // Adaptive thinking, steered by effort: medium (the owner, 1 Oct: about
        // 6 minutes a build at medium against 17 at high; "i want the shorter
        // time"). On Opus 5.5, high once spent all 128k tokens thinking and
        // never wrote a line; the size target below and the max_tokens problem
        // keep a runaway pass from passing silently.
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        // the system prompt (API and example) is the same for every world, and
        // a repair turn resends the first attempt: cache both
        cache_control: { type: 'ephemeral' },
        // a classifier false positive retries on the recommended model rather
        // than failing the creator's request outright
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      }, { signal: input.signal });
      let chars = 0, last = 0, writing = false;
      stream.on('text', (delta) => {
        if (!writing) { writing = true; emit({ type: 'stage', stage: 'writing', attempt }); }
        chars += delta.length;
        if (chars - last > 1500) { last = chars; emit({ type: 'progress', chars }); }
      });
      final = await stream.finalMessage();
    } catch (e) {
      // a pass cut short still used what the model had counted when it started (its input; its output is counted only
      // at its end), and the creator who left needs no word of it
      const cut = live?.currentMessage;
      if (cut) input.usage?.({ attempt, model: cut.model, usage: cut.usage, partial: true });
      if (stopped()) return;
      const error = e instanceof Anthropic.RateLimitError ? 'The model is rate limited right now. Try again in a minute.'
        : e instanceof Anthropic.AuthenticationError ? 'The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in .env.local.'
        : e instanceof Anthropic.APIError ? `The Anthropic API returned ${e.status}: ${e.message}`
        : (e as Error).message;
      // a world that already passed is never lost to a repair that could not be written
      if (prior) return keep(prior, `the repair could not be written: ${error}`, attempt);
      return emit({ type: 'error', error });
    }
    input.usage?.({ attempt, model: final.model, usage: final.usage });

    if (final.stop_reason === 'refusal') {
      if (prior) return keep(prior, 'the model declined the repair', attempt);
      return emit({ type: 'error', error: 'The model declined this request. Try describing the world differently.' });
    }

    const text = final.content.filter((b) => b.type === 'text').map((b) => (b as Anthropic.Beta.BetaTextBlock).text).join('\n');
    emit({ type: 'stage', stage: 'checking', attempt });
    const { meta, code, problems } = parseGameResponse(text, WorldMetaSchema);
    // (a Mog of a long original, 9 Oct: compact by its comments and repeats, never by its scenery; else as it was)
    if (final.stop_reason === 'max_tokens') problems.push(input.mog && longMogParent(input.mog.parent.code)
      ? 'The reply was cut off at the length limit. Write the complete world again within it: leave out every comment and shorten repeated code (a loop over a table in place of lines written out), keeping all of the original\'s scenery and everything a player sees.'
      : 'The reply was cut off at the length limit. Write a more compact world module that still does everything.');
    // (and a Mog City episode, 3 Nov: made only as a Mog of one, which lib/episode-build.ts builds; a world that writes one is sent back)
    if (code) problems.push(...staticCheckWorld(code), ...shootoutKindProblems(meta, code, input.mog), ...gpKindProblems(code, input.mog, meta), ...episodeKindProblems(code, input.mog));
    // a Mog's pass next to its parent: what it dropped that the idea does not ask for
    const verdict = parentDna && code ? compareDna(parentDna, code, input.mog!.instruction) : undefined;

    let report: WorldReport | undefined;
    // what goes back to the model with a pass that passed: the look's and the runtime's notes, and what it dropped of its parent
    let notes: string[] = [], drops: string[] = [];
    if (!problems.length && meta && code) {
      emit({ type: 'stage', stage: 'playtesting', attempt });
      const stored = storedMeta(meta, code, input.options);
      db.prepare('DELETE FROM drafts WHERE id = ?').run(draftId);
      insertDraft({ id: draftId, prompt: input.prompt, meta: stored, code, report: { pending: true }, format: 'world', parentId: input.mog?.parent.id ?? null, mogPrompt: input.mog?.instruction ?? null });
      if (drivesInBrowser()) {
        const drive = () => {
          const token = randomUUID();
          emit({ type: 'drive', draftId, token, attempt });
          return waitForDrive(draftId, token, isShootoutWorld(code) ? SHOOT_DRIVE_MS : undefined, input.signal);
        };
        report = await drive();
        // (4 Nov, Mallow: The Lantern Sea: its one drive never reported, no pass had a cover, and it published with none,
        // so its thumbnail was the route's palette card. A drive that never ran (skipped) and took no picture, with none from an earlier pass,
        // is asked for once more; the page runs a fresh one (app/create/generation.tsx TestDrive is keyed by the token).
        // No model call: the same code is driven again. Still nothing, and it ships unverified as before)
        if (!report.ran && !report.cover && !shots.cover && !stopped()) report = await drive();
      } else report = await playtestWorld(`${input.origin}/d/${draftId}/play`);
      if (stopped()) return;
      problems.push(...report.problems);
      // the verdict, and the code it is about: a skipped drive is unverified, never a pass
      const hash = codeHash(code);
      report = { ...report, status: testStatus(report), codeHash: hash };
      // a Mog's DNA verdict goes in its report, so it is there to see later (and, for a repair, what it repaired)
      if (verdict) report.dna = dnaReport(verdict, prior?.dropped ? `the repair of pass ${prior.attempt}, which dropped ${prior.dropped} of the parent` : undefined);
      const { cover, artIcon, artWide, ...rest } = report;
      // (the portrait is a picture too: kept with the shots, never in the report's JSON)
      const avatar = rest.avatar; delete rest.avatar;
      // a pass whose drive took no pictures (skipped) keeps the last pass's: a world never ships without a cover it had,
      // and the report says which code that cover shows
      if (cover) { shots.cover = cover; shots.hash = hash; } if (artIcon) shots.artIcon = artIcon; if (artWide) shots.artWide = artWide; if (avatar) shots.avatar = avatar;
      if (shots.cover) rest.coverHash = shots.hash;
      db.prepare('UPDATE drafts SET cover = ?, art_icon = ?, art_wide = ?, art_avatar = ?, report = ? WHERE id = ?').run(shots.cover ?? null, shots.artIcon ?? null, shots.artWide ?? null, shots.avatar ?? null, JSON.stringify(rest), draftId);
      // the runtime's repairs and the look's notes are not failures, but the
      // model hears about them once, so the world it ships is the one it
      // meant; so does a Mog that dropped its parent's DNA against the idea;
      // this pass is kept in case the repair is worse
      // (only the owner's list sends a pass back: the map, the hero, the crews, the story, the game type and what goes
      // with them; a dropped kit rides along in that repair's notes, and is in the report either way)
      const dropped = verdict?.dropped ?? [], major = dropped.filter((d) => !d.minor);
      if (!prior && !problems.length && (report.advisories.length || major.length) && attempt < MAX_ATTEMPTS) {
        kept = { attempt, meta, stored, code, report: { ...rest }, shots: { ...shots }, problems: [], status: report.status, look: report.look, notes: report.advisories, dropped: major.length };
        const look = new Set(report.look ? lookAdvisories(report.look) : []);
        // (a penalty shootout's own notes, 13 Oct: the test drive's count of its frame, never a repair the runtime made)
        const shoot = report.kind === 'shootout';
        notes = report.advisories.map((a) => look.has(a) || (shoot && SHOOT_NOTE.test(a)) ? `The test drive noted: ${a}` : `The runtime had to repair this: ${a}`);
        drops = major.length ? dropped.map((d) => d.note) : [];
        problems.push(...drops, ...notes);
      }
    }

    trail.push({ attempt, stop: final.stop_reason ?? null, replyChars: text.length, sentBack: problems.slice(0, 20).map((p) => p.slice(0, 400)), status: report?.status, look: report?.look, advisories: report?.advisories, codeHash: report?.codeHash });
    // a repair of a world that already passed ships only if it is no worse; a Mog's, only if it keeps more of its
    // parent (lib/mog-dna.ts pickMogPass). A repair of the parent's DNA that broke the world gets the build's passes
    // that are left to fix it, and is then held to the same choice
    let pickWhy = '';
    if (prior) {
      const next = { problems, status: report?.status, look: report?.look, notes: report?.advisories };
      const pick = parentDna ? pickMogPass(prior, { ...next, dropped: verdict?.dropped.filter((d) => !d.minor).length }) : pickPass(prior, next);
      pickWhy = pick.why;
      const retry = prior.dropped > 0 && problems.length > 0 && attempt < MAX_ATTEMPTS;
      if (pick.keep === 'prev' && !retry) return keep(prior, pick.why, attempt);
    }

    if (!problems.length && meta && report) {
      const { cover: _c, artIcon: _i, artWide: _w, avatar: _a, ...rest } = report;
      keepTrail({ shipped: attempt, why: pickWhy || 'it passed' });
      return emit({ type: 'done', draftId, meta, runtime: rest, attempts: attempt, ms: Date.now() - started });
    }

    lastProblems = problems;
    emit({ type: 'problems', attempt, problems });
    // append-only: the model's own turn goes back unchanged, thinking included
    messages.push({ role: 'assistant', content: final.content as Anthropic.Beta.BetaContentBlockParam[] });
    messages.push({
      role: 'user',
      content: drops.length ? dnaTurn(input.mog!.parent.title, drops, notes)
        : `${notes.length ? notesTurn(!!input.mog) : 'Your world was checked and playtested on the runtime in a real browser. Fix every one of these and reply with the complete world again, both blocks:'}\n\n${problems.map((p) => `- ${p}`).join('\n')}`,
    });
  }

  // a world whose only remaining notes are the runtime's own repairs still works
  const d = db.prepare('SELECT report FROM drafts WHERE id = ?').get(draftId) as { report: string } | undefined;
  const last = d ? JSON.parse(d.report) as Omit<WorldReport, 'cover'> : null;
  if (last && last.ok) {
    keepTrail({ shipped: MAX_ATTEMPTS, why: 'the last pass\'s report was ok' });
    const m = db.prepare('SELECT meta FROM drafts WHERE id = ?').get(draftId) as { meta: string };
    return emit({ type: 'done', draftId, meta: JSON.parse(m.meta), runtime: last, attempts: MAX_ATTEMPTS, ms: Date.now() - started });
  }
  emit({ type: 'error', error: `The world still had problems after ${MAX_ATTEMPTS} attempts.`, problems: lastProblems });
}
