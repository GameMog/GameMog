#!/usr/bin/env node
// Hotel Week places crew: a screenshot of the city itself (index.html?city=sf with the harness's ?cam, ?time, ?hud=0,
// ?freeze=1) on a desktop screen and an emulated phone, through headless Chrome over the DevTools protocol; for the
// Halcyon's exterior. Waits for the city's first frames (window.__NYC_APP) and then `--settle` seconds.
//   node tools/places/shoot-city.mjs --port 8731 --out ../HotelWeek/shots --name halcyon-night \
//     --q 'city=sf&nointro=1&time=midnight&cam=-875,1.7,180,201,10&camGround=1&hud=0&freeze=1'
// Prints a JSON line per shot: the landmark stats (window.NYC.landmarkStats, the Halcyon's draws and triangles), the
// renderer's draw calls and triangles that frame, the JS heap, and the console's errors.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PORT = Number(arg('port', 8731)), OUT = path.resolve(arg('out', 'shots')), NAME = arg('name', 'city'), Q = arg('q', 'city=sf'), SETTLE = Number(arg('settle', 12));
const VIEWS = (arg('views', 'desktop,phone')).split(',');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SIZES = { desktop: { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, phone: { width: 393, height: 852, deviceScaleFactor: 1, mobile: true } };
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const v of VIEWS) {
  const S = SIZES[v], dbg = 9800 + Math.floor(Math.random() * 150), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'places-city-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${dbg}`, `--user-data-dir=${prof}`, '--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let ws = null, seq = 0; const waiting = new Map(), logs = [];
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; waiting.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  try {
    let url = null; for (let i = 0; i < 60 && !url; i++) { try { const list = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json(); url = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!url) await sleep(250); }
    ws = new WebSocket(url); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); } else if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ')); else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { ...S, screenWidth: S.width, screenHeight: S.height });
    await send('Emulation.setTouchEmulationEnabled', { enabled: S.mobile, maxTouchPoints: S.mobile ? 5 : 1 });
    if (S.mobile) await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-F946B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?${Q}` });
    const t0 = Date.now(); let up = false;
    while (Date.now() - t0 < 240000) { await sleep(1000); try { const r = await send('Runtime.evaluate', { expression: '!!(window.__NYC_APP && window.NYC && window.NYC.landmarkStats)', returnByValue: true }); if (r.result.value) { up = true; break; } } catch {} }
    await sleep(SETTLE * 1000);
    const st = await send('Runtime.evaluate', { returnByValue: true, expression: `JSON.stringify({ halcyon: (window.NYC.landmarkStats || []).find((s) => s.slug === 'halcyon') || null, landmarks: (window.NYC.landmarkStats || []).length, draws: window.__NYC_APP?.renderer?.info?.render?.drawCalls ?? null, tris: window.__NYC_APP?.renderer?.info?.render?.triangles ?? null, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, phone: document.documentElement.classList.contains('mc-phone') })` });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(OUT, `places-${NAME}${v === 'desktop' ? '' : '-' + v}.png`);
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log(JSON.stringify({ view: v, file, up, ...JSON.parse(st.result.value || '{}'), console: logs.filter((l) => /^(error|warning)|EXC|halcyon|landmarks/i.test(l)).slice(0, 8) }));
  } catch (e) { console.error('[shoot-city]', v, e.message); process.exitCode = 1; } finally { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); await sleep(500); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
}
