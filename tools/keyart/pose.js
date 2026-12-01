(async () => {
  const THREE = await import('three/webgpu');
  const D = WAGMI.dan, Q = window.__POSE || {};
  const legs = /^(pelvis|upperleg|lowerleg|foot|toe)/;
  const top = D.act(Q.top || 'arms').getClip(), low = D.act(Q.legs || 'idle').getClip();
  const tracks = top.tracks.filter((t) => !legs.test(t.name)).concat(low.tracks.filter((t) => legs.test(t.name)).map((t) => { const c = t.clone(); return c; }));
  const clip = new THREE.AnimationClip('titlePose', Math.max(top.duration, low.duration), tracks);
  D.mixer.stopAllAction();
  const a = D.mixer.clipAction(clip); a.play(); a.paused = true; a.time = Q.t ?? 1.2; a.setEffectiveWeight(1);
  window.__S.m2 = { setTime() {} };
  window.__poseA = a;
  D.mixer.update(0);
  return 'posed ' + tracks.length;
})()
