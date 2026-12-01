// Hotel Week, the cinematography pass (30 Nov): the rides' outside lens never sits inside a building or behind a pole
// (wagmi/storyrun/lensguard.js). Its logic run in a VM over a made-up street: a wall the line must not cross.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function load() {
  const src = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/lensguard.js'), 'utf8').replace(/^import .*$/m, '').replace(/^export /gm, '');
  const K = class {}; const ctx = { performance: { now: () => 0 }, console, THREE: { Matrix4: K, Vector3: K, Quaternion: K } };
  vm.createContext(ctx); vm.runInContext(src + '\nthis.createLensGuard = createLensGuard; this.headRoom = headRoom; this.HEAD_ROOM = HEAD_ROOM; this.FACE_DEPTH = FACE_DEPTH;', ctx);
  return Object.assign(ctx.createLensGuard, { headRoom: ctx.headRoom, HEAD_ROOM: ctx.HEAD_ROOM, FACE_DEPTH: ctx.FACE_DEPTH });
}
// a wall: everything with x > 5 between z -20 and 20 is inside a building
const wallSight = (a, b) => { const n = 60; for (let k = 1; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; if (x > 5 && Math.abs(z) < 20) return (k - 1) / n; } return 1; };
const app = { scene: { getObjectByName: () => null } }, cm = { getGroundHeight: () => 0 };

test('a lens behind a wall is swung round its subject to a clear way, and stays there', () => {
  const G = load()({ app, cm, sight: wallSight });
  const S = [0, 1.4, 0], L = [9, 3, 0];
  assert.ok(G.clear(S, L) < 0.999);
  const st = {}; let Q = null;
  for (let i = 0; i < 20; i++) Q = G.guard(L, S, st, 0.05);
  assert.ok(G.clear(S, Q) >= 0.999, 'clear after the guard');
  assert.ok(Math.abs(Math.hypot(Q[0] - S[0], Q[2] - S[2]) - 9) < 0.6, 'kept its length when a swing clears it');
});

test('a clear lens is left where it is; no clear way round pulls it in', () => {
  const G = load()({ app, cm, sight: wallSight });
  const S = [0, 1.4, 0];
  assert.deepEqual(G.guard([-6, 2, 1], S, {}, 0.016), [-6, 2, 1]);
  // (walled in all round: only 2 m of any line is open)
  const box = (a, b) => { const d = Math.hypot(b[0] - a[0], b[2] - a[2]); return d <= 2 ? 1 : 2 / d; };
  const G2 = load()({ app, cm, sight: box }), st = {};
  let Q = null; for (let i = 0; i < 40; i++) Q = G2.guard([8, 2, 0], S, st, 0.05);
  assert.ok(Math.hypot(Q[0], Q[2]) < 2.0, 'pulled in front of the wall');
});

test('spot: the first kerb camera whose line to the car and to where the car passes is clear', () => {
  const G = load()({ app, cm, sight: wallSight });
  const q = G.spot([[7, 2, 0], [-4, 2, 0]], [0, 1, 0], [[0, 1, -10]]);
  assert.deepEqual(q, [-4, 2, 0]);
});

// (round 2, beat 11 on the Fold: the police two-shot's lens 0.6 m from both heads, off to the sides, the 0.35 m near
// plane through the faces; red and black patches where the mouths' and the eyes' insides showed)
test('a lens is backed off along its own line until every head is near plane + HEAD_ROOM away', () => {
  const { headRoom, HEAD_ROOM, FACE_DEPTH } = load();
  assert.equal(HEAD_ROOM, 0.25);
  // (the old two-shot: the lens between and in front of two seated heads 0.74 m apart, 0.47 m ahead of them)
  const heads = [[-0.37, 1.2, 0], [0.37, 1.2, 0]];
  const P = { x: 0, y: 1.22, z: 0.47 }, L = { x: 0, y: 1.2, z: -0.3 };
  const moved = headRoom(P, L, heads, 0.35);
  assert.ok(moved > 0, 'it moved');
  for (const h of heads) {
    assert.ok(Math.hypot(P.x - h[0], P.y - h[1], P.z - h[2]) >= 0.6 - 1e-6, 'clear of each head');
    // (and deep enough in the picture: the head's middle FACE_DEPTH past the near plane along the lens's axis)
    const ax = [L.x - P.x, L.y - P.y, L.z - P.z], n = Math.hypot(...ax), dep = ((h[0] - P.x) * ax[0] + (h[1] - P.y) * ax[1] + (h[2] - P.z) * ax[2]) / n;
    assert.ok(dep >= 0.35 + FACE_DEPTH - 1e-6, 'its face in front of the near plane');
  }
  // (straight back along its line: still looking at the same point, x and the look unchanged)
  assert.ok(Math.abs(P.x) < 1e-9 && P.z > 0.47);
  // (a lens already clear is left where it is)
  const Q = { x: 0, y: 1.6, z: 2 }; assert.equal(headRoom(Q, L, heads, 0.35), 0); assert.deepEqual([Q.x, Q.y, Q.z], [0, 1.6, 2]);
  // (a head behind the lens is not drawn: not pushed into)
  const R = { x: 0, y: 1.2, z: -0.1 }; assert.equal(headRoom(R, { x: 0, y: 1.2, z: -2 }, [[0, 1.2, 0.2]], 0.35), 0);
});
