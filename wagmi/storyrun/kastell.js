// Mog City story runner: THE KASTELL, hero pass (Goonstown Story V2.1: the Goon Squad's car in the rampage, STORY-V2-OUTLINE
// section 3). The badge-free black off-roader look-alike already in the engine (gwagon.js, Mog City's own model, no maker's
// name, crest or lettering anywhere) as a story car the pursuit can drive (hotel-cars.js 'kastell'), with what the
// rampage asks of it:
//   - a PUSH BAR on its nose: a steel guard over the bumper (two uprights, two rails, a skid plate), satin black
//   - RUN-FLATS: a tyre shot or rammed goes flat (it sits a little lower on that corner, sparks off the rim) and it keeps
//     going (the pursuit's `spare` car: a hit never wrecks it); they only fail where the event's script says (fail())
//   - DAMAGE STATES by its own count (rampage-rules.js stageOf): 1 scuffed (dents where it was hit), 2 battered (a
//     headlamp out, the side glass gone, the push bar bent), 3 wrecked (it sits crooked, its bonnet smoking: smoke, NEVER
//     fire, the owner's rule)
//   - the SHOOTER WINDOW: the rear right door's glass taken out of the body glass (its triangles dropped), a dark opening
//     Duke leans out of (shooter(): his window-shooter pose, gunner.js's arm and pistol; he fires at property and tyres
//     only, and every shot is heard)
//   - the crew's marks: the driver (Jay, on the left) and the rear right seat (Duke at the window), seat()
//   - the ROOF TAPS: Jay's hand out of his window, two pats on the roof before a burst, each one heard (tap())
// The getaway it is ditched for, the BLUE OAKTOWN COUPE (the owner's amendment 3, 3 Dec), is a sheet car of hotel-cars.js
// ('goon-blue'), the Oaktown model in a deep gloss blue: switchCrew() moves the crew into it.
//   await fillKastell(THREE, n)          builds n ahead (async: the model is a GLB)
//   kastellCar(THREE, id, meta)          -> a story car in hotel-cars.js's shape, or null until one is built
//   dressKastell(THREE, car, o)          -> K { stage, dmg, hit(x, z, speed), setStage(n), flat(corner), fail(), tap(W),
//                                           window, marks, update(dt) }
import { buildGwagon, GWAGON_BLACK } from './gwagon.js';
import { stageOf } from './rampage-rules.js';

const POOL = [];
let filling = null;
export const KASTELL_PLATE = 'KST 4L';
/** build `n` Kastells ahead (each a whole model: a GLB, its materials) */
export function fillKastell(THREE, n = 1, o = {}) {
  if (filling) return filling;
  filling = (async () => { while (POOL.length < n) POOL.push(await buildGwagon(THREE, { paint: o.paint || GWAGON_BLACK, plate: o.plate || KASTELL_PLATE })); })().finally(() => { filling = null; });
  return filling;
}
export const kastellReady = () => POOL.length > 0;

/** the Kastell as a story car (hotel-cars.js's car shape: group, tilt, rims, wheels, seats, hw, hl, roof, update) */
export function kastellCar(THREE, id, meta) {
  const rs = POOL.shift(); if (!rs) return null;
  fillKastell(THREE, 1).catch((e) => console.warn('[kastell] fill', e));
  const group = new THREE.Group(); group.name = `hotel-car-${id}`;
  const tilt = new THREE.Group(); group.add(tilt); tilt.add(rs.group);
  rs.group.traverse((m) => { if (m.isMesh) { m.castShadow = !/Glass|Windscreen/.test(m.userData.mat || ''); m.receiveShadow = true; } if (m.isSprite) { m.raycast = () => {}; m.visible = false; } });
  const mk = (n, at) => { const o = new THREE.Object3D(); o.name = n; o.position.set(...at); (rs.anchor || rs.group).add(o); return o; };
  const hip = rs.seat?.hip || [0.42, 0.62, 0.15];
  const driver = mk('seat_driver', hip), passenger = mk('seat_passenger', [-hip[0], hip[1], hip[2]]), rear = mk('seat_rear', [-hip[0], hip[1] + 0.03, hip[2] - 0.98]);
  const byCorner = {}; rs.wheels.forEach((w) => { byCorner[(w.front ? 'F' : 'B') + (w.W.position.x > 0 ? 'L' : 'R')] = w.W; });
  let steer = 0;
  const car = {
    id, meta, group, tilt, wheels: byCorner, steer: rs.wheels.filter((w) => w.front).map((w) => w.W), beacons: { red: null, blue: null }, lidar: null,
    seats: { driver, passenger, rear }, rims: rs.wheels.map((w) => w.W),
    hw: rs.body?.hx || rs.width / 2, hl: Math.max(rs.body?.z1 ?? rs.length / 2, -(rs.body?.z0 ?? -rs.length / 2)), roof: rs.height || 1.95, wheelR: rs.wheels[0]?.r || 0.4,
    kind: 'plain', mass: meta?.mass || 2.6, model: `hotel/${id}`, phone: false, siren: false, rs,
    setSiren() {}, setSteer(a) { steer = -a / 0.55; },
    update(dt, speed = 0) { try { rs.update(dt, speed, steer); } catch {} },
  };
  group.userData.hotel = { id, lod: 0, phone: false };
  return car;
}

// the push bar: a satin black steel guard over the bumper, in the car's own frame (nose +z), built once per car
function pushBar(THREE, car) {
  const rs = car.rs, z1 = rs.body?.z1 ?? car.hl, hx = Math.min(car.hw, 1.0);
  const g = new THREE.Group(); g.name = 'kastell-pushbar';
  const steel = new THREE.MeshStandardMaterial({ color: '#101113', roughness: 0.48, metalness: 0.75 });
  const tube = (len, r, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), steel); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
  for (const sx of [-1, 1]) { tube(0.66, 0.045, sx * hx * 0.42, 0.62, z1 + 0.1); tube(0.28, 0.04, sx * hx * 0.42, 0.42, z1 - 0.02, Math.PI / 2); }
  tube(hx * 1.2, 0.042, 0, 0.92, z1 + 0.1, 0, Math.PI / 2); tube(hx * 1.2, 0.042, 0, 0.58, z1 + 0.13, 0, Math.PI / 2);
  const skid = new THREE.Mesh(new THREE.BoxGeometry(hx * 1.0, 0.035, 0.34), steel); skid.position.set(0, 0.32, z1 + 0.02); skid.rotation.x = -0.25; g.add(skid);
  (rs.ext || rs.group).add(g);
  return g;
}
// the shooter window: the rear right door's glass dropped out of the body glass (its triangles), seen from outside as
// the cabin's dark. The body's right is -x (the driver sits on the left, +x)
function shooterWindow(THREE, car) {
  let glass = null; car.rs.group.traverse((m) => { if (m.isMesh && /^body_Glass/.test(m.name)) glass = m; });
  if (!glass?.geometry?.attributes?.position) return { cut: 0 };
  const geo = glass.geometry = glass.geometry.clone(), pos = geo.attributes.position;
  const idx = geo.index ? Array.from(geo.index.array) : [...Array(pos.count).keys()];
  // (the side glass's vertices on the right: their z range; the rear door's window the front half of what is behind the B pillar)
  let zmin = Infinity, zmax = -Infinity, xmin = Infinity;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); xmin = Math.min(xmin, x); }
  for (let i = 0; i < pos.count; i++) if (pos.getX(i) < xmin * 0.82) { const z = pos.getZ(i); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
  if (!(zmax > zmin)) return { cut: 0 };
  // (the rear door's window: from a little behind the side glass's middle back to its rear quarter)
  const z0 = zmin + (zmax - zmin) * 0.32, z1 = zmin + (zmax - zmin) * 0.7;
  const keep = [], gone = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    (cx < xmin * 0.82 && cz > z0 && cz < z1 ? gone : keep).push(a, b, c);
  }
  geo.setIndex(keep);
  return { cut: gone.length / 3, z0, z1, x: xmin, glass, keepIdx: keep, side: -1 };
}

/** dress a built Kastell story car for the rampage: push bar, shooter window, run-flats, damage states, the taps */
export function dressKastell(THREE, car, { phone = false } = {}) {
  if (!car?.rs) return null;
  if (car.kastell) return car.kastell;
  const bar = pushBar(THREE, car);
  const win = shooterWindow(THREE, car);
  const rs = car.rs;
  // (the dark of the cabin through the open window, a plane just inside it: a cabin that reads as one at a lens)
  if (win.cut) { const p = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.3, win.z1 - win.z0), 0.42), new THREE.MeshStandardMaterial({ color: '#050506', roughness: 1, side: THREE.DoubleSide })); p.rotation.y = Math.PI / 2; p.position.set(win.x * 0.7, 1.38, (win.z0 + win.z1) / 2); p.name = 'kastell-window-dark'; (rs.ext || rs.group).add(p); }
  // (the front windows down: Jay's arm out of his onto the roof, the crew's car as they drive it)
  rs.group.traverse((m) => { if (m.isMesh && /^door_[LR]_Windscreen/.test(m.name)) m.visible = false; });
  const K = car.kastell = { stage: 0, dmg: 0, flats: new Set(), failed: false, bar, window: win, smoke: 0, hits: 0, log: [] };
  // the headlamp out at stage 2: the lamps' material is shared by both: one bowl's lamp hidden (a dark socket)
  const lamps = []; rs.group.traverse((m) => { if (m.isMesh && m.material && /Headlight|Lens/.test(m.userData.mat || '')) lamps.push(m); });
  // (a corner's tyre flat: the car sits that much lower there: the tilt's pitch and roll take it, car.flatTilt)
  K.tilt = { pitch: 0, roll: 0 };
  K.flat = (corner) => {
    if (!corner || K.flats.has(corner)) return false;
    K.flats.add(corner); K.log.push(['flat', corner]);
    const f = corner[0] === 'F' ? 1 : -1, s = corner[1] === 'L' ? 1 : -1;
    K.tilt.pitch += 0.018 * f; K.tilt.roll += -0.022 * s;
    return true;
  };
  K.setStage = (n) => {
    n = Math.max(K.stage, Math.min(3, n | 0)); if (n === K.stage) return K.stage;
    const was = K.stage; K.stage = n; K.log.push(['stage', n]);
    if (n >= 2 && was < 2) {
      // (battered: one headlamp dark, the push bar knocked crooked, the side glass gone (the windows' last triangles))
      const lamp = lamps.find((m) => { m.geometry.computeBoundingBox?.(); const b = m.geometry.boundingBox; return b && (b.min.x + b.max.x) / 2 < 0; });
      if (lamp) lamp.visible = false;
      bar.rotation.z = 0.08; bar.rotation.x = -0.06; bar.position.y = -0.04;
    }
    if (n >= 3 && was < 3) { K.tilt.roll += 0.03; K.tilt.pitch += 0.02; K.smoke = 1; }
    return K.stage;
  };
  // a blow on it at (x, z) (world) at `speed`: its dent (gwagon's own, wedge.js modelDents), its count, its state
  K.hit = (x, z, speed = 10) => {
    K.hits++;
    try { if (speed > 4) rs.dent?.(x, z, Math.min(26, speed)); } catch {}
    K.dmg = Math.min(100, K.dmg + Math.max(0, speed - 3) * 1.6);
    K.setStage(stageOf(K.dmg));
    return K.stage;
  };
  // run-flats fail only where the event's script says: then it can't go on (the crash-and-switch's moment)
  K.fail = () => { K.failed = true; for (const c of ['FL', 'FR', 'BL', 'BR']) K.flat(c); K.setStage(3); };
  // WRECKED (the crash-and-switch): the front crumpled (dents across the nose and both front corners), the bonnet popped
  // (a bent panel up off the nose), the windscreen crazed, smoke from under the bonnet (soft grey cards rising: smoke,
  // NEVER fire). -> its update(dt), called by whoever drives it
  K.wreck = (W) => {
    if (K.wrecked) return K.wrecked; K.setStage(3);
    const z1 = rs.body?.z1 ?? car.hl, hx = Math.min(car.hw, 1.0), top = rs.body?.top ?? 1.9;
    car.group.updateMatrixWorld(true);
    for (const [lx, lz, sp] of [[0, z1 + 0.3, 26], [hx * 0.8, z1 - 0.1, 22], [-hx * 0.8, z1 - 0.1, 22], [hx, z1 - 0.7, 16]]) { const v = new THREE.Vector3(lx, 0.6, lz); car.group.localToWorld(v); try { rs.dent?.(v.x, v.z, sp); } catch {} }
    const paint = new THREE.MeshStandardMaterial({ color: '#0A0B0C', roughness: 0.35, metalness: 0.4, side: THREE.DoubleSide });
    const hood = new THREE.Group(); hood.name = 'kastell-hood';
    const a = new THREE.Mesh(new THREE.BoxGeometry(hx * 1.85, 0.035, 0.7), paint), b = new THREE.Mesh(new THREE.BoxGeometry(hx * 1.85, 0.035, 0.55), paint);
    a.position.set(0, 0, 0.35); b.position.set(0, 0.12, 0.92); b.rotation.x = -0.5; hood.add(a, b);
    hood.position.set(0.05, top * 0.62, z1 - 1.1); hood.rotation.set(-0.42, 0.06, 0.05); (rs.ext || rs.group).add(hood);
    // (the windscreen crazed: a canvas of cracks on a plane just outside it)
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#FFFFFF'; x.lineWidth = 1.4;
    const cx = 90, cy = 120; for (let i = 0; i < 26; i++) { const ang = Math.random() * 6.28, L = 40 + Math.random() * 160; x.beginPath(); x.moveTo(cx, cy); let px = cx, py = cy; for (let k = 0; k < 5; k++) { px += Math.cos(ang + (Math.random() - 0.5) * 0.5) * L / 5; py += Math.sin(ang + (Math.random() - 0.5) * 0.5) * L / 5; x.lineTo(px, py); } x.stroke(); }
    for (let r = 12; r < 80; r += 16) { x.beginPath(); x.arc(cx, cy, r, 0, 6.28); x.globalAlpha = 0.5; x.stroke(); x.globalAlpha = 1; }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(hx * 1.6, 0.62), new THREE.MeshBasicMaterial({ color: '#DDE4EA', alphaMap: tex, transparent: true, opacity: 0.6, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide }));
    crack.position.set(0, top - 0.42, z1 - 1.62); crack.rotation.x = -0.12; (rs.ext || rs.group).add(crack);
    // (the smoke: grey cards rising off the nose, recycled)
    const sm = []; const st = document.createElement('canvas'); st.width = st.height = 64; const sx = st.getContext('2d'); const g = sx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(120,120,122,0.75)'); g.addColorStop(1, 'rgba(120,120,122,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 64, 64);
    const stex = new THREE.CanvasTexture(st);
    const n = K.phone ? 8 : 16;
    for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: stex, transparent: true, depthWrite: false, opacity: 0 })); sp.raycast = () => {}; W.app.scene.add(sp); sm.push({ sp, t: i / n * 2.4 }); }
    const nose = new THREE.Vector3();
    K.wrecked = { hood, crack, update(dt) {
      nose.set(0, top * 0.66, z1 - 0.6); car.group.localToWorld(nose);
      for (const q of sm) { q.t += dt; const u = (q.t % 2.4) / 2.4; if (q.t % 2.4 < dt) { q.ox = (Math.random() - 0.5) * 0.6; q.oz = (Math.random() - 0.5) * 0.6; }
        q.sp.position.set(nose.x + (q.ox || 0) + u * 0.6, nose.y + u * 2.6, nose.z + (q.oz || 0)); q.sp.scale.setScalar(0.5 + u * 2.2); q.sp.material.opacity = 0.55 * Math.sin(u * Math.PI); }
    }, dispose() { for (const q of sm) q.sp.removeFromParent(); } };
    K.log.push(['wrecked']);
    return K.wrecked;
  };
  // the crew's marks in the car's frame (hotel-cars.js seats: the driver's hip, the rear right)
  const seats = {}; car.group.updateMatrixWorld(true);
  for (const [k, o] of Object.entries(car.seats || {})) if (o) { const v = o.getWorldPosition(new THREE.Vector3()); car.group.worldToLocal(v); seats[k] = [v.x, v.y, v.z]; }
  K.marks = seats;
  K.phone = phone;
  return K;
}

/** two pats on the roof (each a dull thump, heard: WebAudio, no file) */
export function roofThump(W, gain = 0.7) {
  try {
    const A = W.audio, ctx = A?.ctx; if (!ctx) return;
    const t = ctx.currentTime, out = ctx.createGain(); out.gain.value = gain; out.connect(A.bus?.sfx || ctx.destination);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
    const n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.05), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const ng = ctx.createGain(); ng.gain.value = 0.35; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    n.buffer = b; n.connect(f); f.connect(ng); ng.connect(out); n.start(t);
    setTimeout(() => { try { out.disconnect(); } catch {} }, 600);
  } catch {}
}
