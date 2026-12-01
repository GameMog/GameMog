// Mog City: a colour made readable on the HUD's dark boxes. A speaker's name in their cast colour on the subtitle box
// (mission/ui.js sub(), rgba(8,10,14,0.66) over the picture) and a name card's role line (caption()) were drawn as the
// cast has them: Jensen Heist's MR. BOARD #6B3A2A, DIRECTOR GREY #4B4F58 and DIRECTOR NAVY #2C3442 could not be read
// on it (day audit, 22 Nov). A colour that falls short of WCAG's 4.5:1 against the box is lightened toward white, its
// hue kept, just as far as it takes; a colour that passes is returned as it was given, so nothing else changes.
//   readable(color, bg = BOX, min = 4.5) -> '#rrggbb' (or the colour as given: it passes, or it is not one we read)
//   contrast(a, b) -> the WCAG ratio of two '#rrggbb' colours
export const BOX = '#0B0D12';
export const MIN = 4.5;

function rgbOf(c) {
  const s = String(c ?? '').trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) return m[1].split('').map((h) => parseInt(h + h, 16));
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(s);
  if (m) return [+m[1], +m[2], +m[3]].map((v) => Math.min(255, v));
  return null;
}
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const hex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

export function contrast(a, b) {
  const A = Array.isArray(a) ? a : rgbOf(a), B = Array.isArray(b) ? b : rgbOf(b);
  if (!A || !B) return 21;
  const la = lum(A), lb = lum(B);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function readable(color, bg = BOX, min = MIN) {
  const c = rgbOf(color), b = rgbOf(bg);
  if (!c || !b || contrast(c, b) >= min) return color;
  // (mixed toward white in small steps: the first mix that reads, so the colour stays as near its own as it can)
  for (let k = 1; k <= 40; k++) {
    const t = k / 40, m = c.map((v) => v + (255 - v) * t);
    if (contrast(m, b) >= min) return hex(m);
  }
  return '#FFFFFF';
}

// A speaker's name on the subtitle box (mission/ui.js sub()). 30 Nov (Hotel Week, round 1): the box is rgba(8,10,14,0.78)
// over the picture, so over a lit wall it is no darker than #3E4043 (0.78 of the box over white), not BOX: KESSLER
// #4A4E54 and OCAMPO #3A2A2E passed against BOX lightened to a mid-grey that read 2-3:1 on the box over Room 1412's
// window. The name is made to read on that worst case, and a grey one (a minor character's: no hue of its own to keep)
// is drawn at least as light as SUB_MINOR.
export const SUB_BOX_ALPHA = 0.78;
export const SUB_WORST = hex([8, 10, 14].map((v) => v * SUB_BOX_ALPHA + 255 * (1 - SUB_BOX_ALPHA)));
export const SUB_MINOR = '#C8CDD4';
export function subName(color) {
  const c = rgbOf(color); if (!c) return color;
  const mx = Math.max(...c), mn = Math.min(...c), sat = mx ? (mx - mn) / mx : 0;
  if (sat < 0.3 && lum(c) < lum(rgbOf(SUB_MINOR))) return SUB_MINOR;
  return readable(color, SUB_WORST, MIN);
}

// A speaker's label, one colour a person (1 Dec, Hotel Week round 2: KESSLER, OCAMPO and PRIYA all one grey, and Det. Doug
// pink in a scene and gold on a call). The cast's own colour where it has a hue of its own, else (a grey, a near-black) a hue
// of its own from LABEL_HUES picked by the name, so no two minor characters share the same grey; then made to read at
// least 4.5:1 on the subtitle box at its lightest (SUB_WORST), as subName does.
// (1 Dec, s2 round 2, the UI critic: PRICE #1E2A44 came out #ABAFB9, a mid-grey that read as disabled text beside Doug's
// pink and Jake's blue. Mixing a dark colour toward white keeps its hue in name only: a navy goes grey. Now the colour is
// lifted in OKLCH: its hue kept, its lightness raised until it reads, its chroma kept at least LABEL_CHROMA (inside sRGB);
// a cast colour with too little chroma to have a hue (OKLCH C < GREY_C) is a grey and takes a hue from LABEL_HUES.)
export const LABEL_HUES = ['#7FB3FF', '#FF9F80', '#8FDB7A', '#E58BDC', '#6FD9C8', '#FFD27A', '#B5A1FF', '#FF8FA8', '#A8D46F', '#7FD0FF'];
export const LABEL_CHROMA = 0.11, GREY_C = 0.035;
const toLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
// '#rrggbb' -> [L, a, b] (Björn Ottosson's OKLab) and back ([r, g, b] 0-255, or null outside sRGB)
export function oklab(c) {
  const [r, g, b] = (Array.isArray(c) ? c : rgbOf(c)).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function fromOklab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  return rgb.every((v) => v >= -1e-4 && v <= 1.0001) ? rgb.map((v) => Math.min(255, Math.max(0, toSrgb(Math.min(1, Math.max(0, v)))))) : null;
}
// the distance of two colours in OKLab (about 0.02 is the least an eye tells apart side by side)
export const labDist = (a, b) => { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
// a hue (radians) at chroma C made to read on `bg`: the lightness raised in steps from 0.62 until it reads (then `up` more),
// the chroma lowered only as far as sRGB asks at that lightness
function liftHue(h, C, up = 0, bg = SUB_WORST, min = MIN) {
  const b = rgbOf(bg);
  let read = null;
  for (let L = 0.62; L <= 0.97; L += 0.005) {
    if (read != null && L < read + up - 1e-9) continue;
    for (let c = C; c >= 0; c -= 0.005) {
      const rgb = fromOklab([L, c * Math.cos(h), c * Math.sin(h)]);
      if (!rgb) continue;
      const px = rgb.map((v) => Math.round(v));
      if (contrast(px, b) < min) break;
      if (read == null) read = L;
      if (L >= read + up - 1e-9) return hex(px);
      break;
    }
  }
  return '#FFFFFF';
}
export function labelColor(color, name = '') {
  const c = rgbOf(color);
  const [, A, B] = c ? oklab(c) : [0, 0, 0], C = Math.hypot(A, B);
  if (!c || C < GREY_C) { let h = 0; for (const ch of String(name)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return readable(LABEL_HUES[h % LABEL_HUES.length], SUB_WORST, MIN); }
  // (a colour that already reads and has its chroma is the cast's own, as given)
  if (contrast(c, rgbOf(SUB_WORST)) >= MIN && C >= LABEL_CHROMA) return hex(c);
  return liftHue(Math.atan2(B, A), Math.max(C, LABEL_CHROMA));
}
// A world's labels at once ({ name: cast colour }, in the cast's order: the leads first): each labelColor's, and where one
// would sit closer than LABEL_APART (OKLab) to a label already given (or to the words' white), its own hue turned up to 45
// degrees either way, stronger or lighter, if that is far enough; else the colour furthest from every label given among the
// hues round the wheel (every 10 degrees, chroma 0.11 or 0.15, at the lightness that reads or up to 0.14 lighter), never one
// near grey. So no two speakers of a world share a name colour (Hotel Week: BOYD, PARK and SAL were one green, the masked man
// and the Waymo one gold) and the leads keep their own.
// A cast colour with a hue is placed before a grey one (a grey's hue is only picked: PRICE's navy before KESSLER's grey).
export const LABEL_APART = 0.09;
const chromaOf = (c) => { const [, A, B] = oklab(c); return Math.hypot(A, B); };
export function labelSet(map) {
  // (the words are white: a name as near white as two names are to each other would read as the words)
  const out = new Map(), given = ['#FFFFFF'];
  const near = (c) => Math.min(...given.map((g) => labDist(g, c)));
  const VAR = []; for (const up of [0, 0.07, 0.14]) for (const C of [LABEL_CHROMA, 0.15]) VAR.push([C, up]);
  // (the cast colours with a hue of their own first, in the cast's order; the greys after them, whose hue is only picked)
  const hued = (c) => { const v = rgbOf(c); if (!v) return false; const [, A, B] = oklab(v); return Math.hypot(A, B) >= GREY_C; };
  const order = Object.entries(map || {}).sort((x, y) => hued(y[1]) - hued(x[1]));
  for (const [name, color] of order) {
    let col = labelColor(color, name);
    if (near(col) < LABEL_APART) {
      // (its own hue, or turned up to 45 degrees either way, at the lightness that reads, then stronger, then lighter; else
      // the hue round the wheel furthest from every label given)
      const c = rgbOf(color), [, A, B] = c ? oklab(c) : [0, 0, 0], own = Math.hypot(A, B) >= GREY_C ? Math.atan2(B, A) : null;
      let got = null;
      if (own != null) for (const [C, up] of VAR) {
        for (const dh of [0, 15, -15, 30, -30, 45, -45]) { const cand = liftHue(own + (dh * Math.PI) / 180, C, up); if (chromaOf(cand) >= 0.08 && near(cand) >= LABEL_APART) { got = cand; break; } }
        if (got) break;
      }
      if (!got) {
        let far = -1;
        for (const [C, up] of VAR) for (let d = 0; d < 360; d += 10) {
          const cand = liftHue((d * Math.PI) / 180, C, up), n = near(cand);
          if (chromaOf(cand) >= 0.08 && n > far + 1e-9) { far = n; got = cand; }
        }
      }
      col = got || col;
    }
    out.set(name, col); given.push(col);
  }
  return out;
}
