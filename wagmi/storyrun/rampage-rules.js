// Mog City story runner: THE GOON SQUAD RAMPAGE's rules (Goonstown Story V2.1, STORY-V2-OUTLINE section 3 "In the
// engine"). Plain functions, no three.js, so node --test runs them (tests/goonstown-v21.test.mjs):
//   - the `rampage` step's pack fields: rampageErrors(s) for the pack check (pack.js), normRampage(s) for the runner
//       { anchor, act: smash|driveby|ram|hijack|atm|pileup|bait|polk, car, crew, playAs: jake|doug,
//         goal: chase|intercept|protect|coverChase|record, cap (s), outcomes, lines, then, record }
//   - the cut-in's length (3-6 s, CUTIN), the clock hidden in a cut-in (driving only: clockShown)
//   - the event's state by goal: chaseState (stay on it), coverState (Doug's COVER band), interceptState, protectState,
//     recordState (M07.polk: hold alongside the Kastell's passenger side while Mandi films, a cumulative 8 s: polkClip)
//   - fail-forward: outcomeOf(d, result) -> { key, flags, meters }: an outcome only sets flags and costs; nothing fails
//   - the aggressor's choices (aggressor.js drives by them): leadSpeed, brakeCheck, pedDodge (the HARD RULE: it steers
//     round people, never through them), rammable, roofTaps, stageOf (the Kastell's damage states)
//   - a route as a polyline with its length along it: routeLine(points) -> { len, at(s), nearest(x, z, s0) }
// No line here is a real person's or brand's: the store is Halden & Vane Jewelers, the car the Kastell (no badge).

export const ACTS = Object.freeze(['smash', 'driveby', 'ram', 'hijack', 'atm', 'pileup', 'bait', 'polk']);
export const GOALS = Object.freeze(['chase', 'intercept', 'protect', 'coverChase', 'record']);
export const PLAY_AS = Object.freeze(['jake', 'doug']);
// (the crew's cars: the Kastell, and the getaway the crew switches to when it is crashed (the owner's amendment 3, 3 Dec:
// an Oaktown coupe in BLUE, that model's debut))
export const CREW_CARS = Object.freeze({ kastell: 'hotel/kastell', 'goon-blue': 'hotel/goon-blue', ironbay: 'hotel/ironbay', 'white-car': 'hotel/white-car', 'gray-van': 'hotel/gray-van' });
export const RAMPAGE_DEFAULTS = Object.freeze({ car: 'kastell', switchTo: 'goon-blue', crew: Object.freeze(['Jay', 'Duke']), playAs: 'jake', goal: 'chase', cap: 90 });
// the cut-in at the anchor: 3 to 6 s in all, no walking, the countdown clock hidden while it is up
export const CUTIN = Object.freeze({ min: 3, max: 6 });
// the bands, by goal (metres from the player's car to the crew's car)
export const BAND = Object.freeze({
  // chase: on it within `far`; past `lost` for `lostSecs`, lost (fail-forward: the outcome 'lost'); inside `near`, right on it
  chase: Object.freeze({ near: 9, far: 70, lost: 150, lostSecs: 8 }),
  // COVER (Doug's events): inside `near` he looks like he is catching them (Jay calls), past `far` dispatch notices; `warn`
  // s outside the band before either is said; the event is clean if he stays in it until the cap
  cover: Object.freeze({ near: 25, far: 90, warn: 2.5 }),
  // intercept: alongside or ahead within `reach` m with `hits` blows landed by his car (or its damage stage up to `stage`),
  // never before `minSecs` into the event (V2.2 R2: Mandi's tyre shots counted as blows and a test driver on its bumper
  // ended it in 5 s; the run-flats hold (the screenplay), so her shots are not blows)
  intercept: Object.freeze({ reach: 8, hits: 2, stage: 2, minSecs: 18 }),
  // record (M07.polk): alongside the crew car's `side` (its passenger side: its right), the side gap (between the two
  // bodies) under `gap` m and the centres within `along` m of each other, not braking (his decel under `brake` m/s2);
  // a cumulative `need` s fills the meter (Mandi's clip); `breakSecs` off it after filling a little is a break (her bark)
  record: Object.freeze({ gap: 3.0, along: 3.2, need: 8, brake: 3.5, breakSecs: 0.6 }),
  // protect: the crew's car kept off the guarded spot (`guard` m round it) until the cap, or boxed (stood still `boxed` s)
  protect: Object.freeze({ guard: 25, boxed: 2.5 }),
});
export const OUTCOMES = Object.freeze({ chase: ['kept', 'lost'], coverChase: ['clean', 'noticed', 'tooClose'], intercept: ['stopped', 'escaped'], protect: ['boxed', 'through'], record: ['filmed', 'missed'] });
export const RECORD_SIDES = Object.freeze(['passenger', 'driver', 'either']);

const isStr = (v, n = 64) => typeof v === 'string' && v.length > 0 && v.length <= n;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** the pack check's words for a `rampage` step (pack.js): [] when it is good */
export function rampageErrors(s) {
  const e = [];
  if (!s || typeof s !== 'object' || s.type !== 'rampage') return e;
  if (!isStr(s.anchor, 64) && !(Array.isArray(s.anchor) && s.anchor.length >= 2 && s.anchor.every((v) => Number.isFinite(v)))) e.push('rampage anchor: a site key or a place');
  if (!ACTS.includes(s.act)) e.push(`rampage act: one of ${ACTS.join(', ')}`);
  if (s.goal != null && !GOALS.includes(s.goal)) e.push(`rampage goal: one of ${GOALS.join(', ')}`);
  if (s.playAs != null && !PLAY_AS.includes(s.playAs)) e.push(`rampage playAs: one of ${PLAY_AS.join(', ')}`);
  if (s.car != null && !CREW_CARS[s.car]) e.push(`rampage car: one of ${Object.keys(CREW_CARS).join(', ')}`);
  if (s.switchTo != null && s.switchTo !== false && !CREW_CARS[s.switchTo]) e.push(`rampage switchTo: false or one of ${Object.keys(CREW_CARS).join(', ')}`);
  if (s.cap != null && !num(s.cap, 20, 240)) e.push('rampage cap: 20-240 s');
  if (s.crew != null && !(Array.isArray(s.crew) && s.crew.length >= 1 && s.crew.length <= 4 && s.crew.every((c) => isStr(c, 32)))) e.push('rampage crew: 1-4 cast names');
  if (s.outcomes != null) {
    if (typeof s.outcomes !== 'object' || Array.isArray(s.outcomes)) e.push('rampage outcomes: { <outcome>: { flags, meters } }');
    else for (const [k, o] of Object.entries(s.outcomes)) {
      if (!/^[a-zA-Z][a-zA-Z0-9]{0,23}$/.test(k)) { e.push(`rampage outcome name ${k}`); continue; }
      if (!o || typeof o !== 'object') { e.push(`rampage outcome ${k}: an object`); continue; }
      if (o.flags != null && !(Array.isArray(o.flags) && o.flags.every((f) => isStr(f, 48)))) e.push(`rampage outcome ${k} flags: names`);
      if (o.meters != null && !(typeof o.meters === 'object' && Object.values(o.meters).every((v) => num(v, -10, 10)))) e.push(`rampage outcome ${k} meters: { id: -10..10 }`);
    }
  }
  if (s.lines != null && !(Array.isArray(s.lines) && s.lines.every((l) => l && isStr(l.who, 32) && isStr(l.text, 300) && (l.at == null || num(l.at, 0, 240) || isStr(l.at, 24))))) e.push('rampage lines: [{ who, text, at: s | mark }]');
  if (s.then != null && !(s.then && typeof s.then === 'object' && s.then.type === 'pursuit')) e.push("rampage then: a pursuit step ({ type: 'pursuit', ... })");
  if (s.record != null) {
    const r = s.record;
    if (!r || typeof r !== 'object' || Array.isArray(r)) e.push('rampage record: { secs, side, flag, success, fail }');
    else {
      if (r.secs != null && !num(r.secs, 3, 30)) e.push('rampage record secs: 3-30');
      if (r.side != null && !RECORD_SIDES.includes(r.side)) e.push(`rampage record side: one of ${RECORD_SIDES.join(', ')}`);
      if (r.flag != null && !/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(r.flag)) e.push('rampage record flag: a flag name');
      for (const k of ['success', 'fail']) if (r[k] != null && !(Array.isArray(r[k]) && r[k].length <= 6 && r[k].every((l) => l && isStr(l.who, 32) && isStr(l.text, 300)))) e.push(`rampage record ${k}: up to 6 [{ who, text }]`);
    }
  }
  if (s.goal === 'record' && s.record == null) e.push('rampage goal record: its record { secs, side, flag }');
  return e;
}

/** the step with its defaults: the runner reads only this */
export function normRampage(s = {}) {
  const d = { ...RAMPAGE_DEFAULTS, ...s };
  d.crew = Array.isArray(s.crew) && s.crew.length ? s.crew.slice(0, 4) : [...RAMPAGE_DEFAULTS.crew];
  d.goal = GOALS.includes(s.goal) ? s.goal : RAMPAGE_DEFAULTS.goal;
  d.playAs = PLAY_AS.includes(s.playAs) ? s.playAs : RAMPAGE_DEFAULTS.playAs;
  d.car = CREW_CARS[s.car] ? s.car : RAMPAGE_DEFAULTS.car;
  d.switchTo = s.switchTo === false ? false : CREW_CARS[s.switchTo] ? s.switchTo : RAMPAGE_DEFAULTS.switchTo;
  d.cap = num(s.cap, 20, 240) ? s.cap : RAMPAGE_DEFAULTS.cap;
  d.outcomes = s.outcomes && typeof s.outcomes === 'object' ? s.outcomes : {};
  d.lines = Array.isArray(s.lines) ? s.lines : [];
  if (d.goal === 'record' || s.record) { const r = s.record || {}; d.record = { secs: num(r.secs, 3, 30) ? r.secs : BAND.record.need, side: RECORD_SIDES.includes(r.side) ? r.side : 'passenger', flag: typeof r.flag === 'string' && r.flag ? r.flag : 'polkClip', success: Array.isArray(r.success) ? r.success : [], fail: Array.isArray(r.fail) ? r.fail : [] }; }
  return d;
}

/** a cut-in's shots fitted into CUTIN: their `dur`s scaled so the whole is 3-6 s (each at least 0.6 s) */
export function fitCutin(shots, { min = CUTIN.min, max = CUTIN.max } = {}) {
  const list = (shots || []).map((s) => ({ ...s, dur: Math.max(0.6, +s.dur || 1.5) }));
  const sum = list.reduce((n, s) => n + s.dur, 0);
  if (!sum) return list;
  const k = sum < min ? min / sum : sum > max ? max / sum : 1;
  for (const s of list) s.dur = +(s.dur * k).toFixed(3);
  return list;
}
/** the countdown clock: shown while he drives, never over a cut-in (or any cutscene) */
export const clockShown = ({ cutin = false, cutscene = false, driving = true } = {}) => !cutin && !cutscene && !!driving;

/** chase: stay on the crew's car. S carries the lost timer; -> { state: 'close' | 'on' | 'far' | 'lost', lostT } */
export function chaseState(S, dist, dt, b = BAND.chase) {
  S.lostT = dist > b.lost ? (S.lostT || 0) + dt : Math.max(0, (S.lostT || 0) - dt * 2);
  const state = S.lostT >= b.lostSecs ? 'lost' : dist <= b.near ? 'close' : dist <= b.far ? 'on' : 'far';
  if (state === 'lost') S.lost = true;
  return { state, lostT: S.lostT };
}
/** COVER: Doug in the band; -> { state: 'in' | 'near' | 'far', call: null | 'dispatch' | 'jay' } (each call once per spell) */
export function coverState(S, dist, dt, b = BAND.cover) {
  const state = dist < b.near ? 'near' : dist > b.far ? 'far' : 'in';
  if (state !== S.state) { S.state = state; S.t = 0; S.called = false; } else S.t = (S.t || 0) + dt;
  let call = null;
  if (state !== 'in' && !S.called && S.t >= b.warn) { S.called = true; call = state === 'far' ? 'dispatch' : 'jay'; S[call] = (S[call] || 0) + 1; }
  return { state, call };
}
/** the outcome for COVER's record over the event (S from coverState) */
export const coverOutcome = (S) => ((S.jay || 0) > 0 ? 'tooClose' : (S.dispatch || 0) > 0 ? 'noticed' : 'clean');
export function interceptState(S, { dist, hits = 0, stage = 0, t = Infinity }, b = BAND.intercept) { if (t >= (b.minSecs || 0) && dist <= b.reach && (hits >= b.hits || stage >= b.stage)) S.stopped = true; return S.stopped ? 'stopped' : 'on'; }
/** RECORD (M07.polk): his car alongside the crew car while Mandi films through its window. In: the crew car's frame
 *  (along: m his centre ahead of its centre; lat: m his centre to its left, + (cos h, -sin h)), the two half widths, his
 *  decel (m/s2, + braking), dt. S carries the meter: S.t (s filmed, cumulative), S.on, S.off (s off since it was on),
 *  S.done. -> { state: 'rec' | 'off' | 'done', k: 0..1, call: null | 'hold' (it started filling) | 'break' (it broke) } */
export function recordState(S, { along, lat, hwA = 1, hwB = 1, decel = 0, dt = 1 / 60, side = 'passenger', need = BAND.record.need }, b = BAND.record) {
  if (S.done) return { state: 'done', k: 1, call: null };
  const sideOk = side === 'either' ? true : side === 'passenger' ? lat < 0 : lat > 0;
  const gap = Math.abs(lat) - hwA - hwB;
  const on = sideOk && gap < b.gap && gap > -0.4 && Math.abs(along) < b.along && decel < b.brake;
  let call = null;
  if (on) { if (!S.on && (S.t || 0) < need - 0.5) call = 'hold'; S.on = true; S.off = 0; S.t = (S.t || 0) + dt; }
  else { if (S.on) { S.off = (S.off || 0) + dt; if (S.off >= b.breakSecs) { S.on = false; S.breaks = (S.breaks || 0) + 1; call = 'break'; } } }
  if ((S.t || 0) >= need) { S.done = true; return { state: 'done', k: 1, call: null }; }
  return { state: S.on ? 'rec' : 'off', k: clamp((S.t || 0) / need, 0, 1), call };
}
export function protectState(S, { distToGuard, speed, dt }, b = BAND.protect) {
  if (distToGuard <= b.guard) S.through = true;
  S.still = speed < 1.5 ? (S.still || 0) + dt : 0; if (S.still >= b.boxed) S.boxed = true;
  return S.boxed ? 'boxed' : S.through ? 'through' : 'on';
}

/** fail-forward: the outcome for the event's record. Flags (rampage:<id>:<outcome> always, plus the step's own) and the
 *  costs (meters), nothing else: the story goes on either way */
export function outcomeOf(d, result) {
  const goal = GOALS.includes(d.goal) ? d.goal : 'chase';
  const allowed = OUTCOMES[goal];
  const key = allowed.includes(result) ? result : allowed[allowed.length - 1];
  const id = isStr(d.id, 48) ? d.id : `${d.act || 'rampage'}`;
  const own = (d.outcomes && d.outcomes[key]) || {};
  const flags = [`rampage:${id}:${key}`, ...(Array.isArray(own.flags) ? own.flags : [])];
  const meters = {}; for (const [m, v] of Object.entries(own.meters || {})) if (num(v, -10, 10)) meters[m] = v;
  return { key, flags, meters, line: own.line || null };
}

/* ---------------------------------------------------------------------------------------------- the aggressor -- */
// its numbers: top speed (m/s; the Kastell's own is 32 flat out), the lead it keeps on the player (m: further as he goes
// faster), the brake-check, the people's clearance (the HARD RULE), the rams
export const AGG = Object.freeze({
  vmax: 29, vmin: 6, cruise: 20, lead: Object.freeze([12, 34]), wait: 110, accel: 7.5, brake: 13,
  check: Object.freeze({ within: 11, closing: 2.5, every: 7, secs: 0.7, to: 4 }),
  ped: Object.freeze({ clear: 1.7, look: 24, stopAt: 4.5, decel: 9 }),
  ram: Object.freeze({ look: 26, lane: 3.2, every: 3.5 }),
  tap: Object.freeze({ gap: 0.28 }),
});
/** the speed that holds the lead: its own cruise (fast: it is getting away), faster still when he is on its bumper, easing
 *  off to let him close when he falls back past the lead it wants, idling on (daring him) when he is far behind */
export function leadSpeed(gap, vme, { lead = AGG.lead, vmax = AGG.vmax, vmin = AGG.vmin, wait = AGG.wait, cruise = AGG.cruise } = {}) {
  const want = clamp(lead[0] + Math.max(0, vme) * 0.6, lead[0], lead[1]);
  if (gap > wait) return vmin;
  const v = gap < want ? Math.max(Math.max(0, vme) + 3, cruise) : cruise - (gap - want) * 0.3;
  return clamp(v, vmin, vmax);
}
/** a brake-check: him close behind and closing, and not one in the last `every` s -> true (start one now) */
export function brakeCheck(S, { gap, closing, t, behind = true }, c = AGG.check) {
  if (!behind || gap > c.within || closing < c.closing) return false;
  if (S.lastCheck != null && t - S.lastCheck < c.every) return false;
  S.lastCheck = t; return true;
}
/**
 * The HARD RULE: the people. Given the people near its way, each { along (m ahead), lat (m across its route, + to the (cos h, -sin h) side, the car's left) },
 * its own lateral place `lat`, its half width `hw` and the road's half width `room`: -> { lat, vcap } where `lat` is the
 * nearest lateral place that keeps every person ahead `clear` m outside its body, and vcap the speed it may go so it
 * can still stop `stopAt` m short of one it cannot get round (Infinity: no one in its way).
 */
export function pedDodge(people, { lat = 0, hw = 1.0, room = 6, clear = AGG.ped.clear, look = AGG.ped.look, stopAt = AGG.ped.stopAt, decel = AGG.ped.decel } = {}) {
  const ahead = (people || []).filter((p) => p.along > -2 && p.along < look).sort((a, b) => a.along - b.along);
  if (!ahead.length) return { lat, vcap: Infinity, blocked: null };
  // (each person's own clearance if given (one on the sidewalk, behind the kerb, needs less: p.clear), else `clear`)
  const need = hw + clear, lo = -room + hw, hi = room - hw, needOf = (p) => hw + (Number.isFinite(p.clear) ? p.clear : clear);
  const ok = (L) => ahead.every((p) => Math.abs(p.lat - L) >= needOf(p));
  if (ok(lat)) return { lat, vcap: Infinity, blocked: null };
  // (the nearest lateral place that is clear of all of them, searched outward from where it is)
  for (let k = 0.5; k <= 2 * room; k += 0.5) for (const L of [lat - k, lat + k]) if (L >= lo && L <= hi && ok(L)) return { lat: L, vcap: Infinity, blocked: null };
  // (no way round: stop short of the first one in its way)
  const first = ahead.find((p) => Math.abs(p.lat - lat) < needOf(p)) || ahead[0];
  const room0 = Math.max(0, first.along - stopAt);
  return { lat, vcap: Math.sqrt(2 * decel * room0), blocked: first };
}
/** a car of the traffic it may ram or side-swipe: ahead in its way (along, lat across its route), no person near it */
export function rammable(v, { lat = 0, look = AGG.ram.look, lane = AGG.ram.lane, pedNear = false } = {}) {
  return !pedNear && v.along > 2 && v.along < look && Math.abs(v.lat - lat) < lane;
}
/** the two taps on the roof before a burst: the times (s) of each from t0 */
export const roofTaps = (t0 = 0, gap = AGG.tap.gap) => [t0, +(t0 + gap).toFixed(3)];
/** the Kastell's damage state by the blows it has taken (its own count, 0-100): 0 clean, 1 scuffed, 2 battered, 3 wrecked */
export const stageOf = (dmg) => (dmg >= 100 ? 3 : dmg >= 55 ? 2 : dmg >= 18 ? 1 : 0);

/* ------------------------------------------------------------------------------------------------ a route ---- */
/** a polyline [[x, z], ...] with its length along it: at(s) -> { x, z, h (heading: atan2(dx, dz)), k (segment) }, and
 *  nearest(x, z, s0) -> s (searched near s0 when given, so a car on it never jumps to another pass of the route) */
export function routeLine(points) {
  const P = (points || []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = cum[cum.length - 1] || 0;
  function at(s) {
    s = clamp(s, 0, len);
    let k = 1; while (k < P.length - 1 && cum[k] < s) k++;
    const a = P[k - 1] || P[0], b = P[k] || P[0], L = cum[k] - cum[k - 1] || 1, u = clamp((s - cum[k - 1]) / L, 0, 1);
    return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, h: Math.atan2(b[0] - a[0], b[1] - a[1]), k };
  }
  function nearest(x, z, s0 = null, win = 80) {
    let best = 0, bd = Infinity;
    for (let k = 1; k < P.length; k++) {
      if (s0 != null && (cum[k] < s0 - win || cum[k - 1] > s0 + win)) continue;
      const a = P[k - 1], b = P[k], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), px = a[0] + dx * u, pz = a[1] + dz * u, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; best = cum[k - 1] + u * Math.sqrt(L2); }
    }
    return best;
  }
  /** (x, z) in the route's frame at s: along it (m past s) and across it (m, + to the (cos h, -sin h) side: the left of its way) */
  function local(x, z, s) { const p = at(s), fx = Math.sin(p.h), fz = Math.cos(p.h), dx = x - p.x, dz = z - p.z; return { along: dx * fx + dz * fz, lat: dx * Math.cos(p.h) - dz * Math.sin(p.h) }; }
  return { points: P, cum, len, at, nearest, local };
}
/** a point `lat` m to the (cos h, -sin h) side of the route at s (the left of its way; the director's 'R') */
export function offsetAt(route, s, lat) { const p = route.at(s); return { x: p.x + Math.cos(p.h) * lat, z: p.z - Math.sin(p.h) * lat, h: p.h }; }
