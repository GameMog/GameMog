// Mog City story runner: a shop's goods and a street seen through its glass, drawn here and not downloaded (Hotel Week's
// Reyes Market, quality loop round 1). Nothing in this file is fetched: every label, skin and facade is a canvas drawn
// once in the page and kept, so a set dressed with it costs no bytes before play (the phone's 30 MB line).
//   productAtlas()                       one 1024 px canvas of 64 labels: cans, boxes, bags, bottles, cartons, the lids
//   goodsMesh(K, items, { parent })      shelves' worth of goods as ONE mesh (one draw): each item its own shape and label
//   facings(...)                         a shelf filled as a shop fills it: a product repeated side by side, then the next
//   avocadoSkin() / avocadoGeo()         a Hass avocado's pebbled skin and its egg shape (the bin and the ones dropped)
//   basket(K, ...)                       a shop's hand basket: a red plastic grid, open, its two handles
//   register(K, ...)                     the counter's register: drawer, keypad, the clerk's screen, the customer display
//   cooler(K, ...)                       a glass-door cooler bay: lit inside, wire shelves of bottles and cans
//   streetOutlook(K, ph, ...)            a street outside a shop's front: pavement, kerb, a one-way street, parked cars,
//                                        the storefronts opposite with their awnings and fire escapes, the sky; by the hour
// No real brand, logo or product: the lettering is generic words (BEANS, ARROZ, COLA) in plain type.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parkedFleet, kerbCars, streetTree, streetLight } from './streetkit.js';

const PI = Math.PI;
const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
function texOf(c, { repeat = false, aniso = 8 } = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.keep = true; return t; }
const shade = (hex, k) => { const c = new THREE.Color(hex); c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k); return '#' + c.getHexString(); };

/* ------------------------------------------------------------------ the label atlas -- */
// 8 x 8 cells of 128 px. Rows 0-1 cans, 2-3 boxes, 4-5 bags, 6 bottles, 7: the lid's metal, cardboard, cartons, jars
export const ATLAS = { n: 8, CAN: [0, 16], BOX: [16, 32], BAG: [32, 48], BOTTLE: [48, 56], LID: 56, CARD: 57, CARTON: [58, 61], JAR: [61, 64] };
const CANS = [['BEANS', '#7A1F1A', '#F2D9A0'], ['CORN', '#1E5A2E', '#F6D24A'], ['TOMATO', '#B8241C', '#F4EFE2'], ['SOUP', '#C8321E', '#F6F2E8'], ['TUNA', '#1E4A7A', '#E8F0F6'], ['PEAS', '#3A7A2A', '#F2F0D8'],
  ['COCO', '#F2EEE2', '#3A2A1E'], ['CHILES', '#2E6A2A', '#E83A1E'], ['FRIJOLES', '#3A1E14', '#E8B83A'], ['PEACH', '#E8963A', '#FFF4DC'], ['SODA', '#C81E2A', '#FFFFFF'], ['LIMA', '#7AB82E', '#FFFFFF'],
  ['CAFE', '#2A1A12', '#D8B07A'], ['MILK', '#E8EEF4', '#1E4A8C'], ['SALSA', '#D8461E', '#2E6A2A'], ['BROTH', '#E8C24A', '#7A2A1A']];
const BOXES = [['RICE', '#F2E8C8', '#B8241C'], ['PASTA', '#1E4A8C', '#F6D24A'], ['OATS', '#E8D8A8', '#7A4A1E'], ['CEREAL', '#E83A2A', '#FFE24A'], ['CRACKERS', '#C8821E', '#FFFFFF'], ['TEA', '#2E5A3A', '#F2E2B0'],
  ['SUGAR', '#F6F6F2', '#1E3A8C'], ['FLOUR', '#E8E2D4', '#8C1E1E'], ['COOKIES', '#5A2A8C', '#FFFFFF'], ['ARROZ', '#F2D84A', '#1E6A3A'], ['SOAP', '#3A8AC8', '#FFFFFF'], ['TISSUE', '#E8F0F8', '#3A6AA8'],
  ['MAC', '#2A6AC8', '#F6C81E'], ['GRANOLA', '#8C5A2E', '#F2E2B0'], ['MASA', '#E8C88A', '#1E5A2E'], ['FOIL', '#B8BCC4', '#1E2A4A']];
const BAGS = [['CHIPS', '#E8C21E', '#C81E1E'], ['TORTILLA', '#1E6A3A', '#F6D24A'], ['PRETZEL', '#3A2A8C', '#FFFFFF'], ['POPCORN', '#E82A2A', '#FFF4C8'], ['BBQ', '#7A2A14', '#F6B23A'], ['LIME', '#4AA82E', '#FFFFFF'],
  ['SALTED', '#1E5AC8', '#FFFFFF'], ['CHEESE', '#F28A1E', '#FFFFFF'], ['PLANTAIN', '#F2C83A', '#2E6A2A'], ['NUTS', '#8C5A2E', '#FFF4DC'], ['CANDY', '#E83A8C', '#FFFFFF'], ['JERKY', '#3A2418', '#E8A83A'],
  ['BEANS', '#C8A86A', '#7A1F1A'], ['ARROZ', '#F4F0E4', '#1E4A8C'], ['HARINA', '#F2EEE6', '#C8321E'], ['CHILI', '#B81E14', '#F6E2B0']];
const BOTTLES = [['COLA', '#3A1A0E', '#C81E2A'], ['LEMON', '#E8F04A', '#2E8A2E'], ['ORANGE', '#F28A1E', '#FFFFFF'], ['WATER', '#BFE0F6', '#1E6AB8'], ['GINGER', '#D8B85A', '#2E5A2E'], ['MANGO', '#F2A81E', '#C81E5A'],
  ['TEA', '#8A4A1E', '#F2E2B0'], ['GRAPE', '#4A1E5A', '#F6D24A']];
const WORD_FONT = (n) => `900 ${n}px "Arial Black", Arial, sans-serif`;
// (a word fitted to a width)
function word(x, t, cx, cy, maxW, size, fill) { let s = size; x.font = WORD_FONT(s); while (x.measureText(t).width > maxW && s > 9) { s -= 1; x.font = WORD_FONT(s); } x.fillStyle = fill; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx, cy); }
function fineLines(x, x0, y0, w, n, col) { x.fillStyle = col; for (let i = 0; i < n; i++) x.fillRect(x0, y0 + i * 4, w * (0.5 + ((i * 37) % 50) / 100), 1.5); }
let ATL = null;
export function productAtlas() {
  if (ATL) return ATL;
  const S = 128, [c, x] = canvas(S * 8, S * 8), r = rng(9071);
  const cell = (i) => [(i % 8) * S, Math.floor(i / 8) * S];
  // cans: the label all the way round; its front (the middle of the cell) the word and a picture's disc
  CANS.forEach(([t, bg, fg], k) => { const [x0, y0] = cell(ATLAS.CAN[0] + k);
    x.fillStyle = bg; x.fillRect(x0, y0, S, S);
    x.fillStyle = shade(bg, 0.7); x.fillRect(x0, y0, S, 10); x.fillRect(x0, y0 + S - 10, S, 10);
    x.fillStyle = fg; x.fillRect(x0, y0 + 14, S, 4); x.fillRect(x0, y0 + S - 18, S, 4);
    x.fillStyle = shade(fg, 0.95); x.beginPath(); x.arc(x0 + S / 2, y0 + 78, 22, 0, 2 * PI); x.fill();
    x.fillStyle = shade(bg, 1.25); x.beginPath(); x.arc(x0 + S / 2, y0 + 78, 15, 0, 2 * PI); x.fill();
    word(x, t, x0 + S / 2, y0 + 38, 74, 22, fg); fineLines(x, x0 + 6, y0 + 30, 22, 8, shade(fg, 0.8)); fineLines(x, x0 + S - 30, y0 + 30, 22, 8, shade(fg, 0.8)); });
  // boxes: a front panel (the word big, a band, a bowl's disc), the cell's left strip its side, the top strip its top
  BOXES.forEach(([t, bg, fg], k) => { const [x0, y0] = cell(ATLAS.BOX[0] + k);
    x.fillStyle = bg; x.fillRect(x0, y0, S, S); x.fillStyle = shade(bg, 0.82); x.fillRect(x0, y0, 18, S); x.fillRect(x0, y0, S, 12);
    x.fillStyle = fg; x.fillRect(x0 + 18, y0 + 20, S - 18, 26);
    word(x, t, x0 + 18 + (S - 18) / 2, y0 + 34, S - 28, 22, bg);
    x.fillStyle = shade(bg, 1.2); x.beginPath(); x.ellipse(x0 + 73, y0 + 88, 32, 20, 0, 0, 2 * PI); x.fill();
    x.fillStyle = fg; x.globalAlpha = 0.8; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(x0 + 52 + r() * 42, y0 + 80 + r() * 16, 3 + r() * 3, 0, 2 * PI); x.fill(); } x.globalAlpha = 1;
    x.fillStyle = shade(fg, 0.9); x.fillRect(x0 + 24, y0 + S - 14, 40, 6); });
  // bags: foil, a highlight down it, the word, a window or a crisp's picture, crimps top and bottom
  BAGS.forEach(([t, bg, fg], k) => { const [x0, y0] = cell(ATLAS.BAG[0] + k);
    const g = x.createLinearGradient(x0, 0, x0 + S, 0); g.addColorStop(0, shade(bg, 0.7)); g.addColorStop(0.35, shade(bg, 1.25)); g.addColorStop(0.5, shade(bg, 1.05)); g.addColorStop(1, shade(bg, 0.65));
    x.fillStyle = g; x.fillRect(x0, y0, S, S);
    x.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < S; i += 6) { x.fillRect(x0 + i, y0, 3, 8); x.fillRect(x0 + i, y0 + S - 8, 3, 8); }
    x.fillStyle = fg; x.beginPath(); x.ellipse(x0 + S / 2, y0 + 44, 52, 20, -0.12, 0, 2 * PI); x.fill();
    word(x, t, x0 + S / 2, y0 + 44, 92, 20, bg);
    x.fillStyle = shade(fg, 0.95); for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(x0 + 34 + i * 15, y0 + 88 + (i % 2) * 6, 12, 8, i, 0, 2 * PI); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(x0 + 36, y0 + 10, 8, S - 20); });
  // bottles (a lathe's u round, v up): the liquid low, the label band, the shoulder, the neck, the cap
  BOTTLES.forEach(([t, liquid, band], k) => { const [x0, y0] = cell(ATLAS.BOTTLE[0] + k);
    x.fillStyle = liquid; x.fillRect(x0, y0, S, S);
    const g = x.createLinearGradient(x0, 0, x0 + S, 0); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.45, 'rgba(255,255,255,0.25)'); g.addColorStop(0.55, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.35)'); x.fillStyle = g; x.fillRect(x0, y0, S, S);
    x.fillStyle = band; x.fillRect(x0, y0 + 56, S, 34); x.fillStyle = '#FFFFFF'; x.fillRect(x0, y0 + 56, S, 3); x.fillRect(x0, y0 + 87, S, 3);
    word(x, t, x0 + S / 2, y0 + 73, 70, 18, '#FFFFFF');
    x.fillStyle = k % 3 === 0 ? '#C81E1E' : k % 3 === 1 ? '#F2F2F2' : '#1E5AA8'; x.fillRect(x0, y0, S, 12); });
  // the lid's metal, cardboard, three cartons (milk, eggs, juice), three jars
  { const [x0, y0] = cell(ATLAS.LID); const g = x.createRadialGradient(x0 + 64, y0 + 64, 6, x0 + 64, y0 + 64, 64); g.addColorStop(0, '#E8EAEE'); g.addColorStop(0.7, '#A8ACB4'); g.addColorStop(0.9, '#7A7E86'); g.addColorStop(1, '#C8CCD2'); x.fillStyle = g; x.fillRect(x0, y0, S, S); }
  { const [x0, y0] = cell(ATLAS.CARD); x.fillStyle = '#B88A5A'; x.fillRect(x0, y0, S, S); x.fillStyle = 'rgba(80,50,20,0.25)'; for (let i = 0; i < 12; i++) x.fillRect(x0, y0 + r() * S, S, 1); x.fillStyle = '#5A3A1E'; x.font = '700 14px Arial'; x.textAlign = 'center'; x.fillText('THIS SIDE UP', x0 + 64, y0 + 64); }
  [['MILK', '#F4F6F8', '#1E4A9C'], ['EGGS', '#E8DCC8', '#8C5A2E'], ['JUGO', '#F6A81E', '#2E8A2E']].forEach(([t, bg, fg], k) => { const [x0, y0] = cell(ATLAS.CARTON[0] + k); x.fillStyle = bg; x.fillRect(x0, y0, S, S); x.fillStyle = fg; x.fillRect(x0, y0 + 70, S, 30); word(x, t, x0 + 64, y0 + 85, 90, 22, bg); x.fillStyle = shade(bg, 0.85); x.fillRect(x0, y0, S, 16); });
  [['HONEY', '#C8821E'], ['JAM', '#8C1E3A'], ['PICKLES', '#6A8A2E']].forEach(([t, glass], k) => { const [x0, y0] = cell(ATLAS.JAR[0] + k); x.fillStyle = glass; x.fillRect(x0, y0, S, S); x.fillStyle = '#F4EEDC'; x.fillRect(x0, y0 + 48, S, 40); word(x, t, x0 + 64, y0 + 68, 86, 18, shade(glass, 0.7)); x.fillStyle = '#B8BCC4'; x.fillRect(x0, y0, S, 18); });
  ATL = texOf(c); ATL.generateMipmaps = true; return ATL;
}
const cellUV = (i, inset = 0.004) => { const u0 = (i % 8) / 8, v1 = 1 - Math.floor(i / 8) / 8; return [u0 + inset, v1 - 1 / 8 + inset, u0 + 1 / 8 - inset, v1 - inset]; };

/* --------------------------------------------------------------------- the shapes -- */
// each a unit shape standing on y 0, its front (the label) at +z; its uv in a cell's 0..1, laid by remap()
const BASE = {};
function baseGeo(kind) {
  if (BASE[kind]) return BASE[kind];
  let g;
  if (kind === 'box' || kind === 'carton') { g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); }
  else if (kind === 'bag') { g = new THREE.BoxGeometry(1, 1, 1, 2, 6, 1); g.translate(0, 0.5, 0); }
  else if (kind === 'can' || kind === 'jar') { g = new THREE.CylinderGeometry(0.5, 0.5, 1, kind === 'jar' ? 14 : 12, 1); g.translate(0, 0.5, 0); g.rotateY(PI); }
  else if (kind === 'bottle') { const P = [[0, 0], [0.42, 0], [0.5, 0.03], [0.5, 0.52], [0.44, 0.64], [0.24, 0.78], [0.17, 0.86], [0.17, 0.94], [0.19, 0.95], [0.19, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)); g = new THREE.LatheGeometry(P, 12); g.rotateY(PI); }
  BASE[kind] = g; return g;
}
// one item's geometry: the unit shape scaled, its uv put into its cell (a box's front and back the whole label, its
// sides the cell's left strip, its top the top strip; a can's caps the lid's metal), turned and placed
function itemGeo({ kind, cell, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0 }) {
  const g = baseGeo(kind).clone(), uv = g.attributes.uv, nor = g.attributes.normal, pos = g.attributes.position;
  const [u0, v0, u1, v1] = cellUV(cell), [l0, m0, l1, m1] = cellUV(ATLAS.LID);
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i), v = uv.getY(i); const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    if (kind === 'can' || kind === 'jar') { if (Math.abs(ny) > 0.5) { uv.setXY(i, l0 + u * (l1 - l0), m0 + v * (m1 - m0)); continue; } }
    else if (kind !== 'bottle') {
      if (Math.abs(nx) > 0.5) { u = 0.02 + u * 0.12; } else if (Math.abs(ny) > 0.5) { u = 0.15 + u * 0.8; v = 0.9 + v * 0.08; }
    }
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  // (a bag: pinched flat at its top and bottom, full in the middle)
  if (kind === 'bag') { for (let i = 0; i < pos.count; i++) { const yy = pos.getY(i), t = Math.max(0, 1 - Math.pow((yy - 0.5) * 2, 2)); pos.setZ(i, pos.getZ(i) * (0.18 + 0.82 * t)); } g.computeVertexNormals(); }
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(w, h, d));
  g.applyMatrix4(m); return g;
}
const MATS = new Map();
export function goodsMaterial(K, { glow = 0 } = {}) {
  const k = 'g' + glow; if (MATS.has(k)) return MATS.get(k);
  const map = productAtlas(), m = new THREE.MeshStandardMaterial({ map, roughness: 0.48, metalness: 0.05 });
  if (glow) { m.emissive = new THREE.Color('#FFFFFF'); m.emissiveMap = map; m.emissiveIntensity = glow; }
  m.userData.keep = true; MATS.set(k, m); return m;
}
// items -> one mesh (kept out of the set's bake: it is one draw already)
export function goodsMesh(K, items, { parent = K.group, glow = 0, shadow = false } = {}) {
  if (!items.length) return null;
  const geos = items.map(itemGeo), g = mergeGeometries(geos, false); for (const x of geos) x.dispose();
  const me = new THREE.Mesh(g, goodsMaterial(K, { glow })); me.userData.keep = true; me.castShadow = shadow; me.receiveShadow = true; parent.add(me); return me;
}
// a shelf filled as a shop fills it, along local x from x0 to x1 at height y, the fronts at z (facing +z, turned ry):
// a product repeated in a facing of 2-6, then the next; the sizes a product's own
const SIZE = { can: () => [0.075, 0.11], jar: () => [0.08, 0.12], box: (r) => [0.06 + r() * 0.05, 0.18 + r() * 0.12, 0.2], bag: (r) => [0.17 + r() * 0.05, 0.24 + r() * 0.06, 0.07], bottle: (r) => [0.07, 0.22 + r() * 0.06], carton: () => [0.08, 0.2, 0.08] };
export function facings(r, { x0, x1, y, z, kinds = ['can', 'box', 'bag'], depth = 1, gap = 0.006, maxH = 0.36, out = [], frame = (it) => it, dz = -1 }) {
  let x = x0;
  while (x < x1 - 0.05) {
    const kind = kinds[Math.floor(r() * kinds.length)], cells = kind === 'can' ? ATLAS.CAN : kind === 'box' ? ATLAS.BOX : kind === 'bag' ? ATLAS.BAG : kind === 'bottle' ? ATLAS.BOTTLE : kind === 'carton' ? ATLAS.CARTON : ATLAS.JAR;
    const cell = Array.isArray(cells) ? cells[0] + Math.floor(r() * (cells[1] - cells[0])) : cells;
    const sz = SIZE[kind](r); let w = sz[0], h = Math.min(sz[1], maxH), d = sz[2] ?? sz[0];
    if (kind === 'box' && r() < 0.5) { const t = w; w = Math.min(0.22, h * 0.7); d = t; }
    const n = 2 + Math.floor(r() * 4);
    for (let i = 0; i < n && x + w <= x1; i++) { for (let k = 0; k < depth; k++) out.push(frame({ kind, cell, x: x + w / 2, y, z: z + dz * (d / 2 + k * (d + 0.01)), w, h, d, ry: (r() - 0.5) * 0.06 })); x += w + gap; }
    x += 0.01 + r() * 0.02;
  }
  return out;
}

/* ------------------------------------------------------------------- the avocados -- */
let AVO = null;
export function avocadoSkin() {
  if (AVO) return AVO;
  const [c, x] = canvas(256, 256), r = rng(2271);
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#3E4A22'); g.addColorStop(0.5, '#4E5A2A'); g.addColorStop(1, '#2E361A'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  // (the pebbling: small bumps lit on one side, the Hass's purple-black coming through in patches)
  for (let i = 0; i < 2600; i++) { const px = r() * 256, py = r() * 256, rr = 1 + r() * 2.4; x.fillStyle = `rgba(${120 + r() * 40},${140 + r() * 40},${60 + r() * 30},${0.12 + r() * 0.2})`; x.beginPath(); x.arc(px - 0.6, py - 0.6, rr, 0, 2 * PI); x.fill(); x.fillStyle = `rgba(10,14,4,${0.15 + r() * 0.2})`; x.beginPath(); x.arc(px + 0.7, py + 0.7, rr * 0.8, 0, 2 * PI); x.fill(); }
  for (let i = 0; i < 14; i++) { const px = r() * 256, py = r() * 256, gg = x.createRadialGradient(px, py, 2, px, py, 30 + r() * 40); gg.addColorStop(0, 'rgba(40,24,30,0.5)'); gg.addColorStop(1, 'rgba(40,24,30,0)'); x.fillStyle = gg; x.fillRect(0, 0, 256, 256); }
  AVO = texOf(c, { repeat: true }); return AVO;
}
let AVOG = null;
// an egg: round at the bottom, narrower at the stem (unit, centred; scaled by the instance)
export function avocadoGeo() {
  if (AVOG) return AVOG;
  const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - 0.32 * y : 1 + 0.04 * y; p.setXYZ(i, p.getX(i) * k, y * 1.28, p.getZ(i) * k); }
  g.computeVertexNormals(); AVOG = g; return g;
}
export const avocadoMaterial = () => new THREE.MeshStandardMaterial({ map: avocadoSkin(), roughness: 0.62, metalness: 0, color: '#FFFFFF' });

/* ---------------------------------------------------------------------- a basket -- */
let GRID = null;
function gridAlpha() {
  if (GRID) return GRID; const [c, x] = canvas(64, 64); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#FFF';
  for (let i = 0; i < 64; i += 16) { x.fillRect(i, 0, 5, 64); x.fillRect(0, i, 64, 5); } GRID = new THREE.CanvasTexture(c); GRID.wrapS = GRID.wrapT = THREE.RepeatWrapping; GRID.userData.keep = true; return GRID;
}
// a hand basket (local: its foot on y 0, long along x): a solid base, grid walls, a rim, two folded handles
export function basket(K, x, y, z, { ry = 0, rx = 0, rz = 0, color = '#C8282A', parent = K.group, handles = true } = {}) {
  const G = K.grp(x, y, z, ry, parent); G.rotation.x = rx; G.rotation.z = rz;
  const solid = K.std({ color, roughness: 0.5 }), wall = new THREE.MeshStandardMaterial({ color, roughness: 0.5, alphaMap: gridAlpha(), alphaTest: 0.5, side: THREE.DoubleSide });
  wall.alphaMap.repeat.set(4, 2); wall.userData.keep = true;
  const L = 0.42, W = 0.28, H = 0.21;
  K.box(L - 0.04, 0.02, W - 0.04, solid, 0, 0, 0, { parent: G });
  for (const [px, pz, sx, ry2] of [[0, W / 2, L, 0], [0, -W / 2, L, 0], [L / 2, 0, W, PI / 2], [-L / 2, 0, W, PI / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, H), wall); p.position.set(px, H / 2 + 0.01, pz); p.rotation.y = ry2; p.userData.keep = true; G.add(p); }
  for (const [px, pz, sx, sz] of [[0, W / 2, L, 0.02], [0, -W / 2, L, 0.02], [L / 2, 0, 0.02, W], [-L / 2, 0, 0.02, W]]) K.box(sx + 0.01, 0.025, sz + 0.01, solid, px, H - 0.01, pz, { parent: G, shadow: false });
  if (handles) for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.009, 6, 16, PI), K.std({ color: '#1A1A1C', roughness: 0.5 })); t.position.set(0, H, s * (W / 2 + 0.004)); t.rotation.x = s * 1.45; G.add(t); }
  return G;
}

/* -------------------------------------------------------------------- the register -- */
function screenCanvas() {
  const [c, x] = canvas(256, 160); x.fillStyle = '#0E1A24'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#1E6AB8'; x.fillRect(0, 0, 256, 22);
  x.fillStyle = '#E8F4FF'; x.font = '700 13px Arial'; x.textAlign = 'left'; x.fillText('SALE  #0418', 8, 15); x.textAlign = 'right'; x.fillText('18:02', 248, 15);
  const L = [['AVOCADO x2', '3.00'], ['BROCCOLI 1.2 lb', '2.39'], ['TORTILLAS', '3.49'], ['LIMES x4', '1.00']]; x.font = '600 12px Arial';
  L.forEach(([a, b], i) => { x.textAlign = 'left'; x.fillStyle = '#CFE2F2'; x.fillText(a, 10, 44 + i * 18); x.textAlign = 'right'; x.fillText(b, 246, 44 + i * 18); });
  x.fillStyle = '#2E8A4A'; x.fillRect(8, 122, 240, 30); x.fillStyle = '#FFFFFF'; x.font = '800 16px Arial'; x.textAlign = 'left'; x.fillText('TOTAL', 16, 143); x.textAlign = 'right'; x.fillText('9.88', 240, 143);
  return c;
}
function keypadCanvas() {
  const [c, x] = canvas(256, 192); x.fillStyle = '#22262A'; x.fillRect(0, 0, 256, 192);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { x.fillStyle = i >= 4 ? (j < 2 ? '#3A6AA8' : j === 4 ? '#2E8A4A' : '#5A5E64') : '#D8DADE'; x.fillRect(8 + i * 41, 8 + j * 36, 36, 30); x.fillStyle = i >= 4 ? '#FFFFFF' : '#222'; x.font = '700 13px Arial'; x.textAlign = 'center'; x.fillText(i < 3 && j < 3 ? String(7 - j * 3 + i) : ['', 'CLR', 'QTY', '', 'TOTAL'][j] || '·', 26 + i * 41, 28 + j * 36); }
  return c;
}
// the register: a cash drawer, a keypad, the clerk's screen on its arm, a customer's pole display, the card reader, the
// receipt printer (local: on the counter's top at y 0, the clerk at -z, the customer at +z)
export function register(K, x, y, z, { ry = 0, parent = K.group, peripherals = true } = {}) {
  const G = K.grp(x, y, z, ry, parent), body = K.std({ color: '#2A2C30', roughness: 0.4, metalness: 0.2 }), dark = K.std({ color: '#141518', roughness: 0.35 });
  K.box(0.42, 0.11, 0.4, body, 0, 0, 0, { parent: G, r: 0.012 }); K.box(0.36, 0.004, 0.005, dark, 0, 0.05, 0.2, { parent: G, shadow: false });
  K.box(0.03, 0.012, 0.03, K.mat.chrome, 0, 0.05, 0.205, { parent: G, shadow: false });
  const kp = K.grp(0, 0.11, -0.06, 0, G); K.box(0.3, 0.035, 0.2, body, 0, 0, 0, { parent: kp, r: 0.008 }); const kt = K.tex(keypadCanvas()); K.plane(0.28, 0.18, K.std({ map: kt, roughness: 0.5 }), 0, 0.037, 0, { parent: kp, rx: -PI / 2 + 0.12 });
  const arm = K.grp(0, 0.11, -0.16, 0, G); K.box(0.04, 0.16, 0.04, dark, 0, 0, 0, { parent: arm });
  const sc = K.grp(0, 0.24, 0.0, 0, arm); sc.rotation.x = -0.25; sc.rotation.y = PI; K.box(0.3, 0.2, 0.025, dark, 0, -0.1, 0, { parent: sc, r: 0.006 });
  const st = K.tex(screenCanvas()); K.plane(0.27, 0.17, K.std({ map: st, emissive: '#FFFFFF', emissiveMap: st, emissiveIntensity: 0.9, roughness: 0.25 }), 0, 0, 0.0135, { parent: sc });
  // (the customer's display: a pole, a small green-on-black line of the total)
  const pd = K.grp(0.17, 0.11, 0.1, 0, G); K.cyl(0.012, 0.012, 0.22, K.mat.steel, 0, 0, 0, { parent: pd, seg: 8 });
  { const [c2, x2] = canvas(256, 64); x2.fillStyle = '#060A06'; x2.fillRect(0, 0, 256, 64); x2.fillStyle = '#5AF28A'; x2.font = '700 30px monospace'; x2.textAlign = 'center'; x2.fillText('TOTAL  9.88', 128, 44); const t = K.tex(c2);
    K.box(0.18, 0.06, 0.04, dark, 0, 0.22, 0, { parent: pd, r: 0.006 }); K.plane(0.16, 0.045, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 1.2 }), 0, 0.25, 0.021, { parent: pd }); }
  // (the card reader on its stand, toward the customer; the receipt printer beside the drawer, a curl of paper)
  // (q2: the market's counter places its own modelled reader and printer, market-dress.js: peripherals false)
  if (!peripherals) return G;
  const cr = K.grp(-0.28, 0, 0.12, 0, G); K.box(0.08, 0.02, 0.1, dark, 0, 0, 0, { parent: cr }); const cd = K.box(0.075, 0.13, 0.025, body, 0, 0.02, 0, { parent: cr, r: 0.006 }); cd.rotation.x = -0.35;
  K.box(0.05, 0.035, 0.004, K.std({ color: '#0A1410', emissive: '#4AC8E8', emissiveIntensity: 0.7 }), 0, 0.11, 0.03, { parent: cr, shadow: false }).rotation.x = -0.35;
  const pr = K.grp(-0.3, 0, -0.12, 0, G); K.box(0.14, 0.1, 0.16, K.std({ color: '#E8E8E4', roughness: 0.5 }), 0, 0, 0, { parent: pr, r: 0.01 }); const pp = K.box(0.07, 0.002, 0.09, K.mat.paper, 0, 0.1, 0.05, { parent: pr, shadow: false }); pp.rotation.x = 0.5;
  return G;
}

/* --------------------------------------------------------------------- the coolers -- */
// a bay of glass-door coolers along local x (its doors at local +z, the room's side), n doors of dw: a lit cabinet, wire
// shelves, bottles and cans faced up behind each door, a light strip down each mullion, the header sign above
export function cooler(K, x, y, z, { ry = 0, n = 5, dw = 1.0, h = 1.9, on = true, parent = K.group, seed = 4401, header = null } = {}) {
  const G = K.grp(x, y, z, ry, parent), W = n * dw, D = 0.62;
  const shell = K.std({ color: '#2A2D32', roughness: 0.4, metalness: 0.5 }), inner = K.std({ color: '#E6ECF0', emissive: '#DCEBFA', emissiveIntensity: on ? 0.14 : 0.02, roughness: 0.6 });
  K.box(W + 0.1, h + 0.25, 0.04, shell, 0, 0, -D / 2, { parent: G }); K.box(W + 0.1, 0.12, D, shell, 0, 0, 0, { parent: G }); K.box(W + 0.1, 0.18, D, shell, 0, h + 0.07, 0, { parent: G });
  for (const s of [-1, 1]) K.box(0.05, h + 0.25, D, shell, s * (W / 2 + 0.025), 0, 0, { parent: G });
  K.box(W, h - 0.12, 0.01, inner, 0, 0.12, -D / 2 + 0.03, { parent: G, shadow: false });
  const wire = K.std({ color: '#C8CCD2', roughness: 0.35, metalness: 0.7 }), shelves = [0.14, 0.56, 0.98, 1.4], items = [], r = rng(seed);
  for (const sy of shelves) { K.box(W, 0.012, D - 0.12, wire, 0, sy, -0.04, { parent: G, shadow: false });
    // (bottles at the front, two deep; a shelf of cans and cartons now and then)
    const kinds = sy === 0.98 ? ['can', 'carton'] : sy === 0.14 ? ['carton', 'bottle'] : ['bottle'];
    for (let i = 0; i < n; i++) facings(r, { x0: -W / 2 + i * dw + 0.06, x1: -W / 2 + (i + 1) * dw - 0.06, y: sy + 0.012, z: D / 2 - 0.14, kinds, depth: 2, maxH: 0.36, out: items }); }
  goodsMesh(K, items, { parent: G, glow: on ? 0.22 : 0 });
  // (the doors: black frames, the glass dark and glossy, a handle; a light strip down each mullion)
  const glass = K.std({ color: '#203040', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }), frame = K.std({ color: '#141518', roughness: 0.4, metalness: 0.5 });
  const strip = K.std({ color: '#FFFFFF', emissive: '#E8F4FF', emissiveIntensity: on ? 2.2 : 0 });
  for (let i = 0; i <= n; i++) { const px = -W / 2 + i * dw; K.box(0.05, h - 0.06, 0.05, frame, px, 0.12, D / 2 - 0.02, { parent: G, shadow: false }); K.box(0.012, h - 0.2, 0.012, strip, px, 0.18, D / 2 - 0.05, { parent: G, shadow: false }); }
  for (let i = 0; i < n; i++) { const px = -W / 2 + (i + 0.5) * dw; K.box(dw - 0.05, h - 0.12, 0.008, glass, px, 0.12, D / 2 - 0.01, { parent: G, shadow: false }); K.box(dw, 0.045, 0.05, frame, px, h - 0.01, D / 2 - 0.02, { parent: G, shadow: false }); K.box(dw, 0.045, 0.05, frame, px, 0.12, D / 2 - 0.02, { parent: G, shadow: false });
    K.box(0.025, 0.6, 0.035, K.mat.chrome, px + dw / 2 - 0.1, 0.75, D / 2 + 0.02, { parent: G, shadow: false }); }
  if (header) K.box(W + 0.1, 0.2, 0.03, K.std({ map: header, emissive: '#FFFFFF', emissiveMap: header, emissiveIntensity: on ? 0.55 : 0 }), 0, h + 0.07, D / 2 + 0.005, { parent: G, shadow: false });
  return G;
}

/* --------------------------------------------------------------- the street outside -- */
// the far side of a Tenderloin street: four- and five-storey walk-ups, cream, buff and pale green brick, bay columns,
// fire escapes; the ground floor's shops (a liquor store, a laundromat, a hotel's door, a cafe, a pho house) under their
// awnings, their signs in plain words. One canvas per (look, seed); the windows lit at night
const SFAC = new Map();
const SHOPS = [['LIQUOR · DELI', '#1E5A3A'], ['LAUNDROMAT', '#2E5A8C'], ['HOTEL · ROOMS', '#5A1E24'], ['CAFE', '#7A4A1E'], ['PHO', '#B8321E'], ['CHECKS CASHED', '#3A3A8C'], ['NAILS', '#8C2E6A'], ['TAQUERIA', '#C8821E']];
export function streetFacade({ night = false, golden = false, seed = 3301, w = 2048, h = 1024 } = {}) {
  const key = [night, golden, seed].join('|'); if (SFAC.has(key)) return SFAC.get(key);
  const [c, x] = canvas(w, h), r = rng(seed), ground = h * 0.86, tones = ['#D8C8A8', '#C8B08A', '#BFC4A8', '#D2B89A', '#B89A82', '#E0D4BC', '#A8B4B0'];
  x.clearRect(0, 0, w, h);
  let x0 = 0, k = 0;
  while (x0 < w) {
    const bw = 300 + r() * 220, top = h * (0.08 + r() * 0.22), tone = tones[Math.floor(r() * tones.length)], base = night ? shade(tone, 0.25) : golden ? shade(tone, 1.0) : tone;
    x.fillStyle = base; x.fillRect(x0, top, bw, ground - top);
    // (the brick's courses, faint; the cornice)
    x.fillStyle = 'rgba(0,0,0,0.05)'; for (let yy = top; yy < ground; yy += 6) x.fillRect(x0, yy, bw, 1);
    x.fillStyle = shade(base, 0.78); x.fillRect(x0 - 6, top - 14, bw + 12, 16); x.fillStyle = shade(base, 1.12); x.fillRect(x0 - 6, top - 18, bw + 12, 5);
    for (let i = 0; i < bw; i += 14) { x.fillStyle = shade(base, 0.7); x.fillRect(x0 + i, top + 2, 6, 7); }
    // (the floors: windows in bays, a bay window's column down the middle of some)
    const floors = Math.floor((ground - top - 130) / 92), cols = Math.max(3, Math.floor(bw / 70)), cw = bw / cols;
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
      const wx = x0 + i * cw + cw * 0.2, wy = top + 26 + f * 92, ww = cw * 0.6, wh = 58;
      x.fillStyle = shade(base, 0.82); x.fillRect(wx - 4, wy - 4, ww + 8, wh + 10);
      const lit = night && r() < 0.42; const gg = x.createLinearGradient(0, wy, 0, wy + wh);
      if (lit) { gg.addColorStop(0, '#FFD89A'); gg.addColorStop(1, '#C88A48'); } else if (night) { gg.addColorStop(0, '#141824'); gg.addColorStop(1, '#0A0C12'); } else { gg.addColorStop(0, golden ? '#E8B888' : '#9AB4CC'); gg.addColorStop(0.5, '#4A5868'); gg.addColorStop(1, '#2A323C'); }
      x.fillStyle = gg; x.fillRect(wx, wy, ww, wh);
      if (!night && r() < 0.5) { x.fillStyle = 'rgba(236,228,210,0.9)'; x.fillRect(wx, wy, ww, wh * (0.2 + r() * 0.5)); }
      x.fillStyle = shade(base, 1.15); x.fillRect(wx - 3, wy + wh, ww + 6, 5); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(wx + ww / 2 - 1, wy, 2, wh);
    }
    // (a fire escape down the front of one building in two: landings, rails, ladders, its shadow)
    if (r() < 0.6) { const fx = x0 + bw * (0.2 + r() * 0.3), fw = bw * 0.42; x.strokeStyle = night ? 'rgba(10,10,12,0.9)' : 'rgba(30,28,26,0.9)'; x.lineWidth = 2;
      for (let f = 0; f < floors; f++) { const ly = top + 26 + f * 92 + 66; x.fillStyle = 'rgba(20,18,16,0.85)'; x.fillRect(fx, ly, fw, 4); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(fx + 4, ly + 4, fw, 16);
        for (let i = 0; i <= fw; i += 7) x.fillRect(fx + i, ly - 22, 1.5, 22); x.fillRect(fx, ly - 22, fw, 2);
        if (f < floors - 1) { x.beginPath(); x.moveTo(fx + fw * 0.15, ly); x.lineTo(fx + fw * 0.55, ly + 92); x.stroke(); x.beginPath(); x.moveTo(fx + fw * 0.15 + 8, ly); x.lineTo(fx + fw * 0.55 + 8, ly + 92); x.stroke(); } } }
    // (the ground floor: a shop under its awning, a sign in plain words; a doorway beside it)
    const [name, col] = SHOPS[(k + Math.floor(r() * 3)) % SHOPS.length], sy = ground - 120;
    x.fillStyle = night ? '#141210' : shade(base, 0.6); x.fillRect(x0, sy - 30, bw, 150);
    const gw = bw * 0.62, gx = x0 + bw * 0.08, gl = x.createLinearGradient(0, sy, 0, ground);
    if (night) { gl.addColorStop(0, '#FFE2A8'); gl.addColorStop(1, '#8A5A2E'); } else { gl.addColorStop(0, '#2A2C30'); gl.addColorStop(0.5, golden ? '#6A5848' : '#4A5460'); gl.addColorStop(1, '#1A1C20'); }
    x.fillStyle = gl; x.fillRect(gx, sy + 14, gw, 106);
    if (!night) { x.fillStyle = 'rgba(255,230,200,0.18)'; x.beginPath(); x.moveTo(gx + gw * 0.2, sy + 14); x.lineTo(gx + gw * 0.45, sy + 14); x.lineTo(gx + gw * 0.25, ground); x.lineTo(gx, ground); x.closePath(); x.fill(); }
    for (let i = 0; i < 18; i++) { x.fillStyle = `hsla(${Math.floor(r() * 360)},45%,${night ? 60 : 40}%,0.7)`; x.fillRect(gx + 10 + r() * (gw - 20), sy + 60 + r() * 50, 6, 8); }
    x.fillStyle = col; x.beginPath(); x.moveTo(gx - 10, sy - 26); x.lineTo(gx + gw + 10, sy - 26); x.lineTo(gx + gw + 22, sy + 16); x.lineTo(gx - 22, sy + 16); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.14)'; for (let i = 0; i < gw + 20; i += 24) x.fillRect(gx - 10 + i, sy - 26, 12, 42);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(gx - 22, sy + 16, gw + 44, 6);
    x.font = '800 26px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = night ? '#FFF2D0' : '#F6F0E2'; x.fillText(name, gx + gw / 2, sy - 6);
    if (night) { x.shadowColor = '#FF5A3A'; x.shadowBlur = 12; x.fillStyle = '#FF7A5A'; x.font = 'italic 800 20px Arial'; x.fillText('OPEN', gx + gw * 0.82, sy + 40); x.shadowBlur = 0; }
    const dx = gx + gw + 18; x.fillStyle = night ? '#0A0908' : '#2A221C'; x.fillRect(dx, sy + 10, Math.min(60, bw * 0.2), 110); x.fillStyle = 'rgba(200,170,90,0.8)'; x.fillRect(dx + 4, sy + 4, Math.min(52, bw * 0.18), 6);
    // (a building's own edge: a thin dark seam to the next)
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(x0 + bw - 2, top, 3, ground - top);
    x0 += bw; k++;
  }
  // (the pavement's edge at the foot, a parking meter or two, a tree's trunk)
  x.fillStyle = night ? '#1A1A1C' : '#A8A49A'; x.fillRect(0, ground, w, h - ground);
  for (let i = 0; i < 6; i++) { const px = r() * w; x.fillStyle = '#2A2A2C'; x.fillRect(px, ground - 60, 4, 70); x.fillRect(px - 5, ground - 72, 14, 16); }
  const t = texOf(c); SFAC.set(key, t); return t;
}
// the street outside a shop's glass, built in depth: the near pavement and the kerb, a one-way street (white lane lines,
// no centre line), cars parked at both kerbs, the far pavement and the storefronts opposite, the sky over them; a haze
// between for the distance. Local frame: the shop's front wall at z, the street toward -z, x along it; lit by the hour.
// (q2: the parked cars are the city's own traffic models (streetkit.js parkRow: glass, lamps, varied models and paint;
// they had been blue boxes on disc wheels, one after another); the street tree the city's London plane (it had been a
// faceted green blob); the storefronts opposite run 64 m, wider than any lens through the glass or the door takes in, so
// no edge of them and no flat beige void shows; the sky over them the hour's gradient, not the phase's flat colour)
export function streetOutlook(K, ph, { x = 0, z, width = 64, street = 13, walk = 3.2, seed = 3301, parent = K.group } = {}) {
  const night = !!ph.lit, golden = ph.phase === 'golden' || ph.phase === 'dawn', G = K.grp(x, 0, z, 0, parent);
  const tint = (k) => new THREE.Color(ph.tint[0] * k, ph.tint[1] * k, ph.tint[2] * k);
  const basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); m.userData.keep = true; return m; };
  const flat = (w, d, m, px, py, pz) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -PI / 2; p.position.set(px, py, pz); p.userData.keep = true; G.add(p); return p; };
  // (the pavement: slabs; the kerb's face; the street: asphalt with the lane lines of a one-way street)
  { const [c, cx] = canvas(256, 256), r = rng(seed); cx.fillStyle = '#B4AEA2'; cx.fillRect(0, 0, 256, 256); cx.fillStyle = 'rgba(60,56,50,0.35)'; for (let i = 0; i <= 256; i += 64) { cx.fillRect(i, 0, 2, 256); cx.fillRect(0, i, 256, 2); }
    for (let i = 0; i < 400; i++) { cx.fillStyle = `rgba(${r() < 0.5 ? 40 : 220},${r() < 0.5 ? 40 : 210},${r() < 0.5 ? 40 : 200},0.08)`; cx.fillRect(r() * 256, r() * 256, 3, 3); }
    const t = texOf(c, { repeat: true }); t.repeat.set(width / 2.4, walk / 2.4);
    const m = basic({ map: t, color: tint(night ? 0.32 : golden ? 0.95 : 1.0) }); flat(width, walk, m, 0, 0.005, -walk / 2 - 0.02);
    const fm = basic({ map: t.clone(), color: tint(night ? 0.28 : golden ? 0.82 : 0.9) }); fm.map.repeat.set(width / 2.4, 1); flat(width, walk, fm, 0, 0.005, -walk - street - walk / 2); }
  K.box(width, 0.16, 0.18, basic({ color: tint(night ? 0.35 : golden ? 0.92 : 0.95).multiply(new THREE.Color('#C8C2B4')) }), 0, -0.01, -walk - 0.05, { parent: G, shadow: false });
  K.box(width, 0.16, 0.18, basic({ color: tint(night ? 0.3 : 0.85).multiply(new THREE.Color('#BAB4A6')) }), 0, -0.01, -walk - street + 0.05, { parent: G, shadow: false });
  { const [c, cx] = canvas(512, 512), r = rng(seed + 1); cx.fillStyle = '#4A4A4C'; cx.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { cx.fillStyle = `rgba(${r() < 0.5 ? 20 : 120},${r() < 0.5 ? 20 : 120},${r() < 0.5 ? 22 : 118},0.12)`; cx.fillRect(r() * 512, r() * 512, 2, 2); }
    // (a one-way street: white dashed lines between its lanes, a solid edge line by each kerb; no yellow)
    cx.fillStyle = '#E8E6DE'; const lanes = [0.36, 0.64]; for (const f of lanes) for (let i = 0; i < 512; i += 64) cx.fillRect(i, f * 512 - 3, 36, 6);
    cx.fillRect(0, 0.08 * 512, 512, 4); cx.fillRect(0, 0.92 * 512, 512, 4);
    const t = texOf(c, { repeat: true }); t.repeat.set(width / 12, 1);
    flat(width, street, basic({ map: t, color: tint(night ? 0.3 : golden ? 0.9 : 0.95) }), 0, -0.02, -walk - street / 2); }
  // (cars at both kerbs, nose to tail, gaps between: the city's traffic models, parked, their lamps dark; a gap kept
  // clear in front of the shop's own door at the near kerb)
  { const near = kerbCars({ x0: -width * 0.4, x1: width * 0.4, z: -walk - 1.1, flip: false, seed: seed + 2, fill: 0.8, skip: [[1.0, 3.2]] });
    K.pending.push(parkedFleet(G, [...near, ...kerbCars({ x0: -width * 0.4, x1: width * 0.4, z: -walk - street + 1.1, flip: true, seed: seed + 5, fill: 0.85, only: near.models })])); }
  // (two street trees in their wells on the near pavement, the city's own; a cobra-head street light between them)
  for (const [px, sd] of [[-width * 0.14, 0.31], [width * 0.16, 0.67]]) {
    if (!streetTree(G, { x: px, z: -walk + 0.75, s: 0.62, species: 0, variant: sd > 0.5 ? 1 : 0, yaw: sd * 6, seed: sd })) {
      const trunk = K.std({ color: '#3A2E24', roughness: 0.9 }); K.cyl(0.09, 0.12, 2.6, trunk, px, 0, -walk + 0.75, { parent: G }); }
    K.box(1.1, 0.03, 1.1, K.std({ color: '#3A3026', roughness: 1 }), px, 0.0, -walk + 0.75, { parent: G, shadow: false });
  }
  streetLight(K, width * 0.03, -walk + 0.4, PI, { night, parent: G });
  // (the storefronts opposite: one canvas across, standing on the far pavement; the sky behind; a haze in front of it)
  const FD = walk + street + walk, FW = width, FH = FW / 2;
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), basic({ map: streetFacade({ night, golden, seed }), transparent: true, color: tint(night ? 1.0 : golden ? 1.04 : 1.0) })); p.position.set(0, FH * 0.5 - FH * 0.14, -FD); p.userData.keep = true; G.add(p); }
  // (the sky: the hour's own gradient (deep blue over, warm low by evening, the night's navy over a sodium glow), wide
  // enough for the door's oblique look; q1's was the phase's flat colour, a beige wall at six in the evening)
  { const [c, cx] = canvas(64, 256), g = cx.createLinearGradient(0, 0, 0, 256), sk = night ? ['#060A18', '#141C34', '#3A2E34'] : golden ? ['#6E96C8', '#C8B49C', '#F2D2A6'] : ph.phase === 'fog' ? ['#9AA6B2', '#C2C8CE', '#D8DADA'] : ['#5E8CC8', '#9EBEDC', '#E2DCD0'];
    g.addColorStop(0, sk[0]); g.addColorStop(0.62, sk[1]); g.addColorStop(1, sk[2]); cx.fillStyle = g; cx.fillRect(0, 0, 64, 256);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(FW * 3, FW * 1.2), basic({ map: texOf(c) })); sky.position.set(0, FW * 0.42, -FD - 30); sky.userData.keep = true; G.add(sky); }
  // (the light across the street: a warm haze by day, the fog's veil; the night's sodium glow low)
  { const haze = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), basic({ color: night ? '#3A2A1E' : golden ? '#F2C896' : (ph.veilColor || '#DCE2E8'), transparent: true, opacity: night ? 0.12 : golden ? 0.16 : Math.max(0.1, (ph.veil || 0) * 0.6), depthWrite: false }));
    haze.position.set(0, FH * 0.36, -FD + 1.5); haze.userData.keep = true; G.add(haze); }
  return G;
}
