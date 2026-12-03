#!/usr/bin/env node
// Goonstown B1: Low Sun's coupe (github.com/Nizm/low-sun car/coupe.glb, by Lovis Odin, used with permission of the
// author; not covered by Low Sun's MIT licence) made into a traffic car for Mog City (wagmi/crash/coupe-traffic.js):
//   body   every part but the wheels and the cabin's inside, one primitive: COLOR_0 its material's colour, _LAMP (vec4)
//          x 1 on the paint (the instance's colour), y the lamp (1 head, 2 tail, 3 amber), z metalness, w roughness;
//          the glass made a dark tinted shell, the interior left out (opaque glass, as the town fleet's)
//   wheel  one wheel (wheel_FL) about its hub
// simplified with meshoptimizer per material (detail kept at colour edges), quantized and meshopt-compressed.
//   node tools/vehicles/lowsun-coupe.mjs <coupe.glb> <out.glb> <body tris> <wheel tris>
// (needs @gltf-transform/core, /extensions, /functions and meshoptimizer in tools/vehicles/node_modules, as build-fleet.mjs)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [SRC, OUT, BODY = '16000', WHEEL = '1400'] = process.argv.slice(2);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const src = await io.read(SRC);
// the materials refinished for Mog City's PBR: [r, g, b], paint?, lamp, metal, rough (the colours as the source's, sRGB)
const MAT = {
  paint: [[1, 1, 1], 1, 0, 0.55, 0.28], chrome: [[0.78, 0.78, 0.8], 0, 0, 1, 0.12], reflector: [[0.85, 0.85, 0.85], 0, 0, 1, 0.15],
  black: [[0.02, 0.02, 0.025], 0, 0, 0, 0.5], under: [[0.015, 0.015, 0.015], 0, 0, 0, 0.9], glass: [[0.035, 0.045, 0.05], 0, 0, 0.2, 0.06],
  lens_clear: [[0.9, 0.9, 0.88], 0, 1, 0, 0.08], lens_red: [[0.5, 0.02, 0.02], 0, 2, 0, 0.1], lens_amber: [[0.85, 0.35, 0.03], 0, 3, 0, 0.1],
  rubber: [[0.025, 0.025, 0.025], 0, 0, 0, 0.8], wheel_metal: [[0.7, 0.7, 0.72], 0, 0, 1, 0.2], brake: [[0.3, 0.29, 0.28], 0, 0, 1, 0.45],
  interior_dark: [[0.03, 0.03, 0.03], 0, 0, 0, 0.7], leather: [[0.3, 0.2, 0.12], 0, 0, 0, 0.55], wood: [[0.2, 0.08, 0.03], 0, 0, 0, 0.3], dial: [[0.6, 0.6, 0.55], 0, 0, 0, 0.5],
};
const SKIP = /^(interior_|ext_antenna|ext_wipers)/;
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function gather(filter, center = [0, 0, 0]) {
  const parts = [];
  for (const n of src.getRoot().listNodes()) {
    if (!filter(n.getName())) continue;
    const m = n.getMesh(); if (!m) continue;
    const t = n.getWorldMatrix();
    for (const p of m.listPrimitives()) {
      const name = p.getMaterial()?.getName() || 'black';
      if (n.getName() === 'body_inner' && name !== 'under') continue;
      const P = p.getAttribute('POSITION').getArray(), N = p.getAttribute('NORMAL').getArray();
      const I = p.getIndices() ? p.getIndices().getArray() : Uint32Array.from({ length: P.length / 3 }, (_, i) => i);
      const pos = new Float32Array(P.length), nor = new Float32Array(N.length);
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2];
        pos[i] = t[0] * x + t[4] * y + t[8] * z + t[12] - center[0]; pos[i + 1] = t[1] * x + t[5] * y + t[9] * z + t[13] - center[1]; pos[i + 2] = t[2] * x + t[6] * y + t[10] * z + t[14] - center[2];
        const a = N[i], b = N[i + 1], c = N[i + 2]; let nx = t[0] * a + t[4] * b + t[8] * c, ny = t[1] * a + t[5] * b + t[9] * c, nz = t[2] * a + t[6] * b + t[10] * c; const l = Math.hypot(nx, ny, nz) || 1;
        nor[i] = nx / l; nor[i + 1] = ny / l; nor[i + 2] = nz / l;
      }
      parts.push({ name, pos, nor, idx: Uint32Array.from(I) });
    }
  }
  return parts;
}
function simplify(parts, budget) {
  const total = parts.reduce((a, p) => a + p.idx.length / 3, 0), ratio = Math.min(1, budget / total);
  let out = 0;
  for (const p of parts) {
    const target = Math.max(12, Math.floor(p.idx.length * ratio / 3) * 3);
    if (target < p.idx.length) {
      // (the normals weighed in, so the creases and the lamps' rims stay)
      const [ix] = MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, p.nor, 3, [0.5, 0.5, 0.5], null, target, 0.05, []);
      p.idx = ix;
    }
    out += p.idx.length / 3;
  }
  return out;
}
function build(doc, buffer, parts, meshName) {
  let nv = 0, ni = 0; for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), k = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let v0 = 0, i0 = 0;
  for (const p of parts) {
    const M = MAT[p.name] || MAT.black, n = p.pos.length / 3;
    pos.set(p.pos, v0 * 3); nor.set(p.nor, v0 * 3);
    for (let i = 0; i < n; i++) { col.set(M[0].map(lin), (v0 + i) * 3); k.set([M[1], M[2], M[3], M[4]], (v0 + i) * 4); }
    for (let j = 0; j < p.idx.length; j++) idx[i0 + j] = p.idx[j] + v0;
    v0 += n; i0 += p.idx.length;
  }
  const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc(pos, 'VEC3')).setAttribute('NORMAL', acc(nor, 'VEC3')).setAttribute('COLOR_0', acc(col, 'VEC3')).setAttribute('_LAMP', acc(k, 'VEC4')).setIndices(acc(idx, 'SCALAR'))
    .setMaterial(doc.createMaterial(meshName));
  return doc.createNode(meshName).setMesh(doc.createMesh(meshName).addPrimitive(prim));
}
const doc = new Document(); const buffer = doc.createBuffer();
const body = gather((n) => !/^wheel_/.test(n) && !SKIP.test(n));
const wheelNode = src.getRoot().listNodes().find((n) => n.getName() === 'wheel_FL');
const wheel = gather((n) => n === 'wheel_FL', wheelNode.getTranslation());
const bt = simplify(body, +BODY), wt = simplify(wheel, +WHEEL);
// (its size: the box of the body, for the traffic's collision and the lamps)
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of body) for (let i = 0; i < p.pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p.pos[i + a]); mx[a] = Math.max(mx[a], p.pos[i + a]); }
const scene = doc.createScene('coupe');
scene.addChild(build(doc, buffer, body, 'body')); scene.addChild(build(doc, buffer, wheel, 'wheel'));
doc.getRoot().setDefaultScene(scene);
const wheels = src.getRoot().listNodes().filter((n) => /^wheel_/.test(n.getName())).map((n) => [n.getName(), n.getTranslation().map((v) => +v.toFixed(3))]);
scene.setExtras({ source: 'Low Sun coupe.glb (Lovis Odin), used with permission', box: { min: mn.map((v) => +v.toFixed(3)), max: mx.map((v) => +v.toFixed(3)) }, wheels, tris: { body: bt, wheel: wt } });
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(OUT, doc);
console.log(JSON.stringify({ out: OUT, body: bt, wheel: wt, box: { mn, mx }, wheels }));
