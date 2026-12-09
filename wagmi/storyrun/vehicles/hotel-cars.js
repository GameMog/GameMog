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
  // (Goonstown, the owner 2 Dec: the supercar Jensen Wong hands Jake in Act III, Jensen Return's Tensore (wagmi/storyrun/
  // wedge.js: the CC BY 4.0 body, every badge taken out) in purple; its tail lettering left off. Built at run time from
  // the wedge's own model, not a file of this folder)
  // (Goonstown, the owner 2 Dec: "Jake's car is the Oaktown coupe in matte black, replacing the current Monte Carlo": Oaktown's
  // Blackout (gamemog.com/g/oaktown), a matte black 1970 fastback built at run time from its vehicle sheet
  // (vehicles/build-vehicle.js), no file and no badge. Det. Doug's coupe from Mission 10 and Jake's own car)
  'blackout': { noun: 'coupe', label: 'Coupe', cls: 'coupe', group: 'everyday', mass: 1.65, sheet: {
    v: 1, id: 'hotel.blackout', label: 'The Blackout', noun: 'coupe', family: 'car4', class: 'muscle', era: 1970, condition: 'daily',
    proportions: { length: 0.2, rideHeight: -0.2, wheelSize: 0.2, bonnet: 0.5 },
    body: { rear: 'fastback', doors: 2, roof: 'fixed', crease: 'muscle-hips', hood: 'scoop', aero: 'ducktail', trim: 'black' },
    face: { lamps: 'round-pair', grille: 'horizontal-bars', bumper: 'chrome-blade', fog: false }, tail: { lamps: 'bars', exhaust: 'twin', plate: 'bumper' },
    paint: { base: '#141414', finish: 'matte', stripes: 'none', livery: null }, wheels: { style: 'five-spoke', finish: 'black', tyre: 'low-profile' },
    interior: { seat: '#3A2A1E', material: 'leather', dash: 'analog', wheel: 'three-spoke' }, props: [], sound: { engine: 'v8-cammed', character: 0.8, gears: 4 },
    handling: { pace: 0.3, pull: 0.5, grip: -0.2, weight: 0.3, turnIn: -0.1, brakes: -0.2, character: 'tail-happy' }, abilities: ['boost'], plate: 'BLKOUT' } },
  // (Goonstown, the owner 2 Dec: the Goon Squad's chase car, a dark variant of Low Sun's coupe (Lovis Odin, used with the
  // author's permission; not MIT): matte charcoal, blacked-out trim, near-black tinted glass, a steel push bar on the nose.
  // tools/vehicles/lowsun-goon.mjs makes goon-car.glb and its -phone copy (no cabin); for Phase C's chases)
  'goon-car': { noun: 'coupe', label: 'Coupe', cls: 'coupe', group: 'everyday', mass: 1.75, phone: true },
  // (Goonstown Phase C: Lucy Navarro's company car, Mandi's car all of Act II: the owner's "Mog City's Tesla-style car" (the
  // plan, 2 Dec), Mog City's own white electric car (wagmi/roadster.js, Dan's), built fresh as a story car: its satin white
  // and gloss black, its slim light line, its turbine wheels, the cyan burn of ALL ELECTRIC. No maker's name or badge)
  'mc-roadster': { noun: 'electric car', label: 'Car', cls: 'coupe', group: 'everyday', mass: 1.6, electric: true, roadster: true },
  'jensen-wedge': { noun: 'supercar', label: 'Supercar', cls: 'coupe', group: 'everyday', mass: 1.6, wedge: { paint: '#5E1FA6', plate: 'MEGA 1', premium: true } },
  // (C3.2, the owner: Det. Doug's car is a replica of Jake's Oaktown coupe made ALL black, gloss where Jake's is matte, so
  // the two read apart: the body, trim, wheels and the glass's tint black, no livery, no POLICE, nothing on the roof. It
  // replaces the boxy patrol interceptor as his car everywhere (hw-world CAR_OF doug-car and doug-coupe))
  'doug-black': { noun: 'coupe', label: 'Coupe', cls: 'coupe', group: 'everyday', mass: 1.7, fleet: 'muscle69', coat: 0.1, sheet: {
    v: 1, id: 'hotel.doug-black', label: 'The Blackout', noun: 'coupe', family: 'car4', class: 'muscle', era: 1970, condition: 'daily',
    proportions: { length: 0.2, rideHeight: -0.2, wheelSize: 0.2, bonnet: 0.5 },
    body: { rear: 'fastback', doors: 2, roof: 'fixed', crease: 'muscle-hips', hood: 'scoop', aero: 'ducktail', trim: 'black' },
    face: { lamps: 'round-pair', grille: 'horizontal-bars', bumper: 'body', fog: false }, tail: { lamps: 'bars', exhaust: 'twin', plate: 'bumper' },
    paint: { base: '#0A0A0B', finish: 'gloss', stripes: 'none', livery: null }, wheels: { style: 'five-spoke', finish: 'black', tyre: 'low-profile' },
    interior: { seat: '#141414', material: 'leather', dash: 'analog', wheel: 'three-spoke' }, props: [], sound: { engine: 'v8-cammed', character: 0.8, gears: 4 },
    handling: { pace: 0.3, pull: 0.5, grip: -0.1, weight: 0.35, turnIn: -0.1, brakes: -0.1, character: 'planted' }, abilities: ['boost'], plate: 'DD 1' } },
  // (Goonstown V2.1, the rampage: the Goon Squad's KASTELL, the badge-free black off-roader (gwagon.js, Mog City's own
  // model), as a story car the pursuit drives: its hero pass (push bar, run-flats, damage states, the shooter window) is
  // ../kastell.js. Built at run time from the model, not a file of this folder)
  'kastell': { noun: 'off-roader', label: 'Kastell', cls: 'suv', group: 'everyday', mass: 2.6, gwagon: true },
  // (Goonstown V2.1, the owner's amendment 3 (3 Dec): when the crew crash the Kastell they ditch it for an Oaktown coupe in
  // BLUE, the Oaktown model's on-screen debut (before Jake's matte black and Doug's gloss black): the Blackout's sheet in a
  // deep gloss blue, its own plate)
  'goon-blue': { noun: 'coupe', label: 'Coupe', cls: 'coupe', group: 'everyday', mass: 1.65, fleet: 'muscle69', sheet: {
    v: 1, id: 'hotel.goon-blue', label: 'The Blue Coupe', noun: 'coupe', family: 'car4', class: 'muscle', era: 1970, condition: 'daily',
    proportions: { length: 0.2, rideHeight: -0.2, wheelSize: 0.2, bonnet: 0.5 },
    body: { rear: 'fastback', doors: 2, roof: 'fixed', crease: 'muscle-hips', hood: 'scoop', aero: 'ducktail', trim: 'black' },
    face: { lamps: 'round-pair', grille: 'horizontal-bars', bumper: 'chrome-blade', fog: false }, tail: { lamps: 'bars', exhaust: 'twin', plate: 'bumper' },
    paint: { base: '#0F2E8A', finish: 'gloss', stripes: 'none', livery: null }, wheels: { style: 'five-spoke', finish: 'black', tyre: 'low-profile' },
    interior: { seat: '#141414', material: 'leather', dash: 'analog', wheel: 'three-spoke' }, props: [], sound: { engine: 'v8-cammed', character: 0.8, gears: 4 },
    handling: { pace: 0.3, pull: 0.5, grip: -0.2, weight: 0.3, turnIn: -0.1, brakes: -0.2, character: 'tail-happy' }, abilities: ['boost'], plate: 'GN 2X' } },
  // (Goonstown Act II, R4 "The Ironbay Hijack": an armoured cash truck, IRONBAY ARMORED (an invented company), a high-roof box
  // van in a security livery, steel grey over a dark green, a bull bar; the crew drive off in it with the Kastell as escort)
  'ironbay': { noun: 'armoured truck', label: 'Armoured Truck', cls: 'van', group: 'service', mass: 4.2, sheet: {
    v: 1, id: 'hotel.ironbay', label: 'Ironbay Armored', noun: 'truck', family: 'car4', class: 'van', era: 2015, condition: 'tired',
    body: { rear: 'box', doors: 2, roof: 'high', trim: 'black' },
    face: { lamps: 'square', grille: 'horizontal-bars', bumper: 'bull-bar', fog: true },
    paint: { base: '#8C918C', finish: 'satin', second: '#25362C', split: 'lower', stripes: 'none', livery: { kind: 'security', text: 'IRONBAY ARMORED', number: 'IB27' } },
    sound: { engine: 'diesel', character: 0.3 } } },
  // (Goonstown Act II: the WOMEN'S WHITE CAR (the crew's two-car signature with the black Kastell). ACT2-STAGING-NOTES 5: it
  // must not read like Mandi's white MEGA 7: a long, low white estate with blacked-out glass, a cold white LED bar across
  // the front, near-silent (electric); no badge)
  'white-car': { noun: 'estate', label: 'White Estate', cls: 'wagon', group: 'everyday', mass: 1.8, electric: true, sheet: {
    v: 1, id: 'hotel.white-car', label: 'The White Car', noun: 'wagon', family: 'car4', class: 'wagon', era: 2022, condition: 'showroom',
    proportions: { length: 0.4, rideHeight: -0.4 },
    body: { rear: 'wagon', doors: 4, roof: 'fixed', trim: 'black' },
    face: { lamps: 'slim-led', grille: 'closed-ev', bumper: 'body', fog: false },
    paint: { base: '#F4F4F1', finish: 'gloss', stripes: 'none', livery: null }, wheels: { style: 'five-spoke', finish: 'black', tyre: 'low-profile' },
    sound: { engine: 'ev', character: -0.8 }, abilities: ['boost'], plate: 'WH1TE' } },
});

// (an old name that now builds another car: the robotaxi is the Waymo unless ?hwtaxi=driftline)
const search = () => String(globalThis.location?.search || '');
export function hotelCarId(id) {
  if (id === 'driftline-robotaxi' && !/[?&]hwtaxi=driftline\b/.test(search())) return 'waymo';
  if (TINTED[id]) return TINTED[id][0];
  return id;
}
// (Goonstown C3: Jay's crew, the women in white, in the Goon car's body painted a pearl white: a tinted copy, its own
// paint material, nothing else of the model changed)
const TINTED = { 'crew-car': ['goon-car', '#E9E7E2'] };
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
    if (HOTEL_CARS[id].roadster) { const p = import('../../roadster.js').then((m) => { ROADSTER_BUILD.fn = m.buildRoadster; loaded.set(k, PROC); return PROC; }); loaded.set(k, p); return p; }
    // (C4.3: a sheet car naming a fleet model (fleet: 'muscle69', Oaktown's Blackout) loads that model and its builder too;
    // if either fails it is built from its sheet as before)
    // (C4.4: the town fleet's loader may not be installed yet when a mission opens on a ride: waited for, up to 8 s, so the
    // car is never built on its old sheet body for want of it)
    if (HOTEL_CARS[id].sheet) { const fl = HOTEL_CARS[id].fleet;
      const fleetReady = () => new Promise((res) => { const t0 = performance.now(); const go = () => { const F = globalThis.window?.NYC?.Fleet; if (F || performance.now() - t0 > 8000) res(F || null); else setTimeout(go, 100); }; go(); });
      const p = Promise.all([import('./build-vehicle.js'), fl ? fleetReady().then((F) => (F ? Promise.all([import('../../fleet-car.js'), F.load(fl)]).then(([m]) => { FLEET_BUILD.fn = m.buildFleetCar; }) : null)).catch((e) => console.warn('[storyrun] fleet car', fl, e)) : null])
        .then(([m]) => { SHEET_BUILD.fn = m.buildVehicle; loaded.set(k, PROC); return PROC; }); loaded.set(k, p); return p; }
    if (HOTEL_CARS[id].wedge) { const p = wedgeFill(id).then(() => { loaded.set(k, PROC); return PROC; }); loaded.set(k, p); return p; }
    // (V2.1: the Kastell, built whole by ../kastell.js (a GLB and its finish), a few kept ahead as the wedges are)
    if (HOTEL_CARS[id].gwagon) { const THREE = globalThis.window?.NYC?.THREE; const p = import('../kastell.js').then((m) => { KASTELL_BUILD.m = m; return m.fillKastell(THREE, 2); }).then(() => { loaded.set(k, PROC); return PROC; }); loaded.set(k, p); return p; }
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

// (the wedge-bodied cars: each one built whole by wedge.js (async), so a few are kept built ahead; buildHotelCar takes one
// and starts the next)
const WEDGES = new Map(); // id -> { pool: [rs], filling: Promise | null }
function wedgeFill(id, n = 2) {
  const W = WEDGES.get(id) || { pool: [], filling: null }; WEDGES.set(id, W);
  if (W.filling) return W.filling;
  const THREE = globalThis.window?.NYC?.THREE;
  if (!THREE) return Promise.reject(new Error('no three.js for the wedge'));
  W.filling = (async () => {
    const { buildWedge } = await import('../wedge.js');
    while (W.pool.length < n) {
      const rs = await buildWedge(THREE, { ...HOTEL_CARS[id].wedge });
      // (no lettering on its tail: the owner, "no badges")
      rs.group.traverse((m) => { const P = m.isMesh && m.geometry?.parameters; if (P && Math.abs(P.width - 0.36) < 1e-3 && Math.abs(P.height - 0.045) < 1e-3) m.visible = false; });
      W.pool.push(rs);
    }
  })().finally(() => { W.filling = null; });
  return W.filling;
}
// (V2.1: the Kastell's builder, ../kastell.js, once loaded)
const KASTELL_BUILD = { m: null };
// (C5.5.2: the MEGA 7's own street in its clear coat: a dark sky, a row of warm lamps and cool signs along the horizon, tall
// lit shop fronts between them, a wet dark road with a lamp glint; no overhead softboxes, no bright sky: highlights, not glow)
let STREET_ENV = null;
function streetEnv(THREE) {
  if (STREET_ENV) return STREET_ENV;
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#2C3038'); gr.addColorStop(0.42, '#3A3E46'); gr.addColorStop(0.5, '#1C1C20'); gr.addColorStop(0.56, '#0A0A0C'); gr.addColorStop(1, '#030304');
  x.fillStyle = gr; x.fillRect(0, 0, W, H);
  const soft = (b, f) => { x.save(); x.filter = `blur(${b}px)`; f(); x.restore(); };
  soft(3, () => { for (let i = 0; i < 18; i++) { const u = (i * 0.0557 + 0.021) % 1; x.fillStyle = i % 4 === 1 ? '#3A3428' : '#2A2620'; x.fillRect(u * W, 170 + (i % 3) * 14, 26 + (i % 4) * 10, 80); } });
  soft(2, () => { for (let i = 0; i < 30; i++) { const u = (i * 0.0337 + 0.007) % 1; x.fillStyle = i % 3 ? '#FFD8A0' : '#D8EEFF'; x.fillRect(u * W, 226 + (i % 4) * 4, 6 + (i % 3) * 4, 5); } });
  soft(6, () => { x.fillStyle = 'rgba(255,200,140,0.18)'; x.fillRect(0, 290, W, 14); });
  const t = new THREE.CanvasTexture(cv); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  STREET_ENV = t; return t;
}
// (Mog City's own car as a story car (mc-roadster): its seats on its anchor, its wheels by corner, its own update)
const ROADSTER_BUILD = { fn: null };
function roadsterCar(THREE, id, meta) {
  if (!ROADSTER_BUILD.fn) return null;
  const r = ROADSTER_BUILD.fn(THREE, { plate: meta.plate || 'MEGA 7' });
  try { r.setElectric?.(true); } catch {}
  // (C5.5.2, the owner: "when you remove glow, add contrast, for hypercar, supercar": the MEGA 7's white a touch off pure white,
  // a harder, glassier clearcoat (crisper highlights of the street), its black lower body and underside darker and glossier,
  // and no lift from the hero light: lit by the scene, its shape read by its shadows. ?carpaint=c54 / c53: as C5.5.1)
  if (!/[?&]carpaint=(c53|c54)\b/.test(globalThis.location?.search || '')) { const seen = new Set(); r.group.traverse((m) => { if (!m.isMesh) return; for (const x of [].concat(m.material || [])) { if (!x || seen.has(x)) continue; seen.add(x);
    const c = x.color ? x.color.getHSL({}) : null, white = c && c.l > 0.8 && c.s < 0.15 && !x.transparent && !(x.emissiveIntensity > 0 && x.emissive && x.emissive.getHex());
    if (white && x.isMeshPhysicalNodeMaterial) { x.color.multiplyScalar(0.9); x.roughness = Math.min(x.roughness ?? 0.36, 0.24); x.clearcoat = 1; x.clearcoatRoughness = 0.03; x.metalness = Math.max(x.metalness ?? 0.3, 0.32); x.userData = { ...x.userData, noLift: true }; x.needsUpdate = true; }
    else if (c && c.l < 0.06 && !x.transparent && x.isMeshPhysicalNodeMaterial) { x.color.multiplyScalar(0.7); x.userData = { ...x.userData, noLift: true }; x.needsUpdate = true; } } }); }
  // (C5.5.2 round 2, the coordinator: the first pass read too little at chase-cam size. By the roadster's own materials: its
  // sills and black lower body near black and glassy, the wheel wells and the under parts a matte black that drinks the light,
  // the white left as the first pass made it (a private env, less metal or a sharper coat all greyed it at night: its white
  // comes from the city's night sky blurred in its coat, work/c552/cars3-6), and
  // a street of its own in the black gloss only: a dark night street's
  // lamps and signs along the horizon and a wet road's glint, no overhead softboxes (C5.4's studio env read as glow), its
  // strength by the night (the sky does more by day). The tail bar crisper: its core brighter, the lens round it dimmer.
  // ?carpaint=c552a: the first pass only)
  const RM = r.materials;
  if (RM && !/[?&]carpaint=(c53|c54|c552a)\b/.test(globalThis.location?.search || '')) {
    const env = streetEnv(THREE), dark = (m, hex, o2) => { if (!m) return; m.color?.set(hex); Object.assign(m, o2); m.userData = { ...m.userData, noLift: true, noSheen: true }; m.needsUpdate = true; };
    dark(RM.lower, '#040506', { metalness: 0.3, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 1.5 });
    dark(RM.under, '#020203', { metalness: 0, roughness: 0.95 });
    dark(RM.trim, '#050608', {});
    dark(RM.spoke, '#060709', { envMap: env, envMapIntensity: 1.2 });
    if (RM.tail) { RM.tail.emissiveIntensity = 0.5; RM.tail.needsUpdate = true; }
    if (RM.tailCore) { RM.tailCore.emissiveIntensity = 3.2; RM.tailCore.needsUpdate = true; }
    const nightOf = () => { const u = globalThis.window?.NYC?.cityUniforms?.uInteriorGlow; const n = u ? Math.min(1, Math.max(0, (u.value - 0.6) / 0.55)) : 0; return n * n * (3 - 2 * n); };
    let last = -1; const L0 = RM.lower;
    if (L0) L0.onBeforeRender = function () { const n = nightOf(); if (Math.abs(n - last) < 0.02) return; last = n; L0.envMapIntensity = 1.7 - 0.5 * n; };
  }
  const group = new THREE.Group(); group.name = `hotel-car-${id}`;
  const tilt = new THREE.Group(); group.add(tilt); tilt.add(r.group);
  r.group.traverse((m) => { if (m.isMesh) { m.castShadow = !m.material?.transparent; m.receiveShadow = true; } if (m.isSprite) m.raycast = () => {}; });
  const mk = (n, at) => { const o = new THREE.Object3D(); o.name = n; o.position.set(...at); (r.anchor || r.group).add(o); return o; };
  const hip = r.seat?.hip || [0.36, 0.35, -0.2], driver = mk('seat_driver', hip), passenger = mk('seat_passenger', [-hip[0], hip[1], hip[2]]);
  const byCorner = {}; for (const w of r.wheels) byCorner[(w.front ? 'F' : 'B') + (w.W.position.x > 0 ? 'L' : 'R')] = w.W;
  let steer = 0;
  const car = {
    id, meta, group, tilt, wheels: byCorner, steer: r.wheels.filter((w) => w.front).map((w) => w.W), beacons: { red: null, blue: null }, lidar: null,
    seats: { driver, passenger, rear: null }, rims: r.wheels.map((w) => w.W),
    hw: (r.width || 2) / 2, hl: (r.length || 4.6) / 2, roof: r.height || 1.16, wheelR: r.wheels[0]?.r || 0.36,
    kind: 'plain', mass: meta.mass, model: `hotel/${id}`, phone: false, siren: false, rs: r,
    setSiren() {}, setSteer(a) { steer = -a / 0.55; },
    update(dt, speed = 0) { try { r.update(dt, speed, steer); } catch {} },
  };
  group.userData.hotel = { id, lod: 0, phone: false };
  return car;
}
// (a car built from a vehicle sheet: the Blackout)
const SHEET_BUILD = { fn: null }, FLEET_BUILD = { fn: null };
function sheetCar(THREE, id, meta) {
  if (!SHEET_BUILD.fn) return null;
  // (C4.3, the owner 5 Dec: the Oaktown car IDENTICAL: a sheet naming a fleet model wears it (wagmi/fleet-car.js, the
  // sheet's paint, lamps and sound on the realistic body), once loaded; its own Story Kit body otherwise)
  let v = null;
  if (meta.fleet && FLEET_BUILD.fn && globalThis.window?.NYC?.Fleet?.get?.(meta.fleet)) try { v = FLEET_BUILD.fn(THREE, { ...meta.sheet, fleet: meta.fleet }); if (Number.isFinite(meta.coat)) v.fleetCar?.uniforms?.setCoat?.(meta.coat); } catch (e) { console.warn('[storyrun] fleet car', id, e); v = null; }
  if (!v) v = SHEET_BUILD.fn(THREE, meta.sheet);
  const group = new THREE.Group(); group.name = `hotel-car-${id}`;
  const tilt = new THREE.Group(); group.add(tilt); tilt.add(v.group);
  v.group.traverse((m) => { if (m.isMesh) { m.castShadow = !m.material?.transparent; m.receiveShadow = true; } });
  // (matte: the paint's clear coat off and its roughness up, so it drinks the light: the owner, "matte black")
  v.group.traverse((m) => { if (!m.isMesh) return; for (const mat of [].concat(m.material)) if (mat && !mat.userData.matte && mat.color && mat.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.08 && (mat.clearcoat ?? 0) > 0.2) { mat.clearcoat = 0.05; mat.roughness = Math.max(mat.roughness ?? 0.5, 0.78); mat.userData.matte = true; } });
  const mk = (n, at) => { const o = new THREE.Object3D(); o.name = n; o.position.set(...at); v.anchor.add(o); return o; };
  const hip = v.seat.hip, driver = mk('seat_driver', hip), passenger = mk('seat_passenger', [-hip[0], hip[1], hip[2]]);
  const byCorner = {}; v.wheels.forEach((w, i) => { byCorner[['FL', 'FR', 'BL', 'BR'][i]] = w.W; });
  let steer = 0;
  const car = {
    id, meta, group, tilt, wheels: byCorner, steer: v.wheels.filter((w) => w.front).map((w) => w.W), beacons: { red: null, blue: null }, lidar: null,
    seats: { driver, passenger, rear: null }, rims: v.wheels.map((w) => w.W),
    hw: v.width / 2, hl: v.length / 2, roof: v.height, wheelR: v.wheels[0]?.r || 0.34,
    kind: 'plain', mass: meta.mass, model: `hotel/${id}`, phone: false, siren: false, rs: v,
    setSiren() {}, setSteer(a) { steer = -a / 0.55; },
    update(dt, speed = 0) { v.update(dt, speed, steer); },
  };
  group.userData.hotel = { id, lod: 0, phone: false };
  return car;
}
function wedgeCar(THREE, id, meta, o) {
  const W = WEDGES.get(id), rs = W?.pool.shift();
  wedgeFill(id).catch((e) => console.warn('[storyrun] wedge', e));
  if (!rs) return null;
  const group = new THREE.Group(); group.name = `hotel-car-${id}`;
  const tilt = new THREE.Group(); group.add(tilt); tilt.add(rs.group);
  rs.group.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // (its boost flame's sprites never answer a ray, and are not drawn on a story car (a white disc at its nose in a set): a set's lens tests (lensguard, framing) cast at the whole scene with no
  // camera on the ray, and a sprite throws there)
  rs.group.traverse((m) => { if (m.isSprite) { m.raycast = () => {}; m.visible = false; } if (m.userData?.len != null) m.visible = false; });
  // (the source model's round daylight discs, a white blob on each wing in the dark: off on the story car)
  rs.group.traverse((m) => { if (m.isMesh && /^Daylight/.test(m.name)) m.visible = false; });
  // (Goonstown B1, traced: the two round discs on the nose are the source model's 'Sphere' pair (body_Sphere, two ~11 cm
  // balls at the nose's lower corners, x +-0.82 m, z 2.0 m, under wedge.js's dark clearcoat 'sensor' finish, whose
  // highlight read as a lit lamp disc at night): off on the story car)
  rs.group.traverse((m) => { if (m.isMesh && /(^|_)Sphere$/.test(m.name)) m.visible = false; });
  // (r59, the lead on the climax: its headlamps' glow at a quarter (its own copy of the material): standing parked by the
  // men in a cutscene they bloomed into a white wall; the beams a drive casts are lights of their own, hw-drive.js)
  rs.group.traverse((m) => { if (m.isMesh && /^body_Headlight_light/.test(m.name) && m.material?.emissive) { m.material = m.material.clone(); m.material.emissiveIntensity *= 0.25; } });
  // (the base GT's round headlamps, which showed through as a white disc on the wedge's nose: off)
  // (r59: taken out of the car altogether, not only hidden: a set that bakes its still pieces drew them from its own root)
  { const lamps = []; rs.group.traverse((m) => { const P = m.isMesh && m.geometry?.type === 'TorusGeometry' && m.geometry.parameters; if (P && Math.abs(P.radius - 0.1) < 1e-3 && m.parent && m.parent !== rs.ext && !lamps.includes(m.parent)) lamps.push(m.parent); });
    for (const L of lamps) L.removeFromParent(); }
  // (the driver's hip, a mark in the anchor's frame as gt.js keeps it)
  const driver = new THREE.Object3D(); driver.name = 'seat_driver'; if (rs.anchor && rs.seat?.hip) { driver.position.set(...rs.seat.hip); rs.anchor.add(driver); }
  const byCorner = {}; rs.wheels.forEach((w, i) => { byCorner[['FL', 'FR', 'BL', 'BR'][i]] = w.W; });
  let steer = 0;
  const car = {
    id, meta, group, tilt, wheels: byCorner, steer: rs.wheels.filter((w) => w.front).map((w) => w.W), beacons: { red: null, blue: null }, lidar: null,
    seats: { driver, passenger: null, rear: null }, rims: rs.wheels.map((w) => w.W),
    hw: (rs.body?.hx ?? rs.width / 2), hl: Math.max(rs.body?.z1 ?? rs.length / 2, -(rs.body?.z0 ?? -rs.length / 2)), roof: rs.height, wheelR: rs.wheels[0]?.r || 0.36,
    kind: 'plain', mass: meta.mass, model: `hotel/${id}`, phone: false, siren: false, rs,
    setSiren() {}, setSteer(a) { steer = -a / 0.55; },
    update(dt, speed = 0) { rs.update(dt, speed, steer); },
  };
  group.userData.hotel = { id, lod: 0, phone: false };
  return car;
}

export function buildHotelCar(THREE, id0, o = {}) {
  const car = buildHotelCar0(THREE, id0, o), T = TINTED[id0];
  if (car && T && car.group) car.group.traverse((m) => { if (!m.isMesh) return; const one = (x) => (x && /^(paint|black)$/i.test(x.name || '') ? Object.assign(x.clone(), { name: x.name }) : x); m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); for (const x of [].concat(m.material)) if (x && /^(paint|black)$/i.test(x.name || '') && x.color) { x.color.set(T[1]); if ('roughness' in x) x.roughness = Math.min(x.roughness ?? 0.4, 0.35); } });
  return car;
}
function buildHotelCar0(THREE, id0, o = {}) {
  const id = hotelCarId(id0);
  const lod = o.lod | 0, gltf = loaded.get(key(id, lod));
  if (!gltf) return null;
  const meta = HOTEL_CARS[id];
  if (meta.wedge) return wedgeCar(THREE, id, meta, o);
  if (meta.gwagon) return KASTELL_BUILD.m ? KASTELL_BUILD.m.kastellCar(THREE, id, meta) : null;
  if (meta.roadster) return roadsterCar(THREE, id, meta);
  if (meta.sheet) return sheetCar(THREE, id, meta);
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
  // (C5.5.2, the owner: "police car in Act III has too much glow" and "when you remove glow, add contrast": a police car's
  // beacons and flashing headlamps at about half (they lit the white body into a bloom halo), its white paint and livery off
  // pure white (x0.9, so the city's key models it and bloom leaves it), a harder clearcoat, its black trim and lower parts
  // darker; the hero light's night key and edge sheen kept (without them it went black: round 2). ?copfinish=0: as C5.5.1)
  if (meta.group === 'police' && !/[?&]copfinish=0\b/.test(globalThis.location?.search || '')) {
    for (const b of Object.values(beacons)) if (b?.userData) b.userData.base = (b.userData.base ?? 1) * 0.5;
    for (const h of heads) if (h.material) { h.material.emissiveIntensity = (h.userData.headBase ?? 1) * 0.55; h.userData.headBase = h.material.emissiveIntensity; }
    const done = new Set();
    src.traverse((m) => { if (!m.isMesh) return; const mats = [].concat(m.material || []); m.material = Array.isArray(m.material) ? mats.map((x) => fin(x)) : fin(m.material); });
    function fin(x) { if (!x || done.has(x)) return x; const n = x.name || ''; if (!/^(Paint|Livery|Trim|Wheel|Chrome)/.test(n)) return x; const c = x.clone(); done.add(c);
      if (/^(Paint|Livery)/.test(n)) { c.color?.multiplyScalar(0.9); c.roughness = Math.min(c.roughness ?? 0.3, 0.2); if ('clearcoat' in c) { c.clearcoat = 1; c.clearcoatRoughness = 0.05; } }
      if (/^Trim/.test(n)) { c.color?.multiplyScalar(0.6); }
      if (/^Wheel/.test(n)) { c.color?.multiplyScalar(0.8); }
      if (c.emissive && !/^(Beacon|Screen)/.test(n)) c.emissive.set('#000000');
      // (round 2: NOT noLift: without herolight's night key and its edge sheen the car went black at night, its shape lost and
      // its POLICE lettering lit blue by the bar (C3.1's very note; work/c552/cars2-3). Both kept: the glow is the bar's and
      // the lamps' (halved above) and the paint's pure white (toned above), not the key)
      c.userData = { ...c.userData }; c.needsUpdate = true; return c; }
  }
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
