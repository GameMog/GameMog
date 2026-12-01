// Hotel Week: the robotaxi keeps the law (wagmi/storyrun/robotaxi-law.js), and the steps' pack shapes, favour log,
// campaign state and impairment (wagmi/storyrun/hotelweek.js) are sound; the engine's pack check knows the new steps.
//   node --test tests/hw-robotaxi.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lawSpeed, turnAt, signalsAlong, mph, simplifyPath, BRAND, LINES } from '../wagmi/storyrun/robotaxi-law.js';
import { hwStepErrors, campaignOf, favorRecord, mishear, BEATS } from '../wagmi/storyrun/hotelweek.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.location = new URL('http://127.0.0.1:4981/?city=sf&pack=x');
const { check, storyHour, STEP_KINDS } = await import('../wagmi/storyrun/pack.js');

test('it never passes the limit, stops for a red before its line, and for an amber it can stop for', () => {
  const L = mph(25);
  assert.ok(Math.abs(lawSpeed({ limit: L }) - L) < 1e-9);
  assert.equal(lawSpeed({ v: 10, limit: L, signal: { dist: 0.8, phase: 'red' } }), 0);
  assert.ok(lawSpeed({ v: 10, limit: L, signal: { dist: 10, phase: 'red' } }) < 8);
  assert.ok(lawSpeed({ v: 6, limit: L, signal: { dist: 12, phase: 'amber' } }) < 8.5); // (it can stop: it does)
  assert.equal(lawSpeed({ v: 10, limit: L, signal: { dist: 4, phase: 'amber' } }), L); // (too close to stop: through)
  assert.equal(lawSpeed({ v: 10, limit: L, signal: { dist: 10, phase: 'green' } }), L);
  assert.ok(lawSpeed({ limit: L, bend: 1.2 }) <= 4.5 + 1e-9); // (a right-angle turn at a walking pace)
  assert.ok(lawSpeed({ limit: L, left: 3 }) < 3.1); // (the kerb at the end of the leg)
  for (let d = 0; d < 80; d += 3) for (const p of ['red', 'amber', 'green']) assert.ok(lawSpeed({ v: 11, limit: L, signal: { dist: d, phase: p } }) <= L);
});

test('it signals the turn it is about to make', () => {
  assert.equal(turnAt(0, 1.4), 1); assert.equal(turnAt(0, -1.4), -1); assert.equal(turnAt(0, 0.2), 0);
  assert.equal(turnAt(3.0, -2.6), 1); // (across +-pi)
});

test('the signals along a route: the arm it arrives by, in order', () => {
  // a straight route north (-z) through two junctions; the arm arriving north is group 0 at the first, 1 at the second
  const at = (s) => ({ x: 0, z: -s, h: Math.PI });
  const n1 = { x: 0, z: -50, signal: true }, n2 = { x: 1, z: -150, signal: true }, n3 = { x: 40, z: -100, signal: true };
  const edges = [{ to: n1, dx: 0, dz: -1, axisIndex: 0 }, { to: n1, dx: 1, dz: 0, axisIndex: 1 }, { to: n2, dx: 0, dz: -1, axisIndex: 1 }, { to: n2, dx: -1, dz: 0, axisIndex: 0 }];
  const l = signalsAlong(at, 200, [n1, n2, n3], edges);
  assert.deepEqual(l.map((o) => o.node), [n1, n2]);
  assert.ok(Math.abs(l[0].s - 50) <= 2 && l[0].avenue === true && l[1].avenue === false);
});

test('a jagged planner route is made drivable: fewer points, the same ends, the corners kept', () => {
  const pts = []; for (let i = 0; i <= 100; i += 2) pts.push([i, (i % 4) * 0.3]); for (let j = 2; j <= 100; j += 2) pts.push([100, j]);
  const s = simplifyPath(pts);
  assert.ok(s.length < 10, `${s.length}`); assert.deepEqual(s[0], pts[0]); assert.deepEqual(s[s.length - 1], pts[pts.length - 1]);
  assert.ok(s.some((p) => Math.abs(p[0] - 100) < 1 && Math.abs(p[1]) < 3), 'the corner');
});

test('the brand is Waymo (licensed by the owner, 30 Nov), and no other real one is in any line', () => {
  assert.equal(BRAND, 'Waymo');
  const all = JSON.stringify(LINES) + fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/robotaxi.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/phone-hud.js'), 'utf8');
  assert.ok(!/uber|lyft|cruise|reddit/i.test(all));
});

test('the steps\' shapes', () => {
  assert.deepEqual(hwStepErrors({ type: 'countdown', at: '160:00:00' }), []);
  assert.ok(hwStepErrors({ type: 'countdown', at: '160' }).length);
  assert.deepEqual(hwStepErrors({ type: 'time', at: 'D4 20:05', blend: 6, rate: 1 }), []);
  assert.ok(hwStepErrors({ type: 'favor', id: 'x', verb: 'dance' }).length);
  assert.deepEqual(hwStepErrors({ type: 'favor', newsReplay: true }), []);
  assert.ok(hwStepErrors({ type: 'impair', level: 2 }).length);
  assert.ok(hwStepErrors({ type: 'ritual', night: 8 }).length && hwStepErrors({ type: 'ritual', night: 2, beats: { pool: [] } }).length);
  assert.deepEqual(hwStepErrors({ type: 'ritual', night: 2, breaks: 'window', beats: { call: [] } }), []);
  assert.ok(hwStepErrors({ type: 'robotaxi' }).length && !hwStepErrors({ type: 'robotaxi', dismiss: true }).length);
  assert.ok(hwStepErrors({ type: 'ride', driver: 'Doug' }).length);
  assert.deepEqual(BEATS, ['lobby', 'elevator', 'keycard', 'room', 'countdown', 'call', 'window']);
});

test('the favour log and the campaign state', () => {
  const f = favorRecord({ id: 'recorder', label: 'Carries the security recorder', verb: 'carry' }, { where: 'Hyde St', T: 18.5, mission: 'M02', n: 0 });
  assert.equal(f.time, '18:30'); assert.ok(f.filmedBy); assert.equal(f.where, 'Hyde St');
  const save = { meters: { doug: 3 }, flags: { 'ev.video': true, other: true }, campaign: { favors: [f], night: 1 } };
  const c = campaignOf(save, { T: 23, countdown: () => 145 });
  assert.equal(c.day, 1); assert.equal(c.countdown, '145:00:00'); assert.deepEqual(c.relationship, { doug: 3, dana: 0, park: 0, ruiz: 0 });
  assert.deepEqual(c.evidence, ['video']); assert.equal(c.favors.length, 1);
});

test('the impairment mishears, the same way every time, and not at all sober', () => {
  const s = "It's being managed. I shot a grocer!";
  assert.equal(mishear(s, 0), s);
  assert.equal(mishear(s, 1, 3), mishear(s, 1, 3));
  assert.notEqual(mishear(s, 1, 3), s);
});

test('the engine test world passes the check; the new steps are known; a clock hour gives the opening band', () => {
  for (const k of ['countdown', 'time', 'favor', 'impair', 'ritual', 'feed', 'robotaxi']) assert.ok(STEP_KINDS.has(k), k);
  const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/storyrun/test-packs/hotel-week-dev.json'), 'utf8'));
  assert.deepEqual(check(w), []);
  assert.equal(storyHour(w), 'midday');
  const x = structuredClone(w); x.missions[0].steps[0] = { type: 'countdown', at: '46:00:00' }; assert.equal(storyHour(x), 'midnight');
  // (round 3, the June sun (sunset 20:35): 19:55 is still the golden hour, 20:50 the twilight)
  const y = structuredClone(w); y.missions[0].time = '19:55'; assert.equal(storyHour(y), 'golden'); y.missions[0].time = '20:50'; assert.equal(storyHour(y), 'twilight');
  const z = structuredClone(w); z.clock = { unlock: '24:00' }; assert.ok(check(z).some((e) => /clock/.test(e)));
  // (a horse ride is still a horse ride: no driver, a `to`)
  const h = structuredClone(w); h.missions[1].steps[1] = { type: 'ride' }; assert.ok(check(h).some((e) => /to/.test(e)));
});

test('crept over its line at a red, it waits there for green', () => {
  assert.equal(lawSpeed({ v: 0.8, limit: mph(25), signal: { dist: -1.2, phase: 'red' } }), 0);
  assert.equal(lawSpeed({ v: 11, limit: mph(25), signal: { dist: -1.2, phase: 'red' } }), mph(25)); // (in the junction at speed: through)
});

test('a police ride is no horse ride: the world gets no horse for it', async () => {
  const { horseAlongOf } = await import('../wagmi/storyrun/pack.js');
  const { rideWanted } = await import('../wagmi/storyrun/rides.js');
  const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/storyrun/test-packs/hotel-week-dev.json'), 'utf8'));
  assert.equal(horseAlongOf(w), null);
  assert.equal(rideWanted({ type: 'ride', driver: 'Doug' }), null); assert.equal(rideWanted({ type: 'ride', to: '@x' }), 'horse');
});

// (30 Nov, the owner: the rides are DRIVEN, the player at the wheel in Mog City's car view: wagmi/storyrun/hw-drive.js)
test('a driven ride: its legs through the via places and stops to the destination, a via passed counts, a passenger objective said for a driver', async () => {
  const { legsOf, viaDone, driverObjective } = await import('../wagmi/storyrun/robotaxi-law.js');
  const A = { x: 0, z: 0 }, B = { x: 300, z: 0 }, C = { x: 600, z: 0 }, S1 = { x: 450, z: 0 };
  const L = legsOf({ via: [A, B], stops: [{ p: S1, secs: 3 }], dest: C });
  assert.deepEqual(L.map((l) => (l.via ? 'via' : l.stop ? 'stop' : 'last')), ['via', 'via', 'stop', 'last']);
  assert.equal(L[3].p, C);
  assert.equal(viaDone({ x: 290, z: 10 }, B, C), true); // (near it)
  assert.equal(viaDone({ x: 380, z: 0 }, B, C), true); // (past it, nearer the next place)
  assert.equal(viaDone({ x: 100, z: 0 }, B, C), false); // (not there yet)
  assert.equal(viaDone({ x: 100, z: 0 }, B, null), false);
  assert.equal(driverObjective('**Ride** with Doug'), '**Drive** with Doug');
  assert.equal(driverObjective('**Take** the Waymo through the city'), '**Take** the Waymo through the city');
  assert.equal(driverObjective(''), '');
});
test('no ride camera is left: the runner plays robotaxi and a ride with a driver on hw-drive.js, and robotaxi.js has no passenger views', () => {
  const runner = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/runner.js'), 'utf8'), taxi = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/robotaxi.js'), 'utf8');
  assert.match(runner, /STEPS\.robotaxi = \(d, t\) => \{ hw\(\); return hwTaxi\.robotaxi\(d, t\); \}/);
  assert.match(runner, /if \(d\.driver\) \{ hw\(\); return hwTaxi\.ride\(d, t\); \}/);
  assert.doesNotMatch(taxi, /createDirector|VIEWS|'cabin'|Back seat/);
  assert.doesNotMatch(runner, /createRobotaxi/);
});
// (30 Nov, round 2 check: the chases put the story's grey kidnap van behind him (the world's `plain` chase model won over
// the step's car); the step's chaserCar now reaches the pursuit's car builder)
test("a chase in a driven ride is the step's own car: chaserCar to pursuit.start's model, on to buildChaseCar, ahead of the world's plain van", () => {
  const drive = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/hw-drive.js'), 'utf8'), pu = fs.readFileSync(path.join(ROOT, 'wagmi/pursuit/index.js'), 'utf8'), cars = fs.readFileSync(path.join(ROOT, 'wagmi/pursuit/cars.js'), 'utf8');
  assert.match(drive, /chaserModel \? \{ model: chaserModel \} : \{\}/);
  assert.match(pu, /model: typeof opts\.model === 'string' \? opts\.model : null/);
  assert.match(pu, /buildChaseCar\(ch\.kind, i, \{ plain: ch\.plain, \.\.\.\(ch\.model \? \{ model: ch\.model \} : \{\}\) \}\)/);
  assert.match(cars, /const name = o\.model \|\| \(o\.plain && CHASE_MODELS\.plain\) \|\| CHASE_MODELS\[kind\]/);
});
test('at the wheel on a computer: the radar (the route) top-left, the countdown pill and the feed off the turn cue and the radar', () => {
  const css = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/phone-hud.js'), 'utf8'), drive = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/hw-drive.js'), 'utf8');
  assert.match(drive, /classList\.add\('hw-driving'\)/); assert.match(drive, /classList\.remove\('hw-driving'\)/);
  assert.match(css, /body\.hw-driving:not\(\.touch-enabled\):not\(\.wg-cine\) \.hud-bottom-left \{ top:/);
  assert.match(css, /html:not\(\.mc-phone\) body\.hw-driving:not\(\.wg-cine\) #hw-phone \.chip \{ left: auto; right: 22px/);
  assert.match(css, /html:not\(\.mc-phone\) body:not\(\.wg-cine\) #hw-phone \.feed \{ left: auto; right: 18px/);
});
// (30 Nov, round 3: the runtime check) taking control as Det. Doug or Ruiz, no door of Jake's own (no 'F · Get out', no
// touch EXIT pill); and the world's own drive and tail steps (Mission 14 in Jake's hatch) drive like the rides: boost,
// the route on the top-left radar
test("a driver's ride offers no way out at the wheel; Hotel Week's drive and tail steps get boost and the top-left radar", () => {
  const drive = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/hw-drive.js'), 'utf8'), touch = fs.readFileSync(path.join(ROOT, 'wagmi/touch.js'), 'utf8'), runner = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/runner.js'), 'utf8');
  assert.match(drive, /if \(police\) \{ W\.carF = \(\) => true; W\.hwNoExit = true; \}/);
  assert.match(drive, /if \(police\) \{ W\.carF = carF0; W\.hwNoExit = false; \}/);
  assert.match(touch, /show\('exit', ride !== 'bail' && ride !== 'out' && !W\.hwNoExit\)/);
  assert.match(drive, /export function boostFor\(car\)/);
  assert.match(runner, /if \(def0\.carModels\) for \(const k of \['drive', 'tail'\]\)/);
  assert.match(runner, /boostFor\(car\); document\.body\.classList\.add\('hw-driving'\)/);
});
