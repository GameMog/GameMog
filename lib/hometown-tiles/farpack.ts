/**
 * A bundle's far tiles in ONE file (phone-ready story worlds, Workstream C3): the TypeScript twin of MogCity
 * tools/hometown/farpack.py. A town's far field is ~150 far tiles, each its own request by store key (Mog City
 * cities/pkg/js/pkg-far.js); the pack holds the same bodies (each the gzip of its SFB1 file, as stored) behind an index:
 *   data/far-pack.bin   'HFP1' + uint32 LE n + n bytes of JSON (padded with spaces to 4) + the bodies, back to back;
 *                       JSON { format: 'hometown-far-pack', version: 1, tiles: [{ key, off, len }] } (off from the first body)
 *   PKG.far.pack        { url: 'data/far-pack.bin', bytes, sha256, tiles }   (the engine falls back to the keys without it)
 */
import { createHash } from 'node:crypto';

export const PACK_FILE = 'data/far-pack.bin';

export function farPack(entries: { key: string; body: Uint8Array }[]): { bytes: Uint8Array; pack: { url: string; bytes: number; sha256: string; tiles: number } } {
  let off = 0;
  const tiles = entries.map((e) => { const t = { key: e.key, len: e.body.length, off }; off += e.body.length; return t; });
  const js = new TextEncoder().encode(JSON.stringify({ format: 'hometown-far-pack', tiles, version: 1 }));
  const pad = (4 - (js.length % 4)) % 4, out = new Uint8Array(8 + js.length + pad + off);
  out.set([0x48, 0x46, 0x50, 0x31]); new DataView(out.buffer).setUint32(4, js.length + pad, true);
  out.set(js, 8); out.fill(0x20, 8 + js.length, 8 + js.length + pad);
  let at = 8 + js.length + pad;
  for (const e of entries) { out.set(e.body, at); at += e.body.length; }
  return { bytes: out, pack: { url: PACK_FILE, bytes: out.length, sha256: createHash('sha256').update(out).digest('hex'), tiles: tiles.length } };
}
