// Mog City (Goonstown B1): the hero cars lit as hero cars after dark (the lead's r58 review: "the matte coupe needs a hero
// light: lower and closer on the chase lens, its tail lights glowing on the wet road; the purple supercar needs headlight
// beams and tail glow at night"). For the player's car while it wears one of the world's hero models (cine.chaos.hero,
// by default Jake's two: 'blackout' and 'jensen-wedge'):
//   - headlamp beams: two long soft cones of light in the air (seen in the rain and the haze), and the pools they throw
//     on the road ahead;
//   - the tail lamps' glow: a red halo at each lamp and its long streak reflected down the wet road behind;
//   - the coupe's chase lens lower and closer (cine.chaos.lens: [boom, lift], by default 0.93 and -0.12 m).
// No light source is added: every piece is an additive, unlit, depth-tested card (no shader in the city changes, no
// shadow pass), faded by the city's own night (cityUniforms.uInteriorGlow, as the traffic's headlamps) and by the brake.
// A phone gets the pools and the glow, not the beams.
import * as THREE from 'three/webgpu';
import { uniform, uv, float, vec3, smoothstep, pow, abs, mix, max, fract, positionLocal, materialEmissive, diffuseColor, normalView, positionViewDirection, dot, reflectView } from 'three/tsl';

const HEROES = ['blackout', 'jensen-wedge'];
export function installHeroLight(W) {
  const app = W.app, car = W.car, cm = app.controllerManager;
  const def = W.pack?.ok && typeof W.pack.def?.cine?.chaos === 'object' ? W.pack.def.cine.chaos : {};
  const heroes = new Set(Array.isArray(def.hero) ? def.hero : HEROES);
  // (C2.1, the owner's Act I play: Doug's patrol car a black silhouette in the chase at night, only POLICE readable. In
  // Goonstown every car he drives is lit as the heroes are: cine.chaos.hero '*' (or the hotel-week world), plus a beacon
  // bar's steady night glow and its faint red and blue on the road, and the chase lens's rim key (crash/director.js))
  const every = def.hero === '*' || (W.pack?.ok && W.pack.def?.id === 'hotel-week' && def.hero == null);
  const lens = Array.isArray(def.lens) ? def.lens : [0.93, -0.12];
  const tier = window.NYC?.quality?.tier || 'high', phone = tier === 'phone' || tier === 'low';
  const U = { night: uniform(0), brake: uniform(0), on: uniform(0) };
  const glowNight = window.NYC?.cityUniforms?.uInteriorGlow;
  const add = (node) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.colorNode = node; m.fog = true; return m; };
  // a beam: a cone along +z from its apex, brightest near the lamp and in its core, gone by its end
  function beamMat() {
    const u = uv(), along = u.y, across = abs(u.x.sub(0.5)).mul(2);
    const k = pow(float(1).sub(along), 1.6).mul(smoothstep(0, 0.35, along)).mul(smoothstep(1, 0.2, across)).mul(0.014);
    // (C5.5, the owner: a white haze over the supercar's hood at night. From the chase lens behind the car the cones are seen
    // along their axis, every fragment at a grazing angle, and their glow piled up over the hood. Faded where the lens looks
    // along the cone's surface: from behind they go; from the side or ahead the beam stands, its edges softer)
    const face = smoothstep(0.12, 0.45, abs(dot(normalView, positionViewDirection)));
    return add(vec3(1.0, 0.93, 0.8).mul(k).mul(face).mul(U.night).mul(U.on));
  }
  // a pool or a streak on the road: an ellipse, soft all round (its uv 0..1 both ways)
  function cardMat(col, peak, brakeK = 0) {
    const u = uv(), dx = u.x.sub(0.5).mul(2), dy = u.y.sub(0.5).mul(2), r = dx.mul(dx).add(dy.mul(dy));
    const k = pow(max(float(0), float(1).sub(r)), 2.2).mul(peak);
    const lit = brakeK ? U.night.mul(0.75).add(U.brake.mul(brakeK)) : U.night;
    return add(vec3(...col).mul(k).mul(lit).mul(U.on));
  }
  const G = new THREE.Group(); G.name = 'hero-light'; G.visible = false;
  const ground = new THREE.Group(); ground.name = 'hero-light-road'; ground.visible = false;
  const beamGeo = new THREE.ConeGeometry(2.2, 14, 24, 1, true).translate(0, -7, 0).rotateX(-Math.PI / 2 - 0.06); // (apex at 0, out along +z, dipped)
  const card = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const parts = { beams: [], pools: [], halos: [], streaks: [] };
  const bm = beamMat(), pool = cardMat([1.0, 0.92, 0.78], 0.13), halo = cardMat([1.0, 0.05, 0.03], 0.5, 1.6), streak = cardMat([1.0, 0.04, 0.02], 0.22, 0.9);
  // (a beacon bar's spill: a red pool and a blue one on the road either side of the car, faint, at night, while it has a lit bar)
  const U2 = { bar: uniform(0) };
  const spillMat = (col) => { const u = uv(), dx = u.x.sub(0.5).mul(2), dy = u.y.sub(0.5).mul(2), r = dx.mul(dx).add(dy.mul(dy)); return add(vec3(...col).mul(pow(max(float(0), float(1).sub(r)), 2.0).mul(0.035)).mul(U.night).mul(U2.bar)); };
  const spills = [[spillMat([1.0, 0.05, 0.04]), -1], [spillMat([0.08, 0.2, 1.0]), 1]].map(([m, s]) => { const q = new THREE.Mesh(card, m); q.renderOrder = 4; q.visible = false; ground.add(q); return [q, s]; });
  for (const s of [1, -1]) {
    if (!phone) { const b = new THREE.Mesh(beamGeo, bm); b.renderOrder = 5; b.frustumCulled = false; G.add(b); parts.beams.push([b, s]); }
    const p = new THREE.Mesh(card, pool); p.renderOrder = 4; ground.add(p); parts.pools.push([p, s]);
    const h = new THREE.Mesh(card, halo); h.renderOrder = 6; h.rotation.x = Math.PI / 2; G.add(h); parts.halos.push([h, s]);
    const t = new THREE.Mesh(card, streak); t.renderOrder = 4; ground.add(t); parts.streaks.push([t, s]);
  }
  let parent = null, groundParent = null, wornWas = null, lensWas = null;
  // (B2, the review's 'rear lamp glow shapes': the coupe's bar tail lamps lit as three flat red blocks, and round halos
  // under them. On the coupe the lamps get a ribbed lens (bright ribs, darker gaps across each bar) and no halo card;
  // the supercar's thin LED tails keep theirs)
  const ribbed = new WeakSet();
  function ribTails(root) {
    root?.traverse((o) => {
      const m = o.isMesh && o.material; if (!m || ribbed.has(m) || !m.emissive) return;
      if (!(m.emissive.r > 0.8 && m.emissive.g < 0.12 && m.emissive.b < 0.12)) return;
      ribbed.add(m);
      const rib = smoothstep(0.08, 0.32, abs(fract(positionLocal.x.mul(16)).sub(0.5)));
      m.emissiveNode = materialEmissive.mul(float(0.35).add(rib.mul(0.75))); m.needsUpdate = true;
    });
  }
  // (C3.1, the owner's Act I play again: the patrol car still black from the chase at night, only its bar read. The body
  // of whatever car he drives at night is lifted from the lens's side: a key that follows the camera (its paint's own
  // colour, strongest where the panel faces the lens: the white roof and doors read white, the black stays black), and a
  // reflection of the lit street on the paint (a cool sheen toward the glancing edges, brighter where the panel looks up
  // at the sky-glow). Night only (U.lift 0 by day); emissive, unlit and lamp materials, glass and the transparent are
  // left as they are. One shader change per material when the car is first worn at night, never at a hit)
  const L = { lift: uniform(0), sheen: uniform(0) };
  const lifted = new WeakSet();
  function liftPaint(root) {
    root?.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material || [])) {
        if (!m || lifted.has(m) || m.userData?.noLift || m.isMeshBasicMaterial || m.isMeshBasicNodeMaterial || m.transparent || m.transmission > 0) continue;
        if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05) continue;
        if (/glass|window|lamp|light|beacon|screen/i.test(m.name || '')) continue;
        lifted.add(m);
        const nv = max(float(0), dot(normalView, positionViewDirection)), fr = pow(float(1).sub(nv), 3.0);
        const key = diffuseColor.rgb.mul(float(0.3).add(nv.mul(0.7))).mul(L.lift);
        // (C4.4, the owner: Doug's black coupe read slate at dusk: the sky's share of the sheen (0.25) lit every upward panel of a
        // black car blue-grey. Kept at the edges (the fresnel, the car's shape) and a trace from the sky: it reads black)
        const sky = smoothstep(-0.2, 0.7, reflectView.y), env = vec3(0.55, 0.62, 0.78).mul(fr.mul(0.6).add(sky.mul(0.06))).mul(L.sheen);
        // (C5.5, the owner: the purple supercar's real paint had a white haze over its hood at night: the sheen's sky share on its
        // upward panels. A material marked noSheen (wedge.js realFinish) keeps the key, not the sheen)
        m.emissiveNode = m.userData?.noSheen ? (m.emissiveNode || materialEmissive).add(key) : (m.emissiveNode || materialEmissive).add(key).add(env); m.needsUpdate = true;
      }
    });
  }
  const worn = () => { const id = String(car.roadster?.__worn?.id || ''); return id.includes('@') ? id.split('@').pop() : null; };
  function fit(id) {
    const B = car.body || { hx: 0.9, z0: -2.2, z1: 2.2, top: 1.2 }, hx = B.hx || 0.9;
    const headY = id === 'jensen-wedge' ? 0.5 : 0.66, tailY = id === 'jensen-wedge' ? 0.62 : 0.74, lx = hx - 0.3;
    for (const [b, s] of parts.beams) b.position.set(s * lx, headY, B.z1 - 0.1);
    for (const [p, s] of parts.pools) { p.position.set(s * lx * 0.7, 0.03, B.z1 + 6.5); p.scale.set(4.2, 1, 13); }
    for (const [h, s] of parts.halos) { h.position.set(s * (hx - 0.22), tailY, B.z0 - 0.06); h.scale.set(0.5, 1, 0.3); h.rotation.set(Math.PI / 2, 0, 0); }
    for (const [t, s] of parts.streaks) { t.position.set(s * (hx - 0.24), 0.025, B.z0 - 2.6); t.scale.set(0.42, 1, 4.6); }
    for (const [q, s] of spills) { q.position.set(s * (hx + 1.2), 0.03, (B.z0 + B.z1) / 2); q.scale.set(2.4, 1, 4.6); }
  }
  // (the coupe's lens: its boom shorter and lower while it is worn, put back as soon as it is not)
  function setLens(id) {
    if (lensWas && (id !== 'blackout')) { if (car.chaseDistance === lensWas.d1) car.chaseDistance = lensWas.d; if (car.chaseHeight === lensWas.h1) car.chaseHeight = lensWas.h; lensWas = null; }
    if (id === 'blackout' && !lensWas && car.chaseDistance > 0) {
      const d = car.chaseDistance, h = car.chaseHeight, d1 = +(d * lens[0]).toFixed(3), h1 = +Math.max(1.05, h + lens[1]).toFixed(3);
      car.chaseDistance = d1; car.chaseHeight = h1; lensWas = { d, h, d1, h1 };
    }
  }
  let bars = [], liftedRoot = null;
  const body0 = () => car.chassisPivot || car.mesh;
  const beaconsOf = (root) => { const out = []; root?.traverse((o) => { if (o.isMesh && /beacon_(red|blue)/i.test(o.name + ' ' + (o.material?.name || ''))) out.push(o); }); return out; };
  // (the chase lens's rim key at night: how strong, 0..1, for crash/director.js's key light (not on a phone))
  const H = { parts, U, L, phone, every, chaseKey: () => (every && !phone && G.visible ? U.night.value : 0), stats: () => ({ worn: worn(), on: U.on.value, lift: +L.lift.value.toFixed(3), bars: bars.length, night: +U.night.value.toFixed(2), lens: lensWas, beams: parts.beams.length }) };
  H.update = () => {
    const id = cm.activeMode === 'car' ? (worn() || (every ? 'car' : null)) : null, hero = !!id && (every || heroes.has(id)) && car.mesh?.visible !== false;
    if (id !== wornWas) bars = beaconsOf(car.chassisPivot || car.mesh);
    if (hero && U.night.value > 0.05 && liftedRoot !== id + '|' + body0()?.uuid + '|' + (body0()?.children.length || 0)) { liftedRoot = id + '|' + body0()?.uuid + '|' + (body0()?.children.length || 0); try { liftPaint(body0()); } catch (e) { console.warn('[hero light] lift', e); } }
    if (id !== wornWas) { wornWas = id; if (hero) fit(id); setLens(id); if (id === 'blackout') try { ribTails(car.chassisPivot || car.mesh); } catch (e) { console.warn('[hero light] tails', e); } for (const [h] of parts.halos) h.visible = id !== 'blackout'; }
    const body = car.chassisPivot || car.mesh, base = car.mesh;
    if (hero && body && parent !== body) { body.add(G); parent = body; }
    if (hero && base && groundParent !== base) { base.add(ground); groundParent = base; }
    G.visible = ground.visible = hero;
    // (the beams are for the chase view behind the car: seen from the side or the front, in a crash shot or nosed into
    // something, they read as a solid cone, so they go)
    const beams = hero && !W.crash?.director?.shot && Math.abs(car.speed || 0) > 1.5;
    for (const [b] of parts.beams) b.visible = beams;
    for (const [p] of parts.pools) p.visible = hero && !W.crash?.director?.shot;
    const n = glowNight ? Math.min(1, Math.max(0, (glowNight.value - 0.6) / 0.55)) : 0;
    U.night.value = n * n * (3 - 2 * n); U.on.value = hero ? 1 : 0;
    const k = cm.keys || {}; U.brake.value += ((k.backward || car.hb ? 1 : 0) - U.brake.value) * 0.25;
    // (the beacon bar: a steady low glow at night while its siren is off (a strobing siren keeps its own); its spill)
    let lit = 0; for (const b of bars) { if (!b.visible) continue; lit++; const m = b.material; if (!car.siren && m) { const want = hero ? 0.55 * U.night.value : 0; if (m.emissiveIntensity < want || m.__c21) { m.emissiveIntensity = want; m.__c21 = want > 0; } } }
    // (the lift: a police car's livery (it has a bar) half as much again: its white panels are the ones that went black)
    const off = /[?&]herolift=0\b/.test(location.search);
    // (C3.3: the street at 0.85 of the cutscene grade now (cinegrade.js play), so the lift up with it: the owner, the police
    // car must not read too dark at night)
    L.lift.value = hero && !off ? U.night.value * (bars.length ? 0.34 : 0.16) : 0; L.sheen.value = hero && !off ? U.night.value * (bars.length ? 0.3 : 0.2) : 0;
    U2.bar.value = hero && lit ? 1 : 0; for (const [q] of spills) q.visible = hero && lit > 0 && !car.siren;
    // (the road cards at the road: the car's body rides on its springs, the ground does not)
    if (hero && base) ground.position.y = (car.groundY ?? base.position.y) - base.position.y;
    // (C3.2, the owner: the Waymo only, no red rear-light glow and no red pools behind it on the road; every other car keeps them)
    if (/waymo/i.test(String(id || '')) || /waymo|driftline/i.test(String(car.roadster?.__worn?.id || ''))) { for (const [h] of parts.halos) h.visible = false; for (const [t] of parts.streaks) t.visible = false; for (const [q] of spills) q.visible = false; }
  };
  W.heroLight = H;
  return H;
}
