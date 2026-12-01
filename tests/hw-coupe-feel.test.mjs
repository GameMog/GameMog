// Det. Doug's coupe's feel (wagmi/storyrun/vehicles/doug-coupe-feel.js) and the controllers' torque hook: the coupe's
// pull makes its 0-60 with the shove up front; a car without a torque curve pulls exactly as before; its V8 voice.
//   node --test tests/hw-coupe-feel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUPE_FEEL, feelCoupe, pullFor, FEELS } from '../wagmi/storyrun/vehicles/doug-coupe-feel.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// the SF controller's driveSpeed, taken from the file as it is
function loadDriveSpeed(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const a = src.indexOf('function driveSpeed('), b = src.indexOf('\n}\n', a);
  return new Function(src.slice(a, b + 2) + '\nreturn driveSpeed;')();
}
const D = (c) => ({ speed: c.topSpeed, boostSpeed: c.boostSpeed, reverse: 0.45, accel: c.accel, boostAccel: c.boostAccel, boostLaunch: c.boostLaunch, rolling: c.rolling, drag: c.drag, coast: c.coast, brake: c.brake, boostBrake: c.boostBrake, torque: c.torque || null });
function to60(ds, d, boost = false) { let v = 0, t = 0; const dt = 1 / 120; while (v < 26.82 && t < 20) { v = ds(v, 1, boost, dt, d); t += dt; } return t; }

for (const file of ['cities/sf/js/controllers.js', 'js/controllers.js']) {
  test(`${file}: the coupe's 0-60 and its shove`, () => {
    const ds = loadDriveSpeed(file), c = feelCoupe({ handling: {}, springs: {} }), d = D(c);
    assert.ok(Math.abs(to60(ds, d) - COUPE_FEEL.t60) < 0.1, `0-60 ${to60(ds, d)}`);
    // the first tenth of a second pulls about twice the plain pull
    const v1 = ds(0, 1, false, 0.1, d);
    assert.ok(v1 / 0.1 > c.accel * 1.9, `launch ${v1 / 0.1}`);
    // flat out it holds its own top, and the boost's
    let v = 0; for (let i = 0; i < 2400; i++) v = ds(v, 1, false, 1 / 120, d); assert.ok(Math.abs(v - c.topSpeed) < 0.01);
    v = 0; for (let i = 0; i < 4800; i++) v = ds(v, 1, true, 1 / 120, d); assert.ok(Math.abs(v - c.boostSpeed) < 0.05);
  });
  test(`${file}: a car with no torque curve pulls as before`, () => {
    const ds = loadDriveSpeed(file);
    const d = { speed: 34, boostSpeed: 56, reverse: 0.45, accel: 14, boostAccel: 21, boostLaunch: 0, rolling: 0.18, drag: 0.0012, coast: 0.6, brake: 9, boostBrake: 9, torque: null };
    assert.equal(ds(10, 1, false, 0.1, d), 10 + 14 * 0.1);
  });
}

test('the coupe: lazy steer, soft springs, its V8, the boost kept', () => {
  const c = FEELS['doug-coupe']({ handling: { rMin: 5 }, springs: {}, chase: { vmax: 30 } });
  assert.equal(c.voice, 'v8coupe');
  assert.ok(c.handling.rampIn[0] > 0.2 && c.handling.rampOut > 0.15 && c.handling.tail.yaw > 0);
  assert.ok(c.springs.k < 40 && c.springs.squat > 1 && c.springs.rollMax > 0.1);
  assert.ok(c.boostLaunch > c.accel * 1.5 && c.boostSpeed > c.topSpeed);
  assert.ok(pullFor(3.2, { k: 1.1, v: 14 }) > 6 && pullFor(3.2, { k: 1.1, v: 14 }) < 8);
});
