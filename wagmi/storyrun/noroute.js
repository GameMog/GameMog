// The test drive's way on when the GPS has no route (a hometown's drive: the Create test drive stalled at "Groceries,
// step 2 drive, 971 m left, no progress 90 s" while the autopilot idled every frame on gps.route null).
// A step that wants him somewhere and has had no route for `after` s (5) is given the straight line to the step's own
// target (the runner's M.dest, or the GPS's dest); after `place` s more (7) with no headway along it, the car (or he, on
// foot) is put on the mark, noted once. Pure: autopilot.js feeds it each frame and does the moving.
//   const nr = noRoute({ after: 5, place: 7 });
//   nr.step({ t, key, route, target: { x, z } | null, pos: { x, z } }) -> { route: [[x,z],[x,z]] | null, place: { x, z, h } | null, note }
export function noRoute({ after = 5, place = 7, headway = 3 } = {}) {
  let key = null, since = null, best = Infinity, bestT = 0, placed = false;
  return {
    step({ t, key: k, route, target, pos }) {
      if (k !== key) { key = k; since = null; best = Infinity; bestT = t; placed = false; }
      // (a route of its own: nothing to do, and the clock starts again)
      if (route && route.length >= 2) { since = null; return { route: null, place: null, note: null }; }
      if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.z)) { since = null; return { route: null, place: null, note: null }; }
      if (since == null) { since = t; best = Infinity; bestT = t; }
      if (t - since < after) return { route: null, place: null, note: null };
      const d = Math.hypot(target.x - pos.x, target.z - pos.z);
      const line = [[pos.x, pos.z], [target.x, target.z]];
      const first = best === Infinity;
      if (d < best - headway) { best = d; bestT = t; }
      // (no headway along the straight line for `place` s: on the mark, once a step)
      if (!placed && t - bestT >= place) {
        placed = true;
        const h = Math.atan2(target.x - pos.x, target.z - pos.z);
        return { route: line, place: { x: target.x, z: target.z, h }, note: `no route ${Math.round(t - since)} s: put on the mark (${Math.round(d)} m)` };
      }
      return { route: line, place: null, note: first ? `no route ${after} s: the straight line to the step's target (${Math.round(d)} m)` : null };
    },
  };
}
