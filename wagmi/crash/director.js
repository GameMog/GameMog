// Mog City (Goonstown B1): the crash director. A significant hit while boosting becomes a beat: the game's clock drops
// into slow motion, the camera cuts to a crash shot or two, the Low Sun crash bank plays, the blow lands harder on what
// it hits (so the hit car is thrown into the rest: the existing wrecks' pile-up, wrecks.js), and the chase camera comes
// back. Nothing is forced: it only answers a hit the player drove into, the controls stay live the whole time, and a
// cutscene, a directed shot or getting out ends it at once. Installed by crash/index.js for a world that asks (cine.chaos).
// Ported from Low Sun (github.com/Nizm/low-sun, MIT, Lovis Odin): the slow motion's ramps and holds (crash.js scaleDt
// 166-180, impact 986-1000: a target of 0.13-0.24, a hold of 1.5-4.5 s by severity, 7.5 s at most in a row), the
// thresholds (SERIEUX, RALENTI) and the cutting rules of crash_cam.js (a cut at the hit, one more for a big one, never
// the same shot twice running), rewritten in Mog City's world coordinates with its own building clearance (cs.segClear).
//   W.crash.director: { beats, last, shots, stats(), test }   (W.time.scale: the clock's rate, crash/index.js)
import * as THREE from 'three/webgpu';
import { createBank } from './bank.js';
import { installCoupes } from './coupe-traffic.js';
import { installPoliceSkins } from './police-traffic.js';
import { installHeroLight } from './herolight.js';
import { CREDITS } from '../credits.js';
import { createPileup } from './pileup.js';
import { createParts } from './parts.js';

// (?herolift=0: C3's night key and no paint lift, for a before still)
const NOLIFT = /[?&]herolift=0\b/.test(globalThis.location?.search || '');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
import { BEAT, BOOST_MEMORY, PUSH_K, isBeat, slowFor, stepSlow, shotsFor, chaosFull } from './beat-rules.js';
export { BEAT, BOOST_MEMORY, PUSH_K, isBeat, slowFor, stepSlow, shotsFor };

export function installDirector(W, api) {
  if (api.director) return api.director;
  const app = W.app, cm = app.controllerManager, cs = app.cameraSystem, cam = cs.camera, car = W.car, fx = api.fx;
  const tier = window.NYC?.quality?.tier || 'high', phone = tier === 'phone' || tier === 'low';
  const S = { ts: 1, hold: 0, target: 1, run: 0 };
  const Dr = api.director = { beats: 0, cuts: 0, last: null, log: [], S, shot: null, phone };
  let boostT = -1e9, realT = 0;
  const sinceBoost = () => (car.boosting ? 0 : realT - boostT);
  const boostRecent = () => sinceBoost() <= BOOST_MEMORY;
  api.slowScale = () => S.ts;
  api.pushK = (sp) => (boostRecent() && sp >= BEAT && !Dr.spared() ? PUSH_K : 1);
  // (the Low Sun crunch only inside a beat: every other hit keeps the game's own)
  Dr.inBeat = () => !!Dr.shot || S.hold > 0;
  // (the credits, a world with the crash director only: Low Sun's car and sounds, NOTICE's line)
  const LOWSUN = { what: 'Low Sun', who: 'Lovis Odin', note: 'Vehicle model and sound effects from Low Sun by Lovis Odin (github.com/Nizm/low-sun), used with permission of the author; not covered by Low Sun\'s MIT licence.', licence: null, licenceUrl: null, src: 'https://github.com/Nizm/low-sun' };
  for (const h of ['Vehicles', 'Crash sounds']) { let sec = CREDITS.find((c) => c.heading === h); if (!sec) { sec = { heading: h, lines: [] }; CREDITS.splice(CREDITS.findIndex((c) => c.heading === 'Vehicles') + (h === 'Vehicles' ? 0 : 1), 0, sec); } if (!sec.lines.includes(LOWSUN)) sec.lines.push(LOWSUN); }
  // (the shore highways' cars on the slowed clock as well: the city's own traffic already is, crash/index.js)
  // (and, B2, the rain and the trams: the city's weather and transit, cities/sf/js/main.js)
  for (const o of [app.highwayTraffic, app.weather, app.transit]) {
    if (!o || typeof o.update !== 'function' || o.update.__slow) continue;
    const inner = o.update; const f = function (dt, ...a) { return inner.call(this, typeof dt === 'number' ? dt * S.ts : dt, ...a); }; f.__slow = true; o.update = f;
  }
  // (the story's own clock, W.clock (pause.js): what the runner drives its cars, its tails and its timers by. Slowed with
  // the rest: the real time lost to slow motion taken off it, so it never runs backward)
  let lostMs = 0;
  const wrapClock = () => { const C = W.clock; if (!C || C.__slow) return; const now0 = C.now.bind(C); C.now = () => now0() - lostMs; C.__slow = true; };
  wrapClock();
  // (B2: the rigid bodies (Jolt, ~1.9 MB) fetched and built at an idle moment of the first drive, not at the first hit,
  // where they made the crash's own hitch)
  (window.requestIdleCallback || ((f) => setTimeout(f, 2500)))(() => { try { api.physics?.want?.(); } catch (e) { console.warn('[crash] physics preload', e); } }, { timeout: 8000 });
  const bank = api.bank = createBank(W);
  bank.load();
  // (Goonstown's own extras only where asked for (chaosFull): every other world keeps its traffic and its light)
  if (chaosFull(W)) {
    try { Dr.coupes = installCoupes(W, api, bank); } catch (e) { console.warn('[crash] coupes', e); }
    // (C5.4, the owner's note 25: the traffic's police cruisers are the world's police car, the interceptor)
    try { Dr.cops = installPoliceSkins(W); } catch (e) { console.warn('[crash] police skins', e); }
    try { Dr.hero = installHeroLight(W); } catch (e) { console.warn('[crash] hero light', e); }
  }
  // (C3.1, the owner: NO explosions and NO fire after a crash, anywhere: fire.js is no longer installed (no ignite, no
  // boom, no flash); the sparks, the glass and the flying parts stay)
  Dr.fire = null;
  try { Dr.pileup = createPileup(W, api, { phone }); } catch (e) { console.warn('[crash] pileup', e); }
  try { Dr.parts = createParts(W, api, { phone }); } catch (e) { console.warn('[crash] parts', e); }

  /* ------------------------------------------------------------- the bars -- */
  const css = document.createElement('style');
  css.textContent = `#wg-crashbars { position: fixed; inset: 0; pointer-events: none; z-index: 30; }
#wg-crashbars i { position: absolute; left: 0; right: 0; height: 9vh; background: #000; transform: scaleY(0); transition: transform .16s ease-out; }
#wg-crashbars i:first-child { top: 0; transform-origin: top; } #wg-crashbars i:last-child { bottom: 0; transform-origin: bottom; }
body.wg-crashcam #wg-crashbars i { transform: scaleY(1); }
body.wg-crashcam > :not(#canvas-container):not(#wg):not(#wg-crashbars):not(script):not(style):not(#loading-overlay), body.wg-crashcam #wg > :not(.wg-cap):not(.wg-line):not(.wg-call):not(.wg-caller):not(.wg-phone):not(.wg-bar):not(.wg-fade) { opacity: 0 !important; transition: opacity .12s; }`;
  document.head.appendChild(css);
  const bars = document.createElement('div'); bars.id = 'wg-crashbars'; bars.innerHTML = '<i></i><i></i>'; document.body.appendChild(bars);

  /* -------------------------------------------------------- the shots ---- */
  const ground = (x, z) => { const y = cm.getGroundHeight ? cm.getGroundHeight(x, z, 'car') : 0; return Number.isFinite(y) ? y : car.position.y; };
  const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _look = new THREE.Vector3();
  // the line from the subject to the lens clear of the buildings and the street's things, and the lens over the ground
  // (a lens never in or against another car: the city's cars, the parked ones, the mission's, within PAD m of its box)
  function inBody(pos, pad = 0.9) {
    if (!api.bodies) return false;
    for (const [x, z, yaw, hw, hl] of api.bodies(pos.x, pos.z, 8)) {
      if (Math.hypot(x - car.position.x, z - car.position.z) < 0.5) continue;
      const dx = pos.x - x, dz = pos.z - z, c = Math.cos(yaw), s2 = Math.sin(yaw), lx = dx * c - dz * s2, lz = dx * s2 + dz * c;
      if (Math.abs(lx) < hw + pad && Math.abs(lz) < hl + pad && pos.y < 2.6 + pad) return true;
    }
    return false;
  }
  function clear(look, pos) {
    if (pos.y < ground(pos.x, pos.z) + 0.3 || inBody(pos)) return 0;
    _p.set(look.x, look.y, look.z); _q.set(pos.x, pos.y, pos.z);
    return cs.segClear ? cs.segClear(_p, _q, car) : 1;
  }
  // a shot's lens and look at real time u (s since the cut), from the frame of the hit B: { M (the middle of it), F (the
  // car's way at the hit), R (its right), side, gy (the ground), k (a size: 1, less for a tight street) }
  const SHOTS = {
    // a side dolly: level with the hit, the camera gliding on along the way the car was going
    // (C2, the Hyde Street Jump: the side dolly opened out, 20 m off the street and a little up, wide enough for his car
    // over the cable car and the Goon car's fall behind it in one frame)
    // (C2, the jump from below: a lens at the road, 8 m off the car's line beside the cable car, looking up at the car
    // as it flies over it; it dollies a little with the car, the car a third of the frame or more)
    lowside: { len: 3.2, fov: 38, pose(B, u, o) { const d = 8 * B.k; o.pos.set(B.M.x + B.R.x * B.side * d - B.F.x * 4 + B.F.x * u * 3, B.gy + 0.45, B.M.z + B.R.z * B.side * d - B.F.z * 4 + B.F.z * u * 3); } },
    sidewide: { len: 3.4, fov: 50, pose(B, u, o) { const d = 20 * B.k; o.pos.set(B.M.x + B.R.x * B.side * d - B.F.x * 6 + B.F.x * u * 2.2, B.gy + 2.4, B.M.z + B.R.z * B.side * d - B.F.z * 6 + B.F.z * u * 2.2); } },
    side: { len: 1.6, fov: 36, pose(B, u, o) { const d = 9 * B.k; o.pos.set(B.M.x + B.R.x * B.side * d - B.F.x * 2 + B.F.x * u * 1.6, B.gy + 1.1, B.M.z + B.R.z * B.side * d - B.F.z * 2 + B.F.z * u * 1.6); } },
    // (B2: at 0.62 m, not 0.45: lower, the lens saw under a car to a seated driver's feet through its floor)
    // low three-quarter front: down at the bumper, ahead of the car and off to one side, it comes at the lens
    low34: { len: 1.5, fov: 42, pose(B, u, o) { const d = 7.5 * B.k; o.pos.set(B.C.x + B.F.x * d + B.R.x * B.side * 4 * B.k, B.gy + 0.62, B.C.z + B.F.z * d + B.R.z * B.side * 4 * B.k); } },
    // high and wide: the whole of it from up over the street, pushing in
    wide: { len: 1.7, fov: 48, pose(B, u, o) { const d = 1 - u * 0.05; o.pos.set(B.M.x - B.F.x * 9 * B.k * d + B.R.x * B.side * 10 * B.k * d, B.gy + B.hi * d, B.M.z - B.F.z * 9 * B.k * d + B.R.z * B.side * 10 * B.k * d); } },
    // an orbit round the car at head height
    orbit: { len: 1.8, fov: 40, pose(B, u, o) { const a = B.a0 + B.side * u * 0.5, r = 7 * B.k; o.pos.set(B.C.x + Math.sin(a) * r, B.gy + 1.8, B.C.z + Math.cos(a) * r); } },
    // (B2, crash_cam.js's other four) at the wheel: down at the tyres beside the front wheel, long lens
    wheel: { len: 1.4, fov: 30, pose(B, u, o) { const d = 2.6 * B.k; o.pos.set(B.C.x + B.R.x * B.side * d + B.F.x * (1.4 + u * 0.4), B.gy + 0.5, B.C.z + B.R.z * B.side * d + B.F.z * (1.4 + u * 0.4)); } },
    // a low pursuit: behind and a little off the car's line, at the bumper, following it
    pursuit: { len: 1.6, fov: 46, pose(B, u, o) { const d = 6 * B.k; o.pos.set(B.C.x - B.F.x * d + B.R.x * B.side * 0.9, B.gy + 0.7, B.C.z - B.F.z * d + B.R.z * B.side * 0.9); } },
    // the corner camera: a fixed lens at the nearest corner, long, as a street camera sees it
    corner: { len: 1.8, fov: 28, pose(B, u, o) { const k = B.k; o.pos.set(B.M.x - B.F.x * 15 * k + B.R.x * B.side * 9 * k, B.gy + 2.6, B.M.z - B.F.z * 15 * k + B.R.z * B.side * 9 * k); } },
    // the crane: up and away over the wreck as it settles
    // (B2: the explosion from the street: low and close, the fireball towering over the lens)
    boomlow: { len: 2.2, fov: 58, pose(B, u, o) { const d = 9 * B.k - u * 0.6; o.pos.set(B.M.x - B.F.x * d + B.R.x * B.side * 2.5 * B.k, B.gy + 0.55, B.M.z - B.F.z * d + B.R.z * B.side * 2.5 * B.k); } },
    // (C3.1, the owner's Low Sun crash: two more lenses. The smash: right at the blow, long lens, a beat of a second;
    // the top: straight down over the car as it goes over, turning with it)
    impact: { len: 0.75, fov: 26, pose(B, u, o) { const d = 4.2 * B.k; o.pos.set(B.I.x + B.R.x * B.side * d - B.F.x * 1.2 + B.F.x * u * 0.5, B.gy + 0.95, B.I.z + B.R.z * B.side * d - B.F.z * 1.2 + B.F.z * u * 0.5); } },
    top: { len: 1.8, fov: 46, pose(B, u, o) { const a = B.a0 + u * 0.6 * B.side, r = 2.5 * B.k; o.pos.set(B.C.x + Math.sin(a) * r, B.gy + 11 * B.k + u * 1.5, B.C.z + Math.cos(a) * r); } },
    crane: { len: 2.0, fov: 44, pose(B, u, o) { const h = 4.5 + u * 4.5, k = B.k * (B.lookAt ? 1.6 : 1); o.pos.set(B.M.x - B.F.x * 7 * k + B.R.x * B.side * 3 * k, B.gy + h, B.M.z - B.F.z * 7 * k + B.R.z * B.side * 3 * k); } },
  };
  // a shot placed: the first side and size that keeps the whole shot clear (its start, middle and end), else null
  function place(name, B) {
    const sh = SHOTS[name], o = { pos: new THREE.Vector3() };
    for (const k of [1, 0.75, 0.55]) for (const side of [B.side0, -B.side0]) {
      const T = { ...B, k, side }; let ok = true;
      for (const u of [0, sh.len * 0.5, sh.len]) {
        sh.pose(T, u, o);
        _look.set(B.C.x, B.gy + 0.7, B.C.z);
        if (clear(_look, o.pos) < 0.97) { ok = false; break; }
      }
      if (ok) return { name, B: T, len: sh.len, fov: sh.fov };
    }
    return null;
  }
  function frameOf(d) {
    const h = car.heading, F = { x: Math.sin(h), z: Math.cos(h) }, R = { x: Math.cos(h), z: -Math.sin(h) };
    const C = { x: car.position.x, z: car.position.z }, I = { x: Number.isFinite(d.x) ? d.x : C.x, z: Number.isFinite(d.z) ? d.z : C.z };
    const M = { x: (C.x + I.x) / 2, z: (C.z + I.z) / 2 };
    // (the side the hit is on, from the car: the camera opposite it, so the blow faces the lens)
    const sd = (I.x - C.x) * R.x + (I.z - C.z) * R.z, side0 = Math.abs(sd) > 0.3 ? -Math.sign(sd) : Math.random() < 0.5 ? 1 : -1;
    return { F, R, C, I, M, side0, side: side0, k: 1, gy: ground(C.x, C.z), hi: 9, a0: Math.atan2(R.x * side0, R.z * side0) };
  }

  /* -------------------------------------------------------- the beat ----- */
  const V = { pos: new THREE.Vector3(), look: new THREE.Vector3(), lookS: new THREE.Vector3(), fov: 40, shake: 0 };
  // (the story bible: the robotaxi (a real, licensed brand) is never harmed or blamed: no beat while the player drives it,
  // nor any car the world names in cine.chaos.never; its ordinary contact stays)
  const chaosDef = W.pack?.ok && typeof W.pack.def?.cine?.chaos === 'object' ? W.pack.def.cine.chaos : {};
  const NEVER = new Set(['waymo', 'driftline-robotaxi', ...(Array.isArray(chaosDef.never) ? chaosDef.never : [])]);
  const worn = () => { const id = String(car.roadster?.__worn?.id || ''); return id.includes('@') ? id.split('@').pop() : null; };
  Dr.spared = () => { const w = worn(); return !!(w && NEVER.has(w)) || /robotaxi/.test(String(W.mission?.run?.()?.type || '')); };
  // (C2: W.setpieceCam, a set piece holding the lens itself (the Hyde Street wreck): no cut of ours over it)
  function quiet() { return !!(W.setpieceCam || Dr.spared() || W.cutscene || W.directed || W.paused || W.storyrun?.director?.active || cm.activeMode !== 'car' || car.mesh?.visible === false); }
  // (C2, Goonstown: flat glass. A transmissive GLB glass (the cars' 0.92) in view sends three's scene pass back for a copy
  // of the frame mid-pass (LoadOp load on its transient MSAA target): WebGPU dropped every frame of a crash shot with
  // such a car in it (the frozen crane at Hyde St, C1's frozen chase crash). In this world every transmissive material
  // is swapped, once, for a clone: no transmission, the same tint blended, its reflections kept. At every cut and every
  // 3 s (cars that came in since). Opt-in: the pack's cine.flatGlass, or the Goonstown world)
  const flatOn = !/[?&]noflatglass/.test(location.search) && !!(W.pack?.ok && (W.pack.def?.cine?.flatGlass === true || (W.pack.def?.id === 'hotel-week' && W.pack.def?.cine?.flatGlass !== false)));
  const flatOf = new WeakMap(), seenMesh = new WeakSet();
  const flat = (m) => { if (!m || !(m.transmission > 0)) return m; let c = flatOf.get(m); if (!c) { c = m.clone(); c.transmission = 0; c.transparent = true; c.opacity = Math.min(m.opacity ?? 1, 0.42); c.depthWrite = false; flatOf.set(m, c); flatOf.set(c, c); } return c; };
  let flatN = 0;
  function flatGlass() {
    if (!flatOn) return;
    app.scene.traverse((o) => {
      if (!o.isMesh || seenMesh.has(o) || !o.material) return;
      seenMesh.add(o);
      const was = o.material; o.material = Array.isArray(was) ? was.map(flat) : flat(was);
      if (o.material !== was) flatN++;
    });
  }
  Dr.flatGlass = () => { flatGlass(); return { on: flatOn, swapped: flatN }; };
  function cutTo(sh) {
    try { flatGlass(); } catch (e) { console.warn('[crash] flat glass', e); }
    Dr.shot = { ...sh, t: 0, dt: 1 / 60, n: (Dr.shot ? Dr.shot.n : 0) + 1, check: 0 };
    Dr.cuts++;
    document.body.classList.add('wg-crashcam');
    { const c0 = sh.B.fixed ? sh.B.C : car.position; V.lookS.set(c0.x, sh.B.gy + 0.7, c0.z); }
    V.shake = Dr.shot.n === 1 ? 1 : 0.3;
    Dr.log.push({ t: +realT.toFixed(2), cut: sh.name, side: sh.B.side, k: sh.B.k });
  }
  // (a police car's strobes close to the lens flood a crash shot red and blue: while the crash camera is on, every
  // saturated coloured light within 30 m of the hit gives a third of what its own code asks of it)
  const tamed = new WeakSet(), CAP = 0.32;
  function tameLights(x, z) {
    app.scene.traverse((o) => {
      if (!o.isLight || o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight || tamed.has(o)) return;
      const c = o.color, mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b); if (mx <= 0 || (mx - mn) / mx < 0.55) return;
      const p = o.getWorldPosition(_p); if (Math.hypot(p.x - x, p.z - z) > 30) return;
      let raw = o.intensity; tamed.add(o);
      Object.defineProperty(o, 'intensity', { configurable: true, get: () => raw * (Dr.shot ? CAP : 1), set: (v) => { raw = v; } });
    });
  }
  function endShots() {
    if (!Dr.shot) return;
    Dr.shot = null; Dr.queue = null;
    document.body.classList.remove('wg-crashcam');
    // (the chase view has run behind the cut all along: back to it in one cut)
    Dr.log.push({ t: +realT.toFixed(2), cut: 'chase' });
  }
  // (C3.1: how many cuts a beat may make, and the pieces it throws: more of everything, a phone a little less)
  const CUTS = phone ? 4 : 6;
  function beat(d, sev) {
    Dr.beats++;
    const sl = slowFor(sev);
    S.target = Math.min(S.target < 1 && S.hold > 0 ? S.target : 1, sl.target); S.hold = Math.max(S.hold, sl.hold);
    api.hitStop?.(0.08, 0.04);
    const pos = [Number.isFinite(d.x) ? d.x : car.position.x, 0.7, Number.isFinite(d.z) ? d.z : car.position.z];
    bank.beat(sev, pos, { roll: sev > 20 && d.kind === 'car' });
    const fw = [Math.sin(car.heading), Math.cos(car.heading)];
    // (the pieces it sheds: a bumper, the bonnet, a door, a mirror, a wheel, by how hard: parts.js. C3.1: a second wave
    // as the struck car goes over, and a third off his own car, the way the blow came back)
    try { Dr.parts?.burst(d.v || null, pos[0], pos[2], sev * 1.25, fw); } catch (e) { console.warn('[crash] parts', e); }
    Dr.later = [{ at: 0.35, f: () => Dr.parts?.burst(d.v || null, pos[0], pos[2], sev, [-fw[1], fw[0]]) }, { at: 0.7, f: () => Dr.parts?.burst(null, car.position.x, car.position.z, sev * 0.7, [-fw[0], -fw[1]]) }];
    // (the traffic coming up on it: the pile-up, pileup.js)
    try { Dr.pileup?.start(pos[0], pos[2]); } catch (e) { console.warn('[crash] pileup', e); }
    // (more of what flies: glass, plastic and sparks by the boost's weight. C3.1: twice the glass, a shower of the struck
    // car's windows high up, and the sparks off both cars)
    if (fx) {
      const g = phone ? 0.4 : 1, vx = fw[0] * car.speed * 0.5, vz = fw[1] * car.speed * 0.5;
      fx.bits(pos[0], 0.9, pos[2], vx, vz, Math.round(clamp(sev * 1.8, 30, 90) * g), 'glass');
      fx.bits(pos[0], 1.5, pos[2], vx * 0.4, vz * 0.4, Math.round(clamp(sev * 1.0, 20, 50) * g), 'glass');
      fx.bits(pos[0], 0.7, pos[2], vx * 0.7, vz * 0.7, Math.round(clamp(sev * 0.6, 12, 36) * g), 'plastic');
      fx.spark(pos[0], 0.6, pos[2], -fw[1], fw[0], Math.round(clamp(sev * 2.2, 30, 96) * g), 8 + sev * 0.25);
      fx.spark(pos[0], 0.5, pos[2], fw[1], -fw[0], Math.round(clamp(sev * 1.2, 16, 60) * g), 6 + sev * 0.2);
    }
    const B = frameOf(d), list = shotsFor(d.kind, d.front ?? 0, Dr.lastFirst);
    // (C3.1: the smash first, right at the blow, then the shot for the kind of hit, then the rest in a varied order, the
    // top-down while it goes over among them: CUTS in all, as far as the hold lasts)
    const head = list.slice(0, 2), tail = list.slice(2).sort(() => Math.random() - 0.5);
    const order = ['impact', ...head, 'top', ...tail];
    let first = null;
    for (const n of order) { first = place(n, B); if (first) break; }
    if (!first) first = place('wide', { ...B, hi: 15 });
    Dr.last = { kind: d.kind, speed: +d.speed.toFixed(1), sev: +sev.toFixed(1), at: [Math.round(pos[0]), Math.round(pos[2])], shots: [], target: S.target, hold: +S.hold.toFixed(2) };
    if (!first) { Dr.log.push({ t: +realT.toFixed(2), cut: 'none (no clear shot)' }); return; }
    if (first.name !== 'impact') Dr.lastFirst = first.name; else Dr.lastFirst = head[0];
    Dr.queue = order.filter((n) => n !== first.name).slice(0, CUTS - 1).map((n) => () => place(n, frameOf(d)));
    try { tameLights(pos[0], pos[2]); } catch (e) { console.warn('[crash] lights', e); }
    cutTo(first); Dr.last.shots.push(first.name);
  }
  // (Goonstown C2: a story's set piece asks for the beat itself (the Hyde Street Jump): slow motion to `target` held
  // `hold` s, the bars and the crash shots placed round `at` (the first of `shots` that is clear, then the rest in turn),
  // looking at `lookAt` [x, y over the ground, z] if given. Nothing else changes: only a set piece calls it)
  Dr.cue = (o = {}) => {
    if (W.cutscene || W.directed || cm.activeMode !== 'car') return null;
    S.target = Math.min(S.target < 1 && S.hold > 0 ? S.target : 1, o.target ?? 0.2); S.hold = Math.max(S.hold, o.hold ?? 2.4);
    const at = o.at || { x: car.position.x, z: car.position.z };
    const B = frameOf({ x: at.x, z: at.z, kind: 'car' });
    if (Number.isFinite(o.side)) { B.side0 = B.side = o.side; }
    if (o.hi) B.hi = o.hi;
    if (o.lookAt) B.lookAt = o.lookAt;
    // (a subject of its own (the Goon car's wreck), not his car: the frame's middle, its ground and its look there)
    if (o.subject) { const q = { x: o.subject.x, z: o.subject.z }; B.C = { ...q }; B.I = { ...q }; B.M = { ...q }; B.gy = ground(q.x, q.z); B.fixed = true; }
    // (and one that moves (the tumbling car): the look follows it, B.track { x, y, z })
    if (o.track) B.track = o.track;
    const names = (o.shots || ['side', 'wide']).filter((n) => SHOTS[n]);
    let first = names.map((n) => place(n, B)).find(Boolean);
    // (a subject of its own with no clear lens round it on a steep street: the crane anyway, up over it, unchecked)
    if (!first && o.subject) first = { name: 'crane', B: { ...B, k: 1.2, side: B.side0 }, len: 2.0, fov: 44, forced: true };
    Dr.log.push({ t: +realT.toFixed(2), cue: o.name || 'cue', shot: first?.name || null, forced: !!first?.forced });
    if (!first) return null;
    if (o.len) first.len = o.len;
    Dr.queue = names.filter((n) => n !== first.name).map((n) => () => { const s = place(n, { ...B }); if (s && o.len2) s.len = o.len2; return s; });
    cutTo(first);
    Dr.last = { kind: 'cue', name: o.name || 'cue', shots: [first.name], target: S.target, hold: +S.hold.toFixed(2) };
    return first.name;
  };
  // (C3.1: a set piece's blaze is gone with the fire: no fire, no explosion, anywhere)
  Dr.blaze = () => null;
  // (a probe's beat: a boost hit ahead of the car, as the hit event gives one (the test page and hw probes only))
  Dr.test = (o = {}) => { const h = car.heading, d = { kind: 'car', speed: 40, x: car.position.x + Math.sin(h) * 2.6, z: car.position.z + Math.cos(h) * 2.6, front: -1, ...o }; beat(d, d.speed * 1.3); return Dr.last; };
  api.on('hit', (d) => {
    if (quiet() || !(d.speed > 0)) return;
    const beatHit = isBeat(d, sinceBoost());
    if (!beatHit) return;
    const sev = d.speed * 1.3;
    Dr.log.push({ t: +realT.toFixed(2), beatHit: d.kind, speed: +d.speed.toFixed(1), threshold: BEAT });
    {
      if (Dr.shot || S.hold > 0) {
        // (a pile-up: the hits that follow in the same beat hold the slow motion on, up to Low Sun's 7.5 s)
        S.hold = Math.max(S.hold, Math.min(1.6, 0.6 + sev * 0.02)); bank.hit({ pos: [d.x, 0.7, d.z], vol: d.speed / 16 });
        Dr.log.push({ t: +realT.toFixed(2), more: d.kind, speed: +d.speed.toFixed(1) });
        return;
      }
      beat(d, sev);
    }
  });

  /* ---------------------------------------------------- the crash key ---- */
  // (a night crash shot is lit like one: a warm key on the car from the lens's side and above, only while a crash shot
  // is on; made now, at nothing, so its shaders are built with the first drive and never at the hit. Not on a phone)
  const key = phone ? null : new THREE.PointLight(0xffd6a8, 0, 13, 1.8);
  if (key) { key.name = 'crash-key'; key.castShadow = false; app.scene.add(key); }
  const keyAt = (k) => {
    if (!key) return;
    const want = Dr.shot ? 26 * k : 0; key.intensity += (want - key.intensity) * 0.25;
    if (Dr.shot) { const T = Dr.shot.B.track, C = (T && Number.isFinite(T.x)) ? { x: T.x, y: Number.isFinite(T.y) ? T.y : car.position.y, z: T.z } : car.position; key.position.set(lerp(C.x, cam.position.x, 0.35), C.y + 3.2, lerp(C.z, cam.position.z, 0.35)); }
  };
  /* ------------------------------------------------- the camera override -- */
  // over the city's camera, after it has run (so the chase view behind is fresh when the shots end), before the traffic
  // and the draw read it. Re-hooked should another camera hook have put back an older update over it
  let ran = false;
  const hook = () => {
    const prev = cs.update;
    const mine = function (dt, el) {
      const r = prev.call(this, dt, el);
      ran = true;
      try { if (Dr.shot) apply(dt); } catch (e) { console.error('[crash] cam', e); endShots(); }
      return r;
    };
    mine.__crashCam = true; cs.update = mine;
  };
  hook();
  // (C2: and once more right before the frame is drawn (the render pipeline's own render), so a shot holds whatever
  // re-wrapped the camera's update in between (a call's insert, the impairment's sway restoring an older update): a crash
  // shot was found drawn on the chase view while its lens stood placed)
  { const rp = app.renderPipeline; if (rp && typeof rp.render === 'function' && !rp.render.__crashCam) { const r0 = rp.render.bind(rp); const wrapped = function (...a) { try { if (Dr.shot) apply(Dr.shot.dt || 1 / 60); } catch (e) { console.error('[crash] cam (draw)', e); endShots(); } return r0(...a); }; wrapped.__crashCam = true; rp.render = wrapped; } }
  function apply(dt) {
    const sh = Dr.shot, B = sh.B; sh.dt = dt;
    // (the clock's real seconds: the shots keep their own pace while the world crawls)
    // (the low front and the orbit keep with the car as it is thrown, eased: the side dolly and the wide hold the street)
    if (!B.fixed && /^(low34|orbit|wheel|pursuit|top)$/.test(sh.name)) { const k = 1 - Math.exp(-dt * 3); B.C = { x: lerp(B.C.x, car.position.x, k), z: lerp(B.C.z, car.position.z, k) }; }
    SHOTS[sh.name].pose(B, sh.t, V);
    const C = car.position;
    if (B.track && Number.isFinite(B.track.x)) { V.look.set(B.track.x, (Number.isFinite(B.track.y) ? B.track.y : B.gy) + 0.8, B.track.z); }
    else if (B.lookAt) V.look.set(B.lookAt[0], B.gy + B.lookAt[1], B.lookAt[2]);
    else if (sh.name === 'impact') V.look.set(B.I.x, B.gy + 0.7, B.I.z); // (C3.1: the smash looks at the blow itself)
    else V.look.set(lerp(C.x, B.M.x, 0.35), car.air ? C.y + 0.6 : B.gy + 0.75, lerp(C.z, B.M.z, 0.35)); // (C2: a car in the air looked at where it flies)
    V.lookS.lerp(V.look, 1 - Math.exp(-sh.dt * 7));
    if (V.shake > 0.002) { const a = V.shake * V.shake * 0.12, t = realT * 61; V.pos.x += Math.sin(t * 1.3) * a; V.pos.y += Math.sin(t * 1.9 + 1) * a; }
    cam.position.copy(V.pos); cam.up.set(0, 1, 0); cam.lookAt(V.lookS);
    // (an upright phone: the lens opened out so the crash keeps its width, as the cutscenes' portrait rule does)
    const asp = cam.aspect || 16 / 9, fov = asp < 1 ? Math.min(78, sh.fov * (1 + 0.9 * (1 - asp))) : sh.fov;
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cs.currentPos.copy(cam.position);
    keyAt(Dr.hero ? Dr.hero.U.night.value * 0.8 + 0.2 : 1);
  }

  /* ----------------------------------------------------- every frame ----- */
  let lastNow = performance.now(), flatT = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
    if (W.paused) return;
    realT += dt;
    if (flatOn && (flatT -= dt) <= 0) { flatT = 3; try { flatGlass(); } catch {} }
    if (car.boosting && cm.activeMode === 'car') boostT = realT;
    if (quiet()) { if (Dr.shot) endShots(); if (S.hold > 0 && (W.cutscene || cm.activeMode !== 'car')) { S.hold = 0; S.ts = 1; } }
    stepSlow(S, dt);
    if (S.ts < 1) { lostMs += (1 - S.ts) * dt * 1000; wrapClock(); }
    bank.update(S.ts);
    W.audio?.slowmo?.(S.ts);
    if (!ran && Dr.shot) hook();
    if (!Dr.shot && key && key.intensity > 0.01 && !(Dr.hero?.chaseKey?.() > 0)) keyAt(1);
    // (C2.1: at night, in the chase, a rim key from behind the lens on his car (Dr.hero.chaseKey: every car in Goonstown))
    // (C3.1: stronger and from nearer the lens, a little to its side, so the near flank of the car (the patrol car's white
    // doors) catches it as well as the roof)
    if (!Dr.shot && key) { const ck = Dr.hero?.chaseKey?.() || 0; if (ck > 0 || key.intensity > 0.01) { const C = car.position, P = cam.position, sx = Math.cos(car.heading) * 1.4, sz = -Math.sin(car.heading) * 1.4; if (NOLIFT) { key.intensity += (9 * ck - key.intensity) * 0.2; key.position.set(lerp(C.x, P.x, 0.55), Math.max(C.y, P.y) + 1.6, lerp(C.z, P.z, 0.55)); } else { key.intensity += (18 * ck - key.intensity) * 0.2; key.position.set(lerp(C.x, P.x, 0.7) + sx, Math.max(C.y, P.y) + 1.1, lerp(C.z, P.z, 0.7) + sz); } } }
    if (Dr.later && Dr.later.length) { Dr.laterT = (Dr.laterT || 0) + dt * S.ts; for (let i = Dr.later.length - 1; i >= 0; i--) if (Dr.laterT >= Dr.later[i].at) { try { Dr.later[i].f(); } catch (e) { console.warn('[crash] later', e); } Dr.later.splice(i, 1); } if (!Dr.later.length) Dr.laterT = 0; }
    ran = false;
    const sh = Dr.shot;
    if (sh) {
      sh.t += dt; sh.dt = dt; V.shake = Math.max(0, V.shake - dt * 3);
      // (the subject lost behind something mid-shot: on to the next shot, or back to the chase)
      if ((sh.check -= dt) <= 0) { sh.check = 0.1; const sc = sh.B.fixed ? sh.B.C : car.position; _look.set(sc.x, sh.B.gy + 0.7, sc.z); if (!sh.forced && sh.name !== 'crane' && sh.t > 0.15 && clear(_look, cam.position) < 0.85) sh.t = sh.len; }
      if (sh.t >= sh.len) {
        let next = null;
        while (Dr.queue && Dr.queue.length && !next) next = Dr.queue.shift()();
        if (next && S.hold > 0.3) { cutTo(next); Dr.last?.shots.push(next.name); } else endShots();
      }
    }
    try { Dr.hero?.update(dt); } catch (e) { console.warn('[crash] hero light', e); Dr.hero = null; }
    try { Dr.parts?.update(dt * S.ts); } catch (e) { console.warn('[crash] parts', e); Dr.parts = null; }
    try { Dr.pileup?.update(dt * S.ts); } catch (e) { console.warn('[crash] pileup', e); Dr.pileup = null; }
    try { Dr.coupes?.update(dt); } catch (e) { console.warn('[crash] coupes', e); Dr.coupes = null; }
  }
  requestAnimationFrame(tick);
  Dr.stats = () => ({ beats: Dr.beats, cuts: Dr.cuts, ts: +S.ts.toFixed(3), hold: +S.hold.toFixed(2), shot: Dr.shot?.name || null, last: Dr.last, bank: bank.stats(), coupes: Dr.coupes?.stats?.() || null, hero: Dr.hero?.stats?.() || null, fire: null, pileup: Dr.pileup?.stats?.() || null, parts: Dr.parts?.stats?.() || null, log: Dr.log.slice(-12) });
  console.log('[crash] director in' + (phone ? ' (phone caps)' : ''));
  return Dr;
}
