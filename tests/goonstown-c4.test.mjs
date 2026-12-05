// Goonstown C4: the M11 capture's unmask (act2-rules.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { unmaskedBefore, unmaskShots, unmaskedKit, womenKit } from '../wagmi/storyrun/act2-rules.js';

test('unmaskedBefore: only missions before the index count', () => {
  const ms = [{ id: 'M10', steps: [] }, { id: 'M11', steps: [{ type: 'cutscene', shots: [{ act: [{ who: 'Rocky', unmask: true }] }] }, { type: 'rescue', unmask: [{ who: 'Stitch' }] }] }, { id: 'M12', steps: [] }];
  assert.deepEqual(unmaskedBefore(ms, 1), []);
  assert.deepEqual(unmaskedBefore(ms, 2), ['Rocky']);
});
test('unmaskedKit keeps the leather and gloves, drops the paint and beanie', () => {
  assert.deepEqual(unmaskedKit('Rocky'), womenKit('Rocky').filter((k) => !/face-paint|beanie/.test(k)));
  assert.ok(unmaskedKit('Rocky').includes('gloves'));
});
test('unmaskShots: the unmask moves to the shot before when its lens is elsewhere; Stitch bare is never close', () => {
  const sh = [{ cam: { rel: 'Det. Doug' }, fov: 38 }, { cam: { rel: 'Stitch' }, fov: 38, act: [{ who: 'Stitch', unmask: true }] }];
  const o = unmaskShots(sh);
  assert.equal(o[0].act[0].who, 'Stitch'); assert.equal(o[1].act.length, 0); assert.ok(o[1].fov >= 50);
  assert.equal(sh[1].act.length, 1, 'the pack left alone');
  assert.equal(unmaskShots([{ cam: { rel: 'Jake' } }]).length, 1);
});
