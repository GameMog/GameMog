// Hotel Week, slice 2 (M03, M04, N2), quality loop round 1, the cinema crew: the playtest's framing gate (a speaker on
// screen within 15 m, the shot's people within 50, no lens in a person, a phone's middle 60%), the morning's marine
// layer on the street, the street scenes staged at their place and at the kerb, Night Two's ritual in Room 1412.
//   node --test tests/hw-s2q1-cinema.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
// (framing.js takes its Vector3 from the browser's three/webgpu: the node's three as it)
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three/webgpu') return n('three', c); return n(s, c); }`));
const { lensOf, frameProblems, NEAR, FAR, INSIDE } = await import('../wagmi/storyrun/framing.js');
const { marineInland } = await import('../wagmi/storyrun/clock.js');

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
// (a person as framing.js pointsOf gives one: a head, a neck and hips on a line, the capsules between)
const person = (x, z, y = 0) => { const head = [x, y + 1.68, z]; const pts = [[x, y + 1.0, z], [x, y + 1.45, z], [x, y + 1.6, z], head, [x, y + 1.8, z]];
  return { head, pts, segs: [[0, 1, 0.15], [1, 2, 0.15], [2, 4, 0.11]], hands: [] }; };
const at = (name, x, z) => ({ name, pts: person(x, z) });
const lens = (pos, look, aspect = 16 / 9) => lensOf(pos, look, 40, aspect);

test('a speaker framed a few metres off passes; 0.8-3 km off (a beat jump past its drive) fails', () => {
  const L = lens([0, 1.6, 0], [0, 1.6, 5]);
  assert.deepEqual(frameProblems(L, [at('Doug', 0, 4)], 'Doug', { talking: 'Doug', names: ['Doug'] }), []);
  const far = frameProblems(L, [at('Doug', 0, 1704)], 'Doug', { talking: 'Doug', names: ['Doug'] });
  assert.ok(far.some((p) => p.includes(`over ${NEAR}`)), far.join('|'));
  assert.ok(far.some((p) => p.includes(`over ${FAR}`)), far.join('|'));
  // (a POV: the line heard, its speaker unseen)
  assert.ok(!frameProblems(L, [at('Doug', 0, -3), at('Jake', 0, 3)], 'Doug', { talking: 'Doug', pov: true }).length);
});

test('the shot names someone 50 m and more off: fails, even when the speaker is framed', () => {
  const L = lens([0, 1.6, 0], [0, 1.6, 5]);
  const P = frameProblems(L, [at('Doug', 0, 4), at('Teo', 0, -1700)], 'Doug', { talking: 'Doug', names: ['Doug', 'Teo'] });
  assert.ok(P.some((p) => p.startsWith('frame: Teo is')), P.join('|'));
});

test(`a lens within ${INSIDE} m of a person fails (15's lens at Ocampo's head)`, () => {
  const L = lens([2, 1.68, 0.1], [0, 1.6, 4]);
  const P = frameProblems(L, [at('Jake', 0, 4), at('Ocampo', 2, 0)], 'Jake', { talking: 'Jake' });
  assert.ok(P.some((p) => p.includes('from Ocampo')), P.join('|'));
});

test("a phone's tall frame keeps the speaker's head in its middle 60%; a line with no one on the picture fails", () => {
  const L = lens([0, 1.6, 0], [0, 1.6, 5], 393 / 852);
  // (a head at about 25% across the tall frame: inside the computer's 10-90, outside the phone's 20-80)
  const P = frameProblems(L, [at('Jake', -0.55, 5)], 'Jake', { talking: 'Jake', phone: true });
  assert.ok(P.some((p) => p.includes("Jake's head at")), P.join('|'));
  const none = frameProblems(L, [at('Jake', 0, -4)], null, { talking: 'Dana' });
  assert.ok(none.some((p) => p.includes('no one on the picture')), none.join('|'));
});

test('the beat camera: a beat with problems is not ok, the run exits non-zero, a re-shoot counts the sheet', () => {
  const b = src('tools/storyrun/hw-beats.mjs');
  assert.match(b, /ok: ok && !problems\.length, reached: ok/);
  assert.match(b, /beatsWithProblems: FAILS \+ PRIOR_FAILS/);
  assert.match(b, /process\.exit\(clockFails\.length \? 3 : FAILS \+ PRIOR_FAILS \? 1 : 0\)/);
});

test("Day Two's morning: the marine layer thick on the street at 08:00, thinning through 09:00, the city's own by 09:30", () => {
  assert.ok(marineInland(8.0) >= 0.005); assert.ok(marineInland(8.9) < marineInland(8.3)); assert.equal(+marineInland(10).toFixed(4), 0.0015); assert.equal(+marineInland(15).toFixed(4), 0.0015);
  assert.match(src('cities/sf/js/lighting.js'), /mix\(this\.uMarineInland, 0\.006, west\)/);
  // (the day's card over black at the clock's own hour, not the twilight preset)
  assert.match(src('wagmi/storyrun/runner.js'), /await ui\.fade\(dayCard \? 1 : 0\.97/);
});

test("a street scene's people stood where it is played; the kerb's staging; a set kept held through a night's ritual", () => {
  const r = src('wagmi/storyrun/runner.js'), h = src('wagmi/storyrun/hotelweek.js');
  assert.match(r, /const sp = sceneAhead\(\); if \(sp && M\.sceneAt !== sp\)/);
  assert.match(r, /function kerbStage\(o\)/); assert.match(r, /async function sceneCars\(list, kf = null\)/);
  assert.match(r, /if \(fig && !d\.pose\) \{ try \{ if \(fig\.play\) fig\.play\('idle'/);
  assert.match(r, /const hold = staysInSet\(\) \|\| !!M\?\.holdSet;/);
  assert.match(h, /R\.holdSet\?\.\(true\)/); assert.match(h, /\}, t, \{ keep: true \}\);/);
});

test('a parked car (no one at the wheel) has its beams off; a lamp in the drizzle has a soft cone and a rolled-off share', () => {
  assert.match(src('cities/sf/js/controllers.js'), /spot\.intensity = HEADLIGHTS\.intensity \* beamScale \* car\.beamK;/);
  const w = src('js/weather.js');
  assert.match(w, /const att = att0\.div\(att0\.mul\(0\.12\)\.add\(1\.0\)\);/);
  assert.match(w, /pow\(clamp\(ca\.sub\(D\.w\)\.div\(cw\), 0\.0, 1\.0\), 1\.5\)/);
  assert.match(src('cities/sf/js/controllers.js'), /createContactShadowMaterial\(\{ round: true \}\)/);
});
