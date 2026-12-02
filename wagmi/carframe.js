// Mog City: the one chase-camera framing for every car the player drives, in every world (the owner, 2 Dec 2026: "make
// this the default car positioning for driving, no matter what car, across all games, it is bigger and prominent in the
// frame but not too big, driving is probably the best gameplay we got", on Hotel Week's Waymo in Mission 10,
// HotelWeek/owner-notes/dec1-play2/60.webp). That frame, measured in the game (tools/storyrun/hw-carcam.mjs): the Waymo
// (REF: its body box 1.78 m wide, its roof box 1.46 m) 5.05 m back and 1.85 m up, its body about 0.32 of the screen's
// width, its roof just under the
// middle of the frame, the road and the horizon over it. Every other car is put in the same frame by its own size: the
// boom scaled by the car's size against the Waymo's (the square root of width x roof height, so a low sports car comes in
// a little and a van stands back), the lens the same height over its own roof, scaled with the boom. The lens and its
// speed kick are the car's own (a sheet's tune), the pull back with speed mild. A world that wants its own car camera
// says so (cine.carCam, action.js); a horse keeps its own view.
//   carFrame(body) -> { chaseDistance, chaseHeight }     body: { hx, z0, z1, top } (metres, the car's own box)
export const CAR_FRAME = Object.freeze({ ref: Object.freeze({ w: 1.78, top: 1.46, dist: 5.05, height: 1.85 }), fov: 58, pull: 0.0015, min: 3.9, max: 9.5 });
export function carFrame(body) {
  const R = CAR_FRAME.ref, w = body && body.hx > 0 ? body.hx * 2 : R.w, top = body && body.top > 0 ? body.top : R.top;
  const s = Math.sqrt((w * top) / (R.w * R.top));
  const dist = Math.max(CAR_FRAME.min, Math.min(CAR_FRAME.max, R.dist * s));
  const height = Math.max(1.35, Math.min(4.2, top + (R.height - R.top) * (dist / R.dist)));
  return { chaseDistance: +dist.toFixed(2), chaseHeight: +height.toFixed(2) };
}
