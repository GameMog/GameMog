// Goonstown C2.1: the elbow flex (an optional fourth hang value), off for every body that does not give it
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RT = await import('../wagmi/retarget.js');
const THREE_AT = [path.join(ROOT, '..', 'node_modules/three/build/three.module.js'), path.join(ROOT, 'node_modules/three/build/three.module.js')].find((f) => fs.existsSync(f));
const THREE = THREE_AT ? await import(THREE_AT) : null;
const NAMES = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'clavicle_L', 'shoulder01_L', 'upperarm01_L', 'upperarm02_L', 'lowerarm01_L', 'lowerarm02_L', 'wrist_L'];
const clip = () => new THREE.AnimationClip('idle', 1, NAMES.map((n) => new THREE.QuaternionKeyframeTrack(n + '.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])));
const fa = (c) => new THREE.Quaternion().fromArray(c.tracks[NAMES.indexOf('lowerarm01_L')].values);
const ua = (c) => new THREE.Quaternion().fromArray(c.tracks[NAMES.indexOf('upperarm01_L')].values);
test('no fourth number, or 0: the hang as before, value for value', (t) => {
  if (!THREE) return t.skip('no three.js beside this checkout');
  const [a] = RT.hangArms(THREE, [clip()], { idle: [10, 6, 30] }), [b] = RT.hangArms(THREE, [clip()], { idle: [10, 6, 30, 0] });
  for (let k = 0; k < a.tracks.length; k++) assert.deepEqual(Array.from(a.tracks[k].values), Array.from(b.tracks[k].values));
});
test('a fourth number flexes the elbow forward: the hand ahead of the shoulder, the upper arm untouched', (t) => {
  if (!THREE) return t.skip('no three.js beside this checkout');
  const [a] = RT.hangArms(THREE, [clip()], { idle: [10, 6, 0] }), [b] = RT.hangArms(THREE, [clip()], { idle: [10, 6, 0, 14] });
  assert.deepEqual(Array.from(ua(a).toArray()), Array.from(ua(b).toArray()));
  const down = new THREE.Vector3(0, -1, 0), za = down.clone().applyQuaternion(ua(a).multiply(fa(a))).z, zb = down.clone().applyQuaternion(ua(b).multiply(fa(b))).z;
  assert.ok(zb - za > Math.sin((10 * Math.PI) / 180), `forearm forward by ~14 deg (${za.toFixed(3)} -> ${zb.toFixed(3)})`);
});
test('C3.1 (the owner: Jake\'s stiff arms): every body\'s idle and walk have an elbow flex; Lucy\'s and Det. Doug\'s own kept', () => {
  const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/storyrun/hw-hangs.json'), 'utf8'));
  for (const [k, v] of Object.entries(h)) if (k !== '_') for (const c of ['idle', 'walk']) if (Array.isArray(v[c])) assert.ok(v[c][3] > 0, `${k} ${c}`);
  assert.equal(h.lucy.idle[3], 14); assert.equal(h.doug.idle[3], 8);
});
test('C2.1 class fixes are wired: robotaxi no boost, seated hold, frontal face key, night car light', () => {
  const src = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const g = src('wagmi/game.js');
  assert.match(g, /if \(taxiNow\(\)\) \{ if \(!car\.noBoost\)/);
  assert.match(g, /body\.wg-taxi #wg-drive/);
  assert.match(src('wagmi/storyrun/cast.js'), /f\.seat = createSeatHold\(THREE, bones\)/);
  assert.match(src('wagmi/storyrun/charlight.js'), /GR\?\.front\?\.\[kind\]/);
  assert.match(src('wagmi/storyrun/cinegrade.js'), /front: \{ close: 1\.5, set: 1\.9 \}/);
  assert.match(src('wagmi/crash/herolight.js'), /W\.pack\.def\?\.id === 'hotel-week'/);
  assert.match(src('wagmi/shoulders.js'), /const U = root\.parent && !root\.parent\.isScene \? seatUp\(\) : null/);
});
