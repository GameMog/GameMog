// Mog City story runner: THE WOMEN'S ENTRANCE (a pack's `kastell` step; Goonstown C4, the lead: "the black G-Wagon Kastell
// rolling out of the yard's dark, headlights on, the three women in their look seen through the glass and in the
// headlights, one beat each on their lines, then the car leaves"). Two calls around the scene that speaks their lines:
//   { type: 'kastell', id, crew: ['w1', 'w2', 'w3'], at: { rel: 'player', fwd: 13, right: 3.2 } }
//       the Kastell parked in the dark ahead (nose to Jake), its headlamps on, the crew seated (Whiteout at the wheel,
//       Rocky beside her, Stitch behind), the glass out so the lens sees them, a cool cabin light on each face; it eases
//       forward a few metres out of the dark while the scene starts. The scene's shots frame each woman (`on: <her>`)
//   { type: 'kastell', id, leave: true }   it pulls away past Jake and is gone; the crew let go
// Fail-soft: no car, no crew, the scene still plays as written.
import * as THREE from 'three/webgpu';
import { seatsOf, seatIn, unseatFrom } from './robotaxi.js';
import { unglass } from './rampage.js';

const SEATS = ['driver', 'passenger', 'rearR', 'rearL'], LIFT = 0.18;
export async function runKastell(R, d = {}, t) {
  const W = R.W, st = (W.act2 ||= {});
  if (d.leave) return leave(R, st, d, t);
  if (st.debutCar) await leave(R, st, { secs: 0 }, t);
  const crew = (d.crew || ['Whiteout', 'Rocky', 'Stitch']).map((w) => R.castName(w) || w);
  let T = null; try { T = await R.towCar({ car: 'hotel/kastell' }); } catch (e) { console.warn('[kastell] car', e); }
  if (!T?.obj) return { car: false };
  const e = R.cm.getActiveEntity(), h0 = e.heading, a = d.at || {}, fwd = a.fwd ?? 13, right = a.right ?? 3.2;
  const x = e.position.x - Math.cos(h0) * right + Math.sin(h0) * fwd, z = e.position.z + Math.sin(h0) * right + Math.cos(h0) * fwd;
  const h = h0 + Math.PI; // (nose to Jake)
  const g = T.obj; g.position.set(x, R.cm.getGroundHeight(x, z, 'car'), z); g.rotation.set(0, h, 0); g.name = 'wagmi-kastell-debut';
  try { unglass(g); } catch {}
  // (C4.1: the glass barely there, its sheen low, so the painted faces read through it and not the sky's reflection)
  g.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material || [])) if (m && m.transparent && m.depthWrite === false && m.opacity <= 0.42) { m.opacity = 0.1; m.envMapIntensity = 0.15; m.roughness = Math.max(m.roughness ?? 0, 0.35); } });
  R.app.scene.add(g);
  // the headlamps: two warm-white beams down the yard at Jake, and the lamps' own glow
  const lamps = [];
  for (const s of [-1, 1]) {
    const L = new THREE.SpotLight('#FFF4E2', 60, 34, 0.42, 0.55, 1.6); L.position.set(s * 0.72, 0.85, (T.nose || 2.3) + 0.05); L.target.position.set(s * 0.5, 0.2, 18); L.castShadow = false;
    g.add(L, L.target); lamps.push(L);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: '#FFF8EC' })); bulb.position.set(s * 0.72, 0.85, (T.nose || 2.3) + 0.02); g.add(bulb); lamps.push(bulb);
  }
  // the crew, seated; a cool key on each face from the dash (so the paint reads through the dark)
  const marks = T.seats || {}, figs = [];
  for (let i = 0; i < crew.length; i++) {
    const seat = SEATS[i], mark = marks[seat] || (seat === 'rearR' ? marks.rear || marks.passenger : null); if (!mark) continue;
    const f = await seatIn(R, g, crew[i], mark, 0, seat === 'driver').catch(() => null); if (!f) continue;
    // (her heading the car's, so a lens 'in front of her' is out through the windshield, not behind her head)
    f.heading = h; figs.push(f);
    // (C4.1: sat up in the seat: the seat marks put her head bone ~1.3 m off the road, under the Kastell's sill line,
    // a child's height behind the glass; 18 cm up puts her eyes in the windshield, the head still clear of the roof)
    f.root.position.y += LIFT; f.seatLift = LIFT;
    const k = new THREE.PointLight("#D6E2FF", 0.2, 1.0, 2); k.position.set(mark[0], mark[1] + LIFT + 0.42, mark[2] + 0.55); // (a cool dash practical, just below and in front of her face)
    g.add(k); lamps.push(k);
  }
  // out of the dark: it eases forward ~5 m over 3.5 s
  const t0 = performance.now(), p0 = g.position.clone(), dir = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
  let raf = 0; const roll = () => { const u = Math.min(1, (performance.now() - t0) / 3500), e2 = u * u * (3 - 2 * u); g.position.copy(p0).addScaledVector(dir, 5 * e2); g.position.y = R.cm.getGroundHeight(g.position.x, g.position.z, 'car'); if (u < 1) raf = requestAnimationFrame(roll); };
  raf = requestAnimationFrame(roll);
  st.debutCar = { g, figs, lamps, raf, dir, crew };
  // THE HERO SHOT: the Kastell head-on from low in the yard, rolling out of the dark at the lens, its lamps blazing, the
  // three painted faces behind the windshield; held ~2.6 s (world lenses: the stop it rolls to, 9 m ahead of it)
  if (d.hero !== false && R.shots) {
    const pf = p0.clone().addScaledVector(dir, 5), sx = Math.cos(h), sz = -Math.sin(h), gy = R.cm.getGroundHeight(pf.x, pf.z, 'person');
    // (between the car and the people stood round Jake: 5.5 m off its nose, low, a wide lens; it rolls into the frame)
    // (it rolls at the lens: from ~8 m to ~3 m off its nose over the shot; the faces behind the glass keyed up for it)
    // (C4.1, the owner: the faces must GLOW behind the dark windshield and the shot hold: from eye height ~10 m off the
    // stop, a long lens on the windshield, a slow push as it rolls up and settles; the grille below the frame's centre)
    const cam = [p0.x + dir.x * 10.6 - sx * 0.25, gy + 2.05, p0.z + dir.z * 10.6 - sz * 0.25], to = [p0.x + dir.x * 10.1 - sx * 0.2, gy + 2.0, p0.z + dir.z * 10.1 - sz * 0.2];
    const look = [pf.x + dir.x * 0.35, gy + 1.5, pf.z + dir.z * 0.35]; // (the windshield, not the grille: the faces are the picture)
    const keys = lamps.filter((L) => L.isPointLight); for (const L of keys) { L.intensity = 0.5; L.distance = 1.05; } // (the signature image: the white faces GLOW behind the dark glass)
    try { await R.shots([{ id: 'kastell-hero', keep: true, dur: 3.4, cam, to, look, lookTo: look, fov: 30 }], t); } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[kastell] hero', e); }
    for (const L of keys) L.intensity = 0.2;
  }
  R.M?.()?.log?.push(['kastell', 'arrive', figs.length]);
  return { car: true, crew: figs.length };
}

async function leave(R, st, d, t) {
  const C = st.debutCar; if (!C) return { car: false };
  cancelAnimationFrame(C.raf);
  const secs = d.secs ?? 4, g = C.g;
  if (secs > 0) {
    // (it pulls away past Jake: forward, a slight turn off his line, faster and faster)
    const t0 = performance.now(), p0 = g.position.clone(), h0 = g.rotation.y;
    await new Promise((res) => { const go = () => { const u = Math.min(1, (performance.now() - t0) / (secs * 1000)), s = 40 * u * u; const hh = h0 + 0.35 * u;
      g.rotation.y = hh; g.position.set(p0.x + Math.sin(h0 + 0.17 * u) * s, 0, p0.z + Math.cos(h0 + 0.17 * u) * s); g.position.y = R.cm.getGroundHeight(g.position.x, g.position.z, 'car');
      if (u < 1) requestAnimationFrame(go); else res(); }; requestAnimationFrame(go); });
  }
  for (const f of C.figs) try { unseatFrom(R, f); } catch {}
  for (const n of C.crew) try { R.cast.hide?.(n); } catch {}
  g.removeFromParent();
  st.debutCar = null;
  R.M?.()?.log?.push(['kastell', 'leave']);
  return { car: false };
}
