// Mog City story runner: Hotel Week's table things, modelled (s2 round 2, places). The noodle counter's bowl had been a
// closed white cylinder (its broth under the lid), the iced coffee a brown dowel, the steam one hair-thin plane seen edge
// on, the shop's tables bare. Built here, each in its own frame (y up, standing on y 0), with K (setkit.js kit) so the
// set's bake folds them into its few draws:
//   phoBowl(K, x, y, z, { r, ry, seed, eaten })   a pho bowl: lathed ceramic with its blue band, the broth's glossy
//        surface inside it, rice noodles in a loose mound, rare beef slices, scallion rings, cilantro, onion slivers;
//        `eaten` (0..1) takes the mound down and leaves broth
//   spoonAndSticks(K, x, y, z, ry)                 a white soup spoon and a pair of wooden chopsticks laid beside a bowl
//   herbPlate(K, x, y, z, { ry, seed })            the side plate: bean sprouts, Thai basil, a lime wedge, jalapeno
//   icedCoffee(K, x, y, z, { ry, seed })            ca phe sua da in a tall glass: the condensed milk at the bottom, the
//        coffee over it, ice to the top, a straw
//   caddy(K, x, y, z, { ry })                        a table's condiment caddy: the red chili sauce with its green cap,
//        the dark hoisin, chili oil in a jar with its spoon, the fish sauce, chopsticks and spoons standing in a cup,
//        a napkin box
//   teaSet(K, x, y, z, { ry })                       a small teapot and a cup, a folded newspaper beside them
//   steam(K, sources, { k })                         wisps rising off bowls and pots: one instanced draw of soft quads
//        turned to the lens each frame by tick(dt, t, cam); returns { tick }
//   menuLightbox(K)                                  a canvas: the photo menu strip of a Tenderloin pho house (invented
//        dishes' pictures drawn here, prices, Vietnamese names), to be lit (glowMat)
//   binBag(K, x, z, { s, seed, tilt })               a tied black refuse sack: a slumped, creased body and its knotted
//        neck (a lathe pushed about by a seeded noise), for the station lot
// Nothing here is a real brand: the sauces' labels are colour, not words.
import * as THREE from 'three/webgpu';

const PI = Math.PI;
const rngOf = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const V2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
// (one material per look on this kit, so the bake folds a dish's pieces into a few draws)
const MAT = new WeakMap();
function mats(K) {
  if (MAT.has(K)) return MAT.get(K);
  const s = (o) => K.std(o);
  const m = {
    ceramic: s({ color: '#F2EEE5', roughness: 0.18 }), band: s({ color: '#284C8C', roughness: 0.25 }), broth: s({ color: '#A2621C', roughness: 0.16 }),
    noodle: s({ color: '#EFE8D6', roughness: 0.35 }), beef: s({ color: '#9A5448', roughness: 0.55 }), beefDone: s({ color: '#6E4A3A', roughness: 0.6 }),
    scallion: s({ color: '#5C9A34', roughness: 0.5 }), cilantro: s({ color: '#2F6A26', roughness: 0.6 }), onion: s({ color: '#F4F0E6', roughness: 0.3 }),
    sprout: s({ color: '#F2F0DA', roughness: 0.45 }), basil: s({ color: '#2C5A22', roughness: 0.55 }), lime: s({ color: '#6FA83A', roughness: 0.35 }), limeIn: s({ color: '#D8E8A0', roughness: 0.4 }),
    chili: s({ color: '#3E8A2A', roughness: 0.3 }), wood: s({ color: '#C49A64', roughness: 0.55 }), plate: s({ color: '#F4F1EA', roughness: 0.22 }),
    coffee: s({ color: '#2A160C', roughness: 0.08 }), milk: s({ color: '#E4D2AC', roughness: 0.2 }), mix: s({ color: '#6A4026', roughness: 0.12 }),
    straw: s({ color: '#C8302A', roughness: 0.4 }), red: s({ color: '#C2241C', roughness: 0.3 }), green: s({ color: '#2E7A3A', roughness: 0.35 }),
    hoisin: s({ color: '#2A1610', roughness: 0.25 }), oil: s({ color: '#8E1E0E', roughness: 0.1 }), fish: s({ color: '#B8782A', roughness: 0.1 }),
    caddy: s({ color: '#3A3A3C', roughness: 0.45, metalness: 0.6 }), napkin: s({ color: '#F6F4EE', roughness: 0.9 }), white: s({ color: '#F4F2EC', roughness: 0.3 }),
    tea: s({ color: '#7A8A6A', roughness: 0.25 }), paper: s({ color: '#D8D4C8', roughness: 0.9 }), paperInk: s({ color: '#6A6862', roughness: 0.9 }),
  };
  // (glass and ice: see-through, so they stay out of the bake)
  m.glass = new THREE.MeshStandardMaterial({ color: '#E6F0F2', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
  m.ice = new THREE.MeshStandardMaterial({ color: '#EEF6F8', roughness: 0.06, transparent: true, opacity: 0.55, depthWrite: false });
  MAT.set(K, m); return m;
}
const mesh = (K, geo, mat, parent, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shadow = false } = {}) => {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
};

/* ------------------------------------------------------------------------------------------------ pho -- */
export function phoBowl(K, x, y, z, { r = 0.105, ry = 0, seed = 1, eaten = 0 } = {}) {
  const M = mats(K), G = K.grp(x, y, z, ry), rnd = rngOf(seed);
  // (the bowl: a foot ring, the wall flaring to the lip, back down inside to the well: one lathe, 5 mm thick)
  const h = 0.085, prof = [[0.0001, 0.004], [r * 0.4, 0.0], [r * 0.44, 0.0], [r * 0.45, 0.01], [r * 0.43, 0.014], [r * 0.6, 0.026], [r * 0.82, 0.05], [r * 0.95, 0.074], [r, h], [r - 0.004, h + 0.002], [r - 0.008, h - 0.004], [r * 0.9, 0.07], [r * 0.76, 0.048], [r * 0.55, 0.026], [0.0001, 0.019]];
  mesh(K, new THREE.LatheGeometry(V2(prof), 40), M.ceramic, G, { shadow: true });
  // (its blue band under the lip, a hair proud of the glaze)
  mesh(K, new THREE.LatheGeometry(V2([[r * 0.92 + 0.0012, 0.066], [r * 0.955 + 0.0012, 0.0715]]), 40), M.band, G);
  // (the broth, its level down as it is eaten)
  const lv = 0.07 - eaten * 0.022, br = r * (0.86 - eaten * 0.1);
  mesh(K, new THREE.CircleGeometry(br, 36), M.broth, G, { y: lv, rx: -PI / 2 });
  // (rice noodles: soft loops in a loose mound, each a thin tube along a wandering curve)
  const nN = Math.round(22 * (1 - eaten * 0.8));
  for (let i = 0; i < nN; i++) {
    const a0 = rnd() * 2 * PI, rr = br * (0.2 + rnd() * 0.6), pts = [];
    for (let k = 0; k < 6; k++) { const a = a0 + (k - 2.5) * (0.35 + rnd() * 0.3), q = rr * (0.7 + rnd() * 0.5); pts.push(new THREE.Vector3(Math.cos(a) * Math.min(q, br * 0.9), lv + 0.002 + rnd() * 0.012 * (1 - eaten) + (k === 0 || k === 5 ? -0.004 : 0), Math.sin(a) * Math.min(q, br * 0.9))); }
    mesh(K, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0021, 4, false), M.noodle, G);
  }
  // (rare beef laid over the noodles, going grey at the edges in the broth; scallion rings, cilantro, onion slivers)
  const disc = new THREE.CylinderGeometry(1, 1, 1, 14);
  for (let i = 0; i < Math.round(5 * (1 - eaten)); i++) { const a = rnd() * 2 * PI, q = br * (0.15 + rnd() * 0.5); mesh(K, disc, i % 2 ? M.beef : M.beefDone, G, { x: Math.cos(a) * q, y: lv + 0.012 + rnd() * 0.004, z: Math.sin(a) * q, rx: (rnd() - 0.5) * 0.35, rz: (rnd() - 0.5) * 0.35, ry: rnd() * PI, sx: 0.028 + rnd() * 0.01, sy: 0.0025, sz: 0.017 + rnd() * 0.006 }); }
  const ring = new THREE.TorusGeometry(1, 0.32, 5, 10), leaf = new THREE.CircleGeometry(1, 7);
  for (let i = 0; i < 16; i++) { const a = rnd() * 2 * PI, q = br * rnd() * 0.85; mesh(K, ring, M.scallion, G, { x: Math.cos(a) * q, y: lv + 0.015 + rnd() * 0.006, z: Math.sin(a) * q, rx: PI / 2 + (rnd() - 0.5) * 0.6, rz: rnd() * PI, sx: 0.004, sy: 0.004, sz: 0.004 }); }
  for (let i = 0; i < 9; i++) { const a = rnd() * 2 * PI, q = br * rnd() * 0.8; mesh(K, leaf, M.cilantro, G, { x: Math.cos(a) * q, y: lv + 0.017 + rnd() * 0.005, z: Math.sin(a) * q, rx: -PI / 2 + (rnd() - 0.5) * 0.5, rz: rnd() * PI, sx: 0.008, sy: 0.006, sz: 1 }); }
  for (let i = 0; i < 6; i++) { const a = rnd() * 2 * PI, q = br * rnd() * 0.7; mesh(K, new THREE.TorusGeometry(0.012, 0.0016, 3, 10, PI * 0.8), M.onion, G, { x: Math.cos(a) * q, y: lv + 0.014, z: Math.sin(a) * q, rx: PI / 2, rz: rnd() * PI }); }
  return G;
}
export function spoonAndSticks(K, x, y, z, ry = 0) {
  const M = mats(K), G = K.grp(x, y, z, ry);
  // (the soup spoon: a deep flat-bottomed bowl and its handle sweeping up, white glaze)
  const bowl = new THREE.SphereGeometry(1, 16, 8, 0, 2 * PI, PI / 2, PI / 2);
  mesh(K, bowl, M.white, G, { y: 0.016, sx: 0.022, sy: 0.016, sz: 0.032, rx: PI, shadow: true });
  const hd = new THREE.BoxGeometry(1, 1, 1); mesh(K, hd, M.white, G, { y: 0.026, z: 0.07, rx: -0.32, sx: 0.014, sy: 0.005, sz: 0.085 });
  // (the chopsticks, square and tapered, laid side by side)
  const st = new THREE.CylinderGeometry(0.0022, 0.0034, 0.235, 4);
  for (const s of [-1, 1]) mesh(K, st, M.wood, G, { x: 0.06 + s * 0.006, y: 0.004, z: 0.03, rx: PI / 2, ry: s * 0.02, shadow: true });
  return G;
}
export function herbPlate(K, x, y, z, { ry = 0, seed = 7 } = {}) {
  const M = mats(K), G = K.grp(x, y, z, ry), rnd = rngOf(seed);
  mesh(K, new THREE.LatheGeometry(V2([[0.0001, 0.0], [0.07, 0.0], [0.085, 0.01], [0.09, 0.016], [0.086, 0.017], [0.072, 0.008], [0.0001, 0.006]]), 32), M.plate, G, { shadow: true });
  const sp = new THREE.CylinderGeometry(0.0018, 0.0016, 0.05, 4);
  for (let i = 0; i < 26; i++) mesh(K, sp, M.sprout, G, { x: -0.03 + (rnd() - 0.5) * 0.05, y: 0.012 + rnd() * 0.012, z: (rnd() - 0.5) * 0.06, rx: PI / 2 + (rnd() - 0.5) * 0.5, rz: (rnd() - 0.5) * 0.8, ry: rnd() * PI });
  const lf = new THREE.SphereGeometry(1, 8, 5);
  for (let i = 0; i < 9; i++) { const a = rnd() * 2 * PI; mesh(K, lf, M.basil, G, { x: 0.03 + Math.cos(a) * 0.022, y: 0.016 + rnd() * 0.015, z: 0.01 + Math.sin(a) * 0.022, ry: a, rx: (rnd() - 0.5) * 0.8, sx: 0.016, sy: 0.003, sz: 0.009 }); }
  // (a lime wedge: an eighth of a sphere, its cut faces pale)
  const wedge = new THREE.SphereGeometry(0.026, 10, 8, 0, PI / 3, 0, PI / 2); mesh(K, wedge, M.lime, G, { x: 0.04, y: 0.012, z: -0.04, rx: PI / 2, ry: 0.4 });
  mesh(K, new THREE.CircleGeometry(0.025, 8, 0, PI / 2), M.limeIn, G, { x: 0.04, y: 0.013, z: -0.04, rx: -PI / 2, rz: 0.4 });
  for (let i = 0; i < 4; i++) mesh(K, new THREE.TorusGeometry(0.008, 0.0028, 4, 10), M.chili, G, { x: -0.045 + i * 0.012, y: 0.012, z: -0.04 + (i % 2) * 0.01, rx: PI / 2 });
  return G;
}
export function icedCoffee(K, x, y, z, { ry = 0, seed = 11 } = {}) {
  const M = mats(K), G = K.grp(x, y, z, ry), rnd = rngOf(seed), R = 0.034, H = 0.13;
  // (the tall glass: an open wall a little narrower at the foot, its thick base)
  mesh(K, new THREE.CylinderGeometry(R, R * 0.86, H, 24, 1, true), M.glass, G, { y: H / 2 }).renderOrder = 2;
  mesh(K, new THREE.CylinderGeometry(R * 0.86, R * 0.86, 0.012, 24), M.glass, G, { y: 0.006 }).renderOrder = 2;
  // (inside: the condensed milk settled at the bottom, the coffee over it, a stir of the two where they meet)
  const rin = (yy) => R * 0.86 + (R - R * 0.86) * (yy / H) - 0.002;
  mesh(K, new THREE.CylinderGeometry(rin(0.03), rin(0.012), 0.018, 20), M.milk, G, { y: 0.021 });
  mesh(K, new THREE.CylinderGeometry(rin(0.04), rin(0.03), 0.01, 20), M.mix, G, { y: 0.035 });
  mesh(K, new THREE.CylinderGeometry(rin(0.105), rin(0.04), 0.065, 20), M.coffee, G, { y: 0.0725 });
  // (ice to the rim, some proud of the coffee)
  const cube = new THREE.BoxGeometry(0.02, 0.018, 0.02);
  for (let i = 0; i < 6; i++) { const a = rnd() * 2 * PI, q = R * 0.45 * rnd(); mesh(K, cube, M.ice, G, { x: Math.cos(a) * q, y: 0.1 + i * 0.006 + rnd() * 0.006, z: Math.sin(a) * q, rx: rnd(), ry: rnd() * 2, rz: rnd() }).renderOrder = 1; }
  // (a straw leaning against the rim)
  mesh(K, new THREE.CylinderGeometry(0.003, 0.003, 0.2, 6), M.straw, G, { x: 0.012, y: 0.11, z: -0.006, rz: -0.22, rx: 0.08 });
  return G;
}
export function caddy(K, x, y, z, { ry = 0 } = {}) {
  const M = mats(K), G = K.grp(x, y, z, ry);
  // (the wire tray and its handle)
  K.box(0.24, 0.012, 0.11, M.caddy, 0, 0, 0, { parent: G, shadow: false });
  for (const s of [-1, 1]) K.box(0.24, 0.035, 0.004, M.caddy, 0, 0.012, s * 0.053, { parent: G, shadow: false });
  K.box(0.006, 0.17, 0.006, M.caddy, 0, 0.012, 0, { parent: G, shadow: false }); K.box(0.07, 0.006, 0.01, M.caddy, 0, 0.18, 0, { parent: G, shadow: false });
  // (the chili sauce in its squeeze bottle, the green cap; the dark hoisin; the fish sauce; the chili oil jar)
  K.cyl(0.024, 0.026, 0.13, M.red, -0.085, 0.012, -0.025, { parent: G, seg: 14 }); K.cyl(0.012, 0.016, 0.03, M.green, -0.085, 0.142, -0.025, { parent: G, seg: 10, shadow: false }); K.cyl(0.003, 0.006, 0.02, M.green, -0.085, 0.172, -0.025, { parent: G, seg: 6, shadow: false });
  K.cyl(0.024, 0.026, 0.13, M.hoisin, -0.03, 0.012, -0.025, { parent: G, seg: 14 }); K.cyl(0.012, 0.016, 0.03, M.red, -0.03, 0.142, -0.025, { parent: G, seg: 10, shadow: false });
  K.cyl(0.018, 0.02, 0.11, M.fish, 0.035, 0.012, -0.025, { parent: G, seg: 12 }); K.cyl(0.01, 0.01, 0.02, M.white, 0.035, 0.122, -0.025, { parent: G, seg: 8, shadow: false });
  K.cyl(0.027, 0.027, 0.06, M.oil, 0.09, 0.012, -0.02, { parent: G, seg: 14 }); K.cyl(0.029, 0.029, 0.012, M.white, 0.09, 0.072, -0.02, { parent: G, seg: 14, shadow: false });
  K.box(0.008, 0.07, 0.004, M.white, 0.1, 0.07, -0.02, { parent: G, shadow: false });
  // (chopsticks and spoons standing in a cup at the front, the napkin box beside)
  K.cyl(0.026, 0.024, 0.08, M.caddy, -0.06, 0.012, 0.032, { parent: G, seg: 12 });
  for (let i = 0; i < 10; i++) { const a = i * 2.4; K.cyl(0.0024, 0.0024, 0.24, M.wood, -0.06 + Math.cos(a) * 0.012, 0.03, 0.032 + Math.sin(a) * 0.012, { parent: G, seg: 4, shadow: false }); }
  K.box(0.1, 0.05, 0.05, M.napkin, 0.05, 0.012, 0.03, { parent: G });
  return G;
}
export function teaSet(K, x, y, z, { ry = 0 } = {}) {
  const M = mats(K), G = K.grp(x, y, z, ry);
  mesh(K, new THREE.LatheGeometry(V2([[0.0001, 0], [0.045, 0], [0.065, 0.04], [0.058, 0.08], [0.03, 0.095], [0.0001, 0.097]]), 24), M.tea, G, { x: 0.12, shadow: true });
  K.box(0.07, 0.012, 0.012, M.tea, 0.18, 0.05, 0, { parent: G, shadow: false });
  K.cyl(0.03, 0.025, 0.05, M.white, 0.0, 0, 0.0, { parent: G, seg: 16 }); mesh(K, new THREE.CircleGeometry(0.027, 16), M.fish, G, { y: 0.042, rx: -PI / 2 });
  // (the paper, folded in half and in half again)
  K.box(0.29, 0.012, 0.21, M.paper, -0.15, 0, 0.12, { parent: G, ry: 0.3 });
  for (let i = 0; i < 5; i++) K.box(0.11, 0.0015, 0.012, M.paperInk, -0.18 + (i % 2) * 0.12, 0.012, 0.06 + i * 0.03, { parent: G, ry: 0.3, shadow: false });
  return G;
}

/* ------------------------------------------------------------------------------------------------ steam -- */
// a wisp: soft blobs stacked up a curving line, faint at the foot and the top
let WISP = null;
function wispTex() {
  if (WISP) return WISP;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  const r = rngOf(401);
  for (let i = 0; i < 70; i++) {
    const t = i / 70, cx = 64 + Math.sin(t * 7 + 0.6) * 22 * t, cy = 246 - t * 230, rad = 10 + t * 26 + r() * 6;
    const a = Math.sin(t * PI) * 0.09;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  WISP = new THREE.CanvasTexture(c); WISP.colorSpace = THREE.SRGBColorSpace; WISP.userData.keep = true; return WISP;
}
// sources: [{ at: [x, y, z], w, h, n }]: n wisps over each, each rising and fading on its own clock
export function steam(K, sources, { k = 0.55 } = {}) {
  const list = []; const r = rngOf(409);
  for (const s of sources) for (let i = 0; i < (s.n || 3); i++) list.push({ at: s.at, w: s.w || 0.16, h: s.h || 0.36, ph: r(), sp: 0.22 + r() * 0.12, dx: (r() - 0.5) * (s.spread ?? 0.06), dz: (r() - 0.5) * (s.spread ?? 0.06) });
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({ map: wispTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const I = new THREE.InstancedMesh(geo, mat, list.length); I.frustumCulled = false; I.renderOrder = 3; I.userData.keep = true; I.castShadow = false; I.receiveShadow = false;
  K.group.add(I);
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
  const tick = (dt, t, cam) => {
    if (cam) { e.setFromQuaternion(cam.quaternion, 'YXZ'); q.setFromEuler(e.set(0, e.y, 0, 'YXZ')); }
    list.forEach((w, i) => {
      const u = (t * w.sp + w.ph) % 1, fade = Math.sin(u * PI);
      p.set(w.at[0] + w.dx + Math.sin(t * 0.7 + w.ph * 6) * 0.015, w.at[1] + u * w.h * 0.35, w.at[2] + w.dz);
      I.setMatrixAt(i, mx.compose(p, q, sc.set(w.w * (0.8 + u * 0.6), w.h * (0.7 + u * 0.5), 1)));
      I.setColorAt(i, col.setScalar(fade * k));
    });
    I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true;
  };
  tick(0, 0, null);
  return { tick, mesh: I };
}

/* ------------------------------------------------------------------------------------------------ the menu -- */
// the photo menu strip: numbered dishes, each a picture drawn here (a bowl from above, a sandwich, a glass), its
// Vietnamese name and its English, the price; white on a dark band at the top with the house's name
export function menuLightbox({ w = 2048, h = 360, title = 'PHỞ · BÚN · BÁNH MÌ · CÀ PHÊ' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#F7F3EA'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#7A1A14'; x.fillRect(0, 0, w, 58); x.fillStyle = '#F2C14E'; x.font = '700 40px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(title, w / 2, 31);
  const dishes = [['1', 'PHỞ TÁI', 'Rare beef noodle soup', '12', 'pho'], ['2', 'PHỞ ĐẶC BIỆT', 'House special pho', '14', 'pho2'], ['3', 'PHỞ GÀ', 'Chicken noodle soup', '11', 'ga'],
    ['4', 'BÚN BÒ HUẾ', 'Spicy beef noodle soup', '13', 'hue'], ['5', 'BÁNH MÌ', 'Grilled pork sandwich', '8', 'banhmi'], ['6', 'CÀ PHÊ SỮA ĐÁ', 'Iced coffee, condensed milk', '5', 'cafe']];
  const cw = w / dishes.length, r = rngOf(431);
  dishes.forEach(([n, vn, en, pr, kind], i) => {
    const ox = i * cw, cx = ox + cw / 2, py = 66, ph = 190;
    // (the picture: a warm photo's ground, the dish from above)
    const g = x.createLinearGradient(ox, py, ox, py + ph); g.addColorStop(0, '#5A3A22'); g.addColorStop(1, '#2A1A10'); x.fillStyle = g; x.fillRect(ox + 10, py, cw - 20, ph);
    const bx = cx, by = py + ph / 2 + 4;
    if (kind === 'banhmi') {
      x.fillStyle = '#D9A15A'; x.beginPath(); x.ellipse(bx, by, 120, 42, -0.15, 0, 2 * PI); x.fill(); x.fillStyle = '#E8C48A'; x.beginPath(); x.ellipse(bx - 6, by - 8, 104, 24, -0.15, 0, 2 * PI); x.fill();
      for (let k = 0; k < 9; k++) { x.fillStyle = ['#4A8A2E', '#E87A3A', '#F2EDE0', '#B04A3A'][k % 4]; x.fillRect(bx - 90 + k * 20, by - 4 + (k % 2) * 6, 16, 8); }
    } else if (kind === 'cafe') {
      x.fillStyle = 'rgba(230,240,244,0.5)'; x.fillRect(bx - 40, by - 70, 80, 140); x.fillStyle = '#2A160C'; x.fillRect(bx - 36, by - 40, 72, 90); x.fillStyle = '#E4D2AC'; x.fillRect(bx - 36, by + 50, 72, 16);
      x.fillStyle = 'rgba(240,248,250,0.7)'; for (let k = 0; k < 5; k++) x.fillRect(bx - 30 + (k % 3) * 20, by - 60 + Math.floor(k / 3) * 18, 16, 14); x.fillStyle = '#C8302A'; x.fillRect(bx + 14, by - 96, 6, 90);
    } else {
      x.fillStyle = '#F2EEE5'; x.beginPath(); x.arc(bx, by, 84, 0, 2 * PI); x.fill(); x.strokeStyle = '#284C8C'; x.lineWidth = 5; x.beginPath(); x.arc(bx, by, 78, 0, 2 * PI); x.stroke();
      x.fillStyle = kind === 'hue' ? '#B8401A' : kind === 'ga' ? '#C89A4A' : '#8E5220'; x.beginPath(); x.arc(bx, by, 70, 0, 2 * PI); x.fill();
      x.strokeStyle = '#F2ECDC'; x.lineWidth = 3; for (let k = 0; k < 26; k++) { const a = r() * 2 * PI, q = r() * 50; x.beginPath(); x.arc(bx + Math.cos(a) * q, by + Math.sin(a) * q, 10 + r() * 18, a, a + 1.6); x.stroke(); }
      for (let k = 0; k < (kind === 'ga' ? 4 : 6); k++) { const a = r() * 2 * PI, q = 20 + r() * 34; x.fillStyle = kind === 'ga' ? '#EED8B0' : k % 2 ? '#9A5448' : '#6E4A3A'; x.beginPath(); x.ellipse(bx + Math.cos(a) * q, by + Math.sin(a) * q, 16, 9, a, 0, 2 * PI); x.fill(); }
      for (let k = 0; k < 22; k++) { const a = r() * 2 * PI, q = r() * 60; x.fillStyle = k % 3 ? '#5C9A34' : '#2F6A26'; x.beginPath(); x.arc(bx + Math.cos(a) * q, by + Math.sin(a) * q, 3 + r() * 3, 0, 2 * PI); x.fill(); }
    }
    // (the number in a red disc, the names, the price)
    x.fillStyle = '#C2241C'; x.beginPath(); x.arc(ox + 40, py + 30, 22, 0, 2 * PI); x.fill(); x.fillStyle = '#FFFFFF'; x.font = '700 28px Arial'; x.fillText(n, ox + 40, py + 31);
    x.fillStyle = '#1A1410'; x.font = '700 34px Arial'; x.fillText(vn, cx, py + ph + 30); x.font = '500 22px Arial'; x.fillStyle = '#4A4038'; x.fillText(en, cx, py + ph + 62);
    x.fillStyle = '#7A1A14'; x.font = '800 30px Arial'; x.textAlign = 'right'; x.fillText(pr, ox + cw - 20, py + 30); x.textAlign = 'center';
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(ox + cw - 2, 58, 2, h - 58);
  });
  return c;
}

/* ------------------------------------------------------------------------------------------------ refuse -- */
// a tied refuse sack: a lathe from the floor up to its knotted neck and the twisted ears of its tie, slumped by a
// seeded lumpiness and creased; s its height (m)
export function binBagGeometry(seed = 1, s = 0.62) {
  const r = rngOf(seed), prof = [];
  const P = [[0.0001, 0], [0.2, 0.0], [0.27, 0.06], [0.3, 0.2], [0.28, 0.38], [0.22, 0.55], [0.12, 0.68], [0.05, 0.75], [0.035, 0.8], [0.05, 0.86], [0.0001, 0.88]];
  for (const [x, y] of P) prof.push(new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 22);
  const pos = g.attributes.position, v = new THREE.Vector3(), lump = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); const a = Math.atan2(v.z, v.x), yy = v.y;
    // (lumps of what is inside, the bag's creases running up it, slumped over toward one side)
    const k = 1 + 0.12 * Math.sin(a * 3 + lump[0]) * Math.sin(yy * 7 + lump[1]) + 0.05 * Math.sin(a * 11 + yy * 9 + lump[2]) + 0.025 * Math.sin(a * 23);
    const slump = yy < 0.7 ? 1 - 0.18 * (yy / 0.7) : 0.82;
    v.x *= k; v.z *= k; v.y *= slump; if (yy < 0.7) v.x += 0.05 * (yy / 0.7) * Math.sin(lump[0]);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.scale(s / 0.88, s / 0.88, s / 0.88); g.computeVertexNormals();
  // (the tie's two ears over the knot)
  const ears = [];
  for (const sd of [-1, 1]) { const e = new THREE.SphereGeometry(1, 8, 6); e.scale(0.05 * s / 0.62, 0.016 * s / 0.62, 0.025 * s / 0.62); e.rotateZ(sd * 0.7); e.translate(sd * 0.04 * s / 0.62, (0.86 * 0.82) * s / 0.88 + 0.012, 0); ears.push(e); }
  return [g, ...ears];
}
