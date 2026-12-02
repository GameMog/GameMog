/**
 * A town's LITE bundle (phone-ready story worlds, Workstream C2): the whole town ('full') at half the ground resolution,
 * for phones (Mog City ?tv=lite). The TypeScript twin of MogCity tools/hometown/lite.py, for this server, where no
 * compiler runs: made from the stored full bundle's own files, so the two agree by construction (same frame, spawns,
 * places, buildings, roads, far field):
 *   data/terrain.bin.gz     every other post (2 m -> 4 m, the hg1 lattice's even posts); header.cell doubled
 *   data/groundmask.bin.gz  1 m cells -> 2 m: a 2 x 2 block is asphalt (0) when any of its four is, else its most common
 *                           class (a tie: the lowest class number); header.cell doubled
 *   geodata.json            PKG.variant and PKG.window.variant 'lite', PKG.lite { of, terrainCell, maskCell };
 *                           PKG.window.full stays true (Mog City's growing.js stays inert)
 *   lock.json, data/buildings.bin.gz, data/far/*, citypackage.json   as the full bundle's, byte for byte
 *   data/far-pack.bin       the far tiles in one file (farpack.ts): the full bundle's, else made here from this
 *                           store's far tiles (PKG.far.pack then names it)
 *   bundle.json             written last, as every bundle's (a lite bundle with a bundle.json is whole)
 * The data files decompress to lite.py's bytes and geodata.json parses to its JSON (scripts/hometown-lite-check.ts holds
 * the two to it); gzip and JSON number spelling may differ.
 *   ensureLite(store, build, place, tilesId)   -> Promise<'made' | 'had' | null> (null: no whole-town bundle stored to make
 *   it from). Async (2 Dec): the gzip runs on libuv's pool and the mask loop yields, so the server keeps answering (a
 *   synchronous build held the event loop past Render's 5 s health check, and the instance was restarted).
 */
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync, gunzip, gzip } from 'node:zlib';
import { promisify } from 'node:util';
import type { TileStore } from './store.ts';
import { bundleKey } from './keys.ts';
import { farPack, PACK_FILE } from './farpack.ts';

export const LITE = 'lite';
const ASPHALT = 0;
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

export function readSfb1(b: Uint8Array): { header: Record<string, any>; payload: Uint8Array } {
  if (b.length < 8 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'SFB1') throw new Error('not an SFB1 file');
  const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(4, true);
  return { header: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), payload: b.subarray(8 + n) };
}
/** (lite.py write_sfb1: the header's keys sorted, no spaces, padded with spaces to 4 bytes) */
const sortKeys = (o: unknown): unknown => (Array.isArray(o) ? o.map(sortKeys) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys((o as Record<string, unknown>)[k])])) : o);
export function writeSfb1(header: Record<string, unknown>, payload: Uint8Array): Uint8Array {
  const js = new TextEncoder().encode(JSON.stringify(sortKeys(header)).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`));
  const pad = (4 - (js.length % 4)) % 4, out = new Uint8Array(8 + js.length + pad + payload.length);
  out.set([0x53, 0x46, 0x42, 0x31]); new DataView(out.buffer).setUint32(4, js.length + pad, true);
  out.set(js, 8); out.fill(0x20, 8 + js.length, 8 + js.length + pad); out.set(payload, 8 + js.length + pad);
  return out;
}

export function liteTerrain(header: Record<string, any>, payload: Uint8Array) {
  const w = header.w as number, h = header.h as number;
  if ((w - 1) % 2 || (h - 1) % 2) throw new Error(`terrain ${w} x ${h} posts: not an even lattice`);
  const W = (w - 1) / 2 + 1, H = (h - 1) / 2 + 1, src = new DataView(payload.buffer, payload.byteOffset, payload.byteLength), out = new Uint8Array(W * H * 2), dst = new DataView(out.buffer);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) dst.setUint16((j * W + i) * 2, src.getUint16(((2 * j) * w + 2 * i) * 2, true), true);
  return { header: { ...header, cell: header.cell * 2, w: W, h: H }, payload: out };
}

export function liteMask(header: Record<string, any>, payload: Uint8Array) {
  const w = header.w as number, h = header.h as number;
  if (w % 2 || h % 2) throw new Error(`mask ${w} x ${h} cells: odd`);
  const W = w / 2, H = h / 2, out = new Uint8Array(W * H), n = new Uint8Array(256);
  for (let j = 0; j < H; j++) {
    const r0 = 2 * j * w, r1 = r0 + w;
    for (let i = 0; i < W; i++) {
      const a = payload[r0 + 2 * i], b = payload[r0 + 2 * i + 1], c = payload[r1 + 2 * i], d = payload[r1 + 2 * i + 1];
      if (a === ASPHALT || b === ASPHALT || c === ASPHALT || d === ASPHALT) { out[j * W + i] = ASPHALT; continue; }
      n[a]++; n[b]++; n[c]++; n[d]++;
      let best = 255, bn = 0;
      for (const v of [a, b, c, d]) if (n[v] > bn || (n[v] === bn && v < best)) { best = v; bn = n[v]; }
      out[j * W + i] = best;
      n[a] = 0; n[b] = 0; n[c] = 0; n[d] = 0;
    }
  }
  return { header: { ...header, cell: header.cell * 2, w: W, h: H }, payload: out };
}

const gunzipA = promisify(gunzip), gzipA = promisify(gzip);
const tick = () => new Promise<void>((r) => setImmediate(r));
type Sfb = { header: Record<string, any>; payload: Uint8Array };
type Lite = { files: Map<string, Uint8Array>; stats: { terrain: number[]; mask: number[] } };

/** liteMask a band of rows at a time, yielding between bands (the server's copy, liteFilesAsync); the same bytes. */
async function liteMaskYielding(header: Record<string, any>, payload: Uint8Array): Promise<Sfb> {
  const w = header.w as number, h = header.h as number, BAND = 256;
  if (w % 2 || h % 2) throw new Error(`mask ${w} x ${h} cells: odd`);
  const out = new Uint8Array((w / 2) * (h / 2));
  for (let j0 = 0; j0 < h; j0 += BAND) {
    const rows = Math.min(BAND, h - j0);
    out.set(liteMask({ ...header, h: rows }, payload.subarray(j0 * w, (j0 + rows) * w)).payload, (j0 / 2) * (w / 2));
    await tick();
  }
  return { header: { ...header, cell: header.cell * 2, w: w / 2, h: h / 2 }, payload: out };
}

/** The lite bundle's files from the full bundle's (file -> bytes); bundle.json and citypackage.json are the caller's. */
export function liteFiles(full: Map<string, Uint8Array>): Lite {
  const t = readSfb1(gunzipSync(full.get('data/terrain.bin.gz')!)), m = readSfb1(gunzipSync(full.get('data/groundmask.bin.gz')!));
  const t2 = liteTerrain(t.header, t.payload), m2 = liteMask(m.header, m.payload);
  return liteRest(full, t, t2, m, m2, gzipSync(writeSfb1(t2.header, t2.payload), { level: 9 }), gzipSync(writeSfb1(m2.header, m2.payload), { level: 9 }));
}
/** liteFiles without holding the event loop (gzip on libuv's pool, the mask in yielding bands): the server's. */
export async function liteFilesAsync(full: Map<string, Uint8Array>): Promise<Lite> {
  const [tb, mb] = await Promise.all([gunzipA(full.get('data/terrain.bin.gz')!), gunzipA(full.get('data/groundmask.bin.gz')!)]);
  const t = readSfb1(tb), m = readSfb1(mb);
  const t2 = liteTerrain(t.header, t.payload); await tick();
  const m2 = await liteMaskYielding(m.header, m.payload);
  const [tz, mz] = await Promise.all([gzipA(writeSfb1(t2.header, t2.payload), { level: 9 }), gzipA(writeSfb1(m2.header, m2.payload), { level: 9 })]);
  return liteRest(full, t, t2, m, m2, tz, mz);
}

function liteRest(full: Map<string, Uint8Array>, t: Sfb, t2: Sfb, m: Sfb, m2: Sfb, tz: Uint8Array, mz: Uint8Array): Lite {
  const files = new Map(full);
  files.set('data/terrain.bin.gz', tz);
  files.set('data/groundmask.bin.gz', mz);
  const g = JSON.parse(new TextDecoder().decode(full.get('geodata.json')!));
  g.PKG.variant = LITE;
  g.PKG.window = { ...g.PKG.window, variant: LITE, full: true };
  g.PKG.lite = { of: 'full', terrainCell: t2.header.cell, maskCell: m2.header.cell };
  files.set('geodata.json', new TextEncoder().encode(JSON.stringify(sortKeys(g)) + '\n'));
  files.delete('geodata.js'); files.delete('manifest.json');
  return { files, stats: { terrain: [t.header.w, t.header.h, t2.header.w, t2.header.h], mask: [m.header.w, m.header.h, m2.header.w, m2.header.h] } };
}

/**
 * Make (once) the lite bundle of a whole town stored here: bundles/{build}/{place}/{tilesId}/lite/, from .../full/.
 * 'had' when it is stored already, null when there is no whole-town bundle to make it from.
 */
const making = new Map<string, Promise<'made' | 'had' | null>>();
export function ensureLite(store: TileStore, build: string, place: string, tilesId: string): Promise<'made' | 'had' | null> {
  const id = bundleKey(build, place, tilesId, LITE, 'bundle.json');
  let p = making.get(id);
  if (!p) { p = makeLite(store, build, place, tilesId).finally(() => making.delete(id)); making.set(id, p); }
  return p;
}
async function makeLite(store: TileStore, build: string, place: string, tilesId: string): Promise<'made' | 'had' | null> {
  const key = (v: string, f: string) => bundleKey(build, place, tilesId, v, f);
  if (store.has(key(LITE, 'bundle.json'))) return 'had';
  const bj = store.get(key('full', 'bundle.json'));
  if (!bj) return null;
  const list = JSON.parse(bj.body.toString('utf8')) as { format: string; files: Record<string, { sha256: string; bytes: number }>; [k: string]: unknown };
  const full = new Map<string, Uint8Array>();
  for (const name of Object.keys(list.files)) {
    const g = store.get(key('full', name));
    if (!g) return null;
    full.set(name, new Uint8Array(g.body.buffer, g.body.byteOffset, g.body.byteLength));
  }
  const { files } = await liteFilesAsync(full);
  // (its far tiles in one file, farpack.ts, when the full bundle has none: from this store's far tiles, by the keys the
  // bundle lists; a tile not stored here leaves the pack out, and the engine asks for the tiles one by one as before)
  if (!files.has(PACK_FILE)) {
    const g = JSON.parse(new TextDecoder().decode(files.get('geodata.json')!));
    const far = g.PKG?.far, keys = Array.isArray(far?.tiles) ? far.tiles.map((t: { key?: unknown }) => t.key) : [];
    const bodies = keys.every((k: unknown) => typeof k === 'string') ? keys.map((k: string) => ({ key: k, got: store.get(k) })) : [];
    if (bodies.length && bodies.every((b: { got: unknown }) => b.got)) {
      const p = farPack(bodies.map((b: { key: string; got: { body: Buffer } }) => ({ key: b.key, body: new Uint8Array(b.got.body) })));
      files.set(PACK_FILE, p.bytes);
      g.PKG.far = { ...far, pack: p.pack };
      files.set('geodata.json', new TextEncoder().encode(JSON.stringify(sortKeys(g)) + '\n'));
    }
  }
  const listed: Record<string, { sha256: string; bytes: number }> = {};
  for (const [name, b] of [...files].sort(([a], [c]) => (a < c ? -1 : 1))) { store.put(key(LITE, name), b); listed[name] = { sha256: sha(b), bytes: b.length }; }
  // (the town's CityPackage is the full bundle's: the same places and roads; this server derives it from a bundle as it
  // lands, never from an upload)
  const cp = store.get(key('full', 'citypackage.json'));
  if (cp) store.put(key(LITE, 'citypackage.json'), new Uint8Array(cp.body));
  store.put(key(LITE, 'bundle.json'), new TextEncoder().encode(JSON.stringify({ ...list, variant: LITE, files: listed }, null, 1) + '\n'));
  return 'made';
}
