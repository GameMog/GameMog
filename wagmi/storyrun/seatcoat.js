// Mog City: a seated body's coat folded in while it sits (tuck.js onSeat).
// (C5.3, the owner on the live M09: "why is Jenna sticking out the head of roof": at the wheel of the MEGA 7, her coat's
// big fur collar rose round her head and the chase camera, over the car's clear canopy, read it as a white blob on the
// roof; and its hem hung through the car's floor onto the road. While a body sits (tuck on), the drawn coat, never cut
// and never moved in its file, is folded in where it is seen: what rises past the base of the neck (+ COLLAR_CAP) pressed
// down to a quarter of its rise and drawn in toward the neck, and nothing of it lower than the seat's pan (the hips less
// FLOOR_BELOW). Per object (a standing double of the same body is left as it is); off when it gets out. ?seatcoat=0: as C5.2)
import { uniform, positionLocal, modelWorldMatrix, vec4, vec3, float, max, smoothstep, mix } from 'three/tsl';
import { Matrix4, Vector3, MeshStandardNodeMaterial, MeshPhysicalNodeMaterial } from 'three/webgpu';
import { onSeat } from './tuck.js';
export const SEAT_COAT = { re: /^coat$/, fringe: /^hairShell$/,   // (a coat's fringe: the coat's own mesh's soft shell, never a head's hair shell)
  cap: 0.025, keep: 0.25, pull: 0.6, below: 0.12 };
const _h = new Vector3();
const seatCoatOn = () => { try { return new URLSearchParams(globalThis.location?.search || '').get('seatcoat') !== '0'; } catch { return true; } };
function seatOf(object) { const r = object?.userData?.seatCoat; return r && r.on ? r : null; }
// (the body's own material, a classic one the renderer turns into a node material at draw time, copied here into a node
// material of its own kind (three's NodeLibrary.fromMaterial: every key), so the fold is drawn; the copy is the seated
// mesh's alone, the body's own material put back when it gets out)
function foldCoat(m0) {
  let m = m0; if (!m0.isNodeMaterial) { const K = m0.isMeshPhysicalMaterial ? MeshPhysicalNodeMaterial : MeshStandardNodeMaterial; m = new K(); for (const k in m0) { if (k === 'uuid' || k === 'id' || k === 'type' || /^is[A-Z]/.test(k)) continue; try { m[k] = m0[k]; } catch {} } m.userData = { ...m0.userData }; } else m = m0.clone();
  const on = uniform(0).onObjectUpdate(({ object }) => (seatOf(object) ? 1 : 0));
  const neck = uniform(new Vector3()).onObjectUpdate(({ object }, u) => { const s = seatOf(object), v = u.value; if (s?.neck) s.neck.getWorldPosition(v); else v.set(0, 1e4, 0); return v; });
  const floor = uniform(-1e4).onObjectUpdate(({ object }) => { const s = seatOf(object); const sd = s?.root?.userData?.seatDrop || 0; return s?.hip ? s.hip.getWorldPosition(_h).y + (sd > 0.1 ? 0.04 : -SEAT_COAT.below) : -1e4; });
  const inv = uniform(new Matrix4()).onObjectUpdate(({ object }, u) => u.value.copy(object.matrixWorld).invert());
  const base = m.positionNode || positionLocal;
  const w = modelWorldMatrix.mul(vec4(base, 1)).xyz, cap = neck.y.add(SEAT_COAT.cap), over = max(w.y.sub(cap), 0);
  const k = float(1).sub(smoothstep(0, 0.12, over).mul(SEAT_COAT.pull)), y1 = w.y.sub(over.mul(1 - SEAT_COAT.keep));
  const x1 = neck.x.add(w.x.sub(neck.x).mul(k)), z1 = neck.z.add(w.z.sub(neck.z).mul(k)), y2 = max(y1, floor);
  const folded = inv.mul(vec4(x1, y2, z1, 1)).xyz;
  m.positionNode = mix(base, folded, on); m.needsUpdate = true;
  return m;
}
export function seatCoat(root, on) {
  if (!root?.traverse || !seatCoatOn()) return 0;
  let neck = null, hip = null; root.traverse((b) => { if (b.isBone && b.name === 'neck01') neck = b; if (b.isBone && (b.name === 'root' || b.name === 'pelvis') && !hip) hip = b; });
  if (!neck || !hip) return 0;
  let n = 0; const st = { on: !!on, neck, hip, root };
  const coatParents = new Set(); root.traverse((o) => { if (o.isSkinnedMesh && [].concat(o.material).some((m) => m && SEAT_COAT.re.test(m.name || ''))) coatParents.add(o.parent); });
  root.traverse((o) => { if (!o.isSkinnedMesh) return; const ms = [].concat(o.material).filter((m) => m && (SEAT_COAT.re.test(m.name || '') || (SEAT_COAT.fringe.test(m.name || '') && coatParents.has(o.parent)))); if (!ms.length) return; if (on) { if (!o.userData.seatCoatWas) { o.userData.seatCoatWas = o.material; o.material = Array.isArray(o.material) ? o.material.map((m) => (ms.includes(m) ? foldCoat(m) : m)) : foldCoat(o.material); } } else if (o.userData.seatCoatWas) { const f2 = [].concat(o.material); o.material = o.userData.seatCoatWas; o.userData.seatCoatWas = null; for (const m of f2) if (!([].concat(o.material)).includes(m)) m.dispose?.(); } o.userData.seatCoat = on ? st : null; n++; });
  return n;
}

onSeat(seatCoat);
