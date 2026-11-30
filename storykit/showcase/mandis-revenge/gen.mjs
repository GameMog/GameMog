// Mandi's Revenge: writes storykit/packs/mandis-revenge.json (Story Kit v2, a showcase in the Chicago town) from the
// owner-approved story outline (25 Nov 2026). Every conversation scene is a video call (vcall) and every side character
// is seen only on the foldable phone (calls.style 'fold'): their car-phone calls show them on its inner screen
// (call.video), and a vcall plays on it, big, in the middle. The one exception is the opening's audition, which is on
// Mandi's laptop (device 'laptop': the full-screen call in a laptop's frame). Run from the GameMog checkout:
//   node storykit/showcase/mandis-revenge/gen.mjs
// The town's pin (base.hometown) is read from town.json.gz (the CityPackage the pack is gated with); the people's
// sheets are sheets/ (written by sheets.mjs). Mandi's and Jay's bodies are private premium assets, never in this repo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
// (the voice record, written by scripts/storykit-showcase-mandi.ts --voice <dir>)
const VOICE = 'deploy/migrations/mandis-revenge-voice.json';
import { gunzipSync } from 'node:zlib';
const HERE = 'storykit/showcase/mandis-revenge', OUT = 'storykit/packs/mandis-revenge.json';
const sheet = (id) => JSON.parse(readFileSync(`${HERE}/sheets/${id}.json`, 'utf8'));
const town = JSON.parse(gunzipSync(readFileSync(`${HERE}/town.json.gz`)).toString('utf8'));
const lock = { place: town.placeId, buildId: town.compilerVersion, tiles: town.tileSet.hash, formatVersion: town.lockVersion === 3 ? 3 : 2, grid: town.grid, domain: town.domain,
  origin: { c0: town.origin.c0, r0: town.origin.r0 }, k0: town.k0, gamma0: town.gamma0, yOffset: town.yOffset, waterLevel: town.waterLevel };

// ── helpers (Jensen Return's) ──
const DL = ['how', 'pre', 'post', 'overlap', 'cut', 'muted', 'secs'];
const opt = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => DL.includes(k)));
const L = (who, text, o) => ({ who, text, ...opt(o) });
const V = (who, line, o) => ({ who, line, ...opt(o) });
const Ev = (d, who, extra = {}) => (who ? { do: d, who, ...extra } : { do: d, ...extra });
const say = (who, text, o = {}) => ({ type: 'say', who, text, ...o });
const SAYAT = (at, who, text, o = {}) => ({ type: 'say', at, who, text, wait: false, ...o });
const P = 'player';
// (a shot with one spoken line: its say and line, with the line's delivery; a shot's lines are 2 or more)
const S1 = (l) => ({ say: l.who, line: l.text, ...opt(l) });

// ── cast ──
const cast = [
  { id: 'mandi', color: '#C9A227', sheet: sheet('mandi'), anchor: 'young-hero',
    voice: { id: 'mandi-v1', blend: { af_heart: 0.6, af_nova: 0.4 }, speed: 1.06, pitch: 0.2, description: 'a woman in her late twenties, a warm bright mezzo, quick and wry, dropping to dead calm when she means it; standard American delivery' },
    speech: { rhythm: 'short, quick, a joke and then the plan', habit: '"Okay." before she does the hard thing', jokes: 'deadpan about her own outfit, never about anyone else\'s', never: 'begs, or takes Jay back', motifs: ['the white fur coat', 'the sunglasses', 'the Kastell', "Jay's jacket"] } },
  { id: 'jay', color: '#B3121F', sheet: sheet('jay'), anchor: 'young-hero',
    voice: { id: 'jay-v1', blend: { am_puck: 0.6, am_liam: 0.4 }, speed: 1.12, pitch: 0.4, description: 'a man around thirty, an easy sheepish tenor, talking fast because he is guilty, which is always' },
    speech: { rhythm: 'apologies that turn into a bet halfway', habit: '"Okay, so, technically"', jokes: 'odds on everything', never: 'stays sorry for longer than a sentence', motifs: ['number seven', 'the red coupe', 'the jacket', 'the sponge'] } },
  { id: 'diego', color: '#F1ECE0', sheet: sheet('diego'), anchor: 'old-boss',
    voice: { id: 'diego-v1', blend: { am_onyx: 0.7, am_michael: 0.3 }, speed: 0.92, pitch: -0.4, description: 'a man in his late fifties, a low unhurried baritone, polite and cold, a pause before every threat; never shouts' },
    speech: { rhythm: 'long courteous sentences with a pause before the threat', habit: '"Miss Reyes"; goes quiet before he hurts someone', jokes: 'treats a duck race as grand opera', never: 'raises his voice', motifs: ['the Derby', 'forty-one', 'the grey scarf', 'the riverboat'] } },
  { id: 'kiki', color: '#C8A2E8', sheet: sheet('kiki'), anchor: 'young-mother',
    voice: { id: 'kiki-v1', blend: { af_sarah: 0.6, af_kore: 0.4 }, speed: 1.14, pitch: 0.6, description: 'a young woman, a fast bright alto, cutting in with "girl" and "hold on, hold on"' },
    speech: { rhythm: 'three thoughts at once', habit: '"Girl." "Hold on, hold on."', jokes: 'counts views like money', never: 'stops filming', motifs: ['the salon chair', 'the livestream', 'her cousin', 'the lilac minivan'] } },
  { id: 'bernie', color: '#6E6A5E', sheet: sheet('bernie'), anchor: 'old-boss',
    voice: { id: 'bernie-v1', blend: { am_santa: 0.6, am_fenrir: 0.4 }, speed: 1.04, pitch: -0.8, description: 'a man in his sixties, gravelly and frantic, a big-hearted wheeze' },
    speech: { rhythm: 'half a sentence, then the signal goes', habit: '"Sweetheart." "Can you hear me now?"', jokes: 'every no is basically a yes', never: 'gets a full sentence through', motifs: ['double-parked', 'the signal', 'Simone', '"she\'s a natural"'] } },
  { id: 'gloria', color: '#1F2B3A', sheet: sheet('gloria'), anchor: 'office-worker',
    voice: { id: 'gloria-v1', blend: { af_river: 0.7, af_nicole: 0.3 }, speed: 0.98, pitch: -1.2, description: 'a woman in her forties, crisp and low, every sentence a column of numbers' },
    speech: { rhythm: 'figures, then the verdict', habit: 'rounds nothing', jokes: 'bookkeeping as threat', never: 'guesses', motifs: ['the ledger', 'the powder room', 'number seven', 'the train'] } },
  { id: 'brick', color: '#14161A', sheet: sheet('brick'), anchor: 'fixer',
    voice: { id: 'brick-v1', blend: { am_onyx: 0.6, am_echo: 0.4 }, speed: 0.88, pitch: -1.6, description: 'a big man with a soft slow bass, polite to a fault' },
    speech: { rhythm: 'slow, polite, an apology first', habit: '"Sorry about this."', jokes: 'knits through threats', never: 'is rude', motifs: ['the knitting', 'the scarf', 'Mr. Vale'] } },
  { id: 'simone', color: '#111111', sheet: sheet('simone'), anchor: 'office-worker',
    voice: { id: 'simone-v1', blend: { af_nicole: 0.6, af_alloy: 0.4 }, speed: 0.96, pitch: -0.6, description: 'a woman in her forties, cool and clipped, a half-sigh in every note' },
    speech: { rhythm: 'one direction at a time', habit: '"Give me..."', jokes: 'directions nobody can act', never: 'says yes early', motifs: ['the lake', 'the look', '"we\'ll be in touch"'] } },
  { id: 'deckhand-red', color: '#B3261E', sheet: sheet('deckhand-red'), anchor: 'fixer',
    voice: { id: 'deckhand-red-v1', blend: { am_fenrir: 0.7, am_onyx: 0.3 }, speed: 1.0, pitch: -1.0, description: 'a big silent man; grunts only' },
    speech: { rhythm: 'none', habit: 'cracks his knuckles', jokes: 'none', never: 'speaks', motifs: ['the red hat'] } },
  { id: 'deckhand-blue', color: '#2456A6', sheet: sheet('deckhand-blue'), anchor: 'fixer',
    voice: { id: 'deckhand-blue-v1', blend: { am_echo: 0.7, am_onyx: 0.3 }, speed: 1.0, pitch: -0.6, description: 'a stocky silent man; grunts only' },
    speech: { rhythm: 'none', habit: 'a whistle', jokes: 'none', never: 'speaks', motifs: ['the blue hat'] } },
];

// ── places (every one a key of the Chicago build's frame; names only, never the real businesses') ──
// 28 Nov, the story pass (the owner: "disappointing, incomplete, not impressive, no polish"; the playtest FIXLIST B2/B3):
// every story place is now the real Chicago place the script names, on the street at it: Jay's lot under the Lake St
// tracks, the pier's Dock St by the wheel (walked out from its foot), the Riverwalk on Wacker (the finish line at LaSalle, upstream at Columbus:
// the river runs backwards, away from the lake, so upstream is east, by Michigan Ave), the stadium's own lot on Waldron Dr. Each start
// that the GPS sent the wrong way first carries the heading of its first leg (README: Pacing).
// 28 Nov (2): the city agent's anchors (Mandi/review/city2/ANCHORS.md, MogCity mandi-city: the Lake St L, the pier and
// its wheel, the Riverwalk's wall, the stadium's lot) are compiled into a newer Chicago bundle than the one this pack is
// pinned to. So that one pack plays on both, each anchored place is an `offset` from a key both bundles have (the old
// overture keys stay in the new bundle), measured in the engine (the key's own lane point and heading) to land on the
// anchor's point within a metre: on the new bundle the L, the
// wheel and the river wall stand there; on the r42 bundle the same spot is the same street. (Production runs that bundle
// since r43, but its citypackage.json, which the gate reads, has no anchor keys: the offsets stay until it does. README.)
const places = {
  studio: { '@': 'parking28', name: "Mandi's block, by the tracks" },
  // (anchor jay-lot: the car park beside the Lake St L, (4367.8, -5316.3))
  // (heading 270: KC-2 starts here facing west along Lake St, toward the salon; facing east, its route looped north over
  // the river and the test drive got stuck twice. The offset is in that heading's frame)
  'jay-lot': { '@': 'restaurant1602', name: "Jay's lot, under the Lake St tracks", heading: 270, offset: { right: -16.7, fwd: 17.2 } },
  // (Kiki's salon on W Lake St, under the same L as Jay's lot, 1.1 km west: the drive was 2.4 km to the old West Loop lot)
  salon: { '@': 'restaurant1373', name: "Kiki's salon" },
  // (M7: the crew meets on Franklin by the river, a block from the Riverwalk: the convoy is a minute, not four)
  crew: { '@': 'parking130', name: 'the lot on Franklin, by the river' },
  warehouse: { '@': 'parking15', name: 'the warehouse lot' },
  // (a sub-place 40 m along the lane: where the limousine stands all through KC-2's sneak)
  'warehouse-far': { '@': 'parking15', name: 'the far end of the warehouse lot', offset: { right: 0, fwd: -40 } },
  ramp: { '@': 'parking225', name: 'the ramp to the lower level' },
  // (heading: its lane faces the way out to the mirror plaza; the GPS's first leg was a U-turn on Wacker: 2.5 km, now 2.0)
  'lower-level': { '@': 'parking103', name: 'the lower level', heading: 186 },
  mirror: { '@': 'park143', name: 'the mirror plaza' },
  harbor: { '@': 'park15', name: 'the harbor drive' },
  // (the pier: she parks at its foot on E Illinois St and walks out onto the deck:
  // every car route along the pier looped 2-6 km on the r42 lanes)
  'pier-foot': { '@': 'restaurant1151', name: 'the foot of the pier' },
  // (the stand-off on the pier's boards along Dock St, by the south rail, the lit wheel 90 m north-east of it: an offset
  // of a Dock St key measured in the engine, so it lands on the boards on either bundle)
  pier: { '@': 'restaurant568', name: 'the pier, by the wheel', offset: { right: -7.8, fwd: 2.8 } },
  'south-lot': { '@': 'parking182', name: 'the south end of the avenue' },
  // (anchor stadium-lot is this key's own point, (5827.7, -2631.3))
  'stadium-lot': { '@': 'parking165', name: "the stadium's lot" },
  // (the Riverwalk on Wacker at LaSalle: the finish line, Kiki's stream; the west-end anchor is 300 m from the crew's lot)
  riverwalk: { '@': 'park137', name: 'the Riverwalk' },
  // (anchor riverwalk-east's foot by the river wall (4574.0, -5515.3), walked to from the finish: the ducks and the
  // fight, upstream, as the river runs backwards, away from the lake)
  'upstream-wall': { '@': 'bank168', name: 'the river wall, upstream', offset: { right: -48.9, fwd: 7.4 } },
  // (M8's chase starts here, 27 Nov (the owner: "cut to 60 seconds"): E Ohio St, a block west of Michigan Ave, the limo
  // ahead: east on Ohio, then south down Michigan Ave onto the bridge, 0.8 km)
  'ohio': { '@': 'parking83', name: 'E Ohio St, north of the river' },
  'north-ave': { '@': 'bank212', name: 'Michigan Ave, north of the river' },
  bridge: { '@': 'parking73', name: 'the river bridge' },
  // (the epilogue: the pier at first light, at the foot of the wheel (anchor wheel); Jay 2.5 m north of her, landward: she
  // stands on the harbor side, so the lens on her from his side has the skyline across the water behind her: the coordinator's 28 Nov note, "Chicago unmistakable behind her")
  dawn: { '@': 'restaurant1805', name: 'the pier at dawn', offset: { right: 51.5, fwd: 27.6 } },
  'dawn-jay': { '@': 'restaurant1805', name: 'the pier at dawn', offset: { right: 49, fwd: 27.9 } },
};

// ═══ OPENING (story pass 3): paste over `const opening = {...}` in gen.mjs (lines ~114-144), and add HUD / ACTS below ═══
// Helpers used (already in gen.mjs): L, say, P. New pack-level pieces (this file): the `book` set, HUD (the money meter),
// the three act names and the two act-end cards. The cold open: the villain's room, then the heroine, then the title.
// 10 spoken lines (gate: 2 to 16), about 75 s (gate: 30 to 150). Weather in the opening is the city's; OF-1's `weather: 'rain'`
// starts with the first step. No line below is over 200 characters.

const opening = {
  place: '@studio', time: 'midnight',
  sets: {
    // the book room: a black room of screens where the odds are kept. TEST how office-backstage lights at night with a kneeling man.
    // Fallback: room 'hideout' (dark boards, striped blinds) for this set only.
    book: { room: 'office-backstage', light: 'night', people: [
      { who: 'diego', at: [0, -1.2], face: 'jay', pose: 'idle', look: 'jay' },
      { who: 'brick', at: [1.6, 0.8], face: 'jay', pose: 'arms', look: 'jay' },
      { who: 'jay', at: [-1.4, -0.4], face: 'diego', pose: 'kneel', look: 'diego' }] },
    studio: { room: 'office-study', light: 'night', people: [{ who: 'mandi', at: [0, -0.6], face: 0, pose: 'phone', look: 'lens' }] },
  },
  shots: [
    // 1 · the Loop in rain, a calliope heard across water [MUSIC IN: rain + T5 wrong, slow, a semitone flat]
    { cam: { rel: 'player', right: -4, up: 70, fwd: -80 }, to: { rel: 'player', right: 0, up: 35, fwd: -50 }, look: 'player', fov: 55, dur: 6,
      where: { name: 'Chicago, Illinois', sub: 'The Loop · 7:41 PM · November' } },
    // 2 · the book room, wide on the three [MUSIC OUT: room hum, rain on a window we never see]
    { set: 'book', cam: { rel: 'diego', right: 3.5, up: 1.4, fwd: 4 }, look: { rel: 'diego' }, fov: 46, dur: 3 },
    // 3 · low on Diego, his card, his first line: he is not asking for the money, he is remembering the man
    { set: 'book', cam: { rel: 'diego', right: 0.4, up: -0.5, fwd: 1.8 }, look: { rel: 'diego', up: 0.15 }, fov: 36, dur: 7,
      card: { who: 'diego', is: 'antagonist', role: "runs the river's Duck Derby. Nobody laughs twice." },
      say: 'diego', line: "Sunday, at the river. You had a grey scarf, and you bought your mother a coffee, and you laughed at the man in the duck suit. I noticed because almost nobody does." },
    // 4 · close on Jay: the number and the begging, which runs out of road
    { set: 'book', cam: { rel: 'jay', right: 0.3, up: 0.1, fwd: 1.2 }, look: { rel: 'jay' }, fov: 34, dur: 5,
      say: 'jay', line: "Mr. Vale, I can get the forty thousand, I swear. I only need till Monday, and if I could just call her, she'd listen to -", how: 'scared', pre: 0.4 },
    // 5 · close on Diego, who has not moved: the one word that ends it, then Brick's report, then the order
    { set: 'book', cam: { rel: 'diego', right: -0.3, up: 0.05, fwd: 1.4 }, look: { rel: 'diego' }, fov: 32, dur: 8,
      lines: [L('diego', 'Not Monday, Jay.', { how: 'hushed' }),
        L('brick', "Four times he rang her, Mr. Vale, before I took the phone off him. She never picks up.", { pre: 0.3 })] },
    // 6 · he turns to Brick; Brick walks to Jay behind him [MUSIC STING on "hang up": T1, one low piano note]
    { set: 'book', cam: { rel: 'diego', right: 0.2, up: -0.4, fwd: 1.6 }, look: { rel: 'diego', up: 0.1 }, fov: 34, dur: 5,
      act: [{ who: 'brick', walk: { to: [-0.9, -0.1], secs: 3.5, clip: 'walkHeavy', then: 'arms' } }],
      say: 'diego', line: "Give it back to him. Let him call her once more, and then we'll find him something she can't hang up on.", how: 'hushed' },
    // 7 · silent: the phone in Jay's hand, his thumb over her name (a room gives a person only a phone or a walkie)
    { set: 'book', cam: { rel: 'jay', right: 0.35, up: 0.2, fwd: 0.9 }, look: { rel: 'jay', up: -0.1 }, fov: 30, dur: 2.2, act: [{ who: 'jay', prop: 'phone', pose: 'kneel' }] },
    // 8 · Mandi at her ring light, her card, the coat [MUSIC IN: T2, solo muted guitar, the first statement of the five notes]
    { set: 'studio', cam: { rel: 'mandi', right: 0.2, up: 0.1, fwd: 1.5 }, look: { rel: 'mandi' }, fov: 38, dur: 6,
      card: { who: 'mandi', is: 'hero', role: 'model, Look Fourteen. One shot at this.' },
      lines: [L('bernie', "You've got the coat on? Good. And don't sit there like it's the dentist's, sweetheart. Let them see you like it.", { how: 'warm' }),
        L('mandi', "It's a laptop, Bernie. It can't smell fear.", { how: 'warm' })] },
    // 9 · the phone buzzes; she lowers it (the cut does the face-down)
    { set: 'studio', cam: { rel: 'mandi', right: -0.5, up: 0.25, fwd: 1.1 }, look: { rel: 'mandi' }, fov: 40, dur: 9,
      lines: [L('bernie', 'Is that him?', { how: 'warm', pre: 0.5 }),
        L('mandi', "That's five. I told him in June, Bernie. I told him I meant it.", { how: 'sad', pre: 0.4 }),
        L('bernie', 'I know what you told him. I was in the car.', { pre: 0.4 })] },
    // 10 · the Kastell at the kerb in the rain, no line
    { cam: { rel: 'player', right: 5, up: 1.6, fwd: 7 }, look: { rel: 'player', up: -0.2 }, fov: 48, dur: 4 },
    // 11 · the title [SFX: hit on the title. MUSIC OUT: T2 cut dead by it]
    { cam: { rel: 'player', right: -6, up: 4, fwd: -16 }, look: 'player', dur: 4, title: true },
  ],
};

// ── the debt, on the HUD all night. Replaces `hud: { calm: true }` in the pack. start 0 so nothing shows until OF-1 sets it
// to 312 (TEST: a money meter with a goal stays hidden until first set). max 60000 so DN-7's $44,480 fits above the goal.
const HUD = { calm: true, meters: [{ id: 'debt', label: "JAY'S FUND", kind: 'money', start: 0, min: 0, max: 60000, goal: 40000 }] };

// ── the three acts (replaces `acts: [...]` in the pack). The act name is the kicker over each mission's title slam, so
// ACT I shows over OF-1 and KC-2, ACT II over LL-3 to WW-6, ACT III over DN-7 and BU-8. M3..M8 are the other writers' consts.
const ACT_NAMES = ['ACT I · THE DEBT', 'ACT II · THE BOOK', 'ACT III · REVENGE'];

// Act I's end: the first-act turn. After the end card, a hard cut to black and the hook in red.
const ACT1_END = {
  title: 'END OF ACT I',
  heading: 'THE DEBT',
  story: ["Mandi Reyes took the night's takings off Diego Vale's own collection car, in front of two lookouts and a friend who begged her not to.",
    'Jay is still on his knees in a room of screens, and the last race goes off at eleven.'],
  stats: [{ label: 'THE DEBT', value: '$40,000' }, { label: 'SHE HAS RAISED', value: '$312' }, { label: 'THE LAST RACE', value: '11:00 PM' }],
  cliff: { kicker: '8:44 PM', text: 'HE WATCHED HER TAKE IT.', sub: "Diego Vale's car was parked forty metres away the whole time." },
};
// Act II's end: all is lost. Written here so the three acts' cards live together; WW-6's writer may reword the story lines.
const ACT2_END = {
  title: 'END OF ACT II',
  heading: 'THE BOOK',
  story: ['She took Jay out of the stadium lot and into her car, and put the whole crew on one call to celebrate it.',
    "Diego Vale joined the call, and Jay got out of the car and walked back toward the river."],
  stats: [{ label: 'THE DEBT', value: '$40,000' }, { label: 'DUCKS IN THE BAG', value: '980' }, { label: 'THE LAST RACE', value: '11:00 PM' }],
  cliff: { kicker: '10:21 PM', text: 'JAY WALKED BACK.', sub: 'Forty-one goes in the river at eleven.' },
};
// Act III has no end card of its own: its end is the story's last card, BU-8's `actEnd` step.

// How the pack assembles them (the other writers' consts M3..M8 slot in):
//   hud: HUD,
//   acts: [
//     { id: 'act-1', name: ACT_NAMES[0], missions: [M1, M2], end: ACT1_END },
//     { id: 'act-2', name: ACT_NAMES[1], missions: [M3, M4, M5, M6], end: ACT2_END },
//     { id: 'act-3', name: ACT_NAMES[2], missions: [M7, M8] },
//   ],
// An act holds up to 6 missions, a showcase up to 5 acts (schema.mjs 551, 114): three acts changes no check. Every act name is
// 24 characters or fewer.

// ═══ OF-1 Out of Frame (story pass 3): paste over everything from `// ── Mission 1: Out of Frame ──` to the end of `const M1 = {...}` in gen.mjs ═══
// (AU1, JNOTE, LEAVE, J1, B1, D1 and M1 are replaced; JNOTE, B1 and D1 are deleted for good.)
// Helpers used, all already in gen.mjs: L, V, Ev, say, SAYAT, P, S1. Nothing new is needed.
// Mission 1's first step stays the laptop `vcall` (the check pins it).

// ── step 0 · the audition on her laptop. Jay's tile joins late, from a dark room, and drops; the client writes one line.
// 13 spoken lines (about 80 s) and 4 written silences (10 s): see the script for the cuts to reach the treatment's wheel time. Bernie's first line plants his freeze as his "signal" (WW-6 pays it off); Mandi's heating line is the plant Diego throws back under the tracks.
const AU1 = { type: 'vcall', id: 'au1', title: "Velvet Lake · Swim '27 · Look Fourteen", time: 'night', device: 'laptop', people: [
  { who: P, office: 'study', label: 'Mandi Reyes', sub: 'her studio corner · ring light' },
  { who: 'simone', office: 'startup', label: 'Simone Vance', sub: 'Velvet Lake · client on, cam off' },
  { who: 'bernie', office: 'car', sub: 'his car · double-parked', cam: 'low' },
  { who: 'jay', office: 'backstage', label: 'JAY', sub: 'no location', late: true, light: 'night' }],
  lines: [
    V('bernie', "Don't mind me if I go dark on you, sweetheart. I'm parked under the L and the signal's garbage, so if I freeze, that's the tracks, not me.", { how: 'warm' }),
    V('simone', "Okay, Look Fourteen, thank you for staying late. The client has his camera off. He won't say hello, he never does, so just forget him."),
    V(P, "Honestly, a man who won't say hello is my favorite kind of client. He can't tell me to smile.", { how: 'warm' }),
    V('simone', 'Mm. The coat. Is that you, or the look?'),
    V(P, "It's the heating. It's been dead since October, and I've done three auditions in this coat. The coat's getting more work than I am.", { how: 'warm' }),
    V('simone', "Keep it. Right. You're on a platform, the last train's gone, you're not sure it was ever coming, and somebody said they'd meet you. Don't play it. Just stand there."),
    Ev('wait', null, { secs: 3 }),
    V('simone', "Mm. Most girls reach for the phone by now, and you didn't. Take yours out, would you? Humor me."),
    Ev('share', 'simone', { slide: { title: 'KIKI · 3 NEW MESSAGES', lines: ["are you watching Jay's story", "it's dark, there are screens, I can't see his face", 'M CALL ME'] } }),
    V('simone', "Don't put it away. Don't look up. That's it. Stay right there, that's the one."),
    Ev('drop', 'bernie'),
    Ev('unshare', 'simone'),
    Ev('join', 'jay'),
    V('jay', "Mandi? Mandi, it's me, don't hang up. They said I could have one call and it had to be this one, and I don't know how they even -", { how: 'scared' }),
    V('jay', "I owe a man called Vale, Mandi, and he's standing right behind me, and I think I'm out of -", { how: 'scared' }),
    Ev('freeze', 'jay'),
    Ev('drop', 'jay'),
    Ev('wait', null, { secs: 2 }),
    V('simone', "Who - Mandi, I don't know who that was. Stay where you are, I'm going to ask the client.", { how: 'hesitant' }),
    V(P, "No. I've wanted this campaign for two years, Simone. I'm sorry. I have to go.", { how: 'urgent', pre: 0.5 }),
    Ev('wait', null, { secs: 2 }),
    V('simone', "He's written back. One line. 'Thank you. I've heard enough.'", { pre: 0.5 }),
    Ev('drop', 'simone'),
    Ev('wait', null, { secs: 3 }),
  ] };

// ── step 1 · the leaving beat, in her study (a room set). Silent: the shots are her decision.
const LEAVE = { type: 'cutscene', id: 'leave', set: { room: 'office-study', light: 'night', people: [{ who: 'mandi', at: [0, -0.6], face: 0, pose: 'phone' }] }, shots: [
  { cam: { rel: 'mandi', right: 0.1, up: 0.05, fwd: 1.3 }, look: { rel: 'mandi' }, fov: 36, dur: 3 },
  { cam: { rel: 'mandi', right: -0.4, up: 0.1, fwd: 1.0 }, look: { rel: 'mandi' }, fov: 34, dur: 2.5, act: [{ who: 'mandi', pose: 'walk', walk: { to: [1.4, 0.6], secs: 2.2, clip: 'walk', then: 'idle' } }] },
] };
// ── step 1b · and the street: Jay's jacket folded on her passenger seat, seen through the rain on the glass.
// TEST: a folded jacket on her own car's seat, lens `inside`. Fallback: delete this step; the jacket first shows in WW-6.
const JACKET = { type: 'cutscene', id: 'jacket', place: '@studio', shots: [
  { props: [{ id: 'jay-jacket', kind: 'jacket-folded', at: { car: 'player', part: 'seat' } }],
    cam: { rel: 'player', right: 1.2, up: 1.1, fwd: 1.6 }, look: { rel: 'player', right: 0.3, up: 0.6, fwd: 0.1 }, fov: 40, dur: 3.2, inside: true },
] };

// ── step 3 · the drive: Jay's call, on the car phone, video from the book room. The call dies on Brick.
// 11 main lines, about 205 words (budget 205 on the 91 s replay; 287 on the 123 s leg at 15 m/s): a step `wait` with `call: true`
// follows, so the last lines are heard at the lot whichever it is. No extra, no wrap, no react but `hit`: nothing may follow
// Brick's last line. B1 (Bernie's call) is cut.
const J1 = { type: 'call', who: 'jay', auto: true, inCar: true, at: 2, video: { office: 'backstage' },
  lines: [
    L('jay', "You picked up. I didn't think you would. Okay - I know what you said in June, I know, I'm not going to -", { how: 'scared' }),
    L('mandi', 'Jay. Where are you, and who has you? Start there.', { how: 'urgent' }),
    L('jay', 'A man called Diego Vale. He runs the duck race on the river, and I put forty thousand dollars on a duck, Mandi. I know.', { how: 'scared' }),
    L('mandi', "I'm not saying anything. I'm driving. What did he say would happen?", { pre: 0.6 }),
    L('jay', 'Eleven tonight, the last race. Whoever has not paid goes in off the start line with the ducks. I laughed. And then he said it, and he was so gentle about it that I stopped.', { how: 'hushed' }),
    L('mandi', 'Did you sign anything?'),
    L('jay', "A slip. I left my copy in the car, under the Lake Street tracks. And they gave me a duck, Mandi. Number forty-one, rubber, it's in the glovebox. Don't laugh.", { how: 'scared' }),
    L('mandi', "I'm not laughing.", { how: 'warm' }),
    L('brick', "Miss Reyes. It's Brick. I think that's enough for Jay."),
    L('mandi', 'Put him back on. Now.', { how: 'urgent' }),
    L('brick', "In a minute. Mr. Vale's at the lot already, and he thought you'd like to see it. Drive carefully, Miss Reyes. It's wet."),
  ],
  hold: { pause: [L('jay', "Mandi? Are you there? If you hang up I won't - just put it down, leave it, I only want to hear the engine.", { how: 'scared' })],
    resume: [L('jay', "You're back. Sorry. It's so quiet in here, nobody's said a word since you went.", { how: 'scared' })] },
  react: { hit: [L('jay', 'Was that you? Mandi, say something. Say anything, say you are furious with me.', { how: 'scared' }), L('jay', "Don't stop. Please don't stop, I can hear the engine, keep it where I can hear it.", { how: 'scared' })] } };

// ── step 6 · she finds the slip. Silent: the slip speaks for itself, and she says it to Diego in the next scene.
// Props: the betting slip in her right hand, the race duck numbered 41 in her left (never shown until now). TEST both hand props.
const SLIP = { type: 'cutscene', id: 'slip', shots: [
  { props: [{ id: 'slip', kind: 'slip', at: { hold: 'player', hand: 'right' } }, { id: 'duck41', kind: 'duck', number: '41', at: { hold: 'player', hand: 'left' } }],
    frame: 'close', on: 'player', dur: 3 },
  { cam: { prop: 'slip', fwd: 0.55, right: 0.25, up: 0.35 }, look: { prop: 'slip' }, fov: 30, dur: 3 },
] };

// ── step 8 · under the tracks: the whole of Diego's first scene, in two cutscenes so the hit lands on its cue.
// TRACKS_A: 12 shots (the ceiling), 7 lines, Jay's cut on "make you". TRACKS_B starts with `sting: 'hit'` (a sting plays as a step starts).
// TEST: two cutscenes back to back. Fallback: one cutscene (drop `sting`, keep every line; Brick's calm line carries the beat).
const TRACKS_A = { type: 'cutscene', id: 'tracks', shots: [
  { frame: 'wide', on: 'diego', at: 'player', dur: 3.5 },
  { frame: 'low', on: 'diego', ...S1(L('diego', "You were quick, Miss Reyes. I told Brick you'd stop and make three calls first, and you didn't make one.")) },
  { frame: 'ots', on: 'player', at: 'diego', ...S1(L('mandi', "Where's Jay?", { pre: 0.6 })) },
  { frame: 'close', on: 'diego', ...S1(L('diego', "Warm, and dry, and somewhere I can hear him if I want to. He's number forty-one in tonight's book. Brick left you his copy in the glovebox, so you'd have something to read.")) },
  { frame: 'react', on: 'player', dur: 1 },
  { frame: 'ots', on: 'diego', at: 'player', ...S1(L('mandi', "That's my name on the guarantor line. I never signed this.")) },
  { frame: 'react', on: 'diego', dur: 1 },
  { frame: 'close', on: 'diego', ...S1(L('diego', "No. I did. I wrote it a little before eight, and you'd have signed it anyway. You should get that heating seen to, Miss Reyes. A woman shouldn't have to audition in her coat.")) },
  { frame: 'close', on: 'player', dur: 2.6 },
  { frame: 'two', on: 'diego', at: 'brick', lines: [L('diego', "Brick. Let Jay hear her, and tell Blue it's time."), L('brick', 'Blue. Go ahead.', { pre: 0.2 })] },
  { frame: 'close', on: 'player', ...S1(L('jay', "Mandi? Mandi, don't listen to him, get in the car and just drive, he's only doing this so you'll come -", { how: 'scared', cut: 0.82 })) },
  { frame: 'close', on: 'player', dur: 1.6 },
] };
const TRACKS_B = { type: 'cutscene', id: 'tracks-b', sting: 'hit', shots: [
  { frame: 'close', on: 'player', dur: 1.2 },
  { frame: 'close', on: 'player', ...S1(L('mandi', "Stop it. Whatever Blue's doing, make him stop. I'll bring you the money, all of it, I don't care how.", { how: 'scared' })) },
  { frame: 'close', on: 'diego', ...S1(L('diego', "Blue's only turned out a light, Miss Reyes. I wanted to see what you'd do when somebody frightened you. Red.")) },
] };

// ── step 10 · the mark: two ducks, one the spare. The 41 goes with Brick (it is Jay), the 42 stays on her hood to the end of
// the mission; the slip goes in her pocket (she needs it in MP-4). `car remove` and `npc remove` behind the last shot.
const MARK = { type: 'cutscene', id: 'mark', shots: [
  { props: [{ id: 'duck42', kind: 'duck', number: '42', at: { car: 'player', part: 'hood' } }, { id: 'duck41', at: { hold: 'brick', hand: 'left' } }, { id: 'slip', remove: true }],
    frame: 'wide', on: 'player', at: 'diego', dur: 3 },
  { frame: 'close', on: 'diego', ...S1(L('diego', "Thank you, Brick. Forty-one is Jay's, Miss Reyes. This one is forty-two, in case he's late. I do like to have the next number ready.", { how: 'warm' })) },
  { frame: 'close', on: 'player', ...S1(L('mandi', 'Forty thousand by eleven, and Jay walks out of there with me. Say it.', { pre: 0.7 })) },
  { frame: 'low', on: 'diego', ...S1(L('diego', "Under the Michigan Avenue bridge, at eleven. Wear the coat, Miss Reyes. It's a cold river.")) },
] };

// ── step 14 · Bernie's voice note, 200 characters at most.
const BNOTE = { type: 'voicenote', who: 'bernie', text: "Sweetheart, it's Bernie. Kiki called me. There's eight hundred in the coffee tin and it's yours, and I want lunch out of it. Don't sign a thing, you hear me? Not a thing." };

// ── step 0 · (owner, 29 Nov: the audition call and the study and jacket cutscenes after it are cut; Mission 1 opens on
// her walk to the Kastell) Silent. The lens starts low on her black heels and rises up the open white fur and the white
// bikini to the sunglasses as she walks to the car (Mog City cutscene `board` + shot `follow`), then a wide as she gets in.
const WALK = { type: 'cutscene', id: 'walk', board: { back: 10, side: 0, speed: 1.25 }, shots: [
  // (a street shot's 'player' points are from her head (runner.js camPt): her heels are ~1.55 m under it. Side-on, on her left (the street side: she walks up the car's driver side), the
  // kerb side, so the car is never between the lens and her)
  { follow: true, cam: { rel: 'player', right: -1.7, up: -1.42, fwd: 0.6 }, to: { rel: 'player', right: -2.1, up: -0.05, fwd: 1.0 },
    look: { rel: 'player', up: -1.55 }, lookTo: { rel: 'player', up: -0.08 }, fov: 38, dur: 6 },
  { cam: { rel: 'player', right: -4.5, up: 0.1, fwd: 5 }, look: { rel: 'player', up: -0.7 }, fov: 44, dur: 4 },
] };

const M1 = { id: 'OF-1', title: 'Out of Frame', vehicle: 'kastell', start: '@studio', time: 'midnight', weather: 'rain', card: 'slam', verbs: ['drive', 'fight'],
  stakes: 'Forty thousand dollars by eleven, and her name on the slip.', passLine: "Two ducks: forty-one is Jay. Forty-two is hers if he's late.",
  steps: [
    WALK,
    { type: 'drive', to: '@jay-lot', objective: "Get to **Jay's lot** under the Lake St tracks", during: [J1] },
    // (parked at the lot: Brick's last lines are said before she gets out, 30 s at most)
    { type: 'wait', secs: 30, call: true },
    { type: 'search', at: '@jay-lot', label: "search Jay's car", on: 'place', prop: 'sedan', propColor: '#B3121F', secs: 2, objective: "Search **Jay's red coupe**.", checkpoint: true },
    // (the bodies are placed on the step before the slip cutscene, so its bars cover the spawn; nothing pops in on screen. TEST four bodies and a stretch within 30 m)
    { type: 'car', name: 'limo1', car: 'sedan', stretch: 2.6, color: '#0B0B0C', at: '@jay-lot', back: 14 },
    { type: 'npc', who: 'diego', at: { rel: 'player', right: -2, fwd: 9 } },
    { type: 'npc', who: 'brick', at: { rel: 'player', right: -1, fwd: 7.5 } },
    { type: 'npc', who: 'deckhand-red', at: { rel: 'player', right: 5, fwd: 8 } },
    SLIP,
    TRACKS_A,
    TRACKS_B,
    // (no timer: a lesson fight an idle player cannot lose in seconds; Diego and Brick stand and watch)
    { type: 'fight', enemies: ['deckhand-red'], arena: '@jay-lot', win: 'ko-all', rules: 'lesson', hp: 100, checkpoint: true,
      objective: 'Put **Red** down.', why: 'Red put her down, and Diego Vale watched.',
      during: [SAYAT(2, 'deckhand-red', "He's watching, so I can't go easy on you. Stay down the first time, will you? It's quicker for both of us."),
        SAYAT(7, 'diego', "Slower, Red. I'm in no hurry.", { how: 'hushed' }),
        SAYAT(11, 'mandi', 'Is that what he pays you for?', { how: 'urgent' })] },
    MARK,
    { type: 'car', name: 'limo1', remove: true },
    { type: 'npc', who: 'diego', remove: 'diego' },
    { type: 'npc', who: 'brick', remove: 'brick' },
    { type: 'npc', who: 'deckhand-red', remove: 'deckhand-red' },
    { type: 'set', set: { meters: { debt: { to: 312 } } } },
    BNOTE,
    { type: 'dm', from: 'kiki', text: "saw jay's story before it came down. come to the salon, I'm not asking. I know the shape of this one. call me when you move", secs: 8 },
  ] };

// ═══ KC-2 Kiki's Chair (story pass 3): paste over everything from `// ── Mission 2: Kiki's Chair ──` to the end of `const M2 = {...}` in gen.mjs ═══
// (K1, KT, M2 are replaced.) Helpers used, all already in gen.mjs: L, say, SAYAT. ONE ADDITION to `places`:
//   'warehouse-far': { '@': 'parking15', name: 'the far end of the warehouse lot', offset: { right: 0, fwd: -40 } },
// (a sub-place of the warehouse key, 40 m along its lane: where the limousine has stood all along, and what the two beats look at. TEST the
// side: if the limousine lands behind the SUV from where she walks in, flip the sign of `fwd`.)

// ── step 1 · the drive to the salon: Kiki's first call. A friend who organises because she is frightened; she tells Mandi the true
// thing once (her ladies stop talking mid-sentence when the car pulls up) and then loses the argument. The plan arrives because Kiki
// names the car, not because Mandi announces it.
const K1 = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 2, video: { office: 'greenroom' }, span: 1,
  lines: [
    L('kiki', "No, listen, don't hang up. I watched Jay's story till it disappeared, and I've got Marguerite under the dryer, so I'm whispering. How far out are you?", { how: 'urgent' }),
    L('mandi', 'Ten minutes. Kiki, where does Diego Vale\'s money go at the end of the night?', { how: 'urgent' }),
    L('kiki', "My ladies' husbands pay him, every month, whatever day it is. I do their nails in my kitchen with the blinds down, and when his car pulls up outside, they stop talking. All of them. Mid-sentence."),
    L('mandi', 'What car?'),
    L('kiki', "A yellow SUV, behind my block, engine running, a man in the back with a duffel. Last spring a man followed it home, and his wife found his cane hooked on the Riverwalk rail. Just the cane, Mandi.", { how: 'scared' }),
    L('mandi', "Then that's the bag I want.", { pre: 0.5 }),
    L('kiki', "Mandi, no - no. There are men at the other end who don't say sorry first, and he'll know it was you before you've found your keys. Let me ring someone. Please.", { how: 'urgent' }),
    L('mandi', "Who would you ring, Kiki? Tell me the road. That's all I'm asking you for.", { how: 'warm' }),
    L('kiki', "Lake Street, all the way west, to the warehouses. He never speeds. If you get hurt, I'm never doing your nails again.", { pre: 0.5 }),
  ],
  extra: [
    [L('kiki', "You know what this is, don't you? It's the horse again. Jay's horse, last place by a mile, and you stood at that rail till they walked it off.", { how: 'warm' }),
      L('mandi', 'It was limping, Kiki. Somebody had to look.', { how: 'warm' }),
      L('kiki', "And you went back at dawn to see if it had been fed. You go back, Mandi. That's the whole trouble with you.", { how: 'sad' }),
      L('mandi', 'It had been fed. The stable boy said nobody had ever come back to ask before.', { how: 'sad' })],
    [L('kiki', "Eleven thousand people watch me do nails every night. If anything happens to you, I'll go live and say your name to every one of them.", { how: 'urgent' }),
      L('mandi', "Keep the phone in your pocket tonight. I don't want his men looking at your window."),
      L('kiki', "It stays in my pocket. I'm not turning it off.")],
  ],
  wrap: [L('kiki', "I can see your lights. Park by the hydrant and don't come up, it's pulling out now.", { how: 'urgent' }),
    L('kiki', "And if a judge asks, it wasn't stealing. It was a refund. I'll swear to it.", { how: 'tease' })],
  hold: { pause: [L('kiki', "Mandi? Go on, I'll hold. Just don't let him see you.", { how: 'hushed' })], resume: [L('kiki', 'You are back. Tell me you only stopped for the light.', { how: 'urgent' })] } };

// ── step 2 · the tail: Kiki's second call. 5 main lines (1,063 m at speed 17 is 63 s: 2.5 x 55 = 137 words). Every word is about the
// tail, none of it narrates the road. The reacts keep her voice when the player goes wrong.
const KT = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 3, video: { office: 'greenroom' },
  lines: [
    L('kiki', "I've got your dot, and you're sitting on his tail. Too close. Let another car in between you, any car. He checks his mirrors, I've watched him do it from my window.", { how: 'urgent' }),
    L('mandi', 'Better?'),
    L('kiki', "Better. Two men on the lot, one at the gate and one on the dock. They don't touch the bag. They just sit on it till the morning count.", { how: 'urgent' }),
    L('mandi', 'So it is a bag and two men.'),
    L('kiki', "It's never just two men. Text me from the lot, even if it's only a full stop. I'll have my phone in my hand the whole time.", { how: 'hushed' }),
  ],
  wrap: [L('kiki', "It's stopped. Go slow. Leave the engine off, and - Mandi? Breathe.", { how: 'hushed' })],
  react: {
    tooClose: [L('kiki', "Too close! He'll see your lights, drop back.", { how: 'urgent' }), L('kiki', "Mandi, back off. You're on his bumper.", { how: 'urgent' })],
    lost: [L('kiki', "I've lost your dot. Keep going west, he doesn't turn off, I promise you he doesn't.", { how: 'urgent' }), L('kiki', 'Where did it go? Mandi, tell me you can still see him.', { how: 'urgent' })],
    hit: [L('kiki', "Was that you? Please tell me that was you and not him.", { how: 'scared' }), L('kiki', 'Was that a car or a bin? Whatever it was, keep moving.', { how: 'scared' })],
  } };

// ── step 6 · Red on the radio, as she walks in: the first thing the lot says. Fires once, inside 45 m of the warehouse.
const RADIO = { type: 'trigger', area: { '@': 'warehouse', r: 45 }, once: true, cue: 'walkie',
  say: { who: 'deckhand-red', text: "Dock, you there? Gate's dead. Somebody tell Blue a smoke is five minutes, not a career." } };


const M2 = { id: 'KC-2', title: "Kiki's Chair", vehicle: 'kastell', start: '@jay-lot', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'tail', 'sneak', 'fight'],
  stakes: "The night's takings are in a yellow SUV, and Kiki knows its route.", passLine: "She took Diego Vale's bag. His car was there.",
  steps: [
    { type: 'transition', kicker: '8:24 PM', text: 'WEST LOOP', sub: 'Two hours and thirty-six minutes.' },
    { type: 'drive', to: '@salon', objective: "Get to **Kiki's salon**", during: [K1] },
    // (speed 17: the leg stays the measured 1,063 m, 63 s. The objective names the body it is)
    { type: 'tail', name: 'the yellow SUV', car: 'suv', color: '#F2C200', route: ['@salon', '@warehouse'], ahead: 60, speed: 17, lostDist: 280,
      objective: 'Follow **the yellow SUV**. Stay out of its mirrors.', during: [KT] },
    // (the parked one is an SUV too: it was a "van" before, a different body from the car she followed)
    { type: 'car', name: 'derbysuv', car: 'suv', color: '#F2C200', at: '@warehouse' },
    // (the limousine is already there, forty metres off, dark and still: it has been the whole time. The first beat only looks at it. TEST: she must not see it clearly before the beat)
    { type: 'car', name: 'limo-kc', car: 'sedan', stretch: 2.6, color: '#0B0B0C', at: '@warehouse-far' },
    RADIO,
    // (two lookouts awake, one a gate man and one a dock man; seen brings his cars, not a flag nothing reads. TEST onDetect pursuit
    // on foot; TEST that neither cone covers where she starts. A beat about every 8 s: Kiki's texts and the radio)
    { type: 'stealth', mode: 'walk', to: '@warehouse', objective: 'Sneak through the lot to **the yellow SUV**.', checkpoint: true,
      units: [{ '@': 'warehouse', kind: 'scout', roam: 22, name: 'The lookout at the gate' }, { '@': 'warehouse', kind: 'scout', roam: 14, side: 1, name: 'The lookout on the dock' }],
      onDetect: { pursuit: { count: 2, level: 3 } },
      during: [{ type: 'dm', at: 5, from: 'kiki', text: 'my cousin says the gate man hates the rain and stands under the awning. go round the far side', secs: 7 },
        { type: 'dm', at: 14, from: 'kiki', text: 'the SUV is the one by the dock. keep low. you are doing it', secs: 6 }] },
    // (the take: hold F at the SUV. `prop: false`: the SUV is already there, and the engine must not park a second car)
    { type: 'search', at: '@warehouse', label: 'take the duffel from the yellow SUV', secs: 3, prop: false, objective: 'Take **the duffel** from the yellow SUV.' },
    // (one quick shot, no line, of the car that was there the whole time; she keeps the controls)
    { type: 'beat', shot: { cam: { rel: 'player', right: 0.7, up: 1.55, fwd: -1.6 }, look: '@warehouse-far', fov: 30 }, dur: 3.2 },
    { type: 'npc', who: 'deckhand-red', at: '@warehouse' },
    { type: 'npc', who: 'deckhand-blue', at: '@warehouse' },
    // (no timer: Red and Blue, full rules, and the limousine watching from forty metres)
    { type: 'fight', enemies: ['deckhand-red', 'deckhand-blue'], arena: '@warehouse', win: 'ko-all', rules: 'full', checkpoint: true, objective: 'Put **Red and Blue** down.',
      why: 'Two deckhands stopped her, and Diego Vale watched from his car.',
      during: [SAYAT(3, 'deckhand-red', "That's the count, it comes out of my pay if it's short. Put it down and walk, and I'll tell him it was a dog.", { how: 'urgent' }),
        SAYAT(12, 'mandi', "Tell him it wasn't a dog.", { how: 'urgent' })] },
    // (the limousine is gone: the beat looks at the same spot, now empty, and nobody says anything. Act I ends on the silence.)
    { type: 'car', name: 'limo-kc', remove: true },
    { type: 'beat', shot: { cam: { rel: 'player', right: 0.7, up: 1.55, fwd: -1.6 }, look: '@warehouse-far', fov: 30 }, dur: 5 },
  ] };

// ═══ LL-3 Lower Level (story pass 3, round 2): paste over everything from `// ── Mission 3: Lower Level ──` (BR1) to the end of `const M3 = {...}` in gen.mjs ═══
// (BR1, DUCKS, D2 and M3 are replaced. D2, the full-screen vcall to Diego, is deleted for good: the book room is a cutscene and
// his call is a ringing phone.) Helpers used, all already in gen.mjs: L, S1, SAYAT, say, P. Nothing new is needed.
// Mechanics (also in scripts/LL-3.md): a Blue radio trigger and a walk (enterCar) first; the roadblock is a STANDING step before the
// pursuit (STAGING fact 8: the GPS routes round a roadblock, so nothing in the text promises the player will meet it: it says
// "go through, or find a way round"); the pursuit is goal 'reach', 2 cars, level 3; "Okay, Kastell. Be a tank." is now an AREA trigger
// inside the pursuit's `during` (it fires at the ramp, not by the clock); Kiki's mid-chase text is cut (nobody reads at speed);
// the D2 vcall becomes a book-room cutscene + a ringing `call`; the "unknown number" dm moves here from MP-4.

// ── step 5 · Brick's car call on the pursuit: three lines and then nothing. Courteous; he never mentions the roadblock.
const BR1 = { type: 'call', who: 'brick', auto: true, inCar: true, at: 4, video: { office: 'car' }, register: 'fast',
  lines: [
    L('brick', "Miss Reyes, it's Brick. You've got something of Mr. Vale's in the back of that truck, and I'd like it on the road behind you. It's all he has asked me for tonight."),
    L('mandi', "My friend is in a room in that building, and your boss just told me what the bag is worth to him. I'm not leaving it on a road for you, Brick, not until I've seen it.", { how: 'urgent' }),
    L('brick', "Then I'll tell him you said no, and he won't be surprised. I'm two cars behind you, Miss Reyes, and I'm in no hurry."),
  ],
  react: {
    hit: [L('brick', "I heard that from here, Miss Reyes. A car won't take that twice."),
      L('brick', "That one will have to be explained to Mr. Vale, and I'd rather you explained it.")],
    lost: [L('brick', "That isn't the road I'd have chosen. Every ramp on this side of the river ends at one of his lots, Miss Reyes."),
      L('brick', "Go round the block as often as you like. There's nowhere in this part of the city to put a bag that size.")],
  } };

// ── step 7 · the duffel opened at her trunk: silence, a push in, one word, one full line.
const DUCKS = { type: 'cutscene', id: 'ducks', shots: [
  { props: [{ id: 'duffel', kind: 'duffel', at: { car: 'player', part: 'trunk' } }],
    cam: { prop: 'duffel', up: 1.3, fwd: 0.15 }, look: { prop: 'duffel', up: -0.1 }, fov: 42, dur: 2.5, inside: true },
  { props: [{ id: 'duffel', swap: 'duffel-open' }],
    cam: { prop: 'duffel', up: 1.15, fwd: 0.15 }, look: { prop: 'duffel', up: -0.1 }, move: 'push', amount: 0.22, fov: 42, dur: 5, inside: true,
    say: 'mandi', line: 'No.', how: 'hushed', pre: 1.2 },
  { cam: { rel: 'player', right: 0.4, up: 0.1, fwd: 1.2 }, look: { rel: 'player' }, move: 'push', amount: 0.1, warm: true, fov: 34, dur: 5.5,
    say: 'mandi', line: "There's no money in here. He had Brick chase me across half the city for ducks, and every one of them has a seven on it.", how: 'hushed', pre: 1.0 },
] };

// ── step 8 · the book room, a cutaway: Diego standing, Blue facing him, Brick by the door, Jay on his knees by the wall.
// (office-backstage at night, no hero in it. TEST: `kneel` and `walkHeavy` in that room; fallback room 'hideout'. No prop shows in a room.)
// 5 shots, 4 lines. The last shot holds on Jay's face with no line; a `transition` with sting 'hit' follows it.
// Continuity: she took the bag BEFORE the fight (KC-2), Diego watched from the limousine, Blue went round the back for a smoke (Red's KC-2 line).
// Blue is hit but not hurt past driving: Diego needs his hands tonight (he is at the pier in PP-5).
const BOOK = { type: 'cutscene', id: 'book-room',
  set: { room: 'office-backstage', light: 'night', people: [
    { who: 'diego', at: [0, -1.2], face: 'deckhand-blue', pose: 'idle' },
    { who: 'deckhand-blue', at: [0.2, 0.3], face: 'diego', pose: 'idle' },
    { who: 'brick', at: [1.6, 0.8], face: 'diego', pose: 'arms' },
    { who: 'jay', at: [-1.4, -0.4], face: 'diego', pose: 'kneel' }] },
  shots: [
    { cam: { rel: 'diego', right: 3.5, up: 1.4, fwd: 4 }, look: { rel: 'diego' }, fov: 46, dur: 4,
      say: 'deckhand-blue', line: "She took it out of the SUV while Red and I were round the back, Mr. Vale. We went after her, and she put us both on the ground.", how: 'scared' },
    { cam: { rel: 'diego', right: 0.4, up: -0.5, fwd: 1.8 }, look: { rel: 'diego', up: 0.15 }, fov: 36, dur: 4,
      say: 'diego', line: "I know what she did, Blue. I was at the far end of the lot in the car, and I watched you go round the back for a cigarette." },
    { cam: { rel: 'deckhand-blue', right: 0.3, up: 0.1, fwd: 1.3 }, look: { rel: 'deckhand-blue' }, fov: 34, dur: 4,
      say: 'deckhand-blue', line: "Give me till eleven, Mr. Vale, I know the truck, it's a black one, I saw the plate, I'll find her and I'll bring it back and I'll bring her too, I swear it, nine years and I've never once.", how: 'scared' },
    { cam: { rel: 'diego', right: -0.3, up: 0.05, fwd: 1.4 }, look: { rel: 'diego' }, fov: 32, dur: 4,
      act: [{ who: 'brick', walk: { to: [0.9, 0.2], secs: 4, clip: 'walkHeavy', then: 'idle' } }],
      say: 'diego', line: "Nine years, Blue, and I never once had to tell you what was in that bag. Brick. Not his hands, he'll be driving for me at half past nine." },
    { cam: { rel: 'jay', right: 0.3, up: 0.1, fwd: 1.2 }, look: { rel: 'jay' }, fov: 34, dur: 3.5 },
  ] };

// ── step 10 · Diego rings, and she answers on foot at her trunk. 5 lines. He answers nothing about the ducks; he gives her a pier and a time; he hangs up first.
// The pier at half past nine is PP-5's reason to be on the pier (the MP-4 harbor scene says it again). The river's "forty-one degrees / about ten minutes
// the use of his hands" stays word for word: BU-8 hands it back at the rail.
const DVCALL = { type: 'call', who: 'diego', ring: 8, lines: [
  L('diego', "I'm not upset about the bag, Miss Reyes, and I'd like you to hear that from me. Blue has a broken nose, and Jay watched him get it."),
  L('mandi', "Then you know I haven't got your money. What does it cost to get Jay out of that room?", { pre: 0.6, how: 'urgent' }),
  L('diego', "The river is forty-one degrees tonight. A man Jay's size keeps the use of his hands in it for about ten minutes, and the race goes off at eleven."),
  L('mandi', "That isn't a price, Mr. Vale. You've told me what happens to Jay if I do nothing, and not one word about what I'm supposed to do."),
  L('diego', "Be at the end of the pier below the wheel at half past nine. Jay will be standing beside me, and I'll give you the price then, in person. Leave the bag in your car, Miss Reyes."),
] };

const M3 = { id: 'LL-3', title: 'Lower Level', vehicle: 'kastell', start: '@warehouse', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'escape'],
  stakes: 'Brick is behind her, and he has stopped apologising.', passLine: '980 rubber ducks, every one a seven. Somebody paid for her taking them.',
  steps: [
    { type: 'transition', kicker: '8:46 PM', text: 'THE WAREHOUSES', sub: 'Two hours and fourteen minutes.' },
    // (Blue, on the ground by the SUV, calls her in on his radio: the first thing the lot says. He does not name her car and does not say where she is going)
    { type: 'trigger', area: { '@': 'warehouse', r: 60 }, once: true, cue: 'walkie',
      say: { who: 'deckhand-blue', text: "Brick, it's Blue. She's got the bag, she's in a black truck with the engine running, and I couldn't stop her. Tell him I couldn't stop her.", how: 'scared' } },
    { type: 'walk', to: '@warehouse', enterCar: true, objective: 'Get back in **the Kastell**.' },
    // (two black cars across the ramp. The GPS routes round a roadblock (STAGING fact 8), so the text offers both ways and nothing else in the mission depends on meeting it. TEST: that rammed or avoided, the chase reads the same)
    { type: 'roadblock', at: '@ramp', kind: 'crew', cars: 2, crew: 2, ram: true, ramSpeed: 12, text: 'Black cars across the ramp. Go through them, or find a way round.' },
    // (a chase to a place, two cars, from a standing car, with a checkpoint; `behind` 120 so the first seconds are hers. TEST the idle-fail time (about 10 s from standing); Brick's call opens at 4 s so she is rolling)
    { type: 'pursuit', checkpoint: true, kind: 'crew', name: "Brick's cars", level: 3, count: 2, behind: 120, goal: 'reach', to: '@lower-level', sting: 'screech', shake: 0.3,
      alert: "Two black cars, and the first one is Brick's.", objective: 'Get to **the lower level** with the bag.',
      during: [BR1,
        // (the plant for BU-8's jump, tied to the ramp by place, not by the clock)
        { type: 'trigger', area: { '@': 'ramp', r: 45 }, once: true, say: { who: 'mandi', text: 'Okay, Kastell. Be a tank.', how: 'urgent' } }] },
    { type: 'search', at: '@lower-level', on: 'ride', part: 'trunk', label: 'open the duffel', secs: 2, objective: "Open **the duffel** in the Kastell's trunk." },
    DUCKS,
    BOOK,
    // (black and the blow together: a cutscene's sting plays as it starts, so the hit is on this card)
    { type: 'transition', kicker: '8:55 PM', text: 'THE BOOK ROOM', sub: 'Two hours and five minutes.', secs: 3, sting: 'hit' },
    DVCALL,
    // (Gloria, from an unknown number; MP-4 starts from its own transition)
    { type: 'dm', name: 'Unknown number', text: "I keep his books. I know what's in your trunk, and what it's for. Mirror plaza. Come alone, and turn your lights off when you stop.", secs: 9 },
    say('mandi', "Somebody inside that house is frightened enough to text a stranger. I know exactly how that feels.", { wait: true, pre: 0.6, how: 'hushed' }),
  ] };

// ═══ MP-4 Mirror Park (story pass 3, round 2): paste over everything from `// ── Mission 4: Mirror Park ──` (JB) to the end of `const M4 = {...}` in gen.mjs ═══
// (JB, G1, GL, DG and M4 are replaced; the soft DEADLINE timer and its stop are deleted; the "unknown number" dm moved to LL-3.)
// Helpers used, all already in gen.mjs: L, V, Ev, SAYAT, P, S1. Nothing new is needed.
// Mechanics (also in scripts/MP-4.md): Gloria's video call is in `car`, not the powder room, and a static grey sedan stands where she says it does
// (a `car` step, TEST `back`, removed before the convoy); three shared pages; the convoy is speed 18 (62 s), band [6, 45], hard fail; Diego's call
// waiting comes at 14 s and his cars at 38 s (after he has said they are coming); Jay's call has a `wrap` so it can end without a sign-off line if she
// drives fast; a Kiki text at 78 s replaces the 100 s/118 s pair that most players never heard; Gloria gets an `npc` body at the harbor and a cutscene.

// ── step 1 · Jay's whispered call on the drive to the mirror plaza. No jokes. The plant: the race seven, filled with lead, by his own hands.
// 8 main lines, about 215 words (the 133 s leg pays 312 at pace; a fast 98 s drive pays 225), and a wrap that ends the call whenever she arrives.
const JB = { type: 'call', who: 'jay', auto: true, inCar: true, at: 2, register: 'whisper', video: { office: 'backstage', blur: true },
  lines: [
    L('jay', "There was a phone in a drawer, Mandi, and the man at the door has his back to me. Blue's on a crate with a towel on his face, and they told him he still drives tonight.", { how: 'hushed' }),
    L('mandi', "Diego told me about Blue's nose. I took that bag without knowing anyone would pay for it, and I'm going to say that to Blue's face when this is over.", { how: 'warm' }),
    L('jay', "Brick put the towel on himself and held it there, and that was somehow the worst part, he was so careful with him. Where are you, I can hear wipers.", { how: 'hushed' }),
    L('mandi', "I'm on Wacker in the rain, about to meet a woman who says she keeps his books. Tell me what they've got you doing back there.", { how: 'urgent' }),
    L('jay', "A bench, and a tub of lead, and I'm pouring it down a hole in the bottom of one duck a cupful at a time, and Mandi, it's seven. It's my duck. I'm making my own bet sink.", { how: 'scared' }),
    L('mandi', "Then keep pouring, and keep your face still, and don't give Brick a reason to look at you. I'm going to find out who she is, and then I'm coming to get you.", { how: 'urgent' }),
    L('jay', "She's a trap, you know. Nobody in that house is on our side, and you're going anyway, aren't you. You've got your voice on.", { how: 'hushed' }),
    L('mandi', "Your jacket's on my passenger seat, folded, and it still smells like the bar. I'm not giving it to anyone but you.", { how: 'warm' }),
  ],
  wrap: [L('jay', "Somebody's coming down the hall, so I'm putting it back where I found it. I'm trying, Mandi. I'm really trying to be worth the drive.", { how: 'hushed' })] };

// ── Kiki, at 78 s, so the last stretch of the leg has a beat and the plaza has a name before Gloria says it. Short enough to read at a red light.
const KIKIDM = { type: 'dm', at: 78, from: 'kiki', text: "i asked around. the book lady is Gloria Steele, and everybody who's met her says the same thing: she's the most careful person in the building. be careful what she needs from you.", secs: 7 };

// ── Gloria's own car, standing where she says it is (twenty metres off the plaza), until the convoy takes over. TEST the `back` offset (OF-1's limousine uses it).
const GCAR = { type: 'car', name: 'gloriacar', car: 'sedan', color: '#7C8A96', at: '@mirror', back: 20 };

// ── step 2 · Gloria in her grey sedan, twenty metres off, who will not get out. Full screen over the plaza, `live: 'wait'` (she is parked).
// 15 lines, three shared pages (the book; the outgoing; the monthly). Mandi reads the guarantor line herself and says what it means before Gloria does.
const G1 = { type: 'vcall', id: 'g1', title: 'Gloria Steele · Private', time: 'night', live: 'wait', people: [
  { who: 'gloria', office: 'car', label: 'Gloria Steele', sub: 'her grey sedan · 20 m off', cam: 'close' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the mirror plaza', cam: 'low' }],
  lines: [
    V('gloria', "Please don't speak until I've finished, because I'll only manage this once. The seven in tonight's race has lead glued inside its keel, and he's been selling it at forty to one.", { how: 'hushed' }),
    Ev('share', 'gloria', { slide: { title: 'DUCK DERBY · BOOK · NOVEMBER', lines: ['No. 7 race duck: weighted keel', 'Practice sevens: 980, unweighted, missing', 'Odds sold on seven: 40 to 1'], big: '40 : 1' } }),
    V(P, "Jay is pouring that lead right now. He called me from a drawer phone ten minutes ago, and I didn't understand what I was hearing until you said keel."),
    V('gloria', "Then you've seen half of it. The ducks in your trunk are the practice sevens, the ones he floats for the crowd, and on the night the real seven is the only one that sinks."),
    V(P, "He stood at the far end of that lot and watched me carry them off, Gloria. A man who needed those ducks would have stopped me at the gate."),
    Ev('unshare', 'gloria'),
    V('gloria', "I don't know why he let you, and it frightens me that I don't. This next page is the one he doesn't know I copied, so please look at it quickly.", { how: 'hushed' }),
    Ev('share', 'gloria', { slide: { title: 'OUTGOING', lines: ['Velvet Lake Casting: retainer', "Swim '27 · client DV · Look Fourteen", 'Paid October 28'] } }),
    V(P, "Look Fourteen is my number, and DV is the client who watched from behind a dark screen. He paid for that afternoon on October twenty-eighth, and I shivered for him like I'd earned it.", { pre: 0.8, how: 'hushed' }),
    V('gloria', "There's a contract in his desk with your name already typed on it, and it was printed before you ever walked into the room."),
    V(P, "The guarantor line on Jay's slip says M. Reyes, in a hand that isn't his or mine, and I've carried it in my pocket all night. I've been hunting forty thousand dollars for a man who never wanted it."),
    V('gloria', "Jay was the cheap way in, Miss Reyes. It was never the forty thousand he wanted. It was you owing him.", { how: 'hushed' }),
    Ev('unshare', 'gloria'),
    V(P, "Then I'm done paying him back. Whatever happens next is going to cost him something.", { how: 'urgent' }),
    Ev('share', 'gloria', { slide: { title: 'MONTHLY', lines: ['Bridge house, Michigan Ave', 'Paid on the first · 19 years'], big: '19 YRS' } }),
    V('gloria', "There is one thing he pays for that isn't in the book. On the first of every month for nineteen years, the same sum has gone to the bridge house on Michigan Avenue, to a man named Walter."),
    V(P, "Nineteen years is a long time to pay a man at a bridge. What did he tell you it was for?"),
    V('gloria', "I asked once, in my first year. He said it was for the bridge, and then he didn't finish the sentence, and I have never heard him leave one unfinished before or since."),
    Ev('unshare', 'gloria'),
    V('gloria', "I'm not going back to that house tonight. Follow me to the harbor drive and stay close, and I'll send you the one rule he has never broken."),
    V(P, "Then go, and I'll be right behind you. If a car turns in that you don't like, I'll put mine in the way.", { how: 'urgent' }),
  ] };

// ── step 4 · the convoy. Gloria's car call: Gloria and Mandi until Diego interrupts at 14 s; Gloria's last two lines come after he hangs up.
const GL = { type: 'call', who: 'gloria', auto: true, inCar: true, at: 3, video: { office: 'car' },
  lines: [
    L('gloria', "I'm taking Wacker, because the lights are timed and he knows I know it. Stay right behind me, and if I go through one, you come with me.", { how: 'hushed' }),
    L('mandi', "I'm on your bumper. Tell me the second you see a car you recognise.", { how: 'urgent' }),
    L('gloria', 'I signed the registration for every car he owns, and one of them has just turned onto Wacker behind us.'),
    L('mandi', "I can see it. Don't look back, Gloria, and don't slow down.", { how: 'urgent' }),
    L('gloria', "There's a red light ahead, and I have never run one in my life, and I'm going through this one. Stay right behind me.", { how: 'scared' }),
  ],
  wrap: [L('gloria', "This is the harbor drive. Please don't come to my window, Miss Reyes, because if they're watching, that's the car they'll look at.", { how: 'hushed' })],
  hold: { pause: [L('gloria', "That's another line coming in, so take it. I'll slow down at the next corner, but I won't stop.", { how: 'hushed' })],
    resume: [L('gloria', "You were gone a long time. I think I know who that was, and you don't need to tell me.")] },
  react: {
    tooClose: [L('gloria', "You're right on my bumper. Drop back a little, or you'll be the first thing anyone sees."), L('gloria', "I can't think with your grille in my mirror. A little more room, please.")],
    hit: [L('gloria', "Careful, the book is on the seat behind me. I'd rather it didn't end up in the road."), L('gloria', "That was my back door. I know you didn't mean it, but once is enough.")],
  } };

// ── step 4 · Diego as call waiting at 14 s: three lines, the most frightening thing in the act. He hangs up first. His cars come at 38 s, after he has said so.
const DG = { type: 'call', who: 'diego', auto: true, inCar: true, at: 14, interrupts: true, video: { office: 'backstage' },
  lines: [
    L('diego', "Gloria has kept my books for eleven years, Miss Reyes, and she has never once been late. Her phone is on Wacker tonight, and so is yours."),
    L('mandi', "She's driving home, and I'm driving behind her. If you've got a problem with that, you can take it up with me.", { pre: 0.6 }),
    L('diego', "I'll take it up with her. Two of my cars are already on their way, and I'd sooner you weren't beside her when they arrive."),
  ] };

// ── step 4 · a pursuit beside the convoy (TEST): his cars come at 38 s and go when the convoy ends.
const MPCHASE = { type: 'pursuit', at: 38, kind: 'crew', count: 2, level: 3, goal: 'lose', behind: 60, name: 'His cars', alert: 'Two of his cars are behind you.' };

// ── step 6 · Gloria at the harbor drive: she does not get out. Three shots, four lines.
const PAGE = { type: 'cutscene', id: 'page', shots: [
  { frame: 'two', on: 'gloria', at: 'player', dur: 8,
    lines: [L('gloria', "I've never run a red light before tonight, and I kept waiting for the car to refuse. The book stays with me, because it's the only thing in my life that's mine.", { how: 'scared' }),
      L('mandi', "Then keep it, and keep driving. Go somewhere with police in it, Gloria, and don't tell me where.", { how: 'warm' })] },
  { frame: 'close', on: 'gloria', dur: 4.5,
    ...S1(L('gloria', "There's one rule he has never broken, and I'm sending it to your phone now. Read it before you decide what to do next.", { how: 'hushed' })) },
  { frame: 'close', on: 'player', dur: 6, warm: true,
    ...S1(L('mandi', "He wants me at the end of a pier at half past nine, with a pen in my hand. I'll read your page on the way, and I'll walk out there knowing more than he thinks I do.", { pre: 0.5 })) },
] };

const M4 = { id: 'MP-4', title: 'Mirror Park', vehicle: 'kastell', start: '@lower-level', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'follow'],
  stakes: 'Someone who keeps his books wants to meet. Alone.', passLine: 'He bought her audition. He wants her owing him.',
  steps: [
    { type: 'transition', kicker: '9:07 PM', text: 'THE MIRROR PLAZA', sub: 'One hour and fifty-three minutes.' },
    { type: 'drive', to: '@mirror', objective: 'Get to **the mirror plaza**.', during: [JB, KIKIDM] },
    GCAR,
    G1,
    // (her own sedan is replaced by the convoy's: remove the static one first. The convoy is the measured 1,115 m in 62 s; hard fail with a checkpoint; `why` says what happened)
    { type: 'car', name: 'gloriacar', remove: true },
    { type: 'convoy', checkpoint: true, route: ['@mirror', '@harbor'], speed: 18, car: 'sedan', color: '#7C8A96', name: "Gloria's car", who: 'gloria', band: [6, 45], hp: 120, fail: 'hard',
      why: "Gloria's car stopped, and his men reached it.", objective: "Follow **Gloria's car** to the harbor drive. Stay close behind.",
      during: [GL, DG, MPCHASE] },
    { type: 'npc', who: 'gloria', at: '@harbor' },
    PAGE,
    { type: 'dm', from: 'gloria', text: 'Seven, to win: forty to one. The book takes any bet on seven until the whistle, from anyone. He has never refused one, and he has never once failed to pay a winner.', secs: 10 },
  ] };

// ═══ PP-5 Pier Pressure (story pass 3, round 2): paste over everything from `// ── Mission 5: Pier Pressure ──` (BE2) to the end of `const M5 = {...}` in gen.mjs ═══
// (BE2, C1, SIGN, C2, BRICK and M5 are replaced. C1 and C2, the live video calls, are deleted for good: the offer is a cutscene.)
// Helpers used, all already in gen.mjs: L, SAYAT, S1, P. Nothing new is needed.
// Mechanics (also in scripts/PP-5.md): Bernie's call is one story; a ringing `call` from Simone and a `dm` of the contract's terms; five bodies at the
// pier before she walks out; the walk has a Mandi line at 3 s, a Kiki text at 20 s, a Mandi line at 42 s and an area trigger in which Diego speaks across
// the boards as she comes within 70 m (a beat every 17 to 27 s at a jog); the offer, the price and Diego's order are cutscenes (no vcall); the choice keeps
// both refusals but its replies change; Jay walks away alone (a negative `fwd`, TEST) between the price and the order; the Brick fight is `survive` for 40 s
// with Brick, Red and Blue (hp 100); Brick's tip is a cutscene after it, then Kiki's text.

// ── step 1 · Bernie on the drive: ONE story, about 150 words against the 160 the leg pays.
const BE2 = { type: 'call', who: 'bernie', auto: true, inCar: true, at: 3, video: { office: 'car' },
  lines: [
    L('bernie', "Kiki told me he wants to see you tonight, and I've been sitting here with the engine off trying to say something I should have said fifteen years ago. I'm no good at it, so bear with me.", { how: 'warm' }),
    L('mandi', "Take your time, Bernie. I've got the whole drive, and I'd rather hear it from you than from anybody.", { how: 'warm' }),
    L('bernie', "There was a girl, nineteen years old, and I put her on one of his shows. Oh, sweetheart, she was so pleased. She came home with a contract she couldn't read, and by spring I couldn't find her."),
    L('mandi', "You never told me that. I've known you for six years, and you've never said a word."),
    L('bernie', "I never told anybody. I called it the business, and I stopped booking girls on his shows and never asked myself why. Whatever he puts in front of you, don't sign it, and call me after.", { how: 'urgent' }),
    L('mandi', "I'm not signing anything, Bernie. I'm going to get Jay, and then I'm going to call you from the car.", { how: 'urgent' }),
    L('bernie', "I'll be here with the phone on my knee. It's a cold night for sitting, but I've got a thermos, so don't you worry about me.", { how: 'warm' }),
  ],
  wrap: [L('bernie', "Go on, then. I'll keep the phone on my knee.", { how: 'warm' })] };

// ── step 2 · Simone rings as she parks: she has learned who her client is. A ringing call she answers on the spot (7 lines).
const SIMCALL = { type: 'call', who: 'simone', ring: 8, lines: [
  L('simone', "Mandi, it's Simone Vance. Ten minutes ago I found out who has been paying my invoices since spring, and I thought you should hear it before you see what he's brought."),
  L('mandi', "I worked that out in the car, about the time I understood the shiver. He's at the end of the pier, and I'm at the bottom of it."),
  L('simone', "I cashed his cheques for six years and never asked who signed them. Nobody told me to look away, Mandi. I did that on my own."),
  L('mandi', "You asked tonight, and that's more than most people would. What's in the paper he's brought?", { how: 'warm' }),
  L('simone', "It's longer than you think, and the third line is the one that matters. I've sent you the terms, so read that one twice."),
  L('mandi', "I'll read it on the boards in front of him, and then I'll give it back. Thank you for ringing me yourself, Simone."),
  L('simone', "Then go and say no to his face, Mandi. You were the only thing I saw today that wasn't squinting, and I'd like to tell you so properly when this is over."),
] };
const TERMS = { type: 'dm', name: 'Velvet Lake Casting', text: 'EXCLUSIVE ENGAGEMENT · CLIENT D. VALE. Signatory: M. Reyes (Look Fourteen). 1. Term: ten (10) years. 2. The debt on No. 41 ($40,000) passes to the signatory. 3. The signatory is entered in the client\'s book as No. 42 for the term.', secs: 10 };

// ── step 9 · the walk out to the wheel, over a jog (85 s): Mandi at 3, Kiki's text at 20, Mandi at 42, then Diego's voice across the boards at 70 m.
const PIERWALK = { type: 'walk', to: '@pier', leaveCar: true, objective: 'Walk out the pier to **the wheel**.',
  during: [SAYAT(3, 'mandi', "Whatever happens out there, I'm not letting him see me count my steps.", { how: 'hushed' }),
    { type: 'dm', at: 20, from: 'kiki', text: "my cousin works the kiosk at the pier. he says the wheel's been shut to the public since seven and nobody's allowed past the rope. whoever's out there, he paid for the place to be empty.", secs: 8 },
    SAYAT(42, 'mandi', "He looks smaller out there than he does in my head, and I'm going to have to say no with him watching.", { how: 'hushed' }),
    { type: 'trigger', area: { '@': 'pier', r: 70 }, once: true, say: { who: 'diego', text: "Take your time, Miss Reyes. I've been here an hour, and I am in no hurry.", how: 'hushed' } }] };

// ── step 10 · the offer, under the wheel. 10 shots, 9 lines. Diego knows one thing he should not (what Bernie said in the car); Jay says one thing, and it is not a joke.
const OFFER = { type: 'cutscene', id: 'offer', shots: [
  { frame: 'wide', on: 'player', at: 'diego', dur: 3.5 },
  { frame: 'low', on: 'diego', ...S1(L('diego', "Thank you for walking out, Miss Reyes. Bernie Szabo told you in the car to hand back whatever I gave you, and he was right to say it, but you'll want to hear mine before you decide.")) },
  { frame: 'ots', on: 'player', at: 'diego', ...S1(L('mandi', "Then you've been listening to my calls. Say what you brought me out here to say, Mr. Vale.", { pre: 0.6 })) },
  { frame: 'close', on: 'diego', ...S1(L('diego', "A man loses his house on a horse and the whole street knows by Friday. Lose it on a rubber duck, and he comes to me in the dark and asks for another week, and never mentions it again.")) },
  { frame: 'react', on: 'jay', dur: 1.2 },
  { frame: 'close', on: 'diego', ...S1(L('diego', "In all the years I've run it, nobody has called the police about a rubber duck, Miss Reyes. They are ashamed, and I have never had to ask them to be.")) },
  { frame: 'close', on: 'player', ...S1(L('mandi', "You could have had forty thousand dollars out of Jay by Friday, and you know it. Why does it have to be me standing on this pier?")) },
  { frame: 'close', on: 'diego', ...S1(L('diego', "I chose you on the twenty-eighth of October, from a list, before I had seen your face. Thirty women squinted at that fan, and you were the first to shiver, and it pleased me to find I was right.")) },
  { frame: 'two', on: 'jay', at: 'player', ...S1(L('jay', "Don't sign it. I was in the back room for an hour, and I read a drawer full of these. Every one has a number on it, and every number's still working it off, so don't, whatever he does to me.", { how: 'scared' })) },
  { frame: 'ots', on: 'diego', at: 'player', ...S1(L('diego', "One signature, and Jay walks to your car now. Refuse, and he walks the other way, and I'll write down that you were given the choice.")) },
] };

// ── step 11 · her answer, both refusals (a flag the later lines may read). 8 s; the default is the first. (There is no contract prop: the options never hand anything back.)
const SIGN = { type: 'choice', prompt: "Sign Diego's contract?", who: 'mandi', timeout: 8, default: 0, options: [
  { text: 'Refuse, and ask for Jay', reply: "I'm not signing it. Give me Jay, and keep your paper.", set: { flags: { refused: 'back' } } },
  { text: 'Tell him to his face', reply: "No. You put my name on Jay's slip without asking me, and you're not getting it on anything else.", set: { flags: { refused: 'said' } } }] };

// ── step 12 · the price, part one: Diego's answer, and Mandi to Jay across twenty metres of boards. Then Jay walks away alone (step 13).
const PRICE = { type: 'cutscene', id: 'price', shots: [
  { frame: 'close', on: 'diego', ...S1(L('diego', "Then I'll write it down as you gave it, Miss Reyes. Jay, go back to the car.")) },
  { frame: 'close', on: 'player', ...S1(L('mandi', "Jay, look at me. I'm coming back for you before this night is over, and when I do, you're getting in my car.", { how: 'hushed' })) },
] };

// ── step 14 · the price, part two: Jay small on the boards, and Diego's order, plain and by name.
const ORDER = { type: 'cutscene', id: 'order', shots: [
  { frame: 'wide', on: 'jay', dur: 4 },
  { frame: 'low', on: 'diego', ...S1(L('diego', 'Brick, Red, Blue. You have forty seconds.')) },
] };

// ── step 20 · Brick's tip, after the forty seconds. He stopped when he was told to stop, and gives her one thing he was not told to.
const FORTY = { type: 'cutscene', id: 'forty', shots: [
  { frame: 'two', on: 'brick', at: 'player', dur: 9,
    lines: [L('brick', "They move him from the stadium lot at ten, in the car you saw him get into. I wasn't asked to tell you that, and if anyone asks, I didn't."),
      L('mandi', "Why would you tell me that?", { how: 'warm' })] },
  { frame: 'close', on: 'brick', dur: 5, ...S1(L('brick', "Because I hit a man tonight who stood next to me for nine years, and I'd like to have done one thing since that I could tell my mother.")) },
  { frame: 'close', on: 'player', dur: 4, ...S1(L('mandi', "Then go home, Brick. Don't be where he can find you.", { how: 'warm' })) },
  { frame: 'close', on: 'brick', dur: 3, ...S1(L('brick', "I'll be where I always am, Miss Reyes.")) },
] };

const M5 = { id: 'PP-5', title: 'Pier Pressure', vehicle: 'kastell', start: '@ohio', time: 'midnight', weather: 'wind', card: 'slam', verbs: ['drive', 'fight'],
  stakes: 'Diego Vale is on the pier, and Jay is with him.', passLine: 'She said no to his face. Jay paid for it first.',
  steps: [
    { type: 'transition', kicker: '9:31 PM', text: 'THE PIER', sub: 'An hour and twenty-nine minutes.' },
    { type: 'drive', to: '@pier-foot', objective: 'Get to **the pier**.', during: [BE2] },
    // (Simone rings as she parks, then the terms arrive as a text; five bodies stand at the far end before she gets out: he is always there first)
    SIMCALL, TERMS,
    { type: 'npc', who: 'diego', at: '@pier' },
    { type: 'npc', who: 'brick', at: '@pier' },
    { type: 'npc', who: 'deckhand-red', at: '@pier' },
    { type: 'npc', who: 'deckhand-blue', at: '@pier' },
    { type: 'npc', who: 'jay', at: '@pier' },
    PIERWALK,
    OFFER, SIGN,
    PRICE,
    // (Jay walks back toward the pier foot, alone. TEST: a negative `fwd` walks him away along her heading)
    { type: 'npc', who: 'jay', at: '@pier', walk: { fwd: -25, secs: 10 } },
    ORDER,
    { type: 'npc', remove: 'jay', who: 'jay' },
    { type: 'npc', remove: 'diego', who: 'diego' },
    // (forty seconds on her feet against three: `survive` lasts exactly the timer; TEST who is left standing when it ends)
    { type: 'fight', checkpoint: true, enemies: ['brick', 'deckhand-red', 'deckhand-blue'], arena: '@pier', win: 'survive', timer: 40, rules: 'full', hp: 100, sting: 'hit',
      objective: 'Stay on your feet for **forty seconds**.', why: 'Brick, Red and Blue put her down.',
      during: [SAYAT(1, 'brick', "Hands up, Miss Reyes. I'd like you to be able to use them afterwards.", { how: 'hushed' }),
        SAYAT(12, 'deckhand-red', 'Where did she learn that? Blue, get round the side of her!', { how: 'urgent' }),
        SAYAT(20, 'deckhand-blue', "My eye's swollen shut, Brick, I can't see her on my left!", { how: 'scared' }),
        SAYAT(28, 'mandi', 'Not the coat! Let go of the coat, Red!', { how: 'shout' }),
        SAYAT(35, 'brick', "You're better than he told us, Miss Reyes. I'd keep that to yourself.", { how: 'hushed' })] },
    { type: 'npc', who: 'brick', at: '@pier' },
    FORTY,
    { type: 'dm', from: 'kiki', text: "bernie keeps ringing me every two minutes and i keep telling him you're fine. you are fine, right? i'm telling everyone you're fine. please call him.", secs: 8 },
  ] };

// ── WW-6 Wrong Way Jay · story pass 3 (28 Nov). Paste over KW, R1, R2 and M6 (gen.mjs 743 to 855). R2 (the sponge scene) is cut.
// New consts: WW_JACKET, WW_CREW, WW_WALKBACK, WW_LEAVING. ACT2_END (Act II's end card, the red cliff) is the opening group's (OPENING.mjs.txt). Helpers used: L, V, Ev, say, SAYAT, S1, P (all in gen.mjs's header).
// Delivery notes sit in the trailing comments; the tag in the code is the engine's own.

// Kiki's tail call (whisper): she is doing Mrs. Dolan's nails three feet from the phone. 8 main lines and a wrap (pass 3b: the cake gag is planted once and paid once, by Kiki; June is planted by Mandi's own mouth,
// not by a cousin; no roll-call; the plan is said once).
const KW = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 3, video: { office: 'greenroom' }, register: 'whisper',
  lines: [
    L('kiki', "Mrs. Dolan's under the dryer, so I'm talking to the wall. She thinks I'm ordering a cake. Dee called from the stadium, and it's bad, but it could be worse.", { how: 'hushed' }), // fast, hand cupped round the phone
    L('mandi', "Tell me the bad part first. What does your cousin know about the limousine in front of me?", { how: 'hushed' }), // she wants the facts
    L('kiki', "Jay's in the back. They'll make him wash it with a bucket in the rain until ten, so he's cold and slow when they walk him to the river.", { how: 'hushed' }), // reporting; the end goes flat
    L('mandi', "So that's what the bucket is for. How many men are in that lot, and which way do they walk?", { how: 'angry' }), // anger pointed at the method; the question is real
    L('kiki', "Two deckhands, a red cap and a blue cap, walking the rows in a circle. Dee says the blue one is the man Brick hit, and he flinches when anybody laughs.", { how: 'hushed' }), // the human detail
    L('mandi', "Then I leave the Kastell by the wall and go in on foot, on the dark side. I'm not coming out without him.", { how: 'urgent' }), // the plan, said once
    L('kiki', "I'm not telling you not to go. I'm telling you I'll be the one handing you tissues next week, when you've forgiven him again.", { how: 'hushed', pre: 0.5 }), // straight; it costs her; no signpost
    L('mandi', "I said I was done in June, and I meant it. I'm only going because nobody should be washing a limousine in the rain in November.", { how: 'warm' }), // dry, inside a working sentence; the plant for June; she is lying to both of them
  ],
  extra: [
    [L('kiki', "Bernie's parked on Dearborn, and he texted me one word, which was sweetheart. I don't think he knew what to put after it.", { how: 'hushed' }),
      L('mandi', "Tell him I'm all right, and that I haven't signed anything.", { how: 'warm' })],
    [L('kiki', "And if he won't come? He gets stubborn when he's embarrassed.", { how: 'hushed' }),
      L('mandi', "Then he can be embarrassed in the car. He doesn't get a vote once he's in the Kastell.", { how: 'hushed' })],
  ],
  wrap: [
    L('kiki', "Okay. That's the lot, right there. Go and get him, and I'll go back to my cake.", { how: 'warm', pre: 0.4 }), // the cake gag paid once, by the person who planted it; the arrival line
  ],
  react: {
    tooClose: [L('kiki', "You're on his bumper. Back off, he's got a mirror and he knows how to use it.", { how: 'hushed' }), L('kiki', "He just looked in his mirror. Drop back a block.", { how: 'hushed' })],
    lost: [L('kiki', "You've lost him. The stadium's north, keep going up the lake.", { how: 'hushed' }), L('kiki', "Look for the black roof, not the taillights.", { how: 'hushed' })],
    spotted: [L('kiki', "They saw you. The man in front is on the radio, so turn off and come back around.", { how: 'hushed' }), L('kiki', "He's watching you in his mirror. Take the next street and wait.", { how: 'hushed' })],
  } };

// THE REUNION (the emotional centre): 10 shots, 11 lines, about 70 s. The bucket, the suds and the sponge stay; his hands do not work, so the sponge drops.
// Pass 3b: Mandi CUTS Jay's practised apology (cut 0.85) and asks for the one he has not said; June is explained once, here, by Jay; the hug is deflection ("you're freezing").
const R1 = { type: 'cutscene', id: 'reunion', shots: [
  { props: [{ id: 'bucket', kind: 'bucket', at: { car: 'limo6', part: 'side', side: 1, along: -1.2 } }, { id: 'suds', kind: 'suds', at: { car: 'limo6', part: 'hood' } },
      { id: 'suds2', kind: 'suds', at: { car: 'limo6', part: 'roof', along: 1.2 } }, { id: 'sponge', kind: 'sponge', at: { hold: 'jay', hand: 'right' } }],
    frame: 'two', on: 'jay', at: 'player', move: 'push', amount: 0.1, dur: 5.5, lines: [
      L('jay', "You came. I told the limousine you would, about an hour ago, and I think that's the only reason I kept washing it.", { how: 'hesitant' }), // he thinks he is imagining her
      L('mandi', "Put the sponge down, Jay. Red and Blue are around the back, and they'll be past the front of this car in a minute.", { how: 'hushed', pre: 0.8 })] }, // quiet, practical, she has to stop herself shaking
  { frame: 'react', on: 'jay', dur: 1.6 },
  { props: [{ id: 'sponge', drop: true }], frame: 'ots', on: 'player', at: 'jay', dur: 5, lines: [
      L('jay', "I would, but I can't feel my fingers. I only know I'm holding it because I can see it.", { how: 'sad' }), // he drops it on "see it"
      L('mandi', "Then don't hold anything. Are you hurt anywhere that isn't your hands?", { how: 'warm', pre: 0.6 })] }, // alarm under a plain question
  { frame: 'close', on: 'jay', dur: 5.5, ...S1(L('jay', "My knees, from the hubcaps. The one in the blue cap lent me his scarf for ten minutes and then took it back, and he said sorry when he did.", { how: 'sad' })) }, // a list, because a list is easier than the other thing
  { frame: 'two', on: 'jay', at: 'player', dur: 9, lines: [
      L('jay', "I'm sorry, Mandi. For tonight, and the forty thousand, and for calling you every time I'm in trouble and never when I'm not.", { how: 'sad', pre: 0.5, cut: 0.85 }), // the practised apology, and she can hear that it is
      L('mandi', "Not those. You've been rehearsing those since the bucket. Which one are you really sorry about?", { how: 'hushed', pre: 0.4 })] }, // she cuts him on "never when I'm not"; then the real question
  { frame: 'close', on: 'jay', dur: 6, ...S1(L('jay', "June. The rent, and you finding out from the landlord, in the hallway, with the laundry. I couldn't pick up the phone and tell you myself.", { how: 'sad', pre: 1.0 })) }, // plain; the sentence stays whole; this is where the player learns what June was
  { frame: 'two', on: 'player', at: 'jay', dur: 5, act: [{ who: 'player', hug: 'jay' }, { who: 'jay', hug: 'player' }],
    ...S1(L('mandi', "I know you are. Don't read anything into this, I'm only holding on because you're freezing.", { how: 'warm', pre: 1.0 })) }, // tenderness sideways; the feeling is never named
  { frame: 'close', on: 'jay', dur: 4.5, ...S1(L('jay', "I did the roof, though. The man said he'd know if I skipped it, and I wanted you to know I didn't.", { how: 'hushed', pre: 0.6 })) }, // the thing he can offer
  { frame: 'ots', on: 'jay', at: 'player', dur: 5.5, ...S1(L('mandi', "That's all you get until we're out of this lot. The Kastell's behind the third row. Walk beside me, and when I say get in, get in.", { how: 'urgent', pre: 0.5 })) }, // the practical voice is back
] };

// THE JACKET BEAT (at the Franklin lot, the chase over): flirting by talking about something else. The jacket is on screen (jacket-folded on her seat).
const WW_JACKET = { type: 'cutscene', id: 'jacket', shots: [
  { props: [{ id: 'jacket', kind: 'jacket-folded', at: { car: 'player', part: 'seat', side: -1 } }], frame: 'two', on: 'player', at: 'jay', dur: 6, lines: [
      L('jay', "That's my jacket, on your seat. I left it on the hook by your door in June, and I told myself it was so I'd have to come back.", { how: 'warm' }), // the half-smile he doesn't know about
      L('mandi', "It was raining and it was hanging by my door. Don't read anything into it. You can put it on when your hands work.", { how: 'warm', pre: 0.6 })] }, // deflects; protests too much
  { frame: 'close', on: 'jay', dur: 5, ...S1(L('jay', "Thank you for coming to get me. Nobody has ever driven across this city in the rain for me, and I wanted you to know I noticed.", { how: 'warm', pre: 0.5 })) }, // sideways thanks
  { frame: 'close', on: 'player', dur: 5, ...S1(L('mandi', "Don't be nice to me yet. Wait until we're somewhere with a door that locks.", { how: 'hushed', pre: 0.5 })) }, // tired, kind, and she knows they are not out of it
] };

// THE CREW CALL (all is lost): full screen, six tiles (Jay is a tile and says nothing: his face is the picture). Diego joins late. 15 lines, about 237 words.
// Pass 3b: nobody announces where they are (the tile subs do); Diego names one private true thing for each of three people; Bernie is CUT mid-word (cut 0.88) and then freezes.
const WW_CREW = { type: 'vcall', id: 'crew', title: 'The Crew', time: 'night', people: [
  { who: 'kiki', office: 'greenroom', label: 'Kiki', sub: 'her chair · by the window' },
  { who: 'bernie', office: 'car', sub: 'his car · Dearborn', cam: 'low' },
  { who: 'gloria', office: 'car', label: 'Gloria', sub: 'the station lot', cam: 'low' },
  { who: 'jay', office: 'car', label: 'Jay', sub: 'the passenger seat', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: "the driver's seat", cam: 'low' },
  { who: 'diego', office: 'backstage', label: 'D. Vale', sub: 'no location', late: true, light: 'night' }],
  lines: [
    V('kiki', "Everybody's here, so I'm saying it first. Jay is sitting in Mandi's car with both arms attached, and I've finally stopped shaking.", { how: 'warm' }), // bright, a little wet in the eyes
    V('bernie', "I'm parked on Dearborn, sweetheart, and I'm not hanging up until somebody tells me it's over.", { how: 'warm' }), // a real question; he wants the answer
    V(P, "Not yet, Bernie, the race is still at eleven. But look at him on that screen. He's out.", { how: 'warm' }), // honest, tired
    Ev('wait', null, { secs: 1.5 }),
    Ev('join', 'diego'),
    V('diego', "Miss Moss. The gray sedan on your curb has been there since you started streaming. I would keep the door locked.", { how: 'hushed' }), // cold, an even pace, no smile; opens on her name, not "good evening"
    V('kiki', "I thought it was somebody's husband.", { how: 'scared' }), // she looks round as she says it
    V('diego', "Gloria. Eleven years you've kept my book, and you were never late. Your sister's address is in it, in your handwriting.", { how: 'hushed' }),
    V('gloria', "I haven't moved, and I haven't started the car. Please leave my sister out of this.", { how: 'scared' }), // terror as precision, never a joke
    V('diego', "Bernie. Forty years behind that desk, and I never came by. There are two of my men at your window now.", { how: 'hushed' }),
    V('bernie', "Mandi, there are two men at my window, standing in the rain, and one of them just said my name.", { how: 'scared', cut: 0.88 }), // smaller than we have heard him; the line is written whole and cut on "name"
    Ev('freeze', 'bernie'),
    Ev('wait', null, { secs: 1.5 }),
    Ev('drop', 'bernie'),
    V('diego', "That was one window, Miss Reyes. I have two more.", { how: 'deadpan' }), // the one knife line; nothing added; the number last
    V(P, "Take them away from those windows. You'll have the forty thousand before the race goes off, every dollar of it.", { how: 'scared', pre: 0.8 }), // she is still the one who pays
    V('diego', "The cars go home when forty-one is standing at the start line. Eleven o'clock, Miss Reyes.", { how: 'hushed' }), // the time last; no harm named
    Ev('drop', 'diego'), // he hangs up first
    V('kiki', "He's gone. Mandi, there's a man getting out of that car, tell me what to do and I'll do exactly that.", { how: 'scared' }), // run-on; she organizes
    V(P, "I don't have a plan yet. Lock the door and don't open it, not for a knock, not for a badge.", { how: 'urgent' }), // honest; the decision is deferred, not faked
  ] };

// JAY'S DECISION (street, at her window in the rain): 4 shots, 5 lines. The most grown-up thing he says all night; no joke. Mandi plants "I said I'd get you back" here (the dawn pays it).
const WW_WALKBACK = { type: 'cutscene', id: 'walkback', shots: [
  { frame: 'close', on: 'jay', dur: 6, ...S1(L('jay', "There's a man at Kiki's window, two at Bernie's, and one behind Gloria. I'm the only thing any of them want, so they can have me.", { how: 'hushed' })) }, // decided; he has already got out
  { frame: 'two', on: 'player', at: 'jay', dur: 9, lines: [
      L('mandi', "I said I'd get you back, Jay, and I'm not handing you over. Get in the car, we'll find Bernie, we'll think of some way that doesn't end with you in the river.", { how: 'urgent', pre: 0.4, cut: 0.82 }), // she is cut off on "river"
      L('jay', "If I go in the river, he leaves them alone. I made that deal back in the lot, with the bucket, and I'm keeping it.", { how: 'hushed' })] }, // plain; whole
  { props: [{ id: 'jacket', kind: 'jacket-folded', at: { car: 'player', part: 'seat', side: -1 } }], frame: 'close', on: 'player', dur: 5, ...S1(L('mandi', "Then take the jacket. It's raining, and you're in a wet shirt.", { how: 'hushed', pre: 0.9 })) }, // tenderness sideways, about a jacket
  { frame: 'close', on: 'jay', dur: 5, ...S1(L('jay', "Leave it on the seat. If I wear it down there I won't want to give it back. Keep it dry for me.", { how: 'warm', pre: 0.6 })) }, // the feeling is never named
] };
// (after it: Jay walks away down the curb; then one lens on his empty seat and the jacket, no line)
const WW_LEAVING = { type: 'cutscene', id: 'leaving', shots: [
  { frame: 'wide', on: 'jay', dur: 6 },
  { props: [{ id: 'jacket', kind: 'jacket-folded', at: { car: 'player', part: 'seat', side: -1 } }], cam: { rel: 'player', right: 1.4, up: 1.15, fwd: 1.0 }, look: { prop: 'jacket' }, inside: true, fov: 38, dur: 5 },
] };

const M6 = { id: 'WW-6', title: 'Wrong Way Jay', vehicle: 'kastell', start: '@south-lot', time: 'midnight', weather: 'rain', card: 'slam', verbs: ['drive', 'tail', 'sneak', 'escape'],
  stakes: 'They move Jay from the stadium lot at ten.', passLine: 'She got Jay back. Then he walked back.',
  steps: [
    { type: 'transition', kicker: '9:52 PM', text: 'THE LAKEFRONT', sub: 'One hour and eight minutes.' },
    { type: 'timer', name: 'move', seconds: 400, label: 'THEY MOVE HIM', fail: 'hard', why: 'They moved him at ten.' },
    { type: 'tail', name: "Diego's black limousine", car: 'sedan', stretch: 2.6, color: '#0B0B0C', route: ['@south-lot', '@stadium-lot'], ahead: 70, speed: 17, lostDist: 280,
      objective: "Follow **the black limousine** to the stadium lot.", during: [KW] },
    { type: 'car', name: 'limo6', car: 'sedan', stretch: 2.6, color: '#0B0B0C', at: '@stadium-lot' },
    { type: 'npc', who: 'jay', at: '@stadium-lot' },
    { type: 'npc', who: 'deckhand-red', at: '@stadium-lot' },
    { type: 'npc', who: 'deckhand-blue', at: '@stadium-lot' },
    // (the two lookouts stay awake: seen starts a chase. Lines run across the sneak's real length, one about every 12 s)
    { type: 'stealth', mode: 'walk', to: '@stadium-lot', objective: 'Sneak past the deckhands to **Jay**.',
      units: [{ '@': 'stadium-lot', kind: 'scout', roam: 25, name: 'Deckhand Red' }, { '@': 'stadium-lot', kind: 'scout', radius: 25, side: 1, name: 'Deckhand Blue' }],
      onDetect: { pursuit: { count: 2, level: 2 } },
      during: [
        SAYAT(3, 'deckhand-red', "Ten o'clock, then we hand him over and I go home to my own bed. Blue, you take the back row, and I'll take the front.", { how: 'hushed' }), // a tired working man
        SAYAT(14, 'jay', "That's the door done, and the roof's next, and then the other side, and if I keep my hands moving they might stay mine.", { how: 'scared' }), // teeth chattering; talking to the car so he doesn't think
        SAYAT(26, 'mandi', "Don't look at his hands. Just keep walking.", { how: 'hushed' }), // the one muttered reaction, to herself
        SAYAT(38, 'deckhand-blue', "I'm checking the corners twice, Red. If anything goes wrong tonight, they're going to say it was me.", { how: 'hushed' }), // afraid, not cruel
        SAYAT(50, 'deckhand-red', "Then check them again. Switch with me, I'll do the back, and keep your eyes up this time.", { how: 'hushed' })] },
    { type: 'timer', name: 'move', stop: true },
    { type: 'npc', remove: 'deckhand-red', who: 'deckhand-red' },
    { type: 'npc', remove: 'deckhand-blue', who: 'deckhand-blue' },
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 0.2, fwd: 1.1 } },
    R1,
    { type: 'passenger', checkpoint: true, who: 'jay', board: true, seat: 'front', secs: 2 },
    // (the biggest chase of the night: three cars, a block, and Jay's directions. TEST: goal reach to '@crew' (the length); fallback goal 'lose')
    { type: 'pursuit', kind: 'crew', name: "Diego's cars", level: 3, count: 3, behind: 80, goal: 'reach', to: '@crew', objective: 'Get to **the lot on Franklin** with his cars on you.', sting: 'screech', alert: 'Three of his cars.',
      during: [
        SAYAT(3, 'jay', 'Left here! No, the other left, the one with the light!', { how: 'scared' }), // certain and wrong
        SAYAT(12, 'mandi', "Hands on the dash, Jay. I'm going through.", { how: 'urgent' }),
        { type: 'roadblock', at: '@ramp', cars: 2, crew: 2, kind: 'crew', text: 'Black cars ahead' },
        SAYAT(22, 'jay', "I've lived in this city my whole life and I've never seen this street!", { how: 'scared' }),
        SAYAT(33, 'mandi', "There's a gap between those two cars. Hold on, I'm taking it!", { how: 'shout' }),
        SAYAT(45, 'jay', "Right at the lights! Your other right, the one past the bus! No, straight, keep going, you're doing great!", { how: 'scared' })] },
    WW_JACKET,
    WW_CREW,
    { type: 'passenger', who: 'jay', board: false },
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 1.4, fwd: 0.3 } },
    WW_WALKBACK,
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 1.4, fwd: 0.3 }, walk: { fwd: 30, right: 2, secs: 14 } },
    WW_LEAVING,
  ] };
// (WW-6's medals, from the story pass's estimate, to be reset after a test drive: 'WW-6': [465, 555, 705])

// ── DN-7 Double or Nothing · story pass 3 (28 Nov). Paste over PLAN, KV, PHONES and M7 (gen.mjs 856 to 951).
// New consts: DN_BNOTE, DN_BOOK, DN_RACE, DN_WINDOW (PHONES is replaced by DN_RACE). The meter id is `debt` (OF-1 sets it to 312, goal 40000).
// The idea is Mandi's. Kiki and Gloria hold what she needs; she finds the loophole herself: the bet says seven, not which seven.

// (one line: Bernie's other hand)
const DN_BNOTE = { type: 'voicenote', who: 'bernie', text: "They took the car and they hurt my dialing hand, so I'm sending you the eight hundred with the other one, and you're not to worry about me." }; // warm, gravel, an old man being brave on purpose

// THE PLAN (full screen at the Franklin lot, not live): 3 tiles, 13 lines, about 75 s. Pass 3b: THE IDEA IS MANDI'S. Gloria gives only what she knows (the book is open on seven until the whistle);
// Mandi hears the loophole in it, pushes through Gloria's objection (cut), and does the sum herself. Nobody confirms the sum for her. The wager is on "seven", not on a slip.
const PLAN = { type: 'vcall', id: 'plan', title: 'The Crew', time: 'night', people: [
  { who: 'kiki', office: 'van', label: 'Kiki', sub: 'the van · the stream rig' },
  { who: 'gloria', office: 'car', label: 'Gloria', sub: 'her car · the book', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: "the driver's seat", cam: 'low' }],
  lines: [
    V(P, "I have eleven hundred and twelve dollars and a trunk full of ducks. I've spent all night trying to hand that man his money, and he doesn't want it.", { how: 'warm' }), // tired and level; the turn from payer to player
    V('kiki', "I'm in the van with the rig, and the car from my curb followed me around the block. So whatever we're doing, we're doing it with company.", { how: 'scared' }), // fast; the fear organizes her
    V('gloria', "I only know what's on the page. The book stays open until the whistle, and it takes any bet on seven.", { how: 'hushed' }), // precise; what she knows, no more
    V(P, "Any bet on seven. Not on his duck, Gloria, just on seven. And I have nine hundred and eighty of them in my trunk.", { how: 'urgent', pre: 0.7 }), // the thought building as she says it
    V('gloria', "His is the only one with lead in it, so it's forty to one for the house on a duck that can't possibly win.", { how: 'scared', cut: 0.78 }), // she is cut on "can't"; the line is written whole
    V(P, "Mine can. They float, and his goes to the bottom at the first bend, so I pour mine in at the upstream wall.", { how: 'urgent' }), // she is certain now; she takes the sentence out of Gloria's mouth
    V(P, "Eleven hundred and twelve dollars at forty to one is forty-four thousand, four hundred and eighty. Jay's debt is forty of it, and the rest is mine.", { how: 'warm' }), // the sum, level; she does it, nobody confirms it
    V('gloria', "He can't refuse a winning bet and still call it a book. But he'll ask who told you the rule, and the answer is me.", { how: 'scared' }), // terrified, so exact
    Ev('share', 'kiki', { slide: { title: 'KIKI · LIVE', lines: ['the book is open', 'any bet on seven', 'until the whistle'], big: '58,204' } }),
    V('kiki', "Then everyone's going to be watching when he answers. I've got fifty-eight thousand people on this stream, and every one of them is on your side.", { how: 'urgent' }), // she finds her part; it lifts her
    Ev('unshare', 'kiki'),
    V(P, "Kiki, you lead in the van, and I'll be right behind you. Gloria, stay where you are. I'll place the bet myself, and then I'll pour.", { how: 'urgent' }), // what she will do next
    V('gloria', "I'll be here. I'm staying on this line until you've poured.", { how: 'hushed' }), // brave, quiet, exact
  ] };

// THE BOOK (a ringing call, Mandi dials; Red answers, Diego takes it): 4 lines, about 25 s. Then the meter goes to $0.
// TEST: `outgoing` (schema field, never used in this pack); if the engine does not honor it the book line rings her, and the scene reads the same.
const DN_BOOK = { type: 'call', who: 'deckhand-red', role: 'DV · The Book', ring: 6, outgoing: true,
  lines: [
    L('deckhand-red', "This is the book. Give me a name, a number, and what you want on.", { how: 'hushed' }), // bored by procedure
    L('mandi', "Mandi Reyes. Number seven, to win, at forty to one. Eleven hundred and twelve dollars, which is everything I have.", { how: 'urgent' }), // each word placed; no joke
    L('deckhand-red', "Seven to win, from you. I'll have to put that to Mr. Vale.", { how: 'hesitant' }),
    L('diego', "Taken. Seven to win, eleven hundred and twelve dollars, forty to one. Come to the river and watch it go down.", { how: 'hushed' }), // he has taken the phone out of Red's hand; flat, at once; his own duck sinks, and he means hers
  ] };

// KIKI'S STREAM CALL (the convoy, 14 m/s: 941 m = 67 s, budget 147 words; Jay is not on it): 7 lines. Kiki talks to the stream like a streamer and gives nothing of the plan away.
// The pursuit starts in the step at 30 s. Mandi is BEHIND the van: the cars are behind them both and have to get through her.
const KV = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 3, video: { office: 'van' }, register: 'fast',
  lines: [
    L('kiki', "Okay, everybody, say hi to my friend's car right behind me. She's about to do something completely insane, so stay with me.", { how: 'urgent' }), // bright, to the stream and to her friend at once
    L('mandi', "Keep the camera on the road and keep talking. As long as they're watching, nobody wants to be the first to touch you.", { how: 'urgent' }), // plain; the stream is the shield
    L('kiki', "In the comments half of them are telling me to turn around, and the other half want to know what's in your trunk.", { how: 'urgent' }),
    L('kiki', "Two black cars just turned in behind us, an SUV and a sedan with a dent in the door. They're not looking at you, Mandi, they're looking at me.", { how: 'scared' }), // the grammar of panic: too much detail, it runs on
    L('mandi', "Don't speed up and don't stop. I'm right behind you, and anything that wants the van has to get through me first.", { how: 'urgent' }), // an order and what stands behind it
    L('kiki', "I can see the driver in my mirror, and he isn't even trying to hide. He wants me to know it's him.", { how: 'scared', pre: 0.3 }), // steady again, because Mandi was
    L('mandi', "Thank you for doing this, Kiki. You could have stayed in your chair.", { how: 'warm' }),
  ],
  extra: [
    [L('kiki', "Gloria's in the comments under a name she thinks is secret, and she just corrected a stranger's arithmetic. I'd know that comma anywhere.", { how: 'warm' }),
      L('mandi', "Tell her it's the only reason I'm not afraid of this plan.", { how: 'warm' })],
    [L('kiki', "Did you eat anything today? Because you're about to run along a river carrying a duffel, and I want you to have had something.", { how: 'hushed' }),
      L('mandi', "After this I'll eat whatever Bernie orders, and I'll finish it.", { how: 'warm' })],
  ],
  wrap: [L('kiki', "That's the Riverwalk. I'm parking where the cameras can see the water, so take the bag along the wall and don't stop for anyone.", { how: 'urgent' })],
  react: {
    tooClose: [L('kiki', "You're in my mirror, and you're about to kiss my bumper on camera.", { how: 'urgent' }), L('kiki', "Give me a car length. The rig is on the roof.", { how: 'urgent' })],
    lost: [L('kiki', "Where are you? The comments think you've gone home.", { how: 'urgent' }), L('kiki', "Stay behind me. The whole stream is looking at an empty road.", { how: 'urgent' })],
    hit: [L('kiki', "Was that you? Tell me that was you.", { how: 'scared' }), L('kiki', "Was that them or us? Tell me you're still driving.", { how: 'scared' })],
  } };

// THE RACE (the pour, called live by Kiki off screen): 8 shots, 5 lines. The one place in the game for long rising lines. Pass 3b: no line over 24 words; the keel result is NOT spoiled
// before the finish (his seven is missed at the bend, not told in advance); "everything in there floats" appears once, in the first shot, as the plant for BU-8.
// The seven that wins is last in its flotilla's first rank; Diego's own seven is told, never seen.
const DN_RACE = { type: 'cutscene', id: 'race', shots: [
  { flotilla: [{ id: 'sevens', at: '@upstream-wall', count: 980, pour: 3 }],
    cam: { flotilla: 'sevens', along: -16, right: 10, up: 5 }, look: { flotilla: 'sevens', along: 6 }, move: 'track', amount: 4, fov: 48, dur: 6,
    ...S1(L('kiki', "They're away from the upstream wall, everybody, nine hundred and eighty little sevens on the black water, turning and bobbing, and everything in there floats!", { how: 'urgent' })) }, // calm to breathless; the start of the aria
  { cam: { flotilla: 'sevens', along: -4, right: 2.5, up: 0.55 }, look: { flotilla: 'sevens', along: 5, up: 0.1 }, move: 'push', amount: 0.2, fov: 40, dur: 6,
    ...S1(L('kiki', "Diego's ducks are still up on the bridge, so right now there's nobody in this race but ours, and the current is taking them, all of them, down the river!", { how: 'urgent' })) }, // building
  { frame: 'react', on: 'player', dur: 1.4 },
  { cam: { flotilla: 'sevens', along: 8, right: 6, up: 3 }, look: { flotilla: 'sevens', along: 0 }, move: 'drift', amount: 3, fov: 44, dur: 9, lines: [
      L('kiki', "They're around the bend now, and they're all still coming, I can't tell where one stops and the next begins!", { how: 'urgent' }),
      L('kiki', "Wait. Where's his seven? Diego's seven was at the front, and it's gone, it's gone under, it went straight to the bottom!", { how: 'shout' })] }, // joy cracking into fear; the reveal is hers, live
  { frame: 'close', on: 'player', dur: 2 },
  { cam: { flotilla: 'sevens', along: 22, right: 4, up: 1.4 }, look: { flotilla: 'sevens', along: 26, up: 0.1 }, move: 'push', amount: 0.15, fov: 38, dur: 6,
    ...S1(L('kiki', "A seven's across the line, everybody, a seven, and I'm crying on camera and I don't care, because the winner is number seven!", { how: 'shout' })) }, // the last word is the number
  { frame: 'react', on: 'player', dur: 1.6 },
  { cam: { flotilla: 'sevens', along: 10, right: 8, up: 6 }, look: { flotilla: 'sevens', along: 14 }, move: 'crane', amount: 4, fov: 50, dur: 4 },
] };

// THE WINDOW (the wall, after the race): 6 shots, 5 lines. He pays the bet in the letter; the new turn is that the debt has changed: Jay told her what was inside the seven (MP-4).
// Jay owns it. No second sacrifice: this is a confession, and the same man as the one who walked back. The limousine is on screen from the step before.
const DN_WINDOW = { type: 'cutscene', id: 'window', shots: [
  { frame: 'wide', on: 'diego', at: 'player', dur: 3.5 },
  { frame: 'low', on: 'diego', ...S1(L('diego', "A seven won. It will be paid in full, Miss Reyes, because it's written in the book, and I keep what's written.", { how: 'warm' })) }, // the worst moment, said kindly
  { frame: 'ots', on: 'player', at: 'diego', dur: 5, ...S1(L('mandi', "Then pay it now. Kiki's camera is on this wall, and fifty-eight thousand people want to see it. Jay's forty thousand comes off, and he walks.", { how: 'angry', pre: 0.8 })) }, // exact; the stream hears the number
  { frame: 'close', on: 'diego', ...S1(L('diego', "Jay's debt was never the forty thousand. Somebody told you what was inside my seven, and that is a debt that isn't paid in money.", { how: 'hushed' })) }, // the turn
  { frame: 'close', on: 'jay', dur: 5, ...S1(L('jay', "He's right. I told you, from the back room, and I'd do it again. Stay on that side of the wall, Mandi. Please.", { how: 'sad', pre: 0.5 })) }, // whole; it costs him; he owns it
  { frame: 'low', on: 'diego', ...S1(L('diego', "Forty-one. The car.", { how: 'hushed' })) }, // the knife; he is already turning away
] };

const M7 = { id: 'DN-7', title: 'Double or Nothing', vehicle: 'kastell', start: '@crew', time: 'midnight', weather: 'rain', card: 'slam', verbs: ['drive', 'follow', 'fight'],
  stakes: 'Everything she has, on seven, to win.', passLine: 'A seven won. The house owes her $44,480, and it took Jay.',
  steps: [
    { type: 'transition', kicker: '10:34 PM', text: 'THE RIVER', sub: 'Twenty-six minutes.' },
    DN_BNOTE,
    { type: 'set', set: { meters: { debt: { to: 1112 } } } },
    PLAN,
    DN_BOOK,
    { type: 'set', set: { meters: { debt: { to: 0 } } } },
    // (speed 14: the leg is 67 s; the pursuit joins at 30 s, as Kiki says it does. TEST a pursuit beside a convoy; goal 'lose'; the escort goal's `until` seconds collide with COMMON's `until` step id in the gate)
    { type: 'convoy', checkpoint: true, route: ['@crew', '@riverwalk'], speed: 14, car: 'minivan', color: '#C8A2E8', name: "Kiki's minivan", who: 'kiki', band: [8, 40], hp: 140,
      objective: "Stay behind **Kiki's minivan** to the Riverwalk.",
      during: [KV, { type: 'pursuit', at: 30, kind: 'crew', name: "Diego's cars", level: 3, count: 2, goal: 'lose', loseDist: 220, loseTime: 10, objective: 'Lose **his cars**, and stay with **the minivan**.', alert: 'Two cars on the van.' }] },
    // (one clock across the walk, the fight and the pour: 230 m at a jog is 52 s; the fight 30 to 45 s, a first-timer's up to 70; the pour 4 s: 200 s leaves the slack. TEST a mission clock running across a fight)
    { type: 'timer', name: 'race', seconds: 200, label: 'RACE', fail: 'hard', why: "Eleven o'clock. The race went off without them." },
    { type: 'walk', to: '@upstream-wall', leaveCar: true, objective: 'Carry the ducks **upstream** along the Riverwalk to the wall.',
      during: [
        SAYAT(3, 'mandi', "Nine hundred and eighty ducks. It's the first time tonight I know exactly what I'm carrying.", { how: 'hushed' }), // the one muttered line
        { type: 'dm', at: 17, from: 'kiki', text: "Men at the upstream wall, three of them, lights off. I can see you on my screen. Don't stop.", secs: 7 },
        { type: 'trigger', area: { '@': 'upstream-wall', r: 70 }, cue: 'walkie', once: true, say: { who: 'deckhand-red', text: "Here she comes.", how: 'hushed' } }] },
    { type: 'npc', who: 'deckhand-red', at: '@upstream-wall' },
    { type: 'npc', who: 'deckhand-blue', at: '@upstream-wall' },
    { type: 'npc', who: 'brick', at: '@upstream-wall' },
    { type: 'fight', checkpoint: true, enemies: ['brick', 'deckhand-red', 'deckhand-blue'], arena: '@upstream-wall', win: 'ko-all', rules: 'full', objective: 'Put down **Brick, Red and Blue** and get to the sevens.', sting: 'hit', hp: 140,
      during: [
        SAYAT(1, 'brick', "The bag, please. I don't want to do this twice in one night.", { how: 'hushed' }),
        SAYAT(7, 'deckhand-red', "She's fast, Brick! Nobody said she'd be fast!", { how: 'scared' }),
        SAYAT(13, 'mandi', "You can have the rest of my night. You can't have this bag!", { how: 'shout' }),
        SAYAT(20, 'deckhand-blue', "Brick, she's getting up again. She keeps getting up!", { how: 'scared' }),
        SAYAT(30, 'brick', "That's enough. Put it down, and I'll let you walk.", { how: 'hushed' })] },
    { type: 'search', at: '@upstream-wall', label: 'pour the sevens into the river', prop: 'bag', secs: 2.5, objective: 'Pour **the sevens** into the river.' },
    { type: 'timer', name: 'race', stop: true },
    DN_RACE,
    { type: 'set', set: { meters: { debt: { to: 44480 } } } },
    { type: 'npc', remove: 'brick', who: 'brick' },
    { type: 'npc', remove: 'deckhand-red', who: 'deckhand-red' },
    { type: 'npc', remove: 'deckhand-blue', who: 'deckhand-blue' },
    { type: 'car', name: 'limo7', car: 'sedan', stretch: 2.6, color: '#0B0B0C', at: '@upstream-wall' },
    { type: 'npc', who: 'diego', at: { rel: 'player', right: 6, fwd: 9 } },
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 5, fwd: 8 } },
    DN_WINDOW,
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 5, fwd: 8 }, walk: { fwd: 3, right: 6, secs: 4 } },
    { type: 'wait', secs: 4 },
    { type: 'car', name: 'limo7', remove: true },
    { type: 'npc', remove: 'diego', who: 'diego' },
    { type: 'npc', remove: 'jay', who: 'jay' },
  ] };
// (DN-7's medals, an estimate to reset after a test drive: 'DN-7': [440, 530, 680])

// ── BU-8 Bridge Up · story pass 3 (28 Nov). Paste over D3, JUMP, BOSS1, BOSS2, FINISH, FINAL, DAWN and M8 (gen.mjs 952 to 1083),
// and replace pack.credits and the actEnd below. Pilot 3's scenes (the tail, the bridge, boss-in, the Brick refusal, the Diego fight, the rail)
// are used, with these changes: Diego's first line does not say he "moved Jay an hour early" (the timeline of WW-6 and DN-7 does not allow it); the
// rail's forty-one degrees is said "to me", not "to Jay" (LL-3's call was to her); "Thank you, Brick." is BACK (OF-1 plants it once; here Brick does not move).
// New consts: BU_NOBRICK, BU_RAIL (FINISH is replaced by BU_RAIL; BOSS2 by BU_NOBRICK).

// DIEGO'S CAR CALL (the tail, 803 m at 20 m/s = 40 s; Diego at about 2 words a second after the first 8 s: his own words are 41, under the 64 he can say): 4 lines.
// The music keeps going: he is informing, not threatening. Pass 3b: no "I let him tell you"; Jay is CUT by Diego; the last line is the bridge plant and it is the one that lands.
const D3 = { type: 'call', who: 'diego', auto: true, inCar: true, at: 2, video: { office: 'car' },
  lines: [
    L('diego', "Brick has two cars coming up behind you, Miss Reyes. I want you to understand that you are not the one chasing.", { how: 'hushed' }), // cold, even, an ordinary pace; she is doing seventy
    L('mandi', "Pull over and put Jay out on the curb, and I'll go home. Otherwise I'm staying on your bumper until he's out of that car.", { how: 'angry' }), // an order and her intention in one breath
    L('jay', "Mandi, he's on a second phone with somebody at the bridge, he keeps saying Walter, and I think he's going to ask him to put the bridge up.", { how: 'scared', cut: 0.82 }), // small, from the back seat; cut by Diego
    L('diego', "Walter has been on my books for nineteen years, and I have never asked him for anything. Tonight I will.", { how: 'hushed' }), // he has never asked before, and that is the threat
  ],
  react: {
    tooClose: [L('diego', "That is close enough. Jay isn't wearing his belt, and my driver doesn't brake for anyone.", { how: 'hushed' }), L('diego', "Back off. Brick drives the way he does everything else, and Jay is in the car with him.", { how: 'hushed' })],
    lost: [L('diego', "You've fallen too far back to matter.", { how: 'hushed' }), L('diego', "I would have thought you'd try harder for him.", { how: 'hushed' })],
    hit: [L('jay', "Mandi, are you okay? They hit you, they're right behind you!", { how: 'scared' }), L('jay', "That was close, that was so close, keep going, keep going!", { how: 'scared' })],
  } };

// THE JUMP: the bridge rises as the Kastell comes down Michigan Ave behind the limousine. Diego's order is heard through her phone (render with the phone band
// and the bells under it); he hangs up first. She says one thing to her car: LL-3's plant ("Okay, Kastell. Be a tank.", LL-3 line 85) paid. If LL-3's line is changed, change this one to match.
const JUMP = { type: 'bridge', id: 'bridge-up', checkpoint: true, at: '@bridge', to: 12, dur: 3, near: 170,
  jump: { scale: 0.3, side: 'right', ahead: -7, out: 14, up: 0.5, lead: 6, fov: 44, key: 80, hold: 0.7 },
  do: [
    SAYAT(0.3, 'diego', 'Put it up, Walter.', { how: 'hushed' }), // four words, an order he has never given before; to Walter, heard through her phone
    SAYAT(3.0, 'mandi', 'Okay, Kastell. Be a tank one more time.', { how: 'urgent' }), // through her teeth; the one thing she says to her car
  ] };

// BOSS-IN (street, @bridge): he has stopped and waited for her. 3 shots with lines, 6 lines, about 40 s. Pass 3b: no sum (the number is on the HUD); no forced either-or; he does not say
// "gentlemen": he sends Red and Blue with OF-1's own line, "mind her face".
const BOSS1 = { type: 'cutscene', id: 'boss-in', shots: [
  { frame: 'wide', on: 'diego', at: 'player', dur: 3.5 },
  { frame: 'low', on: 'diego', dur: 6, ...S1(L('diego', "That bridge has gone up on my word for nineteen years, and nothing has ever crossed it that I didn't send. I'm told that was you.", { how: 'hushed' })) }, // low, even; the only admission he makes all night, as a report
  { frame: 'ots', on: 'player', at: 'diego', dur: 6, ...S1(L('mandi', "The book says seven won, and I'm here to collect. Open that car door and let Jay out.", { how: 'angry', pre: 0.6 })) }, // starts with his own book, ends with the demand
  { frame: 'close', on: 'diego', dur: 6, ...S1(L('diego', "The money is in the bag on the back seat, next to Jay, and neither of them is leaving this bridge.", { how: 'hushed' })) }, // a plain fact; it lands on the place
  { frame: 'close', on: 'player', dur: 5.5, ...S1(L('mandi', "Then you'd better have more than two men. I'm taking both, and Jay comes first.", { how: 'angry', pre: 0.5 })) }, // cold and certain; she has stopped showing the fear
  { frame: 'two', on: 'diego', at: 'player', dur: 3.5, ...S1(L('diego', "Mind her face, Blue. The rest is yours.", { how: 'hushed' })) }, // OF-1's menace, paid (the treatment gave it to OF-1); the scene's one short knife
] };

// BRICK'S REFUSAL (street): 4 shots, 3 lines. The ladder pays: OF-1's "Thank you, Brick." is the signal Brick has obeyed all night, and here he does not move. {pre 1.0} on the refusal.
const BU_NOBRICK = { type: 'cutscene', id: 'brick', shots: [
  { frame: 'close', on: 'diego', dur: 3, ...S1(L('diego', "Thank you, Brick.", { how: 'hushed' })) }, // the way he has given every order tonight; a ritual, not a request
  { frame: 'react', on: 'brick', dur: 1.4 }, // Brick does not move
  { frame: 'close', on: 'brick', dur: 7, ...S1(L('brick', "No, Mr. Vale. Not over ducks, and not after Blue. I've done a great many things for you since I was twenty-five, and I won't do this one.", { how: 'hushed', pre: 1.0 })) }, // low, slow; a fact about himself
  { frame: 'low', on: 'diego', dur: 5, ...S1(L('diego', "Twenty-five years, Brick, and you pick tonight. Fine. Then I'll do it myself.", { how: 'hushed' })) }, // the first time all night he moves toward anyone
] };

// THE RAIL (street, @bridge, `bridge` cue to 0 under it): 7 shots, 9 lines. The fall is told, not shown; nobody pushes him (a cutscene cannot): he chooses the water, with the police on the lower drive,
// and his own words (LL-3) are what she hands back. Brick gives her the bag and her first name. "Everything in there floats" is Kiki's plant (DN-7); Jay, who built the seven, pays it.
const BU_RAIL = { type: 'cutscene', id: 'rail', bridge: { at: '@bridge', to: 0, dur: 8, delay: 38 }, shots: [
  { frame: 'low', on: 'diego', dur: 6, ...S1(L('diego', "Those are police on the lower drive. An hour ago I would have had them turned around, and tonight I can't.", { how: 'hushed' })) }, // his back to the rail; no plea, no concession; he is working out the next hour
  { frame: 'close', on: 'player', dur: 6, ...S1(L('mandi', "You told me the river is forty-one degrees tonight, and that a man keeps the use of his hands for about ten minutes.", { how: 'hushed', pre: 0.8 })) }, // his own words handed back with nothing added
  { frame: 'low', on: 'diego', dur: 3, ...S1(L('diego', "I'll remember that.", { how: 'deadpan' })) }, // the knife; he goes over the rail on the cut
  { flotilla: [{ id: 'sevens-down', at: '@bridge', count: 980 }], cam: { rel: 'player', right: 0, up: 2.5, fwd: 3 }, look: { rel: 'player', up: -4, fwd: 5 }, fov: 50, dur: 2.5 }, // the fall is not shown; the cut is on the water
  { props: [{ id: 'duffel', kind: 'duffel', at: { hold: 'brick', hand: 'right' } }], frame: 'two', on: 'brick', at: 'player', dur: 7, ...S1(L('brick', "He went in on his own, and he's holding a piling. The boats are coming. Here's the bag, Mandi. Take Jay home.", { how: 'hushed' })) }, // a report, the gentlest he has been; her first name, the first time
  { props: [{ id: 'duffel', kind: 'duffel', at: { hold: 'player', hand: 'right' } }], frame: 'two', on: 'player', at: 'jay', dur: 6, act: [{ who: 'player', hug: 'jay' }, { who: 'jay', hug: 'player' }],
    ...S1(L('mandi', "Come here. You're out, it's over, and you're freezing. Come on, I've got you.", { how: 'warm' })) }, // tired, plain words, slower
  { frame: 'two', on: 'jay', at: 'player', dur: 9, lines: [
      L('jay', "You came to the pier, and then the stadium, and now here, and I don't know what a person says to someone who does that.", { how: 'sad', cut: 0.85 }), // it comes out in pieces; she cuts him
      L('mandi', "Not yet. Rain first.", { how: 'warm', overlap: true })] },
  { cam: { rel: 'jay', right: 1.5, up: 1, fwd: 3 }, look: { rel: 'jay', up: 0.2 }, fov: 44, dur: 7,
    ...S1(L('jay', "Nine hundred and eighty ducks in that river, and every one of them floats except the one I built.", { how: 'warm', pre: 0.8 })) }, // the plant paid, by the man who built it; the bridge starts coming down under it
] };

// THE FINAL CALL (full screen, five tiles): 9 lines, about 60 s. The job is Simone's own offer: "you were cold and you kept working". Pass 3b: no recital of the count (the slide carries it); Gloria's
// timeline is the police on the water, not a rescue; "squint" pays PP-5 (Simone's "wasn't squinting"), nothing here is called a first joke.
const FINAL = { type: 'vcall', id: 'final', title: "Velvet Lake Casting · Swim '27", time: 'night', people: [
  { who: 'simone', office: 'startup', label: 'Simone Vance', sub: 'Velvet Lake Casting' },
  { who: 'bernie', office: 'car', sub: 'parked. Legally.', cam: 'low' },
  { who: 'kiki', office: 'van', label: 'Kiki', sub: 'the van · 58K live' },
  { who: 'gloria', office: 'car', label: 'Gloria', sub: 'with the river police', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the bridge · Michigan Ave', cam: 'low' }],
  lines: [
    V('kiki', "They watched all of it, Mandi, the bet and the pour and the bridge. Look at the chat, it's been in capital letters since you jumped.", { how: 'warm' }), // bright and unsteady; crying, it comes out as chat
    Ev('share', 'kiki', { slide: { title: 'KIKI · LIVE · 58,204', lines: ['she jumped the bridge', 'the white coat is trending', 'somebody check on the ducks'] } }),
    V('bernie', "I'm calling you with my left hand, sweetheart, and it works better than I thought it would. Come and see me when you've slept.", { how: 'warm' }), // gravel; brave and wry
    Ev('unshare', 'kiki'),
    V('gloria', "The river police have my ledger, every page just as I kept it, and I rounded nothing. They're out on the water now, looking for him.", { how: 'hushed' }), // the one earned joke, said straight
    V(P, "Thank you, all of you. I'm taking Jay to his mother's when it's light, then I'm sleeping until Monday, and after that I owe Bernie a lunch.", { how: 'warm' }), // what she will do next
    V('simone', "I cast for that man for six years and never asked who was paying, and I'm done with that. Come to my studio on Monday at nine, and bring the coat.", { how: 'hushed' }), // lower and plainer than we have heard her
    V('simone', "The job is yours, and it isn't a favor. You were cold on that call and you kept working, and that's the only reference I've ever wanted.", { how: 'warm' }),
    V(P, "Nine o'clock, Simone. I'll bring the coat, and I'll try not to squint.", { how: 'tease', pre: 0.5 }), // a joke in her own voice, to a friend, after
    V('kiki', "She means it, chat. Screenshot it, and then everybody go to bed. Some of us have clients at nine.", { how: 'warm' }),
  ] };

// THE DAWN (the pier, first light): 9 shots, 12 lines. Exhaustion in plain words. NO score under Mandi's last line; T2 enters as the duck hits the water. No coffee: Jay went to the cart and came back with nothing.
// "I said I'd get you back" is planted in WW-6's walk-back. {pre 1.4} is written as the 1.2 the engine will give it.
const DAWN = { type: 'cutscene', id: 'dawn', shots: [
  { flotilla: [{ id: 'dawn-ducks', at: '@dawn', count: 600 }], props: [{ id: 'jacket', kind: 'jacket', at: { hold: 'player', hand: 'left' } }],
    frame: 'two', on: 'player', at: 'jay', move: 'drift', amount: 1.5, dur: 6, lines: [
      L('jay', "Listen to that. Nothing. I've lived here thirty years, and I don't think I've ever stood still long enough to hear it.", { how: 'warm' }), // tired; plain words
      L('mandi', "That's the lake. It does that before anyone's awake and trying to sell you something.", { how: 'warm', pre: 0.7 })] },
  { frame: 'close', on: 'jay', dur: 6, lines: [
      L('jay', "I went to get you a coffee, and I stood at the cart for ten minutes trying to work out what to say. I came back with nothing.", { how: 'warm' }),
      L('mandi', "Is that what you were doing over there? I thought you'd run.", { how: 'tease', pre: 0.5 })] },
  { frame: 'close', on: 'jay', dur: 6, ...S1(L('jay', "I want to ask if we're back together. I've been practicing it for ten minutes, and it still sounds terrible.", { how: 'sad', pre: 0.8 })) }, // the hope, not the fear
  { cam: { rel: 'player', right: 0.25, up: 0.05, fwd: 1.3 }, to: { rel: 'player', right: 0.18, up: 0.05, fwd: 1.0 }, look: { rel: 'player' }, fov: 34, dur: 6,
    ...S1(L('mandi', "I said I'd get you back, Jay. I never said I'd take you back.", { how: 'warm', pre: 1.2 })) }, // NO MUSIC; the pre is the silence; the line lands, it is not hammered
  { frame: 'react', on: 'jay', dur: 1.6 },
  { frame: 'close', on: 'jay', dur: 7, lines: [
      L('jay', "I thought that's what you'd say. I came over anyway, because I wanted to hear it from you.", { how: 'sad', pre: 0.4 }),
      L('jay', "Can I at least have the jacket? It's the only thing of mine left in your apartment.", { how: 'hushed', pre: 0.9 })] },
  { cam: { rel: 'player', right: -0.3, up: 0.05, fwd: 1.4 }, look: { rel: 'player' }, fov: 36, dur: 6, lines: [
      L('mandi', "No. The jacket's mine now. You can have it back after you've gone a month without a bet.", { how: 'tease', pre: 0.7 }),
      L('jay', "A month. I've never gone a month.", { how: 'warm' })] }, // the first real laugh, his
  { props: [{ id: 'duck42', kind: 'duck', number: '42', at: { hold: 'player', hand: 'right' } }], frame: 'two', on: 'player', at: 'jay', dur: 4, ...S1(L('mandi', "Then you'd better start tonight. It's a very good jacket.", { how: 'warm', pre: 0.6 })) },
  { props: [{ id: 'duck42', remove: true }], flotilla: [{ id: 'last42', at: '@dawn', count: 1, number: '42', pour: 1 }], cam: { rel: 'player', right: 0.6, up: 0.9, fwd: 1.4 }, look: { rel: 'player', up: -1.2, fwd: 3 }, fov: 40, dur: 5 }, // she drops it over the rail; no line; it floats
] };

const M8 = { id: 'BU-8', title: 'Bridge Up', vehicle: 'kastell', start: '@ohio', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'tail', 'fight'],
  stakes: 'Diego is leaving the city with Jay and the take. He owns the bridge.', passLine: "I said I'd get you back. I never said I'd take you back.",
  steps: [
    { type: 'transition', kicker: '11:07 PM', text: 'THE RIVER BRIDGES', sub: 'The house owes her $44,480.' },
    // (the bridge first, so a retry from its checkpoint arms it again: it waits for her near it, then rises)
    JUMP,
    { type: 'tail', name: "Diego's black limousine", car: 'sedan', stretch: 2.6, color: '#0B0B0C', route: ['@ohio', '@north-ave', '@bridge'], ahead: 60, speed: 20, ring: 10, spotTime: 10, lostDist: 220,
      objective: 'Catch **the black limousine** before the bridge.',
      during: [D3, { type: 'pursuit', at: 8, kind: 'crew', name: 'His cars', level: 4, count: 2, goal: 'lose', behind: 60, alert: 'Two of his cars.' }] }, // TEST: a pursuit beside a tail; the too-close rule stays
    { type: 'drive', to: '@bridge', radius: 24, objective: 'Pull up on **the limousine**.',
      during: [SAYAT(9, 'mandi', 'Thank you, Kastell. Now let me go and get him.', { how: 'hushed' })] }, // after the landing; a breath to her car; if the jump runs long it can fire in the air, so TEST the 9 s
    { type: 'car', name: 'limo8', car: 'sedan', stretch: 2.6, color: '#0B0B0C', at: '@bridge' },
    { type: 'npc', who: 'diego', at: '@bridge' },
    { type: 'npc', who: 'deckhand-red', at: '@bridge' },
    { type: 'npc', who: 'deckhand-blue', at: '@bridge' },
    { type: 'npc', who: 'brick', at: '@bridge' }, // Jay stays in the limousine
    BOSS1,
    { type: 'fight', checkpoint: true, enemies: ['deckhand-red', 'deckhand-blue'], arena: '@bridge', win: 'ko-all', rules: 'full', hp: 100, objective: 'Put **the deckhands** down.', sting: 'hit',
      during: [SAYAT(2, 'deckhand-red', "He's watching us, lady. If you don't go down, I do.", { how: 'scared' }),
        SAYAT(9, 'diego', 'Get up, Blue, and finish what you were paid for.', { how: 'hushed' }),
        SAYAT(16, 'mandi', "Get out of my way! He's in that car, and he's freezing!", { how: 'shout' })] },
    BU_NOBRICK,
    { type: 'npc', who: 'brick', at: '@bridge', walk: { right: 10, secs: 4 } },
    { type: 'fight', checkpoint: true, enemies: ['diego'], arena: '@bridge', win: 'ko-all', rules: 'full', hp: 80, objective: 'Settle up with **Diego**.', sting: 'hit', shake: 0.4,
      during: [SAYAT(2, 'diego', "That's enough of that.", { how: 'hushed' }), // exertion, barely
        SAYAT(6, 'mandi', "You made him wash your car in the rain!", { how: 'shout' }),
        SAYAT(10, 'diego', "Brick said you'd stay on your feet. I should have listened.", { how: 'hushed' })] }, // the first time he has had to breathe
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 2.5, fwd: 3 } },
    BU_RAIL,
    { type: 'npc', remove: 'diego', who: 'diego' },
    FINAL,
    { type: 'transition', id: 'morning', kicker: '6:52 AM', text: 'THE PIER', sub: 'The morning after.', time: 'dawn', secs: 4 },
    { type: 'place', at: { '@': 'dawn', mode: 'walk' }, time: 'dawn' },
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 0.6, fwd: -2.6 } },
    DAWN,
    { type: 'actEnd', title: "MANDI'S REVENGE", story: ['She walks off the pier at first light in a white fur coat, with Jay\'s jacket over her arm and the four thousand four hundred and eighty dollars she was owed.'],
      stats: [{ label: 'The debt', value: '$40,000, paid' }, { label: 'The odds', value: '40 to 1' }, { label: 'The ducks', value: '980 sevens, one winner' }, { label: 'The night', value: '7:41 PM to 6:52 AM' }] },
  ] };
// (BU-8's medals, an estimate to reset after a test drive: 'BU-8': [450, 540, 690])

// ── THE CREDITS (replace pack.credits.cast and add to pack.credits.lines in the pack object; the voices line from the voice record stays) ──
// Nothing names a tool or a model. The roles read as a film's: short, and the last two are the story's.
const CREDITS_CAST = [
  { name: 'Mandi Reyes', role: 'model, Look Fourteen' }, { name: 'Jay', role: 'her ex' }, { name: 'Diego Vale', role: "runs the river's Duck Derby" },
  { name: 'Kiki Moss', role: 'nail tech and livestreamer' }, { name: 'Bernie Szabo', role: 'her agent' }, { name: 'Gloria Steele', role: 'keeps the book' },
  { name: 'Brick', role: "Diego's enforcer" }, { name: 'Simone Vance', role: 'casting director' },
  { name: 'Deckhand Red', role: 'deckhand' }, { name: 'Deckhand Blue', role: 'deckhand' }];
const CREDITS_LINES = [
  'Every person in this story is invented. Mandi and Jay are original models made for this game; the rest of the cast is built from CC0 MakeHuman parts.',
  "The Kastell: Mog City's own black off-roader, with no maker's badges; a look-alike with no connection to any car maker.",
  'The score is original, made for this game. The Duck Derby, Velvet Lake Casting and every name in the book are invented.',
];

// (the medals: gold, silver and bronze by the time from the mission's start and its damage. 28 Nov, from the story
// pass's test drive (autopilot at a player's pace, its fights assisted): gold its time plus a minute for a player's
// fights, silver plus two and a half, bronze plus five)
const MEDALS = { 'OF-1': [360, 450, 600], 'KC-2': [300, 390, 540], 'LL-3': [270, 360, 510], 'MP-4': [300, 390, 540],
  'PP-5': [270, 360, 510], 'WW-6': [465, 555, 705], 'DN-7': [440, 530, 680], 'BU-8': [450, 540, 690] };
for (const m of [M1, M2, M3, M4, M5, M6, M7, M8]) { const [g, s, b] = MEDALS[m.id]; m.medals = { gold: { secs: g, damage: 10 }, silver: { secs: s, damage: 30 }, bronze: { secs: b } }; }

// ── the film score (Mog City wagmi/audio/score.js; Mandi/review/score/: eight cues, 120 bpm, a bar is 2.000 s) ──
// Cues by role: the theme once over the opening; tension under drives, tails and walks (calls and talk ride over it: the engine
// ducks the music under every line and call); action on chases, fights and roadblocks; Diego's sting at his first appearance in
// each mission; the riser and the reveal on the duffel; the reunion; the dawn; the reveal again where an act ends. A step whose
// music is already playing carries no field (nothing restarts); `music: null` is never used (a once-through cue ends by itself).
const SCORE = { cues: {
  theme: { file: 'theme.ogg' },
  tension: { file: 'tension.ogg', loop: true, loopStart: 0, loopEnd: 64, bar: 2 },
  action: { file: 'action.ogg', loop: true, loopStart: 0, loopEnd: 32, bar: 2 },
  diego: { file: 'diego.ogg' },
  'sting-reveal': { file: 'sting-reveal.ogg' },
  riser: { file: 'riser.ogg' },
  reunion: { file: 'reunion.ogg', bar: 2 },
  dawn: { file: 'dawn.ogg', bar: 2 },
} };
const UNDER = new Set(['drive', 'stops', 'tail', 'convoy', 'walk', 'stealth', 'search', 'timer']);
const ACTION = new Set(['pursuit', 'fight', 'roadblock', 'bridge']);
const CAN_STING = new Set(['drive', 'stops', 'pursuit', 'tail', 'tow', 'timer', 'fight', 'roadblock', 'cutscene', 'call', 'say', 'search', 'transition']);
const hasDiego = (st) => (st.type === 'call' && st.who === 'diego')
  || (st.type === 'cutscene' && (st.shots || []).some((sh) => sh.say === 'diego' || (sh.lines || []).some((l) => l.who === 'diego')));
function wireScore(missions, acts) {
  for (const m of missions) {
    let cur = null, diegoDone = false;
    m.steps.forEach((st, i) => {
      const want = UNDER.has(st.type) ? 'tension' : ACTION.has(st.type) ? 'action' : null;
      if (want && want !== cur) { st.music = want; cur = want; }
      else if (!want && cur === 'action' && st.type !== 'actEnd') { st.music = 'tension'; cur = 'tension'; }  // (the chase is over: the bed comes back)
      if (!diegoDone && hasDiego(st)) { diegoDone = true; if (!st.sting) st.sting = 'diego'; }
      if (m.id === 'LL-3' && st.type === 'search' && !st.sting) st.sting = 'riser';
      if (m.id === 'LL-3' && st.type === 'cutscene' && st.id === 'ducks' && !st.sting) st.sting = 'sting-reveal';
      if (m.id === 'WW-6' && st.type === 'cutscene' && st.id === 'reunion') { st.music = 'reunion'; cur = null; }
      if (m.id === 'BU-8' && st.type === 'cutscene' && st.id === 'dawn') { st.music = 'dawn'; cur = null; }
    });
  }
  // (an act's last step: the reveal sting, where the end card comes)
  for (const a of acts) { const last = a.missions[a.missions.length - 1].steps; const st = [...last].reverse().slice(0, 2).find((x) => CAN_STING.has(x.type) && !x.sting); if (a.end && st) st.sting = 'sting-reveal'; }
}
wireScore([M1, M2, M3, M4, M5, M6, M7, M8], [{ end: ACT1_END, missions: [M1, M2] }, { end: ACT2_END, missions: [M3, M4, M5, M6] }]);
if (opening.shots[0]) opening.shots[0].music = 'theme';

const pack = {
  storykit: 2, id: 'mandis-revenge', title: "Mandi's Revenge", kicker: 'CHICAGO, IL', tagline: "White fur, black heels, one night to get Jay back from the man in black.",
  credits: { lines: CREDITS_LINES,
  cast: CREDITS_CAST,
  // (the voices as the voice record credits them, split at its sentences (Mog City's line is 200 characters), as Jensen
  // Heist's; none before the record is in)
  ...(existsSync(VOICE) ? { voices: JSON.parse(readFileSync(VOICE, 'utf8')).credit.split(/(?<=\.) (?=[A-Z])/) } : {}) },
  // (a ring that runs out is answered; the calls on Mog City's foldable phone, MogCity docs/VCALL.md)
  calls: { ringOut: 'answer', style: 'fold' },
  // (its people lit and framed for the close lens: Mog City's charlight.js, a soft key at eye level, eye-level closes,
  // a portrait lens on the calls; the owner's "make her as attractive as possible", 25 Nov)
  look: 'cinematic',
  base: { engine: 'mogcity-1', city: 'hometown', cityBuild: `hometown-${lock.buildId}`.slice(0, 39),
    hometown: { place: lock.place, compiler: lock.buildId, tiles: lock.tiles, formatVersion: lock.formatVersion, grid: lock.grid, domain: lock.domain, origin: lock.origin, k0: lock.k0, gamma0: lock.gamma0, yOffset: lock.yOffset, waterLevel: lock.waterLevel } },
  // (the weather round the camera, MogCity js/weather.js: a drizzle on every night mission; the chases' own rain, the
  // river's mist: each mission's `weather`)
  dressing: { time: 'twilight', season: 'autumn', weather: 'clear', holiday: [], nightWeather: 'drizzle' },
  hero: 'mandi', ride: 'kastell', opening, score: SCORE,
  hud: HUD,
  // (Mog City mandi-props: a slow push on every street shot without a move of its own, the lens kept off walls)
  cine: { drift: 'push', room: true },
  // (the hero's car: Mog City's Kastell (stock gwagon), the black luxury off-roader, paint only, no badges)
  places, cast, vehicles: [{ stock: 'gwagon', id: 'kastell', label: 'Kastell', paint: '#060708' }],
  acts: [
    { id: 'act-1', name: ACT_NAMES[0], missions: [M1, M2], end: ACT1_END },
    { id: 'act-2', name: ACT_NAMES[1], missions: [M3, M4, M5, M6], end: ACT2_END },
    { id: 'act-3', name: ACT_NAMES[2], missions: [M7, M8] },
  ],
};
writeFileSync(OUT, JSON.stringify(pack, null, 1) + '\n');
console.log('wrote', OUT, JSON.stringify(pack).length, 'bytes');
