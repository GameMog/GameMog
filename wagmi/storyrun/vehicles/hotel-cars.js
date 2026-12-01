// Mog City: Hotel Week's cars, ready-made models (assets/vehicles/hotel-week/<id>.glb, LOD1 <id>-lod1.glb, LOD2
// <id>-lod2.glb), modelled from nothing in Blender (wagmi/storyrun/vehicles/hotel-week-build.py, a copy of the cast
// crew's HotelWeek/vehicles/build.py) and packed quantized and meshopt-compressed. No downloaded model, texture, badge or
// maker's lettering; the police department, its crest and the robotaxi brand Driftline are invented, and every livery
// word is geometry on the body (never a label over the city).
//
// Every file is in the engine's frame (metres, y up, the tyres on y = 0, the nose +z, the car's left +x, the axles'
// middle on the origin). What the game drives, by node name:
//   body                         every static part, one primitive per material (Paint, Paint_two, Glass, Trim, Chrome,
//                                Headlight, Tail_light, Interior, Leather, Plate, Screen, Livery_*, Sensor_white...)
//   wheel_FL / FR / BL / BR      the wheels, each pivoted on its hub: spin about x, the front pair steers about y
//   beacon_red / beacon_blue     the police lights (hidden in Doug's car, a roof bar on the patrol car): strobed here
//   lidar_spin                   the robotaxi's lidar puck: spun here about y
//   seat_driver / seat_passenger / seat_rear   empties at the hip point (the driver on the left, +x)
//
//   await preloadHotelCars(['doug-sedan', 'driftline-robotaxi'])   fetch and parse (once each; LOD0 unless { lod })
//   const car = buildHotelCar(THREE, 'doug-sedan', { lod: 0 })  -> null until loaded, else
//     { id, meta, group, tilt, rims, wheels: { FL, FR, BL, BR }, steer: [FL, FR], beacons: { red, blue }, lidar,
//       seats: { driver, passenger, rear }, hw, hl, roof, wheelR, kind, mass,
//       setSiren(on), setSteer(rad), update(dt, speedMs) }
//
// Two cars are not modelled from nothing (30 Nov, the owner's choices):
//   doug-interceptor   Officer Doug's car from Mission 02 on: the owner's purchased "Interceptor Police Car" (Naudaff3D on
//                      Fab, Standard License), processed by HotelWeek/vehicles/interceptor.py (life size, decimated, new
//                      wheels, the lenses split into beacons, a police cabin added, "INTERCEPTOR" painted out and the
//                      city line under POLICE left blank (1 Dec: it said the free-roam game's name), an invented crest
//                      with no lettering; POLICE kept; ../../../assets/vehicles/hotel-week/LIVERY.json). Only the processed GLBs ship; the purchased source
//                      stays out of every repo. A phone copy (<id>-phone.glb, 1,024 px textures, ~37k triangles) is
//                      drawn on phones (the same rule as the people's phone bodies; ?cars=phone|full forces either).
//   waymo              Jake's robotaxi: no file at all; built at run time from the city's own lofted body and the detail
//                      pass ported from Slop San Francisco (MIT; ./waymo.js, ./THIRD-PARTY.md). 'driftline-robotaxi'
//                      now builds the Waymo (the owner confirmed the name in writing); ?hwtaxi=driftline brings back
//                      the cast crew's Driftline model.
//   The shape matches wagmi/pursuit/cars.js buildChaseCar's ({ group, tilt, rims, hw, hl, roof, mass, kind, wheelR }), so
//   a pursuit can take one as a chase car (cars.js: buildChaseCar(kind, i, { model: 'hotel/<id>' })).
import { loadGLB } from '../../glb.js';
import { privateUrl, isPrivate } from '../private-files.js';
import { buildWaymo, waymoReady } from './waymo.js';

// what each car is (generic words only: no maker's or model's name anywhere a player sees)
export const HOTEL_CARS = Object.freeze({
  'doug-interceptor': { noun: 'police interceptor', label: 'Patrol Car', cls: 'cruiser', group: 'police', siren: true, mass: 1.95, phone: true, flash: true },
  'waymo': { noun: 'robotaxi', label: 'Waymo', cls: 'suv', group: 'taxi', lidar: true, mass: 2.1, proc: true },
  'doug-sedan': { noun: 'unmarked police sedan', label: 'Unmarked Car', cls: 'cruiser', group: 'police', siren: true, hidden: true, mass: 1.9 },
  'patrol-cruiser': { noun: 'patrol car', label: 'Patrol Car', cls: 'cruiser', group: 'police', siren: true, mass: 1.9 },
  'driftline-robotaxi': { noun: 'robotaxi', label: 'Driftline', cls: 'suv', group: 'taxi', lidar: true, mass: 2.1 },
  'mercer-sedan': { noun: 'unmarked sedan', label: 'Unmarked Car', cls: 'sedan', group: 'police', siren: true, hidden: true, mass: 1.7 },
  'gray-van': { noun: 'van', label: 'Van', cls: 'van', group: 'service', mass: 2.4 },
  'white-van': { noun: 'van', label: 'Van', cls: 'van', group: 'service', mass: 2.4 },
  'price-saloon': { noun: 'saloon', label: 'Saloon', cls: 'sedan', group: 'everyday', mass: 2.0 },
  'jake-hatch': { noun: 'hatchback', label: 'Hatchback', cls: 'compact-hatch', group: 'everyday', mass: 1.4 },
  // (Det. Doug's own car from Mission 10: a black late-70s two-door coupe lowrider on chrome wire wheels; the free hero build
  // the owner kept (30 Nov ~21:00), made by doug-coupe-build.py (hwcoupe), with a real -phone copy (14.3k tris); its feel is
  // doug-coupe-feel.js (FEELS['doug-coupe']) and its V8 voice wagmi/audio/coupe.js)
  'doug-coupe': { noun: 'coupe', label: 'Coupe', cls: 'coupe', group: 'everyday', mass: 1.8, phone: true },
});

// (an old name that now builds another car: the robotaxi is the Waymo unless ?hwtaxi=driftline)
const search = () => String(globalThis.location?.search || '');
export function hotelCarId(id) {
  if (id === 'driftline-robotaxi' && !/[?&]hwtaxi=driftline\b/.test(search())) return 'waymo';
  return id;
}
// (phones draw a car's phone copy where it has one: pack.js phoneBodies' rule, a coarse pointer and a short screen, on the
// phone or low tier; ?cars=phone|full, or ?bodies=phone|full, forces either)
export function phoneCars(g = globalThis) {
  const q = search(), f = /[?&]cars=(phone|full)\b/.exec(q) || /[?&]bodies=(phone|full)\b/.exec(q);
  if (f) return f[1] === 'phone';
  const mm = (x) => { try { return !!g.matchMedia?.(x).matches; } catch { return false; } };
  const short = Math.min(g.screen?.width || Infinity, g.screen?.height || Infinity);
  if (!(mm('(pointer: coarse)') && (short <= 500 || !mm('(any-pointer: fine)')))) return false;
  const tier = g.window?.NYC?.quality?.tier;
  return tier == null || tier === 'phone' || tier === 'low';
}
// (a purchased car, the interceptor, is in no public repository: private-files.js serves it from the world's origin)
const carFile = (id, lod = 0, phone = false) => `vehicles/hotel-week/${id}${lod ? `-lod${lod}` : phone ? '-phone' : ''}.glb`;
export const hotelCarUrl = (id, lod = 0, phone = false) => privateUrl(carFile(id, lod, phone), new URL(`../../../assets/${carFile(id, lod, phone)}`, import.meta.url).href);
// (a purchased car whose file is not served (a page with no sealed world, or a site that has not got it yet): Det. Doug's
// own built sedan in its place, so the story still has his car)
const STAND_IN = { 'doug-interceptor': 'doug-sedan' };

const loaded = new Map(); // `${id}:${lod}` -> gltf (or, for a car built at run time, true once the city's parts are there)
const key = (id, lod) => `${id}:${lod | 0}`;
const PROC = { ready: true };
// (the city's lofted bodies come with the SF city's scripts; a car built from them waits for them, at most 20 s)
function cityParts() {
  return new Promise((res, rej) => {
    const t0 = Date.now(), tick = () => { if (waymoReady()) res(PROC); else if (Date.now() - t0 > 20000) rej(new Error('the city has no lofted car bodies (not San Francisco?)')); else setTimeout(tick, 100); };
    tick();
  });
}

export function preloadHotelCars(ids = Object.keys(HOTEL_CARS), { lod = 0 } = {}) {
  return Promise.all([].concat(ids).map((id0) => {
    const id = hotelCarId(id0);
    if (!HOTEL_CARS[id]) return Promise.reject(new Error('no Hotel Week car ' + id0));
    const k = key(id, lod);
    if (loaded.has(k)) return loaded.get(k);
    if (HOTEL_CARS[id].proc) return cityParts().then((g) => { loaded.set(k, g); if (id0 !== id) loaded.set(key(id0, lod), g); return g; });
    const phone = !lod && HOTEL_CARS[id].phone && phoneCars();
    const alt = STAND_IN[id] && isPrivate(carFile(id, lod, phone)) ? STAND_IN[id] : null;
    const get = loadGLB(hotelCarUrl(id, lod, phone)).catch((e) => { if (!alt) throw e; console.warn('[storyrun] hotel car', id, e && e.message, '- drawn as', alt); return loadGLB(hotelCarUrl(alt, lod, phone && !!HOTEL_CARS[alt]?.phone)); });
    return get.then((g) => { loaded.set(k, g); if (id0 !== id) loaded.set(key(id0, lod), g); return g; });
  }));
}
export const hotelCarLoaded = (id, lod = 0) => loaded.has(key(hotelCarId(id), lod));

// (the beacons' strobe: red and blue in turn, each a double flash, ~1.4 Hz; one clock for every car so a convoy reads as
// one department)
const strobe = (t, phase) => { const c = (t * 1.4 + phase) % 1; return (c < 0.12 || (c > 0.2 && c < 0.32)) ? 1 : 0; };

export function buildHotelCar(THREE, id0, o = {}) {
  const id = hotelCarId(id0);
  const lod = o.lod | 0, gltf = loaded.get(key(id, lod));
  if (!gltf) return null;
  const meta = HOTEL_CARS[id];
  const group = new THREE.Group(); group.name = `hotel-car-${id}`;
  const tilt = new THREE.Group(); group.add(tilt);
  const src = meta.proc ? buildWaymo(THREE, globalThis.window.NYC, { lod, phone: phoneCars() }).group : gltf.scene.clone(true);
  tilt.add(src);
  const find = (n) => src.getObjectByName(n);
  const wheels = { FL: find('wheel_FL'), FR: find('wheel_FR'), BL: find('wheel_BL'), BR: find('wheel_BR') };
  if (Object.values(wheels).some((w) => !w)) throw new Error(`hotel car ${id}: expected 4 wheels`);
  // (each front wheel: a steer group at its hub holding the wheel, so steering (y) and spinning (x) do not mix)
  const steer = [];
  for (const k of ['FL', 'FR']) {
    const w = wheels[k], s = new THREE.Group(); s.name = `steer_${k}`; s.position.copy(w.position);
    w.parent.add(s); s.add(w); w.position.set(0, 0, 0); steer.push(s);
  }
  // (its own copies of the beacon materials, so one car's siren never lights another's)
  const beacons = { red: find('beacon_red') || null, blue: find('beacon_blue') || null };
  for (const b of Object.values(beacons)) if (b && b.material) { b.material = b.material.clone(); b.userData.base = b.material.emissiveIntensity ?? 1; }
  // (a marked car's headlamps flash with its siren: its own copy of the Headlight material)
  const heads = [];
  if (meta.flash) src.traverse((m) => { if (m.isMesh && m.material?.name === 'Headlight') { m.material = heads[0]?.material || m.material.clone(); if (!heads.length) heads.push(m); m.userData.headBase = m.material.emissiveIntensity ?? 1; } });
  const headMat = heads[0]?.material || null, headBase = headMat ? (headMat.emissiveIntensity ?? 1) : 0;
  const lidar = find('lidar_spin') || null;
  const seats = { driver: find('seat_driver') || null, passenger: find('seat_passenger') || null, rear: find('seat_rear') || null };
  src.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // (its size, measured, not assumed)
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3());
  // (the width is the body's: a runtime-built car's sensor pods and mirrors stand out past it, and the ride's corner lamps
  // and a chase's side-swipes go by hw)
  if (meta.proc) { const b = src.getObjectByName('body'); if (b) size.x = new THREE.Box3().setFromObject(b).getSize(new THREE.Vector3()).x; }
  const wbox = new THREE.Box3().setFromObject(wheels.FL);
  const car = {
    id, meta, group, tilt, wheels, steer, beacons, lidar, seats,
    rims: [wheels.FL, wheels.FR, wheels.BL, wheels.BR],
    hw: size.x / 2, hl: Math.max(box.max.z, -box.min.z), roof: box.max.y, wheelR: (wbox.max.y - wbox.min.y) / 2,
    kind: meta.group === 'police' ? 'police' : 'plain', mass: meta.mass, model: `hotel/${id}`, phone: !!(meta.phone && !lod && phoneCars()),
    siren: !!o.siren, spin: 0, t: 0,
    setSiren(on) { car.siren = !!on; if (!on) { for (const b of Object.values(beacons)) if (b) b.material.emissiveIntensity = 0; if (headMat) headMat.emissiveIntensity = headBase; } },
    setSteer(a) { for (const s of steer) s.rotation.y = a; },
    // dt in seconds, speed in m/s (the wheels' turn; the lidar and the beacons run on their own clock)
    update(dt, speed = 0) { car._driven = true; step(dt, speed); },
  };
  function step(dt, speed) {
      car.t += dt; car.spin += (speed * dt) / Math.max(0.2, car.wheelR);
      for (const r of car.rims) r.rotation.x = car.spin;
      if (lidar) lidar.rotation.y += dt * 2 * Math.PI * 1.6;
      if (beacons.red || beacons.blue) {
        const on = car.siren;
        if (beacons.red) beacons.red.material.emissiveIntensity = on ? beacons.red.userData.base * strobe(car.t, 0) : 0;
        if (beacons.blue) beacons.blue.material.emissiveIntensity = on ? beacons.blue.userData.base * strobe(car.t, 0.5) : 0;
        // (the headlamps flash with it, ~2.5 Hz, never fully dark)
        if (headMat && on) headMat.emissiveIntensity = headBase * (((car.t * 2.5) % 1) < 0.5 ? 1.6 : 0.3);
      }
  }
  // (a car nobody updates still shows its life: the lidar turns and the siren strobes as it is drawn)
  // (onBeforeRender runs on meshes only: the Waymo's lidar is a group of two)
  const tick = (lidar && (lidar.isMesh ? lidar : lidar.getObjectByProperty('isMesh', true))) || beacons.red;
  if (tick && !o.manual) {
    let last = 0;
    tick.onBeforeRender = () => { const now = performance.now() / 1000; const dt = last ? Math.min(0.1, now - last) : 0; last = now; if (!car._driven) step(dt, 0); };
  }
  car.setSiren(car.siren);
  group.userData.hotel = { id, lod, phone: car.phone || (!!meta.proc && phoneCars()) };
  return car;
}
