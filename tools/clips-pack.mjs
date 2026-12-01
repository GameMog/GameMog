#!/usr/bin/env node
// A character GLB cut down to what its clips need: the skeleton (nodes, skins with their bind matrices) and every
// animation, with each skinned mesh replaced by a one-triangle stand-in on the same skin (wagmi/retarget.js rigOf reads a
// skinned mesh's skeleton and bind pose), no materials, textures or images. For a world whose hero and cast are forged
// bodies Dan's own mesh and textures are never drawn: only his clips are retargeted onto them (storyrun/pack.js
// heroGLTF, cast.js clipsOfDan). Hotel Week round 3 (phone budget): dan.glb 3.67 MB -> assets/anim/dan-clips.glb.
//   node tools/clips-pack.mjs assets/characters/dan.glb assets/anim/dan-clips.glb
// The binary is repacked with only the views kept; views under EXT_meshopt_compression keep their compressed bytes (the
// fallback buffer they name has no data in a GLB and is left as declared).
import { readFileSync, writeFileSync } from 'node:fs';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('usage: clips-pack.mjs <in.glb> <out.glb>'); process.exit(2); }
const b = readFileSync(src);
if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
const binAt = 20 + jl, binLen = b.readUInt32LE(binAt), bin = b.subarray(binAt + 8, binAt + 8 + binLen);
const MO = 'EXT_meshopt_compression';

// the accessors kept: the animations' inputs and outputs, the skins' bind matrices
const keepAcc = new Set();
for (const a of j.animations || []) for (const s of a.samplers) { keepAcc.add(s.input); keepAcc.add(s.output); }
for (const s of j.skins || []) if (s.inverseBindMatrices != null) keepAcc.add(s.inverseBindMatrices);
const keepView = new Set([...keepAcc].map((i) => j.accessors[i].bufferView).filter((v) => v != null));

// the new binary: each kept view's stored bytes (a meshopt view's compressed bytes), 4-aligned
const parts = []; let off = 0;
const put = (buf) => { const at = off; parts.push(buf); off += buf.length; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } return at; };
const viewMap = new Map(), views = [];
for (const [i, v] of j.bufferViews.entries()) {
  if (!keepView.has(i)) continue;
  const nv = JSON.parse(JSON.stringify(v));
  if (v.extensions?.[MO]) { const e = v.extensions[MO]; if (e.buffer !== 0) throw new Error('meshopt data outside the GLB'); nv.extensions[MO].byteOffset = put(bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength)); }
  else { if (v.buffer !== 0) throw new Error('view outside the GLB'); nv.byteOffset = put(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); }
  viewMap.set(i, views.length); views.push(nv);
}
const accMap = new Map(), accessors = [];
for (const [i, a] of j.accessors.entries()) { if (!keepAcc.has(i)) continue; const na = { ...a }; if (a.bufferView != null) na.bufferView = viewMap.get(a.bufferView); accMap.set(i, accessors.length); accessors.push(na); }

// the stand-in triangle: three points at the origin's height, all on the skin's first joint
const tri = Buffer.alloc(36 + 12 + 48);
[0, 0, 0, 0.01, 0, 0, 0, 0.01, 0].forEach((x, i) => tri.writeFloatLE(x, i * 4));
for (let i = 0; i < 3; i++) { tri.writeFloatLE(1, 48 + i * 16); }
const triAt = put(tri);
const tv = (o, n, stride) => { views.push({ buffer: 0, byteOffset: triAt + o, byteLength: n, ...(stride ? { byteStride: stride } : {}) }); return views.length - 1; };
const vPos = tv(0, 36), vJ = tv(36, 12), vW = tv(48, 48);
accessors.push({ bufferView: vPos, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [0.01, 0.01, 0] });
const aPos = accessors.length - 1;
accessors.push({ bufferView: vJ, componentType: 5121, count: 3, type: 'VEC4' });
const aJ = accessors.length - 1;
accessors.push({ bufferView: vW, componentType: 5126, count: 3, type: 'VEC4' });
const aW = accessors.length - 1;
const meshes = [{ name: 'clips-standin', primitives: [{ attributes: { POSITION: aPos, JOINTS_0: aJ, WEIGHTS_0: aW }, mode: 4 }] }];

const out = { ...j, accessors, bufferViews: views, meshes };
for (const k of ['images', 'textures', 'samplers', 'materials']) delete out[k];
out.nodes = j.nodes.map((n) => (n.mesh != null ? { ...n, mesh: 0 } : n));
out.skins = j.skins.map((s) => ({ ...s, inverseBindMatrices: s.inverseBindMatrices != null ? accMap.get(s.inverseBindMatrices) : undefined }));
out.animations = j.animations.map((a) => ({ ...a, samplers: a.samplers.map((s) => ({ ...s, input: accMap.get(s.input), output: accMap.get(s.output) })) }));
const usedExt = new Set(); if (views.some((v) => v.extensions?.[MO])) usedExt.add(MO);
if (accessors.some((a) => a.normalized || (a.componentType !== 5126 && a.type !== 'SCALAR' && a.componentType !== 5121))) usedExt.add('KHR_mesh_quantization');
out.extensionsUsed = (j.extensionsUsed || []).filter((e) => usedExt.has(e));
out.extensionsRequired = (j.extensionsRequired || []).filter((e) => usedExt.has(e));
if (!out.extensionsUsed.length) delete out.extensionsUsed; if (!out.extensionsRequired?.length) delete out.extensionsRequired;
out.buffers = j.buffers.map((x, i) => (i === 0 ? { byteLength: off } : x));
out.asset = { ...j.asset, extras: { ...(j.asset?.extras || {}), clipsOnly: { from: src.split('/').pop(), tool: 'tools/clips-pack.mjs' } } };

const js = Buffer.from(JSON.stringify(out)), jp = Buffer.alloc((4 - (js.length % 4)) % 4, 0x20), bp = Buffer.concat(parts);
const total = 12 + 8 + js.length + jp.length + 8 + bp.length, o = Buffer.alloc(total);
o.writeUInt32LE(0x46546c67, 0); o.writeUInt32LE(2, 4); o.writeUInt32LE(total, 8);
o.writeUInt32LE(js.length + jp.length, 12); o.writeUInt32LE(0x4e4f534a, 16); js.copy(o, 20); jp.copy(o, 20 + js.length);
const bAt = 20 + js.length + jp.length; o.writeUInt32LE(bp.length, bAt); o.writeUInt32LE(0x004e4942, bAt + 4); bp.copy(o, bAt + 8);
writeFileSync(dst, o);
console.log(JSON.stringify({ in: b.length, out: o.length, animations: out.animations.length, skins: out.skins.length, json: js.length }));
