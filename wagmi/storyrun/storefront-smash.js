// Mog City story runner: the rampage's DESTRUCTIBLES (Goonstown Story V2.1). R1's storefront, HALDEN & VANE JEWELERS (an
// invented name: no real brand) on Market St at Fourth: a shop front stood out on the sidewalk from the building line (so
// a car reversing through its window stays in front of the city's own wall), its display window a pane the Kastell goes
// through backwards, the lit cases inside with their jewellery trays (Duke loads them into the car), the door, the gold
// sign. The smash: the pane gone, its shards thrown and tumbling to the floor and the pavement (one instanced mesh, each a
// cheap ballistic body as the crash's flying parts are, parts.js), the crash's own glass bits and sparks (fx.js), a
// shatter heard (made here: noise, no file). And the PAPER BLIZZARD's particles (instanced sheets fluttering down,
// <= 2k on a phone) for R5's cash burst: createPaperBurst (a stub the ATM rip can use; R1 does not).
//   const F = buildStorefront(THREE, { name, sub, night })        F.group (x along the front, +z out to the street, y up)
//   placeStorefront(F, { x, z, out })                              its front at (x, z), facing out (radians, a heading)
//   F.smash(W, { at: [x, z] (world), dir: [dx, dz] (the blow's way), phone })   F.takeTray(i, toWorld, secs) -> done
//   F.window (the pane the car goes through: its middle in the front's frame), F.trays, F.update(dt), F.dispose()
//   findFrontage(W, { x, z, nx, nz }) -> { x, z, kerb, line } the building line and the kerb out from a road point
//   const B = createPaperBurst(W, { phone, color }) B.burst(x, y, z, vx, vz, n) B.update(dt) B.stats() B.dispose()
import * as THREE from 'three/webgpu';
import { world } from '../world/index.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// the sign: gold leaf on black, a thin gold rule round it; the trade under the name
function signTex(name, sub, neon = null) {
  const [c, x] = cv(1024, 160);
  x.fillStyle = '#0B0A09'; x.fillRect(0, 0, 1024, 160);
  x.strokeStyle = '#B08A3E'; x.lineWidth = 3; x.strokeRect(10, 10, 1004, 140);
  const g = x.createLinearGradient(0, 30, 0, 120); g.addColorStop(0, '#F3DFA2'); g.addColorStop(0.5, '#C9A24F'); g.addColorStop(1, '#8C6A2A');
  if (neon) { x.strokeStyle = neon; x.shadowColor = neon; x.shadowBlur = 18; }
  x.fillStyle = neon || g; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '600 74px Georgia, "Times New Roman", serif'; x.fillText(String(name).toUpperCase(), 512, 66, 960);
  x.font = '500 26px Georgia, "Times New Roman", serif'; x.fillStyle = '#C9A24F'; x.fillText(String(sub).toUpperCase().split('').join(' '), 512, 124, 900);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// the black velvet of a tray, a little nap
function velvetTex() {
  const [c, x] = cv(64, 64); x.fillStyle = '#0E0C10'; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '40,30,50' : '0,0,0'},0.25)`; x.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// (Act II's R2 drive-by: `neon` a sign's tube colour (Polk's magenta and teal at dusk) and the back wall's glow in it; `cases`
// false: a shop with no jeweller's cases, an empty lit floor behind the glass)
export function buildStorefront(THREE_, { name = 'Halden & Vane', sub = 'Jewelers', night = false, width = 10, depth = 2.4, neon = null, cases: withCases = true, pastDue = false } = {}) {
  const g = new THREE.Group(); g.name = 'rampage-storefront';
  const M = {
    stone: new THREE.MeshStandardMaterial({ color: '#2A2724', roughness: 0.62, metalness: 0.05 }),
    brass: new THREE.MeshStandardMaterial({ color: '#A8843C', roughness: 0.32, metalness: 0.85 }),
    floor: new THREE.MeshStandardMaterial({ color: '#D9D2C4', roughness: 0.25, metalness: 0.05 }),
    // (a neon shop's walls warm, the neon's colour only a cast in them: a flat slab of the tube's colour read as a block of paint)
    wall: new THREE.MeshStandardMaterial({ color: '#3B2E26', roughness: 0.8, emissive: neon ? new THREE.Color('#7A4A26').lerp(new THREE.Color(neon), 0.3) : '#7A4A26', emissiveIntensity: neon ? 0.42 : night ? 1.1 : 0.85 }),
    case: new THREE.MeshStandardMaterial({ color: '#15110E', roughness: 0.4, metalness: 0.2 }),
    caseTop: new THREE.MeshStandardMaterial({ color: '#C9D6DC', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }),
    caseLight: new THREE.MeshStandardMaterial({ color: '#FFF2D8', emissive: '#FFE8C0', emissiveIntensity: 3.2, roughness: 1 }),
    glow: new THREE.MeshStandardMaterial({ color: '#FFE3B0', emissive: '#FFD9A0', emissiveIntensity: 4.0, roughness: 1 }),
    // (flat glass: no transmission (a transmissive glass sends three's scene pass back mid-frame, director.js flatGlass))
    glass: new THREE.MeshStandardMaterial({ color: '#B9C7CE', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    velvet: new THREE.MeshStandardMaterial({ map: velvetTex(), roughness: 0.95 }),
    gold: new THREE.MeshStandardMaterial({ color: '#E2B85A', roughness: 0.22, metalness: 1.0, emissive: '#B07A20', emissiveIntensity: 0.9 }),
    gem: new THREE.MeshStandardMaterial({ color: '#EAF6FF', roughness: 0.02, metalness: 0.3, emissive: '#D8ECFF', emissiveIntensity: 2.2 }),
  };
  const box = (w, h, d, x, y, z, m, name) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = m !== M.glass; o.receiveShadow = true; if (name) o.name = name; g.add(o); return o; };
  const W = width, D = depth, H = 4.6;
  // the shop's shell: floor, back wall, side walls, ceiling, all set back behind the front (z 0 to -D)
  box(W, 0.06, D, 0, 0.03, -D / 2, M.floor); box(W, H, 0.1, 0, H / 2, -D, M.wall);
  for (const sx of [-1, 1]) box(0.1, H, D, sx * W / 2, H / 2, -D / 2, M.wall);
  box(W, 0.1, D, 0, H - 0.05, -D / 2, M.stone);
  // (the ceiling's warm strips: unlit, they glow)
  for (const z of [-0.6, -1.7]) box(W - 1, 0.04, 0.18, 0, H - 0.12, z, M.glow);
  // the front: pilasters, the stall riser under the windows, the transom, the sign band
  for (const x of [-W / 2 + 0.2, W / 2 - 0.2, 0.7, 2.1]) box(0.4, 3.4, 0.3, x, 1.7, 0.05, M.stone);
  box(W, 0.55, 0.32, 0, 0.275, 0.05, M.stone);
  box(W, 0.18, 0.34, 0, 3.32, 0.06, M.brass);
  box(W + 0.3, 1.2, 0.4, 0, 4.0, 0.08, M.stone);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.78, W * 0.78 * 160 / 1024), (() => { const t = signTex(name, sub, neon); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#FFFFFF', emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.3 }); })());
  sign.position.set(0, 4.0, 0.29); g.add(sign);
  // the windows: A (the big one, x -4.8..0.5: the pane the Kastell goes through), B beside the door
  const A = { x0: -W / 2 + 0.4, x1: 0.5 }, Bw = { x0: 2.3, x1: W / 2 - 0.4 }, y0 = 0.55, y1 = 3.23;
  const pane = (s) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(s.x1 - s.x0, y1 - y0), M.glass); p.position.set((s.x0 + s.x1) / 2, (y0 + y1) / 2, 0.06); p.renderOrder = 2; g.add(p); return p; };
  // (V2.2: at night a pane you can see (the street's light on it), so its going reads)
  if (night) { M.glass.opacity = 0.34; M.glass.emissive = new THREE.Color('#9FB6C4'); M.glass.emissiveIntensity = 0.12; }
  const paneA = pane(A), paneB = pane(Bw);
  // the door: a brass-framed glass door between the windows
  box(1.4, 2.7, 0.05, 1.4, 1.35 + 0.55, 0.02, M.glass); box(1.4, 0.08, 0.08, 1.4, 3.18, 0.04, M.brass);
  // the cases and their trays, behind window A (and one behind B)
  const trays = [], cases = [];
  const ring = new THREE.TorusGeometry(0.028, 0.008, 6, 14), stone = new THREE.IcosahedronGeometry(0.018, 0), chain = new THREE.TorusGeometry(0.05, 0.004, 4, 20);
  const caseAt = (x, z) => {
    const c = box(1.5, 0.95, 0.6, x, 0.5, z, M.case); cases.push(c);
    box(1.5, 0.3, 0.6, x, 1.12, z, M.caseTop);
    box(1.4, 0.02, 0.5, x, 1.26, z, M.caseLight); // (the case's own light under its glass lid)
    for (const tx of [-0.36, 0.36]) {
      const tg = new THREE.Group(); tg.name = 'rampage-tray'; tg.position.set(x + tx, 0.99, z); g.add(tg);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.42), M.velvet); tg.add(base);
      const items = [];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const kind = (i + j) % 3, m = new THREE.Mesh(kind === 0 ? ring : kind === 1 ? stone : chain, kind === 1 ? M.gem : M.gold);
        m.position.set(-0.22 + i * 0.145, 0.03, -0.13 + j * 0.13); if (kind !== 1) m.rotation.x = Math.PI / 2; tg.add(m); items.push(m);
      }
      trays.push({ g: tg, home: tg.position.clone(), taken: false });
    }
  };
  // (window A's middle is the car's way in: a 2.1 m body from x -3.1 to -1.0, its rear 1.5 m in. A case each side of it
  // and one behind it; Duke's trays are the near side's (the car's right) and the one behind)
  if (withCases) caseAt(-4.2, -Math.min(0.9, D - 0.55)); if (withCases) caseAt(0.0, -Math.min(0.9, D - 0.55)); if (withCases && D >= 2.3) caseAt(-2.05, -(D - 0.35)); if (withCases) caseAt(3.4, -Math.min(0.9, D - 0.55));
  g.updateMatrixWorld(true);
  // (the window's light spilling onto the pavement in front of it: a soft warm pool, unlit, additive (the grade's practicals)
  { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(128, 0, 8, 128, 0, 150); const hx = /^#[0-9a-f]{6}$/i.test(neon || '') ? neon.slice(1) : null, rgb = hx ? [0, 2, 4].map((i) => parseInt(hx.slice(i, i + 2), 16)).join(',') : null; gr.addColorStop(0, rgb ? `rgba(${rgb},0.8)` : 'rgba(255,200,130,0.85)'); gr.addColorStop(1, rgb ? `rgba(${rgb},0)` : 'rgba(255,170,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, 4.2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(-0.6, 0.03, 2.15); pool.renderOrder = 3; pool.name = 'rampage-spill'; g.add(pool); }
  // (V2.2 R2, Polk at dusk: REAL NEON. A tube round the sign and one along window A's head, an OPEN script in window B, all
  // bright enough for the grade's bloom; the spill on the pavement in the tube's colour; the PAST DUE notice taped inside
  // the door's glass (the screenplay's three shops))
  if (neon) {
    const tube = new THREE.MeshStandardMaterial({ color: neon, emissive: neon, emissiveIntensity: 7.5, roughness: 0.4 });
    const sw = W * 0.78 + 0.2, sh = W * 0.78 * 160 / 1024 + 0.2;
    for (const [w, h, x, y] of [[sw, 0.05, 0, 4.0 + sh / 2], [sw, 0.05, 0, 4.0 - sh / 2], [0.05, sh, -sw / 2, 4.0], [0.05, sh, sw / 2, 4.0]]) { const o = box(w, h, 0.05, x, y, 0.33, tube); o.castShadow = false; o.name = 'rampage-neon'; }
    { const o = box(A.x1 - A.x0 - 0.2, 0.045, 0.045, (A.x0 + A.x1) / 2, y1 - 0.12, -0.12, tube); o.castShadow = false; o.name = 'rampage-neon'; }
    const [c, x] = cv(256, 96); x.clearRect(0, 0, 256, 96); x.strokeStyle = neon; x.shadowColor = neon; x.shadowBlur = 14; x.lineWidth = 7; x.font = 'italic 700 60px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('Open', 128, 50); x.lineWidth = 3; x.strokeStyle = '#FFFFFF'; x.strokeText('Open', 128, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const open = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.49), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.2, 2.2, 2.2) }));
    open.position.set((Bw.x0 + Bw.x1) / 2, 2.2, -0.1); open.name = 'rampage-neon-open'; g.add(open);
  }
  if (pastDue) {
    const [c, x] = cv(128, 160); x.fillStyle = '#F4F1E8'; x.fillRect(0, 0, 128, 160); x.fillStyle = '#B3121B'; x.font = '900 30px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('PAST', 64, 42); x.fillText('DUE', 64, 76);
    x.fillStyle = '#333'; for (let i = 0; i < 6; i++) x.fillRect(16, 96 + i * 10, 96 - (i % 3) * 14, 3); x.fillStyle = 'rgba(200,190,150,0.55)'; x.fillRect(44, 0, 40, 9);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.425), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.35 }));
    note.position.set(1.4, 1.75, 0.0); note.name = 'rampage-pastdue'; g.add(note);
    // (and one in window A's corner, on the glass)
    const n2 = note.clone(); n2.position.set(A.x1 - 0.4, 2.6, 0.04); n2.rotation.z = 0.05; paneA.add(n2); n2.position.set(A.x1 - 0.4 - (A.x0 + A.x1) / 2, 2.6 - (y0 + y1) / 2, -0.02);
  }
  const F = { group: g, M, trays, cases, window: { x: (A.x0 + A.x1) / 2, w: A.x1 - A.x0, y0, y1 }, paneA, paneB, depth: D, width: W, smashed: false, shards: null, neon };
  // ---- the crack (V2.2): the first rounds star the pane (white web lines on it) a beat before it goes, at (lx, ly) in window A
  F.crack = (lx = null, ly = null) => {
    if (F.smashed || F.cracked) return; F.cracked = true;
    const [c, x] = cv(512, 384), cx = lx == null ? 256 : clamp((lx - A.x0) / (A.x1 - A.x0), 0.1, 0.9) * 512, cy = ly == null ? 200 : clamp(1 - (ly - y0) / (y1 - y0), 0.1, 0.9) * 384;
    x.clearRect(0, 0, 512, 384); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 2.2;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + rnd(-0.15, 0.15); let px = cx, py = cy; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { const r = rnd(30, 70); px += Math.cos(a + rnd(-0.3, 0.3)) * r; py += Math.sin(a + rnd(-0.3, 0.3)) * r; x.lineTo(px, py); } x.stroke(); }
    for (const r of [22, 48, 85]) { x.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2; const rr = r * rnd(0.8, 1.2); i ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(cx, cy, 6, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const web = new THREE.Mesh(new THREE.PlaneGeometry(A.x1 - A.x0, y1 - y0), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.6, 1.6, 1.6) }));
    web.position.set(0, 0, 0.01); web.renderOrder = 3; paneA.add(web); F.web = web;
  };
  // ---- the smash
  F.smash = (W3, { dir = [0, -1], phone = false, speed = 6 } = {}) => {
    if (F.smashed) return; F.smashed = true; paneA.visible = false;
    g.updateMatrixWorld(true);
    const n = phone ? 90 : 240, geo = new THREE.BufferGeometry();
    // (a shard: a thin sliver of a triangle)
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, 0, 0.11, 0.02, 0, 0, 0.16, 0, -0.09, 0, 0.004, 0.11, 0.02, 0.004, 0, 0.16, 0.004], 3)); geo.setIndex([0, 1, 2, 3, 5, 4]); geo.computeVertexNormals();
    // (V2.2: read on a lens in a second: bigger slivers that catch the street's light (a faint glow of their own at dusk))
    // (V2.2, glass not paper: clear and hard, a clearcoat and an iridescent edge catching the street's light; no transmission
    // (a transmissive glass sends WebGPU's scene pass back mid-frame), so clarity is its low opacity and its sharp specular)
    const mat = new THREE.MeshPhysicalMaterial({ color: '#E4F2F8', roughness: 0.02, metalness: 0.15, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, iridescence: 0.6, iridescenceIOR: 1.5, envMapIntensity: 2.2, emissive: '#9FC4D8', emissiveIntensity: night ? 0.12 : 0.04 });
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.name = 'rampage-shards'; W3.app.scene.add(im);
    const live = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
    const wd = new THREE.Vector3(dir[0], 0, dir[1]).normalize();
    for (let i = 0; i < n; i++) {
      const lx = rnd(A.x0, A.x1), ly = rnd(y0, y1); _p.set(lx, ly, 0.06).applyMatrix4(g.matrixWorld);
      // (most go the blow's way (in), a share out onto the pavement, all of them down)
      const out = Math.random() < 0.3 ? -1 : 1, sp = rnd(1.5, 4.5) * (0.6 + speed / 12);
      live.push({ x: _p.x, y: _p.y, z: _p.z, vx: wd.x * sp * out + rnd(-1.4, 1.4), vy: rnd(-0.5, 2.2), vz: wd.z * sp * out + rnd(-1.4, 1.4), rx: rnd(0, 6), ry: rnd(0, 6), rz: rnd(0, 6), w: rnd(-12, 12), s: rnd(0.45, 1.5), rest: false, gy: null });
    }
    const ground = (x, z) => { const y = W3.app.controllerManager.getGroundHeight?.(x, z, 'person'); return Number.isFinite(y) ? y : 0; };
    F.shards = { im, live, update(dt) {
      for (let i = 0; i < live.length; i++) {
        const s = live[i];
        if (!s.rest) {
          s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rx += s.w * dt; s.rz += s.w * 0.7 * dt;
          if (s.gy == null || (i + Math.floor(performance.now() / 200)) % 7 === 0) s.gy = ground(s.x, s.z);
          if (s.y < s.gy + 0.01) { s.y = s.gy + 0.01; if (Math.abs(s.vy) > 1.2) { s.vy *= -0.25; s.vx *= 0.5; s.vz *= 0.5; } else { s.rest = true; s.rx = Math.PI / 2; } }
        }
        _q.setFromEuler(_e.set(s.rx, s.ry, s.rz)); _m.compose(_p.set(s.x, s.y, s.z), _q, _s.setScalar(s.s)); im.setMatrixAt(i, _m);
      }
      im.instanceMatrix.needsUpdate = true;
    } };
    // (the crash's own glass and sparks at the blow, and the shatter heard)
    try {
      const c = new THREE.Vector3((A.x0 + A.x1) / 2, (y0 + y1) / 2, 0.06).applyMatrix4(g.matrixWorld);
      W3.crash?.fx?.bits?.(c.x, c.y, c.z, wd.x * 3, wd.z * 3, phone ? 30 : 90, 'glass');
      W3.crash?.fx?.bits?.(c.x, c.y - 0.8, c.z, -wd.x * 2, -wd.z * 2, phone ? 14 : 40, 'glass');
      W3.crash?.fx?.spark?.(c.x, 0.8, c.z, wd.x, wd.z, phone ? 10 : 30, 6);
    } catch {}
    shatter(W3);
  };
  // ---- a tray taken: lifted off its case and carried (an arc) to a point in the world (the car's open window), then gone
  F.takeTray = (i, to, secs = 0.55) => new Promise((res) => {
    const T = trays[i]; if (!T || T.taken) return res(false);
    T.taken = true; g.updateMatrixWorld(true);
    const from = T.g.getWorldPosition(new THREE.Vector3()), t0 = performance.now();
    g.remove(T.g); T.g.position.copy(from); T.g.rotation.y = g.rotation.y; W3ref.scene?.add(T.g);
    const step = () => {
      const u = clamp((performance.now() - t0) / (secs * 1000), 0, 1), e = u * u * (3 - 2 * u);
      const p = to(); T.g.position.set(from.x + (p.x - from.x) * e, from.y + (p.y - from.y) * e + Math.sin(u * Math.PI) * 0.35, from.z + (p.z - from.z) * e);
      T.g.rotation.z = Math.sin(u * Math.PI) * 0.3;
      if (u < 1) requestAnimationFrame(step); else { T.g.visible = false; res(true); }
    };
    requestAnimationFrame(step);
  });
  const W3ref = { scene: null };
  F.attach = (scene) => { W3ref.scene = scene; scene.add(g); };
  F.update = (dt) => { try { F.shards?.update(dt); } catch {} };
  F.dispose = () => {
    g.parent?.remove(g); for (const T of trays) T.g.parent?.remove(T.g);
    if (F.shards) { F.shards.im.parent?.remove(F.shards.im); F.shards.im.geometry.dispose(); }
    g.traverse((o) => o.geometry?.dispose?.());
  };
  return F;
}
/** its front at (x, z) facing `out` (a heading: atan2 of the way out to the street), on the ground there */
export function placeStorefront(F, { x, z, out, y = 0 }) { F.group.position.set(x, y, z); F.group.rotation.y = out; F.group.updateMatrixWorld(true); return F; }

/** from a road point (x, z) out along (nx, nz): where the roadway stops (the kerb) and where the sidewalk does (the
 *  building line); probed every 0.25 m, at most 30 m out */
export function findFrontage(W, { x, z, nx, nz, max = 30 }) {
  const cm = W.app.controllerManager, onRoad = (px, pz) => { try { return world.onRoadway ? !!world.onRoadway(px, pz) : !cm.isPointOnSidewalk(px, pz); } catch { return false; } };
  const side = (px, pz) => { try { return !!cm.isPointOnSidewalk(px, pz); } catch { return false; } };
  let kerb = null, line = null;
  for (let r = 0; r < max; r += 0.25) {
    const px = x + nx * r, pz = z + nz * r;
    if (kerb == null && side(px, pz)) kerb = r;
    if (kerb != null && !side(px, pz) && !onRoad(px, pz)) { line = r; break; }
  }
  if (kerb == null) kerb = 9; if (line == null) line = kerb + 5;
  return { kerb, line, x: x + nx * line, z: z + nz * line };
}

// the shatter: a sharp noise crack, a ring of bright partials (the glass's tinkle), the pieces' patter after it
function shatter(W, gain = 0.8) {
  try {
    const A = W.audio, ctx = A?.ctx; if (!ctx) return;
    const t = ctx.currentTime, out = ctx.createGain(); out.gain.value = gain; out.connect(A.bus?.sfx || ctx.destination);
    const noise = (dur, at, g0, f0) => { const n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.round(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = f0; const g = ctx.createGain(); g.gain.value = g0; n.buffer = b; n.connect(f); f.connect(g); g.connect(out); n.start(t + at); };
    noise(0.35, 0, 1.0, 1800); noise(0.9, 0.05, 0.35, 3500);
    for (let i = 0; i < 14; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), at = t + 0.05 + Math.random() * 0.9; o.type = 'sine'; o.frequency.value = 2600 + Math.random() * 4200; g.gain.setValueAtTime(0.08 + Math.random() * 0.08, at); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.12); o.connect(g); g.connect(out); o.start(at); o.stop(at + 0.14); }
    setTimeout(() => { try { out.disconnect(); } catch {} }, 1800);
  } catch {}
}

/* ------------------------------------------------------------- the paper blizzard's sheets (R5's cash burst) -- */
// instanced sheets fluttering down: each falls slowly (air drag on a sheet), sways and turns as it falls, and lies flat
// on the ground when it lands, fading after `life` s. A cap of CAP (2000 on a phone too: the outline's <= 2k)
export const PAPER_CAP = 2000;
export function createPaperBurst(W, { phone = false, color = '#C9D8B8', cap = phone ? Math.min(PAPER_CAP, 1200) : PAPER_CAP, life = 14 } = {}) {
  const geo = new THREE.PlaneGeometry(0.16, 0.07);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.name = 'rampage-paper'; W.app.scene.add(im);
  const L = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  const ground = (x, z) => { const y = W.app.controllerManager.getGroundHeight?.(x, z, 'person'); return Number.isFinite(y) ? y : 0; };
  const B = {
    burst(x, y, z, vx = 0, vz = 0, n = 300) {
      for (let i = 0; i < n; i++) { if (L.length >= cap) L.shift(); L.push({ x, y, z, vx: vx + rnd(-3, 3), vy: rnd(1, 5), vz: vz + rnd(-3, 3), ph: rnd(0, 6), sw: rnd(0.6, 1.6), rx: rnd(0, 6), ry: rnd(0, 6), age: 0, gy: ground(x, z), rest: false }); }
    },
    update(dt) {
      if (!L.length) return;
      for (let i = L.length - 1; i >= 0; i--) {
        const s = L[i]; s.age += dt;
        if (s.age > life) { L.splice(i, 1); continue; }
        if (!s.rest) {
          s.vy = Math.max(s.vy - 9.8 * dt, -1.1); s.vx *= 1 - 0.9 * dt; s.vz *= 1 - 0.9 * dt;
          s.x += (s.vx + Math.sin(s.age * 3 + s.ph) * s.sw) * dt; s.z += (s.vz + Math.cos(s.age * 2.3 + s.ph) * s.sw) * dt; s.y += s.vy * dt;
          s.rx += dt * 4 * s.sw; s.ry += dt * 2.5;
          if (s.y <= s.gy + 0.01) { s.y = s.gy + 0.01; s.rest = true; s.rx = -Math.PI / 2; }
        }
      }
      for (let i = 0; i < L.length; i++) { const s = L[i]; _q.setFromEuler(_e.set(s.rx, s.ry, 0)); _m.compose(_p.set(s.x, s.y, s.z), _q, _s); im.setMatrixAt(i, _m); }
      im.count = L.length; im.instanceMatrix.needsUpdate = true;
    },
    stats: () => ({ live: L.length, cap }),
    dispose() { im.parent?.remove(im); geo.dispose(); mat.dispose(); },
  };
  return B;
}
