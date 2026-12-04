// Mog City story runner: the Goon Squad's "AGGRESSOR" driving profile (Goonstown Story V2.1, STORY-V2-OUTLINE section 3
// "In the engine"). A pursuit car the story drives itself (pursuit's P.script, as the Hyde Street Jump's van): it runs a
// route ahead of the player, holding a lead that dares him on, and drives like the crew does:
//   - it IGNORES LIGHTS (a scripted car: nothing in it stops for a signal) and MAY GO THE WRONG WAY (the route is the
//     story's, one-way or not; Stockton St south of the tunnel is one-way the other way)
//   - it RAMS and SIDE-SWIPES the traffic: a car of the city's ahead in its way is aimed at, not avoided (the pursuit's
//     own collision does the blow: wrecks.js push, its cars knocked out of their lanes), and each hard one FEEDS THE
//     PILE-UP AI (crash/pileup.js start: the cars coming up brake, swerve, or don't) and the crash director's flying parts
//     (parts.js burst). No slow motion and no crash camera of its own: the director's beat is the player's, boost plus a
//     major impact only (beat-rules.js), and NO FIRE OR EXPLOSION after a crash, ever (director.js has none)
//   - it SHOVES PARKED CARS it clips at the kerb (a knock across, a crunch, sparks)
//   - it BRAKE-CHECKS him: close behind and closing, it stands on the brakes for a beat (rampage-rules.js brakeCheck)
//   - before each BURST (the start, after a brake-check, after a ram) the TWO-TAP ROOF SIGNAL: onTap()
//   - HARD RULE, the people: it steers ROUND every person near its way (the street crowd's and the city's own walkers),
//     at least AGG.ped.clear m outside its body, and if there is no way round it stops short (rampage-rules.js pedDodge);
//     the crowd-scatter system does the rest (wagmi/street crowd.scare: those ahead of it run). minPed records the
//     closest any person came to its body, for the check
//   const A = createAggressor(R, { P, route, target: () => car, vmax, lead, onTap, onRam, phone })
//   P.script = A.script;  A.stats()  A.mode('lead' | 'run' | 'park' | 'crash')  A.stop()
import { AGG, leadSpeed, brakeCheck, pedDodge, offsetAt } from './rampage-rules.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createAggressor(R, { P, route, target, vmax = AGG.vmax, lead = AGG.lead, lane = 0, room = 5.5, onTap = null, onRam = null, phone = false, yOf = null } = {}) {
  const { W, app } = R, cm = app.controllerManager, TS = app.trafficSystem;
  const ground = (x, z) => { if (yOf) { const y = yOf(x, z, P.s); if (Number.isFinite(y)) return y; } const y = cm.getGroundHeight(x, z, 'car'); return Number.isFinite(y) ? y : P.y || 0; };
  const S = { mode: 'lead', t: 0, lat: lane, latWant: lane, check: 0, checkS: {}, rams: 0, swipes: 0, shoves: 0, taps: 0, minPed: Infinity, pedStops: 0, dodges: 0, ramT: -1e9, lastTapT: -1e9, wrongWay: 0, kn: { x: 0, z: 0 }, log: [] };
  P.s = route.nearest(P.x, P.z); P.vx = P.vx || 0; P.vz = P.vz || 0;
  const note = (k, v) => { S.log.push([+S.t.toFixed(2), k, v]); if (S.log.length > 40) S.log.shift(); };
  const tap = (why) => { if (S.t - S.lastTapT < 1.2) return; S.lastTapT = S.t; S.taps++; note('tap', why); try { onTap?.(why); } catch (e) { console.warn('[aggressor] tap', e); } };
  // the people near its way, in its route's frame: the street crowd's and the city's walkers
  const _o = [];
  function people() {
    const out = [], cx = P.x, cz = P.z;
    try { for (const o of W.street?.crowd?.around?.(cx, cz, AGG.ped.look + 6, _o) || []) if (o.placed !== false) out.push(o); } catch {}
    try { for (const p of TS.peds || []) if (p && Number.isFinite(p.x) && Math.abs(p.x - cx) < 32 && Math.abs(p.z - cz) < 32 && !p.away) out.push(p); } catch {}
    return out;
  }
  const onWalk = (o) => { let w = false; try { w = !!cm.isPointOnSidewalk(o.x, o.z); } catch {} o.__walk = w; return w; };
  // a person's clearance to its body (its box, P.hw x P.hl), m (negative: inside)
  const bodyGap = (x, z) => { const dx = x - P.x, dz = z - P.z, c = Math.cos(P.h), s = Math.sin(P.h), lx = Math.abs(dx * c - dz * s) - P.hw, lz = Math.abs(dx * s + dz * c) - P.hl; return Math.max(lx, lz) < 0 ? Math.max(lx, lz) : Math.hypot(Math.max(0, lx), Math.max(0, lz)); };
  // the traffic near its way, with each car's place in the route's frame
  function trafficAhead() {
    const out = [], wk = W.crash?.wrecks, list = wk ? wk.vehicles : TS.cars || [];
    for (const v of list) {
      if (!v.edge || v.wreck || Math.abs(v.x - P.x) > 40 || Math.abs(v.z - P.z) > 40) continue;
      const q = route.local(v.x, v.z, P.s); out.push({ v, along: q.along, lat: q.lat });
    }
    return out;
  }
  let scanT = 0, ped = { lat: S.lat, vcap: Infinity }, near = [];
  function script(P_, dt) {
    if (!(dt > 0)) return;
    S.t += dt;
    const T = target(), tx = T.position.x, tz = T.position.z, vme = Math.max(0, T.speed || 0);
    const gap = Math.hypot(P.x - tx, P.z - tz);
    // (him behind it: his way along the route against its own)
    const sMe = route.nearest(tx, tz, P.s, 160), behind = sMe < P.s;
    let vt;
    if (S.mode === 'park' || S.mode === 'crash') vt = 0;
    else if (S.mode === 'run') vt = vmax;
    else vt = behind ? leadSpeed(P.s - sMe, vme, { lead, vmax }) : vmax;
    if (P.flat) vt *= Math.max(0.78, 1 - 0.05 * P.flat); // (run-flats: a little slower on each, never stopped by them)
    // ---- every 0.1 s: the people and the traffic round it
    if ((scanT -= dt) <= 0) {
      scanT = 0.1;
      const ps = people(); near = ps;
      const loc = ps.map((o) => ({ ...route.local(o.x, o.z, P.s), o, walk: onWalk(o) }));
      // (anyone in the road ahead or crossing (a crosswalk's walkers) within its stopping reach: it comes down to a pace it
      // can stop from, whatever it is chasing)
      S.crossCap = Infinity;
      for (const q of loc) if (q.along > 0 && q.along < Math.max(30, P.speed * 2.2) && Math.abs(q.lat - S.lat) < 9 && (!q.walk || q.o.state === 'cross')) S.crossCap = Math.min(S.crossCap, Math.max(5, Math.sqrt(2 * AGG.ped.decel * Math.max(0, q.along - P.hl - 3))));
      // (a person on the sidewalk is behind the kerb: kept 0.6 m clear of its body, not the road's full clearance)
      // (held up by people a while: the whole road is its to get round them (the other side's lanes too), and those in
      // its way are hurried off it: the crowd's scatter, scare and aside)
      const wide = S.blockT > 0.8 ? room + 3.5 : room;
      ped = pedDodge(loc.map((q) => (q.walk ? { ...q, clear: 0.6 } : q)), { lat: S.latWant, hw: P.hw, room: wide });
      if (S.blockT > 0.8) try { const C = W.street?.crowd; for (const q of loc) if (q.walk && q.along > -1 && q.along < 14 && Math.abs(q.lat - S.lat) < P.hw + 2.5) { C?.scare?.(q.o, P.x, P.z, 4); C?.aside?.(q.o, P.x, P.z); } } catch {}
      if (ped.lat !== S.latWant) { S.dodges++; note('dodge', +ped.lat.toFixed(1)); }
      if (ped.vcap < Infinity) { S.pedStops++; }
      // (those ahead of it run: the crowd's scatter)
      try { const C = W.street?.crowd; if (C) for (const q of loc) if (q.walk && q.o.state !== 'cross' && q.along > -3 && q.along < 22 && Math.abs(q.lat - S.lat) < 9 && q.o.state !== 'flee' && C.scare) { C.scare(q.o, P.x - Math.sin(P.h) * 6, P.z - Math.cos(P.h) * 6); if (Math.random() < 0.3) C.scream?.(q.o.x, 0, q.o.z, 0.3); } } catch {}
      // (the traffic: the nearest car ahead in reach and no person by it is aimed at, a ram or a side-swipe; else its lane)
      if (S.mode === 'lead' || S.mode === 'run') {
        let aim = null;
        if (S.t - S.ramT > AGG.ram.every) for (const c of trafficAhead()) {
          const pedNear = loc.some((q) => Math.hypot(q.o.x - c.v.x, q.o.z - c.v.z) < 6);
          if (!pedNear && c.along > 4 && c.along < AGG.ram.look && Math.abs(c.lat - S.lat) < 5 && (!aim || c.along < aim.along)) aim = c;
        }
        // (a side-swipe: its flank laid along the car's; a ram: its nose on the car's tail or face)
        S.latWant = aim ? clamp(aim.lat + (Math.abs(aim.lat - S.lat) > 1.2 ? Math.sign(S.lat - aim.lat) * (P.hw + 0.7) : 0), -room + P.hw, room - P.hw) : lerp(S.latWant, lane, 0.15);
        if (aim) S.aim = aim.v; else S.aim = null;
        // (a wreck it left, or a bus, is in its way, not a target: round it if there is room (the people's rule, a tighter
        // clearance), else on into it)
        try { const wk = W.crash?.wrecks, obst = [];
          for (const v of wk ? wk.vehicles : []) { if (!(v.wreck || v.bus) || Math.abs(v.x - P.x) > 30 || Math.abs(v.z - P.z) > 30) continue; const q = route.local(v.x, v.z, P.s); if (q.along > 2 && q.along < 22) obst.push({ ...q, clear: 1.3 }); }
          if (obst.length) { const r = pedDodge(obst, { lat: S.latWant, hw: P.hw, room: room + 2 }); if (r.vcap === Infinity && r.lat !== S.latWant) { S.latWant = r.lat; note('round-wreck', +r.lat.toFixed(1)); } }
        } catch {}
      }
    }
    // the HARD RULE over its own aim: the people's lateral place wins, and their speed cap
    const latGoal = ped.lat !== S.latWant && ped.vcap === Infinity ? ped.lat : S.latWant;
    if (ped.vcap < Infinity) vt = Math.min(vt, ped.vcap);
    // (and the last word, each frame: anyone within its body's clearance ahead of it in the next second: brake hard)
    if (S.crossCap < Infinity) vt = Math.min(vt, S.crossCap);
    // (the last word, on fresh positions every frame (a crossing walker moves between scans))
    near = people();
    for (const o of near) {
      // (the check's number: the closest a person came to its body while it was moving (one walking into it standing
      // still is not a hit); minTouch: any time at all, for the record)
      const g = bodyGap(o.x, o.z); if (g < (S.minTouch ?? Infinity)) S.minTouch = g; if (Math.abs(P.speed) > 0.5 && g < S.minPed) S.minPed = g;
      const dx = o.x - P.x, dz = o.z - P.z, al = dx * Math.sin(P.h) + dz * Math.cos(P.h), la = Math.abs(dx * Math.cos(P.h) - dz * Math.sin(P.h));
      const lim = P.hw + (onWalk(o) ? 0.45 : 0.9);
      if (al > 0 && al < P.hl + 2 + Math.max(0, P.speed) * 0.9 && la < lim) { vt = 0; S.lastStop = S.t; if (P.speed > 2) note('ped-stop', +al.toFixed(1)); }
      // (and anyone in the road at its flank or corner (a crosser stepping in beside it, its tail swinging on a turn): it
      // stands still until they are clear, rather than sweep them)
      else if (!onWalk(o) && al > -P.hl - 1 && al <= 0 && la < P.hw + 1.2) { vt = 0; S.lastStop = S.t; S.flankStops = (S.flankStops || 0) + 1; }
    }
    // (how long people have held it up: it never drives on through them; this widens its way round, above)
    const pedHeld = vt < 0.5 && (S.lastStop === S.t || ped.vcap < 3);
    S.blockT = pedHeld ? (S.blockT || 0) + dt : Math.max(0, (S.blockT || 0) - dt * 2);
    if (pedHeld && !S.blockNoted) { S.blockNoted = true; note('held-by-people', near.length); } else if (!pedHeld) S.blockNoted = false;
    // (wedged (in a jam, against a wreck) while it means to go and no person holds it: it noses through the city's cars
    // as the pursuit's own do (P.ghost: a few seconds clear of the traffic's boxes))
    const moved = Math.hypot(P.x - (S.px ?? P.x), P.z - (S.pz ?? P.z)); S.px = P.x; S.pz = P.z;
    S.wedge = vt > 3 && !pedHeld && moved < 0.5 * dt * 3 ? (S.wedge || 0) + dt : 0;
    if (S.wedge > 1.6 && !(P.ghost > 0)) { P.ghost = 2.5; S.wedge = 0; S.ghosts = (S.ghosts || 0) + 1; note('nose-through'); }
    if (P.ghost > 0) P.ghost -= dt;
    // ---- the brake-check
    const closing = vme - P.speed;
    if (S.mode === 'lead' && behind && brakeCheck(S.checkS, { gap, closing, t: S.t, behind })) { S.check = AGG.check.secs; note('brake-check', +gap.toFixed(1)); }
    if (S.check > 0) { S.check -= dt; vt = Math.min(vt, AGG.check.to); if (S.check <= 0) tap('after the check'); }
    // ---- steer: to its lateral place on the route a little ahead
    S.lat += clamp(latGoal - S.lat, -3.2 * dt, 3.2 * dt);
    const look = clamp(5 + P.speed * 0.45, 5, 16), aimP = offsetAt(route, P.s + look, S.lat);
    const want = Math.atan2(aimP.x - P.x, aimP.z - P.z);
    const turn = clamp(wrap(want - P.h), -2.4 * dt, 2.4 * dt); P.h += turn; P.w = turn / dt;
    // ---- its speed: up at its torque, down hard on the brakes (the brake lights come up: gwagon's own lamps read speed)
    P.speed += clamp(vt - P.speed, -(S.check > 0 || vt === 0 ? AGG.brake * 1.2 : AGG.brake) * dt, AGG.accel * dt);
    if (P.speed < 0.05 && vt === 0) P.speed = 0;
    // (a knock it took (the pursuit's collide adds to vx/vz): carried, and bled off)
    P.x += (Math.sin(P.h) * P.speed + P.vx) * dt; P.z += (Math.cos(P.h) * P.speed + P.vz) * dt;
    P.vx *= Math.max(0, 1 - 3.5 * dt); P.vz *= Math.max(0, 1 - 3.5 * dt);
    P.s = route.nearest(P.x, P.z, P.s, 40);
    // ---- on the road: its height, its pitch to the slope, its roll to the turn (and the Kastell's flats, its tilt)
    const fy = ground(P.x + Math.sin(P.h) * 1.6, P.z + Math.cos(P.h) * 1.6), by = ground(P.x - Math.sin(P.h) * 1.6, P.z - Math.cos(P.h) * 1.6);
    const kt = P.kastell?.tilt || { pitch: 0, roll: 0 };
    P.y = lerp(P.y, (fy + by) / 2, Math.min(1, dt * 12)); P.pitch = lerp(P.pitch, Math.atan2(by - fy, 3.2) + kt.pitch - clamp(turn, -0.2, 0.2) * 0, Math.min(1, dt * 6)); P.roll = lerp(P.roll, clamp(-P.w * P.speed * 0.004, -0.09, 0.09) + kt.roll, Math.min(1, dt * 5));
    // ---- the traffic it hits: a ram, a side-swipe (the pursuit's collide shoves them; this feeds the pile-up)
    if (S.mode === 'lead' || S.mode === 'run') contact(dt);
    // ---- the wrong way: going against the lane it is in (the city's lane under it, by its heading)
    if (S.t % 1 < dt) { try { const v = TS.laneAt?.(P.x, P.z); if (v && Math.cos(wrap(v.h - P.h)) < -0.5) S.wrongWay++; } catch {} }
    // (the story car's own parts: its wheels steered and turned, its lamps by its speed)
    try { P.update?.(dt, P.speed); P.setSteer?.(clamp(turn / dt * 0.25, -0.5, 0.5)); } catch {}
  }
  // a city car within its reach: the blow is the pursuit's; here it is counted, felt and handed on
  const seenHit = new WeakSet();
  function contact() {
    const wk = W.crash?.wrecks; if (!wk) return;
    for (const v of wk.vehicles) {
      if (!v.edge || Math.abs(v.x - P.x) > 7 || Math.abs(v.z - P.z) > 7) continue;
      const d = Math.hypot(v.x - P.x, v.z - P.z);
      if (d > P.hl + 2.6 || seenHit.has(v)) continue;
      if (!v.wreck) continue; // (the pursuit's collide knocked it out of its lane: a hit)
      seenHit.add(v); S.ramT = S.t;
      const fx = Math.sin(P.h), fz = Math.cos(P.h), dx = v.x - P.x, dz = v.z - P.z, side = Math.abs(dx * Math.cos(P.h) - dz * Math.sin(P.h)) > P.hw * 0.8 && Math.abs(dx * fx + dz * fz) < P.hl;
      if (side) S.swipes++; else S.rams++;
      note(side ? 'swipe' : 'ram', Math.round(P.speed));
      const Dr = W.crash?.director;
      try { Dr?.pileup?.start(v.x, v.z); } catch {}
      try { Dr?.parts?.burst?.(v, (v.x + P.x) / 2, (v.z + P.z) / 2, clamp(P.speed * 1.2, 12, 34), [fx, fz]); } catch {}
      try { W.crash?.fx?.bits?.((v.x + P.x) / 2, 0.8, (v.z + P.z) / 2, fx * 4, fz * 4, phone ? 10 : 28, 'glass'); } catch {}
      try { onRam?.({ v, side, speed: P.speed, x: (v.x + P.x) / 2, z: (v.z + P.z) / 2 }); } catch (e) { console.warn('[aggressor] ram', e); }
      if (!side) tap('after the ram');
    }
    // (a parked car it clips at the kerb: shoved across, a crunch and sparks; never one with a person by it)
    for (const v of TS.parked || []) {
      if (!v.placed || v.taken || Math.abs(v.x - P.x) > 6 || Math.abs(v.z - P.z) > 6) continue;
      const dx = v.x - P.x, dz = v.z - P.z, la = dx * Math.cos(P.h) - dz * Math.sin(P.h), al = dx * Math.sin(P.h) + dz * Math.cos(P.h);
      if (Math.abs(al) > P.hl + 1.6 || Math.abs(la) > P.hw + 1.15) continue;
      const s = Math.sign(la) || 1, push = (P.hw + 1.15 - Math.abs(la)) * 0.6;
      v.x += Math.cos(P.h) * s * push; v.z -= Math.sin(P.h) * s * push; v.yaw = (v.yaw || 0) + s * 0.04; v.moved = true;
      if (!seenHit.has(v)) { seenHit.add(v); S.shoves++; note('shove', Math.round(P.speed));
        try { W.audio?.play?.('carHit', { pos: [v.x, 0.6, v.z], vol: clamp(P.speed / 18, 0.3, 1) }); W.crash?.fx?.spark?.((v.x + P.x) / 2, 0.55, (v.z + P.z) / 2, -Math.cos(P.h) * s, Math.sin(P.h) * s, phone ? 8 : 22, 6); } catch {} }
    }
  }
  return {
    script, S,
    mode(m) { if (m !== S.mode) { note('mode', m); if (m === 'run' || (m === 'lead' && S.mode === 'park')) tap(m); S.mode = m; } return S.mode; },
    stats: () => ({ mode: S.mode, s: Math.round(P.s), of: Math.round(route.len), v: +P.speed.toFixed(1), lat: +S.lat.toFixed(2), rams: S.rams, swipes: S.swipes, shoves: S.shoves, taps: S.taps, dodges: S.dodges, pedStops: S.pedStops, minPed: Number.isFinite(S.minPed) ? +S.minPed.toFixed(2) : null, minTouch: Number.isFinite(S.minTouch) ? +S.minTouch.toFixed(2) : null, wrongWay: S.wrongWay, ghosts: S.ghosts || 0, flankStops: S.flankStops || 0, log: S.log.slice(-12) }),
    stop() { if (P.script === script) P.script = null; },
  };
}
