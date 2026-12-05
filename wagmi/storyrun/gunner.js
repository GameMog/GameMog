// Mog City story runner: the PASSENGER GUNNER (Goonstown Phase C, the story bible's E2). The player drives; the person in
// the passenger seat (Mandi) leans her arm out of the window with a pistol and shoots the chasing cars' TYRES and ENGINES,
// never a person: a hit blows a tyre (the car slowed for good and kicked off its line, pursuit's chase.shoot) and the
// second or third wrecks it, smoking. Rated-M, non-lethal reads only (the owner's line: Mandi shoots vehicles).
//   const G = createGunner(R, { fig, car, chase: () => chaseRef, side: 'R', who: 'Mandi', barks })
//   G.fire()   one shot now at the nearest car in her arc (a story line's `shoot: true`), -> true if it fired
//   G.stop()   arm down, pistol away, the hooks off
// On her own (auto: true) she fires at a car in her arc within 42 m every `every` s (2.4), up to `max` shots a step.
// The shot: her arm out of the window toward the car (two-bone reach over the sitting clip, the hand turned along the
// forearm), the pistol in her hand (wardrobe.js thing('pistol')); the SMG two-handed, its stock in the shoulder.
// (V2.2 C3.4, the owner on R2's drive-by: "need real gunfire, this is unacceptable": the old flash was a soft orange glow
// sprite, a sun. GUNFIRE, the class for every gun here (Duke, the goons, Mandi, the cops, M02's robbery by its report):
//   - the MUZZLE FLASH: an additive star of thin meshes (a forward jet, 4-5 side petals, a small star to the lens), a white
//     -yellow core to orange tips, a new roll and shape every shot, up 1-2 frames only; no glow ball, no sun
//   - a one-frame pulse of the light the caller made before its warm pass (`light`), on the shooter's face and hands
//   - smoke: small grey puffs off the muzzle and thin wisps from it after a burst (one instanced billboard pool a scene)
//   - brass: casings out of the gun's right side, tumbling, bouncing on the road with a tink (WebAudio)
//   - tracers, thin and fast; at the target sparks, glass chips (on glass) and dust (the crash's own fx, a car or a pane:
//     NO person is ever a target here)
//   - recoil: the kick, the muzzle climbing over a burst, a micro shake on a close lens
//   - the report: a sharp crack, the gun's mechanical rattle, the street's slap back (made here: no files)
import * as THREE from 'three/webgpu';
import { attribute, uv, texture, vec2, vec3, vec4, float, modelViewMatrix, cameraProjectionMatrix, positionGeometry, mrt } from 'three/tsl';
import { armTo } from '../mission/m3-set.js';
import { world } from '../world/index.js';
import { thing, orientHand, inHand, grip, handFrame, turnOnce, thisFrame } from './wardrobe.js';

const ARMS = ['upperarm01_', 'lowerarm01_', 'wrist_'];
const V = () => new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------------------------------------------ the report
// the report: a sharp crack (a few ms of hard noise, then a fast highpassed decay), a low body under it, the gun's own
// mechanical rattle (the bolt's clicks just after), the street's slap back off the shopfronts (a darker delayed copy, a
// second further off); room: a longer, darker tail, a shot indoors or between buildings in a cutscene (C3.1.1 the
// owner's "we must HEAR the gunshot", runner.js shot.bang)
export function gunshot(W, { gain = 1.0, room = true } = {}) { report(W, gain, room); }
function noise(ctx, secs, env) {
  const n = Math.max(1, Math.floor(ctx.sampleRate * secs)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * env(i / ctx.sampleRate);
  return b;
}
function report(W, gain = 0.9, room = false, { smg = false } = {}) {
  try {
    const A = W.audio, ctx = A?.ctx; if (!ctx) return;
    // (its peak kept near the old report's (~1.8 into the bus): the crack, the body and the slap together run hotter)
    const out = ctx.createGain(); out.gain.value = gain * 0.68; out.connect(A.bus?.sfx || ctx.destination);
    const t = ctx.currentTime, rate = rnd(0.94, 1.07);
    // (the dry shot: the crack and the body, into the dry out and into the slap-back's delay line)
    const dry = ctx.createGain(); dry.gain.value = 1; dry.connect(out);
    const crack = ctx.createBufferSource(); crack.buffer = noise(ctx, 0.09, (k) => (k < 0.0025 ? 1 : Math.exp(-(k - 0.0025) * 95) * 0.85)); crack.playbackRate.value = rate;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1100;
    const ck = ctx.createGain(); ck.gain.value = 1.15; crack.connect(hp); hp.connect(ck); ck.connect(dry); crack.start(t);
    const body = ctx.createBufferSource(); body.buffer = noise(ctx, room ? 1.1 : 0.4, (k) => (k < 0.004 ? 1 : Math.exp(-k * 30) * 0.6 + (room ? Math.exp(-k * 4.5) * 0.16 : Math.exp(-k * 9) * 0.06)));
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = room ? 2600 : 3800;
    const bp = ctx.createBiquadFilter(); bp.type = 'highpass'; bp.frequency.value = 160; body.connect(bp); bp.connect(lp); lp.connect(dry); body.start(t);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150 * rate, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.11);
    og.gain.setValueAtTime(0.95, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(og); og.connect(dry); o.start(t); o.stop(t + 0.17);
    // (the mechanism: two or three short metallic clicks a few tens of ms after, the bolt home; an SMG's a touch louder)
    const clicks = smg ? [0.016, 0.031, 0.047] : [0.022, 0.04];
    for (const dl of clicks) {
      const c = ctx.createBufferSource(); c.buffer = noise(ctx, 0.006, (k) => Math.exp(-k * 900)); c.playbackRate.value = rnd(0.9, 1.15);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(3000, 4600); f.Q.value = 7;
      const g = ctx.createGain(); g.gain.value = smg ? 0.55 : 0.4; c.connect(f); f.connect(g); g.connect(out); c.start(t + dl * rnd(0.9, 1.1));
    }
    // (the street's slap: the shot back off the shopfronts across, darker, 70-110 ms on, and the block's further off)
    if (!room) {
      for (const [dl, k, lf] of [[rnd(0.07, 0.11), 0.42, 2200], [rnd(0.17, 0.24), 0.18, 1300]]) {
        const d = ctx.createDelay(0.4); d.delayTime.value = dl; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lf;
        const g = ctx.createGain(); g.gain.value = k; dry.connect(d); d.connect(f); f.connect(g); g.connect(out);
      }
    }
    setTimeout(() => { try { out.disconnect(); dry.disconnect(); } catch {} }, room ? 1600 : 1000);
  } catch {}
}
// a casing on the road: a short bright ring (three partials, a fast decay), quiet
let tinkT = 0;
function tink(W, k = 1) {
  try {
    const A = W.audio, ctx = A?.ctx; if (!ctx) return; const t = ctx.currentTime; if (t - tinkT < 0.03) return; tinkT = t;
    const out = ctx.createGain(); out.gain.value = 0.07 * k; out.connect(A.bus?.sfx || ctx.destination);
    const f0 = rnd(3300, 4300);
    for (const [m, a, dk] of [[1, 1, 0.09], [1.52, 0.6, 0.06], [2.31, 0.35, 0.04]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f0 * m;
      g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dk * rnd(0.8, 1.3)); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.16);
    }
    setTimeout(() => { try { out.disconnect(); } catch {} }, 300);
  } catch {}
}

// ------------------------------------------------------------------------------- the scene's shared bits (one a scene)
// smoke and dust: instanced soft billboards (iPos, iSize: size and spin, iAlpha, iCol), lit by the hour's sky like the
// crash's water; brass: an instanced casing pool. Both always drawn (one tiny instance under the street when idle), so
// their pipelines are built in the first warm pass and the first shot never stalls
function puffAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = R() * 11, r = 8 + R() * 12, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
function puffPool(scene, max) {
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1);
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const aPos = A('iPos', 3), aSize = A('iSize', 2), aAlpha = A('iAlpha', 1), aCol = A('iCol', 3);
  g.instanceCount = 1; aPos.array[1] = -200;
  const iPos = attribute('iPos', 'vec3'), iSize = attribute('iSize', 'vec2'), iAlpha = attribute('iAlpha', 'float'), iCol = attribute('iCol', 'vec3');
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mv = modelViewMatrix.mul(vec4(iPos, 1)), cs = iSize.y.cos(), sn = iSize.y.sin();
  const px = positionGeometry.x.mul(iSize.x), py = positionGeometry.y.mul(iSize.x);
  m.vertexNode = cameraProjectionMatrix.mul(vec4(mv.xy.add(vec2(px.mul(cs).sub(py.mul(sn)), px.mul(sn).add(py.mul(cs)))), mv.z, mv.w));
  const U = world.look?.cityUniforms;
  // (and a floor of its own: at night the hour's sky alone left it black on black, unseen)
  const lit = U ? U.uSkyHorizonColor.mul(0.5).add(U.uSkyTopColor.mul(0.25)).add(U.uSunColor.mul(U.uSkyHorizonColor.g.mul(0.3))).add(0.16) : vec3(0.6, 0.62, 0.66);
  m.colorNode = vec4(lit.mul(iCol), texture(puffAtlas(), uv()).a.mul(iAlpha));
  m.mrtNode = mrt({ normal: vec4(0, 0, 0, 0), metalRough: vec4(0, 0, 0, 0) });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'gun-smoke'; mesh.raycast = () => {}; scene.add(mesh);
  const list = [];
  return { mesh, list,
    // o: { x, y, z, vx, vy, vz, life, size, size1, alpha, col: [r, g, b], drag, rise, fadeIn }
    emit(o) { if (list.length >= max) list.shift(); list.push(Object.assign({ age: 0, drag: 2.5, rise: 0.25, fadeIn: 0.04, spin: rnd(0, 6.28), w: rnd(-0.8, 0.8) }, o)); },
    update(dt) {
      let n = 0;
      for (let i = 0; i < list.length; i++) { const p = list[i]; p.age += dt; if (p.age >= p.life) continue;
        const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.rise * dt; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.spin += p.w * dt; list[n++] = p; }
      list.length = n;
      const Ps = aPos.array, S = aSize.array, Al = aAlpha.array, C = aCol.array;
      for (let i = 0; i < n; i++) { const p = list[i], u = p.age / p.life;
        Ps[i * 3] = p.x; Ps[i * 3 + 1] = p.y; Ps[i * 3 + 2] = p.z; S[i * 2] = p.size + (p.size1 - p.size) * Math.sqrt(u); S[i * 2 + 1] = p.spin;
        Al[i] = p.alpha * Math.min(1, p.age / p.fadeIn) * (1 - u) * (1 - u); C[i * 3] = p.col[0]; C[i * 3 + 1] = p.col[1]; C[i * 3 + 2] = p.col[2]; }
      if (!n) { Ps[0] = 0; Ps[1] = -200; Ps[2] = 0; S[0] = 0.001; Al[0] = 0; }
      g.instanceCount = Math.max(1, n);
      for (const a of [aPos, aSize, aAlpha, aCol]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * a.itemSize); a.needsUpdate = true; }
    } };
}
function brassPool(scene, max, ground, W) {
  const geo = new THREE.CylinderGeometry(0.0048, 0.0048, 0.019, 8); geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: '#C79A45', metalness: 0.92, roughness: 0.28 }); mat.name = 'gun-brass';
  const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = false; m.name = 'gun-brass'; m.raycast = () => {}; scene.add(m);
  const d = new THREE.Object3D(), list = [];
  const idle = () => { d.position.set(0, -200, 0); d.scale.setScalar(0.001); d.rotation.set(0, 0, 0); d.updateMatrix(); m.setMatrixAt(0, d.matrix); m.count = 1; };
  idle();
  return { m, list,
    emit(o) { if (list.length >= max) list.shift(); list.push(Object.assign({ life: 0, max: rnd(3.5, 5), rest: false, bounces: 0, rx: rnd(0, 6), ry: rnd(0, 6), rz: rnd(0, 6), wx: rnd(-40, 40), wy: rnd(-25, 25), wz: rnd(-40, 40), gy: ground(o.x, o.z) }, o)); },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.life += dt; if (p.life > p.max) { list.splice(i, 1); continue; } if (p.rest) continue;
        p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
        if (p.y < p.gy + 0.005) { p.y = p.gy + 0.005; const hit = -p.vy; p.vy = hit * rnd(0.25, 0.42); p.vx *= 0.55; p.vz *= 0.55; p.wx *= 0.5; p.wz *= 0.5; p.wy *= 0.7;
          if (hit > 0.7 && p.bounces < 3) { p.bounces++; tink(W, Math.min(1, hit / 3) * (p.bounces === 1 ? 1 : 0.6)); }
          if (hit < 0.5 && Math.hypot(p.vx, p.vz) < 0.25) { p.rest = true; p.vy = 0; } } }
      let n = 0;
      for (const p of list) { const f = Math.min(1, (p.max - p.life) / 0.6); d.position.set(p.x, p.y, p.z); d.rotation.set(p.rest ? 0 : p.rx, p.ry, p.rest ? 0 : p.rz); d.scale.setScalar(f); d.updateMatrix(); m.setMatrixAt(n++, d.matrix); }
      if (!n) idle(); else m.count = n;
      const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * 16); a.needsUpdate = true;
    } };
}
// the scene's gunfire bits, made once (before a cut-in's warm pass when a stager makes its gunner there)
export function gunFx(R) {
  const W = R.W || R, app = W.app; if (!app?.scene) return null;
  if (W.gunfx && W.gunfx.scene === app.scene) return W.gunfx;
  const phone = !!R.isPhone?.();
  const cm = app.controllerManager, ground = (x, z) => { const y = cm?.getGroundHeight?.(x, z, 'person'); return Number.isFinite(y) ? y : 0; };
  const stats = { shots: 0, flashes: 0, puffs: 0, brass: 0, tinks: 0, tracers: 0, impacts: 0, shakes: 0 };
  const smoke = puffPool(app.scene, phone ? 90 : 200), brass = brassPool(app.scene, phone ? 40 : 90, ground, W);
  // (the casings' tinks counted: the pool's own stats object)
  const bu = brass.update; brass.update = (dt) => { const n0 = brass.list.reduce((a, p) => a + p.bounces, 0); bu(dt); stats.tinks += Math.max(0, brass.list.reduce((a, p) => a + p.bounces, 0) - n0); };
  const F = { scene: app.scene, smoke, brass, count: stats, phone, ground, live: new Set(), stats: () => ({ ...stats, smokeLive: smoke.list.length, brassLive: brass.list.length }) };
  let last = performance.now();
  const loop = () => { if (W.gunfx !== F) return; const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t; try { smoke.update(dt); brass.update(dt); } catch {} requestAnimationFrame(loop); };
  W.gunfx = F; requestAnimationFrame(loop);
  return F;
}

// ------------------------------------------------------------------------------------------------- the muzzle flash
// built in the gun's frame (+z down the barrel, the muzzle at the origin) each shot: a forward jet (two crossed diamonds),
// 4-5 petals out round it leaning forward, each two crossed thin diamonds; a vertex colour white-hot at the root to
// orange to black at the tips (additive: black is nothing). Its own small star turned to the lens over the muzzle
const JET = 2, PET = 5, STAR = 6;
const CORE = [1.8, 1.6, 1.15], MID = [1.15, 0.62, 0.2], NONE = [0, 0, 0];
function flashGeometry() {
  const n = (JET * 2 + PET * 2 * 2) * 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  return g;
}
const _d = V(), _a = V(), _b = V(), _z = new THREE.Vector3(0, 0, 1);
function shapeFlash(g, L, pistol) {
  const P = g.attributes.position.array, C = g.attributes.color.array; let i = 0;
  const vtx = (p, c, k = 1) => { P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2]; C[i] = c[0] * k; C[i + 1] = c[1] * k; C[i + 2] = c[2] * k; i += 3; };
  // a diamond from the root along d, its widest w at u of its length, in the plane of d and e: two triangles
  const diamond = (d, e, len, w, u, kc) => {
    const m = [d.x * len * u, d.y * len * u, d.z * len * u], tip = [d.x * len, d.y * len, d.z * len];
    const l = [m[0] + e.x * w, m[1] + e.y * w, m[2] + e.z * w], r = [m[0] - e.x * w, m[1] - e.y * w, m[2] - e.z * w];
    vtx([0, 0, 0], CORE, kc); vtx(l, MID, kc); vtx(tip, NONE);
    vtx([0, 0, 0], CORE, kc); vtx(tip, NONE); vtx(r, MID, kc);
  };
  const roll = rnd(0, Math.PI * 2);
  // (the jet: long and thin, the pistol's shorter and stubbier)
  const jl = L * rnd(0.85, 1.25) * (pistol ? 0.7 : 1), jw = L * rnd(0.055, 0.085);
  for (let k = 0; k < JET; k++) { const a = roll + k * Math.PI / 2; diamond(_z, _a.set(Math.cos(a), Math.sin(a), 0), jl, jw, rnd(0.18, 0.3), 1); }
  // (the petals: 4 or 5 round it at a fresh roll, each tilted forward 15-45 degrees, their lengths uneven)
  const np = Math.random() < 0.5 ? 4 : 5;
  for (let k = 0; k < PET; k++) {
    if (k >= np) { for (let q = 0; q < 12; q++) vtx([0, 0, 0], NONE); continue; }
    const a = roll + 0.4 + k * (Math.PI * 2 / np) + rnd(-0.25, 0.25), tilt = rnd(0.25, 0.8), len = L * rnd(0.2, 0.42) * (pistol ? 0.8 : 1);
    _d.set(Math.cos(a) * Math.cos(tilt), Math.sin(a) * Math.cos(tilt), Math.sin(tilt)).normalize();
    _a.crossVectors(_d, _z).normalize(); _b.crossVectors(_d, _a).normalize();
    const w = len * rnd(0.06, 0.1);
    diamond(_d, _a, len, w, rnd(0.2, 0.35), 0.9); diamond(_d, _b, len, w * 0.7, 0.3, 0.9);
  }
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
}
function starGeometry() {
  const g = new THREE.BufferGeometry(), P = [], C = [];
  for (let k = 0; k < STAR; k++) {
    const a0 = (k / STAR) * Math.PI * 2, a1 = a0 + Math.PI / STAR, a2 = a0 - Math.PI / STAR, r = k % 2 ? 0.55 : 1, w = 0.13;
    P.push(0, 0, 0, Math.cos(a0) * r, Math.sin(a0) * r, 0, Math.cos(a1) * w, Math.sin(a1) * w, 0); C.push(...CORE, ...NONE, ...MID);
    P.push(0, 0, 0, Math.cos(a2) * w, Math.sin(a2) * w, 0, Math.cos(a0) * r, Math.sin(a0) * r, 0); C.push(...CORE, ...MID, ...NONE);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
let flashMat = null, tracerMat = null;
const mats = () => {
  if (!flashMat) { flashMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); flashMat.name = 'gun-flash'; }
  if (!tracerMat) { tracerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.95, 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); tracerMat.name = 'gun-tracer'; }
  return { flashMat, tracerMat };
};

// (V2.2 R2: `weapon` 'smg' (Duke's compact SMG, wardrobe.js thing('smg')); `light` a PointLight made BEFORE the cut-in (so its
// pipelines are built in the warm pass, never mid-shot) that the flash drives: the muzzle lighting his balaclava and goggles;
// G.hold(point) keeps the arm out aimed at a point; G.burst(point, n, gap, { kind }) a burst of n at it)
export function createGunner(R, { fig, car, chase, side = 'R', who = 'Mandi', auto = true, every = 2.4, max = 12, range = 42, hp = 34, barks = null, phone = false, flashScale = 0.34, weapon = 'pistol', light: light0 = null, lightK = 60, onFire = null, lean = 0.3, twist = 0.76 } = {}) {
  const { W, app } = R;
  if (!fig?.root || !fig.bones) return null;
  const B = fig.bones, s = side;
  const SMG = weapon === 'smg';
  const FX = gunFx(R);
  // (the gun and its flash carried by what the shooter sits in (the seat's holder in the car): placed in the world after
  // the clip, the car's own move later in the frame left them a frame behind (15 cm at a crawl), the hands off the grip)
  const holder = fig.root.parent || app.scene;
  const place = (obj, wp, wq) => { holder.updateMatrixWorld(true); obj.position.copy(holder.worldToLocal(V().copy(wp))); if (wq) obj.quaternion.copy(holder.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq)); };
  const gun = thing(SMG ? 'smg' : 'pistol'); gun.visible = false; holder.add(gun);
  // (the SMG shouldered: its folded stock (the rods and plates down its left side) put away and the stock out behind the
  // receiver, two rods to a butt plate, in the shooter's shoulder)
  if (SMG) {
    for (const c of gun.children) if (Math.abs(c.position.x + 0.0275) < 0.003) c.visible = false;
    const st = new THREE.MeshStandardMaterial({ color: '#2B2D31', metalness: 0.75, roughness: 0.34 }), pb = new THREE.MeshStandardMaterial({ color: '#121315', roughness: 0.62 });
    for (const y of [0.05, 0.09]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.23, 8), st); r.rotation.x = Math.PI / 2; r.position.set(0, y, -0.165); gun.add(r); }
    const bt = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.095, 0.014), pb); bt.position.set(0, 0.06, -0.283); gun.add(bt);
  }
  const MUZ = SMG ? [0, 0.066, 0.322] : [0, 0.064, 0.162];
  const { flashMat: fm, tracerMat: tm } = mats();
  // (the flash and the tracers always in the scene (idle under the street, a speck), so their pipelines are built in the
  // warm pass with the rest; never added mid-shot)
  const flash = new THREE.Mesh(flashGeometry(), fm); flash.frustumCulled = false; flash.raycast = () => {}; flash.renderOrder = 6; flash.name = 'gun-flash';
  const star = new THREE.Mesh(starGeometry(), fm); star.frustumCulled = false; star.raycast = () => {}; star.renderOrder = 6; star.name = 'gun-flash-star';
  const park = (o) => { o.position.set(0, -200, 0); o.scale.setScalar(0.0001); };
  park(flash); park(star); holder.add(flash, star);
  const tracers = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), tm); m.frustumCulled = false; m.raycast = () => {}; m.name = 'gun-tracer'; park(m); app.scene.add(m); tracers.push({ m, on: false }); }
  const light = light0 || null;
  let aim = 0, aimTo = null, lastShot = -1e9, shots = 0, flashF = 0, stopped = false, hits = 0, holdTo = 0, recoil = 0, climb = 0, burstN = 0, wisps = 0;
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
  const sh = V(), dir = V(), hand = V(), pole = V(), up = V(), fw = V(), aimP = V();
  const gx = V(), gy = V(), gz = V(), pk = V(), w1 = V(), m4 = new THREE.Matrix4();
  const o = s === 'R' ? 'L' : 'R';
  let parked = null;
  const unpark = () => { if (!parked) return; if (parked.seat && !fig.seat) fig.seat = parked.seat; if (parked.sh && !fig.shoulders) fig.shoulders = parked.sh; parked = null; };
  // (a hand onto a point of the gun: the arm reached, the hand turned, then reached again by what the palm missed by)
  const handOn = (hs, at, fwd, back, pl, k) => {
    w1.copy(at); armTo(B, hs, w1, pl, k, ARMS);
    for (let it = 0; it < 2; it++) { try { orientHand(B, hs, fwd, back, k); } catch {} const F = handFrame(B, hs); if (!F) break; w1.add(V().subVectors(at, F.at)); B[ARMS[2] + hs]?.updateMatrixWorld(true); armTo(B, hs, V().copy(F.wrist).add(V().subVectors(at, F.at)), pl, k, ARMS); }
    try { orientHand(B, hs, fwd, back, k); grip(B, hs, k); } catch {}
    const F = handFrame(B, hs); if (F) dbg[hs] = { at: at.toArray(), palm: F.at.toArray(), wrist: F.wrist.toArray(), miss: +F.at.distanceTo(at).toFixed(3) };
  };
  const dbg = {};
  fig.post = (dt) => {
    try { post0?.(dt); } catch {}
    const want = aimTo && (now() - lastShot < 2600 || now() < holdTo) ? 1 : 0;
    aim += (want - aim) * Math.min(1, (dt || 0.016) * (want ? 9 : 3));
    if (aim < 0.02 || !aimTo) { gun.visible = false; unpark(); return; }
    const b1 = B[ARMS[0] + s]; if (!b1) return;
    recoil = Math.max(0, recoil - (dt || 0.016) * 11);
    // (the muzzle's climb over a burst: up a little each shot, settling once it stops)
    if (now() - lastShot > 180) climb = Math.max(0, climb - (dt || 0.016) * 0.9);
    fig.root.updateMatrixWorld(true);
    const rx = -Math.cos(car.heading) * (s === 'R' ? 1 : -1), rz = Math.sin(car.heading) * (s === 'R' ? 1 : -1);
    if (!SMG) {
      b1.getWorldPosition(sh);
      dir.subVectors(aimTo, sh); dir.y = Math.max(-0.4, Math.min(0.35, dir.y / Math.max(1, dir.length()))); dir.normalize();
      // (out through the window: the reach pushed out to her side first, so the arm never goes through the door)
      hand.copy(sh).addScaledVector(dir, 0.48 - recoil * 0.06); hand.x += rx * 0.22; hand.z += rz * 0.22; hand.y += 0.05 + recoil * 0.035 + climb * 0.25;
      pole.copy(sh).add(V().set(rx * 0.3, -0.35, rz * 0.3));
      armTo(B, s, hand, pole, aim, ARMS);
      up.set(0, 1, 0); fw.copy(dir);
      try { orientHand(B, s, fw, up, aim); grip(B, s, aim); } catch {}
      fig.root.updateMatrixWorld(true);
      gun.visible = aim > 0.5;
      try { inHand(gun, B, s, { along: 'forearm', off: [0.01, 0.0, 0] }); } catch {}
      return;
    }
    // (V2.2 C3.4, the SMG two-handed (the robbery's hold, C3.3): the chest turned to the target, bladed a little (the gun's
    // shoulder forward), the stock in the shoulder's pocket, the barrel level on the target; the right hand on the pistol
    // grip, the left on the foregrip, the elbows down. The upper body turned by the spine (the legs stay in the seat))
    // (the hold has the last word on the arms and the trunk while it is up: the cast's shoulder settle and seated trunk
    // hold (cast.js, run after this each frame) re-solved the arms from where the clip had the hands and eased the spine
    // behind the turn, the hands 15-20 cm off the grip; both stood aside while aiming (their restore() ran this frame))
    if (!parked && (fig.seat || fig.shoulders)) { parked = { seat: fig.seat, sh: fig.shoulders }; fig.seat = null; fig.shoulders = null; }
    const fr = thisFrame();
    const sL = B['upperarm01_L'], sR = B['upperarm01_R'];
    const sp = [['spine01', 0.2], ['spine02', 0.25], ['spine03', 0.25], ['spine04', 0.3]].filter(([n]) => B[n]);
    if (sL && sR && sp.length) {
      // (the trunk measured as the clip has it this frame: what this wrote last frame taken back first (turnOnce's first
      // call in a frame), else the turn measured off its own last turn came out short)
      for (const [n] of sp) turnOnce(B[n], new THREE.Quaternion(), fr);
      fig.root.updateMatrixWorld(true);
      const a = sL.getWorldPosition(V()), b = sR.getWorldPosition(V());
      const chest = V().subVectors(a, b).cross(V().set(0, 1, 0)); chest.y = 0; chest.normalize();
      const ah = Math.atan2(aimTo.x - (a.x + b.x) / 2, aimTo.z - (a.z + b.z) / 2), chH = Math.atan2(chest.x, chest.z);
      const blade = s === 'R' ? -0.05 : 0.05;
      let d = ah + blade - chH; d = Math.atan2(Math.sin(d), Math.cos(d)); d = Math.max(-twist, Math.min(twist, d)) * aim;
      // (the turn at most `twist` radians over the hips (the head stays square on the chest: the cut-in's neck rule, 45
      // degrees, measures the head over the lowest spine); a caller turns the whole body on its seat for the rest)
      // (and the upper body leaned out toward the target over the hips (into the window), `lean` radians, the hips kept
      // where they sit)
      const tl = V().set(0, 1, 0).cross(V().set(Math.sin(ah), 0, Math.cos(ah))).normalize(), tq = new THREE.Quaternion().setFromAxisAngle(tl, lean * aim);
      const tot = sp.reduce((x, [, k]) => x + k, 0) || 1;
      for (const [n, k] of sp) { turnOnce(B[n], new THREE.Quaternion().setFromAxisAngle(V().set(0, 1, 0), d * k / tot), fr); turnOnce(B[n], new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), tq, k / tot), fr); }
      fig.root.updateMatrixWorld(true);
    }
    // (the shoulder's pocket: inside the gun shoulder's joint toward the chest, a touch forward and down)
    const so = B[ARMS[0] + s], sOther = B[ARMS[0] + o]; so.getWorldPosition(sh);
    const across = sOther ? V().subVectors(sOther.getWorldPosition(V()), sh).normalize() : V();
    aimP.copy(aimTo); aimP.y += climb * Math.max(1, aimTo.distanceTo(sh)) * 0.06;
    gz.subVectors(aimP, sh).normalize();
    pk.copy(sh).addScaledVector(across, 0.055).addScaledVector(gz, 0.04); pk.y -= 0.035;
    gz.subVectors(aimP, pk); gz.y = Math.max(-0.5, Math.min(0.4, gz.y / Math.max(0.5, gz.length()))); gz.normalize();
    // (the kick: the gun back into the shoulder and the muzzle up)
    gz.y += recoil * 0.05; gz.normalize();
    gx.crossVectors(V().set(0, 1, 0), gz).normalize(); gy.crossVectors(gz, gx).normalize();
    m4.makeBasis(gx, gy, gz);
    const wq = new THREE.Quaternion().setFromRotationMatrix(m4), wp = V().copy(pk).addScaledVector(gz, 0.28 - recoil * 0.025).addScaledVector(gy, -0.045);
    place(gun, wp, wq);
    gun.updateMatrixWorld(true);
    gun.visible = aim > 0.5;
    try {
      // (the gun hand: palm on the right of the grip, the fingers round its front to the left, the back of the hand out)
      // (the gun's frame: +z down the barrel, +y up, so +x is the shooter's LEFT (a body facing +z has its left at +x))
      const gs = s === 'R' ? -1 : 1;
      const pR = gun.localToWorld(V().set(gs * 0.014, -0.04, -0.016));
      const fR = V().copy(gx).multiplyScalar(-gs * 0.85).addScaledVector(gz, 0.25).addScaledVector(gy, -0.35).normalize(), uR = V().copy(gx).multiplyScalar(gs).addScaledVector(gy, 0.25).normalize();
      handOn(s, pR, fR, uR, V().copy(sh).addScaledVector(gx, gs * 0.4).addScaledVector(gz, -0.1).add(V().set(0, -0.22, 0)), aim);
      // (the other hand round the foregrip from its side, the fingers across its front, the elbow down under the gun; the
      // magazine (the mag-well hold) when the foregrip is past its reach, as it is from a seat through a window)
      const oS = sOther ? sOther.getWorldPosition(V()) : sh, fg = gun.localToWorld(V().set(-gs * 0.016, -0.005, 0.2));
      const pL = oS.distanceTo(fg) < 0.5 ? fg : gun.localToWorld(V().set(-gs * 0.018, -0.055, 0.105));
      const fL = V().copy(gx).multiplyScalar(gs * 0.85).addScaledVector(gz, 0.2).normalize(), uL = V().copy(gx).multiplyScalar(-gs).addScaledVector(gy, -0.2).normalize();
      handOn(o, pL, fL, uL, V().copy(oS).addScaledVector(gx, -gs * 0.1).add(V().set(0, -0.5, 0)), aim);
    } catch {}
    fig.root.updateMatrixWorld(true);
  };
  // ---- the micro shake on a close lens: the camera turned a hair just after it is put where the shot wants it, for a few
  // frames after each round (only a lens within 4.5 m of the muzzle)
  const cs = app.cameraSystem; let shakeT = -1e9, shakeK = 0, wrap = null;
  const shakeOn = () => {
    if (!cs || cs.update === wrap) return;
    const prev = cs.update; wrap = function (dt, el) { prev.call(cs, dt, el); if (stopped) return; const u = (now() - shakeT) / 1000; if (u > 0.14) return; const cam = cs.camera, a = shakeK * (1 - u / 0.14);
      cam.rotateX((Math.random() - 0.5) * 0.007 * a); cam.rotateY((Math.random() - 0.5) * 0.005 * a); cam.position.y += (Math.random() - 0.5) * 0.008 * a; cam.updateMatrixWorld(); };
    wrap.prev = prev; cs.update = wrap;
  };
  // ---- the frame's flash (up 1-2 frames), the light's pulse, the tracers, the smoke after a burst
  let raf = 0, last = now();
  const tick = () => {
    if (stopped) return;
    const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
    // (a capture's still of a flash: W.gunfx.hold keeps the frame's flash, light and tracers as they are while it is set)
    if (FX.hold) { raf = requestAnimationFrame(tick); return; }
    // (flashF 3: just fired, not yet drawn; 2: the first frame drawn, now the second, smaller and dimmer; 1: gone)
    if (flashF === 3) flashF = 2;
    else if (flashF === 2) { flashF = 1; flash.scale.multiplyScalar(0.7); star.scale.multiplyScalar(0.55); if (light) light.intensity = lightK * 0.3; }
    else if (flashF === 1) { flashF = 0; park(flash); park(star); if (light) light.intensity = 0; }
    for (const tr of tracers) if (tr.on) {
      tr.u += dt * 260 / tr.len;
      const head = Math.min(1, tr.u), tail = Math.max(0, tr.u - tr.k);
      if (tail >= 1) { tr.on = false; park(tr.m); continue; }
      const a = V().lerpVectors(tr.a, tr.b, tail), b = V().lerpVectors(tr.a, tr.b, head), L = a.distanceTo(b);
      tr.m.position.copy(a).lerp(b, 0.5); tr.m.lookAt(b); tr.m.scale.set(tr.w, tr.w, Math.max(0.01, L));
    }
    // (after a burst, the barrel smoking: thin wisps off the muzzle rising for a second)
    if (wisps > 0 && gun.visible && t - lastShot > 120) { wisps -= dt; if (Math.random() < dt * 22) { const m = gun.localToWorld(V().set(MUZ[0], MUZ[1], MUZ[2])); FX.smoke.emit({ x: m.x, y: m.y, z: m.z, vx: rnd(-0.05, 0.05), vy: rnd(0.15, 0.35), vz: rnd(-0.05, 0.05), life: rnd(0.9, 1.4), size: 0.02, size1: rnd(0.07, 0.12), alpha: 0.16, col: [0.62, 0.62, 0.64], drag: 1.5, rise: 0.15 }); FX.count.puffs++; } }
    if (auto && shots < max && t - lastShot > every * 1000) { const c = target(); if (c) { aimTo = V().set(c.x, 0.5, c.z); if (aim > 0.8) fire(c); else lastShot = t - every * 1000 + 350; } }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  function fire(c0 = null) {
    const c = c0 || target();
    if (!c) return false;
    aimTo = V().set(c.x, c.y ?? 0.5, c.z);
    const t0 = now(); burstN = t0 - lastShot < 250 ? burstN + 1 : 0;
    climb = Math.min(SMG ? 1.2 : 0.6, (t0 - lastShot < 250 ? climb : 0) + (SMG ? 0.22 : 0.35));
    lastShot = t0; shots++; recoil = 1; FX.count.shots++;
    // (the muzzle: the gun's front, else her hand out of the window)
    const muzzle = V(); if (gun.visible) gun.localToWorld(muzzle.set(MUZ[0], MUZ[1], MUZ[2])); else { B[ARMS[2] + s]?.getWorldPosition(muzzle); }
    const q = new THREE.Quaternion(); if (gun.visible) gun.getWorldQuaternion(q); else q.setFromUnitVectors(_z, V().subVectors(aimTo, muzzle).normalize());
    const fwdW = V().set(0, 0, 1).applyQuaternion(q), sideW = V().set(1, 0, 0).applyQuaternion(q), upW = V().set(0, 1, 0).applyQuaternion(q);
    // ---- the flash: a fresh shape and roll, sized to the gun's front end, and at least a little of the screen
    const cam = cs?.camera, dc = cam ? muzzle.distanceTo(cam.position) : 3;
    const L = Math.max(flashScale * 0.6, dc * 0.042) * (SMG ? 1 : 0.8);
    shapeFlash(flash.geometry, 1, !SMG);
    place(flash, muzzle, q); flash.scale.setScalar(L);
    const sq = cam ? cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(_z, rnd(0, Math.PI))) : q;
    place(star, V().copy(muzzle).addScaledVector(fwdW, L * 0.04), sq); star.scale.setScalar(L * rnd(0.12, 0.18));
    flashF = 3; FX.count.flashes++;
    // ---- the light: a pulse just off the muzzle: on the hands, the gun, the goggles and the face, the door under it
    if (light) { light.position.copy(muzzle).addScaledVector(fwdW, -0.04); light.position.y += 0.06; light.intensity = lightK; }
    const hit = V().set(c.x + (Math.random() - 0.5) * 0.8, c.y != null ? c.y + (Math.random() - 0.5) * 0.9 : 0.38, c.z + (Math.random() - 0.5) * 0.8);
    // ---- a tracer every other round of a burst (every pistol round): a thin fast streak muzzle to the target
    // (none toward a lens it would pass within 3 m of: a streak at the glass reads as a bar across the frame)
    const nearLens = cam ? (() => { const ab = V().subVectors(hit, muzzle), u = Math.max(0, Math.min(1, V().subVectors(cam.position, muzzle).dot(ab) / Math.max(1e-6, ab.lengthSq()))); return V().copy(muzzle).addScaledVector(ab, u).distanceTo(cam.position) < 3; })() : false;
    if ((!SMG || shots % 2 === 0) && !nearLens) { const tr = tracers.find((x) => !x.on) || tracers[0]; const len = muzzle.distanceTo(hit); Object.assign(tr, { on: true, a: muzzle.clone().addScaledVector(fwdW, L * 0.6), b: hit.clone(), len: Math.max(1, len), u: 0, k: Math.min(0.35, 1.5 / Math.max(1, len)), w: 0.007 }); FX.count.tracers++; }
    // ---- smoke off the muzzle, a puff from the ejection port
    const ph = FX.phone;
    for (let k = 0; k < (ph ? 1 : 2); k++) FX.smoke.emit({ x: muzzle.x, y: muzzle.y, z: muzzle.z, vx: fwdW.x * rnd(1.2, 2.6) + rnd(-0.2, 0.2), vy: fwdW.y * 2 + rnd(0, 0.25), vz: fwdW.z * rnd(1.2, 2.6) + rnd(-0.2, 0.2), life: rnd(0.8, 1.4), size: 0.06, size1: rnd(0.3, 0.48) * (SMG ? 1 : 0.8), alpha: 0.3, col: [0.58, 0.58, 0.6], drag: 3.2, rise: 0.2 });
    const port = gun.visible ? gun.localToWorld(V().set(-0.03, 0.08, SMG ? 0.06 : 0.05)) : muzzle.clone();
    if (!ph || shots % 2) FX.smoke.emit({ x: port.x, y: port.y, z: port.z, vx: -sideW.x * 0.4, vy: 0.3, vz: -sideW.z * 0.4, life: 0.8, size: 0.02, size1: 0.1, alpha: 0.18, col: [0.6, 0.6, 0.62], drag: 3, rise: 0.2 });
    FX.count.puffs += 2; wisps = 1.1;
    // ---- the casing: out of the gun's right side (local -x), up and a little back, spinning; the car's own motion left behind with it
    const vc = car?.speed != null ? car.speed : 0, hc = car?.heading || 0;
    FX.brass.emit({ x: port.x, y: port.y, z: port.z, vx: -sideW.x * rnd(1.8, 3) + upW.x * rnd(0.8, 1.6) - fwdW.x * rnd(0.2, 0.6) + Math.sin(hc) * vc, vy: -sideW.y * 2 + rnd(1.3, 2.4), vz: -sideW.z * rnd(1.8, 3) + upW.z * rnd(0.8, 1.6) - fwdW.z * rnd(0.2, 0.6) + Math.cos(hc) * vc });
    FX.count.brass++;
    // ---- the shake on a close lens
    if (cam && dc < 4.5) { shakeK = Math.min(1, (4.5 - dc) / 3); shakeT = now(); shakeOn(); FX.count.shakes++; }
    report(W, 0.9, false, { smg: SMG });
    try { onFire?.(c, muzzle); } catch {}
    // ---- at the target: sparks, glass chips on a pane, dust (the crash's fx); a car or a window, never a person
    impact(hit, muzzle, c.kind || 'car');
    const r = chase?.()?.shoot?.(c.i, { hp });
    W.hwGunner = { shots, hits: hits + (r ? 1 : 0), wrecked: (W.hwGunner?.wrecked || 0) + (r?.wrecked ? 1 : 0) };
    if (r) { hits++; R.M?.()?.log?.push(['gunner', 'hit', c.i, r.wrecked]); if (barks) barks(r.wrecked ? 'wreck' : 'hit', c); }
    return true;
  }
  function impact(hit, muzzle, kind) {
    try {
      const nx = muzzle.x - hit.x, nz = muzzle.z - hit.z, n = Math.hypot(nx, nz) || 1, ux = nx / n, uz = nz / n, ph = FX.phone, fx = W.crash?.fx;
      const glass = kind === 'glass';
      // (a pane: chips of it and a pale burst, no sparks; metal: sparks and dust)
      if (glass) fx?.bits?.(hit.x, hit.y, hit.z, ux * 2.2, uz * 2.2, ph ? 3 : 6, 'glass'); else fx?.spark?.(hit.x, hit.y, hit.z, ux, uz, ph ? 8 : 14, 5);
      const col = glass ? [0.75, 0.78, 0.8] : [0.62, 0.58, 0.52];
      for (let k = 0; k < (ph ? 2 : 3); k++) FX.smoke.emit({ x: hit.x + rnd(-0.05, 0.05), y: hit.y + rnd(-0.05, 0.05), z: hit.z + rnd(-0.05, 0.05), vx: ux * rnd(0.6, 1.6) + rnd(-0.3, 0.3), vy: rnd(0.1, 0.5), vz: uz * rnd(0.6, 1.6) + rnd(-0.3, 0.3), life: rnd(0.8, 1.3), size: 0.06, size1: rnd(0.35, 0.55), alpha: glass ? 0.18 : 0.26, col, drag: 2.6, rise: 0.1 });
      FX.count.impacts++; FX.count.puffs += 3;
    } catch {}
  }
  function stop() {
    stopped = true; cancelAnimationFrame(raf); fig.post = post0; aim = 0; FX.live.delete(api); unpark();
    if (cs && wrap && cs.update === wrap) cs.update = wrap.prev;
    if (light) light.intensity = 0;
    for (const x of [gun, flash, star, ...tracers.map((t) => t.m)]) if (x) x.removeFromParent();
    flash.geometry.dispose(); star.geometry.dispose();
  }
  // (the arm out and aimed at a world point for secs, no shot yet: the lean before a burst)
  function hold(p, secs = 1.5) { aimTo = V().set(p.x, p.y ?? 1.2, p.z); holdTo = now() + secs * 1000; }
  // (a burst at a world point: n rounds gap s apart, each its flash, its light, its brass and its report; kind 'glass' on
  // a pane: its chips)
  function burst(p, n = 5, gap = 0.08, { kind = 'car' } = {}) { hold(p, n * gap + 0.8); let k = 0; const one = () => { if (stopped) return; fire({ i: 98, x: p.x, z: p.z, y: p.y, kind }); if (++k < n) setTimeout(one, gap * 1000 * rnd(0.9, 1.1)); }; one(); }
  const api = { fire, stop, hold, burst, gun, flash, who, dbg, get shots() { return shots; }, get hits() { return hits; }, get lastAt() { return lastShot; }, get aim() { return aim; }, get aimTo() { return aimTo; }, target };
  FX.live.add(api);
  return api;
}
