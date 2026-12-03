// Mog City story runner: THE HYDE STREET JUMP (Goonstown C2, the story bible's Act II set piece, M09; E1 + E4).
// A ride's `setpiece: 'hyde-jump'` (hw-drive.js) with the Goon Squad's crew in three cars (chaserCars: the grey van, the
// Goon car, Boyd's car). The player drives Lucy's car with Mandi in the window; the set piece is scripted, but he drives
// into it, at his own speed and on his own line:
//   - THE VAN leads: it runs the GPS route ahead of him (26-48 m, faster as he closes), never wrecked by her shots (spare)
//     and never in his way; it goes through the port gate at the end, which closes behind it on his bumper.
//   - THE CREST at Hyde & Filbert: a cable car (an invented livery) climbing the other lane; "BOOST" as he comes up Hyde.
//     Over the crest at 10 m/s or more (a nudge to 16) the car leaves the road (controllers.js c.air): the arc is set to
//     clear the cable car's roof, the crash director's slow motion and a side dolly up at the car with the cable car under
//     it (director.js Dr.cue), the bell, Mandi's two rounds into the Goon car's front tyre in the air.
//   - THE GOON CAR comes over behind them, its tyre gone: it lands nose-first, cartwheels and burns (fire.js, a forced
//     blaze and its explosion), parts fly (parts.js), the city's traffic piles up on it (pileup.js); Boyd's car ploughs
//     into the wreck. A crane shot over it (Dr.cue). Nobody is shown hurt: cars, not people.
//   - Events for the story (W.storyEvents): 'crest' (the BOOST call, ~100 m short of it), 'jump' (airborne), 'landed', 'wreck' (the Goon car down), 'gate' (the gate
//     shut behind the van). A ride's talk line or a side step can wait on one (hw-drive.js `after`, runner.js `on`).
// Opt-in: only a ride that names the set piece; the city's table below holds its geometry (a pack has no coordinates).
//   const J = createHydeJump(R, { kind, car, chase: () => chase, gunner: () => gunner, phone })   J.stop()   J.stats()
import * as THREE from 'three/webgpu';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// the set pieces, by city: world metres (cities/sf: x east, z south). crest: the Hyde & Filbert node; toward: Hyde &
// Greenwich (the way over); gate: the Pier 45 gate, 14 m in off the Embarcadero; into: the pier's yard
export const SETPIECES = {
  'hyde-jump': { crest: [-1512, -1267], toward: [-1529, -1370], cable: { fwd: 24, right: -2.3 }, gate: [-1277, -2281], into: [-1400, -2385], lead: [26, 48] },
};
// the jump's numbers: the speed it nudges up to, the roof it must clear (the cable car's 3.4 m and a margin), the lift
// allowed, the slow motion
// (the Goon car's fire and explosion: off until the frame drops under it are understood (C2 open item))
export const SETPIECE_FIRE = /[?&]hydefire\b/.test(globalThis.location?.search || '');
export const JUMP = { min: 10, nudge: 16, clear: 4.7, vyMin: 7, vyMax: 13, slow: 0.16, hold: 3.4, approach: 190, width: 10 };
/** the lift that clears a roof `clear` m up at `d` m on, at v m/s (the time there t = d / v: vy t - g t^2 / 2 = clear) */
export function jumpVy(v, d, clear = JUMP.clear) { const t = d / Math.max(8, v); return clamp((clear + 4.9 * t * t) / t, JUMP.vyMin, JUMP.vyMax); }
/** over the crest's line this frame: s before < 0 <= s now, inside its width, heading over it */
export function crossed(s0, s1, lat, dot, v) { return s0 < 0 && s1 >= 0 && Math.abs(lat) < JUMP.width && dot > 0.5 && v > JUMP.min; }
// the point `ahead` m on along a route [[x, z], ...] from its point nearest (x, z) (the autopilot's along)
export function along(r, x, z, ahead) {
  let bi = 1, bd = Infinity;
  for (let i = 1; i < r.length; i++) { const d = Math.hypot(r[i][0] - x, r[i][1] - z); if (d < bd) { bd = d; bi = i; } }
  let px = x, pz = z, left = ahead;
  for (let i = bi; i < r.length && left > 0; i++) { const L = Math.hypot(r[i][0] - px, r[i][1] - pz); if (L >= left) { px += (r[i][0] - px) / L * left; pz += (r[i][1] - pz) / L * left; left = 0; } else { left -= L; px = r[i][0]; pz = r[i][1]; } }
  return { x: px, z: pz };
}

let haloT = null;
function haloTex() {
  if (haloT) return haloT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,236,200,0.95)'); g.addColorStop(0.3, 'rgba(255,200,130,0.45)'); g.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); haloT = new THREE.CanvasTexture(c); haloT.colorSpace = THREE.SRGBColorSpace; return haloT;
}
// the cable car: an open-ended car of the hill lines, in a livery of the story's own (deep green, cream, a gold line),
// box parts (sf-transit.js's shape) in plain materials; one group, ~40 parts, merged by material
function buildCableCar() {
  const g = new THREE.Group(); g.name = 'hw-cablecar';
  const M = { green: new THREE.MeshStandardMaterial({ color: '#1F3B2E', roughness: 0.45, metalness: 0.15 }), cream: new THREE.MeshStandardMaterial({ color: '#E8DFC6', roughness: 0.5 }),
    gold: new THREE.MeshStandardMaterial({ color: '#B8902F', roughness: 0.35, metalness: 0.7 }), glass: new THREE.MeshStandardMaterial({ color: '#1A2430', roughness: 0.1, metalness: 0.3, emissive: '#3a2a12', emissiveIntensity: 0.35 }),
    wood: new THREE.MeshStandardMaterial({ color: '#6B4428', roughness: 0.7 }), dark: new THREE.MeshStandardMaterial({ color: '#1C1E21', roughness: 0.8 }), roof: new THREE.MeshStandardMaterial({ color: '#2A2D2E', roughness: 0.8 }) };
  const L = 8.4, W = 2.45;
  const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M[m]); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  box(W, 0.3, L, 0, 0.75, 0, 'green'); box(W + 0.5, 0.06, L - 1.2, 0, 0.5, 0, 'wood');
  box(W, 1.0, 3.6, 0, 1.4, 0, 'cream'); box(W + 0.02, 0.9, 3.4, 0, 2.35, 0, 'glass'); box(W, 0.22, 3.6, 0, 2.9, 0, 'green');
  box(W + 0.03, 0.05, 3.62, 0, 1.92, 0, 'gold'); box(W + 0.2, 0.14, L + 0.2, 0, 3.08, 0, 'cream'); box(1.4, 0.24, L - 1.6, 0, 3.27, 0, 'roof'); box(W + 0.24, 0.1, L + 0.24, 0, 2.98, 0, 'gold');
  for (const sz of [-1, 1]) {
    const zEnd = sz * (L / 2 - 0.1);
    for (const sx of [-1, 1]) { box(0.1, 2.2, 0.1, sx * (W / 2 - 0.08), 2.0, zEnd, 'green'); box(0.1, 2.2, 0.1, sx * (W / 2 - 0.08), 2.0, sz * 1.85, 'green'); box(0.45, 0.45, 2.0, sx * (W / 2 - 0.3), 1.12, sz * 2.95, 'wood'); }
    box(W - 0.2, 0.75, 0.1, 0, 1.28, zEnd, 'green'); box(0.06, 1.2, 0.06, 0.3, 1.5, sz * 2.0, 'dark');
    // (its lamp: a warm disc at each end)
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), new THREE.MeshStandardMaterial({ color: '#FFE2A8', emissive: '#FFD18A', emissiveIntensity: 2.2 }));
    lamp.position.set(0, 1.55, sz * (L / 2 + 0.06)); lamp.rotation.y = sz > 0 ? 0 : Math.PI; g.add(lamp);
    // (its glow in the fog: a soft additive halo round the lamp, and a second over the bell at the roof's end)
    for (const [y, r] of [[1.55, 1.6], [3.3, 0.9]]) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: '#FFD9A0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); h.scale.setScalar(r); h.position.set(0, y, sz * (L / 2 + 0.25)); h.raycast = () => {}; g.add(h); }
  }
  for (const z of [-L * 0.3, L * 0.3]) box(W - 0.4, 0.5, 1.4, 0, 0.35, z, 'dark');
  return g;
}
// the port gate: two posts, a rolling chain-link leaf on a rail, a sign; the leaf slides open (k 0..1)
function buildGate() {
  const g = new THREE.Group(); g.name = 'hw-portgate';
  const post = new THREE.MeshStandardMaterial({ color: '#5E6266', roughness: 0.55, metalness: 0.6 });
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128); x.strokeStyle = 'rgba(190,196,200,0.95)'; x.lineWidth = 3;
  for (let i = -128; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(7, 2.2); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
  const leaf = new THREE.Group(); g.add(leaf);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), mesh); net.position.y = 1.35; leaf.add(net);
  for (const y of [0.15, 2.55]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 12, 8), post); r.rotation.z = Math.PI / 2; r.position.y = y; leaf.add(r); }
  for (const xx of [-6, 0, 6]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), post); r.position.set(xx, 1.35, 0); leaf.add(r); }
  for (const xx of [-6.4, 6.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 10), post); p.position.set(xx, 1.6, 0); g.add(p); }
  // (the sign on the post: white on port blue, the permit's blue)
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 192; const sx = sc.getContext('2d');
  sx.fillStyle = '#1F5FAF'; sx.fillRect(0, 0, 512, 192); sx.fillStyle = '#FFFFFF'; sx.font = '700 54px system-ui, sans-serif'; sx.textAlign = 'center'; sx.fillText('PIER 45', 256, 78);
  sx.font = '600 30px system-ui, sans-serif'; sx.fillText('PERMIT VEHICLES ONLY', 256, 140);
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshStandardMaterial({ map: st, roughness: 0.6, emissive: '#FFFFFF', emissiveMap: st, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
  sign.position.set(-6.4, 2.6, 0.16); g.add(sign);
  return { g, leaf };
}
// the van's blue permit at the gate's reader: a card on the HUD for a moment (the plant's payoff, Rosa's "the blue sticker")
function permitCard() {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div'); el.className = 'hw-permit';
  el.innerHTML = '<b>PORT PERMIT</b><span>PIER 45 · TRUCK 0412 · ALL GATES</span>';
  Object.assign(el.style, { position: 'fixed', right: '6%', top: '22%', padding: '14px 20px', borderRadius: '6px', background: '#1F5FAF', color: '#FFFFFF', font: '600 13px system-ui, sans-serif',
    letterSpacing: '.12em', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 0 0 3px rgba(255,255,255,.85), 0 10px 30px rgba(0,0,0,.55)', transform: 'rotate(-3deg)', zIndex: 61, opacity: '0', transition: 'opacity .25s', pointerEvents: 'none' });
  el.firstChild.style.font = '800 22px system-ui, sans-serif';
  document.body.appendChild(el); requestAnimationFrame(() => { el.style.opacity = '1'; });
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 400); }, 3200);
}
// the cable car's bell: two struck partials and a clapper's second strike (WebAudio, no file)
function bell(W, gain = 0.6) {
  try {
    const A = W.audio, ctx = A?.ctx; if (!ctx) return;
    const out = ctx.createGain(); out.gain.value = gain; out.connect(A.bus?.sfx || ctx.destination);
    for (const [at, k] of [[0, 1], [0.16, 0.7], [0.42, 0.85]]) for (const [f, a] of [[1180, 0.5], [2950, 0.25], [4410, 0.12]]) {
      const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(a * k, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.5);
    }
    setTimeout(() => { try { out.disconnect(); } catch {} }, 2600);
  } catch {}
}

export function createHydeJump(R, { kind = 'hyde-jump', car, chase: chaseOf, gunner: gunnerOf = () => null, phone = false } = {}) {
  const { W, app } = R;
  const def = SETPIECES[kind]; if (!def) return null;
  const cm = app.controllerManager, scene = app.scene;
  const ground = (x, z) => { const y = cm.getGroundHeight(x, z, 'car'); return Number.isFinite(y) ? y : 0; };
  const C = { x: def.crest[0], z: def.crest[1] };
  const fl = Math.hypot(def.toward[0] - C.x, def.toward[1] - C.z) || 1, F = { x: (def.toward[0] - C.x) / fl, z: (def.toward[1] - C.z) / fl };
  const Rt = { x: F.z, z: -F.x }; // (across the street: a side of it, the director's R)
  const heading = Math.atan2(F.x, F.z);
  const ev = W.storyEvents = W.storyEvents || {};
  // (the owner's rule, the mood dark and cinematic throughout: the world's cutscene grade over the play for the set piece)
  W.cinePlay = 0.75; // (the story's moments: 'jump', 'landed', 'wreck', 'gate')
  const S = { state: 'approach', boostHint: false, s0: null, air: 0, shots: 0, van: null, suv: null, boyd: null, gateK: 0, gateShut: false, log: [] };
  const note = (k, v) => { S.log.push([k, v]); R.M?.()?.log?.push(['hyde', k, v]); };
  const Dr = () => W.crash?.director || null;

  // ---- the cable car, climbing the other lane on the far side of the crest; the gate at the pier
  const cc = buildCableCar();
  const ccAt = { x: C.x + F.x * def.cable.fwd + Rt.x * def.cable.right, z: C.z + F.z * def.cable.fwd + Rt.z * def.cable.right };
  cc.position.set(ccAt.x, ground(ccAt.x, ccAt.z) + 0.02, ccAt.z); cc.rotation.y = heading + Math.PI; scene.add(cc);
  const gate = buildGate();
  const G = { x: def.gate[0], z: def.gate[1] }, gi = Math.hypot(def.into[0] - G.x, def.into[1] - G.z) || 1, GF = { x: (def.into[0] - G.x) / gi, z: (def.into[1] - G.z) / gi };
  gate.g.position.set(G.x, ground(G.x, G.z), G.z); gate.g.rotation.y = Math.atan2(GF.x, GF.z) + Math.PI / 2; scene.add(gate.g);
  const setGate = (k) => { S.gateK = k; gate.leaf.position.x = -12.2 * k; };
  // (their materials built now, at the start of the ride, not the first time they come into view: at the crest that
  // first draw was a stall of seconds, the jump's own slow motion frozen on screen)
  try { const cam0 = app.cameraSystem?.camera; for (const o of [cc, gate.g]) { const r = app.renderer?.compileAsync?.(o, cam0, scene); if (r?.catch) r.catch(() => {}); } } catch (e) { console.warn('[hyde] warm', e); }
  setGate(0);
  // (the gate's leaf stops a car: a blocker in the traffic's list while shut, and the player's car held at it)
  const TS = app.trafficSystem;
  const gateBlock = { x: G.x, z: G.z, yaw: gate.g.rotation.y, halfW: 6.2, halfL: 0.4, vx: 0, vz: 0 };
  if (Array.isArray(TS?.blockers)) TS.blockers.push(gateBlock);
  // (the crest's run-up and landing kept clear of the city's traffic: hold zones (traffic.js hold: nothing placed in one, a
  // car found in one put elsewhere) along Hyde from 170 m short of the crest to 70 m past it, 7 m either side of the
  // street's middle. A car crossing at Union or Filbert at the boost was a crash before the jump. Every hold the ride
  // asks for after this keeps them (TS.hold wrapped while the set piece runs), and stop() puts the ride's own back)
  const lane = [];
  for (let d = -170; d <= 70; d += 10) { const x = C.x + F.x * d, z = C.z + F.z * d; lane.push({ minX: x - 9, maxX: x + 9, minZ: z - 9, maxZ: z + 9 }); }
  let lastHold = [];
  const hold0 = TS?.hold;
  if (typeof hold0 === 'function') { TS.hold = function (r = []) { lastHold = r || []; return hold0.call(this, [...lastHold, ...lane]); }; hold0.call(TS, [...(TS.__rects || []), ...lane]); }

  // ---- the crew: the van leads; the Goon car and Boyd's chase until the crest
  const unglass = (g) => {
    if (!g?.traverse) return;
    g.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const one = (m) => { if (!m || !(m.transmission > 0)) return m; const c = m.clone(); c.transmission = 0; c.transparent = true; c.opacity = Math.min(m.opacity ?? 1, 0.42); c.depthWrite = false; return c; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
  };
  const take = () => {
    const ch = chaseOf(); if (!ch?.car) return false;
    const van = ch.car(0); if (!van) return false;
    S.van = van; van.spare = true; van.scriptPose = true; van.script = vanScript;
    // (the van put ahead of him on the route, where he can see it pull away)
    const r = (W.gps?.route || R.gps?.route), p = car.position;
    if (r && r.length > 1) { const a = along(r, p.x, p.z, 34), b = along(r, p.x, p.z, 40); van.x = a.x; van.z = a.z; van.h = Math.atan2(b.x - a.x, b.z - a.z); }
    else { van.x = p.x + Math.sin(car.heading) * 34; van.z = p.z + Math.cos(car.heading) * 34; van.h = car.heading; }
    van.y = ground(van.x, van.z); van.speed = 4;
    S.suv = ch.car(1); S.boyd = ch.car(2);
    // (the two Goon cars kept for the crest: her shots before it spark off them, never wreck them; let go at the jump)
    for (const P of [S.suv, S.boyd]) if (P) P.spare = true;
    // (their glass without transmission: a transmissive GLB glass in view sends three's scene pass back for a copy of the
    // frame mid-pass (LoadOp load on the MSAA target, invalid on a transient one): WebGPU dropped every frame the Goon car
    // was in a crash shot (the frozen crane). The same see-through tint, plain blended; clones, this ride's cars only)
    for (const P of [S.van, S.suv, S.boyd]) unglass(P?.group || P?.mesh);
    note('crew', [!!S.van, !!S.suv, !!S.boyd]);
    return true;
  };
  // the van's own drive: along the GPS route ahead of him, its gap held 26-48 m; at the gate, through it and away
  function vanScript(P, dt) {
    if (dt <= 0) return;
    const p = car.position, gap = Math.hypot(P.x - p.x, P.z - p.z), vme = Math.max(0, car.speed || 0);
    let tx, tz, v;
    const atGate = Math.hypot(P.x - G.x, P.z - G.z);
    if (P.mode === 'port' || atGate < 16) {
      if (P.mode !== 'port') { P.mode = 'port'; S.portT = performance.now(); note('van', 'gate'); permitCard(); }
      tx = def.into[0]; tz = def.into[1]; v = 13;
      // (through, then the leaf rolls shut behind it; gone into the yard)
      const past = (P.x - G.x) * GF.x + (P.z - G.z) * GF.z;
      if (past > 6 && !S.gateShut) { S.gateShut = true; S.shutT = 0; }
      if (Math.hypot(P.x - tx, P.z - tz) < 8) { P.group.visible = false; P.speed = 0; return; }
    } else {
      const r = (W.gps?.route || R.gps?.route);
      const [lo, hi] = def.lead;
      const want = clamp(lo + vme * 0.6, lo, hi);
      const tg = r && r.length > 1 ? along(r, P.x, P.z, 7) : { x: P.x + Math.sin(P.h) * 7, z: P.z + Math.cos(P.h) * 7 };
      tx = tg.x; tz = tg.z;
      // (ahead of him, or alongside: his speed and the gap made up; he far behind: it waits, idling, daring him)
      v = clamp(vme + (want - gap) * 0.9, 0, 34); // (closer than it wants: faster; further: slower, daring him on)
      if (gap < want) v = Math.max(v, 9); // (never stood still in front of him: it pulls away)
      // (he got past it, or it was left far behind (a jump of the clock, a test's teleport): it is put back on the route
      // ahead of him, out past where the chase camera looks, as the pursuit puts a lost chaser back)
      const behind = (P.x - p.x) * Math.sin(car.heading) + (P.z - p.z) * Math.cos(car.heading) < -6;
      if ((behind || gap > 110) && r && r.length > 1 && (performance.now() - (P.jumpT || 0)) > 3000) {
        const a = along(r, p.x, p.z, 70), b = along(r, p.x, p.z, 76); P.x = a.x; P.z = a.z; P.h = Math.atan2(b.x - a.x, b.z - a.z); P.y = ground(P.x, P.z); P.speed = Math.max(vme, 10); P.jumpT = performance.now(); note('van', 'ahead again');
        return;
      }
      if (gap > 75) v = 0;
      if (Math.hypot(tx - P.x, tz - P.z) < 1.5) v = Math.min(v, 2);
    }
    const want = Math.atan2(tx - P.x, tz - P.z);
    P.h += clamp(wrap(want - P.h), -2.6 * dt, 2.6 * dt);
    P.speed += clamp(v - P.speed, -10 * dt, 7 * dt);
    P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt;
    const fy = ground(P.x + Math.sin(P.h) * 2, P.z + Math.cos(P.h) * 2), by = ground(P.x - Math.sin(P.h) * 2, P.z - Math.cos(P.h) * 2);
    P.y = lerp(P.y, (fy + by) / 2, Math.min(1, dt * 12)); P.pitch = lerp(P.pitch, Math.atan2(by - fy, 4), Math.min(1, dt * 6)); P.roll = lerp(P.roll, 0, Math.min(1, dt * 4));
  }

  // ---- the Goon car over the crest behind them: a nose dive, the tumble, the fire
  function suvScript(P, dt) {
    if (dt <= 0) return;
    const K = P.jk;
    K.t += dt;
    if (K.phase === 'run') {
      P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
      const s = (P.x - C.x) * F.x + (P.z - C.z) * F.z;
      if (s >= 0) { K.phase = 'air'; K.vy = 3.2; K.t = 0; note('suv', 'air'); }
    } else if (K.phase === 'air') {
      K.vy -= 9.8 * dt; P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y += K.vy * dt;
      // (its front tyre shot out: the nose drops and keeps dropping)
      P.pitch = Math.min(1.25, P.pitch + dt * 1.15); P.roll += dt * 0.35;
      const gy = ground(P.x, P.z);
      if (P.y <= gy + 0.4 && K.vy < 0) { P.y = gy + 0.4; K.phase = 'tumble'; K.t = 0; K.spin = 7.5; land(P); }
    } else if (K.phase === 'tumble') {
      // (on its nose, then over: the cartwheel, the speed bled off, settling on its roof)
      P.speed = Math.max(0, P.speed - dt * 16); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt;
      K.spin = Math.max(0.6, K.spin - dt * 5.2); P.pitch += K.spin * dt; P.h += dt * 0.9;
      const gy = ground(P.x, P.z); P.y = gy + 0.9 + Math.abs(Math.sin(P.pitch)) * 0.9;
      if (K.t > 1.45) { K.phase = 'down'; P.pitch = Math.PI; P.roll = 0.18; P.y = gy + 1.5; P.speed = 0; note('suv', 'down'); }
    } else { P.speed = 0; P.y = ground(P.x, P.z) + 1.5; }
  }
  function land(P) {
    const x = P.x, z = P.z, D = Dr();
    const ch = chaseOf();
    try { ch?.wreck?.(P.i); } catch {}
    try { W.crash?.bank?.beat?.(46, [x, 0.7, z], { roll: true }); } catch {}
    try { D?.parts?.burst(null, x, z, 52, [F.x, F.z]); } catch {}
    // (no fire on it yet: with the Goon car's fire in view the GPU dropped every frame (WebGPU 'output-msaa' validation
    // errors, the picture frozen for the slow motion; a C2 open item); it smokes as a wreck does, the parts fly, Boyd ploughs in)
    if (SETPIECE_FIRE) { try { D?.blaze?.(P, 60, true); } catch {} }
    try { D?.pileup?.start(x, z); } catch {}
    try { W.crash?.fx?.spark?.(x, 0.5, z, -F.x, -F.z, phone ? 20 : 60, 12); W.crash?.fx?.bits?.(x, 0.9, z, F.x * 6, F.z * 6, phone ? 12 : 36, 'glass'); } catch {}
    try { W.crash?.jolt?.(0.7, F.x, F.z); } catch {}
    // (the wreck's own lens, in the slow motion: up the street from where it lands, off to the side, rising as it goes
    // over, its look on the tumbling car. Over every other camera for its 2.6 s (the crash director's own cuts are his car's))
    try { if (D?.S) { D.S.target = Math.min(D.S.target, 0.2); D.S.hold = Math.max(D.S.hold, 2.6); } } catch {}
    // (its shot cued from the set piece's own frame, as the jump's is (the crash director's cut, subject the wreck))
    S.wreckCue = { x, z, P };
    // (C2 r2: the crane over the wreck, cut now (the draw-time lens: a shot away from his car renders), its look on the tumbling car)
    try { D?.cue?.({ name: 'hyde-wreck', subject: { x, z }, track: P, shots: ['crane'], target: 0.2, hold: 3.4, len: 3.6 }); } catch (e) { console.warn('[hyde] wreck cue', e); }
    ev.wreck = true; note('wreck', [Math.round(x), Math.round(z)]);
    // (Boyd's car, right behind it, ploughs in)
    const B = S.boyd;
    if (B && !B.gone && !B.wrecked) {
      B.scriptPose = true; B.jk = { t: 0, phase: 'run', at: { x, z } };
      B.h = P.h; B.x = x - Math.sin(P.h) * 24 + Rt.x * 0.8; B.z = z - Math.cos(P.h) * 24 + Rt.z * 0.8; B.y = ground(B.x, B.z); B.speed = 19; B.pitch = 0; B.roll = 0;
      B.script = boydScript;
    }
  }
  function boydScript(P, dt) {
    if (dt <= 0) return;
    const K = P.jk; K.t += dt;
    if (K.phase === 'run') {
      const want = Math.atan2(K.at.x - P.x, K.at.z - P.z); P.h += clamp(wrap(want - P.h), -1.5 * dt, 1.5 * dt);
      P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); P.pitch = lerp(P.pitch, 0.06, dt * 4);
      if (Math.hypot(K.at.x - P.x, K.at.z - P.z) < 3.4 || K.t > 4) {
        K.phase = 'hit'; K.t = 0; P.speed = 0; P.pitch = -0.12; P.roll = 0.1;
        const ch = chaseOf(), D = Dr();
        try { ch?.wreck?.(P.i); } catch {}
        try { W.crash?.bank?.hit?.({ pos: [P.x, 0.7, P.z], vol: 1.3 }); } catch {}
        try { D?.parts?.burst(null, P.x, P.z, 40, [Math.sin(P.h), Math.cos(P.h)]); D?.pileup?.more?.(); } catch {}
        try { W.crash?.fx?.bits?.(P.x, 0.9, P.z, Math.sin(P.h) * 5, Math.cos(P.h) * 5, phone ? 10 : 28, 'glass'); } catch {}
        // (the Goon car shoved on by the blow)
        const Sv = S.suv; if (Sv) { Sv.x += Math.sin(P.h) * 1.6; Sv.z += Math.cos(P.h) * 1.6; }
        note('boyd', 'into the wreck');
      }
    } else { P.pitch = lerp(P.pitch, 0, dt * 3); P.y = ground(P.x, P.z); }
  }

  // ---- him over the crest
  function launch() {
    S.state = 'air'; ev.jump = true;
    const v = Math.max(car.speed || 0, JUMP.nudge); car.speed = v;
    const vy = jumpVy(v, def.cable.fwd + 3);
    S.vy0 = vy; S.v0 = v; S.airT = 0;
    car.air = { vy, pitch: -0.12, onLand: (vyl) => {
      S.state = 'landed'; ev.landed = true; note('landed', +vyl.toFixed(1));
      try { W.crash?.bank?.hit?.({ pos: [car.position.x, 0.5, car.position.z], vol: clamp(-vyl / 9, 0.5, 1.2) }); } catch {}
      try { W.crash?.jolt?.(clamp(-vyl / 12, 0.3, 0.9), 0, 1); } catch {}
      try { W.crash?.fx?.spark?.(car.position.x, 0.2, car.position.z, -Math.sin(car.heading), -Math.cos(car.heading), phone ? 12 : 40, 9); } catch {}
    } };
    note('launch', { v: +v.toFixed(1), vy: +vy.toFixed(2) });
    bell(W);
    // (the slow motion and the side dolly from the far side of the cable car: the car over it, its belly to the lens)
    try { Dr()?.cue?.({ name: 'hyde-jump', at: { x: ccAt.x, z: ccAt.z }, side: -Math.sign(def.cable.right) || 1, shots: ['lowside', 'side'], target: JUMP.slow, hold: JUMP.hold + 4.0, len: 3.2, len2: 2.6 }); } catch (e) { console.warn('[hyde] cue', e); } // (side only: on Hyde's slope the low and wide lenses found walls and overhangs)
    // (the Goon car over behind them: put on his line 15 m back, at his speed)
    const P = S.suv;
    for (const Q of [S.suv, S.boyd]) if (Q) { Q.spare = false; unglass(Q.group); } // (again: a model that came in after the take)
    // (the Goon car over the crest a car's length behind him on his line, in the same frame as him: its tyre
    // shot out in the air, it noses down short of him and goes over beside the cable car)
    if (P && !P.gone && !P.wrecked) {
      P.scriptPose = true; P.jk = { t: 0, phase: 'run' };
      P.h = heading; P.x = C.x - F.x * 7; P.z = C.z - F.z * 7; P.y = ground(P.x, P.z); P.speed = v * 0.9; P.pitch = 0; P.roll = 0;
      P.script = suvScript;
    }
    // (the van out of the shot, up the hill ahead; the mission's beam put away for the beat)
    const V = S.van, r = W.gps?.route || R.gps?.route;
    if (V && r && r.length > 1) { const a = along(r, car.position.x, car.position.z, 90), b = along(r, car.position.x, car.position.z, 96); V.x = a.x; V.z = a.z; V.h = Math.atan2(b.x - a.x, b.z - a.z); V.y = ground(V.x, V.z); V.jumpT = performance.now(); }
    const hidden = []; scene.traverse((o) => { if (o.name === 'wagmi-marker' && o.visible) { o.visible = false; hidden.push(o); } });
    setTimeout(() => { for (const o of hidden) o.visible = true; }, 6000);
  }
  function airFrame(dt) {
    S.airT += dt;
    if (car.air) car.air.pitch = clamp(-car.air.vy * 0.016, -0.16, 0.18);
    // (Mandi's two rounds into its front tyre, in the air)
    const g = gunnerOf(), P = S.suv;
    if (g && P && !P.gone && S.shots < 2 && S.airT > 0.22 + S.shots * 0.32) {
      S.shots++; try { g.fire({ i: P.i, x: P.x + Math.sin(P.h) * 1.4, z: P.z + Math.cos(P.h) * 1.4 }); } catch {}
      note('shot', S.shots);
    }
  }

  // ---- every frame (the game's clock: slowed in the slow motion)
  let raf = 0, last = performance.now(), took = false;
  const prevS = { s: null };
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const now = performance.now(), real = Math.min(0.05, (now - last) / 1000); last = now;
    const dt = real * (W.time?.scale ?? 1);
    if (W.paused) return;
    if (!took) took = take();
    const p = car.position, s = (p.x - C.x) * F.x + (p.z - C.z) * F.z, lat = (p.x - C.x) * Rt.x + (p.z - C.z) * Rt.z;
    const dot = Math.sin(car.heading) * F.x + Math.cos(car.heading) * F.z;
    if (S.state === 'approach') {
      if (!S.boostHint && s > -JUMP.approach && s < -30 && Math.abs(lat) < 14 && dot > 0.6) { S.boostHint = true; ev.crest = true; R.juice?.alert?.('BOOST', { sub: 'Hyde St. Over the top.', tone: 'red', sting: 'up', secs: 2 }); note('hint', Math.round(s)); }
      if (prevS.s != null && crossed(prevS.s, s, lat, dot, car.speed || 0) && cm.activeMode === 'car') launch();
    }
    if (S.state === 'air') airFrame(dt);
    // (the wreck is in the jump's own wide side shot, still running as it lands; no second cut: a lens far from his car
    // was not drawn (the crash camera's crane, a set piece's own lens): an open item, C2's release notes)
    if (S.wreckCue) S.wreckCue = null;
    prevS.s = s;
    // (him within 80 m of the gate with the van not through it yet (it lost its way in the Wharf's traffic): the van is at
    // the gate now, going through, so the beat always plays: the leaf rolls shut on his bumper)
    if (S.van && S.van.mode !== 'port' && !S.gateShut && Math.hypot(p.x - G.x, p.z - G.z) < 150) {
      const V = S.van; V.x = G.x - GF.x * 6; V.z = G.z - GF.z * 6; V.h = Math.atan2(GF.x, GF.z); V.y = ground(V.x, V.z); V.speed = 10; V.group.visible = true; V.mode = 'port'; S.portT = performance.now(); note('van', 'at the gate'); permitCard();
    }
    // (the gate: open as the van comes, shut behind it over 2.2 s; then the event)
    if (S.van?.mode === 'port' && !S.gateShut) setGate(Math.min(1, S.gateK + real * 0.9));
    // (and shut 1.8 s after the van is at it, whatever became of the van (the ride's arrival takes the chase's cars away))
    if (S.van?.mode === 'port' && !S.gateShut && performance.now() - (S.portT || 0) > 1800) { S.gateShut = true; note('gate', 'closing'); }
    if (S.gateShut && S.gateK > 0) { setGate(Math.max(0, S.gateK - real / 2.2)); if (S.gateK === 0 && !ev.gate) { ev.gate = true; note('gate', 'shut'); try { W.audio?.play?.('carHit', { pos: [G.x, 1, G.z], vol: 0.5 }); } catch {} } }
    gateBlock.halfW = S.gateK > 0.6 ? 0 : 6.2;
    // (shut, the gate holds his car out of the yard)
    if (S.gateK < 0.6 && cm.activeMode === 'car') {
      const gs = (p.x - G.x) * GF.x + (p.z - G.z) * GF.z, gl = (p.x - G.x) * GF.z - (p.z - G.z) * GF.x;
      if (gs > -2.2 && gs < 1 && Math.abs(gl) < 6.4) { p.x -= GF.x * (gs + 2.2); p.z -= GF.z * (gs + 2.2); if ((car.speed || 0) > 0) car.speed *= -0.2; }
    }
  };
  raf = requestAnimationFrame(tick);

  function stop() {
    cancelAnimationFrame(raf);
    if (car.air) { car.air = null; }
    for (const o of [cc, gate.g]) { scene.remove(o); o.traverse((m) => { m.geometry?.dispose?.(); }); }
    if (Array.isArray(TS?.blockers)) { const k = TS.blockers.indexOf(gateBlock); if (k >= 0) TS.blockers.splice(k, 1); }
    if (typeof hold0 === 'function') { TS.hold = hold0; try { hold0.call(TS, lastHold.length ? lastHold : (TS.__rects || [])); } catch {} }
    for (const P of [S.van, S.suv, S.boyd]) if (P) { P.script = null; P.scriptPose = false; }
    W.setpieceCam = false; W.cinePlay = null;
  }
  const stats = () => ({ route: ((W.gps?.route || R.gps?.route) || []).length, me: [Math.round(car.position.x), Math.round(car.position.z)], state: S.state, took, shots: S.shots, v0: S.v0, vy0: S.vy0, gate: +S.gateK.toFixed(2), gateShut: S.gateShut, ev: { ...ev }, van: S.van ? { x: Math.round(S.van.x), z: Math.round(S.van.z), mode: S.van.mode, d: Math.round(Math.hypot(S.van.x - car.position.x, S.van.z - car.position.z)) } : null, suv: S.suv?.jk?.phase || null, boyd: S.boyd?.jk?.phase || null, log: S.log.slice(-12) });
  W.hydeJump = { stats, crest: C, F };
  return { stop, stats, events: ev };
}
