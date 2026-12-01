// Hotel Week, quality loop round 3, the cinema crew: the phone's download (three.js minified, the region's far trees
// after play, a clips-only Dan), the June sun, the framing assert's wiring, the hold-up's light.
//   node --test tests/hw-q3-cinema.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sunElev, lookAt, lampsAt } from '../wagmi/storyrun/clock.js';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the importmap: one three.js, the minified copies, every build URL mapped to its .min twin', () => {
  const html = src('index.html'), m = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html);
  const map = JSON.parse(m[1]).imports;
  for (const k of ['three', 'three/webgpu', 'three/tsl']) assert.match(map[k], /\.min\.js$/, k);
  // (the builds import ./three.core.js and ./three.tsl.js by URL: those URLs must land on the same .min copies)
  for (const f of ['three.webgpu', 'three.core', 'three.tsl']) {
    const full = Object.keys(map).find((k) => k.endsWith(`/build/${f}.js`));
    assert.ok(full, f); assert.equal(map[full], full.replace(/\.js$/, '.min.js'));
  }
  assert.equal(map.three, map['three/webgpu']);
});

test("the region's far trees are not in the boot's downloads; a story world fetches them once its scene is up", () => {
  const r = src('cities/sf/js/region.js');
  const jobs = /const jobs = \[([^\]]*)\]/.exec(r)[1];
  assert.ok(!/manifest\.trees/.test(jobs), 'trees out of the boot jobs');
  assert.match(r, /W&&W\.mission&&!document\.getElementById\('wg-precover'\)/);
  assert.match(r, /noRegionTrees/);
});

test("Jane's call sheet is not fetched ahead in a story world; Dan's clips-only pack has every clip and no images", () => {
  assert.match(src('wagmi/mission/jane.js'), /!\/\[\?&\]pack=\/\.test\(String\(window\.location\?\.search \|\| ''\)\)\) sheetReady\(\);/);
  const b = readFileSync(new URL('../assets/anim/dan-clips.glb', import.meta.url)), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl));
  const d = readFileSync(new URL('../assets/characters/dan.glb', import.meta.url)), dl = d.readUInt32LE(12), dj = JSON.parse(d.subarray(20, 20 + dl));
  assert.deepEqual(j.animations.map((a) => a.name), dj.animations.map((a) => a.name));
  assert.equal(j.images, undefined); assert.equal(j.materials, undefined);
  assert.ok(b.length < d.length * 0.6, `${b.length} vs ${d.length}`);
});

test('the June sun: the real elevation by day, late afternoon high and blue, the golden light low, the lamps at dusk', () => {
  // (San Francisco, late June: 16:40 ~44 degrees, 18:48 ~19, sunset 20:35)
  assert.ok(Math.abs(sunElev(16 + 40 / 60) - 43.6) < 1.5 && Math.abs(sunElev(18.8) - 18.6) < 1.5 && Math.abs(sunElev(20 + 35 / 60)) < 1.5);
  const k = (h) => lookAt(h).sunColor & 0xff; // (the blue channel: lower is warmer)
  assert.ok(k(18.8) < k(17.05) && k(17.05) < k(12.5), 'warmer through the afternoon');
  assert.equal(lampsAt(18.8), 0);
});

test('the hold-up has its own light; Room 1412 its bloom threshold; the sets pass it to the bloom', () => {
  const r = src('wagmi/storyrun/rooms-hw.js'), s = src('wagmi/storyrun/sets.js');
  assert.match(r, /def\.rig === 'hold-up'/);
  assert.match(r, /bloomThreshold: nt \? 1\.35 : 4\.5/);
  assert.match(s, /g\.bloomThreshold/);
  assert.match(s, /function contactBlob\(P\)/);
  assert.match(src('wagmi/storyrun/charlight.js'), /set: \{ day: \[0\.45, 0\.5, 1\.4\]/);
});

test("the framing assert is wired into the beat camera and the slice (runner.js W.hwFrame, hw-check.mjs FRAME)", () => {
  assert.match(src('tools/storyrun/hw-check.mjs'), /export const FRAME/);
  for (const f of ['tools/storyrun/hw-beats.mjs', 'tools/storyrun/hw-slice.mjs']) assert.match(src(f), /import \{ CHECK, FRAME \} from '\.\/hw-check\.mjs'/, f);
  const run = src('wagmi/storyrun/runner.js');
  assert.match(run, /W\.hwFrame = /); assert.match(run, /portAimStep\(aimSt, p, l, fov/);
});
