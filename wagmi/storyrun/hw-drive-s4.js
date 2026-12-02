// Hotel Week, Act II drives (speed run, ui-driving-2, 1 Dec): the helpers hw-drive.js uses for Act II's played drives.
//   - markOf(R, key, name): a staged lot's named mark in the world ([x, y, z] and its yaw when given), read from the
//     mission's lot (runner.js M.lot { key, F, B }, lots-hw.js marks in the lot's frame), a lot list M.lots[key], or a
//     place crew's W.hwMarks[key][name]; null when that lot is not built (the drive falls back to the place)
//   - nearestRoad(app, p): the nearest point on the traffic network's edges (the bridge lot at Fort Point stands 3.8 km
//     past the last road node: the drive goes to the road's end nearest it, the time cut carries him into the lot)
//   - safety(R, car, audio): the Waymo's safety system at the wheel (STATUS-driving option b): each of its lines is made
//     true as it is said (held at the red, speed capped while the chaser is close, nudged to the kerb, the locks).
//     ?waymosafety=0 (or W.hwWaymoSafety = false) turns it off, the lines still said (owner veto, one flag)
//   - proximity(W, name): the chase's HUD for a single named chaser: a 'MERCER' closeness bar in place of the pursuit's
//     HEAT skulls, SEEN line and the car's damage card (body.hw-prox hides those)
//   - foghorn(W, at): a distant foghorn from the water every 20 s while the mission stands in the lot
//   - noBoard(R): Act I lesson 7, valid actions only: no 'F · Get in' while a fight, walk, hold, scene or call step runs

export function markOf(R, key, name) {
  const M = R.M?.(); if (!M) return null;
  const ofArr = (v) => (Array.isArray(v) ? { x: v[0], y: v[1], z: v[2], yaw: v[3] } : v && typeof v === 'object' && Number.isFinite(v.x) ? v : null);
  try { const w = R.W?.hwMarks?.[key]?.[name]; if (w) return ofArr(w); } catch {}
  try { const L = M.lots?.[key]; if (L?.marks?.[name]) return ofArr(L.marks[name]); } catch {}
  // (hwfix3: Act II's lots (runner.js stageActIILot) keep their marks flat on W.hwLots[key]: the bridge lot's 'waymo' had
  // been missed, the Waymo left 14 m off the place instead of on its bay)
  try { const L = R.W?.hwLots?.[key]; if (L && Array.isArray(L[name])) return ofArr(L[name]); } catch {}
  const lot = M.lot;
  if (lot && lot.key === key && lot.B?.marks?.[name] && lot.F) {
    const v = lot.B.marks[name], F = lot.F;
    const x = F.O.x + F.xdir.x * v[0] + F.n.x * v[2], z = F.O.z + F.xdir.z * v[0] + F.n.z * v[2];
    // (a mark's 4th number, when the place crew gives one, is its yaw in degrees in the lot's frame)
    const yaw = Number.isFinite(v[3]) ? F.h + (v[3] * Math.PI) / 180 : null;
    return { x, y: (lot.gy || 0) + (v[1] || 0), z, yaw };
  }
  return null;
}

export function nearestRoad(app, p) {
  const net = app.trafficSystem?.network; let best = null;
  for (const ed of net?.edges || []) {
    if (!ed.len) continue;
    const qx = p.x - ed.sx, qz = p.z - ed.sz, al = Math.max(0, Math.min(ed.len, qx * ed.dx + qz * ed.dz));
    const x = ed.sx + ed.dx * al, z = ed.sz + ed.dz * al, d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { x, z, d, heading: Math.atan2(ed.dx, ed.dz), name: ed.name || '' };
  }
  return best;
}

// ---- the Waymo's safety system, at the wheel. Its lines are the story's, word for word; here they come true.
export function safetyOn(W) {
  if (W.hwWaymoSafety === false) return false;
  try { if (new URLSearchParams(location.search).get('waymosafety') === '0') return false; } catch {}
  return true;
}
export function createSafety(R, car, audio, { chaserDist = () => Infinity } = {}) {
  const W = R.W; let hold = 0, cap = 0, capUntil = 0, nudge = 0, raf = 0, last = R.now(), boostSeen = false, off = false;
  const keys = (e) => { if (/Shift|Space|KeyB/.test(e.code)) boostSeen = true; };
  addEventListener('keydown', keys, true);
  const frame = () => {
    if (off) return;
    const t = R.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
    // (held at the red: the brake on for its 1.5 s, whatever the pedal says)
    if (hold > 0) { hold -= dt; car.speed *= Math.pow(0.04, dt); }
    // (driving cautiously: 11 m/s at most while the chaser is within 15 m, until he boosts (or 6 s))
    if (cap > 0) { if (boostSeen || car.boosting || t > capUntil || chaserDist() > 15) cap = 0; else if (car.speed > cap) car.speed = cap + (car.speed - cap) * Math.pow(0.1, dt); }
    // (pulling over: toward the kerb on the right for 0.9 s, slowing)
    if (nudge > 0) { nudge -= dt; car.heading -= 0.32 * dt * Math.sign(car.speed || 1); car.speed *= Math.pow(0.45, dt); }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    // (called as the line is said: the system acts on its own words)
    line(text) {
      const s = String(text || '');
      if (/stopping for a red light/i.test(s)) { hold = 1.5; audio?.cue?.('chime'); R.M()?.log.push(['hw-safety', 'red']); }
      else if (/driving cautiously/i.test(s)) { cap = 11; boostSeen = false; capUntil = R.now() + 6000; R.M()?.log.push(['hw-safety', 'cautious']); }
      else if (/pulling over/i.test(s)) { nudge = 0.9; R.M()?.log.push(['hw-safety', 'pull-over']); }
      else if (/doors are locked/i.test(s)) { try { W.sfx?.play?.('beep', { gain: 0.18 }); setTimeout(() => W.sfx?.play?.('beep', { gain: 0.18 }), 160); } catch {} audio?.cue?.('chime'); R.M()?.log.push(['hw-safety', 'locks']); }
    },
    stop() { off = true; cancelAnimationFrame(raf); removeEventListener('keydown', keys, true); },
  };
}

// ---- the chase's HUD for one named chaser: closeness only
const PROX_CSS = `
body.hw-prox #wg-heat, body.hw-prox .wg-dmg { display: none !important; }
#hw-prox { position: fixed; top: 128px; right: 26px; z-index: 30; display: none; align-items: center; gap: 8px; pointer-events: none;
  font: 700 15px/1 'Barlow Condensed', system-ui, sans-serif; letter-spacing: 1.2px; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.9); }
body.hw-prox #hw-prox { display: flex; }
#hw-prox .bar { position: relative; width: 120px; height: 8px; border-radius: 4px; background: rgba(0,0,0,.55); box-shadow: 0 0 0 1px rgba(255,255,255,.35); overflow: hidden; }
#hw-prox .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: 0 50%; transform: scaleX(0); background: linear-gradient(90deg, #F59E0B, #EF4444); transition: transform .2s linear; }
#hw-prox .m { min-width: 44px; text-align: right; opacity: .85; font-size: 13px; }
#hw-prox.close .bar i { animation: hwProxBlink .5s steps(2) infinite; }
@keyframes hwProxBlink { 50% { opacity: .35; } }
body.wg-cine #hw-prox { display: none !important; }
/* (a call's card at the wheel on a computer: under the LAUNCH IN pill, its caller's name not covered; M06 Dana, beat 09) */
html:not(.mc-phone) body.hw-driving #wg .wg-fold:not(.scene) { top: 104px; }
html.mc-phone #hw-prox { top: calc(env(safe-area-inset-top) + 120px); right: 14px; font-size: 13px; } html.mc-phone #hw-prox .bar { width: 84px; }`;
export function installCss() { if (!document.getElementById('hw-prox-css')) { const st = document.createElement('style'); st.id = 'hw-prox-css'; st.textContent = PROX_CSS; document.head.appendChild(st); } }
export function createProximity(W, name, distOf) {
  installCss();
  let el = document.getElementById('hw-prox');
  if (!el) { el = document.createElement('div'); el.id = 'hw-prox'; el.innerHTML = '<span class="n"></span><span class="bar"><i></i></span><span class="m"></span>'; document.body.appendChild(el); }
  el.querySelector('.n').textContent = String(name || '').toUpperCase();
  const bar = el.querySelector('.bar i'), m = el.querySelector('.m');
  document.body.classList.add('hw-prox');
  let off = false, last = -1;
  const tick = () => {
    if (off) return;
    const d = distOf();
    const k = Number.isFinite(d) ? Math.round(d) : -1;
    if (k !== last) {
      last = k;
      // (full at 5 m, empty from 120 m)
      const f = k < 0 ? 0 : Math.max(0, Math.min(1, (120 - d) / 115));
      bar.style.transform = `scaleX(${f.toFixed(3)})`; m.textContent = k < 0 ? '' : `${k} M`;
      el.classList.toggle('close', k >= 0 && d < 15);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return { stop() { off = true; document.body.classList.remove('hw-prox'); } };
}

// ---- a foghorn from the water: two low reed tones, distance-softened, every 20 s while `live()`
export function startFoghorn(W, live, { every = 20, first = 4, gain = 0.16 } = {}) {
  let timer = 0, off = false;
  const blow = () => {
    if (off || !live()) { off = true; return; }
    const A = W.audio, ctx = A?.ctx, out = A?.bus?.sfx || A?.bus?.master;
    if (ctx && out && ctx.state === 'running') {
      const t = ctx.currentTime + 0.05, dur = 2.6, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.35); g.gain.setValueAtTime(gain, t + dur - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      for (const [f, ty, k] of [[92, 'sawtooth', 0.55], [138, 'sawtooth', 0.3], [46, 'sine', 0.6]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.985, t + dur); og.gain.value = k; o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 0.05); }
      // (a far one: a little of it again off the water)
      const dl = ctx.createDelay(1.5), fb = ctx.createGain(); dl.delayTime.value = 0.9; fb.gain.value = 0.28;
      lp.connect(g); lp.connect(dl); dl.connect(fb).connect(g); g.connect(out);
      setTimeout(() => { try { g.disconnect(); } catch {} }, (dur + 3) * 1000);
    }
    timer = setTimeout(blow, every * 1000);
  };
  timer = setTimeout(blow, first * 1000);
  return { stop() { off = true; clearTimeout(timer); } };
}

// ---- valid actions only (lesson 7): no boarding while a step on foot that is not a drive runs
const NO_BOARD = new Set(['robotaxi', 'ridealong', 'fight', 'walk', 'search', 'explore', 'cutscene', 'say', 'call', 'voicemail', 'voicenote', 'npc', 'ritual', 'feed', 'favor', 'transition', 'countdown', 'impair', 'time', 'set']);
export function noBoard(R) {
  const M = R.M?.(); if (!M?.live || !M.def?.steps) return false;
  // (1 Dec, the owner's Act I play, 9.webp: "couldn't get in car". A mission that has ended keeps its M, live, its step
  // index on its last step (Mission 02's statement, a cutscene) until the next one starts, so free roam between missions
  // offered no door at all. Its steps say nothing once it is over)
  if (M.ending || M.tok?.dead) return false;
  const s = M.def.steps[M.i]; if (!s) return false;
  if (s.type === 'favor' && /drive|honk/.test(String(s.verb || ''))) return false;
  if (R.W?.combat?.fighting) return true;
  return NO_BOARD.has(s.type);
}

// ---- (S4-U11) the place label never under a caption: while they overlap the label steps aside (fades), every 150 ms
export function guardLabels() {
  if (window.__hwLabelGuard) return; window.__hwLabelGuard = true;
  const st = document.createElement('style'); st.textContent = '#sr-guide.hw-under { opacity: 0 !important; transition: opacity .2s; }'; document.head.appendChild(st);
  setInterval(() => {
    const g = document.getElementById('sr-guide'); if (!g) return;
    const s = document.querySelector('#wg .wg-sub:not(.hide)');
    let hit = false;
    if (s && s.textContent.trim()) { const a = g.getBoundingClientRect(), b = s.getBoundingClientRect(); hit = a.width > 0 && b.width > 0 && a.left < b.right + 16 && a.right > b.left - 16 && a.top < b.bottom + 16 && a.bottom > b.top - 16; }
    if (g.classList.contains('hw-under') !== hit) g.classList.toggle('hw-under', hit);
  }, 150);
}

// ---- (S4-U6) the news on Jake's phone while the anchor speaks (N5): OFFICER KILLED · PERSON OF INTEREST SOUGHT, his
// picture (his call tile) and, on a phone, the anchor's line on the card itself (no caption over the city)
const NEWS_CSS = `
#hw-n5news { position: fixed; right: 22px; top: 84px; width: 300px; z-index: 31; border-radius: 16px; overflow: hidden; background: rgba(13,15,20,.94);
  box-shadow: 0 14px 40px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08); color: #fff; font: 500 13px/1.35 system-ui, sans-serif; opacity: 0; transform: translateY(-8px); transition: opacity .35s, transform .35s; pointer-events: none; }
#hw-n5news.on { opacity: 1; transform: none; }
#hw-n5news .bar { background: #b3121b; padding: 6px 12px; font: 800 12px/1.2 system-ui; letter-spacing: 1.6px; }
#hw-n5news .row { display: flex; gap: 12px; padding: 12px; align-items: center; }
#hw-n5news .pic { flex: none; width: 64px; height: 76px; border-radius: 8px; background: linear-gradient(160deg, #6b7380, #2a2f38); display: grid; place-items: center; font: 800 30px/1 system-ui; color: rgba(255,255,255,.92); box-shadow: inset 0 0 0 1px rgba(255,255,255,.15); }
#hw-n5news .who { font-weight: 700; font-size: 14px; } #hw-n5news .src { opacity: .6; font-size: 11px; letter-spacing: .5px; margin-top: 2px; }
#hw-n5news .line { display: none; padding: 0 12px 12px; font-size: 14px; line-height: 1.4; }
html.mc-phone #hw-n5news { left: 12px; right: 12px; width: auto; top: auto; bottom: calc(150px + env(safe-area-inset-bottom)); }
html.mc-phone #hw-n5news .line { display: block; }
html.mc-phone body.hw-n5news #wg .wg-sub { visibility: hidden !important; }
body.wg-cine #hw-n5news { display: none; }`;
export function newsCard({ head = 'OFFICER KILLED · PERSON OF INTEREST SOUGHT', who = 'Jake', alias = 'Hotel Guy', line = '', secs = 9 } = {}) {
  if (!document.getElementById('hw-n5news-css')) { const st = document.createElement('style'); st.id = 'hw-n5news-css'; st.textContent = NEWS_CSS; document.head.appendChild(st); }
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const el = document.createElement('div'); el.id = 'hw-n5news'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="bar">${esc(head)}</div><div class="row"><div class="pic">${esc(String(who)[0] || '?')}</div><div><div class="who">${esc(who)}</div><div class="src">known online as “${esc(alias)}”</div><div class="src">LIVE · 2:00 AM</div></div></div><div class="line">${esc(line)}</div>`;
  document.getElementById('hw-n5news')?.remove();
  document.body.appendChild(el); document.body.classList.add('hw-n5news');
  requestAnimationFrame(() => el.classList.add('on'));
  const off = () => { el.classList.remove('on'); document.body.classList.remove('hw-n5news'); setTimeout(() => el.remove(), 400); };
  const tm = setTimeout(off, secs * 1000);
  return { close() { clearTimeout(tm); off(); } };
}
