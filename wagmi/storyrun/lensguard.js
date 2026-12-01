// Mog City story runner (Hotel Week, the cinematography pass, 30 Nov): a lens never sits inside a building or behind a
// pole. The ride's outside views (the robotaxi's and Doug's car's: behind, the street kerb camera) and a set's shots are
// tested along the line from what the lens looks at (the subject) out to the lens: a building's outline (reach.js
// sight: the city's collision boxes and the ground), a street pole or a tree's trunk (the street details' thin tall
// instances, gathered once per 64 m cell) in the way. A blocked lens is swung round the subject to the nearest clear way,
// else pulled in in front of the first thing in the way. The answer is kept a little while (a correction: the swing and
// the pull, re-tested every TEST s), so a passing pole does not shake the lens frame to frame and the test costs little
// on a phone.
//   const G = createLensGuard({ app, cm, sight, scene })
//   G.clear(subject, lens)            the share of the line open (1: all of it); [x, y, z] each
//   G.guard(lens, subject, st, dt)    the lens to use this frame ([x, y, z]); st: the view's own state ({}), kept
//   G.spot(cands, subject, extra)     the first candidate lens with clear lines to the subject and every extra point
//   headRoom(P, L, heads, near)       (round 2, the near plane) the lens P, looking at L, moved straight back along its
//                                     own line of sight until it stands at least near + HEAD_ROOM m from every head
//                                     ([x, y, z] points, the heads' middles); returns how far it moved (0: it was clear)
import * as THREE from 'three/webgpu';

// (Hotel Week round 2: beat 11 on the Fold. The police two-shot's lens stood 0.6 m from both heads, off to each side,
// so a face's front was 0.31 m deep in the picture: the city camera's 0.35 m near plane sliced through the faces and
// the mouths' insides (red) and the eye sockets (black) showed as patches over the skin. A lens is kept HEAD_ROOM past
// the near plane from every head's middle, and a head's middle kept FACE_DEPTH deeper than the near plane along the
// lens's own axis (no point of a head lies further than that toward the lens from its middle: a head off to the side
// of a wide lens is close in depth before it is close in distance); the shot's framing kept, the lens only backed off
// along its own line. A head behind the lens is not drawn and is left out)
export const HEAD_ROOM = 0.25, FACE_DEPTH = 0.15;
export function headRoom(P, L, heads, near = 0.35) {
  const min = near + HEAD_ROOM;
  let ux = P.x - L.x, uy = P.y - L.y, uz = P.z - L.z; const ul = Math.hypot(ux, uy, uz); if (ul < 1e-6) return 0;
  ux /= ul; uy /= ul; uz /= ul;
  let t = 0;
  for (const h of heads) {
    const dx = P.x - h[0], dy = P.y - h[1], dz = P.z - h[2], b = dx * ux + dy * uy + dz * uz;
    // (b: the head's middle's depth in the picture; <= 0 behind the lens)
    if (b <= 0) continue;
    t = Math.max(t, near + FACE_DEPTH - b);
    // (the smallest t >= 0 with |P + t u - h| >= min: a quadratic along the line of sight)
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < min * min) t = Math.max(t, -b + Math.sqrt(Math.max(0, b * b - (d2 - min * min))));
  }
  if (t > 0) { P.x += ux * t; P.y += uy * t; P.z += uz * t; }
  return t;
}

const CELL = 64, TEST = 0.18, MIN_LENS = 1.4;
const SWINGS = [22, -22, 45, -45, 70, -70, 100, -100, 140, -140, 180];

export function createLensGuard({ app, cm, sight = null, groupName = null }) {
  const scene = app.scene;
  let poleCells = null, treeCells = null, treeT = -1e9;
  // the street's poles and the trees' trunks: an instanced street detail thinner than 0.3 m, taller than 2.4 m, standing
  // on the ground (lamp posts, signal and sign poles, parking meters' posts are shorter and left out)
  function gather() {
    poleCells = new Map();
    const M = new THREE.Matrix4(), Wm = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const add = (o) => { const k = `${Math.floor(o.x / CELL)},${Math.floor(o.z / CELL)}`; let l = poleCells.get(k); if (!l) poleCells.set(k, (l = [])); l.push(o); };
    const roots = [];
    for (const name of [groupName, 'ManhattanStreetDetails', 'SFStreetDetails'].filter(Boolean)) { const g = scene.getObjectByName(name); if (g && !roots.includes(g)) roots.push(g); }
    for (const root of roots) root.traverse((o) => {
      if (!o.isInstancedMesh || !o.count || !o.geometry) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (!b || b.isEmpty()) return;
      // (a model that is no pole at any likely scale: skipped whole, its instances never read)
      // (SF's poles are unit cylinders scaled per instance (LampPoles, SignalPoles, TrolleyPoles, ...): read by name)
      if (!/pole/i.test(o.name || '') && (b.max.y - b.min.y < 1.2 || Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 1.6)) return;
      o.updateWorldMatrix(true, false);
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M); Wm.multiplyMatrices(o.matrixWorld, M); Wm.decompose(p, q, s);
        const r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.5 * Math.max(s.x, s.z), y0 = p.y + b.min.y * s.y, y1 = p.y + b.max.y * s.y;
        if (r < 0.3 && y1 - y0 > 2.4) add({ x: p.x + (b.min.x + b.max.x) * 0.5 * s.x, z: p.z + (b.min.z + b.max.z) * 0.5 * s.z, r: r + 0.08, y0: y0 - 0.2, y1 });
      }
    });
  }
  // (the trees' trunks: the shown cells' instances (js/trees.js draws them per 200 m cell), read again every 8 s)
  function gatherTrees() {
    treeCells = new Map(); treeT = performance.now();
    const trees = scene.getObjectByName('Trees');
    if (trees) trees.traverseVisible((o) => {
      if (!o.isInstancedMesh || !o.count || !/lod0$/.test(o.name || '')) return;
      const a = o.instanceMatrix.array;
      for (let i = 0; i < o.count; i++) { const x = a[i * 16 + 12], z = a[i * 16 + 14], y = a[i * 16 + 13], k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let l = treeCells.get(k); if (!l) treeCells.set(k, (l = [])); l.push({ x, z, r: 0.36, y0: y - 0.2, y1: y + 2.8 }); }
    });
  }
  function polesNear(x0, z0, x1, z1) {
    if (!poleCells) { try { gather(); } catch (e) { console.warn('[lensguard] poles', e); poleCells = new Map(); } }
    if (performance.now() - treeT > 8000) { try { gatherTrees(); } catch (e) { treeCells = new Map(); } }
    const out = [];
    for (let i = Math.floor(Math.min(x0, x1) / CELL); i <= Math.floor(Math.max(x0, x1) / CELL); i++)
      for (let j = Math.floor(Math.min(z0, z1) / CELL); j <= Math.floor(Math.max(z0, z1) / CELL); j++) { const k = `${i},${j}`; for (const C of [poleCells, treeCells]) { const l = C.get(k); if (l) for (const o of l) out.push(o); } }
    return out;
  }
  // the share of the line from a to b before a pole: a 2D segment against each upright cylinder, its height checked
  function poleClear(a, b) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz; if (L2 < 1e-6) return 1;
    let t = 1;
    for (const o of polesNear(a[0] - 1, a[2] - 1, b[0] + 1, b[2] + 1)) {
      // (nearest approach of the line to the pole's centre)
      const fx = a[0] - o.x, fz = a[2] - o.z, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - o.r * o.r, D = B * B - 4 * L2 * C;
      if (D < 0) continue;
      const sq = Math.sqrt(D), t0 = (-B - sq) / (2 * L2), t1 = (-B + sq) / (2 * L2);
      if (t1 < 0 || t0 > t) continue;
      // (the subject itself standing at a pole: not a block)
      if (t0 < 0.02 && C < 0) continue;
      const tt = Math.max(0, t0), y = a[1] + (b[1] - a[1]) * tt;
      if (y < o.y0 || y > o.y1) continue;
      t = Math.min(t, tt);
    }
    return t;
  }
  function clear(a, b) {
    let s = 1;
    if (sight) { try { s = sight(a, b); } catch { s = 1; } }
    if (s < 0.999) return s;
    return Math.min(s, poleClear(a, b));
  }
  const swing = (L, S, deg) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), x = L[0] - S[0], z = L[2] - S[2]; return [S[0] + x * c - z * s, L[1], S[2] + x * s + z * c]; };
  const pullTo = (L, S, k) => [S[0] + (L[0] - S[0]) * k, S[1] + (L[1] - S[1]) * k, S[2] + (L[2] - S[2]) * k];
  const ground = (P) => { try { const g = cm.getGroundHeight(P[0], P[2], 'person'); if (Number.isFinite(g) && P[1] < g + 0.4) P[1] = g + 0.4; } catch {} return P; };
  // the correction worked out: a swing (deg) and a pull (0..1 of the length kept)
  function decide(L, S, st) {
    const d = Math.hypot(L[0] - S[0], L[1] - S[1], L[2] - S[2]) || 1;
    if (clear(S, L) >= 0.999) return { swing: 0, keep: 1 };
    // (the swing it had first: the lens stays where it went while that way is still clear)
    const order = st.c && st.c.swing ? [st.c.swing, ...SWINGS.filter((x) => x !== st.c.swing)] : SWINGS;
    for (const deg of order) { const Q = ground(swing(L, S, deg)); if (clear(S, Q) >= 0.999) return { swing: deg, keep: 1 }; }
    // (no clear way round at its length: in, in front of the first thing in the way, along the clearest of a few ways)
    let best = { swing: 0, keep: 0, t: -1 };
    for (const deg of [0, 22, -22, 45, -45]) { const Q = swing(L, S, deg), t = clear(S, Q); if (t > best.t + 0.05) best = { swing: deg, t }; }
    best.keep = Math.max(Math.min(1, MIN_LENS / d), best.t - 0.45 / d);
    return { swing: best.swing, keep: best.keep };
  }
  // the lens to use this frame. st: { c: the correction, t: since it was worked out }. The lens eases into a new
  // correction over about a quarter second, unless the old one has the line blocked now (then it cuts)
  function guard(L, S, st, dt = 0.016) {
    st.t = (st.t ?? 9) + dt;
    if (!st.c || st.t >= TEST) {
      st.t = 0; const c = decide(L, S, st);
      const was = st.c;
      st.c = c;
      if (!was) st.k = { swing: c.swing, keep: c.keep };
      // (a cut, not a glide: a swing to the other side, or what it holds now is blocked)
      else if (Math.abs(c.swing - st.k.swing) > 60 || clear(S, apply(L, S, st.k)) < 0.999) st.k = { swing: c.swing, keep: c.keep };
    }
    const e = Math.min(1, dt * 5);
    st.k.swing += (st.c.swing - st.k.swing) * e; st.k.keep += (st.c.keep - st.k.keep) * e;
    return apply(L, S, st.k);
  }
  function apply(L, S, k) { let Q = k.swing ? swing(L, S, k.swing) : L.slice(); if (k.keep < 0.999) Q = pullTo(Q, S, k.keep); return ground(Q); }
  // the first candidate lens with its line to the subject and to every extra point clear (null: none)
  function spot(cands, S, extra = []) {
    for (const Q of cands) { ground(Q); if (clear(S, Q) < 0.999) continue; if (extra.every((X) => clear(X, Q) >= 0.999)) return Q; }
    return null;
  }
  return { clear, guard, spot, poleClear, near: polesNear, reset: () => { poleCells = null; } };
}
