// Mog City story runner: a story's own block, dressed on the city's street where its scenes play (Hotel Week, quality
// loop round 2, places). Mission 02's Ellis St at Leavenworth: the city's building there had an unbroken dark ground floor
// (no doors, shutters or signs), the kerbs were bare, and Reyes Market's front (the green frame, the OPEN sign) was
// nowhere on the street where the favour is walked. Built here, in front of the city's own building:
//   - the ground floor's bays, each its own storefront between pilasters under the sign band: a roll-down shutter, the
//     liquor store, Reyes Market (its green frame, the glass with the shop's lit inside and its lettering, the door
//     with its bell, the OPEN sign lit), the SRO hotel's door under its HOTEL · ROOMS awning, the cafe under its awning,
//     a second shutter (the same awnings and signs seen through the market's glass, goods.js streetFacade)
//   - the kerb: litter cans, news boxes, the bus stop's pole, two street lights; the parked cars are the city's own
//     traffic models along both kerbs (streetkit.js parkedFleet), where the street has room beside its outer lanes
//   buildBlock({ night, seed, len }) -> { group, K, market: [x0, x1] }   local: x along the street, the building's face
//                                         at z 0, the pavement toward +z (to the kerb at `walk`), y up
// Nothing fetched but the library's scans the kit already uses; no brand, no logo (plain words in plain type).
import * as THREE from 'three/webgpu';
import { kit } from './setkit.js';
import { newsBox, busStop, bin, streetLight } from './streetkit.js';

const PI = Math.PI;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function signTex(lines, { w = 1024, h = 160, bg = '#141414', fg = '#F2E8C8', font = '800 96px Arial', sub = '600 44px Arial', border = null } = {}) {
  const [c, x] = canvas(w, h); x.fillStyle = bg; x.fillRect(0, 0, w, h); if (border) { x.strokeStyle = border; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (lines.length === 1) { x.font = font; x.fillText(lines[0], w / 2, h / 2 + 4); } else { x.font = font; x.fillText(lines[0], w / 2, h * 0.38); x.font = sub; x.fillText(lines[1], w / 2, h * 0.78); }
  return c;
}
// a shop's inside seen through its glass: shelves of colour, a counter, the lights (lit at night, dimmer by day)
function insideTex(kind, night, seed) {
  const [c, x] = canvas(512, 256), r = rng(seed);
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, night ? '#F2E2B8' : '#8A8678'); g.addColorStop(1, night ? '#B89868' : '#3A3832'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  if (kind === 'liquor') {
    // (a liquor store's back wall of bottles: shelves of them, each a body, a shoulder and a neck, amber, green, clear,
    // the light's stripe down each; the cooler doors' glow at the right; the counter's front low across)
    x.fillStyle = night ? '#3A2E22' : '#2A2620'; x.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 4; j++) { const sy = 56 + j * 50; x.fillStyle = night ? '#C8B48A' : '#6A6258'; x.fillRect(0, sy, 380, 3);
      for (let px = 4; px < 376;) { const bw = 7 + r() * 5, bh = 30 + r() * 12, col = ['#5A2A0A', '#2E4A1E', '#C8D0C8', '#7A3A10', '#1E1E1E', '#B88A3A', '#3A1A2A'][Math.floor(r() * 7)];
        x.fillStyle = col; x.fillRect(px, sy - bh * 0.62, bw, bh * 0.62); x.beginPath(); x.moveTo(px, sy - bh * 0.62); x.quadraticCurveTo(px + bw / 2, sy - bh * 0.8, px + bw, sy - bh * 0.62); x.fill(); x.fillRect(px + bw * 0.35, sy - bh, bw * 0.3, bh * 0.25);
        x.fillStyle = 'rgba(255,240,210,0.35)'; x.fillRect(px + 1.5, sy - bh * 0.6, 1.5, bh * 0.5); x.fillStyle = 'rgba(240,232,210,0.8)'; x.fillRect(px + 1, sy - bh * 0.4, bw - 2, bh * 0.16);
        px += bw + 1 + r() * 2; } }
    const cg = x.createLinearGradient(390, 0, 512, 0); cg.addColorStop(0, '#DCEBF6'); cg.addColorStop(1, '#9AB4C8'); x.fillStyle = cg; x.fillRect(392, 20, 120, 200); x.fillStyle = '#141414'; for (let i = 0; i < 3; i++) x.fillRect(392 + i * 40, 20, 4, 200);
    x.fillStyle = 'rgba(30,24,18,0.9)'; x.fillRect(0, 214, 512, 42);
  } else if (kind === 'market') {
    // (a grocery's inside past the glass: the ceiling's tubes, a gondola's end faced up toward the window, the aisles'
    // shelves running back in perspective, goods in a grocer's colours (facings of one product, then the next), the
    // yellow price strips, the coolers' glow at the back)
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(255,252,240,0.9)'; x.fillRect(40 + i * 120, 6, 80, 5); }
    x.fillStyle = night ? 'rgba(220,240,255,0.55)' : 'rgba(200,220,235,0.35)'; x.fillRect(0, 24, 512, 40);
    const PAL = ['#B8432E', '#E0B44A', '#3E6E8E', '#7FA35A', '#E8E2D4', '#8C5A3A', '#C97A4A', '#2E5E4A', '#D8C8A0', '#5A4A7A'];
    for (let j = 0; j < 4; j++) { const sy = 80 + j * 40; let px = 0;
      while (px < 512) { const col = PAL[Math.floor(r() * PAL.length)], n = 2 + Math.floor(r() * 4), bw = 7 + r() * 6, bh = 16 + r() * 12;
        for (let k = 0; k < n && px < 512; k++) { x.fillStyle = col; x.fillRect(px, sy - bh, bw - 1, bh); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(px, sy - bh * 0.62, bw - 1, 3); px += bw; } px += 2; }
      x.fillStyle = '#E8C83A'; x.fillRect(0, sy, 512, 3); x.fillStyle = 'rgba(60,56,50,0.8)'; x.fillRect(0, sy + 3, 512, 3); }
    if (kind === 'market') { for (let i = 0; i < 4; i++) { x.fillStyle = ['#3F7A2E', '#C8321E', '#E8B41E', '#2E3A1C'][i]; x.beginPath(); x.ellipse(70 + i * 70, 226, 30, 14, 0, 0, PI * 2); x.fill(); x.fillStyle = '#6A4A2E'; x.fillRect(40 + i * 70, 228, 62, 28); } }
  } else if (kind === 'cafe') {
    x.fillStyle = 'rgba(60,40,28,0.7)'; x.fillRect(0, 170, 512, 86); for (let i = 0; i < 5; i++) { x.fillStyle = '#2A1E16'; x.fillRect(40 + i * 96, 120, 54, 6); x.fillRect(64 + i * 96, 126, 6, 60); }
    x.fillStyle = '#F2E8D0'; x.fillRect(320, 30, 160, 70); x.fillStyle = '#2A2A2A'; for (let i = 0; i < 6; i++) x.fillRect(332, 42 + i * 9, 80 + (i * 13) % 50, 3);
    for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(255,220,150,0.9)'; x.beginPath(); x.arc(50 + i * 85, 14, 7, 0, PI * 2); x.fill(); }
  } else if (kind === 'flowers') {
    // (hwsr places-2: a flower shop's inside past the glass: buckets on tiered stands in reds, whites and pinks, the cooler's glow)
    x.fillStyle = night ? '#E8DCC0' : '#A8A494'; x.fillRect(0, 0, 512, 256); const cg = x.createLinearGradient(380, 0, 512, 0); cg.addColorStop(0, '#E8F4F8'); cg.addColorStop(1, '#B8D0DC'); x.fillStyle = cg; x.fillRect(384, 24, 128, 200);
    for (let j = 0; j < 3; j++) { const sy = 120 + j * 44; x.fillStyle = '#5A4430'; x.fillRect(0, sy + 20, 380, 6); for (let i = 0; i < 9; i++) { const bx = 12 + i * 41 + j * 8; x.fillStyle = '#3A4A54'; x.fillRect(bx, sy, 28, 22); const col = ['#C8203A', '#F4F0E8', '#EC8AB0', '#E8B83A', '#6A9A7A'][(i + j) % 5]; for (let k = 0; k < 9; k++) { x.fillStyle = col; x.beginPath(); x.arc(bx + 4 + r() * 22, sy - 4 - r() * 14, 5 + r() * 3, 0, PI * 2); x.fill(); } } }
  } else if (kind === 'lobby') {
    x.fillStyle = '#5A1E24'; x.fillRect(180, 0, 150, 256); x.fillStyle = 'rgba(30,20,14,0.6)'; for (let j = 0; j < 8; j++) x.fillRect(190, 20 + j * 30, 130, 4);
  }
  if (!night) { x.fillStyle = 'rgba(200,210,220,0.18)'; x.fillRect(0, 0, 512, 256); }
  return c;
}
let SHUT = null;
function shutterTex() {
  if (SHUT) return SHUT; const [c, x] = canvas(256, 256); x.fillStyle = '#8A8E92'; x.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) { x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(0, y, 256, 2); x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, y + 6, 256, 2); }
  // (a tag or two, the grime at the foot)
  x.fillStyle = 'rgba(30,30,40,0.55)'; x.font = 'italic 900 46px Arial'; x.fillText('ZEK', 40, 150); x.fillStyle = 'rgba(160,40,40,0.4)'; x.font = 'italic 900 34px Arial'; x.fillText('RX', 160, 200);
  const g = x.createLinearGradient(0, 180, 0, 256); g.addColorStop(0, 'rgba(40,30,20,0)'); g.addColorStop(1, 'rgba(40,30,20,0.45)'); x.fillStyle = g; x.fillRect(0, 180, 256, 76);
  SHUT = c; return c;
}
// the bays along the ground floor, left to right as the street sees them (x along the street, the face at z 0)
const BAYS = [
  { kind: 'shutter', w: 5.6, lease: true },
  { kind: 'liquor', w: 6.2, sign: ['LIQUOR · DELI', 'BEER · WINE · ICE'], col: '#1E5A3A', awning: null },
  { kind: 'market', w: 7.2 },
  { kind: 'hotel', w: 3.6, awning: '#5A1E24', words: 'HOTEL · ROOMS' },
  { kind: 'cafe', w: 6.0, awning: '#7A4A1E', words: 'CAFE' },
  { kind: 'shutter', w: 5.0 },
  { kind: 'laundry', w: 5.6, sign: ['LAUNDROMAT', 'WASH · DRY · FOLD'], col: '#2E5A8C' },
];
const BAYS0 = BAYS;
// (q3: the far side of the street, opposite the market: the favour's insert looks across Ellis from in front of Jake, and
// the city's building there had no ground floor at all (loop2-10: a cream wall, a sidewalk with no shops). The Tenderloin's
// other kerb: a shuttered front, a nail salon, a noodle shop under its awning, a check-cashing counter, a corner grocery.
// Plain words in plain type, no brand. `inside` is the shop seen through its glass (insideTex))
export const ACROSS = [
  { kind: 'phones', inside: 'lobby', w: 5.0, sign: ['PHONE REPAIR', 'SCREENS · BATTERIES · CASES'], col: '#1E3A6A' },
  { kind: 'shutter', w: 5.2, lease: true },
  { kind: 'shutter', w: 5.0 },
  { kind: 'nails', inside: 'lobby', w: 5.4, sign: ['NAILS · SPA', 'WALK-INS WELCOME'], col: '#8C2E5A' },
  { kind: 'pho', inside: 'cafe', w: 6.4, awning: '#1E4A3A', words: 'PHO · NOODLES · BANH MI' },
  { kind: 'checks', inside: 'lobby', w: 5.8, sign: ['CHECKS CASHED', 'MONEY ORDERS · BILL PAY'], col: '#B88A1E' },
  { kind: 'shutter', w: 4.6 },
  { kind: 'corner', inside: 'liquor', w: 6.0, sign: ['CORNER GROCERY', 'SNACKS · DRINKS · ICE'], col: '#7A1E1E' },
  { kind: 'taqueria', inside: 'cafe', w: 5.6, awning: '#8C3A1E', words: 'TAQUERIA · BURRITOS' },
  { kind: 'shutter', w: 4.8 },
];
// the pavement in front of a frontage, its own concrete over the city's (q3: the city's sidewalk read as brown planks under
// the golden hour, loop2-10): 1.5 m flags with their scored joints running along the kerb, each flag its own tone, the
// grime at the wall's foot, a few dark spots of old gum, the kerb's smooth band; following the ground along the street
let PAVE = null;
function paveTex() {
  if (PAVE) return PAVE; const [c, x] = canvas(1024, 512), r = rng(4411);
  // (the tile: 4 flags along x by 2 across z, 1.5 m each = 6 m x 3 m)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const t = 0.9 + r() * 0.18; const v = Math.round(158 * t), g = Math.round(155 * t), b = Math.round(146 * t);
    x.fillStyle = `rgb(${v},${g},${b})`; x.fillRect(i * 256, j * 256, 256, 256);
    for (let k = 0; k < 900; k++) { const q = r(); x.fillStyle = q < 0.5 ? 'rgba(70,66,60,0.18)' : 'rgba(235,232,224,0.22)'; x.fillRect(i * 256 + r() * 256, j * 256 + r() * 256, 1 + r() * 2, 1 + r() * 2); }
    const sg = x.createRadialGradient(i * 256 + 128 + (r() - 0.5) * 120, j * 256 + 128 + (r() - 0.5) * 120, 4, i * 256 + 128, j * 256 + 128, 150);
    sg.addColorStop(0, `rgba(60,56,50,${0.04 + r() * 0.1})`); sg.addColorStop(1, 'rgba(60,56,50,0)'); x.fillStyle = sg; x.fillRect(i * 256, j * 256, 256, 256); }
  // (the scored joints: a dark groove with a lit lip)
  x.fillStyle = 'rgba(40,38,34,0.75)'; for (let i = 0; i <= 4; i++) x.fillRect(i * 256 - 2, 0, 4, 512); for (let j = 0; j <= 2; j++) x.fillRect(0, j * 256 - 2, 1024, 4);
  x.fillStyle = 'rgba(240,236,226,0.35)'; for (let i = 0; i < 4; i++) x.fillRect(i * 256 + 2, 0, 2, 512); for (let j = 0; j < 2; j++) x.fillRect(0, j * 256 + 2, 1024, 2);
  // (old gum, dark flat spots; a hairline crack)
  for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(40,38,36,${0.35 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * 1024, r() * 512, 2 + r() * 4, 2 + r() * 3, r() * 3, 0, PI * 2); x.fill(); }
  x.strokeStyle = 'rgba(50,46,42,0.5)'; x.lineWidth = 1.5; x.beginPath(); let px = 300, py = 40; x.moveTo(px, py); for (let k = 0; k < 14; k++) { px += 8 + r() * 14; py += (r() - 0.3) * 18; x.lineTo(px, py); } x.stroke();
  PAVE = c; return c;
}
function pavement(K, { x0, x1, walk, dy, parent = K.group }) {
  // (from the wall to the kerb's edge less the curb's top: a strip, a vertex every metre along, each at the ground there)
  const n = Math.max(2, Math.ceil(x1 - x0)), z1 = walk - 0.14, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = dy(x) + 0.014;
    for (const z of [0.02, z1 - 0.32, z1]) { pos.push(x, y, z); uv.push(x / 6, z / 3); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 3; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const t = K.tex(paveTex()); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, K.std({ map: t, roughness: 0.9, metalness: 0 })); m.receiveShadow = true; m.castShadow = false; m.name = 'hw-pavement'; m.userData.keep = true; parent.add(m);
  // (the grime along the wall's foot: a dark band fading out over the first half metre)
  { const [c, x] = canvas(8, 64), gg = x.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, 'rgba(30,26,22,0.45)'); gg.addColorStop(1, 'rgba(30,26,22,0)'); x.fillStyle = gg; x.fillRect(0, 0, 8, 64);
    const gp = [], gu = [], gi = []; for (let i = 0; i <= n; i++) { const xx = x0 + ((x1 - x0) * i) / n, y = dy(xx) + 0.018; gp.push(xx, y, 0.02, xx, y, 0.6); gu.push(0, 0, 0, 1); } for (let i = 0; i < n; i++) { const a = i * 2; gi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const gg2 = new THREE.BufferGeometry(); gg2.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg2.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gg2.setIndex(gi); gg2.computeVertexNormals();
    const gm = new THREE.Mesh(gg2, new THREE.MeshStandardMaterial({ map: K.tex(c), transparent: true, depthWrite: false, roughness: 1 })); gm.userData.keep = true; gm.renderOrder = 1; parent.add(gm); }
  return m;
}
// (q3: `bays` the frontage's bays (BAYS: the market's side, centred on the market; ACROSS: the far side, centred on its
// middle), `kerb` 'full' (the market's: cans, news boxes, the bus stop, meters) or 'light' (a can and a lamp), `pave` its
// own concrete pavement)
export function buildBlock({ night = false, seed = 3301, walk = 3.4, bayOk = null, dy = () => 0, bays: BAYS_ = BAYS, kerb = 'full', pave = true, day5 = false, closed = false } = {}) {
  // (hwsr places-2, S4-P4: Day Five (Missions 09 and 10), the market shuttered and Rosa's flower shop in the SRO hotel's
  // bay next door; Act I's block (day5 false) exactly as it was)
  const BAYS = day5 && BAYS_ === BAYS0 ? BAYS_.map((b) => (b.kind === 'hotel' ? { kind: 'flowers', inside: 'flowers', w: b.w, awning: '#2E5A3A', words: 'FLOWERS', sign: ['FLOWERS', 'CUT FLOWERS · BUNCHES · ORDERS'], col: '#2E4A34' } : b)) : BAYS_;
  const G = new THREE.Group(); G.name = 'hw-block';
  const K = kit(G, { night });
  // (a phone's draw budget: plain materials shared by their parameters, so the bake merges every piece of one colour
  // into one draw; only the awnings and the kerb's furniture cast shadows, the storefronts lie flat on the city's wall)
  { const std0 = K.std, memo = new Map(); K.std = (o = {}) => { if (o.map || o.emissiveMap || o.alphaMap || o.transparent) return std0(o); const k = JSON.stringify(o); if (!memo.has(k)) memo.set(k, std0(o)); return memo.get(k); }; }
  const M = K.mat, Hg = 4.4, total = BAYS.reduce((a, b) => a + b.w, 0);
  const pil = K.std({ color: '#B8AE9C', roughness: 0.85 }), dark = K.std({ color: '#1E2022', roughness: 0.6 }), bulk = K.std({ color: '#2A2C2E', roughness: 0.7 });
  const green = K.std({ color: '#2E5E4A', roughness: 0.45 }), glassM = (map, k) => K.std({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: k, roughness: 0.08, metalness: 0.1 });
  // (the market's middle at x 0: the bays laid out round it)
  const mIdx = BAYS.findIndex((b) => b.kind === 'market');
  let x0 = mIdx < 0 ? -total / 2 : -(BAYS.slice(0, mIdx).reduce((a, b) => a + b.w, 0) + BAYS[mIdx].w / 2);
  const xStart = x0;
  const out = { group: G, K, market: null, bays: [] };
  // (the cornice of the ground floor over all of them, the sign band's frame)
  for (const b of BAYS) {
    const xa = x0, xb = x0 + b.w, cx = (xa + xb) / 2, w = b.w; x0 = xb;
    if (bayOk && !bayOk(cx, w)) continue;
    out.bays.push({ kind: b.kind, x: cx, w });
    const B = K.grp(cx, dy(cx), 0, 0);
    // (the pilasters at the bay's ends, the sign band's fascia over it, a dark bulkhead under the glass)
    for (const s of [-1, 1]) K.box(0.4, Hg, 0.32, pil, s * (w / 2 - 0.2), 0, 0.16, { parent: B });
    K.box(w, 0.9, 0.3, pil, 0, Hg - 0.9, 0.15, { parent: B }); K.box(w + 0.05, 0.12, 0.42, pil, 0, Hg - 0.05, 0.21, { parent: B });
    const iw = w - 0.8;
    if (b.kind === 'shutter') {
      // (a roll-down gate over a closed shop: its slats, the box over it, the guide rails, a padlock at the foot)
      const t = K.tex(shutterTex()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(iw / 2.5, 1.4);
      K.box(iw, Hg - 1.0, 0.06, K.std({ map: t, roughness: 0.5, metalness: 0.5 }), 0, 0, 0.12, { parent: B });
      K.box(iw + 0.1, 0.4, 0.3, K.std({ color: '#5A5E62', roughness: 0.5, metalness: 0.5 }), 0, Hg - 1.3, 0.2, { parent: B });
      for (const s of [-1, 1]) K.box(0.06, Hg - 1.0, 0.1, M.steel, s * iw / 2, 0, 0.15, { parent: B, shadow: false });
      K.box(0.06, 0.08, 0.04, M.brass, 0.3, 0.06, 0.17, { parent: B, shadow: false });
      if (b.lease) { const st = signTex(['FOR LEASE', '415 · 555 · 0187'], { w: 768, h: 160, bg: '#F2EEE2', fg: '#B81E1E', font: '900 80px Arial', sub: '700 40px Arial' });
        K.box(1.4, 0.3, 0.02, K.std({ map: K.tex(st), roughness: 0.6 }), -iw * 0.15, 1.6, 0.16, { parent: B, shadow: false }); }
      K.box(w - 0.4, 0.75, 0.02, dark, 0, Hg - 0.82, 0.31, { parent: B, shadow: false });
      continue;
    }
    if (b.kind === 'market' && day5 && !closed) { // (integrate: M14's closed grille (places-3) wins over Day Five's (places-2))
      // (Day Five: the roll-down grille down over the green frame to the pavement, its box under the sign, the guide rails, the
      // padlock; a hand-written card taped to it, marker on white, one corner curling: CLOSED · FAMILY EMERGENCY)
      const t = K.tex(shutterTex()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(iw / 2.5, 1.2);
      K.box(iw, 2.95, 0.05, K.std({ map: t, roughness: 0.5, metalness: 0.5 }), 0, 0, 0.3, { parent: B });
      K.box(iw + 0.1, 0.38, 0.3, K.std({ color: '#5A5E62', roughness: 0.5, metalness: 0.5 }), 0, 2.95, 0.26, { parent: B });
      for (const sx of [-1, 1]) K.box(0.06, 3.0, 0.1, M.steel, sx * iw / 2, 0, 0.3, { parent: B, shadow: false });
      K.box(0.07, 0.09, 0.05, M.brass, -iw / 2 + 1.2, 0.04, 0.35, { parent: B, shadow: false });
      const [cc, cx2] = canvas(512, 384); cx2.fillStyle = '#FAFAF6'; cx2.fillRect(0, 0, 512, 384); cx2.fillStyle = '#16181C'; cx2.textAlign = 'center';
      cx2.font = '900 104px "Marker Felt", "Comic Sans MS", Arial'; cx2.fillText('CLOSED', 256, 150); cx2.font = '700 58px "Marker Felt", "Comic Sans MS", Arial'; cx2.fillText('FAMILY', 256, 250); cx2.fillText('EMERGENCY', 256, 320);
      cx2.fillStyle = 'rgba(230,226,200,0.7)'; cx2.fillRect(10, 0, 90, 30); cx2.fillRect(412, 0, 90, 30);
      const card = K.box(0.62, 0.46, 0.004, K.std({ map: K.tex(cc), roughness: 0.85 }), 0.25, 1.35, 0.33, { parent: B, shadow: false }); card.rotation.z = -0.04;
      const curl = K.box(0.1, 0.1, 0.004, K.std({ color: '#ECEAE2', roughness: 0.85 }), 0.25 + 0.27, 1.35, 0.36, { parent: B, shadow: false }); curl.rotation.set(0.7, 0.5, -0.3);
    }
    if (b.kind === 'market') {
      out.market = [xa, xb];
      // (q3: the market's door on the pavement, for a lens or a mark that wants him coming out of it: runner.js W.hwBlocks)
      out.marks = { door: [xa + 0.4 + 0.75, 0, 0.9], window: [(xa + xb) / 2 + 0.85, 0, 1.2] };
      // (Reyes Market from the street: the door at the left as one faces it (inside, it is at the right of the glass),
      // the display window to its right in the green frame, the lettering on the glass, the OPEN sign lit, flyers)
      const fr = (ww, hh, px, py, pz = 0.2) => K.box(ww, hh, 0.12, green, px, py, pz, { parent: B });
      const doorX = -w / 2 + 0.4 + 0.75, winX0 = doorX + 0.85, winX1 = w / 2 - 0.4, winW = winX1 - winX0, winC = (winX0 + winX1) / 2;
      K.box(winW, 0.55, 0.22, bulk, winC, 0, 0.14, { parent: B });
      // (hwsr places-3: closed (M14's drive past, the night before the reopening): the shop dark inside, its grille down)
      const it = K.tex(insideTex('market', closed ? false : night, seed + 1));
      K.box(winW, 2.25, 0.02, glassM(it, closed ? 0.06 : night ? 0.9 : 0.35), winC, 0.55, 0.1, { parent: B, shadow: false });
      fr(winW + 0.1, 0.1, winC, 0.55); fr(winW + 0.1, 0.1, winC, 2.8); for (const s of [-1, 0, 1]) fr(0.08, 2.25, winC + (s * winW) / 2 + (s ? -s * 0.04 : 0), 0.55);
      K.box(winW, 0.035, 0.05, green, winC, 0.55 + 2.25 * 0.62, 0.24, { parent: B, shadow: false });
      // (the door: glass in its green frame, the push bar, the hours on the glass, the bell over it)
      const dt = K.tex(insideTex('market', night, seed + 2));
      K.box(1.0, 2.3, 0.04, glassM(dt, night ? 0.8 : 0.3), doorX, 0.02, 0.08, { parent: B, shadow: false });
      fr(1.12, 0.1, doorX, 2.32); for (const s of [-1, 1]) fr(0.08, 2.4, doorX + s * 0.54, 0);
      K.box(0.7, 0.04, 0.06, M.steel, doorX, 1.05, 0.14, { parent: B, shadow: false });
      const hrs = signTex(['OPEN 7 DAYS', '7AM – 10PM'], { w: 512, h: 160, bg: '#F2EEE2', fg: '#141414', font: '800 60px Arial', sub: '700 46px Arial' });
      K.box(0.36, 0.12, 0.005, K.std({ map: K.tex(hrs), roughness: 0.6 }), doorX, 1.55, 0.105, { parent: B, shadow: false });
      // (the sign over it, hand-painted: the shop's name on the fascia, cream on its green)
      const sg = signTex(['REYES MARKET', 'GROCERIES · PRODUCE · SINCE 1987'], { w: 1536, h: 220, bg: '#2E5E4A', fg: '#F2E8C8', font: '900 128px Georgia, serif', sub: 'italic 700 48px Georgia, serif', border: '#E8C25A' });
      K.box(w - 0.6, 0.72, 0.04, K.std({ map: K.tex(sg), roughness: 0.6, emissive: '#FFFFFF', emissiveMap: K.tex(sg), emissiveIntensity: night ? 0.35 : 0.05 }), 0, Hg - 0.84, 0.31, { parent: B, shadow: false });
      // (the window's lettering in gold, the OPEN sign's tubes lit in it, the flyers)
      { const [c, x] = canvas(1024, 160); x.clearRect(0, 0, 1024, 160); x.fillStyle = '#E8C25A'; x.font = '700 92px Arial'; x.textAlign = 'center'; x.fillText('REYES MARKET', 512, 112);
        const t = K.tex(c); K.plane(Math.min(2.6, winW - 0.3), 0.4, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), winC, 2.4, 0.125, { parent: B }); }
      { const [c, x] = canvas(512, 200); x.clearRect(0, 0, 512, 200); x.shadowColor = '#FF2A3A'; x.shadowBlur = 24; x.fillStyle = '#FF6A7A'; x.font = 'italic 900 170px Arial'; x.textAlign = 'center'; x.fillText('OPEN', 256, 160);
        const t = K.tex(c); if (!closed && !day5) K.plane(0.8, 0.32, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: new THREE.Color(3.6, 1.6, 1.8), fog: false }), winX1 - 0.7, 1.75, 0.13, { parent: B }); }
      // (closed: the roll-down grille down over the glass and the door, its housing over them, and the hand-lettered card
      // taped to it at a passing driver's eye: marker on white, big enough to read from the kerb lane)
      if (closed) { const [gc, gx] = canvas(256, 256); gx.fillStyle = '#6A6E72'; gx.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 12) { gx.fillStyle = 'rgba(30,32,34,0.85)'; gx.fillRect(0, y + 5, 256, 4); gx.fillStyle = 'rgba(210,214,218,0.5)'; gx.fillRect(0, y, 256, 2); } for (let x0 = 0; x0 < 256; x0 += 32) { gx.fillStyle = 'rgba(20,20,22,0.7)'; for (let y = 0; y < 256; y += 12) gx.fillRect(x0 + 6, y + 4, 18, 5); }
        const gt = K.tex(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set((w - 0.7) / 1.2, 2.3); const gm = K.std({ map: gt, roughness: 0.5, metalness: 0.6 });
        K.box(w - 0.7, 2.75, 0.04, gm, 0, 0.05, 0.3, { parent: B }); K.box(w - 0.5, 0.36, 0.34, K.std({ color: '#4A4E52', roughness: 0.5, metalness: 0.5 }), 0, 2.8, 0.2, { parent: B }); K.box(w - 0.7, 0.06, 0.08, M.steel, 0, 0.05, 0.33, { parent: B, shadow: false });
        const [cc, cx2] = canvas(768, 512); cx2.fillStyle = '#FBFAF6'; cx2.fillRect(0, 0, 768, 512); cx2.fillStyle = '#141414'; cx2.textAlign = 'center'; cx2.font = '900 120px "Marker Felt", "Comic Sans MS", Arial'; cx2.fillText('OPENING', 384, 200); cx2.fillText('SATURDAY', 384, 350); cx2.strokeStyle = '#141414'; cx2.lineWidth = 8; cx2.beginPath(); cx2.moveTo(120, 400); cx2.quadraticCurveTo(384, 440, 650, 395); cx2.stroke();
        for (const [tx, ty, rz] of [[40, 30, 0.3], [728, 30, -0.3], [40, 482, -0.3], [728, 482, 0.3]]) { cx2.save(); cx2.translate(tx, ty); cx2.rotate(rz); cx2.fillStyle = 'rgba(220,214,190,0.85)'; cx2.fillRect(-40, -14, 80, 28); cx2.restore(); }
        const card = K.box(0.9, 0.6, 0.004, K.std({ map: K.tex(cc), roughness: 0.85, emissive: '#FFFFFF', emissiveMap: K.tex(cc), emissiveIntensity: night ? 0.12 : 0 }), winC - 0.2, 1.05, 0.325, { parent: B, shadow: false }); card.rotation.z = 0.03; }
      for (const [fx, fy, t] of [[winX0 + 0.35, 1.0, 'ROOM FOR RENT'], [winX0 + 0.75, 0.95, 'LOST CAT'], [winC + 0.3, 1.05, 'POTLUCK SAT']]) { const c = signTex([t], { w: 256, h: 320, bg: '#F6F4EC', fg: '#262626', font: '700 34px Arial' }); K.box(0.24, 0.3, 0.004, K.std({ map: K.tex(c), roughness: 0.9 }), fx, fy, 0.122, { parent: B, shadow: false }); }
      // (the produce stand out front on the pavement: two slatted bins under the window, a hand-lettered card)
      if (!closed && !day5) for (const [px, col] of [[winC - 0.6, '#C8321E'], [winC + 0.6, '#3F7A2E']]) { K.box(0.9, 0.62, 0.4, K.std({ color: '#7A5634', roughness: 0.8 }), px, 0, 0.46, { parent: B });
        const fr2 = []; const r = rng(seed + px * 10); for (let i = 0; i < 40; i++) fr2.push([px + (r() - 0.5) * 0.8, 0.66 + r() * 0.08, 0.46 + (r() - 0.5) * 0.32]);
        const ms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), K.std({ color: col, roughness: 0.4 }), fr2.length); const o = new THREE.Object3D(); fr2.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); ms.setMatrixAt(i, o.matrix); }); ms.castShadow = true; B.add(ms); }
      continue;
    }
    // (the others: a shop's glass in a dark frame over its bulkhead, its door at one side)
    const doorAt = b.kind === 'hotel' ? 0 : -w / 2 + 0.4 + 0.6, glassX0 = b.kind === 'hotel' ? null : doorAt + 0.7, glassW = b.kind === 'hotel' ? 0 : w / 2 - 0.4 - glassX0;
    if (b.kind !== 'hotel') {
      const gc = glassX0 + glassW / 2, it = K.tex(insideTex(b.inside || (b.kind === 'laundry' ? 'lobby' : b.kind), night, seed + cx * 3));
      K.box(glassW, 0.6, 0.22, bulk, gc, 0, 0.14, { parent: B });
      K.box(glassW, 2.4, 0.02, glassM(it, night ? 0.85 : b.kind === 'cafe' ? 0.4 : 0.3), gc, 0.6, 0.1, { parent: B, shadow: false });
      for (const yy of [0.6, 3.0]) K.box(glassW + 0.1, 0.08, 0.1, dark, gc, yy, 0.18, { parent: B, shadow: false });
      K.box(0.9, 2.5, 0.04, glassM(K.tex(insideTex(b.inside || b.kind, night, seed + cx * 5)), night ? 0.7 : 0.25), doorAt, 0.02, 0.08, { parent: B, shadow: false });
      for (const s of [-1, 1]) K.box(0.07, 2.55, 0.1, dark, doorAt + s * 0.48, 0, 0.16, { parent: B, shadow: false });
    } else {
      // (the SRO hotel: a narrow door of dark wood with a wired-glass light, the buzzer panel beside it, its transom with
      // the number, the rates on a card; the rest of the bay plain under the awning)
      K.box(1.1, 2.4, 0.06, K.std({ color: '#2A1A12', roughness: 0.5 }), 0, 0.06, 0.08, { parent: B });
      K.box(0.5, 0.8, 0.02, glassM(K.tex(insideTex('lobby', night, seed + 9)), night ? 0.7 : 0.2), 0, 1.3, 0.12, { parent: B, shadow: false });
      K.box(1.3, 0.1, 0.14, dark, 0, 2.46, 0.12, { parent: B }); K.box(1.1, 0.4, 0.02, glassM(K.tex(signTex(['671'], { w: 512, h: 180, bg: '#1A1410', fg: '#E8C25A', font: 'italic 800 120px Georgia, serif' })), night ? 0.6 : 0.15), 0, 2.56, 0.1, { parent: B, shadow: false });
      K.box(0.14, 0.32, 0.03, M.steel, 0.75, 1.2, 0.12, { parent: B }); for (let i = 0; i < 6; i++) K.box(0.03, 0.02, 0.01, M.black, 0.75, 1.26 + i * 0.035, 0.14, { parent: B, shadow: false });
      K.box(0.36, 0.26, 0.005, K.std({ map: K.tex(signTex(['ROOMS', 'WEEKLY · MONTHLY'], { w: 512, h: 360, bg: '#F2EEE2', fg: '#5A1E24', font: '900 110px Arial', sub: '700 50px Arial' })), roughness: 0.6 }), -0.95, 1.5, 0.11, { parent: B, shadow: false });
      for (const s of [-1, 1]) K.box(0.6, 2.4, 0.06, K.std({ color: '#3A3634', roughness: 0.8 }), s * 1.0, 0.06, 0.06, { parent: B });
    }
    // (an awning: a sloped stripe canvas on its frame, its valance with the words, over the glass and the door)
    if (b.awning) {
      const at = new THREE.CanvasTexture((() => { const [c, x] = canvas(256, 128); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#EDE6D6' : b.awning; x.fillRect(i * 32, 0, 32, 128); } x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(0, 110, 256, 18); return c; })());
      at.colorSpace = THREE.SRGBColorSpace; at.wrapS = THREE.RepeatWrapping; at.repeat.set(Math.max(1, (w - 0.6) / 2), 1); at.userData.keep = true;
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, 1.5), K.std({ map: at, roughness: 0.85, side: THREE.DoubleSide })); aw.position.set(0, 3.25, 0.85); aw.rotation.x = -PI / 2 + 0.55; aw.castShadow = true; aw.userData.shadow = true; B.add(aw);
      const vt = signTex([b.words], { w: 1024, h: 96, bg: b.awning, fg: '#F6F0E2', font: '800 70px Arial' });
      K.box(w - 0.5, 0.3, 0.02, K.std({ map: K.tex(vt), roughness: 0.8 }), 0, 2.48, 1.5, { parent: B, shadow: false });
      for (const s of [-1, 1]) K.cyl(0.015, 0.015, 1.5, M.black, s * (w / 2 - 0.3), 2.75, 0.75, { parent: B, rx: PI / 2 - 0.55, seg: 6, shadow: false });
    }
    if (b.kind === 'flowers') {
      // (hwsr places-2: Rosa's on the pavement: the door held open, a stepped stand of carnation buckets, bunches wired to a
      // rail under the glass; marks rosa (at the buckets) and jake (2.5 m off along the pavement toward the market))
      const leaf = K.box(0.9, 2.45, 0.04, K.std({ color: '#2A3A30', roughness: 0.5 }), 0, 0.02, 0, { parent: K.grp(doorAt - 0.45, 0, 0.12, -1.1, B), shadow: false }); leaf.position.x = 0.45;
      const r2 = rng(seed + 77), wood = K.std({ color: '#6A5038', roughness: 0.75 }), bk = [], hd = [], lv = [], sx0 = 0.25;
      for (let t = 0; t < 3; t++) { const y = t * 0.3, z = 1.25 - t * 0.3; K.box(1.9, 0.04, 0.32, wood, sx0, y + 0.26, z, { parent: B }); for (const e of [-1, 1]) K.box(0.05, y + 0.28, 0.05, wood, sx0 + e * 0.92, 0, z, { parent: B });
        for (let i = 0; i < 5; i++) { const bx = sx0 - 0.76 + i * 0.38, by = y + 0.3; bk.push([bx, by + 0.14, z, 0.14, 0.28, 0.14, 0, ['#3A4A5A', '#4A4E52', '#2E3A3A'][i % 3]]); const col = ['#C8203A', '#F4F0E8', '#EC8AB0', '#D8304A', '#F4F0E8'][(i + t) % 5];
          for (let k = 0; k < 13; k++) { const a = r2() * PI * 2, rr = r2() * 0.08; hd.push([bx + Math.cos(a) * rr, by + 0.4 + r2() * 0.1, z + Math.sin(a) * rr, 0.038, 0.03, 0.038, r2() * 6, col]); if (k < 4) lv.push([bx + Math.cos(a) * rr, by + 0.33, z + Math.sin(a) * rr, 0.012, 0.12, 0.012, 0, '#4A7A3A', (r2() - 0.5) * 0.5, (r2() - 0.5) * 0.5]); } } }
      const inst = (geo, mat, list) => { const I = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, y, z, a, bb, cc, ry, col, rx = 0, rz = 0], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(a, bb, cc); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, c.set(col)); }); I.instanceMatrix.needsUpdate = true; I.castShadow = false; I.receiveShadow = true; I.userData.keep = true; B.add(I); return I; };
      inst(new THREE.CylinderGeometry(0.5, 0.42, 1, 10), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.2 }), bk);
      inst(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.85 }), hd);
      inst(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), lv);
      // (the rail under the glass with bunches wired to it, each in kraft paper)
      K.cyl(0.018, 0.018, glassW + 0.2, M.steel, glassX0 + glassW / 2, 0.95, 0.42, { parent: B, rz: PI / 2, seg: 8 }).position.y = 0.95;
      for (const sx of [-1, 1]) K.box(0.03, 0.95, 0.03, M.steel, glassX0 + glassW / 2 + sx * (glassW / 2), 0, 0.42, { parent: B });
      const wrap = [], bh = []; for (let i = 0; i < 5; i++) { const bx = glassX0 + 0.25 + i * ((glassW - 0.5) / 4); wrap.push([bx, 0.78, 0.46, 0.09, 0.36, 0.09, 0, '#B08A5A', PI]); const col = ['#C8203A', '#EC8AB0', '#F4F0E8', '#C8203A', '#E8B83A'][i]; for (let k = 0; k < 7; k++) bh.push([bx + (r2() - 0.5) * 0.12, 1.0 + r2() * 0.06, 0.46 + (r2() - 0.5) * 0.1, 0.035, 0.03, 0.035, 0, col]); }
      inst(new THREE.ConeGeometry(1, 1, 8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), wrap); inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.85 }), bh);
      out.marks = { ...(out.marks || {}), rosa: [cx + sx0 + 0.2, 0, 1.75], jake: [cx + sx0 - 2.1, 0, 2.35], florist: [cx, 0, 0.9] };
    }
    if (b.sign) { const st = signTex(b.sign, { w: 1536, h: 220, bg: b.col, fg: '#FFFFFF', font: '900 120px Arial', sub: '700 52px Arial' }); const t = K.tex(st);
      K.box(w - 0.6, 0.72, 0.04, K.std({ map: t, roughness: 0.5, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: night ? 0.6 : 0.08 }), 0, Hg - 0.84, 0.31, { parent: B, shadow: false }); }
    else K.box(w - 0.4, 0.75, 0.02, dark, 0, Hg - 0.82, 0.31, { parent: B, shadow: false });
    if (b.kind === 'liquor') { const [c, x] = canvas(512, 160); x.clearRect(0, 0, 512, 160); x.shadowColor = '#3AA0FF'; x.shadowBlur = 20; x.fillStyle = '#7AC8FF'; x.font = '900 92px Arial'; x.textAlign = 'center'; x.fillText('ATM · ICE', 256, 110);
      K.plane(0.9, 0.28, new THREE.MeshBasicMaterial({ map: K.tex(c), transparent: true, depthWrite: false, color: new THREE.Color(2.2, 2.6, 3.4), fog: false }), glassX0 + glassW / 2, 2.4, 0.115, { parent: B }); }
  }
  out.len = total; out.x0 = xStart; out.x1 = xStart + total;
  if (pave) pavement(K, { x0: xStart - 1.5, x1: xStart + total + 1.5, walk, dy });
  const kz = walk - 0.55, onGround = (o, x) => { o.position.y = dy(x); return o; };
  if (kerb !== 'full') {
    // (the far kerb: a can and a lamp, the meters)
    onGround(bin(K, -4.2, kz), -4.2); onGround(streetLight(K, 6.5, walk - 0.35, 0, { night }), 6.5);
    for (const mx of [-8, 1.5, 10]) { const P = K.grp(mx, dy(mx), walk - 0.4, 0); K.cyl(0.03, 0.035, 1.15, M.steel, 0, 0, 0, { parent: P, seg: 8 }); K.box(0.16, 0.26, 0.12, K.std({ color: '#4A4E54', roughness: 0.4, metalness: 0.5 }), 0, 1.15, 0, { parent: P, r: 0.02 }); }
    K.bake(); G.traverse((o) => { if (o.isMesh && !o.userData.shadow) o.castShadow = false; });
    return out;
  }
  // the kerb's furniture: litter cans, news boxes, the bus stop, two street lights, set back from the kerb's edge
  for (const bx of [-11.5, 9.8, 6.4]) onGround(bin(K, bx, kz), bx);
  [[4.2, 'FREE WEEKLY', '#B8241C', '#FFFFFF'], [4.75, 'THE DAILY', '#1E4A8C', '#FFFFFF'], [5.3, 'APARTMENTS', '#E8C21E', '#141414']].forEach(([nx, word, bg, fg]) => onGround(newsBox(K, nx, kz - 0.05, 0, { word, bg, fg }), nx));
  onGround(busStop(K, 13.5, walk - 0.4, 0, { route: '27' }), 13.5);
  for (const lx of [-15, 12]) onGround(streetLight(K, lx, walk - 0.35, 0, { night }), lx);
  // (a fire hydrant, and the kerb's meters)
  K.prop('fire-hydrant', -6.5, dy(-6.5), walk - 0.45, { s: 1 });
  for (const mx of [-9, -3, 3.2, 16]) { const P = K.grp(mx, dy(mx), walk - 0.4, 0); K.cyl(0.03, 0.035, 1.15, M.steel, 0, 0, 0, { parent: P, seg: 8 }); K.box(0.16, 0.26, 0.12, K.std({ color: '#4A4E54', roughness: 0.4, metalness: 0.5 }), 0, 1.15, 0, { parent: P, r: 0.02 }); }
  // (round 3, the phone's draws in Doug's ride: the block's pieces merged by look and its signs' and windows' pictures on
  // atlases (setkit.js K.bake); nothing here changes a material after it is built)
  G.traverse((o) => { if (o.isMesh && !o.userData.shadow) o.castShadow = false; });
  K.bake({ look: true, atlas: true, shadows: false });
  return out;
}
