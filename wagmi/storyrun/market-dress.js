// Mog City story runner: Reyes Market's counter and walls, dressed as a neighbourhood grocery's are (Hotel Week, quality
// loop round 2, places). Drawn in the page, nothing fetched, no brand and no logo (plain words, plain colours):
//   counterTop(K, ...)        the counter's top: a speckled laminate, its front edge a bevelled band in a darker tone
//   receiptPrinter(K, ...)    a thermal printer: its body, the clamshell lid over the roll, the tear bar, the paper out
//   deliScale(K, ...)         a counter scale: its base, the steel platter's lip, the tower and the head's two readouts
//   cardTerminal(K, ...)      the card reader on its swivel stand: the screen lit, the keys, the card slot
//   candyRack(K, ...)         a three-tier wire rack of candy bars and gum at the customer's edge
//   backUnit(K, ...)          the overhead tobacco rack behind the clerk (rows of plain packs in their pushers, the
//                             21+ header) and the lottery tickets' dispenser bins under it
//   handCard(K, text, ...)    a hand-lettered card (marker on an index card), taped where it hangs
//   calendar(K, ...)          a bakery's free wall calendar: the month's grid under a picture
//   avocadoCrate(K, ...)      a shallow crate of ripe avocados, heaped, its hand-lettered card
//   picado(K, ...)            a string of papel picado across the ceiling: cut tissue flags, bright, sagging
//   aisleSign(K, ...)         a hanging aisle sign (its number, what is down it)
//   convexMirror(K, ...)      the security mirror in the corner; domeCam(K, ...) the camera's dome on the ceiling
//   corkboard(K, ...)         a cork board of flyers; caseStack(K, ...) a stacked display of drink flats (q3)
import * as THREE from 'three/webgpu';
import { avocadoGeo, avocadoMaterial } from './goods.js';

const PI = Math.PI;
const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
function texOf(c, { repeat = false } = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.keep = true; return t; }
const HAND = '"Marker Felt", "Noteworthy", "Comic Sans MS", "Segoe Print", cursive';
const many = (K, geo, mat, list, { parent = K.group, shadow = false } = {}) => {
  if (!list.length) return null;
  const I = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, col = null, rx = 0, rz = 0], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (col) I.setColorAt(i, c.set(col)); });
  I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; I.castShadow = shadow; I.receiveShadow = true; parent.add(I); return I;
};

/* ------------------------------------------------------------------------ the counter top -- */
let LAM = null;
function laminate() {
  if (LAM) return LAM;
  const [c, x] = canvas(512, 512), r = rng(5101); x.fillStyle = '#D9CDB2'; x.fillRect(0, 0, 512, 512);
  // (a laminate's fine speckle and a faint pattern of flecks, worn paler where the goods slide across)
  for (let i = 0; i < 14000; i++) { const v = r(); x.fillStyle = v < 0.45 ? 'rgba(120,100,70,0.22)' : v < 0.8 ? 'rgba(250,244,230,0.35)' : 'rgba(70,60,48,0.3)'; x.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
  const g = x.createRadialGradient(256, 300, 20, 256, 300, 260); g.addColorStop(0, 'rgba(255,250,240,0.18)'); g.addColorStop(1, 'rgba(255,250,240,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(90,70,50,${0.04 + r() * 0.05})`; x.lineWidth = 1; x.beginPath(); const y0 = r() * 512; x.moveTo(0, y0); x.lineTo(512, y0 + (r() - 0.5) * 30); x.stroke(); }
  LAM = texOf(c, { repeat: true }); return LAM;
}
// the top over a counter (local: w along x, d along z, its surface at y top; the customer's edge at -x): the laminate
// sheet, the core's thickness under it, a bevelled band down the customer's edge and both ends in the edge's colour
export function counterTop(K, { x = 0, z = 0, y = 1.0, w = 0.85, d = 2.5, edge = '#5A3A28', parent = K.group } = {}) {
  const G = K.grp(x, y, z, 0, parent), m = K.std({ map: laminate(), roughness: 0.32 }); m.map.repeat.set(1.2, 3);
  K.box(w, 0.032, d, m, 0, 0.008, 0, { parent: G, r: 0.006 });
  const em = K.std({ color: edge, roughness: 0.35 }), core = K.std({ color: '#3A2A1E', roughness: 0.7 });
  K.box(w - 0.03, 0.012, d - 0.03, core, 0, 0, 0, { parent: G, shadow: false });
  // (the bevel: a half-round nosing down the customer's edge, its chamfered underside; the ends' trim)
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, d + 0.01, 12, 1, false, PI, PI), em); nose.rotation.x = PI / 2; nose.position.set(-w / 2 + 0.004, 0.022, 0); nose.castShadow = true; G.add(nose);
  K.box(0.02, 0.012, d, em, -w / 2 + 0.012, -0.004, 0, { parent: G, shadow: false });
  for (const s of [-1, 1]) K.box(w, 0.04, 0.012, em, 0, 0.002, s * (d / 2 + 0.004), { parent: G, r: 0.004 });
  return G;
}

/* --------------------------------------------------------------------- the counter's kit -- */
// (each local: standing on y 0 (the counter's top), its front toward +z, the customer)
export function receiptPrinter(K, x, y, z, { ry = 0, parent = K.group } = {}) {
  const G = K.grp(x, y, z, ry, parent), body = K.std({ color: '#2A2C30', roughness: 0.42 }), lid = K.std({ color: '#3A3D42', roughness: 0.3 });
  K.box(0.15, 0.085, 0.2, body, 0, 0, 0, { parent: G, r: 0.014 });
  const L = K.grp(0, 0.085, -0.03, 0, G); L.rotation.x = -0.06; K.box(0.142, 0.04, 0.13, lid, 0, -0.012, 0, { parent: L, r: 0.016 });
  // (the tear bar's teeth along the slot, the paper coming up out of it and curling over the front, the feed button lit)
  K.box(0.12, 0.006, 0.012, K.mat.chrome, 0, 0.087, 0.066, { parent: G, shadow: false });
  const pap = K.std({ color: '#F4F2EC', roughness: 0.9, side: THREE.DoubleSide });
  const curl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 14, 1, true, PI * 0.15, PI * 1.25), pap); curl.rotation.z = PI / 2; curl.position.set(0, 0.115, 0.075); G.add(curl);
  K.box(0.08, 0.003, 0.06, pap, 0, 0.0, 0.13, { parent: G, shadow: false }).rotation.x = 0.05;
  K.box(0.012, 0.006, 0.012, K.std({ color: '#FFFFFF', emissive: '#3AE07A', emissiveIntensity: 1.6 }), 0.05, 0.06, 0.1, { parent: G, shadow: false });
  return G;
}
export function deliScale(K, x, y, z, { ry = 0, parent = K.group, readout = '0.00' } = {}) {
  const G = K.grp(x, y, z, ry, parent), white = K.std({ color: '#E6E8E8', roughness: 0.45 }), steel = K.mat.steel;
  K.box(0.32, 0.07, 0.3, white, 0, 0, 0, { parent: G, r: 0.018 });
  // (the platter: a steel tray, its lip turned up)
  K.box(0.3, 0.008, 0.28, steel, 0, 0.074, 0, { parent: G }); for (const [sx, sz, w, d] of [[0, 0.14, 0.3, 0.008], [0, -0.14, 0.3, 0.008], [0.15, 0, 0.008, 0.28], [-0.15, 0, 0.008, 0.28]]) K.box(w, 0.02, d, steel, sx, 0.078, sz, { parent: G, shadow: false });
  // (the tower at the back and its head: the clerk's readout and the customer's, lit green)
  K.box(0.05, 0.26, 0.04, white, 0, 0.07, -0.13, { parent: G, r: 0.008 });
  const H = K.grp(0, 0.34, -0.13, 0, G); K.box(0.24, 0.08, 0.06, white, 0, 0, 0, { parent: H, r: 0.012 });
  const [c, xx] = canvas(256, 64); xx.fillStyle = '#071007'; xx.fillRect(0, 0, 256, 64); xx.fillStyle = '#6AF28A'; xx.font = '700 40px monospace'; xx.textAlign = 'right'; xx.fillText(readout, 170, 46); xx.font = '700 22px monospace'; xx.fillText('lb', 214, 46); xx.fillStyle = '#3A8A4A'; xx.fillRect(228, 18, 12, 12);
  const t = texOf(c), lit = K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 1.1, roughness: 0.3 });
  K.plane(0.2, 0.05, lit, 0, 0.04, 0.031, { parent: H }); K.plane(0.2, 0.05, lit, 0, 0.04, -0.031, { parent: H, ry: PI });
  // (the keys under the clerk's readout)
  for (let i = 0; i < 4; i++) K.box(0.02, 0.006, 0.01, K.std({ color: '#C8CCD0', roughness: 0.5 }), -0.045 + i * 0.03, 0.035, 0.12, { parent: G, shadow: false });
  return G;
}
export function cardTerminal(K, x, y, z, { ry = 0, parent = K.group } = {}) {
  const G = K.grp(x, y, z, ry, parent), dark = K.std({ color: '#18191C', roughness: 0.38 }), mid = K.std({ color: '#2E3034', roughness: 0.4 });
  K.cyl(0.055, 0.06, 0.016, mid, 0, 0, 0, { parent: G, seg: 18 }); K.box(0.03, 0.07, 0.03, mid, 0, 0.016, 0, { parent: G });
  const T = K.grp(0, 0.09, 0.0, 0, G); T.rotation.x = -0.55;
  K.box(0.085, 0.16, 0.03, dark, 0, 0, 0, { parent: T, r: 0.01 });
  const [c, xx] = canvas(128, 160); xx.fillStyle = '#0E1A24'; xx.fillRect(0, 0, 128, 160); xx.fillStyle = '#E8F4FF'; xx.font = '700 15px Arial'; xx.textAlign = 'center'; xx.fillText('INSERT, TAP', 64, 32); xx.fillText('OR SWIPE', 64, 52);
  xx.fillStyle = '#4AC8E8'; xx.font = '800 26px Arial'; xx.fillText('$ 9.88', 64, 96); xx.fillStyle = '#2E8A4A'; xx.fillRect(20, 120, 88, 24); xx.fillStyle = '#FFF'; xx.font = '700 13px Arial'; xx.fillText('PAY', 64, 137);
  const t = texOf(c); K.plane(0.07, 0.07, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.2 }), 0, 0.12, 0.016, { parent: T });
  const keys = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) keys.push([-0.024 + i * 0.024, 0.017 + j * 0.017, 0.016, 0.018, 0.012, 0.004, 0, j === 3 ? ['#C82A2A', '#E8E8E8', '#2E8A4A'][i] : '#C8CCD0']);
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.5 }), keys, { parent: T });
  K.box(0.07, 0.006, 0.012, K.std({ color: '#050505' }), 0, -0.002, 0.016, { parent: T, shadow: false });
  return G;
}
// three wire tiers stepping back and up, each a row of candy bars and gum packs standing in it (one instanced draw)
export function candyRack(K, x, y, z, { ry = 0, w = 0.5, parent = K.group, seed = 5111 } = {}) {
  const G = K.grp(x, y, z, ry, parent), wire = K.std({ color: '#2A2C30', roughness: 0.4, metalness: 0.6 }), r = rng(seed);
  const bars = [], cols = ['#C81E2A', '#E8B41E', '#3A1E14', '#1E5AC8', '#F2F2EA', '#2E8A3A', '#E85A1E', '#8C1E6A', '#141414', '#E83A8C', '#4AA8E8', '#F2D84A'];
  for (let t = 0; t < 3; t++) {
    const ty = 0.03 + t * 0.085, tz = 0.06 - t * 0.07;
    K.box(w, 0.006, 0.07, wire, 0, ty, tz, { parent: G, shadow: false }); K.box(w, 0.035, 0.004, wire, 0, ty, tz + 0.035, { parent: G, shadow: false });
    let px = -w / 2 + 0.02;
    while (px < w / 2 - 0.03) { const gum = r() < 0.3, bw = gum ? 0.03 : 0.045 + r() * 0.015, col = cols[Math.floor(r() * cols.length)], n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n && px + bw < w / 2 - 0.01; k++) { bars.push([px + bw / 2, ty + (gum ? 0.035 : 0.055), tz + 0.005, bw - 0.004, gum ? 0.06 : 0.1, 0.012, 0, col, -0.25]); px += bw; } px += 0.006; }
  }
  // (its ends open wire: an upright at front and back and a diagonal brace, not a solid panel)
  for (const s of [-1, 1]) { K.box(0.008, 0.28, 0.008, wire, s * w / 2, 0, 0.09, { parent: G, shadow: false }); K.box(0.008, 0.28, 0.008, wire, s * w / 2, 0, -0.12, { parent: G, shadow: false });
    const br = K.box(0.006, 0.006, 0.3, wire, s * w / 2, 0.13, -0.015, { parent: G, shadow: false }); br.rotation.x = 0.75; }
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.38, metalness: 0.15 }), bars, { parent: G });
  // (the wrappers' word bands: a pale stripe across each bar)
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ color: '#F6F2E6', roughness: 0.4 }), bars.filter((b) => b[4] > 0.07).map((b) => [b[0], b[1] + 0.02, b[2] + 0.007, b[3] - 0.006, 0.018, 0.002, 0, null, b[8]]), { parent: G });
  return G;
}
// the overhead rack on the back wall (local: its face +z, the wall at z 0): a black steel frame, rows of plain packs
// faced up in their pusher trays, a lit header; under it, on the back counter, the bank of ticket bins
export function backUnit(K, x, y, z, { ry = 0, w = 2.1, rows = 5, parent = K.group, seed = 5131, night = false } = {}) {
  const G = K.grp(x, y, z, ry, parent), frame = K.std({ color: '#1A1B1E', roughness: 0.4, metalness: 0.45 }), r = rng(seed);
  const rh = 0.115, H = rows * rh + 0.06;
  K.box(w + 0.06, H + 0.1, 0.02, frame, 0, -0.04, 0.01, { parent: G });
  for (const s of [-1, 1]) K.box(0.03, H + 0.1, 0.16, frame, s * (w / 2 + 0.015), -0.04, 0.08, { parent: G });
  const packs = [], cols = ['#E8E4DA', '#C81E2A', '#1E3A7A', '#E8C21E', '#2E6A3A', '#5A5E66', '#B8A27A', '#141414', '#7A1E4A', '#3A8AC8'];
  for (let j = 0; j < rows; j++) {
    const py = j * rh; K.box(w, 0.006, 0.15, frame, 0, py, 0.085, { parent: G, shadow: false }); K.box(w, 0.016, 0.004, K.std({ color: '#2E3034', roughness: 0.5 }), 0, py, 0.16, { parent: G, shadow: false });
    let px = -w / 2 + 0.01;
    while (px < w / 2 - 0.06) { const col = cols[Math.floor(r() * cols.length)], n = 2 + Math.floor(r() * 4); for (let k = 0; k < n && px + 0.058 < w / 2; k++) { packs.push([px + 0.029, py + 0.006 + 0.044, 0.12, 0.054, 0.088, 0.022, 0, col]); px += 0.058; } px += 0.004; }
  }
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.45 }), packs, { parent: G });
  // (each pack's white band and its warning's black box, plain)
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ color: '#F4F2EC', roughness: 0.5 }), packs.map((p) => [p[0], p[1] + 0.022, p[2] + 0.0115, p[3] - 0.004, 0.022, 0.002]), { parent: G });
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ color: '#0A0A0A', roughness: 0.6 }), packs.map((p) => [p[0], p[1] - 0.026, p[2] + 0.0115, p[3] - 0.004, 0.026, 0.002]), { parent: G });
  const [c, xx] = canvas(1024, 96); xx.fillStyle = '#141416'; xx.fillRect(0, 0, 1024, 96); xx.fillStyle = '#F2D84A'; xx.font = '900 54px Arial'; xx.textAlign = 'center'; xx.fillText('TOBACCO  ·  21+  ·  WE CHECK ID', 512, 66);
  const t = texOf(c); K.box(w + 0.06, 0.1, 0.03, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: night ? 0.7 : 0.35, roughness: 0.4 }), 0, H + 0.06, 0.15, { parent: G, shadow: false });
  return G;
}
// the scratch tickets' dispenser bins: clear fronts, a fan of tickets showing in each, their price tags
export function ticketBins(K, x, y, z, { ry = 0, n = 8, parent = K.group, seed = 5141 } = {}) {
  const G = K.grp(x, y, z, ry, parent), r = rng(seed), clear = K.std({ color: '#E8F2F6', roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false }), base = K.std({ color: '#1E2024', roughness: 0.5 });
  const bw = 0.11; K.box(n * bw + 0.02, 0.03, 0.18, base, 0, 0, 0, { parent: G });
  const tk = [], cols = ['#E04A3A', '#3A8AE0', '#E0B83A', '#3AB87A', '#B83AE0', '#E07A3A', '#3AE0D8', '#E03A8A', '#F2F2EA', '#1E5A2E'];
  for (let i = 0; i < n; i++) { const px = -n * bw / 2 + bw / 2 + i * bw; K.box(bw - 0.008, 0.2, 0.16, clear, px, 0.03, 0, { parent: G, shadow: false });
    for (let k = 0; k < 6; k++) tk.push([px, 0.05 + k * 0.026, 0.01 + k * 0.004, bw - 0.02, 0.022, 0.13, 0, cols[(i + Math.floor(r() * 2)) % cols.length], -0.35]);
    K.box(bw - 0.02, 0.03, 0.005, K.std({ color: '#F4F2EC', roughness: 0.6 }), px, 0.035, 0.082, { parent: G, shadow: false }); }
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.45, emissive: '#222222' }), tk, { parent: G });
  return G;
}

/* -------------------------------------------------------------- cards, a calendar, signs -- */
const CARDS = new Map();
function cardTex(lines, { w = 384, h = 256, bg = '#FBF8EE', ink = '#1E2E8C', rule = true, seed = 1 } = {}) {
  const k = lines.join('|') + bg + ink; if (CARDS.has(k)) return CARDS.get(k);
  const [c, x] = canvas(w, h), r = rng(seed); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (rule) { x.fillStyle = 'rgba(200,60,60,0.35)'; x.fillRect(0, h * 0.2, w, 2); x.fillStyle = 'rgba(80,120,200,0.22)'; for (let y = h * 0.34; y < h; y += h * 0.13) x.fillRect(0, y, w, 1.5); }
  const n = lines.length, size = Math.floor(Math.min(h / (n + 0.8), 72));
  lines.forEach((t, i) => { const big = i === 0; let s = big ? size : Math.floor(size * 0.78); x.font = `700 ${s}px ${HAND}`; while (x.measureText(t).width > w * 0.9 && s > 12) { s--; x.font = `700 ${s}px ${HAND}`; }
    x.save(); x.translate(w / 2, (h / (n + 0.6)) * (i + 0.95)); x.rotate((r() - 0.5) * 0.06); x.fillStyle = typeof ink === 'string' ? (big ? ink : ink) : ink[i % ink.length]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 0); x.restore(); });
  // (a strip of tape at the top)
  x.fillStyle = 'rgba(240,236,210,0.7)'; x.fillRect(w * 0.38, 0, w * 0.24, h * 0.08);
  const t = texOf(c); CARDS.set(k, t); return t;
}
export function handCard(K, lines, x, y, z, { w = 0.15, h = 0.1, ry = 0, rx = 0, rz = 0, bg, ink, parent = K.group, seed = 1 } = {}) {
  const p = K.plane(w, h, K.std({ map: cardTex([].concat(lines), { bg, ink, seed, w: Math.round(384 * Math.max(1, w / h / 1.5)), h: 256 }), roughness: 0.85, side: THREE.DoubleSide }), x, y, z, { parent, ry, rx });
  p.rotation.z = rz; return p;
}
export function calendar(K, x, y, z, { ry = 0, parent = K.group } = {}) {
  const [c, xx] = canvas(256, 384); xx.fillStyle = '#F6F2E6'; xx.fillRect(0, 0, 256, 384);
  // (the picture: a painted landscape, a volcano over fields; the shop's name over the grid in plain type)
  const g = xx.createLinearGradient(0, 10, 0, 170); g.addColorStop(0, '#6EA0D2'); g.addColorStop(0.6, '#E8C89A'); g.addColorStop(1, '#5A8A3A'); xx.fillStyle = g; xx.fillRect(10, 10, 236, 160);
  xx.fillStyle = '#6A5A6A'; xx.beginPath(); xx.moveTo(40, 130); xx.lineTo(128, 40); xx.lineTo(216, 130); xx.fill(); xx.fillStyle = '#F2F2F2'; xx.beginPath(); xx.moveTo(108, 60); xx.lineTo(128, 40); xx.lineTo(148, 60); xx.fill();
  xx.fillStyle = '#3A6A2A'; xx.fillRect(10, 130, 236, 40);
  xx.fillStyle = '#8C1E1E'; xx.font = '700 18px Georgia'; xx.textAlign = 'center'; xx.fillText('PANADERÍA LA FLOR', 128, 194); xx.fillStyle = '#1E1E1E'; xx.font = '700 16px Arial'; xx.fillText('NOVIEMBRE', 128, 214);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) { xx.strokeStyle = 'rgba(0,0,0,0.3)'; xx.strokeRect(14 + i * 33, 224 + j * 30, 33, 30); xx.fillStyle = '#333'; xx.font = '10px Arial'; xx.textAlign = 'left'; const dd = j * 7 + i - 5; if (dd > 0 && dd <= 30) xx.fillText(String(dd), 17 + i * 33, 235 + j * 30); }
  // (the days crossed off in pen)
  xx.strokeStyle = '#2A2ACC'; xx.lineWidth = 2; for (let dd = 1; dd < 29; dd++) { const k = dd + 5, i = k % 7, j = Math.floor(k / 7); xx.beginPath(); xx.moveTo(16 + i * 33, 226 + j * 30); xx.lineTo(45 + i * 33, 252 + j * 30); xx.stroke(); }
  const G = K.grp(x, y, z, ry, parent);
  K.plane(0.3, 0.45, K.std({ map: texOf(c), roughness: 0.8 }), 0, 0, 0.004, { parent: G });
  K.cyl(0.004, 0.004, 0.012, K.mat.steel, 0, 0.235, 0.004, { parent: G, rx: PI / 2 });
  return G;
}
// a shallow wooden crate of avocados heaped on the counter (local: its card toward +z)
export function avocadoCrate(K, x, y, z, { ry = 0, w = 0.36, d = 0.26, n = 22, seed = 5151, card = ['RIPE TODAY', '2 for $3'], parent = K.group } = {}) {
  const G = K.grp(x, y, z, ry, parent), wood = K.std({ color: '#A87A4A', roughness: 0.8 }), dark = K.std({ color: '#5A3E24', roughness: 0.9 }), r = rng(seed);
  K.box(w, 0.012, d, dark, 0, 0, 0, { parent: G });
  for (const s of [-1, 1]) for (const yy of [0.012, 0.05]) { K.box(w, 0.03, 0.01, wood, 0, yy, s * (d / 2 - 0.005), { parent: G }); K.box(0.01, 0.03, d, wood, s * (w / 2 - 0.005), yy, 0, { parent: G }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.018, 0.085, 0.018, dark, sx * (w / 2 - 0.009), 0, sz * (d / 2 - 0.009), { parent: G, shadow: false });
  const list = [];
  for (let i = 0; i < n; i++) { const a = i / n, px = (r() - 0.5) * (w - 0.08), pz = (r() - 0.5) * (d - 0.08), mound = Math.max(0, 1 - Math.hypot(px / (w / 2), pz / (d / 2))) * 0.05;
    list.push([px, 0.05 + mound + (i > n * 0.6 ? 0.035 : 0) + r() * 0.01, pz, 0.036, 0.036, 0.036, r() * PI * 2, ['#FFFFFF', '#F0F4E8', '#E4E8DC'][Math.floor(r() * 3)], (r() - 0.5) * 1.4, (r() - 0.5) * 1.4]); void a; }
  many(K, avocadoGeo(), avocadoMaterial(), list, { parent: G, shadow: true });
  if (card) { const c = handCard(K, card, 0, 0.16, d / 2 + 0.012, { w: 0.15, h: 0.1, parent: G, ink: '#1E6A2E', seed: 7 }); c.rotation.x = -0.15; K.cyl(0.003, 0.003, 0.1, K.std({ color: '#C8B48A', roughness: 0.8 }), 0, 0.03, d / 2 + 0.008, { parent: G, seg: 6, shadow: false }); }
  return G;
}
// papel picado: cut tissue flags on a string, sagging between two points (one plane per string, its flags drawn)
let PIC = null;
function picadoTex() {
  if (PIC) return PIC;
  const [c, x] = canvas(1024, 128), cols = ['#E8326A', '#F2C21E', '#2EA8E0', '#7AC83A', '#E8641E', '#9A3AE0', '#E83A3A', '#1EC8A8'];
  x.clearRect(0, 0, 1024, 128);
  for (let i = 0; i < 8; i++) { const x0 = i * 128 + 8, col = cols[i % cols.length]; x.fillStyle = col; x.fillRect(x0, 8, 112, 104);
    // (cut-outs: a scalloped hem, a flower in the middle, diamonds round it)
    x.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 7; k++) { x.beginPath(); x.arc(x0 + 8 + k * 16, 112, 7, 0, PI * 2); x.fill(); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2; x.beginPath(); x.ellipse(x0 + 56 + Math.cos(a) * 16, 56 + Math.sin(a) * 16, 9, 5, a, 0, PI * 2); x.fill(); }
    x.beginPath(); x.arc(x0 + 56, 56, 6, 0, PI * 2); x.fill();
    for (const [dx, dy] of [[18, 22], [94, 22], [18, 90], [94, 90]]) { x.beginPath(); x.moveTo(x0 + dx, dy - 7); x.lineTo(x0 + dx + 6, dy); x.lineTo(x0 + dx, dy + 7); x.lineTo(x0 + dx - 6, dy); x.fill(); }
    x.globalCompositeOperation = 'source-over'; }
  x.fillStyle = '#F2F2F2'; x.fillRect(0, 4, 1024, 4);
  PIC = texOf(c, { repeat: true }); PIC.wrapT = THREE.ClampToEdgeWrapping; return PIC;
}
export function picado(K, a, b, { sag = 0.25, h = 0.22, parent = K.group } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), seg = 16;
  const g = new THREE.PlaneGeometry(L, h, seg, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + L / 2) / L; p.setY(i, p.getY(i) - h / 2 - sag * 4 * t * (1 - t)); }
  g.computeVertexNormals();
  const t = picadoTex().clone(); t.needsUpdate = true; t.repeat.set(L / 1.6, 1); t.userData.keep = true;
  const m = new THREE.Mesh(g, K.std({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.12 }));
  m.position.copy(A).add(B).multiplyScalar(0.5); m.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x); m.castShadow = false; parent.add(m); return m;
}
// a hanging aisle sign: its number in a disc, the aisle's goods under it, both faces (local: across the aisle along x)
export function aisleSign(K, n, words, x, y, z, { ry = 0, parent = K.group, top = 3.2 } = {}) {
  const [c, xx] = canvas(512, 160); xx.fillStyle = '#1E4A3A'; xx.fillRect(0, 0, 512, 160); xx.fillStyle = '#F2E8C8'; xx.fillRect(6, 6, 500, 148); xx.fillStyle = '#1E4A3A'; xx.fillRect(12, 12, 488, 136);
  xx.fillStyle = '#F2C21E'; xx.beginPath(); xx.arc(72, 80, 50, 0, PI * 2); xx.fill(); xx.fillStyle = '#1E4A3A'; xx.font = '900 64px Arial'; xx.textAlign = 'center'; xx.fillText(String(n), 72, 102);
  xx.fillStyle = '#F2E8C8'; xx.textAlign = 'left'; words.forEach((wd, i) => { xx.font = `800 ${words.length > 2 ? 30 : 36}px Arial`; xx.fillText(wd, 140, 52 + i * (words.length > 2 ? 38 : 48)); });
  const G = K.grp(x, y, z, ry, parent), t = texOf(c), m = K.std({ map: t, roughness: 0.6 });
  K.box(0.9, 0.28, 0.012, m, 0, 0, 0, { parent: G, shadow: false });
  for (const s of [-1, 1]) K.cyl(0.003, 0.003, top - y - 0.28, K.mat.steel, s * 0.38, 0.28, 0, { parent: G, seg: 4, shadow: false });
  return G;
}
// (q3: the dome's own rim closed round its edge (it had stood off it, an open black hoop) on a dark backing disc, and a
// short arm up to a plate: `mount: 'ceiling'` hangs it from the ceiling (the arm up from the backing's top), else from the
// wall behind it; local: the dome looks along +z, tipped down `tilt`)
export function convexMirror(K, x, y, z, { ry = 0, r = 0.28, tilt = 0.35, mount = 'wall', parent = K.group } = {}) {
  const G = K.grp(x, y, z, ry, parent), H = K.grp(0, 0, 0, 0, G); H.rotation.x = tilt;
  const cap = PI / 2.6, R = r * Math.sin(cap);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 12, 0, PI * 2, 0, cap), K.std({ color: '#D4D8DE', roughness: 0.03, metalness: 1 }));
  dome.rotation.x = PI / 2; dome.position.z = -r * Math.cos(cap) * 0.5; dome.scale.set(1, 0.5, 1); H.add(dome);
  const black = K.std({ color: '#121214', roughness: 0.55 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.016, 10, 40), black); H.add(rim);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.92, 0.03, 32), black); back.rotation.x = PI / 2; back.position.z = -0.016; back.castShadow = true; H.add(back);
  // (the arm: a short steel tube to a round plate on the ceiling, or straight back to the wall)
  const steel = K.mat.steel;
  if (mount === 'ceiling') { K.cyl(0.012, 0.012, 0.27, steel, 0, R * 0.6, -0.05, { parent: G, seg: 8 }); K.cyl(0.05, 0.05, 0.012, steel, 0, R * 0.6 + 0.27, -0.05, { parent: G, seg: 16 }); }
  else { K.box(0.025, 0.025, 0.16, steel, 0, 0, -0.1, { parent: H, shadow: false }); K.box(0.1, 0.1, 0.012, steel, 0, -0.05, -0.18, { parent: H, shadow: false }); }
  return G;
}
// (q3: a cork board of the neighbourhood's flyers in a pine frame, pinned, curling, the tear-off tabs; the wall behind
// the robber in 07 had been bare cream)
let CORK = null;
export function corkboard(K, x, y, z, { w = 0.76, h = 0.82, ry = 0, parent = K.group } = {}) {
  if (!CORK) { const [c, g] = canvas(608, 656), r = rng(6107); g.fillStyle = '#B88A5A'; g.fillRect(0, 0, 608, 656);
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,56,28,0.35)' : 'rgba(230,196,150,0.3)'; g.fillRect(r() * 608, r() * 656, 1 + r() * 3, 1 + r() * 2); }
    const FL = [['ROOM FOR RENT', '$950 · utilities incl', '#F6F4EC', '#262626'], ['SE BUSCA', 'COCINERO', '#FFF27A', '#1E1E1E'], ['LOST DOG', 'answers to Biscuit', '#F6F4EC', '#B81E1E'], ['GUITAR', 'LESSONS', '#BFE4FF', '#1E2E5A'],
      ['FREE ESL', 'tues · thurs 6pm', '#FFD6E0', '#5A1E3A'], ['BABYSITTER', 'cpr certified', '#D8F2C8', '#1E4A1E'], ['MOVING SALE', 'sat 9-2', '#FFE0B8', '#5A2E0E'], ['TAX PREP', 'se habla español', '#F6F4EC', '#1E3A8C']];
    FL.forEach(([a, b, bg, fg], i) => { const col = i % 3, row = Math.floor(i / 3), fx = 18 + col * 196 + (r() - 0.5) * 20, fy = 20 + row * 206 + (r() - 0.5) * 20, fw = 170, fh = 190, ro = (r() - 0.5) * 0.12;
      g.save(); g.translate(fx + fw / 2, fy + fh / 2); g.rotate(ro); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-fw / 2 + 5, -fh / 2 + 6, fw, fh); g.fillStyle = bg; g.fillRect(-fw / 2, -fh / 2, fw, fh);
      g.fillStyle = fg; g.textAlign = 'center'; g.font = '900 25px Arial'; g.fillText(a, 0, -fh / 2 + 42); g.font = '600 17px Arial'; g.fillText(b, 0, -fh / 2 + 72);
      for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(40,40,40,0.4)'; g.fillRect(-fw / 2 + 16, -fh / 2 + 92 + k * 12, fw - 32 - (k % 2) * 30, 4); }
      // (the tear-off tabs along the foot, a few gone)
      for (let k = 0; k < 7; k++) { if (r() < 0.3) continue; g.fillStyle = bg; g.fillRect(-fw / 2 + 4 + k * 23.5, fh / 2 - 34, 20, 34); g.save(); g.translate(-fw / 2 + 14 + k * 23.5, fh / 2 - 17); g.rotate(-PI / 2); g.fillStyle = fg; g.font = '600 9px Arial'; g.fillText('415-555', 0, 3); g.restore(); }
      g.fillStyle = ['#E02A2A', '#2A6AE0', '#E0C02A'][i % 3]; g.beginPath(); g.arc(0, -fh / 2 + 10, 6, 0, PI * 2); g.fill(); g.restore(); });
    CORK = texOf(c); }
  const G = K.grp(x, y, z, ry, parent), pine = K.std({ color: '#C8A472', roughness: 0.6 });
  K.box(w, h, 0.02, K.std({ map: CORK, roughness: 0.92 }), 0, 0, 0.01, { parent: G, shadow: false });
  for (const s of [-1, 1]) { K.box(w + 0.06, 0.03, 0.035, pine, 0, s > 0 ? h - 0.0 : -0.03, 0.017, { parent: G }); K.box(0.03, h, 0.035, pine, s * (w / 2 + 0.015), 0, 0.017, { parent: G }); }
  return G;
}
// (q3: a stacked display of drink flats by the door, as a corner store keeps one: shrink-wrapped cases of water and of
// soda cans in a column on a low pallet, the price card on top; standing on y 0, local: its face toward +z)
export function caseStack(K, x, z, { ry = 0, parent = K.group, seed = 7 } = {}) {
  const G = K.grp(x, 0, z, ry, parent), r = rng(seed);
  K.box(0.62, 0.1, 0.46, K.std({ color: '#8A6A44', roughness: 0.85 }), 0, 0, 0, { parent: G });
  const flat = (y, col, label, hh) => { const [c, g] = canvas(256, 96); g.fillStyle = col; g.fillRect(0, 0, 256, 96); g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '900 30px Arial'; g.textAlign = 'center'; g.fillText(label, 128, 58);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(i * 44 + 10, 0, 6, 96);
    const t = texOf(c); K.box(0.6, hh, 0.44, K.std({ map: t, roughness: 0.25, metalness: 0.05 }), (r() - 0.5) * 0.03, y, (r() - 0.5) * 0.03, { parent: G, r: 0.012 }); return hh; };
  let y = 0.1; const L = [['#2E6AB8', 'SPRING WATER', 0.24], ['#2E6AB8', 'SPRING WATER', 0.24], ['#B8241C', 'COLA · 24 CANS', 0.14], ['#2E8A3A', 'LIME SODA · 24', 0.14], ['#E8A21E', 'ORANGE · 24', 0.14]];
  for (const [col, w, hh] of L) y += flat(y, col, w, hh);
  const card = K.box(0.2, 0.13, 0.005, K.std({ map: texOf((() => { const [c, g] = canvas(256, 160); g.fillStyle = '#F6F0DC'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#B81E1E'; g.font = '700 44px ' + HAND; g.textAlign = 'center'; g.fillText('2 for $9', 128, 70); g.font = '600 26px ' + HAND; g.fillStyle = '#1E3A8C'; g.fillText('cold inside!', 128, 120); return c; })()), roughness: 0.8 }), 0, y + 0.065, 0.12, { parent: G, shadow: false });
  card.rotation.x = -0.25;
  return G;
}
export function domeCam(K, x, y, z, { parent = K.group } = {}) {
  const G = K.grp(x, y, z, 0, parent);
  K.cyl(0.08, 0.08, 0.03, K.std({ color: '#ECEEF0', roughness: 0.4 }), 0, -0.03, 0, { parent: G, seg: 20 });
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.065, 18, 8, 0, PI * 2, PI / 2, PI / 2), K.std({ color: '#141418', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85 })); d.position.y = -0.03; G.add(d);
  K.box(0.008, 0.008, 0.008, K.std({ color: '#FFFFFF', emissive: '#FF2A1A', emissiveIntensity: 3 }), 0.05, -0.04, 0, { parent: G, shadow: false });
  return G;
}
// (pegboard: a powder-coated steel panel's grid of holes, for a gondola's spine and its end panels)
let PEG = null;
export function pegboard(K, color = '#D6D4CC') {
  if (!PEG) { const [c, x] = canvas(128, 128); x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 128, 128); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(40,40,40,0.75)'; x.beginPath(); x.arc(16 + i * 32, 16 + j * 32, 3.2, 0, PI * 2); x.fill(); x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(13 + i * 32, 20 + j * 32, 6, 1); }
    x.fillStyle = 'rgba(0,0,0,0.04)'; for (let k = 0; k < 400; k++) x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); PEG = texOf(c, { repeat: true }); }
  const m = K.std({ map: PEG, color, roughness: 0.42, metalness: 0.25 }); m.userData.tile = 0.1; return m;
}
