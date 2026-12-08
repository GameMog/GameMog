// Hotel Week: the story crew's StoryKit pack (GameMog storykit/packs/hotel-week.json) as a local runner world, the way
// GameMog's gate seals one (storykit/pack/gate.ts gatePack + toRunnerPack), for playing it on this repo's local server.
// Nothing here is published; the world and its bodies stay on this machine.
//   node --import <GameMog>/scripts/ts-resolve.mjs tools/storyrun/hw-world.mts --gamemog <GameMog worktree>
//        [--bodies <dir of forged bodies>] [--jake <dir of Jake's private bodies>] [--out tools/storyrun/test-packs/hotel-week]
//        [--voice <dir of clips + manifest.json: HotelWeek/voice/clips>] [--no-voice]
// Writes <out>/world.json and links each body it names under <out>/bodies/ and the voice clips' folder as <out>/voice (symlinks: the private files never get copied
// into the repo; <out> is a local test world, never committed). Play:
//   node tools/serve.mjs 6411 127.0.0.1
//   http://127.0.0.1:6411/?city=sf&pack=/tools/storyrun/test-packs/hotel-week/world.json&nogate&mission=M01
// What it adds over toRunnerPack (the gaps the gate leaves, STATUS-story asks 5):
//   - a ritual's beats converted as the gate converts a mission's steps (speakers by name, a cutscene's shots as the runner
//     reads them): toRunnerPack does not walk `beats`
//   - the pack-level `clock` passed through
//   - every seen person's forged body (glb, and glbPhone, the forge's phone copy) and the story's cars on the cast crew's
//     models (rides[id].model 'hotel/<id>': wagmi/storyrun/vehicles/hotel-cars.js)
import { readFileSync, writeFileSync, mkdirSync, existsSync, symlinkSync, unlinkSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { authorNote, LABEL_AS } from './hw-check.mjs';

const a = process.argv.slice(2);
const opt = (k: string, d: string) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const GM = path.resolve(opt('gamemog', '../GameMog-hw-story'));
const BODIES = path.resolve(opt('bodies', path.join(GM, '..', 'HotelWeek', 'cast', 'bodies')));
const JAKE = path.resolve(opt('jake', path.join(GM, '..', 'Jake', 'out')));
const OUT = path.resolve(opt('out', 'tools/storyrun/test-packs/hotel-week'));

const { gatePack, toRunnerPack } = await import(path.join(GM, 'storykit/pack/gate.ts'));
const raw = JSON.parse(readFileSync(path.join(GM, 'storykit/packs/hotel-week.json'), 'utf8'));
const g = gatePack(raw, { showcase: true });
if (!g.ok) { console.error(JSON.stringify(g.problems.slice(0, 20), null, 1)); process.exit(1); }
const pack = g.pack;

// the story's cast on the cast crew's bodies (HotelWeek/STATUS-cast.md): cast id -> body file (no extension)
export const BODY_OF: Record<string, string> = {
  jake: 'jake', dana: 'dana', doug: 'doug', victor: 'victor', mercer: 'mercer', kessler: 'masked-b', boyd: 'patrol',
  price: 'price', park: 'park', ruiz: 'ruiz', priya: 'priya', marcus: 'marcus', hoang: 'noodle-owner', teo: 'teo',
  auntie: 'auntie', sal: 'sal', junie: 'junie',
  // (the cast crew's third pass forged their own: Ocampo the night clerk, Rosa, and Brandt, whose story id is `advocate`)
  ocampo: 'ocampo', rosa: 'rosa', advocate: 'brandt',
  // (Goonstown, the owner 2 Dec: Jensen Wong is Jensen Return's Jensen, his body as that world has it (GameMog
  // public/storykit/cast/hand/jh-jensen.glb, copied to HotelWeek/cast/bodies/jensen.glb) and a phone copy of it made here
  // (scripts/forge/phone.mjs phoneDiet: jensen-phone.glb))
  jensen: 'jensen',
  // (Goonstown Phase C: Mandi Reyes on Mandi's Revenge's own body, exactly as that world has her (the lead, 3 Dec: the owner's
  // look, the open coat); Duke Duquette forged on the standard human (HotelWeek/cast/standard/sheets/duke.json))
  mandi: 'mandi', duke: 'duke',
  // (Goonstown C2: Lucy Navarro forged on the standard human (HotelWeek/cast/standard/sheets/lucy.json))
  lucy: 'lucy',
};
// (Goonstown C3 faces, 3 Dec, opt-in --t2-faces: the t2 heads (HotelWeek/cast/t2: an invented Tripo portrait -> a head-only
// scan wrapped onto the forge head, its photo baked on; the forge rig still talks and blinks) as cast/bodies/<file>-t2.glb
// (+ -t2-phone.glb), only where that file exists; Chief Che on his own standard body (che-t2: the Mr. Big rig has no teeth
// or forge landmarks); Jay (Jay/out/jay.glb as cast/bodies/jay.glb) in Boyd's place as THE WHEEL, unmasked; the crew w1-w3)
const T2 = a.includes('--t2-faces');
if (T2) {
  for (const [k, v] of Object.entries(BODY_OF)) if (existsSync(path.join(BODIES, `${v}-t2.glb`))) BODY_OF[k] = `${v}-t2`;
  for (const k of ['che', 'w1', 'w2', 'w3']) if (existsSync(path.join(BODIES, `${k}-t2.glb`))) BODY_OF[k] = `${k}-t2`;
  if (existsSync(path.join(BODIES, 'jay.glb'))) BODY_OF.boyd = 'jay';
  // (C3.1, the owner's Act I notes: Dana's tee joined at the shoulder seams (dana-t2b: the forge tee's four panels welded,
  // its weights shared, its texture refilled) and Victor's neck as one skin (victor-t2b: the skin's second primitive
  // merged in). The other t2 bodies' neck patch is fixed in the engine (face.js: every primitive on the skin's material
  // shaded alike). HotelWeek/cast/t2/build/t2b)
  for (const k of ['dana', 'victor']) if (BODY_OF[k] === `${k}-t2` && existsSync(path.join(BODIES, `${k}-t2b.glb`))) BODY_OF[k] = `${k}-t2b`;
  // (C4.3, the owner 5 Dec: Price's chest (the shirt-front patch torn through by the clothes under it): his clothing layers pushed apart in bind space (clothes, shirt +3 mm, suit +6, lapels +7.5), the shirt
  // matte: HotelWeek/cast/jake-c41/layers.mjs -> <k>-t2c. --t2-layers-old: the t2 files)
  if (!a.includes('--t2-layers-old')) for (const k of ['price']) if (BODY_OF[k] === `${k}-t2` && existsSync(path.join(BODIES, `${k}-t2c.glb`))) BODY_OF[k] = `${k}-t2c`;
  // (C4.3, the owner 5 Dec: "chief is missing top of his head" and his shirt torn white and black: Chief Che's t2 body with
  // a made shirt front and tie (cast/standard/tools/shirtfront.mjs --shirt #E9E7E1 --tie #1E2230), his clothing layers
  // apart (layers.mjs) and a close-cropped grey hair shell over the scan's flat-cut crown (crop.mjs TOP=0.095 FTOP=0.05):
  // che-t2f. --t2-layers-old: che-t2)
  if (!a.includes('--t2-layers-old') && BODY_OF.che === 'che-t2' && existsSync(path.join(BODIES, 'che-t2f.glb'))) BODY_OF.che = 'che-t2f';
  // (C4.4, the owner: "fix chief hairline and the shard behind his ear": the scan's own hair taken off (its loose strand cards
  // stood in tufts at the hairline, its cap's edge behind the ear caught the rim as a blue shard) and the crop taken to the
  // temples and lower at the back (crop.mjs TOP=0.125 BACK=0.16; hairtrim.mjs V=-1): che-t2g)
  if (BODY_OF.che === 'che-t2f' && existsSync(path.join(BODIES, 'che-t2g.glb'))) BODY_OF.che = 'che-t2g';
  // (C4.4, the owner: "chief che chest needs work": rebuilt from che-t2: a softer shirt (#BFC4CC, it glowed white), drawn in
  // under the lapels (layers.mjs NARROW=0.8: its edge had stood out past them, ragged), his collar stars pushed out over the
  // suit (they showed as gold flecks through it), the same crop and hair as che-t2g: che-t2h)
  if (BODY_OF.che === 'che-t2g' && existsSync(path.join(BODIES, 'che-t2h.glb'))) BODY_OF.che = 'che-t2h';
}
// (C3.1.1, the owner: Insp. Park "the HEAD IS MISSING ... a dark blob with a bun and a thin black stick for a neck" on live
// C3.1: her t2 head (park-t2) is not drawn in the engine (C3 and C3.1 alike, the world's file, found by the cast gate,
// tools/storyrun/hw-castgate.mjs). Back on her last good body, the forged park, until a new head passes the gate. --park-t2: as C3.1)
if (!a.includes('--park-t2') && BODY_OF.park === 'park-t2' && existsSync(path.join(BODIES, 'park.glb'))) BODY_OF.park = 'park';
// (C3: Mandi's coat reweighted (the faces pass, 3 Dec: its front panels off her arms, so the fur no longer rises round
// her head in an arms-up gesture; the owner's "fix it in her body so it holds in every scene"))
// (C3.1.1, the owner: "Mandi needs serious work ... her character looks awful": the coat reweight (C3) and the collar fold
// (C2.1) had shredded the white fur into shards. Mandi back on Mandi's Revenge's own body, exactly (a5142e0d..., its phone
// copy 50ae010f...: cast/mandi/c21/pre, as cast/bodies/mandi-mr); her face kept clear of the sleeves by the engine
// (cast.js talkLow and restIdle), never the coat. --coatfix: C3's)
if (a.includes('--coatfix')) { if (BODY_OF.mandi === 'mandi' && existsSync(path.join(BODIES, 'mandi-coatfix.glb'))) BODY_OF.mandi = 'mandi-coatfix'; }
else if (existsSync(path.join(BODIES, 'mandi-mr.glb')) && existsSync(path.join(BODIES, 'mandi-mr-phone.glb'))) BODY_OF.mandi = 'mandi-mr';
// (C3.4, the owner: "white huge sleeves are unnecessary": Mandi's Revenge's body with the coat made sleeveless, authored
// (HotelWeek/cast/mandi/c34/sleeveless.mjs: each sleeve clipped at a straight armhole across the upper arm, only the coat's
// triangles close about the arm and carried by its bones; the body panels, the collar, the fur and the rest of the file as
// they were), as cast/bodies/mandi-c34 (+ its phone copy, the site's phone diet). --mandi-mr-coat: the sleeved coat)
if (!a.includes('--mandi-mr-coat') && !a.includes('--coatfix') && existsSync(path.join(BODIES, 'mandi-c34.glb')) && existsSync(path.join(BODIES, 'mandi-c34-phone.glb'))) BODY_OF.mandi = 'mandi-c34';
// (C4.7, the owner 5 Dec: "Jenna looks awful ... needs a ton of work to polish": a black satin bustier over the painted bra,
// the fur coat's normals smoothed and a fibre map in a cream tone, the hair a warmer platinum, glassy lenses
// (HotelWeek/cast/mandi/c47/jenna-polish.mjs) -> mandi-c35; --c34-mandi: as C4.6)
if (BODY_OF.mandi === 'mandi-c34' && !a.includes('--c34-mandi') && existsSync(path.join(BODIES, 'mandi-c35.glb')) && existsSync(path.join(BODIES, 'mandi-c35-phone.glb'))) BODY_OF.mandi = 'mandi-c35';
// (C5.2, the owner 7 Dec: "i don't like that black dress" and the coat no longer fluffy or white; hair clumps and a grey cap
// seam; a hard white teeth strip. Jenna re-made from c34 by HotelWeek/cast/c52/jenna-c52.mjs: a white triangle string bikini
// (her own skin lifted as fabric, its outline drawn in 3D, the scan's painted bra/bottom taken off the skin), the coat white
// fur (softened facets, fur shells, a fringe on every open edge, slimmed toward her, clear of her hands where they hang), the
// hair one blonde (cap feathered, the scan's grey/brown recoloured), ivory teeth set 1 mm in -> mandi-c52; --c5-mandi: C4.7's)
if (BODY_OF.mandi === 'mandi-c35' && !a.includes('--c5-mandi') && existsSync(path.join(BODIES, 'mandi-c52.glb')) && existsSync(path.join(BODIES, 'mandi-c52-phone.glb'))) BODY_OF.mandi = 'mandi-c52';
// (C5.3, the owner: the coat STILL cream with dark streak edges: mandi-c52's coat with its baked scan shading (vertex colours
// down to 0.21) taken out, its maps neutral, the fringe white: HotelWeek/cast/c53/coatwhite.mjs -> mandi-c53; worn with
// 'fur-white' (wardrobe.js: a neutral lift). --c52-mandi: as C5.2)
if (BODY_OF.mandi === 'mandi-c52' && !a.includes('--c52-mandi') && existsSync(path.join(BODIES, 'mandi-c53.glb')) && existsSync(path.join(BODIES, 'mandi-c53-phone.glb'))) BODY_OF.mandi = 'mandi-c53';
// (C3.2, the owner: the women on their ship bodies (cast/metahuman/women/ship: w1-w3 and Lucy, HASHES-ship.txt), Rocky
// (w2) approved; --no-ship: the t2 faces as C3.1)
if (!a.includes('--no-ship')) for (const k of ['w1', 'w2', 'w3', 'lucy']) if (existsSync(path.join(BODIES, `${k}-ship.glb`)) && existsSync(path.join(BODIES, `${k}-ship-phone.glb`))) BODY_OF[k] = `${k}-ship`;
// (C3.2, the owner: Victor much slimmer (victor-c32: torso, belly and arms taken in, his head byte-identical) and the
// cast-wide sweep of the clothes' shoulder seams (rosa, park, priya, brandt: the forge women's tee welded, its glossy seam
// band refilled, the cloth off the skin in every pose): HotelWeek/cast/c32/MAP-c32.json. --no-c32-bodies: C3.1's)
{ const mf = path.join(BODIES, '..', 'c32', 'MAP-c32.json');
  if (!a.includes('--no-c32-bodies') && existsSync(mf)) { const MAP = JSON.parse(readFileSync(mf, 'utf8'));
    for (const [k, v] of Object.entries(BODY_OF)) { const n = MAP[v]; if (typeof n === 'string' && existsSync(path.join(BODIES, `${n}.glb`)) && existsSync(path.join(BODIES, `${n}-phone.glb`))) BODY_OF[k] = n; } } }
// the story's cars on the cast crew's models
// (30 Nov, the owner: Doug drives the purchased marked interceptor from Mission 02 on; Ruiz keeps the white-and-navy
// patrol car, so the two read apart when both are on screen in Mission 12; the robotaxi is the Waymo, hotel-cars.js)
// (Det. Doug's own car from Mission 10, a look-alike of the Training Day car: the stand-in coupe, hotel-cars.js 'doug-coupe')
// (Goonstown, the owner 2 Dec: the Monte Carlo look-alike gone everywhere: Det. Doug's coupe and Jake's own car are Oaktown's
// matte black Blackout (hotel-cars.js 'blackout'); Act III's car legs in Jensen Wong's purple supercar ('jensen-wedge'))
// (C3.2, the owner: Det. Doug's car everywhere a replica of Jake's coupe in gloss black: hotel-cars.js 'doug-black'; --old-doug-car: as C3.1)
export const CAR_OF: Record<string, string> = { 'doug-car': a.includes('--old-doug-car') ? 'doug-interceptor' : 'doug-black', 'doug-coupe': a.includes('--old-doug-car') ? 'blackout' : 'doug-black', 'ruiz-car': a.includes('--c51-police') ? 'patrol-cruiser' : 'doug-interceptor', 'jakes-car': 'blackout', 'jensen-car': 'jensen-wedge', 'lucy-sedan': 'mc-roadster' };

mkdirSync(path.join(OUT, 'bodies'), { recursive: true });
// (round 3, the owner, 30 Nov ~18:00, after playing round 2: "Jake needs a lot of work, first version was better. This
// version: glasses are totally off, seems too overweight and hair is a mess"; ~18:05: "q2-characters-jake-glasses-after-
// forged.png seems better". That close-up was taken at 15:41, after the MetaHuman install (15:34) had overwritten
// Jake/out/jake.glb, so its "forged" column is the MetaHuman v2 head (byte-identical to Jake/out/metahuman/jake-mh.glb),
// not the loop-1 forged head (Jake/out/jake-forge.glb: short, messy hair, another face). The owner's pick is that head:
// Jake is on it (the same assembly, Jake/out/metahuman/q3/jake-mh-ref*.glb: work/pack1's head and hair, the round-2
// haircut re-cut NOT used) on the forged body with the chest and belly taken in (cast/tools/physique.mjs), so he reads no
// heavier. The rest of the in-game look (glasses, the hair's finish) is the engine's (eyewear.js, polish.js).
// --forged-jake: the loop-1 forged head and body as they were (Jake/out/*-forge.glb), for a side by side
const JAKE_FORGED: Record<string, string> = a.includes('--forged-jake') ? { 'jake.glb': 'jake-forge.glb', 'jake-phone.glb': 'jake-phone-forge.glb' }
  : a.includes('--q3-jake') ? { 'jake.glb': 'metahuman/q3/jake-mh-ref.glb', 'jake-phone.glb': 'metahuman/q3/jake-mh-ref-phone.glb' }
  // (s2 round 2: the same head and body (round 3's, the owner's pick) with the arm's skin under the tee's sleeves taken
  // out (the phone copy's caps showed skin), the tee's hang below the waist brought in over the jeans (no pear in the day
  // beats; no heavier), the body's skin toned to the face's, and the back hair drawn on toward a nape line over a
  // hair-dark scalp that fades out under it: HotelWeek/cast/standard/tools/jakefix.mjs -> metahuman/q3/s2q2/. --q3-jake: round 3's files)
  // (hwfix 1 Dec, the owner's 2.webp: a dark seam round his neck under the jaw. s2q2's files with the head's own colour
  // map evened under the chin to the clean neck below it (the baked grey stubble band that ringed the neck) and its normal
  // map's neck folds halved, under the chin only: HotelWeek/cast/standard/tools/jakeneck.mjs -> metahuman/q3/s2q3/, no
  // heavier (2.81 / 0.85 MB). --s2q2-jake: s2q2's files)
  : a.includes('--s2q2-jake') ? { 'jake.glb': 'metahuman/q3/s2q2/jake-mh-ref.glb', 'jake-phone.glb': 'metahuman/q3/s2q2/jake-mh-ref-phone.glb' }
  // (C4.1, the owner 5 Dec, "pot-belly blob shirt": s2q3's files with the belly and the tee's front pulled in and the waist
  // narrower, one smooth field in bind space on the skin and the tee, weights unchanged (HotelWeek/cast/jake-c41/jake-trim.mjs
  // BELLY=0.1 WAIST=0.26) -> metahuman/q3/c41/. --s2q3-jake: s2q3's files)
  // (C4.2, the owner 5 Dec: Jake's hands "messed up": c41's waist term had no sideways limit and pulled the A-posed hands
  // 21 cm into his hips, fingers stretched to bones. jake-trim2.mjs: the same tee trim, no point that moves with an arm or a
  // hand moved -> metahuman/q3/c42/. --c41-jake: c41's files)
  : a.includes('--c41-jake') ? { 'jake.glb': 'metahuman/q3/c41/jake-mh-ref.glb', 'jake-phone.glb': 'metahuman/q3/c41/jake-mh-ref-phone.glb' }
  : a.includes('--s2q3-jake') ? { 'jake.glb': 'metahuman/q3/s2q3/jake-mh-ref.glb', 'jake-phone.glb': 'metahuman/q3/s2q3/jake-mh-ref-phone.glb' }
  : { 'jake.glb': 'metahuman/q3/c42/jake-mh-ref.glb', 'jake-phone.glb': 'metahuman/q3/c42/jake-mh-ref-phone.glb' };
// (round 3, the owner: "Doug's shoulders need work ... side view of Det. Doug, and definitely shoulders": Det. Doug
// re-forged (weight average, muscle strong, frame broad, 191 cm, late forties), his shoulders let out 2.5 cm a side and
// the belly taken in (physique.mjs), dressed again and his MetaHuman head grafted again (cast/metahuman/integrate/q3
// configs -> out-q3). The installed cast/bodies/doug*.glb are left as they are (other worlds link them); --q2-doug keeps them)
// (s2 round 1, the owner 30 Nov ~19:55: "his chest is sticking out like a gorilla, not a flat-chest human ... set up a
// standard human model". Det. Doug is on the standard human (HotelWeek/cast/STANDARD-HUMAN.md): forged with fit
// 'standard', his own build (physique --k 1.0 --hand 1.07), the belt badge beside the buckle, the phone copy's triangles
// on the jacket and shirt, his MetaHuman head grafted again (cast/standard/out). It passes cast/tools/anatomy-check.mjs
// with the hold below. --q3-doug: round 3's re-forge (metahuman/integrate/out-q3); --q2-doug: the installed bodies)
const DOUG_Q3 = a.includes('--q3-doug') ? path.join(BODIES, '..', 'metahuman', 'integrate', 'out-q3') : path.join(BODIES, '..', 'standard', 'out');
// (s2 round 2: the same body with the waistcoat flap under the button taken out, the trousers' front there laid back and
// cleaned of its baked shadow (the "crotch blob"), the jacket's normal maps without their wrinkle bands and its cloth
// wool, not rubber: cast/standard/tools/dougfix.mjs -> out/doug-s2q2*.glb. --s2q1-doug: round 1's)
// (C3.1, the owner: "Doug needs to get to Jake's level": doug-c31, the s2q2 pack with its eyes, lashes, teeth and mouth
// shapes brought to Jake's q3 recipe (HotelWeek/cast/standard/tools/dougc31.mjs); --s2q2-doug for the pack before it)
// (C3.2, the owner: Doug's eyes open (the lids up 1.5-2.5 mm, the eye's shadow layer lighter: iris and catchlight read) and
// the mouth's corners lifted at rest, his own pack: cast/standard/tools/dougc32.mjs -> doug-c32; --c31-doug: C3.1's)
// (C4.4, the owner: "Det. Doug neck looks like he's wearing a mask": the body's skin toned 60 % toward the MetaHuman head's
// neck (HotelWeek/cast/jake-c41/dougneck.mjs K=0.6) -> doug-c44; --c32-doug: doug-c32)
// (C4.7, the owner 5 Dec: "Det. Doug's face looks weird": orange-red under the low sun, a red band at the throat: the head's
// skin map less saturated (jake-c41/dougface.mjs SAT 0.78, RED 0.96), the body toned to it (dougneck K=0.85) -> doug-c47;
// --c44-doug: C4.4's)
const DOUG_S2 = a.includes('--s2q1-doug') || a.includes('--q3-doug') ? { 'doug.glb': 'doug.glb', 'doug-phone.glb': 'doug-phone.glb' } : a.includes('--s2q2-doug') ? { 'doug.glb': 'doug-s2q2.glb', 'doug-phone.glb': 'doug-s2q2-phone.glb' } : a.includes('--c31-doug') ? { 'doug.glb': 'doug-c31.glb', 'doug-phone.glb': 'doug-c31-phone.glb' } : (a.includes('--c32-doug') ? { 'doug.glb': 'doug-c32.glb', 'doug-phone.glb': 'doug-c32-phone.glb' } : a.includes('--c44-doug') ? { 'doug.glb': 'doug-c44.glb', 'doug-phone.glb': 'doug-c44-phone.glb' } : a.includes('--c5-doug') ? { 'doug.glb': 'doug-c47.glb', 'doug-phone.glb': 'doug-c47-phone.glb' } : { 'doug.glb': 'doug-c51.glb', 'doug-phone.glb': 'doug-c51-phone.glb' });
const DOUG_OF: Record<string, string> = a.includes('--q2-doug') ? {} : DOUG_S2;
// (s2 round 1: Price on the standard human too, as the story has him: "navy suit, no tie, the tan of a man who sails on
// weekdays" (his sheet's accent had made a red striped tie, his skin light and cool). Re-forged from his standard sheet
// with the tie painted out as an open shirt (cast/standard/dress/price.json) and a light, warm tan; the made jacket's fit
// standard holds its front (the old body's caved in at the chest on phones). Built by cast/standard/work/s2q1-price/
// build.sh under its own names (the G2 cast crew publishes out/price.glb from the old sheet); --q3-price keeps the
// installed body)
// (s2 round 2: his shirt one dress-shirt blue with a made, open collar round the neck (the "torn tuxedo bib" and the black
// band at the throat gone), the under-layer textured with his hair and closed over the crown, the hairline faded:
// cast/standard/tools/pricefix.mjs -> out/price-s2q2*.glb. --s2q1-price: round 1's)
// (hwfix3, the owner's 31/35.webp: "shredded shirt-front shards" still: the made collar's turned-down points and the
// suit pack's ragged patch. s2q2's body with a made shirt front over the V (cast/standard/tools/shirtfront.mjs: a smooth
// sheet 3 mm over the chest from the collar to the buttoning, held under the jacket, one dress-shirt blue) and the collar's
// points taken out -> out/price-s2q3*.glb. --s2q2-price: s2q2's)
// (r57, the owner's hair class: Price's silver kept, its loose shard cards out, the blocky flecks in its paint evened, the
// under-layer sunk under the cap (it poked through as bright diamonds): cast/standard/tools/hairclean.mjs -> out/price-r57*.glb.
// --s2q3-price: r56's)
const STD_OF: Record<string, string> = a.includes('--q3-price') ? {} : a.includes('--s2q1-price') ? { 'price.glb': 'price-s2q1.glb', 'price-phone.glb': 'price-s2q1-phone.glb' } : a.includes('--s2q2-price') ? { 'price.glb': 'price-s2q2.glb', 'price-phone.glb': 'price-s2q2-phone.glb' } : a.includes('--s2q3-price') ? { 'price.glb': 'price-s2q3.glb', 'price-phone.glb': 'price-s2q3-phone.glb' } : { 'price.glb': 'price-r57.glb', 'price-phone.glb': 'price-r57-phone.glb' };
const STD = path.join(BODIES, '..', 'standard', 'out');
const link = (file: string) => {
  const src = [JAKE_FORGED[file] ? path.join(JAKE, JAKE_FORGED[file]) : '', DOUG_OF[file] ? path.join(DOUG_Q3, DOUG_OF[file]) : '', STD_OF[file] ? path.join(STD, STD_OF[file]) : '', path.join(file.startsWith('jake') ? JAKE : BODIES, file)].filter(Boolean).find((f) => existsSync(f));
  if (!src) return null;
  const dst = path.join(OUT, 'bodies', file);
  try { if (lstatSync(dst)) unlinkSync(dst); } catch {}
  symlinkSync(src, dst);
  return `bodies/${file}`;
};
const cast: Record<string, string> = {}, phone: Record<string, string> = {};
for (const [id, f] of Object.entries(BODY_OF)) {
  const glb = link(`${f}.glb`), ph = link(`${f}-phone.glb`);
  if (glb) cast[id] = glb; if (glb && ph) phone[id] = ph;
}
// (the market's other customers, Mission 02 (NARRATIVE: "a mother with a toddler on her hip, an old man buying lottery
// tickets"; Doug's "Ma'am, you're fine... Sir, put the tickets down"): extras with no lines, on GameMog's own hand-built
// people (public/storykit/cast/hand: Marisol, Milo stood at a toddler's height, Augustin), linked as the bodies are)
// (hwsr characters, 1 Dec speed run: the extras Acts II-III need, no lines, on GameMog's hand-built people with their
// 1k/phone copies in HotelWeek/cast/extras (textures cut to 1,024 / 512 px, linked as the others are: nothing copied
// into the repo), each one look by its own `cloth` dye (wardrobe.js dyeCloth) and `strip` (a hood, a headset, a lanyard).
// One body per name; no body twice in one scene. For cinema (STAGING places them):
//   M08 party/terrace/door: 'Party donor', 'Party contractor', 'Party official', 'Party guest', 'Party guest 2',
//     'Party guest 3', 'Party off-duty', 'Party guest 4' (stand, idle/talk; one may hold { R: 'flute' }), 'Waiter' and
//     'Waiter 2' (stand; act hold { R: 'tray' } or { R: 'flute' }), 'Violinist', 'Violist', 'Cellist' (pose 'sit',
//     seat 0.45; no instruments yet)
//   M05 hearing: 'The Chair' (seated at the dais, pose 'sit'), 'Officer A', 'Officer B' (by the wall, idle)
//   M05 hospital: 'Sleeping man' (pose 'sit', slumped); M05 park: 'Supervisor' (talk, with Doug); N3 bar: 'Pianist' (sit)
//   M11 watch: 'Tech' (pose 'crouch' or idle at Jake's left wrist)
const DARK = (c: string, mats = '^(suit|uniform|clothes|jacket|western|hoodie|puffer)', fabric = 'wool') => [{ mat: mats, color: c, fabric, rough: 0.88 }];
const HWSR_EXTRAS: Record<string, any> = {
  'Party donor': { file: 'jh-director-a', lite: true, color: '#7A6A5A', role: 'a donor at the reception, dark suit', cloth: DARK('#2A2C30', '^(suit|clothes)') },
  'Party contractor': { file: 'old-boss', lite: true, color: '#6A7A5A', role: 'a contractor at the reception, black suit', cloth: DARK('#1E1F22', '^suit') },
  'Party official': { file: 'jh-marge', lite: true, color: '#5A6A7A', role: 'a city official at the reception', strip: ['headset'], cloth: DARK('#23262E', '^uniform') },
  'Party guest': { file: 'carissa', lite: true, color: '#7A5A6A', role: 'a guest at the reception, a black cocktail dress', cloth: [{ mat: '^(jacket|clothes)', color: '#16161A', fabric: 'silk', rough: 0.6 }, { mat: '^work-boots', color: '#111111', rough: 0.5 }] },
  'Party guest 2': { file: 'young-mother', lite: true, color: '#8A4A5A', role: 'a guest at the reception, a wine-red dress', strip: ['hood', 'hood-cords'], cloth: [{ mat: '^(hoodie|clothes)', color: '#5A1E2A', fabric: 'silk', rough: 0.6 }, { mat: '^sneakers', color: '#151515', rough: 0.5 }] },
  'Party guest 3': { file: 'jh-lola', lite: true, color: '#4A5A8A', role: 'a guest at the reception, a navy dress', cloth: [{ mat: '^(western|loose-trousers)', color: '#1C2236', fabric: 'silk', rough: 0.6 }, { mat: '^work-boots', color: '#111111', rough: 0.5 }] },
  'Party off-duty': { file: 'jh-board', lite: true, color: '#5A5A5A', role: 'an off-duty police officer at the reception, a dark blazer', cloth: DARK('#26282C', '^clothes') },
  'Party guest 4': { file: 'jh-intern-a', lite: true, color: '#4A7A6A', role: 'a guest at the reception, a dark green dress', cloth: [{ mat: '^(uniform|clothes)', color: '#1F3A30', fabric: 'silk', rough: 0.6 }] },
  'Waiter': { file: 'jh-nico', lite: true, color: '#D0D0D0', role: 'a waiter: white jacket, black trousers', cloth: [{ mat: '^uniform', color: '#F1EFEA', fabric: 'cotton', rough: 0.85 }, { mat: '^clothes$', color: '#141416', fabric: 'wool', rough: 0.88 }] },
  'Waiter 2': { file: 'pedro', lite: true, color: '#C0C0C0', role: 'a waiter (Tidewater\'s server on his evening shift)' },
  'Violinist': { file: 'pell', lite: true, color: '#6A4A3A', role: 'the string trio: violin', strip: ['lanyard', 'badge'], cloth: DARK('#151518', '^clothes') },
  'Violist': { file: 'young-hero', lite: true, color: '#3A4A6A', role: 'the string trio: viola', strip: ['hood', 'hood-cords'], cloth: [{ mat: '^(hoodie|clothes)', color: '#151518', fabric: 'wool', rough: 0.88 }, { mat: '^sneakers', color: '#101010', rough: 0.5 }] },
  'Cellist': { file: 'jh-wesley', lite: true, color: '#4A3A6A', role: 'the string trio: cello', strip: ['hood', 'hood-cords'], cloth: [{ mat: '^(hoodie|clothes)', color: '#151518', fabric: 'wool', rough: 0.88 }, { mat: '^sneakers', color: '#101010', rough: 0.5 }] },
  // (Act II part 1 and the watch scene)
  'Officer A': { file: 'patrol', body: 'patrol', color: '#2A3A5A', role: 'a uniformed officer by the wall at the hearing' },
  'Officer B': { file: 'jh-dex', lite: true, color: '#2A3A5A', role: 'a uniformed officer by the wall at the hearing', cloth: [{ mat: '^(puffer|clothes)', color: '#1C2436', fabric: 'coat', rough: 0.9 }] },
  'Sleeping man': { file: 'john', lite: true, color: '#7A7A6A', role: 'a man asleep in the hospital corridor' },
  'Supervisor': { file: 'jh-director-b', lite: true, color: '#6A6A7A', role: 'Doug\'s supervisor, a grey suit', cloth: DARK('#4A4C52', '^suit') },
  'Pianist': { file: 'old-boss', lite: true, color: '#5A4A3A', role: 'the pianist at the bar' },
  'Tech': { file: 'jh-intern-b', lite: true, color: '#4A5A5A', role: 'the tech who fits Jake\'s watch: a dark polo', cloth: [{ mat: '^(uniform|clothes)', color: '#24262A', fabric: 'jersey', rough: 0.9 }] },
};
const HAND = path.join(GM, 'public/storykit/cast/hand');
const EXTRAS_LITE = path.join(BODIES, '..', 'extras');
const EXTRAS: Record<string, { file: string, color: string, role: string, scale?: number, strip?: string[], idle?: string, lite?: boolean, cloth?: any[], hair?: string, body?: string }> = {
  Mother: { file: 'young-mother', color: '#9A7FB8', role: 'a customer at Reyes Market, her toddler on her hip' },
  Toddler: { file: 'milo', color: '#7FB89A', role: 'her toddler', scale: 0.7, strip: ['backpack'] },
  'Old man': { file: 'old-boss', color: '#B89A7F', role: 'a customer at Reyes Market, buying lottery tickets' },
  // (s2q2, places: the rooms' own regulars, no lines, seated on the room's idle (ROOM_EXTRAS below). The noodle counter at
  // 08:23 and Tidewater at 1 pm had every other seat empty. None of them is anyone the story names elsewhere)
  'Noodle regular': { file: 'john', lite: true, color: '#8A9AA8', role: 'a regular at the noodle counter, over his bowl' },
  'Noodle regular 2': { file: 'agnes', lite: true, color: '#A89A8A', role: 'a regular at the noodle counter, her tea and the paper' },
  'Tidewater diner': { file: 'carissa', lite: true, color: '#9AA88A', role: 'a diner at Tidewater' },
  'Tidewater diner 2': { file: 'pell', lite: true, color: '#8AA89A', role: 'a diner at Tidewater' },
  'Tidewater diner 3': { file: 'jh-director-b', lite: true, color: '#A88A9A', role: 'a diner at Tidewater' },
  'Tidewater diner 4': { file: 'jh-intern-a', lite: true, color: '#9A8AA8', role: 'a diner at Tidewater' },
  'Tidewater server': { file: 'pedro', lite: true, color: '#8A8A8A', role: 'a server at Tidewater, crossing the room' },
  ...HWSR_EXTRAS,
};
const extraCast: Record<string, any> = {};
for (const [nm, e] of Object.entries(EXTRAS)) {
  // (hwsr: an extra on one of the story's own bodies (Officer A on Boyd's patrol body): its links as the cast's)
  if (e.body) { const glb = link(`${e.body}.glb`), ph = link(`${e.body}-phone.glb`); if (glb) extraCast[nm] = { color: e.color, role: e.role, glb, ...(ph ? { glbPhone: ph } : {}), idle: 'idle', walk: 'walk' }; continue; }
  const src = path.join(HAND, `${e.file}.glb`); if (!existsSync(src)) continue;
  // (s2q2: a room's regulars on lighter copies, HotelWeek/cast/extras/<file>-1k.glb (textures at 1,024 px) and -phone.glb (512
  // px), made from GameMog's hand-built bodies by gltf-transform resize + meshopt: a full body's 2,048 px maps are ~100 MB of
  // GPU memory each, and these sit 3-6 m off in the background. The market's three keep their own bodies)
  const lite = (k: string) => { const f = path.join(EXTRAS_LITE, `${e.file}-${k}.glb`); return existsSync(f) ? f : null; };
  const desk = (e as any).lite ? lite('1k') : null, ph = (e as any).lite ? lite('phone') : null;
  const put = (from: string, name: string) => { const dst = path.join(OUT, 'bodies', name); try { if (lstatSync(dst)) unlinkSync(dst); } catch {} symlinkSync(from, dst); return `bodies/${name}`; };
  const glb = put(desk || src, `extra-${e.file}.glb`), glbPhone = ph ? put(ph, `extra-${e.file}-phone.glb`) : null;
  extraCast[nm] = { color: e.color, role: e.role, glb, ...(glbPhone ? { glbPhone } : {}), idle: e.idle || 'idle', walk: 'walk', ...(e.scale ? { scale: e.scale } : {}), ...(e.strip ? { strip: e.strip } : {}), ...(e.cloth ? { cloth: e.cloth } : {}), ...(e.hair ? { hair: e.hair } : {}) };
}

// (a ritual's beats through the gate's own step conversion: each beat's steps carried as a step's `do`, which
// toRunnerPack converts, then put back by beat)
const BEAT = '__hwBeat';
for (const m of pack.acts.flatMap((x: any) => x.missions)) for (const s of m.steps) if (s.type === 'ritual' && s.beats) {
  s.do = Object.entries(s.beats).flatMap(([b, list]: [string, any]) => (list as any[]).map((x) => ({ ...x, [BEAT]: b })));
  s[BEAT] = Object.keys(s.beats);
}
const world = toRunnerPack(pack, { cast });
const nameOf = (id: string) => pack.cast.find((c: any) => c.id === id)?.sheet?.name || pack.cast.find((c: any) => c.id === id)?.name || id;
for (const m of world.missions) for (const s of m.steps) if (s.type === 'ritual' && s.do) {
  const beats: Record<string, any[]> = Object.fromEntries((s[BEAT] || []).map((b: string) => [b, []]));
  for (const x of s.do) { const b = x[BEAT]; delete x[BEAT]; (beats[b] ||= []).push(x); }
  s.beats = beats; delete s.do; delete s[BEAT];
}
// (round 2, 13 on a phone: Ocampo's "Mr. Fourteen-twelve" close re-aimed for the tall frame spent its bottom 28% on the
// white counter. Its own portrait lens: low, just over the counter's top from the guest's side, the counter a thin strip,
// his eyes a third down; the words and the timing as written)
for (const m of world.missions) for (const s of m.steps) if (s.type === 'ritual') for (const x of s.beats?.lobby || []) {
  const sh = x.type === 'cutscene' && x.set?.room === 'hotel-lobby' ? x.shots?.[1] : null;
  // (round 3, the framing assert: the computer's lens stood 0.5 m from Jake's head, inside him at the counter (his body
  // over a fifth of the picture by the assert, only hidden by the near plane): in front of him and off to the side, a
  // clean single on Ocampo)
  if (sh && /Ocampo/.test(JSON.stringify(sh.look || ''))) sh.cam = { rel: 'Ocampo', right: 0.6, up: 0.05, fwd: 1.2 };
  // (loop 3 integration: the places crew's guest register on its steep rest and the desk bell stand between this lens and
  // Ocampo at the lens's old height (up -0.38, under the desk's top line): the phone's 13 was the register's pages and the
  // bell's dome, his face cut by the top edge. The lens up at his chest, over the register's top)
  if (sh && /Ocampo/.test(JSON.stringify(sh.look || ''))) sh.port = { cam: { rel: 'Ocampo', right: 0.6, up: -0.12, fwd: 1.15 }, look: { rel: 'Ocampo', up: -0.08, right: -0.06 }, fov: 50, third: 0.2, open: 1 }; // (round 3: wider, and off to the side of Jake (the lens had stood in his body at the counter, only the near plane hiding him), his gesturing hands both inside the frame; his right had been cut by the edge)
}
// the phone copies, the clock, the cars
for (const [id, f] of Object.entries(phone)) { const c = world.cast[nameOf(id)]; if (c && c.glb) c.glbPhone = f; }
// (the standard human, 1 Dec: each standard body's own collarbone hold, an 18-25 deg relaxed slope in Dan's idle by
// HotelWeek/cast/tools/anatomy-check.mjs. HotelWeek/cast/standard/install-cast.sh writes them into the bodies folder as
// standard-holds.json { "<body file>": [lo, hi] } for the bodies it installed and no others, so a round-3 body never
// stands on a standard body's hold. Without the file nothing changes)
{ const hf = path.join(BODIES, 'standard-holds.json');
  const hold: Record<string, [number, number]> = existsSync(hf) ? JSON.parse(readFileSync(hf, 'utf8')) : {};
  // (C3.1: a t2/t2b face on the same body keeps that body's hold: Dana's, Victor's, Ruiz's and Lucy's were lost with C3's
  // t2 faces, their collarbones back up in Dan's idle shrug: the owner's "shoulders need work", Dana at the door)
  for (const [id, file] of Object.entries(BODY_OF)) { const h = hold[file] || hold[String(file).replace(/(-t[23])[b-z]$/, '$1')] || hold[String(file).replace(/-t[23][b-z]?$/, '')], c = world.cast[nameOf(id)];
    if (c && c.glb && Array.isArray(h) && h.length === 2) c.shoulders = h; } }
// (s2q2 characters: each body's own arm hang, `hang` (wagmi/retarget.js danOn opt.hang), from hw-hangs.json by its body
// file. One FORGED_HANG for every forged body put the fingers 5-90 % inside the hips' cloth at its idle: Jake's
// fingertips under his jeans with one knuckle out, the "detached finger" at his fly on phones (s2r1-09). Fitted by
// HotelWeek/cast/tools/hangfit.mjs (no hand point inside the hips', legs' or a jacket skirt's cloth at 7 moments of each
// clip, the collarbone hold as here); --no-hangs: FORGED_HANG for all, as before)
if (!a.includes('--no-hangs')) { const hf = path.join(path.dirname(new URL(import.meta.url).pathname), 'hw-hangs.json');
  const H: Record<string, any> = existsSync(hf) ? JSON.parse(readFileSync(hf, 'utf8')) : {};
  for (const c of Object.values(world.cast) as any[]) { const f = c && c.glb ? path.basename(String(c.glb), '.glb') : null;
    // (C3.1: a t2/t2b/t3 face on the same body keeps that body's own fitted hang: dana-t2b is dana's clothes and arms)
    // (C3.2: and a -c32 or -ship body keeps its base's hang: park-t2-c32 -> park-t2 -> park; C4.3: a -t2c/-t2d fix too)
    const base = (x: string) => x.replace(/-(c32|ship)$/, '').replace(/-t[23][b-z]?$/, '');
    const hk = f && (H[f] ? f : H[f.replace(/-(c32|ship)$/, '')] ? f.replace(/-(c32|ship)$/, '') : H[base(f)] ? base(f) : null);
    if (hk && typeof H[hk] === 'object') c.hang = H[hk]; } }
// (a ride's talk by the speaker's name, as the gate gives a cutscene's lines: toRunnerPack leaves a robotaxi's and a police
// ride's talk on cast ids, so the Waymo's lines were captioned DRIFTLINE, its old id)
{ const ids = new Set(pack.cast.map((c: any) => c.id));
  const fix = (o: any): void => { if (Array.isArray(o)) { o.forEach(fix); return; } if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.talk)) for (const l of o.talk) if (l && typeof l.who === 'string' && ids.has(l.who)) l.who = nameOf(l.who);
    for (const v of Object.values(o)) if (v && typeof v === 'object') fix(v); };
  fix(world.missions); }
// (staging the converter corrects, by mission and step id: the story's words and beats untouched)
// - N1's drop-off at the Clift: the city's pavement on the hotel's side of Geary is a metre wide and the hotel's front
//   (its piers, the revolving door's drum) stands on it. @halcyon put Jake's car at the door and Jake out of it into
//   the drum, his car at his elbow, and the drop-off's over-the-shoulder lenses ended in the granite, the drum's glass
//   or his own head: a navy screen. The night now starts 8 m east of the door, between two piers, Jake facing east
//   along the hotel's front, his car left 10 m back at the kerb facing away (its headlamps not in the lens; places.js { at, car }), Doug a step ahead of him; the
//   drop-off's shots are written from the street side (the road is on Jake's left), the lit lobby windows behind them.
const CLIFT_KERB = { at: [-853.78, 208.83, 99], car: [-863.6, 208.1, -81], name: 'Geary St at Taylor St' };
const fromRoad = (who: string, at: string, fov: number, extra: any = {}) => ({ cam: { rel: who, right: who === 'player' ? -1.25 : 1.25, up: 0.08, fwd: -0.85 }, look: { rel: at }, fov, ...extra });
// - M02's aisle: its establishing lens 1.5 m over Jake's head and 4.3 m off pressed into the market's ceiling (clampLens)
//   and looked down on the tops of their heads; an eye-level wide from the produce instead, the counter and the shelves
//   behind Victor.
// - Mission 02 at Reyes Market (the characters crew, 30 Nov; NARRATIVE "Two masked men", "The dish towel", "Ninety
//   seconds"): the robbery's two men in knit balaclavas and work gloves (wardrobe.js), the shorter one (Kessler) at the
//   door with the pistol out over the room, the other (Mercer's voice) at the counter; Jake down behind the avocados;
//   the mother with her toddler and the old man with his tickets down by the shelves. After it Victor on his back on the
//   floor in front of the counter, Jake on his knees over him pressing the folded towel down with both hands, the phone
//   at his chin; Doug in at the door, then down on a knee by Victor; the customers where Doug's lines find them. The
//   lenses that the people's own frames can't give (a man on the floor) written in the room's frame.
// (q2, places: Doug's cast name is the story's, "Det. Doug" since the owner's 30 Nov rename (03c0d6a8): the staging's
// 'Doug' had matched nobody, so 08/09 had no Doug at the door and his lenses aimed at nothing, N1's drop-off the same)
const DOUG = nameOf('doug');
const MKT = { victor: [0.12, -1.05], jake: [1.3, -1.74], dougDown: [1.55, -0.42], dougDoor: [1.45, -3.35], mother: [-1.9, -1.55], toddler: [-1.72, -1.25], oldman: [-2.72, -0.35] };
const masked = ['balaclava', 'gloves'];
// (Goonstown Phase C, the Goon Squad in their own gear: the quilted black puffer (wardrobe.js 'puffer'), the balaclava with
// each man's painted grin, work gloves: 'sweat' Mercer, 'flat' Kessler, 'tread' Boyd, 'grin' Duke)
// (C3.1.1, the owner: the goons' "crazy white strip on the mouth is unnecessary": every Goon Squad balaclava a plain black knit
// one, the eye and mouth holes only, no painted grin, nothing lit. --grins: as C3)
const GOON = (grin: string) => ['puffer', a.includes('--grins') ? `balaclava-${grin}` : 'balaclava', 'gloves'];
const MANDI = nameOf('mandi'), DUKE = nameOf('duke');
const customers = (down: boolean) => [
  { who: 'Mother', at: MKT.mother, face: down ? 'Kessler' : DOUG, pose: 'crouch', hug: 'Toddler' },
  { who: 'Toddler', at: MKT.toddler, face: 'Mother', pose: 'idle', hug: 'Mother' },
  { who: 'Old man', at: MKT.oldman, face: down ? 'Kessler' : DOUG, pose: down ? 'crouch' : 'idle', prop: 'tickets', ...(down ? {} : { hand: { side: 'R', at: [0.14, 1.12, 0.3], k: 0.9 } }) },
];
const DOUG_BELT = [
  { side: 'R', at: [0.12, 1.03, 0.13], pole: [0.55, 0.95, -0.3], palm: [[0.25, -1, 0.15], [-0.7, 0, 0.7]] },
  { side: 'L', at: [-0.12, 1.03, 0.13], pole: [-0.55, 0.95, -0.3], palm: [[-0.25, -1, 0.15], [0.7, 0, 0.7]] }];
const victorDown = { who: 'Victor', at: MKT.victor, face: -90, pose: 'lie', look: 'Jake' };
// (round 2, the owner: Jake wears white earbuds while he helps Victor, on the line to 911; the phone that had been pinned
// at his chin (an untextured slab with no hand on it, through his cheek) is gone: the call is in his ears and on the HUD)
const jakePress = { who: 'Jake', at: MKT.jake, face: 0, pose: 'kneel', press: { who: 'Victor', side: 'R', lean: 1.25 }, wear: ['earbuds'], look: 'Victor' };
// (the doorstep's lenses by the house front's own marks (runner.js camPt { front }): the door is back in the entry's
// arch, and a lens worked out from the people's heads ended in its walls. Doug's lines keep their own frames)
// (round 2, 12: the over-the-shoulder held Dana full length with 40% headroom and no shoulder of his; now waist-up, her
// eyes on the upper third, his shoulder and the back of his head the foreground on the left; she stands in the porch's
// shade, so the people's key is a warm door spill at under half its weight there, not the sunlit wall's)
// (round 3, the phone: the over-the-shoulder from a little further round, so his head and shoulder are the frame's left
// edge and Dana stands clear of them to below the knee: the tall frame from the computer's lens had his hair over her
// waist down (loop2-slice-30, and the framing assert))
// (1 Dec, the owner's play (6.webp): the back of Jake's head filled the frame's lower left over Dana. The computer's lens
// from the other side of the stairs' line, 26 degrees off his head: Dana square in the door, Jake out of the frame)
const toDana = { cam: { front: 'stairFoot', out: 2.0, along: 0.25, up: 1.62 }, look: { front: 'threshold', out: 0.05, up: 1.36 }, fov: 21, keyK: 0.45, warm: true,
  port: { cam: { front: 'stairFoot', out: 2.0, along: -1.2, up: 1.66 }, look: { front: 'threshold', out: 0.05, up: 1.2 }, fov: 32, open: 1, third: 0.05 } };
// (Jake's head where runner.js FRONTS stands him: 1.05 m out from the stairs' foot, 0.35 along; the lens's look a point,
// not his head, so the lens is not pulled out of the city's wall behind the door, which the front stands in)
// (C4.1, the owner's lead: Jake's lines were shot from the porch's top step, a lens over his head looking down at his
// crown against the black street. Now from the stairs' foot at his own eye level, his face to the door's warm spill)
const toJake = { cam: { front: 'stairFoot', out: 0.12, along: 0.1, up: 1.56 }, look: { front: 'stairFoot', out: 1.05, along: -0.35, up: 1.55 }, fov: 36, warm: true, keyK: 0.7 };
const doorLenses = (id: string) => id === 'door'
  ? [{ cam: { front: 'stairFoot', out: 4.6, along: -1.9, up: 1.5 }, look: { front: 'stairFoot', out: 0.35, up: 1.25 }, fov: 42, dur: 2.6 }, toDana, toJake, null, toDana, null, toDana, toJake, toDana, toDana, toJake, toDana]
  : [null, toJake, null];
// - Reyes Market's coverage (the quality loop's 06-09), the market's own frame (rooms-hw.js reyesMarket: the window and
//   the door in the front wall at z -4.2, the counter along z at x 2.0-2.8, the gondolas from z 0.7, the coolers and
//   the shop's sign at the back, z 3.4-4.2). The lenses stand at the front by the door with the evening window behind
//   them, so faces take the golden spill and the background is the shop (not the bright glass behind a head):
//   06 an eye-level two-shot across the counter's end, Jake and Victor each opened a little to the lens (`face` in
//      degrees, their look still on each other);
//   07 a low medium-wide on the gunman sweeping the room from the end of the middle gondola: his gloved hands at the
//      picture's middle, the shop's sign whole and clear of him on the left, nothing between him and the lens;
//   08 Jake kneeling over Victor, down against the counter's front with the towel on the counter above them;
//   09 opens on Doug over Jake's shoulder, eye level, Doug's face in the window light on the right third, the aisles
//      behind him. A `port` is the shot's own lens on a phone held upright (runner.js portFill)
// (integrated, quality loop 1: the market's people, poses and lenses for 07-09 are the characters crew's (the masked men,
//  Victor on his back, the towel pressed); 06's aisle and the phone lenses (`port`, by person, so they follow the marks)
//  are the cinema crew's)
// (round 3, display only: a pass card's line that is a writer's note to the team, not a line for the player, is not shown
// (the card keeps its title, time and NEXT); the pack's words are not changed. M02's 'The player knows what Jake does not:
// Doug is tied to the shooter.' also gave away the twist under MISSION PASSED; M06's 'This is the emotional midpoint of the
// week.'. No mission has an outro of its own to show instead. hw-check.mjs authorNote flags any other at conversion)
const PASS_HIDE = { passLine: '' };
// ---- hws2q1, the cinema crew (1 Dec): the rest of Act I (M03, M04, N2) staged and lensed. Words and timing untouched.
// - The street scenes at the kerb beside Det. Doug's interceptor (runner.js kerbStage: the car parked against the kerb, the
//   people on the pavement by it in the kerb's frame, `along` m down the kerb from the car's middle and `out` m from the
//   kerb line; lenses written in that frame, { kerb: [along, out, up] }, from the road or the kerb's edge, never in a wall).
// - M03's coffee: Doug leaning at the interceptor's tail on the Clift's kerb, Jake a step off: a two-shot from Geary and
//   over-the-shoulders from the kerb's edge (the beat jump's lens had stood in the Clift's front wall, s2r0-02).
// - The lineup at the station: the patrol cruiser at the kerb, Teo held at its rear door by Boyd, Jake and Doug up the
//   pavement; Doug's lines over Jake's shoulder, Jake's on a clean single from beside Doug (09's 34-73% of Doug's back).
// - M04's van call: Doug at the passenger door, Jake across the roof at the driver's (Doug throws him the keys over it),
//   the white van at the kerb ahead in the two-shot. The bag: the van stopped ahead of the interceptor, Doug between the two.
// - Sets: the noodle counter's lenses off Hoang and out of Jake's line, the lunch seated at the middle table (a third
//   chair, rooms.js) at eye level with Price's face to the lens, the Night Two lobby's lenses off Ocampo and the orchid.
const K = (along: number, out: number, up: number) => ({ kerb: [along, out, up] });
// (Goonstown Phase C, the Clift kerb ambush's lenses, in the kerb's frame (K: along the kerb, out from it, up): every lens on
// the pavement looking out over the people to Geary in the morning fog (the street, the stopped Waymo, the van across its
// nose), never into the hotel's lit frontage; the fight on medium two-shots and a low one, the lines on close singles)
const CQ = (cam: any, look: any, fov: number, x: any = {}) => ({ cam, look, fov, port: { cam, look, fov: Math.min(70, fov * 1.55), open: 1 }, ...x });
// (the lead's notes on k7: Mandi's "Cute." a hero shot, low and waist-up, the fur taken down so its texture reads; the
// white car framed on "Whose car is this?"; the whole scene inside the Goonstown grade, deep shadows, not flat bright)
const CURB_GRADE = { exposure: 0.8, contrast: 1.12, saturation: 0.95 };
// (C2, the C1 leftovers: "Cute." a real hero shot: from in front of her and a little low, three-quarter, her face clear
// of the coat's collar (the lens had stood behind her shoulder, the fur over her face); and every single on the
// pavement side looking out to Geary's fog, the speaker framed on her or his own (the grammar's over-the-shoulders
// had swung round to the hotel's lit frontage behind them). The fight on a medium two-shot of the pair)
const KSINGLE = (who: string, along: number) => CQ(K(along, -2.5, 1.62), { rel: who, up: -0.06 }, 30);
const KFIGHT = CQ(K(-1.85, -3.4, 1.25), K(-1.85, 0.35, 1.05), 38);
const CURB_LENSES = [
  CQ(K(-12, -4.8, 2.4), K(-2.0, 0.3, 1.2), 46, { dur: 3.0 }),
  CQ(K(-3.0, -3.2, 1.4), K(6.0, -1.2, 0.9), 40),
  KSINGLE('Kessler', -5.3),
  { cam: { rel: MANDI, right: 0.5, up: -0.22, fwd: 0.95 }, look: { rel: MANDI, up: -0.06 }, fov: 34, grade: { exposure: 0.62, contrast: 1.18, saturation: 0.95 },
    port: { cam: { rel: MANDI, right: 0.45, up: -0.3, fwd: 2.1 }, look: { rel: MANDI, up: -0.12 }, fov: 42, open: 1 } },
  KFIGHT, KFIGHT, KFIGHT,
  KSINGLE(DUKE, -2.6),
  // (C2.1: Jake's and Mandi's singles from in front of them (the street side, three-quarter): KSINGLE's lens at -3.7 stood
  // behind both, her coat's back and his shoulder to the lens, Duke's head across her)
  CQ(K(-6.1, -2.6, 1.6), { rel: 'Jake', up: -0.06 }, 30),
  { cam: { rel: MANDI, right: 0.85, up: -0.1, fwd: 1.2 }, look: { rel: MANDI, up: -0.06 }, fov: 32, port: { cam: { rel: MANDI, right: 0.6, up: -0.15, fwd: 1.6 }, look: { rel: MANDI, up: -0.1 }, fov: 46, open: 1 } },
  CQ(K(-6.2, -3.0, 1.1), K(-9.0, -1.0, 0.7), 34),
  { cam: { rel: MANDI, right: 0.85, up: -0.1, fwd: 1.2 }, look: { rel: MANDI, up: -0.06 }, fov: 32, port: { cam: { rel: MANDI, right: 0.6, up: -0.15, fwd: 1.6 }, look: { rel: MANDI, up: -0.1 }, fov: 46, open: 1 } },
];
const S2_DOUG = 'Det. Doug';
// (hws2q2 cinema, 02: the coffee two-shot had looked square into the Clift's frontage (a flat dark wall over the right half,
// the amber window, both men in strict profile; the phone a full-length Doug offering the cups to no one, Jake at 0.97 of
// the width). The two turned a little more to the street (kerb face 55 / 125: 35 degrees off profile to the lens in
// Geary), Jake's eyes on Doug's (on / at). The phone: over Jake's shoulder from up the pavement, Doug waist-up facing him
// with Geary's depth behind him. (A lens swung down the street showed the car and the frontage, not the street: the
// pavement is a metre wide and the frontage stands on it, so the street side stays the facade's crew's)
const COFFEE_TWO = { cam: K(-4.6, -3.6, 1.6), look: K(-3.9, 0.3, 1.45), fov: 46, on: 'player', at: S2_DOUG,
  port: { cam: K(-8.8, 0.15, 1.72), look: { rel: S2_DOUG, up: -0.12 }, fov: 28, open: 1, third: 0.12, aim: false } };
// (hws2q2 cinema, 12: "Stay on the white van." had looked across the roof at Doug with the van out of the frame and the
// roof's highlight over the phone's lower half (s2r1-12). Down the cruiser's length from behind it in the lane: Jake's
// shoulder at the left edge at the driver's door, Doug three-quarter on the far side of the roof, the white van at the kerb
// ahead between them. The phone: from the pavement behind Doug, his face over the van's flank, the roof out of the frame)
const VAN_ROOF_J = { cam: K(-6.0, -3.8, 1.75), look: K(2.16, 0.0, 1.5), fov: 24, on: S2_DOUG, at: 'player',
  port: { cam: K(-4.6, 1.5, 1.6), look: K(4.23, -0.22, 1.45), fov: 30, open: 1, third: 0.15, aim: false } };
const BAG_DOUG = { cam: K(-0.65, 1.95, 1.75), look: { rel: S2_DOUG, up: -0.1 }, fov: 34 };
const NOODLE_HOANG = { cam: [0.6, 1.5, 1.05], look: [-1.2, 1.62, 0.6], fov: 36 };
// (hws2q2 cinema, 04: "This is Jake. He's famous." The lens had sat low behind the counter's front (the phone: the counter
// and its red panel over half the frame, Jake out of it; the computer: both men looking down, the counterman a half head
// cut at the edge). The computer: from the kitchen's back, clear of the shelves and the stock pots' steam, high enough to
// see over the counter, both men turned to him and looking past the lens, his shoulder the right edge (about 10%).
// The phone: from the kitchen's far end, up the counter, both men in its middle band (Doug 0.28, Jake 0.64), their
// three-quarter faces to Hoang just off the frame, the counter's top a strip at the foot)
const NOODLE_DOUG = { cam: [-1.9, 1.75, -1.55], look: [-0.05, 1.28, -0.1], fov: 50, port: { cam: [-1.5, 1.8, 3.1], look: [-0.05, 1.25, -0.4], fov: 42, open: 1, third: 0.15, aim: false } };
// (hws2q2 cinema: Ocampo's lines over Jake's shoulder had him over 38% of the frame (the gate's n2-ritual-1); a clean
// three-quarter single of Ocampo now from the guest's side of the desk, a step off Jake's line, Jake out of the frame)
const LOBBY_OCAMPO = { cam: [3.3, 1.62, 0.65], look: [4.3, 1.5, 1.6], fov: 34, port: { cam: [3.3, 1.62, 0.65], look: [4.3, 1.48, 1.45], fov: 40, open: 1 } };
const S2Q1_CINEMA: Record<string, any> = {
  'M03/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  // (each turned a little to the street, so the two-shot from Geary has both faces: face is degrees off the kerb's way,
  // + toward the road)
  'M03/coffee': { place: CLIFT_KERB, kerb: { hero: { along: -5.0, out: 0.55, face: 55 }, people: { [S2_DOUG]: { along: -3.4, out: 0.25, face: 125 } } },
    reshoot: [{ cam: K(-4.0, -4.6, 1.5), look: K(-4.2, 0.4, 1.45), fov: 42, dur: 2.6, port: { cam: K(-4.4, -3.8, 1.5), look: K(-4.3, 0.4, 1.5), fov: 54 } },
      COFFEE_TWO, { cam: K(-3.0, -1.6, 1.65), look: { rel: 'player', up: -0.05 }, fov: 34 }, COFFEE_TWO] },
  // (hws2q2 cinema, 12: @soma-building is the corner of Folsom and Hawthorne itself, so the kerb found there was the corner's
  // plaza edge and the cruiser stood on paving by the tower with no road before it (s2r1-12). The scene played 60 m up
  // Folsom St from the corner, mid-block at its kerb; the tail after it starts from the corner as written)
  'M04/van': { place: { at: [416.0, 395.8, 135], name: 'Folsom St, SoMa' }, kerb: { hero: { along: -0.6, out: -2.75, face: S2_DOUG }, people: { [S2_DOUG]: { along: -0.6, out: 0.55, face: 'player' } } },
    cars: [{ car: 'hotel/white-van', name: 'white van', along: 11.5 }],
    reshoot: [{ cam: K(-7.5, 2.2, 1.6), look: K(3.0, -1.0, 1.2), fov: 44, dur: 2.6, port: { cam: K(-6.5, 1.6, 1.6), look: K(1.0, -1.0, 1.4), fov: 56 } },
      VAN_ROOF_J, { cam: K(0.05, 1.25, 1.85), look: { rel: 'player', up: -0.08 }, fov: 36, port: { cam: K(0.4, 2.3, 1.95), look: { rel: 'player', up: -0.15 }, fov: 42 } }, VAN_ROOF_J] },
  'M04/bag': { kerb: { hero: { along: 0.2, out: 1.4, face: S2_DOUG }, people: { [S2_DOUG]: { along: 3.6, out: 0.45, face: 'player' } } },
    cars: [{ car: 'hotel/white-van', name: 'white van', along: 7.0 }],
    reshoot: [{ cam: K(-4.5, 3.2, 1.6), look: K(4.5, -0.3, 1.2), fov: 42, dur: 2.6, port: { cam: K(-3.5, 2.6, 1.6), look: K(3.0, 0.0, 1.3), fov: 54 } },
      { cam: K(4.5, 0.75, 1.82), look: { rel: 'player', up: -0.06 }, fov: 34 }, BAG_DOUG, BAG_DOUG] },
  // (both turned to the counter on their stools, their heads to each other: Doug's talking hands over the counter, not
  // into Jake's chest; the counter's lenses see both faces)
  // (hws2q2 cinema, 04: both had looked down at the counter at each other while Doug introduced Jake to the counterman:
  // their eyes on Hoang, the man they talk to)
  'M03/noodle': { people: { Jake: { face: -90, look: 'Hoang' }, [S2_DOUG]: { face: -90, look: 'Hoang' } }, reshoot: [null, NOODLE_HOANG, NOODLE_DOUG, NOODLE_HOANG, { cam: [-1.55, 1.55, -1.55], look: [-0.05, 1.3, 0.3], fov: 36 }, NOODLE_HOANG, NOODLE_DOUG, NOODLE_HOANG] },
  'N2/lobby2': { reshoot: [{ cam: [1.2, 1.75, 3.6], look: [3.6, 1.35, 1.6], fov: 46, dur: 2.8 }, LOBBY_OCAMPO,
    // (hws2q2 cinema, 15: Jake's "A hundred and twenty-one hours." had been said straight down the lens from 0.55 m off
    // Ocampo's line, she an ear and half her glasses at the edge, the lift's dial on his head; the phone wide (54
    // degrees) with the desk and a dark board over its lower half. A metre off her line now: her shoulder and jaw the
    // left edge (W.hwLensTry: 20% of the frame), his look past the lens to her, the lifts out from behind his head; the
    // phone a 32 degree lens from behind his other shoulder, him on the right third, the desk a strip at its foot)
    { cam: [5.45, 1.75, 0.95], look: [2.9, 1.58, 1.6], fov: 30, port: { cam: [5.8, 1.8, 1.0], look: [2.9, 1.5, 1.72], fov: 32, open: 1, third: 0.2, aim: false } }, LOBBY_OCAMPO] },
};
// ---- hwsr cinema-s3 (1 Dec speed run): Act II part 1 (M05, M06, N3, M07) staged and lensed, every entry in this ONE block,
// spread first in STAGING (lesson 8). Words and timing untouched. Lenses by speaker, as the lunch and the line-up have them:
// each line over the listener's shoulder (OTS3: `side` +1 his right, -1 his left, chosen per room so the lens stays
// inside the walls and both lenses of a pair keep one side of the eye-line), the listener's head and shoulder at the
// frame's edge, the speaker's eyes on the upper third; each with a phone lens (`port`, held as written) from further
// back over the same shoulder, so the tall frame keeps both. Hand props by the kinds the characters crew builds
// ('ultrasound', 'tea-cup', 'card', 'tumbler', 'phone-photo', 'phone-video'; a kind not built yet is simply not drawn).
const OTS3 = (sp: string, li: string, side = 1, o: Record<string, number> = {}) => ({
  cam: { rel: li, fwd: -(o.back ?? 1.4), right: side * (o.side ?? 1.2), up: o.up ?? 0.14 }, look: { rel: sp, up: o.look ?? -0.12 }, fov: o.fov ?? 36, on: sp, at: li,
  port: { cam: { rel: li, fwd: -(o.pback ?? 2.2), right: side * (o.pside ?? 0.95), up: (o.up ?? 0.14) + 0.06 }, look: { rel: sp, up: o.plook ?? -0.28 }, fov: o.pfov ?? 52, open: 1, aim: false } });
// (a shot list by speaker: the story's sub names who talks, the lens table gives that speaker's lens; i0 the scene's wide)
const bySpeaker = (n: number, who: (i: number) => string | null, table: Record<string, any>, wide: any = null, over: Record<number, any> = {}) =>
  Array.from({ length: n }, (_, i) => over[i] ?? (i === 0 && wide ? wide : table[who(i) || ''] ?? null));
const S3D = 'Det. Doug';
// the hospital room (rooms-hw.js hospitalRoom, 4.6 x 5.2): Jake in the visitor's chair, Victor in the bed; Victor's lines over
// Jake's left shoulder (his right is the wall), Jake's over Victor's right from the bed's far side; the room's own wide
// (hwfix2, the owner's 34.webp: "he should be laying flat on hospital bed". Victor sat upright through the mattress, an arm
// through the pillow, Jake hidden behind the tray table. Now Victor lies on his back on the bed, his head on the pillow
// at the bed's head (z -1.1), the blanket over him; the tray table moved to the bed's foot (rooms-hw.js). The lenses are
// written in the room for a man lying down: Victor's lines from behind Jake's right shoulder, high, down onto his face
// on the pillow; Jake's from beside the pillow, over Victor's head, onto Jake in the chair)
const WARD = {
  Victor: { cam: [1.5, 1.62, 1.0], look: [-0.6, 0.97, -1.05], fov: 22, on: 'Victor', at: 'Jake', port: { cam: [1.55, 1.75, 1.2], look: [-0.5, 0.95, -0.85], fov: 46, open: 1, aim: false } },
  Jake: { cam: [-0.3, 1.42, -1.45], look: [0.95, 1.12, 0.4], fov: 36, on: 'Jake', at: 'Victor', port: { cam: [-0.35, 1.5, -1.6], look: [0.8, 1.05, 0.3], fov: 52, open: 1, aim: false } } };
// (C3.2, the owner: "head on the pillow": on his slimmer c32 body, the sling off, his head came to rest at the pillow's far
// end (x -0.76 against its middle at -0.6, measured): from the lens, beside it. Laid 16 cm over, the head mid-pillow)
const WARD_VICTOR = { who: 'Victor', at: [-0.44, 0.55], y: 0.74, face: 0, pose: 'lie', look: 'Jake' };
const WARD_WIDE = { cam: [1.55, 1.65, 2.2], look: [-0.7, 0.95, -1.2], fov: 56, dur: 2.8, port: { cam: [1.3, 1.55, 1.8], look: [-0.55, 1.0, -1.0], fov: 70, open: 1, aim: false } };
const WARD_SUBS = ['Victor', 'Jake'];
// the kitchen (jakeKitchen 5.8 x 5.2): Dana's lines over Jake's right shoulder, Jake's over Dana's left (one side of the
// line), the counter end's wide with the window; the ultrasound's insert on the table between the plates
const KITCHEN = { Dana: OTS3('Dana', 'Jake', 1), Jake: OTS3('Jake', 'Dana', -1) };
const KITCHEN_WIDE = { cam: [2.2, 1.6, 2.2], look: [-1.4, 1.0, -1.0], fov: 58, dur: 2.8, port: { cam: [1.4, 1.55, 2.0], look: [-1.6, 1.1, -1.2], fov: 70, open: 1, aim: false } };
const ULTRA_INSERT = { cam: [1.05, 1.3, 0.1], look: [0.35, 0.77, 0.35], fov: 28, dur: 1.5, port: { cam: [0.95, 1.35, 0.0], look: [0.35, 0.77, 0.35], fov: 36, open: 1, aim: false } };
// the rotunda (cityHallRotunda 22 x 24): the speakers at the lectern facing the dais, seen three-quarter from the dais side;
// the Chair at the dais's middle seat from over the lectern; the wide from behind Jake at the back
const LECTERN = (who: string) => ({ cam: [1.2, 1.62, -3.0], look: { rel: who, up: -0.12 }, fov: 30, on: who,
  port: { cam: [0.8, 1.62, -3.2], look: { rel: who, up: -0.25 }, fov: 40, open: 1, aim: false } });
const CHAIR_LENS = { cam: [0.75, 1.7, -1.4], look: [0, 1.45, -5.4], fov: 30, port: { cam: [0.4, 1.65, -1.5], look: [0, 1.4, -5.4], fov: 38, open: 1, aim: false } };
const HEARING_WIDE = { cam: [-0.2, 2.6, 6.2], look: [0, 1.4, -3.5], fov: 50, dur: 2.8, port: { cam: [-0.8, 2.1, 9.0], look: [-0.2, 1.3, -3.5], fov: 52, open: 1, aim: false } };
const SEAT_ROW = (x: number) => ({ at: [x, 0.6], face: 180, pose: 'sit', seat: 0.45 });
const HEARING_PUBLIC = ([['Tidewater diner', -4.35, 1.6], ['Noodle regular', -2.65, 1.6], ['Party guest 2', 1.85, 1.6], ['Tidewater diner 3', 3.55, 1.6],
  ['Noodle regular 2', -3.5, 2.6], ['Tidewater diner 2', 2.7, 2.6]] as [string, number, number][]).map(([who, x, z]) => ({ who, at: [x, z], face: 180, pose: 'sit', seat: 0.45, look: 'Price' }));
const AT_LECTERN = { at: [0, -0.95], face: 180, pose: 'talk' };
// the park scene by the colonnade west of the dais (the pair at the foot of the west columns, Doug across the floor by the
// officers' wall): Park's lines over Jake's left shoulder, Jake's over Park's right; the wide and the last two-shot from
// beyond the pair on the line to Doug, so he stands small and sharp between them
const PARK = { Park: OTS3('Park', 'Jake', -1), Jake: OTS3('Jake', 'Park', 1) };
const PARK_TWO = (fov: number, dur?: number) => ({ cam: [-8.5, 1.7, -3.9], look: [0.0, 1.35, -2.0], fov, ...(dur ? { dur } : {}), port: { cam: [-9.0, 1.7, -2.6], look: [0, 1.3, -2.3], fov: 52, open: 1, aim: false } });
// the bakery's corner table (bakery 8 x 7; the window behind Park): Park's lines over Jake's right shoulder with the
// window behind her; Jake's from beside Park's shoulder (the window wall 0.6 m behind her leaves no room behind her)
const BAKERY = { Park: OTS3('Park', 'Jake', 1), Jake: { cam: { rel: 'Park', fwd: -0.35, right: -0.9, up: 0.08 }, look: { rel: 'Jake', up: -0.12 }, fov: 40, on: 'Jake', at: 'Park',
  port: { cam: { rel: 'Park', fwd: -0.35, right: -0.9, up: 0.08 }, look: { rel: 'Jake', up: -0.28 }, fov: 50, open: 1, aim: false } } };
const BAKERY_WIDE = { cam: [2.6, 1.62, 0.3], look: [-1.6, 1.0, -2.0], fov: 58, dur: 2.8, port: { cam: [1.2, 1.55, 0.2], look: [-0.9, 0.8, -2.4], fov: 68, open: 1, aim: false } };
const PHOTOS = { cam: [-0.1, 1.45, -1.55], look: [-0.6, 0.75, -2.3], fov: 45, port: { cam: [-0.1, 1.5, -1.5], look: [-0.6, 0.75, -2.3], fov: 55, open: 1, aim: false } };
// the lobby bar (hotelLobby 14 x 11, stools at x -3.6 along z): Jake on the next stool from 'Sit.'; Doug's lines over
// Jake's right shoulder (the room side), Jake's over Doug's left
// (in the room's frame: seated, a body keeps the stool's own facing, so a lens off his head's frame stood on the eye-line)
const BAR = {
  [S3D]: { cam: [-2.6, 1.55, 1.85], look: [-3.6, 1.45, -0.85], fov: 36, on: S3D, at: 'Jake', port: { cam: [-2.85, 1.6, 2.4], look: [-3.6, 1.35, -0.85], fov: 52, open: 1, aim: false } },
  Jake: { cam: [-2.6, 1.6, -2.05], look: [-3.6, 1.4, 0.65], fov: 36, on: 'Jake', at: S3D, port: { cam: [-2.85, 1.65, -2.6], look: [-3.6, 1.3, 0.65], fov: 52, open: 1, aim: false } } };
// (before "Sit.": Jake standing a step off Doug's stool)
const BAR_STAND = {
  [S3D]: { ...OTS3(S3D, 'Jake', -1, { back: 1.1, side: 1.25, up: 0.2, fov: 38 }) },
  Jake: { cam: [-3.45, 1.7, -1.9], look: [-2.75, 1.62, -0.3], fov: 34, on: 'Jake', at: S3D, port: { cam: [-3.45, 1.7, -1.9], look: [-2.75, 1.5, -0.3], fov: 44, open: 1, aim: false } } };
const BAR_WIDE = { cam: [5.6, 1.8, 4.2], look: [-3.0, 1.2, -0.8], fov: 50, dur: 2.8, port: { cam: { rel: 'Jake', fwd: -1.6, right: 0.4, up: 0.25 }, look: { rel: S3D, up: -0.3 }, fov: 50, open: 1, aim: false } };
// the Clift's kerb at 17:00: Det. Doug's marked interceptor parked, Doug leaning at its front wing on the pavement side,
// Jake a step up the pavement; the two-shot from the road ahead of the car, the over-the-shoulders along the pavement
const CURB_DOUG = { cam: K(5.7, -0.3, 1.72), look: { rel: S3D, up: -0.15 }, fov: 34, on: S3D, at: 'player', port: { cam: K(7.8, 0.15, 1.85), look: { rel: S3D, up: -0.3 }, fov: 34, open: 1, aim: false } };
const CURB_JAKE = { cam: K(0.4, 0.5, 1.75), look: { rel: 'player', up: -0.12 }, fov: 34, on: 'player', at: S3D, port: { cam: K(-1.6, 0.35, 1.85), look: { rel: 'player', up: -0.28 }, fov: 34, open: 1, aim: false } };
const CURB_TWO = { cam: K(8.0, -2.6, 1.6), look: K(2.0, 0.2, 1.3), fov: 42, dur: 2.6, on: 'player', at: S3D, port: { cam: K(9.5, -1.2, 1.65), look: K(2.6, 0.3, 1.3), fov: 56, open: 1, aim: false } };
const S3_CINEMA: Record<string, any> = {
  // 04: Jake in the visitor's chair, Victor up against the bed back, his face to Jake; a lens per speaker
  'M05/victor': { people: { Jake: { at: [0.95, 0.4], pose: 'sit', seat: 0.45, face: 'Victor', look: 'Victor' }, Victor: WARD_VICTOR },
    reshoot: bySpeaker(12, (i) => WARD_SUBS[(i + 1) % 2], WARD, WARD_WIDE) },
  'M05/victor-1': { people: { Jake: { at: [0.95, 0.4], pose: 'sit', seat: 0.45, face: 'Victor', look: 'Victor' }, Victor: WARD_VICTOR },
    reshoot: [WARD.Jake, WARD.Victor, WARD.Jake] },
  // 06: the hearing. The Chair at the dais's middle seat; Rosa, Brandt and Price seated in the front row, each up at the
  // lectern for their own lines; Det. Doug seated at the front row's wall end, Mercer standing behind him among the two
  // officers by the wall; Jake standing at the back
  'M05/hearing': { set: { people: [
      { who: 'Jake', at: [-1.0, 7.2], face: 180, pose: 'idle' },
      { who: 'The Chair', at: [0, -5.4], y: 0.3, face: 0, pose: 'sit', seat: 0.45 },
      { who: 'Rosa', ...SEAT_ROW(-1.8) }, { who: 'Brandt', ...SEAT_ROW(1.0) }, { who: 'Price', ...SEAT_ROW(1.85) },
      { who: S3D, ...SEAT_ROW(4.4), look: 'Price' },
      { who: 'Mercer', at: [5.2, -0.6], face: 'Price', pose: 'idle', look: 'Price' },
      // (C3: Chief Che in the front row, in uniform, until he takes the lectern (his speech, shots 5-7))
      { who: 'Chief Che', ...SEAT_ROW(-2.8) },
      { who: 'Officer A', at: [6.5, -1.7], face: 'Price', pose: 'idle' }, { who: 'Officer B', at: [6.9, -0.4], face: 'Price', pose: 'idle' },
      // (hwfix2, the owner's 35.webp: the seated public were the room's instanced busts, faceless dress-form torsos with egg
      // heads ("never show mannequins"): the busts are off (crowd false) and the near rows hold real people, the cast's
      // own extras (their lite bodies), seated facing the dais; the far rows' chairs stand empty)
      ...HEARING_PUBLIC] , crowd: false },
    acts: { 2: [{ who: 'Rosa', ...AT_LECTERN }], 3: [{ who: 'Rosa', ...SEAT_ROW(-1.8) }, { who: 'Brandt', ...AT_LECTERN }], 4: [{ who: 'Brandt', ...SEAT_ROW(1.0) }],
      // (C3: Che's speech came in at shots 5-7 (The Chair's call to him, his three lines): he takes the lectern; the Chair's
      // call to Price at 8 puts him back in his seat; Price at the lectern from 9)
      5: [{ who: 'Chief Che', ...AT_LECTERN }], 8: [{ who: 'Chief Che', ...SEAT_ROW(-2.8) }], 9: [{ who: 'Price', ...AT_LECTERN }] },
    reshoot: [HEARING_WIDE, CHAIR_LENS, LECTERN('Rosa'), LECTERN('Brandt'), CHAIR_LENS, LECTERN('Chief Che'), LECTERN('Chief Che'), LECTERN('Chief Che'), CHAIR_LENS, LECTERN('Price'), LECTERN('Price'),
      // (Price's last line, "...Detective Doug": on Doug seated and Mercer standing behind him, Price's voice over)
      { cam: [2.4, 1.55, -2.6], look: [5.0, 1.3, -0.2], fov: 36, on: S3D, port: { cam: [2.9, 1.5, -2.9], look: [4.8, 1.3, -0.1], fov: 64, open: 1, aim: false } }] },
  // 08: the park scene at the west colonnade, Doug across the rotunda with a supervisor; Park's tea in her left hand, her
  // card to Jake on "call me directly"
  'M05/park': { set: { people: [
      { who: 'Jake', at: [-5.6, -3.0], face: 'Park', look: 'Park', pose: 'idle' },
      { who: 'Park', at: [-6.3, -2.6], face: 'Jake', look: 'Jake', pose: 'talk' },
      { who: S3D, at: [5.5, -1.5], face: 'Supervisor', look: 'Jake', pose: 'talk' },
      { who: 'Supervisor', at: [6.2, -0.9], face: S3D, pose: 'talk' }] },
    acts: { 0: [{ who: 'Park', hold: { L: 'tea-cup' } }], 3: [{ who: 'Park', hold: { R: 'card' } }], 4: [{ who: 'Park', hold: { R: null } }, { who: 'Jake', hold: { R: 'card' } }] },
    reshoot: [PARK_TWO(46, 2.8), PARK.Park, PARK.Jake, PARK.Park, PARK.Jake, { ...PARK_TWO(34), on: 'Park', at: 'Jake' }] },
  // 10: dinner. A lens per speaker across the table; the ultrasound in Dana's hand from her "I was going to wait", on the
  // table at Jake's plate from the next scene
  'M06/dinner': { reshoot: bySpeaker(12, (i) => [null, 'Dana', 'Jake', 'Dana', 'Jake', 'Dana', 'Jake', 'Dana', 'Jake', 'Jake', 'Dana', 'Jake'][i], KITCHEN, KITCHEN_WIDE),
    acts: { 8: [{ who: 'Dana', hold: { R: 'ultrasound' } }] } },
  // ("It's a boy.": Jake's face over Dana's shoulder, her voice)
  'M06/dinner-1': { set: { ultrasound: 'table' }, acts: { 0: [{ who: 'Dana', hold: { R: null } }] },
    reshoot: [KITCHEN.Dana, { ...KITCHEN.Jake, on: 'Jake', at: 'Dana' }, KITCHEN.Jake, KITCHEN.Dana, KITCHEN.Jake, KITCHEN.Dana, KITCHEN.Jake] },
  // 11: the video, lit as the dinner was (one grade through the evening); his phone out to Dana, then in her hand
  'M06/video': { set: { light: 'golden', ultrasound: 'table' },
    acts: { 5: [{ who: 'Jake', hold: { R: 'phone-video' } }], 6: [{ who: 'Jake', hold: { R: null } }, { who: 'Dana', hold: { R: 'phone-video' } }] },
    reshoot: bySpeaker(11, (i) => [null, 'Jake', 'Dana', 'Jake', 'Dana', 'Dana', 'Dana', 'Jake', 'Dana', 'Jake', 'Dana'][i], KITCHEN, KITCHEN_WIDE) },
  // 12-13: Night Three at the bar. Jake in with the ultrasound, over to Doug at "You didn't pick up", on the next stool from
  // "Sit."; Doug's tumbler, then his phone with the posted photo
  'N3/bar': { people: { Jake: { face: S3D, look: S3D } },
    acts: { 0: [{ who: S3D, hold: { R: 'tumbler' } }, { who: 'Jake', hold: { L: 'ultrasound' } }],
      // (r56, the owner's 37/38.webp: Doug upright on his stool, his head up to Jake from "You didn't pick up", not bowed into him)
      2: [{ who: 'Jake', at: [-2.75, -0.3], face: S3D, look: S3D }, { who: S3D, look: 'Jake', stance: 'tall' }],
      5: [{ who: 'Jake', at: [-3.6, 0.65], pose: 'sit', seat: 0.75, face: S3D, look: S3D }, { who: S3D, look: 'Jake' }],
      7: [{ who: 'Jake', hold: { L: null } }], 10: [{ who: S3D, hold: { R: 'phone-photo' } }], 11: [{ who: S3D, hold: { R: 'tumbler' } }] },
    reshoot: [BAR_WIDE, null, BAR_STAND[S3D], BAR_STAND.Jake, BAR_STAND[S3D], BAR[S3D], BAR.Jake, BAR[S3D], BAR.Jake, BAR[S3D], BAR[S3D], BAR.Jake] },
  'N3/bar-1': { people: { Jake: { at: [-3.6, 0.65], pose: 'sit', seat: 0.75, face: S3D, look: S3D } },
    acts: { 0: [{ who: S3D, hold: { R: 'tumbler' } }, { who: S3D, stance: 'tall', look: 'Jake' }], 2: [{ who: S3D, pose: 'idle' }] },
    reshoot: [BAR[S3D], BAR[S3D], BAR[S3D]] },
  // 14: the bakery's corner table, Park's photographs out on it, Jake's finger on Mercer's
  'M07/bakery': { set: { photos: true },
    acts: { 0: [{ who: 'Jake', hand: { side: 'R', at: [0.06, 0.8, 0.42], k: 1 } }], 2: [{ who: 'Jake', hand: null }] },
    reshoot: bySpeaker(12, (i) => [null, 'Park', 'Jake', 'Park', 'Park', 'Park', 'Jake', 'Park', 'Jake', 'Park', 'Jake', 'Park'][i], BAKERY, BAKERY_WIDE, { 5: { ...PHOTOS, on: 'Park' } }) },
  'M07/bakery-1': { set: { photos: true }, reshoot: [BAKERY.Jake, BAKERY.Park] },
  // 15: one last ride. The marked interceptor at the Clift's kerb, Doug at its front wing with an iced coffee in each hand
  'M07/curb': { place: CLIFT_KERB, kerb: { car: false, hero: { along: 4.2, out: 0.6, face: S3D }, people: { [S3D]: { along: 1.9, out: 0.1, face: 'player' } } },
    cars: [{ car: 'hotel/doug-interceptor', name: "Det. Doug's interceptor", along: 0 }],
    acts: { 0: [{ who: S3D, hold: { R: 'coffee', L: 'coffee' } }], 5: [{ who: S3D, hold: { L: null } }, { who: 'player', carry: 'coffee' }] },
    reshoot: [CURB_TWO, CURB_DOUG, CURB_JAKE, CURB_DOUG, CURB_DOUG, CURB_DOUG] },
};
// (and the steps the s3 staging adds round the story's own, words untouched: 02's wake in Room 1412 held under the voicemail
// and his answer (the jump's step id kept on the scene, so ?step=s2-voicemail opens in the room); 07's search at City Hall
// (the jump's id on the walk to its Polk St steps, Mercer and the officers at its front wall); 06's last look at Mercer;
// 11's insert on the ultrasound. Applied after STAGING, below)
function s3Steps(world: any) {
  const M = (id: string) => world.missions.find((m: any) => m.id === id);
  const at = (m: any, id: string) => m ? m.steps.findIndex((s: any) => s.id === id) : -1;
  const m5 = M('M05');
  // (the day cards' first frames on the clock's own hour, not the 'dawn' / 'midday' presets: 'dawn' read as dusk in Act I)
  for (const [id, hr] of [['M05', '08:00'], ['M07', '10:00']]) { const c = M(id)?.steps.find((s: any) => s.type === 'transition'); if (c) c.time = hr; }
  let i = at(m5, 's2-voicemail');
  if (i >= 0) {
    m5.steps[i].id = 's2-vm';
    m5.steps.splice(i, 0, { type: 'cutscene', id: 's2-voicemail', linger: ['voicemail', 'say'],
      set: { room: 'room-1412', time: '07:50', day: 3, night: 2, people: [{ who: 'Jake', at: [1.0, 1.25], pose: 'sit', seat: 0.55, face: -90, hold: { R: 'phone' } }] },
      shots: [{ cam: [-0.4, 1.35, 0.4], look: { rel: 'Jake', up: -0.25 }, fov: 36, dur: 2.4, port: { cam: [-0.6, 1.4, 0.6], look: { rel: 'Jake', up: -0.35 }, fov: 48, open: 1, aim: false } },
        { cam: [-1.2, 1.55, 3.0], look: [0.6, 1.0, 0.2], fov: 56, dur: 2.2, port: { cam: [-0.9, 1.5, 1.5], look: { rel: 'Jake', up: -0.35 }, fov: 60, open: 1, aim: false } }] });
  }
  i = at(m5, 's12-search');
  if (i >= 0) {
    const s = m5.steps[i]; s.id = 's12-look';
    const officers = ['Officer A', 'Officer B'].filter((n) => world.cast[n]);
    m5.steps.splice(i, 0, { type: 'place', id: 's12-search', at: s.at },
      { type: 'npc', id: 's12-mercer', who: 'Mercer', at: { rel: 'player', right: -5, fwd: 8 } },
      ...officers.map((n, k) => ({ type: 'npc', who: n, at: { rel: 'player', right: k ? -6.2 : -3.8, fwd: k ? 9.2 : 8.6 } })));
    const j = at(m5, 's12-look');
    m5.steps.splice(j + 1, 0, { type: 'npc', id: 's12-mercer-off', who: 'Mercer', remove: 's12-mercer' }, ...officers.map((n, k) => ({ type: 'npc', id: `s12-officer${k}-off`, who: n, remove: n })));
  }
  const hearing = m5?.steps.find((s: any) => s.id === 'hearing');
  if (hearing?.shots) hearing.shots.push({ cam: { rel: 'Mercer', fwd: 1.25, right: 0.15, up: 0.02 }, look: { rel: 'Mercer', up: -0.04 }, fov: 26, dur: 1.2, act: [{ who: 'Mercer', look: 'lens' }],
    port: { cam: { rel: 'Mercer', fwd: 1.3, right: 0.1, up: 0.02 }, look: { rel: 'Mercer', up: -0.1 }, fov: 34, open: 1, aim: false } });
  const video = M('M06')?.steps.find((s: any) => s.id === 'video');
  if (video?.shots) video.shots.push({ ...ULTRA_INSERT });
}
// (integrator, s2 round 1: the cinema crew's lineup (a kerb at a parked cruiser) and lunch (the pizzeria's middle table)
// entries are left out here: the places crew's station back lot (runner.js LOTS) and the Tidewater room (fidi-restaurant)
// stage those two scenes, with their own marks and lenses by speaker (below); the two stagings would fight)
// (s2q1, places: Mission 04's lunch. The story's interior 'restaurant' had no room of its own, so the gate's older map put it
// in Mog City's stock pizzeria (OLDER restaurant -> pizzeria: a checker floor, brick, the window's lettering backwards from
// inside). The waterfront restaurant PLACES.md names (fidi-restaurant, "Tidewater", the Embarcadero at Washington St) is
// rooms-hw.js 'fidi-restaurant' now: every set whose interior is one of these is put in its room (a mapping, no words;
// GameMog gen.mjs ROOMS wants the same entry, restaurant: 'fidi-restaurant', for the published pack), its people on the
// room's seated marks round the window table, Price already in his chair with the bay and the bridge behind him)
const NIGHT_STOP = [-904.0, 205.5, 99]; // (hwsr places-2: the Clift's pavement on Geary, 40 m west of its door)
const HW_INTERIOR: Record<string, string> = { restaurant: 'fidi-restaurant',
  // (hwsr places-3: Park's borrowed office above the Post St clinic, rooms-hw.js 'park-office': M11.watch, M13.table and
  // M13.footage, the pack's only 'office' sets; GameMog gen.mjs ROOMS wants office: 'park-office' too for the published pack)
  office: 'park-office' };
// (hwsr places-2, S4-P3: Mission 10's scheme in the back room of Rosa's flower shop (rooms-hw.js 'flower-shop-back'), not the
// stock pizzeria the gate's older map gave it; a mapping, no words)
HW_INTERIOR['flower-shop'] = 'flower-shop-back';
// (Goonstown: Jensen Wong's garage under the Mega Corp tower)
HW_INTERIOR['car-garage'] = 'mega-garage';
const SEATED: Record<string, Record<string, any>> = { 'fidi-restaurant': {
  Price: { at: [1.31, -2.984], face: -11.5, pose: 'sit', seat: 0.5, look: 'Jake' },
  Doug: { at: [0.391, -1.947], face: 108.5, pose: 'sit', seat: 0.5, look: 'Price' },
  Jake: { at: [1.749, -1.67], face: -131.5, pose: 'sit', seat: 0.5, look: 'Price' } } };
// (the lunch's lenses in the room's frame, by who is on screen: Price over the table with the window behind him, Doug from
// beside Jake with the banquette behind, Jake from Price's side with the room and the bar behind; each with its phone lens)
const LUNCH = {
  // (hws2q2 cinema, 10: the phone's wide had Doug's face cut in half at the left edge and Jake's chair back over its lower
  // third. From further back across the room: all three heads whole (Doug 0.11, Jake 0.31, Price 0.66 of the width), the next table's chairs out of the foot, Jake's
  // back under 15%, the bay and the bridge in the windows behind Price)
  wide: { cam: [3.7, 1.72, 0.5], look: [1.0, 1.0, -2.7], fov: 46, dur: 2.8, port: { cam: [4.0, 1.85, -0.2], look: [1.05, 1.2, -2.6], fov: 56, open: 1, third: 0, aim: false } },
  // (the phone's tall frame: from a little to Jake's left, so the bridge's towers stand either side of Price's head)
  // (integrator: the places crew's lens stood beside Jake's chair, and seated he leans to the table into it (the gate: 0.08-
  // 0.31 m from Jake in the played lunch-1, desktop and phone). In front of Price along his own facing, 1.6 m back in the
  // aisle between Jake's and Doug's chairs: 0.7 m clear of both heads, both out of the frame either side, Price square on
  // with the window and the bridge behind him; one lens for both profiles)
  // (hws2q2 cinema, 11: Price dead centre with a bridge tower out of his crown; the phone's lens close and wide, his hands
  // bigger than his head. The look moved past him toward Jake: Price on the left third, his looking room toward Jake on
  // the right, the tower off his head. The phone: from twice as far back between Doug's and Jake's chairs, a long lens,
  // his hands on the table under his chin inside the frame)
  Price: { cam: [0.99, 1.24, -1.42], look: [1.62, 1.17, -2.98], fov: 30, port: { cam: [0.9, 1.3, -0.4], look: [1.31, 1.12, -2.98], fov: 24, open: 1, third: 0.12, aim: false } },
  // (integrator: from beside Jake the line to Doug ran past Jake's head (the played phone 10: Jake over Doug's head 74%, the
  // back of a head in the frame); from across the table between Price and Jake now, Doug's face square on, 0.7 m clear of both)
  Doug: { cam: [1.55, 1.27, -2.35], look: [0.39, 1.16, -1.95], fov: 34, port: { cam: [1.55, 1.27, -2.35], look: [0.39, 1.07, -1.95], fov: 52, open: 1, third: 0.05 } },
  Jake: { cam: [0.92, 1.24, -2.78], look: [1.75, 1.16, -1.67], fov: 34, port: { cam: [0.92, 1.24, -2.78], look: [1.75, 1.07, -1.67], fov: 52, open: 1, third: 0.05 } },
};
// (s2q1, places: Mission 03's line-up on the station's back lot (runner.js LOTS 'station': its marks, a lens by
// { front: mark, out (toward the street), along, up }). Jake and Doug side by side a third of the way in, Teo at the
// cruiser's hood with the bag on it and Boyd at his shoulder: the opening wide from behind them onto Teo; Doug's lines over
// Jake's shoulder with Teo, the bag and the station's back door behind Doug; Jake's over Doug's with the lot's west half,
// its cars and the station's wall behind Jake. The grammar's over-the-shoulders had looked out at the street)
const LINEUP = {
  wide: { cam: { front: 'jake', out: 2.8, along: 3.6, up: 2.0 }, look: { front: 'teo', out: 2.2, along: -1.0, up: 1.0 }, fov: 46, port: { cam: { front: 'jake', out: 3.2, along: 2.6, up: 2.0 }, look: { front: 'teo', out: 2.0, along: -1.2, up: 1.0 }, fov: 62, open: 1, third: 0 } },
  // (integrator: the lens 1.8 m along and 1.2 m out from Jake's mark put his head 0.1 m off the line to Doug (the played
  // 08/09: Jake over Doug's head 31-50%); 1.3 along and 2.4 out leaves him 0.46 m off it and 2.7 m from the lens, a shoulder
  // at the frame's edge)
  // (hws2q2 cinema: the questions face to face (lotFace), each line over the listener's shoulder from 1.3-1.6 m behind him
  // and a metre to the side: the listener's ear, jaw and shoulder the frame's edge (15-20% of it), the speaker's eyes on
  // him (on / at), so a look goes past the lens, not into it (09's Jake had talked straight down the lens, Doug a dark
  // headless shoulder; the over-the-shoulders had Jake over 20-42% of the frame). The phone: from further back with a
  // longer lens, the speaker head to mid-thigh (09's phone was full length), the listener's shoulder at its edge)
  Doug: { cam: { rel: 'player', fwd: -1.3, right: -0.95, up: 0.05 }, look: { rel: 'Det. Doug', up: -0.15 }, fov: 30, on: 'Det. Doug', at: 'player',
    port: { cam: { rel: 'player', fwd: -2.4, right: -0.75, up: 0.15 }, look: { rel: 'Det. Doug', up: 0 }, fov: 20, open: 1 } },
  Jake: { cam: { rel: 'Det. Doug', fwd: -1.6, right: -1.32, up: 0.02 }, look: { rel: 'player', up: -0.12 }, fov: 30, on: 'player', at: 'Det. Doug',
    port: { cam: { rel: 'Det. Doug', fwd: -2.4, right: -0.75, up: 0.08 }, look: { rel: 'player', up: 0 }, fov: 20, open: 1 } },
  // (hws2q2 cinema, 08: "Take your time. That him?" was Doug's over-the-shoulder, square on with the boy hidden behind his
  // shoulder (s2r1-08: a sliver of Teo's face; the phone: one head, the wall and the sky over 45% of it). Doug turned to the
  // boy (lotFace) and the lens on his open side, away from Jake: Doug's three-quarter face on the right third with his look
  // across the frame to Teo, held at the cruiser by Boyd on the left third, both faces clear (W.hwLensTry: Doug 0.61, Teo
  // 0.32 of the width). The phone, from behind Doug's other shoulder a little over it: the boy's face over the top of his
  // shoulder, Doug at the right of the middle band, the lot's ground under them (Doug 0.67, Teo 0.35). Doug's eyes on Teo
  // (on / at), Teo's on him)
  That: { cam: { front: 'doug', along: 1.0, out: 1.8, up: 1.75 }, look: { front: 'doug', along: 0.9, out: -1.5, up: 1.6 }, fov: 46, on: 'Det. Doug', at: 'Teo',
    port: { cam: { front: 'doug', along: -1.4, out: 2.2, up: 1.95 }, look: { front: 'teo', along: -0.4, out: 0.4, up: 1.6 }, fov: 30, open: 1, aim: false } },
};
const lunchLens = (who: string) => LUNCH[(who === 'Det. Doug' ? 'Doug' : who) as keyof typeof LUNCH] || LUNCH.wide;
// ---- S4_CINEMA (speed run, cinema-s4 crew: slice s4's scenes, M08 / N4 / M09 / M10 / N5). Spread FIRST in STAGING (lesson 8)
// so an entry another crew adds for the same step spreads it rather than silently replacing it. Set-space lenses are
// worked out from the people's marks: an over-the-shoulder stands `back` m behind the listener on the line to the speaker
// and `side` m off it, so the lens is a metre or more from every head and outside every body (S4-C19: the generic
// close() lens had stood 0.45-0.94 m from Jake, behind or inside him); the listener's shoulder fills the near third and
// the speaker's eye-line passes beside the lens. The phone's own lens (port, aim false: both held as written) stands
// further back on the same side, so the two heads stack in the tall frame without touching.
type S4XZ = [number, number];
const s4u = (a: S4XZ, b: S4XZ): S4XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
const s4r = (n: number) => Math.round(n * 100) / 100;
const s4ots = (spk: S4XZ, lis: S4XZ, o: { back?: number, side?: number, h?: number, hl?: number, fov?: number, pfov?: number } = {}) => {
  const [ux, uz] = s4u(lis, spk), rx = uz, rz = -ux, back = o.back ?? 1.75, side = o.side ?? 0.75, h = o.h ?? 1.62, hl = o.hl ?? 1.52;
  const cam = [s4r(lis[0] - ux * back + rx * side), h, s4r(lis[1] - uz * back + rz * side)];
  const look = [s4r(spk[0] - rx * side * 0.25), hl, s4r(spk[1] - rz * side * 0.25)];
  const pb = back + 0.4, ps = side + 0.06;
  const pcam = [s4r(lis[0] - ux * pb + rx * ps), h + 0.04, s4r(lis[1] - uz * pb + rz * ps)];
  const plook = [s4r(spk[0] * 0.7 + lis[0] * 0.3), 1.42, s4r(spk[1] * 0.7 + lis[1] * 0.3)];
  return { cam, look, fov: o.fov ?? 34, port: { cam: pcam, look: plook, fov: o.pfov ?? 50, aim: false } };
};
// (a tight single: from the speaker's side of the line, `turn` degrees off the line to the listener, `dist` m out)
const s4single = (spk: S4XZ, lis: S4XZ, turn = 38, dist = 1.45, fov = 28) => {
  const [ux, uz] = s4u(spk, lis), a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), wx = ux * c + uz * s, wz = -ux * s + uz * c;
  const cam = [s4r(spk[0] + wx * dist), 1.6, s4r(spk[1] + wz * dist)];
  return { cam, look: [spk[0], 1.56, spk[1]], fov, port: { cam, look: [spk[0], 1.62, spk[1]], fov: fov + 14, aim: false } };
};
// M08 the glass house (rooms-hw.js glassHouseReception: w 15 x d 10, the Bay glass at z -5, the terrace slider at x -7.5
// z -1.5 (its gap z -1.95..-3.13), the side deck x -13.5..-7.5, the bar at x +6.1, the fire and the way out at z +5)
const S4G = { jake: [-0.6, 1.9] as S4XZ, doug: [-1.7, 0.9] as S4XZ, price: [0.6, 0.6] as S4XZ, priceIn: [2.6, 1.9] as S4XZ, priceOff: [4.4, 2.6] as S4XZ,
  tJake: [-7.12, -1.85] as S4XZ, tMercer: [-9.3, -3.3] as S4XZ, tDoug: [-10.4, -2.3] as S4XZ, tPrice: [-9.0, -1.4] as S4XZ,
  dJake: [0.6, 3.4] as S4XZ, dMercer: [0.1, 4.55] as S4XZ };
const S4_PARTY_PEOPLE = [
  { who: 'Jake', at: S4G.jake, face: DOUG, pose: 'idle', look: DOUG },
  { who: DOUG, at: S4G.doug, face: 'Jake', pose: 'talk', look: 'Jake' },
  { who: 'Price', at: S4G.priceIn, face: 'Jake', pose: 'idle', look: 'Jake', hidden: true },
];
const S4_TERRACE_PEOPLE = (jakePose = 'idle', jakeLook: string | null = DOUG) => [
  // (Jake inside at the slider, his left hand flat on the glass, turned to the deck: the curtain's edge of the gap)
  { who: 'Jake', at: S4G.tJake, face: -90, pose: jakePose, ...(jakeLook ? { look: jakeLook } : {}),
    ...(jakePose === 'phone' ? {} : { hands: [{ side: 'L', at: [-0.18, 1.38, 0.33], k: 0.85 }] }) },
  { who: 'Mercer', at: S4G.tMercer, face: DOUG, pose: 'talk', look: DOUG },
  { who: DOUG, at: S4G.tDoug, face: 'Mercer', pose: 'talk', look: 'Mercer' },
  { who: 'Price', at: S4G.tPrice, face: 'Mercer', pose: 'idle', look: 'Mercer' },
];
// (the three's lines from the deck side looking back at the door: the lens behind Doug on the deck for Mercer's and
// Price's, Jake soft in the slider's gap past them; Doug's over Jake's shoulder through the glass)
const S4_T_MERCER = s4ots(S4G.tMercer, S4G.tDoug, { side: -1.05, back: 1.6 });
const S4_T_PRICE = s4ots(S4G.tPrice, S4G.tDoug, { side: 0.75 });
// (C4.1: Doug's terrace lines had the lens a metre behind Jake at the slider: the back of his head filled the frame on every
// one of them. Now off his shoulder, the line to Doug a metre clear of him)
// (C4.1: Mercer's lines from inside by Jake's shoulder, as Doug's, keyed (the over-the-shoulder out on the deck read black);
// the calm voice in Jake's ear on his three-quarter from inside the room, not his face filling the frame (a lens in front of
// him stood out past the glass and was pulled in to his nose))
const S4_T_MERCER2 = { cam: [-5.0, 1.68, -2.0], look: [-9.3, 1.55, -3.3], fov: 24, keyK: 1.3, warm: true };
const S4_T_JAKE = { cam: [-7.35, 1.6, -0.95], look: [-7.12, 1.52, -1.85], fov: 42, keyK: 1.1, warm: true };
const S4_T_DOUG = { cam: [-5.0, 1.68, -2.45], look: [-10.4, 1.55, -2.3], fov: 24, keyK: 1.3, warm: true, port: { cam: [-5.7, 1.7, -2.4], look: [-8.8, 1.42, -2.25], fov: 46, aim: false } };
const S4_T_WIDE = { cam: [-5.6, 1.62, -0.4], look: [-9.9, 1.42, -2.9], fov: 48, dur: 2.8, port: { cam: [-5.6, 1.62, -0.4], look: [-9.9, 1.4, -3.0], fov: 66, aim: false } };
// N4 and M09 marks: the lobby (desk at x 3.45), the 14th floor hall, Room 1412 (the TV on the console at x -0.83)
const S4N = { lJake: [2.6, 2.4] as S4XZ, lOcampo: [4.3, 1.6] as S4XZ, hJake: [0.1, 4.1] as S4XZ, hDoug: [0.72, 2.0] as S4XZ, tvJake: [1.05, 0.6] as S4XZ,
  tvScreen: { cam: [1.9, 1.35, 1.25], look: [-0.83, 1.22, 0.63], fov: 30, port: { cam: [2.0, 1.35, 1.3], look: [0.1, 1.2, 0.62], fov: 62, aim: false } },
  tvFace: { cam: [0.0, 1.25, 1.15], look: [1.05, 1.12, 0.6], fov: 34, port: { cam: [-0.05, 1.25, 1.2], look: [1.0, 1.12, 0.6], fov: 48, aim: false } },
  tvPort: { cam: [2.0, 1.35, 1.3], look: [0.1, 1.2, 0.62], fov: 62, aim: false } };
const S4_CINEMA: Record<string, Record<string, any>> = {
  // S4-C1 + C19 + C17: the party. Jake at the lounge edge, Doug the host introducing him, Price in from the bar side on
  // shot 3 and gone on 6; Doug takes two flutes on 5 and hands Jake one on 6 (wardrobe 'flute': characters K2). The light
  // is the evening's (20:00 is setkit's golden/amber hour; the story's 'night' had put a moon in the Bay's window)
  // (r59, the lead on the terrace: "a bright pink and peach daylight painting of the Golden Gate". The terrace, the search
  // and the door are 20:50-20:58, after the June sunset (20:35): lit as night at their own time, so the glass shows the
  // Bay at night, the bridge and the city lit, the last of the afterglow low in the west (rooms-hw.js bayView); the party
  // at 20:00 keeps the evening)
  'M08/party': {
    set: { light: 'golden', people: S4_PARTY_PEOPLE },
    reshoot: [
      // 0: the wide from the bar side, the Bay and the bridge in the glass behind them
      { cam: [4.7, 1.72, 3.7], look: [-2.3, 1.3, -1.7], fov: 50, dur: 2.8, port: { cam: [2.9, 1.66, 4.3], look: [-1.3, 1.4, 0.9], fov: 56, aim: false } },
      s4ots(S4G.doug, S4G.jake), s4ots(S4G.jake, S4G.doug),
      s4ots(S4G.price, S4G.jake, { side: -0.75 }), s4ots(S4G.jake, S4G.price, { side: 0.75 }),
      s4ots(S4G.price, S4G.jake, { side: 0.75 }), s4ots(S4G.jake, S4G.doug, { side: -0.75 })],
    acts: {
      2: [{ who: 'Price', hidden: false, walk: { to: S4G.price, secs: 2.2, after: 0.4 } }],
      3: [{ who: 'Price', at: S4G.price, face: 'Jake', look: 'Jake', pose: 'talk' }],
      5: [{ who: DOUG, hold: { R: 'flute', L: 'flute' } }],
      6: [{ who: 'Price', walk: { to: S4G.priceOff, secs: 3.0 } }, { who: DOUG, hold: { R: 'flute', L: null } }, { who: 'player', hold: { R: 'flute' } }] } },
  // S4-C2: the terrace. The three face each other on the deck, not the door; Jake inside at the slider
  'M08/terrace': {
    set: { light: 'night', people: S4_TERRACE_PEOPLE() },
    // (C4.1: 'I shot a grocer!' read black (its single stood in the dark past the deck's rail): Mercer's over-the-shoulder
    // as his first line; the calm voice in Jake's ear on a medium of him, not a face filling the frame)
    reshoot: [S4_T_WIDE, S4_T_MERCER2, S4_T_DOUG, S4_T_MERCER2, S4_T_PRICE, S4_T_PRICE, S4_T_DOUG, S4_T_PRICE, S4_T_JAKE, S4_T_JAKE, S4_T_JAKE] },
  // S4-C3: the record beat inside the set: the terrace held, Jake at the slider with his phone up, then the door. A set
  // cutscene of 3.2 s in place of the street search (structure only: no words; the step's id and checkpoint kept)
  'M08/s5-search': {
    type: 'cutscene', id: 's5-search', at: undefined, label: undefined, secs: undefined, prop: undefined, objective: undefined,
    set: { room: 'glass-house-reception', light: 'night', time: '20:54', day: 4, people: S4_TERRACE_PEOPLE('phone', null) },
    shots: [{ cam: [-5.45, 1.62, -0.95], look: [-9.0, 1.4, -2.5], fov: 40, dur: 3.2, port: { cam: [-5.6, 1.64, -1.2], look: [-8.2, 1.35, -2.3], fov: 54, aim: false } }] },
  // S4-C4 + C19: the door. Jake leaving toward the way out (+z), Mercer cutting in between him and it
  'M08/door': {
    set: { light: 'night', people: [
      { who: 'Jake', at: S4G.dJake, face: 'Mercer', pose: 'idle', look: 'Mercer' },
      { who: 'Mercer', at: S4G.dMercer, face: 'Jake', pose: 'talk', look: 'Jake' }] },
    reshoot: [
      { cam: [-2.6, 1.66, 0.4], look: [1.4, 1.3, 4.6], fov: 46, dur: 2.8, port: { cam: [-1.2, 1.66, 0.6], look: [0.5, 1.4, 4.0], fov: 52, aim: false } },
      s4ots(S4G.dMercer, S4G.dJake, { side: 0.75 }), s4ots(S4G.dJake, S4G.dMercer, { side: 0.75 }), s4ots(S4G.dMercer, S4G.dJake, { side: -0.75 }),
      s4single(S4G.dMercer, S4G.dJake, 52, 1.35, 26)] },
  // S4-C6 + C19: N4, 01:00. The lobby: Jake staggering past the desk, a hand out to it, Ocampo behind it; his line over
  // Jake's shoulder (the Act I lobby lens had stood inside Jake)
  'N4/lobby4': {
    set: { people: [
      { who: 'Jake', at: S4N.lJake, face: 'Ocampo', pose: 'idle', look: 'Ocampo', hands: [{ side: 'R', at: [0.32, 0.98, 0.42], k: 0.8 }] },
      { who: 'Ocampo', at: S4N.lOcampo, face: 'Jake', pose: 'talk', look: 'Jake' }] },
    reshoot: [
      { cam: [-1.2, 1.7, 4.4], look: [3.4, 1.2, 1.8], fov: 46, dur: 2.8, port: { cam: [-0.4, 1.68, 4.2], look: [3.2, 1.25, 1.9], fov: 58, aim: false } },
      s4ots(S4N.lOcampo, S4N.lJake)] },
  // The hallway (rooms-hw.js hotelHallway14: w 2.4, the lift at z +11, 1412's door on the +x wall at z 2.0): Doug down
  // against 1412's door, back to it, looking up at Jake swaying 2 m up the hall toward the lift. ('crouch' stands in for
  // the characters crew's sitFloor (K6): swap the pose when it merges.) The wide from the lift end; Doug from Jake's eye
  // height, his eyes up past the lens; Jake over Doug's shoulder from the floor; Doug rising on the last line
  'N4/hall4': {
    set: { people: [
      { who: 'Jake', at: S4N.hJake, face: DOUG, pose: 'idle', look: DOUG },
      { who: DOUG, at: S4N.hDoug, face: 'Jake', pose: 'crouch', look: 'Jake' }] },
    reshoot: [
      { cam: [-0.62, 1.62, 9.2], look: [0.45, 1.0, 2.2], fov: 40, dur: 2.8, port: { cam: [-0.55, 1.62, 8.6], look: [0.4, 1.05, 2.6], fov: 56, aim: false } },
      { cam: [-0.5, 1.52, 3.0], look: [0.72, 1.2, 2.0], fov: 40, port: { cam: [-0.5, 1.52, 3.05], look: [0.6, 1.25, 2.1], fov: 54, aim: false } },
      { cam: [0.35, 1.0, 0.95], look: [0.1, 1.6, 4.1], fov: 38, port: { cam: [0.3, 1.0, 0.8], look: [0.2, 1.4, 3.6], fov: 54, aim: false } },
      { act: [{ who: DOUG, at: [0.6, 2.3], face: 'Jake', pose: 'idle', look: 'Jake' }], cam: [-0.45, 1.66, 5.5], look: [0.6, 1.5, 2.3], fov: 36,
        port: { cam: [-0.45, 1.66, 5.7], look: [0.4, 1.45, 2.9], fov: 52, aim: false } }] },
  // S4-C9: M09 09:08, the morning news on Room 1412's television (set.tv 'news': the places crew's P6 picture), Jake
  // sitting at the bed's end facing it. 0 over his shoulder to the lit screen; the anchor's lines alternate the screen
  // and his face in its glare; the phone: Jake low, the screen high
  'M09/news': {
    set: { tv: 'news', people: [{ who: 'Jake', at: S4N.tvJake, face: -92, pose: 'sit', seat: 0.55 }] },
    reshoot: [
      { cam: [2.25, 1.45, 0.98], look: [-0.83, 1.2, 0.63], fov: 42, dur: 2.8, port: S4N.tvPort },
      S4N.tvScreen, S4N.tvFace, S4N.tvScreen, S4N.tvFace, S4N.tvScreen] },
  // S4-C15 (lenses only): N5 02:00, the lobby. The wide from the lifts (the desk, Ocampo, Jake in one frame); Ocampo's
  // "I didn't see you." over Jake's shoulder (the Act I lobby lens had landed 0.6 m from Jake). The TV over the desk
  // (P7) and Ocampo's remote (K2) come with the places and characters crews
  'N5/lobby5': {
    set: { people: [
      { who: 'Jake', at: S4N.lJake, face: 'Ocampo', pose: 'idle', look: 'Ocampo' },
      { who: 'Ocampo', at: S4N.lOcampo, face: 'Jake', pose: 'talk', look: 'Jake' }] },
    reshoot: [
      { cam: [-5.6, 1.72, 3.4], look: [3.6, 1.3, 1.8], fov: 40, dur: 2.8, port: { cam: [-4.6, 1.7, 3.3], look: [3.4, 1.3, 1.9], fov: 52, aim: false } },
      s4ots(S4N.lOcampo, S4N.lJake)] },
  // S4-C20 (lesson 1): the lot's steps start AT the lot, the Waymo by him; a jump to them never plays the scene at the
  // mission's start (Reyes Market, 6 km off). The places crew's P2 marks replace these once built
  'M10/s14-npc': { from: '@bridge-lot' }, 'M10/s16-search': { from: '@bridge-lot' },
  'M10/s17-npc': { from: '@bridge-lot', at: { rel: 'player', right: 0.8, fwd: 9 } },
  'M10/s25-walk': { from: '@bridge-lot' },
  // (S4-C14, partly: Doug and Ruiz out of the hidden Jake's lap, across the lot from him; Mercer pacing ahead of him)
  'M10/s18-npc': { at: { rel: 'player', right: -2.5, fwd: 11 } }, 'M10/s19-npc': { at: { rel: 'player', right: 3.5, fwd: 13 } },
  // S4-C8: the morning after. The note and the glass on the nightstand, the bed slept in, Jake up beside it
  'M09/s2-explore': { set: { night: 4, water: true, note: true, mussed: true }, heroAt: [1.55, -0.35], heroFace: 105 },
  // S4-C13: the 22:00 calls on Geary at the Clift's door (the bridge drive starts from @halcyon): the jump to the calls
  // is at the kerb under the canopy
  // (Goonstown C3: Mercer's call, Park's and the Lucy fight are now taken in the alley behind Rosa's, where Jake is: no kerb)
};
// ---- end S4_CINEMA
// ---- hwsr cinema-s5 (1 Dec speed run): Act III part 1 (M11, M12, N6) staged and lensed. Words and timing untouched.
// The Act I lessons: every scene on its story location (the kerb, the room, the shop floor), the story's cars and props
// in frame, over-the-shoulders with the listener in frame and every lens 0.6 m or more from a head, both speakers kept on
// a phone (`port`). Places-3 builds the body shop's apron, Park's office and City Hall's night dressing in parallel: the
// booth and shop marks below are their room-frame numbers (s5 bible); the apron, the bay and City Hall use the kerb frame
// (runner.js kerbStage) until their marks merge. A lens by name (`rel`) follows the people wherever a mark puts them.
const S5_DOUG = 'Det. Doug';
// (a lens and its phone copy: the same place, a wider glass, both heads kept in the tall frame)
const S5L = (cam: any, look: any, fov: number, extra: any = {}) => ({ cam, look, fov, port: { cam, look, fov: Math.min(64, fov + 16), open: 1, third: 0.1, aim: false }, ...extra });
// - the booth (rooms-hw.js bodyShopBooth, frame: the booth z -4..4, its door at z 4 onto the shop floor z 4..12.4).
//   Jake on his knees facing the door, Junie crouched at his left with her phone up by his head, Auntie standing before
//   him (never on his mark again: the story put her at [0,-0.6], inside him), Sal behind him.
const BOOTH = { jake: [0, -0.6], junie: [-0.55, -0.15], auntie: [0.35, 1.5], sal: [0.85, -1.6] };
const boothPeople = (up = false) => [
  { who: 'Jake', at: BOOTH.jake, face: 0, pose: up ? 'idle' : 'kneel', look: 'Junie' },
  { who: 'Junie', at: BOOTH.junie, face: 'Jake', pose: 'crouch', look: 'Jake', prop: 'junie-phone' },
  { who: 'Auntie', at: BOOTH.auntie, face: 'Jake', pose: 'idle', look: 'Jake' },
  { who: 'Sal', at: BOOTH.sal, face: 'Jake', pose: 'idle', look: 'Auntie' },
];
// (heads: Jake kneeling ~1.15 m (standing 1.65), Junie crouched ~0.95, Auntie 1.6, Sal 1.85)
const boothLens = (up: boolean) => {
  const jy = up ? 1.62 : 1.15;
  return {
    wide: { ...S5L([-2.4, 2.15, -3.4], [0.15, 1.05, 0.5], 54), dur: 2.8 },
    // (Auntie's lines over Jake's shoulder: his head and shoulder low on the left, her face 3/4)
    Auntie: S5L([-0.4, jy + 0.25, -1.55], [0.35, 1.55, 1.5], 36),
    // (Junie's over Jake from his other side: her face and the phone up by his head)
    Junie: S5L([0.6, jy + 0.2, -1.4], [-0.55, 0.98, -0.15], 40),
    // (Sal from behind Auntie, Sal and Jake both in it)
    Sal: S5L([-0.55, 1.72, 2.45], [0.6, 1.45, -1.2], 36),
    // (Jake's lines over Auntie's shoulder: her head the right edge, his face looking up at her)
    Jake: S5L([1.05, 1.78, 2.5], [0, jy - 0.05, -0.6], 34),
  };
};
// (the reveal, "That's him": the phone's screen and Jake's face side by side, a long lens from in front at their height)
const BOOTH_REVEAL = S5L([-0.05, 1.08, 0.95], [-0.28, 1.0, -0.42], 30);
const boothShots = (sh: any[], up: (i: number) => boolean, special: Record<number, any> = {}) => sh.map((s: any, i: number) => {
  if (special[i]) return special[i];
  const L = boothLens(up(i)), who = s.sub?.[0] || s.say?.who || null;
  return (!who && i === 0) ? L.wide : (L as any)[who] || L.wide;
});
// - the shop floor beyond the booth's door (places-3 marks): five people on five marks, the tool chest, the roller door
const SHOP = { jake: [-0.6, 8.0], sal: [-0.95, 8.7], doug: [0.5, 6.9], auntie: [1.7, 6.3], junie: [-2.3, 6.6], roller: [0.6, 11.8] };
const SHOP_PEOPLE = [
  { who: 'Jake', at: SHOP.jake, face: S5_DOUG, pose: 'idle', look: S5_DOUG },
  { who: 'Sal', at: SHOP.sal, face: 'Jake', pose: 'idle', hold: { who: 'Jake', side: 'L' } },
  { who: S5_DOUG, at: SHOP.doug, face: 'Auntie', pose: 'talk', look: 'Auntie', prop: 'envelope' },
  { who: 'Auntie', at: SHOP.auntie, face: S5_DOUG, pose: 'idle', look: S5_DOUG },
  { who: 'Junie', at: SHOP.junie, face: S5_DOUG, pose: 'idle', look: S5_DOUG },
];
// - the corridor on the 14th (hotelHallway14: 2.4 m wide, every lens inside x -1.1..1.1): Ruiz in the chair, Jake in
//   1412's open door
const HALL6 = {
  wide: { cam: [-0.85, 1.55, 5.0], look: [0.8, 1.2, 2.3], fov: 50, dur: 2.8, port: { cam: [-0.85, 1.55, 5.0], look: [0.8, 1.25, 2.4], fov: 60, open: 1, aim: false } },
  Ruiz: S5L([0.7, 1.62, 1.3], [0.65, 1.15, 2.9], 38),
  Jake: S5L([-0.3, 1.3, 3.4], [0.95, 1.6, 2.0], 36),
};
// - the street scenes in the kerb's frame (K above: [along, out, up], out < 0 the road)
const S5_GRAB_TWO = S5L(K(-0.6, -4.0, 1.55), K(1.2, 0.9, 1.35), 50, { dur: 2.6 });
// (from the kerb's edge past Jake's left shoulder: Kessler at his right arm stood behind Jake's head from the pavement)
const S5_GRAB_KESSLER = S5L(K(-1.4, 0.1, 1.7), { rel: 'Kessler', up: -0.1 }, 34);
const S5_RAIN_TWO = S5L(K(-2.6, 2.4, 1.6), K(2.4, 0.2, 1.35), 44, { dur: 2.6 });
const s5Ots = (who: string) => S5L(K(-0.9, 2.0, 1.74), { rel: who, up: -0.1 }, 32);
// (Ruiz from low over Jake's shoulder, the two men between, the light bar behind him on the wet apron)
const S5_RUIZ = S5L(K(1.3, 1.9, 1.2), K(-6.0, -0.3, 1.45), 40);
// - City Hall (M12's stock): Park under the umbrella facing Jake, Dana by her car, Ruiz at his patrol car's door
const S5_STOCK = {
  wide: S5L(K(-2.8, -2.8, 1.7), K(1.6, 0.9, 1.4), 50, { dur: 2.6 }),
  Park: S5L({ rel: 'player', right: 0.4, up: 0.1, fwd: -0.85 }, { rel: 'Park', up: -0.08 }, 32),
  Dana: S5L({ rel: 'player', right: 0.45, up: 0.1, fwd: -0.9 }, { rel: 'Dana', up: -0.08 }, 32),
  Jake: S5L({ rel: 'Park', right: -0.4, up: 0.1, fwd: -0.85 }, { rel: 'player', up: -0.08 }, 32),
  warrant: S5L({ rel: 'player', right: 0.5, up: 0.12, fwd: -1.1 }, { rel: 'Park', up: -0.1 }, 40),
};
// - Park's office (M11 watch): over-the-shoulders by name, so they follow places-3's seat and stand marks when merged
const S5_WATCH = {
  wide: S5L({ rel: 'Jake', right: 1.3, up: 0.35, fwd: -1.9 }, { rel: 'Park', up: -0.35 }, 48, { dur: 2.8 }),
  Park: S5L({ rel: 'Jake', right: 0.38, up: 0.12, fwd: -0.78 }, { rel: 'Park', up: -0.05 }, 34),
  Jake: S5L({ rel: 'Park', right: 0.38, up: 0.1, fwd: -0.78 }, { rel: 'Jake', up: -0.05 }, 34),
};
const S5_CINEMA: Record<string, any> = {
  // (beats 02/03, N6: started on Geary's pavement east of the Clift's door, not in its drum (as M01, N1, M03))
  'M11/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  'N6/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  // (beat 04: Park's lines over Jake's shoulder, Jake's over Park's, a wide with both)
  'M11/watch': { reshoot: [S5_WATCH.wide, S5_WATCH.Park, S5_WATCH.Jake, S5_WATCH.Park, S5_WATCH.Jake, S5_WATCH.Park] },
  // (beat 05: the grab on Market St's pavement: Kessler at Jake's right with a hand on his arm, Boyd at his left (his
  // own npc step, below), Doug's black coupe at the kerb beside them in the two-shot; Kessler lifts Jake's phone)
  'M11/grab': { place: '@market-st', kerb: { car: false, hero: { along: 0, out: 1.2, face: 90 }, people: { Kessler: { along: 0.45, out: 1.0, face: 'player' }, Boyd: { along: -0.45, out: 1.0, face: 'player' } } },
    cars: [{ car: 'hotel/doug-coupe', name: 'coupe', along: 3.5 }],
    acts: { 1: [{ who: 'Kessler', hold: { R: 'phone' } }] },
    reshoot: [S5_GRAB_TWO, S5_GRAB_KESSLER] },
  // (beat 08: the shop floor, five people on five marks; Doug's envelope in his hand, then on the tool chest as he walks
  // out to the roller door after his last line)
  'M11/shop': { set: { people: SHOP_PEOPLE },
    acts: { 2: [{ who: S5_DOUG, prop: null, walk: { to: SHOP.roller, secs: 4, after: 3.2 } }] },
    reshoot: [
      { ...S5L([0.3, 1.85, 3.4], [-0.2, 1.2, 8.6], 60), dur: 2.8 },
      S5L([2.5, 1.72, 5.4], [0.5, 1.62, 6.95], 36),
      S5L([-1.52, 1.75, 8.36], [0.5, 1.62, 6.9], 34)] },
  // (beats 10/11: the booth)
  'M11/booth': { set: { people: boothPeople(false) } },
  'M11/booth-1': { set: { people: boothPeople(false) },
    acts: { 4: [{ who: 'Jake', pose: 'idle' }, { who: 'Sal', walk: { to: [1.15, -2.4], secs: 1.2, after: 0.4 } }], 6: [{ who: 'Junie', prop: null }, { who: 'Jake', prop: 'junie-phone' }], 8: [{ who: 'Junie', prop: 'phone' }] } },
  // (beat 12: the rain fight's opening on the apron: their sedan in the lane, both men out of it at Jake)
  'M11/rain1': { kerb: { car: false, hero: { along: 0, out: 1.5, face: 'Kessler' }, people: { Kessler: { along: 2.4, out: 0.7, face: 'player' }, Boyd: { along: 3.3, out: -0.1, face: 'player' } } },
    cars: [{ car: 'hotel/doug-sedan', name: 'their car', along: 4.4 }],
    reshoot: [S5_RAIN_TWO, s5Ots('Boyd'), s5Ots('Kessler')] },
  // (beat 13: Ruiz's patrol car slewed in behind, its bar flashing (no siren), Ruiz at the open door with the pistol up,
  // the two men backed off between him and Jake)
  'M11/ruiz11': { kerb: { car: false, hero: { along: 0, out: 1.5, face: 'Ruiz' }, people: { Ruiz: { along: -6.0, out: -0.3, face: 'player' }, Kessler: { along: -2.2, out: 0.4, face: 'Ruiz' }, Boyd: { along: -2.0, out: 2.6, face: 'Ruiz' } } },
    cars: [{ car: 'hotel/doug-sedan', name: 'their car', along: 4.4 }, { car: 'hotel/patrol-cruiser', name: 'patrol car', along: -8.0, yaw: 25, beacons: true }],
    acts: { 0: [{ who: 'Ruiz', hold: { R: 'pistol' } }] },
    reshoot: [S5_RUIZ] },
  // (beat 15: City Hall, Park under the umbrella, Dana with her coffee by her car, Ruiz at his patrol car, bar dark)
  'M12/stock': { place: '@city-hall', kerb: { car: false, hero: { along: 0, out: 1.4, face: 'Park' }, people: { Park: { along: 1.3, out: 1.6, face: 'player' }, Dana: { along: 3.7, out: 0.35, face: 'player' }, Ruiz: { along: -5.0, out: 0.2, face: 'player' } } },
    cars: [{ car: 'hotel/jake-hatch', name: "Dana's car", along: 4.6 }, { car: 'hotel/patrol-cruiser', name: 'patrol car', along: -6.2 }],
    acts: { 0: [{ who: 'Park', hold: { R: 'umbrella' } }, { who: 'Dana', hold: { R: 'coffee' } }] },
    reshoot: [S5_STOCK.wide, S5_STOCK.Park, S5_STOCK.Dana, S5_STOCK.Park, S5_STOCK.Park, S5_STOCK.Jake, S5_STOCK.Park, S5_STOCK.Jake, S5_STOCK.Park, S5_STOCK.Jake, S5_STOCK.warrant] },
  // (beat 16: Night Six's corridor, Ruiz seated in the chair, Jake in 1412's doorway; the USB handed over)
  'N6/hall6': { set: { people: [
      { who: 'Ruiz', at: [0.65, 2.9], face: -90, pose: 'sit', seat: 0.45, look: 'Jake' },
      { who: 'Jake', at: [0.95, 2.0], face: 'Ruiz', pose: 'idle', look: 'Ruiz', prop: 'usb' }] },
    acts: { 1: [{ who: 'Jake', prop: null }, { who: 'Ruiz', prop: 'usb' }] },
    reshoot: [HALL6.wide, HALL6.Ruiz, HALL6.Jake, HALL6.Ruiz, HALL6.Jake] },
};
// ======================================================================== S6_CINEMA (hwsr cinema-s6, 1 Dec speed run)
// Slice s6 (M13 Day Seven, M14, N7) only: staging, lenses (a phone `port` each), the dock's robotaxis. Spread FIRST in
// STAGING (right after ...S2Q1_CINEMA) so no entry here is silently dropped by a later one of the same name.
// (the dock: Ruiz's patrol car at the cold storage's kerb, Jake at its passenger door on the pavement, Ruiz across the
// roof at the driver's door; four Waymos parked nose to tail in the lane ahead across the yard's gate, hazards blinking
// (runner.js sceneCars `hazards`), hidden until Junie's phone books them (shot 9, act { show }), kept for the hold)
const S6_RUIZ = 'Ruiz';
const S6_KERB = { hero: { along: -0.4, out: 0.5, face: S6_RUIZ }, people: { [S6_RUIZ]: { along: -0.4, out: -2.75, face: 'player' } } };
const S6_TAXIS = (hidden: boolean) => [12.5, 17.6, 22.7, 27.8].map((al, i) => ({ car: 'hotel/waymo', name: `dock robotaxi ${i + 1}`, along: al, out: -1.05, hazards: true, hidden, keep: true }));
const S6_SHOW = [1, 2, 3, 4].map((i) => ({ show: `dock robotaxi ${i}` }));
// (over the roof both ways: the speaker three-quarter across the car, the listener's shoulder at the edge; the phone from
// further back on a longer lens, the speaker head to waist)
const S6_DOCK_J = { cam: K(-1.6, -3.55, 1.85), look: { rel: 'player', up: -0.1 }, fov: 30, on: 'player', at: S6_RUIZ,
  port: { cam: K(-2.6, -4.0, 1.9), look: { rel: 'player', up: -0.05 }, fov: 26, open: 1, aim: false } };
// (the yard's chain-link runs a metre in from the kerb: Ruiz's lens stands on the pavement ahead of the car's nose, not
// behind Jake (the first take was through the fence, Jake on the line), Ruiz three-quarter across the roof)
const S6_DOCK_R = { cam: K(2.0, 0.35, 1.8), look: { rel: S6_RUIZ, up: -0.1 }, fov: 30, on: S6_RUIZ, at: 'player',
  port: { cam: K(2.6, 0.4, 1.85), look: { rel: S6_RUIZ, up: -0.05 }, fov: 28, open: 1, aim: false } };
const S6_DOCK_WIDE = { cam: K(-7.0, -6.2, 1.7), look: K(1.5, 0.8, 1.35), fov: 44, dur: 2.6, port: { cam: K(-6.0, -5.6, 1.7), look: K(-0.4, -1.1, 1.4), fov: 58 } };
// (Junie's phone in his hand: an insert from beside him over it; every pavement lens inside the yard's chain-link, which
// stands about 0.9 m in from the kerb (sr-cinema-s6-dock-insert: the first take was through it))
const S6_PHONE_IN = { cam: K(-0.95, 0.78, 1.5), look: { rel: 'player', up: -0.42, fwd: 0.25 }, fov: 26, port: { cam: K(-1.1, 0.78, 1.55), look: { rel: 'player', up: -0.4, fwd: 0.25 }, fov: 34 } };
// (the ROBOTAXI line: a long lens from beside Jake down the kerb at the four taxis across the gate)
const S6_TAXI_LONG = { cam: K(-2.2, 0.75, 1.62), look: K(22.0, -1.0, 1.0), fov: 20, port: { cam: K(-2.8, 0.75, 1.62), look: K(20.0, -0.8, 1.2), fov: 30 } };
// (Room 1412 on the owner's purchased room: the TV at [-0.83, 0.63], the bed's middle at [1.94, 0.58]; Jake at the bed's
// foot facing the TV; every lens on the TV's side 20-35 degrees off its axis, so the screen is never in frame and its
// glow keys his face; none nearer him than 0.6 m)
const S6_BEDFOOT: [number, number] = [0.85, 0.58];
const S6_JLOOK = [0.85, 1.12, 0.58];
// (the phone: wider, the look a little over his head so his face sits in the upper band, not cut at the left edge)
const S6_JPORT = [0.85, 1.0, 0.62];
// (the cold-storage office, rooms-hw.js coldStorageOffice: the door at [1.4, 2.5], the freezer window at [0.6, -2.5],
// Victor's mark at [-1.8, 1.6]; places-3's 'cold-storage-floor' takes the floor scene when it lands: S6_FLOOR_ROOM)
const S6_FLOOR_ROOM = existsSync('wagmi/storyrun/rooms-hw.js') && readFileSync('wagmi/storyrun/rooms-hw.js', 'utf8').includes("'cold-storage-floor'") ? 'cold-storage-floor' : 'cold-storage-office';
const S6_VIC_J = { cam: [-0.3, 1.08, 2.0], look: [-1.8, 1.1, 1.58], fov: 34, port: { cam: [-0.2, 1.12, 2.05], look: [-1.8, 1.05, 1.6], fov: 44, open: 1 } };
// (the crouch did not take in the set (sr-cinema-s6-victor13: Jake stood, the lens on his chest): he stands over Victor,
// the lens from beside Victor's chair looking up at his face; a crouch from the characters crew lowers it again)
const S6_JAKE_V = { cam: [-1.95, 1.25, 0.95], look: [-0.9, 1.55, 1.62], fov: 34, port: { cam: [-2.0, 1.25, 0.85], look: [-0.9, 1.45, 1.62], fov: 44, open: 1 } };
// (Jake's kitchen at 23:00: the fridge at [-2.45, -1.3] with the scan on its door; Dana standing in front of it, Jake
// 0.6 m before her, no table between them)
// (Jake is a head taller than Dana: over his shoulder from straight behind, his head covered her face on the phone
// (sr-cinema-s6-home14-phone); the lens a step wider off their line, his shoulder at the edge)
const S6_K_DANA = { cam: [-0.45, 1.6, -0.45], look: [-1.75, 1.55, -1.12], fov: 32, port: { cam: [-0.55, 1.6, -0.2], look: [-1.75, 1.55, -1.12], fov: 38, open: 1 } };
const S6_K_JAKE = { cam: [-2.3, 1.62, -0.55], look: [-1.15, 1.58, -1.1], fov: 32, port: { cam: [-2.35, 1.65, -0.45], look: [-1.15, 1.52, -1.1], fov: 40, open: 1 } };
// (the hand on her stomach: square to their line, both in profile (the 3/4 had his back over half the frame,
// sr-cinema-s6-home14))
const S6_K_HAND = { cam: [-1.45, 1.38, 0.45], look: [-1.45, 1.22, -1.1], fov: 40, port: { cam: [-1.45, 1.4, 0.55], look: [-1.45, 1.2, -1.1], fov: 54 } };
// (Park's office: rel lenses, so they follow places-3's park-office marks when that room lands)
const S6_OVER = (on: string, at: string) => ({ cam: { rel: at, right: -0.5, fwd: -0.65, up: 0.12 }, look: { rel: on, up: -0.06 }, fov: 32, on, at,
  port: { cam: { rel: at, right: -0.4, fwd: -1.2, up: 0.15 }, look: { rel: on, up: -0.02 }, fov: 30, open: 1 } });
const S6_PRICE = { cam: { rel: S2_DOUG, right: 0.72, fwd: 0.55, up: 0.0 }, look: { rel: S2_DOUG, right: 0.12, up: -0.18 }, fov: 44, port: { cam: { rel: S2_DOUG, right: 0.72, fwd: 0.55, up: 0.0 }, look: { rel: S2_DOUG, right: 0.1, up: -0.2 }, fov: 54 } };
const S6_DOUGCAR = { cam: { rel: S2_DOUG, right: 0.6, fwd: 0.62, up: 0.05 }, look: { rel: S2_DOUG, up: -0.02 }, fov: 34, port: { cam: { rel: S2_DOUG, right: 0.6, fwd: 0.62, up: 0.05 }, look: { rel: S2_DOUG, up: -0.05 }, fov: 44 } };
// (the hand-off on the dock: Victor by the side door's apron, Ruiz at his side, Jake before them; Det. Doug small by his
// black coupe 40 m along the kerb, its lights off)
const S6_D2_RUIZ = { cam: K(-0.7, 0.85, 1.72), look: { rel: S6_RUIZ, up: -0.25 }, fov: 32, port: { cam: K(-1.2, 0.8, 1.75), look: { rel: S6_RUIZ, up: -0.2 }, fov: 34, open: 1 } };
const S6_CINEMA: Record<string, any> = {
  // BEAT 05: the dock at the patrol car
  'M13/dock': { kerb: S6_KERB, cars: S6_TAXIS(true),
    acts: { 8: [{ who: 'player', carry: 'phone' }], 9: S6_SHOW, 11: [{ who: 'player', carry: null }] },
    reshoot: [S6_DOCK_WIDE, S6_DOCK_R, S6_DOCK_J, S6_DOCK_R, S6_DOCK_J, S6_DOCK_R, S6_DOCK_J, S6_DOCK_J, S6_PHONE_IN, S6_PHONE_IN, S6_TAXI_LONG, S6_DOCK_R] },
  'M13/dock-1': { kerb: S6_KERB, cars: S6_TAXIS(false), reshoot: [S6_DOCK_J] },
  // (C3.2, the owner: Rocky in the white knit balaclava on the pallet, then the mask off ("pulls the white balaclava off,
  // and shakes out a braided black ponytail") for her lines and the fight with Mandi: unmasked from "Mandi Reyes." on)
  'M13/rocky': { acts: { 11: [{ who: MANDI, play: 'cross' }, { who: 'Rocky', play: 'hitHead' }] } },
  // M13/door: Ruiz round at Jake's open door on the pavement, the taxis still across the gate
  'M13/door': { kerb: { hero: { along: 0.2, out: 0.5, face: S6_RUIZ }, people: { [S6_RUIZ]: { along: -0.95, out: 0.45, face: 'player' } } }, cars: S6_TAXIS(false),
    reshoot: [{ cam: K(-5.0, -4.6, 1.75), look: K(-0.4, 0.8, 1.4), fov: 40, dur: 2.6, port: { cam: K(-4.4, -4.2, 1.75), look: K(-0.4, 0.8, 1.4), fov: 52 } },
      { cam: K(-2.3, 0.62, 1.72), look: { rel: 'player', up: -0.08 }, fov: 30, port: { cam: K(-2.9, 0.62, 1.75), look: { rel: 'player', up: -0.04 }, fov: 28, open: 1 } },
      { cam: K(1.45, 0.3, 1.7), look: { rel: S6_RUIZ, up: -0.08 }, fov: 30, port: { cam: K(2.0, 0.3, 1.72), look: { rel: S6_RUIZ, up: -0.04 }, fov: 28, open: 1 } },
      null, null, null, null, null].map((x, i, A) => x || A[[0, 2, 1, 2, 1, 1, 2, 1][i]]) },
  // BEATS 06-08 inside the cold storage (the searches held on the set: runner.js stayStep)
  'M13/floor': { set: { room: S6_FLOOR_ROOM }, people: { Jake: { at: [1.15, 1.75], face: -172, look: null } },
    reshoot: [{ cam: [-0.25, 0.85, -0.85], look: [1.1, 1.45, 1.65], fov: 46, dur: 2.8, port: { cam: [-0.1, 0.9, -0.95], look: [1.1, 1.4, 1.65], fov: 54 } },
      { cam: [0.35, 1.32, 0.3], look: [1.15, 1.55, 1.7], fov: 34, port: { cam: [0.4, 1.35, 0.15], look: [1.15, 1.5, 1.7], fov: 44, open: 1 } }] },
  'M13/s25-search': { stay: true },
  'M13/victor13': { set: { victor: true, victorSeated: true },
    people: { Victor: { at: [-1.8, 1.6], face: 90, pose: 'sit', seat: 0.45 }, Jake: { at: [-0.85, 1.6], face: 'Victor', pose: 'idle', look: 'Victor' } },
    reshoot: [{ cam: [1.0, 1.0, 2.15], look: [-1.35, 0.85, 1.6], fov: 46, dur: 2.8, port: { cam: [0.9, 1.05, 2.15], look: [-1.35, 0.85, 1.6], fov: 58 } },
      S6_VIC_J, S6_JAKE_V, S6_VIC_J, S6_JAKE_V, S6_VIC_J, S6_JAKE_V, S6_VIC_J] },
  'M13/s27-search': { stay: true },
  'M13/carry': { set: { room: S6_FLOOR_ROOM, victor: false }, people: { Jake: { at: [0.45, 0.6], face: 27, look: null }, Victor: { at: [0.1, 0.35], face: 27, pose: 'idle' } },
    reshoot: [{ cam: [1.25, 1.45, 2.05], look: [0.25, 1.35, 0.45], fov: 40, port: { cam: [1.2, 1.5, 2.1], look: [0.25, 1.3, 0.45], fov: 50 } },
      { cam: [0.95, 1.6, 1.75], look: [0.45, 1.55, 0.6], fov: 34, port: { cam: [1.0, 1.6, 1.85], look: [0.45, 1.5, 0.6], fov: 44, open: 1 } }] },
  // BEAT 09: the hand-off on the dock, Det. Doug small by his black coupe along the kerb
  'M13/dock2': { kerb: { car: false, hero: { along: 0, out: 1.6, face: S6_RUIZ }, people: { [S6_RUIZ]: { along: 0.9, out: 2.6, face: 'Victor' }, Victor: { along: 1.5, out: 2.95, face: 'player' }, [S2_DOUG]: { along: 41.5, out: 0.7, face: 'player' } } },
    cars: [{ car: 'hotel/doug-coupe', name: 'doug coupe', along: 43.5, out: -1.05 }],
    reshoot: [{ cam: K(-3.6, -0.4, 1.6), look: K(1.0, 2.4, 1.15), fov: 44, dur: 2.6, port: { cam: K(-3.4, -0.2, 1.65), look: K(1.0, 2.4, 1.15), fov: 56 } },
      S6_D2_RUIZ,
      { cam: K(2.1, 1.7, 1.3), look: K(1.3, 2.75, 1.05), fov: 36, port: { cam: K(2.2, 1.6, 1.35), look: K(1.3, 2.75, 1.05), fov: 46 } },
      { cam: K(-0.6, 1.25, 1.75), look: { rel: S2_DOUG, up: -0.2 }, fov: 12, port: { cam: K(-0.6, 1.25, 1.75), look: { rel: S2_DOUG, up: -0.2 }, fov: 16 } },
      S6_D2_RUIZ,
      { cam: K(1.5, 3.3, 1.35), look: { rel: 'player', up: -0.08 }, fov: 32, port: { cam: K(1.8, 3.6, 1.4), look: { rel: 'player', up: -0.05 }, fov: 34, open: 1 } }] },
  // BEAT 15 + 16: zero, seated at the bed's foot, lit by the TV; then the end on black
  'N7/zero': { people: { Jake: { at: S6_BEDFOOT, face: -90, pose: 'sit', seat: 0.5, look: null } },
    reshoot: [{ cam: [-0.4, 1.08, 1.22], look: S6_JLOOK, fov: 40, port: { cam: [-0.4, 1.08, 1.22], look: S6_JPORT, fov: 58 } },
      { cam: [-0.06, 1.07, 1.0], look: S6_JLOOK, fov: 34, port: { cam: [-0.06, 1.07, 1.0], look: S6_JPORT, fov: 54 } },
      { cam: [0.11, 1.06, 0.88], look: S6_JLOOK, fov: 30, port: { cam: [0.11, 1.06, 0.88], look: S6_JPORT, fov: 52 } },
      { cam: [0.14, 1.06, 0.2], look: S6_JLOOK, fov: 30, port: { cam: [0.14, 1.06, 0.2], look: S6_JPORT, fov: 52 } }] },
  'N7/s3-actEnd': { black: true },
  // BEAT 14: Night Seven's lobby on N2's proven lenses
  'N7/lobby7': { reshoot: [{ cam: [1.2, 1.75, 3.6], look: [3.6, 1.35, 1.6], fov: 46 }, LOBBY_OCAMPO,
    { cam: [5.0, 1.78, 1.05], look: [2.9, 1.58, 1.6], fov: 30, port: { cam: { rel: 'Jake', fwd: 1.6, right: 0.4, up: 0.12 }, look: { rel: 'Jake', up: -0.04 }, fov: 32, open: 1 } }, LOBBY_OCAMPO] },
  // BEAT 02: Det. Doug alone in the car on speaker with Price
  'M13/partners': { set: { look: 'coupe', outlook: 'water' }, people: { [S2_DOUG]: { hold: { R: 'phone' } } },
    reshoot: [{ cam: { rel: S2_DOUG, right: 0.82, fwd: 0.3, up: 0.1 }, look: { rel: S2_DOUG, right: -0.7, up: 0.0 }, fov: 62, dur: 2.8, port: { cam: { rel: S2_DOUG, right: 0.82, fwd: 0.3, up: 0.1 }, look: { rel: S2_DOUG, right: -0.4, up: -0.05 }, fov: 70 } },
      S6_PRICE, S6_DOUGCAR, S6_PRICE, S6_DOUGCAR, S6_PRICE] },
  // BEAT 03: Park's office (lenses by person; places-3's park-office and its filings take the marks)
  'M13/table': { reshoot: [{ cam: { rel: 'Jake', right: 1.5, fwd: -1.3, up: 1.3 }, look: { rel: 'Jake', fwd: 1.2, up: -0.55 }, fov: 50, dur: 2.8, port: { cam: { rel: 'Jake', right: 0.6, fwd: -1.9, up: 1.4 }, look: { rel: 'Jake', fwd: 1.2, up: -0.5 }, fov: 58 } },
    S6_OVER('Dana', 'Jake'), S6_OVER('Dana', 'Jake'), S6_OVER('Jake', 'Dana'), S6_OVER('Dana', 'Jake'), S6_OVER('Jake', 'Dana')] },
  // (r59, the owner's "reframe M13-footage": it opens on what they are watching, the laptop's two clips in the foreground
  // (rooms-hw.js parkOffice: the laptop at [-0.35, 0.76, -0.55], turned toward Jake's side) and Park beyond it, low on
  // Jake's side of the table, in the room's own frame)
  'M13/footage': { reshoot: [{ cam: [-0.02, 1.24, 0.3], look: [-0.45, 1.22, -1.0], fov: 46, dur: 3.0, port: { cam: [0.04, 1.28, 0.45], look: [-0.45, 1.2, -1.0], fov: 60 } },
    S6_OVER('Park', 'Jake'), S6_OVER('Park', 'Jake'), S6_OVER('Jake', 'Park'), S6_OVER('Park', 'Jake')] },
  // BEAT 12: the kitchen at 23:00, both standing at the fridge; the groceries at the counter
  'M14/home14': { people: { Dana: { at: [-1.75, -1.1], face: 90, pose: 'idle' }, Jake: { at: [-1.15, -1.1], face: 'Dana', pose: 'idle', look: 'Dana' } },
    reshoot: [{ cam: [0.4, 1.6, 0.45], look: [-1.55, 1.42, -1.15], fov: 40, dur: 2.8, port: { cam: [0.3, 1.6, 0.6], look: [-1.5, 1.35, -1.15], fov: 52 } },
      S6_K_DANA, S6_K_JAKE, S6_K_DANA, S6_K_HAND, S6_K_HAND, S6_K_JAKE, S6_K_DANA] },
  'M14/counter': { people: { Jake: { at: [-0.9, -1.55], face: 'Dana', pose: 'idle', look: 'Dana' } },
    reshoot: [{ cam: [1.6, 1.65, 1.6], look: [-0.55, 1.2, -0.9], fov: 50, dur: 2.8, port: { cam: [1.4, 1.65, 1.7], look: [-0.55, 1.15, -0.9], fov: 60 } },
      { cam: [-1.35, 1.55, -1.95], look: [-0.2, 1.1, -0.05], fov: 34, port: { cam: [-1.4, 1.6, -2.0], look: [-0.2, 1.05, -0.05], fov: 44, open: 1 } },
      { cam: [0.35, 1.3, 0.45], look: [-0.9, 1.55, -1.55], fov: 34, port: { cam: [0.45, 1.3, 0.55], look: [-0.9, 1.5, -1.55], fov: 44, open: 1 } },
      null, null].map((x, i, A) => x || A[i % 2 ? 1 : 2]) },
  // M13/morning: the news on, Jake at the bed's foot facing it, the lens beside the TV (its edge glow, never its screen)
  'M13/morning': { set: { tv: 'news' }, people: { Jake: { at: S6_BEDFOOT, face: -90, look: null } },
    reshoot: [{ cam: [-0.55, 1.6, 1.45], look: [0.85, 1.55, 0.58], fov: 40, dur: 2.8, port: { cam: [-0.55, 1.6, 1.45], look: [0.85, 1.5, 0.58], fov: 52 } },
      { cam: [-0.15, 1.6, 1.15], look: [0.85, 1.58, 0.58], fov: 34, port: { cam: [-0.15, 1.6, 1.15], look: [0.85, 1.52, 0.58], fov: 44 } }] },
  // M13/bill: Doug on his stool turned to Hoang, Jake's stool empty; the M03 counter lenses, an insert on Doug's palm
  'M13/bill': { people: { [S2_DOUG]: { face: -90, look: 'Hoang' } },
    reshoot: [{ cam: [-1.55, 1.55, -1.55], look: [-0.05, 1.3, 0.3], fov: 36, dur: 2.8 }, NOODLE_HOANG, NOODLE_DOUG,
      { cam: [-0.2, 1.5, -1.4], look: [-0.45, 1.0, -0.55], fov: 30, port: { cam: [-0.2, 1.55, -1.3], look: [-0.45, 1.0, -0.55], fov: 40 } }] },
};
// ---- hwsr ui-driving-3 (1 Dec speed run, Act III's played drives at the wheel; words untouched). Keys used by the ride
// (hw-drive.js): `from` where the car waits (a place or { at, car }), `rain` the rain brought with it, `lights` the bar
// strobing the whole drive (no siren heard), `parkLights` the bar on the parked car after (false: dark), `chaserAt` s before
// the chaser comes, `dot` the watch's green dot until a talk line, and here `talkLeg` { <line>: <leg> } (a line held until
// he is on that leg of the route) and `callFirst` (the mission's call just before the drive moved into it as its opening call)
const S5_DRIVE: Record<string, any> = {
  // (Day Six's rain all day; the Waymo waits at the Clift's kerb with its hazards on, driven ALL ELECTRIC, hw-drive.js)
  'M11/start': { ...S5_CINEMA['M11/start'], start: { ...CLIFT_KERB, mode: 'walk' }, weather: 'rain' },
  'M11/to-park': { from: CLIFT_KERB, hazards: true, rain: true },
  // (the coupe from Market St, where the grab parked it; rain; the 23 lines paced along the route: Doug's case on the way to
  // Civic Center, the shout after under 280; the open call's green dot until "What is that?")
  'M11/last': { from: '@market-st', rain: true, dot: { until: 21 }, talkLeg: { 7: 2, 13: 3, 20: 4 } },
  // (M12: Park's call rings as Ruiz pulls away from the body shop, the chaser after it; the bar strobing; "Left on Folsom"
  // on the approach to Folsom, the rest on Folsom itself)
  'M12/chase': { from: '@body-shop', lights: true, callFirst: true, chaserAt: 24, talkLeg: { 0: 1, 4: 2 }, lockFor: { Dana: 'post' } },
  // (Night Six: Park's call on Jake's (Junie's) cell at the Clift's kerb, not in the hotel's door; Doug's on the room phone
  // rings as a desk phone's bell, runner.js deskBell)
  'N6/start': { ...S5_CINEMA['N6/start'], start: { ...CLIFT_KERB, mode: 'walk' } },
};
const S6_DRIVE: Record<string, any> = {
  'M13/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  'M13/to-office': { from: CLIFT_KERB, hazards: true },
  // (the raid: the bar lit for the sting's 3 s only, the patrol car left parked at the cold storage's kerb, Ruiz on foot)
  'M13/raid': { driveOff: false, parkLights: false },
  'M14/start': { start: { '@': 'jake-house', mode: 'walk' } },
  'N7/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  // (the zero's captions count the last seconds: the countdown's chip is hidden over them, not a second figure)
  // (integrate: spreads cinema-s6's zero (Jake at the bed's foot, the TV-side lenses), or the chip flag had dropped it)
  'N7/zero': { ...S6_CINEMA['N7/zero'], chip: false },
};
const STAGING: Record<string, Record<string, any>> = {
  // (speed run: the slices' cinema blocks first, so an entry below for the same step spreads it, lesson 8)
  ...S4_CINEMA,
  // (hwsr cinema-s5's block: Act III part 1's scenes, M11/M12/N6, nothing in it names an Act I step)
  ...S5_CINEMA,
  // (hws2q1 cinema's staging first: the entries below that name the same step (M03/coffee, M04/bag: the characters crew's
  // props) spread it and add their acts, so neither crew's half is lost)
  ...S3_CINEMA,
  ...S2Q1_CINEMA,
  // (hwsr cinema s6: slice s6's staging, spread first after s2's)
  ...S6_CINEMA,
  'M06/start': { ...PASS_HIDE },
  // (Goonstown C3, M06: the Goon Squad's tow yard under the freeway. Duke in the puffer and the grin, round one against
  // Mandi on the lines (the fight's own clips as puppets, as M05's kerb plays them); on "She took my mask!" his balaclava
  // is gone (the puffer and the gloves kept): the man under it laughing, the first time anyone has seen his face (T5))
  'M06/yard': {
    acts: { 0: [{ who: DUKE, wear: GOON('grin') }, { who: MANDI, face: DUKE }, { who: DUKE, face: MANDI }],
      1: [{ who: MANDI, play: 'ffKick' }, { who: DUKE, play: 'hitChest' }],
      2: [{ who: MANDI, play: 'cross' }, { who: DUKE, play: 'hitHead', wear: ['puffer', 'gloves'] }],
      3: [{ who: DUKE, face: 'Jake' }] } },
  // (Goonstown C3, M08: THE DITCH, the moment after: Mercer's empty car spun across the crosswalk by Lucy's white car, its
  // nose in Mercer's door, glass on the street; the robotaxi at the stop line where the ride left it (never touched))
  'M08/ditch': { cars: [{ car: 'hotel/mercer-sedan', name: 'mercer wreck', right: 4.5, fwd: 9.0, yaw: 72 }, { car: 'hotel/mc-roadster', name: 'lucy car', right: 7.6, fwd: 5.2, yaw: -96 }] },
  // (Goonstown Phase C, "Fur Coat, June": the Clift's kerb at 8 a.m. The Waymo stopped at the kerb with its hazards on, the
  // Goon Squad's grey van slewed across its nose, Lucy's white sedan parked behind; Kessler (the Count, the flat line) and
  // Duke (the cartoon grin) in the Goon Squad's black puffers, masks and work gloves; Mandi against Duke, fifteen seconds
  // of it, on the lines (their own clips, as a fight's puppets play them); Jake on the step)
  'M05/curb': { place: CLIFT_KERB, reshoot: CURB_LENSES, kerb: { car: false, hero: { along: -5.0, out: 0.55, face: 'Kessler' }, people: { [MANDI]: { along: -2.4, out: 0.4, face: DUKE }, Kessler: { along: -6.6, out: 0.3, face: 'player' }, [DUKE]: { along: -1.3, out: 0.3, face: MANDI } } },
    cars: [{ car: 'hotel/waymo', name: 'waymo', along: 4.0, hazards: true }, { car: 'hotel/gray-van', name: 'goon van', along: 9.0, yaw: -32 }, { car: 'hotel/mc-roadster', name: 'lucy car', along: -9.0 }],
    acts: { 0: [{ who: 'Kessler', wear: GOON('flat') }, { who: DUKE, wear: GOON('grin') }],
      3: [{ who: MANDI, face: DUKE }],
      4: [{ who: MANDI, play: 'ffKick' }, { who: DUKE, play: 'hitChest' }],
      5: [{ who: MANDI, play: 'jab' }, { who: DUKE, play: 'hitHead' }],
      6: [{ who: MANDI, play: 'cross' }, { who: DUKE, play: 'hitChest' }],
      7: [{ who: MANDI, face: 'player' }] } },
  // (Goonstown Phase C, M06's doorstep after dinner: Dana in the door as M02's doorstep has her, Jake on the step; Mandi
  // is heard from her car at the kerb ("from the car"), the lens on Jake for her line)
  'M06/door': { reshoot: [doorLenses('door')[0], toDana, toJake, toDana, toJake, toDana] },
  // (s2 round 1, the critics: the story's things in their hands. 02: Det. Doug's line is the iced coffees he brought, and
  // he stood with his arms folded, empty-handed: a cup in each hand as he arrives, one handed to Jake by his "You
  // actually brought coffee." (wardrobe.js holdOn / heroCarry; Jake's put away as he gets into the car). 14: the canvas
  // bag Doug takes from the van, in his hand through the scene. Words and lenses as written)
  'M03/coffee': { ...S2Q1_CINEMA['M03/coffee'], acts: { 0: [{ who: DOUG, hold: { R: 'coffee', L: 'coffee' } }], 2: [{ who: DOUG, hold: { L: null } }, { who: 'player', carry: 'coffee' }] } },
  'M04/bag': { ...S2Q1_CINEMA['M04/bag'], acts: { 0: [{ who: DOUG, hold: { R: 'canvas-bag' } }] } },
  // (integrator: the iced coffee he kept from 08:00 was still in his hand at the station at 11:50; put away by the line-up)
  // (hws2q2 cinema, 08: "Take your time. That him?" Doug had stood square to Jake with his back to the boy, Teo hidden
  // behind him (s2r1-08). Doug turned to the boy at the cruiser on his mark (runner.js stageLot lotFace), Jake with him,
  // the boy facing the two of them)
  // (and the questions after it, Jake and Doug face to face, the boy watching them: the lenses' eye-lines meet)
  'M03/lineup2': { lotFace: { doug: { jake: 1 }, jake: { doug: 0.85, teo: 0.15 }, teo: { jake: 0.5, doug: 0.5 } } },
  'M03/lineup': { acts: { 0: [{ who: DOUG, hold: { R: null, L: null } }] }, lotFace: { doug: { teo: 0.7, jake: 0.3 }, jake: { teo: 0.6, doug: 0.4 }, teo: { jake: 0.5, doug: 0.5 } } },
  // (s2 round 1, UI 06: "Wait in the car. Anybody comes out that side door, tap the horn twice." He watches from the
  // driver's seat (hotelweek.js honk seats him), the view turned to the door the story names for this dock: the
  // cold-storage building's side door with no handle, where M13's walk goes)
  'M03/horn': { watch: '@cold-side-door' },
  // (round 3, 07: the hold-up lit as the small talk was, flat and high-key: its own rig (rooms-hw.js reyesMarket rig
  // 'hold-up'))
  'M02/robbery': { set: { rig: 'hold-up', people: [
      { who: 'Jake', at: [-0.35, -1.98], face: 'Kessler', pose: 'crouch', look: 'Kessler' },
      { who: 'Victor', at: [2.9, -1.4], face: 'Mercer', pose: 'talk' },
      { who: 'Mercer', at: [1.72, -1.35], face: 'Victor', pose: 'talk', idle: 'idle', wear: masked },
      // (round 2: his gun arm out over the people on the floor, his head turned to them, the free hand down by his side;
      // it had floated at his chest and cupped the gun's muzzle)
      { who: 'Kessler', at: MKT.dougDoor, face: 'Jake', look: 'Jake', pose: 'idle', idle: 'idle', wear: masked, prop: 'pistol', hand: { side: 'R', at: [0.03, 1.24, 0.56], k: 1 },
        hands: [{ side: 'L', at: [-0.24, 0.96, 0.04], pole: [-0.5, 0.9, -0.4], k: 0.9 }] },
      ...customers(true)] },
    // (round 2, 07: Kessler's "Down. Everybody down!" was a straight eye-level near-close, his gun hand under the
    // subtitle, his look at a wall and 40% of the frame the door's jamb. A low medium from beside his line to Jake,
    // looking up: the raised pistol mid-frame over the subtitle band, his look across the frame to the open side)
    // (round 3, the framing assert on the slice (slice-20): this wide's lens stood on the line from Mercer to Kessler, and
    // Kessler's "Down. Everybody down!" came from behind Mercer's back. A metre to the left down the aisle, Kessler in the
    // doorway clear of him)
    reshoot: [{ cam: [1.05, 1.8, 1.05], look: [-0.9, 0.8, -2.8], fov: 62, dur: 2.8, port: { look: { rel: 'Kessler', up: -0.3 }, fov: 46, third: 0.1 } },
      // (round 3, 07: Reyes behind the counter half cut by the right edge: the lens turned a little onto him and widened,
      // its look lowered so the gunman's head is on the upper third and Reyes's face whole on the right)
      { cam: [-0.25, 0.98, -2.98], look: [0.945, 1.28, -2.875], fov: 44, port: { look: [1.3, 1.3, -3.25], fov: 44, third: 0.12, across: -0.12 } }] },
  'M02/towel': { set: { people: [victorDown, jakePress, ...customers(true)] },
    reshoot: [
      { cam: [-0.25, 1.8, 0.4], look: [1.15, 0.35, -1.35], fov: 52, dur: 2.8 },
      // (round 2, 08: Jake's 911 call had Victor as a green mass under the subtitle (desktop) and out of frame (phone),
      // and Jake's hair at the edge of the lens. From across Victor at his shoulder, a little over them: Victor's face
      // in the lower middle clear of the subtitle, the towel under Jake's hands, Jake's face over them)
      { cam: [0.92, 1.36, -0.08], look: [1.5, 0.5, -1.3], fov: 50, port: { cam: [1.32, 1.72, 0.3], look: [1.55, 0.52, -1.12], fov: 48, third: 0.04, open: 1 } },
      { cam: [1.55, 1.12, -0.42], look: [1.75, 0.18, -1.08], fov: 42 },
      { cam: [1.62, 0.66, -0.45], look: [1.32, 0.72, -1.85], fov: 44, port: { look: { rel: 'Jake', up: -0.1 }, fov: 44 } },
      { cam: [1.55, 1.12, -0.42], look: [1.75, 0.18, -1.08], fov: 42 },
      { cam: [1.62, 0.66, -0.45], look: [1.32, 0.72, -1.85], fov: 44, port: { look: { rel: 'Jake', up: -0.1 }, fov: 44 } },
      { cam: [1.55, 1.12, -0.42], look: [1.75, 0.18, -1.08], fov: 42 }] },
  // (round 2, the owner on Doug: imposing. His entrance at the door: the chest up and the weight back (stance 'proud').
  // The characters crew's thumbs-at-the-belt hands (DOUG_BELT) are left off here: under the cinema crew's low lens they
  // read as both forearms thrust out of the jacket's front with the hands hanging, the sleeves torn (loop2-09))
  // (round 2, 09: Doug's entrance was a high wide (desktop: Doug 90 px tall, backlit at the edge; phone: his look off
  // left at nothing, Victor on the bottom edge, a band of ceiling). A low medium from beside Jake and Victor on the
  // floor, looking up at him in the doorway at a 40 mm-ish lens; his look down to them (face Victor); the wide after)
  'M02/doug': { set: { people: [victorDown, jakePress, { who: DOUG, at: MKT.dougDoor, face: 'Victor', pose: 'talk', look: 'Victor', stance: 'tall' }, ...customers(false)] },
    reshoot: [
      // (round 3, 09: that low lens was a worm's-eye (his head small over a huge body) with the door's sconce on his skull.
      // Waist height and long, from behind Jake's right shoulder on the floor (his head and shoulder low on the right, the
      // eye-line he answers), Doug on the left third, the sconce over the frame's top clear of his head. The phone: the
      // same lens, only turned and narrowed for the tall frame)
      { cam: [0.55, 1.12, -0.3], to: [0.58, 1.12, -0.45], look: [1.78, 1.35, -3.14], fov: 30, dur: 2.8, port: { look: [1.68, 1.25, -3.19], fov: 52, third: 0.05, open: 1 } },
      { cam: [-0.6, 1.55, -2.9], look: [1.45, 1.55, -3.35], fov: 40 },
      { act: [{ who: DOUG, at: MKT.dougDown, face: 'Victor', pose: 'crouch' }], cam: [0.25, 1.3, -2.7], look: [1.45, 0.72, -0.8], fov: 50 },
      { cam: { rel: DOUG, right: -0.4, up: 0.1, fwd: 1.2 }, look: { rel: DOUG }, fov: 40 }] },
  'M02/doug-1': { set: { people: [victorDown, jakePress, { who: DOUG, at: MKT.dougDown, face: 'Victor', pose: 'crouch' }, ...customers(false)] } },

  // (round 2, 06: Victor looked at the counter (face -128, 22 degrees off Jake): now on Jake's line, his look on him.
  // The phone: an over-the-shoulder from behind Victor across the counter, Jake waist-up, the shop's sign out of it)
  // (q2, places: Jake holds an avocado up through the line, so the 06 frame has one in it on both platforms)
  'M02/aisle': { people: { Jake: { at: [1.35, -1.75], face: 100, prop: 'avocado' }, Victor: { at: [2.95, -1.3], face: -108, look: 'Jake' } }, reshoot: [
    { cam: [2.15, 1.62, -3.72], look: [2.15, 1.5, -1.45], fov: 44, dur: 2.8 },
    // (round 3, 06: Jake's head broke the shop's REYES MARKET sign: the lens a little higher, his head under the sign with
    // the sign whole over the aisle. The phone: from behind Victor, his shoulder the near edge, the register's screen out of
    // the lens's line (it had filled the bottom third) and the window's backwards lettering out of the frame)
    { cam: [2.25, 1.98, -3.95], look: [2.1, 1.62, -1.5], fov: 44, port: { cam: [3.45, 2.15, -1.12], look: [1.35, 1.5, -1.78], fov: 50, third: 0.05, open: 1 } }] },
  // - Mission 02's doorstep (NARRATIVE "The doorstep"): "Jake sets the bag on the doorstep and turns to go": the bag in
  //   his hand as the scene opens, on the step from the next shot (runner.js FRONTS opens the door and stands Dana in it)
  'M02/door': { acts: { 0: [{ who: 'player', carry: 'bag' }], 1: [{ who: 'player', put: 'doorstep' }] }, reshoot: doorLenses('door') },
  'M02/door-1': { reshoot: doorLenses('door-1') },
  // (1 Dec, the owner's play (5.webp): Det. Doug's hands went through the counter on "Do me a favor, Jake": his mark 0.33 m
  // off the counter's front (x 1.93), his talking arms over it. 0.7 m off it, still on Jake's line)
  'M02/favor1': { people: { [DOUG]: { at: [1.22, -0.72] } } },
  // (1 Dec, the owner's play (7/8.webp): 'Sign here' at 20:30 was played under the city, four heads in one place. The
  // statement is the two of them only (the story's cast: Jake and Det. Doug), in its room (sets.js: a set that does not
  // come up is built again, never played on the street). The story's marks stood Det. Doug inside the desk's front (z
  // -1.4..-0.5) and Jake behind the visitors' chairs: Det. Doug behind his desk, Jake in the visitor's chair across it,
  // the wide from the door's corner over both)
  'M02/statement': { set: { people: [
      { who: 'Jake', at: [-0.6, 0.2], face: DOUG, pose: 'sit', seat: 0.47, look: DOUG },
      { who: DOUG, at: [-0.1, -1.75], face: 'Jake', pose: 'talk', look: 'Jake' }] },
    reshoot: [{ cam: [2.25, 1.75, 1.95], look: [-0.35, 0.95, -0.85], fov: 50, dur: 2.8, port: { cam: [1.6, 1.7, 1.9], look: [-0.35, 1.0, -0.9], fov: 62, open: 1 } }] },
  'N1/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  // (q1: M01 too: his hatch had stood in Geary's lane at the Clift's door, F · Get in over the call in the street)
  'M01/start': { start: { ...CLIFT_KERB, mode: 'walk' } },
  // (q1: Jake came to the market by Waymo; his own grey hatch had been left in Ellis's travel lane at the market's door,
  // lights on, beside Doug's interceptor (read as "the car" in beat 10). Parked square at the same kerb 50 m up the block)
  // (q1: Dana's "Why is there a cop parked in front of our house?": the interceptor stays at the kerb where Doug pulled
  // over (robotaxi.js driveOff false), behind Jake in the door's reverse shots; it had vanished 6 s after the ride)
  'M02/circle': { driveOff: false },
  // (s2q1: Doug parks at the station's gate and walks the line-up with Jake: his car left at the kerb, not driven off with
  // him seated in it (that sat his body down again and hid it 3.5 s into the line-up's lot))
  'M03/to-station': { driveOff: false },
  'M02/start': { start: { at: [-1060, 447, 99], car: [-1108.8, 458.1, 99.1], name: 'Ellis St at Leavenworth St', mode: 'walk' }, ...PASS_HIDE },
  'N1/s1-npc': { at: { rel: 'player', right: 0, fwd: 1.9 } },
  'N1/dropoff': { place: CLIFT_KERB, reshoot: [
    { cam: { rel: 'player', right: -3.6, up: 0, fwd: 0.95 }, look: { rel: 'player', fwd: 0.95, up: -0.15 }, fov: 44, dur: 2.6 },
    fromRoad('player', DOUG, 28), fromRoad(DOUG, 'player', 28), fromRoad('player', DOUG, 24), fromRoad(DOUG, 'player', 24), fromRoad('player', DOUG, 27)] },
  // (hwsr ui-driving-3: Act III's drives, last; an entry for a step a cinema block also stages spreads that block's entry)
  ...S5_DRIVE, ...S6_DRIVE,
};
// (the owner's 30 Nov rename: the story calls him "Det. Doug" now, and the staging above names him 'Doug': each such
// reference to a cast member by a name the world no longer has (who, face, look, rel, hug) put on the world's own name
// for him, or the market's Doug was left out of 09)
{ const DOUG = nameOf('doug');
  if (DOUG !== 'Doug' && !world.cast.Doug) { const fix = (o: any): void => { if (Array.isArray(o)) { o.forEach(fix); return; } if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) { if (o[k] === 'Doug' && ['who', 'face', 'look', 'rel', 'hug'].includes(k)) o[k] = DOUG; else if (o[k] && typeof o[k] === 'object') fix(o[k]); } };
    fix(STAGING); }
  // (and the story's own steps that name a person by cast id (a ride's driver, a ritual's visitor, a call's caller, who
  // leaves the scene): the runner matches an id to a name by its letters, 'doug' to 'Doug', so after the rename Doug was
  // never seated at the interceptor's wheel (beat 11's two-shot of an empty seat) nor taken out of a scene. The world's
  // name put in for an id whose name no longer spells it)
  const ids = new Map<string, string>(pack.cast.map((c: any) => [String(c.id).toUpperCase(), nameOf(c.id)]));
  const KEYS = ['driver', 'remove', 'visitor', 'caller', 'owner'];
  const fixIds = (o: any): void => { if (Array.isArray(o)) { o.forEach(fixIds); return; } if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) { const v = o[k];
      if (typeof v === 'string' && KEYS.includes(k)) { const n = ids.get(v.toUpperCase()); if (n && n.toUpperCase() !== v.toUpperCase() && !world.cast[v]) o[k] = n; }
      else if (v && typeof v === 'object') fixIds(v); } };
  fixIds(world.missions); }
// (s2q1: the line-up's lenses on the lot's marks, by speaker; the words and timing as written)
for (const m of world.missions) if (m.id === 'M03') for (const st of m.steps) if (/^lineup/.test(st.id || '') && Array.isArray(st.shots)) {
  const D = nameOf('doug');
  st.shots = st.shots.map((sh: any, i: number) => { const who = sh.sub?.[0] || sh.say?.who || null; const L = st.id === 'lineup' && i === 0 ? LINEUP.wide : st.id === 'lineup' && who === D ? { ...LINEUP.That, on: D } : who === D ? LINEUP.Doug : who === 'Jake' ? LINEUP.Jake : null;
    if (!L) return sh; const { frame, on, at, ...keep } = sh; return { ...keep, ...L, ...(sh.dur ? { dur: sh.dur } : {}) }; });
}
// (hwsr places-3: the people in Park's office on its marks: the story's [0, -0.6] and [+-0.7, -0.6] stand inside the table
// (z -0.93..0.03). Jake stays on his spot in front of it; Park behind the table with the window behind her; a third on the
// table's end. The M13 table/footage dressing states: the filings and the plat, the laptop's two clips)
const PARK_OFFICE: Record<string, Record<string, [number, number]>> = {
  'M11/watch': { Park: [-0.5, -1.3] },
  'M13/table': { Park: [0.6, -1.35], Dana: [-1.3, -0.5] },
  'M13/footage': { Park: [-0.5, -1.3], Dana: [1.3, -0.5] } };
for (const m of world.missions) for (const st of m.steps) {
  // (and M13's partners in Det. Doug's own coupe on the lot by the water: offices.js car look/outlook; M02.witness as it is)
  if (m.id === 'M13' && st.id === 'partners' && st.set?.room === 'office-car') { st.set.look = 'coupe'; st.set.outlook = 'water'; }
  const P = PARK_OFFICE[`${m.id}/${st.id}`]; if (!P || st.set?.interior !== 'office') continue;
  if (Array.isArray(st.set.people)) st.set.people = st.set.people.map((p: any) => (P[p.who] ? { ...p, at: P[p.who] } : p));
  if (st.id === 'table') st.set.filings = true;
  if (st.id === 'footage') { st.set.filings = true; st.set.laptop = 'footage'; }
}
// (s2q1: the interiors mapped to their Hotel Week rooms, their people on its seats; the lunch's lenses by speaker)
{ const D = nameOf('doug');
  for (const m of world.missions) for (const st of m.steps) {
    const S = st.set; if (!S || !HW_INTERIOR[S.interior]) continue;
    S.room = HW_INTERIOR[S.interior];
    const seats = SEATED[S.room]; if (seats && Array.isArray(S.people)) S.people = S.people.map((p: any) => { const k = p.who === D ? 'Doug' : p.who, q = seats[k]; return q ? { ...p, ...q, look: q.look === 'Doug' ? D : q.look } : p; });
    // (integrator: the lunch's last line on the wide, as the cinema crew had it: lunch-1 opens on Price's single and the
    // lens eases there from the last shot; from Doug's single across the table the ease ran 0.25 m past Jake's head (the
    // played lunch-1: 0.31 m from Jake, Jake over Price's head). From the wide the ease stays 0.8 m clear of him)
    const lastWide = st.id === 'lunch' && Array.isArray(st.shots) ? st.shots.length - 1 : -1;
    if (S.room === 'fidi-restaurant' && Array.isArray(st.shots)) st.shots = st.shots.map((sh: any, i: number) => { const who = sh.sub?.[0] || sh.say?.who || null; const { dur: _d, ...wideLens } = LUNCH.wide; const L = i === 0 && !who ? LUNCH.wide : i === lastWide ? wideLens : lunchLens(who);
      const { frame, on, at, cam, look, fov, ...keep } = sh; return { ...keep, ...L, ...(sh.dur ? { dur: sh.dur } : {}) }; });
  } }
// (Goonstown, the owner 2 Dec: "bright or plainly lit cutscenes look cheap": every set the story lights as day is played
// after dark, its lamps on, the city's lights through its windows, the room falling off into shadow; the campaign's own
// clock (the HUD, the street) is unchanged. A set's room reads its hour from `time`, so the hour moves to 20:15 (the last of the dusk, the street's lights on) with it.
// The engine's cutscene grade then takes it the rest of the way (cinegrade.js); its relight does the rest for the sets
// already golden or at night)
const DAY_SETS: string[] = [];
{ const night = (S: any, where: string) => { if (!S || typeof S !== 'object' || !S.room) return; const h = Number(String(S.time || '').slice(0, 2));
    if (S.light === 'day' || (!S.light && h >= 6 && h < 18)) { S.light = 'night'; S.time = '20:15'; DAY_SETS.push(where); } };
  for (const m of world.missions) for (const st of m.steps) {
    if (st.type === 'cutscene') night(st.set, `${m.id}/${st.id}`);
    if (st.type === 'explore') night(st.set, `${m.id}/${st.id || 'explore'}`);
    if (st.type === 'ritual') for (const [k, list] of Object.entries<any>(st.beats || {})) for (const b of [].concat(list)) if (b?.type === 'cutscene') night(b.set, `${m.id}/${k}`);
  }
  if (world.opening?.sets) for (const [k, S] of Object.entries<any>(world.opening.sets)) night(S, `opening/${k}`);
}
// (s2q2, places: a room's regulars (EXTRAS above), seated on its own chairs (rooms-hw.js: the noodle counter's tables and its
// far stools, Tidewater's banquette and window two-tops) with their backs or shoulders to the speakers' lenses, out of the
// speakers' eye-lines. Added to every set in that room, after the story's own people, so the cast fetches them with the
// set (prewarm) and a step-started run stands them alike)
const ROOM_EXTRAS: Record<string, any[]> = {
  // (the noodle counter: one with his back to the counter's lenses at the far table, one side-on at the near one)
  'noodle-counter': [
    { who: 'Noodle regular', at: [0.85, 2.2], face: 90, pose: 'sit', seat: 0.45 },
    { who: 'Noodle regular 2', at: [1.4, -2.15], face: 0, pose: 'sit', seat: 0.45 },
  ],
  // (Tidewater at 1 pm: a pair at the banquette's first two-top, one more down the banquette, one at the window four-top
  // with his back to the hero table; the server crossing the back of the room behind Jake's single)
  'fidi-restaurant': [
    { who: 'Tidewater diner', at: [-5.15, -2.0], face: 90, pose: 'sit', seat: 0.57 },
    { who: 'Tidewater diner 2', at: [-3.72, -2.0], face: -90, pose: 'sit', seat: 0.51 },
    { who: 'Tidewater diner 3', at: [-5.15, 2.3], face: 90, pose: 'sit', seat: 0.57 },
    { who: 'Tidewater diner 4', at: [2.66, -2.7], face: 90, pose: 'sit', seat: 0.51 },
    { who: 'Tidewater server', at: [1.7, 2.45], face: 100 },
  ],
  // (M08 the glass house's reception (rooms-hw.js glassHouseReception): the 13 party extras (HWSR_EXTRAS above), in pairs at
  // the cocktail tables along the Bay glass and the bar's end, two waiters with trays, the trio standing by the fire wall's
  // far corner, all behind the principals' marks (S4G) and off the wide's line. The owner, 1 Dec ("whatever works best"):
  // a phone stands only the six that read best (the two glass-side tables, the navy dress, a waiter; `phone: false` on the
  // rest, pack.js usePhoneBodies drops them, so their bodies are never fetched); a computer stands all 13)
  'glass-house-reception': [
    { who: 'Party donor', at: [-4.15, -2.95], face: -45, pose: 'talk' },
    { who: 'Party guest', at: [-5.05, -2.25], face: 135, pose: 'idle' },
    { who: 'Party contractor', at: [-1.15, -3.55], face: -60, pose: 'idle' },
    { who: 'Party guest 2', at: [-2.05, -2.85], face: 120, pose: 'talk' },
    { who: 'Party guest 3', at: [1.55, -2.45], face: 140, pose: 'idle', hold: { R: 'flute' } },
    { who: 'Waiter', at: [3.6, -1.4], face: -100, pose: 'idle', hold: { R: 'tray' } },
    { who: 'Party official', at: [2.45, -3.15], face: -40, pose: 'talk', phone: false },
    { who: 'Party off-duty', at: [5.1, -1.2], face: 90, pose: 'idle', phone: false },
    { who: 'Party guest 4', at: [4.3, -0.6], face: -90, pose: 'talk', phone: false },
    { who: 'Waiter 2', at: [-3.0, 2.85], face: 160, pose: 'idle', hold: { R: 'tray' }, phone: false },
    { who: 'Violinist', at: [-6.3, 1.4], face: 60, pose: 'idle', phone: false },
    { who: 'Violist', at: [-6.4, 2.3], face: 80, pose: 'idle', phone: false },
    { who: 'Cellist', at: [-6.0, 3.0], face: 110, pose: 'idle', phone: false },
  ],
};
const SERVER_WAY = [[4.4, 1.85], [1.7, 2.45]];
for (const m of world.missions) for (const st of m.steps) {
  const S = st.set, X = S && ROOM_EXTRAS[S.room]; if (!X || !Array.isArray(S.people)) continue;
  for (const e of X) if (extraCast[e.who] && !S.people.some((p: any) => p.who === e.who)) S.people.push({ ...e });
  // (the server walks the back of the room, a leg a shot, and stands a moment at each end)
  if (S.room === 'fidi-restaurant' && extraCast['Tidewater server'] && Array.isArray(st.shots))
    st.shots.forEach((sh: any, i: number) => { sh.act = [...(sh.act || []), { who: 'Tidewater server', walk: { to: SERVER_WAY[i % 2], secs: 4.5, after: 0.6 } }]; });
}
for (const m of world.missions) {
  if (STAGING[`${m.id}/start`]) Object.assign(m, STAGING[`${m.id}/start`]);
  // (hws2q1: a night's ritual's own steps too, by their ids: N2's lobby2)
  const all = m.steps.flatMap((st: any) => (st.type === 'ritual' && st.beats ? [st, ...Object.values(st.beats).flat()] : [st]));
  for (const st of all as any[]) {
    // (S4_CINEMA: a step the story gives no id is named s<i>-<type> only at the end (below); its S4 entry found by that name now)
    const autoId = !st.id && m.steps.includes(st) ? `s${m.steps.indexOf(st)}-${st.type}` : null;
    const fix = STAGING[`${m.id}/${st.id}`] || (autoId && S4_CINEMA[`${m.id}/${autoId}`] ? STAGING[`${m.id}/${autoId}`] : null); if (!fix) continue;
    if (autoId) st.id = autoId;
    const { reshoot, set, acts, people, ...rest } = fix; Object.assign(st, rest);
    if (set && st.set) Object.assign(st.set, set);
    // (S4_CINEMA: a step with no set of its own given one (an explore's room state, a search played as a set cutscene))
    else if (set) st.set = { ...set };
    // (a set's people moved to new marks, by name: each one's mark, facing, pose merged over the story's)
    if (people && st.set?.people) st.set.people = st.set.people.map((p: any) => (people[p.who] ? { ...p, ...people[p.who] } : p));
    // (a shot's changes to its people, added to the shot as written: its lens, words and timing kept)
    if (acts && Array.isArray(st.shots)) for (const [i, list] of Object.entries(acts)) { const sh = st.shots[+i]; if (sh) sh.act = [...(sh.act || []), ...(list as any[])]; }
    // (new lenses for a cutscene's shots, in order: each shot keeps its words, its timing and its card)
    if (reshoot && Array.isArray(st.shots)) st.shots = st.shots.map((sh: any, i: number) => { if (!reshoot[i]) return sh; const { frame, on, at, ...keep } = sh; return { ...keep, ...reshoot[i] }; });
  }
}
// (Goonstown Phase C: the Clift kerb ambush in the Goonstown grade, every shot that has no grade of its own)
for (const m of world.missions) if (m.id === 'M05') for (const st of m.steps) if (st.id === 'curb' && Array.isArray(st.shots)) for (const sh of st.shots) if (!sh.grade) sh.grade = CURB_GRADE;
// (Goonstown C3: the tow yard and the ditch in the same Goonstown grade, every shot that has no grade of its own)
for (const m of world.missions) for (const st of m.steps) if (((m.id === 'M06' && st.id === 'yard') || (m.id === 'M08' && st.id === 'ditch')) && Array.isArray(st.shots)) for (const sh of st.shots) if (!sh.grade) sh.grade = CURB_GRADE;
// ---- hwsr cinema-s5, structure only (no words): the booth's lenses by speaker, M11's call in Room 1412, Boyd at the
// grab, Night Six's lobby and lift, and the body shop's bay and apron once places-3's places are in the world
for (const m of world.missions) {
  if (m.id === 'M11') {
    // (the steps' ids as the pass at the end gives them (s<index>-<type>), given here first, so the two steps put in below
    // move no other step's id)
    m.steps.forEach((s: any, i: number) => { if (!s.id) s.id = `s${i}-${s.type}`; });
    for (const st of m.steps) {
      // (beats 10/11: every line with its listener, the reveal a two-shot of the phone's screen and Jake's face; booth-1
      // from "Get up" (shot 4) with Jake on his feet)
      if (st.id === 'booth' && Array.isArray(st.shots)) st.shots = st.shots.map((sh: any, i: number) => { const { frame, on, at, cam, look, fov, port, ...keep } = sh; return { ...keep, ...boothShots(st.shots, () => false, { 3: BOOTH_REVEAL })[i], ...(sh.dur ? { dur: sh.dur } : {}) }; });
      if (st.id === 'booth-1' && Array.isArray(st.shots)) { const L = boothShots(st.shots, (i) => i >= 4); st.shots = st.shots.map((sh: any, i: number) => { const { frame, on, at, cam, look, fov, port, ...keep } = sh; return { ...keep, ...L[i], ...(sh.dur ? { dur: sh.dur } : {}) }; }); }
      // (beats 01/02: Doug's 08:00 call taken in Room 1412, Jake at the rain-streaked window, the lens from the bed's side;
      // the runner builds the room before the ring and holds it through the call (runner.js STEPS.call `room`))
      if (st.id === 's2-call' && st.type === 'call') st.room = {
        set: { room: 'room-1412', light: 'day', night: 5, weather: 'rain', time: '08:00', day: 6, people: [{ who: 'Jake', at: [1.15, -1.3], face: 135, pose: 'idle' }] },
        shots: [{ cam: [2.45, 1.5, 0.85], look: [0.95, 1.42, -1.7], fov: 46, dur: 2.4, port: { cam: [2.3, 1.5, 0.95], look: [1.1, 1.38, -1.45], fov: 58, open: 1, aim: false } }] };
      // (beat 04: the tech who fits the watch, crouched at Jake's left wrist through the first three shots, then out; once
      // the characters crew's 'Tech' extra is in the cast)
      if (st.id === 'watch' && st.set && Array.isArray(st.set.people) && (extraCast.Tech || world.cast.Tech) && !st.set.people.some((p: any) => p.who === 'Tech')) {
        const J = st.set.people.find((p: any) => p.who === 'Jake'), ja = J?.at || [0, 1.2];
        st.set.people.push({ who: 'Tech', at: [ja[0] - 0.55, ja[1] - 0.3], face: 'Jake', pose: 'crouch', look: 'Jake' });
        if (st.shots?.[3]) st.shots[3].act = [...(st.shots[3].act || []), { who: 'Tech', pose: 'idle', walk: { to: [ja[0] - 2.2, ja[1] + 2.0], secs: 2.5 } }];
      }
      // (beat 09 + the walk out: the struggle inside the shop's bay and a walk out of its door to the rain, once places-3's
      // 'body-shop-bay' and 'body-shop-apron' are places of the world)
      if (st.id === 's13-fight' && world.places?.['body-shop-bay']) st.arena = '@body-shop-bay';
      if (st.id === 's16-walk' && world.places?.['body-shop-apron']) { st.to = '@body-shop-apron'; st.radius = 3; }
    }
    // (beat 05: Boyd beside Kessler at the grab, a man at each of Jake's arms; gone with him)
    const i8 = m.steps.findIndex((s: any) => s.id === 's8-npc');
    if (i8 >= 0 && !m.steps.some((s: any) => s.id === 's8b-npc')) m.steps.splice(i8 + 1, 0, { type: 'npc', who: 'Boyd', at: { rel: 'player', right: -1.6, fwd: 2.6 }, id: 's8b-npc' });
    const i10 = m.steps.findIndex((s: any) => s.id === 's10-npc');
    if (i10 >= 0 && !m.steps.some((s: any) => s.id === 's10b-npc')) m.steps.splice(i10 + 1, 0, { type: 'npc', who: 'Boyd', remove: 'boyd', id: 's10b-npc' });
  }
  if (m.id === 'M12' && world.places?.['body-shop-apron']) m.start = { '@': 'body-shop-apron', mode: 'walk' };
  if (m.id === 'N6') for (const st of m.steps) if (st.type === 'ritual' && st.beats) {
    // (Night Six's lobby and lift, silent: Ocampo slides the key card across, the lift with the 14 lit; the night had
    // jumped from the street call to the corridor)
    if (!st.beats.lobby?.length) st.beats.lobby = [{ type: 'cutscene', id: 'lobby6',
      set: { room: 'hotel-lobby', light: 'night', time: '01:00', day: 7, night: 6, weather: 'rain', people: [
        { who: 'Jake', at: [2.9, 1.6], face: 'Ocampo', pose: 'idle', look: 'Ocampo' },
        { who: 'Ocampo', at: [4.3, 1.6], face: 'Jake', pose: 'idle', look: 'Jake', prop: 'keycard' }] },
      shots: [{ cam: [1.2, 1.75, 3.6], look: [3.6, 1.35, 1.6], fov: 46, dur: 2.8, port: { cam: [1.2, 1.75, 3.6], look: [3.5, 1.3, 1.6], fov: 58, open: 1, aim: false } },
        { ...LOBBY_OCAMPO, dur: 2.6, act: [{ who: 'Ocampo', prop: null }, { who: 'Jake', prop: 'keycard' }] }] }];
    if (!st.beats.elevator?.length) st.beats.elevator = [{ type: 'cutscene', id: 'lift6',
      set: { room: 'hotel-elevator', light: 'night', time: '01:01', day: 7, night: 6, floor: 14, people: [{ who: 'Jake', at: [0, -0.2], face: 0, pose: 'idle' }] },
      shots: [{ cam: [-0.55, 1.6, -0.75], look: [0.35, 1.45, 0.75], fov: 50, dur: 2.5, port: { cam: [-0.55, 1.6, -0.75], look: [0.3, 1.4, 0.7], fov: 60, open: 1, aim: false } }] }];
  }
}
// (integrate: cinema-s5's structure pass first (it names M11's steps and adds Boyd's), then the characters' second pass)
// (hwsr characters, 1 Dec speed run: the characters' second pass, after STAGING (never a STAGING key, so the cinema crews'
// entries merge clean): what people wear and hold and how they sit, by mission/step and by name. `people` merges into
// the set's person by name (wear, pose, seat, prop); `acts` appends to a shot's act (sets.js: wear, prop, hand, pose;
// a street cutscene, runner.js streetAct: wear, hold { R, L }; the hero's carry). Worn: wardrobe.js MAKERS (watch,
// cord-glasses, blanket, sling, hivis); held: wardrobe.js thing (HWSR_THINGS: book, tablet, controller, avocado, ...))
const S6_CHAR: Record<string, { people?: Record<string, any>, acts?: Record<number, any[]>, lens?: Record<number, any> }> = {
  // (M05: Victor on his back in the bed, his shot shoulder strapped, the blanket over him (hwfix2))
  // (C3.2, the owner: "the blanket not clipping": the sling's strap came up through the quilt on his chest in green
  // patches. Under the blanket it is not seen: the blanket only)
  'M05/victor': { people: { Victor: { wear: ['blanket'] } } },
  'M05/victor-1': { people: { Victor: { wear: ['blanket'] } } },
  // (M11: the watch fitted to Jake's left wrist from shot 2 on, Park's lines over it)
  'M11/watch': { acts: { 2: [{ who: 'Jake', wear: ['watch'] }] } },
  // (M13: Victor in the moving blanket, his reading glasses on their cord, sat on the plastic chair; at shot 3 the book
  // in his hands against his chest)
  'M13/victor13': { people: { Victor: { wear: ['blanket', 'cord-glasses'], pose: 'sit', seat: 0.45 } }, acts: { 3: [{ who: 'Victor', prop: 'book' }] } },
  // (the carry, the fallback the ticket allows: Victor stood at Jake's left, his right arm over Jake's shoulders, Jake's
  // left hand at his back taking his weight)
  'M13/carry': { people: { Victor: { wear: ['blanket'] } }, acts: { 1: [{ who: 'Victor', pose: 'idle', hand: { side: 'R', at: [0.62, 1.42, 0.02], k: 1 } }, { who: 'Jake', hand: { side: 'L', at: [-0.42, 1.05, -0.08], k: 1 } }] } },
  // (dock2, a street cutscene: Victor still wrapped; at shot 2 the book in Jake's right hand)
  'M13/dock2': { acts: { 0: [{ who: 'Victor', wear: ['blanket'] }], 2: [{ who: 'player', carry: 'book' }] } },
  // (partners: Det. Doug's phone held low in his right hand)
  'M13/partners': { people: { 'Det. Doug': { prop: 'phone' } } },
  // (knees: Park's tablet with the bridge clip)
  'M13/knees': { acts: { 0: [{ who: 'Park', hold: { R: 'tablet' } }] } },
  // (r59, the lead's notes: M10's lot, Mercer waist-up on his lines (the same over-the-shoulder, a longer lens); shot-1's
  // "What are you looking at?" a low angle on Doug's face, the lens in front of him (he stands 11 m off: over Jake's shoulder
  // he was lost in the fog))
  'M10/lot': { lens: { 2: { fov: 20 }, 4: { fov: 20 }, 5: { fov: 20 } } }, // (C3: one shot later: the car's 'Sentry mode on.' first)
  'M10/shot-1': { lens: { 1: { cam: { rel: 'Det. Doug', fwd: 1.7, right: 0.35, up: -0.75 }, look: { rel: 'Det. Doug', up: -0.05 }, fov: 36, on: 'Det. Doug' } } },
  // (r59, the climax's hero frame (the owner, 3 Dec: "make the M13 edge/knees climax striking"; the lead's v2 notes): a
  // low two-shot toward the water, Jake in the left third and Doug in the right third, the open Bay and the dusk behind
  // them, the dock floodlight (lots-hw.js buildPierEnd flood) and its beam in the haze. The lens found by numbers
  // (.scratch/lens.mjs over W.hwLensTry: both on the thirds, the lens within 45 degrees of the pier's way out to the water))
  'M13/edge': { lens: { 0: { cam: { rel: 'player', right: -1.8, fwd: -2.8, up: -0.95 }, look: { rel: 'player', right: 1.35, fwd: 0.6, up: 0 }, fov: 40, dur: 3.6,
    port: { cam: { rel: 'player', right: -1.4, fwd: -3.2, up: -0.9 }, look: { rel: 'player', right: 1.0, fwd: 0.6, up: 0 }, fov: 58 } } } },
  // (M14 counter: "And avocados. Perfect ones." with one held up)
  'M14/counter': { acts: { 2: [{ who: 'Jake', prop: 'avocado' }], 3: [{ who: 'Jake', prop: null }] } },
  // (N7 zero: sat at the bed's foot, the controller in his hands)
  'N7/zero': { people: { Jake: { pose: 'sit', seat: 0.5, prop: 'controller' } } },
};
for (const m of world.missions) {
  const all = m.steps.flatMap((st: any) => (st.type === 'ritual' && st.beats ? [st, ...Object.values(st.beats).flat()] : [st]));
  for (const st of all as any[]) {
    const fix = S6_CHAR[`${m.id}/${st.id}`]; if (!fix) continue;
    if (fix.people && Array.isArray(st.set?.people)) st.set.people = st.set.people.map((p: any) => (fix.people![p.who] ? { ...p, ...fix.people![p.who] } : p));
    if (fix.acts && Array.isArray(st.shots)) for (const [i, list] of Object.entries(fix.acts)) { const sh = st.shots[+i]; if (sh) sh.act = [...(sh.act || []), ...list]; }
    // (a shot's lens written out in place of its frame's grammar (cam), or the grammar's frame, fov or people changed; its
    // lines kept)
    if (fix.lens && Array.isArray(st.shots)) for (const [i, L] of Object.entries(fix.lens)) { const sh = st.shots[+i]; if (sh) { if (L.cam) delete sh.frame; Object.assign(sh, L); } }
  }
}
// (the carry: Victor put at Jake's left, facing as Jake faces, where the set has Jake)
{ const st = world.missions.find((m: any) => m.id === 'M13')?.steps.find((x: any) => x.id === 'carry'); const J = st?.set?.people?.find((p: any) => p.who === 'Jake');
  const a = st?.shots?.[1]?.act?.find((x: any) => x.who === 'Victor' && x.hand); if (J && a && Array.isArray(J.at)) { const f = typeof J.face === 'number' ? J.face : 0, r = f * Math.PI / 180;
    // (his left, facing f: +x turned by f; both face the same way, toward the door)
    a.at = [J.at[0] + 0.42 * Math.cos(r), J.at[1] - 0.42 * Math.sin(r)]; a.face = f; st.shots[1].act.push({ who: 'Jake', face: f }); } }
// (hwsr cinema s6: the story ends on black (N7's zero, then the card and the credits over full black: index.js endBlack))
(world as any).endBlack = true;
// (hwsr ui-driving-3: a ride's talkLeg as each line's `leg`; a callFirst call moved into the ride as its opening `during`)
for (const m of world.missions) for (const st of [...m.steps] as any[]) {
  if (st.talkLeg && Array.isArray(st.talk)) { for (const [i, leg] of Object.entries(st.talkLeg)) { const x = st.talk[+i]; if (x) st.talk[+i] = typeof x === 'string' ? { text: x, leg } : { ...x, leg }; } delete st.talkLeg; }
  // (the step ids are numbered later: the call is the step just before the ride, or the one before that)
  if (st.lockFor && Array.isArray(st.during)) { st.during = st.during.map((x: any) => (x.type === 'call' && st.lockFor[x.who] ? { ...x, lock: st.lockFor[x.who] } : x)); delete st.lockFor; }
  if (st.callFirst) { const j = m.steps.indexOf(st), k = [j - 1, j - 2].find((i) => m.steps[i]?.type === 'call') ?? -1;
    if (k >= 0) { const [c] = m.steps.splice(k, 1); st.during = [{ ...c, at: 1.5 }, ...(st.during || [])]; } delete st.callFirst; }
}
// (s2q1, places: the envelope stop. The story names it "Hyde St at Golden Gate Ave" but its alias pointed at the library's
// goldengate_ave, 1.2 km west at Webster St, the same point as the station's lot (both favours and the line-up on one plaza).
// Put on Hyde St itself, a few car lengths north of Golden Gate Ave, at the kerb's lane: a place mapping, no words)
// (and the station's lot: the library's goldengate_ave point is mid-block; the place put at the kerb of Golden Gate Ave
// where the block behind it is open ground (a 28 x 36 m footprint clear of every building, found on the city's own
// collision), so the car pulls up at the lot's gate: runner.js LOTS builds the station's back lot there)
if (world.places?.station) world.places.station = { at: [-2385, 982.7, 99], name: world.places.station.name || 'the district station lot, Golden Gate Ave' };
// (hwsr places-2: Act II's places and set states, a mapping, no words. S4-P8: Night Five's bus stop on Geary's own pavement
// 40 m west of the Clift's door, Jake facing the door down Geary (the pack's @halcyon +40/+6 had landed in Isadora Duncan Ln,
// the alley behind the hotel); runner.js LOTS 'night-stop' builds the shelter there. S4-P6/P7: the televisions' news,
// Mission 09's room (the story's 'news' cutscene) and Night Five's lobby)
if (world.places?.['night-stop']) world.places['night-stop'] = { at: NIGHT_STOP, name: world.places['night-stop'].name || 'the night bus stop on Geary St' };
for (const m of world.missions) for (const st of m.steps.flatMap((x: any) => (x.type === 'ritual' && x.beats ? [x, ...Object.values(x.beats).flat()] : [x])) as any[]) {
  if (!st?.set) continue;
  if ((m.id === 'M09' && st.id === 'news') || (m.id === 'N5' && st.id === 'lobby5')) st.set.tv = 'news';
  // (integrate: M09's room shows places-2's headline; places-3's morning picture (M13) stays the default for tv 'news')
  if (m.id === 'M09' && st.id === 'news') st.set.newsHead = 'HOTEL GUY LINKED TO ROBBERIES';
}
// (hwfix3, the owner stuck at M10's lot: the seawall path is the lot's own 'path' mark, 28 m on along the seawall
// (places.js lotMark), not 55 m north of the lot's place, which ran into the wall and the water)
if (world.places?.['bridge-path']) world.places['bridge-path'] = { ...world.places['bridge-path'], lotMark: 'path', along: 28 };
if (world.places?.['hyde-st']) world.places['hyde-st'] = { at: [-1196, 735, 9], name: world.places['hyde-st'].name || 'Hyde St at Golden Gate Ave' };
for (const [nm, c] of Object.entries(extraCast)) if (!world.cast[nm]) world.cast[nm] = c;
// (hwsr characters: Park in her grey raincoat on every day she is seen, M05, M07, M11, M12 (wardrobe.js raincoat over her top))
if (world.cast.Park) world.cast.Park.wearing = ['raincoat'];
// (C3 faces, --t2-faces: Jay as THE WHEEL leads the crew unmasked: the quilted puffer over his tee, work gloves, the
// cargos dyed near-black; the crew w1-w3 in the puffer and gloves, the white knit three-hole balaclava worn per beat)
// (C3.2, the owner's Story v2: the women NEVER unmask until Doug and the police catch them in early Act III: the white knit
// balaclava and work gloves always, Rocky's too, the M13 dock included)
for (const [id, wear] of [['w1', ['balaclava-knit-white', 'gloves']], ['w2', ['balaclava-knit-white', 'gloves']], ['w3', ['balaclava-knit-white', 'gloves']]] as const) { const C = world.cast[nameOf(id)]; if (C && !a.includes('--no-crew-masks')) C.wearing = [...wear]; }
if (T2 && world.cast[nameOf('boyd')] && BODY_OF.boyd === 'jay') { world.cast[nameOf('boyd')].wearing = ['puffer', 'gloves']; world.cast[nameOf('boyd')].cloth = [{ mat: '^cargos$', color: '#1E2024', fabric: 'cotton', rough: 0.9 }]; }
// (C3: Chief Che's pack entry names Mog City's Mr. Big model (model: 'mogcity/mrbig'), which toRunnerPack keeps over the
// body map; with --t2-faces his own standard body (che-t2: the hearing's podium shots had framed nobody) wins)
if (T2 && /^che-t2[fgh]?$/.test(BODY_OF.che) && cast.che) { const C = world.cast[nameOf('che')]; if (C) { C.glb = cast.che; if (phone.che) C.glbPhone = phone.che; delete C.model; } }
// (2 Dec, the owner's approved plant (no words changed): Jake wears his watch from Mission 01 on, seen in Dana's call in
// Room 1412, so the one the Tech fits in M11 is his own (cast.js: the hero's double wears it in every set)
{ const J = world.cast[nameOf('jake')]; if (J && !a.includes('--no-watch')) J.wearing = ['watch']; }
// (hwsr characters, s4 K3/K4: dressed for one mission (pack.js castOf byMission): Ruiz out of uniform in M10 (his own
// plain-clothes body, cast/bodies/ruiz-plain: windbreaker over a gym shirt), Mercer off duty at the reception in M08 (his
// puffer dyed a dark wool jacket over a dark shirt: the same face, hair and build), and worn out in M10 (his stubble
// darker, his collar dark))
{ const R = world.cast[nameOf('ruiz')], g = link('ruiz-plain.glb'), ph = link('ruiz-plain-phone.glb'); if (R && g) R.byMission = { ...(R.byMission || {}), M10: { glb: g, ...(ph ? { glbPhone: ph } : {}) } }; }
{ const Mc = world.cast[nameOf('mercer')]; if (Mc) Mc.byMission = { ...(Mc.byMission || {}),
    M08: { cloth: [{ mat: '^puffer', color: '#2B2D31', fabric: 'wool', rough: 0.86 }, { mat: '^clothes$', color: '#1E2024', fabric: 'cotton', rough: 0.9 }] },
    M10: { cloth: [{ mat: '^beard', color: '#4A4644', rough: 0.9 }, { mat: '^puffer-collar', color: '#2A2A2C', rough: 0.6 }] } }; }
// (hwsr characters, s5: Sal "big and slow, the tallest and broadest of the crew": his 180 cm body stood at 1.06, 191 cm)
if (world.cast.Sal && !world.cast.Sal.scale) world.cast.Sal.scale = 1.06;
// (hwsr characters, s4 01: Price's grey hair blew out pure white under the reception's warm key: his hair's colour
// multiplied down to a mid grey (wardrobe.js tintHair), so it reads grey in every light, the temples kept lighter)
{ const P = world.cast[nameOf('price')]; if (P && !P.hair) P.hair = '#9E9A94'; }
// (hwsr characters: the Chair of the hearing had no body (her two lines played on Jake): Agnes, a woman in her sixties
// with her own reading glasses, her cardigan dyed a charcoal suit jacket; the story's colour and role kept)
{ const src = path.join(HAND, 'agnes.glb'), lite = path.join(EXTRAS_LITE, 'agnes-1k.glb'), ph = path.join(EXTRAS_LITE, 'agnes-phone.glb');
  if (world.cast['The Chair'] && existsSync(src)) { const put = (from: string, name: string) => { const dst = path.join(OUT, 'bodies', name); try { if (lstatSync(dst)) unlinkSync(dst); } catch {} symlinkSync(from, dst); return `bodies/${name}`; };
    Object.assign(world.cast['The Chair'], { glb: put(existsSync(lite) ? lite : src, 'extra-agnes.glb'), ...(existsSync(ph) ? { glbPhone: put(ph, 'extra-agnes-phone.glb') } : {}), idle: 'idle', walk: 'walk', cloth: [{ mat: '^uniform', color: '#2E3036', fabric: 'wool', rough: 0.88 }] }); } }
// (the robbers: "the shorter one stays at the door" is Kessler, the lookout's body (188 cm) stood under Mercer's 181)
if (world.cast.Kessler) world.cast.Kessler.scale = 0.95;
// (round 3, the critics' 07: Kessler's mid-grey puffer read as a nude grey mannequin (smooth, lit like skin, pecs and a
// belly). Dyed to a near-black work jacket with a canvas weave, and his trousers to dark jeans (wardrobe.js dyeCloth))
if (world.cast.Kessler) world.cast.Kessler.cloth = [{ mat: '^puffer', color: '#3A3A3C', fabric: 'coat', rough: 0.92 }, { mat: '^clothes$', color: '#56607A', fabric: 'denim', rough: 0.9 }];
// (Jake's forged brows are ginger-brown under his black hair: tinted dark, as the photos have them; cast.js tintBrows)
if (world.cast.Jake) world.cast.Jake.brows = '#3C3430';
// (round 2: Det. Doug one man in every light: his salt-and-pepper taken down to a dark brown-black, the grey kept at the
// temples (wardrobe.js tintHair); it had read jet black at the noodle counter and ash grey in the car)
{ const D = world.cast[nameOf('doug')]; if (D) D.hair = '#5E5650'; }
// (the standard human, 30 Nov, the owner: "his chest is sticking out like a gorilla". Det. Doug's collarbones kept 2-10
// degrees above level in every set (sets.js P.shoulders): the loco idle's and walk's dropped shoulders lifted to a
// relaxed man's, the arms hanging as the clips have them. His beat-09 stance is 'tall' (head up), no longer 'proud')
// (s2 round 1: [-4, 4] on the standard body, the hold cast/tools/anatomy-check.mjs passes him with: a relaxed 22.5 degree
// slope, the jacket never under the bare shoulder in the talk; [2, 10] squared him to 13.6 and the talk's shoulder cap
// came 4-7 mm through the jacket)
{ const D = world.cast[nameOf('doug')]; if (D) D.shoulders = a.includes('--q3-doug') || a.includes('--q2-doug') ? [2, 10] : [-4, 4]; }
// (and Jake, on foot and in every set: Dan's idle drops his collarbones to a 44 degree coat-hanger slope, the shoulders
// gone into the arms (the critics' "dome-shaped torso with no shoulder line", "pear-shaped" on foot); held -4 to 4
// degrees above level: 25 degrees standing, 23 walking (anatomy-check; [0, 8] gave 21 but lifted the shoulder's skin
// through the phone tee's sleeve caps from behind), shoulders wider than the waist, in every set and cutscene)
// (on foot, the player's own body keeps only the shoulders' caps (heroShoulders: null): held level, the phone body's
// skin came through its tee's sleeve caps from behind (the phone copy's tee is decimated); the arms' hang (retarget.js
// FORGED_HANG) is what takes the A-pose and the pear out of him there)
{ const J = world.cast[nameOf('jake')]; if (J) { J.shoulders = [-4, 4]; J.heroShoulders = null; } }
// (Price on the standard body: the hold the check gives him, 22.5 degrees; with none his collarbones fall to 45)
{ const P = world.cast[nameOf('price')]; if (P && !a.includes('--q3-price')) P.shoulders = [4, 12]; }
// (hwfix3, the owner's 14/15/31/32/33/35/40.webp: "hands read oversized with fingers splayed wide in talking gestures"
// (Price, Ocampo, Park). Every story person's fingers relaxed and a little curled, drawn in toward the middle finger, in
// the standing, seated and talking takes (pose-fix.js 'hands'): Dan's talk opens a flat, fanned hand at each beat, and on
// the forged hands (0.100-0.105 of stature, adult) the fan read as a big hand. --splay: Dan's fingers as they were)
// (and the 'shift' idle (Dan's hunch: head bowed into the collar, shoulders up, the arms hung forward; Mercer's gorilla
// barrel at the hearing, 36.webp, Jake's sway in 41/42) stood down for every story person: the plain idle)
for (const C of Object.values(world.cast) as any[]) if (C && C.idle === 'shift') C.idle = 'idle';
// (C3.2, the owner on the station lot, Jake and Det. Doug: "posture needs work ... as a class for standing conversation":
// every story person's standing takes upright too, 'tall' (pose-fix.js upright: the trunk over the hips, neither hunched
// nor swayed back, the chest open, the shoulders down and back, a soft elbow, the head over the spine; their hands relaxed),
// not only Jake's (r57). --hands-only: 'hands' as C3.1)
if (!a.includes('--splay')) { const story = new Set(Object.values(BODY_OF).map((f) => `bodies/${f}.glb`)); for (const C of Object.values(world.cast) as any[]) if (C && story.has(C.glb)) C.poseFix = { '*': a.includes('--hands-only') ? 'hands' : 'tall' }; }
// (r57, the owner's 63.webp: Jake's profile by the Room 1412 window at Day Six's start, a hunch with the head out in front and
// the back rounded to a pear. His standing takes upright too ('tall': pose-fix.js upright's trunk, head and shoulders, then
// the relaxed hands), never heavier: the body is untouched. --hunch: 'hands' only, as r56)
if (!a.includes('--splay') && !a.includes('--hunch') && world.cast.Jake) world.cast.Jake.poseFix = { '*': 'tall' };
// (r57, the owner's foreground-blocker class, the worst left after the lens rule (shots written so a listener's back stood
// on the line to the speaker): M13's "Avocado man." (Victor seated, Jake standing between him and the lens: 41% desktop,
// 76% phone) from the far side of Jake's knee, Victor three-quarter front; M12's stock (Jake's back over Park, 54-94%) an
// over-the-shoulder that keeps his shoulder at the edge; M08's door, Jake's line (Mercer's back over him) from beside
// Mercer. Words and timing untouched)
{ const shotOf = (mid: string, sid: string, i: number) => world.missions.find((m: any) => m.id === mid)?.steps.find((x: any) => x.id === sid)?.shots?.[i];
  const v = shotOf('M13', 'victor13', 1); if (v) { v.cam = [-0.75, 1.15, 2.4]; v.look = [-1.8, 1.05, 1.58]; v.fov = 38; v.port = { cam: [-0.75, 1.15, 2.4], look: [-1.8, 1.02, 1.6], fov: 50, open: 1 }; }
  for (const i of [1, 3]) { const k = shotOf('M12', 'stock', i); if (k) { k.cam = { rel: 'player', right: -0.8, up: 0.1, fwd: -0.6 }; k.fov = 34; if (k.port) k.port = { ...k.port, cam: { rel: 'player', right: -0.7, up: 0.1, fwd: -0.45 }, fov: 46 }; } }
  // (M13's partners in Doug's coupe, Price's lines on the phone: the lens 0.55 m off Doug's jaw, his chin and chest the whole
  // picture (s6-02); Price heard over Doug listening, his single a little wider)
  for (const i of [1, 3, 5]) { const k = shotOf('M13', 'partners', i); if (k) { k.cam = { rel: 'Det. Doug', right: 0.62, fwd: 0.78, up: 0.05 }; k.look = { rel: 'Det. Doug', up: -0.1 }; k.fov = 42; k.port = { cam: { rel: 'Det. Doug', right: 0.62, fwd: 0.78, up: 0.05 }, look: { rel: 'Det. Doug', up: -0.12 }, fov: 52 }; } }
  const d = shotOf('M08', 'door', 2); if (d) { d.cam = [-1.6, 1.62, 4.2]; d.look = [0.6, 1.52, 3.4]; d.port = { cam: [-1.6, 1.64, 4.2], look: [0.6, 1.45, 3.4], fov: 50, aim: false }; } }
// (r57, the owner's 40.webp: Park's face at the bakery, the mouth hung open crooked at each word: her jaw's cap lower, no
// smile (a smile's raised cheeks narrowed her eyes), her lids no longer following her look down to the table (they shut her
// eyes at every line: face.js lids))
// (Goonstown C2: Lucy takes her calls standing in her talk idle: seated, her hands came up at her chest with no desk under them)
if (world.cast['Lucy Navarro']) world.cast['Lucy Navarro'].callPose = 'idle';
// (C3.2, the owner: Jake on calls with white earbuds in both ears, no phone in his hand: runner.js def.heroEarbuds)
(world as any).heroEarbuds = true;
// (C3.1.1, the owner: Mandi must GLOW in her white fur, a clean cool white even in a warm room: her coat's own cool light
// and a fur's sheen (wardrobe.js dyeCloth glow / sheen), its roughness as it is)
{ const Mm = world.cast[MANDI]; if (Mm && !a.includes('--coatfix')) Mm.cloth = [...(Mm.cloth || []).filter((x: any) => x.mat !== '^coat$'), { mat: '^coat$', glow: 0.16, sheen: 0.6, rough: false }]; }
if (world.cast.Park) world.cast.Park.face = { ...(world.cast.Park.face || {}), open: 0.3, smile: 0, lids: 0.06 };
// (C3.1.1, the owner's 18:30 close-up of Det. Doug: heavy-lidded, squinting, the mouth's corners drooping. His lids no
// longer follow his look down (the default 0.3 shut them half way at every glance at the floor), the corners lifted to a
// resting set (a small smile's corners, not a grin), the jaw's cap a little lower for his rounder lines)
// (C5, the owner 7 Dec: "Det. Doug ... eyes look too intense": his brows no longer held up (wake 0.15: a fixed stare), the lids
// following his look down a little (0.12, not shut half way as in C3.1); --c47-doug: as C4.7)
// (C5, the owner 7 Dec: "could work on who Det Doug calls neck area": Mercer unmasked in his puffer (M02's witness, in the
// office car) showed the puffer collar's ragged lower edge and the zip's gap at his throat: the neck band (wardrobe.js, in
// the puffer's colour) worn in every set he is in unmasked; --c47-mercer: as C4.7)
if (!a.includes('--c47-mercer')) for (const m of world.missions) for (const st of m.steps) for (const p of (st?.set?.people || [])) {
  if (p.who !== 'Mercer') continue; const wr = Array.isArray(p.wear) ? p.wear : [];
  if (!wr.some((x: string) => /^(balaclava|neck-band)/.test(x))) p.wear = [...wr, 'neck-band-slate']; // (his jacket is his body's own, no puffer piece: the band in its grey-blue, not black)
}
// (C5, the owner 7 Dec: "when facing Jake, Det. Doug should be posture of vertical": his sheet's walkCool, a strut bent
// forward at the hips, read as a stoop walking up to Jake (M02's recorder): the standard upright walk; --c47-doug: walkCool)
{ const D = world.cast[nameOf('doug')]; if (D && !a.includes('--c47-doug')) D.walk = 'walk'; }
{ const D = world.cast[nameOf('doug')]; if (D) D.face = { ...(D.face || {}), lids: a.includes('--c47-doug') ? 0.04 : 0.12, smile: a.includes('--c31-doug') ? 0.14 : 0.06, open: 0.42, wake: a.includes('--c31-doug') ? 0.35 : a.includes('--c47-doug') ? 0.15 : 0 }; } // (C3.2: doug-c32 carries its own lift, the knobs eased)
// (a call taken in Room 1412 (a vcall person whose line under the name is "Room 1412") is drawn from the room itself,
// rooms-hw.js 'office-room1412': the pack names an office look the gate knows, the study, for it)
for (const m of world.missions) for (const st of m.steps) if (st.type === 'vcall' && Array.isArray(st.people)) for (const p of st.people) if (/room 1412/i.test(p.sub || '')) p.office = 'room1412';
// (a sheet's glasses prop worn at run time, eyewear.js: the forge leaves it to the engine)
for (const p of pack.cast) {
  const g = (p.sheet?.props || p.props || []).find((x: any) => x && /glasses/.test(x.kind || ''));
  const c = world.cast[nameOf(p.id)];
  if (g && c && c.glb) c.eyewear = { color: /^#[0-9A-Fa-f]{6}$/.test(g.color || '') ? g.color : '#141414', style: g.kind === 'round-glasses' ? 'round' : 'rect' };
}
// (round 2, the owner: Jake's rims ROUND, not rectangular, their side arms seen; Ocampo's frame his own, suited to the
// Clift's front desk: thin gold wire, soft-rectangle lenses, nose pads (eyewear.js styles))
if (world.cast.Jake?.eyewear) world.cast.Jake.eyewear = { color: '#16110E', style: 'round', lens: 45 };
if (world.cast.Ocampo?.eyewear) world.cast.Ocampo.eyewear = { color: '#A8874F', style: 'metal' };
if (pack.clock) world.clock = { ...pack.clock };
// (the quality loop, phone: a cutscene fills a phone held upright, each shot re-aimed for the tall frame or given its own
// portrait lens (a shot's `port`), never the landscape band across 37% of the screen: runner.js portFill, cine.js portLens)
world.cine = { ...(world.cine || {}), portrait: 'fill' };
// (the opening's first shot names the Golden Gate in its caption but GameMog's SF has only the Bay Bridge's camera points:
// the engine's own Golden Gate points, runner.js namedCam, a slow push from over the city side toward the span in the fog)
// (the quality loop's 01: that lens looked north-west into the 8 a.m. sun through the marine deck: the top of the frame
// a white-out, the bridge grey in the middle at 15-20% contrast, the horizon at mid-frame and the far hills a grey step
// against the sky. Now from over the water north-east of the span, 430 m up, looking south-west with the sun behind
// the lens: the span broadside, both towers against the water, the horizon on the upper third, the bridge pushed in on.
// Through the sky-matched haze (the shot's `fog`): the far shore fades into the sky's own colour, no grey step. On a
// phone held upright, its own lens on the south tower (the tower a quarter of the screen's height). World metres:
// the towers at (-6679, -2807) and (-6797, -4082), sf-geodata.js, the deck about 75 m over the water; the 8 a.m. sun
// from the north-east (clock.js SUN.morning), so the lens stands north-east of the span and looks south-west)
// (round 2: the opening at the clock's 8 a.m., the hour its caption gives, not the 'dawn' preset: that was the city's
// twilight (a pink rim on the hills, the water near black: it read as dusk) and no clock, so no marine layer either)
if (world.opening && world.clock) world.opening.time = 'D1 08:00';
{ const sh = world.opening?.shots?.[0]; if (sh && /golden gate/i.test(JSON.stringify(sh.where || {}))) {
  // (round 2, the critics: a dashed seam across the horizon, no fog on a June 8 a.m., and no city in it. Now the Hawk
  // Hill view: from over the Marin headlands north-west of the north tower, looking south-east down the span to the
  // city, the sun up on the left behind the lens's edge. The marine layer's top at the roadway (the shot's fogTop:
  // the deck in it, the towers rising out), the bay's far water and the far shore going into it; downtown's towers
  // (the Transamerica at (-63, -715), 263 m) above it behind the south tower. The phone's lens stands on the line from
  // downtown through the south tower, over the water outside the Gate, so the tall frame holds the tower with the city
  // just beyond it and the fog on the water below)
  Object.assign(sh, { cam: [-7700, 470, -5560], to: [-7520, 430, -5330], look: [-4300, -330, -1800], lookTo: [-4380, -310, -1760], fov: 50, band: false, fog: 'marine', fogTop: 70, fogK: 0.38,
    port: { cam: [-8000, 420, -3420], to: [-7820, 390, -3350], look: [-2350, -640, -1400], lookTo: [-2350, -610, -1400], fov: 52, open: 1, third: 0 } });
  // (round 3, the critics' 01: a milky white-out (pale grey to off-white, no sun, the city a 3% strip under 30% blank fog
  // sky, the headlands one beige putty with lollipop trees). The haze over the deck a third as thick (hazeK), the deck's
  // top a hard 30 m edge (fogSoft) with the water dark below it, half an EV down with a firmer curve (grade), the far
  // trees left out (noTrees: on the hills they were green lollipops). The headlands' dry grass and chaparral: region.js)
  // (and recomposed from a little further up and back over Hawk Hill: the north tower on the right third, the span leading
  // the eye to downtown on the left, the skyline raised to the upper third. The deck off the ocean and in through the Gate
  // up to the bridge's piers (fogEdge, the towers' feet solid), the bay dark beyond it. Phone: the same lens turned onto the tower and the city)
  Object.assign(sh, { cam: [-7900, 520, -5500], to: [-7780, 500, -5390], look: [-4927, -174, -2916], lookTo: [-4810, -190, -2810], fov: 36,
    hazeK: 0.35, fogSoft: 30, fogEdge: -7250, grade: { exposure: 0.64, contrast: 1.2, saturation: 1.1 }, noTrees: true,
    port: { cam: [-7900, 520, -5500], to: [-7780, 500, -5390], look: [-4900, -400, -2800], lookTo: [-4790, -410, -2700], fov: 60, open: 1, third: 0 } }); } }
// (round 3, 01b: Det. Doug's card at the noodle counter was his crown, head down over the bowl, the counter's globe lamp
// sitting on his head. His look on Hoang (he lifts his head to answer him), and a three-quarter medium close-up from
// his right, level with his eyes and long: his face and open eyes, looking off the lens to Hoang, the lamp out over the
// top of the frame)
{ const D = nameOf('doug'), op = world.opening, cs = op?.sets?.coffee;
  const dp = cs?.people?.find((p: any) => p.who === D); if (dp) dp.look = 'Hoang';
  const sh = op?.shots?.find((x: any) => x.set === 'coffee' && x.card?.who === D);
  if (sh) Object.assign(sh, { cam: { rel: D, right: 0.55, up: -0.02, fwd: 1.45 }, look: { rel: D, up: -0.06 }, fov: 30 }); }
// (C3.2, the owner: the opening's cook "ends at the hips, floating behind the counter". Hoang's shot at the counter framed
// from the counter's top up, a three-quarter medium from across it: his chest, hands and face, never his waist over the
// work top's far edge, on both frames)
{ const op = world.opening, sh = op?.shots?.find((x: any) => x.set === 'coffee' && /Hoang/.test(JSON.stringify(x.sub || x.say || '')));
  if (sh) { for (const k of ['cam', 'look', 'fov', 'port', 'on', 'at']) delete sh[k];
    Object.assign(sh, { cam: { rel: 'Hoang', fwd: 2.1, right: -0.6, up: -0.04 }, look: { rel: 'Hoang', up: -0.1 }, fov: 26, port: { cam: { rel: 'Hoang', fwd: 2.1, right: -0.5, up: -0.04 }, look: { rel: 'Hoang', up: -0.14 }, fov: 36, open: 1, aim: false } }); } }
// (C4.1, the owner's first look of the game: Doug met on Hyde Street (the coffee set cut) read night-dark at 8:05 AM. His
// two shots in the morning's own light: the street up about an EV and a half, his face keyed soft and warm from the low sun)
{ const D = nameOf('doug'), op = world.opening;
  for (const sh of op?.shots || []) if (!sh.set && (sh.look?.rel === D || sh.card?.who === D)) Object.assign(sh, { grade: { exposure: 2.4, contrast: 0.95, saturation: 1.05 }, warm: true, keyK: 1.5, keyUp: 0.3, keyDist: 2.2, noTrees: true }); }
// (hwfix2, the owner's 37/38.webp, "Det Doug in awkward position": at the lobby bar his 'leanBar' clip, stood on a
// stool's mark, bent him 40-60 degrees over the stool, half sitting, his face in Jake's chest. Wherever a set stands
// someone on a bar stool's mark leaning, he sits on the stool: hips on its seat (0.75 m), his back upright)
{ const fix = (p: any) => { if (p && p.pose === 'leanBar') { p.pose = 'sit'; p.seat = 0.75; } };
  const walk = (o: any) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.who && o.pose) fix(o); for (const v of Object.values(o)) walk(v); } };
  for (const m of world.missions) walk(m.steps); }

for (const m of world.missions) m.steps.forEach((s: any, i: number) => { if (!s.id) s.id = `s${i}-${s.type}`; });
// (hwfix2, 1 Dec, the owner's Mission 01 play: "delete the look around the hotel room" (the story cut it: the time step
// goes straight to Dana's call) and "I can't see Dana on the video call". Her call is now a video call: Dana at home in
// her kitchen on her webcam, on Jake's phone (vcall.js feed, the fold's inner screen), her words as written. With no
// look round before it, the call builds Room 1412 itself (runner.js STEPS.call `room`): Jake by the bed, a breath of the
// room, then the lens in to him holding his phone up in front of him (lens 'hero'); the room held through the call)
{ const m1 = world.missions.find((m: any) => m.id === 'M01');
  const dc = m1?.steps.find((s: any) => s.type === 'call' && s.who === nameOf('dana'));
  if (dc) {
    dc.video = { office: 'kitchen', light: 'day' };
    dc.room = { lens: 'hero',
      set: { room: 'room-1412', time: '16:52', day: 1, people: [{ who: 'Jake', at: [0.15, 0.35], face: 20, pose: 'idle' }] },
      shots: [
        // (2 Dec, the owner's approved plant, no words: a wordless second on the console, the red drive in its back port
        // (rooms-hw.js room1412Bought: the console at -0.79, 0.752, -0.04 turned round, the drive 0.155 m behind it))
        ...(a.includes('--no-usb-insert') ? [] : [{ cam: [-0.36, 1.02, 0.62], look: [-0.8, 0.84, 0.1], fov: 34, dur: 1.2, port: { cam: [-0.4, 1.0, 0.58], look: [-0.8, 0.84, 0.1], fov: 46, aim: false } }]),
        { cam: [0.1, 1.66, 2.4], look: [1.15, 0.95, -1.35], fov: 66, dur: 1.6, port: { cam: [0.1, 1.66, 2.4], look: [0.5, 0.98, -1.35], fov: 70, aim: false } }] };
  } }
// (hwfix3, 2 Dec, the owner: "especially with the cell phone or facetime calls, i don't see any faces or talking when they
// happen across entire game". Every call in the campaign from someone with a body (missions and the nights' rituals) is
// now a video call by default as Dana's Mission 01 call is (runner.js callFace, world.calls.faces): the caller on their
// own webcam in their own place, live, talking with their line's voice (the fold's inner screen on foot, the car's screen
// at the wheel, over the room when it is taken in a set). Their place by who they are: Dana at home in the kitchen, Det.
// Doug in his car, Park at a desk, Mercer in his car, anyone else at home; the light by the clock's hour as it rings.
// Left as they are: the hotel's room phone (a landline: N6's Doug, its bell and the desk's handset) and the voicemails.
// --no-video-calls: the calls as they were)
if (!a.includes('--no-video-calls')) world.calls = { ...(world.calls || {}), faces: { [nameOf('dana')]: 'kitchen', [nameOf('doug')]: 'car', [nameOf('park')]: 'study', [nameOf('mercer')]: 'car', '*': 'house' } };
// (1 Dec, the owner's Act I play (owner-notes/dec1-play1/9.webp): "the last one i got stuck, couldn't get in car to go to
// next stop". Mission 02 ends on Det. Doug's "Ten minutes at the station, then I'll run you back to your hotel" and the
// statement at the station; Night One opens with Doug dropping Jake at Geary St at Taylor St. Between them the game left
// Jake on foot on Guerrero St, 2.5 km off, with no car to take: Jake does not drive his own car. Now the story's own ride:
// Night One starts at the station's lot (its card covers the cut, no free-roam leg: between.ride false) and its first
// play is Doug's run to the hotel, the player at the wheel as Doug on the Interceptor's engine (a ridealong, as Mission
// 02's patrol), his car left at the kerb for the drop-off scene. No words added: the objective is the drive's own)
{ const n1 = world.missions.find((m: any) => m.id === 'N1');
  if (n1 && world.places?.station && !n1.steps.some((s: any) => s.id === 'home-ride')) {
    n1.start = { '@': 'station', mode: 'walk' };
    n1.between = { ...(n1.between || {}), ride: false };
    const i = n1.steps.findIndex((s: any) => s.type === 'countdown');
    n1.steps.splice(i + 1, 0, { type: 'ridealong', id: 'home-ride', driver: nameOf('doug'), car: 'doug-car', route: [{ ...CLIFT_KERB }],
      objective: '**Drive** Jake back to his hotel', driveOff: false, checkpoint: true });
  } }
// (hwsr cinema-s3: its added steps (above S3_CINEMA's block) once every step has its id, so the story's ids stay put)
s3Steps(world);
// (S4_CINEMA, S4-C7: N4's fragments, after "Let's get you horizontal": four wordless inserts in Room 1412 at night, the lamp
// on: Jake on the bed with Doug's hand holding Jake's phone up to his face; Doug's thumb on its screen; a glass of water
// set on the nightstand; the door closing softly from inside. Structure only, no words)
for (const m of world.missions) if (m.id === 'N4') { const i = m.steps.findIndex((st: any) => st.id === 'hall4');
  if (i >= 0 && !m.steps.some((st: any) => st.id === 'fragments')) m.steps.splice(i + 1, 0, { type: 'cutscene', id: 'fragments',
    set: { room: 'room-1412', light: 'night', time: '01:10', day: 5, night: 4, mussed: true, water: false, people: [
      { who: 'Jake', at: [1.94, 0.58], y: 0.62, face: 180, pose: 'lie' },
      { who: DOUG, at: [2.2, -0.45], face: 0, pose: 'idle', look: 'Jake', hold: { R: 'phone' } }] },
    shots: [
      { cam: [0.2, 1.55, 1.7], look: [1.7, 0.75, 0.3], fov: 42, dur: 1.4, port: { cam: [0.2, 1.6, 1.9], look: [1.5, 0.85, 0.3], fov: 58, aim: false } },
      { cam: [0.55, 1.45, 0.75], look: [1.3, 1.05, 0.3], fov: 26, dur: 1.2, port: { cam: [0.55, 1.45, 0.75], look: [1.3, 1.05, 0.3], fov: 40, aim: false } },
      { act: [{ who: DOUG, hold: { R: null } }], cam: [2.0, 1.05, 0.35], look: [2.8, 0.65, -0.88], fov: 32, dur: 1.2, set: { water: true }, port: { cam: [2.0, 1.1, 0.4], look: [2.8, 0.65, -0.88], fov: 46, aim: false } },
      { act: [{ who: DOUG, walk: { to: [-0.17, 4.6], secs: 1.4 } }], cam: [0.7, 1.5, 2.6], look: [-0.17, 1.2, 5.0], fov: 46, dur: 1.6, port: { cam: [0.7, 1.5, 2.6], look: [-0.17, 1.2, 5.0], fov: 60, aim: false } }] }); }
// (S4_CINEMA, S4-C13: M10's 22:00 cut hides the move from the market to the Clift: Jake put at the kerb under the
// canopy behind the time card, before Mercer's call rings; the bridge drive's Waymo comes to that kerb. Structure only)
for (const m of world.missions) if (m.id === 'M10') { const i = m.steps.findIndex((st: any) => st.id === 's8-time');
  if (i >= 0 && !m.steps.some((st: any) => st.id === 's8-place')) m.steps.splice(i + 1, 0, { type: 'place', id: 's8-place', at: { ...CLIFT_KERB, mode: 'walk' } }); }
// (hwsr cinema s6: S6_CINEMA's flags on steps that get their ids only here (s25/s27-search's stay, N7's actEnd on black))
for (const m of world.missions) for (const st of m.steps) { const f = S6_CINEMA[`${m.id}/${st.id}`]; if (f && !f.reshoot && !f.set && !f.people && !f.kerb) Object.assign(st, f); }
// (not on the ride's sheet: the vehicle builder refuses a field it does not know; towCar reads carModels)
world.carModels = Object.fromEntries(Object.entries(CAR_OF).map(([k, v]) => [k, `hotel/${v}`]));
// (C5.2, the owner 7 Dec: the District Station lot still showed "the old boxy white PATROL car"; every cutscene or parked
// police car is the marked interceptor (the purchased model, hotel-cars.js doug-interceptor): the station lot's cruiser, the
// chases' police, Ruiz's car and every `hotel/patrol-cruiser` a scene parks. --c51-police: as C5.1)
if (!a.includes('--c51-police')) { (world as any).policeCar = 'hotel/doug-interceptor'; const swap = (o: any): any => { if (Array.isArray(o)) return o.forEach(swap); if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (o[k] === 'hotel/patrol-cruiser') { o[k] = 'hotel/doug-interceptor'; if (k === 'car') o.police = true; } else swap(o[k]); } }; swap(world.missions); swap((world as any).opening); }
// (Goonstown C3: M10's fog chase in Mercer's own car, the engine's story model by its id)
world.carModels['mercer-sedan'] = 'hotel/mercer-sedan';

// (C3.4, the owner's dead air: the kerb outside the clinic on Post St, Mandi and Jake before he goes in and Jake when he comes
// out (the screenplay's M09.clinicwalk). Put in here with ids of their own, so M09's other step ids stay as they were (the
// beats, the sets and the fixes below find them by id); --c33-clinic: as C3.3)
if (!a.includes('--c33-clinic')) { const m9 = world.missions.find((m: any) => m.id === 'M09'), i = m9 ? m9.steps.findIndex((x: any) => x.id === 'clinic') : -1;
  if (m9 && i >= 0 && m9.steps[i + 1]?.type === 'search' && !m9.steps.some((x: any) => x.id === 'c34-clinic-1')) {
    const say = (n: number, who: string, text: string, how: string | null, _p: number | null) => ({ type: 'say', who, text, ...(how ? { how } : {}), wait: true, id: `c34-clinic-${n}` });
    m9.steps.splice(i + 2, 0, say(4, 'Jake', 'She wrote the time on the label. Nine fifty-one. Big careful numbers.', null, null));
    m9.steps.splice(i + 1, 0, say(1, 'Jenna', "Two minutes. I'm counting.", 'deadpan', 0.62), say(2, 'Jake', 'Count slow. Everybody in there has seen the news.', null, 0.6), say(3, 'Jenna', 'Then smile. Wanted men never smile.', 'deadpan', 0.44));
  } }

// (the voices: Mandi's --voice <dir> shape, HotelWeek/voice/clips: each spoken line's clip by the runtime's own name
// (voice-design.js clipBase: <line hash>-<voice key>) with its length from that folder's manifest.json, as world.voice
// { model, dir, cast, lines, clips } for cast.js registerVoices. The gate's plan lists the lines it voices; the ride
// talk (robotaxi, ridealong), the ritual's beats and the explore items it does not voice yet are walked here as the voice
// crew rendered them (HotelWeek/voice/dump.mts), under the name the gate will give them, so the converter voices them
// without touching gate.ts. A call's far end is marked fx 'phone' (banded once, live, voices.js: never baked in). The
// clips are served from a link (<out>/voice -> the clips folder): never copied into the repo; fetched as each line comes)
if (!a.includes('--no-voice')) {
  const VOICE = path.resolve(opt('voice', path.join(GM, '..', 'HotelWeek', 'voice', 'clips')));
  const man = existsSync(path.join(VOICE, 'manifest.json')) ? JSON.parse(readFileSync(path.join(VOICE, 'manifest.json'), 'utf8')).clips as Record<string, { secs: number }> : null;
  if (!man) console.error(`no ${path.join(VOICE, 'manifest.json')}: the world is subtitles only`);
  else {
    const { voicePlanOf, voiceBlockOf } = await import(path.join(GM, 'storykit/pack/runner.ts'));
    const { clipBase } = await import(path.join(GM, 'storykit/voices/voice-design.js'));
    // (GameMog scripts/storykit-showcase.ts phoneLines, as it is: importing that script reads its fonts from GameMog's own
    // folder. A call's lines, its extras, wrap and hold not the hero's, and voicemails: by the gate's line ids)
    const phoneLines = (p: any): Set<string> => {
      const out = new Set<string>(), hero = p.hero;
      const walk = (steps: any[], lineAt: string, side: boolean): void => steps.forEach((s, i) => {
        const lid = `${lineAt}.${side ? 'd' : 's'}${i}`;
        const add = (id: string, who?: string) => { if (who && who !== hero) out.add(id); };
        if (s.type === 'call') {
          (s.lines || []).forEach((l: any, j: number) => add(`${lid}.l${j}`, l.who));
          (s.extra || []).forEach((b: any[], k: number) => b.forEach((l: any, j: number) => add(`${lid}.e${k}.l${j}`, l.who)));
          (s.wrap || []).forEach((l: any, j: number) => add(`${lid}.w.l${j}`, l.who));
          for (const k of ['pause', 'resume']) (s.hold?.[k] || []).forEach((l: any, j: number) => add(`${lid}.h${k[0]}.l${j}`, l.who));
          if (s.voicemail) out.add(`${lid}.vm`);
          if (s.choice?.who) s.choice.options.forEach((o: any, j: number) => { if (o.reply) add(`${lid}.ch.o${j}`, s.choice.who); });
          if (s.choice?.silenceReply) add(`${lid}.ch.sr`, s.choice.who);
        }
        if (s.type === 'voicemail' || s.type === 'voicenote') out.add(lid);
        if (s.during) walk(s.during, lid, true);
        if (s.do) walk(s.do, lid.replace(/\.d(\d+)$/, '.x$1'), true);
      });
      for (const a of p.acts) for (const m of a.missions) walk(m.steps, m.id, false);
      return out;
    };
    const plan = voicePlanOf(raw, '');
    const phone: Set<string> = phoneLines(raw);
    const blocks = new Map<string, any>(raw.cast.map((c: any) => [c.id, voiceBlockOf(c)]));
    const idOf = new Map<string, string>(); for (const [n, c] of Object.entries<any>(plan.cast)) { idOf.set(n, c.id); idOf.set(c.id, c.id); }
    const gateBy = new Map<string, any>(); for (const l of plan.lines as any[]) gateBy.set(`${idOf.get(l.who)}\u0000${l.text}`, l);
    // (every line in story order: the opening, then each mission's steps; a line the gate lists keeps its id and clip)
    const lines: any[] = [], seen = new Set<string>();
    const add = (l: any) => { const k = `${l.who}\u0000${l.text}`; if (seen.has(k)) return; seen.add(k); lines.push(l); };
    const walk = (v: any, at: string, mid: string): void => {
      if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${at}[${i}]`, mid)); return; }
      if (!v || typeof v !== 'object') return;
      const t = typeof v.text === 'string' ? v.text : typeof v.line === 'string' ? v.line : null;
      const w0 = typeof v.who === 'string' ? v.who : typeof v.say === 'string' ? v.say : null, who = w0 === 'player' ? raw.hero : w0;
      if (t && who && blocks.has(who)) {
        const g = gateBy.get(`${who}\u0000${t}`);
        add({ id: g ? g.id : `${mid}.${at}`, who: nameOf(who), text: t, clip: g ? g.clip : clipBase(t, blocks.get(who), v.how), ...(g && phone.has(g.id) ? { fx: 'phone' } : {}) });
      }
      for (const [k, x] of Object.entries(v)) if (x && typeof x === 'object') walk(x, `${at}.${k}`, mid);
    };
    if (raw.opening) walk(raw.opening, 'opening', 'OPEN');
    for (const m of raw.acts.flatMap((x: any) => x.missions)) walk(m.steps, 's', m.id);
    // (a line the walk does not reach, a voicemail's: the gate's own)
    for (const l of plan.lines as any[]) if (!seen.has(`${l.who}\u0000${l.text}`)) { seen.add(`${l.who}\u0000${l.text}`); lines.push({ id: l.id, who: l.who, text: l.text, clip: l.clip, ...(phone.has(l.id) ? { fx: 'phone' } : {}) }); }
    // (C3.4: the clinic kerb's said steps, put in by this tool (above), voiced as the walk would have them)
    for (const m of world.missions) for (const x of m.steps) if (x.type === 'say' && /^c34-/.test(x.id || '') && !seen.has(`${x.who}\u0000${x.text}`)) { const id = raw.cast.find((c: any) => (c.sheet?.name || c.name) === x.who)?.id || String(x.who).toLowerCase(); /* (C3.4: a name is not its id: Jenna is 'mandi') */ seen.add(`${x.who}\u0000${x.text}`); lines.push({ id: `${m.id}.${x.id}`, who: x.who, text: x.text, clip: clipBase(x.text, blocks.get(id), x.how) }); }
    // (C3.2: --clips-out <file>: every spoken line's id, speaker, words and clip name, for a voice overlay's new lines)
    if (opt('clips-out', '')) writeFileSync(opt('clips-out', ''), JSON.stringify(lines, null, 0));
    const clips: Record<string, { secs: number }> = {};
    const missing: any[] = [];
    for (const l of lines) { const c = man[l.clip]; if (c && c.secs > 0 && existsSync(path.join(VOICE, `${l.clip}.ogg`))) clips[l.clip] = { secs: c.secs, ...((c as any).acoustic ? { acoustic: (c as any).acoustic } : {}) }; else missing.push(l); }
    // (served beside the world as voice/<clip>.ogg: a link to the clips, never a copy)
    const dst = path.join(OUT, 'voice');
    try { if (lstatSync(dst)) unlinkSync(dst); } catch {}
    symlinkSync(VOICE, dst);
    world.voice = { model: plan.model, dir: 'voice/', cast: plan.cast, lines: lines.filter((l) => clips[l.clip]), clips };
    // (Goonstown C3, the owner's cadence B: a clip's measured pause (the voice folder's manifest, ElevenLabs Text to
    // Dialogue's own timing) on its line where the script wrote none; the rest by the world's cadence, turns.js gapAfter)
    { const pauseOf = new Map<string, number>(); for (const l of lines) { const p = (man as any)[l.clip]?.pause; if (Number.isFinite(p)) pauseOf.set(`${l.who}\u0000${l.text}`, p); }
      let n = 0; const put = (v: any): void => { if (Array.isArray(v)) { v.forEach(put); return; } if (!v || typeof v !== 'object') return;
        if (typeof v.text === 'string' && typeof v.who === 'string' && v.pause != null && v.beat == null) v.beat = true; // (C3.1: a pause the script wrote is a story beat, kept whole by the pace)
        if (typeof v.text === 'string' && typeof v.who === 'string' && v.pause == null && v.beat == null) { const p = pauseOf.get(`${v.who}\u0000${v.text}`); if (p != null) { v.pause = p; n++; } }
        for (const x of Object.values(v)) if (x && typeof x === 'object') put(x); };
      put(world.missions); if (world.opening) put(world.opening);
      if (opt('cadence', 'B') === 'B') (world as any).voice.cadence = { quick: 0.15, normal: 0.30, jitter: 0.06 };
      // (C3.1, the owner: "no empty breaks ... HIGH-OCTANE": the pace rules, turns.js PACE and runner.js PACE_HOLD / PACE_FADE)
      if (!a.includes('--no-pace')) (world as any).voice.pace = true;
      // (C3, the owner's rule: a voice folder recorded dry (its manifest's context: true) is placed live, where each line is heard)
      try { if (JSON.parse(readFileSync(path.join(VOICE, 'manifest.json'), 'utf8')).context === true) (world as any).voice.context = true; } catch {}
      console.error(JSON.stringify({ cadence: { measuredPauses: n } })); }
    const slice = lines.filter((l) => /^(OPEN|M01|M02|N1)\b/.test(l.id));
    console.error(JSON.stringify({ voice: { lines: lines.length, clips: Object.keys(clips).length, missing: missing.map((l) => `${l.id} ${l.who}: ${l.text.slice(0, 40)}`), phone: lines.filter((l) => l.fx).length,
      slice: { lines: slice.length, voiced: slice.filter((l) => clips[l.clip]).length, missing: slice.filter((l) => !clips[l.clip]).map((l) => `${l.id} ${l.who}: ${l.text.slice(0, 40)}`) } } }));
  }
}

// (round 3, display only: the masked robbers' lines labelled MASKED MAN, in the masked man's colour, until the story names
// them (index.js labelAs): Kessler until M11's unmask, Mercer until M07 introduces him. The words and voice unchanged)
world.labelAs = LABEL_AS.filter((r) => world.cast[r.who] && world.cast[r.as]);
// (round 3: a writer's note left on a pass card or in a mission's stakes after the staging: flagged here, for the owner)
const notes = { hidden: [] as string[], shown: [] as string[] };
for (const m of pack.acts.flatMap((x: any) => x.missions)) {
  const wm = world.missions.find((x: any) => x.id === m.id);
  if (authorNote(m.passLine)) (wm && !wm.passLine ? notes.hidden : notes.shown).push(`${m.id} passLine: ${m.passLine}`);
  if (authorNote(m.stakes)) notes.shown.push(`${m.id} stakes: ${m.stakes}`);
}
if (notes.shown.length) console.error(JSON.stringify({ authorNotesShown: notes.shown }));
// (the title's key art, HotelWeek/title (STATUS-gate.md): set as GameMog's thumbnails are (the owner, 30 Nov 21:05), a
// bright street shot made in the engine, one still per screen shape (keyart-land 16:9, -fold 5:6 for the Fold open, -port
// 9:16 upright) and its thumbnails (thumb-wide, thumb-square). It shows Jake, so it is private like his bodies: the folder
// served beside the world as title/ by a link, never copied, never committed. The lockup is the engine's own (index.html
// html.wg-tl) in the pack's own words (title, kicker, tagline); the accent and the still's live touches (fx.json: its
// lamps, the light bar, cars down the street, per shape) come with the art; --no-title leaves it out
const TITLE = path.resolve(opt('title', path.join(GM, '..', 'HotelWeek', 'title')));
if (!a.includes('--no-title') && ['land', 'port', 'fold'].every((k) => existsSync(path.join(TITLE, `keyart-${k}.webp`)))) {
  const dst = path.join(OUT, 'title');
  try { if (lstatSync(dst)) unlinkSync(dst); } catch {}
  symlinkSync(TITLE, dst);
  world.titleArt = { land: 'title/keyart-land.webp', port: 'title/keyart-port.webp', fold: 'title/keyart-fold.webp' };
  try { const fx = JSON.parse(readFileSync(path.join(TITLE, 'fx.json'), 'utf8')); if (fx.accent) world.titleArt.accent = fx.accent; if (fx.look) world.titleArt.look = fx.look; if (fx.kick) world.titleArt.kick = fx.kick; if (fx.fx) world.titleArt.fx = fx.fx; } catch {}
  // (its title song, as Mog City's: the owner's Last Song, streamed from the game's own media/mog-music on the first tap
  // (index.html mcTitleMusic); named, never copied (media/mog-music/NOTICE.md))
  world.titleMusic = { song: 'last-song' };
  // (and each shape's stand-in, ph-<shape>.webp: 40 px wide, a few hundred bytes, painted under the still from the first
  // frame (index.html --wg-art-ph). Carried in the world, so nothing of the art is in the engine's own files)
  const ph: Record<string, string> = {};
  for (const k of ['land', 'port', 'fold']) { const f = path.join(TITLE, `ph-${k}.webp`); if (existsSync(f)) { const b = readFileSync(f); if (b.length < 420) ph[k] = `data:image/webp;base64,${b.toString('base64')}`; } }
  if (Object.keys(ph).length) world.titleArt.ph = ph;
}

// (r59, the lead on M11's grab: Kessler's knit cap "a pale translucent shower cap" under the grade's raised key and rim.
// Every masked body's cap (masked-a/b/...: the robbery crew's) dyed a dark charcoal wool, unless the cast dyes it already)
for (const c of Object.values<any>(world.cast)) if (/\/masked-/.test(String(c?.glb || '')) && !(c.cloth || []).some((x: any) => /cap/.test(String(x.mat)))) (c.cloth ||= []).push({ mat: '^cap$', color: '#26282C', fabric: 'wool', rough: 0.95 });

// (C3.1: tools/storyrun/hw-holds.json, every other body's collarbone hold by its file (the cast's t2 faces, the extras),
// over the standard holds: the owner's "shoulders need work". --no-c31-holds: as C3)
if (!a.includes('--no-c31-holds')) { const hf = path.join(path.dirname(new URL(import.meta.url).pathname), 'hw-holds.json');
  const H: Record<string, any> = existsSync(hf) ? JSON.parse(readFileSync(hf, 'utf8')) : {};
  for (const c of Object.values(world.cast) as any[]) { const f = c && c.glb ? path.basename(String(c.glb), '.glb') : null;
    // (C4.3: a fixed t2 body (-t2c .. -t2f) keeps its t2 body's hold: che-t2f the Chief's, price-t2c Price's)
    const g = f && !H[f] ? f.replace(/(-t[23])[b-z]$/, '$1') : f;
    if (g && Array.isArray(H[g]) && H[g].length === 2) c.shoulders = H[g]; } }
// (C3.2, the owner's standing rule: the coat never covers Mandi's face. Her head carried a little up out of the fur's tall
// collar everywhere (cast.js chinUp), her mouth clear on every line; the plays check it (hw-slice mouthCheck))
if (world.cast.Jenna && !a.includes('--no-chin')) world.cast.Jenna.chin = 0.22;
// (C3.2 plays: her hair flagged as strand cards (hairCards) cost a 5.5 s shader stall on her first scene and 11-16 s silences in
// M06: not flagged; the under-layer is what fixed the crown)
// (C3.2, the owner on Dana: "her hair reads as a ragged helmet or hood from behind; the eyes look glowing or white". Her
// groom's crown is one smooth cap under the strands, glossy (rough 0.75, its own specular): from behind, under a key, a lit
// shell. The hair a matte, a shade darker (the cap sinks into the strands); the eyes' whites a shade down and their gloss off
// (rough 0.2: a hot glint on the whole eye in the grade's key). --no-c32-dana: as C3.1)
if (!a.includes('--no-c32-dana') && world.cast.Dana) (world.cast.Dana.hairUnder = '#3A2A20', (world.cast.Dana.cloth ||= [])).push(
  { mat: '^hair$', color: '#86766C', rough: 0.9 },
  { mat: '^eyes$', color: '#B4ACA4', rough: 0.55 },
  // (the lead: her face read muddy after: a faint warm light of its own on her skin, a touch of key)
  { mat: '^skin$', glow: 0.07, glowColor: '#FFDCC8', rough: false });
// (C3.2, the owner: "cut the dead air everywhere or make it very brief". In the paced world a fight you only have to
// survive lasts at most 15 s (M08's Mercer 25, M11's rain 30), and a favour you hold at most 6 s (M03's envelope, 10);
// the long drives are cut by the engine (hw-drive.js QUIET_CUT). --no-pace: as written)
// (C3.2, the owner's six framing beats (C3's act2 stills): each shot's lens written per shot (the draw-time body guard,
// lensguard.js bodyRoom, stays opt-in): a single from in front of the one talking, off the line to whoever faces them, the
// head and shoulders whole in the frame; the phone's tall frame the same lens a little wider
{ const step = (mid: string, sid: string) => world.missions.find((m: any) => m.id === mid)?.steps.find((x: any) => x.id === sid);
  const single = (who: string, o: { fwd?: number, right?: number, up?: number, fov?: number, look?: number } = {}) => {
    const cam = { rel: who, fwd: o.fwd ?? 1.5, right: o.right ?? 0.7, up: o.up ?? 0.02 }, look = { rel: who, up: o.look ?? -0.1 };
    return { cam, look, fov: o.fov ?? 34, port: { cam, look: { ...look, up: (o.look ?? -0.1) - 0.04 }, fov: (o.fov ?? 34) + 12, open: 1, aim: false } }; };
  const put = (mid: string, sid: string, i: number, lens: any) => { const sh = step(mid, sid)?.shots?.[i]; if (sh) { for (const k of ['cam', 'look', 'fov', 'port', 'on', 'at', 'to', 'lookTo']) delete sh[k]; Object.assign(sh, lens); } };
  // M11 rain1: Jay's "supposed to come out in plastic" was the back of Jake's head (the lens behind him): Jay from in front, on
  // the side away from Kessler; Kessler's line the same way
  put('M11', 'rain1', 1, single('Boyd', { fwd: 1.3, right: 0.7 }));
  put('M11', 'rain1', 2, single('Kessler', { fwd: 1.3, right: -0.7 }));
  // (the empty grey frame itself: bisected in the engine, it is Park spawned at the water's edge (s51-npc): with her in the
  // scene no frame is drawn at all, whatever the lens or what else is hidden (the edge, before her, draws). She has no line
  // and is in none of these singles: she is left out of the beat, the tablet's act with her)
  if (a.includes('--no-park-knees')) { const m13 = world.missions.find((m: any) => m.id === 'M13'); if (m13) { const i = m13.steps.findIndex((x: any) => x.id === 's51-npc' && x.who === 'Park'); if (i >= 0) m13.steps.splice(i, 1);
    const k0 = step('M13', 'knees')?.shots?.[0]; if (k0 && Array.isArray(k0.act)) { k0.act = k0.act.filter((x: any) => x.who !== 'Park'); if (!k0.act.length) delete k0.act; } } }
  // M13 knees: an empty grey frame (the lens out over the water, under its surface): Doug on his knees from his side and
  // above, Jake over Doug's shoulder from behind him, both lenses on the quay
  // (C3.2 review: with Park's head drawn again (C3.1.1) C3.1.2's own knees lenses frame Doug with the police behind him; the
  // re-lens below read darker and emptier, so it is off: --c32-knees puts it back)
  if (a.includes('--c32-knees')) { const kn = step('M13', 'knees'); if (kn) kn.shots.forEach((s: any, i: number) => { const doug = /Det\. Doug/.test(JSON.stringify(s.sub || s.say || '')); put('M13', 'knees', i, doug ? single('Det. Doug', { fwd: 0.55, right: 1.45, up: 0.75, look: -0.1, fov: 38 }) : { cam: { rel: 'Det. Doug', fwd: -0.7, right: 0.55, up: 0.12 }, look: { rel: 'player', up: -0.08 }, fov: 34, port: { cam: { rel: 'Det. Doug', fwd: -0.7, right: 0.55, up: 0.12 }, look: { rel: 'player', up: -0.12 }, fov: 46, open: 1, aim: false } }); }); }
  // M13 edge: Jake behind the lens and heads off the edge: the same singles, both standing
  const ed = step('M13', 'edge'); if (ed) ed.shots.forEach((s: any, i: number) => { if (!i) return; const doug = /Det\. Doug/.test(JSON.stringify(s.sub || s.say || '')); put('M13', 'edge', i, doug ? single('Det. Doug', { fwd: 1.6, right: -0.8 }) : single('player', { fwd: 1.6, right: 0.8 })); });
  // M13 door2: Jake at the side door, his head cut by the top edge (the lens a foot from his chin): a single further out
  for (const i of [0, 1, 2]) put('M13', 'door2', i, single('player', { fwd: 1.6, right: -0.9, fov: 36 }));
  // M13 dock2: "I got him" and Ruiz's "Sir!" were two backs through the fence: Victor and Ruiz from in front, inside it
  for (const i of [1, 4]) put('M13', 'dock2', i, single('Victor', { fwd: 1.2, right: -0.75, look: -0.15, fov: 42 }));
  // M06 door (D3 20:06, the owner: "Jake in a black void with one blue light"): the reverse on Jake was a lens inside the
  // doorway, against the porch lamp's halo, the house's dark hall behind him (no set missing: every set drew). Jake from in
  // front, out on the porch, the street and its lit houses behind him
  // (Jake's reverse anchored on the house's own marks, not on him: he turns to Mandi at the kerb, and a lens set off his facing
  // landed in the porch's posts) on the top step, clear of the lamps, the street behind him
  { const L = { cam: { front: 'threshold', out: 1.0, along: -0.55, up: 0.95 }, look: { front: 'stairFoot', out: 1.05, along: -0.35, up: 1.5 }, fov: 36 };
    put('M06', 'door', 2, { ...L, port: { ...L, fov: 50, open: 1, aim: false } }); }
  // (the lead: MANDI's "He has a getaway driver, ma'am" was on Jake: she speaks "(from the car)", and neither she nor the car
  // was at the house. She is staged at the kerb by the white car for the scene (the front stands a mission's people by the
  // kerb: runner.js stageFront), the car parked behind Jake, and her line on her)
  { const m6 = world.missions.find((m: any) => m.id === 'M06'); const k = m6 ? m6.steps.findIndex((x: any) => x.id === 'door') : -1;
    if (k > 0) { m6.steps.splice(k, 0, { type: 'npc', who: 'Jenna', at: { rel: 'player', right: -2.2, fwd: -3.0 }, id: 'c32-mandi-door' });
      const dd = m6.steps[k + 1]; dd.cars = [{ car: 'hotel/mc-roadster', name: 'lucy car', color: '#F2F2EE', right: -2.6, fwd: -4.4, yaw: 90 }];
      m6.steps.splice(k + 2, 0, { type: 'npc', who: 'Jenna', remove: 'mandi', id: 'c32-mandi-door-off' }); }
    put('M06', 'door', 4, single('Jenna', { fwd: 2.4, right: 0.6, up: 0.55, look: -0.15, fov: 36 })); }
  // M05 (D3 08:02-08:06, the coordinator for the owner: Mandi "full body, glowing white, face clear"): her lines in the lobby
  // and on the kerb were a head-and-shoulders lens 1.4 m off her that her own fur collar and raised hand filled (the face
  // under the coat, the glow blown out at the kerb). Every Mandi line a full single from in front, a little to her right,
  // the lens at her chest looking at her middle: head to boots, the face over the collar
  { const mandiFull = single('Jenna', { fwd: 3.6, right: -0.6, up: 0.32, look: -0.3, fov: 38 }), mandiLobby = single('Jenna', { fwd: 3.0, right: 0.6, up: 0.8, look: -0.35, fov: 40 }); // (C3.4: at her eye level and a little to her side, not from above: from above her collar stood in front of her chin)
    for (const sid of ['fur', 'curb']) { const st = step('M05', sid); if (st) st.shots.forEach((sh: any, i: number) => { const who = (sh.sub || [])[0] || sh.say?.who; if (who !== 'Jenna') return; const cute = sid === 'curb' && /^Cute/.test(String((sh.sub || [])[1] || ''));
      if (cute) { put('M05', sid, i, { cam: { kerb: [-1.45, 0.05, 1.62] }, look: { kerb: [-2.4, 0.4, 1.47] }, fov: 30, port: { cam: { kerb: [-1.35, 0.0, 1.65] }, look: { kerb: [-2.4, 0.4, 1.42] }, fov: 46, open: 1, aim: false } }); return; }
      put('M05', sid, i, sid === 'fur' ? mandiLobby : mandiFull); }); }
    // (in the lobby her talking pose held the coat's collar up over her mouth: she stands in her own idle there, as at the kerb.
    // "Cute.": she turns to Duke as she says it (a lens set on her before the turn saw her back; from the road and from Jake's
    // side her collar covered her mouth, the plays' mouthCheck): a lens fixed on the kerb beside Duke, onto her face)
    const fur = step('M05', 'fur'); for (const p of fur?.set?.people || []) if (p.who === 'Jenna') delete p.pose; }
  // (the plays' mouthCheck: Mandi's coat over her mouth on two over-the-shoulder lines (M06 yard "What happened Thursday?",
  // M09 fuse "Her client."): a raised single on her, her face over the collar)
  { const mandiUp = single('Jenna', { fwd: 2.4, right: 0.55, up: 0.55, look: -0.15, fov: 34 });
    put('M06', 'yard', 5, mandiUp); put('M09', 'fuse', 2, mandiUp);
    // (their `frame: 'ots'` outranks a written lens: taken off these two so the raised single is what plays)
    for (const [m, st, i] of [['M06', 'yard', 5], ['M09', 'fuse', 2]]) { const sh = step(m, st)?.shots?.[i]; if (sh) delete sh.frame; } }
  // M13 partners: the opening two-shot was the back of Jake's head from the driver's window: through the windscreen,
  // both faces, the lens between them on the dash looking back
  put('M13', 'partners', 0, { cam: { rel: 'Det. Doug', fwd: 0.95, right: -0.36, up: 0.02 }, look: { rel: 'Det. Doug', right: -0.36, up: -0.08 }, fov: 58, port: { cam: { rel: 'Det. Doug', fwd: 0.95, right: -0.36, up: 0.02 }, look: { rel: 'Det. Doug', right: -0.36, up: -0.1 }, fov: 70, aim: false } });
}
// (C3.1.1, the owner: "NO GUNSHOT ... we must HEAR the gunshot". Every shot fired in a cutscene is a report on the shot it
// lands on (runner.js shot.bang): M02 the robbery's one shot, on the cut to "What did you do?"; M10 under the foghorn
// Doug's shot into Mercer, then Mercer's own pistol fired out to sea, on the cut to "He drew.")
{ const shotAt = (mid: string, sid: string, re: RegExp) => world.missions.find((m: any) => m.id === mid)?.steps.find((x: any) => x.id === sid)?.shots?.find((x: any) => re.test(JSON.stringify(x.sub || x.say || '')));
  const r = shotAt('M02', 'robbery', /What did you do/); if (r) r.bang = 0;
  const d = shotAt('M10', 'shot', /He drew\. Mateo/); if (d) d.bang = [0, 1.1]; }
// (C3.2, the owner: Victor shot, down on the floor from the gunshot on: in the robbery's last shot ("What did you do?")
// he is down behind the counter where he stood (sets.js lie), not standing at it as the shot's men run)
{ const r = world.missions.find((m: any) => m.id === 'M02')?.steps.find((x: any) => x.id === 'robbery'); const sh = r?.shots;
  if (sh && sh.length >= 7 && /What did you do/.test(JSON.stringify(sh[6]))) sh[6].act = [...[].concat(sh[6].act || []), { who: 'Victor', at: [2.9, -0.8], face: 0, pose: 'lie' }]; }
if (!a.includes('--no-pace')) for (const m of world.missions) for (const st of m.steps) {
  if (st.type === 'fight' && st.win === 'survive' && Number(st.timer) > 15) st.timer = 15;
  if (st.type === 'favor' && Number(st.secs) > 6) st.secs = 6;
}
// (C3.2: and every staged car of Doug's in a scene (the interceptor at Reyes Market, the coupe at the dock, the grab's
// kerb) is the black coupe too)
if (!a.includes('--old-doug-car')) { const walk = (o: any): void => { if (Array.isArray(o)) { o.forEach(walk); return; } if (!o || typeof o !== 'object') return;
  if (typeof o.car === 'string' && !o.police && /^hotel\/doug-(interceptor|coupe)$/.test(o.car)) o.car = 'hotel/doug-black'; /* (C5.2: a police car (o.police) stays the interceptor) */ for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
  walk(world.missions); if ((world as any).opening) walk((world as any).opening); }
// (C3.3, the lead: M11 rain1's "He was supposed to come out in plastic." framed on Jake: Jay was never in the scene. The
// story's Boyd is played by Jay (THE WHEEL), but M11's kerbs, a lens's `rel` and an npc's `who` still said 'Boyd', a name
// no cast member answers to, so nobody stood there and the lens fell back to the player. Every 'Boyd' the world still
// carries is the cast's own name for him)
{ const jay = nameOf('boyd'); if (jay && jay !== 'Boyd' && !world.cast.Boyd) { const ren = (o: any): any => { if (Array.isArray(o)) return o.map(ren); if (!o || typeof o !== 'object') return o === 'Boyd' ? jay : o;
    const out: any = {}; for (const [k, v] of Object.entries(o)) out[k === 'Boyd' ? jay : k] = ren(v); return out; };
  world.missions = world.missions.map((m: any) => ({ ...m, steps: ren(m.steps) })); } }
// (C3.3, the speaker check's finds (the plays now fail a line whose speaker is in the scene and not on the picture): each
// line on its own speaker. M05's ward: after Victor's two lines in a row the fixed reverses ran a line out of phase, so
// Victor's last four lines there and Jake's two were on the other man's lens (into victor-1); the kerb's "Whose car is
// this?" on the car; M13's dock: Ruiz's "The robot cars?" and Jake's answer on the phone's insert; M08's kerb and M09's
// florist: Mandi's lines over the shoulder (frame 'ots') with her head off the picture, a single on her now)
{ const st = (mid: string, sid: string) => world.missions.find((m: any) => m.id === mid)?.steps.find((x: any) => x.id === sid);
  const lensOf = (sh: any) => { const o: any = {}; for (const k of ['cam', 'look', 'fov', 'port', 'frame']) if (sh[k] !== undefined) o[k] = JSON.parse(JSON.stringify(sh[k])); return o; };
  const set = (sh: any, lens: any) => { if (!sh) return; for (const k of ['cam', 'look', 'fov', 'port', 'on', 'at', 'to', 'lookTo', 'frame']) delete sh[k]; Object.assign(sh, JSON.parse(JSON.stringify(lens))); };
  const who = (sh: any) => (Array.isArray(sh?.sub) ? sh.sub[0] : sh?.say?.who) || null;
  const vic = st('M05', 'victor'), vic1 = st('M05', 'victor-1');
  if (vic?.shots?.length >= 12 && who(vic.shots[1]) === 'Victor' && who(vic.shots[2]) === 'Jake') {
    const L = { Victor: lensOf(vic.shots[1]), Jake: lensOf(vic.shots[2]) };
    for (const sh of [...vic.shots.slice(8), ...(vic1?.shots || []).slice(0, 3)]) { const w = who(sh); if (L[w as 'Victor' | 'Jake']) set(sh, L[w as 'Victor' | 'Jake']); }
  }
  const curb = st('M05', 'curb'); if (curb?.shots?.[10] && who(curb.shots[10]) === 'Jake' && curb.shots[8] && who(curb.shots[8]) === 'Jake') set(curb.shots[10], lensOf(curb.shots[8]));
  const dock = st('M13', 'dock'); if (dock?.shots?.length >= 10 && who(dock.shots[3]) === 'Ruiz' && who(dock.shots[2]) === 'Jake') { set(dock.shots[8], lensOf(dock.shots[3])); set(dock.shots[9], lensOf(dock.shots[2])); }
  // (the plays' speaker check on C3.3's own run: these lines' heads were off the picture (over a shoulder, on the listener):
  // each a single from in front of its speaker, a little to the side)
  const one = (w: string, right: number) => { const cam = { rel: w, fwd: 1.45, right, up: 0.02 }, look = { rel: w, up: -0.1 }; return { cam, look, fov: 36, port: { cam, look: { ...look, up: -0.14 }, fov: 48, open: 1, aim: false } }; };
  // (C3.4: Mandi at M08's kerb and M09's florist. She was 700 m off: the ride before is driven by her, and her npc step found
  // her figure where that ride had left it. Each scene now stages her on its kerb beside Jake, facing him, so she is in the
  // picture on her own lines; her lines a single on her)
  // (M09: she is still in Lucy's car's group from the ride she drove (a figure in a car is moved with it, not by a kerb): let go
  // of first, as Jay is in M11 (npc remove), so the npc step after it stands her up in the street)
  { const m9 = world.missions.find((m: any) => m.id === 'M09'); const i = m9?.steps.findIndex((x: any) => x.id === 's13-npc');
    if (m9 && i > 0 && m9.steps[i].who === 'Jenna' && m9.steps[i - 1]?.id !== 's13a-npc') m9.steps.splice(i, 0, { type: 'npc', who: 'Jenna', remove: 'mandi', id: 's13a-npc' }); }
  // (C3.4 ship, the lead: her kerb lines a medium, wider and lower, the street behind her (a close single had a black void
  // behind her and the collar at her mouth), her top in the picture)
  const MANDI_MED = { keyK: 1.25, cam: { rel: 'Jenna', fwd: 3.4, right: 0.6, up: 0.0 }, look: { rel: 'Jenna', up: -0.3 }, fov: 32, port: { cam: { rel: 'Jenna', fwd: 3.6, right: 0.5, up: 0.04 }, look: { rel: 'Jenna', up: -0.3 }, fov: 42, open: 1, aim: false } };
  // (the ON pass below would make M13 dock2#1 a close single: kept off it, a medium in its place, after the ON pass)
  for (const [mid, sid] of [['M09', 'florist'], ['M09', 'florist-1']]) { const sc = st(mid, sid); if (!sc) continue; // (C3.4 ship: M08's kerb left as C3.3 staged it (the beat stills: her face on both her lines); a kerb staging there turned her to Doug, her back to every lens)
    sc.kerb = { car: false, hero: { along: 0, out: 1.3, face: 'Jenna' }, people: { Jenna: { along: 1.4, out: 1.1, face: 'player' } } };
    // (her lines keep their own framing (over Jake's shoulder onto her): with her stood there it finds her. Each shot turns
    // her to him (her heading had stayed the car's))
    // (her lines from beside Jake, the lens's place taken from him (he faces her on the kerb), looking at her: her own heading
    // is the car's she left, and an over-the-shoulder or a lens off her own front saw her back)
    (sc.shots || []).forEach((sh: any) => { if (who(sh) !== 'Jenna') return; for (const k of ['cam', 'look', 'fov', 'port', 'on', 'at', 'to', 'lookTo', 'frame']) delete sh[k];
      Object.assign(sh, JSON.parse(JSON.stringify(MANDI_MED)));
      // (C3.4, the lead: from in front of her, a little to her side: from beside Jake the lens saw the back of her head)
    });
  }
  // (Mandi's lines at M08's kerb and M09's florist are left as C3.2 had them: she is not in those scenes' picture at all (the
  // ride before them is played as Mandi), a staging fix for C3.4, listed)
  const ON: [string, string, number[]][] = [['M07', 'bakery', [5]], ['M08', 'terrace', [10]], ['M08', 'curb8', [2, 4]], ['M09', 'florist', [3, 5, 7, 8, 9, 10, 11]], ['M09', 'florist-1', [1, 2, 3, 5, 6, 7]], ['M11', 'booth', [3]], ['M13', 'bill', [3]], ['M13', 'dock2', [1]], ['M13', 'rocky', [9]],
    // (C3.4, the owner: faces lit. The speaker check read Jake's face 3-15 of 255 on these lines: lenses from over him or behind
    // him, his dark hair on the picture, his face to the floor. A single from in front of him on each)
    ['M02', 'aisle', [3, 5]], ['M02', 'towel', [3, 5]], ['M02', 'doug', [4, 9, 11]], ['M04', 'lunch', [3, 10]], ['M04', 'lunch-1', [1]], ['M05', 'victor', [4, 6, 9, 11]], ['M05', 'victor-1', [3, 5, 7]], ['M07', 'bakery', [2, 6, 8, 10]],
    // (C3.4, the lead: Jake's yard line had Mandi's coat as a white mass cut by the frame's edge: a single on him)
    ['M06', 'yard', [6]]];
  // (M06: Mandi's two lines from the kerb lens read her mouth under her collar in 5 of 7 samples: the lens higher, looking down)
  for (const sid of ['door', 'yard']) for (const sh of st('M06', sid)?.shots || []) if (who(sh) === 'Jenna' && sh.cam?.rel === 'Jenna' && sh.cam.up >= 0.5) { sh.cam.up = 0.78; if (sh.look?.rel === 'Jenna') sh.look.up = -0.08; }
  // (C3.4: the two lines the mouth check still read under her collar (M06 "getaway driver", M09 fuse "Her client."): the lens
  // closer, higher and square on, looking level at her face over the coat's collar; the coat itself untouched)
  for (const [mid, sid, i] of [['M06', 'door', 4], ['M09', 'fuse', 2]] as [string, string, number][]) { const sh = st(mid, sid)?.shots?.[i];
    if (sh && who(sh) === 'Jenna') { set(sh, { cam: { rel: 'Jenna', fwd: 1.8, right: 0.22, up: 1.0 }, look: { rel: 'Jenna', up: 0.02 }, fov: 30, port: { cam: { rel: 'Jenna', fwd: 2.0, right: 0.2, up: 1.05 }, look: { rel: 'Jenna', up: -0.02 }, fov: 42, open: 1, aim: false } }); } }
  // (M12 stock: Dana's "My texts." looked at her through a lens resolved off Jake before she stood (her look fell on him):
  // from her own kerb mark, where the scene stands her)
  { const sh = st('M12', 'stock')?.shots?.[2]; if (sh && who(sh) === 'Dana') set(sh, { cam: { kerb: [1.6, 2.1, 1.62] }, look: { kerb: [3.7, 0.35, 1.52] }, fov: 34, port: { cam: { kerb: [1.4, 2.3, 1.65] }, look: { kerb: [3.7, 0.35, 1.5] }, fov: 48, open: 1, aim: false } }); }
  // (C3.4: on the hero path her head is not carried up out of the collar any more (no chin tilt), and on three lines the
  // plays read the coat's collar over her mouth (M05's kerb "You drive..." and "My best friend's...", M06 "getaway driver";
  // seen by eye in the beat stills: the collar's left side over her lips from a lens above her). Lenses only: from her right,
  // a little lower, still on a long lens)
  for (const [mid, sid, i] of [['M05', 'curb', 9], ['M05', 'curb', 11], ['M06', 'door', 4]] as [string, string, number][]) { const sh = st(mid, sid)?.shots?.[i];
    if (sh && who(sh) === 'Jenna') set(sh, { cam: { rel: 'Jenna', fwd: 2.4, right: 0.3, up: 0.04 }, look: { rel: 'Jenna', up: -0.06 }, fov: 26, port: { cam: { rel: 'Jenna', fwd: 2.6, right: 0.3, up: 0.06 }, look: { rel: 'Jenna', up: -0.1 }, fov: 36, open: 1, aim: false } });
      // (C3.4, the owner's bar (R2's Polk at dusk): on the kerb her lower half fell in the hotel wall's shadow. The key
      // warmer and stronger, and a magenta sign's rim behind her: she reads off the dark street like the R2 frame)
      if (sh && who(sh) === 'Jenna' && mid === 'M06') set(sh, { cam: { rel: 'Jenna', fwd: 3.0, right: 0.15, up: 0.05 }, look: { rel: 'Jenna', up: -0.32 }, fov: 30, port: { cam: { rel: 'Jenna', fwd: 3.6, right: 0.8, up: 0.04 }, look: { rel: 'Jenna', up: -0.3 }, fov: 40, open: 1, aim: false } }); // (C3.4 ship, the lead: the door's close single read as a white shoulder mass; a medium on her, round to her right where she looks (Ruiz), her top in the picture)
      if (sh && who(sh) === 'Jenna' && mid === 'M05') { set(sh, { cam: { rel: 'Jenna', fwd: 3.6, right: -0.9, up: 0.1 }, look: { rel: 'Jenna', up: -0.25, right: -0.12 }, fov: 30, port: sh.port }); /* (C3.4 ship, the lead: a medium in depth, the street, the sedan and the valet sign behind her, not the flat wall; at her eye level) */ sh.warm = true; sh.keyK = 1.3; sh.neon = { color: '#FF3FD0', k: 7, side: 0.5, up: 1.0, dist: 2.2 }; /* (the lead: half, a faint rim on her, no stripe on the pavement) */ } } // (the kerb: her head turned to Jake, on her left: the lens round to that side, her eyes to it) // (C3.4 final: square on her, a hair to her left: from her right the collar's side stood across her mouth)
  // (C3.4, the owner: her face never obstructed. Her coat's collar stands high about her chin, and a lens above her head
  // looking down sees the collar's fronts across her mouth and cheeks: every lens on her (off her own place) at her eye
  // level or a little under it, looking level or a little down at her; the long-lens pass below keeps them tight)
  { const lv = (L: any) => { const c = L?.cam; if (!c || c.rel !== 'Jenna' || !(c.up > 0.12)) return; c.up = 0.06; if (L.look?.rel === 'Jenna' && L.look.up != null && L.look.up > -0.5) L.look.up = Math.min(L.look.up, -0.08); };
    for (const m of world.missions) for (const x of m.steps) for (const sh of x.shots || []) if (who(sh) === 'Jenna') { lv(sh); if (sh.port) lv(sh.port); } }
  // (C3.4, the lead: Mandi's beats as hero shots. A close single on her (its lens off her, under 3 m) on a longer lens: the
  // field of view at most 24 degrees on a computer (about an 85 mm), 34 on a phone, the lens drawn back along its own line
  // so she fills the frame as before (at most 3.4 m off, a room's wall behind); never a wide lens near her face)
  { let n = 0; const long = (L: any, cap: number) => { const c = L?.cam; if (!c || c.rel !== 'Jenna' || !Number.isFinite(L.fov) || L.fov <= cap) return;
      const d = Math.hypot(c.fwd || 0, c.right || 0); if (!(d > 0.3 && d < 3)) return; const k = Math.min(3.4 / d, Math.tan((L.fov * Math.PI) / 360) / Math.tan((cap * Math.PI) / 360));
      const f2 = (2 * Math.atan(Math.tan((L.fov * Math.PI) / 360) / k) * 180) / Math.PI; c.fwd = (c.fwd || 0) * k; c.right = (c.right || 0) * k; L.fov = +f2.toFixed(1); n++; };
    for (const m of world.missions) for (const x of m.steps) for (const sh of x.shots || []) if (who(sh) === 'Jenna') { long(sh, 24); if (sh.port) long(sh.port, 34); }
    void n; }
  for (const [mid, sid, idx] of ON) { const shots = st(mid, sid)?.shots || []; for (const i of idx) { const sh = shots[i], w = who(sh); if (sh && w && world.cast[w]?.glb && !(w === 'Jenna' && /^(curb8|florist)/.test(sid))) { set(sh, one(w, i % 2 ? 0.55 : -0.55)); } } }
  { const sh = st('M13', 'dock2')?.shots?.[1]; if (sh && who(sh) === 'Jenna') { set(sh, MANDI_MED); sh.cam.fwd = 2.6; sh.fov = 30; sh.look = { rel: 'Jenna', up: -0.22 }; } } // (the payoff line a cowboy: knees up, her face carrying it)
  { const sh = st('M09', 'fuse')?.shots?.[2]; if (sh && who(sh) === 'Jenna') set(sh, MANDI_MED); }
  /* (C3.4 final sweep, the lead: M05 fur#5 "Hotel." found Jake between the lens and her face, and the lens rule took a two-shot
     with Jake big in front and her small at the edge: a single on her from her other side, off the line to him, the lens rule off for it (it stepped in along the line to her face, onto him)) */
  { const sh = st('M05', 'fur')?.shots?.[5]; if (sh && who(sh) === 'Jenna') set(sh, { cam: { rel: 'Jenna', fwd: 2.2, right: -1.2, up: 0.06 }, look: { rel: 'Jenna', up: -0.3 }, fov: 34, clear: false, port: { cam: { rel: 'Jenna', fwd: 2.4, right: -1.2, up: 0.06 }, look: { rel: 'Jenna', up: -0.34 }, fov: 48, open: 1, aim: false, clear: false } }); }
  // (C3.4 ship, the clips: Rosa's scheme singles had Mandi's coat at the right edge; from Rosa's other side, a little tighter)
  // (C3.4 ship, the edge sweep: Jake's florist singles from his other side (his left had her coat at the frame's edge); Rocky's
  // lines at the rocky fence a single on her (the grammar's over-Mandi's-shoulder had her coat at the right edge))
  for (const sid of ['florist', 'florist-1']) for (const sh of st('M09', sid)?.shots || []) if (who(sh) === 'Jake' && sh.cam?.rel === 'Jake') sh.cam.right = Math.max(0.33, Math.abs(sh.cam.right || 0));
  for (const i of [4, 6, 8]) { const sh = st('M13', 'rocky')?.shots?.[i]; if (sh && who(sh) === 'Rocky') { set(sh, one('Rocky', -0.45)); sh.cam.fwd = 1.15; } } // (from her other side: a fence post had stood across her face)
  { const sh = st('M06', 'door')?.shots?.[0]; if (sh?.cam?.front === 'stairFoot') set(sh, { dur: sh.dur, cam: { rel: 'Jenna', fwd: 4.8, right: 2.2, up: 0.6 }, look: { rel: 'Jenna', up: -0.3, fwd: -2.5 }, fov: 42 }); } // (the door's opening: a front three-quarter on Mandi with the porch past her (her back had been to the lens)) // (the door's establishing shot: Mandi's coat had stood cut at the left edge, near the lens)
  for (const i of [1, 3, 5]) { const sh = st('M10', 'scheme')?.shots?.[i]; if (sh && who(sh) === 'Rosa' && sh.cam?.rel === 'Rosa') { sh.cam.right = -0.35; sh.fov = 34; } }
  for (const i of [1, 3]) { const sh = st('M09', 'fuse')?.shots?.[i]; if (sh && who(sh) === 'Jake') { set(sh, one('Jake', 0.55)); sh.cam.right = 0.3; } }
  // (C3.4 ship, the lead: the fuse rooftop at night read near black: Jake's singles a little higher, looking down past him onto the
  // city's lights, a warm key on his face and a cool moon rim; the wide with the same moon rim on both)
  for (const i of [1, 3]) { const sh = st('M09', 'fuse')?.shots?.[i]; if (sh?.cam?.rel === 'Jake') { /* (level, at his eye: the lit buildings past him on the horizon; a raised lens looking down had put him on the black roof) */ sh.warm = true; sh.keyK = 1.4; sh.neon = { color: '#9DB8FF', k: 5, side: -0.6, up: 0.9, dist: 2.5 }; } }
  { const sh = st('M09', 'fuse')?.shots?.[2]; if (sh) { sh.warm = true; sh.neon = { color: '#9DB8FF', k: 5, side: -0.6, up: 0.9, dist: 2.5 }; } }
  for (const sh of st('M09', 'fuse')?.shots || []) sh.grade = { exposure: 1.4, contrast: 1.0, saturation: 1.0 }; // (the rooftop at night: the picture lifted)
  { const sh = st('M09', 'fuse')?.shots?.[0]; if (sh && !who(sh)) { set(sh, { dur: sh.dur, cam: { rel: 'Jenna', fwd: 4.4, right: 1.6, up: 0.35 }, look: { rel: 'Jenna', up: -0.35, fwd: -1.4 }, fov: 40 }); sh.grade = { exposure: 1.4, contrast: 1.0, saturation: 1.0 }; sh.warm = true; sh.neon = { color: '#9DB8FF', k: 8, side: 0, up: 1.4, dist: 4 }; } } // (the wide closer: both of them a third of the picture's height or more)
  // (the florist's opening wide: she had read as a white coat turned away; a wider front three-quarter on her, Jake beside her)
  // (C3.4, the owner: "Duke ... needs to be lit": every line of his a warm key on his face (his mask's knit and eyes read) and a
  // cool rim off his black kit; Jake's yard#4 single the warm key his #6 has)
  for (const [sid, i] of [['rocky', 1], ['rocky', 3], ['rocky-1', 1]] as [string, number][]) { const sh = st('M13', sid)?.shots?.[i]; if (sh && who(sh) === 'Duke') set(sh, one('Duke', 0.4)); } // (his rocky lines a chest-up single: the grammar's had him small and far)
  for (const m of world.missions) for (const x of m.steps) for (const sh of x.shots || []) if (who(sh) === 'Duke') { sh.warm = true; sh.keyK = 2.4; sh.keyUp = 0.35; sh.keyDist = 2.4; sh.grade = { exposure: 1.15, contrast: 1.0, saturation: 1.0 }; sh.neon = { color: '#9DB8FF', k: 14, side: -0.7, up: 0.9, dist: 2.6 }; }
  { const sh = st('M06', 'yard')?.shots?.[4]; if (sh && who(sh) === 'Jake') { set(sh, one('Jake', 0.45)); sh.warm = true; sh.keyK = 1.6; } } // (Jake's "Thursday." a single on him, his face to the key)
  // (M08's kerb: Doug's three lines and Jake's last a medium on each, a face key, the alley behind them (they had stood small at
  // the frame's edge in the empty dark))
  // (her two lines there: the key near-neutral, aimed higher and shorter so it favours her face over her torso, and a cool fill:
  // the white top reads white against her skin)
  for (const i of [2, 4]) { const sh = st('M08', 'curb8')?.shots?.[i]; if (sh && who(sh) === 'Jenna') { sh.keyColor = '#FFF4EA'; sh.keyDist = 2.2; sh.keyUp = 0.25; sh.neon = { color: '#DCE6FF', k: 2.5, side: 0, up: 0.3, dist: 2.2 }; } }
  for (const i of [1, 3, 5, 6]) { const sh = st('M08', 'curb8')?.shots?.[i], w = who(sh); if (sh && (w === 'Det. Doug' || w === 'Jake')) { set(sh, one(w, 0.45)); sh.fov = 34; sh.warm = true; sh.keyK = 1.4; if (w === 'Det. Doug') { sh.cam = { rel: 'Det. Doug', fwd: 1.7, right: 0.1, up: 0.05 }; sh.look = { rel: 'Det. Doug', up: -0.12 }; sh.fov = 36; sh.clear = false; if (sh.port) sh.port.clear = false; } } } // (Doug from his other side, a step further: the lens rule's swing had left him cut at the frame's right edge)
  { const sh = st('M06', 'yard')?.shots?.[0]; if (sh && !who(sh)) set(sh, { dur: sh.dur, cam: { rel: 'Jenna', fwd: 5.0, right: 1.6, up: 0.4 }, look: { rel: 'Jenna', up: -0.35, fwd: -2.0 }, fov: 42 }); } // (the yard's opener: her back had been to the lens)
  { const sh = st('M09', 'florist')?.shots?.[0]; if (sh && !who(sh)) set(sh, { dur: sh.dur, cam: { rel: 'Jenna', fwd: 4.6, right: 1.4, up: 0.35 }, look: { rel: 'Jenna', up: -0.35 }, fov: 40 }); } // (upright now, her coat stood at the edge of Jake's lines: a single on him, off her side)
  // (C3.4, the owner: "Mandi's arms inside her coat for the curb shots": every shot of her kerb scenes a 'caped' stance
  // (cast.js heroStance); her hands on her hips everywhere else)
  for (const [mid, sid] of [['M05', 'curb'], ['M08', 'curb8'], ['M09', 'florist'], ['M09', 'florist-1']]) for (const sh of st(mid, sid)?.shots || []) sh.stance = 'caped';
  // (M09's florist: Jake's lines a single on him (her white shoulder had stood cut at the frame's edge); her last line, as she
  // walks off, from behind Jake's shoulder onto her)
  for (const [sid, idx] of [['florist', [1, 2]], ['florist-1', [0]]] as [string, number[]][]) for (const i of idx) { const sh = st('M09', sid)?.shots?.[i]; if (sh && who(sh) === 'Jake') { set(sh, one('Jake', i % 2 ? 0.55 : -0.55)); sh.cam.right *= 0.6; } }
  // (S7, the lead: "Mandita" is Mandi's longest face moment: Rosa's line on Rosa, then a close on Mandi's face for her
  // "Hi, Rosa.", held 3.5 s with a slow push in, warm, the face clear; then Rosa's next line on Rosa)
  { const sh = st('M09', 'florist')?.shots?.[5]; if (sh && who(sh) === 'Jenna') { set(sh, JSON.parse(JSON.stringify(MANDI_MED))); sh.move = 'push'; sh.amount = 0.35; sh.dur = 3.5; sh.warm = true; } }
  { const sh = st('M09', 'florist-1')?.shots?.[7]; if (sh && who(sh) === 'Jenna') { sh.warm = true; sh.keyK = 1.8; sh.grade = { exposure: 1.5, contrast: 1.0, saturation: 1.0 }; sh.neon = { color: '#FFB070', k: 6, side: 0.8, up: 0.6, dist: 3 }; sh.dur = Math.max(sh.dur || 0, 3.2); } } // (and a shop's warm spill on her, so the lift has a source) // (her last line as she walks to the car, out of the shop's light: the face's key warm and stronger)
  for (const i of [4, 6]) { const sh = st('M09', 'florist')?.shots?.[i]; if (sh && who(sh) === 'Rosa') set(sh, one('Rosa', 0.55)); } // (Rosa's lines: the lens had stood inside the shop's striped wall, a frame of colour blocks since C3.3)
  // (M10's scheme: a close single from her eye level saw the collar's front across her mouth; a little under her chin
  // and further back, her mouth over the collar)
  { const sh = st('M10', 'scheme')?.shots?.[2]; if (sh && who(sh) === 'Jenna') set(sh, { cam: { rel: 'Jenna', fwd: 2.8, right: -0.6, up: 0.02 }, look: { rel: 'Jenna', up: -0.1 }, fov: 30, port: { cam: { rel: 'Jenna', fwd: 3.2, right: 0.45, up: -0.12 }, look: { rel: 'Jenna', up: -0.2 }, fov: 40, open: 1, aim: false } }); }
  for (const sh of st('M10', 'scheme')?.shots || []) sh.stance = 'caped'; // (with her hands on her hips her shoulders rose and the collar's front stood across her mouth) // (C3.4 ship: her top in the picture)
}
// (C3.3, the owner's robbery goon (REFERENCE-115 with his corrections, 3 Dec): the MALE goons (Mercer and Kessler at the
// robbery, Kessler and Duke at the kerb and in the yard) ALL BLACK head to boots (wardrobe.js 'all-black': the clothes,
// the puffer, the cap and the boots dyed black while worn), the plain black balaclava with its mouth opening, round dark
// goggles over the eye holes, the compact SMG on a sling: at the robbery in both hands at the chest (the set's prop 'smg',
// two-handed, elbows bent, square to the people they hold), on the street hanging on the sling (hands free). No watch, no
// belt hardware. The women keep their white balaclavas. --old-goons leaves them as C3.2 had them)
// (C3.3, the lead: a torn edge where a scanned head's own mesh ends at the neck (Jay's, over his jacket): every cast member on
// a scanned head under a dark jacket (Jay's puffer) wears the neck band, which builds only where the garments stop short of the
// cut (wardrobe.js); a light shirt's or a tee's neck would wear it as a choker, so those stay as they are (the cast gate reads them)
for (const c of Object.values<any>(world.cast)) if (typeof c?.glb === 'string' && /(-t2[^/]*|\/jay)\.glb$/.test(c.glb) && (c.wearing || []).includes('puffer')) c.wearing = [...new Set([...(c.wearing || []), 'neck-band'])];
// (C3.4, the owner's notes: Jay's face too dark, Duke must read and stand better: a face-lift (the face's own key) on Jay,
// Duke and Jake; Duke's idle the arms-down stand (the folded arms bunched the puffer up over his shoulders))
for (const nm of ['Jay', 'Duke', 'Jake']) { const c = world.cast[nm]; if (c) c.wearing = [...new Set([...(c.wearing || []), 'face-lift'])]; }
if (world.cast.Duke) world.cast.Duke.idle = 'idle'; if (world.cast.Duke) world.cast.Duke.wearing = [...new Set([...(world.cast.Duke.wearing || []), 'all-black'])]; // (C3.4, the owner: "Duke's chest ... grey": his own grey top dyed to the goons' charcoal with its weave, everywhere, not a painted chest)
// (C5.2, the owner: Duke's "bare chest" and "the bald man's lumpy black jacket with a white seam line up the zip", and the
// masked goon's "shirt/chest a crumpled sheet": their forged puffers dyed black read as moulded skin. Both wear the Goon
// Squad's made puffer (wardrobe.js puffer: quilted baffles, a stand collar, matte nylon) over their own top, as Jay does,
// the forged one (and its zip line) hidden under it. Tried in C5.2 and NOT taken: lit by the yard's rim the made shell read
// as a shiny plastic patch on Duke's arm, worse than before; off unless --c52-goon-puffers)
// (C5.2, the owner on Jay at the night plaza: "the hands are mangled and black": his black glove shells over the scan's
// hands broke up as he gestured; Jay's own hands, bare, from C5.2 (--c51-jay-gloves: as C5.1))
if (!a.includes('--c51-jay-gloves') && world.cast.Jay) world.cast.Jay.wearing = (world.cast.Jay.wearing || []).filter((w: string) => w !== 'gloves');
// (C5.3, the owner's round 3: lumpy jacket fronts, white shirt bibs, faceted lapels, seam lines, Jake's tee shoulders:
// every body's clothes drawn with welded, eased normals and shallower baked wrinkles, a white shirt under a suit a step
// off paper-white (wardrobe.js cloth-smooth); every cast member with a body. --c52-cloth: as C5.2)
if (!a.includes('--c52-cloth')) for (const C of Object.values(world.cast) as any[]) if (C && C.glb) C.wearing = [...new Set([...(C.wearing || []), 'cloth-smooth'])];
// (C5.3 round 4, the owner: Jay's bare arms "faceted, low-poly shoulders and arms", the women of the Goon Squad's flat torsos,
// the bald goon's bare chest: their skin below the neck drawn smooth too (wardrobe.js skin-smooth; the face's shading kept))
if (!a.includes('--c52-cloth')) for (const nm of ['Jay', 'Whiteout', 'Rocky', 'Stitch', 'Duke', 'Kessler']) { const C = world.cast[nm]; if (C && C.glb) C.wearing = [...new Set([...(C.wearing || []), 'skin-smooth'])]; }
if (a.includes('--c52-goon-puffers')) for (const nm of ['Duke', 'Kessler']) { const c = world.cast[nm]; if (c) c.wearing = [...new Set([...(c.wearing || []), 'puffer'])]; }
// (C3.4, the owner: "Mandi must look stunning, show-stopping": she looked far worse here than in Mandi's Revenge on the
// same file. Every difference was this world's own pipeline (the cast's unmask and cover, the coat's dye: its glow, sheen
// and capped specular flattening the fur, the chin carried up, the 'tall' pose fix). Mandi on Mandi's Revenge's hero path
// (cast.js heroPath), the GLB untouched; --c33-mandi: as C3.3)
if (world.cast.Jenna && !a.includes('--c33-mandi')) { const M = world.cast.Jenna; M.heroPath = true; delete M.cloth; delete M.chin; delete M.poseFix;
  // (and lit as that world's best shots have her: her fur's own white lifted toward the lens, her face's key (wardrobe.js fur-lift, face-lift))
  // (the owner, on the 3-way: "C3.4 current is better base": fur-lift 0.5 and face-lift, as they were; fur-glow and
  // face-lift-neutral (wardrobe.js) stay available, unused)
  M.wearing = [...new Set([...(M.wearing || []), ...(BODY_OF.mandi === 'mandi-c53' ? ['fur-white', 'face-lift', 'hero-glam-hair'] : BODY_OF.mandi === 'mandi-c52' ? ['fur-lift-soft', 'face-lift', 'hero-glam-soft'] : ['fur-lift', 'face-lift', 'hero-glam'])])]; // (C5.2: the white c52 coat's lift and rim softer, wardrobe.js fur-lift-soft)
  // (the owner: "the sleeves are blocking her beautiful body": her arms never in front of her (cast.js heroStance))
  // (C3.4: heroStance and the sleeves' gather (cast.js) kept, off: in the lobby the hip hand and the gathered sleeve opened the
  // coat's side panel; the coat's sleeves need authoring, not a runtime fix)
  if (!a.includes('--no-mandi-stance')) M.stance = 'hero'; // (with the sleeveless coat (mandi-c34) the stance is clean)
  // (the owner, 4 Dec: "white huge sleeves are unnecessary": the coat's sleeves gathered into her arms at load, the sleeve ending at the elbow, the forearms bare (cast.js trimSleeves; 'none', to the shoulder, crumpled the shoulder's fur, the GLB untouched))
  if (a.includes('--mandi-sleeves')) M.sleeves = 'short';
  // (the coat's tall collar: with no lift at all the plays read it over her mouth on seven lines (M05, M08, M09, M13), seen by
  // eye at M05's kerb. The owner's standing rule, the coat never covers her face: her head carried up a little, about half
  // C3.3's (0.22), a knob and never the coat)
  M.chin = 0.25; /* (C3.4 final: her own sooner body turn (gazeYaw) taken out: turning to Ocampo at the desk it put the back of her head to the lens on her lines; with the front collar gone her chin no longer dips into a flap) */ /* (C3.4, the lead: her torso turns to whom she looks at past 20 degrees, so her chin never turns down into the collar's near flap) */ } // (C3.4, the owner: her face never obstructed; with her sleeves gone and her arms down the collar rose round her chin at 0.12)
// (C3.4, the owner on Det. Doug, game-wide: "looks like he is wearing a mask": his body's skin matched to his scanned
// head's at the neck (cast.js neckMatch, polish.js matchNeck); --c33-doug: as C3.3)
if (world.cast[nameOf('doug')] && !a.includes('--c33-doug')) world.cast[nameOf('doug')].neckMatch = true;
if (!a.includes('--old-goons')) {
  const MEN = new Set(['Mercer', 'Kessler', 'Duke', 'Masked man']);
  const goon = (wear: string[], held: boolean) => { const w = new Set(wear); const masked = w.has('balaclava') || w.has('balaclava-black');
    return [...(w.has('puffer') ? ['puffer'] : []), ...(masked ? ['balaclava-black', 'goggles'] : []), 'gloves', held ? 'gun-sling' : 'slung-smg', 'all-black']; };
  const fix = (o: any): void => { if (Array.isArray(o)) { o.forEach(fix); return; } if (!o || typeof o !== 'object') return;
    if (typeof o.who === 'string' && MEN.has(o.who) && Array.isArray(o.wear) && (o.wear.includes('balaclava') || o.wear.includes('balaclava-black') || o.wear.includes('puffer'))) o.wear = goon(o.wear, o.prop === 'smg' || o.prop === 'pistol');
    for (const v of Object.values(o)) if (v && typeof v === 'object') fix(v); };
  for (const m of world.missions) if (['M02', 'M05', 'M06'].includes(m.id)) fix(m.steps);
  // (the stick-up: both men with the SMG in both hands at the chest, the muzzle on who they hold: Mercer on Victor at the
  // counter, Kessler over the people on the floor; the right hand on the grip, the left on the foregrip, elbows bent and in)
  const rob = world.missions.find((m: any) => m.id === 'M02')?.steps.find((x: any) => x.id === 'robbery');
  for (const p of rob?.set?.people || []) if (p.who === 'Mercer' || p.who === 'Kessler') {
    p.prop = 'smg'; p.wear = goon(p.wear || ['balaclava'], true); p.stance = 'square';
    // (C4.1, the owner: "robbers goon squad arms are inverted": the grip hand had no turn of its own, so the wrist hung as the
    // clip's idle had it and the gun pointed at the floor under a two-handed hold. The hand turned to the hold: fingers and
    // barrel forward, the back of the hand out to his right and up)
    // (C4.2: both hands within the arms' reach (the forged men's shoulder to wrist is 53 cm): the grip in close at the right
    // of the chest, the elbow down by the ribs; the support hand under the handguard ahead of it toward the middle, its elbow
    // bent, down and out; the barrel between them (holdProp))
    p.hand = { side: 'R', at: [0.12, 1.19, 0.17], pole: [0.42, 0.85, -0.2], k: 1 };
    // (Mercer's singles from a little higher: the old man crouched in the aisle had his bald head across the frame's foot)
    if (p.who === 'Mercer') for (const sh of rob.shots || []) if (sh.cam?.rel === 'Mercer') { sh.cam.up = 0.32; if (sh.look?.rel === 'Mercer') sh.look.up = 0.02; }
    // (C4.1, the owner's REFERENCE-115: the compact SMG two-handed at the chest, muzzle forward, on its sling. The support
    // hand under the handguard ahead of the grip, both elbows down and in by the ribs, nothing crossed: the hold had sat at
    // the belt (1.10 m) with the support hand's elbow pointed across the chest)
    p.hands = [{ side: 'L', at: [0.0, 1.17, 0.31], pole: [-0.2, 0.72, 0.22], k: 1 }];
  }
}
// (C4.3, the owner 5 Dec: Jake's car IDENTICAL to Oaktown's Blackout (gamemog.com/g/oaktown: fleetCar 'muscle-car', the
// fleet's muscle69 model on its story sheet), matte black; the sheet's handling, steering and V8 already match Oaktown's)
world.fleetCar = 'muscle-car';
(world as any).fleetCoat = true;
// (its fleet cars in their sheets' finish: Jake's matte, Doug's gloss black, the blue: wagmi/fleet-car.js)
// (C3.4, the owner 4 Dec: Mandi is JENNA in Goonstown (her pack id stays 'mandi'). The pack's own id refs the gate leaves as
// they are (a ride's passenger, a kerb's remove, a gunner's barks, the sedan's owner) answered to her by name, case
// aside: 'mandi' was 'Mandi'. Each now says her name; the voice cast's ids and the body files keep theirs)
{ const her = nameOf('mandi'); if (her && her.toLowerCase() !== 'mandi' && !world.cast.Mandi) { const ren = (o: any): any => { if (Array.isArray(o)) return o.map(ren); if (!o || typeof o !== 'object') return typeof o === 'string' && o.toLowerCase() === 'mandi' ? her : o;
    const out: any = {}; for (const [k, v] of Object.entries(o)) out[k.toLowerCase() === 'mandi' ? her : k] = ren(v); return out; };
  world.missions = world.missions.map((m: any) => ({ ...m, steps: ren(m.steps) })); if (world.rides) world.rides = ren(world.rides); if (world.opening) world.opening = ren(world.opening); } }
// (C4.1, the owner's lead: Doug's three kerb lines at the halcyon (M08 curb8) were a lens in front of a man stood against the
// building's face: cleared out of the wall to his side, Doug in profile half off the right edge. Over Jake's shoulder
// instead, as Jenna's lines are, the street behind Doug)
{ const D = nameOf('doug'), st = world.missions.find((m: any) => m.id === 'M08')?.steps.find((x: any) => x.id === 'curb8');
  for (const sh of st?.shots || []) if (sh.cam?.rel === D && sh.look?.rel === D) { for (const k of ['cam', 'look', 'port', 'fov', 'clear']) delete sh[k]; Object.assign(sh, { frame: 'ots', on: 'player', at: D }); } }
// (C4.1, the owner's lead: M13's dock, Rocky's and Jenna's lines seen through the chain-link: the fence runs on Jake's right
// at the cold-storage gate, and both were stood past it (Jenna 1.6 m right, Rocky 4.4 m). Both on his left, Duke's side,
// clear of the fence: every lens on them is on the near side)
{ const st = world.missions.find((m: any) => m.id === 'M13')?.steps || [], i = st.findIndex((x: any) => x.id === 'rocky');
  for (let k = Math.max(0, i - 4); k < i; k++) { const x = st[k]; if (x?.type !== 'npc' || !x.at || x.at.rel !== 'player') continue;
    if (x.who === nameOf('mandi') || x.who === 'Jenna') x.at = { rel: 'player', right: -0.5, fwd: 2.7 };
    if (x.who === 'Rocky') x.at = { rel: 'player', right: -1.3, fwd: 5.0 }; } }
// (C4.1, the owner's lead: M06's yard opened on Jenna small in a wide, Duke a black shape: the same lens (she turns to it
// as she squares up to Duke) on a long lens, her full figure filling the frame's height)
{ const st = world.missions.find((m: any) => m.id === 'M06')?.steps.find((x: any) => x.id === 'yard'), sh = st?.shots?.[0];
  if (sh && sh.cam?.rel) { sh.look = { rel: sh.cam.rel, up: 0.1 }; sh.fov = 24; } }
writeFileSync(path.join(OUT, 'world.json'), JSON.stringify(world));
const steps = world.missions.flatMap((m: any) => m.steps);
console.log(JSON.stringify({ out: path.relative(process.cwd(), path.join(OUT, 'world.json')), bytes: JSON.stringify(world).length, nightSets: DAY_SETS.length, missions: world.missions.length, steps: steps.length,
  bodies: Object.keys(cast).length, phoneBodies: Object.keys(phone).length, hero: world.hero, clock: world.clock, cars: world.carModels,
  warnings: g.warnings.length, labelAs: world.labelAs, authorNotes: notes }));
if (notes.shown.length) process.exitCode = 4;
