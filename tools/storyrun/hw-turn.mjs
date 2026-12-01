#!/usr/bin/env node
// Hotel Week's in-game turntable (s2q2 characters): a beat of hw-sets.mjs (or hw-beats.mjs) jumped to as hw-beats does,
// then one person shot from a ring of lenses round them, the lens held there each frame by a hook on the camera (a debug
// view, never in the game; hw-faces.mjs's hook). The person as the engine draws them in that scene: their body (the phone
// copy on the phone), polish, glasses, the scene's own light. Desktop 1280x720 and phone 393x852 (touch, a phone's user
// agent). One headless Chrome, closed at the end.
//   node tools/storyrun/hw-turn.mjs --base http://127.0.0.1:6431 --set s2 --beat 16 --who Jake --out <dir> --tag before
//        [--phone|--both] [--views front,34,side,34back,back] [--frame body|head|hips] [--dist m] [--extra '&gfx=high']
// writes <out>/<tag>-<beat>-<who>-<frame>(-phone).png: the beat's own frame first, then the ring on one sheet per profile
import { launch } from './hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { setOf } from './hw-sets.mjs';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6431'), OUT = path.resolve(opt('out', '.')), TAG = opt('tag', 'turn');
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const WHO = opt('who', 'Jake'), FRAME = opt('frame', 'body'), EXTRA = opt('extra', '');
const VIEWS = opt('views', 'front,34,side,34back,back').split(',');
const PROFILES = flag('both') ? [false, true] : [flag('phone')];
const SET = opt('set', 's2'), beats = setOf(SET).beats, b = beats.find((x) => x.n === opt('beat', '16'));
if (!b) { console.error('no beat', opt('beat')); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (o) => console.log(JSON.stringify(o));
// (each view's angle round the person, degrees from their front, + toward their right)
const ANG = { front: 0, '34': 40, side: 90, '34back': 140, back: 180, '34l': -40, sidel: -90, '34backl': -140 };
// (heights from the head bone, as WAGMI.hwPoint takes them: rel is the person's head)
const FR = { body: { dist: 2.9, up: -0.62, aim: -0.7, fov: 34 }, head: { dist: 0.8, up: 0.06, aim: 0.03, fov: 30 }, hips: { dist: 1.0, up: -0.62, aim: -0.72, fov: 34 }, torso: { dist: 1.5, up: -0.3, aim: -0.38, fov: 34 } };
const F0 = { ...FR[FRAME], ...(opt('dist', null) ? { dist: +opt('dist') } : {}) };
const url = `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=${b.m}${b.jump ? `&step=${b.jump}` : ''}${b.extra || ''}${EXTRA}`;
const SETTLED = `(() => { const f = document.querySelector('#wg .wg-fade'); return !f || +getComputedStyle(f).opacity < 0.02; })()`;
// (the hook: hw-faces.mjs's, with a free aim height; WAGMI.hwPoint gives a point in the person's own frame)
const HOOK = `(() => { if (window.__fcHook) return true; const app = __NYC_APP, cam0 = app.cameraSystem.camera; const V = cam0.position.constructor, Mx = cam0.matrix.constructor;
  const proto = Object.getPrototypeOf(cam0), orig = proto.updateMatrixWorld; const e = new V(), t = new V(), up = new V(0, 1, 0), m = new Mx();
  proto.updateMatrixWorld = function (f) { const F = window.__fc;
    if (F && this.isPerspectiveCamera && Math.abs(this.aspect - innerWidth / innerHeight) < 0.03 && window.WAGMI?.hwPoint) {
      const p = WAGMI.hwPoint({ rel: F.who, fwd: F.fwd, right: F.right, up: F.up }), h = WAGMI.hwPoint({ rel: F.who, up: F.aim });
      if (p && h) { e.set(p[0], p[1], p[2]); t.set(h[0], h[1], h[2]); this.position.copy(e); m.lookAt(e, t, up); this.quaternion.setFromRotationMatrix(m); if (this.fov !== F.fov) { this.fov = F.fov; this.updateProjectionMatrix(); } if (this.near > 0.05) { this.near = 0.05; this.updateProjectionMatrix(); } } }
    return orig.call(this, f); };
  window.__fcHook = true; return true; })()`;

const page = await launch({ port: +opt('port', 9431) });
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => null)]).catch(() => null);
for (const phone of PROFILES) {
  await page.phone(phone);
  await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(800);
  await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); try { sessionStorage.setItem('wg.rotate.off', '1'); } catch {} })()`);
  await page.send('Page.navigate', { url });
  const t0 = Date.now(); let ok = false, hit = 0;
  while (Date.now() - t0 < 200000) {
    await sleep(250);
    if (b.step) {
      const s = await ev(`(() => { const S = window.WAGMI && WAGMI.shotNow; if (!S) return null; const n = WAGMI.clock ? WAGMI.clock.now() : performance.now(); return { step: S.step, si: S.si, k: (n - S.at) / 1000 }; })()`);
      if (s && s.step === b.step && (b.si < 0 || s.si >= b.si) && s.k >= (b.secs || 0)) { if (await ev(SETTLED)) { ok = true; break; } }
    } else if (b.when && (await ev(b.when))) { if (!hit) hit = Date.now(); if (Date.now() - hit > (b.wait || 0) * 1000 && (await ev(SETTLED))) { ok = true; break; } }
  }
  const sfx = phone ? '-phone' : '', base = `${TAG}-${b.n}-${WHO.split(' ').pop().toLowerCase()}`;
  await page.shot(path.join(OUT, `${base}-beat${sfx}.png`));
  const shots = [];
  if (await ev(HOOK)) for (const v of VIEWS) {
    const r = ((ANG[v] ?? +v) * Math.PI) / 180;
    await ev(`window.__fc = { who: ${JSON.stringify(WHO)}, fwd: ${(F0.dist * Math.cos(r)).toFixed(3)}, right: ${(F0.dist * Math.sin(r)).toFixed(3)}, up: ${F0.up}, aim: ${F0.aim}, fov: ${F0.fov} }`);
    await sleep(900);
    const f = path.join(OUT, `${base}-${FRAME}-${v}${sfx}.png`); await page.shot(f); shots.push(path.basename(f));
  }
  await ev('window.__fc = null');
  if (opt('eval', null)) log({ phone, eval: await ev(opt('eval')) });
  log({ beat: b.n, phone, ok, secs: Math.round((Date.now() - t0) / 1000), shots });
}
page.close();
process.exit(0);
