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
  const p = V(), m = new THREE.Matrix4(), bands = [0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4].map((d) => ({ d, z: -Infinity }));
  let found = false;
  inner.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton || !o.geometry?.attributes?.position || o.visible === false) return;
    const nm = (o.name || '') + ' ' + (o.material?.name || '');
    if (/hair|lash|brow|eye|teeth|tongue/i.test(nm)) return;
    const sk = o.skeleton, iL = sk.bones.findIndex((b) => b.name === 'upperarm01_L'), iR = sk.bones.findIndex((b) => b.name === 'upperarm01_R');
    if (iL < 0 || iR < 0) return;
    const bl = V().setFromMatrixPosition(m.copy(sk.boneInverses[iL]).invert()), br = V().setFromMatrixPosition(m.copy(sk.boneInverses[iR]).invert());
    const sy = (bl.y + br.y) / 2, sx = (bl.x + br.x) / 2, sz = (bl.z + br.z) / 2;
    const P = o.geometry.attributes.position, n = P.count, step = n > 60000 ? 3 : n > 25000 ? 2 : 1;
    for (let i = 0; i < n; i += step) {
      p.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix);
      if (Math.abs(p.x - sx) > 0.11) continue;
      for (const b of bands) if (Math.abs(sy - p.y - b.d) < 0.025 && p.z - sz > b.z) { b.z = p.z - sz; found = true; }
    }
  });
  return found ? bands.filter((b) => Number.isFinite(b.z)) : null;
}

export function createArmFold(inner, root, bones, mixer, armsClip) {
  const B = bones;
  if (!armsClip || !B.upperarm01_L || !B.upperarm01_R || !B.lowerarm01_L || !B.wrist_L || !B.wrist_R) return null;
  let front = null;
  try { front = measureFront(inner); } catch (e) { console.warn('[armfold] measure', e); }
  if (!front || front.length < 3) return null;
  // (the forearms cross a little under the chest's fullest: the deepest front 0.26 to 0.32 m down; a measure outside a
  // body's likely depth is not trusted)
  let cross = 0.29, deep = -Infinity; for (const b of front) if (b.d >= 0.25 && b.d <= 0.33 && b.z > deep) { deep = b.z; cross = b.d; }
  if (!(deep > 0.06 && deep < 0.3)) return null;
  const act = mixer.clipAction(armsClip), _m = new THREE.Matrix4(), tL = V(), tR = V(), pL = V(), pR = V(), _a = V(), _b = V();
  const W_ = (v) => v.applyMatrix4(root.matrixWorld);
  const fold = () => {
    const w = act.isRunning() ? act.getEffectiveWeight() : 0;
    if (w < 0.02 || !root.visible) return;
    root.updateMatrixWorld(true);
    _m.copy(root.matrixWorld).invert();
    // (the shoulders where the clip and the shoulder fix have them now: the fold follows the breath and the sway)
    B.upperarm01_L.getWorldPosition(_a).applyMatrix4(_m); B.upperarm01_R.getWorldPosition(_b).applyMatrix4(_m);
    const y0 = (_a.y + _b.y) / 2, x0 = (_a.x + _b.x) / 2, z0 = (_a.z + _b.z) / 2, half = Math.abs(_a.x - _b.x) / 2;
    const yc = y0 - cross, zf = z0 + deep + 0.045, over = 0.075, lat = Math.max(0.08, half * 0.55);
    // (the left wrist to the right side, against the body; the right one over it, out and a touch lower)
    W_(tL.set(x0 - lat, yc + 0.01, zf));
    W_(tR.set(x0 + lat, yc - 0.03, zf + over));
    // (the elbows by the sides, a little forward of the body's middle, under the wrists)
    W_(pL.set(x0 + half + 0.35, yc - 0.12, zf - 0.08));
    W_(pR.set(x0 - half - 0.35, yc - 0.14, zf - 0.02));
    try { armTo(B, 'L', tL, pL, w, MH_ARM); armTo(B, 'R', tR, pR, w, MH_ARM); } catch {}
  };
  fold.front = { cross, deep };
  return fold;
}
