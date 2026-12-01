#!/usr/bin/env node
// Hotel Week places crew: screenshots of the set rooms (tools/places/room-preview.html) on a desktop screen (1280x720)
// and an emulated phone held upright (393x852, touch, mobile), through headless Chrome over the DevTools protocol.
//   node tools/serve.mjs 8731 &   (the repository served)
//   node tools/places/shoot.mjs --port 8731 --out ../HotelWeek/shots [--rooms room-1412,hotel-lobby] [--q time=23:30&night=2]
//   CHROME=/path/to/chrome overrides the browser. Each shot: <out>/places-<room>[-<tag>].png (desktop), ...[-<tag>]-phone.png, and a line of
//   JSON per shot on stdout (the room's draw calls, triangles, the backend) for the STATUS file.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PORT = Number(arg('port', 8731)), OUT = path.resolve(arg('out', 'shots')), TAG = arg('tag', ''), Q = arg('q', '');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ROOMS = (arg('rooms', 'hotel-lobby,hotel-elevator,hotel-hallway-14,room-1412,reyes-market,noodle-counter,city-hall-rotunda,glass-house-reception,hospital-room,bakery,jake-kitchen,body-shop-booth,cold-storage-office')).split(',');
// each room's own scene when nothing else is asked: the day, the hour and the night the story first plays it at
// (HotelWeek/PLACES.md; the master prompt's section 8: each day its own light)
const SCENES = {
  'hotel-lobby': { day: 3, night: 3, time: '23:10', bar: 'low' }, 'hotel-elevator': { night: 1, time: '22:40' }, 'hotel-hallway-14': { night: 1, time: '22:42' },
  'room-1412': { day: 1, night: 1, time: '16:40' }, 'reyes-market': { day: 1, time: '17:40' }, 'noodle-counter': { day: 2, time: '10:30' },
  'city-hall-rotunda': { day: 3, time: '11:00' }, 'glass-house-reception': { day: 4, time: '19:05' }, 'hospital-room': { day: 3, time: '08:40' },
  bakery: { day: 4, time: '10:15' }, 'jake-kitchen': { day: 3, time: '19:30' }, 'body-shop-booth': { day: 6, time: '21:30' }, 'cold-storage-office': { day: 7, time: '16:30' },
};
const DEFAULTS = arg('defaults', '') ? JSON.parse(arg('defaults', '{}')) : (Q ? {} : SCENES);
const VIEWS = (arg('views', 'desktop,phone')).split(',');
const SIZES = { desktop: { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, phone: { width: 393, height: 852, deviceScaleFactor: 1, mobile: true } };
fs.mkdirSync(OUT, { recursive: true });

const dbg = 9300 + Math.floor(Math.random() * 500), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'places-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${dbg}`, `--user-data-dir=${prof}`, '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=metal', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null, seq = 0; const waiting = new Map();
async function connect() {
  for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json(); const pg = list.find((t) => t.type === 'page'); if (pg) return pg.webSocketDebuggerUrl; } catch {} await sleep(250); }
  throw new Error('no Chrome');
}
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; waiting.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const logs = [];
try {
  ws = new WebSocket(await connect());
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); } else if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.args.map((a) => a.value ?? a.description).join(' ')); else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
  await send('Page.enable'); await send('Runtime.enable');
  for (const room of ROOMS) for (const v of VIEWS) {
    const S = SIZES[v];
    await send('Emulation.setDeviceMetricsOverride', { ...S, screenWidth: S.width, screenHeight: S.height });
    await send('Emulation.setTouchEmulationEnabled', { enabled: S.mobile, maxTouchPoints: S.mobile ? 5 : 1 });
    const extra = new URLSearchParams(Q); for (const [k, val] of Object.entries(DEFAULTS[room] || {})) if (!extra.has(k)) extra.set(k, val);
    const url = `http://127.0.0.1:${PORT}/tools/places/room-preview.html?room=${room}${extra.toString() ? '&' + extra : ''}`;
    logs.length = 0;
    await send('Page.navigate', { url });
    let st = null; const t0 = Date.now();
    while (Date.now() - t0 < 90000) { await sleep(500); try { const r = await send('Runtime.evaluate', { expression: 'window.__ready ? JSON.stringify({ s: window.__stats || null, e: window.__error || null }) : ""', returnByValue: true }); if (r.result.value) { st = JSON.parse(r.result.value); break; } } catch {} }
    await sleep(300);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(OUT, `places-${room}${TAG ? '-' + TAG : ''}${v === 'desktop' ? '' : '-' + v}.png`);
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log(JSON.stringify({ room, view: v, tag: TAG || null, file, ...(st?.s || {}), error: st?.e ? st.e.split('\n')[0] : st ? null : 'timeout', console: logs.filter((l) => /error|warn|EXC|failed/i.test(l)).slice(0, 4) }));
  }
} catch (e) { console.error('[shoot]', e.message); process.exitCode = 1; } finally { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); await sleep(500); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
