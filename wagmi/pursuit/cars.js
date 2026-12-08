// Mog City: the chase cars. The city's own lofted bodies (js/cars.js: BODY_SPECS, buildCarGeometry,
// createLoftedCarMaterial), as Mission 1's black SUV is built (wagmi/mission/m1.js buildSUV):
//   suits   gloss black SUVs and sedans on acid-green rims (#B6FF3B), an acid-green glow on the road under them
//   police   the city's NYPD cruiser (the sedan in the white and blue livery) with its flashing roof bar
//   { plain } a story's own crew (an action world's: never Delgado's Suits): the same gloss black bodies on dark
//            gunmetal rims and no glow (the acid green read as the Tensore's lime on Jensen Heist's Directors, 20 Nov)
// Each is a few draw calls (one body, a rim per wheel, the glow or the bar), shared geometry and materials. The rims
// carry two spokes, so a wheel is seen turning.
//   const c = buildChaseCar(kind, i, { plain })  ->  { group, tilt (the body, pitched and rolled), rims, hw, hl, roof, mass, kind }
import * as THREE from 'three/webgpu';
import { world } from '../world/index.js';
import { buildHotelCar, hotelCarLoaded, preloadHotelCars } from '../storyrun/vehicles/hotel-cars.js';

// (Hotel Week: a world's own chase models, wagmi/storyrun/vehicles/hotel-cars.js. A world sets them once it starts,
// setChaseModels({ police: 'hotel/patrol-cruiser', suits: 'hotel/mercer-sedan', plain: 'hotel/gray-van' }), or a caller
// names one, buildChaseCar(kind, i, { model: 'hotel/doug-sedan' }); a model not loaded yet falls back to the built-in
// bodies below, so a chase never waits on a file. preload: setChaseModels fetches them)
const CHASE_MODELS = {};
export function setChaseModels(m = {}) {
  for (const k of Object.keys(CHASE_MODELS)) delete CHASE_MODELS[k];
  Object.assign(CHASE_MODELS, m);
  const ids = Object.values(CHASE_MODELS).filter((v) => typeof v === 'string' && v.startsWith('hotel/')).map((v) => v.slice(6));
  return ids.length ? preloadHotelCars(ids).catch((e) => console.warn('[hotel-cars]', e)) : Promise.resolve();
}
function modelChase(kind, i, o) {
  const name = o.model || (o.plain && CHASE_MODELS.plain) || CHASE_MODELS[kind];
  if (!name || !name.startsWith('hotel/') || !hotelCarLoaded(name.slice(6))) return null;
  const car = buildHotelCar(THREE, name.slice(6), { siren: kind === 'police' });
  if (!car) return null;
  car.group.name = `wagmi-chase-${kind}-${i}`; car.kind = kind;
  return car;
}

const ACID = '#B6FF3B';
const cache = {};
function shared() {
  if (cache.ok) return cache;
  const N = world.assets;
  cache.N = N;
  cache.geo = {}; cache.ok = true;
  cache.acid = new THREE.MeshStandardNodeMaterial({ color: ACID, emissive: '#6FA81A', emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.4 });
  cache.chrome = new THREE.MeshStandardNodeMaterial({ color: '#C9CED6', roughness: 0.25, metalness: 0.9 });
  cache.gunmetal = new THREE.MeshStandardNodeMaterial({ color: '#3A3D42', roughness: 0.35, metalness: 0.85 });
  cache.glow = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(ACID).multiplyScalar(0.55), transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  // (a soft-edged pool: a disc squashed to the car's length, fading out to its rim)
  const g = new THREE.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2);
  const col = []; const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); col.push(1 - r, 1 - r, 1 - r); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cache.glowGeo = g; cache.glow.vertexColors = true;
  return cache;
}
// a wheel's rim (a torus, the tyre's face) and two spokes across it, turned by the wheel
function rimGeo(r) {
  const key = 'rim' + r.toFixed(3);
  if (cache.geo[key]) return cache.geo[key];
  const merge = world.assets.Addons?.mergeGeometries;
  const t = new THREE.TorusGeometry(r, r * 0.17, 8, 26);
  const a = new THREE.BoxGeometry(r * 1.9, r * 0.2, r * 0.12), b = a.clone().rotateZ(Math.PI / 2);
  for (const x of [t, a, b]) { x.deleteAttribute('uv'); }
  const geo = merge ? merge([t.toNonIndexed(), a.toNonIndexed(), b.toNonIndexed()]) : t;
  geo.rotateY(Math.PI / 2);
  return (cache.geo[key] = geo);
}
function bodyGeo(spec) {
  const key = 'body' + spec.name;
  return cache.geo[key] || (cache.geo[key] = cache.N.buildCarGeometry(spec, true));
}
// (the cruiser: js/cars.js paints a livery only for the traffic's instanced material, from its paintColor & carState
// attributes; a fixed-colour material's state w is its reversing lamps. So the cruiser's body is its own copy of the
// geometry carrying them as plain vertex attributes: police white, livery 1 = NYPD (carStyleCode), lamps off)
function cruiserSpec(spec) { return cache.cruiser || (cache.cruiser = { ...spec, name: spec.name + '-cruiser', _layout: undefined }); }
function policeGeo(spec) {
  const key = 'police' + spec.name;
  if (cache.geo[key]) return cache.geo[key];
  const g = bodyGeo(spec).clone(), n = g.attributes.position.count, white = new THREE.Color(0xf6f9fc);
  const style = cache.N.carStyleCode({ livery: 1, metallic: 0, trim: 2, wheel: 3 });
  const paint = new Float32Array(n * 3), state = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { paint[i * 3] = white.r; paint[i * 3 + 1] = white.g; paint[i * 3 + 2] = white.b; state[i * 4 + 3] = style; }
  g.setAttribute('paintColor', new THREE.BufferAttribute(paint, 3));
  g.setAttribute('carState', new THREE.BufferAttribute(state, 4));
  return (cache.geo[key] = g);
}

// (a Hometown town's cruiser: the town fleet's ready-made police car (cities/sf/js/fleet-models.js, CC BY 4.0), its
// plain POLICE livery and its bar flashing, once its model has loaded (the town's own traffic loads it); the lofted
// cruiser otherwise. Its wheels' spin groups are the rims the chase turns)
function fleetCruiser(i) {
  const F = globalThis.window?.NYC?.CITY === 'pkg' ? globalThis.window.NYC.Fleet : null;
  const model = F && ((i % 2 && F.get('police20')) || F.get('police90'));
  if (!model) return null;
  const group = new THREE.Group(); group.name = `wagmi-chase-police-${i}`;
  const tilt = new THREE.Group(); group.add(tilt);
  const car = F.buildCar(model, {});
  car.setState(0, 0, 0, 1);
  for (const part of [...car.group.children]) tilt.add(part);
  const m = model.meta;
  return { group, tilt, rims: car.wheels.map((w) => w.spin), hw: m.hw * 0.95, hl: Math.max(m.zF, -m.zR), roof: m.height, kind: 'police', mass: 1.7, wheelR: m.wheels.front.r, fleet: model.id };
}

export function buildChaseCar(kind = 'suits', i = 0, o = {}) {
  try { const h = modelChase(kind, i, o); if (h) return h; } catch (err) { console.warn('[hotel-cars] chase', err); }
  // (C5.4, the owner's note 25: no old police car anywhere. A world that names its police model (setChaseModels) but whose
  // file is not in yet gets the built-in body for now, and the model put into it as soon as it has loaded: the same car
  // object (the chase holds it), its body, rims, beacons and update swapped in)
  const want = kind === 'police' && !o.model && typeof CHASE_MODELS.police === 'string' && CHASE_MODELS.police.startsWith('hotel/') ? CHASE_MODELS.police : null;
  if (want) {
    const c = buildChaseCar0(kind, i, o);
    preloadHotelCars([want.slice(6)]).then(() => { try { const h = modelChase(kind, i, o); if (!h) return; c.tilt.clear(); for (const ch of [...h.tilt.children]) c.tilt.add(ch); c.rims.length = 0; c.rims.push(...h.rims); for (const k of ['hw', 'hl', 'roof', 'wheelR', 'mass', 'beacons', 'setSiren', 'setSteer', 'update', 'model']) if (h[k] !== undefined) c[k] = h[k]; if (c.siren != null && h.setSiren) h.setSiren(c.siren); c.swapped = true; } catch (e) { console.warn('[hotel-cars] late police swap', e); } }).catch(() => {});
    return c;
  }
  return buildChaseCar0(kind, i, o);
}
function buildChaseCar0(kind = 'suits', i = 0, o = {}) {
  if (kind === 'police') { try { const f = fleetCruiser(i); if (f) return f; } catch (err) { console.warn('[fleet] cruiser', err); } }
  const C = shared(), N = C.N, police = kind === 'police';
  const group = new THREE.Group(); group.name = `wagmi-chase-${kind}-${i}`;
  const tilt = new THREE.Group(); group.add(tilt);
  const specName = police ? 'sedan' : i % 2 ? 'sedan' : 'suv';
  const spec = N.BODY_SPECS && N.BODY_SPECS[specName];
  let hw = 0.95, hl = 2.3, roof = 1.5;
  if (spec && N.buildCarGeometry && N.createLoftedCarMaterial) {
    const livery = police && N.carStyleCode;
    // (its own material, not the traffic's instanced one: the same nodes over plain vertex attributes)
    const mat = livery ? N.createLoftedCarMaterial(cruiserSpec(spec)) : N.createLoftedCarMaterial(spec, police ? 0xf6f9fc : 0x0c0d0f);
    const m = new THREE.Mesh(livery ? policeGeo(spec) : bodyGeo(spec), mat); m.castShadow = true; m.receiveShadow = true; tilt.add(m);
    hw = spec.halfWidth[2][1] + 0.02; hl = spec.zFront; roof = spec.cabin.roofY[1][1];
    if (police && N.buildLightbarGeometry && N.createLightbarMaterial) {
      const bar = new THREE.Mesh(cache.geo.bar || (cache.geo.bar = N.buildLightbarGeometry(spec)), N.createLightbarMaterial());
      tilt.add(bar);
    }
  } else {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 4.6), new THREE.MeshStandardNodeMaterial({ color: police ? '#f6f9fc' : '#0c0d0f', roughness: 0.4 }));
    m.position.y = 0.95; tilt.add(m);
  }
  // the rims: acid green on the Suits' cars, plain alloy on the police's, gunmetal on a story's own crew's (plain)
  const plain = !police && !!o.plain;
  const rims = [];
  const wr = spec ? spec.wheelRadius : 0.38, wx = spec ? spec.wheelX : 0.86, wz = spec ? spec.wheelZ : 1.4;
  for (const sx of [-1, 1]) for (const z of [-wz, wz]) {
    const r = new THREE.Mesh(rimGeo(wr * 0.52), police ? C.chrome : plain ? C.gunmetal : C.acid);
    r.position.set(sx * (wx + 0.13), wr, z); tilt.add(r); rims.push(r);
  }
  if (!police && !plain) {
    const glow = new THREE.Mesh(C.glowGeo, C.glow); glow.scale.set(hw * 1.5, 1, hl * 1.15); glow.position.y = 0.04; glow.renderOrder = 3; group.add(glow);
  }
  return { group, tilt, rims, hw, hl, roof, kind, plain, mass: police ? 1.6 : specName === 'suv' ? 2.1 : 1.6, wheelR: wr };
}
