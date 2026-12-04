#!/usr/bin/env node
// Goonstown C3.1.1, the cast gate (the coordinator, after the owner found Insp. Park with no head on live C3.1: "a process
// failure"). EVERY cast member of the world, on the body the world names (desktop) and its phone copy (--phone), spawned
// in the engine on an open pavement, lit by the city as play has it, and shot close from the front and from three
// quarters. Each shot is checked against the same frame with the person hidden:
//   - head present: the head's box (the middle of the frame, where the lens looks at the eyes) must differ from the empty
//     frame (mean absolute difference over HEAD.diff), else the head is missing or not drawn;
//   - head lit: the box's mean luminance over HEAD.lum (0..255), else the head is black;
//   - skin: some of the box's changed pixels in a skin-ish hue range (HEAD.skin of them), else no face is showing
//     (a balaclava's wearer is allowed: --masked names, comma separated).
// Writes <out>/cast-<name>[-phone]-front|q.png, <out>/castgate[-phone].json and a sheet (sheet[-phone].html, every shot
// on one page). Exit 2 when any member fails. One headless Chrome at a time.
//   node tools/storyrun/hw-castgate.mjs --base http://127.0.0.1:6434 --out <dir> [--phone] [--only Park,Rosa] [--port 9590]
//        [--sharp <a node_modules dir with sharp>] [--world /tools/storyrun/test-packs/hotel-week/world.json]
// (C3.3, the lead found Jay's mouth under a black blob in the C3.2 gate's own still, a pass it had passed) also:
//   - mouth clear: the mouth's place on the head (as the plays' mouth check takes it, face.js mouthSeen) projected into the
//     front shot; a window about it must not be mostly near-black while the face is lit (HEAD.blob; Jay's puffer shell over
//     his teeth read 61 % near black, his mouth fixed 12 %), and no
//     piece that is not the face (a garment, a shell) may lie between the lens and the mouth (a ray, as mouthSeen casts);
//     masked members are exempt.
//   --fast: one page for the whole cast (each member hidden after its shots), the waits shortened; a member that fails is
//     shot again on a fresh page before it counts (about three times faster than a fresh page each).
import { launch } from './hw-probe.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6434'), OUT = path.resolve(opt('out', '.')), PHONE = flag('phone');
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const ONLY = opt('only', null)?.split(',');
// (C3.2, the owner on Dana's hair "a ragged helmet or hood from behind": --back adds a shot from behind (for review, not gated))
const BACK = flag('back'), FAST = flag('fast');
// (C3.4, the owner: Jay, the goons and Duke lit everywhere, Det. Doug too: their face's own light gated (HEAD.face, a masked
// face HEAD.faceMasked: black wool under a key), and Doug's neck (HEAD.seam: the colour step down the middle of his neck,
// from his chin to his collar, in a shot of its own)
const LIT = new Set((opt('lit', 'Jay,Duke,Det. Doug,Kessler,Mercer') || '').split(',')), SEAM = new Set((opt('seam', 'Det. Doug') || '').split(','));
const MASKED = new Set((opt('masked', 'Kessler,Mercer,Whiteout,Stitch,Masked man') || '').split(','));
const sharp = createRequire(path.join(path.resolve(opt('sharp', '../GameMog-c3/node_modules')), 'x.js'))('sharp');
export const HEAD = { diff: 10, lum: 18, skin: 0.06, blob: 0.55, face: 30, faceMasked: 22, seam: 14 }; // (blob: Jay's puffer shell read 61 % near black; a clear mouth in evening light up to 47 %) // (lum 18: a dark-skinned face in back light (Ruiz, 21) is a head, not a black one; a missing head is diff ~0)
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (o) => console.log(JSON.stringify(o));

const HOOK = `(() => { if (window.__fcHook) return true; const app = __NYC_APP, cam0 = app.cameraSystem.camera; const V = cam0.position.constructor, Mx = cam0.matrix.constructor;
  const proto = Object.getPrototypeOf(cam0), orig = proto.updateMatrixWorld; const e = new V(), t = new V(), up = new V(0, 1, 0), m = new Mx();
  proto.updateMatrixWorld = function (f) { const F = window.__fc;
    if (F && this.isPerspectiveCamera && Math.abs(this.aspect - innerWidth / innerHeight) < 0.03 && F.pos) {
      e.set(...F.pos); t.set(...F.at); this.position.copy(e); m.lookAt(e, t, up); this.quaternion.setFromRotationMatrix(m); if (this.fov !== F.fov) { this.fov = F.fov; this.updateProjectionMatrix(); } }
    return orig.call(this, f); };
  window.__fcHook = true; return true; })()`;

const page = await launch({ port: +opt('port', 9590) });
await page.phone?.(PHONE);
const ev = (js) => Promise.race([page.eval(js), sleep(20000).then(() => '(timeout)')]).catch((e) => ({ err: String(e.message || e).slice(0, 200) }));
// (an open, daylit pavement with nobody's scene running: Mission 01's market search, the player on foot; a fresh page for
// every member, so one body that breaks the frame (a failed pipeline stops the whole frame in a headless GPU) is its own
// failure and not the next one's)
async function fresh() {
  await page.send('Page.navigate', { url: `${BASE}/?city=sf&pack=${WORLD}&nogate&opening=0&mission=M01&step=s6-search` });
  for (let i = 0; i < 150; i++) { if ((await ev('!!(window.WAGMI && WAGMI.storyrun && WAGMI.storyCast && window.__NYC_APP && __NYC_APP.controllerManager && !WAGMI.cutscene)')) === true) break; await sleep(1000); }
  await sleep(3000); await ev(HOOK);
}
await fresh();
const names = (await ev(`JSON.stringify(Object.keys(WAGMI.pack?.def?.cast || {}).filter((n) => { const c = WAGMI.pack.def.cast[n]; return c && (c.glb || c.model); }))`)) || '[]';
const cast = JSON.parse(typeof names === 'string' ? names : '[]').filter((n) => !ONLY || ONLY.includes(n));
log({ castgate: true, phone: PHONE, members: cast.length });

async function stats(file, ref, mouth = null) {
  const img = sharp(file), md = await img.metadata(), W = md.width, H = md.height;
  // (the head's box: the frame's middle, a quarter of its width and a third of its height)
  const box = { left: Math.round(W * 0.375), top: Math.round(H * 0.3), width: Math.round(W * 0.25), height: Math.round(H * 0.34) };
  const px = await sharp(file).extract(box).raw().toBuffer({ resolveWithObject: true });
  const rf = ref ? await sharp(ref).extract(box).raw().toBuffer({ resolveWithObject: true }) : null;
  const ch = px.info.channels; let n = 0, lum = 0, diff = 0, changed = 0, skin = 0, lumCh = 0;
  for (let i = 0; i < px.data.length; i += ch) {
    const r = px.data[i], g = px.data[i + 1], b = px.data[i + 2], y = 0.2126 * r + 0.7152 * g + 0.0722 * b; n++;
    if (rf) { const d = (Math.abs(r - rf.data[i]) + Math.abs(g - rf.data[i + 1]) + Math.abs(b - rf.data[i + 2])) / 3; diff += d;
      if (d > 18) { changed++; lumCh += y; if (r > g && g >= b * 0.85 && r - b > 12 && y > 30) skin++; } }
    lum += y;
  }
  // (the mouth's window: 3.2 % of the width by 2.4 % of the height about it; the share of its pixels near black (luminance
  // under 16) where the face about it is lit (the cheeks' band beside it over 35): a black patch over the mouth)
  let blob = null;
  // (only where the mouth's place falls inside the head's box (eyes and mouth from the eyes' mesh can miss on a body whose
  // eyes sit behind glasses: Victor's read 0.92, under his chin); a dark face in evening light reads 40-50 % near black there)
  if (!PHONE && mouth && mouth.x > 0.3 && mouth.x < 0.7 && mouth.y > 0.35 && mouth.y < 0.8) { // (not on a phone: its tall frame put the place on the collar, Ruiz 0.77)
    const ww = Math.round(W * 0.032), wh = Math.round(H * 0.024), mx = Math.round(mouth.x * W), my = Math.round(mouth.y * H);
    const win = await sharp(file).extract({ left: mx - ww, top: my - wh, width: ww * 2, height: wh * 2 }).raw().toBuffer({ resolveWithObject: true });
    const band = await sharp(file).extract({ left: mx - ww * 3, top: my - wh * 3, width: ww * 6, height: wh * 2 }).raw().toBuffer({ resolveWithObject: true });
    const L = (b) => { const c = b.info.channels, o = []; for (let i = 0; i < b.data.length; i += c) o.push(0.2126 * b.data[i] + 0.7152 * b.data[i + 1] + 0.0722 * b.data[i + 2]); return o; };
    const lw = L(win), lb = L(band); lb.sort((x, y) => x - y);
    blob = { dark: +(lw.filter((y) => y < 16).length / lw.length).toFixed(3), around: +lb[lb.length >> 1].toFixed(1) };
  }
  // (C3.4, the owner: faces lit. The face's own light: the window from a little over the eyes down to the mouth, about it
  // (from the mouth's place, as the blob's), its upper quarter's luminance (the key side; the shadow side and the hair under it))
  // (the window is the frame's own middle, where the lens is aimed (the head's point, a little over the eyes), down to the
  // mouth: a tall body's mouth place fell on its collar (Duke's at 90 % of the frame's height))
  let face = null;
  if (mouth) {
    const fw = Math.round(W * (PHONE ? 0.12 : 0.06)), left = Math.round(W / 2 - fw), top = Math.round(H * (PHONE ? 0.47 : 0.44)), fh = Math.round(H * (PHONE ? 0.08 : 0.16));
    const fb = await sharp(file).extract({ left, top, width: fw * 2, height: fh }).raw().toBuffer({ resolveWithObject: true });
    const Y = []; for (let i = 0; i < fb.data.length; i += fb.info.channels) Y.push(0.2126 * fb.data[i] + 0.7152 * fb.data[i + 1] + 0.0722 * fb.data[i + 2]);
    Y.sort((x, y) => x - y); face = +Y[Math.floor(Y.length * 0.75)].toFixed(1);
  }
  return { diff: +(diff / n).toFixed(1), blob, face, changed: +(changed / n).toFixed(3), lum: +(lumCh / Math.max(1, changed)).toFixed(1), skin: +(skin / Math.max(1, changed)).toFixed(3), lumAll: +(lum / n).toFixed(1) };
}

// the neck's seam: down the middle of the frame (the lens on the neck, square on), each row's mean colour over its skin-ish
// pixels; the largest change between the 8 rows over and the 8 under any row, where both are skin (0..255, the channels' mean)
async function seamStep(file, cx = 0.5) {
  const md = await sharp(file).metadata(), W = md.width, H = md.height, w = Math.round(W * 0.03), top = Math.round(H * 0.2), hh = Math.round(H * 0.7);
  const b = await sharp(file).extract({ left: Math.round(W * cx) - w, top, width: w * 2, height: hh }).raw().toBuffer({ resolveWithObject: true }), c = b.info.channels;
  const rows = [];
  for (let y = 0; y < hh; y++) { let n = 0, r = 0, g = 0, bl = 0; for (let x = 0; x < w * 2; x++) { const i = (y * w * 2 + x) * c, R = b.data[i], G = b.data[i + 1], B = b.data[i + 2], L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    if (R > G && G >= B * 0.8 && R - B > 8 && L > 15) { n++; r += R; g += G; bl += B; } }
    rows.push(n > w ? [r / n, g / n, bl / n] : null); }
  let step = 0, at = null;
  for (let y = 8; y < rows.length - 8; y++) { const up = rows.slice(y - 8, y), dn = rows.slice(y, y + 8); if (up.some((x) => !x) || dn.some((x) => !x)) continue;
    const m = (L) => [0, 1, 2].map((k) => L.reduce((s, x) => s + x[k], 0) / L.length), a = m(up), d = m(dn), st = (Math.abs(a[0] - d[0]) + Math.abs(a[1] - d[1]) + Math.abs(a[2] - d[2])) / 3;
    if (st > step) { step = st; at = +((top + y) / H).toFixed(3); } }
  return { step: +step.toFixed(1), at, skinRows: rows.filter(Boolean).length };
}

const rows = [];
let first = true;
for (const who of cast) {
  if (!first && !FAST) await fresh(); first = false;
  const r = await ev(`(async () => { const C = WAGMI.storyCast; for (const n of Object.keys(WAGMI.pack.def.cast)) { try { C.hide(n); } catch {} }
    // (on the street in front of the player, where the play camera looks: 2.5 m on from him, turned back to face the lens)
    window.__fc = null; await new Promise((r) => setTimeout(r, 300));
    const cam = __NYC_APP.cameraSystem.camera, V = cam.position.constructor, me = WAGMI.hwPoint({ rel: 'player' }) || [cam.position.x, 0, cam.position.z];
    const fw = cam.getWorldDirection(new V()); fw.y = 0; fw.normalize();
    const at = { x: me[0] + fw.x * 2.5, z: me[2] + fw.z * 2.5, heading: Math.atan2(-fw.x, -fw.z) };
    const f = await C.spawn(${JSON.stringify(who)}, at); if (!f) return 'nobody'; f.root.visible = true; await new Promise((r) => setTimeout(r, 1500));
    const hd = f.bones?.head; if (!hd) return 'nohead-bone'; f.root.updateMatrixWorld(true); const p = hd.getWorldPosition(new (__NYC_APP.cameraSystem.camera.position.constructor)());
    window.__castAt = [p.x, p.y + 0.06, p.z, f.heading || 0]; window.__castFace = !!f.face; return 'ok'; })()`);
  if (r !== 'ok') { rows.push({ who, ok: false, why: String(r) }); log({ who, ok: false, why: r }); continue; }
  const res = { who };
  for (const [tag, ang] of [['front', 0], ['q', 0.75], ...(BACK ? [['back', Math.PI]] : [])]) {
    await ev(`(() => { const [x, y, z, h] = window.__castAt, a = h + ${ang}; window.__fc = { pos: [x + Math.sin(a) * 1.0, y + 0.02, z + Math.cos(a) * 1.0], at: [x, y - 0.02, z], fov: 32 }; return 1; })()`);
    await sleep(FAST ? 900 : 1400);
    if (tag === 'front') res.mouth = await ev(`(async () => { const f = WAGMI.storyCast.get(${JSON.stringify(who)}), hb = f?.bones?.head, cam = __NYC_APP.cameraSystem.camera; if (!hb) return null;
      const V = cam.position.constructor; cam.updateMatrixWorld(true); const m = WAGMI.mouthPoint ? WAGMI.mouthPoint(f) : null; if (!m) return null;
      const o = cam.getWorldPosition(new V()), d = m.clone().sub(o), dist = d.length(); d.normalize();
      const s = m.clone().project(cam); let by = null;
      try { const THREE = await import('three/webgpu'); if (THREE?.Raycaster) { const r = new THREE.Raycaster(o, d, 0, dist + 0.05); const h = r.intersectObject(f.root, true).filter((x) => x.object.visible)[0];
        const nm = String(h?.object.material?.name || h?.object.name || ''); if (h && h.distance < dist - 0.03 && !/^(skin|teeth|lips|eyes|lashes|brows|hair|beard|eyewear|glass|balaclava|mask)/i.test(nm)) by = nm; } } catch {}
      return { x: (s.x + 1) / 2, y: (1 - s.y) / 2, by }; })()`);
    if (res.mouth?.err) res.mouth = null;
    const f1 = path.join(OUT, `cast-${who.replace(/[^A-Za-z0-9]+/g, '_')}${PHONE ? '-phone' : ''}-${tag}.png`); await page.shot(f1);
    await ev(`(() => { const f = WAGMI.storyCast.get(${JSON.stringify(who)}); if (f) f.root.visible = false; return 1; })()`); await sleep(500);
    const f0 = path.join(OUT, `.empty-${tag}.png`); await page.shot(f0);
    await ev(`(() => { const f = WAGMI.storyCast.get(${JSON.stringify(who)}); if (f) f.root.visible = true; return 1; })()`);
    res[tag] = await stats(f1, f0, tag === 'front' ? res.mouth : null);
  }
  if (SEAM.has(who)) {
    await ev(`(() => { const [x, y, z, h] = window.__castAt; window.__fc = { pos: [x + Math.sin(h) * 0.75, y - 0.12, z + Math.cos(h) * 0.75], at: [x, y - 0.16, z], fov: 30 }; return 1; })()`);
    await sleep(FAST ? 900 : 1400);
    // (the neck's own place on the picture: its bone projected, the strip down its middle)
    const nx = await ev(`(() => { const f = WAGMI.storyCast.get(${JSON.stringify(who)}), b = f?.bones?.neck02 || f?.bones?.neck01, cam = __NYC_APP.cameraSystem.camera; if (!b) return 0.5; cam.updateMatrixWorld(true); const p = b.getWorldPosition(new (cam.position.constructor)()).project(cam); return (p.x + 1) / 2; })()`);
    const fn = path.join(OUT, `cast-${who.replace(/[^A-Za-z0-9]+/g, '_')}${PHONE ? '-phone' : ''}-neck.png`); await page.shot(fn); res.seam = await seamStep(fn, typeof nx === 'number' ? Math.min(0.9, Math.max(0.1, nx)) : 0.5);
  }
  const fr = res.front, q = res.q, masked = MASKED.has(who);
  const fails = []; res.face = (await ev('window.__castFace')) === true; if (!res.face) fails.push('no talking face built (the mouth cannot move)');
  if (!masked && fr.blob && fr.lum > 30 && fr.blob.dark > HEAD.blob) fails.push(`front: a dark blob over the mouth (${Math.round(fr.blob.dark * 100)} % near black, the face ${fr.lum})`);
  if (!masked && res.mouth?.by) fails.push(`front: ${res.mouth.by} in front of the mouth`);
  if (LIT.has(who) && fr.face != null && fr.face < (masked ? HEAD.faceMasked : HEAD.face)) fails.push(`front: face not lit (${fr.face} < ${masked ? HEAD.faceMasked : HEAD.face})`);
  if (res.seam && res.seam.step > HEAD.seam) fails.push(`neck: a seam at the neck (a step of ${res.seam.step} down its middle)`);
  for (const [t, s] of [['front', fr], ['q', q]]) {
    if (s.diff < HEAD.diff) fails.push(`${t}: no head drawn (diff ${s.diff})`);
    else if (s.lum < HEAD.lum) fails.push(`${t}: black head (lum ${s.lum})`);
    else if (!masked && s.skin < HEAD.skin) fails.push(`${t}: no skin showing (skin ${s.skin})`);
  }
  res.ok = !fails.length; res.fails = fails; rows.push(res); log(res);
  await ev(`(() => { try { WAGMI.storyCast.hide(${JSON.stringify(who)}); } catch {} return 1; })()`);
}
const bad = rows.filter((x) => !x.ok);
writeFileSync(path.join(OUT, `castgate${PHONE ? '-phone' : ''}.json`), JSON.stringify({ phone: PHONE, head: HEAD, rows }, null, 1));
const img = (w, t) => `cast-${w.replace(/[^A-Za-z0-9]+/g, '_')}${PHONE ? '-phone' : ''}-${t}.png`;
writeFileSync(path.join(OUT, `sheet${PHONE ? '-phone' : ''}.html`), `<!doctype html><meta charset=utf-8><title>Goonstown cast gate${PHONE ? ' (phone)' : ''}</title><style>body{background:#111;color:#ddd;font:13px system-ui}div{display:inline-block;margin:6px;vertical-align:top}img{width:320px;display:block}.bad{outline:3px solid #e33}</style>` +
  rows.map((x) => `<div class="${x.ok ? '' : 'bad'}"><b>${x.who}</b> ${x.ok ? 'ok' : (x.fails || [x.why]).join('; ')}<img src="${img(x.who, 'front')}"><img src="${img(x.who, 'q')}">${BACK ? `<img src="${img(x.who, 'back')}">` : ''}</div>`).join(''));
log({ castgateDone: true, phone: PHONE, members: rows.length, failed: bad.map((x) => `${x.who}: ${(x.fails || [x.why]).join('; ')}`) });
page.close();
process.exit(bad.length ? 2 : 0);
