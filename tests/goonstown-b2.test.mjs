// Goonstown B2 (Phase B, chaos): fire and explosions, detachable parts, the pile-up, the eight crash shots, the slowed
// rain / trams / story clock, Jolt preloaded, Low Sun's baked traffic car
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shotsFor } from '../wagmi/crash/beat-rules.js';
import { surprised, CHAIN, CHAIN_PHONE } from '../wagmi/crash/pileup.js';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('b2: eight crash shots, every one reachable from every kind of hit, never the same first twice running', () => {
  const all = ['side', 'low34', 'wide', 'orbit', 'wheel', 'pursuit', 'corner', 'crane'];
  for (const [k, f] of [['car', -1], ['car', 0], ['car', 1], ['wall', 0]]) assert.deepEqual([...shotsFor(k, f, null)].sort(), [...all].sort());
  const d = src('wagmi/crash/director.js');
  for (const n of all) assert.match(d, new RegExp(`\\b${n}: \\{ len:`));
  assert.notEqual(shotsFor('car', -1, 'low34')[0], 'low34');
});

test('b2: the pile-up: a driver too close to stop is too late, an alert one with room is not; the chain is capped', () => {
  assert.equal(surprised(15, 5, 0.2), true);
  assert.equal(surprised(10, 40, 0.9), false);
  assert.equal(surprised(2, 1, 0), false);
  assert.ok(CHAIN <= 8 && CHAIN_PHONE <= 4);
});

test('b2: fire and explosions keep the phone caps and never burn the player\'s car', () => {
  const f = src('wagmi/crash/fire.js');
  assert.match(f, /flame: phone \? 40 : 120, smoke: phone \? 60 : 90/);
  assert.match(f, /P_FIRE = 0\.52, P_BOOM = 0\.30/);
  const d = src('wagmi/crash/director.js');
  assert.match(d, /if \(d\.kind === 'car' && struck && Dr\.fire\)/); // (a city car the player struck: d.v; his own car is never d.v)
});

test('b2: parts capped (12; 6 on a phone); slow motion over the rain, the trams and the story clock; Jolt at the first drive', () => {
  assert.match(src('wagmi/crash/parts.js'), /LIVE = 12, LIVE_PHONE = 6/);
  const d = src('wagmi/crash/director.js');
  assert.match(d, /\[app\.highwayTraffic, app\.weather, app\.transit\]/);
  assert.match(d, /C\.now = \(\) => now0\(\) - lostMs/);
  assert.match(d, /api\.physics\?\.want\?\.\(\)/);
  const m = src('cities/sf/js/main.js');
  assert.match(m, /weather, \/\/ \(Goonstown B2/);
});

test('b2: a seated body\'s feet tucked away (any rig), and put back when it gets out', async () => {
  const { tuck } = await import('../wagmi/storyrun/tuck.js');
  const mk = (name) => ({ name, isBone: true, scale: { x: 1, y: 1, z: 1, setScalar(v) { this.x = this.y = this.z = v; }, clone() { return { ...this }; }, copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; } } });
  const bones = ['foot_L', 'toe1-1_R', 'LeftFoot', 'mixamorig:RightToeBase', 'lowerleg02_L', 'head', 'upperleg01_L'].map(mk);
  const root = { traverse(f) { bones.forEach(f); } };
  assert.equal(tuck(root, true), 5);
  assert.equal(bones.find((b) => b.name === 'head').scale.x, 1);
  assert.ok(bones.find((b) => b.name === 'foot_L').scale.x < 0.01);
  tuck(root, false);
  assert.ok(bones.every((b) => b.scale.x === 1));
  assert.match(fs.readFileSync(new URL('../wagmi/storyrun/robotaxi.js', import.meta.url), 'utf8'), /tuck\(f\.root, true\)/);
  assert.match(fs.readFileSync(new URL('../wagmi/game.js', import.meta.url), 'utf8'), /tuckFeet\(WAGMI\.dan\.body, inCar\)/);
});
