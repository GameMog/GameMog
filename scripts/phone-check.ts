/**
 * The phone check for a story world (the owner, 29 Nov: "Mandi's Revenge doesn't play well on mobile"; the phone-ready
 * plan's step 0). It plays a story world on an emulated mid-range phone (Pixel 8 profile: 393x852 @3x, touch, Android
 * Chrome, CPU slowed 4x) for a few minutes and holds it to the phone budgets below, so every story, Mandi's Revenge first,
 * is measured the same way before and after each phone change.
 *
 *   npm run check:phone -- <slug> [--minutes 3] [--engine http://localhost:8080] [--desk] [--out dir] [--no-fail]
 *
 * It reads the game page on gamemog.com (or --site) with ?preview=1 (never a counted play) for the engine address, drops
 * the play's game id (the frame then reports no play), and loads the engine at that address, or at --engine for a local
 * engine. The page itself is also loaded on the phone, portrait, and pictured, to see what a phone visitor gets.
 *
 * What it measures, and why each figure is honest:
 * - draws per frame: the engine's own `__NYC_APP.debug.stats().calls`, which is three's per-frame `info.render.drawCalls`
 *   (NOT `info.render.calls`, a running total since the page started: the first report read that by mistake).
 * - heap: the page's JS heap, sampled every 10 s through the whole run (the peak is what makes iOS reload the tab).
 * - decoded audio: every AudioBuffer the page decodes, summed (length x channels x 4 bytes), as decodeAudioData returns it.
 * - GPU: the engine's own estimate (`gpuMB`), and its live geometry and texture counts.
 * - download: bytes and requests before the game was ready, and in all.
 * - frames: frame times over the last 15 s of each sample window, p50 and p95.
 * Emulation runs on this Mac's GPU and Chrome, so a real phone's GPU and iOS Safari's memory limit are harsher than this.
 * Time to ready and frame times are ADVISORY (PHONE_ADVISORY): printed, never a failure. The heap is V8's alone
 * (JSHeapUsedSize): typed-array backing stores (decoded audio, geometry) are not in it.
 *
 * Where it sits: the static phone gate runs on every publish (storykit/pack/phone.ts); this run is the release checklist's
 * step for a showcase or a phone change (storykit/README.md "Phones"), before the owner's own phone over adb.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromePath } from '../lib/browser.ts';

/**
 * The phone budgets (the plan's targets, mid-range phone at 4x CPU). readyMB, the download before play: 40 MB for every
 * world (the owner's number, first set for Hotel Week on 30 Nov; every world on 2 Dec, "i thought we raised budget to
 * 40MB"). The static budgets inside it are storykit/pack/phone.ts PHONE_STATIC.
 */
export const PHONE_BUDGET = { heapPeakMB: 350, readyMB: 40, readyS: 20, p95FrameMs: 33, drawsPeak: 600, pixelRatioMin: 0.85 };
/**
 * The budgets that only advise (30 Nov): time to ready and frame times are measured in a CPU-throttled headless Chrome
 * drawing on this Mac's GPU, so they swing with whatever else the machine runs (the same build read 52 s, then 86 s).
 * They are printed and kept in result.json, never fail the run; the owner's phone over adb is their real test. Download,
 * draws, heap and render scale are dependable and do fail it. The static half of the phone budgets runs at publish
 * (storykit/pack/phone.ts PHONE_STATIC).
 */
export const PHONE_ADVISORY = new Set<keyof typeof PHONE_BUDGET>(['readyS', 'p95FrameMs']);
/**
 * A world's own budgets over PHONE_BUDGET, by slug (the owner's word per world). Hotel Week (the owner, 30 Nov and 1 Dec):
 * 40 MB downloaded BEFORE PLAY is the gate (readyMB); what play streams after it (the city round the hero) is not held to it.
 */
export const PHONE_BUDGET_BY_SLUG: Record<string, Partial<typeof PHONE_BUDGET>> = { 'hotel-week': { readyMB: 40 } };

const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const opt = (name: string, d?: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : d; };
const slug = argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
if (!slug) { console.error('usage: npm run check:phone -- <slug> [--minutes 3] [--engine origin] [--site origin] [--desk] [--out dir] [--no-fail]'); process.exit(2); }
const minutes = Number(opt('minutes', '3'));
const site = opt('site', 'https://gamemog.com')!;
const engine = opt('engine');
const desk = flag('desk');
const out = resolve(opt('out', join('data', 'phone-check', `${slug}-${desk ? 'desk' : 'phone'}`))!);
const BUDGET = { ...PHONE_BUDGET, ...(PHONE_BUDGET_BY_SLUG[slug] ?? {}) };
mkdirSync(out, { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MB = (b: number) => +(b / 1048576).toFixed(1);

/* ------------------------------------------------------------------ the engine address, from the game page */
async function frameUrl(): Promise<string> {
  const html = await (await fetch(`${site}/g/${slug}?preview=1`)).text();
  const m = html.match(/https:\/\/mc\.gamemog\.com\/\?city=[^"'\s<]*/);
  if (!m) throw new Error(`No story-world frame on ${site}/g/${slug}: is it a story world, and live?`);
  const u = new URL(m[0].replace(/\\u0026/g, '&').replace(/&amp;/g, '&').replace(/\\$/, ''));
  u.searchParams.delete('game');
  if (engine) { const e = new URL(engine); u.protocol = e.protocol; u.host = e.host; }
  return u.toString();
}

/* ------------------------------------------------------------------ a small DevTools client */
type Cdp = { send: (method: string, params?: object) => Promise<any>; on: (method: string, f: (p: any) => void) => void; close: () => void };
async function chrome(): Promise<{ cdp: Cdp; stop: () => void }> {
  const exe = chromePath();
  if (!exe) throw new Error('Chrome not found.');
  const port = 9700 + Math.floor(Math.random() * 250);
  const dir = mkdtempSync(join(tmpdir(), 'phone-check-'));
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1280,900',
    process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let list: { type: string; webSocketDebuggerUrl: string }[] | undefined;
  for (let i = 0; i < 100 && !list; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(150); } }
  const page = list?.find((t) => t.type === 'page');
  if (!page) throw new Error('Chrome did not start.');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = () => rej(new Error('DevTools connection failed.')); });
  let id = 0;
  const pending = new Map<number, { res: (v: any) => void; rej: (e: Error) => void }>();
  const handlers = new Map<string, ((p: any) => void)[]>();
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id)!; pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    for (const f of handlers.get(m.method) ?? []) f(m.params);
  };
  const cdp: Cdp = {
    send: (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); }),
    on: (method, f) => handlers.set(method, [...(handlers.get(method) ?? []), f]),
    close: () => ws.close(),
  };
  return { cdp, stop: () => { try { ws.close(); } catch { /* gone */ } proc.kill(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* busy */ } } };
}

/* the decoded-audio tally, installed before the page's own scripts */
const AUDIO_HOOK = `(() => {
  window.__pcAudio = { bytes: 0, buffers: 0 };
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const orig = C.prototype.decodeAudioData;
  C.prototype.decodeAudioData = function (data, ok, bad) {
    const tally = (b) => { if (b) { window.__pcAudio.bytes += b.length * b.numberOfChannels * 4; window.__pcAudio.buffers++; } return b; };
    const p = orig.call(this, data, ok && ((b) => ok(tally(b))), bad);
    return p && p.then ? p.then(tally) : p;
  };
})();`;

const W = desk ? 1280 : 393, H = desk ? 800 : 852;
async function emulate(cdp: Cdp, landscape = false) {
  if (desk) { await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); return; }
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: landscape ? H : W, height: landscape ? W : H, deviceScaleFactor: 3, mobile: true,
    screenOrientation: landscape ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
}

async function run() {
  const url = await frameUrl();
  const { cdp, stop } = await chrome();
  const net = new Map<string, { url: string; type: string; bytes: number }>();
  const errors: string[] = [];
  let crashed = false;
  cdp.on('Network.responseReceived', (p) => net.set(p.requestId, { url: p.response.url, type: p.type, bytes: 0 }));
  cdp.on('Network.loadingFinished', (p) => { const n = net.get(p.requestId); if (n) n.bytes = p.encodedDataLength; });
  cdp.on('Runtime.exceptionThrown', (p) => errors.push(String(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? 'exception').slice(0, 240)));
  cdp.on('Inspector.targetCrashed', () => { crashed = true; });
  const ev = async (expression: string) => (await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const shot = async (name: string) => { const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(join(out, name), Buffer.from(s.data, 'base64')); };
  const tap = async (x: number, y: number, holdMs = 0) => {
    if (desk) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      if (holdMs) await sleep(holdMs);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      return;
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    if (holdMs) await sleep(holdMs);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };

  try {
    for (const d of ['Network', 'Runtime', 'Inspector', 'Performance', 'Page']) await cdp.send(`${d}.enable`);
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: AUDIO_HOOK });
    await emulate(cdp);
    if (!desk) {
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await cdp.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36', platform: 'Android' });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }

    // 1. the game page as a phone visitor sees it
    await cdp.send('Page.navigate', { url: `${site}/g/${slug}?preview=1` });
    await sleep(6000);
    await shot('page.jpg');
    const page = await ev(`(() => { const f = document.querySelector('#play'); const r = f?.getBoundingClientRect();
      return { frame: r ? [Math.round(r.width), Math.round(r.height)] : null, deskNote: !!document.querySelector('[data-desk-only-note]') }; })()`);

    // 2. the engine, from a cold start
    net.clear();
    const t0 = Date.now();
    await cdp.send('Page.navigate', { url });
    let readyMs: number | null = null;
    for (let i = 0; i < 300 && !crashed; i++) {
      await sleep(1000);
      if (await ev('!!(window.WAGMI?.ready && window.WAGMI.world?.app?.ready)').catch(() => false)) { readyMs = Date.now() - t0; break; }
    }
    const atReady = [...net.values()];
    const readyBytes = atReady.reduce((a, f) => a + f.bytes, 0);
    if (!readyMs) throw new Error(crashed ? 'The page crashed while loading.' : 'Not ready after 300 s.');
    await shot('ready.jpg');

    // 3. play: past the gate, then walk with the stick and skip long scenes, sampling as it goes
    for (let k = 0; k < 2; k++) { await tap(W / 2, H / 2); await sleep(3000); }
    const samples: any[] = [];
    const end = Date.now() + minutes * 60_000;
    let step = 0;
    while (Date.now() < end && !crashed) {
      // a stick push (the stick is bottom left on a phone), or W held on a desk, for 4 s; then a long press, which skips a cutscene
      if (!desk) {
        const s = await ev(`(() => { const e = document.getElementById('touch-stick'); if (!e || e.closest('[hidden]')) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        if (s) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: s[0], y: s[1], id: 1 }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: s[0], y: s[1] - 40, id: 1 }] });
          await sleep(4000);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else await tap(W / 2, H / 2, 1600);
      } else {
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
        await sleep(4000);
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
      }
      if (++step % 3 === 0) await tap(W / 2, H / 3, 1600);
      const frames: number[] = await ev(`new Promise((res) => { const ts = []; let last = performance.now(); const end = last + 5000;
        const f = (t) => { ts.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(ts); }; requestAnimationFrame(f); })`).catch(() => []);
      const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x: { name: string; value: number }) => [x.name, x.value]));
      const st = await ev(`(() => { const a = window.__NYC_APP; const s = a?.debug?.stats?.(); const q = window.NYC?.quality || {};
        const r = a?.renderer || window.NYC?.renderer; return { draws: s?.calls ?? null, tris: s?.triangles ?? null, geo: s?.geometries ?? null, tex: s?.textures ?? null,
        gpuMB: s?.gpuMB ?? null, tier: q.tier ?? null, scale: r?.getPixelRatio?.() ?? q.scale ?? null, audio: window.__pcAudio || null,
        cine: document.body.classList.contains('wg-cine'), touch: document.body.classList.contains('touch-enabled') }; })()`).catch(() => ({}));
      const ft = frames.slice(3).sort((a, b) => a - b);
      samples.push({ t: Math.round((Date.now() - t0) / 1000), heapMB: MB(m.JSHeapUsedSize), heapTotalMB: MB(m.JSHeapTotalSize),
        audioMB: MB(st?.audio?.bytes ?? 0), audioBuffers: st?.audio?.buffers ?? 0, draws: st?.draws, tris: st?.tris, geometries: st?.geo, textures: st?.tex,
        gpuMB: st?.gpuMB, tier: st?.tier, scale: st?.scale, cine: st?.cine,
        p50: ft.length ? +ft[Math.floor(ft.length * 0.5)].toFixed(1) : null, p95: ft.length ? +ft[Math.floor(ft.length * 0.95)].toFixed(1) : null });
      console.log(`  ${samples.at(-1).t}s heap ${samples.at(-1).heapMB} MB, audio ${samples.at(-1).audioMB} MB, draws ${samples.at(-1).draws}, p95 ${samples.at(-1).p95} ms, scale ${samples.at(-1).scale}${samples.at(-1).cine ? ', cutscene' : ''}`);
    }
    await shot('play-portrait.jpg');
    if (!desk) { await emulate(cdp, true); await sleep(2500); await shot('play-landscape.jpg'); }

    const all = [...net.values()];
    const typeBytes: Record<string, number> = {};
    for (const f of all) typeBytes[f.type] = (typeBytes[f.type] ?? 0) + f.bytes;
    const byType = Object.fromEntries(Object.entries(typeBytes).map(([k, v]) => [k, MB(v)]));
    const peak = (k: string) => Math.max(...samples.map((s) => s[k] ?? 0));
    const p95s = samples.map((s) => s.p95).filter((x) => x != null).sort((a, b) => a - b);
    const result = {
      slug, mode: desk ? 'desk' : 'phone', minutes, url, crashed, errors: errors.slice(0, 10), page,
      readyS: +(readyMs / 1000).toFixed(1), readyMB: MB(readyBytes), readyRequests: atReady.length,
      totalMB: MB(all.reduce((a, f) => a + f.bytes, 0)), totalRequests: all.length, byTypeMB: byType,
      heapPeakMB: peak('heapMB'), heapTotalPeakMB: peak('heapTotalMB'), audioPeakMB: peak('audioMB'), gpuPeakMB: peak('gpuMB'), drawsPeak: peak('draws'),
      p95FrameMs: p95s.length ? p95s[Math.floor(p95s.length / 2)] : null, scaleMin: Math.min(...samples.map((s) => s.scale ?? 1)),
      tier: samples.at(-1)?.tier ?? null,
      top: all.sort((a, b) => b.bytes - a.bytes).slice(0, 15).map((f) => `${MB(f.bytes)} MB ${f.url.replace(/\?.*/, '').slice(-90)}`),
      samples,
    };
    const checks = desk ? [] : [
      ['JS heap peak', result.heapPeakMB, BUDGET.heapPeakMB, 'MB', 'heapPeakMB'],
      ['Download before ready', result.readyMB, BUDGET.readyMB, 'MB', 'readyMB'],
      ['Time to ready', result.readyS, BUDGET.readyS, 's', 'readyS'],
      ['Frame time p95 (median window)', result.p95FrameMs ?? Infinity, BUDGET.p95FrameMs, 'ms', 'p95FrameMs'],
      ['Draws per frame (peak)', result.drawsPeak, BUDGET.drawsPeak, '', 'drawsPeak'],
    ] as const;
    const fails = checks.filter(([, v, max, , key]) => v > max && !PHONE_ADVISORY.has(key));
    const advised = checks.filter(([, v, max, , key]) => v > max && PHONE_ADVISORY.has(key)).map(([name]) => name);
    const scaleFail = !desk && result.scaleMin < BUDGET.pixelRatioMin;
    writeFileSync(join(out, 'result.json'), JSON.stringify({ ...result, budget: desk ? null : BUDGET, advisory: [...PHONE_ADVISORY], overAdvisory: advised, pass: !fails.length && !scaleFail && !crashed }, null, 2));
    console.log(`\n${slug} on ${desk ? 'a desktop' : 'a phone'}: ready in ${result.readyS} s after ${result.readyMB} MB (${result.readyRequests} requests); ${result.totalMB} MB in all (${result.totalRequests} requests)`);
    console.log(`page: frame ${page?.frame?.join('x') ?? '?'}${page?.deskNote ? ', desktop-only note shown' : ''}; tier ${result.tier}; render scale min ${result.scaleMin}`);
    console.log(`peaks: heap ${result.heapPeakMB} MB (of ${result.heapTotalPeakMB} MB), decoded audio ${result.audioPeakMB} MB, GPU ${result.gpuPeakMB} MB, draws ${result.drawsPeak}; frame p95 ${result.p95FrameMs} ms`);
    for (const [name, v, max, unit, key] of checks) console.log(`  ${v > max ? (PHONE_ADVISORY.has(key) ? 'over ' : 'OVER ') : 'ok   '} ${name}: ${v}${unit} (budget ${max}${unit})${PHONE_ADVISORY.has(key) ? ', advisory: emulated timing, never fails the run' : ''}`);
    if (!desk) console.log(`  ${scaleFail ? 'OVER ' : 'ok   '} Render scale: ${result.scaleMin} (budget >= ${BUDGET.pixelRatioMin})`);
    if (crashed) console.log('  CRASHED');
    console.log(`files: ${out}`);
    return fails.length || scaleFail || crashed ? 1 : 0;
  } finally { stop(); }
}

run().then((code) => process.exit(flag('no-fail') ? 0 : code), (err) => { console.error(String(err?.message ?? err)); process.exit(2); });
