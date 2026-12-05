#!/usr/bin/env node
// Hotel Week: each mission of the local world run on its own by the engine's test drive (?autopilot: calls answered,
// the first choice taken, scenes skipped after a second, the explore's needed things looked at, the robotaxi's long way
// skipped), to see whether it runs to completion and, when not, where it stops and why.
//   node tools/storyrun/hw-missions.mjs --base http://127.0.0.1:6420 --missions M03,M04 [--secs 600] [--port 9474] [--out dir]
// Prints one JSON line a mission: { mission, result: passed | failed | stuck | timeout, secs, step, steps, log, errors }.
import { launch } from './hw-probe.mjs';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const BASE = opt('base', 'http://127.0.0.1:6420'), SECS = +opt('secs', 600), OUT = opt('out', null);
const LIST = opt('missions', 'M03,M04,N2,M05,M06,N3,M07,M08,N4,M09,M10,N5,M11,M12,N6,M13,M14,N7').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await launch({ port: +opt('port', 9474) });
await page.phone(false);
let errs = [];
page.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') errs.push('exception ' + String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 240));
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) { const s = m.params.args.map((x) => x.value ?? x.description ?? '').join(' '); if (!/GPUValidation|WGSL|Invalid (RenderPipeline|CommandBuffer|ShaderModule)|structures must have|iridescence/.test(s)) errs.push(m.params.type + ' ' + s.slice(0, 240)); }
});
const within = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
const ev = (js) => within(page.eval(js), 10000).catch((e) => ({ err: String(e.message || e).slice(0, 160) }));
await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(1500);
for (const mid of LIST) {
  errs = [];
  await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); })()`);
  await page.send('Page.navigate', { url: `${BASE}/?city=sf&pack=${opt('world', '/tools/storyrun/test-packs/hotel-week/world.json')}&nogate${opt('extra', '')}&mission=${mid}&autopilot=1&skipscenes=1&missionsecs=${SECS}&autocard=1` });
  const t0 = Date.now(); let last = null, result = 'timeout', steps = new Set(), lastChange = Date.now(), lastKey = '';
  while (Date.now() - t0 < (SECS + 60) * 1000) {
    await sleep(2000);
    const s = await ev(`(() => { const W = window.WAGMI; if (!W || !W.ready || !W.mission || W.mission.id !== ${JSON.stringify(mid)}) return { ready: !!(W && W.ready) }; const r = W.mission.run ? W.mission.run() : null;
      let done = []; try { done = JSON.parse(localStorage.getItem('mc.pack.hotel-week.v1') || '{}').done || []; } catch {}
      const tx = document.body.innerText, k = tx.indexOf('MISSION FAILED'); return { r, done, fail: k >= 0 ? tx.slice(k, k + 260).replace(/\\s+/g, ' ') : null }; })()`);
    if (!s || s.err || !s.r) continue;
    last = s.r; steps.add(`${s.r.i}:${s.r.type}`);
    const key = `${s.r.i}:${s.r.type}:${JSON.stringify((s.r.log || []).slice(-3))}:${(s.r.me || []).map((v) => Math.round(v / 5)).join(',')}`; // (moving, or saying, is not stuck)
    if (key !== lastKey) { lastKey = key; lastChange = Date.now(); }
    if (s.done.includes(mid)) { result = 'passed'; break; }
    if (!s.r.ok) { result = s.fail ? 'failed' : 'ended'; last.fail = s.fail; if (!s.fail) { await sleep(3000); const d2 = await ev(`JSON.parse(localStorage.getItem('mc.pack.hotel-week.v1') || '{}').done || []`); if (Array.isArray(d2) && d2.includes(mid)) result = 'passed'; } break; }
    if (Date.now() - lastChange > 150000) { result = 'stuck'; break; }
  }
  if (OUT) await page.shot(path.join(OUT, `missions-${mid}-${result}.png`)).catch(() => {});
  console.log(JSON.stringify({ mission: mid, result, secs: Math.round((Date.now() - t0) / 1000), step: last && `${last.i}/${last.n} ${last.type} ${last.id}`, fail: last?.fail || null, steps: steps.size,
    log: (last?.log || []).slice(-4).map((x) => JSON.stringify(x).slice(0, 140)), errors: [...new Set(errs)].slice(0, 8) }));
}
page.close();
process.exit(0);
