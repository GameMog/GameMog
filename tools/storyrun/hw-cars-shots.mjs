#!/usr/bin/env node
// Hotel Week's car previews: each car in wagmi/storyrun/vehicles/hotel-cars-studio.html (the game's three.js, WebGPU,
// the SF city's lofted bodies), one headless Chrome, one view after another; prints each view's checks.
//   node tools/storyrun/hw-cars-shots.mjs --base http://127.0.0.1:6431 --out <dir> --shots doug-interceptor:front,waymo:rear-seat:phone ...
//   (a shot is <car>:<view>[:phone][:siren][:lod1]; the file is <out>/<car>-<view>[-phone][-siren][-lod1].png)
import { launch } from './hw-probe.mjs';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const BASE = opt('base', 'http://127.0.0.1:6431'), OUT = path.resolve(opt('out', '.')); mkdirSync(OUT, { recursive: true });
const shots = opt('shots', 'doug-interceptor:front,waymo:front').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await launch({ port: +opt('port', 9481) });
try {
  for (const s of shots) {
    const [car, view, ...fl] = s.split(':'); const hide = (fl.find((f) => f.startsWith('hide=')) || '').slice(5); const phone = fl.includes('phone'), siren = fl.includes('siren'), lod = (fl.find((f) => /^lod\d$/.test(f)) || 'lod0').slice(3);
    await page.phone(phone);
    if (!phone) { await page.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await page.send('Emulation.setEmitTouchEventsForMouse', { enabled: false }); await page.send('Network.setUserAgentOverride', { userAgent: '' }).catch(() => {}); }
    if (!phone) await page.send('Emulation.setDeviceMetricsOverride', { width: +opt('w', 1280), height: +opt('h', 720), deviceScaleFactor: 1, mobile: false });
    await page.send('Page.navigate', { url: `${BASE}/wagmi/storyrun/vehicles/hotel-cars-studio.html?car=${car}&view=${view}&lod=${lod}${siren ? '&siren=1' : ''}${phone ? '&cars=phone' : ''}&clean=1${hide ? '&hide=' + hide : ''}` });
    let st = null;
    for (let i = 0; i < 120; i++) { await sleep(500); st = await page.eval('window.__studio').catch(() => null); if (st && st.state !== 'loading') break; }
    const f = path.join(OUT, `${car}-${view}${hide ? '-no' + hide.replace(/,/g, '+') : ''}${phone ? '-phone' : ''}${siren ? '-siren' : ''}${lod !== '0' ? '-lod' + lod : ''}.png`);
    await page.shot(f);
    console.log(JSON.stringify({ shot: path.basename(f), ...(st || { state: 'timeout' }) }));
  }
} finally { page.close(); }
