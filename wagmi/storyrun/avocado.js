// Mog City story runner: the women's CALLING CARD (Goonstown Act II): ONE PERFECT AVOCADO (Dana's grocery running joke,
// planted in M01's grocery call, paid off in M14) left at every stop of the goose chase, on a small white plate, set
// out like a place setting. The player learns to dread it: its REVEAL is a short beat, the lens pushed
// in on it and held (act2-rules.js cardShots), a low swell under it (made here, no file), the street held meanwhile.
//   buildAvocado(THREE) -> Group (its base at y 0)
//   runCard(R, { at: place | [x, z], on: 'kerb' | 'hood' | 'ground', y, reveal: true, out }, t) -> { at, revealed }
// A `card` step of a pack, or the goose chase's own at each stop (goosechase.js).
import * as THREE from 'three/webgpu';
import { cardShots } from './act2-rules.js';

let skinTex = null, bumpTex = null;
// (the skin: a real Hass avocado's, near black-green with a purple cast, pebbled all over; its bump a separate grey map of the
// same pebbles, so the clearcoat's highlight breaks up across them)
function pebble() {
  if (skinTex) return [skinTex, bumpTex];
  const N = 512, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = N;
  const x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#18200F'; x.fillRect(0, 0, N, N); y.fillStyle = '#606060'; y.fillRect(0, 0, N, N);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const px = rnd() * N, py = rnd() * N, r = 1.2 + rnd() * 3.4, l = 7 + rnd() * 12;
    x.fillStyle = `hsl(${72 + rnd() * 30}, ${22 + rnd() * 20}%, ${l}%)`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    const gr = y.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(255,255,255,${0.5 + rnd() * 0.4})`); gr.addColorStop(1, 'rgba(96,96,96,0)');
    y.fillStyle = gr; y.beginPath(); y.arc(px, py, r, 0, 7); y.fill();
  }
  // (a faint purple-black ripening blush, in patches)
  for (let i = 0; i < 40; i++) { const px = rnd() * N, py = rnd() * N, r = 20 + rnd() * 50, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(30,14,26,0.35)'); g.addColorStop(1, 'rgba(30,14,26,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  skinTex = new THREE.CanvasTexture(c); skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping; skinTex.userData.keep = true;
  bumpTex = new THREE.CanvasTexture(b); bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping; bumpTex.userData.keep = true;
  return [skinTex, bumpTex];
}
// (the note under it: a square of the hotel's cream stationery, folded once and stood on the plate leaning back, toward the
// lens, the women's words in a hand in black ink. Never a real hotel's mark)
function noteTex(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#E8E1CF'; x.fillRect(0, 0, 512, 320);
  x.strokeStyle = 'rgba(150,130,100,0.25)'; x.lineWidth = 2; x.strokeRect(14, 14, 484, 292);
  x.fillStyle = '#121212'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const words = String(text).split(/\n/), fs = words.length > 1 ? 54 : 60;
  x.font = `italic 600 ${fs}px "Snell Roundhand", "Segoe Script", "Brush Script MT", "Apple Chancery", cursive`;
  words.forEach((w, i) => { x.save(); x.translate(256, 160 + (i - (words.length - 1) / 2) * fs * 1.1); x.rotate(-0.04); x.fillText(w, 0, 0); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const NOTE = "You're late, Hotel.";
export function buildAvocado({ note = NOTE } = {}) {
  const g = new THREE.Group(); g.name = 'a2-avocado';
  // (a Hass avocado's shape, ~10 cm: a broad round bottom drawn up into a narrower shoulder toward the stem, a little
  // lopsided and lumpy, not a perfect egg; its local +z the side the lens comes from)
  const R0 = 0.034, geo = new THREE.SphereGeometry(R0, 64, 48), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = (y / R0 + 1) / 2;
    const k = (1 - 0.42 * Math.pow(Math.max(0, u - 0.3) / 0.7, 1.6)) * (1 + 0.04 * Math.sin(x * 160 + z * 90) * Math.sin(y * 120));
    P.setXYZ(i, x * k + 0.006 * u * u, y * 1.5 + R0 * 1.5, z * k * 0.94);
  }
  geo.computeVertexNormals();
  const [map, bump] = pebble();
  const body = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, color: '#6E7A5E', roughness: 0.5, metalness: 0, bumpMap: bump, bumpScale: 1.6, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.25, sheenColor: new THREE.Color('#3A4A26') }));
  body.castShadow = true; body.receiveShadow = true; body.rotation.z = 0.1; body.position.y = 0.002; g.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0048, 0.01, 10), new THREE.MeshStandardMaterial({ color: '#4A3820', roughness: 0.85 }));
  stem.position.set(0.006, 0.101, 0); stem.rotation.z = 0.12; g.add(stem);
  // (a white plate under it: the staging notes' "a slight sheen on a white plate")
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.012, 48), new THREE.MeshPhysicalMaterial({ color: '#C9C6BE', roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.12 }));
  plate.position.y = -0.006; plate.receiveShadow = true; plate.castShadow = true; g.add(plate);
  if (note) {
    // (the folded note on the plate in front of the avocado, leaning back toward it, readable from the low lens)
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.053), new THREE.MeshStandardMaterial({ map: noteTex(note), color: '#B8B2A6', roughness: 0.95, side: THREE.DoubleSide }));
    nm.position.set(0, 0.02, 0.098); nm.rotation.x = -0.9; nm.receiveShadow = true; nm.castShadow = true; nm.name = 'a2-note'; g.add(nm);
  }
  return g;
}

// (the beat's own light: a HARD WHITE KEY from above and to one side of the lens (a spot, a small shadow map, its pool just
// round the plate) and a COOL light behind, rimming the avocado's shoulder; both put in at 0 while the street loads and
// brought up for the reveal, out after it)
function beatLights(app, x, y, z, ox, oz) {
  const sx = -oz, sz = ox;
  const key = new THREE.SpotLight('#FFFFFF', 0, 3.2, 0.32, 0.25, 1.4);
  key.position.set(x + ox * 0.9 + sx * 0.55, y + 1.25, z + oz * 0.9 + sz * 0.55); key.target.position.set(x, y + 0.04, z);
  key.castShadow = false;
  const rim = new THREE.PointLight('#7FA6FF', 0, 0.9, 2); rim.position.set(x - ox * 0.3 - sx * 0.1, y + 0.3, z - oz * 0.3 - sz * 0.1);
  const G = new THREE.Group(); G.name = 'a2-card-lights'; G.add(key, key.target, rim); app.scene.add(G);
  return { G, up(k) { key.intensity = 7 * k; rim.intensity = 1.4 * k; }, off() { try { G.removeFromParent(); key.dispose?.(); key.shadow?.dispose?.(); } catch {} } };
}

// (a low swell for the dread: two detuned sines a fifth under, rising slowly, and one soft thump)
function dread(W, secs = 2.6) {
  const A = W.audio, ctx = A?.ctx; if (!ctx) return;
  const t = ctx.currentTime + 0.02, out = ctx.createGain(); out.gain.value = 0.0001; out.connect(A.bus?.sfx || ctx.destination);
  out.gain.exponentialRampToValueAtTime(0.16, t + secs * 0.7); out.gain.exponentialRampToValueAtTime(0.0001, t + secs + 0.8);
  for (const f of [55, 55.7, 82.4]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.03, t + secs); o.connect(out); o.start(t); o.stop(t + secs + 0.9); }
  const th = ctx.createOscillator(), tg = ctx.createGain(); th.type = 'sine'; th.frequency.setValueAtTime(70, t + secs * 0.72); th.frequency.exponentialRampToValueAtTime(38, t + secs * 0.72 + 0.25);
  tg.gain.setValueAtTime(0.0001, t); tg.gain.setValueAtTime(0.0001, t + secs * 0.72); tg.gain.exponentialRampToValueAtTime(0.35, t + secs * 0.72 + 0.01); tg.gain.exponentialRampToValueAtTime(0.0001, t + secs * 0.72 + 0.4);
  th.connect(tg); tg.connect(A.bus?.sfx || ctx.destination); th.start(t); th.stop(t + secs + 0.5);
}

/** the calling card at (x, z) (or a place), facing `out` (its outward direction, the lens's side); its reveal */
export async function runCard(R, d = {}, t) {
  const { W, app } = R, cm = app.controllerManager;
  let x, z;
  if (Array.isArray(d.at)) [x, z] = d.at;
  else if (d.at) { const p = R.placeOf(d.at); x = p.x; z = p.z; }
  else { const c = W.car, h = c.heading; x = c.position.x + Math.sin(h) * 4 - Math.cos(h) * 3.2; z = c.position.z + Math.cos(h) * 4 + Math.sin(h) * 3.2; }
  // (on the kerb's sidewalk where the street has one near: the pavement edge, not the traffic lane)
  if (d.on !== 'ground' && R.kerbMark) { const k = R.kerbMark(x, z, 30); if (k) { x = k.x; z = k.z; } }
  // (on the highest ground under the plate: a plate laid across a kerb's step had half of it sunk into the pavement)
  let gy = -Infinity; for (const [a, b] of [[0, 0], [0.13, 0], [-0.13, 0], [0, 0.13], [0, -0.13]]) { const h = cm.getGroundHeight(x + a, z + b, 'person'); if (Number.isFinite(h)) gy = Math.max(gy, h); }
  const y = (Number.isFinite(gy) ? gy : 0) + (d.y || 0);
  const g = buildAvocado({ note: d.note === false ? null : d.note || NOTE }); g.position.set(x, y, z); app.scene.add(g);
  W.act2 = W.act2 || {}; (W.act2.cards ||= []).push({ x: +x.toFixed(1), z: +z.toFixed(1), id: d.id || null });
  // (the lens comes from the street's side: toward the player's car)
  let ox = d.out?.[0], oz = d.out?.[1];
  if (ox == null) { const c = W.car.position, dx = c.x - x, dz = c.z - z, L = Math.hypot(dx, dz) || 1; ox = dx / L; oz = dz / L; }
  // (its note toward the lens: the group's +z out)
  g.rotation.y = Math.atan2(ox, oz);
  const L = d.reveal !== false ? beatLights(app, x, y, z, ox, oz) : null;
  try { app.renderer?.compileAsync?.(g, app.cameraSystem.camera, app.scene)?.catch?.(() => {}); } catch {}
  let revealed = false;
  // (the street round it loaded before the lens goes to it: a stop reached on a jump had black ground round the card)
  try { await Promise.race([W.world?.ensureLoaded?.(x, z, 80), new Promise((r) => setTimeout(r, 2500))]); } catch {}
  if (d.reveal !== false) {
    W.act2.cardBeat = 'on';
    const shots = cardShots([x, y, z], [ox, oz]).map((s) => ({ ...s, clear: false, port: { clear: false, aim: false } }));
    dread(W, shots.reduce((n, s) => n + s.dur, 0));
    // (the key comes up over the first half second of the push, as if a light had been turned on it)
    const t0 = performance.now(), ramp = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 500); L?.up(k); if (k >= 1) clearInterval(ramp); }, 30);
    try { await R.shots(shots, t); revealed = true; } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[card] reveal', e); }
    finally { clearInterval(ramp); L?.off(); }
    W.act2.cardBeat = 'done';
  }
  // (it stays where it was left; gone after a while, once he is away)
  setTimeout(() => { try { g.removeFromParent(); } catch {} }, d.keep ? 1e9 : 90000);
  return { at: [x, y, z], revealed };
}
