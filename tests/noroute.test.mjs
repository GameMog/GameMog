// The test drive with no GPS route (the Create test drive stalled at "Groceries, step 2 drive, 971 m left, no progress
// 90 s": autopilot.js idled every frame while gps.route was null). wagmi/storyrun/noroute.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { noRoute } from '../wagmi/storyrun/noroute.js';

test('no route for 5 s: the straight line to the step target, then on the mark after 7 s without headway', () => {
  const nr = noRoute();
  const target = { x: 971, z: 0 }, pos = { x: 0, z: 0 };
  // (the first 5 s: nothing, as before)
  for (let t = 0; t < 5; t += 0.5) { const o = nr.step({ t, key: 'G:2', route: null, target, pos }); assert.equal(o.route, null); assert.equal(o.place, null); }
  const o5 = nr.step({ t: 5, key: 'G:2', route: null, target, pos });
  assert.deepEqual(o5.route, [[0, 0], [971, 0]]); assert.equal(o5.place, null); assert.match(o5.note, /straight line/);
  // (headway along it: never put on the mark)
  let x = 0; for (let t = 5.5; t < 20; t += 0.5) { x += 8; const o = nr.step({ t, key: 'G:2', route: null, target, pos: { x, z: 0 } }); assert.equal(o.place, null); }
  // (stuck: 7 s on, put on the mark, once)
  let placed = 0; for (let t = 20; t < 40; t += 0.5) { const o = nr.step({ t, key: 'G:2', route: null, target, pos: { x, z: 0 } }); if (o.place) { placed++; assert.equal(o.place.x, 971); assert.match(o.note, /on the mark/); } }
  assert.equal(placed, 1);
});

test('a route of its own, or no target, leaves the autopilot as it was; a new step starts the clock again', () => {
  const nr = noRoute();
  for (let t = 0; t < 30; t += 1) assert.equal(nr.step({ t, key: 'A:0', route: [[0, 0], [5, 5]], target: { x: 9, z: 9 }, pos: { x: 0, z: 0 } }).route, null);
  for (let t = 0; t < 30; t += 1) assert.equal(nr.step({ t, key: 'A:1', route: null, target: null, pos: { x: 0, z: 0 } }).route, null);
  for (let t = 30; t < 34.9; t += 1) assert.equal(nr.step({ t, key: 'A:2', route: null, target: { x: 50, z: 0 }, pos: { x: 0, z: 0 } }).route, null);
  assert.ok(nr.step({ t: 35, key: 'A:2', route: null, target: { x: 50, z: 0 }, pos: { x: 0, z: 0 } }).route);
});

test('autopilot.js takes the fallback where it idled on gps.route null', () => {
  const ap = fs.readFileSync(new URL('../wagmi/storyrun/autopilot.js', import.meta.url), 'utf8');
  assert.match(ap, /import \{ noRoute \} from '\.\/noroute\.js'/);
  assert.match(ap, /noRouteOf\.step\(\{ t, key, route: r, target: tg/);
  assert.doesNotMatch(ap, /const r = wayRound\(t\) \|\| gps\?\.route;\n\s+if \(!r \|\| r\.length < 2\) \{ release\(\); return; \}/);
});

test('a person is never stood inside a car: a mark in a car box goes out to its nearest side (carclear.js)', async () => {
  const { clearOfCars } = await import('../wagmi/storyrun/carclear.js');
  const car = [10, 20, 0, 0.95, 2.3];
  const a = clearOfCars({ x: 10.3, z: 20.5, heading: 1 }, [car]);
  assert.ok(Math.abs(a.x - 10) >= 0.95 + 0.35 - 1e-9 && a.heading === 1, JSON.stringify(a));
  const b = clearOfCars({ x: 10.1, z: 22.4 }, [car]);
  assert.ok(b.z - 20 >= 2.3 + 0.35 - 1e-9, JSON.stringify(b));
  const c = { x: 14, z: 20 }; assert.equal(clearOfCars(c, [car]), c);
  // (a car turned across: its own frame)
  const d = clearOfCars({ x: 10.5, z: 20.2 }, [[10, 20, Math.PI / 2, 0.95, 2.3]]);
  assert.ok(Math.abs(d.z - 20) >= 0.95 + 0.35 - 1e-9 || Math.abs(d.x - 10) >= 2.3 + 0.35 - 1e-9, JSON.stringify(d));
  const cs = fs.readFileSync(new URL('../wagmi/storyrun/cast.js', import.meta.url), 'utf8');
  assert.match(cs, /if \(at && !at\.seat\) at = clearOfCars\(at\)/);
  const rn = fs.readFileSync(new URL('../wagmi/storyrun/runner.js', import.meta.url), 'utf8');
  assert.match(rn, /storySolid\(T\.obj/);
});
