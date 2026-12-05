#!/usr/bin/env node
// Goonstown V2.1: the R1 demo recorded and checked in headless Chrome (tools/storyrun/rampage-demo.mjs's local world).
// A chase assist at the wheel (the test's, as &driveassist is for the rides: Jake follows the Kastell along its route
// 18-35 m behind), stills at each beat (the smash, the cut-in, the chase, the tunnel, the crash-and-switch), short
// webp clips (the smash, the first aggressor ram or swipe), and the checks:
//   - no pedestrian hit: the aggressor's closest person to its body (minPed > 0) and the street's hit count
//   - no fire: the crash director has none, and nothing named fire / flame / blaze / explosion is drawn
//   - neck yaw <= 45 degrees on every cut-in character (the head's heading against the chest's)
//   - the frame rate (rAF intervals: fps, p95) and the JS heap after a forced GC, by phase
//   - the page's errors
//   node tools/storyrun/rampage-rec.mjs --base http://127.0.0.1:6461 --out <dir> [--phone] [--port 9481] [--secs 200] [--noclip]
import { launch } from './hw-probe.mjs';
import { mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6461'), phone = flag('phone'), OUT = path.resolve(opt('out', '.')), SECS = +opt('secs', 200);
const WORLD = opt('world', '/tools/storyrun/test-packs/goonstown-r1/world.json'), tag = phone ? 'phone' : 'desktop';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(); const log = (o) => console.log(JSON.stringify({ t: Math.round((Date.now() - T0) / 1000), ...o }));
const page = await launch({ port: +opt('port', 9481) });
const errs = [];
page.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || (m.params.type === 'warning' && /rampage|aggressor|kastell/i.test(JSON.stringify(m.params.args))))) errs.push(m.params.type + ' ' + m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 300));
});
const ev = async (x) => { try { return await page.eval(x); } catch (e) { return { err: String(e.message || e).slice(0, 200) }; } };
if (phone) await page.phone(true); else await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const shots = [];
const shot = async (name) => { const f = path.join(OUT, `r1-${tag}-${name}.png`); try { await page.shot(f); shots.push(f); log({ shot: path.basename(f) }); } catch (e) { log({ shotErr: name, e: String(e).slice(0, 120) }); } return f; };
// a clip: jpeg frames as fast as the page gives them, then one webp (img2webp)
async function clip(name, secs, every = 110) {
  const dir = path.join(OUT, `.frames-${tag}-${name}`); mkdirSync(dir, { recursive: true });
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < secs * 1000) {
    const t1 = Date.now();
    try { const r = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 }); writeFileSync(path.join(dir, `f${String(n++).padStart(4, '0')}.jpg`), Buffer.from(r.data, 'base64')); } catch {}
    const w = every - (Date.now() - t1); if (w > 0) await sleep(w);
  }
  const files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort().map((f) => path.join(dir, f));
  const outF = path.join(OUT, `r1-${tag}-${name}.webp`), ms = Math.round((Date.now() - t0) / Math.max(1, files.length));
  const r = spawnSync('img2webp', ['-loop', '0', '-lossy', '-q', '62', '-d', String(ms), ...files, '-o', outF], { encoding: 'utf8' });
  rmSync(dir, { recursive: true, force: true });
  log({ clip: path.basename(outF), frames: files.length, msPerFrame: ms, ok: r.status === 0, err: r.status ? (r.stderr || '').slice(0, 200) : undefined });
  return outF;
}

// in the page: the frame times, the chase assist, the checks' samplers
const INSTALL = `(() => {
  if (window.__r1) return true;
  const S = window.__r1 = { ft: [], phase: 'load', byPhase: {}, neck: [], fire: 0, last: performance.now(), assist: true };
  const loop = (t) => { const dt = t - S.last; S.last = t; if (dt > 0 && dt < 1000) { (S.byPhase[S.phase] ||= []).push(dt); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  // the chase assist: steer along the Kastell's route, a little behind it
  const W = window.WAGMI;
  const drive = () => {
    requestAnimationFrame(drive);
    const R = W.rampage, cm = W.app?.controllerManager, car = W.car; if (!R || !cm || !car) return;
    const keys = ['forward', 'backward', 'left', 'right', 'boost'];
    if (!S.assist || R.state !== 'event' || W.cutscene || cm.activeMode !== 'car' || !R.route) { if (S.held) { for (const k of keys) cm.setTouchInput(k, 0); S.held = false; } return; }
    S.held = true;
    const rt = R.route, P = R.chase?.car?.(0); if (!P) return;
    const s = rt.nearest(car.position.x, car.position.z, S.sMe ?? null, 200); S.sMe = s;
    const look = Math.max(9, Math.min(22, (car.speed || 0) * 0.8 + 7)), p = rt.at(s + look);
    const want = Math.atan2(p.x - car.position.x, p.z - car.position.z), err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const st = Math.max(-1, Math.min(1, err * 2.2));
    cm.setTouchInput('left', st > 0 ? st : 0); cm.setTouchInput('right', st < 0 ? -st : 0);
    const gap = (P.s ?? 0) - s, v = car.speed || 0, vt = Math.max(6, Math.min(32, (P.speed || 0) + (gap - 22) * 0.6)) * (Math.abs(err) > 0.6 ? 0.55 : 1);
    // (the test driver brakes for people ahead of it, as a player would)
    let ped = false; try { const fx = Math.sin(car.heading), fz = Math.cos(car.heading); for (const o of W.street?.crowd?.around?.(car.position.x, car.position.z, 22, []) || []) { const dx = o.x - car.position.x, dz = o.z - car.position.z, al = dx * fx + dz * fz, la = Math.abs(dx * fz - dz * fx); if (al > 0 && al < 6 + v * 0.9 && la < 2.2) ped = true; } } catch {}
    if (ped) { cm.setTouchInput('forward', 0); cm.setTouchInput('backward', 1); cm.setTouchInput('boost', 0); S.pedBrakes = (S.pedBrakes || 0) + 1; return; }
    cm.setTouchInput('forward', v < vt ? 1 : 0); cm.setTouchInput('backward', v > vt + 3 ? 0.7 : 0); cm.setTouchInput('boost', 0);
  };
  requestAnimationFrame(drive);
  return true;
})()`;
const SAMPLE = `(() => {
  const W = window.WAGMI, R = W && W.rampage, S = window.__r1; if (!R || !S) return { ready: !!(W && W.ready), m: W && W.mission && W.mission.id };
  S.phase = R.state === 'cutin' ? 'cutin' : R.state === 'switch' ? 'switch' : R.state === 'event' ? 'event' : R.state;
  // (neck yaw: each cut-in character's head turned off its chest, degrees, measured as the engine's own neck limit reads
  // it (cast.js neckLimit): the head bone's +Z (every forged body is on Dan's rig, its head facing +Z) against the chest's
  // own forward axis (of its local axes the one nearest the body's heading), both on the ground plane)
  const neck = {};
  // (each figure's own rest relation, taken seated before any cut-in turns a head: the turn measured from it, so a rig's
  // axes and the seated clip's own lean are not counted)
  S.neckBase = S.neckBase || {};
  if (R.figs) for (const [who, f] of Object.entries(R.figs())) {
    const B = f.bones || {}, hb = B.head, ch = B.spine05 || B.spine04 || B.spine03; if (!hb || !ch) continue;
    const T3 = window.NYC.THREE; f.root.updateMatrixWorld(true);
    const hq = hb.getWorldQuaternion(new T3.Quaternion()), cq = ch.getWorldQuaternion(new T3.Quaternion());
    const h = f.root.getWorldQuaternion(new T3.Quaternion()), bf = new T3.Vector3(0, 0, 1).applyQuaternion(h);
    let best = null, bd = -2; for (const a of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]]) { const v = new T3.Vector3(...a).applyQuaternion(cq); const d = (v.x * bf.x + v.z * bf.z) / (Math.hypot(v.x, v.z) || 1); if (d > bd) { bd = d; best = v; } }
    const hz = new T3.Vector3(0, 0, 1).applyQuaternion(hq);
    const a1 = Math.atan2(hz.x, hz.z), a2 = Math.atan2(best.x, best.z); let d = (a1 - a2) * 180 / Math.PI; d = ((d % 360) + 540) % 360 - 180;
    if (S.neckBase[who] == null && !W.cutscene) S.neckBase[who] = d;
    if (!W.cutscene || S.neckBase[who] == null) continue;
    let e = d - S.neckBase[who]; e = ((e % 360) + 540) % 360 - 180;
    neck[who] = Math.round(Math.abs(e));
  }
  // (fire: the director's none, and anything drawn named so)
  let fire = 0; W.app.scene.traverse((o) => { if (o.visible && /fire|flame|blaze|explo/i.test(o.name || '')) fire++; });
  const Dr = W.crash && W.crash.director, A = R.aggressor;
  const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
  return { ready: true, m: W.mission && W.mission.id, state: R.state, shot: W.shotNow ? { si: W.shotNow.si, at: W.shotNow.at, now: performance.now() } : null, cine: document.body.classList.contains('wg-cine'),
    dist: R.dist, band: R.band, agg: A ? A.stats() : null, stage: R.kastell && R.kastell.stage, switched: !!R.switched, outcome: R.outcome || null, stats: R.stats || null,
    neck, neckOver: (W.neckOver || []).slice(-5), fire, drFire: Dr ? Dr.stats().fire : 'none', hits: W.street ? W.street.hits : null, heap: mem, log: (R.log || []).slice(-6),
    clock: (() => { const els = [...document.querySelectorAll('body *')].filter((e) => /^\\s*\\d{2,3}:\\d{2}:\\d{2}\\s*$/.test(e.textContent || '') && e.children.length === 0); return els.map((e) => { let v = true; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) { v = false; break; } } return { cls: (e.className || '') + '|' + (e.parentElement && e.parentElement.className || ''), v }; }); })() };
})()`;
const FRAMES = `(() => { const S = window.__r1, out = {}; for (const [k, a] of Object.entries(S.byPhase)) { const s = [...a].sort((x, y) => x - y), n = s.length; if (!n) continue; out[k] = { n, fps: +(1000 / (s.reduce((m, x) => m + x, 0) / n)).toFixed(1), p50: +s[Math.floor(n * 0.5)].toFixed(1), p95: +s[Math.floor(n * 0.95)].toFixed(1), over50: s.filter((x) => x > 50).length }; } return out; })()`;
const HEAP = `(async () => { try { window.gc && window.gc(); } catch {} await new Promise((r) => setTimeout(r, 300)); return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null; })()`;

const url = `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=R1&autocard=1${opt('extra', '')}`;
await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(1200);
await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); })()`);
await page.send('Page.navigate', { url });
log({ url, phone });
const seen = { cutin: new Set(), event: new Set(), switch: new Set() };
const neckOverAll = []; let installed = false, evT = 0, rams0 = null, mouthShot = false, outcomeT = 0, smashClip = false, ramClip = false, neckMax = {}, fireMax = 0, minPed = null, last = null, heapPeak = 0, clockInCut = [], heapReady = null, swT = 0;
const summary = { tag, url, shots, clips: [] };
while (Date.now() - T0 < SECS * 1000) {
  await sleep(120);
  const s = await ev(SAMPLE);
  if (!s || s.err) { if (s?.err) log({ evErr: s.err }); continue; }
  if (s.ready && !installed) { installed = await ev(INSTALL); }
  if (!s.state) { if (Date.now() - T0 > 150000 && !s.m) { log({ stuck: 'no mission' }); break; } continue; }
  if (heapReady == null && s.state) heapReady = await ev(HEAP);
  last = s;
  if (s.heap) heapPeak = Math.max(heapPeak, s.heap);
  for (const [w, y] of Object.entries(s.neck || {})) neckMax[w] = Math.max(neckMax[w] || 0, y);
  for (const o of s.neckOver || []) if (!neckOverAll.some((x) => JSON.stringify(x) === JSON.stringify(o))) neckOverAll.push(o);
  fireMax = Math.max(fireMax, s.fire || 0);
  if (s.agg && s.agg.minPed != null) minPed = s.agg.minPed;
  if (s.cine && (s.state === 'cutin' || s.state === 'switch')) for (const c of s.clock || []) if (c.v) clockInCut.push(c.cls);
  const into = s.shot ? (s.shot.now - s.shot.at) / 1000 : 0;
  if (s.state === 'cutin' && s.shot) {
    const k = s.shot.si;
    if (k === 0 && !smashClip && !flag('noclip')) { smashClip = true; summary.clips.push(await clip('smash', 2.4, phone ? 160 : 110)); continue; }
    if (k === 0 && into > 1.0 && !seen.cutin.has(0)) { seen.cutin.add(0); await shot('smash'); }
    if (k === 1 && into > 0.6 && !seen.cutin.has(1)) { seen.cutin.add(1); await shot('cutin-loot'); }
    if (k === 2 && into > 0.55 && !seen.cutin.has(2)) { seen.cutin.add(2); await shot('cutin-taps'); }
  }
  if (s.state === 'event') {
    if (!evT) { evT = Date.now(); log({ event: 'start' }); }
    const el = (Date.now() - evT) / 1000;
    if (el > 5 && !seen.event.has('c1')) { seen.event.add('c1'); await shot('chase-1'); }
    if (el > 13 && !seen.event.has('c2')) { seen.event.add('c2'); await shot('chase-2'); }
    const rams = s.agg ? s.agg.rams + s.agg.swipes + s.agg.shoves : 0;
    if (rams0 == null) rams0 = rams;
    if (rams > rams0 && !ramClip && !flag('noclip')) { ramClip = true; log({ ram: s.agg.log.slice(-2) }); await shot('ram'); summary.clips.push(await clip('ram', 2.2, phone ? 160 : 110)); }
    if (!mouthShot && (s.log || []).some((l) => l[1] === 'mouth')) { mouthShot = true; await shot('tunnel'); }
  }
  if (s.state === 'switch' && s.shot) {
    if (!swT) swT = Date.now();
    const k = s.shot.si;
    if (k === 0 && into > 1.3 && !seen.switch.has(0)) { seen.switch.add(0); await shot('switch-crash'); }
    if (k === 1 && into > 0.9 && !seen.switch.has(1)) { seen.switch.add(1); await shot('switch-ditch'); } if (k === 1 && into > 1.9 && !seen.switch.has('1b')) { seen.switch.add('1b'); await shot('switch-ditch-away'); }
    // (the switch's cut-in is two shots (crash, ditch): 'away' is the coupe pulling off past the lens, late in the second)
    if ((k === 2 && into > 0.8) || (k === 1 && into > 2.55)) if (!seen.switch.has(2)) { seen.switch.add(2); await shot('switch-away'); }
  }
  if ((s.state === 'outcome' || s.state === 'done') && swT && !seen.switch.has(2)) { seen.switch.add(2); await shot('switch-away'); }
  if (s.state === 'done' || s.outcome) { if (!outcomeT) { outcomeT = Date.now(); await sleep(1500); await shot('outcome'); } if (Date.now() - outcomeT > 4000) break; }
  if (Date.now() - (summary.hb || 0) > 10000) { summary.hb = Date.now(); log({ hb: s.state, dist: s.dist, band: s.band, agg: s.agg && { s: s.agg.s, of: s.agg.of, v: s.agg.v, rams: s.agg.rams, swipes: s.agg.swipes, shoves: s.agg.shoves, dodges: s.agg.dodges, pedStops: s.agg.pedStops, minPed: s.agg.minPed, taps: s.agg.taps }, heap: s.heap, log: s.log }); }
}
const frames = await ev(FRAMES), heapEnd = await ev(HEAP);
Object.assign(summary, { last: last && { state: last.state, outcome: last.outcome, stats: last.stats, stage: last.stage, switched: last.switched, hits: last.hits, drFire: last.drFire }, checks: {
  pedestrians: { aggressorMinGapToBodyWhileMoving: minPed, aggressorMinTouch: last?.stats?.minTouch ?? null, playerCarHits: last?.hits ?? null, note: 'playerCarHits are the test driver at the wheel of Jake\'s car, not the crew', ok: (minPed == null || minPed > 0) },
  fire: { drawn: fireMax, director: last?.drFire ?? null, ok: fireMax === 0 && (last?.drFire == null) },
  neckYawMaxDeg: neckMax, engineNeckOver50: neckOverAll.slice(0, 10), neckOk: Object.values(neckMax).every((v) => v <= 45),
  clockInCutins: [...new Set(clockInCut)], clockOk: clockInCut.length === 0,
  frames, heapMB: { atStart: heapReady, peak: heapPeak, endAfterGC: heapEnd },
  errors: errs.slice(0, 30),
} });
writeFileSync(path.join(OUT, `r1-${tag}-summary.json`), JSON.stringify(summary, null, 1));
log({ summary: path.join(OUT, `r1-${tag}-summary.json`), checks: summary.checks });
page.close(); process.exit(0);
