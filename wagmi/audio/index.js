// Mog City: the city's sound: one mixer for everything, NYC ambience, car and traffic sound, sirens, hits (WAGMI.audio). Installed by game.js.
//   WAGMI.audio.play(name, { pos: [x, y, z], vol, rate, ...its own })   a one-shot (sounds.js), placed if pos is given
//   WAGMI.audio.loop(name, { pos, vol, rate }) -> { set({ pos, vol, rate, ... }), stop(secs) }   a loop (loops.js)
//   WAGMI.audio.duck(bus, amount, secs)   dip a bus ('music', 'amb', 'sfx', 'voice') by amount for secs
//   WAGMI.audio.bus.master / .sfx / .amb / .music / .voice   GainNodes to connect into; WAGMI.audio.ctx the context
//   WAGMI.audio.unlock()   (any key or click does it)
// Every frame, from the game: the camera is the ears; the city's bed follows where it is (city.js), the nearest traffic
// and any police on a call get voices and horns (traffic.js), Dan's car sings while he drives it (playercar.js), his
// feet make steps (steps.js), and a crash in the car is heard. ?noaudio leaves all of it out (the fight's and the
// cutscenes' sounds then make their own contexts as before).
import { createMixer } from './core.js';
import { createEngine } from './engine.js';
import { createCity } from './city.js';
import { createTraffic } from './traffic.js';
import { createPlayerCar } from './playercar.js';
import { createSteps } from './steps.js';
import { createAmbience } from './ambience.js';
import { createMotors } from './motors.js';
import { warmCrunch } from './crunch.js';
import { world } from '../world/index.js'; import { importRetry } from '../net.js';

const NOOP = { set() { return NOOP; }, stop() {} };

export function install(W) {
  if (/[?&]noaudio\b/.test(location.search)) {
    W.audio = { ctx: null, bus: null, play() { return null; }, loop() { return NOOP; }, duck() {}, force() {}, unlock() {}, volume() {}, ready: false };
    return;
  }
  let M = null, E = null, city = null, traffic = null, car = null, steps = null, air = null, unlocked = false;
  function ensure() {
    if (M) return M;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try {
      // (touch-first devices get a bigger output buffer: on a busy phone a small one runs dry and crackles)
      let touchFirst = false;
      // (and a browser that says it is mobile: a Galaxy Z Fold 5's S Pen reports a fine pointer, so it got the small
      // 'interactive' buffer, 4 ms, and crackled; the same rule as js/gfx-auto.js isPhone)
      try {
        const mob = navigator.userAgentData?.mobile ?? /\b(Android|iPhone)\b.*\bMobile\b/.test(navigator.userAgent || '');
        touchFirst = matchMedia('(pointer: coarse)').matches && (!matchMedia('(any-pointer: fine)').matches || !!mob);
      } catch (e) { /* old browsers */ }
      M = createMixer(new AC({ latencyHint: touchFirst ? 'playback' : 'interactive' }));
      // (the traffic's engines and the crash's metal: their sound baked a slice at a time in idle moments from now)
      M.motors = createMotors(M); M.motors.warm();
      warmCrunch(M);
      E = createEngine(M);
      city = createCity(M, E); traffic = createTraffic(M, E); car = createPlayerCar(M, E); steps = createSteps(E);
      // (a Hometown town's own air under the street: its hum, far traffic, the L, the water, the night's lit places: ambience.js)
      try { air = createAmbience(M, E, W); } catch (e) { console.warn('[audio] ambience', e); air = null; }
    } catch (e) { console.warn('[audio] no sound:', e); M = null; }
    return M;
  }
  function unlock() {
    const m = ensure(); if (!m) return null;
    unlocked = true; watch();
    if (m.ctx.state !== 'running' && document.visibilityState !== 'hidden' && !paused) m.ctx.resume().catch(() => {});
    return m.ctx;
  }
  // (a finger's pointerdown and touchstart are not gestures to Chrome or Safari: only its release is, pointerup or
  // touchend, and a click. Heard as well, so the context is made and woken inside a real gesture)
  for (const ev of ['keydown', 'pointerdown', 'touchstart', 'pointerup', 'touchend', 'click']) addEventListener(ev, (e) => { if (e.isTrusted) unlock(); }, { capture: true, passive: true });
  // (the owner's Galaxy Z Fold 5, 29 Nov: New York silent for minutes of play, the mixer's context 'suspended' with the
  // page visible, not paused and the player's taps in. Once the page has had a gesture the browser lets a context start
  // without another, so a context left suspended then is woken here, once a second, as WAGMI.audio.unlock() did by hand.
  // Never one this file holds on purpose: a hidden page, the pause menu (paused, M.held), or one an interruption has
  // (revive, below))
  let nudgeT = 0;
  function nudge(now) {
    if (!M || M.ctx.state !== 'suspended' || now - nudgeT < 1000) return;
    // (a gesture seen by the browser; where it can't say, one this file heard)
    if (!(navigator.userActivation ? navigator.userActivation.hasBeenActive : unlocked)) return;
    if (paused || M.held?.() || document.visibilityState === 'hidden' || wasCut) return;
    nudgeT = now; unlocked = true; watch();
    M.ctx.resume().catch(() => {});
  }
  // (an iPhone, 29 Nov: a phone call, Siri or an alarm takes the audio session and leaves the context 'interrupted', and
  // Safari does not hand it back on its own. Asked again when the interruption is over: the context's own statechange,
  // the page shown or focused again, and a few tries a second apart (resume() is refused while the call is still on);
  // the next tap still unlocks it, as above. A computer's context is never 'interrupted': nothing here runs there)
  let reTry = 0, wasCut = false;
  const wantsSound = () => !!M && unlocked && !paused && document.visibilityState !== 'hidden';
  // (only a context an interruption left: 'interrupted', or 'suspended' after one; never one this file suspended itself)
  function revive() {
    if (!wantsSound() || !(M.ctx.state === 'interrupted' || (wasCut && M.ctx.state === 'suspended'))) return;
    M.ctx.resume().catch(() => {});
  }
  function onState() {
    if (M?.ctx.state === 'interrupted') wasCut = true;
    else if (M?.ctx.state === 'running') wasCut = false;
    if (wasCut && M?.ctx.state === 'suspended') revive();
    if (!M || M.ctx.state !== 'interrupted') { clearInterval(reTry); reTry = 0; return; }
    if (!reTry) reTry = setInterval(() => { if (!M || M.ctx.state !== 'interrupted') { clearInterval(reTry); reTry = 0; return; } revive(); }, 1000);
  }
  let watched = null;
  const watch = () => { if (M && watched !== M.ctx) { watched = M.ctx; M.ctx.addEventListener?.('statechange', onState); } };
  for (const ev of ['pageshow', 'focus']) addEventListener(ev, () => { watch(); revive(); });
  // (a hidden tab goes quiet and stops costing anything)
  document.addEventListener('visibilitychange', () => { if (!M) return; if (document.hidden) M.ctx.suspend().catch(() => {}); else if (unlocked && !paused) M.ctx.resume().catch(() => {}); });
  // the pause menu (W.paused, wagmi/mission/pause.js): every sound stops where it is (the context held: the radio's
  // decks, a line half said, the engine, the city) and goes on from there on Resume. (The menu's own dip of the buses is
  // not wanted on top: it would still be pulling them down after Resume.)
  let paused = false;
  function pauseCheck() {
    const p = !!W.paused; if (!M || p === paused) return;
    paused = p; M.hold(p);
    if (!p && unlocked && !document.hidden) M.ctx.resume().catch(() => {});
  }

  const running = () => !!M && M.ctx.state === 'running';
  const A = (W.audio = {
    get ctx() { return ensure()?.ctx ?? null; },
    get bus() { return ensure()?.bus ?? null; },
    get ready() { return running(); },
    play(name, o) {
      if (!running()) return null;
      // (the jingles push the radio down while they play)
      if (name === 'missionPassed' || name === 'missionStart') M.duck('music', 0.75, name === 'missionPassed' ? 3.6 : 2.4);
      return E.play(name, o || {});
    },
    loop(name, o) { if (!ensure()) return NOOP; return E.loop(name, o || {}); },
    // (Goonstown B1: the world's sound muffled with the game's slowed clock, core.js slowmo)
    slowmo(sl) { if (M) M.slowmo(sl); },
    duck(bus, amount, secs) { pauseCheck(); if (!paused) M?.duck(bus, amount, secs); },
    // a city event now: 'siren' (one far off), 'subway', 'build', 'whistle', 'heli', 'honk', 'coo', 'flutter'
    force(name) { ensure(); if (air && /^(train|far|lap|glass)$/.test(name)) air.force(name); else city?.force(name); },
    // (the town's own air, for tests: where it thinks it is, its tracks, its train: ambience.js; null outside a Hometown town)
    get air() { return air; },
    unlock,
    volume(v) { if (ensure()) M.bus.master.gain.setTargetAtTime(Math.max(0, v), M.now(), 0.05); },
    // (for tests: what is sounding)
    debug() {
      if (!M) return null;
      const vs = traffic.voices || {};
      const who = (list) => (list || []).map((x) => (x.v ? { w: +x.w.toFixed(2), d: +Math.hypot((x.v.edge ? x.v.x : x.x) - M.listener.x, (x.v.edge ? x.v.z : x.z) - M.listener.z).toFixed(1), mode: x.L?.mode, kind: x.kind, highway: !x.v.edge, engine: !!x.mv } : null));
      return { state: M.ctx.state, paused, where: city.where, cars: who(vs.cars), sirens: who(vs.sirens), blocks: city.engines, car: car.built, engine: car.engine, babble: !!M.babble, motors: M.motors.bake, crunchMs: M.crunchMs, played: { ...E.count }, horns: { ...traffic.horns }, msPerFrame: cost.n ? +(cost.ms / cost.n).toFixed(3) : 0, latency: +(M.ctx.baseLatency || 0).toFixed(4), hooves: hooves ? { ...hooves.count } : null, voice: voice ? { ...voice.count } : null };
    },
  });

  /* ---------------------------------------------------- the game, per frame -- */
  const app = W.app, cm = app.controllerManager;
  // where the avenues run (the city's main roads: world.isAvenue, the road graph's own class): 20 m cells their lanes pass through
  let aveCells = null;
  const CELL = 20, key = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
  function avenueNear(x, z) {
    if (!aveCells) {
      aveCells = new Set();
      for (const e of app.trafficSystem?.network?.edges || []) {
        if (!world.isAvenue(e)) continue;
        const sx = e.sx ?? e.x0, sz = e.sz ?? e.z0, len = e.len ?? e.span ?? 0;
        for (let s = 0; s <= len; s += 8) aveCells.add(key(sx + e.dx * s, sz + e.dz * s));
      }
    }
    let n = 0;
    for (const [ox, oz] of [[0, 0], [CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]]) if (aveCells.has(key(x + ox, z + oz))) n++;
    return Math.min(1, n / 2);
  }
  // (a park: Central Park, the city's park blocks; world.isPark)
  const parkAt = (x, z) => (world.isPark(x, z) ? 1 : 0);
  const where = { traffic: 0.5, crowd: 0.3, park: 0, avenue: 0.5 };
  let surface = 'hard', placeT = 0;
  function place() {
    const L = M.listener, tr = app.trafficSystem;
    let tw = 0, cw = 0;
    for (const list of [tr?.cars || [], tr?.buses || []]) for (const v of list) {
      if (!v.edge) continue;
      const d = Math.hypot(v.x - L.x, v.z - L.z); if (d > 90) continue;
      tw += (v.bus ? 1.6 : 1) * (0.4 + 0.6 * Math.min(1, Math.abs(v.speed) / 8)) / (1 + d / 22);
    }
    for (const p of tr?.peds || []) { if (!p.placed) continue; const d = Math.hypot(p.x - L.x, p.z - L.z); if (d < 40) cw += 1 / (1 + d / 10); }
    // (the street crowd: near() gives { n, inView })
    try { const n = W.street?.near?.(35), k = typeof n === 'number' ? n : n?.n; if (k > 0) cw += k * 0.35; } catch {}
    let pk = 0; for (const [ox, oz] of [[0, 0], [28, 0], [-28, 0], [0, 28], [0, -28]]) pk += parkAt(L.x + ox, L.z + oz);
    Object.assign(where, { traffic: Math.min(1, tw / 3.5), crowd: Math.min(1, cw / 7), park: pk / 5, avenue: avenueNear(L.x, L.z) });
    const p = W.person.position; surface = parkAt(p.x, p.z) ? 'grass' : 'hard';
  }

  // the car: what it did since the last frame
  const C = { h: null, y: 0, vx: 0, vz: 0, lat: 0, hitCool: 0 };
  function carState(dt, on) {
    const c = W.car, k = cm.keys;
    const h = c.heading, vx = Math.sin(h) * c.speed + (c.vx || 0), vz = Math.cos(h) * c.speed + (c.vz || 0);
    let dh = C.h == null ? 0 : h - C.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    C.lat += (Math.abs(c.speed * dh / Math.max(1e-3, dt)) - C.lat) * Math.min(1, dt * 12);
    // a crash: the velocity changed faster than any driving could change it
    const dv = Math.hypot(vx - C.vx, vz - C.vz);
    C.hitCool -= dt;
    // (wagmi/crash plays its own crunches when it is in)
    if (!W.crash && on && C.h != null && dv > 3.2 + 34 * dt && C.hitCool <= 0) { E.play('carHit', { pos: [c.position.x, c.position.y + 0.7, c.position.z], k: Math.min(1.3, dv / 12), ref: 10 }); C.hitCool = 0.3; }
    const dy = C.h == null ? 0 : c.position.y - C.y;
    C.h = h; C.y = c.position.y; C.vx = vx; C.vz = vz;
    const throttle = (+k.forward || 0) - (+k.backward || 0);
    const side = cm.isPointOnSidewalk?.(c.position.x, c.position.z);
    // (sliding: the handbrake, the tyres' slip past a few degrees (js/drive-model.js c.slip), or the sideways slip a knock
    // leaves; the squeal's corner pull the tyres' own when it has them, c.latF)
    const slipK = Math.min(1, Math.max(0, (Math.abs(c.slip || 0) - 0.07) / 0.3)) * Math.min(1, Math.abs(c.speed) / 6);
    const slide = Math.max(c.hb || c.handbrake || c.drifting ? Math.min(1, Math.hypot(c.speed, c.slipV || 0) / 8) : 0, slipK, Math.min(1, Math.max(0, (Math.hypot(c.vx || 0, c.vz || 0) - 2) / 6)));
    return { on, speed: c.speed, throttle, boost: !!k.boost && !c.noBoost, voice: c.noBoost ? c.vclass && (c.voice || c.vclass) || 'sedan' : c.voice === 'v8coupe' ? 'v8coupe' : null, latAcc: Number.isFinite(c.latF) ? Math.abs(c.latF) : C.lat, slide, rough: parkAt(c.position.x, c.position.z) ? 0.8 : side ? 0.5 : 0, jolt: on && Math.abs(dy) > 0.05 ? Math.min(1, Math.abs(dy) * 4) : 0 };
  }

  let last = performance.now(), inside = -1;
  const cost = { ms: 0, n: 0 };
  const cam = { x: 0, z: 0, init: false };
  // (the ride a horse, wagmi/horse: no engine and no cabin; its hoofbeats and its tack from the library's sound packs,
  // fetched now so the first beat is heard. Never imported for a car)
  // (a horse alongside the car, wagmi/game.js the two rides: fetched too; the car entity is a horse only while he rides)
  const horse = W.car?.kind === 'horse' || !!W.rides?.dual;
  const onHorse = () => W.car?.kind === 'horse';
  let hooves = null;
  if (horse) importRetry(() => import('../horse/hooves.js')).then((m) => { hooves = m.createHooves(W); if (ensure()) importRetry(() => import('../library/sounds.js')).then((s) => s.preload(M, m.PACKS)); }).catch((err) => console.warn('[audio] hooves', err));
  // (and its voice: wagmi/horse/voice.js, the library's horse pack; W.horse.voice for the creatures' roars and tests)
  let voice = null;
  if (horse) importRetry(() => import('../horse/voice.js')).then((m) => { voice = m.createVoice(W); W.horseVoice = voice; if (ensure()) importRetry(() => import('../library/sounds.js')).then((s) => s.preload(M, [m.PACK])); }).catch((err) => console.warn('[audio] horse voice', err));
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    pauseCheck();
    nudge(now);
    if (!running() || !dt || paused) return;
    const t0 = performance.now();
    try {
      const camera = app.cameraSystem?.camera; if (!camera) return;
      const e = camera.matrixWorld.elements, L = M.listener;
      L.x = e[12]; L.y = e[13]; L.z = e[14];
      L.rx = e[0]; L.ry = e[1]; L.rz = e[2]; L.fx = -e[8]; L.fy = -e[9]; L.fz = -e[10];
      // the ears' speed (for doppler), forgotten across a cut
      const jx = L.x - cam.x, jz = L.z - cam.z;
      if (!cam.init || Math.hypot(jx, jz) > 12) { L.vx = L.vz = 0; cam.init = true; }
      else { L.vx += (jx / dt - L.vx) * 0.3; L.vz += (jz / dt - L.vz) * 0.3; }
      cam.x = L.x; cam.z = L.z;
      placeT -= dt; if (placeT <= 0) { place(); placeT = 0.25; }
      const P = W.person, c = W.car, inCar = cm.activeMode === 'car';
      // (in a cabin: the street muffled; not on a horse)
      const cabin = inCar && !onHorse();
      if (+cabin !== inside) { M.inside(+cabin); inside = +cabin; }
      city.update(dt, where);
      air?.update(dt);
      const tr = app.trafficSystem, pe = inCar ? c : P;
      // (SF 2040: the cars left standing, trafficSystem.abandon, make no sound)
      const still = !!tr?.abandoned;
      traffic.update(dt, still ? [] : tr?.cars || [], still ? [] : tr?.buses || [], {
        active: !W.cutscene, x: pe.position.x, z: pe.position.z, inCar, speed: Math.abs(pe.speed || 0),
        onSidewalk: inCar && !!cm.isPointOnSidewalk?.(c.position.x, c.position.z), self: c, highway: still ? null : app.highwayTraffic,
      });
      // (Goonstown B1, slow motion (W.chaos, wagmi/crash/director.js): the engine's note drops with the game's clock)
      { const st = carState(dt, cabin), sl = W.chaos && W.time ? W.time.scale : 1; if (sl < 0.98) st.speed *= 0.42 + 0.58 * sl; car.update(dt, st); }
      // his feet (the bones' heights over where he stands)
      const B = W.dan?.bones, onFoot = cm.activeMode === 'person' && P.mesh.visible;
      const fy = (b) => (b ? b.matrixWorld.elements[13] - P.position.y : null);
      steps.update(dt, { on: onFoot && !!B, feet: [fy(B?.foot_L), fy(B?.foot_R)], speed: W.directed ? 1.5 : Math.abs(P.speed || 0) || (W.dan?.loco?.speed ?? 0), surface, inAir: Math.abs(P.verticalVel || 0) > 0.5 });
      // the horse's hooves (their heights over its ground), ridden or not
      if (hooves && onHorse() && c.roadster?.hooves && c.mesh.visible !== false) {
        const S = W.horse?.drive?.S;
        hooves.update(dt, { on: true, hooves: c.roadster.hooves(), base: c.position.y - (S?.jumpY || 0), speed: c.speed || 0, gait: c.roadster.gait, surface: parkAt(c.position.x, c.position.z) ? 'grass' : 'hard', air: !!S?.air, at: c.position });
      }
      if (voice && onHorse() && c.roadster && c.mesh.visible !== false) {
        const H = W.horse, rs = c.roadster;
        if (H && !H.voice) H.voice = voice;
        voice.update(dt, { mounted: !!H?.mounted, phase: W.ride?.phase || null, gait: rs.gait, speed: c.speed || 0, air: !!H?.drive?.S?.air, one: rs.oneShot?.name || null, rs,
          hp: W.combat?.player ? W.combat.player.hp : null, near: inCar ? null : Math.hypot(P.position.x - c.position.x, P.position.z - c.position.z) });
      }
      E.update();
    } catch (err) { if (!tick.warned) { tick.warned = true; console.warn('[audio] frame:', err); } }
    cost.ms += performance.now() - t0; cost.n++;
  }
  requestAnimationFrame(tick);
  return A;
}
