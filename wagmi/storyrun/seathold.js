// Mog City story cast (Goonstown C2.1, the owner's Act I play: Ray Mercer's shoulders shook in Doug's car at 19:04): a
// seated body's trunk held steady. Sitting (a sit or ride clip on top, or the body in a car's seat), Dan's clips carry
// a fast tremor through the spine and collarbones (Mission 02's witness, measured on Mercer: the shoulder joints
// reversing direction every 4-5 frames, ~6 Hz, up to 6.5 mm a frame in the body's own frame) that a sitting man does not
// have. So each frame, last of all that poses him, the spine, neck and collarbones are eased toward where the clip and
// everything over it put them (a first-order follow, tau 1/RATE s): the slow moves (a lean, a turn to talk) are kept,
// the tremor cut to under a third. The mixer writes a bone only when its value changes, so restore() puts back what
// the clip wanted before anything else poses (as shoulders.js and footlock.js do).
//   createSeatHold(THREE, bones) -> { restore(), apply(dt, seated) } | null     Off with ?seathold=0
export const SEATHOLD = { on: !/[?&]seathold=0\b/.test(globalThis.location?.search || ''), RATE: 12 };
const NAMES = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'clavicle_L', 'clavicle_R', 'shoulder01_L', 'shoulder01_R'];
export function createSeatHold(THREE, bones) {
  const B = NAMES.map((n) => bones?.[n]).filter(Boolean); if (B.length < 4) return null;
  const want = B.map(() => new THREE.Quaternion()), held = B.map(() => new THREE.Quaternion()), wrote = B.map(() => new THREE.Quaternion(NaN, NaN, NaN, NaN));
  let on = false;
  return {
    // (right after the mixer: a bone it did not write this frame still holds our eased value; put the clip's back)
    restore() { if (!on) return; B.forEach((b, i) => { if (b.quaternion.equals(wrote[i])) b.quaternion.copy(want[i]); }); },
    apply(dt, seated) {
      if (!SEATHOLD.on || !seated || !(dt > 0)) { on = false; return; }
      const k = 1 - Math.exp(-dt * SEATHOLD.RATE);
      B.forEach((b, i) => { want[i].copy(b.quaternion); if (!on) held[i].copy(b.quaternion); else held[i].slerp(b.quaternion, k); b.quaternion.copy(held[i]); wrote[i].copy(held[i]); });
      on = true;
    },
  };
}
