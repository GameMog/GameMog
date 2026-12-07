// Mog City: the boost's steam out of the tailpipes, for every car that boosts and has no plume of its own (the owner,
// 7 Dec: "when doug boosts in Mog City you see the steam or smoke coming from exhaust pipes, this should be rolled out
// platform wide for any car that boosts"). Dan's roadster and gt.js's cars (the Vantor GT, the Tensore) draw their own
// cold-gas plumes (rs.exhaustPlumes); every other car (a story's sheet car, a town fleet model on it, the kit's hero cars)
// gets this: white vapour (pursuit/vapor.js) streamed back from each tip while the boost is on, carried along with the car.
// Where the tips are: rs.exhaust (the tip objects a sheet car built, build-vehicle.js), else rs.exhaustTips ([x, y, z]
// in the car's own frame, +z its nose, +x its left: a hero car's own, glbcar.js), else the rear bumper's two corners
// (car.body). One instanced mesh for the whole effect.
//   const bx = createBoostExhaust(scene);  bx.update(dt, car, rs, boosting)
import * as THREE from 'three/webgpu';
import { createVapor } from './pursuit/vapor.js';

// (puffs a second from each tip; how fast they leave it (m/s, back along the car); their size, growth, life, opacity, drag;
// how much of the car's own speed they keep (near all: the steam stays on the car's tail at speed, in the chase view, as
// the roadster's plume does), and how fast they rise)
export const STEAM = { rate: 48, out: 4, outVar: 2, r: 0.11, grow: 3.4, life: 0.7, lifeVar: 0.25, a: 0.85, drag: 3.0, carry: 0.96, rise: [0.6, 1.4] };

export function createBoostExhaust(scene) {
  const v = createVapor(scene), _p = new THREE.Vector3();
  let acc = 0;
  // (the tips in the world: the sheet's own objects, the car's own frame's points, or the bumper's corners)
  const tipsOf = (car, rs) => {
    if (Array.isArray(rs?.exhaust) && rs.exhaust.length) return rs.exhaust.map((o) => { o.getWorldPosition(_p); return [_p.x, _p.y, _p.z]; });
    const B = car.body || { hx: 1.0, z0: -2.3 }, c = Math.cos(car.heading), s = Math.sin(car.heading);
    const local = Array.isArray(rs?.exhaustTips) && rs.exhaustTips.length ? rs.exhaustTips : [[B.hx * 0.42, 0.32, B.z0 + 0.05], [-B.hx * 0.42, 0.32, B.z0 + 0.05]];
    return local.map(([x, y, z]) => [car.position.x + x * c + z * s, car.position.y + y, car.position.z - x * s + z * c]);
  };
  return {
    vapor: v,
    update(dt, car, rs, on) {
      v.update(dt);
      if (!on || !car || !(dt > 0)) { acc = 0; return; }
      acc += dt * STEAM.rate;
      if (acc < 1) return;
      const n = Math.min(4, Math.floor(acc)); acc -= n;
      const fx = Math.sin(car.heading), fz = Math.cos(car.heading), vx = fx * (car.speed || 0) + (car.vx || 0), vz = fz * (car.speed || 0) + (car.vz || 0);
      for (const [x, y, z] of tipsOf(car, rs)) for (let i = 0; i < n; i++) {
        const sp = STEAM.out + Math.random() * STEAM.outVar, sx = (Math.random() - 0.5) * 1.2, sy = STEAM.rise[0] + Math.random() * (STEAM.rise[1] - STEAM.rise[0]);
        v.puff(x - fx * 0.05, y, z - fz * 0.05, vx * STEAM.carry - fx * sp + fz * sx, sy, vz * STEAM.carry - fz * sp - fx * sx,
          { r: STEAM.r, grow: STEAM.grow, life: STEAM.life + Math.random() * STEAM.lifeVar, a: STEAM.a, drag: STEAM.drag });
      }
    },
  };
}
