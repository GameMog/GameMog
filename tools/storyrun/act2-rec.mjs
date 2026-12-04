#!/usr/bin/env node
// Goonstown Story V2.2: the ACT II demo (tools/storyrun/act2-demo.mjs's local world) recorded and checked in headless Chrome,
// one mission a run: the taunt call (A2T), the goose chase (A2G), the chime through the wall (A2W), the rampages R2-R5.
// Stills at each beat, short webp clips (a cut-in, the call, the wall beat), and the checks:
//   - no pedestrian contact: every crew car's (the street's movers') closest person to its body while it moves (> 0), and
//     the aggressor's own record; the crowd's keep-clear pushes counted
//   - no fire: nothing drawn named fire / flame / blaze / explosion, the crash director's none
//   - neck yaw <= 45 degrees on every cut-in character (rampage-rec.mjs's measure)
//   - no clock in a cut-in; no subtitle shown by default on a call; the call's name tag reads Dana; the timer HUD up
//   - the frame rate by phase, the JS heap after a forced GC, the page's errors
//   node tools/storyrun/act2-rec.mjs --mission A2T --out <dir> [--phone] [--base http://127.0.0.1:6461] [--port 9483] [--secs 240]
import { launch } from './hw-probe.mjs';
import { mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6461'), phone = flag('phone'), OUT = path.resolve(opt('out', '.')), SECS = +opt('secs', 240), MISSION = opt('mission', 'A2T');
const WORLD = opt('world', '/tools/storyrun/test-packs/goonstown-act2/world.json'), tag = `${MISSION.toLowerCase()}-${phone ? 'phone' : 'desktop'}`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(); const log = (o) => console.log(JSON.stringify({ t: Math.round((Date.now() - T0) / 1000), ...o }));
const page = await launch({ port: +opt('port', 9483) });
const errs = [];
page.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || (m.params.type === 'warning' && /rampage|aggressor|kastell|taunt|goose|card|wall/i.test(JSON.stringify(m.params.args))))) errs.push(m.params.type + ' ' + m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 300));
});
const ev = async (x) => { try { return await page.eval(x); } catch (e) { return { err: String(e.message || e).slice(0, 200) }; } };
if (phone) await page.phone(true); else await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const shots = [], seen = new Set();
const shot = async (name) => { if (seen.has(name)) return; seen.add(name); const f = path.join(OUT, `${tag}-${name}.png`); try { await page.shot(f); shots.push(path.basename(f)); log({ shot: path.basename(f) }); } catch (e) { log({ shotErr: name, e: String(e).slice(0, 120) }); } };
async function clip(name, secs, every = 110) {
  if (flag('noclip') || seen.has('clip-' + name)) return null; seen.add('clip-' + name);
  const dir = path.join(OUT, `.frames-${tag}-${name}`); mkdirSync(dir, { recursive: true });
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < secs * 1000) { const t1 = Date.now(); try { const r = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 76 }); writeFileSync(path.join(dir, `f${String(n++).padStart(4, '0')}.jpg`), Buffer.from(r.data, 'base64')); } catch {} const w = every - (Date.now() - t1); if (w > 0) await sleep(w); }
  const files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort().map((f) => path.join(dir, f));
  const outF = path.join(OUT, `${tag}-${name}.webp`), ms = Math.round((Date.now() - t0) / Math.max(1, files.length));
  const r = spawnSync('img2webp', ['-loop', '0', '-lossy', '-q', '60', '-d', String(ms), ...files, '-o', outF], { encoding: 'utf8' });
  rmSync(dir, { recursive: true, force: true });
  log({ clip: path.basename(outF), frames: files.length, ok: r.status === 0 });
  return path.basename(outF);
}

// in the page: frame times by phase, the crew-car pedestrian gaps every frame, the rampage chase assist
const INSTALL = `(() => {
  if (window.__a2) return true;
  const S = window.__a2 = { byPhase: {}, phase: 'load', last: performance.now(), assist: true, gap: null, gapAt: null, near: 0 };
  const W = window.WAGMI;
  const loop = (t) => { const dt = t - S.last; S.last = t; if (dt > 0 && dt < 1000) (S.byPhase[S.phase] ||= []).push(dt);
    // (the gap: each mover's body (no margin) to every person on foot, while it moves)
    try { const ms = W.street && W.street.movers || []; const C = W.street.crowd, TS = W.app.trafficSystem;
      for (const m of ms) { const c = m.cur; if (!c || Math.abs(c.speed) < 0.5) continue;
        const ppl = [...(C.around(c.x, c.z, 10, []) || []), ...((TS && TS.peds) || []).filter((p) => p && !p.away && Math.abs(p.x - c.x) < 10 && Math.abs(p.z - c.z) < 10)];
        const cs = Math.cos(c.h), sn = Math.sin(c.h);
        for (const o of ppl) { const dx = o.x - c.x, dz = o.z - c.z, lx = Math.abs(dx * cs - dz * sn) - c.hx, lz = (dx * sn + dz * cs); const lzz = lz > c.z1 ? lz - c.z1 : lz < c.z0 ? c.z0 - lz : -Math.min(lz - c.z0, c.z1 - lz);
          const g = Math.max(lx, lzz) < 0 ? Math.max(lx, lzz) : Math.hypot(Math.max(0, lx), Math.max(0, lzz)); if (g < 3) S.near++; if (S.gap == null || g < S.gap) { S.gap = +g.toFixed(3); S.gapAt = [Math.round(c.x), Math.round(c.z), o.state || 'city']; } } } } catch (e) {}
    requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const drive = () => {
    requestAnimationFrame(drive);
    const R = W.rampage, cm = W.app && W.app.controllerManager, car = W.car; if (!R || !cm || !car) return;
    const keys = ['forward', 'backward', 'left', 'right', 'boost'];
    if (!S.assist || R.state !== 'event' || W.cutscene || cm.activeMode !== 'car' || !R.route) { if (S.held) { for (const k of keys) cm.setTouchInput(k, 0); S.held = false; } return; }
    S.held = true;
    const rt = R.route, P = R.chase && R.chase.car && R.chase.car(0); if (!P) return;
    const s = rt.nearest(car.position.x, car.position.z, S.sMe == null ? null : S.sMe, 200); S.sMe = s;
    const look = Math.max(9, Math.min(22, (car.speed || 0) * 0.8 + 7)), p = rt.at(s + look);
    const want = Math.atan2(p.x - car.position.x, p.z - car.position.z), err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const st = Math.max(-1, Math.min(1, err * 2.2)); cm.setTouchInput('left', st > 0 ? st : 0); cm.setTouchInput('right', st < 0 ? -st : 0);
    const back = R.act === 'hijack' ? 45 : R.act === 'ram' ? 10 : 20;
    const gap = (P.s == null ? 0 : P.s) - s, v = car.speed || 0, vt = Math.max(5, Math.min(32, (P.speed || 0) + (gap - back) * 0.6)) * (Math.abs(err) > 0.6 ? 0.55 : 1);
    let ped = false; try { const fx = Math.sin(car.heading), fz = Math.cos(car.heading); for (const o of W.street.crowd.around(car.position.x, car.position.z, 22, [])) { const dx = o.x - car.position.x, dz = o.z - car.position.z, al = dx * fx + dz * fz, la = Math.abs(dx * fz - dz * fx); if (al > 0 && al < 6 + v * 0.9 && la < 2.2) ped = true; } } catch (e) {}
    if (ped) { cm.setTouchInput('forward', 0); cm.setTouchInput('backward', 1); return; }
    cm.setTouchInput('forward', v < vt ? 1 : 0); cm.setTouchInput('backward', v > vt + 3 ? 0.7 : 0); cm.setTouchInput('boost', 0);
  };
  requestAnimationFrame(drive);
  return true;
})()`;
const SAMPLE = `(() => {
  const W = window.WAGMI, S = window.__a2; if (!W || !S) return { ready: !!(W && W.ready) };
  const R = W.rampage, A = W.act2 || {};
  const vis = (e) => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } return true; };
  const neck = {};
  S.neckBase = S.neckBase || {};
  const figs = R && R.figs ? R.figs() : {};
  for (const [who, f] of Object.entries(figs)) {
    const B = f.bones || {}, hb = B.head, ch = B.spine05 || B.spine04 || B.spine03; if (!hb || !ch) continue;
    const T3 = window.NYC.THREE; f.root.updateMatrixWorld(true);
    const hq = hb.getWorldQuaternion(new T3.Quaternion()), cq = ch.getWorldQuaternion(new T3.Quaternion()), h = f.root.getWorldQuaternion(new T3.Quaternion()), bf = new T3.Vector3(0, 0, 1).applyQuaternion(h);
    let best = null, bd = -2; for (const a of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]]) { const v = new T3.Vector3(...a).applyQuaternion(cq); const d = (v.x * bf.x + v.z * bf.z) / (Math.hypot(v.x, v.z) || 1); if (d > bd) { bd = d; best = v; } }
    const hz = new T3.Vector3(0, 0, 1).applyQuaternion(hq); let d = (Math.atan2(hz.x, hz.z) - Math.atan2(best.x, best.z)) * 180 / Math.PI; d = ((d % 360) + 540) % 360 - 180;
    if (S.neckBase[who] == null && !W.cutscene) S.neckBase[who] = d;
    if (!W.cutscene || S.neckBase[who] == null) continue;
    let e = d - S.neckBase[who]; e = ((e % 360) + 540) % 360 - 180; neck[who] = Math.round(Math.abs(e));
  }
  let fire = 0; W.app.scene.traverse((o) => { if (o.visible && /fire|flame|blaze|explo/i.test(o.name || '')) fire++; });
  const Dr = W.crash && W.crash.director;
  const subs = [...document.querySelectorAll('#wg .wg-sub')].filter((e) => vis(e) && (e.textContent || '').trim()).length;
  const feed = [...document.querySelectorAll('.wg-vfeed.on, .wg-vfeed-fold')].map((e) => (e.querySelector('.nm span') || {}).textContent || '');
  const caller = (() => { const c = document.querySelector('#wg .wg-caller.on'); return c ? [(c.querySelector('.n') || {}).textContent, (c.querySelector('.s') || {}).textContent] : null; })();
  const hud = W.act2HudModel ? W.act2HudModel.items.map((x) => x.id + ':' + (x.value || x.pips || x.state || '')) : [];
  const hudEl = document.getElementById('a2-hud'); const hudShown = !!(hudEl && hudEl.children.length && vis(hudEl));
  const choice = !!document.querySelector('.wg-choice.on, #wg .wg-choice:not(.hide)');
  const cine = document.body.classList.contains('wg-cine');
  const clock = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /^\\s*\\d{1,3}:\\d{2}(:\\d{2})?\\s*$/.test(e.textContent || '') && !(e.closest && e.closest('#a2-hud')) && vis(e)).map((e) => (e.className || '') + '|' + ((e.parentElement && e.parentElement.className) || ''));
  const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
  S.phase = R && (R.state === 'cutin' || R.state === 'switch' || R.state === 'event') ? R.state : A.taunt && A.taunt.state === 'talk' ? 'call' : A.wall && A.wall.state !== 'done' ? 'wall' : A.goose && A.goose.state ? 'goose-' + A.goose.state : 'play';
  return { ready: true, m: W.mission && W.mission.id, cine, shotId: R && R.shotId, rstate: R && R.state, act: R && R.act, dist: R && R.dist, band: R && R.band, heat: R && R.heat,
    agg: R && R.aggressor ? R.aggressor.stats() : null, outcome: R && R.outcome ? R.outcome.key : null, rstats: R && R.stats ? { act2: R.stats.act2, movers: R.stats.movers, mandi: R.stats.mandi, gunner: R.stats.gunner, cutin: R.stats.cutin } : null,
    taunt: A.taunt ? { state: A.taunt.state, face: A.taunt.face, lines: A.taunt.lines, clues: A.taunt.clues, dana: A.taunt.dana, danaAt: A.taunt.danaAt, danaEnd: A.taunt.danaEnd, wall: A.taunt.wall } : null,
    goose: A.goose ? { i: A.goose.i, stop: A.goose.stop, state: A.goose.state, puzzle: A.goose.puzzle, news: A.goose.news, flags: A.goose.flags.slice(-8), result: A.goose.result || null } : null,
    wall: A.wall || null, cards: (A.cards || []).length, cardBeat: A.cardBeat || null, timer: A.timer ? { secs: A.timer.secs, out: !!A.timer.out } : null,
    feed, caller, subs, hud, hudShown, choice, neck, fire, drFire: Dr ? Dr.stats().fire : 'none', hits: W.street ? W.street.hits : null, heap: mem, gap: S.gap, gapAt: S.gapAt, near: S.near,
    pushes: (W.street && W.street.movers || []).reduce((n, m) => n + (m.pushes || 0), 0), clock: cine ? clock : [], done: !!(document.querySelector('.wg-passed.on, #wg .wg-passed') && vis(document.querySelector('.wg-passed.on, #wg .wg-passed'))) };
})()`;
const JUMP = `(() => { const W = window.WAGMI, Q = W.pack && W.pack.def && W.pack.def.places || {}, st = W.act2 && W.act2.goose; const md = (W.pack.def.missions || []).find((m) => m.id === (W.mission && W.mission.id)); const st0 = (md && md.steps || []).find((x) => x.type === 'goosechase'); const stop = st0 && st0.stops.find((x) => x.id === (st && st.stop)); const key = stop && String(stop.to || '').replace(/^@/, ''); const p = Q[key]; if (!p || !p.at) return { none: key };
  const [x, z, hd] = p.at, h = (hd || 0) * Math.PI / 180, c = W.car; c.position.x = x - Math.sin(h) * 6; c.position.z = z - Math.cos(h) * 6; c.heading = h; c.speed = 0; if (c.mesh) { c.mesh.position.x = c.position.x; c.mesh.position.z = c.position.z; } try { W.app.cameraSystem.resetForTeleport(); } catch (e) {} return { to: key }; })()`;
const FRAMES = `(() => { const S = window.__a2, out = {}; for (const [k, a] of Object.entries(S.byPhase)) { const s = [...a].sort((x, y) => x - y), n = s.length; if (!n) continue; out[k] = { n, fps: +(1000 / (s.reduce((m, x) => m + x, 0) / n)).toFixed(1), p95: +s[Math.floor(n * 0.95)].toFixed(1), over50: s.filter((x) => x > 50).length }; } return out; })()`;
const HEAP = `(async () => { try { window.gc && window.gc(); } catch (e) {} await new Promise((r) => setTimeout(r, 300)); return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null; })()`;

const extra = MISSION === 'A2G' ? '&driveassist=100000&autochoose=1' : '';
const url = `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=${MISSION}&autocard=1&autoanswer=1${extra}${opt('extra', '')}`;
await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(1200);
await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); })()`);
await page.send('Page.navigate', { url });
log({ url, phone });
let lastShotId = null, shotIdT = 0, driveT = 0, installed = false, last = null, heapReady = null, heapPeak = 0, fireMax = 0, subsOnCall = 0, clockInCut = [], neckMax = {}, minAgg = null, feedNames = new Set(), hudSeen = new Set(), endT = 0, evT = 0, hb = 0;
const clips = [];
while (Date.now() - T0 < SECS * 1000) {
  await sleep(120);
  const s = await ev(SAMPLE);
  if (!s || s.err) { if (s && s.err) log({ evErr: s.err }); continue; }
  if (s.ready && !installed) installed = await ev(INSTALL);
  if (!s.m) continue;
  if (heapReady == null) heapReady = await ev(HEAP);
  last = s; if (s.heap) heapPeak = Math.max(heapPeak, s.heap); fireMax = Math.max(fireMax, s.fire || 0);
  for (const [w, y] of Object.entries(s.neck || {})) neckMax[w] = Math.max(neckMax[w] || 0, y);
  if (s.agg && s.agg.minPed != null) minAgg = minAgg == null ? s.agg.minPed : Math.min(minAgg, s.agg.minPed);
  for (const c of s.clock || []) clockInCut.push(c);
  for (const f of s.feed || []) if (f) feedNames.add(f);
  for (const h of s.hud || []) hudSeen.add(h.split(':')[0]);
  if (s.taunt && s.taunt.state === 'talk' && s.subs) subsOnCall++;
  // ---- the beats
  if (s.caller && /FaceTime/.test(s.caller[1] || '') && !/on call/.test(s.caller[1] || '')) await shot('ring');
  if (s.taunt && s.taunt.state === 'talk') { if (s.taunt.lines === 0) { await shot('call-mask'); clips.push(await clip('call', 2.6, phone ? 160 : 120)); } if (s.timer && s.hudShown) await shot('call-rule-timer'); if (s.taunt.dana) await shot('call-dana'); }
  // (the goose chase's drives: a few seconds driven by the test (drive-assist), then the car put near the mark, as a playtest's
  // jump: the flow is what is checked here, not the route)
  if (s.goose && s.goose.state === 'drive') { if (!driveT) driveT = Date.now(); if (Date.now() - driveT > 14000) { driveT = 0; log({ jump: await ev(JUMP) }); } } else driveT = 0;
  if (s.goose) { if (s.goose.state === 'drive' && s.hudShown) await shot(`goose-${s.goose.stop}-drive`); if (s.choice) await shot(`goose-${s.goose.stop}-choice`); }
  if (s.cardBeat === 'on') { await shot(`card-${s.cards}`); if (s.cards === 1) clips.push(await clip('card', 2.4, phone ? 160 : 120)); }
  if (s.wall) { if (s.wall.state === 'call') await shot('wall-room-call'); if (s.wall.state === 'heard') { clips.push(await clip('wall-beat', 3.0, phone ? 160 : 120)); await shot('wall-heard'); } }
  if (s.shotId !== lastShotId) { lastShotId = s.shotId; shotIdT = Date.now(); }
  if (s.rstate === 'cutin' && s.shotId && Date.now() - shotIdT > 650) { if (!seen.has('clip-cutin-' + s.act)) clips.push(await clip('cutin-' + s.act, 2.4, phone ? 160 : 110)); await shot(`cutin-${s.act}-${s.shotId}`); }
  if (s.rstate === 'event') { if (!evT) evT = Date.now(); const el = (Date.now() - evT) / 1000; if (el > 5) await shot(`event-${s.act}-1`); if (el > 16) await shot(`event-${s.act}-2`); if (el > 30) await shot(`event-${s.act}-3`); }
  if (s.rstate === 'done' || s.outcome) await shot(`outcome-${s.act}`);
  if (Date.now() - hb > 10000) { hb = Date.now(); log({ hb: s.m, phase: s.rstate || (s.taunt && s.taunt.state) || (s.goose && s.goose.state) || (s.wall && s.wall.state), dist: s.dist, band: s.band, heat: s.heat, gap: s.gap, gapAt: s.gapAt, pushes: s.pushes, heap: s.heap, goose: s.goose && { stop: s.goose.stop, state: s.goose.state, news: s.goose.news }, agg: s.agg && { v: s.agg.v, s: s.agg.s, of: s.agg.of, minPed: s.agg.minPed, rams: s.agg.rams } }); }
  if (s.done || (MISSION.startsWith('R') && s.outcome && !endT)) { if (!endT) { endT = Date.now(); await sleep(1500); await shot('end'); } }
  if (endT && Date.now() - endT > 9000) break;
}
const frames = await ev(FRAMES), heapEnd = await ev(HEAP);
const summary = { tag, url, shots, clips: clips.filter(Boolean), last: last && { taunt: last.taunt, goose: last.goose, wall: last.wall, outcome: last.outcome, rstats: last.rstats, cards: last.cards }, checks: {
  pedestrians: { crewCarMinGapToBodyWhileMoving: last ? last.gap : null, at: last ? last.gapAt : null, aggressorMinPed: minAgg, keepClearPushes: last ? last.pushes : null, ok: !last || last.gap == null || last.gap > 0 },
  fire: { drawn: fireMax, director: last ? last.drFire : null, ok: fireMax === 0 },
  neckYawMaxDeg: neckMax, neckOk: Object.values(neckMax).every((v) => v <= 45),
  clockInCutins: [...new Set(clockInCut)], clockOk: clockInCut.length === 0,
  subtitlesOnCallsFrames: subsOnCall, subsOk: subsOnCall === 0, callNameTags: [...feedNames], hudItems: [...hudSeen],
  frames, heapMB: { atStart: heapReady, peak: heapPeak, endAfterGC: heapEnd }, errors: errs.slice(0, 30), errorsOk: errs.filter((e) => !/^warning/.test(e)).length === 0,
} };
writeFileSync(path.join(OUT, `${tag}-summary.json`), JSON.stringify(summary, null, 1));
log({ summary: path.join(OUT, `${tag}-summary.json`), checks: summary.checks });
page.close(); process.exit(0);
