// Mog City story runner: Reyes Market's security recorder, the favour's key prop (Hotel Week, quality loop round 3,
// places). An unbranded 8-channel DVR as a corner shop has one under the counter: a low steel case (its lid's vent slots
// and a plain spec sticker), a front bezel in brushed dark grey with its status lights (PWR green, HDD blue, REC red,
// NET amber, a label under each), the power button and a USB port; at the back the row of eight BNC camera inputs, the
// video outs, the network port, the fan's grille and the 12 V jack. Pulled out of the shop: its power cord cut a third of
// a metre from the jack, the copper showing, and one camera lead cut short. No brand, no logo (loop2-10: a plain black
// box with no panel, LEDs or ports).
//   dvr({ carry, cut, down }) -> Group 'hw-recorder'
//     the case's own frame: its width along x (0.36 m), its height along y (0.055 m), its depth along z (0.30 m), the
//     bezel at +z, the middle at the origin. `down`: the way the cords hang in that frame ([0, -1, 0] on a shelf).
//     carry: true sets it as wardrobe.js heroCarry holds a 'recorder' (thing's frame: +x along his way, +y against his
//     ribs, +z up): the case on its end under his arm like a book, the bezel to the front, the lid outward, the cords
//     hanging from its back; its hand socket, the Object3D named 'grip' (userData.grip: { palm, fingers } in the group's
//     frame), at the bezel's lower corner where his hand cups it
// Drawn in the page, a handful of draws (one mesh per material); nothing fetched.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI = Math.PI;
const W = 0.36, H = 0.055, D = 0.30;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true; return t; }
let TEXS = null;
function textures() {
  if (TEXS) return TEXS;
  // the bezel (1024 x 156 ~ 0.36 x 0.055): brushed dark grey, a darker smoked strip at the left (the IR window), the
  // lights in a row with their labels, the power button's ring, the USB port, a hairline groove round it
  const [b, x] = canvas(1024, 156);
  x.fillStyle = '#34373D'; x.fillRect(0, 0, 1024, 156);
  for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + Math.random() * 0.05})`; x.fillRect(0, Math.random() * 156, 1024, 1); }
  x.strokeStyle = 'rgba(10,10,12,0.9)'; x.lineWidth = 4; x.strokeRect(6, 6, 1012, 144);
  x.fillStyle = '#16171A'; x.fillRect(40, 40, 300, 76); x.fillStyle = 'rgba(120,20,20,0.35)'; x.fillRect(40, 40, 300, 76);
  const g = x.createLinearGradient(40, 40, 40, 116); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(40, 40, 300, 76);
  const LEDS = [['PWR', '#3AFF6A'], ['HDD', '#3A9AFF'], ['REC', '#FF2A1A'], ['NET', '#FFB02A']];
  LEDS.forEach(([t, c], i) => { const cx = 420 + i * 84; x.fillStyle = '#0C0C0E'; x.beginPath(); x.arc(cx, 62, 13, 0, PI * 2); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(cx, 62, 9, 0, PI * 2); x.fill();
    x.fillStyle = '#B8BCC4'; x.font = '700 22px Arial'; x.textAlign = 'center'; x.fillText(t, cx, 112); });
  x.fillStyle = '#0A0A0C'; x.fillRect(780, 52, 70, 28); x.fillStyle = '#2A6ACC'; x.fillRect(788, 58, 54, 9); x.fillStyle = '#B8BCC4'; x.font = '700 20px Arial'; x.textAlign = 'center'; x.fillText('USB', 815, 112);
  x.strokeStyle = '#8A8E96'; x.lineWidth = 5; x.beginPath(); x.arc(950, 70, 30, 0, PI * 2); x.stroke(); x.beginPath(); x.arc(950, 70, 14, -PI * 0.3, PI * 1.3); x.stroke(); x.fillRect(948, 46, 4, 22);
  // (the lights alone, for the bezel's emissive map: lit, the rest black)
  const [e, y] = canvas(1024, 156); y.fillStyle = '#000'; y.fillRect(0, 0, 1024, 156);
  LEDS.forEach(([, c], i) => { if (i === 3) return; const cx = 420 + i * 84; const rg = y.createRadialGradient(cx, 62, 2, cx, 62, 16); rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.35, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = rg; y.fillRect(cx - 18, 44, 36, 36); });
  // the lid (512 x 427 ~ 0.36 x 0.30): the steel's fine grain, two banks of vent slots near the back, the spec sticker
  const [l, z] = canvas(512, 427);
  z.fillStyle = '#26282C'; z.fillRect(0, 0, 512, 427);
  for (let i = 0; i < 900; i++) { z.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + Math.random() * 0.04})`; z.fillRect(Math.random() * 512, Math.random() * 427, 1 + Math.random() * 3, 1); }
  for (const bx of [40, 290]) for (let i = 0; i < 14; i++) { z.fillStyle = '#0B0B0D'; z.fillRect(bx + i * 13, 24, 6, 110); z.fillStyle = 'rgba(255,255,255,0.08)'; z.fillRect(bx + i * 13, 134, 6, 2); }
  z.fillStyle = '#C9CDD2'; z.fillRect(300, 270, 170, 110); z.fillStyle = '#2A2C30'; z.font = '700 15px Arial'; z.fillText('8CH DVR', 312, 292); z.font = '12px Arial';
  ['DC 12V  2A', 'H.264 / H.265', 'S/N 0347-221-58', 'QC PASSED'].forEach((t, i) => z.fillText(t, 312, 312 + i * 15));
  for (let i = 0; i < 34; i++) { z.fillStyle = '#1A1A1A'; z.fillRect(312 + i * 4, 362, i % 3 ? 2 : 1, 12); }
  // the back (1024 x 156): the panel's ports printed where the BNC barrels and the jacks stand; a fan grille
  const [r, w] = canvas(1024, 156);
  w.fillStyle = '#2A2C30'; w.fillRect(0, 0, 1024, 156);
  w.fillStyle = '#0B0B0D'; w.beginPath(); w.arc(80, 78, 52, 0, PI * 2); w.fill(); w.strokeStyle = '#4A4D54'; w.lineWidth = 4; for (const rr of [16, 30, 44]) { w.beginPath(); w.arc(80, 78, rr, 0, PI * 2); w.stroke(); }
  w.fillStyle = '#B8BCC4'; w.font = '700 16px Arial'; w.textAlign = 'center';
  for (let i = 0; i < 8; i++) w.fillText(String(i + 1), 190 + i * 62, 136);
  w.fillText('VIDEO IN', 405, 22);
  [[730, 'HDMI', 54, 20], [800, 'VGA', 60, 26], [875, 'LAN', 38, 34], [950, '12V', 28, 28]].forEach(([px, t, ww, hh]) => { w.fillStyle = '#0A0A0C'; w.fillRect(px - ww / 2, 70 - hh / 2, ww, hh); w.fillStyle = '#B8BCC4'; w.fillText(t, px, 128); });
  TEXS = { bezel: tex(b), leds: tex(e), lid: tex(l), back: tex(r) };
  return TEXS;
}
// (the cord from a point along a sagging curve: from `a`, out `out` m the way of `dir`, then down)
function cord(a, dir, down, len, r, segs = 24) {
  const A = new THREE.Vector3(...a), O = new THREE.Vector3(...dir).normalize(), Dn = new THREE.Vector3(...down).normalize();
  const pts = [A.clone(), A.clone().addScaledVector(O, 0.04), A.clone().addScaledVector(O, 0.09).addScaledVector(Dn, 0.04), A.clone().addScaledVector(O, 0.12).addScaledVector(Dn, len * 0.45), A.clone().addScaledVector(O, 0.1).addScaledVector(Dn, len * 0.8).add(new THREE.Vector3(0.01, 0, 0.02)), A.clone().addScaledVector(O, 0.06).addScaledVector(Dn, len)];
  const curve = new THREE.CatmullRomCurve3(pts);
  return { geo: new THREE.TubeGeometry(curve, segs, r, 6, false), end: pts[pts.length - 1], tan: curve.getTangent(1) };
}
const place = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m); return g; };
export function dvr({ carry = false, cut = carry, down = null } = {}) {
  const T = textures();
  const out = new THREE.Group(); out.name = 'hw-recorder';
  const G = new THREE.Group(); out.add(G);
  const dn = down || (carry ? [-1, 0, 0] : [0, -1, 0]);
  const bins = new Map(); const put = (mat, geo) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(geo); };
  const steel = new THREE.MeshStandardMaterial({ color: '#2A2C30', metalness: 0.55, roughness: 0.42 });
  const lidM = new THREE.MeshStandardMaterial({ map: T.lid, metalness: 0.5, roughness: 0.45 });
  const bezelM = new THREE.MeshStandardMaterial({ map: T.bezel, emissive: '#FFFFFF', emissiveMap: T.leds, emissiveIntensity: 2.2, metalness: 0.45, roughness: 0.35 });
  const backM = new THREE.MeshStandardMaterial({ map: T.back, metalness: 0.4, roughness: 0.5 });
  const nickel = new THREE.MeshStandardMaterial({ color: '#C9C6BC', metalness: 0.9, roughness: 0.28 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#0E0E10', roughness: 0.75 });
  const copper = new THREE.MeshStandardMaterial({ color: '#C8743A', metalness: 0.85, roughness: 0.3 });
  const button = new THREE.MeshStandardMaterial({ color: '#4A4E56', metalness: 0.7, roughness: 0.3 });
  // the case: a rounded steel shell, its lid a plate on top with the vents and the sticker
  put(steel, new RoundedBoxGeometry(W, H, D - 0.016, 2, 0.004));
  put(lidM, place(new THREE.PlaneGeometry(W - 0.01, D - 0.03), 0, H / 2 + 0.0004, -0.004, -PI / 2));
  // the bezel: proud of the case by 8 mm, a hair taller, its face the printed panel
  { const g = new THREE.BoxGeometry(W + 0.004, H + 0.004, 0.012); const uv = g.attributes.uv; // (every face the panel's print; only +z reads)
    put(bezelM, place(g, 0, 0, D / 2 - 0.004)); }
  // (the lights' lenses proud of the panel, a little glow of their own: they catch the eye at the beat's distance)
  { const LX = [420, 504, 588]; LX.forEach((px, i) => { const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: ['#3AFF6A', '#3A9AFF', '#FF2A1A'][i], emissiveIntensity: 3 }); const x = -W / 2 + (px / 1024) * W, y = H / 2 - (62 / 156) * H;
    const ge = place(new THREE.CylinderGeometry(0.0024, 0.0024, 0.003, 10), x, y, D / 2 + 0.0035, PI / 2); put(m, ge); }); }
  put(button, place(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 16), -W / 2 + (950 / 1024) * W, H / 2 - (70 / 156) * H, D / 2 + 0.003, PI / 2));
  // the back: its panel, the eight BNC barrels (a collar, the barrel, the two bayonet pins), the jacks' frames
  put(backM, place(new THREE.PlaneGeometry(W - 0.004, H - 0.004), 0, 0, -D / 2 + 0.0075, 0, PI));
  for (let i = 0; i < 8; i++) { const x = W / 2 - ((190 + i * 62) / 1024) * W, y = -0.002;
    put(nickel, place(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12), x, y, -D / 2 + 0.006, PI / 2));
    put(nickel, place(new THREE.CylinderGeometry(0.0042, 0.0042, 0.012, 12), x, y, -D / 2 - 0.002, PI / 2));
    put(nickel, place(new THREE.BoxGeometry(0.011, 0.0016, 0.0016), x, y, -D / 2 - 0.004)); }
  // (the rubber feet)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(rubber, place(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 12), sx * (W / 2 - 0.03), -H / 2 - 0.002, sz * (D / 2 - 0.04)));
  // the cords: the power cord from the 12 V jack, and one camera lead from input 1; cut (the favour: pulled from the shop,
  // the copper showing at the ends) or running away down behind the shelf
  const jack = [W / 2 - (950 / 1024) * W, -0.001, -D / 2 - 0.004], bnc1 = [W / 2 - (190 / 1024) * W, -0.002, -D / 2 - 0.008];
  { const c1 = cord(jack, [0, 0, -1], dn, cut ? 0.34 : 0.5, 0.0032); put(rubber, c1.geo); put(rubber, place(new THREE.CylinderGeometry(0.0055, 0.0055, 0.022, 10), jack[0], jack[1], jack[2] - 0.011, PI / 2));
    const c2 = cord(bnc1, [0, 0, -1], dn, cut ? 0.16 : 0.5, 0.0028); put(rubber, c2.geo); put(nickel, place(new THREE.CylinderGeometry(0.0058, 0.0058, 0.02, 12), bnc1[0], bnc1[1], bnc1[2] - 0.01, PI / 2));
    if (cut) for (const c of [c1, c2]) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.tan);
      // (the end: the jacket stops, the strands splay out a centimetre past it)
      for (let k = 0; k < 4; k++) { const off = new THREE.Vector3(Math.cos(k * 1.7) * 0.0012, 0, Math.sin(k * 1.7) * 0.0012).applyQuaternion(q);
        const g = new THREE.CylinderGeometry(0.0008, 0.0006, 0.011, 4); g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(k) * 0.35, 0, Math.sin(k) * 0.35)).premultiply(q)); g.translate(c.end.x + c.tan.x * 0.005 + off.x, c.end.y + c.tan.y * 0.005 + off.y, c.end.z + c.tan.z * 0.005 + off.z); put(copper, g); } } }
  for (const [mat, list] of bins) { let g = null; try { g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false); } catch { g = null; }
    if (g) { const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; G.add(m); } else for (const x of list) { const m = new THREE.Mesh(x, mat); m.castShadow = true; G.add(m); } }
  // the hand's socket: the bezel's lower corner (as carried, the corner nearest the ground at his front)
  const grip = new THREE.Object3D(); grip.name = 'grip'; grip.position.set(-W / 2 + 0.01, 0, D / 2 - 0.02); G.add(grip);
  if (carry) {
    // (wardrobe.js heroCarry's frame: x along his way, y toward his ribs, z up; the case's width up, its bezel along his
    // way, its lid outward: the case's x to +z, its y to -y, its z to +x)
    G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)));
  }
  out.updateMatrixWorld(true);
  // (the socket in the returned group's frame: where it is, the palm's way (up, under the corner) and the fingers' (round
  // the bezel's edge, toward the back))
  const at = grip.getWorldPosition(new THREE.Vector3()), qg = G.quaternion;
  out.userData.grip = { at: at.toArray(), palm: new THREE.Vector3(1, 0, 0).applyQuaternion(qg).toArray(), fingers: new THREE.Vector3(0, 0, -1).applyQuaternion(qg).toArray() };
  out.userData.len = W / 2;
  return out;
}
