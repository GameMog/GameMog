// Mog City story runner: contact shadows for the story's people on the street (Hotel Week, s2 quality loop round 2, the
// cinema crew). In a set each person stands on their own soft blob (sets.js contactBlob); on the street the low tier (a
// phone, the owner's performance call) draws no sun shadow map, so Doug, Jake and the rest stood on the pavement with
// nothing under them and read as weightless (s2r1 02, 08, 09, 14). One instanced decal (one draw, no shadow map) lays a
// soft dark ellipse on the ground under each standing body's feet, by its bones, every frame; on a tier with sun shadows
// it is lighter (the ambient occlusion under the feet, the sun's shadow does the rest).
//   createStreetContact({ app, cm, people: () => [Object3D root], max }) -> { tick(), dispose(), count }
import * as THREE from 'three/webgpu';
import { bonesOf } from './framing.js';

let TEX = null;
function blobTex() {
  if (TEX) return TEX;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 63);
  g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.3, 'rgba(0,0,0,0.62)'); g.addColorStop(0.65, 'rgba(0,0,0,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); TEX = new THREE.CanvasTexture(c); TEX.colorSpace = THREE.SRGBColorSpace; TEX.userData.keep = true; return TEX;
}

export function createStreetContact({ app, cm, people, max = 12, shadows = null }) {
  const sunShadows = shadows ?? (window.NYC?.quality?.tier && window.NYC.quality.tier !== 'low');
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTex(), transparent: true, depthWrite: false, opacity: sunShadows ? 0.5 : 0.78, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.name = 'hw-street-contact'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.userData.keep = true; mesh.count = 0; app.scene.add(mesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const shown = (o) => { for (let x = o; x; x = x.parent) { if (x.visible === false) return false; if (x.isScene) return x === app.scene; } return false; };
  function tick() {
    let n = 0;
    let list = []; try { list = people() || []; } catch { list = []; }
    for (const root of list) {
      if (n >= max || !root || !shown(root)) continue;
      root.getWorldPosition(v);
      const gy = cm.getGroundHeight(v.x, v.z, 'person'); if (!Number.isFinite(gy)) continue;
      // (sat in a car, up on a dock or a stair: no blob on the street under them)
      if (Math.abs(v.y - gy) > 0.35) continue;
      // (the feet and the shins: the bones within 0.35 m of the ground, their spread the blob's size)
      let W = 0, mx = 0, mz = 0, xx = 0, zz = 0, xz = 0; const pts = [];
      for (const b of bonesOf(root)) { b.getWorldPosition(pos); const h = pos.y - gy; if (h > 0.35) continue; const w = 1 - Math.max(0, h) / 0.35; pts.push([pos.x, pos.z, w]); W += w; mx += pos.x * w; mz += pos.z * w; }
      if (W < 1e-3) { mx = v.x; mz = v.z; W = 1; pts.push([v.x, v.z, 1]); } else { mx /= W; mz /= W; }
      for (const [x, z, w] of pts) { xx += (x - mx) ** 2 * w; zz += (z - mz) ** 2 * w; xz += (x - mx) * (z - mz) * w; }
      xx /= W; zz /= W; xz /= W;
      const tr = xx + zz, det = xx * zz - xz * xz, d = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + d, l2 = Math.max(0, tr / 2 - d), ang = 0.5 * Math.atan2(2 * xz, xx - zz);
      const a = Math.max(0.62, Math.sqrt(l1) * 2.6 + 0.42), b = Math.max(0.46, Math.sqrt(l2) * 2.6 + 0.34);
      q.setFromAxisAngle(Y, -ang); sc.set(a, 1, b); pos.set(mx, gy + 0.02, mz);
      mesh.setMatrixAt(n++, m4.compose(pos, q, sc));
    }
    mesh.count = n; if (n) mesh.instanceMatrix.needsUpdate = true;
  }
  return { tick, mesh, get count() { return mesh.count; }, dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); } };
}
