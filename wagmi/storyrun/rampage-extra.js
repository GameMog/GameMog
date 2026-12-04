// Mog City story runner: the Goonstown V2.2 rampage acts' PROPS and small screens, beside rampage-acts.js (which runs them):
//   - the M07.polk RECORD HUD (recordHud): a record dot in a progress ring, filling while he holds alongside the Kastell
//     and Mandi films; a phone shows the icon and the ring only (no text over the city), a desktop adds REC and seconds
//   - the paper TEMPORARY TAG taped in the Kastell's back window (tempPlate: what Mandi's clip shows, with the two masks)
//   - the CAR WASH on Polk (buildCarWash: STAGING-NOTES flag Y's fallback, a tunnel of brushes and foam over the lane the
//     Kastell takes, then the screen whited out by the foam: whiteOut)
//   - the MISSION BAY RAIL CROSSING (buildCrossing: flag Z's fallback, two crossing arms that come down with their red
//     lamps and bells, and a freight train of plain box cars sliding across the street: it fills the frame)
//   - Doug at the wheel of his own coupe with Jake beside him (seatDoug: hw-drive.js's ride with a driver, R4)
// Nothing lettered is a real brand: POLK AUTO SPA is invented, the box cars are plain.
import * as THREE from 'three/webgpu';
import { seatIn, unseatFrom } from './robotaxi.js';

const V = () => new THREE.Vector3();
const phoneNow = () => !!(window.NYC?.quality?.tier === 'phone' || window.NYC?.quality?.phone || document.body.classList.contains('touch-enabled'));

// ------------------------------------------------------------------------------------------------ the record HUD
const REC_CSS = `#a2-rec { position: fixed; top: 64px; left: 50%; transform: translateX(-50%); z-index: 26; display: flex; align-items: center; gap: 8px;
  padding: 6px 12px 6px 7px; border-radius: 22px; background: rgba(10,11,14,.46); color: #F3F1EA; font: 700 13px system-ui, sans-serif; letter-spacing: .08em;
  pointer-events: none; transition: opacity .25s; opacity: 0; }
#a2-rec.on { opacity: 1; } #a2-rec.phone { padding: 5px; top: 54px; }
#a2-rec svg { width: 30px; height: 30px; display: block; } #a2-rec .dot { fill: #E5484D; transition: opacity .2s; } #a2-rec.off .dot { opacity: .35; }
#a2-rec.rec .dot { animation: a2recblink 1s steps(2) infinite; } @keyframes a2recblink { 50% { opacity: .45; } }
#a2-rec .ring0 { fill: none; stroke: rgba(255,255,255,.22); stroke-width: 3; } #a2-rec .ring { fill: none; stroke: #F3F1EA; stroke-width: 3; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 50% 50%; }
#a2-rec.done .ring { stroke: #6FD08C; } #a2-rec small { font-weight: 600; opacity: .8; letter-spacing: .04em; }`;
export function recordHud() {
  if (!document.getElementById('a2-rec-css')) { const st = document.createElement('style'); st.id = 'a2-rec-css'; st.textContent = REC_CSS; document.head.appendChild(st); }
  let el = document.getElementById('a2-rec'); if (!el) { el = document.createElement('div'); el.id = 'a2-rec'; document.body.appendChild(el); }
  const C = 2 * Math.PI * 12;
  return {
    el,
    set({ k = 0, state = 'off', secs = 0, need = 8 } = {}) {
      const ph = phoneNow();
      el.className = `on ${state}${ph ? ' phone' : ''}`;
      el.innerHTML = `<svg viewBox="0 0 30 30"><circle class="ring0" cx="15" cy="15" r="12"/><circle class="ring" cx="15" cy="15" r="12" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - Math.max(0, Math.min(1, k)))).toFixed(2)}"/><circle class="dot" cx="15" cy="15" r="6"/></svg>`
        + (ph ? '' : `<span>REC</span><small>${Math.min(need, secs).toFixed(1)} / ${need} s</small>`);
      return { phone: ph, text: !ph };
    },
    hide() { el.className = ''; el.innerHTML = ''; },
  };
}

// ------------------------------------------------------------------------------------------------ the paper tag
/** a paper temporary tag taped inside the back window (the Kastell's local frame: its rear glass at -z) -> the mesh */
export function tempPlate(P) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#F4F1E6'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#2B2B2B'; x.font = '600 16px Arial'; x.textAlign = 'center';
  x.fillText('TEMPORARY OPERATING PERMIT', 128, 24); x.font = '700 44px "Courier New", monospace'; x.fillText('4D 1307', 128, 78);
  x.font = '500 14px Arial'; x.fillText('EXPIRES ____ / ____', 128, 108);
  // (tape at its corners)
  x.fillStyle = 'rgba(220,214,190,.8)'; for (const [tx, ty] of [[0, 0], [226, 0], [0, 110], [226, 110]]) x.fillRect(tx, ty, 30, 18);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, emissive: '#FFFFFF', emissiveMap: tx, emissiveIntensity: 0.18 }));
  m.name = 'a2-temp-plate';
  const hl = P.hl || 2.4, roof = P.roof || 1.9;
  m.position.set(-0.28, roof * 0.74, -hl + 0.12); m.rotation.y = Math.PI;
  P.group.add(m);
  return { mesh: m, dispose() { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); tx.dispose(); } };
}

// ------------------------------------------------------------------------------------------------ the car wash
/** an automatic car-wash tunnel over a lane (its local +z the way through): a shell open at both ends, its sign, rows of
 *  blue brushes that spin, a curtain of foam; update(dt) turns them */
export function buildCarWash({ name = 'POLK AUTO SPA', phone = false } = {}) {
  const g = new THREE.Group(); g.name = 'a2-carwash';
  const L = 14, Wd = 4.6, H = 3.6;
  const shell = new THREE.MeshStandardMaterial({ color: '#D9DCDF', roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, L), shell); w.position.set(sx * Wd / 2, H / 2, 0); w.castShadow = true; g.add(w); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.4, 0.25, L), shell); roof.position.set(0, H, 0); g.add(roof);
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#1C4E8A'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#F3F1EA'; x.font = '800 48px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 50);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Wd, 0.85), new THREE.MeshStandardMaterial({ map: tx, emissive: '#FFFFFF', emissiveMap: tx, emissiveIntensity: 0.55 }));
  sign.position.set(0, H + 0.6, -L / 2 - 0.02); sign.rotation.y = Math.PI; g.add(sign);
  const brushes = [], bm = new THREE.MeshStandardMaterial({ color: '#2F7DE1', roughness: 0.95 });
  const bg = new THREE.CylinderGeometry(0.55, 0.55, H - 0.5, phone ? 8 : 14, 1);
  for (const z of [-3.5, 1.5]) for (const sx of [-1, 1]) { const b = new THREE.Mesh(bg, bm); b.position.set(sx * (Wd / 2 - 0.75), (H - 0.5) / 2 + 0.1, z); g.add(b); brushes.push(b); }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, Wd - 0.6, phone ? 8 : 14), bm); top.rotation.z = Math.PI / 2; top.position.set(0, H - 0.75, -1); g.add(top); brushes.push(top);
  // (the foam: soft white blobs under the roof, instanced)
  const n = phone ? 40 : 110, foam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 7, 5), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, emissive: '#FFFFFF', emissiveIntensity: 0.12 }), n);
  const m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const s = 0.6 + Math.random() * 1.1; m4.compose(V().set((Math.random() - 0.5) * (Wd - 0.6), 1.2 + Math.random() * (H - 1.4), (Math.random() - 0.5) * (L - 4)), new THREE.Quaternion(), V().set(s, s * 0.8, s)); foam.setMatrixAt(i, m4); }
  foam.instanceMatrix.needsUpdate = true; g.add(foam);
  return {
    group: g, len: L,
    update(dt) { for (const [i, b] of brushes.entries()) b.rotation[i === brushes.length - 1 ? 'x' : 'y'] += dt * 6 * (i % 2 ? 1 : -1); },
    dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) { o.geometry.dispose?.(); } }); tx.dispose(); },
  };
}
/** the screen whited out (the foam on the windshield): up over `inS`, held `holdS`, down over `outS` -> a promise when held */
export function whiteOut({ inS = 0.5, holdS = 2.2, outS = 0.8 } = {}) {
  let el = document.getElementById('a2-white'); if (!el) { el = document.createElement('div'); el.id = 'a2-white'; Object.assign(el.style, { position: 'fixed', inset: '0', zIndex: 40, pointerEvents: 'none', opacity: '0', background: 'radial-gradient(ellipse at 50% 55%, #FFFFFF 0%, #F2F5F8 55%, #DDE6EE 100%)' }); document.body.appendChild(el); }
  el.style.transition = `opacity ${inS}s ease-in`; requestAnimationFrame(() => { el.style.opacity = '1'; });
  return {
    held: new Promise((r) => setTimeout(r, (inS + holdS) * 1000)),
    out() { el.style.transition = `opacity ${outS}s ease-out`; el.style.opacity = '0'; setTimeout(() => el.remove(), outS * 1000 + 100); },
  };
}

// ------------------------------------------------------------------------------------------------ the rail crossing
/** the rail crossing across a street (its local +x along the track, +z the street's way): two arms on posts with red
 *  lamps (down(k): 0 up .. 1 down), and a freight train of `cars` plain box cars and a locomotive that slides along +x
 *  at `speed` m/s from off one side (update(dt)); bells in WebAudio (bell(on)) */
export function buildCrossing({ cars = 9, speed = 9, halfStreet = 7, phone = false } = {}) {
  const g = new THREE.Group(); g.name = 'a2-crossing';
  const post = new THREE.MeshStandardMaterial({ color: '#E8E6DF', roughness: 0.5 }), black = new THREE.MeshStandardMaterial({ color: '#16171A', roughness: 0.6 });
  const lampM = new THREE.MeshStandardMaterial({ color: '#3A0A0A', emissive: '#FF2A1A', emissiveIntensity: 0 });
  const arms = [];
  for (const sz of [-1, 1]) {
    const px = sz * (halfStreet + 0.6), pz = sz * -3.2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.4, 8), post); p.position.set(px, 1.7, pz); g.add(p);
    const xb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.04), post); xb.position.set(px, 3.1, pz); xb.rotation.z = 0.6; g.add(xb);
    const xb2 = xb.clone(); xb2.rotation.z = -0.6; g.add(xb2);
    for (const dx of [-0.28, 0.28]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lampM); l.position.set(px + dx, 2.55, pz + sz * 0.1); g.add(l); }
    // (the arm: striped red and white, hinged at the post, out across the street's half)
    const hinge = new THREE.Group(); hinge.position.set(px, 1.05, pz); g.add(hinge);
    const len = halfStreet + 0.4, arm = new THREE.Group(); hinge.add(arm);
    for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(len / 6, 0.1, 0.06), i % 2 ? post : new THREE.MeshStandardMaterial({ color: '#C8231C', roughness: 0.5 })); seg.position.set(-sz * (len / 6) * (i + 0.5), 0, 0); arm.add(seg); }
    arms.push({ hinge, sz });
  }
  // (the rails: two steel lines across the street)
  const rail = new THREE.MeshStandardMaterial({ color: '#6E6A64', roughness: 0.35, metalness: 0.8 });
  for (const dz of [-0.72, 0.72]) { const r = new THREE.Mesh(new THREE.BoxGeometry(80, 0.08, 0.08), rail); r.position.set(0, 0.04, dz); g.add(r); }
  // (the train: a locomotive and box cars in muted freight colours, plain sides, nothing lettered)
  const train = new THREE.Group(); train.name = 'a2-train'; g.add(train);
  const cols = ['#6B3A2A', '#3D4A55', '#7A6A3A', '#4A3A30', '#5A2E2A', '#38464F', '#6E5E3E', '#4E3B34', '#5C3329'];
  const wheel = new THREE.MeshStandardMaterial({ color: '#1A1A1A', roughness: 0.7, metalness: 0.4 });
  const CL = 15.5, gap = 1.1;
  const loco = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(19, 3.4, 3.1), new THREE.MeshStandardMaterial({ color: '#2E3A44', roughness: 0.5, metalness: 0.3 })); b.position.y = 2.6; loco.add(b); const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 3.0), new THREE.MeshStandardMaterial({ color: '#D8B23A', roughness: 0.5 })); cab.position.set(7.6, 4.85, 0); loco.add(cab); const stripe = new THREE.Mesh(new THREE.BoxGeometry(19.05, 0.35, 3.15), new THREE.MeshStandardMaterial({ color: '#D8B23A', roughness: 0.5 })); stripe.position.y = 1.4; loco.add(stripe); }
  loco.position.x = 0; train.add(loco);
  let x0 = 19 / 2 + gap;
  for (let i = 0; i < cars; i++) {
    const car = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(CL, 3.6, 3.0), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.85, metalness: 0.15 }));
    body.position.y = 2.75; body.castShadow = true; car.add(body);
    if (!phone) for (let r = 0; r < 7; r++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 3.06), black); rib.position.set(-CL / 2 + 1 + r * (CL - 2) / 6, 2.75, 0); car.add(rib); }
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 3.08), new THREE.MeshStandardMaterial({ color: cols[(i + 3) % cols.length], roughness: 0.9 })); door.position.y = 2.6; car.add(door);
    car.position.x = -(x0 + CL / 2); x0 += CL + gap; train.add(car);
  }
  for (const c of train.children) for (const dx of [-0.36, 0.36]) for (const ex of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.2, 12), wheel); w.rotation.x = Math.PI / 2; w.position.set(ex * 5.5 + dx * 3, 0.5, ex * 0 + (dx > 0 ? 1.35 : -1.35)); c.add(w); }
  const trainLen = x0;
  train.visible = false;
  // (the bells: a two-tone ding, the crossing's, every 0.5 s while on)
  let ac = null, bellT = 0, belling = false, k = 0, kTo = 0;
  const ding = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime; for (const [f, d] of [[1180, 0], [1490, 0.004]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(0.0001, t + d); v.gain.exponentialRampToValueAtTime(0.09, t + d + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.45); o.connect(v).connect(ac.destination); o.start(t + d); o.stop(t + d + 0.5); } } catch {} };
  let tx = 0, running = false;
  return {
    group: g, trainLen,
    down(to = 1) { kTo = to; },
    bell(on) { belling = !!on; },
    run(fromX = -40) { train.visible = true; tx = fromX; running = true; train.position.x = tx; },
    // (where the train is: its locomotive's nose x, and its tail's)
    span: () => ({ nose: tx + 9.5, tail: tx - trainLen + 9.5 }),
    update(dt) {
      k += Math.max(-dt * 0.8, Math.min(dt * 0.8, kTo - k));
      for (const a of arms) a.hinge.rotation.z = a.sz * (1 - k) * (Math.PI / 2 - 0.05);
      // (the red lamps flash while the arms are down or the bells ring)
      const on = k > 0.02 || belling; lampM.emissiveIntensity = on ? (Math.floor(performance.now() / 500) % 2 ? 2.4 : 0.5) : 0;
      if (belling && (bellT -= dt) <= 0) { bellT = 0.5; ding(); }
      if (running) { tx += speed * dt; train.position.x = tx; }
    },
    dispose() { running = false; belling = false; g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose?.(); }); try { ac?.close?.(); } catch {} },
  };
}

// ------------------------------------------------------------------------------------------------ Doug at the wheel
/** R4 played as Doug (hw-drive.js's ride with a driver): Doug's body at the wheel of his worn coupe, Jake's double in the
 *  passenger seat, the hero's own seated body hidden -> undo() */
export async function seatDoug(R, { driver = 'Det. Doug' } = {}) {
  const car = R.W.car, rs = car.roadster, st = rs?.__worn, w = st?.rigs?.[st.id], hc = w?.hotel;
  if (!hc?.group) return null;
  const seats = {}; hc.group.updateMatrixWorld(true);
  for (const [k, o] of Object.entries(hc.seats || {})) if (o) { const v = o.getWorldPosition(V()); hc.group.worldToLocal(v); seats[k] = [v.x, v.y, v.z]; }
  const seated = [];
  const anchorV = rs.anchor ? rs.anchor.visible : null; if (rs.anchor) rs.anchor.visible = false;
  try {
    const a = await seatIn(R, hc.group, R.castName(driver) || driver, seats.driver || [0.38, 0.5, 0.02], 0, true); if (a) seated.push(a);
    const b = await seatIn(R, hc.group, R.heroName, seats.passenger || [-0.38, 0.5, 0.02]); if (b) seated.push(b);
  } catch (e) { console.warn('[rampage] doug seat', e); }
  return { figs: seated, undo() { for (const f of seated.splice(0)) try { unseatFrom(R, f); } catch {} if (rs.anchor && anchorV != null) rs.anchor.visible = anchorV; } };
}

// ------------------------------------------------------------------------------------------------ the cut-in's flag
/** W.cutin with its look: while a rampage's staged shots (or the register, a black beat) are up, the countdown chip is
 *  hidden (phone-hud.js hides it only under wg-cine, and a staged shot's last frames and its warm-up are not) */
export function cutOn(W, on) {
  W.cutin = !!on;
  if (!document.getElementById('a2-cut-css')) { const st = document.createElement('style'); st.id = 'a2-cut-css'; st.textContent = 'body.a2-cutin #hw-phone .chip { opacity: 0 !important; visibility: hidden !important; }'; document.head.appendChild(st); }
  document.body.classList.toggle('a2-cutin', !!on);
}
