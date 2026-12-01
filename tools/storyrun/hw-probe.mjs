#!/usr/bin/env node
// Hotel Week's probe: a page of the game in headless Chrome over raw CDP (no packages), at a desktop's 1280x720 or an
// emulated phone's 393x852 (touch, a phone's user agent), for development and the phone budget (BRIEF 5: JS heap
// <= 350 MB, download before play <= 20 MB, <= 600 draws a frame).
//   node tools/storyrun/hw-probe.mjs <url> [--phone] [--secs 90] [--shot <prefix>] [--every 20] [--port 9471]
//        [--eval '<js run once the game is ready>'] [--until '<js: true ends the run>'] [--log]
// Prints JSON lines: { t, ready, heapMB, draws, tris, fps, mb (bytes downloaded so far), mbAtReady, ... } every 5 s, the
// page's errors, and a final summary { mbBeforePlay, heapMaxMB, drawsMax, ... }. Screenshots are PNGs <prefix>-<n>.png.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; SM-F946U1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ port = 9471, headless = true } = {}) {
  const dir = mkdtempSync(path.join(process.env.HW_TMP || tmpdir(), 'hwprobe-'));
  const args = [`--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--no-default-browser-check', '--disable-extensions',
    '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--window-size=1280,900',
    '--js-flags=--expose-gc', 'about:blank'];
  if (headless) args.unshift('--headless=new');
  const proc = spawn(CHROME, args, { stdio: 'ignore' });
  let ver = null;
  for (let i = 0; i < 60 && !ver; i++) { await sleep(250); try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch {} }
  if (!ver) { proc.kill(); throw new Error('chrome did not start'); }
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const tgt = list.find((t) => t.type === 'page');
  const ws = new WebSocket(tgt.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(), handlers = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
    else if (msg.method) for (const h of handlers) h(msg);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const page = {
    send, on: (h) => handlers.push(h),
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async shot(file) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
    async phone(on) {
      if (on) {
        await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2.625, mobile: true });
        await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
        await send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
        await send('Network.setUserAgentOverride', { userAgent: PHONE_UA, platform: 'Android', userAgentMetadata: { mobile: true, platform: 'Android', platformVersion: '14', architecture: 'arm', model: 'SM-F946U1', brands: [{ brand: 'Chromium', version: '158' }] } });
      } else await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    },
    async tap(x, y) {
      for (const type of ['touchStart', 'touchEnd']) await send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    },
    close() { try { ws.close(); } catch {} proc.kill(); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch {} }, 1500); },
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  return page;
}

async function main() {
  const a = process.argv.slice(2), url = a[0];
  const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
  const flag = (k) => a.includes('--' + k);
  if (!url) { console.error('usage: hw-probe.mjs <url> [--phone] [--secs 90] [--shot prefix]'); process.exit(2); }
  const page = await launch({ port: +opt("port", 9471) });
  const phone = flag('phone'), secs = +opt('secs', 90), shotP = opt('shot', null), every = +opt('every', 20) * 1000;
  let hostSeen = 0, gcMax = 0, bytes = 0, mbAtReady = null, n = 0, heapMax = 0, drawsMax = 0, readyFiles = null;
  const errs = [], urls = new Map(), sizes = new Map();
  page.on((m) => {
    if (m.method === 'Network.requestWillBeSent') urls.set(m.params.requestId, m.params.request.url);
    if (m.method === 'Network.loadingFinished') { bytes += m.params.encodedDataLength || 0; const u = urls.get(m.params.requestId); if (u) sizes.set(u, (sizes.get(u) || 0) + (m.params.encodedDataLength || 0)); }
    if (m.method === 'Page.frameNavigated' && !m.params.frame.parentId) console.log(JSON.stringify({ navigated: m.params.frame.url.slice(0, 200) }));
    if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 300));
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || (flag('log') && m.params.type !== 'debug'))) errs.push(m.params.type + ' ' + m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 300));
  });
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.phone(phone);
  if (flag('reduced')) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const t0 = Date.now();
  await page.send('Page.navigate', { url });
  let ran = false, lastShot = 0;
  const shoot = async (tag) => { if (!shotP) return; const f = `${shotP}-${String(++n).padStart(2, '0')}-${tag}.png`; await page.shot(f); console.log(JSON.stringify({ shot: f })); };
  while (Date.now() - t0 < secs * 1000) {
    await sleep(1000);
    let st;
    try {
      st = await page.eval(`(() => { const A = window.__NYC_APP, W = window.WAGMI; let s = null; try { s = A && A.debug && A.debug.stats(); } catch {}
        const m = performance.memory; return { ready: !!(W && W.ready), heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null, draws: s && s.calls, tris: s && s.triangles, fps: s && Math.round(s.fps || 0),
        phone: document.documentElement.classList.contains('mc-phone'), tier: window.NYC && NYC.quality && NYC.quality.tier, mission: W && W.mission && W.mission.id, phase: W && W.mission && W.mission.phase }; })()`);
    } catch (e) { continue; }
    if (st.ready && mbAtReady == null) { mbAtReady = +(bytes / 1048576).toFixed(2); readyFiles = [...sizes].sort((x, y) => y[1] - x[1]); console.log(JSON.stringify({ t: Math.round((Date.now() - t0) / 1000), readyAt: true, mbAtReady })); }
    heapMax = Math.max(heapMax, st.heapMB || 0); drawsMax = Math.max(drawsMax, st.draws || 0);
    const t = Math.round((Date.now() - t0) / 1000);
    if (st.ready && t % 15 === 0) { try { await page.send('HeapProfiler.collectGarbage'); const h = await page.send('Runtime.getHeapUsage'); st.gcHeapMB = Math.round(h.usedSize / 1048576); gcMax = Math.max(gcMax, st.gcHeapMB); } catch {} }
    if (t % 5 === 0) console.log(JSON.stringify({ t, ...st, mb: +(bytes / 1048576).toFixed(2) }));
    while (errs.length) console.log(JSON.stringify({ err: errs.shift() }));
    if (flag('host')) { try { const h = await page.eval(`(() => { const S = window.WAGMI && WAGMI.storyrun; const l = S && S.host ? S.host.slice(${hostSeen}) : []; return l; })()`); for (const m of h || []) { hostSeen++; console.log(JSON.stringify({ host: m })); } } catch {} }
    if (opt('watch', null) && t % 5 === 0) { try { console.log(JSON.stringify({ t, watch: await page.eval(opt('watch')) })); } catch (e) { console.log(JSON.stringify({ watchErr: String(e).slice(0, 200) })); } }
    if (st.ready && !ran && opt('eval', null)) { ran = true; try { console.log(JSON.stringify({ evalResult: await page.eval(opt('eval')) })); } catch (e) { console.log(JSON.stringify({ evalErr: String(e) })); } }
    if (st.ready && Date.now() - lastShot > every) { lastShot = Date.now(); await shoot(String(st.phase || 'play').replace(/[^a-z0-9-]+/gi, '_')); }
    if (opt('until', null)) { try { if (await page.eval(opt('until'))) break; } catch {} }
  }
  await shoot('end');
  if (flag('top') && readyFiles) { const by = {}; for (const [u, b] of readyFiles) { const k = u.replace(/^https?:\/\/[^/]+/, '').split('?')[0].split('/').slice(0, 3).join('/'); by[k] = (by[k] || 0) + b; }
    console.log(JSON.stringify({ topFiles: readyFiles.slice(0, 25).map(([u, b]) => [u.replace(/^https?:\/\/[^/]+/, '').slice(0, 90), +(b / 1048576).toFixed(2)]) }));
    console.log(JSON.stringify({ byFolder: Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 20).map(([k, b]) => [k, +(b / 1048576).toFixed(2)]) })); }
  console.log(JSON.stringify({ summary: true, phone, mbBeforePlay: mbAtReady, mbTotal: +(bytes / 1048576).toFixed(2), heapMaxMB: heapMax, gcHeapMaxMB: gcMax, drawsMax }));
  page.close();
  process.exit(0);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
