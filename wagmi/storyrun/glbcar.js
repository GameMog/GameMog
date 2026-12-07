// Mog City: the kit's downloaded hero cars, a world's car { model: 'mogcity/cheetah' | 'mogcity/goblin' | 'mogcity/musclegt' } (the owner,
// 5 Dec, Homecoming Code: "let's find another asset to include in our kit that is cool"). Each is a CC BY 4.0 model from
// Sketchfab, packed by tools/vehicles/import-car.mjs into assets/vehicles/hero/<id>.glb (credits:
// assets/vehicles/hero/CREDITS.md and wagmi/credits.js), on gt.js's rig as the Kastell is (gwagon.js): gt.js's own body
// hidden, its driver's anchor, seat marks and the wheel his hands hold kept; the model placed nose to +z, its tyres on
// y = 0, the middle between its axles on the origin, scaled to a real wheelbase; its wheels found by their node names
// and spun and steered by gt.js's update (the brake calipers held still with the hub); its own PBR materials kept, the
// paint recoloured when the world gives one; dents as the Tensore's (wedge.js modelDents).
//   const rs = await buildGlbCar(THREE, 'mogcity/cheetah', { paint?, label? })
import { buildGT } from './gt.js';
import { loadGLB } from '../glb.js';
import { modelDents } from './wedge.js';
import { setClass, mogFraming } from './ride.js';

const ASSET = (f) => new URL(`../../assets/vehicles/hero/${f}`, import.meta.url).href;
// (each car: its file, label, a regex per corner for the wheel that spins and the part that holds still, the paint's
// materials, its real wheelbase (m) and its handling: the roadster's unless given; voice: its engine's sound; seat: the
// driver's hip (m off the ground, and along the car))
export const GLB_CARS = Object.freeze({
  'mogcity/cheetah': {
    file: 'cheetah.glb', label: 'Cheetah', wheelbase: 2.45,
    spin: { FL: /^Wh_FL$/, FR: /^Wh_FR$/, BL: /^Wh_RL$/, BR: /^Wh_RR$/ }, still: { FL: /^Static_FL$/, FR: /^Static_FR$/, BL: /^Static_RL$/, BR: /^Static_RR$/ },
    paint: /^Cheetah_Body$/, glass: /^Cheetah_Glass$/, cls: 'supercar', tips: [[0.3, 0.33, 0.04], [0.12, 0.33, 0.02], [-0.12, 0.33, 0.02], [-0.3, 0.33, 0.04]], seat: { y: 0.15, z: -0.3 },
  },
  'mogcity/goblin': {
    file: 'goblin.glb', label: 'Goblin V12', wheelbase: 2.7,
    spin: { FL: /^car_wheel_FL$/, FR: /^car_wheel_FR$/, BL: /^car_wheel_BL$/, BR: /^car_wheel_BR$/ }, still: { FL: /^car_brake_FL$/, FR: /^car_brake_FR$/, BL: /^car_brake_BL$/, BR: /^car_brake_BR$/ },
    paint: /^clearcoat$/, glass: /^car_glass$/, cls: 'supercar', seat: { y: 0.18, z: -0.25 },
  },
  // (its wheels split out of its body by import-car.mjs (MWh_*); its paint is in its textures (no recolour); the coupe's V8)
  'mogcity/musclegt': {
    file: 'musclegt.glb', label: 'Muscle GT', wheelbase: 3.05,
    spin: { FL: /^MWh_FL$/, FR: /^MWh_FR$/, BL: /^MWh_BL$/, BR: /^MWh_BR$/ }, still: {},
    paint: /^$/, glass: /glass/i, cls: 'supercar', voice: 'v8coupe', seat: { y: 0.22, z: -0.3 },
  },
});
export const isGlbCar = (model) => Object.prototype.hasOwnProperty.call(GLB_CARS, model);

export async function buildGlbCar(THREE, model, o = {}) {
  const D = GLB_CARS[model]; if (!D) throw new Error(`glbcar: no car ${model}`);
  const gltf = await loadGLB(ASSET(D.file));
  const rs = buildGT(THREE, { ...o }), g = rs.group, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // (gt.js's own body hidden: its anchor kept, its yoke kept (unseen) for the hands, its boost flame off)
  for (const ch of g.children) {
    if (ch === rs.anchor) continue;
    if (ch === rs.yoke) { ch.traverse((m) => { if (m.isMesh) m.visible = false; }); continue; }
    ch.visible = false;
  }
  rs.setThrust = () => {};
  // (gt.js's plumes are hidden with its body: the boost's steam (wagmi/boost-exhaust.js) from the model's own tips)
  rs.exhaustPlumes = false;
  const src = gltf.scene.clone(true);
  const holder = new THREE.Group(); holder.name = 'glbcar-' + model.split('/')[1]; holder.add(src); g.add(holder);
  // (quantized positions and normals read out into plain floats, so the dents move them: wedge.js)
  const floated = new Set();
  src.traverse((m) => {
    if (!m.isMesh || floated.has(m.geometry)) return; floated.add(m.geometry);
    for (const k of ['position', 'normal']) {
      const a = m.geometry.getAttribute(k); if (!a || (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array)) continue;
      const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
      m.geometry.setAttribute(k, new THREE.BufferAttribute(f, 3));
    }
    m.castShadow = true; m.receiveShadow = true;
  });
  const node = (re) => { let f = null; src.traverse((n) => { if (!f && re.test(n.name)) f = n; }); return f; };
  const box = (objs) => { const b = new THREE.Box3(); for (const x of [].concat(objs)) if (x) b.expandByObject(x); return b; };
  const CORNERS = ['FL', 'FR', 'BL', 'BR'];
  src.updateMatrixWorld(true);
  const spins = CORNERS.map((c) => node(D.spin[c]));
  if (spins.some((w) => !w)) throw new Error(`glbcar ${model}: expected 4 wheels`);
  // (its size: the wheelbase as made, scaled to the car's real one)
  const ctr = (o3) => box(o3).getCenter(V3());
  const fz = (ctr(spins[0]).add(ctr(spins[1]))).multiplyScalar(0.5), rz = (ctr(spins[2]).add(ctr(spins[3]))).multiplyScalar(0.5);
  const made = fz.distanceTo(rz), k = made > 0 ? D.wheelbase / made : 1;
  src.scale.multiplyScalar(k); src.updateMatrixWorld(true);
  // (nose to +z: the front axle ahead of the rear; and the front axle's line square to x)
  { const f = (ctr(spins[0]).add(ctr(spins[1]))).multiplyScalar(0.5), r = (ctr(spins[2]).add(ctr(spins[3]))).multiplyScalar(0.5);
    const yaw = Math.atan2(f.x - r.x, f.z - r.z); src.rotation.y -= yaw; src.updateMatrixWorld(true); }
  // (on the ground at the axles' middle)
  { const tyres = box(spins), mid = ctr(spins); src.position.x -= mid.x; src.position.z -= mid.z; src.position.y -= tyres.min.y; src.updateMatrixWorld(true); }
  g.updateMatrixWorld(true);

  /* ------------------------------------------------------- paint and glass -- */
  const paintHex = o.paint || null;
  src.traverse((m) => {
    if (!m.isMesh) return;
    for (const mt of [].concat(m.material)) {
      if (!mt) continue;
      if (paintHex && D.paint.test(mt.name || '')) { mt.color = new THREE.Color(paintHex); mt.needsUpdate = true; }
      if (D.glass.test(mt.name || '')) { mt.transparent = true; mt.opacity = Math.min(mt.opacity ?? 1, 0.62); mt.depthWrite = false; mt.roughness = Math.min(mt.roughness ?? 0.5, 0.05); m.castShadow = false; }
    }
  });

  /* -------------------------------------------------------------- wheels -- */
  rs.wheels.length = 0;
  CORNERS.forEach((c, i) => {
    const wheel = spins[i], still = D.still[c] ? node(D.still[c]) : null, at = ctr(wheel), W = new THREE.Group(), spin = new THREE.Group(); W.add(spin);
    W.position.copy(g.worldToLocal(at.clone())); g.add(W); W.updateMatrixWorld(true);
    spin.attach(wheel); if (still) W.attach(still);
    const b = box(wheel), r = Math.max(0.2, (b.max.y - b.min.y) / 2);
    rs.wheels.push({ W, spin, front: W.position.z > 0, r });
  });

  /* ------------------------------------------------------- the driver's seat -- */
  // (a low car seats him low: the anchor moved so gt.js's hip mark lands at the car's own hip height and place, as the
  // Tensore's (wedge.js); his head under the roof)
  if (D.seat && rs.seat?.hip) rs.anchor.position.set(0, D.seat.y - rs.seat.hip[1], D.seat.z - rs.seat.hip[2]);

  /* --------------------------------------------------------------- dents -- */
  try { modelDents(THREE, rs, g); } catch (e) { console.warn('[glbcar] dents', e); }

  /* --------------------------------------------------------- its box, fit -- */
  g.updateMatrixWorld(true);
  const bb = box(holder), lo = g.worldToLocal(bb.min.clone()), hi = g.worldToLocal(bb.max.clone());
  const hx = Math.max(Math.abs(lo.x), Math.abs(hi.x));
  rs.body = { hx, z0: lo.z, z1: hi.z, top: hi.y };
  rs.length = hi.z - lo.z; rs.width = hx * 2; rs.height = hi.y;
  rs.axle = D.wheelbase / 2; rs.label = o.label || D.label;
  // (the tips: the car's own (D.tips, x across, y up, z from its tail) or the bumper's corners)
  rs.exhaustTips = (D.tips || [[hx * 0.42, 0.32, 0.05], [-hx * 0.42, 0.32, 0.05]]).map(([x, y, z]) => [x, y, lo.z + z]);
  rs.fit = (car) => {
    if (D.tune) { const T = D.tune; Object.assign(car, { mass: T.mass, topSpeed: T.topSpeed, accel: T.accel, boostLaunch: T.boostLaunch, rolling: T.rolling, drag: T.drag, coast: T.coast, brake: T.brake }); if (T.handling) car.handling = { ...T.handling }; if (T.springs) car.springs = { ...T.springs }; }
    Object.assign(car, mogFraming({ chase: car.chase }, null, hi.y));
    if (D.cls && D.cls !== 'supercar') setClass(car, D.cls);
    if (D.voice) car.voice = D.voice;
    return car;
  };
  return rs;
}
