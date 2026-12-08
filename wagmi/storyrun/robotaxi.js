// Mog City story runner: Hotel Week's robotaxi, its parts. The rides themselves are DRIVEN now (the owner, 30 Nov: no
// passenger or ride view of Jake anywhere; every time a car moves the player is at the wheel in Mog City's own car view):
// wagmi/storyrun/hw-drive.js plays the `robotaxi` and `ridealong` steps on the classic car controller, camera and boost.
// What is left here: the car itself (the Waymo, the city's hero crossover or the cast crew's Driftline model), its corner
// lamps (the hazards while it waits at the kerb), its chimes, the seat marks of a story car and the people sat in them,
// and the dismissal (Mission 02: the empty car left at the kerb drives off).
// The car and its chimes were ported by hand from Slop San Francisco's ride (js/ride.js, js/ride-ui.js, js/ride-audio.js,
// (c) Kamil @unable0_ and Mr.doob, MIT; cities/sf/NOTICE.md). No brand string was copied; none was there.
// Plain parts (tests/hw-robotaxi.test.mjs): lawSpeed, turnAt, signalsAlong, mph (robotaxi-law.js).
import { tuck } from './tuck.js';
import './seatcoat.js'; // (C5.3: the coat folded in while seated)
import { standUp, snapStand } from './cast.js';
import * as THREE from 'three/webgpu';

import { mph, BRAND, LINES, lawSpeed, turnAt, signalsAlong, simplifyPath } from './robotaxi-law.js';
import { armTo } from '../mission/m3-set.js';
import { orientHand, grip } from './wardrobe.js';
export { mph, BRAND, LINES, lawSpeed, turnAt, signalsAlong, simplifyPath };

// ------------------------------------------------------------------------------------------------ the car itself --
// (cities/sf/js/robotaxi-detail.js: the city's own unbranded hero crossover, loaded on first use; any other city a
// white SUV of the city's bodies with a dome)
let heroScript = null;
function loadHero() {
  if (window.NYC?.createRobotaxiHeroSpec) return Promise.resolve(true);
  if (heroScript) return heroScript;
  const v = (document.querySelector('script[src*="cities/sf/js/main.js"]')?.src.match(/[?&]v=([\w-]+)/) || [])[1] || 'hw';
  heroScript = new Promise((res) => {
    const s = document.createElement('script'); s.src = `./cities/sf/js/robotaxi-detail.js?v=${v}`; s.onload = () => res(!!window.NYC?.createRobotaxiHeroSpec); s.onerror = () => res(false);
    document.head.appendChild(s);
  });
  return heroScript;
}
const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g.index ? g.toNonIndexed() : g; };
function merge(list) { const N = window.NYC; return N?.Addons?.mergeGeometries ? N.Addons.mergeGeometries(list) : list[0]; }
// the cabin seen from the back seat: liner, pillars, dash with its screen, the front seats, door cards; one draw (and a
// screen), shown only while the camera is inside
function buildInterior() {
  const g = new THREE.Group(); g.name = 'driftline-cabin';
  const pill = (x0, y0, z0, x1, y1, z1, w) => { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), b = new THREE.BoxGeometry(w, L, w); const m = new THREE.Matrix4().lookAt(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1), new THREE.Vector3(0, 1, 0)); b.rotateX(Math.PI / 2); b.applyMatrix4(m); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b.index ? b.toNonIndexed() : b; };
  const parts = [
    box(1.5, 0.04, 2.3, 0, 1.52, -0.3), box(1.45, 0.24, 0.5, 0, 0.94, 1.05), box(1.4, 0.06, 2.9, 0, 0.36, -0.2),
    box(0.05, 0.5, 2.6, 0.78, 0.74, -0.38), box(0.05, 0.5, 2.6, -0.78, 0.74, -0.38), box(1.42, 0.1, 0.12, 0, 1.47, 0.3),
    box(0.46, 0.46, 0.1, 0.4, 0.8, 0.06), box(0.46, 0.46, 0.1, -0.4, 0.8, 0.06), box(0.2, 0.12, 0.08, 0.4, 1.12, 0.05), box(0.2, 0.12, 0.08, -0.4, 1.12, 0.05),
    box(1.42, 0.18, 0.52, 0, 0.56, -0.92), box(1.42, 0.55, 0.12, 0, 0.88, -1.18),
    box(0.09, 0.62, 0.1, 0.74, 1.22, -0.3), box(0.09, 0.62, 0.1, -0.74, 1.22, -0.3), box(0.1, 0.62, 0.28, 0.71, 1.22, -1.3), box(0.1, 0.62, 0.28, -0.71, 1.22, -1.3),
    pill(0.72, 1.02, 0.98, 0.66, 1.5, 0.27, 0.07), pill(-0.72, 1.02, 0.98, -0.66, 1.5, 0.27, 0.07),
  ];
  const mat = new THREE.MeshStandardNodeMaterial({ color: 0x3a3e45, roughness: 0.85, side: THREE.DoubleSide, emissive: 0x0b0c0f });
  const m = new THREE.Mesh(merge(parts), mat); m.name = 'driftline-cabin-trim'; g.add(m);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshBasicNodeMaterial({ color: 0x6fd8cf }));
  scr.position.set(0, 1.13, 0.83); scr.rotation.set(-0.35, Math.PI, 0); scr.name = 'driftline-cabin-screen'; g.add(scr);
  g.visible = false;
  return g;
}
// the indicators: an amber lamp at each corner, one mesh a side, blinking
export function buildLamps(len = 2.3, half = 0.86) {
  const mat = new THREE.MeshBasicNodeMaterial({ color: 0xffa21f });
  const side = (s) => { const m = new THREE.Mesh(merge([box(0.12, 0.06, 0.05, s * (half - 0.1), 0.78, len - 0.04), box(0.12, 0.06, 0.05, s * (half - 0.1), 0.92, -len + 0.06)]), mat); m.visible = false; return m; };
  const L = side(1), R = side(-1); L.name = 'driftline-left'; R.name = 'driftline-right';
  return { L, R };
}
// (Hotel Week's own Driftline, the cast crew's model (wagmi/storyrun/vehicles/hotel-cars.js 'driftline-robotaxi': its
// cabin, seats, roof dome, a lidar that turns), when it loads in time; ?hwtaxi=city keeps the city's hero crossover)
async function hotelDriftline() {
  if (/[?&]hwtaxi=city\b/.test(globalThis.location?.search || '')) return null;
  try {
    const H = await import('./vehicles/hotel-cars.js');
    await Promise.race([H.preloadHotelCars(['driftline-robotaxi']), new Promise((_, j) => setTimeout(() => j(new Error('slow')), 9000))]);
    const c = H.buildHotelCar(THREE, 'driftline-robotaxi');
    if (!c) return null;
    const seats = seatsOf(c);
    const cabin = new THREE.Group(); cabin.name = 'driftline-cabin'; cabin.visible = false; c.group.add(cabin);
    const lamps = buildLamps(c.hl - 0.06, c.hw); c.group.add(lamps.L, lamps.R);
    const r = seats.rear || [-0.36, 0.5, -0.72];
    return { obj: c.group, cabin, lamps, spec: null, half: c.hw + 0.05, hotel: c, seats, eye: [r[0] + 0.02, r[1] + 0.72, r[2] + 0.05] };
  } catch (e) { console.warn('[robotaxi] hotel model', e); return null; }
}
// a hotel car's seat empties, in the car's own frame
export function seatsOf(c) {
  const out = {}; c.group.updateMatrixWorld(true);
  for (const [k, o] of Object.entries(c.seats || {})) if (o) { const v = o.getWorldPosition(new THREE.Vector3()); c.group.worldToLocal(v); out[k] = [v.x, v.y, v.z]; }
  return out;
}
export async function buildDriftline() {
  { const h = await hotelDriftline(); if (h) return h; }
  const N = window.NYC, g = new THREE.Group(); g.name = 'driftline';
  const hero = await loadHero().catch(() => false);
  let spec = null;
  if (hero && N.buildCarGeometry) {
    spec = N.createRobotaxiHeroSpec();
    const body = new THREE.Mesh(N.buildCarGeometry(spec, true), N.createLoftedCarMaterial(spec, 0xf1f2ef)); body.castShadow = true; body.receiveShadow = true; g.add(body);
    try { N.addRobotaxiHeroDetails(g, spec); } catch (e) { console.warn('[robotaxi] details', e); }
    const wheels = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const w = N.buildRobotaxiHeroWheel(spec, sx); w.position.set(sx * spec.wheelX, spec.wheelRadius, sz * spec.wheelZ); g.add(w); wheels.push(w); }
    g.userData.wheels = wheels; g.userData.wr = spec.wheelRadius;
  } else {
    const S = N?.BODY_SPECS?.suv;
    if (S && N.buildCarGeometry) { const m = new THREE.Mesh(N.buildCarGeometry(S, true), N.createLoftedCarMaterial(S, 0xf1f2ef)); m.castShadow = true; g.add(m); }
    else { const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 4.6), new THREE.MeshStandardNodeMaterial({ color: 0xf1f2ef })); m.position.y = 0.85; g.add(m); }
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.26, 20), new THREE.MeshStandardNodeMaterial({ color: 0x15181c, roughness: 0.4 })); dome.position.set(0, 1.78, -0.4); g.add(dome);
  }
  const cabin = buildInterior(); g.add(cabin);
  const lamps = buildLamps(spec ? 2.25 : 2.3, spec ? (spec.wheelX || 0.78) + 0.12 : 0.9); g.add(lamps.L, lamps.R);
  return { obj: g, cabin, lamps, spec, half: spec ? (spec.wheelX || 0.8) + 0.15 : 0.95 };
}

// ------------------------------------------------------------------------------------------ the ride's sounds --
// (ride-audio.js, by hand: sine chimes, notes 0.13 s apart, 15 ms in, ~220 ms out; plus the indicator's tick and a low
// electric hum by speed)
export function createRideAudio() {
  let ctx = null, master = null, hum = null, humG = null;
  const ok = () => {
    if (ctx) return true;
    // (round 3, the Fold's audio static: the ride's sounds on the game's one mixer (WAGMI.audio, its phone-sized output
    // buffer), not a second AudioContext of its own on the small 'interactive' buffer running a hum all ride long: two
    // audio threads on a busy phone, the smaller one running dry)
    try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; const G = window.WAGMI?.audio; ctx = G?.ctx || new A({ latencyHint: 'playback' }); master = ctx.createGain(); master.gain.value = 0.25; master.connect(G?.ctx === ctx && G.bus?.sfx ? G.bus.sfx : ctx.destination);
      hum = ctx.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 55; humG = ctx.createGain(); humG.gain.value = 0; hum.connect(humG); humG.connect(master); hum.start(); } catch { ctx = null; return false; }
    return true;
  };
  const tone = (f, at, peak, len = 0.25) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.235); o.connect(g); g.connect(master); o.start(at); o.stop(at + len); };
  return {
    cue(kind) {
      if (!ok()) return; ctx.resume?.().catch(() => {});
      const t = ctx.currentTime + 0.01, notes = kind === 'complete' ? [523, 659, 784] : kind === 'door' ? [180, 120] : kind === 'alarm' ? [880, 660, 880, 660] : [440, 554];
      notes.forEach((f, i) => tone(f, t + i * 0.13, kind === 'door' ? 0.12 : 0.07));
    },
    tick() { if (!ok()) return; const t = ctx.currentTime + 0.005, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1900; g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.04); },
    update(v) { if (!ctx || !hum) return; hum.frequency.setTargetAtTime(55 + 9 * Math.abs(v), ctx.currentTime, 0.1); humG.gain.setTargetAtTime(Math.abs(v) > 0.2 ? 0.035 + Math.min(0.035, Math.abs(v) * 0.003) : 0.01, ctx.currentTime, 0.15); },
    quiet() { if (humG && ctx) humG.gain.setTargetAtTime(0, ctx.currentTime, 0.2); },
  };
}


// ---------------------------------------------------------------------------------------- people in a story car --
// someone sat in a seat of a story car: the cast's body (the hero's double for Jake), on the sit clip, hips on the mark.
// R: the runner's parts (runner.js hwParts). wheel: at the wheel, both hands on it
const ARMS = ['upperarm01_', 'lowerarm01_', 'wrist_'];
const _hv = new THREE.Vector3();
// (C5.3, the owner on the live M09: Jenna's head and collar over the MEGA 7's roofline in the chase camera. A seated
// body's crown kept SEAT_ROOM further under its roof than C4.1's 5 cm (head bone + 20 cm: a big hairdo's top was 9 cm under
// the canopy's skin, and the clear canopy shows all of it): sat lower, up to 33 cm. ?seatroom=0: as C5.2)
const SEAT_MAX = 0.45;
// (C5.4: the most a seated body is lowered for its roof before it sits a little smaller instead (crownCheck); ?seatcap=0 as C5.3)
const dropCap = () => (/[?&]seatcap=0\b/.test(globalThis.location?.search || '') ? SEAT_MAX : 0.12);
const SEAT_ROOM = () => { try { const q = new URLSearchParams(globalThis.location?.search || '').get('seatroom'); return q == null ? 0.07 : Math.max(0, Math.min(0.15, +q || 0)); } catch { return 0.07; } };
// (how far a seated body's drawn crown stands over 'room' under its car's roof: > 0 = too high)
function drawnOver(obj, f, room) {
  obj.updateMatrixWorld(true); f.root.updateMatrixWorld(true);
  const v = new THREE.Vector3(); let top = null;
  f.root.traverse((o) => { if (!o.isSkinnedMesh || !o.visible || !o.geometry?.attributes?.position) return; const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 4000));
    for (let i = 0; i < P.count; i += st) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (!top || v.y > top.y) top = v.clone(); } });
  if (!top) return 0;
  const shown = (o) => { for (let q = o; q && q !== obj; q = q.parent) if (!q.visible || /^storyrun-/.test(q.name || '')) return false; return true; };
  // (a roof runs across the car: a surface over the crown counts only where one stands at about its height over the car's
  // middle too (a headrest or a door's trim under an open top does not))
  const ysAt = (x, z) => { const ys = [], pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
    obj.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || !shown(m) || m.material?.visible === false) return; const P = m.geometry?.attributes?.position, I = m.geometry?.index; if (!P) return; const n = I ? I.count : P.count; if (n > 3e6) return;
      for (let t = 0; t < n; t += 3) { const ia = I ? I.getX(t) : t, ib = I ? I.getX(t + 1) : t + 1, ic = I ? I.getX(t + 2) : t + 2;
        pa.fromBufferAttribute(P, ia).applyMatrix4(m.matrixWorld); pb.fromBufferAttribute(P, ib).applyMatrix4(m.matrixWorld); pc.fromBufferAttribute(P, ic).applyMatrix4(m.matrixWorld);
        if (Math.max(pa.x, pb.x, pc.x) < x || Math.min(pa.x, pb.x, pc.x) > x || Math.max(pa.z, pb.z, pc.z) < z || Math.min(pa.z, pb.z, pc.z) > z) continue;
        const d0 = (pb.z - pc.z) * (pa.x - pc.x) + (pc.x - pb.x) * (pa.z - pc.z); if (Math.abs(d0) < 1e-10) continue;
        const l1 = ((pb.z - pc.z) * (x - pc.x) + (pc.x - pb.x) * (z - pc.z)) / d0, l2 = ((pc.z - pa.z) * (x - pc.x) + (pa.x - pc.x) * (z - pc.z)) / d0, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue;
        ys.push(l1 * pa.y + l2 * pb.y + l3 * pc.y); } });
    return ys; };
  const loc = obj.worldToLocal(top.clone()), mid = obj.localToWorld(new THREE.Vector3(0, loc.y, loc.z));
  const here = ysAt(top.x, top.z).filter((y) => y > top.y - 0.3 && y < top.y + 1.2), centre = ysAt(mid.x, mid.z);
  const roofs = here.filter((y) => centre.some((c) => Math.abs(c - y) < 0.1));
  const roofY = roofs.length ? Math.max(...roofs) : null;
  return roofY == null ? 0 : top.y - (roofY - room);
}
export async function seatIn(R, obj, who, mark, heading = 0, wheel = false) {
  if (!who || !R.cast?.spawn) return null;
  // (the hero as the cast's double of him: the cast's spawn refuses the hero's own name)
  let f = null; try { f = who === R.heroName ? await R.cast.double?.(who) : await R.cast.spawn(who, { x: obj.position.x, z: obj.position.z, heading, seat: true }); } catch (e) { console.warn('[robotaxi] seat', who, e); }
  if (!f?.root) return null;
  snapStand(f); // (its standing pose kept for when it gets out: cast.js standUp)
  obj.add(f.root); f.root.rotation.set(0, 0, 0); f.root.position.set(0, 0, 0); f.heading = 0;
  if (!(f.play?.('sit'))) try { const nat = f.native; if (nat?.rig && (nat.clips || []).includes('sit')) nat.rig.set([[0, 'sit']]); } catch {}
  f.mixer?.update?.(0.016); f.root.updateMatrixWorld(true);
  const hip = f.bones?.root || f.bones?.pelvis || null;
  if (hip) { obj.worldToLocal(hip.getWorldPosition(_hv)); f.root.position.set(mark[0] - _hv.x, mark[1] - _hv.y, mark[2] - _hv.z); }
  else f.root.position.set(mark[0], mark[1] - 0.95, mark[2]);
  // (C4.1, the owner: heads out of the coupe's roof on the rides. Dan's sitting clip leans the body forward over its hips:
  // the head 20 cm ahead of the hip, under the windshield's header and out past the roof's front edge. Sat back into the
  // seat about the hip until the head is over it, as a driver sits: at most 0.3 rad)
  try {
    const hb = f.bones?.head, pb = f.bones?.root || f.bones?.pelvis;
    if (hb && pb) { obj.updateMatrixWorld(true); f.root.updateMatrixWorld(true);
      const H = obj.worldToLocal(hb.getWorldPosition(new THREE.Vector3())), P = obj.worldToLocal(pb.getWorldPosition(new THREE.Vector3()));
      const lean = Math.atan2(H.z - P.z, H.y - P.y);
      if (lean > 0.08) { const a = -Math.min(0.3, lean - 0.04), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
        f.root.position.sub(P).applyQuaternion(q).add(P); f.root.quaternion.premultiply(q); f.seatLean = a; } }
  } catch {}
  // (under the roof: the head's top kept 5 cm under the car's own roof over the seat, the body lowered at most 25 cm)
  try {
    obj.updateMatrixWorld(true); f.root.updateMatrixWorld(true);
    const head = f.bones?.head; if (head) {
      const hp = head.getWorldPosition(new THREE.Vector3()), top = hp.y + 0.2 + SEAT_ROOM(), up = new THREE.Vector3(0, 1, 0).transformDirection(obj.matrixWorld);
      const hits = [];
      obj.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.visible) { let p = o, people = false; while (p && p !== obj) { if (/^storyrun-/.test(p.name)) people = true; p = p.parent; } if (!people) hits.push(o); } });
      // (C4.1, the owner: heads out through the coupe's roof on every ride. The ray up from inside met only the roof's back
      // faces, which a one-sided roof never returns: the roof is found from above as well, a ray down onto its outside)
      const rc = new THREE.Raycaster(hp.clone().addScaledVector(up, -0.3), up, 0, 1.2);
      let h = rc.intersectObjects(hits, false).find((x) => x.point.y > hp.y - 0.05);
      if (!h) { const dn = new THREE.Raycaster(hp.clone().addScaledVector(up, 1.0), up.clone().negate(), 0, 1.05); const d = dn.intersectObjects(hits, false).find((x) => x.point.y > hp.y - 0.05); if (d) h = { point: d.point.clone().addScaledVector(up, -0.03) }; }
      // (and a car whose shell no ray returns (a sheet coupe's merged body): its own top, less the roof's thickness)
      if (!h) { const bx = new THREE.Box3(); for (const o of hits) bx.expandByObject(o); if (Number.isFinite(bx.max.y) && bx.max.y > hp.y - 0.05 && bx.max.y < hp.y + 1.2) h = { point: new THREE.Vector3(hp.x, bx.max.y - 0.07, hp.z) }; }
      if (h) { const over = top - (h.point.y - 0.05); if (over > 0) { f.seatDrop = Math.min(SEAT_ROOM() ? 0.33 : 0.25, dropCap(), over); f.root.position.y -= f.seatDrop; f.root.userData.seatDrop = f.seatDrop; } }
      // (C4.2, the owner again: "heads sticking out" of Doug's coupe on the Tenderloin patrol. Leaned back its 0.3 and
      // lowered, the head was still under the windshield's slope ahead of the roof (the crown 15 cm through the glass): the
      // seat's mark sits forward of the roof in that car. Checked once more where the head now is, the roof above it found
      // from above; still through it, the body slid back along the car (up to 15 cm) and down (up to 10 cm more) until clear)
      const crownOver = () => { obj.updateMatrixWorld(true); f.root.updateMatrixWorld(true); const q = head.getWorldPosition(new THREE.Vector3());
        const d = new THREE.Raycaster(q.clone().addScaledVector(up, 1.2), up.clone().negate(), 0, 1.25).intersectObjects(hits, false).find((x) => x.point.y > q.y - 0.05);
        return d ? q.y + 0.2 + SEAT_ROOM() - (d.point.y - 0.05) : 0; };
      const back = new THREE.Vector3(0, 0, -1).applyQuaternion(f.root.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(obj.getWorldQuaternion(new THREE.Quaternion())));
      let slid = 0, sunk = 0, over2 = crownOver();
      while (over2 > 0.005 && slid < 0.15) { f.root.position.addScaledVector(back, 0.03); slid += 0.03; over2 = crownOver(); }
      if (over2 > 0.005) { sunk = Math.min(0.1, Math.max(0, dropCap() - (f.seatDrop || 0)), over2); f.root.position.y -= sunk; f.seatDrop = (f.seatDrop || 0) + sunk; f.root.userData.seatDrop = f.seatDrop; }
      if (slid || sunk) f.seatBack = slid;
    }
  } catch {}
  // (C5.3, the coordinator's class: the checks above read the head BONE and a ray; a story car's model takes no rays and a
  // scanned head or a hairdo stands taller than the bone: Det. Doug's crown 22 cm through his black coupe's roof on M03's
  // drive. Last, the body as DRAWN: its highest point against the car's own roof straight over it (the car's triangles
  // there, its skin the highest of them), sat lower until it is SEAT_ROOM + 5 cm under it, up to 33 cm in all)
  // (and again as it settles in (the sitting clip and the car's own placing move it after this): at 0.6, 2 and 5 s, while
  // it is still in this seat; lowered at most SEAT_MAX in all)
  // (C5.4: a body lowered for its roof goes through the car's floor past DROP_CAP (Jenna at the MEGA 7's wheel: her seat and
  // coat under the sill, the owner's 'M09 white blob'). Past it, the rest is taken by sitting a little smaller about the
  // hips (at most 12 %, inside a car, never seen as a size): the crown comes under the roof and the seat stays on the floor.
  // ?seatcap=0: as C5.3)
  const DROP_CAP = dropCap();
  const crownCheck = (tag) => { try { if (SEAT_ROOM() <= 0 || f.root.parent !== obj) return; const over = drawnOver(obj, f, tag === 'seated' ? 0.05 + SEAT_ROOM() : 0.03); if (over > 0.005) { const dy = Math.min(Math.max(0, DROP_CAP - (f.seatDrop || 0)), over); if (dy > 0) { f.root.position.y -= dy; f.seatDrop = (f.seatDrop || 0) + dy; f.root.userData.seatDrop = f.seatDrop; try { tuck(f.root, true); } catch {} console.info(`[seat] ${who}: drawn crown ${(over * 100).toFixed(1)} cm too high (${tag}), sat ${(dy * 100).toFixed(1)} cm lower`); }
      const rest = over - dy; if (rest > 0.005) { const hipY = (f.bones?.root || f.bones?.pelvis)?.getWorldPosition(new THREE.Vector3()).y ?? f.root.getWorldPosition(new THREE.Vector3()).y, h = Math.max(0.5, (f.root.userData.crownY ?? (hipY + 0.85)) - hipY); const s0 = f.root.scale.x, k = Math.max(0.88 / (f.root.userData.seatScale0 || s0) * s0, s0 * (1 - rest / h)) / s0; if (f.root.userData.seatScale0 == null) f.root.userData.seatScale0 = s0; const hb = f.bones?.root || f.bones?.pelvis, h0 = hb ? hb.getWorldPosition(new THREE.Vector3()).y : null; f.root.scale.multiplyScalar(k); if (hb) { f.root.updateMatrixWorld(true); f.root.position.y += h0 - hb.getWorldPosition(new THREE.Vector3()).y; } console.info(`[seat] ${who}: crown still ${(rest * 100).toFixed(1)} cm high, sat at ${(f.root.scale.x / f.root.userData.seatScale0 * 100).toFixed(0)} % size`); } } } catch (e) { console.warn('[robotaxi] seat crown', e); } };
  crownCheck('seated'); for (const ms of [600, 2000, 5000]) setTimeout(() => crownCheck(ms + ' ms'), ms);
  f.root.visible = true; f.who = who;
  // (its feet tucked away while it sits: tuck.js)
  try { tuck(f.root, true); } catch {}
  // (at the wheel: both hands on it, ten and two, over the sitting clip)
  if (wheel) { const B = f.bones, L = new THREE.Vector3(), Rr = new THREE.Vector3(), pl = new THREE.Vector3(), pr = new THREE.Vector3();
    f.post = () => { if (!B?.upperarm01_L || !f.root.parent) return; const o = f.root.parent; o.updateMatrixWorld(true);
      const wy = mark[1] - (f.seatDrop || 0) + 0.37, wz = mark[2] + 0.5;
      o.localToWorld(L.set(mark[0] + 0.17, wy, wz)); o.localToWorld(Rr.set(mark[0] - 0.17, wy, wz));
      o.localToWorld(pl.set(mark[0] + 0.45, mark[1] - 0.05, mark[2] + 0.05)); o.localToWorld(pr.set(mark[0] - 0.45, mark[1] - 0.05, mark[2] + 0.05));
      const up = new THREE.Vector3(0, 0.95, 0.3).transformDirection(o.matrixWorld), fw = new THREE.Vector3(0, -0.2, 1).transformDirection(o.matrixWorld);
      try { armTo(B, 'L', L, pl, 1, ARMS); armTo(B, 'R', Rr, pr, 1, ARMS); orientHand(B, 'L', up, fw); orientHand(B, 'R', up, fw); } catch {} }; }
  // (C4.7, the owner 5 Dec: "goon squad has no hands". A passenger kept the sitting clip's arms, hanging straight down at
  // her sides into the seat: the forearms ended in the cushion, the sleeves read as stumps. Each passenger but Jake (his
  // own ride poses) rests both hands on the thighs, palms down, the elbows a little out; a later post (a gun, a wave)
  // chains over it)
  else if (who !== R.heroName) { const B = f.bones, L = new THREE.Vector3(), Rr = new THREE.Vector3(), pl = new THREE.Vector3(), pr = new THREE.Vector3();
    f.post = () => { if (!B?.upperarm01_L || !f.root.parent) return; const o = f.root.parent; o.updateMatrixWorld(true);
      const ly = mark[1] - (f.seatDrop || 0) + (f.seatLift || 0) + 0.1, lz = mark[2] - (f.seatBack || 0) + 0.3;
      o.localToWorld(L.set(mark[0] + 0.13, ly, lz)); o.localToWorld(Rr.set(mark[0] - 0.13, ly, lz));
      o.localToWorld(pl.set(mark[0] + 0.4, ly + 0.05, mark[2] - 0.1)); o.localToWorld(pr.set(mark[0] - 0.4, ly + 0.05, mark[2] - 0.1));
      const up = new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld), fw = new THREE.Vector3(0, -0.35, 1).transformDirection(o.matrixWorld);
      try { armTo(B, 'L', L, pl, 1, ARMS); armTo(B, 'R', Rr, pr, 1, ARMS); orientHand(B, 'L', up, fw); orientHand(B, 'R', up, fw); } catch {} }; }
  return f;
}
// (C3.4: a body the story already stood up in the street (taken out of the car: cast.js spawn) is not the car's to put away:
// the parked car leaving later hid Mandi mid-scene at M09's florist)
export function unseatFrom(R, f) { if (!f) return; if (f.root?.parent?.isScene && f.root.visible && !f.root.userData.seatedIn) return; try { tuck(f.root, false); } catch {} if (f.root.userData.seatScale0 != null) { f.root.scale.setScalar(f.root.userData.seatScale0); delete f.root.userData.seatScale0; } f.seatDrop = 0; f.root.userData.seatDrop = 0; try { f.post = null; R.app.scene.attach(f.root); f.root.rotation.x = 0; f.root.rotation.z = 0; try { standUp(f); } catch {} /* (and its seated pose let go: cast.js standUp) */ /* (C3.4: a rider let go stands upright: the seat's recline and the car's pitch were kept, Mandi stood tilted at M09's florist) */ if (f.who === R.heroName) f.root.visible = false; else R.cast.hide?.(f.who); } catch {} }

// ---------------------------------------------------------------------------------------- the empty car drives off --
// the car left at the kerb by a ride (W.hwTaxi: { obj, lamps, half }) drives off empty (Mission 02: he ends the trip from
// his phone); a police car with its driver still in it the same way (hw-drive.js, after a ride as Doug)
export async function dismissTaxi(R, d = {}, t, { toast = true } = {}) {
  const { W, app } = R, C = W.hwTaxi; if (!C) return;
  const { createDriver } = await import('../mission/m2-drive.js');
  const h = C.obj.rotation.y, p = C.obj.position, ahead = { x: p.x + Math.sin(h) * 140, z: p.z + Math.cos(h) * 140 };
  if (toast) { R.phone?.toast(`${BRAND} · trip ended`, 2.5); try { createRideAudio().cue('chime'); } catch {} }
  const path = simplifyPath(R.routeOf ? R.routeOf([{ x: p.x, z: p.z, heading: h }, ahead]) : [[p.x, p.z], [ahead.x, ahead.z]]);
  const D = createDriver(W, { obj: C.obj, path, halfW: C.half || 1, halfL: 2.3 }); D.place(0);
  let last = R.now(); const t0 = R.now();
  C.gone = true; if (C.lamps) C.lamps.L.visible = C.lamps.R.visible = false;
  const go = () => new Promise((res) => { const f = () => { const tt = R.now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt; D.step(dt, lawSpeed({ v: D.v, left: D.length - D.s })); try { C.hotel?.update?.(dt, D.v); } catch {} if (D.done || tt - t0 > 25000) { C.drop?.(); app.scene.remove(C.obj); if (W.hwTaxi === C) W.hwTaxi = null; res(); } else requestAnimationFrame(f); }; f(); });
  if (d.wait) await go(); else go();
}
