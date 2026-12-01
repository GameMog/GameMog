// Mog City: Hotel Week's Waymo (Jake's first ride, Mission 01, and the robotaxi rides after it), built at run time from
// the city's own lofted car body (cities/sf/js/actor-models.js) and a detail pass ported by hand from Slop San Francisco.
//
// Ported from: Slop San Francisco, js/waymo-detail.js and docs/vehicles/waymo.md
//   https://github.com/unable12/slop-sanfrancisco
//   MIT License. Copyright (c) 2026 Mr.doob. Copyright (c) 2026 Kamil (@unable0_), San Francisco contributions.
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
//   documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
//   rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
//   persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice
//   and this permission notice shall be included in all copies or substantial portions of the Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
//   WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
//   COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
//   OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
//   (Also in wagmi/storyrun/vehicles/THIRD-PARTY.md.)
//
// What was carried over: the hero spec (the taller crossover glasshouse and hatch, the lower hood shoulder), the roof
// assembly (one fairing seated on the curved roof, its optical band and side apertures, the low lidar collar, the blue
// sensor band, the roof display), the fender and rear-quarter sensor pods, the headlamp housings and projectors, the
// front sensor, spoiler, diffuser, handles, reflectors, wipers, the door wordmark on a patch following the body, and the
// split-spoke wheel.
// What changed for Hotel Week:
//   - a generic crossover: the diamond grille became plain horizontal slats and the J-shaped running lights straight LED
//     bars (no maker's design cue); no maker's badge anywhere
//   - the name: "WAYMO" as plain text in a common sans (the owner has written permission for the name; no logo artwork),
//     on the rear doors and on the roof display
//   - the lidar's turning drum is its own node (lidar_spin), the four wheels are wheel_FL / FR / BL / BR, and the seat
//     marks seat_driver / seat_passenger / seat_rear, as hotel-cars.js expects of every Hotel Week car
//   - the steering wheel is on the driver's side (+x, the car's left), and the empty cabin is a full one for the back
//     seat ride: contoured front buckets with screens on their backs, a rear bench, dash and wheel, console, door cards,
//     pillars and headliner (seen through the windows and from the back seat)
//   - a lighter build for phones (fewer segments; the same shapes)
// Frame: metres, y up, the nose +z, the car's left +x, the axles' middle on the origin, the tyres on y = 0.

export const WAYMO_SEATS = { driver: [0.38, 0.66, 0.02], passenger: [-0.38, 0.66, 0.02], rear: [-0.38, 0.64, -1.0] };

export function waymoReady(N = globalThis.window?.NYC) {
  return !!(N && N.BODY_SPECS?.robotaxi && N.carLayout && N.buildCarGeometry && N.createLoftedCarMaterial && N.carBodyHalfWidthAt && N.buildCarSidePatch && N.Addons?.mergeGeometries);
}

export function createWaymoSpec(N) {
  const s = N.BODY_SPECS.robotaxi;
  // (traffic may already have memoized the sedan profile; never inherit those closures)
  const { _body, _layout, ...base } = s;
  return { ...base, name: 'waymo-hero', hero: true, sensors: false, cladding: 0.28, stationStep: 0.085,
    upperSamples: [0.12, 0.24, 0.38, 0.52, 0.66, 0.80, 0.92, 1], upperRound: 2.25, lowerRound: 2.4, archGap: 0.045,
    shoulder: [[2.25, 0.72], [1.38, 0.77], [0, 0.76], [-1.38, 0.83], [-2.25, 0.84]],
    edge: [[2.25, 0.90], [1.5, 0.96], [1.0, 1.0], [0.55, 1.02], [-1, 1.055], [-1.8, 1.105], [-2.25, 1.08]],
    crown: [[2.25, 0.018], [1.7, 0.05], [1, 0.035], [0.80, 0.006], [-1.65, 0.006], [-2.25, 0.016]],
    nose: { ...s.nose, edge: [0.32, 0.81, 2.2], shoulder: [0.28, 0.68, 2], halfWidth: [0.32, 0.69, 2.2], sill: [0.20, 0.29, 2] },
    tail: { ...s.tail, edge: [0.16, 1.01, 2.2], shoulder: [0.24, 0.80, 2], halfWidth: [0.24, 0.72, 2.2], sill: [0.15, 0.30, 2] },
    cabin: { ...s.cabin, cowl: 1.0, roofFront: 0.27, roofRear: -1.32, deck: -2.09,
      roofY: [[0.27, 1.56], [-0.45, 1.60], [-1.32, 1.53]], rail: [0.69, 0.66], inset: 0.016,
      pillars: [-0.30, -1.26], roofCrown: 0.03, roofEdge: 0.04, roofRound: 3 },
    doors: [0.98, -0.30, -1.46], handles: [-0.10, -1.19],
    headlight: [0.64, 0.84, 0.19, 0.043], taillight: [0.64, 0.99, 0.20, 0.033],
    grille: [0.65, 0.46, 0.135], intake: [0.37, 0.58, 0.055], plates: [0.43, 0.63],
    bumperLine: [0.91, 0.81], lamps: [0.84, 0.99], lampX: [0.64, 0.64] };
}

// (every roof part sits on this one roof surface; the fairing's lower ring overlaps the curved roof by 8 mm, no gap)
function roofAssembly(N, spec) {
  const layout = N.carLayout(spec), z = -0.38;
  const roofAt = (x, zz) => layout.cabinTop(layout.cabin(zz), x);
  const deckY = roofAt(0, z) + 0.135;
  const outline = [];
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32, c = Math.cos(a), q = Math.sin(a);
    const x = 0.59 * Math.sign(c) * Math.abs(c) ** 0.5, zz = z + 0.70 * Math.sign(q) * Math.abs(q) ** 0.5;
    outline.push({ x, z: zz, y: roofAt(x, zz) - 0.008 });
  }
  return { outline, deckY, z, roofAt };
}

function textTexture(T, lines, { fg = '#495157', bg = null, w = 512, h = 128, font = '600 66px "Helvetica Neue", Arial, sans-serif', spacing = 0 } = {}) {
  const canvas = globalThis.document?.createElement('canvas'); if (!canvas) return null;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = `${spacing}px`; } catch {}
  for (const [text, y, f, c] of [].concat(lines).map((l) => (typeof l === 'string' ? [l, h / 2 + 3, font, fg] : l))) { ctx.font = f; ctx.fillStyle = c || fg; ctx.fillText(text, w / 2, y); }
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

// build the whole car: { group, details, cabin, wheels: {FL,FR,BL,BR}, lidar, seats }
export function buildWaymo(T, N, { lod = 0, phone = false } = {}) {
  const Std = T.MeshStandardNodeMaterial || T.MeshStandardMaterial, Phys = T.MeshPhysicalNodeMaterial || T.MeshPhysicalMaterial;
  const merge = N.Addons.mergeGeometries;
  const seg = (n) => (phone ? Math.max(Math.min(n, 6), Math.round(n / 2)) : n);
  const group = new T.Group(); group.name = 'waymo';
  const spec = lod ? { ...N.BODY_SPECS.robotaxi } : createWaymoSpec(N);
  // the body: the city's lofted shell and its own paint shader (glass, lamps, seams drawn by it); white, one draw
  const body = new T.Mesh(N.buildCarGeometry(spec, false), N.createLoftedCarMaterial(spec, 0xe9ecee));
  body.name = 'body'; body.castShadow = true; body.receiveShadow = true; group.add(body);
  const wheels = {};
  if (lod) {
    // the far copy: the traffic robotaxi's shell (its own sensor suite) and plain wheels
    const tyre = new Std({ color: 0x15171a, roughness: 0.85 });
    const g = new T.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.24, lod > 1 ? 8 : 14).rotateZ(Math.PI / 2);
    for (const [k, sx, sz] of [['FL', 1, 1], ['FR', -1, 1], ['BL', 1, -1], ['BR', -1, -1]]) {
      const w = new T.Mesh(g, tyre); w.name = `wheel_${k}`; w.position.set(sx * spec.wheelX, spec.wheelRadius, sz * spec.wheelZ); group.add(w); wheels[k] = w;
    }
    const lidar = new T.Group(); lidar.name = 'lidar_spin'; group.add(lidar);
    return { group, details: null, cabin: null, wheels, lidar, seats: {} };
  }
  const details = addDetails(T, N, group, spec, { seg, Std, Phys, merge, phone });
  // (the lofted shell is a closed tube whose top runs across the cabin at the belt: seen from the back seat it would hide
  // the seats. It goes with the details, which the ride hides while its camera is inside; from inside, the cabin's own
  // pillars, headliner and door cards frame the street)
  details.add(body);
  for (const [k, sx, sz] of [['FL', 1, 1], ['FR', -1, 1], ['BL', 1, -1], ['BR', -1, -1]]) {
    const w = buildWheel(T, N, spec, sx, { seg, Std, merge }); w.name = `wheel_${k}`;
    w.position.set(sx * spec.wheelX, spec.wheelRadius, sz * spec.wheelZ); group.add(w); wheels[k] = w;
  }
  const cabin = buildCabin(T, N, spec, { seg, Std, merge, phone }); group.add(cabin);
  const seats = {};
  for (const [k, p] of Object.entries(WAYMO_SEATS)) { const e = new T.Object3D(); e.name = `seat_${k}`; e.position.set(...p); group.add(e); seats[k] = e; }
  return { group, details, cabin, wheels, lidar: details.getObjectByName('lidar_spin'), seats, spec };
}

function addDetails(T, N, parent, spec, { seg, Std, Phys, merge }) {
  // (named as the city's own hero details, so the ride hides the roof hardware while its camera is inside the car)
  const group = new T.Group(); group.name = 'RobotaxiHeroDetails'; parent.add(group);
  const materials = {
    paint: new Phys({ color: 0xe9ecee, roughness: 0.30, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.22 }),
    black: new Std({ color: 0x101318, roughness: 0.54, metalness: 0.1 }),
    grille: new Std({ color: 0x343b42, roughness: 0.45, metalness: 0.5 }),
    silver: new Std({ color: 0x8b959e, roughness: 0.29, metalness: 0.85 }),
    blue: new Std({ color: 0x245eaa, roughness: 0.3, metalness: 0.4 }),
    lens: new Std({ color: 0x173442, roughness: 0.08, metalness: 0.75 }),
    led: new Std({ color: 0xe4f3ff, roughness: 0.16, emissive: 0x99c9e7, emissiveIntensity: 0.6 }),
    red: new Std({ color: 0x9c101c, roughness: 0.2, emissive: 0x410009 }),
  };
  materials.led.name = 'Headlight';
  const batches = Object.fromEntries(Object.keys(materials).map((k) => [k, []]));
  const spin = { black: [], lens: [] }; // (the lidar's drum: its own node)
  const rounded = (w, h, d, r = 0.035) => {
    const shape = new T.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x * 0.8, y * 0.8);
    shape.moveTo(-x + r, -y); shape.lineTo(x - r, -y); shape.quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r); shape.quadraticCurveTo(x, y, x - r, y); shape.lineTo(-x + r, y);
    shape.quadraticCurveTo(-x, y, -x, y - r); shape.lineTo(-x, -y + r); shape.quadraticCurveTo(-x, -y, -x + r, -y);
    return new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: seg(5) }).translate(0, 0, -d / 2);
  };
  function put(k, g, x, y, z, rx = 0, ry = 0, rz = 0, into = batches) { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); into[k].push(g); }
  const box = (k, w, h, d, x, y, z, r = 0.025) => put(k, rounded(w, h, d, r), x, y, z);
  function lens(x, y, z, yaw = 0, r = 0.034, into = batches) {
    put('black', new T.CylinderGeometry(r * 1.35, r * 1.35, 0.018, seg(20)), x, y, z, Math.PI / 2, yaw, 0, into);
    put('lens', new T.CylinderGeometry(r, r, 0.02, seg(20)), x + Math.sin(yaw) * 0.012, y, z + Math.cos(yaw) * 0.012, Math.PI / 2, yaw, 0, into);
  }
  // one curved fairing on the roof, seated on it
  const roof = roofAssembly(N, spec), deck = roof.deckY;
  function fairing() {
    const positions = [], indices = [];
    for (let ring = 0; ring < 4; ring++) for (const p of roof.outline) {
      const scale = [1, 1.015, 0.99, 0.90][ring];
      positions.push(p.x * scale, ring === 0 ? p.y : [0, deck - 0.085, deck - 0.025, deck][ring], roof.z + (p.z - roof.z) * scale);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 64; i++) { const a = j * 64 + i, b = j * 64 + (i + 1) % 64, c = a + 64, d = b + 64; indices.push(a, c, b, b, c, d); }
    const top = positions.length / 3; positions.push(0, deck, roof.z);
    for (let i = 0; i < 64; i++) indices.push(top, 192 + (i + 1) % 64, 192 + i);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(positions.filter((_, i) => i % 3 !== 1), 2)); geo.setIndex(indices); geo.computeVertexNormals(); return geo;
  }
  put('paint', fairing(), 0, 0, 0);
  // the dark optical band seated in the fairing, its apertures; the side bands
  box('black', 0.95, 0.075, 0.035, 0, deck - 0.065, 0.316, 0.035);
  for (const x of [-0.35, -0.17, 0, 0.17, 0.35]) lens(x, deck - 0.063, 0.342, 0, x === 0 ? 0.033 : 0.024);
  for (const side of [-1, 1]) {
    box('black', 0.025, 0.075, 0.76, side * 0.59, deck - 0.064, -0.38);
    for (const z of [-0.62, -0.38, -0.14]) lens(side * 0.604, deck - 0.064, z, side * Math.PI / 2, 0.026);
  }
  // the low chamfered lidar collar, the blue band; the drum (turning) with its windows; the cap and the roof display
  const lidarProfile = [[0.32, 0], [0.34, 0.025], [0.31, 0.055], [0.29, 0.065]].map(([x, y]) => new T.Vector2(x, y));
  put('paint', new T.LatheGeometry(lidarProfile, seg(64)), 0, deck - 0.006, roof.z);
  put('blue', new T.CylinderGeometry(0.292, 0.305, 0.018, seg(64)), 0, deck + 0.055, roof.z);
  put('black', new T.CylinderGeometry(0.255, 0.29, 0.13, seg(64)), 0, 0.127, 0, 0, 0, 0, spin);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; lens(Math.sin(a) * 0.275, 0.125, Math.cos(a) * 0.275, a, 0.027, spin); }
  put('paint', new T.CylinderGeometry(0.25, 0.257, 0.018, seg(64)), 0, deck + 0.20, roof.z);
  box('black', 0.245, 0.17, 0.19, 0, deck + 0.287, roof.z, 0.035);
  // the fender and rear-quarter sensor pods, each with its apertures; handles, rockers, reflectors
  for (const side of [-1, 1]) {
    box('paint', 0.21, 0.195, 0.36, side * 0.855, 1.015, 1.03, 0.075);
    box('black', 0.178, 0.14, 0.028, side * 0.855, 1.025, 1.218, 0.045);
    lens(side * 0.855, 1.025, 1.24, 0, 0.04);
    lens(side * 0.97, 1.025, 1.06, side * Math.PI / 2, 0.032);
    box('paint', 0.16, 0.145, 0.23, side * 0.84, 0.96, -2.04, 0.055);
    box('black', 0.135, 0.11, 0.025, side * 0.84, 0.96, -2.165, 0.035);
    lens(side * 0.84, 0.96, -2.186, Math.PI, 0.033);
    for (const z of spec.handles) box('silver', 0.012, 0.022, 0.13, side * (N.carBodyHalfWidthAt(spec, z, 0.96) + 0.004), 0.96, z, 0.008);
    box('black', 0.06, 0.07, 2.35, side * 0.88, 0.285, -0.1);
    box('red', 0.15, 0.026, 0.015, side * 0.68, 0.38, -2.226, 0.008);
  }
  // headlamp housings with twin projectors and a straight LED running light (a generic lamp, not a maker's signature)
  for (const side of [-1, 1]) {
    box('black', 0.34, 0.073, 0.035, side * 0.655, 0.841, 2.18, 0.03);
    for (const x of [side * 0.58, side * 0.69]) lens(x, 0.849, 2.205, 0, 0.018);
    box('led', 0.30, 0.012, 0.016, side * 0.655, 0.82, 2.21, 0.004);
    box('black', 0.11, 0.18, 0.018, side * 0.79, 0.55, 2.17, 0.04);
  }
  // the grille: a dark panel with plain horizontal slats (generic) and the central forward sensor
  box('black', 0.98, 0.27, 0.028, 0, 0.65, 2.239, 0.10);
  for (let row = 0; row < 5; row++) { const y = 0.56 + row * 0.045, w = 0.86 - Math.abs(y - 0.65) * 0.9; box('grille', w, 0.012, 0.012, 0, y, 2.257, 0.004); }
  box('black', 0.085, 0.22, 0.045, 0, 0.65, 2.27, 0.025); lens(0, 0.70, 2.297, 0, 0.024);
  // the rear spoiler, the glass wiper, the diffuser
  const hatch = N.carLayout(spec).cabin(spec.cabin.roofRear - 0.08);
  box('black', 1.25, 0.022, 0.12, 0, hatch.railY + hatch.h - 0.014, spec.cabin.roofRear - 0.075);
  box('paint', 1.27, 0.025, 0.15, 0, hatch.railY + hatch.h + 0.004, spec.cabin.roofRear - 0.075);
  box('black', 0.39, 0.017, 0.024, 0.08, 1.205, -1.94, 0.006);
  box('black', 1.38, 0.065, 0.10, 0, 0.27, -2.18);
  for (const x of [-0.50, -0.25, 0, 0.25, 0.50]) box('black', 0.016, 0.09, 0.19, x, 0.25, -2.16, 0.004);
  // the windscreen wipers at the cowl
  for (const side of [-1, 1]) put('black', rounded(0.46, 0.012, 0.015, 0.004), side * 0.29, 1.05, 0.94, -0.15, side * 0.12);
  for (const [key, geos] of Object.entries(batches)) {
    if (!geos.length) continue;
    const mesh = new T.Mesh(merge(geos.map((g) => (g.index ? g.toNonIndexed() : g))), materials[key]);
    mesh.name = `Waymo_${key}`; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); geos.forEach((g) => g.dispose());
  }
  const drum = new T.Group(); drum.name = 'lidar_spin'; drum.position.set(0, deck, roof.z); group.add(drum);
  for (const [key, geos] of Object.entries(spin)) {
    const mesh = new T.Mesh(merge(geos.map((g) => (g.index ? g.toNonIndexed() : g))), materials[key]); mesh.name = `Waymo_lidar_${key}`; drum.add(mesh); geos.forEach((g) => g.dispose());
  }
  // the name on the rear doors (plain text on a patch that follows the body) and on the roof display
  const wordTex = textTexture(T, 'WAYMO', { fg: '#4a5258', font: '600 64px "Helvetica Neue", Arial, sans-serif', spacing: 10 });
  if (wordTex) {
    const word = new Std({ map: wordTex, transparent: true, roughness: 0.4, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const wg = [-1, 1].map((side) => { const g0 = N.buildCarSidePatch(spec, side, -1.37, -0.55, 0.65, 0.86, 0.009, 14, 3); return g0.index ? g0.toNonIndexed() : g0; });
    const mesh = new T.Mesh(merge(wg), word); mesh.name = 'Waymo_wordmark'; mesh.renderOrder = 2; group.add(mesh);
    const scrTex = textTexture(T, 'WAYMO', { fg: '#74ded9', bg: '#0b111a', font: '700 58px "Helvetica Neue", Arial, sans-serif', spacing: 4 });
    const screen = new Std({ map: scrTex, roughness: 0.35, emissive: 0x2a6a70, emissiveIntensity: 0.5, emissiveMap: scrTex });
    const dg = [-1, 1].map((side) => { const g0 = new T.PlaneGeometry(0.205, 0.125); if (side < 0) g0.rotateY(Math.PI); return g0.translate(0, deck + 0.287, roof.z + side * 0.102); });
    const disp = new T.Mesh(merge(dg), screen); disp.name = 'Waymo_display'; group.add(disp);
  }
  return group;
}

function buildWheel(T, N, spec, side, { seg, Std, merge }) {
  const group = new T.Group(), r = spec.wheelRadius, width = r * 0.68;
  const rubber = new Std({ color: 0x151719, roughness: 0.87 });
  const metal = new Std({ color: 0x3b444e, roughness: 0.29, metalness: 0.88 });
  const k = r / 0.35;
  const profile = [[0.245, -width * 0.49], [0.32, -width * 0.44], [0.346, -width * 0.26], [0.35, 0], [0.346, width * 0.26], [0.32, width * 0.44], [0.245, width * 0.49]].map(([x, y]) => new T.Vector2(x * k, y));
  const tyre = new T.Mesh(new T.LatheGeometry(profile, seg(64)).rotateZ(Math.PI / 2), rubber); tyre.name = 'tyre'; group.add(tyre);
  const geo = [], outer = side * width * 0.46;
  geo.push(new T.TorusGeometry(0.245 * k, 0.011, 8, seg(64)).rotateY(Math.PI / 2).translate(outer, 0, 0));
  for (let i = 0; i < 10; i++) for (const split of [-1, 1]) {
    const a = i * Math.PI / 5 + split * 0.045;
    const spoke = new T.BoxGeometry(0.018, 0.17 * k, 0.012); spoke.rotateX(a); spoke.translate(outer, Math.cos(a) * 0.14 * k, Math.sin(a) * 0.14 * k); geo.push(spoke);
  }
  geo.push(new T.CylinderGeometry(0.047, 0.047, 0.025, seg(24)).rotateZ(Math.PI / 2).translate(outer, 0, 0));
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; geo.push(new T.SphereGeometry(0.007, 8, 6).translate(outer + side * 0.016, Math.cos(a) * 0.031, Math.sin(a) * 0.031)); }
  // (the brake disc behind the spokes, in the same dark metal: one draw for the rim and the disc)
  geo.push(new T.CylinderGeometry(0.213 * k, 0.213 * k, 0.018, seg(48)).rotateZ(Math.PI / 2));
  const spokes = new T.Mesh(merge(geo.map((g) => (g.index ? g.toNonIndexed() : g))), metal); spokes.name = 'rim'; group.add(spokes); geo.forEach((g) => g.dispose());
  group.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return group;
}

// the cabin: for the back-seat ride (the camera sits at the rear seat's eye) and the two-shot; the shell is drawn from
// outside only, so from inside these parts frame the street: pillars, the headliner, door cards and the seats
function buildCabin(T, N, spec, { seg, Std, merge, phone }) {
  const g = new T.Group(); g.name = 'waymo-cabin';
  const seat = new Std({ color: 0xa9adb1, roughness: 0.86 });        // light grey cloth
  const trim = new Std({ color: 0x1c1f23, roughness: 0.7 });          // dark trim, dash, carpet
  const liner = new Std({ color: 0x8e9196, roughness: 0.9 });         // the headliner, pale
  const rounded = (w, h, d, r = 0.05) => {
    const shape = new T.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x * 0.8, y * 0.8);
    shape.moveTo(-x + r, -y); shape.lineTo(x - r, -y); shape.quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r); shape.quadraticCurveTo(x, y, x - r, y); shape.lineTo(-x + r, y);
    shape.quadraticCurveTo(-x, y, -x, y - r); shape.lineTo(-x, -y + r); shape.quadraticCurveTo(-x, -y, -x + r, -y);
    return new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: seg(6) }).translate(0, 0, -d / 2);
  };
  const B = { seat: [], trim: [], liner: [] };
  const put = (k, geo, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x, y, z); B[k].push(geo); };
  const bx = (k, w, h, d, x, y, z, rx = 0, r = 0.05) => put(k, rounded(w, h, d, r), x, y, z, rx);
  const pill = (k, a, b, w) => { const A = new T.Vector3(...a), Bv = new T.Vector3(...b), L = A.distanceTo(Bv); const geo = new T.BoxGeometry(w, L, w * 1.6); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); geo.applyQuaternion(q); geo.translate((A.x + Bv.x) / 2, (A.y + Bv.y) / 2, (A.z + Bv.z) / 2); B[k].push(geo); };
  // front buckets: cushion, side bolsters, a back leaning back, a headrest
  for (const x of [-0.38, 0.38]) {
    bx('seat', 0.48, 0.12, 0.50, x, 0.56, 0.06);
    for (const s of [-1, 1]) bx('seat', 0.07, 0.08, 0.46, x + s * 0.22, 0.64, 0.06, 0, 0.03);
    bx('seat', 0.48, 0.62, 0.12, x, 0.92, -0.20, -0.14);
    for (const s of [-1, 1]) bx('seat', 0.07, 0.50, 0.10, x + s * 0.22, 0.90, -0.17, -0.14, 0.03);
    bx('seat', 0.25, 0.17, 0.10, x, 1.32, -0.27, -0.14);
    bx('trim', 0.05, 0.12, 0.05, x - 0.06, 1.22, -0.25); bx('trim', 0.05, 0.12, 0.05, x + 0.06, 1.22, -0.25);
    // (a screen on the back of each headrest's frame, for the rear seat)
    bx('trim', 0.27, 0.17, 0.035, x, 1.19, -0.30, -0.05, 0.02);
  }
  // rear bench: two contoured places and a middle one, its back, the headrests
  for (const x of [-0.38, 0.38]) { bx('seat', 0.50, 0.13, 0.50, x, 0.55, -0.98); bx('seat', 0.26, 0.16, 0.10, x, 1.30, -1.40, -0.22); }
  bx('seat', 0.30, 0.11, 0.48, 0, 0.54, -0.98);
  bx('seat', 1.30, 0.64, 0.13, 0, 0.92, -1.30, -0.22);
  // dash, its top pad, the instrument binnacle and the steering wheel on the driver's side (+x), the console
  bx('trim', 1.40, 0.24, 0.44, 0, 0.93, 0.78, 0, 0.06);
  bx('trim', 1.36, 0.05, 0.26, 0, 1.06, 0.86, -0.25, 0.02);
  bx('trim', 0.30, 0.10, 0.12, 0.38, 1.07, 0.62, 0, 0.03);
  put('trim', new T.TorusGeometry(0.17, 0.017, 8, seg(28)), 0.38, 1.02, 0.52, -0.42);
  bx('trim', 0.26, 0.04, 0.04, 0.38, 1.02, 0.52, -0.42, 0.015);
  bx('trim', 0.07, 0.07, 0.30, 0.38, 0.98, 0.64, -0.42, 0.02);
  bx('trim', 0.24, 0.22, 0.92, 0, 0.50, 0.12, 0, 0.04);
  bx('trim', 0.20, 0.14, 0.40, 0, 0.62, -0.62, 0, 0.04);
  // the floor, door cards with armrests and sills, the headliner
  bx('trim', 1.40, 0.04, 2.70, 0, 0.36, -0.40, 0, 0.01);
  for (const s of [-1, 1]) {
    bx('trim', 0.05, 0.52, 2.55, s * 0.73, 0.74, -0.36, 0, 0.02);
    bx('trim', 0.10, 0.05, 2.30, s * 0.69, 0.80, -0.36, 0, 0.02);
    bx('liner', 0.08, 0.035, 2.45, s * 0.70, 1.0, -0.36, 0, 0.012);
    // pillars: A (along the windscreen's edge), B and C, seen from inside framing the side glass
    pill('liner', [s * 0.71, 1.02, 0.98], [s * 0.64, 1.50, 0.30], 0.06);
    bx('liner', 0.09, 0.50, 0.13, s * 0.67, 1.25, -0.30, 0, 0.03);
    bx('liner', 0.11, 0.50, 0.26, s * 0.66, 1.25, -1.28, 0, 0.04);
  }
  bx('liner', 1.28, 0.03, 1.48, 0, 1.51, -0.52, 0, 0.01);
  for (const [k, mat] of [['seat', seat], ['trim', trim], ['liner', liner]]) {
    const m = new T.Mesh(merge(B[k].map((x) => (x.index ? x.toNonIndexed() : x))), mat); m.name = `waymo-cabin-${k}`; m.receiveShadow = true; g.add(m); B[k].forEach((x) => x.dispose());
  }
  // the screens: the dash's middle and the two on the front seats' backs (for the rear seat)
  const scr = textTexture(T, [['WAYMO', 46, '700 40px "Helvetica Neue", Arial, sans-serif', '#74ded9'], ['Enjoy your ride', 92, '400 28px "Helvetica Neue", Arial, sans-serif', '#c8d3dc']], { bg: '#0b111a', w: 384, h: 128 });
  const smat = new Std({ color: 0x111820, roughness: 0.3, map: scr || null, emissive: 0xffffff, emissiveMap: scr || null, emissiveIntensity: scr ? 0.55 : 0 });
  smat.name = 'Screen';
  const sg = [];
  for (const x of [-0.38, 0.38]) sg.push(new T.PlaneGeometry(0.235, 0.135).rotateX(-0.05).rotateY(Math.PI).translate(x, 1.19, -0.35));
  sg.push(new T.PlaneGeometry(0.30, 0.17).rotateX(-0.30).rotateY(Math.PI).translate(0, 1.12, 0.69));
  const sm = new T.Mesh(merge(sg), smat); sm.name = 'waymo-cabin-screen'; g.add(sm);
  return g;
}
