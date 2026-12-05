#!/usr/bin/env node
// Hotel Week: the vertical slice played through in headless Chrome as a player plays it (the integrator's playtest):
// the calls answered with their button (E on a keyboard), the choices tapped, Room 1412's things tapped one by one, the
// robotaxi app's view button tapped through its views, the search and the favours held with the action button (F),
// walking with the stick (the touch input the on-screen stick sends, camera-relative), and a screenshot at each story
// beat. On --phone: 393x852, touch, the phone's user agent; every tap is a touch.
//   node tools/storyrun/hw-slice.mjs --base http://127.0.0.1:6420 [--phone] [--from M01] [--to N1] [--out <dir>]
//        [--prefix slice] [--port 9471] [--secs 2400] [--opening] [--missions M01,M02,N1] [--step <step id>] [--assist <s>]
//        [--fold [--throttle 4]] [--every 30] [--extra '&portaim=0']   (round 3: the Fold emulated 597x718 dpr 3, CPU /4;
//        the stats' interval; url params on every page. The stats carry every frame since the last sample: fps, p95, freezes)
// Prints JSON lines (beats, steps, errors, stats every 30 s: heap after a forced GC, frame times, draws) and a summary.
// The campaign's later slices (hw-sets.mjs): --set <tag> plays that slice's units (s2: M03,M04,N2 ... s6: M13,M14,N7),
// prefix <tag>r0-slice unless given; --missions <list> plays exactly those units. Every drive (the Waymo, Det. Doug's
// cars, the tail, the chases, a favour's drive) is driven by the test assist at the wheel (&driveassist); the rest as a
// player plays it: calls answered, the horn on its cue (H, or the HONK button), fights fought with the stick and strike
// (J / the strike button, Q counter when a blow is coming), the room's things tapped, a failed mission retried (twice).
// A shot at each unit's scenes as they begin (<unit>-<scene>), its drives and fights. --both plays the desktop run, then
// the phone run (393x852, touch, the phone's user agent), one Chrome at a time, their logs to <out>/<prefix>-desktop.jsonl
// and -phone.jsonl.
//   node tools/storyrun/hw-slice.mjs --set s2 --both --out ../HotelWeek/shots --base http://127.0.0.1:6432
import { launch } from './hw-probe.mjs';
import { CHECK, FRAME } from './hw-check.mjs';
import { setOf } from './hw-sets.mjs';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const SET = opt('set', null);
const BASE = opt('base', 'http://127.0.0.1:6420'), phone = flag('phone') || flag('fold'), OUT = path.resolve(opt('out', '.')), PREFIX = opt('prefix', SET ? `${SET}r0-slice` : 'slice');
const ORDER = opt('missions', SET ? setOf(SET).missions.join(',') : 'M01,M02,N1').split(',');
// (--both: this script again for the computer, then for the phone, one after the other (one Chrome at a time), each
// run's lines to its own log)
if (flag('both')) {
  mkdirSync(OUT, { recursive: true });
  const me = fileURLToPath(import.meta.url), rest = a.filter((x) => x !== '--both');
  let code = 0;
  for (const p of ['desktop', 'phone']) {
    const f = path.join(OUT, `${PREFIX}-${p}.jsonl`), fd = openSync(f, 'w');
    const r = spawnSync(process.execPath, [me, ...rest, ...(p === 'phone' ? ['--phone'] : [])], { stdio: ['ignore', fd, 'inherit'] });
    closeSync(fd); console.log(JSON.stringify({ run: p, log: f, exit: r.status }));
    code = code || r.status || 0;
  }
  process.exit(code);
}
const SECS = +opt('secs', 2400), WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (o) => console.log(JSON.stringify({ t: Math.round((Date.now() - T0) / 1000), ...o }));
const T0 = Date.now();

// (the world's own steps, for what a step asks of the player that the runner's look does not say: a favour's verb)
const DEFS = await (async () => { try { const w = await (await fetch(new URL(WORLD, BASE))).json(); return Object.fromEntries((w.missions || []).map((m) => [m.id, m.steps])); } catch { return {}; } })();
const page = await launch({ port: +opt('port', 9471) });
const errs = [], seenErr = new Map();
const noise = (s) => { const k = s.replace(/\d+/g, '#').slice(0, 120); const n = (seenErr.get(k) || 0) + 1; seenErr.set(k, n); return n > 2; };
page.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') errs.push('exception ' + String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('error ' + m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'warning') { const s = m.params.args.map((x) => x.value ?? x.description ?? '').join(' '); if (/storyrun|robotaxi|hotel|explore/.test(s)) errs.push('warn ' + s.slice(0, 300)); }
});
await page.phone(phone);
// (round 3, --fold: the Galaxy Z Fold's inner screen as the quality loop emulates it when the device is not to hand: 597x718
// at dpr 3, touch, the phone's user agent, the CPU throttled 4x (--throttle n); the sampler's frame log, below)
const FOLD = flag('fold');
if (FOLD) {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 597, height: 718, deviceScaleFactor: 3, mobile: true });
  await page.send('Emulation.setCPUThrottlingRate', { rate: +opt('throttle', 4) });
}
// (every frame's time in the page, from its first script: the stats' fps and p95 over the whole time since the last
// sample, not a 1.5 s window, every gap over 250 ms (a freeze) with its time, the draws' maximum)
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const F = window.__hwF = { t: [], freezes: [], drawsMax: 0, last: 0 }; let l = 0, n = 0;
  const f = (now) => { if (l && document.visibilityState === 'visible') { const d = now - l; F.t.push(d); if (d > 250) F.freezes.push([Math.round(now / 100) / 10, Math.round(d)]); }
    l = now; if (++n % 15 === 0) { try { const c = window.__NYC_APP?.debug?.stats?.()?.calls; if (c > F.drawsMax) F.drawsMax = c; } catch {} } requestAnimationFrame(f); };
  requestAnimationFrame(f);
  F.take = () => { const t = F.t.splice(0).sort((a, b) => a - b), fr = F.freezes.splice(0), dm = F.drawsMax; F.drawsMax = 0; const sum = t.reduce((a, b) => a + b, 0);
    return t.length ? { fps: +(t.length / (sum / 1000)).toFixed(1), p50Ms: +t[t.length >> 1].toFixed(1), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(1), maxMs: +t[t.length - 1].toFixed(1), freezes: fr, drawsMax: dm } : null; };
})()` });
await page.send('HeapProfiler.enable').catch(() => {});
// (the voices: every clip the page asks for (its address, its status), and each line put up: its clip by the runtime's
// clipBase name, its length, how long its subtitle stayed, the line before still sounding then, the call band on it)
const VREQ = new Map(), VFAIL = [], VLINES = [];
page.on((m) => {
  if (m.method === 'Network.requestWillBeSent' && /\/voice\/[^/?]+\.ogg/.test(m.params.request.url)) VREQ.set(m.params.requestId, { url: m.params.request.url.split('/').pop(), status: 0 });
  if (m.method === 'Network.responseReceived' && VREQ.has(m.params.requestId)) VREQ.get(m.params.requestId).status = m.params.response.status;
  if (m.method === 'Network.loadingFailed' && VREQ.has(m.params.requestId)) VFAIL.push(VREQ.get(m.params.requestId).url + ' ' + m.params.errorText);
});
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const H = window.__vlog = []; const T = setInterval(() => {
  const V = window.WAGMI && window.WAGMI.voice; if (!V || V.__hw) return; V.__hw = 1; const sub = V.sub.bind(V); let last = null;
  V.sub = (sp, text) => { const now = performance.now() / 1000;
    if (last && !last.held && (!text || last.full !== text || last.sp !== sp)) last.held = +(now - last.at).toFixed(2);
    if (text && (!last || last.full !== text || last.sp !== sp)) { const l = V.line(sp, text);
      last = { sp, full: text, text: String(text).slice(0, 48), at: now, id: l ? l.id : null, clip: l && l.pack ? String(l.file || '').split('/').pop() : null, dur: l ? +(l.dur || 0).toFixed(2) : 0, before: +V.left().toFixed(2),
        fx: l ? (V.fxOf(sp) !== undefined ? V.fxOf(sp) : l.fx || null) : null, cine: document.body.classList.contains('wg-cine'), riding: document.body.classList.contains('hw-riding'),
        mission: window.WAGMI.mission ? window.WAGMI.mission.id : 'OPEN' }; H.push(last); }
    return sub(sp, text); }; }, 150); })()` });
// (every look into the page given 10 s: a page that is navigating can leave an evaluation hanging)
const within = (p, ms, what) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout ' + what)), ms))]);
const ev = (js) => within(page.eval(js), 10000, 'eval').catch((e) => ({ err: String(e.message || e).slice(0, 200) }));
const KEYS = { KeyE: 'e', KeyF: 'f', KeyY: 'y', Space: ' ', KeyV: 'v', Enter: '\r', KeyH: 'h', KeyJ: 'j', KeyQ: 'q' };
async function key(code, ms = 60) {
  const base = { code, key: KEYS[code] || code, windowsVirtualKeyCode: code.startsWith('Key') ? code.charCodeAt(3) : code === 'Space' ? 32 : 13 };
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: KEYS[code]?.length === 1 ? KEYS[code] : undefined });
  await sleep(ms);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}
async function tap(x, y, ms = 50) {
  if (phone) { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(ms); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else { await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(ms); await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); }
}
// a control's middle, when it is on screen: [x, y] or null
const at = (sel) => ev(`(() => { for (const b of document.querySelectorAll(${JSON.stringify(sel)})) { const r = b.getBoundingClientRect(); let o = 1, e = b; while (e && e.nodeType === 1) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return null; o *= +cs.opacity; e = e.parentElement; } if (r.width > 4 && o > 0.3 && r.x + r.width > 0 && r.x < innerWidth) return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; } return null; })()`);
const shots = [], PROBLEMS = [];
// (the voice log's lines that are done (held known, or older than the next), each logged once)
async function harvest(all = false) {
  const got = await ev(`(() => { const H = window.__vlog || []; const n = H.length - ${all ? 0 : 1}; const out = n > 0 ? H.splice(0, n) : []; const P = window.WAGMI && window.WAGMI.voice ? window.WAGMI.voice.log.slice(-60) : []; return { out: out.map((x) => { const { full, ...k } = x; return k; }), played: P.map((p) => p.id), mem: window.WAGMI && window.WAGMI.voice && window.WAGMI.voice.mem ? window.WAGMI.voice.mem() : null }; })()`);
  if (!got || got.err) return;
  for (const l of got.out) { VLINES.push(l); log({ voice: l }); }
  if (got.mem) VMEM.push(got.mem);
  for (const id of got.played || []) PLAYED.add(id);
}
const VMEM = [], PLAYED = new Set(), CALLOVER = [], SETMISS = [], NECKOVER = [], LIPS = [], LIPMISS = [];
// (C3.3, the lead: M11 rain1's "He was supposed to come out in plastic." was Jay's line framed on Jake. The speaker check,
// game-wide: while a line is said in a cutscene by someone who is in the scene (a voice on a phone, a radio or a call is
// not), their head must be on the picture (runner.js W.hwFrame, the lens as drawn) and lit: sampled each pass of the loop
// (about 3 a second), and once a line, a moment into it, the picture's light about their head measured (the median
// luminance of a box about it, 0..255). A line seen on screen in under half its samples, or whose speaker's head reads
// darker than SPEAKER.lum, fails the play (exit 3), listed in the summary's speakerCheck)
const SPEAKER = { on: 0.5, lum: 15 }; // (lum: the face's key side (the box's upper quarter, 0..255); C3.4's plays measured lit faces 40-200)
const SPK = new Map();
let sharpLib = null; try { sharpLib = createRequire(path.join(path.resolve(opt('sharp', '../GameMog-c3/node_modules')), 'x.js'))('sharp'); } catch {}
async function speakerSample(mid) {
  const r = await ev(`(() => { const W = window.WAGMI; if (!W || !W.cutscene || !W.hwFrame || !W.shotNow || W.shotNow.pov) return null;
    const sb = document.querySelector('#wg .wg-sub'); if (!sb || sb.classList.contains('hide')) return null;
    const b = sb.querySelector('b'), lab = b ? b.textContent.trim() : '', who = W.shotNow.who; if (!who) return null;
    const text = sb.textContent.trim().slice(lab.length).trim().slice(0, 60); const L = W.voice && W.voice.left ? W.voice.left() : 0;
    const f = W.hwFrame(); const me = (f.people || []).find((q) => q.name === who);
    // (not in the scene: a voice on a phone, a radio, a TV or a car's speaker, or someone with no body, is not looked for; anyone
    // else missing from the scene is a line off the picture (M11 rain1: Jay's line with Jay not in the scene at all))
    if (!me) { const c = W.pack?.def?.cast?.[who], L2 = W.voice?.line?.(who, sb.textContent.trim().slice(lab.length).trim()), fx = (W.voice?.fxOf?.(who)) ?? (L2 && L2.fx) ?? null;
      // (a voice on a call reads as a body missing too (its band is placed live): only a speaker the shot itself names is looked for)
      const named = (W.shotNow.names || []).includes(who);
      return (!c || !(c.glb || c.model) || fx || !named) ? { who, text, away: true } : { who, text, on: false, missing: true, shot: W.shotNow.step + '#' + W.shotNow.si }; }
    const h = me.head, on = !!h && Number.isFinite(h[0]) && Number.isFinite(h[1]) && h[0] > 0.02 && h[0] < 0.98 && h[1] > 0.03 && h[1] < 0.97 && me.z > 0; // (framing.js: x, y in 0..1 of the picture, y down)
    return { who, text, on, head: h, toLens: me.toLens, left: +L.toFixed(2), shot: W.shotNow.step + '#' + W.shotNow.si }; })()`);
  if (!r || r.err || r.away) return;
  const k = `${r.who}|${r.text}`, e = SPK.get(k) || { mission: mid, who: r.who, text: r.text, n: 0, on: 0, shots: new Set() };
  e.n++; if (r.on) e.on++; if (r.missing) e.missing = (e.missing || 0) + 1; e.shots.add(r.shot); SPK.set(k, e);
  // (the light on the head, once a line, a moment in and while on the picture)
  if (r.on && (r.toLens == null || r.toLens > 0.25) && (e.lumN || 0) < 2 && e.n >= 2 && sharpLib) { /* (a face turned to the lens only: the back of a head is hair) */
    try { const sh = await within(page.send('Page.captureScreenshot', { format: 'png' }), 8000, 'spkshot'); const buf = Buffer.from(sh.data, 'base64');
      // (the same shot still on after the picture was taken, else the head's place is another shot's)
      const still = await ev(`(() => { const S = WAGMI.shotNow; return S ? S.step + '#' + S.si : ''; })()`); if (still !== r.shot) throw new Error('shot moved');
      const md = await sharpLib(buf).metadata(), W2 = md.width, H2 = md.height, cx = Math.round(r.head[0] * W2), cy = Math.round(r.head[1] * H2 + H2 * 0.035); /* (C3.4: the head's point is the crown's (framing.js, 8 cm over the bone): the box taken down onto the face, not the hair) */
      const bw = Math.max(8, Math.round(W2 * 0.035)), bh = Math.max(8, Math.round(H2 * 0.05)), left = Math.max(0, Math.min(W2 - bw * 2, cx - bw)), top = Math.max(0, Math.min(H2 - bh * 2, cy - bh));
      const px = await sharpLib(buf).extract({ left, top, width: bw * 2, height: bh * 2 }).raw().toBuffer({ resolveWithObject: true }); const c = px.info.channels, Y = [];
      for (let i = 0; i < px.data.length; i += c) Y.push(0.2126 * px.data[i] + 0.7152 * px.data[i + 1] + 0.0722 * px.data[i + 2]);
      const all = await sharpLib(buf).resize(64).raw().toBuffer({ resolveWithObject: true }); let mean = 0; for (let i = 0; i < all.data.length; i += all.info.channels) mean += all.data[i + 1]; mean /= all.data.length / all.info.channels; if (mean < 4) throw new Error('dip'); /* (a dip to black between shots is not a dark face) */
      Y.sort((x, y) => x - y); const lm = +Y[Math.floor(Y.length * 0.75)].toFixed(1); /* (the upper quarter: the lit side of a face, its key; dark hair and a shadow side under it) */ e.lumN = (e.lumN || 0) + 1; if (e.lum == null || lm > e.lum) { e.lum = lm; e.litShot = r.shot; } } catch {}
  }
}
// (the clock the run has reached, 'D1 18:20': logged at every step's start and beat (hw-beats.mjs takes the step starts)
const CLOCK = `(() => { const C = window.WAGMI && WAGMI.hwClock; if (!C) return null; const { day, hour } = C.dayHour(); const h = Math.floor(hour), m = Math.floor((hour - h) * 60); return 'D' + day + ' ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); })()`;
async function shot(beat) {
  const f = path.join(OUT, `${PREFIX}-${String(shots.length + 1).padStart(2, '0')}-${beat}${phone ? '-phone' : ''}.png`);
  // (the clock the run had reached at the beat: the beat camera's ?clock= for each beat, hw-beats.mjs BEATS)
  let clock = null; try { clock = await within(page.eval(CLOCK), 3000, 'clock'); } catch {}
  // (the UI checks, hw-check.mjs: a call window over a later scene, 'Ockams', the pill out of view, a phone's key caps...)
  const problems = (await ev(CHECK)) || [];
  // (round 3: the framing assert, runner.js W.hwFrame: the speaker's head on the picture, no near shoulder over it)
  const fr = await ev(FRAME); if (Array.isArray(problems) && fr?.problems?.length) problems.push(...fr.problems);
  // (C2.2: a set scene on the screen must be drawn by the set's own pass: its frame count rising over half a second.
  // The M05 hearing room went out mid-scene for every player on a tier drop while the run's lines carried on and passed)
  // (C3.3, the m11-shop flag traced: since C3.2 the next scene's set is built and made active while the step before it
  // still runs on the street (runner.js set-ahead), so hwInSet() was true with no lens given to the set yet (sets.js
  // frameCam null): the street was rightly on the screen and the check read it as a set not drawn. A set counts as on
  // the screen only once it has a lens (or the call grid is up); the flag carries the set's debug for a trace)
  try { const d0 = await ev('WAGMI.hwInSet && WAGMI.hwInSet() && window.WAGMI.sets && (WAGMI.sets.debug.frameCam || WAGMI.sets.debug.grid) ? WAGMI.sets.drawn : null'); if (d0 != null) { await sleep(500); const d1 = await ev('window.WAGMI.sets ? WAGMI.sets.drawn : null'); if (d1 != null && d1 <= d0 && Array.isArray(problems)) { const dbg = await ev('JSON.stringify(WAGMI.sets.debug)'); problems.push(`set scene not drawn (the city through its lens) ${dbg}`); SETMISS.push(beat); } } } catch {}
  if (Array.isArray(problems) && problems.length) PROBLEMS.push({ beat, problems });
  try { await within(page.shot(f), 15000, 'shot'); shots.push(f); log({ shot: path.basename(f), beat, clock, problems, frame: fr && fr.speaker ? { speaker: fr.speaker, people: fr.people } : null }); } catch (e) { log({ shotErr: String(e) }); }
}
async function stats(tag) {
  try {
    await within(page.send('HeapProfiler.collectGarbage'), 15000, 'gc'); const h = await within(page.send('Runtime.getHeapUsage'), 5000, 'heap');
    const f = await ev(`new Promise((r) => { const t = []; let l = performance.now(); const s = l; const f = (n) => { t.push(n - l); l = n; if (n - s < 1500) requestAnimationFrame(f); else { t.sort((a, b) => a - b); let st = null; try { st = __NYC_APP.debug.stats(); } catch {} r({ frames: t.length, medianMs: +t[t.length >> 1].toFixed(1), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(1), maxMs: +t[t.length - 1].toFixed(1), draws: st && st.calls, tris: st && st.triangles, tier: window.NYC && NYC.quality && NYC.quality.tier, phone: document.documentElement.classList.contains('mc-phone') }); } }; requestAnimationFrame(f); })`);
    const all = await ev(`window.__hwF ? window.__hwF.take() : null`);
    const o = { stats: tag, heapAfterGcMB: +(h.usedSize / 1048576).toFixed(1), ...f, since: all && !all.err ? all : null, mode: FOLD ? 'fold-emulation' : phone ? 'phone-emulation' : 'desktop' }; log(o); STATS.push(o); return o;
  } catch (e) { log({ statsErr: String(e) }); return null; }
}
const STATS = [];
const STATE = `(() => { const W = window.WAGMI; if (!W || !W.ready) return { ready: false };
  const r = W.mission && W.mission.run ? W.mission.run() : null; const cam = __NYC_APP.cameraSystem.camera; const v = cam.getWorldDirection(new cam.position.constructor());
  const pass = document.querySelector('#wg .sr-pass.on, #wg .sr-card.on'); const fail = document.body.classList.contains('wg-failing') ? document.querySelector('.wg-big.on .why') || document.querySelector('.wg-big.on') : document.querySelector('#wg .sr-fail.on, .wg-fail.on');
  return { ready: true, mission: W.mission ? W.mission.id : null, phase: W.mission ? W.mission.phase : null, run: r, camDir: [v.x, v.z], ride: W.ride && W.ride.phase, riding: document.body.classList.contains('hw-riding'),
    pass: !!pass, passText: pass ? pass.textContent.slice(0, 80) : null, failText: fail ? fail.textContent.slice(0, 120) : null, cine: document.body.classList.contains('wg-cine') }; })()`;

// walking with the stick: the way to (x, z) as the stick the camera's way round
async function stick(to, me, camDir) {
  const dx = to[0] - me[0], dz = to[1] - me[1], L = Math.hypot(dx, dz) || 1, fx = camDir[0], fz = camDir[1], fl = Math.hypot(fx, fz) || 1;
  const f = (dx * fx + dz * fz) / L / fl, rgt = (dx * -fz + dz * fx) / L / fl; // (the camera's right in x-z: (-fz, fx))
  const k = L > 6 ? 1 : 0.6;
  await ev(`(() => { const c = __NYC_APP.controllerManager; c.setTouchInput('forward', ${Math.max(0, f) * k}); c.setTouchInput('backward', ${Math.max(0, -f) * k}); c.setTouchInput('right', ${Math.max(0, rgt) * k}); c.setTouchInput('left', ${Math.max(0, -rgt) * k}); })()`);
}
const still = () => ev(`(() => { const c = __NYC_APP.controllerManager; for (const k of ['forward', 'backward', 'left', 'right', 'boost']) c.setTouchInput(k, 0); })()`);

// (the drives steered by the engine's drive assist (autopilot.js drivesOnly), a long leg jumped after ASSIST s of real
// driving; --assist 0 leaves the drives to nobody)
const ASSIST = +opt('assist', 8);
const STEP = opt('step', '');
// (--extra '&portaim=0': url params for every page of the run, round 3)
// (C4.4: &lipcheck turns on face.js's mouth-cover rays, which the plays' mouth check reads; off in the game)
const url = (m, extra = '') => `${BASE}/?city=sf&pack=${WORLD}&nogate&lipcheck${m ? `&mission=${m}` : ''}${STEP && m ? `&step=${STEP}` : ''}${ASSIST ? `&driveassist=${ASSIST}` : ''}${extra}${opt('extra', '')}`;
const EXPLORE_ORDER = ['note', 'phone', 'chain', 'console', 'countdown'];
const seenBeats = new Set();
const beat = async (name) => { if (seenBeats.has(name)) return; seenBeats.add(name); await shot(name); };
// (a look round a room outside M01 (M09's note, Night Five's chain): every thing not looked at yet, needed ones first, then
// done; true while one is on)
const looked = new Map();
async function lookRound(name) {
  const rings = await ev(`(() => { const R = document.querySelector('.hw-explore'); if (!R) return null; if (R.dataset.busy === '1') return 'busy'; const all = [...R.querySelectorAll('.hw-ring')]; return all.filter((b) => b.dataset.mode !== 'hidden' || b.dataset.lead).map((b) => { const L = b.dataset.lead ? all.find((x) => x.dataset.id === b.dataset.lead) : null; const q = (L || b).getBoundingClientRect(); return [b.dataset.id, Math.round(q.x + q.width / 2), Math.round(q.y + q.height / 2), b.dataset.seen === '1']; }); })()`);
  if (!rings) return false;
  if (rings === 'busy') return true;
  if (!rings.length) return true;
  await beat(name);
  const want = rings.find((x) => !x[3] && (looked.get(name + x[0]) || 0) < 4);
  if (want) { looked.set(name + want[0], (looked.get(name + want[0]) || 0) + 1); await tap(want[1], want[2]); log({ act: 'look', at: want[0] }); await sleep(900); return true; }
  const d = await at('.hw-explore-done'); if (d) { await tap(...d); log({ act: 'done looking' }); }
  return true;
}
const steps = [];
let lastStats = 0, hbT = 0;

// the opening: a fresh save, the world without a mission (its opening plays on a new start)
await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(1500);
await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); })()`);
if (flag('opening')) {
  await page.send('Page.navigate', { url: url(null) });
  const t0 = Date.now(); let n = 0, rdy = 0;
  while (Date.now() - t0 < 150000) {
    await sleep(1500); await harvest();
    const s = await ev(`(() => ({ ready: !!(window.WAGMI && WAGMI.ready), m: window.WAGMI && WAGMI.mission && WAGMI.mission.id, cine: document.body.classList.contains('wg-cine'), title: !!document.querySelector('.sr-title.on, .wg-gtitle.on') }))()`);
    // (the opening's shots: the bridge out of the fog first, then the city, the coffee counter, the room)
    if (s.ready && !rdy) rdy = Date.now();
    if (rdy && n < 6 && Date.now() - rdy > [7000, 15000, 24000, 33000, 45000, 58000][n]) { n++; await shot(n === 1 ? 'aerial' : `opening-${n}`); }
    if (s.m) break;
  }
  log({ opening: 'done', secs: Math.round((Date.now() - t0) / 1000) });
}

for (const mid of ORDER) {
  log({ mission: mid, start: true });
  await harvest(true);
  await page.send('Page.navigate', { url: url(mid) });
  const t0 = Date.now(); let callT = 0, lastLogKey = '', vcallT = 0, lastKey = null, rideViewT = 0, rideShots = 0, skipped = false, explored = new Map(), done = false, lastStep = null, stuckT = Date.now(), lastMe = null, retries = 0, strikeT = 0;
  // (the opening's units keep their beat names; a later unit's shots are named by it: m03-noodle, m04-tail)
  const OPEN = ['M01', 'M02', 'N1'].includes(mid), lc = mid.toLowerCase(), nm = (k) => (OPEN ? k : `${lc}-${k}`);
  while (Date.now() - T0 < SECS * 1000) {
    await sleep(phone ? 450 : 350);
    while (errs.length) { const e = errs.shift(); if (!noise(e)) log({ err: e }); }
    await harvest();
    const s = await ev(STATE);
    if (Date.now() - hbT > 20000) { hbT = Date.now(); log({ hb: mid, err: s && s.err, ready: s && s.ready, phase: s && s.phase, i: s && s.run && s.run.i }); }
    if (!s || s.err || !s.ready) continue;
    if (Date.now() - lastStats > +opt('every', 30) * 1000) { lastStats = Date.now(); await stats(`${mid}:${s.phase}`); }
    const r = s.run;
    // (the call window never over a later scene: checked every pass while a cutscene plays, round 2)
    if (s.cine && r && r.type !== 'vcall') await speakerSample(s.mission || mid);
    if (s.cine && r && r.type !== 'vcall') { const w = await ev(`(() => { const v = (e) => { if (!e) return false; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } const q = e.getBoundingClientRect(); return q.width > 2 && q.height > 2; }; return [...document.querySelectorAll('#wg .wg-vc, #wg .wg-vfeed.on, #wg .wg-fold.on.scene')].filter(v).map((e) => e.className); })()`); if (Array.isArray(w) && w.length) { CALLOVER.push({ mission: s.mission, step: r.id, type: r.type, w }); log({ callOver: w, step: r.id }); } }
    if (s.mission !== mid) continue;
    const stepKey = r ? `${r.i}:${r.type}:${r.id}` : null;
    { const lk = r ? JSON.stringify((r.log || []).slice(-1)) + (r.log || []).length : ''; if (lk !== lastLogKey) { lastLogKey = lk; stuckT = Date.now(); } }
    if (stepKey && stepKey !== lastStep) { lastStep = stepKey; stuckT = Date.now(); steps.push({ mission: mid, step: stepKey, t: Math.round((Date.now() - t0) / 1000) }); log({ step: stepKey, clock: await ev(CLOCK), log: (r.log || []).slice(-1) }); }
    if (r && !r.ok) {
      // (the run is over: passed (the done list has it) or failed (the fail screen))
      const saved = await ev(`(() => { try { return JSON.parse(localStorage.getItem('mc.pack.hotel-week.v1') || '{}').done || []; } catch { return []; } })()`);
      if (Array.isArray(saved) && saved.includes(mid)) { await sleep(1500); await beat(`${mid.toLowerCase()}-passed`); log({ mission: mid, passed: true, secs: Math.round((Date.now() - t0) / 1000) }); done = true; break; }
      if (s.failText) { log({ mission: mid, failed: s.failText }); await shot(`${mid.toLowerCase()}-failed`); break; }
    }
    // (a mission failed: Retry, as a player would, twice; then the run moves on)
    if (s.failText) {
      if (retries < +opt('retries', 2)) {
        const rb = await at('.wg-big.on button[data-o="retry"]');
        if (rb) { retries++; await shot(`${lc}-failed-${retries}`); log({ mission: mid, failed: s.failText, retry: retries }); await sleep(800); await tap(...rb); stuckT = Date.now(); await sleep(2500); continue; }
      } else { log({ mission: mid, failed: s.failText, gaveUp: true }); await shot(`${lc}-failed`); break; }
    }
    if (Date.now() - stuckT > 240000) { log({ mission: mid, stuck: stepKey, run: r }); await shot(`${mid.toLowerCase()}-stuck`); break; }
    if (!r) continue;
    // ---- the phone's call: answered
    const yes = await at('.wg-fold.ring .btn.yes, .wg-caller.ring');
    if (yes) { await (phone ? tap(...yes) : key('KeyE')); log({ act: 'answer' }); await sleep(1200); continue; }
    // ---- a choice: the first one, tapped
    const ch = await at('#wg .sr-choice.on button');
    if (ch) { await sleep(1200); await tap(...ch); log({ act: 'choose' }); await sleep(800); continue; }
    // ---- the beats
    const id = r.id || '', type = r.type;
    if (mid === 'M01' && type === 'vcall') { if (!vcallT) vcallT = Date.now(); if (Date.now() - vcallT > 16000) await beat('video-call'); }
    // (M01's look round was cut, 1 Dec (owner): Room 1412 is pictured as Dana's call comes in there)
    if (mid === 'M01' && type === 'call' && !seenBeats.has('room-1412') && await ev('!!WAGMI.hwInSet?.()') === true) { await beat('room-1412'); continue; }
    if (OPEN && type === 'explore') {
      const rings = await ev(`(() => { const R = document.querySelector('.hw-explore'); if (!R || R.dataset.busy === '1') return 'busy'; const all = [...R.querySelectorAll('.hw-ring')]; return all.filter((b) => b.dataset.mode !== 'hidden' || b.dataset.lead).map((b) => { const L = b.dataset.lead ? all.find((x) => x.dataset.id === b.dataset.lead) : null; const q = (L || b).getBoundingClientRect(); return [b.dataset.id, Math.round(q.x + q.width / 2), Math.round(q.y + q.height / 2), b.dataset.seen === '1']; }); })()`);
      if (Array.isArray(rings) && rings.length) {
        await beat('room-1412');
        // (each thing not looked at yet, in the order a player's eye goes round the room; a tap that missed is tried again)
        // (a phone's arrow stands for the things off one edge: a tap on it looks at the first of them not seen yet)
        const want = EXPLORE_ORDER.find((k) => rings.some((x) => x[0] === k && !x[3]) && (explored.get(k) || 0) < 4);
        if (want) { const x = rings.find((q) => q[0] === want); const n = (explored.get?.(want) || 0) + 1; explored.set(want, n); await tap(x[1], x[2]); log({ act: 'look', at: want }); await sleep(900); if ((want === 'console' || want === 'window') && n === 1) { await sleep(1800); await shot(`room-1412-${want}`); } continue; }
        const d = await at('.hw-explore-done'); if (d) { await tap(...d); log({ act: 'done looking' }); }
      }
      continue;
    }
    if (mid === 'M01' && type === 'call' && !seenBeats.has('dana-call')) { if (!callT) callT = Date.now(); if (Date.now() - callT > 9000) await beat('dana-call'); }
    const def = (DEFS[mid] || [])[r.i] || {};
    // ---- a later unit's call, card, feed, voicemail: a picture of each as it plays
    if (!OPEN && ['call', 'voicemail', 'feed', 'transition', 'actEnd'].includes(type)) { const k = nm(`${type}-${r.i}`); if (!seenBeats.has(k)) { await sleep(type === 'call' ? 6000 : 2500); await beat(k); } continue; }
    // ---- a later unit's room look round (M09's note): each thing not looked at yet tapped, then done
    if (!OPEN && type === 'explore') { await lookRound(nm('explore')); continue; }
    // ---- the horn on its cue (M03 'horn'): H on a keyboard, the HONK button tapped on a phone
    if (type === 'favor' && def.verb === 'honk') {
      const hb = await at('.hw-honk');
      if (hb) { await beat(nm(`favor-${id}`)); await sleep(900); if (phone) await tap(...hb); else await key('KeyH'); log({ act: 'honk' }); await sleep(1500); }
      continue;
    }
    // ---- a favour held or waited out where he is, and a favour's drive (the assist drives it): hands off
    if (type === 'favor' && ['hold', 'wait', 'drive'].includes(def.verb)) { await still(); if (!seenBeats.has(nm(`favor-${id}`))) { await sleep(2500); await beat(nm(`favor-${id}`)); } continue; }
    // ---- a tail (M04's van), a drive (M14's hatch): the assist at the wheel; a picture a few seconds in
    if (type === 'tail' || type === 'drive' || type === 'pursuit') {
      if (r.inCar && !s.cine) { const k = `${type}-${mid}-${r.i}`; if (!seenBeats.has(k)) { seenBeats.add(k); rideViewT = Date.now(); rideShots = 0; } if (rideShots === 0 && Date.now() - rideViewT > 6000) { rideShots = 1; await shot(nm(type)); } }
      continue;
    }
    // ---- a fight: to the nearest man standing with the stick, strike (J, the strike button), a counter (Q) when a blow is
    // coming; Jake never kills (the fights are survive / knock down)
    if (type === 'fight' && !s.cine) {
      const f = await ev(`(() => { const C = WAGMI.combat, P = WAGMI.person; if (!C || !P) return null; const L = (C.enemies || []).filter((e) => e.alive && !e.out && e.state !== 'dying'); if (!L.length) return { none: true };
        let n = L[0], nd = 1e9; for (const e of L) { const d = Math.hypot(e.pos.x - P.position.x, e.pos.z - P.position.z); if (d < nd) { nd = d; n = e; } }
        return { to: [n.pos.x, n.pos.z], d: nd, blow: L.some((e) => e.state === 'attack' && Math.hypot(e.pos.x - P.position.x, e.pos.z - P.position.z) < 3.2), hp: C.player ? Math.round(C.player.hp) : null }; })()`);
      if (!f || f.err || f.none) { await still(); continue; }
      if (!seenBeats.has(nm(`fight-${r.i}`))) { seenBeats.add(nm(`fight-${r.i}`)); await sleep(1500); await shot(nm('fight')); }
      if (f.d > 2.2) await stick(f.to, r.me, s.camDir); else await still();
      // (a phone's fight buttons: strike, heavy, dodge, grab; the counter is the strike button while the cue shows)
      const btn = async (bs, k) => { if (phone) for (const b of bs) { const p = await at(`#wg-touch [data-b="${b}"]`); if (p) return tap(...p); } return key(k); };
      if (f.blow) { await btn(['counter', 'strike'], 'KeyQ'); log({ act: 'counter', hp: f.hp }); }
      else if (f.d < 3 && Date.now() - strikeT > 300) { strikeT = Date.now(); await btn(['strike'], 'KeyJ'); }
      continue;
    }
    // ---- a ride, DRIVEN (hw-drive.js): the player at the wheel in Mog City's car view, the route on the top-left map; the
    // drive assist (&driveassist) steers it along the GPS as a player would and jumps the long legs; a picture a few
    // seconds into the drive and one later on the way
    if (type === 'robotaxi' || (type === 'ridealong')) {
      const nm = type === 'robotaxi' ? 'waymo-drive' : 'doug-drive';
      const driving = await ev(`!!(window.WAGMI && WAGMI.hwDrive && WAGMI.hwDrive.state === 'driving')`);
      if (driving === true && r.inCar && !s.cine) {
        const k = `${nm}-${mid}-${r.i}`;
        if (!seenBeats.has(k)) { seenBeats.add(k); rideViewT = Date.now(); rideShots = 0; }
        if (rideShots === 0 && Date.now() - rideViewT > 4500) { rideShots = 1; await shot(nm); }
        else if (rideShots === 1 && Date.now() - rideViewT > 16000) { rideShots = 2; await shot(`${nm}-2`); }
      }
      continue;
    }
    if (type === 'cutscene' && id) { const k = OPEN ? { aisle: 'reyes-market', robbery: 'robbery', towel: 'victor', doug: 'doug-arrives', door: 'dana-door', statement: 'statement', dropoff: 'doug-dropoff', witness: 'witness' }[id] : nm(id); if (k && !seenBeats.has(k)) { await sleep(id === 'robbery' ? 6000 : 3500); await beat(k); } continue; }
    if (type === 'ritual') {
      const ph = s.phase || '';
      if (!seenBeats.has(nm('ritual-1'))) { await sleep(4000); await beat(nm('ritual-1')); }
      else if (Date.now() - t0 > 60000 && !seenBeats.has(nm('ritual-2'))) await beat(nm('ritual-2'));
      const last = (r.log || []).slice(-1)[0];
      if (last && last[0] === 'time' && !seenBeats.has(nm('night-window'))) { await sleep(6000); await beat(nm('night-window')); }
      // (a night's own room look round (Night Five: the chain), tapped as Room 1412's is)
      if (await lookRound(nm('room'))) continue;
      void ph; continue;
    }
    // ---- on foot: to the step's spot with the stick; a hold with the action button
    const target = r.hold || r.dest;
    // (out of the car for a step on foot: F, or the gold button's GET OUT)
    if (target && r.inCar && ['search', 'walk', 'favor'].includes(type) && !def.enterCar && !s.cine) { await still(); await key('KeyF'); log({ act: 'out of the car' }); await sleep(2500); continue; }
    // (r59: a search held over a set's frame (`stay`, M13's office search) is played though the set is on screen)
    if (target && !r.inCar && (!s.cine || (type === 'search' && r.hold))) {
      const dd = Math.hypot(target[0] - r.me[0], target[1] - r.me[1]);
      if (type === 'favor') await beat(OPEN ? 'recorder-favor' : nm(`favor-${id}`));
      const ringNear = r.hold ? await ev(`!!document.querySelector('#wg .wg-hold.on:not(.far)')`) : false;
      if (r.hold && (ringNear === true || dd < (r.hold[2] || 3) - 0.6)) {
        await still();
        if (type === 'search' && mid === 'M01') await beat('market-search');
        // (the action button held: F on a keyboard, the gold button touched and held)
        const gold = phone ? await at('#touch-controls button.wgt[data-b="act"], button[data-b="act"]') : null;
        if (gold) { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gold[0], y: gold[1] }] }); await sleep(7000); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); log({ act: 'hold (touch)' }); }
        else { await key('KeyF', 7000); log({ act: 'hold F' }); }
        continue;
      }
      await stick(target, r.me, s.camDir);
      // (a long way on foot (M13's run to the water's edge, against Doug's clock): sprinting)
      await ev(`__NYC_APP.controllerManager.setTouchInput('boost', ${dd > 14 ? 1 : 0})`);
      if (lastMe && Math.hypot(lastMe[0] - r.me[0], lastMe[1] - r.me[1]) < 0.05 && dd > 3) { /* (held up: a step aside) */ await ev(`__NYC_APP.controllerManager.setTouchInput('left', 1)`); await sleep(500); }
      lastMe = r.me;
      continue;
    } else await still();
  }
  await still();
  await stats(`${mid}:end`);
  // (C3.1.1, the owner's owl heads: a head seen past 50 degrees off its chest in this mission's scenes (face.js W.neckOver)
  // fails the play: listed here and in the summary, the exit code 3)
  try { const nv = await ev('JSON.stringify((window.WAGMI && WAGMI.neckOver) || [])'); const L = JSON.parse(nv || '[]'); if (L.length) { NECKOVER.push(...L.map((x) => ({ mission: mid, ...x }))); log({ mission: mid, neckOver: L.slice(0, 20) }); } await ev('window.WAGMI && (WAGMI.neckOver = [])'); } catch {}
  // (C3.1.1, the owner: "nobody speaking, lips weren't moving": each recorded line whose speaker is seen (face.js W.lipSeen)
  // must open their mouth (0.08 at least) somewhere in it; a line that never did fails the play)
  try { const lv = await ev('JSON.stringify(window.WAGMI && WAGMI.lipSeen ? [...WAGMI.lipSeen.values()] : [])'); const L = JSON.parse(lv || '[]'); const miss = L.filter((x) => x.n > 12 && x.max < 0.08); LIPS.push(...L.map((x) => ({ mission: mid, ...x }))); if (miss.length) { LIPMISS.push(...miss.map((x) => ({ mission: mid, ...x }))); log({ mission: mid, lipMiss: miss.slice(0, 20) }); } await ev('window.WAGMI && (WAGMI.lipSeen = new Map())'); } catch {}
  if (!done) log({ mission: mid, notDone: true, at: lastStep });
}
await harvest(true);
{ const uniq = new Map(); for (const l of VLINES) uniq.set(`${l.sp}|${l.text}`, l);
  const L = [...uniq.values()], voiced = L.filter((l) => l.clip), short = VLINES.filter((l) => l.clip && l.held && l.held + 0.05 < l.dur);
  const st = [...VREQ.values()], bad = st.filter((r) => r.status !== 200 && r.status !== 206 && r.status !== 304);
  log({ voiceSummary: true, phone, linesShown: L.length, withClip: voiced.length, noClip: L.filter((l) => !l.clip).map((l) => `${l.mission} ${l.sp}: ${l.text}`),
    setNotDrawn: SETMISS, clipsRequested: new Set(st.map((r) => r.url)).size, requests: st.length, notOk: bad.map((r) => `${r.url} ${r.status}`), failed: VFAIL,
    subShorterThanClip: short.map((l) => `${l.sp}: ${l.text} held ${l.held} < ${l.dur}`), phoneBand: L.filter((l) => l.fx).map((l) => `${l.sp} ${l.fx}`).length,
    ridingVoiced: L.filter((l) => l.riding && l.clip).length, ridingPlayed: L.filter((l) => l.riding && l.clip && PLAYED.has(l.id)).length, played: L.filter((l) => l.clip && PLAYED.has(l.id)).length, cutIntoPlaying: VLINES.filter((l) => l.before > 0.3).length, voiceMemMaxMB: VMEM.length ? +(Math.max(...VMEM.map((m) => m.bytes)) / 1048576).toFixed(1) : null, voiceBudgetMB: VMEM.length ? +(VMEM[0].budget / 1048576).toFixed(1) : null, voiceLinesHeldMax: VMEM.length ? Math.max(...VMEM.map((m) => m.lines)) : null });
}
const heaps = STATS.map((x) => x.heapAfterGcMB), draws = STATS.map((x) => x.draws || 0), p50 = STATS.map((x) => x.medianMs), p95 = STATS.map((x) => x.p95Ms);
log({ uiChecks: true, phone, callWindowOverLaterScene: CALLOVER.length, callOver: CALLOVER.slice(0, 5), beatsWithProblems: PROBLEMS.length, problems: PROBLEMS.slice(0, 20) });
{ const S2 = STATS.map((x) => x.since).filter(Boolean);
  log({ sampler: true, mode: FOLD ? 'fold-emulation 597x718 dpr3 cpu/' + opt('throttle', 4) : phone ? 'phone-emulation' : 'desktop', samples: S2.length, fpsMin: S2.length ? Math.min(...S2.map((x) => x.fps)) : null,
    p95MaxMs: S2.length ? Math.max(...S2.map((x) => x.p95Ms)) : null, freezes: S2.flatMap((x) => x.freezes), drawsMax: S2.length ? Math.max(...S2.map((x) => x.drawsMax || 0)) : null }); }
log({ summary: true, phone, errorKinds: [...seenErr].map(([k, n]) => [k, n]).slice(0, 30), shots: shots.map((f) => path.basename(f)), steps: steps.length, heapAfterGcMaxMB: Math.max(...heaps), heapAfterGcMinMB: Math.min(...heaps), drawsMax: Math.max(...draws), frameMedianMs: p50, frameP95Ms: p95 });
log({ neckCheck: true, phone, over50: NECKOVER.length, worst: NECKOVER.sort((x, y) => y.deg - x.deg).slice(0, 10) });
// (C3.2, the owner's rule "the coat never covers Mandi's face": each voiced line's mouth, seen from the lens (face.js
// mouthSeen): a line whose mouth a garment covered in more than half of its samples fails)
const MOUTH = LIPS.filter((x) => (x.samples || 0) >= 2), MOUTHMISS = MOUTH.filter((x) => (x.cov || 0) / x.samples > 0.5);
log({ mouthCheck: true, phone, linesSampled: MOUTH.length, covered: MOUTHMISS.length, coveredLines: MOUTHMISS.slice(0, 30).map((x) => ({ mission: x.mission, who: x.who, text: x.text, cov: x.cov, of: x.samples, by: x.by })) });
// (C3.4, the owner: the face never obstructed: the eyes' and the nose's lines as the mouth's (face.js mouthSeen faceCov))
const FACEMISS = MOUTH.filter((x) => (x.faceCov || 0) / x.samples > 0.5);
log({ faceCheck: true, phone, linesSampled: MOUTH.length, covered: FACEMISS.length, coveredLines: FACEMISS.slice(0, 30).map((x) => ({ mission: x.mission, who: x.who, text: x.text, cov: x.faceCov, of: x.samples, by: x.faceBy })) });
const SPKL = [...SPK.values()].filter((x) => x.n >= 3), SPKOFF = SPKL.filter((x) => x.on / x.n < SPEAKER.on), SPKDARK = SPKL.filter((x) => x.lum != null && x.lum < SPEAKER.lum);
log({ speakerCheck: true, phone, linesSampled: SPKL.length, offFrame: SPKOFF.length, dark: SPKDARK.length, offLines: SPKOFF.slice(0, 30).map((x) => ({ mission: x.mission, who: x.who, text: x.text, on: x.on, of: x.n, notInScene: x.missing || 0, shots: [...x.shots] })),
  darkLines: SPKDARK.slice(0, 30).map((x) => ({ mission: x.mission, who: x.who, text: x.text, lum: x.lum, shot: x.litShot })), lumMin: SPKL.filter((x) => x.lum != null).map((x) => x.lum).sort((a, b) => a - b).slice(0, 5) });
log({ lipCheck: true, phone, linesSeen: LIPS.length, moved: LIPS.filter((x) => x.max >= 0.08).length, still: LIPMISS.length, stillLines: LIPMISS.slice(0, 20), strip: LIPS.slice(0, 12).map((x) => `${x.who}: max ${x.max.toFixed(2)} raw ${x.raw.toFixed(2)} n ${x.n}`) });
page.close();
// (C3.4: the light gated too: the box now on the face (it had sat on the crown's hair) and its key side read, only while the same
// shot is still up)
process.exit(NECKOVER.length || LIPMISS.length || MOUTHMISS.length || SPKOFF.length || SPKDARK.length ? 3 : 0);
