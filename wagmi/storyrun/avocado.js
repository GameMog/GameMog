// Mog City story runner: the women's CALLING CARD (Goonstown Act II): ONE PERFECT AVOCADO (Dana's grocery running joke,
// planted in M01's grocery call, paid off in M14) left at every stop of the goose chase, on a small white plate, set
// out like a place setting. The player learns to dread it: its REVEAL is a short beat, the lens pushed
// in on it and held (act2-rules.js cardShots), a low swell under it (made here, no file), the street held meanwhile.
//   buildAvocado(THREE) -> Group (its base at y 0)
//   runCard(R, { at: place | [x, z], on: 'kerb' | 'hood' | 'ground', y, reveal: true, out }, t) -> { at, revealed }
// A `card` step of a pack, or the goose chase's own at each stop (goosechase.js).
import * as THREE from 'three/webgpu';
import { cardShots } from './act2-rules.js';

let skinTex = null;
function pebble() {
  if (skinTex) return skinTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#28361A'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const r = 0.6 + Math.random() * 2.2, l = 14 + Math.random() * 18; x.fillStyle = `hsl(${78 + Math.random() * 18}, ${32 + Math.random() * 18}%, ${l}%)`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, r, 0, 7); x.fill(); }
  skinTex = new THREE.CanvasTexture(c); skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping;
  return skinTex;
}
export function buildAvocado() {
  const g = new THREE.Group(); g.name = 'a2-avocado';
  // (an avocado's egg-and-pear shape: a sphere drawn up and narrowed toward the stem, glossy dark pebbled skin with a sheen)
  const geo = new THREE.SphereGeometry(0.036, 32, 24), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const u = (y / 0.036 + 1) / 2, k = 1 - 0.3 * Math.max(0, u - 0.35) / 0.65; P.setXYZ(i, x * k, y * 1.38 + 0.036 * 1.38, z * k); }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: pebble(), color: '#FFFFFF', roughness: 0.42, metalness: 0.0, bumpMap: pebble(), bumpScale: 0.8, clearcoat: 0.6, clearcoatRoughness: 0.35 }));
  body.castShadow = true; body.receiveShadow = true; body.rotation.z = 0.12; g.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.005, 0.012, 8), new THREE.MeshStandardMaterial({ color: '#5A4428', roughness: 0.8 }));
  stem.position.set(0.012, 0.1, 0); g.add(stem);
  // (a white plate under it: the staging notes' "a slight sheen on a white plate")
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.012, 40), new THREE.MeshPhysicalMaterial({ color: '#F6F4EE', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
  plate.position.y = -0.006; plate.receiveShadow = true; plate.castShadow = true; g.add(plate);
  return g;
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
  const gy = cm.getGroundHeight(x, z, 'person'), y = (Number.isFinite(gy) ? gy : 0) + (d.y || 0);
  const g = buildAvocado(); g.position.set(x, y, z); g.rotation.y = Math.random() * 6.28; app.scene.add(g);
  try { app.renderer?.compileAsync?.(g, app.cameraSystem.camera, app.scene)?.catch?.(() => {}); } catch {}
  W.act2 = W.act2 || {}; (W.act2.cards ||= []).push({ x: +x.toFixed(1), z: +z.toFixed(1), id: d.id || null });
  // (the lens comes from the street's side: toward the player's car)
  let ox = d.out?.[0], oz = d.out?.[1];
  if (ox == null) { const c = W.car.position, dx = c.x - x, dz = c.z - z, L = Math.hypot(dx, dz) || 1; ox = dx / L; oz = dz / L; }
  let revealed = false;
  // (the street round it loaded before the lens goes to it: a stop reached on a jump had black ground round the card)
  try { await Promise.race([W.world?.ensureLoaded?.(x, z, 80), new Promise((r) => setTimeout(r, 2500))]); } catch {}
  if (d.reveal !== false) {
    W.act2.cardBeat = 'on';
    dread(W, 2.6);
    try { await R.shots(cardShots([x, y, z], [ox, oz]), t); revealed = true; } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[card] reveal', e); }
    W.act2.cardBeat = 'done';
  }
  // (it stays where it was left; gone after a while, once he is away)
  setTimeout(() => { try { g.removeFromParent(); } catch {} }, d.keep ? 1e9 : 90000);
  return { at: [x, y, z], revealed };
}
