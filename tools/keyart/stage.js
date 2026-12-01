// Mog City key art staging: window.__K = { time, car: [x, z, heading], dan: [lx, lz] (car frame: x left, z nose), danFace (rad offset),
//   cam: { pos, look, fov, shift: [sx, sy] }, key: { at, i, color, dist }, rim: {...}, hide: bool, clip, clipT }
(async () => {
  const K = window.__K || {};
  const THREE = await import('three/webgpu');
  const W = WAGMI, app = W.app || __NYC_APP, cm = app.controllerManager, car = W.car, P = W.person;
  if (!window.__S) {
    const S = window.__S = {};
    const st = document.createElement('style'); st.textContent = 'body > *:not(#canvas-container) { visibility: hidden !important; } #canvas-container * { visibility: visible; } #wg, #wg *, .hud, #touch-controls { visibility: hidden !important; }'; document.head.appendChild(st);
    S.key = new THREE.SpotLight(0xffd9a8, 0, 30, 0.55, 0.7, 1.4); S.rim = new THREE.SpotLight(0x9fc4ff, 0, 30, 0.5, 0.7, 1.4);
    app.scene.add(S.key, S.key.target, S.rim, S.rim.target);
    const rp = app.renderPipeline || app.postFX?.renderPipeline, r0 = rp.render.bind(rp);
    rp.render = (...a) => {
      const Q = window.__K || {}, c = Q.cam;
      if (c) { const C = app.postFX?.scenePass?.camera || app.camera; C.position.set(...c.pos); C.up.set(0, 1, 0); C.lookAt(...c.look); C.fov = c.fov || 40; C.aspect = innerWidth / innerHeight; const sh = c.shift || [0, 0]; if (sh[0] || sh[1]) C.setViewOffset(innerWidth, innerHeight, -sh[0] * innerWidth, -sh[1] * innerHeight, innerWidth, innerHeight); else C.clearViewOffset(); C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); C.updateMatrixWorld(true); }
      if (S.m2) { S.m2.setTime((window.__K || {}).clipT ?? 1.2); }
      return r0(...a);
    };
    S.still = () => Object.assign(car, { speed: 0, vx: 0, vz: 0, angularVel: 0, steerAngle: 0, steerK: 0 });
    S.tick = () => { const Q = window.__K || {}; if (Q.car) { S.still(); car.position.x = Q.car[0]; car.position.z = Q.car[1]; car.heading = Q.car[2]; }
      if (S.hero) { P.position.set(S.hero.x, S.hero.y, S.hero.z); P.speed = 0; P.heading = S.face; if (P.mesh) { P.mesh.position.copy(P.position); P.mesh.rotation.y = P.heading; } }
      requestAnimationFrame(S.tick); };
    requestAnimationFrame(S.tick);
  }
  const S = window.__S;
  if (K.time) app.selectTime?.(K.time);
  // (the road's sheen: K.wet over the time preset's own, so the street's mirror doesn't take the frame)
  if (K.wet != null) try { window.NYC.cityUniforms.uRoadWetness.value = K.wet; } catch (e) {}
  // the car where asked, still
  if (K.car) { car.position.x = K.car[0]; car.position.z = K.car[1]; car.heading = K.car[2]; S.still(); }
  // Dan out of it, beside it
  const toW = (lx, lz) => { const c = Math.cos(car.heading), s = Math.sin(car.heading); return { x: car.position.x + lx * c + lz * s, z: car.position.z - lx * s + lz * c }; };
  if (K.dan) {
    if (cm.activeMode !== 'person') { P.inVehicle = false; P.mesh.visible = true; app.selectMode('person'); }
    const h = toW(K.dan[0], K.dan[1]), g = cm.getGroundHeight(h.x, h.z, 'person');
    S.hero = { x: h.x, y: Number.isFinite(g) ? g : car.position.y, z: h.z };
    const cp = K.cam ? K.cam.pos : [h.x, 0, h.z + 5];
    S.face = Math.atan2(cp[0] - h.x, cp[2] - h.z) + (K.danFace || 0);
    await new Promise((r) => setTimeout(r, 300));
    // (his legs the idle's, together, his arms the folded clip's: one clip of both, set over the game's pose each frame)
    if (!S.m2) { const D = W.dan, legs = /^(root|pelvis|upperleg|lowerleg|foot|toe)/; const idle = D.act(K.legs || 'idle').getClip(), top = D.act(K.clip || 'arms').getClip();
      try { D.play(K.clip || 'arms', { hold: true, loop: true, fade: 0.2 }); } catch (e) {}
      const legs2 = /^(pelvis|upperleg|lowerleg|foot|toe)/; const tr = idle.tracks.filter((t) => legs2.test(t.name));
      S.m2 = new THREE.AnimationMixer(D.body); S.m2.clipAction(new THREE.AnimationClip('keyPose', Math.max(idle.duration, top.duration), tr)).play(); }
  }
  // traffic held off the spot
  try { const c = K.cam?.pos || [car.position.x, 0, car.position.z]; const xs = [c[0], car.position.x], zs = [c[2], car.position.z]; app.trafficSystem?.hold?.([{ minX: Math.min(...xs) - 14, maxX: Math.max(...xs) + 14, minZ: Math.min(...zs) - 30, maxZ: Math.max(...zs) + 30 }]); } catch (e) {}
  // lights
  const L = (sp, o) => { if (!o) { sp.intensity = 0; return; } sp.position.set(...o.at); sp.target.position.set(...(o.to || [S.hero?.x ?? car.position.x, (S.hero?.y ?? 0) + 1.3, S.hero?.z ?? car.position.z])); sp.target.updateMatrixWorld(); sp.intensity = o.i; if (o.color) sp.color.set(o.color); sp.distance = o.dist || 30; if (o.angle) sp.angle = o.angle; };
  L(S.key, K.key); L(S.rim, K.rim);
  await new Promise((r) => setTimeout(r, K.wait || 1500));
  return JSON.stringify({ mode: cm.activeMode, car: car.position.toArray().map((v) => +v.toFixed(2)), hd: car.heading, hero: S.hero, face: S.face });
})()
