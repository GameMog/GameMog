#!/usr/bin/env node
// Renders Det. Doug's coupe's V8 offline (tools/vehicles/coupe-exhaust.html, the game's own synth and mixer in an
// OfflineAudioContext) in one headless Chrome and saves the WAV.
//   node tools/vehicles/coupe-exhaust.mjs <out.wav> [--port 6497] [--secs 14]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../storyrun/hw-probe.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const OUT = path.resolve(a[0] || 'coupe-exhaust.wav'), PORT = +opt('port', 6497), SECS = +opt('secs', 14);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, [path.join(HERE, '..', 'serve.mjs'), String(PORT)], { stdio: 'ignore' });
let page = null;
try {
  await sleep(600);
  page = await launch({ port: PORT + 3000 });
  await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/tools/vehicles/coupe-exhaust.html?secs=${SECS}` });
  let r = null;
  for (let i = 0; i < 120 && !r; i++) { await sleep(500); r = await page.eval('window.__wav ? { wav: window.__wav, log: window.__log } : null').catch(() => null); }
  if (!r) throw new Error('no render');
  writeFileSync(OUT, Buffer.from(r.wav, 'base64'));
  console.log(JSON.stringify({ out: OUT, peak: r.log.peak, log: r.log.log }));
} finally { try { page?.close(); } catch {} srv.kill(); }
