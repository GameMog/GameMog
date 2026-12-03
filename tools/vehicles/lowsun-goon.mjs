#!/usr/bin/env node
// Goonstown: the Goon car, the Goon Squad's chase car, made from Low Sun's coupe (github.com/Nizm/low-sun car/coupe.glb, by
// Lovis Odin, used with permission of the author; not covered by Low Sun's MIT licence): matte charcoal, every bright
// part blacked out, the windows tinted near black, a steel push bar on the nose. In the Hotel Week car format
// (wagmi/storyrun/vehicles/hotel-cars.js): node 'body' parts by material (Paint, Trim, Glass, Headlight, Tail_light,
// Interior...), the wheels 'wheel_FL/FR/BL/BR' pivoted on their hubs, 'seat_driver' / 'seat_passenger' marks; nose +z,
// left +x, tyres on y = 0. Simplified with meshoptimizer, quantized and meshopt-compressed.
//   node tools/vehicles/lowsun-goon.mjs <coupe.glb> <out.glb> [ratio 0.3]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { simplify, weld, reorder, quantize, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [SRC, OUT, RATIO = '0.3'] = process.argv.slice(2);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(SRC), root = doc.getRoot(), buf = root.listBuffers()[0];
// the finish: [name, colour (linear), metal, rough, emissive]
const FIN = {
  paint: ['Paint', [0.028, 0.03, 0.033], 0.25, 0.68], chrome: ['Trim', [0.012, 0.012, 0.014], 0.6, 0.38], reflector: ['Trim', [0.012, 0.012, 0.014], 0.6, 0.38],
  wheel_metal: ['Rim', [0.02, 0.02, 0.022], 0.7, 0.32], glass: ['Glass', [0.004, 0.005, 0.006], 0.1, 0.04], black: ['Black', [0.006, 0.006, 0.007], 0, 0.5],
  lens_clear: ['Headlight', [0.8, 0.8, 0.78], 0, 0.08, [1, 0.95, 0.85]], lens_red: ['Tail_light', [0.25, 0.005, 0.005], 0, 0.1, [0.6, 0.02, 0.01]], lens_amber: ['Indicator', [0.4, 0.12, 0.01], 0, 0.1],
};
for (const m of root.listMaterials()) {
  const f = FIN[m.getName()]; if (!f) continue;
  m.setName(f[0]).setBaseColorFactor([...f[1], 1]).setMetallicFactor(f[2]).setRoughnessFactor(f[3]);
  if (f[4]) m.setEmissiveFactor(f[4]);
}
// (wheel_RL/RR -> BL/BR, as the format names them)
for (const n of root.listNodes()) { const nm = n.getName(); if (nm === 'wheel_RL') n.setName('wheel_BL'); if (nm === 'wheel_RR') n.setName('wheel_BR'); }
// the push bar: two uprights and two rails of square steel tube across the nose, its own material
const steel = doc.createMaterial('Pushbar').setBaseColorFactor([0.02, 0.02, 0.022, 1]).setMetallicFactor(0.55).setRoughnessFactor(0.45);
function box(cx, cy, cz, hx, hy, hz) {
  const P = [], N = [], I = [];
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  const h = [hx, hy, hz];
  for (const [n, u, v] of faces) {
    const b = P.length / 3;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let k = 0; k < 3; k++) P.push([cx, cy, cz][k] + (n[k] + u[k] * a + v[k] * c) * h[k]); N.push(...n); }
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], same = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0;
    I.push(...(same ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2]));
  }
  return { P, N, I };
}
const parts = [box(0.42, 0.5, 2.5, 0.035, 0.24, 0.035), box(-0.42, 0.5, 2.5, 0.035, 0.24, 0.035), box(0, 0.36, 2.53, 0.56, 0.035, 0.035), box(0, 0.66, 2.53, 0.5, 0.035, 0.035), box(0.42, 0.42, 2.38, 0.03, 0.03, 0.15), box(-0.42, 0.42, 2.38, 0.03, 0.03, 0.15)];
const P = [], N = [], I = []; for (const p of parts) { const b = P.length / 3; P.push(...p.P); N.push(...p.N); I.push(...p.I.map((i) => i + b)); }
const acc = (a, t) => doc.createAccessor().setArray(a).setType(t).setBuffer(buf);
const barPrim = doc.createPrimitive().setAttribute('POSITION', acc(new Float32Array(P), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(N), 'VEC3')).setIndices(acc(new Uint32Array(I), 'SCALAR')).setMaterial(steel);
// (the source's vertex colours are white: dropped, so the finishes are the materials' alone)
for (const p of root.listMeshes().flatMap((m) => m.listPrimitives())) if (p.getAttribute('COLOR_0')) p.setAttribute('COLOR_0', null);
const scene = root.getDefaultScene() || root.listScenes()[0];
// (the phone copy, ratio under 0.2: the cabin's seats, dash and tub left out (the glass is near black) and a looser error)
const PHONE = +RATIO < 0.2;
if (PHONE) for (const n of root.listNodes()) if (/^interior_|^ext_(antenna|wipers|handle|vents)/.test(n.getName())) n.dispose();
// every static part under one 'body' node (the format's), the wheels and seats beside it
const body = doc.createNode('body');
for (const n of [...scene.listChildren()]) if (!/^wheel_/.test(n.getName())) { scene.removeChild(n); body.addChild(n); }
body.addChild(doc.createNode('pushbar').setMesh(doc.createMesh('pushbar').addPrimitive(barPrim)));
scene.addChild(body);
scene.addChild(doc.createNode('seat_driver').setTranslation([0.38, 0.32, -0.25]));
scene.addChild(doc.createNode('seat_passenger').setTranslation([-0.38, 0.32, -0.25]));
await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +RATIO, error: PHONE ? 0.02 : 0.002 }), prune(), reorder({ encoder: MeshoptEncoder }), quantize());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(OUT, doc);
let tris = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() || 0) / 3;
console.log(JSON.stringify({ out: OUT, tris: Math.round(tris), materials: root.listMaterials().map((m) => m.getName()) }));
