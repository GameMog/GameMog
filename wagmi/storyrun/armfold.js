// Mog City story runner (Hotel Week, the cinematography pass, 30 Nov): arms folded that sit on the body they fold over.
// Dan's 'arms' clip (the cast's idle 'arms': Victor, Dana, Doug and most of Hotel Week's grown-ups) put on a forged body
// of another build left the forearms floating a hand's width off a slim chest, or sunk through a broad one or a bust
// (the 05:15 slice review: Victor's and Dana's crossed arms, Doug at the counter). Each body's own torso is measured
// once from its mesh at rest (how far its front stands out at the height the forearms cross), and while the folded arms
// play (by the clip's weight, so the fidget's let-go and a talk fade it) each arm is reached (a two-bone solve,
// m3-set.js armTo) so its wrist rests at the front of the body under the other arm: the left forearm against the body,
// the right over it a forearm's thickness further out and a little lower, the elbows easy at the sides.
//   const fold = createArmFold(inner, root, bones, mixer, armsClip)    fold() after the clip and the shoulders, each frame
import * as THREE from 'three/webgpu';
import { armTo } from '../mission/m3-set.js';

const MH_ARM = ['upperarm01_', 'lowerarm01_', 'wrist_'];
const V = () => new THREE.Vector3();

// the body's front at heights under the shoulders, measured in the skin's own bind space (its raw vertices through the
// bind matrix, the shoulder joints from the skeleton's inverse bind matrices: the same space whatever the armature's turn
// does at run time): [{ d (m below the shoulders), z (m in front of the shoulder joints) }]
function measureFront(inner) {
  const p = V(), m = new THREE.Matrix4(), bands = [0.1, 0.13, 0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4].map((d) => ({ d, z: -Infinity }));
  let found = false, half = 0;
  inner.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton || !o.geometry?.attributes?.position || o.visible === false) return;
    const nm = (o.name || '') + ' ' + (o.material?.name || '');
    if (/hair|lash|brow|eye|teeth|tongue/i.test(nm)) return;
    const sk = o.skeleton, iL = sk.bones.findIndex((b) => b.name === 'upperarm01_L'), iR = sk.bones.findIndex((b) => b.name === 'upperarm01_R');
    if (iL < 0 || iR < 0) return;
    const bl = V().setFromMatrixPosition(m.copy(sk.boneInverses[iL]).invert()), br = V().setFromMatrixPosition(m.copy(sk.boneInverses[iR]).invert());
    const sy = (bl.y + br.y) / 2, sx = (bl.x + br.x) / 2, sz = (bl.z + br.z) / 2; half = Math.abs(bl.x - br.x) / 2;
    const P = o.geometry.attributes.position, n = P.count, step = n > 60000 ? 3 : n > 25000 ? 2 : 1;
    for (let i = 0; i < n; i += step) {
      p.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix);
      if (Math.abs(p.x - sx) > 0.11) continue;
      for (const b of bands) if (Math.abs(sy - p.y - b.d) < 0.025 && p.z - sz > b.z) { b.z = p.z - sz; found = true; }
    }
  });
  if (!found) return null;
  const out = bands.filter((b) => Number.isFinite(b.z)); out.half = half; return out;
}

export function createArmFold(inner, root, bones, mixer, armsClip, opts = {}) {
  const B = bones;
  if (!armsClip || !B.upperarm01_L || !B.upperarm01_R || !B.lowerarm01_L || !B.wrist_L || !B.wrist_R) return null;
  let front = null;
  try { front = measureFront(inner); } catch (e) { console.warn('[armfold] measure', e); }
  if (!front || front.length < 3) return null;
  // (the forearms cross a little under the chest's fullest: the deepest front 0.26 to 0.32 m down; a measure outside a
  // body's likely depth is not trusted)
  let cross = 0.29, deep = -Infinity; for (const b of front) if (b.d >= 0.25 && b.d <= 0.33 && b.z > deep) { deep = b.z; cross = b.d; }
  if (!(deep > 0.06 && deep < 0.3)) return null;
  // (C5.4.1, coordinator: a cast's `foldAt` (m under the shoulders, 0.1..0.36) raises the folded arms onto the chest, where a
  // waist-up lens over a counter still sees both forearms and both hands (Mr. Hoang))
  const AT = Number.isFinite(opts.at) ? Math.min(0.36, Math.max(0.1, opts.at)) : null; if (AT != null) cross = AT;
  // (C5.4.1: `foldHands: 'top'` lays both hands on top, seen (Sal's tucked fist read as a missing hand); foldLat the reach across)
  const TOP = opts.hands === 'top', LATK = Number.isFinite(opts.lat) ? Math.min(2, Math.max(0.8, opts.lat)) : 1.45;
  const act = mixer.clipAction(armsClip), _m = new THREE.Matrix4(), tL = V(), tR = V(), pL = V(), pR = V(), _a = V(), _b = V();
  const W_ = (v) => v.applyMatrix4(root.matrixWorld);
  // (hwfix 1 Dec, the owner's Victor at the till and Dana at the door: on the standard bodies (shoulders at their own
  // width, no belly take-in) the forearms' place at the deepest band, 18 cm out, across to the far side was further than
  // the arm reaches: each arm solved straight, from its shoulder diagonally through the chest and the belly, the forearms
  // sunk in the body and Dana's left arm gone inside her. The place is now one the arm reaches bent (shoulder to wrist at
  // most REACH of the arm's length, the elbow easy at the side): the band and the crossing chosen once, the nearest to
  // the old choice that fits; the forearms always on the body's front at that band)
  const REACH = 0.8, armLen = { L: 0, R: 0 };
  const lenOf = (s) => { const p = (n) => B[n + s].getWorldPosition(V()).applyMatrix4(_m); const u = p('upperarm01_'), e = p('lowerarm01_'), w = p('wrist_'); return (u.distanceTo(e) + e.distanceTo(w)) || 0.5; };
  let pick = null, sc = 0;
  const choose = (y0, x0, z0, half, aL, aR) => {
    const lat0 = Math.max(0.08, half * 0.55), lats = [lat0, lat0 * 0.75, lat0 * 0.5, 0.03], cands = [];
    for (const b of front) if (b.d >= (AT != null ? Math.min(0.16, AT) : 0.2) && b.d <= 0.36) for (let li = 0; li < lats.length; li++) {
      const lat = lats[li], yc = y0 - b.d * sc, zf = z0 + b.z * sc + 0.045;
      const kL = Math.hypot(x0 - lat - aL.x, yc + 0.01 - aL.y, zf - aL.z) / armLen.L, kR = Math.hypot(x0 + lat - aR.x, yc - 0.03 - aR.y, zf + 0.075 - aR.z) / armLen.R;
      cands.push({ d: b.d, z: b.z, lat, k: Math.max(kL, kR), cost: Math.abs(b.d - cross) * 4 + li * 0.15 });
    }
    const ok = cands.filter((c) => c.k <= REACH).sort((p, q) => p.cost - q.cost);
    return ok[0] || cands.sort((p, q) => p.k - q.k)[0] || { d: cross, z: deep, lat: lat0, k: 1 };
  };
  const fold = () => {
    const w = act.isRunning() ? act.getEffectiveWeight() : 0;
    if (w < 0.02 || !root.visible) return;
    root.updateMatrixWorld(true);
    _m.copy(root.matrixWorld).invert();
    if (!armLen.L) { armLen.L = lenOf('L'); armLen.R = lenOf('R'); }
    if (!sc) { const h = Math.abs(B.upperarm01_L.getWorldPosition(V()).applyMatrix4(_m).x - B.upperarm01_R.getWorldPosition(V()).applyMatrix4(_m).x) / 2; sc = front.half > 0.05 && h > 0.05 ? Math.min(1.3, Math.max(0.7, h / front.half)) : 1; }
    // (the shoulders where the clip and the shoulder fix have them now: the fold follows the breath and the sway)
    B.upperarm01_L.getWorldPosition(_a).applyMatrix4(_m); B.upperarm01_R.getWorldPosition(_b).applyMatrix4(_m);
    const y0 = (_a.y + _b.y) / 2, x0 = (_a.x + _b.x) / 2, z0 = (_a.z + _b.z) / 2, half = Math.abs(_a.x - _b.x) / 2;
    if (!pick) { pick = choose(y0, x0, z0, half, _a, _b); fold.front.pick = pick; }
    const yc = y0 - pick.d * sc, zf = z0 + pick.z * sc + 0.045, over = 0.075, lat = pick.lat;
    // (the left wrist to the right side, against the body; the right one over it, out and a touch lower)
    if (TOP) { // (C5.4.1, coordinator: both hands seen on a big front: each wrist carried past the other forearm (LATK of the reach
      // across), the left one laid OVER the right forearm, the right a little lower under it but its hand out beyond the left elbow)
      W_(tL.set(x0 - lat * LATK, yc + 0.02, zf + over + 0.02));
      W_(tR.set(x0 + lat * LATK, yc - 0.035, zf + 0.01));
    } else {
    W_(tL.set(x0 - lat, yc + 0.01, zf));
    W_(tR.set(x0 + lat, yc - 0.03, zf + over)); }
    // (the elbows by the sides, a little forward of the body's middle, under the wrists)
    W_(pL.set(x0 + half + 0.35, yc - 0.12, zf - 0.08));
    W_(pR.set(x0 - half - 0.35, yc - 0.14, zf - 0.02));
    try { armTo(B, 'L', tL, pL, w, MH_ARM); armTo(B, 'R', tR, pR, w, MH_ARM); } catch {}
  };
  fold.front = { cross, deep, pick: null };
  return fold;
}
