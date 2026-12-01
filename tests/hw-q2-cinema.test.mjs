// Hotel Week quality loop, round 2 (cinema): a house front's own lights by the hour (clock.js duskLit), the phone's
// profile numbers (cities/sf/js/main.js PHONE_PROFILE) and the beat camera's clock table (tools/storyrun/hw-beats.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { duskLit } from '../wagmi/storyrun/clock.js';

test('duskLit: off through the day and the golden hour, full at night', () => {
  for (const h of [7, 9, 12.5, 16, 18, 18.5, 19.5]) assert.equal(duskLit(h), 0, `hour ${h}`);
  for (const h of [21.3, 22, 23, 0, 2, 5.5, 24]) assert.equal(duskLit(h), 1, `hour ${h}`);
});
// (round 3: on the June dusk, sunset 20:35: M02's doorstep at 19:16 is still the sun's, unlit; half by ~20:25)
test('duskLit: M02\'s doorstep at 19:16 is unlit, rising through dusk', () => {
  assert.equal(duskLit(19 + 16 / 60), 0);
  const k = duskLit(20.25); assert.ok(k > 0.2 && k < 0.6, `20:15 ${k}`);
  assert.ok(duskLit(20.6) > duskLit(20));
});
test('the phone profile caps the far field (scene-culling phoneLarge, trees, ground)', () => {
  const src = readFileSync(new URL('../cities/sf/js/main.js', import.meta.url), 'utf8');
  const m = /const PHONE_PROFILE = (\{[\s\S]*?\});/.exec(src); assert.ok(m, 'PHONE_PROFILE');
  const P = Function(`return (${m[1]})`)();
  assert.ok(P.groundFar <= 500 && P.treeFar <= 650, 'ground and trees nearer');
  assert.ok(P.phoneLarge && P.phoneLarge.shortFar <= 1500 && P.phoneLarge.propFar <= 600 && P.phoneLarge.tallH >= 20, 'big batches split');
});
test('the beat camera asserts each beat\'s clock against the full run\'s', () => {
  const src = readFileSync(new URL('../tools/storyrun/hw-beats.mjs', import.meta.url), 'utf8');
  assert.match(src, /&clock=/); assert.match(src, /clockFails/);
  const clocks = JSON.parse(readFileSync(new URL('../tools/storyrun/hw-beats-clocks.json', import.meta.url), 'utf8'));
  for (const [n, c] of Object.entries(clocks)) assert.match(c, /^D\d \d\d:\d\d$/, `beat ${n}`);
});
