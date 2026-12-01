// Mog City story runner (Hotel Week, the reshoot, 30 Nov): a lens's line against the city's hand-built landmark models,
// beside lensguard.js (which tests the city's collision boxes, poles and trunks).
import * as THREE from 'three/webgpu';
// a landmark model's walls (the city's hand-built buildings: the Clift on Geary, City Hall...): their footprints are left
// out of the city's collision boxes (reach.js sight) for the model, so a lens could stand inside one, as Night One's
// drop-off at the Clift's door did (the lens in the revolving door's drum and the lobby's glass, a dark frame; the navy
// over it was clock.js's fog). The share of the line from a to b before a landmark's surface, cast both ways (a closed shell is met
// on its front face from outside), the models near the line only. Cheap: a cutscene's shot or a guard's test, not per
// frame.
//   const lm = landmarkSight(scene); lm(a, b) -> 0..1
export function landmarkSight(scene) {
  let list = null, t0 = -1e9;
  const rc = new THREE.Raycaster(), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), sph = new THREE.Sphere();
  const gather = () => {
    list = [];
    scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && /^landmark:/.test(o.name || o.parent?.name || '')) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); list.push(o); } });
    t0 = performance.now();
  };
  return (a, b) => {
    if (!list || performance.now() - t0 > 20000) { try { gather(); } catch { list = []; } }
    if (!list.length) return 1;
    A.set(a[0], a[1], a[2]); B.set(b[0], b[1], b[2]); const L = A.distanceTo(B); if (L < 0.05) return 1;
    const mid = A.clone().add(B).multiplyScalar(0.5), near = [];
    for (const o of list) { if (!o.visible) continue; sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (sph.center.distanceTo(mid) < sph.radius + L / 2 + 1) near.push(o); }
    if (!near.length) return 1;
    let t = 1;
    rc.near = 0; rc.far = L;
    rc.set(A, D.subVectors(B, A).normalize()); { const h = rc.intersectObjects(near, false)[0]; if (h) t = Math.min(t, h.distance / L); }
    rc.set(B, D.subVectors(A, B).normalize()); { const h = rc.intersectObjects(near, false)[0]; if (h) t = Math.min(t, Math.max(0, 1 - h.distance / L)); }
    return t;
  };
}
