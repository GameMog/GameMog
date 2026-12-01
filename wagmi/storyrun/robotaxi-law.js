// Mog City story runner: the robotaxi's rules of the road (robotaxi.js), plain, for the tests (tests/hw-robotaxi.test.mjs).
export const mph = (v) => v * 0.44704;
// (the robotaxi brand: Waymo, named with the owner's written permission, 30 Nov; no Waymo logo or livery is drawn)
export const BRAND = 'Waymo';
// the car's own voice (the pack's `lines` override any): short, polite, maddening
export const LINES = {
  start: 'Please fasten your seat belt.', red: 'Stopping for a red light.', arrive: "You've arrived. Please check you have your belongings.",
  stop: 'Pulling over for your stop.', pull: 'Pulling over.', resume: 'Resuming your trip.', locked: 'Doors locked.', unlocked: 'Doors unlocked.',
  reroute: 'Finding a new route.', dest: 'Destination updated.', added: 'Stop added.', hazards: 'Hazard lights on.', door: 'For your safety, please stay inside the vehicle.',
};

// the pace the law allows: the limit; the stop at the end of the leg (sqrt(3 x metres left), the upstream ride's); a red
// (or an amber it can stop for) ahead: stopped a metre before its line; a bend: slow enough for it
export function lawSpeed({ v = 0, limit = mph(25), left = Infinity, bend = 0, signal = null } = {}) {
  let w = Math.min(limit, Math.sqrt(3 * Math.max(0, left)));
  if (bend > 0.5) w = Math.min(w, 4.5 + (1.2 - Math.min(1.2, bend)) * 6);
  // (at its line it stays at its line: a car crept a metre over it still waits for green, never runs it)
  if (signal && (signal.dist > -0.5 || (signal.dist > -4 && v < 2.5 && signal.phase === 'red'))) {
    const stopping = (v * v) / (2 * 4);
    const must = signal.phase === 'red' || (signal.phase === 'amber' && signal.dist > stopping + 1);
    if (must) w = signal.dist < 1.2 ? 0 : Math.min(w, Math.sqrt(2 * 3.2 * Math.max(0, signal.dist - 1)));
  }
  return Math.max(0, w);
}
// the turn ahead: +1 left, -1 right, 0 none (heading h = atan2(x, z): turning to the left raises it)
export function turnAt(h0, h1, min = 0.5) { let d = h1 - h0; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return Math.abs(d) < min ? 0 : d > 0 ? 1 : -1; }
// the signals a path passes through: [{ s, node, edge }] by distance along it. at(s) -> { x, z, h }; nodes: the road
// graph's junctions ({ x, z, signal }); edges: its edges ({ to, dx, dz, axisIndex }) to pick the arm it arrives by
// Each also carries `enter`: the distance along the path where it first comes within `box` m of the junction's middle,
// the stop line's place (the crosswalk's outer edge): a turning path's nearest point to the middle is part way round its
// turn, and a stop measured back from there had the car waiting angled across the crosswalk (q1, Hotel Week's 11)
export function signalsAlong(at, length, nodes, edges, { near = 9, step = 2, box = 11 } = {}) {
  const sig = nodes.filter((n) => n.signal);
  if (!sig.length || !(length > 0)) return [];
  const out = new Map(), first = new Map();
  for (let s = 0; s <= length; s += step) {
    const p = at(s);
    for (const n of sig) {
      if (Math.abs(n.x - p.x) > box || Math.abs(n.z - p.z) > box) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < box && !first.has(n)) first.set(n, s);
      const o = out.get(n); if (d < near && (!o || d < o.d)) out.set(n, { s, d, node: n });
    }
  }
  for (const o of out.values()) o.enter = Math.min(o.s, first.get(o.node) ?? o.s);
  const list = [...out.values()].sort((a, b) => a.s - b.s);
  for (const o of list) {
    const q = at(Math.max(0, o.s - 12)), fx = Math.sin(q.h), fz = Math.cos(q.h);
    let best = null, bd = -2;
    for (const e of edges) { if (e.to !== o.node) continue; const L = Math.hypot(e.dx, e.dz) || 1, dot = (e.dx * fx + e.dz * fz) / L; if (dot > bd) { bd = dot; best = e; } }
    o.edge = best; o.avenue = best ? best.axisIndex === 0 : true;
  }
  return list;
}


// a route as the city's planner gives it (lane points every few metres, a little jagged where lanes join) made fit to
// drive: Douglas-Peucker to `tol` m, then no two points nearer than `gap` m (the ends kept). A jagged line reads to the
// driver's spline as tight bends everywhere, and it crawled at a walking pace (the first test ride, 30 Nov)
export function simplifyPath(pts, tol = 1.2, gap = 6) {
  if (!Array.isArray(pts) || pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); const [ax, az] = pts[a], [bx, bz] = pts[b], L = Math.hypot(bx - ax, bz - az) || 1e-9;
    let best = -1, bd = 0;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (az - pts[i][1]) - (ax - pts[i][0]) * (bz - az)) / L; if (d > bd) { bd = d; best = i; } }
    if (best > 0 && bd > tol) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (!keep[i]) continue;
    const p = pts[i], q = out[out.length - 1];
    if (q && i !== pts.length - 1 && Math.hypot(p[0] - q[0], p[1] - q[1]) < gap) continue;
    if (q && i === pts.length - 1 && out.length > 1 && Math.hypot(p[0] - q[0], p[1] - q[1]) < gap * 0.5) out.pop();
    out.push(p);
  }
  return out.length >= 2 ? out : [pts[0], pts[pts.length - 1]];
}

// ---- the driven rides (hw-drive.js): the player at the wheel, the GPS's legs through the ride's places
// (a step's objective, written for a passenger ('**Ride** with Doug'), said for a driver)
export const driverObjective = (s) => String(s || '').replace(/\*\*Ride\*\*/g, '**Drive**').replace(/^Ride\b/, 'Drive');
// the ride's legs: its via places (passed within `viaR` m), its stops, the destination
export function legsOf({ via = [], stops = [], dest }) {
  return [...via.map((p) => ({ p, via: true })), ...stops.map((s) => ({ p: s.p, stop: s })), { p: dest, last: true }];
}
// a via leg is done when he is near it, or when he is past it: nearer the next place than the via place is
export function viaDone(me, via, next, r = 40) {
  const d = Math.hypot(me.x - via.x, me.z - via.z);
  if (d < r) return true;
  if (!next) return false;
  const dn = Math.hypot(me.x - next.x, me.z - next.z), vn = Math.hypot(via.x - next.x, via.z - next.z);
  return dn < vn - 60 && d < vn;
}

