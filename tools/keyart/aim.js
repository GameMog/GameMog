// window.__A = { pos:[x,y,z], at:[sx,sy] (0..1 where the hero's hip goes), hip: 0.95, fov }. Sets __K.cam (look) so the hero's hip lands there.
(async () => {
  const THREE = await import('three/webgpu');
  const A = window.__A, S = window.__S, h = S.hero;
  const C = new THREE.PerspectiveCamera(A.fov, innerWidth / innerHeight, 0.2, 5000);
  const P = new THREE.Vector3(...A.pos), T = new THREE.Vector3(h.x, h.y + (A.hip ?? 0.95), h.z);
  let yaw = Math.atan2(T.x - P.x, T.z - P.z), pitch = Math.atan2(T.y - P.y, Math.hypot(T.x - P.x, T.z - P.z));
  const proj = (yw, pt) => { const d = new THREE.Vector3(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)); C.position.copy(P); C.up.set(0, 1, 0); C.lookAt(P.clone().add(d)); C.updateMatrixWorld(true); const q = T.clone().project(C); return [(q.x + 1) / 2, (1 - q.y) / 2, d]; };
  for (let i = 0; i < 40; i++) {
    const [x, y] = proj(yaw, pitch), e = 1e-3;
    const [x2] = proj(yaw + e, pitch), [, y2] = proj(yaw, pitch + e);
    yaw -= (x - A.at[0]) / ((x2 - x) / e); pitch -= (y - A.at[1]) / ((y2 - y) / e);
  }
  const [x, y, d] = proj(yaw, pitch);
  window.__K.cam = { pos: A.pos, look: P.clone().add(d.multiplyScalar(40)).toArray().map((v) => +v.toFixed(3)), fov: A.fov };
  return JSON.stringify({ x: +x.toFixed(3), y: +y.toFixed(3), look: window.__K.cam.look, yawDeg: +(yaw * 57.3).toFixed(1), pitchDeg: +(pitch * 57.3).toFixed(1) });
})()
