// Mog City story runner: Hotel Week's steps and its campaign state (BRIEF: the step contract; master prompt section 3,
// the four engines; section 9, the systems). Imported by runner.js only when a world uses one of them.
//   countdown  { at: '160:00:00', blend: s, glance: s }       the campaign clock set from the launch countdown (the
//              countdown and the hour are one clock, clock.js); the chip up on Jake's phone for `glance` s (4)
//   time       { at: 'D3 19:30' | '19:30', blend: s, rate, to, sky, fog }   the hour, jumped to or swept to over
//              `blend` s; `rate` game minutes a real second from here (0 holds it); `to` it stops at; the day's sky
//   favor      { id, label, verb: carry|hold|honk|drive|wait, at, to, filmedBy, secs, objective } a favour for Doug:
//              played (hold / wait: held `secs`; honk: the horn on cue, H or the HONK button; carry / drive: to `to`,
//              a walk or a drive), filmed, and logged (campaign.favors). { newsReplay: true, title, line } instead
//              plays the log back as news footage (Mission 09)
//   impair     { level: 0..1, secs, fade }   input lag, drifting countdown digits, subtitles that lag and mishear, choices
//              that move under the thumb, the view swimming; prefers-reduced-motion: none of the motion, a dim instead
//   ritual     { night: 1..7, breaks, at, beats: { lobby, elevator, keycard, room, countdown, call, window: [steps] },
//              windowTo: 'HH:MM', windowBlend: s }   the nightly loop, beat by beat; `breaks` names the beat that
//              breaks tonight (its own steps play, or it is left out; 'all': no ritual at all, Night Four)
//   feed       { comments: [string | { user, text, likes }], title, secs, wait }   the comments under the viral post
// Campaign state (save.campaign): { v, T, day, night, mission, checkpoint, countdown, favors: [...], nights: {},
// relationship (the meters doug, dana, park, ruiz), evidence (flags ev.*), vehicle } (campaignOf).
import { parseClock, parseCountdown, countdownText, clockText, dayHour, bandOf } from './clock.js';

export const HW_STEPS = ['countdown', 'time', 'favor', 'impair', 'ritual', 'feed', 'robotaxi'];
export const VERBS = ['carry', 'hold', 'honk', 'drive', 'wait'];
export const BEATS = ['lobby', 'elevator', 'keycard', 'room', 'countdown', 'call', 'window'];
export const RELATIONS = ['doug', 'dana', 'park', 'ruiz'];
const FILMERS = ['a passer-by', 'a kid on a scooter', 'someone across the street', 'a delivery rider', 'a tourist', 'a man at a bus stop'];

// the pack's shapes for these steps: [] when sound (pack.js check calls it for every step)
export function hwStepErrors(s) {
  const e = [];
  if (!s || typeof s !== 'object') return e;
  const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  if (s.type === 'countdown' && parseCountdown(s.at) == null) e.push("countdown at: 'HHH:MM:SS'");
  if (s.type === 'time' && !parseClock(s.at)) e.push("time at: 'HH:MM' or 'D3 HH:MM'");
  if ((s.type === 'time' || s.type === 'countdown') && s.blend != null && !num(s.blend, 0, 120)) e.push('blend: 0-120 s');
  if (s.type === 'time' && s.rate != null && !num(s.rate, 0, 120)) e.push('rate: 0-120 game minutes a second');
  if (s.type === 'favor' && !s.newsReplay) {
    if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,31}$/.test(s.id)) e.push('favor id');
    if (!VERBS.includes(s.verb)) e.push(`favor verb: one of ${VERBS.join(', ')}`);
  }
  if (s.type === 'impair' && !num(s.level, 0, 1)) e.push('impair level: 0-1');
  if (s.type === 'ritual') {
    if (!num(s.night, 1, 7)) e.push('ritual night: 1-7');
    if (s.beats != null && (typeof s.beats !== 'object' || Array.isArray(s.beats) || Object.keys(s.beats).some((k) => !BEATS.includes(k)))) e.push(`ritual beats: ${BEATS.join(', ')}`);
    if (s.breaks != null && typeof s.breaks !== 'string') e.push('ritual breaks');
  }
  if (s.type === 'feed' && (!Array.isArray(s.comments) || !s.comments.length || s.comments.length > 40)) e.push('feed comments: 1-40');
  if (s.type === 'robotaxi' && !s.dismiss && s.to == null) e.push('robotaxi to');
  if (s.type === 'robotaxi' && s.limit != null && !num(s.limit, 5, 45)) e.push('robotaxi limit: 5-45 mph');
  if ((s.type === 'ride' && s.driver != null || s.type === 'ridealong') && !(Array.isArray(s.route) && s.route.length >= 1) && s.to == null) e.push(`${s.type} route`);
  if (s.type === 'explore') {
    if (!Array.isArray(s.items) || !s.items.length || s.items.length > 16) e.push('explore items: 1-16');
    else if (s.items.some((x) => !x || typeof x.id !== 'string' || (x.say != null && (typeof x.say !== 'object' || typeof x.say.text !== 'string')))) e.push('explore item: { id, label, say: { who, text }, need }');
  }
  return e;
}

// the campaign state as the save keeps it, from what the runner knows
export function campaignOf(save, clock, extra = {}) {
  const c = save.campaign || {};
  const T = clock ? clock.T : c.T ?? 8;
  const { day } = dayHour(T);
  const meters = save.meters || {}, flags = save.flags || {};
  return {
    v: 1, T, day, night: c.night || 0, mission: extra.mission ?? c.mission ?? null, checkpoint: extra.checkpoint ?? c.checkpoint ?? null,
    countdown: countdownText(clock ? clock.countdown() : 168 - T), clock: clockText(T),
    favors: Array.isArray(c.favors) ? c.favors : [], nights: c.nights || {},
    relationship: Object.fromEntries(RELATIONS.map((k) => [k, typeof meters[k] === 'number' ? meters[k] : 0])),
    evidence: Object.keys(flags).filter((k) => k.startsWith('ev.') && flags[k]).map((k) => k.slice(3)),
    vehicle: c.vehicle || null,
  };
}
// a favour as the log keeps it (and the news plays it back)
export function favorRecord(d, { where = '', T = null, mission = null, n = 0 } = {}) {
  return { id: d.id, label: d.label || d.id, verb: d.verb, where: d.where || where || '', filmedBy: d.filmedBy || FILMERS[n % FILMERS.length], mission, time: T == null ? '' : clockText(T).slice(3), T };
}
// what the impairment does to a line: some words come out wrong (seeded, so a retry mishears the same)
const MISHEAR = { managed: 'damaged', grocer: 'closer', witness: 'fitness', city: 'pity', looked: 'cooked', hotel: 'motel', coffee: 'cough', record: 'regard', shot: 'shop', door: 'more', paper: 'pepper', signing: 'sinking' };
export function mishear(text, level, seed = 1) {
  if (!level) return text;
  let h = seed >>> 0;
  return String(text).replace(/[A-Za-z']+/g, (w) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const lw = w.toLowerCase();
    if (MISHEAR[lw] && (h % 100) / 100 < level * 0.8) return w[0] === w[0].toUpperCase() ? MISHEAR[lw][0].toUpperCase() + MISHEAR[lw].slice(1) : MISHEAR[lw];
    if (w.length > 4 && (h % 1000) / 1000 < level * 0.08) return w.slice(0, -2) + '—';
    return w;
  });
}

// R: the runner's parts (runner.js hwParts) + { clock, phone, save, run(step, t), streetAt(x, z) }
export function createHotelWeek(R) {
  const { W, ui } = R;
  const save = R.save;
  // (the director for a held lens (the horn favour's watch), loaded here: the module's own import stays free of three)
  let cine = null; import('../mission/cine.js').then((m) => { cine = m; }).catch(() => {});
  const C = () => (save.campaign || (save.campaign = { v: 1, favors: [], nights: {} }));
  const S = {};
  S.countdown = async (d, t) => {
    const h = parseCountdown(d.at);
    R.clock.setCountdown(h, { blend: d.blend || 0 });
    C().T = R.clock.unlock - h;
    R.pinClock();
    R.phone?.glance(d.glance ?? 4);
    R.M()?.log.push(['countdown', d.at]);
    if (d.blend && d.wait !== false) await R.delay(d.blend, t);
  };
  S.time = async (d, t) => {
    const c = parseClock(d.at);
    if (d.sky !== undefined) R.clock.sky = d.sky; if (d.fog !== undefined) R.clock.fog = d.fog;
    R.clock.setHour(c.hour, { day: c.day, blend: d.blend || 0 });
    R.pinClock();
    if (d.rate != null) R.clock.run(d.rate, { to: d.to ? (() => { const x = parseClock(d.to); return x ? (x.day ? (x.day - 1) * 24 + x.hour : null) : null; })() : null });
    R.M()?.log.push(['time', d.at]);
    if (d.blend && d.wait) await R.delay(d.blend, t);
  };
  S.feed = async (d, t) => {
    const f = R.phone?.feed(d.comments, { title: d.title, secs: d.secs || 10, every: d.every || 0.9 });
    if (!f) return;
    if (d.wait) { await Promise.race([f.done, R.wait(() => false, t)]).catch(() => {}); f.close(); }
    else f.done.then(() => f.close());
  };
  // ---- the favours
  // (s2 round 1, the UI critic's 05 and 06: the horn favour was played with Jake on his feet beside Doug's car, a big HONK
  // with no key over the side door he was watching, an equal GET IN beside it on a phone and the objective gone after its
  // toast; the envelope's 10 s was a tiny white 'HOLD IT 7s' cut by the right edge on a computer and nothing at all on a
  // phone, with GET IN inviting him to break it. Now:
  //   - honk: "Wait in the car." He is seated at the wheel of the mission's car first (walked to its door, at once if the
  //     walk is blocked), the car held where it stands and no way out of it (no F, no EXIT) while he watches; the view
  //     turned to what he is watching (the step's `watch`, a place: M03's side door) so it sits mid-frame, clear of the
  //     HUD. On a phone the driving controls are put away (body.hw-watch): HONK is the one button. HONK carries its key, H,
  //     on a computer; the H is the favour's while the step runs (it had also flipped the city's clean view, main.js).
  //   - hold / wait: the time in a backed pill with a progress ring (mission/ui.js timer): a computer's under the launch
  //     clock at the top, a phone's a compact chip in the top HUD row beside the launch pill (s2 round 2). No GET IN
  //     (W.carF) until it is done, and no JUMP or SPRINT on a phone (W.standStill).
  //   - honk: the objective card stays up on a phone for the whole step (ui.objectivePin))
  const HONK_CSS = `
/* (s2 round 2, the UI critic's 06 desktop: the pill at the bottom centre sat on the cruiser's POLICE lettering and read as
   part of the decal. A computer's HONK is in a fixed HUD slot: right-aligned over the car's speed cluster (placeHonk sets
   --hk-* from #hud-cluster; this corner without it), clear of the car, with a keyline: a dark hairline inside a light one) */
#wg .hw-honk { position: absolute; right: var(--hk-right, 22px); bottom: var(--hk-bottom, 168px); z-index: 7; display: none; align-items: center; gap: 10px;
  padding: 10px 22px 10px 12px; border: 0; border-radius: 999px; background: #FFC93C; color: #111; cursor: pointer; pointer-events: auto;
  font: 800 22px/1 'Barlow Condensed', system-ui, sans-serif; letter-spacing: 3px;
  box-shadow: inset 0 0 0 1px rgba(17,17,17,.55), 0 0 0 1.5px rgba(10,12,16,.9), 0 0 0 3px rgba(255,255,255,.7), 0 8px 26px rgba(0,0,0,.45);
  animation: hwHonkIn .3s ease-out both; }
#wg .hw-honk.on { display: inline-flex; }
#wg .hw-honk .key { display: inline-block; min-width: 30px; padding: 0 7px; border-radius: 7px; background: #111; color: #FFC93C; box-sizing: border-box;
  font: 800 20px/30px 'Barlow Condensed', system-ui, sans-serif; letter-spacing: 0; text-align: center; }
#wg .hw-honk:active { transform: scale(.96); }
@keyframes hwHonkIn { from { opacity: 0; transform: translateY(8px); } }
/* (a phone, or a finger last: the one big round button where the thumb's gold action button sits; no key cap) */
:is(html.mc-phone, body.touch-enabled) #wg .hw-honk { left: auto; transform: none; right: calc(max(12px, env(safe-area-inset-right)) + 22px);
  bottom: calc(max(10px, env(safe-area-inset-bottom)) + 44px); width: 104px; height: 104px; padding: 0; justify-content: center; border-radius: 50%; font-size: 24px; letter-spacing: 2px; }
:is(html.mc-phone, body.touch-enabled) #wg .hw-honk:active { transform: scale(.94); }
:is(html.mc-phone, body.wg-tapui, body.touch-enabled) #wg .hw-honk .key { display: none; }
@keyframes hwHonkInP { from { opacity: 0; transform: scale(.8); } }
:is(html.mc-phone, body.touch-enabled) #wg .hw-honk { animation-name: hwHonkInP; }
@media (prefers-reduced-motion: reduce) { #wg .hw-honk { animation: none !important; } }
/* (watching from the driver's seat: the car's controls put away on a phone, HONK the one button; nothing to drive) */
body.hw-watch #wg-touch, body.hw-watch #touch-controls, body.hw-watch .touch-look-hint { display: none !important; }
body.hw-watch #wg .wg-help { display: none !important; }
/* (s2 round 2, 06: the car's DAMAGE row (crash/damage.js) under 0 MPH while the car is held for the favour: put away while he
   watches from the held car, back when the favour ends) */
body.hw-watch .wg-dmg { display: none !important; }`;
  let honkBtn = null;
  function honkButton() {
    if (honkBtn) return honkBtn;
    if (!document.getElementById('hw-honk-css')) { const st = document.createElement('style'); st.id = 'hw-honk-css'; st.textContent = HONK_CSS; document.head.appendChild(st); }
    honkBtn = document.createElement('button'); honkBtn.type = 'button'; honkBtn.className = 'hw-honk'; honkBtn.setAttribute('aria-label', 'Honk the horn (H)');
    honkBtn.innerHTML = '<span class="key" aria-hidden="true">H</span><span>HONK</span>'; // (its own cap, not a kbd: the page's kbd rules and the pad's glyph swap are for the game's keys)
    (document.getElementById('wg') || document.body).appendChild(honkBtn);
    return honkBtn;
  }
  // (a computer's HONK in its HUD slot: right-aligned with the car's speed cluster, 14 px over it; a phone's is CSS's alone)
  function placeHonk(btn) {
    if (document.documentElement.classList.contains('mc-phone') || document.body.classList.contains('touch-enabled')) return;
    const hc = document.getElementById('hud-cluster'), q = hc ? hc.getBoundingClientRect() : null;
    if (q && q.width > 0) { btn.style.setProperty('--hk-right', `${Math.round(innerWidth - q.right)}px`); btn.style.setProperty('--hk-bottom', `${Math.round(innerHeight - q.top + 14)}px`); }
    else { btn.style.removeProperty('--hk-right'); btn.style.removeProperty('--hk-bottom'); }
  }
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // (at the wheel of the mission's car, walked round to its door; a car more than 30 m off is not his to sit in)
  async function seatAtWheel(t) {
    const car = W.car, P = R.P || W.person;
    if (R.inCar?.() || !car || !P) return !!R.inCar?.();
    if (Math.hypot(car.position.x - P.position.x, car.position.z - P.position.z) > 30 || (car.mesh && car.mesh.visible === false)) return false;
    if (!W.ride?.phase) W.ride?.getIn?.(false);
    const t0 = R.now();
    await R.wait(() => (R.inCar() && !W.ride?.phase) || R.now() - t0 > 3500, t);
    if (!R.inCar() && !W.ride?.phase) W.ride?.getIn?.(true);
    await R.wait(() => (R.inCar() && !W.ride?.phase) || R.now() - t0 > 5000, t);
    return R.inCar();
  }
  // (what he watches: the place's own wall when the place is at one; a place out in the open (M03's side door resolves to
  // the open lot on the water side of Terry A. Francois Blvd, 23 m from where the drive parks, no building at it) gives
  // the building front nearest the car, leaning toward the place's side: rays from the car in 32 directions to the first
  // wall at least 3 m deep (a building, not a parked car), 35 m at most)
  function watchPoint(d) {
    // (hws2q2 cinema: a mark a staged place left for it (runner.js stageLots: the cold-storage side door) first)
    const mk = R.M()?.watchMarks?.[d.watch]; if (mk) return { x: mk.x, z: mk.z, name: mk.name, how: 'mark' };
    let p = null; try { p = R.placeOf(d.watch); } catch { p = null; }
    const car = W.car, cx = car.position.x, cz = car.position.z;
    const stand = (x, z) => { try { return R.standable ? R.standable(x, z, 0.1) : true; } catch { return true; } };
    const solid = (x, z, ux, uz) => { for (let k = 0; k <= 4; k++) if (stand(x + ux * k * 0.75, z + uz * k * 0.75)) return false; return true; };
    if (p && Number.isFinite(p.x)) { for (let a = 0; a < 8; a++) { const u = (a / 8) * Math.PI * 2, x = p.x + Math.sin(u) * 3, z = p.z + Math.cos(u) * 3; if (!stand(x, z) || !stand(p.x, p.z)) return { x: p.x, z: p.z, name: p.name || d.watch, how: 'place' }; } }
    const toP = p && Number.isFinite(p.x) ? Math.atan2(p.x - cx, p.z - cz) : null;
    let best = null;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a);
      for (let r = 2.5; r <= 35; r += 0.75) {
        const x = cx + ux * r, z = cz + uz * r;
        if (stand(x, z)) continue;
        if (!solid(x, z, ux, uz)) break;
        const score = r - (toP == null ? 0 : 6 * Math.cos(a - toP));
        if (!best || score < best.score) best = { x: x - ux * 0.3, z: z - uz * 0.3, r, score, name: p?.name || d.watch, how: 'front' };
        break;
      }
    }
    return best || (p && Number.isFinite(p.x) ? { x: p.x, z: p.z, name: p.name || d.watch, how: 'place' } : null);
  }
  // (the view from the driver's seat turned to what he watches: the chase camera's orbit, held while the car stands)
  function lookAtWatch(d) {
    if (!d.watch || !R.inCar()) return;
    const car = W.car, cs = R.app?.cameraSystem, p = watchPoint(d); if (!p || !cs) return;
    cs.orbitYawOffset = wrapA(Math.atan2(p.x - car.position.x, p.z - car.position.z) - car.heading); cs.userOrbitTimer = 0;
    W.hwWatch = p;
    R.M()?.log.push(['watch', d.watch, p.how, Math.round(Math.hypot(p.x - car.position.x, p.z - car.position.z))]);
  }
  // (hws2q2 cinema, 06: "Wait in the car. Anybody comes out that side door, tap the horn twice." The held view had been the
  // chase camera's orbit turned toward the door from wherever the drive stopped: the cruiser across the double yellow,
  // the door 30 m off and a few pixels high, the view facing the block across the road (s2r1-06). With a staged mark
  // (runner.js stageLots: the cold-storage side door and its kerb), the cruiser is parked at that kerb, nose to the end
  // wall, and a long lens is held on the door from just behind the driver's door: the stake-out's own picture, the door
  // in the middle of it and big enough to watch (W.hwWatchFrame: its bounds on the picture, the beat camera's assert).
  // The car camera itself (the driving crew's) is left alone: the lens is the director's, handed back at once after.
  function watchLens(d) {
    const mk = R.M()?.watchMarks?.[d.watch], car = W.car;
    if (!mk || !car) return null;
    if (mk.park && R.parkCar && Math.hypot(car.position.x - mk.park.x, car.position.z - mk.park.z) < 150) { R.parkCar(mk.park.x, mk.park.z, mk.park.h); car.halt = 40; car.speed = 0; }
    const h = car.heading, f = { x: Math.sin(h), z: Math.cos(h) }, left = { x: f.z, z: -f.x };
    // (which side the door is on: the lens stands outside the door on that side, a little behind the driver's seat)
    const side = Math.sign((mk.x - car.position.x) * left.x + (mk.z - car.position.z) * left.z) || 1;
    const port = (R.app?.cameraSystem?.camera?.aspect || 1.6) < 1;
    const gy = Number.isFinite(mk.gy) ? mk.gy : car.position.y;
    // (over the roof line from just behind the driver's door, a little higher than his eyes: the yard's chain-link is
    // between the road and the door, so the lens looks down through its upper mesh, not along its rails)
    const pos = [car.position.x - f.x * 1.1 + left.x * side * 1.25, gy + 2.05, car.position.z - f.z * 1.1 + left.z * side * 1.25];
    // (the look a little over the door: the wall light, the EXIT ONLY plate and the end wall's name over it in the frame)
    const look = [mk.x, gy + (port ? 1.9 : 1.45), mk.z];
    if (!cine) return null;
    const D = cine.createDirector(W); D.take();
    D.camera = { pos, look, fov: port ? 18 : 9, roll: 0, shake: null, band: false };
    W.hwWatchLens = { pos, look, mark: d.watch };
    return D;
  }
  // (the watched door's bounds on the picture as drawn: { box: [x0, y0, x1, y1] 0..1, area, inBand, onScreen })
  W.hwWatchFrame = () => {
    try {
      const L = W.hwWatchLens; const mk = L && R.M()?.watchMarks?.[L.mark]; if (!mk) return null;
      const cam = R.app.cameraSystem.camera; cam.updateMatrixWorld(); const V = new cam.position.constructor();
      const pts = []; for (const sa of [-1, 1]) for (const sy of [-1, 1]) { V.set(mk.x + mk.along.x * sa * mk.w / 2, mk.y + sy * mk.h / 2, mk.z + mk.along.z * sa * mk.w / 2).project(cam); pts.push([(V.x + 1) / 2, (1 - V.y) / 2, V.z]); }
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => +v.toFixed(3));
      const onScreen = pts.every((p) => p[2] < 1) && box[0] >= 0 && box[1] >= 0 && box[2] <= 1 && box[3] <= 1;
      const area = Math.max(0, Math.min(1, box[2]) - Math.max(0, box[0])) * Math.max(0, Math.min(1, box[3]) - Math.max(0, box[1]));
      // (and the door's bay: the leaf with its frame, step, keep-clear box, bollards, EXIT ONLY plate and wall light, 2.4 x 3 m)
      const bp = []; for (const sa of [-1, 1]) for (const yy of [mk.y - mk.h / 2 - 0.2, mk.y - mk.h / 2 + 3.0]) { V.set(mk.x + mk.along.x * sa * 1.2, yy, mk.z + mk.along.z * sa * 1.2).project(cam); bp.push([(V.x + 1) / 2, (1 - V.y) / 2]); }
      const bx = bp.map((p) => p[0]), by = bp.map((p) => p[1]), bay = Math.max(0, Math.min(1, Math.max(...bx)) - Math.max(0, Math.min(...bx))) * Math.max(0, Math.min(1, Math.max(...by)) - Math.max(0, Math.min(...by)));
      return { box, area: +area.toFixed(4), bay: +bay.toFixed(4), onScreen, inBand: box[0] >= 0.1 && box[2] <= 0.9 };
    } catch (e) { return { error: String(e).slice(0, 120) }; }
  };
  async function honk(d, t) {
    // ("Wait in the car": at the wheel first; `seated: false` plays it on foot as before)
    const seated = d.seated !== false && await seatAtWheel(t);
    const car = W.car, carF0 = W.carF, noExit0 = W.hwNoExit, halt0 = car?.halt || 0;
    let pressed = false, cueUp = false;
    const go = () => { if (cueUp) pressed = true; };
    // (the H is the favour's for the whole step: an early press does nothing, and it never reaches the city's clean view)
    const key = (e) => { if (e.code !== 'KeyH') return; e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) go(); };
    addEventListener('keydown', key, true);
    const btn = honkButton(); btn.onclick = go;
    if (seated) { W.carF = () => true; W.hwNoExit = true; document.body.classList.add('hw-watch'); lookAtWatch(d); }
    // (hws2q2 cinema, 06: with a staged mark, the cruiser parked at its kerb and the view held on the door itself)
    const held = seated ? watchLens(d) : null;
    ui.objectivePin?.(true);
    const t0 = R.now();
    try {
      await R.wait(() => {
        if (seated) { car.halt = 40; car.speed = 0; }
        // (the cue: after `cue` s someone comes out of the side door (a story's own npc step shows him); the horn on it)
        if (!cueUp && R.now() - t0 >= (d.cue || 0) * 1000) {
          cueUp = true; placeHonk(btn); btn.classList.add('on'); R.M()?.log.push(['honk-cue', seated ? 'seated' : 'on foot']);
          // (a test drive (?autopilot) honks on the cue, as a player would)
          if (R.flags?.autopilot) setTimeout(() => { pressed = true; }, 600);
        }
        return pressed || (cueUp && d.secs && R.now() - t0 > ((d.cue || 0) + d.secs) * 1000);
      }, t);
    } finally {
      btn.classList.remove('on'); btn.onclick = null; removeEventListener('keydown', key, true);
      ui.objectivePin?.(false);
      if (held) { try { held.release(0); } catch {} W.hwWatchLens = null; }
      if (seated) { W.carF = carF0; W.hwNoExit = noExit0; car.halt = halt0; document.body.classList.remove('hw-watch'); W.hwWatch = null; }
    }
    if (pressed) { W.audio?.play?.('horn', { pos: [R.me().x, 1, R.me().z] }); W.sfx?.play?.('horn'); setTimeout(() => W.audio?.play?.('horn', { pos: [R.me().x, 1, R.me().z] }), 260); }
    return pressed;
  }
  async function hold(d, t, label) {
    const secs = d.secs ?? 10, t0 = R.now(), carF0 = W.carF, still0 = W.standStill;
    // (no GET IN while he holds it: the car's door is not offered until the hold is done)
    W.carF = () => true;
    // (s2 round 2, the UI critic's 05 phone: JUMP and SPRINT stood live under 'Hold the envelope', and the objective card
    // with the time in it was held up over the facade. A hold is a stand-still beat: no JUMP or SPRINT on a phone
    // (W.standStill, touch.js) until it ends; its time a compact chip in the phone's top HUD row (ui.timer), the objective
    // card not held up for it (it docks as any objective does))
    W.standStill = true;
    const show = (o) => (ui.timer ? ui.timer(o) : ui.counter(o && o.label, o && `${o.left}s`));
    try { await R.wait(() => { const k = (R.now() - t0) / 1000; show({ label, left: Math.max(0, Math.ceil(secs - k)), k: Math.min(1, k / secs) }); return k >= secs; }, t); }
    finally { show(null); W.carF = carF0; W.standStill = still0 || false; }
  }
  S.favor = async (d, t) => {
    if (d.newsReplay) {
      const clips = (C().favors || []).filter((f) => !d.only || d.only.includes(f.id));
      if (d.extra) clips.push(...[].concat(d.extra));
      R.M()?.log.push(['news', clips.length]);
      W.cutscene = true; ui.cine?.(true);
      try { await R.phone?.news(clips, { title: d.title || 'BREAKING', line: d.line, secs: d.secs || 3.2 }); } finally { ui.cine?.(false); W.cutscene = false; }
      return;
    }
    if (d.objective) R.gps?.objective?.(R.parts(d.objective), null);
    // (s2q1, places: a favour that waits where the car pulled up (a hold, a stake-out's horn) starts on a clean street: the
    // tyre marks the car laid pulling in, curling arcs on the tarmac in the stake-out's view (06), are cleared)
    if (d.verb === 'hold' || d.verb === 'wait' || d.verb === 'honk') try { W.crash?.skids?.clear?.(); } catch {}
    if (d.verb === 'hold' || d.verb === 'wait') {
      // (s2 round 1, the critics' 05: "Hold the envelope" with empty hands in an A-pose. The thing held, in his right hand
      // for the whole favour (wardrobe.js heroCarry: the arm and the hand posed to it): d.carry, else the envelope when the
      // favour is the envelope)
      const held = d.verb === 'hold' ? d.carry || (/envelope/i.test(`${d.id} ${d.label || ''}`) ? 'envelope' : null) : null;
      if (held) W.wardrobe?.heroCarry(W, held);
      try { await hold(d, t, d.verb === 'hold' ? 'HOLD IT' : 'WAIT'); } finally { if (held) W.wardrobe?.heroCarry(W, null); }
    }
    else if (d.verb === 'honk') await honk(d, t);
    else if ((d.verb === 'carry' || d.verb === 'drive') && d.to) {
      // (carried out to the story's car parked for it (Mission 02: the recorder to Doug's car, a `car` step before it): to
      // its kerb side, where the car is; else to the place the favour names)
      const pc = d.verb === 'carry' && d.toCar !== false ? R.parked?.(d.car) : null;
      const to = pc ? { at: [pc.x - Math.cos(pc.h) * 1.6, pc.z + Math.sin(pc.h) * 1.6, 0], name: d.carName || 'the car' } : d.to;
      // (the thing carried, in his arms for the whole walk (Mission 02: the recorder under his arm, the footage that
      // frames him later): d.carry, else the recorder when the favour is the market's recorder)
      const carry = d.verb === 'carry' ? d.carry || (/recorder/i.test(`${d.id} ${d.label || ''}`) ? 'recorder' : null) : null;
      if (carry) W.wardrobe?.heroCarry(W, carry);
      // (round 2, the critics' 10: the favour that frames him later was shot from behind, the recorder a few pixels. As
      // the carry begins, a short insert: Jake from three-quarters front, a medium, the recorder under his arm read at a
      // phone's size; then the walk to the car is his again. d.insert: false leaves it out)
      if (carry && d.insert !== false) {
        // (round 3, 10: he had stood for it in Ellis's traffic lane, looking into the lens. On the market's sidewalk now,
        // turned down the street toward the car he is taking it to, his eyes past the lens)
        const me0 = R.me(), km = me0 && R.kerbMark?.(me0.x, me0.z);
        if (km && R.place) {
          let hd = km.along; if (pc && Math.cos(Math.atan2(pc.x - km.x, pc.z - km.z) - hd) < 0) hd += Math.PI;
          R.place(km.x, km.z, hd + 0.35 * Math.sign(Math.sin(km.out - hd) || 1));
        }
        if (R.shots) await R.shots([{ cam: { rel: 'player', right: -1.45, up: -0.2, fwd: 1.95 }, to: { rel: 'player', right: -1.3, up: -0.2, fwd: 1.75 }, look: { rel: 'player', right: 0.1, up: -0.32 }, fov: 40, dur: 2.4,
          port: { cam: { rel: 'player', right: -1.25, up: -0.25, fwd: 2.05 }, look: { rel: 'player', right: -0.12, up: -0.4 }, fov: 50, third: 0.1, open: 1 } }], t); // (round 3, 10 phone: the recorder under his arm had been cut by the left edge: turned onto that side and a little wider)
      }
      try { await R.run({ type: d.verb === 'drive' ? 'drive' : 'walk', to, objective: d.objective, radius: d.radius || (pc ? 2.2 : undefined), prop: d.prop }, t); }
      finally { if (carry) W.wardrobe?.heroCarry(W, null); }
    }
    const n = (C().favors || []).length, me = R.me();
    const rec = favorRecord(d, { where: d.where || R.streetAt?.(me.x, me.z) || '', T: R.clock?.T, mission: R.M()?.def?.id || null, n });
    C().favors = [...(C().favors || []).filter((f) => f.id !== rec.id), rec];
    R.M()?.log.push(['favor', rec.id, rec.verb, rec.where]);
    // (someone films it: the shutter, and the phone says so)
    W.sfx?.play?.('thunk', { gain: 0.12, f: 1500, ring: false });
    R.phone?.toast(`Filmed by ${rec.filmedBy}`, 2.6);
    R.persist?.();
  };
  // ---- the impairment
  const I = { level: 0, reduced: false, raf: 0, until: 0, fade: 3, from: 0 };
  W.hwImpair = I;
  let sub0 = null, keyHook = null, choiceObs = null, camWrap = null;
  function setLevel(k) {
    I.level = Math.max(0, Math.min(1, k)); I.reduced = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
    R.phone?.impair(I.level);
    const cv = W.app?.renderer?.domElement;
    if (cv) cv.style.filter = I.level ? (I.reduced ? `brightness(${1 - I.level * 0.18})` : `blur(${(I.level * 1.4).toFixed(2)}px) saturate(${1 + I.level * 0.5}) brightness(${1 - I.level * 0.1})`) : '';
    // (subtitles: late, and some words wrong)
    // (sr ui-driving-2, S4-U7: readable through the dose: the line at most 0.45 s late, and a misheard line put right
    // 0.55 s after it shows, so the right words are always on screen within 0.6 s of the wrong ones)
    if (I.level && !sub0) { const s0 = sub0 = ui.sub; let seed = 7; ui.sub = function (speaker, text, ...rest) { const k = I.level, tx = typeof text === 'string' ? mishear(text, k, seed++) : text; const lag = Math.min(450, k * 600);
      setTimeout(() => { s0.call(ui, speaker, tx, ...rest); if (tx !== text) setTimeout(() => { try { const el = document.querySelector('#wg .wg-sub:not(.hide)'); if (el && el.textContent.includes(String(tx).slice(0, 12))) s0.call(ui, speaker, text, ...rest); } catch {} }, 550); }, lag); }; } // (s0: a late line still lands after the impairment wears off; Night Four threw on sub0 gone)
    if (!I.level && sub0) { ui.sub = sub0; sub0 = null; }
    // (the keys late: every key the game hears arrives level x 350 ms after it is pressed)
    if (I.level && !keyHook) {
      keyHook = (e) => { if (e.__hwLate || !I.level || e.repeat) return; if (/^(Escape|Space|Enter)$/.test(e.code) && W.cutscene) return; e.stopImmediatePropagation(); e.preventDefault();
        const o = { key: e.key, code: e.code, shiftKey: e.shiftKey, bubbles: true, cancelable: true }; setTimeout(() => { const x = new KeyboardEvent(e.type, o); x.__hwLate = true; (e.target || window).dispatchEvent(x); }, W.hwDrive?.state === 'driving' ? Math.min(80, I.level * 350) : I.level * 350); }; // (sr ui-driving-2: at the wheel (the chase) 80 ms at most: the smear is the visual, the car stays drivable)
      for (const ty of ['keydown', 'keyup']) addEventListener(ty, keyHook, true);
    }
    if (!I.level && keyHook) { for (const ty of ['keydown', 'keyup']) removeEventListener(ty, keyHook, true); keyHook = null; }
    // (the choices: they change places under the thumb, never with reduced motion)
    if (I.level && !choiceObs && !I.reduced) {
      choiceObs = setInterval(() => { const box = document.querySelector('#wg .sr-choice.on'); if (!box || I.level < 0.25) return; const b = [...box.querySelectorAll('button')]; if (b.length > 1) b[0].parentNode.insertBefore(b[b.length - 1], b[0]); }, 1600 - I.level * 600);
    }
    if ((!I.level || I.reduced) && choiceObs) { clearInterval(choiceObs); choiceObs = null; }
    // (the floor tilts toward the windows: a slow roll on the city's camera)
    const cs = W.app?.cameraSystem;
    if (I.level && !I.reduced && !camWrap && cs) {
      const prev = cs.update; camWrap = prev;
      cs.update = function (dt, el) { prev.call(cs, dt, el); if (!I.level || W.storyrun?.director?.active) return; const c = cs.camera, tt = performance.now() / 1000; c.rotateZ(Math.sin(tt * 0.45) * 0.07 * I.level); c.rotateX(Math.sin(tt * 0.31) * 0.02 * I.level); };
    }
    if ((!I.level || I.reduced) && camWrap && cs) { cs.update = camWrap; camWrap = null; }
  }
  S.impair = async (d) => {
    cancelAnimationFrame(I.raf);
    setLevel(d.level);
    R.M()?.log.push(['impair', d.level]);
    if (d.secs) {
      const t0 = performance.now(), hold0 = d.secs * 1000, fade = (d.fade ?? 3) * 1000, from = d.level;
      const f = () => { const e = performance.now() - t0; if (e < hold0) { I.raf = requestAnimationFrame(f); return; } const k = Math.min(1, (e - hold0) / fade); setLevel(from * (1 - k)); if (k < 1) I.raf = requestAnimationFrame(f); };
      I.raf = requestAnimationFrame(f);
    }
  };
  // ---- the ritual
  S.ritual = async (d, t) => {
    const night = d.night, br = d.breaks || null, beats = d.beats || {};
    C().night = night; C().nights = { ...(C().nights || {}), [night]: br || 'whole' };
    R.M()?.log.push(['ritual', night, br]);
    if (br === 'all') { R.persist?.(); return; }
    // (the room, the countdown and the window in Room 1412 itself when the story gives those beats no room of their own:
    // the window beat played at the window, its night sky running, not on the street outside the hotel)
    // (hws2q1 cinema: a beat with a room of its own (Night Two's news on the television, a set cutscene in Room 1412) is
    // played in it first, and the beats after it (the countdown, Dana's call, the window) in the room as well, at the
    // window: they had played on Geary outside the Clift, the call and the 23:30 window with 'F · Get in' over them, and
    // MISSION PASSED over the street (s2r0-slice-29/30). Each set is held on its last frame into the next beat (the lobby
    // through the key card, the news into the room), never the street between)
    const inRoomBeats = ['room', 'countdown', 'call', 'window'];
    const hasSet = (l) => (l || []).some((s) => s && s.type === 'cutscene' && s.set && typeof s.set === 'object');
    let roomDone = null;
    R.holdSet?.(true);
    try {
      for (const b of BEATS) {
        if (inRoomBeats.includes(b) && R.inRoom) {
          if (roomDone) continue;
          const own = inRoomBeats.filter((k) => hasSet(beats[k]));
          for (const k of own) { const r = await beat(k); if (r) return r; }
          const rest = inRoomBeats.filter((k) => !own.includes(k));
          roomDone = true;
          if (rest.length) {
            const r = await R.inRoom(d.room || 'room-1412', { night, ...(d.roomSet || {}) }, 'window', async () => {
              for (const k of rest) { const r1 = await beat(k); if (r1) return r1; }
              return null;
            }, t, { keep: true });
            if (r) return r;
          }
          continue;
        }
        const r = await beat(b); if (r) return r;
      }
    } finally { R.holdSet?.(false); }
    R.persist?.();
    return undefined;
    async function beat(b) {
      const own = beats[b];
      if (own && own.length) { for (const s of own) { const r = await R.run(s, t); if (r && (r.goto || r.end)) return r; } return null; }
      if (br === b) return null; // (tonight this beat breaks, and nothing stands in for it)
      if (b === 'keycard') { W.sfx?.play?.('ding', { gain: 0.18 }); R.phone?.toast('Room 1412', 2); await R.delay(0.8, t); }
      else if (b === 'countdown') { R.phone?.chip(true); R.phone?.glance(4); await R.delay(d.countdownSecs || 3.5, t); R.phone?.chip(false); }
      else if (b === 'window' && d.windowTo) { const c = parseClock(d.windowTo); if (c) { R.clock.setHour(c.hour, { day: c.day, blend: d.windowBlend || 8 }); R.pinClock(); await R.delay(d.windowBlend || 8, t); } }
      return null;
    }
  };
  return { steps: S, setLevel, campaign: () => campaignOf(save, R.clock, { mission: R.M()?.def?.id }) };
}
export { bandOf };
