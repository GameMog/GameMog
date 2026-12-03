// Goonstown r59: the exposure pass (every face lit under the grade, a print black, dusk lit as dusk), the exposure guard,
// the climax's floodlight and hero wide, the footage scene opened on the laptop, the supercar's nose pods gone (a set's
// bake never draws a hidden piece), the sharp picture on a computer, the beat sheets staged as the story stages them
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { deflateSync } from 'node:zlib';
import { CINE_GRADES } from '../wagmi/storyrun/cinegrade.js';
import { goonHour, eveningAt, EVENINGS } from '../wagmi/storyrun/clock.js';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('r59: the grade lifts its blacks to a print black and keys every face harder; r58 kept for one load only', () => {
  const G = CINE_GRADES.underworld;
  assert.ok(G.post.floor > 0.002 && G.post.floor < 0.02, 'a print black, not a grey');
  assert.ok(G.post.toe < 0.03 && G.post.vignette < 0.55);
  assert.ok(G.rig.close[0] > 1.5 && G.rig.set[0] > 1.5 && G.rig.play.every((x) => x === 1));
  assert.ok(G.street.key > 1.5);
  assert.equal(CINE_GRADES.underworld58.post.exposure, 0.6);
  assert.equal(CINE_GRADES.underworld58.rig, null);
  const pp = src('cities/sf/js/post-processing.js');
  assert.match(pp, /const cineFloor = uniform\(0\);/);
  assert.match(pp, /mix\(vc, vec3\(cineFloor\)\.add\(vc\.mul\(float\(1\)\.sub\(cineFloor\)\)\), cine\)/);
  assert.match(src('wagmi/storyrun/charlight.js'), /const G = W\(\)\?\.cineRig\?\.\[kind\]; if \(G\) \{ k \*= G\[0\]; f \*= G\[1\]; r \*= G\[2\]; \}/);
  assert.match(src('wagmi/storyrun/runner.js'), /if \(W\.cineStreet\) keyL\.intensity \*= W\.cineStreet\.key;/);
});

test("r59: a world's evening is lit at the story's own hour under the grade (Day Seven's pier dusk is not night)", () => {
  // (D7 19:51: goonHour moves it past the dusk; the evening is found by the story's hour and pulls the light back to it)
  assert.ok(goonHour(19.85) > 21);
  const e = eveningAt(19.85, 7, EVENINGS['hotel-week']);
  assert.equal(e?.id, 'violent-dusk'); assert.equal(e.w, 1);
  assert.equal(eveningAt(goonHour(19.85), 7, EVENINGS['hotel-week']), null);
  const c = src('wagmi/storyrun/clock.js');
  assert.match(c, /const hour = W\.cineGrade \? goonHour\(hour0\) \+ \(hour0 - goonHour\(hour0\)\) \* \(eve0 \? eve0\.w : 0\) : hour0;/);
  assert.match(c, /const E = eveningAt\(evenHour \?\? hour, day, evenings, sky\);/);
});

test("r59: a set's bake never draws a piece its group hides (the supercar's nose pods); the wedge's lamps are taken out", () => {
  assert.match(src('wagmi/storyrun/setkit.js'), /const shown = \(o\) => \{ for \(let p = o; p && p !== group; p = p\.parent\) if \(p\.visible === false\) return false; return true; \};[\s\S]{0,400}if \(!shown\(o\)\) return;/);
  const h = src('wagmi/storyrun/vehicles/hotel-cars.js');
  assert.match(h, /for \(const L of lamps\) L\.removeFromParent\(\);/);
  assert.doesNotMatch(h, /Object\.defineProperty\(m\.parent, 'visible'/);
});

test("r59: the pier's dock floodlight is the graded world's only; the edge opens on a written hero wide", () => {
  assert.match(src('wagmi/storyrun/lots-hw.js'), /export function buildPierEnd\(\{ night = false, seed = 4901, len = 14, wid = 10, flood = false \} = \{\}\)[\s\S]*if \(flood\) \{[\s\S]*new THREE\.SpotLight\('#E4ECFF'/);
  assert.match(src('wagmi/storyrun/runner.js'), /L\.buildPierEnd\(\{ night, seed: spec\.seed, flood: !!W\.cineGrade \}\)/);
  const w = src('tools/storyrun/hw-world.mts');
  assert.match(w, /'M13\/edge': \{ lens: \{ 0: \{ cam: \{ rel: 'player', right: -1\.8, fwd: -2\.8, up: -0\.95 \}/);
  assert.match(w, /'M13\/footage': \{ reshoot: \[\{ cam: \[-0\.02, 1\.24, 0\.3\], look: \[-0\.45, 1\.22, -1\.0\]/);
});

test('r59: the sharp picture is asked for by the grade, a computer only, never under 1:1 on a strong card', () => {
  const m = src('cities/sf/js/main.js');
  assert.match(m, /window\.NYC\.setSharp = \(cap = 2\) => \{\n\s+if \(benchmarkResolution \|\| window\.NYC\.quality\?\.tier === 'phone'\) return 1;/);
  assert.match(m, /dprFloor = probe\?\.cls === 'strong' \? 1 : 0;/);
  assert.match(m, /setScale: \(k\) => \{ dprStep = k; renderer\.setPixelRatio\(dprOf\(k\)\);/);
  assert.match(m, /renderer\.setPixelRatio\(1\.0\);/);
  assert.equal(CINE_GRADES.underworld.sharp, 2);
  assert.match(src('wagmi/storyrun/cinegrade.js'), /if \(cap > 0\) window\.NYC\?\.setSharp\?\.\(cap\);/);
});

// (the goon sheet is built from the local Goonstown world, a built file that is not in the repository (it names the private
// bodies): skipped where it is not)
const HAS_WORLD = fs.existsSync(new URL('../tools/storyrun/test-packs/hotel-week/world.json', import.meta.url));
test("r59: the goon beat sheet starts a scene at the steps that stage it (its listener in the frame)", { skip: !HAS_WORLD && 'no local Goonstown world (tools/storyrun/test-packs/hotel-week)' }, async () => {
  const { setOf } = await import('../tools/storyrun/hw-sets.mjs');
  const B = setOf('goon').beats;
  const by = (n) => B.find((b) => b.name === n);
  for (const n of ['M10-lot', 'M13-edge', 'M13-knees']) { const b = by(n); assert.ok(b, n); assert.notEqual(b.jump, b.step, n); assert.match(b.jump, /^s\d+-(npc|time)$/, n); }
});

test('r59: the exposure guard reads a PNG, leaves out the letterbox, and judges a face only when it is turned to the lens', async () => {
  const { measure } = await import('../tools/storyrun/hw-exposure.mjs');
  // (a 40x30 picture: 3-row black bars, a mid-grey field, a bright 8x8 face at the middle)
  const w = 40, h = 30, rows = [];
  for (let y = 0; y < h; y++) { const r = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { const bar = y < 3 || y >= h - 3, face = Math.abs(x - 20) < 4 && Math.abs(y - 15) < 4; const v = bar ? 0 : face ? 200 : 90; r[1 + x * 3] = r[2 + x * 3] = r[3 + x * 3] = v; } rows.push(r); }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
  const f = new URL('./.r59-exposure.png', import.meta.url); fs.writeFileSync(f, png);
  try {
    const front = measure(f, { speaker: 'A', people: [{ name: 'A', head: [0.5, 0.5], z: 20, toLens: 0.9 }] });
    assert.equal(front.crush, 0); assert.deepEqual(front.bars, [3, 3]); assert.ok(front.face.luma > 0.5 && front.ok);
    const back = measure(f, { speaker: 'A', people: [{ name: 'A', head: [0.5, 0.5], z: 20, toLens: -0.8 }] });
    assert.equal(back.face, null);
  } finally { fs.unlinkSync(f); }
});

test('r59: a car named "The ..." does not make every search with a "the" in it a search of its trunk (M13 office search)', () => {
  assert.match(src('wagmi/storyrun/runner.js'), /const name = label\.split\(\/\\s\+\/\)\.find\(\(w\) => w\.length >= 3 && \/\^\[A-Z\]\/\.test\(w\) && !\/\^\(the\|and\|her\|his\|its\|our\|your\|their\)\$\/i\.test\(w\)\);/);
});
