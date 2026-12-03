// Goonstown Phase C2 (the Hyde Street Jump, Lucy's car's screen, Mandi's barks): what the engine must keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const J = src('wagmi/storyrun/hyde-jump.js');
// (the pure part of the set piece, read out of its source without three.js)
const pure = new Function(`${J.slice(J.indexOf('const clamp'), J.indexOf('// the cable car:')).replace(/export /g, '')}; return { SETPIECES, JUMP, jumpVy, crossed, along };`)();

test('C2: the jump clears the cable car at any speed it allows, and only over the crest, heading over it', () => {
  const { jumpVy, crossed, JUMP, SETPIECES } = pure, d = SETPIECES['hyde-jump'].cable.fwd + 3;
  for (const v of [JUMP.nudge, 20, 26, 32, 38]) {
    const vy = jumpVy(v, d), t = d / v, y = vy * t - 4.9 * t * t;
    assert.ok(y >= JUMP.clear - 1e-6, `at ${v} m/s the arc is ${y.toFixed(2)} m over the cable car`);
    assert.ok(vy <= JUMP.vyMax && vy >= JUMP.vyMin);
  }
  assert.equal(crossed(-0.5, 0.4, 2, 0.9, 20), true);
  assert.equal(crossed(-0.5, 0.4, 2, -0.9, 20), false, 'going down the hill the other way');
  assert.equal(crossed(-0.5, 0.4, 14, 0.9, 20), false, 'off the street');
  assert.equal(crossed(-0.5, 0.4, 2, 0.9, 5), false, 'crawling');
  assert.equal(crossed(0.2, 0.9, 2, 0.9, 20), false, 'already over');
});

test('C2: the set piece is the Hyde & Filbert crest heading north, the Pier 45 gate, and a van that leads on the route', () => {
  const { SETPIECES, along } = pure, S = SETPIECES['hyde-jump'];
  assert.deepEqual(S.crest, [-1512, -1267]);
  assert.ok(S.toward[1] < S.crest[1], 'over the crest toward the bay (north is -z)');
  assert.deepEqual(S.gate, [-1277, -2281]);
  const r = [[0, 0], [0, 10], [0, 20], [10, 20]];
  assert.deepEqual(along(r, 0, 0, 15), { x: 0, z: 15 });
  assert.deepEqual(along(r, 0, 9, 16), { x: 5, z: 20 });
  // (the places the pack names are the engine's)
  const pl = src('wagmi/world/places-sf.js');
  for (const k of ['hyde-union', 'hyde-filbert', 'port-gate']) assert.match(pl, new RegExp(`'${k}': \\{ x: -?\\d+, z: -?\\d+`));
});

test('C2: cars, never people: the set piece wrecks and burns chase cars only; the van is spared; the robotaxi is out of it', () => {
  assert.doesNotMatch(J, /combat|takeHit|ragdoll|pedestrian/);
  assert.match(J, /van\.spare = true/);
  const p = src('wagmi/pursuit/index.js');
  assert.match(p, /if \(P\.spare\) \{ P\.flat = Math\.min\(1, \(P\.flat \|\| 0\) \+ 1\); P\.speed \*= 0\.95; return \{ x: P\.x, z: P\.z, wrecked: false, spared: true \}; \}/);
  assert.match(p, /if \(P\.script\) \{ try \{ P\.script\(P, dt\); \}/);
  assert.match(p, /live\.some\(\(P\) => !P\.script && !P\.spare && Math\.hypot/);
  const dr = src('wagmi/crash/director.js');
  assert.match(dr, /Dr\.cue = \(o = \{\}\) => \{/);
  assert.match(dr, /const NEVER = new Set\(\['waymo', 'driftline-robotaxi'/);
});

test("C2: opt-in only: a car flies only with c.air (the set piece's), a ride only stages the set piece it names", () => {
  // (both cities' controllers: New York's js/ and San Francisco's cities/sf/js/, where Goonstown drives)
  for (const f of ['js/controllers.js', 'cities/sf/js/controllers.js']) {
    const c = src(f);
    assert.match(c, /if \(c\.air\) \{\n      c\.air\.vy -= 9\.8 \* dt;/, f);
    assert.match(c, /\} else if \(gy >= c\.position\.y \|\| !\(c\.position\.y - gy < 1\.5\)\) \{/, f);
  }
  const d = src('wagmi/storyrun/hw-drive.js');
  assert.match(d, /if \(d\.setpiece && !jump\) \{ try \{ jump = createHydeJump\(R, \{ kind: d\.setpiece,/);
  assert.match(d, /if \(o\.after\) \{ await R\.wait\(\(\) => gone \|\| !!W\.storyEvents\?\.\[o\.after\], t\)/);
  assert.match(d, /if \(o\.screen\) \{ try \{ showScreen\(o\.screen\); \}/);
  assert.match(d, /if \(ownCar\) \{ try \{ restoreScreen\(car\.mesh \|\| car\.roadster\?\.anchor\); \} catch \{\} \}/);
  assert.match(src('wagmi/storyrun/runner.js'), /if \(typeof d\.on === 'string'\) await wait\(\(\) => !!W\.storyEvents\?\.\[d\.on\], st\);/);
  // (her barks: never over the talk, 4 s apart)
  assert.match(d, /if \(talkBusy \|\| now - barkT < 4000\) return;/);
});
