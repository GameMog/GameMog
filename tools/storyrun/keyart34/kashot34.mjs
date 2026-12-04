// node .scratch/kashot.mjs <out.png> [world=keyart.json] [mission=KA] [step=ka] [w=1280] [h=720]
import { launch } from '../hw-probe.mjs';
const [out, world = 'goon-keyart/world.json', m = 'KA', step = 'ka', W = '1280', H = '720', extra = ''] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CLEAN = `#loading-overlay, #wg, #wg-boot, #wg-load, #hud-toolbar, #teleport-popover, #hud-location, #minimap-canvas, #hud-controls-hint, #camera-switch, #touch-stick, #camera-popover, #fullmap-canvas-wrap, .popover, body > :not(#canvas-container):not(script):not(style) { display: none !important; } #canvas-container > :not(canvas) { display: none !important; }`;
const page = await launch({ port: +(process.env.CPORT || 9562) });
await page.send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: +(process.env.DPR || 2), mobile: false });
await page.send('Page.navigate', { url: `http://127.0.0.1:${process.env.SRV || 6433}/?city=sf&pack=/tools/storyrun/test-packs/${world}&nogate&mission=${m}&step=${step}&gfx=high${extra}` });
let ok = 0;
for (let i = 0; i < 200 && !ok; i++) { await sleep(1000); ok = await page.eval(`(() => { const S = window.WAGMI?.shotNow; return S && S.step === ${JSON.stringify(step)} ? 1 : 0 })()`).catch(() => 0); }
await sleep(+(process.env.KAWAIT || 12000));
await page.eval(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(CLEAN)}; document.head.appendChild(s); return 1 })()`);
await sleep(600);
const discs = await page.eval(`(() => { const S = WAGMI.hwSetScene?.(); if (!S) return 'no scene'; const out = []; const B = new (S.position.constructor)(); S.traverse((m) => { if (!m.isMesh) return; let v = true, o = m; while (o) { if (!o.visible) { v = false; break; } o = o.parent; } if (!v) return; m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld), r = m.geometry.boundingSphere.radius * m.getWorldScale(B).x; if (c.y < 0.4 || c.y > 0.9 || r > 0.3 || Math.hypot(c.x + 0.4, c.z + 1.8) > 3.2) return; const chain = []; o = m; for (let i = 0; i < 4 && o; i++) { chain.push(o.name || o.type); o = o.parent; } out.push([m.geometry.type, m.material?.name, chain.join('<'), +c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2), +r.toFixed(2)]); }); return JSON.stringify(out.slice(0, 40)); })()`).catch((e) => String(e));
console.log(discs);
if (process.env.HIDEGT) console.log(await page.eval(`(() => { const S = WAGMI.hwSetScene(); const out = []; S.traverse((m) => { if (!m.isMesh) return; let o = m, inCar = false, ext = false, keep = false; while (o) { if (/hotel-car-jensen/.test(o.name)) inCar = true; if (o.name === 'wedge-ext') ext = true; if (/^door|yoke|wheel|steer/i.test(o.name)) keep = true; o = o.parent; } if (inCar && !ext && !keep && m.visible) { m.geometry.computeBoundingSphere(); out.push([m.name, m.material?.name, m.geometry.type, +m.geometry.boundingSphere.radius.toFixed(2)]); m.visible = false; } }); return JSON.stringify(out); })()`));
if (process.env.LISTSPR) console.log(await page.eval(`(() => { const S = WAGMI.hwSetScene(); const out = []; S.traverse((m) => { if (!m.isMesh && !m.isSprite && !m.isPoints) return; let v = true, o = m; while (o) { if (!o.visible) { v = false; break; } o = o.parent; } if (!v) return; if (m.isSprite || m.isPoints || (m.material && (m.material.transparent || m.material.blending > 1))) { const c = m.getWorldPosition(new m.position.constructor()); out.push([m.type, m.name, m.parent?.name, m.material?.name, +c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)]); } }); return JSON.stringify(out.filter((r) => Math.hypot(r[4] - 0.4, r[6] - 0.1) < 2.5).slice(0, 40)); })()`));
if (process.env.HIDENAME) console.log(await page.eval(`(() => { const S = WAGMI.hwSetScene(), re = new RegExp(${JSON.stringify(process.env.HIDENAME || 'x')}); const out = []; S.traverse((m) => { if (m.isMesh && re.test(m.name)) { m.visible = false; out.push(m.name); } }); return JSON.stringify(out); })()`));
if (process.env.HIDEDISC) await page.eval(`(() => { const S = WAGMI.hwSetScene(); S.traverse((m) => { if (m.isMesh && /Torus|Circle|Ring/.test(m.geometry?.type || '') && m.getWorldPosition(new m.position.constructor()).y < 1.2) m.visible = false; }); return 1 })()`);
await sleep(400);
if (process.env.EVAL) console.log('EVAL', await page.eval(process.env.EVAL).catch((e) => String(e).slice(0, 300)));
await sleep(+(process.env.SETTLE || 2500));
const T = +(process.env.TILES || 1);
console.log('frames', await Promise.race([page.eval('new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 2000) r(n); else requestAnimationFrame(f); }; requestAnimationFrame(f); })'), sleep(15000).then(() => 'stalled')]));
const J = +(process.env.JITTER || 0);
if (J > 1) {
  // (accumulated: the same frozen frame J times, the lens moved by a fraction of a pixel each time (a Halton pattern, the
  // camera's view offset), averaged: the edges anti-aliased as a camera's sensor sees them, no tile seams)
  const { createRequire } = await import('node:module'); const sharp = createRequire('/Users/sheed/Desktop/GameMog/GameMog-c3/node_modules/x.js')('sharp');
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const dpr = +(process.env.DPR || 1); let acc = null, info = null;
  for (let k = 0; k < J; k++) {
    const jx = (hal(k + 1, 2) - 0.5) / dpr, jy = (hal(k + 1, 3) - 0.5) / dpr;
    await page.eval(`(() => { const cam = __NYC_APP.cameraSystem.camera, W = innerWidth, H = innerHeight; window.__vo = [W, H, ${jx}, ${jy}, W, H];
      if (!window.__voHook) { const P = Object.getPrototypeOf(cam), o = P.updateProjectionMatrix, u = P.updateMatrixWorld; P.updateProjectionMatrix = function () { const v = window.__vo; if (v && this.isPerspectiveCamera) this.view = { enabled: true, fullWidth: v[0], fullHeight: v[1], offsetX: v[2], offsetY: v[3], width: v[4], height: v[5] }; return o.call(this); }; P.updateMatrixWorld = function (f) { const r = u.call(this, f); const v = window.__vo; if (v && this.isPerspectiveCamera && (!this.view || this.view.offsetX !== v[2] || this.view.offsetY !== v[3])) this.updateProjectionMatrix(); return r; }; window.__voHook = 1; }
      cam.updateProjectionMatrix(); return 1; })()`).catch(() => 0);
    await sleep(1200); const f = out.replace(/\.png$/, `-j${k}.png`); await page.shot(f);
    const { data, info: inf } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); info = inf;
    if (!acc) acc = new Float32Array(data.length); for (let i = 0; i < data.length; i++) acc[i] += data[i];
    console.log('jitter', k, jx.toFixed(3), jy.toFixed(3));
  }
  const o8 = Buffer.alloc(acc.length); for (let i = 0; i < acc.length; i++) o8[i] = Math.round(acc[i] / J);
  await sharp(o8, { raw: { width: info.width, height: info.height, channels: info.channels } }).png().toFile(out);
} else if (T <= 1) await page.shot(out);
else {
  // (tiles: the same frame's lens split T x T with the camera's view offset (no screen-space vignette in the keyart grade, so the
  // tiles join), each shot at the page's own density, then stitched into one master T times the size)
  const { createRequire } = await import('node:module'); const sharp = createRequire('/Users/sheed/Desktop/GameMog/GameMog-c3/node_modules/x.js')('sharp');
  const tiles = [];
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    console.log('tile', i, j, await page.eval(`(() => { const cam = __NYC_APP.cameraSystem.camera, W = innerWidth, H = innerHeight; window.__vo = [W * ${T}, H * ${T}, W * ${i}, H * ${j}, W, H];
      if (!window.__voHook) { const P = Object.getPrototypeOf(cam), o = P.updateProjectionMatrix, u = P.updateMatrixWorld; P.updateProjectionMatrix = function () { const v = window.__vo; if (v && this.isPerspectiveCamera) this.view = { enabled: true, fullWidth: v[0], fullHeight: v[1], offsetX: v[2], offsetY: v[3], width: v[4], height: v[5] }; return o.call(this); }; P.updateMatrixWorld = function (f) { const r = u.call(this, f); const v = window.__vo; if (v && this.isPerspectiveCamera && (!this.view || this.view.offsetX !== v[2] || this.view.offsetY !== v[3])) this.updateProjectionMatrix(); return r; }; window.__voHook = 1; }
      cam.updateProjectionMatrix(); return cam.fov; })()`).catch((e) => String(e).slice(0, 200)));
    await sleep(2500); const f = out.replace(/\.png$/, `-t${i}${j}.png`); await page.shot(f); tiles.push([i, j, f]);
  }
  const md = await sharp(tiles[0][2]).metadata();
  await sharp({ create: { width: md.width * T, height: md.height * T, channels: 3, background: '#000' } }).composite(tiles.map(([i, j, f]) => ({ input: f, left: i * md.width, top: j * md.height }))).png().toFile(out);
}
console.log(JSON.stringify({ ok, out, cine: await page.eval('WAGMI.cineK'), dbg: await page.eval('JSON.stringify(WAGMI.hwSetDebug?.() || null).slice(0, 600)') }));
page.close(); process.exit(0);
