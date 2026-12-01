#!/usr/bin/env node
// Hotel Week's cars in the game: a ride step started straight away (?step=), screenshots of the car on the SF street as it
// pulls up and in each of the ride's views (V), desktop 1280x720 or --phone 393x852. One headless Chrome.
//   node tools/storyrun/hw-cars-ingame.mjs --base http://127.0.0.1:6431 --mission M01 --step ride1 --name waymo --out <dir> [--phone]
import { launch } from './hw-probe.mjs';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6431'), OUT = path.resolve(opt('out', '.')), phone = flag('phone'), NAME = opt('name', 'car');
const M = opt('mission', 'M01'), STEP = opt('step', 'ride1'), WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(), log = (o) => console.log(JSON.stringify({ t: Math.round((Date.now() - T0) / 1000), ...o }));
const page = await launch({ port: +opt('port', 9482) });
const errs = [];
page.on((m) => { if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 240)); if (m.method === 'Runtime.consoleAPICalled' && /warn|error/.test(m.params.type)) { const s = m.params.args.map((x) => x.value ?? x.description ?? '').join(' '); if (/hotel|robotaxi|storyrun/.test(s)) errs.push(s.slice(0, 240)); } });
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => ({ err: 'timeout' }))]).catch((e) => ({ err: String(e.message || e).slice(0, 200) }));
async function key(code) { const k = { code, key: code.slice(3).toLowerCase(), windowsVirtualKeyCode: code.charCodeAt(3) }; await page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...k, text: k.key }); await sleep(60); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); }
let n = 0;
async function shot(what) { const f = path.join(OUT, `${NAME}-${String(++n).padStart(2, '0')}-${what}${phone ? '-phone' : ''}.png`); try { await page.shot(f); log({ shot: path.basename(f) }); } catch (e) { log({ shotErr: String(e) }); } }
const STATE = `(() => { const W = window.WAGMI; if (!W || !W.ready) return { ready: false }; const s = W.ride; let car = null;
  try { const sc = window.__NYC_APP?.scene; sc && sc.traverse((o) => { if (!car && /^hotel-car-/.test(o.name || '')) car = o.name + ' ' + JSON.stringify(o.userData.hotel || {}); }); } catch {}
  return { ready: true, mission: W.mission?.id, riding: document.body.classList.contains('hw-riding'), car, draws: window.__NYC_APP?.renderer?.info?.render?.drawCalls }; })()`;
try {
  await page.phone(phone);
  await page.send('Page.navigate', { url: `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=${M}&step=${STEP}` });
  let st = null, phase0 = null, t = 0;
  let carT = 0;
  for (; t < 240; t++) {
    await sleep(1000); st = await ev(STATE);
    if (st?.car && !carT) { carT = t; log({ car: st.car }); }
    if (carT && t - carT === 3 && !st?.riding) await shot('pullup');
    if (st?.riding) break;
  }
  log({ state: st, waited: t });
  await sleep(5000); await shot('view0');
  for (let v = 1; v < 4; v++) { await key('KeyV'); await sleep(4500); await shot('view' + v); }
  log({ final: await ev(STATE), errs: errs.slice(0, 12) });
} finally { page.close(); }
