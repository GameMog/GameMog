// Mog City story runner: the Goon Squad rampage's ACT II ACTS (Goonstown Story V2, STORY-V2-OUTLINE section 3), the `rampage`
// step's other acts beside R1's smash (rampage.js): each a 3-6 s CUT-IN at its anchor (no walking, the clock hidden), then
// the same HAND-OFF to the pursuit (the crew's cars are the pursuit's own, the lead on the AGGRESSOR profile along the
// site's route), the event's goal against it, and a fail-forward OUTCOME (flags and costs only):
//   driveby  R2 Polk Street Drive-By (dusk neon, magenta and teal): the Kastell crawls past three PAST DUE shops, Duke shoots
//            the glass out of each (property only: nobody is hit, every shot heard), Jay leans out: "Hi, Mands."; Jake and
//            Mandi INTERCEPT, Mandi shooting its tyres (the run-flats hold)
//   ram      R3 Embarcadero Ram (morning fog): Duke takes the wheel for fun, rams the traffic toward the Ferry Building's
//            farmers' market; PROTECT: box it in before it reaches the market (the crowd scatters, none hit); the MEGA 7's
//            damage stays (W.act2.mega7: its dents kept for the rest of the game, replayMega7)
//   hijack   R4 The Ironbay Hijack (golden hour): an IRONBAY ARMORED truck boxed at the light at 3rd & Harrison, driven off
//            south, the Kastell as escort; played as Doug with the COVER band (act2-hud.js: an eye on its band, icons
//            only on a phone): too far, dispatch notices; too close, Jay calls
//   atm      R5 The ATM Rip (overcast): the Kastell's winch tears a Bayline Credit Union ATM out of the wall on its chain,
//            cash blows down Larkin (storefront-smash.js createPaperBurst, <= 2k); INTERCEPT while the HEAT climbs (Jake is
//            wanted: the HUD's siren and its pips)
//   bait     the women's WHITE CAR at the kerb ("Hi, Hotel."), away: the goose chase's chase stop
// THE HARD RULE: every crew car is registered with the street (rampage.js moverOf): the crowd dodges it and is kept
// outside its body; the aggressor steers round people and stops short. No fire, no explosion. The women stay masked.
//   runActRampage(R, d, t) -> { outcome, flags, stats }
import * as THREE from 'three/webgpu';
import { normRampage, fitCutin, chaseState, coverState, coverOutcome, interceptState, protectState, outcomeOf, routeLine, offsetAt, CREW_CARS } from './rampage-rules.js';
import { ACT_SITES, ACT_CREW } from './rampage-sites.js';
import { heatStep, coverK } from './act2-rules.js';
import { act2Hud } from './act2-hud.js';
import { createAggressor } from './aggressor.js';
import { buildStorefront, placeStorefront, findFrontage, createPaperBurst } from './storefront-smash.js';
import { dressKastell, roofThump } from './kastell.js';
import { seatIn, unseatFrom } from './robotaxi.js';
import { createGunner, gunshot } from './gunner.js';
import { wear } from './wardrobe.js';
import { armTo } from '../mission/m3-set.js';
import { preloadHotelCars } from './vehicles/hotel-cars.js';
import { moverOf, noGaze, giveGaze, unglass, devTag, installCss } from './rampage.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const V = () => new THREE.Vector3();
const ARMS = ['upperarm01_', 'lowerarm01_', 'wrist_'];
const MASKED = new Set(['Duke', 'Kessler', 'Mercer']);
const GOON_KIT = ['balaclava-black', 'goggles', 'gloves', 'all-black'];

export async function runActRampage(R, d0, t) {
  const d = normRampage(d0);
  const site = ACT_SITES[d.anchor];
  if (!site) { console.warn('[rampage] no act site', d.anchor); return { outcome: null }; }
  const act = d0.act || site.act, cast = ACT_CREW[act] || ACT_CREW.driveby;
  const { W, app } = R, cm = app.controllerManager, car = W.car, scene = app.scene;
  const phone = !!(window.NYC?.quality?.tier === 'phone' || window.NYC?.quality?.phone);
  const T0 = performance.now(), log = [];
  const note = (...a) => { log.push([+((performance.now() - T0) / 1000).toFixed(2), ...a]); R.M?.()?.log?.push(['rampage', ...a]); };
  const ground = (x, z, mode = 'car') => { const y = cm.getGroundHeight(x, z, mode); return Number.isFinite(y) ? y : 0; };
  W.rampage = { log, site: d.anchor, act, state: 'prep' };
  document.body.classList.add('rampage-on'); installCss();
  const route = routeLine(site.route), sAt = route.nearest(site.at[0], site.at[1]);
  W.rampage.route = route;
  const fr = (s, lat, up = 0, mode = 'person') => { const p = offsetAt(route, s, lat); return [p.x, ground(p.x, p.z, mode) + up, p.z]; };
  const hAt = (s) => route.at(s).h;
  const cleanups = [];
  // ---------------------------------------------------------------- the player, behind the anchor
  {
    const p = offsetAt(route, Math.max(0, sAt - site.start.back), site.start.lat);
    if (Math.hypot(car.position.x - p.x, car.position.z - p.z) > 40 || cm.activeMode !== 'car') R.putPlayer({ x: p.x, z: p.z, heading: p.h, name: R.streetAt?.(p.x, p.z) || 'here' }, 'car');
    car.speed = 0; app.cameraSystem.resetForTeleport?.();
  }
  const passenger = d.passenger ? await seatPassenger(R, R.castName(d.passenger) || d.passenger) : null;
  if (passenger) noGaze(passenger);
  // ---------------------------------------------------------------- the crew's cars, the pursuit's own
  const models = (d0.cars || cast.cars).map((k) => CREW_CARS[k] || k);
  try { await preloadHotelCars(models.map((m) => m.replace(/^hotel\//, ''))); } catch (e) { console.warn('[rampage] crew cars', e); }
  const pu = W.pursuit; if (!pu?.start) { console.warn('[rampage] no pursuit'); return { outcome: null }; }
  const a0 = offsetAt(route, sAt, site.lane);
  const chase = pu.start({ heat: 1, kind: 'suits', count: models.length, lose: false, plain: true, models, from: { x: a0.x, z: a0.z }, calm: 1e6, reinforce: false });
  if (!chase) { console.warn('[rampage] pursuit did not start'); return { outcome: null }; }
  W.rampage.chase = chase;
  const cars = models.map((_, i) => chase.car(i)).filter(Boolean);
  if (!cars.length) { chase.stop(); return { outcome: null }; }
  const hold = (P) => { P.farT = -1e6; };
  for (const P of cars) { P.spare = true; P.hp = 1e6; P.scriptPose = true; P.script = (Q) => hold(Q); unglass(P.group); }
  const unmovers = cars.map((P) => moverOf(W, P)).filter(Boolean);
  const lead = cars[0], escort = cars[1] || null;
  const isK = (i) => /kastell/.test(models[i]);
  const Ks = cars.map((P, i) => (isK(i) ? dressKastell(THREE, P, { phone }) : null));
  const K = Ks.find(Boolean) || { stage: 0, hit() {}, flat() {}, fail() {}, marks: {}, setStage() {}, hits: 0 };
  const Pk = cars[Ks.findIndex(Boolean)] || lead;
  W.rampage.kastell = K;
  const place = (P, s, lat, h = null, speed = 0) => { const p = offsetAt(route, s, lat); Object.assign(P, { x: p.x, z: p.z, h: h ?? p.h, s, y: ground(p.x, p.z), speed, pitch: 0, roll: 0, vx: 0, vz: 0 }); };
  // ---------------------------------------------------------------- the crew, seated
  const figs = {}, carOf = {};
  const seatsOf = (i) => { const P = cars[i]; if (Ks[i]?.marks) return Ks[i].marks; const cs = {}; try { P.group.updateMatrixWorld(true); for (const [k, o] of Object.entries(P.seats || {})) if (o) { const v = o.getWorldPosition(V()); P.group.worldToLocal(v); cs[k] = [v.x, v.y, v.z]; } } catch {} return cs; };
  for (const [who0, seat, ci = 0] of (d0.seats || cast.seats)) {
    const who = R.castName(who0) || who0, P = cars[ci]; if (!P) continue;
    const marks = seatsOf(ci), mark = marks[seat] || marks.passenger || marks.driver; if (!mark) { note('no-seat', who, seat); continue; }
    const f = await seatIn(R, P.group, who, mark, 0, seat === 'driver').catch(() => null);
    if (!f) { note('seat-missing', who); continue; }
    figs[who] = f; carOf[who] = P; noGaze(f); if (MASKED.has(who0)) for (const k of GOON_KIT) try { wear(f, k, true); } catch {}
  }
  note('crew', Object.keys(figs));
  W.rampage.figs = () => ({ ...figs, ...(passenger ? { [R.castName(d.passenger)]: passenger } : {}) });
  const jayF = figs[R.castName('Jay')], gunF = cast.gunner ? figs[R.castName(cast.gunner)] : null;
  // (the roof taps: Jay's hand out onto the roof, twice)
  const taps = { t: -1, k: 0 };
  const posts = [];
  const armPost = (f, fn) => { if (!f) return; const p0 = f.post; f.post = (dt) => { try { p0?.(dt); } catch {} try { fn(dt); } catch {} }; posts.push([f, p0]); };
  const tapCar = carOf[R.castName('Jay')] || Pk;
  armPost(jayF, (dt) => {
    const on = taps.t >= 0 && performance.now() - taps.t < 900; taps.k += ((on ? 1 : 0) - taps.k) * Math.min(1, dt * 12);
    if (taps.k < 0.02 || !jayF.bones) return; const B = jayF.bones, sh = B[ARMS[0] + 'L']; if (!sh) return;
    tapCar.group.updateMatrixWorld(true); const u = (performance.now() - taps.t) / 1000, pat = Math.max(0, Math.sin(u * Math.PI / 0.28)) * 0.07;
    const edge = V().set((tapCar.hw || 1) + 0.05, (tapCar.roof || 1.9) + 0.02 - pat, (K.marks?.driver?.[2] || 0.2) + 0.1); tapCar.group.localToWorld(edge);
    armTo(B, 'L', edge, sh.getWorldPosition(V()).add(V().set(0, -0.3, 0)), taps.k, ARMS);
  });
  const tapTwice = (why) => { taps.t = performance.now(); roofThump(W, 0.8); setTimeout(() => roofThump(W, 0.8), 280); K.taps = (K.taps || 0) + 1; note('taps', why); };
  // (lines: the story's voiced way, no subtitle by default; ?devlines=1 a dev tag)
  const speak = (l) => { devTag(l); return R.sayLine(R.castName(l.who) || l.who, l.text, t, l.radio ? { radio: true } : {}).catch(() => {}); };
  const sayAt = (mark) => { for (const l of d.lines.filter((x) => x.at === mark)) speak(l); };
  // (the crowd near the act hurried off first: nobody is ever in the line of it)
  const clearCrowd = (x, z, r = 18) => { try { const C = W.street?.crowd; for (const o of C?.around?.(x, z, r, []) || []) { C.scare?.(o, x, z, 6); C.aside?.(o, x, z); } } catch {} };
  // ---------------------------------------------------------------- the act's own cut-in
  W.rampage.state = 'cutin';
  const stage = await STAGERS[act]({ R, W, d, site, route, sAt, cars, lead, escort, K, Pk, figs, jayF, gunF, place, fr, hAt, ground, hold, phone, note, tapTwice, speak, sayAt, clearCrowd, cleanups, passenger });
  const shots = fitCutin(stage.shots);
  stage.t0 = performance.now();
  // (each shot's lines said as it comes up: a line's `at` is its shot's id; the shot now on W.rampage.shotId)
  const cum = []; { let a = 0; for (const s of shots) { cum.push([a, s.id]); a += s.dur; } }
  let shotSaid = -1;
  for (const P of cars) P.script = (Q, dt) => { hold(Q); const u = (performance.now() - stage.t0) / 1000;
    if (Q === lead) { let k = 0; while (k + 1 < cum.length && u >= cum[k + 1][0]) k++; W.rampage.shotId = cum[k][1]; if (k !== shotSaid) { shotSaid = k; sayAt(cum[k][1]); } }
    try { stage.script?.(Q, dt, u); } catch (e) { console.warn('[rampage] act script', e); } try { Q.update?.(dt, Q.speed); } catch {} };
  try { await R.shots(shots, t); } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[rampage] cut-in', e); }
  try { stage.finish?.(); } catch (e) { console.warn('[rampage] act finish', e); }
  W.cutin = false;
  note('cutin-done', +((performance.now() - stage.t0) / 1000).toFixed(2));
  // ---------------------------------------------------------------- the event: the aggressor ahead of him
  W.rampage.state = 'event';
  let closeT = 0;
  const profile = d0.profile || cast.profile || 'jay';
  const agg = (profile === 'women' ? createPhantom : createAggressor)(R, { P: lead, route, target: () => car, lane: site.lane, room: Math.max(4, (site.kerb || 5.5) - 0.6), phone,
    onTap: (why) => tapTwice(why),
    onRam: (r) => {
      try { Ks[0]?.hit?.(r.x, r.z, Math.min(16, r.speed * 0.6)); } catch {} note(r.side ? 'swipe' : 'ram', Math.round(r.speed));
      try { const fx = Math.sin(lead.h), fz = Math.cos(lead.h); W.crash?.fx?.spark?.(r.x, 0.55, r.z, fx, fz, phone ? 24 : 70, 9); W.crash?.fx?.bits?.(r.x, 0.8, r.z, fx * 5, fz * 5, phone ? 10 : 30, 'plastic'); } catch {}
      const nowT = performance.now(); if (nowT - closeT > 12000) { closeT = nowT; try { W.crash?.director?.cue?.({ name: 'crew-ram', subject: { x: lead.x, z: lead.z }, track: lead, shots: ['side', 'lowside', 'wide'], target: 1, hold: 1.5, len: 1.4 }); } catch {} }
    } });
  W.rampage.aggressor = agg; W.rampage.profile = profile;
  lead.s = route.nearest(lead.x, lead.z);
  lead.script = (P, dt) => { hold(P); agg.script(P, dt); try { stage.during?.(P, dt); } catch {} };
  // (the escort: the Kastell on the truck's tail, R4)
  if (escort) escort.script = (P, dt) => { hold(P); const want = Math.max(0, (lead.s || 0) - (site.escort?.back || 13)); P.s = route.nearest(P.x, P.z, P.s ?? want, 40); const aim = offsetAt(route, P.s + 8, site.lane), wh = Math.atan2(aim.x - P.x, aim.z - P.z); P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -2 * dt, 2 * dt); const gap = want - P.s, vt = clamp((lead.speed || 0) + gap * 0.8, 0, 32); P.speed += clamp(vt - P.speed, -14 * dt, 9 * dt); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); try { P.update?.(dt, P.speed); } catch {} };
  agg.mode('lead');
  chase.on('hit', ({ speed, car: P }) => { const i = cars.indexOf(P); if (i >= 0 && Ks[i]) { const st = Ks[i].hit(P.x, P.z, speed); note('hit', Math.round(speed), st); } });
  // (Duke at the shooter window: tyres and property only, every shot heard; Mandi beside Jake: the Kastell's tyres)
  const proxyCar = { position: V(), heading: 0 };
  let gunner = null, mandi = null, mandiHits = 0;
  if (gunF && act !== 'ram') try { gunner = createGunner(R, { fig: gunF, car: proxyCar, chase: () => ({ view: () => ({ cars: [{ i: 99, x: car.position.x + Math.sin(car.heading) * 1.4 + Math.cos(car.heading) * 0.9, z: car.position.z + Math.cos(car.heading) * 1.4 - Math.sin(car.heading) * 0.9, wrecked: false }] }) }), side: 'R', who: R.castName(cast.gunner), auto: true, every: phone ? 3.0 : 2.2, max: 10, range: 38, hp: 0, phone, flashScale: 0.95 }); } catch (e) { console.warn('[rampage] gunner', e); }
  if (passenger && d.gunner) try { mandi = createGunner(R, { fig: passenger, car, chase: () => ({ view: () => ({ cars: [{ i: 0, x: Pk.x, z: Pk.z, wrecked: false }] }), shoot: (i) => { if (i !== 0) return null; const c = ['FL', 'FR', 'BL', 'BR'][mandiHits % 4]; mandiHits++; try { K.flat(c); } catch {} note('mandi-flat', c); return { wrecked: false }; } }), side: 'R', who: R.castName(d.gunner), auto: true, every: phone ? 2.8 : 2.2, max: 14, range: 40, hp: 0, phone }); } catch (e) { console.warn('[rampage] mandi', e); }
  const syncProxy = () => { proxyCar.position.set(Pk.x, Pk.y || 0, Pk.z); proxyCar.heading = Pk.h; };
  const hud = act2Hud(W);
  R.ui?.objective?.(R.parts ? R.parts(d.objective || ({ chase: 'Stay on the **car**.', coverChase: 'Stay with them. **Not too close.**', protect: 'Stop the **Kastell** before the market.', intercept: 'Stop the **Kastell**.' }[d.goal])) : null);
  sayAt('start');
  const timed = d.lines.filter((l) => typeof l.at === 'number').sort((a, b) => a.at - b.at);
  const ev0 = performance.now(); let ti = 0, lastT = performance.now();
  const St = {}, HS = { v: d.heat ? 1 : 0 }; let dmg0 = W.crash?.damage?.taken ?? 0, hits0 = W.street?.hits || 0, stopT = 0;
  const guard = stage.guard || null;
  // (the bark pools, ACT2-LINES.csv ACT2.barks: { far, near, heat } of [{ who, text, radio }], each a random one not the last)
  const lastBark = {};
  const bark = (k, dflt) => { const pool = d.barks?.[k]; if (!Array.isArray(pool) || !pool.length) return dflt; let i = Math.floor(Math.random() * pool.length); if (pool.length > 1 && i === lastBark[k]) i = (i + 1) % pool.length; lastBark[k] = i; return pool[i]; };
  let heatLevel0 = 0;
  try {
    await R.wait(() => {
      const nowT = performance.now(), dt = Math.min(0.1, (nowT - lastT) / 1000); lastT = nowT;
      syncProxy();
      const el = (nowT - ev0) / 1000;
      while (ti < timed.length && el >= timed[ti].at) speak(timed[ti++]);
      const dist = Math.hypot(lead.x - car.position.x, lead.z - car.position.z);
      W.rampage.dist = Math.round(dist);
      if (d.goal === 'chase') { const c = chaseState(St, dist, dt); W.rampage.band = c.state; }
      else if (d.goal === 'coverChase') { const c = coverState(St, dist, dt); W.rampage.band = c.state; hud.cover({ state: c.state, k: coverK(dist) }); if (c.call === 'dispatch') speak(bark('far', { who: 'Dispatch', text: 'Four-David, confirm your location.', radio: true })); if (c.call === 'jay') speak(bark('near', { who: R.castName('Jay') || 'Jay', text: 'You trying to catch me, Doug?', radio: true })); }
      else if (d.goal === 'intercept') { const s = interceptState(St, { dist, hits: (K.hits || 0) + mandiHits, stage: K.stage || 0 }); W.rampage.band = s; if (s === 'stopped' && !stopT) { stopT = nowT; agg.mode('park'); note('stopped'); } }
      else if (d.goal === 'protect') { const s = protectState(St, { distToGuard: guard ? Math.hypot(lead.x - guard.x, lead.z - guard.z) : Infinity, speed: Math.abs(lead.speed || 0), dt }); W.rampage.band = s; if ((s === 'boxed' || s === 'through') && !stopT) { stopT = nowT; note(s); if (s === 'through') try { stage.onThrough?.(); } catch {} } }
      // (HEAT: Jake wanted; his crashes and time near the scene raise it)
      if (d.heat) { const dm = W.crash?.damage?.taken ?? 0, hs = W.street?.hits || 0, crash = (dm - dmg0 > 0.004 ? 1 : 0) + (hs - hits0); dmg0 = dm; hits0 = hs; const near = Math.hypot(car.position.x - a0.x, car.position.z - a0.z) < 60 || dist < 60; W.rampage.heat = heatStep(HS, { dt, crash, nearScene: near }); hud.heat(W.rampage.heat); if (W.rampage.heat > heatLevel0 && W.rampage.heat >= 2) speak(bark('heat', { who: 'Dispatch', text: 'All units, Hotel Guy sighted. Approach with caution.', radio: true })); heatLevel0 = W.rampage.heat; }
      if (stopT && nowT - stopT > (d.goal === 'protect' && St.through ? 6000 : 2600)) return true;
      if (lead.s >= route.len - 25) { note('route-end'); return true; }
      if (el > d.cap) { note('cap'); return true; }
      return false;
    }, t);
  } finally { R.ui?.objective?.(null); }
  // ---------------------------------------------------------------- the outcome: flags and costs, never a fail
  W.rampage.state = 'outcome';
  const res = d.goal === 'chase' ? (St.lost ? 'lost' : 'kept') : d.goal === 'coverChase' ? coverOutcome(St) : d.goal === 'intercept' ? (St.stopped ? 'stopped' : 'escaped') : (St.boxed ? 'boxed' : 'through');
  const out = outcomeOf(d, res);
  if (act === 'ram') { out.flags.push('mega7_damaged'); W.act2 = W.act2 || {}; try { W.act2.mega7 = W.crash?.damage?.state?.() || null; } catch {} }
  if (d.heat) out.flags.push(`heat_${Math.min(5, W.rampage.heat || 0)}`);
  try { const st = R.M?.()?.state; if (st) { st.flags = st.flags || {}; for (const f of out.flags) st.flags[f] = true; for (const [m, v] of Object.entries(out.meters)) R.applySet?.({ meters: { [m]: { add: v } } }); } } catch (e) { console.warn('[rampage] outcome', e); }
  note('outcome', out.key, out.flags);
  sayAt('end'); if (out.line) speak(out.line);
  const stats = { ...agg.stats(), act, stage: K.stage, hits: K.hits || 0, taps: K.taps || 0, flats: [...(K.flats || [])], gunner: { shots: gunner?.shots || 0 }, mandi: { shots: mandi?.shots || 0, hits: mandiHits }, heat: W.rampage.heat ?? null, cutin: shots.map((s) => [s.id, s.dur]), movers: (W.street?.movers || []).map((m) => ({ pushes: m.pushes, dodges: m.dodges })), act2: stage.stats?.() || null };
  W.rampage.stats = stats; W.rampage.outcome = out;
  // ---------------------------------------------------------------- tidy, then the hand-off (`then`)
  gunner?.stop?.(); mandi?.stop?.();
  hud.cover(null); if (!d.keepHeat) hud.heat(null);
  for (const [f, p0] of posts) if (f) f.post = p0;
  for (const f of Object.values(figs)) try { giveGaze(f); unseatFrom(R, f); } catch {}
  if (passenger) try { giveGaze(passenger); unseatFrom(R, passenger); } catch {}
  try { chase.stop(); } catch {}
  for (const u of unmovers) try { u(); } catch {}
  document.body.classList.remove('rampage-on');
  W.rampage.state = 'done';
  setTimeout(() => { for (const c of cleanups) try { c(); } catch {} }, d.keepSet ? 1e9 : 25000);
  if (d.then && typeof d.then === 'object' && d.then.type === 'pursuit' && R.run) { note('then', 'pursuit'); await R.run(d.then, t); }
  return { outcome: out.key, flags: out.flags, stats };
}

// (a passenger beside him in his car: the worn model's own seat, R1's Doug; Mandi in R2)
async function seatPassenger(R, who) {
  try {
    const car = R.W.car, st = car.roadster?.__worn, w = st?.rigs?.[st.id], hc = w?.hotel;
    if (!hc?.group) return null;
    const seats = {}; hc.group.updateMatrixWorld(true);
    for (const [k, o] of Object.entries(hc.seats || {})) if (o) { const v = o.getWorldPosition(V()); hc.group.worldToLocal(v); seats[k] = [v.x, v.y, v.z]; }
    return seats.passenger ? await seatIn(R, hc.group, who, seats.passenger) : null;
  } catch (e) { console.warn('[rampage] passenger', e); return null; }
}

// a lens at the route's frame: [x, y, z] at (s, lat, up)
const shot = (id, dur, cam, look, fov = 42, extra = {}) => ({ id, dur, cam, look, fov, ...extra });

// ------------------------------------------------------------------------------------------------ the acts' stagers
const STAGERS = {
  // R2: three shops' glass shot out as the Kastell crawls by, then Jay leans out
  async driveby(c) {
    const { R, W, site, route, sAt, lead, place, fr, phone, note, sayAt, clearCrowd, cleanups, jayF, gunF, ground } = c;
    const app = W.app, side = site.side;
    const shops = [];
    for (const sp of site.shops) {
      const s = sAt + sp.ds, p = offsetAt(route, s, 0), n = { x: Math.cos(p.h) * side, z: -Math.sin(p.h) * side };
      const f = findFrontage(W, { x: p.x, z: p.z, nx: n.x, nz: n.z });
      const inset = clamp(Math.max(2, f.line - f.kerb) * 0.5, 1.6, 2.4);
      const st = buildStorefront(THREE, { name: sp.name, sub: sp.sub, night: true, width: 8, depth: inset, neon: sp.neon, cases: false });
      const F = { x: p.x + n.x * (f.line - inset), z: p.z + n.z * (f.line - inset) };
      placeStorefront(st, { x: F.x, z: F.z, out: Math.atan2(-n.x, -n.z), y: ground(F.x, F.z, 'person') }); st.attach(app.scene);
      try { app.renderer?.compileAsync?.(st.group, app.cameraSystem.camera, app.scene)?.catch?.(() => {}); } catch {}
      shops.push({ s, st, n, F, hit: false }); cleanups.push(() => st.dispose());
      // (a PAST DUE notice taped inside the door's glass: the story's own words)
      clearCrowd(F.x, F.z, 14);
    }
    const winW = (sh) => { const v = V().set(sh.st.window.x, (sh.st.window.y0 + sh.st.window.y1) / 2, 0.06); sh.st.group.localToWorld(v); return v; };
    const gun = gunF ? createGunner(R, { fig: gunF, car: { position: V(), heading: 0 }, chase: () => null, side: side > 0 ? 'L' : 'R', who: 'Duke', auto: false, hp: 0, phone }) : null;
    if (gun) c.cleanups.push(() => gun.stop());
    const fireAt = (sh) => {
      sh.hit = true; const w = winW(sh);
      try { gun?.fire?.({ i: 98, x: w.x, z: w.z }); } catch {} if (!gun) gunshot(W, { gain: 0.9, room: false });
      setTimeout(() => { try { sh.st.smash(W, { dir: [sh.n.x, sh.n.z], phone, speed: 5 }); } catch {} }, 60);
      note('shop', sh.st.group.name, Math.round(sh.s));
    };
    const s0 = sAt - site.pre;
    place(lead, s0, site.lane, null, site.crawl);
    let jayLean = 0;
    // (Jay leaning out to the lens: his head comes round to it, his arm out of the window, a little wave)
    const jayLens = { p: null };
    if (jayF) { const p0 = jayF.post; jayF.post = (dt) => { try { p0?.(dt); } catch {} if (jayLean < 0.02 || !jayF.bones) return; try { const B = jayF.bones, sh = B[ARMS[0] + 'L']; if (!sh) return; lead.group.updateMatrixWorld(true); const out = V().set((lead.hw || 1) + 0.45, 1.25 + Math.sin(performance.now() / 160) * 0.05, -0.2); lead.group.localToWorld(out); armTo(B, 'L', out, sh.getWorldPosition(V()).add(V().set(0, -0.3, 0)), jayLean, ARMS); } catch {} }; c.cleanups.push(() => { jayF.post = p0; }); }
    return {
      shots: [
        // (the neon street at dusk, low across Polk ahead of it: the first shop's window in frame, the Kastell crawling in)
        shot('neon', 2.0, fr(sAt - 2, -site.kerb + 0.8, 0.9), fr(sAt - 15, site.kerb * 0.6, 1.4), 46),
        // (the second window from the far pavement as it goes)
        shot('glass', 1.9, fr(sAt + 9, -site.kerb + 0.6, 1.3), fr(sAt - 1, site.kerb + 1.0, 1.5), 40),
        // (behind the Kastell, at Mandi's height in the MEGA 7: Jay out of his window, "Hi, Mands.")
        shot('hi', 1.8, fr(sAt + 1, site.lane - 0.6, 1.35), fr(sAt + 13, site.lane + 0.9, 1.3), 34),
      ],
      script(P, dt, u) {
        P.s = (P.s ?? s0) + site.crawl * dt; const q = offsetAt(route, P.s, site.lane); P.x = q.x; P.z = q.z; P.h = q.h; P.speed = site.crawl; P.y = ground(q.x, q.z);
        for (const sh of shops) if (!sh.hit && P.s >= sh.s - 1.5) fireAt(sh);
        const onHi = W.rampage.shotId === 'hi';
        if (onHi && !this.said) { this.said = true; if (!c.d.lines.some((l) => l.at === 'hi')) c.speak({ who: 'Jay', text: ACT_CREW.driveby.line }); }
        jayLean = onHi ? Math.min(1, jayLean + dt * 4) : 0;
      },
      during(P) { for (const sh of shops) if (!sh.hit && P.s >= sh.s - 1.5) fireAt(sh); jayLean = Math.max(0, jayLean - 0.05); },
      finish() { c.tapTwice('driveby'); for (const sh of shops) if (!sh.hit && Math.abs(lead.s - sh.s) < 3) fireAt(sh); },
      stats: () => ({ shops: shops.map((s) => s.hit) }),
    };
  },

  // R3: Duke at the wheel rams the morning traffic toward the market; the stalls on the Ferry Building's plaza
  async ram(c) {
    const { W, site, route, sAt, lead, place, fr, phone, note, clearCrowd, cleanups, ground, R } = c;
    const app = W.app, mk = site.market, mS = route.nearest(mk.at[0], mk.at[1]);
    const mp = offsetAt(route, mS, site.kerb + mk.back), side = 1;
    const g = marketStalls(THREE, mk.stalls, phone); g.position.set(mp.x, ground(mp.x, mp.z, 'person'), mp.z); g.rotation.y = mp.h; app.scene.add(g); cleanups.push(() => g.removeFromParent());
    try { app.renderer?.compileAsync?.(g, app.cameraSystem.camera, app.scene)?.catch?.(() => {}); } catch {}
    // (it swerves for the market's kerb at the end of its run, the guard round it)
    const guardP = offsetAt(route, mS, site.kerb + 2);
    // the Kastell at the kerb ahead, pulling out hard into the traffic
    place(lead, sAt + 6, -site.kerb + 1.2, null, 0);
    // (a city car in the lane just ahead to ram: the first car of the traffic near there, else none)
    let victim = null; try { const TS = app.trafficSystem; let bd = 40; for (const v of TS?.cars || []) { if (!v.edge || v.disabled) continue; const dd = Math.hypot(v.x - lead.x, v.z - lead.z); if (dd < bd) { bd = dd; victim = v; } } } catch {}
    note('ram-victim', !!victim);
    let rammed = false;
    return {
      guard: { x: guardP.x, z: guardP.z, r: site.guard.r },
      shots: [
        shot('fog', 2.1, fr(sAt + 34, site.lane - 2.5, 1.1), fr(sAt + 4, -site.kerb + 1.5, 1.0), 44),
        shot('ram', 1.6, fr(sAt + 17, side * -site.kerb + 0.4, 0.75), fr(sAt + 21, site.lane, 0.8), 40),
        // (the market in the fog from its stalls, the road beyond, where it is coming)
        shot('market', 2.0, fr(mS + 6, site.kerb + mk.back + 3, 1.6), fr(mS - 40, site.lane, 1.2), 50),
      ],
      script(P, dt, u) {
        if (u < 0.3) return;
        P.s = route.nearest(P.x, P.z, P.s ?? sAt, 30);
        const aim = offsetAt(route, P.s + 10, site.lane), wh = Math.atan2(aim.x - P.x, aim.z - P.z);
        P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -1.6 * dt, 1.6 * dt);
        P.speed = Math.min(16, (P.speed || 0) + 9 * dt); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
        if (victim && !rammed && Math.hypot(victim.x - P.x, victim.z - P.z) < 4.5) { rammed = true; note('ram-cut'); try { W.crash?.bank?.hit?.({ pos: [P.x, 0.8, P.z], vol: 1.0 }); W.crash?.fx?.spark?.(P.x, 0.6, P.z, Math.sin(P.h), Math.cos(P.h), phone ? 20 : 60, 8); c.K.hit(P.x, P.z, 9); } catch {} }
        clearCrowd(P.x + Math.sin(P.h) * 10, P.z + Math.cos(P.h) * 10, 12);
      },
      during(P) { if (Math.hypot(P.x - mp.x, P.z - mp.z) < 70) clearCrowd(mp.x, mp.z, 30); },
      onThrough() { clearCrowd(mp.x, mp.z, 30); try { R.M?.()?.log?.push(['rampage', 'market-scatter']); } catch {} },
      stats: () => ({ rammed, market: [Math.round(mp.x), Math.round(mp.z)] }),
    };
  },

  // R4: the truck boxed at the light, its crew out, driven off with the Kastell behind
  async hijack(c) {
    const { site, route, sAt, lead, escort, place, fr, note, ground, tapTwice } = c;
    place(lead, sAt, site.lane, null, 0); // (the truck at the light)
    if (escort) place(escort, sAt - 14, site.lane + 3.4, null, 9); // (the Kastell coming up the next lane)
    const box = offsetAt(route, sAt + 7.5, site.lane + 0.6);
    let opened = false;
    return {
      shots: [
        // (golden hour, from the corner ahead: the truck at the light, the Kastell swinging in across its nose)
        shot('box', 2.2, fr(sAt + 26, site.lane - 4.5, 1.2), fr(sAt + 2, site.lane + 1.0, 1.3), 40),
        // (close: the truck's door open, the cab taken; Jay's two taps on his roof)
        shot('take', 1.6, fr(sAt + 2.5, site.lane + 3.2, 1.45), fr(sAt + 0.5, site.lane - 0.8, 1.55), 38),
        // (the truck pulls away round the Kastell, which falls in behind: the escort)
        shot('away', 2.0, fr(sAt + 30, site.lane + 5.5, 2.0), fr(sAt + 8, site.lane, 1.2), 46),
      ],
      script(P, dt, u) {
        if (P === escort) {
          if (u < 2.0) { const tx = box.x, tz = box.z, dx = tx - P.x, dz = tz - P.z, dd = Math.hypot(dx, dz); const wh = Math.atan2(dx, dz) + (dd < 6 ? -0.8 : 0); P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -2.2 * dt, 2.2 * dt); P.speed = dd > 0.6 ? Math.min(9, dd * 2) : 0; P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); }
          else if (u > 3.8) { P.s = route.nearest(P.x, P.z, P.s ?? sAt, 30); const aim = offsetAt(route, P.s + 8, site.lane + 2.4), wh = Math.atan2(aim.x - P.x, aim.z - P.z); P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -1.5 * dt, 1.5 * dt); P.speed = Math.min(8, (P.speed || 0) + 4 * dt); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); }
          else P.speed = 0;
          return;
        }
        if (u > 2.1 && !opened) { opened = true; try { P.rs?.setDoor?.('L', 1); } catch {} tapTwice('hijack'); note('truck-taken'); }
        if (u > 3.6) { try { P.rs?.setDoor?.('L', 0); } catch {} P.s = route.nearest(P.x, P.z, P.s ?? sAt, 30); const aim = offsetAt(route, P.s + 10, site.lane - 0.8), wh = Math.atan2(aim.x - P.x, aim.z - P.z); P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -1.2 * dt, 1.2 * dt); P.speed = Math.min(10, (P.speed || 0) + 3.5 * dt); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); }
      },
      stats: () => ({ opened }),
    };
  },

  // R5: the ATM on its chain, torn out of the wall; the cash down Larkin
  async atm(c) {
    const { W, site, route, sAt, lead, place, fr, phone, note, clearCrowd, cleanups, ground, tapTwice, K } = c;
    const app = W.app, side = site.side;
    const p = offsetAt(route, sAt, 0), n = { x: Math.cos(p.h) * side, z: -Math.sin(p.h) * side };
    const f = findFrontage(W, { x: p.x, z: p.z, nx: n.x, nz: n.z });
    const wallAt = { x: p.x + n.x * (f.line - 0.05), z: p.z + n.z * (f.line - 0.05) }, outH = Math.atan2(-n.x, -n.z);
    const A = buildAtm(THREE); A.group.position.set(wallAt.x, ground(wallAt.x, wallAt.z, 'person'), wallAt.z); A.group.rotation.y = outH; app.scene.add(A.group); cleanups.push(() => A.dispose());
    clearCrowd(wallAt.x, wallAt.z, 16);
    // the Kastell nose out at the kerb past it, its rear (the winch) to the ATM
    place(lead, sAt + 6.5, side * (site.kerb - 1.3), null, 0);
    const chain = buildChain(THREE, phone ? 14 : 22); app.scene.add(chain.mesh); cleanups.push(() => chain.dispose());
    const hitch = () => { const v = V().set(0, 0.62, -(lead.hl || 2.4) - 0.15); lead.group.updateMatrixWorld(true); return lead.group.localToWorld(v); };
    const B = createPaperBurst(W, { phone }); cleanups.push(() => B.dispose());
    let ripped = false, raf = 0, last = performance.now(), dragT = 0;
    const tick = () => { raf = requestAnimationFrame(tick); const nw = performance.now(), dt = Math.min(0.05, (nw - last) / 1000); last = nw; try { B.update(dt); } catch {} try { A.update(dt, ripped ? hitch() : null, site.atm.chain, ground); } catch {} try { chain.set(hitch(), A.hook()); } catch {}
      if (ripped && Math.abs(lead.speed || 0) > 3 && (dragT -= dt) <= 0) { dragT = phone ? 0.12 : 0.06; const q = A.group.position; try { W.crash?.fx?.spark?.(q.x, q.y + 0.1, q.z, -Math.sin(lead.h), -Math.cos(lead.h), phone ? 3 : 7, 5); } catch {} } };
    raf = requestAnimationFrame(tick); cleanups.push(() => cancelAnimationFrame(raf));
    const rip = () => {
      if (ripped) return; ripped = true; note('atm-rip');
      A.rip(); const q = A.group.position;
      try { W.crash?.bank?.hit?.({ pos: [q.x, 1.0, q.z], vol: 1.2 }); W.crash?.fx?.bits?.(q.x, 1.0, q.z, -n.x * 4, -n.z * 4, phone ? 20 : 60, 'glass'); W.crash?.fx?.spark?.(q.x, 0.9, q.z, -n.x, -n.z, phone ? 20 : 60, 9); W.crash?.jolt?.(0.3, -n.x, -n.z); } catch {}
      // (the cash: two bursts down the street, the wind taking it; the cap is the burst's own)
      try { B.burst(q.x, 1.2, q.z, -n.x * 3 + Math.sin(lead.h) * 2, -n.z * 3 + Math.cos(lead.h) * 2, phone ? 600 : 1100); setTimeout(() => B.burst(q.x, 1.0, q.z, Math.sin(lead.h) * 4, Math.cos(lead.h) * 4, phone ? 400 : 800), 450); } catch {}
    };
    return {
      shots: [
        // (overcast, the chain taut between the winch and the ATM; Jay's taps)
        shot('chain', 1.9, fr(sAt + 2, -side * (site.kerb - 1.0), 1.3), fr(sAt + 3.5, side * (site.kerb + 0.6), 1.1), 42),
        // (the rip: from up the pavement, the ATM coming out of the wall, the cash)
        shot('rip', 2.0, fr(sAt - 7, side * (site.kerb + 0.5), 1.5), fr(sAt + 1, side * (site.kerb + 1.2), 1.0), 44),
        // (away, the ATM dragging on its chain, sparks, the cash blowing down the street)
        shot('drag', 1.8, fr(sAt + 34, -side * 1.5, 1.6), fr(sAt + 10, side * (site.kerb - 1.5), 0.9), 46),
      ],
      script(P, dt, u) {
        if (u < 1.0) return;
        if (u >= 1.0 && !this.tapped) { this.tapped = true; tapTwice('atm'); }
        if (u < 1.7) return;
        P.speed = Math.min(12, (P.speed || 0) + 10 * dt);
        P.s = route.nearest(P.x, P.z, P.s ?? sAt, 30); const aim = offsetAt(route, P.s + 9, site.lane), wh = Math.atan2(aim.x - P.x, aim.z - P.z);
        P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -0.9 * dt, 0.9 * dt);
        P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
        const hz = hitch(); if (!ripped && Math.hypot(hz.x - wallAt.x, hz.z - wallAt.z) > site.atm.chain + 0.4) { rip(); K.hit?.(P.x, P.z, 6); }
      },
      finish() { if (!ripped) rip(); },
      stats: () => ({ ripped, paper: B.stats?.() || null }),
    };
  },

  // the women's white car at the kerb, away
  async bait(c) {
    const { site, route, sAt, lead, place, fr, note, sayAt, speak, d, ground } = c;
    place(lead, sAt, site.side * (site.kerb - 1.4), null, 0);
    return {
      shots: [
        // (low from its front three-quarter: Rocky at the passenger window, Whiteout at the wheel)
        shot('kerb', 2.2, fr(sAt + 7, site.side * (site.kerb - 3.6), 0.95), fr(sAt + 0.5, site.side * (site.kerb - 1.4), 1.2), 36),
        shot('away', 1.9, fr(sAt - 9, site.lane - 1.2, 1.4), fr(sAt + 14, site.lane, 1.1), 44),
      ],
      script(P, dt, u) {
        if (u > 0.5 && !this.said) { this.said = true; if (!d.lines.some((l) => l.at === 'kerb')) speak({ who: 'Rocky', text: ACT_CREW.bait.line }); }
        if (u < 2.3) return;
        P.s = route.nearest(P.x, P.z, P.s ?? sAt, 30); const aim = offsetAt(route, P.s + 9, site.lane), wh = Math.atan2(aim.x - P.x, aim.z - P.z);
        P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -1.4 * dt, 1.4 * dt); P.speed = Math.min(14, (P.speed || 0) + 9 * dt);
        P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
        if (!this.noted) { this.noted = true; note('white-away'); }
      },
    };
  },
};

// ------------------------------------------------------------------------------------------------ the women's driving
// THE PHANTOM (the owner, 4 Dec: the women drive the Kastell in Act II; "obey every sign but stay impossible to catch"): the
// aggressor's contract (script, mode, stats) with none of its violence. It keeps to its lane at the city's limit, stops
// clean at every junction on its route for a beat (a full stop, the roof never tapped) unless he is right on it, holds one
// light ahead of him (a gap it rubber-bands to), and only when he closes inside `close` m does it leave him, still in its
// lane; never a ram, never the wrong side. THE HARD RULE as the aggressor's: it stops short of anyone in its way.
export const PHANTOM = Object.freeze({ limit: 15.6, flee: 22, gap: [34, 48], close: 14, stop: 1.1, junction: 9, accel: 4.5, brake: 7 });
function createPhantom(R, { P, route, target, lane = 0, phone = false } = {}) {
  const { W, app } = R, cm = app.controllerManager, TS = app.trafficSystem;
  const S = { mode: 'lead', t: 0, rams: 0, swipes: 0, shoves: 0, taps: 0, minPed: Infinity, pedStops: 0, dodges: 0, stops: 0, stopT: 0, wrongWay: 0, log: [] };
  const note = (k, v) => { S.log.push([+S.t.toFixed(2), k, v]); if (S.log.length > 40) S.log.shift(); };
  const ground = (x, z) => { const y = cm.getGroundHeight(x, z, 'car'); return Number.isFinite(y) ? y : P.y || 0; };
  // (the junctions along its route: the route's own points past the first, by their s)
  const nodes = [];
  for (let u = 0, k = -1; u <= route.len; u += 1) { const p = route.at(u); if (p.k !== k) { if (k >= 0) nodes.push(u); k = p.k; } }
  let nextNode = 0;
  const bodyGap = (x, z) => { const dx = x - P.x, dz = z - P.z, c = Math.cos(P.h), s = Math.sin(P.h), lx = Math.abs(dx * c - dz * s) - P.hw, lz = Math.abs(dx * s + dz * c) - P.hl; return Math.max(lx, lz) < 0 ? Math.max(lx, lz) : Math.hypot(Math.max(0, lx), Math.max(0, lz)); };
  const people = () => { const out = []; try { for (const o of W.street?.crowd?.around?.(P.x, P.z, 30, []) || []) out.push(o); } catch {} try { for (const p of TS?.peds || []) if (p && !p.away && Math.abs(p.x - P.x) < 30 && Math.abs(p.z - P.z) < 30) out.push(p); } catch {} return out; };
  function script(P0, dt) {
    S.t += dt; P.s = route.nearest(P.x, P.z, P.s ?? 0, 40);
    const me = target(), meS = route.nearest(me.position.x, me.position.z, P.s - 60 > 0 ? P.s - 60 : 0, 200), gap = P.s - meS;
    while (nextNode < nodes.length && nodes[nextNode] < P.s + 0.5) nextNode++;
    let vt;
    if (S.mode === 'park') vt = 0;
    else if (gap < PHANTOM.close) vt = PHANTOM.flee;
    else vt = Math.max(0, Math.min(PHANTOM.limit, (me.speed || 0) * 0.9 + (gap - PHANTOM.gap[0]) * 0.35));
    if (gap > PHANTOM.gap[1] + 30) vt = Math.min(vt, 4);
    // (a full stop at the junction ahead, its beat, then on: unless he is on it)
    const toNode = nextNode < nodes.length ? nodes[nextNode] - P.s : Infinity;
    if (S.stopT > 0) { S.stopT -= dt; vt = 0; if (S.stopT <= 0) { nextNode++; note('go'); } }
    else if (toNode < PHANTOM.junction && gap > PHANTOM.close + 6 && S.mode !== 'park') { const v = Math.sqrt(Math.max(0, 2 * PHANTOM.brake * Math.max(0, toNode - 3))); vt = Math.min(vt, v); if (toNode < 3.5 && Math.abs(P.speed) < 1) { S.stopT = PHANTOM.stop; S.stops++; note('stop', Math.round(P.s)); } }
    // (THE HARD RULE: anyone ahead in its lane, it stops short; the closest while moving recorded)
    for (const o of people()) { const g = bodyGap(o.x, o.z); if (Math.abs(P.speed) > 0.5 && g < S.minPed) S.minPed = g; const dx = o.x - P.x, dz = o.z - P.z, al = dx * Math.sin(P.h) + dz * Math.cos(P.h), la = Math.abs(dx * Math.cos(P.h) - dz * Math.sin(P.h)); if (al > 0 && al < P.hl + 3 + Math.max(0, P.speed) * 0.8 && la < P.hw + 0.9) { vt = 0; S.pedStops++; } }
    P.speed += Math.max(-PHANTOM.brake * 1.6 * dt, Math.min(PHANTOM.accel * dt, vt - P.speed));
    const aim = offsetAt(route, P.s + Math.max(7, P.speed * 0.9), lane), wh = Math.atan2(aim.x - P.x, aim.z - P.z);
    P.h += clamp(Math.atan2(Math.sin(wh - P.h), Math.cos(wh - P.h)), -1.6 * dt, 1.6 * dt);
    P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
    P.roll = lerp(P.roll || 0, 0, dt * 4); P.pitch = lerp(P.pitch || 0, P.speed < 0.5 && S.stopT > 0 ? 0.012 : 0, dt * 6);
    try { P.update?.(dt, P.speed); } catch {}
  }
  return { script, mode(m) { if (m !== S.mode) { note('mode', m); S.mode = m; } return S.mode; }, stop() {},
    stats: () => ({ mode: S.mode, profile: 'women', s: Math.round(P.s || 0), of: Math.round(route.len), v: +(P.speed || 0).toFixed(1), rams: 0, swipes: 0, shoves: 0, taps: 0, stops: S.stops, pedStops: S.pedStops, dodges: 0, minPed: Number.isFinite(S.minPed) ? +S.minPed.toFixed(2) : null, wrongWay: 0, log: S.log.slice(-12) }) };
}

// ------------------------------------------------------------------------------------------------ the props
// the farmers' market: canopy stalls in a row along the plaza's kerb (+x along it, +z away from the road), tables, crates
// of produce (instanced), striped canopies; nothing lettered
function marketStalls(T, n = 6, phone = false) {
  const g = new T.Group(); g.name = 'a2-market';
  const pole = new T.MeshStandardMaterial({ color: '#B9B9B4', roughness: 0.4, metalness: 0.7 });
  const table = new T.MeshStandardMaterial({ color: '#8A6A48', roughness: 0.7 });
  const cloths = ['#F3F1EA', '#2F6B4A', '#F3F1EA', '#B5452E', '#F3F1EA', '#3A5A8A'].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9, side: T.DoubleSide }));
  const produce = ['#D8462B', '#F0A23A', '#6EA83A', '#E9D04A', '#7A3A6A', '#2F3D1C'];
  const crate = new T.BoxGeometry(0.5, 0.22, 0.36), fruit = new T.SphereGeometry(0.055, 8, 6);
  const crateM = new T.MeshStandardMaterial({ color: '#A88454', roughness: 0.85 });
  const fruitIM = new T.InstancedMesh(fruit, new T.MeshStandardMaterial({ roughness: 0.6 }), n * (phone ? 40 : 90)); fruitIM.instanceColor = new T.InstancedBufferAttribute(new Float32Array(fruitIM.count * 3), 3);
  const m4 = new T.Matrix4(), col = new T.Color(); let k = 0;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 4.2, z = 1.5 + (i % 2) * 0.4;
    for (const [dx, dz] of [[-1.4, -1.3], [1.4, -1.3], [-1.4, 1.3], [1.4, 1.3]]) { const p = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.3, 6), pole); p.position.set(x + dx, 1.15, z + dz); g.add(p); }
    const top = new T.Mesh(new T.ConeGeometry(2.1, 0.7, 4, 1, true), cloths[i % cloths.length]); top.position.set(x, 2.55, z); top.rotation.y = Math.PI / 4; top.castShadow = true; g.add(top);
    const tb = new T.Mesh(new T.BoxGeometry(2.6, 0.06, 1.0), table); tb.position.set(x, 0.78, z - 0.6); tb.castShadow = true; g.add(tb);
    for (let j = 0; j < 4; j++) {
      const cr = new T.Mesh(crate, crateM); cr.position.set(x - 0.95 + j * 0.63, 0.92, z - 0.6); g.add(cr);
      const c0 = produce[(i + j) % produce.length];
      for (let q = 0; q < (phone ? 10 : 22) && k < fruitIM.count; q++, k++) { m4.makeTranslation(x - 0.95 + j * 0.63 + (Math.random() - 0.5) * 0.4, 1.06 + Math.random() * 0.04, z - 0.6 + (Math.random() - 0.5) * 0.26); fruitIM.setMatrixAt(k, m4); fruitIM.setColorAt(k, col.set(c0).multiplyScalar(0.85 + Math.random() * 0.3)); }
    }
  }
  fruitIM.count = k; fruitIM.instanceMatrix.needsUpdate = true; fruitIM.instanceColor.needsUpdate = true; g.add(fruitIM);
  // (rotated so the row runs along the road: its local +x along the route)
  const wrap = new T.Group(); wrap.name = 'a2-market-wrap'; g.rotation.y = -Math.PI / 2; wrap.add(g);
  return wrap;
}
// the ATM: a steel cabinet set in a stone surround in the wall (its front +z, out to the street), a screen and keypad, the
// credit union's fascia over it (BAYLINE CREDIT UNION: invented); torn out, the cabinet leaves a dark hole and goes where the
// chain takes it, dragging and tumbling
function buildAtm(T) {
  const group = new T.Group(); group.name = 'a2-atm';
  const wall = new T.Group(); wall.name = 'a2-atm-wall';
  const stone = new T.MeshStandardMaterial({ color: '#8E8A82', roughness: 0.85 });
  const hole = new T.Mesh(new T.BoxGeometry(1.05, 1.75, 0.06), new T.MeshStandardMaterial({ color: '#0C0B0A', roughness: 1 })); hole.position.set(0, 0.95, 0.02); wall.add(hole);
  for (const [w, h, x, y] of [[1.6, 0.25, 0, 1.95], [1.6, 0.12, 0, 0.06], [0.28, 2.0, -0.66, 1.0], [0.28, 2.0, 0.66, 1.0]]) { const b = new T.Mesh(new T.BoxGeometry(w, h, 0.2), stone); b.position.set(x, y, 0.1); b.castShadow = true; wall.add(b); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#123A5A'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#F2F2EE'; x.font = '700 44px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BAYLINE', 256, 36); x.font = '600 20px Arial'; x.fillText('C R E D I T   U N I O N', 256, 74);
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
  const fascia = new T.Mesh(new T.PlaneGeometry(1.6, 0.3), new T.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: '#FFFFFF', emissiveIntensity: 0.5, roughness: 0.5 })); fascia.position.set(0, 2.25, 0.21); wall.add(fascia);
  group.add(wall);
  const cab = new T.Group(); cab.name = 'a2-atm-cabinet';
  const steel = new T.MeshStandardMaterial({ color: '#9AA0A6', roughness: 0.35, metalness: 0.8 });
  const body = new T.Mesh(new T.BoxGeometry(0.95, 1.65, 0.7), steel); body.position.y = 0.85; body.castShadow = true; cab.add(body);
  const scr = new T.Mesh(new T.PlaneGeometry(0.42, 0.3), new T.MeshStandardMaterial({ color: '#0B2236', emissive: '#4FA8FF', emissiveIntensity: 0.9 })); scr.position.set(0, 1.25, 0.352); cab.add(scr);
  const pad = new T.Mesh(new T.BoxGeometry(0.3, 0.04, 0.2), new T.MeshStandardMaterial({ color: '#30343A', roughness: 0.5 })); pad.position.set(0, 0.98, 0.4); pad.rotation.x = 0.35; cab.add(pad);
  const hookAt = new T.Object3D(); hookAt.position.set(0, 0.9, 0.38); cab.add(hookAt);
  cab.position.set(0, 0.0, -0.2); group.add(cab);
  const st = { ripped: false, vx: 0, vz: 0, tumble: 0 };
  return {
    group,
    hook() { cab.updateMatrixWorld(true); return hookAt.getWorldPosition(new T.Vector3()); },
    rip() { st.ripped = true; scene0(cab); },
    // (torn out: in the world's frame, pulled along by the chain from the winch, sliding and turning on the road)
    update(dt, to, len, ground) {
      if (!st.ripped || !to) return;
      const p = cab.position, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
      if (d > len) { const k = (d - len) / d; p.x += dx * k; p.z += dz * k; st.tumble += dt * Math.min(6, (d - len) * 8); }
      p.y = Math.max(ground(p.x, p.z, 'car'), (p.y || 0) - dt * 6);
      cab.rotation.y = Math.atan2(dx, dz); cab.rotation.z = Math.sin(st.tumble) * 0.35; cab.rotation.x = -Math.PI / 2 * Math.min(1, st.tumble / 2);
    },
    dispose() { group.removeFromParent(); cab.removeFromParent(); },
  };
  function scene0(o) { o.updateMatrixWorld(true); const s = group.parent; if (s) s.attach(o); }
}
// the chain from the winch to the ATM: links along a sagging line (instanced), set each frame
function buildChain(T, n = 20) {
  const geo = new T.TorusGeometry(0.06, 0.016, 5, 10), mat = new T.MeshStandardMaterial({ color: '#5A5E62', roughness: 0.4, metalness: 0.85 });
  const mesh = new T.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.name = 'a2-chain';
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1);
  return {
    mesh,
    set(a, b) {
      if (!a || !b) return; const L = a.distanceTo(b), sag = Math.max(0, 0.9 - L * 0.08), yaw = Math.atan2(b.x - a.x, b.z - a.z);
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; p.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) - Math.sin(Math.PI * u) * sag, lerp(a.z, b.z, u)); q.setFromEuler(e.set(0, yaw, i % 2 ? Math.PI / 2 : 0)); m.compose(p, q, s); mesh.setMatrixAt(i, m); }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}

/** R3's cost carried: the MEGA 7's dents (W.act2.mega7, the damage's state() at R3's end) put back on it in a later mission
 *  (a staging hook: the car is repaired as new when a mission puts it far away, wagmi/crash/damage.js) */
export function replayMega7(W, rec) {
  const D = W.crash?.damage; if (!D || !rec) return 0;
  let n = 0; for (const dn of rec.dents || []) { try { D.hit?.(dn.sp || 12, dn.x ?? 0, dn.z ?? 0); n++; } catch {} }
  return n;
}
