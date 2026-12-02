#!/usr/bin/env node
// Hotel Week's faces camera (the MetaHuman faces pass): hw-beats.mjs's beats, each shot as the runner frames it, then a
// close-up of each lead in it (a 30-degree lens 0.75 m in front of their head, a little to the side, held there each frame
// by a hook on the camera: a debug view, never in the game) so a before and after of Jake's and Doug's faces is the same
// moment. Desktop 1280x720 and phone 393x852 (touch, a phone's user agent: the phone copies of the bodies). One headless
// Chrome, closed at the end.
//   node tools/storyrun/hw-faces.mjs --base http://127.0.0.1:6435 --out <dir> --tag before|after [--only 03,09] [--phone|--both]
//        [--world <world.json path>] [--extra '&polish=0'] [--eval '<js logged at each beat>']
// writes <out>/mh-<beat>[-phone]-<tag>.png and <out>/mh-<beat>-<who>[-phone]-<tag>.png
import { launch } from './hw-probe.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const flag = (k) => a.includes('--' + k);
const BASE = opt('base', 'http://127.0.0.1:6435'), OUT = path.resolve(opt('out', '.')), TAG = opt('tag', 'after');
const WORLD = opt('world', '/tools/storyrun/test-packs/hotel-week/world.json');
const ONLY = opt('only', null)?.split(',');
const PROFILES = flag('both') ? [false, true] : [flag('phone')];
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (o) => console.log(JSON.stringify(o));

// (hw-beats.mjs's beats with Jake or Doug in them, and whose faces to take close, by the story's names: Doug is 'Det. Doug')
const BEATS = [
  { n: '03', name: 'room-1412', m: 'M01', jump: 's3-call', when: `WAGMI.mission?.run?.()?.type === 'call' && WAGMI.hwInSet?.()`, wait: 1.2, faces: ['Jake'] },
  { n: '08', name: 'victor', m: 'M02', jump: 'towel', step: 'towel', si: 1, secs: 1.6, faces: ['Jake'] },
  { n: '09', name: 'doug-arrives', m: 'M02', jump: 'doug', step: 'doug', si: -1, secs: 2.2, faces: ['Det. Doug', 'Jake'] },
  { n: '11', name: 'doug-interceptor', m: 'M02', jump: 'circle', when: `/You see that guy/.test(document.querySelector('#wg .wg-line')?.textContent || '')`, wait: 1.2, faces: ['Det. Doug'] },
  { n: '12', name: 'dana-door', m: 'M02', jump: 's17-set', step: 'door', si: 1, secs: 1.6, faces: ['Jake'] },
  { n: '14', name: 'night-window', m: 'N1', jump: null, when: `(WAGMI.mission?.run?.()?.log || []).some((x) => x[0] === 'time')`, wait: 6, faces: ['Jake'] },
];
const EXTRA = opt('extra', '');   // (--extra '&polish=0': url params for a look at a difference)
const url = (b) => `${BASE}/?city=sf&pack=${WORLD}&nogate&mission=${b.m}${b.jump ? `&step=${b.jump}` : ''}${b.extra || ''}${EXTRA}`;
const SETTLED = `(() => { const f = document.querySelector('#wg .wg-fade'); const fo = f ? +getComputedStyle(f).opacity : 0;
  const l = document.querySelector('#wg .wg-line'); let lo = 1; if (l && !l.classList.contains('hide')) { lo = 1; for (let e = l; e && e.nodeType === 1; e = e.parentElement) lo *= +getComputedStyle(e).opacity; }
  return fo < 0.02 && lo > 0.98; })()`;
// (the close-up: the camera put in front of a head each frame, just before the frame's matrices are taken; the head
// bone sits at the skull's base, so the lens and its aim a few cm up, at the eyes)
const HOOK = `(() => { if (window.__fcHook) return true; const app = __NYC_APP, cam0 = app.cameraSystem.camera; const V = cam0.position.constructor, Mx = cam0.matrix.constructor;
  // (on every perspective camera drawn at the screen's shape: the city's own, and a set's (sets.js draws a room through its own lens))
  const proto = Object.getPrototypeOf(cam0), orig = proto.updateMatrixWorld; const e = new V(), t = new V(), up = new V(0, 1, 0), m = new Mx();
  proto.updateMatrixWorld = function (f) { const F = window.__fc;
    if (F && this.isPerspectiveCamera && Math.abs(this.aspect - innerWidth / innerHeight) < 0.03 && window.WAGMI?.hwPoint) {
      const p = WAGMI.hwPoint({ rel: F.who, fwd: F.fwd, right: F.right, up: F.up }), h = WAGMI.hwPoint({ rel: F.who, up: F.aim });
      if (p && h) { e.set(p[0], p[1], p[2]); t.set(h[0], h[1], h[2]); this.position.copy(e); m.lookAt(e, t, up); this.quaternion.setFromRotationMatrix(m); if (this.fov !== F.fov) { this.fov = F.fov; this.updateProjectionMatrix(); } } }
    return orig.call(this, f); };
  window.__fcHook = true; return true; })()`;

const page = await launch({ port: +opt('port', 9479) });
const ev = (js) => Promise.race([page.eval(js), sleep(10000).then(() => null)]).catch(() => null);
const errs = [];
page.on((m) => { if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 200)); });
for (const phone of PROFILES) {
  await page.phone(phone);
  for (const b of BEATS) {
    if (ONLY && !ONLY.includes(b.n)) continue;
    await page.send('Page.navigate', { url: BASE + '/?city=sf' }); await sleep(800);
    await ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mc.pack.hotel-week')) localStorage.removeItem(k); try { sessionStorage.setItem('wg.rotate.off', '1'); } catch {} })()`);
    await page.send('Page.navigate', { url: url(b) });
    const t0 = Date.now(); let ok = false, hit = 0;
    while (Date.now() - t0 < 180000) {
      await sleep(250);
      if (b.step) {
        const s = await ev(`(() => { const S = window.WAGMI && WAGMI.shotNow; if (!S) return null; const n = WAGMI.clock ? WAGMI.clock.now() : performance.now(); return { step: S.step, si: S.si, k: (n - S.at) / 1000 }; })()`);
        // (si -1: any shot of the step, the first one held long enough: Doug's arrival cuts fast and a 250 ms poll missed its first shot)
        if (s && s.step === b.step && (b.si < 0 || s.si === b.si) && s.k >= b.secs) { if (await ev(SETTLED)) { ok = true; break; } }
        if (s && s.step === b.step && b.si >= 0 && s.si > b.si) { log({ beat: b.n, missed: s }); break; }
      } else if (await ev(b.when)) { if (!hit) hit = Date.now(); if (Date.now() - hit > (b.wait || 0) * 1000 && (await ev(SETTLED))) { ok = true; break; } }
    }
    const sfx = `${phone ? '-phone' : ''}-${TAG}.png`;
    await page.shot(path.join(OUT, `mh-${b.name}${sfx}`));
    const info = await ev(`({ ready: !!WAGMI.ready, run: WAGMI.mission?.run?.()?.id || null })`);
    const faces = [];
    if (await ev(HOOK)) for (const who of b.faces) {
      await ev(`window.__fc = { who: ${JSON.stringify(who)}, fwd: 0.75, right: 0.14, up: 0.06, aim: 0.045, fov: 30 }`); await sleep(700);
      const f = path.join(OUT, `mh-${b.name}-${who.split(' ').pop().toLowerCase()}${sfx}`); await page.shot(f); faces.push(path.basename(f));
    }
    await ev('window.__fc = null');
    if (opt('eval', null)) log({ beat: b.n, phone, eval: await ev(opt('eval')) });
    log({ beat: b.n, phone, ok, secs: Math.round((Date.now() - t0) / 1000), info, faces, errors: errs.splice(0).slice(0, 3) });
  }
}
page.close();
process.exit(0);
