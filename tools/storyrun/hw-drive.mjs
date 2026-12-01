#!/usr/bin/env node
// Hotel Week: a headless Chrome held open for driving a story run by hand (the integrator's playtests). It launches
// Chrome as hw-probe.mjs does (raw CDP, no packages) and answers on a local port, one command a request:
//   node tools/storyrun/hw-drive.mjs [--port 9490] [--ctl 9491] [--phone] [--reduced]
//   curl -s localhost:9491/nav --data-binary '<url>'           load a page (cache off; errors collected)
//   curl -s localhost:9491/eval --data-binary '<js expression>' its value, as JSON (promises awaited)
//   curl -s localhost:9491/shot --data-binary '<file.png>'      a screenshot
//   curl -s localhost:9491/tap --data-binary 'x,y'               a touch (phone) or a mouse click (desktop) there
//   curl -s localhost:9491/key --data-binary 'KeyF'             a key pressed and let go (code)
//   curl -s localhost:9491/hold --data-binary 'KeyW,1500'       a key held for ms
//   curl -s localhost:9491/errors                                the page's errors since the last ask
//   curl -s localhost:9491/log                                   every console line since the last ask
//   curl -s localhost:9491/stats                                 heap after a forced GC, draws, frame times (1 s of rAF)
//   curl -s localhost:9491/quit
import http from 'node:http';
import { launch } from './hw-probe.mjs';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const phone = a.includes('--phone');
const page = await launch({ port: +opt('port', 9490) });
const errs = [], logs = [];
page.on((m) => {
  if (m.method === 'Runtime.consoleAPICalled') { logs.push(`${m.params.type} ${m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 300)}`); if (logs.length > 400) logs.shift(); }
  if (m.method === 'Runtime.exceptionThrown') errs.push('exception ' + String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 400));
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errs.push(m.params.type + ' ' + m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 400));
});
await page.send('Network.setCacheDisabled', { cacheDisabled: true });
await page.phone(phone);
if (a.includes('--reduced')) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
const KEYS = { Space: ' ', Enter: '\r', Escape: '', KeyF: 'f', KeyH: 'h', KeyV: 'v', KeyE: 'e', KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', Digit1: '1', Digit2: '2', Digit3: '3' };
const key = async (code, type) => page.send('Input.dispatchKeyEvent', { type, code, key: KEYS[code] ?? code, text: type === 'keyDown' && KEYS[code]?.length === 1 ? KEYS[code] : undefined, windowsVirtualKeyCode: code.startsWith('Key') ? code.charCodeAt(3) : code === 'Space' ? 32 : code === 'Enter' ? 13 : code === 'Escape' ? 27 : 0 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const out = (v) => res.end(typeof v === 'string' ? v : JSON.stringify(v));
  try {
    const p = req.url;
    if (p === '/nav') { await page.send('Page.navigate', { url: body }); return out({ ok: true }); }
    if (p === '/eval') return out({ v: await page.eval(body) });
    if (p === '/shot') return out({ file: await page.shot(body) });
    if (p === '/tap') {
      const [x, y] = body.split(',').map(Number);
      if (phone) await page.tap(x, y);
      else for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      return out({ ok: true });
    }
    if (p === '/key') { await key(body, 'keyDown'); await sleep(60); await key(body, 'keyUp'); return out({ ok: true }); }
    if (p === '/hold') { const [c, ms] = body.split(','); await key(c, 'keyDown'); await sleep(+ms || 1000); await key(c, 'keyUp'); return out({ ok: true }); }
    if (p === '/errors') { const e = errs.splice(0); return out(e); }
    if (p === '/log') { const e = logs.splice(0); return out(e); }
    if (p === '/stats') {
      await page.send('HeapProfiler.enable').catch(() => {});
      await page.send('HeapProfiler.collectGarbage'); const h = await page.send('Runtime.getHeapUsage');
      const f = await page.eval(`new Promise((r) => { const t = []; let l = performance.now(); const s = l; const f = (n) => { t.push(n - l); l = n; if (n - s < 2000) requestAnimationFrame(f); else { t.sort((a, b) => a - b); const A = window.__NYC_APP; let st = null; try { st = A && A.debug && A.debug.stats(); } catch {} r({ frames: t.length, medianMs: +t[t.length >> 1].toFixed(1), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(1), maxMs: +t[t.length - 1].toFixed(1), draws: st && st.calls, tris: st && st.triangles, tier: window.NYC && NYC.quality && NYC.quality.tier, phone: document.documentElement.classList.contains('mc-phone') }); } }; requestAnimationFrame(f); })`);
      return out({ heapAfterGcMB: +(h.usedSize / 1048576).toFixed(1), ...f });
    }
    if (p === '/quit') { out({ ok: true }); page.close(); setTimeout(() => process.exit(0), 300); return; }
    res.statusCode = 404; out('?');
  } catch (e) { res.statusCode = 500; out({ err: String(e.message || e).slice(0, 800) }); }
});
srv.listen(+opt('ctl', 9491), '127.0.0.1', () => console.log(JSON.stringify({ ready: true, ctl: +opt('ctl', 9491), phone })));
