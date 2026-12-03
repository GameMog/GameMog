#!/usr/bin/env node
// Goonstown r59: the exposure guard (the lead's, 3 Dec: "deep blacks with readable, separated subjects"). For every beat
// shot hw-beats.mjs took (its JSON lines: shot, frame.people's heads), from the picture itself:
//   face     the speaker's face (the frame's speaker, else the nearest person whose head is in the picture) turned to the
//            lens (frame.people[].toLens over 0.15, runner.js hwFrame; a back of a head is not a face): the mean
//            brightness (Rec. 709 luma of the sRGB values, 0-1) of a box round the head, sized by its distance. Floor 0.16
//   subject  the same person's body on screen (head to feet by its distance), its box 30% larger in area: its share under the black
//            line (luma < 0.0314, 8/255) at most 40%. A subject is never a black hole
//   crush    the whole picture's share under the black line (the letterbox bars left out): reported, never judged; a
//            background may go to true black
// A beat fails on its face or its subject. Exit 1 when any beat fails.
//   node tools/storyrun/hw-exposure.mjs --log <beats.jsonl> --dir <shots dir> [--floor 0.16] [--hole 0.4] [--only 06,07]
//        [--json out.json]
// No dependencies: the PNG is read here (8-bit RGB / RGBA, non-interlaced: what Chrome's screenshot writes).
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const FLOOR = +opt('floor', 0.16), HOLE = +opt('hole', 0.4), BLACK = +opt('black', 0.0314), FOV = +opt('fov', 40);
const only = (opt('only', '') || '').split(',').filter(Boolean);

export function readPng(file) {
  const b = readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG: ' + file);
  let o = 8, w = 0, h = 0, ct = 0, depth = 0, inter = 0; const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ct = d[9]; inter = d[12]; }
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    o += 12 + len;
  }
  if (depth !== 8 || inter || (ct !== 2 && ct !== 6)) throw new Error(`unsupported PNG (depth ${depth}, colour ${ct}, interlace ${inter}): ${file}`);
  const bpp = ct === 6 ? 4 : 3, stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[src + x], A = x >= bpp ? px[dst + x - bpp] : 0, B = y ? px[dst - stride + x] : 0, C = x >= bpp && y ? px[dst - stride + x - bpp] : 0;
      let r = v;
      if (f === 1) r = v + A; else if (f === 2) r = v + B; else if (f === 3) r = v + ((A + B) >> 1);
      else if (f === 4) { const p = A + B - C, pa = Math.abs(p - A), pb = Math.abs(p - B), pc = Math.abs(p - C); r = v + (pa <= pb && pa <= pc ? A : pb <= pc ? B : C); }
      px[dst + x] = r & 255;
    }
  }
  return { w, h, bpp, px };
}
const lumaAt = (I, x, y) => { const i = (y * I.w + x) * I.bpp; return (0.2126 * I.px[i] + 0.7152 * I.px[i + 1] + 0.0722 * I.px[i + 2]) / 255; };

// the picture's rows between the letterbox bars (a bar: a run of rows from the edge nearly all black)
function picRows(I) {
  const rowMean = (y) => { let s = 0; for (let x = 0; x < I.w; x += 4) s += lumaAt(I, x, y); return s / Math.ceil(I.w / 4); };
  let top = 0, bot = I.h - 1;
  while (top < I.h * 0.2 && rowMean(top) < 0.012) top++;
  while (bot > I.h * 0.8 && rowMean(bot) < 0.012) bot--;
  return [top, bot];
}
export function measure(file, frame) {
  const I = readPng(file), [top, bot] = picRows(I), H = bot - top + 1;
  let dark = 0, n = 0;
  for (let y = top; y <= bot; y += 2) for (let x = 0; x < I.w; x += 2) { n++; if (lumaAt(I, x, y) < BLACK) dark++; }
  const crush = dark / n;
  // the speaker (else the nearest head in the picture): its face if turned to the lens, its body as a subject either way
  const inPic = (p) => p.head && p.head[0] != null && p.head[0] > 0.02 && p.head[0] < 0.98 && p.head[1] > 0.02 && p.head[1] < 0.98 && p.z > 0.2;
  const ppl = (frame?.people || []).filter(inPic);
  const who = ppl.find((p) => p.name === frame?.speaker) || ppl.slice().sort((p, q) => p.z - q.z)[0] || null;
  const tan = Math.tan((FOV * Math.PI) / 360), share = (m) => m / (2 * who.z * tan); // (metres at its distance -> share of the frame's height)
  let face = null, subject = null;
  if (who) {
    const cx = who.head[0] * I.w, cy = who.head[1] * I.h;
    if (!(who.toLens != null && who.toLens < 0.15)) {
      // (a head 0.24 m high: the box a head and a half)
      const ry = Math.min(0.45, Math.max(0.025, share(0.24))) * 0.75 * I.h, rx = ry * 0.8;
      let s = 0, m = 0;
      for (let y = Math.max(top, Math.round(cy - ry)); y <= Math.min(bot, Math.round(cy + ry)); y++) for (let x = Math.max(0, Math.round(cx - rx)); x <= Math.min(I.w - 1, Math.round(cx + rx)); x++) { s += lumaAt(I, x, y); m++; }
      if (m) face = { who: who.name, luma: +(s / m).toFixed(3), box: [Math.round(cx - rx), Math.round(cy - ry), Math.round(2 * rx), Math.round(2 * ry)] };
    }
    // (the body: from 0.15 m over the eyes to 1.65 m under them, 0.55 m wide; the box 30% larger in area, the same on
    // every side; the part of it in the picture)
    const h = share(1.8) * I.h, w = share(0.55) * I.h, y0 = cy - share(0.15) * I.h, g = (Math.sqrt(1.3) - 1) / 2, gx = w * g, gy = h * g;
    const X0 = Math.max(0, Math.round(cx - w / 2 - gx)), X1 = Math.min(I.w - 1, Math.round(cx + w / 2 + gx)), Y0 = Math.max(top, Math.round(y0 - gy)), Y1 = Math.min(bot, Math.round(y0 + h + gy));
    let d = 0, m = 0;
    for (let y = Y0; y <= Y1; y += 2) for (let x = X0; x <= X1; x += 2) { m++; if (lumaAt(I, x, y) < BLACK) d++; }
    if (m) subject = { who: who.name, black: +(d / m).toFixed(3), box: [X0, Y0, X1 - X0, Y1 - Y0] };
  }
  const problems = [];
  if (face && face.luma < FLOOR) problems.push(`face ${face.who} ${face.luma} under ${FLOOR}`);
  if (subject && subject.black > HOLE) problems.push(`subject ${subject.who} ${(subject.black * 100).toFixed(0)}% black (over ${HOLE * 100}%)`);
  return { crush: +crush.toFixed(3), face, subject, bars: [top, I.h - 1 - bot], ok: !problems.length, problems };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const log = opt('log'), dir = opt('dir', log && path.dirname(log));
  if (!log) { console.error('usage: hw-exposure.mjs --log <beats.jsonl> --dir <shots dir>'); process.exit(2); }
  const rows = [];
  for (const line of readFileSync(log, 'utf8').split('\n')) {
    let d; try { d = JSON.parse(line); } catch { continue; }
    if (typeof d.shot !== 'string' || (only.length && !only.includes(String(d.beat)))) continue;
    try { rows.push({ beat: d.beat, shot: d.shot, ...measure(path.join(dir, d.shot), d.frame) }); }
    catch (e) { rows.push({ beat: d.beat, shot: d.shot, ok: false, problems: [String(e.message || e).slice(0, 120)] }); }
  }
  for (const r of rows) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${String(r.shot).padEnd(34)} face ${r.face ? `${r.face.luma.toFixed(3)} (${r.face.who})` : '-'.padEnd(5)}  subject ${r.subject ? `${(r.subject.black * 100).toFixed(0)}% black` : '-'}  (picture ${r.crush != null ? (r.crush * 100).toFixed(0) + '%' : '-'} black)${r.problems?.length ? '  ' + r.problems.join('; ') : ''}`);
  const bad = rows.filter((r) => !r.ok);
  console.log(`${rows.length - bad.length} of ${rows.length} pass (face floor ${FLOOR}, a subject at most ${HOLE * 100}% black)`);
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(rows, null, 1));
  process.exit(bad.length ? 1 : 0);
}
