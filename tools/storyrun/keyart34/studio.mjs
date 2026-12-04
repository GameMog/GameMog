// studio.mjs: one cast member (or the hero, --hero) on the cast gate's pavement (M01 s6-search), at the player's own spot,
// shot full-body front, face front and face three-quarter, the HUD hidden.
//   node studio.mjs --base http://127.0.0.1:6433 --world /tools/storyrun/test-packs/hotel-week/world.json --who Mandi --out DIR --tag T [--hero] [--phone] [--port 9700]
//   [--step M01:s6-search]
import { launch } from '../hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6433'), WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const WHO = opt('who', 'Mandi'), OUT = path.resolve(opt('out', '.')), TAG = opt('tag', 'x'), HERO = flag('hero'), PHONE = flag('phone');
const [MI, ST] = opt('step', 'M01:s6-search').split(':');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HOOK = `(() => { if (window.__fcHook) return true; const app = __NYC_APP, cam0 = app.cameraSystem.camera; const V = cam0.position.constructor, Mx = cam0.matrix.constructor;
  const proto = Object.getPrototypeOf(cam0), orig = proto.updateMatrixWorld; const e = new V(), t = new V(), up = new V(0, 1, 0), m = new Mx();
  proto.updateMatrixWorld = function (f) { const F = window.__fc;
    if (F && this.isPerspectiveCamera && Math.abs(this.aspect - innerWidth / innerHeight) < 0.03 && F.pos) {
      e.set(...F.pos); t.set(...F.at); this.position.copy(e); m.lookAt(e, t, up); this.quaternion.setFromRotationMatrix(m); if (this.fov !== F.fov) { this.fov = F.fov; this.updateProjectionMatrix(); } }
    return orig.call(this, f); };
  window.__fcHook = true; return true; })()`;
const page = await launch({ port: +opt('port', 9700) });
await page.phone?.(PHONE);
const ev = (js) => Promise.race([page.eval(js), sleep(30000).then(() => '(timeout)')]).catch((e) => ({ err: String(e.message || e).slice(0, 300) }));
await page.send('Page.navigate', { url: `${BASE}/?city=sf&pack=${WORLD}&nogate&opening=0&mission=${MI}&step=${ST}` });
for (let i = 0; i < 180; i++) { if ((await ev('!!(window.WAGMI && WAGMI.storyrun && WAGMI.storyCast && window.__NYC_APP && __NYC_APP.controllerManager && !WAGMI.cutscene)')) === true) break; await sleep(1000); }
await sleep(4000); await ev(HOOK); await ev(`(() => { window.__warns = []; const w = console.warn; console.warn = (...a) => { window.__warns.push(a.map(String).join(' ').slice(0, 200)); w(...a); }; return 1; })()`);
await ev(`(() => { const s = document.createElement('style'); s.textContent = 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}'; document.head.appendChild(s); const cs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height); cs.slice(1).forEach((c) => c.style.setProperty('visibility', 'hidden', 'important')); return 1; })()`);
const r = await ev(`(async () => { const C = WAGMI.storyCast; for (const n of Object.keys(WAGMI.pack.def.cast)) { try { C.hide(n); } catch {} }
  window.__fc = null; await new Promise((r) => setTimeout(r, 400));
  const e = __NYC_APP.controllerManager.getActiveEntity(), m = e.mesh || e.model; const V = __NYC_APP.cameraSystem.camera.position.constructor;
  const cam = __NYC_APP.cameraSystem.camera, fw = cam.getWorldDirection(new V()); fw.y = 0; fw.normalize();
  const heading = Math.atan2(-fw.x, -fw.z);
  if (${HERO}) { let hb = null; m.traverse((o) => { if (!hb && o.isBone && /^head$/i.test(o.name)) hb = o; }); m.updateMatrixWorld(true); let h = hb ? hb.getWorldPosition(new V()) : null; if (!h) return 'nohead';
    { const B3 = new (await import('three/webgpu')).Box3(); let got = false; m.traverse((o) => { if (o.isMesh && /^eyes$/.test(o.material?.name || '')) { o.updateMatrixWorld(true); const g = o.geometry; g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (o.isSkinnedMesh) { const P = g.attributes.position, t = new V(); bb.makeEmpty(); for (let i = 0; i < P.count; i += 7) { t.fromBufferAttribute(P, i); (o.applyBoneTransform || o.boneTransform).call(o, i, t); bb.expandByPoint(t.applyMatrix4(o.matrixWorld)); } } B3.union(bb); got = true; } }); if (got) { const c = B3.getCenter(new V()); h = new V(c.x, c.y - 0.06, c.z); } }
    const d = m.getWorldDirection(new V()); window.__castAt = [h.x, h.y + 0.06, h.z, Math.atan2(d.x, d.z)]; return 'ok-hero ' + JSON.stringify(window.__castAt.map((x) => +x.toFixed(2))) + ' pos ' + [e.position.x, e.position.y, e.position.z].map((x) => x.toFixed(2)); }
  if (m) m.visible = false;
  const at = { x: e.position.x + fw.x * 2.5, z: e.position.z + fw.z * 2.5, heading };
  const f = await C.spawn(${JSON.stringify(WHO)}, at); if (!f) return 'nobody'; f.root.visible = true; await new Promise((r) => setTimeout(r, 2500));
  const hd = f.bones?.head; f.root.updateMatrixWorld(true); const p = hd.getWorldPosition(new V());
  window.__castAt = [p.x, p.y + 0.06, p.z, f.heading || 0]; return 'ok ' + JSON.stringify({ neck: f.root.children[0]?.userData?.neckMatch ?? null, fill: f.root.children[0]?.userData?.shirtFill ?? null, flag: WAGMI.pack.def.cast[${JSON.stringify(WHO)}]?.shirtFill ?? null, warn: (window.__warns || []).slice(-5) }); })()`);
console.log(JSON.stringify({ spawn: r }));
const SETS = { hero: [['full', 0, 3.4, -0.78, 34], ['face', 0, 0.85, 0, 30], ['face34', 0.6, 0.85, 0, 30], ['half', 0.25, 1.7, -0.3, 34]],
  collar: [['collar', 0.35, 1.0, -0.2, 32], ['collarf', 0, 1.0, -0.2, 32]],
  neck: [['neck', 0, 0.8, -0.12, 30], ['neck34', 0.7, 0.8, -0.12, 30], ['neckside', 1.3, 0.8, -0.12, 30], ['neckhi', 0.35, 0.75, 0.05, 30]] };
const shots = SETS[opt('shots', 'hero')];
for (const [tag, ang, dist, dy, fov] of shots) {
  await ev(`(() => { const [x, y, z, h] = window.__castAt, a = h + ${ang}; window.__fc = { pos: [x + Math.sin(a) * ${dist}, y + ${dy} + 0.02, z + Math.cos(a) * ${dist}], at: [x, y + ${dy} - 0.02, z], fov: ${fov} }; return 1; })()`);
  await sleep(1600);
  const f = path.join(OUT, `${TAG}${PHONE ? '-phone' : ''}-${tag}.png`); await page.shot(f); console.log(JSON.stringify({ shot: f }));
}
page.close(); process.exit(0);
