// Hotel Week: writes storykit/packs/hotel-week.json (Story Kit v2, a showcase on Mog City's San Francisco, sf-mogcity-1)
// from the screenplay (script/: every spoken line, written once) and the campaign (campaign.mjs: the clock, the light,
// objectives and state). Fourteen missions and seven nights in three acts; the nights are missions of their own (N1..N7)
// so each has its countdown, its ritual and its checkpoint. Every person and business in it is invented; every brand is a
// real name the owner licensed in writing (the pack's `licensed`; HotelWeek/SUBSTITUTIONS.md). Run from the GameMog checkout:
//   node storykit/showcase/hotel-week/sheets.mjs     # writes sheets/
//   node storykit/showcase/hotel-week/gen.mjs        # writes the pack
//   node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --gate
// Jake's body is a private premium asset (made with his real-life counterpart's consent), never in this repo.
import { readFileSync, writeFileSync } from 'node:fs';
import { byId, spoken, words, LICENSED } from './script/index.mjs';
import { UNITS, LIGHTS, FAVORS, WEEK } from './campaign.mjs';
import { VOICES } from './sheets.mjs';

const HERE = 'storykit/showcase/hotel-week', OUT = 'storykit/packs/hotel-week.json';
const sheet = (id) => JSON.parse(readFileSync(`${HERE}/sheets/${id}.json`, 'utf8'));
const P = 'player', HERO = 'jake';

// ── cast ──
const SPEECH = {
  jake: { rhythm: 'quick and dry, jokes when nervous', habit: '"Okay." before he disagrees', jokes: 'dry understatement, games', never: 'threatens anyone', motifs: ['thirteen years', 'the countdown', 'on mute', 'the avocados'] },
  dana: { rhythm: 'quick, exact, lists', habit: 'teases him to tell him the truth', jokes: 'deadpan about his hobbies', never: 'begs', motifs: ['vegetables', 'timestamps', 'the fridge', '"five more minutes"'] },
  doug: { rhythm: 'unhurried; first names; questions he knows the answers to', habit: '"Hotel Guy"', jokes: 'jokes that are tests', never: 'raises his voice before the last ride', motifs: ['the neighborhood', 'arrangements', 'how this looks', 'iced coffee'] },
  victor: { rhythm: 'few words, long pauses', habit: 'answers the question under the question', jokes: 'bone dry', never: 'explains twice', motifs: ['the book', 'avocados', 'I wrote it down'] },
  mercer: { rhythm: 'fast, sweating, always explaining', habit: 'says your name twice', jokes: 'none', never: 'finishes calm', motifs: ['two kids', 'a conversation', 'the book'] },
  'masked-man': { rhythm: 'fast, muffled', habit: 'explains too much for a robber', jokes: 'none', never: 'says his name', motifs: ['the paper', 'Price'] },
  kessler: { rhythm: 'clipped orders', habit: 'none', jokes: 'none', never: 'explains', motifs: ['down'] },
  boyd: { rhythm: 'few flat words', habit: 'none', jokes: 'none', never: 'hurries', motifs: ['the job'] },
  price: { rhythm: 'smooth, trailing', habit: 'never finishes a threat', jokes: 'self-deprecating, rehearsed', never: 'says the last word of a threat', motifs: ['trust is infrastructure', 'the bridge lights', 'a safer city'] },
  park: { rhythm: 'precise, level', habit: 'lists what she has', jokes: 'dry', never: 'promises what she cannot deliver', motifs: ['a time on it', 'the numbers', 'the fifth line'] },
  ruiz: { rhythm: 'quiet, short', habit: '"sir"', jokes: 'none', never: 'raises his voice, until he does', motifs: ['the uniform', 'his mother', 'he drew'] },
  priya: { rhythm: 'brisk', habit: 'talks on mute', jokes: 'none', never: 'admits the number moved', motifs: ['the number'] },
  marcus: { rhythm: 'easy', habit: 'his kid', jokes: 'teasing', never: 'gets angry', motifs: ['the post', 'the roadmap'] },
  hoang: { rhythm: 'short and warm', habit: 'both hands round yours', jokes: 'mild', never: 'charges Doug, until he does', motifs: ['the bill', 'the coffee'] },
  teo: { rhythm: 'none', habit: 'none', jokes: 'none', never: 'speaks', motifs: ['the jacket'] },
  auntie: { rhythm: 'flat, final', habit: 'prices everything', jokes: 'the arithmetic of it', never: 'hurries a decision', motifs: ['the envelope', 'nobody'] },
  sal: { rhythm: 'one word', habit: 'asks the obvious', jokes: 'accidental', never: 'says two sentences', motifs: ['who?'] },
  junie: { rhythm: 'fast, delighted', habit: 'holds the phone up', jokes: 'the post', never: 'lets it go', motifs: ['the lock screen', 'launch day'] },
  rosa: { rhythm: 'plain and quick', habit: 'wipes her hands', jokes: 'about the television', never: 'gossips about Victor', motifs: ['the gray van', 'the permit'] },
  advocate: { rhythm: 'clear', habit: 'the question under the proposal', jokes: 'none', never: 'shouts', motifs: ['who checks the company'] },
  jensen: { rhythm: 'quick and warm, a showman', habit: 'answers the question you did not ask', jokes: 'generous ones, with a hook in them', never: 'asks for anything back out loud', motifs: ['the company', 'the car', 'passengers'] },
  ocampo: { rhythm: 'wry and slow', habit: '"How long now?"', jokes: 'his grandson', never: 'asks the wrong question', motifs: ['Mr. Fourteen-twelve', 'the crossword'] },
  chair: { rhythm: 'official', habit: 'two minutes each', jokes: 'none', never: 'takes a side', motifs: ['the clock'] },
  anchor: { rhythm: 'bright, even', habit: 'turns everything into a headline', jokes: 'none', never: 'pauses', motifs: ['Hotel Guy'] },
  // (Goonstown Phase C)
  mandi: { rhythm: 'low, unbothered, Chicago-blunt: few words, all final', habit: 'calls Jake "Hotel"; "Cute."', jokes: 'funnier, never louder, when she is scared', never: 'says please', motifs: ['the coat', 'tyres', 'the car', 'her abuelo'] },
  // (Goonstown C3: Jay's crew, the women in white; voices stubbed until the owner casts them (ElevenLabs))
  w1: { rhythm: 'few words, flat and level, a driver calling a road', habit: 'reads every sign out loud', jokes: 'bone dry', never: 'hurries, or follows anyone', motifs: ['arrows', 'the line', 'white car'] },
  w2: { rhythm: 'quick, a grin in it', habit: 'calls the men by their first names, slowly', jokes: 'at the men', never: 'lets a "champ" go', motifs: ['back home', 'round two', 'the coat'] },
  w3: { rhythm: 'precise, unhurried, a nurse at three a.m.', habit: 'counts what she stitched', jokes: 'clinical', never: 'raises her voice', motifs: ['the book', 'stitches', 'the coins'] },
  duke: { rhythm: 'a big friendly bass, laughing mid-line', habit: 'calls everyone "champ"', jokes: 'delighted to be hit', never: 'stops smiling', motifs: ['sunflower seeds', 'round two', 'Goonstown'] },
  lucy: { rhythm: 'precise and fast, a boardroom cadence', habit: '"Two things."; calls Jenna "babe"', jokes: 'answers feelings with numbers', never: 'raises her voice: she gets more polite', motifs: ['two things', 'the pilot', 'trust me', 'the El tracks'] },
  che: { rhythm: 'soft and slow, paternal', habit: 'never hurries anyone', jokes: 'none', never: 'raises his voice', motifs: ['upstairs', 'breathe out slower'] },
  driftline: { rhythm: 'calm, synthetic', habit: 'announces what it is doing', jokes: 'none, which is the joke', never: 'breaks the law', motifs: ['red lights', 'I will wait'] },
};
const COLOR = { jake: '#3E7CB1', dana: '#D98E04', doug: '#B23A48', victor: '#6B8F3C', mercer: '#8C6A5D', kessler: '#4A4E54', boyd: '#556B4F', price: '#1E2A44',
  park: '#7A7F8C', ruiz: '#2F4A7A', priya: '#2F4858', marcus: '#7D8B99', hoang: '#C8A97E', teo: '#C23B22', auntie: '#3D4A57', sal: '#5B5F63', junie: '#4C6A92',
  rosa: '#7E9C6B', mandi: '#F2EFE8', duke: '#2E2A26', w1: '#F4F4F2', w2: '#EDEBE6', w3: '#E6E4E0', lucy: '#E9E4D8', che: '#2B2F3A', 'che-voice': '#2B2F3A', sedan: '#DDE6F0', dispatch: '#9AA4B0', advocate: '#5A3A4A', ocampo: '#3A2A2E', jensen: '#6A2FB0', 'masked-man': '#222222', chair: '#8A8A8A', anchor: '#E0B0FF', driftline: '#E8F1F5' };
const ANCHOR = { jake: 'office-worker', dana: 'young-mother', doug: 'cop', victor: 'grandfather', mercer: 'cop', kessler: 'cop', boyd: 'cop', price: 'old-boss',
  park: 'office-worker', ruiz: 'cop', priya: 'office-worker', marcus: 'office-worker', hoang: 'chef', teo: 'teen', auntie: 'mechanic', sal: 'mechanic', junie: 'teen',
  rosa: 'street-vendor', advocate: 'office-worker', ocampo: 'doorman', jensen: 'old-boss', mandi: 'young-hero', duke: 'cop', lucy: 'office-worker', w1: 'young-hero', w2: 'young-hero', w3: 'office-worker' };
const HEARD = { 'masked-man': ['Masked man', 'one of the robbers, behind a mask'], chair: ['The Chair', 'chairs the hearing'], anchor: ['News anchor', 'the evening news'],
  driftline: [words('{WAYMO}'), "the robotaxi's voice"],
  // (Goonstown C2: the calm voice behind Lucy's call, unnamed until the man upstairs is revealed (T3))
  'che-voice': ['A calm voice', 'on a speakerphone; in the room behind Lucy'],
  // (Goonstown C4, Story v2: the police dispatcher, a flat calm radio alto, heard on Doug's dash and Jenna's scanner app)
  dispatch: ['Dispatch', 'the police radio'],
  // (Goonstown C3: Lucy's car's own voice, distinct from the robotaxi's)
  sedan: ['The car', "Lucy's company car's own voice"] };
// (the calm voice is Che's own voice in HotelWeek's renders (its reference is che's); its fallback block here is its own,
// as the gate wants every cast voice distinct)
const VOICE_OF = (id) => VOICES[id] || (id === 'che-voice' ? { id: 'che-voice-v1', blend: { am_echo: 0.6, am_fenrir: 0.4 }, speed: 0.88, pitch: -1.4, description: 'a calm man of sixty on a speakerphone, soft and slow, very low' }
  : id === 'dispatch' ? { id: 'dispatch-v1', blend: { af_nicole: 0.6, af_sarah: 0.4 }, speed: 1.0, pitch: -0.6, description: 'a police dispatcher on the radio, a flat calm alto, never hurried' } : undefined);
const cast = [
  ...Object.keys(ANCHOR).map((id) => ({ id, color: COLOR[id], anchor: ANCHOR[id], sheet: sheet(id), voice: VOICES[id], speech: SPEECH[id] })),
  // (Goonstown C3: Police Chief Augustin Che on Mog City's Mr. Big (the owner's plan: "Mog City's Mr. Big body (an original
  // character)"), renamed; his voice HotelWeek's own (che-v1). Seen in public as the reformer; heard on the terrace and
  // behind Lucy's call as 'A calm voice' (che-voice, his voice, no name) until Act III says who he is)
  { id: 'che', model: 'mogcity/mrbig', name: 'Chief Che', role: 'the Chief of Police', color: COLOR.che, voice: VOICES.che, speech: SPEECH.che },
  ...Object.entries(HEARD).map(([id, [name, role]]) => ({ id, color: COLOR[id], voiceOnly: true, name, role, voice: VOICE_OF(id), speech: SPEECH[id] || SPEECH.che })),
];
const VOICE_ONLY = new Set(Object.keys(HEARD));

// ── places: the city's own keys (cities.ts PLACES.sf, Hotel Week's with them: HOTEL_WEEK_SF) and two aliases of them ──
const places = {
  // (the story's places that Mog City's place library has no key of its own for: each an existing San Francisco key)
  station: { '@': 'goldengate_ave', name: 'the district station lot, Golden Gate Ave' },
  'hyde-st': { '@': 'goldengate_ave', name: 'Hyde St at Golden Gate Ave' },
  'polk-block': { '@': 'larkin_eddy', name: 'round the block from Larkin & Eddy' },
  'market-st': { '@': 'market', name: 'Market St' },
  'water-edge': { '@': 'pier48', name: "the water's edge, the end of the pier" },
  'corner-grocery': { '@': 'valencia_15', name: 'the grocery on Valencia St' },
  // (the seawall's path out of the lot, walked to in the fog: a sub-place of the lot)
  'bridge-path': { '@': 'bridge-lot', name: 'the path along the seawall', offset: { right: 0, fwd: 55 } },
  // (Park's borrowed office: the floor above the clinic)
  'park-office': { '@': 'post-clinic', name: "Park's borrowed office, above the clinic" },
  // (the cold-storage building's side door, the one with no handle on the outside: round the building from the dock)
  'cold-side-door': { '@': 'cold-storage-dock', name: 'the side door with no handle on the outside', offset: { right: 14, fwd: 6 } },
  // (Night Five: where the night bus put him down, along Geary from the hotel's door; he walks the rest: the owner, 30 Nov,
  // no view of Jake riding anywhere)
  // (Goonstown C3: the Goon Squad's tow yard under the freeway, Duke's lot: "Goonstown")
  'goon-yard': { '@': 'under280', name: 'the tow yard under the freeway' },
  // (Goonstown C3: the red light on Van Ness where the robotaxi stops and Mandi's car comes through Mercer's)
  // (Goonstown C3: where Jake leaves Mercer's car, out of the Presidio's fog)
  'dump-spot': { '@': 'broadway', name: 'a dark block of Broadway by the Presidio wall' },
  ditch: { '@': 'vn_broadway', name: 'the red light at Van Ness and Broadway' },
  'night-stop': { '@': 'halcyon', name: 'the night bus stop on Geary St', offset: { right: 40, fwd: 6 } },
};

// ── vehicles: Doug's unmarked sedan, Ruiz's patrol car, Jake's own car (Mission 14 and free roam) ──
const BASE = JSON.parse(readFileSync('storykit/vehicles/sheets/black-sedan.json', 'utf8'));
const car = (o) => ({ ...BASE, ...o, story: { ...BASE.story, ...o.story } });
// (Oaktown's Blackout, its sheet's look and feel: gamemog.com/g/oaktown's world, the car's sheet word for word but its story)
const BLACKOUT = { noun: 'coupe', family: 'car4', class: 'muscle', era: 1970, condition: 'daily', proportions: { length: 0.2, rideHeight: -0.2, wheelSize: 0.2, bonnet: 0.5 },
  body: { rear: 'fastback', doors: 2, roof: 'fixed', crease: 'muscle-hips', hood: 'scoop', aero: 'ducktail', trim: 'black' },
  face: { lamps: 'round-pair', grille: 'horizontal-bars', bumper: 'chrome-blade', fog: false }, tail: { lamps: 'bars', exhaust: 'twin', plate: 'bumper' },
  paint: { base: '#141414', finish: 'matte', stripes: 'none', livery: null }, wheels: { style: 'five-spoke', finish: 'black', tyre: 'low-profile' },
  interior: { seat: '#3A2A1E', material: 'leather', dash: 'analog', wheel: 'three-spoke' }, props: [], sound: { engine: 'v8-cammed', character: 0.8, gears: 4 },
  handling: { pace: 0.3, pull: 0.5, grip: -0.2, weight: 0.3, turnIn: -0.1, brakes: -0.2, character: 'tail-happy' }, abilities: ['boost'] };
const vehicles = [
  car({ id: 'doug-car', label: "Doug's police car", noun: 'sedan', class: 'sedan', condition: 'tired', paint: { base: '#3A3F46', finish: 'matte' },
    body: { ...BASE.body, roof: 'fixed', trim: 'black' }, wheels: { style: 'steel-hubcap', finish: 'black', tyre: 'road' }, interior: { ...BASE.interior, seat: '#2B2B2B', material: 'cloth' },
    story: { owner: 'doug', nickname: 'the cruiser', oneLine: 'A marked police Interceptor with a radio under the dash and two iced coffees in the cup holders.' }, plate: '7DGX 412' }),
  car({ id: 'ruiz-car', label: 'Patrol car', noun: 'sedan', class: 'cruiser', condition: 'daily', paint: { base: '#F2F2F0', finish: 'gloss' },
    body: { ...BASE.body, roof: 'fixed', trim: 'black' }, wheels: { style: 'steel-hubcap', finish: 'black', tyre: 'road' }, interior: { ...BASE.interior, seat: '#1F1F1F', material: 'cloth' },
    story: { owner: 'ruiz', nickname: 'the patrol car', oneLine: 'A white patrol sedan, no crest, the light bar dark until it is needed.' }, plate: '9PTL 220' }),
  // (the owner, 30 Nov: Det. Doug drives two cars, both played: the marked Interceptor from Mission 02 to 09, then from
  // Mission 10 his own, a look-alike of the Training Day car; the switch after M09 'A Wanted Man' (the news shows Jake at
  // the wheel of a police vehicle: the department car is too hot). Structure only, no new words. The engine draws it on a
  // stand-in model, hotel/doug-coupe, until the owner buys one)
  // (Goonstown, the owner 2 Dec: "Jake's car is the Oaktown coupe in matte black, replacing the current Monte Carlo". The
  // Monte Carlo look-alike (hotel/doug-coupe) is gone everywhere it was: the coupe from Mission 10 and Jake's own car are
  // Oaktown's Blackout, a matte black 1970 fastback (gamemog.com/g/oaktown, its sheet as that world has it), built from
  // its sheet: no badge, low specular, high roughness)
  car({ id: 'doug-coupe', ...BLACKOUT, label: "Doug's coupe", story: { owner: 'doug', nickname: 'the coupe', oneLine: 'A matte black 1970 fastback coupe, a scoop on the hood and a ducktail; no badges.' }, plate: '4LOW 778' }),
  car({ id: 'jakes-car', ...BLACKOUT, label: "Jake's car", story: { owner: 'jake', nickname: 'the Blackout', oneLine: 'A matte black 1970 fastback coupe, a scoop on the hood and a ducktail; no badges.' }, plate: '8JKE 013' }),
  // (the supercar Jensen Wong hands Jake in Act III: Jensen Return's lime supercar in purple. Its sheet is the fallback an
  // engine without the model draws; Mog City wears the model, hotel-cars.js 'jensen-wedge')
  // (Goonstown Phase C: Lucy Navarro's company sedan, the Mega Corp fleet's white electric fastback, Mandi's car all of Act
  // II. Its sheet is the fallback an engine without the model draws; Mog City builds it from its own sheet, hotel-cars.js
  // 'lucy-sedan'; no maker's name or badge)
  car({ id: 'lucy-sedan', label: 'The white sedan', noun: 'sedan', class: 'sedan', condition: 'showroom', era: 2025, paint: { base: '#E9EAE7', finish: 'pearl' },
    body: { ...BASE.body, rear: 'fastback', doors: 4, roof: 'fixed', trim: 'black' }, wheels: { style: 'turbine', finish: 'gunmetal', tyre: 'low-profile' }, interior: { ...BASE.interior, seat: '#E6E2DA', material: 'leather' },
    handling: { ...BASE.handling, pace: 0.6, pull: 0.9, grip: 0.45, weight: 0.4, turnIn: 0.3, brakes: 0.5, character: 'planted' },
    story: { owner: 'mandi', nickname: 'the sedan', oneLine: "Lucy's company car: a white electric fastback, silent, a screen that wakes up and says good morning to her." }, plate: 'MEGA 7' }),
  car({ id: 'jensen-car', label: 'The purple supercar', noun: 'coupe', class: 'supercar', condition: 'showroom', era: 2025, paint: { base: '#5E1FA6', finish: 'gloss' },
    body: { ...BASE.body, rear: 'fastback', doors: 2, roof: 'fixed', trim: 'black' }, wheels: { style: 'five-spoke', finish: 'black', tyre: 'low-profile' }, interior: { ...BASE.interior, seat: '#141414', material: 'leather' },
    handling: { ...BASE.handling, pace: 0.9, pull: 0.85, grip: 0.7, weight: 0.3, turnIn: 0.4, brakes: 0.7, character: 'planted' },
    story: { owner: 'jake', nickname: 'the purple car', oneLine: 'A purple mid-engined supercar on loan from the man who signs his checks; no badge anywhere.' }, plate: 'MEGA 1' }),
];

// ── helpers ──
const unit = (id) => UNITS.find((u) => u.id === id);
const lightOf = (l) => LIGHTS[l];
const setLight = (l) => ({ dawn: 'day', midday: 'day', golden: 'golden', twilight: 'night', midnight: 'night' })[lightOf(l).time];
const objective = (u, k) => { const o = u.objectives.find(([id]) => id === k); if (!o) throw new Error(`${u.id}: no objective ${k}`); return o[1]; };
const lines = (sid, from = 0, to = Infinity) => spoken(byId(sid)).slice(from, to);
const sayStep = (l, extra = {}) => ({ type: 'say', who: l.who, text: l.text, ...(l.how ? { how: l.how } : {}), ...(l.pre ? { pre: l.pre } : {}), wait: true, ...extra });
const SAYAT = (at, l) => ({ type: 'say', at, who: l.who, text: l.text, ...(l.how ? { how: l.how } : {}), wait: false });
const countdown = (u) => ({ type: 'countdown', at: u.countdown, glance: 3.5 });
// the day a unit's clock time falls on (a night after midnight is the next calendar day)
const dayAt = (u, hhmm) => (u.kind === 'night' && Number(hhmm.slice(0, 2)) < 12 ? u.day + 1 : u.day);
let CUR = null; // (the unit being built: its time steps carry its day)
// the clock moved on (Mog City's time step): a cut (blend 0) or a sweep; light names the story's light for the reader
const clock = (to, light, blend = 0) => ({ type: 'time', at: `D${dayAt(CUR, to)} ${to}`, blend, light, ...(SKY[CUR.day] && to >= '06:00' ? { sky: SKY[CUR.day] } : {}), ...(blend ? { wait: true } : {}) });
// the day's sky (the master prompt, section 8): Day Five's overcast hangover, Day Six's storm
const SKY = { 5: 'overcast', 6: 'storm' };

// a set: its fallback room and Hotel Week's interior, its light and its people (the hero first, the others in an arc facing him)
// the story's interiors: the places crew's room where Mog City has one (rooms-hw.js), else an older room with the wanted interior named
const ROOMS = { 'hotel-room': 'room-1412', 'room-1413': 'room-1413', 'hotel-lobby': 'hotel-lobby', 'hotel-bar': 'hotel-lobby', 'hotel-corridor': 'hotel-hallway-14', market: 'reyes-market',
  'noodle-counter': 'noodle-counter', 'glass-house': 'glass-house-reception', 'body-shop': 'body-shop-booth', 'paint-booth': 'body-shop-booth',
  'hospital-room': 'hospital-room', 'hearing-room': 'city-hall-rotunda', rotunda: 'city-hall-rotunda', bakery: 'bakery', kitchen: 'jake-kitchen', 'cold-storage': 'cold-storage-office' };
const OLDER = { 'car-garage': 'garage', 'flower-shop': 'pizzeria', station: 'bank-office', restaurant: 'pizzeria', clinic: 'bank-office', office: 'office-exec', 'night-bus': 'office-van' };
const HOTEL = new Set(['hotel-room', 'hotel-lobby', 'hotel-bar', 'hotel-corridor']);
// each room's state in a scene (rooms-hw.js reads them: the night's chain, the glass of water, the note, the sign...)
const STATE = { 'N3.ritual': { bar: 'low' }, 'M09.news': { water: true, note: true, mussed: true }, 'N7.ritual': { dnd: true, tv: true, ultrasound: 'tv' },
  'M02.towel': { after: true }, 'M02.doug': { after: true }, 'M02.favor1': { after: true }, 'M13.falls': { bill: true }, 'M06.dinner': { dinner: true, ultrasound: false },
  'M06.video': { dinner: true, ultrasound: false }, 'M14.home': { ultrasound: 'fridge' }, 'M14.counter': { ultrasound: 'fridge', groceries: true }, 'M13.victor': { victor: true }, 'M13.carry': { victor: true },
  'N6.ritual': { chair: true }, 'N4.ritual': { mussed: true } };
// where people stand in the places crew's rooms (their marks, rooms-hw.js: [x, z] from the room's middle), and how
const STAND = {
  // (C4: the rescue in Room 1413 (Mog City rooms-hw.js room1413: the door at [0.9, 3.2], Dana's armchair at [1.55, -2.0], the
  // bed along the left wall): Jake and Jenna just inside the door, the women between them and Dana, Doug in from the door)
  'room-1413': { jake: { at: [0.15, 2.15], face: 'w1' }, mandi: { at: [0.95, 2.45], face: 'w1' }, dana: { at: [1.55, -2.0], pose: 'sit' }, w1: { at: [-0.9, -1.4] }, w2: { at: [-0.25, -0.1] }, w3: { at: [1.75, -0.45] }, doug: { at: [0.75, 1.25] } },
  'hotel-lobby': { ocampo: { at: [4.3, 1.6], face: 'jake' }, jake: { at: [2.9, 1.6], face: 'ocampo' }, doug: { at: [-3.6, -0.85], pose: 'leanBar', face: 'jake' } },
  'reyes-market': { victor: { at: [2.9, -1.4] }, jake: { at: [-0.15, -2.0] }, mercer: { at: [1.7, -1.4] }, kessler: { at: [1.2, 1.6] }, doug: { at: [1.6, -0.6] } },
  'noodle-counter': { hoang: { at: [-1.2, 0.6] }, doug: { at: [-0.05, -0.55], pose: 'sit' }, jake: { at: [-0.05, 0.3], pose: 'sit' } },
  'jake-kitchen': { dana: { at: [-0.2, -0.05], pose: 'sit' }, jake: { at: [0.8, 1.25], pose: 'sit' } },
  'hospital-room': { victor: { at: [-0.6, -0.3], pose: 'sit' }, jake: { at: [0.95, 0.4], pose: 'sit' } },
  bakery: { park: { at: [-0.6, -2.9], pose: 'sit' }, jake: { at: [-0.6, -1.7], pose: 'sit' } },
  // (Goonstown C3: Chief Che up from the front row beside the dais, facing the room)
  'city-hall-rotunda': { che: { at: [1.6, -1.7], face: 'jake' }, price: { at: [0, -1.6] }, rosa: { at: [-1.4, -1.2] }, advocate: { at: [1.4, -1.2] }, doug: { at: [6.6, -2.0] }, mercer: { at: [7.4, -2.0] },
    jake: { at: [-1.0, 7.2] }, park: { at: [-0.1, 3.0] } },
  'body-shop-booth': { jake: { at: [0, -0.6], pose: 'kneel' }, doug: { at: [0, 2.2] } },
  // (Jensen's garage: Jensen by the purple car's nose, Jake across the pool of light from him)
  garage: { jensen: { at: [-0.2, 1.3], face: 'jake' }, jake: { at: [1.2, 3.3], face: 'jensen' } },
};
function setOf(interior, light, people, sid) {
  const others = people.filter((p) => p !== HERO);
  const room = ROOMS[interior] || OLDER[interior] || interior;
  const def = { room, light: setLight(light), people: [] };
  if (OLDER[interior]) def.interior = interior;
  if (people.includes(HERO)) def.people.push({ who: HERO, at: [0, 1.2], face: others[0] || 0, pose: 'idle', look: others[0] || 'lens' });
  others.forEach((p, i) => def.people.push({ who: p, at: [Math.round(((i - (others.length - 1) / 2) * 1.5) * 10) / 10, -0.6], face: people.includes(HERO) ? HERO : 0, pose: 'talk' }));
  const sc = sid ? byId(sid) : null;
  if (sc && CUR) { def.time = sc.clock; def.day = dayAt(CUR, sc.clock); if (CUR.weather === 'rain') def.weather = 'rain'; else if (CUR.weather === 'mist') def.weather = 'fog'; }
  if (HOTEL.has(interior) && CUR) def.night = CUR.kind === 'night' ? Number(CUR.id.slice(1)) : Math.max(1, CUR.day - 1);
  if (sc && STATE[sc.id]) Object.assign(def, STATE[sc.id]);
  // (on the room's marks where the places crew gave them: the counter, the stools, the kitchen table, the lectern)
  for (const p of def.people) { const m = STAND[room]?.[p.who]; if (m) { p.at = m.at; if (m.pose) p.pose = m.pose; if (m.face && people.includes(m.face)) p.face = m.face; } }
  // (in the rotunda the hearing's Jake is at the back and Park's is on the aisle: two people, one mark each)
  if (room === 'city-hall-rotunda' && people.includes('park')) { const j = def.people.find((p) => p.who === HERO); if (j) j.at = [0.8, 3.0]; }
  if (room === 'stage') def.house = 'calm';
  return def;
}
const close = (who) => ({ cam: { rel: who, right: 0.35, up: 0.05, fwd: 1.4 }, look: { rel: who }, fov: 38 });
const wideOn = (who, at) => ({ cam: { rel: who, right: 2.4, up: 1.5, fwd: 3.6 }, look: { rel: at || who }, fov: 50, dur: 2.8 });
const shotLine = (l) => ({ say: l.who, line: l.text, ...(l.how ? { how: l.how } : {}), ...(l.pre ? { pre: l.pre } : {}) });
// a scene's lines (or a slice of them) as cutscenes in a set: an establishing shot, then each line on its speaker (a voice
// that is heard and never seen is played over whoever it is said to); at most 12 shots a cutscene
function setScene(id, sid, { interior, people, from = 0, to = Infinity, light, stand = {}, sting, first = true, extra } = {}) {
  const sc = byId(sid), ls = lines(sid, from, to), lit = light || sc.light;
  const set = setOf(interior, lit, people, sid);
  const shots = first ? [wideOn(people.includes(HERO) ? HERO : people[0], people.find((p) => p !== HERO) || people[0])] : [];
  for (const l of ls) {
    const on = stand[l.who] || (VOICE_ONLY.has(l.who) || !people.includes(l.who) ? (people.includes(HERO) ? HERO : people[0]) : l.who);
    shots.push({ ...close(on), ...shotLine(l) });
  }
  if (extra) shots.push(...extra);
  const out = [];
  for (let i = 0; i < shots.length; i += 12) out.push({ type: 'cutscene', id: `${id}${i ? '-' + i / 12 : ''}`, set, shots: shots.slice(i, i + 12), ...(i === 0 && sting ? { sting } : {}) });
  return out;
}
// a scene on the street, at its place: its people stood beside the hero first (npc steps), framed by grammar
function streetScene(id, sid, { people, from = 0, to = Infinity, at, sting, first = true, keep = false } = {}) {
  const sc = byId(sid), ls = lines(sid, from, to);
  const others = people.filter((p) => p !== HERO);
  const steps = others.map((who, i) => ({ type: 'npc', who, at: { rel: 'player', right: Math.round((1.6 + i * 1.4) * (i % 2 ? -1 : 1) * 10) / 10, fwd: 2.6 + i * 0.6 } }));
  const listener = others[0];
  const shots = first && listener ? [{ frame: 'two', on: P, at: listener, dur: 2.6 }] : [];
  for (const l of ls) {
    if (l.who === HERO) shots.push(listener ? { frame: 'ots', on: listener, at: P, ...shotLine(l) } : { frame: 'close', on: P, ...shotLine(l) });
    else if (VOICE_ONLY.has(l.who) || !others.includes(l.who)) shots.push({ frame: 'close', on: P, ...shotLine(l) });
    else shots.push({ frame: 'ots', on: P, at: l.who, ...shotLine(l) });
  }
  for (let i = 0; i < shots.length; i += 12) steps.push({ type: 'cutscene', id: `${id}${i ? '-' + i / 12 : ''}`, place: `@${at || sc.where}`, shots: shots.slice(i, i + 12), ...(i === 0 && sting ? { sting } : {}) });
  if (!keep) for (const who of others) steps.push({ type: 'npc', who, remove: who });
  return steps;
}
const TALK = (ls) => ls.map((l) => ({ ...l, ...(l.pre ? { pause: l.pre } : {}) }));
const callStep = (sid, who, extra = {}) => ({ type: 'call', who, lines: lines(sid, extra.from || 0, extra.to ?? Infinity), ring: 4, ...Object.fromEntries(Object.entries(extra).filter(([k]) => !['from', 'to'].includes(k))) });
const rel = (meters) => ({ type: 'set', set: { meters: Object.fromEntries(Object.entries(meters).map(([k, v]) => [k, { add: v }])) } });
const dayCard = (u) => { const w = WEEK.find((d) => d.day === u.day); return { type: 'transition', kicker: `DAY ${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'][u.day - 1]}`, text: w.name, sub: `${w.weekday} · ${u.clock.start} · ${u.countdown} to launch`, secs: 4, clock: u.clock.start, time: lightOf(u.lights[0][1]).time }; };
// the nightly ritual: its beats in order, each with the night's own steps (or the engine's default), what breaks tonight
const ritual = (u, breaks, beats, extra = {}) => ({ type: 'ritual', night: Number(u.id.slice(1)), breaks, note: u.ritual.breaks, beats, ...extra });
const PLACE_NAME = { 'reyes-market': 'Ellis St', 'hyde-st': 'Hyde St', 'cold-storage': 'Terry A. Francois Blvd', 'polk-block': 'Polk St', 'soma-building': 'Folsom St' };
const favor = (id, extra = {}) => { const f = FAVORS.find((x) => x.id === id); return { type: 'favor', id, label: f.label, verb: f.verb, filmedBy: f.filmedBy, where: PLACE_NAME[f.place], ...extra }; };

// (Goonstown C2: the Hyde Street Jump's talk held for its moments (the ride's set piece: hyde-jump.js W.storyEvents), and
// Mandi's barks as she shoots, the bible's section 6)
const JUMP_AT = { "There's a cable car!": 'crest', 'Clip that! Somebody clip that!': 'landed', 'Piers. A hundred buildings with no windows.': 'gate' };
const GUNNER_BARKS = [{ who: 'mandi', text: 'Tire.', on: 'hit', how: 'deadpan' }, { who: 'mandi', text: "That's one.", on: 'hit' }, { who: 'mandi', text: 'Hold it steady, Hotel.', on: 'hit' },
  { who: 'mandi', text: 'Nice.', on: 'wreck', how: 'deadpan' }];

// ── the opening: San Francisco from the air, then Larkin Street, then the title (C3.1: Room 1412 and the kitchen cut) ──
const OP = lines('M01.open');
const opening = {
  place: '@halcyon', time: 'dawn',
  // (C4.1, the owner, 5 Dec: "delete opening scene with Det Doug and chef": the noodle counter's set and its chef cut. Doug
  // is met on the street instead: alone at the kerb on Hyde Street at dawn, a slow push in on him, Hoang heard from the
  // window off-screen, his own card. The same two voiced lines, no new takes)
  stage: [{ who: 'doug', at: '@noodle-counter' }],
  shots: [
    { cam: 'bridge-west-span', look: 'bridge-mid', fov: 50, dur: 7, where: { name: 'Yay Area, CA', sub: 'The Golden Gate · 8:00 AM · June' } },
    { cam: { rel: 'player', right: -30, up: 90, fwd: -80 }, to: { rel: 'player', right: -10, up: 60, fwd: -70 }, look: 'player', fov: 55, dur: 7 },
    { cam: { rel: 'player', right: 6, up: 40, fwd: -30 }, look: { rel: 'player' }, fov: 48, dur: 5,
      card: { who: HERO, is: 'hero', role: 'Hotel Guy. Thirteen years. Do not disturb.' } },
    { cam: { rel: 'doug', right: -1.6, up: 0.2, fwd: 5.2 }, to: { rel: 'doug', right: -1.1, up: 0.05, fwd: 3.6 }, look: { rel: 'doug', up: -0.25 }, fov: 40, dur: 6,
      where: { name: 'Hyde Street', sub: 'The Tenderloin · 8:05 AM' }, say: 'hoang', line: OP[0].text },
    { cam: { rel: 'doug', right: -0.4, up: 0.05, fwd: 1.7 }, to: { rel: 'doug', right: -0.32, up: 0.04, fwd: 1.4 }, look: { rel: 'doug' }, fov: 36, dur: 7, say: 'doug', line: OP[1].text, how: OP[1].how,
      card: { who: 'doug', is: 'antagonist', role: 'Det. Doug. He is always in the neighborhood.' } },
    // (C3.1, the owner: Room 1412's morning news and Dana's kitchen card cut. Jake's own card stays, on the hotel's lit window)
    { cam: { rel: 'player', right: -8, up: 6, fwd: -22 }, look: 'player', fov: 50, dur: 5, title: true },
  ],
};

// ── the comment feeds under the post (names and words invented) ──
const FEED_LEGEND = [
  { user: 'nightowl_88', text: 'HOTEL GUY IS A LEGEND', likes: '48.2k' }, { user: 'mira.k', text: "bro booked a whole week. a WEEK", likes: '21.9k' },
  { user: 'dadjokes_dave', text: 'his wife is a saint and I want to hear her side', likes: '33.1k' }, { user: 'quietpixel', text: '13 years. respect.', likes: '18.8k' },
  { user: 'kevin_r', text: 'is this a cry for help', likes: '9.1k' }, { user: 'lunchbreak', text: "honestly I'd do the same and I'm not even sorry", likes: '7.4k' },
  { user: 'saltydog', text: 'cheating 100%. nobody needs seven nights', likes: '2.3k' }, { user: 'grandma_pat', text: 'Does he have enough socks', likes: '15.6k' },
];
const FEED_TURNED = [
  { user: 'nightowl_88', text: 'deleting my last comment. what is happening', likes: '30.9k' }, { user: 'mira.k', text: 'the envelope. THE ENVELOPE', likes: '25.1k' },
  { user: 'saltydog', text: 'told you. nobody needs seven nights', likes: '19.8k' }, { user: 'factcheck_fran', text: 'everyone calm down, it is one news report', likes: '4.2k' },
  { user: 'kevin_r', text: 'it WAS a cry for help', likes: '12.7k' }, { user: 'grandma_pat', text: 'I knew about the socks', likes: '8.8k' },
];
const FEED_ASKING = [
  { user: 'nightowl_88', text: 'DID HE MAKE IT', likes: '61.2k' }, { user: 'mira.k', text: 'four minutes. FOUR MINUTES', likes: '40.4k' },
  { user: 'junie.wrenches', text: 'he made it. trust me. I know a guy', likes: '77.7k' }, { user: 'grandma_pat', text: 'Hope he got some sleep', likes: '22.1k' },
  { user: 'kevin_r', text: 'not a cry for help. a cry for a week. understood', likes: '31.3k' },
];

// ═══ the missions ═══
const M = {};
const mission = (id, o) => {
  const u = unit(id);
  const day = dayAt(u, u.clock.start);
  M[id] = { id, title: u.title, vehicle: o.vehicle || 'on-foot', start: o.start, time: `D${day} ${u.clock.start}`, ...(u.weather && u.weather !== 'clear' ? { weather: u.weather } : {}),
    clock: { ...(SKY[u.day] ? { sky: SKY[u.day] } : {}), day, start: u.clock.start, end: u.clock.end === '24:00' ? '23:59' : u.clock.end, light: u.lights[0][1] },
    card: 'slam', ...(o.verbs ? { verbs: o.verbs } : {}), stakes: o.stakes, passLine: o.passLine, steps: o.steps };
  return M[id];
};

// ── M01 · Out of Office ──
{
  const u = unit('M01'); CUR = u;
  mission('M01', { start: '@halcyon', stakes: 'Seven nights, one game, thirteen years of waiting. And an errand.', passLine: 'The robotaxi waits at the kerb with its hazards on.',
    steps: [
      countdown(u),
      { type: 'vcall', id: 'leadership', title: 'Mega Corp Inc. · Leadership weekly', layout: 'grid', end: 'leave', time: 'day', people: [
        { who: P, office: 'study', label: 'Jake', sub: 'Room 1412' },
        { who: 'priya', office: 'startup', label: 'Priya', sub: 'Mega Corp Inc. · finance', muted: true },
        { who: 'marcus', office: 'kitchen', label: 'Marcus', sub: 'Mega Corp Inc. · operations' }],
        lines: lines('M01.call').map((l) => ({ who: l.who === HERO ? P : l.who, line: l.text, ...(l.how && l.how !== 'muted' ? { how: l.how } : {}), ...(l.muted ? { muted: true } : {}), ...(l.pre ? { pre: l.pre } : {}) }))
          .flatMap((l, i) => (i === 2 ? [l, { do: 'unmute', who: 'priya' }] : [l])) },
      clock('16:40', 'afternoon', 0),
      // (owner, 1 Dec: the look round Room 1412 is cut, the time straight to Dana's call. The call is a video call in the
      // played world (Dana on her webcam: Mog City tools/storyrun/hw-world.mts, the gate keeps 'video' for car phones))
      callStep('M01.dana', 'dana', { pickup: true }),
      { type: 'choice', prompt: "Dana's list", options: [{ text: words('Book a {WAYMO} to Reyes Market') }, { text: 'Text her a thumbs-up, then book it' }], default: 0, timeout: 12 },
      { type: 'robotaxi', id: 'ride1', from: '@halcyon', to: '@reyes-market', via: ['@unionsquare', '@chinatown', '@civiccenter'], closure: '@powell', voice: words('{WAYMO}'), 
        hazards: true, talk: TALK(lines('M01.ride')), objective: '**Take** the Waymo through the city to Reyes Market', checkpoint: true,
        during: [{ type: 'dm', at: 24, name: 'News alert', text: 'Launch week: lines already around the block at the Market Street store.', secs: 4 },
          { type: 'feed', at: 40, title: 'Thirteen years. Do not disturb.', views: '4.1M', comments: FEED_LEGEND, every: 1.2 },
          { type: 'dm', at: 70, name: 'Marcus', text: 'Priya says the number didn\'t move. It was always that number.', secs: 5 },
          { type: 'dm', at: 95, name: 'Priya', text: 'Don\'t read the comments. (I read the comments.) Hydrate, Hotel Guy.', secs: 5 }] },
      { type: 'search', at: '@reyes-market', label: 'pick out the vegetables', secs: 2.5, prop: 'crate', objective: '**Collect** broccoli, tomatoes, peppers and avocados' },
    ] });
}

// ── M02 · The Witness ──
{
  const u = unit('M02'); CUR = u;
  mission('M02', { start: '@reyes-market', stakes: 'A grocery errand. Six blocks from the hotel.', passLine: 'The player knows what Jake does not: Doug is tied to the shooter.',
    steps: [
      countdown(u),
      ...setScene('aisle', 'M02.aisle', { interior: 'market', people: [HERO, 'victor'] }),
      ...setScene('robbery', 'M02.robbery', { interior: 'market', people: [HERO, 'victor', 'mercer', 'kessler'], stand: { 'masked-man': 'mercer' }, sting: 'boom' }),
      { type: 'search', at: '@reyes-market', label: 'film through the window', secs: 4, prop: false, objective: '**Film** the man outside the window', checkpoint: true },
      ...setScene('towel', 'M02.towel', { interior: 'market', people: [HERO, 'victor'] }),
      // (Story v2, D1: Doug's dash radio, ninety seconds too early)
      ...lines('M02.d1').map((l) => sayStep(l)),
      ...setScene('doug', 'M02.doug', { interior: 'market', people: [HERO, 'doug', 'victor'] }),
      { type: 'car', name: 'dougcar', car: 'doug-car', at: '@reyes-market', back: 8 },
      ...setScene('favor1', 'M02.favor1', { interior: 'market', people: [HERO, 'doug'] }),
      favor('recorder', { to: '@reyes-market', objective: '**Carry** the recorder out to Doug\'s car' }),
      ...streetScene('ridein', 'M02.ridein', { people: [HERO, 'doug'] }),
      { type: 'robotaxi', id: 'end1', dismiss: true, wait: false },
      ...setScene('witness', 'M02.witness', { interior: 'office-car', people: ['mercer'], light: 'golden' }),
      { type: 'car', name: 'dougcar', remove: true },
      { type: 'ridealong', id: 'circle', driver: 'doug', car: 'doug-car', route: ['@leavenworth_eddy', '@larkin_eddy', '@goldengate_ave', '@jake-house'], talk: TALK(lines('M02.circle')),
        objective: '**Patrol** the Tenderloin as Det. Doug', checkpoint: true, driveOff: false },
      rel({ doug: 2 }),
      ...streetScene('door', 'M02.door', { people: [HERO, 'dana', 'doug'] }),
      rel({ dana: -1 }),
      clock('20:30', 'dusk', 0),
      ...setScene('statement', 'M02.statement', { interior: 'station', people: [HERO, 'doug'] }),
    ] });
}

// ── N1 · Night One ──
{
  const u = unit('N1'); CUR = u;
  mission('N1', { start: '@halcyon', stakes: 'Lobby, elevator, key card, room, countdown, window.', passLine: 'He does not sleep.',
    steps: [
      countdown(u),
      ...streetScene('dropoff', 'N1.ritual', { people: [HERO, 'doug'], from: 0, to: 5 }),
      ritual(u, 'window', {
        lobby: setScene('lobby1', 'N1.ritual', { interior: 'hotel-lobby', people: [HERO, 'ocampo'], from: 5 }),
        call: [{ type: 'dm', from: 'dana', text: 'The avocados are perfect. Who is that man?', secs: 6 }],
        window: [clock('03:40', 'night', 20)] }, { visitor: 'doug', objective: '**Go up** to 1412' }),
    ] });
}

// ── M03 · The Passenger Seat ──
{
  const u = unit('M03'); CUR = u;
  const F = lines('M03.favors');
  mission('M03', { vehicle: 'doug-car', start: '@halcyon', verbs: ['drive'], stakes: 'They picked somebody up overnight. Doug needs your eyes.', passLine: "That's why you're still useful.",
    steps: [
      dayCard(u), countdown(u),
      ...streetScene('coffee', 'M03.coffee', { people: [HERO, 'doug'] }),
      { type: 'ridealong', id: 'five', driver: 'doug', car: 'doug-car', route: ['@larkin-coffee', '@civiccenter', '@noodle-counter'], talk: TALK(lines('M03.ride')),
        drink: { prompt: 'Drink the iced coffee', dosed: false, flag: 'coffee day two' }, objective: '**Drive** through the neighborhoods' },
      ...setScene('noodle', 'M03.noodle', { interior: 'noodle-counter', people: [HERO, 'doug', 'hoang'] }),
      clock('09:10', 'morning', 0),
      { type: 'ridealong', id: 'to-hyde', driver: 'doug', car: 'doug-car', route: ['@hyde-st'], talk: TALK(lines('M03.tohyde')), objective: '**Drive** to Hyde Street', checkpoint: true },
      sayStep(F[0]), favor('envelope', { secs: 10, objective: '**Hold** the envelope' }), sayStep(F[1]), sayStep(F[2]),
      { type: 'ridealong', id: 'to-dock', driver: 'doug', car: 'doug-car', route: ['@emb_bryant', '@cold-storage'], talk: TALK(lines('M03.todock')), objective: '**Drive** to the waterfront' },
      sayStep(F[3]), favor('horn', { cue: 6, objective: '**Tap the horn twice** if anyone comes out of the side door' }), sayStep(F[4]), sayStep(F[5]), sayStep(F[6]),
      { type: 'ridealong', id: 'to-polk', driver: 'doug', car: 'doug-car', route: ['@polk-block'], talk: TALK(lines('M03.topolk')), objective: '**Drive** round the block on Polk' },
      sayStep(F[7]), favor('block', { to: '@polk-block', objective: '**Pull it around the block** for Doug' }),
      sayStep(F[8]), sayStep(F[9]), sayStep(F[10]),
      // (Story v2, D2: the fake log)
      ...lines('M03.d2').map((l) => sayStep(l)),
      rel({ doug: 2 }),
      clock('11:45', 'noon', 0),
      { type: 'ridealong', id: 'to-station', driver: 'doug', car: 'doug-car', route: ['@station'], talk: TALK(lines('M03.tostation')), objective: '**Drive** to the station' },
      ...streetScene('lineup', 'M03.lineup', { people: [HERO, 'doug', 'teo', 'boyd'], from: 0, to: 1, keep: true }),
      { type: 'choice', prompt: 'That him?', who: 'doug', timeout: 15, default: 0, options: [{ text: 'No.' }, { text: 'Not even close.' }] },
      ...streetScene('lineup2', 'M03.lineup', { people: [HERO, 'doug', 'teo', 'boyd'], from: 2, first: false }),
    ] });
}

// ── M04 · Friends in High Places ──
{
  const u = unit('M04'); CUR = u;
  const C = lines('M04.chase');
  mission('M04', { vehicle: 'doug-car', start: '@fidi-restaurant', verbs: ['drive', 'tail'], stakes: 'Lunch with a friend of the city.', passLine: 'You want the paperwork to look perfect, or you want the city to work?',
    steps: [
      countdown(u),
      ...setScene('lunch', 'M04.lunch', { interior: 'restaurant', people: [HERO, 'doug', 'price'] }),
      clock('14:40', 'afternoon', 0),
      { type: 'ridealong', id: 'to-soma', driver: 'doug', car: 'doug-car', route: ['@soma-building'], talk: TALK(lines('M04.tosoma')), objective: '**Drive** to the building in SoMa' },
      ...streetScene('van', 'M04.call', { people: [HERO, 'doug'] }),
      { type: 'tail', name: 'the white van', car: 'suv', color: '#F2F2F0', route: ['@soma-building', '@harrison_8th', '@tenth_harrison', '@ramp101'], ahead: 40, speed: 20, ring: 30, spotTime: 10, lostDist: 260, lostTime: 15,
        objective: '**Stay on** the white van', checkpoint: true, cam: 'low', sting: 'screech',
        during: C.map((l, i) => SAYAT(4 + i * 9, l)).slice(0, 6) },
      favor('pursuit', { to: '@ramp101' }),
      ...streetScene('bag', 'M04.bag', { people: [HERO, 'doug'], at: 'ramp101' }),
      // (Story v2: Jenna's entrance in the paper (S1), then R1, the Kastell's debut on Market (D3); C4.3, the owner 5 Dec
      // ('Yes, add to R1'): R1 ends with the crash-and-switch, the crew ditching the wrecked Kastell for the blue Oaktown
      // coupe, the Oaktown's on-screen debut)
      ...streetScene('entrance', 'M04.entrance', { people: [HERO, 'doug', 'mandi'], at: 'ramp101', sting: 'hit' }),
      { type: 'rampage', id: 'r1', anchor: 'market-4th', act: 'smash', car: 'kastell', switchTo: 'goon-blue', crew: ['boyd', 'duke'], playAs: 'jake', passenger: 'doug', goal: 'chase', cap: 120,
        objective: '**Chase** the black SUV down Market St, with Doug coaching',
        lines: (() => { const R = lines('M04.r1'); const at = ['start', 'smash', 1.5, 7, 10, 17, 24, 'mouth', 'end']; return R.slice(0, 9).map((l, i) => ({ who: l.who, text: l.text, at: at[i], ...(i === 0 || i === 7 ? { radio: true } : {}) })); })(),
        outcomes: { kept: { flags: ['r1_saw_doug_let_go'], meters: { doug: -1 } }, lost: { flags: ['r1_lost_them'], meters: { doug: 1 } } } },
      sayStep(lines('M04.r1')[9]),
      rel({ doug: 1 }),
    ] });
}

// ── N2 · Night Two ──
{
  const u = unit('N2'); CUR = u;
  mission('N2', { start: '@halcyon', stakes: 'Hands still buzzing from the wheel.', passLine: 'For the first time he wonders whether it is all one story.',
    steps: [
      countdown(u),
      ritual(u, 'window', {
        lobby: setScene('lobby2', 'N2.ritual', { interior: 'hotel-lobby', people: [HERO, 'ocampo'], from: 0, to: 3 }),
        room: setScene('news2', 'N2.ritual', { interior: 'hotel-room', people: [HERO], from: 3, to: 4 }),
        call: [callStep('N2.ritual', 'dana', { from: 4, pickup: true })],
        window: [clock('23:30', 'night', 6)] }, { caller: 'dana' }),
      rel({ dana: 1 }),
    ] });
}

// ═══ ACT II (Goonstown Story v2, C4): HotelWeek/SCREENPLAY-V2-ACT2.md, the owner's answers of 4 Dec. Day Three ends with the
// women in white out of the yard's dark; Day Four they take Dana (off screen, never harmed) while Jake rides with Doug, and
// run him round the city with rules and timers while Doug "helps" on the radio; Day Five the puzzle call, the laundromat,
// Mercer under the bridge; the act ends with the chime through 1412's wall. The new steps (rampage, taunt, goosechase,
// card, wallchime) are Mog City's (wagmi/storyrun: rampage.js, taunt.js, goosechase.js, avocado.js, act2.js), their
// fields as MogCity tools/storyrun/act2-demo.mjs plays them. Line numbers below are ACT2-LINES.csv's `order` (1-based).
const PK = (sid, ns, extra = {}) => { const L = lines(sid); return ns.map((n) => { const l = L[n - 1]; if (!l) throw new Error(`${sid}: no line ${n}`); return { who: l.who, text: l.text, ...extra }; }); };
const PR = (sid, a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SAYS = (sid, ns, extra = {}) => PK(sid, ns).map((l) => sayStep(l, extra));
const RADIO = (sid, ns) => PK(sid, ns, { radio: true });
const AT = (sid, map) => Object.entries(map).map(([n, at]) => ({ ...PK(sid, [Number(n)])[0], at }));
const ATR = (sid, map, radio = []) => Object.entries(map).map(([n, at]) => ({ ...PK(sid, [Number(n)])[0], at, ...(radio.includes(Number(n)) ? { radio: true } : {}) }));
// (the women on Dana's phone: the FaceTime over the screen, masked; the clue layers faint under it, never under Dana)
const TAUNT = (id, sid, ns, { caller = 'w1', rule, ruleN, timer, layers = ['chime'], dana, extra = {} } = {}) => {
  const ls = PK(sid, ns);
  return { type: 'taunt', id, caller, from: 'Dana', order: 'lines', lines: ls, ...(ruleN ? { rule: { text: PK(sid, [ruleN])[0].text, ...(timer ? { timer, flag: `${id}_late`, timeout: PK('M06.barks', [18, 19]) } : {}) } } : {}),
    layers, office: 'hideout', light: 'day', ...extra };
};
const BARKS = { far: PK('M06.barks', [1, 2, 10], { radio: true }), near: PK('M06.barks', [6, 7]), heat: PK('M06.barks', [3, 4], { radio: true }), clear: PK('M06.barks', [5], { radio: true }),
  cover: PK('M06.barks', [8, 9]), gunner: PK('M06.barks', [11, 12, 13]), jake: PK('M06.barks', [14, 15]), goons: PK('M06.barks', [16, 17]) };

// ── M05 · Fur Coat, June ──
{
  const u = unit('M05'); CUR = u;
  const W = lines('M05.wake');
  mission('M05', { start: '@halcyon', stakes: 'Big day at City Hall. Wear a jacket.', passLine: 'Across the rotunda, only Doug\'s eyes change.',
    steps: [
      dayCard(u), countdown(u),
      { type: 'voicemail', who: 'doug', text: W[0].text, secs: 5, time: '07:50' }, ...W.slice(1).map((l) => sayStep(l)),
      // (Fur Coat, June: their second meeting (the freeway, M04); Jenna at the Clift's desk, the Goon Squad at the kerb)
      clock('08:00', 'morning', 0),
      ...setScene('fur', 'M05.lobby', { interior: 'hotel-lobby', people: [HERO, 'ocampo', 'mandi'] }),
      clock('08:04', 'fog-morning', 0),
      ...streetScene('curb', 'M05.curb', { people: [HERO, 'mandi', 'kessler', 'duke'], at: 'halcyon', sting: 'hit' }),
      { type: 'ridealong', id: 'sedan1', driver: HERO, car: 'lucy-sedan', passenger: 'mandi', from: '@halcyon', screen: 'Good morning, Lucy', electric: true, route: ['@hospital'], driveOff: false,
        chaser: 'The Goon Squad', chaserCar: 'gray-van', chaserCars: ['gray-van', 'goon-car'], chaserCount: 2, heat: 2, gunner: { max: 10, every: 2.6, barks: GUNNER_BARKS },
        why: 'The Goon Squad boxed you in.', checkpoint: true, sting: 'screech',
        talk: TALK(lines('M05.chase')).map((l) => (/personality/.test(l.text) ? { ...l, shoot: true } : l)),
        objective: '**Lose** the Goon Squad: Jenna shoots their tyres. Get to the hospital' },
      clock('08:30', 'morning', 0),
      ...setScene('victor', 'M05.victor', { interior: 'hospital-room', people: [HERO, 'victor'] }),
      callStep('M05.corridor', 'doug', { pickup: true }),
      { type: 'ridealong', id: 'to-hall', driver: HERO, car: 'lucy-sedan', passenger: 'mandi', electric: true, from: '@hospital', route: ['@city-hall'], driveOff: false,
        talk: TALK(lines('M05.car')), objective: '**Head** to City Hall with Jenna' },
      clock('10:00', 'marble', 0),
      ...setScene('hearing', 'M05.hearing', { interior: 'hearing-room', people: [HERO, 'rosa', 'advocate', 'price', 'doug', 'mercer', 'che'], stand: { chair: HERO } }),
      { type: 'search', at: '@city-hall', label: 'look at the officer by the wall', secs: 2, prop: false, objective: '**Notice** the officer by the wall', checkpoint: true },
      clock('11:40', 'marble', 0),
      ...setScene('park', 'M05.park', { interior: 'rotunda', people: [HERO, 'park', 'doug'] }),
      rel({ park: 1, doug: -1 }),
    ] });
}

// ── M06 · Thirteen More Years (R2, Polk Street Drive-By; the women's debut) ──
{
  const u = unit('M06'); CUR = u;
  mission('M06', { vehicle: 'lucy-sedan', start: '@halcyon', stakes: 'Dana needs to talk. He assumes he is in trouble.', passLine: "Tonight's a rehearsal.",
    steps: [
      countdown(u),
      { type: 'ridealong', id: 'home', driver: 'mandi', car: 'lucy-sedan', electric: true, route: ['@vanness'], talk: [], objective: '**Take** Jake home: you are Jenna at the wheel',
        during: [{ ...callStep('M06.ask', 'dana'), at: 5, pickup: true }] },
      clock('18:40', 'dusk', 0),
      // (R2: the men's last run in the Kastell, Jay driving, Duke shooting; Jenna the gunner, the run-flats hold; the red at
      // Pacific; Doug first on scene, the casings in his coat (D4))
      { type: 'rampage', id: 'r2', anchor: 'polk-clay', act: 'driveby', car: 'kastell', switchTo: false, crew: ['boyd', 'duke'], playAs: 'jake', passenger: 'mandi', gunner: 'mandi', goal: 'intercept', cap: 90,
        objective: '**Stop** the black SUV on Polk: Jenna shoots, you drive', barks: BARKS,
        lines: [...AT('M06.polk', { 5: 'duke', 12: 'hi', 13: 'mands' }), ...ATR('M06.polk', { 1: 1, 2: 3, 3: 4.5, 4: 6, 6: 8, 7: 12, 8: 16, 9: 20, 10: 23, 11: 26, 14: 34, 15: 37, 16: 40, 17: 43, 18: 46 }, [1])],
        outcomes: { stopped: { flags: ['r2_stopped'] }, escaped: { flags: ['r2_escaped', 'm06_late_dinner'] } } },
      ...streetScene('polk', 'M06.polk', { people: [HERO, 'mandi', 'doug'], at: 'polk-block', from: 18 }),
      { type: 'ridealong', id: 'late', driver: 'mandi', car: 'lucy-sedan', electric: true, from: '@polk-block', route: ['@jake-house'], talk: [], objective: '**Get** Jake home: forty minutes late' },
      clock('19:50', 'golden', 0),
      ...setScene('dinner', 'M06.dinner', { interior: 'kitchen', people: [HERO, 'dana'] }),
      ...setScene('video', 'M06.video', { interior: 'kitchen', people: [HERO, 'dana'] }),
      { type: 'call', who: 'doug', ring: 12, decline: { meters: { doug: { add: -2 } } }, voicemail: { text: "Jake. It's me. Call me back.", secs: 3 } },
      clock('20:25', 'dusk', 0),
      ...streetScene('door', 'M06.door', { people: [HERO, 'dana'] }),
      { type: 'ridealong', id: 'tail', driver: HERO, car: 'lucy-sedan', passenger: 'mandi', from: '@jake-house', electric: true, driveOff: false, route: ['@goon-yard'],
        talk: TALK(lines('M06.tail')), objective: '**Follow** the Goon car to wherever it goes' },
      ...streetScene('yard', 'M06.yard', { people: [HERO, 'mandi', 'duke'], at: 'goon-yard', sting: 'hit' }),
      // (the debut: Jay in the grey van, two taps answered from the dark; three white masks behind the Kastell's windshield,
      // never a face; the avocado on the MEGA 7's hood)
      ...kastellDebut(streetScene('debut', 'M06.debut', { people: [HERO, 'mandi', 'boyd', 'kessler', 'duke'], at: 'goon-yard', sting: 'boom' })),
      { type: 'card', id: 'm06-card', at: '@goon-yard', on: 'hood', reveal: true, note: 'one perfect avocado on the white sedan\'s hood' },
      rel({ dana: 2, park: 1 }),
    ] });
}

// ── N3 · Night Three ──
{
  const u = unit('N3'); CUR = u;
  mission('N3', { start: '@halcyon', stakes: 'Jake walks in holding the ultrasound.', passLine: 'He checks the hallway in both directions before he closes the door.',
    steps: [
      countdown(u),
      ritual(u, 'room', {
        lobby: setScene('bar', 'N3.ritual', { interior: 'hotel-bar', people: [HERO, 'doug', 'ocampo', 'mandi'] }),
        room: [{ type: 'cutscene', id: 'hallway3', set: setOf('hotel-corridor', 'night', [HERO]), shots: [
          { cam: { rel: HERO, right: 0.4, up: 0.1, fwd: 1.3 }, look: { rel: HERO, right: -3 }, fov: 40, dur: 2 },
          { cam: { rel: HERO, right: -0.4, up: 0.1, fwd: 1.3 }, look: { rel: HERO, right: 3 }, fov: 40, dur: 2 }] }] }, { visitor: 'doug' }),
      rel({ doug: -2 }),
    ] });
}

// ── M07 · One Last Ride (R4 as Doug, THE TAKING, the six minutes, R3, rule two on Polk, rule three) ──
{
  const u = unit('M07'); CUR = u;
  mission('M07', { vehicle: 'doug-coupe', start: '@halcyon', verbs: ['drive'], stakes: 'One last ride. Then they call from Dana\'s phone.', passLine: 'Drink what you\'re handed.',
    steps: [
      dayCard(u), countdown(u),
      { type: 'ridealong', id: 'last', driver: 'doug', car: 'doug-coupe', from: '@halcyon', route: ['@sixth_folsom', '@soma-building'], talk: TALK(lines('M07.ride')),
        objective: '**Drive** Doug\'s car through SoMa: one last ride', checkpoint: true },
      clock('08:05', 'morning', 0),
      // (R4 as Doug: be seen, don't catch them; the COVER band; Che in his earbud; the rail crossing ends it (D5))
      ...SAYS('M07.hijack', [1]), ...SAYS('M07.hijack', [2]),
      { type: 'rampage', id: 'r4', anchor: 'fourth-brannan', act: 'hijack', car: 'ironbay', cars: ['ironbay', 'gray-van'], switchTo: false, crew: ['boyd', 'kessler'], playAs: 'doug', passenger: HERO, goal: 'coverChase', cap: 120,
        objective: '**Stay on** the armoured truck as Doug: be seen, don\'t catch it',
        barks: { far: [...PK('M06.barks', [1, 2, 10], { radio: true }), ...RADIO('M07.hijack', [9, 20])], near: [...PK('M06.barks', [6, 7]), ...PK('M07.hijack', [11, 21])], heat: PK('M06.barks', [3, 4], { radio: true }) },
        lines: [...ATR('M07.hijack', { 3: 2, 4: 6, 5: 10, 6: 14, 7: 16, 8: 18, 10: 24, 12: 30, 13: 36, 14: 41, 15: 46, 16: 50, 17: 56, 18: 61, 19: 68 }, [10, 13, 14]), ...ATR('M07.hijack', { 22: 'train' }, [22])],
        outcomes: { clean: { flags: ['r4_cover_clean'] }, noticed: { flags: ['r4_cover_noticed'] }, tooClose: { flags: ['r4_cover_close'] } } },
      ...SAYS('M07.hijack', [23, 24]),
      clock('08:40', 'morning', 0),
      // (THE TAKING: Dana's phone, a white mask; Dana's one line (the silver lid); the chime and Ocampo far off under it)
      sayStep(PK('M07.taking', [1])[0]),
      TAUNT('m07-taking', 'M07.taking', [2, 3, 4, 5, 6, 8, 9, 10], { caller: 'w2', ruleN: 8, timer: 360, layers: ['chime', 'ocampo'] }),
      ...SAYS('M07.taking', PR('M07.taking', 11, 16)),
      rel({ doug: 2 }),
      ...streetScene('leash', 'M07.leash', { people: [HERO, 'mandi', 'doug'], at: 'fourth_mb' }),
      ...streetScene('replay', 'M07.replay', { people: [HERO, 'mandi'], at: 'fourth_mb' }),
      // (Doug's first lead, wrong on purpose: the Ferry Building in six minutes; the news has Hotel Guy there after)
      ...SAYS('M07.sixmin', [1, 2, 3, 4], { wait: false }),
      { type: 'goosechase', id: 'm07-goose', stops: [
        { id: 'sixmin', play: 'timed', lead: 'doug', wrong: true, to: '@ferry', name: 'the Ferry Building', secs: 360, news: 'the Ferry Building',
          objective: '**Drive** to the Ferry Building in six minutes', radio: [...PK('M07.sixmin', [5, 6]), ...RADIO('M07.sixmin', [7]), ...PK('M07.sixmin', [8]), ...RADIO('M07.sixmin', [9]), ...PK('M07.sixmin', [10, 11, 12])], after: PK('M07.sixmin', [13, 14]),
          card: false },
      ] },
      // (R3: Rocky drives the Kastell at the farmers' market; box it into the pile before the stalls; nobody is hit)
      { type: 'rampage', id: 'r3', anchor: 'embarcadero-ferry', act: 'ram', car: 'kastell', switchTo: false, crew: ['w2', 'duke'], playAs: 'jake', passenger: 'mandi', profile: 'jay', goal: 'protect', cap: 90,
        objective: '**Box** the black SUV in before the market stalls', barks: BARKS,
        lines: [...AT('M07.ram', { 1: 'rocky', 2: 'duke', 4: 'stalls' }), ...ATR('M07.ram', { 3: 0.4, 5: 2, 6: 6, 7: 10, 8: 14, 9: 18, 10: 22, 11: 26, 12: 30 }, [5])],
        outcomes: { boxed: { flags: ['r3_boxed'] }, through: { flags: ['r3_through'] } } },
      { type: 'card', id: 'r3-card', at: '@ferry', on: 'kerb', reveal: true, note: 'the cake box, the kitchen timer, the avocado' },
      ...SAYS('M07.ram', [13, 14, 15, 16, 17]),
      callStep('M07.lucy', 'lucy', { pickup: true }),
      clock('09:12', 'morning', 0),
      ...setScene('bakery', 'M07.park', { interior: 'bakery', people: [HERO, 'park', 'mandi'] }),
      rel({ park: 1 }),
      clock('10:30', 'overcast', 0),
      // (rule two on Polk: the anchor, Doug's lead, the three-way call; the coat in the window; then the women's Kastell up
      // Polk at the speed limit: hold alongside while Jenna films (polkClip); the car wash)
      ...SAYS('M07.polk', [1, 2]),
      TAUNT('m07-rule2', 'M07.polk', [3, 4, 5, 6, 7, 8, 9], { caller: 'w1', ruleN: 3 }),
      { type: 'rampage', id: 'm07-polk', anchor: 'polk-north', act: 'polk', car: 'kastell', switchTo: false, crew: ['w1', 'w2'], playAs: 'jake', passenger: 'mandi', profile: 'women', goal: 'record', cap: 120,
        objective: '**Hold** beside the black SUV while Jenna films it',
        record: { secs: 8, side: 'passenger', flag: 'polkClip', success: PK('M07.polk', [21, 22, 23]), fail: PK('M07.polk', [24]) },
        barks: { recHold: PK('M07.polk', [20]), recBreak: PK('M07.polk', [19]) },
        lines: [...AT('M07.polk', { 25: 'wash' }), ...AT('M07.polk', { 10: 1, 11: 6, 12: 9, 13: 13, 14: 15, 15: 17, 16: 21, 17: 24, 18: 40 })],
        outcomes: { filmed: { flags: ['m07_polk_filmed'] }, missed: { flags: ['m07_polk_missed'] } } },
      ...SAYS('M07.polk', [26, 27]),
      { type: 'card', id: 'polk-card', at: '@polk-block', on: 'ground', reveal: true, note: 'in the coat pocket on the car-wash belt' },
      // (Lombard: soft beds, motels; Doug's units "clearing the rooms" at an empty kerb)
      { type: 'ridealong', id: 'lombard', driver: HERO, car: 'lucy-sedan', passenger: 'mandi', from: '@polk-block', route: ['@lombard'], electric: true, driveOff: false,
        talk: TALK(PK('M07.lombard', [1, 2, 3, 4, 5])), objective: '**Drive** to the motels on Lombard St' },
      clock('18:30', 'golden', 0),
      TAUNT('m07-rule3', 'M07.rule3', PR('M07.rule3', 1, 8), { caller: 'w3', ruleN: 4, layers: ['piano-miss'] }),
      TAUNT('m07-rule3b', 'M07.rule3', [9, 10, 11], { caller: 'w1', layers: ['piano-miss'], extra: { ring: 1.2 } }),
      ...SAYS('M07.rule3', [12]), ...SAYS('M07.rule3', [13]), ...SAYS('M07.rule3', [14, 15, 16]),
      { type: 'ridealong', id: 'seacliff', driver: HERO, car: 'lucy-sedan', passenger: 'mandi', from: '@lombard', route: ['@glass-house'], electric: true, driveOff: false,
        talk: TALK(lines('M07.seacliff')), objective: '**Drive** to the glass house in Sea Cliff', checkpoint: true },
    ] });
}

// ── M08 · The Arrangement (rule three: he drinks what he's handed, knowing) ──
{
  const u = unit('M08'); CUR = u;
  const E = lines('M08.escape');
  mission('M08', { start: '@glass-house', verbs: ['fight'], stakes: 'Rule three. Drink what you\'re handed.', passLine: 'She goes. At the corner she says his plate out loud, once.',
    steps: [
      countdown(u),
      ...setScene('party', 'M08.reception', { interior: 'glass-house', people: [HERO, 'doug', 'price'], to: 5 }),
      { type: 'choice', prompt: 'Rule three', who: 'doug', timeout: 12, default: 0, options: [{ text: 'Drink it. For Dana.' }, { text: 'Drink it.' }] },
      ...setScene('toast', 'M08.reception', { interior: 'glass-house', people: [HERO, 'doug', 'price'], from: 5, first: false }),
      clock('20:30', 'dusk-bay', 0),
      { type: 'impair', level: 0.75, fade: 45 },
      ...setScene('terrace', 'M08.terrace', { interior: 'glass-house', people: [HERO, 'mercer', 'doug', 'price'] }),
      { type: 'search', at: '@glass-house', label: 'record on your phone', secs: 3, prop: false, objective: '**Record** what they are saying', checkpoint: true },
      ...setScene('door', 'M08.door', { interior: 'glass-house', people: [HERO, 'mercer'] }),
      { type: 'fight', enemies: ['mercer'], arena: '@glass-house', win: 'survive', timer: 25, rules: 'lesson', hp: 100, barks: lines('M08.fight').map((l, i) => ({ ...l, at: [1.5, 7.5, 14][i] ?? 18 + i * 3 })), objective: '**Survive** Mercer', why: 'Mercer caught him at the door.', sting: 'hit' },
      clock('21:08', 'blue-hour', 0),
      { type: 'robotaxi', id: 'escape', from: '@glass-house', to: '@ditch', voice: words('{WAYMO}'),
        chaser: 'Mercer', chaserCar: 'mercer-sedan', why: 'Mercer got the door open.', talk: TALK(E), objective: '**Escape** Mercer in the Waymo', checkpoint: true, sting: 'screech' },
      ...streetScene('ditch', 'M08.ditch', { people: [HERO, 'mandi', 'mercer'], at: 'ditch', sting: 'boom' }),
      { type: 'ridealong', id: 'getaway', driver: 'mandi', car: 'lucy-sedan', from: '@ditch', electric: true, route: ['@halcyon'], chaser: 'Mercer', chaserCar: 'mercer-sedan', heat: 2,
        why: 'Mercer caught up with you.', talk: TALK(lines('M08.getaway')), objective: '**Get** Jake to the Clift: you are Jenna at the wheel, Mercer on your bumper', checkpoint: true },
      { type: 'impair', level: 0.4, fade: 5 },
      ...streetScene('curb8', 'M08.curb', { people: [HERO, 'doug', 'mandi'], at: 'halcyon' }),
    ] });
}

// ── N4 · Night Four ──
{
  const u = unit('N4'); CUR = u;
  mission('N4', { start: '@halcyon', stakes: 'He has lost three hours.', passLine: 'The ritual does not happen at all tonight.',
    steps: [
      countdown(u), { type: 'impair', level: 0.9, fade: 2 },
      ...setScene('lobby4', 'N4.ritual', { interior: 'hotel-lobby', people: [HERO, 'ocampo'], from: 0, to: 3 }),
      ...setScene('hall4', 'N4.ritual', { interior: 'hotel-corridor', people: [HERO, 'doug'], from: 3 }),
      ritual(u, 'all', {}, { visitor: 'doug' }),
      { type: 'impair', level: 0 },
    ] });
}

// ── M09 · A Wanted Man (R5, the Hyde Street Jump, rule five: the puzzle call, rule six: the laundromat) ──
{
  const u = unit('M09'); CUR = u;
  const N = lines('M09.note');
  mission('M09', { vehicle: 'lucy-sedan', start: '@halcyon', stakes: 'Forty-one missed calls. The video is gone. And a tray he didn\'t order.', passLine: 'Laundry.',
    steps: [
      dayCard(u), countdown(u),
      { type: 'explore', interior: 'hotel-room', objective: '**Read** the note, then lift the lid', items: [{ id: 'note', label: 'the note', say: N[0], need: true }, { id: 'phone', label: 'the phone', say: N[1], need: true },
        { id: 'tray', label: 'the room-service tray', say: N[2], need: true }, { id: 'lid', label: 'the silver lid', say: N[3], need: true }] },
      { type: 'card', id: 'tray-card', at: '@halcyon', on: 'ground', reveal: true, note: 'under the silver lid on his own room-service tray' },
      { type: 'favor', newsReplay: true, title: 'BREAKING', line: 'Viral hotel guest linked to string of incidents',
        extra: [{ label: 'Swinging at an off-duty officer at a private reception, then falling into a car', where: 'Broadway', filmedBy: 'a guest at the reception' }] },
      ...setScene('news', 'M09.news', { interior: 'hotel-room', people: [HERO] }),
      { type: 'feed', title: 'Thirteen years. Do not disturb.', views: '9.8M', comments: FEED_TURNED, every: 1.2 },
      callStep('M09.doug', 'doug', { pickup: true }),
      callStep('M09.park', 'park', { pickup: true }),
      { type: 'ridealong', id: 'clinic', driver: 'mandi', car: 'lucy-sedan', electric: true, route: ['@post-clinic'], talk: TALK(lines('M09.post')), objective: '**Take** Jake to the clinic on Post Street: you are Jenna' },
      { type: 'search', at: '@post-clinic', label: 'give blood', secs: 3, prop: false, objective: '**Give blood** at the clinic', checkpoint: true },
      clock('10:15', 'overcast', 0),
      // (R5: the women hitting for themselves, the ATM on a chain; Jake wanted (HEAT); Doug's coupe the third car, hunting Jake)
      ...SAYS('M09.atm', [1]),
      { type: 'rampage', id: 'r5', anchor: 'larkin-geary', act: 'atm', car: 'kastell', switchTo: false, crew: ['w2', 'duke', 'kessler'], playAs: 'jake', passenger: 'mandi', gunner: 'mandi', goal: 'intercept', heat: true, cap: 120,
        objective: '**Stop** the black SUV with the ATM: the police are after you too', barks: BARKS,
        lines: [...AT('M09.atm', { 2: 'chain', 3: 'rip' }), ...ATR('M09.atm', { 4: 1, 5: 4, 6: 7, 7: 11, 8: 15, 9: 19, 10: 22, 11: 28, 12: 32, 13: 36, 14: 44 }, [6, 8, 10, 14])],
        outcomes: { stopped: { flags: ['r5_stopped'] }, escaped: { flags: ['r5_escaped'] } } },
      ...SAYS('M09.atm', [15]), ...SAYS('M09.atm', [16, 17]),
      { type: 'voicemail', who: 'w1', text: lines('M09.rule4')[0].text, secs: 5, time: '10:58' },
      { type: 'ridealong', id: 'market', driver: 'mandi', car: 'lucy-sedan', electric: true, route: ['@reyes-market'], talk: TALK(lines('M09.tomarket')), objective: '**Take** Jake back to Reyes Market: you are Jenna' },
      ...streetScene('florist', 'M09.market', { people: [HERO, 'mandi', 'rosa'] }),
      { type: 'time', at: 'D5 11:40', blend: 0, sky: 'storm', fog: 'marine', light: 'fog-overcast' },
      // (THE HYDE STREET JUMP: Rocky drives the Kastell; it is wrecked at the bottom, no fire; Jay's blue coupe takes her)
      { type: 'ridealong', id: 'hyde', driver: HERO, car: 'lucy-sedan', passenger: 'mandi', from: '@reyes-market', electric: true, driveOff: false,
        route: ['@hyde-union', '@hyde-filbert', '@port-gate'], chaser: 'The Goon Squad', chaserCar: 'gray-van', chaserCars: ['gray-van', 'goon-car', 'goon-car'], chaserCount: 3, heat: 2, lose: false,
        setpiece: 'hyde-jump', gunner: { max: 16, every: 2.4, barks: GUNNER_BARKS }, why: 'The Goon Squad boxed you in.', checkpoint: true, sting: 'screech',
        talk: TALK(lines('M09.jump')).map((l) => ({ ...l, ...(JUMP_AT[l.text] ? { after: JUMP_AT[l.text] } : {}), ...(/^Don't say "we"/.test(l.text) ? { screen: 'Partner access · Office of the Chief · Live' } : {}), ...(/^Ask him after/.test(l.text) ? { shoot: true } : {}) })),
        during: [{ ...callStep('M09.navarro', 'lucy'), auto: true, on: 'screen' }],
        objective: '**Chase** the van up Hyde St: boost over the top at Filbert' },
      ...streetScene('fuse', 'M09.fuse', { people: [HERO, 'mandi'], at: 'port-gate' }),
      clock('12:05', 'overcast', 0),
      // (rule five: the puzzle call; the replay's chips (the chime: BRANCH A, Ocampo, the register, the live-screen deadline;
      // missed: BRANCH B); Doug says Pier Fourteen, Dana says Fourteenth and Mission; then the laundromat's trap)
      { type: 'goosechase', id: 'm09-goose', stops: [
        { id: 'puzzle', play: 'puzzle', lead: 'dana', drive: false, radio: [], card: false,
          puzzle: { prompt: 'Where is she?', timeout: 20,
            taunt: { ...TAUNT('m09-rule5', 'M09.puzzle', [1, 2, 3, 4, 5, 6], { caller: 'w1' }), type: undefined, id: undefined },
            replay: { words: ['fourteen', 'weeks', 'thirteen', 'years', 'counting'], need: ['fourteen', 'thirteen'], secs: 9 },
            after: [...PK('M09.puzzle', [7, 8, 9]), ...PK('M09.puzzle', PR('M09.puzzle', 10, 13)), ...RADIO('M09.puzzle', [14]), ...PK('M09.puzzle', [15]), ...RADIO('M09.puzzle', [16]), ...PK('M09.puzzle', [17, 18, 19])],
            branch: {
              A: [...PK('M09.puzzle', [20, 21, 22, 23]), ...PK('M09.puzzle', [24], { phone: true }), { register: { text: '1413 · MEGA CORP BLOCK · VIP · PRIVACY REQUESTED', secs: 3.2 } }, ...PK('M09.puzzle', [25], { phone: true }), ...PK('M09.puzzle', [26]),
                { taunt: { ...TAUNT('m09-rule5b', 'M09.puzzle', [27, 28, 29], { caller: 'w1', layers: ['none'] }), type: undefined, id: undefined, ring: 1.4 } },
                { deadline: { secs: 720, flag: 'live_screen_late' } }, ...PK('M09.puzzle', [30, 31, 32])],
              B: PK('M09.puzzle', [33, 34]),
            },
            join: PK('M09.puzzle', [35, 36, 37, 38]),
            options: [{ text: 'Pier Fourteen', to: '@pier24', from: 'doug' }, { text: 'Fourteenth and Mission', to: '@mission_14', from: 'dana' }] } },
        { id: 'laundromat', play: 'fight', lead: 'dana', to: '@mission_14', name: 'Fourteenth and Mission', objective: '**Drive** to Fourteenth and Mission, under the freeway',
          radio: PK('M09.tomission', [1, 2, 3, 4, 5, 6, 9]), tauntAt: 'before',
          byBranch: {
            A: { radio: PK('M09.tomission', [1, 2, 3, 4, 5, 6, 7, 8]), taunt: { ...TAUNT('m09-rule6a', 'M09.laundromat', [1, 2, 4, 5], { caller: 'w1', layers: ['none'] }), type: undefined, id: undefined } },
            B: { taunt: { ...TAUNT('m09-rule6b', 'M09.laundromat', [1, 2, 3, 5], { caller: 'w1', layers: ['none'] }), type: undefined, id: undefined } },
          },
          fight: { enemies: ['duke'], arena: '@mission_14', win: 'survive', timer: 40, hp: 100, objective: '**Lose slowly**', why: 'Duke caught him at the dryers.',
            barks: PK('M09.laundromat', PR('M09.laundromat', 6, 13)).map((l, i) => ({ ...l, at: 1 + i * 4 })) },
          card: { reveal: true }, after: PK('M09.laundromat', PR('M09.laundromat', 14, 19)) },
      ] },
      TAUNT('m09-dana', 'M09.laundromat', [20, 21, 22], { caller: 'w1', layers: ['chime'] }),
      ...SAYS('M09.laundromat', [23, 24]),
    ] });
}

// ── M10 · The Men Behind the Badge (D6: the Chief leans on Doug; Jay's yard; Mercer under the bridge; the fog) ──
{
  const u = unit('M10'); CUR = u;
  const MC = lines('M10.mercer');
  mission('M10', { start: '@noodle-counter', stakes: 'Weather doesn\'t make the front page, son.', passLine: 'To bed, Doug.',
    steps: [
      countdown(u),
      ...setScene('hoang', 'M10.hoang', { interior: 'noodle-counter', people: ['doug', 'hoang'] }),
      clock('17:10', 'fog-evening', 0),
      ...setScene('yard10', 'M10.yard', { interior: 'car-garage', people: ['doug', 'boyd'] }),
      clock('19:00', 'fog-evening', 0),
      ...setScene('scheme', 'M10.scheme', { interior: 'flower-shop', people: [HERO, 'park', 'rosa', 'mandi'] }),
      ...streetScene('ruiz', 'M10.ruiz', { people: [HERO, 'ruiz'] }),
      rel({ ruiz: 2 }),
      clock('22:24', 'night-fog', 0),
      { type: 'call', who: 'mercer', ring: 6, lines: MC.slice(0, 4), pickup: true },
      { type: 'call', who: 'park', outgoing: true, lines: MC.slice(4) },
      callStep('M10.navarro', 'lucy', { pickup: true }),
      { type: 'ridealong', id: 'bridge', driver: HERO, car: 'lucy-sedan', from: '@reyes-market', electric: true, driveOff: false, route: ['@bridge-lot'], talk: TALK(lines('M10.alone')),
        objective: '**Take** Jenna\'s car to the lot under the bridge, alone', checkpoint: true },
      clock('22:45', 'fog-sodium', 0),
      ...streetScene('lot', 'M10.bridge', { people: [HERO, 'mercer'], from: 0, to: 5, keep: true }),
      { type: 'search', at: '@bridge-lot', label: 'start recording', secs: 2, prop: false, objective: '**Hide** behind the seawall and record', checkpoint: true },
      ...streetScene('shot', 'M10.bridge', { people: [HERO, 'mercer', 'doug', 'ruiz'], from: 5, first: false, sting: undefined }),
      rel({ doug: -5 }),
      // (the fog: Kessler's van, then Jay's blue coupe with three masks in the back; Doug on the radio sends him to Hunters
      // Point; Jake hangs up on him for the first time)
      { type: 'ridealong', id: 'fog', driver: HERO, car: 'mercer-sedan', from: '@bridge-lot', route: ['@dump-spot'], chaser: 'Kessler', chaserCar: 'goon-car', chaserCars: ['gray-van', 'goon-car'], chaserCount: 2, heat: 2,
        why: 'Kessler boxed you in.', talk: TALK(lines('M10.fog')), objective: '**Lose** them in the fog: get clear of the Presidio', checkpoint: true, sting: 'screech' },
    ] });
  const shot = M.M10.steps.find((s) => s.type === 'cutscene' && s.id === 'shot');
  if (shot) shot.sting = 'boom';
}

// ── N5 · Night Five (END OF ACT II: the chime, twice) ──
{
  const u = unit('N5'); CUR = u;
  const R = lines('N5.ritual');
  mission('N5', { start: '@night-stop', stakes: 'Salt and rust on his hands.', passLine: 'Fourteen-thirteen.',
    steps: [
      countdown(u),
      clock('02:00', '2am', 0),
      sayStep(R[0], { wait: false }),
      ritual(u, 'countdown', {
        lobby: setScene('lobby5', 'N5.ritual', { interior: 'hotel-lobby', people: [HERO, 'ocampo'], from: 1, to: 2 }),
        room: [{ type: 'explore', interior: 'hotel-room', objective: '**Chain** the door and hide the recording', items: [{ id: 'chain', label: 'the door chain', need: true }, { id: 'console', label: words('the {PS5}'), say: R[2], need: true }] }],
        countdown: [{ type: 'countdown', at: '43:00:00', glance: 6 }],
        window: [clock('05:20', 'dawn', 30)] }, {}),
      callStep('N5.mandi', 'mandi', { pickup: true }),
      ...setScene('lucy5', 'N5.lucy', { interior: 'office', people: ['lucy'] }),
      clock('05:40', 'dawn', 0),
      { type: 'wallchime', id: 'n5-chime', time: '05:40', day: 6, who: 'w1', lines: PK('N5.chime', PR('N5.chime', 1, 8)), at: 2.2, after: PK('N5.chime', [9]), black: true },
    ] });
}

// (C4, the lead: 1413 at the clock's 06:15, the pre-dawn: no set light given, so the room's own phase (Mog City setkit.js
// phaseOf 'dawn': a cool blue-to-rose sky in the curtains' seam, the warm practicals inside) lights it)
const dawn1413 = (c) => (c && c.set ? { ...c, set: (({ light, ...rest }) => rest)(c.set) } : c);
// (C4, the lead: the women's entrance SEEN: the Kastell out of the yard's dark, headlamps on, the three of them in their
// look behind the glass (Mog City debut.js: the `kastell` step parks it with the crew seated and lit), each one's line on
// a close of her through the windshield, then the car pulls away before the avocado)
function kastellDebut(steps) {
  // (each woman through the windshield from outside, the bonnet low in the frame: Whiteout at the wheel, Rocky beside her;
  // Stitch in the back seen between the two front heads, the three in one frame)
  const LENS = {
    w1: { cam: { rel: 'w1', fwd: 2.7, right: -0.35, up: 0.12 }, look: { rel: 'w1', up: -0.05 }, fov: 30 },
    w2: { cam: { rel: 'w2', fwd: 2.7, right: 0.35, up: 0.12 }, look: { rel: 'w2', up: -0.05 }, fov: 30 },
    w3: { cam: { rel: 'w1', fwd: 3.4, right: 0.55, up: 0.4 }, look: { rel: 'w3', up: -0.05 }, fov: 34 },
  };
  const ID = { Whiteout: 'w1', Rocky: 'w2', Stitch: 'w3' }, who = (sh) => (LENS[sh.say] ? sh.say : ID[(sh.sub || [])[0]] || null);
  const out = steps.map((st) => (st.type === 'cutscene' ? { ...st, shots: st.shots.map((sh) => (who(sh) ? (({ at, frame, on, cam, look, fov, ...r }) => ({ ...r, ...LENS[who(sh)] }))(sh) : sh)) } : st));
  // (Duke stood level with Jake on his left, never behind Jenna on the two-shot's line: he read as standing inside her)
  for (let i = 0; i < out.length; i++) if (out[i].type === 'npc' && out[i].who === 'duke' && out[i].at?.rel === 'player') out[i] = { ...out[i], at: { rel: 'player', right: -4.2, fwd: 0.6 } };
  const first = out.findIndex((st) => st.type === 'cutscene'), last = out.map((st) => st.type).lastIndexOf('cutscene');
  out.splice(last + 1, 0, { type: 'kastell', id: 'debut-car-off', leave: true, secs: 4 });
  out.splice(first, 0, { type: 'kastell', id: 'debut-car', crew: ['w1', 'w2', 'w3'], at: { rel: 'player', fwd: 13, right: 3.2 } });
  return out;
}

// ── M11 · No More Passenger Seat ──
{
  const u = unit('M11'); CUR = u;
  const RN = lines('M11.rain');
  mission('M11', { vehicle: 'jensen-car', start: '@halcyon', verbs: ['fight', 'drive'], stakes: 'Six o\'clock. Bring a pen.', passLine: "I said 'he drew' once. I'm not saying it again.",
    steps: [
      dayCard(u), countdown(u),
      // (Story v2, C4: the rescue from 1413 opens Act III. Ocampo's master key; Jake and Jenna next door; Doug's task force
      // "on a tip", the women unmasked on camera, his cover holding; Dana's whisper; Park takes her phone)
      ...setScene('key', 'M11.key', { interior: 'hotel-lobby', people: [HERO, 'ocampo', 'mandi'] }),
      { type: 'search', at: '@halcyon', label: 'push the room-service cart to 1413', secs: 2.5, prop: false, objective: '**Take** the room-service cart up to 1413', checkpoint: true },
      ...setScene('next', 'M11.next', { interior: 'room-1413', people: [HERO, 'mandi', 'dana', 'w1', 'w2', 'w3'] }).map(dawn1413),
      // (the capture: each woman's face revealed on the shot of her own line after Doug pulls the balaclava off)
      ...setScene('raid', 'M11.raid', { interior: 'room-1413', people: [HERO, 'doug', 'mandi', 'dana', 'w1', 'w2', 'w3'], sting: 'hit' }).map(dawn1413).map((c) => ({ ...c,
        shots: c.shots.map((sh) => { const un = { 'Channel Nine. Of course.': 'w1', 'See you round, Jenna.': 'w2', 'See you around, Jenna.': 'w2', "Her phone. I didn't delete it.": 'w3' }[sh.line]; return un ? { ...sh, act: [{ who: un, unmask: true }] } : sh; }) })),
      { type: 'card', id: 'm11-card', at: '@halcyon', on: 'ground', reveal: true, note: 'the avocado on the silver lid, left on the cart in the corridor' },
      // (C4, the lead: the kerb at dawn read as flat cream shapes over black; staged in the Clift's lobby, at the doors)
      ...setScene('curb11', 'M11.curb', { interior: 'hotel-lobby', people: [HERO, 'park', 'dana', 'mandi'] }).map(dawn1413),
      rel({ dana: 2, park: 1 }),
      clock('08:00', 'rain-morning', 0),
      callStep('M11.offer', 'doug', { pickup: true }),
      { type: 'robotaxi', id: 'to-park', from: '@halcyon', to: '@park-office', talk: TALK(lines('M11.taxi')), objective: "**Take** the Waymo to Park's office" },
      clock('11:00', 'rain', 0),
      ...setScene('watch', 'M11.watch', { interior: 'office', people: [HERO, 'park'] }),
      clock('17:50', 'rain-dusk', 0),
      // (Goonstown, the owner 2 Dec: no walk to the meeting. Jensen Wong hands Jake the purple supercar in his garage under
      // the Mega Corp tower, and Jake drives it to Market St)
      ...setScene('keys', 'M11.jensen', { interior: 'car-garage', people: [HERO, 'jensen'] }),
      { type: 'place', at: '@emb_mission' },
      { type: 'drive', to: '@market-st', radius: 14, objective: '**Drive** the purple supercar to the meeting on Market St' },
      ...streetScene('grab', 'M11.grab', { people: [HERO, 'kessler'] }),
      // (Det. Doug's own car from Mission 10 on: the coupe)
      { type: 'ridealong', id: 'last', driver: 'doug', car: 'doug-coupe', rain: true, route: ['@market-st', '@larkin_eddy', '@civiccenter', '@under280', '@body-shop'], talk: TALK(lines('M11.ride')),
        objective: '**Take** the coupe to the body shop', checkpoint: true },
      ...setScene('shop', 'M11.shop', { interior: 'body-shop', people: [HERO, 'doug', 'auntie', 'sal', 'junie'] }),
      { type: 'fight', enemies: ['sal'], arena: '@body-shop', win: 'survive', timer: 12, rules: 'lesson', hp: 100, barks: lines('M11.struggle').map((l, i) => ({ ...l, at: [1, 6][i] ?? 9 })), objective: '**Struggle**', why: 'Sal walked him into the paint booth.' },
      ...setScene('booth', 'M11.booth', { interior: 'paint-booth', people: [HERO, 'junie', 'auntie', 'sal'] }),
      ...streetScene('rain1', 'M11.rain', { people: [HERO, 'kessler', 'boyd'], from: 0, to: 2, keep: true }),
      { type: 'fight', enemies: ['kessler', 'boyd'], arena: '@body-shop', win: 'survive', timer: 30, rules: 'full', hp: 70, barks: lines('M11.rainfight').map((l, i) => ({ ...l, at: [1.2, 5.5, 8.5][i] ?? 10 + i * 3 })), objective: '**Survive** until help comes', why: 'They came for him in the rain.', sting: 'hit', checkpoint: true },
      ...streetScene('ruiz11', 'M11.rain', { people: [HERO, 'ruiz', 'kessler', 'boyd'], from: 2, first: false }),
      rel({ ruiz: 3, doug: -5 }),
    ] });
  void RN;
}

// ── M12 · The Call ──
{
  const u = unit('M12'); CUR = u;
  mission('M12', { start: '@body-shop', stakes: 'Dana is not answering. She is done waiting in rooms.', passLine: 'It waited for me the whole time.',
    steps: [
      countdown(u),
      callStep('M12.missing', 'park', { pickup: true }),
      { type: 'ridealong', id: 'chase', driver: 'ruiz', car: 'ruiz-car', rain: true, chaser: "Doug's last car", chaserCar: 'doug-sedan', chaserCars: ['doug-sedan', 'goon-blue'], chaserCount: 2, why: "Doug's last car boxed you in.",
        route: ['@third_16', '@folsom_2nd', '@sixth_folsom', '@octavia', '@city-hall'], talk: TALK(lines('M12.chase')), objective: "**Lose** Doug's last car: get to City Hall", checkpoint: true, sting: 'siren',
        during: [{ ...callStep('M12.dana', 'dana'), at: 44, pickup: true }] },
      ...streetScene('stock', 'M12.stock', { people: [HERO, 'park', 'dana', 'ruiz'] }),
      rel({ dana: 2, park: 2, ruiz: 1 }),
    ] });
}

// ── N6 · Night Six ──
{
  const u = unit('N6'); CUR = u;
  mission('N6', { start: '@halcyon', stakes: 'Nobody goes back to the hotel on the news.', passLine: 'The call comes from Doug, not Dana.',
    steps: [
      countdown(u),
      callStep('N6.ritual', 'park', { to: 1, pickup: true }),
      ritual(u, 'call', {
        room: setScene('hall6', 'N6.ritual', { interior: 'hotel-corridor', people: [HERO, 'ruiz'], from: 1, to: 5 }),
        call: [{ type: 'call', who: 'doug', ring: 6, lines: lines('N6.ritual', 5), pickup: true, role: 'the room phone' }] }, { visitor: 'ruiz', caller: 'doug' }),
    ] });
}

// ── M13 · The City Doesn't Belong to You ──
{
  const u = unit('M13'); CUR = u;
  mission('M13', { vehicle: 'jensen-car', start: '@halcyon', verbs: ['fight', 'drive'], stakes: 'Price signs at eight, in front of cameras.', passLine: 'Ask me in thirteen years.',
    steps: [
      dayCard(u), countdown(u),
      ...setScene('morning', 'M13.morning', { interior: 'hotel-room', people: [HERO] }),
      ...setScene('partners', 'M13.partners', { interior: 'office-car', people: ['doug'] }),
      clock('11:00', 'hard-day', 0),
      ...setScene('bill', 'M13.falls', { interior: 'noodle-counter', people: ['hoang', 'doug'] }),
      clock('13:00', 'hard-day', 0),
      // (Goonstown: Jake at the wheel of the purple supercar, not the Waymo)
      { type: 'place', at: '@halcyon' },
      { type: 'drive', to: '@park-office', radius: 14, objective: '**Drive** the purple supercar to meet Dana and Park' },
      ...setScene('table', 'M13.table', { interior: 'office', people: [HERO, 'dana', 'park'] }),
      clock('16:00', 'afternoon-hard', 0),
      ...setScene('footage', 'M13.footage', { interior: 'office', people: [HERO, 'park', 'dana'], to: 4 }),
      // (C4, the lead: Stitch's flip is SEEN: her call from the holding cell, the station's interview room, unmasked, on
      // the phone; Park's side heard on the line)
      ...setScene('cell13', 'M13.footage', { interior: 'station', people: ['w3'], from: 4 }).map((c) => (c.set ? { ...c, set: { ...c.set, people: c.set.people.map((p) => (p.who === 'w3' ? { ...p, pose: 'phone', prop: 'phone', at: [0, 0.6], face: 0 } : p)) } } : c)),
      clock('18:00', 'golden-hard', 0),
      { type: 'ridealong', id: 'raid', driver: 'ruiz', car: 'ruiz-car', route: ['@emb_bryant', '@mission_rock', '@third_16', '@cold-storage'], talk: TALK(lines('M13.raid')), objective: '**Take** the patrol car to the waterfront', sting: 'siren' },
      // (BRIEF 4c: the rescue. Jake goes in alone, with what he knows: the truck's cold, the robotaxis, Doug's knock, a game player's map)
      clock('19:20', 'golden-hard', 0),
      ...streetScene('dock', 'M13.dock', { people: [HERO, 'ruiz'] }),
      { type: 'search', at: '@cold-storage', label: 'book four robotaxis to the gate', secs: 3, prop: false, objective: '**Block** the gate: four robotaxis', checkpoint: true },
      // (Goonstown C3: Mandi's Act III: the dock, Duke's round two and Rocky, her match; she sends Jake to the door)
      ...streetScene('rocky', 'M13.rocky', { people: [HERO, 'mandi', 'duke', 'w2'], sting: 'hit' }),
      ...streetScene('door', 'M13.door', { people: [HERO, 'ruiz'], to: 7 }),
      ...streetScene('door2', 'M13.door', { people: [HERO], from: 7, at: 'cold-side-door' }),
      ...setScene('floor', 'M13.victor', { interior: 'cold-storage', people: [HERO], to: 1 }),
      { type: 'search', at: '@cold-storage', label: 'find the office, up by the stairs', secs: 3, prop: false, objective: '**Find** the office over the floor' },
      ...setScene('victor13', 'M13.victor', { interior: 'cold-storage', people: [HERO, 'victor'], from: 1 }),
      { type: 'search', at: '@cold-storage', label: 'lift Victor', secs: 3, prop: false, objective: '**Lift** Victor' },
      ...setScene('carry', 'M13.carry', { interior: 'cold-storage', people: [HERO, 'victor'], to: 2, first: false }),
      { type: 'npc', who: 'doug', at: { rel: 'player', right: 0, fwd: 20 } },
      ...streetScene('dock2', 'M13.carry', { people: [HERO, 'mandi', 'ruiz', 'victor'], from: 2, at: 'cold-side-door' }),
      { type: 'npc', who: 'doug', remove: 'doug' },
      clock('19:50', 'violent-dusk', 0),
      ...streetScene('edge', 'M13.edge', { people: [HERO, 'doug'], keep: true }),
      { type: 'fight', enemies: ['doug'], arena: '@water-edge', win: 'ko-all', rules: 'full', hp: 70, climax: true, barks: lines('M13.fight').map((l, i) => ({ ...l, at: [0.6, 5, 10, 15, 21, 27][i] ?? 30 + i * 5 })), objective: '**Defeat Doug** without killing him', why: 'Doug was the stronger man. Jake has to last.', checkpoint: true, sting: 'hit' },
      ...streetScene('knees', 'M13.knees', { people: [HERO, 'doug', 'park', 'ruiz', 'dana'], first: false }),
      rel({ dana: 2 }),
    ] });
  // (Goonstown: no walk left in it, the owner 2 Dec; the dock2 scene is played at the side door, the edge at the water)
}

// ── M14 · Hotel Week ──
{
  const u = unit('M14'); CUR = u;
  const D = byId('M14.drive'), DL = lines('M14.drive').filter((l) => l.who === 'victor'), JL = lines('M14.drive').filter((l) => l.who === 'mandi');
  // (Goonstown: Act III's car legs in the purple supercar)
  mission('M14', { vehicle: 'jensen-car', start: '@jake-house', verbs: ['drive'], stakes: 'Fifty-eight minutes.', passLine: 'Each one is only a place again.',
    steps: [
      countdown(u),
      ...setScene('home14', 'M14.home', { interior: 'kitchen', people: [HERO, 'dana'] }),
      { type: 'drive', to: '@corner-grocery', radius: 10, objective: '**Drive** to the grocery on Valencia Street' },
      { type: 'search', at: '@corner-grocery', label: 'buy broccoli and avocados', secs: 2.5, prop: 'crate', objective: '**Buy** the vegetables' },
      { type: 'drive', to: '@jake-house', radius: 10, objective: '**Double back** home' },
      ...setScene('counter', 'M14.counter', { interior: 'kitchen', people: [HERO, 'dana'] }),
      clock('23:20', 'clear-night', 0),
      // (Story v2, S12: Jenna at the market's grille turns round and smiles)
      ...JL.map((l) => sayStep(l, { wait: false })),
      { type: 'drive', to: ['@reyes-market', '@city-hall', '@emb_mission', '@halcyon'], radius: 14, objective: words('**Drive** to {CLIFT}'), bonus: 0,
        during: [{ type: 'voicemail', at: 30, who: 'victor', text: DL[0].text, secs: 6 }, { type: 'dm', at: 70, from: 'park', text: "Statement typed. It's five lines long.", secs: 6 }] },
    ] });
  void D;
}

// ── N7 · Night Seven ──
{
  const u = unit('N7'); CUR = u;
  mission('N7', { start: '@halcyon', stakes: 'Four minutes.', passLine: 'He waited thirteen years. He spent a week living it.',
    steps: [
      countdown(u),
      ritual(u, 'none', {
        lobby: setScene('lobby7', 'N7.ritual', { interior: 'hotel-lobby', people: [HERO, 'ocampo'], from: 0, to: 3 }),
        room: [{ type: 'feed', title: 'Thirteen years. Do not disturb.', views: '14M', comments: FEED_ASKING, every: 1.2 }],
        call: [callStep('N7.ritual', 'dana', { from: 3, pickup: true })] }, { caller: 'dana' }),
      { type: 'cutscene', id: 'zero', set: setOf('hotel-room', 'clear-night', [HERO]), shots: [
        { cam: { rel: HERO, right: 1.2, up: 0.5, fwd: 2.0 }, look: { rel: HERO }, fov: 40, dur: 3, caption: '00:00:03' },
        { cam: { rel: HERO, right: 0.4, up: 0.1, fwd: 1.2 }, look: { rel: HERO }, fov: 34, dur: 1.2, caption: '00:00:02' },
        { cam: { rel: HERO, right: 0.2, up: 0.05, fwd: 1.0 }, look: { rel: HERO }, fov: 30, dur: 1.2, caption: '00:00:01' },
        { cam: { rel: HERO, right: -0.3, up: 0.05, fwd: 1.1 }, look: { rel: HERO }, fov: 30, dur: 6, warm: true },
      ] },
      // (the owner, 2 Dec: whoever beats Goonstown knows there is more coming: after the last scene a beat of black, then
      // TO BE CONTINUED... in the title's violet chrome (Mog City cinegrade.js styles the cards), held, then the credits)
      { type: 'wait', secs: 1.2 },
      { type: 'transition', text: 'TO BE CONTINUED...', secs: 4, sting: 'whoosh' },
      { type: 'actEnd', title: 'GOONSTOWN', heading: words('He waited 13 years to play {GTA}. He spent a week living it.'),
        story: ['Doug is in custody. Price was detained at his own signing. Victor reopens on Saturday, and his book is in evidence.', 'The case will run for years. The countdown reached zero with Jake in Room 1412, laughing.'],
        stats: [{ label: 'Nights', value: '7' }, { label: 'Favors filmed', value: String(FAVORS.length) }, { label: 'Made it with', value: '4 minutes' }, { label: 'Waited', value: '13 years' }] },
    ] });
}

// ── acts ──
const ACTS = [
  { id: 'act-1', name: 'ACT I · THE RIDE', missions: ['M01', 'M02', 'N1', 'M03', 'M04', 'N2'],
    end: { title: 'END OF ACT I', heading: 'THE PASSENGER SEAT', story: ['Jake watched a man shot over a produce counter, and rode for two days beside the officer who answered the call.', 'Every favor he did for Doug was filmed by a stranger.'],
      stats: [{ label: 'Countdown', value: '121:00:00' }, { label: 'Favors', value: '5' }], cliff: { kicker: 'DAY TWO · 11:00 PM', text: 'IT WAS ONE STORY.', sub: 'The robbery, the lunch and the bag in the trunk.' } } },
  { id: 'act-2', name: 'ACT II · THE ARRANGEMENT', missions: ['M05', 'M06', 'N3', 'M07', 'M08', 'N4', 'M09', 'M10', 'N5'],
    end: { title: 'END OF ACT II', heading: 'THE PRICE OF KNOWING', story: ['The internet\'s favorite hotel guest is its favorite suspect. Victor is missing.', 'Under the bridge, Doug waited for the foghorn.'],
      stats: [{ label: 'Countdown', value: '46:00:00' }, { label: 'Copies of the video left', value: '1' }], cliff: { kicker: 'DAY SIX · 2:00 AM', text: 'A DEADLINE.', sub: 'The countdown has stopped being a treat.' } } },
  { id: 'act-3', name: 'ACT III · CHECKOUT', missions: ['M11', 'M12', 'N6', 'M13', 'M14', 'N7'] },
];
const acts = ACTS.map((a) => ({ id: a.id, name: a.name, missions: a.missions.map((id) => M[id]), ...(a.end ? { end: a.end } : {}) }));
// (each mission's next is the one after it: the campaign's order)
const order = ACTS.flatMap((a) => a.missions);
order.forEach((id, i) => { if (order[i + 1]) M[id].next = order[i + 1]; });
// (undefined fields out)
const clean = (v) => (Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)])) : v);

const pack = clean({
  storykit: 2, id: 'hotel-week', title: 'Goonstown', kicker: 'YAY AREA, CA', tagline: words('He waited 13 years to play {GTA}. He spent a week living it.'),
  credits: { lines: [
    'Every person, company and officer in this story is invented. The task force, the security contractor and every business are fictional.',
    'Jake is a stylised original model, made with the permission of the man who inspired him.',
    'GTA VI, PlayStation, Waymo and the Clift Royal Sonesta are named with permission. No GTA VI gameplay, footage or artwork is shown.',
    'The story and its events are fiction. San Francisco is real.',
  ], cast: [
    { name: 'Jake', role: 'Hotel Guy' }, { name: 'Dana', role: 'his wife' }, { name: 'Det. Doug', role: 'a friend of the city' },
    { name: 'Victor Reyes', role: 'Reyes Market' }, { name: 'Inspector Elena Park', role: 'investigator' }, { name: 'Officer Mateo Ruiz', role: 'a young officer' },
    { name: 'Ray Mercer', role: 'task force' }, { name: 'Nolan Price', role: 'a safer San Francisco' }, { name: 'Auntie', role: 'the body shop' },
    { name: 'Junie', role: 'a fan' }, { name: 'Sal', role: 'the body shop' }, { name: 'Mr. Hoang', role: 'the noodle counter' },
    { name: 'Rosa', role: 'the flower shop' }, { name: 'Mr. Ocampo', role: 'the night desk' }, { name: 'Jensen Wong', role: 'Mega Corp' }] },
  calls: { ringOut: 'decline', style: 'fold' },
  look: 'cinematic',
  base: { engine: 'mogcity-1', city: 'sf', cityBuild: 'sf-mogcity-1' },
  dressing: { time: 'golden', season: 'summer', weather: 'clear', holiday: [], nightWeather: 'mist' },
  hero: HERO, ride: 'jakes-car', opening,
  clock: { unlock: 'D7 24:00', start: '160:00:00', sunrise: '05:48', sunset: '20:35' },
  hud: { calm: true, meters: ['doug', 'dana', 'park', 'ruiz'].map((id) => ({ id, label: id.toUpperCase(), kind: 'hidden', start: id === 'dana' ? 5 : 0, min: -20, max: 20 })) },
  // (Goonstown, the owner 2 Dec: every cutscene in the dark underworld grade, and no walking anywhere: Mog City cinegrade.js, runner.js)
  cine: { drift: 'push', room: true, grade: 'underworld', noWalk: true },
  places, cast, vehicles, acts,
  licensed: LICENSED,
});
writeFileSync(OUT, JSON.stringify(pack, null, 1) + '\n');
console.log('wrote', OUT, JSON.stringify(pack).length, 'bytes,', order.length, 'missions');
