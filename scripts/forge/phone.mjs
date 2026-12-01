// THE CHARACTER FORGE: the phone copy of a person (phone-ready story worlds, Workstream C1). A second, lighter GLB of a
// stored body that Mog City loads on a phone (wagmi/storyrun/pack.js: glbPhone on the phone/low tier on a touch phone),
// on a platform (env-node.mjs / env-browser.mjs), no Node API. Made from the stored (desktop) body, never from the sheet:
//  - every texture at most PHONE.tex px a side (the face's too: a phone shows a face at a few hundred px), decoded and
//    kept as PNG so diet() can halve it again and re-encode it as WebP
//  - (meshoptimizer's simplifier) the triangles of every primitive that may lose some, until the person is near
//    PHONE.tris: never the face's (skin, eyes, brows, lashes, teeth, mouth: face.js finds the lips and lids by geometry),
//    never a primitive with morph targets, open edges locked (hair cards, the seams between cloth pieces), at most
//    PHONE.error of the primitive's size moved, never under PHONE.minRatio of its triangles
//  - then diet() (diet.mjs) with the phone budget, PHONE.budget: the same WebP, meshopt and node rules as every body
//   phoneDiet(glb: Uint8Array, env, opt?) -> { glb: Uint8Array, tris: { before, after }, bytes: { before, after } }
import { diet } from './diet.mjs';

export const PHONE = { tex: 1024, tris: 40_000, budget: Math.round(1.5 * 1048576), error: 0.01, minRatio: 0.25 };
const FACE = /^(skin|eyes?|iris|lashes|brows|teeth|teethUp|teethLow|tongue|mouth)/i;

const trisOf = (p) => { const i = p.getIndices(); return (i ? i.getCount() : p.getAttribute('POSITION')?.getCount() ?? 0) / 3; };

export async function phoneDiet(srcGlb, env, opt = {}) {
  const P = { ...PHONE, ...opt };
  const { ALL_EXTENSIONS } = env.gltf.extensions, F = env.gltf.functions, { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = env.meshopt;
  await MeshoptDecoder.ready; await MeshoptEncoder.ready; if (MeshoptSimplifier) await MeshoptSimplifier.ready;
  const io = new env.IO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const doc = await io.readBinary(srcGlb);
  doc.setLogger({ debug() {}, info() {}, warn: (m) => env.log('warn', m), error: (m) => env.log('err', m) });
  const root = doc.getRoot();
  // (the textures: at most P.tex a side, as PNG for diet())
  for (const t of root.listTextures()) {
    const img = t.getImage(); if (!img) continue;
    const { info } = await env.sharp(img).raw().toBuffer({ resolveWithObject: true });
    const big = Math.max(info.width, info.height), k = big > P.tex ? P.tex / big : 1;
    const W = Math.max(1, Math.round(info.width * k)), H = Math.max(1, Math.round(info.height * k));
    if (k === 1 && /^image\/(png|jpeg)$/.test(t.getMimeType())) continue;
    const png = await (k === 1 ? env.sharp(img) : env.sharp(img).resize(W, H)).png().toBuffer();
    t.setImage(new Uint8Array(png.buffer ?? png, png.byteOffset ?? 0, png.byteLength)).setMimeType('image/png').setURI((t.getURI() || '').replace(/\.(webp|jpe?g|ktx2)$/i, '.png'));
  }
  if (!root.listTextures().some((t) => t.getMimeType() === 'image/webp')) root.listExtensionsUsed().find((e) => e.extensionName === 'EXT_texture_webp')?.dispose();
  // (the triangles)
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  const before = prims.reduce((a, p) => a + trisOf(p), 0);
  const free = prims.filter((p) => p.getMode() === 4 && !p.listTargets().length && !(P.face || FACE).test(p.getMaterial()?.getName() ?? ''));
  const kept = before - free.reduce((a, p) => a + trisOf(p), 0), loose = before - kept;
  if (MeshoptSimplifier && F.simplifyPrimitive && loose > 0 && before > P.tris) {
    // (opt.ratios { materialRegex: ratio }, HW standard human fix pass: a part's own share, the rest share what is left.
    // Det. Doug's lean copy spent 14k of its 30k triangles on his boots (laces, eyelets) and 1.2k on his jacket, whose
    // open fronts then read torn on a phone; the boots at 0.06 give the jacket and the shirt 2.5x theirs. Without it, as before)
    const own = (p) => { if (!P.ratios) return null; const n = p.getMaterial()?.getName() ?? ''; for (const [k, r] of Object.entries(P.ratios)) if (new RegExp(k).test(n)) return r; return null; };
    const fixedT = free.reduce((a, p) => a + (own(p) != null ? trisOf(p) : 0), 0), fixedKeep = free.reduce((a, p) => a + (own(p) != null ? trisOf(p) * own(p) : 0), 0);
    const ratio = Math.min(1, Math.max(P.minRatio, (P.tris - kept - fixedKeep) / Math.max(1, loose - fixedT)));
    if (ratio < 1 || fixedT) for (const p of free) { const r = own(p) ?? ratio; if (r >= 1) continue;
      if (F.dequantizePrimitive) F.dequantizePrimitive(p, { pattern: /^(POSITION|NORMAL|TANGENT)$/ });
      if (F.weldPrimitive) F.weldPrimitive(p, {});
      F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: r, error: own(p) != null ? Math.max(P.error, 0.05) : P.error, lockBorder: true });
    }
  }
  const after = prims.reduce((a, p) => a + trisOf(p), 0);
  const mid = await io.writeBinary(doc);
  const out = await diet(mid, env, { budget: P.budget, resample: false, partial: true });
  return { glb: out, tris: { before: Math.round(before), after: Math.round(after) }, bytes: { before: srcGlb.length, after: out.length } };
}
