#!/usr/bin/env node
// Hotel Week's beat camera (the quality loop's re-shoot): each story beat of the slice jumped to with ?mission=&step=,
// held until the runner is on the beat's shot (runner.js W.shotNow) at the beat's time into it, the fade gone and the
// subtitle fully in, then shot. The same beats, steps, shots and times on the computer (1280x720) and on the phone
// (393x852, touch, a phone's user agent), so a pair is the same moment (the polish sheet's phone 06 and 08 were one
// close-up, its desktop 06 and 13 caught mid-fade). One headless Chrome, closed at the end.
//   node tools/storyrun/hw-beats.mjs --base http://127.0.0.1:6432 [--only 01,06] [--phone|--both] [--out <dir>] [--prefix q1]
// The campaign's later slices (hw-sets.mjs, s2..s6: 12-16 named beats each, the drives played by the test assist and seen
// in the chase camera): --set <tag> shoots that set instead of the opening's beats (prefix <tag>r0 unless given);
// --sheet also files <prefix>-sheet-desktop.png / -phone.png, the shots labelled on one page (no second Chrome; with
// --only, the set's other beats come from the files already there, labelled from --prior <earlier beats log>);
// --learn <slice log.jsonl>[,<phone log>] (no Chrome) writes the set's clocks into hw-beats-clocks.json from a full run
// of its units (hw-slice.mjs --set <tag>): each beat's clock is the run's clock at the start of its jump step
// (hw-sets-clocks.json, under the set's tag).
//   node tools/storyrun/hw-beats.mjs --set s2 --both --sheet --out ../HotelWeek/shots --base http://127.0.0.1:6432
//   node tools/storyrun/hw-beats.mjs --set s2 --learn ../HotelWeek/shots/s2r0-slice-desktop.jsonl
import { launch } from './hw-probe.mjs';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { setOf, learnClocks } from './hw-sets.mjs';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const SET = opt('set', null);
const BASE = opt('base', 'http://127.0.0.1:6432'), OUT = path.resolve(opt('out', '.')), PREFIX = opt('prefix', SET ? `${SET}r0` : 'beat');
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const ONLY = opt('only', null)?.split(',');
const PROFILES = flag('both') ? [false, true] : [flag('phone')];
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (o) => console.log(JSON.stringify(o));

// a beat: where it starts (mission, step), the shot it is shot on (a cutscene's step and shot index, `secs` into it),
// or a page test (`when`) for a step that is played, not watched; `extra` url params
export const BEATS = [
  { n: '01', name: 'aerial', opening: true, step: 'opening', si: 0, secs: 4.5 },
  // (Det. Doug's name card at the noodle counter: the Fold's fold-03 moment, round 2)
  { n: '01b', name: 'doug-card', opening: true, step: 'opening', si: 4, secs: 2.2 },
  { n: '02', name: 'video-call', m: 'M01', jump: 'leadership', when: `WAGMI.mission?.run?.()?.type === 'vcall'`, wait: 16 },
  // (hwfix2, 1 Dec: the look round Room 1412 is cut (owner); the room is the call's own, built as Dana's call rings)
  { n: '03', name: 'room-1412', m: 'M01', jump: 's3-call', when: `WAGMI.mission?.run?.()?.type === 'call' && WAGMI.hwInSet?.()`, wait: 1.2 },
  // (Dana's video call in the room: answered by the test drive's autopilot)
  { n: '04', name: 'dana-call', m: 'M01', jump: 's3-call', extra: '&autopilot', when: `WAGMI.mission?.run?.()?.type === 'call' && /DANA/i.test(document.querySelector('#wg .wg-line')?.textContent || '')`, wait: 1.5, answer: true },
  { n: '05', name: 'waymo-ride', m: 'M01', jump: 'ride1', span: 20, when: `/Marcus/i.test(document.querySelector('#wg .wg-dm.on')?.textContent || '')`, wait: 1.2 },
  { n: '06', name: 'reyes-market', m: 'M02', jump: 'aisle', step: 'aisle', si: 1, secs: 1.6 },
  { n: '07', name: 'robbery', m: 'M02', jump: 'robbery', step: 'robbery', si: 1, secs: 1.6 },
  { n: '08', name: 'victor', m: 'M02', jump: 'towel', step: 'towel', si: 1, secs: 1.6 },
  { n: '09', name: 'doug-arrives', m: 'M02', jump: 'doug', step: 'doug', si: 0, secs: 2.2 },
  // (round 2: the moment the favour is taken on, "Carry the recorder out to Doug's car": its insert, hotelweek.js)
  { n: '10', name: 'recorder-favor', m: 'M02', jump: 'recorder', step: 'recorder', si: 0, secs: 1.5 },
  { n: '11', name: 'doug-interceptor', m: 'M02', jump: 'circle', span: 20, when: `/You see that guy/.test(document.querySelector('#wg .wg-line')?.textContent || '')`, wait: 1.2 },
  { n: '12', name: 'dana-door', m: 'M02', jump: 's17-set', step: 'door', si: 1, secs: 1.6 },
  { n: '13', name: 'night-ritual', m: 'N1', jump: null, when: `/Fourteen[-\\u2011]twelve/.test(document.querySelector('#wg .wg-line')?.textContent || '')`, wait: 0.8 },
  { n: '14', name: 'night-window', m: 'N1', jump: null, when: `(WAGMI.mission?.run?.()?.log || []).some((x) => x[0] === 'time')`, wait: 6 },
];

// (round 2: each beat at the clock the full run had reached there (hw-slice.mjs logs it at every beat; the slice run of
// 30 Nov, round 2: the clock at the start of each beat's step, tools/storyrun/hw-beats-clocks.json), passed as ?clock= to the jump (runner.js replays the countdown
// and time steps before the jump and puts the clock there); the shot's own HUD clock asserted against it)
// (the opening's clocks in hw-beats-clocks.json, flat by beat; the later slices' in hw-sets-clocks.json, by set tag)
const CLOCKS_FILE = new URL(SET ? './hw-sets-clocks.json' : './hw-beats-clocks.json', import.meta.url);
const CLOCKS = (() => { try { return JSON.parse(readFileSync(CLOCKS_FILE, 'utf8')); } catch { return {}; } })();
// (a set's clocks under its tag: the full run's (--learn), else the beat's own from the campaign's scene clocks)
const clockOf = (b) => (SET ? (CLOCKS[SET] && CLOCKS[SET][b.n]) || b.clock : CLOCKS[b.n]) || null;
const SHOOT = SET ? setOf(SET).beats : BEATS;
const EXTRA = opt('extra', '');
// (--dextra: url params for the computer's shots only, e.g. '&gfx=high': headless Chrome's Auto settles on the low tier
// (no sun shadows) under a busy Mac, where a desktop player's Auto is high)
const DEXTRA = opt('dextra', '');
let PHONE_NOW = false;
const url = (b) => `${BASE}/?city=sf&pack=${WORLD}&nogate${b.opening ? '&opening=1' : `&mission=${b.m}${b.jump ? `&step=${b.jump}` : ''}`}${b.drive ? `&driveassist=${b.drive}` : ''}${b.extra || ''}${EXTRA}${PHONE_NOW ? '' : DEXTRA}${!b.opening && b.jump && clockOf(b) ? `&clock=${encodeURIComponent(clockOf(b))}` : ''}`;
const HUDCLOCK = `(() => { const C = window.WAGMI && WAGMI.hwClock; if (!C) return null; const { day, hour } = C.dayHour(); const h = Math.floor(hour), m = Math.floor((hour - h) * 60); return 'D' + day + ' ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); })()`;
const mins = (c) => { const m = /D(\d) (\d\d):(\d\d)/.exec(c || ''); return m ? (+m[1] * 24 + +m[2]) * 60 + +m[3] : null; };
const clockFails = [];
// (the fade gone, the subtitle in at full opacity if one is up)
const SETTLED = `(() => { const f = document.querySelector('#wg .wg-fade'); const fo = f ? +getComputedStyle(f).opacity : 0;
  const l = document.querySelector('#wg .wg-line'); let lo = 1; if (l && !l.classList.contains('hide')) { lo = 1; for (let e = l; e && e.nodeType === 1; e = e.parentElement) lo *= +getComputedStyle(e).opacity; }
  return fo < 0.02 && lo > 0.98; })()`;

import { CHECK, FRAME } from './hw-check.mjs';

if (opt('learn', null)) {
  if (!SET) { console.error('--learn needs --set <tag>'); process.exit(2); }
  const { out, miss } = learnClocks(SHOOT, opt('learn').split(',').map((f) => readFileSync(f, 'utf8')));
  // (a jump with no step seen in the run keeps its campaign clock; a step the run never reached is reported)
  CLOCKS[SET] = { ...(CLOCKS[SET] || {}), ...out };
  writeFileSync(CLOCKS_FILE, JSON.stringify(CLOCKS, null, 1) + '\n');
  log({ learned: SET, clocks: out, notSeen: miss });
  process.exit(0);
}

const page = await launch({ port: +opt('port', 9472) });
// (--pen: a phone whose S Pen is the primary pointer, the Galaxy Z Fold 5's case: pointer fine, any-pointer coarse)
const PEN = flag('pen');
let FAILS = 0, PRIOR_FAILS = 0; const UNKNOWN = [];
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => null)]).catch(() => null);
const errs = [];
page.on((m) => { if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 200)); });
for (const phone of PROFILES) {
  PHONE_NOW = phone;
  await page.phone(phone);
  if (phone && PEN) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'fine' }, { name: 'any-pointer', value: 'coarse' }, { name: 'hover', value: 'hover' }] }).catch((e) => log({ penErr: String(e) }));
  const filed = [];
  for (const b of SHOOT) {
    if (ONLY && !ONLY.includes(b.n)) continue;
    await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(800);
    await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); try { sessionStorage.setItem('wg.rotate.off', '1'); } catch {} })()`);
    await page.send('Page.navigate', { url: url(b) });
    const t0 = Date.now(); let ok = false, hit = 0;
    while (Date.now() - t0 < 180000) {
      await sleep(250);
      if (b.answer) { const r = await ev(`(() => { const y = document.querySelector('.wg-fold.ring .btn.yes, .wg-caller.ring'); if (!y) return null; const q = y.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; })()`); if (r) { if (phone) await page.tap(r[0], r[1]); else { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e', text: 'e', windowsVirtualKeyCode: 69 }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e', windowsVirtualKeyCode: 69 }); } } }
      if (b.step) {
        const s = await ev(`(() => { const S = window.WAGMI && WAGMI.shotNow; if (!S) return null; const n = WAGMI.clock ? WAGMI.clock.now() : performance.now(); return { step: S.step, si: S.si, k: (n - S.at) / 1000 }; })()`);
        if (s && s.step === b.step && s.si === b.si && s.k >= b.secs) { if (b.nosettle || (await ev(SETTLED))) { ok = true; break; } }
        if (s && s.step === b.step && s.si > b.si) { log({ beat: b.n, missed: s }); break; }
      } else if (await ev(b.when)) { if (!hit) hit = Date.now(); if (Date.now() - hit > (b.wait || 0) * 1000 && (b.nosettle || (await ev(SETTLED)))) { ok = true; break; } }
    }
    // (--probe: the people's heads and the lens where the shot is taken, to write a lens from)
    if (flag('probe')) log({ beat: b.n, probe: await ev(`(() => { const W = WAGMI, r = (v) => v && v.map((x) => +x.toFixed(2)); const o = {}; for (const n of ${JSON.stringify(opt('probe', '') .split(',').filter(Boolean))}) o[n] = r(W.hwPoint && W.hwPoint({ rel: n })); o.cam = r(W.director?.camera?.pos || null); o.D = W.shotNow; o.lens = (() => { const c = __NYC_APP.cameraSystem.camera; return { pos: r(c.position.toArray()), fov: +c.fov.toFixed(1) }; })(); return o; })()`) });
    if (opt('eval', null)) log({ beat: b.n, eval: await ev(opt('eval')) });
    if (!ok) log({ beat: b.n, why: await ev(`(() => { const r = WAGMI.mission?.run?.(); return { run: r && { i: r.i, type: r.type, id: r.id, cut: r.cut, log: r.log.slice(-3) }, shotNow: WAGMI.shotNow, cine: document.body.className, settled: ${SETTLED}, when: ${b.when || 'null'} }; })()`) });
    const f = path.join(OUT, `${PREFIX}-${b.n}-${b.name}${phone ? (PEN ? '-pen' : '-phone') : ''}.png`);
    const problems = (await ev(CHECK)) || ['check did not answer'];
    // (round 3: the framing assert, on the frame as it is shot)
    const fr = await ev(FRAME); if (fr?.problems?.length) problems.push(...fr.problems);
    // (hws2q2 cinema: a beat that watches something (06's side door: `watch: { area }`) fails when the thing's bounds are
    // off the picture, outside its middle 80%, or smaller than `area` of it; hotelweek.js W.hwWatchFrame)
    let wf = null;
    if (b.watch) { wf = await ev(`WAGMI.hwWatchFrame ? WAGMI.hwWatchFrame() : null`);
      if (!wf || wf.error) problems.push(`watch: no watched mark on the picture (${wf?.error || 'none'})`);
      else { if (!wf.onScreen) problems.push(`watch: the watched door's bounds are off the picture ${JSON.stringify(wf.box)}`);
        else if (!wf.inBand) problems.push(`watch: the watched door outside the middle 80% ${JSON.stringify(wf.box)}`);
        if (b.watch.area && wf.area < b.watch.area) problems.push(`watch: the watched door is ${(wf.area * 100).toFixed(1)}% of the picture (under ${b.watch.area * 100}%)`); } }
    // (hws2q1: a beat not reached, or with any framing or UI problem, is not ok, and the run exits non-zero; s2r0's 08-14
    // logged their problems and still said ok: true)
    if (problems.length || !ok) FAILS++;
    await page.shot(f);
    // (the table holds the clock as the full run began the beat's step; the beat itself is a few game minutes into it,
    // in both: at the step's start or up to 6 minutes after it; a ride's beat (span) as far into its drive as the drive takes)
    const clock = await ev(HUDCLOCK), want = clockOf(b), off = want && clock ? mins(clock) - mins(want) : null;
    if (want && (off == null || off < -2 || off > (b.span || 6))) clockFails.push({ beat: b.n, phone, clock, want });
    log({ beat: b.n, phone, ok: ok && !problems.length, reached: ok, secs: Math.round((Date.now() - t0) / 1000), clock, want, shot: path.basename(f), problems, frame: fr && { speaker: fr.speaker, people: fr.people }, ...(wf ? { watch: wf } : {}), errors: errs.splice(0).slice(0, 3) });
    filed.push({ f, b, clock, ok, problems: problems.length, fresh: true });
  }
  // (--only with --sheet: the set's other beats from the files already there (a re-shoot of a few beats keeps a whole
  // sheet), their labels from --prior <the earlier run's log> when given)
  if (flag('sheet') && ONLY) {
    const prior = new Map();
    for (const f of (opt('prior', '') || '').split(',').filter(Boolean)) for (const ln of readFileSync(f, 'utf8').split('\n')) {
      let o; try { o = JSON.parse(ln); } catch { continue; }
      if (o.beat && 'ok' in o && o.phone === phone) prior.set(o.beat, o);
    }
    // (the sheet's beats not shot again count in the summary as their earlier log says: a re-shoot of two beats had
    // reported '0 problems' for a sheet whose other beats still had theirs)
    for (const b of SHOOT) {
      if (filed.some((x) => x.b === b)) continue;
      const f = path.join(OUT, `${PREFIX}-${b.n}-${b.name}${phone ? (PEN ? '-pen' : '-phone') : ''}.png`), o = prior.get(b.n);
      if (existsSync(f)) { const pr = o?.problems?.length || 0, reached = o ? (o.reached ?? o.ok) : null; filed.push({ f, b, clock: o?.clock || null, ok: reached ?? true, problems: pr });
        if (!o) UNKNOWN.push(`${b.n}${phone ? '-phone' : ''}`); else if (pr || !reached) PRIOR_FAILS++; }
    }
    filed.sort((p, q) => SHOOT.indexOf(p.b) - SHOOT.indexOf(q.b));
  }
  if (flag('sheet') && filed.length) await sheet(filed, phone);
}
// (--sheet: the profile's shots on one labelled page, drawn by this same Chrome from the files just written:
// <prefix>-sheet-desktop.png (4 across) / <prefix>-sheet-phone.png (8 across))
async function sheet(items, phone) {
  const cols = phone ? 8 : 4, w = phone ? 180 : 470, h = phone ? 390 : 264, gap = 8, cap = 34;
  const rows = Math.ceil(items.length / cols), W = cols * (w + gap) + gap, H = 52 + rows * (h + cap + gap) + gap;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const title = `${SET ? `${SET} · ${setOf(SET).name}` : 'Hotel Week · the opening'} · ${PREFIX} · ${phone ? 'phone 393x852' : 'desktop 1280x720'}`;
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; background: #101114; color: #e8e6e1; font: 13px/1.25 -apple-system, Helvetica, Arial, sans-serif; }
    h1 { font-size: 17px; font-weight: 600; margin: 0; padding: 16px ${gap}px 0; height: 36px; box-sizing: content-box; }
    .g { display: grid; grid-template-columns: repeat(${cols}, ${w}px); gap: ${gap}px; padding: 0 ${gap}px; }
    .c img { display: block; width: ${w}px; height: ${h}px; object-fit: cover; background: #222; }
    .c div { height: ${cap}px; padding-top: 4px; box-sizing: border-box; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .c b { color: #d9b45a; } .c i { color: #9a9890; font-style: normal; } .c .x { color: #ff7a6b; }
  </style><h1>${esc(title)}</h1><div class="g">${items.map((x) => `<div class="c"><img src="${pathToFileURL(x.f).href}"><div><b>${esc(x.b.n)}</b> ${esc(x.b.name)} <i>${esc(x.clock || '')}</i>${x.ok ? '' : ' <span class="x">not reached</span>'}${x.problems ? ` <span class="x">${x.problems} check</span>` : ''}</div></div>`).join('')}</div>`;
  const tmp = path.join(tmpdir(), `hw-sheet-${process.pid}.html`); writeFileSync(tmp, html);
  const out = path.join(OUT, `${PREFIX}-sheet-${phone ? 'phone' : 'desktop'}.png`);
  try {
    await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await page.send('Page.navigate', { url: pathToFileURL(tmp).href }); await sleep(600);
    await ev(`Promise.all([...document.images].map((i) => i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; })))`);
    await page.shot(out); log({ sheet: path.basename(out), beats: items.length, size: [W, H] });
  } catch (e) { log({ sheetErr: String(e.message || e) }); }
}
// (the clocks asserted: every beat within its window of the full run's clock there; the UI checks, hw-check.mjs)
log({ clocks: clockFails.length ? 'MISMATCH' : 'ok', fails: clockFails });
// (the shot beats' problems, and with --only --sheet the sheet's other beats' from --prior: one count for the sheet)
log({ summary: true, beatsWithProblems: FAILS + PRIOR_FAILS, shot: FAILS, fromPrior: PRIOR_FAILS, ...(UNKNOWN.length ? { notChecked: UNKNOWN } : {}) });
page.close();
process.exit(clockFails.length ? 3 : FAILS + PRIOR_FAILS ? 1 : 0);
