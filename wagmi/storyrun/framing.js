// Mog City story runner: the people of a shot as its lens sees them (Hotel Week, quality loop round 3, the cinema crew).
// A phone held upright sees a 9:19.5 slice of a shot composed for a landscape frame; through it the speaker could fall off
// the side (loop2-08: Jake's 911 line with his head off the left edge, an arm and a shoe in the frame) or behind the
// near shoulder of an over-the-shoulder (loop2-slice-30: Jake's hair over 45% of the frame, Dana hidden to the waist).
//   lensOf(pos, look, fov, aspect, yaw, pitch) -> { f, r, u, pos, tanV, tanH, look(L) }  a lens's frame (fov: vertical)
//   project(lens, P) -> { x, y, z }        a point on the picture, 0..1 from the top left; z its depth (<= 0: behind)
//   bodyOf(lens, P) -> { head, cells, cover, z, inside } | null   a person on the picture (P: pointsOf(fig)): the head's
//                                          middle, the grid cells their capsules fall on, the share of the picture covered
//   portAim({ pos, look, fov, aspect, speaker, partner, others }) -> { yaw, pitch, score }
//       the turn of a portrait lens (from where it stands: never moved in nor down) that keeps the speaker's head inside
//       x 15-85% / y 15-58% of the tall frame (the two-shot's other head too when both fit), and no one nearer the lens
//       over the speaker or over a fifth of the picture; the least turn that does it
//   frameProblems(people, speaker, { x: [0.1, 0.9], y: [0.12, 0.65], cover: 0.2 }) -> [string]   the playtest's assert
import * as THREE from 'three/webgpu';

const _v = new THREE.Vector3();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const BONES = new WeakMap();
export function bonesOf(root) {
  if (!root) return [];
  let b = BONES.get(root);
  if (!b) { b = []; root.traverse((o) => { if (o.isBone) b.push(o); }); BONES.set(root, b); }
  return b;
}
export const shown = (o) => { if (!o || !o.parent) return false; for (let x = o; x; x = x.parent) if (x.visible === false) return false; return true; };
export const headBoneOf = (fig) => fig?.bones?.head || bonesOf(fig?.root).find((o) => /^(mixamorig:?)?head$/i.test(o.name)) || null;

export function lensOf(pos, look, fov, aspect, yaw = 0, pitch = 0) {
  const dx = look[0] - pos[0], dy = look[1] - pos[1], dz = look[2] - pos[2], h = Math.hypot(dx, dz) || 1e-6;
  const yw = Math.atan2(dx, dz) + yaw, pt = clamp(Math.atan2(dy, h) + pitch, -1.45, 1.45);
  const f = [Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)];
  const r = [-Math.cos(yw), 0, Math.sin(yw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const tanV = Math.tan((fov * Math.PI) / 360), tanH = tanV * aspect;
  const L = Math.hypot(dx, dy, dz) || 1;
  return { f, r, u, pos, tanV, tanH, look: (k = L) => [pos[0] + f[0] * k, pos[1] + f[1] * k, pos[2] + f[2] * k] };
}
export function project(lens, P) {
  const d0 = P[0] - lens.pos[0], d1 = P[1] - lens.pos[1], d2 = P[2] - lens.pos[2];
  const z = d0 * lens.f[0] + d1 * lens.f[1] + d2 * lens.f[2];
  if (z <= 0.02) return { x: NaN, y: NaN, z };
  const x = d0 * lens.r[0] + d2 * lens.r[2], y = d0 * lens.u[0] + d1 * lens.u[1] + d2 * lens.u[2];
  return { x: 0.5 + (0.5 * x) / (z * lens.tanH), y: 0.5 - (0.5 * y) / (z * lens.tanV), z };
}
// a person's points in the world (taken once per frame by the caller): the head's middle (its bone's origin is at the
// skull's base, the face ~8 cm over it), every bone, and the body as capsules from each bone to its parent bone (a
// torso's thick, a limb's thin) for the share of the picture it covers
const RAD = (n) => (/head/i.test(n) ? 0.11 : /spine|chest|hips|pelvis|root|neck|clavicle|shoulder|breast/i.test(n) ? 0.15 : /thigh|upleg|upperleg|upperarm|arm01/i.test(n) ? 0.08 : 0.055);
export function pointsOf(fig) {
  const hb = headBoneOf(fig); if (!hb || !shown(fig.root || hb)) return null;
  const h = hb.getWorldPosition(_v); const head = [h.x, h.y + 0.08, h.z];
  const bones = bonesOf(fig.root || hb.parent), idx = new Map(bones.map((b, i) => [b, i]));
  const pts = bones.map((b) => { b.getWorldPosition(_v); return [_v.x, _v.y, _v.z]; });
  const segs = [];
  bones.forEach((b, i) => { const j = idx.get(b.parent); if (j != null) segs.push([j, i, RAD(b.parent.name)]); });
  pts.push(head, [head[0], head[1] + 0.12, head[2]]); segs.push([pts.length - 2, pts.length - 1, 0.11]);
  // (the hands: a gesture is kept in a tall frame where it can be, loop2-13's Ocampo cut at the wrist)
  const hands = bones.filter((b) => /^(mixamorig:?)?(left|right)?_?hand(_?[lr])?$|^wrist_[lr]$|^hand_[lr]$/i.test(b.name)).map((b) => pts[idx.get(b)]);
  return { head, pts, segs, hands };
}
// the picture as a coarse grid, the cells a body's capsules fall on
const GX = 24, GY = 48;
function cover(lens, P, cells) {
  const S = P.pts.map((q) => project(lens, q)), O = lens.pos;
  // (a lens inside the body is drawn through it, its faces turned away and culled: nothing of it on the picture)
  for (const [a, b, r] of P.segs) { const A = P.pts[a], B = P.pts[b], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9;
    const t = Math.max(0, Math.min(1, ((O[0] - A[0]) * d[0] + (O[1] - A[1]) * d[1] + (O[2] - A[2]) * d[2]) / L2));
    if (Math.hypot(A[0] + d[0] * t - O[0], A[1] + d[1] * t - O[1], A[2] + d[2] * t - O[2]) < r * 0.85) { cells.inside = true; return cells; } }
  for (const [a, b, r] of P.segs) {
    const A = S[a], B = S[b]; if (!(A.z > 0.05) || !(B.z > 0.05)) continue;
    const n = Math.max(2, Math.ceil(Math.hypot((B.x - A.x) * GX, (B.y - A.y) * GY) * 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t;
      const rx = r / (z * lens.tanH) / 2, ry = r / (z * lens.tanV) / 2;
      const i0 = Math.max(0, Math.floor((x - rx) * GX)), i1 = Math.min(GX - 1, Math.floor((x + rx) * GX)), j0 = Math.max(0, Math.floor((y - ry) * GY)), j1 = Math.min(GY - 1, Math.floor((y + ry) * GY));
      for (let ii = i0; ii <= i1; ii++) for (let jj = j0; jj <= j1; jj++) { const cx = (ii + 0.5) / GX, cy = (jj + 0.5) / GY; if (((cx - x) / rx) ** 2 + ((cy - y) / ry) ** 2 <= 1.4) cells.add(ii + jj * GX); }
    }
  }
  return cells;
}
export function bodyOf(lens, P) {
  if (!P) return null;
  const head = project(lens, P.head), cells = cover(lens, P, new Set());
  return { head, cells, cover: cells.inside ? 0 : cells.size / (GX * GY), z: head.z, inside: !!cells.inside };
}
// the share of the head's own cells (round point h, a head ~0.2 m across) that a body's cells take
function overHead(b, h, z, lens) {
  if (!b?.cells || !Number.isFinite(h.x)) return 0;
  const rx = 0.1 / (z * lens.tanH) / 2, ry = 0.12 / (z * lens.tanV) / 2; let n = 0, m = 0;
  for (let ii = Math.max(0, Math.floor((h.x - rx) * GX)); ii <= Math.min(GX - 1, Math.floor((h.x + rx) * GX)); ii++)
    for (let jj = Math.max(0, Math.floor((h.y - ry) * GY)); jj <= Math.min(GY - 1, Math.floor((h.y + ry) * GY)); jj++) { n++; if (b.cells.has(ii + jj * GX)) m++; }
  return n ? m / n : 0;
}
const outBy = (v, a, b) => (Number.isFinite(v) ? Math.max(0, a - v, v - b) : 1);
// (hws2q1: the tall frame's speaker inside its middle 60% (x 22-78%), as the playtest's assert now asks on a phone)
export function scoreLens(lens, speaker, partner, others, { X = [0.22, 0.78], Y = [0.15, 0.58] } = {}) {
  const s = bodyOf(lens, speaker); if (!s || !(s.head.z > 0)) return 1e3;
  let k = (outBy(s.head.x, X[0], X[1]) + outBy(s.head.y, Y[0], Y[1])) * 40;
  for (const h of speaker.hands || []) { const q = project(lens, h); k += (outBy(q.x, 0.04, 0.96) + outBy(q.y, 0.04, 0.9)) * 3; }
  if (partner) { const p = bodyOf(lens, partner); if (p) k += (outBy(p.head.x, 0.1, 0.9) + outBy(p.head.y, 0.1, 0.8)) * 6; }
  for (const o of others) {
    const b = bodyOf(lens, o); if (!b || b.inside || !(b.z > 0) || b.z > s.head.z - 0.25) continue; // (only who stands nearer the lens than the speaker)
    k += Math.max(0, b.cover - 0.16) * 12 + overHead(b, s.head, s.z, lens) * 8;
  }
  return k;
}
export function portAim({ pos, look, fov, aspect, speaker, partner = null, others = [], maxYaw = 0.55 }) {
  const at = (yaw, pitch) => scoreLens(lensOf(pos, look, fov, aspect, yaw, pitch), speaker, partner, others);
  const k0 = at(0, 0);
  if (k0 < 1e-6) return { yaw: 0, pitch: 0, score: 0 };
  let best = { yaw: 0, pitch: 0, score: k0 + 0 };
  for (let i = -20; i <= 20; i++) {
    const yaw = (i / 20) * maxYaw;
    for (const pitch of [0, -0.06, 0.06, -0.12, 0.12, -0.2, 0.2]) {
      const k = at(yaw, pitch) + Math.abs(yaw) * 0.6 + Math.abs(pitch) * 0.8;
      if (k < best.score - 1e-6) best = { yaw, pitch, score: k };
    }
  }
  return best;
}
// the playtest's assert (hw-beats.mjs, hw-slice.mjs): the speaker's head inside x 10-90% / y 12-65% of the picture, and
// no one nearer the lens over a fifth of it.
// (hws2q1 cinema, the gate's holes: a beat jump had the cast 0.8-3 km from the lens and its frames still passed)
//   - the speaker (talking: someone is saying a line) on screen and within NEAR m of the lens, unless the shot is a POV
//     (`pov`: the line is heard, the speaker not seen)
//   - every one the shot names (`names`: its on, at and the people its lens is written on) within FAR m of the lens
//   - no one within INSIDE m of the lens (a lens at a person's head or in their shoulder: 15's Ocampo, 04's Hoang)
//   - a phone's tall frame: the speaker's head inside the middle 60% of its width
//   - a line said with no one on the picture
export const NEAR = 15, FAR = 50, INSIDE = 0.4;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function nearest(lens, P) { let d = Infinity; for (const q of P.pts) d = Math.min(d, dist(q, lens.pos)); return d; }
export function frameProblems(lens, people, speaker, { X = [0.1, 0.9], Y = [0.12, 0.65], cover = 0.2, phone = false, pov = false, names = [], talking = null } = {}) {
  const P = [], sp = people.find((p) => p.name === speaker);
  if (phone) X = [Math.max(X[0], 0.2), Math.min(X[1], 0.8)];
  for (const o of people) { const d = nearest(lens, o.pts); if (d < INSIDE) P.push(`frame: the lens is ${d.toFixed(2)} m from ${o.name} (inside ${INSIDE})`); }
  for (const n of names) { const o = people.find((p) => p.name === n); if (!o) continue; const d = dist(o.pts.head, lens.pos); if (d > FAR) P.push(`frame: ${n} is ${Math.round(d)} m from the lens (over ${FAR})`); }
  if (talking && !pov) {
    const seen = people.some((o) => { const b = bodyOf(lens, o.pts); return b && !b.inside && b.z > 0 && b.z < FAR && b.head.x > -0.05 && b.head.x < 1.05 && b.head.y > -0.05 && b.head.y < 1.05; });
    if (!seen) P.push(`frame: ${talking} says a line with no one on the picture`);
  }
  if (!sp) return P;
  const s = bodyOf(lens, sp.pts);
  if (!s || !(s.head.z > 0)) { if (!pov) P.push(`frame: ${speaker}'s head behind the lens`); return P; }
  const sd = dist(sp.pts.head, lens.pos);
  if (talking === speaker && !pov && sd > NEAR) P.push(`frame: ${speaker} (speaking) is ${Math.round(sd)} m from the lens (over ${NEAR})`);
  if (outBy(s.head.x, X[0], X[1]) > 0 || outBy(s.head.y, Y[0], Y[1]) > 0) P.push(`frame: ${speaker}'s head at ${(s.head.x * 100).toFixed(0)}%,${(s.head.y * 100).toFixed(0)}% (inside ${X[0] * 100}-${X[1] * 100} x ${Y[0] * 100}-${Y[1] * 100})`);
  for (const o of people) {
    if (o === sp) continue; const b = bodyOf(lens, o.pts); if (!b || b.inside || !(b.z > 0) || b.z > s.head.z - 0.25) continue;
    if (b.cover > cover) P.push(`frame: ${o.name} in front covers ${(b.cover * 100).toFixed(0)}% of the picture`);
    const oh = overHead(b, s.head, s.z, lens); if (oh > 0.3) P.push(`frame: ${o.name} in front over ${speaker}'s head (${(oh * 100).toFixed(0)}%)`);
  }
  return P;
}
// THE LENS RULE (r56, the owner's foreground-blocker class, ~55 shots: "Jake's back fills 70%, Ruiz the speaker a sliver"):
// in a dialogue shot the speaker's face is never blocked, and a listener's over-the-shoulder takes at most COVER of the
// picture. blockers(lens, speaker, others) -> { worst, over } (the nearer people's cover past COVER and over the face);
// faceLens({ pos, look, fov, aspect, speaker, others }) -> null (the shot keeps it) | { pos, look, why }: the least move
// that keeps it, from where the lens stands: in toward the speaker along its line (never nearer than MIN_FACE m to the
// face, never into a body) and round them (an orbit about the speaker's head, at most 32 degrees: the room's walls are
// not known here, so never far from where it was written), the look turned with it so the composition is kept.
export const COVER = 0.2, MIN_FACE = 1.0;
export function blockers(lens, speaker, others) {
  const s = bodyOf(lens, speaker); if (!s || !(s.head.z > 0)) return { worst: 1, over: 1, bad: true };
  let worst = 0, over = 0;
  for (const o of others) { const b = bodyOf(lens, o); if (b && b.inside) { const hz = project(lens, o.head).z; if (hz < s.head.z) { worst = 1; over = 1; } continue; } if (!b || !(b.z > 0) || b.z > s.head.z - 0.25) continue;
    worst = Math.max(worst, b.cover); over = Math.max(over, overHead(b, s.head, s.z, lens)); }
  return { worst, over, bad: worst > COVER || over > 0.15 };
}
const rotY = (P, C, a) => { const c = Math.cos(a), s = Math.sin(a), dx = P[0] - C[0], dz = P[2] - C[2]; return [C[0] + dx * c + dz * s, P[1], C[2] - dx * s + dz * c]; };
export function faceLens({ pos, look, fov, aspect, speaker, others = [], room = false }) {
  const L0 = lensOf(pos, look, fov, aspect), b0 = blockers(L0, speaker, others);
  if (!b0.bad) return null;
  const H = speaker.head, d0 = dist(pos, H);
  let best = null;
  // (in a set's room the walls are near and not known here: only in along the line to the face, which stays inside the
  // room the lens and the speaker are both in; on the street, round them as well)
  // (r57: in a set's room also a step to the side, across the line to the face, at most SIDE m: a back that fills the
  // picture from straight behind (the M12 stock, the M13 avocado man, 66-94%) is cleared by a half step, which no wall
  // of a room the lens already stands in is nearer than)
  const ux = H[2] - pos[2], uz = -(H[0] - pos[0]), ul = Math.hypot(ux, uz) || 1;
  for (const t of [0, 0.12, 0.24, 0.36, 0.5, 0.62]) for (const deg of room ? [0] : [0, 8, -8, 16, -16, 24, -24, 32, -32]) for (const side of room ? [0, 0.25, -0.25, 0.45, -0.45] : [0]) {
    if (!t && !deg && !side) continue;
    const a = (deg * Math.PI) / 180;
    // (in along the line to the face, then round it)
    const k = Math.min(t, Math.max(0, 1 - MIN_FACE / Math.max(d0, 1e-3)));
    const p1 = [pos[0] + (H[0] - pos[0]) * k + (ux / ul) * side, pos[1] + (H[1] - pos[1]) * k * 0.3, pos[2] + (H[2] - pos[2]) * k + (uz / ul) * side];
    const l1 = [look[0] + (H[0] - pos[0]) * k + (ux / ul) * side * 0.6, look[1] + (H[1] - pos[1]) * k * 0.3, look[2] + (H[2] - pos[2]) * k + (uz / ul) * side * 0.6];
    const P = deg ? rotY(p1, H, a) : p1, Lk = deg ? rotY(l1, H, a) : l1;
    if (others.some((o) => nearest({ pos: P }, o) < 0.45) || nearest({ pos: P }, speaker) < Math.min(MIN_FACE, d0) - 0.05) continue;
    const lens = lensOf(P, Lk, fov, aspect), b = blockers(lens, speaker, others), sp = bodyOf(lens, speaker);
    if (!sp || !(sp.head.z > 0)) continue;
    const frame = outBy(sp.head.x, 0.12, 0.88) + outBy(sp.head.y, 0.1, 0.62);
    const score = Math.max(0, b.worst - COVER) * 20 + Math.max(0, b.over - 0.15) * 12 + frame * 30 + t * 1.2 + Math.abs(deg) / 32 + Math.abs(side) * 1.5;
    if (!best || score < best.score) best = { pos: P, look: Lk, score, worst: b.worst, over: b.over, t, deg, side };
  }
  if (!best) return null;
  const s0 = Math.max(0, b0.worst - COVER) * 20 + Math.max(0, b0.over - 0.15) * 12;
  return best.score < s0 ? { pos: best.pos, look: best.look, why: `cover ${b0.worst.toFixed(2)}->${best.worst.toFixed(2)}, face ${b0.over.toFixed(2)}->${best.over.toFixed(2)}, in ${best.t}, round ${best.deg}, side ${best.side}` } : null;
}
