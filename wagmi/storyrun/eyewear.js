// Mog City story runner: a person's glasses, worn on the head bone (a world's cast[name].eyewear: { color, style, lens }).
// A forged body has no glasses of its own (GameMog's forge leaves a sheet's `glasses` prop to the engine), nor does a
// MetaHuman-headed one (Jake's private head). Built here, fitted to the body's own face in its bind pose, then carried
// by the head bone so it turns with the head. One draw for the frame, one for the lenses.
// Round 2 of Hotel Week's quality loop (the owner, 30 Nov: "side arms not visible", "rims round, not rectangular"; the
// frame stood off the face and its lens passed outside the cheek; a white aliased edge): the fit is measured on the face
// itself, not only on the eyes:
//   - the face's frame: up along the neck, across from one eye's middle to the other's, forward out of the face;
//   - the lens plane LENS_OFF (12 mm) in front of the corneas, or just clear of the nose's bridge if that stands further
//     out; the lenses centred on the pupils (a little above them, as a frame sits);
//   - the frame's width held inside the face's own outline at the lenses' height (seen from the front, nothing past the
//     cheek or the temple): the lenses made smaller if the face is narrow;
//   - the bridge on the nose: its arch over the nose's own bridge, its two pads down onto the nose's sides;
//   - two temples from the hinges back along the side of the head, just outside whatever is there (the skin, or the hair
//     over it: a temple pressed under a head of hair is not seen from the side or from behind), sloping down to the top
//     of the ear, then the earpiece bent down behind it;
//   - swept solids with smooth normals and a satin finish (no box edges catching a white line).
// Styles: 'round' (Jake: round 45 mm lenses, a keyhole bridge, acetate), 'metal' (thin wire, soft-rectangle lenses, nose
// pads: Ocampo's, gold), 'rect' (the old acetate rectangle, rounded: Victor, Auntie).
//   wearGlasses(root, { color: '#141414', style: 'round' | 'metal' | 'rect', lens: <mm> }) -> the glasses' group, or null
//   faceFit(root) -> the face's measures in its own frame (also wardrobe.js's earbuds): null without eyes or a head bone
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';

const COLOUR = /^#[0-9A-Fa-f]{6}$/;
const STYLES = new Set(['round', 'metal', 'rect']);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
// (mm in front of the cornea the lenses stand: a real frame's vertex distance)
export const LENS_OFF = 0.012;

// the world's eyewear field, checked: { color, style, lens } or null
export function eyewearOf(c) {
  const e = c && c.eyewear; if (!e) return null;
  if (e === true) return { color: '#141414', style: 'rect' };
  if (typeof e !== 'object') return null;
  const style = STYLES.has(e.style) ? e.style : e.round ? 'round' : 'rect';
  const lens = typeof e.lens === 'number' && e.lens >= 30 && e.lens <= 60 ? e.lens : null;
  return { color: COLOUR.test(e.color || '') ? e.color : '#141414', style, ...(lens ? { lens } : {}) };
}

// the points of every skinned mesh drawn with a material matching re, in the skeleton's bind space (each primitive's own
// points that its triangles use: a phone copy's primitives keep a longer list than they draw)
export function bindPoints(root, re) {
  const out = [];
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !re.test(o.material?.name || '')) return;
    const P = o.geometry.attributes.position, used = o.geometry.index ? new Set(o.geometry.index.array) : null;
    for (let v = 0; v < P.count; v++) { if (used && !used.has(v)) continue; out.push(V().fromBufferAttribute(P, v).applyMatrix4(o.bindMatrix)); }
  });
  return out;
}

// the eyes' points in one eyes mesh's own (bind) space: every skinned mesh on the same bones drawn with the eyes'
// material, only its primitives drawn with it. A forged body has both eyes in one primitive; a MetaHuman head on a
// forged body (Hotel Week's Jake and Doug) has one mesh per eye, so the first mesh alone was one eye: the glasses
// centred on it, 3 cm off. -> { eyes (that first mesh), pts } or null  (hwmh-faces; wardrobe.js onHead)
export function eyePoints(root, { unique = false } = {}) {
  let eyes = null; const pts = [], M = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton) return;
    const mats = [].concat(o.material); if (!mats.some((m) => /^eyes/.test(m?.name || ''))) return;
    if (eyes && o.skeleton.bones[0] !== eyes.skeleton.bones[0]) return;
    if (!eyes) eyes = o;
    const into = o === eyes ? null : M.copy(eyes.bindMatrixInverse).multiply(o.bindMatrix);
    const g = o.geometry, P = g.attributes.position, idx = g.index ? g.index.array : null;
    const grp = g.groups && g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.length : P.count, materialIndex: 0 }];
    const seen = unique ? new Set() : null;
    for (const gr of grp) {
      const m = mats[gr.materialIndex || 0]; if (!/^eyes/.test(m?.name || '')) continue;
      for (let i = gr.start; i < gr.start + gr.count; i++) { const v = idx ? idx[i] : i; if (seen) { if (seen.has(v)) continue; seen.add(v); } const p = new THREE.Vector3().fromBufferAttribute(P, v); if (into) p.applyMatrix4(into); pts.push(p); }
    }
  });
  return eyes && pts.length >= 8 ? { eyes, pts } : null;
}
// metres per unit of a skinned mesh's own points, at a bone (the scale of its inverse bind matrix times the mesh's bind
// matrix; bones are unscaled in their bind pose): 1 for points in metres. A GLB with its points quantized
// (KHR_mesh_quantization, the dequantizing scale folded into the skin's inverse bind matrices: Hotel Week's MetaHuman
// bodies) draws in units of ~0.95 m (hwmh-faces)
export function metresPer(mesh, bone) {
  const k = _v.setFromMatrixScale(_m.copy(mesh.skeleton.boneInverses[bone]).multiply(mesh.bindMatrix)).x;
  return Number.isFinite(k) && Math.abs(k - 1) > 1e-4 ? k : 1;
}

// the face's frame and measures, in the skeleton's bind space. Every length in m, in the frame: x toward the person's
// left, y up, z out of the face; the origin between the eyes' middles
export function faceFit(root) {
  if (!root) return null;
  root.updateMatrixWorld(true);
  let eyes = null;
  root.traverse((o) => { if (!eyes && o.isSkinnedMesh && [].concat(o.material).some((m) => /^eyes/.test(m?.name || ''))) eyes = o; });
  if (!eyes || !eyes.skeleton) return null;
  const sk = eyes.skeleton, hi = sk.bones.findIndex((b) => b.name === 'head'), ni = sk.bones.findIndex((b) => b.name === 'neck01');
  if (hi < 0) return null;
  const pts = bindPoints(root, /^eyes/);
  if (pts.length < 8) return null;
  const bindPos = (i) => V().setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert());
  const headP = bindPos(hi), neckP = ni >= 0 ? bindPos(ni) : headP.clone().add(V(0, -0.1, 0));
  const c = pts.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / pts.length);
  const up = headP.clone().sub(neckP).normalize();
  // (the two eyes split by their widest spread, then the side axis from one eye's middle to the other's)
  let side = V(); { const cov = [0, 0, 0]; for (const p of pts) { cov[0] += (p.x - c.x) ** 2; cov[1] += (p.y - c.y) ** 2; cov[2] += (p.z - c.z) ** 2; } side.setComponent(cov.indexOf(Math.max(...cov)), 1); }
  const A = [], B = []; for (const p of pts) (_v.copy(p).sub(c).dot(side) > 0 ? A : B).push(p);
  if (!A.length || !B.length) return null;
  const avg = (a) => a.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / a.length);
  const ca = avg(A), cb = avg(B), mid = ca.clone().add(cb).multiplyScalar(0.5);
  side = ca.clone().sub(cb); side.addScaledVector(up, -side.dot(up)).normalize();
  let fwd = V().crossVectors(side, up).normalize();
  if (fwd.dot(_v.copy(mid).sub(headP)) < 0) { fwd.negate(); side.negate(); }
  // (x = side: the person's left when fwd is out of the face and y up)
  side = V().crossVectors(up, fwd).normalize();
  // (the frame's lengths in metres whatever the mesh's units (metresPer: a quantized MetaHuman body's ~0.95 m a unit, so a
  // fit in its units came out 5 % small); toHead carries a thing built in that frame into the head bone's own space)
  const unit = metresPer(eyes, hi);
  const basis = new THREE.Matrix4().makeBasis(side, up, fwd).setPosition(mid), inv = new THREE.Matrix4().makeScale(unit, unit, unit).multiply(basis.clone().invert());
  const toHead = new THREE.Matrix4().copy(sk.boneInverses[hi]).multiply(basis).multiply(new THREE.Matrix4().makeScale(1 / unit, 1 / unit, 1 / unit));
  const loc = (list) => list.map((p) => p.clone().applyMatrix4(inv));
  const E = loc(pts), S = loc(bindPoints(root, /^skin$/)), H = loc(bindPoints(root, /^(hair|hairShell|hairCards|hair-locks)$/));
  const eyeL = avg(E.filter((p) => p.x > 0)), eyeR = avg(E.filter((p) => p.x < 0));
  // (the corneas' front; the pupils at each eye's front-most points)
  let zE = -Infinity; for (const p of E) zE = Math.max(zE, p.z);
  const pupil = (s) => { const f = E.filter((p) => Math.sign(p.x) === s && p.z > zE - 0.004); return f.length ? avg(f) : (s > 0 ? eyeL : eyeR); };
  const pL = pupil(1), pR = pupil(-1);
  // (the skin's furthest out (|x|) in a band of height and depth; the nose's bridge: its front at the midline)
  const widest = (list, y0, y1, z0, z1) => { let w = 0; for (const p of list) if (p.y >= y0 && p.y <= y1 && p.z >= z0 && p.z <= z1) w = Math.max(w, Math.abs(p.x)); return w; };
  const front = (list, x0, y0, y1) => { let z = -Infinity; for (const p of list) if (Math.abs(p.x) <= x0 && p.y >= y0 && p.y <= y1) z = Math.max(z, p.z); return z; };
  const noseZ = front(S, 0.006, -0.004, 0.012);
  // (the ears: the skin's furthest out below the eyes' line and behind them)
  const ear = (s) => { let best = null; for (const p of S) if (Math.sign(p.x) === s && p.y > -0.06 && p.y < 0.01 && p.z < zE - 0.06 && p.z > zE - 0.16 && (!best || Math.abs(p.x) > Math.abs(best.x))) best = p; return best; };
  // (the ear's top: the skin's highest point out at the ear, where a temple rests on its root)
  const earTop = (e) => { if (!e) return null; let y = -Infinity; for (const p of S) if (Math.sign(p.x) === Math.sign(e.x) && Math.abs(p.x) > Math.abs(e.x) - 0.012 && Math.abs(p.z - e.z) < 0.022 && p.y < 0.04) y = Math.max(y, p.y); return Number.isFinite(y) ? y : null; };
  const eL = ear(1), eR = ear(-1);
  return { root, eyes, sk, hi, basis, inv, toHead, unit, side, up, fwd, mid, E, S, H, zE, pL, pR, noseZ: Number.isFinite(noseZ) ? noseZ : zE + 0.008, widest, earL: eL, earR: eR, earTopL: earTop(eL), earTopR: earTop(eR) };
}

/* ----------------------------------------------------------------------- the solids -- */
// a solid swept along a path: a section of width w (across, in the plane the path turns in) and height h, its corners
// rounded (k: 0 a box, 1 an ellipse), smooth normals round it. pts: [x, y, z][]; w, h: a number or (t: 0..1) => number
export function sweep(pts, w, h, { seg = 10, k = 0.7, closed = false, up = V(0, 1, 0) } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed, 'centripetal');
  const n = Math.max(8, Math.round(curve.getLength() / 0.003)), F = curve.computeFrenetFrames(n, closed);
  const pos = [], nor = [], idx = [], W = typeof w === 'function' ? w : () => w, Hh = typeof h === 'function' ? h : () => h;
  const ring = seg;
  for (let i = 0; i <= n; i++) {
    const t = i / n, P = curve.getPointAt(t), T = curve.getTangentAt(t);
    // (the section's frame: 'up' kept as near the given up as the path lets, so a temple stays upright, not twisted)
    let U = up.clone().addScaledVector(T, -up.dot(T)); if (U.lengthSq() < 1e-6) U = F.normals[i].clone(); U.normalize();
    const R = V().crossVectors(T, U).normalize(), ww = W(t) / 2, hh = Hh(t) / 2;
    for (let j = 0; j < ring; j++) {
      const a = (j / ring) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // (a superellipse: k 1 round, toward 0 a box with rounded corners)
      const e = 2 / (2 + 6 * (1 - k)), sx = Math.sign(ca) * Math.abs(ca) ** e, sy = Math.sign(sa) * Math.abs(sa) ** e;
      pos.push(P.x + R.x * sx * ww + U.x * sy * hh, P.y + R.y * sx * ww + U.y * sy * hh, P.z + R.z * sx * ww + U.z * sy * hh);
      const nx = ca / Math.max(ww, 1e-5), ny = sa / Math.max(hh, 1e-5), L = Math.hypot(nx, ny) || 1;
      nor.push((R.x * nx + U.x * ny) / L, (R.y * nx + U.y * ny) / L, (R.z * nx + U.z * ny) / L);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + ((j + 1) % ring), c2 = a + ring, d = b + ring; idx.push(a, c2, b, b, c2, d); }
  if (!closed) { // (the ends capped)
    for (const [i, sgn] of [[0, -1], [n, 1]]) { const c0 = pos.length / 3, P = curve.getPointAt(i / n), T = curve.getTangentAt(i / n).multiplyScalar(sgn); pos.push(P.x, P.y, P.z); nor.push(T.x, T.y, T.z);
      for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + ((j + 1) % ring); if (sgn < 0) idx.push(c0, b, a); else idx.push(c0, a, b); } }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g.toNonIndexed();
}
// a lens's outline: a superellipse (n 2 an ellipse, higher a rounded rectangle) of half-width a, half-height b, at (x, y)
const outline = (x, y, z, a, b, n, k = 48) => Array.from({ length: k }, (_, i) => { const t = (i / k) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x + a * Math.sign(c) * Math.abs(c) ** (2 / n), y + b * Math.sign(s) * Math.abs(s) ** (2 / n), z]; });

// the share q of points in a band that lie at most this far out (|x|): a head of hair's body, not its strays
function pctX(list, y0, y1, z0, z1, q) { const a = []; for (const p of list) if (p.y >= y0 && p.y <= y1 && p.z >= z0 && p.z <= z1) a.push(Math.abs(p.x)); if (!a.length) return 0; a.sort((u, v) => u - v); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; }

// the style's numbers (m): the lens's width and height, its outline's squareness, the rim's section (w across the
// lens's face, h its depth), the temple's height at the hinge and at the ear, its thickness, the bridge's kind
const STYLE = {
  // (round 3, the owner's pick, q2-characters-jake-glasses-after-forged.png: these round lenses and this fit, kept; the
  // critics: rims ~2.5-3 mm, not a bold ring; temples ~3 mm, plainly seen)
  round: { lw: 0.045, lh: 0.045, n: 2, rimW: 0.0028, rimH: 0.0036, tH: [0.0040, 0.0030], tW: 0.0027, k: 0.75, bridge: 'keyhole', rough: 0.42, metal: 0.05, coat: 0.6 },
  metal: { lw: 0.048, lh: 0.032, n: 3.2, rimW: 0.0016, rimH: 0.0018, tH: [0.0019, 0.0016], tW: 0.0015, k: 1, bridge: 'pads', rough: 0.3, metal: 0.9, coat: 0 },
  rect: { lw: 0.046, lh: 0.03, n: 5, rimW: 0.0036, rimH: 0.0042, tH: [0.0055, 0.0036], tW: 0.0026, k: 0.6, bridge: 'saddle', rough: 0.45, metal: 0.05, coat: 0.5 },
};

export function wearGlasses(root, opt = {}) {
  const F = faceFit(root); if (!F) return null;
  const style = STYLES.has(opt.style) ? opt.style : opt.round ? 'round' : 'rect', St = STYLE[style];
  // (the lenses: their centres at the pupils, 1.5 mm above them; the lens plane LENS_OFF in front of the corneas, or
  // 2.5 mm clear of the nose's bridge if that stands further out)
  const ipd = F.pL.x - F.pR.x, cx = Math.max(0.028, ipd / 2), cy = (F.pL.y + F.pR.y) / 2 + 0.0015;
  const zL = Math.max(F.zE + LENS_OFF, F.noseZ + 0.0025);
  // (the face's own outline at the lenses' height, in front of the ears: the frame kept inside it from the front)
  const faceW = F.widest(F.S, cy - 0.012, cy + 0.012, F.zE - 0.07, zL + 0.02) || 0.07;
  let lw = (opt.lens ? opt.lens / 1000 : St.lw), lh = St.lh * lw / St.lw;
  const room = faceW - 0.002 - St.rimW - cx; // (the lens's half-width the face leaves)
  if (lw / 2 > room) { const k = Math.max(0.78, (2 * room) / lw); lw *= k; lh *= k; }
  const a = lw / 2, b = lh / 2, rimA = a + St.rimW / 2, rimB = b + St.rimW / 2, outer = cx + a + St.rimW;
  const parts = [], lens = [];
  for (const s of [-1, 1]) {
    const x = s * cx;
    parts.push(sweep(outline(x, cy, zL, rimA, rimB, St.n), St.rimW, St.rimH, { closed: true, k: St.k, up: V(0, 0, 1) }));
    const ln = new THREE.CircleGeometry(1, 40); ln.scale(a, b, 1);
    if (St.n > 2) { const P = ln.attributes.position; for (let i = 1; i < P.count; i++) { const t = Math.atan2(P.getY(i) / b, P.getX(i) / a), c = Math.cos(t), sn = Math.sin(t); P.setXY(i, a * Math.sign(c) * Math.abs(c) ** (2 / St.n), b * Math.sign(sn) * Math.abs(sn) ** (2 / St.n)); } }
    ln.translate(x, cy, zL - 0.0004); lens.push(ln.toNonIndexed());
  }
  // (the bridge: over the nose between the rims' inner edges; its pads down onto the nose's sides)
  const gi = cx - a - St.rimW / 2, yb = cy + b * (style === 'round' ? 0.28 : 0.34), zb = zL + 0.0006;
  if (St.bridge === 'keyhole') {
    // (an arch from each rim's upper inner edge, high over the nose's bridge; under it the keyhole: two short legs from
    // the rims' inner edges curving in and back to rest on the nose)
    parts.push(sweep([[-gi - 0.001, yb, zb], [-gi * 0.55, yb + 0.0045, zb + 0.0008], [0, yb + 0.0058, zb + 0.001], [gi * 0.55, yb + 0.0045, zb + 0.0008], [gi + 0.001, yb, zb]], 0.0028, 0.0032, { k: 0.8, up: V(0, 0, 1) }));
    for (const s of [-1, 1]) parts.push(sweep([[s * (gi + 0.0008), cy - b * 0.05, zL], [s * gi * 0.72, cy - b * 0.18, zL - 0.003], [s * gi * 0.55, cy - b * 0.3, Math.max(F.noseZ - 0.002, zL - 0.008)]], 0.0026, 0.0024, { k: 0.9, up: V(0, 0, 1) }));
  } else if (St.bridge === 'pads') {
    parts.push(sweep([[-gi - 0.0008, yb, zb], [-gi * 0.5, yb + 0.0022, zb], [0, yb + 0.0028, zb], [gi * 0.5, yb + 0.0022, zb], [gi + 0.0008, yb, zb]], 0.0016, 0.0016, { k: 1, up: V(0, 0, 1) }));
    // (pad arms from the rims' inner edge back to two clear pads on the nose's sides)
    for (const s of [-1, 1]) {
      parts.push(sweep([[s * (gi + 0.0005), cy, zL], [s * gi * 0.75, cy - 0.003, zL - 0.004], [s * gi * 0.62, cy - 0.006, zL - 0.0065]], 0.001, 0.001, { k: 1, up: V(0, 0, 1) }));
      const pad = new THREE.SphereGeometry(1, 10, 8); pad.scale(0.0022, 0.0045, 0.0013); pad.rotateY(s * 0.5); pad.translate(s * gi * 0.58, cy - 0.0075, Math.max(F.noseZ - 0.003, zL - 0.009)); lens.push(pad.toNonIndexed());
    }
  } else parts.push(sweep([[-gi - 0.001, yb, zb], [-gi * 0.4, yb + 0.003, zb + 0.0005], [0, yb + 0.0036, zb + 0.0008], [gi * 0.4, yb + 0.003, zb + 0.0005], [gi + 0.001, yb, zb]], 0.0034, 0.0036, { k: 0.7, up: V(0, 0, 1) }));
  // (the temples: from the hinge at each rim's outer edge, a third of the way up, back along the side of the head just
  // outside the skin or the hair over it, sloping 1 cm down to the top of the ear, then the earpiece bent down behind it)
  const hy = cy + b * 0.42, zEar = Math.min(F.zE - 0.085, ((F.earL?.z ?? F.zE - 0.1) + (F.earR?.z ?? F.zE - 0.1)) / 2 + 0.012);
  // (round 3: down to the ear's top, not a fixed 11 mm: a temple ended high over the ear, its earpiece in the hair)
  const earY = [F.earTopL, F.earTopR].filter((y) => y != null), drop = earY.length ? Math.min(0.03, Math.max(0.006, hy - (earY.reduce((a, b) => a + b, 0) / earY.length + 0.003))) : 0.011;
  // (s2q2, the owner 30 Nov 19:50 and the critics: round 3's temples rode the hair's outer layer, so where Jake's side hair
  // puffs out over his ears they splayed out with it and their ends stood off the head like hooks, outside the head of
  // hair seen from the front. A temple runs straight back from its hinge, parallel to the skull: it never goes further
  // out than the hinge (a slight taper in, as real temples converge), only out to clear the skin where the head is wider,
  // and lies at most HAIR_CAP over the skin under a head of hair (on the hair's inner layer, its strands over it), then
  // its earpiece is tucked in behind the ear against the head)
  const HAIR_CAP = 0.0045;
  const tempX = [], paths = [];
  for (const s of [-1, 1]) {
    const path = [], N = 12;
    const hinge = outer + 0.0008;
    let lastX = hinge;
    // (the endpiece: from the rim's outer edge straight back a few mm to the hinge)
    path.push([s * (outer - 0.001), hy, zL], [s * hinge, hy, zL - 0.006]);
    for (let i = 1; i <= N; i++) {
      const t = i / N, z = zL - 0.006 + (zEar - (zL - 0.006)) * t, y = hy - drop * t * t;
      // (what is at the side there: the skin, and any hair over it, in a band round the temple's line)
      const skinX = F.widest(F.S, y - 0.006, y + 0.006, z - 0.005, z + 0.005);
      const hairX = F.H.length ? pctX(F.H, y - 0.008, y + 0.008, z - 0.008, z + 0.008, 0.5) : 0;
      // (straight back: the hinge's line, tapering 3 mm in by the ear; out only as far as the skin asks (2.4 mm over it),
      // or onto the hair's inner layer where hair lies on the skin there, never more than HAIR_CAP off the skin)
      const straight = hinge - 0.003 * t;
      const onHair = hairX > skinX ? Math.min(hairX, skinX + HAIR_CAP) : 0;
      let x = Math.max(skinX + 0.0024, Math.min(straight, Math.max(onHair, skinX + 0.0024)));
      // (no kinks, and never back out once in: a temple only follows the head in)
      x = Math.min(x, lastX + 0.002); x = Math.max(x, lastX - 0.004); lastX = x;
      path.push([s * x, y, z]);
    }
    // (the earpiece: down behind the ear and in against the head, its tip on the skin behind the ear)
    const e = path[path.length - 1];
    const sk = (y, z) => F.widest(F.S, y - 0.005, y + 0.005, z - 0.006, z + 0.006);
    const y1 = e[1] - 0.012, z1 = e[2] - 0.011, y2 = e[1] - 0.026, z2 = e[2] - 0.017;
    const x1 = Math.min(Math.abs(e[0]) - 0.001, Math.max(sk(y1, z1) + 0.002, Math.abs(e[0]) - 0.006)), x2 = Math.min(x1 - 0.001, Math.max(sk(y2, z2) + 0.0015, x1 - 0.008));
    path.push([s * x1, y1, z1], [s * x2, y2, z2]);
    tempX.push(+(Math.max(...path.map((p) => Math.abs(p[0]))) * 1000).toFixed(1)); paths.push(path);
    const [h0, h1] = St.tH;
    { const tg = sweep(path, St.tW, (t) => (t < 0.12 ? h0 : h0 + (h1 - h0) * Math.min(1, (t - 0.12) / 0.5)), { k: St.k, up: V(0, 1, 0) });
      // (the temple's pull toward the lens (see PULL): full from the hinge to the ear's front, none on the earpiece behind it)
      const TP = tg.attributes.position, pull = new Float32Array(TP.count), zA = zL - 0.006, zB = zEar;
      for (let i = 0; i < TP.count; i++) { const f = (zA - TP.getZ(i)) / Math.max(1e-4, zA - zB); pull[i] = f < 0.7 ? 1 : f < 1 ? 1 - (f - 0.7) / 0.3 : 0; }
      tg.setAttribute('pull', new THREE.BufferAttribute(pull, 1)); parts.push(tg); }
    // (the hinge's block at the endpiece, a little proud of the rim)
    if (style !== 'metal') { const hb = new THREE.CapsuleGeometry(0.0022, 0.004, 3, 8); hb.rotateX(Math.PI / 2); hb.translate(s * (outer + 0.0002), hy, zL - 0.003); parts.push(hb.toNonIndexed()); }
  }
  // (lenses' normals, uv dropped so the merge matches; a frame is one mesh)
  const strip = (a, keep = false) => a.map((x) => { for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && !(keep && k === 'pull')) x.deleteAttribute(k);
    if (keep && !x.attributes.pull) x.setAttribute('pull', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count).fill(RIM_PULL), 1)); return x; });
  // (the hair round the frame: tucked under the temples and lifted off the top rims, opt.tuck !== false)
  let tucked = null; if (opt.tuck !== false) try { tucked = tuckHair(F, paths, { top: cy + b + St.rimW, outer, zL }); } catch (err) { console.warn('[eyewear] tuck', err); }
  const frameG = mergeGeometries(strip(parts, true), false), lensG = mergeGeometries(strip(lens), false);
  if (!frameG) return null;
  const color = COLOUR.test(opt.color || '') ? opt.color : '#141414';
  // (satin, not glossy: a black acetate frame's edges had caught a white rim under the key; a metal one keeps its shine)
  const frame = new THREE.Mesh(frameG, St.coat
    ? new (THREE.MeshPhysicalNodeMaterial || THREE.MeshPhysicalMaterial)({ color, roughness: St.rough, metalness: St.metal, clearcoat: St.coat, clearcoatRoughness: 0.35, specularIntensity: 0.6 })
    : new (THREE.MeshStandardNodeMaterial || THREE.MeshStandardMaterial)({ color, roughness: St.rough, metalness: St.metal }));
  pullToLens(frame.material);
  frame.name = 'glasses'; frame.castShadow = false; frame.receiveShadow = false; frame.frustumCulled = false;
  const glass = lensG ? new THREE.Mesh(lensG, new THREE.MeshStandardMaterial({ color: '#C9D3DA', roughness: 0.08, metalness: 0, envMapIntensity: 0.2, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.FrontSide, toneMapped: true })) : null;
  if (glass) { glass.name = 'glasses-lens'; glass.frustumCulled = false; glass.renderOrder = 2; }
  // (the face's frame in the bind space, carried into the head bone's own space)
  const G = new THREE.Group(); G.name = 'eyewear'; G.add(frame); if (glass) G.add(glass);
  G.userData.fit = { tucked, temples: tempX, drop: +(drop * 1000).toFixed(1), style, lens: +(lw * 1000).toFixed(1), ipd: +(ipd * 1000).toFixed(1), off: +((zL - F.zE) * 1000).toFixed(1), faceW: +(faceW * 2000).toFixed(1), width: +(outer * 2000).toFixed(1) };
  G.matrixAutoUpdate = false; G.matrix.copy(F.toHead);
  F.sk.bones[F.hi].add(G); G.updateMatrixWorld(true);
  return G;
}

// (s2q2) the hair round a pair of glasses, in the face's frame (faceFit), on the body's own hair geometry (its bind points,
// shared by every copy of the body: the edit is idempotent, a point already where it belongs is not moved):
//   - over the temples: a strand crossing a temple's line between the hinge and the ear (fully within 8 mm of it, eased off
//     by 24 mm above and 16 mm below: a card's points are 1-3 cm apart) is brought in to at most TUCK_OUT outside the
//     temple, as glasses hold side hair down, so the frame's PULL shows the temple through it from the side (the owner:
//     the side arms seen from the side) and the side hair keeps its fullness above and below;
//   - off the rims: a fringe's strands in front of the forehead hanging to the top rims (from 22 mm above them down) are
//     drawn up into a band 3-9 mm over the rims, so the fringe clears the frame.
const TUCK_OUT = 0.009;
function tuckHair(F, paths, { top, outer, zL }) {
  const HAIRS = /^(hair|hairShell|hairCards|hair-locks)$/;
  const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), toFace = new THREE.Matrix4(), fromFace = new THREE.Matrix4().copy(F.inv).invert(), p = V();
  // (each temple as a polyline in the face's frame, looked up by depth: its x and y at a z)
  const at = (path, z) => { for (let i = 1; i < path.length; i++) { const a = path[i - 1], c = path[i]; if ((z <= a[2] && z >= c[2]) || (z >= a[2] && z <= c[2])) { const t = (z - a[2]) / ((c[2] - a[2]) || 1e-6); return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; } } return null; };
  const z0 = Math.min(...paths.map((q) => q[1][2])), z1 = Math.max(...paths.map((q) => q[q.length - 3][2]));
  let under = 0, lifted = 0, done = 0;
  F.root.traverse((o) => {
    if (!o.isSkinnedMesh || !HAIRS.test(o.material?.name || '') || o.geometry.userData.hwTucked) return;
    const P = o.geometry.attributes.position; M.copy(o.bindMatrix); Mi.copy(o.bindMatrixInverse);
    toFace.copy(F.inv).multiply(M);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(toFace);
      let { x, y, z } = p, moved = false;
      // under the temples
      if (z <= Math.max(z0, z1) && z >= Math.min(z0, z1)) {
        const s = x > 0 ? 1 : 0, q = at(paths[s], z);
        if (q && Math.abs(x) > Math.abs(q[0]) - 0.0015) {
          const dy = y - q[1], reach = dy > 0 ? 0.024 : 0.016, ady = Math.abs(dy), w = ady < 0.008 ? 1 : ady < reach ? (1 - (ady - 0.008) / (reach - 0.008)) ** 1.5 : 0;
          const inner = Math.abs(q[0]) + TUCK_OUT;
          if (w > 0 && Math.abs(x) > inner && Math.abs(x) < Math.abs(q[0]) + 0.045) { x = Math.sign(x) * (Math.abs(x) + (inner - Math.abs(x)) * w); moved = true; under++; }
        }
      }
      // off the rims
      if (z > zL - 0.03 && Math.abs(x) < outer + 0.004 && y < top + 0.003 && y > top - 0.022) { y = top + 0.003 + (y - (top - 0.022)) * (0.006 / 0.025); moved = true; lifted++; }
      if (moved) { p.set(x, y, z).applyMatrix4(fromFace).applyMatrix4(Mi); P.setXYZ(i, p.x, p.y, p.z); done++; }
    }
    if (done) { P.needsUpdate = true; o.geometry.computeBoundingSphere?.(); }
    o.geometry.userData.hwTucked = true;
  });
  return { under, lifted };
}

// (s2q2) the frame drawn PULL m nearer the lens than it is, along the line to the camera (so where it is on the screen does
// not change, only its depth): a temple lying on the skull under a head of hair is seen through the hair's outer strands
// over it, from the side (the owner: the side arms seen from the side), and never rides out on the hair as round 3's did
// (the hooks). Its earpiece has none (the ear in front of it from the side stays in front), the rims a little (RIM_PULL: a
// fringe's last strands over the top rims drawn under them). Seen from behind, the skull is far more than PULL in front of
// a temple. A node material only (the engine's renderer); elsewhere, as it is
const PULL = 0.022, RIM_PULL = 0.3;
function pullToLens(m) {
  const { Fn, vec4, float, max, length, attribute, positionLocal, modelWorldMatrix, modelWorldMatrixInverse, cameraPosition } = TSL;
  if (!m || !m.isNodeMaterial || !Fn || !modelWorldMatrixInverse || !cameraPosition) return false;
  m.positionNode = Fn(() => {
    const wp = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz, d = wp.sub(cameraPosition), L = max(length(d), float(0.08));
    const k = float(1).sub(attribute('pull', 'float').mul(PULL).div(L)).max(0.2);
    return modelWorldMatrixInverse.mul(vec4(cameraPosition.add(d.mul(k)), 1)).xyz;
  })();
  return true;
}
