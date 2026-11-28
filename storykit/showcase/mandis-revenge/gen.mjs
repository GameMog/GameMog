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
    speech: { rhythm: 'short, quick, a joke and then the plan', habit: '"Okay." before she does the hard thing', jokes: 'deadpan about her own outfit, never about anyone else\'s', never: 'begs, or takes Jay back', motifs: ['the leopard', 'the slides', 'the Kastell', "Jay's jacket"] } },
  { id: 'jay', color: '#B3121F', sheet: sheet('jay'), anchor: 'young-hero',
    voice: { id: 'jay-v1', blend: { am_puck: 0.6, am_liam: 0.4 }, speed: 1.12, pitch: 0.4, description: 'a man around thirty, an easy sheepish tenor, talking fast because he is guilty, which is always' },
    speech: { rhythm: 'apologies that turn into a bet halfway', habit: '"Okay, so, technically"', jokes: 'odds on everything', never: 'stays sorry for longer than a sentence', motifs: ['number seven', 'the red coupe', 'the jacket', 'the sponge'] } },
  { id: 'diego', color: '#F1ECE0', sheet: sheet('diego'), anchor: 'old-boss',
    voice: { id: 'diego-v1', blend: { am_onyx: 0.7, am_michael: 0.3 }, speed: 0.92, pitch: -0.4, description: 'a man in his fifties, a smooth rich baritone, courteous and amused, savouring every word; never shouts' },
    speech: { rhythm: 'long courteous sentences with a pause before the threat', habit: 'calls her "the girl in the leopard"; "Regards."', jokes: 'treats a duck race as grand opera', never: 'raises his voice', motifs: ['the Derby', 'number seven', 'DV leather', 'the riverboat'] } },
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

// ── the opening (a cutscene: the place card, Mandi at her ring light, Diego in his lounge, the title over the Kastell) ──
// (night: Chicago in late November is dark by 4:30; 7:40 PM is full night, never the golden dusk it played as: H5)
const opening = {
  place: '@studio', time: 'midnight',
  sets: {
    studio: { room: 'office-study', light: 'night', people: [{ who: 'mandi', at: [0, -0.6], face: 0, pose: 'idle', look: 'lens' }] },
    lounge: { room: 'office-exec', light: 'night', people: [{ who: 'diego', at: [0, -1.2], face: 0, pose: 'sitTalk', look: 'lens' }] },
  },
  shots: [
    { cam: { rel: 'player', right: -4, up: 70, fwd: -80 }, to: { rel: 'player', right: 0, up: 35, fwd: -50 }, look: 'player', fov: 55, dur: 6, where: { name: 'Chicago, Illinois', sub: 'The Loop · 7:40 PM · November' } },
    // (28 Nov, the dialogue pass (the owner: "normal human conversations, not robotic LLM sound bites"): no loglines
    // into the lens. Mandi talks herself into the audition; Diego's card is an exchange with Brick off screen that plants
    // the forty thousand and the one man without naming Jay)
    { set: 'studio', cam: { rel: 'mandi', right: 0.2, up: 0.1, fwd: 1.5 }, look: { rel: 'mandi' }, fov: 38, dur: 6, card: { who: 'mandi', is: 'hero', role: 'model, Look 14, one shot at this' },
      say: 'mandi', line: 'Okay. Chin down. No... up. Bernie said up.', how: 'hesitant' },
    { set: 'studio', cam: { rel: 'mandi', right: -0.5, up: 0.25, fwd: 1.1 }, look: { rel: 'mandi' }, fov: 40, dur: 5,
      say: 'mandi', line: 'Not tonight, Jay.', how: 'deadpan', pre: 1.2 },
    // (the antagonist's card: Diego in his riverboat lounge, the night's Derby on the river below; Brick answers off screen)
    { set: 'lounge', cam: { rel: 'diego', right: 0.3, up: 0.1, fwd: 1.6 }, look: { rel: 'diego' }, fov: 36, dur: 10, card: { who: 'diego', is: 'antagonist', role: "runs the river's Duck Derby, from a riverboat" },
      lines: [L('diego', 'How much is on number seven tonight?'), L('brick', 'Forty thousand, Mr. Vale. One man.', { pre: 0.4 }),
        L('diego', 'One man.', { pre: 0.8, how: 'smug' }), L('diego', 'Send him a drink. Something with an umbrella in it.', { pre: 0.5, how: 'smug' })] },
    // (the Kastell at the kerb, the hero by it: no stage-direction caption, the car is the shot)
    { cam: { rel: 'player', right: 5, up: 1.6, fwd: 7 }, look: { rel: 'player', up: -0.2 }, fov: 48, dur: 4 },
    { cam: { rel: 'player', right: -6, up: 4, fwd: -16 }, look: 'player', dur: 4, title: true },
  ],
};

// ── Mission 1: Out of Frame ──
// AU1: the audition on her laptop (the one call not on the fold phone): three people, every tile live (the playtest's
// three "Waiting to join..." tiles are gone). The client is on the call with his camera off, and Simone says so: the
// plant MP-4 pays off (Velvet Lake's client was Diego). Kiki's texts arrive over the grid as her screen share. Jay's
// kidnapping is no longer on the laptop: it is a call on the drive (J1), Jane-and-Dan style, so the player has the wheel
// a minute sooner.
const AU1 = { type: 'vcall', id: 'au1', title: "Velvet Lake Casting · Swim '27 · Look 14", time: 'night', device: 'laptop', people: [
  { who: P, office: 'study', label: 'Mandi Reyes', sub: 'her studio corner · ring light' },
  { who: 'simone', office: 'startup', label: 'Simone Vance', sub: 'Velvet Lake · client on, cam off' },
  { who: 'bernie', office: 'car', sub: 'his car · double-parked', cam: 'low' }],
  // (28 Nov, the dialogue pass: Simone arrives mid-sentence to someone in her room; Mandi talks over her nerves; Bernie
  // is cut off by his own signal and then by Simone; the shiver is the beat everything after it pays off)
  lines: [
    V('simone', '...no, leave the fan on. Okay. Look Fourteen? Mandi?'),
    V(P, 'Hi! Yes. Hi. That is me.', { overlap: true }),
    V('simone', 'Our client is on with us. Camera off. He likes to listen.'),
    V(P, 'Oh. Hi... client.', { pre: 0.4, how: 'hesitant' }),
    V('simone', "He doesn't say hi.", { how: 'deadpan' }),
    V('simone', 'Give me summer. On the lake.', { pre: 0.6 }),
    V(P, 'Summer on the lake. Okay.'),
    V('bernie', "That's it, that's it, Simone, what did I tell you, she's a natural, she's a nat...", { cut: 0.72 }),
    Ev('freeze', 'bernie'),
    V('simone', 'Is he frozen?'),
    V(P, "He's double-parked. It happens a lot."),
    V('simone', 'Mm. Now November. The wind off the lake. In November.'),
    V(P, '...Like this?', { pre: 0.9, how: 'hushed' }),
    V('simone', 'You shivered.', { pre: 0.5 }),
    V(P, 'Sorry, I can do it again without the...', { cut: 0.7 }),
    V('simone', "No. Don't. Nobody shivers. Keep it.", { overlap: true }),
    Ev('unfreeze', 'bernie'),
    V('bernie', "...tural. Did I miss it? What'd I miss?"),
    V('simone', 'Bernie.', { how: 'deadpan' }),
    V('bernie', "Muting. I'm muting."),
    V('simone', 'Give me... you forgot your keys.', { pre: 0.4 }),
    V(P, "I've never forgotten my keys in my life.", { how: 'deadpan' }),
    V('simone', "That. That face. That's a woman who forgot her keys."),
    Ev('share', 'simone', { slide: { title: 'KIKI · 3 NEW MESSAGES', lines: ['GIRL.', "Check Jay's story.", 'Why is Jay on a BOAT.'] } }),
    V(P, "Oh, no, no, that's my... why is it sharing my texts?", { how: 'urgent' }),
    V('simone', 'Leave it. The little glance at the phone. I like that.'),
    Ev('unshare', 'simone'),
    Ev('share', 'simone', { slide: { title: 'KIKI · 2 MORE', lines: ['he is wearing a SIGN', 'a sign that says I OWE DIEGO'] } }),
    V(P, "Who's Diego?", { how: 'hushed', pre: 0.5 }),
    V('simone', 'Is Diego part of the look?'),
    V(P, 'No. Nobody is... sorry. Sorry. Keep going.', { overlap: true, how: 'hesitant' }),
    Ev('unshare', 'simone'),
    V('simone', "The client says thank you. He's heard enough.", { pre: 1.0 }),
    V(P, 'Is that... good?', { how: 'hesitant' }),
    V('simone', "We'll be in touch.", { pre: 0.5 }),
    V('bernie', "In touch! You hear that? In touch is basically a... sweetheart? Mandi, can you hear me n...", { cut: 0.8 }),
    Ev('drop', 'bernie'),
  ] };

// (Jay's voice note, on her phone as the laptop closes: the boat told by the man on it, the call he can't make yet)
const JNOTE = { type: 'voicenote', who: 'jay', text: "Hey. It's me. Don't... okay, you're not picking up. That's fair. That's totally fair. Can you call me back? It's kind of a boat situation." };

// the leaving beat: she closes the laptop (no caption: the shot is her face), Jay's note has just played, she takes Jay's
// leather jacket off the hook (she never gave it back; she carries it, the bikini and the slides stay on: the owner, 25 Nov)
// (prop hook: the jacket over her arm, MogCity props `jacket`; until it exists her look at the hook carries it)
// (28 Nov, the dialogue pass: one line and two silences; the jacket is a look, not a line)
const LEAVE = { type: 'cutscene', id: 'leave', set: { room: 'office-study', light: 'night', people: [{ who: 'mandi', at: [0, -0.6], face: 0, pose: 'phone' }] }, shots: [
  { cam: { rel: 'mandi', right: 0.1, up: 0.05, fwd: 1.3 }, look: { rel: 'mandi' }, fov: 36, dur: 4, say: 'mandi', line: 'A boat situation.', how: 'deadpan', pre: 1.0 },
  { cam: { rel: 'mandi', right: -0.4, up: 0.1, fwd: 1.0 }, look: { rel: 'mandi' }, fov: 34, dur: 2.5 },
  { cam: { rel: 'mandi', right: 0.6, up: 0.3, fwd: 1.6 }, look: { rel: 'mandi' }, fov: 40, dur: 3.5 },
] };

// J1: Jay on the car phone from the riverboat (video: Diego's lounge behind him), the kidnapping told while she drives;
// Brick takes the phone off him, politely. B1: Bernie rings in behind it (call waiting) with what he knows about Diego.
// (28 Nov, the dialogue pass: Jay stalls before the number and she won't let him; the forty thousand lands in two goes)
const J1 = { type: 'call', who: 'jay', auto: true, inCar: true, at: 2, video: { office: 'exec' },
  lines: [
    L('jay', 'Mandi? Oh, thank God. You picked up. You never pick up.'),
    L('mandi', 'You said boat situation.'),
    L('jay', 'Yeah. Okay. So... technically?', { how: 'hushed' }),
    L('mandi', 'Jay.'),
    L('jay', "Technically, I'm kind of kidnapped.", { how: 'hushed', pre: 0.4 }),
    L('mandi', 'Kind of.', { pre: 0.9, how: 'deadpan' }),
    L('jay', "It's a nice boat! There's a chandelier, like a real one. And they put this sign on...", { cut: 0.85 }),
    L('mandi', 'What sign?', { overlap: true }),
    L('jay', "Round my neck. It says I owe Diego. He did the letters himself. Honestly? Beautiful handwriting."),
    L('mandi', 'Who is Diego?'),
    L('jay', 'Diego Vale? The Duck Derby? On the river, with the... you know. The ducks.'),
    L('mandi', "I don't know, Jay. That's why I'm asking."),
    L('mandi', 'How much?', { pre: 0.6 }),
    L('jay', "Okay. Before I say the number, I just want to..."),
    L('mandi', 'How much.', { overlap: true, how: 'deadpan' }),
    L('jay', 'Forty.', { pre: 0.8, how: 'hesitant' }),
    L('mandi', 'Forty what?'),
    L('jay', "Thousand. On a duck. Number seven. He was so fast in practice, Mandi, you should've seen...", { cut: 0.82 }),
    L('mandi', 'A rubber duck.'),
    L('jay', "His name's Quackson. He's got a little stripe. He came eleventh."),
    L('mandi', 'Out of?'),
    L('jay', '...Eleven.', { pre: 0.7, how: 'sad' }),
    L('brick', "Hi. Sorry. Hello. This is Brick. I'm going to need the phone back now, Jay."),
    L('mandi', 'Who is this?'),
    L('brick', "I work for Mr. Vale. He says the number's real, and it's due at midnight. Sorry about this."),
    L('mandi', 'Is he okay?', { pre: 0.7, how: 'hushed' }),
    L('brick', "He's polishing the brass.", { pre: 0.5 }),
    L('brick', "He's not very good at it. Goodnight, Mandi."),
  ],
  wrap: [L('mandi', "...His car's here. Of course his car's here.", { how: 'deadpan' })],
  hold: { pause: [L('jay', "Wait, are you getting out? Don't get out. Okay. Get out.")], resume: [L('jay', 'Hi. Still kidnapped.')] } };

// (28 Nov, the dialogue pass: Bernie's news is in what he doesn't say ("Oh, sweetheart."), and the jacket on the seat
// is his line, not hers)
const B1 = { type: 'call', who: 'bernie', auto: true, inCar: true, at: 74, video: { office: 'car' },
  lines: [
    L('bernie', "Sweetheart! 'In touch!' You know what in touch means? In this business, in touch is...", { cut: 0.8 }),
    L('mandi', "Bernie. Jay's been kidnapped.", { overlap: true }),
    L('bernie', '...During the audition?', { pre: 0.7 }),
    L('mandi', 'During the audition.'),
    L('bernie', "Was it at least a good angle? Sorry. Sorry, sorry, that's the business talking. Who?"),
    L('mandi', 'Somebody called Diego Vale.'),
    L('bernie', 'Oh, sweetheart.', { pre: 0.9, how: 'sad' }),
    L('mandi', "What? What, 'oh, sweetheart'?"),
    L('bernie', "The duck guy. White suit, in November. Everybody on the river knows Diego, he's... he's...", { cut: 0.62 }),
    L('mandi', 'Bernie? You cut out at "he\'s."'),
    L('bernie', "...theatrical. Very theatrical. Listen to me. Whatever he hands you, you don't sign it."),
    L('mandi', 'Why would he hand me anything?'),
    L('bernie', "Because you're pretty and you're in trouble. In this town that's a contract waiting to happen."),
    L('mandi', "That's grim, Bernie."),
    L('bernie', "That's forty years. Where are you going?"),
    L('mandi', "Jay's lot, under the tracks on Lake. It's where he goes when he's hiding from me."),
    L('bernie', "In the bikini? It's November!"),
    L('mandi', "Heater's on. His jacket's on the seat. I'm fine."),
    L('bernie', '...You kept the jacket?', { pre: 0.8 }),
    L('mandi', 'Bernie.'),
    L('bernie', "I'm just saying. You kept the jacket."),
  ],
  extra: [
    [L('bernie', "You know what Simone said after your first audition? 'She's got a face that waits for you.'"), L('mandi', 'What does that even mean?'),
      L('bernie', "I don't know! Two years, I'm still chewing on it."), L('mandi', 'Put it on my card, Bernie.')],
    [L('bernie', "Hold on. Hold on, there's a guy in a vest writing me a poem."), L('mandi', "That's a ticket, Bernie."),
      L('bernie', "It rhymes! Sir? Sir, I'm leaving, I'm le...", { cut: 0.7 })],
  ],
  wrap: [L('mandi', "I'm here. I'll call you after."), L('bernie', 'Be careful. And smile with your eyes, in case.')],
  hold: { pause: [L('bernie', "Go, go. I'll hold. I've been on hold my whole career.")], resume: [L('bernie', "You're back! Is he rescued? What'd I miss?")] } };

// D1: Diego, first face, from his riverboat lounge: the terms, $40,000 by midnight. Jay polishes brass behind him (a
// tile of his own on the boat, muted). The plant: he knows about the ring light (he was the client on her audition)
// (28 Nov, the dialogue pass: he answers her question with the thing he shouldn't know, and won't explain it)
const D1 = { type: 'vcall', id: 'd1', title: 'DV · Private Line', time: 'night', layout: 'speaker', people: [
  { who: 'diego', office: 'exec', label: 'Diego Vale', sub: 'the riverboat · the lounge' },
  { who: P, office: 'car', label: 'Mandi', sub: "Jay's lot · under the tracks", cam: 'low' },
  { who: 'jay', office: 'exec', label: "JAY'S PHONE", sub: 'the lounge · polishing brass', muted: true, cam: 'wide' }],
  lines: [
    V('diego', 'So. The girl in the leopard.', { how: 'smug' }),
    V(P, "Where's Jay?"),
    V('diego', 'Right behind me. Say hello, Jay.', { pre: 0.4 }),
    V('jay', "Mandi! There's like ninety trophies, they're all ducks, he's making me do the little beaks...", { muted: true, cut: 0.85 }),
    V('diego', "He's muted. He's always muted. It's the only way to enjoy him.", { how: 'deadpan' }),
    V(P, 'What does he owe you? The real number.'),
    V('diego', 'Forty thousand. On seven. Seven came eleventh, out of eleven.'),
    V(P, 'I have three hundred and twelve dollars.'),
    V('diego', 'And a ring light. I know.', { pre: 0.7 }),
    V(P, '...How do you know that?', { pre: 1.0, how: 'hushed' }),
    V('diego', 'Midnight, Mandi. Forty thousand, or Jay works it off.'),
    V(P, 'Works it off for how long?'),
    V('diego', "Forever is such a lovely word. Isn't it?", { how: 'smug' }),
    V(P, 'And his car?'),
    V('diego', "Collateral. Someone's on his way to collect it. He'll keep you calm while he does."),
    V(P, "I'm calm."),
    V('diego', "You are. That's what I liked.", { pre: 0.6 }),
  ] };

const M1 = { id: 'OF-1', title: 'Out of Frame', vehicle: 'kastell', start: '@studio', time: 'midnight', weather: 'clear', card: 'slam', verbs: ['drive', 'fight'],
  stakes: "Forty thousand dollars on a rubber duck. Jay's kidnapped, and you're still in the bikini.", passLine: 'Midnight. Forty thousand. And a man called Diego.',
  steps: [
    AU1,
    JNOTE,
    LEAVE,
    { type: 'transition', kicker: '7:52 PM', text: "MANDI'S REVENGE", sub: "I said I'd get you back.", secs: 4 },
    { type: 'drive', to: '@jay-lot', objective: "Get to **Jay's lot** under the Lake St tracks", during: [J1, B1] },
    // (parked at the lot: the calls say their last lines and wrap before she gets out, 30 s at most)
    { type: 'wait', secs: 30, call: true },
    // (the coupe is the search's own prop, parked at the ring in Jay's red: the playtest's H4, a ring 15 m from a car parked
    // elsewhere; prop hook for the driver-door search animation: engine)
    { type: 'search', at: '@jay-lot', label: "search Jay's car", on: 'place', prop: 'sedan', propColor: '#B3121F', secs: 2, objective: "Search **Jay's red coupe**." },
    say('mandi', 'Quackson. ...He drew a little heart on it.', { how: 'deadpan', pre: 0.5 }),
    { type: 'dm', from: 'kiki', text: "girl. GIRL. why is jay on a boat with a sign. who is the white suit", secs: 6 },
    D1,
    { type: 'npc', who: 'deckhand-red', at: '@jay-lot' },
    say('mandi', "You're the one who keeps me calm?", { how: 'deadpan' }),
    { type: 'fight', enemies: ['deckhand-red'], arena: '@jay-lot', win: 'ko-all', rules: 'lesson', timer: 25, objective: 'Stay calm. Make **him** stay calm.',
      during: [SAYAT(3, 'mandi', "Slides. I'm doing this in slides.", { how: 'angry' }), SAYAT(9, 'mandi', "That one's for the sign!", { how: 'shout' }),
        SAYAT(15, 'mandi', 'And the handwriting!', { how: 'shout' })] },
    say('mandi', 'Okay. Okay... forty thousand.', { how: 'hesitant', pre: 0.6 }),
    say('mandi', 'Kiki. Kiki knows everybody.', { wait: true, pre: 0.8 }),
  ] };

// ── Mission 2: Kiki's Chair ──
// K1 was a stop-and-talk video call on black after a silent two-minute drive (kc2-01, kc2-02). It is the drive now: Kiki
// from her salon chair on the car phone, live to her followers, the whole way to the salon, with Bernie heard in her
// comments. KT runs the tail, with its react pools.
// (28 Nov, the dialogue pass: Kiki talks to three people at once, her client Tasha, her stream and Mandi; the van plan
// comes out of "don't get mad", and the money line lands after a beat of real silence)
const K1 = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 2, video: { office: 'greenroom' }, span: 1,
  lines: [
    L('kiki', "Girl! Hi! Okay, don't freak out. You're live."),
    L('mandi', "I'm what?"),
    L('kiki', "Eleven hundred people. Say hi. Wave! Don't wave, you're driving."),
    L('mandi', 'Kiki. Off.'),
    L('kiki', 'Turning it off. Hold on, hold on...', { cut: 0.9 }),
    L('kiki', "It's off. It's mostly off.", { pre: 0.7 }),
    L('mandi', 'I need forty thousand dollars by midnight.', { pre: 0.8 }),
    L('kiki', '...Okay.', { pre: 1.0 }),
    L('kiki', "Okay. Tasha, don't move your hand. What have you got?"),
    L('mandi', 'Three hundred and twelve.'),
    L('kiki', "So we're short thirty-nine thousand, six hundred and... eighty-eight. I do nails. I can count."),
    L('mandi', 'Is that Bernie in your comments?'),
    L('kiki', 'He says he can do eight hundred. And lunch. He typed "and lunch" four times.'),
    L('mandi', 'Tell him thank you.', { how: 'warm' }),
    L('kiki', "Okay, so. Don't get mad.", { pre: 0.6 }),
    L('mandi', 'Why would I get mad?'),
    L('kiki', 'My cousin runs ducks for the Derby.'),
    L('mandi', 'Kiki.', { overlap: true }),
    L('kiki', "Part-time! He's a temp! Anyway. Every race night, the runners drive the take around in this yellow van."),
    L('mandi', 'The take. Like, the money?'),
    L('kiki', 'Like the money. Leaves my block at half past. Duck on the roof.'),
    L('mandi', 'A duck on the roof.', { how: 'deadpan' }),
    L('kiki', "You can't miss it."),
    L('mandi', "So I follow Diego's van... and take Diego's money... to pay Diego.", { pre: 0.6, how: 'hesitant' }),
    L('kiki', "Girl, that's not a crime. That's a refund.", { how: 'tease' }),
  ],
  extra: [
    [L('kiki', "Tasha wants to know if the leopard's real."), L('mandi', "It's a print, Tasha."), L('kiki', "She says that's what a real leopard would say.")],
    [L('kiki', 'How did Jay even meet a crime boss?'), L('mandi', 'On a boat. At a duck race.'), L('kiki', "That's not meeting a crime boss. That's a field trip."),
      L('mandi', '...He wore the jacket. My... his jacket. To the boat.', { pre: 0.6 })],
    [L('kiki', 'Can I ask you something?'), L('mandi', 'No.'), L('kiki', 'Do you still love him?', { pre: 0.5 }), L('mandi', "I'm driving, Kiki."), L('kiki', "That's not a no."), L('mandi', "It's a driving.")],
    [L('kiki', 'The comments want to know what Jay did.'), L('mandi', 'Forty thousand. On a rubber duck.'), L('kiki', "They're asking which duck.", { pre: 0.5 }), L('mandi', 'Seven.'),
      L('kiki', "Oh, they're all going 'oh no, not seven.'")],
  ],
  wrap: [L('kiki', "I see your dot! Van's out front, don't look at it. Okay, look a little. Go!")] };

const KT = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 3, video: { office: 'greenroom' },
  lines: [
    L('kiki', "Okay, I've got you on the map. Hang back. Duck people are paranoid."),
    L('mandi', 'Why are duck people paranoid?'),
    L('kiki', 'Because everybody wants the ducks! Hold on... Tasha. Tasha, your nail just flew off.'),
    L('mandi', 'Kiki.'),
    L('kiki', "I'm here! I can do a full set and a car chase. So what happens with Jay? After."),
    L('mandi', 'I get him off the boat.'),
    L('kiki', 'And then?'),
    L('mandi', "And then I drop him at his mother's, and I go home."),
    L('kiki', 'Girl. You said that last time.', { pre: 0.7 }),
    L('mandi', 'That was different.'),
    L('kiki', 'And the time with the horse.'),
    L('mandi', 'The horse was not my fault.'),
    L('kiki', 'You gave it a carrot! It followed you for a mile!'),
    L('mandi', 'It was a very small carrot.', { how: 'deadpan' }),
  ],
  extra: [
    [L('kiki', "The comments are asking if you're cold."), L('mandi', "Tell them I'm in a heated vehicle."), L('kiki', "They're asking what kind."), L('mandi', 'The kind with seat warmers, Kiki. Focus.')],
    [L('kiki', 'My cousin says the van guy stops for every yellow.'), L('mandi', 'A careful criminal.'), L('kiki', 'He failed his test four times. He respects yellow now.')],
  ],
  wrap: [L('kiki', "It stopped! The warehouses. Go slow, go quiet, and don't lose a slide.")],
  react: {
    tooClose: [L('kiki', "Too close! Girl, you're on his bumper!"), L('kiki', "Back off, back off, he'll see your lights.")],
    lost: [L('kiki', "Wait, where'd it go? I lost it."), L('kiki', 'Left! I think left. Or... just go!')],
    hit: [L('kiki', 'Was that you or a dumpster?'), L('kiki', 'Okay. The comments heard that.')],
  } };

const M2 = { id: 'KC-2', title: "Kiki's Chair", vehicle: 'kastell', start: '@jay-lot', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'tail', 'sneak', 'fight'],
  stakes: "You've got three hundred and twelve dollars. Diego's runners have the night's take.", passLine: 'The van keys. And a very heavy duffel.',
  steps: [
    { type: 'transition', kicker: '8:20 PM', text: 'WEST LOOP' },
    { type: 'drive', to: '@salon', objective: "Get to **Kiki's salon**", during: [K1] },
    { type: 'tail', name: 'the Derby van', car: 'suv', color: '#F2C200', route: ['@salon', '@warehouse'], ahead: 60, speed: 15, lostDist: 280,
      objective: "Follow the yellow Derby van. Don't get spotted.", during: [KT] },
    { type: 'car', name: 'derbyvan', car: 'van', color: '#F2C200', at: '@warehouse' },
    { type: 'npc', who: 'deckhand-blue', at: '@warehouse' },
    { type: 'stealth', mode: 'walk', to: '@warehouse', objective: 'Sneak through the lot to **the van**.',
      units: [{ '@': 'warehouse', kind: 'scout', roam: 20, name: 'The deckhand with the whistle' }],
      onDetect: { set: { label: 'Spotted: the whistle', flags: { spotted2: true } } },
      during: [SAYAT(3, 'mandi', 'Slides on gravel. Great. This is how I die.', { how: 'hushed' }),
        { type: 'dm', at: 8, from: 'jay', text: 'is now a bad time to say sorry', secs: 6 }, SAYAT(15, 'mandi', 'Yes, Jay.', { how: 'hushed' }),
        { type: 'dm', at: 22, from: 'jay', text: 'ok what about now', secs: 5 }] },
    { type: 'npc', who: 'deckhand-red', at: '@warehouse' },
    say('mandi', 'Oh. You again.', { how: 'deadpan' }),
    { type: 'fight', enemies: ['deckhand-red', 'deckhand-blue'], arena: '@warehouse', win: 'ko-all', rules: 'full', timer: 45, objective: 'Get **the van keys**.',
      during: [SAYAT(4, 'mandi', 'Two of you? Fine!', { how: 'angry' }), SAYAT(14, 'mandi', 'Is that a whistle? You brought a whistle?'),
        SAYAT(24, 'mandi', 'Keys. Thank you.', { how: 'deadpan' })] },
    say('mandi', 'Okay. And what is in this bag? It weighs as much as Bernie.', { wait: true, pre: 0.5 }),
  ] };

// ── Mission 3: Lower Level ──
// (28 Nov, the dialogue pass: Brick's call is a man being decent at the worst moment; she can't help asking what colour)
const BR1 = { type: 'call', who: 'brick', auto: true, inCar: true, at: 4, video: { office: 'car' }, register: 'fast',
  lines: [
    L('brick', "Hello, Mandi? It's Brick. I'm the one behind you. In the black car. Sorry about this."),
    L('mandi', 'Are you calling me during a chase?', { how: 'urgent' }),
    L('brick', "I didn't want you to think it was personal."),
    L('mandi', 'It feels a little personal, Brick!', { how: 'shout' }),
    L('brick', "Mr. Vale would like his bag back. That's all this is."),
    L('mandi', 'Then tell Mr. Vale to come get it.'),
    L('brick', '...He did. This is him getting it.', { pre: 0.6 }),
    L('mandi', 'Is that... are you knitting? While you drive?'),
    L('brick', "Only at the lights. It's a scarf. For my mother."),
    L('mandi', 'What colour?', { pre: 0.6 }),
    L('brick', 'Leopard.', { pre: 0.7 }),
    L('brick', 'She saw your audition. She thinks you have kind eyes.', { pre: 0.4 }),
  ],
  extra: [[L('brick', 'Could you slow down a little? My needles keep rolling under the seat.'), L('mandi', 'No!'), L('brick', "That's fair. I'd say no too.")],
    [L('brick', 'Mr. Vale says you have a very good face for leather.'), L('mandi', 'What does that even mean?'), L('brick', "I don't know. He says it a lot. About you.", { pre: 0.5 })]],
  wrap: [L('brick', "Oh. I've lost you. That's on me. Drive safe, Mandi.")],
  react: {
    tooClose: [L('brick', "I'm right behind you. Sorry. I'll back off a bit."), L('brick', "That's me. In your mirror. The polite one.")],
    hit: [L('brick', 'Are you okay? That sounded expensive.'), L('brick', 'Please be careful. He wants the bag, not you hurt.')],
    lost: [L('brick', "Where'd you go? I'm going to check the lower level. Don't tell me."), L('brick', 'I lost you. That never happens.')],
  } };

// (the duffel opened at her own trunk: a hold of F at the Kastell's tailgate, then the reveal shot looking into it.
// Prop hook: MogCity props `duffel` (open) full of `duck`s; until they exist the trunk and her face carry it)
// (MogCity mandi-props: the open duffel full of sevens set in the Kastell's trunk as the first shot cuts in; an engine
// without props plays the same shots on her face)
// (28 Nov, the dialogue pass: the reveal gets room. A silent look in, one word, a held push on the sevens, her face.
// No joke on top of it)
const DUCKS = { type: 'cutscene', id: 'ducks', shots: [
  { props: [{ id: 'duffel', kind: 'duffel', at: { car: 'player', part: 'trunk' } }],
    cam: { prop: 'duffel', up: 1.3, fwd: 0.15 }, look: { prop: 'duffel', up: -0.1 }, fov: 42, dur: 2.5, inside: true },
  { props: [{ id: 'duffel', swap: 'duffel-open' }],
    cam: { prop: 'duffel', up: 1.15, fwd: 0.15 }, look: { prop: 'duffel', up: -0.1 }, move: 'push', amount: 0.22, fov: 42, dur: 5, inside: true,
    say: 'mandi', line: '...No.', how: 'hushed', pre: 1.4 },
  { cam: { rel: 'player', right: 0.4, up: 0.1, fwd: 1.2 }, look: { rel: 'player' }, move: 'push', amount: 0.1, warm: true, fov: 34, dur: 4.5,
    say: 'mandi', line: "They're all sevens.", pre: 1.0 },
] };

// (28 Nov, the dialogue pass: Diego's first line has no smile in it; the threat is a size of life jacket)
const D2 = { type: 'vcall', id: 'd2', title: 'DV · Private Line', time: 'night', layout: 'speaker', people: [
  { who: 'diego', office: 'exec', label: 'Diego Vale', sub: 'the riverboat · the lounge' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the lower level', cam: 'low' },
  { who: 'jay', office: 'exec', label: "JAY'S PHONE", sub: 'the lounge · brass, still', cam: 'wide', late: true }],
  lines: [
    V('diego', 'You stole my ducks.', { pre: 0.6 }),
    V(P, 'I stole your bag. The ducks were in it.'),
    V('diego', "Do you know what tonight's race is without those ducks?"),
    V(P, '...A river?', { pre: 0.6 }),
    V('diego', 'A river.', { how: 'deadpan' }),
    V(P, 'Why are they all sevens?'),
    V('diego', 'Because everybody bets on seven.', { pre: 0.7, how: 'smug' }),
    Ev('join', 'jay'),
    V('jay', "Mandi, they're numbered. He'll know which ones. He named them.", { how: 'urgent' }),
    V('diego', 'I did.', { pre: 0.4 }),
    V('diego', "So. Ten o'clock now. Not midnight. Forty thousand, and every duck."),
    V(P, 'Or what?'),
    V('diego', "Or Jay swims in tonight's race. Number forty-one."),
    V('jay', "He's got a life jacket. A really small one. He measured me.", { how: 'scared' }),
    V('diego', "Ten o'clock, leopard. Regards.", { pre: 0.4 }),
  ] };

const M3 = { id: 'LL-3', title: 'Lower Level', vehicle: 'kastell', start: '@warehouse', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'escape'],
  stakes: "Brick wants the duffel back. He's very polite about it.", passLine: "Ten o'clock. Forty thousand. And every single duck.",
  steps: [
    { type: 'transition', kicker: '8:46 PM', text: 'THE WAREHOUSES' },
    { type: 'pursuit', checkpoint: true, kind: 'crew', name: "Brick's black car", level: 2, count: 1, behind: 45, goal: 'lose', loseDist: 300, loseTime: 30, cam: 'low', sting: 'roar',
      alert: 'A black sedan, very politely tailgating.', objective: 'Lose **Brick**.', during: [BR1] },
    { type: 'wait', secs: 20, call: true },
    { type: 'roadblock', at: '@ramp', kind: 'crew', cars: 2, crew: 0, ram: true, ramSpeed: 12, text: "The deckhands' carts across the ramp. Ram through.", to: '@lower-level', objective: 'Ram through the carts to **the lower level**.',
      during: [SAYAT(2, 'mandi', 'Golf carts? He parked golf carts across the ramp?'), SAYAT(7, 'mandi', 'Okay, Kastell. Be a tank.', { how: 'urgent' }),
        // (the drive down to the lower level: Kiki on the phone about the duffel nobody has opened yet)
        { type: 'call', who: 'kiki', auto: true, inCar: true, at: 12, video: { office: 'greenroom' },
          lines: [
            L('kiki', 'Girl! The stream saw a black car chasing you. Are you okay? Are you famous?'),
            L('mandi', "I'm fine. He apologised the whole time."),
            L('kiki', "Oh, that's Brick. Everybody likes Brick. He knits at weddings."),
            L('kiki', "So? How much is in the bag? Forty? Fifty? Don't tell me. Tell me."),
            L('mandi', "I haven't looked."),
            L('kiki', "You stole a bag and you didn't look in it? Who raised you?"),
            L('mandi', 'My aunt. She never looked in anything either.', { how: 'deadpan' }),
            L('kiki', 'Okay. Go under the street, park somewhere dark, and open it on camera. For me. For the comments.'),
            L('mandi', 'No camera.'),
            L('kiki', 'Half a camera.', { overlap: true }),
          ],
          extra: [[L('kiki', 'The comments are guessing. Somebody said gold. Somebody said a smaller bag.'), L('mandi', "I'll let them know."), L('kiki', "They're gonna riot.")]],
          wrap: [L('kiki', "Open it and call me. I'm holding my breath. I'm not, I'm doing a pedicure. But spiritually.")] }] },
    say('mandi', "Okay. Let's see you.", { how: 'hushed', pre: 0.6 }),
    { type: 'search', at: '@lower-level', on: 'ride', part: 'trunk', label: 'open the duffel', secs: 2, objective: 'Open **the duffel** in the Kastell\'s trunk.' },
    DUCKS,
    D2,
    // (a voice note from Bernie: the client again, a second plant before Gloria's reveal)
    { type: 'voicenote', who: 'bernie', text: "Sweetheart, it's me. Simone called. The client keeps asking about you. Like, a lot. Is that good? I think that's good. Call me back. Not now. Now's fine." },
    { type: 'dm', from: 'kiki', text: "girl my cousin says the race is RIGGED. every night. says ask the accountant. who has an accountant for ducks??", secs: 7 },
    say('mandi', 'An accountant. For ducks.', { wait: true, how: 'deadpan', pre: 0.5 }),
  ] };

// ── Mission 4: Mirror Park ──
// (the drive to the mirror: Jay calls from the riverboat's bathroom; he heard someone in the OTHER powder room, the
// accountant's, which sets up Gloria before she texts)
// (28 Nov, the dialogue pass: the "love you" slips out and he can't take it back; her answer is to the windshield)
const JB = { type: 'call', who: 'jay', auto: true, inCar: true, at: 14, video: { office: 'exec', blur: true },
  lines: [
    L('jay', "Hey. It's me. Don't talk loud.", { how: 'hushed' }),
    L('mandi', "I'm in a car, Jay. Why are you whispering?"),
    L('jay', "I'm in a bathroom. He's got two bathrooms on this boat. Who needs two?", { how: 'hushed' }),
    L('mandi', 'Whose phone is this?'),
    L('jay', "I don't know. It was in a drawer. With a duck in it."),
    L('mandi', 'Are you okay?', { pre: 0.6, how: 'warm' }),
    L('jay', "Yeah. Yeah, I'm... I'm learning a lot about brass.", { how: 'hesitant' }),
    L('jay', "Mandi, listen. There's a lady in the other bathroom. On the phone. Doing numbers."),
    L('mandi', 'What numbers?'),
    L('jay', '"Forty to one. Weighted keel. Round it down." She sounded so tired of rounding.'),
    L('mandi', 'Somebody texted me. "Meet me at the mirror. Come alone. Bring the ducks."'),
    L('jay', "Okay, that's a trap. That is a hundred percent a trap."),
    L('jay', '...Bring snacks.', { pre: 0.5 }),
    L('jay', "Someone's knocking. Love you. I mean... bye.", { how: 'hushed', cut: 0.92 }),
  ],
  wrap: [L('mandi', "He doesn't get to say that.", { pre: 1.0, how: 'hushed' })] };

// (28 Nov, the dialogue pass: the reveal is hers to make. Gloria shows the ledger and waits; Mandi says "That's my
// audition" before anyone tells her, and Simone's "he likes to listen" comes back to her)
const G1 = { type: 'vcall', id: 'g1', title: 'Unknown · Encrypted', time: 'night', live: 'wait', people: [
  { who: 'gloria', office: 'greenroom', label: 'Gloria Steele', sub: 'the boat · the powder room', cam: 'close' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the mirror plaza', cam: 'low' }],
  lines: [
    V('gloria', "Gloria Steele. I keep Diego's books. We have four minutes before he wonders where I am."),
    V(P, "You're the lady in the other bathroom."),
    V('gloria', "Powder room. It locks, it has a mirror. That's all an accountant needs."),
    Ev('share', 'gloria', { slide: { title: 'DUCK DERBY · LEDGER · NOVEMBER', lines: ['No. 7 "Quackson": weighted keel', 'Odds sold: 40 to 1', 'Payout if he wins: everything'], big: '$0' } }),
    V('gloria', "Number seven was built to lose. Lead in the keel. He's the favourite every week, and he sinks every week."),
    V(P, 'So Jay never had a chance.'),
    V('gloria', "Nobody does. That's the business.", { pre: 0.5 }),
    Ev('unshare', 'gloria'),
    Ev('share', 'gloria', { slide: { title: 'LEDGER · OUTGOING', lines: ['Velvet Lake Casting: retainer', "Swim '27 · client DV", 'Look 14: "the leopard"'] } }),
    V(P, "...That's my audition.", { pre: 1.6, how: 'hushed' }),
    V('gloria', 'He paid for it.', { pre: 0.6 }),
    V(P, 'He was the client.'),
    V('gloria', 'Camera off.'),
    V(P, 'He likes to listen first.', { pre: 0.9, how: 'deadpan' }),
    V('gloria', 'He wants a face for his leather line. He picked yours a month ago.'),
    V(P, 'A month.', { how: 'hushed' }),
    V('gloria', 'Jay was just the cheapest way in. Forty thousand.', { pre: 0.4 }),
    V('gloria', 'Diego thinks you are worth a great deal more.', { pre: 0.5 }),
    Ev('unshare', 'gloria'),
    V(P, 'Why are you telling me?', { pre: 0.6 }),
    V('gloria', 'Eleven years of rounding.', { pre: 0.9 }),
    V('gloria', "My car's at the plaza. Get me out past his cart, and the ledger is yours."),
  ] };

// (the convoy has a threat now: Diego rings Mandi halfway, asking after his accountant, while Gloria drives in front)
// (Gloria on the car phone from the car in front, the whole convoy; Diego rings in behind her: call waiting)
const GL = { type: 'call', who: 'gloria', auto: true, inCar: true, at: 3, video: { office: 'car' },
  lines: [
    L('gloria', 'Stay close. I drive the speed limit. To the decimal.'),
    L('mandi', 'You signalled for a parking space, Gloria.'),
    L('gloria', "I signal for everything. It's free."),
    L('mandi', 'How long have you worked for him?'),
    L('gloria', 'Eleven years. I started on a Tuesday.'),
    L('gloria', "I've hated Tuesdays ever since.", { pre: 0.5 }),
  ],
  extra: [
    [L('gloria', "The cart's two cars back. Green. The horn plays a song."), L('mandi', 'What song?'), L('gloria', "You'll know it when you hear it. Everybody hates it.")],
    [L('mandi', 'Why the powder room? Why not just leave?'), L('gloria', 'Because I wanted the ledger more than I wanted the door.'), L('mandi', "That's kind of romantic, Gloria."), L('gloria', "It's accurate.")],
    [L('gloria', 'Do you love him? Jay.', { pre: 0.7 }), L('mandi', "That's not a number, Gloria."), L('gloria', "Everything's a number."), L('gloria', "Yours is just taking a long time to round.", { pre: 0.5 })],
  ],
  wrap: [L('gloria', "That's the harbor."), L('mandi', 'You okay?'), L('gloria', 'I can breathe here.', { pre: 0.8 })],
  hold: { pause: [L('gloria', "Take it. If it's him, say nothing true.")], resume: [L('gloria', 'Was that him? Your voice went very flat. Good.')] },
  react: {
    tooClose: [L('gloria', "You're eleven feet off my bumper. Make it twenty."), L('gloria', "Closer isn't safer. It's just closer.")],
    hit: [L('gloria', "That was my door. I'll be adding that up later."), L('gloria', 'I felt that. My spreadsheet felt that.')],
  } };

const DG = { type: 'call', who: 'diego', auto: true, inCar: true, at: 28, interrupts: true, video: { office: 'exec' },
  lines: [
    L('diego', 'Leopard. A small question. Have you seen my accountant?'),
    L('mandi', "I don't know your accountant."),
    L('diego', 'Grey car. Drives the speed limit, to the decimal. She is never late.'),
    L('diego', "Tonight she's late.", { pre: 0.6 }),
    L('mandi', 'Maybe she got a better offer.'),
    L('diego', 'There are no better offers. I make all the offers.', { pre: 0.7, how: 'smug' }),
    L('mandi', "I'm a little busy, Diego."),
    L('diego', "Of course you are. Ten o'clock."),
  ] };

const M4 = { id: 'MP-4', title: 'Mirror Park', vehicle: 'kastell', start: '@lower-level', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'follow'],
  stakes: 'An unknown number. "Meet me at the mirror. Come alone. Bring the ducks."', passLine: 'Diego was the client. He picked her face.',
  steps: [
    { type: 'dm', name: 'Unknown number', text: 'Meet me at the mirror. Come alone. Bring the ducks.', secs: 6 },
    { type: 'timer', name: 'deadline', seconds: 360, label: 'DEADLINE', fail: 'soft', lateLabel: 'LATE', why: "Ten o'clock came and went. Diego added a duck to the race." },
    { type: 'drive', to: '@mirror', objective: 'Get to **the mirror plaza**',
      during: [SAYAT(4, 'mandi', '"Come alone. Bring the ducks." Sure. Totally normal.', { how: 'deadpan' }), JB,
        { type: 'dm', at: 66, from: 'kiki', text: 'why is your dot going to the park. is it a date. is it JAY', secs: 6 },
        SAYAT(74, 'mandi', 'A lady doing numbers.', { how: 'hushed' }), SAYAT(92, 'mandi', 'Okay. Okay, Chicago. Show me.', { how: 'hushed' })] },
    G1,
    { type: 'convoy', checkpoint: true, route: ['@mirror', '@harbor'], speed: 12, car: 'sedan', color: '#7C8A96', name: "Gloria's car", who: 'gloria', band: [8, 40], hp: 120,
      objective: "Get **Gloria's car** out past the cart.",
      during: [GL, DG] },
    { type: 'timer', name: 'deadline', stop: true },
    say('gloria', "The ledger's yours when Jay is off that boat. I don't hand evidence to people who might lose.", { wait: true }),
    say('mandi', "I'm not going to lose."),
    say('gloria', 'Everybody says that. I have the numbers.', { wait: true, pre: 0.5 }),
  ] };

// ── Mission 5: Pier Pressure ──
// (28 Nov, the dialogue pass: Bernie's biggest offer and the worst client, and the beat where he hears it)
const BE2 = { type: 'call', who: 'bernie', auto: true, inCar: true, at: 3, video: { office: 'car' },
  lines: [
    L('bernie', "Sweetheart. Are you sitting down? You're driving. You're sitting."),
    L('mandi', 'Bernie, what?'),
    L('bernie', "An offer. Exclusive. Ten years. It's the biggest thing I ever touched, I'm shaking, look at my hand...", { cut: 0.88 }),
    L('mandi', "Who's the client?", { overlap: true }),
    L('bernie', "Some outfit called DV. Leather goods. Very classy logo. Who's DV?"),
    L('mandi', 'DV is the man who kidnapped Jay.', { pre: 1.0, how: 'hushed' }),
    L('bernie', '...So that\'s a no?', { pre: 0.9, how: 'hesitant' }),
    L('mandi', 'Bernie.'),
    L('bernie', "That sounds like a no. Okay. Okay, he wants a call. Tonight. Everybody on it."),
    L('mandi', 'Then put him on at the pier. By the wheel.'),
    L('mandi', 'I want to see his face.', { pre: 0.5 }),
    L('bernie', 'When you say yes?'),
    L('mandi', 'When I say it.', { how: 'deadpan' }),
    L('bernie', 'Say it with your eyes, sweetheart. Whatever it is.', { pre: 0.5, how: 'warm' }),
  ],
  extra: [
    [L('bernie', 'Can I tell you something? I never liked Jay.'), L('mandi', 'You loved Jay.'), L('bernie', 'I loved Jay. He bought lunch once. Once!', { pre: 0.4 })],
    [L('bernie', 'Ten years. You know how old I am in ten years?'), L('mandi', "Don't."), L('bernie', 'Seventy-four.'), L('mandi', "You're sixty-four?"), L('bernie', "Don't tell Simone. She thinks I'm a hundred.")],
    [L('bernie', 'Is it windy there? It sounds windy.'), L('mandi', "It's the lake, Bernie. It's November."), L('bernie', "That's the face! I can hear the November face!")],
  ],
  wrap: [L('bernie', "I'm patching everybody in. Simone too. Be gracious. Be... can you hear me n...", { cut: 0.7 })] };

const C1 = { type: 'vcall', id: 'c1', title: "Velvet Lake Casting · Look 14 · Offer", time: 'night', live: 'wait', people: [
  { who: 'diego', office: 'exec', label: 'Diego Vale', sub: 'DV · the riverboat' },
  { who: 'simone', office: 'startup', label: 'Simone Vance', sub: 'Velvet Lake Casting' },
  { who: 'bernie', office: 'car', sub: 'still double-parked', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the pier · by the wheel', cam: 'low' }],
  lines: [
    V('diego', 'Camera on, at last.', { pre: 0.5 }),
    V('diego', 'I did so enjoy your audition. The shiver. The keys.', { how: 'smug' }),
    V(P, 'You were the client.'),
    V('diego', "I'm always the client.", { pre: 0.4 }),
    V('diego', 'Ten years as the face of DV. The debt forgiven. Jay off my boat tonight.'),
    V('simone', "It's a good offer.", { pre: 0.6, how: 'deadpan' }),
    V('simone', "I hate that it's a good offer."),
    V('bernie', "It's a great offer! It's... wait. Is he a criminal? He seems like a criminal."),
    Ev('share', 'diego', { slide: { title: 'DV LEATHER · EXCLUSIVE', lines: ['Term: ten (10) years', 'The face: Mandi Reyes', 'Wardrobe: as auditioned'], big: '10 YRS' } }),
    V(P, '"Wardrobe: as auditioned."', { how: 'deadpan', pre: 0.6 }),
    V('diego', 'The leopard sells. I only know what sells.'),
    V(P, 'You set Jay up. Forty thousand on a duck that sinks. To get to me.', { pre: 0.6 }),
    V('diego', 'I set nothing up. Jay walked onto my boat.'),
    V('diego', 'Jay always walks onto the boat.', { pre: 0.6, how: 'smug' }),
    Ev('unshare', 'diego'),
  ] };

const SIGN = { type: 'choice', prompt: "Sign Diego's contract?", who: 'mandi', timeout: 8, default: 0, options: [
  { text: 'Tear it up', reply: "Here's my signature. It comes in two pieces." },
  { text: 'Sign it "Not Today"', reply: 'Signed. Not. Today. Read it slowly.' }] };

const C2 = { type: 'vcall', id: 'c2', title: "Velvet Lake Casting · Look 14 · Offer", time: 'night', live: 'wait', people: [
  { who: 'diego', office: 'exec', label: 'Diego Vale', sub: 'DV · the riverboat' },
  { who: 'simone', office: 'startup', label: 'Simone Vance', sub: 'Velvet Lake Casting' },
  { who: 'bernie', office: 'car', sub: 'still double-parked', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the pier · by the wheel', cam: 'low' }],
  lines: [
    Ev('freeze', 'bernie'),
    V('diego', 'Ah. A no.', { pre: 1.0 }),
    V('diego', 'I adore a no. It means we keep talking.', { how: 'smug' }),
    V('simone', 'For the record?', { pre: 0.5 }),
    V('simone', 'That was the best take of the night.', { how: 'deadpan' }),
    V('diego', "Brick is right behind you, Mandi. He'll apologise first. He always does."),
    V(P, '...Tell him I accept.', { pre: 0.6 }),
  ] };

// (Brick's own entrance, the playtest's B5: he is seen putting his knitting down before the fight, and he talks on screen)
// (staged on the pier deck: a race duck left on the boards marks the spot, its heading toward the wheel's hub (134 degrees),
// and the wide lenses sit in its frame, 9 m back from the pair and looking past them up at the lit wheel (Mog City
// mandi-props prop lenses; an engine without them plays these shots on the hero))
const BRICK = { type: 'cutscene', id: 'brick', shots: [
  { props: [{ id: 'mark', kind: 'duck', at: '@pier', heading: 134 }],
    cam: { prop: 'mark', fwd: -6, right: 2, up: 1.6 }, look: { prop: 'mark', fwd: 25, right: -22, up: 10 }, move: 'push', amount: 0.15, fov: 55, dur: 4.5,
    lines: [L('brick', 'Hi, Mandi. Sorry about this. I really am.'), L('mandi', 'Are you holding knitting?', { pre: 0.6 })] },
  { frame: 'close', on: 'brick', dur: 5.5, lines: [L('brick', "It's the scarf. For my mother."), L('brick', "Would you hold it? I don't want it to get punched."), L('mandi', "I'm not holding your scarf, Brick.", { overlap: true })] },
  { frame: 'ots', on: 'player', at: 'brick', dur: 5, lines: [L('brick', "...That's fair. I'll put it on the bench.", { pre: 0.6 }), L('mandi', 'Thank you.'), L('brick', 'Okay. Ready when you are.', { pre: 0.5 })] },
  { cam: { prop: 'mark', fwd: -8, right: 3, up: 1.2 }, look: { prop: 'mark', fwd: 25, right: -22, up: 16 }, move: 'crane', amount: 3, fov: 60, dur: 2.5 },
] };

const M5 = { id: 'PP-5', title: 'Pier Pressure', vehicle: 'kastell', start: '@ohio', time: 'midnight', weather: 'wind', card: 'slam', verbs: ['drive', 'fight'],
  stakes: 'A ten-year contract with the man who kidnapped Jay.', passLine: 'Forty thousand views. One torn contract.',
  steps: [
    { type: 'transition', kicker: '9:24 PM', text: 'THE PIER' },
    { type: 'drive', to: '@pier-foot', objective: 'Get to **the pier**', during: [BE2] },
    { type: 'walk', to: '@pier', leaveCar: true, objective: 'Walk out the pier to **the wheel**',
      during: [SAYAT(2, 'mandi', 'Wind off the lake. In November. Keep it.', { how: 'deadpan' }), SAYAT(14, 'mandi', 'Slides on wet boards. Bernie, you owe me.'),
        { type: 'dm', at: 22, from: 'kiki', text: 'bernie says youre about to be on a call with the WHITE SUIT. do NOT shiver', secs: 6 },
        SAYAT(30, 'mandi', 'There it is.', { how: 'hushed' }), SAYAT(44, 'mandi', 'Okay, Diego. Camera on.', { how: 'hushed' })] },
    C1, SIGN, C2,
    { type: 'npc', who: 'brick', at: '@pier' },
    { type: 'npc', who: 'deckhand-red', at: '@pier' },
    BRICK,
    { type: 'fight', enemies: ['brick', 'deckhand-red'], arena: '@pier', win: 'ko-all', rules: 'full', timer: 60, hp: 140, objective: 'Get past **Brick**.', sting: 'hit',
      during: [SAYAT(4, 'brick', 'Sorry! Sorry. That one was mostly the wind.'), SAYAT(12, 'mandi', 'You are very hard to hate, you know that?'), SAYAT(19, 'brick', "Thank you. I'm trying a new stitch."),
        SAYAT(28, 'mandi', 'The red hat again? Do you guys only own one hat?'), SAYAT(38, 'brick', 'Please mind the scarf! Please mind the scarf!', { how: 'shout' })] },
    say('brick', 'Ow. Okay. Good.', { pre: 0.5 }),
    say('brick', "Mr. Vale's at the stadium lot. Jay's washing his limo.", { pre: 0.4 }),
    say('brick', "...I didn't tell you.", { wait: true, pre: 0.8 }),
    { type: 'dm', from: 'kiki', text: "girl I clipped the tear-up from your phone cam. 40K views. FORTY K. the comments want a name for the leopard", secs: 7 },
  ] };

// ── Mission 6: Wrong Way Jay ──
// (the tail had two lines in 3.2 minutes, ww6-03: Kiki's cousin is on the car phone the whole way now)
// (28 Nov, the dialogue pass: "what are you going to say to him?" gets "I don't know", not a punchline)
const KW = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 3, video: { office: 'greenroom' }, register: 'whisper',
  lines: [
    L('kiki', "Okay. My cousin's at the stadium. He says the limo's headed there. He says Jay's wearing yellow rubber gloves."),
    L('mandi', 'Gloves.', { how: 'deadpan' }),
    L('kiki', "Yellow gloves. Up to the elbow. Girl, if you get a picture, I'm begging you."),
    L('mandi', "Kiki, is your cousin in Diego's crew?"),
    L('kiki', "He's in every crew. He's a temp. He did a wedding Thursday."),
    L('mandi', 'What else does the temp know?'),
    L('kiki', "Two deckhands. Red hat, blue hat. Red's still sore about you."),
    L('kiki', 'Blue has a whistle.', { pre: 0.4 }),
    L('mandi', "We've met. He likes the whistle."),
    L('kiki', "And Diego's not in the limo. He's on the boat, setting up the race."),
    L('mandi', "So it's just Jay and a sponge."),
    L('kiki', 'Jay and a sponge and the gloves.'),
    L('kiki', "Hold on, hold on, the stream's asking if you two are getting back together."),
    L('mandi', 'Tell the stream no.'),
    L('kiki', "They don't believe you. Ninety percent don't believe you.", { pre: 0.6 }),
  ],
  extra: [
    [L('kiki', 'Can I say something? Last year. When he left.'), L('mandi', 'Kiki.'), L('kiki', 'You were sad for like a month.'), L('mandi', 'Two weeks.'), L('kiki', 'A month. You ate cereal for dinner.'), L('mandi', "It's a good dinner.")],
    [L('kiki', 'What are you gonna say to him?'), L('mandi', "I don't know.", { pre: 0.9, how: 'hushed' }), L('kiki', '...Girl.', { pre: 0.6, how: 'warm' })],
    [L('kiki', 'The limo has a little flag on the hood. Who has a flag? Is it a country?'), L('mandi', "It's a duck, Kiki. It's a duck flag.")],
    [L('kiki', 'Real question. Why do you still have his jacket?'), L('mandi', 'It was cold.'), L('kiki', 'It was June.'), L('mandi', 'It was cold in June.', { pre: 0.5 })],
    [L('kiki', "My cousin says Jay waxed the limo twice. Best it's ever looked."), L('mandi', 'He was always good at the wrong things.', { pre: 0.5 }),
      L('kiki', "That's the saddest compliment I ever heard.")],
    [L('kiki', 'Where are you taking him after?'), L('mandi', "His mother's."), L('kiki', 'His mother hates you.'), L('mandi', 'His mother adores me. She hates him.'), L('kiki', '...Fair.')],
    [L('kiki', 'Are you gonna cry when you see him?'), L('mandi', 'No.'), L('kiki', "Okay. I am. I'm gonna cry on stream.")],
    [L('kiki', "The stream wants to know if you'll forgive him."), L('mandi', "Tell the stream I'm working on it."), L('kiki', 'Girl.'), L('mandi', "Slowly. I'm working on it slowly.", { pre: 0.6 })],
  ],
  wrap: [L('kiki', "It's parking. Okay. Okay. Go get your man."), L('kiki', 'Your ex-man. Go get him, and then leave him.', { pre: 0.4 })],
  react: {
    tooClose: [L('kiki', 'Too close, girl! Limos have mirrors too!'), L('kiki', "Back off, you're in his rear-view.")],
    lost: [L('kiki', "My cousin says you're losing it. He's waving. He's not supposed to wave."), L('kiki', "Where'd it go? It's a white limo! How do you lose a white limo?")],
  } };

// THE REUNION (B6, the emotional centre): Jay at the white limo with a bucket and a sponge, talking to the car (prop hook:
// MogCity `limo` and `sponge`/`bucket`; until they exist the limo is the white sedan parked there and the sponge is in
// the lines). The deckhands she slipped past are asleep in the limo (Jay's line; they leave the lot before it). Over the
// shoulder pairs, a beat of silence, her reaction close, a hug she gives him for one breath, then the sponge.
// (28 Nov, the dialogue pass: he has apologised a hundred times, so she asks "Which one?"; the answer is the only
// sincere thing he says all night, and her "I know" is the hug)
const R1 = { type: 'cutscene', id: 'reunion', shots: [
  { props: [{ id: 'bucket', kind: 'bucket', at: { car: 'limo', part: 'side', side: 1, along: -1.2 } }, { id: 'suds', kind: 'suds', at: { car: 'limo', part: 'hood' } },
      { id: 'suds2', kind: 'suds', at: { car: 'limo', part: 'roof', along: 1.2 } }, { id: 'sponge', kind: 'sponge', at: { hold: 'jay', hand: 'right' } }],
    frame: 'two', on: 'jay', at: 'player', move: 'push', amount: 0.1, dur: 5.5, lines: [L('jay', '...and that, Mr. Limo, is why you never bet on a duck with feelings.', { how: 'sad' }), L('mandi', 'Jay.', { pre: 1.1 })] },
  { frame: 'react', on: 'jay', dur: 1.6 },
  { frame: 'ots', on: 'player', at: 'jay', dur: 5, lines: [L('jay', 'Mandi.', { how: 'hesitant' }), L('jay', "You came. You're... you came in the bikini.", { pre: 0.6 })] },
  { frame: 'close', on: 'player', dur: 3.5, ...S1(L('mandi', 'You texted me in the middle of my audition.', { pre: 0.4 })) },
  { frame: 'ots', on: 'jay', at: 'player', dur: 5, lines: [L('jay', "I didn't want to call. Calling felt like a lot."), L('mandi', 'Are you hurt?', { pre: 0.9, how: 'warm' })] },
  { frame: 'close', on: 'jay', dur: 5, lines: [L('jay', 'Just my knees. He made me do the hubcaps.'), L('jay', "I'm sorry, Mandi.", { pre: 1.0, how: 'sad' })] },
  { frame: 'push', on: 'player', dur: 3.2, ...S1(L('mandi', 'Which one?', { pre: 1.2, how: 'hushed' })) },
  { frame: 'close', on: 'jay', dur: 4, ...S1(L('jay', 'Not the bet sorry. The other one.', { pre: 0.7, how: 'hushed' })) },
  { props: [{ id: 'sponge', drop: true }], frame: 'two', on: 'player', at: 'jay', dur: 4.5, act: [{ who: 'player', hug: 'jay' }, { who: 'jay', hug: 'player' }], ...S1(L('mandi', 'I know.', { pre: 1.0, how: 'warm' })) },
] };
// (the hug ends with the scene; the next one stands them apart: Jay's act a plain face, which lets go of her)
const R2 = { type: 'cutscene', id: 'sponge', shots: [
  { frame: 'two', on: 'jay', at: 'player', dur: 5, act: [{ who: 'jay', pose: 'idle' }],
    lines: [L('mandi', "Okay. That's enough of that.", { pre: 0.5 }), L('jay', 'I had you at even money to come.', { how: 'tease' })] },
  { frame: 'close', on: 'player', dur: 2.5, ...S1(L('mandi', 'Even money?', { pre: 0.7, how: 'deadpan' })) },
  { props: [{ id: 'sponge', at: { hold: 'player', hand: 'right' } }], frame: 'ots', on: 'player', at: 'jay', dur: 2, ...S1(L('mandi', 'Hold this.')) },
  { props: [{ id: 'sponge', at: { hold: 'jay', hand: 'right' } }], frame: 'two', on: 'jay', at: 'player', dur: 4, lines: [L('jay', "...It's wet.", { pre: 0.5 }), L('mandi', "It's your sponge.")] },
  { frame: 'close', on: 'jay', dur: 4.5, lines: [L('jay', 'The deckhands are asleep in the limo. I gave them the good towels.'), L('mandi', 'Get in the car.', { pre: 0.4 })] },
] };

const M6 = { id: 'WW-6', title: 'Wrong Way Jay', vehicle: 'kastell', start: '@south-lot', time: 'midnight', weather: 'rain', card: 'slam', verbs: ['drive', 'tail', 'sneak', 'escape'],
  stakes: "Brick says Jay's washing the limo at the stadium lot. Brick didn't tell you.", passLine: 'Jay is in the car. The jacket is not his.',
  steps: [
    { type: 'transition', kicker: '9:48 PM', text: 'THE LAKEFRONT' },
    { type: 'tail', name: "Diego's white limo", car: 'sedan', stretch: 2.6, color: '#F4F2EC', route: ['@south-lot', '@stadium-lot'], ahead: 70, speed: 17, lostDist: 280,
      objective: "Tail Diego's limo to **the stadium lot**.", during: [KW, SAYAT(80, 'mandi', 'A white limo in November. He wants to be seen.')] },
    { type: 'car', name: 'limo', car: 'sedan', stretch: 2.6, color: '#F4F2EC', at: '@stadium-lot' },
    { type: 'npc', who: 'jay', at: '@stadium-lot' },
    { type: 'npc', who: 'deckhand-red', at: '@stadium-lot' },
    { type: 'npc', who: 'deckhand-blue', at: '@stadium-lot' },
    { type: 'stealth', mode: 'walk', to: '@stadium-lot', objective: 'Sneak past the deckhands to **Jay**.',
      units: [{ '@': 'stadium-lot', kind: 'scout', roam: 25, name: 'Deckhand Red' }, { '@': 'stadium-lot', kind: 'scout', radius: 25, side: 1, name: 'Deckhand Blue' }],
      onDetect: { pursuit: { count: 2, level: 2 } },
      during: [SAYAT(3, 'mandi', 'Slides on asphalt. Very quiet.', { how: 'hushed' }), SAYAT(12, 'jay', "Hey. Hey, Mr. Limo. You're doing great.", { how: 'hushed' }),
        SAYAT(18, 'mandi', "...He's talking to the car.", { how: 'hushed' })] },
    // (the two she slipped past go to sleep in the limo: off the lot before the reunion, so nobody stands idle in it)
    { type: 'npc', remove: 'deckhand-red', who: 'deckhand-red' },
    { type: 'npc', remove: 'deckhand-blue', who: 'deckhand-blue' },
    // (the reunion staged, the playtest's B6: Jay stood 1.1 m in front of her, not inside her, the limo and the bucket beside)
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 0.2, fwd: 1.1 } },
    R1,
    R2,
    { type: 'passenger', checkpoint: true, who: 'jay', board: true, seat: 'front', secs: 2 },
    { type: 'pursuit', kind: 'crew', name: "Diego's deckhands", level: 2, count: 2, behind: 55, goal: 'lose', loseDist: 220, loseTime: 20, objective: 'Lose **the deckhands**.', sting: 'screech', alert: 'The deckhands woke up.',
      during: [SAYAT(3, 'jay', 'They woke up. I knew the towels were too nice.', { how: 'scared' }), SAYAT(7, 'jay', '...Is that my jacket?'), SAYAT(9, 'mandi', 'No.'),
        SAYAT(12, 'jay', "That's my jacket. On the seat."), SAYAT(15, 'mandi', "It's mine now."),
        // (a6 was a stop-and-talk call after the chase: it is the car phone over the chase, the crew meeting Jay)
        { type: 'call', who: 'kiki', auto: true, inCar: true, at: 19, video: { office: 'greenroom' },
          lines: [
            L('kiki', 'Is that him? Hold on, hold on. Jay. Jay! You owe me a full set.'),
            L('jay', 'Hi, Kiki. Hi, comments.'),
            L('jay', "Mandi. I mean it. I'm really, really sorry.", { pre: 0.5 }),
            L('mandi', "I'm mad at you, Jay."),
            L('mandi', 'I can be mad and drive.', { pre: 0.4 }),
            L('kiki', "Bernie's in the comments. He says welcome back. He says he never liked you."),
            L('jay', 'He liked me. I bought him lunch.'),
            L('jay', "So, real quick. Can I bet on you? Tonight? I've got a really good feeling about you.", { pre: 0.6 }),
            L('mandi', 'No.', { overlap: true }),
            L('kiki', 'No.', { overlap: true }),
            L('jay', "...That's fair. That's a fair room.", { pre: 0.6 }),
          ],
          extra: [[L('kiki', 'Gloria is here. She brought a binder. A big one.'), L('jay', "Who's Gloria?"), L('mandi', 'The lady in the other bathroom.'), L('jay', 'Oh. The one who rounds.')]],
          wrap: [L('kiki', "You lost them! Come to the lot on Franklin, by the river. Gloria's here with the binder.")] }] },
    { type: 'wait', secs: 25, call: true },
    say('jay', 'Thanks for coming to get me.', { how: 'warm', pre: 0.8 }),
    say('mandi', "Don't make it weird, Jay.", { wait: true, pre: 0.8 }),
  ] };

// ── Mission 7: Double or Nothing ──
const PLAN = { type: 'vcall', id: 'plan', title: 'The Crew', time: 'night', live: true, people: [
  { who: 'kiki', office: 'van', label: 'Kiki', sub: 'the minivan · the stream rig' },
  { who: 'gloria', office: 'car', label: 'Gloria', sub: 'her car · the ledger', cam: 'low' },
  { who: 'jay', office: 'car', label: 'Jay', sub: 'the passenger seat', cam: 'low' },
  { who: 'bernie', office: 'car', sub: 'double-parked, emotionally', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: "the driver's seat", cam: 'low' }],
  lines: [
    V('gloria', "Jay's off the boat. So. The ledger."),
    V('gloria', "Here's what it proves.", { pre: 0.5 }),
    Ev('share', 'gloria', { slide: { title: 'TONIGHT · THE BIG DERBY', lines: ['Every bettor in the city on number seven', 'Seven built to sink', 'The house keeps it all'] } }),
    V('kiki', 'And I stream the race. Live. With the ledger up on screen.'),
    V('kiki', 'Forty thousand people already follow the leopard.', { pre: 0.3 }),
    V(P, "So everybody sees it's rigged. While it's rigged."),
    V('jay', 'Okay, but... what if seven wins?', { how: 'hesitant', pre: 0.5 }),
    V('gloria', "Seven can't win. Seven has a keel."),
    V('jay', "One seven can't. But we've got a whole bag of them. How many sevens, Gloria?"),
    V('gloria', '...Nine hundred and eighty.', { pre: 1.2 }),
    V('gloria', 'Every spare seven he owns.', { pre: 0.4 }),
    V(P, 'Jay.', { pre: 0.6 }),
    V(P, "That's the first good bet you've ever made.", { how: 'warm' }),
    V('jay', 'I have a system.'),
    V('bernie', "I'm in! What am I in?"),
    Ev('unshare', 'gloria'),
    V(P, "Kiki, you lead, in the minivan. I'm right behind you. Then the ducks go in upstream."),
    V('gloria', 'The race starts at eleven. I have never once seen it start late.'),
  ] };

// (the convoy had 3.8 minutes of silence, dn7-02: Kiki is on the car phone with the stream, Jay in the seat beside her)
const KV = { type: 'call', who: 'kiki', auto: true, inCar: true, at: 3, video: { office: 'van' },
  lines: [
    L('kiki', "The rig's on the roof. Nobody taps me, girl. That rig was a birthday present."),
    L('jay', 'Whose birthday?'),
    L('kiki', 'Mine, Jay. From me. I deserved it.'),
    L('mandi', 'How many are watching?'),
    L('kiki', "Twelve thousand. And climbing. They're voting on your name."),
    L('kiki', "Leopard's winning. Mandi's second.", { pre: 0.4 }),
    L('jay', 'Can I vote?'),
    L('mandi', 'No.'),
    L('kiki', "Gloria's in the comments. She just corrected somebody's math."),
    L('jay', "Mandi. While we're driving. About the jacket.", { pre: 0.8 }),
    L('mandi', 'Not now, Jay.'),
    L('jay', "Okay. Later. I'll put it on the calendar.", { how: 'hesitant' }),
    L('jay', "I'm still on your calendar, you know.", { pre: 0.6, how: 'hesitant' }),
  ],
  extra: [
    [L('kiki', 'Diego just commented on my stream. He said "Regards."'), L('mandi', 'Block him.'), L('kiki', 'I pinned him. Engagement is engagement.')],
    [L('jay', 'Did you know the river runs backwards?'), L('mandi', 'Everybody knows that, Jay.'), L('jay', "I didn't. I've been betting on ducks for a year.")],
    [L('kiki', "Okay, the comments want to know if Jay's cute."), L('mandi', "Tell them he's a liability."), L('jay', 'A cute liability.'), L('kiki', 'They said that too.')],
    [L('kiki', "My cousin's on the boat. Diego changed suits. Same suit. Whiter."), L('jay', "He's got four of them. Same one. I polished the buttons.")],
  ],
  wrap: [L('kiki', "Riverwalk! I'm setting up. Go dump the ducks upstream, by Michigan!")],
  react: {
    tooClose: [L('kiki', "Girl, you're in my mirror. You're in all my mirrors."), L('kiki', 'Back up, the rig is fragile, I love it.')],
    lost: [L('kiki', 'Where are you? Stay behind me, I am the parade!'), L('kiki', "You're gone! The comments think you left. Come back!")],
  } };

// (the ducks go in: Mandi tips the duffel over the rail at the Riverwalk upstream (prop hook: the duffel and the
// 980-duck flotilla, MogCity props `duck`/`flotilla`, drifting west on the river toward the finish); the shots look at
// the water, never at her: B1)
const PHONES = { type: 'cutscene', id: 'phones', shots: [
  { flotilla: [{ id: 'sevens', at: '@upstream-wall', count: 980, pour: 3 }],
    cam: { flotilla: 'sevens', along: -16, right: 10, up: 5 }, look: { flotilla: 'sevens', along: 6 }, move: 'track', amount: 4, fov: 48, dur: 4.5,
    lines: [L('jay', 'Look at them go.', { how: 'warm', pre: 0.8 }), L('mandi', 'Go, Quackson.', { pre: 1.0, how: 'hushed' })] },
  { cam: { flotilla: 'sevens', along: -4, right: 2.5, up: 0.55 }, look: { flotilla: 'sevens', along: 5, up: 0.1 }, move: 'push', amount: 0.2, fov: 40, dur: 5,
    lines: [L('kiki', 'Forty-one thousand watching. Hold on, hold on, the comments just found out about the keel.'), L('mandi', 'And Diego?'), L('kiki', 'Diego just found out about the comments.')] },
  { frame: 'close', on: 'player', dur: 3, ...S1(L('kiki', "Girl. Two deckhands, running your way. They're not here for the race.")) },
] };

const M7 = { id: 'DN-7', title: 'Double or Nothing', vehicle: 'kastell', start: '@crew', time: 'midnight', weather: 'rain', card: 'slam', verbs: ['drive', 'follow', 'fight'],
  stakes: "The big race. Gloria's ledger, Kiki's stream, and nine hundred and eighty sevens.", passLine: 'A thousand sevens won. The house lost.',
  steps: [
    { type: 'transition', kicker: '10:31 PM', text: 'THE BIG DERBY' },
    PLAN,
    { type: 'convoy', checkpoint: true, route: ['@crew', '@riverwalk'], speed: 12, car: 'minivan', color: '#C8A2E8', name: "Kiki's minivan", who: 'kiki', band: [8, 40], hp: 140,
      objective: "Stay behind **Kiki's minivan** to the Riverwalk.", during: [KV] },
    { type: 'timer', name: 'race', seconds: 90, label: 'RACE', fail: 'hard', why: 'The race started without the sevens. Seven sank, the house won.' },
    // (upstream on foot along the Riverwalk with the duffel, 230 m: every car route to it from the finish looped 2 km)
    { type: 'walk', to: '@upstream-wall', leaveCar: true, objective: 'Carry the ducks **upstream** along the Riverwalk before the race starts',
      during: [SAYAT(3, 'jay', "Upstream. Okay. Which way's upstream? Rivers don't have signs."), SAYAT(8, 'mandi', "This river runs backwards, Jay. Upstream's the lake."),
        SAYAT(14, 'jay', 'Who reversed a river?'), SAYAT(18, 'mandi', 'Chicago. Like a hundred years ago. Carry the bag.'), SAYAT(30, 'jay', "It's so heavy. Nine hundred and eighty is a lot of sevens."),
        { type: 'dm', at: 40, from: 'diego', text: 'I see your friend is streaming. How modern. Regards.', secs: 6 }] },
    { type: 'search', at: '@upstream-wall', label: 'tip the ducks in', prop: 'bag', secs: 2.5, objective: 'Tip **the ducks** into the river.' },
    { type: 'timer', name: 'race', stop: true },
    PHONES,
    { type: 'npc', who: 'deckhand-red', at: '@upstream-wall' },
    { type: 'npc', who: 'deckhand-blue', at: '@upstream-wall' },
    { type: 'fight', enemies: ['deckhand-red', 'deckhand-blue'], arena: '@upstream-wall', win: 'ko-all', rules: 'full', timer: 60, objective: 'Hold **the Riverwalk** till the sevens pass.', sting: 'hit',
      during: [SAYAT(3, 'jay', "I'll hold your jacket!"), SAYAT(5, 'mandi', 'You will not hold my jacket!', { how: 'shout' }), SAYAT(15, 'jay', 'Behind you! The red one! The other red one!'),
        SAYAT(26, 'mandi', 'Third time tonight, Red! Get a new job!', { how: 'angry' }), SAYAT(36, 'jay', "They're passing the finish! The sevens are passing the finish!", { how: 'shout' })] },
    say('kiki', 'Girl... they won. All the sevens won.', { wait: true, pre: 0.6 }),
    say('kiki', "People are jumping in the river after them. I can't. I can't.", { how: 'tease' }),
    say('jay', 'Mandi. Your duck won.', { how: 'warm', pre: 0.6 }),
    say('jay', '...Our duck. Your duck.', { how: 'warm', pre: 0.5 }),
  ] };

// ── Mission 8: Bridge Up ──
// (d3 was a stop on the phone before the chase: Diego taunts on the car phone from the limo while she chases it)
const D3 = { type: 'call', who: 'diego', auto: true, inCar: true, at: 2, video: { office: 'car' }, register: 'fast',
  lines: [
    L('diego', "Brava. Truly. A thousand sevens. I couldn't have staged it better myself."),
    L('mandi', "You're running."),
    L('diego', "Relocating. With the night's take, which is still, technically, mine."),
    L('diego', 'The bridges go up at eleven. For the boats.', { pre: 0.5 }),
    L('jay', "He's got a tiny flag on the hood. That's how you know he's evil."),
    L('diego', "It's a duck, Jay. It's a heraldic duck.", { how: 'deadpan' }),
    L('mandi', 'Why me, Diego?', { pre: 0.9 }),
    L('mandi', 'Out of every face in this city. Why me?', { pre: 0.4 }),
    L('diego', 'Because you shivered.', { pre: 1.2 }),
    L('diego', 'Nobody shivers. You were the only true thing on that call.', { pre: 0.5, how: 'warm' }),
    L('mandi', "...That's the nicest thing a kidnapper's ever said to me.", { pre: 0.9 }),
    L('diego', "By the time that bridge comes down, I'm a rumour. Regards, leopard."),
  ],
  react: {
    tooClose: [L('diego', 'So close, leopard. Mind the paint.'), L('diego', 'I can see your face in my mirror. Still a natural.')],
    lost: [L('diego', 'Gone already? I am disappointed.'), L('diego', 'Over here, leopard. I am the white one.')],
  } };

// (the jump is played, not cut to: the bridge step rises as the Kastell comes down Michigan Ave behind the limo (near),
// the bells and Jay's lines over it, and the hero shot is the engine's (jump): slow motion as she leaves the north leaf,
// the lens flying alongside her on the river's side, the Kastell lit against the Loop's towers, handed back as she lands)
const JUMP = { type: 'bridge', id: 'bridge-up', checkpoint: true, at: '@bridge', to: 12, dur: 3, near: 170,
  jump: { scale: 0.3, side: 'right', ahead: -7, out: 14, up: 0.5, lead: 6, fov: 44, key: 80, hold: 0.7 },
  do: [
    SAYAT(0.2, 'jay', 'The bells. Those are the bridge bells.'),
    SAYAT(2.6, 'jay', 'Mandi. Mandi! The bridge is going up! The bridge is going up!', { how: 'scared' }),
    SAYAT(5.6, 'mandi', 'I know.', { how: 'deadpan' }),
  ] };

// THE BOSS FIGHT (B5): two phases and a finisher. Diego gets out of the limo (prop hooks: the limo, Diego's white suit
// jacket and cane, the cast agent's wardrobe), sets his two deckhands on her; then he takes her on himself; the finisher
// is shot on the river: he goes over the rail into the water full of sevens (prop hook: the splash, the flotilla).
const BOSS1 = { type: 'cutscene', id: 'boss-in', shots: [
  { frame: 'two', on: 'diego', at: 'player', dur: 4, ...S1(L('diego', 'You jumped a bridge. In slides.', { how: 'smug', pre: 0.6 })) },
  { frame: 'ots', on: 'player', at: 'diego', dur: 4, lines: [L('mandi', "Forty thousand, Diego. Jay's debt."), L('diego', 'Paid in what, exactly?')] },
  { frame: 'close', on: 'player', dur: 3, ...S1(L('mandi', 'Ducks.', { how: 'deadpan', pre: 0.7 })) },
  { frame: 'two', on: 'diego', at: 'player', dur: 5, lines: [L('diego', 'Gentlemen.', { pre: 0.6 }), L('jay', 'Oh, no. Not Red again.', { overlap: true, how: 'scared' })] },
] };

const BOSS2 = { type: 'cutscene', id: 'boss-two', shots: [
  { frame: 'close', on: 'diego', dur: 5, ...S1(L('diego', "I've never thrown a punch in my life. I'd like you to know I'm about to.", { how: 'deadpan', pre: 0.5 })) },
  { frame: 'ots', on: 'diego', at: 'player', dur: 4, lines: [L('mandi', "Want to take the jacket off first? It's white."), L('diego', "It's always white.", { pre: 0.6 })] },
] };

const FINISH = { type: 'cutscene', id: 'over-the-rail', shots: [
  { frame: 'low', on: 'player', dur: 3.5, lines: [L('diego', 'My loafers! These are Italian!', { how: 'scared' }), L('mandi', 'Then they can swim.', { pre: 0.4 })] },
  { frame: 'react', on: 'jay', dur: 3.5, ...S1(L('jay', 'He fell in! He fell in the river with all the sevens!', { how: 'shout' })) },
  { frame: 'two', on: 'jay', at: 'player', dur: 6, lines: [L('jay', 'Is he okay?', { pre: 0.5 }), L('mandi', "He's floating.", { pre: 0.6 }), L('jay', 'Everything in there floats.'), L('mandi', 'Except number seven.', { how: 'deadpan', pre: 0.6 })] },
] };

// (the news, at the bridge after the fight: a short video call, every tile live, nobody waiting to join; then the time
// skip to dawn and the last scene in person: B7)
const FINAL = { type: 'vcall', id: 'final', title: "Velvet Lake Casting · Swim '27 · Look 14", time: 'night', people: [
  { who: 'simone', office: 'startup', label: 'Simone Vance', sub: 'Velvet Lake Casting' },
  { who: 'bernie', office: 'car', sub: 'parked. Legally.', cam: 'low' },
  { who: 'kiki', office: 'van', label: 'Kiki', sub: "the minivan · 41K live" },
  { who: 'gloria', office: 'car', label: 'Gloria', sub: 'a train out of town · the ledger', cam: 'low' },
  { who: P, office: 'car', label: 'Mandi', sub: 'the bridge · Michigan Ave', cam: 'low' }],
  lines: [
    V('simone', "The new client watched Kiki's stream. All of it."),
    V('simone', "You're the face. In the leopard.", { pre: 0.5 }),
    V(P, '...I got it?', { pre: 0.9, how: 'hushed' }),
    V('simone', 'You got it.', { pre: 0.5 }),
    V('simone', 'Try to forget your keys more often.', { how: 'warm' }),
    V('bernie', "Can you hear me? I can hear me! Sweetheart, you're the face!", { how: 'shout' }),
    V('bernie', "I'm crying. My signal works and I'm crying."),
    V('kiki', 'GIRL!', { how: 'shout' }),
    Ev('share', 'kiki', { slide: { title: 'KIKI · LIVE · 41,212', lines: ['leopard leopard leopard', 'DID SHE JUMP A BRIDGE', 'someone check on the sevens'] } }),
    V('gloria', 'The ledger is with the river police. I rounded nothing.'),
    Ev('unshare', 'kiki'),
    V(P, 'Thank you. All of you.', { pre: 0.9, how: 'warm' }),
    V(P, 'I mean it.', { pre: 0.5, how: 'warm' }),
    V('kiki', "She means it. Chat, she means it. Screenshot it."),
  ] };

// (the epilogue, in person, at first light, on the pier: she stands facing the lake and the sunrise, the skyline across
// the harbor behind her in every shot of her face; Jay faces her, the lake behind him. Jay asks for the jacket; she
// says no. The last line is said to his face, never over a call (B7). Her close-ups have the skyline behind her (Jay
// stands west of her); prop hook: the jacket over her arm, a coffee cup in his hand)
const DAWN = { type: 'cutscene', id: 'dawn', shots: [
  { flotilla: [{ id: 'dawn-ducks', at: '@dawn', count: 600 }], props: [{ id: 'jacket', kind: 'jacket', at: { hold: 'player', hand: 'left' } }],
    frame: 'two', on: 'player', at: 'jay', move: 'drift', amount: 1.5, dur: 4.5, lines: [L('jay', "Look at it. Whole city, and it's finally quiet."), L('mandi', 'First time all night.', { pre: 0.7 })] },
  { frame: 'close', on: 'jay', dur: 5, lines: [L('jay', 'I got you a coffee. From the cart.'), L('mandi', 'Is it hot?'), L('jay', '...Mostly.', { pre: 0.5 }), L('mandi', 'Thank you, Jay.', { how: 'warm', pre: 0.5 })] },
  { frame: 'close', on: 'jay', dur: 5, lines: [L('jay', 'So...', { how: 'hesitant', pre: 0.8 }), L('jay', 'Are we back?', { pre: 0.9, how: 'hesitant' })] },
  { cam: { rel: 'player', right: 0.25, up: 0.05, fwd: 1.3 }, to: { rel: 'player', right: 0.18, up: 0.05, fwd: 1.0 }, look: { rel: 'player' }, fov: 34, dur: 6, ...S1(L('mandi', "I said I'd get you back. I never said I'd take you back.", { pre: 1.4, how: 'warm' })) },
  { frame: 'react', on: 'jay', dur: 1.6 },
  { frame: 'close', on: 'jay', dur: 4.5, lines: [L('jay', "That's fair.", { how: 'sad', pre: 0.4 }), L('jay', 'Can I at least have the jacket?', { pre: 0.9 })] },
  { cam: { rel: 'player', right: -0.3, up: 0.05, fwd: 1.4 }, look: { rel: 'player' }, fov: 36, dur: 4, ...S1(L('mandi', 'No.', { pre: 0.9, how: 'tease' })) },
  { frame: 'two', on: 'player', at: 'jay', dur: 4 },
] };

const M8 = { id: 'BU-8', title: 'Bridge Up', vehicle: 'kastell', start: '@ohio', time: 'midnight', weather: 'drizzle', card: 'slam', verbs: ['drive', 'tail', 'fight'],
  stakes: 'Diego is leaving with the cash. The bridges go up at eleven.', passLine: "I said I'd get you back. I never said I'd take you back.",
  steps: [
    { type: 'transition', kicker: '10:58 PM', text: 'THE RIVER BRIDGES' },
    // (the bridge first, so a retry from its checkpoint arms it again: it waits for her near it, then rises)
    JUMP,
    { type: 'tail', name: "Diego's white limo", car: 'sedan', stretch: 2.6, color: '#F4F2EC', route: ['@ohio', '@north-ave', '@bridge'], ahead: 60, speed: 20, ring: 10, spotTime: 10, lostDist: 220,
      objective: 'Catch **the limo** before the bridge.', during: [D3, SAYAT(44, 'mandi', 'Hold on to something.'), SAYAT(47, 'jay', "I'm holding the sponge!", { how: 'shout' })] },
    // (the limo pulled up just past the bridge, on Michigan Ave: she lands, pulls up on it, and Diego gets out)
    { type: 'drive', to: '@bridge', radius: 24, objective: 'Pull up on **the limo**.' },
    { type: 'car', name: 'limo8', car: 'sedan', stretch: 2.6, color: '#F4F2EC', at: '@bridge' },
    { type: 'npc', who: 'diego', at: '@bridge' },
    { type: 'npc', who: 'deckhand-red', at: '@bridge' },
    { type: 'npc', who: 'deckhand-blue', at: '@bridge' },
    // (Jay gets out to watch: the finisher's two-shot and his lines are on him, on the street)
    { type: 'npc', who: 'jay', at: '@bridge' },
    BOSS1,
    { type: 'fight', checkpoint: true, enemies: ['deckhand-red', 'deckhand-blue'], arena: '@bridge', win: 'ko-all', rules: 'full', timer: 60, objective: 'Put **the deckhands** down.', sting: 'hit',
      during: [SAYAT(3, 'diego', 'Do be quick, gentlemen. The bridge is closing.'), SAYAT(12, 'jay', 'Get him, Mandi! Not Diego yet. The other one!'),
        SAYAT(22, 'diego', "Twelve years I've paid these men. Twelve.", { how: 'deadpan' })] },
    BOSS2,
    { type: 'fight', checkpoint: true, enemies: ['diego'], arena: '@bridge', win: 'ko-all', rules: 'full', timer: 75, hp: 220, objective: 'Settle up with **Diego**.', sting: 'hit', shake: 0.4,
      during: [SAYAT(3, 'diego', 'Was that one? Did I throw one?'), SAYAT(9, 'mandi', 'That was a wave, Diego.'), SAYAT(16, 'diego', 'Forty to one, leopard. I set every price in this city.'),
        SAYAT(24, 'mandi', 'You put a price on my face!', { how: 'angry' }), SAYAT(31, 'diego', 'And I was right. Look at you.'), SAYAT(40, 'jay', "Mandi, he's by the rail! The rail!")] },
    FINISH,
    { type: 'npc', remove: 'diego', who: 'diego' },
    FINAL,
    { type: 'transition', id: 'morning', kicker: '6:52 AM', text: 'THE PIER', sub: 'The morning after.', time: 'dawn', secs: 4 },
    { type: 'place', at: { '@': 'dawn', mode: 'walk' }, time: 'dawn' },
    // (Jay stood east of her along the pier (dawn-jay): over his shoulder she has the skyline across the harbor behind her)
    { type: 'npc', who: 'jay', at: { rel: 'player', right: 0.6, fwd: -2.6 } },
    DAWN,
    { type: 'actEnd', title: "MANDI'S REVENGE", story: ["She walks off the pier at first light, in the leopard and the slides, with Jay's jacket over her arm."],
      stats: [{ label: 'Ducks', value: '980 sevens, all winners' }, { label: 'Jay', value: 'returned, not taken back' }, { label: 'The jacket', value: 'hers' }] },
  ] };

// (the medals: gold, silver and bronze by the time from the mission's start and its damage. 28 Nov, from the story
// pass's test drive (autopilot at a player's pace, its fights assisted): gold its time plus a minute for a player's
// fights, silver plus two and a half, bronze plus five)
const MEDALS = { 'OF-1': [360, 450, 600], 'KC-2': [300, 390, 540], 'LL-3': [270, 360, 510], 'MP-4': [300, 390, 540],
  'PP-5': [270, 360, 510], 'WW-6': [390, 480, 630], 'DN-7': [270, 360, 510], 'BU-8': [300, 390, 540] };
for (const m of [M1, M2, M3, M4, M5, M6, M7, M8]) { const [g, s, b] = MEDALS[m.id]; m.medals = { gold: { secs: g, damage: 10 }, silver: { secs: s, damage: 30 }, bronze: { secs: b } }; }

const pack = {
  storykit: 2, id: 'mandis-revenge', title: "Mandi's Revenge", kicker: 'CHICAGO, IL', tagline: "I said I'd get you back. I never said I'd take you back.",
  credits: { lines: [
    'Every person in this story is invented. Mandi and Jay are original models made for this game; the rest of the cast is built from CC0 MakeHuman parts.',
    "The Kastell: Mog City's own black off-roader, with no maker's badges; a look-alike with no connection to any car maker.",
  ],
  cast: [
    { name: 'Mandi Reyes', role: 'model, Look 14' }, { name: 'Jay', role: 'her ex' }, { name: 'Diego Vale', role: 'the Duck Derby' },
    { name: 'Kiki Moss', role: 'nail tech and livestreamer' }, { name: 'Bernie Szabo', role: 'her agent' }, { name: 'Gloria Steele', role: "Diego's accountant" },
    { name: 'Brick', role: "Diego's enforcer" }, { name: 'Simone Vance', role: 'casting director' },
    { name: 'Deckhand Red', role: 'deckhand' }, { name: 'Deckhand Blue', role: 'deckhand' }],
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
  hero: 'mandi', ride: 'kastell', opening,
  hud: { calm: true },
  // (Mog City mandi-props: a slow push on every street shot without a move of its own, the lens kept off walls)
  cine: { drift: 'push', room: true },
  // (the hero's car: Mog City's Kastell (stock gwagon), the black luxury off-roader, paint only, no badges)
  places, cast, vehicles: [{ stock: 'gwagon', id: 'kastell', label: 'Kastell', paint: '#060708' }],
  acts: [
    { id: 'act-1', name: 'The Call', missions: [M1, M2] },
    { id: 'act-2', name: 'The Ducks', missions: [M3, M4] },
    { id: 'act-3', name: 'The Offer', missions: [M5, M6] },
    { id: 'act-4', name: 'Revenge', missions: [M7, M8] },
  ],
};
writeFileSync(OUT, JSON.stringify(pack, null, 1) + '\n');
console.log('wrote', OUT, JSON.stringify(pack).length, 'bytes');
