#!/usr/bin/env node
// Hotel Week fix 3 (the owner, 2 Dec: one chase framing for every car, wagmi/carframe.js): a drive's car seen from the
// chase camera, shot after `secs` of the test assist's driving, with the car's body box, its boom and height and the
// share of the screen its body takes (projected), for each url given. One headless Chrome.
//   node tools/storyrun/hw-carcam.mjs --base http://127.0.0.1:6451 --out <dir> [--phone] name='<query>' ...
import { launch } from './hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const BASE = opt('base', 'http://127.0.0.1:6451'), OUT = path.resolve(opt('out', '.')), phone = a.includes('--phone'), SECS = +opt('secs', 14);
const jobs = a.filter((x) => /^[\w-]+=/.test(x)).map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; });
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await launch({ port: +opt('port', 9497) });
const ev = (js) => Promise.race([page.eval(js), sleep(8000).then(() => null)]).catch((e) => ({ err: String(e.message || e).slice(0, 160) }));
const PROBE = `(() => { const app = __NYC_APP, cm = app.controllerManager, c = cm.entities.car, cam = app.cameraSystem.camera; if (!c) return null;
  const b = c.body || {}; const V = cam.position.constructor; const h = c.heading || 0, cs = Math.cos(h), sn = Math.sin(h);
  const pts = []; for (const x of [-b.hx, b.hx]) for (const z of [b.z0, b.z1]) for (const y of [0, b.top]) { const wx = c.position.x + x * cs + z * sn, wz = c.position.z - x * sn + z * cs; const v = new V(wx, c.position.y + y, wz).project(cam); pts.push(v); }
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { mode: cm.activeMode, body: b, dist: c.chaseDistance, height: c.chaseHeight, fov: +cam.fov.toFixed(1), speed: +(c.speed || 0).toFixed(1),
    w: +((Math.max(...xs) - Math.min(...xs)) / 2).toFixed(3), top: +((1 - Math.max(...ys)) / 2).toFixed(3), bottom: +((1 - Math.min(...ys)) / 2).toFixed(3) }; })()`;
try {
  await page.phone(phone);
  for (const [name, q] of jobs) {
    await page.send('Page.navigate', { url: `${BASE}/?${q}` });
    for (let i = 0; i < 90; i++) { await sleep(1000); const r = await ev(`!!(window.WAGMI && WAGMI.ready) && __NYC_APP.controllerManager.activeMode === 'car'`); if (r === true) break; }
    await sleep(SECS * 1000);
    const p = await ev(PROBE); await page.shot(path.join(OUT, `fix3-carcam-${name}${phone ? '-phone' : ''}.png`));
    console.log(JSON.stringify({ name, phone, ...p }));
  }
} finally { page.close(); }
