#!/usr/bin/env node
// Hotel Week's download budget (BRIEF, owner 30 Nov: 35 MB before play on a phone): a mission's page loaded with the
// cache off in headless Chrome as the phone (393x852, touch, a phone's user agent), and every file the page fetched
// listed from its own resource timing (the same clock as its signals): what had finished before `WAGMI.ready` (the
// loop-1 ledger's line) and before the story took over (`WAGMI.mission` up, the page's precover gone: what the player
// waits for), raw (as served: the files are served unencoded here) and over the wire (text brotli-compressed from the
// bytes served, the rest as they are). Then what came in after, to `--after` seconds past play, and when each of the
// deferred packs (the fights' bodies) arrived. One headless Chrome, closed at the end.
//   node tools/storyrun/hw-budget.mjs --base http://127.0.0.1:6432 [--mission M01] [--after 20] [--out ledger.json]
import { launch } from './hw-probe.mjs';
import { writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const BASE = opt('base', 'http://127.0.0.1:6432'), MISSION = opt('mission', 'M01'), AFTER = +opt('after', 20);
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const url = `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=${MISSION}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TEXT = /\.(m?js|json|css|html|svg|txt|wgsl)(\?|$)/i;

const page = await launch({ port: +opt('port', 9473) });
await page.send('Network.setCacheDisabled', { cacheDisabled: true });
await page.phone(true);
// (the page's own clock for its signals, polled every 50 ms from its first script; resource timing kept whole)
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `performance.setResourceTimingBufferSize(20000); window.__hwT = {};
  (function poll() { const W = window.WAGMI, t = window.__hwT, n = performance.now();
    if (W && W.ready && t.ready == null) t.ready = n;
    if (W && W.mission && !document.getElementById('wg-precover') && t.play == null) t.play = n;
    if (W && W.combat && t.combat == null) t.combat = n;
    setTimeout(poll, 50); })();` });
const t0 = Date.now();
await page.send('Page.navigate', { url });
let T = {};
while (Date.now() - t0 < 240000) { await sleep(500); try { T = await page.eval('window.__hwT || {}'); } catch {} if (T.play != null) break; }
if (T.play == null) { console.error(JSON.stringify({ error: 'no play signal', T })); page.close(); process.exit(1); }
await sleep(AFTER * 1000);
try { T = await page.eval('window.__hwT || {}'); } catch {}
const res = await page.eval(`performance.getEntriesByType('resource').map((e) => [e.name, e.responseEnd, e.decodedBodySize, e.transferSize])`);
// (wire size: a text file's bytes as served, brotli at the quality a CDN serves)
const wireOf = async (u, raw) => {
  if (!TEXT.test(u) || !raw) return raw;
  try { const b = Buffer.from(await (await fetch(u)).arrayBuffer()); return brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }).length; } catch { return raw; }
};
const rows = [];
for (const [u, end, raw] of res) { if (!u.startsWith('http')) continue; rows.push({ url: u.replace(/^https?:\/\/[^/]+/, ''), end, raw, wire: await wireOf(u, raw), abs: u }); }
const MB = (b) => +(b / 1048576).toFixed(2);
const sum = (f, k) => MB(rows.filter(f).reduce((s, r) => s + r[k], 0));
const before = (t) => (r) => r.end <= t;
const ledger = {
  url: url.replace(/^https?:\/\/[^/]+/, ''),
  method: 'resource timing on a phone page with the cache off; raw = bytes as served (unencoded here), wire = text brotli q9, the rest as is',
  files: rows.length,
  readySecs: +(T.ready / 1000).toFixed(2), playSecs: +(T.play / 1000).toFixed(2), combatSecs: T.combat != null ? +(T.combat / 1000).toFixed(2) : null,
  beforeReadyRawMB: sum(before(T.ready), 'raw'), beforeReadyWireMB: sum(before(T.ready), 'wire'),
  beforePlayRawMB: sum(before(T.play), 'raw'), beforePlayWireMB: sum(before(T.play), 'wire'),
  [`playPlus${AFTER}RawMB`]: sum(before(T.play + AFTER * 1000), 'raw'),
  deferred: rows.filter((r) => /thug\.glb|suits-dan\.glb/.test(r.url)).map((r) => ({ url: r.url, mb: MB(r.raw), secsAfterPlay: +((r.end - T.play) / 1000).toFixed(2) })),
  readyToPlay: rows.filter((r) => r.end > T.ready && r.end <= T.play).sort((x, y) => y.raw - x.raw).slice(0, 40).map((r) => [r.url.split('?')[0], MB(r.raw)]),
  top: rows.filter(before(T.play)).sort((x, y) => y.raw - x.raw).slice(0, 25).map((r) => ({ url: r.url.split('?')[0], mb: MB(r.raw), wireMb: MB(r.wire) })),
};
console.log(JSON.stringify(ledger, null, 1));
if (opt('out', null)) writeFileSync(opt('out'), JSON.stringify(ledger, null, 1));
page.close();
process.exit(0);
