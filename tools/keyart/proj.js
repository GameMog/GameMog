(async () => {
  const THREE = await import('three/webgpu');
  const app = WAGMI.app, C = app.postFX?.scenePass?.camera || app.camera, car = WAGMI.car, P = WAGMI.person;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  C.updateMatrixWorld(true);
  const pr = (v) => { const p = v.clone().project(C); return [+((p.x + 1) / 2).toFixed(3), +((1 - p.y) / 2).toFixed(3)]; };
  const box = (o) => { const b = new THREE.Box3().setFromObject(o); const pts = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(pr(new THREE.Vector3(x, y, z))); return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))].map((v) => +v.toFixed(3)); };
  const carObj = car.mesh || car.group || car.model || car.object;
  const head = P.mesh ? new THREE.Vector3().copy(P.mesh.position).add(new THREE.Vector3(0, 1.8, 0)) : null;
  return JSON.stringify({ car: carObj ? box(carObj) : Object.keys(car).slice(0, 30), danHead: head && pr(head), danFeet: P.mesh && pr(P.mesh.position), esb: pr(new THREE.Vector3(-80, 441, 685)) });
})()
