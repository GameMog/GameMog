#!/usr/bin/env node
// Hotel Week fix 3: Mission 10's bridge-lot sequence played from a step (default the `bridge` Waymo leg, the drive played
// by the test assist), logging where the player is against the lot under the Golden Gate at every step and shooting each
// beat: the lot cutscene, the seawall search, the shot, the walk. One headless Chrome.
//   node tools/storyrun/hw-m10.mjs --base http://127.0.0.1:6451 [--step bridge] [--phone] [--out <dir>] [--secs 420]
import { launch } from './hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const BASE = opt('base', 'http://127.0.0.1:6451'), OUT = path.resolve(opt('out', '.')), phone = a.includes('--phone'), STEP = opt('step', 'bridge'), SECS = +opt('secs', 420), EXTRA = opt('q', '');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await launch({ port: +opt('port', 9491) });
const ev = (js) => Promise.race([page.eval(js), sleep(8000).then(() => null)]).catch((e) => ({ err: String(e.message || e).slice(0, 160) }));
const errs = []; page.on((m) => { if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || '').slice(0, 200)); });
const ST = `(() => { const W = window.WAGMI; if (!W || !W.ready) return null; const r = W.mission?.run?.(); const e = __NYC_APP.controllerManager.getActiveEntity(); const L = W.hwLots && W.hwLots['bridge-lot'];
  const lot = L ? (L.origin || L.waymo || null) : null; const p = e ? e.position : null;
  return { i: r && r.i, id: r && r.id, type: r && r.type, mode: __NYC_APP.controllerManager.activeMode, p: p && [Math.round(p.x), Math.round(p.z)], lotKeys: L ? Object.keys(L).slice(0, 12) : null,
    dLot: p ? Math.round(Math.hypot(p.x + 6585, p.z + 2392)) : null, sub: (document.querySelector('#wg .wg-line')?.textContent || '').slice(0, 80), log: (r?.log || []).filter((x) => /offroad|robotaxi|lot|place/.test(String(x[0]))).slice(-4) }; })()`;
try {
  await page.phone(phone);
  await page.send('Page.navigate', { url: `${BASE}/?city=sf&pack=/tools/storyrun/test-packs/hotel-week/world.json&nogate&mission=M10${STEP === "start" ? "" : `&step=${STEP}`}&driveassist=600&autopilot${EXTRA}` });
  let last = '', n = 0, lastShot = 0; const t0 = Date.now(), EVERY = +opt('every', 0);
  while (Date.now() - t0 < SECS * 1000) {
    await sleep(1500); const s = await ev(ST); if (!s) continue;
    const key = `${s.i}:${s.id}`;
    if (key === last && EVERY && Date.now() - lastShot > EVERY * 1000) { lastShot = Date.now(); console.log(JSON.stringify({ t: Math.round((Date.now() - t0) / 1000), still: true, ...s })); await page.shot(path.join(OUT, `m10-${String(++n).padStart(2, '0')}-${s.id}-still${phone ? '-phone' : ''}.png`)); }
    if (key !== last) { last = key; lastShot = Date.now(); console.log(JSON.stringify({ t: Math.round((Date.now() - t0) / 1000), ...s })); if (['cutscene', 'search', 'walk', 'npc'].includes(s.type) || n === 0) { await sleep(s.type === 'cutscene' ? 2500 : 1200); await page.shot(path.join(OUT, `m10-${String(++n).padStart(2, '0')}-${s.id}${phone ? '-phone' : ''}.png`)); } }
    if (s.id === 's25-set' || (s.i != null && s.i >= 26)) break;
  }
  console.log(JSON.stringify({ end: await ev(ST), errs: errs.slice(0, 5) }));
} finally { page.close(); }
