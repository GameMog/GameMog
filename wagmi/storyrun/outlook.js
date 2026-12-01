// Mog City story runner: Room 1412's one outlook (Hotel Week, quality loops 1 and 2). The view from the fourteenth floor
// of 495 Geary, used at every hour: the same buildings by day and by night, so the 08:00 frame and the 00:12 frame are
// one city. Three layers in depth through the glass (parallax as the lens moves): the far skyline (the towers downtown
// and, behind them, the Bay Bridge over the water to the east, the East Bay's hills beyond with a fog bank low over
// them), the mid-rise blocks across Geary, and the near roofs far below the window. Drawn in the page (no bytes
// fetched), each layer's buildings laid out once from a seed and painted for the phase.
// (q2: by day the towers and the bay read through the sheers (stronger tones, the marine layer a bank low over the
// water and the hills, not a white veil over the whole window: 03 had been a near-white card); the near roofs sit well
// below the sill (they had shown at sill height on the phone, a dark slab and a water tank's gable like a little house);
// at night every building its own windows: their size and spacing, the share lit, warm or cool, whole floors on, blinds
// half down, a television's blue (14 had been one square repeated on one grid); the roof band that crossed the towers
// is gone (the near roofs are below the sill, their parapets with lights); the bridge's deck and towers lit, its cables
// a string of lights)
import * as THREE from 'three/webgpu';
import { rainTexture } from './setkit.js';

const PI = Math.PI;
const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
const mix = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return '#' + A.lerp(B, t).getHexString(); };
const W = 2048, H = 1024, HOR = H * 0.5;
// (q3: Union Square in the mid layer's gap: the plaza two blocks east down Geary, below the window in its lower third
// (the subtitle at 03: "Union Square. The cable cars..."): its far side's facades, the granite plaza with its palms
// and the Dewey Monument's column, Powell Street's cable-car line along its near edge)
const SQ = { x0: W * 0.47, x1: W * 0.68 };

// a building's own windows: their cell and gaps, the share of them lit at night, warm or cool, whole floors on, blinds
function winSpec(r, scale = 1) {
  const style = r() < 0.28 ? 'band' : r() < 0.55 ? 'tall' : 'punched';
  const cw = (style === 'band' ? 9 + r() * 6 : style === 'tall' ? 3 + r() * 3 : 4 + r() * 4) * scale, ch = (style === 'band' ? 5 + r() * 3 : style === 'tall' ? 8 + r() * 5 : 5 + r() * 4) * scale;
  return { style, cw, ch, gx: (style === 'band' ? 1 + r() * 1.5 : 2 + r() * 4) * scale, gy: (3 + r() * 5) * scale,
    lit: r() < 0.12 ? 0.04 + r() * 0.08 : 0.2 + r() * 0.6, warm: r() < 0.3 ? 0.15 + r() * 0.3 : 0.55 + r() * 0.4, floors: r() < 0.35 ? 1 + Math.floor(r() * 3) : 0, seed: Math.floor(r() * 1e6) };
}
// (the city, laid out once: every building's place, width, height, crown and windows, by layer)
let PLAN = null;
function plan() {
  if (PLAN) return PLAN; const r = rng(1412);
  const far = [], mid = [], near = [];
  for (let x = 0; x < W * 0.62; x += 14 + r() * 26) far.push({ x, w: 16 + r() * 30, top: HOR - 14 - r() * 60, kind: 'low', tone: r(), win: winSpec(r, 0.45) });
  // (s2q2: the two San Francisco silhouettes the window must read by, as buildings and never a logo: Salesforce Tower, the
  // tallest, a tapering shaft with a rounded top and its open lattice crown; the Transamerica Pyramid to its north, its
  // slender pyramid with the wings near the top and the spire)
  const towers = [[0.30, 48, 345, 'round'], [0.405, 50, 212, 'pyramid'], [0.27, 40, 210, 'flat'], [0.39, 36, 190, 'flat'], [0.33, 30, 170, 'step'], [0.245, 34, 150, 'flat'], [0.41, 30, 140, 'flat'], [0.22, 28, 120, 'flat'], [0.45, 26, 110, 'step'], [0.19, 30, 100, 'flat']];
  for (const [fx, wd, ht, crown] of towers) far.push({ x: W * fx - wd / 2, w: wd, top: HOR - ht, kind: crown, tone: r(), win: winSpec(r, 0.55) });
  // (east of Geary's gap the blocks are lower, their roofs under the horizon: the bay, the bridge and the hills over them)
  // (q3: the blocks across Geary pushed down and apart, their roofs under the horizon with sky and the far city between
  // them (03 had been one wall of tan blocks edge to edge), and none in Union Square's gap, two blocks east down Geary)
  for (let x = -20; x < W;) { const w = 70 + r() * 110, east = x > W * 0.5; if (x + w > SQ.x0 && x < SQ.x1) { x = SQ.x1 + 6; continue; }
    // (s2q2: the blocks' windows nearer the towers' scale, and a few of the blocks west of the square rising past the
    // horizon into the towers' feet, so the two layers overlap and do not stack as two pictures (16 had a hard break))
    const tall = !east && r() < 0.3;
    mid.push({ x, w, top: east ? HOR + 50 + r() * 90 : tall ? HOR - 20 - r() * 60 : HOR + 8 + r() * 110, tone: r(), tank: r() < 0.25, win: winSpec(r, 0.72), crown: r() }); x += w + 6 + r() * 34; }
  // (the near roofs: far below the window, their tops in the lowest band of the layer; the streets between them)
  let x = -40; const streets = []; let geary = false;
  while (x < W) { if (!geary && x > W * 0.44) { streets.push({ x, w: 120 }); x += 120; geary = true; continue; } const wd = 220 + r() * 260; near.push({ x, w: wd, top: H * (0.86 + r() * 0.08), tone: r(), hvac: 1 + Math.floor(r() * 3), door: r() < 0.5, r1: r(), r2: r(), win: winSpec(r, 1.6) }); x += wd; if (r() < 0.6) { streets.push({ x, w: 70 + r() * 40 }); x += streets[streets.length - 1].w; } }
  // (the East Bay's hills beyond the water: a soft ridge line)
  const hills = []; for (let i = 0; i <= 64; i++) { const t = i / 64; hills.push(HOR - 8 - 26 * Math.sin(t * PI * 1.3 + 0.4) ** 2 - 10 * Math.sin(t * 17) * Math.sin(t * 5) - r() * 3); }
  PLAN = { far, mid, near, streets, hills }; return PLAN;
}
const LOOK = {
  day: { far: '#8E9CAE', mid: ['#A49C8C', '#8C939C', '#B6AC9A', '#7A848E'], near: ['#9A907E', '#8A8070', '#A69E8C', '#727880'], glass: '#46627E', lit: 0, street: '#4A4C50', water: '#5E86AE', hills: '#7E8A84', haze: '#BCCADA' },
  golden: { far: '#B8A090', mid: ['#D6B48A', '#C0A086', '#DCBC94', '#A88E78'], near: ['#C8A47C', '#B89070', '#D0B48C', '#987E6E'], glass: '#E09A60', lit: 0.05, street: '#5A4C44', water: '#C8A88A', hills: '#A08C7C', haze: '#E4CDB4' },
  fog: { far: '#98A2AC', mid: ['#9C9A94', '#8C9198', '#A8A69E', '#7E868E'], near: ['#968E82', '#8A847A', '#A09A90', '#7A7E84'], glass: '#5E7084', lit: 0, street: '#5A5C60', water: '#8A9EAE', hills: '#98A0A2', haze: '#D2D8DE' },
  dawn: { far: '#5A5A70', mid: ['#6A6478', '#5E5A6E', '#746C7E', '#545266'], near: ['#5E5664', '#544E5C', '#665E6A', '#4A4652'], glass: '#C8A0A8', lit: 0.25, street: '#2A2630', water: '#7A6E86', hills: '#4A4658', haze: '#8A7A92' },
  dusk: { far: '#2A2A44', mid: ['#3A3450', '#342E48', '#40384E', '#2E2A40'], near: ['#2E2838', '#282232', '#342C3A', '#221E2A'], glass: '#1A1A2A', lit: 0.6, street: '#16141C', water: '#2A2A48', hills: '#1E1C2C' },
  night: { far: '#0C1020', mid: ['#141826', '#101420', '#181C28', '#0E121C'], near: ['#14161E', '#101218', '#181A22', '#0C0E14'], glass: '#0A0C14', lit: 0.45, street: '#0A0A0E', water: '#060A14', hills: '#080A12' },
  late: { far: '#080A14', mid: ['#0E101A', '#0A0C16', '#12141E', '#0A0C12'], near: ['#0E1016', '#0A0C12', '#12141A', '#08090E'], glass: '#06070C', lit: 0.2, street: '#060608', water: '#04060C', hills: '#05060C' },
};
// (round 3, the June evening (setkit.js phaseOf): before the amber hour the late sun is a warm white low in the west,
// behind the room (the window looks east over downtown): the towers' faces to the window take it, their east sides
// fall into a cool shade, under a clear blue sky. ph.warm 0..1 from 15:30; the amber look only with ph.amber)
const warmOf = (ph) => ((ph.phase === 'day' || (ph.phase === 'golden' && ph.amber === false)) ? Math.round((ph.warm || 0) * 4) / 4 : 0);
const LOOKS = new Map();
const lookOf = (ph) => {
  const w = warmOf(ph); if (!w) return LOOK[ph.phase] || LOOK.day;
  const k = 'warm' + w; if (LOOKS.has(k)) return LOOKS.get(k);
  const D = LOOK.day, G = LOOK.golden, t = 0.28 * w, m = (a, b) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : typeof a === 'string' ? mix(a, b, t) : a);
  const L = Object.fromEntries(Object.keys(D).map((q) => [q, m(D[q], G[q])])); L.glass = D.glass; L.water = D.water; L.lit = 0; L.sunSide = w;
  LOOKS.set(k, L); return L;
};
const lookKey = (ph) => ph.phase + '|' + ph.weather + '|' + warmOf(ph);
// (the sun's side of a building by the late afternoon: a warm wash on its face to the window, its side deeper)
function sunWash(x, L, x0, y0, w, h) {
  if (!L.sunSide) return;
  const g = x.createLinearGradient(x0, 0, x0 + w, 0), a = 0.1 + 0.16 * L.sunSide;
  g.addColorStop(0, `rgba(255,${Math.round(222 - 22 * L.sunSide)},${Math.round(178 - 40 * L.sunSide)},${a.toFixed(2)})`); g.addColorStop(0.6, `rgba(255,214,170,${(a * 0.6).toFixed(2)})`); g.addColorStop(1, `rgba(20,34,60,${(0.1 + 0.12 * L.sunSide).toFixed(2)})`);
  x.fillStyle = g; x.fillRect(x0, y0, w, h);
}
const NIGHT_COLS = { warm: ['#FFD796', '#FFC97A', '#FFE2B0', '#F6C88A'], cool: ['#D8E6FF', '#EEF4FF', '#C8D8F0', '#F4F6FF'] };
// a building's windows in its rectangle: by day the glass (the sky in it, some blinds), by night its own share lit
function windows(x, b, x0, y0, w, h, L, S = b.win) {
  const r = rng(S.seed + 7), night = L.lit > 0.2, share = Math.min(0.95, S.lit * (L.lit / 0.45)), floorsOn = new Set();
  const rows = Math.max(1, Math.floor((h - 8) / (S.ch + S.gy)));
  for (let k = 0; k < S.floors; k++) floorsOn.add(Math.floor(r() * rows));
  let row = 0;
  for (let yy = y0 + 5; yy < y0 + h - S.ch; yy += S.ch + S.gy, row++) {
    const allOn = night && floorsOn.has(row), rowDark = night && !allOn && r() < 0.18;
    for (let xx = x0 + 3; xx < x0 + w - S.cw - 2; xx += S.cw + S.gx) {
      const own = r(), tone = r(), blind = r();
      if (night) {
        if (!rowDark && (allOn || own < share)) {
          const cols = tone < S.warm ? NIGHT_COLS.warm : NIGHT_COLS.cool, tv = r() < 0.04;
          x.fillStyle = tv ? '#7AA0FF' : cols[Math.floor(r() * cols.length)]; x.globalAlpha = allOn ? 0.75 + r() * 0.2 : 0.45 + r() * 0.55;
          // (a blind half down: the lit part the lower half; a curtain's warm glow dimmer)
          if (blind < 0.25) x.fillRect(xx, yy + S.ch * 0.45, S.cw, S.ch * 0.55); else x.fillRect(xx, yy, S.cw, S.ch);
          x.globalAlpha = 1;
        } else if (r() < 0.25) { x.fillStyle = 'rgba(40,46,70,0.5)'; x.fillRect(xx, yy, S.cw, S.ch); }
      } else {
        const g = x.createLinearGradient(0, yy, 0, yy + S.ch); g.addColorStop(0, mix(L.glass, '#FFFFFF', 0.25 + tone * 0.2)); g.addColorStop(1, mix(L.glass, '#000000', 0.25)); x.fillStyle = g; x.fillRect(xx, yy, S.cw, S.ch);
        if (blind < 0.3) { x.fillStyle = 'rgba(232,226,212,0.85)'; x.fillRect(xx, yy, S.cw, S.ch * (0.25 + r() * 0.5)); }
        if (L.lit && own < L.lit) { x.fillStyle = '#FFD796'; x.fillRect(xx, yy, S.cw, S.ch); }
      }
    }
  }
}
const CACHE = new Map();
function cached(k, f) { if (!CACHE.has(k)) { const c = f(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; CACHE.set(k, t); } return CACHE.get(k); }
// the far layer: the water, the hills and their fog bank, the bridge, then the towers over them
function farLayer(ph) {
  return cached('far|' + lookKey(ph), () => {
    const [c, x] = canvas(W, H), L = lookOf(ph), P = plan(), lit = L.lit > 0.2, fogDay = ph.phase === 'fog';
    // (the hills across the bay: a ridge, their lights scattered low at night)
    x.fillStyle = L.hills; x.beginPath(); x.moveTo(W * 0.42, HOR + 4); P.hills.forEach((y, i) => x.lineTo(W * 0.42 + (W * 0.58 * i) / 64, y)); x.lineTo(W, HOR + 4); x.closePath(); x.fill();
    if (lit) { const r = rng(91); for (let i = 0; i < 260; i++) { const px = W * 0.42 + r() * W * 0.58, i0 = Math.floor(((px - W * 0.42) / (W * 0.58)) * 64), top = P.hills[Math.min(64, i0)]; const py = top + 3 + r() * (HOR + 2 - top); x.fillStyle = r() < 0.7 ? 'rgba(255,200,130,0.85)' : 'rgba(220,230,255,0.8)'; x.fillRect(px, py, 1.5, 1.5); } }
    // (a fog bank lying low over the hills and the water: a soft band, lit from under by the city at night)
    { const g = x.createLinearGradient(0, HOR - 46, 0, HOR + 10); const fc = lit ? '150,130,140' : fogDay ? '236,238,240' : '226,230,236';
      g.addColorStop(0, `rgba(${fc},0)`); g.addColorStop(0.55, `rgba(${fc},${lit ? 0.35 : fogDay ? 0.85 : 0.45})`); g.addColorStop(1, `rgba(${fc},${lit ? 0.2 : 0.5})`); x.fillStyle = g;
      x.beginPath(); x.moveTo(W * 0.4, HOR - 1); for (let i = 0; i <= 32; i++) { const px = W * 0.4 + (W * 0.6 * i) / 32; x.lineTo(px, HOR - 30 - 14 * Math.sin(i * 0.9) - 8 * Math.sin(i * 2.3)); } x.lineTo(W, HOR - 1); x.closePath(); x.fill(); }
    // (the water east, the bay)
    { const g = x.createLinearGradient(0, HOR, 0, HOR + 34); g.addColorStop(0, mix(L.water, '#FFFFFF', lit ? 0 : 0.15)); g.addColorStop(1, L.water); x.fillStyle = g; x.fillRect(W * 0.42, HOR, W * 0.58, 34);
      // (at night the bridge's lamps and the far shore's lights laid on the water in broken vertical streaks)
      if (lit) { const r = rng(97); for (let i = 0; i < 140; i++) { const px = W * 0.44 + r() * W * 0.55, py = HOR + 2 + r() * 30; x.fillStyle = r() < 0.75 ? `rgba(255,196,120,${0.15 + r() * 0.35})` : `rgba(220,230,255,${0.1 + r() * 0.3})`; x.fillRect(px, py, 1.5, 2 + r() * 5); } } }
    // (the Bay Bridge: the deck, two towers, the cables; at night the deck's lamps both sides, the towers lit, the red
    // beacons on their tops, the cables a string of white lights)
    { const x0 = W * 0.5, x1 = W * 0.86, deck = HOR + 2, tw = [x0 + (x1 - x0) * 0.3, x0 + (x1 - x0) * 0.72], top = deck - 70, col = lit ? '#10141E' : mix(L.far, '#505A64', 0.5);
      x.fillStyle = col; x.fillRect(x0, deck - 3, x1 - x0, 5); for (const tx of tw) { x.fillRect(tx - 3, top, 6, deck - top + 4); x.fillRect(tx - 8, top + 22, 16, 3); x.fillRect(tx - 8, top + 46, 16, 3); }
      const pts = [];
      const cab = (ax, bx, sag) => { x.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, px = ax + (bx - ax) * t, py = sag(t); pts.push([px, py]); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); };
      x.strokeStyle = lit ? 'rgba(60,66,84,0.9)' : col; x.lineWidth = 1.2;
      cab(x0, tw[0], (t) => top + 3 + (deck - top - 6) * (1 - t) * (1 - t)); cab(tw[0], tw[1], (t) => top + 3 + 56 * 4 * t * (1 - t)); cab(tw[1], x1, (t) => top + 3 + (deck - top - 6) * t * t);
      if (lit) {
        for (let px = x0; px < x1; px += 4) { x.fillStyle = 'rgba(255,196,120,0.95)'; x.fillRect(px, deck - 3, 2, 2); x.fillStyle = 'rgba(255,214,150,0.7)'; x.fillRect(px + 2, deck + 1, 1.5, 1.5); }
        // (the cars' lights along the deck: white one way, red the other)
        const r = rng(93); for (let i = 0; i < 26; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,248,230,0.9)' : 'rgba(255,60,40,0.9)'; x.fillRect(x0 + r() * (x1 - x0), deck - 1, 2, 1); }
        for (const [px, py] of pts) { x.fillStyle = 'rgba(236,242,255,0.9)'; x.fillRect(px - 0.8, py - 0.8, 1.8, 1.8); }
        for (const tx of tw) { const g = x.createLinearGradient(tx - 10, 0, tx + 10, 0); g.addColorStop(0, 'rgba(220,226,240,0)'); g.addColorStop(0.5, 'rgba(220,226,240,0.45)'); g.addColorStop(1, 'rgba(220,226,240,0)'); x.fillStyle = g; x.fillRect(tx - 10, top, 20, deck - top);
          x.fillStyle = '#FF2A1A'; x.fillRect(tx - 2, top - 4, 4, 4); x.fillStyle = 'rgba(255,60,40,0.3)'; x.beginPath(); x.arc(tx, top - 2, 6, 0, PI * 2); x.fill(); }
      } }
    // (the low city along the horizon)
    for (const b of P.far) if (b.kind === 'low') { x.fillStyle = mix(L.far, '#000000', 0.08 + 0.12 * b.tone); x.fillRect(b.x, b.top, b.w, HOR - b.top + 30); windows(x, b, b.x, b.top, b.w, HOR - b.top + 30, { ...L, lit: L.lit * 0.8 }); }
    // (the towers, in front of the bridge's west end, each its own tone and windows)
    for (const b of P.far.filter((q) => q.kind !== 'low').sort((a, b2) => a.top - b2.top)) {
      const cx = b.x + b.w / 2, bot = HOR + 34, g = x.createLinearGradient(b.x, 0, b.x + b.w, 0), base = mix(L.far, lit ? '#000000' : b.tone < 0.5 ? '#FFFFFF' : '#000000', lit ? 0.1 : 0.12 + 0.1 * b.tone);
      g.addColorStop(0, mix(base, '#000000', 0.08)); g.addColorStop(0.55, base); g.addColorStop(1, mix(base, '#000000', 0.3)); x.fillStyle = g;
      x.beginPath();
      if (b.kind === 'pyramid') { const ap = b.top - 40, wy = b.top + (bot - b.top) * 0.28, at = (y) => (b.w / 2) * Math.max(0, (y - ap) / (bot - ap));
        // (the four-sided pyramid in elevation: its faces straight from the base to the apex; the two wings stand out of it
        // a third of the way down from the top, the east one taller)
        x.moveTo(cx - b.w / 2, bot); x.lineTo(cx - at(wy + 30) - 5, wy + 30); x.lineTo(cx - at(wy - 6) - 5, wy - 6); x.lineTo(cx - at(wy - 6), wy - 6); x.lineTo(cx, ap);
        x.lineTo(cx + at(wy - 22), wy - 22); x.lineTo(cx + at(wy - 22) + 6, wy - 22); x.lineTo(cx + at(wy + 30) + 6, wy + 30); x.lineTo(cx + b.w / 2, bot); }
      else if (b.kind === 'round') { const tw = b.w * 0.82, l1 = cx - tw / 2, r1 = cx + tw / 2;
        // (a shaft tapering a little to its shoulder, then the rounded top: an obelisk's rounded cap)
        x.moveTo(b.x, bot); x.lineTo(l1, b.top + tw * 0.62); x.quadraticCurveTo(l1 + tw * 0.04, b.top + tw * 0.05, cx, b.top); x.quadraticCurveTo(r1 - tw * 0.04, b.top + tw * 0.05, r1, b.top + tw * 0.62); x.lineTo(b.x + b.w, bot); }
      else if (b.kind === 'step') { x.moveTo(b.x, bot); x.lineTo(b.x, b.top + 30); x.lineTo(b.x + b.w * 0.2, b.top + 30); x.lineTo(b.x + b.w * 0.2, b.top); x.lineTo(b.x + b.w * 0.8, b.top); x.lineTo(b.x + b.w * 0.8, b.top + 30); x.lineTo(b.x + b.w, b.top + 30); x.lineTo(b.x + b.w, bot); }
      else x.rect(b.x, b.top, b.w, bot - b.top);
      x.closePath(); x.fill();
      x.save(); x.clip(); windows(x, b, b.x, b.top + (b.kind === 'round' ? b.w * 0.55 : 6), b.w, bot - b.top, L); sunWash(x, L, b.x, b.top - 14, b.w, bot - b.top + 14); x.restore();
      // (the pyramid's spire over its apex, lit white at night; its faces catching the city's glow toward the top)
      if (b.kind === 'pyramid') { x.fillStyle = lit ? '#CFCAC0' : mix(base, '#000000', 0.2); x.fillRect(cx - 1.1, b.top - 40 - 46, 2.2, 48);
        // (its two faces' edges picked out by the lamps along them, the way the pyramid reads at night)
        if (lit) { const ap = b.top - 40; for (let k = 0; k < 26; k++) { const t = k / 25, yy = ap + (bot - ap) * t * 0.7, hw = (b.w / 2) * ((yy - ap) / (bot - ap)); x.fillStyle = 'rgba(236,232,220,0.55)'; x.fillRect(cx - hw - 0.8, yy, 1.6, 1.6); x.fillRect(cx + hw - 0.8, yy, 1.6, 1.6); } }
        if (lit) { const sg = x.createLinearGradient(0, b.top - 86, 0, b.top - 30); sg.addColorStop(0, 'rgba(255,250,240,0.0)'); sg.addColorStop(1, 'rgba(255,248,236,0.18)'); x.fillStyle = sg; x.fillRect(cx - 5, b.top - 86, 10, 56); } }
      // (Salesforce's crown: the top's open lattice, not a solid cap: its vertical fins and three rings against the dark
      // inside, at night lit soft from within, a few cells warmer; by day the fins pale against the shade inside)
      if (b.kind === 'round') { const tw = b.w * 0.82, l1 = cx - tw / 2, cy0 = b.top + 3, ch = tw * 0.95;
        x.save(); x.beginPath(); x.moveTo(l1, b.top + tw * 0.62); x.quadraticCurveTo(l1 + tw * 0.04, b.top + tw * 0.05, cx, b.top); x.quadraticCurveTo(cx + tw / 2 - tw * 0.04, b.top + tw * 0.05, cx + tw / 2, b.top + tw * 0.62); x.lineTo(cx + tw / 2, cy0 + ch); x.lineTo(l1, cy0 + ch); x.closePath(); x.clip();
        x.fillStyle = lit ? 'rgba(18,22,40,1)' : mix(base, '#000000', 0.35); x.fillRect(l1, b.top, tw, ch + 4);
        if (lit) { const gl = x.createLinearGradient(0, cy0, 0, cy0 + ch); gl.addColorStop(0, 'rgba(150,170,230,0.10)'); gl.addColorStop(1, 'rgba(180,190,232,0.2)'); x.fillStyle = gl; x.fillRect(l1, cy0, tw, ch); }
        const r2 = rng(b.win.seed + 31);
        for (let k = 0; k <= 9; k++) { const fx = l1 + (tw * k) / 9; x.fillStyle = lit ? `rgba(190,200,230,${0.22 + r2() * 0.18})` : mix(base, '#FFFFFF', 0.25); x.fillRect(fx - 0.8, cy0, 1.6, ch); }
        for (const t of [0.35, 0.62, 0.9]) { x.fillStyle = lit ? 'rgba(200,208,232,0.38)' : mix(base, '#FFFFFF', 0.2); x.fillRect(l1, cy0 + ch * t, tw, 1.6); }
        if (lit) for (let k = 0; k < 7; k++) { x.fillStyle = r2() < 0.5 ? 'rgba(255,214,160,0.5)' : 'rgba(220,230,255,0.45)'; x.fillRect(l1 + 2 + r2() * (tw - 6), cy0 + ch * (0.4 + r2() * 0.5), 3, 2); }
        x.restore(); }
      if (lit) { x.fillStyle = '#FF3020'; x.fillRect(cx - 2, b.top - (b.kind === 'pyramid' ? 90 : 6), 4, 4); }
    }
    // (q3: the city's floor under the horizon, west of the water: downtown's roofs seen from the fourteenth floor, row on
    // row into the haze, so the mid layer's lowered blocks stand in front of a city and not of the sky)
    { const r = rng(1499); for (let y = HOR + 28; y < H * 0.72; y += 7 + (y - HOR) * 0.05) { const k = (y - HOR) / (H * 0.22); for (let px = -10; px < W; px += 18 + r() * 40 + k * 30) {
        const w = 14 + r() * 34 + k * 40, h = 6 + r() * 10 + k * 14;
        x.fillStyle = mix(L.far, lit ? '#000000' : r() < 0.5 ? '#FFFFFF' : '#000000', lit ? 0.25 : 0.06 + r() * 0.14); x.fillRect(px, y, w, h);
        x.fillStyle = mix(L.far, '#000000', lit ? 0.45 : 0.22); x.fillRect(px, y + h - 2, w, 2);
        if (lit && r() < 0.5) { x.fillStyle = r() < 0.7 ? 'rgba(255,206,140,0.7)' : 'rgba(220,230,255,0.6)'; x.fillRect(px + r() * w, y + 2 + r() * (h - 3), 2, 1.5); } } } }
    // (q3: aerial perspective: everything on the far layer taken toward the hour's haze, so its towers stand behind the
    // blocks across the street as a paler layer (by day the far and the mid had been one tan); its lights kept)
    if (!lit && L.haze) { x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = L.haze; x.globalAlpha = 0.22; x.fillRect(0, 0, W, H); x.restore(); }
    // (the haze low over the far layer's foot: the city's glow at night, the morning's marine layer by day)
    { const gg = x.createLinearGradient(0, HOR - 120, 0, HOR + 30); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(1, lit ? 'rgba(236,150,90,0.12)' : fogDay ? 'rgba(232,236,240,0.55)' : 'rgba(220,226,232,0.25)'); x.fillStyle = gg; x.fillRect(0, HOR - 120, W, 150); }
    return c;
  });
}
// (q3) Union Square in the mid layer's gap (SQ), seen from the Clift's fourteenth floor two blocks west: the facades of
// its far side (the Stockton St stores) standing on the plaza's far edge, the granite plaza in perspective (its far edge
// narrower), the rows of Canary palms along its edges, the Dewey Monument's column at its middle with Victory on top,
// Powell Street's cable-car line along its near edge with a car on it, and this side's roofs under it. At night the
// plaza's lamps, the palms' uplights, the column floodlit, the car's windows lit
function unionSquare(x, L, lit) {
  const r = rng(1906), x0 = SQ.x0, x1 = SQ.x1, w = x1 - x0, cx = (x0 + x1) / 2;
  const yFar = H * 0.605, yNear = H * 0.735, inset = w * 0.16, yPow = yNear + 4, yPow2 = yNear + 26;
  // (the far side: a row of stores six to ten floors, their tops under the horizon, the big corner store's long front)
  for (let px = x0 - 4; px < x1 + 4;) { const bw = 40 + r() * 70, top = HOR + 18 + r() * 36, base = L.mid[Math.floor(r() * 4)];
    x.fillStyle = mix(base, '#FFFFFF', lit ? 0 : 0.12); x.fillRect(px, top, bw + 1, yFar - top + 2); x.fillStyle = mix(base, '#000000', 0.3); x.fillRect(px - 1, top - 3, bw + 3, 4);
    windows(x, { win: winSpec(r, 0.7) }, px, top + 4, bw, yFar - top - 10, L);
    if (lit) { x.fillStyle = 'rgba(255,226,170,0.55)'; x.fillRect(px, yFar - 9, bw, 7); } else { x.fillStyle = 'rgba(30,30,34,0.35)'; x.fillRect(px, yFar - 9, bw, 7); }
    px += bw + 1; }
  // (the street round the square's far side, then the plaza: granite, scored in squares, its far edge narrower)
  x.fillStyle = L.street; x.fillRect(x0 - 4, yFar, w + 8, yPow2 - yFar + 22);
  const pave = lit ? '#4A4650' : mix(L.street, '#FFFFFF', 0.58);
  x.fillStyle = pave; x.beginPath(); x.moveTo(x0 + inset, yFar + 6); x.lineTo(x1 - inset, yFar + 6); x.lineTo(x1 - 8, yNear - 4); x.lineTo(x0 + 8, yNear - 4); x.closePath(); x.fill();
  x.save(); x.clip(); x.strokeStyle = lit ? 'rgba(0,0,0,0.25)' : 'rgba(80,70,60,0.22)'; x.lineWidth = 1;
  for (let k = 1; k < 10; k++) { const t = k / 10, yy = yFar + 6 + (yNear - yFar - 10) * t * t * 0.4 + (yNear - yFar - 10) * t * 0.6; x.beginPath(); x.moveTo(x0, yy); x.lineTo(x1, yy); x.stroke(); }
  for (let k = 0; k <= 16; k++) { const t = k / 16; x.beginPath(); x.moveTo(x0 + inset + (w - 2 * inset) * t, yFar + 6); x.lineTo(x0 + 8 + (w - 16) * t, yNear - 4); x.stroke(); }
  // (the lawns' and planters' dark beds either side of the middle, the people on the granite)
  // (the planters: low clipped hedges in granite curbs, in pairs either side of the monument's axis)
  for (const s2 of [-1, 1]) for (const t of [0.3, 0.62]) { const yy = yFar + 6 + (yNear - yFar - 10) * t, half = (w / 2 - inset) + (inset - 8) * t, a = cx + s2 * half * 0.22, b = cx + s2 * half * 0.62, hh = 4 + t * 5;
    x.fillStyle = lit ? '#2A2A2E' : '#B8B0A4'; x.fillRect(Math.min(a, b) - 1, yy - 1, Math.abs(b - a) + 2, hh + 2); x.fillStyle = lit ? '#141C12' : '#4A6A36'; x.fillRect(Math.min(a, b), yy - hh * 0.4, Math.abs(b - a), hh); }
  for (let k = 0; k < 70; k++) { const t = r(), yy = yFar + 12 + t * (yNear - yFar - 20), half = (w / 2 - inset) + (inset - 8) * t; const px = cx + (r() - 0.5) * 2 * half; const sz = 1.2 + t * 1.6;
    x.fillStyle = ['#2A2A30', '#7A2A2A', '#2A3A6A', '#E8E0D0', '#3A3A3A'][Math.floor(r() * 5)]; x.fillRect(px, yy - sz * 2.2, sz, sz * 2.2); }
  x.restore();
  // (the palms: along the far edge, both sides and the near edge; a straight grey trunk, a crown of fronds)
  const palm = (px, yb, s) => { const tr = 26 * s; x.strokeStyle = lit ? '#3A3226' : '#8A7A62'; x.lineWidth = Math.max(1, 2.2 * s); x.beginPath(); x.moveTo(px, yb); x.lineTo(px + 1, yb - tr); x.stroke();
    if (lit) { const g = x.createRadialGradient(px, yb - tr * 0.6, 1, px, yb - tr * 0.6, tr * 0.7); g.addColorStop(0, 'rgba(255,200,120,0.5)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(px - tr, yb - tr * 1.4, tr * 2, tr * 1.4); }
    x.strokeStyle = lit ? '#1E2A18' : '#3E5A2A'; x.lineWidth = Math.max(1, 1.6 * s); for (let k = 0; k < 11; k++) { const a = (k / 11) * PI * 2, len = (7 + r() * 3) * s; x.beginPath(); x.moveTo(px + 1, yb - tr); x.quadraticCurveTo(px + 1 + Math.cos(a) * len * 0.6, yb - tr - 3 * s, px + 1 + Math.cos(a) * len, yb - tr + Math.abs(Math.sin(a)) * len * 0.5 + 2 * s); x.stroke(); } };
  for (let k = 0; k <= 7; k++) palm(x0 + inset + 6 + ((w - 2 * inset - 12) * k) / 7, yFar + 10, 0.9);
  for (let k = 0; k <= 4; k++) { const t = k / 4, yy = yFar + 14 + (yNear - yFar - 22) * t; palm(x0 + inset - (inset - 14) * t + 4, yy, 0.95 + 0.6 * t); palm(x1 - inset + (inset - 14) * t - 4, yy, 0.95 + 0.6 * t); }
  // (the Dewey Monument: a granite pedestal, its tall Corinthian column, Victory on the top with her trident and wreath)
  { const by = yFar + (yNear - yFar) * 0.52, top = HOR + 34, stone = lit ? '#C8B898' : '#E2DCCE', shade = lit ? '#8A7A60' : '#A8A090';
    if (lit) { const g = x.createLinearGradient(0, top, 0, by); g.addColorStop(0, 'rgba(255,220,160,0.15)'); g.addColorStop(1, 'rgba(255,220,160,0.4)'); x.fillStyle = g; x.fillRect(cx - 14, top, 28, by - top); }
    x.fillStyle = shade; x.fillRect(cx - 18, by - 16, 36, 16); x.fillStyle = stone; x.fillRect(cx - 14, by - 26, 28, 11);
    x.fillStyle = stone; x.fillRect(cx - 6, top + 10, 12, by - 26 - top - 10); x.fillStyle = shade; x.fillRect(cx + 2, top + 10, 4, by - 26 - top - 10);
    x.fillStyle = stone; x.fillRect(cx - 10, top + 4, 20, 7);
    x.fillStyle = lit ? '#B89A5A' : '#4E5048'; x.beginPath(); x.moveTo(cx - 4, top + 4); x.lineTo(cx + 4, top + 4); x.lineTo(cx + 2.5, top - 16); x.lineTo(cx - 2.5, top - 16); x.closePath(); x.fill(); x.beginPath(); x.arc(cx, top - 19, 3, 0, PI * 2); x.fill();
    x.fillRect(cx - 12, top - 14, 9, 2); x.fillRect(cx + 4, top - 32, 1.6, 26); x.fillRect(cx + 2, top - 32, 6, 1.4); x.beginPath(); x.arc(cx - 12, top - 13, 2.6, 0, PI * 2); x.strokeStyle = x.fillStyle; x.lineWidth = 1.2; x.stroke(); }
  // (Powell Street along the near edge: its kerbs, the two tracks' rails and the cable's slot, a car on it climbing north)
  x.fillStyle = mix(L.street, '#000000', lit ? 0 : 0.1); x.fillRect(x0 - 4, yPow, w + 8, yPow2 - yPow);
  x.fillStyle = lit ? '#2A2A30' : mix(L.street, '#FFFFFF', 0.4); x.fillRect(x0 - 4, yPow - 2, w + 8, 2); x.fillRect(x0 - 4, yPow2, w + 8, 2);
  x.fillStyle = lit ? 'rgba(200,190,170,0.4)' : 'rgba(210,205,195,0.7)'; for (const ty of [yPow + 6, yPow + 9, yPow + 15, yPow + 18]) x.fillRect(x0 - 4, ty, w + 8, 1);
  { const kx = x0 + w * 0.3, ky = yPow + 4, kw = 46, kh = 16;
    x.fillStyle = '#6A1E22'; x.fillRect(kx, ky - kh + 6, kw, kh - 4); x.fillStyle = '#E8DCC0'; x.fillRect(kx, ky - kh + 2, kw, 5); x.fillStyle = '#3A2A20'; x.fillRect(kx - 2, ky - kh, kw + 4, 3);
    for (let k = 0; k < 7; k++) { x.fillStyle = lit ? 'rgba(255,214,150,0.95)' : '#2A3440'; x.fillRect(kx + 3 + k * 6, ky - kh + 8, 4, 5); }
    x.fillStyle = '#1A1A1A'; x.fillRect(kx + 4, ky + 1, 5, 3); x.fillRect(kx + kw - 9, ky + 1, 5, 3);
    if (lit) { x.fillStyle = 'rgba(255,246,220,0.95)'; x.fillRect(kx + kw, ky - 4, 3, 2); } }
  // (this side's roofs under the street: the hotel's own block, its parapets and plant)
  for (let px = x0 - 4; px < x1 + 4;) { const bw = 50 + r() * 80, base = L.near[Math.floor(r() * 4)]; x.fillStyle = mix(base, '#000000', 0.15); x.fillRect(px, yPow2 + 2, bw + 1, H - yPow2); x.fillStyle = mix(base, '#FFFFFF', lit ? 0.05 : 0.2); x.fillRect(px, yPow2 + 2, bw, 3);
    if (r() < 0.6) { x.fillStyle = mix(base, '#000000', 0.35); x.fillRect(px + bw * 0.3, yPow2 + 8, 18, 9); } px += bw + 1; }
  // (the lamps round the square at night)
  if (lit) for (let k = 0; k < 26; k++) { const t = r(), yy = yFar + 8 + t * (yNear - yFar - 12), half = (w / 2 - inset) + (inset - 8) * t, px = cx + (r() < 0.5 ? -1 : 1) * half * (0.85 + r() * 0.15);
    const g = x.createRadialGradient(px, yy, 0.5, px, yy, 6); g.addColorStop(0, 'rgba(255,224,170,1)'); g.addColorStop(1, 'rgba(255,224,170,0)'); x.fillStyle = g; x.fillRect(px - 6, yy - 6, 12, 12); }
}
function midLayer(ph) {
  return cached('mid|' + lookKey(ph), () => {
    const [c, x] = canvas(W, H), L = lookOf(ph), P = plan(), lit = L.lit > 0.2;
    for (const b of P.mid) {
      const base = L.mid[Math.floor(b.tone * 4)], side = mix(base, '#000000', 0.28);
      x.fillStyle = base; x.fillRect(b.x, b.top, b.w, H - b.top); x.fillStyle = side; x.fillRect(b.x + b.w * 0.82, b.top, b.w * 0.18, H - b.top);
      // (its crown: a cornice, or a setback penthouse, or a parapet with a lit sign band at night)
      x.fillStyle = mix(base, '#000000', 0.35); x.fillRect(b.x - 2, b.top - 4, b.w + 4, 5);
      if (b.crown > 0.7) { x.fillStyle = mix(base, '#000000', 0.15); x.fillRect(b.x + b.w * 0.25, b.top - 18, b.w * 0.4, 14); }
      // (vertical piers between the bays, by day)
      if (!lit && b.win.style !== 'band') { x.fillStyle = 'rgba(0,0,0,0.06)'; for (let px = b.x + 12; px < b.x + b.w * 0.8; px += 34) x.fillRect(px, b.top, 3, H - b.top); }
      windows(x, b, b.x, b.top + 6, b.w * 0.8, H - b.top, L);
      // (the narrow side's windows, darker)
      windows(x, b, b.x + b.w * 0.82, b.top + 6, b.w * 0.18, H - b.top, { ...L, glass: mix(L.glass, '#000000', 0.3) }, { ...b.win, cw: b.win.cw * 0.6, gx: 3, lit: b.win.lit * 0.6, seed: b.win.seed + 3 });
      sunWash(x, L, b.x, b.top - 4, b.w, H - b.top + 4);
      if (b.tank) { x.fillStyle = mix(base, '#000000', 0.45); x.fillRect(b.x + b.w * 0.3, b.top - 22, 16, 18); x.fillRect(b.x + b.w * 0.3 - 2, b.top - 24, 20, 3); }
      if (lit && b.crown > 0.85) { x.fillStyle = '#FF3020'; x.fillRect(b.x + b.w * 0.5, b.top - 8, 3, 3); }
    }
    unionSquare(x, L, lit);
    // (s2q2: the air between the layers: the blocks' upper floors taken toward the haze over the city (at night its warm
    // glow), fading out down them, so their roofs meet the towers' feet in the same air and leave no seam (16's break))
    { x.save(); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, HOR - 90, 0, HOR + 170);
      const hc = lit ? '58,48,66' : L.haze ? (() => { const C = new THREE.Color(L.haze); return `${Math.round(C.r * 255)},${Math.round(C.g * 255)},${Math.round(C.b * 255)}`; })() : '200,206,214';
      g.addColorStop(0, `rgba(${hc},${lit ? 0.55 : 0.45})`); g.addColorStop(0.45, `rgba(${hc},${lit ? 0.3 : 0.22})`); g.addColorStop(1, `rgba(${hc},0)`); x.fillStyle = g; x.fillRect(0, HOR - 90, W, 260); x.restore(); }
    // (q3: a breath of the hour's haze over the mid layer as well, lighter than the far's: three values in depth)
    if (!lit && L.haze) { x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = L.haze; x.globalAlpha = 0.08; x.fillRect(0, 0, W, H); x.restore(); }
    return c;
  });
}
// the near roofs (the layer's lowest band, below the sill from the room): parapets with their coping, the plant, a roof
// door; the streets between them far below, the lamps and the cars' lights in them at night
function nearLayer(ph) {
  return cached('near|' + lookKey(ph), () => {
    const [c, x] = canvas(W, H), L = lookOf(ph), P = plan(), lit = L.lit > 0.2, r = rng(77);
    for (const s of P.streets) { x.fillStyle = L.street; x.fillRect(s.x - 4, H * 0.84, s.w + 8, H * 0.16);
      if (lit) for (let yy = H * 0.88; yy < H; yy += 22) { x.fillStyle = 'rgba(255,196,120,0.8)'; x.fillRect(s.x + 4, yy, 3, 3); x.fillRect(s.x + s.w - 7, yy + 12, 3, 3); if (r() < 0.4) { x.fillStyle = r() < 0.5 ? 'rgba(255,60,40,0.9)' : 'rgba(255,250,230,0.9)'; x.fillRect(s.x + s.w * (0.3 + r() * 0.4), yy + 6, 3, 2); } }
      else { x.fillStyle = 'rgba(255,255,255,0.35)'; for (let yy = H * 0.9; yy < H; yy += 26) x.fillRect(s.x + s.w / 2 - 1, yy, 2, 12); } }
    for (const b of P.near) {
      const base = L.near[Math.floor(b.tone * 4)], top = b.top;
      // (the roof seen from above: its gravel deck darker than the parapet's coping round it; the facade dropping away)
      x.fillStyle = mix(base, '#000000', 0.2); x.fillRect(b.x, top, b.w, H - top);
      x.fillStyle = mix(base, '#000000', lit ? 0.35 : 0.1); x.fillRect(b.x + 4, top + 3, b.w - 8, 14);
      x.fillStyle = mix(base, '#FFFFFF', lit ? 0.08 : 0.25); x.fillRect(b.x, top, b.w, 3); x.fillRect(b.x, top + 17, b.w, 2);
      windows(x, b, b.x, top + 26, b.w, H - top - 26, L);
      if (b.hvac) for (let i = 0; i < b.hvac; i++) { const hx = b.x + b.w * (0.15 + i * 0.25 + b.r1 * 0.1); x.fillStyle = mix(base, lit ? '#000000' : '#FFFFFF', 0.2); x.fillRect(hx, top - 8, 30, 10); x.fillStyle = mix(base, '#000000', 0.4); x.fillRect(hx + 4, top - 7, 9, 7); }
      if (b.door) { const dx = b.x + b.w * 0.42; x.fillStyle = mix(base, '#000000', 0.2); x.fillRect(dx, top - 16, 30, 18); if (lit && b.r1 < 0.6) { x.fillStyle = '#FFD796'; x.fillRect(dx + 10, top - 12, 8, 3); } }
      // (the parapet's lamps at night: a few warm points along it, a red beacon on the tallest)
      if (lit) { for (let px = b.x + 10; px < b.x + b.w - 10; px += 40 + b.r2 * 30) { x.fillStyle = 'rgba(255,214,150,0.75)'; x.fillRect(px, top + 1, 2, 2); } if (b.r2 > 0.7) { x.fillStyle = '#FF3020'; x.fillRect(b.x + b.w * 0.8, top - 4, 3, 3); } }
    }
    return c;
  });
}
// the outlook behind a window (its own frame is the room's): the phase's sky, the three layers, a little of the haze
// between them, rain on the glass; the window at (x, z), its opening y..y+h, w wide, facing +z into the room
export function outlook1412(K, ph, { x = 0, z, y = 0.05, w = 2.8, h = 2.6, parent = K.group } = {}) {
  const V = K.grp(x, 0, z, 0, parent), cy = y + h / 2, t = (k) => new THREE.Color(ph.tint[0] * k, ph.tint[1] * k, ph.tint[2] * k);
  const layer = (map, D, k, opaque = false) => { const Wd = w + 3.6 * D, Hd = Wd / 2; const m = new THREE.MeshBasicMaterial({ map, color: t(k), transparent: !opaque, depthWrite: opaque, fog: false }); m.userData.keep = true;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), m); p.position.set(0, cy, -D); p.renderOrder = -10 - D * 0.001; p.userData.keep = true; V.add(p); return p; };
  const veil = (D, a) => { if (!a) return; const m = new THREE.MeshBasicMaterial({ color: ph.veilColor || '#CDD3D7', transparent: true, opacity: a, depthWrite: false, fog: false }); const Wd = w + 3.6 * D; const p = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Wd / 2), m); p.position.set(0, cy, -D); p.renderOrder = -10 - D * 0.001; V.add(p); };
  { const [c, cx] = canvas(256, 512), sk = ph.sky || (ph.phase === 'golden' ? ['#7EA2CC', '#D8B896', '#F2D2A6'] : ph.phase === 'night' ? ['#04060E', '#0E1430', '#3A2A3A'] : ['#5E95D6', '#A9CBEF', '#DCE9F5']);
    // (q2: by day the sky a shade deeper than the room's own sky colours: behind the sheers and the window's bloom the
    // morning's pale grey had read as a white card, the towers ghosts in it)
    const dk = (c) => (ph.lit ? c : mix(c, '#3E5068', ph.phase === 'fog' ? 0.28 : 0.18));
    const g = cx.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, dk(sk[0])); g.addColorStop(0.42, dk(sk[1])); g.addColorStop(0.5, dk(sk[2])); g.addColorStop(1, dk(sk[2])); cx.fillStyle = g; cx.fillRect(0, 0, 256, 512);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.userData.keep = true; layer(tx, 180, 1.0, true); }
  layer(farLayer(ph), 90, ph.lit ? 1.1 : 0.9);
  // (the fog's veil kept thin here: the marine layer is drawn as the bank over the water and the hills (farLayer), so
  // the towers and the bay read through the sheers at 08:00)
  veil(60, ph.veil ? Math.min(0.26, ph.veil * 0.42) : 0);
  layer(midLayer(ph), 36, ph.lit ? 1.0 : 0.86);
  veil(20, ph.veil ? Math.min(0.08, ph.veil * 0.14) : 0);
  layer(nearLayer(ph), 10, ph.lit ? 1.0 : 0.92);
  if (ph.rain) { const rm = new THREE.MeshBasicMaterial({ map: rainTexture(), transparent: true, depthWrite: false, opacity: 0.85, fog: false }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rm); p.position.set(0, cy, -0.04); V.add(p); }
  return V;
}
