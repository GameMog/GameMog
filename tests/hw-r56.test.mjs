// Hotel Week r56 (2 Dec, the owner's classes): the lens rule (framing.js faceLens: the speaker's face never covered, a
// listener's shoulder at most a fifth of the picture), the trailer title card, the M01 plants, Rosa's hang.
//   node --test tests/hw-r56.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three/webgpu') return n('three', c); return n(s, c); }`));
const { lensOf, faceLens, blockers, COVER } = await import('../wagmi/storyrun/framing.js');
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const person = (x, z, y = 0) => { const head = [x, y + 1.68, z]; const pts = [[x, y + 1.0, z], [x, y + 1.45, z], [x, y + 1.6, z], head, [x, y + 1.8, z]];
  return { head, pts, segs: [[0, 1, 0.15], [1, 2, 0.15], [2, 4, 0.11]], hands: [] }; };

test('the lens rule: a back over the speaker is moved off the face, the move the least that does it', () => {
  const speaker = person(0, 4), back = person(0.15, 1.0);
  const pos = [0.3, 1.65, 0], look = [0, 1.6, 4];
  const b0 = blockers(lensOf(pos, look, 40, 16 / 9), speaker, [back]);
  assert.ok(b0.bad, JSON.stringify(b0));
  const c = faceLens({ pos, look, fov: 40, aspect: 16 / 9, speaker, others: [back] });
  assert.ok(c, 'moved');
  const b1 = blockers(lensOf(c.pos, c.look, 40, 16 / 9), speaker, [back]);
  assert.ok(!b1.bad || (b1.worst < b0.worst && b1.over < 0.15), JSON.stringify({ b0, b1, why: c.why }));
  // (never nearer the face than a metre)
  assert.ok(Math.hypot(c.pos[0], c.pos[2] - 4) >= 0.95);
  // (a clear shot is kept as written)
  assert.equal(faceLens({ pos: [2, 1.65, 0], look: [0, 1.6, 4], fov: 40, aspect: 16 / 9, speaker, others: [person(3.5, 1)] }), null);
  assert.equal(COVER, 0.2);
  const rn = src('wagmi/storyrun/runner.js');
  // (r57: on a phone's tall frame too, after its aim, unless the shot's port says clear: false)
  assert.match(rn, /if \(!opening && LENS_RULE && s\.clear !== false && !\(pl && s\.port\?\.clear === false\)\) \{ const c = clearStep\(clearSt, p, l, pl \? pl\.fov : fov,/);
});

test('the title card is a trailer\'s: name, one short tagline at most, START with the load in it; nothing else', () => {
  const h = src('index.html');
  assert.match(h, /html\.wg-tl :is\(#wg-boot \.wg-boot-tag, \.wg-gtitle \.tag, #wg-boot \.wg-boot-rule, \.wg-gtitle \.rule, #wg-boot \.wg-boot-free, \.wg-gtitle \.free, \.wg-gate \.fine, #wg-boot \.wg-boot-fine, #mc-meter\) \{ display: none !important; \}/);
  assert.match(h, /calc\(var\(--mc-load, 1\) \* 100%\)/);
  assert.match(src('wagmi/storyrun/title.js'), /kick\.classList\.toggle\('long', k\.length > 40\)/);
});

test('the M01 plants and Rosa: the watch worn from M01, a wordless second on the console, her own arm hang', () => {
  const w = src('tools/storyrun/hw-world.mts');
  assert.match(w, /J\.wearing = \['watch'\]/);
  assert.match(w, /cam: \[-0\.36, 1\.02, 0\.62\], look: \[-0\.8, 0\.84, 0\.1\]/);
  const H = JSON.parse(src('tools/storyrun/hw-hangs.json'));
  assert.deepEqual(H.rosa.idle.slice(0, 3), [6, 2, 25]); // (C3.1: an elbow flex after it)
  assert.match(src('wagmi/storyrun/cast.js'), /f\.alwaysWear = c\.wearing\.filter/);
});
