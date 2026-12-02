// Cold Harbor's three (the owner, 15 Nov 2026, playing it): every game in Mog City's own car view unless its build asks
// for another (wagmi/storyrun/action.js carCamOn, ride.js mogFraming); a story world at its own hour from the first frame
// (storyrun/pack.js storyHour, wagmi/game.js, index.html's veil); a town's bridge decks mended as its bundle arrives
// (wagmi/world/deck-repair.js), a deck the town's edge cut off closed by a barrier and the edge held (growing.js
// townEdge). node --test tests/coldharbor.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carCamOn, actionOn } from '../wagmi/storyrun/action.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('a step\'s own camera only in a world whose build asks for it (cine.carCam); else Mog City\'s chase view', () => {
  assert.equal(carCamOn({ city: 'hometown', cine: { action: true } }), false, 'Cold Harbor: the action layer on, its step cams off');
  assert.equal(carCamOn({ city: 'hometown' }), false);
  assert.equal(carCamOn({ city: 'ny', cine: { carCam: 'yes' } }), false);
  assert.equal(carCamOn({ city: 'hometown', cine: { carCam: true } }), true);
  assert.equal(actionOn({ city: 'hometown', cine: { action: true } }), true, 'the rest of the action layer unchanged');
  const a = src('wagmi/storyrun/action.js');
  assert.match(a, /stepCams = on && carCamOn\(def\)/);
  assert.match(a, /if \(!preset \|\| !stepCams \|\| !cs\?\.setCameraPreset\) return null;/);
});

test('every car the player drives is framed as Dan\'s car (5.58 m back, 2.05 m up, a 58 degree lens)', async () => {
  // (ride.js imports three.js-free modules only through build-vehicle; its framing helper is a plain function)
  const r = src('wagmi/storyrun/ride.js');
  const body = r.slice(r.indexOf('export const MOG_FRAMING'), r.indexOf('export function fitSheet'));
  const mod = await import('data:text/javascript,' + encodeURIComponent(body));
  const { mogFraming, MOG_FRAMING } = mod;
  assert.deepEqual({ ...MOG_FRAMING }, { distance: 5.58, height: 2.05, fov: 58, pull: 0.002 });
  // (hwfix3, the owner 2 Dec: Dan's car and every car with a body box are framed by wagmi/carframe.js, tests/carframe.test.mjs;
  // a car with no box keeps Mog City's framing here)
  assert.match(src('wagmi/game.js'), /\.\.\.carFrame\(\{ hx: 1\.08, top: 1\.28 \}\), chase: \{ fov: CAR_FRAME\.fov, pull: CAR_FRAME\.pull,/);
  const tune = { chaseDistance: 5.85, chaseHeight: 1.75, chase: { fov: 60, pull: 0.002, kick: 1.3, vmax: 30, vtop: 40, shake: 0.02, boostKick: 1.8 } };
  const f = mogFraming(tune, null, 1.35);
  assert.equal(f.chaseDistance, 5.58); assert.equal(f.chaseHeight, 2.05); assert.equal(f.chase.fov, 58); assert.equal(f.chase.pull, 0.002);
  assert.equal(f.chase.kick, 1.3, 'its own feel of speed kept'); assert.equal(f.chase.vmax, 30);
  // (a tall van: a little higher and further back)
  const v = mogFraming(tune, null, 2.2);
  assert.ok(v.chaseHeight > 2.05 && v.chaseHeight <= 3.25 && v.chaseDistance > 5.58 && v.chaseDistance <= 6.48);
  // (a vehicle sheet has no camera in the Story Kit's schema: a stray one changes nothing)
  const own = mogFraming(tune, { camera: { distance: 8, height: 3, fov: 50 } }, 1.35);
  assert.deepEqual([own.chaseDistance, own.chaseHeight, own.chase.fov], [5.58, 2.05, 58]);
  assert.doesNotMatch(r, /sheet\.camera/);
  // (fitSheet and wearRide no longer copy the tune's framing)
  assert.doesNotMatch(r.slice(r.indexOf('export function fitSheet'), r.indexOf('// a mission\'s own ride')), /'chaseDistance', 'chaseHeight', 'chase'/);
  assert.match(r, /Object\.assign\(car, mogFraming\(T, sheet, bodyHeight\(T, w\)\)\);/);
});

test('a story world opens at its own hour: its first mission\'s, its act\'s timeline, its dressing\'s', async () => {
  const p = src('wagmi/storyrun/pack.js');
  const body = p.slice(p.indexOf('export const HOURS'), p.indexOf('export const BLACKOUTS'));
  const { storyHour } = await import('data:text/javascript,' + encodeURIComponent(body));
  // (Cold Harbor's hours as its stored pack has them: midnight, then dawn in its third act)
  const ids = ['CH-1', 'CH-2', 'CH-3', 'CH-4', 'CH-5', 'CH-6', 'CH-7', 'CH-8'], t = (id) => (id >= 'CH-7' ? 'dawn' : 'midnight');
  const ch = { city: 'hometown', dressing: { time: 'midnight' }, missions: ids.map((id) => ({ id, time: t(id) })),
    acts: [ids.slice(0, 3), ids.slice(3, 6), ids.slice(6)].map((order) => ({ order, timeline: Object.fromEntries(order.map((id) => [id, { time: t(id) }])) })) };
  assert.equal(storyHour(ch), 'midnight', 'Cold Harbor: midnight');
  assert.equal(storyHour({ missions: [{ id: 'a', time: 'dusk' }] }), 'twilight');
  assert.equal(storyHour({ missions: [{ id: 'a' }, { id: 'b', time: 'night' }], acts: [{ order: ['b', 'a'] }] }), 'midnight', 'the acts\' order first');
  assert.equal(storyHour({ missions: [{ id: 'a' }], acts: [{ order: ['a'], timeline: { a: { time: 'dawn' } } }] }), 'twilight');
  assert.equal(storyHour({ missions: [{ id: 'a' }], dressing: {} }), 'midday', 'a dressed world that says none: daylight');
  assert.equal(storyHour({ missions: [{ id: 'a' }] }), null, 'no word at all: the city\'s own');
  assert.equal(storyHour({ missions: [{ id: 'a', time: 'teatime' }] }), null);
  // (game.js sets it as the pack arrives, before the city is up; index.js the same under its gate)
  assert.match(src('wagmi/game.js'), /function atReady\(\) \{ if \(!app\.ready\) \{ setTimeout\(atReady, 100\); return; \} try \{ app\.selectTime\(hour\); \}/);
  assert.match(p, /def, hour: storyHour\(def\) \}\);/);
  // (the veil: a story world's held for its gate)
  assert.match(src('index.html'), /if \(dt >= 25000 && \(!story \|\| \(P && !P\.ok\) \|\| \(W && W\.storyFailed\)\) \|\| dt >= 600000\)/);
});

test('a bridge deck the compiler pulled down to the water mid-span is lifted back onto its span; nothing else moves', async () => {
  const { repairDecks } = await import('../wagmi/world/deck-repair.js');
  // a straight bridge, x from -200 to 200 along z = 0: two links meeting at a node at x = 0, the deck at 10 m but
  // the node anchored at 0.9 m (a V at the steepest grade), and a ground street elsewhere
  const prof = (fromNode) => { const ys = []; for (let s = 0; s <= 200; s += 2) { const d = fromNode(s); ys.push(+Math.min(10, 0.9 + 0.1 * d).toFixed(2)); } return [2, ...ys]; };
  const GEO = { roadGraph: { nodes: [-200, 0, 0, 0, 200, 0, 0, 300, 50, 300],
    links: [
      [0, 1, 0, 12, 2, 0, [], 128, 0, 0, 1, 1, prof((s) => 200 - s)],
      [1, 2, 0, 12, 2, 0, [], 128, 0, 0, 1, 1, prof((s) => s)],
      [3, 4, 1, 9, 2, 0, [], 0, 0, 0, 1, 1, null],
    ] } };
  const before = JSON.stringify(GEO.roadGraph.links[2]);
  const r = repairDecks(GEO);
  assert.equal(r.lifted.length, 1);
  assert.equal(r.lifted[0].node, 1);
  assert.ok(r.lifted[0].to > 9.5, `lifted to ${r.lifted[0].to}`);
  const a = GEO.roadGraph.links[0][12], b = GEO.roadGraph.links[1][12];
  assert.ok(a[a.length - 1] > 9.5 && b[1] > 9.5, 'both sides meet at the lifted height');
  assert.ok(Math.min(...a.slice(1), ...b.slice(1)) >= 0.9, 'nothing lowered');
  assert.equal(JSON.stringify(GEO.roadGraph.links[2]), before);
  assert.equal(repairDecks(GEO).lifted.length, 0, 'once mended, left alone');
  // (a deck that comes down to the ground on purpose: a ramp foot whose other link is at grade: left alone)
  const G2 = { roadGraph: { nodes: [-200, 0, 0, 0, 200, 0], links: [[0, 1, 0, 12, 2, 0, [], 128, 0, 0, 1, 1, prof((s) => 200 - s)], [1, 2, 0, 12, 2, 0, [], 0, 0, 0, 1, 1, null]] } };
  assert.equal(repairDecks(G2).lifted.length, 0);
  // (no road graph: nothing)
  assert.deepEqual(repairDecks({}), { lifted: [] });
});

test('a whole town\'s edge is held by the soft boundary; a deck the edge cut off ends at a barrier', async () => {
  const G = await import('../wagmi/world/growing.js');
  assert.deepEqual(G.townEdge({ window: { full: true, box: { x0: -5639.3, x1: 2050.7, z0: -3076, z1: 4614 } } }), { x0: -5639.3, z0: -3076, x1: 2050.7, z1: 4614 });
  assert.equal(G.townEdge({ window: { full: false, box: { x0: 0, x1: 1000, z0: 0, z1: 1000 } } }), null, 'a district: its own boundary');
  assert.equal(G.townEdge({}), null);
  // (a car heading out of the band slowed and turned)
  const car = { position: { x: -5630, z: 0 }, heading: -Math.PI / 2, speed: 30 };
  G.softBoundary(G.townEdge({ window: { full: true, box: { x0: -5639.3, x1: 2050.7, z0: -3076, z1: 4614 } } }), car, 'car', 0.1);
  assert.ok(car.speed < 30);
  const gs = src('cities/sf/js/grade-separation.js');
  assert.match(gs, /if \(atTownEdge\(node\)\) endBarrier\(seg,/);
  assert.match(gs, /collider\(cx, cz, seg\.dx, seg\.dz, 1\.2, w, y - 1, y \+ 3\);/);
  assert.match(gs, /atGradeTunnels\(\);/);
  assert.match(src('index.html'), /repairDecks\(b\.GEO\)/);
});

// round 2 (15 Nov): the soft edge never steers a car into the water; traffic never drives to a road-closed barrier;
// a column goes down to the water or ground the mesh shows; weather in every city; the hour's change faded
const CH_BOX = { window: { full: true, box: { x0: -5639.3, x1: 2050.7, z0: -3076, z1: 4614 } } };
function drive(G, car, wet, secs = 12, dt = 1 / 30) {
  const edge = G.townEdge(CH_BOX), mem = {}, path = [];
  for (let t = 0; t < secs; t += dt) {
    G.softBoundary(edge, car, 'car', dt, wet, mem);
    car.position.x += Math.sin(car.heading) * car.speed * dt; car.position.z += Math.cos(car.heading) * car.speed * dt;
    G.softBoundary(edge, car, 'car', 0, wet, mem); // (the clamp past the edge, as the next frame would)
    path.push([car.position.x, car.position.z]);
  }
  return path;
}
test('the soft town edge never turns a car into the water: west, east, north and south, and along the shore', async () => {
  const G = await import('../wagmi/world/growing.js');
  const b = CH_BOX.window.box;
  // (Cold Harbor's west edge: the harbour north of z 1335 at x -5639..-5520; the car out along x -5629, nosing north-west)
  const harbour = (x, z) => z > 1335;
  const car = { position: { x: -5629, z: 1290 }, heading: -Math.PI / 2 + 0.8, speed: 15 };
  const path = drive(G, car, harbour);
  assert.ok(path.every(([, z]) => z <= 1335), `into the harbour at ${JSON.stringify(path.find(([, z]) => z > 1335))}`);
  assert.ok(path.every(([x]) => x >= b.x0 - 0.01), 'held at the edge');
  // (without the water check the old turn went north, into it: the test drives the case that failed)
  const old = { position: { x: -5629, z: 1290 }, heading: -Math.PI / 2 + 0.8, speed: 15 };
  assert.ok(drive(G, old, null).some(([, z]) => z > 1335), 'the dry rule alone turns it into the water');
  // (every edge, water on the side the turn would take: east (+x) with water to the south, north (+z) with water to the
  // east, south (-z) with water to the west)
  const cases = [
    { at: { x: b.x1 - 10, z: 200 }, h: Math.PI / 2 - 0.3, wet: (x, z) => z < 150, ok: ([, z]) => z >= 150 },
    { at: { x: 0, z: b.z1 - 10 }, h: 0.3, wet: (x) => x > 50, ok: ([x]) => x <= 50 },
    { at: { x: 0, z: b.z0 + 10 }, h: Math.PI + 0.3, wet: (x) => x < -50, ok: ([x]) => x >= -50 },
  ];
  for (const c of cases) {
    const v = { position: { ...c.at }, heading: c.h, speed: 15 };
    const p = drive(G, v, c.wet);
    assert.ok(p.every(c.ok), `edge ${JSON.stringify(c.at)}: into the water at ${JSON.stringify(p.find((q) => !c.ok(q)))}`);
    assert.ok(p.every(([x, z]) => x >= b.x0 - 0.01 && x <= b.x1 + 0.01 && z >= b.z0 - 0.01 && z <= b.z1 + 0.01));
  }
  // (water both ways, a cove at the edge: no turn into it, the car slowed)
  const cove = { position: { x: -5629, z: 1290 }, heading: -Math.PI / 2, speed: 15 };
  G.softBoundary(G.townEdge(CH_BOX), cove, 'car', 0.1, (x, z) => Math.abs(z - 1290) > 4 || x < -5634, {});
  assert.equal(cove.heading, -Math.PI / 2); assert.ok(cove.speed < 15);
  // (past the edge where the edge itself is water: back to its last dry place, not onto the water)
  const mem = { dry: { x: -5630, z: 1300 } }, out = { position: { x: -5642, z: 1340 }, heading: 0, speed: 5 };
  G.softBoundary(G.townEdge(CH_BOX), out, 'car', 0.016, (x, z) => z > 1335, mem);
  assert.deepEqual([out.position.x, out.position.z], [-5630, 1300]);
  assert.match(src('wagmi/world/growing.js'), /softBoundary\(edge, ent, cm\.activeMode, dt, wet, mem\)/);
  // (Cold Harbor's north edge: a 20 m spit running out to it, water both sides; the throttle held, nosing north-east.
  // The look ahead past the edge is looked at on the edge, where the car is held, and down the way it slides)
  const spit = (x) => x < -2004 || x > -1980;
  for (const h of [0.8, -0.8, 0.3, -0.3]) {
    const v = { position: { x: -1989.3, z: 4589 }, heading: h, speed: 15 }, m = {}, edge = G.townEdge(CH_BOX), dt = 1 / 60;
    for (let t = 0; t < 12; t += dt) {
      v.speed = Math.min(15, v.speed + 6 * dt); // (the throttle)
      G.softBoundary(edge, v, 'car', dt, spit, m);
      v.position.x += Math.sin(v.heading) * v.speed * dt; v.position.z += Math.cos(v.heading) * v.speed * dt;
      G.softBoundary(edge, v, 'car', 0, spit, m);
      assert.ok(!spit(v.position.x), `heading ${h}: into the water off the spit at ${v.position.x.toFixed(1)}, ${v.position.z.toFixed(1)}`);
    }
  }
});

test('traffic never drives to a deck the town cut off; columns reach the water; weather beyond New York; the hour faded', () => {
  const rn = src('cities/sf/js/road-network.js');
  assert.match(rn, /function cutOffDeck\(e, n, atEnd\)/);
  assert.match(rn, /if \(starts\.has\(e\.to\) \|\| !rim\(e\.to\) \|\| closed\(e, true\)\) continue;/);
  assert.match(rn, /const deadEnd = e\.to\.out\.every\(\(f\) => f\.to === e\.from\) && !cutOffDeck\(e, e\.to, true\);/);
  const gs = src('cities/sf/js/grade-separation.js');
  assert.match(gs, /const bottomAt = \(x, z\) => Math\.min\(.*meshLow\(x, z\)\);/);
  const d = src('wagmi/storyrun/dressing.js');
  assert.match(d, /if \(!NY && !\['snow', 'rain', 'storm'\]\.includes\(dressing\.weather\)\)/);
  assert.match(d, /blackout: NY && BLACKOUTS/);
  assert.match(d, /\(lowTier \? 0\.5 : 1\)/);
  const r = src('wagmi/storyrun/runner.js');
  assert.match(r, /const HOUR_FADE = \[0\.45, 0\.9\];/);
  assert.match(r, /if \(hourFade\) \{\n\s+try \{ await ui\.fade\(1, HOUR_FADE\[0\]\); \} catch \{\}/);
  assert.match(r, /while \(fe && \+getComputedStyle\(fe\)\.opacity < 0\.9 && performance\.now\(\) - t1 < 1500\)/);
  assert.match(src('index.html'), /waits for its gate, 10 minutes at most\)/);
});
