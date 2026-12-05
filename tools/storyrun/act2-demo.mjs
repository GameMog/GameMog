#!/usr/bin/env node
// Goonstown Story V2.2: the ACT II DEMO world, a LOCAL test world (never committed as a pack, never in the live story): a built
// Goonstown world (hw-world.mts's output: the live C3.3 worktree's tools/storyrun/test-packs/hotel-week/world.json) with the
// Act II engine's units added, their lines read from the screenwriter's ACT2-LINES.csv (placeholders where a row is not
// there; no new voice renders: every line is the story's say, its recording when one exists):
//   A2T   the women's first TAUNT CALL (M07.taking: Rocky on Dana's phone, Whiteout's rule one, Dana's one line, the clue
//         layers: the chime, Ocampo down the corridor), its timer on the HUD
//   A2G   DOUG'S GOOSE CHASE, three stops: (1) a timed drive to the Ferry Building on Doug's WRONG lead (M07.sixmin: the news
//         "Hotel Guy seen at" flag, the avocado card), (2) the PUZZLE CALL (M09.puzzle: Dana's "fourteen weeks, thirteen more
//         years" against Doug's Pier Fourteen), (3) a CHASE of the women in the Kastell (rampage act bait, the 'women' phantom profile), each with its card
//   A2W   THE BEAT: Room 1412 at night, the FaceTime, the elevator chime through the phone and then through the wall (N5.chime)
//   R2 R3 R4 R5   the Act II rampages (polk-clay driveby/intercept, embarcadero-ferry ram/protect, fourth-brannan hijack/
//         coverChase ended by the Mission Bay crossing's train, larkin-geary atm/intercept + HEAT)
//   M7P   M07.polk RULE TWO: the taunt, then the women's Kastell up Polk and the RECORD goal (polkClip), the car wash
//   M9P   M09.puzzle RULE FIVE: the puzzle call, the REPLAY (the chime: BRANCH A, Ocampo, the register, the live-screen
//         deadline; missed: BRANCH B), both on to the laundromat at Fourteenth and Mission and its fight
//   node tools/storyrun/act2-demo.mjs [--from <world.json>] [--csv <ACT2-LINES.csv>] [--out tools/storyrun/test-packs/goonstown-act2]
// Play (dev only):
//   node tools/serve.mjs 6461 127.0.0.1
//   http://127.0.0.1:6461/?city=sf&pack=/tools/storyrun/test-packs/goonstown-act2/world.json&nogate&mission=A2T   (A2G, A2W, R2..R5)
import { readFileSync, writeFileSync, mkdirSync, existsSync, symlinkSync, unlinkSync, lstatSync, realpathSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ACT_SITES } from '../../wagmi/storyrun/rampage-sites.js';
import { routeLine, offsetAt } from '../../wagmi/storyrun/rampage-rules.js';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const FROM = path.resolve(opt('from', '../MogCity-c33live/tools/storyrun/test-packs/hotel-week/world.json'));
const CSV = path.resolve(opt('csv', '../HotelWeek/ACT2-LINES.csv'));
const OUT = path.resolve(opt('out', 'tools/storyrun/test-packs/goonstown-act2'));
const world = JSON.parse(readFileSync(FROM, 'utf8'));
mkdirSync(OUT, { recursive: true });

// ------------------------------------------------------------------ the screenplay's lines (ACT2-LINES.csv)
function parseCsv(src) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...rest] = rows; return rest.filter((r) => r.length > 3).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
const CAST = { jake: 'Jake', mandi: world.cast?.Jenna ? 'Jenna' : 'Mandi', doug: 'Det. Doug', boyd: 'Jay', duke: 'Duke', kessler: 'Kessler', dana: 'Dana', w1: 'Whiteout', w2: 'Rocky', w3: 'Stitch', ocampo: 'Ocampo', ruiz: 'Ruiz', anchor: 'News anchor', dispatch: 'Dispatch', 'che-voice': 'Chief Che', che: 'Chief Che' };
const rows = existsSync(CSV) ? parseCsv(readFileSync(CSV, 'utf8')) : [];
const scene = (id) => rows.filter((r) => r.scene_id === id).sort((x, y) => +x.order - +y.order);
const line = (r) => ({ who: CAST[r.speaker_castid] || r.speaker_name, text: r.text, ...(r.channel === 'radio' || r.channel === 'phone' ? { radio: true } : {}) });
const pick = (id, n, extra = {}) => { const r = scene(id).find((x) => +x.order === n); return r ? { ...line(r), ...extra } : null; };
const picks = (id, ns, extra = {}) => ns.map((n) => pick(id, n, extra)).filter(Boolean);
const PH = (who, text, extra = {}) => ({ who, text: `[placeholder] ${text}`, ...extra });
const say = (l, id) => ({ type: 'say', who: l.who, text: l.text, ...(l.radio ? { radio: true } : {}), id });
const sayAll = (ls, pre) => ls.map((l, i) => say(l, `${pre}-${i + 1}`));
console.log(JSON.stringify({ csv: CSV, rows: rows.length }));

// ------------------------------------------------------------------ places (from the road graph: rampage-sites.js)
const deg = (h) => +(h * 180 / Math.PI).toFixed(1);
const siteStart = (key) => { const s = ACT_SITES[key], r = routeLine(s.route), sAt = r.nearest(s.at[0], s.at[1]), p = offsetAt(r, Math.max(0, sAt - s.start.back), s.start.lat); return { at: [+p.x.toFixed(1), +p.z.toFixed(1), deg(p.h)] }; };
const onRoute = (key, s0, lat, back = 0) => { const s = ACT_SITES[key], r = routeLine(s.route), p = offsetAt(r, s0 - back, lat); return { at: [+p.x.toFixed(1), +p.z.toFixed(1), deg(p.h)] }; };
const emb = ACT_SITES['embarcadero-ferry'], embR = routeLine(emb.route), ferryS = embR.nearest(775, -611);
world.places = { ...(world.places || {}),
  'a2-r2': { ...siteStart('polk-clay'), name: 'Polk St at Clay' }, 'a2-r3': { ...siteStart('embarcadero-ferry'), name: 'the Embarcadero' },
  'a2-r4': { ...siteStart('fourth-brannan'), name: '4th St at Brannan' }, 'a2-r5': { ...siteStart('larkin-geary'), name: 'Larkin St at Geary' },
  // (the goose chase: from the Embarcadero at Bryant, north to the Ferry Building's front on Doug's word)
  'a2-goose': { at: [1250, 168, -26], name: 'the Embarcadero at Bryant' },
  'a2-ferry': { ...onRoute('embarcadero-ferry', ferryS - 18, emb.lane), name: 'the Ferry Building' },
  'a2-pier14': { '@': 'pier24', name: 'Pier Fourteen' }, 'a2-14-mission': { at: [-1564, 2447, 0], name: 'Fourteenth and Mission' },
  'a2-taunt': { at: [-900, 210, 90], name: 'Geary St' },
  'a2-m7p': { ...siteStart('polk-north'), name: 'Polk St at Sutter' },
  'a2-pier45': { ...onRoute('embarcadero-ferry', 60, -6.5), name: 'the Embarcadero' },
};

// ------------------------------------------------------------------ A2T: the first taunt call (M07.taking)
const takingFace = scene('M07.taking').filter((r) => r.channel === 'facetime');
const tauntOf = (id, rowsF, { caller, rule, ruleSecs, layers, extra = {} }) => {
  const ls = rowsF.filter((r) => r.speaker_castid !== 'ocampo').map(line);
  const ruleLine = ls.find((l) => /^Rule\b/.test(l.text));
  return { type: 'taunt', id, caller, from: 'Dana', order: 'lines', lines: ls, ...(ruleLine ? { rule: { text: ruleLine.text, ...(ruleSecs ? { timer: ruleSecs } : {}), flag: `${id}_late`, timeout: picks('ACT2.barks', [18, 19]) } } : {}), layers, office: 'hideout', light: 'day', ...extra };
};
const A2T = {
  id: 'A2T', title: 'Hi, Hotel', vehicle: 'lucy-sedan', start: '@a2-taunt', time: 'D4 10:05', clock: { day: 4, start: '10:05', end: '10:30', light: 'morning' }, card: 'slam', city: 'San Francisco',
  stakes: 'Dana calls. It is not Dana.', passLine: 'You do exactly what I say.',
  steps: [
    { type: 'time', at: 'D4 10:05', blend: 0, light: 'morning', id: 'a2t-time' },
    ...(pick('M07.taking', 1) ? [say(pick('M07.taking', 1), 'a2t-0')] : []),
    // (rule one carries the six minutes of M07.sixmin on its clock, for the HUD: a demo's timer)
    tauntOf('a2t-call', takingFace.length ? takingFace : [], { caller: 'w2', ruleSecs: 360, layers: ['chime', 'ocampo', 'piano-miss'] }),
    ...sayAll(picks('M07.taking', [11, 12, 13, 14, 15, 16]), 'a2t-after'),
  ],
};
if (!takingFace.length) A2T.steps[2] = { type: 'taunt', id: 'a2t-call', caller: 'w2', from: 'Dana', lines: [PH('Rocky', 'Hi, Hotel.')], rule: { text: '[placeholder] Rule one. No badges.', timer: 360 }, dana: { text: '[placeholder] Tell him I am fine.' }, layers: ['chime', 'ocampo'] };

// ------------------------------------------------------------------ A2G: the goose chase, three stops
const puzzleFace = scene('M09.puzzle').filter((r) => r.channel === 'facetime' && +r.order <= 6);
const A2G = {
  id: 'A2G', title: 'Channel Nine', vehicle: 'lucy-sedan', start: '@a2-goose', time: 'D4 10:40', clock: { day: 4, start: '10:40', end: '11:40', light: 'morning' }, card: 'slam', city: 'San Francisco',
  stakes: 'Every lead is his. Every clue is hers.', passLine: "That's yours, not his.",
  steps: [
    { type: 'time', at: 'D4 10:40', blend: 0, light: 'morning', id: 'a2g-time' },
    { type: 'goosechase', id: 'a2g', stops: [
      // (1) Doug's lead to the Ferry Building against the women's clock, just after R3: the news has Hotel Guy there
      { id: 'sixmin', play: 'timed', lead: 'doug', wrong: true, to: '@a2-ferry', name: 'the Ferry Building', secs: 150, news: 'the Ferry Building',
        radio: picks('M07.sixmin', [7, 9]).length ? picks('M07.sixmin', [7, 9]) : [PH('Det. Doug', 'Stay on the Embarcadero.', { radio: true })],
        after: picks('M07.sixmin', [10, 11, 12]), card: { reveal: true }, anchor: pick('M07.polk', 1)?.text || null },
      // (2) the puzzle call: Dana's words against Doug's Pier Fourteen; the drive left to the next mission in the demo
      { id: 'puzzle', play: 'puzzle', lead: 'dana', drive: false, radio: [],
        puzzle: { prompt: 'Where is she?', timeout: 20,
          taunt: puzzleFace.length ? { caller: 'w1', from: 'Dana', order: 'lines', lines: puzzleFace.map(line), layers: ['chime'], office: 'hideout', light: 'day', danaTimed: true, cutaway: { lines: picks('M09.puzzle', [7, 8, 9]) } } : null,
          options: [{ text: 'Pier Fourteen', to: '@a2-pier14', from: 'doug' }, { text: 'Fourteenth and Mission', to: '@a2-14-mission', from: 'dana' }],
          rightLine: pick('M09.puzzle', 18), wrongLine: pick('M09.puzzle', 14) },
        card: false },
      // (3) the women in the Kastell at the kerb on Larkin: after them
      { id: 'white', play: 'chase', lead: 'doug', radio: picks('R5.atm', [1]).length ? [{ ...pick('R5.atm', 1), text: pick('R5.atm', 1).text }] : [],
        rampage: { id: 'a2g-women', anchor: 'women-larkin', act: 'bait', car: 'kastell', profile: 'women', switchTo: false, crew: ['Whiteout', 'Rocky'], playAs: 'jake', goal: 'chase', cap: 60,
          lines: [pick('M07.polk', 13, { at: 'kerb' }) || PH('Rocky', 'Hi, Hotel.', { at: 'kerb' })].filter(Boolean), outcomes: { kept: { flags: ['white_car_kept'] }, lost: { flags: ['white_car_lost'] } } },
        card: { reveal: true } },
    ] },
  ],
};
A2G.steps[1].stops[1].puzzle.taunt ||= { caller: 'w1', from: 'Dana', lines: [PH('Whiteout', 'Dana. One.')], dana: { text: '[placeholder] Fourteen weeks, Jake. Thirteen more years.' }, layers: ['chime'] };

// ------------------------------------------------------------------ A2W: the chime through the wall (N5.chime)
const chimeFace = scene('N5.chime').filter((r) => r.channel === 'facetime').map(line);
const A2W = {
  id: 'A2W', title: 'Fourteen-Thirteen', vehicle: null, start: { '@': 'halcyon', mode: 'walk' }, time: 'D5 03:10', clock: { day: 5, start: '03:10', end: '03:20', light: 'night' }, card: 'slam', city: 'San Francisco',
  stakes: 'The wall is thin.', passLine: 'Fourteen-thirteen.',
  steps: [
    { type: 'time', at: 'D5 03:10', blend: 0, light: 'night', id: 'a2w-time' },
    { type: 'wallchime', id: 'a2w', time: '03:10', day: 5, who: 'Whiteout', lines: chimeFace.length ? chimeFace : [PH('Whiteout', 'Rule ten. Tomorrow.')], at: 2.2,
      after: picks('N5.chime', [9]), black: true },
  ],
};

// ------------------------------------------------------------------ A2P: rule two's THREE-WAY FaceTime (M07.polk)
// (Whiteout's tile from the Kastell's driver seat, Dana's from 1413, both up the whole call; the chase is the other builder's)
const polkFace = scene('M07.polk').filter((r) => r.channel === 'facetime' && +r.order <= 10).map(line);
const A2P = { id: 'A2P', title: 'Rule Two', vehicle: 'lucy-sedan', start: '@a2-taunt', time: 'D4 10:30', clock: { day: 4, start: '10:30', end: '10:40', light: 'morning' }, card: 'slam', city: 'San Francisco', hidden: true,
  steps: [{ type: 'time', at: 'D4 10:30', blend: 0, light: 'morning', id: 'a2p-time' },
    { type: 'taunt', id: 'a2p-call', caller: 'w1', from: 'Dana', order: 'lines', lines: polkFace.length ? polkFace : [PH('Whiteout', 'Rule two.'), { who: 'Dana', text: "[placeholder] The bed's too soft." }], layers: ['chime'], office: 'hideout', light: 'day',
      threeWay: { tiles: ['Whiteout', 'Dana'], offices: { Whiteout: 'car', Dana: 'hideout' } } }] };
// ------------------------------------------------------------------ A2Z: the puzzle call alone (M09.puzzle: Dana-timed chime, the 1413 cutaway)
const A2Z = { id: 'A2Z', title: 'Rule Five', vehicle: 'lucy-sedan', start: '@a2-taunt', time: 'D5 12:05', clock: { day: 5, start: '12:05', end: '12:15', light: 'day' }, card: 'slam', city: 'San Francisco', hidden: true,
  steps: [{ type: 'time', at: 'D5 12:05', blend: 0, light: 'day', id: 'a2z-time' },
    { type: 'taunt', id: 'a2z-call', caller: 'w1', from: 'Dana', order: 'lines', lines: puzzleFace.length ? puzzleFace.map(line) : [PH('Whiteout', 'Dana. One.'), { who: 'Dana', text: '[placeholder] I am counting.' }], layers: ['chime'], office: 'hideout', light: 'day', danaTimed: true,
      cutaway: { lines: picks('M09.puzzle', [7, 8, 9]) } }] };
// ------------------------------------------------------------------ A2L: the women's look in person (a dev still set: the three in 1413)
const A2L = { id: 'A2L', title: 'The Look', vehicle: null, start: { '@': 'halcyon', mode: 'walk' }, time: 'D5 03:00', clock: { day: 5, start: '03:00', end: '03:10', light: 'night' }, card: 'slam', city: 'San Francisco', hidden: true,
  steps: [{ type: 'time', at: 'D5 03:00', blend: 0, light: 'night', id: 'a2l-time' },
    { type: 'cutscene', id: 'a2l-look', set: { room: 'room-1413', time: '03:00', day: 5, people: [{ who: 'Whiteout', at: [-0.7, 0.2], face: 20, pose: 'idle', look: 'lens', prop: 'smg', stance: 'square', hand: { side: 'R', at: [0.1, 1.12, 0.36], pole: [0.6, 0.7, -0.1], k: 1 }, hands: [{ side: 'L', at: [0.08, 1.1, 0.56], pole: [-0.55, 0.65, 0.1], k: 1 }] }, { who: 'Rocky', at: [0.25, 0.35], face: 0, pose: 'idle', look: 'lens', prop: 'smg', stance: 'square', hand: { side: 'R', at: [0.1, 1.12, 0.36], pole: [0.6, 0.7, -0.1], k: 1 }, hands: [{ side: 'L', at: [0.08, 1.1, 0.56], pole: [-0.55, 0.65, 0.1], k: 1 }] }, { who: 'Stitch', at: [1.2, 0.2], face: 340, pose: 'idle', look: 'lens' }] },
      shots: [{ id: 'a2l-full', cam: [0.25, 1.2, 4.4], look: [0.25, 0.95, 0.25], fov: 44, dur: 4 }, { id: 'a2l-heads', cam: [0.25, 1.62, 1.9], look: [0.25, 1.55, 0.25], fov: 40, dur: 4 },
        { id: 'a2l-w1', cam: [-0.55, 1.6, 1.0], look: [-0.7, 1.58, 0.2], fov: 32, dur: 3 }, { id: 'a2l-w2', cam: [0.3, 1.58, 1.15], look: [0.25, 1.55, 0.35], fov: 32, dur: 3 }, { id: 'a2l-w3', cam: [1.05, 1.6, 1.0], look: [1.2, 1.57, 0.2], fov: 32, dur: 3 },
        { id: 'a2l-back', cam: [0.25, 1.4, -2.2], look: [0.25, 1.0, 0.25], fov: 48, dur: 3 }] }] };
// ------------------------------------------------------------------ R2-R5
const R = (id, key, extra) => {
  const s = ACT_SITES[key];
  return { id, vehicle: 'lucy-sedan', start: `@a2-${id.toLowerCase()}`, card: 'slam', city: 'San Francisco', ...extra,
    steps: [{ type: 'time', at: s.light?.at || 'D4 12:00', blend: 0, ...(s.light?.sky ? { sky: s.light.sky } : {}), ...(s.light?.fog ? { fog: s.light.fog } : {}), id: `${id.toLowerCase()}-time` }, ...extra.steps] };
};
const timedL = (id, map) => Object.entries(map).map(([n, at]) => pick(id, +n, { at })).filter(Boolean);
const barks = { far: picks('ACT2.barks', [1, 2, 10]), near: picks('ACT2.barks', [6, 7]), heat: picks('ACT2.barks', [3, 4]) };
// (V2.2: the screenplay's 18:40, dusk neon: the light past the sun, the sky deep, the neon reading)
const R2 = R('R2', 'polk-clay', { title: 'Polk Street Drive-By', time: 'D3 18:40', clock: { day: 3, start: '18:40', end: '19:05', light: 'dusk-neon' }, stakes: 'Past due. Every one.', passLine: 'That\'s my car.',
  steps: [{ type: 'rampage', id: 'r2', anchor: 'polk-clay', act: 'driveby', car: 'kastell', switchTo: false, crew: ['Jay', 'Duke'], playAs: 'jake', passenger: 'Mandi', gunner: 'Mandi', goal: 'intercept', cap: 90,
    // (V2.2: Duke's line on his punch-in, Jay's on his lean, Mandi's S4 line on her face in the glass: the cut-in's lenses)
    lines: [...timedL('R2.polk', { 5: 'duke', 12: 'hi', 13: 'mands' }), ...timedL('R2.polk', { 1: 1, 6: 4.5, 7: 8, 8: 12, 9: 16, 10: 20, 11: 23, 15: 32, 16: 35, 17: 40, 18: 43 })],
    outcomes: { stopped: { flags: ['r2_stopped'] }, escaped: { flags: ['r2_escaped', 'm06_late_dinner'] } } }, ...sayAll(picks('R2.polk', [19, 20, 21, 22, 23, 24]), 'r2-after')] });
const R3 = R('R3', 'embarcadero-ferry', { title: 'Embarcadero Ram', time: 'D4 08:20', clock: { day: 4, start: '08:20', end: '08:50', light: 'morning', sky: 'fog', fog: 'marine' }, stakes: 'Box him before the market.', passLine: 'It\'s ripe. It\'s perfect.',
  steps: [{ type: 'rampage', id: 'r3', anchor: 'embarcadero-ferry', act: 'ram', car: 'kastell', switchTo: false, crew: ['Rocky', 'Duke'], playAs: 'jake', passenger: 'Mandi', goal: 'protect', cap: 90,
    // (V2.2: Rocky's line on her lens, Duke's two on his and on the stalls)
    lines: [...timedL('R3.ram', { 1: 'rocky', 2: 'duke', 4: 'stalls' }), ...timedL('R3.ram', { 3: 0.4, 5: 2, 6: 6, 7: 10, 8: 14, 9: 18, 10: 22, 11: 28 })],
    outcomes: { boxed: { flags: ['r3_boxed'] }, through: { flags: ['r3_through'] } } }, ...sayAll(picks('R3.ram', [12]), 'r3-after'),
  { type: 'card', id: 'r3-card', reveal: true }, ...sayAll(picks('R3.ram', [13, 14, 15, 16, 17]), 'r3-card-after')] });
const R4 = R('R4', 'fourth-brannan', { title: 'The Ironbay Hijack', vehicle: 'doug-car', time: 'D4 16:35', clock: { day: 4, start: '16:35', end: '17:05', light: 'golden' }, stakes: 'Be seen. Don\'t catch them.', passLine: 'Trains don\'t stop for me.',
  steps: [...sayAll(picks('R4.hijack', [1, 2]), 'r4-before'), { type: 'rampage', id: 'r4', anchor: 'fourth-brannan', act: 'hijack', car: 'ironbay', cars: ['ironbay', 'gray-van'], switchTo: false, crew: ['Jay', 'Kessler'], playAs: 'doug', goal: 'coverChase', cap: 120,
    barks: { far: picks('ACT2.barks', [1, 2, 10]).concat(picks('R4.hijack', [9, 20])), near: picks('ACT2.barks', [6, 7]).concat(picks('R4.hijack', [11, 21])), heat: picks('ACT2.barks', [3, 4]) },
    lines: [...timedL('R4.hijack', { 3: 2, 4: 6, 5: 10, 6: 14, 7: 16, 8: 18, 10: 24, 12: 30, 13: 36, 14: 41, 15: 46, 16: 50, 17: 56, 18: 61, 19: 68 }), ...timedL('R4.hijack', { 22: 'train', 23: 'train2' })],
    outcomes: { clean: { flags: ['r4_cover_clean'] }, noticed: { flags: ['r4_cover_noticed'] }, tooClose: { flags: ['r4_cover_close'] } } }, ...sayAll(picks('R4.hijack', [24]), 'r4-after')] });
const R5 = R('R5', 'larkin-geary', { title: 'The ATM Rip', time: 'D5 13:10', clock: { day: 5, start: '13:10', end: '13:40', light: 'afternoon' }, stakes: 'Hotel Guy, at the scene.', passLine: 'I\'m trending down.',
  steps: [...sayAll(picks('R5.atm', [1]), 'r5-before'), { type: 'rampage', id: 'r5', anchor: 'larkin-geary', act: 'atm', car: 'kastell', switchTo: false, crew: ['Rocky', 'Duke', 'Kessler'], playAs: 'jake', passenger: 'Mandi', goal: 'intercept', heat: true, cap: 120, barks,
    lines: [...timedL('R5.atm', { 2: 'chain', 3: 'rip' }), ...timedL('R5.atm', { 4: 1, 5: 4, 6: 7, 7: 11, 8: 15, 9: 19, 10: 22, 11: 28, 12: 32, 13: 36 })],
    outcomes: { stopped: { flags: ['r5_stopped'] }, escaped: { flags: ['r5_escaped'] } } }, ...sayAll(picks('R5.atm', [14, 15, 16, 17]), 'r5-after')] });

// ------------------------------------------------------------------ A2C: the calling card alone (a dev check of its reveal)
const A2C = { id: 'A2C', title: 'The Card', vehicle: 'lucy-sedan', start: '@a2-taunt', time: 'D4 22:40', clock: { day: 4, start: '22:40', end: '22:50', light: 'night' }, card: 'slam', city: 'San Francisco', hidden: true,
  steps: [{ type: 'time', at: 'D4 22:40', blend: 0, light: 'night', id: 'a2c-time' }, { type: 'card', id: 'a2c-card', reveal: true }, { type: 'card', id: 'a2c-card2', reveal: true }] };

// ------------------------------------------------------------------ into the world
// ------------------------------------------------------------------ M7P: M07.polk, rule two and the record goal
const polkFaceN = (ns) => picks('M07.polk', ns);
const M7P = R('M7P', 'polk-north', { title: 'Rule Two', time: 'D4 10:30', clock: { day: 4, start: '10:30', end: '10:50', light: 'morning' }, stakes: 'Record. Don\'t catch.', passLine: 'Somebody always pays up front.',
  steps: [...sayAll(polkFaceN([1, 2]), 'm7p-radio'),
    { type: 'taunt', id: 'm7p-call', caller: 'w1', from: 'Dana', order: 'lines', lines: polkFaceN([3, 4, 7, 8, 9]), rule: { text: pick('M07.polk', 3)?.text || 'Rule two.' }, layers: ['chime'], office: 'hideout', light: 'day' },
    { type: 'rampage', id: 'm7p', anchor: 'polk-north', act: 'polk', car: 'kastell', switchTo: false, crew: ['Whiteout', 'Rocky'], playAs: 'jake', passenger: 'Mandi', goal: 'record', cap: 120,
      record: { secs: 8, side: 'passenger', flag: 'polkClip', success: polkFaceN([21, 22, 23]), fail: polkFaceN([24]) },
      barks: { recHold: polkFaceN([20]), recBreak: polkFaceN([19]) },
      lines: [...timedL('M07.polk', { 25: 'wash' }), ...timedL('M07.polk', { 10: 1, 11: 6, 12: 9, 13: 13, 15: 17, 16: 21, 17: 24, 18: 40 })],
      outcomes: { filmed: { flags: ['m07_polk_filmed'] }, missed: { flags: ['m07_polk_missed'] } } },
    ...sayAll(polkFaceN([26, 27]), 'm7p-after')] });
if (!pick('M07.polk', 3)) M7P.steps = M7P.steps.filter((x) => x.type !== 'taunt');

// ------------------------------------------------------------------ M9P: M09.puzzle, the replay and its two branches
const pz = (n, extra = {}) => pick('M09.puzzle', n, extra);
const asItem = (l) => (l ? { who: l.who, text: l.text, ...(l.radio ? { radio: true } : {}) } : null);
const items = (ns, extra = {}) => ns.map((n) => asItem(pz(n, extra))).filter(Boolean);
const M9P = { id: 'M9P', title: 'Rule Five', vehicle: 'lucy-sedan', start: '@a2-pier45', time: 'D5 12:05', clock: { day: 5, start: '12:05', end: '12:40', light: 'afternoon' }, card: 'slam', city: 'San Francisco',
  stakes: 'She makes them wait.', passLine: 'Laundry.',
  steps: [
    { type: 'time', at: 'D5 12:05', blend: 0, sky: 'overcast', id: 'm9p-time' },
    { type: 'goosechase', id: 'm9p', stops: [
      { id: 'puzzle', play: 'puzzle', lead: 'dana', drive: false, radio: [], card: false,
        puzzle: { prompt: 'Where is she?', timeout: 20,
          taunt: { caller: 'w1', from: 'Dana', order: 'lines', lines: [1, 2, 3, 4, 5, 6].map((n) => pz(n)).filter(Boolean).map((l) => ({ who: l.who, text: l.text })), layers: ['chime'], office: 'hideout', light: 'day' },
          replay: { words: ['fourteen', 'weeks', 'thirteen', 'years', 'counting'], need: ['fourteen', 'thirteen'], secs: 9 },
          after: items([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]),
          branch: {
            A: [...items([20, 21, 22, 23]), { ...asItem(pz(24)), phone: true }, { register: { text: '1413 · MEGA CORP BLOCK · VIP · PRIVACY REQUESTED', secs: 3.2 } }, { ...asItem(pz(25)), phone: true }, ...items([26]),
              { taunt: { caller: 'w1', from: 'Dana', order: 'lines', lines: [27, 28, 29].map((n) => pz(n)).filter(Boolean).map((l) => ({ who: l.who, text: l.text })), layers: ['none'], office: 'hideout', light: 'day', ring: 1.4 } },
              { deadline: { secs: 720, flag: 'live_screen_late' } }, ...items([30, 31, 32])],
            B: items([33, 34]),
          },
          join: items([35, 36, 37, 38]),
          options: [{ text: 'Pier Fourteen', to: '@a2-pier14', from: 'doug' }, { text: 'Fourteenth and Mission', to: '@a2-14-mission', from: 'dana' }] } },
      // (both branches: the laundromat at Fourteenth and Mission; the tablet rings before the fight, its first line the branch's)
      { id: 'laundromat', play: 'fight', lead: 'dana', to: '@a2-14-mission', name: 'Fourteenth and Mission', radio: [], tauntAt: 'before',
        byBranch: {
          A: { radio: picks('M09.tomission', [7, 8]).map((l) => ({ ...l, radio: false })), taunt: { caller: 'w1', from: 'Dana', order: 'lines', lines: picks('M09.laundromat', [4, 5]).map((l) => ({ who: l.who, text: l.text })), layers: ['none'], office: 'hideout', light: 'day' } },
          B: { taunt: { caller: 'w1', from: 'Dana', order: 'lines', lines: picks('M09.laundromat', [3, 5]).map((l) => ({ who: l.who, text: l.text })), layers: ['none'], office: 'hideout', light: 'day' } },
        },
        fight: { enemies: ['Duke'], arena: '@a2-14-mission', win: 'survive', timer: 12, hp: 100, objective: '**Lose slowly**', why: 'Duke caught him at the dryers.' },
        card: { reveal: true }, after: picks('M09.laundromat', [23, 24]) },
    ] },
  ] };

// ------------------------------------------------------------------ A3R: Act III's M11 RESCUE (rescue.js): the corridor, 1413,
// the task force, the capture and the unmasking, Dana's whisper (placeholder lines from the outline's OWNER ANSWERS A and C)
const A3R = { id: 'A3R', title: 'Next Door', vehicle: null, start: { '@': 'halcyon', mode: 'walk' }, time: 'D6 07:40', clock: { day: 6, start: '07:40', end: '07:50', light: 'morning' }, card: 'slam', city: 'San Francisco', hidden: true,
  steps: [{ type: 'rescue', id: 'a3r', time: '07:40', day: 6,
    hall: [{ who: 'Ocampo', text: "I didn't see you. That's what I told myself." }, { who: 'Ocampo', text: 'Master key. Fourteen thirteen.' }, { who: 'Jake', text: 'She was next door. The whole time.' }],
    standoff: [{ who: 'Whiteout', text: 'Rule ten. Knock first.' }, { who: 'Dana', text: 'Hi, Hotel. You took the long way.' }, { who: 'Jenna', text: 'Step away from her.' }],
    storm: [{ who: 'Det. Doug', text: 'Police! Hands where I can see them!' }, { who: 'Det. Doug', text: 'Hotel Guy. Step back. We got a tip.' }],
    unmask: [{ who: 'Whiteout', by: 'Det. Doug', line: { who: 'Whiteout', text: 'Read me my rights. Slowly.' } }, { who: 'Rocky', by: 'Ruiz', line: { who: 'Rocky', text: 'Say champ again.' } }, { who: 'Stitch', by: 'Officer A' }],
    after: [{ who: 'Det. Doug', text: 'Get the cameras in here.' }, { who: 'Dana', text: 'He sent you everywhere else.' }] }] };

const ADD = [A2T, A2G, A2W, R2, R3, R4, R5, A2C, A2P, A2Z, A2L, M7P, M9P, A3R];
for (const m of ADD) for (const s of m.steps) if (s.type === 'say' && !s.text) throw new Error(`empty line ${m.id} ${s.id}`);
// (C4: --real: the real story's world (hw-world.mts from the story pack): its places and the recorded v2 voice added, none
// of the demo's units)
const REAL = a.includes('--real');
if (REAL) ADD.length = 0;
world.missions = world.missions.filter((m) => !ADD.some((x) => x.id === m.id));
const i6 = world.missions.findIndex((m) => m.id === 'M06');
if (ADD.length) world.missions.splice(i6 + 1, 0, ...ADD);
for (const act of world.acts || []) if (act.order?.includes('M06')) { act.order = act.order.filter((k) => !ADD.some((x) => x.id === k)); act.order.splice(act.order.indexOf('M06') + 1, 0, ...ADD.map((m) => m.id)); }
// ------------------------------------------------------------------ the recorded Act II lines, LAST (the lead, 4 Dec)
// (HotelWeek/voice/elevenlabs/manifest-v2-act2.json, keyed <scene_id>.<order>: each clip put on its CSV row's speaker and
// text, as the demo says it, replacing whatever the world had for that line; a line with no clip yet stays a placeholder
// (the story's say, unvoiced). The clips are served from voice-a2/, a link to the manifest's folder)
const VMAN = path.resolve(opt('voice', '../HotelWeek/voice/elevenlabs/manifest-v2-act2.json'));
let voiced = 0;
// (and, last of all, the lead's 4 Dec: manifest-v2-act1.json (Mandi's entrance, R1.0-R1.9, D1/D2) and manifest-v2-revoice.json
// (36 revoiced lines): the same clips-v2 folder, each keyed by its own scene; a key with no CSV row keeps its own speaker and text)
const VMANS = [VMAN, ...['manifest-v2-act1.json', 'manifest-v2-revoice.json'].map((f) => path.join(path.dirname(VMAN), f))].filter((f) => existsSync(f));
if (existsSync(VMAN) && world.voice) {
  const vdir = path.dirname(VMAN);
  const V = world.voice; V.lines ||= []; V.clips ||= {};
  for (const mf of VMANS) for (const [key, c] of Object.entries(JSON.parse(readFileSync(mf, 'utf8')).clips || {})) {
    if (!c?.file || !existsSync(path.join(vdir, c.file))) continue;
    const sid = key.slice(0, key.lastIndexOf('.')), ord = key.slice(key.lastIndexOf('.') + 1);
    const r = rows.find((x) => x.scene_id === sid && String(+x.order) === String(+ord));
    const who = r ? CAST[r.speaker_castid] || r.speaker_name : CAST[c.who] || c.character || c.who, text = r ? r.text : c.text;
    if (!who || !text) continue;
    const id = `a2v-${key}`;
    V.lines = V.lines.filter((l) => !(l && l.who === who && l.text === text));
    V.lines.push({ id, who, text, clip: id });
    V.clips[id] = { secs: c.secs || 0, url: `voice-a2/${c.file.replace(/^.*?clips-v2\//, '')}`, ...(c.channel === 'phone' ? { acoustic: 'phone' } : {}) };
    voiced++;
  }
  const to = path.join(OUT, 'voice-a2'); try { if (lstatSync(to)) unlinkSync(to); } catch {}
  symlinkSync(path.join(vdir, 'clips-v2'), to);
}
// (the lead, 4 Dec: the voice pass COMPLETE: after Act II's, Act I's new lines (manifest-v2-act1.json: a line the world has by its
// words takes the new clip; one it has not is added) and the revoices (manifest-v2-revoice.json: each in place of the clip it
// `was`), all from the same clips folder (voice-a2/))
let voiced1 = 0, revoiced = 0;
if (existsSync(VMAN) && world.voice) {
  const V = world.voice, vdir = path.dirname(VMAN), norm = (x) => String(x || '').trim().toLowerCase();
  const urlOf = (c) => `voice-a2/${c.file.replace(/^.*?clips-v2\//, '')}`, cap = (x) => String(x || '').replace(/^./, (m) => m.toUpperCase());
  const MR = path.join(vdir, 'manifest-v2-revoice.json');
  // (C4: every other v2 manifest by its words too: act1, then act3 and the Jenna revoices as the story adds them)
  const M1S = readdirSync(vdir).filter((f) => /^manifest-v2-.*\.json$/.test(f) && !/act2|revoice/.test(f)).sort().map((f) => path.join(vdir, f));
  for (const M1 of M1S) for (const [key, c] of Object.entries(JSON.parse(readFileSync(M1, 'utf8')).clips || {})) {
    if (!c?.file || !existsSync(path.join(vdir, c.file)) || !c.text) continue;
    const id = `a2v1-${path.basename(M1, '.json').slice(12)}-${key}`; V.clips[id] = { secs: c.secs || 0, url: urlOf(c), ...(c.channel === 'phone' ? { acoustic: 'phone' } : {}) };
    const had = V.lines.filter((l) => l && norm(l.text) === norm(c.text));
    if (had.length) for (const l of had) l.clip = id; else V.lines.push({ id, who: CAST[c.who] || cap(c.character || c.who), text: c.text, clip: id });
    voiced1++;
  }
  if (existsSync(MR)) for (const [key, c] of Object.entries(JSON.parse(readFileSync(MR, 'utf8')).clips || {})) {
    if (!c?.file || !existsSync(path.join(vdir, c.file))) continue;
    const id = `a2r-${key}`; V.clips[id] = { secs: c.secs || 0, url: urlOf(c), ...(c.channel === 'phone' ? { acoustic: 'phone' } : V.clips[c.was]?.acoustic ? { acoustic: V.clips[c.was].acoustic } : {}) };
    let n = 0; for (const l of V.lines) if (l && ((c.was && l.clip === c.was) || (!c.was && norm(l.text) === norm(c.text)))) { l.clip = id; n++; }
    if (n) revoiced++;
  }
}
console.log(JSON.stringify({ voiceA2: voiced, voiceA1: voiced1, revoiced }));
writeFileSync(path.join(OUT, 'world.json'), JSON.stringify(world));
const src = path.dirname(FROM);
for (const k of ['bodies', 'voice', 'title']) {
  if (path.resolve(src) === path.resolve(OUT)) break; // (--real in place: its own links stay)
  const from = path.join(src, k); if (!existsSync(from)) continue;
  const to = path.join(OUT, k); try { if (lstatSync(to)) unlinkSync(to); } catch {}
  symlinkSync(realpathSync(from), to);
}
console.log(JSON.stringify({ out: path.relative(process.cwd(), path.join(OUT, 'world.json')), from: FROM, missions: ADD.map((m) => [m.id, m.steps.length]), places: Object.keys(world.places).filter((k) => k.startsWith('a2-')) }));
