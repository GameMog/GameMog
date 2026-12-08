// Mog City: a seated body's feet tucked away. In a car the floor is a few centimetres under a sitting figure's shoes,
// and a body lowered to clear the roof (robotaxi.js seatIn: seatDrop, up to 25 cm) or a lens down at the road (the
// crash camera's low shots) showed its sneakers through the floor onto the road (Goonstown B2, the lead's note on
// explosion-v3-low-fireball). The feet and toes, and the shin's lower half where the rig has one, are scaled to nothing
// while it sits, and put back when it gets out: nobody sees feet in a car's footwell from outside it.
//   tuck(root, true | false)   root: the figure's root (or its skinned mesh's); bones found by name, any rig
const FEET = /^(?:mixamorig:?)?(?:foot|toe|ball|lowerleg02|LeftFoot|RightFoot|LeftToe|RightToe|LeftToeBase|RightToeBase)/i;
const SAVED = new WeakMap();
export function tuck(root, on) {
  if (!root?.traverse) return 0;
  let n = 0;
  try { SEAT_HOOK?.(root, on); } catch (e) { console.warn("[tuck] seat coat", e); }
  // (C5.4, the owner's 'M09 white blob': a body sat lower than C4.1's to keep its crown under the roof (seatDrop over
  // 10 cm: Jenna at the MEGA 7's wheel) had its bare shins and its coat's hem out through the car's floor, a pale shape
  // under the sill in every side view. Such a body's shins are tucked too, from the knee; ?shins=0 as before)
  const shins = on && (root.userData?.seatDrop || 0) > 0.1 && !/[?&]shins=0\b/.test(globalThis.location?.search || '');
  root.traverse((b) => {
    if (b.isBone && /^lowerleg01_[LR]$/.test(b.name)) { if (shins) { if (!SAVED.has(b)) SAVED.set(b, b.scale.clone()); b.scale.setScalar(0.001); n++; } else if (!on && SAVED.has(b)) { b.scale.copy(SAVED.get(b)); SAVED.delete(b); n++; } return; }
    if (!b.isBone || !FEET.test(b.name)) return;
    if (on) { if (!SAVED.has(b)) SAVED.set(b, b.scale.clone()); b.scale.setScalar(0.001); n++; }
    else if (SAVED.has(b)) { b.scale.copy(SAVED.get(b)); SAVED.delete(b); n++; }
  });
  return n;
}

// (C5.3: a seated body's coat folded in while it sits: seatcoat.js registers it (it needs the node materials))
let SEAT_HOOK = null;
export function onSeat(fn) { SEAT_HOOK = fn; }
