// Mog City story runner: the PASSENGER GUNNER (Goonstown Phase C, the story bible's E2). The player drives; the person in
// the passenger seat (Mandi) leans her arm out of the window with a pistol and shoots the chasing cars' TYRES and ENGINES,
// never a person: a hit blows a tyre (the car slowed for good and kicked off its line, pursuit's chase.shoot) and the
// second or third wrecks it, smoking. Rated-M, non-lethal reads only (the owner's line: Mandi shoots vehicles).
//   const G = createGunner(R, { fig, car, chase: () => chaseRef, side: 'R', who: 'Mandi', barks })
//   G.fire()   one shot now at the nearest car in her arc (a story line's `shoot: true`), -> true if it fired
//   G.stop()   arm down, pistol away, the hooks off
// On her own (auto: true) she fires at a car in her arc within 42 m every `every` s (2.4), up to `max` shots a step.
// The shot: her arm out of the window toward the car (two-bone reach over the sitting clip, the hand turned along the
// forearm), the pistol in her hand (wardrobe.js thing('pistol')), a muzzle flash (an additive sprite, and a light on a
// computer), a tracer to the tyre, sparks at it (the crash's fx), the report (made here: WebAudio noise and a body, no
// file), a slap-back off the street.
import * as THREE from 'three/webgpu';
import { armTo } from '../mission/m3-set.js';
import { thing, orientHand, inHand, grip } from './wardrobe.js';

const ARMS = ['upperarm01_', 'lowerarm01_', 'wrist_'];
const V = () => new THREE.Vector3();
let flashTex = null;
function flashTexture() {
  if (flashTex) return flashTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.25, 'rgba(255,200,110,0.9)'); g.addColorStop(1, 'rgba(255,120,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  flashTex = new THREE.CanvasTexture(c); flashTex.colorSpace = THREE.SRGBColorSpace; return flashTex;
}
// the report: a sharp noise crack, a low body under it, a short tail off the walls (room: a longer, darker tail, a shot
// indoors or between buildings in a cutscene: C3.1.1 the owner's "we must HEAR the gunshot", runner.js shot.bang)
export function gunshot(W, { gain = 1.0, room = true } = {}) { report(W, gain, room); }
function report(W, gain = 0.9, room = false) {
  try {
    const A = W.audio, ctx = A?.ctx; if (!ctx) return;
    const out = ctx.createGain(); out.gain.value = gain; out.connect(A.bus?.sfx || ctx.destination);
    const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.5), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    const n2 = room ? Math.floor(ctx.sampleRate * 1.1) : n, b2 = room ? ctx.createBuffer(1, n2, ctx.sampleRate) : b, d2 = room ? b2.getChannelData(0) : d;
    for (let i = 0; i < n2; i++) { const k = i / ctx.sampleRate; d2[i] = (Math.random() * 2 - 1) * (k < 0.004 ? 1 : Math.exp(-k * 38) * 0.6 + (room ? Math.exp(-k * 4.5) * 0.16 : Math.exp(-k * 7) * 0.08)); }
    const src = ctx.createBufferSource(); src.buffer = room ? b2 : b;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
    src.connect(hp); hp.connect(out); src.start(t);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    og.gain.setValueAtTime(0.9, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.18);
    setTimeout(() => { try { out.disconnect(); } catch {} }, room ? 1500 : 900);
  } catch {}
}
export function createGunner(R, { fig, car, chase, side = 'R', who = 'Mandi', auto = true, every = 2.4, max = 12, range = 42, hp = 34, barks = null, phone = false, flashScale = 0.34 } = {}) {
  const { W, app } = R;
  if (!fig?.root || !fig.bones) return null;
  const B = fig.bones, s = side;
  const gun = thing('pistol'); gun.visible = false; app.scene.add(gun);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff }));
  flash.scale.setScalar(flashScale); // (V2.1: Duke's from the Kastell bigger, seen from the car behind) flash.visible = false; flash.raycast = () => {}; app.scene.add(flash);
  // (C2: no light of its own: a light added to the scene mid-ride rebuilds every lit material's pipeline (WebGPU), a
  // stall and, in headless captures, frames lost (the C1 chase clip's 'output-msaa' errors). The flash sprite is the flash)
  const light = null;
  const tracerGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const tracer = new THREE.Line(tracerGeo, new THREE.LineBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, depthWrite: false })); tracer.frustumCulled = false; tracer.raycast = () => {}; app.scene.add(tracer);
  let aim = 0, aimTo = null, lastShot = -1e9, shots = 0, flashT = 0, stopped = false, hits = 0;
  const now = () => performance.now();
  // the car she aims at: the nearest live one in her arc (the side of the car she sits on, and behind), in range
  function target() {
    const v = chase?.()?.view?.(); if (!v?.cars) return null;
    const h = car.heading, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h); // (his car's forward, and its right: the passenger's side)
    let best = null;
    for (const c of v.cars) {
      if (c.wrecked) continue;
      const dx = c.x - car.position.x, dz = c.z - car.position.z, d = Math.hypot(dx, dz); if (d > range || d < 4) continue;
      const fwd = (dx * fx + dz * fz) / d, right = (dx * rx + dz * rz) / d * (s === 'R' ? 1 : -1);
      // (behind her, or out to her side; never across the driver or straight over the bonnet)
      if (fwd > 0.55 || right < -0.35) continue;
      if (!best || d < best.d) best = { ...c, d };
    }
    return best;
  }
  // her arm out of the window toward the point, over the sitting clip (fig.post, after the clip each frame)
  const post0 = fig.post;
  const sh = V(), dir = V(), hand = V(), pole = V(), up = V(), fw = V();
  fig.post = (dt) => {
    try { post0?.(dt); } catch {}
    const want = aimTo && now() - lastShot < 2600 ? 1 : 0;
    aim += (want - aim) * Math.min(1, (dt || 0.016) * (want ? 9 : 3));
    if (aim < 0.02 || !aimTo) { gun.visible = false; return; }
    const b1 = B[ARMS[0] + s]; if (!b1) return;
    fig.root.updateMatrixWorld(true);
    b1.getWorldPosition(sh);
    dir.subVectors(aimTo, sh); dir.y = Math.max(-0.4, Math.min(0.35, dir.y / Math.max(1, dir.length()))); dir.normalize();
    // (out through the window: the reach pushed out to her side first, so the arm never goes through the door)
    const rx = -Math.cos(car.heading) * (s === 'R' ? 1 : -1), rz = Math.sin(car.heading) * (s === 'R' ? 1 : -1);
    hand.copy(sh).addScaledVector(dir, 0.48); hand.x += rx * 0.22; hand.z += rz * 0.22; hand.y += 0.05;
    pole.copy(sh).add(V().set(rx * 0.3, -0.35, rz * 0.3));
    armTo(B, s, hand, pole, aim, ARMS);
    up.set(0, 1, 0); fw.copy(dir);
    try { orientHand(B, s, fw, up, aim); grip(B, s, aim); } catch {}
    fig.root.updateMatrixWorld(true);
    gun.visible = aim > 0.5;
    try { inHand(gun, B, s, { along: 'forearm', off: [0.01, 0.0, 0] }); } catch {}
  };
  // the frame's flash, tracer and light falling off
  let raf = 0, last = now();
  const tick = () => {
    if (stopped) return;
    const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (flashT > 0) { flashT -= dt; const k = Math.max(0, flashT / 0.07); flash.material.opacity = k; flash.visible = k > 0; if (light) light.intensity = 60 * k; tracer.material.opacity = Math.max(0, flashT / 0.09); }
    else { flash.visible = false; if (light) light.intensity = 0; tracer.material.opacity = 0; }
    if (auto && shots < max && t - lastShot > every * 1000) { const c = target(); if (c) { aimTo = V().set(c.x, 0.5, c.z); if (aim > 0.8) fire(c); else lastShot = t - every * 1000 + 350; } }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  function fire(c0 = null) {
    const c = c0 || target();
    if (!c) return false;
    aimTo = V().set(c.x, 0.5, c.z);
    lastShot = now(); shots++;
    // (the muzzle: the pistol's front, else her hand out of the window)
    const muzzle = V(); if (gun.visible) gun.localToWorld(muzzle.set(0, 0.062, 0.16)); else { B[ARMS[2] + s]?.getWorldPosition(muzzle); }
    flash.position.copy(muzzle); if (light) light.position.copy(muzzle); flashT = 0.09;
    const hit = V().set(c.x + (Math.random() - 0.5) * 0.8, 0.38, c.z + (Math.random() - 0.5) * 0.8);
    const P = tracerGeo.attributes.position; P.setXYZ(0, muzzle.x, muzzle.y, muzzle.z); P.setXYZ(1, hit.x, hit.y, hit.z); P.needsUpdate = true;
    report(W);
    try { const nx = muzzle.x - hit.x, nz = muzzle.z - hit.z, n = Math.hypot(nx, nz) || 1; W.crash?.fx?.spark?.(hit.x, hit.y, hit.z, nx / n, nz / n, 14, 5); } catch {}
    const r = chase?.()?.shoot?.(c.i, { hp });
    W.hwGunner = { shots, hits: hits + (r ? 1 : 0), wrecked: (W.hwGunner?.wrecked || 0) + (r?.wrecked ? 1 : 0) };
    if (r) { hits++; R.M?.()?.log?.push(['gunner', 'hit', c.i, r.wrecked]); if (barks) barks(r.wrecked ? 'wreck' : 'hit', c); }
    return true;
  }
  function stop() {
    stopped = true; cancelAnimationFrame(raf); fig.post = post0; aim = 0;
    for (const o of [gun, flash, tracer, light]) if (o) app.scene.remove(o);
  }
  return { fire, stop, get shots() { return shots; }, get hits() { return hits; }, get lastAt() { return lastShot; }, target };
}
