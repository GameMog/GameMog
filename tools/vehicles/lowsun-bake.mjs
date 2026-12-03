#!/usr/bin/env node
// Goonstown B2: one of Low Sun's traffic cars baked to a mesh. Low Sun draws its traffic cars by ray-marching a signed
// distance field (src/sh_car.js map(); github.com/Nizm/low-sun, the code MIT, Copyright (c) 2026 Lovis Odin): its three
// body styles (uShape.x 0 fastback, 1 three-box saloon, 2 estate). Here map() itself is evaluated on a 2 cm grid in a
// WebGL2 fragment pass (headless Chrome), the surface extracted by surface nets in the page, its normals from the field's
// gradient, each vertex's material from map()'s gMat (1 paint, 2 tyre/wheel, 3 trim, 4 exhaust, 5 lens, 6 plate; the
// glasshouse by height), the wheels cut out (one, centred on its hub, as the traffic skin spins it), then simplified
// per material with meshoptimizer and written in the traffic-skin format of lowsun-coupe.mjs (body: COLOR_0 + _LAMP;
// wheel). No texture, no lettering (the plate's digits are shading, not geometry).
//   node tools/vehicles/lowsun-bake.mjs <low-sun src dir> <out.glb> [style 0|1|2] [body tris] [wheel tris] [step m]
// (needs @gltf-transform and meshoptimizer in tools/vehicles/node_modules, as build-fleet.mjs; Chrome)
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { EXTMeshoptCompression, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { reorder, quantize, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [SRC, OUT, STYLE = '0', BODY = '9000', WHEEL = '700', STEP = '0.02'] = process.argv.slice(2);
const { CAR_FS } = await import(resolve(SRC, 'src/sh_car.js'));
const fsHead = CAR_FS.slice(0, CAR_FS.indexOf('void main'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// (a machine's shared Chrome slot script, if it has one: CHROME_SLOT=<path to a take|give script>)
const SLOT = process.env.CHROME_SLOT || '';
const st = +STEP, X0 = -1.06, Y0 = -0.04, Z0 = -2.58, NX = Math.ceil(2.12 / st) + 1, NY = Math.ceil(1.56 / st) + 1, NZ = Math.ceil(5.16 / st) + 1;
// ---- the page's part: the field on the grid, then surface nets
const PAGE = `(async () => {
  const NX = ${NX}, NY = ${NY}, NZ = ${NZ}, COLS = Math.ceil(Math.sqrt(NZ)), ROWS = Math.ceil(NZ / COLS);
  const cv = document.createElement('canvas'); cv.width = NX * COLS; cv.height = NY * ROWS;
  const gl = cv.getContext('webgl2'); if (!gl) return { err: 'no webgl2' };
  if (!gl.getExtension('EXT_color_buffer_float')) return { err: 'no float target' };
  const vs = '#version 300 es\\nin vec2 aP; out vec3 vWorld; void main(){ vWorld = vec3(0.0); gl_Position = vec4(aP, 0.0, 1.0); }';
  const fs = ${JSON.stringify(fsHead)} + 'uniform vec3 uG0; uniform float uSt; void main(){ ivec2 px = ivec2(gl_FragCoord.xy); int sx = px.x % ' + NX + ', tile = px.x / ' + NX + ', sy = px.y % ' + NY + ', trow = px.y / ' + NY + '; int iz = trow * ' + COLS + ' + tile; if (iz >= ' + NZ + ') { o = vec4(9.0); return; } vec3 p = uG0 + vec3(float(sx), float(sy), float(iz)) * uSt; gMat = 0.0; float d = map(p); o = vec4(d, gMat, 0.0, 1.0); }';
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  console.log('compile start'); const tc = performance.now();
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return { err: gl.getProgramInfoLog(pr) };
  console.log('linked ' + Math.round(performance.now() - tc) + ' ms');
  gl.useProgram(pr);
  const set3 = (n, a) => { const l = gl.getUniformLocation(pr, n); if (l) gl.uniform3f(l, ...a); };
  set3('uG0', [${X0}, ${Y0}, ${Z0}]); gl.uniform1f(gl.getUniformLocation(pr, 'uSt'), ${st}); set3('uShape', [${+STYLE}, 0, 0.37]);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, cv.width, cv.height);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, cv.width, cv.height);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'aP'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  // (a strip of the atlas at a time, finished before the next, so no single draw runs long enough for the GPU's watchdog)
  gl.enable(gl.SCISSOR_TEST);
  const px = new Float32Array(cv.width * cv.height * 4), strip = new Float32Array(cv.width * 4 * 4);
  for (let y0 = 0; y0 < cv.height; y0 += 4) {
    const h = Math.min(4, cv.height - y0);
    gl.scissor(0, y0, cv.width, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, y0, cv.width, h, gl.RGBA, gl.FLOAT, strip); px.set(strip.subarray(0, cv.width * h * 4), y0 * cv.width * 4);
    if (y0 % 64 === 0) { console.log('strip ' + y0 + '/' + cv.height + ' ' + Math.round(performance.now() - tc) + ' ms'); await new Promise((r) => setTimeout(r, 0)); }
  }
  if (gl.isContextLost()) return { err: 'context lost' };
  const D = new Float32Array(NX * NY * NZ), MT = new Uint8Array(NX * NY * NZ), I = (x, y, z) => (z * NY + y) * NX + x;
  for (let z = 0; z < NZ; z++) { const tx = (z % COLS) * NX, ty = Math.floor(z / COLS) * NY; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const o = ((ty + y) * cv.width + tx + x) * 4; D[I(x, y, z)] = px[o]; MT[I(x, y, z)] = Math.round(px[o + 1]); } }
  const b64 = (u8) => { let out = ''; for (let i = 0; i < u8.length; i += 0x8000) out += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(out); };
  window.__bake = { D: b64(new Uint8Array(D.buffer)), MT: b64(MT) };
  return { DL: window.__bake.D.length, ML: window.__bake.MT.length, grid: [NX, NY, NZ] };
})()`;

const slot = SLOT ? execFileSync('zsh', [SLOT, 'take', 'lowsun-bake'], { encoding: 'utf8' }).trim() : '-';
if (!slot || slot === 'NONE') { console.error('no chrome slot'); process.exit(4); }
const dir = mkdtempSync(join(tmpdir(), 'lsbake-'));
const port = 9300 + Math.floor(Math.random() * 600);
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--use-angle=metal', '--enable-unsafe-swiftshader', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let R;
try {
  let ver; for (let i = 0; i < 100 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(100); } }
  const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.method === 'Runtime.consoleAPICalled') console.log('[page]', m.params.args.map((a) => a.value).join(' ')); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
  const raw = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const t = (await raw('Target.createTarget', { url: 'about:blank' })).targetId, s = (await raw('Target.attachToTarget', { targetId: t, flatten: true })).sessionId;
  await raw('Runtime.enable', {}, s);
  const r = await raw('Runtime.evaluate', { expression: PAGE, awaitPromise: true, returnByValue: true }, s);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  R = r.result.value;
  // (the field back a megabyte at a time: one large result stalls the DevTools link)
  if (!R.err) for (const k of ['D', 'MT']) { let out = ''; const L = k === 'D' ? R.DL : R.ML; for (let i = 0; i < L; i += 1 << 20) { const q = await raw('Runtime.evaluate', { expression: `window.__bake.${k}.slice(${i}, ${i + (1 << 20)})`, returnByValue: true }, s); out += q.result.value; } R[k] = out; }
  ws.close();
} finally { try { proc.kill('SIGKILL'); } catch {} try { if (SLOT) execFileSync('zsh', [SLOT, 'give', slot]); } catch {} await sleep(500); try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch {} }
if (R.err) { console.error(R.err); process.exit(1); }
{ const buf = Buffer.from(R.D, 'base64'); const D = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4), MT = new Uint8Array(Buffer.from(R.MT, 'base64'));
  const NX = R.grid[0], NY = R.grid[1], NZ = R.grid[2], I = (x, y, z) => (z * NY + y) * NX + x;
  // surface nets: a vertex in every cell the surface crosses (the mean of its edge crossings), a quad across every grid
  // edge that changes sign
  const V = new Int32Array(NX * NY * NZ).fill(-1), pos = [], mat = [], nor = [], idx = [];
  const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]], C = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const grad = (x, y, z) => { const cx = (a, b) => D[I(Math.min(NX - 1, Math.max(0, a)), y, z)] - 0; const g = [D[I(Math.min(NX - 1, x + 1), y, z)] - D[I(Math.max(0, x - 1), y, z)], D[I(x, Math.min(NY - 1, y + 1), z)] - D[I(x, Math.max(0, y - 1), z)], D[I(x, y, Math.min(NZ - 1, z + 1))] - D[I(x, y, Math.max(0, z - 1))]]; const l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
  for (let z = 0; z < NZ - 1; z++) for (let y = 0; y < NY - 1; y++) for (let x = 0; x < NX - 1; x++) {
    const d = C.map(([a, b, c]) => D[I(x + a, y + b, z + c)]);
    let inside = 0; for (const v of d) if (v < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0, best = 0, bd = 1e9;
    for (const [a, b] of E) { if ((d[a] < 0) === (d[b] < 0)) continue; const t = d[a] / (d[a] - d[b]); sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    for (let k = 0; k < 8; k++) if (d[k] < 0 && -d[k] < bd) { bd = -d[k]; best = k; }
    const cxp = x + sx / n, cyp = y + sy / n, czp = z + sz / n;
    V[I(x, y, z)] = pos.length / 3;
    pos.push(X0 + cxp * st, Y0 + cyp * st, Z0 + czp * st);
    mat.push(MT[I(x + C[best][0], y + C[best][1], z + C[best][2])]);
    nor.push(...grad(Math.round(cxp), Math.round(cyp), Math.round(czp)));
  }
  const quad = (a, b, c, d2, flip) => { if (a < 0 || b < 0 || c < 0 || d2 < 0) return; if (flip) idx.push(a, c, b, a, d2, c); else idx.push(a, b, c, a, c, d2); };
  for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
    const s0 = D[I(x, y, z)] < 0;
    if ((D[I(x + 1, y, z)] < 0) !== s0) quad(V[I(x, y - 1, z - 1)], V[I(x, y, z - 1)], V[I(x, y, z)], V[I(x, y - 1, z)], !s0);
    if ((D[I(x, y + 1, z)] < 0) !== s0) quad(V[I(x - 1, y, z - 1)], V[I(x - 1, y, z)], V[I(x, y, z)], V[I(x, y, z - 1)], !s0);
    if ((D[I(x, y, z + 1)] < 0) !== s0) quad(V[I(x - 1, y - 1, z)], V[I(x, y - 1, z)], V[I(x, y, z)], V[I(x - 1, y, z)], !s0);
  }
  Object.assign(R, { n: pos.length / 3, tris: idx.length / 3, pos, mat, nor, idx }); }
console.log(`field ${R.grid.join('x')}, surface ${R.n} vertices, ${R.tris} triangles`);

// ---- the materials, as lowsun-coupe.mjs's: [colour (sRGB), paint?, lamp, metal, rough]
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const F = { paint: [[1, 1, 1], 1, 0, 0.55, 0.3], tyre: [[0.03, 0.03, 0.03], 0, 0, 0, 0.8], trim: [[0.6, 0.6, 0.62], 0, 0, 1, 0.2], exhaust: [[0.3, 0.3, 0.3], 0, 0, 1, 0.4], head: [[0.9, 0.9, 0.88], 0, 1, 0, 0.08], tail: [[0.5, 0.02, 0.02], 0, 2, 0, 0.1], plate: [[0.55, 0.52, 0.44], 0, 0, 0, 0.6], glass: [[0.035, 0.045, 0.05], 0, 0, 0.2, 0.06] };
const kindOf = (m, x, y, z) => m === 2 ? 'tyre' : m === 3 ? 'trim' : m === 4 ? 'exhaust' : m === 5 ? (z > 0 ? 'head' : 'tail') : m === 6 ? 'plate' : (y > 0.97 && y < 1.27 && Math.abs(x) < 0.88 ? 'glass' : 'paint');
// ---- the wheels: the tyre/wheel faces in each quarter (their box's middle is the hub); FL (x > 0, z > 0) kept alone
const P = R.pos, N = R.nor, M = R.mat, IX = R.idx, nv = R.n;
const kinds = new Array(nv); for (let i = 0; i < nv; i++) kinds[i] = kindOf(M[i], P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
const quarter = (i) => (P[i * 3] > 0 ? 'L' : 'R') + (P[i * 3 + 2] > 0 ? 'F' : 'B');
const box = {}; for (let i = 0; i < nv; i++) if (kinds[i] === 'tyre' && P[i * 3 + 1] < 0.8) { const q = quarter(i), b = box[q] || (box[q] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], P[i * 3 + a]); b[a + 3] = Math.max(b[a + 3], P[i * 3 + a]); } }
const hub = (q) => { const b = box[q]; return [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; };
const isWheelTri = (a, b, c) => kinds[a] === 'tyre' && kinds[b] === 'tyre' && kinds[c] === 'tyre' && P[a * 3 + 1] < 0.8;
const bodyTris = { }, wheelTris = [];
for (let t = 0; t < IX.length; t += 3) {
  const [a, b, c] = [IX[t], IX[t + 1], IX[t + 2]];
  if (isWheelTri(a, b, c)) { if (quarter(a) === 'LF') wheelTris.push(a, b, c); continue; }
  const k = kinds[a]; (bodyTris[k] || (bodyTris[k] = [])).push(a, b, c);
}
// a part: its own compact vertex set, simplified to its share of the budget
function part(tris, budget, shift = [0, 0, 0]) {
  const map = new Map(), pos = [], nor = [], src = [], idx = [];
  for (const i of tris) { if (!map.has(i)) { map.set(i, pos.length / 3); pos.push(P[i * 3] - shift[0], P[i * 3 + 1] - shift[1], P[i * 3 + 2] - shift[2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); src.push(i); } idx.push(map.get(i)); }
  // (each triangle turned to face along the field's gradient, outward)
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const gx = nor[a * 3] + nor[b * 3] + nor[c * 3], gy = nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1], gz = nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2];
    if (fx * gx + fy * gy + fz * gz < 0) { idx[t + 1] = c; idx[t + 2] = b; }
  }
  let ix = Uint32Array.from(idx);
  const target = Math.max(12, Math.floor(budget) * 3);
  if (target < ix.length) [ix] = MeshoptSimplifier.simplifyWithAttributes(ix, Float32Array.from(pos), 3, Float32Array.from(nor), 3, [0.5, 0.5, 0.5], null, target, 0.03, []);
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), src, idx: ix };
}
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const total = Object.values(bodyTris).reduce((a, t) => a + t.length / 3, 0);
const parts = Object.entries(bodyTris).map(([k, t]) => ({ k, ...part(t, +BODY * (t.length / 3) / total) }));
const wh = hub('LF'), wheel = part(wheelTris, +WHEEL, wh);
function build(doc, buffer, list, name) {
  let nv2 = 0, ni = 0; for (const p of list) { nv2 += p.pos.length / 3; ni += p.idx.length; }
  const pos = new Float32Array(nv2 * 3), nor = new Float32Array(nv2 * 3), col = new Float32Array(nv2 * 3), lamp = new Float32Array(nv2 * 4), idx = new Uint32Array(ni);
  let v0 = 0, i0 = 0;
  for (const p of list) {
    const f = F[p.k], n = p.pos.length / 3;
    pos.set(p.pos, v0 * 3); nor.set(p.nor, v0 * 3);
    for (let i = 0; i < n; i++) { col.set(f[0].map(lin), (v0 + i) * 3); lamp.set([f[1], f[2], f[3], f[4]], (v0 + i) * 4); }
    for (let j = 0; j < p.idx.length; j++) idx[i0 + j] = p.idx[j] + v0;
    v0 += n; i0 += p.idx.length;
  }
  const acc = (a, ty) => doc.createAccessor().setArray(a).setType(ty).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc(pos, 'VEC3')).setAttribute('NORMAL', acc(nor, 'VEC3')).setAttribute('COLOR_0', acc(col, 'VEC3')).setAttribute('_LAMP', acc(lamp, 'VEC4')).setIndices(acc(idx, 'SCALAR')).setMaterial(doc.createMaterial(name));
  return { node: doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)), tris: ni / 3 };
}
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('lowsun-' + STYLE);
const B = build(doc, buffer, parts, 'body'), Wm = build(doc, buffer, [{ k: 'tyre', ...wheel }], 'wheel');
scene.addChild(B.node); scene.addChild(Wm.node); doc.getRoot().setDefaultScene(scene);
const wheels = [['wheel_FL', hub('LF')], ['wheel_FR', hub('RF')], ['wheel_RL', hub('LB')], ['wheel_RR', hub('RB')]].map(([n, h]) => [n, h.map((v) => +v.toFixed(3))]);
scene.setExtras({ source: `Low Sun's traffic car (style ${STYLE}), baked from its distance field (sh_car.js map())`, wheels, tris: { body: B.tris, wheel: Wm.tris } });
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await io.write(OUT, doc);
console.log(JSON.stringify({ out: OUT, style: +STYLE, body: B.tris, wheel: Wm.tris, wheels, parts: parts.map((p) => [p.k, p.idx.length / 3]) }));
