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
  root.traverse((b) => {
    if (!b.isBone || !FEET.test(b.name)) return;
    if (on) { if (!SAVED.has(b)) SAVED.set(b, b.scale.clone()); b.scale.setScalar(0.001); n++; }
    else if (SAVED.has(b)) { b.scale.copy(SAVED.get(b)); SAVED.delete(b); n++; }
  });
  return n;
}

// (C5.3: a seated body's coat folded in while it sits: seatcoat.js registers it (it needs the node materials))
let SEAT_HOOK = null;
export function onSeat(fn) { SEAT_HOOK = fn; }
