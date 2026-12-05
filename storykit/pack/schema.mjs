// Story Kit: STORY PACK v2, the schema. `node storykit/pack/schema.mjs` writes schema.json from this file (the check
// compares the two, so edit here, never the JSON).
//
// A pack is pure data: no code, no coordinates, no URLs outside its own voice folder. It names:
//   base       { engine, city, cityBuild }: the engine and city build it runs on (mogcity-1: Mog City's own, New York);
//              on a Mog, copied from the parent and locked (an older storykit-1 parent's moves to mogcity-1, same city)
//   dressing   { time, season, weather, holiday[], blackout? }: what the city wears (a Mog may change it, the city stays)
//   cast[]     people: a Character Forge sheet (scripts/forge/character-sheet.schema.json), an anchor, a Kokoro voice block;
//              or a shipped model from the cast registry (public/storykit/cast/registry.json: { model: 'mogcity/dan' })
//   pets[]     animals, as animals (a dog is a pet with species "dog", never a person renamed); a registry pet by model
//   vehicles[] rides: a vehicle sheet (storykit/vehicles/vehicle-sheet.schema.json) or one of the engine's stock cars
//   opening    the world's opening, before Mission 1: the city, the place card, a name card for each person who matters,
//              the premise in a few spoken lines, the title (Mog City's runner plays it as Mog City's own opening)
//   acts[]     of missions[], each with its vehicle, its verbs and the runner's steps (Mog City wagmi/storyrun/runner.js)
//   voices     the voice manifest: line id -> { voice, status: ready | pending, clip, hash }
// Places are names: "@key" from the city's place list (storykit/pack/cities.ts) or the pack's own aliases of them.
//
// gate.ts reads the JSON Schema below and adds the rules a schema can't say: places exist in the city, verbs map to the
// mission's vehicle, no kind renamed into another, foreign-city labels, likeness, moderation, the Mog lock.
import { KOKORO_VOICES, COLOUR_VOICES } from '../voices/voice-design.js';
import REGISTRY from '../../public/storykit/cast/registry.json' with { type: 'json' };

export const PACK_VERSION = 2;
export const FORGE_SHEET = 'https://gamemog.com/schema/forge/character-sheet.v2.json';
export const VEHICLE_SHEET = 'https://gamemog.com/storykit/vehicles/vehicle-sheet.schema.json';

// ── the closed lists the gate also reads ──
// mogcity-1: Mog City's own engine and look (mc.gamemog.com, its storyrun: the HUD, calls, cutscenes, fights, chases and
// free roam between missions are Mog City's). Every new Create and Mog is written for it; storykit-1 is the older engine,
// read only so older packs still pass the gate.
export const ENGINES = ['storykit-1', 'mogcity-1'];
// Mog City's authored set pieces a `scene` step plays by name (its own code, cast, camera and lines, never a copy; Mog City
// wagmi/storyrun/runner.js SCENES). Only on mogcity-1.
export const MOGCITY_SCENES = {
  opening: 'the opening: the van in the park, Dan and the Suits, then Mr. Big\'s video call from his study (about 80 s)',
  'm1.arrival': 'Mission 1: the van arrives at the park and the Suits get out (the fight follows)',
  'm1.tracker': 'Mission 1: the laptop tracker close-up, Dan sees where it is going',
  'm1.park': 'set dressing, at once: the park as Mission 1 dresses it, the van at its mark, the street there held clear',
};
// 'hometown': a town compiled from open data (Hometown), pinned in base.hometown and gated only with its city package
export const CITIES = ['ny', 'sf', 'hometown'];
export const TIMES = ['golden', 'midday', 'twilight', 'midnight', 'dawn'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const WEATHER = ['clear', 'overcast', 'rain', 'storm', 'fog', 'snow'];
// the weather round the camera (Mog City js/weather.js, any city): a mission's own `weather`, or the world's
// dressing.nightWeather for each of its missions at night (midnight; not dusk, the engine's bright twilight) that names none; else clear.
// drizzle: the night drizzle; rain: heavier, for a chase; mist: low river mist; wind: lakefront wind and grit.
// (dressing.weather is another thing: the city's own dressing, Mog City wagmi/storyrun/dressing.js)
export const SKY_WEATHER = ['clear', 'drizzle', 'rain', 'mist', 'wind'];
export const HOLIDAYS = ['christmas', 'new-year', 'halloween', 'thanksgiving', 'lunar-new-year', 'valentines', 'independence-day', 'diwali', 'hanukkah', 'pride'];
// a power cut in part of Manhattan (Mog City wagmi/storyrun/dressing.js): left out, the power is on
export const BLACKOUTS = ['midtown', 'downtown', 'manhattan'];
// a ranch dressed on open land at one of a hometown's places (Mog City wagmi/storyrun/ranch.js): the marks a place alias
// may name with `ranch` (where the player is sent there; every one outdoors and reached on foot from the road)
export const RANCH_MARKS = ['gate', 'yard', 'porch', 'barn', 'stable', 'corral', 'windmill', 'hay', 'pasture'];
export const RANCH_LIMITS = { ranches: 2, cattle: 16, horses: 6, sign: 32 };
// archetype anchors (STORY-KIT-PLAN 3.3 #5): the hand-polished person a sheet varies from; 'none' starts from the base
export const ANCHORS = ['none', 'old-boss', 'young-hero', 'grandmother', 'grandfather', 'chef', 'cop', 'doorman', 'teen',
  'office-worker', 'driver', 'fixer', 'nurse', 'mechanic', 'street-vendor', 'musician',
  // (AN, 4 Nov: three more with hand-tuned sheets, storykit/anchors.json)
  'young-mother', 'club-promoter', 'veteran'];
// what a mission asks the player to do; gate.ts VERBS says which ride (or none) can do each
export const VERBS = ['drive', 'walk', 'boost', 'hop', 'dash', 'ram', 'escape', 'chase', 'tail', 'follow', 'carry', 'sneak', 'deliver', 'pedal', 'lean', 'wheelie', 'tow', 'fight'];
export const STOCK_CARS = ['trailhand', 'vandal', 'roadster', 'gt', 'wedge', 'gwagon'];
// stock cars only GameMog's own showcase worlds drive (gate.ts rule 15): gt, Mog City's Vantor GT (wagmi/storyrun/gt.js: a black
// rear-engined coupe with the roadster's handling and boost), which the runner gets as car { model: 'mogcity/gt' }; wedge, Mog
// City's Tensore (wagmi/storyrun/wedge.js: a lime wedge supercar with scissor doors, no badges, on the same handling;
// Jensen Heist's), which the runner gets as car { model: 'mogcity/wedge' }; gwagon, Mog City's Kastell (wagmi/storyrun/gwagon.js:
// a black luxury off-roader with no badges; Mandi's Revenge's), which the runner gets as car { model: 'mogcity/gwagon' }
export const SHOWCASE_CARS = ['gt', 'wedge', 'gwagon'];
// the player's car as the creator picked it on Create (hero-cars.mjs: no imports, so /create's page can read it too)
export { HERO_CARS, HERO_CAR_IDS } from './hero-cars.mjs';
import { HERO_CAR_IDS } from './hero-cars.mjs';
export const STEP_KINDS = ['drive', 'stops', 'walk', 'pursuit', 'timer', 'call', 'voicemail', 'voicenote', 'choice', 'cutscene',
  'place', 'set', 'say', 'wait', 'goto', 'end', 'label', 'transition', 'vignette', 'wallet', 'actEnd', 'comfort', 'tail',
  'stealth', 'patrol', 'convoy', 'trigger', 'beat', 'roadblock', 'passenger', 'npc', 'fight', 'dm', 'search', 'scene', 'tow', 'ally', 'car',
  'mount', 'ride', 'dismount', 'vcall', 'bridge',
  // (Hotel Week, 30 Nov: the four engines and the passenger seat; HotelWeek/BRIEF.md "The step contract")
  'countdown', 'time', 'robotaxi', 'ridealong', 'favor', 'impair', 'ritual', 'feed', 'explore',
  // (Goonstown Story V2.1: the Goon Squad rampage; Mog City wagmi/storyrun/rampage.js, its fields rampage-rules.js)
  'rampage',
  // (Goonstown Story V2.2, Act II: the women's taunt call, Doug's goose chase, the avocado calling card, the chime through
  // 1412's wall; Mog City wagmi/storyrun/taunt.js, goosechase.js, avocado.js, act2.js, their fields act2-rules.js)
  'taunt', 'goosechase', 'card', 'wallchime',
  // (Goonstown C4: the women's entrance in the Kastell, Mog City wagmi/storyrun/debut.js)
  'kastell'];
// Hotel Week's step kinds (the story crew writes them, Mog City's runner plays them: HotelWeek/BRIEF.md "The step
// contract"). countdown: the launch countdown on the hero's phone; time: the world's clock moved on (the sky, the light,
// the traffic and the street lamps follow it); robotaxi: a Waymo ride, DRIVEN by the player at the wheel (the owner, 30
// Nov: no passenger view of Jake anywhere; Mog City's classic car controller, car view and boost, the route on the map);
// ridealong: a ride with a driver (Det. Doug, Ruiz), the player taking control as that driver, Jake in the passenger seat,
// the ride's talk as he drives (the contract's "ride", renamed because "ride" is the story horse's step and the gate holds
// it to a mount);
// favor: a small favor done for the driver, filmed by a stranger, kept in the campaign's favor log; impair: the dose
// (input lag, drifting digits, late and wrong subtitles, choices that move); ritual: the nightly hotel loop; feed: the
// comment feed under the hero's post; explore: a room's things, each looked at (a line of the hero's own)
export const HOTEL_STEPS = ['countdown', 'time', 'robotaxi', 'ridealong', 'favor', 'impair', 'ritual', 'feed', 'explore'];
// (the fields are the engine crew's, HotelWeek/CONTRACT.md: Mog City wagmi/storyrun/hotelweek.js, robotaxi.js. Two
// differences: police passenger mode is "ridealong" here and "ride" with a driver there, and "explore" has no Mog City
// part yet; both in HotelWeek/STATUS-story.md)
export const RITUAL_BEATS = ['lobby', 'elevator', 'keycard', 'room', 'countdown', 'call', 'window'];
// the steps on the story's horse (a hometown story on Mog City's engine: its `horse`, saddled alongside the hero's car;
// Mog City wagmi/game.js the two rides): mount at a place, ride to places, dismount; gate.ts says where they may be used
export const HORSE_STEPS = ['mount', 'ride', 'dismount'];
// the kinds Mog City's runner has no part for yet (Mog City wagmi/storyrun/runner.js KINDS_STUB): on mogcity-1 they pass
// at once without playing, so a story never rests on one (gate.ts warns; the builder refuses them in a new story)
export const MOGCITY_STUBS = ['patrol', 'wallet'];
// the kinds a Create (the builder) does not write yet: the stubs, and the play steps Mog City's runner plays now
// (passenger rides, comfort, convoy, an ally's car, roadblocks, stealth) held for GameMog's own showcase worlds first.
// lib/storykit-build.ts drops them from its worked example and sends a Create that writes one back
// (a roadblock was held too, until 14 Nov: a Create writes one now, a gauntlet in a chase, BUILDER.md Set pieces)
export const ACT2_STEPS = ['taunt', 'goosechase', 'card', 'wallchime', 'kastell'];
export const CREATE_HELD = [...MOGCITY_STUBS, 'passenger', 'comfort', 'convoy', 'ally', 'stealth', 'car', 'bridge', ...HOTEL_STEPS, 'rampage', ...ACT2_STEPS];
// (Goonstown Story V2.1, STORY-V2-OUTLINE section 3: the rampage's acts and goals, as Mog City's rampage-rules.js has them;
// V2.2: polk, M07.polk's chase of the women's Kastell, and its record goal: hold alongside while Mandi films, polkClip)
export const RAMPAGE_ACTS = ['smash', 'driveby', 'ram', 'hijack', 'atm', 'pileup', 'bait', 'polk'];
export const RAMPAGE_GOALS = ['chase', 'intercept', 'protect', 'coverChase', 'record'];
export const RAMPAGE_CARS = ['kastell', 'goon-blue', 'ironbay', 'white-car', 'gray-van'];
// (Goonstown V2.2 Act II, Mog City act2-rules.js: the women on the calls (callers w1 Whiteout, w2 Rocky, w3 Stitch), the
// clue layers, the goose chase's kinds of stop, Dana's clues; an office a Create may not put anyone in (the women's
// hideout, 1413: GameMog's own Goonstown only))
export const TAUNT_CALLERS = ['w1', 'w2', 'w3', 'Whiteout', 'Rocky', 'Stitch'];
export const TAUNT_LAYERS = ['chime', 'piano-miss', 'ocampo', 'door', 'none'];
export const CLUE_KINDS = ['chime', 'piano', 'corridor', 'door'];
export const GOOSE_PLAYS = ['timed', 'chase', 'rescue', 'fight', 'intercept', 'puzzle'];
export const DANA_CLUES = ['avocado', 'thirteen', 'buildings', 'bed', 'chime'];
export const CREATE_HELD_OFFICES = ['hideout'];
// the cast registry (public/storykit/cast/registry.json): shipped, hand-polished people (a GLB with its own clips and face,
// its recorded lines), voice-only people with recorded lines, and pets. storykit/cast/README.md
export const CAST_MODELS = Object.entries(REGISTRY.models).filter(([, m]) => m.kind !== 'pet').map(([k]) => k);
export const PET_MODELS = Object.entries(REGISTRY.models).filter(([, m]) => m.kind === 'pet').map(([k]) => k);
// the world's opening (Mog City's runner plays it once before Mission 1, as Mog City's own opening: the city, the place
// card, a name card for each person who matters, the premise in a few lines, the title): gate.ts rule 14
// the action layer (r8, 14 Nov: Mog City's wagmi/storyrun/action.js, on by itself in a hometown world): a step's sting
// (a sound as it starts), its camera, a cutscene shot's grammar (who the lens is on and who at), a mission's title slam,
// an act's cliffhanger card. All optional; a story without them plays as before
export const STINGS = ['siren', 'screech', 'roar', 'boom', 'hit', 'whoosh', 'crash'];
// a world's film score (Mog City wagmi/audio/score.js, 28 Nov): the one-shot cues a step's or shot's `sting` may name besides the
// action layer's sounds (the engine plays a sound it knows and a cue it holds, and ignores the rest); `music` names the cue that becomes the music
export const SCORE_STINGS = ['diego', 'sting-reveal', 'riser'];
export const SCORE = { cues: 24 };
export const STEP_CAMS = ['low', 'hood'];
export const FRAMES = ['ots', 'close', 'push', 'react', 'two', 'low', 'wide'];
export const OPENING = { secs: [30, 75], lines: [2, 4], allies: 3, shots: 16, wide: 8 };
// how a line is said (DIALOGUE AND SCENE FLOW SPEC v1, D2): the voice pass varies the delivery by it (speed, pitch and
// level, voice-design.js HOW) and it enters the clip's key; the line's id stays its speaker and text. pre and post are
// authored beats in seconds before and after the line; overlap lets a short reply start just before the last line ends
export const DELIVERY = ['warm', 'tease', 'deadpan', 'urgent', 'angry', 'shout', 'scared', 'hushed', 'hesitant', 'sad', 'smug'];
// a car-phone call's react pools (W11): what the caller says when the player does one of these while it talks
export const REACT_POOLS = ['tooClose', 'hit', 'lost', 'spotted'];
export const CALL_REGISTERS = ['normal', 'whisper', 'fast'];
export const LIMITS = { bytes: 160_000, acts: 3, missions: 9, steps: 60, cast: 12, pets: 3, vehicles: 6, lines: 600 };
// A first-party showcase world (gate.ts gatePack(pack, { showcase: true })): hand-authored by GameMog and shipped from the
// repo (storykit/packs/<id>.json, listed in SHOWCASE_PACKS), like Mog City's own story ({ own: true }); never the
// builder's or the store's. It may be longer than a Create: up to 5 acts of up to 8 missions (15+ in all), longer
// missions, more lines, a longer opening. Everything else (places, verbs, kinds, words, voices) is gated the same.
// (missionsPerAct 9, 30 Nov: Hotel Week's Act II is Days Three to Five, six missions and three nights)
export const SHOWCASE = { bytes: 640_000, acts: 5, missionsPerAct: 9, steps: 120, lines: 2400, cast: 40, openingSecs: [30, 150], openingShots: 24, openingLines: [2, 16], places: 48 };
export const SHOWCASE_PACKS = ['pickup-time', 'jensen-heist', 'mandis-revenge', 'hotel-week'];
// a video call (Mog City wagmi/storyrun/vcall.js, 18 Nov): every conversation can be one: each person in an office of
// their own, head and shoulders on their webcam, in a call's layout (tiles, names, the one talking lit, subtitles), with
// the call's own life between the lines (VCALL_EVENTS). gate.ts vcallProblems holds its rules
// (hideout, Goonstown V2.2: the women's room (Clift 1413 seen on Dana's phone: white walls, a headboard corner), Mog City
// offices.js; held back from Create, CREATE_HELD_OFFICES, and never a set's room: SET_ROOMS has its own hideout)
export const VCALL_OFFICES = ['exec', 'startup', 'backstage', 'boardroom', 'kitchen', 'study', 'van', 'greenroom', 'truck', 'diner', 'lot', 'green', 'car', 'house', 'hideout'];
export const VCALL_EVENTS = ['mute', 'unmute', 'join', 'drop', 'freeze', 'unfreeze', 'share', 'unshare', 'blur', 'unblur', 'hand', 'wait'];
export const VCALL_CAMS = ['close', 'wide', 'low'];
export const VCALL = { people: [2, 6], items: 40, events: 24 };

// ── builders ──
const S = (maxLength, extra = {}) => ({ type: 'string', maxLength, ...extra });
const N = (minimum, maximum, extra = {}) => ({ type: 'number', minimum, maximum, ...extra });
const I = (minimum, maximum, extra = {}) => ({ type: 'integer', minimum, maximum, ...extra });
const E = (list, extra = {}) => ({ enum: list, ...extra });
const B = { type: 'boolean' };
const R = (name) => ({ $ref: `#/$defs/${name}` });
const O = (properties, required = [], extra = {}) => ({ type: 'object', additionalProperties: false, required, properties, ...extra });
const A = (items, maxItems, minItems = 0, extra = {}) => ({ type: 'array', items, minItems, maxItems, ...extra });
const ONE = (...oneOf) => ({ oneOf });
// a spoken line's delivery (DELIVERY): every field optional, so a line without them plays and voices as before
const DLV = {
  how: E(DELIVERY, { description: 'how it is said: warm, tease, deadpan, urgent, angry, shout, scared, hushed, hesitant, sad, smug' }),
  pre: N(0, 1.2, { description: 'an authored beat before the line, seconds (the sincere pivot after a joke: 0.6 to 0.8)' }),
  post: N(0, 1.2, { description: 'an authored beat after the line, seconds (after a reveal: 0.8 to 1.2)' }),
  overlap: { ...B, description: 'a reply of 4 words or fewer that may start just before the last line ends (a cut-in)' },
  cut: N(0.3, 0.95, { description: "an interruption: the next speaker cuts in once this share of the line is said ('The more you buy, the more you...' / 'Stop.'); the next line is the one that interrupts" })
};

// fields every step can carry (missions/README.md "Fields every step can carry"), the during list added per step
const COMMON = {
  music: R('music'), id: R('stepId'), if: R('cond'), checkpoint: B, at: N(0, 600, { description: 'a side step only (during, do): seconds in' }), after: R('set'), goto: R('stepId'), end: B, persist: B, until: R('stepId'),
  // (Goonstown C2: a side step that waits for its ride's set-piece moment: the Hyde Street Jump's take-off, landing, wreck, the gate shut)
  on: E(['crest', 'jump', 'landed', 'wreck', 'gate', 'screen'], { description: "a side step only: it starts at its ride's set-piece moment (crest, jump, landed, wreck, gate; screen: the car's screen has changed, the ride held at the wheel until it is done)" }),
  backdrop: O({ place: R('placeRef'), text: R('label'), sub: R('line'), color: R('colour') })
};
// (the action layer's moment as a step starts, on the steps a set piece is made of; cam on the car steps: $defs say what)
const FX = { sting: R('sting'), shake: R('shake'), slowmo: R('slowmo') }, FXCAR = { ...FX, cam: R('stepCam') };
const fx = (kinds, steps) => { for (const k of kinds) Object.assign(steps[k].properties, ['drive', 'stops', 'pursuit', 'tail', 'tow'].includes(k) ? FXCAR : FX); return steps; };
const step = (type, props, required = []) => O({ type: { const: type }, ...COMMON, during: A(R('sideStep'), 6), ...props }, ['type', ...required]);
const camRef = R('camRef');
// a set (Mog City's runner: wagmi/storyrun/sets.js): a cutscene staged in a room or a closed exterior of its own, drawn
// in place of the street as Mog City's opening draws Mr. Big's study, its people stood in it (x right, z toward the way
// in, metres from its middle; the hero by his id too), so nobody is on a street with the traffic
// (stage: an arena's stage from the floor, the deck at -z, the house's seats facing it from +z, the set's sign on its
// screen; office-<look>: a video call's offices as rooms of their own, a home kitchen's island in office-kitchen)
// (Hotel Week's rooms, 30 Nov: the places crew's, Mog City wagmi/storyrun/rooms-hw.js; HotelWeek/PLACES.md)
export const HW_ROOMS = ['hotel-lobby', 'hotel-elevator', 'hotel-hallway-14', 'room-1412', 'room-1413', 'reyes-market', 'noodle-counter', 'city-hall-rotunda',
  'glass-house-reception', 'hospital-room', 'bakery', 'jake-kitchen', 'body-shop-booth', 'cold-storage-office'];
export const SET_ROOMS = ['bank-office', 'school', 'hideout', 'pizzeria', 'apartment', 'garage', 'steps', 'park', 'lobby', 'plaza', 'alley', 'stage',
  ...VCALL_OFFICES.filter((o) => o !== 'hideout').map((o) => 'office-' + o), ...HW_ROOMS];
// Hotel Week's interiors (Mog City wagmi/storyrun/rooms.js, the places crew): a set's `interior` names the room it
// wants; an engine that has not got that room draws the set's `room`, which is always one of SET_ROOMS (the fallback)
export const HW_INTERIORS = ['hotel-room', 'hotel-lobby', 'hotel-bar', 'hotel-corridor', 'market', 'flower-shop', 'noodle-counter',
  'station', 'restaurant', 'glass-house', 'body-shop', 'paint-booth', 'hospital-room', 'hearing-room', 'rotunda', 'bakery', 'clinic',
  'office', 'kitchen', 'night-bus', 'cold-storage',
  // (Goonstown: Jensen Wong's garage under the Mega Corp tower, Mog City rooms-hw.js 'mega-garage')
  'car-garage'];
export const SET_POSES = ['idle', 'talk', 'phone', 'arms', 'argue', 'shrug', 'wave', 'cheer', 'drink', 'leanBar', 'sit', 'sitTalk', 'kneel', 'crouch', 'walk', 'walkCool', 'jog'];
const XZ = A(N(-30, 30), 2, 2);
const setPersonProps = {
  who: R('beingRef'), at: XZ, face: ONE(R('slug'), N(-360, 360)), pose: E(SET_POSES), seat: N(0, 1.2), y: N(-1, 1), k: N(0, 1), hidden: B,
  walk: O({ to: XZ, secs: N(0.5, 12), after: N(0, 30), clip: E(['walk', 'walkCool', 'walkHeavy', 'jog']), then: E(SET_POSES) }, ['to']),
  hug: { ...R('slug'), description: 'both arms round this person (in the same set)' },
  hold: O({ who: R('slug'), side: E(['L', 'R']), their: E(['L', 'R']), k: N(0, 1) }, ['who'], { description: "a hand in this person's hand" }),
  hand: O({ side: E(['L', 'R']), at: A(N(-2, 2.5), 3, 3), k: N(0, 1) }, ['at'], { description: 'a hand to a point of their own: [right, up, fwd] m from their feet (a phone held up to look at)' }),
  // (Goonstown C4: the capture beat: a masked person's mask, paint and beanie off for good, Mog City sets.js/wardrobe.js)
  unmask: { type: 'boolean', description: 'takes this person\'s mask, face paint and beanie off for good (Goonstown C4, the capture)' },
  prop: E(['phone', 'walkie'], { description: 'a thing in the right hand' }), look: { ...R('slug'), description: "where their eyes go: 'lens' (into the camera), 'prop', or someone in the set" }
};
const setDef = O({ room: E(SET_ROOMS), interior: E(HW_INTERIORS, { description: "Hotel Week: the room it is (Mog City rooms.js); an engine without it draws `room`" }), light: E(['day', 'golden', 'night']), sign: S(40), people: A(O(setPersonProps, ['who', 'at']), 7),
  house: E(['calm', 'up'], { description: "stage only: the house, calm (standing and watching, a phone up here and there) or up (on its feet and cheering, the phones up)" }),
  screens: E(['figure', 'sign'], { description: "stage only: the side screens, a stand-in figure under LIVE (figure, the default) or the set's sign" }),
  // (Hotel Week's rooms, Mog City rooms-hw.js: the clock in the window (time, day, weather) and the room's state that night)
  time: S(5, { pattern: '^[0-2][0-9]:[0-5][0-9]$', description: "the hour through the room's windows ('19:30')" }), day: I(1, 7), night: I(1, 7), weather: E(['clear', 'fog', 'rain', 'overcast']),
  bar: E(['low']), floor: I(1, 40), ultrasound: ONE(E(['desk', 'tv', 'fridge']), B), ...Object.fromEntries(['dnd', 'usb', 'tv', 'chain', 'water', 'note', 'laptop', 'controller', 'suitcaseOpen', 'mussed',
    'groceries', 'shuttered', 'after', 'victor', 'bill', 'dinner', 'drink', 'tray', 'chair', 'card', 'ringing'].map((k) => [k, B])) }, ['room'],
  { description: "a set: the room (or closed exterior) the cutscene is staged in, its light (else the mission's time), its people and where they stand" });
const setAct = A(O(setPersonProps, ['who']), 7, 0, { description: "a shot's changes to its set's people as it starts: where they stand, whom they face, their pose, a walk, a hug" });
// a river bridge's leaves (a bridge step's, a cutscene's cue)
const BRIDGE_CUE = {
  at: { ...R('placeRef'), description: 'the river bridge nearest this place' }, to: N(0, 80, { description: 'degrees (70 when left out; 0 brings it down)' }),
  dur: N(0.2, 60, { description: 's to get there (8)' }), delay: N(0, 60), ease: E(['inOut', 'out', 'linear'])
};
// (Mog City mandi-props: the story props, by kind, and where one goes: a place, beside a person, on a car (her own rides
// with it), in a hand)
export const PROP_KINDS = ['duck', 'duffel', 'duffel-open', 'sponge', 'bucket', 'jacket', 'jacket-folded', 'suds', 'slip'];
const PROP_AT = ONE(R('placeRef'),
  O({ rel: S(40, { pattern: '^(player|[a-z0-9][a-z0-9-]{0,39})$' }), fwd: N(-20, 20), right: N(-20, 20), up: N(-5, 5) }, ['rel']),
  O({ car: S(48), part: E(['hood', 'roof', 'trunk', 'seat', 'side']), side: E([1, -1]), along: N(-6, 6), across: N(-3, 3) }, ['car']),
  O({ hold: S(40, { pattern: '^(player|[a-z0-9][a-z0-9-]{0,39})$' }), hand: E(['right', 'left']), fwd: N(-1, 1), right: N(-1, 1), up: N(-1, 1) }, ['hold']));
const SHOT_PROP = O({ id: R('slug'), kind: E(PROP_KINDS), swap: E(PROP_KINDS), at: PROP_AT, heading: N(-360, 360), scale: N(0.2, 5), number: S(3), remove: B, drop: B }, ['id']);
const SHOT_FLOTILLA = O({ id: R('slug'), at: R('placeRef'), count: I(1, 1200), length: N(8, 200), width: N(3, 60), speed: N(0, 3), flow: E([1, -1]), scale: N(0.5, 4),
  pour: N(0, 8), from: R('slug'), remove: B, number: S(3) }, ['id']);
// a cutscene shot: `say` + `line` is a cast member's spoken line under the shot (a subtitle until its clip is ready)
// (or, with no cam, a shot by its grammar: frame, on whom, at whom; the engine works the lens out from where they stand)
const shot = O({ music: R('music'), sting: R('sting'), cam: camRef, to: camRef, look: camRef, lookTo: camRef, dur: N(0.5, 12), fov: N(20, 90), sub: R('line'), say: R('castRef'), line: R('speech'), caption: R('label'), act: setAct, ...DLV,
  lines: A(R('spoken'), 4, 2, { description: 'an exchange played in this one shot, in place of say + line: 2 to 4 lines, the speakers alternating (a two-shot or an over-the-shoulder)' }),
  frame: E(FRAMES, { description: "the shot by its grammar, in place of cam: ots (over on's shoulder onto at), close (on's face), push (pushing in on on's face), react (a quick close-up of on's reaction), two (on and at together), low (a low hero angle on on), wide (high and wide over on)" }),
  on: { ...R('slug'), description: "a frame's subject: a cast id with a body on the street, or 'player'" }, at: { ...R('slug'), description: "a frame's other person (ots: whom we look at over on's shoulder; two: who is with on)" },
  // (Mog City mandi-props, 28 Nov: props and the duck flotilla set as the shot starts, a lens move, a lens inside a car.
  // An engine without them ignores the fields and plays the shot as before)
  props: A(SHOT_PROP, 4, 0, { description: "props set as the shot starts (Mog City's storyrun/props.js): { id, kind, at, heading, scale } puts one down; { id, swap } turns it into another kind; { id, at } moves it; { id, drop } leaves a held one on the ground; { id, remove } takes it away" }),
  flotilla: A(SHOT_FLOTILLA, 1, 0, { description: 'the race ducks laid on the river nearest at, drifting downstream (pour: s they take to go in)' }),
  move: E(['push', 'pull', 'orbit', 'crane', 'drop', 'drift', 'track'], { description: 'the lens moves through the shot' }), amount: N(-360, 360, { description: "the move's size: a share of the way for push/pull, degrees for orbit, metres for the rest" }),
  inside: { ...B, description: 'the lens may be inside a car (an insert into a bag on its seat)' }, warm: B,
  // (Mog City, 29 Nov: a lens carried along with the hero as he moves, a cutscene's board walk)
  follow: { ...B, description: 'the lens and its look follow the hero as he moves through the shot (a walk)' } }, []);
// a choice's fields: a choice step, or the choice at the end of an answered call (call.choice)
const CHOICE = {
  prompt: S(120), who: R('castRef'), timeout: N(3, 30), default: ONE(I(0, 3), { type: 'null' }), defaultText: S(80),
  options: A(O({ text: S(80), set: R('set'), reply: R('speech'), goto: R('stepId'), value: R('slug'), label: S(24) }, ['text']), 4, 2),
  silenceReply: R('speech'), silenceValue: R('slug'), silenceLabel: S(24), fork: S(8, { pattern: '^[A-Z0-9]{1,8}$' }), flag: R('flag')
};

const actEndCard = O({
  title: R('label'), heading: R('label'), stats: A(O({ label: S(24), value: S(24) }, ['label', 'value']), 6),
  story: A(R('line'), 4), quote: O({ text: R('line'), by: R('castRef'), tag: R('slug'), missing: R('line') }, ['text']),
  meter: R('slug'), minSecs: N(0, 12), signed: S(40),
  next: O({ kicker: S(24), text: S(80), sub: R('line'), at: N(0, 1000), secs: N(1, 8) }, ['text']),
  cliff: O({ kicker: S(24), text: S(80), sub: R('line') }, ['text'], { description: "the act's cliffhanger: after its end card, a hard cut to black and the hook into the next act in red ('THE VAULT WAS EMPTY')" })
});

// (Hotel Week: a line said on a ride, in turn as it drives: its pause is the silence before it, its favor goes in the log)
const TALK_LINE = O({ who: R('castRef'), text: R('speech'), secs: N(0.5, 20), ...DLV, pause: N(0, 6), favor: O({ id: R('slug'), label: S(60), verb: E(['carry', 'hold', 'honk', 'drive', 'wait']) }, ['id']),
  shoot: { ...B, description: 'Goonstown: the passenger gunner fires once as the line ends (a ride with a gunner)' },
  after: E(['crest', 'jump', 'landed', 'wreck', 'gate'], { description: "Goonstown C2: the line waits for its ride's set-piece moment" }),
  screen: S(48, { description: "Goonstown C2: the car's screen changes to these words as the line ends (a close insert on it)" }) }, ['who', 'text']);
// (Goonstown V2.2 Act II: a taunt's fields, its lines, the goose chase's stop; the nested rampage and fight are the
// steps' own fields, checked by Mog City's pack check (act2-rules.js gooseErrors))
const TAUNT_LINE = R('tauntLine');
const TAUNT_FIELDS = { caller: E(TAUNT_CALLERS), who: E(['Whiteout', 'Rocky', 'Stitch']), reader: E(['Whiteout', 'Rocky', 'Stitch']), from: S(32), order: E(['lines']),
  lines: A(TAUNT_LINE, 8), rule: O({ text: S(300), secs: N(20, 600), timer: N(20, 600), label: S(24), flag: R('flag'), timeout: A(TAUNT_LINE, 4) }, ['text']),
  dana: O({ text: S(300), clue: E(DANA_CLUES), points: S(64) }, ['text']), danaLine: ONE(S(300), O({ text: S(300) }, ['text'])), danaFace: B,
  clues: A(O({ kind: E(CLUE_KINDS), at: N(0, 120), gain: N(0, 0.12), text: S(80) }, ['kind']), 6), layers: A(E(TAUNT_LAYERS), 4),
  office: E(VCALL_OFFICES), light: E(['day', 'golden', 'night']), ring: N(1.2, 4), big: B, bigSecs: N(0, 30), overSet: B, set: R('set') };
const GOOSE_OPEN = O({}, [], { additionalProperties: true });
const GOOSE_STOP_FIELDS = { id: R('slug'), to: R('placeRef'), name: S(64), play: E(GOOSE_PLAYS), lead: E(['doug', 'dana']), wrong: B, radio: A(TAUNT_LINE, 8), secs: N(20, 240), drive: B,
  objective: R('objective'), radius: N(3, 60), stopAtEnd: B, rampage: GOOSE_OPEN, fight: GOOSE_OPEN, puzzle: R('goosePuzzle'),
  taunt: R('tauntCall'), tauntAt: E(['before', 'after']), card: ONE({ const: false }, O({ reveal: B, at: R('placeRef'), on: E(['kerb', 'hood', 'ground']) })),
  news: S(120), newsLine: B, anchor: ONE(S(300), { type: 'null' }), after: A(TAUNT_LINE, 8),
  outcomes: O({}, [], { additionalProperties: O({ flags: A(S(48), 8), meters: O({}, [], { additionalProperties: N(-10, 10) }) }) }) };
// (the $defs of Act II's steps)
const ACT2_DEFS = {
  tauntLine: O({ who: R('castRef'), text: S(300), radio: B, phone: B }, ['who', 'text']),
  tauntCall: O(TAUNT_FIELDS),
  gooseItem: ONE(R('tauntLine'), O({ taunt: R('tauntCall') }, ['taunt']), O({ register: O({ text: S(120), secs: N(1, 8) }, ['text']) }, ['register']), O({ deadline: O({ secs: N(20, 1800), flag: R('flag') }, ['secs']) }, ['deadline'])),
  goosePuzzle: O({ prompt: S(80), timeout: N(0, 60), words: A(S(24), 8), taunt: R('tauntCall'),
    options: A(O({ text: S(80), to: R('placeRef'), from: E(['doug', 'dana']) }, ['text', 'from']), 4, 2), rightLine: R('tauntLine'), wrongLine: R('tauntLine'),
    replay: O({ words: A(S(24), 8), need: A(S(24), 4), secs: N(4, 30), wordSecs: N(0.2, 2), lead: N(0, 4), chimeAfter: N(0, 3), gain: N(0, 0.2) }, [], { description: 'M09.puzzle: the recorded call replayed, its word chips and the SOUND chip (the chime: tapped sets chimeFound)' }),
    after: A(R('gooseItem'), 16), branch: O({ A: A(R('gooseItem'), 24), B: A(R('gooseItem'), 24) }, ['A', 'B']), join: A(R('gooseItem'), 12) }, ['options']),
  gooseStopOver: O(GOOSE_STOP_FIELDS, [], { description: "laid over a goose-chase stop once M09.puzzle's branch is known (A: the chime found)" }),
  gooseStop: O({ ...GOOSE_STOP_FIELDS, byBranch: O({ A: R('gooseStopOver'), B: R('gooseStopOver') }) }, ['play']),
};
const STEPS = fx(['drive', 'stops', 'pursuit', 'tail', 'tow', 'timer', 'fight', 'roadblock', 'cutscene', 'call', 'say', 'search', 'transition', 'robotaxi', 'ridealong'], {
  drive: step('drive', { to: ONE(R('placeRef'), A(R('placeRef'), 6, 1)), radius: N(3, 60), stop: B, objective: R('objective'), bonus: N(0, 600), flag: R('flag'), uTurns: B, snap: B,
    stopTimer: ONE(B, R('slug'), { description: "on arrival, stop a running timer by its name (true: every one): the clock beaten" }) }, ['to']),
  stops: step('stops', { stops: A(R('stopRef'), 8, 1), radius: N(3, 60), objective: R('objective') }, ['stops']),
  walk: step('walk', { to: R('placeRef'), radius: N(1, 20), leaveCar: B, enterCar: B, beam: B, objective: R('objective') }, ['to']),
  // the story's horse (its `horse`): mount where he stands saddled (`at`: stood there first, on the place's footpath side;
  // the hero drives up, gets out and climbs up, F), ride to a place as a drive is driven (a horse's pace: a trot, a gallop
  // on Shift; the streets either way, as a man walks them), dismount. Driving again after a ride needs the dismount first
  mount: step('mount', { at: R('placeRef'), objective: R('objective'), quick: { ...B, description: 'up into the saddle at once (a scene that wants him up there)' },
    arm: E(['bat', 'bottle'], { description: 'something in his hand for the blows from the saddle (J)' }) }),
  ride: step('ride', { to: ONE(R('placeRef'), A(R('placeRef'), 6, 1)), radius: N(3, 60), stop: B, objective: R('objective'), bonus: N(0, 600), flag: R('flag'),
    stopTimer: ONE(B, R('slug'), { description: "on arrival, stop a running timer by its name (true: every one)" }) }, ['to']),
  dismount: step('dismount', { objective: R('objective'), quick: { ...B, description: 'down at once' } }),
  pursuit: step('pursuit', {
    count: R('value'), level: I(1, 5), kind: E(['crew', 'police']), goal: E(['lose', 'reach', 'escort']), to: R('placeRef'), radius: N(3, 60),
    los: N(0, 20), roles: A(E(['chaser', 'cutter', 'pacer', 'blocker']), 6), until: N(5, 600), loseDist: N(40, 400), loseTime: N(1, 30),
    behind: N(40, 120, { description: 'a chase to a place from a standing car: m back the first car sets out (80 when left out); nearer is more pressure' }),
    alert: R('label'), peelText: R('label'), objective: R('objective'), bonus: N(0, 600), flag: R('flag'),
    name: S(40, { description: "who is on him, the chase alert's title (\"Ruben's divers\"); Police for police when left out" })
  }, ['goal']),
  // a mission timer, by name: it runs across the steps after it (a drive, a call, a search...) until a timer step stops
  // it, a drive's stopTimer beats it, or it runs out: hard fails the mission (MISSION FAILED, Retry), soft costs its set
  // (money off the meter) and runs on as LATE. Several may run; the HUD shows the soonest, its last 10 s red and ticking.
  // { name, add } puts seconds on a running one (negative: takes them off; the clock tightens)
  timer: step('timer', { name: R('slug'), seconds: R('value'), label: S(16), fail: E(['hard', 'soft']), flag: R('flag'), why: R('line'), set: R('set'), lateLabel: S(16), stop: B,
    add: N(-600, 600, { description: 'with a name and no seconds: seconds onto that running timer (negative takes them off)' }) }),
  call: step('call', {
    who: R('castRef'), role: S(40), ring: N(2, 20), lines: A(R('spoken'), 40), answer: R('set'), decline: R('set'),
    // the car phone (Mog City's): it answers itself, talks only while the hero is at the wheel (on hold when he gets out,
    // with the hold lines), plays its extra blocks while the leg it rides on lasts, and wraps up when that leg ends
    auto: { ...B, description: 'answers itself (no ring, no decline): a call the hero always takes, on the car phone' },
    video: O({ office: E(VCALL_OFFICES), blur: B, light: E(['day', 'golden', 'night']) }, ['office'], { description: "a car-phone call as a video call: the caller in their office, on webcam, in a small picture at the top of the screen while it talks (auto or inCar; the caller has a body)" }),
    inCar: { ...B, description: 'talks only while the hero is in a car; on foot it holds (hold.pause), back in it resumes (hold.resume)' },
    extra: A(A(R('spoken'), 12, 1), 8, 0, { description: 'more talk, block by block, after the lines and while the step it rides on still runs (a long drive)' }),
    wrap: A(R('spoken'), 6, 0, { description: 'when the step it rides on ends (he arrived), the line being said finishes, then these, then the call ends' }),
    hold: O({ pause: A(R('spoken'), 2), resume: A(R('spoken'), 2) }, [], { description: 'inCar: what is said when he gets out, and when he is back at the wheel' }),
    react: O(Object.fromEntries(REACT_POOLS.map((k) => [k, A(ONE(R('spoken'), A(R('spoken'), 4, 2)), 3, 2)])), [], { description: 'what the caller says when the player does this while the call talks (tooClose: on the bumper of who he tails; hit: a crash; lost: off the route or the target lost; spotted: seen again): 2 or 3 variants each, one at a time, never twice in 7 s. A variant is one line, or an exchange of 2 to 4 ([{ caller }, { hero }])' }),
    span: I(1, 6, { description: "the car phone: the call goes on over the next span steps (the legs of a long drive, a tail, a chase), its extra blocks and all, and wraps when the last of them ends, instead of at the end of the step it rides on; a cutscene, the mission's end or the next call still end it (the next call after its wrap)" }),
    register: E(CALL_REGISTERS, { description: 'how the call is said: normal, whisper (they are hiding), fast (a chase: tight gaps)' }),
    voicemail: O({ text: R('speech'), secs: N(0.5, 20), from: R('castRef'), flag: R('flag'), set: R('set') }, ['text']),
    outgoing: B, pickup: B, tag: R('slug'), duck: B, carry: B,
    interrupts: { ...B, description: "call waiting: ringing while a car-phone call is on, it comes up as a second card (CALL WAITING); answered, the live call holds (its hold.pause line), this one is said, then the live one resumes (its hold.resume line) where it was; declined, its voicemail" },
    choice: O(CHOICE, ['prompt', 'options'], { description: 'a timed choice when the call is answered, after its lines' })
  }, ['who']),
  voicemail: step('voicemail', { who: R('castRef'), role: S(40), text: R('speech'), secs: N(0.5, 20), time: R('clock'), set: R('set') }, ['who', 'text']),
  voicenote: step('voicenote', { who: R('castRef'), role: S(40), text: R('speech'), secs: N(0.5, 20), time: R('clock'), set: R('set') }, ['who', 'text']),
  choice: step('choice', CHOICE, ['prompt', 'options']),
  cutscene: step('cutscene', { shots: A(shot, 12, 1), place: R('placeRef'), set: setDef,
    // (Mog City, 29 Nov: Mandi's Revenge's opening walk to the Kastell)
    board: O({ back: N(2, 30), side: N(-3, 3), speed: N(0.6, 3), after: N(0, 6), hold: N(0, 6) }, [], { description: "the hero starts on foot back m behind the car, in line with its driver's door, and walks to it and gets in under the shots (speed m/s); the step ends with him at the wheel" }),
    bridge: O(BRIDGE_CUE, ['at'], { description: "a river bridge rising under the shots (Chicago's bascules, Mog City cities/sf/js/bascule.js): the leaves of the bridge nearest `at` to `to` degrees over `dur` s" }) }, ['shots']),
  // a river bridge (Chicago's bascules in a hometown story on Mog City's engine; another town has none and it passes): the
  // bridge nearest `at` raised to `to` degrees (0: down) over `dur` s, its gates down first and the city's cars held at
  // them. With `near` it is a set piece: it waits for the hero to come within near m (and for the car he tails to be over
  // it), then the bells, its `do` side steps (the lines over it) and the leaves, timed to be up when he gets there; the
  // city's cars kept off it till he is over. `jump`: the hero shot as his car leaves the rising leaf (slow motion, the lens
  // to the side of the gap); 10 to 15 degrees is a car's jump, steeper cannot be driven. It never holds the story up
  // unless `wait`
  bridge: step('bridge', { ...BRIDGE_CUE,
    near: N(20, 600, { description: 'm: it rises once the hero is this near it (and the car he tails is over it)' }),
    jump: ONE(B, O({ scale: N(0.12, 0.9, { description: "slow motion's share of real time over the gap" }), side: E(['left', 'right'], { description: "the lens's side of his way" }),
      track: { ...B, description: 'the lens flies alongside the car (the default), or stands where it left the leaf (false)' },
      ahead: N(-30, 60, { description: "m along his way from the car (behind it when negative)" }), out: N(4, 60, { description: 'm out to the side' }), up: N(-4, 20, { description: "m over the lip's height (under it when negative)" }), fov: N(24, 80), lead: N(0, 20, { description: 'm ahead of the car the lens looks' }), key: N(0, 200, { description: "the light lent to the car for the shot (a black car at night reads only by it)" }), hold: N(0, 3, { description: 's held on the landing' }) }), { description: "the hero shot when his car leaves the rising leaf: true, or how it is framed" }),
    wait: { ...B, description: 'the story waits for the leaves (else it goes on as they rise)' },
    do: A(R('sideStep'), 6, 0, { description: 'side steps started as it rises: the lines over it' })
  }, ['at']),
  // a video call (VCALL_*): its people each in an office, its lines and the call's events between them, in order
  vcall: step('vcall', {
    title: S(40, { description: "the call's name in its top bar ('Q3 Board Sync')" }), layout: E(['grid', 'speaker'], { description: 'grid: equal tiles; speaker: whoever talks fills the stage, the rest in a strip' }),
    end: E(['leave', 'drop'], { description: 'how it ends: you leave the meeting, or the call drops' }),
    live: ONE(B, { const: 'wait' }, { description: "Mog City mandi-props: the call plays over the street while she drives or walks, on the phone in the corner (true: the steps after it start at once; 'wait': they wait for it). An engine without it plays the call full screen" }), time: E(['day', 'golden', 'night'], { description: "the light through every office's window (else the mission's time)" }),
    device: E(['laptop'], { description: "laptop: the call on the hero's laptop, full screen (a world whose calls are on its foldable phone, calls.style 'fold', still plays this one as a laptop call: an audition, a meeting at a desk)" }),
    people: A(O({
      who: { ...R('slug'), description: "a cast id with a body, or 'player'" }, office: E(VCALL_OFFICES, { description: "the office they sit in: exec (a corner office, the skyline), startup (an open-plan loft), backstage (a stage manager's room), boardroom (the long table), kitchen (a home kitchen), study (walnut and books, Mr. Big's), van (a broadcast van's back), greenroom (an arena's green room); away from a desk: truck (a food truck's kitchen), diner (a diner booth), lot (a lot out back, a loading dock), green (a lawn by a station, a bench), car (a car's front seat), house (row one of an arena's seats). The tile's sub says where they are, so it names the office drawn behind them" }),
      label: S(24, { description: 'the name on their tile (else the cast name)' }), sub: S(32, { description: 'a second line on the tag: a title or a company (invented names only)' }),
      blur: { ...B, description: 'background blur on from the start' }, muted: { ...B, description: 'starts muted (the red mic): their lines are heard by nobody until they unmute' },
      late: { ...B, description: 'not in the call at the start: their tile reads Waiting to join until a join event' }, light: E(['day', 'golden', 'night']), cam: E(VCALL_CAMS, { description: "the webcam's framing: close (head and shoulders), wide (down to the desk), low (a laptop below the eyes)" })
    }, ['who', 'office']), VCALL.people[1], VCALL.people[0]),
    lines: A({ oneOf: [
      O({ who: { ...R('slug'), description: "one of the call's people (or 'player')" }, line: R('speech'), ...DLV, cut: N(0.3, 0.95, { description: 'cut into: the next speaker talks over it once this share of it is said' }), muted: { ...B, description: 'said on mute: their mouth moves, nobody hears it, the subtitle reads (muted)' } }, ['who', 'line']),
      O({ do: E(VCALL_EVENTS), who: R('slug'), secs: N(0.2, 4, { description: 'wait only: seconds of nothing' }),
        slide: O({ title: S(48), lines: A(S(64), 4), big: S(12, { description: 'a big number or word' }) }, [], { description: 'share only: the slide on the stage' }) }, ['do'])
    ] }, VCALL.items, 1, { description: "the call in order: spoken lines ({ who, line, how, pre, post, overlap, cut, muted }) and the call's events ({ do, who, slide, secs })" })
  }, ['people', 'lines']),
  place: step('place', { at: R('placeRef'), time: E(TIMES), bonus: N(0, 600) }, ['at']),
  set: step('set', { set: R('set') }, ['set']),
  say: step('say', { who: R('castRef'), text: R('speech'), secs: N(0.5, 12), wait: B, ...DLV }, ['who', 'text']),
  wait: step('wait', { secs: N(0, 30), call: { ...B, description: 'ends early once no call is live (a car phone wrapping up), secs at most' } }, ['secs']),
  goto: step('goto', { to: R('stepId') }, ['to']),
  end: step('end', { fail: R('line') }),
  label: step('label', { label: S(24) }, ['label']),
  transition: step('transition', { kicker: S(24), text: S(80), sub: R('line'), secs: N(1, 8), clock: R('clock'), at: N(0, 1000), time: E(TIMES), place: R('placeRef'), traffic: N(0, 1), set: R('set') }, ['text']),
  vignette: step('vignette', {
    place: R('placeRef'), color: R('colour'),
    shots: A(O({ dur: N(0.5, 12), text: S(120), sub: R('line'), caption: R('label'), say: R('castRef'), line: R('speech'), cam: camRef, to: camRef, look: camRef, lookTo: camRef, fov: N(20, 90), color: R('colour'), if: R('cond') }), 12, 1)
  }, ['shots']),
  wallet: step('wallet', { title: S(40), bills: A(O({ name: S(40), amount: N(0, 1e6), due: S(24) }, ['name', 'amount']), 6, 1), pop: N(1, 20) }, ['bills']),
  actEnd: step('actEnd', { ...actEndCard.properties }),
  comfort: step('comfort', {
    who: R('beingRef'), label: S(24), start: N(0, 1), refill: N(0, 0.5), fail: E(['hard', 'soft']), flag: R('flag'), why: R('line'), set: R('set'),
    drain: O({ brake: N(0, 1), lateral: N(0, 1), hit: N(0, 1), bump: N(0, 1), time: N(0, 0.2) }),
    lines: A(O({ below: N(0, 1), who: R('castRef'), text: R('speech') }, ['below', 'who', 'text']), 6)
  }, ['who']),
  tail: step('tail', {
    name: S(40), car: E(['lowered', 'sedan', 'suv']), stretch: N(0, 6, { description: "Mog City mandi-props: the car stretched this many metres at its waist (a limo)" }), color: R('colour'), route: A(R('placeRef'), 12, 2), ahead: N(20, 200), speed: N(3, 30),
    ring: N(10, 60), spotTime: N(1, 10), lostDist: N(60, 400), lostTime: N(3, 30), objective: R('objective')
  }, ['route']),
  // stealth (Mog City's own lookouts, Mission 2's: a cone on the ground each, yellow going red, a '?' filling to '!' over
  // the head; E from behind takes one down): its units stand on the pavement at their places, looking across the street
  // (or `heading`), sweeping, or walking `roam` m up and down the block. A step of its own with `to` (get there unseen)
  // or `secs` (stay unseen that long); with neither, a watch kept beside the steps after it
  stealth: step('stealth', {
    units: A(O({ '@': R('placeKey'), kind: E(['police', 'scout']), roam: N(0, 200), radius: N(10, 80), heading: R('heading'),
      side: E([-1, 1], { description: "which pavement: -1 the kerb side of the place's lane (the default), 1 across the street" }), name: S(40, { description: "who saw him, on the SPOTTED! banner ('The lookout at the gate')" }) }, ['@']), 8, 1),
    to: { ...R('placeRef'), description: 'get here unseen (the step ends there)' }, secs: N(5, 300, { description: 'stay unseen this long (the step ends then)' }),
    mode: E(['walk', 'car'], { description: 'on foot (the default: he gets out) or at the wheel' }), objective: R('objective'), label: S(16),
    radius: N(1, 80), detect: N(0.5, 10), lightsOff: N(0, 1), call: N(1, 2), foot: N(0, 1),
    onDetect: ONE(E(['fail']), O({ goto: R('stepId') }, ['goto']), O({ set: R('set') }, ['set']), O({ pursuit: O({ count: R('value'), level: I(1, 5) }) }, ['pursuit']), { description: "seen: fail (the default: SPOTTED!, then MISSION FAILED), a set (it costs, and they look away a moment), a goto, or a pursuit to lose" }),
    why: R('line'), hint: R('label')
  }, ['units']),
  patrol: step('patrol', { count: I(1, 4), near: R('placeRef'), roam: N(50, 600), radius: N(10, 120), limit: N(5, 40), heat: N(0, 100), escalate: I(1, 6), pursuit: O({ count: R('value'), level: I(1, 5) }) }),
  // convoy: stay with a car to its place (an ally's car by its ally id, Carissa's; else one of the story's: lead / car in
  // a colour): it drives the route at its pace, slowing when he falls behind; keep within band [near, far] m (a bar:
  // WITH THEM, TOO CLOSE, TOO FAR); knocks into it are its damage (hp). The bar empty: hard fails, soft costs its set,
  // null only says so; wrecked fails
  convoy: step('convoy', {
    route: A(R('placeRef'), 12, 2), cars: I(1, 8), lead: E(['hearse', 'van', 'sedan', 'suv']), speed: N(3, 20), gap: N(6, 40),
    band: A(N(2, 80), 2, 2), refill: N(0, 0.5), fail: ONE(E(['hard', 'soft']), { type: 'null' }), flag: R('flag'), label: S(24), objective: R('objective'),
    drain: N(0, 0.5), ally: { ...R('slug'), description: "an ally step's car (its ally id), taken on from where it stopped" }, name: S(40), who: R('castRef'),
    car: S(48, { pattern: '^(sedan|suv|taxi|pickup|van|minivan|[a-z0-9][a-z0-9.-]{0,47})$' }), color: R('colour'), hp: N(20, 400), knock: N(0, 30), set: R('set'),
    why: R('line'), wreckWhy: R('line'), hitLine: R('line')
  }, ['route']),
  // ally: a friend's car driving itself through the city (Carissa's), from `from` (or where it last stopped) to a place, or
  // to wherever the hero is (to: "player": it arrives where he is). Its blue blip the whole way; out of his sight it makes
  // up time (secs: about how long it takes). A step of its own waits for it; in a step's during it drives while he plays.
  // out: its driver gets out beside it there. Its car stays where it stopped, for a convoy or a later ally step (ally id)
  ally: step('ally', {
    who: R('castRef'), ally: { ...R('slug'), description: "its car's id (default 'ally'): a later ally or convoy step takes the same car on" }, name: S(40),
    car: S(48, { pattern: '^(sedan|suv|taxi|pickup|van|minivan|[a-z0-9][a-z0-9.-]{0,47})$', description: "a city body or one of the pack's vehicles by id" }), color: R('colour'),
    from: R('placeRef'), to: ONE(R('placeRef'), { const: 'player' }), speed: N(4, 30), secs: N(10, 900), near: N(6, 60), out: B, objective: R('objective'), flag: R('flag')
  }, ['to']),
  trigger: step('trigger', {
    street: S(40), area: O({ '@': R('placeKey'), r: N(5, 200) }, ['@', 'r']), when: R('cond'), once: B, cue: S(16, { pattern: '^[a-z][a-z0-9-]{0,15}$', description: "a sound when it fires: one of Mog City's by name, or a walkie-talkie's: walkie (one beep), walkie2, walkie3" }),
    say: R('sayLine'), set: R('set'), flag: R('flag'), atStart: B, do: A(R('sideStep'), 6)
  }),
  beat: step('beat', { shot: O({ cam: camRef, look: camRef, to: camRef, lookTo: camRef, fov: N(20, 90) }, ['cam']), dur: N(0.5, 6), say: R('sayLine') }, ['shot']),
  // roadblock: cars parked across the street before `at`'s corner (police cruisers, or the crew's black cars, `crew` men
  // beside them); the GPS routes round it (r m), a ram at ramSpeed m/s (ram: false, never) knocks a car aside. With `to`, a
  // step of its own (get past it to there); without, it stays up beside the steps after it
  roadblock: step('roadblock', { at: R('placeRef'), r: N(6, 40), cars: I(1, 4), kind: E(['police', 'crew']), text: R('label'), to: R('placeRef'), crew: I(0, 4),
    ram: B, ramSpeed: N(5, 30), back: N(0, 40), objective: R('objective'), flag: R('flag') }, ['at']),
  // passenger: who gets in (board) and out (board: false). With from / to: pick them up at `from`, drive them to `to` (they
  // get out there unless drop: false) under their rules: a speed limit (limit mph, on the HUD; over it limitSecs s: hard
  // fails, soft costs its set) and their comfort (a comfort step's fields)
  passenger: step('passenger', { who: R('beingRef'), board: B, seat: E(['front', 'rear', 'rear-left']), from: R('placeRef'), to: R('placeRef'), secs: N(1, 8),
    limit: N(10, 120, { description: 'mph' }), limitSecs: N(0.5, 15), fail: E(['hard', 'soft']), why: R('line'), warn: R('line'), set: R('set'), flag: R('flag'), drop: B,
    objective: R('objective'), pickObjective: R('objective'), radius: N(3, 60),
    comfort: O({ label: S(24), start: N(0, 1), refill: N(0, 0.5), fail: E(['hard', 'soft']), flag: R('flag'), why: R('line'), set: R('set'),
      drain: O({ brake: N(0, 1), lateral: N(0, 1), hit: N(0, 1), bump: N(0, 1), time: N(0, 0.2) }),
      lines: A(O({ below: N(0, 1), who: R('castRef'), text: R('speech') }, ['below', 'who', 'text']), 6) }) }, ['who']),
  // a parked car (one of the story's): a city body in a colour or a pack vehicle by id, at the kerb `back` m short of
  // `at`'s corner, along its lane or `heading`; solid. { name, remove: true } takes it away
  car: step('car', { stretch: N(0, 6, { description: "Mog City mandi-props: the car stretched this many metres at its waist (a limo)" }), name: { ...R('slug'), description: 'what a later car step calls it, to take it away' }, car: S(48, { pattern: '^(sedan|suv|taxi|pickup|van|minivan|[a-z0-9][a-z0-9.-]{0,47})$' }), color: R('colour'), at: R('placeRef'), heading: R('heading'),
    back: N(0, 60), kerb: N(0, 8), remove: B }),
  // a street fight on foot (Mog City's W.combat): the hero against cast members with a body
  fight: step('fight', {
    enemies: A(R('castRef'), 8, 1, { description: 'who he fights: cast ids with a body (a seen person, never the hero); an id twice is two of them' }),
    arena: { ...R('placeRef'), description: 'where: he is put there on foot, the men come at him from ahead' },
    win: E(['ko-all', 'survive'], { description: 'ko-all: every man put down for good; survive: on his feet when the timer runs out' }),
    timer: N(10, 300, { description: 'seconds: ko-all within it (else failed), or how long to hold on (survive needs it)' }),
    rules: E(['lesson', 'full'], { description: 'lesson: forgiving, one man at a time, plain blows; full (default): feints, red kicks, a guessed counter whiffs' }),
    hp: N(40, 400, { description: "the hero's health (100)" }), objective: R('objective'), why: R('line'),
    // (Goonstown C3.4: a fight played as a climax: lines said in the middle of it at their second (never over each other),
    // and the climax's grammar: a slow-motion beat on each big hit and the last, the camera punched in on the blow)
    barks: A(O({ who: R('castRef'), text: R('speech'), ...DLV, at: N(0, 300, { description: 'seconds into the fight' }) }, ['who', 'text', 'at']), 12, 0, { description: 'Goonstown C3.4: lines said during the fight at their second (a taunt, a grunt of a line)' }),
    climax: B
  }, ['enemies', 'arena', 'win']),
  // a text message on the phone (Mog City's DMs): from a cast member, or a name ("Unknown number"); read, never voiced
  dm: step('dm', { from: R('castRef'), name: S(40), text: S(280), secs: N(2, 20), wait: B }, ['text']),
  // hold a key at a spot on foot (search the van, take a dropped phone): F held for secs inside the ring. on: 'ride' is
  // a search of the hero's own car (its trunk, a door's glovebox, under its hood) held at the car wherever he parked it,
  // following it; `at` is then where he drives it to (the route's target until he is there). Mog City's runner also
  // takes a search whose words name the car's trunk, boot or glovebox, or the car by name, as one; on: 'place' says not
  search: step('search', { at: R('placeRef'), label: S(40, { description: 'what holding does, lower case: "search the van", "search the trunk"' }), secs: N(0.3, 6), radius: N(1.5, 12), objective: R('objective'),
    on: E(['place', 'ride'], { description: "place (default): hold F at the place. ride: at the hero's own car (the mission's vehicle), wherever he parked it: its trunk, door or hood (part)" }),
    part: E(['trunk', 'door', 'hood'], { description: "with on: 'ride', which part of the car (trunk if left out; door for the glovebox, the seats or the door pockets)" }),
    // (the thing its words name, there: Mog City's runner parks a vehicle the objective names ('from his truck') at the
    // spot, its tailgate at the ring, or sets down a bag, case or crate; with no room, the objective says the place)
    prop: ONE({ const: false }, E(['pickup', 'van', 'minivan', 'suv', 'taxi', 'sedan', 'bag', 'case', 'crate'], { description: "the thing at the spot when the words don't say it plainly (the runner reads them: a truck is a pickup, a box a crate); false: nothing put there" })),
    // (Mog City's runner paints the vehicle it parks there this colour: guide.js propRide, runner.js placeProp d.propColor;
    // Mandi's Revenge's red coupe, 28 Nov. Grey when left out)
    propColor: R('colour') }, ['at', 'label']),
  // a tow (Mog City's runner): a car stands at the target place; the hero's wrecker (a ride with the tow ability) backs up
  // to its nose, F held at the wheel hooks it on the wheel-lift, then it is towed to `to` and let down there
  tow: step('tow', {
    target: { ...R('placeRef'), description: 'where the car to tow stands (on the kerb, a little before that corner): a drive place' },
    car: S(48, { pattern: '^(sedan|suv|taxi|pickup|van|minivan|[a-z0-9][a-z0-9.-]{0,47})$', description: "the car on the hook: a city body (sedan, suv, taxi, pickup, van, minivan; sedan if left out) or one of the pack's vehicles by id (its sheet: an ambulance is a van sheet with a livery)" }),
    color: R('colour'), name: S(40, { description: 'what it is called on screen, lower case: "the ambulance"' }),
    to: { ...R('placeRef'), description: 'where it is towed to and let down: a drive place' },
    radius: N(3, 60), secs: N(0.3, 6), objective: R('objective'), hookObjective: R('objective'), dropObjective: R('objective'), bonus: N(0, 600), flag: R('flag')
  }, ['target', 'to']),
  // one of Mog City's authored set pieces (MOGCITY_SCENES), as the shipped game plays it; mogcity-1 only
  scene: step('scene', { name: E(Object.keys(MOGCITY_SCENES), { description: Object.entries(MOGCITY_SCENES).map(([k, v]) => `${k}: ${v}`).join('; ') }), time: E(TIMES, { description: 'the time of day after it' }) }, ['name']),
  npc: step('npc', { who: R('beingRef'), at: ONE(R('placeRef'), O({ rel: { const: 'player' }, right: N(-20, 20), fwd: N(-20, 20) }, ['rel'], { description: "beside the player (the kerb is to the right), facing him" })), color: R('colour'), remove: R('slug'),
    push: E(['chair'], { description: 'a thing they wheel in front of them: chair (an executive chair in mahogany and oxblood leather, on castors), left where they stop' }),
    lanyard: { ...B, description: 'a pass on a lanyard round their neck' },
    walk: O({ right: N(-20, 20), fwd: N(-30, 30), secs: N(1, 20), after: N(0, 10) }, [], { description: "a walk as the step starts: from where they stand, fwd m along the player's heading and right m toward the kerb, over secs (a pushing pace), after s" }) }),
  // ── Hotel Week (HOTEL_STEPS; HotelWeek/CONTRACT.md, the engine crew's; HotelWeek/STATUS-story.md) ──
  // the launch countdown on the hero's phone, shown as every mission and night starts. at: the countdown now, which sets the
  // campaign clock (the countdown is the hours to the unlock); blend: s to sweep to it; glance: s the phone chip shows
  countdown: step('countdown', { at: S(9, { pattern: '^[0-9]{2,3}:[0-5][0-9]:[0-5][0-9]$', description: "the countdown now, 'HHH:MM:SS' ('160:00:00')" }),
    blend: N(0, 120), glance: N(0, 12), objective: R('objective') }, ['at']),
  // the world's clock moved on: the sky, the sun, the light, the street lamps and the traffic follow it. at: 'HH:MM' or
  // 'D3 HH:MM' (a time with no day never runs backwards); blend: s to sweep there (0: a cut); rate: game minutes a real
  // second from here, up to `to`; sky: the day's light (overcast, storm, clear, haze); fog: marine, haze, clear.
  // light: the story's own name for it (HotelWeek/CAMPAIGN.json lights), for the reader
  time: step('time', { at: S(8, { pattern: '^(D[1-8] )?[0-2][0-9]:[0-5][0-9]$' }), blend: N(0, 120), rate: N(0, 120), to: S(8, { pattern: '^(D[1-8] )?[0-2][0-9]:[0-5][0-9]$' }),
    sky: E(['overcast', 'storm', 'clear', 'haze']), fog: E(['marine', 'haze', 'clear']), wait: B, light: S(24, { pattern: '^[a-z0-9-]{1,24}$' }) }, ['at']),
  // the hero rides a driverless car (Driftline: white, a roof dome, no driver) as its passenger, from `from` by `via` and
  // its stops to `to`: it keeps the law (limit mph, red lights, signals) and the player steers it only through its app.
  // app: the choices the app offers (none: greyed out). chaser: the name of who chases it (a car of the pursuit's own
  // fleet). At `to` it stays at the kerb with its hazards on (and sees everything there) until a { dismiss } step.
  // talk: what is said on the ride (Mog City plays a police ride's talk; a taxi's is asked for: STATUS-story.md)
  robotaxi: step('robotaxi', { from: R('placeRef'), to: R('placeRef'), via: A(R('placeRef'), 6),
    stops: A(ONE(R('placeRef'), O({ at: R('placeRef'), secs: N(0, 60), exit: B, name: S(40), set: R('set') }, ['at'])), 4),
    limit: N(5, 45), view: E(['cabin', 'window', 'chase', 'street']), voice: S(40, { description: "a voice-only cast member's name (Driftline)" }),
    lines: { type: 'object', maxProperties: 12, propertyNames: R('slug'), additionalProperties: R('speech'), description: "the car's own lines by moment (start, red, ...)" },
    app: O({ destination: A(O({ label: S(40), to: R('placeRef'), goto: R('stepId') }, ['label', 'to']), 4),
      addStop: A(O({ label: S(40), at: R('placeRef'), secs: N(0, 60) }, ['label', 'at']), 4),
      reroute: ONE(O({ label: S(40), via: A(R('placeRef'), 4, 1) }, ['via']), A(O({ label: S(40), via: A(R('placeRef'), 4, 1) }, ['via']), 4, 1)),
      pullOver: B, lock: B, hazards: B }),
    chaser: S(40), chaserCar: S(48, { pattern: '^[a-z0-9-]{1,48}$', description: "the chaser's car: a vehicle of the pack's (its id) or an engine story model by its id (mercer-sedan, doug-sedan); none, the engine's chase car" }), chaserBack: N(20, 200), why: R('line'), arrive: B, exit: B, hazards: B, locked: B, seatHero: B, dismiss: B, wait: B,
    closure: { ...R('placeRef'), description: 'a street closed ahead: the long way round' },
    talk: A(TALK_LINE, 40), objective: R('objective'), flag: R('flag') }),
  // the hero in a driver's passenger seat (police passenger mode; Mog City's "ride" with a driver): the driver drives the
  // route keeping the law and talks (talk, in turn: a line's pause is the silence before it, its favor goes in the log).
  // nav: the player calls the turns; chaser: who is behind (a chase he is in); drink: a drink in the cup holder
  ridealong: step('ridealong', { driver: R('castRef'), car: S(48), color: R('colour'), from: R('placeRef'), route: A(R('placeRef'), 12, 1), limit: N(5, 60),
    view: E(['cabin', 'two', 'chase', 'street']), driveOff: B,
    talk: A(TALK_LINE, 60),
    favors: A(O({ id: R('slug'), label: S(60), verb: E(['carry', 'hold', 'honk', 'drive', 'wait']), filmedBy: S(60) }, ['id']), 6),
    chaser: S(40), chaserCar: S(48, { pattern: '^[a-z0-9-]{1,48}$', description: "the chaser's car: a vehicle of the pack's (its id) or an engine story model by its id (mercer-sedan, doug-sedan); none, the engine's chase car" }),
    // (Goonstown Phase C: the hero at the wheel with someone in the passenger seat; the car's screen words; a crew in more
    // than one car; the passenger gunner, who shoots their tyres, never a person)
    passenger: R('castRef'), screen: S(40), electric: B, chaserCars: A(S(48, { pattern: '^[a-z0-9-]{1,48}$' }), 4), chaserCount: N(1, 4), heat: N(1, 5),
    gunner: O({ auto: B, max: N(1, 30), every: N(1, 10), hp: N(10, 100),
      barks: A(O({ who: R('castRef'), text: R('speech'), ...DLV, on: E(['hit', 'wreck']) }, ['who', 'text']), 12, 0, { description: 'Goonstown C2: her lines on a hit or a wreck, never over the talk' }) }),
    // (Goonstown C2: a set piece the engine stages on this ride (its geometry is the engine's, by city): the Hyde Street Jump)
    lose: { ...B, description: 'false: the chasing crew cannot be lost (a set piece that ends at its place)' },
    setpiece: E(['hyde-jump'], { description: "Goonstown C2: the Hyde Street Jump: the van leads up Hyde, the crest at Filbert over a cable car, the Goon car's crash, the Pier 45 gate" }),
    insert: { ...B, description: 'false: no close insert on the car screen as its words wake' }, why: R('line'), nav: B, rain: B, drink: O({ prompt: S(80), dosed: B, flag: R('flag') }, ['prompt']), objective: R('objective'), flag: R('flag') }, ['driver', 'route']),
  // a favor for the driver: carry this (to a place), hold that, honk (after cue s), drive round the block (to), wait here.
  // The player does it; a stranger films it (filmedBy); it goes in the campaign's favor log (where: the street). A
  // newsReplay step plays the log back as news footage (the frame-up): title, line, only some ids, extra clips
  favor: step('favor', { id: S(32, { pattern: '^[a-z0-9][a-z0-9_-]{0,31}$' }), label: S(60), verb: E(['carry', 'hold', 'honk', 'drive', 'wait']), secs: N(1, 120), to: R('placeRef'),
    cue: N(0, 60), filmedBy: S(60), where: S(60), objective: R('objective'),
    newsReplay: { ...B, description: 'not a favor: the favor log played back, in order, as news footage (the frame-up)' }, title: S(40), line: S(120), only: A(R('slug'), 12),
    extra: A(O({ label: S(80), where: S(60), filmedBy: S(60) }, ['label']), 4) }),
  // the dose: input lag, the countdown's digits drifting, subtitles late and sometimes the wrong word, choices that move
  // under the thumb, the view swimming. level 0 ends it; secs: how long (else until the next impair); fade: s in. Reduced
  // motion (prefers-reduced-motion): no drift, swim or shuffle; the lag and the wrong words stay
  impair: step('impair', { level: N(0, 1), secs: N(0, 900), fade: N(0, 120) }, ['level']),
  // the nightly hotel loop, its beats in order: lobby, elevator, keycard, room, countdown, call, window. A beat with steps
  // plays them; without, the engine's own (the key card's chime, the countdown chip, the window: the clock swept to
  // windowTo). breaks: tonight's broken beat (all: no ritual at all); note: what breaks, in words
  ritual: step('ritual', { night: I(1, 7), breaks: E([...RITUAL_BEATS, 'all', 'none']), note: S(160),
    beats: O(Object.fromEntries(RITUAL_BEATS.map((k) => [k, A({ $ref: '#/$defs/step' }, 12)]))), windowTo: S(8, { pattern: '^(D[1-8] )?[0-2][0-9]:[0-5][0-9]$' }), windowBlend: N(0, 60),
    visitor: R('castRef'), caller: R('castRef'), objective: R('objective') }, ['night']),
  // the comment feed under the hero's post, stacking in on the phone (names and words invented)
  feed: step('feed', { title: S(80), comments: A(ONE(S(140), O({ user: S(24), text: S(140), likes: S(12) }, ['text'])), 40, 1), secs: N(1, 60), every: N(0.2, 5), wait: B,
    views: S(16), objective: R('objective') }, ['comments']),
  // a room's things, each looked at: a ring at the thing, its name, and the hero's line when he looks. need: looked at
  // before the step ends (no Mog City part yet: STATUS-story.md)
  explore: step('explore', { interior: E(HW_INTERIORS), items: A(O({ id: R('slug'), label: S(40), say: R('sayLine'), need: B }, ['id', 'label']), 16, 1),
    objective: R('objective') }, ['items']),
  // the Goon Squad rampage (Goonstown V2.1): a 3-6 s cut-in of the crew's act at the anchor (a Mog City site key: its
  // geometry is the city's, wagmi/storyrun/rampage.js RAMPAGE_SITES), handed off to the pursuit (the crew's cars the
  // pursuit's own, the Kastell on the aggressor profile), fail-forward: the outcome only sets flags and costs. car: the
  // crew's car (kastell); switchTo: the getaway they ditch it for when it is crashed (goon-blue, the blue Oaktown coupe;
  // false: none); lines at s into the event or at a moment (start, smash, mouth, switch, end); outcomes by name: flags and
  // meter costs; then: a pursuit played after it (the heat on the hero)
  // (V2.2: Act II's acts, R2-R5 and M07.polk: cars, the crew's cars in order (the lead first: R4's Ironbay truck and the
  // grey van); profile, the AI the lead drives by (jay: the aggressor; women: the phantom, lawful and uncatchable); gunner,
  // the passenger who shoots (Mandi); heat, Jake wanted (the HEAT meter); barks, the event's pools by name (far, near,
  // heat; recHold, recBreak: the record meter's); record, M07.polk's goal (a cumulative secs alongside the crew car's side
  // while Mandi films; flag set on success (polkClip), the success and fail lines); a line's `at` may be the cut-in's
  // shot by its id (glass, hi, fog, ram, market, chain, rip, train, wash ...))
  rampage: step('rampage', { anchor: S(64), act: E(RAMPAGE_ACTS), car: E(RAMPAGE_CARS), cars: A(E(RAMPAGE_CARS), 3, 1), switchTo: ONE(E(['kastell', 'goon-blue']), { const: false }),
    crew: A(R('castRef'), 4, 1), playAs: E(['jake', 'doug']), passenger: R('castRef'), gunner: R('castRef'), goal: E(RAMPAGE_GOALS), cap: N(20, 240), objective: R('objective'),
    profile: E(['jay', 'women']), heat: B, keepHeat: B, keepSet: B, pace: N(4, 20),
    lines: A(O({ who: R('castRef'), text: S(300), at: ONE(N(0, 240), S(24, { pattern: '^[a-z][a-z0-9-]{0,23}$' })), radio: B }, ['who', 'text']), 40),
    barks: O({}, [], { additionalProperties: A(O({ who: R('castRef'), text: S(300), radio: B }, ['who', 'text']), 8), description: 'the event\'s bark pools by name: far, near, heat (COVER and HEAT), recHold, recBreak (the record meter)' }),
    record: O({ secs: N(3, 30), side: E(['passenger', 'driver', 'either']), flag: R('flag'),
      success: A(O({ who: R('castRef'), text: S(300), radio: B }, ['who', 'text']), 6), fail: A(O({ who: R('castRef'), text: S(300), radio: B }, ['who', 'text']), 6) }, [], { description: "M07.polk's record goal: hold alongside the crew car's side for a cumulative secs while the passenger films; flag (polkClip) on success" }),
    outcomes: O({}, [], { additionalProperties: O({ flags: A(S(48), 8), meters: O({}, [], { additionalProperties: N(-10, 10) }), line: O({ who: R('castRef'), text: S(300) }, ['who', 'text']) }) }),
    afterMouth: N(0, 10), keepStore: B, then: O({ type: { const: 'pursuit' } }, ['type'], { additionalProperties: true }) }, ['anchor', 'act']),
  // ── Goonstown V2.2 Act II (ACT2_STEPS; Mog City act2-rules.js; held back from Create) ──
  // the women's taunt call: a FaceTime from Dana's phone taken over the screen, the women masked; the caller's lines, the
  // rule read aloud and its timer (fail-forward: a flag), Dana's ONE line, the faint clue layers under it (never under her)
  taunt: step('taunt', TAUNT_FIELDS),
  // Doug's goose chase: stops, each its own play (GOOSE_PLAYS), Doug's lead (wrong on purpose: the news flag) or Dana's
  // clue; a puzzle stop's replay (the chime tapped: chimeFound, BRANCH A; missed: BRANCH B) and its branch items; the
  // avocado calling card at each; fail-forward
  goosechase: step('goosechase', { stops: A(R('gooseStop'), 8, 1) }, ['stops']),
  // the avocado calling card at a place (on the kerb, a hood, the ground), its low close reveal
  card: step('card', { at: ONE(R('placeRef'), A(N(-100000, 100000), 2, 2)), on: E(['kerb', 'hood', 'ground']), y: N(-2, 5), reveal: B, out: A(N(-1, 1), 2, 2), keep: B, note: S(120) }),
  // the chime through 1412's wall: the FaceTime in the dark room, the chime on the phone and then through the wall
  // the women's entrance (C4): the Kastell parked in the dark ahead with the crew seated, then (leave) gone
  kastell: step('kastell', { crew: A(R('castRef'), 4), at: O({ rel: E(['player']), fwd: N(2, 40), right: N(-12, 12) }, ['rel']), leave: B, secs: N(0, 12) }),
  wallchime: step('wallchime', { time: S(8, { pattern: '^\\d{2}:\\d{2}$' }), day: N(1, 9), who: R('castRef'), lines: A(TAUNT_LINE, 8), at: N(0, 30), after: A(TAUNT_LINE, 6), black: B, hold: N(0, 10), jake: R('castRef'), night: B, reveal: B }),
});



// the opening's shots: a cutscene's (camera, a spoken line), plus the place card, a name card and the title
const openingShot = O({
  music: R('music'), sting: R('sting'), cam: camRef, to: camRef, look: camRef, lookTo: camRef, dur: N(0.5, 12), fov: N(20, 90), say: R('castRef'), line: R('speech'), sub: R('line'), ...DLV,
  lines: A(R('spoken'), 4, 2, { description: 'an exchange in this one shot, in place of say + line (2 to 4 lines, speakers alternating); each line counts toward the premise\'s lines' }),
  where: O({ name: R('label'), sub: R('label') }, ['name'], { description: "the place card (Mog City's 'Murray Hill' / 'E 37th St · Midtown · 5:45 PM'): the name of where we are, and under it the street, the part of town and the time" }),
  card: O({
    who: R('castRef'), role: S(60, { description: 'one line under the name: who they are to this story ("the fall guy", "the fixer running the auction")' }),
    is: E(['hero', 'antagonist', 'ally'], { description: "hero: the player (the pack's hero); antagonist: who is in their way; ally: one of up to 3 others who matter" })
  }, ['who', 'is'], { description: "a name card: the frame freezes on this person (the shot looks at them: look { rel: <who> }, or 'player' for the hero) and their name comes up with the role in their colour" }),
  title: { ...B, description: "the world's title in its own lockup over this shot (exactly one shot; the last is the usual place)" },
  set: { ...R('slug'), description: "the set this shot is in (one of the opening's sets); left out, the city" }, act: setAct
}, ['cam']);
const opening = O({
  place: { ...R('placeRef'), description: 'where the hero stands while it plays (on foot, by their car); the establishing shots look at the city around it' },
  time: E(TIMES, { description: "the time of day it plays at (Mission 1's when left out)" }),
  stage: A(O({
    who: R('beingRef'),
    at: ONE(R('placeRef'), O({ rel: { const: 'player' }, right: N(-30, 30), fwd: N(-30, 30) }, ['rel'])),
    heading: R('heading')
  }, ['who', 'at']), 6, 0, { description: 'who else is on the street for it, and where: every person a shot looks at or a card names, but the hero' }),
  sets: { type: 'object', maxProperties: 6, propertyNames: R('slug'), additionalProperties: setDef, description: "the opening's sets by name, for its shots' set: the people who matter each in a room of their own" },
  shots: A(openingShot, OPENING.shots, 4)
}, ['place', 'shots'], { description: `the world's opening, played once before Mission 1 (hold Space to skip): an establishing shot of the city with the place card first, a name card for the hero, the antagonist and up to ${OPENING.allies} others, the premise in ${OPENING.lines[0]} to ${OPENING.lines[1]} spoken lines, the title; ${OPENING.secs[0]} to ${OPENING.secs[1]} s in all` });

const mission = O({
  id: R('missionId'), title: S(48), vehicle: R('rideRef'), verbs: A(E(VERBS), 8, 0, { uniqueItems: true }),
  start: R('placeRef'), traffic: N(0, 1), stakes: R('line'), passLine: R('line'), note: R('line'), timerLine: S(80), label: S(24),
  time: ONE(E(TIMES), S(8, { pattern: '^(D[1-8] )?[0-2][0-9]:[0-5][0-9]$' }), { description: "the mission's time of day, pinned: held through its cutscenes and set pieces (left out: the act's timeline's, else the dressing's). Hotel Week: a clock time ('19:30', 'D3 19:30') on Mog City's campaign clock" }),
  weather: E(SKY_WEATHER, { description: "the weather round the camera for this mission (Mog City js/weather.js): drizzle, rain (a chase), mist (on the river), wind (the lakefront), clear; left out, the dressing's nightWeather at night (midnight), else clear" }),
  reward: R('set'), hiddenMeters: A(R('slug'), 4), next: R('missionId'), hidden: B, steps: A({ $ref: '#/$defs/step' }, LIMITS.steps, 1),
  // (Hotel Week: the day and the clock it starts at; the clock steps move it on. The sky follows the clock where the
  // engine has one, else the mission's time)
  clock: O({ rate: N(0, 120), sky: E(['overcast', 'storm', 'clear', 'haze']), fog: E(['marine', 'haze', 'clear']),
    day: I(1, 7), start: S(5, { pattern: '^[0-2][0-9]:[0-5][0-9]$' }), end: S(5, { pattern: '^[0-2][0-9]:[0-5][0-9]$' }), light: S(24, { pattern: '^[a-z0-9-]{1,24}$' }) }),
  card: ONE(E(['slam']), { const: false }, { description: "the mission's title card: slam (slammed in with a hit), false (none: its first cutscene titles it); a hometown story slams every one" }),
  medals: O(Object.fromEntries(['gold', 'silver', 'bronze'].map((k) => [k, O({ secs: N(10, 7200, { description: 'the time to beat, in seconds, from the mission\'s start' }), damage: N(0, 1000, { description: "the most damage: what the car takes (100 is a whole car's worth) and 3 a hit on foot; left out, any" }) }, ['secs'])])), [],
    { minProperties: 1, description: "the mission's medals (Mog City's MISSION PASSED card): gold, silver and bronze, each a time to beat and a damage to stay under; earned on a run from the mission's start, kept on the player's device" })
}, ['id', 'title', 'vehicle', 'start', 'steps']);

const voice = {
  type: 'object', additionalProperties: false, required: ['id', 'description'],
  description: 'A Kokoro-82M voice (storykit/voices/voice-design.js): one stock voice, or a blend of up to 3, then speed and pitch. An invented voice, never a recording or an imitation of a person.',
  properties: {
    id: S(60, { pattern: '^[a-z0-9-]{2,60}$', description: "the voice's id; the cast sheet's voice.id names the same" }),
    kokoro: E(Object.keys(KOKORO_VOICES), { description: 'one English stock voice (the base)' }),
    blend: { type: 'object', minProperties: 1, maxProperties: 3, propertyNames: E([...Object.keys(KOKORO_VOICES), ...COLOUR_VOICES]), additionalProperties: N(0, 1), description: 'up to 3 voices and their weights (normalised); the heaviest English stock voice is the base, other languages at most 0.35' },
    speed: N(0.8, 1.2), pitch: N(-2.5, 2.5, { description: 'semitones, after rendering' }),
    description: S(160, { description: 'the voice in words: age, warmth, pace, accent. Never "sounds like" anyone' })
  },
  anyOf: [{ required: ['kokoro'] }, { required: ['blend'] }]
};

export const SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://gamemog.com/storykit/pack/story-pack.v2.json',
  title: 'GameMog Story Kit: story pack v2',
  description: 'A story for Mog City\'s engine (base.engine mogcity-1: mc.gamemog.com plays it with its own HUD, calls, cutscenes, fights and chases), as data only. Closed word lists, bounded numbers (clamped by the gate, not refused) and bounded texts (refused when too long). Places are names from the city; people are Character Forge sheets; rides are vehicle sheets or the engine\'s stock cars; voices are Kokoro blends. gate.ts holds the rules beyond this schema.',
  type: 'object', additionalProperties: false,
  required: ['storykit', 'id', 'title', 'base', 'dressing', 'cast', 'vehicles', 'acts'],
  properties: {
    storykit: { const: PACK_VERSION },
    id: R('packId'),
    parent: { ...R('packId'), description: 'a Mog: the pack it remixes (its base is copied and locked)' },
    title: S(48), kicker: S(24), tagline: S(80),
    credits: O({ lines: A(S(160), 12, 1, { description: "the world's own credit lines: what it is and what it is made from (\"Built from CC0 MakeHuman parts.\")" }),
      cast: A(O({ name: S(40), role: S(60) }, ['name']), 24, 1, { description: "the cast as credited (Starring, two columns): each person's display name and a short role; left out, each cast member's role made a credit" }),
      voices: A(S(200), 4, 1, { description: "the voices' credit lines (what made them, and under what licence); left out, no model is named" }) }, ['lines'],
      { description: "the end credits, rolled after STORY COMPLETE and the title (any key skips them): Mog City adds the cast and their roles, the voices, the map's data and Ockams Inc. around these lines" }),
    calls: O({ ringOut: E(['answer', 'decline'], { description: "a ring that runs out with no key pressed: answer (the call plays, the ring 4 s at most) or decline (the decline set and the voicemail, the default)" }),
      style: E(['card', 'fold'], { description: "how the calls are shown: card (the caller card and the car screen's picture, the default) or fold (on Mog City's foldable phone, wagmi/storyrun/fold.js: ringing folded, answered unfolded, a vcall on its inner screen)" }) }, [],
      { description: "the phone's calls (Mog City's wagmi/storyrun runner.js)" }),
    look: E(['cinematic'], { description: "how its people are lit and framed (Mog City's wagmi/storyrun/charlight.js): cinematic gives them a lighting rig of their own (a soft key at eye level, a fill so the eyes' sockets never go black, a rim, a catchlight), brings a close shot on a face to the face's eye level and puts the calls' webcams on a portrait lens; left out, everyone lit as the city lights them" }),
    base: O({ engine: E(ENGINES), city: E(CITIES), cityBuild: S(40, { pattern: '^[a-z]{2,8}-[a-z0-9.-]{1,30}$' }),
      hometown: O({ place: S(80, { pattern: '^[a-z0-9][a-z0-9-]{1,79}$' }), compiler: S(30, { pattern: '^[a-z0-9][a-z0-9.-]{0,29}$' }), tiles: S(64, { pattern: '^[0-9a-f]{16,64}$' }),
        // (lock v2, the national grid hg1: the session frame the town's descriptor pinned; v3 the same, its tiles the hash
        // of the build and the tile ids, pinned from the town's frame before the town is whole: the production builder)
        formatVersion: E([2, 3]), grid: { const: 'hg1' }, domain: E(['conus', 'ak', 'hi', 'pr', 'gu', 'as']), origin: O({ c0: I(0, 999999), r0: I(0, 999999) }, ['c0', 'r0']),
        k0: N(0.9, 1.1), gamma0: N(-40, 40), yOffset: I(-1000, 10000), waterLevel: N(-1000, 1000) },
        ['place', 'compiler', 'tiles'], { description: "a hometown only (city 'hometown'): the town it plays, pinned (its place id, the build and the tile set's hash; on the national grid also its frame: grid, domain, origin, k0, gamma0, yOffset, waterLevel); copied exactly from the city package, and a Mog keeps it exactly" }) }, ['engine', 'city', 'cityBuild'],
      { description: 'what the story runs on; on a Mog, equal to the parent\'s (locked)' }),
    dressing: O({ time: E(TIMES), season: E(SEASONS), weather: E(WEATHER), holiday: A(E(HOLIDAYS), 2, 0, { uniqueItems: true }),
      nightWeather: E(SKY_WEATHER, { description: "the weather round the camera for every mission at night (midnight; not dusk, whose twilight is still bright) that names none of its own (Mog City js/weather.js): drizzle for a wet night. Left out, clear" }),
      blackout: E(BLACKOUTS, { description: 'the power is out there (midtown: 34th to 59th St; downtown: below 34th St; manhattan: all of it, the boroughs over the rivers lit): dark windows, street lights and billboards, dead signals, emergency cars, stranded cars, generator-lit islands. Left out, the power is on' }) }, ['time', 'season', 'weather']),
    hero: { ...R('castRef'), description: 'the player character (a cast id)' },
    score: O({ cues: { type: 'object', minProperties: 1, maxProperties: SCORE.cues, propertyNames: R('slug'), additionalProperties: O({ file: S(64, { pattern: '^[a-z0-9][a-z0-9.-]{0,63}$' }), loop: B, loopStart: N(0, 3600), loopEnd: N(0, 3600), bar: N(0, 60), vol: N(0, 1) }, ['file']) } }, ['cues'], { description: "the world's film score (Mog City wagmi/audio/score.js): named cues, each an Ogg the sealed world serves from the store; a step's or shot's music starts one, its sting plays one over everything. Left out, silent as before" }),
    cine: O({ drift: E(['push', 'drift'], { description: 'Mog City mandi-props: every street shot without a move of its own gets a slow push (or a sideways drift)' }), amount: N(0, 1), room: { ...B, description: 'the lens keeps 1.5 m off walls where it can' }, tail: { ...B, description: 'false: the chase lens left alone while following a car' }, action: { ...B, description: "the action layer: chase cameras, speed lines, near misses held in slow motion, crash beats, title slams. On by itself in a hometown story" },
      grade: E(['underworld'], { description: "Mog City cinegrade.js: one grade over every cutscene, set and call (underworld: low key, crushed blacks and lifted mids, teal shadows against warm practicals, a heavy vignette, the lamps blooming) and every set relit for it; play keeps the street's look" }),
      noWalk: { ...B, description: 'no walking anywhere: every walk step is cut (a dip to black and he is there) and a search is played at its spot' } }),
    opening,
    ride: { ...R('rideId'), description: 'the free-drive ride (a vehicle id); the first vehicle when left out' },
    // (Hotel Week: the story's clock. unlock: when the countdown reaches zero, as 'D<day> HH:MM'; start: the countdown at the
    // first mission's start; season: the light's season (June: the sun sets at 8:35 p.m.)
    clock: O({ unlock: S(12, { pattern: '^D[1-8] [0-2][0-9]:[0-5][0-9]$' }), start: S(9, { pattern: '^[0-9]{2,3}:[0-5][0-9]:[0-5][0-9]$' }),
      rate: N(0, 120, { description: 'game minutes a real second while a mission plays (0.25 when left out; 0 holds it)' }), sunrise: S(5), sunset: S(5) }, ['unlock', 'start'], { description: 'the launch countdown and the clock the sky follows (Mog City storyrun clock)' }),
    licensed: O({ names: A(S(40, { minLength: 2 }), 12, 1, { uniqueItems: true, description: "each real name as the world says it ('GTA VI', 'Waymo')" }),
      attestation: S(400, { minLength: 40, description: "the owner's written attestation: what was granted, for which names, and when" }),
      by: E(['owner']), date: S(10, { pattern: '^20[0-9]{2}-[01][0-9]-[0-3][0-9]$' }) }, ['names', 'attestation', 'by', 'date'],
      { description: "the real companies, brands and products this world may name, attested in writing by the owner. Only GameMog's own showcase worlds, gated as one, may carry it (gate.ts rule 19): a Create or a Mog is refused it, and names no real brand" }),
    horse: O({ name: S(24, { pattern: "^[A-Z][A-Za-z' .-]{0,23}$", description: "the horse's name, on the HUD and in the words ('Dusty')" }) }, ['name'],
      { description: "the hero's horse, saddled alongside the hero's car (a hometown story on Mog City's engine, in horse country: a ranch, a farm, a rodeo town): the mount, ride and dismount steps ride him. Never a vehicle" }),
    heroCar: E(HERO_CAR_IDS, { description: "the player's car as the creator picked it on Create (left out: the story's own). The hero's ride (ride, or the first vehicle) is then a vehicle sheet of that kind of car (gate.ts), and in a hometown Mog City draws it as the town fleet's realistic model of that name" }),
    hud: O({
      calm: { ...B, description: "a calm driving HUD (Mog City's calm-hud.js): 'F · Get out' faded after 3 s of driving and back once the car stands, the objective said once a step" },
      clock: O({ label: S(12), format: E(['count', 'age', 'text']), unit: S(12, { pattern: '^[a-z]{1,12}$' }), unitLabel: S(12), zero: S(24) }),
      meters: A(O({ id: R('slug'), label: S(12), kind: E(['money', 'count', 'pips', 'bar', 'hidden'], { description: 'count: a plain number that only adds up (supporters), money without the dollars or the choices' }), start: N(-1e6, 1e6), min: N(-1e6, 1e6), max: N(-1e6, 1e6), pips: I(1, 10), cool: N(0, 100), heat: B, prefix: S(2),
        goal: N(1, 1e7, { description: "what it is raised toward: the HUD shows '$430,000 / $1,000,000' and a bar, the MISSION PASSED card its progress" }) }, ['id', 'kind']), 4)
    }),
    places: { type: 'object', maxProperties: 24, propertyNames: R('placeKey'), additionalProperties: O({ '@': R('placeKey'), name: S(60), face: R('placeKey'), heading: R('heading'),
      offset: O({ right: N(-60, 60), fwd: N(-60, 60) }, [], { description: "a sub-place: metres from the key's point along its facing (right, forward): the side door round the corner" }),
      ranch: E(RANCH_MARKS, { description: "a place at a ranch (ranches[]): its `@` the same town place as the ranch's own; the player is sent to that mark of the ranch (its gate on the road for a car)" }) }, ['@']),
      description: 'the pack\'s own names for city places: { key: { "@": cityKey, name } }. Never a coordinate.' },
    ranches: A(O({
      place: { ...R('placeKey'), description: "the pack's own place (a key of places) the ranch is dressed at: Mog City finds the open land at the edge of the town nearest it (up to about 4 km out), fronting a road, and builds the ranch there; the place is then the ranch's yard (its gate for a car)" },
      sign: S(RANCH_LIMITS.sign, { description: "the name over the gate, as the sign reads (\"Colter Ranch\"); an original name, never a real ranch's or brand's" }),
      brand: S(1, { pattern: '^[A-Z]$', description: 'the letter of the ranch\'s brand, burned into the sign beside the name (default: the name\'s first letter)' }),
      cattle: I(0, RANCH_LIMITS.cattle, { description: 'cattle grazing in the pasture (default 12)' }),
      horses: I(0, RANCH_LIMITS.horses, { description: 'horses idling in the corral, props only (default 3): scenery, never a ride' }),
    }, ['place']), RANCH_LIMITS.ranches, 0, { description: "hometown only: a ranch dressed at one of the story's places (a rural place the town's map has not got): fences, the gate and its sign, the farmhouse and porch, the barn, the stable, a corral of horses, the windmill and its trough, hay, the pasture and its cattle. Name its marks with place aliases' `ranch`" }),
    cast: A(O({
      id: R('slug'), anchor: E(ANCHORS), color: R('colour'), voiceOnly: { ...B, description: 'heard, never seen (a dispatcher on the phone): no sheet, no body' },
      model: E(CAST_MODELS, { description: 'a shipped person from the cast registry (public/storykit/cast/registry.json), as they are: their own body, clips, face and recorded lines. No sheet. anchor and voice default to the registry\'s' }),
      name: S(40, { description: 'a model person\'s name (a sheet carries its own): a rename keeps the body' }), role: S(60, { description: 'a model person\'s role' }),
      sheet: { $ref: FORGE_SHEET }, voice,
      face: O({ smile: N(0, 0.4, { description: 'a resting smile while they listen (0.18: a warm grin), on a body whose face has its morphs baked in' }), open: N(0.2, 0.7, { description: "how wide the mouth opens on the loudest syllable (0.45 the default)" }) }, [], { description: "the talking face's knobs (Mog City face.js); a body without a baked face uses only open" }),
      speech: O({
        rhythm: S(60, { description: 'fast or slow, long or short lines ("quick, clipped, finishes your sentences")' }),
        habit: S(60, { description: 'one verbal habit or pet name ("babe"; answers a question with a question)' }),
        jokes: S(80, { description: 'their joke style ("deadpan understatement")' }),
        never: S(80, { description: 'one thing they would never say' }),
        motifs: A(S(40), 4, 0, { description: 'their personal details the lines come back to (a dog, a printer card, mustard)' })
      }, [], { description: "the voice sheet: how this person talks, so no two people's lines could be swapped (every speaking person, voice-only included)" })
    }, ['id', 'color']), LIMITS.cast, 1),
    pets: A(O({ id: R('slug'), name: S(40), species: E(['dog'], { description: 'the rigged animals the engine has' }), breed: E(['mixed', 'terrier', 'shepherd', 'retriever', 'bulldog', 'husky', 'poodle', 'spaniel']), coat: R('colour'), size: E(['small', 'medium', 'large']), owner: R('castRef'),
      model: E(PET_MODELS, { description: 'a shipped pet from the cast registry (mogcity/moon: Moon, a small white fluffy dog); without one a dog is built the same way in its coat and size' }),
      follows: { ...B, description: 'stays with its owner, the hero, as the player plays: trots after them on foot, rides in the car beside them, sits when they stop' } }, ['id', 'name', 'species']), LIMITS.pets),
    vehicles: A({ oneOf: [
      O({ stock: E(STOCK_CARS, { description: "one of the stock cars as it is (trailhand and vandal: their sheets in storykit/vehicles; roadster: Mog City's own; gt: Mog City's Vantor GT, wedge: Mog City's Tensore, gwagon: Mog City's Kastell, a showcase's only)" }), id: R('rideId'), paint: { ...R('colour'), description: "its paint, as '#76B900': the hero's stock car is built in it (paint only, no livery or logo); the gt's or the wedge's body colour" },
        label: S(32, { description: "gt only: the speed panel's name for it (\"John's car\")" }), plate: S(8, { pattern: '^[A-Z0-9 ]{0,8}$', description: 'gt only: its plate' }) }, ['stock']),
      { $ref: VEHICLE_SHEET }
    ] }, LIMITS.vehicles, 1),
    acts: A(O({
      id: R('slug'), name: S(24),
      timeline: { type: 'object', maxProperties: 9, propertyNames: R('missionId'), additionalProperties: O({ at: N(0, 1000), clock: R('clock'), time: E(TIMES), skip: S(60), date: S(40) }) },
      end: R('actEndCard'), missions: A(mission, 6, 1)
    }, ['id', 'missions']), LIMITS.acts, 1),
    voices: { type: 'object', maxProperties: LIMITS.lines, propertyNames: R('lineId'), additionalProperties: O({
      voice: R('slug'), status: E(['ready', 'pending']), clip: ONE(S(160, { pattern: '^voices/[a-z0-9][a-z0-9_/-]{0,120}\\.(ogg|opus|mp3|wav|m4a)$' }), { type: 'null' }), hash: S(8, { pattern: '^[0-9a-f]{8}$' })
    }, ['voice', 'status']), description: 'the voice manifest: line id -> its clip (relative to the pack) or pending. Lines left out are pending; subtitles play until a clip is ready.' }
  },
  $defs: {
    packId: S(40, { pattern: '^[a-z0-9][a-z0-9-]{1,39}$' }),
    slug: S(40, { pattern: '^[a-z0-9][a-z0-9-]{0,39}$' }),
    rideId: S(48, { pattern: '^[a-z0-9][a-z0-9.-]{0,47}$' }),
    rideRef: S(48, { pattern: '^(on-foot|[a-z0-9][a-z0-9.-]{0,47})$', description: 'a vehicle id, or on-foot' }),
    missionId: S(12, { pattern: '^[A-Z0-9][A-Z0-9-]{0,11}$' }),
    stepId: S(24, { pattern: '^[a-z0-9][a-z0-9_-]{0,23}$' }),
    lineId: S(64, { pattern: '^[A-Z0-9-]{1,12}(\\.[a-z0-9]{1,6}){1,6}$' }),
    flag: S(40, { pattern: "^[A-Za-z0-9 _'-]{1,40}$" }),
    placeKey: S(40, { pattern: '^[a-z0-9][a-z0-9_-]{0,39}$' }),
    placeRef: ONE(S(41, { pattern: '^@[a-z0-9][a-z0-9_-]{0,39}$' }), O({ '@': R('placeKey'), face: R('placeKey'), heading: R('heading'), mode: E(['car', 'walk']) }, ['@'])),
    stopRef: ONE(S(41, { pattern: '^@[a-z0-9][a-z0-9_-]{0,39}$' }), O({ '@': R('placeKey'), name: S(60), bonus: N(0, 600), set: R('set') }, ['@'])),
    camRef: ONE(S(41, { pattern: '^(player|@[a-z0-9][a-z0-9_-]{0,39}|[a-z][a-z0-9-]{1,39})$', description: "'player', a place, or the city's named camera point" }),
      O({ rel: S(40, { pattern: '^(player|[a-z0-9][a-z0-9-]{0,39})$', description: "'player' (his position, in his frame) or a cast id with a body on the street (their head, in their frame)" }), right: N(-80, 80), up: N(-10, 120), fwd: N(-80, 80) }, ['rel']),
      // (Mog City mandi-props: a point in a prop's own frame, or on the water along the flotilla's current)
      O({ prop: R('slug'), fwd: N(-30, 30), right: N(-30, 30), up: N(-10, 10) }, ['prop']),
      O({ flotilla: R('slug'), along: N(-200, 200), right: N(-60, 60), up: N(-5, 30) }, ['flotilla'])),
    castRef: R('slug'),
    beingRef: { ...R('slug'), description: 'a cast id (with a body) or a pet id' },
    heading: N(-360, 360, { description: 'degrees, 0 faces +z' }),
    clock: S(12),
    colour: S(7, { pattern: '^#[0-9A-Fa-f]{6}$' }),
    label: S(80, { description: 'on-screen words: titles, captions, objectives' }),
    objective: S(120, { description: 'the HUD objective; **bold**, {n} {of} {name} and ride tokens ({ride}, {ride.name}, {ride.board}, {ride.go}, {ride.park})' }),
    line: S(160),
    speech: S(200, { description: 'a spoken line (voiced; a subtitle until its clip is ready)' }),
    spoken: O({ who: R('castRef'), text: R('speech'), secs: N(0.5, 20), ...DLV }, ['who', 'text']),
    ...ACT2_DEFS,
    sayLine: O({ who: R('castRef'), text: R('speech'), ...DLV }, ['who', 'text']),
    cond: ONE(S(120), O({ all: A({ $ref: '#/$defs/cond' }, 6, 1) }, ['all']), O({ any: A({ $ref: '#/$defs/cond' }, 6, 1) }, ['any']), O({ not: { $ref: '#/$defs/cond' } }, ['not'])),
    value: ONE(N(0, 3600), O({ base: N(0, 3600), add: A(O({ if: R('cond'), n: N(-3600, 3600) }, ['if', 'n']), 6), min: N(0, 3600), max: N(0, 3600) }, ['base'])),
    amount: ONE(N(-1e6, 1e6), O({ add: N(-1e6, 1e6) }, ['add']), O({ to: N(-1e6, 1e6) }, ['to'])),
    setOne: O({
      meters: { type: 'object', maxProperties: 6, propertyNames: R('slug'), additionalProperties: R('amount') },
      flags: { type: 'object', maxProperties: 12, propertyNames: R('flag'), additionalProperties: ONE(B, S(40), N(-1e6, 1e6), O({ add: N(-1e6, 1e6) }, ['add'])) },
      label: S(24), if: R('cond'),
      wallet: A(O({ name: S(40), amount: N(0, 1e6), due: S(24) }, ['name', 'amount']), 6)
    }),
    set: ONE(R('setOne'), A(R('setOne'), 6, 1)),
    actEndCard,
    music: ONE(R('slug'), { type: 'null' }),
    sting: E([...STINGS, ...SCORE_STINGS], { description: "a sound as the step starts (a story's own moment): siren, screech (tyres), roar (an engine), boom, hit, whoosh, crash" }),
    shake: N(0, 1, { description: 'the camera jolted as the step starts (0.3 a bump, 0.7 a hit)' }),
    slowmo: N(0.2, 2, { description: 'seconds of slow motion as the step starts: the moment it all goes wrong' }),
    stepCam: E(STEP_CAMS, { description: "the follow camera while the step runs: low (the low action angle, a chase), hood (the driver's view, a tense approach)" }),
    sideStep: { $ref: '#/$defs/step', description: 'a step started alongside another (during, a trigger\'s do); gate.ts refuses a side step inside a side step' },
    step: { oneOf: Object.values(STEPS) }
  }
};

// node storykit/pack/schema.mjs  ->  storykit/pack/schema.json
if (import.meta.url === `file://${process.argv[1]}`) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(new URL('./schema.json', import.meta.url), JSON.stringify(SCHEMA, null, 1) + '\n');
  console.log('wrote storykit/pack/schema.json');
}
