// Mog City (Goonstown B1): Low Sun's coupe in the city's traffic, at a low share (cine.chaos.coupe, 0.12 by default: the coupe and the three baked styles; at
// most MAX_COUPES). Vehicle model and sound effects from Low Sun by Lovis Odin (github.com/Nizm/low-sun), used with
// permission of the author; not covered by Low Sun's MIT licence. The model is made into a traffic car by
// tools/vehicles/lowsun-coupe.mjs (assets/lowsun/vehicles/coupe.glb, coupe-phone.glb on a phone: no badge, no texture):
// one body primitive (its paint the traffic car's own colour, its lamps lit as the city's cars' are: headlamps after
// dark, the tail lamps with the brakes, the indicators blinking) and one wheel, spun and steered, drawn as two instanced
// meshes for all of them. The cars are the city's own (cities/sf/js/traffic.js): c.skin draws them in place of their
// body, so they drive, stop, crash and wreck as every other car. Fetched once he first drives, never before play.
// The nearest one sings Low Sun's engine loops (moteur_*, crossfaded by its speed), once they have loaded.
import * as THREE from 'three/webgpu';
import { attribute, vec3, float, mix, smoothstep, step } from 'three/tsl';
import { loadGLB } from '../glb.js';
import { ENGINE_F0 } from './bank.js';

const MAX_COUPES = 10, PHONE_MAX = 4;
const ROOT = new URL('../../assets/lowsun/vehicles/', import.meta.url).href;
// (its paint: cream, silver, oxblood, blue, teal, orange, grey and one black: read at night under the street lamps;
// matte black is Jake's own car's)
const PAINTS = [0xb8b4aa, 0x8c1a1f, 0x2a4f8a, 0xd9d4c4, 0x1f6b5c, 0xc0571b, 0x6a6e74, 0x0d0f14];

export function installCoupes(W, api, bank) {
  const app = W.app, TS = app.trafficSystem, scene = app.scene;
  const def = W.pack?.ok ? W.pack.def?.cine?.chaos : null;
  const share = def && typeof def === 'object' && Number.isFinite(def.coupe) ? def.coupe : 0.12;
  if (!TS || !TS.cars || !(share > 0)) return null;
  const tier = window.NYC?.quality?.tier || 'high', phone = tier === 'phone' || tier === 'low';
  const want = Math.min(phone ? PHONE_MAX : MAX_COUPES, Math.max(1, Math.round(TS.cars.length * share)));
  const C = { n: 0, drawn: 0, ready: false, phone, bytes: 0, cars: [] };
  // (each part's own node matrix: the files are quantized, the scale and offset kept on the node, KHR_mesh_quantization)
  const night = window.NYC?.cityUniforms?.uInteriorGlow ? smoothstep(0.6, 1.15, window.NYC.cityUniforms.uInteriorGlow) : float(0);

  function material(isBody) {
    const m = new THREE.MeshStandardNodeMaterial();
    const k = attribute('_lamp', 'vec4'), base = attribute('color', 'vec3');
    if (isBody) {
      const paint = attribute('paintColor', 'vec3'), st = attribute('carState', 'vec4');
      m.colorNode = mix(base, paint, k.x);
      const lamp = k.y;
      const head = step(0.5, lamp).mul(step(lamp, 1.5)), tail = step(1.5, lamp).mul(step(lamp, 2.5)), amber = step(2.5, lamp);
      const blink = st.y.add(st.z).min(1);
      m.emissiveNode = vec3(1.0, 0.92, 0.78).mul(head).mul(night.mul(5).add(0.15))
        .add(vec3(1.0, 0.06, 0.03).mul(tail).mul(night.mul(1.6).add(st.x.mul(4)).add(0.05)))
        .add(vec3(1.0, 0.45, 0.05).mul(amber).mul(blink.mul(4)));
    } else m.colorNode = base;
    // (the street has no reflection map for a traffic car to mirror: a full metal reads black, so the metals are taken down
    // to a sheen, as the city's own traffic bodies are lit, and nothing is mirror-smooth)
    m.metalnessNode = k.z.mul(0.3); m.roughnessNode = k.w.max(0.32);
    return m;
  }
  const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _r = new THREE.Matrix4(), _s = new THREE.Matrix4();
  // (B2: more than one model: Low Sun's coupe, and its traffic cars baked from their distance field (tools/vehicles/
  // lowsun-bake.mjs: the fastback first). Each a kit of its own: two instanced meshes and the skin its cars wear)
  const MODELS = [{ id: 'coupe', file: 'coupe' }, { id: 'fastback', file: 'ls-fastback', baked: true }, { id: 'saloon', file: 'ls-saloon', baked: true }, { id: 'estate', file: 'ls-estate', baked: true }];
  const kits = MODELS.map((M) => ({ ...M, body: null, wheel: null, info: null, MB: new THREE.Matrix4(), MW: new THREE.Matrix4(), drawn: 0, cap: 0, wr: 0.345 }));
  function skinOf(K) {
    return {
      model: K.id,
      draw(c, matrix, near) {
        if (!K.body || K.drawn >= K.cap) return;
        const i = K.drawn++; C.drawn++;
        K.body.setMatrixAt(i, _m.multiplyMatrices(matrix, K.MB));
        const p = K.body.geometry.attributes.paintColor.array, cp = c.paint || [0.1, 0.1, 0.1];
        if (p[i * 3] !== cp[0] || p[i * 3 + 1] !== cp[1] || p[i * 3 + 2] !== cp[2]) { p[i * 3] = cp[0]; p[i * 3 + 1] = cp[1]; p[i * 3 + 2] = cp[2]; K.body.geometry.attributes.paintColor.needsUpdate = true; }
        c._skinSlot = i;
        // the wheels: turned on their axles by the distance driven, the fronts steered by its yaw rate
        const spin = (c._spin = ((c._spin || 0) + ((c.x - (c._sx ?? c.x)) * Math.sin(c.yaw) + (c.z - (c._sz ?? c.z)) * Math.cos(c.yaw)) / K.wr) % (Math.PI * 2));
        c._sx = c.x; c._sz = c.z;
        const steer = Math.max(-0.5, Math.min(0.5, (c.yawVel || 0) * 0.35));
        for (let w = 0; w < 4; w++) {
          const [, [x, y, z]] = K.info.wheels[w];
          _r.makeRotationX(spin);
          if (z > 0) _r.premultiply(_s.makeRotationY(steer));
          if (x < 0) _r.multiply(_s.makeRotationY(Math.PI));
          _w.makeTranslation(x, y, z).multiply(_r).multiply(K.MW);
          _m.multiplyMatrices(matrix, _w);
          K.wheel.setMatrixAt(i * 4 + w, _m);
        }
      },
      lamps(c, brake, left, right) {
        const i = c._skinSlot; if (i == null || !K.body) return;
        const a = K.body.geometry.attributes.carState.array, o = i * 4;
        if (a[o] !== brake || a[o + 1] !== left || a[o + 2] !== right) { a[o] = brake; a[o + 1] = left; a[o + 2] = right; K.body.geometry.attributes.carState.needsUpdate = true; }
      },
    };
  }
  // the cars that wear them: the everyday sedans (no cab, no police car, no bus), spread along the list, the models in turn
  const pool = TS.cars.filter((v) => !v.bus && !v.isNYPD && !v.isTaxi && v.bodyType !== 'taxi' && v.bodyType !== 'van');
  const picked = []; { const every = Math.max(1, Math.floor(pool.length / want)); for (let i = 0; i < pool.length && picked.length < want; i += every) picked.push(pool[i]); }
  const t0 = performance.now();
  let loaded = 0;
  for (const [ki, K] of kits.entries()) {
    const mine = picked.filter((_, j) => j % kits.length === ki); K.cap = Math.max(1, mine.length);
    loadGLB(ROOT + K.file + (phone ? '-phone' : '') + '.glb').then((g) => {
      K.info = g.scene.userData || {};
      let bg = null, wg = null;
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { if (o.isMesh && o.name === 'body') { bg = o.geometry; K.MB.copy(o.matrixWorld); } else if (o.isMesh && o.name === 'wheel') { wg = o.geometry; K.MW.copy(o.matrixWorld); } });
      if (!bg || !wg || !K.info.wheels) throw new Error(K.id + ': no body or wheel');
      K.wr = Math.max(0.25, K.info.wheels[0][1][1]);
      bg.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(K.cap * 3), 3));
      bg.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(K.cap * 4), 4));
      K.body = new THREE.InstancedMesh(bg, material(true), K.cap); K.body.name = 'lowsun-' + K.id;
      K.wheel = new THREE.InstancedMesh(wg, material(false), K.cap * 4); K.wheel.name = 'lowsun-' + K.id + '-wheels';
      for (const m of [K.body, K.wheel]) { m.frustumCulled = false; m.castShadow = !phone && m === K.body; m.receiveShadow = true; m.count = 0; scene.add(m); }
      const skin = skinOf(K);
      for (const v of mine) {
        v.skin = skin; v.bodyW = Math.max(v.bodyW || 0.86, 0.95); v.bodyL = Math.max(v.bodyL || 2.18, 2.36);
        v.paint = new THREE.Color(PAINTS[C.cars.length % PAINTS.length]).toArray();
        C.cars.push(v);
      }
      C.n = C.cars.length; C.ready = true; C.loadMs = Math.round(performance.now() - t0); loaded++;
      C.models = kits.filter((k) => k.body).map((k) => k.id);
      console.log(`[crash] ${K.id}: ${mine.length} in traffic (${phone ? 'phone copy' : 'full'}), ${C.loadMs} ms`);
    }).catch((e) => console.warn('[crash] traffic model', K.id, e));
  }

  // each frame, around the traffic's own draw: the instances counted afresh (a car out of sight is not drawn)
  if (TS.update && !TS.update.__coupes) {
    const inner = TS.update;
    const wrapped = function (...a) {
      C.drawn = 0; for (const K of kits) K.drawn = 0;
      const r = inner.apply(this, a);
      for (const K of kits) if (K.body) {
        K.body.count = K.drawn; K.wheel.count = K.drawn * 4;
        K.body.instanceMatrix.needsUpdate = true; K.wheel.instanceMatrix.needsUpdate = true;
      }
      return r;
    };
    wrapped.__coupes = true; TS.update = wrapped;
  }

  /* -------------------------------------------- the nearest one's engine -- */
  let eng = null;
  function engineFor(dt) {
    const L = W.audio?.ctx && app.cameraSystem?.camera?.position;
    if (!L || !C.ready || W.cutscene) { if (eng) eng.g.gain.setTargetAtTime(0, W.audio.ctx.currentTime, 0.2); return; }
    let best = null, bd = 40;
    for (const v of C.cars) { if (!v.edge || v.wreck) continue; const d = Math.hypot(v.x - L.x, v.z - L.z); if (d < bd) { bd = d; best = v; } }
    if (!best) { if (eng) eng.g.gain.setTargetAtTime(0, W.audio.ctx.currentTime, 0.3); return; }
    if (!eng) {
      // (C4.4: all four loops loaded, not only the low one: a missing one threw 'reading duration' every play)
      if (!['moteur_ralenti', 'moteur_bas', 'moteur_moyen', 'moteur_haut'].every((n) => bank.loopBuf(n))) { bank.engines(); return; }
      const ctx = W.audio.ctx, out = W.audio.bus.amb, g = ctx.createGain(); g.gain.value = 0;
      const pan = ctx.createStereoPanner(); g.connect(pan); pan.connect(out);
      const loops = ['moteur_ralenti', 'moteur_bas', 'moteur_moyen', 'moteur_haut'].map((n) => { const s = ctx.createBufferSource(); s.buffer = bank.loopBuf(n); s.loop = true; const lg = ctx.createGain(); lg.gain.value = 0; s.connect(lg); lg.connect(g); s.start(0, Math.random() * s.buffer.duration); return { n, s, g: lg }; });
      eng = { g, pan, loops };
    }
    const ctx = W.audio.ctx, t = ctx.currentTime, sp = Math.abs(best.speed || 0), sl = W.time ? W.time.scale : 1;
    // (its note by its speed: the idle under 2 m/s, then low, middle, high crossfaded; pitched by the slow motion too)
    const band = sp < 2 ? 0 : sp < 9 ? 1 : sp < 16 ? 2 : 3, rpm = 0.85 + Math.min(1, sp / 20) * 0.5;
    for (const [i, l] of eng.loops.entries()) { l.g.gain.setTargetAtTime(i === band ? 1 : 0, t, 0.25); l.s.playbackRate.setTargetAtTime(rpm * (ENGINE_F0.moteur_bas / ENGINE_F0[l.n]) * (i === 0 ? 1 : 1) * (0.42 + 0.58 * sl), t, 0.1); }
    eng.g.gain.setTargetAtTime(Math.min(0.55, 5 / (1 + bd)) * (W.app.controllerManager.activeMode === 'car' ? 0.6 : 1), t, 0.12);
    const cam = app.cameraSystem.camera, e = cam.matrixWorld.elements, dx = best.x - L.x, dz = best.z - L.z, dl = Math.hypot(dx, dz) || 1;
    eng.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, (dx * e[0] + dz * e[2]) / dl)), t, 0.1);
  }
  C.update = (dt) => engineFor(dt);
  C.stats = () => ({ models: C.models || [], n: C.n, drawn: C.drawn, ready: C.ready, phone, loadMs: C.loadMs, engine: !!eng, near: C.cars.filter((v) => v.edge).length });
  W.coupes = C;
  return C;
}
