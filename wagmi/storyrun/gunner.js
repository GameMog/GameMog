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
// (V2.2 R2: `weapon` 'smg' (Duke's compact SMG, wardrobe.js thing('smg')); `light` a PointLight made BEFORE the cut-in (so its
// pipelines are built in the warm pass, never mid-shot) that the flash drives: the muzzle lighting his balaclava and goggles;
// G.hold(point) keeps the arm out aimed at a point; G.burst(point, n, gap) a burst of n reports at it)
export function createGunner(R, { fig, car, chase, side = 'R', who = 'Mandi', auto = true, every = 2.4, max = 12, range = 42, hp = 34, barks = null, phone = false, flashScale = 0.34, weapon = 'pistol', light: light0 = null, lightK = 60, onFire = null } = {}) {
  const { W, app } = R;
  if (!fig?.root || !fig.bones) return null;
  const B = fig.bones, s = side;
  const gun = thing(weapon === 'smg' ? 'smg' : 'pistol'); gun.visible = false; app.scene.add(gun);
  const MUZ = weapon === 'smg' ? [0, 0.066, 0.33] : [0, 0.062, 0.16];
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.2, 2.0, 1.7) }));
  // (V2.1: Duke's from the Kastell bigger, seen from the car behind. V2.2: the rest of this line had been inside that comment,
  // so the flash was never in the scene: no muzzle flash on any shot)
  flash.scale.setScalar(flashScale); flash.visible = false; flash.raycast = () => {}; flash.renderOrder = 5; app.scene.add(flash);
  // (C2: no light of its own: a light added to the scene mid-ride rebuilds every lit material's pipeline (WebGPU), a
  // stall and, in headless captures, frames lost (the C1 chase clip's 'output-msaa' errors). The flash sprite is the flash)
  const light = light0 || null;
  const tracerGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const tracer = new THREE.Line(tracerGeo, new THREE.LineBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, depthWrite: false })); tracer.frustumCulled = false; tracer.raycast = () => {}; app.scene.add(tracer);
  let aim = 0, aimTo = null, lastShot = -1e9, shots = 0, flashT = 0, stopped = false, hits = 0, holdTo = 0, recoil = 0;
  const SMG = weapon === 'smg';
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
    const want = aimTo && (now() - lastShot < 2600 || now() < holdTo) ? 1 : 0;
    aim += (want - aim) * Math.min(1, (dt || 0.016) * (want ? 9 : 3));
    if (aim < 0.02 || !aimTo) { gun.visible = false; return; }
    const b1 = B[ARMS[0] + s]; if (!b1) return;
    fig.root.updateMatrixWorld(true);
    b1.getWorldPosition(sh);
    dir.subVectors(aimTo, sh); dir.y = Math.max(-0.4, Math.min(0.35, dir.y / Math.max(1, dir.length()))); dir.normalize();
    // (out through the window: the reach pushed out to her side first, so the arm never goes through the door)
    const rx = -Math.cos(car.heading) * (s === 'R' ? 1 : -1), rz = Math.sin(car.heading) * (s === 'R' ? 1 : -1);
    // (V2.2, the SMG two-handed: the elbows bent, the gun up at the shoulder, the head down behind it; each shot kicks
    // the hands back and up, recoil easing out)
    recoil = Math.max(0, recoil - (dt || 0.016) * 9);
    const reach = SMG ? 0.28 : 0.48, outK = SMG ? 0.1 : 0.22;
    hand.copy(sh).addScaledVector(dir, reach - recoil * 0.06); hand.x += rx * outK; hand.z += rz * outK; hand.y += (SMG ? 0.02 : 0.05) + recoil * 0.035;
    pole.copy(sh).add(V().set(rx * 0.3, -0.35, rz * 0.3));
    armTo(B, s, hand, pole, aim, ARMS);
    up.set(0, 1, 0); fw.copy(dir);
    try { orientHand(B, s, fw, up, aim); grip(B, s, aim); } catch {}
    fig.root.updateMatrixWorld(true);
    gun.visible = aim > 0.5;
    if (!SMG) { try { inHand(gun, B, s, { along: 'forearm', off: [0.01, 0.0, 0] }); } catch {} return; }
    // (the SMG: its grip in the shooting hand, its barrel on the target (not along the forearm: it read as held by the
    // stock, pointing back); the other hand up on its foregrip)
    try { B[ARMS[2] + s]?.getWorldPosition(gun.position); if (gun.parent) gun.parent.worldToLocal(gun.position); gun.up.set(0, 1, 0); gun.lookAt(aimTo.x, aimTo.y + recoil * 0.6, aimTo.z); gun.updateMatrixWorld(true);
      const o = s === 'R' ? 'L' : 'R', b2 = B[ARMS[0] + o];
      if (b2) { const fg = gun.localToWorld(V().set(0, -0.01, 0.15)), p2 = b2.getWorldPosition(V()).add(V().set(rx * 0.15, -0.4, rz * 0.15)); armTo(B, o, fg, p2, aim, ARMS); try { grip(B, o, aim); } catch {} }
    } catch {}
  };
  // the frame's flash, tracer and light falling off
  let raf = 0, last = now();
  const tick = () => {
    if (stopped) return;
    const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (flashT > 0) { flashT -= dt; const k = Math.max(0, flashT / 0.07); flash.material.opacity = k; flash.visible = k > 0;
      // (V2.2: the flash sized to the screen: at least ~1/14 of the distance to the lens, so a car's length off it still reads)
      try { const cam = app.cameraSystem?.camera; if (cam) flash.scale.setScalar(Math.max(flashScale, flash.position.distanceTo(cam.position) * 0.07) * (0.8 + Math.random() * 0.4)); } catch {} flash.material.rotation = (shots * 1.7) % 6.28; if (light) light.intensity = lightK * k; tracer.material.opacity = Math.max(0, flashT / 0.09); }
    else { flash.visible = false; if (light) light.intensity = 0; tracer.material.opacity = 0; }
    if (auto && shots < max && t - lastShot > every * 1000) { const c = target(); if (c) { aimTo = V().set(c.x, 0.5, c.z); if (aim > 0.8) fire(c); else lastShot = t - every * 1000 + 350; } }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  function fire(c0 = null) {
    const c = c0 || target();
    if (!c) return false;
    aimTo = V().set(c.x, c.y ?? 0.5, c.z);
    lastShot = now(); shots++; recoil = 1;
    // (the muzzle: the pistol's front, else her hand out of the window)
    const muzzle = V(); if (gun.visible) gun.localToWorld(muzzle.set(MUZ[0], MUZ[1], MUZ[2])); else { B[ARMS[2] + s]?.getWorldPosition(muzzle); }
    flash.position.copy(muzzle); if (light) light.position.copy(muzzle); flashT = 0.09;
    const hit = V().set(c.x + (Math.random() - 0.5) * 0.8, c.y != null ? c.y + (Math.random() - 0.5) * 0.9 : 0.38, c.z + (Math.random() - 0.5) * 0.8);
    const P = tracerGeo.attributes.position; P.setXYZ(0, muzzle.x, muzzle.y, muzzle.z); P.setXYZ(1, hit.x, hit.y, hit.z); P.needsUpdate = true;
    report(W);
    try { onFire?.(c, muzzle); } catch {}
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
  // (the arm out and aimed at a world point for secs, no shot yet: the lean before a burst)
  function hold(p, secs = 1.5) { aimTo = V().set(p.x, p.y ?? 1.2, p.z); holdTo = now() + secs * 1000; }
  // (a burst at a world point: n reports gap s apart, each its flash, its light and its report)
  function burst(p, n = 5, gap = 0.08) { hold(p, n * gap + 0.8); let k = 0; const one = () => { if (stopped) return; fire({ i: 98, x: p.x, z: p.z, y: p.y }); if (++k < n) setTimeout(one, gap * 1000); }; one(); }
  return { fire, stop, hold, burst, gun, flash, get shots() { return shots; }, get hits() { return hits; }, get lastAt() { return lastShot; }, get aim() { return aim; }, target };
}
