(function () {
// js/trees.js
// Procedural NYC street & park trees, planted by street-details.js (section 7), and San Francisco's street trees
// (sf-street-details.js, P4.5):
// - London plane, honey locust & American elm (and SF's ficus, palm & conifer) grown from seeded per-species rules: a flared trunk / leader carrying
//   scaffold limbs, branches and twigs as tapered, curving bark tubes (uv in metres for the bark shader)
// - Leaf sprays on alpha-tested cards hung from the twigs, cut from a generated leaf atlas (palmate plane leaves,
//   feathery locust fronds, toothed elm leaves and a dense far-canopy clump) whose mipmaps keep their coverage, so
//   distant crowns don't thin out
// - Crown-shell normals, interior occlusion & sway weights baked per vertex (attributes: createTreeMaterial in
//   tsl-materials.js)
// - Three levels of detail (two variants per species up close), picked per tree from the camera distance and
//   regrouped into one instanced mesh per species / variant / level whenever the camera has moved a few metres

const { THREE } = window.NYC;
const { createTreeMaterial } = window.NYC;
const V3 = THREE.Vector3;

// Seeded PRNG (mulberry32): every species, variant and level grows the same tree on every load
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// =====================================================================================================================
// 1. LEAF ATLAS: 2x2 tiles of leaf sprays drawn in metres and fitted to their tile (tileMeters = the card's world size)
//    0 London plane · 1 honey locust · 2 American elm · 3 dense far-canopy clump (whole-crown cards of the far level)
//    Texels: r = leaf brightness, g = per-leaf hue jitter, b = twig / stalk mask, a = coverage
// =====================================================================================================================
const ATLAS_SIZE = 1024;
const TILE = ATLAS_SIZE / 2;
const GUTTER = 8; // px kept clear round every tile, so mip levels don't bleed between tiles
const TILE_FAR = 3;
const tileOrigin = (k) => [(k % 2) * TILE, (k >> 1) * TILE];

// Spray primitives in metres (x right, y up from the card's attachment point): twigs (polylines) & leaves
function buildSprays(rng) {
  const R = (a, b) => a + (b - a) * rng();
  const dirOf = (a) => [Math.sin(a), Math.cos(a)]; // a = angle from straight up

  // Curving twig from (x, y) at angle a off vertical, len m long, curling by `curl` rad over its length
  const twig = (x, y, a, len, curl, segs = 12) => {
    const pts = [[x, y]];
    let ang = a;
    for (let i = 1; i <= segs; i++) {
      ang += curl / segs + R(-0.035, 0.035);
      const p = pts[i - 1];
      pts.push([p[0] + Math.sin(ang) * len / segs, p[1] + Math.cos(ang) * len / segs]);
    }
    return pts;
  };
  // Point & direction angle at arc fraction t of a polyline
  const at = (pts, t) => {
    const f = Math.min(pts.length - 1.001, t * (pts.length - 1));
    const i = Math.floor(f);
    const k = f - i;
    const a = pts[i];
    const b = pts[i + 1];
    return { p: [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], a: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  };

  const sprays = [];

  // 0. London plane: four or five twigs fanning out, big palmate leaves on long stalks, alternating along them
  {
    const prims = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n - 0.5;
      const pts = twig(f * 0.08, 0, f * 1.55 + R(-0.1, 0.1), R(0.62, 0.8) * (1 - Math.abs(f) * 0.32), f * 0.6);
      prims.push({ type: 'twig', pts, w0: 0.016, w1: 0.006 });
      let side = rng() < 0.5 ? 1 : -1;
      for (let t = R(0.18, 0.26); t < 0.97; t += R(0.15, 0.19)) {
        const { p, a } = at(pts, t);
        side = -side;
        const la = a + side * R(0.55, 1.05);
        const len = R(0.17, 0.23) * (1 - t * 0.25);
        const stalk = len * 0.32;
        const q = [p[0] + Math.sin(la) * stalk, p[1] + Math.cos(la) * stalk];
        prims.push({ type: 'stalk', a: p, b: q, w: 0.006 });
        prims.push({ type: 'palmate', p: q, a: la + R(-0.25, 0.25), len, t });
      }
      const tip = at(pts, 1);
      prims.push({ type: 'palmate', p: tip.p, a: tip.a + R(-0.2, 0.2), len: R(0.15, 0.19), t: 1 });
    }
    sprays.push(prims);
  }

  // 1. Honey locust: slender twigs bearing feathery compound fronds of tiny paired leaflets (lacy, light-dappled)
  {
    const prims = [];
    const n = 3;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n - 0.5;
      const pts = twig(0, 0, f * 1.3 + R(-0.1, 0.1), R(0.5, 0.62), f * 0.5);
      prims.push({ type: 'twig', pts, w0: 0.012, w1: 0.005 });
      let side = rng() < 0.5 ? 1 : -1;
      for (let t = R(0.12, 0.2); t <= 1.0; t += R(0.2, 0.26)) {
        const { p, a } = at(pts, Math.min(t, 1));
        side = -side;
        const fa = a + side * R(0.35, 0.8);
        const flen = R(0.26, 0.36);
        const rachis = twig(p[0], p[1], fa, flen, side * R(-0.3, 0.1), 8);
        prims.push({ type: 'stalk', pts: rachis, w: 0.004 });
        for (let s = 0.12; s < 0.98; s += 0.07) {
          const r = at(rachis, s);
          for (const sd of [-1, 1]) {
            prims.push({ type: 'oval', p: r.p, a: r.a + sd * R(1.0, 1.35), len: R(0.032, 0.042), wid: 0.38, t: Math.min(1, t + s * 0.3) });
          }
        }
        const end = at(rachis, 1);
        prims.push({ type: 'oval', p: end.p, a: end.a, len: 0.036, wid: 0.38, t: 1 });
      }
    }
    sprays.push(prims);
  }

  // 2. American elm: zigzag twigs, drooping a little, with two ranks of oval, pointed, lopsided leaves
  {
    const prims = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n - 0.5;
      const pts = twig(f * 0.06, 0, f * 1.6 + R(-0.1, 0.1), R(0.5, 0.66) * (1 - Math.abs(f) * 0.25), f * 0.9, 14);
      prims.push({ type: 'twig', pts, w0: 0.012, w1: 0.004 });
      let side = rng() < 0.5 ? 1 : -1;
      for (let t = R(0.1, 0.16); t < 0.97; t += R(0.085, 0.11)) {
        const { p, a } = at(pts, t);
        side = -side;
        prims.push({ type: 'oval', p, a: a + side * R(0.6, 1.0), len: R(0.1, 0.13) * (1 - t * 0.2), wid: 0.5, skew: side * 0.12, t });
      }
      const tip = at(pts, 1);
      prims.push({ type: 'oval', p: tip.p, a: tip.a, len: 0.09, wid: 0.48, t: 1 });
    }
    sprays.push(prims);
  }

  // 3. Far-canopy clump: a ragged, roundish mass of leaves (one card stands for a whole section of a distant crown)
  {
    const prims = [];
    const lobes = Array.from({ length: 7 }, () => ({ a: R(0, Math.PI * 2), r: R(0.75, 1.0), w: R(0.5, 0.9) }));
    const edge = (ang) => 1.25 * lobes.reduce((m, l) => Math.max(m, l.r * Math.cos(Math.min(Math.PI / 2, Math.abs(((ang - l.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / l.w))), 0.6);
    for (let k = 0; k < 520; k++) {
      const ang = R(0, Math.PI * 2);
      const rr = Math.sqrt(rng()) * edge(ang);
      const p = [Math.cos(ang) * rr, 1.3 + Math.sin(ang) * rr];
      prims.push({ type: 'oval', p, a: R(-Math.PI, Math.PI), len: R(0.16, 0.22), wid: 0.55, t: Math.min(1, Math.max(0, (p[1] - 0.2) / 2.2)) });
    }
    sprays.push(prims);
  }
  return sprays;
}

// Bounding box of a spray (metres), with leaves treated as discs round their centre
function sprayBounds(prims) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const add = (x, y, r = 0) => {
    minX = Math.min(minX, x - r);
    maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r);
    maxY = Math.max(maxY, y + r);
  };
  for (const q of prims) {
    if (q.type === 'twig' || (q.type === 'stalk' && q.pts)) for (const p of q.pts) add(p[0], p[1]);
    else if (q.type === 'stalk') {
      add(q.a[0], q.a[1]);
      add(q.b[0], q.b[1]);
    } else {
      add(q.p[0] + Math.sin(q.a) * q.len * 0.5, q.p[1] + Math.cos(q.a) * q.len * 0.5, q.len * 0.62);
    }
  }
  return { minX, maxX, minY, maxY };
}

function createLeafAtlas() {
  const ctx2d = () => {
    const c = document.createElement('canvas');
    c.width = c.height = ATLAS_SIZE;
    return c.getContext('2d', { willReadFrequently: true });
  };
  const col = ctx2d(); // r leaf brightness, g hue jitter, b twig mask
  const cov = ctx2d(); // coverage
  // Mean leaf value under the empty texels, so filtering never pulls black (or twig brown) into the leaf edges
  col.fillStyle = 'rgb(170, 128, 0)';
  col.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  for (const c of [col, cov]) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
  }
  const rng = mulberry32(20261015);
  const R = (a, b) => a + (b - a) * rng();
  const sprays = buildSprays(rng);
  const tileMeters = [];

  sprays.forEach((prims, k) => {
    // Fit: attachment point at the bottom centre of the tile (the far clump: centred), widest extent to the gutter
    const b = sprayBounds(prims);
    const [ox, oy] = tileOrigin(k);
    const room = TILE - 2 * GUTTER;
    let s;
    let cx;
    let by;
    if (k === TILE_FAR) {
      s = room / Math.max(b.maxX - b.minX, b.maxY - b.minY);
      cx = ox + TILE / 2 - ((b.minX + b.maxX) / 2) * s;
      by = oy + TILE / 2 + ((b.minY + b.maxY) / 2) * s;
    } else {
      s = Math.min((room / 2) / Math.max(-b.minX, b.maxX), room / Math.max(b.maxY, 0.01));
      cx = ox + TILE / 2;
      by = oy + TILE - GUTTER;
    }
    tileMeters[k] = room / s;
    const X = (p) => cx + p[0] * s;
    const Y = (p) => by - p[1] * s;
    // Point (u along, v across) of a leaf from P at angle a, L long & W wide (canvas space)
    const frame = (P, a, L, W) => {
      const d = [Math.sin(a), -Math.cos(a)];
      const x0 = X(P);
      const y0 = Y(P);
      return (u, v) => [x0 + d[0] * u * L * s - d[1] * v * W * s, y0 + d[1] * u * L * s + d[0] * v * W * s];
    };
    const ovalPath = (c, f, skew = 0) => {
      c.moveTo(...f(0, 0));
      c.bezierCurveTo(...f(0.05, 0.6 + skew), ...f(0.6, 0.62), ...f(1, 0));
      c.bezierCurveTo(...f(0.6, -0.62), ...f(0.05, -0.6 + skew), ...f(0, 0));
    };
    const halfPath = (c, f, skew = 0) => {
      c.moveTo(...f(0, 0));
      c.bezierCurveTo(...f(0.05, 0.6 + skew), ...f(0.6, 0.62), ...f(1, 0));
      c.closePath();
    };
    // Same path on both canvases: data colour on one, white coverage on the other
    const fill = (path, rgb) => {
      for (const [c, style] of [[col, rgb], [cov, '#fff']]) {
        c.beginPath();
        path(c);
        c.fillStyle = style;
        c.fill();
      }
    };
    const stroke = (pts, w0, w1, rgb) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const w = Math.max(0.8, lerp(w0, w1, i / (pts.length - 1)) * s);
        for (const [c, style] of [[col, rgb], [cov, '#fff']]) {
          c.beginPath();
          c.moveTo(X(pts[i]), Y(pts[i]));
          c.lineTo(X(pts[i + 1]), Y(pts[i + 1]));
          c.lineWidth = w;
          c.strokeStyle = style;
          c.stroke();
        }
      }
    };
    const leafRGB = (t) => {
      // brighter towards the sunlit outer end of the spray, a few darker or older leaves
      const r = Math.min(255, Math.round(255 * R(0.6, 0.9) * (0.8 + 0.2 * t)));
      return [r, Math.round(255 * rng())];
    };
    const rgb = (r, g, bl = 0) => `rgb(${r}, ${g}, ${bl})`;

    for (const q of prims) {
      if (q.type === 'twig') stroke(q.pts, q.w0, q.w1, rgb(110, 128, 255));
      else if (q.type === 'stalk') stroke(q.pts || [q.a, q.b], q.w, q.w * 0.7, rgb(120, 128, 150));
      else if (q.type === 'oval') {
        const [r, g] = leafRGB(q.t);
        const f = frame(q.p, q.a, q.len, q.len * q.wid);
        fill((c) => ovalPath(c, f, q.skew || 0), rgb(r, g));
        if (q.len * s > 9) {
          // one half of the blade a little darker (folded along the midrib) and the midrib itself
          col.beginPath();
          halfPath(col, f, q.skew || 0);
          col.fillStyle = rgb(Math.round(r * 0.84), g);
          col.fill();
        }
      } else if (q.type === 'palmate') {
        // Five pointed lobes radiating from the blade centre: main, two side & two small basal ones
        const [r, g] = leafRGB(q.t);
        const L = q.len;
        const cP = [q.p[0] + Math.sin(q.a) * L * 0.22, q.p[1] + Math.cos(q.a) * L * 0.22];
        const lobes = [[0, 0.78, 0.36], [0.85, 0.62, 0.34], [-0.85, 0.62, 0.34], [1.65, 0.34, 0.36], [-1.65, 0.34, 0.36]];
        lobes.forEach(([da, ll, ww], li) => {
          const f = frame(cP, q.a + da + R(-0.08, 0.08), L * ll, L * ll * ww);
          const shade = li === 0 ? 1 : (da > 0 ? 0.88 : 0.95);
          fill((c) => ovalPath(c, f), rgb(Math.round(r * shade), g));
        });
        fill((c) => c.arc(X(cP), Y(cP), L * 0.24 * s, 0, Math.PI * 2), rgb(Math.round(r * 0.96), g));
      }
    }
  });

  // Colour data + coverage -> level 0, then a mip chain whose alpha keeps each tile's coverage
  const data = col.getImageData(0, 0, ATLAS_SIZE, ATLAS_SIZE).data;
  const mask = cov.getImageData(0, 0, ATLAS_SIZE, ATLAS_SIZE).data;
  const level0 = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
  for (let i = 0; i < level0.length; i += 4) {
    level0[i] = data[i];
    level0[i + 1] = data[i + 1];
    level0[i + 2] = data[i + 2];
    level0[i + 3] = mask[i + 3];
  }
  const tex = new THREE.DataTexture(level0, ATLAS_SIZE, ATLAS_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = coverageMips(level0, ATLAS_SIZE, 2);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  tex.name = 'TreeLeafAtlas';
  return { texture: tex, tileMeters };
}

// Box-filtered mip chain whose alpha is rescaled per tile so the share of texels above the alpha-test cutoff stays as
// it is at level 0 (otherwise alpha-tested foliage thins out and vanishes at distance)
function coverageMips(level0, size, tiles, cutoff = 128) {
  const levels = [{ data: level0, width: size, height: size }];
  const target = [];
  const tilePx = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      let n = 0;
      for (let y = ty * tilePx; y < (ty + 1) * tilePx; y++) {
        for (let x = tx * tilePx; x < (tx + 1) * tilePx; x++) if (level0[(y * size + x) * 4 + 3] >= cutoff) n++;
      }
      target.push(n / (tilePx * tilePx));
    }
  }
  const meanTarget = target.reduce((a, b) => a + b, 0) / target.length;
  let src = level0;
  let w = size;
  const hist = new Uint32Array(256);
  while (w > 1) {
    const h = w >> 1;
    const dst = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < h; x++) {
        const i0 = ((2 * y) * w + 2 * x) * 4;
        const i1 = i0 + w * 4;
        const o = (y * h + x) * 4;
        for (let c = 0; c < 4; c++) dst[o + c] = (src[i0 + c] + src[i0 + 4 + c] + src[i1 + c] + src[i1 + 4 + c] + 2) >> 2;
      }
    }
    const nt = h >= tiles ? tiles : 1;
    const tp = h / nt;
    for (let ty = 0; ty < nt; ty++) {
      for (let tx = 0; tx < nt; tx++) {
        const want = (nt === tiles ? target[ty * tiles + tx] : meanTarget) * tp * tp;
        hist.fill(0);
        for (let y = ty * tp; y < (ty + 1) * tp; y++) for (let x = tx * tp; x < (tx + 1) * tp; x++) hist[dst[(y * h + x) * 4 + 3]]++;
        let acc = 0;
        let aStar = 255;
        for (let a = 255; a >= 1; a--) {
          acc += hist[a];
          if (acc >= want) {
            aStar = a;
            break;
          }
        }
        const scale = cutoff / Math.max(aStar, 1);
        if (Math.abs(scale - 1) < 0.01) continue;
        for (let y = ty * tp; y < (ty + 1) * tp; y++) {
          for (let x = tx * tp; x < (tx + 1) * tp; x++) {
            const i = (y * h + x) * 4 + 3;
            dst[i] = Math.min(255, Math.round(dst[i] * scale));
          }
        }
      }
    }
    levels.push({ data: dst, width: h, height: h });
    src = dst;
    w = h;
  }
  return levels;
}

// =====================================================================================================================
// 2. SPECIES: trunk / leader (radius, top, lean), scaffold limbs (count, heights up the leader, tilt off vertical and
//    length blended from the lowest to the highest limb), branches & twigs (count, span along the parent, angle off it,
//    length as a share of the parent or in metres), bending per metre (up: toward the sky, out: away from the trunk,
//    droop: down, growing toward the tips), leaf cards per twig (scale, droop) and the per-tree foliage tints (sRGB).
//    Scale 1 is a mature park tree; street trees are planted smaller.
// =====================================================================================================================
const SPECIES = [
  { // 0: London plane: tall clear trunk and leader with heavy ascending limbs, a broad rounded crown of big leaves
    name: 'plane', tile: 0,
    trunk: { r: 0.3, top: 8.6, lean: 0.04, segs: 8 },
    limbs: { n: 6, y: [3.4, 7.4], tilt: [1.0, 0.36], len: [4.6, 2.8], r: 0.62, up: 0.07, out: 0, droop: 0, jitter: 0.07, segs: 6 },
    branches: { n: 4, t: [0.3, 0.98], angle: [0.55, 0.95], len: [0.62, 0.42], up: 0.06, out: 0.02, droop: 0, jitter: 0.1, segs: 4 },
    twigs: { n: 3, t: [0.3, 1.0], angle: [0.6, 1.05], len: [1.15, 0.75], up: 0.02, out: 0, droop: 0.04, jitter: 0.12, segs: 2 },
    cards: { perTwig: 2, scale: [0.85, 1.1], droop: 0.05 },
    tints: [0x4b6a29, 0x5a7a2f, 0x3f5e25]
  },
  { // 1: Honey locust: slim trunk forking into spreading, zigzag limbs, an open layered crown of feathery fronds
    name: 'locust', tile: 1,
    trunk: { r: 0.19, top: 5.4, lean: 0.07, segs: 7 },
    limbs: { n: 5, y: [2.6, 5.0], tilt: [1.12, 0.55], len: [4.2, 2.8], r: 0.68, up: 0.04, out: 0, droop: 0, jitter: 0.16, segs: 6 },
    branches: { n: 4, t: [0.3, 0.98], angle: [0.6, 1.05], len: [0.6, 0.42], up: 0.03, out: 0.03, droop: 0.02, jitter: 0.16, segs: 4 },
    twigs: { n: 3, t: [0.3, 1.0], angle: [0.55, 1.0], len: [1.0, 0.65], up: 0, out: 0, droop: 0.06, jitter: 0.14, segs: 2 },
    cards: { perTwig: 2, scale: [0.85, 1.1], droop: 0.1 },
    tints: [0x7b8c33, 0x8d9b3d, 0x6c7f2d]
  },
  { // 2: American elm: trunk forking low into upright limbs that arch outward, a tall vase with drooping twigs
    name: 'elm', tile: 2,
    trunk: { r: 0.28, top: 4.3, lean: 0.03, segs: 6 },
    limbs: { n: 5, y: [3.3, 4.1], tilt: [0.36, 0.22], len: [7.4, 7.0], r: 0.6, up: 0, out: 0.075, droop: 0, jitter: 0.06, segs: 7 },
    branches: { n: 5, t: [0.35, 1.0], angle: [0.5, 0.85], len: [0.44, 0.3], up: 0, out: 0.05, droop: 0.07, jitter: 0.1, segs: 4 },
    twigs: { n: 3, t: [0.3, 1.0], angle: [0.5, 0.95], len: [1.3, 0.85], up: 0, out: 0, droop: 0.16, jitter: 0.12, segs: 2 },
    cards: { perTwig: 2, scale: [0.85, 1.1], droop: 0.4 },
    tints: [0x44622a, 0x53702e, 0x3a5724]
  },
  // San Francisco's street trees (P4.5, sf-street-details.js) add three more from the same rules:
  { // 3: Ficus & other dense evergreens (laurel fig, Brisbane box, magnolia): short trunk, many limbs, a dense dark dome
    name: 'ficus', tile: 2,
    trunk: { r: 0.26, top: 2.6, lean: 0.03, segs: 6 },
    limbs: { n: 7, y: [1.9, 2.6], tilt: [1.05, 0.5], len: [3.6, 2.6], r: 0.6, up: 0.1, out: 0, droop: 0, jitter: 0.1, segs: 6 },
    branches: { n: 5, t: [0.25, 0.98], angle: [0.5, 0.95], len: [0.55, 0.4], up: 0.05, out: 0.03, droop: 0.02, jitter: 0.12, segs: 4 },
    twigs: { n: 4, t: [0.3, 1.0], angle: [0.6, 1.05], len: [1.0, 0.7], up: 0.03, out: 0, droop: 0.03, jitter: 0.12, segs: 2 },
    cards: { perTwig: 3, scale: [0.9, 1.15], droop: 0.05 },
    tints: [0x2f4a22, 0x3a5527, 0x29421d]
  },
  { // 4: Palm (Canary Island date, Mexican fan, queen): a tall bare trunk under a head of arching fronds
    name: 'palm', tile: 1, fronds: true,
    trunk: { r: 0.28, top: 9.0, lean: 0.05, segs: 8 },
    limbs: { n: 16, y: [8.6, 9.0], tilt: [1.5, 0.35], len: [3.6, 2.6], r: 0.15, up: 0, out: 0, droop: 0.22, jitter: 0.05, segs: 5 },
    branches: { n: 0, t: [0.15, 0.98], angle: [1.1, 1.3], len: [0.18, 0.1], up: 0, out: 0, droop: 0.05, jitter: 0.05, segs: 2 },
    twigs: { n: 0, t: [0.6, 1.0], angle: [0.3, 0.5], len: [0.5, 0.4], up: 0, out: 0, droop: 0.1, jitter: 0.05, segs: 1 },
    cards: { perTwig: 2, scale: [2.2, 2.6], droop: 0.3 },
    tints: [0x5b6e2c, 0x6a7a33, 0x4f6427]
  },
  { // 5: Conifer (pines, cypress, fern pine): a straight leader, near-level limbs shortening upward into a cone
    name: 'conifer', tile: 1,
    trunk: { r: 0.3, top: 11, lean: 0.02, segs: 9 },
    limbs: { n: 14, y: [1.8, 10.5], tilt: [1.45, 1.0], len: [3.4, 0.7], r: 0.35, up: 0.02, out: 0, droop: 0.05, jitter: 0.06, segs: 4 },
    branches: { n: 3, t: [0.3, 0.95], angle: [0.7, 1.1], len: [0.45, 0.3], up: 0, out: 0.02, droop: 0.05, jitter: 0.1, segs: 3 },
    twigs: { n: 2, t: [0.3, 1.0], angle: [0.6, 1.0], len: [0.9, 0.6], up: 0, out: 0, droop: 0.08, jitter: 0.1, segs: 2 },
    cards: { perTwig: 2, scale: [0.8, 1.0], droop: 0.1 },
    tints: [0x23402a, 0x2c4a30, 0x1f3a26]
  },
  // The warm band's (Hometown towns in the tropics and subtropics: tools/hometown/compile.py TREE_CLASS 6..10), built only
  // when a town plants them (createTreeField):
  { // 6: Royal palm: a tall smooth pale-grey column, a green crownshaft, a crown of long arching feather fronds
    name: 'royal', tile: 1, fronds: true, light: true,
    trunk: { r: 0.22, top: 16, lean: 0.02, segs: 10 },
    limbs: { n: 15, y: [15.3, 16], tilt: [1.65, 0.4], len: [4.4, 3.4], r: 0.15, up: 0, out: 0, droop: 0.2, jitter: 0.05, segs: 6 },
    branches: { n: 0, t: [0.15, 0.98], angle: [1.1, 1.3], len: [0.18, 0.1], up: 0, out: 0, droop: 0.05, jitter: 0.05, segs: 2 },
    twigs: { n: 0, t: [0.6, 1.0], angle: [0.3, 0.5], len: [0.5, 0.4], up: 0, out: 0, droop: 0.1, jitter: 0.05, segs: 1 },
    cards: { perTwig: 2, scale: [2.3, 2.7], droop: 0.3 },
    tints: [0x5f7a2e, 0x6b8434, 0x56702a]
  },
  { // 7: Coconut palm: a slim ringed trunk leaning out and curving back up, a head of long drooping fronds
    name: 'coconut', tile: 1, fronds: true, light: true,
    trunk: { r: 0.2, top: 12, lean: 0.4, curve: 0.045, segs: 12 },
    limbs: { n: 18, y: [11.6, 12], tilt: [1.85, 0.55], len: [4.6, 3.6], r: 0.16, up: 0, out: 0, droop: 0.32, jitter: 0.06, segs: 6 },
    branches: { n: 0, t: [0.15, 0.98], angle: [1.1, 1.3], len: [0.18, 0.1], up: 0, out: 0, droop: 0.05, jitter: 0.05, segs: 2 },
    twigs: { n: 0, t: [0.6, 1.0], angle: [0.3, 0.5], len: [0.5, 0.4], up: 0, out: 0, droop: 0.1, jitter: 0.05, segs: 1 },
    cards: { perTwig: 2, scale: [2.3, 2.7], droop: 0.35 },
    tints: [0x667a2c, 0x748632, 0x5c7028]
  },
  { // 8: Sabal (cabbage) palm: a short rough trunk under a dense round head of stiff fan fronds, some hanging down
    name: 'sabal', tile: 1, fronds: true, light: true,
    trunk: { r: 0.24, top: 7.5, lean: 0.07, segs: 7 },
    limbs: { n: 22, y: [6.7, 7.5], tilt: [2.3, 0.2], len: [2.6, 2.1], r: 0.14, up: 0, out: 0, droop: 0.08, jitter: 0.06, segs: 4 },
    branches: { n: 0, t: [0.15, 0.98], angle: [1.1, 1.3], len: [0.18, 0.1], up: 0, out: 0, droop: 0.05, jitter: 0.05, segs: 2 },
    twigs: { n: 0, t: [0.6, 1.0], angle: [0.3, 0.5], len: [0.5, 0.4], up: 0, out: 0, droop: 0.1, jitter: 0.05, segs: 1 },
    cards: { perTwig: 2, scale: [2.0, 2.4], droop: 0.1 },
    tints: [0x4e6430, 0x58703a, 0x47602c]
  },
  { // 9: Sea grape: a multi-stemmed shrub forking at the ground, a broad mound of big round leathery leaves
    name: 'seagrape', tile: 0, light: true,
    trunk: { r: 0.11, top: 0.5, lean: 0.2, segs: 3 },
    limbs: { n: 6, y: [0.25, 0.5], tilt: [1.2, 0.6], len: [2.4, 1.9], r: 0.75, up: 0.05, out: 0, droop: 0.02, jitter: 0.12, segs: 4 },
    branches: { n: 3, t: [0.3, 0.98], angle: [0.6, 1.0], len: [0.55, 0.4], up: 0.04, out: 0.02, droop: 0.02, jitter: 0.12, segs: 3 },
    twigs: { n: 2, t: [0.3, 1.0], angle: [0.6, 1.05], len: [0.9, 0.6], up: 0.02, out: 0, droop: 0.04, jitter: 0.12, segs: 2 },
    cards: { perTwig: 3, scale: [0.8, 1.0], droop: 0.08 },
    tints: [0x5d7630, 0x6c8236, 0x6e6a30]
  },
  { // 10: Clipped hedge (ficus / clusia / sea grape hedges along the property lines): a block HEDGE.l m long, its ends
    //     overlapping its neighbours', leaf-card skins over a solid core (hedge: buildHedgeGeometries)
    name: 'hedge', tile: 3, light: true, hedge: { l: 2.25, w: 1.0, h: 1.7 },
    trunk: { r: 0.1, top: 1, lean: 0, segs: 1 }, limbs: { n: 0 }, branches: { n: 0 }, twigs: { n: 0 }, cards: { perTwig: 0, scale: [1, 1], droop: 0 },
    tints: [0x3e5c26, 0x46652b, 0x385424]
  },
  { // 11: Spruce (Colorado blue and Engelmann spruce, the mountain west's yard and park evergreen; montana): a straight
    //     leader under a dense narrow cone, its many whorls of limbs sweeping down and out, short at the spire, sprays
    //     thick along every branch (the old 5 is an open pine; a spruce reads as a solid dark spire)
    name: 'spruce', tile: 3,
    trunk: { r: 0.24, top: 12.2, lean: 0.015, segs: 10 },
    limbs: { n: 38, y: [0.8, 11.9], tilt: [1.8, 1.0], len: [3.3, 0.3], r: 0.32, up: 0.0, out: 0, droop: 0.06, jitter: 0.05, segs: 4 },
    branches: { n: 5, t: [0.15, 0.98], angle: [0.75, 1.15], len: [0.42, 0.3], up: 0, out: 0.02, droop: 0.12, jitter: 0.1, segs: 3 },
    twigs: { n: 3, t: [0.2, 1.0], angle: [0.6, 1.0], len: [0.8, 0.55], up: 0, out: 0, droop: 0.12, jitter: 0.1, segs: 2 },
    cards: { perTwig: 4, scale: [0.3, 0.38], droop: 0.25 }, cone: true,
    tints: [0x1f3a2a, 0x274433, 0x1b3324]
  }
];
const SPRUCE = 11;
const WARM_SPECIES = 6; // (species from here on are built only when a field plants them)
// (`light` species, the warm band's: one variant, palms' fronds carded more coarsely, their far level just a 10-card crown
// shell over the trunk, a hedge's far level its core alone, shadows from the near level only: planted by the thousand)
const variantsOf = (sp) => (sp.light ? 1 : 2);

// =====================================================================================================================
// 3. SKELETON
// =====================================================================================================================

// Unit vector `angle` off `dir`, turned `azimuth` round it
function deflect(dir, angle, azimuth) {
  const ref = Math.abs(dir.y) < 0.95 ? new V3(0, 1, 0) : new V3(1, 0, 0);
  const u = new V3().crossVectors(dir, ref).normalize();
  const w = new V3().crossVectors(dir, u);
  return dir.clone().multiplyScalar(Math.cos(angle))
    .addScaledVector(u, Math.sin(angle) * Math.cos(azimuth))
    .addScaledVector(w, Math.sin(angle) * Math.sin(azimuth))
    .normalize();
}

// A branch as a polyline from p0 along dir, len metres in segs steps (or at the given length fractions), bending per
// metre toward the sky (up), away from the trunk axis (out) and downward toward its tip (droop), with some wander
function growBranch(p0, dir, len, r0, r1, segs, bend, rng, level, schedule = null) {
  const ts = schedule || Array.from({ length: segs + 1 }, (_, i) => i / segs);
  const pts = [p0.clone()];
  const rad = [r0];
  const d = dir.clone();
  const p = p0.clone();
  const out = new V3();
  for (let i = 1; i < ts.length; i++) {
    const t = ts[i];
    const step = (t - ts[i - 1]) * len;
    out.set(p.x, 0, p.z);
    if (out.lengthSq() > 1e-6) out.normalize();
    d.x += out.x * bend.out * step + (rng() - 0.5) * bend.jitter;
    d.y += (bend.up - bend.droop * t * 2.0) * step + (rng() - 0.5) * bend.jitter * 0.6;
    d.z += out.z * bend.out * step + (rng() - 0.5) * bend.jitter;
    d.normalize();
    p.addScaledVector(d, step);
    pts.push(p.clone());
    rad.push(r0 + (r1 - r0) * Math.pow(t, 0.8));
  }
  return { pts, rad, len, level, ts };
}

// Point, direction & radius at length fraction t of a branch
function along(b, t) {
  const ts = b.ts;
  let i = 0;
  while (i < ts.length - 2 && ts[i + 1] < t) i++;
  const k = Math.min(1, Math.max(0, (t - ts[i]) / (ts[i + 1] - ts[i])));
  return {
    p: b.pts[i].clone().lerp(b.pts[i + 1], k),
    d: b.pts[i + 1].clone().sub(b.pts[i]).normalize(),
    r: lerp(b.rad[i], b.rad[i + 1], k)
  };
}

function growTree(sp, seed) {
  const rng = mulberry32(seed);
  const R = (a, b) => a + (b - a) * rng();
  const branches = [];
  const still = { up: 0, out: 0, droop: 0, jitter: 0.025 };

  // Trunk & leader: leaning a little, flaring at the root (dense rings at the base), tapering to a slim top
  const T = sp.trunk;
  const lean = R(0, Math.PI * 2);
  const trunkDir = new V3(Math.cos(lean) * T.lean, 1, Math.sin(lean) * T.lean).normalize();
  const schedule = [0, 0.03, 0.08];
  for (let i = 1; i <= T.segs; i++) schedule.push(0.08 + (0.92 * i) / T.segs);
  // (a coconut palm's trunk curves back toward the sky: T.curve per metre)
  const trunk = growBranch(new V3(0, 0, 0), trunkDir, T.top, T.r, T.r * 0.3, T.segs, T.curve ? { ...still, up: T.curve } : still, rng, 0, schedule);
  trunk.rad = trunk.rad.map((r, i) => r * (1 + 0.75 * Math.exp(-(trunk.ts[i] * T.top) / 0.28)));
  branches.push(trunk);

  // Scaffold limbs spiralling up the leader by the golden angle; branches along each limb; twigs along each branch
  const L = sp.limbs;
  const B = sp.branches;
  const W = sp.twigs;
  let az = R(0, Math.PI * 2);
  for (let i = 0; i < L.n; i++) {
    const f = L.n > 1 ? i / (L.n - 1) : 0;
    const y = lerp(L.y[0], L.y[1], f) + R(-0.25, 0.25);
    const base = along(trunk, Math.min(0.98, y / T.top));
    az += 2.39996 + R(-0.35, 0.35);
    const tilt = lerp(L.tilt[0], L.tilt[1], f) + R(-0.08, 0.08);
    const dir = new V3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
    const len = lerp(L.len[0], L.len[1], f) * R(0.88, 1.1);
    const limb = growBranch(base.p, dir, len, base.r * L.r, 0.035, L.segs, L, rng, 1);
    branches.push(limb);

    const nb = B.n ? B.n + (rng() < 0.5 ? 1 : 0) : 0; // (none at all on a palm's fronds)
    let baz = R(0, Math.PI * 2);
    for (let j = 0; j < nb; j++) {
      const bt = lerp(B.t[0], B.t[1], (j + R(0.15, 0.85)) / nb);
      const a = along(limb, bt);
      baz += 2.39996 + R(-0.4, 0.4);
      const bdir = deflect(a.d, R(B.angle[0], B.angle[1]), baz);
      const outw = new V3(a.p.x, 0, a.p.z).normalize();
      if (bdir.dot(outw) < -0.15) bdir.addScaledVector(outw, 0.7).normalize(); // keep out of the crown core
      const blen = len * lerp(B.len[0], B.len[1], bt) * R(0.85, 1.12);
      const br = growBranch(a.p, bdir, blen, Math.max(0.022, a.r * 0.62), 0.014, B.segs, B, rng, 2);
      br.parentT = bt;
      branches.push(br);

      const nw = W.n + (rng() < 0.4 ? 1 : 0);
      let taz = R(0, Math.PI * 2);
      for (let k = 0; k < nw; k++) {
        const tt = lerp(W.t[0], W.t[1], (k + R(0.2, 0.8)) / nw);
        const ta = along(br, tt);
        taz += 2.39996 + R(-0.5, 0.5);
        const tdir = deflect(ta.d, R(W.angle[0], W.angle[1]), taz);
        const tw = growBranch(ta.p, tdir, lerp(W.len[0], W.len[1], tt) * R(0.8, 1.2), Math.max(0.012, ta.r * 0.7), 0.006, W.segs, W, rng, 3);
        tw.parentT = tt;
        branches.push(tw);
      }
    }
  }
  return branches;
}

// =====================================================================================================================
// 4. GEOMETRY: bark tubes & leaf cards of one species / variant at one level of detail
// =====================================================================================================================
class TreeGeometryBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.uv = [];
    this.attr = [];
    this.idx = [];
  }

  vertex(p, n, u, v, leaf, ao, sway, rnd) {
    this.pos.push(p.x, p.y, p.z);
    this.nrm.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.attr.push(leaf, ao, sway, rnd);
    return this.pos.length / 3 - 1;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aTree', new THREE.Float32BufferAttribute(this.attr, 4));
    const vCount = this.pos.length / 3;
    g.setIndex(vCount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// Tapered tube along a branch with parallel-transported rings (every `stride`-th skeleton point); uv in metres
function addTube(gb, b, radial, stride, aoAt, swayAt) {
  const n = b.pts.length;
  const keep = [];
  for (let i = 0; i < n; i += stride) keep.push(i);
  if (keep[keep.length - 1] !== n - 1) keep.push(n - 1);
  const tangent = (i) => {
    const a = b.pts[Math.max(0, i - 1)];
    const c = b.pts[Math.min(n - 1, i + 1)];
    return c.clone().sub(a).normalize();
  };
  let T = tangent(keep[0]);
  let N = Math.abs(T.y) < 0.9 ? new V3(0, 1, 0).cross(T).normalize() : new V3(1, 0, 0).cross(T).normalize();
  const q = new THREE.Quaternion();
  const around = 2 * Math.PI * Math.max(b.rad[0], 0.02);
  let vLen = 0;
  const base = gb.pos.length / 3;
  const dir = new V3();
  const p = new V3();
  keep.forEach((i, ki) => {
    if (ki > 0) {
      const T2 = tangent(i);
      q.setFromUnitVectors(T, T2);
      N.applyQuaternion(q).normalize();
      T = T2;
      vLen += b.pts[i].distanceTo(b.pts[keep[ki - 1]]);
    }
    const Bn = new V3().crossVectors(T, N);
    const t = b.ts[i];
    const ao = aoAt(b.pts[i]);
    const sway = swayAt(b, t);
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      dir.copy(N).multiplyScalar(Math.cos(ang)).addScaledVector(Bn, Math.sin(ang));
      p.copy(b.pts[i]).addScaledVector(dir, b.rad[i]);
      gb.vertex(p, dir, (j / radial) * around, vLen, 0, ao, sway, 0);
    }
  });
  // Rings run counter-clockwise round the tangent, so (a, a + 1, c) is counter-clockwise seen from outside: the front
  // faces point out along the normals (the material drops the bark's back faces)
  for (let k = 0; k < keep.length - 1; k++) {
    for (let j = 0; j < radial; j++) {
      const a = base + k * (radial + 1) + j;
      const c = a + radial + 1;
      gb.idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
}

// Leaf card: bottom edge centred on `at`, rising along `up`, facing `face`; uv over atlas tile `tile` (mirrored or not)
function addCard(gb, at, up, face, size, tile, mirror, rnd, crown) {
  const side = new V3().crossVectors(up, face).normalize();
  const nrm = new V3().crossVectors(side, up).normalize();
  const [ox, oy] = tileOrigin(tile);
  let u0 = (ox + GUTTER) / ATLAS_SIZE;
  let u1 = (ox + TILE - GUTTER) / ATLAS_SIZE;
  if (mirror) [u0, u1] = [u1, u0];
  const vTop = (oy + GUTTER) / ATLAS_SIZE;
  const vBot = (oy + TILE - GUTTER) / ATLAS_SIZE;
  const corners = [
    [-0.5, 0, u0, vBot],
    [0.5, 0, u1, vBot],
    [0.5, 1, u1, vTop],
    [-0.5, 1, u0, vTop]
  ];
  const base = gb.pos.length / 3;
  const p = new V3();
  for (const [sx, sy, u, v] of corners) {
    p.copy(at).addScaledVector(side, sx * size).addScaledVector(up, sy * size);
    const { n, ao } = crown.shade(p, nrm);
    gb.vertex(p, n, u, v, 1, ao, lerp(0.8, 1.0, sy), rnd);
  }
  gb.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// Crown ellipsoid (from the foliage) for shell normals & interior occlusion
function makeCrown(points) {
  const box = new THREE.Box3().setFromPoints(points);
  const C = box.getCenter(new V3());
  const Rr = box.getSize(new V3()).multiplyScalar(0.5).max(new V3(0.5, 0.5, 0.5));
  const tmp = new V3();
  const sn = new V3();
  return {
    C,
    R: Rr,
    bottom: box.min.y,
    // Shell normal (out from the centre, a little skyward) blended with the card face (turned to agree with it)
    shade(p, face) {
      tmp.copy(p).sub(C).divide(Rr);
      const e = tmp.length();
      sn.copy(tmp).normalize();
      sn.y += 0.22;
      sn.normalize();
      const f = face.dot(sn) < 0 ? face.clone().negate() : face.clone();
      const n = sn.clone().multiplyScalar(0.72).addScaledVector(f, 0.28).normalize();
      const top = Math.min(1, Math.max(-1, (p.y - C.y) / Rr.y));
      const ao = (0.22 + 0.78 * smooth(0.15, 1.0, e)) * (0.86 + 0.14 * top);
      return { n, ao };
    },
    // Bark: open below the crown, darker the deeper inside it
    barkAO(p) {
      if (p.y < box.min.y) return 0.9;
      tmp.copy(p).sub(C).divide(Rr);
      return lerp(0.32, 0.8, smooth(0.2, 1.0, tmp.length()));
    }
  };
}

// Sway weight along the hierarchy: 0 on the trunk (whole-tree bend is height based), rising to 1 at the twig tips
function swayWeight(b, t) {
  switch (b.level) {
    case 0: return 0;
    case 1: return 0.18 * t;
    case 2: return 0.18 + 0.4 * t;
    default: return 0.58 + 0.4 * t;
  }
}

// Leaf cards of one tree: lod 0 on every twig, lod 1 fewer & larger along the branches, lod 2 a shell of whole-crown
// cards (far-canopy tile) round the crown ellipsoid
function placeCards(sp, branches, lod, tileMeters, rng, crown) {
  const R = (a, b) => a + (b - a) * rng();
  const cards = [];
  const outward = (p) => new V3(p.x - crown.C.x, (p.y - crown.C.y) * 0.6, p.z - crown.C.z).normalize();
  const orient = (p, d, droop) => {
    const o = outward(p);
    const up = d.clone().multiplyScalar(0.55).addScaledVector(o, 0.45)
      .add(new V3(R(-0.3, 0.3), R(-0.2, 0.3), R(-0.3, 0.3)));
    up.y -= droop;
    up.normalize();
    let face = o.clone().add(new V3(R(-0.9, 0.9), R(-0.6, 0.9), R(-0.9, 0.9))).normalize();
    face.addScaledVector(up, -face.dot(up));
    if (face.lengthSq() < 1e-4) face = new V3(0, 1, 0).cross(up);
    return { up, face: face.normalize() };
  };
  const size = tileMeters[sp.tile];
  if (sp.fronds && lod <= 1) {
    // palm fronds: cards along each frond (limb), overlapping from its base to its tip
    const step = lod === 0 ? (sp.light ? 0.2 : 0.11) : sp.light ? 0.42 : 0.2;
    for (const b of branches) {
      if (b.level !== 1) continue;
      for (let t = 0.08; t < 1; t += step) {
        const a = along(b, t);
        const up = a.d.clone();
        let face = new V3(0, 1, 0).addScaledVector(up, -up.y);
        if (face.lengthSq() < 1e-4) face = new V3(1, 0, 0);
        face.normalize().applyAxisAngle(up, R(-0.35, 0.35));
        const at = a.p.clone().addScaledVector(up, -size * 0.25);
        const sz = size * R(sp.cards.scale[0], sp.cards.scale[1]) * (lod === 0 ? 1 : 1.3) * lerp(1.0, 0.55, t);
        // two cards crossed along the frond: one lying on it, one standing in it (seen from below and from the side)
        cards.push({ at, up, face, size: sz, tile: sp.tile });
        cards.push({ at, up, face: face.clone().applyAxisAngle(up, Math.PI / 2), size: sz, tile: sp.tile });
      }
    }
    return cards;
  }
  if (lod === 0) {
    for (const b of branches) {
      if (b.level !== 3) continue;
      const n = sp.cards.perTwig;
      for (let k = 0; k < n; k++) {
        const t = lerp(0.4, 1.0, (k + R(0.3, 0.9)) / n);
        const a = along(b, t);
        const { up, face } = orient(a.p, a.d, sp.cards.droop);
        cards.push({ at: a.p, up, face, size: size * R(sp.cards.scale[0], sp.cards.scale[1]), tile: sp.tile });
      }
    }
    // a card at the end of every branch fills the gap between its twigs
    for (const b of branches) {
      if (b.level !== 2) continue;
      const a = along(b, 1);
      const { up, face } = orient(a.p, a.d, sp.cards.droop);
      cards.push({ at: a.p, up, face, size: size * (sp.cone ? sp.cards.scale[1] : 1) * R(0.9, 1.1), tile: sp.tile });
    }
  } else if (lod === 1) {
    for (const b of branches) {
      if (b.level !== 2) continue;
      for (const t of [0.42, 0.72, 1.0]) {
        const a = along(b, Math.min(1, t + R(-0.06, 0.04)));
        const { up, face } = orient(a.p, a.d, sp.cards.droop);
        const at = a.p.clone().addScaledVector(outward(a.p), 0.35);
        // (a spruce's: its small clumps' scale, so the cone keeps its outline at 105-420 m)
        cards.push({ at, up, face, size: size * (sp.cone ? sp.cards.scale[1] * 1.5 : 1) * R(1.35, 1.6), tile: sp.tile });
      }
    }
  } else if (sp.cone) {
    // (a spruce's far level: cards round a cone, not the crown's ellipsoid (a round blob): rings up the spire, each
    // ring narrower and its cards smaller, the top one a spire card)
    const bot = crown.bottom, top = crown.C.y + crown.R.y, rB = Math.max(crown.R.x, crown.R.z) * 0.9;
    const rings = 6;
    for (let k = 0; k < rings; k++) {
      const h = (k + 0.35) / rings, y = bot + (top - bot) * h * 0.92, r = rB * (1 - h), m = Math.max(3, Math.round(6 * (1 - h)) + 2);
      const s = Math.max(1.1, 2 * r + 0.6);
      for (let i = 0; i < m; i++) {
        const ph = (i / m) * Math.PI * 2 + k * 0.7 + R(-0.2, 0.2);
        const face = new V3(Math.cos(ph), 0.25, Math.sin(ph)).normalize();
        const at = new V3(crown.C.x + Math.cos(ph) * r * 0.45, y - s * 0.45, crown.C.z + Math.sin(ph) * r * 0.45);
        cards.push({ at, up: new V3(0, 1, 0), face, size: s, tile: sp.tile });
      }
    }
  } else {
    // Fibonacci directions over the crown, fewer underneath; cards centred just inside the shell, facing out
    const n = sp.light ? 10 : 18;
    const meanR = (crown.R.x + crown.R.y + crown.R.z) / 3;
    const s = Math.max(meanR * 1.25, 2.4);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 1.55; // 1 .. -0.55
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const ph = i * 2.39996 + R(-0.2, 0.2);
      const dir = new V3(Math.cos(ph) * r, y, Math.sin(ph) * r);
      const center = crown.C.clone().add(dir.clone().multiply(crown.R).multiplyScalar(0.58));
      const face = dir.clone().add(new V3(R(-0.25, 0.25), R(-0.25, 0.25), R(-0.25, 0.25))).normalize();
      let up = new V3(0, 1, 0).addScaledVector(face, -face.y);
      if (up.lengthSq() < 1e-3) up = new V3(1, 0, 0);
      up.normalize().applyAxisAngle(face, R(-0.5, 0.5));
      const at = center.clone().addScaledVector(up, -s * 0.5);
      cards.push({ at, up, face, size: s, tile: TILE_FAR });
    }
  }
  return cards;
}

// A clipped hedge block (species with `hedge`): a solid core (bark faces, which the tree material colours as dense
// foliage for this species) under skins of overlapping far-clump cards on its sides and top (lod 0: two layers, lod 1:
// one, lod 2: one card per face). Local +x along the hedge, the block's base centred on the origin.
function buildHedgeGeometries(sp, variant, tileMeters) {
  const { l: L, w: W, h: H } = sp.hedge;
  const seed = 7919 * 11 + 104729 * (variant + 1);
  const crown = makeCrown([new V3(-L / 2, 0, -W / 2), new V3(L / 2, H, W / 2)]);
  const geos = [];
  const levels = variant === 0 ? [0, 1, 2] : [0, 1];
  for (const lod of levels) {
    const gb = new TreeGeometryBuilder();
    const rng = mulberry32(seed + lod * 31337);
    const R = (a, b) => a + (b - a) * rng();
    // core: inset 0.14 m, five faces (no bottom), bark uv in metres
    const ix = L / 2 - 0.14, iz = W / 2 - 0.14, iy = H - 0.12;
    const face = (corners, n) => {
      const base = gb.pos.length / 3;
      corners.forEach(([x, y, z], k) => gb.vertex(new V3(x, y, z), n, k === 1 || k === 2 ? 1 : 0, y, 0, 0.55 + 0.35 * (y / H), 0, 0));
      gb.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    face([[-ix, 0, iz], [ix, 0, iz], [ix, iy, iz], [-ix, iy, iz]], new V3(0, 0, 1));
    face([[ix, 0, -iz], [-ix, 0, -iz], [-ix, iy, -iz], [ix, iy, -iz]], new V3(0, 0, -1));
    face([[ix, 0, iz], [ix, 0, -iz], [ix, iy, -iz], [ix, iy, iz]], new V3(1, 0, 0));
    face([[-ix, 0, -iz], [-ix, 0, iz], [-ix, iy, iz], [-ix, iy, -iz]], new V3(-1, 0, 0));
    face([[-ix, iy, iz], [ix, iy, iz], [ix, iy, -iz], [-ix, iy, -iz]], new V3(0, 1, 0));
    // skins: cards of side s every `step` over each face, standing on it (sides) or lying on it (top)
    // (lod 1: one card per face, as a hedge 105-420 m away covers a few pixels; lod 2: the core alone)
    const far = lod >= 1;
    const s = lod === 0 ? 0.95 : Math.max(L, H);
    const layers = lod === 0 ? [0, -0.16] : [0];
    const cards = [];
    const up = new V3(0, 1, 0), along = new V3(1, 0, 0);
    const span = (len, sz) => {
      if (far) return [0];
      const n = Math.max(1, Math.ceil((len - sz * 0.35) / (sz * 0.5)));
      return Array.from({ length: n }, (_, k) => (n === 1 ? 0 : -len / 2 + sz * 0.3 + (k * (len - sz * 0.6)) / (n - 1)));
    };
    const rows = (sz) => {
      if (far) return [0];
      const n = Math.max(1, Math.round((H - sz * 0.2) / (sz * 0.55)));
      return Array.from({ length: n }, (_, k) => (n === 1 ? 0 : (k * (H - sz * 0.85)) / (n - 1)));
    };
    for (const d of lod === 2 ? [] : layers) {
      for (const sgn of [1, -1]) {
        // long sides
        for (const u of span(L, s)) for (const y of rows(s)) {
          cards.push({ at: new V3(u + R(-0.06, 0.06), far ? 0 : y - 0.05, sgn * (W / 2 + d + R(-0.03, 0.03))), up: up.clone(), face: new V3(0, 0, sgn), size: far ? Math.max(L, H) : s * R(0.95, 1.08) });
        }
        // ends
        for (const u of span(W, s)) for (const y of rows(s)) {
          cards.push({ at: new V3(sgn * (L / 2 + d), far ? 0 : y - 0.05, u + R(-0.05, 0.05)), up: up.clone(), face: new V3(sgn, 0, 0), size: far ? Math.max(W, H) : s * R(0.95, 1.08) });
        }
      }
      // top: cards lying flat, rising along +x
      for (const u of span(L, s)) for (const v of span(W, s)) {
        cards.push({ at: new V3(u - (far ? L / 2 : s / 2), H + d + R(-0.03, 0.02), v), up: along.clone(), face: new V3(0, 1, 0), size: far ? L : s * R(0.95, 1.08) });
      }
    }
    for (const c of cards) addCard(gb, c.at, c.up, c.face, c.size, sp.tile, rng() < 0.5, rng(), crown);
    const g = gb.build();
    g.userData = { species: sp.name, variant, lod, cards: cards.length, triangles: gb.idx.length / 3 };
    geos[lod] = g;
  }
  return geos;
}

// One species / variant: [lod0, lod1, lod2] geometries (lod 2 only for variant 0)
function buildTreeGeometries(speciesIndex, variant, tileMeters) {
  const sp = SPECIES[speciesIndex];
  if (sp.hedge) return buildHedgeGeometries(sp, variant, tileMeters);
  const seed = 7919 * (speciesIndex + 1) + 104729 * (variant + 1);
  const branches = growTree(sp, seed);

  // Crown from the full-detail foliage: card anchors pushed out by half a card
  const rngC = mulberry32(seed ^ 0x5bd1e995);
  const tips = [];
  for (const b of branches) if (b.level === 3) tips.push(b.pts[b.pts.length - 1]);
  const roughCrown = makeCrown(tips);
  const cards0 = placeCards(sp, branches, 0, tileMeters, rngC, roughCrown);
  const pts = [];
  for (const c of cards0) {
    pts.push(c.at.clone().addScaledVector(c.up, c.size * 0.5));
    pts.push(c.at.clone().addScaledVector(c.up, c.size));
  }
  const crown = makeCrown(pts);

  const geos = [];
  const levels = variant === 0 ? [0, 1, 2] : [0, 1];
  for (const lod of levels) {
    const gb = new TreeGeometryBuilder();
    const rng = mulberry32(seed + lod * 31337);
    const aoAt = (p) => crown.barkAO(p);
    // Bark: lod 0 everything, lod 1 trunk + limbs + branches (coarser), lod 2 trunk + limbs as thin prisms
    for (const b of branches) {
      if (lod === 0) {
        const radial = [9, 6, 4, 3][b.level];
        addTube(gb, b, radial, 1, aoAt, swayWeight);
      } else if (lod === 1 && b.level <= 2 && !(sp.light && sp.fronds && b.level === 1)) {
        addTube(gb, b, [6, 5, 3][b.level], 2, aoAt, swayWeight);
      } else if (lod === 2 && (b.level === 0 || (b.level === 1 && !(sp.light && sp.fronds)))) {
        addTube(gb, b, b.level === 0 ? 5 : 3, b.level === 0 ? 4 : 6, aoAt, swayWeight);
      }
    }
    const cards = lod === 0 ? cards0 : placeCards(sp, branches, lod, tileMeters, rng, crown);
    for (const c of cards) addCard(gb, c.at, c.up, c.face, c.size, c.tile, rng() < 0.5, rng(), crown);
    const g = gb.build();
    g.userData = { species: sp.name, variant, lod, cards: cards.length, triangles: gb.idx.length / 3 };
    geos[lod] = g;
  }
  return geos;
}

// =====================================================================================================================
// 5. TREE FIELD: per-tree level of detail, regrouped into one instanced mesh per species / variant / level
// =====================================================================================================================
const LOD_NEAR = 105; // full detail within (m)
// (a light species': planted thick, so its full detail only within 60 m and its coarse level only within 280 m)
const LOD_NEAR_LIGHT = 60;
const LOD_MID_LIGHT = 280;
const LOD_MID = 420; // coarse cards & branches within; whole-crown cards beyond
const LOD_HYSTERESIS = 6;
// The camera moves this far before the levels are worked out again (was 4 m: with San Francisco's ~23k street trees
// every re-sort re-uploads the instance buffers, and at driving speed that cost a 20 ms frame several times a second);
// from the air, a fifth of the camera's height above the ground
const RELEVEL_STEP = 10;
// Draw distance per tier (0 park & plaza, 1 avenue & esplanade, 2 cross-street); at street level everything beyond
// LOW_CUTOFF is behind the buildings anyway
const MAX_DIST = [3000, 1600, 950];
const LOW_CUTOFF = 1150;
// (stage 0) A field built with { tierLod }: on the Low graphics (a phone's, ?gfx=phone) and Medium ones its full and coarse
// levels come this much nearer (a Hometown town's OSM trees, thousands downtown, at full detail cost a phone ~1.5 M
// triangles); High keeps them. Read live from window.NYC.quality.tier, so Auto's pick after the first 3 s applies too
const TIER_LOD = { low: 0.5, medium: 0.75, high: 1 };
// (r14) A field built with { shadowReach }: a level's mesh whose nearest tree is further than the sun's shadow reach (its
// cascades' far distance, cities/sf/js/lighting.js: 300 m at street level, up to 720 m from the air) plus SHADOW_MARGIN
// casts no shadow. The cascades are fitted to the view out to that far distance, so none of its trees' shadows were in
// them, but the mesh was drawn into both cascades every frame anyway (at street level every whole-crown level, 420 m
// and more: two draw calls each, and ~0.4 M triangles in Pittsburgh's downtown). The margin keeps a long golden-hour
// shadow that falls back into the cascades
const SHADOW_MARGIN = 60;
// (r14) A field built with { viewCull }: at street level (the camera under 40 m) a tree further than VIEW_CULL_NEAR m and
// more than VIEW_CULL_MARGIN degrees outside the side of the view is not drawn at all; the levels are worked out again
// once the view turns VIEW_CULL_TURN degrees (the margin is wider, so nothing shows up late at the edge). A tree that
// far behind the camera casts its shadow (even a golden-hour one, ~4x its height) behind the camera too. A town's
// trees surround the camera, so this halves what the scene pass and both cascades draw of them
const VIEW_CULL_NEAR = 80;
const VIEW_CULL_MARGIN = 35;
const VIEW_CULL_TURN = 15;
const VIEW_CULL_MIN_HALF = 45;

function hashPos(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Builds the instanced tree field for `sites` ({ x, y, z, scale, species, yaw?, sx?, sy?, sz?, tier?, exact?, mix? }) and keeps each
 * tree's level of detail up to date from the camera of every view pass (scene.onBeforeRender). Returns
 * { group, material, atlas, update(cameraPosition) }.
 */
function createTreeField(scene, sites, opts = {}) {
  const group = new THREE.Group();
  group.name = 'Trees';
  const atlas = createLeafAtlas();
  const material = createTreeMaterial(atlas.texture);

  // Geometries: [species][variant][lod] (the warm band's species only when a site plants one: null otherwise)
  const planted = new Set(sites.map((t) => Math.min(SPECIES.length - 1, Math.max(0, t.species || 0))));
  const geos = SPECIES.map((sp, s) => (s < WARM_SPECIES || planted.has(s) ? Array.from({ length: variantsOf(sp) }, (_, v) => buildTreeGeometries(s, v, atlas.tileMeters)) : null));

  // Per-tree transform & data
  const N = sites.length;
  const mats = new Float32Array(N * 16);
  const data = new Float32Array(N * 4);
  const px = new Float32Array(N);
  const py = new Float32Array(N);
  const pz = new Float32Array(N);
  const meshOf = new Int16Array(N * 3); // mesh index per level
  const tier = new Uint8Array(N);
  const nearOf = new Float32Array(N);
  const midOf = new Float32Array(N);
  const lod = new Uint8Array(N).fill(255);

  // Meshes: lod 0 & 1 per species & variant, lod 2 per species
  const meshes = [];
  const counts = [];
  const makeMesh = (geo, name, shadow = true) => {
    meshes.push({ geo, name, capacity: 0, shadow });
    return meshes.length - 1;
  };
  const meshIndex = SPECIES.map((sp, s) => {
    if (!geos[s]) return null;
    const l0 = geos[s].map((g, v) => makeMesh(g[0], `Trees_${sp.name}_v${v}_lod0`));
    const l1 = geos[s].map((g, v) => makeMesh(g[1], `Trees_${sp.name}_v${v}_lod1`, !sp.light));
    // (a one-variant species: both variants' trees in its one mesh per level; a light species casts shadows from its near
    // level only: hundreds of them past 105 m, where the cascades are coarse anyway)
    return { l0: [l0[0], l0[l0.length - 1]], l1: [l1[0], l1[l1.length - 1]], l2: makeMesh(geos[s][0][2], `Trees_${sp.name}_lod2`, !sp.light) };
  });

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const mixC = new THREE.Color();
  sites.forEach((t, i) => {
    const sp = Math.min(SPECIES.length - 1, Math.max(0, t.species || 0));
    const r1 = hashPos(t.x, 1.3, t.z);
    const r2 = hashPos(t.z, 7.1, t.x);
    const r3 = hashPos(t.x + t.z, 3.3, 0.7);
    const variant = hashPos(t.x, 5.9, t.z) < 0.5 ? 0 : 1;
    // (t.exact: no per-tree size jitter, so a run of hedge blocks keeps one height)
    const s = t.exact ? t.scale : t.scale * (0.9 + r1 * 0.2);
    dummy.position.set(t.x, t.y || 0, t.z);
    dummy.rotation.set(0, t.yaw ?? r2 * Math.PI * 2, 0);
    if (t.exact) dummy.scale.set(s * (t.sx || 1), s * (t.sy || 1), s * (t.sz || 1));
    else dummy.scale.set(s * (0.9 + r3 * 0.2) * (t.sx || 1), s * (0.88 + r1 * 0.24), s * (0.9 + r2 * 0.2) * (t.sz || 1));
    dummy.updateMatrix();
    dummy.matrix.toArray(mats, i * 16);
    tint.setHex(SPECIES[sp].tints[Math.floor(r3 * 2.999)]).multiplyScalar(0.82 + r1 * 0.36);
    // (t.mix: [hex, share]: the tint pulled towards another colour, a hedge's lighter or yellower stretches)
    if (t.mix) tint.lerp(mixC.setHex(t.mix[0]).multiplyScalar(0.82 + r1 * 0.36), t.mix[1]);
    data.set([tint.r, tint.g, tint.b, sp + r2 * 0.999], i * 4);
    px[i] = t.x;
    py[i] = (t.y || 0) + 6 * s;
    pz[i] = t.z;
    tier[i] = Math.min(2, t.tier || 0);
    nearOf[i] = SPECIES[sp].light ? LOD_NEAR_LIGHT : LOD_NEAR;
    midOf[i] = SPECIES[sp].light ? LOD_MID_LIGHT : LOD_MID;
    const mi = meshIndex[sp];
    meshOf[i * 3] = mi.l0[variant];
    meshOf[i * 3 + 1] = mi.l1[variant];
    meshOf[i * 3 + 2] = mi.l2;
    for (let l = 0; l < 3; l++) meshes[meshOf[i * 3 + l]].capacity++;
  });

  const instanced = meshes.map((m) => {
    const geo = new THREE.BufferGeometry();
    for (const name of Object.keys(m.geo.attributes)) geo.setAttribute(name, m.geo.attributes[name]);
    geo.setIndex(m.geo.index);
    geo.boundingSphere = m.geo.boundingSphere;
    const cap = Math.max(1, m.capacity);
    // Static usage on purpose: three.js re-uploads a DynamicDrawUsage attribute in every render pass of every frame
    // (both shadow cascades + the scene pass, ~7 MB/frame here). rebuild() uploads just the instances in use, and only
    // when the levels change.
    const treeData = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    geo.setAttribute('aTreeData', treeData);
    const mesh = new THREE.InstancedMesh(geo, material, cap);
    mesh.name = m.name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false; // instances surround the camera: the per-tree levels do the culling
    mesh.castShadow = m.shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    counts.push(0);
    return mesh;
  });

  // Regroup every visible tree into the mesh of its level
  function rebuild() {
    counts.fill(0);
    for (let i = 0; i < N; i++) {
      const l = lod[i];
      if (l === 255) continue;
      const mi = meshOf[i * 3 + l];
      const mesh = instanced[mi];
      const c = counts[mi]++;
      mesh.instanceMatrix.array.set(mats.subarray(i * 16, i * 16 + 16), c * 16);
      mesh.geometry.attributes.aTreeData.array.set(data.subarray(i * 4, i * 4 + 4), c * 4);
    }
    instanced.forEach((mesh, mi) => {
      const n = counts[mi];
      if (n > 0) {
        // upload only the instances in use (main.js swaps instanceMatrix for a storage attribute: look it up here)
        for (const attr of [mesh.instanceMatrix, mesh.geometry.attributes.aTreeData]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, n * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
    });
  }

  // Levels from the camera position (3D distance to mid-crown), with hysteresis at every boundary
  const last = new V3(Infinity, Infinity, Infinity);
  const cam = new V3();
  let lodScale = 1;
  // (shadowReach) the sun (found once): its shadow camera's far distance, which lighting.js sets from the camera's height
  let sun = null, reach = Infinity;
  const nearest = new Float32Array(meshes.length); // per mesh, its nearest tree's distance at the last re-level
  // (window.NYC.treeTrim = false turns both r14 trims off live, for an A/B in one page: the probes' switch)
  const trimOn = () => window.NYC.treeTrim !== false;
  const shadowReach = () => {
    if (!opts.shadowReach || !trimOn()) return Infinity;
    if (!sun) scene.traverse((o) => { if (!sun && o.isLight && o.castShadow && o.shadow && o.shadow.camera) sun = o; });
    return sun ? sun.shadow.camera.far + SHADOW_MARGIN : Infinity;
  };
  const fwd = new V3(), lastFwd = new V3(); // (viewCull) the view's horizontal direction, and at the last re-level
  let lastTrim = true;
  let cullCos = -2; // (viewCull) cos of the widest angle off the view's direction a far tree is drawn at (-2: all)
  let hideV = 0;
  function update(position, camera = null) {
    cam.copy(position);
    let turned = false;
    if (!trimOn()) cullCos = -2;
    else if (opts.viewCull && camera && camera.isPerspectiveCamera) {
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() > 1e-6) {
        fwd.normalize();
        // (the view's horizontal half-angle, at least VIEW_CULL_MIN_HALF: a phone held upright sees ~15 degrees either
        // side, and a side tree culled 50 degrees off it would drop its long golden-hour shadow into the view)
        const halfH = Math.max((VIEW_CULL_MIN_HALF * Math.PI) / 180, Math.atan(Math.tan((camera.fov * Math.PI) / 360) * (camera.aspect || 1)));
        cullCos = Math.cos(Math.min(Math.PI, halfH + (VIEW_CULL_MARGIN * Math.PI) / 180));
        turned = fwd.dot(lastFwd) < Math.cos((VIEW_CULL_TURN * Math.PI) / 180);
      } else cullCos = -2;
    }
    const T = window.NYC.Terrain;
    const above = cam.y - (T && T.loaded ? T.groundAt(cam.x, cam.z) : 0);
    const step = Math.max(RELEVEL_STEP, above * 0.2); // (from the air the levels change slowly)
    const q = window.NYC.quality;
    const scale = (opts.tierLod && q && TIER_LOD[q.tier]) || 1;
    const r = shadowReach();
    const trim = trimOn();
    if (trim !== lastTrim) turned = true;
    lastTrim = trim;
    // (Mog City, Hotel Week: a story's set dressing standing where a street tree is (a house front built on the
    // pavement, wagmi/storyrun/frontage.js) hides the trees inside its rects: NYC.treeHide [{ x0, x1, z0, z1 }], bumped
    // NYC.treeHideV when they change)
    const hv = window.NYC.treeHideV || 0;
    if (hv !== hideV) { hideV = hv; turned = true; }
    const hide = window.NYC.treeHide && window.NYC.treeHide.length ? window.NYC.treeHide : null;
    if (!turned && scale === lodScale && Math.abs(r - reach) < RELEVEL_STEP && cam.distanceToSquared(last) < step * step) return false;
    lodScale = scale;
    reach = r;
    lastFwd.copy(fwd);
    last.copy(cam);
    const low = cam.y < 40;
    // (opts.far: a phone's street trees end here at street level, PHONE_PROFILE.treeFar; from the air they keep the tiers')
    const farCut = opts.far && above < 40 ? opts.far : Infinity;
    let changed = false;
    nearest.fill(Infinity);
    for (let i = 0; i < N; i++) {
      const dx = px[i] - cam.x;
      const dy = py[i] - cam.y;
      const dz = pz[i] - cam.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const maxD = Math.min(low ? Math.min(MAX_DIST[tier[i]], LOW_CUTOFF) : MAX_DIST[tier[i]], farCut);
      // levels 0-2, 3 = hidden; next to a boundary a tree keeps the level it has
      if (hide) { let inR = false; for (const R of hide) if (px[i] > R.x0 && px[i] < R.x1 && pz[i] > R.z0 && pz[i] < R.z1) { inR = true; break; } if (inR) { if (lod[i] !== 255) { lod[i] = 255; changed = true; } continue; } }
      const curL = lod[i] === 255 ? 3 : lod[i];
      const near = nearOf[i] * lodScale, mid = midOf[i] * lodScale;
      let nextL = d < near ? 0 : d < mid ? 1 : d < maxD ? 2 : 3;
      // (viewCull) a far tree well outside the side of the view: hidden (no hysteresis needed: the margin is wider than the turn)
      if (above < 40 && cullCos > -2 && d > VIEW_CULL_NEAR && (dx * fwd.x + dz * fwd.z) < cullCos * Math.hypot(dx, dz)) {
        if (lod[i] !== 255) { lod[i] = 255; changed = true; }
        continue;
      }
      if (Math.abs(nextL - curL) === 1) {
        const edge = [near, mid, maxD][Math.min(nextL, curL)];
        if (Math.abs(d - edge) < LOD_HYSTERESIS) nextL = curL;
      }
      const next = nextL === 3 ? 255 : nextL;
      if (next !== lod[i]) {
        lod[i] = next;
        changed = true;
      }
      if (next !== 255) { const mi = meshOf[i * 3 + next]; if (d < nearest[mi]) nearest[mi] = d; }
    }
    if (changed) rebuild();
    // (shadowReach) a level's mesh casts only while one of its trees is within reach (Infinity when off: as before)
    for (let mi = 0; mi < instanced.length; mi++) instanced[mi].castShadow = meshes[mi].shadow && nearest[mi] < reach;
    return changed;
  }

  // Follow the view camera of every scene render (shadow cascades are orthographic and keep the view's levels)
  const viewPos = new V3();
  const prevBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, scn, camera, target) {
    prevBeforeRender.call(this, renderer, scn, camera, target);
    if (camera.isOrthographicCamera === true || camera.isArrayCamera === true) return;
    viewPos.setFromMatrixPosition(camera.matrixWorld);
    // (Mog City, ?origin=float: the camera draws shifted by the render origin, wagmi/world/origin.js; the trees are absolute)
    const o = window.NYC.renderOrigin;
    if (o) { viewPos.x += o.x; viewPos.z += o.z; }
    // (viewCull: only the city's own view turns the culling; another camera drawing this scene keeps the view's)
    const app = window.__NYC_APP, main = app && app.cameraSystem && app.cameraSystem.camera;
    update(viewPos, !main || camera === main ? camera : null);
  };

  // Levels for the start-up view (Midtown, 5th Ave), so the precompile pass sees the tree meshes; a mesh the view has
  // no tree for draws one zero-scale instance until its first rebuild, so its pipeline is compiled up front too (not
  // on the frame its first tree comes into range)
  update(new V3(0, 10, 140));
  // (and every level casts for it, so its shadow pipelines compile up front too: the first view's re-level sets the reach)
  instanced.forEach((mesh, mi) => { mesh.castShadow = meshes[mi].shadow; });
  for (const mesh of instanced) {
    if (mesh.count > 0) continue;
    mesh.instanceMatrix.array.fill(0, 0, 16);
    mesh.count = 1;
    mesh.visible = true;
  }

  const stats = {
    trees: N,
    triangles: geos.map((v) => v && v.map((l) => l.map((g) => g && g.userData.triangles))),
    cards: geos.map((v) => v && v.map((l) => l.map((g) => g && g.userData.cards)))
  };
  return { group, material, atlas, update, meshes: instanced, stats };
}

Object.assign(window.NYC, { createTreeField, createLeafAtlas, buildTreeGeometries, TREE_SPECIES: SPECIES, TREE_SPRUCE: SPRUCE });
})();
