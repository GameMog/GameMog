// Mog City (Goonstown B2): detachable parts. The part audit (2 Dec): the town fleet's GLBs are one merged body plus
// wheels; the story cars' are a body plus four wheel nodes; San Francisco's traffic is lofted procedural bodies (no file
// at all); only Low Sun's coupe (and its Goon car) is split into bumpers, mirrors, grille and lamps. So a crash sheds
// generic pieces in the struck car's own paint (a bumper, the bonnet, a door, a mirror) and a wheel (the street cars'
// wheel), as Low Sun's detach / dropBumper / piece / stepDebris do (crash.js 1110-1400; github.com/Nizm/low-sun, MIT, Lovis
// Odin), rewritten: each a cheap ballistic body (no Jolt: thrown, spinning, bouncing on the road with a scrape of sparks,
// sliding to rest), drawn as one instanced mesh per kind. LIVE pieces at most (12; 6 on a phone), each gone 8 s after
// it settles, the oldest first.
//   const D = createParts(W, api, { phone }); D.shed(v | null, x, z, sev, dir); D.update(dt); D.stats()
import * as THREE from 'three/webgpu';

export const LIVE = 22, LIVE_PHONE = 8; // (C3.1: the owner's Low Sun crash, more flying parts)
const G = 9.8;
export function createParts(W, api, { phone = false } = {}) {
  const app = W.app, scene = app.scene, cm = app.controllerManager, fx = api.fx;
  const cap = phone ? LIVE_PHONE : LIVE;
  const KINDS = {
    bumper: { geo: new THREE.BoxGeometry(1.7, 0.26, 0.22), paint: true, mass: 1, h: 0.13 },
    bonnet: { geo: new THREE.BoxGeometry(1.4, 0.05, 1.05), paint: true, mass: 1.2, h: 0.03 },
    door: { geo: new THREE.BoxGeometry(0.06, 0.62, 1.05), paint: true, mass: 1.4, h: 0.31 },
    mirror: { geo: new THREE.BoxGeometry(0.1, 0.12, 0.22), paint: true, mass: 0.2, h: 0.06 },
    wheel: { geo: new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16).rotateZ(Math.PI / 2), paint: false, mass: 1.2, h: 0.34 },
  };
  const ground = (x, z) => { const y = cm.getGroundHeight ? cm.getGroundHeight(x, z, 'person') : 0; return Number.isFinite(y) ? y : 0; };
  for (const [k, K] of Object.entries(KINDS)) {
    const mat = new THREE.MeshStandardNodeMaterial({ color: K.paint ? 0xffffff : 0x141414, roughness: K.paint ? 0.35 : 0.8, metalness: K.paint ? 0.3 : 0.1 });
    K.im = new THREE.InstancedMesh(K.geo, mat, cap); K.im.name = 'crash-part-' + k; K.im.count = 0; K.im.frustumCulled = false; K.im.castShadow = !phone;
    K.im.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(K.im);
  }
  const live = [];
  const D = { shed: 0 };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
  // a struck car's paint (the traffic's [r, g, b], linear), else a dark grey
  const paintOf = (v) => (v && Array.isArray(v.paint) ? _c.setRGB(v.paint[0], v.paint[1], v.paint[2]) : _c.setRGB(0.08, 0.08, 0.09)).clone();
  function spawn(kind, x, y, z, vx, vy, vz, col) {
    if (live.length >= cap) live.shift();
    live.push({ kind, x, y, z, vx, vy, vz, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - 0.5) * 14, wy: (Math.random() - 0.5) * 10, wz: (Math.random() - 0.5) * 14, col, rest: 0, age: 0 });
    D.shed++;
  }
  // a crash's pieces: how many by how hard, thrown along the blow (dir: the striking car's way, unit) and up
  D.burst = (v, x, z, sev, dir = [0, 1]) => {
    const n = Math.min(cap, Math.round(Math.max(2, (sev - 10) / 4.5) * (phone ? 0.6 : 1)));
    const col = paintOf(v), y = ground(x, z) + 0.6, order = ['bumper', 'mirror', 'bonnet', 'wheel', 'door', 'bumper', 'mirror', 'wheel'];
    for (let i = 0; i < n; i++) {
      const k = order[i % order.length], sp = 4 + sev * 0.25 * (0.5 + Math.random()), a = (Math.random() - 0.5) * 1.6;
      const dx = dir[0] * Math.cos(a) - dir[1] * Math.sin(a), dz = dir[0] * Math.sin(a) + dir[1] * Math.cos(a);
      spawn(k, x + (Math.random() - 0.5), y + Math.random() * 0.4, z + (Math.random() - 0.5), dx * sp, 3.5 + Math.random() * (4 + sev * 0.12), dz * sp, col);
    }
  };
  D.update = (dt) => {
    if (dt <= 0) { for (const K of Object.values(KINDS)) K.im.count = 0; }
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i], K = KINDS[p.kind];
      p.age += dt;
      if (p.rest > 8 || p.age > 20) { live.splice(i, 1); continue; }
      p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      // (a piece thrown fast trails sparks, as Low Sun's do)
      if (fx && p.y > K.h + 0.3 && Math.hypot(p.vx, p.vy, p.vz) > 6 && (p.trail = (p.trail || 0) + dt * 30) > 1) { p.trail = 0; fx.spark(p.x, p.y, p.z, -p.vx / 10, -p.vz / 10, 2, 2); }
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
      const gy = ground(p.x, p.z) + K.h;
      if (p.y < gy) {
        p.y = gy;
        if (p.vy < -2.5) { const sp = Math.hypot(p.vx, p.vz); if (fx && sp > 3) fx.spark(p.x, gy, p.z, p.vx / sp, p.vz / sp, Math.round(Math.min(10, sp)), 4); }
        p.vy = -p.vy * (p.kind === 'wheel' ? 0.45 : 0.25);
        const f = Math.exp(-dt * (p.kind === 'wheel' ? 1.2 : 4.5)); p.vx *= f; p.vz *= f; p.wx *= f; p.wz *= f; p.wy *= f;
        // (settling: a panel lies flat, a wheel on its side or rolling)
        if (p.kind !== 'wheel') { p.rx += (Math.round(p.rx / Math.PI) * Math.PI - p.rx) * Math.min(1, dt * 6); p.rz += (Math.round(p.rz / Math.PI) * Math.PI - p.rz) * Math.min(1, dt * 6); }
        if (Math.abs(p.vy) < 0.6 && Math.hypot(p.vx, p.vz) < 0.4) { p.vy = 0; p.rest += dt; }
      }
    }
    const counts = {};
    for (const K of Object.values(KINDS)) K.im.count = 0;
    for (const p of live) {
      const K = KINDS[p.kind], j = K.im.count++;
      _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.rx, p.ry, p.rz)), _s);
      K.im.setMatrixAt(j, _m); if (K.paint) K.im.setColorAt(j, p.col);
      counts[p.kind] = (counts[p.kind] || 0) + 1;
    }
    for (const K of Object.values(KINDS)) if (K.im.count) { K.im.instanceMatrix.needsUpdate = true; if (K.im.instanceColor) K.im.instanceColor.needsUpdate = true; }
    D.counts = counts;
  };
  D.stats = () => ({ live: live.length, shed: D.shed, cap, counts: D.counts || {} });
  return D;
}
