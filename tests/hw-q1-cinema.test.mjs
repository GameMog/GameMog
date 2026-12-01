// Hotel Week quality loop, round 1 (cinema): the headlamp beams wait for the dark (clock.js lampsAt)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lampsAt } from '../wagmi/storyrun/clock.js';

test('lampsAt: no beams with the sun up (the 18:42 and 19:09 street frames)', () => {
  for (const h of [7, 9, 12.5, 16, 18, 18.7, 19.15, 19.4, 20.4]) assert.equal(lampsAt(h), 0, `hour ${h}`);
});
test('lampsAt: full beams at night and in the small hours', () => {
  for (const h of [21.3, 22, 23, 0, 2, 5.5, 24]) assert.equal(lampsAt(h), 1, `hour ${h}`);
});
test('lampsAt: eased in through dusk and out after sunrise', () => {
  const dusk = lampsAt(20.85), dawn = lampsAt(6.4);
  assert.ok(dusk > 0.2 && dusk < 0.8, `dusk ${dusk}`);
  assert.ok(dawn > 0.2 && dawn < 0.8, `dawn ${dawn}`);
  assert.ok(lampsAt(21) > lampsAt(20.7)); // (round 3: the June dusk, sunset 20:35)
});
