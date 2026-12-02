// Mog City (hwfix3, the owner 2 Dec): one chase framing for every car, by its own size (wagmi/carframe.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { carFrame, CAR_FRAME } from '../wagmi/carframe.js';

test('the reference car is framed as it was driven, every other car by its size', () => {
  const R = CAR_FRAME.ref, f = carFrame({ hx: R.w / 2, top: R.top });
  assert.equal(f.chaseDistance, R.dist); assert.equal(f.chaseHeight, R.height);
  // (a low, narrow sports car comes in and down; a tall van stands back and up; the lens over each roof by the same share)
  const low = carFrame({ hx: 1.0, top: 1.25 }), van = carFrame({ hx: 1.05, top: 2.4 });
  assert.ok(low.chaseDistance < R.dist && low.chaseHeight < R.height);
  assert.ok(van.chaseDistance > R.dist && van.chaseHeight > R.height);
  for (const c of [low, f, van]) assert.ok(c.chaseDistance >= CAR_FRAME.min && c.chaseDistance <= CAR_FRAME.max);
  // (no box: the reference)
  assert.deepEqual(carFrame(null), { chaseDistance: R.dist, chaseHeight: R.height });
});
