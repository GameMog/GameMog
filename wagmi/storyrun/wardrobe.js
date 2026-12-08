// Mog City story runner (Hotel Week, the characters crew, 30 Nov): what a forged person wears over their body and carries
// in a hand, made at run time on the body's own skeleton.
//   - a knit balaclava and black work gloves (the robbery's two masked men, Mission 02): shells over the body's own skin,
//     its triangles carried by the head and the neck (the hands for the gloves), pushed out along their normals a few mm
//     and skinned to the same bones, so the mask moves with the head, the jaw and the lids (the face's morphs, face.js,
//     carried over to it) and the gloves with every finger. The skin under them is the body's own, normal colour: the eye
//     and mouth openings show it. The forge's painted mask (HotelWeek/cast/tools/mask.js: the head's own skin tinted
//     near-black, which read as black face paint with eyes floating in it) is put back to skin when the body is built
//     (unmask). The knit is a rib stitch drawn here (colour, a normal from its relief, a fabric sheen), mid-grey-black,
//     so under a room's light it reads as wool, not a void; the hem hugs the neck under the collar.
//   - the things in a hand: a pistol (gripped: the fingers closed round it), a folded dish towel, the market's black
//     security recorder, a paper grocery bag, a fan of lottery tickets, a phone, a pencil (in the hair).
//   wear(fig, 'balaclava' | 'gloves' | 'earbuds', on)  a shell or a thing worn, shown or hidden (built the first time)
//   unmask(inner)                              the forge's mask primitive given the body's skin back (cast.js, at build)
//   thing(kind) -> Object3D | null            a carried thing, its own origin where the hand holds it
//   grip(B, side, k)                           the fingers of a hand closed round a grip (after the clip; 0..1)
//   handFrame(B, side) -> { at, fwd, up, side } the hand's palm in the world: at its middle, fwd along the fingers,
//                                               up the back of the hand, side toward the thumb
//   onHead(fig, obj, [side, up, fwd], [rx, ry, rz])  a thing worn on the head (the face's own frame, eyes level)
import * as THREE from 'three/webgpu';
import { attribute, smoothstep, mix, texture, vec3, float, max, dot, pow, normalView, positionViewDirection, materialEmissive, diffuseColor, Fn, uv, cross, sign, abs, normalize, positionView, normalViewGeometry, normalMap, sin, normalWorld, positionLocal, normalLocal, uniform, faceDirection } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { faceFit, eyePoints, metresPer, bindPoints, sweep } from './eyewear.js';
import { dvr } from './dvr.js';
import { armTo } from '../mission/m3-set.js';
import { rigged } from './polish.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HEAD = /^(head|neck0[123])$/;
const HAND = /^(wrist|metacarpal\d|finger\d-\d)_[LR]$/;
// (a work glove's gauntlet: up the forearm's lower half, so its cuff stays under the sleeve as the arm reaches)
const GLOVE_BONES = /^(wrist|metacarpal\d|finger\d-\d|lowerarm02)_[LR]$/;

/* ------------------------------------------------------------------ the mask that was paint -- */
export function unmask(inner) {
  let skin = null; inner.traverse((o) => { if (!skin && o.isSkinnedMesh && o.material?.name === 'skin') skin = o; });
  if (!skin) return 0;
  let n = 0; inner.traverse((o) => { if (o.isSkinnedMesh && o.material?.name === 'mask') { o.material = skin.material; n++; } });
  return n;
}

/* ----------------------------------------------------------------------------- the knit -- */
// a rib knit's stitches (columns of V-shaped loops): colour, and its relief turned into a normal map. One tile is 8
// stitches across and 10 rows (KNIT.w x KNIT.h metres on the head)
const KNIT = { w: 0.034, h: 0.036, cols: 8, rows: 10 };
let knitTex = null, knitTexWhite = null;
function knitMaps(white = false) {
  if (!white && knitTex) return knitTex;
  if (white && knitTexWhite) return knitTexWhite;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const hgt = new Float32Array(S * S);
  const cw = S / KNIT.cols, rh = S / KNIT.rows;
  // (each stitch two slanted loops meeting at the bottom: the height a soft ridge along each loop's middle line)
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const ci = Math.floor(px / cw), u = (px - ci * cw) / cw - 0.5, ri = Math.floor(py / rh), v = (py - ri * rh) / rh;
    const side = u < 0 ? -1 : 1, au = Math.abs(u);
    // (the loop's middle line: from the stitch's top out at the column's quarter to its bottom in the middle)
    const line = 0.04 + (1 - v) * 0.2, d = Math.abs(au - line) / 0.17;
    let h = Math.max(0, 1 - d * d) * (0.75 + 0.25 * Math.sin(v * Math.PI));
    // (the gap between columns and between rows a little deeper)
    h *= 1 - 0.5 * sstep(0.44, 0.5, au); h *= 0.6 + 0.4 * sstep(0, 0.12, v) * sstep(1, 0.88, v);
    // (yarn's own fibre: a fine twist along the loop)
    h += 0.08 * Math.sin((px * 0.9 + py * side * 1.3) * 1.7) * h;
    hgt[py * S + px] = h; void side;
  }
  const img = x.createImageData(S, S), nimg = x.createImageData(S, S);
  const at = (px, py) => hgt[((py + S) % S) * S + ((px + S) % S)];
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const h = at(px, py), i = (py * S + px) * 4;
    // (the yarn: charcoal in the grooves to a soft dark grey on the loops' crowns: mid-tones under a room's light)
    const k = 0.42 + 0.58 * h;
    // (C3, Jay's crew: 'balaclava-knit-white', a cream-white chunky rib: warm grey in the grooves to cream on the loops)
    const r = white ? Math.round(204 + k * 38) : Math.round(16 + k * 42), g = white ? Math.round(200 + k * 38) : Math.round(16 + k * 42), b = white ? Math.round(190 + k * 37) : Math.round(18 + k * 46);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    const dx = (at(px + 1, py) - at(px - 1, py)) * 1.6, dy = (at(px, py + 1) - at(px, py - 1)) * 1.6, n = Math.hypot(dx, dy, 1);
    nimg.data[i] = Math.round((-dx / n * 0.5 + 0.5) * 255); nimg.data[i + 1] = Math.round((dy / n * 0.5 + 0.5) * 255); nimg.data[i + 2] = Math.round((1 / n * 0.5 + 0.5) * 255); nimg.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const c2 = document.createElement('canvas'); c2.width = c2.height = S; c2.getContext('2d').putImageData(nimg, 0, 0);
  const map = new THREE.CanvasTexture(c), nrm = new THREE.CanvasTexture(c2);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, nrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.userData.keep = true; }
  if (white) return (knitTexWhite = { map, nrm });
  return (knitTex = { map, nrm });
}

/* ------------------------------------------------------------------- a shell over the skin -- */
// the body's skin primitives (they share one buffer of points: faceMorphs), and each point's weight on the bones a test
// picks
function skinOf(inner) { const out = []; inner.traverse((o) => { if (o.isSkinnedMesh && o.material?.name === 'skin' && o.geometry.index) out.push(o); }); return out; }
// (the skin's primitives in groups that share one list of vertices: a forged body's full-size file has them share it,
// its phone copy has each primitive on its own (Kessler's phone head is a primitive of its own: the mask built from the
// first one's weights found no head, and on the phone he stood unmasked, the integrator 30 Nov))
function skinGroups(skins) {
  const out = [];
  for (const m of skins) { if (!m.geometry.attributes.position.count) continue; const g = out.find((x) => x[0].geometry.attributes.position.count === m.geometry.attributes.position.count); g ? g.push(m) : out.push([m]); }
  return out;
}
// (one shell or several (one for each group that has any of it), bound as one thing to show or hide)
function bindAll(parts, mat, name) {
  if (parts.length === 1) return bindAs(parts[0].src, parts[0].g, mat, name);
  const G = new THREE.Group(); G.name = name; parts[0].src.parent.add(G);
  for (const { src, g } of parts) { const m = bindAs(src, g, mat, name); G.add(m); }
  G.userData.keep = false;
  return G;
}
function weightOn(mesh, test) {
  const g = mesh.geometry, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight, n = J.count, on = mesh.skeleton.bones.map((b) => test(b.name)), w = new Float32Array(n);
  for (let v = 0; v < n; v++) { let s = 0; for (let k = 0; k < 4; k++) { const j = J.getComponent(v, k), x = Wt.getComponent(v, k); if (on[j]) s += x; } w[v] = s; }
  return w;
}
// a shell: the triangles of the skin whose points all have `min` of their weight on the picked bones, unshared (each
// triangle its own three points, so the knit's wrap seam can be mended per triangle), each point pushed out along its
// normal by off(v) m; the face's morphs over the same points carried, its influences the skin's own list
function shellOf(skins, test, { min, off, extra }) {
  const s0 = skins[0], g0 = s0.geometry, P = g0.attributes.position, N = g0.attributes.normal, J = g0.attributes.skinIndex, Wt = g0.attributes.skinWeight, UV = g0.attributes.uv;
  const w = weightOn(s0, test), tri = [];
  for (const m of skins) { const I = m.geometry.index.array; for (let t = 0; t < I.length; t += 3) if (Math.min(w[I[t]], w[I[t + 1]], w[I[t + 2]]) >= min) tri.push(I[t], I[t + 1], I[t + 2]); }
  if (!tri.length) return null;
  const n = tri.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), uv = new Float32Array(n * 2);
  const ex = extra ? Object.fromEntries(Object.keys(extra.attrs).map((k) => [k, new Float32Array(n * extra.attrs[k])])) : {};
  const p = V(), q = V();
  for (let i = 0; i < n; i++) {
    const v = tri[i];
    p.fromBufferAttribute(P, v); q.fromBufferAttribute(N, v).normalize();
    const o = off(v, p, q, w[v]); pos[i * 3] = p.x + q.x * o; pos[i * 3 + 1] = p.y + q.y * o; pos[i * 3 + 2] = p.z + q.z * o;
    nor[i * 3] = q.x; nor[i * 3 + 1] = q.y; nor[i * 3 + 2] = q.z;
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = J.getComponent(v, k); sw[i * 4 + k] = Wt.getComponent(v, k); }
    if (UV) { uv[i * 2] = UV.getX(v); uv[i * 2 + 1] = UV.getY(v); }
    if (extra) extra.fill(i, v, p, q, ex);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const [k, a] of Object.entries(ex)) g.setAttribute(k, new THREE.BufferAttribute(a, extra.attrs[k]));
  // (the face's morphs, face.js: the same offsets for these points, so the mask opens with the jaw and the lids blink in it)
  const mp = g0.morphAttributes?.position;
  if (mp && mp.length) {
    g.morphAttributes.position = mp.map((a) => { const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = tri[i]; out[i * 3] = a.getX(v); out[i * 3 + 1] = a.getY(v); out[i * 3 + 2] = a.getZ(v); } const b = new THREE.BufferAttribute(out, 3); b.name = a.name; return b; });
    g.morphTargetsRelative = g0.morphTargetsRelative;
  }
  g.computeBoundingSphere();
  return { g, tri };
}
function bindAs(src, geo, mat, name) {
  const m = new THREE.SkinnedMesh(geo, mat); m.name = name;
  m.position.copy(src.position); m.quaternion.copy(src.quaternion); m.scale.copy(src.scale);
  src.parent.add(m); m.bind(src.skeleton, src.bindMatrix);
  m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
  if (geo.morphAttributes.position) { m.morphTargetInfluences = src.morphTargetInfluences || []; m.morphTargetDictionary = src.morphTargetDictionary || {}; }
  m.userData.keep = false;
  return m;
}

// the face in the body's bind space: the eyes' middles and the mouth's parting (face.js faceMorphs found them; else from
// the eyes' points)
function faceIn(skins, inner) {
  const f = skins[0].geometry.userData.face;
  let eyes = f?.eyes?.map((e) => ({ c: e.c.clone(), r: e.r }));
  if (!eyes || eyes.length < 2) {
    // (every eye mesh: a MakeHuman head (Rocky's w2 body, Goonstown Act II) has each eye a mesh of its own, mh-eyeLeft and
    // mh-eyeRight; the first alone had both eyes on one side, no face found, and her white mask never built)
    const ems = []; inner.traverse((o) => { if (o.isSkinnedMesh && /^eyes/.test(o.material?.name || '') && o.geometry?.index) ems.push(o); });
    if (!ems.length) return null;
    const L = [], R = [];
    for (const em of ems) { const P = em.geometry.attributes.position; for (const v of new Set(em.geometry.index.array)) { const p = V().fromBufferAttribute(P, v); (p.x >= 0 ? L : R).push(p); } }
    const avg = (a) => a.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / a.length);
    if (!L.length || !R.length) return null;
    eyes = [{ c: avg(L), r: 0.012 }, { c: avg(R), r: 0.012 }];
  }
  const ey = (eyes[0].c.y + eyes[1].c.y) / 2, front = Math.max(eyes[0].c.z, eyes[1].c.z) + eyes[0].r;
  const part = f?.found?.parting?.[0], lipZ = f?.found?.lipZ;
  let mouth = V(0, ey - (part ? part[1] / 1000 : 0.0629), front + (lipZ != null ? lipZ / 1000 : 0.025));
  // (a MakeHuman head (Rocky's and Stitch's mh-head, Goonstown Act II) has no parting found: its mouth from its own teeth,
  // the upper teeth's lower front edge, the lips a little in front of them; the mask's mouth hole on the lips, not under them)
  if (!part) { let T = null; inner.traverse((o) => { if (!T && o.isSkinnedMesh && /^teeth/.test(o.material?.name || '') && o.geometry?.attributes?.position) T = o; });
    if (T) { const P = T.geometry.attributes.position; let zx = -Infinity; for (let v = 0; v < P.count; v++) zx = Math.max(zx, P.getZ(v)); let sy = 0, n = 0; for (let v = 0; v < P.count; v++) if (P.getZ(v) > zx - 0.006 && Math.abs(P.getX(v)) < 0.012) { sy += P.getY(v); n++; }
      if (n && ey - sy / n > 0.035 && ey - sy / n < 0.09) mouth = V(0, sy / n, zx + 0.012); } }
  return { eyes, ey, front, mouth, mid: V((eyes[0].c.x + eyes[1].c.x) / 2, ey, front - 0.095), mh: !part };
}

/* ------------------------------------------------------------------------- the balaclava -- */
// (a three-hole knit mask: two eye openings and the mouth's, each an ellipse on the face; the knit hugs the skin at the
// openings and at the hem, stands a few mm off it elsewhere)
const MASK = { mhShade: 0.0065, mhDark: 0.74, mhFill: 8, min: 0.25, off: 0.0042, crown: 0.0018, edge: 0.0009, eye: [0.0205, 0.0128], mouth: [0.024, 0.0125], hemW: [0.25, 0.55] };
// (Goonstown, the Goon Squad: a balaclava with a hand-painted WHITE GRIN, a different one per man (the story bible): 'grin'
// a cartoon grin with drawn teeth (Duke), 'flat' a flat line (the Count), 'tread' a grin of tyre-tread marks (the Wheel),
// 'sweat' a sweat-smeared grin with drips (the Sweat). The mouth is knit over and the grin painted across it, glowing a
// little (a UV paint) so it catches the light in the dark. Worn as 'balaclava-<style>')
const GRIN_STYLES = ['grin', 'flat', 'tread', 'sweat'];
// (C1, the lead: the grin is the Goon Squad's brand, as on the key art: drawn 1.65x, cheek to cheek, a little up the face, the
// stroke widened with it; bright white with a faint glow at night)
const GRIN = { k: 1.65, up: 0.004 };
function grinPaint(style, mx, my) {
  if (Math.abs(mx) > 0.052) return 0;
  const arc = (x) => -0.003 + 8.5 * x * x, band = (d, w) => 1 - sstep(w, w * 1.8, d);
  if (style === 'flat') return Math.abs(mx) < 0.044 ? band(Math.abs(my + 0.002), 0.0022) : 0;
  const a = arc(mx), on = band(Math.abs(my - a), style === 'sweat' ? 0.0042 : 0.0026);
  if (style === 'tread') { const dash = Math.sin(mx * 520) > 0 ? 1 : 0; return Math.max(on * dash, band(Math.abs(my - a + 0.006), 0.0018) * (1 - dash)); }
  if (style === 'grin') {
    const lo = a - 0.016 + 3 * mx * mx, low = band(Math.abs(my - lo), 0.0022) * (Math.abs(mx) < 0.04 ? 1 : 0);
    const between = my < a && my > lo ? 1 : 0, teeth = between * band(Math.abs(((mx + 0.006) % 0.012 + 0.012) % 0.012 - 0.006), 0.0011);
    return Math.max(on, low, teeth);
  }
  if (style === 'sweat') { let d = 0; for (const x0 of [-0.028, -0.006, 0.019, 0.035]) if (Math.abs(mx - x0) < 0.0028 && my < arc(x0) && my > arc(x0) - 0.012 - Math.abs(x0) * 0.4) d = 1 - Math.abs(mx - x0) / 0.0028; return Math.max(on, d * 0.9); }
  return on;
}
// (C3, the owner: Jay's crew wear a plain cream-white chunky rib-knit three-hole balaclava (two eyes, one mouth), its neck
// a gaiter that flares onto the collar; generic, no brand. Worn as 'balaclava-knit-white': the plain mask's openings, the
// white yarn, a chunkier rib (fewer stitches round the head) and the hem flared out instead of hugging the neck)
const WHITE_KNIT = { NU: 10, flare: 0.009, hemMin: 0.55 };
function balaclava(fig, style = null) {
  const white = style === 'knit-white'; if (white) style = null;
  // (C3.3, the robbery goon: 'balaclava-black', the plain knit dyed black (no grey sheen), its mouth's shade deep: no lit
  // skin reads orange in the opening)
  const black = style === 'black'; if (black) style = null;
  const inner = fig.root, skins = skinOf(inner); if (!skins.length) return null;
  const F = faceIn(skins, inner); if (!F) return null;
  // (each point's ellipse distance to the nearest opening: under 1 cut away; front points only)
  const hole = (p) => {
    let h = 9;
    for (const e of F.eyes) if (p.z > e.c.z - 0.018) { const ew = style ? 0.84 : 1, dx = (p.x - e.c.x) / (MASK.eye[0] * ew), dy = (p.y - e.c.y - 0.0015) / (MASK.eye[1] * ew); h = Math.min(h, Math.hypot(dx, dy)); }
    // (the black goon's mouth a narrow slit, as the owner's reference: the lips just seen in its shadow, no round 'O')
    if (!style && p.z > F.mouth.z - 0.035) { const dx = p.x / (black ? 0.021 : MASK.mouth[0]), dy = (p.y - F.mouth.y + 0.001) / (black ? 0.0058 : MASK.mouth[1]); h = Math.min(h, Math.hypot(dx, dy)); }
    return h;
  };
  const cx = F.mid.x, cz = F.mid.z, NU = white ? WHITE_KNIT.NU : 16;
  const parts = [];
  for (const grp of skinGroups(skins)) {
  const S = shellOf(grp, (n) => HEAD.test(n), {
    min: MASK.min,
    off: (v, p, q, w) => {
      const h = hole(p), hem = white ? WHITE_KNIT.hemMin + (1 - WHITE_KNIT.hemMin) * sstep(MASK.hemW[0], MASK.hemW[1], w) : sstep(MASK.hemW[0], MASK.hemW[1], w);
      // (fuller over the crown and the back of the head, where the knit stands off the hair)
      const crown = MASK.crown * sstep(F.ey + 0.02, F.ey + 0.08, p.y) + MASK.crown * 0.6 * sstep(F.front - 0.08, F.front - 0.16, p.z);
      const flare = white ? WHITE_KNIT.flare * (1 - sstep(MASK.hemW[0], MASK.hemW[1] + 0.15, w)) : 0;
      return MASK.edge + (MASK.off + crown - MASK.edge) * sstep(1.0, 1.7, h) * hem + flare;
    },
    extra: { attrs: { hole: 1, hem: 1, paint: 1 }, fill: (i, v, p, q, ex) => { ex.hole[i] = hole(p); ex.hem[i] = 0; ex.paint[i] = style && p.z > F.mouth.z - 0.065 && p.y > F.mouth.y - 0.042 && p.y < F.mouth.y + 0.04 ? grinPaint(style, (p.x - cx) / GRIN.k, (p.y - F.mouth.y - GRIN.up) / GRIN.k) : 0; } },
  });
  if (!S) continue;
  const g = S.g, P = g.attributes.position, U = g.attributes.uv, n = P.count;
  // (Goonstown Act II: a MakeHuman head's face (Rocky's, Stitch's) is sculpted, its nose and lips sharp under a mask that hugs
  // them: a white mannequin. The mask is stretched over it as the approved one is over Whiteout's: its hollows filled (each
  // point moved out toward its neighbours' middle, never in), away from the openings' rims)
  if (F.mh) smoothOut(S, F, hole);
  // (the knit's own wrap round the head: u by the angle round the face's vertical axis, v by height; each triangle's
  // u kept on one side of the seam at the back)
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); U.setXY(i, (Math.atan2(x - cx, z - cz) / (2 * Math.PI) + 0.5) * NU, y / KNIT.h); }
  for (let t = 0; t < n; t += 3) { const u = [U.getX(t), U.getX(t + 1), U.getX(t + 2)], hi = Math.max(...u), lo = Math.min(...u); if (hi - lo > NU / 2) for (let k = 0; k < 3; k++) if (u[k] < NU / 2) U.setX(t + k, u[k] + NU); }
  U.needsUpdate = true;
  parts.push({ src: grp[0], g });
  }
  if (!parts.length) return null;
  const { map, nrm } = knitMaps(white);
  // (the owner's approved white mask is SMOOTH: the white's rib a faint relief, not a chunky knit)
  const mat = new THREE.MeshPhysicalNodeMaterial({ map, normalMap: nrm, normalScale: white ? new THREE.Vector2(0.3, 0.3) : new THREE.Vector2(0.9, 0.9), roughness: 0.93, metalness: 0, sheen: black ? 0.35 : 1, sheenColor: new THREE.Color(white ? '#FFF8EC' : black ? '#1C1C20' : '#5A5A62'), sheenRoughness: 0.55, side: THREE.DoubleSide });
  // (C3.4, the owner: the goons' faces lit in the robbery and every shooting beat (the plays read the masked kerb men 0):
  // besides the white kicker on its edges, a soft white key on the knit where it faces the lens, its own stitch kept (the
  // map), so the mask reads as black wool under a light and not a hole; a white, never a colour)
  if (black) { mat.color.set('#2A2A2E'); const nvK = max(float(0), dot(normalView, positionViewDirection)); mat.emissiveNode = coolRim(1.3).add(texture(map).rgb.mul(0.22).mul(pow(nvK, 1.5))); }
  // (C5.4, the owner's notes 10/30, the women's 'chalk-white faces, ghostly, over-lit': the approved smooth white mask kept as it
  // is (smooth, white, three holes), but no longer brighter than anything in the room: its full sheen (1.0, a white glow at
  // every glancing angle) was what read as a ghost's skin. Now a soft ivory wool: the sheen a quarter, a warm ivory a step
  // under paper-white, so it sits in the scene's light like fabric. ?mask=c53 brings back the old finish)
  if (white && !/[?&]mask=c53\b/.test(globalThis.location?.search || '')) { mat.sheen = 0.18; mat.sheenColor.set('#E4D8C6'); mat.color.set('#C9C0B2'); }
  mat.name = 'balaclava';
  if (style) { const pt = attribute('paint'); mat.colorNode = mix(texture(map).rgb, vec3(0.97, 0.97, 0.96), pt); mat.emissiveNode = vec3(0.85, 0.9, 1.0).mul(pt).mul(1.15); }
  // (the openings cut, their edge a soft ellipse at the face's own resolution)
  mat.opacityNode = smoothstep(0.985, 1.015, attribute('hole'));
  mat.alphaTest = 0.5;
  const knit = bindAll(parts, mat, 'balaclava');
  // (round 2, 07: the skin in the openings read flat bright orange, lighter than anything near it: no light reaches the
  // skin a knit stands over. The same shell drawn again over the openings only, a transparent shade over the skin:
  // darkest at the knit's rim, lighter toward the middle of each opening, so the eyes and the mouth sit in the mask's own
  // shadow)
  const shade = new THREE.MeshBasicNodeMaterial({ color: '#0A0706', transparent: true, depthWrite: false, side: THREE.FrontSide });
  shade.name = 'balaclava-shade';
  { const h = attribute('hole'); shade.opacityNode = smoothstep(0.98, 1.0, h).oneMinus().mul(smoothstep(0.15, 0.95, h).mul(black ? 0.12 : 0.35).add(style ? 0.62 : black ? 0.84 : F.mh ? MASK.mhDark : 0.45)); }
  // (C1, the lead: a Goon's eyes in the openings had read orange-red, lit skin round them: the opening tighter and its
  // shade deeper, so the eyes sit dark in the knit and only the eye's own small highlight catches)
  // (Goonstown Act II: a MakeHuman head's eyeballs and lips stand proud of its skin, past a shade laid a millimetre over it,
  // and read lit through the holes (a white mannequin's face): there the shade stands off further over the openings, so
  // they sit dark in the mask as Whiteout's do)
  const shadeG = (g) => { if (!F.mh) return g; const c = g.clone(), P = c.attributes.position, N = c.attributes.normal, Hh = c.attributes.hole;
    for (let i = 0; i < P.count; i++) { const k = (1 - sstep(1.0, 1.5, Hh.getX(i))) * MASK.mhShade; P.setXYZ(i, P.getX(i) + N.getX(i) * k, P.getY(i) + N.getY(i) * k, P.getZ(i) + N.getZ(i) * k); }
    return c; };
  const sh = bindAll(parts.map((x) => ({ src: x.src, g: shadeG(x.g) })), shade, 'balaclava-shade');
  if (!sh) return knit;
  sh.traverse((o) => { o.renderOrder = 3; o.castShadow = false; o.receiveShadow = false; });
  if (knit.isGroup) { knit.add(sh); return knit; }
  const G = new THREE.Group(); G.name = 'balaclava'; knit.parent.add(G); G.add(knit); G.add(sh); G.userData.keep = false;
  return G;
}

// (the hollows of a face filled under the mask: the shell's points welded by the skin point each came from, each moved out
// along its normal toward its neighbours' middle, MASK.mhFill rounds, the face's front only and never at an opening)
function smoothOut(S, F, hole) {
  const g = S.g, P = g.attributes.position, N = g.attributes.normal, tri = S.tri, n = P.count;
  const id = new Map(); const pos = [], nor = [], w = [];
  for (let i = 0; i < n; i++) { const v = tri[i]; if (!id.has(v)) { const k = id.size; id.set(v, k); const p = V().fromBufferAttribute(P, i); pos.push(p); nor.push(V().fromBufferAttribute(N, i));
    w.push(p.z > F.front - 0.07 && p.y > F.mouth.y - 0.05 && p.y < F.ey + 0.05 ? sstep(1.6, 2.4, hole(p)) : 0); } }
  const nb = pos.map(() => new Set());
  for (let t = 0; t < n; t += 3) { const a = id.get(tri[t]), b = id.get(tri[t + 1]), c = id.get(tri[t + 2]); nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const m = V(), d = V();
  for (let it = 0; it < MASK.mhFill; it++) {
    const out = pos.map((p) => p.clone());
    for (let k = 0; k < pos.length; k++) { if (!(w[k] > 0) || !nb[k].size) continue; m.set(0, 0, 0); for (const j of nb[k]) m.add(pos[j]); m.multiplyScalar(1 / nb[k].size);
      const dn = d.subVectors(m, pos[k]).dot(nor[k]); if (dn > 0) out[k].addScaledVector(nor[k], dn * 0.6 * w[k]); }
    for (let k = 0; k < pos.length; k++) pos[k].copy(out[k]);
  }
  for (let i = 0; i < n; i++) { const p = pos[id.get(tri[i])]; P.setXYZ(i, p.x, p.y, p.z); }
  P.needsUpdate = true;
}
/* ----------------------------------------------------- the women's face paint (Goonstown) -- */
// (the owner's model reference, 4 Dec: the Female Goon Squad's faces PAINTED, not masked: matte white over her own features,
// ears and neck too (the paint's edge under the beanie and the collar), her real eyes in dark smoky sunken sockets, the lips
// near black. No grin, no glow. The skin's own material, per point: `fp` = [paint (the head's and the neck's weight), socket,
// lips]; her eyes, lashes and teeth as they are; the brows painted out. Worn as 'face-paint'. (Round 5, the lead: the
// sockets had read as a raccoon's band across the face: now dark only at the lids, smoked out to about an eye's width
// round it, as the reference's)
// (C5.4, the owner's notes 10/30, 'chalk-white, ghostly faces': the approved smooth white mask kept, but a warm ivory a step
// under paper (0.83 -> 0.74) and its eye holes' shade a little softer (socketK 0.9 -> 0.75), so it reads as a mask under the
// room's light and not a ghost's skin. ?mask=c53 as before)
const MASK_C53 = /[?&]mask=c53\b/.test(globalThis.location?.search || '');
// (C5.5, the owner's note 32, 8 Dec: the Goon Squad women's faces "still chalk-white and ghostly ... warm, living skin and
// natural lips". The paint's white over her own features was the cause (not the light, not an unlit material): their own
// skin now shows under a light, natural make-up: no white, the sockets only a soft smoky shade, the lips their own with a
// muted rose. (Their brows stay hidden as under the paint: shown, the brows' material failed to build its pipeline on WebGPU.) 'face-paint' is still worn (the story's unmasking takes it off as before). ?paint=c54 as before)
const PAINT_NAT = !/[?&]paint=c54\b/.test(globalThis.location?.search || '');
export const PAINT = { white: MASK_C53 ? [0.83, 0.82, 0.8] : [0.74, 0.715, 0.67], rough: 0.78, socket: [0.021, 0.015], socketIn: 0.42, socketOut: 1.5, socketK: MASK_C53 ? 0.9 : 0.75, lips: [0.025, 0.0088], lipsIn: 0.75, lipsOut: 1.15, dark: [0.03, 0.022, 0.024], lipsCol: [0.045, 0.02, 0.022], neck: [0.12, 0.5] };
function facePaint(fig) {
  const inner = fig.root, skins = skinOf(inner); if (!skins.length) return null;
  const F = faceIn(skins, inner); if (!F) return null;
  const swaps = [], mats = new Map();
  for (const m of skins) {
    const g = m.geometry, P = g.attributes.position;
    if (!g.attributes.fp) {
      const w = weightOn(m, (n) => HEAD.test(n)), a = new Float32Array(P.count * 3), p = V();
      for (let v = 0; v < P.count; v++) {
        p.fromBufferAttribute(P, v);
        let so = 0; for (const e of F.eyes) if (p.z > e.c.z - 0.035) { const d = Math.hypot((p.x - e.c.x) / PAINT.socket[0], (p.y - e.c.y + 0.002) / PAINT.socket[1] * (p.y < e.c.y ? 0.85 : 1)); so = Math.max(so, 1 - sstep(PAINT.socketIn, PAINT.socketOut, d)); }
        let li = 0; if (p.z > F.mouth.z - 0.035) { const d = Math.hypot(p.x / PAINT.lips[0], (p.y - F.mouth.y) / PAINT.lips[1]); li = 1 - sstep(PAINT.lipsIn, PAINT.lipsOut, d); }
        a[v * 3] = sstep(PAINT.neck[0], PAINT.neck[1], w[v]); a[v * 3 + 1] = so; a[v * 3 + 2] = li;
      }
      g.setAttribute('fp', new THREE.BufferAttribute(a, 3));
    }
    const m0 = m.material; if (!m0 || Array.isArray(m0)) continue;
    let pm = mats.get(m0);
    if (!pm) {
      pm = m0.isNodeMaterial ? m0.clone() : Object.assign(new THREE.MeshStandardNodeMaterial(), { map: m0.map || null, color: m0.color?.clone?.() || new THREE.Color('#ffffff'), roughness: m0.roughness ?? 0.6 });
      const fp = attribute('fp', 'vec3'), base = m0.colorNode || (m0.map ? texture(m0.map).rgb.mul(vec3(m0.color.r, m0.color.g, m0.color.b)) : vec3(m0.color?.r ?? 1, m0.color?.g ?? 1, m0.color?.b ?? 1));
      const paint = fp.x, sock = fp.y.mul(PAINT.socketK).mul(paint), lip = fp.z.mul(paint);
      // (menace, the owner's reference: the paint lit hard from above, as a single overhead key would, its downward faces
      // (under the brows, the nose, the lips, the jaw) falling into shadow on the paint itself)
      const top = smoothstep(-0.55, 0.65, normalWorld.y).mul(0.55).add(0.45);
      if (PAINT_NAT) { const b = vec3(base.rgb ?? base);
        pm.colorNode = mix(mix(b, b.mul(vec3(0.55, 0.47, 0.46)), sock.mul(0.35)), b.mul(vec3(0.92, 0.64, 0.64)), lip.mul(0.55));
        pm.roughnessNode = mix(m0.roughnessNode || float(m0.roughness ?? 0.6), float(0.45), lip.mul(0.6)); }
      else {
      const c1 = mix(vec3(base.rgb ?? base), vec3(...PAINT.white).mul(top), paint);
      pm.colorNode = mix(mix(c1, vec3(...PAINT.dark), sock), vec3(...PAINT.lipsCol), lip);
      pm.roughnessNode = mix(mix(m0.roughnessNode || float(m0.roughness ?? 0.6), float(PAINT.rough), paint), float(0.5), lip); }
      if ('emissiveNode' in pm) pm.emissiveNode = null; if (pm.emissive) pm.emissive.set('#000000');
      if ('sheen' in pm) pm.sheen = 0;
      pm.name = 'skin'; pm.userData = { ...(m0.userData || {}), painted: true, rig: false }; rigged(pm);
      mats.set(m0, pm);
    }
    swaps.push([m, m0, pm]);
  }
  if (!swaps.length) return null;
  const o = new THREE.Object3D(); o.name = 'face-paint';
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; for (const [m, was, pm] of swaps) m.material = v ? pm : was;
    fig.root.traverse((q) => { if (q.isMesh && /^(brows|beard|eyeOcclusion)$/.test(q.material?.name || '')) { if (q.userData.paintVis == null) q.userData.paintVis = q.visible; q.visible = v ? false : q.userData.paintVis; } }); }, configurable: true });
  return o;
}
/* --------------------------------------------------------------------------- the gloves -- */
const GLOVE = { min: 0.3, off: 0.0019, cuff: [0.3, 0.75] };
function gloves(fig) {
  const inner = fig.root, skins = skinOf(inner); if (!skins.length) return null;
  const parts = [];
  for (const grp of skinGroups(skins)) {
  const S = shellOf(grp, (n) => GLOVE_BONES.test(n), {
    min: GLOVE.min,
    off: (v, p, q, w) => GLOVE.off * (0.55 + 0.45 * sstep(GLOVE.cuff[0], GLOVE.cuff[1], w)),
    extra: { attrs: { color: 3 }, fill: (i, v, p, q, ex, w) => { void w; ex.color[i * 3] = ex.color[i * 3 + 1] = ex.color[i * 3 + 2] = 1; } },
  });
  if (!S) continue;
  // (the cuff a ribbed band a shade lighter: by the hand's weight, low at the wrist)
  const w = weightOn(grp[0], (n) => GLOVE_BONES.test(n)), C = S.g.attributes.color;
  for (let i = 0; i < S.tri.length; i++) { const k = 1 - sstep(GLOVE.cuff[0] + 0.05, GLOVE.cuff[1], w[S.tri[i]]); const c = 1 + 0.55 * k; C.setXYZ(i, c, c, c * 1.04); }
  parts.push({ src: grp[0], g: S.g });
  }
  if (!parts.length) return null;
  const mat = new THREE.MeshPhysicalNodeMaterial({ color: '#17181B', vertexColors: true, roughness: 0.58, metalness: 0, sheen: 0.6, sheenColor: new THREE.Color('#3E3F46'), sheenRoughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.6 });
  mat.name = 'gloves';
  if (fig.root.userData.whiteGloves) whiteGlove(mat);
  return bindAll(parts, mat, 'gloves');
}

/* ------------------------------------------------------------------------ the earbuds -- */
// small white wireless earbuds in both ears (Hotel Week round 2, the owner: Jake wears white earbuds while he helps
// Victor, on the line to 911). Each one a glossy bud seated in the bowl of the ear with its short stem down toward the
// lobe, fitted to the body's own ears in its bind pose (eyewear.js faceFit: the ear's outermost points behind the eyes,
// the bowl a little in and forward of the rim's middle) and carried by the head bone. One draw for both.
function earbuds(fig, big = 1) {
  const F = faceFit(fig.root); if (!F) return null;
  const parts = [];
  for (const [s, e] of [[1, F.earL], [-1, F.earR]]) {
    if (!e) continue;
    // (the ear's own points: near the rim's outermost point, by height and depth; their middle is the bowl's)
    const pts = F.S.filter((p) => Math.sign(p.x) === s && Math.abs(p.x) > Math.abs(e.x) - 0.02 && p.y > e.y - 0.045 && p.y < e.y + 0.02 && Math.abs(p.z - e.z) < 0.03);
    if (pts.length < 6) continue;
    const c = pts.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / pts.length);
    // (the bowl: in from the rim to the ear's middle depth, a little forward toward the tragus and below the middle)
    const at = V(s * (Math.abs(c.x) + 0.002), c.y - 0.004, c.z + 0.006);
    const bud = new THREE.SphereGeometry(0.0085 * big, 16, 12); bud.scale(0.95, 1, 0.85); bud.translate(at.x, at.y, at.z); parts.push(bud);
    // (the stem: down and a little forward, out of the ear's notch)
    const stem = new THREE.CapsuleGeometry(0.0027 * big, 0.016 * big, 4, 10); stem.rotateX(-0.22); stem.translate(at.x + s * 0.0015, at.y - 0.014, at.z + 0.006); parts.push(stem);
  }
  if (!parts.length) return null;
  const g = mergeGeometries(parts.map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (k !== 'position' && k !== 'normal') y.deleteAttribute(k); return y; }), false);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#F3F2EE', roughness: 0.28, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.18 }));
  m.name = 'earbuds'; m.castShadow = false; m.frustumCulled = false;
  m.matrixAutoUpdate = false; m.matrix.copy(F.toHead);
  F.sk.bones[F.hi].add(m); m.updateMatrixWorld(true);
  return m;
}

/* ------------------------------------------------------- the robbery goon's look (C3.3) -- */
// (the owner's reference for the robbery's men (REFERENCE-115, with his corrections, 3 Dec): ALL BLACK head to boots, the
// plain black knit balaclava with its mouth opening, round dark goggles over the eye holes (welding / steampunk: metal
// rims; an original prop, no maker's mark), a compact SMG two-handed at the chest on a sling across it. No watch, no belt
// hardware, no grey or olive. Worn as 'all-black', 'goggles', 'gun-sling' (the strap; the gun in the hands is the set's
// prop 'smg') or 'slung-smg' (the strap with the gun hanging on it, the hands free: a street scene's fight))
const GOON_BLACK = /^(clothes|puffer|puffer-shell|puffer-hem|puffer-collar|cap|tee|cargos|jacket|hoodie|trousers|top|work-boots|work-boots-soles|work-boots-collar|work-boots-lining|work-boots-laces|work-boots-eyelets|boots|shoes|belt.*|gloves)$/;
// (C3.3, the lead: a masked man at night read as a pure black silhouette: a cool rim of his own on the black kit (the title's
// goon rim), strongest at the glancing edges, so the head, the shoulders and the goggles' line read in the dark)
// (the lead: an all-round fresnel outlined him like a hologram. A kicker from one side and behind (as a streetlamp or the
// moon behind him would): only the edges turned to the frame's right and up catch it; the front to the lens and the near
// side stay dark)
function coolRim(k = 0.5) { const nv = max(float(0), dot(normalView, positionViewDirection)), side = smoothstep(0.25, 0.85, normalView.x.mul(0.85).add(normalView.y.mul(0.35)));
  // (C5.4, the owner's note 28, the women's 'disjointed arm' / torn white panels: a double-sided garment's INSIDE (a jacket's
  // lining seen past its open front or its cuff, a skirt's back) took the kicker too, its normals turned to the lens, and
  // glowed white edge-on beside the black leather. The kicker is the outside's only now; ?rim=c53 as before)
  const outside = /[?&]rim=c53\b/.test(globalThis.location?.search || '') ? float(1) : faceDirection.max(0);
  return materialEmissive.add(vec3(0.78, 0.82, 0.9).mul(pow(float(1).sub(nv), 3.0)).mul(side).mul(k).mul(outside)); } // (C3.4, the owner: a clean white kicker, the masked faces and goggles read)
function allBlack(fig) {
  // (the materials are looked up each time it is put on: a forged body's cloth is finished (polish.js) after it is first
  // built, a node material with its own colour node, which a material's colour alone no longer reaches)
  const mats = new Map();
  const find = () => fig.root.traverse((o) => { if (!o.isMesh || o.name === 'all-black') return; for (const m of [].concat(o.material)) if (m && GOON_BLACK.test(m.name || '') && m.color && !mats.has(m)) mats.set(m, { c: m.color.clone(), r: m.roughness, s: m.sheenColor?.clone?.(), n: m.colorNode || null, on: false }); });
  find(); if (!mats.size) return null;
  const o = new THREE.Object3D(); o.name = 'all-black';
  const black = (m) => { const base = /boots|shoes/.test(m.name) ? vec3(0.006, 0.006, 0.0065) : vec3(0.016, 0.016, 0.018);
    // (C3.4, the owner: "Duke's chest ... grey": a flat dye read as painted skin. The cloth's own weave kept in it: its texture's
    // light and dark (the knit, the seams) carried into the black, so it reads as fabric, not as a smooth grey body)
    if (!m.map) return base; const lum = dot(texture(m.map).rgb, vec3(0.299, 0.587, 0.114)); return base.mul(lum.mul(1.5).add(0.35)); }; // (C3.4, the lead: the kit a dark charcoal (sRGB ~34), not near-black, so a key and a rim catch its folds)
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; if (v) find(); for (const [m, was] of mats) {
    if (v && !was.on) { was.c = m.color.clone(); was.r = m.roughness; was.n = m.colorNode || null; was.s = m.sheenColor?.clone?.();
      m.color.set(/boots|shoes/.test(m.name) ? '#0B0B0C' : '#0E0E10'); if (m.isNodeMaterial) m.colorNode = black(m); was.e = m.emissiveNode || null; m.emissiveNode = coolRim(0.6);
      m.roughness = Math.max(was.r ?? 0.8, /boots|shoes/.test(m.name) ? 0.55 : 0.85); if (m.sheenColor) m.sheenColor.set('#1A1A1E'); was.on = true; }
    else if (!v && was.on) { m.color.copy(was.c); m.colorNode = was.n; m.emissiveNode = was.e || null; if (was.r != null) m.roughness = was.r; if (was.s && m.sheenColor) m.sheenColor.copy(was.s); was.on = false; }
    m.needsUpdate = true; } }, configurable: true });
  return o;
}
function goggles(fig) {
  const F = faceFit(fig.root); if (!F) return null;
  const g = new THREE.Group(); g.name = 'goggles';
  const metal = new THREE.MeshStandardMaterial({ color: '#4A4743', metalness: 0.85, roughness: 0.32 }), black = new THREE.MeshStandardMaterial({ color: '#0C0C0D', roughness: 0.7 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#07080A', metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  const zE = F.zE, R = 0.0215, out = 0.0175;
  for (const p of [F.pL, F.pR]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.002, out, 24, 1, true), black); cup.rotation.x = Math.PI / 2; cup.position.set(p.x, p.y, zE + out / 2 - 0.002); g.add(cup);
    const back = new THREE.Mesh(new THREE.TorusGeometry(R + 0.0015, 0.0024, 6, 24), black); back.position.set(p.x, p.y, zE - 0.002); g.add(back);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.0005, 0.0032, 8, 28), metal); rim.position.set(p.x, p.y, zE + out - 0.002); g.add(rim);
    const RS = R * 2.4, th = Math.asin(R / RS), capG = new THREE.SphereGeometry(RS, 28, 8, 0, Math.PI * 2, 0, th); capG.rotateX(Math.PI / 2); capG.translate(0, 0, -RS * Math.cos(th)); const ln = new THREE.Mesh(capG, lens); ln.position.set(p.x, p.y, zE + out - 0.0035); g.add(ln); /* (C3.4: a shallow dome, not a flat disc: the gloss catches the key and the rim from most angles, a glint where the eyes are) */
    // (the rim's screws, four round it)
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2, sc = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 6, 4), metal); sc.position.set(p.x + Math.cos(a) * (R + 0.0005), p.y + Math.sin(a) * (R + 0.0005), zE + out - 0.0005); g.add(sc); }
  }
  // (the bridge: a short bent bar between the cups, over the nose)
  const bx = Math.abs(F.pL.x - F.pR.x) / 2 - R, by = (F.pL.y + F.pR.y) / 2;
  g.add(new THREE.Mesh(sweep([[-bx - 0.002, by + 0.004, zE + 0.006], [0, by + 0.009, zE + 0.012], [bx + 0.002, by + 0.004, zE + 0.006]], 0.005, 0.003, { k: 0.4 }), metal));
  // (the strap round the head at the eyes' height, over the knit: from each cup's side back round the skull)
  const w = Math.max(F.widest(F.S, -0.02, 0.03, zE - 0.12, zE - 0.03), 0.07) + 0.008, zc = zE - 0.095, az = 0.11;
  const pts = []; for (let i = 0; i <= 28; i++) { const t = 0.62 + (i / 28) * (2 * Math.PI - 1.24); pts.push([Math.sin(t) * w, by + 0.004 + 0.01 * Math.cos(t), zc + az * Math.cos(t)]); }
  const strap = sweep(pts, 0.004, 0.022, { k: 0.3, up: V(0, 1, 0) });
  g.add(new THREE.Mesh(strap, black));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  g.matrixAutoUpdate = false; g.matrix.copy(F.toHead);
  F.sk.bones[F.hi].add(g); g.updateMatrixWorld(true);
  return g;
}
// (the sling: a black webbing strap from the back of the left shoulder over it and diagonally down the front of the chest to
// the right hip, round the back again; built on the torso's own surface in the bind pose and carried by the chest's bone)
function torsoFrame(fig) {
  let sk = null, bm = null; fig.root.traverse((o) => { if (!sk && o.isSkinnedMesh && o.skeleton && /^(clothes|tee|puffer|top|shirt|jacket|hoodie)/.test(o.material?.name || '')) { sk = o.skeleton; bm = o; } });
  if (!sk) return null;
  const bi = (n) => sk.bones.findIndex((b) => b.name === n), bp = (i) => V().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert());
  const iS = bi('spine04') >= 0 ? bi('spine04') : bi('spine03'), iL = bi('shoulder01_L'), iR = bi('shoulder01_R'), iH = bi('root') >= 0 ? bi('root') : bi('pelvis_R');
  if (iS < 0 || iL < 0 || iR < 0 || iH < 0) return null;
  const pts = bindPoints(fig.root, /^(clothes|tee|puffer|puffer-shell|top|shirt|jacket|hoodie)/);
  if (pts.length < 50) return null;
  const L = bp(iL), Rr = bp(iR), H = bp(iH), head = bi('head') >= 0 ? bp(bi('head')) : null, eyes = bindPoints(fig.root, /^eyes/);
  const fz = eyes.length && head ? Math.sign(eyes.reduce((a, p) => a + p.z, 0) / eyes.length - head.z) || 1 : 1;
  const surf = (x, y, front) => { let z = front ? -Infinity : Infinity; for (const p of pts) if (Math.abs(p.x - x) < 0.035 && Math.abs(p.y - y) < 0.035) z = front ? Math.max(z, p.z * fz) : Math.min(z, p.z * fz); return Number.isFinite(z) ? z * fz : null; };
  return { sk, iS, L, R: Rr, H, fz, surf };
}
function gunSling(fig, slung = false) {
  const T = torsoFrame(fig); if (!T) return null;
  const { L, R, H, fz, surf } = T, side = Math.sign(L.x - R.x) || 1, yS = L.y + 0.02, yH = H.y + 0.06;
  const xs = (t, a, b) => a + (b - a) * t, front = [], backP = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10, x = xs(t, L.x - side * 0.03, R.x + side * 0.02), y = xs(t, yS - 0.03, yH); const z = surf(x, y, true); if (z != null) front.push([x, y, z + fz * 0.012]); }
  for (let i = 10; i >= 0; i--) { const t = i / 10, x = xs(t, L.x - side * 0.02, R.x + side * 0.04), y = xs(t, yS - 0.02, yH); const z = surf(x, y, false); if (z != null) backP.push([x, y, z - fz * 0.012]); }
  if (front.length < 6 || backP.length < 6) return null;
  const top = [L.x - side * 0.01, yS + 0.075, (front[0][2] + backP[backP.length - 1][2]) / 2], low = [R.x + side * 0.1, yH - 0.01, (front[front.length - 1][2] + backP[0][2]) / 2];
  const loop = [top, ...front, low, ...backP];
  const blk = new THREE.MeshStandardMaterial({ color: '#0D0D0E', roughness: 0.8 }); blk.name = 'gun-sling';
  const g = new THREE.Group(); g.name = slung ? 'slung-smg' : 'gun-sling';
  g.add(new THREE.Mesh(sweep(loop, 0.034, 0.004, { closed: true, k: 0.25, up: V(0, 0, fz) }), blk));
  if (slung) {
    // (the gun hanging on it at the chest, the muzzle down and across toward the left hip, the grip to the right hand)
    const gun = thing('smg'), i = Math.round(front.length * 0.62), at = V(...front[Math.min(front.length - 1, i)]);
    at.z += fz * 0.045;
    gun.position.copy(at); gun.rotation.set(fz > 0 ? 1.15 : -1.15, 0, side * 0.55); g.add(gun);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  g.matrixAutoUpdate = false; g.matrix.copy(T.sk.boneInverses[T.iS]);
  T.sk.bones[T.iS].add(g); g.updateMatrixWorld(true);
  return g;
}

// (C3.3, the lead: a torn edge where Jay's jacket meets his neck (the Ocampo shard class). A scanned head on a forged
// body is a mesh of its own whose cut at the neck is a ragged open edge; where no garment rises over it, it shows. 'neck-band':
// the head's open edge found (its unshared edges, the highest ring of them), and, only where the garments stop short of it, a
// close matte band round the neck from under the cut to just over it, in the top garment's dark, carried by the neck's bone)
const NECK_FIT = { over: 0.004, on: () => { try { return new URLSearchParams(globalThis.location?.search || '').get('neckfit') !== '0'; } catch { return true; } } };
// (the neck's half-width and half-depth about the line from neck01 up 'up', facing f, from its skin in the band's height)
function neckSize(fig, a, up, f, h) {
  const x = V().crossVectors(up, f).normalize(), z = V().crossVectors(x, up).normalize(), lx = [], lz = [], w = V(), d = V();
  fig.root.traverse((o) => { if (!o.isSkinnedMesh || !o.visible || ![].concat(o.material).some((m) => m && /^skin$/.test(m.name || ''))) return;
    const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 20000));
    for (let i = 0; i < P.count; i += st) { o.getVertexPosition(i, w); w.applyMatrix4(o.matrixWorld); d.subVectors(w, a); const y = d.dot(up); if (y < 0.005 || y > Math.min(0.07, h * 0.6)) continue; const px = d.dot(x), pz = d.dot(z); if (Math.hypot(px, pz) > 0.11) continue; lx.push(Math.abs(px)); lz.push(Math.abs(pz)); } });
  if (lx.length < 40) return null; const q = (v) => { v.sort((p, s2) => p - s2); return v[Math.floor(v.length * 0.95)]; };
  return { rx: q(lx), rz: q(lz), n: lx.length };
}
export function neckBand(fig, { color = '#121214', short = false } = {}) {
  // (a black knit neck gaiter round the neck from the jacket's collar up over the head's cut: measured on the body as it
  // stands (the neck's bones, the head's), in metres whatever the mesh's units, and carried by the neck)
  const B = fig.bones, n1 = B?.neck01, hd = B?.head; if (!n1 || !hd) return null;
  fig.root.updateMatrixWorld(true);
  const a = n1.getWorldPosition(V()), b = hd.getWorldPosition(V()), len = a.distanceTo(b); if (!(len > 0.03 && len < 0.3)) return null;
  const up = V().subVectors(b, a).normalize(), f = bodyFwd(fig);
  // (short: a shirt's collar band, white, low on the neck: a suit's open collar over a forged shirt front's ragged edge)
  let r = short ? 0.066 : 0.068, zs = short ? 0.92 : 0.9; const h = short ? 0.055 : len * 0.72 + 0.03;
  // (C5.3, the owner: "Jay's turtleneck collar ring floats off his neck": a 6.8 cm ring round a neck of 5.2 x 4.6 stood
  // 1.5 cm clear of it all round. The neck measured as it stands (its skin's points in the band's height, their reach to
  // the side and to the front from the neck's line) and the collar sized to sit on it, NECK_FIT over the skin)
  if (!short && NECK_FIT.on()) { const m = neckSize(fig, a, up, f, h); if (m) { r = Math.max(0.045, Math.min(0.075, m.rx + NECK_FIT.over)); zs = Math.max(0.75, Math.min(1.1, (m.rz + NECK_FIT.over) / r)); } }
  const g = new THREE.Group(); g.name = 'neck-band';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: short ? 0.7 : 0.88, side: THREE.DoubleSide, ...(short ? {} : { map: knitMaps(false).map }) }); mat.name = 'neck-band';
  if (short) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r * 1.08, h, 28, 2, true), mat); tube.scale.set(1, 1, 0.92); tube.position.set(0, h / 2 - 0.035, 0.008); g.add(tube);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, 0.006, 6, 28), mat); lip.rotation.x = Math.PI / 2; lip.scale.set(1, 0.92, 1); lip.position.set(0, h - 0.035, 0.008); g.add(lip);
  } else {
    // (C4.4, the owner: "this guy's collar could use work": the band read as a black brace round his neck. Now the puffer's
    // own stand-up collar: flared at its foot onto the jacket's shoulders, padded (two quilted ridges and a rolled lip),
    // its sheen the puffer's (not knit), a little lower; it still rises over the head's cut)
    // (one smooth piece, in the puffer shell's colour and sheen when he wears one, curving out at its foot)
    let shell = null; fig.root.traverse((o) => { if (!shell && o.isMesh) for (const m of [].concat(o.material)) if (m && /^puffer-shell$/.test(m.name || '') && m.color) shell = m; });
    if (shell) mat.color.copy(shell.color); mat.roughness = shell ? shell.roughness : 0.58; mat.metalness = 0; mat.map = null; mat.needsUpdate = true;
    const hh = h * 0.82, y0 = -0.035, prof = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(r * (0.97 + 0.42 * Math.pow(1 - t, 2.2)), y0 + hh * t)); }
    const tube = new THREE.Mesh(new THREE.LatheGeometry(prof, 36), mat); tube.scale.set(1, 1, zs); tube.position.set(0, 0, 0.006); g.add(tube);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.006, 8, 36), mat); lip.rotation.x = Math.PI / 2; lip.scale.set(1, zs, 1); lip.position.set(0, y0 + hh, 0.006); g.add(lip);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  const x = V().crossVectors(up, f).normalize(), z = V().crossVectors(x, up).normalize();
  g.matrix.makeBasis(x, up, z); g.quaternion.setFromRotationMatrix(g.matrix); g.position.copy(a);
  return onBone(fig, 'neck01', g);
}

// (C3.4, the owner: Jay's face too dark, Duke must read in every scene: 'face-lift', a clean key of the face's own colour
// on the skin (strongest where the face turns to the lens, none on the edges turned away), so a face reads in the low-key
// grade without a coloured light or a cast; taken off with the wear)
function faceLift(fig, k = 0.32, re = /^skin$/, tag = 'face-lift', { base = 0, neutral = 0 } = {}) {
  const mats = new Set(); fig.root.traverse((o) => { if (o.isMesh && o.visible !== false) for (const m of [].concat(o.material)) if (m && re.test(m.name || '')) mats.add(m); });
  if (!mats.size) return null;
  const was = new Map(), o = new THREE.Object3D(); o.name = tag;
  const nv = max(float(0), dot(normalView, positionViewDirection)), dc = neutral > 0 ? mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), neutral) : diffuseColor.rgb,
    lift = dc.mul(float(0.35).add(nv.mul(0.65))).mul(k).add(base > 0 ? vec3(base, base, base * 1.02) : vec3(0));
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; for (const m of mats) {
    if (v && !was.has(m)) { was.set(m, m.emissiveNode || null); m.emissiveNode = (m.emissiveNode || materialEmissive).add(lift); m.needsUpdate = true; }
    else if (!v && was.has(m)) { m.emissiveNode = was.get(m); was.delete(m); m.needsUpdate = true; } } }, configurable: true });
  return o;
}

// (C3.4, the lead: Mandi lit as a hero in every beat. 'hero-glam': a white rim on her coat's edges turned from the lens (it
// stands off the background: the coat the brightest thing in the frame), a warm-white rim and a sheen on her hair (it read
// flat), and her sunglasses' lenses a gradient (the sky's light from above, a glint at their edges) instead of flat black
// discs. White light only; the meshes as they are; taken off with the wear)
// (the fur's silhouette: where the coat turns from the lens (|n.v| small) it thins out in fibres, its own fur map's strands
// read at a finer scale deciding which pixels stay (alpha-tested, never blended: no sorting), so its outline is a soft
// fibrous edge and not the cut edge of a sheet; full and solid where it faces the lens. The mesh is never cut or moved)
// (C5.4 release, the coordinator's hold on ba-29-jenna-34-v2: the C5.4 coat (shells, smoothed panels, the white tint, the
// finer edge) read as larger, cream, flat paper panels in the bar shot, worse than C5.3: the release keeps C5.3's coat; the
// C5.4 work stays behind ?coat=c54 for a later round)
const COAT54 = /[?&]coat=c54\b/.test(globalThis.location?.search || '');
export const FUR_EDGE = COAT54 ? { band: 0.14, fibre: 0.3, cut: 0.4, scale: 18 } : { band: 0.6, fibre: 0.9, cut: 0.4, scale: 6 }; // (round 5: the cut only right at the silhouette: wider, it opened speckle holes across the coat) // (C5.4: finer and gentler: the coarse cut read as torn paper)
function furWhite(fig) {
  const lift = faceLift(fig, 0.32, /^(coat|hairShell)$/, 'fur-white', { neutral: 1, base: 0.04 }); if (!lift) return null;
  const mats = new Set(); fig.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && /^coat$/.test(m.name || '') && m.map) mats.add(m); });
  const was = new Map(), o = new THREE.Object3D(); o.name = 'fur-white'; o.add(lift);
  const shells = COAT54 ? furShells(fig) : null;
  // (C5.4 round 2: the coat's shards (the scan's own panels, each lit flat on its own facet) eased: the coat's normals welded and
  // smoothed as the cloth's are (smoothNormals), so the panels shade as one soft pile; nothing moves. ?coatsmooth=0)
  const coatSm = !COAT54 || /[?&]coatsmooth=0\b/.test(globalThis.location?.search || '') ? [] : (() => { const out = []; fig.root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.furShell && [].concat(o.material).some((m) => m && /^coat$/.test(m.name || ''))) out.push(o); }); return out; })();
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; lift.visible = !!v; if (shells) shells.set(!!v); for (const c of coatSm) { const g = c.geometry; if (v) { if (!g.userData.coatN0) { g.userData.coatN0 = g.attributes.normal; g.userData.coatN1 = smoothNormals(g); } if (g.userData.coatN1) g.setAttribute('normal', g.userData.coatN1); } else if (g.userData.coatN0) g.setAttribute('normal', g.userData.coatN0); } for (const m of mats) {
    if (v && !was.has(m)) { was.set(m, [m.opacityNode || null, m.alphaTest, m.color ? m.color.clone() : null]); if (m.color && COAT54) m.color.multiply(new THREE.Color(0.93, 0.965, 1.0)); /* (round 5: white under the warm practicals, not cream) */
      const nv = abs(dot(normalView, positionViewDirection)), f = texture(m.map, uv().mul(FUR_EDGE.scale)).r, fib = f.sub(0.5).mul(FUR_EDGE.fibre);
      m.opacityNode = smoothstep(0, FUR_EDGE.band, nv).add(fib).clamp(0, 1); m.alphaTest = FUR_EDGE.cut; m.needsUpdate = true; }
    else if (!v && was.has(m)) { const [op, at, col] = was.get(m); m.opacityNode = op; m.alphaTest = at; if (col) m.color.copy(col); was.delete(m); m.needsUpdate = true; } } }, configurable: true });
  return o;
}
// (C5.4, the owner's notes 29/30: "so much work can be done on Jenna ... coat edges (fluffy, not flat panels)". The coat was
// one surface with an alpha-feathered outline, so close up it read as panels of white card. Now the fur has depth: FUR_SHELLS
// layers of the coat's own surface, each a few millimetres further out along its normal (12 mm at the tips), drawn only
// where a strand reaches that high (a strand map: one random height per strand, ~3 mm apart on the body, its own scale
// from the mesh's uvs), the deeper layers a touch darker (the fur's own shade), so the coat reads as a pile of fibres that
// breaks the light and the silhouette everywhere, not just at its edge. The coat mesh itself is never cut, moved or
// thinned; the shells share its geometry and skeleton (one draw each), and fold away while she sits (seatcoat.js's state:
// none drawn) so nothing stands through a car's roof. A phone gets 3, a desktop 6. ?furshell=0 leaves the coat as it was)
export const FUR_SHELLS = { n: 7, phone: 3, len: 0.016, strand: 0.0035, dark: 0.97 };
let _strands = null;
function strandMap() {
  if (_strands) return _strands;
  const N = 256, d = new Uint8Array(N * N * 4); let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < N * N; i++) { const v = Math.round((0.15 + 0.85 * Math.pow(rnd(), 0.7)) * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  _strands = new THREE.DataTexture(d, N, N); _strands.wrapS = _strands.wrapT = THREE.RepeatWrapping; _strands.magFilter = THREE.LinearFilter; _strands.minFilter = THREE.LinearMipmapLinearFilter; _strands.generateMipmaps = true; _strands.needsUpdate = true; _strands.userData.keep = true;
  return _strands;
}
function furShells(fig) {
  if (/[?&]furshell=0\b/.test(globalThis.location?.search || '')) return null;
  const coats = []; fig.root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.furShell && [].concat(o.material).some((m) => m && /^coat$/.test(m.name || ''))) coats.push(o); });
  if (!coats.length) return null;
  const tier = globalThis.window?.NYC?.quality?.tier || 'high', N = tier === 'phone' || tier === 'low' ? FUR_SHELLS.phone : FUR_SHELLS.n;
  const made = [];
  function build() {
    for (const c of coats) {
      const m0 = [].concat(c.material).find((m) => m && /^coat$/.test(m.name || '')); if (!m0) continue;
      const g = c.geometry; if (!g.attributes.uv || !g.attributes.normal) continue;
      if (!g.attributes.srep) g.setAttribute('srep', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(mPerUv(g) / (FUR_SHELLS.strand * 256)), 1));
      const sitting = uniform(0).onObjectUpdate(({ object }) => { const c0 = object.userData.coatOf; return !c0 || c0.visible === false || c0.userData?.seatCoat?.on ? 1 : 0; });
      for (let i = 1; i <= N; i++) {
        const t = i / N, m = new THREE.MeshStandardNodeMaterial({ map: m0.map || null, color: m0.color ? m0.color.clone() : new THREE.Color(1, 1, 1), roughness: Math.max(0.85, m0.roughness ?? 0.9), metalness: 0, side: THREE.FrontSide, vertexColors: !!m0.vertexColors });
        m.name = 'coat-fur'; m.alphaTest = 0.5;
        const st = texture(strandMap(), uv().mul(attribute('srep', 'float'))).r;
        // (a strand that reaches this layer: drawn; none at all while she sits)
        const th = 0.15 + Math.pow(t, 1.1) * 0.8; m.opacityNode = (i === 1 ? float(1) : smoothstep(th - 0.1, th + 0.1, st)).mul(float(1).sub(sitting)); // (round 5: the first layer solid: no backdrop through the pile)
        m.positionNode = positionLocal.add(normalLocal.mul(FUR_SHELLS.len * t));
        m.colorNode = diffuseColor.rgb; // (the base: its own map and colour)
        m.emissiveNode = null;
        m.colorNode = null; m.color.multiplyScalar(FUR_SHELLS.dark + (1 - FUR_SHELLS.dark) * t); m.color.multiply(new THREE.Color(0.93, 0.965, 1.0)); // (round 5: white, not cream, under the warm practicals)
        try { rigged(m); } catch {}
        const s = new THREE.SkinnedMesh(g, m); s.name = 'coat-fur-' + i; s.bind(c.skeleton, c.bindMatrix); s.frustumCulled = false; s.castShadow = false; s.receiveShadow = true;
        s.userData.furShell = true; s.userData.coatOf = c; s.renderOrder = (c.renderOrder || 0) + i;
        c.parent.add(s); made.push(s);
      }
    }
  }
  // (the coat's fringe fins (C5.2's hairShell cards on its open edges: the 'jagged paper shards' of the owner's close-ups)
  // stay (measured: the shards are the coat's own scan geometry, not the fins); ?furfins=0 hides them for a look)
  const coatParents = new Set(coats.map((c) => c.parent)), fins = [];
  if (/[?&]furfins=0\b/.test(globalThis.location?.search || '')) fig.root.traverse((o) => { if (o.isMesh && coatParents.has(o.parent) && [].concat(o.material).some((m) => m && /^hairShell$/.test(m.name || ''))) fins.push(o); });
  return { meshes: made, set(v) { if (v && !made.length) build(); for (const f of fins) { if (f.userData.finVis == null) f.userData.finVis = f.visible; f.visible = v ? false : f.userData.finVis; } for (const s of made) { s.visible = !!v; const e = null; /* (C5.4 round 3: no lift on the shells: their stacked lift at the silhouette bloomed into a halo) */ if (v && s.material.emissiveNode !== e) { s.material.emissiveNode = e; s.material.needsUpdate = true; } } } };
}
function heroGlam(fig, coatRim = 0.55) {
  const nv = max(float(0), dot(normalView, positionViewDirection)), rim = pow(float(1).sub(nv), 3.0);
  const add = new Map([[/^coat$/, vec3(0.95, 0.95, 0.97).mul(rim).mul(coatRim)],
    [/^(hair|hairScan)$/, diffuseColor.rgb.mul(0.5).add(vec3(0.05, 0.045, 0.04)).mul(rim).mul(0.45).add(diffuseColor.rgb.mul(nv.mul(0.1)))],
    [/^sunglasses$/, vec3(0.05, 0.055, 0.065).mul(smoothstep(-0.3, 0.9, normalView.y)).add(vec3(0.35, 0.35, 0.37).mul(pow(float(1).sub(nv), 4.0)))]]);
  const mats = []; fig.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const [re, n] of add) if (m && re.test(m.name || '')) mats.push([m, n]); });
  if (!mats.length) return null;
  const was = new Map(), o = new THREE.Object3D(); o.name = 'hero-glam';
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; for (const [m, n] of mats) {
    if (v && !was.has(m)) { was.set(m, [m.emissiveNode || null, m.roughness]); m.emissiveNode = (m.emissiveNode || materialEmissive).add(n); if (/^sunglasses$/.test(m.name)) { was.get(m).push(m.metalness, m.envMapIntensity); m.roughness = 0.1; m.metalness = 0.75; m.envMapIntensity = 1.4; } m.needsUpdate = true; }
    else if (!v && was.has(m)) { const [e, r, mt, ei] = was.get(m); m.emissiveNode = e; m.roughness = r; if (mt != null) { m.metalness = mt; m.envMapIntensity = ei; } was.delete(m); m.needsUpdate = true; } } }, configurable: true });
  return o;
}

// (C5.3, the owner's round 3: "these characters could be refined more": Mercer/Price-type men at the M08 party and
// terrace with lumpy jacket fronts and white shirt bibs, the grey jacket at the hotel doors with flat faceted lapels, Jake's
// tee shoulders, a seam line down Jay's sleeve. The forge's and the scans' clothes are drawn with split normals: a
// hard crease at every uv seam and panel edge (the seam lines), flat facets where a lapel or a collar is a few big
// triangles, and baked cloth wrinkles in the normal maps that light as lumps under a low key. 'cloth-smooth': on every
// garment of the body (CLOTH_RE, never skin, hair, eyes, mouth or a coat of fur), its normals welded across seams and
// panels (points within 2.5 mm one normal) and eased once toward their neighbours' (no facets), the baked wrinkles a
// third as deep, and a white shirt front a step off paper-white (no glowing bib). The mesh never moves; taken off with
// the wear (the body's own normals back))
const CLOTH_RE = /^(suit|clothes|neckline|tie|shirt|shirt-front|jacket|lapels?|collar|tee|t-?shirt|uniform|blazer|trousers|pants|slacks|hoodie|polo|sweater|turtleneck|knit|puffer|puffer-shell|cargos|vest|henley|dress|skirt|top|western|loose-trousers|apron|cardigan|overcoat|raincoat)/i;
export const CLOTH_SMOOTH = { weld: 0.0025, ease: 0.5, normal: 0.35, shirt: 0.86 };
function smoothNormals(g, keep = null) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index; if (!P || !N || !I) return null;
  const n = P.count, key = new Int32Array(n), map = new Map(), q = CLOTH_SMOOTH.weld;
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) / q) + ',' + Math.round(P.getY(i) / q) + ',' + Math.round(P.getZ(i) / q); let id = map.get(k); if (id == null) map.set(k, (id = map.size)); key[i] = id; }
  const K = map.size, acc = new Float32Array(K * 3);
  // (area-weighted face normals, so a sliver's crease does not count as much as a panel)
  const ix = I.array, a = V(), b = V(), c = V(), e1 = V(), e2 = V();
  for (let t = 0; t < ix.length; t += 3) { a.fromBufferAttribute(P, ix[t]); b.fromBufferAttribute(P, ix[t + 1]); c.fromBufferAttribute(P, ix[t + 2]); e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
    // (a face whose own corners' normals point the other way (a back panel, a lining): oriented by its corners)
    const o = N.getX(ix[t]) * e1.x + N.getY(ix[t]) * e1.y + N.getZ(ix[t]) * e1.z < 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) { const id = key[ix[t + k]]; acc[id * 3] += e1.x * o; acc[id * 3 + 1] += e1.y * o; acc[id * 3 + 2] += e1.z * o; } }
  // (one easing pass over the welded points' neighbours)
  const nb = new Float32Array(K * 3), cnt = new Float32Array(K);
  for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const u = key[ix[t + k]], v = key[ix[t + (k + 1) % 3]]; if (u === v) continue; for (let j = 0; j < 3; j++) { nb[u * 3 + j] += acc[v * 3 + j]; nb[v * 3 + j] += acc[u * 3 + j]; } cnt[u]++; cnt[v]++; }
  const out = new Float32Array(n * 3), w = CLOTH_SMOOTH.ease;
  for (let i = 0; i < n; i++) { const id = key[i]; let x = acc[id * 3], y = acc[id * 3 + 1], z = acc[id * 3 + 2]; const l0 = Math.hypot(x, y, z) || 1; x /= l0; y /= l0; z /= l0;
    if (cnt[id]) { let nx = nb[id * 3], ny = nb[id * 3 + 1], nz = nb[id * 3 + 2]; const l1 = Math.hypot(nx, ny, nz) || 1; x = x * (1 - w) + (nx / l1) * w; y = y * (1 - w) + (ny / l1) * w; z = z * (1 - w) + (nz / l1) * w; }
    // (a point whose own normal faced away from the smoothed one (a two-sided lining) keeps its side)
    if (x * N.getX(i) + y * N.getY(i) + z * N.getZ(i) < -0.2) { x = -x; y = -y; z = -z; }
    if (keep) { const k = keep(i); if (k > 0) { x = x * (1 - k) + N.getX(i) * k; y = y * (1 - k) + N.getY(i) * k; z = z * (1 - k) + N.getZ(i) * k; } }
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; }
  return new THREE.BufferAttribute(out, 3);
}
// (C5.3 round 4, the owner: Jay's bare arms in the bar "faceted, low-poly shoulders and arms", the women's flat torsos:
// 'skin-smooth' does the same to the body's skin below the neck (a point's own normal kept by its head and neck weight,
// so the face's shading is untouched)
function headWeight(m) { const sk = m.skeleton, J = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight; if (!sk || !J || !W) return null;
  const hb = sk.bones.map((b) => /^(head|neck0[1-3]|jaw|eye|lid|brow|lip|tongue|teeth|special)/i.test(b.name || ''));
  return (i) => { let w = 0; for (let k = 0; k < 4; k++) if (hb[J.getComponent(i, k)]) w += W.getComponent(i, k); return Math.min(1, w * 2); }; }
// (C5.4, the owner's note 24: "their characters need refinement, everyone in the room": the cotton and the jersey of every
// garment read as smooth plastic up close, the forge's clothes having no weave at all. With 'cloth-smooth', each garment's
// surface gets the fabric's own grain: the knit's stitches (knitMaps) as a height, ~2.4 cm a tile of the body (the mesh's
// own uv scale, mPerUv), turned into the normal over the garment's own normal map (the baked wrinkles kept), so the light
// breaks on the weave the way it does on cloth; a garment already finished by a wear of its own (leather, wool) is left.
// ?fabric=0 leaves them smooth)
export const FABRIC = { tile: 0.024, depth: 0.00022 };
function fabricOn(mesh, mt) {
  if (mt.normalNode || mt.userData.leather || /^(wool|leather)/.test(mt.name || '') || /[?&]fabric=0\b/.test(globalThis.location?.search || '')) return;
  const g = mesh.geometry; if (!g?.attributes?.uv) return;
  if (!g.attributes.frep) g.setAttribute('frep', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(mPerUv(g) / FABRIC.tile), 1));
  const { map } = knitMaps(false), h = texture(map, uv().mul(attribute('frep', 'float'))).r.mul(FABRIC.depth);
  const n0 = mt.normalMap ? normalMap(texture(mt.normalMap), mt.normalScale ? mt.normalScale.clone() : new THREE.Vector2(1, 1)) : normalViewGeometry;
  mt.normalNode = bumped(h, n0); mt.userData.fabric = true;
}
function skinSmooth(fig) { return clothSmooth(fig, true); }
function clothSmooth(fig, skin = false) {
  let suited = false; fig.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && /^suit/.test(m.name || '')) suited = true; });
  const parts = []; fig.root.traverse((o) => { if (!o.isMesh || !o.geometry) return; const ms = [].concat(o.material).filter(Boolean); if (o.isSkinnedMesh && ms.some((m) => (skin ? /^skin$/.test(m.name || '') : CLOTH_RE.test(m.name || '') && !/fur|coat$|puffer-shell/i.test(m.name || '')))) parts.push(o); });
  if (!parts.length) return null;
  const o = new THREE.Object3D(); o.name = skin ? 'skin-smooth' : 'cloth-smooth'; const was = new Map(), key = skin ? 'skinSmooth' : 'clothSmooth';
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; for (const m of parts) {
    const g = m.geometry;
    if (v && !was.has(m)) { if (skin && g.morphAttributes?.position?.length && m.morphTargetInfluences?.some?.(() => true) && headWeight(m) == null) continue; const sm = g.userData[key] || (g.userData[key] = smoothNormals(g, skin ? headWeight(m) : null)); if (!sm) continue; const st = { n: g.attributes.normal, mats: [] }; g.setAttribute('normal', sm);
      for (const mt of [].concat(m.material)) { if (!mt || skin || !CLOTH_RE.test(mt.name || '')) continue; st.mats.push([mt, mt.normalScale ? mt.normalScale.clone() : null, mt.color ? mt.color.clone() : null, mt.normalNode]); if (mt.normalScale) mt.normalScale.multiplyScalar(CLOTH_SMOOTH.normal); fabricOn(m, mt);
        if ((/^shirt/i.test(mt.name) || (suited && /^clothes$/.test(mt.name))) && mt.color) { const hsl = {}; mt.color.getHSL(hsl); if (hsl.l > 0.8 && hsl.s < 0.2) mt.color.multiplyScalar(CLOTH_SMOOTH.shirt); } mt.needsUpdate = true; }
      was.set(m, st); }
    else if (!v && was.has(m)) { const st = was.get(m); g.setAttribute('normal', st.n); for (const [mt, ns, col, nn] of st.mats) { if (ns) mt.normalScale.copy(ns); if (col) mt.color.copy(col); if (mt.userData.fabric) { mt.normalNode = nn || null; delete mt.userData.fabric; } mt.needsUpdate = true; } was.delete(m); } } }, configurable: true });
  return o;
}

/* ------------------------------------------------- the women's look (Goonstown Act II) -- */
// (the owner, 4 Dec: the Female Goon Squad (Whiteout, Rocky, Stitch) in FULL BLACK LEATHER: a fitted jacket with its
// collar, trousers, gloves and boots, a black knit BEANIE over the approved smooth white three-hole mask; each silhouette
// her own: Whiteout a long leather coat, Rocky the cropped moto jacket, Stitch a belted jacket. Tasteful, fitted, no logos.
// The leather: near-black, roughness 0.36-0.45, a pebbled grain and creases at the elbows and the knees (a height drawn
// per pixel, its slope turned into the normal: no tangents needed), never latex or plastic (no clearcoat); the one-sided
// cool kicker of C3.3's goons (coolRim) so the black reads at night.
//   wear(fig, 'leather-long' | 'leather-moto' | 'leather-belted', on)   wear(fig, 'beanie', on)
export const LEATHER = { rough: 0.32, roughVar: 0.05, grain: 0.00035, crease: 0.0022, creasePitch: 0.026, creaseR: [0.035, 0.11], tone: [0.024, 0.02, 0.018], boots: 0.32, rim: 0.95, wear: 0.22 }; // (C4.7: more contrast: a crisper sheen (0.4 -> 0.32) and a brighter kicker (0.7 -> 0.95))
// (what is leather on a woman of the squad: her top, the moto jacket and its collar and hem, the trousers, the gloves and
// the boots' uppers; the boots' soles stay rubber, the laces and eyelets black)
const LEATHER_MATS = /^(clothes|moto|moto-hem|moto-collar|jacket|trousers|top|gloves|work-boots|work-boots-collar|work-boots-lining|work-boots-laces|boots)$/;
let _grain = null;
// (a pebbled grain: soft cells of different sizes, a fine noise over them; height in red, 256 x 256, repeating)
function grainMap() {
  if (_grain) return _grain;
  const N = 256, h = new Float32Array(N * N); let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const pts = []; for (let i = 0; i < 520; i++) pts.push([rnd() * N, rnd() * N, 2.5 + rnd() * 5]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let d1 = 1e9, d2 = 1e9; for (const [px, py, r] of pts) { let dx = Math.abs(x - px), dy = Math.abs(y - py); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const d = Math.hypot(dx, dy) / r; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    h[y * N + x] = Math.min(1, (d2 - d1) * 1.4) * 0.8 + 0.2 * rnd();
  }
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const v = Math.round(h[i] * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  _grain = new THREE.DataTexture(d, N, N); _grain.wrapS = _grain.wrapT = THREE.RepeatWrapping; _grain.generateMipmaps = true; _grain.minFilter = THREE.LinearMipmapLinearFilter; _grain.magFilter = THREE.LinearFilter; _grain.needsUpdate = true; _grain.userData.keep = true;
  return _grain;
}
// (a height's slope turned into the normal, per pixel: three's bump mapping (perturbNormalArb) on any height node)
const bumped = Fn(([h, n]) => {
  const dx = positionView.dFdx(), dy = positionView.dFdy(), r1 = cross(dy, n), r2 = cross(n, dx), det = dot(dx, r1);
  const g = sign(det).mul(r1.mul(h.dFdx()).add(r2.mul(h.dFdy())));
  return normalize(abs(det).mul(n).sub(g));
});
// (metres of the body per unit of a mesh's uvs: polish.js's measure, the median of its edges)
function mPerUv(g) {
  if (g.userData.lmpu) return g.userData.lmpu;
  const P = g.attributes.position, U = g.attributes.uv, ix = g.index?.array; if (!P || !U || !ix) return 1;
  const r = []; for (let t = 0; t < ix.length && r.length < 3000; t += 3 * Math.max(1, Math.floor(ix.length / 3 / 3000))) { const a = ix[t], b = ix[t + 1], du = Math.hypot(U.getX(a) - U.getX(b), U.getY(a) - U.getY(b)); if (du > 1e-6) r.push(Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)) / du); }
  r.sort((x, y) => x - y); return (g.userData.lmpu = r.length ? r[r.length >> 1] : 1);
}
// a body's joints in a mesh's geometry space (its bind pose): name -> Vector3
function jointsIn(mesh) {
  const sk = mesh.skeleton, inv = new THREE.Matrix4().copy(mesh.bindMatrix).invert(), out = {};
  sk.bones.forEach((b, i) => { out[b.name] = V().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()).applyMatrix4(inv); });
  return out;
}
// (each point's crease: how near it is to an elbow or a knee (1 at the joint, 0 past creaseR[1]), and where it sits along
// the limb (m, the fold's phase, waved a little round it so the folds are not rings)) -> the geometry's 'crease' (vec2)
function creaseOf(mesh) {
  const g = mesh.geometry; if (g.attributes.crease) return;
  const P = g.attributes.position, n = P.count, a = new Float32Array(n * 2);
  let J = null; try { J = jointsIn(mesh); } catch { J = null; }
  const pairs = J ? [['upperarm01_L', 'lowerarm01_L'], ['upperarm01_R', 'lowerarm01_R'], ['upperleg01_L', 'lowerleg01_L'], ['upperleg01_R', 'lowerleg01_R']].filter(([u, l]) => J[u] && J[l]) : [];
  const ax = pairs.map(([u, l]) => ({ c: J[l], d: V().subVectors(J[l], J[u]).normalize(), knee: /leg/.test(l) })), p = V(), q = V();
  for (let v = 0; v < n; v++) {
    p.fromBufferAttribute(P, v); let best = 0, s = 0;
    for (const A of ax) { q.subVectors(p, A.c); const al = q.dot(A.d), rad = Math.sqrt(Math.max(0, q.lengthSq() - al * al)); if (rad > 0.12) continue;
      const w = 1 - sstep(LEATHER.creaseR[0], LEATHER.creaseR[1] * (A.knee ? 1.1 : 1), Math.abs(al + (A.knee ? 0.01 : 0.005)));
      if (w > best) { best = w; const ang = Math.atan2(q.x - A.d.x * al, q.z - A.d.z * al); s = al + 0.007 * Math.sin(ang * 2) + 0.004 * Math.sin(ang * 3.7); } }
    a[v * 2] = best; a[v * 2 + 1] = s;
  }
  g.setAttribute('crease', new THREE.BufferAttribute(a, 2));
}
const _leather = new Map();
function leatherMat(kind = 'cloth', base = null) {
  const key = kind + ':' + (base?.normalMap?.uuid || '-');
  if (_leather.has(key)) return _leather.get(key);
  const boots = kind === 'boots', m = new THREE.MeshPhysicalNodeMaterial({ color: '#0F0F11', roughness: boots ? LEATHER.boots : LEATHER.rough, metalness: 0, specularIntensity: 0.75, side: THREE.FrontSide });
  const rep = attribute('lrep', 'float'), gr = texture(grainMap(), uv().mul(rep)).r, cr = attribute('crease', 'vec2');
  const fold = sin(cr.y.mul(Math.PI * 2 / LEATHER.creasePitch)).mul(0.5).add(0.5), cw = cr.x.mul(cr.x);
  const h = gr.mul(LEATHER.grain).add(fold.mul(cw).mul(LEATHER.crease));
  const n0 = base?.normalMap ? normalMap(texture(base.normalMap), new THREE.Vector2(0.6, 0.6)) : normalViewGeometry;
  m.normalNode = bumped(h, n0);
  // (the tone: near-black, a little lighter on the grain's crowns, darker down in a fold; rougher in the folds)
  // (worn, the owner's reference: broad scuffs a step lighter and duller where it has rubbed, the folds' crowns worn too)
  const scuff = smoothstep(0.45, 0.95, texture(grainMap(), uv().mul(rep.mul(0.03)).add(0.37)).r.mul(texture(grainMap(), uv().mul(rep.mul(0.011)).add(0.71)).r).mul(1.6)).mul(LEATHER.wear).add(cw.mul(fold).mul(0.35));
  m.colorNode = vec3(...LEATHER.tone).mul(gr.mul(0.3).add(0.85)).mul(float(1).sub(cw.mul(fold.oneMinus()).mul(0.25))).mul(scuff.mul(1.6).add(1));
  m.roughnessNode = float(boots ? LEATHER.boots : LEATHER.rough - LEATHER.roughVar * 0.5).add(gr.mul(LEATHER.roughVar)).add(cw.mul(fold.oneMinus()).mul(0.03)).add(scuff.mul(0.18));
  m.emissiveNode = coolRim(LEATHER.rim);
  m.name = 'leather-' + kind; m.userData.leather = true;
  // (the people's own light (charlight.js: the key at eye level, the fill, the rim), as the garments it replaces had it)
  rigged(m);
  _leather.set(key, m); return m;
}
// (a mesh dressed in it: its uv's repeat for the grain (a cell ~1.4 cm on the body) and its creases worked out once)
function asLeather(o) {
  const g = o.geometry; if (!g.attributes.uv) return null;
  if (!g.attributes.lrep) { const r = mPerUv(g) / 0.09; g.setAttribute('lrep', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(r), 1)); }
  creaseOf(o);
  return leatherMat(/boots/.test(o.material?.name || '') ? 'boots' : 'cloth', o.material);
}
// a skirt from the jacket's hem down (the long coat's, the belted jacket's): rings round the hips' outline from just under
// the hem to `drop` m below it, flared out `flare`, split by a vent at the back (and the front opening for a coat), each
// point carried by the hips and, more toward the hem, by the thigh on its side, so it swings with the walk
function skirt(fig, { drop = 0.42, flare = 0.05, front = 0.16, back = 0.06, name = 'coat-skirt', pad = 0.012, rise = 0.035, coat = false } = {}) {
  let src = null, hem = null; const pts = [];
  fig.root.traverse((o) => { if (!o.isSkinnedMesh || !o.geometry.index || o.userData.keep === false) return; const mn = o.material?.name || o.userData.was || '';
    if (/^(moto|jacket|suit)$/.test(mn) && !src) src = o; if (/^(moto-hem|suit-hem)$/.test(mn)) hem = o; });
  if (!src) return null;
  const J = jointsIn(src), hips = J.root, kneeL = J.lowerleg01_L, kneeR = J.lowerleg01_R; if (!hips || !kneeL || !kneeR) return null;
  // (the hem's height: the hem piece's middle, else the jacket's lowest points)
  const P0 = (hem || src).geometry.attributes.position; let hy = 0, k = 0, lo = Infinity;
  for (let v = 0; v < P0.count; v++) { const y = P0.getY(v); if (hem) { hy += y; k++; } else lo = Math.min(lo, y); }
  const hemY = hem ? hy / k : lo, kneeY = (kneeL.y + kneeR.y) / 2;
  const y0 = hemY + rise, y1 = Math.max(kneeY - 0.02, hemY - drop);
  // (the outline round the hips' middle at each height: the farthest cloth point in each of 48 directions)
  const cx = (J.upperleg01_L.x + J.upperleg01_R.x) / 2, cz = hips.z, NA = 48;
  fig.root.traverse((o) => { if (!o.isSkinnedMesh || o.name === 'jacket' || !/^(clothes|moto|moto-hem|trousers|jacket)$/.test(o.material?.name || o.userData.was || '')) return; const P = o.geometry.attributes.position; for (let v = 0; v < P.count; v += 1) { const y = P.getY(v); if (y < y1 - 0.05 || y > y0 + 0.05) continue; pts.push([P.getX(v), y, P.getZ(v)]); } });
  if (pts.length < 50) return null;
  const NR = 9, rad = []; let topR = null;
  for (let r = 0; r <= NR; r++) {
    const t = r / NR, y = y0 + (y1 - y0) * t, ring = new Float32Array(NA);
    for (const [x, py, z] of pts) { if (Math.abs(py - y) > 0.04) continue; const a = Math.atan2(x - cx, z - cz), i = ((Math.round(a / (2 * Math.PI) * NA) % NA) + NA) % NA, d = Math.hypot(x - cx, z - cz); if (d > ring[i] && d < 0.21) ring[i] = d; }
    for (let it = 0; it < 2; it++) for (let i = 0; i < NA; i++) if (!ring[i]) ring[i] = Math.max(ring[(i + 1) % NA], ring[(i + NA - 1) % NA]);
    const sm = ring.map((_, i) => (ring[(i + NA - 1) % NA] + 2 * ring[i] + ring[(i + 1) % NA]) / 4);
    if (!topR) topR = sm;
    rad.push(sm.map((d, i) => Math.max(d, topR[i] * (1 - 0.15 * t)) + pad + flare * t * t));
  }
  // (the vents: the back split from a third down, the front opening (a coat's) widening to the hem)
  const ang = (i) => (i / NA) * 2 * Math.PI, gap = (a, t) => { const fa = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), ba = Math.PI - fa; return (front && fa < (coat ? front * (0.55 + 0.45 * t) : front * t * t)) || (back && t > 0.35 && ba < back) ; };
  const sk = src.skeleton, bi = (n) => sk.bones.findIndex((b) => b.name === n), iRoot = bi('root'), iL = bi('upperleg01_L'), iR = bi('upperleg01_R'), sideL = Math.sign(J.upperleg01_L.x - cx) || 1;
  const pos = [], nor = [], uvs = [], si = [], sw = [], idx = [], NC = NA + 1;
  for (let r = 0; r <= NR; r++) { const t = r / NR, y = y0 + (y1 - y0) * t;
    for (let c = 0; c <= NA; c++) { const i = c % NA, a = ang(c), d = rad[r][i], x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
      pos.push(x, y, z); nor.push(Math.sin(a), 0, Math.cos(a)); uvs.push((a * d) / 0.09, -y / 0.09);
      const leg = Math.min(0.85, t * 1.05), xn = Math.max(-1, Math.min(1, (x - cx) / Math.max(0.05, d) * sideL)), wl = leg * (0.5 + 0.5 * xn), wr = leg * (0.5 - 0.5 * xn);
      si.push(iRoot, iL, iR, 0); sw.push(1 - wl - wr, wl, wr, 0); } }
  for (let r = 0; r < NR; r++) for (let c = 0; c < NA; c++) { const tm = (r + 0.5) / NR; if (gap(ang(c + 0.5), tm)) continue; const a = r * NC + c, b = a + 1, d2 = a + NC, e = d2 + 1; idx.push(a, d2, b, b, d2, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  g.setAttribute('lrep', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1)); g.setAttribute('crease', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const m = leatherMat('cloth').clone(); m.side = THREE.DoubleSide; m.name = 'leather-skirt'; m.userData.rig = false; rigged(m);
  return { mesh: bindAs(src, g, m, name), hemY, y0, cx, cz, rad: rad[0], NA };
}
// (Stitch's belt: a band round the jacket at the waist, its buckle at the front (a plain dark steel frame, no mark))
function beltOn(fig, S) {
  if (!S) return null;
  const src = S.mesh, y = S.y0 + 0.015, NA = S.NA, g = new THREE.Group(); g.name = 'belt';
  const pts = []; for (let i = 0; i <= NA; i++) { const a = (i / NA) * 2 * Math.PI, d = S.rad[i % NA] + 0.004; pts.push([S.cx + Math.sin(a) * d, y, S.cz + Math.cos(a) * d]); }
  const bm = new THREE.MeshPhysicalNodeMaterial({ color: '#0E0E10', roughness: 0.38, metalness: 0, specularIntensity: 0.75 }); bm.emissiveNode = coolRim(LEATHER.rim); bm.name = 'belt';
  const band = new THREE.Mesh(sweep(pts, 0.005, 0.04, { closed: true, k: 0.2, up: V(0, 1, 0) }), bm); g.add(band);
  const steel = new THREE.MeshStandardMaterial({ color: '#3B3C40', metalness: 0.85, roughness: 0.35 }), f = pts[0];
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 6, 4), steel); frame.rotation.z = Math.PI / 4; frame.scale.set(1.25, 0.9, 1); frame.position.set(f[0], y, f[2] + 0.008); g.add(frame);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const sk = src.skeleton, i = Math.max(0, sk.bones.findIndex((b) => b.name === 'spine01')), b = sk.bones[i];
  g.matrixAutoUpdate = false; g.matrix.copy(sk.boneInverses[i]).multiply(src.bindMatrix); b.add(g); g.updateMatrixWorld(true);
  return g;
}
// (a leather stand collar round the neck, from the jacket's neckline up over the mask's hem (neckBand's measure: the neck's
// bones as the body stands), on the neck's bone)
function standCollar(fig) {
  const B = fig.bones, n1 = B?.neck01, hd = B?.head; if (!n1 || !hd) return null;
  fig.root.updateMatrixWorld(true);
  const a = n1.getWorldPosition(V()), b = hd.getWorldPosition(V()), len = a.distanceTo(b); if (!(len > 0.03 && len < 0.3)) return null;
  const up = V().subVectors(b, a).normalize(), f = bodyFwd(fig), r = 0.061, h = len * 0.47 + 0.02;
  const pts = [new THREE.Vector2(r * 1.55, -0.085), new THREE.Vector2(r * 1.3, -0.05), new THREE.Vector2(r * 1.08, -0.01), new THREE.Vector2(r * 1.0, h * 0.6), new THREE.Vector2(r * 1.02, h), new THREE.Vector2(r * 1.06, h + 0.004)];
  const geo = new THREE.LatheGeometry(pts, 32); geo.scale(1, 1, 0.96);
  // (the owner's reference: a dark knit turtleneck under the jacket, up over the paint's edge)
  const { map, nrm } = knitMaps(false); const m = new THREE.MeshStandardNodeMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(1.3, 1.3), color: '#4A4A52', roughness: 1, metalness: 0, side: THREE.DoubleSide }); m.emissiveNode = coolRim(0.25); m.name = 'turtleneck';
  const U = geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 14, U.getY(i) * 3);
  const g = new THREE.Group(); g.name = 'turtleneck'; const mesh = new THREE.Mesh(geo, m); mesh.position.set(0, -0.012, 0.028); mesh.castShadow = false; mesh.frustumCulled = false; g.add(mesh);
  // (its top rolled over: a soft knit roll round the neck under the jaw, no cut edge)
  { const tg = new THREE.TorusGeometry(r * 1.04, 0.011, 10, 40); tg.rotateX(Math.PI / 2); tg.scale(1, 1, 0.96); const U2 = tg.attributes.uv; for (let i = 0; i < U2.count; i++) U2.setXY(i, U2.getX(i) * 14, U2.getY(i) * 2);
    const roll = new THREE.Mesh(tg, m); roll.position.set(0, -0.012 + h - 0.004, 0.028); roll.castShadow = false; roll.frustumCulled = false; g.add(roll); }
  const x = V().crossVectors(up, f).normalize(), z = V().crossVectors(x, up).normalize();
  g.matrix.makeBasis(x, up, z); g.quaternion.setFromRotationMatrix(g.matrix); g.position.copy(a);
  return onBone(fig, 'neck01', g);
}
// the look put on (and taken off: the garments' own materials back): -> an Object3D whose `visible` is the switch
// (C4.7, the owner 5 Dec: "goon squad has no hands ... give them more contrast". Their black gloves on the black sleeves,
// the black seats and the dark knit read as stumps. The women's gloves white leather, as their masks: the hands read)
function whiteGlove(m) { m.color.set('#D8D4CC'); m.vertexColors = false; m.roughness = 0.42; m.sheen = 0.25; m.sheenColor.set('#FFFFFF'); m.clearcoat = 0.18; m.clearcoatRoughness = 0.45; m.emissiveNode = coolRim(0.25); m.needsUpdate = true; }
function leather(fig, cut = 'moto') {
  fig.root.userData.whiteGloves = true;
  fig.root.traverse((o) => { if (o.isMesh && o.name === 'gloves' && o.material?.name === 'gloves') whiteGlove(o.material); });
  // (the owner's model reference, 4 Dec: a worn, OVERSIZED black leather jacket, big lapels and a collar, open over a dark
  // knit sweater; dark trousers and leather boots and gloves. The body's own top and trousers become the dark knit and wool
  // under it; the jacket a shell of its own over the top, loose, open in a V down the front, its lapels folded back)
  const swaps = [];
  fig.root.traverse((o) => { if (!o.isSkinnedMesh || o.userData.keep === false || !o.material || Array.isArray(o.material)) return; const mn = o.material.name || ''; if (!LEATHER_MATS.test(mn)) return;
    if (/boots|gloves/.test(mn)) { const lm = asLeather(o); if (lm) swaps.push([o, o.material, lm]); } else swaps.push([o, o.material, woolMat()]); });
  if (!swaps.length) return null;
  const extra = [];
  const J = jacket(fig, cut); if (J) extra.push(...J);
  // (the car coat hangs from the shoulders: its panels carried on down from the jacket's own body (rising under it to the
  // waist), open at the front all the way, to the knee)
  if (cut === 'long') { const S = skirt(fig, { drop: 0.6, flare: 0.06, front: 0.3, back: 0.05, pad: JACKET.off + JACKET.loose + 0.004, rise: 0.16, coat: true }); if (S) extra.push(S.mesh); }
  // (C5.4, the coordinator: the belted jacket's skirt flared 3 cm off the hips and caught the key as a pale grey wing: 1.2 cm)
  if (cut === 'belted') { const S = skirt(fig, { drop: 0.2, flare: /[?&]mask=c53\b/.test(globalThis.location?.search || '') ? 0.03 : 0.012, front: 0.14, back: 0, name: 'belted-skirt', pad: JACKET.off + JACKET.loose + 0.003, rise: 0.1, coat: true }); if (S) { extra.push(S.mesh); const b = beltOn(fig, S); if (b) extra.push(b); } }
  // (the sweater's turtleneck, up the neck under the jaw, over the paint's edge)
  { const c = standCollar(fig); if (c) extra.push(c); }
  const cover = outfitSkin(fig);
  const o = new THREE.Object3D(); o.name = 'leather-' + cut; o.userData.parts = extra.map((x) => x.name);
  Object.defineProperty(o, 'visible', { get() { return !!this._on; }, set(v) { this._on = !!v; for (const [m, was, lm] of swaps) { m.material = v ? lm : was; if (v) m.userData.was = was.name; } for (const x of extra) x.visible = !!v; cover?.(!!v); }, configurable: true });
  return o;
}
// (C5.4, the owner's note 28: the women of the squad 'disjointed' at the shoulder and elbow, torn white panels on the
// chest. Measured (a lens beside Whiteout, each part hidden in turn): the white is her own skin, through the knit and
// the jacket wherever the body's points stand outside the garments' (the chest, the shoulder caps, the elbows when the
// arm bends), lit flat and pale under the paint. Under the full outfit nothing of the body is meant to be seen below the
// neck and above the wrists and ankles: the skin's triangles there (every corner held 97 % or more by the torso's, the
// arms' and the legs' own bones, never the neck, the head, the hands or the feet) are left out of its index while the
// outfit is worn, and put back when it comes off. ?skincover=0 leaves the body whole)
const COVER_BONES = /^(root|pelvis|spine0[1-5]|breast_[LR]|clavicle_[LR]|shoulder01_[LR]|upperarm0[12]_[LR]|lowerarm01_[LR]|upperleg0[12]_[LR]|lowerleg0[12]_[LR])$/;
function outfitSkin(fig) {
  if (/[?&]skincover=0\b/.test(globalThis.location?.search || '')) return null;
  const parts = []; fig.root.traverse((o) => { if (o.isSkinnedMesh && o.material?.name === 'skin' && o.geometry?.index && o.skeleton) parts.push(o); });
  if (!parts.length) return null;
  // (a geometry of its own for each mesh, the same attributes, the covered triangles left out of its index: swapped in
  // while the outfit is worn (the renderer keeps a geometry's index as it first drew it, so the cut is a new geometry))
  const st = parts.map((m) => { const g = m.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, cb = m.skeleton.bones.map((b) => COVER_BONES.test(b.name || ''));
    const cov = new Uint8Array(J.count); for (let i = 0; i < J.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (cb[J.getComponent(i, k)]) w += W.getComponent(i, k); cov[i] = w >= 0.97 ? 1 : 0; }
    const ix = g.index.array, keep = []; for (let t = 0; t < ix.length; t += 3) if (!(cov[ix[t]] && cov[ix[t + 1]] && cov[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    const c = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) c.setAttribute(k, a);
    for (const [k, a] of Object.entries(g.morphAttributes || {})) c.morphAttributes[k] = a; c.morphTargetsRelative = g.morphTargetsRelative;
    c.setIndex(new THREE.BufferAttribute(g.attributes.position.count > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1));
    c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox; c.userData = g.userData; c.name = (g.name || 'skin') + '-outfit';
    return { m, g, c }; });
  return (on) => { for (const s of st) s.m.geometry = on ? s.c : s.g; };
}
// (the sweater and the trousers under the jacket: a dark matte knit, the people's light on it)
let _wool = null;
function woolMat() {
  if (_wool) return _wool;
  const { map, nrm } = knitMaps(false);
  const m = new THREE.MeshStandardNodeMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(0.8, 0.8), color: '#55555C', roughness: 1, metalness: 0 });
  m.colorNode = texture(map, uv().mul(14)).rgb.mul(vec3(0.33, 0.33, 0.36)); m.normalNode = null;
  m.emissiveNode = coolRim(0.3); m.name = 'wool'; rigged(m); return (_wool = m);
}
// the jacket over the top: the top garments' triangles on the torso and the arms (and the hips, for a coat or a belted
// jacket) as a loose shell, open in a V at the front from the collarbones to the waist; its lapels and its collar on the
// chest's bone. -> [meshes]
const JACKET = { edge: 0.3, off: 0.017, loose: 0.012, vTop: 0.1, vBot: 0.03, lapel: 0.065, collarH: 0.07, collarR: 0.095 };
function jacket(fig, cut) {
  const hips = cut !== 'moto', out = [];
  const BONES = hips ? /^(spine0\d|clavicle_[LR]|shoulder01_[LR]|upperarm0\d_[LR]|lowerarm0\d_[LR]|root|pelvis_[LR])$/ : /^(spine0[2-5]|clavicle_[LR]|shoulder01_[LR]|upperarm0\d_[LR]|lowerarm0\d_[LR])$/;
  const parts = []; let src0 = null;
  fig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.index || o.userData.keep === false || !/^(clothes|moto|moto-hem|top|jacket)$/.test(o.material?.name || o.userData.was || '')) return;
    const J = jointsIn(o), n1 = J.neck01, sp = J.spine03 || J.spine04, rt = J.root; if (!n1 || !sp || !rt) return;
    const cx = (J.clavicle_L && J.clavicle_R) ? (J.clavicle_L.x + J.clavicle_R.x) / 2 : 0, top = n1.y - 0.02, bot = sp.y - 0.06, fz = sp.z;
    const vHalf = (y) => JACKET.vBot + (JACKET.vTop - JACKET.vBot) * sstep(bot, top, y);
    // (the leather hangs off the chest's most forward line, not over every curve under it: below it, the front points pushed
    // out toward a plane just behind that line, so the jacket drapes)
    let apexZ = -Infinity, apexY = top; { const P0 = o.geometry.attributes.position; for (let v = 0; v < P0.count; v++) { const y = P0.getY(v), x = P0.getX(v), z = P0.getZ(v); if (y > bot - 0.12 && y < top && Math.abs(x - cx) < 0.15 && z > apexZ) { apexZ = z; apexY = y; } } }
    const drape = (p, q) => (q.z > 0.3 && p.y < apexY + 0.02 && p.y > rt.y - 0.1 && Number.isFinite(apexZ) ? Math.max(0, apexZ - 0.035 - p.z) * 0.85 * q.z : 0);
    // (its edges at the neck and the shoulders' tops cut per pixel too (the lead, 4 Dec: saw-toothed shoulder edges on the
    // phone): triangles down to JACKET.edge of the jacket's bones kept, and cut where that weight, drawn across each one,
    // crosses a half: one smooth line, not the body's triangles' teeth)
    const wj = weightOn(o, (n) => BONES.test(n));
    const S = shellOf([o], (n) => BONES.test(n), { min: JACKET.edge,
      off: (v, p, q, w) => { const torso = 1 - sstep(0.12, 0.22, Math.abs(p.x - cx)), ax = Math.abs(p.x - cx), vh = vHalf(p.y);
        // (the lapels: the cloth beside the V rolled back on itself, standing proud of the chest, widest at the top)
        const lap = cut === 'moto' ? 0.6 : 1, onLapel = p.z > fz && p.y > bot && p.y < top + 0.02 ? (1 - sstep(vh + JACKET.lapel * lap * (0.3 + 0.7 * sstep(bot, top, p.y)), vh + JACKET.lapel * lap * (0.3 + 0.7 * sstep(bot, top, p.y)) + 0.012, ax)) * sstep(vh - 0.002, vh + 0.006, ax) : 0;
        return JACKET.off + JACKET.loose * torso * sstep(rt.y - 0.05, sp.y, p.y) + 0.013 * onLapel + drape(p, q); },
      extra: { attrs: { cut: 1 }, fill: (i, v, p, q, ex) => { ex.cut[i] = Math.min(p.z > fz + 0.02 && p.y > bot - 0.02 && p.y < top + 0.08 ? Math.abs(p.x - cx) - vHalf(p.y) : 1, (wj[v] - 0.5) * 0.05); } } });
    if (!S) return;
    // (the V's edge cut per pixel (its distance from the edge, the material's alpha test): a clean line, not the garment's triangles)
    const C = S.g.attributes.cut, keep = []; for (let t = 0; t < C.count; t += 3) if (C.getX(t) > 0 || C.getX(t + 1) > 0 || C.getX(t + 2) > 0) keep.push(t, t + 1, t + 2);
    S.g.setIndex(keep);
    S.g.setAttribute('lrep', new THREE.BufferAttribute(new Float32Array(S.g.attributes.position.count).fill(mPerUv(o.geometry) / 0.09), 1));
    parts.push({ src: o, g: S.g }); src0 ||= o;
  });
  if (!parts.length) return out;
  const lm = leatherMat('cloth').clone(); lm.side = THREE.DoubleSide; lm.name = 'leather-jacket'; lm.userData.rig = false; rigged(lm);
  const jm = lm.clone(); jm.userData.rig = false; rigged(jm); jm.opacityNode = smoothstep(-0.0008, 0.0008, attribute('cut')); jm.alphaTest = 0.5;
  for (const { src, g } of parts) { const m = bindAs(src, g, jm, 'jacket'); creaseOf(m); out.push(m); }
  // (the collar, on the chest's bone: standing round the back of the neck, open at the front)
  const T = torsoFrame(fig); if (!T) return out;
  const { sk, iS, L, R: Rr, fz } = T, cx = (L.x + Rr.x) / 2, nTop = Math.max(L.y, Rr.y) - 0.01;
  const g = new THREE.Group(); g.name = 'jacket-collar';
  // (the collar: a band round the back of the neck at its base, standing and flared out, open over the front's V)
  { const pts = []; for (let k = 0; k <= 4; k++) { const u = k / 4; pts.push(new THREE.Vector2(JACKET.collarR * (0.9 + 0.25 * u), JACKET.collarH * u)); }
    const geo = new THREE.LatheGeometry(pts, 24, Math.PI * 0.32, Math.PI * 1.36); geo.rotateY(fz > 0 ? 0 : Math.PI);
    geo.setAttribute('lrep', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1)); geo.setAttribute('crease', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    const c = new THREE.Mesh(geo, lm); c.position.set(cx, nTop - 0.015, (L.z + Rr.z) / 2 - fz * 0.01); c.castShadow = true; c.frustumCulled = false; g.add(c); }
  g.matrixAutoUpdate = false; g.matrix.copy(sk.boneInverses[iS]); sk.bones[iS].add(g); g.updateMatrixWorld(true);
  out.push(g);
  return out;
}
// (the beanie: a black rib-knit cap over the mask's crown, from the brow line round to the nape, snug, slouched a little
// at the back, its cuff turned up (thicker, the rib upright); built over the same head as the mask, on the head's bones,
// standing off it further than the mask does, so the mask never comes through)
// (round 5, the lead: it read as a flat cap (the slouch pushed out at the back only, under a low crown): now a knit
// watch cap's dome, the crown well up off the head (rising from the temples, `top`), the slouch carried up and back
// over the crown's back, so the cap rounds over and droops a little behind)
const BEANIE = { off: 0.015, cuff: 0.009, cuffH: 0.042, slouch: 0.026, crown: 0.036, top: [0.035, 0.135], front: 0.024, back: -0.09 };
function beanie(fig) {
  const inner = fig.root, skins = skinOf(inner); if (!skins.length) return null;
  const F = faceIn(skins, inner); if (!F) return null;
  // (the cap's edge: at the brow in front, down to the nape at the back)
  // (the ears out under it, painted: the edge lifted over each ear, so the knit never follows the ear's own shape)
  const edge = (p) => { const k = sstep(F.front - 0.02, F.front - 0.17, p.z), ax = Math.abs(p.x - F.mid.x), ear = sstep(0.056, 0.068, ax) * sstep(F.front - 0.03, F.front - 0.07, p.z) * (1 - sstep(F.front - 0.15, F.front - 0.19, p.z));
    return F.ey + BEANIE.front + (BEANIE.back - BEANIE.front) * k + ear * (F.ey + 0.04 - (F.ey + BEANIE.front + (BEANIE.back - BEANIE.front) * k)); };
  const parts = [];
  for (const grp of skinGroups(skins)) {
    const S = shellOf(grp, (n) => /^(head|neck03)$/.test(n), {
      min: 0.5,
      off: (v, p) => { const e = p.y - edge(p), top = sstep(F.ey + BEANIE.top[0], F.ey + BEANIE.top[1], p.y), backK = sstep(F.front - 0.06, F.front - 0.17, p.z);
        return BEANIE.off + BEANIE.cuff * (1 - sstep(BEANIE.cuffH - 0.004, BEANIE.cuffH + 0.002, e)) + BEANIE.slouch * top * backK + BEANIE.crown * top; },
      extra: { attrs: { cap: 1 }, fill: (i, v, p, q, ex) => { ex.cap[i] = p.y - edge(p); } },
    });
    if (!S) continue;
    // (a clean edge: a triangle wholly under the edge dropped; one across it kept and cut per pixel where its height over
    // the edge crosses nothing (the material's alpha test), so the cap ends in one smooth line round the head, not in the
    // head's triangles' saw teeth)
    const g = S.g, C = g.attributes.cap, Pq = g.attributes.position, keep = [];
    for (let t = 0; t < C.count; t += 3) if (C.getX(t) > 0 || C.getX(t + 1) > 0 || C.getX(t + 2) > 0) keep.push(t, t + 1, t + 2);
    if (!keep.length) continue;
    void Pq;
    g.setIndex(keep);
    // (the rib's wrap: u round the head, v up it; the cuff's rib the same, lit by the knit's normal)
    const P = g.attributes.position, U = g.attributes.uv, cx = F.mid.x, cz = F.mid.z, NU = 34;
    for (let i = 0; i < P.count; i++) U.setXY(i, (Math.atan2(P.getX(i) - cx, P.getZ(i) - cz) / (2 * Math.PI) + 0.5) * NU, P.getY(i) / KNIT.h * 1.3);
    for (let t = 0; t < P.count; t += 3) { const u = [U.getX(t), U.getX(t + 1), U.getX(t + 2)], hi = Math.max(...u), lo = Math.min(...u); if (hi - lo > NU / 2) for (let k = 0; k < 3; k++) if (u[k] < NU / 2) U.setX(t + k, u[k] + NU); }
    parts.push({ src: grp[0], g });
  }
  if (!parts.length) return null;
  const { map, nrm } = knitMaps(false);
  // (matte wool: no sheen to read as a swim cap's gloss, the rib's relief strong, a charcoal a step lighter than the leather)
  const mat = new THREE.MeshStandardNodeMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(2.2, 2.2), color: '#5A5A62', roughness: 1, metalness: 0, side: THREE.DoubleSide });
  // (the cuff turned up: a band a shade lighter, its fold a dark line over it; the rib upright all round)
  { const cap = attribute('cap'), cuffK = float(1).sub(smoothstep(BEANIE.cuffH - 0.003, BEANIE.cuffH + 0.001, cap)), fold = smoothstep(0.004, 0.0, cap.sub(BEANIE.cuffH).abs());
    mat.colorNode = texture(map).rgb.mul(vec3(0.42, 0.42, 0.46)).mul(cuffK.mul(0.25).add(1)).mul(float(1).sub(fold.mul(0.55))); }
  mat.emissiveNode = coolRim(0.25); mat.name = 'beanie'; mat.opacityNode = smoothstep(-0.0005, 0.0005, attribute('cap')); mat.alphaTest = 0.5;
  return bindAll(parts, mat, 'beanie');
}

const MAKERS = { balaclava, 'balaclava-knit-white': (fig) => balaclava(fig, 'knit-white'), 'balaclava-black': (fig) => balaclava(fig, 'black'), ...Object.fromEntries(GRIN_STYLES.map((g) => [`balaclava-${g}`, (fig) => balaclava(fig, g)])), gloves, earbuds, 'earbuds-call': (fig) => earbuds(fig, 1.35), watch, 'cord-glasses': cordGlasses, blanket, sling, hivis, raincoat, puffer, 'all-black': allBlack, goggles, 'gun-sling': (fig) => gunSling(fig, false), 'neck-band': (fig) => neckBand(fig), 'neck-band-slate': (fig) => neckBand(fig, { color: '#3e4256' }), 'face-lift': (fig) => faceLift(fig),
  // (C3.4, the owner: "Mandi glows white", her fur as Mandi's Revenge shows it: the same lift on her coat, of the fur's own
  // white (its texture and its folds kept: strongest where it turns to the lens), never a flat glow and never a colour)
  'fur-lift': (fig) => faceLift(fig, 0.5, /^coat$/, 'fur-lift'),
  // (C5.2, the owner: "she must glow white without the face and coat burning to a flat blob" (the night street's bloom): the
  // coat is white fur at 0.86 now, so its own lift and its rim about half: it reads white in the dark grade, no ghost)
  'fur-lift-soft': (fig) => faceLift(fig, 0.36, /^coat$/, 'fur-lift-soft'),
  // (C5.3, the owner: "Jenna's coat STILL isn't white (cream/beige with dark streak edges in every shot)": on the neutral
  // coat of mandi-c53 (HotelWeek/cast/c53/coatwhite.mjs) a lift with its colour taken out (no warm cast from an amber key)
  // and a small even white floor, its fringe with it, so the fur reads white in the dark grade without burning out)
  'cloth-smooth': (fig) => clothSmooth(fig), 'skin-smooth': skinSmooth,
  // (C5.3 round 2, the coordinator on the first stills: a bloom halo on the coat's lit edge (the ghost glow back: the
  // rim's light on top of the lift) and the edges still stacked paper sheets. The lift as before (neutral, no warm cast), the hero
  // rim off the coat ('hero-glam-hair': her hair and glasses only), and the coat's silhouette feathered (furEdge))
  'fur-white': (fig) => furWhite(fig), 'hero-glam-hair': (fig) => heroGlam(fig, 0), 'hero-glam-soft': (fig) => heroGlam(fig, 0.36),
  // (C3.4, the owner's verdict on the hero path, "worse not better": the coat lost its glow and her skin went orange. 'fur-glow':
  // the fur's own white lifted harder toward the lens, over an even white glow of about half C3.3's flat dye (0.16), so the coat
  // glows and its texture still reads; 'face-lift-neutral': her face's key lifted with its colour half taken out (no orange))
  'fur-glow': (fig) => faceLift(fig, 0.62, /^coat$/, 'fur-glow', { base: 0.075 }),
  'face-lift-neutral': (fig) => faceLift(fig, 0.24, /^skin$/, 'face-lift-neutral', { neutral: 0.6 }), 'hero-glam': heroGlam, 'collar-band': (fig) => neckBand(fig, { color: '#ECECE8', short: true }), 'slung-smg': (fig) => gunSling(fig, true), beanie, 'face-paint': facePaint, 'leather-long': (fig) => leather(fig, 'long'), 'leather-moto': (fig) => leather(fig, 'moto'), 'leather-belted': (fig) => leather(fig, 'belted') };
export function wear(fig, kind, on = true) {
  if (!fig?.root || !MAKERS[kind]) return null;
  const W = (fig.wardrobe ||= {});
  if (!(kind in W)) { if (!on) return null; try { W[kind] = MAKERS[kind](fig); } catch (e) { console.warn('[storyrun] wardrobe', kind, e); W[kind] = null; } }
  const m = W[kind]; if (m) m.visible = !!on;
  // (a balaclava over the head: the hair and the brows under it not drawn, nor the glasses)
  // (the beanie over the mask: a MakeHuman head's braid or bun under it, never through the knit)
  if (kind === 'beanie') fig.root.traverse((o) => { if (o.isMesh && /^(braid|bun|hair|hairShell|hairUnder|hairCards|hair-locks)$/.test(o.material?.name || '')) { if (o.userData.wardrobeVis == null) o.userData.wardrobeVis = o.visible; o.visible = on ? false : o.userData.wardrobeVis; } });
  if (String(kind).startsWith('balaclava')) fig.root.traverse((o) => { if (o.isMesh && (kind === 'balaclava-black' ? /^(hair|hairShell|hairUnder|hairCards|brows|beard|cap)$/ : /^(hair|hairShell|hairUnder|hairCards|brows|beard)$/).test(o.material?.name || '') || o.name === 'eyewear') { if (o.userData.wardrobeVis == null) o.userData.wardrobeVis = o.visible; o.visible = on ? false : o.userData.wardrobeVis; } });
  return m;
}

/* -------------------------------------------------------------------- the things in hand -- */
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.5, ...o });
// (a canvas weave, light grey, made once: the bag's cloth read as cloth at a close lens; 64 x 64, repeat)
let _weave = null;
function weaveMap() {
  if (_weave) return _weave;
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = ((x >> 1) + (y >> 1)) & 1, n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1, v = Math.round(214 + 14 * w + 10 * Math.abs(n));
    const o = (y * N + x) * 4; data[o] = data[o + 1] = data[o + 2] = Math.min(255, v); data[o + 3] = 255; }
  _weave = new THREE.DataTexture(data, N, N); _weave.wrapS = _weave.wrapT = THREE.RepeatWrapping; _weave.repeat.set(16, 10); _weave.colorSpace = THREE.SRGBColorSpace; _weave.needsUpdate = true;
  return _weave;
}
let paperTex = null;
function bagTex() {
  if (paperTex) return paperTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#B8915E'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '90,60,30' : '230,200,150'},${0.05 + Math.random() * 0.06})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1); }
  for (let i = 0; i < 6; i++) { x.strokeStyle = 'rgba(80,55,30,0.18)'; x.beginPath(); x.moveTo(0, 20 * i + Math.random() * 6); x.lineTo(128, 20 * i + Math.random() * 6); x.stroke(); }
  paperTex = new THREE.CanvasTexture(c); paperTex.colorSpace = THREE.SRGBColorSpace; paperTex.userData.keep = true;
  return paperTex;
}
// a phone's screen mid-call: dark, a caller's circle, the timer, the red end key (no brand, no words but the caller's
// initial)
let callTex = null;
function callScreen() {
  if (callTex) return callTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 276; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 276); gr.addColorStop(0, '#22364A'); gr.addColorStop(1, '#0D141C'); x.fillStyle = gr; x.fillRect(0, 0, 128, 276);
  x.fillStyle = '#E0A33A'; x.beginPath(); x.arc(64, 78, 26, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#1A1208'; x.font = 'bold 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('D', 64, 80);
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(40, 118, 48, 6); x.fillStyle = 'rgba(120,230,150,0.9)'; x.fillRect(50, 132, 28, 4);
  for (const [cx, col] of [[34, '#3A4048'], [94, '#3A4048']]) { x.fillStyle = col; x.beginPath(); x.arc(cx, 205, 13, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#E5483B'; x.beginPath(); x.arc(64, 240, 15, 0, Math.PI * 2); x.fill();
  callTex = new THREE.CanvasTexture(c); callTex.colorSpace = THREE.SRGBColorSpace; callTex.userData.keep = true;
  return callTex;
}
// each thing's own origin where the hand holds it: +z along the fingers (a pistol's barrel the way the forearm points),
// +y the back of the hand
let _towelTex = null;
function towelTex() {
  if (_towelTex) return _towelTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#D9D0BF'; x.fillRect(0, 0, 256, 256);
  // (the weave: fine warm grey threads both ways)
  for (let i = 0; i < 256; i += 2) { x.fillStyle = `rgba(120,108,92,${0.06 + 0.05 * ((i * 7) % 3) / 2})`; x.fillRect(i, 0, 1, 256); x.fillRect(0, i, 256, 1); }
  // (the red stripes of its edge, at the fold)
  x.fillStyle = '#A8343A'; for (const y of [18, 32, 46]) x.fillRect(0, y, 256, 6);
  // (a small dark bloom soaking through at the middle: no gore)
  const g = x.createRadialGradient(128, 136, 6, 128, 136, 92); g.addColorStop(0, 'rgba(84,12,16,0.95)'); g.addColorStop(0.45, 'rgba(112,22,24,0.75)'); g.addColorStop(0.8, 'rgba(130,40,38,0.3)'); g.addColorStop(1, 'rgba(130,40,38,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _towelTex = t; return t;
}
export function thing(kind) {
  const g = new THREE.Group(); g.name = 'hw-' + kind;
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  if (kind === 'pistol') {
    // (Goonstown Phase C, the gun assets: a full-size polymer-framed pistol, modelled here in code (our own work, no
    // download, no maker's mark): the slide a bevelled extrusion of its side profile with the front cut back, cocking
    // serrations front and rear, the ejection port, the barrel's hood and crown, three-dot sights; the frame with its
    // dust-cover rail, the trigger guard as one bent loop, the trigger; the grip raked back with its stippled panels, the
    // beavertail and the magazine's base plate. Origin in the palm at the grip's middle; the barrel along +z, the slide +y)
    const slide = std({ color: '#2A2C30', metalness: 0.6, roughness: 0.36 }), poly = std({ color: '#141518', roughness: 0.6 }), stip = std({ color: '#101113', roughness: 0.92 });
    const dark = std({ color: '#050505', roughness: 0.9 }), steel = std({ color: '#5C6066', metalness: 0.8, roughness: 0.3 }), dot = std({ color: '#E8E8E0', emissive: '#7A7A70', roughness: 0.5 });
    const ext = (pts, depth, bevel = 0.0016) => { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y))); sh.closePath();
      const g2 = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
      g2.translate(0, 0, -(depth - 2 * bevel) / 2); g2.rotateY(-Math.PI / 2); return g2; };
    // (the slide: 19 cm, its nose cut back under the front sight)
    add(ext([[-0.03, 0.05], [0.15, 0.05], [0.158, 0.058], [0.158, 0.068], [0.15, 0.077], [-0.022, 0.077], [-0.032, 0.07]], 0.024), slide, 0, 0, 0);
    for (let i = 0; i < 7; i++) { add(new THREE.BoxGeometry(0.0246, 0.019, 0.0012), dark, 0, 0.064, -0.024 + i * 0.0032); }
    for (let i = 0; i < 4; i++) { add(new THREE.BoxGeometry(0.0246, 0.016, 0.0012), dark, 0, 0.063, 0.118 + i * 0.0032); }
    add(new THREE.BoxGeometry(0.0052, 0.007, 0.032), dark, 0.0102, 0.071, 0.052); // the ejection port, the right side
    add(new THREE.BoxGeometry(0.009, 0.004, 0.03), steel, 0.0086, 0.0745, 0.052); // the barrel's hood in it
    add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 14), steel, 0, 0.0625, 0.157, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0068, 12), dark, 0, 0.0625, 0.1572, Math.PI / 2);
    // (sights: a post up front, a notch at the back, three white dots)
    add(new THREE.BoxGeometry(0.004, 0.006, 0.007), slide, 0, 0.08, 0.142); add(new THREE.SphereGeometry(0.0012, 6, 4), dot, 0, 0.081, 0.1385);
    add(new THREE.BoxGeometry(0.0062, 0.0055, 0.008), slide, 0.0055, 0.0795, -0.022); add(new THREE.BoxGeometry(0.0062, 0.0055, 0.008), slide, -0.0055, 0.0795, -0.022);
    add(new THREE.SphereGeometry(0.0011, 6, 4), dot, 0.0055, 0.0808, -0.0255); add(new THREE.SphereGeometry(0.0011, 6, 4), dot, -0.0055, 0.0808, -0.0255);
    // (the frame: the dust cover with its rail slots, the trigger guard, the trigger)
    add(ext([[-0.035, 0.03], [0.135, 0.03], [0.14, 0.036], [0.14, 0.05], [-0.035, 0.05]], 0.022), poly, 0, 0, 0);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.0225, 0.003, 0.004), dark, 0, 0.0305, 0.085 + i * 0.012);
    const guard = new THREE.TorusGeometry(0.019, 0.0032, 6, 18, Math.PI * 1.15); const gm = add(guard, poly, 0, 0.03, 0.03, 0, Math.PI / 2, Math.PI * 0.92); gm.scale.set(1, 1, 1.25);
    add(new THREE.BoxGeometry(0.005, 0.017, 0.005), steel, 0, 0.024, 0.029, -0.25);
    // (the grip, raked back, the stippled panels either side, the beavertail, the magazine's base)
    const rake = 0.32;
    const grip = add(ext([[-0.03, 0.04], [0.016, 0.04], [0.012, -0.06], [0.006, -0.068], [-0.042, -0.068], [-0.046, -0.06], [-0.044, 0.02], [-0.05, 0.045]], 0.028, 0.003), poly, 0, 0, 0);
    grip.rotation.x = -rake;
    for (const sx of [1, -1]) { const p = add(new THREE.BoxGeometry(0.0012, 0.07, 0.04), stip, sx * 0.0142, -0.012, -0.012); p.rotation.x = -rake; }
    const mag = add(new THREE.BoxGeometry(0.03, 0.007, 0.054), poly, 0, -0.072, -0.03); mag.rotation.x = -rake;
    g.userData.grip = true;
  } else if (kind === 'smg') {
    // (C3.3, the robbery's compact SMG, modelled here in code (our own work, no maker's mark): a squared receiver with its
    // top rail and a low sight, a short barrel in a ventilated shroud and a thread cap, the magazine in front of the
    // trigger guard, a vertical foregrip, the stock folded along the left side, sling loops front and back. Black polymer
    // and dark steel. Origin in the palm at the pistol grip's middle; the barrel along +z, the top +y)
    const poly = std({ color: '#121315', roughness: 0.62 }), steel = std({ color: '#2B2D31', metalness: 0.75, roughness: 0.34 }), dark = std({ color: '#050506', roughness: 0.85 });
    add(new RoundedBoxGeometry(0.046, 0.062, 0.25, 2, 0.006), steel, 0, 0.068, 0.07);
    add(new THREE.BoxGeometry(0.02, 0.008, 0.2), dark, 0, 0.103, 0.07);
    for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.022, 0.004, 0.006), steel, 0, 0.109, -0.015 + i * 0.022);
    add(new THREE.BoxGeometry(0.016, 0.022, 0.03), steel, 0, 0.12, 0.0);
    add(new THREE.CylinderGeometry(0.019, 0.019, 0.1, 14), poly, 0, 0.066, 0.24, Math.PI / 2);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.04, 0.006, 0.012), dark, 0, 0.083, 0.205 + i * 0.022);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 12), steel, 0, 0.066, 0.305, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.031, 10), dark, 0, 0.066, 0.3055, Math.PI / 2);
    const grip = add(new RoundedBoxGeometry(0.03, 0.105, 0.042, 2, 0.006), poly, 0, -0.018, -0.005); grip.rotation.x = -0.28;
    const guard = add(new THREE.TorusGeometry(0.02, 0.003, 6, 16, Math.PI), poly, 0, 0.036, 0.035, 0, Math.PI / 2, Math.PI); guard.scale.set(1, 0.9, 1.2);
    add(new THREE.BoxGeometry(0.004, 0.016, 0.005), steel, 0, 0.03, 0.032, -0.2);
    const mag = add(new RoundedBoxGeometry(0.026, 0.15, 0.036, 2, 0.004), dark, 0, -0.035, 0.095); mag.rotation.x = 0.12;
    add(new THREE.CylinderGeometry(0.013, 0.015, 0.085, 12), poly, 0, 0.0, 0.2);
    for (const [y, z] of [[0.05, -0.07], [0.08, 0.12]]) add(new THREE.BoxGeometry(0.03, 0.04, 0.012), steel, 0, 0, 0).position.set(-0.027, y, z);
    for (const y of [0.05, 0.09]) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 8), steel, -0.028, y, 0.03, Math.PI / 2);
    add(new THREE.BoxGeometry(0.008, 0.05, 0.012), poly, -0.028, 0.07, 0.135);
    add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), steel, 0.025, 0.07, -0.05, 0, Math.PI / 2, 0);
    add(new THREE.TorusGeometry(0.008, 0.0018, 6, 12), steel, 0.025, 0.07, 0.17, 0, Math.PI / 2, 0);
    g.userData.grip = true; g.userData.level = true; g.userData.len = 0.31;
  } else if (kind === 'towel') {
    // (C3.4, the owner: "the bug is still here in Jake's hands": the towel was thin boxes laid in each other (its stripes and
    // its top fold on its own faces), which fought in the depth buffer into white shards and paper planes round his fingers.
    // Now one soft pad of folded cloth: a rounded block 4.5 cm thick, its weave, its red stripes at the fold and a small dark
    // bloom at its middle painted on it (one surface, nothing to fight), a matte cotton)
    // (C4.1, the owner's live play: "Jake pressing a white box on Victor's chest reads as nonsense". The pad read as a
    // block: a hard-edged slab, near white. Now a crumpled cloth bunched in his hands: one soft sheet heaped in folds,
    // its edges drooping off the body, soaked dark red through the middle, so it reads as a towel pressed on a wound)
    const cloth = std({ map: towelTex(), roughness: 0.97, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(0.3, 0.24, 24, 20); geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x / 0.15, z / 0.12);
      const heap = 0.035 * Math.max(0, 1 - r * r) + 0.008 * Math.sin(x * 61 + z * 23) * Math.cos(z * 47 - x * 19) + 0.006 * Math.sin(x * 113 - z * 71);
      P.setY(i, heap - 0.03 * Math.max(0, r - 0.75)); }
    geo.computeVertexNormals();
    add(geo, cloth, 0, 0.0, 0);
  } else if (kind === 'recorder') {
    // (the market's security recorder: the places crew's DVR (dvr.js, round 3; it had been a plain black box), set as
    // heroCarry holds it: on its end, the bezel and its lights to the front, the lid outward, the cut cords hanging; its
    // hand socket is the Object3D 'grip' (userData.grip))
    return dvr({ carry: true });
  } else if (kind === 'bag') {
    // (a paper grocery bag, its top rolled, the greens over it; held by its top: the origin at the hand, the bag below)
    const paper = std({ map: bagTex(), roughness: 0.95 });
    add(new THREE.BoxGeometry(0.26, 0.33, 0.16), paper, 0, -0.2, 0);
    add(new THREE.BoxGeometry(0.262, 0.03, 0.162), std({ color: '#9C784A', roughness: 0.95 }), 0, -0.04, 0);
    const greens = std({ color: '#3F7A2E', roughness: 0.9 }); for (let i = 0; i < 5; i++) add(new THREE.IcosahedronGeometry(0.035, 0), greens, -0.07 + i * 0.035, -0.02 + (i % 2) * 0.02, (i % 3 - 1) * 0.03);
    add(new THREE.SphereGeometry(0.032, 10, 8), std({ color: '#2E3A1C', roughness: 0.4 }), 0.06, -0.01, 0.04);
  } else if (kind === 'tickets') {
    // (a fan of scratch tickets)
    const cols = ['#E04A3A', '#3A8AE0', '#E0B83A', '#3AB87A'];
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.052, 0.0012, 0.1), std({ color: cols[i], roughness: 0.6 }), 0, i * 0.0013, 0.03, 0, -0.25 + i * 0.17);
    g.userData.len = 0.05;
  } else if (kind === 'phone') {
    // (round 2, 04: a phone, not a slab: a rounded body, a dark glass front and the lit call on it (a caller's circle, the
    // timer, the red end key), the screen on +y, its length along +z)
    const body = new RoundedBoxGeometry(0.072, 0.0085, 0.152, 3, 0.0055);
    add(body, new THREE.MeshPhysicalMaterial({ color: '#1A1B1E', metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }));
    const scr = add(new THREE.PlaneGeometry(0.066, 0.143), new THREE.MeshBasicMaterial({ map: callScreen(), toneMapped: false }), 0, 0.00435, 0, -Math.PI / 2); scr.castShadow = false;
    g.userData.len = 0.075; g.userData.phone = true;
  } else if (kind === 'pencil') {
    add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.17, 6), std({ color: '#F2C230', roughness: 0.5 }));
    add(new THREE.ConeGeometry(0.0035, 0.018, 6), std({ color: '#E8D2A8', roughness: 0.8 }), 0, 0.094, 0);
    add(new THREE.CylinderGeometry(0.0037, 0.0037, 0.012, 8), std({ color: '#B0B0B0', metalness: 0.7, roughness: 0.3 }), 0, -0.088, 0);
    add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.009, 8), std({ color: '#E88A9A', roughness: 0.8 }), 0, -0.098, 0);
  } else if (kind === 'coffee') {
    // (s2 round 1, Mission 03's "Vietnamese iced coffee, from Larkin Street": a clear takeaway cup, the coffee and its
    // milk in two layers under the ice line, a domed lid and a black straw. Origin at the hand's grip, halfway up; its
    // axis +y)
    // (the drink seen through a clear cup is the cup: the coffee's dark brown under a clear-coat gloss, its milk a band at
    // the top, a clear domed lid; a see-through shell over it read as a white paper cup under the street's sky)
    const coffee = new THREE.MeshPhysicalMaterial({ color: '#4A2C17', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
    const milk = new THREE.MeshPhysicalMaterial({ color: '#B58A5E', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 });
    add(new THREE.CylinderGeometry(0.0325, 0.0272, 0.105, 18), coffee, 0, -0.0175, 0);
    add(new THREE.CylinderGeometry(0.0335, 0.0325, 0.035, 18), milk, 0, 0.0525, 0);
    const lid = add(new THREE.SphereGeometry(0.035, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#EEF2F4', roughness: 0.2, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.07, 0); lid.scale.y = 0.35; lid.castShadow = false;
    add(new THREE.TorusGeometry(0.0338, 0.0022, 6, 20), std({ color: '#DDE3E6', roughness: 0.3 }), 0, 0.07, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 8), std({ color: '#111111', roughness: 0.4 }), 0.006, 0.08, 0.004, 0.08, 0, -0.1);
    g.userData.held = 'cup';
  } else if (kind === 'envelope') {
    // (Mission 03's favour, "Held an envelope while Doug tied his shoe". s2 round 2 (critics s2r1-05: "a tiny tan patch
    // beside his thigh, the hand open; on the phone it does not read"): a 9 x 12 clasp envelope, 23 x 31 cm, a little
    // fat with what is in it, held by its top edge, the hand closed on it (HOLD.flat). Its length down from the hand
    // (+z along the fingers), its face toward his thumb (+y); on its back (-y, the side the chase lens behind him sees)
    // the darker flap folded down over it, its brass clasp and the seam, so it reads as an envelope from either side)
    const manila = std({ color: '#CFAE72', roughness: 0.88 }), shade = std({ color: '#B39257', roughness: 0.85 }), brass = std({ color: '#B8923E', metalness: 0.7, roughness: 0.35 });
    const L = 0.31, Wd = 0.23, T = 0.007, z0 = -0.035;
    add(new RoundedBoxGeometry(Wd, T, L, 2, 0.0025), manila, 0, 0, z0 + L / 2);
    // (the flap over the top fifth of the back, its corners cut, and its shadow line)
    const flap = new THREE.Shape(); flap.moveTo(-Wd / 2 + 0.004, 0); flap.lineTo(Wd / 2 - 0.004, 0); flap.lineTo(Wd / 2 - 0.03, 0.075); flap.lineTo(-Wd / 2 + 0.03, 0.075); flap.closePath();
    add(new THREE.ShapeGeometry(flap), shade, 0, -T / 2 - 0.0007, z0 + 0.012, Math.PI / 2, 0, 0);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.0022, 12), brass, 0, -T / 2 - 0.0016, z0 + 0.085);
    add(new THREE.BoxGeometry(0.004, 0.0024, 0.02), brass, 0, -T / 2 - 0.0022, z0 + 0.085);
    // (the seam down the back's middle)
    add(new THREE.BoxGeometry(0.003, 0.001, L - 0.09), shade, 0, -T / 2 - 0.0006, z0 + 0.09 + (L - 0.09) / 2);
    g.userData.held = 'flat';
  } else if (kind === 'canvas-bag') {
    // (Mission 04: the bag Det. Doug takes out of the van. s2 round 2 (critics s2r1-14, the beat's namesake prop: "a
    // smooth green cylinder with a black end cap"): an olive canvas holdall, 52 x 28 x 26 cm, made here: a soft body
    // (a superellipse section, its ends rounded in, its top drawn up into a ridge by the handles and its bottom sagging,
    // the cloth's slack in shallow folds), piping round its two end panels, a zip along the top with its pull, and two
    // webbing handles from its sides up into his hand, where their wrap is. Origin at the hand (the
    // wrap), the bag below it; +x along the bag. Three draws (canvas, webbing, metal))
    const canvasMat = std({ color: '#6F6C48', roughness: 0.93, map: weaveMap() }), webMat = std({ color: '#26251F', roughness: 0.85 }), metal = std({ color: '#8C8C88', metalness: 0.8, roughness: 0.35 });
    const LEN = 0.52, HY = 0.14, HZ = 0.13, TOP = -0.15, NU = 40, NV = 36, pos = [], uvs = [], idx = [];
    const cy = TOP - HY;
    for (let i = 0; i <= NU; i++) { const u = i / NU, x = (u - 0.5) * LEN, e = Math.abs(2 * u - 1), end = Math.pow(Math.max(0, 1 - Math.pow(e, 7)), 0.22);
      for (let j = 0; j <= NV; j++) { const v = j / NV, t = v * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        // (the section: a superellipse, flatter at the bottom; y up (sin), z across (cos))
        let yy = HY * Math.sign(sn) * Math.pow(Math.abs(sn), sn < 0 ? 0.55 : 0.8), zz = HZ * Math.sign(c) * Math.pow(Math.abs(c), 0.7);
        // (the top drawn up into a ridge between the handles' tabs, the bottom sagging in the middle)
        if (sn > 0) { yy += 0.03 * Math.pow(sn, 6) * (1 - e * e); zz *= 1 - 0.35 * Math.pow(sn, 5) * (1 - e * e); } else yy -= 0.012 * (1 - e * e) * -sn;
        // (folds: the slack of the cloth, shallow, across the bag and along it)
        const fold = 0.0055 * Math.sin(u * 23 + v * 9) * Math.sin(v * 11 + 1.3) + 0.004 * Math.sin(u * 9 - v * 17) + 0.003 * Math.sin(v * 31) * (1 - e);
        const r = Math.hypot(yy, zz) || 1, k = end * (1 + fold / r);
        pos.push(x, cy + yy * k, zz * k); uvs.push(u * 3, v * 2); } }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b2 = a + NV + 1; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
    const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); body.setIndex(idx); body.computeVertexNormals();
    add(body, canvasMat);
    const web = [], met = [];
    // (the piping round each end panel: a ring at the ends' turn)
    for (const sx of [-1, 1]) { const ring = []; const u = sx > 0 ? 0.93 : 0.07, i = Math.round(u * NU); for (let j = 0; j <= NV; j++) { const o = (i * (NV + 1) + j) * 3; ring.push(new THREE.Vector3(pos[o], pos[o + 1], pos[o + 2]).multiplyScalar(1.0)); }
      web.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 48, 0.0035, 5, true)); }
    // (the zip: a dark tape along the ridge, its teeth, the slider and its pull at one end)
    const ridge = []; for (let i = 6; i <= NU - 6; i++) { const j = Math.round(NV / 4), o = (i * (NV + 1) + j) * 3; ridge.push(new THREE.Vector3(pos[o], pos[o + 1] + 0.002, pos[o + 2])); }
    web.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridge), 40, 0.0042, 5, false));
    { const at = ridge[Math.round(ridge.length * 0.7)]; met.push(new THREE.BoxGeometry(0.024, 0.009, 0.016).translate(at.x, at.y + 0.004, at.z)); met.push(new THREE.BoxGeometry(0.006, 0.003, 0.03).translate(at.x + 0.006, at.y + 0.002, at.z + 0.022)); }
    // (the handles: webbing from a stitched tab on each side, up into the hand, wrapped together there)
    for (const sz of [-1, 1]) { const tabs = []; for (const sx of [-1, 1]) { const x = sx * 0.13, z = sz * HZ * 0.72, y = TOP - 0.03;
        tabs.push(new THREE.Vector3(x, y, z)); }
      const curve = new THREE.CatmullRomCurve3([tabs[0], new THREE.Vector3(-0.08, TOP + 0.04, sz * 0.05), new THREE.Vector3(-0.025, -0.005, sz * 0.012), new THREE.Vector3(0.025, -0.005, sz * 0.012), new THREE.Vector3(0.08, TOP + 0.04, sz * 0.05), tabs[1]]);
      web.push(new THREE.TubeGeometry(curve, 40, 0.0045, 5, false).scale(1, 1, 0.55)); }
    web.push(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10).rotateZ(Math.PI / 2).translate(0, -0.004, 0));
    const strip = (list) => list.map((q) => { const n = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
    add(mergeGeometries(strip(web), false), webMat); add(mergeGeometries(strip(met), false), metal);
    g.userData.held = 'hang';
  } else if (HWSR_THINGS[kind]) {
    // (hwsr characters, Acts II-III: the story's other hand props, HWSR_THINGS below)
    return HWSR_THINGS[kind](g, add);
  } else return null;
  return g;
}
/* ------------------------------------------------- hwsr characters: Acts II-III hand props -- */
// (the speed run's characters crew, 1 Dec: the props the story hands its people in Acts II and III. Each built here, its
// origin where the hand holds it, `held` the hold it takes (HOLD: 'cup' upright in the hand's hollow, 'flat' pinched by
// its top edge, 'hang' under the closed fingers, 'tray' flat on the palm at the shoulder). A set person's `prop` takes
// any of them in the right hand (sets.js holdProp: `grip` along the forearm, `phone` screen up to the eyes); a shot's
// act `hold: { R, L }` takes the ones with a `held`. Ids: flute tray package flashlight remote tea-cup tumbler card
// ultrasound folder book usb keycard umbrella watch-box cuffs tablet controller cigarette avocado junie-phone
// phone-photo phone-video)
const _screens = new Map();
function screenTex(kind, w = 128, h = 276) {
  if (_screens.has(kind)) return _screens.get(kind);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const fig = (cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy - 18 * s, 6 * s, 0, Math.PI * 2); x.fill(); x.fillRect(cx - 7 * s, cy - 11 * s, 14 * s, 22 * s); x.fillRect(cx - 6 * s, cy + 11 * s, 5 * s, 16 * s); x.fillRect(cx + 1 * s, cy + 11 * s, 5 * s, 16 * s); };
  if (kind === 'junie') {
    // (a generic post: the poster's circle and handle bars, a photo of Jake, the caption, the hearts row; no app's marks)
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#C9A26B'; x.beginPath(); x.arc(16, 20, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = '#2A2A2A'; x.fillRect(30, 15, 50, 5); x.fillStyle = '#9A9A9A'; x.fillRect(30, 23, 30, 4);
    const gr = x.createLinearGradient(0, 36, 0, 160); gr.addColorStop(0, '#6A7F96'); gr.addColorStop(1, '#2E2A28'); x.fillStyle = gr; x.fillRect(0, 36, w, 124);
    x.fillStyle = '#C8A07E'; x.beginPath(); x.arc(64, 82, 20, 0, Math.PI * 2); x.fill(); x.fillStyle = '#1E1A18'; x.fillRect(42, 58, 44, 14);
    x.strokeStyle = '#111'; x.lineWidth = 2; x.beginPath(); x.arc(56, 84, 6, 0, Math.PI * 2); x.arc(72, 84, 6, 0, Math.PI * 2); x.stroke(); x.fillStyle = '#121212'; x.fillRect(30, 104, 68, 56);
    x.fillStyle = '#111111'; x.font = 'bold 15px system-ui, sans-serif'; x.textAlign = 'left'; x.fillText('Thirteen years.', 8, 184); x.fillText('Do not disturb.', 8, 203);
    x.fillStyle = '#E0245E'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(14 + i * 26, 226, 6, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#7A7A7A'; x.font = '11px system-ui, sans-serif'; x.fillText('2.4M', 92, 230);
  } else if (kind === 'photo') {
    // (a still of Jake carrying the recorder out of the market: the shop's lit door, a man with a black box in his arms)
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8FA9C2'); gr.addColorStop(0.5, '#C9B79A'); gr.addColorStop(1, '#4A4440'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#6B3A2A'; x.fillRect(10, 60, 108, 110); x.fillStyle = '#F2D27A'; x.fillRect(46, 92, 36, 78); x.fillStyle = '#2B2B2B'; x.fillRect(10, 52, 108, 12);
    fig(64, 196, 2.1, '#151515'); x.fillStyle = '#0A0A0A'; x.fillRect(48, 168, 32, 20); x.fillStyle = '#C8A07E'; x.beginPath(); x.arc(64, 154, 10, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, h - 26, w, 26); x.fillStyle = '#FFFFFF'; x.fillRect(10, h - 16, 60, 4);
  } else if (kind === 'video') {
    // (the frozen frame: the masked man in the doorway, grainy, the paused bar under it)
    x.fillStyle = '#1C1F22'; x.fillRect(0, 0, w, h); x.fillStyle = '#3A4046'; x.fillRect(8, 50, 112, 150);
    for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`; x.fillRect(8 + Math.random() * 112, 50 + Math.random() * 150, 1, 1); }
    fig(64, 140, 2.2, '#0B0B0C'); x.fillStyle = '#5A5F66'; x.fillRect(57, 92, 4, 3); x.fillRect(67, 92, 4, 3);
    x.fillStyle = '#FFFFFF'; x.fillRect(54, 218, 6, 16); x.fillRect(66, 218, 6, 16); x.fillStyle = '#555'; x.fillRect(10, 246, 108, 3); x.fillStyle = '#E5483B'; x.fillRect(10, 246, 70, 3);
  } else if (kind === 'dome') {
    // (the tablet: the bridge's sensor dome clip, a grey dome on a girder against the bay, the play bar)
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7E95AA'); gr.addColorStop(1, '#3B4A57'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#B4462E'; x.fillRect(0, h * 0.62, w, 14); x.fillStyle = '#D9DCDF'; x.beginPath(); x.arc(w * 0.5, h * 0.62, 26, Math.PI, 0); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, h - 22, w, 22); x.fillStyle = '#FFFFFF'; x.fillRect(8, h - 12, w * 0.55, 3);
  } else if (kind === 'scan') {
    // (an ultrasound print: black, the grey fan of the scan, a small bright shape in it, the white border and the strip)
    x.fillStyle = '#F4F4F2'; x.fillRect(0, 0, w, h); x.fillStyle = '#050505'; x.fillRect(6, 6, w - 12, h - 26);
    const g2 = x.createRadialGradient(w / 2, 10, 4, w / 2, 10, h * 0.75); g2.addColorStop(0, '#9A9A9A'); g2.addColorStop(1, '#1A1A1A'); x.fillStyle = g2;
    x.beginPath(); x.moveTo(w / 2, 10); x.arc(w / 2, 10, h * 0.62, Math.PI * 0.28, Math.PI * 0.72); x.closePath(); x.fill();
    x.fillStyle = '#DADADA'; x.beginPath(); x.ellipse(w / 2, h * 0.46, 13, 9, 0.4, 0, Math.PI * 2); x.fill(); x.fillStyle = '#9A9A9A'; x.fillRect(10, 12, 40, 3);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; _screens.set(kind, t); return t;
}
const glassM = () => new THREE.MeshPhysicalMaterial({ color: '#F4F8FA', roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false, clearcoat: 1 });
function phoneWith(g, add, tex, caseColor = '#1A1B1E') {
  add(new RoundedBoxGeometry(0.072, 0.0085, 0.152, 3, 0.0055), new THREE.MeshPhysicalMaterial({ color: caseColor, metalness: 0.3, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 }));
  const scr = add(new THREE.PlaneGeometry(0.066, 0.143), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0.00435, 0, -Math.PI / 2); scr.castShadow = false;
  g.userData.len = 0.075; g.userData.phone = true; g.userData.held = 'flat'; return g;
}
function flatCard(g, add, w, l, t, mat, extra) { add(new THREE.BoxGeometry(w, t, l), mat, 0, 0, l / 2 - 0.02); if (extra) extra(); g.userData.held = 'flat'; return g; }
const HWSR_THINGS = {
  flute: (g, add) => {
    // (a champagne flute held by the stem: the foot, the stem in the hand, the tall bowl, pale gold to the line)
    const gl = glassM(); add(new THREE.CylinderGeometry(0.032, 0.032, 0.002, 20), gl, 0, -0.055, 0); add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.09, 8), gl, 0, -0.01, 0);
    add(new THREE.CylinderGeometry(0.024, 0.012, 0.11, 18, 1, true), gl, 0, 0.09, 0);
    add(new THREE.CylinderGeometry(0.0225, 0.0125, 0.08, 18), new THREE.MeshPhysicalMaterial({ color: '#E9C96A', roughness: 0.15, transparent: true, opacity: 0.8, clearcoat: 1 }), 0, 0.077, 0);
    g.userData.held = 'cup'; return g;
  },
  tray: (g, add) => {
    // (a round silver tray, 36 cm, seven flutes on it; held flat on the palm at the shoulder)
    add(new THREE.CylinderGeometry(0.18, 0.18, 0.008, 32), std({ color: '#C9CCD0', metalness: 0.9, roughness: 0.22 }), 0, 0.006, 0);
    add(new THREE.TorusGeometry(0.18, 0.005, 6, 40), std({ color: '#D5D8DC', metalness: 0.9, roughness: 0.2 }), 0, 0.011, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) { const a = i === 6 ? 0 : i / 6 * Math.PI * 2, r = i === 6 ? 0 : 0.11, sub = new THREE.Group(); sub.position.set(Math.cos(a) * r, 0.066, Math.sin(a) * r);
      HWSR_THINGS.flute(sub, (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); sub.add(m); return m; }); g.add(sub); }
    g.userData.held = 'tray'; return g;
  },
  package: (g, add) => {
    // (a brick in brown paper and clear tape, 30 x 22 x 8 cm, held by its top edge)
    flatCard(g, add, 0.22, 0.3, 0.08, std({ map: bagTex(), roughness: 0.9 }));
    for (const z of [0.03, 0.17]) add(new THREE.BoxGeometry(0.222, 0.082, 0.03), new THREE.MeshPhysicalMaterial({ color: '#D8C9A8', roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.7 }), 0, 0, z);
    return g;
  },
  flashlight: (g, add) => {
    // (a black torch: the barrel along the forearm (+z), the head's lit lens, and a narrow cone of light from it)
    const al = std({ color: '#141416', metalness: 0.6, roughness: 0.45 });
    add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.16, 14), al, 0, 0, 0.03, Math.PI / 2); add(new THREE.CylinderGeometry(0.021, 0.016, 0.045, 16), al, 0, 0, 0.13, Math.PI / 2);
    const lens = add(new THREE.CircleGeometry(0.019, 18), new THREE.MeshBasicMaterial({ color: '#FFF6DE', toneMapped: false }), 0, 0, 0.153); lens.castShadow = false;
    const L = new THREE.SpotLight('#FFF1D6', 6, 14, 0.32, 0.5, 1.6); L.position.set(0, 0, 0.15); L.castShadow = false; const tg = new THREE.Object3D(); tg.position.set(0, 0, 3); g.add(tg); L.target = tg; g.add(L);
    g.userData.grip = true; g.userData.held = 'cup'; return g;
  },
  remote: (g, add) => {
    add(new RoundedBoxGeometry(0.045, 0.018, 0.17, 2, 0.006), std({ color: '#1B1C1F', roughness: 0.55 }), 0, 0, 0.06);
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 8), std({ color: i ? '#4A4D52' : '#C0392B' }), (i % 2 - 0.5) * 0.016, 0.0095, 0.11 - Math.floor(i / 2) * 0.02);
    g.userData.len = 0.07; g.userData.held = 'flat'; return g;
  },
  // (Goonstown Act II: Dana's tea on the women's calls, a plain glazed ceramic cup, warm white, no mark, the tea a dark amber
  // just under its rim, a small handle; held in both hands (sets.js holdProp: `twoHand`), its origin its middle)
  teacup: (g, add) => {
    const pts = [[0, -0.038], [0.028, -0.038], [0.03, -0.035], [0.034, -0.02], [0.039, 0.01], [0.042, 0.032], [0.0435, 0.036], [0.0405, 0.036], [0.038, 0.012], [0.033, -0.018], [0.0, -0.032]].map(([x, y]) => new THREE.Vector2(x, y));
    const glaze = new THREE.MeshPhysicalMaterial({ color: '#EDE7DC', roughness: 0.22, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.15 });
    add(new THREE.LatheGeometry(pts, 32), glaze, 0, 0, 0);
    add(new THREE.CircleGeometry(0.0395, 28), new THREE.MeshPhysicalMaterial({ color: '#5A2E10', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }), 0, 0.03, 0, -Math.PI / 2);
    add(new THREE.TorusGeometry(0.013, 0.0035, 8, 16, Math.PI * 1.25), glaze, 0.044, 0.004, 0, 0, 0, -Math.PI * 0.62);
    g.userData.held = 'cup'; g.userData.twoHand = true; g.userData.len = 0.05; return g;
  },
  'tea-cup': (g, add) => {
    // (a paper cup, its white lid and the brown sleeve)
    add(new THREE.CylinderGeometry(0.043, 0.032, 0.12, 20), std({ color: '#F2EFE8', roughness: 0.8 }), 0, 0, 0);
    add(new THREE.CylinderGeometry(0.041, 0.037, 0.05, 20), std({ color: '#8A6440', roughness: 0.95 }), 0, -0.005, 0);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), std({ color: '#FFFFFF', roughness: 0.4 }), 0, 0.066, 0);
    g.userData.held = 'cup'; return g;
  },
  tumbler: (g, add) => {
    const gl = glassM(); add(new THREE.CylinderGeometry(0.037, 0.034, 0.085, 18, 1, true), gl); add(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 18), gl, 0, -0.037, 0);
    add(new THREE.CylinderGeometry(0.034, 0.032, 0.035, 18), new THREE.MeshPhysicalMaterial({ color: '#B8641E', roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 }), 0, -0.012, 0);
    g.userData.held = 'cup'; return g;
  },
  card: (g, add) => flatCard(g, add, 0.055, 0.09, 0.0008, std({ color: '#F6F3EA', roughness: 0.7 }), () => add(new THREE.CylinderGeometry(0.009, 0.009, 0.0004, 16), std({ color: '#B8923E', metalness: 0.7, roughness: 0.35 }), 0, 0.0006, 0.03)),
  ultrasound: (g, add) => { flatCard(g, add, 0.08, 0.1, 0.0008, std({ color: '#F4F4F2', roughness: 0.4 }));
    for (const s of [1, -1]) add(new THREE.PlaneGeometry(0.076, 0.096), new THREE.MeshStandardMaterial({ map: screenTex('scan', 96, 120), roughness: 0.25 }), 0, s * 0.0005, 0.03, s * -Math.PI / 2, 0, s < 0 ? Math.PI : 0); return g; },
  folder: (g, add) => { flatCard(g, add, 0.235, 0.305, 0.006, std({ color: '#D9B878', roughness: 0.85 })); add(new THREE.BoxGeometry(0.08, 0.0065, 0.015), std({ color: '#C9A866', roughness: 0.85 }), -0.06, 0, -0.025); return g; },
  book: (g, add) => {
    // (a cloth-bound book, dark green, 15 x 22 cm, 2.5 cm thick: the boards a little proud of the cream page block)
    const cloth = std({ color: '#1F3A2A', roughness: 0.95, map: weaveMap() }), pages = std({ color: '#E8E0C8', roughness: 0.9 });
    add(new THREE.BoxGeometry(0.15, 0.025, 0.22), cloth, 0, 0, 0.09); add(new THREE.BoxGeometry(0.145, 0.019, 0.214), pages, 0.004, 0, 0.09);
    add(new THREE.BoxGeometry(0.006, 0.026, 0.22), cloth, -0.074, 0, 0.09); g.userData.held = 'flat'; return g;
  },
  usb: (g, add) => { add(new THREE.BoxGeometry(0.018, 0.008, 0.045), std({ color: '#121214', roughness: 0.5 }), 0, 0, 0.01); add(new THREE.BoxGeometry(0.012, 0.0045, 0.012), std({ color: '#B8BCC0', metalness: 0.9, roughness: 0.3 }), 0, 0, 0.038); g.userData.held = 'flat'; return g; },
  keycard: (g, add) => flatCard(g, add, 0.054, 0.086, 0.0008, std({ color: '#F7F7F5', roughness: 0.35 }), () => add(new THREE.BoxGeometry(0.04, 0.0002, 0.012), std({ color: '#6C7A86', roughness: 0.3 }), 0, 0.0006, 0.01)),
  umbrella: (g, add) => {
    // (an open black umbrella held overhead: the shaft up from the hand, the canopy ~1 m across, wet)
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.85, 8), std({ color: '#2A2A2C', metalness: 0.6, roughness: 0.3 }), 0, 0.42, 0);
    add(new THREE.CylinderGeometry(0.013, 0.013, 0.11, 10), std({ color: '#1A1A1A', roughness: 0.7 }), 0, -0.03, 0);
    const can = add(new THREE.SphereGeometry(0.52, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.32), new THREE.MeshPhysicalMaterial({ color: '#0E0F11', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15, side: THREE.DoubleSide }), 0, 0.42, 0); can.scale.y = 0.62;
    g.userData.held = 'cup'; return g;
  },
  cuffs: (g, add) => { const st = std({ color: '#AEB2B6', metalness: 0.9, roughness: 0.25 }); for (const x of [-0.04, 0.04]) add(new THREE.TorusGeometry(0.036, 0.005, 6, 20), st, x, 0, 0.03, Math.PI / 2); add(new THREE.BoxGeometry(0.03, 0.004, 0.004), st, 0, 0, 0.03); g.userData.held = 'flat'; return g; },
  tablet: (g, add) => { add(new RoundedBoxGeometry(0.17, 0.008, 0.245, 2, 0.006), std({ color: '#202124', metalness: 0.5, roughness: 0.35 }), 0, 0, 0.1);
    const s = add(new THREE.PlaneGeometry(0.155, 0.228), new THREE.MeshBasicMaterial({ map: screenTex('dome', 160, 236), toneMapped: false }), 0, 0.0045, 0.1, -Math.PI / 2); s.castShadow = false; g.userData.held = 'flat'; return g; },
  controller: (g, add) => { const p = std({ color: '#F0F0F2', roughness: 0.45 }); add(new RoundedBoxGeometry(0.15, 0.03, 0.065, 3, 0.012), p, 0, 0, 0.02); for (const x of [-0.055, 0.055]) add(new THREE.SphereGeometry(0.026, 12, 8), p, x, -0.004, -0.008);
    for (const x of [-0.025, 0.025]) add(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 10), std({ color: '#2A2A2E' }), x, 0.018, 0.03); g.userData.held = 'flat'; return g; },
  cigarette: (g, add) => { add(new THREE.CylinderGeometry(0.0038, 0.0038, 0.06, 8), std({ color: '#F4F2EC', roughness: 0.8 }), 0, 0, 0.03, Math.PI / 2); add(new THREE.CylinderGeometry(0.0039, 0.0039, 0.02, 8), std({ color: '#C7843A', roughness: 0.8 }), 0, 0, 0.002, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.0039, 0.0039, 0.003, 8), new THREE.MeshBasicMaterial({ color: '#FF6A2A' }), 0, 0, 0.061, Math.PI / 2); g.userData.held = 'flat'; g.userData.len = 0.03; return g; },
  avocado: (g, add) => { const m = add(new THREE.SphereGeometry(0.04, 16, 12), std({ color: '#2F3A1A', roughness: 0.75 }), 0, 0.01, 0); m.scale.set(0.85, 1.2, 0.85); g.userData.held = 'cup'; return g; },
  'junie-phone': (g, add) => phoneWith(g, add, screenTex('junie'), '#C25B7A'),
  'phone-photo': (g, add) => phoneWith(g, add, screenTex('photo')),
  'phone-video': (g, add) => phoneWith(g, add, screenTex('video')),
};

/* ------------------------------------------------ hwsr characters: worn on the body, Acts II-III -- */
// (wear(fig, kind): 'watch' a black smartwatch on the left wrist, its face lit with a green dot (M11, the Tech fits it);
// 'cord-glasses' reading glasses hung on a cord at the chest (Victor, M13); 'sling' a pale blue arm sling's strap round
// the right shoulder and the upper arm (Victor, M05); 'blanket' a quilted blue moving blanket wrapped round him over his
// clothes, shoulders to shins, the face open (Victor, M13); 'hivis' a yellow vest over the work clothes (the dock).
// Each one placed on the body as it stands when first worn, then carried by its bone (attach keeps it where it is))
function onBone(fig, bone, obj) { const b = fig.bones?.[bone]; if (!b) return null; fig.root.updateMatrixWorld(true); fig.root.add(obj); obj.updateMatrixWorld(true); b.attach(obj); obj.frustumCulled = false; return obj; }
function bodyFwd(fig) { const q = new THREE.Quaternion(); fig.root.getWorldQuaternion(q); const f = V(0, 0, 1).applyQuaternion(q); f.y = 0; return f.normalize(); }
// (C5.2, the owner: "a flat black 'T' bar on his wrist. Refine it into a real watch (case, face, strap that wraps the
// wrist)". It had been a 6-sided torus with a black box laid across it. Now: a strap 20 mm wide and 2.5 mm thick that
// wraps the wrist's own oval (an extruded elliptical ring round the forearm's axis, a graphite rubber), a brushed steel case
// on the back of the wrist with its bezel, a crown on the thumb's side, a glass face showing a dial (hour marks, two
// hands, the recording's small green dot at six, M11), lit only a little)
let _dial = null;
function dialTex() {
  if (_dial) return _dial;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 58, 6, 64, 64, 64); g.addColorStop(0, '#F2EFE6'); g.addColorStop(1, '#C9C4B8'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#1C1E22'; x.lineCap = 'round';
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, r0 = k % 3 ? 50 : 44; x.lineWidth = k % 3 ? 2 : 4; x.beginPath(); x.moveTo(64 + Math.sin(a) * r0, 64 - Math.cos(a) * r0); x.lineTo(64 + Math.sin(a) * 57, 64 - Math.cos(a) * 57); x.stroke(); }
  const hand = (a, l, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l); x.stroke(); };
  hand(Math.PI * 2 * (10.2 / 12), 30, 5); hand(Math.PI * 2 * (8 / 60), 44, 3.5);
  x.fillStyle = '#1C1E22'; x.beginPath(); x.arc(64, 64, 4, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#36E07A'; x.beginPath(); x.arc(64, 98, 4.5, 0, Math.PI * 2); x.fill();
  _dial = new THREE.CanvasTexture(c); _dial.colorSpace = THREE.SRGBColorSpace; _dial.anisotropy = 4; return _dial;
}
function watch(fig) {
  const B = fig.bones, F = B && handFrame(B, 'L'); if (!F) return null;
  const g = new THREE.Group(); g.name = 'watch';
  // (the wrist's oval, across the side (x) and through the back of the hand (y))
  const RX = 0.0262, RY = 0.0205, T = 0.0028, W = 0.02;
  const ring = new THREE.Shape(); ring.absellipse(0, 0, RX + T, RY + T, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path(); hole.absellipse(0, 0, RX, RY, 0, Math.PI * 2, true, 0); ring.holes.push(hole);
  const sg = new THREE.ExtrudeGeometry(ring, { depth: W, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 40 }); sg.translate(0, 0, -W / 2);
  const strap = new THREE.Mesh(sg, std({ color: '#5A3A22', roughness: 0.6 })); // (a tan-brown leather strap: it reads round the wrist against the skin and the black tee) g.add(strap);
  const steel = std({ color: '#C9CDD2', metalness: 0.85, roughness: 0.25, emissive: '#2A2C30' });
  const top = RY + T;
  const kase = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.009, 40), steel); // (a round steel case) kase.position.set(0, top + 0.0035, 0); g.add(kase);
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0205, 0.0022, 40), steel); bezel.position.set(0, top + 0.0085, 0); g.add(bezel);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 40), new THREE.MeshStandardMaterial({ map: dialTex(), roughness: 0.15, metalness: 0.1, emissive: '#FFFFFF', emissiveMap: dialTex(), emissiveIntensity: 0.35 }));
  face.rotation.x = -Math.PI / 2; face.rotation.z = Math.PI; face.position.set(0, top + 0.0097, 0); g.add(face);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 12), steel); crown.rotation.z = Math.PI / 2; crown.position.set(0.0195, top + 0.0035, 0); g.add(crown);
  // (round the wrist, 3 cm back toward the elbow; the case on the back of the hand's side; z the forearm's axis)
  const at = V().copy(F.wrist).addScaledVector(F.fwd, -0.03), z = F.fwd.clone(), y = F.up.clone(); y.addScaledVector(z, -y.dot(z)).normalize(); const x = V().crossVectors(y, z).normalize();
  g.matrix.makeBasis(x, y, z); g.quaternion.setFromRotationMatrix(g.matrix);
  g.position.copy(at).addScaledVector(F.up, -0.003);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  return onBone(fig, 'wrist_L', g) || onBone(fig, 'lowerarm02_L', g);
}
function cordGlasses(fig) {
  const B = fig.bones, n = B?.neck01 || B?.spine05; if (!n) return null;
  fig.root.updateMatrixWorld(true); const at = V(); n.getWorldPosition(at); const f = bodyFwd(fig), x = V().crossVectors(V(0, 1, 0), f).normalize();
  const g = new THREE.Group(); g.name = 'cord-glasses';
  const rim = std({ color: '#2A2420', metalness: 0.3, roughness: 0.4 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0022, 6, 18), rim); r.position.set(s * 0.024, -0.2, 0.13); r.rotation.x = 0.35; g.add(r);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), glassM()); l.position.copy(r.position); l.rotation.x = 0.35; g.add(l);
    // (the cord from behind the neck down each side to the temples' ends)
    const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.055, 0.02, -0.06), V(s * 0.075, -0.06, 0.04), V(s * 0.06, -0.16, 0.11), V(s * 0.045, -0.195, 0.125)]), 16, 0.0012, 4, false), std({ color: '#3A2E26', roughness: 0.8 })); g.add(cord); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.003, 0.003), rim); br.position.set(0, -0.196, 0.133); g.add(br);
  g.matrix.makeBasis(x, V(0, 1, 0), f); g.quaternion.setFromRotationMatrix(g.matrix); g.position.copy(at);
  return onBone(fig, B.spine05 ? 'spine05' : 'neck01', g);
}
// (a shell over the body's clothes: each garment's triangles weighted on the picked bones, pushed out `off` m)
function clothShell(fig, test, off, mat, name, garments = /^(clothes|apron|jacket|suit|uniform|western|hoodie|puffer|shirt|top|trousers|neckline)/) {
  const parts = [];
  fig.root.traverse((o) => { if (!o.isSkinnedMesh || !o.geometry.index || !garments.test(o.material?.name || '') || o.userData.keep === false) return;
    const S = shellOf([o], test, { min: 0.5, off: () => off }); if (S) parts.push({ src: o, g: S.g }); });
  return parts.length ? bindAll(parts, mat, name) : null;
}
let _quilt = null;
function quiltMap() {
  if (_quilt) return _quilt; const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + y) % 16, v = (x - y + 64) % 16, k = Math.min(u, 16 - u, v, 16 - v) < 1.5 ? 0.55 : 1; const o = (y * N + x) * 4; d[o] = 90 * k; d[o + 1] = 120 * k; d[o + 2] = 180 * k; d[o + 3] = 255; }
  _quilt = new THREE.DataTexture(d, N, N); _quilt.wrapS = _quilt.wrapT = THREE.RepeatWrapping; _quilt.repeat.set(10, 10); _quilt.colorSpace = THREE.SRGBColorSpace; _quilt.needsUpdate = true; return _quilt;
}
const BLANKET_BONES = /^(spine0\d|clavicle_[LR]|shoulder01_[LR]|upperarm0\d_[LR]|lowerarm0\d_[LR]|pelvis_[LR]|root|upperleg0\d_[LR]|lowerleg01_[LR])$/;
function blanket(fig) { return clothShell(fig, (n) => BLANKET_BONES.test(n), 0.03, new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: quiltMap(), roughness: 0.92 }), 'blanket'); }
function sling(fig) { return clothShell(fig, (n) => /^(upperarm0\d_R|shoulder01_R|clavicle_R)$/.test(n), 0.012, new THREE.MeshStandardMaterial({ color: '#9FB8D0', roughness: 0.9 }), 'sling'); }
// (Park's grey raincoat, "a grey raincoat in June": a belted mid-grey coat's shell over her own top and trousers,
// shoulders to mid-thigh, the cuffs at the wrist bone; worn by her cast entry, so it is the same coat on every day)
function raincoat(fig) { return clothShell(fig, (n) => /^(spine0\d|clavicle_[LR]|shoulder01_[LR]|upperarm0\d_[LR]|lowerarm0\d_[LR]|pelvis_[LR]|root|upperleg01_[LR])$/.test(n), 0.016, new THREE.MeshStandardMaterial({ color: '#7C7F84', roughness: 0.62, map: weaveMap() }), 'raincoat', /^clothes/); }
// (Goonstown Phase C, the Goon Squad's black puffer jacket, the lead's class note: "a real quilted puffer jacket
// silhouette: baffled segments, a collar, a hem at the hip. Not inflated shoulders." A shell over the body's own top, the
// shoulders to the hip and down the sleeves to the wrist: the loft rises in each horizontal baffle and is stitched down
// to nothing between them (9.5 cm apart), lighter over the top of the shoulder so the shoulder line stays the body's own
// (never a pad), a stand collar from the neck's base, the stitch lines darker; each point's normal tilted with the loft's
// slope so the light picks out every baffle. Matte black nylon with a little sheen. Worn as 'puffer')
const PUFF = { pitch: 0.078, base: 0.011, loft: 0.012, collar: 0.006, drop: 0.042, waist: 0.022, gather: 0.008 };
// (C3.3, Jay's black mouth: 'tee' also matched the head's 'teeth', so the puffer built a black shell over his teeth, in
// front of his lips and chin: the tee only, never the teeth)
const TOPS = /^(puffer|western(?!-(buttons|buckle|belt))|hoodie|jacket|shirt|top|tee(?!th)|uniform|suit)/, UNDER = /^(insignia|belt-gear|western-buttons|western-buckle|western-belt|badge)/;
function puffer(fig) {
  // (over the body's own top: a forged body keeps no skin under its clothes, so the top's own pieces are the form; the
  // top's shoulder is taken down to the body's line (the forged shell stands out square there), each piece's points
  // pushed out by the loft, the top hidden while the puffer is worn)
  const parts = [], under = [];
  let bones = null;
  fig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.index || o.userData.keep === false) return;
    const mn = o.material?.name || '';
    if (!TOPS.test(mn)) return;
    under.push(o);
    const sk = o.skeleton, g = o.geometry;
    if (!bones) { const inv = new THREE.Matrix4().copy(o.bindMatrix).invert(); bones = {}; sk.bones.forEach((bn, i) => { bones[bn.name] = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()).applyMatrix4(inv); }); }
    const sh = { L: bones.shoulder01_L, R: bones.shoulder01_R }, neck = bones.neck01, hips = bones.root;
    if (!sh.L || !sh.R || !neck) return;
    const collar = /collar/.test(mn), hemPiece = /hem/.test(mn);
    const off = (v, p, q) => {
      if (collar) return PUFF.collar;
      const ph = (p.y / PUFF.pitch) * Math.PI, k = Math.sin(ph) ** 2;
      // (the top of the shoulder: from the neck's side out past the shoulder joint, the cloth taken down toward the body)
      const s = p.x * Math.sign(sh.L.x || 1) > 0 ? sh.L : sh.R, out = Math.abs(p.x - neck.x) / Math.max(0.05, Math.abs(s.x - neck.x));
      const up = Math.max(0, Math.min(1, (q.y - 0.05) / 0.5)), high = Math.max(0, Math.min(1, 1.3 - Math.abs(p.y - s.y) / 0.14));
      const shoulder = Math.min(1, up * high * Math.max(0, Math.min(1, (out - 0.3) / 0.35)));
      // (C1, the lead: "a stack of tyres on a rectangle": the jacket taken in at the waist and gathered at the hem on the
      // body's sides, so it reads as a jacket on a body; the shoulder rounded over the arm by the drop above)
      const side = Math.min(1, Math.abs(q.x) * 1.3), wy = (hips ? hips.y : 0) + 0.15;
      const waist = Math.max(0, 1 - Math.abs(p.y - wy) / 0.16) * side, hemG = hips && p.y < hips.y + 0.04 ? side * 0.7 + 0.3 : 0;
      return (PUFF.base + PUFF.loft * k * (hemPiece ? 0.3 : 1)) * (1 - shoulder) - PUFF.drop * shoulder - PUFF.waist * waist - PUFF.gather * hemG;
    };
    const S = shellOf([o], () => true, { min: 0, off,
      extra: { attrs: { color: 3 }, fill(i, v, p, q, ex) { const s2 = Math.sin((p.y / PUFF.pitch) * Math.PI) ** 2; const c = collar ? 0.85 : 0.55 + 0.45 * Math.min(1, s2 * 3); ex.color[i * 3] = ex.color[i * 3 + 1] = ex.color[i * 3 + 2] = c; } } });
    if (!S) return;
    // (the normals tilted by the loft's slope up the body, so each baffle is lit as a rounded tube)
    const Q = S.g.attributes.position, N = S.g.attributes.normal, n = new THREE.Vector3();
    if (!collar) for (let i = 0; i < N.count; i++) {
      const ph = (Q.getY(i) / PUFF.pitch) * Math.PI;
      const d = PUFF.loft * Math.sin(2 * ph) * (Math.PI / PUFF.pitch);
      n.fromBufferAttribute(N, i); const t = Math.max(-1.0, Math.min(1.0, d)); n.y -= t * (1 - n.y * n.y); n.normalize(); N.setXYZ(i, n.x, n.y, n.z);
    }
    parts.push({ src: o, g: S.g });
  });
  if (!parts.length) return null;
  // (C5.2, the owner on Jay at the night plaza: "the sleeves are torn with skin poking through". Over a T-shirt the puffer
  // stopped at the tee's short sleeves and the bare forearms came out of it, the elbow's skin through its edge as he
  // folded his arms. A puffer has long sleeves: the arm's own skin from the tee's sleeve to the wrist bone (the hand left
  // bare for the gloves) taken into the shell, the same loft and baffles, a cuff gathered in at the wrist)
  fig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.index || o.userData.keep === false || o.material?.name !== 'skin' || /head/i.test(o.name || '')) return;
    const ARM = (n) => /^(upperarm0\d|lowerarm0\d)_[LR]$/.test(n), HAND = (n) => /^(wrist|finger)/.test(n), wh = weightOn(o, HAND);
    const S = shellOf([o], ARM, { min: 0.55, off: (v, p) => { const k = Math.sin((p.y / PUFF.pitch) * Math.PI) ** 2, cuff = Math.min(1, wh[v] * 4); return (PUFF.base * 0.9 + PUFF.loft * 0.6 * k) * (1 - 0.7 * cuff) + 0.002; },
      extra: { attrs: { color: 3 }, fill(i, v, p) { const s2 = Math.sin((p.y / PUFF.pitch) * Math.PI) ** 2; ex2(i, 0.55 + 0.45 * Math.min(1, s2 * 3)); } } });
    function ex2() {}
    if (S && S.tri.length > 60) { const C = S.g.attributes.color; if (C) for (let i = 0; i < C.count; i++) { const y = S.g.attributes.position.getY(i), s2 = Math.sin((y / PUFF.pitch) * Math.PI) ** 2, c = 0.55 + 0.45 * Math.min(1, s2 * 3); C.setXYZ(i, c, c, c); } parts.push({ src: o, g: S.g }); }
  });
  const mat = new THREE.MeshStandardMaterial({ color: '#1A1B1E', roughness: 0.58, metalness: 0.0, vertexColors: true, side: THREE.DoubleSide });
  mat.name = 'puffer-shell';
  const m = bindAll(parts, mat, 'puffer');
  // (what the top wore on its front (a badge, a crest, its buttons and belt) under the puffer too)
  fig.root.traverse((o) => { if (o.isMesh && UNDER.test(o.material?.name || '') && !under.includes(o)) under.push(o); });
  const show = true; Object.defineProperty(m, 'visible', { get() { return this._vis ?? show; }, set(v) { this._vis = v; for (const o of under) o.visible = !v; }, configurable: true });
  m.visible = true;
  return m;
}
function hivis(fig) { return clothShell(fig, (n) => /^(spine0[2-5]|clavicle_[LR]|shoulder01_[LR])$/.test(n), 0.012, new THREE.MeshStandardMaterial({ color: '#D8F02A', roughness: 0.7, emissive: '#3A4400' }), 'hivis'); }


/* --------------------------------------------------------------------------------- hands -- */
// a hand's palm in the world, from its bones as posed: at the palm's middle; fwd along the middle finger; side from the
// little finger's knuckle to the index's; up the back of the hand
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V();
export function handFrame(B, s) {
  const w = B['wrist_' + s], m = B['finger3-1_' + s], i = B['finger2-1_' + s], l = B['finger5-1_' + s], th = B['finger1-3_' + s];
  if (!w || !m || !i || !l) return null;
  w.getWorldPosition(_a); m.getWorldPosition(_b); i.getWorldPosition(_c); l.getWorldPosition(_d);
  const fwd = V().subVectors(_b, _a).normalize(), side = V().subVectors(_c, _d); side.addScaledVector(fwd, -side.dot(fwd)).normalize();
  // (the back of the hand by the hand's own handedness: a right hand's is fingers x thumb-side, a left hand's the other way;
  // the thumb's tip, tried first, lies near the palm's plane and gave either side)
  const up = s === 'R' ? V().crossVectors(fwd, side).normalize() : V().crossVectors(side, fwd).normalize(); void th;
  return { at: V().copy(_a).lerp(_b, 0.62), wrist: _a.clone(), fwd, side, up };
}
// the fingers closed round a grip: each joint turned toward the palm about the axis across it (the thumb wrapped over),
// by k (0 open .. 1 a fist round a 3 cm grip)
const CURL = [[2, 1.05, 1.15, 0.7], [3, 1.1, 1.2, 0.75], [4, 1.12, 1.2, 0.75], [5, 1.1, 1.15, 0.7]];
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
export { thisFrame };
function turnWorld(b, qw) { b.parent.getWorldQuaternion(_pq); _q2.copy(_pq).invert().multiply(qw).multiply(_pq); b.quaternion.premultiply(_q2); b.updateMatrixWorld(true); }
// a turn over the clip's pose this frame, once: the mixer writes a bone only when its own value changes, so a bone
// still holding what was written here last frame is given the clip's value back first (else the turns pile up frame on
// frame: a lean that bent a man double, fingers curled through the palm). Each call in a frame after the first on the
// same bone adds to the turns of that frame (frame: a number that changes each frame)
export function turnOnce(b, qw, frame) {
  const u = b.userData;
  if (u.hwFrame !== frame) { if (u.hwWrote && b.quaternion.equals(u.hwWrote)) b.quaternion.copy(u.hwBase); u.hwBase = (u.hwBase || new THREE.Quaternion()).copy(b.quaternion); u.hwFrame = frame; }
  turnWorld(b, qw); (u.hwWrote ||= new THREE.Quaternion()).copy(b.quaternion);
}
let frameNo = 0, frameT = -1;
const thisFrame = () => { const t = performance.now(); if (t - frameT > 4) { frameNo++; frameT = t; } return frameNo; };
export function grip(B, s, k = 1, { thumb = 0.7, index = 1 } = {}) {
  // (the hand's frame from the clip's own fingers: each finger's turn of last frame taken back first)
  const fr = thisFrame();
  for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = B[`finger${f}-${j}_${s}`], u = b?.userData; if (u && u.hwFrame !== fr && u.hwWrote && b.quaternion.equals(u.hwWrote)) { b.quaternion.copy(u.hwBase); u.hwWrote = null; } }
  const F = handFrame(B, s); if (!F) return;
  const ax = V().crossVectors(F.fwd, F.up.clone().negate()).normalize();
  for (const [f, a1, a2, a3] of CURL) {
    const kk = k * (f === 2 ? index : 1);
    [a1, a2, a3].forEach((a, j) => { const b = B[`finger${f}-${j + 1}_${s}`]; if (b) turnOnce(b, _q.setFromAxisAngle(ax, a * kk), fr); });
  }
  // (the thumb round the other side of the grip: turned in across the palm)
  for (let j = 1; j <= 3; j++) { const b = B[`finger1-${j}_${s}`]; if (b) turnOnce(b, _q.setFromAxisAngle(F.fwd, (s === 'R' ? 1 : -1) * 0.35 * thumb * k), fr); }
}
// a held thing put in the hand as the hand is now: its origin at the palm (with an offset along fwd, up, side), +z along
// `dir` (the fingers, or the forearm for a pistol), +y the back of the hand
export function inHand(obj, B, s, { along = 'fingers', off = [0, 0, 0] } = {}) {
  const F = handFrame(B, s); if (!F) return;
  let z = F.fwd;
  if (along === 'forearm') { const el = B['lowerarm01_' + s]; if (el) { el.getWorldPosition(_e); z = V().subVectors(F.wrist, _e).normalize(); } }
  // (a pistol: its barrel along the forearm turned a little down from it, the slide up the thumb's side)
  const y = along === 'forearm' ? F.side.clone().multiplyScalar(s === 'R' ? 1 : 1).addScaledVector(F.up, 0.35).normalize() : F.up.clone();
  y.addScaledVector(z, -y.dot(z)).normalize(); const x = V().crossVectors(y, z).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z); obj.quaternion.setFromRotationMatrix(m);
  obj.position.copy(F.at).addScaledVector(F.fwd, off[0]).addScaledVector(F.up, off[1]).addScaledVector(F.side, off[2]);
  if (obj.parent) { obj.parent.updateMatrixWorld(true); const pinv = new THREE.Matrix4().copy(obj.parent.matrixWorld).invert(); obj.position.applyMatrix4(pinv); const pq = new THREE.Quaternion(); obj.parent.getWorldQuaternion(pq); obj.quaternion.premultiply(pq.invert()); }
}

// a hand turned at the wrist so its fingers point along `fwd` and its back faces `up` (world directions), by k
export function orientHand(B, s, fwd, up, k = 1) {
  const w = B['wrist_' + s]; if (!w) return;
  const F = handFrame(B, s); if (!F) return;
  const fr = thisFrame();
  const q1 = new THREE.Quaternion().setFromUnitVectors(F.fwd, V().copy(fwd).normalize());
  const up1 = F.up.clone().applyQuaternion(q1), want = V().copy(up); want.addScaledVector(fwd, -want.dot(fwd) / fwd.lengthSq()).normalize();
  up1.addScaledVector(fwd, -up1.dot(fwd) / fwd.lengthSq()).normalize();
  const q2 = new THREE.Quaternion().setFromUnitVectors(up1, want);
  const q = q2.multiply(q1); if (k < 1) q.slerp(new THREE.Quaternion(), 1 - k);
  turnOnce(w, q, fr);
}

/* -------------------------------------------------------------------- a thing held in a hand -- */
// (s2 round 1, the critics: the story's hand props were missing (05 "Hold the envelope" with empty, splayed hands; 02
// Det. Doug's iced coffees; 14 the canvas bag from the van). A thing held in a hand, after the body's pose: the arm put
// where that thing is held (two-bone IK from the shoulder, the elbow back and out), the hand turned to it and closed
// round it, the thing at the palm. By what it is (thing(kind).userData.held):
//   'cup'   the forearm forward at the waist, the palm turned in to the cup, the fingers round it; the cup upright
//   'flat'  the arm down at his side, a little out, the hand pinching the envelope's top: its face forward, its length down
//   'hang'  the arm down at the side, a little out, the fingers closed round the handles; the bag hanging straight down
// holdArm(B, side, held, root) poses the arm and the hand; placeHeld(obj, B, side) puts the thing in it (world, then its
// parent's frame). Each frame, after the clip (a figure's post, the hero's carrying.post)
const _ha = V(), _hb = V(), _hf = V(), _ho = V(), _hu = V(0, 1, 0), _hq = new THREE.Quaternion();
const HOLD = {
  // (hwfix3, the owner's 43/44/47.webp: Det. Doug's iced coffee held at his crotch, the straw by his fingers and the cup
  // through them: the hand 36 cm under the shoulder and only 25 cm out (a tall man's belt), the fingers closed 55% on a
  // 6.5 cm cup. Now as a man holds a drink he is talking over: the forearm up, the hand 29 cm under the shoulder (the
  // lower chest, above the belt) and 30 cm out in front, the fingers closed round the cup's side, never through it)
  cup: { at: [0.29, 0.3, -0.07], pole: [0.3, -0.14, 0.12], fingers: [0.75, 0, -0.55, 0.12], grip: [0.4, 0.8, 0.5] },
  // (s2 round 2: the envelope held by its top edge, the hand closed on it, 'flat' a little forward of his thigh)
  flat: { at: [0.53, 0.1, 0.11], pole: [0.3, -0.2, 0.1], fingers: [0.25, 1, 0.08, 0], grip: [0.78, 1, 0.9] },
  hang: { at: [0.57, 0.03, 0.07], pole: [0.3, -0.22, 0.06], fingers: [0.1, 1, 0.05, 0], grip: [0.85, 0.8, 1] },
  // (hwsr: a waiter's tray flat on the palm at the shoulder, the elbow out and down, the fingers spread under it)
  tray: { at: [0.02, 0.3, 0.16], pole: [0.25, -0.1, 0.3], fingers: [0.9, 0, 0.3, -4], grip: [0.12, 0.2, 0.1] },
};
function bodyAxes(B, s, root) {
  const o = s === 'L' ? 'R' : 'L', sh = B['upperarm01_' + s], so = B['upperarm01_' + o]; if (!sh || !so) return null;
  sh.getWorldPosition(_ha); so.getWorldPosition(_hb);
  const out = V().subVectors(_ha, _hb); out.y = 0; if (out.lengthSq() < 1e-8) return null; out.normalize();
  const fwd = s === 'L' ? V().crossVectors(out, _hu) : V().crossVectors(_hu, out);
  if (root) { root.getWorldQuaternion(_hq); const rf = V(0, 0, 1).applyQuaternion(_hq); rf.y = 0; if (rf.lengthSq() > 1e-6 && rf.dot(fwd) < 0) fwd.negate(); }
  return { sh: _ha.clone(), out, fwd: fwd.normalize() };
}
export function holdArm(B, s, held, root = null, k = 1) {
  const H = HOLD[held]; if (!H || !B['lowerarm01_' + s] || !B['wrist_' + s]) return;
  const A = bodyAxes(B, s, root); if (!A) return;
  const P = (d, f, o) => V().copy(A.sh).addScaledVector(_hu, -d).addScaledVector(A.fwd, f).addScaledVector(A.out, o);
  try { armTo(B, s, P(...H.at), P(...H.pole), k, ['upperarm01_', 'lowerarm01_', 'wrist_']); } catch {}
  const [f, d, i, u] = H.fingers, dir = V().addScaledVector(A.fwd, f).addScaledVector(_hu, -d).addScaledVector(A.out, i).normalize();
  const back = V().copy(A.out).addScaledVector(_hu, u).normalize();
  try { orientHand(B, s, dir, back, k); } catch {}
  grip(B, s, H.grip[0] * k, { thumb: H.grip[1], index: H.grip[2] });
}
export function placeHeld(obj, B, s) {
  const held = obj.userData.held, F = handFrame(B, s); if (!F) return;
  const palm = F.up.clone().negate();
  if (held === 'tray') {
    // (level on the palm: its middle a little ahead of the hand, turned with the fingers)
    const z = F.fwd.clone(); z.y = 0; if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize(); const x = V().crossVectors(_hu, z).normalize();
    obj.matrix.makeBasis(x, _hu, z); obj.quaternion.setFromRotationMatrix(obj.matrix);
    obj.position.copy(F.at).addScaledVector(_hu, 0.025).addScaledVector(z, 0.06);
  } else if (held === 'cup' || held === 'hang') {
    // (upright: its +y the world's up; its +z the way the fingers point, levelled; in the hand's hollow (the cup) or
    // hanging under the closed fingers (the bag))
    // (a hanging hand's fingers point down: the bag's length along the thumb's side, which is the way he faces)
    let z = (held === 'hang' ? F.side : F.fwd).clone(); z.y = 0; if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize();
    if (held === 'hang') { const x = z.clone(); z = V().crossVectors(x, _hu).normalize(); obj.matrix.makeBasis(x, _hu, z); }
    else { const x = V().crossVectors(_hu, z).normalize(); obj.matrix.makeBasis(x, _hu, z); }
    obj.quaternion.setFromRotationMatrix(obj.matrix);
    if (held === 'cup') obj.position.copy(F.at).addScaledVector(palm, 0.046).addScaledVector(F.fwd, 0.004);
    else obj.position.copy(F.at).addScaledVector(F.fwd, 0.035).addScaledVector(palm, 0.01).addScaledVector(_hu, 0.03);
  } else {
    // (pinched between the thumb and the fingers at his side: its face toward the thumb (forward, so it reads from behind
    // and in front), its length down along the fingers, the hand round its top)
    const y = F.side.clone(), z = F.fwd.clone(); z.addScaledVector(y, -z.dot(y)).normalize(); const x = V().crossVectors(y, z).normalize();
    obj.matrix.makeBasis(x, y, z); obj.quaternion.setFromRotationMatrix(obj.matrix);
    obj.position.copy(F.at).addScaledVector(palm, 0.01).addScaledVector(F.fwd, -0.02);
  }
  const par = obj.parent; if (par) { par.updateMatrixWorld(true); const inv = _m4.copy(par.matrixWorld).invert(); obj.position.applyMatrix4(inv); par.getWorldQuaternion(_hq); obj.quaternion.premultiply(_hq.invert()); }
}
const _m4 = new THREE.Matrix4();
// a cast figure's hands: { R: kind | null, L: kind | null } (a shot's act `hold`): each thing made and carried by the
// figure (parented to its root, so it goes when the figure does), the arm posed to it after the clip (heldTick)
export function holdOn(fig, hold) {
  const B = fig?.bones, root = fig?.root; if (!B || !root) return;
  const H = (fig.held ||= {});
  for (const s of ['R', 'L']) {
    const key = s === 'R' ? (hold.R !== undefined ? hold.R : hold.right) : (hold.L !== undefined ? hold.L : hold.left);
    if (key === undefined) continue;
    if (H[s]) { H[s].obj.removeFromParent(); delete H[s]; }
    if (!key) continue;
    const obj = thing(key); if (!obj || !obj.userData.held) continue;
    obj.traverse((m) => { if (m.isMesh) m.frustumCulled = false; }); root.add(obj); H[s] = { kind: key, obj };
  }
  if (!H.R && !H.L) fig.held = null;
}
// (each frame, after the figure's clip, its post and before its shoulders: cast.js update)
export function heldTick(fig) {
  const h = fig?.held, B = fig?.bones, root = fig?.root; if (!h || !B || !root) return;
  root.updateMatrixWorld(true);
  for (const s of ['R', 'L']) if (h[s]) { holdArm(B, s, h[s].obj.userData.held, root); root.updateMatrixWorld(true); placeHeld(h[s].obj, B, s); }
}

/* ------------------------------------------------------------------------- on the head -- */
// a thing worn on the head: placed in the face's own frame (eyewear.js's fit: across the eyes, up the neck, forward
// toward the eyes), at [side (their left), up, fwd] m from between the eyes, turned [rx, ry, rz] in that frame; carried
// by the head bone
export function onHead(fig, obj, at = [0, 0, 0], rot = [0, 0, 0]) {
  const inner = fig.root; inner.updateMatrixWorld(true);
  // (both eyes, whether one primitive or one mesh each: eyewear.js eyePoints)
  const found = eyePoints(inner, { unique: true }); if (!found) return null;
  const { eyes, pts } = found;
  const sk = eyes.skeleton, hi = sk.bones.findIndex((b) => b.name === 'head'), ni = sk.bones.findIndex((b) => b.name === 'neck01'); if (hi < 0) return null;
  const toMesh = new THREE.Matrix4().copy(eyes.bindMatrix).invert(), M = new THREE.Matrix4();
  const bindPos = (i) => V().setFromMatrixPosition(M.copy(sk.boneInverses[i]).invert().premultiply(toMesh));
  const headP = bindPos(hi), neckP = ni >= 0 ? bindPos(ni) : headP.clone().add(V(0, -0.1, 0));
  const c = pts.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / pts.length);
  const up = headP.clone().sub(neckP).normalize(); let side = V(1, 0, 0); side.sub(up.clone().multiplyScalar(side.dot(up))).normalize();
  let fwd = V().crossVectors(side, up).normalize(); if (fwd.dot(V().copy(c).sub(headP)) < 0) fwd.negate(); side = V().crossVectors(up, fwd).normalize();
  const basis = new THREE.Matrix4().makeBasis(side, up, fwd).setPosition(c);
  // (rot: Euler angles in that frame, or { y, z }: where the thing's own y and z axes point in it)
  let q;
  if (Array.isArray(rot)) q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
  else { const z = V(...rot.z).normalize(), y = V(...rot.y); y.addScaledVector(z, -y.dot(z)).normalize(); q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); }
  const local = new THREE.Matrix4().compose(V(...at), q, V(1, 1, 1));
  // (`at` is in metres: scaled into the mesh's own units when its points are quantized, eyewear.js metresPer)
  const unit = metresPer(eyes, hi);
  obj.matrixAutoUpdate = false; obj.matrix.copy(sk.boneInverses[hi]).multiply(eyes.bindMatrix).multiply(basis); if (unit !== 1) obj.matrix.multiply(new THREE.Matrix4().makeScale(1 / unit, 1 / unit, 1 / unit)); obj.matrix.multiply(local);
  sk.bones[hi].add(obj); obj.updateMatrixWorld(true);
  return obj;
}

/* ------------------------------------------------------------------ the hero's own hands -- */
// a thing the hero carries on the street (W.dan: his own body, the player's), for as long as a step lasts:
//   'recorder'  the market's recorder clamped under his right arm, the forearm under it and the hand at its front
//               corner (his walk's arm swing on that side given up to it, game.js reach)
//   'bag'       a paper grocery bag by its top in his right hand, hanging, the arm easy
// heroCarry(W, kind | null) -> the thing (or null: put down / taken away). heroPut(W, at, heading): the carried thing set
// down where it stands in the world (a bag on a doorstep), his hand let go
const HERO = { recorder: { box: [-0.27, 1.0, 0.04], hand: [-0.27, 0.87, 0.13], pole: [-0.55, 0.9, -0.3] } };
export function heroCarry(W, kind) {
  const Q = W.dan; if (!Q?.body) return null;
  const C = Q.carrying;
  if (C) { C.obj.removeFromParent(); if (Q.pre === C.pre) Q.pre = C.prev; Q.reach?.('R', null, 0); Q.carrying = null; }
  if (!kind) return null;
  const obj = thing(kind); if (!obj) return null;
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const body = Q.body, prev = Q.pre, S = HERO[kind];
  // (s2 round 1: a thing held in the hand (thing().userData.held: the coffee, the envelope, the canvas bag): the arm and
  // the hand posed to it after his pose (holdArm), the thing at the palm, carried by his body (hidden with it in a car);
  // a cup is put away when he gets into a car)
  if (obj.userData.held) {
    body.add(obj);
    const post = () => {
      const B = Q.bones; if (!B || !obj.parent) return;
      if (obj.userData.held === 'cup' && body.parent && !body.parent.visible) { heroCarry(W, null); return; }
      holdArm(B, 'R', obj.userData.held, body); body.updateMatrixWorld(true); placeHeld(obj, B, 'R');
    };
    Q.carrying = { kind, obj, pre: prev, prev, post };
    return obj;
  }
  // (the recorder on its edge like a book under the arm: its length along his way, its thickness against his ribs)
  if (kind === 'recorder') { obj.position.set(...S.box); obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))); body.add(obj); }
  else { (body.parent?.parent || body).add(obj); }
  const _h = V();
  const pre = (dt, p, air) => {
    prev?.(dt, p, air);
    if (kind === 'recorder') { body.updateWorldMatrix(true, false); Q.reach('R', body.localToWorld(_h.set(...S.hand)), 1, V(...S.pole)); }
  };
  Q.pre = pre;
  // (the bag: after his pose, at his hand, hanging straight down, turned with him)
  const post = kind === 'bag' ? () => {
    const B = Q.bones, w = B?.['finger3-1_R'] || B?.wrist_R; if (!w || !obj.parent) return;
    w.getWorldPosition(_h); const par = obj.parent; par.updateWorldMatrix(true, false);
    obj.position.copy(par.worldToLocal(_h.clone().add(V(0, -0.03, 0))));
    const h = Math.atan2(...(() => { const e = body.matrixWorld.elements; return [e[8], e[10]]; })()); obj.rotation.set(0, h, 0);
  } : null;
  Q.carrying = { kind, obj, pre, prev, post };
  return obj;
}
// (each frame after his pose: game.js calls W.dan.carry)
export function heroCarryTick(W) { const C = W.dan?.carrying; if (C?.post) C.post(); }
export function heroPut(W, at, heading = 0) {
  const Q = W.dan, C = Q?.carrying; if (!C) return null;
  const obj = C.obj; heroCarry(W, null);
  const scene = W.app?.scene; if (!scene) return null;
  obj.position.set(at[0], at[1], at[2]); obj.rotation.set(0, heading, 0);
  // (a bag stood on the ground: its origin is its top, the bag below it)
  if (C.kind === 'bag') obj.position.y += 0.35;
  scene.add(obj); return obj;
}

/* ------------------------------------------------------------- the skin under the clothes -- */
// the body's skin where a garment covers it, not drawn: a forged body keeps all of its skin under its clothes, and where
// a clip bends a limb more than the cloth's own weights follow (a T-shirt's sleeve over the shoulder, a shirt's cuff over
// the forearm), the skin under it pokes out through the cloth (Hotel Week, 30 Nov: Jake's upper arms through the backs
// of his sleeves at the window, Victor's forearm through his cuff). Found in the bind pose: a skin point is covered
// when a garment's surface lies over it, close along the garment's own normal (COVER.gap) and straight over it
// (COVER.side); a triangle all of whose points are covered is left out of the skin's index. The face, the hands and
// the feet are never covered (their bones), so a collar, a glove-length cuff or a shoe's edge keep the skin there.
export const COVER = { gap: 0.045, side: 0.016, cell: 0.03, hem: 0.025 };
// (round 2: two faults found in the re-shoots. (1) The garment's open edges: the skin was cut right up to a sleeve's hem
// and a collar's edge, and looking up into a sleeve or down a collar showed the gap where it had been, a saw-toothed dark
// notch at the hem (08, 14: "jagged black notches at the sleeves and collar"). A garment's points within COVER.hem of its
// own open edge (an edge only one of its triangles uses) cover nothing now, so the skin under a hem stays and fills the
// opening; the pokes through the cloth this was for are at the shoulders, elbows and knees, well inside a garment.
// (2) The covered points were worked out on the first skin primitive's list of vertices and then read by index on every
// other skin primitive: a phone copy keeps each skin primitive on its own list (the mouth's inside is one), so its
// triangles were dropped by another primitive's flags. Each list of vertices is now worked out on its own.)
const SKINLIKE = /^(skin|mask|eyes|brows|lashes|teeth|teethUp|teethLow|tongue|hair|hairShell|hairUnder|hairCards|hair-locks|beard|balaclava|gloves|glasses)$/;
const KEEP_BONE = /^(head|neck0[23]|wrist|metacarpal\d|finger\d-\d|foot|toe)/;
// a garment's open edges' points (each point on an edge that only one triangle uses), by the cell grid
function hemPoints(g) {
  const I = g.index ? g.index.array : null; if (!I) return [];
  const P = g.attributes.position, key = new Map(), pk = (v) => `${P.getX(v).toFixed(5)},${P.getY(v).toFixed(5)},${P.getZ(v).toFixed(5)}`;
  // (points welded by place: a garment's uv seams split its points without opening it)
  const id = new Int32Array(P.count); const ids = new Map(); for (let v = 0; v < P.count; v++) { const k = pk(v); let i = ids.get(k); if (i == null) { i = ids.size; ids.set(k, i); } id[v] = i; }
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = id[I[t + e]], b = id[I[t + (e + 1) % 3]], k = a < b ? a * 4194304 + b : b * 4194304 + a; key.set(k, (key.get(k) || 0) + 1); }
  const open = new Set(); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const va = I[t + e], vb = I[t + (e + 1) % 3], a = id[va], b = id[vb], k = a < b ? a * 4194304 + b : b * 4194304 + a; if (key.get(k) === 1) { open.add(va); open.add(vb); } }
  return [...open];
}
export function coverSkin(inner) {
  const skins = skinOf(inner); if (!skins.length) return 0;
  const cloth = []; inner.traverse((o) => { if (o.isSkinnedMesh && o.visible && o.material && !SKINLIKE.test(o.material.name || '') && !/^(sneakers|shoes|boots|work-boots|heels|flats|slides|backpack)/.test(o.material.name || '')) cloth.push(o); });
  if (!cloth.length) return 0;
  // (the garments' points in the skeleton's bind space, hashed by cell; those near a garment's open edge left out)
  const grid = new Map(), C = COVER.cell, key = (x, y, z) => `${Math.floor(x / C)},${Math.floor(y / C)},${Math.floor(z / C)}`;
  const p = V(), n = V(), nm = new THREE.Matrix3();
  const pts = [], hems = new Map(), HC = COVER.hem;
  const hemKey = (x, y, z) => `${Math.floor(x / HC)},${Math.floor(y / HC)},${Math.floor(z / HC)}`;
  for (const m of cloth) for (const v of hemPoints(m.geometry)) { p.fromBufferAttribute(m.geometry.attributes.position, v).applyMatrix4(m.bindMatrix); const k = hemKey(p.x, p.y, p.z); (hems.get(k) || hems.set(k, []).get(k)).push(p.clone()); }
  const nearHem = (q) => { const cx = Math.floor(q.x / HC), cy = Math.floor(q.y / HC), cz = Math.floor(q.z / HC);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = hems.get(`${cx + dx},${cy + dy},${cz + dz}`); if (L) for (const h of L) if (h.distanceToSquared(q) < HC * HC) return true; }
    return false; };
  for (const m of cloth) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal; if (!P || !N) continue;
    nm.getNormalMatrix(m.bindMatrix);
    const used = g.index ? new Set(g.index.array) : null;
    for (let v = 0; v < P.count; v++) { if (used && !used.has(v)) continue; p.fromBufferAttribute(P, v).applyMatrix4(m.bindMatrix);
      if (hems.size && nearHem(p)) continue;
      n.fromBufferAttribute(N, v).applyMatrix3(nm).normalize();
      const i = pts.length; pts.push([p.x, p.y, p.z, n.x, n.y, n.z]); const k = key(p.x, p.y, p.z); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  }
  if (!pts.length) return 0;
  // (each list of vertices the skin's primitives draw from, worked out once)
  const flags = new Map();
  const coveredOf = (s0) => {
    const P0 = s0.geometry.attributes.position; if (flags.has(P0)) return flags.get(P0);
    const keepW = weightOn(s0, (nme) => KEEP_BONE.test(nme)), covered = new Uint8Array(P0.count);
    const used = s0.geometry.index ? new Set(skins.filter((m) => m.geometry.attributes.position === P0).flatMap((m) => [...m.geometry.index.array])) : null;
    for (let v = 0; v < P0.count; v++) {
      if (keepW[v] > 0.2 || (used && !used.has(v))) continue;
      p.fromBufferAttribute(P0, v).applyMatrix4(s0.bindMatrix);
      const cx = Math.floor(p.x / C), cy = Math.floor(p.y / C), cz = Math.floor(p.z / C);
      let hit = false;
      for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) for (let dz = -1; dz <= 1 && !hit; dz++) {
        const L = grid.get(`${cx + dx},${cy + dy},${cz + dz}`); if (!L) continue;
        for (const i of L) { const q = pts[i], ex = q[0] - p.x, ey = q[1] - p.y, ez = q[2] - p.z, al = ex * q[3] + ey * q[4] + ez * q[5];
          if (al < -0.002 || al > COVER.gap) continue;
          const sx = ex - al * q[3], sy = ey - al * q[4], sz = ez - al * q[5]; if (sx * sx + sy * sy + sz * sz < COVER.side * COVER.side) { hit = true; break; } }
      }
      if (hit) covered[v] = 1;
    }
    flags.set(P0, covered); return covered;
  };
  let cut = 0;
  for (const m of skins) {
    const covered = coveredOf(m), I = m.geometry.index.array, keep = [];
    for (let t = 0; t < I.length; t += 3) { if (covered[I[t]] && covered[I[t + 1]] && covered[I[t + 2]]) { cut++; continue; } keep.push(I[t], I[t + 1], I[t + 2]); }
    if (keep.length !== I.length) m.geometry.setIndex(new THREE.BufferAttribute(new I.constructor(keep), 1));
  }
  return cut;
}

// (round 2, 13: the shirt under a suit jacket. Ocampo's white shirt came through his lapels and his jacket's front in
// jagged shards: the forge keeps the whole shirt under the jacket, and where the jacket's surface dips (a lapel's fold, a
// bent arm) the shirt's points stand out over it. The same test as the skin's: a shirt's triangle all of whose points
// lie just under the jacket (a suit's body, collar, lapels or hem, not within COVER.hem of the jacket's own open edge,
// so the shirt and the tie in the jacket's opening stay) is left out of the shirt's index)
const OUTER = /^(suit|suit-collar|suit-lapels|suit-hem|coat|jacket)$/, INNER = /^(clothes|neckline)$/;
export const CLOTH_COVER = { gap: 0.03, side: 0.012 };
export function coverCloth(inner) {
  const outer = [], under = [];
  inner.traverse((o) => { if (!o.isSkinnedMesh || !o.visible || !o.material || !o.geometry.index) return; const n = o.material.name || ''; if (OUTER.test(n)) outer.push(o); else if (INNER.test(n)) under.push(o); });
  if (!outer.length || !under.length) return 0;
  const grid = new Map(), C = COVER.cell, HC = COVER.hem, p = V(), n = V(), nm = new THREE.Matrix3(), pts = [], hems = new Map();
  for (const m of outer) for (const v of hemPoints(m.geometry)) { p.fromBufferAttribute(m.geometry.attributes.position, v).applyMatrix4(m.bindMatrix); const k = `${Math.floor(p.x / HC)},${Math.floor(p.y / HC)},${Math.floor(p.z / HC)}`; (hems.get(k) || hems.set(k, []).get(k)).push(p.clone()); }
  const nearHem = (q) => { const cx = Math.floor(q.x / HC), cy = Math.floor(q.y / HC), cz = Math.floor(q.z / HC);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = hems.get(`${cx + dx},${cy + dy},${cz + dz}`); if (L) for (const h of L) if (h.distanceToSquared(q) < HC * HC) return true; }
    return false; };
  for (const m of outer) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal; if (!P || !N) continue; nm.getNormalMatrix(m.bindMatrix);
    for (const v of new Set(g.index.array)) { p.fromBufferAttribute(P, v).applyMatrix4(m.bindMatrix); if (nearHem(p)) continue; n.fromBufferAttribute(N, v).applyMatrix3(nm).normalize();
      const i = pts.length; pts.push([p.x, p.y, p.z, n.x, n.y, n.z]); const k = `${Math.floor(p.x / C)},${Math.floor(p.y / C)},${Math.floor(p.z / C)}`; (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  }
  if (!pts.length) return 0;
  let cut = 0; const flags = new Map();
  for (const m of under) {
    const g = m.geometry, P = g.attributes.position; let covered = flags.get(P);
    if (!covered) {
      covered = new Uint8Array(P.count);
      for (const v of new Set(g.index.array)) {
        p.fromBufferAttribute(P, v).applyMatrix4(m.bindMatrix);
        const cx = Math.floor(p.x / C), cy = Math.floor(p.y / C), cz = Math.floor(p.z / C); let hit = false;
        for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) for (let dz = -1; dz <= 1 && !hit; dz++) {
          const L = grid.get(`${cx + dx},${cy + dy},${cz + dz}`); if (!L) continue;
          for (const i of L) { const q = pts[i], ex = q[0] - p.x, ey = q[1] - p.y, ez = q[2] - p.z, al = ex * q[3] + ey * q[4] + ez * q[5];
            if (al < -0.004 || al > CLOTH_COVER.gap) continue;
            const sx = ex - al * q[3], sy = ey - al * q[4], sz = ez - al * q[5]; if (sx * sx + sy * sy + sz * sz < CLOTH_COVER.side * CLOTH_COVER.side) { hit = true; break; } }
        }
        if (hit) covered[v] = 1;
      }
      flags.set(P, covered);
    }
    const I = g.index.array, keep = [];
    for (let t = 0; t < I.length; t += 3) { if (covered[I[t]] && covered[I[t + 1]] && covered[I[t + 2]]) { cut++; continue; } keep.push(I[t], I[t + 1], I[t + 2]); }
    if (keep.length !== I.length) g.setIndex(new THREE.BufferAttribute(new I.constructor(keep), 1));
  }
  return cut;
}

// a person's hair tinted (a world's cast entry `hair`: a colour the hair is multiplied by, its temples spared: round 2,
// Doug's salt-and-pepper read jet black in one light and ash grey in another; now a dark head of hair the same in every
// light, the grey kept at the temples (the sides above and in front of the ears, measured on his own face: faceFit), as
// the brief has him: "dark hair grey at the temples")
export function tintHair(inner, color) {
  if (typeof color !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(color)) return 0;
  const C = new THREE.Color(color), F = faceFit(inner), q = V();
  let n = 0;
  inner.traverse((o) => {
    // (hwfix3, the owner's 31/35.webp: a white blob at Price's crown: his hair's under-layer (hairUnder, the cap that closes
    // the crown under the cards, s2q2) was left out of the tint and stood a quarter brighter than his greyed cards)
    if (!o.isMesh || !/^(hair|hairShell|hairCards|hairUnder)$/.test(o.material?.name || '')) return;
    const g = o.geometry, P = g.attributes.position, had = g.attributes.color, col = new Float32Array(P.count * 3), under = o.material.name === 'hairUnder';
    for (let v = 0; v < P.count; v++) {
      let t = 0;
      if (F && o.isSkinnedMesh) { q.fromBufferAttribute(P, v).applyMatrix4(o.bindMatrix).applyMatrix4(F.inv);
        t = sstep(0.048, 0.064, Math.abs(q.x)) * sstep(-0.035, -0.005, q.y) * (1 - sstep(0.05, 0.085, q.y)) * sstep(F.zE - 0.15, F.zE - 0.11, q.z) * (1 - sstep(F.zE - 0.03, F.zE + 0.0, q.z)); }
      const k = 0.6 * t;
      for (let c = 0; c < 3; c++) col[v * 3 + c] = (had ? had.getComponent(v, c) : 1) * (C.toArray()[c] + (1 - C.toArray()[c]) * k) * (under ? 0.9 : 1);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.material.vertexColors = true; o.material.needsUpdate = true; n++;
  });
  return n;
}

// a person's brows tinted to go with their hair (a world's cast entry `brows`: a colour the brows' own texture is
// multiplied by; Jake's forged brows came out ginger under black hair)
export function tintBrows(inner, color) {
  if (typeof color !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(color)) return 0;
  let n = 0; inner.traverse((o) => { if (o.isMesh && o.material?.name === 'brows') { o.material.color?.set(color); n++; } });
  return n;
}

// a garment re-dyed and re-woven (a world's cast entry `cloth`: [{ mat: <material name regex>, color, fabric }]): round 3,
// the critics' 07: Kessler the masked robber's mid-grey puffer, smooth and lit like skin (pecs and a belly, no fabric),
// read as a bare grey mannequin under the market's lights. Dyed down (its map times `color`, so its own folds stay) and
// woven as `fabric` (polish.js FABRIC: 'coat' a heavy canvas work jacket's, 'denim', 'jersey', ...), rougher. -> count
export function dyeCloth(inner, list) {
  let n = 0; if (!Array.isArray(list)) return 0;
  for (const d of list) {
    if (!d || typeof d.mat !== 'string') continue; let re; try { re = new RegExp(d.mat); } catch { continue; }
    inner.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (!m || !re.test(m.name || '') || m.userData?.dyed) continue;
      if (typeof d.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(d.color)) m.color?.set(d.color);
      if (d.rough !== false) m.roughness = Math.max(m.roughness ?? 0.8, d.rough ?? 0.9); if (m.specularIntensity != null) m.specularIntensity = Math.min(m.specularIntensity, 0.35);
      // (C3.1.1, the owner: Mandi must GLOW in her white fur, never orange in a warm room: a cloth's `glow`, a cool white light
      // of its own (emissive, 0..0.4) and its `sheen` (a fur's soft bright edge) where the material has one)
      if (Number.isFinite(d.glow) && m.emissive) { m.emissive.set(typeof d.glowColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(d.glowColor) ? d.glowColor : '#E4ECFF'); m.emissiveIntensity = Math.max(0, Math.min(0.4, d.glow)); if (m.map && 'emissiveMap' in m && !m.emissiveMap) m.emissiveMap = m.map; }
      if (Number.isFinite(d.sheen) && 'sheen' in m) { m.sheen = Math.max(0, Math.min(1, d.sheen)); if (m.sheenColor) m.sheenColor.set('#F4F7FF'); }
      m.userData = { ...m.userData, dyed: true, ...(typeof d.fabric === 'string' ? { fabric: d.fabric } : {}) }; m.needsUpdate = true; n++; } });
  }
  return n;
}
