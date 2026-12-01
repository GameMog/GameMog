// Hotel Week: how Det. Doug's coupe drives and sounds (the owner, 30 Nov: "it is all about feel of car driving, sound of
// exhaust and exterior"). A heavy, torquey rear-drive V8 coupe on soft lowrider springs: a strong shove off the line that
// eases as it gathers speed, lazy steering, a body that leans, squats and floats, the tail that wags out under power in a
// slow tight turn, and its own V8 (wagmi/audio/coupe.js). It keeps the boost (it is a 'coupe': ride.js vehicleClass
// 'sports'), with a bigger launch shove. Not a sports car: its plain top speed is a cruiser's.
//
// Laid on the car entity after its worn model's numbers (ride.js wearRide, which puts the hero car's own back when the
// ride is taken off: every key set here is in WORN_KEYS). The controllers read: accel, boostLaunch, torque { k, v } (the
// shove: k more pull at a standstill, gone by v m/s; js/controllers.js and cities/sf/js/controllers.js driveSpeed),
// springs { rollGain, rollMax, k, damp, squat } (squat: how far the nose lifts under power and dives under the brakes),
// handling { rMin, yawMax, grip, rampIn, rampOut, vRef, tail } (js/drive-model.js), topSpeed, boostSpeed, coast, brake.
//   FEELS[id](car)   for a hotel car by its id; feelCoupe(car) the coupe's

export const COUPE_FEEL = Object.freeze({
  mass: 2.6,             // heavy (the stand-in's sheet: 2.74; a sedan here ~2)
  topSpeed: 31.5,        // ~70 mph on its own: a cruiser
  boostSpeed: 47,        // ~105 mph on the boost
  t60: 3.2,              // 0-60 mph in about 3.2 s on the plain throttle, most of it in the first second (the stand-in: 2.45 s, flat)
  torque: { k: 1.1, v: 14 },    // +110% pull from a standstill, easing out by 14 m/s (31 mph): the shove
  boostLaunch: 1.75,     // the boost's shove off the line, x its plain pull (a sports car: 1.5)
  boostAccel: 13,
  coast: 1.5, rolling: 0.5, drag: 0.0046,   // heavy: it rolls on when lifted
  brake: 11, boostBrake: 14,                // softer brakes for its weight (the stand-in: 13.7)
  handling: {
    rMin: 6.6, yawMax: 1.1, grip: 25,       // a long car on skinny 13s: a wide circle, slides earlier
    rampIn: [0.26, 0.40], rampOut: 0.18,    // lazy: a long, slow wheel to full lock, and slow back
    tail: { yaw: 0.95, slide: 6.5, steerMin: 0.35, vMin: 3, vPeak: 9, vSpan: 10 },   // rear drive: the tail wags out under power in a tight turn
  },
  springs: { roll: 6.0, k: 30, damp: 5.6, squat: 2.0 },   // soft: 6 degrees of lean (a sports car 3), a slow bob that overshoots once, a 3-degree squat
  voice: 'v8coupe',
});

const MPH60 = 26.82;
// the plain pull that makes t60 with the torque curve on top (integrated as the controllers' driveSpeed does: under power
// only the pull, the shove early and the plain pull later)
export function pullFor(t60, torque) {
  const time = (a) => { let v = 0, t = 0; const dt = 1 / 240; while (v < MPH60 && t < 30) { v += a * (1 + torque.k * Math.max(0, 1 - v / torque.v)) * dt; t += dt; } return t; };
  let lo = 2, hi = 20;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (time(m) > t60) lo = m; else hi = m; }
  return +((lo + hi) / 2).toFixed(2);
}

export function feelCoupe(car) {
  const F = COUPE_FEEL;
  const accel = pullFor(F.t60, F.torque);
  Object.assign(car, {
    mass: F.mass, topSpeed: F.topSpeed, boostSpeed: F.boostSpeed, accel, boostAccel: F.boostAccel,
    boostLaunch: +(accel * F.boostLaunch).toFixed(2), torque: { ...F.torque },
    coast: F.coast, rolling: F.rolling, drag: F.drag, brake: F.brake, boostBrake: F.boostBrake,
  });
  car.handling = { ...(car.handling || {}), ...F.handling, rampIn: [...F.handling.rampIn], tail: { ...F.handling.tail }, vRef: F.topSpeed };
  // (the lean at the tyres' grip: the chassis's share of it, as ride.js weigh lays it out)
  const lat = F.handling.grip * 0.66, roll = F.springs.roll * Math.PI / 180;
  car.springs = { ...(car.springs || {}), rollGain: +(roll / lat).toFixed(5), rollMax: +(roll * 1.25).toFixed(4), k: F.springs.k, damp: F.springs.damp, squat: F.springs.squat, t60: F.t60, rollDeg: F.springs.roll };
  if (car.chase) car.chase = { ...car.chase, vmax: F.topSpeed, vtop: F.boostSpeed + 1 };
  car.voice = F.voice;
  return car;
}

export const FEELS = Object.freeze({ 'doug-coupe': feelCoupe });
