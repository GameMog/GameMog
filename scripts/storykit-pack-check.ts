/**
 * Story Kit: STORY PACK v2 and its static gate (storykit/pack). Part of `npm run check`: the schema JSON against its
 * source, the city place lists against the city code, good packs in, bad packs out (each for the reason meant), the
 * Dognapped Mog's failure modes, the Mog lock, and a passed pack turned into the runner's format (the world Mog City plays,
 * mc.gamemog.com) resolving every place. No live world reads any of this.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { runnerPackOf } from './storykit-pack.ts';
import { ownRecord, OWN_RECORD } from './storykit-own-world.ts';
import { showcaseProblems, SHOWCASE_ID, SHOWCASE_RECORD } from './storykit-showcase.ts';
import { jhProblems, jhGate, jhBodyProblems, JH_RECORD, JH_DIR, BODIES, BODY_SOURCES, JH_CREDIT } from './storykit-showcase-jensen.ts';
import { mrGate, mrProblems, mrPacingProblems, PREMIUM, MR_RECORD, MR_LEG_MAX } from './storykit-showcase-mandi.ts';
import { hwGate } from './storykit-showcase-hotel.ts';
import { gateHometown } from '../storykit/hometown/hometown-gate.ts';
import { gatePack, toRunnerPack, lineHash, isLicensed, type GateResult } from '../storykit/pack/gate.ts';
import { PLACES, CAM_POINTS, HOTEL_WEEK_SF } from '../storykit/pack/cities.ts';
import { SCHEMA, SHOWCASE, SHOWCASE_PACKS, MOGCITY_STUBS, HERO_CARS, HERO_CAR_IDS, SET_ROOMS } from '../storykit/pack/schema.mjs';
import { voiceStatus, saveVoiceClip, readManifest } from '../storykit/pack/voice-store.mjs';
import { clipBase } from '../storykit/voices/voice-design.js';

type Ok = (name: string, cond: boolean, detail?: string) => void;
const R = (p: string) => readFileSync(p, 'utf8');
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const keysIn = (src: string, from: RegExp, re: RegExp) => {
  const at = src.search(from), end = Math.min(...['\n};', '\n];', '];\n'].map((e) => src.indexOf(e, at)).filter((i) => i > at));
  return [...src.slice(at, end).matchAll(re)].map((m) => m[1]);
};
// the runner's pack (storykit: 1, the world Mog City's runner reads): its shape, and every "@place" it names resolves on
// the pack's own places or the city's place list (cities.ts; Mog City's places/ny.js is drift-checked against it there)
const runnerProblems = (v1: any, city: 'ny' | 'sf') => {
  const out: string[] = [], known = new Set([...Object.keys(v1.places || {}), ...Object.keys(PLACES[city])]), ids = new Set((v1.missions || []).map((m: any) => m.id));
  if (v1.storykit !== 1) out.push(`storykit is ${v1.storykit}, not 1`);
  if (v1.city !== city) out.push(`city is ${v1.city}, not ${city}`);
  if (!Array.isArray(v1.missions) || !v1.missions.length) out.push('no missions');
  for (const a of v1.acts || []) for (const id of a.order || []) if (!ids.has(id)) out.push(`act ${a.id} orders "${id}", not a mission`);
  const walk = (x: any, at: string) => {
    if (typeof x === 'string') { const m = /^@([a-z0-9_-]+)$/.exec(x); if (m && !known.has(m[1])) out.push(`${at}: "${x}" is not a place`); return; }
    if (Array.isArray(x)) { x.forEach((y, i) => walk(y, `${at}[${i}]`)); return; }
    if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) {
      if (k === '@' && typeof y === 'string' && !known.has(y)) out.push(`${at}.@: "${y}" is not a place`); else walk(y, `${at}.${k}`);
    }
  };
  walk(v1.missions, 'missions'); walk(v1.places, 'places');
  return out;
};

export function runStoryPackChecks(ok: Ok) {
  console.log('\nStory Kit: story pack v2 and its gate (storykit/pack)');
  const NY = JSON.parse(R('storykit/pack/fixtures/good-ny.json')), SF = JSON.parse(R('storykit/pack/fixtures/good-sf.json'));
  // the vehicle sheet schema is the vehicle builder's (storykit/vehicles); until it is in the tree the SF pack rides a stock car
  const SHEETS = existsSync('storykit/vehicles/vehicle-sheet.schema.json');
  if (!SHEETS) SF.vehicles = [{ stock: 'trailhand', id: 'rides.fog-van' }];
  const sheetOnly = (name: string, run: () => void) => (SHEETS ? run() : ok(`${name} (skipped: no storykit/vehicles/vehicle-sheet.schema.json yet)`, true));

  // the schema JSON is the source's output, and the place lists are the cities' own
  ok('schema.json is exactly what schema.mjs writes (edit schema.mjs, then node storykit/pack/schema.mjs)', R('storykit/pack/schema.json') === JSON.stringify(SCHEMA, null, 1) + '\n');
  // (New York's list is Mog City's own map, places/ny.js: its drift check against cities.ts runs in Mog City's node --test.
  // San Francisco is the module kept for later, storykit/cities/sf, which no runtime plays yet.)
  const sfCity = R('storykit/cities/sf/city.js'), sfCfg = R('storykit/cities/sf/js/city-config.js');
  const sf = [...keysIn(sfCfg, /const TELEPORT_DEFS = \{/, /^\s{2}([a-z][a-z0-9_]*):/gm), ...keysIn(sfCfg, /const LANDMARK_TELEPORTS = \{/, /^\s{2}([a-z][a-z0-9_]*):/gm), ...keysIn(sfCity, /const PLACES = \{/, /^\s{2}([a-z][a-z0-9_]*):/gm)];
  const sfFoot = keysIn(sfCity, /const PLACES = \{/, /^\s{2}([a-z][a-z0-9_]*):.*foot: true/gm);
  const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  ok('the gate\'s New York place list is the 42 keys Mog City\'s runtime resolves', Object.keys(PLACES.ny).length === 42, `${Object.keys(PLACES.ny).length} in cities.ts`);
  ok('the gate\'s San Francisco place list is the city\'s (arrivals and PLACES), with the same walk-only places', same(Object.keys(PLACES.sf).filter((k) => !(k in HOTEL_WEEK_SF)), sf) && same(Object.entries(PLACES.sf).filter(([k, p]) => p.foot && !(k in HOTEL_WEEK_SF)).map(([k]) => k), sfFoot), `${sf.length} in the city, ${Object.keys(PLACES.sf).length} in cities.ts`);
  ok('the gate\'s camera points are San Francisco\'s camPoint names', same(CAM_POINTS.sf, [...sfCity.matchAll(/case '([a-z-]+)':/g)].map((m) => m[1])));

  // good packs
  const t0 = performance.now(), gNY = gatePack(NY), gSF = gatePack(SF), ms = performance.now() - t0;
  ok('a good New York pack passes (stock car, a voice-only dispatcher, a carried call, a choice with a reply)', gNY.ok && !gNY.warnings.length && !gNY.clamped.length, gNY.problems.concat(gNY.warnings).join(' | '));
  ok(`a good San Francisco pack passes (${SHEETS ? 'a vehicle sheet' : 'a stock car'}, a pet dog in the front seat, a walk to a pier, a camera point, Christmas in winter fog)`, gSF.ok && !gSF.warnings.length, gSF.problems.concat(gSF.warnings).join(' | '));
  ok('the gate is fast (two packs well under a second)', ms < 1000, `${ms.toFixed(0)} ms`);
  ok('every spoken line gets an id, its speaker and its hash; lines not in the manifest are pending', gNY.lines.length === 8 && gNY.lines.every((l) => l.status === 'pending' && /^[0-9a-f]{8}$/.test(l.hash))
    && gNY.lines.some((l) => l.id === 'NF-1.s2.d0.vm' && l.who === 'dispatch') && gNY.lines.some((l) => l.id === 'NF-1.s4.o0' && l.who === 'rae'), gNY.lines.map((l) => l.id).join(' '));

  // a passed pack in the runner's format: its shape holds and every place resolves on the city's list
  const v1 = toRunnerPack(gNY.pack), v1sf = toRunnerPack(gSF.pack);
  const resolved = [...runnerProblems(v1, 'ny'), ...runnerProblems(v1sf, 'sf')];
  const call = v1.missions[0].steps[2].during[0];
  ok('a passed pack converts to the runner\'s pack (storykit: 1): its shape holds, every place resolves, speakers become names, call lines tuples',
    !resolved.length && v1.car === 'vandal' && v1.cast['Rae Okafor']?.color === '#8FD3C8'
      && Array.isArray(call.lines[0]) && call.lines[0][0] === 'DISPATCH' && v1.missions[0].steps[4].options[0].reply[0] === 'Rae Okafor' && v1.acts[0].order.join() === 'NF-1,NF-2', resolved.slice(0, 3).join(' | '));

  // a bad pack is refused for the reason meant
  const refused = (r: GateResult, re: RegExp) => !r.ok && r.problems.some((p) => re.test(p));
  const bad = (name: string, base: any, edit: (p: any) => void, re: RegExp, opts?: any) => {
    const p = clone(base); edit(p); const r = gatePack(p, opts);
    ok(`refused: ${name}`, refused(r, re), r.ok ? 'it PASSED' : r.problems.slice(0, 2).join(' | '));
  };
  const m1 = (p: any) => p.acts[0].missions[0];

  console.log('\n  the Dognapped Mog\'s failure modes');
  bad('Chicago labels in New York: a place alias named for Wrigley', NY, (p) => { p.places.pickup.name = 'the gate at Wrigley Field'; }, /names Chicago \("Wrigley"\).*New York/);
  bad('Chicago labels in New York: a mission title', NY, (p) => { m1(p).title = 'Christmas in Chicago'; }, /mission NF-1\.title.*Chicago/);
  bad('Chicago labels in New York: an objective on Michigan Ave', NY, (p) => { m1(p).steps[2].objective = 'Pick up **Rae** on Michigan Ave'; }, /Michigan Ave/);
  bad('a Chicago street as a place name that isn\'t in New York', NY, (p) => { m1(p).steps[6].to = '@wacker'; }, /"@wacker" is not a place in New York/);
  bad('bike text on a car: "pedal" in a Vandal GT mission objective', NY, (p) => { m1(p).steps[6].objective = 'Pedal **Rae** to the gallery'; }, /says "Pedal".*Vandal GT, a car/);
  bad('bike text on a car: "your bike" in dialogue', NY, (p) => { m1(p).steps[5].text = 'Nice bike. Is your bike always this fast?'; }, /says "your bike"/);
  bad('a car renamed a bike (a stock hypercar given the id red-bike)', NY, (p) => { p.vehicles.push({ stock: 'roadster', id: 'red-bike' }); m1(p).vehicle = 'red-bike'; }, /red-bike.*calls a car a "bike"/);
  sheetOnly('a car renamed a bike (a car sheet labelled Red Bike)', () => bad('a car renamed a bike (a car sheet labelled Red Bike)', SF, (p) => { p.vehicles[0].label = 'Red Bike'; }, /calls a car a "Bike"/));
  bad('a real bicycle sheet: planned, not built, never faked with a car', SF, (p) => { p.vehicles[0] = { v: 1, id: 'rides.red-one', label: 'Red One', noun: 'car', family: 'bicycle', class: 'sports' }; for (const m of p.acts[0].missions) m.vehicle = 'rides.red-one'; p.ride = 'rides.red-one'; }, /a bicycle is planned, not built yet/);
  bad('the dog written as a person ("the family dog" with a human sheet)', NY, (p) => { p.cast[1].sheet.role = 'the family dog'; }, /makes a person into a dog/);
  bad('a pet with another species\' name ("Kitten" the dog)', SF, (p) => { p.pets[0].name = 'Kitten'; }, /names a Kitten, but it is a dog/);
  bad('Christmas dressing in summer', SF, (p) => { p.dressing.season = 'summer'; }, /christmas in summer/);
  bad('snow in summer', NY, (p) => { p.dressing.weather = 'snow'; p.dressing.season = 'summer'; }, /snow in summer/);
  { const p = clone(NY); m1(p).steps[5].text = 'I grew up in Chicago, you know.'; const r = gatePack(p);
    ok('another city named in dialogue is a warning, not a refusal (people come from places)', r.ok && r.warnings.some((w) => /Chicago/.test(w)), r.problems.join(' | ')); }

  console.log('\n  verbs and rides');
  bad('a hop in the Vandal GT (no thrusters): refused, never faked', NY, (p) => { m1(p).verbs.push('hop'); }, /"hop" \(from its verbs\) can't be done in the Vandal GT: it cannot hop/);
  bad('a hop written in an objective', NY, (p) => { m1(p).steps[6].objective = 'Hop the barrier on Prince St'; }, /"hop" \(from .*objective/);
  { const p = clone(NY); m1(p).steps[5].text = 'Hop in, we are late.'; const r = gatePack(p); ok('"hop in" (get in the car) is not a hop', r.ok, r.problems.join(' | ')); }
  sheetOnly('a hop on a car sheet with thrusters (abilities: hop) passes', () => { const p = clone(SF); p.vehicles[0].abilities = ['boost', 'hop']; p.acts[0].missions[0].verbs.push('hop'); const r = gatePack(p); ok('a hop on a car sheet with thrusters (abilities: hop) passes', r.ok, r.problems.join(' | ')); });
  bad('a drive on foot', NY, (p) => { m1(p).vehicle = 'on-foot'; }, /"drive" .* on foot: driving needs a vehicle/);
  bad('a chase on foot', NY, (p) => { p.acts[0].missions[1].vehicle = 'on-foot'; }, /"escape" .* on foot/);
  bad('more passengers than seats (three in a two-seat Roadster)', NY, (p) => { p.vehicles = [{ stock: 'roadster' }]; p.ride = 'roadster'; for (const m of p.acts[0].missions) m.vehicle = 'roadster'; m1(p).steps.splice(4, 0, { type: 'passenger', who: 'nico' }); }, /2 passengers board the Roadster, which seats 2/);
  bad('a mission vehicle that isn\'t in the pack', NY, (p) => { m1(p).vehicle = 'trailhand'; }, /vehicle "trailhand" is not one of the vehicles/);

  console.log('\n  places and the city');
  bad('a drive to a walk-only place (Pier 48 is off the lanes)', SF, (p) => { p.acts[0].missions[0].steps[2].stops[0] = '@pier48'; }, /Pier 48.*off the lanes, a walk target/);
  bad('a drive to the FDR (no lanes in the route graph)', NY, (p) => { m1(p).steps[6].to = '@fdr'; }, /no lanes in the route graph/);
  bad('an alias that shadows a city place', NY, (p) => { p.places.soho = { '@': 'les', name: 'somewhere else' }; }, /already has a place "soho"/);
  bad('a raw coordinate instead of a place name', NY, (p) => { m1(p).steps[6].to = { x: 10, z: 20 }; }, /is a coordinate; a pack names places/);
  bad('an unknown place, with a suggestion', NY, (p) => { m1(p).steps[6].to = '@tribecca'; }, /did you mean "tribeca"/);
  bad('a San Francisco camera point in New York', NY, (p) => { m1(p).steps.splice(1, 0, { type: 'cutscene', shots: [{ cam: 'bridge-mid', dur: 3 }] }); }, /"bridge-mid" is not a camera point of New York/);
  bad('an unknown city build', NY, (p) => { p.base.cityBuild = 'ny-latest'; }, /not a build of New York/);
  bad('a city the Story Kit doesn\'t have', NY, (p) => { p.base.city = 'chicago'; }, /base\.city: "chicago" is not one of ny, sf/);

  console.log('\n  a Mog keeps its parent\'s base');
  const mog = (edit: (p: any) => void) => { const p = clone(NY); p.id = 'night-fares-xmas'; p.parent = 'night-fares'; edit(p); return p; };
  { const r = gatePack(mog((p) => { p.dressing = { time: 'midnight', season: 'winter', weather: 'snow', holiday: ['christmas'] }; m1(p).title = 'A Snowy First Fare'; }), { parent: NY });
    ok('a Mog that keeps the base and changes the dressing and the story passes', r.ok, r.problems.join(' | ')); }
  bad('a Mog that moves the city (New York to San Francisco)', mog((p) => { p.base.city = 'sf'; p.base.cityBuild = 'sf-bc7d0b3-1'; p.places = {}; for (const m of p.acts[0].missions) { m.start = '@ferry'; m.steps = [{ type: 'drive', to: '@emb_mission' }]; } }), () => {}, /keeps its parent's base/, { parent: NY });
  bad('a Mog that changes the engine build', mog((p) => { p.base.cityBuild = 'ny-bc7d0b3-2'; }), () => {}, /keeps its parent's base|not a build/, { parent: NY });
  bad('a Mog checked without its parent', mog(() => {}), () => {}, /checked against that parent, and none was given/);
  bad('a Mog that names another parent', mog((p) => { p.parent = 'fog-run'; }), () => {}, /parent must be "night-fares"/, { parent: NY });

  console.log('\n  the title is the world\'s own (Mog City is the engine, never a Create\'s or a Mog\'s name)');
  for (const t of ['Mog City: Night Shift', 'MOGCITY Nights', 'Night Shift in Mog-City', 'm.o.g. city', 'M0G CITY 2', 'Mög City'])
    bad(`a Create titled "${t}"`, NY, (p) => { p.title = t; }, /title: .* names Mog City/);
  bad('a kicker that says MOG CITY', NY, (p) => { p.kicker = 'MOG CITY'; }, /kicker: .* names Mog City/);
  bad('a Mog titled "Mog City Xmas"', mog((p) => { p.title = 'Mog City Xmas'; }), () => {}, /title: .* names Mog City.*this Mog/, { parent: NY });
  { const r = gatePack((() => { const p = clone(NY); p.title = 'Smog City'; return p; })()); ok('"Smog City" is its own title (not Mog City)', r.ok, r.problems.join(' | ')); }
  { const p = clone(NY); p.title = 'Mog City'; const r = gatePack(p, { own: true }); ok('Mog City\'s own story (gated { own: true } by the repo\'s checks only) may be titled Mog City', r.ok, r.problems.join(' | ')); }

  console.log('\n  a Create sets its own rules; a Mog keeps its parent\'s framework');
  { const p = clone(NY); p.hud.meters.push({ id: 'fares', label: 'FARES', kind: 'count', start: 0 }); p.hud.clock = { label: 'SHIFT', format: 'text' }; const r = gatePack(p);
    ok('a Create may set its own meters and clock', r.ok, r.problems.join(' | ')); }
  { const r = gatePack(mog((p) => { p.hud.meters[0].label = 'TIPS'; p.hud.clock.label = 'SHIFT'; m1(p).title = 'Snow Fares'; }), { parent: NY });
    ok('a Mog may reword its meters and clock and remix the story', r.ok, r.problems.join(' | ')); }
  bad('a Mog that adds a meter', mog((p) => { p.hud.meters.push({ id: 'fares', label: 'FARES', kind: 'count' }); }), () => {}, /keeps its parent's meters .* adds none/, { parent: NY });
  bad('a Mog that drops a meter', mog((p) => { p.hud.meters.pop(); for (const m of p.acts.flatMap((a: any) => a.missions)) delete m.hiddenMeters; }), () => {}, /keeps every meter its parent has|not a meter|not one of the story's meters/, { parent: NY });
  bad('a Mog that changes a meter\'s kind', mog((p) => { p.hud.meters[2].kind = 'pips'; p.hud.meters[2].pips = 5; }), () => {}, /keeps its parent's meter rules \(kind "bar", pips null\)/, { parent: NY });
  bad('a Mog that changes the clock', mog((p) => { p.hud.clock.format = 'text'; }), () => {}, /keeps its parent's clock/, { parent: NY });
  bad('a Mog that adds a kind of step (a fight)', mog((p) => { m1(p).steps.push({ type: 'fight', enemies: ['dispatch'], arena: '@soho', win: 'ko-all' }); }), () => {}, /keeps its parent's mission structure/, { parent: NY });

  console.log('\n  Mog City\'s engine (mogcity-1: every Create and Mog plays on Mog City)');
  const MC = { engine: 'mogcity-1', city: 'ny', cityBuild: 'ny-mogcity-1' };
  const onMc = (edit: (p: any) => void = () => {}) => { const p = clone(NY); p.base = { ...MC }; edit(p); return p; };
  { const r = gatePack(onMc()); const w = r.ok ? toRunnerPack(r.pack!) as any : null;
    ok('a New York pack on Mog City\'s engine passes, and its world names the engine', r.ok && w?.engine === 'mogcity-1' && w?.city === 'ny', r.problems.join(' | ')); }
  { const r = gatePack(onMc((p) => { m1(p).steps.push({ type: 'patrol', count: 1 }); }));
    ok('a step Mog City has no part for (patrol) is a warning there, never silent', r.warnings.some((x) => /'patrol' has no Mog City part yet/.test(x)), r.warnings.join(' | ')); }
  // (a stock car's paint: the hero's roadster built in it, paint only; Mog City wagmi/game.js reads the world's carPaint)
  { const lime = (paint: any) => onMc((p) => { p.vehicles.unshift({ stock: 'roadster', id: 'rides.lime', paint }); p.ride = 'rides.lime'; });
    const r = gatePack(lime('#76B900')), w = r.ok ? toRunnerPack(r.pack!) as any : null;
    ok("a stock hero car's paint goes to the world as carPaint, the car still the stock one", r.ok && w?.carPaint === '#76B900' && w?.car === 'roadster', r.problems.join(' | ') + ' ' + JSON.stringify({ car: w?.car, carPaint: w?.carPaint }));
    ok("a stock car's paint that is not a colour is refused", !gatePack(lime('lime green')).ok);
    const plain = gatePack(onMc()), wp = plain.ok ? toRunnerPack(plain.pack!) as any : null;
    ok('a world whose hero car has no paint of its own carries none (the car keeps its own)', plain.ok && wp && !('carPaint' in wp));
    const white = gatePack(lime('#E7E7E3')), ww = white.ok ? toRunnerPack(white.pack!) as any : null;
    ok("the roadster's own white is no paint (a world that names it is built as before: Mog City's own)", white.ok && ww && !('carPaint' in ww)); }
  ok("a set may be an arena's stage or a video call's office as a room (stage, office-kitchen ...)", ['stage', 'office-kitchen', 'office-exec', 'office-study'].every((x) => SET_ROOMS.includes(x)) && JSON.stringify(SCHEMA).includes('"office-kitchen"'));

  console.log('\n  a video call (vcall: every person in an office of their own, on webcam, in a call\'s layout; Mog City wagmi/storyrun/vcall.js)');
  { const CALL = () => ({ type: 'vcall', title: 'Gallery Sync', people: [{ who: 'player', office: 'study', muted: true }, { who: 'rae', office: 'kitchen', sub: 'the gallery' }, { who: 'nico', office: 'exec', late: true, blur: true }].slice(0, 2),
      lines: [{ who: 'rae', line: 'Can you hear me? Is it on?' }, { who: 'player', line: 'The camera is on your forehead.', muted: true }, { who: 'rae', line: "You're on mute.", how: 'deadpan' }, { do: 'unmute', who: 'player' },
        { who: 'player', line: 'The camera is on your forehead.', cut: 0.6 }, { who: 'rae', line: 'Better?', overlap: true },
        { do: 'share', who: 'rae', slide: { title: 'Tonight', lines: ['Doors at eight', 'The van at nine'], big: '9:00' } }, { do: 'freeze', who: 'rae' }, { do: 'wait', secs: 1 }, { do: 'drop', who: 'rae' }] });
    const three = () => { const c: any = CALL(); c.people.push({ who: 'dispatch', office: 'backstage' }); return c; };
    const withCall = (c: any) => onMc((p) => { m1(p).steps.splice(1, 0, c); });
    const r = gatePack(withCall(CALL())), w = r.ok ? toRunnerPack(r.pack!) as any : null, st = w?.missions[0].steps[1];
    ok('a video call passes on Mog City\'s engine: its people, its lines and events, voiced as a cutscene\'s', r.ok && r.lines.filter((l) => /\.q\d+$/.test(l.id)).length === 5 && r.lines.some((l) => /\.q1$/.test(l.id) && l.who === 'nico'), r.problems.concat(r.warnings).join(' | '));
    ok('the runner\'s video call: people and speakers by name, the hero as player, a line\'s text, an event as it was',
      st?.type === 'vcall' && st.people[1].who === 'Rae Okafor' && st.people[0].who === 'player' && st.lines[0].who === 'Rae Okafor' && st.lines[0].text === 'Can you hear me? Is it on?' && st.lines[0].line === undefined && st.lines[3].do === 'unmute' && st.lines[4].cut === 0.6 && st.lines[6].slide.big === '9:00', JSON.stringify(st?.lines?.slice(0, 5)));
    { const c: any = CALL(); c.people[1].who = 'nico'; c.lines = c.lines.map((l: any) => ({ ...l, ...(l.who === 'rae' ? { who: 'nico' } : {}) })); const r2 = gatePack(withCall(c)); ok('the hero by id and as player on one call is one person twice', !r2.ok && r2.problems.some((x) => /on this call twice/.test(x)), r2.problems.join(' | ')); }
    bad('a video call with a voice-only person on it', withCall(three()), () => {}, /voiceOnly .* a video call shows everyone/);
    bad('a video call of one', withCall({ ...CALL(), people: [{ who: 'rae', office: 'kitchen' }], lines: [{ who: 'rae', line: 'Hello?' }] }), () => {}, /people|2 to 6/);
    bad('a video call in an office that is not one', withCall(CALL()), (p) => { m1(p).steps[1].people[1].office = 'castle'; }, /office|castle/);
    bad('a line by someone not on the call', withCall(CALL()), (p) => { m1(p).steps[1].lines.push({ who: 'dispatch', line: 'Copy.' }); }, /"dispatch" is not on this call/);
    bad('a late person talking before they join', withCall(CALL()), (p) => { const s = m1(p).steps[1]; s.people[1].late = true; }, /talks before joining/);
    bad('someone talking after they dropped', withCall(CALL()), (p) => { m1(p).steps[1].lines.push({ who: 'rae', line: 'Still here.' }); }, /after dropping/);
    bad('a share with no slide', withCall(CALL()), (p) => { delete m1(p).steps[1].lines[6].slide; }, /a share shows a slide/);
    bad('a call event that is not one', withCall(CALL()), (p) => { m1(p).steps[1].lines.push({ do: 'teleport', who: 'rae' }); }, /teleport|do/);
    bad('a call with only events', withCall(CALL()), (p) => { m1(p).steps[1].lines = [{ do: 'mute', who: 'rae' }]; }, /says something/);
    bad('markup on a shared slide (its words are read as every on-screen word is)', withCall(CALL()), (p) => { m1(p).steps[1].lines[6].slide.lines = ['Go <b>now</b>']; }, /carries markup/);
    bad('markup in a slide\'s big number', withCall(CALL()), (p) => { m1(p).steps[1].lines[6].slide.big = '<i>9</i>'; }, /carries markup/);
    { const c: any = CALL(); c.lines = c.lines.filter((l: any) => l.line !== "You're on mute."); const r3 = gatePack(withCall(c)); ok('a line said on mute that nobody points out is a note, not a refusal', r3.ok && r3.warnings.some((x) => /said on mute/.test(x)), r3.problems.concat(r3.warnings).join(' | ')); }
    { const c: any = { ...CALL(), people: CALL().people.map((x: any) => ({ who: x.who, office: x.office })), lines: [{ who: 'rae', line: 'Hello?' }, { who: 'player', line: 'Hi.' }] }; const r4 = gatePack(withCall(c)); ok('a call with no call life gets a note', r4.ok && r4.warnings.some((x) => /no call life/.test(x)), r4.problems.concat(r4.warnings).join(' | ')); }
    { const CUT = { type: 'cutscene', shots: [{ cam: 'player', dur: 3, say: 'rae', line: 'Is it on? Can everyone see me?' }] };
      const g0 = gatePack(onMc((p) => { m1(p).steps.splice(1, 0, CUT); })), kid = clone(g0.pack); m1(kid).steps[1] = CALL(); const r5 = gatePack(kid, { parent: g0.pack });
      ok('a Mog may play its parent\'s cutscene as a video call', g0.ok && !r5.problems.some((x) => /mission structure/.test(x)), g0.problems.concat(r5.problems).join(' | '));
      const g1 = gatePack(onMc()), kid2 = clone(g1.pack); m1(kid2).steps.splice(1, 0, CALL()); const r6 = gatePack(kid2, { parent: g1.pack });
      ok('a Mog of a world with no scene of talk adds no video call (its structure kept)', r6.problems.some((x) => /'vcall'.*mission structure/.test(x)), r6.problems.join(' | ')); }
    { const r7 = gatePack(onMc((p) => { const c = m1(p).steps.find((x: any) => x.type === 'call') || m1(p).steps.flatMap((x: any) => x.during || []).find((x: any) => x.type === 'call'); c.who = 'rae'; c.inCar = true; c.video = { office: 'backstage' }; }));
      ok('a car-phone call may be a video call on the car\'s screen (video: { office })', r7.ok, r7.problems.join(' | ')); }
    bad('a video call on the car\'s screen from a voice-only caller', onMc(), (p) => { const c = m1(p).steps.flatMap((x: any) => [x, ...(x.during || [])]).find((x: any) => x.type === 'call'); c.who = 'dispatch'; c.inCar = true; c.video = { office: 'exec' }; }, /voiceOnly .* a video call shows the caller/);
    bad('a video call off Mog City\'s engine', NY, (p) => { m1(p).steps.splice(1, 0, CALL()); }, /video call plays on Mog City's engine/);
  }

  console.log('\n  the play steps a long story needs (Mog City\'s runner plays them: stealth, convoy, ally, roadblock, a passenger\'s ride, timers by name, the money goal)');
  ok('only patrol and wallet are still unplayed on Mog City (the rest are played)', JSON.stringify(MOGCITY_STUBS) === '["patrol","wallet"]', JSON.stringify(MOGCITY_STUBS));
  const play = (edit: (p: any) => void = () => {}) => onMc((p) => {
    p.hud.meters[0] = { id: 'cash', label: 'RANSOM', kind: 'money', start: 345000, min: 0, max: 1000000, goal: 1000000 };
    m1(p).time = 'midday';
    m1(p).steps = [
      { type: 'timer', name: 'school', seconds: 240, label: 'SCHOOL', fail: 'soft', set: { meters: { cash: { add: -5000 } } } },
      { type: 'ally', id: 'rae-drives', who: 'rae', ally: 'rae', name: "Rae's car", from: '@tribeca', to: 'player', secs: 60 },
      { type: 'convoy', ally: 'rae', route: ['@soho', '@les'], band: [6, 55], label: 'RAE', fail: 'hard' },
      { type: 'timer', name: 'school', add: -30 },
      { type: 'passenger', who: 'rae', from: '@soho', to: '@pickup', limit: 35, fail: 'soft', set: { meters: { cash: { add: -1000 } } }, comfort: { label: 'RAE', lines: [{ below: 0.4, who: 'rae', text: 'Easy. Please.' }] } },
      { type: 'roadblock', at: '@les', cars: 3, kind: 'crew', crew: 2, to: '@gallery', text: 'They blocked Orchard St.' },
      { type: 'drive', to: '@gallery', stopTimer: 'school' },
      { type: 'stealth', units: [{ '@': 'soho' }, { '@': 'soho', roam: 20, side: 1 }], to: '@gallery', hint: 'Keep out of the cones.' },
      { type: 'stealth', units: [{ '@': 'soho' }], secs: 15, onDetect: { set: { meters: { cash: { add: -2000 } } } } },
      { type: 'car', name: 'van', car: 'minivan', color: '#2F5D3A', at: '@sidedoor' },
      { type: 'trigger', area: { '@': 'soho', r: 120 }, cue: 'walkie2' },
      { type: 'drive', to: '@sidedoor', during: [
        { at: 1, type: 'call', who: 'rae', auto: true, inCar: true, lines: [{ who: 'rae', text: 'I see the van on the map.' }], hold: { pause: [{ who: 'rae', text: 'Who is it? I will hold.' }], resume: [{ who: 'rae', text: 'Back. Where was I.' }] } },
        { at: 8, type: 'call', who: 'dispatch', interrupts: true, lines: [{ who: 'dispatch', text: 'Car nine, where are you?' }] }] },
      { type: 'car', name: 'van', remove: true },
    ];
    p.places.sidedoor = { '@': 'soho', name: 'the side door', offset: { right: 24, fwd: 0 } };
    edit(p);
  });
  { const r = gatePack(play()), w = r.ok ? toRunnerPack(r.pack!) as any : null, st = w?.missions[0].steps || [];
    ok('stealth, an ally\'s car, a convoy with it, a passenger\'s ride with a limit and comfort, a roadblock, timers by name: all pass on mogcity-1, none a stub', r.ok && !r.warnings.some((x) => /has no Mog City part/.test(x)), r.problems.concat(r.warnings).slice(0, 4).join(' | '));
    ok('the runner gets them with display names (an ally\'s driver, a passenger\'s comfort lines), the money goal and the mission\'s pinned time',
      !!w && st[1].who === 'Rae Okafor' && st[1].to === 'player' && st[4].comfort.lines[0].who === 'Rae Okafor' && w.hud.meters[0].goal === 1000000 && w.missions[0].time === 'midday', JSON.stringify(st[4]?.comfort || null));
    ok('a parked car, a walkie cue, call waiting and a sub-place (offset) pass and reach the runner', r.ok && st[9]?.type === 'car' && st[10]?.cue === 'walkie2' && st[11]?.during?.[1]?.interrupts === true && w.places.sidedoor.offset.right === 24, JSON.stringify(st[11]?.during?.[1] || null));
    ok("the passenger's comfort line is voiced as every other line", r.lines.some((l) => l.text === 'Easy. Please.' && l.who === 'rae'), r.lines.map((l) => l.id).join(',')); }
  const stepAt = (p: any, type: string) => m1(p).steps.find((s: any) => s.type === type);
  bad("a convoy taking on an ally's car no ally step drives", play(), (p) => { stepAt(p, 'convoy').ally = 'nobody'; }, /no ally step before it .* drives a car "nobody"/);
  bad('a timer tightened that never started', play(), (p) => { m1(p).steps.splice(0, 1); }, /adds to the timer "school", which no timer step before it starts/);
  bad("a drive that beats a timer that isn't running", play(), (p) => { stepAt(p, 'drive').stopTimer = 'bank'; }, /stopTimer: no timer step before it starts "bank"/);
  bad('a speed limit on a passenger going nowhere', play(), (p) => { delete stepAt(p, 'passenger').to; delete stepAt(p, 'passenger').from; }, /a speed limit or comfort goes with a ride somewhere/);
  bad('a stealth with no watchers', play(), (p) => { stepAt(p, 'stealth').units = []; }, /units/);
  bad('a parked car taken away with no id', play(), (p) => { m1(p).steps.push({ type: 'car', remove: true }); }, /a car is taken away by its name/);
  { const r = gatePack(play((p) => { p.places.sidedoor.offset.right = 400; })); ok('a sub-place more than 60 m off its key is clamped to 60', r.ok && r.clamped.some((x) => /offset\.right/.test(x)), r.problems.concat(r.clamped).join(' | ')); }
  bad('an ally driving to a place the city does not have', play(), (p) => { stepAt(p, 'ally').to = '@atlantis'; }, /"@atlantis" is not a place in New York/);
  { const r = gatePack(play((p) => { p.hud.meters[0].goal = 0; })); ok('a money goal below $1 is clamped, as every number', r.ok && r.clamped.some((x) => /goal/.test(x)), r.problems.concat(r.clamped).join(' | ')); }
  bad('a roadblock on the older engine', NY, (p) => { m1(p).steps.push({ type: 'roadblock', at: '@les' }); }, /roadblock plays on Mog City's engine/);

  console.log('\n  a showcase (a first-party world from the repo, longer than a Create: gate rule 15)');
  const long = (id: string) => play((p) => {
    p.id = id;
    const mk = (a: number, k: number) => ({ ...clone(m1(p)), id: `PT-${a * 6 + k + 1}`, title: `Mission ${a * 6 + k + 1}` });
    p.acts = [0, 1, 2].map((a) => ({ id: `act${a + 1}`, name: `ACT ${'I'.repeat(a + 1)}`, missions: [0, 1, 2, 3, 4, 5].map((k) => mk(a, k)) }));
  });
  { const L = long(SHOWCASE_PACKS[0]), r = gatePack(L, { showcase: true }), plain = gatePack({ ...L, id: 'a-creators-world' });
    ok(`a showcase (${SHOWCASE_PACKS[0]}) may hold ${L.acts.flatMap((a: any) => a.missions).length} missions in acts of 6 (up to ${SHOWCASE.missionsPerAct} each, ${SHOWCASE.acts} acts)`, r.ok, r.problems.slice(0, 3).join(' | '));
    ok('the same pack without the showcase flag is held to a Create\'s limits', !plain.ok && plain.problems.some((x) => /the limit is 6|at most 9/.test(x)), plain.problems.slice(0, 2).join(' | ')); }
  { const r = gatePack(long('a-creators-world'), { showcase: true });
    ok('only a world listed in SHOWCASE_PACKS may be gated as a showcase', !r.ok && r.problems.some((x) => /A showcase is one of GameMog's own worlds/.test(x)), r.problems.join(' | ')); }
  { const r = gatePack(long(SHOWCASE_PACKS[0]), { showcase: true, parent: gatePack(onMc()).pack });
    ok('a Mog is never a showcase', !r.ok && r.problems.some((x) => /never a Mog/.test(x)), r.problems.join(' | ')); }
  { const G = (sc: boolean) => { const p = long(SHOWCASE_PACKS[0]); p.vehicles = [{ stock: 'gt', id: 'johns-car', label: "John's car", plate: 'JM 0838' }]; p.ride = 'johns-car'; for (const a of p.acts) for (const m of a.missions) m.vehicle = 'johns-car'; return gatePack(sc ? p : { ...p, id: 'a-creators-world' }, { showcase: sc }); };
    const r = G(true), w = r.ok ? toRunnerPack(r.pack!) as any : null, plain = G(false);
    ok("a showcase drives the Marin GT (stock gt): the runner gets car { model: 'mogcity/gt', label, plate }", r.ok && w?.car?.model === 'mogcity/gt' && w.car.plate === 'JM 0838' && w.car.label === "John's car", r.problems.slice(0, 2).join(' | ') + JSON.stringify(w?.car));
    ok('a Create never drives it', !plain.ok && plain.problems.some((x) => /driven only in GameMog's own showcase worlds/.test(x)), plain.problems.slice(0, 2).join(' | ')); }
  { const G = (sc: boolean) => { const p = long(SHOWCASE_PACKS[0]); p.vehicles = [{ stock: 'wedge', id: 'tensore', label: 'Tensore', paint: '#76B900' }]; p.ride = 'tensore'; for (const a of p.acts) for (const m of a.missions) m.vehicle = 'tensore'; return gatePack(sc ? p : { ...p, id: 'a-creators-world' }, { showcase: sc }); };
    const r = G(true), w = r.ok ? toRunnerPack(r.pack!) as any : null, plain = G(false);
    ok("a showcase drives the Tensore (stock wedge): the runner gets car { model: 'mogcity/wedge', label, paint }, no carPaint", r.ok && w?.car?.model === 'mogcity/wedge' && w.car.paint === '#76B900' && w.car.label === 'Tensore' && w.carPaint == null, r.problems.slice(0, 2).join(' | ') + JSON.stringify(w?.car));
    ok('a Create never drives the Tensore', !plain.ok && plain.problems.some((x) => /driven only in GameMog's own showcase worlds/.test(x)), plain.problems.slice(0, 2).join(' | ')); }
  // a Mog of a showcase keeps the showcase's limits (the owner, 7 Nov: "DO NOT close Mogs for Pickup Time")
  { const parent = gatePack(long(SHOWCASE_PACKS[0]), { showcase: true }).pack!;
    const mog = { ...long('pt-mog'), parent: SHOWCASE_PACKS[0] }, r = gatePack(mog, { parent });
    ok(`a Mog of a showcase (${SHOWCASE_PACKS[0]}) is held to the showcase's limits, not a Create's (${mog.acts.flatMap((a: any) => a.missions).length} missions pass)`, r.ok, r.problems.slice(0, 3).join(' | '));
    const deeper = { ...long('pt-mog-2'), parent: 'pt-mog' }, r2 = gatePack(deeper, { parent: r.pack, showcaseLine: true }), r3 = gatePack(deeper, { parent: r.pack });
    ok('a Mog of that Mog keeps them when the store traced its line to the showcase (showcaseLine), and only then', r2.ok && !r3.ok && r3.problems.some((x) => /the limit is 6|at most 9/.test(x)), [...r2.problems, ...r3.problems].slice(0, 3).join(' | ')); }
  // 19. licensed names (the owner, 30 Nov): only an owner-published showcase may name real brands, with his attestation
  { const LIC = { names: ['Waymo', 'PlayStation'], attestation: 'The owner confirmed in writing that this world may name these brands.', by: 'owner', date: '2026-11-30' };
    const sc = gatePack({ ...long(SHOWCASE_PACKS[0]), licensed: LIC }, { showcase: true });
    ok('a showcase may carry `licensed` (names and the owner\'s attestation)', sc.ok, sc.problems.slice(0, 3).join(' | '));
    const cr = gatePack(onMc((p) => { p.licensed = LIC; }));
    ok('a Create is refused `licensed`: real brands stay refused by default', !cr.ok && cr.problems.some((x) => /^licensed: real names are licensed only/.test(x)), cr.problems.join(' | '));
    const parent = gatePack(long(SHOWCASE_PACKS[0]), { showcase: true }).pack!;
    const mg = gatePack({ ...long('pt-mog'), parent: SHOWCASE_PACKS[0], licensed: LIC }, { parent });
    ok('a Mog of a showcase is refused `licensed`', !mg.ok && mg.problems.some((x) => /^licensed:/.test(x)), mg.problems.join(' | '));
    const weak = gatePack({ ...long(SHOWCASE_PACKS[0]), licensed: { ...LIC, attestation: 'yes' } }, { showcase: true });
    const notOwner = gatePack({ ...long(SHOWCASE_PACKS[0]), licensed: { ...LIC, by: 'creator' } }, { showcase: true });
    ok('a licence needs the owner\'s written attestation (by: owner)', !weak.ok && !notOwner.ok, [...weak.problems, ...notOwner.problems].slice(0, 2).join(' | '));
    ok('isLicensed reads whole words of the licensed names, any case', isLicensed('waymo', LIC) && isLicensed('PLAYSTATION', LIC) && !isLicensed('reddit', LIC) && !isLicensed('way', LIC)); }
  { const r = gatePack({ ...play(), id: SHOWCASE_PACKS[0] });
    ok(`no Create may take a showcase's id (${SHOWCASE_PACKS[0]})`, !r.ok && r.problems.some((x) => /id of one of GameMog's own worlds/.test(x)), r.problems.join(' | ')); }
  { const users = ['lib', 'app'].flatMap((d) => readdirSync(d, { recursive: true }).map(String).filter((f) => /\.(ts|tsx|mjs|js)$/.test(f)).map((f) => `${d}/${f}`)).filter((f) => /showcase\s*:/.test(R(f)));
    ok('the store, the builder and the pages never gate a showcase (no "showcase:" in lib/ or app/)', users.length === 0, users.join(', ')); }
  { const r = gatePack(onMc((p) => { p.dressing.weather = 'fog'; }));
    ok('weather Mog City does not draw yet (fog) is kept as the setting and noted', r.ok && r.warnings.some((x) => /Mog City does not show fog yet/.test(x)), r.warnings.join(' | ')); }
  { const r = gatePack(onMc((p) => { p.dressing.weather = 'rain'; }));
    ok('weather Mog City draws (rain) passes with no weather note', r.ok && !r.warnings.some((x) => /dressing\.weather/.test(x)), r.warnings.join(' | ')); }
  { const r = gatePack(onMc((p) => { m1(p).steps.unshift({ type: 'scene', name: 'm1.arrival' }); }));
    ok('a scene step (one of Mog City\'s set pieces) passes on mogcity-1, with a note when the hero is not Dan', r.ok && r.warnings.some((x) => /m1\.arrival" is Mog City's own set piece/.test(x)), r.problems.concat(r.warnings).join(' | ')); }
  bad('a scene step on the older engine', NY, (p) => { m1(p).steps.unshift({ type: 'scene', name: 'opening' }); }, /needs Mog City's engine/);
  bad('a set piece Mog City does not have', onMc(), (p) => { m1(p).steps.unshift({ type: 'scene', name: 'm9.finale' }); }, /scene|name/);
  // (30 Nov: Mog City plays San Francisco too, sf-mogcity-1, Hotel Week's city; a build it does not have is still refused)
  bad('San Francisco on Mog City\'s engine at a build it does not have', SF, (p) => { p.base = { ...MC, city: 'sf', cityBuild: 'sf-bc7d0b3-1' }; }, /is not a build of San Francisco on mogcity-1/);
  bad('the older engine\'s build on mogcity-1', onMc(), (p) => { p.base.cityBuild = 'ny-bc7d0b3-1'; }, /not a build of New York on mogcity-1/);
  { const r = gatePack(mog((p) => { p.base = { ...MC }; }), { parent: NY });
    ok('a Mog of an older (storykit-1) world moves to Mog City\'s engine in the same city', r.ok, r.problems.join(' | ')); }
  { const P = onMc((p) => { p.id = 'night-fares'; }); const r = gatePack(mog((p) => { p.base = { ...MC }; }), { parent: gatePack(P).pack! });
    const back = gatePack(mog(() => {}), { parent: gatePack(P).pack! });
    ok('a Mog of a Mog City world stays on Mog City\'s engine (never back to the older one)', r.ok && !back.ok && back.problems.some((x) => /keeps its parent's base/.test(x)), back.problems.join(' | ')); }

  console.log('\n  people, voices and likeness');
  bad('a likeness field on a person', NY, (p) => { p.cast[1].lookalike = 'a famous singer'; }, /no field for a real person's face, voice or likeness/);
  bad('"looks like" a named person in a logline', NY, (p) => { p.cast[1].sheet.logline = 'Looks like Zendaya on a bad day.'; }, /points at a real person's likeness/);
  bad('a voice description that "sounds like" someone', NY, (p) => { p.cast[2].voice.description = 'sounds like a famous newsreader'; }, /likeness/);
  bad('an age under 16 (refused, never clamped up)', NY, (p) => { p.cast[1].sheet.identity.age = 12; }, /identity\.age: 12 is outside 16\.\.92/);
  bad('a seen person with no sheet', NY, (p) => { delete p.cast[1].sheet; }, /needs a Character Forge sheet/);
  bad('a voice-only person boarding as a passenger', NY, (p) => { m1(p).steps[3].who = 'dispatch'; }, /"dispatch" is voiceOnly/);
  bad('a speaker who isn\'t in the cast', NY, (p) => { m1(p).steps[0].who = 'mama'; }, /"mama" is not in the cast/);
  bad('a pet speaking a line', SF, (p) => { p.acts[0].missions[0].steps.push({ type: 'say', who: 'moon', text: 'Woof.' }); }, /pets don't speak lines/);
  bad('a sheet and a voice block that name different voices', NY, (p) => { p.cast[1].sheet.voice.id = 'someone-else'; }, /its sheet speaks with "someone-else"/);
  bad('a blend with no English stock voice as its base', NY, (p) => { p.cast[1].voice = { id: 'rae-v1', blend: { ef_dora: 1 }, description: 'warm' }; }, /needs an English stock voice/);
  bad('a voice block with neither a Kokoro voice nor a blend', NY, (p) => { p.cast[1].voice = { id: 'rae-v1', description: 'warm' }; }, /matches none of its forms/);
  { const p = clone(NY); p.cast[1].voice.speed = 3; p.cast[1].voice.pitch = -9; m1(p).traffic = 4; const r = gatePack(p);
    ok('numbers out of range are clamped, not refused (voice speed 3, pitch -9, traffic 4)', r.ok && r.pack.cast[1].voice.speed === 1.2 && r.pack.cast[1].voice.pitch === -2.5 && r.pack.acts[0].missions[0].traffic === 1 && r.clamped.length === 3, r.clamped.join(' | ') || r.problems.join(' | ')); }

  console.log('\n  text, references and the voice manifest');
  bad('a title over its limit', NY, (p) => { p.title = 'N'.repeat(49); }, /title: 49 characters, the limit is 48/);
  bad('markup in a line', NY, (p) => { m1(p).steps[0].text = 'Go <b>now</b>'; }, /carries markup/);
  bad('a blocked word', NY, (p) => { m1(p).stakes = 'What the ' + 'shpx'.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)) + ' is this.'; }, /a word GameMog doesn't allow/);
  bad('an unknown {token}', NY, (p) => { m1(p).steps[6].objective = 'Drop {player} at the gallery'; }, /\{player\} is not a token/);
  bad('a field the schema doesn\'t have (no code in a pack)', NY, (p) => { m1(p).onStart = 'alert(1)'; }, /"onStart" is not a field here/);
  bad('a step kind the runner doesn\'t have', NY, (p) => { m1(p).steps.push({ type: 'swim' }); }, /"swim" is not a step kind/);
  bad('a reward on a meter the story doesn\'t have', NY, (p) => { m1(p).reward.meters.respect = 5; }, /the meter "respect" is not one of the story's meters/);
  bad('a goto to no step', NY, (p) => { m1(p).steps[4].options[0].goto = 'nowhere'; }, /no step is "nowhere"/);
  bad('two missions with one id across acts', NY, (p) => { p.acts.push({ id: 'act2', missions: [clone(m1(p))] }); }, /Two missions are NF-1/);
  bad('more than 9 missions', NY, (p) => { p.acts = [0, 1].map((a) => ({ id: `act${a}`, missions: [0, 1, 2, 3, 4].map((i) => ({ ...clone(m1(p)), id: `M${a}-${i}` })) })); }, /10 missions; a story has at most 9/);
  bad('a pack over 160 KB', NY, (p) => { p.junk = 'x'.repeat(170_000); }, /bytes; the limit is 160000/);
  bad('a v1 pack', NY, (p) => { p.storykit = 1; }, /storykit must be 2/);
  bad('a voice clip for a line that doesn\'t exist', NY, (p) => { p.voices = { 'NF-1.s9': { voice: 'rae', status: 'pending' } }; }, /voices\.NF-1\.s9: there is no such line/);
  bad('a voice clip in the wrong voice', NY, (p) => { p.voices = { 'NF-1.s0': { voice: 'rae', status: 'pending' } }; }, /the line is dispatch's, the clip is "rae"'s/);
  bad('a ready clip with no file', NY, (p) => { p.voices = { 'NF-1.s0': { voice: 'dispatch', status: 'ready' } }; }, /ready, but no clip/);
  bad('a clip for an older text of the line', NY, (p) => { p.voices = { 'NF-1.s0': { voice: 'dispatch', status: 'ready', clip: 'voices/night-fares/nf-1-s0.ogg', hash: lineHash('Fare waiting. Go.') } }; }, /older text of the line/);
  bad('a clip outside the pack\'s voice folder', NY, (p) => { p.voices = { 'NF-1.s0': { voice: 'dispatch', status: 'ready', clip: 'https://example.com/a.ogg' } }; }, /voices\.NF-1\.s0\.clip/);
  { const p = clone(NY); p.voices = { 'NF-1.s0': { voice: 'dispatch', status: 'ready', clip: 'voices/night-fares/nf-1-s0.ogg', hash: lineHash('Fare waiting on Orchard. Go.') } }; const r = gatePack(p);
    ok('a ready clip for the current text is taken into the line list', r.ok && r.lines.find((l) => l.id === 'NF-1.s0')?.status === 'ready' && r.lines.filter((l) => l.status === 'pending').length === 7, r.problems.join(' | ')); }

  console.log('\n  the creators\' packs (storykit/packs) and their built fixtures (npm run storykit:pack)');
  const forgeRt = R('scripts/forge/clips-runtime.mjs'), served = R('public/storykit/forge/clips.js');
  ok('the headshots\' clip binder (forge/clips.js) is the forge\'s clips-runtime.mjs', served.endsWith(forgeRt));
  for (const f of readdirSync('storykit/packs').filter((x) => x.endsWith('.json'))) {
    const id = f.replace(/\.json$/, ''), src = JSON.parse(R(`storykit/packs/${f}`));
    // (a showcase in a hometown, Jensen Heist: gated with its town's table, below; it has no built fixture here)
    if (src?.base?.city === 'hometown') continue;
    // (Hotel Week: its world is Mog City's own tool's (tools/storyrun/hw-world.mts), its bodies private, published from its
    // record (scripts/storykit-showcase-hotel.ts --export, deploy/migrate.mjs 2026-12-01-hotel-week): no built fixture or
    // forged cast here; its gate and its story's own checks are hwGate's)
    if (id === 'hotel-week') { const h = hwGate(); ok('hotel-week: passes the gate as a showcase and its story\'s own checks (scripts/storykit-showcase-hotel.ts --gate)', h.g.ok && !h.g.warnings.length && !h.story.length, [...h.g.problems, ...h.g.warnings, ...h.story].slice(0, 3).join(' | ')); continue; }
    const g = gatePack(src, { own: id === 'mog-city', showcase: SHOWCASE_PACKS.includes(id) });
    // (a showcase's story may name another city in its dialogue, as Pickup Time names Miami: the gate notes it, never on screen)
    const warns = g.warnings.filter((w: string) => !(SHOWCASE_PACKS.includes(id) && /\(dialogue, so allowed\)$/.test(w)));
    ok(`${id}: passes the gate with no warnings${SHOWCASE_PACKS.includes(id) ? ' (but another city named in dialogue)' : ''}`, g.ok && !warns.length && !g.clamped.length, g.problems.concat(warns, g.clamped).slice(0, 3).join(' | '));
    if (!g.ok) continue;
    const out = `public/storykit/packs/${id}.json`, want = JSON.stringify(runnerPackOf(g.pack), null, 1) + '\n';
    ok(`${id}: its built pack is current (npm run storykit:pack -- ${id})`, existsSync(out) && R(out) === want);
    // (Mog City's own story world, as deploy/migrate.mjs publishes it on the server: the record is this pack's, 5 Nov)
    if (id === 'mog-city') ok(`mog-city: ${OWN_RECORD}, the own world the migration publishes, is current (node --import ./scripts/ts-resolve.mjs scripts/storykit-own-world.ts --export)`, existsSync(OWN_RECORD) && R(OWN_RECORD) === ownRecord());
    // (Pickup Time, the showcase deploy/migrate.mjs publishes with its files: the record names each by its SHA-256, 7 Nov)
    if (id === SHOWCASE_ID) { const sp = showcaseProblems(); ok(`${id}: ${SHOWCASE_RECORD}, the showcase the migration publishes, its world and its clips are current (node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase.ts --export)`, !sp.length, sp.slice(0, 3).join(' | ')); }
    const v1 = JSON.parse(want), glbs = Object.values(v1.cast).map((c: any) => c.glb).filter(Boolean) as string[];
    const stamps = g.pack.cast.filter((c: any) => c.sheet).every((c: any) => existsSync(`public/storykit/cast/${id}/${c.id}.sheet.json`) && R(`public/storykit/cast/${id}/${c.id}.sheet.json`) === JSON.stringify(c.sheet, null, 1) + '\n');
    ok(`${id}: every seen person has a GLB forged from their current sheet (or a shipped one, cast[].model), and the clip pack is there`, glbs.length === g.pack.cast.filter((c: any) => c.sheet || (c.model && !c.voiceOnly)).length && glbs.every((p) => existsSync(`public/storykit/${p}`)) && stamps && existsSync(`public/storykit/${v1.clips}`), glbs.join(' '));
    const res = runnerProblems(v1, g.pack.base.city);
    ok(`${id}: the runner's pack holds its shape and every place resolves`, !res.length, res.slice(0, 3).join(' | '));
    // its voices: each spoken line's clip is named by its line hash and its speaker's voice key; the clips the
    // creator's browser stored (packs/<id>/voice/manifest.json) are on disk and match their names
    const vp = v1.voice, man = readManifest('.', id), vs = vp ? voiceStatus('.', id, vp.lines) : null;
    ok(`${id}: every spoken line has a clip name (line hash + voice key, + its how when it has one); prompts are shown, not voiced`, !!vp && vp.lines.length > 0 && vp.lines.every((l: any) => l.clip === (l.how ? clipBase(l.text, vp.cast[l.who]?.block, l.how) : `${lineHash(l.text)}-${vp.cast[l.who]?.key}`)) && !vp.lines.some((l: any) => /\.p$/.test(l.id)));
    ok(`${id}: its voice manifest's clips are on disk under their own names (${vs?.ready.length ?? 0} of ${vp?.lines.length ?? 0} voiced, ${vs?.stale.length ?? 0} stale)`,
      Object.entries(man.clips as Record<string, any>).every(([k, c]) => c.file.startsWith(k + '.') && k.startsWith(c.hash) && existsSync(`public/storykit/packs/${id}/voice/${c.file}`)));
    { const ogg = new Uint8Array(80); ogg.set([0x4f, 0x67, 0x67, 0x53]); const r1 = saveVoiceClip('.', id, '00000000-00000000.ogg', ogg), r2 = saveVoiceClip('.', id, '../x.ogg', ogg), r3 = saveVoiceClip('.', id, `${vp.lines[0].clip}.ogg`, new Uint8Array(80));
      ok(`${id}: the voice store takes only a current line's clip, by name and kind (no line, a path, not Ogg: refused)`, !r1.ok && r1.status === 409 && !r2.ok && r2.status === 400 && !r3.ok && r3.status === 415); }
  }
  // Mandi's Revenge (25 Nov): a showcase in a hometown (Chicago), gated with its town's table and pinned to it; its calls
  // on the foldable phone, the hero in the Kastell; its two leads are private premium bodies, so no GLB of theirs is here
  {
    const { g, town, raw } = mrGate(), P = g.pack;
    ok("mandis-revenge: passes its town's gate as a showcase (Chicago), pinned to that town", g.ok && !g.warnings.length && JSON.stringify(P?.base?.hometown?.tiles) === JSON.stringify(town.tileSet.hash), g.problems.concat(g.warnings).slice(0, 3).join(' | '));
    // (owner, 29 Nov: the audition call and the cutscenes after it are cut; Mission 1 opens on her walk to the Kastell)
    ok("mandis-revenge: the calls are on the foldable phone and the hero drives the Kastell (stock gwagon); Mission 1 opens on her walk to it (a board cutscene, the lens following her)", !!P && P.calls?.style === 'fold' && P.vehicles.find((v: any) => v.id === P.ride)?.stock === 'gwagon'
      && P.acts[0].missions[0].steps[0].type === 'cutscene' && !!P.acts[0].missions[0].steps[0].board && !!P.acts[0].missions[0].steps[0].shots?.[0]?.follow);
    // (27 Nov: the night's weather and the river bridge, MogCity chicago-weather js/weather.js, cities/sf/js/bascule.js)
    const m8 = P?.acts.flatMap((a: any) => a.missions).find((m: any) => m.id === 'BU-8'), br = m8?.steps.find((x: any) => x.type === 'bridge');
    const tail8 = m8?.steps.find((x: any) => x.type === 'tail');
    ok("mandis-revenge: every night mission drizzles (dressing.nightWeather), and M8's bridge is a set piece: it rises (10-15 degrees) as the Kastell comes down Michigan Ave behind the limo, with the hero shot (jump), before the tail that leads onto it",
      !!P && P.dressing.nightWeather === 'drizzle' && !!br && br.near > 0 && br.to >= 10 && br.to <= 15 && !!br.jump && !!br.checkpoint && m8.steps.indexOf(br) < m8.steps.indexOf(tail8) && tail8.route.includes('@north-ave') && !m8.steps.some((x: any) => x.type === 'cutscene' && x.id === 'jump'));
    { const bad = (f: (p: any) => void) => { const q = JSON.parse(JSON.stringify(raw)); f(q); return gateHometown(q, town, { showcase: true }); };
      const bu8 = (q: any) => q.acts.flatMap((a: any) => a.missions).find((m: any) => m.id === 'BU-8');
      const g1 = bad((q) => { bu8(q).weather = 'hail'; }), g2 = bad((q) => { q.dressing.nightWeather = 'snowstorm'; }), g3 = bad((q) => { bu8(q).steps.find((x: any) => x.type === 'bridge').at = '@nowhere'; }),
        g4 = bad((q) => { bu8(q).steps.find((x: any) => x.type === 'bridge').to = 40; });
      ok("mandis-revenge: a mission's weather and the night's are closed words, a bridge stands at a place of the town, and a jump off a steep leaf is warned", !g1.ok && !g2.ok && !g3.ok && g4.ok && g4.warnings.some((w: string) => /degrees/.test(w)), [g1.ok, g2.ok, g3.ok, g4.warnings.join(' | ')].join(' / ')); }
    // (28 Nov, the story pass: every drive, tail and convoy leg measured on the engine's GPS and inside the owner's 2 minutes)
    { const pp = P ? mrPacingProblems(P) : ['no pack'];
      ok(`mandis-revenge: every drive, tail and convoy leg has its measured route and takes at most ${MR_LEG_MAX} s at its pace`, !pp.length, pp.slice(0, 3).join(' | ')); }
    const glbs = readdirSync('public/storykit', { recursive: true }).map(String).filter((f) => /\.glb$/.test(f) && PREMIUM.some((id) => new RegExp(`(^|/)(mr-)?${id}\\.glb$`).test(f)));
    ok("mandis-revenge: no premium body (Mandi's, Jay's) is in the public repo", !glbs.length, glbs.join(' '));
    // (27 Nov: the record --export writes; the premium bodies named in it as private:<sha256>.glb, never copied here)
    const mp = mrProblems();
    ok(`mandis-revenge: ${existsSync(MR_RECORD) ? `${MR_RECORD} and its world are current, its premium bodies private, its art in` : 'its record waits (--export)'}`, !mp.length, mp.slice(0, 3).join(' | '));
  }
  // Jensen Heist (18 Nov): a showcase in a hometown (San Jose), gated with its town's table; its record waits for the
  // bodies and the voices (the migration waits with it), and is held current once written
  {
    const jp = jhProblems();
    // (the voices are in once deploy/migrations/jensen-heist/voice holds clips: jhVoiceProblems checks them against the plan)
    // (and the bodies: --bodies copies the hand-built cast's builds from jh-hero's storykit/handbuilt/ to BODIES; each one
    // in must be a GLB inside a body's limits and the same bytes as its source)
    const jhClips = existsSync(`${JH_DIR}/voice`) ? readdirSync(`${JH_DIR}/voice`).length : 0, jhB = jhBodyProblems(), nB = Object.keys(BODIES).length;
    ok(`jensen-heist: passes its town's gate as a showcase (San Jose), pinned to that town${existsSync(JH_RECORD) ? `, and ${JH_RECORD} is current` : jhClips ? ` (${jhClips} voice clips in, each a line of the plan; ${jhB.in} of ${nB} bodies in, ${jhB.sources} built; its record waits for the bodies)` : ' (its record waits for the bodies and the voices)'}`, !jp.length, jp.slice(0, 3).join(' | '));
    const { g, town } = jhGate(), P = g.pack!, steps = (P?.acts ?? []).flatMap((a: any) => a.missions).flatMap((m: any) => m.steps);
    const talk = steps.filter((x: any) => x.type === 'cutscene'), calls = steps.filter((x: any) => x.type === 'vcall');
    // (the owner, 18 Nov: every conversation a video call, the streets for action; the finale is played on the arena's
    // stage, a set of its own (room 'stage'), never a street)
    const street = talk.filter((x: any) => !x.set || x.set.room !== 'stage');
    ok(`jensen-heist: every conversation scene is a video call (${calls.length} calls; ${talk.length} stage scenes on the arena's stage set, no street cutscene)`, !!P && !street.length && calls.length >= 10);
    ok("jensen-heist: the hero's Tensore is the parody company's lime green, paint only", !!P && P.vehicles.find((v: any) => v.stock === 'wedge')?.paint === '#76B900');
    // (the owner, 18 Nov: "Mr. Big becomes Mr. Board": his own hand-built body, through --bodies like the rest of the cast)
    { const B = P?.cast.find((c: any) => c.id === 'board');
      ok('jensen-heist: Mr. Board is his own body (a sheet, jh-board.glb from storykit/handbuilt/board/board.glb), never Mog City\'s Mr. Big',
        !!B && !B.model && B.sheet?.name === 'Mr. Board' && BODIES.board === 'public/storykit/cast/hand/jh-board.glb' && BODY_SOURCES.board === 'storykit/handbuilt/board/board.glb'
        && !JSON.stringify(P).includes('mogcity/mrbig'), B ? JSON.stringify({ model: B.model, name: B.sheet?.name }) : 'no board'); }
    // (its CC BY 4.0 assets credited in its credit line, and the supercar never by the real car's name)
    ok('jensen-heist: its credit line names its CC BY 4.0 assets (the hair cards, the supercar) and no real car or maker',
      /POLYTRICITY/.test(JH_CREDIT) && /ALIEEEN/.test(JH_CREDIT) && /CC BY 4\.0/.test(JH_CREDIT) && !/lamborghini|revuelto|nvidia/i.test(JH_CREDIT), JH_CREDIT);
    // (the polish round, 19 Nov: the stage's lines play over their speakers (a camera on the one who says a one-line shot),
    // the applause on its feet, the chair plant shown at the arena stop, the offices matching their labels, Nico stays)
    const stageShots = talk.flatMap((x: any) => x.shots);
    const offSpeaker = stageShots.filter((sh: any) => sh.say && sh.cam && typeof sh.cam === 'object' && sh.cam.rel && sh.cam.rel !== sh.say);
    ok(`jensen-heist: every one-line stage shot is on its speaker (${stageShots.filter((sh: any) => sh.say).length} shots)`, !!P && !offSpeaker.length, offSpeaker.map((sh: any) => `${sh.say} on ${sh.cam.rel}: ${sh.line}`).slice(0, 3).join(' | '));
    ok("jensen-heist: the applause and the ovation are played to a house on its feet", !!P && ['st3a', 'st4a'].every((id) => talk.find((x: any) => x.id === id)?.set?.house === 'up'));
    const m1 = (P?.acts ?? [])[0]?.missions?.[0]?.steps ?? [], plant = m1.find((x: any) => x.type === 'npc' && x.push === 'chair');
    ok('jensen-heist: the chair plant is seen at the arena stop (a man in a lanyard wheeling it, a beat on him as Jensen asks)', !!plant && plant.lanyard === true && m1.some((x: any) => x.type === 'beat' && /mahogany chair/.test(x.say?.text || '')));
    const vc = (id: string) => calls.find((x: any) => x.id === id);
    ok('jensen-heist: the offices match their labels (Dex in the van, the green room is a green room)', !!P && vc('x1')?.people.find((p: any) => p.who === 'dex')?.office === 'van' && vc('h1')?.people.find((p: any) => p.who === 'board')?.office === 'greenroom' && vc('f3')?.people.find((p: any) => p.label === 'Jensen')?.office === 'greenroom');
    // (every tile, 19 Nov: the sub says where they are, so it must be the office drawn behind them: the first rule its sub
    // matches names that office, and a sub no rule knows is a problem too. "Lola's truck" is the truck, not a home kitchen;
    // "behind the van" is the lot, "the van" is the van; Marge wears her headset, so no tile says she has none)
    const SUB_OFFICE: [RegExp, string][] = [[/green room/i, 'greenroom'], [/truck/i, 'truck'], [/diner|booth/i, 'diner'], [/\bcar\b|black cars/i, 'car'],
      [/behind|\blot\b|dock|bins|in line/i, 'lot'], [/\bvan\b/i, 'van'], [/\bgreen\b|grass|lawn/i, 'green'], [/row one|seats|the house/i, 'house'],
      [/kitchen|oven/i, 'kitchen'], [/stage manager|headset/i, 'backstage'], [/remote|study/i, 'study'], [/loft|startup/i, 'startup'], [/office|tower/i, 'exec']];
    const tiles = calls.flatMap((x: any) => x.people.map((p: any) => ({ call: x.id, who: p.label || p.who, office: p.office, sub: p.sub || '' })));
    const offTile = tiles.filter((t: any) => { const r = SUB_OFFICE.find(([re]) => re.test(t.sub)); return !r || r[1] !== t.office || /no headset/i.test(t.sub); });
    ok(`jensen-heist: every call tile's sub names the office drawn behind it (${tiles.length} tiles)`, !!P && tiles.length > 0 && !offTile.length, offTile.map((t: any) => `${t.call} ${t.who}: "${t.sub}" in ${t.office}`).slice(0, 4).join(' | '));
    ok('jensen-heist: Nico is the car guy, not the driver (his card and TP-6\'s welcome agree)', !!P && !JSON.stringify(P).includes('Nico. Driver.') && JSON.stringify(P).includes('Nico. The car guy.'));
    ok('jensen-heist: Jensen drives himself all day; Nico keeps the oven (K1 never says "Nico, drive.")', !!P && !JSON.stringify(vc('k1')?.lines ?? []).includes('Nico, drive') && JSON.stringify(vc('k1')?.lines ?? []).includes("I'll mind the oven"));
    // (the owner, 19 Nov: Jensen drives the lime supercar, the Tensore (stock wedge, Mog City wagmi/storyrun/wedge.js), not
    // the stock roadster painted lime; every mission in it, and the runner gets it as car { model: 'mogcity/wedge' })
    { const w = toRunnerPack(P, { townName: 'San Jose' }) as any, ms = (P?.acts ?? []).flatMap((a: any) => a.missions);
      ok('jensen-heist: the hero drives the Tensore (stock wedge, the lime supercar), never the roadster or a town fleet car (no heroCar)', !!P && P.ride === 'tensore' && P.vehicles.length === 1 && P.vehicles[0].stock === 'wedge' && !P.heroCar && ms.every((m: any) => m.vehicle === 'tensore') && w.car?.model === 'mogcity/wedge' && w.car.paint === '#76B900' && w.carPaint == null, JSON.stringify(w.car)); }
    ok('jensen-heist: every seen person, Mr. Board too, has a hand-built body named for the migration (no shipped model)', !!P && P.cast.filter((c: any) => !c.voiceOnly).every((c: any) => !c.model && !!BODIES[c.id] && !!BODY_SOURCES[c.id]));
    ok(`jensen-heist: its town is San Jose (${town.placeId}), the box on its downtown (the stadium a place of it)`, town.placeId === 'us-0668000' && town.places.some((p: any) => p.kind === 'stadium')); }
  // the fight step (Mog City's street fighting, W.combat): test-fight is the worked example
  { const FT = JSON.parse(R('storykit/packs/test-fight.json')), fight = (p: any) => p.acts[0].missions[0].steps.find((s: any) => s.type === 'fight');
    bad('a fight against the hero himself', FT, (p) => { fight(p).enemies = ['nico', 'vance']; }, /"nico" is the hero/);
    bad('a fight against someone not in the cast', FT, (p) => { fight(p).enemies = ['vance', 'nobody']; }, /"nobody" is not in the cast/);
    bad('a fight against a voice-only person (no body)', FT, (p) => { p.cast.push({ id: 'desk', anchor: 'none', color: '#999999', voiceOnly: true, voice: { id: 'desk-v1', kokoro: 'bf_emma', description: 'a night desk' } }); fight(p).enemies = ['desk']; }, /"desk" is voiceOnly/);
    bad('a survive fight with no timer', FT, (p) => { const f = fight(p); f.win = 'survive'; delete f.timer; }, /a survive fight needs a timer/);
    bad('a fight in a place the city does not have', FT, (p) => { fight(p).arena = '@chicago-loop'; }, /"@chicago-loop" is not a place in New York/);
    bad('a fight with no one to fight', FT, (p) => { fight(p).enemies = []; }, /enemies/);
    const v1 = runnerPackOf(gatePack(FT).pack), f1 = v1.missions[0].steps.find((s: any) => s.type === 'fight'), f2 = v1.missions[1].steps.find((s: any) => s.type === 'fight');
    ok('a fight names its men as the runner does (display names; one named twice is two of him), its arena a place',
      f1.enemies.join() === 'Vance Okafor,Marko Lisic,Tomas Reyes' && f2.enemies.filter((n: string) => n === 'Vance Okafor').length === 2 && f1.arena === '@the-corner' && f2.win === 'survive' && f2.timer === 35);
  }
  { const NS = JSON.parse(R('storykit/packs/test-night-shift.json')), ns1 = (p: any) => p.acts[0].missions[0];
    const shotAt = (p: any) => ns1(p).steps.find((s: any) => s.type === 'cutscene').shots;
    bad('a close-up on a voice-only person (they have no body)', NS, (p) => { p.cast.push({ id: 'desk', anchor: 'none', color: '#999999', voiceOnly: true, voice: { id: 'desk-v1', kokoro: 'bf_emma', description: 'a night desk' } }); shotAt(p)[1].cam.rel = 'desk'; }, /"desk" is voiceOnly/);
    bad('a close-up on someone not in the cast', NS, (p) => { shotAt(p)[1].look.rel = 'nobody'; }, /"nobody" is not in the cast/);
    bad('a cutscene line with no speaker', NS, (p) => { delete shotAt(p)[1].say; }, /a line needs a speaker/);
    bad('a call\'s choice that jumps to no step', NS, (p) => { ns1(p).steps[1].during[0].choice.options[0].goto = 'nowhere'; }, /choice\.options\[0\]\.goto: no step is "nowhere"/);
    { const p = clone(NS); ns1(p).steps[1].objective = 'A fare is waiting on **E Houston St**'; const r = gatePack(p); ok('Houston St is a New York street, not Houston (a label may name it)', r.ok, r.problems.join(' | ')); }
    const v1 = runnerPackOf(gatePack(NS).pack), m = v1.missions[0], cut = m.steps.find((s: any) => s.type === 'cutscene');
    ok('a sheet car becomes the runner\'s car { sheet }, a close-up names its person, a call\'s choice replies in the caller\'s name',
      v1.car?.sheet?.id === 'rides.night-cab' && m.vehicle === 'rides.night-cab' && cut.shots[1].cam.rel === 'Mrs. Kwon' && cut.shots[1].sub[0] === 'Mrs. Kwon'
        && m.steps[1].during[0].choice.options[1].reply[0] === 'Sgt. Ray Ortega' && v1.dressing.weather === 'snow');
  }
  // the creator's car (14 Nov, Create's optional Car dropdown; gate rule 17): an enum in the schema, the hero's ride held
  // to that kind of car, the runner told the pick (fleetCar), and a pack without one exactly as before
  {
    const enumOf = (SCHEMA as any).properties.heroCar?.enum;
    // (generic words only, never a maker's or a model's name)
    const GENERIC_CAR_WORDS = new Set(['GT', 'Coupe', 'Muscle', 'Car', 'Roadster', 'Sports', 'Supercar', 'Sedan', 'Old', 'Hatchback', 'City', 'SUV', 'Minivan', 'Pickup', 'Van', 'Crossover', 'Compact', 'Four', 'by']);
    ok('heroCar is an optional enum of the cars a creator can pick (sports cars first), not required',
      JSON.stringify(enumOf) === JSON.stringify(HERO_CAR_IDS) && !(SCHEMA as any).required.includes('heroCar') && HERO_CARS.findIndex((c: any) => c.group !== 'sports') === HERO_CARS.filter((c: any) => c.group === 'sports').length
        && HERO_CARS.every((c: any) => c.classes.length && (c.model ? /^mogcity\/[a-z]+$/.test(c.model) && typeof c.name === 'string' : String(c.label).split(' ').every((w: string) => GENERIC_CAR_WORDS.has(w)))));  // (a model car, Mog City's glbcar.js: its own invented name, no brand)
    const nyD = gatePack(clone(NY)), sfD = SHEETS ? gatePack(clone(SF)) : null;
    ok('no heroCar: the packs gate as before and their runner world names no fleetCar', nyD.ok && !('heroCar' in (nyD.pack as any)) && !('fleetCar' in runnerPackOf(nyD.pack))
      && (!sfD || (sfD.ok && !('fleetCar' in runnerPackOf(sfD.pack)))), [...nyD.problems, ...(sfD?.problems ?? [])].join(' | '));
    bad('a heroCar that is not on the list', NY, (p) => { p.heroCar = 'hypercar-x'; }, /heroCar/);
    bad('a heroCar on a stock hero ride (the creator picked the Sports Car; the ride is the stock Vandal)', NY, (p) => { p.heroCar = 'sports-car'; }, /picked the Sports Car, so the hero's ride .* not the stock vandal/);
    const noBoost = (p: any) => { p.vehicles[0].abilities = (p.vehicles[0].abilities || []).filter((a: string) => a !== 'boost'); for (const a of p.acts) for (const m of a.missions) if (m.verbs) m.verbs = m.verbs.filter((v: string) => v !== 'boost'); };
    sheetOnly('heroCar checks on a sheet ride', () => {
      bad('a Van picked, its van sheet still boosting (only a sports car boosts)', SF, (p) => { p.heroCar = 'van'; }, /only a sports car has the boost/);
      bad('a GT Coupe picked, the hero\'s ride a van sheet', SF, (p) => { p.heroCar = 'gt-coupe'; }, /picked the GT Coupe, so the hero's ride .*"coupe" or "sports".* not a car4 van/);
      bad('a picked car with thrusters (hop)', SF, (p) => { p.heroCar = 'gt-coupe'; p.vehicles[0].class = 'coupe'; p.vehicles[0].abilities = ['boost', 'hop']; }, /no thrusters, so its ride .* cannot hop/);
      { const p = clone(SF); p.heroCar = 'van'; noBoost(p); const r = gatePack(p);
        ok('a Van picked on a van sheet without the boost passes, and the runner world names it (fleetCar)', r.ok && runnerPackOf(r.pack).fleetCar === 'van' && runnerPackOf(r.pack).car?.sheet?.id === 'rides.fog-van', r.problems.join(' | ')); }
      { const p = clone(SF); p.heroCar = 'gt-coupe'; p.vehicles[0].class = 'coupe'; const r = gatePack(p);
        ok('a GT Coupe picked on a coupe sheet passes with its boost, fleetCar gt-coupe', r.ok && runnerPackOf(r.pack).fleetCar === 'gt-coupe', r.problems.join(' | ')); }
      // (5 Dec, Homecoming Code: a model car picked (HERO_CARS `model`, Mog City's glbcar.js) is the world's car itself)
      { const p = clone(SF); p.heroCar = 'cheetah'; p.vehicles[0].class = 'supercar'; const r = gatePack(p), w = r.ok ? runnerPackOf(r.pack) : null;
        ok('the Cheetah picked on a supercar sheet passes; the runner world drives the model (car.model mogcity/cheetah, named Cheetah), no fleetCar', r.ok && w?.car?.model === 'mogcity/cheetah' && w.car.label === 'Cheetah' && !('fleetCar' in w), r.problems.join(' | ')); }
    });
  }
}
