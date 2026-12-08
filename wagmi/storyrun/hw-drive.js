// Mog City story runner: Hotel Week's rides, DRIVEN. The owner, 30 Nov: "there should be no cutscenes with driving, it all
// should be main character like GTA moving around the city as Jake or taking control as Det. Doug ... playable as usual
// with boosts and the assets we bought"; "hopefully all views of Jake riding anywhere is gone replaced with our classic
// Mog City driving mechanics". So a `robotaxi` step (the Waymo) and a `ridealong` step (Det. Doug's car, or Ruiz's) put
// the player AT THE WHEEL of Mog City's own car: the same controller (js/controllers.js, js/drive-model.js), chase camera
// (js/cameras.js), boost and touch/gamepad controls (js/touch-controls.js) as free roam. The car wears the story's model
// (ride.js wearHotel: the Waymo, the purchased Interceptor from Mission 02, Doug's coupe from Mission 10, Ruiz's patrol
// car); the GPS draws the route on the top-left map through the ride's places, with the next turn at the top of the screen
// and a new route the moment he strays (mission/gps.js, turns.js; the route idea is Slop San Francisco's, MIT); the ride's
// talk and the Waymo's voice play as he drives (the lines that announce the arrival wait for the last 70 m); arriving
// ends the step. There is no passenger, cabin or back-seat camera any more.
//   - The Waymo: Jake drives it himself (his own driver's seat moved onto the model's).
//   - A ride with a driver (Doug, Ruiz): the player takes control as that driver: the driver's body at the wheel, Jake's
//     double in the passenger seat, the hero's own seated body hidden; the camera is the car's chase camera behind it.
//   - A chaser (Mission 08's escape from Mercer, Mission 12's run from Doug's last car): a real pursuer, the pursuit's own
//     car (wagmi/pursuit: it hunts him through the streets, rams, boxes him in); caught, the step fails with its `why`.
//     The robotaxi app (reroute, add a stop, lock the doors) does not work at the wheel and is dropped: the boost and the
//     streets are the fight now.
//   - Arriving: he stops at the kerb, the talk finishes, he gets out on the kerb side (unless `exit: false`). The car is
//     left as a parked story car (W.hwTaxi): the Waymo waits with its hazards on (Mission 02 dismisses it), Doug's car
//     drives off with him in it; a ride in the mission's own car (Missions 03-04: `vehicle: 'doug-car'`) leaves the car
//     itself at the kerb for the next drive.
//   - The test drive (?autopilot=1, or ?driveassist=1 for the rides alone, autopilot.js) steers it along the GPS route
//     and jumps the long legs; the player's default is manual.
//   createHwDrive(R) -> { robotaxi(d, t), ride(d, t), dismiss(d, t), state }
import * as THREE from 'three/webgpu';
import { BRAND, LINES, buildLamps, createRideAudio, seatIn, unseatFrom, dismissTaxi, seatsOf } from './robotaxi.js';
import { wearHotel, seatOnHotel } from './ride.js';
import { driveTune } from './vehicles/tune.js';
import { world } from '../world/index.js';
import { drive as driveMode, setDriveMode } from '../audio/drivemode.js';
import { driverObjective, legsOf, viaDone } from './robotaxi-law.js';
import { createGunner } from './gunner.js';
import { createHydeJump } from './hyde-jump.js';
import { markOf, nearestRoad, safetyOn, createSafety, createProximity, startFoghorn, noBoard, installCss, guardLabels, newsCard } from './hw-drive-s4.js';
export { driverObjective, legsOf, viaDone };

const TAXI_MODEL = 'driftline-robotaxi';
// (C3.2: a paced world's drive with nothing said this long is cut to its kerb: drive() quietTick)
export const QUIET_CUT = 5;
// Boost as usual (the owner: "playable as usual with boosts"): a worn class with none (a crossover, a cruiser, Jake's
// hatch) is given Mog City's push. Also the runner's own drive and tail steps in Hotel Week (Mission 04's tail, 14's drives).
export function boostFor(car) {
  if (!car || !car.noBoost) return;
  car.noBoost = false;
  car.boostSpeed = +Math.max(car.topSpeed * 1.45, car.topSpeed + 9).toFixed(2);
  car.boostAccel = +Math.max(car.accel * 2.2, 14).toFixed(2);
  car.boostLaunch = +(car.accel * 1.5).toFixed(2);
  car.boostBrake = +((car.brake || 16) * 1.6).toFixed(2);
  if (car.chase) car.chase = { ...car.chase, boostKick: 3, vtop: car.boostSpeed + 1 };
}
// (Goonstown Phase C, E6: words on a sheet car's dash screens (build-vehicle.js's screen planes): white on near-black, the
// car's own type, a thin line under them; readable in a close shot through the windscreen)
export function sedanScreen(hc, text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 184; const x = c.getContext('2d');
  x.fillStyle = '#07090D'; x.fillRect(0, 0, 512, 184);
  x.fillStyle = '#F4F6FA'; x.font = '600 46px system-ui, -apple-system, Segoe UI, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const words = String(text).toUpperCase();
  // (C2: a long banner in two lines at its middle ' · ', smaller, the last part in the alert's red: PARTNER ACCESS / ... LIVE)
  const parts = words.split(' · ');
  if (words.length > 18 && parts.length > 1) { const h = Math.ceil(parts.length / 2); x.font = '600 34px system-ui, -apple-system, Segoe UI, sans-serif'; x.fillText(parts.slice(0, h).join(' · '), 256, 56, 490); x.fillStyle = /LIVE$/.test(words) ? '#FF5A4E' : '#F4F6FA'; x.fillText(parts.slice(h).join(' · '), 256, 104, 490); x.fillStyle = '#F4F6FA'; }
  else x.fillText(words, 256, 84, 480);
  x.fillStyle = 'rgba(120,170,255,0.85)'; x.fillRect(176, 128, 160, 3);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  let n = 0;
  hc.group.traverse((m) => { const P = m.isMesh && m.geometry?.type === 'PlaneGeometry' && m.geometry.parameters; if (!P || !((Math.abs(P.width - 0.36) < 1e-3 && Math.abs(P.height - 0.13) < 1e-3) || (Math.abs(P.width - 0.3) < 1e-3 && Math.abs(P.height - 0.17) < 1e-3))) return; // (a sheet car's two screens; Mog City's own car's one)
    if (!m.userData.hwScreen0) m.userData.hwScreen0 = m.material; // (C2: the car's own screen kept, for restoreScreen)
    m.material = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: 1.1, map: tex, roughness: 0.2 }); n++; });
  return n;
}
export function restoreScreen(g) {
  g?.traverse?.((m) => { if (m.userData?.hwScreen0) { m.material = m.userData.hwScreen0; delete m.userData.hwScreen0; } });
}
function carCard(text) {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div'); el.className = 'hw-carcard'; el.textContent = String(text).toUpperCase();
  Object.assign(el.style, { position: 'fixed', left: '50%', bottom: '18%', transform: 'translateX(-50%)', padding: '10px 22px', borderRadius: '10px', background: 'rgba(7,9,13,.88)',
    color: '#F4F6FA', font: '600 15px system-ui, -apple-system, Segoe UI, sans-serif', letterSpacing: '.14em', boxShadow: '0 0 0 1px rgba(120,170,255,.35), 0 8px 30px rgba(0,0,0,.5)', zIndex: 61, opacity: '0', transition: 'opacity .35s', pointerEvents: 'none' });
  document.body.appendChild(el); requestAnimationFrame(() => { el.style.opacity = '1'; });
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 500); }, 2800);
}
// (Goonstown C2, the C1 leftover: a close insert on the car's dash screen as its words wake, readable: the lens 0.5 m off
// the screen along its face for `secs` real seconds over the chase camera, then back. Only a ride with a `screen`)
// (C3: Lucy's car is Mog City's own car in the story's rides (Mega Corp's tech car, the owner: "the screen is the point"),
// and its body has no dash screen: the greeting reached only the HUD card and the insert found nothing to frame. A
// landscape panel, 0.30 x 0.17 m, on the dash's middle under the windscreen, glass-black until its words are drawn, put on
// the car once by a ride that shows words on it (sedanScreen and dashInsert find it by its size, as a sheet car's)
export function dashScreenOf(car) {
  const g = car.mesh || car.roadster?.anchor; if (!g) return null;
  let found = null; g.traverse((m) => { const P = m.isMesh && m.geometry?.type === 'PlaneGeometry' && m.geometry.parameters; if (!found && P && Math.abs(P.width - 0.3) < 1e-3 && Math.abs(P.height - 0.17) < 1e-3) found = m; });
  if (found) return found;
  const B = car.body || { z1: 2.3, top: 1.2 }, scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.17), new THREE.MeshStandardMaterial({ color: '#05070A', emissive: '#1A2A3A', emissiveIntensity: 0.8, roughness: 0.2 }));
  scr.name = 'hw-dash-screen'; scr.rotation.order = 'YXZ'; scr.rotation.y = Math.PI; scr.rotation.x = -0.35;
  // (its place on the car's own frame: the windscreen's foot, a little behind it, at the dash's height)
  scr.position.set(0, Number.isFinite(car.dashY) ? car.dashY : 0.78, Number.isFinite(B.z1) ? Math.min(0.75, B.z1 * 0.32) : 0.6);
  g.add(scr); return scr;
}
export function dashInsert(app, car, secs = 2.4, root = null) {
  let scr = null;
  (root || car.mesh || car.roadster?.anchor)?.traverse?.((m) => { const P = m.isMesh && m.geometry?.type === 'PlaneGeometry' && m.geometry.parameters; if (!scr && P && ((Math.abs(P.width - 0.3) < 1e-3 && Math.abs(P.height - 0.17) < 1e-3) || (Math.abs(P.width - 0.36) < 1e-3 && Math.abs(P.height - 0.13) < 1e-3))) scr = m; });
  const cs = app.cameraSystem, cam = cs?.camera; if (!scr || !cam) return false;
  const prev = cs.update, t0 = performance.now(), pos = new THREE.Vector3(), n = new THREE.Vector3(), fov0 = cam.fov;
  cs.update = function (dt, el) {
    const r = prev.call(this, dt, el);
    if (performance.now() - t0 > secs * 1000) { cs.update = prev; cam.fov = fov0; cam.updateProjectionMatrix(); return r; }
    scr.updateMatrixWorld(true); scr.getWorldPosition(pos); scr.getWorldDirection(n);
    cam.position.copy(pos).addScaledVector(n, 0.5); cam.position.y += 0.06; cam.up.set(0, 1, 0); cam.lookAt(pos);
    if (Math.abs(cam.fov - 40) > 1e-3) { cam.fov = 40; cam.updateProjectionMatrix(); }
    cs.currentPos?.copy?.(cam.position);
    return r;
  };
  return true;
}
export function createHwDrive(R) {
  const { W, app, gps, ui } = R;
  const car = W.car;
  const audio = createRideAudio();
  const S = { state: null, step: null };
  W.hwDrive = S;
  const cm = app.controllerManager;
  const P = W.person;
  // (hwsr ui-driving-3: in a story drive the damage meter is not shown (baseline s5-06/07: 'DAMAGE SCRATCHED 95%' under
  // Doug's lines); the watch's green dot sits at the phone's corner, a dot only, no words)
  if (typeof document !== 'undefined' && !document.getElementById('hw-drive-css')) {
    const st = document.createElement('style'); st.id = 'hw-drive-css';
    st.textContent = 'body.hw-driving .wg-dmg { display: none !important; }\n'
      + 'body.hw-nochip #hw-phone .chip { display: none !important; }\n'
      // (a phone's MISSION PASSED (M13 "Ask me in thirteen years.", M14 "Each one is only a place again."): over a dimmed,
      // blurred frame, never crisp words over the live city)
      + 'html.mc-phone .wg-big.on:not(.wg-ep) { background: rgba(5,7,11,.84); -webkit-backdrop-filter: blur(9px); backdrop-filter: blur(9px); }\n'
      + '.hw-watch-dot { position: fixed; z-index: 60; width: 9px; height: 9px; border-radius: 50%; background: #3BD16F; box-shadow: 0 0 6px rgba(59,209,111,.8); right: max(16px, env(safe-area-inset-right)); top: max(14px, env(safe-area-inset-top)); pointer-events: none; animation: hwdot 2.4s ease-in-out infinite; }\n'
      + 'html.mc-phone .hw-watch-dot { top: max(10px, env(safe-area-inset-top)); right: 12px; }\n'
      + '@keyframes hwdot { 50% { opacity: .55; } }\n'
      // (the lock screen a call rings on (runner.js call `lock: 'post'`): a small phone whose wallpaper is Jake's viral post,
      // a photo of him in the hotel bed with the controller, the post's white card under it with its heart; no words)
      + '.wg-caller.hw-lock-post::before { content: ""; flex: none; width: 54px; height: 98px; border-radius: 9px; box-shadow: 0 0 0 2px #15171c, 0 0 0 3px rgba(255,255,255,.25);'
      + ' background: radial-gradient(circle at 50% 18%, #fff 0 1.2px, transparent 1.6px) 0 0 / 100% 100%, radial-gradient(circle at 22% 84%, #e3242b 0 3px, transparent 3.5px), linear-gradient(#fff, #fff) 6px 70px / 34px 3px no-repeat, linear-gradient(#cfd3da, #cfd3da) 6px 76px / 26px 3px no-repeat,'
      + ' linear-gradient(180deg, transparent 0 64px, #f4f5f7 64px 92px, transparent 92px), radial-gradient(ellipse 13px 15px at 50% 42%, #3a2a22 0 90%, transparent 100%), radial-gradient(ellipse 22px 16px at 50% 58%, #2b3a55 0 90%, transparent 100%), linear-gradient(170deg, #c9a27a, #7a5a44 55%, #2c2420); }';
    document.head.appendChild(st);
  }

  // ---- the model the ride's car wears: the Waymo, or the world's car by its name (carModels), or the step's own
  function modelOf(d, police) {
    if (!police) return TAXI_MODEL;
    const m = d.model || (R.carModels && R.carModels[d.car]) || (police ? 'hotel/doug-interceptor' : null);
    return String(m || 'hotel/doug-interceptor').replace(/^hotel\//, '');
  }
  // ---- the chaser's car: the step's chaserCar (a vehicle sheet of the story's, else a Hotel Week model by its id: Mercer's
  // sedan in Mission 08, the task force's unmarked sedan in Mission 12), fetched before the drive starts so the pursuit
  // builds it (pursuit/cars.js modelChase: a model not loaded yet falls back to its own bodies, and the world's `plain`
  // chase model is the story's grey kidnap van)
  function chaserModelOf(d) {
    const c = d.chaserCar; if (!c) return null;
    const m = (R.carModels && R.carModels[c]) || (String(c).startsWith('hotel/') ? c : `hotel/${c}`);
    return String(m);
  }
  async function hotelCar(id) {
    const H = await import('./vehicles/hotel-cars.js');
    await Promise.race([H.preloadHotelCars([id]), new Promise((_, j) => setTimeout(() => j(new Error('slow')), 15000))]);
    return { H, hc: H.buildHotelCar(THREE, id) };
  }
  // ---- where the ride starts: its `from`; else his car where it stands (in it, or by it); else the story car left at
  // the kerb by the last ride (a parked Doug's car); else the lane nearest him, facing his way along the route
  function startOf(d, police, dest) {
    // (sr ui-driving-2: a ride from a staged lot that marks where the Waymo waits ('taxi': the glass house drive's foot, M08)
    if (d.from && !police) { const mk = markOf(R, String(d.from).replace(/^@/, ''), 'taxi'); if (mk) return { x: mk.x, z: mk.z, heading: mk.yaw ?? 0 }; }
    if (d.from) { const p = R.placeOf(d.from); const c = Array.isArray(p.car) ? { x: p.car[0], z: p.car[1], heading: (p.car[2] || 0) * Math.PI / 180 } : null; return c || { x: p.x, z: p.z, heading: p.heading ?? 0 }; }
    if (R.inCar()) return { x: car.position.x, z: car.position.z, heading: car.heading };
    const q = P.position;
    if (car.mesh?.visible !== false && Math.hypot(car.position.x - q.x, car.position.z - q.z) < 60) return { x: car.position.x, z: car.position.z, heading: car.heading };
    const left = W.hwTaxi;
    if (left && !left.gone && Math.hypot(left.obj.position.x - q.x, left.obj.position.z - q.z) < 80) return { x: left.obj.position.x, z: left.obj.position.z, heading: left.obj.rotation.y };
    // (the lane nearest him: the GPS's own plan from where he stands, its first lane point)
    try { const r = gps.plan({ x: q.x, z: q.z }, { x: dest.x, z: dest.z }, P.heading || 0); if (r && r.length > 2) { const [a, b] = [r[1], r[2]]; return { x: a[0], z: a[1], heading: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } } catch {}
    return { x: q.x, z: q.z, heading: P.heading || 0 };
  }
  // ---- the people in it: a driver who is not the hero at the wheel (the hero's own seated body hidden), Jake's double
  // in the passenger seat; or the hero himself at the wheel, his seat moved onto the model's
  const seated = [];
  let anchorHidden = false;
  async function seatPeople(w, d, police) {
    const rs = car.roadster, hc = w.hotel, seats = seatsOf(hc);
    if (police && d.driver) {
      const drv = R.castName(d.driver);
      if (drv && drv !== R.heroName) {
        if (rs.anchor) { rs.anchor.visible = false; anchorHidden = true; }
        const a = await seatIn(R, hc.group, drv, seats.driver || [0.38, 0.5, 0.02], 0, true); if (a) seated.push(a);
        const b = d.seatHero === false ? null : await seatIn(R, hc.group, R.heroName, seats.passenger || [-0.38, 0.5, 0.02]); if (b) seated.push(b);
        // (sr ui-driving-2: a ride with a drink (M07's coffee): Jake's double carries the cup from the curb, in his right hand)
        if (b && d.drink) { try { W.wardrobe?.holdOn?.(b, { R: 'coffee' }); } catch {} }
        return;
      }
    }
    seatOnHotel(THREE, car, w);
    // (Goonstown Phase C: the hero at the wheel and someone beside him: `passenger` (Mandi in Lucy's sedan), in the
    // passenger seat, seen through the glass; the gunner's arm out of her window, gunner.js)
    if (d.passenger) { const who = R.castName(d.passenger); if (who && who !== R.heroName) { const f = await seatIn(R, hc.group, who, seats.passenger || [-0.38, 0.5, 0.02]); if (f) { seated.push(f); S.passengerFig = f; } } }
  }
  // (a ride in Mog City's own car: its own seats (the roadster's hip marks on its anchor). The hero at the wheel with
  // `passenger` beside him; or a driver who is not the hero (Mandi) at the wheel and Jake's double beside her, the hero's
  // own seated body out of sight for the ride)
  let heroHidden = null;
  async function seatOwn(d) {
    const rs = car.roadster; if (!rs?.anchor || !rs.seat?.hip) return;
    const [hx, hy, hz] = rs.seat.hip, drv = d.driver ? R.castName(d.driver) : null;
    if (drv && drv !== R.heroName) {
      const body = P.mesh; if (body) { heroHidden = { body, v: body.visible }; body.visible = false; }
      const a = await seatIn(R, rs.anchor, drv, [hx, hy, hz], 0, true); if (a) seated.push(a);
      const b = await seatIn(R, rs.anchor, R.heroName, [-hx, hy, hz]); if (b) seated.push(b);
      return;
    }
    if (d.passenger) { const who = R.castName(d.passenger); if (who && who !== R.heroName) { const f = await seatIn(R, rs.anchor, who, [-hx, hy, hz]); if (f) { seated.push(f); S.passengerFig = f; } } }
  }
  function unseatAll() { if (heroHidden) { heroHidden.body.visible = heroHidden.v; heroHidden = null; } S.passengerFig = null; for (const f of seated.splice(0)) unseatFrom(R, f); if (anchorHidden && car.roadster?.anchor) { car.roadster.anchor.visible = true; anchorHidden = false; } }
  // ---- the boost, as on any car in free roam (the owner: "playable as usual with boosts"): a worn model of a class that
  // has none (ride.js setClass: a crossover, a cruiser) is given Mog City's push for the ride
  function boostOn() { boostFor(car); }
  // ---- the car left at the kerb (a story car of its own, W.hwTaxi), the hero's car out of sight until it is needed
  async function leaveAtKerb(modelId, { taxi, police, d, hazards, at = null }) {
    const T = await R.towCar({ car: `hotel/${modelId}` });
    const obj = T.obj; obj.name = 'wagmi-hw-left';
    const sx = at ? at.x : car.position.x, sz = at ? at.z : car.position.z;
    obj.position.set(sx, R.cm.getGroundHeight(sx, sz, 'car'), sz); obj.rotation.set(0, at ? at.heading : car.heading, 0);
    app.scene.add(obj);
    const lamps = buildLamps((T.nose || 2.3) - 0.06, T.half || 0.9); obj.add(lamps.L, lamps.R);
    // (sr ui-driving-2: the hazards read in fog and at night: a soft amber glow on each lamp, additive, no solid volume)
    if (hazards) for (const l of [lamps.L, lamps.R]) l.add(hazardGlow(T.nose || 2.3, T.half || 0.9, l === lamps.L ? 1 : -1));
    const C = { obj, lamps, half: T.half || 0.95, hotel: T.hotel || null, gone: false, taxi, people: [] };
    // (a driver who drives off sits in it; a car left parked (driveOff false: Doug's car outside Jake's house) is left empty,
    // its driver on his feet in the scene after it)
    if (police && d.driver && d.driveOff !== false && R.castName(d.driver) !== R.heroName) { const f = await seatIn(R, obj, R.castName(d.driver), (T.seats && T.seats.driver) || [0.38, 0.5, 0.02], 0, true); if (f) C.people.push(f); }
    C.drop = () => { for (const f of C.people.splice(0)) unseatFrom(R, f); };
    // (hwsr ui-driving-3: a parked car's bar lit only when the step says so: parkLights false leaves it dark (M13's raid,
    // 'the light bar dark until it is needed'); parkLights true lights it with no siren heard (beacons only, no audio))
    if (C.hotel && police && (d.parkLights ?? (d.siren || d.sting === 'siren'))) C.hotel.setSiren(true);
    // (the hazards blink while it waits)
    let lastB = R.now(), blinkT = 0, on = false;
    const blink = () => { if (W.hwTaxi !== C || C.gone) return; const tt = R.now(); blinkT += Math.min(0.05, (tt - lastB) / 1000); lastB = tt; const o = hazards && (blinkT % 0.8) < 0.4; if (o !== on) { on = o; lamps.L.visible = lamps.R.visible = o; } requestAnimationFrame(blink); };
    if (W.hwTaxi) { try { W.hwTaxi.drop?.(); app.scene.remove(W.hwTaxi.obj); } catch {} }
    W.hwTaxi = C; requestAnimationFrame(blink);
    if (car.mesh) car.mesh.visible = false; W.hwCarHidden = true;
    return C;
  }
  // (sr ui-driving-2) an amber glow sprite at each corner of a hazard lamp (front and back), additive
  let glowTex = null;
  function hazardGlow(len, half, s) {
    if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,90,1)'); gr.addColorStop(0.35, 'rgba(255,150,40,0.45)'); gr.addColorStop(1, 'rgba(255,140,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
    const grp = new THREE.Group();
    for (const [y, z] of [[0.78, len - 0.02], [0.92, -len + 0.04]]) { const m = new THREE.SpriteMaterial({ map: glowTex, color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const sp = new THREE.Sprite(m); sp.scale.setScalar(0.42); m.opacity = 0.8; sp.position.set(s * (half - 0.1), y, z); sp.renderOrder = 3; grp.add(sp); }
    return grp;
  }
  // (sr ui-driving-2: valid actions only, lesson 7: no 'F · Get in' on foot while a fight, walk, hold, scene or call runs)
  W.hwNoBoard = () => noBoard(R);
  try { installCss(); guardLabels(); } catch {}
  // (sr ui-driving-2: the car waiting before a mission's first drive: when the next drive is the Waymo from where he
  // stands (the Clift's kerb at M05, M06, M07), it waits at the kerb with its hazards on, ALL ELECTRIC, and his own car
  // (a stock sedan, 'F · Get in') is put out of sight)
  async function stage(def, from = 0) {
    try {
      const steps = def?.steps || [];
      let next = null;
      for (let i = Math.max(0, from); i < steps.length; i++) { const s = steps[i]; if (!s) continue; if (s.type === 'robotaxi' && !s.dismiss) { next = s; break; } if (['ridealong', 'drive', 'tail', 'pursuit', 'favor'].includes(s.type) || (s.type === 'ride' && s.driver)) break; }
      if (next && next.from) {
        const q = P.position, f = startOf(next, false, R.placeOf(next.to || next.from));
        if (Math.hypot(f.x - q.x, f.z - q.z) < 160 && !(W.hwTaxi && !W.hwTaxi.gone)) {
          await hotelCar(TAXI_MODEL).catch(() => null);
          await leaveAtKerb(TAXI_MODEL, { taxi: true, police: false, d: next, hazards: true, at: f });
          R.M()?.log.push(['hw-wait', 'waymo', next.id || '']);
        }
      }
      // (M06, beat 11: the upload done on Jake's phone after 'You call the inspector', before Doug rings in the kitchen)
      const ui7 = def.id === 'M06' ? steps.findIndex((s) => s && s.id === 's7-call') : -1;
      if (ui7 >= 0) { const mis = R.M(); const w7 = () => { if (R.M() !== mis || mis.i > ui7) return; if (mis.i === ui7) { R.phone?.toast('Video uploaded · Received 19:58', 4); return; } setTimeout(w7, 100); }; w7(); }
      // (N5, S4-U6: the anchor's line with the news on Jake's phone, the card up while the line plays)
      const ni = steps.findIndex((s) => s && s.type === 'say' && /news anchor/i.test(String(s.who || '')));
      if (ni >= 0) {
        const mis = R.M(), sd = steps[ni];
        const watch = () => { if (R.M() !== mis) return; if (mis.i >= ni && mis.i <= ni + 2) { newsCard({ line: sd.text, secs: Math.max(7, Math.min(12, String(sd.text || '').length / 14)) }); return; } if (mis.i > ni + 2) return; setTimeout(watch, 100); };
        watch();
      }
      // (a jump past a drive into a lot off the road graph (M10's bridge lot, &step=s16-npc): the Waymo parked there as
      // the drive leaves it, on the lot's 'waymo' mark with its hazards on)
      { let prev = null; for (let i = Math.min(from, steps.length) - 1; i >= 0; i--) { const s = steps[i]; if (s && s.type === 'robotaxi') { prev = s; break; } if (s && ['ridealong', 'drive'].includes(s.type)) break; }
        if (prev && prev.to && !(W.hwTaxi && !W.hwTaxi.gone)) { let L = null; try { L = R.placeOf(prev.to); } catch {} const nr = L ? nearestRoad(app, L) : null;
          if (L && nr && nr.d > 250) { const key = String(prev.to).replace(/^@/, ''), mk = markOf(R, key, 'waymo'); const at = mk ? { x: mk.x, z: mk.z, heading: mk.yaw ?? (L.heading ?? 0) } : { x: L.x + 14, z: L.z + 6, heading: L.heading ?? 0 };
            await hotelCar(TAXI_MODEL).catch(() => null); await leaveAtKerb(TAXI_MODEL, { taxi: true, police: false, d: prev, hazards: prev.hazards !== false, at }); R.M()?.log.push(['hw-wait', 'waymo-lot', key, !!mk]); } } }
      // (M08: Doug's marked Interceptor on the glass house's drive, a scene car (places' mark 'interceptor'); M10: his
      // black coupe in the bridge lot (mark 'coupe'), low beams on, its V8 idling; no Interceptor in M10)
      const js = JSON.stringify(steps);
      if (js.includes('"@glass-house"') && def.id === 'M08') await sceneCar('doug-interceptor', 'glass-house', 'interceptor', { lights: false });
      if (js.includes('"@bridge-lot"')) {
        await sceneCar('doug-coupe', 'bridge-lot', 'coupe', { lights: true, idle: true });
        // (a foghorn off the water every 20 s while he is in the lot)
        const mis = R.M(); let lot = null; try { lot = R.placeOf('@bridge-lot'); } catch {}
        if (lot) startFoghorn(W, () => R.M() === mis);
      }
    } catch (e) { console.warn('[hw-drive] stage', e); }
  }
  async function sceneCar(id, key, mark, { lights = false, idle = false } = {}) {
    // (the place crew's mark; until it lands, a stand-in spot: the place's own car spot, else the open lot ground 14 m off
    // the place for the bridge lot (region ground, no street); never a guess on a city street)
    let m = markOf(R, key, mark);
    if (!m) { let p = null; try { p = R.placeOf('@' + key); } catch {} if (p && Array.isArray(p.car)) { const y = ((p.car[2] || 0) * Math.PI) / 180, back = 9.5; m = { x: p.car[0] - Math.sin(y) * back, z: p.car[1] - Math.cos(y) * back, yaw: y, stand: true }; } else if (p && key === 'bridge-lot') m = { x: p.x - 4, z: p.z + 14, yaw: Math.PI, stand: true }; }
    if (!m) return null;
    const T = await R.towCar({ car: `hotel/${id}` }).catch(() => null); if (!T?.obj) return null;
    const obj = T.obj; obj.name = `hw-scene-${id}`;
    obj.position.set(m.x, R.cm.getGroundHeight(m.x, m.z, 'car'), m.z); obj.rotation.set(0, m.yaw ?? 0, 0);
    app.scene.add(obj); (R.M().props ||= []).push(obj);
    if (lights) {
      // (low beams: two soft spots, wide penumbra, low intensity, unshadowed; no beam volume)
      for (const s of [1, -1]) { const sp = new THREE.SpotLight(0xfff1d6, 180, 26, 0.5, 1, 2); sp.position.set(s * ((T.half || 0.9) - 0.25), 0.72, (T.nose || 2.3)); sp.target.position.set(s * 0.6, -0.6, (T.nose || 2.3) + 12); obj.add(sp, sp.target); }
    }
    if (idle) idleV8(obj);
    R.M()?.log.push(['hw-scene-car', id, key, mark, m.stand ? 'stand-in' : 'mark']);
    return obj;
  }
  // (the coupe parked running: its own V8 burble at idle, wagmi/audio/coupe.js, softened with distance)
  async function idleV8(obj) {
    try {
      const A = W.audio; if (!A?.ctx || !A.bus?.sfx) return;
      const [{ createCoupeV8 }, { createMixer }] = await Promise.all([import('../audio/coupe.js'), import('../audio/core.js')]);
      const g = A.ctx.createGain(); g.gain.value = 0; g.connect(A.bus.sfx);
      const M = createMixer(A.ctx);
      const eng = createCoupeV8(M, g);
      const mis = R.M();
      let last = R.now();
      const tick = () => {
        if (R.M() !== mis || !obj.parent) { try { eng.stop?.(); } catch {} try { g.disconnect(); } catch {} return; }
        const t = R.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
        const d = Math.hypot(P.position.x - obj.position.x, P.position.z - obj.position.z);
        g.gain.setTargetAtTime(Math.max(0, Math.min(0.5, 6 / Math.max(6, d))) * (d < 90 ? 1 : 0), A.ctx.currentTime, 0.2);
        try { eng.update?.(dt, { speed: 0, throttle: 0, on: true }); } catch {}
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (e) { console.warn('[hw-drive] coupe idle', e); }
  }
  function clearLeft() { const o = W.hwTaxi; if (o) { o.gone = true; try { o.drop?.(); } catch {} app.scene.remove(o.obj); W.hwTaxi = null; } }
  function showCar() { if (W.hwCarHidden && car.mesh) car.mesh.visible = true; W.hwCarHidden = false; }
  W.hwShowCar = showCar;
  // (free roam between missions: his own car back, in its own body, behind the story car left at the kerb, not inside it)
  W.hwFreeCar = async () => {
    if (!W.hwCarHidden) return;
    try { const { wearRide } = await import('./ride.js'); wearRide(THREE, car, null); } catch {}
    const C = W.hwTaxi, h = car.heading;
    if (C && !C.gone && W.placeCar) W.placeCar(car.position.x - Math.sin(h) * 9, car.position.z - Math.cos(h) * 9, h, true);
    showCar();
  };
  // ---- out of the car on the kerb side, on his feet, the camera his. The kerb is whichever side the pavement is nearer
  // (the car's right or its left, each tested out to 9 m: off the asphalt and a spot a person can stand on); stopped mid-road,
  // he is put on the pavement on that side (under the dip to black), never on the centre line (30 Nov check: Jake stood on
  // the double yellow with the Waymo beside him). Neither side within 9 m: the car's right, by the door, as before
  const offRoad = (x, z) => { try { return !world.onRoadway(x, z); } catch { return false; } };
  const canStand = (x, z) => { try { return R.standable ? R.standable(x, z, 0.4) : true; } catch { return true; } };
  function kerbSpot() {
    const h = car.heading, rx = -Math.cos(h), rz = Math.sin(h);
    let best = null;
    for (const side of [1, -1]) {
      for (let dd = 1.9; dd <= 9; dd += 0.5) {
        const x = car.position.x + rx * side * dd, z = car.position.z + rz * side * dd;
        if (offRoad(x, z)) {
          const x2 = car.position.x + rx * side * (dd + 0.8), z2 = car.position.z + rz * side * (dd + 0.8);
          const at = dd <= 2.4 ? { x, z } : canStand(x2, z2) ? { x: x2, z: z2 } : { x, z };
          if (canStand(at.x, at.z) && (!best || dd < best.dd)) best = { ...at, dd, side };
          break;
        }
      }
    }
    return best || { x: car.position.x + rx * 1.9, z: car.position.z + rz * 1.9, dd: null, side: 1 };
  }
  function outOnKerb() {
    const h = car.heading, k = kerbSpot(), x = k.x, z = k.z;
    car.speed = 0; car.vx = car.vz = car.slipV = 0; car.angularVel = 0;
    P.position.set(x, R.cm.getGroundHeight(x, z, 'person'), z); P.heading = h; P.inVehicle = false; P.speed = 0; P.verticalVel = 0;
    if (P.mesh) { P.mesh.visible = true; P.mesh.position.copy(P.position); P.mesh.rotation.y = h; }
    R.M()?.log.push(['hw-kerb', k.side > 0 ? 'right' : 'left', k.dd]);
    app.selectMode('person');
    app.cameraSystem.resetForTeleport?.();
  }

  // ------------------------------------------------------------------------------------------------- the drive --
  async function drive(d, t, { police = false } = {}) {
    const taxi = !police;
    if (d.dismiss) return dismissTaxi(R, d, t);
    const lines = { ...LINES, ...(d.lines || {}) };
    const hasTalk = Array.isArray(d.talk) && d.talk.length > 0;
    const voice = d.voice || BRAND;
    const say = (k) => { if ((police || (hasTalk && (k === 'start' || k === 'arrive'))) && !(d.lines && d.lines[k])) return; const s = lines[k]; if (s) R.say(voice, s); };
    // (the places: a ride with a driver names its `route`, its last the destination; a taxi its `to`, `via` and `stops`)
    const route = Array.isArray(d.route) ? d.route : null;
    const destRef = d.to || (route && route[route.length - 1]);
    let dest = R.placeOf(destRef);
    // (sr ui-driving-2, S4-U1: a destination off the road graph (the lot under the bridge at Fort Point, 3.8 km past the
    // last road node): the drive goes to the road's end nearest it; arriving, under the dip to black, the Waymo is parked
    // on the lot's 'waymo' mark with its hazards on and he is on foot by it; the time cut after carries him on)
    let offRoad = null;
    try { const nr = nearestRoad(app, dest); if (nr && nr.d > 250) { offRoad = { lot: dest, key: String(destRef).replace(/^@/, '') }; dest = { ...dest, x: nr.x, z: nr.z, name: dest.name, heading: nr.heading }; R.M()?.log.push(['hw-offroad', offRoad.key, Math.round(nr.d)]); } } catch (e) { console.warn('[hw-drive] offroad', e); }
    const via = (d.via || (route ? route.slice(0, -1) : [])).map((v) => R.placeOf(v));
    const stops = (d.stops || []).map((s) => { const o = typeof s === 'object' && !Array.isArray(s) && !s['@'] && s.at ? s : { at: s }; const p = R.placeOf(o.at); return { ...o, p, name: o.name || p.name }; });
    const modelId = modelOf(d, police);
    const sheet = police && d.car && R.rides ? R.rides[d.car] || null : null;
    const own = !!(police && d.car && R.M()?.def?.vehicle === d.car);
    const from = startOf(d, police, via[0] || stops[0]?.p || dest);
    const chaserModel = d.chaser ? chaserModelOf(d) : null;
    // (a crew in more than one car: chaserCars, each a model as chaserCar is (Goonstown: the grey van and the Goon car))
    const chaserModels = d.chaser && Array.isArray(d.chaserCars) ? d.chaserCars.map((c) => chaserModelOf({ chaserCar: c })).filter(Boolean) : null;
    let gunner = null, jump = null, talkBusy = false, barkT = 0;
    if (d.setpiece) W.storyEvents = {};
    // (the car's screen words: on a sheet car's screens, on Mog City's own car's one, the card, and the close insert)
    const showScreen = (text) => { const g = hcRef?.group || car.mesh || car.roadster?.anchor; if (g) sedanScreen({ group: g }, text); carCard(text); dashInsert(app, car, 2.4); R.M()?.log.push(['hw-screen', text]); if (W.storyEvents) W.storyEvents.screen = true; };
    let hcRef = null;
    // (C1 leftover: her barks on a hit and a wreck, the ride's own lines (gunner.barks), never over the talk, 4 s apart)
    const barkUsed = new Set();
    const barks = Array.isArray(d.gunner?.barks) && d.gunner.barks.length ? (k) => {
      const now = performance.now(); if (talkBusy || now - barkT < 4000) return;
      const pool = d.gunner.barks.filter((b) => (b.on || 'hit') === k); if (!pool.length) return;
      const fresh = pool.filter((b) => !barkUsed.has(b.text)); const b = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh : pool).length)];
      barkUsed.add(b.text); barkT = now;
      R.sayLine(R.castName(b.who || d.passenger) || b.who, b.text, t, { ...(b.how ? { how: b.how } : {}) }).catch(() => {});
    } : null;
    // ---- in: a dip to black, him at the wheel of the car in the model, at the kerb
    S.state = 'boarding'; S.step = d;
    try { await ui.fade(1, 0.35); } catch {}
    // (Goonstown Phase C: a ride in Mog City's own car (the world's carModels 'own/roadster': the owner's "Mog City's
    // Tesla-style car", Dan's white electric car, as Lucy's company car): no model worn, the hero car as it is)
    const ownCar = police && /(^|\/)own\/roadster$/.test(String(R.carModels?.[d.car] || ''));
    const { hc } = ownCar ? { hc: null } : await hotelCar(modelId).catch((e) => { console.warn('[hw-drive] model', modelId, e); return { hc: null }; });
    hcRef = hc;
    if (chaserModel) await hotelCar(chaserModel.replace(/^hotel\//, '')).catch((e) => console.warn('[hw-drive] chaser model', chaserModel, e));
    for (const m of chaserModels || []) await hotelCar(m.replace(/^hotel\//, '')).catch((e) => console.warn('[hw-drive] chaser model', m, e));
    // (the story car left here by the last ride (a parked Doug's car, the waiting Waymo) is this car now)
    clearLeft(); showCar();
    R.putPlayer({ x: from.x, z: from.z, heading: from.heading, name: 'here' }, 'car');
    let w = null;
    if (hc) w = wearHotel(THREE, car, hc, sheet, driveTune);
    else if (ownCar) { try { const { wearRide } = await import('./ride.js'); wearRide(THREE, car, null); } catch {} await seatOwn(d); }
    // (hwsr ui-driving-3, baseline s6-04: the patrol car's white clipped to a flat blank in the chase camera: its paint toned
    // down a little, once per material)
    if (hc && /patrol-cruiser/.test(modelId)) hc.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m && /^Paint$/.test(m.name) && !m.userData.hwToned && m.color) { m.color.multiplyScalar(0.8); m.userData.hwToned = true; } });
    if (w) { if (hc.setSiren) hc.setSiren(!!(police && (d.siren === true || d.lights === true || d.sting === 'siren'))); await seatPeople(w, d, police); }
    // (hwsr ui-driving-3: the light bar dark until it is needed (M13's raid): a siren sting lights it for its 3 s only;
    // `lights: true` (M12's chase) or `siren: true` keeps it strobing the whole drive. The bar is light only: no siren audio)
    if (w && hc.setSiren && police && d.sting === 'siren' && d.siren !== true && d.lights !== true) R.delay(3, t).then(() => { if (S.step === d && S.state) hc.setSiren(false); }).catch(() => {});
    boostOn();
    // (hwsr ui-driving-3: a ride in the rain (M11's coupe, M12's chase, the Day Six Waymo) brings the rain round the camera
    // and the soaked road with it, whatever the step it was jumped to)
    if (d.rain) { try { globalThis.window?.NYC?.Weather?.set(d.rain === true ? 'rain' : String(d.rain), { fade: 1.2 }); } catch {} }
    // (the owner, 30 Nov: the Waymo "sounds like a high performance sports car when it should be the electric option
    // from Mog City"): the Waymo drives in Mog City's ALL ELECTRIC mode (audio/drivemode.js: the motor's whine, no
    // exhaust), Det. Doug's cars on their engines; quietly (no cue), not saved, and the player's own mode is put back
    // when the drive ends. Q still switches it at the wheel.
    const modeBefore = driveMode.mode;
    // (hwsr ui-driving-3: Jake's own hatch is "a quiet grey electric hatchback" (M14): electric too, or a step's electric: true)
    const electric = taxi || d.electric === true || /jake-hatch/.test(modelId) || !!hc?.meta?.electric || ownCar;
    setDriveMode(electric ? 'electric' : 'engine', { cue: false, save: false });
    car.speed = 0; car.vx = car.vz = car.slipV = 0;
    app.cameraSystem.resetForTeleport?.();
    audio.cue(taxi ? 'chime' : 'door');
    R.M()?.log.push(['hw-drive', taxi ? 'waymo' : (R.castName(d.driver) || 'driver'), modelId]);
    try { await ui.fade(0, 0.5); } catch {}
    S.state = 'driving'; document.body.classList.add('hw-driving');
    // (taking control as Det. Doug or Ruiz: Jake is the passenger, so no 'F · Get out' at the wheel (keys, pad, touch:
    // W.carF, game.js); arriving puts him out. The Waymo is Jake's to leave and come back to, as any car)
    const carF0 = W.carF;
    // (sr ui-driving-2: no 'F · Get out' mid-ride in the Waymo either (beats 01, 05): it shows on arrival)
    if (police) { W.carF = () => true; W.hwNoExit = true; }
    if (taxi) { W.carF = () => true; W.hwNoExit = true; }
    // (sr ui-driving-2, lesson 5 / S4-U10: the low beams soft, no opaque white pools on the road: 35% output, aimed a
    // little further out, a full penumbra; put back when the drive ends)
    const HL = window.NYC?.HEADLIGHTS, hl0 = HL ? { i: HL.intensity } : null, spots0 = (car.headLights || []).map((sp) => [sp, sp.angle, sp.penumbra]);
    if (HL) HL.intensity = hl0.i * 0.3;
    for (const [sp] of spots0) { sp.angle = 0.26; sp.penumbra = 1; }
    if (taxi) R.phone?.toast(`${BRAND} · ${dest.name || 'your trip'}`, 3);
    // (Goonstown Phase C, the bible's E6: the sedan's own screen wakes with its words (GOOD MORNING, LUCY): drawn on the
    // dash's screens, and the car's own card on the HUD for a moment as the drive starts)
    if (d.screen && (hc || ownCar)) { try { if (!hc) { dashScreenOf(car); sedanScreen({ group: car.mesh || car.roadster?.anchor }, d.screen); } if (hc && (ownCar || /roadster/.test(String(hc.id || '')))) dashScreenOf({ mesh: hc.group, body: car.body }); if (hc) sedanScreen(hc, d.screen); carCard(d.screen); if (d.insert !== false) dashInsert(app, car, 2.6, hc?.group || null); R.M()?.log.push(['hw-screen', d.screen]); } catch (e) { console.warn('[hw-drive] screen', e); } }
    say('start');
    // ---- the talk, as he drives: its lines in turn; a line that announces the arrival ('Arriving at ...', or arrive:
    // true) and the lines after it wait for the last 70 m
    let gone = false, nearEnd = false;
    const arriving = (o) => o.arrive === true || (taxi && /^arriving\b/i.test(o.text || ''));
    // (sr ui-driving-2, S4-U2 option b: the Waymo's safety system acts on its own lines at the wheel, one flag)
    let chaseRef = null;
    const chaserDist = () => { try { const v = chaseRef?.view?.(); let m = Infinity; for (const c of v?.cars || []) m = Math.min(m, Math.hypot(c.x - car.position.x, c.z - car.position.z)); return m; } catch { return Infinity; } };
    const safety = taxi && d.chaser && safetyOn(W) ? createSafety(R, car, audio, { chaserDist }) : null;
    let prox = null, drank = false;
    const drinkNow = () => { if (drank || !d.drink) return; drank = true; const k = d.drink.flag || 'drank'; R.M().state.flags[k] = true; R.M()?.log.push(['drink', k, !!d.drink.dosed, 'line']); R.phone?.toast(police ? `${R.castName(d.driver) || 'He'} hands you the cup. You drink.` : 'You drink.', 2.6); };
    // (hwsr ui-driving-3: a line's `leg` (0-based, the route's legs as legsOf counts them) holds it until he is on that leg,
    // so the talk lands on the street it is about (M12's "Left on Folsom" on the approach to Folsom, M11's shout after
    // under 280); `dot: { until }` puts a small green dot (no words) in the phone's corner until line `until` (M11: the
    // open call Jake is carrying, until Doug's "What is that?"), then off with a short click)
    let legK = 0;
    const dot = police && d.dot && typeof document !== 'undefined' ? (() => { const e = document.createElement('div'); e.className = 'hw-watch-dot'; document.body.appendChild(e); return e; })() : null;
    const dotOff = () => { if (dot && dot.isConnected) { dot.remove(); audio.cue('door'); } };
    const talking = hasTalk ? (async () => { let late = false, i = -1; for (const x of d.talk) { i++; if (gone) break; const o = typeof x === 'string' ? { who: police ? d.driver : voice, text: x } : x;
      if (o.leg != null && legK < o.leg) { await R.wait(() => gone || legK >= o.leg, t).catch(() => {}); if (gone) break; }
      // (Goonstown C2: a line held for its set piece's moment: 'jump', 'landed', 'wreck', 'gate' (hyde-jump.js))
      if (o.after) { await R.wait(() => gone || !!W.storyEvents?.[o.after], t).catch(() => {}); if (gone) break; }
      if (dot && d.dot.until === i) dotOff();
      if (!late && arriving(o)) { late = true; await R.wait(() => gone || nearEnd, t).catch(() => {}); if (gone) break; }
      if (o.pause) await R.delay(o.pause, t).catch(() => {});
      // (C3.2, the owner: no speaker cuts a line. A car-phone call talking in this drive (M12: Park's call as Ruiz pulls
      // away) is heard out before the drive's own talk goes on, 20 s at most)
      { const t0 = R.now(); await R.wait(() => gone || !(W.calls?.talking || W.calls?.state?.()?.state === 'talk' && W.calls?.live) || R.now() - t0 > 20000, t).catch(() => {}); if (gone) break; }
      if (safety) safety.line(o.text);
      talkBusy = true;
      await R.sayLine(R.castName(o.who || (police ? d.driver : voice)) || o.who, o.text, t, { ...(o.how ? { how: o.how } : {}), ...(o.pre != null ? { pre: o.pre } : {}) }).catch(() => {});
      talkBusy = false;
      // (Goonstown C2: the car's screen changes on a line (PARTNER ACCESS · OFFICE OF THE CHIEF · LIVE), with the insert)
      if (o.screen) { try { showScreen(o.screen); } catch (e) { console.warn('[hw-drive] screen', e); } }
      if (o.favor) R.favor?.({ ...o.favor });
      if (o.shoot && gunner) gunner.fire();
      // (M07: Jake drinks right after 'Drink your coffee.', mid-drive, not on arrival)
      if (d.drink && /drink your coffee/i.test(o.text || '')) drinkNow(); } })() : null;
    if (talking && dot) talking.finally(dotOff);
    let talkOver = !talking;
    if (talking) talking.then(() => { talkOver = true; }, () => { talkOver = true; });
    for (const f of police ? d.favors || [] : []) R.favor?.(f);
    // ---- a chaser: the pursuit's own car on him (wagmi/pursuit), one of it, the story's unmarked car
    let chase = null, caught = false;
    // (hwsr ui-driving-3: `chaserAt` s: the chaser comes once the drive's opening call is over (M12: Park's call as he pulls
    // away from the body shop, then Doug's last car); 0 or absent, at once as before)
    const startChase = () => { if (!d.chaser || !W.pursuit?.start || gone) return;
      // (sr ui-driving-2: a fair 3 s head start by default (chaseDelay), then the chaser out of the drive 25 m behind him)
      try {
        chase = W.pursuit.start({ heat: d.heat || 2, kind: d.chaserKind === 'police' ? 'police' : 'suits', count: d.chaserCount || 1, lose: d.lose !== false, plain: true, ...(chaserModel ? { model: chaserModel } : {}), ...(chaserModels ? { models: chaserModels } : {}), lostLine: `Lost ${String(R.tokens ? R.tokens(String(d.chaser)) : d.chaser).replace(/^The /, "the ")}`, behind: { h: car.heading, min: d.chaseBehind ?? 25 }, calm: 3 });
        // (Goonstown Phase C: every one of them wrecked (the gunner's tyres, his rams) is a chase shaken off)
        chase?.on?.('wrecked', ({ left }) => { if (left === 0 && chase) { R.juice?.alert?.('Shaken off', { tone: 'green', sting: 'down', secs: 2 }); R.M()?.log.push(['hw-chase', 'all-wrecked']); const c = chase; setTimeout(() => { try { c.stop?.(); } catch {} }, 1500); if (prox) { prox.stop(); prox = null; } } });
        // (the passenger gunner: her arm out of the window at them, on her own and on her lines' `shoot`)
        if (d.gunner && S.passengerFig && !gunner) gunner = createGunner(R, { fig: S.passengerFig, car, chase: () => chase, side: 'R', auto: d.gunner.auto !== false, every: d.gunner.every || 2.4, max: d.gunner.max || 12, hp: d.gunner.hp || 34, phone: !!R.isPhone?.(), barks });
        // (Goonstown C2: the ride's set piece (the Hyde Street Jump): its crew, the crest, the gate)
        if (d.setpiece && !jump) { try { jump = createHydeJump(R, { kind: d.setpiece, car, chase: () => chase, gunner: () => gunner, phone: !!R.isPhone?.() }); } catch (e) { console.warn('[hw-drive] set piece', e); } }
        chaseRef = chase;
        // (one named chaser: his closeness only, a 'MERCER' bar, not the police's HEAT skulls, SEEN or the damage card)
        if ((d.chaserCount || 1) === 1 && d.chaserKind !== 'police') prox = createProximity(W, R.castName(d.chaser) || d.chaser, chaserDist);
        chase?.on?.('caught', () => { caught = true; });
        chase?.on?.('lost', () => { R.juice?.alert?.('Lost them', { tone: 'green', sting: 'down', secs: 1.8 }); });
        R.juice?.alert?.(R.tokens(String(d.chaser)), { sub: 'On your tail. Drive.', tone: 'red', sting: 'up', jolt: 0.35 });
        R.M().chase = chase;
      } catch (e) { console.warn('[hw-drive] chaser', e); } };
    // (integrate: ui-driving-3's chaserAt when a ride names one, else ui-driving-2's head start (chaseDelay, 3 s))
    if (d.chaser) { const wait = d.chaserAt > 0 ? d.chaserAt : (d.chaseDelay ?? 3); if (wait > 0) R.delay(wait, t).then(startChase).catch(() => {}); else startChase(); }
    const objective = driverObjective(d.objective) || (taxi ? `**Drive** to **${dest.name}**.` : `**Drive** to **${dest.name}**.`);
    const legs = legsOf({ via, stops, dest });
    let end = null;
    // (1 Dec, the owner's play: the Waymo stopped at Ellis St at Leavenworth St inside a parked car. Every stop and the
    // destination keep their kerb clear while the ride runs: the traffic's hold zone (traffic.js hold: nothing is parked or
    // placed in one) round each, and a parked car already standing in one taken out of the street (TS.take); the hold is
    // given back as it was when the ride ends)
    const TSk = app.trafficSystem, zoneR = 14;
    const zones = TSk?.hold ? legs.filter((L) => !L.via && L.p && Number.isFinite(L.p.x) && Number.isFinite(L.p.z)).map((L) => ({ minX: L.p.x - zoneR, maxX: L.p.x + zoneR, minZ: L.p.z - zoneR, maxZ: L.p.z + zoneR })) : [];
    const clearKerbs = () => {
      if (!zones.length) return 0; let n = 0;
      // (the story's own kerb cars (streetkit.js parkedFleet: a block's dressing) taken off it for good: the Waymo waits
      // there after, hazards on)
      try { W.kerbClear?.(zones); } catch {}
      for (const v of TSk.parked || []) if (v.placed && !v.taken && zones.some((r) => v.x > r.minX - 2 && v.x < r.maxX + 2 && v.z > r.minZ - 2 && v.z < r.maxZ + 2)) { try { if (TSk.take(v)) n++; } catch {} }
      return n;
    };
    if (zones.length) { try { TSk.hold([...(TSk.__rects || []), ...zones]); } catch {} const n = clearKerbs(); R.M()?.log.push(['hw-kerb-clear', zones.length, n]); }
    // (and where he actually pulls in: the stop is reached 12 m or so off its point, and the car rolls on to the kerb. As
    // he slows near a stop (or has stopped at it), the kerb round the car is cleared too and stays clear)
    const nearStop = () => { const c = car.position; return legs.some((L) => !L.via && L.p && Math.hypot(c.x - L.p.x, c.z - L.p.z) < 45); };
    const kerbTick = zones.length ? setInterval(() => {
      if (gone) return;
      if ((S.state === 'arrived' || nearStop()) && Math.abs(car.speed || 0) < 8) {
        const c = car.position, r = 9, z = { minX: c.x - r, maxX: c.x + r, minZ: c.z - r, maxZ: c.z + r };
        if (!zones.some((q) => q.minX <= z.minX && q.maxX >= z.maxX && q.minZ <= z.minZ && q.maxZ >= z.maxZ)) { zones.push(z); try { TSk.hold([...(TSk.__rects || []), z]); } catch {} }
      }
      clearKerbs();
    }, 500) : null;
    // (C3.2, the owner: "cut the dead air everywhere ... a high-octane experience", and the coordinator's rule: a drive the
    // player drives is gameplay and is NEVER cut or teleported (the crash beats live there; its silences are filled with
    // talk, radio and banter instead). Only a non-interactive autopilot ride (d.autopilot: true, no input), in a paced world,
    // with every line said and nothing pending, not a chase or a set piece, may be cut after QUIET_CUT s of nothing: a dip
    // to black and the car at the kerb ahead of its last stop. ?quietcut=0 keeps every metre)
    let skipRest = false, quietAt = R.now(), jumping = false;
    const pacedDrive = !!W.pack?.def?.voice?.pace && d.autopilot === true && !d.chaser && !d.setpiece && !(d.during || []).length && !stops.length && d.quiet !== false && (() => { try { return new URLSearchParams(location.search).get('quietcut') !== '0'; } catch { return true; } })();
    const quietTick = pacedDrive ? setInterval(() => {
      if (gone || skipRest || jumping || S.state !== 'driving') return;
      const busy = talkBusy || !talkOver || !!W.calls?.talking || (W.voice?.left?.() || 0) > 0.05 || !!W.voice?.synthOn;
      if (busy) { quietAt = R.now(); return; }
      if (R.now() - quietAt < QUIET_CUT * 1000) return;
      const c = car.position; if (Math.hypot(c.x - dest.x, c.z - dest.z) < 140) return;
      jumping = true;
      (async () => {
        try { await ui.fade(1, 0.3); } catch {}
        try {
          if (!gone) {
            const nr = nearestRoad(app, dest) || { x: dest.x, z: dest.z, heading: car.heading };
            R.putPlayer({ x: nr.x, z: nr.z, heading: nr.heading ?? car.heading, name: 'here' }, 'car');
            car.speed = 0; car.vx = car.vz = car.slipV = 0; car.angularVel = 0; nearEnd = true; legK = legs.length;
            skipRest = true; R.M()?.log.push(['hw-quiet-cut', d.id || null, Math.round(Math.hypot(c.x - nr.x, c.z - nr.z))]);
          }
        } catch (e) { console.warn('[hw-drive] quiet cut', e); }
        try { await ui.fade(0, 0.4); } catch {}
        jumping = false;
      })();
    }, 250) : null;
    try {
      for (let k = 0; k < legs.length; k++) {
        if (skipRest) { end = { dest }; break; }
        const L = legs[k], next = legs[k + 1]?.p || null; legK = k;
        if (L.via) {
          await R.goTo(L.p, { type: d.type, id: d.id, radius: 40, stop: false, card: false }, t, { objective, needsCar: true, name: L.p.name,
            until: () => { if (caught) throw new R.Fail(R.tokens(d.why || `${d.chaser} caught you.`), 'caught'); return skipRest || viaDone(R.me(), L.p, next); } });
          continue;
        }
        const last = !!L.last;
        await R.goTo(L.p, { type: d.type, id: d.id, radius: d.radius || (last ? 12 : 10), stopSpeed: 4, card: false }, t, { objective, needsCar: true, name: L.stop ? L.stop.name : (d.toName || L.p.name),
          until: () => { if (caught) throw new R.Fail(R.tokens(d.why || `${d.chaser} caught you.`), 'caught'); if (skipRest) return true; if (last) nearEnd = Math.hypot(R.me().x - L.p.x, R.me().z - L.p.z) < 70; return false; } });
        if (L.stop) {
          say('stop'); audio.cue('chime'); R.ui.place?.(L.stop.name, taxi ? BRAND : '', 2.5); if (L.stop.set) R.applySet(L.stop.set);
          if (L.stop.exit) { end = { stop: L.stop }; break; }
          await R.delay(L.stop.secs ?? 3, t);
          continue;
        }
        end = { dest };
      }
      nearEnd = true; legK = legs.length;
      // (there: the chase is over, its car drives off out of view)
      if (chase) { try { chase.stop?.(); } catch {} if (R.M()?.chase === chase) R.M().chase = null; chase = null; }
      // ---- there: stopped at the kerb; the talk finishes (45 s at most), his foot on the brake
      S.state = 'arrived';
      const t1 = R.now();
      // (C2: a set piece's call on the car phone after the screen wakes (a side step `on: 'screen'`): the ride holds, him at
      // the wheel, until it is over (90 s at most), so the call is taken in the car and never on foot)
      // (C5.1.1, the owner 'stuck' at the Pier 45 gate (M09): 'screen:done' comes only when the call's side step returns,
      // long after the call has hung up, so his car sat held for the 90 s cap with nothing on screen. The call is over
      // once it has been heard (W.calls neither live nor talking) for 1.5 s; and the hold is 60 s at most with a call
      // (45 s without, as before))
      let callSeen = false, callGone = 0, screenAt = 0;
      const callPending = () => {
        if (!(d.setpiece && W.storyEvents?.screen && (d.during || []).some((x) => x && x.on === 'screen') && !W.storyEvents['screen:done'])) return false;
        if (!screenAt) screenAt = R.now();
        const on = !!(W.calls?.live || W.calls?.talking || W.calls?.state?.()?.id);
        if (on) { callSeen = true; callGone = 0; return true; }
        if (!callSeen) return R.now() - screenAt < 12000; // (the call not rung yet: 12 s from the screen waking for it to start)
        if (!callGone) callGone = R.now();
        return R.now() - callGone < 1500;
      };
      await R.wait(() => { car.speed *= 0.9; return (talkOver && !callPending()) || R.now() - t1 > (callPending() ? 60000 : 45000); }, t);
    } finally {
      gone = true; S.state = null; document.body.classList.remove('hw-driving'); if (dot) dot.remove(); if (quietTick) clearInterval(quietTick);
      if (kerbTick) clearInterval(kerbTick);
      if (zones.length) try { const cur = TSk.__rects || []; TSk.hold(cur.filter((r) => !zones.includes(r))); } catch {}
      if (police) { W.carF = carF0; W.hwNoExit = false; }
      if (taxi) { W.carF = carF0; W.hwNoExit = false; }
      if (HL && hl0) HL.intensity = hl0.i; for (const [sp, a, pn] of spots0) { sp.angle = a; sp.penumbra = pn; }
      if (safety) safety.stop(); if (prox) prox.stop(); if (gunner) { gunner.stop(); gunner = null; } if (jump) { try { jump.stop(); } catch {} jump = null; } if (ownCar) { try { restoreScreen(car.mesh || car.roadster?.anchor); } catch {} }
      setDriveMode(modeBefore, { cue: false, save: false });
      if (chase) { try { chase.stop?.(); } catch {} if (R.M()?.chase === chase) R.M().chase = null; }
      if (!end) { unseatAll(); }
    }
    if (d.drink && !drank) { drank = true; const k = d.drink.flag || 'drank'; R.M().state.flags[k] = true; R.M()?.log.push(['drink', k, !!d.drink.dosed, 'auto']); R.phone?.toast(police ? `${R.castName(d.driver) || 'He'} hands you the cup. You drink.` : 'You drink.', 2.6); }
    audio.cue(taxi ? 'complete' : 'door'); say('arrive');
    if (d.exit !== false) {
      try { await ui.fade(1, 0.35); } catch {}
      unseatAll();
      // (the mission's own car stays where he stopped it, for the next drive; any other is left as a story car at the kerb)
      if (own || ownCar) outOnKerb();
      else if (offRoad && taxi) {
        // (S4-U1: the Waymo parked in the lot on its mark, hazards on, kept (W.hwTaxi) until the walk; he is on foot by it)
        const mk = markOf(R, offRoad.key, 'waymo'), L = offRoad.lot;
        const at = mk ? { x: mk.x, z: mk.z, heading: mk.yaw ?? (L.heading ?? 0) } : { x: L.x + 14, z: L.z + 6, heading: L.heading ?? 0 };
        R.putPlayer({ x: at.x, z: at.z, heading: at.heading, name: 'here' }, 'car');
        await leaveAtKerb(modelId, { taxi, police, d, hazards: d.hazards !== false, at });
        outOnKerb();
        R.M()?.log.push(['hw-offroad', 'parked', Math.round(at.x), Math.round(at.z), !!mk]);
      }
      else {
        const C = await leaveAtKerb(modelId, { taxi, police, d, hazards: taxi ? d.hazards !== false : false });
        outOnKerb();
        // (a driver's car drives off with him in it; the Waymo waits with its hazards on)
        if (police && d.driveOff !== false) setTimeout(() => { if (W.hwTaxi === C) dismissTaxi(R, {}, null, { toast: false }); }, 3500);
      }
      try { await ui.fade(0, 0.45); } catch {}
    } else unseatAll();
    if (d.flag) R.M().state.flags[d.flag] = true;
    R.M()?.log.push(['robotaxi', 'arrived', end?.dest?.name || end?.stop?.name || dest.name]);
    if (end?.dest?.goto) return { goto: end.dest.goto };
    return undefined;
  }
  return { robotaxi: (d, t) => drive(d, t), ride: (d, t) => drive(d, t, { police: true }), dismiss: (d, t) => dismissTaxi(R, d, t), state: S, clearLeft, showCar, stage };
}
