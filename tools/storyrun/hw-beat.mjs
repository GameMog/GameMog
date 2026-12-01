#!/usr/bin/env node
// Hotel Week: one story beat's screenshot, straight from a step (?mission=&step=), for a crew's before/after frames.
// One headless Chrome, closed at the end. Waits for the world, then for the step, then (optionally) for a subtitle that
// contains --sub, and shoots --wait ms later; --shots takes more frames at later subtitles ("a|b|c").
//   node tools/storyrun/hw-beat.mjs --base http://127.0.0.1:6433 --mission M02 --step aisle --name q1-places-06 \
//        [--sub 'Twelve years'] [--wait 1200] [--after 6000] [--phone] [--out <dir>] [--eval '<js once the step is on>']
// Prints JSON lines: the step reached, each shot, draws/tris at the shot, the page's errors.
import { launch } from './hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6433'), OUT = path.resolve(opt('out', '.')), phone = flag('phone'), NAME = opt('name', 'beat');
const M = opt('mission', 'M02'), STEP = opt('step', null), WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const SUBS = (opt('sub', '') || '').split('|').filter(Boolean), WAIT = +opt('wait', 1200), AFTER = +opt('after', 5000), EVAL = opt('eval', null), EXTRA = opt('q', '');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(), log = (o) => console.log(JSON.stringify({ t: Math.round((Date.now() - T0) / 1000), ...o }));
const page = await launch({ port: +opt('port', 9483) });
const errs = [];
page.on((m) => { if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 240)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 240)); });
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => ({ err: 'timeout' }))]).catch((e) => ({ err: String(e.message || e).slice(0, 200) }));
const STATE = `(() => { const W = window.WAGMI; if (!W || !W.ready) return { ready: false }; const r = W.mission && W.mission.run ? W.mission.run() : null;
  const s = document.querySelector('#wg .wg-sub:not(.hide)'); let st = null; try { st = __NYC_APP.debug.stats(); } catch {}
  return { ready: true, mission: W.mission && W.mission.id, i: r && r.i, id: r && r.id, type: r && r.type, sub: s ? s.textContent.trim().slice(0, 140) : '', draws: st && st.calls, tris: st && st.triangles }; })()`;
let n = 0;
async function shot(tag) { const f = path.join(OUT, `${NAME}${tag ? '-' + tag : ''}${phone ? '-phone' : ''}.png`); const st = await ev(STATE); try { await page.shot(f); log({ shot: path.basename(f), sub: st.sub, draws: st.draws, tris: st.tris }); } catch (e) { log({ shotErr: String(e) }); } n++; }
try {
  await page.phone(phone);
  await page.send('Page.navigate', { url: `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=${M}${STEP ? `&step=${STEP}` : ''}${EXTRA}` });
  let st = null, t = 0;
  for (; t < 300; t++) { await sleep(1000); st = await ev(STATE); if (st && st.ready && st.mission === M && (!STEP || st.id === STEP)) break; }
  log({ reached: st, waited: t });
  if (EVAL) log({ eval: await ev(EVAL) });
  // (--every ms --count n: frames through a long step first (a ride), named -tNN)
  const EVERY = +opt('every', 0), COUNT = +opt('count', 0);
  for (let k = 0; EVERY && k < COUNT; k++) { await sleep(EVERY); const st2 = await ev(STATE); if (st2.sub && SUBS.length && SUBS.some((q) => st2.sub.toLowerCase().includes(q.toLowerCase()))) break; await shot('t' + String(k + 1).padStart(2, '0')); }
  if (!SUBS.length && !EVERY) { await sleep(AFTER); await shot(''); }
  for (let k = 0; k < SUBS.length; k++) {
    let ok = false; for (let u = 0, U = +opt("subsecs", 90) * 4; u < U; u++) { st = await ev(STATE); if (st.sub && st.sub.toLowerCase().includes(SUBS[k].toLowerCase())) { ok = true; break; } await sleep(250); }
    if (!ok) log({ subMissing: SUBS[k], last: st && st.sub });
    await sleep(WAIT); await shot(SUBS.length > 1 ? String(k + 1) : '');
  }
  log({ errs: errs.slice(0, 10) });
} finally { page.close(); }
