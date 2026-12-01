// Hotel Week, slice 2 (M03, M04, N2), quality loop round 2, the cinema crew: the stake-out's held lens on the cold-storage
// side door (and the beat camera's assert on it), the street contact shadows, the noon grade, the staging switches
// (lotFace, a portrait lens held as written) and the lenses written for 02, 04, 08, 09, 10-12 and 15.
//   node --test tests/hw-s2q2-cinema.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three/webgpu') return n('three', c); return n(s, c); }`));
const THREE = await import('three');
const { gradeAt } = await import('../wagmi/storyrun/clock.js');
const { SETS } = await import('../tools/storyrun/hw-sets.mjs');

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('06: the horn favour watches a staged mark, parks the cruiser at its kerb and holds a long lens on the door', () => {
  const r = src('wagmi/storyrun/runner.js'), h = src('wagmi/storyrun/hotelweek.js');
  assert.match(r, /M\.watchMarks \|\|= \{\}\)\['@cold-side-door'\]/);
  assert.match(r, /park: \{ x: pk\.x, z: pk\.z/);
  assert.match(r, /parkCar: \(x, z, h\) =>/);
  assert.match(h, /R\.M\(\)\?\.watchMarks\?\.\[d\.watch\]/);
  assert.match(h, /W\.hwWatchFrame = \(\) =>/);
  // (the module itself stays importable without a page: the director is loaded when the story runs)
  assert.doesNotMatch(h, /^import .*cine\.js/m);
});

test('06: the beat camera fails the stake-out when the door is off the picture or too small', () => {
  const b = SETS.s2.beats.find((x) => x.n === '06');
  assert.ok(b.watch && b.watch.area >= 0.04);
  const s = src('tools/storyrun/hw-beats.mjs');
  assert.match(s, /the watched door's bounds are off the picture/);
  assert.match(s, /outside the middle 80%/);
});

test('the street contact shadow: one instanced decal under each standing body, none under one sat up off the ground', async () => {
  const g = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, set fillStyle(v) {} };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => g }) };
  const { createStreetContact } = await import('../wagmi/storyrun/contact.js');
  const scene = new THREE.Scene(), app = { scene }, cm = { getGroundHeight: () => 0 };
  const body = (y) => { const root = new THREE.Group(); root.position.set(1, y, 2); const hip = new THREE.Bone(); hip.position.y = 0.95; const foot = new THREE.Bone(); foot.position.set(0.1, -0.9, 0.05); hip.add(foot); root.add(hip); scene.add(root); root.updateMatrixWorld(true); return root; };
  const standing = body(0), seated = body(0.9);
  const C = createStreetContact({ app, cm, people: () => [standing, seated], shadows: false });
  C.tick();
  assert.equal(C.count, 1);
  assert.equal(C.mesh.material.depthWrite, false);
  assert.ok(C.mesh.material.opacity > 0.6, 'darker where there is no sun shadow map (the low tier)');
  C.dispose();
});

test('noon reads neutral, not cyan: the midday balance leans warm against the blue sky fill', () => {
  const g = gradeAt(12.5);
  assert.ok(g.balance[0] > 1.02 && g.balance[2] < 0.98, JSON.stringify(g.balance));
  assert.ok(gradeAt(8).balance[0] >= g.balance[0] - 0.02, 'the morning stays at least as warm');
});

test('the staging switches: lotFace on the station marks, a portrait lens held as written (port.aim false)', () => {
  const r = src('wagmi/storyrun/runner.js'), w = src('tools/storyrun/hw-world.mts');
  assert.match(r, /d\.lotFace\?\.\[k\]/);
  assert.match(r, /s\.port\?\.aim !== false/);
  assert.match(w, /'M03\/lineup': \{[^\n]*lotFace: \{ doug: \{ teo: 0\.7/);
  assert.match(w, /'M03\/lineup2': \{ lotFace:/);
});

test('the lenses: eye-lines written on (on / at), the van scene off the corner, the Tidewater sun gone by day', () => {
  const w = src('tools/storyrun/hw-world.mts'), rooms = src('wagmi/storyrun/rooms-hw.js');
  for (const k of ['That:', 'Doug:', 'Jake:']) assert.ok(new RegExp(`  ${k} \\{ cam: [^\\n]*on: `).test(w), k);
  assert.match(w, /'M04\/van': \{ place: \{ at: \[416\.0, 395\.8, 135\]/);
  assert.match(w, /const NOODLE_DOUG = \{ cam: \[-1\.9,/);
  assert.match(rooms, /sun: nt \? \{ from: \[7, 10, -9\]/);
  assert.match(rooms, /hemiK: 0\.32/);
});
