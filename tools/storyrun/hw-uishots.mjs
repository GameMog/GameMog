#!/usr/bin/env node
// Hotel Week: a step's picture, jumped to (?mission=&step=), on a desktop's 1280x720 or the emulated phone's 393x852
// (hw-probe.mjs launch), with a report of what the HUD shows then (the words over the picture, the locomotion controls,
// the skip prompt, the countdown pill, the explore rings): the UI crew's before/after shots without a whole playthrough.
//   node tools/storyrun/hw-uishots.mjs --base http://127.0.0.1:6434 [--phone] --out <dir> --prefix q1-ui-audio-before
//        --at 'M01:leadership:14:02-video-call,M01:s3-explore:9:03-room-1412' [--port 9474] [--world <path>]
// Each --at item is mission:step:seconds after the step starts:name[:extra url params]. Prints a JSON line per shot.
import { launch } from './hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const phone = a.includes('--phone'), BASE = opt('base', 'http://127.0.0.1:6434'), OUT = path.resolve(opt('out', '.')), PREFIX = opt('prefix', 'shot');
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await launch({ port: +opt('port', 9474) });
// (a watchdog: a page that stops answering (a GPU stall, a crash) never holds the run; Chrome closed with it)
const DOG = setTimeout(() => { console.log(JSON.stringify({ watchdog: true })); page.close(); setTimeout(() => process.exit(3), 1500); }, +opt('max', 400) * 1000);
await page.phone(phone);
// (a page that asks before it is left: answered, so the next jump never waits on it)
page.on((m) => { if (m.method === 'Page.javascriptDialogOpening') page.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => ({ err: 'timeout' }))]).catch((e) => ({ err: String(e.message || e).slice(0, 200) }));
// what is drawn: each element of interest that is rendered (display, visibility, opacity > .05) and on screen, with its box
export const REPORT = `(() => {
  const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; o *= +cs.opacity; } return o > 0.05; };
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const q = (sel) => [...document.querySelectorAll(sel)].filter(vis).map((e) => ({ sel, box: box(e), text: (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 90), display: getComputedStyle(e).display }));
  const W = window.WAGMI, r = W && W.mission && W.mission.run ? W.mission.run() : null;
  return { step: r && r.id, type: r && r.type, cine: document.body.classList.contains('wg-cine'), riding: document.body.classList.contains('hw-riding'), phone: document.documentElement.classList.contains('mc-phone'),
    loco: [...q('#touch-controls'), ...q('#wg-touch .wgt.on'), ...q('.touch-look-hint')],
    locoDisplay: ['#touch-controls', '#wg-touch'].map((s) => { const e = document.querySelector(s); return [s, e ? getComputedStyle(e).display : null]; }),
    skip: q('#wg .wg-skip.on'), chip: q('#hw-phone .chip.on'), sub: q('#wg .wg-sub:not(.hide)'), obj: q('#wg .wg-obj:not(.hide)'),
    words: [...q('#wg .wg-dm.on'), ...q('#wg .wg-help.on'), ...q('#wg-juice .on, .wj-alert.on'), ...q('#wg .wg-track'), ...q('#hw-phone .toast.on'), ...q('#wg .wg-rot.on'), ...q('#hw-phone .sheet.on .ln'), ...q('.hw-explore-chip'), ...q('.hw-explore-prompt')],
    sheet: q('#hw-phone .sheet.on .acts button').map((x) => x.text), rings: q('.hw-explore .hw-ring').map((x) => [x.box, x.text]),
    tool: q('.hud-top-right, #hud-toolbar, .hud .tools').map((x) => x.box) };
})()`;
for (const item of opt('at', '').split(',').filter(Boolean)) {
  // (a fifth field: more url params for that shot, e.g. 'driveassist=600' (hwsr ui-driving-3))
  const [mid, step, secs, name, extra] = item.split(':');
  const url = `${BASE}/?city=sf&pack=${WORLD}&nogate${mid !== 'OPEN' ? `&mission=${mid}&step=${step}` : ''}&autoanswer=1${extra ? `&${extra}` : ''}`;
  await Promise.race([page.send('Page.navigate', { url }), sleep(15000)]).catch(() => {});
  const t0 = Date.now(); let at = 0;
  while (Date.now() - t0 < 100000) {
    await sleep(700);
    const s = await ev(`(() => { const W = window.WAGMI; const r = W && W.mission && W.mission.run ? W.mission.run() : null; return { ready: !!(W && W.ready), id: r && r.id, m: W && W.mission && W.mission.id }; })()`);
    if (s && s.ready && (mid === 'OPEN' || s.id === step)) { if (!at) at = Date.now(); if (Date.now() - at > +secs * 1000) break; }
  }
  const f = path.join(OUT, `${PREFIX}-${name}${phone ? '-phone' : ''}.png`);
  const rep = await ev(REPORT);
  try { await Promise.race([page.shot(f), sleep(20000).then(() => { throw new Error('shot timeout'); })]); } catch (e) { console.log(JSON.stringify({ shotErr: String(e) })); }
  console.log(JSON.stringify({ shot: path.basename(f), reached: !!at, ...rep }));
}
clearTimeout(DOG);
page.close();
setTimeout(() => process.exit(0), 1500);
