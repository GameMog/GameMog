// Mog City (Goonstown B2): fire and explosions after a boost crash. The state machine is Low Sun's (crash.js allume,
// feux, brule, explosion, souffle; github.com/Nizm/low-sun, MIT, Lovis Odin), rewritten for this engine: a beat's struck
// car (never the player's) may catch fire (P_FIRE of beats, Low Sun's P_FEU .52) after a short delay, burn a while and
// go out; some of those (P_BOOM, .30) explode once the fire has taken: a fireball, a flash on the street, a shockwave that
// throws the cars and wrecks round it (wrecks.js push), the camera jolted, Low Sun's explosion and fire sounds. Smoke
// keeps rising from a wreck that burned. One fire at a time (Low Sun's per-accident budget), three in a session at once.
// Drawn as camera-facing instanced cards (no light source added: the fire's glow is a card on the ground and the city's
// bloom), faded by distance; the phone caps from LowSun/PORT-NOTES: 40 flames and 60 smoke puffs there (120 / 90 on a
// computer), smoke halved during slow motion.
//   const F = createFire(W, api, bank, { phone }); F.ignite(v, sev, rnd) on a beat; F.update(dt) on the game clock;
//   F.stats()
import * as THREE from 'three/webgpu';
import { attribute, uv, vec3, float, smoothstep, pow, mix, max, sin } from 'three/tsl';

export const P_FIRE = 0.52, P_BOOM = 0.30;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createFire(W, api, bank, { phone = false } = {}) {
  const app = W.app, scene = app.scene, cam = app.cameraSystem.camera, fx = api.fx;
  const CAP = { flame: phone ? 40 : 120, smoke: phone ? 60 : 90, ball: 10, glow: 4 };
  const fires = [];
  const F = { lit: 0, booms: 0 };
  // the cards: one instanced quad per kind, each instance's alpha and heat in 'fxp' (x alpha, y heat 0..1, z seed)
  const quad = new THREE.PlaneGeometry(1, 1);
  function layer(cap, additive, colorFn, name) {
    const g = quad.clone(); g.setAttribute('fxp', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
    const p = attribute('fxp', 'vec4'), d = uv().sub(0.5).mul(2), r = d.x.mul(d.x).add(d.y.mul(d.y));
    const soft = pow(max(float(0), float(1).sub(r)), 1.6);
    const [col, a] = colorFn(p, soft, d);
    m.colorNode = col; m.opacityNode = a; m.fog = true;
    const im = new THREE.InstancedMesh(g, m, cap); im.name = name; im.frustumCulled = false; im.count = 0; im.renderOrder = additive ? 7 : 6;
    scene.add(im);
    return { im, arr: g.attributes.fxp.array, attr: g.attributes.fxp, n: 0, cap, parts: [] };
  }
  // flames: white-yellow at the core to orange to a deep red edge, by heat
  const L = {
    // (a tongue of flame: wide and hot at its root, narrowing and reddening to its tip, its edge broken by the seed)
    flame: layer(CAP.flame, true, (p, soft, d) => {
      const v = uv().y, w = float(1).sub(v.mul(0.75)).mul(0.9), edge = smoothstep(w, w.mul(0.35), d.x.abs());
      const lick = float(1).sub(smoothstep(0.55, 1.0, v.add(p.z.mul(0.25).sub(0.12))));
      const shape = edge.mul(lick).mul(smoothstep(0.0, 0.12, v)), core = smoothstep(0.55, 0.0, v).mul(smoothstep(0.6, 0.0, d.x.abs()));
      return [mix(vec3(0.7, 0.09, 0.01), mix(vec3(1.0, 0.38, 0.05), vec3(1.0, 0.8, 0.45), core), smoothstep(0.0, 0.5, shape)).mul(p.x.mul(1.3)), shape.mul(p.x)];
    }, 'fire-flames'),
    smoke: layer(CAP.smoke, false, (p, soft) => [mix(vec3(0.03, 0.028, 0.026), vec3(0.11, 0.105, 0.1), p.y), soft.mul(p.x).mul(0.8)], 'fire-smoke'),
    // (the fireball: a white-yellow core, orange round it, its rim going to soot; roiling (the seed turns its lumps), its
    // heat (p.y) falling as it burns out)
    ball: layer(CAP.ball, true, (p, soft, d) => {
      const a = d.x.mul(7.0).add(p.z.mul(31.0)), lump = float(0.82).add(sin(a).mul(sin(d.y.mul(6.0).sub(p.z.mul(17.0)))).mul(0.18));
      const body = smoothstep(0.0, 0.25, soft.mul(lump)), hot = smoothstep(0.55, 1.0, soft.mul(p.y).mul(lump));
      const col = mix(vec3(0.55, 0.12, 0.02), mix(vec3(1.0, 0.45, 0.06), vec3(1.0, 0.93, 0.7), hot), smoothstep(0.1, 0.5, soft.mul(p.y)));
      return [col.mul(p.x.mul(1.15)).mul(body), body.mul(p.x).mul(0.85)];
    }, 'fire-ball'),
    // (the soot the fireball turns into: dark, rolling up, normal blending)
    soot: layer(phone ? 12 : 30, false, (p, soft) => [mix(vec3(0.02, 0.018, 0.016), vec3(0.09, 0.07, 0.06), p.y), soft.mul(p.x).mul(0.9)], 'fire-soot'),
    glow: layer(CAP.glow, true, (p, soft) => [vec3(1.0, 0.42, 0.1).mul(soft.mul(p.x).mul(0.5)), soft.mul(p.x)], 'fire-glow'),
  };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  function emit(l, o) { if (l.parts.length >= l.cap) l.parts.shift(); l.parts.push(o); }
  // where a burning car is now (a wreck slides and turns; a car back in its lane drives off: its fire goes with it)
  const posOf = (f) => { const v = f.v, R = v && v.wreck && v._wreck; if (R) return [R.x, (R.y ?? v.y ?? 0), R.z]; if (v && Number.isFinite(v.x)) return [v.x, v.y || 0, v.z]; return f.at; };
  F.ignite = (v, sev, rnd = Math.random, o = null) => {
    if (!v || fires.some((f) => f.v === v) || fires.filter((f) => f.state !== 'out').length >= 3) return null;
    // (?chaosboom: every beat's car burns and explodes, for the review clips and the tests)
    const force = !!o?.force || /[?&]chaosboom\b/.test(globalThis.location?.search || '');
    // (Goonstown C2: a set piece's own blaze, o { force, boom }: it burns for certain, and blows if boom)
    if (!force && rnd() > P_FIRE) return null;
    const f = { v, at: [v.x, v.y || 0, v.z], state: 'fuse', t: 0.35 + rnd() * 0.5, burn: 9 + rnd() * 6, k: 0, boom: o?.boom ? 0.7 + rnd() * 0.4 : (o?.force && o.boom === false) ? -1 : force || (rnd() < P_BOOM / P_FIRE && sev > 20) ? 1.1 + rnd() * 0.9 : -1, smoke: 0, acc: 0, sacc: 0, loop: null };
    fires.push(f); F.lit++;
    return f;
  };
  function explode(f) {
    const [x, y, z] = posOf(f); F.booms++;
    try { F.onBoom?.(x, y, z); } catch (e) { console.warn('[fire] onBoom', e); }
    // (the fireball: blooms off the wreck that open in a third of a second of real time (fast, whatever the clock), then
    // roil and rise on the game's clock (slow in slow motion); the soot rolls up out of them)
    const seed = Math.random();
    for (let i = 0; i < (phone ? 3 : 6); i++) { const a = (i / 6) * Math.PI * 2 + seed, r = i ? 1.2 + Math.random() * 1.6 : 0;
      emit(L.ball, { x: x + Math.cos(a) * r, y: y + 1.0 + Math.random() * 1.5, z: z + Math.sin(a) * r, vx: Math.cos(a) * 1.2, vy: 2 + Math.random() * 2.5, vz: Math.sin(a) * 1.2, life: 0, max: 1.4 + Math.random() * 0.6, size0: 1, size1: (i ? 4.5 : 7) + Math.random() * 2, heat: i ? 0.8 : 1, fast: 0.3, real: 0 }); }
    for (let i = 0; i < (phone ? 8 : 18); i++) emit(L.soot, { x: x + (Math.random() - 0.5) * 3, y: y + 2 + Math.random() * 2, z: z + (Math.random() - 0.5) * 3, vx: (Math.random() - 0.5) * 2, vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 2, life: -0.25 - Math.random() * 0.4, max: 5 + Math.random() * 3, size0: 4, size1: 13, heat: Math.random() });
    try { F.onFlash?.(x, y, z); } catch {}
    for (let i = 0; i < (phone ? 10 : 22); i++) emit(L.smoke, { x: x + (Math.random() - 0.5) * 2, y: y + 1.2, z: z + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 6, vy: 3 + Math.random() * 4, vz: (Math.random() - 0.5) * 6, life: 0, max: 3 + Math.random() * 2.5, size0: 2.5, size1: 8, heat: 0.2 });
    if (fx) { const pc = f.v && Array.isArray(f.v.paint) ? new THREE.Color().setRGB(...f.v.paint) : null; fx.bits(x, y + 0.8, z, 0, 0, phone ? 12 : 26, pc ? 'paint' : 'glass', pc); fx.bits(x, y + 1, z, 0, 0, phone ? 8 : 18, 'glass'); fx.spark(x, y + 0.8, z, 0, 1, phone ? 30 : 80, 16); }
    try { F.onParts?.(f.v, x, z); } catch {}
    // the blast: every car and wreck within 14 m thrown out from it, hardest close in; the camera jolted by how near it is
    const wr = api.wrecks;
    if (wr) for (const o of wr.vehicles) {
      if (!o.edge || o === f.v && false) continue;
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d > 14 || d < 0.01) continue;
      const k = (1 - d / 14) * 9 * (o.bus ? 6 : 1.6);
      try { wr.push(o, dx / d * k, dz / d * k, x, z, true); } catch {}
    }
    const dc = Math.hypot(cam.position.x - x, cam.position.z - z);
    api.jolt?.(clamp(1.2 - dc / 40, 0.15, 1.1), (cam.position.x - x) / (dc || 1), (cam.position.z - z) / (dc || 1));
    bank?.play?.(Math.random() < 0.5 ? 'explosion_1' : 'explosion_2', { pos: [x, y + 1, z], vol: 1.2, film: true, bus: 'sfx' });
    bank?.play?.('debris', { pos: [x, y, z], vol: 0.8, delay: 0.5 });
  }
  F.update = (dt, real = dt) => {
    for (const f of fires) {
      // (it catches and it blows on the real clock, so both land inside the beat's own shots, in slow motion; it burns,
      // smoulders and smokes on the game's)
      f.t -= f.state === 'fuse' ? real : dt;
      if (f.state === 'fuse' && f.t <= 0) {
        f.state = 'burn'; f.t = f.burn;
        f.loop = bank?.loopAt?.('feu', posOf(f)) || null;
      } else if (f.state === 'burn') {
        f.k = Math.min(1, f.k + dt * 0.8);
        if (f.boom > 0 && (f.boom -= real) <= 0) { f.boom = -1; explode(f); f.t = Math.max(f.t, 6); f.k = 1; }
        if (f.t <= 0) { f.state = 'smoulder'; f.t = 10; }
      } else if (f.state === 'smoulder') { f.k = Math.max(0, f.k - dt * 0.3); if (f.t <= 0) f.state = 'out'; }
      if (f.loop) { try { f.loop.set({ pos: posOf(f), vol: f.state === 'burn' ? 0.9 * f.k : 0.3 * f.k }); if (f.state === 'out') { f.loop.stop(1.5); f.loop = null; } } catch {} }
      // the flames and the smoke it gives off, on the game clock (slow motion slows them too)
      if (f.state === 'burn' || f.state === 'smoulder') {
        const [x, y, z] = posOf(f), heat = f.state === 'burn' ? f.k : f.k * 0.4;
        f.acc += dt * (f.state === 'burn' ? (phone ? 28 : 60) : 8) * heat;
        while (f.acc >= 1) { f.acc--; emit(L.flame, { x: x + (Math.random() - 0.5) * 1.5, y: y + 0.7 + Math.random() * 0.4, z: z + (Math.random() - 0.5) * 1.5, vx: (Math.random() - 0.5) * 0.4, vy: 1.6 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 0.4, life: 0, max: 0.5 + Math.random() * 0.5, size0: 0.7 + heat * 0.6, size1: 0.25, heat: 0.6 + Math.random() * 0.4 }); }
        f.sacc += dt * (W.time && W.time.scale < 0.9 ? 3 : 6) * Math.max(0.3, heat);
        while (f.sacc >= 1) { f.sacc--; emit(L.smoke, { x: x + (Math.random() - 0.5), y: y + 1.6, z: z + (Math.random() - 0.5), vx: 0.6 + (Math.random() - 0.5), vy: 1.2 + Math.random() * 0.8, vz: (Math.random() - 0.5), life: 0, max: 4 + Math.random() * 3, size0: 1.6, size1: 7, heat: Math.random() }); }
        if (!L.glow.parts.some((g) => g.f === f)) emit(L.glow, { f, x, y: y + 0.05, z, life: 0, max: 1e9, size0: 7, size1: 7, heat: 1, flat: true });
      }
    }
    for (let i = fires.length - 1; i >= 0; i--) if (fires[i].state === 'out') fires.splice(i, 1);
    // every card: moved, aged, faced to the camera (the glows lie on the road), written into its layer
    _q.copy(cam.quaternion);
    for (const l of Object.values(L)) {
      let n = 0;
      for (let i = l.parts.length - 1; i >= 0; i--) {
        const p = l.parts[i];
        p.life += dt;
        if (p.f) { const g = p.f; if (!fires.includes(g)) { l.parts.splice(i, 1); continue; } const [x, y, z] = posOf(g); p.x = x; p.z = z; p.a = (g.state === 'burn' ? g.k : g.k * 0.3) * (0.85 + Math.sin(p.life * 23) * 0.1 + Math.sin(p.life * 7) * 0.05); }
        else if (p.life >= p.max) { l.parts.splice(i, 1); continue; }
        else { p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.z += (p.vz || 0) * dt; if (p.vy) p.vy *= Math.exp(-dt * 0.4); }
      }
      for (const p of l.parts) {
        if (n >= l.cap) break;
        if (p.life < 0) continue;
        if (p.fast) p.real = (p.real || 0) + real;
        const u = p.f ? 0.5 : p.life / p.max, open = p.fast ? 1 - Math.pow(1 - Math.min(1, p.real / p.fast), 3) : 0;
        const size = p.size0 + (p.size1 - p.size0) * (p.f ? 0 : p.fast ? open * 0.8 + u * 0.35 : u);
        const a = p.f ? p.a : l === L.smoke ? Math.min(1, u * 6) * (1 - u) : l === L.ball ? (1 - u * u) : l === L.soot ? Math.min(1, u * 5) * (1 - u) : (1 - u);
        _s.set(size * (l === L.flame ? 0.8 : 1), size * (l === L.flame ? 2.0 : 1), 1);
        _m.compose(_p.set(p.x, p.y, p.z), p.flat ? _flat : _q, _s);
        l.im.setMatrixAt(n, _m);
        l.arr[n * 4] = a; l.arr[n * 4 + 1] = l === L.ball ? (p.heat ?? 1) * Math.max(0, 1 - u * 1.6) : (p.heat ?? 1); l.arr[n * 4 + 2] = p.seed ?? (p.seed = Math.random()); n++;
      }
      l.im.count = n; if (n) { l.im.instanceMatrix.needsUpdate = true; l.attr.needsUpdate = true; }
    }
  };
  F.stats = () => ({ lit: F.lit, booms: F.booms, burning: fires.filter((f) => f.state === 'burn').length, cards: Object.fromEntries(Object.entries(L).map(([k, l]) => [k, l.im.count])), caps: CAP });
  return F;
}
