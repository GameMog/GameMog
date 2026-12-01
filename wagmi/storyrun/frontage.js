// Mog City story runner (Hotel Week, the cinematography pass, 30 Nov): a house front the story needs on a real street,
// built where its scene plays. Jake and Dana's house (Mission 02's "Why is there a cop parked in front of our house?")
// was a plaza: nobody's door behind her. It is a Sunset/Richmond rowhouse of the 1940s, as the city builds them: a
// stucco front the width of a 25-foot lot, the garage at the sidewalk, the arched tunnel entry beside it with its stairs
// rising inside to the front door at the living floor, the porch light on, the bay window over the garage lit warm
// behind sheers, a red clay tile strip along the top, the house number in brass, two bins by the garage, a shrub, the
// downspout and the gas meter. Its neighbours are the city's own buildings either side.
//   const F = buildRowhouse({ night, seed })   F.group (x along the front, +z toward the street, y up; its front face
//                                               at z 0, its middle at x 0), F.marks { stairFoot, door, porch, garage }
//   placeFrontage(F, { at, out })               stood with its face at `at` (x, z), facing `out` (the street's way)
// The scene's people stand at its marks (runner.js STEPS.cutscene, FRONTS: '@jake-house').
import * as THREE from 'three/webgpu';
import { kit } from './setkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// the garage door: a sectional door's panels, off-white, a few dents of shadow
function garageTex() {
  const [c, x] = cv(512, 512); x.fillStyle = '#E9E4D8'; x.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, j * 128, 512, 5); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(0, j * 128 + 5, 512, 3);
    for (let i = 0; i < 4; i++) { x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 4; x.strokeRect(i * 128 + 14, j * 128 + 22, 100, 86); } }
  return c;
}
// the clay tile strip: the rows of half-round tiles in their reds
function tileTex() {
  const [c, x] = cv(512, 256); x.fillStyle = '#7A3524'; x.fillRect(0, 0, 512, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0); g.addColorStop(0, '#5E2418'); g.addColorStop(0.5, ['#B5533A', '#A84A32', '#C2603F'][(i + j) % 3]); g.addColorStop(1, '#6A2A1C'); x.fillStyle = g; x.fillRect(i * 32 + (j % 2) * 16, j * 64, 30, 60); }
  return c;
}
// a window lit from inside: a warm room behind sheer curtains, a lamp's glow low in one corner (night), or the sky in
// the glass by day
function litTex(seed, night) {
  const [c, x] = cv(256, 256); let s = seed;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const g = x.createLinearGradient(0, 0, 0, 256);
  if (night) { g.addColorStop(0, '#6A4A30'); g.addColorStop(0.6, '#C89A60'); g.addColorStop(1, '#8A6038'); } else { g.addColorStop(0, '#9FB4C8'); g.addColorStop(1, '#3E4C5C'); }
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  if (night) { const lg = x.createRadialGradient(40 + r() * 170, 190, 4, 128, 190, 160); lg.addColorStop(0, 'rgba(255,226,170,0.95)'); lg.addColorStop(1, 'rgba(255,226,170,0)'); x.fillStyle = lg; x.fillRect(0, 0, 256, 256); }
  // (sheers: soft vertical folds)
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,248,236,${(night ? 0.1 : 0.22) + r() * 0.1})`; x.fillRect(i * 10 + r() * 4, 0, 4 + r() * 4, 256); }
  return c;
}

// (q3, 12) the lantern's seeded amber glass, brightest where the bulb is behind it, the light falling off to the frame
let LGLASS = null;
function lanternGlassTex() {
  if (LGLASS) return LGLASS; const [c, x] = cv(128, 200);
  const g = x.createRadialGradient(64, 92, 4, 64, 100, 110); g.addColorStop(0, '#FFF2D4'); g.addColorStop(0.3, '#FFCB80'); g.addColorStop(0.75, '#B86E2E'); g.addColorStop(1, '#5A3414'); x.fillStyle = g; x.fillRect(0, 0, 128, 200);
  let s = 5; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,240,210' : '90,50,20'},${0.05 + r() * 0.1})`; x.beginPath(); x.arc(r() * 128, r() * 200, 1 + r() * 3, 0, PI * 2); x.fill(); }
  LGLASS = c; return c;
}
// (q3, 12) a pool of light: soft, round, falling to nothing (laid additively on a wall)
let POOL = null;
function poolTex() {
  if (POOL) return POOL; const [c, x] = cv(128, 128); const g = x.createRadialGradient(64, 56, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  POOL = new THREE.CanvasTexture(c); POOL.colorSpace = THREE.SRGBColorSpace; POOL.userData.keep = true; return POOL;
}
// (q3, 12) the door's lite: lace hung behind the glass (a medallion and a border of scrolls in cream thread over the
// warm hall), and the glass in front of it: dark, its reflection of the street a few soft bands
function laceTex() {
  const [c, x] = cv(256, 320); x.clearRect(0, 0, 256, 320);
  x.strokeStyle = 'rgba(250,242,226,0.9)'; x.fillStyle = 'rgba(250,242,226,0.9)';
  // (the net ground: a fine diagonal mesh)
  x.lineWidth = 0.8; x.globalAlpha = 0.35; for (let i = -320; i < 320; i += 9) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 320, 320); x.stroke(); x.beginPath(); x.moveTo(i + 320, 0); x.lineTo(i, 320); x.stroke(); }
  x.globalAlpha = 1; x.lineWidth = 3;
  // (the medallion: an oval of petals round a rosette)
  x.save(); x.translate(128, 150); for (let k = 0; k < 14; k++) { x.save(); x.rotate((k / 14) * PI * 2); x.beginPath(); x.ellipse(0, -56, 9, 22, 0, 0, PI * 2); x.stroke(); x.restore(); }
  x.beginPath(); x.arc(0, 0, 18, 0, PI * 2); x.fill(); for (let k = 0; k < 8; k++) { x.save(); x.rotate((k / 8) * PI * 2); x.beginPath(); x.ellipse(0, -28, 5, 9, 0, 0, PI * 2); x.fill(); x.restore(); } x.restore();
  // (the border: scrolls along all four sides)
  x.lineWidth = 2.5; for (let i = 0; i < 9; i++) { for (const yy of [16, 304]) { x.beginPath(); x.arc(14 + i * 29, yy, 10, 0, PI * 1.5); x.stroke(); } }
  for (let j = 0; j < 11; j++) for (const xx of [14, 242]) { x.beginPath(); x.arc(xx, 30 + j * 26, 9, PI * 0.5, PI * 2); x.stroke(); }
  x.strokeRect(4, 4, 248, 312);
  return c;
}
function doorGlassTex() {
  const [c, x] = cv(128, 160); const g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#2E3844'); g.addColorStop(1, '#101418'); x.fillStyle = g; x.fillRect(0, 0, 128, 160);
  // (the street's reflection: the sky's last light high, a lamp's streak, soft diagonal bands)
  x.globalAlpha = 0.5; for (const [a, w] of [[20, 26], [70, 12], [96, 6]]) { const bg = x.createLinearGradient(a, 0, a + w, 0); bg.addColorStop(0, 'rgba(160,180,210,0)'); bg.addColorStop(0.5, 'rgba(160,180,210,0.5)'); bg.addColorStop(1, 'rgba(160,180,210,0)'); x.fillStyle = bg; x.save(); x.transform(1, 0, -0.35, 1, 30, 0); x.fillRect(a, 0, w, 160); x.restore(); }
  x.globalAlpha = 1; return c;
}
// (q3, 12) the front door (local: hung in its opening, its foot at y 0, the street at +z): a leaf of stained walnut in
// stiles and rails, two raised panels under the lock rail (their sticking round them), the glazed lite over it (glass
// and the lace behind it), brass knob, deadbolt, kick plate and three butt hinges at the left jamb, where its hinge
// (userData.hinge, turned +a about y) swings it IN, away from the street. One mesh per material; kept out of the bake
function frontDoor(K, { DW = 0.95, DH = 2.03, litK = 1 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-front-door';
  const hinge = new THREE.Group(); hinge.name = 'hw-door-hinge'; hinge.position.set(-DW / 2, 0, -0.005); G.add(hinge); G.userData.hinge = hinge;
  const T = 0.045, bins = { wood: [], brass: [] }, bx = (bin, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); bins[bin].push(g.toNonIndexed()); };
  const S = 0.13, yLock = 0.98, lockH = 0.17, yBot = 0.24, topH = 0.13;
  bx('wood', S, DH, T, S / 2, DH / 2, 0); bx('wood', S, DH, T, DW - S / 2, DH / 2, 0);
  bx('wood', DW - 2 * S, topH, T, DW / 2, DH - topH / 2, 0); bx('wood', DW - 2 * S, lockH, T, DW / 2, yLock, 0); bx('wood', DW - 2 * S, yBot, T, DW / 2, yBot / 2, 0);
  const y0 = yBot, y1 = yLock - lockH / 2, mS = 0.1; bx('wood', mS, y1 - y0, T, DW / 2, (y0 + y1) / 2, 0);
  const pw = (DW - 2 * S - mS) / 2, ph = y1 - y0;
  for (const pcx of [S + pw / 2, DW - S - pw / 2]) {
    // (the panel: its flat margin thinner than the frame, the raised field proud of it, the sticking round the opening)
    bx('wood', pw, ph, T * 0.45, pcx, (y0 + y1) / 2, 0); bx('wood', pw - 0.1, ph - 0.1, T * 0.72, pcx, (y0 + y1) / 2, 0); bx('wood', pw - 0.14, ph - 0.14, T * 0.8, pcx, (y0 + y1) / 2, 0);
    for (const sz of [-1, 1]) { bx('wood', pw, 0.014, 0.01, pcx, y0 + 0.007, sz * (T / 2 - 0.002)); bx('wood', pw, 0.014, 0.01, pcx, y1 - 0.007, sz * (T / 2 - 0.002)); bx('wood', 0.014, ph, 0.01, pcx - pw / 2 + 0.007, (y0 + y1) / 2, sz * (T / 2 - 0.002)); bx('wood', 0.014, ph, 0.01, pcx + pw / 2 - 0.007, (y0 + y1) / 2, sz * (T / 2 - 0.002)); } }
  // (the lite's opening over the lock rail, its glazing bead both faces)
  const gy0 = yLock + lockH / 2, gy1 = DH - topH, gw = DW - 2 * S, gh = gy1 - gy0;
  for (const sz of [-1, 1]) { bx('wood', gw, 0.02, 0.012, DW / 2, gy0 + 0.01, sz * (T / 2 - 0.004)); bx('wood', gw, 0.02, 0.012, DW / 2, gy1 - 0.01, sz * (T / 2 - 0.004)); bx('wood', 0.02, gh, 0.012, S + 0.01, gy0 + gh / 2, sz * (T / 2 - 0.004)); bx('wood', 0.02, gh, 0.012, DW - S - 0.01, gy0 + gh / 2, sz * (T / 2 - 0.004)); }
  // (brass: the knob both sides on its rose, the deadbolt's thumb and cylinder, the kick plate, the three hinges)
  for (const sz of [-1, 1]) { const k = new THREE.SphereGeometry(0.027, 14, 10); k.scale(1, 1, 0.8); k.translate(DW - 0.075, yLock, sz * (T / 2 + 0.045)); bins.brass.push(k.toNonIndexed());
    const n = new THREE.CylinderGeometry(0.009, 0.012, 0.04, 10); n.rotateX(PI / 2); n.translate(DW - 0.075, yLock, sz * (T / 2 + 0.02)); bins.brass.push(n.toNonIndexed());
    const ro = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16); ro.rotateX(PI / 2); ro.translate(DW - 0.075, yLock, sz * (T / 2 + 0.003)); bins.brass.push(ro.toNonIndexed());
    const db = new THREE.CylinderGeometry(0.02, 0.02, 0.012, 16); db.rotateX(PI / 2); db.translate(DW - 0.075, yLock + 0.16, sz * (T / 2 + 0.006)); bins.brass.push(db.toNonIndexed()); }
  bx('brass', DW - 0.08, 0.2, 0.003, DW / 2, 0.11, T / 2 + 0.0015);
  for (const hy of [0.24, DH / 2, DH - 0.24]) { bx('brass', 0.018, 0.1, 0.034, -0.002, hy, -T / 2 + 0.016); const kn = new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8); kn.translate(-0.006, hy, -T / 2 - 0.006); bins.brass.push(kn.toNonIndexed()); }
  // (the stain: a walnut's grain, its open pores; varnished)
  const [gc, gx] = cv(128, 512); { let s = 77; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); gx.fillStyle = '#4A2C1A'; gx.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 90; i++) { gx.strokeStyle = `rgba(${r() < 0.5 ? '30,16,8' : '110,70,40'},${0.15 + r() * 0.25})`; gx.lineWidth = 0.6 + r() * 1.8; gx.beginPath(); let xx = r() * 128; gx.moveTo(xx, 0); for (let yy = 0; yy <= 512; yy += 32) { xx += (r() - 0.5) * 4; gx.lineTo(xx, yy); } gx.stroke(); } }
  const gt = K.tex(gc);
  const mats = { wood: new THREE.MeshStandardMaterial({ map: gt, color: '#FFFFFF', roughness: 0.34, metalness: 0 }), brass: new THREE.MeshStandardMaterial({ color: '#C8A060', roughness: 0.25, metalness: 1 }) };
  for (const [k, list] of Object.entries(bins)) { const g = mergeGeometries(list, false); g.computeVertexNormals(); const m = new THREE.Mesh(g, mats[k]); m.castShadow = true; m.receiveShadow = true; m.userData.keep = true; hinge.add(m); }
  // the lite: the lace behind (the hall's warm light through it), the glass in front (dark, reflecting)
  const lt = K.tex(laceTex()), lace = new THREE.MeshStandardMaterial({ map: lt, emissive: '#FFC890', emissiveMap: lt, emissiveIntensity: 0.12 + 0.3 * litK, roughness: 0.9, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), lace); lp.position.set(DW / 2, gy0 + gh / 2, -0.008); lp.userData.keep = true; lp.renderOrder = 1; hinge.add(lp);
  const gl = K.tex(doorGlassTex()), glass = new THREE.MeshStandardMaterial({ map: gl, color: '#FFFFFF', roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), glass); gp.position.set(DW / 2, gy0 + gh / 2, 0.003); gp.userData.keep = true; gp.renderOrder = 2; hinge.add(gp);
  return G;
}
// shiplap siding: painted boards 15 cm to the course, each one's shadow line under its lap, the paint's grain (one
// canvas per colour; laid in metres by the kit's world UVs, 1 m a tile)
const SIDING = new Map();
function sidingTex(tint, seed = 7) {
  if (SIDING.has(tint)) return SIDING.get(tint);
  const [c, x] = cv(256, 256); let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  x.fillStyle = tint; x.fillRect(0, 0, 256, 256);
  const course = 256 / 6.67;
  for (let k = 0; k < 7; k++) { const y = k * course;
    const g = x.createLinearGradient(0, y, 0, y + course); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.8, 'rgba(0,0,0,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.10)'); x.fillStyle = g; x.fillRect(0, y, 256, course);
    x.fillStyle = 'rgba(0,0,0,0.42)'; x.fillRect(0, y + course - 3, 256, 3); x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, y + course, 256, 1); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.04})`; x.fillRect(r() * 256, r() * 256, 6 + r() * 30, 1); }
  // (a board's butt joint here and there)
  for (let k = 0; k < 7; k++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(Math.floor(r() * 240), k * course + 2, 2, course - 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.keep = true; SIDING.set(tint, t); return t;
}
const siding = (K, tint) => { const m = K.std({ map: sidingTex(tint), roughness: 0.78 }); m.userData.tile = 1; return m; };

// a double-hung window in a trim casing (local: its face at z 0 toward +z, its foot at y 0): the sashes, the meeting
// rail, the sill and its apron, the head's cap; lit from inside at night or the sky by day
function sash(K, G, x, y, z, w, h, { ry = 0, trim, lit, parent = G } = {}) {
  const S = K.grp(x, y, z, ry, parent);
  K.box(w, h, 0.03, lit, 0, 0, -0.02, { parent: S, shadow: false });
  K.box(w, 0.05, 0.05, trim, 0, h * 0.52, 0, { parent: S, shadow: false });
  K.box(0.035, h, 0.04, trim, 0, 0, 0, { parent: S, shadow: false });
  for (const s of [-1, 1]) K.box(0.1, h + 0.1, 0.05, trim, s * (w / 2 + 0.05), -0.05, 0.01, { parent: S });
  K.box(w + 0.3, 0.05, 0.12, trim, 0, -0.08, 0.04, { parent: S }); K.box(w + 0.1, 0.12, 0.035, trim, 0, -0.2, 0.01, { parent: S, shadow: false });
  K.box(w + 0.26, 0.12, 0.06, trim, 0, h + 0.05, 0.02, { parent: S }); K.box(w + 0.34, 0.04, 0.1, trim, 0, h + 0.17, 0.03, { parent: S });
  return S;
}
// a three-sided bay (local: centred on x, its foot at y, projecting `proj` toward +z): the front's two sashes, a side
// sash at 45 degrees each side, the panelled skirt under them, the bay's own cornice over
function bay(K, G, bx, y, { fw = 1.9, side = 0.72, proj = 0.55, h = 1.75, sill = 0.75, wall, trim, lit } = {}) {
  const B = K.grp(bx, y, 0, 0, G), a = PI / 4, sx = fw / 2 + Math.cos(a) * side / 2;
  K.box(fw, sill, 0.1, wall, 0, 0, proj - 0.05, { parent: B });
  for (const s of [-1, 1]) { const p = K.box(side, sill, 0.1, wall, s * sx, 0, proj / 2 - 0.02, { parent: B }); p.rotation.y = -s * a; }
  for (const px of [-fw / 4, fw / 4]) sash(K, B, px, sill, proj, fw / 2 - 0.22, h, { trim, lit, parent: B });
  for (const s of [-1, 1]) { const g2 = K.grp(s * sx, sill, proj / 2 - 0.02 + 0.05, -s * a, B); sash(K, g2, 0, 0, 0, side - 0.26, h, { trim, lit, parent: g2 }); }
  // (the corner posts, the bay's entablature and its little cornice; the roof of it flashed into the wall)
  for (const s of [-1, 1]) K.box(0.1, h + sill + 0.25, 0.1, trim, s * fw / 2, 0, proj - 0.04, { parent: B });
  K.box(fw + 0.25, 0.28, 0.14, trim, 0, sill + h + 0.22, proj - 0.04, { parent: B });
  for (const s of [-1, 1]) { const e = K.box(side + 0.12, 0.28, 0.14, trim, s * sx, sill + h + 0.22, proj / 2 - 0.02, { parent: B }); e.rotation.y = -s * a; }
  K.box(fw + side * 1.4 + 0.2, 0.06, proj + 0.12, trim, 0, sill + h + 0.5, proj / 2, { parent: B });
  return B;
}
// a cornice: the frieze band, a row of brackets (modillions) under the projecting crown, its top (local: on the face)
function cornice(K, G, x, y, w, { trim, frieze, d = 0.45, n = null } = {}) {
  K.box(w, 0.42, 0.06, frieze || trim, x, y, 0.03, { parent: G });
  K.box(w + 0.1, 0.08, 0.14, trim, x, y + 0.42, 0.07, { parent: G });
  const k = n || Math.max(3, Math.round(w / 0.55));
  for (let i = 0; i < k; i++) { const bx = x - w / 2 + 0.2 + (i * (w - 0.4)) / (k - 1); K.box(0.09, 0.28, d - 0.05, trim, bx, y + 0.5, (d - 0.05) / 2, { parent: G }); }
  K.box(w + 0.3, 0.12, d + 0.1, trim, x, y + 0.78, (d + 0.1) / 2, { parent: G }); K.box(w + 0.36, 0.06, d + 0.16, trim, x, y + 0.9, (d + 0.16) / 2, { parent: G });
}

// (round 2: `lit` 0..1, how far into the evening (runner.js stageFront: 0 till 18:36, 1 from 20:30): at 19:16 (M02's
// doorstep, still golden) the lanterns, the porch lights and the hall had burnt the frame white at full night strength)
export function buildRowhouse({ night = true, lit: litK = night ? 1 : 0, seed = 1482, tint = '#8FA2B0', trim = '#F2EADA', floors = 1 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-rowhouse';
  const K = kit(G, { night });
  // (q2: an Edwardian of the Mission, as Guerrero St has them (it had been one flat cream stucco plane with no windows
  // beside the door): shiplap siding painted a slate blue, cream trim; a three-sided bay rising beside the stoop through
  // every floor; the entry at the lot's right edge under a portico of pilasters and a lintel, its transom with the house
  // number in gold leaf; a cornice on brackets along the top and a belt course between the floors; the neighbours'
  // fronts either side at the lot lines, so a lens's edge finds a street of houses, not the city's blank wall)
  floors = Math.max(1, Math.min(3, Math.round(floors)));
  const M = K.mat, W = 7.2, gh = 3.2, H = gh + floors * 3.0 + 0.4;
  const wall = siding(K, tint), trimM = K.std({ color: trim, roughness: 0.6 }), stucco = wall;
  // (q3, 12: at dusk the paint taken down, so the hall's glow and the lanterns are the brightest values of the front and
  // the cutscene's key does not burn the slate blue and the cream trim to white behind Dana; by day as painted)
  // (`dusk`: from the evening's first lamps (night, past 18:30) the front at least 0.6 of the way into its night look)
  const dusk = night ? Math.max(litK, 0.6) : litK;
  wall.color.multiplyScalar(1 - 0.5 * dusk); trimM.color.multiplyScalar(1 - 0.45 * dusk);
  const concrete = K.scan('concrete', { tint: '#B8B2A6', rough: 0.95 });
  const lt = K.tex(litTex(seed, night)), lit = K.std({ map: lt, emissive: '#FFFFFF', emissiveMap: lt, emissiveIntensity: 0.06 + 0.79 * litK, roughness: 0.12 });
  const ax0 = 1.45, ax1 = 2.95, archTop = gh;
  // (the front's wall, in pieces round the entry's recess: 0.5 m thick so the reveals read)
  K.box(W, H - gh, 0.5, wall, 0, gh, -0.25);
  K.box(ax0 + W / 2, gh, 0.5, wall, (ax0 - W / 2) / 2, 0, -0.25);
  K.box(W / 2 - ax1, gh, 0.5, wall, (ax1 + W / 2) / 2, 0, -0.25);
  // (a raised foundation course along the foot, a water table over it)
  K.box(W, 0.5, 0.06, K.std({ color: '#8A847A', roughness: 0.9 }), 0, 0, 0.03); K.box(W, 0.06, 0.1, trimM, 0, 0.5, 0.05);
  // (the corner boards at the lot lines)
  for (const s of [-1, 1]) K.box(0.16, H, 0.08, trimM, s * (W / 2 - 0.08), 0, 0.04);
  void archTop;
  { const cx = (ax0 + ax1) / 2, ew = ax1 - ax0, D = 0.55, steps = 4, rise = 0.68, run = 0.28, doorZ = -0.5 - D + 0.08;
    const tread = K.std({ color: '#8E4A36', roughness: 0.7 }), riser = K.std({ color: '#D8CFC0', roughness: 0.8 }), iron = K.std({ color: '#141414', roughness: 0.45, metalness: 0.6 });
    const inner = K.std({ color: '#E8E0D0', roughness: 0.9 });
    K.box(0.12, gh, D + 0.5, inner, ax0 + 0.06, 0, -(D + 0.5) / 2); K.box(0.12, gh, D + 0.5, inner, ax1 - 0.06, 0, -(D + 0.5) / 2);
    K.box(ew, 0.12, D + 0.5, inner, cx, gh - 0.12, -(D + 0.5) / 2);
    const DW = 0.95, DH = 2.03, side = (ew - DW) / 2;
    K.box(side, gh, 0.1, inner, ax0 + side / 2, 0, doorZ - 0.05); K.box(side, gh, 0.1, inner, ax1 - side / 2, 0, doorZ - 0.05);
    // (over the door: its transom light, the house's number in gold leaf on the glass; the wall above it)
    const tY = rise + DH + 0.07, tH = gh - 0.12 - tY - 0.08;
    K.box(DW, gh - 0.12 - (tY + tH), 0.1, inner, cx, tY + tH, doorZ - 0.05);
    { const [c, x] = cv(512, 160); x.fillStyle = night ? '#6A4A30' : '#2E3640'; x.fillRect(0, 0, 512, 160); if (night) { const g = x.createRadialGradient(256, 80, 10, 256, 80, 260); g.addColorStop(0, 'rgba(255,214,150,0.9)'); g.addColorStop(1, 'rgba(255,200,130,0.2)'); x.fillStyle = g; x.fillRect(0, 0, 512, 160); }
      x.fillStyle = '#E2B45A'; x.strokeStyle = '#6A4A18'; x.lineWidth = 3; x.font = 'italic 700 108px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText(String(seed), 256, 86); x.fillText(String(seed), 256, 86);
      const t = K.tex(c); K.box(DW, tH, 0.02, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.15 + 0.55 * litK, roughness: 0.15 }), cx, tY, doorZ - 0.02, { shadow: false });
      // (the transom's sill in the casing's paint: dark, from the low lens it had read as the door's top overhanging the step)
      K.box(DW + 0.06, 0.06, 0.05, trimM, cx, tY - 0.06, doorZ - 0.005); }
    // (its walls a warm low glow of their own, no light of its own: a point light there blew out whoever stood in the door)
    // (q3, 12: the hall the warmest, brightest value of the front at 19:22: its paper lit by a pendant in the hall's
    // ceiling (seen through the open door, a pool down the back wall), not a uniform brown)
    { const [hc, hx] = cv(256, 256); hx.fillStyle = '#6A4A30'; hx.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 16) { hx.fillStyle = 'rgba(255,230,190,0.08)'; hx.fillRect(i, 0, 6, 256); }
      const hg = hx.createRadialGradient(128, 30, 6, 128, 60, 230); hg.addColorStop(0, 'rgba(255,214,160,0.95)'); hg.addColorStop(0.45, 'rgba(230,170,110,0.45)'); hg.addColorStop(1, 'rgba(60,36,20,0.2)'); hx.fillStyle = hg; hx.fillRect(0, 0, 256, 256);
      var hallT = K.tex(hc); }
    { const hall = K.std({ map: hallT, color: '#FFFFFF', roughness: 0.9, emissive: '#FFFFFF', emissiveMap: hallT, emissiveIntensity: 0.12 + 0.6 * dusk }), floorM = K.std({ color: '#5A3A26', roughness: 0.55 });
      hall.userData.tile = null;
      if (dusk > 0.05) { const P = K.grp(cx, rise + DH + 0.22, doorZ - 0.85, 0); K.cyl(0.004, 0.004, 0.12, K.mat.black, 0, 0, 0, { parent: P, shadow: false }); const sh = K.cyl(0.03, 0.1, 0.12, K.std({ color: '#F2E2C0', emissive: '#FFD49A', emissiveIntensity: 0.6 * litK, roughness: 0.5, side: THREE.DoubleSide }), 0, -0.12, 0, { parent: P, seg: 20, shadow: false }); void sh; K.bulb(0, -0.1, 0, 0.025, '#FFE0A8', 2 + 3 * litK, P); }
      K.box(DW + 0.3, 0.05, 1.4, floorM, cx, rise - 0.05, doorZ - 0.8); K.box(DW + 0.3, 0.05, 1.4, hall, cx, rise + DH + 0.25, doorZ - 0.8);
      K.box(0.05, DH + 0.3, 1.4, hall, cx - DW / 2 - 0.15, rise, doorZ - 0.8); K.box(0.05, DH + 0.3, 1.4, hall, cx + DW / 2 + 0.15, rise, doorZ - 0.8);
      K.box(DW + 0.3, DH + 0.3, 0.05, hall, cx, rise, doorZ - 1.5);
      K.box(0.36, 0.5, 0.03, K.std({ color: '#2E2A26', roughness: 0.6 }), cx + 0.15, rise + 1.1, doorZ - 1.46); K.box(0.3, 0.42, 0.01, K.std({ color: '#B8A88E', roughness: 0.8 }), cx + 0.15, rise + 1.14, doorZ - 1.44); }
    // (the portico: a pilaster either side of the recess, its base and its capital, the lintel's entablature across)
    for (const sx of [ax0, ax1]) { K.box(0.22, gh - 0.4, 0.1, trimM, sx, 0, 0.05); K.box(0.28, 0.16, 0.14, trimM, sx, 0, 0.07); K.box(0.3, 0.12, 0.16, trimM, sx, gh - 0.52, 0.08); K.box(0.26, 0.06, 0.13, trimM, sx, gh - 0.4, 0.065); }
    K.box(ew + 0.5, 0.3, 0.14, trimM, cx, gh - 0.4, 0.07); K.box(ew + 0.6, 0.08, 0.22, trimM, cx, gh - 0.1, 0.11);
    const zL = doorZ + 0.5;
    K.box(ew - 0.24, rise, zL - doorZ, riser, cx, 0, (zL + doorZ) / 2); K.box(ew - 0.22, 0.025, zL - doorZ + 0.02, tread, cx, rise - 0.025, (zL + doorZ) / 2);
    for (let j = 1; j < steps; j++) { const top = (rise * (steps - j)) / steps, z0 = zL + (j - 1) * run, z1 = z0 + run;
      K.box(ew - 0.24, top, run, riser, cx, 0, (z0 + z1) / 2); K.box(ew - 0.22, 0.025, run + 0.02, tread, cx, top - 0.025, (z0 + z1) / 2 + 0.01); }
    const zF = zL + (steps - 1) * run;
    for (const sx of [ax0 + 0.2, ax1 - 0.2]) {
      const yF = rise / steps, yL = rise; K.cyl(0.02, 0.02, 0.92, iron, sx, yF, zF - 0.1, { seg: 8 }); K.cyl(0.02, 0.02, 0.92, iron, sx, yL, zL - 0.05, { seg: 8 });
      const a = new THREE.Vector3(sx, yF + 0.9, zF - 0.1), b = new THREE.Vector3(sx, yL + 0.9, zL - 0.05), L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 8), iron); rail.position.copy(mid); rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); rail.castShadow = true; G.add(rail);
      K.box(0.04, 0.04, zL - doorZ - 0.1, iron, sx, yL + 0.88, (zL + doorZ) / 2 + 0.02);
      for (let k = 1; k < 4; k++) { const t = k / 4, py = yF + (yL - yF) * t, pz = zF - 0.1 + (zL - 0.05 - (zF - 0.1)) * t; K.cyl(0.01, 0.01, 0.9, iron, sx, py, pz, { seg: 6, shadow: false }); } }
    // (q3, 12: the door built as a door, not the kit's slab (loop2-12: its lite an evenly lit white rectangle, the
    // brightest thing behind Dana's head; no panels, no casing): frontDoor() below, a panelled leaf in a stained walnut
    // with a glazed upper lite (lace behind the glass, the glass itself dark and reflecting the street), hung on its
    // hinges at the left jamb to swing IN, into the hall; the casing round the opening and the transom; its own
    // meshes kept out of the bake so the hinge carries them)
    const door = frontDoor(K, { DW, DH, litK: dusk });
    door.position.set(cx, rise, doorZ + 0.01); G.add(door);
    { const trimC = trimM;
      // (the casing: side casings on plinth blocks, a head casing over the transom with its cap; the jambs inside)
      for (const s of [-1, 1]) { K.box(0.12, tY + tH - rise + 0.02, 0.03, trimC, cx + s * (DW / 2 + 0.07 + 0.06), rise, doorZ + 0.015, { shadow: false }); K.box(0.14, 0.2, 0.04, trimC, cx + s * (DW / 2 + 0.07 + 0.06), rise, doorZ + 0.02, { shadow: false });
        K.box(0.07, DH + 0.07, 0.12, trimC, cx + s * (DW / 2 + 0.035), rise, doorZ - 0.05, { shadow: false }); }
      K.box(DW + 0.4, 0.07, 0.035, trimC, cx, tY + tH, doorZ + 0.018, { shadow: false });
      K.box(DW + 0.46, 0.025, 0.06, trimC, cx, tY + tH + 0.06, doorZ + 0.03, { shadow: false });
      K.box(DW + 0.14, 0.07, 0.12, trimC, cx, rise + DH, doorZ - 0.05, { shadow: false });
      // (the sill: a hardwood saddle under the door)
      K.box(DW + 0.1, 0.025, 0.16, K.std({ color: '#6A4428', roughness: 0.4 }), cx, rise - 0.005, doorZ + 0.02, { shadow: false }); }
    G.userData.openDoor = (a) => { door.userData.hinge.rotation.y = Math.abs(a); };
    // (the lanterns on the wall either side of the portico, each on its own bracket: a back plate, a scrolled arm out
    // from it, the lantern hung under the arm, its glass the light; q1's left one had been half buried in the recess's
    // ceiling)
    // (q3, 12: the lantern's glass is seeded amber glass lit from the bulb inside, brightest round the bulb and falling
    // off to its frame (it had been one emissive box past white, clipped); its light laid on the wall round it, a warm
    // pool on the siding and on the pilaster's face (the porch's one point light reaches only one of them))
    const glassT = K.tex(lanternGlassTex()), pool = poolTex();
    const lantern = (x, y, z) => { const L = K.grp(x, y, z, 0);
      K.box(0.1, 0.24, 0.02, iron, 0, -0.12, 0.01, { parent: L }); K.box(0.025, 0.025, 0.2, iron, 0, 0.02, 0.11, { parent: L });
      const sc = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 14, PI), iron); sc.rotation.y = PI / 2; sc.position.set(0, -0.04, 0.08); L.add(sc);
      K.box(0.012, 0.05, 0.012, iron, 0, -0.03, 0.2, { parent: L, shadow: false });
      const gm = new THREE.MeshStandardMaterial({ map: glassT, emissive: '#FFFFFF', emissiveMap: glassT, emissiveIntensity: 0.12 + 0.9 * dusk, roughness: 0.18, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
      for (const [px, pz, ry] of [[0, 0.135, 0], [0, 0.265, 0], [-0.065, 0.2, PI / 2], [0.065, 0.2, PI / 2]]) { const pn = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.2), gm); pn.position.set(px, -0.27 + 0.1, pz); pn.rotation.y = ry; pn.userData.keep = true; L.add(pn); }
      for (const [px, pz] of [[-0.065, 0.135], [0.065, 0.135], [-0.065, 0.265], [0.065, 0.265]]) K.box(0.012, 0.22, 0.012, iron, px, -0.28, pz, { parent: L, shadow: false });
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 4), iron); cap.rotation.y = PI / 4; cap.position.set(0, -0.03, 0.2); L.add(cap); K.box(0.15, 0.02, 0.15, iron, 0, -0.29, 0.2, { parent: L });
      K.bulb(0, -0.17, 0.2, 0.018, '#FFD9A0', 0.8 + 2.2 * litK, L);
      // (the pool of its light: on the siding behind (z 0) and on the pilaster's face it hangs from (z 0.1))
      if (dusk > 0.05) for (const [zz, w, k] of [[-z + 0.004, 1.6, 1.1], [0.003, 0.24, 0.9]]) { const pm = new THREE.MeshBasicMaterial({ map: pool, color: new THREE.Color('#FFB868').multiplyScalar(k * dusk), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
        const pp = new THREE.Mesh(new THREE.PlaneGeometry(w, Math.min(1.6, w * 1.2)), pm); pp.position.set(0, -0.2, zz); pp.renderOrder = 2; pp.userData.keep = true; L.add(pp); }
      return L; };
    lantern(ax0, 2.5, 0.1); lantern(ax1, 2.5, 0.1);
    // (the mailbox on the wall right of the stoop: a black box under its rounded lid on a hinge, the slot, a brass name
    // card holder; a brass number plaque by the door as well)
    { const MB = K.grp(ax1 + 0.33, 1.15, 0.0, 0); K.box(0.3, 0.3, 0.12, iron, 0, 0, 0.06, { parent: MB, r: 0.012 });
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.32, 14, 1, false, 0, PI), iron); lid.rotation.z = PI / 2; lid.position.set(0, 0.3, 0.07); lid.scale.z = 0.9; lid.castShadow = true; MB.add(lid);
      K.cyl(0.008, 0.008, 0.33, M.brass, 0, 0.3 - 0.165, 0.005, { parent: MB, rz: PI / 2, seg: 8, shadow: false });
      K.box(0.2, 0.012, 0.005, K.std({ color: '#050505' }), 0, 0.22, 0.123, { parent: MB, shadow: false }); K.box(0.1, 0.04, 0.006, M.brass, 0, 0.1, 0.123, { parent: MB, shadow: false });
      K.box(0.03, 0.02, 0.03, M.brass, 0, 0.15, 0.13, { parent: MB, shadow: false }); }
    { const [c, x] = cv(128, 256); x.fillStyle = '#1E1E1E'; x.fillRect(0, 0, 128, 256); x.strokeStyle = '#C9A050'; x.lineWidth = 6; x.strokeRect(6, 6, 116, 244); x.fillStyle = '#E2BE6A'; x.font = '700 50px Georgia, serif'; x.textAlign = 'center'; String(seed).split('').forEach((d, i) => x.fillText(d, 64, 62 + i * 52));
      K.box(0.1, 0.2, 0.012, K.std({ map: K.tex(c), roughness: 0.4, metalness: 0.3 }), ax0, 1.5, 0.106, { shadow: false }); }
    G.userData.marks = { stairFoot: [cx, 0, zF + 0.5], door: [cx, rise + 1.0, doorZ + 0.3], porch: [ax1 + 0.38, 2.0, 0.2],
      threshold: [cx + 0.17, rise, doorZ - 0.02], jamb: [cx + DW / 2 + 0.02, rise + 1.25, doorZ + 0.03], doorstep: [cx - 0.22, rise, doorZ + 0.3] };
    G.userData.hall = { at: [cx, rise + 1.9, doorZ - 0.8] };
    G.userData.lights = [{ at: [cx - 0.1, rise + 1.7, doorZ + 0.7], color: '#FFCF94', k: 1.2 * Math.max(litK, night ? 0.3 : 0), dist: 4.5 }, { at: [ax1, 2.3, 0.45], color: '#FFD49A', k: 0.9 * litK, dist: 3.5 }];
  }
  void stucco;
  // (its sides returned 1.4 m back, so nothing of the building behind shows round its edges)
  for (const sx of [-1, 1]) K.box(0.25, H + 0.4, 1.4, wall, sx * (W / 2 - 0.12), 0, -0.95);
  // the bay, beside the stoop, rising through every floor; over the entry on each upper floor a pair of sashes
  for (let fl = 0; fl <= floors; fl++) {
    const fy = fl === 0 ? 0.5 : gh + (fl - 1) * 3.0 + 0.1, lt2 = K.tex(litTex(seed + 13 * fl, night));
    const litF = fl === 0 ? lit : K.std({ map: lt2, emissive: '#FFFFFF', emissiveMap: lt2, emissiveIntensity: 0.06 + (fl % 2 ? 0.49 : 0.74) * litK, roughness: 0.12 });
    bay(K, G, -0.32, fy, { fw: 1.9, side: 0.72, proj: 0.55, h: fl === 0 ? 1.85 : 1.75, sill: fl === 0 ? 0.42 : 0.72, wall, trim: trimM, lit: litF });
    if (fl > 0) for (const x of [ax0 + 0.42, ax1 - 0.4]) sash(K, G, x, fy + 0.72, 0.02, 0.6, 1.6, { trim: trimM, lit: litF });
    if (fl > 0) { K.box(W - 0.2, 0.22, 0.1, trimM, 0, fy - 0.3, 0.05); K.box(W - 0.1, 0.05, 0.14, trimM, 0, fy - 0.08, 0.07); }
  }
  // (a narrow window by the bay's far side, on the ground floor, and the bins under it)
  sash(K, G, -2.95, 1.1, 0.02, 0.5, 1.4, { trim: trimM, lit });
  // the top: the cornice on its brackets the width of the front, a low parapet behind it
  cornice(K, G, 0, H - 1.0, W - 0.1, { trim: trimM });
  K.box(W, 0.6, 0.3, wall, 0, H - 0.1, -0.5);
  // the sidewalk in front: a concrete apron to the kerb; the gas meter; the downspout at the lot line; the bins; a shrub
  K.box(W - 0.3, 0.04, 1.6, concrete, 0, -0.01, 0.8, { shadow: false });
  K.box(0.32, 0.42, 0.22, M.steel, -1.95, 0.0, 0.11); K.cyl(0.02, 0.02, 0.6, M.steel, -1.85, 0, 0.12, { seg: 8 });
  { const pipe = K.std({ color: '#C8C0B0', roughness: 0.6, metalness: 0.2 }); K.cyl(0.045, 0.045, H + 0.2, pipe, -W / 2 + 0.25, 0, 0.1, { seg: 10 }); }
  K.prop('trash-cans', -W / 2 + 0.75, 0, 0.5, { ry: 0.15, s: 0.95 });
  K.prop('shrub', ax0 - 0.55, 0, 0.45, { s: 0.5 });
  // the neighbours: a front either side at the lot line, each its own colour, its bay or its garage, its cornice
  neighbour(K, G, W / 2 + 3.6, { tint: '#E2CC8A', trim: '#FBF6EA', H: H - 0.2, night, litK, seed: seed + 1, bayAt: -0.3, garage: false });
  neighbour(K, G, -W / 2 - 3.6, { tint: '#A4AE8E', trim: '#F2EEE2', H: H + 0.3, night, litK, seed: seed + 2, bayAt: 0.6, garage: true });
  K.bake();
  return { group: G, K, marks: G.userData.marks, lights: G.userData.lights || [] };
}
// a neighbour's front, 7.2 m wide, centred at x (its face a few centimetres behind this house's, so the lot line reads):
// shiplap in its own paint, a bay through its floors, a garage door under it or a stoop, the cornice; returned at the
// outer side so the city's building does not show round it
function neighbour(K, G, x, { tint, trim, H, night, litK = night ? 1 : 0, seed, bayAt = 0, garage = false } = {}) {
  const N = K.grp(x, 0, -0.06, 0, G), W = 7.2, wall = siding(K, tint), trimM = K.std({ color: trim, roughness: 0.6 });
  const lt = K.tex(litTex(seed, night)), lit = K.std({ map: lt, emissive: '#FFFFFF', emissiveMap: lt, emissiveIntensity: 0.06 + 0.54 * litK, roughness: 0.12 });
  K.box(W, H, 0.4, wall, 0, 0, -0.2, { parent: N });
  K.box(W, 0.5, 0.06, K.std({ color: '#8A847A', roughness: 0.9 }), 0, 0, 0.03, { parent: N });
  for (const s of [-1, 1]) K.box(0.16, H, 0.08, trimM, s * (W / 2 - 0.08), 0, 0.04, { parent: N });
  const side = x > 0 ? 1 : -1; K.box(0.25, H + 0.3, 1.6, wall, side * (W / 2 - 0.12), 0, -0.9, { parent: N });
  const floorsN = Math.max(1, Math.round((H - 3.6) / 3.0));
  for (let fl = 0; fl <= floorsN; fl++) {
    const fy = fl === 0 ? 0.5 : 3.2 + (fl - 1) * 3.0 + 0.1;
    if (fl === 0 && garage) { K.box(2.6, 2.3, 0.05, K.std({ map: K.tex(garageTex()), roughness: 0.6 }), bayAt, 0, 0.02, { parent: N }); K.box(2.9, 0.18, 0.1, trimM, bayAt, 2.3, 0.05, { parent: N }); continue; }
    bay(K, N, bayAt, fy, { fw: 1.9, side: 0.72, proj: 0.5, h: 1.7, sill: fl === 0 ? 0.45 : 0.72, wall, trim: trimM, lit });
    if (fl > 0) K.box(W - 0.2, 0.2, 0.1, trimM, 0, fy - 0.28, 0.05, { parent: N });
  }
  // (its door at the far side from the bay, a stoop of three risers, its own lantern)
  const dx = bayAt > 0 ? -2.2 : 2.2;
  K.box(1.0, 2.1, 0.06, K.std({ color: '#3A2A22', roughness: 0.5 }), dx, 0.5, 0.01, { parent: N }); K.box(1.3, 0.25, 0.12, trimM, dx, 2.6, 0.06, { parent: N });
  for (let j = 0; j < 3; j++) K.box(1.2, 0.5 - j * 0.16, 0.3, K.std({ color: '#B8B2A6', roughness: 0.9 }), dx, 0, 0.15 + j * 0.28, { parent: N });
  K.box(0.12, 0.2, 0.12, K.std({ color: '#FFF0D0', emissive: '#FFD49A', emissiveIntensity: 0.15 + 1.25 * litK }), dx + 0.75, 2.0, 0.12, { parent: N, shadow: false });
  cornice(K, N, 0, H - 1.0, W - 0.1, { trim: trimM });
  return N;
}

// stood on the street: its front face at `at` ({ x, z }, ground y), facing `out` (a unit { x, z } toward the street).
// The porch lights become real lights (two point lights, no shadows: a phone's budget).
export function placeFrontage(F, { at, out, y = 0 }) {
  const G = F.group, h = Math.atan2(out.x, out.z);
  G.position.set(at.x, y, at.z); G.rotation.y = h; G.updateMatrixWorld(true);
  for (const L of F.lights) { if (!(L.k > 0)) continue; const p = new THREE.PointLight(L.color, L.k, L.dist, 2); p.position.set(...L.at); G.add(p); }
  const toWorld = (m) => { const v = new THREE.Vector3(...m).applyMatrix4(G.matrixWorld); return [v.x, v.y, v.z]; };
  const m = F.marks;
  return { heading: h, stairFoot: toWorld(m.stairFoot), door: toWorld(m.door), porch: toWorld(m.porch), threshold: m.threshold && toWorld(m.threshold), jamb: m.jamb && toWorld(m.jamb), doorstep: m.doorstep && toWorld(m.doorstep), openDoor: F.group.userData.openDoor || null, toWorld };
}
