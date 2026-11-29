/**
 * The lite bundle's two makers agree (phone-ready story worlds, C2): lib/hometown-tiles/lite.ts (this server) against
 * MogCity tools/hometown/lite.py (the compiler) on the same whole-town bundle: every data file decompresses to the same
 * bytes, geodata.json parses to the same JSON, the other files are the full bundle's. And the lite grids line up with the
 * full ones (every lite post is a full post; a lite mask cell is asphalt wherever any of its four full cells is).
 *   node --import ./scripts/ts-resolve.mjs scripts/hometown-lite-check.ts <full bundle dir> <lite.py's lite bundle dir>
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { liteFiles, readSfb1 } from '../lib/hometown-tiles/lite.ts';

const [fullDir, pyDir] = process.argv.slice(2);
if (!fullDir || !pyDir) { console.error('usage: hometown-lite-check.ts <full bundle dir> <lite.py bundle dir>'); process.exit(2); }
const walk = (d: string, p = ''): string[] => readdirSync(path.join(d, p)).flatMap((n) => (statSync(path.join(d, p, n)).isDirectory() ? walk(d, path.join(p, n)) : [path.join(p, n)]));
const full = new Map(walk(fullDir).filter((n) => !/^(bundle|manifest)\.json$/.test(n)).map((n) => [n, new Uint8Array(readFileSync(path.join(fullDir, n)))]));
const t0 = Date.now();
const { files, stats } = liteFiles(full);
const ms = Date.now() - t0;
const py = new Map(walk(pyDir).filter((n) => !/^(bundle|manifest)\.json$/.test(n)).map((n) => [n, new Uint8Array(readFileSync(path.join(pyDir, n)))]));
assert.deepEqual([...files.keys()].sort(), [...py.keys()].sort(), 'the same files');
for (const [n, b] of files) {
  const p = py.get(n)!;
  if (n.endsWith('.gz')) assert.ok(Buffer.from(gunzipSync(b)).equals(Buffer.from(gunzipSync(p))), `${n}: the same bytes decompressed`);
  else if (n.endsWith('.json')) assert.deepEqual(JSON.parse(Buffer.from(b).toString('utf8')), JSON.parse(Buffer.from(p).toString('utf8')), `${n}: the same JSON`);
  else assert.ok(Buffer.from(b).equals(Buffer.from(p)), `${n}: the same bytes`);
}
// (the grids line up: lite post (i, j) is full post (2i, 2j); a lite cell is asphalt where any of its four is)
const T = readSfb1(gunzipSync(full.get('data/terrain.bin.gz')!)), T2 = readSfb1(gunzipSync(files.get('data/terrain.bin.gz')!));
const M = readSfb1(gunzipSync(full.get('data/groundmask.bin.gz')!)), M2 = readSfb1(gunzipSync(files.get('data/groundmask.bin.gz')!));
assert.equal(T2.header.originX, T.header.originX); assert.equal(T2.header.originZ, T.header.originZ);
assert.equal(M2.header.originX, M.header.originX); assert.equal(M2.header.originZ, M.header.originZ);
assert.equal((T2.header.w - 1) * T2.header.cell, (T.header.w - 1) * T.header.cell, 'the same terrain extent east-west');
assert.equal((T2.header.h - 1) * T2.header.cell, (T.header.h - 1) * T.header.cell, 'the same terrain extent north-south');
assert.equal(M2.header.w * M2.header.cell, M.header.w * M.header.cell, 'the same mask extent');
const tv = new DataView(T.payload.buffer, T.payload.byteOffset), tv2 = new DataView(T2.payload.buffer, T2.payload.byteOffset);
for (let k = 0; k < 20000; k++) {
  const i = (k * 7919) % T2.header.w, j = (k * 104729) % T2.header.h;
  assert.equal(tv2.getUint16((j * T2.header.w + i) * 2, true), tv.getUint16((2 * j * T.header.w + 2 * i) * 2, true));
  const mi = (k * 7919) % M2.header.w, mj = (k * 104729) % M2.header.h, w = M.header.w;
  const four = [M.payload[2 * mj * w + 2 * mi], M.payload[2 * mj * w + 2 * mi + 1], M.payload[(2 * mj + 1) * w + 2 * mi], M.payload[(2 * mj + 1) * w + 2 * mi + 1]];
  if (four.includes(0)) assert.equal(M2.payload[mj * M2.header.w + mi], 0); else assert.ok(four.includes(M2.payload[mj * M2.header.w + mi]));
}
const mb = (n: string, m: Map<string, Uint8Array>) => (m.get(n)!.length / 1048576).toFixed(2);
console.log(`lite: terrain ${stats.terrain.join('x').replace(/x(\d+)x/, ' x $1 -> ')} posts, ${mb('data/terrain.bin.gz', full)} -> ${mb('data/terrain.bin.gz', files)} MB; mask ${stats.mask.join('x').replace(/x(\d+)x/, ' x $1 -> ')} cells, ${mb('data/groundmask.bin.gz', full)} -> ${mb('data/groundmask.bin.gz', files)} MB; made in ${ms} ms; agrees with lite.py`);
