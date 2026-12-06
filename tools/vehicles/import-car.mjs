#!/usr/bin/env node
// Mog City: a downloaded CC BY car (Sketchfab, glTF) made into a hero car for a Story Kit world (wagmi/storyrun/glbcar.js).
// The owner, 5 Dec (Homecoming Code): "let's find another asset to include in our kit that is cool"; he downloaded the
// models himself (Sketchfab needs his sign-in), the raw downloads are never committed.
//   node tools/vehicles/import-car.mjs <id> <download.glb> <out.glb>
// For each car (CARS below): its shadow plane and any part the game draws itself dropped; every texture at most TEX px a
// side and re-encoded as WebP; welded, deduplicated, quantized and meshopt-compressed. Node names kept (glbcar.js finds
// the wheels, brakes and paint by them). The credit line and source go in the file's asset extras and in CREDITS.md.
// (needs @gltf-transform/core, /extensions, /functions, meshoptimizer and sharp in tools/vehicles/node_modules, as
// build-fleet.mjs)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, prune, dedup, weld, textureCompress, metalRough } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;

export const CARS = {
  cheetah: { title: 'Generic Supercar "Cheetah"', creator: 'mk2design', uid: 'f5420af7b30c4e8c874be33cc58724f2', tex: 2048, drop: /Shadow/i },
  goblin: { title: 'Fictional supercar - V12 Goblin', creator: 'ollitei', uid: '0a20e49ad5774d778567cb5c3f345786', tex: 2048, drop: /shadow/i },
  // (its wheels are not parts of their own: split out by geometry, split below)
  musclegt: { title: 'Muscle Car Concept', creator: 'ViktorKom', uid: 'aa5dbdc7d492478ababfd4d385b8339f', tex: 2048, drop: /shadow/i, split: { hubs: /BrakeDisk/, out: 30 } },
};
const [ID, IN, OUT] = process.argv.slice(2);
const C = CARS[ID]; if (!C || !IN || !OUT) { console.error('usage: import-car.mjs <cheetah|goblin|musclegt> <download.glb> <out.glb>'); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const raw = readFileSync(IN), doc = await io.readBinary(new Uint8Array(raw));
let dropped = 0;
for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; if (C.drop.test(n.getName()) || m.listPrimitives().some((p) => C.drop.test(p.getMaterial()?.getName() || ''))) { n.setMesh(null); dropped++; } }
doc.getRoot().getAsset().extras = {
  title: C.title, author: C.creator, license: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)', source: `https://sketchfab.com/3d-models/${C.uid}`,
  sourceSha256: createHash('sha256').update(raw).digest('hex'), changes: 'shadow plane removed; textures resized and re-encoded as WebP; welded, quantized and meshopt-compressed (tools/vehicles/import-car.mjs)',
};
// (split: a car whose wheels are merged into its other parts. The brake discs (C.split.hubs) give the four hubs (by the
// side and the end of the car each disc is on); the tyre's radius is the hub's height over the car's lowest point. Every
// triangle whose middle is within that radius of a hub's axis, on the hub's side and from the disc's inner face to
// C.split.out units beyond it, is moved into that wheel: a node MWh_<FL|FR|BL|BR> (front = +z, left = +x) holding a copy of
// each part it came from, the same transform, its own index list over the same vertices)
if (C.split) splitWheels(doc, C.split);
function splitWheels(doc, S) {
  const R = doc.getRoot(), scene = R.listScenes()[0];
  const xp = (M, q) => [M[0] * q[0] + M[4] * q[1] + M[8] * q[2] + M[12], M[1] * q[0] + M[5] * q[1] + M[9] * q[2] + M[13], M[2] * q[0] + M[6] * q[1] + M[10] * q[2] + M[14]];
  const parts = R.listNodes().filter((n) => n.getMesh());
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; const disc = [], a = [];
  for (const n of parts) { const M = n.getWorldMatrix(); for (const p of n.getMesh().listPrimitives()) { const P = p.getAttribute('POSITION'); for (let i = 0; i < P.getCount(); i++) { P.getElement(i, a); const w = xp(M, a); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], w[k]); hi[k] = Math.max(hi[k], w[k]); } if (S.hubs.test(n.getName())) disc.push(w); } } }
  const mid = lo.map((v, k) => (v + hi[k]) / 2), hubs = {};
  for (const w of disc) { const key = (w[2] > mid[2] ? 'F' : 'B') + (w[0] > mid[0] ? 'L' : 'R'); (hubs[key] ??= []).push(w); }
  if (Object.keys(hubs).length !== 4) throw new Error('split: expected 4 brake discs');
  const H = Object.fromEntries(Object.entries(hubs).map(([k, v]) => { const c = [0, 1, 2].map((i) => v.reduce((s, w) => s + w[i], 0) / v.length); const inner = Math.min(...v.map((w) => Math.abs(w[0] - mid[0]))); return [k, { c, inner, r: c[1] - lo[1] }]; }));
  const holders = {}; for (const k of Object.keys(H)) { holders[k] = R.listNodes().find((x) => x.getName() === 'MWh_' + k) || doc.createNode('MWh_' + k); scene.addChild(holders[k]); }
  let moved = 0;
  for (const n of parts) {
    const M = n.getWorldMatrix(), mesh = n.getMesh(), byWheel = {};
    for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION'), I = p.getIndices(); if (!I) continue; const A = I.getArray(), keep = [], take = {};
      const W = new Array(P.getCount()); for (let i = 0; i < P.getCount(); i++) { P.getElement(i, a); W[i] = xp(M, a); }
      for (let t = 0; t < A.length; t += 3) {
        const c = [0, 1, 2].map((k) => (W[A[t]][k] + W[A[t + 1]][k] + W[A[t + 2]][k]) / 3); let hit = null;
        for (const [k, h] of Object.entries(H)) { const dx = Math.abs(c[0] - mid[0]); if (Math.sign(c[0] - mid[0]) !== Math.sign(h.c[0] - mid[0])) continue; if (dx < h.inner - 1 || dx > h.inner + S.out) continue; if (Math.hypot(c[1] - h.c[1], c[2] - h.c[2]) <= h.r * 1.02) { hit = k; break; } }
        if (hit) (take[hit] ??= []).push(A[t], A[t + 1], A[t + 2]); else keep.push(A[t], A[t + 1], A[t + 2]);
      }
      if (!Object.keys(take).length) continue;
      const IT = A.constructor;
      for (const [k, idx] of Object.entries(take)) { const q = doc.createPrimitive().setMaterial(p.getMaterial()).setIndices(doc.createAccessor().setType('SCALAR').setArray(new IT(idx)).setBuffer(I.getBuffer())); for (const sem of p.listSemantics()) q.setAttribute(sem, p.getAttribute(sem)); (byWheel[k] ??= []).push(q); moved += idx.length / 3; }
      p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new IT(keep)).setBuffer(I.getBuffer()));
    }
    for (const [k, ps] of Object.entries(byWheel)) { const m2 = doc.createMesh(n.getName() + '_' + k); for (const q of ps) m2.addPrimitive(q); const c2 = doc.createNode(n.getName() + '_' + k).setMesh(m2).setMatrix(M); holders[k].addChild(c2); }
  }
  console.error('split: moved', moved, 'triangles into 4 wheels; hubs', JSON.stringify(Object.fromEntries(Object.entries(H).map(([k, h]) => [k, h.c.map((v) => +v.toFixed(1))]))), 'tyre r', H.FL.r.toFixed(1));
}
// (an older file's specular-glossiness materials (KHR_materials_pbrSpecularGlossiness, which three.js no longer reads)
// converted to metal-roughness first, their textures with them)
if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'KHR_materials_pbrSpecularGlossiness')) await doc.transform(metalRough());
await doc.transform(prune({ keepAttributes: true }), weld(), dedup());
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [C.tex, C.tex], quality: 86 }));
await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(OUT, doc);
console.log(JSON.stringify({ id: ID, dropped, bytes: readFileSync(OUT).length, sourceSha256: doc.getRoot().getAsset().extras.sourceSha256.slice(0, 16) }));
