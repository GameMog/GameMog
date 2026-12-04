// Mog City story runner: Hotel Week's own street places, dressed where Mission 03's favours and its line-up play (quality
// loop s2 round 1, places). The city had nothing at them: the line-up "behind the district station, in the lot by the
// bins" played on an open plaza; the cold-storage stake-out on Terry A. Francois Blvd was tarmac running into tan blocks;
// the envelope stop a bare paving strip with the walkers marching through it in single file. Built here, each in its
// own frame (x along the street, z from the kerb away from the road, y up, the ground at 0), placed by the runner
// (runner.js LOTS) on the city's street at the place:
//   buildStationLot({ night, seed }) -> { group, K, marks }   the station's back lot: a chain-link fence along the
//        pavement with its rolling gate open, the lot's asphalt and its painted bays, the station's back wall (its steel
//        back door under a wall light, its signs, barred windows, a downspout, the condensers), two dumpsters and the
//        wheelie bins by the door, a lamp post; the patrol cruiser (the cast crew's, hotel-cars.js) is the runner's.
//        marks: where Jake, Doug, Teo (at the cruiser's hood) and Boyd stand, the hood and the bag on it
//   buildColdStorage({ night, seed, across }) -> { group, K, marks }   the cold-storage building on the water side of
//        the boulevard: insulated white panel walls, the company's plain name, the raised dock (three roll-up doors, one
//        open on its strip curtain, bumpers, dock lights, pallets, a forklift), the yard's chain-link along the kerb with
//        a reefer trailer and pallet stacks in it, and on the end wall that faces the stake-out, the single steel side
//        door with no handle on the outside (only its plate and hinges) under its own light; concrete apron and kerb.
//        `across`: the far pavement's width, so the tan blocks across the boulevard stand on a pavement, not tarmac
//   buildHydeStop({ night, seed, walk }) -> { group, K, marks, people }   the envelope stop on Hyde St: a stoop (its
//        steps, the door under a canopy, rails), the building's bins, a hydrant, a news box, a bike rack, a tree; the
//        people standing about in twos and threes (people: their places, for the runner's idle crowd)
// No real business, agency or brand: the station is "the district station", the company invented, the words plain.
import * as THREE from 'three/webgpu';
import { Fn, uv, fract, fwidth, float, vec2, sin, dot, floor, clamp, max } from 'three/tsl';
import { kit, SURF } from './setkit.js';
import { newsBox, bin, streetTree } from './streetkit.js';
import { binBagGeometry } from './eatery-hw.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
// (plain materials shared by their parameters, so the bake folds a place's boxes into a few draws: block-hw.js's way)
function shareStd(K) { const std0 = K.std, memo = new Map(); K.std = (o = {}) => { if (o.map || o.emissiveMap || o.alphaMap || o.transparent) return std0(o); const k = JSON.stringify(o); if (!memo.has(k)) memo.set(k, std0(o)); return memo.get(k); }; }
function signTex(lines, { w = 1024, h = 256, bg = '#F2F0EA', fg = '#1A1A1A', font = '800 84px Arial', sub = '700 44px Arial', border = null } = {}) {
  const [c, x] = canvas(w, h); x.fillStyle = bg; x.fillRect(0, 0, w, h); if (border) { x.strokeStyle = border; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (lines.length === 1) { x.font = font; x.fillText(lines[0], w / 2, h / 2 + 4); } else { x.font = font; x.fillText(lines[0], w / 2, h * 0.36); x.font = sub; x.fillText(lines[1], w / 2, h * 0.74); }
  return c;
}
// chain-link (s2 round 2, places: it had been a 128 px wire texture alpha-tested at 0.5. Seen from the 08/09 lenses
// its mips averaged the 5 px wires below the cut, so the mesh broke into sparse dots over the bright pavement and
// vanished over the asphalt: the posts and top rail read as a football goal on the phone). Now the diamond wires are
// drawn by the shader, each wire's pixel coverage box-filtered (window.NYC.filteredPulse, the fire escapes' way), and
// that coverage is the mesh's opacity, blended: close up the diamonds are sharp wires, further off the mesh settles to
// the grey veil a chain-link fence is. Its shadow is the same coverage, dithered, so the soft shadow map draws it as a
// light diamond-grey shade. Every run of fence on a lot is one mesh (finishFences), out of the bake
const LINK = { side: 0.05, wire: 0.003 }; // (a 50 mm mesh of galvanised wire, drawn 3 mm: its glint widens it)
let LINK_MAT = null;
// (the fraction of a footprint w wide round x where fract() lies in [a, b]: the city's box-filtered pulse, tsl-materials.js)
const pulse = Fn(([x, a, b, w]) => {
  const p = float(x).toVar(), lo = float(a).toVar(), hi = float(b).toVar(), hw = max(float(w), 0.0001).mul(0.5).toVar();
  const integral = (t) => floor(t).mul(hi.sub(lo)).add(clamp(fract(t), lo, hi).sub(lo));
  return integral(p.add(hw)).sub(integral(p.sub(hw))).div(hw.mul(2.0));
});
function linkMaterial() {
  if (LINK_MAT) return LINK_MAT;
  // (r59, the lead on M13's dock2: under a graded world's stronger face key a fence near the lens blew out to white
  // diamonds over the people: the wire there weathered and dull)
  const dull = !!globalThis.window?.WAGMI?.cineGrade;
  const m = new THREE.MeshStandardNodeMaterial({ color: dull ? '#4E5256' : '#8E9498', roughness: dull ? 0.85 : 0.5, metalness: dull ? 0.25 : 0.55, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  {
    const sp = LINK.side * Math.SQRT2, hw = (LINK.wire * Math.SQRT2) / sp;
    const bar = (c) => pulse(fract(c.add(0.5)), float(0.5 - hw), float(0.5 + hw), fwidth(c));
    const cover = Fn(() => { const q = uv(), a = q.x.add(q.y).div(sp), b = q.x.sub(q.y).div(sp), ca = bar(a), cb = bar(b); return ca.add(cb).sub(ca.mul(cb)); })().toVar();
    m.opacityNode = cover;
    const hash = Fn(() => { const q = uv().mul(397.0); return fract(sin(dot(q, vec2(12.9898, 78.233))).mul(43758.5453)); })();
    m.maskShadowNode = cover.mul(2.2).greaterThan(hash);
  }
  m.userData.keep = true;
  return (LINK_MAT = m);
}
// a run of chain-link fence from a to b (local [x, z]), h tall: galvanised posts every 3 m, a top rail, the mesh
function fence(K, a, b, { h = 2.2, parent = K.group, gap = null } = {}) {
  const M = K.mat, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz) - PI / 2;
  const G = K.grp(a[0], 0, a[1], ry, parent), post = K.std({ color: '#9AA0A4', roughness: 0.45, metalness: 0.7 });
  const n = Math.max(1, Math.round(L / 3));
  for (let i = 0; i <= n; i++) K.cyl(0.04, 0.04, h + 0.05, post, (i * L) / n, 0, 0, { parent: G, seg: 8 });
  at(K.cyl(0.025, 0.025, L, post, L / 2, h, 0, { parent: G, rz: PI / 2, seg: 8 }), h);
  // (a bottom tension wire, and the panel's geometry in the lot's frame for the one mesh: uv in metres)
  at(K.cyl(0.006, 0.006, L, post, L / 2, 0.08, 0, { parent: G, rz: PI / 2, seg: 5, shadow: false }), 0.08);
  const g = new THREE.PlaneGeometry(L, h); g.translate(L / 2, h / 2 + 0.03, 0);
  const uvA = g.attributes.uv, pA = g.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, pA.getX(i), pA.getY(i));
  G.updateMatrix(); g.applyMatrix4(G.matrix); (K.fenceGeos ||= []).push(g);
  void gap; return G;
}
// every fence panel of a lot as one blended mesh, kept out of the bake (its material is drawn by the shader)
function finishFences(K) {
  if (!K.fenceGeos?.length) return null;
  const geo = mergeGeometries(K.fenceGeos); K.fenceGeos = null;
  // (hwsr places-3: the mesh's alpha-tested link cast a field of black dots over the apron (s6-05); no shadow from the
  // mesh, the posts and rails keep theirs)
  const m = new THREE.Mesh(geo, linkMaterial()); m.castShadow = false; m.receiveShadow = false; m.renderOrder = 1; m.userData.keep = true; m.name = 'chain-link';
  K.group.add(m); return m;
}
const at = (m, y) => { m.position.y = y; return m; };
// (integrator, s2 round 1: the phone's draws at the station lot. K.bake() folded only pieces that shared a material, so the
// station's lot stood at 56 draws on its own (93 with the cruiser and the parked cars; the played arrival peaked at 658-789
// on the phone, over 600). Baked by look with the still pictures on an atlas, as block-hw.js's block is: nothing here
// changes a material after it is built. The pieces the runner lays on the city's ground after the bake (userData.drape)
// are kept whole, so their drape still finds them)
function lotBake(K, G) { finishFences(K); G.traverse((o) => { if (o.userData && o.userData.drape != null) o.userData.keep = true; }); K.bake({ look: true, atlas: true }); }
// many of a thing as one draw: [[x, y, z, sx, sy, sz, ry, colour]]
function many(K, geo, mat, list, { parent = K.group, shadow = true } = {}) {
  if (!list.length) return null;
  const I = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, col = null], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (col) I.setColorAt(i, c.set(col)); });
  I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; I.castShadow = shadow; I.receiveShadow = true; parent.add(I); return I;
}
// a flat piece of ground (w along x, d along z, centred at x z), subdivided every 2 m so the runner can lay it on the
// city's own ground (runner.js drape: userData.drape, its lift over the ground)
function drapePlane(K, w, d, mat, x, z, lift = 0.03, parent = K.group) {
  const g = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(d / 2))); g.rotateX(-PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.set(x, lift, z); m.receiveShadow = true; m.userData.drape = lift; m.userData.keep = true; parent.add(m); return m;
}
// a commercial dumpster: its steel bin (sloped front), the two lids, the side pockets, castors; a wheelie bin
function dumpster(K, x, z, ry, col, parent = K.group) {
  const G = K.grp(x, 0, z, ry, parent), m = K.std({ color: col, roughness: 0.55, metalness: 0.35 }), dk = K.std({ color: '#1E1E1E', roughness: 0.7 });
  K.box(1.85, 1.15, 1.1, m, 0, 0.12, 0, { parent: G }); K.box(1.9, 0.06, 1.15, m, 0, 1.27, 0, { parent: G });
  for (const s of [-1, 1]) { const lid = K.box(0.93, 0.04, 1.2, dk, s * 0.47, 1.33, -0.04, { parent: G }); lid.rotation.x = -0.12; }
  for (const s of [-1, 1]) K.box(0.08, 0.35, 0.9, m, s * 0.98, 0.45, 0, { parent: G });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(0.06, 0.06, 0.12, dk, sx * 0.8, 0, sz * 0.45, { parent: G, seg: 10 });
  const st = K.std({ color: '#2A2A2A', roughness: 0.9, transparent: true, opacity: 0.35, depthWrite: false }); K.plane(1.6, 0.5, st, 0, 0.7, 0.552, { parent: G });
  return G;
}
function wheelie(K, x, z, ry, col, parent = K.group) {
  const G = K.grp(x, 0, z, ry, parent), m = K.std({ color: col, roughness: 0.6 });
  K.box(0.58, 0.95, 0.72, m, 0, 0.05, 0, { parent: G, r: 0.03 }); K.box(0.62, 0.05, 0.78, m, 0, 1.0, 0.02, { parent: G, r: 0.02 });
  for (const s of [-1, 1]) K.cyl(0.1, 0.1, 0.06, K.mat.black, s * 0.26, 0.0, -0.32, { parent: G, rz: PI / 2, seg: 12 });
  return G;
}
// a steel door in a wall's face (G's local: the wall at z 0, outside at +z): its frame, the leaf, hinges; `handle` false:
// only a flat plate where a handle would be (a door that opens from inside only)
function steelDoor(K, x, y, parent, { col = '#5E646A', handle = true, glass = true, w = 0.95, h = 2.1 } = {}) {
  const G = K.grp(x, y, 0, 0, parent), frame = K.std({ color: '#3A3E42', roughness: 0.5, metalness: 0.5 }), leaf = K.std({ color: col, roughness: 0.45, metalness: 0.4 });
  for (const s of [-1, 1]) K.box(0.08, h + 0.08, 0.12, frame, s * (w / 2 + 0.04), 0, 0.04, { parent: G }); K.box(w + 0.16, 0.08, 0.12, frame, 0, h, 0.04, { parent: G });
  K.box(w, h, 0.05, leaf, 0, 0, 0.05, { parent: G });
  for (const y0 of [0.25, 1.05, 1.85]) K.box(0.03, 0.12, 0.03, frame, -w / 2 + 0.02, y0, 0.09, { parent: G, shadow: false });
  K.box(w - 0.06, 0.22, 0.008, K.std({ color: '#B8BCC0', roughness: 0.3, metalness: 0.8 }), 0, 0.02, 0.08, { parent: G, shadow: false });
  if (glass) { K.box(0.22, 0.5, 0.01, K.std({ color: '#2A3036', roughness: 0.1, metalness: 0.3 }), 0.18, 1.35, 0.078, { parent: G, shadow: false }); }
  if (handle) { K.box(0.04, 0.2, 0.06, K.mat.steel, w / 2 - 0.12, 0.98, 0.1, { parent: G }); K.box(0.12, 0.03, 0.04, K.mat.steel, w / 2 - 0.16, 1.02, 0.13, { parent: G }); }
  else K.box(0.12, 0.3, 0.006, K.std({ color: '#8A9096', roughness: 0.35, metalness: 0.7 }), w / 2 - 0.12, 0.88, 0.08, { parent: G, shadow: false });
  return G;
}
// a wall light (a wall pack): its box and the lit lens, and a little pool on the wall below it
function wallPack(K, x, y, parent, { lit = true } = {}) {
  const G = K.grp(x, y, 0, 0, parent); K.box(0.3, 0.22, 0.18, K.std({ color: '#2E3236', roughness: 0.5, metalness: 0.4 }), 0, 0, 0.09, { parent: G });
  K.box(0.24, 0.02, 0.14, K.std({ color: '#FFF4DC', emissive: '#FFE6B0', emissiveIntensity: lit ? 2.2 : 0.4 }), 0, -0.005, 0.1, { parent: G, shadow: false }); return G;
}

/* ================================================================== the station's back lot -- */
export function buildStationLot({ night = false, seed = 4101, walk = 3.0 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-station-lot'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, D = 21, W = 28, r = rng(seed);
  // (the lot's asphalt from the fence to the wall, its bays in worn white paint, oil stains; the pavement in front)
  { const [c, x] = canvas(1024, 1024); x.fillStyle = '#4A4C4E'; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '20,20,20' : '120,120,118'},${0.08 + r() * 0.12})`; x.fillRect(r() * 1024, r() * 1024, 2, 2); }
    for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(0, 0, 1, 0, 0, 30 + r() * 30); g.addColorStop(0, 'rgba(10,10,12,0.45)'); g.addColorStop(1, 'rgba(10,10,12,0)'); x.save(); x.translate(r() * 1024, 300 + r() * 600); x.scale(1, 0.6); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 60, 0, 2 * PI); x.fill(); x.restore(); }
    x.strokeStyle = 'rgba(226,224,214,0.75)'; x.lineWidth = 7; for (let i = 0; i <= 9; i++) { const px = 40 + i * 104; x.beginPath(); x.moveTo(px, 1000); x.lineTo(px, 640); x.stroke(); }
    x.strokeStyle = 'rgba(226,224,214,0.6)'; x.beginPath(); x.moveTo(40, 1000); x.lineTo(976, 1000); x.stroke();
    const t = K.tex(c); drapePlane(K, W, D - walk, K.std({ map: t, roughness: 0.9 }), 0, walk + (D - walk) / 2, 0.04); }
  // (s2 round 2: '#A9A49A' clipped near white behind Jake at noon in 09; a weathered mid grey holds its joints and stains)
  drapePlane(K, W + 6, walk, K.surf(SURF.paving('#76726A', 6, seed + 1), [(W + 6) / 1.5, walk / 1.5], { roughness: 0.92 }), 0, walk / 2, 0.045);
  // (the fence along the pavement with the gate's mouth open for the cars, the gate rolled back behind it; the sides)
  fence(K, [-W / 2, walk + 0.1], [-2.6, walk + 0.1]); fence(K, [5.4, walk + 0.1], [W / 2, walk + 0.1]);
  fence(K, [5.6, walk + 0.4], [12.6, walk + 0.4], { h: 2.0 });
  for (const s of [-1, 1]) fence(K, [s * W / 2, walk + 0.1], [s * W / 2, D - 0.2]);
  K.box(0.05, 0.05, 0.05, M.steel, 5.6, 0, walk + 0.4);
  { const st = signTex(['AUTHORIZED VEHICLES ONLY', 'VIOLATORS WILL BE TOWED'], { w: 1024, h: 300, bg: '#F4F2EC', fg: '#A8161A', font: '900 72px Arial', sub: '700 52px Arial', border: '#A8161A' });
    K.box(0.9, 0.27, 0.01, K.std({ map: K.tex(st), roughness: 0.5 }), -5.4, 1.35, walk + 0.06, { shadow: false }); }
  // (the station's back: a two-storey wall the lot's width, painted concrete over a dark base, grime from the roof down,
  // the parapet's cap; the steel back door up two steps under a wall light; its signs; barred windows; a downspout; the
  // condensers on their pads; a camera at the corner)
  const B = K.grp(0, 0, D, PI);
  { const [c, x] = canvas(1024, 512); const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#7E776A'); g.addColorStop(1, '#948C7E'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(60,52,44,${0.04 + r() * 0.06})`; const px = r() * 1024; x.fillRect(px, 0, 3 + r() * 10, 40 + r() * 220); }
    x.strokeStyle = 'rgba(70,64,58,0.35)'; x.lineWidth = 2; for (let px = 0; px < 1024; px += 128) { x.beginPath(); x.moveTo(px, 0); x.lineTo(px, 512); x.stroke(); } x.beginPath(); x.moveTo(0, 256); x.lineTo(1024, 256); x.stroke();
    const t = K.tex(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1);
    K.box(W + 2, 9.2, 0.4, K.std({ map: t, roughness: 0.92 }), 0, 0, -0.2, { parent: B }); }
  K.box(W + 2, 0.9, 0.46, K.std({ color: '#5A5650', roughness: 0.9 }), 0, 0, -0.18, { parent: B }); K.box(W + 2.2, 0.3, 0.6, K.std({ color: '#8E887C', roughness: 0.8 }), 0, 9.2, -0.2, { parent: B });
  // (the building behind it, so the wall has a mass and a roof)
  K.box(W + 2, 9.0, 14, K.std({ color: '#857E70', roughness: 0.92 }), 0, 0, -7.4, { parent: B });
  // (a brick base course to the sills, its mortar lines)
  K.box(W + 2, 1.35, 0.44, K.surf(SURF.brick('#6A3A2C', seed + 5), [(W + 2) / 2.4, 1.35 / 0.6], { roughness: 0.9 }), 0, 0.9, -0.2, { parent: B });
  // the door (x 3 along the wall, as the lot sees it: the wall's frame is turned, so its x runs the other way)
  const dX = -3.2;
  { const st = K.std({ color: '#8C867A', roughness: 0.85 }); K.box(2.4, 0.18, 1.2, st, dX, 0, 0.6, { parent: B }); K.box(2.4, 0.18, 0.8, st, dX, 0.18, 0.4, { parent: B });
    for (const s of [-1, 1]) { K.cyl(0.025, 0.025, 1.0, M.steel, dX + s * 1.15, 0.36, 1.1, { parent: B, seg: 8 }); }
    at(K.cyl(0.022, 0.022, 1.0, M.steel, dX + 1.15, 1.32, 0.65, { parent: B, rx: PI / 2, seg: 8 }), 1.32); at(K.cyl(0.022, 0.022, 1.0, M.steel, dX - 1.15, 1.32, 0.65, { parent: B, rx: PI / 2, seg: 8 }), 1.32);
    steelDoor(K, dX, 0.36, B, { col: '#4E5A66' }); wallPack(K, dX, 2.95, B, { lit: true });
    const s1 = signTex(['DISTRICT STATION', 'REAR ENTRANCE · STAFF ONLY'], { w: 1024, h: 300, bg: '#1E2A3A', fg: '#F2F0EA', font: '800 86px Arial', sub: '600 50px Arial' });
    K.box(1.5, 0.44, 0.02, K.std({ map: K.tex(s1), roughness: 0.5 }), dX + 1.9, 1.75, 0.01, { parent: B, shadow: false });
    const s2 = signTex(['NO PARKING', 'KEEP CLEAR'], { w: 512, h: 300, bg: '#F2F0EA', fg: '#B0181C', font: '900 92px Arial', sub: '800 64px Arial', border: '#B0181C' });
    K.box(0.6, 0.36, 0.02, K.std({ map: K.tex(s2), roughness: 0.5 }), dX - 1.75, 1.6, 0.01, { parent: B, shadow: false }); }
  // (barred windows on the ground floor, plain ones above)
  const glassD = K.std({ color: '#2A323A', roughness: 0.15, metalness: 0.3 }), bar = K.std({ color: '#2A2C2E', roughness: 0.5, metalness: 0.6 });
  for (const wx of [-11.4, -8.2, 6.8, 10.0]) { K.box(1.3, 1.1, 0.06, glassD, wx, 1.6, 0.01, { parent: B, shadow: false }); K.box(1.45, 0.08, 0.16, K.std({ color: '#9A9488', roughness: 0.8 }), wx, 1.52, 0.06, { parent: B });
    for (let i = 0; i < 6; i++) K.box(0.025, 1.2, 0.025, bar, wx - 0.6 + i * 0.24, 1.56, 0.12, { parent: B, shadow: false }); K.box(1.36, 0.03, 0.03, bar, wx, 2.2, 0.12, { parent: B, shadow: false }); }
  for (let i = 0; i < 7; i++) { const wx = -12 + i * 4; K.box(1.4, 1.4, 0.06, glassD, wx, 5.3, 0.01, { parent: B, shadow: false }); K.box(1.55, 0.08, 0.14, K.std({ color: '#9A9488', roughness: 0.8 }), wx, 5.22, 0.06, { parent: B }); }
  K.box(0.14, 9.0, 0.14, K.std({ color: '#6A6E70', roughness: 0.5, metalness: 0.5 }), 1.6, 0, 0.12, { parent: B });
  for (const cx of [6.6, 8.4]) { K.box(1.2, 0.12, 1.0, K.std({ color: '#8A8478', roughness: 0.9 }), cx, 0, 0.75, { parent: B }); K.box(1.0, 0.95, 0.8, K.std({ color: '#B8BCBC', roughness: 0.5, metalness: 0.4 }), cx, 0.12, 0.75, { parent: B }); K.cyl(0.32, 0.32, 0.02, K.std({ color: '#2A2C2E', roughness: 0.6 }), cx, 1.07, 0.75, { parent: B, seg: 18 }); }
  // (s2 round 2: the corner camera had been a white cube on a 4 cm stick, a white square floating on the wall in 08. A dark
  // bullet camera now, on its wall plate and arm, under its sun hood, a small red light)
  { const cam = K.grp(-W / 2 + 0.6, 3.6, 0.0, 0.5, B), hous = K.std({ color: '#3A3E42', roughness: 0.4, metalness: 0.4 });
    K.box(0.14, 0.18, 0.03, hous, 0, -0.09, 0.015, { parent: cam }); K.box(0.05, 0.05, 0.22, hous, 0, -0.025, 0.12, { parent: cam });
    const body = K.cyl(0.05, 0.05, 0.24, hous, 0, -0.05, 0.3, { parent: cam, rx: PI / 2 - 0.25, seg: 14 }); body.position.y = -0.02;
    K.box(0.12, 0.01, 0.28, hous, 0, 0.035, 0.31, { parent: cam, shadow: false });
    K.cyl(0.006, 0.006, 0.01, K.std({ color: '#FF2A1A', emissive: '#FF2A1A', emissiveIntensity: 1.5 }), 0.03, -0.03, 0.42, { parent: cam, rx: PI / 2, seg: 6, shadow: false }); }
  // (s2 round 2: no station sign read in the 08 wide. The station's name in metal letters on a dark band across the wall
  // above the ground floor, lit from below, the way a district station's back is marked; invented, no crest)
  { const band = signTex(['DISTRICT STATION', 'POLICE  ·  REAR ENTRANCE  ·  LOT C'], { w: 2048, h: 360, bg: '#1C2533', fg: '#E8E6DE', font: '800 150px Arial', sub: '700 66px Arial' });
    K.box(8.0, 1.42, 0.06, K.std({ map: K.tex(band), roughness: 0.45 }), -9.0, 3.3, 0.03, { parent: B, shadow: false });
    for (const sx of [-3.0, -1.0, 1.0, 3.0]) K.box(0.22, 0.06, 0.14, K.std({ color: '#2E3236', roughness: 0.5, metalness: 0.4 }), -9.0 + sx, 3.17, 0.08, { parent: B, shadow: false }); }
  // (the dumpsters and the bins along the wall by the door; bags and a flattened box beside them)
  dumpster(K, 10.0 - 1.0, D - 0.75, PI, '#2E5A3A'); dumpster(K, 7.4 - 1.0, D - 0.75, PI, '#2A4A6A');
  wheelie(K, 4.6, D - 0.6, PI, '#1E1E1E'); wheelie(K, 5.3, D - 0.6, PI + 0.1, '#2A4A8A'); wheelie(K, 3.9, D - 0.6, PI - 0.08, '#2E6A3A');
  // (s2 round 2: the bags were three black spheres (a cluster of balloons at Doug's hip in 08); tied refuse sacks now, slumped
  // against the dumpster and each other, one on top, their knots and tie ears up)
  { const bagM = K.std({ color: '#17181A', roughness: 0.3, metalness: 0.05 });
    for (const [bx, bz, ry, sc, seed, tilt, by] of [[11.55, D - 0.95, 0.4, 0.66, 3, 0.12, 0], [12.15, D - 0.62, 2.1, 0.58, 5, -0.18, 0], [11.95, D - 1.45, 4.0, 0.52, 7, 0.25, 0], [11.85, D - 0.9, 1.2, 0.46, 9, 0.5, 0.34]]) {
      const geo = mergeGeometries(binBagGeometry(seed, sc)); const o = new THREE.Mesh(geo, bagM); o.position.set(bx, by, bz); o.rotation.set(tilt, ry, tilt * 0.4); o.castShadow = true; o.receiveShadow = true; K.group.add(o); } }
  K.box(0.9, 0.02, 0.7, K.std({ color: '#A88A5E', roughness: 0.9 }), 12.4, 0.02, D - 1.8, { ry: 0.3 });
  // (the lot's west half: the station's own cars parked nose to the wall (the runner's), a pair of sawhorse barricades and
  // a stack of cones by the fence)
  { const saw = K.std({ color: '#E8E4DA', roughness: 0.6 }), stripe = K.std({ color: '#C8501E', roughness: 0.6 });
    for (const [bx, bz, ry] of [[-11.5, walk + 2.2, 0.2], [-11.0, walk + 4.0, -0.1]]) { const S = K.grp(bx, 0, bz, ry); K.box(1.6, 0.18, 0.04, saw, 0, 0.85, 0, { parent: S }); K.box(1.6, 0.06, 0.045, stripe, 0, 0.91, 0, { parent: S, shadow: false });
      for (const sx of [-0.65, 0.65]) for (const sz of [-1, 1]) { const l = K.box(0.04, 0.95, 0.04, saw, sx, 0, sz * 0.12, { parent: S }); l.rotation.x = sz * 0.25; } }
    const cones = []; for (let i = 0; i < 4; i++) cones.push([-12.8 + (i % 2) * 0.1, i * 0.12, walk + 6.0 + (i > 1 ? 0.5 : 0), 0.17, 0.72, 0.17]); many(K, new THREE.ConeGeometry(1, 1, 14), K.std({ color: '#E8601E', roughness: 0.6 }), cones.map((q) => [q[0], q[1] + 0.36, q[2], q[3], q[4], q[5]])); }
  // (the lot's light on its pole at the fence)
  { const P = K.grp(-W / 2 + 1.2, 0, walk + 1.2); K.cyl(0.09, 0.12, 7.5, K.std({ color: '#7A7E80', roughness: 0.6, metalness: 0.5 }), 0, 0, 0, { parent: P, seg: 10 }); K.box(0.9, 0.18, 0.4, K.std({ color: '#2E3236', roughness: 0.5 }), 0.4, 7.5, 0, { parent: P }); K.box(0.8, 0.02, 0.32, K.std({ color: '#FFF4DC', emissive: '#FFE6B0', emissiveIntensity: night ? 2.2 : 0.3 }), 0.4, 7.49, 0, { parent: P, shadow: false }); }
  // (the cruiser: the runner parks the cast crew's patrol car at `cruiser` (nose along +x); the bag on its hood)
  const car = { x: 2.6, z: D - 7.2, ry: PI / 2 };
  // the bag: a black duffel cut open along its top, its things out on the hood (a hoodie, a phone, a wallet, papers)
  const bagG = K.grp(car.x + 1.45, 0, car.z - 0.15, 0.25); bagG.name = 'hw-lot-bag';
  { const duf = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 6, 14), K.std({ color: '#16181C', roughness: 0.6 })); duf.rotation.z = PI / 2; duf.scale.set(1, 1, 0.8); duf.position.y = 0.12; duf.castShadow = true; bagG.add(duf);
    K.box(0.5, 0.012, 0.05, K.std({ color: '#5A1E1E', roughness: 0.8 }), 0, 0.245, 0, { parent: bagG, shadow: false });
    K.box(0.34, 0.06, 0.26, K.std({ color: '#B23A2A', roughness: 0.95 }), -0.12, 0.0, 0.3, { parent: bagG, r: 0.03 });
    K.box(0.075, 0.009, 0.15, K.std({ color: '#0C0C0E', roughness: 0.2 }), 0.18, 0.0, 0.28, { parent: bagG, shadow: false });
    K.box(0.11, 0.02, 0.09, K.std({ color: '#4A3020', roughness: 0.6 }), 0.32, 0.0, 0.2, { parent: bagG, shadow: false });
    K.box(0.21, 0.003, 0.28, M.paper, 0.05, 0.0, -0.3, { parent: bagG, shadow: false }); }
  const marks = {
    jake: [0.0, 0, 7.0], doug: [1.6, 0, 8.3], teo: [car.x + 1.55, 0, car.z - 1.62], boyd: [car.x + 2.6, 0, car.z - 1.95],
    hood: [car.x + 1.45, 1.05, car.z], bag: [car.x + 1.45, 1.05, car.z - 0.15], door: [-dX, 1.2, D - 0.6], gate: [1.4, 1.2, walk], cruiser: [car.x, 0, car.z],
  };
  bagG.traverse((o) => { o.userData.keep = true; });
  lotBake(K, G);
  return { group: G, K, marks, car, bag: bagG, D, W, parked: [{ x: -5.5, z: D - 3.2, ry: 0 }, { x: -8.6, z: D - 3.4, ry: 0.05 }, { x: -7.2, z: walk + 2.4, ry: PI / 2 }] };
}

/* ========================================================== the cold-storage building -- */
// (local: x along the boulevard, z from the water-side kerb toward the water (so the frame is a turn, never a mirror, the
// way the stake-out faces is -x); the stake-out's car stands at x 0 in the far lane, the building ahead on its left: its
// end wall at x -24 faces the car with the side door in it, the dock along its face to the boulevard)
export function buildColdStorage({ night = false, seed = 4201, across = 0, road = 10, backGate = false, m13 = false } = {}) {
  const G = new THREE.Group(); G.name = 'hw-cold-storage'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), X0 = -24, X1 = -66, Z0 = 4.5, Z1 = 30, H = 10, LEN = X0 - X1;
  // (the insulated panel skin: white ribbed metal, a blue band, rust and grime at the foot)
  // (C3.4, the owner's flat beige by day (M03's stake-out, D2 10:05): the skin a cooler grey-white with deeper rib shadows,
  // and over the end wall a deep steel canopy whose hard shadow falls across it in the morning sun (below): light and shade
  // on the wall the car faces, not one flat sunlit plane)
  const [c, x] = canvas(512, 512); x.fillStyle = '#D6DADB'; x.fillRect(0, 0, 512, 512);
  for (let px = 0; px < 512; px += 32) { x.fillStyle = 'rgba(70,78,84,0.75)'; x.fillRect(px, 0, 5, 512); x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(px + 6, 0, 2, 512); }
  const gg = x.createLinearGradient(0, 380, 0, 512); gg.addColorStop(0, 'rgba(110,96,76,0)'); gg.addColorStop(1, 'rgba(110,96,76,0.35)'); x.fillStyle = gg; x.fillRect(0, 380, 512, 132);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(120,100,80,${0.05 + r() * 0.08})`; x.fillRect(r() * 512, 300 + r() * 200, 2 + r() * 4, 10 + r() * 60); }
  const skin = K.tex(c); skin.wrapS = skin.wrapT = THREE.RepeatWrapping; skin.repeat.set(10, 1);
  const panel = K.std({ map: skin, roughness: 0.55, metalness: 0.25 });
  K.box(LEN, H, Z1 - Z0, panel, (X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const blue = K.std({ color: '#1E4A7A', roughness: 0.5, metalness: 0.2 });
  K.box(LEN + 0.06, 0.6, Z1 - Z0 + 0.06, blue, (X0 + X1) / 2, H - 1.4, (Z0 + Z1) / 2, { shadow: false });
  K.box(LEN + 0.3, 0.3, Z1 - Z0 + 0.3, K.std({ color: '#9EA4A8', roughness: 0.5, metalness: 0.5 }), (X0 + X1) / 2, H, (Z0 + Z1) / 2);
  // (the refrigeration plant on the roof: condenser boxes, their fans)
  for (let i = 0; i < 4; i++) { const cx = X0 - 8 - i * 8; K.box(3.2, 1.4, 2.2, K.std({ color: '#C8CCCE', roughness: 0.5, metalness: 0.4 }), cx, H + 0.3, Z1 - 6); for (const s of [-1, 1]) K.cyl(0.6, 0.6, 0.05, K.std({ color: '#2A2C2E', roughness: 0.6 }), cx + s * 0.8, H + 1.7, Z1 - 6, { seg: 18 }); }
  // the name on the end wall facing the stake-out, and over the dock (invented; plain lettering)
  { const st = signTex(['BAYSIDE COLD STORAGE', 'RECEIVING · DOCKS 1 – 3'], { w: 1536, h: 300, bg: '#1E4A7A', fg: '#F4F4F0', font: '900 108px Arial', sub: '700 56px Arial' });
    const sm = K.std({ map: K.tex(st), roughness: 0.5 });
    const E = K.grp(X0, 0, (Z0 + Z1) / 2, PI / 2); K.box(9, 1.75, 0.04, sm, 0, H - 3.8, 0.02, { parent: E, shadow: false });
    const F = K.grp((X0 + X1) / 2, 0, Z0, PI); K.box(9, 1.75, 0.04, sm, 6, H - 3.8, 0.02, { parent: F, shadow: false }); }
  // the side door: in the end wall (x X0, facing the car), near the boulevard corner, up one step: steel, no handle on
  // the outside (only a plate), three hinges, a wall pack over it, its stencilled words
  const doorZ = Z0 + 1.7;
  { const E = K.grp(X0, 0, doorZ, PI / 2); K.box(1.6, 0.18, 1.1, K.std({ color: '#9A958A', roughness: 0.85 }), 0, 0, 0.55, { parent: E });
    // (painted a safety red on the white skin, so it reads from the car across the boulevard; a yellow keep-clear box
    // painted on the concrete in front of it)
    // (hwsr places-3, m13: the leaf on its own hinge, out of the bake, so the story can swing it: B.openDoor(rad))
    if (!m13) steelDoor(K, 0, 0.18, E, { col: '#8A2A22', handle: false, glass: false });
    else { const fr = K.std({ color: '#3A3E42', roughness: 0.5, metalness: 0.5 }), lf = K.std({ color: '#8A2A22', roughness: 0.45, metalness: 0.4 }); for (const s2 of [-1, 1]) K.box(0.08, 2.18, 0.12, fr, s2 * 0.515, 0.18, 0.04, { parent: E }); K.box(1.11, 0.08, 0.12, fr, 0, 2.28, 0.04, { parent: E });
      K.box(0.95, 2.1, 0.02, K.std({ color: '#141618', roughness: 0.9 }), 0, 0.18, -0.08, { parent: E, shadow: false });
      const hinge = K.grp(-0.475, 0.18, 0.05, 0, E); hinge.userData.keep = true; const leaf = K.box(0.95, 2.1, 0.05, lf, 0.475, 0, 0, { parent: hinge }); leaf.userData.keep = true;
      const pl = K.box(0.12, 0.3, 0.006, K.std({ color: '#8A9096', roughness: 0.35, metalness: 0.7 }), 0.83, 0.7, 0.03, { parent: hinge, shadow: false }); pl.userData.keep = true; for (const y0 of [0.07, 0.87, 1.67]) { const hg = K.box(0.03, 0.12, 0.03, fr, 0.0, y0, 0.04, { parent: hinge, shadow: false }); hg.userData.keep = true; }
      G.userData.doorHinge = hinge; }
    wallPack(K, 0, 2.75, E);
    // (the canopy over the end wall: 2.6 m deep at 3.7 m, across the wall over the door; its shadow down the wall)
    { const stl = K.std({ color: '#3C4146', roughness: 0.55, metalness: 0.5 }), W2 = Z1 - Z0 + 0.6, zc = (Z0 + Z1) / 2 - doorZ;
      K.box(W2, 0.16, 2.6, stl, 0, 3.7, 1.3, { parent: E }); K.box(W2, 0.32, 0.08, stl, 0, 3.62, 2.6, { parent: E });
    }
    K.box(1.8, 0.012, 1.8, K.std({ color: '#D8B81E', roughness: 0.7 }), 0, 0.02, 1.6, { parent: E, shadow: false }); K.box(1.5, 0.014, 1.5, K.std({ color: '#9C9890', roughness: 0.9 }), 0, 0.021, 1.6, { parent: E, shadow: false });
    const st = signTex(['EXIT ONLY', 'NO ENTRY · NO HANDLE OUTSIDE'], { w: 1024, h: 300, bg: '#F4F2EC', fg: '#B0181C', font: '900 104px Arial', sub: '700 46px Arial', border: '#B0181C' });
    K.box(1.1, 0.32, 0.01, K.std({ map: K.tex(st), roughness: 0.5 }), 0, 2.35, 0.11, { parent: E, shadow: false });
    // (a yellow bollard either side of it)
    for (const s of [-1, 1]) K.cyl(0.1, 0.1, 1.0, K.std({ color: '#E8B81E', roughness: 0.5 }), s * 1.0, 0, 0.9, { parent: E, seg: 12 }); }
  // the dock along the boulevard face: a raised concrete platform 1.25 m up, its rubber bumpers, steel edge; three
  // roll-up doors (the middle one open over its strip curtain, a lit cold room behind), dock lights on swing arms;
  // stairs at its north end with a rail; pallets and a pallet jack on it; a forklift
  const DZ = Z0 - 3.2, DH = 1.25, dockX0 = X0 - 5, dockX1 = X1 + 4, DL = dockX0 - dockX1;
  { const conc = K.std({ color: '#A8A49A', roughness: 0.9 }); K.box(DL, DH, Z0 - DZ, conc, (dockX0 + dockX1) / 2, 0, (Z0 + DZ) / 2);
    K.box(DL, 0.06, 0.08, K.std({ color: '#2E3032', roughness: 0.5, metalness: 0.6 }), (dockX0 + dockX1) / 2, DH - 0.06, DZ - 0.04, { shadow: false });
    K.box(DL, 0.08, 0.06, K.std({ color: '#E8B81E', roughness: 0.6 }), (dockX0 + dockX1) / 2, DH - 0.14, DZ - 0.06, { shadow: false });
    // (the stairs at its north end, a rail)
    K.box(1.2, DH, 1.8, conc, dockX0 + 0.6, 0, DZ + 1.6);
    for (let i = 0; i < 6; i++) K.box(0.28, (i + 1) * (DH / 6), 1.2, conc, dockX0 + 1.2 + (5 - i) * 0.28 + 0.14, 0, DZ + 1.6);
    const rail = K.std({ color: '#E8B81E', roughness: 0.5, metalness: 0.3 }); K.cyl(0.03, 0.03, 1.0, rail, dockX0 + 2.9, DH * 0.1, DZ + 1.0, { seg: 8 }); K.cyl(0.03, 0.03, 1.0, rail, dockX0 + 1.2, DH, DZ + 1.0, { seg: 8 });
    const doors = [dockX0 - 6, (dockX0 + dockX1) / 2, dockX1 + 6], open = 1;
    const F = K.grp(0, 0, Z0, PI);
    doors.forEach((dx, i) => {
      const lx = -dx; // (the face's frame is turned: its x runs the other way)
      // (the door's frame, its bumpers below, the dock leveller's plate, the light on its arm)
      for (const s of [-1, 1]) K.box(0.2, 3.4, 0.12, K.std({ color: '#3A3E42', roughness: 0.5, metalness: 0.5 }), lx + s * 1.6, DH, 0.06, { parent: F });
      for (const s of [-1, 1]) K.box(0.25, 0.45, 0.14, K.std({ color: '#141414', roughness: 0.9 }), lx + s * 1.1, DH - 0.6, Z0 - DZ + 0.07, { parent: F });
      K.box(2.0, 0.03, 0.4, K.std({ color: '#5A5E62', roughness: 0.4, metalness: 0.7 }), lx, DH - 0.02, 0.2 + (Z0 - DZ) - 0.4, { parent: F, shadow: false });
      if (i === open) {
        // (open: the curtain's strips hanging in the doorway, the cold room lit white behind it, frost and pallets of boxes)
        K.box(3.0, 3.2, 0.02, K.std({ color: '#DCE8F0', emissive: '#E8F4FF', emissiveIntensity: 0.8, roughness: 0.6 }), lx, DH, -3.0, { parent: F, shadow: false });
        for (let k = 0; k < 14; k++) { const sm = K.std({ color: '#D8E4E8', roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false }); const p = K.plane(0.2, 3.0, sm, lx - 1.4 + k * 0.215, DH + 1.6, 0.05, { parent: F }); p.rotation.y = (k % 3 - 1) * 0.05; }
        for (const s of [-1, 1]) K.box(0.95, 3.2, 0.04, K.std({ color: '#2A2E32', roughness: 0.8 }), lx + s * 1.55, DH, -1.4, { parent: F, shadow: false });
        many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.85 }), [[lx - 0.6, DH + 0.6, -2.0, 1.0, 1.2, 1.0, 0, '#C8A878'], [lx + 0.7, DH + 0.5, -2.3, 1.0, 1.0, 1.0, 0, '#B89868']], { parent: F });
        K.box(3.1, 0.6, 0.4, K.std({ color: '#B8BCC0', roughness: 0.4, metalness: 0.6 }), lx, DH + 3.25, 0.2, { parent: F });
      } else {
        const [c2, x2] = canvas(256, 256); x2.fillStyle = '#C8CCD0'; x2.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { x2.fillStyle = 'rgba(90,96,100,0.6)'; x2.fillRect(0, y, 256, 3); x2.fillStyle = 'rgba(255,255,255,0.5)'; x2.fillRect(0, y + 4, 256, 2); }
        const t2 = K.tex(c2); t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(1, 2);
        K.box(3.0, 3.2, 0.06, K.std({ map: t2, roughness: 0.45, metalness: 0.5 }), lx, DH, 0.03, { parent: F });
        K.box(3.1, 0.6, 0.4, K.std({ color: '#B8BCC0', roughness: 0.4, metalness: 0.6 }), lx, DH + 3.25, 0.2, { parent: F });
        K.box(0.3, 0.06, 0.06, M.black, lx, DH + 0.15, 0.08, { parent: F, shadow: false });
      }
      // (its number over it)
      const nt = signTex([String(i + 1)], { w: 256, h: 256, bg: '#1E4A7A', fg: '#FFFFFF', font: '900 180px Arial' });
      K.box(0.5, 0.5, 0.02, K.std({ map: K.tex(nt), roughness: 0.5 }), lx, DH + 3.9, 0.02, { parent: F, shadow: false });
      // (the dock light on its arm, swung out)
      const Lg = K.grp(lx + 1.9, DH + 2.6, 0.1, 0, F); K.box(0.06, 0.06, 0.9, K.std({ color: '#3A3E42', roughness: 0.5 }), 0, 0, 0.45, { parent: Lg }); K.cyl(0.14, 0.1, 0.22, K.std({ color: '#2A2C2E', roughness: 0.5 }), 0, -0.1, 0.92, { parent: Lg, seg: 12 });
    });
    // (pallets on the dock and on the apron, stacks of boxes shrink-wrapped; a pallet jack)
    const pal = [], box = [], wood = '#B89060';
    for (const [px, pz, n, onDock] of [[dockX0 - 2.0, DZ + 1.0, 4, 1], [dockX0 - 10.5, DZ + 1.0, 2, 1], [dockX1 + 2.0, DZ + 1.1, 3, 1], [X0 + 4, 2.6, 6, 0], [X0 + 4, 4.2, 3, 0]]) {
      const y0 = onDock ? DH : 0; for (let k = 0; k < n; k++) pal.push([px, y0 + k * 0.15 + 0.07, pz, 1.2, 0.14, 1.0, (r() - 0.5) * 0.1, wood]);
      if (onDock) box.push([px, y0 + 0.15 + 0.55, pz, 1.1, 1.1, 0.95, 0, r() < 0.5 ? '#C8A878' : '#D8D8D0']); }
    many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), pal); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.7 }), box);
    // (the forklift on the dock by the open door: its body, the mast, the forks, the overhead guard, wheels)
    { const fx = (dockX0 + dockX1) / 2 + 3.8, F2 = K.grp(fx, DH, DZ + 1.4, PI / 2), y = K.std({ color: '#E8A81E', roughness: 0.5, metalness: 0.2 }), dk = K.std({ color: '#2A2C2E', roughness: 0.6 });
      K.box(1.1, 1.0, 2.0, y, 0, 0.25, 0, { parent: F2, r: 0.08 }); K.box(1.0, 0.5, 0.6, dk, 0, 0.25, -0.8, { parent: F2 }); K.box(0.6, 0.12, 0.6, K.std({ color: '#1A1A1A', roughness: 0.7 }), 0, 1.25, 0.1, { parent: F2 });
      for (const s of [-1, 1]) { K.box(0.06, 2.0, 0.06, dk, s * 0.45, 1.25, 0.6, { parent: F2 }); K.box(0.06, 2.0, 0.06, dk, s * 0.45, 1.25, -0.4, { parent: F2 }); K.box(0.1, 2.3, 0.1, dk, s * 0.35, 0.2, 1.05, { parent: F2 }); K.box(0.1, 0.05, 1.1, M.steel, s * 0.25, 0.08, 1.65, { parent: F2 }); }
      K.box(1.0, 0.06, 1.1, dk, 0, 3.25, 0.1, { parent: F2 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(0.22, 0.22, 0.2, K.mat.black, sx * 0.55, 0.22, sz * 0.65, { parent: F2, rz: PI / 2, seg: 14 }); }
  }
  // the yard north of the building, inside chain-link along the kerb: its gate shut, a reefer trailer, pallet stacks
  if (m13) { fence(K, [18, 0.7], [14, 0.7]); fence(K, [6, 0.7], [X0 + 1, 0.7]); } else fence(K, [18, 0.7], [X0 + 1, 0.7]);
  fence(K, [18, 0.7], [18, 24]);
  // (hwsr places-3: M13's way from the side door to the water's edge: the back run open 8 m by the end wall, backGate)
  if (backGate) { fence(K, [18, 24], [-14, 24]); fence(K, [-22, 24], [X0, 24]); } else fence(K, [18, 24], [X0, 24]);
  // (hwsr places-3, m13: the raid. The kerb's run opened 8 m at x 6..14 (the gate the truck would leave by), its rolling leaf
  // slid open inside the fence; a refrigerated truck backed square to dock door 2 (the open one) with its back doors swung
  // open and the reefer unit's fan grille lit; marks gate0..gate3, four car slots nose to tail across the gate's mouth)
  const gateMarks = {};
  if (m13) {
    { const gpost = K.std({ color: '#9AA0A4', roughness: 0.45, metalness: 0.7 }); for (const gx of [6, 14]) K.cyl(0.07, 0.07, 2.4, gpost, gx, 0, 0.7, { seg: 10 });
      const Lf = K.grp(-2, 0, 1.15); K.box(8, 0.06, 0.06, gpost, 4, 2.15, 0, { parent: Lf }); K.box(8, 0.06, 0.06, gpost, 4, 0.12, 0, { parent: Lf }); for (let i = 0; i <= 4; i++) K.box(0.05, 2.1, 0.05, gpost, i * 2, 0.08, 0, { parent: Lf });
      for (const wx of [0.4, 7.6]) K.cyl(0.1, 0.1, 0.05, K.mat.black, wx, 0.0, 0, { parent: Lf, rx: PI / 2, seg: 10 });
      fence(K, [-2, 1.15], [6, 1.15]); }
    for (let i = 0; i < 4; i++) gateMarks['gate' + i] = [4 + i * 5.2, 0, -1.6];
    const dx2 = (X0 - 5 + X1 + 4) / 2, Tk = K.grp(dx2, 0, 1.3 - 0.15, PI), wht = K.std({ color: '#EEEEEA', roughness: 0.45, metalness: 0.15 }), dk = K.std({ color: '#26282A', roughness: 0.6 }), cabM = K.std({ color: '#E8E8E4', roughness: 0.35, metalness: 0.3 });
    // (the truck's frame: its back at local z 0 against the dock, the cab 9 m out toward the road)
    K.box(2.5, 2.7, 7.2, wht, 0, 1.05, 3.65, { parent: Tk }); K.box(2.4, 0.22, 9.4, dk, 0, 0.75, 4.8, { parent: Tk });
    K.box(2.45, 2.25, 2.2, cabM, 0, 0.75, 8.6, { parent: Tk, r: 0.12 }); K.box(2.2, 0.9, 0.04, K.std({ color: '#1A2228', roughness: 0.05, metalness: 0.4 }), 0, 1.95, 9.71, { parent: Tk, shadow: false });
    K.box(2.3, 0.45, 0.2, K.std({ color: '#3A3E42', roughness: 0.4, metalness: 0.6 }), 0, 0.55, 9.75, { parent: Tk });
    for (const s2 of [-1, 1]) K.box(0.25, 0.14, 0.04, K.std({ color: '#FFF4DC', emissive: '#FFF0D0', emissiveIntensity: 1.8 }), s2 * 0.95, 0.85, 9.72, { parent: Tk, shadow: false });
    for (const s2 of [-1, 1]) for (const zz of [1.2, 2.5, 8.3]) K.cyl(0.5, 0.5, 0.35, K.mat.black, s2 * 1.05, 0.5, zz, { parent: Tk, rz: PI / 2, seg: 16 });
    // (its back doors swung open flat against the box's sides; the box's inside lit cold, pallets in it)
    for (const s2 of [-1, 1]) K.box(0.05, 2.5, 1.22, wht, s2 * 1.3, 1.12, 0.62, { parent: Tk });
    K.box(2.3, 2.5, 0.02, K.std({ color: '#C8D8E4', emissive: '#D8ECFF', emissiveIntensity: 0.7, roughness: 0.6 }), 0, 1.12, 6.9, { parent: Tk, shadow: false });
    K.box(2.3, 0.02, 7.0, K.std({ color: '#8A9298', roughness: 0.5, metalness: 0.4 }), 0, 1.12, 3.5, { parent: Tk, shadow: false });
    many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.6 }), [[-0.55, 1.75, 4.6, 1.0, 1.2, 1.1, 0, '#D8DCD8'], [0.55, 1.75, 5.8, 1.0, 1.2, 1.1, 0, '#C8B898']], { parent: Tk });
    // (the reefer unit on the box's front over the cab, its fan grille lit as it runs; the operator's plain name on the side)
    K.box(2.0, 1.1, 0.5, K.std({ color: '#C8CCCE', roughness: 0.4, metalness: 0.5 }), 0, 2.4, 7.45, { parent: Tk });
    { const [gc, gx] = canvas(128, 128); gx.fillStyle = '#101214'; gx.fillRect(0, 0, 128, 128); gx.strokeStyle = '#9AD0FF'; gx.lineWidth = 3; for (let rr = 10; rr < 60; rr += 10) { gx.beginPath(); gx.arc(64, 64, rr, 0, 7); gx.stroke(); } for (let i = 0; i < 8; i++) { gx.beginPath(); gx.moveTo(64, 64); gx.lineTo(64 + Math.cos(i * 0.785) * 58, 64 + Math.sin(i * 0.785) * 58); gx.stroke(); }
      const gt = K.tex(gc); for (const s2 of [-1, 1]) K.box(0.7, 0.7, 0.02, K.std({ map: gt, emissive: '#FFFFFF', emissiveMap: gt, emissiveIntensity: 0.9, roughness: 0.5 }), s2 * 0.48, 2.6, 7.71, { parent: Tk, shadow: false }); }
    { const nt = signTex(['NORTHBAY REEFER', 'TEMPERATURE CONTROLLED · FLEET 27'], { w: 1536, h: 300, bg: '#EEEEEA', fg: '#1E4A7A', font: '900 120px Arial', sub: '700 56px Arial' }); const nm = K.std({ map: K.tex(nt), roughness: 0.5 });
      for (const s2 of [-1, 1]) K.box(0.02, 1.0, 5.0, nm, s2 * 1.262, 1.9, 3.8, { parent: Tk, shadow: false, ry: s2 > 0 ? 0 : PI }); }
  }
  { const T = K.grp(X0 + 14, 0, 12, PI / 2), wht = K.std({ color: '#ECECE8', roughness: 0.5, metalness: 0.2 }), dk = K.std({ color: '#2A2C2E', roughness: 0.6 });
    K.box(2.6, 2.9, 13.5, wht, 0, 1.2, 0, { parent: T }); K.box(2.2, 1.0, 0.9, K.std({ color: '#C8CCCE', roughness: 0.5, metalness: 0.4 }), 0, 3.0, 6.3, { parent: T });
    for (const s of [-1, 1]) for (const zz of [-5.2, -4.0]) K.cyl(0.5, 0.5, 0.3, K.mat.black, s * 1.05, 0.5, zz, { parent: T, rz: PI / 2, seg: 16 });
    for (const s of [-1, 1]) K.box(0.12, 1.1, 0.12, dk, s * 0.9, 0, 4.5, { parent: T });
    K.box(2.4, 0.25, 13.0, K.std({ color: '#3A3E42', roughness: 0.6 }), 0, 0.95, 0, { parent: T }); }
  // the ground: the apron's concrete and the yard's from the kerb to the water side, its joints, a stain or two; the
  // kerb's edge along the boulevard; the far pavement under the blocks across it
  { const [c3, x3] = canvas(1024, 1024); x3.fillStyle = '#9C9890'; x3.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 9000; i++) { x3.fillStyle = `rgba(${r() < 0.5 ? '60,58,54' : '200,196,188'},${0.05 + r() * 0.08})`; x3.fillRect(r() * 1024, r() * 1024, 2, 2); }
    x3.strokeStyle = 'rgba(60,58,54,0.45)'; x3.lineWidth = 3; for (let p = 0; p <= 1024; p += 128) { x3.beginPath(); x3.moveTo(p, 0); x3.lineTo(p, 1024); x3.stroke(); x3.beginPath(); x3.moveTo(0, p); x3.lineTo(1024, p); x3.stroke(); }
    for (let i = 0; i < 8; i++) { const gr = x3.createRadialGradient(0, 0, 1, 0, 0, 50); gr.addColorStop(0, 'rgba(40,36,30,0.35)'); gr.addColorStop(1, 'rgba(40,36,30,0)'); x3.save(); x3.translate(r() * 1024, r() * 1024); x3.fillStyle = gr; x3.beginPath(); x3.arc(0, 0, 50, 0, 2 * PI); x3.fill(); x3.restore(); }
    const t3 = K.tex(c3); t3.wrapS = t3.wrapT = THREE.RepeatWrapping; t3.repeat.set(9, 3);
    const GL = 24 - X1, GC = (24 + X1) / 2;
    drapePlane(K, GL, 34, K.std({ map: t3, roughness: 0.9 }), GC, 17, 0.04);
    K.box(GL, 0.16, 0.3, K.std({ color: '#B8B4AA', roughness: 0.85 }), GC, 0, 0.15);
    if (across > 0.5) { drapePlane(K, GL, across, K.surf(SURF.paving('#8E8A82', 6, seed + 3), [GL / 1.5, across / 1.5], { roughness: 0.85 }), GC, -road - across / 2, 0.18);
      K.box(GL, 0.16, 0.3, K.std({ color: '#B8B4AA', roughness: 0.85 }), GC, 0, -road - 0.15); } }
  lotBake(K, G);
  const marks = { door: [X0, 1.2, doorZ], dock: [(dockX0 + dockX1) / 2, DH + 1.2, DZ], kerb: [0, 0, 0], ...(m13 ? { doorIn: [X0 - 0.8, 0, doorZ], apron: [X0 + 4, 0, doorZ], ...gateMarks } : {}) };
  const hinge = G.userData.doorHinge;
  return { group: G, K, marks, openDoor: (rad) => { if (hinge) hinge.rotation.y = -rad; } };
}

/* ========================================================== the envelope stop on Hyde St -- */
// (local: x along Hyde St, the pavement from the kerb (z 0) to the building's face (z walk), the road at -z)
export function buildHydeStop({ night = false, seed = 4301, walk = 4.2 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-hyde-stop'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed);
  // the stoop: the building's door up five steps, a landing with rails, the door under a canopy, the street number
  { const S = K.grp(-3.2, 0, walk, PI), st = K.std({ color: '#B8B0A2', roughness: 0.85 }), rail = K.std({ color: '#1E1E20', roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 5; i++) K.box(2.0, 0.17 * (i + 1), 0.3, st, 0, 0, 1.7 - i * 0.3, { parent: S });
    K.box(2.0, 0.85, 0.5, st, 0, 0, 0.25, { parent: S });
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) K.cyl(0.018, 0.018, 0.9, rail, s * 0.98, 0.17 * (5 - i), 1.7 - (4 - i) * 0.35 - 0.1, { parent: S, seg: 6 });
      const rl = K.box(0.04, 0.04, 1.9, rail, s * 0.98, 0.9 + 0.43, 1.0, { parent: S }); rl.rotation.x = -0.43; }
    const D = K.grp(0, 0.85, 0.01, 0, S), wood = K.std({ color: '#3A2618', roughness: 0.5 });
    K.box(1.3, 2.5, 0.1, K.std({ color: '#E8E2D4', roughness: 0.7 }), 0, 0, 0.0, { parent: D }); K.box(1.0, 2.15, 0.06, wood, 0, 0, 0.06, { parent: D });
    K.box(0.6, 0.9, 0.01, K.std({ color: '#2A323A', roughness: 0.15, metalness: 0.3 }), 0, 1.0, 0.095, { parent: D, shadow: false });
    K.box(0.04, 0.16, 0.05, M.brass, 0.38, 0.95, 0.12, { parent: D });
    K.box(1.6, 0.1, 0.9, K.std({ color: '#2A2C2E', roughness: 0.6 }), 0, 2.6, 0.45, { parent: D });
    const nt = signTex(['640'], { w: 256, h: 128, bg: '#1A1A1A', fg: '#E8D8A8', font: '700 90px Georgia, serif' }); K.box(0.36, 0.18, 0.02, K.std({ map: K.tex(nt), roughness: 0.4 }), 0, 2.35, 0.08, { parent: D, shadow: false });
    // (the buzzer panel beside the door)
    K.box(0.14, 0.28, 0.03, M.steel, 0.68, 1.15, 0.06, { parent: D }); }
  // the bins by the building, a hydrant at the kerb, a news box, a bike rack, a tree in its well
  wheelie(K, 6.0, walk - 0.5, PI, '#1E1E1E'); wheelie(K, 6.7, walk - 0.5, PI + 0.06, '#2A4A8A'); wheelie(K, 7.4, walk - 0.5, PI - 0.05, '#2E6A3A');
  { const H = K.grp(3.4, 0, 0.5), red = K.std({ color: '#C8C8C4', roughness: 0.5, metalness: 0.4 }); K.cyl(0.13, 0.15, 0.7, red, 0, 0, 0, { parent: H, seg: 14 }); K.cyl(0.15, 0.15, 0.1, red, 0, 0.7, 0, { parent: H, seg: 14 }); const dm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, 2 * PI, 0, PI / 2), red); dm.position.y = 0.8; H.add(dm); for (const s of [-1, 1]) at(K.cyl(0.05, 0.05, 0.12, red, s * 0.16, 0.45, 0, { parent: H, rz: PI / 2, seg: 10 }), 0.45); }
  newsBox(K, -7.0, 0.7, PI, { word: 'FREE WEEKLY' }); newsBox(K, -6.4, 0.7, PI, { word: 'APARTMENTS', bg: '#1E4A7A' });
  bin(K, 8.2, 0.6);
  { const rk = K.std({ color: '#2A2C2E', roughness: 0.4, metalness: 0.7 }); for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 6, 16, PI), rk); t.position.set(-10 + i * 0.8, 0, 0.9); t.rotation.y = PI / 2; G.add(t); } }
  try { streetTree(G, { x: 12.5, y: 0, z: 0.9, s: 0.9, species: 0 }); } catch {}
  K.box(1.2, 0.02, 1.2, K.std({ color: '#3A3026', roughness: 1 }), 12.5, 0.0, 0.9, { shadow: false });
  // (the people standing about: a pair talking by the stoop, three by the bins, one on the phone by the tree, two at the
  // kerb further up; x along, z out from the kerb, the way each faces)
  // (kept 3 m and more off the spot by the car where Jake stands for the favour, x 0; each faces their group's middle,
  // the one alone looks along the street; a = the heading in the frame, atan2 of the local x and z)
  const groups = [[[-4.7, walk - 1.5], [-3.8, walk - 1.95]], [[5.7, walk - 1.7], [6.6, walk - 2.25], [7.3, walk - 1.55]], [[10.6, 1.5]], [[-9.1, 1.3], [-9.8, 1.85]]];
  const people = [];
  for (const g of groups) { const cx = g.reduce((a, q) => a + q[0], 0) / g.length, cz = g.reduce((a, q) => a + q[1], 0) / g.length;
    for (const [x, z] of g) people.push([x, z, g.length > 1 ? Math.atan2(cx - x, cz - z) + (r() - 0.5) * 0.3 : PI / 2 + 0.4]); }
  lotBake(K, G);
  return { group: G, K, people, marks: { stoop: [-3.2, 1.0, walk - 1.8] } };
}

/* ======================================================== the Clift's kerb on Geary (M03's coffee) -- */
// (s2 round 2, places: 02 played on an empty sound stage, the hotel's front, Det. Doug's car and nobody else. The kerb's
// life, never the facade (the Clift's own front is the deferred facade work): its kerbstone and gutter, so the pavement's
// edge reads as a kerb, not a plinth; the valet's stand by the kerb with its lamp and key box and its sign; two clipped
// box planters on the pavement by the kerb; people walking past either way (walkers: [x0, z0, x1, z1, m/s], the runner
// walks them, clear of the pair's spot); the kerb's parked cars are the runner's. Frame: x along the kerb, z from the kerb
// line away from the road, the ground at 0; walk the pavement's width to the building)
export function buildCliftKerb({ night = false, seed = 4401, walk = 3.0, doorX = null } = {}) {
  const G = new THREE.Group(); G.name = 'hw-clift-kerb'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat;
  // (hwsr places-2, s3 15: the hotel's entrance at eye level on the building's face (z walk): the background behind a person
  // at this kerb had been the city's blank navy and grey slabs with a hot specular dot. A limestone base course, the brass
  // revolving door at the hotel's door (doorX, from the runner) with a brass double door either side, the lit lobby through
  // their glass (chandelier glow, the desk's warm wall), brass kick plates and push bars, the marquee over the pavement with
  // its underside's downlights, two tall clipped planters at the doors, the doorman's stand. All matte: no spec dot)
  if (doorX != null) { const F = K.grp(doorX, 0, walk - 0.03, PI), lime = K.std({ color: '#D8D0BE', roughness: 0.92 }), brass = K.std({ color: '#B68A3E', roughness: 0.38, metalness: 0.85 }), dark = K.std({ color: '#1C1A18', roughness: 0.8 });
    const lobby = (() => { const [c, x] = canvas(1024, 512), g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#3A2416'); g.addColorStop(0.35, '#C89A5A'); g.addColorStop(0.8, '#8A5A32'); g.addColorStop(1, '#2A1A10'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
      for (const cx of [220, 520, 820]) { const rg = x.createRadialGradient(cx, 90, 4, cx, 90, 160); rg.addColorStop(0, 'rgba(255,240,200,0.95)'); rg.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = rg; x.fillRect(cx - 160, 0, 320, 300); x.fillStyle = '#F8E8C0'; x.fillRect(cx - 40, 70, 80, 30); }
      x.fillStyle = 'rgba(20,14,10,0.6)'; x.fillRect(600, 300, 300, 90); x.fillStyle = '#E8E0CE'; for (let i = 0; i < 16; i++) x.fillRect(i * 64, 440 + (i % 2) * 6, 60, 72); return K.tex(c); })();
    const gl = K.std({ map: lobby, emissive: '#FFFFFF', emissiveMap: lobby, emissiveIntensity: night ? 1.0 : 0.6, roughness: 0.7 });
    K.box(22, 0.6, 0.3, lime, 0, 0, 0.0, { parent: F }); K.box(22, 4.4, 0.08, lime, 0, 0.6, -0.12, { parent: F });
    for (const sx of [-6.4, -3.2, 3.2, 6.4]) K.box(0.6, 4.6, 0.36, lime, sx, 0, 0.05, { parent: F });
    // (the revolving door: its drum of glass, the four wings, the brass canopy ring; the lobby lit behind)
    K.box(2.6, 2.7, 0.04, gl, 0, 0.6, -0.06, { parent: F, shadow: false });
    { const R = K.grp(0, 0.6, 0.9, 0, F); K.cyl(1.15, 1.15, 0.22, brass, 0, 2.45, 0, { parent: R, seg: 32 }); K.cyl(1.15, 1.15, 0.06, brass, 0, -0.04, 0, { parent: R, seg: 32 });
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 2.45, 32, 1, true, -PI / 2 + 0.5, PI - 1.0), K.std({ color: '#D8E4E8', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false })); drum.position.y = 1.22; R.add(drum);
      for (let i = 0; i < 4; i++) { const wg = K.box(1.1, 2.3, 0.04, K.std({ color: '#D8E4E8', roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }), 0.55, 0.06, 0, { parent: K.grp(0, 0, 0, i * PI / 2 + 0.4, R), shadow: false }); void wg; K.box(0.04, 2.3, 0.05, brass, 1.1, 0.06, 0, { parent: K.grp(0, 0, 0, i * PI / 2 + 0.4, R) }); }
      K.cyl(0.04, 0.04, 2.4, brass, 0, 0.03, 0, { parent: R, seg: 10 }); }
    // (the brass double doors either side, glass in brass frames, push bars and kick plates)
    for (const sx of [-4.8, 4.8]) { K.box(2.0, 2.8, 0.04, gl, sx, 0.6, -0.06, { parent: F, shadow: false }); for (const ex of [-1.0, 0, 1.0]) K.box(0.07, 2.8, 0.08, brass, sx + ex, 0.6, 0.0, { parent: F }); K.box(2.1, 0.08, 0.08, brass, sx, 3.4, 0.0, { parent: F });
      for (const dx of [-0.5, 0.5]) { K.box(0.7, 0.04, 0.06, brass, sx + dx, 1.6, 0.06, { parent: F }); K.box(0.86, 0.25, 0.02, brass, sx + dx, 0.62, 0.04, { parent: F, shadow: false }); } }
    // (the marquee over the pavement: its dark fascia with brass edges, the underside's downlights; the hotel's plain name)
    const mD = Math.max(1.6, walk - 0.8); K.box(9.0, 0.42, mD, dark, 0, 3.55, mD / 2, { parent: F }); K.box(9.05, 0.05, mD + 0.05, brass, 0, 3.97, mD / 2, { parent: F }); K.box(9.05, 0.05, 0.06, brass, 0, 3.55, mD, { parent: F, shadow: false });
    const dl = K.std({ color: '#FFF2D8', emissive: '#FFDCA8', emissiveIntensity: night ? 3.0 : 1.4 }); for (let i = 0; i < 7; i++) for (const zz of [mD * 0.35, mD * 0.8]) K.cyl(0.07, 0.07, 0.02, dl, -3.6 + i * 1.2, 3.53, zz, { parent: F, seg: 12, shadow: false });
    K.box(4.0, 0.3, 0.02, K.std({ map: K.tex(signTex(['THE CLIFT'], { w: 1024, h: 96, bg: '#1C1A18', fg: '#D8B868', font: '600 70px Georgia, serif' })), roughness: 0.5 }), 0, 3.6, mD + 0.04, { parent: F, shadow: false });
    // (tall planters with clipped topiary at the doors; the doorman's stand by the revolving door, no one at it)
    for (const sx of [-2.4, 2.4]) { K.box(0.6, 0.9, 0.6, K.std({ color: '#26282A', roughness: 0.5 }), sx, 0, 0.6, { parent: F, r: 0.03 }); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 3), K.std({ color: '#2E4A26', roughness: 0.85 })); b.position.set(sx, 1.45, 0.6); b.scale.y = 1.4; F.add(b); }
    { const D = K.grp(1.9, 0, 1.7, 0.4, F), wal = K.std({ color: '#3A2416', roughness: 0.4 }); K.box(0.5, 1.1, 0.4, wal, 0, 0, 0, { parent: D }); K.box(0.55, 0.03, 0.45, brass, 0, 1.1, 0, { parent: D }); } }
  // (the kerbstone along the pavement's edge, its top a lighter granite; the gutter's concrete in the road beside it)
  drapePlane(K, 60, 0.22, K.std({ color: '#9C9890', roughness: 0.8 }), 0, 0.11, 0.012);
  drapePlane(K, 60, 0.45, K.std({ color: '#6E6C68', roughness: 0.9 }), 0, -0.26, 0.012);
  // the valet stand: a walnut podium with its brass top, the reading lamp, the key box behind it; its sign at the kerb
  { const V = K.grp(-4.75, 0, Math.min(walk - 0.45, 1.0), PI * 0.08), wal = K.std({ color: '#3A2416', roughness: 0.4 });
    K.box(0.55, 1.05, 0.42, wal, 0, 0, 0, { parent: V }); K.box(0.6, 0.03, 0.48, M.brass, 0, 1.05, 0, { parent: V }); K.box(0.5, 0.03, 0.36, wal, 0, 1.08, 0.02, { parent: V });
    K.box(0.3, 0.004, 0.22, M.paper, 0.05, 1.112, 0.02, { parent: V, shadow: false });
    K.cyl(0.006, 0.006, 0.22, M.brass, -0.18, 1.08, -0.1, { parent: V, seg: 6, shadow: false }); K.cyl(0.03, 0.05, 0.05, K.std({ color: '#1E3A2A', roughness: 0.4, side: THREE.DoubleSide }), -0.13, 1.27, -0.06, { parent: V, seg: 12, shadow: false });
    K.box(0.4, 0.5, 0.08, K.std({ color: '#2A2A2C', roughness: 0.4, metalness: 0.5 }), 0, 0.2, -0.27, { parent: V });
    for (const s of [-1, 1]) K.box(0.5, 0.06, 0.06, M.brass, 0, 0.02, s * 0.18, { parent: V, shadow: false });
    const vt = signTex(['VALET', 'PARKING · LOADING ZONE'], { w: 512, h: 512, bg: '#1C1A18', fg: '#E8D8A8', font: '800 140px Georgia, serif', sub: '700 40px Arial', border: '#B89A5A' });
    const S = K.grp(3.4, 0, 0.78, 0.35), sm = K.std({ map: K.tex(vt), roughness: 0.5 });
    for (const s of [-1, 1]) { const p = K.box(0.56, 0.9, 0.02, sm, 0, 0.05, s * 0.12, { parent: S }); p.rotation.x = s * 0.17; }
    K.box(0.6, 0.05, 0.05, K.std({ color: '#2A2A2C', roughness: 0.5 }), 0, 0.93, 0, { parent: S }); }
  // the planters: dark fibreglass boxes with clipped box balls, either side of the stretch of kerb the hotel's cars use
  { const pm = K.std({ color: '#26282A', roughness: 0.45, metalness: 0.2 }), box = K.std({ color: '#2E4A26', roughness: 0.85 }), box2 = K.std({ color: '#3A5A2C', roughness: 0.85 }), soil = K.std({ color: '#2A1E16', roughness: 1 });
    for (const x of [0.15, -6.4]) { const zz = Math.min(walk - 0.5, 1.05); K.box(0.8, 0.75, 0.8, pm, x, 0, zz, { r: 0.03 }); K.box(0.7, 0.02, 0.7, soil, x, 0.74, zz, { shadow: false });
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 3), box); b.position.set(x, 1.12, zz); b.scale.set(1, 0.92, 1); b.castShadow = true; b.receiveShadow = true; G.add(b);
      const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), box2); b2.position.set(x + 0.12, 1.36, zz - 0.08); G.add(b2); } }
  lotBake(K, G);
  // (the walkers: one up the hotel's pavement to the planter by Det. Doug's car and back, one along it the other way to just
  // past the valet's stand, each turning 2 m short of where the pair stand (the kerb stage's marks, hw-world.mts M03/coffee:
  // Doug about x -1.9, Jake about -3.5 in this frame); two across Geary on the far pavement (the runner's))
  const walkers = [[0.4, 0.4, 16, 0.4, 1.25], [-24, 0.5, -5.7, 0.5, 1.15]];
  return { group: G, K, walkers, marks: { valet: [-4.75, 1.0, 1.0] } };
}

/* ============================================ the glass house on Broadway (hwsr places-2, S4-P1) -- */
// Mission 08's party: Price's glass house on the uphill side of Broadway in Pacific Heights. Local frame as the others: x
// along Broadway, z from the kerb up the plot (away from the road), y up, the ground at the kerb 0. `rise`: the ground at
// the house's front over the kerb's (the runner measures it: Broadway climbs), the house's floor stood on it and a concrete
// plinth under it down to the slope. Built: three storeys of floor-to-ceiling glass lit warm from inside, slim black
// mullions, the top floor cantilevered over the porch, a flat roof; the open glass pivot door with its light spilling, the
// porch's downlights; the 6 x 6 m concrete apron before it (the fight), the drive down to the kerb; the caterer's stand by
// the door with its round tray of twelve flutes (`tray.fall()`: it tips, the glasses shatter, shards and a spill); the
// valet's podium at the kerb; a parking pad beside the drive (the guests' cars are the runner's: `parked`).
// marks: door, apron (the fight's centre), tray, jake, mercer, interceptor (a bay on the pad), taxi (the kerb at the drive's
// foot, in the lane). No real name or logo anywhere.
export function buildGlassHouseFront({ night = true, seed = 4501, rise = 0 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-glass-house'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), FZ = 20, HW = 18, HD = 12, FH = 3.3, Y0 = Math.max(0, rise);
  // (the drive and the apron: board-marked concrete, a scored joint every 3 m, tyre polish down the middle; the apron a
  // lighter pour with its own square joints)
  const concTex = (base, joint) => { const [c, x] = canvas(512, 512); x.fillStyle = base; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '40,40,40' : '230,230,226'},${0.05 + r() * 0.08})`; x.fillRect(r() * 512, r() * 512, 2, 2); }
    x.fillStyle = 'rgba(30,30,30,0.45)'; for (let k = 0; k <= 512; k += joint) { x.fillRect(k - 1, 0, 3, 512); x.fillRect(0, k - 1, 512, 3); } return c; };
  const driveM = K.std({ map: K.tex(concTex('#9A9890', 256), [1, 4]), roughness: 0.8 }), apronM = K.std({ map: K.tex(concTex('#B4B0A6', 171), [2, 2]), roughness: 0.75 });
  drapePlane(K, 6.4, FZ - 6.5, driveM, 0, (FZ - 6.5) / 2, 0.04);
  drapePlane(K, 7.0, 6.5, apronM, 0, FZ - 3.25, 0.05);
  drapePlane(K, 9.0, 13.0, driveM, 8.2, 9.5, 0.04);
  // (the lawn either side and the planting strip, dark at night: low hedges along the drive, two olive trees)
  drapePlane(K, HW + 8, FZ + 2, K.std({ color: '#2E3A26', roughness: 1 }), 0, (FZ + 2) / 2 - 0.5, 0.02);
  { const hedge = K.std({ color: '#34482A', roughness: 0.95 }); for (const sx of [-1, 1]) { const b = K.box(0.7, 0.8, FZ - 8, hedge, sx * 4.0 + (sx > 0 ? 9.0 : 0), 0, (FZ - 8) / 2 + 1, { r: 0.25 }); b.userData.drape = null; }
    for (const [tx, tz] of [[-7.5, 6], [-9.5, 14]]) { const T = K.grp(tx, 0, tz); K.cyl(0.12, 0.16, 2.2, K.std({ color: '#5A4A3A', roughness: 0.9 }), 0, 0, 0, { parent: T }); for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + r() * 0.4, 1), K.std({ color: '#5A6A48', roughness: 0.9 })); s.position.set((r() - 0.5) * 1.6, 2.4 + r() * 1.0, (r() - 0.5) * 1.6); s.scale.y = 0.7; s.castShadow = true; T.add(s); } } }
  // the house
  const H = K.grp(0, Y0, FZ); H.name = 'hw-glass-house-body';
  { const slab = K.std({ color: '#E8E6E0', roughness: 0.6 }), mull = K.std({ color: '#141516', roughness: 0.4, metalness: 0.6 }), dark = K.std({ color: '#1E2022', roughness: 0.7 });
    // (the plinth: board-formed concrete down to the slope, so the house never floats over the ground)
    K.box(HW + 0.4, 3.2, HD + 0.4, K.std({ color: '#8A8880', roughness: 0.9 }), 0, -3.2, HD / 2, { parent: H });
    // (the inside seen through the glass: warm walls, a floor lamp's pool, shelves, a painting, people's silhouettes at the party)
    const inside = (k, ppl) => { const [c, x] = canvas(1024, 256), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#F6D8A8'); g.addColorStop(0.75, '#D8A870'); g.addColorStop(1, '#6A4A30'); x.fillStyle = g; x.fillRect(0, 0, 1024, 256);
      for (let i = 0; i < 5; i++) { const lx = 80 + r() * 860; const pg = x.createRadialGradient(lx, 60, 2, lx, 60, 140); pg.addColorStop(0, 'rgba(255,246,220,0.9)'); pg.addColorStop(1, 'rgba(255,246,220,0)'); x.fillStyle = pg; x.fillRect(lx - 140, 0, 280, 256); }
      x.fillStyle = 'rgba(70,44,28,0.55)'; for (let i = 0; i < 3; i++) { const bx = 60 + i * 340 + r() * 60; x.fillRect(bx, 70, 160, 6); x.fillRect(bx, 120, 160, 6); for (let j = 0; j < 12; j++) x.fillRect(bx + j * 13, 76 + (j % 2) * 4, 8, 44 - (j % 2) * 4); }
      x.fillStyle = '#3A5A7A'; x.fillRect(560 + k * 40, 50, 120, 80); x.fillStyle = '#C86A3A'; x.fillRect(580 + k * 40, 70, 50, 40);
      x.fillStyle = 'rgba(40,28,22,0.85)'; for (let i = 0; i < ppl; i++) { const px = 40 + r() * 940, ph = 120 + r() * 30; x.beginPath(); x.ellipse(px, 256 - ph + 10, 11, 13, 0, 0, PI * 2); x.fill(); x.fillRect(px - 17, 256 - ph + 24, 34, ph - 24); }
      x.fillStyle = 'rgba(30,22,18,0.7)'; x.fillRect(0, 236, 1024, 20); return c; };
    const glassM = (k) => { const t = K.tex(inside(k, k === 0 ? 9 : k === 1 ? 4 : 1)); return K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: night ? 1.05 : 0.5, roughness: 0.08, metalness: 0.2 }); };
    for (let f = 0; f < 3; f++) {
      const y = f * FH, cz = f === 2 ? -3.0 : 0, w = f === 2 ? HW + 1.0 : HW;
      // (the floor's slab edge, white; the glass wall; its mullions every 1.5 m, a transom bar)
      K.box(w + 0.3, 0.35, HD + 0.3 - cz, slab, 0, y - 0.05, HD / 2 + cz / 2, { parent: H });
      const gm = glassM(f); K.box(w - 0.2, FH - 0.35, 0.04, gm, 0, y + 0.3, cz + 0.15, { parent: H, shadow: false });
      for (const sx of [-1, 1]) K.box(0.04, FH - 0.35, HD - 0.4 - cz, gm, sx * (w / 2 - 0.12), y + 0.3, HD / 2 + cz / 2 + 0.2, { parent: H, shadow: false });
      const n = Math.round((w - 0.2) / 1.5); for (let i = 0; i <= n; i++) K.box(0.05, FH - 0.35, 0.08, mull, -w / 2 + 0.1 + (i * (w - 0.2)) / n, y + 0.3, cz + 0.12, { parent: H, shadow: false });
      K.box(w - 0.2, 0.05, 0.08, mull, 0, y + 0.3 + (FH - 0.35) * 0.82, cz + 0.12, { parent: H, shadow: false });
    }
    // (the flat roof: its slab, a thin fascia, the parapet's cap; the cantilever's soffit under the top floor, its downlights)
    K.box(HW + 1.6, 0.45, HD + 3.6, slab, 0, 3 * FH - 0.1, HD / 2 - 1.5, { parent: H }); K.box(HW + 1.7, 0.08, 0.1, mull, 0, 3 * FH + 0.33, -3.3, { parent: H, shadow: false });
    const soff = K.std({ color: '#D8D4CC', roughness: 0.7 }); K.box(HW + 1.0, 0.04, 3.0, soff, 0, 2 * FH - 0.12, -1.5, { parent: H, shadow: false });
    const dl = K.std({ color: '#FFF4E0', emissive: '#FFE2B0', emissiveIntensity: night ? 3.0 : 0.8 }); for (let i = 0; i < 8; i++) K.cyl(0.07, 0.07, 0.02, dl, -HW / 2 + 1.5 + i * ((HW - 3) / 7), 2 * FH - 0.15, -1.5, { parent: H, seg: 12, shadow: false });
    // (porch downlights under the first floor's edge over the door)
    for (const px of [-1.8, 1.8]) K.cyl(0.06, 0.06, 0.02, dl, px, FH - 0.08, -0.25, { parent: H, seg: 12, shadow: false });
    // (the back and the roof's dark: the house's sides beyond the glass and the rear wall)
    K.box(HW, 3 * FH, 0.2, dark, 0, 0, HD, { parent: H });
    // the front door: a tall glass pivot door, swung open about its pivot; the warm hall behind it, the light spilling out
    { const D = K.grp(0, 0, 0.15, 0, H), dm = K.std({ color: '#E8DCC0', roughness: 0.05, metalness: 0.2, emissive: '#FFE0B0', emissiveIntensity: night ? 0.25 : 0.05 });
      K.box(1.9, 2.95, 0.12, mull, 0, 0, -0.02, { parent: D }); // (the frame's head and jambs read against the glass)
      K.box(1.7, 2.8, 0.13, K.std({ color: '#FFE4B8', emissive: '#FFD8A0', emissiveIntensity: night ? 1.6 : 0.6, roughness: 0.9 }), 0, 0.02, -0.03, { parent: D, shadow: false });
      const P = K.grp(0.45, 0, 0.06, -1.25, D); K.box(1.6, 2.8, 0.05, dm, -0.45, 0.02, 0, { parent: P, shadow: false }); K.box(0.04, 1.2, 0.06, M.chrome, -1.0, 0.8, 0.07, { parent: P });
      // (the spill: a warm fan of light laid on the apron)
      const [sc, sx2] = canvas(256, 256), sg = sx2.createRadialGradient(128, 0, 4, 128, 0, 250); sg.addColorStop(0, 'rgba(255,214,150,0.75)'); sg.addColorStop(1, 'rgba(255,214,150,0)'); sx2.fillStyle = sg; sx2.fillRect(0, 0, 256, 256);
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: K.tex(sc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.rotation.x = -PI / 2; sp.position.set(0, 0.07, -2.2); sp.userData.keep = true; sp.renderOrder = 2; D.add(sp); }
    // (a pair of house numbers on the plinth wall by the steps: plain steel figures)
    K.box(0.6, 0.22, 0.02, K.std({ map: K.tex(signTex(['2840'], { w: 512, h: 160, bg: '#8A8880', fg: '#1A1A1A', font: '700 110px Arial' })), roughness: 0.6 }), -3.0, -0.6, -0.21, { parent: H, shadow: false });
  }
  // (the step down from the door to the apron if the house stands above it)
  if (Y0 > 0.12) { const st = K.std({ color: '#B4B0A6', roughness: 0.75 }), n = Math.ceil(Y0 / 0.17); for (let i = 0; i < n; i++) K.box(3.2, (Y0 * (n - i)) / n, 0.32, st, 0, 0, FZ - 0.16 - i * 0.32); }
  // the caterer's stand by the door: a tall round table in a white cloth, the tray of twelve flutes on it
  const TX = 2.7, TZ = FZ - 1.1;
  { const S = K.grp(TX, 0, TZ); K.cyl(0.36, 0.42, 1.06, K.std({ color: '#F4F2EC', roughness: 0.95 }), 0, 0, 0, { parent: S, seg: 24 }); K.cyl(0.4, 0.4, 0.03, K.std({ color: '#F8F6F0', roughness: 0.9 }), 0, 1.06, 0, { parent: S, seg: 24 }); }
  const tray = K.grp(TX, 1.09, TZ); tray.name = 'hw-glass-house-tray';
  const silver = new THREE.MeshStandardMaterial({ color: '#D8D8D4', roughness: 0.2, metalness: 1 }), flute = new THREE.MeshStandardMaterial({ color: '#E8F0F0', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }), wine = new THREE.MeshStandardMaterial({ color: '#E8C870', roughness: 0.1, emissive: '#6A4A10', emissiveIntensity: 0.3 });
  { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.012, 32), silver); t.position.y = 0.006; tray.add(t); const glasses = new THREE.Group(); glasses.name = 'flutes'; tray.add(glasses);
    for (let i = 0; i < 12; i++) { const a = (i / (i < 8 ? 8 : 4)) * PI * 2 + (i < 8 ? 0 : 0.4), rr = i < 8 ? 0.21 : 0.09, g = new THREE.Group(); g.position.set(Math.cos(a) * rr, 0.012, Math.sin(a) * rr);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.004, 14), flute), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), flute), bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.15, 14, 1, true), flute), fill = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.019, 0.1, 14), wine);
      stem.position.y = 0.047; bowl.position.y = 0.167; fill.position.y = 0.145; g.add(foot, stem, bowl, fill); glasses.add(g); } }
  tray.traverse((o) => { o.userData.keep = true; });
  // (its fall: the tray tips off the stand toward the apron, the flutes gone into shards on the concrete and a spill)
  const fall = (dir = 1) => {
    if (tray.userData.fallen) return; tray.userData.fallen = true; const t0 = performance.now();
    const shards = []; for (let i = 0; i < 46; i++) { const a = r() * PI * 2, d = 0.1 + r() * 0.9; shards.push([Math.cos(a) * d, 0.012, Math.sin(a) * d + 0.3, 0.015 + r() * 0.03, 0.004, 0.01 + r() * 0.02, r() * PI]); }
    const sh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#EEF6F6', roughness: 0.02, metalness: 0.3, transparent: true, opacity: 0.7 }), shards.length), o = new THREE.Object3D();
    shards.forEach(([x, y, z, a, b, c, ry], i) => { o.position.set(x, y, z); o.rotation.set(r(), ry, r()); o.scale.set(a, b + 0.006, c); o.updateMatrix(); sh.setMatrixAt(i, o.matrix); });
    const [cc, cx] = canvas(256, 256), cg = cx.createRadialGradient(128, 128, 10, 128, 128, 126); cg.addColorStop(0, 'rgba(60,46,20,0.55)'); cg.addColorStop(0.8, 'rgba(60,46,20,0.35)'); cg.addColorStop(1, 'rgba(60,46,20,0)'); cx.fillStyle = cg; cx.fillRect(0, 0, 256, 256);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshStandardMaterial({ map: K.tex(cc), transparent: true, depthWrite: false, roughness: 0.05, metalness: 0.2 })); spill.rotation.x = -PI / 2; spill.position.set(0, 0.006, 0.35);
    const debris = new THREE.Group(); debris.position.set(TX, 0.06 + Y0 * 0.0, TZ - 0.4 * dir); debris.visible = false; debris.add(sh, spill); G.add(debris);
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / 420); tray.rotation.x = -k * 1.4 * dir; tray.position.y = 1.09 - k * k * 1.02; tray.position.z = TZ - k * 0.5 * dir;
      if (k < 1) requestAnimationFrame(tick); else { tray.getObjectByName('flutes').visible = false; debris.visible = true; tray.rotation.x = -PI * 0.98 * dir; tray.position.y = 0.03; } };
    requestAnimationFrame(tick);
  };
  tray.fall = fall;
  // the valet's podium at the drive's foot, its lamp and a key box; a bollard light pair either side of the drive's mouth
  { const P = K.grp(-4.2, 0, 1.6, 0.2), wd = K.std({ color: '#2A2420', roughness: 0.5 }); K.box(0.6, 1.1, 0.45, wd, 0, 0, 0, { parent: P }); K.box(0.7, 0.05, 0.55, wd, 0, 1.1, 0, { parent: P }); K.box(0.4, 0.3, 0.04, K.std({ color: '#3A3430', roughness: 0.5 }), 0, 0.55, 0.23, { parent: P }); K.box(0.36, 0.06, 0.03, K.std({ map: K.tex(signTex(['VALET'], { w: 512, h: 96, bg: '#2A2420', fg: '#E8DCC0', font: '700 72px Arial' })), roughness: 0.6 }), 0, 0.85, 0.235, { parent: P, shadow: false });
    K.cyl(0.006, 0.006, 0.3, M.brass, 0.2, 1.15, -0.1, { parent: P, seg: 6 }); K.cyl(0.05, 0.03, 0.06, K.std({ color: '#FFF0D0', emissive: '#FFD8A0', emissiveIntensity: night ? 2.4 : 0.6 }), 0.2, 1.42, -0.1, { parent: P, seg: 10, shadow: false }); }
  for (const bx of [-3.6, 3.6]) for (const bz of [1.0, 7.0, 13.0]) { const B = K.grp(bx, 0, bz); K.cyl(0.08, 0.08, 0.7, K.std({ color: '#1A1A1A', roughness: 0.5, metalness: 0.5 }), 0, 0, 0, { parent: B, seg: 10 }); K.cyl(0.075, 0.075, 0.08, K.std({ color: '#FFF0D0', emissive: '#FFDCA8', emissiveIntensity: night ? 2.6 : 0.5 }), 0, 0.55, 0, { parent: B, seg: 10, shadow: false }); }
  // (the kerb's own stone across the drive's mouth and a low wall either side of it with a steel mailbox)
  { const wl = K.std({ color: '#B4B0A6', roughness: 0.8 }); for (const sx of [-1, 1]) K.box(8.0, 0.75, 0.35, wl, sx * 7.4 + (sx > 0 ? 1.0 : 0), 0, 0.5); K.box(0.35, 0.45, 0.3, K.std({ color: '#3A3C3E', roughness: 0.4, metalness: 0.6 }), -4.6, 0.75, 0.5); }
  lotBake(K, G); G.add(tray);
  const marks = { door: [0, Y0 + 1.2, FZ + 0.2], apron: [0, 0, FZ - 3.3], tray: [TX, 1.12, TZ], jake: [-1.25, 0, FZ - 3.5], mercer: [1.25, 0, FZ - 3.1], interceptor: [8.2, 0, 10.5], taxi: [1.5, 0, -2.0], valet: [-4.2, 0, 2.3] };
  return { group: G, K, marks, tray, FZ, parked: [{ x: 6.5, z: 6.0, ry: 0.05, id: 'suv10', paint: '#1A1C20' }, { x: 9.6, z: 6.4, ry: -0.04, id: 'sedan80', paint: '#C8C8C4' }, { x: 6.8, z: 14.6, ry: PI + 0.06, id: 'sedan10', paint: '#2A3A4A' }] };
}

/* ======================================= the lot under the Golden Gate at Fort Point (hwsr places-2, S4-P2) -- */
// Mission 10's lot and shot. The place is on the region's ground 3.8 km past the last road, so it has no street frame: it is
// placed by a fixed frame (the runner: origin at the place, x along the seawall, +z away from the water, its heading turned
// so the bridge's south tower stands over the water past the seawall). Built: a 40 x 30 m lot of worn asphalt (faded bays,
// oil), four sodium lamps (orange heads, a soft halo for the fog), a 1 m concrete seawall along the water edge with a chain
// railing, riprap below to black water, the rocks and a narrow path running on 60 m along the seawall (the escape:
// @bridge-path, +55 m along, lands on it), a gate and a 30 m stub of access road, a bollard line, a trash can, a plain
// no-parking sign. marks: jakeHide (crouched behind the seawall, eyes over it), mercer (the lot's centre), doug (3 m from
// him), ruiz (by the coupe's driver door), coupe (parked, nose to mercer, 14 m), waymo (the lot's edge by the gate, in
// Doug's eyeline), path (the start of the seawall path)
export function buildBridgeLot({ seed = 4601, night = true } = {}) {
  const G = new THREE.Group(); G.name = 'hw-bridge-lot'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), LW = 40, LD = 30, SZ = -LD / 2; // (the seawall's line at z SZ, the water beyond)
  { const [c, x] = canvas(1024, 768); x.fillStyle = '#3E4042'; x.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 12000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '18,18,18' : '110,110,108'},${0.08 + r() * 0.12})`; x.fillRect(r() * 1024, r() * 768, 2, 2); }
    for (let i = 0; i < 26; i++) { const g = x.createRadialGradient(0, 0, 1, 0, 0, 20 + r() * 34); g.addColorStop(0, 'rgba(8,8,10,0.5)'); g.addColorStop(1, 'rgba(8,8,10,0)'); x.save(); x.translate(r() * 1024, r() * 768); x.scale(1, 0.6); x.fillStyle = g; x.fillRect(-60, -60, 120, 120); x.restore(); }
    // (the bays, faded: two rows nose to nose, the paint worn through in patches; cracks and a patch of fresher tar)
    x.lineWidth = 6; for (const [y0, y1] of [[90, 300], [468, 678]]) for (let i = 0; i <= 14; i++) { const px = 60 + i * 64; x.strokeStyle = `rgba(214,210,196,${0.18 + r() * 0.3})`; x.beginPath(); x.moveTo(px, y0); x.lineTo(px, y1); x.stroke(); }
    x.strokeStyle = 'rgba(20,20,20,0.6)'; x.lineWidth = 2; for (let k = 0; k < 12; k++) { x.beginPath(); let px = r() * 1024, py = r() * 768; x.moveTo(px, py); for (let j = 0; j < 8; j++) { px += (r() - 0.5) * 60; py += (r() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = 'rgba(20,20,22,0.55)'; x.fillRect(620, 340, 180, 110);
    drapePlane(K, LW, LD, K.std({ map: K.tex(c), roughness: 0.88 }), 0, 0, 0.05); }
  // (the gravel verge round the lot and the access road's stub: from the gate at +z out 30 m)
  drapePlane(K, LW + 24, LD + 30, K.std({ color: '#5A564C', roughness: 1 }), 0, 15 - 2, 0.02);
  drapePlane(K, 7, 30, K.std({ color: '#38393A', roughness: 0.9 }), 12, LD / 2 + 15, 0.045);
  // (the verge's skirt: an earth bank from its edge down 5 m on the three land sides, so where the region's ground falls
  // away under the flat lot there is a bank, not a void)
  { const earth = K.std({ color: '#4A463C', roughness: 1 }), x0 = -(LW + 24) / 2, x1 = (LW + 24) / 2, z1 = 15 - 2 + (LD + 30) / 2;
    for (const sx of [x0, x1]) { const b = K.box(0.4, 5, LD + 30, earth, sx, -5, 15 - 2, { shadow: false }); b.rotation.z = sx < 0 ? -0.5 : 0.5; }
    const bb = K.box(LW + 24, 5, 0.4, earth, 0, -5, z1, { shadow: false }); bb.rotation.x = 0.5; }
  // the seawall: a 1 m concrete wall along the water edge (its top 1.0 over the lot), the chain railing on posts, and the
  // path on 60 m past the lot's east end (+x) on the wall's land side; the riprap below down to black water
  const wallM = K.surf(SURF.concrete('#8A877E', seed + 3), [8, 1], { roughness: 0.85 }), RUN = LW / 2 + 62;
  K.box(LW / 2 + RUN, 1.0, 0.6, wallM, (RUN - LW / 2) / 2, -0.1, SZ - 0.3);
  K.box(LW / 2 + RUN, 0.08, 0.7, K.std({ color: '#9A978E', roughness: 0.8 }), (RUN - LW / 2) / 2, 0.9, SZ - 0.3);
  drapePlane(K, 62, 2.4, K.std({ color: '#5E5A52', roughness: 0.95 }), LW / 2 + 31, SZ + 1.2, 0.05);
  { const post = K.std({ color: '#2A2C2E', roughness: 0.5, metalness: 0.6 }), links = []; for (let x = -LW / 2; x <= RUN; x += 2.5) { K.cyl(0.035, 0.035, 0.9, post, x, 0.95, SZ - 0.15, { seg: 8 });
      if (x + 2.5 <= RUN) for (let k = 0; k < 10; k++) { const t = (k + 0.5) / 10, sag = Math.sin(t * PI) * 0.18; links.push([x + t * 2.5, 1.7 - sag, SZ - 0.15, 0.06, 0.03, 0.03, 0, '#3A3C3E']); } }
    many(K, new THREE.TorusGeometry(1, 0.35, 4, 8), K.std({ roughness: 0.5, metalness: 0.7 }), links, { shadow: false }); }
  // (riprap: dark boulders tumbled down from the wall's foot to the water; the water a dark plane with a faint sheen)
  { const rocks = []; for (let x = -LW / 2 - 6; x <= RUN + 4; x += 0.9) for (let k = 0; k < 3; k++) { const s = 0.5 + r() * 0.8; rocks.push([x + (r() - 0.5) * 0.8, -0.6 - k * 0.9 + (r() - 0.5) * 0.3, SZ - 1.2 - k * 1.3 + (r() - 0.5) * 0.5, s, s * (0.6 + r() * 0.3), s, r() * PI, ['#3A3836', '#4A4642', '#2E2C2A', '#56524C'][Math.floor(r() * 4)]]); }
    many(K, new THREE.DodecahedronGeometry(1, 0), K.std({ roughness: 0.95 }), rocks);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(LW + RUN + 200, 220), new THREE.MeshStandardMaterial({ color: '#0A1218', roughness: 0.12, metalness: 0.4 })); water.rotation.x = -PI / 2; water.position.set((RUN - LW / 2) / 2, -3.2, SZ - 5 - 110); water.userData.keep = true; water.receiveShadow = true; G.add(water); }
  // four sodium lamps on poles round the lot: their heads lit orange and a halo sprite each for the fog; one light each
  const halo = (() => { const [c, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,170,90,0.8)'); g.addColorStop(0.35, 'rgba(255,154,58,0.28)'); g.addColorStop(1, 'rgba(255,154,58,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return K.tex(c); })();
  const lamps = [[-14, -9], [14, -9], [-14, 10], [14, 10]];
  { const pole = K.std({ color: '#4A4C4A', roughness: 0.6, metalness: 0.5 }), head = K.std({ color: '#FFB060', emissive: '#FF9A3A', emissiveIntensity: 4.0 });
    for (const [lx, lz] of lamps) { const P = K.grp(lx, 0, lz); K.cyl(0.11, 0.14, 7.2, pole, 0, 0, 0, { parent: P, seg: 10 }); K.box(1.4, 0.1, 0.12, pole, 0.6, 7.1, 0, { parent: P }); K.box(0.6, 0.16, 0.32, pole, 1.25, 7.0, 0, { parent: P }); K.box(0.5, 0.04, 0.26, head, 1.25, 6.97, 0, { parent: P, shadow: false });
      K.cyl(0.42, 0.5, 0.25, K.std({ color: '#8A877E', roughness: 0.9 }), 0, 0, 0, { parent: P, seg: 12 });
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.set(4.2, 4.2, 1); sp.position.set(1.25, 6.85, 0); sp.userData.keep = true; P.add(sp);
      const pl = new THREE.PointLight('#FF9A3A', 30, 26, 1.6); pl.position.set(lx + 1.25, 6.6, lz); G.add(pl); } }
  // the gate at the access road's mouth (+z, x 12): two posts and its swing bar open; bollards along the lot's road edge;
  // the trash can; the no-parking sign in plain words
  { const yel = K.std({ color: '#C8A020', roughness: 0.6 }), gp = K.std({ color: '#3A3C3E', roughness: 0.5, metalness: 0.5 });
    for (const sx of [-1, 1]) K.cyl(0.09, 0.09, 1.2, gp, 12 + sx * 3.6, 0, LD / 2 + 0.4, { seg: 10 });
    const bar = K.box(6.6, 0.1, 0.1, yel, 12 - 3.6 + 3.3, 1.0, LD / 2 + 0.4); bar.rotation.y = 0; bar.position.x = 12 - 3.6 - 0.1; bar.rotation.y = PI / 2 + 0.25; bar.position.z = LD / 2 + 0.4 + 3.1; bar.position.x = 12 - 3.6 - 0.85;
    for (let bx = -LW / 2 + 1; bx <= 7; bx += 2.2) { K.cyl(0.11, 0.12, 0.9, K.std({ color: '#B8B4AA', roughness: 0.7 }), bx, 0, LD / 2 + 0.2, { seg: 10 }); K.cyl(0.115, 0.115, 0.06, K.std({ color: '#E8E4D8', roughness: 0.5 }), bx, 0.7, LD / 2 + 0.2, { seg: 10 }); }
    const can = K.grp(-17.5, 0, LD / 2 - 1.2); K.cyl(0.32, 0.3, 0.95, K.std({ color: '#2E4A3A', roughness: 0.6, metalness: 0.3 }), 0, 0, 0, { parent: can, seg: 14 }); K.cyl(0.34, 0.34, 0.06, K.std({ color: '#1E2A22', roughness: 0.5 }), 0, 0.95, 0, { parent: can, seg: 14 });
    const sg = K.grp(16.5, 0, LD / 2 - 0.4, PI); K.cyl(0.03, 0.03, 2.3, gp, 0, 0, 0, { parent: sg, seg: 8 });
    K.box(0.5, 0.62, 0.02, K.std({ map: K.tex(signTex(['NO PARKING', '10 PM - 6 AM'], { w: 512, h: 640, bg: '#F2F0EA', fg: '#B81E1E', font: '900 82px Arial', sub: '700 64px Arial', border: '#B81E1E' })), roughness: 0.6 }), 0, 1.7, 0.03, { parent: sg, shadow: false }); }
  lotBake(K, G);
  // (the marks: mercer at the centre, the seawall to his north; Jake hidden behind the wall's west run 15 m from him)
  // (Jake's hide: a flat rock ledge on the water side of the wall's west run, 0.6 m under the lot, so crouched there his
  // eyes come over the wall's top; 15 m from Mercer)
  K.box(2.2, 0.5, 1.3, K.std({ color: '#3E3C38', roughness: 0.95 }), -7.0, -1.1, SZ - 1.25);
  const marks = { mercer: [0, 0, -3], doug: [2.2, 0, -1.0], coupe: [0, 0, 11], coupeHeading: [0, 0, -1], ruiz: [-1.05, 0, 10.4], waymo: [10.5, 0, LD / 2 - 2.0], jakeHide: [-7.0, -0.6, SZ - 1.15], path: [LW / 2 + 1, 0, SZ + 1.2], lamp: [lamps[0][0], 7, lamps[0][1]] };
  return { group: G, K, marks, LW, LD, SZ };
}

/* ===================================================== the night bus stop on Geary (hwsr places-2, S4-P8) -- */
// Night Five opens at 2 am at a bus stop on Geary's own pavement 40 m from the Clift's door: a glass shelter (its panes, the
// bench, a lit map-and-timetable panel in plain words, no transit logo), the stop's pole with its plain plate, a litter can.
// Local frame as the kerb's: x along Geary, z from the kerb to the buildings (`walk` the pavement's width), y up
export function buildNightStop({ night = true, seed = 4701, walk = 4.0 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-night-stop'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, frame = K.std({ color: '#3A3E42', roughness: 0.45, metalness: 0.6 }), glass = K.std({ color: '#C8D8E0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
  const S = K.grp(0, 0, Math.min(walk - 1.0, 2.4)), L = 3.6, D = 1.3, H = 2.4;
  // (the shelter: four posts, the roof, the back pane and the two end panes, the bench)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.07, H, 0.07, frame, sx * L / 2, 0, sz * D / 2, { parent: S });
  K.box(L + 0.3, 0.1, D + 0.4, frame, 0, H, 0, { parent: S }); K.box(L + 0.2, 0.04, D + 0.3, K.std({ color: '#FFF2D8', emissive: '#FFE2B0', emissiveIntensity: 1.4 }), 0, H - 0.04, 0, { parent: S, shadow: false });
  K.box(L, H - 0.25, 0.02, glass, 0, 0.2, D / 2, { parent: S, shadow: false }); for (const sx of [-1, 1]) K.box(0.02, H - 0.25, D - 0.1, glass, sx * L / 2, 0.2, 0, { parent: S, shadow: false });
  K.box(L - 0.1, 0.03, 0.04, frame, 0, 1.1, D / 2, { parent: S, shadow: false });
  { const B = K.grp(0.3, 0, D / 2 - 0.3, 0, S); K.box(2.0, 0.05, 0.36, K.std({ color: '#6A7076', roughness: 0.4, metalness: 0.6 }), 0, 0.45, 0, { parent: B }); for (const sx of [-0.85, 0, 0.85]) K.box(0.05, 0.45, 0.3, frame, sx, 0, 0, { parent: B }); }
  // (the map panel at the shelter's end, lit from inside: a plain street map and the night timetable, words only)
  { const [c, x] = canvas(512, 1024); x.fillStyle = '#F4F2EA'; x.fillRect(0, 0, 512, 1024); x.fillStyle = '#1A1A1A'; x.font = '900 56px Arial'; x.textAlign = 'center'; x.fillText('GEARY ST', 256, 80); x.font = '700 34px Arial'; x.fillText('at Taylor St', 256, 126);
    x.fillStyle = '#DDE4E8'; x.fillRect(40, 160, 432, 420); x.strokeStyle = '#9AA4AA'; x.lineWidth = 6; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(40, 200 + i * 70); x.lineTo(472, 190 + i * 72); x.stroke(); x.beginPath(); x.moveTo(80 + i * 72, 160); x.lineTo(70 + i * 74, 580); x.stroke(); }
    x.strokeStyle = '#C83A2A'; x.lineWidth = 10; x.beginPath(); x.moveTo(40, 340); x.lineTo(472, 330); x.stroke(); x.fillStyle = '#C83A2A'; x.beginPath(); x.arc(256, 336, 16, 0, Math.PI * 2); x.fill(); x.fillStyle = '#1A1A1A'; x.font = '700 26px Arial'; x.fillText('YOU ARE HERE', 256, 380);
    x.font = '900 40px Arial'; x.fillText('NIGHT SERVICE', 256, 650); x.font = '700 30px Arial'; ['every 30 min, 1 AM - 5 AM', 'westbound to Ocean Beach', 'eastbound to Market St'].forEach((t, i) => x.fillText(t, 256, 710 + i * 50));
    x.font = '600 24px Arial'; x.fillText('Please wait inside the shelter', 256, 950);
    const t = K.tex(c); K.box(0.9, 1.7, 0.08, frame, L / 2 + 0.06, 0.25, 0, { parent: S }).rotation.y = PI / 2;
    for (const s of [-1, 1]) K.plane(0.8, 1.56, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.5 }), L / 2 + 0.06 + s * 0.045, 1.1, 0, { parent: S, ry: s * PI / 2 }); }
  // (the stop's pole at the kerb with its plain plate; the litter can)
  { const P = K.grp(-L / 2 - 0.8, 0, 0.5); K.cyl(0.03, 0.03, 2.8, M.steel, 0, 0, 0, { parent: P, seg: 8 }); K.box(0.36, 0.48, 0.02, K.std({ map: K.tex(signTex(['BUS STOP', 'NIGHT LINE'], { w: 384, h: 512, bg: '#F2F0EA', fg: '#1A1A1A', font: '900 64px Arial', sub: '700 44px Arial', border: '#1A1A1A' })), roughness: 0.6 }), 0.2, 2.2, 0, { parent: P, shadow: false }).rotation.y = PI / 2; }
  { const C = K.grp(L / 2 + 1.0, 0, 0.6); K.cyl(0.26, 0.24, 0.9, K.std({ color: '#2E3A44', roughness: 0.6, metalness: 0.3 }), 0, 0, 0, { parent: C, seg: 14 }); K.cyl(0.28, 0.28, 0.05, K.std({ color: '#1E2428', roughness: 0.5 }), 0, 0.9, 0, { parent: C, seg: 14 }); }
  lotBake(K, G);
  // (Jake on the pavement in front of the shelter, the light of the roof on him)
  return { group: G, K, marks: { jake: [0, 0, 1.0], shelter: [0, 1.2, Math.min(walk - 1.0, 2.4)] } };
}

/* ======================================================== the Post Street Clinic (hwsr places-2, S4-P5) -- */
// Mission 09's "give blood": an urgent-care clinic's front on the city's building on Post St between Leavenworth and Hyde.
// Local frame as the kerb's (x along Post, z from the kerb to the building's face at `walk`): the face's ground floor a
// storefront of glass in a dark aluminium frame (the waiting room lit inside: rows of chairs, a television's glow, the
// reception counter), the glass door with its push bar, the plain sign over it (POST STREET CLINIC · URGENT CARE ·
// WALK-INS), the second floor's window lit (Park's borrowed office, Act III); on the pavement a bench and a bike rack.
// marks: door (the search's mark, on the pavement before it), window2 (the office's window)
export function buildClinicFront({ night = false, seed = 4801, walk = 4.0 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-clinic'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, F = K.grp(0, 0, walk - 0.02, PI), W = 11, alu = K.std({ color: '#2A2E32', roughness: 0.35, metalness: 0.7 }), stone = K.std({ color: '#C8C2B4', roughness: 0.85 });
  // (the waiting room through the glass: pale walls, rows of chairs, the reception counter, the television's glow, a poster)
  const inside = (() => { const [c, x] = canvas(1024, 384), r = rng(seed); const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, night ? '#F0F4F2' : '#C8CCCA'); g.addColorStop(1, night ? '#9AA4A2' : '#6A7270'); x.fillStyle = g; x.fillRect(0, 0, 1024, 384);
    for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(80 + i * 190, 10, 120, 8); }
    x.fillStyle = '#5A6E7A'; for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { const cx = 60 + i * 62 + row * 20, cy = 250 + row * 60; x.fillRect(cx, cy, 46, 30); x.fillRect(cx, cy - 34, 46, 34 * 0.9); }
    x.fillStyle = '#E8E4DA'; x.fillRect(660, 200, 300, 110); x.fillStyle = '#8AA0AA'; x.fillRect(660, 190, 300, 12); x.fillStyle = '#2A3036'; x.fillRect(720, 150, 60, 40);
    x.fillStyle = '#0E1A2A'; x.fillRect(420, 70, 150, 86); x.fillStyle = 'rgba(120,170,230,0.9)'; x.fillRect(426, 76, 138, 74); x.fillStyle = 'rgba(160,200,255,0.25)'; x.fillRect(380, 40, 240, 160);
    x.fillStyle = '#F4F0E6'; x.fillRect(250, 60, 90, 120); x.fillStyle = '#2E6A8A'; x.font = '700 18px Arial'; x.fillText('WASH YOUR', 254, 100); x.fillText('HANDS', 264, 124);
    x.fillStyle = 'rgba(30,34,36,0.5)'; for (let i = 0; i < 4; i++) { const px = 120 + r() * 700; x.beginPath(); x.ellipse(px, 215, 13, 15, 0, 0, Math.PI * 2); x.fill(); x.fillRect(px - 16, 228, 32, 40); }
    return K.tex(c); })();
  const gm = K.std({ map: inside, emissive: '#FFFFFF', emissiveMap: inside, emissiveIntensity: night ? 0.9 : 0.55, roughness: 0.06, metalness: 0.1 });
  // (the face's stone piers and the band over the storefront, so the city's wall behind is covered from the pavement to the
  // second floor's sill)
  K.box(W + 1.2, 7.2, 0.25, stone, 0, 0, -0.14, { parent: F }); for (const sx of [-1, 1]) K.box(0.6, 3.6, 0.35, stone, sx * (W / 2 + 0.3), 0, 0.1, { parent: F });
  K.box(W - 0.2, 0.5, 0.25, K.std({ color: '#3A3E42', roughness: 0.6 }), 0, 0, 0.12, { parent: F });
  K.box(W - 0.2, 2.6, 0.03, gm, 0.6, 0.5, 0.1, { parent: F, shadow: false });
  for (let i = 0; i <= 5; i++) K.box(0.08, 2.6, 0.12, alu, -W / 2 + 0.1 + i * ((W - 0.2) / 5), 0.5, 0.15, { parent: F, shadow: false });
  K.box(W - 0.2, 0.08, 0.12, alu, 0, 3.08, 0.15, { parent: F, shadow: false });
  // (the door: a glass leaf in its aluminium frame with the push bar, the hours on the glass)
  { const dx = -W / 2 + 1.4; K.box(1.15, 2.6, 0.12, alu, dx, 0, 0.15, { parent: F }); K.box(1.0, 2.45, 0.03, gm, dx, 0.05, 0.22, { parent: F, shadow: false }); K.box(0.8, 0.05, 0.07, M.steel, dx, 1.02, 0.27, { parent: F });
    K.box(0.34, 0.16, 0.004, K.std({ map: K.tex(signTex(['OPEN 8 AM - 10 PM', 'WALK-INS WELCOME'], { w: 512, h: 240, bg: '#FFFFFF', fg: '#1A3A5A', font: '800 46px Arial', sub: '700 36px Arial' })), roughness: 0.6 }), dx, 1.5, 0.24, { parent: F, shadow: false }); }
  // (the sign over the storefront in plain letters, lit at its face; a small blade sign with a plain cross-free mark)
  { const st = signTex(['POST STREET CLINIC', 'URGENT CARE · WALK-INS'], { w: 1536, h: 220, bg: '#F4F6F6', fg: '#1A4A6A', font: '900 112px Arial', sub: '700 56px Arial' }), t = K.tex(st);
    K.box(W - 1.0, 0.7, 0.06, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: night ? 0.7 : 0.15, roughness: 0.5 }), 0, 3.2, 0.2, { parent: F, shadow: false }); }
  // (the second floor's window, lit: blinds half up, a desk lamp's glow)
  { const [c, x] = canvas(512, 256); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#F8E2B8'); g.addColorStop(1, '#C89A68'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); x.fillStyle = 'rgba(240,236,226,0.95)'; for (let y = 0; y < 100; y += 9) x.fillRect(0, y, 512, 6); x.fillStyle = '#5A4030'; x.fillRect(100, 190, 300, 14); x.fillStyle = '#FFF4D0'; x.beginPath(); x.arc(340, 170, 18, 0, Math.PI * 2); x.fill();
    const t = K.tex(c); K.box(3.0, 1.7, 0.04, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.8, roughness: 0.1 }), 1.5, 4.6, 0.02, { parent: F, shadow: false }); K.box(3.2, 0.12, 0.2, stone, 1.5, 4.5, 0.1, { parent: F }); for (const sx of [-1, 1]) K.box(0.1, 1.8, 0.1, alu, 1.5 + sx * 1.55, 4.55, 0.06, { parent: F, shadow: false }); }
  // the pavement's bench and bike rack (near the kerb, clear of the door's way)
  { const B = K.grp(2.8, 0, 1.0), wood = K.std({ color: '#6A4A30', roughness: 0.7 }); for (let i = 0; i < 4; i++) K.box(1.8, 0.04, 0.09, wood, 0, 0.44, -0.18 + i * 0.11, { parent: B }); for (let i = 0; i < 3; i++) K.box(1.8, 0.09, 0.04, wood, 0, 0.6 + i * 0.12, 0.25, { parent: B }); for (const sx of [-0.8, 0.8]) K.box(0.06, 0.44, 0.5, alu, sx, 0, 0, { parent: B }); }
  { const R = K.grp(-1.2, 0, 0.9); for (let i = 0; i < 3; i++) { const u = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 6, 16, Math.PI), M.steel); u.position.set(i * 0.7, 0, 0); u.castShadow = true; R.add(u); } }
  lotBake(K, G);
  return { group: G, K, marks: { door: [-(-W / 2 + 1.4), 0, walk - 1.2], window2: [-1.5, 5.4, walk] } };
}

/* =========================================== Bay Mercy's entrance at Pine & Franklin (hwsr places-2, s3 03) -- */
// Where the Waymo stops for the hospital: a small fictional hospital entrance on the city's building at the kerb: a flat
// canopy on two posts out over the pavement with its downlights, the sliding glass doors lit inside, the plain lettering
// sign (BAY MERCY · EMERGENCY · MAIN ENTRANCE), a striped ambulance bay painted in the kerb lane. Frame as the kerb's
export function buildHospitalEntrance({ night = false, seed = 4901, walk = 4.0 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-hospital-entrance'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, F = K.grp(0, 0, walk - 0.02, PI), wall = K.std({ color: '#E4E2DA', roughness: 0.8 }), alu = K.std({ color: '#B8BCC0', roughness: 0.35, metalness: 0.7 });
  const inside = (() => { const [c, x] = canvas(512, 256); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#F4F8F6'); g.addColorStop(1, '#A8B4B0'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); x.fillStyle = '#FFFFFF'; for (let i = 0; i < 4; i++) x.fillRect(40 + i * 120, 8, 80, 8); x.fillStyle = '#2E6A7A'; x.fillRect(300, 120, 180, 70); x.fillStyle = '#5A7A8A'; for (let i = 0; i < 6; i++) x.fillRect(30 + i * 40, 170, 30, 40); return K.tex(c); })();
  K.box(12, 4.2, 0.2, wall, 0, 0, -0.12, { parent: F });
  K.box(3.6, 2.6, 0.03, K.std({ map: inside, emissive: '#FFFFFF', emissiveMap: inside, emissiveIntensity: night ? 1.0 : 0.6, roughness: 0.08 }), 0, 0, 0.0, { parent: F, shadow: false });
  for (const sx of [-1.8, -0.02, 0.02, 1.8]) K.box(0.07, 2.6, 0.1, alu, sx, 0, 0.04, { parent: F }); K.box(3.7, 0.25, 0.14, alu, 0, 2.6, 0.04, { parent: F });
  // (the canopy over the pavement: its slab, the posts at the kerb, downlights under it; the sign on its face)
  const cD = Math.max(2.4, walk - 0.6); K.box(6.0, 0.35, cD, K.std({ color: '#F2F2EE', roughness: 0.6 }), 0, 3.3, cD / 2, { parent: F }); for (const sx of [-2.7, 2.7]) K.cyl(0.08, 0.08, 3.3, alu, sx, 0, cD - 0.2, { parent: F, seg: 12 });
  const dl = K.std({ color: '#FFFFFF', emissive: '#F0F6FF', emissiveIntensity: night ? 3 : 1.4 }); for (let i = 0; i < 4; i++) K.cyl(0.08, 0.08, 0.02, dl, -1.8 + i * 1.2, 3.28, cD * 0.5, { parent: F, seg: 12, shadow: false });
  K.box(5.6, 0.32, 0.03, K.std({ map: K.tex(signTex(['BAY MERCY · EMERGENCY · MAIN ENTRANCE'], { w: 2048, h: 128, bg: '#F2F2EE', fg: '#1E5A6A', font: '800 80px Arial' })), emissive: '#FFFFFF', emissiveIntensity: night ? 0.5 : 0.05, roughness: 0.5 }), 0, 3.32, cD + 0.02, { parent: F, shadow: false });
  // (the ambulance bay in the kerb lane: its yellow hatching and words, in the road (z < 0))
  { const [c, x] = canvas(1024, 256); x.clearRect(0, 0, 1024, 256); x.strokeStyle = 'rgba(232,200,40,0.9)'; x.lineWidth = 10; x.strokeRect(8, 8, 1008, 240); for (let i = -256; i < 1024; i += 64) { x.beginPath(); x.moveTo(i, 248); x.lineTo(i + 200, 8); x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,0)'; const t = K.tex(c); const p = drapePlane(K, 10, 2.4, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.8 }), -9, -1.4, 0.03); void p; }
  lotBake(K, G);
  return { group: G, K, marks: { door: [0, 0, walk - 1.0], kerb: [0, 0, -1.3] } };
}

// (hwsr places-3, Act III) Auntie's Auto Body under I-280 at 16th St (Mission 11's fight, the rain, Ruiz's stop; M12's start):
// a low shop on its own lot, the frame as the others (x along the street, z from the kerb away from the road). Its front
// 9 m back from the kerb behind a wet concrete apron (puddles, oil stains), the facade ribbed metal over a brick plinth,
// two roll-up doors: door A raised 2.6 m on the lit bay (walk-in: its own walls, floor and ceiling, 6 m deep, fluorescent
// tubes, a car in grey primer up on stands, the red tool chest, the masking-paper roll, a bench), door B down to 1.2 m with
// the shop's light spilling out under it; the painted sign (an invented name, PLACES.md); the side yard's chain-link with
// stacked tyres and a car under a cover; a sodium lamp over the kerb. deck: an overhead freeway span and its columns,
// when the city's own deck is not over the lot (the runner says). marks (frame [x, y, z]): bayCentre (3 m inside door A),
// apron (5 m outside it), thugCar (nose out, 8 m left of door A), ruizStop (10 m from the apron toward the street),
// coupeDoor (the kerb lane at door A), doorA, doorB
export function buildBodyShop({ night = true, seed = 4401, walk = 3.0, deck = false } = {}) {
  const G = new THREE.Group(); G.name = 'hw-body-shop'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), FZ = 9, BZ = 19, H = 5.2, AX = -3.5, AW = 3.4, AH = 2.6, BX = 3.0, BW = 3.0, BH = 1.2, IX0 = -6.4, IX1 = -0.6, IZ1 = FZ + 6.3;
  // (the skin: ribbed metal painted a faded cream, rust at the foot; the plinth's brick)
  const [c, x] = canvas(512, 512); x.fillStyle = '#C8BEA8'; x.fillRect(0, 0, 512, 512);
  for (let px = 0; px < 512; px += 24) { x.fillStyle = 'rgba(110,100,84,0.45)'; x.fillRect(px, 0, 3, 512); x.fillStyle = 'rgba(255,250,236,0.5)'; x.fillRect(px + 4, 0, 2, 512); }
  for (let i = 0; i < 50; i++) { x.fillStyle = `rgba(120,70,40,${0.05 + r() * 0.12})`; x.fillRect(r() * 512, 280 + r() * 220, 2 + r() * 5, 20 + r() * 90); }
  const skin = K.tex(c); skin.wrapS = skin.wrapT = THREE.RepeatWrapping; skin.repeat.set(6, 1);
  const wallM = K.std({ map: skin, roughness: 0.6, metalness: 0.25 }), brick = K.surf(SURF.brick('#7A4A3A', seed + 1), [3, 1], { roughness: 0.85 });
  const dark = K.std({ color: '#5A5650', roughness: 0.85 });
  // the building's mass round the two bays (boxes: its left, its middle and right, behind each bay, the roof)
  K.box(10 + IX0, H, BZ - FZ, wallM, (-10 + IX0) / 2, 0, (FZ + BZ) / 2);
  K.box(BX - BW / 2 - IX1, H, BZ - FZ, wallM, (IX1 + BX - BW / 2) / 2, 0, (FZ + BZ) / 2);
  K.box(10 - (BX + BW / 2), H, BZ - FZ, wallM, (10 + BX + BW / 2) / 2, 0, (FZ + BZ) / 2);
  K.box(IX1 - IX0, H, BZ - IZ1, dark, (IX0 + IX1) / 2, 0, (IZ1 + BZ) / 2);
  K.box(BW, H, BZ - (FZ + 2.4), dark, BX, 0, (FZ + 2.4 + BZ) / 2);
  K.box(IX1 - IX0, H - 4.0, 0.3, wallM, (IX0 + IX1) / 2, 4.0, FZ + 0.15); K.box(BW, H - BH - 2.0, 0.3, wallM, BX, BH + 2.0, FZ + 0.15);
  K.box(IX1 - IX0 - AW, 4.0, 0.3, wallM, (IX0 + (AX - AW / 2)) / 2 + 0.0, 0, FZ + 0.15); K.box(IX1 - (AX + AW / 2), 4.0, 0.3, wallM, (IX1 + AX + AW / 2) / 2, 0, FZ + 0.15);
  K.box(AW, 4.0 - AH, 0.3, wallM, AX, AH, FZ + 0.15);
  K.box(20.4, 0.35, BZ - FZ + 0.4, K.std({ color: '#6A6862', roughness: 0.6, metalness: 0.3 }), 0, H, (FZ + BZ) / 2);
  // (the brick plinth along the front, either side of the doors; the parapet's cap)
  for (const [x0, x1] of [[-10, AX - AW / 2], [AX + AW / 2, BX - BW / 2], [BX + BW / 2, 10]]) K.box(x1 - x0, 0.9, 0.06, brick, (x0 + x1) / 2, 0, FZ - 0.03);
  // door A raised: the coil in its hood over the opening, the guides
  K.box(AW + 0.3, 0.5, 0.45, K.std({ color: '#8A8E90', roughness: 0.45, metalness: 0.6 }), AX, AH, FZ - 0.1); for (const s of [-1, 1]) K.box(0.1, AH, 0.14, M.steel, AX + s * (AW / 2 + 0.05), 0, FZ - 0.02);
  // door B down to 1.2 m: its slats, the bottom bar
  { const [c2, x2] = canvas(256, 256); x2.fillStyle = '#A8ACAE'; x2.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { x2.fillStyle = 'rgba(60,64,66,0.7)'; x2.fillRect(0, y, 256, 3); x2.fillStyle = 'rgba(255,255,255,0.4)'; x2.fillRect(0, y + 4, 256, 2); }
    for (let i = 0; i < 30; i++) { x2.fillStyle = `rgba(110,80,50,${0.08 + r() * 0.1})`; x2.fillRect(r() * 256, 150 + r() * 100, 3, 10 + r() * 40); }
    const t2 = K.tex(c2); t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(1, 1.5);
    K.box(BW, 2.0, 0.06, K.std({ map: t2, roughness: 0.45, metalness: 0.5 }), BX, BH, FZ - 0.02); K.box(BW, 0.07, 0.1, M.steel, BX, BH - 0.02, FZ - 0.03);
    for (const s of [-1, 1]) K.box(0.1, BH + 2.0, 0.14, M.steel, BX + s * (BW / 2 + 0.05), 0, FZ - 0.02);
    // (behind it: the shop's floor lit, a wall of light 2.4 m in, so the gap under the door glows and is never a void)
    K.box(BW, 0.02, 2.4, K.std({ color: '#7A7870', emissive: '#F2EEDC', emissiveIntensity: night ? 0.55 : 0.2, roughness: 0.6 }), BX, 0.0, FZ + 1.2, { shadow: false });
    K.box(BW, BH + 0.4, 0.05, K.std({ color: '#C8C4B8', emissive: '#F4F0E0', emissiveIntensity: night ? 0.75 : 0.25, roughness: 0.8 }), BX, 0, FZ + 2.35, { shadow: false }); }
  // the bay behind door A: its floor, walls, ceiling, the tubes; the car in primer on its stands, the tool chest, the
  // masking paper, a bench along the back with a vice, a compressor
  { const fl = K.std({ color: '#7E7C76', roughness: 0.45, metalness: 0.1 }), iw = K.std({ color: '#D8D6CE', roughness: 0.85 });
    K.box(IX1 - IX0, 0.02, IZ1 - FZ, fl, (IX0 + IX1) / 2, 0, (FZ + IZ1) / 2, { shadow: false });
    K.box(0.2, 4.0, IZ1 - FZ, iw, IX0 + 0.1, 0, (FZ + IZ1) / 2); K.box(0.2, 4.0, IZ1 - FZ, iw, IX1 - 0.1, 0, (FZ + IZ1) / 2); K.box(IX1 - IX0, 4.0, 0.2, iw, (IX0 + IX1) / 2, 0, IZ1 - 0.1);
    K.box(IX1 - IX0, 0.1, IZ1 - FZ, K.std({ color: '#B8B6AE', roughness: 0.8 }), (IX0 + IX1) / 2, 3.95, (FZ + IZ1) / 2);
    const tube = K.std({ color: '#FFFFFF', emissive: '#F0F4FF', emissiveIntensity: night ? 2.4 : 1.6 });
    for (const tx of [AX - 1.4, AX, AX + 1.4]) { K.box(0.22, 0.06, 2.6, K.std({ color: '#B8BCC0', roughness: 0.4, metalness: 0.5 }), tx, 3.86, FZ + 3.2, { shadow: false }); K.box(0.14, 0.04, 2.5, tube, tx, 3.82, FZ + 3.2, { shadow: false }); }
    // (the car in grey primer up on four stands, its wheels off and leaning on the wall, its windows masked in paper)
    const C = K.grp(AX + 0.2, 0.38, FZ + 3.4, 0.04), pr = K.std({ color: '#8C8E8A', roughness: 0.85 }), pap = K.std({ color: '#C8B48A', roughness: 0.95 });
    K.box(1.78, 0.62, 4.3, pr, 0, 0.12, 0, { parent: C, r: 0.12 }); K.box(1.56, 0.5, 2.1, pr, 0, 0.74, -0.2, { parent: C, r: 0.1 });
    K.box(1.5, 0.44, 0.02, pap, 0, 0.77, 0.86, { parent: C, shadow: false }).rotation.x = -0.5; for (const sx of [-1, 1]) K.box(0.02, 0.4, 1.9, pap, sx * 0.79, 0.79, -0.2, { parent: C, shadow: false });
    for (const sx of [-1, 1]) for (const sz of [-1.3, 1.3]) { K.cyl(0.05, 0.12, 0.5, K.std({ color: '#B8221A', roughness: 0.5, metalness: 0.4 }), AX + 0.2 + sx * 0.7, 0, FZ + 3.4 + sz, { seg: 8 }); K.cyl(0.24, 0.24, 0.2, K.std({ color: '#1A1A1A', roughness: 0.7 }), AX + 0.2 + sx * 0.89, 0.62, FZ + 3.4 + sz, { rz: PI / 2, seg: 14 }); }
    for (let i = 0; i < 2; i++) { const t = K.cyl(0.33, 0.33, 0.22, K.std({ color: '#161616', roughness: 0.8 }), IX1 - 0.32, 0.33, FZ + 1.2 + i * 0.5, { rz: PI / 2 + 0.25, seg: 16 }); void t; }
    const red = K.std({ color: '#B8221A', roughness: 0.35, metalness: 0.4 }); K.box(0.55, 1.05, 1.2, red, IX0 + 0.5, 0, FZ + 1.6); for (let i = 0; i < 5; i++) K.box(0.01, 0.01, 1.1, M.black, IX0 + 0.78, 0.2 + i * 0.17, FZ + 1.6, { shadow: false });
    K.box(0.6, 0.9, 2.4, K.std({ color: '#6A5A44', roughness: 0.8 }), IX0 + 0.5, 0, FZ + 4.4); K.box(0.15, 0.15, 0.2, M.steel, IX0 + 0.55, 0.9, FZ + 4.0);
    K.cyl(0.08, 0.08, 0.9, K.std({ color: '#C8B48A', roughness: 0.9 }), IX1 - 0.5, 1.0, FZ + 4.8, { rx: PI / 2, seg: 14 }); for (const s of [-1, 1]) K.box(0.04, 1.0, 0.04, M.steel, IX1 - 0.5, 0, FZ + 4.8 + s * 0.48);
    K.cyl(0.25, 0.25, 0.8, K.std({ color: '#2A5A9A', roughness: 0.4, metalness: 0.4 }), IX1 - 0.5, 0, IZ1 - 0.6, { seg: 16 });
    const nt = signTex(['NO SMOKING', 'PAINT BOOTH IN USE'], { w: 512, h: 256, bg: '#F4F2EC', fg: '#B0181C', font: '900 64px Arial', sub: '700 34px Arial', border: '#B0181C' });
    K.box(0.9, 0.45, 0.02, K.std({ map: K.tex(nt), roughness: 0.5 }), AX, 2.4, IZ1 - 0.21, { shadow: false, ry: PI }); }
  // the painted sign over the doors (an invented name, plain lettering), a small office door and window at the right
  { const st = signTex(["AUNTIE'S AUTO BODY", 'COLLISION · PAINT · FRAME'], { w: 2048, h: 320, bg: '#E8DCC0', fg: '#8A1A14', font: '900 150px Arial', sub: '700 64px Arial' });
    K.box(9.0, 1.4, 0.05, K.std({ map: K.tex(st), roughness: 0.6 }), -0.4, 3.4, FZ - 0.05, { shadow: false, ry: PI });
    const O = K.grp(7.6, 0, FZ, PI); steelDoor(K, 0, 0, O, { col: '#2A4A6A', handle: true, glass: true });
    K.box(1.6, 1.0, 0.04, K.std({ color: '#2A3036', emissive: '#E8DCB8', emissiveIntensity: night ? 0.5 : 0.1, roughness: 0.15, metalness: 0.3 }), 5.6, 1.1, FZ - 0.03, { shadow: false });
    wallPack(K, 0, 2.9, K.grp(AX - AW / 2 - 0.8, 0, FZ, PI), { lit: night }); wallPack(K, 0, 2.9, K.grp(BX + BW / 2 + 0.8, 0, FZ, PI), { lit: night }); }
  // the apron: wet concrete from the kerb to the front, its joints, oil stains, puddles that hold the lights
  { const [c3, x3] = canvas(1024, 1024); x3.fillStyle = '#6E6C68'; x3.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 9000; i++) { x3.fillStyle = `rgba(${r() < 0.5 ? '40,38,36' : '150,146,140'},${0.05 + r() * 0.08})`; x3.fillRect(r() * 1024, r() * 1024, 2, 2); }
    x3.strokeStyle = 'rgba(30,28,26,0.5)'; x3.lineWidth = 3; for (let p = 0; p <= 1024; p += 171) { x3.beginPath(); x3.moveTo(p, 0); x3.lineTo(p, 1024); x3.stroke(); x3.beginPath(); x3.moveTo(0, p); x3.lineTo(1024, p); x3.stroke(); }
    for (let i = 0; i < 10; i++) { const gr = x3.createRadialGradient(0, 0, 1, 0, 0, 60); gr.addColorStop(0, 'rgba(20,18,16,0.5)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); x3.save(); x3.translate(r() * 1024, r() * 1024); x3.fillStyle = gr; x3.beginPath(); x3.arc(0, 0, 60, 0, 2 * PI); x3.fill(); x3.restore(); }
    const t3 = K.tex(c3); t3.wrapS = t3.wrapT = THREE.RepeatWrapping; t3.repeat.set(5, 2);
    const wet = K.std({ map: t3, roughness: 0.32, metalness: 0.15 }); drapePlane(K, 32, FZ - 0.4, wet, 2, (FZ - 0.4) / 2 + 0.3, 0.04);
    const pud = K.std({ color: '#1A1C20', roughness: 0.03, metalness: 0.5 }); for (const [px, pz, pw, pd] of [[AX + 0.6, 3.2, 2.6, 1.6], [-8.5, 5.6, 1.8, 1.2], [5.6, 2.2, 2.2, 1.0]]) drapePlane(K, pw, pd, pud, px, pz, 0.055); }
  // the side yard to the right: chain-link along the front and round, stacked tyres, a car under a cover
  fence(K, [10.2, 1.0], [21, 1.0]); fence(K, [21, 1.0], [21, 18]); fence(K, [21, 18], [10.2, 18]);
  { const ty = []; for (const [tx, tz, n] of [[12.0, 3.0, 5], [12.8, 3.4, 3], [13.2, 2.6, 4], [19.8, 6.0, 6], [19.6, 7.0, 2]]) for (let k = 0; k < n; k++) ty.push([tx + (r() - 0.5) * 0.06, 0.11 + k * 0.22, tz + (r() - 0.5) * 0.06, 1, 1, 1, r()]);
    const tg = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16, 1, false); many(K, tg, K.std({ color: '#161616', roughness: 0.82 }), ty);
    K.prop('covered-car', 16.0, 0, 11.0, { ry: 0.1 });
    drapePlane(K, 10.8, 17, K.std({ color: '#5A5650', roughness: 0.7 }), 15.6, 9.5, 0.03); }
  // the sodium lamp over the kerb at the left, its head lit orange; the light itself (a point light, not baked)
  { const pole = K.std({ color: '#5A5E62', roughness: 0.5, metalness: 0.6 }); K.cyl(0.09, 0.12, 7.6, pole, -10.5, 0, 1.0, { seg: 10 }); const arm = K.box(0.08, 0.08, 2.4, pole, -10.5, 7.5, -0.1); void arm;
    K.box(0.36, 0.14, 0.7, K.std({ color: '#3A3E42', roughness: 0.5 }), -10.5, 7.4, -1.2); K.box(0.3, 0.03, 0.6, K.std({ color: '#FFB060', emissive: '#FF9A3A', emissiveIntensity: night ? 3.0 : 0.2 }), -10.5, 7.38, -1.2, { shadow: false }); }
  // (an overhead span of the freeway and its columns, when the runner says the city's deck is not over the lot)
  if (deck) { const conc = K.std({ color: '#8A8880', roughness: 0.9 }), dk = K.std({ color: '#4A4844', roughness: 0.9 });
    K.box(70, 1.6, 16, conc, 0, 11.5, 6); K.box(70, 0.9, 0.5, dk, 0, 13.1, -1.8); K.box(70, 0.9, 0.5, dk, 0, 13.1, 13.8);
    for (const cx of [-24, 24]) for (const cz of [-3.5, 15.5]) K.cyl(0.9, 0.9, 11.5, conc, cx, 0, cz, { seg: 14 });
    for (const cx of [-24, 24]) K.box(1.6, 1.2, 20, conc, cx, 10.3, 6); }
  lotBake(K, G);
  // (the lights: one sodium over the kerb, the bay's white; added after the bake)
  { const s = new THREE.PointLight('#FFA850', night ? 60 : 0, 24, 2); s.position.set(-10.5, 7.0, -1.0); G.add(s);
    const b = new THREE.PointLight('#F0F4FF', night ? 40 : 15, 14, 2); b.position.set(AX, 3.5, FZ + 3.0); G.add(b);
    const o = new THREE.PointLight('#FFE8C0', night ? 10 : 0, 6, 2); o.position.set(BX, 0.5, FZ - 0.8); G.add(o); }
  const marks = { bayCentre: [AX, 0, FZ + 3], apron: [AX, 0, FZ - 5], thugCar: [AX - 8, 0, FZ - 4.5], ruizStop: [AX, 0, FZ - 15], coupeDoor: [AX, 0, -1.3], doorA: [AX, 1.3, FZ], doorB: [BX, 0.6, FZ] };
  return { group: G, K, marks, front: FZ };
}

// (hwsr places-3, Act III) The water's edge by the cold storage (M13's finale): a timber pier end over the bay, the frame
// as the others but its z running out over the water from the edge (0 at the last dry ground): weathered planks with gaps
// and a wet sheen, laid on the land to the edge and 1.5 m past it on stringers and piles, a low timber cap at the sides and NONE at the very end (the gun goes into the
// Bay), four mooring bollards, coiled rope, a lamp post lit at dusk, stacked pallets for cover; dock gantry crane
// silhouettes far out to the east/south (flat black lattice cards, one material). marks: edge (the deck's end), doug (3 m
// inland), jake (edge - 1 m), car (by the deck's root), parkDana (6 m behind jake)
export function buildPierEnd({ night = false, seed = 4901, len = 14, wid = 10, flood = false } = {}) {
  const G = new THREE.Group(); G.name = 'hw-pier-end'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), DY = 0.07, OV = 1.5;
  const [c, x] = canvas(1024, 256); x.fillStyle = '#6A5A48'; x.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 8; i++) { const y = i * 32; x.fillStyle = `rgb(${96 + r() * 30},${84 + r() * 24},${66 + r() * 20})`; x.fillRect(0, y + 2, 1024, 28); for (let g = 0; g < 30; g++) { x.strokeStyle = `rgba(40,30,20,${0.1 + r() * 0.15})`; x.beginPath(); const gx = r() * 1024; x.moveTo(gx, y + 4 + r() * 22); x.lineTo(gx + 60 + r() * 200, y + 4 + r() * 22); x.stroke(); } x.fillStyle = 'rgba(10,8,6,0.9)'; x.fillRect(0, y, 1024, 3); for (let k = 0; k < 6; k++) { x.fillStyle = '#2A2620'; x.fillRect(r() * 1024, y + 8 + r() * 14, 4, 4); } }
  const t = K.tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wid / 4, len / 1.0);
  // (r59, flood: the graded climax's deck weathered and dull, so it never reads as a wet brown sheet under the sunset)
  const planks = K.std({ map: t, roughness: flood ? 0.82 : 0.38, metalness: 0.05, ...(flood ? { color: '#5A5A5A' } : {}) }), timber = K.std({ color: '#4A3E30', roughness: 0.8 }), pile = K.std({ color: '#2E2820', roughness: 0.9 });
  // (the frame's z: 0 at the last dry ground, the water from about +0.75; the deck laid on the land from -len to 0 (draped
  // on the city's ground) and run out OV m past it over the water on stringers and piles)
  drapePlane(K, wid, len, planks, 0, -len / 2, DY);
  K.box(wid, 0.12, OV, planks, 0, DY - 0.12, OV / 2);
  for (const sx of [-1, -0.33, 0.33, 1]) K.box(0.25, 0.35, OV + 0.6, timber, sx * (wid / 2 - 0.2), DY - 0.47, OV / 2 - 0.3);
  K.box(wid, 0.4, 0.3, timber, 0, DY - 0.52, OV - 0.15);
  { const pl = []; for (const sx of [-1, -0.33, 0.33, 1]) pl.push([sx * (wid / 2 - 0.2), -2.4, OV - 0.3, 0.36, 5.0, 0.36]); many(K, new THREE.CylinderGeometry(0.5, 0.5, 1, 10), pile, pl); }
  // the cap: a timber kerb down both sides, stopping 1.5 m short of the end (the end is open water)
  for (const s of [-1, 1]) K.box(0.25, 0.22, len - 1.5, timber, s * (wid / 2 - 0.12), DY, -len + (len - 1.5) / 2);
  // bollards, coiled rope, pallets, the lamp
  { const bm = K.std({ color: '#2A2C2E', roughness: 0.5, metalness: 0.6 }); for (const [bx, bz] of [[-wid / 2 + 0.6, -len + 3.5], [wid / 2 - 0.6, -len + 3.5], [-wid / 2 + 0.6, -0.4], [wid / 2 - 0.6, -0.4]]) { K.cyl(0.16, 0.2, 0.5, bm, bx, DY, bz, { seg: 12 }); K.cyl(0.24, 0.24, 0.08, bm, bx, DY + 0.48, bz, { seg: 12 }); }
    const rope = K.std({ color: '#B8A27A', roughness: 0.95 }); for (let k = 0; k < 4; k++) { const tr = new THREE.Mesh(new THREE.TorusGeometry(0.32 - k * 0.04, 0.03, 6, 24), rope); tr.rotation.x = PI / 2; tr.position.set(wid / 2 - 1.4, DY + 0.03 + k * 0.05, -2.2); G.add(tr); }
    const pal = []; for (const [px, pz, n] of [[-wid / 2 + 1.4, -len + 6.0, 5], [-wid / 2 + 1.3, -len + 7.3, 3], [wid / 2 - 1.5, -len + 5.4, 4]]) for (let k = 0; k < n; k++) pal.push([px, DY + 0.07 + k * 0.15, pz, 1.2, 0.14, 1.0, (r() - 0.5) * 0.15, '#9A7A50']); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), pal);
    K.cyl(0.07, 0.09, 4.6, K.std({ color: '#3A3E42', roughness: 0.5, metalness: 0.6 }), -wid / 2 + 0.5, DY, -len + 1.2, { seg: 8 }); K.box(0.4, 0.22, 0.4, K.std({ color: '#2A2C2E', roughness: 0.5 }), -wid / 2 + 0.5, DY + 4.6, -len + 1.2);
    K.box(0.32, 0.03, 0.32, K.std({ color: '#FFE0B0', emissive: '#FFC880', emissiveIntensity: night ? 2.6 : 0.3 }), -wid / 2 + 0.5, DY + 4.58, -len + 1.2, { shadow: false }); }
  // the cranes on the far skyline: black lattice cards (one canvas, alpha), stood across the water to the east and south
  { const [cc, cx] = canvas(256, 256); cx.clearRect(0, 0, 256, 256); cx.strokeStyle = '#0C0E12'; cx.fillStyle = '#0C0E12'; cx.lineWidth = 5;
    for (const lx of [60, 150]) { cx.beginPath(); cx.moveTo(lx, 256); cx.lineTo(lx, 70); cx.stroke(); } for (let y = 90; y < 256; y += 34) { cx.beginPath(); cx.moveTo(60, y); cx.lineTo(150, y + 34); cx.moveTo(150, y); cx.lineTo(60, y + 34); cx.stroke(); }
    cx.fillRect(0, 62, 256, 14); cx.fillRect(110, 40, 50, 24); cx.lineWidth = 3; for (let lx = 0; lx < 256; lx += 18) { cx.beginPath(); cx.moveTo(lx, 62); cx.lineTo(lx + 9, 50); cx.lineTo(lx + 18, 62); cx.stroke(); } cx.beginPath(); cx.moveTo(0, 50); cx.lineTo(256, 50); cx.stroke();
    const cm = new THREE.MeshBasicMaterial({ map: K.tex(cc), transparent: true, alphaTest: 0.4, color: night ? '#6A7080' : '#FFFFFF', fog: false, side: THREE.DoubleSide });
    for (const [gx, gz, s, ry] of [[-60, 420, 60, 0.2], [30, 470, 70, -0.1], [130, 400, 55, -0.5]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), cm); p.position.set(gx, s / 2 - 4, gz); p.rotation.y = PI + ry; p.userData.keep = true; G.add(p); } }
  lotBake(K, G);
  if (night) { const l = new THREE.PointLight('#FFC880', 30, 16, 2); l.position.set(-wid / 2 + 0.6, DY + 4.4, -len + 1.4); G.add(l); }
  const E = -0.3;
  // (r59, Goonstown's climax (flood: a world in the cutscene grade): a dock floodlight on a second, taller pole at the
  // land end, a cold metal-halide white thrown down the deck onto the two men at the edge, against the orange of the dusk
  // and the dark of the Bay: their faces keyed from the land side, long shadows run out toward the water, the planks'
  // wet sheen lit. Its head a bright white box, so the lamp the light comes from is in the frame without blowing it out)
  if (flood) {
    const fx = wid / 2 - 0.5, fz = -len + 2.2, fy = DY + 6.2;
    K.cyl(0.08, 0.11, 6.2, K.std({ color: '#3A3E42', roughness: 0.5, metalness: 0.6 }), fx, DY, fz, { seg: 8 });
    K.box(0.7, 0.32, 0.22, K.std({ color: '#1E2022', roughness: 0.5, metalness: 0.5 }), fx - 0.1, fy, fz + 0.12);
    K.box(0.6, 0.24, 0.02, K.std({ color: '#F4F8FF', emissive: '#EEF4FF', emissiveIntensity: 2.2 }), fx - 0.1, fy - 0.02, fz + 0.24, { shadow: false });
    const sp = new THREE.SpotLight('#E4ECFF', 900, 34, 0.42, 0.65, 2); sp.position.set(fx - 0.1, fy - 0.1, fz + 0.3); sp.target.position.set(0.6, DY + 1.0, E - 2); sp.castShadow = false;
    G.add(sp, sp.target);
    // (its beam in the haze: a faint additive cone from the head to the men, brightest at the lamp, gone at the deck; never
    // a ray's target, no shadow, no fog of its own)
    { const from = sp.position.clone(), to = sp.target.position.clone(), L = from.distanceTo(to), R = Math.tan(0.3) * L;
      const [bc, bx] = canvas(8, 256); const bg = bx.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, 'rgba(255,255,255,1)'); bg.addColorStop(1, 'rgba(255,255,255,0)'); bx.fillStyle = bg; bx.fillRect(0, 0, 8, 256);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(R, L, 32, 1, true).translate(0, -L / 2, 0), new THREE.MeshBasicMaterial({ color: '#BFD0FF', map: K.tex(bc), transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.copy(from); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()); beam.raycast = () => {}; beam.castShadow = false; beam.userData.keep = true; beam.renderOrder = 4; G.add(beam); }
  }
  return { group: G, K, marks: { edge: [0.6, DY, E], doug: [0.6, DY, E - 3], jake: [0.6, DY, E - 1], car: [-wid / 2 - 2.5, 0, -len + 1.0], parkDana: [0.6, DY, E - 7] }, len, wid, deckY: DY };
}

// (hwsr places-3, Act III) The corner grocery at Valencia & 15th (M14: the midnight run for avocados): a neighbourhood
// grocery's front on the city's ground floor at the pavement's back (walk m from the kerb), lit at 23:05: its window glowing
// on shelves, the invented name on the fascia, OPEN LATE in plain letters, a striped awning over the pavement and under
// it the produce stands (crates of broccoli, avocados, tomatoes, citrus: instanced), a crate for the search, a lamp's
// spill. marks: crate (the search spot in front of the stands), door, stand
export function buildCornerGrocery({ night = true, seed = 4601, walk = 3.4 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-corner-grocery'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), W = 9, fz = walk - 0.05, H = 3.2;
  // the front: a dark green frame round the glass, the bulkhead, the door at the right, the fascia and its name
  const green = K.std({ color: '#1E3A2A', roughness: 0.5, metalness: 0.2 });
  K.box(W, 0.5, 0.25, green, 0, 0, fz - 0.12); K.box(W + 0.2, 0.9, 0.2, green, 0, H - 0.1, fz - 0.1);
  { const [c, x] = canvas(1024, 384); const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, night ? '#F6E6BC' : '#9A9688'); g.addColorStop(1, night ? '#C8A870' : '#4A4840'); x.fillStyle = g; x.fillRect(0, 0, 1024, 384);
    for (let j = 0; j < 4; j++) { const sy = 70 + j * 75; x.fillStyle = '#6A5038'; x.fillRect(0, sy, 1024, 5); for (let i = 0; i < 70; i++) { x.fillStyle = ['#C8321E', '#E8B41E', '#3F7A2E', '#E8E2D4', '#2A5A9A', '#D86A1E'][Math.floor(r() * 6)]; x.fillRect(i * 15 + r() * 4, sy - 22 - r() * 14, 11, 22 + r() * 14); } }
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 0, 1024, 40);
    const t = K.tex(c); K.box(W - 2.0, 2.0, 0.03, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: night ? 0.75 : 0.15, roughness: 0.15 }), -0.9, 0.5, fz - 0.05, { shadow: false }); }
  for (const xx of [-W / 2 + 0.05, -0.9 + (W - 2.0) / 2 + 0.05, W / 2 - 0.05]) K.box(0.1, 2.15, 0.14, green, xx, 0.45, fz - 0.03);
  { const [c, x] = canvas(256, 512); x.fillStyle = night ? '#E8D8B0' : '#6A665C'; x.fillRect(0, 0, 256, 512); x.fillStyle = '#7A5A3A'; for (let i = 0; i < 5; i++) x.fillRect(20, 80 + i * 80, 216, 6);
    const t = K.tex(c); K.box(1.0, 2.2, 0.03, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: night ? 0.6 : 0.1, roughness: 0.15 }), W / 2 - 0.65, 0.0, fz - 0.05, { shadow: false }); K.box(0.6, 0.04, 0.05, M.steel, W / 2 - 0.65, 1.05, fz, { shadow: false }); }
  { const st = signTex(['VALENCIA PRODUCE', 'FRUIT · VEGETABLES · GROCERIES'], { w: 2048, h: 300, bg: '#1E3A2A', fg: '#F2E6C0', font: '900 150px Georgia, serif', sub: 'italic 700 60px Georgia, serif' });
    const sm = K.std({ map: K.tex(st), emissive: '#FFFFFF', emissiveMap: K.tex(st), emissiveIntensity: night ? 0.3 : 0.0, roughness: 0.6 }); K.box(W - 0.6, 0.72, 0.03, sm, 0, H - 0.0, fz + 0.01, { shadow: false, ry: PI });
    const ol = signTex(['OPEN LATE'], { w: 512, h: 128, bg: '#141414', fg: '#FFD86A', font: '900 88px Arial' });
    K.box(0.9, 0.24, 0.02, K.std({ map: K.tex(ol), emissive: '#FFFFFF', emissiveMap: K.tex(ol), emissiveIntensity: night ? 1.1 : 0.2, roughness: 0.5 }), -3.2, 2.15, fz - 0.02, { shadow: false, ry: PI }); }
  // the awning: striped canvas sloping out over the stands, its valance, the arms
  { const [c, x] = canvas(512, 128); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#F2EEE2' : '#2E6A3A'; x.fillRect(i * 32, 0, 32, 128); } const t = K.tex(c);
    const am = K.std({ map: t, roughness: 0.85, side: THREE.DoubleSide }); const sl = K.plane(W - 0.4, 1.9, am, 0, 2.55, fz - 0.85, { rx: PI / 2 - 0.4 }); void sl; K.plane(W - 0.4, 0.26, am, 0, 2.05, fz - 1.72, {});
    for (const ex of [-W / 2 + 0.3, W / 2 - 0.3]) { const a = K.box(0.03, 0.03, 1.9, M.steel, ex, 2.4, fz - 0.85); a.rotation.x = 0.4; } }
  // the produce stands under it: tiered slatted stands, crates of broccoli, avocados, tomatoes and citrus, price cards
  const wood = K.std({ color: '#8A6440', roughness: 0.85 }), crates = [], fruit = { broc: [], avo: [], tom: [], cit: [] };
  for (const [sx, kinds] of [[-3.2, ['broc', 'avo', 'tom']], [-0.6, ['cit', 'avo', 'tom']], [2.0, ['broc', 'cit', 'avo']]]) {
    K.box(2.2, 0.7, 0.9, wood, sx, 0, fz - 0.9); K.box(2.2, 0.35, 0.5, wood, sx, 0.7, fz - 0.55);
    kinds.forEach((kd, i) => { const cx = sx - 0.72 + i * 0.72; crates.push([cx, 0.78, fz - 1.05, 0.66, 0.16, 0.5, 0, '#B08A58']);
      for (let k = 0; k < 26; k++) fruit[kd].push([cx + (r() - 0.5) * 0.56, 0.9 + r() * 0.06, fz - 1.05 + (r() - 0.5) * 0.4]); });
    const pc = signTex(['2 FOR $3'], { w: 256, h: 128, bg: '#F6F2E2', fg: '#B0181C', font: '900 56px Arial' }); K.box(0.22, 0.12, 0.005, K.std({ map: K.tex(pc), roughness: 0.8 }), sx + 0.6, 0.95, fz - 1.31, { shadow: false }); }
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.85 }), crates);
  const ball = (list, rad, col, rough, sy = 1) => { if (!list.length) return; const I = new THREE.InstancedMesh(new THREE.SphereGeometry(rad, 10, 8), K.std({ color: col, roughness: rough }), list.length), o = new THREE.Object3D(); list.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.scale.set(1, sy, 1); o.rotation.set(r(), r(), r()); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = true; G.add(I); };
  ball(fruit.broc, 0.065, '#2E5E22', 0.9); ball(fruit.avo, 0.045, '#2A3A1A', 0.55, 1.35); ball(fruit.tom, 0.045, '#C8281A', 0.3); ball(fruit.cit, 0.042, '#E8981E', 0.5);
  // (the search's crate on the pavement in front of the middle stand, a sack on it)
  K.box(0.6, 0.32, 0.42, wood, -0.6, 0, fz - 1.75); K.box(0.4, 0.22, 0.3, K.std({ color: '#B8A070', roughness: 0.95 }), -0.6, 0.32, fz - 1.75, { r: 0.06 });
  lotBake(K, G);
  if (night) { const l = new THREE.PointLight('#FFE0A8', 14, 9, 2); l.position.set(-0.6, 2.2, fz - 1.4); G.add(l); }
  return { group: G, K, marks: { crate: [-0.6, 0, fz - 2.4], stand: [-0.6, 0.9, fz - 1.05], door: [W / 2 - 0.65, 0, fz - 0.6] } };
}

// (hwsr places-3, Act III) City Hall at night for M12's stand-off: on the Polk St pavement in front of the steps, a live
// news truck (a plain white box van, an invented station word only) with its telescoping mast up 9 m into the rain and a
// dish on top, a light on a stand throwing a hard white key on the pavement, cable runs to the truck, two cones, a camera
// on a tripod. marks: danaCar (on the pavement under the light, along the steps), ruizCar (the kerb lane behind it),
// parkMark, jakeMark, truck
export function buildCityHallNight({ night = true, seed = 4501, walk = 4.0 } = {}) {
  const G = new THREE.Group(); G.name = 'hw-city-hall-night'; const K = kit(G, { night }); shareStd(K);
  const M = K.mat, r = rng(seed), wht = K.std({ color: '#EEEEEA', roughness: 0.45, metalness: 0.15 }), dk = K.std({ color: '#26282A', roughness: 0.6 });
  // the truck: parked along the kerb lane at the left, its cab forward (+x), the box with the mast on its roof
  const T = K.grp(-9, 0, -1.3, PI / 2);
  K.box(2.2, 2.4, 4.4, wht, 0, 0.55, -0.6, { parent: T }); K.box(2.15, 1.9, 1.9, wht, 0, 0.55, 2.55, { parent: T, r: 0.12 }); K.box(1.9, 0.7, 0.04, K.std({ color: '#1A2228', roughness: 0.05, metalness: 0.4 }), 0, 1.6, 3.5, { parent: T, shadow: false });
  for (const s of [-1, 1]) for (const zz of [-2.0, 2.4]) K.cyl(0.42, 0.42, 0.3, M.black, s * 0.95, 0.42, zz, { parent: T, rz: PI / 2, seg: 16 });
  { const st = signTex(['CH 9 NEWS', 'LIVE · LOCAL'], { w: 1024, h: 300, bg: '#EEEEEA', fg: '#1E3A8A', font: '900 130px Arial', sub: '700 56px Arial' }); const sm = K.std({ map: K.tex(st), roughness: 0.5 }); for (const s of [-1, 1]) K.box(0.02, 0.9, 3.0, sm, s * 1.112, 1.6, -0.6, { parent: T, shadow: false, ry: s > 0 ? 0 : PI }); }
  // (the mast: three telescoping stages up to 9.5 m, a dish and its feed head at the top)
  { const st = K.std({ color: '#B8BCC0', roughness: 0.35, metalness: 0.8 }); K.cyl(0.13, 0.13, 3.2, st, 0, 2.95, -1.8, { parent: T, seg: 10 }); K.cyl(0.1, 0.1, 3.2, st, 0, 6.1, -1.8, { parent: T, seg: 10 }); K.cyl(0.07, 0.07, 3.0, st, 0, 9.2, -1.8, { parent: T, seg: 10 });
    const D = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 8, 0, 2 * PI, 0, 0.9), K.std({ color: '#E8E8E4', roughness: 0.4, side: THREE.DoubleSide })); D.position.set(0, 12.2, -1.6); D.rotation.x = -PI / 2 + 0.5; T.add(D); K.box(0.2, 0.2, 0.3, dk, 0, 12.1, -1.1, { parent: T });
    K.box(0.06, 0.06, 0.06, K.std({ color: '#FF2A1A', emissive: '#FF2A1A', emissiveIntensity: 3 }), 0, 12.45, -1.8, { parent: T, shadow: false }); }
  // the light on its stand: three legs, the pole, the head lit white, a barn door; the cable to the truck
  const LX = 1.5, LZ = walk - 0.8;
  { const S = K.grp(LX, 0, LZ, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094, leg = K.box(0.03, 0.03, 0.9, dk, Math.sin(a) * 0.38, 0.2, Math.cos(a) * 0.38, { parent: S }); leg.rotation.set(0.45 * Math.cos(a), a, 0); }
    K.cyl(0.025, 0.025, 2.6, dk, 0, 0.2, 0, { parent: S, seg: 8 }); const H = K.grp(0, 2.8, 0, PI, S); H.rotation.x = 0.45; K.box(0.42, 0.42, 0.3, dk, 0, -0.21, 0, { parent: H }); K.box(0.36, 0.36, 0.02, K.std({ color: '#FFFFFF', emissive: '#FFFFFF', emissiveIntensity: 4 }), 0, -0.18, -0.16, { parent: H, shadow: false });
    for (const s of [-1, 1]) K.box(0.02, 0.42, 0.2, dk, s * 0.24, -0.21, -0.22, { parent: H }); }
  { const cm = K.std({ color: '#121212', roughness: 0.7 }); let px = LX, pz = LZ; for (let i = 0; i < 10; i++) { const nx = LX + (-9.5 - LX) * (i + 1) / 10, nz = LZ + (-0.3 - LZ) * (i + 1) / 10 + Math.sin(i * 1.3) * 0.25; const len = Math.hypot(nx - px, nz - pz); const c = K.cyl(0.015, 0.015, len, cm, (px + nx) / 2, 0.02, (pz + nz) / 2, { seg: 5, shadow: false }); c.rotation.set(PI / 2, 0, -Math.atan2(nx - px, nz - pz)); c.position.y = 0.02; px = nx; pz = nz; } }
  // two cones, the camera on its tripod facing the steps' light
  for (const [cx, cz] of [[-5.5, -0.6], [3.8, -0.6]]) { K.cyl(0.02, 0.17, 0.7, K.std({ color: '#FF6A1A', roughness: 0.5 }), cx, 0, cz, { seg: 12 }); K.box(0.36, 0.03, 0.36, K.std({ color: '#FF6A1A', roughness: 0.5 }), cx, 0, cz); K.cyl(0.1, 0.13, 0.12, K.std({ color: '#F2F2EE', roughness: 0.4 }), cx, 0.3, cz, { seg: 12 }); }
  { const C = K.grp(-2.2, 0, walk - 2.4, 0.4); for (let i = 0; i < 3; i++) { const a = i * 2.094, leg = K.box(0.025, 1.4, 0.025, dk, Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3, { parent: C }); leg.rotation.set(-0.2 * Math.cos(a), 0, 0.2 * Math.sin(a)); }
    K.box(0.22, 0.26, 0.5, dk, 0, 1.4, 0, { parent: C }); K.cyl(0.07, 0.08, 0.22, M.black, 0, 1.53, 0.34, { parent: C, rx: PI / 2, seg: 14 }); K.box(0.04, 0.04, 0.04, K.std({ color: '#FF2A1A', emissive: '#FF2A1A', emissiveIntensity: 2.5 }), 0.08, 1.68, 0.2, { parent: C, shadow: false }); }
  lotBake(K, G);
  // (the key on the pavement: a spot from the light's head down onto Dana's car's place; the truck's mast light)
  { const sp = new THREE.SpotLight('#F4F6FF', 120, 22, 0.6, 0.5, 2); sp.position.set(LX, 3.0, LZ); sp.target.position.set(LX - 1.0, 0, LZ - 4.0); G.add(sp); G.add(sp.target); }
  return { group: G, K, marks: { danaCar: [LX - 1.0, 0, LZ - 2.6], ruizCar: [LX - 1.5, 0, -2.0], parkMark: [LX + 1.4, 0, LZ - 1.4], jakeMark: [LX - 2.6, 0, LZ - 1.0], truck: [-9, 0, -1.3] } };
}
