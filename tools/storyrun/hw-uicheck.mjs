#!/usr/bin/env node
// Hotel Week, round 2 (the UI crew): the phone HUD's moments checked in the page, each a shot and a JSON line
// (hw-check.mjs's problems plus the moment's own facts). One headless Chrome, closed at the end.
//   node tools/storyrun/hw-uicheck.mjs --base http://127.0.0.1:6434 [--phone] [--pen] [--out <dir>] [--prefix q2-ui-audio-after]
//        [--only cold,search,passed,favor,pen,explore,keys,srpass,pause] [--port 9635]
// Moments:
//   cold     a phone's first start (no session, the opening): the rotate card never up over the opening's first 30 s
//   search   M01's market search: the gold button's label fits it, no key-cap hold box with it
//   passed   an end card up (ui.passed): the stick, JUMP and SPRINT not drawn
//   favor    M02's recorder favour on foot: the objective strip, the pill in view, the page no wider than the screen
//   explore  Room 1412's look round: the marks (dots, one focused ring with its plate, '+n' pills), the hint
//   keys     the words for the player's input: the sound tip, the skip prompt, the toolbar's caps and titles, the takedown
//   srpass   (round 3) the story's own MISSION PASSED for M01, M02, N1 over play: no writer's note, no stick or buttons
//   pause    (round 3) the pause menu's pages: on a phone no key and no controller button (the Controls page shot)
//   search, explore (round 3) also: the objective toast gone a few seconds on, the Brief sheet's whole words; five looks
import { launch } from './hw-probe.mjs';
import { CHECK } from './hw-check.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6434'), OUT = path.resolve(opt('out', '.')), PREFIX = opt('prefix', 'uicheck');
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const phone = flag('phone') || flag('pen'), PEN = flag('pen');
const ONLY = opt('only', 'cold,search,passed,favor,explore,keys').split(',');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (o) => console.log(JSON.stringify(o));
const page = await launch({ port: +opt('port', 9635) });
const DOG = setTimeout(() => { log({ watchdog: true }); page.close(); setTimeout(() => process.exit(3), 1500); }, +opt('max', 900) * 1000);
await page.phone(phone);
// (--pen: the S Pen out, the Fold's case: its primary pointer fine, a touch screen too. Chrome's media emulation does not
// take pointer / any-pointer while touch is emulated, so the page's own questions are answered so: matchMedia's
// (pointer: coarse) false, (pointer: fine) true, (any-pointer: coarse) and (any-pointer: fine) true, (hover: hover) true.
// The game decides by these in JS (js/gfx-auto.js isPhone, js/touch-controls.js, ui.js); CSS media queries keep the
// touch emulation's answers)
if (PEN) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const mm = window.matchMedia.bind(window); const ans = { '(pointer: coarse)': false, '(pointer: fine)': true, '(any-pointer: coarse)': true, '(any-pointer: fine)': true, '(hover: hover)': true, '(hover: none)': false };
  window.matchMedia = (q) => { const k = String(q).trim(); if (k in ans) { const m = mm(q); return { matches: ans[k], media: k, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } }; } return mm(q); }; })()` });
page.on((m) => { if (m.method === 'Page.javascriptDialogOpening') page.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => ({ err: 'timeout' }))]).catch((e) => ({ err: String(e.message || e).slice(0, 200) }));
const url = (q) => `${BASE}/?city=sf&pack=${WORLD}&nogate${q}`;
const tag = phone ? (PEN ? '-pen' : '-phone') : '';
async function go(q, fresh = true) {
  if (fresh) { await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(700); await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week') || k.startsWith('wg.rotate')) localStorage.removeItem(k); try { sessionStorage.clear(); } catch {} })()`); }
  await Promise.race([page.send('Page.navigate', { url: url(q) }), sleep(15000)]).catch(() => {});
}
const until = async (js, secs) => { const t0 = Date.now(); while (Date.now() - t0 < secs * 1000) { await sleep(400); const v = await ev(js); if (v && !v.err) return v; } return null; };
const RUN = `(() => { const W = window.WAGMI, r = W && W.ready && W.mission && W.mission.run ? W.mission.run() : null; return r ? { id: r.id, type: r.type } : null; })()`;
const vis = `const vis = (e) => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; o *= +cs.opacity; } return o > 0.05; };`;
async function shot(name, extra = {}) {
  const f = path.join(OUT, `${PREFIX}-${name}${tag}.png`);
  const problems = await ev(CHECK);
  try { await Promise.race([page.shot(f), sleep(20000)]); } catch {}
  log({ moment: name, shot: path.basename(f), problems, ...extra });
}

if (ONLY.includes('cold')) {
  // (sessionStorage and localStorage clear: a first start; the world's opening with its gate skipped)
  await go('&opening=1');
  let rot = 0, t0 = Date.now(), seen = false;
  while (Date.now() - t0 < 45000) { await sleep(500); const s = await ev(`(() => ({ rot: !!document.querySelector('#wg .wg-rot.on'), ready: !!(window.WAGMI && WAGMI.ready), fill: document.documentElement.classList.contains('wg-portfill'), cine: document.body.classList.contains('wg-cine') }))()`); if (s?.rot) rot++; if (s?.ready && s.cine) seen = true; }
  await shot('cold-opening', { rotateCardSamples: rot, opened: seen, portfill: await ev(`document.documentElement.classList.contains('wg-portfill')`) });
}
if (ONLY.includes('search')) {
  await go('&mission=M01&step=s8-search');
  await until(`${RUN.replace('return r ?', 'return r && r.type === "search" ?')}`, 120);
  // (walked to the stall: the step's hold spot, put there)
  await ev(`(() => { const r = WAGMI.mission.run(); const h = r.hold || r.dest; if (h) { const P = WAGMI.person; P.position.x = h[0] + 0.6; P.position.z = h[1] + 0.6; } })()`);
  await sleep(2500);
  const s = await ev(`(() => { ${vis} const b = document.querySelector('#wg-touch [data-b="act"]'), l = b && b.querySelector('.l'); const hold = document.querySelector('#wg .wg-hold');
    return { act: b && vis(b) ? l.textContent : null, fits: b && l ? l.scrollWidth <= b.clientWidth - 6 : null, holdBox: !!(hold && vis(hold)), tapui: document.body.classList.contains('wg-tapui') }; })()`);
  await shot('search', { search: s });
  // (round 3: the objective a toast at the step's start, then docked into Brief: a few seconds on, nothing over the street;
  // the Brief sheet holds the whole words, wrapped)
  await sleep(4500);
  const strip = `(() => { ${vis} const e = document.querySelector('#wg .wg-ostrip'); return { strip: !!(e && vis(e)), dot: document.body.classList.contains('wg-brief-new') }; })()`;
  await shot('search-later', { later: await ev(strip) });
  await ev(`WAGMI.ui.brief(true)`); await sleep(700);
  await shot('search-brief', { brief: await ev(`(() => { const o = document.querySelector('.wg-track.open .o'); return o ? { text: o.textContent, cut: o.scrollWidth > o.clientWidth + 1 } : null; })()`) });
  await ev(`WAGMI.ui.brief(false)`);
}
if (ONLY.includes('passed')) {
  // (on foot in play, the stick and the buttons up, then the card)
  await go('&mission=M01&step=s8-search');
  await until(`(() => { const t = document.querySelector('#wg-touch'); return window.WAGMI && WAGMI.ready && !document.body.classList.contains('wg-cine') && t && !t.hidden && 1; })()`, 120);
  await sleep(1500);
  log({ before: await ev(`(() => { ${vis} return { stick: vis(document.querySelector('#touch-controls')), buttons: [...document.querySelectorAll('#wg-touch .wgt.on')].filter(vis).map((b) => b.textContent.trim()) }; })()`) });
  await ev(`void WAGMI.ui.passed({ title: 'The Witness', stats: [['Time', '6:12']], note: 'A check of the end card.' }, 6)`);
  await sleep(900);
  const s = await ev(`(() => { ${vis} return { stick: vis(document.querySelector('#touch-controls')), buttons: [...document.querySelectorAll('#wg-touch .wgt.on')].filter(vis).map((b) => b.textContent.trim()), endcard: document.body.classList.contains('wg-endcard') }; })()`);
  await shot('passed', { passed: s });
}
if (ONLY.includes('favor')) {
  await go('&mission=M02&step=recorder');
  // (the strip as it comes up on the first step on foot: a jump to the favour plays it at once, the next step's objective)
  await until(`(() => { const e = document.querySelector('#wg .wg-ostrip.on'); return !!(e && getComputedStyle(e).display !== 'none'); })()`, 120);
  await sleep(400);
  const s = await ev(`(() => { ${vis} const st = document.querySelector('#wg .wg-ostrip'), c = document.querySelector('#hw-phone .chip.on'); const q = c && c.getBoundingClientRect();
    const wide = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 6).map((e) => (e.id ? '#' + e.id : '') + '.' + String(e.className).slice(0, 40) + ' ' + Math.round(e.getBoundingClientRect().right));
    return { strip: st && vis(st) ? st.textContent : null, pill: q ? [q.left, q.top, q.right, q.bottom].map(Math.round) : null, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, iw: innerWidth, wide }; })()`);
  await shot('favor', { favor: s });
  await sleep(5500);
  await shot('favor-later', { strip: await ev(`(() => { ${vis} const st = document.querySelector('#wg .wg-ostrip'); return st && vis(st) ? st.textContent : null; })()`) });
}
if (ONLY.includes('explore')) {
  // (M01's look round was cut, 1 Dec: the look round checked on M09's, the note and the phone)
  await go('&mission=M09&step=s2-explore');
  await until(`!!document.querySelector('.hw-explore .hw-ring[data-mode="focus"]')`, 120);
  await sleep(2500);
  const s = await ev(`(() => { ${vis} const R = [...document.querySelectorAll('.hw-explore .hw-ring')].filter(vis); return { marks: R.map((b) => [b.dataset.id, b.dataset.mode, b.dataset.mode === 'more' ? b.textContent.trim() : '']), hint: (document.querySelector('.hw-explore .hint') || {}).textContent || null }; })()`);
  await shot('explore', { explore: s });
  // (round 3: looking at things in turn, as a player does (a phone taps a dot or a pill, a computer presses E): the focus
  // label goes with the thing looked at; a shot after two looks and after five)
  const FOCUS = `(() => { const f = document.querySelector('.hw-explore .hw-ring[data-mode="focus"]'); return { focus: f ? f.dataset.id : null, label: f ? f.querySelector('.lb').textContent : null, prompt: (document.querySelector('.hw-explore .pr') || {}).textContent || null,
    dots: [...document.querySelectorAll('.hw-explore .hw-ring')].filter((b) => b.dataset.mode === 'dot').map((b) => [b.dataset.id, Math.round(parseFloat(b.style.left)), Math.round(parseFloat(b.style.top))]) }; })()`;
  const looks = [];
  for (let i = 0; i < 5; i++) {
    const t = await ev(`(() => { const R = [...document.querySelectorAll('.hw-explore .hw-ring')].filter((b) => b.dataset.mode === 'dot' || b.dataset.mode === 'more'); const b = R[${i} % Math.max(1, R.length)]; if (!b) return null; const q = b.getBoundingClientRect(); return { id: b.dataset.id, mode: b.dataset.mode, x: q.x + q.width / 2, y: q.y + q.height / 2 }; })()`);
    if (!t || t.err) break;
    if (phone) await page.tap(t.x, t.y);
    else { await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: t.x, y: t.y }); await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: t.x, y: t.y, button: 'left', clickCount: 1 }); await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: t.x, y: t.y, button: 'left', clickCount: 1 }); }
    await sleep(800);
    await until(`(() => { const r = document.querySelector('.hw-explore'); return r && r.dataset.busy !== '1' && 1; })()`, 30);
    await sleep(900);
    looks.push({ tapped: t.id, mode: t.mode, after: await ev(FOCUS) });
    if (i === 1) await shot('explore-2', { looks });
  }
  await shot('explore-5', { looks });
}
if (ONLY.includes('keys')) {
  await go('&mission=M02&step=robbery');
  await until(`!!document.querySelector('#wg .wg-skip.on')`, 120);
  await sleep(1500);
  const s = await ev(`(() => { ${vis} const sk = document.querySelector('#wg .wg-skip'); const caps = [...document.querySelectorAll('.tool-btn kbd, .fullmap-close kbd')].filter(vis).map((k) => k.textContent);
    const titles = [...document.querySelectorAll('#btn-brief, #btn-pause, #btn-open-map, #close-fullmap-btn')].map((b) => b.title);
    const tip = document.getElementById('wg-padsound'); const td = document.querySelector('#wf .wf-td');
    return { phone: document.documentElement.classList.contains('mc-phone'), tapui: document.body.classList.contains('wg-tapui'), pad: document.body.classList.contains('wg-pad'), skip: sk ? sk.textContent.trim() : null, caps, titles, soundTip: tip ? tip.textContent : null,
      takedown: td ? (() => { td.closest('.wf-combo')?.classList.add('wf-ready'); const k = td.querySelector('kbd'); return td.textContent.trim() + ' | shown as: ' + [...td.querySelectorAll('kbd')].filter((x) => getComputedStyle(x).display !== 'none').map((x) => (parseFloat(getComputedStyle(x).fontSize) > 1 ? x.textContent : '') + getComputedStyle(x, '::after').content).join(' '); })() : null,
      pointer: { coarse: matchMedia('(pointer: coarse)').matches, fine: matchMedia('(pointer: fine)').matches, anyCoarse: matchMedia('(any-pointer: coarse)').matches } }; })()`);
  await shot('keys', { keys: s });
}
if (ONLY.includes('srpass')) {
  // (round 3: the story's own MISSION PASSED (hud.passed, as storyrun/index.js puts it up: rules.js passCard over the world's
  // mission, its pass line as the world's staging leaves it, NEXT the next mission's title and stakes) for each mission of the
  // slice, on foot so the play controls are up before it: the CHECK reads the card for a writer's note and the controls under it)
  await go('&mission=M01&step=s8-search');
  await until(`(() => { const t = document.querySelector('#wg-touch'); return window.WAGMI && WAGMI.ready && WAGMI.storyrun && WAGMI.storyrun.hud && !document.body.classList.contains('wg-cine') && (!${phone} || (t && getComputedStyle(t).display !== 'none')) && 1; })()`, 120);
  await sleep(2500);
  for (const mid of ['M01', 'M02', 'N1']) {
    const before = await ev(`(() => { const t = document.querySelector('#wg-touch'); return { stick: !!t && getComputedStyle(t).display !== 'none' }; })()`);
    await ev(`(async () => { const { passCard } = await import('/wagmi/storyrun/rules.js'); const def = WAGMI.storyrun.world.def, ms = def.missions, i = ms.findIndex((m) => m.id === '${mid}'), m = ms[i], nx = ms[i + 1];
      const card = passCard({ title: m.title, passLine: m.passLine || '', meters: def.hud?.meters || [], before: {}, after: {}, next: nx ? { title: nx.title, stakes: nx.stakes } : null });
      WAGMI.storyrun.hud.passed({ ...card, stats: [['TIME', '5:00'], ...card.stands] }, 6); return 1; })()`);
    await sleep(1600);
    await shot(`${mid.toLowerCase()}-passed-card`, { mission: mid, before, card: await ev(`(() => { const c = document.querySelector('#wg .sr-pass.on'); const t = document.querySelector('#wg-touch'); return { text: c ? c.innerText.replace(/\\s+/g, ' ') : null, stick: !!t && getComputedStyle(t).display !== 'none', endcard: document.body.classList.contains('wg-endcard') }; })()`) });
    await until(`(() => !document.querySelector('#wg .sr-pass.on') && 1)()`, 20);
    await sleep(1200);
  }
}
if (ONLY.includes('pause')) {
  // (round 3: the pause menu on foot, every page in turn (the CHECK reads the open menu's words: on a phone no key, no
  // controller button), the Controls page shot)
  await go('&mission=M01&step=s8-search');
  await until(`(() => { const t = document.querySelector('#wg-touch'); return window.WAGMI && WAGMI.ready && !document.body.classList.contains('wg-cine') && WAGMI.ui && WAGMI.ui.pause && 1; })()`, 120);
  await sleep(1500);
  await ev(`WAGMI.ui.pause.open('controls')`);
  await sleep(600);
  await shot('pause-controls', { pause: await ev(`(() => { const p = document.querySelector('#wg-pause .panel'); return p ? p.innerText.replace(/\\s+/g, ' ').slice(0, 400) : null; })()`) });
  const pages = await ev(`(() => [...document.querySelectorAll('#wg-pause .mi')].map((b) => b.textContent.trim()))()`);
  const all = [];
  for (let i = 0; i < (Array.isArray(pages) ? pages.length : 0); i++) {
    if (/photo|title|resume/i.test(pages[i])) continue;
    await ev(`document.querySelectorAll('#wg-pause .mi')[${i}].click()`);
    await sleep(250);
    all.push({ page: pages[i], problems: await ev(CHECK) });
  }
  log({ moment: 'pause-pages', pages: all });
  await ev(`WAGMI.ui.pause.close()`);
}
clearTimeout(DOG);
page.close();
setTimeout(() => process.exit(0), 1500);
