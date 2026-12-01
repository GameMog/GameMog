(function () {
// js/sf-street-details.js
// San Francisco's street furniture from the road network (road-network.js), standing on the terrain (P2.10):
// - a signal mast on the near right corner of every signalised approach, its arm reaching over the lanes and its head
//   facing the drivers, lit by the junction's own phase (the lens material reads the mast's ground, the junction's
//   offset in the cycle and its right-of-way group: the same phases traffic.js obeys);
// - a stop sign on the near right corner of every approach with one (DataSF Stop Signs);
// - cobra-head lamps every LAMP_STEP m along the streets, on alternate sides, on the curb islands;
// - a fire hydrant on a corner of every junction;
// - Muni stops (GEO.muniStops, P4.4): a pole with a yellow band at the curb, and a glass shelter behind it where the
//   data says the stop has one and the sidewalk is wide enough;
// - overhead trolleybus wires (GEO.trolley: OSM trolley_wire=yes): a pair of wires 5.6 m over the curb lane of each
//   way the street runs, hung from span wires between poles on both curbs every TROLLEY_SPAN m;
// - parking meters along the curbs downtown (Financial District, SoMa, the Tenderloin, Chinatown);
// - the street trees of the DataSF Street Tree Inventory (GEO.trees, P4.5) that stand on a curb island, in five looks
//   (trees.js species: plane, ficus, palm, elm-like and fine-leaved broadleaf, conifer), sized by trunk diameter.
// No New York street furniture is built in San Francisco (steam stacks, scaffolding sheds, yellow-cab stands and NYC
// signage come from street-details.js and the NYC lot builders, which FEATURES leaves off).
// Returns what main.js expects of buildStreetDetails: { footprints (for traffic to keep clear of), signalClock }.

const { THREE } = window.NYC;
const { mergeGeometries } = window.NYC.Addons;
const { uniform, color, mix, smoothstep } = window.NYC.TSL;
const { blockAt, cityUniforms, CURB_H, createTrafficSignalLensMaterial } = window.NYC;

const LAMP_STEP = 30;
const TROLLEY_H = 5.6; // contact wires over the road
const TROLLEY_SPAN = 32; // span wires and their poles
const METER_STEP = 6.5; // one parking space
const METER_NHOODS = new Set(['Financial District/South Beach', 'South of Market', 'Tenderloin', 'Chinatown']);
const POLE_H = 6.4; // signal mast
const HEAD_Y = 5.42; // signal head centre above the mast's ground (the lens material's red / amber / green heights)

function buildSFStreetDetails(scene, network, buildingColliders = []) {
  const group = new THREE.Group();
  group.name = 'SFStreetDetails';
  const signalClock = uniform(0);
  const footprints = [];
  const T = window.NYC.Terrain;
  const groundAt = (x, z) => (T && T.loaded ? T.groundAt(x, z) : 0);
  // a spot on a real curb island (not a median), pad metres clear all round
  const onIsland = (x, z, pad = 0.5) => {
    for (const [ox, oz] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) {
      const b = blockAt(x + ox, z + oz);
      if (!b || b.median) return false;
    }
    return true;
  };
  // The first spot on an island from (x, z), stepping along (ax, az) and out along (bx, bz)
  const findSpot = (x, z, ax, az, bx, bz) => {
    for (const a of [0, 1, -1, 2, -2, 3]) {
      for (const b of [0, 0.6, 1.2, 1.8, 2.4]) {
        const px = x + ax * a + bx * b, pz = z + az * a + bz * b;
        if (onIsland(px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  };

  const dummy = new THREE.Object3D();
  const mats = {
    pole: [],
    arm: [],
    head: [],
    lens: [],
    lensBase: [],
    stopPole: [],
    stopPlate: [],
    lampPole: [],
    lampHead: [],
    hydrant: [],
    muniPole: [],
    muniBand: [],
    shelterFrame: [],
    shelterGlass: [],
    shelterAd: [],
    wire: [],
    trolleyPole: [],
    meterPost: [],
    meterHead: []
  };
  // (Mog City: which arm, in mats.arm, is each signal mast's (by its pole's index) and each lamp's, for the breakables)
  const mastArm = [], lampArm = [];
  const push = (list, x, y, z, ry, sx, sy, sz, rz = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  };

  // 1. Signals & 2. stop signs: on the right of each approach, just short of its crosswalk
  let signals = 0;
  let stops = 0;
  for (const e of network.edges) {
    const n = e.to;
    if (!n.signal && !e.stop) continue;
    const lx = e.sx + e.dx * e.len, lz = e.sz + e.dz * e.len; // the stop line, on the centreline
    const right = e.half + 0.9;
    const spot = findSpot(lx + e.rx * right, lz + e.rz * right, e.dx, e.dz, e.rx, e.rz);
    if (!spot) continue;
    const base = groundAt(spot.x, spot.z) + CURB_H;
    const facing = Math.atan2(-e.dx, -e.dz); // towards the drivers arriving
    footprints.push({ minX: spot.x - 0.3, maxX: spot.x + 0.3, minZ: spot.z - 0.3, maxZ: spot.z + 0.3 });
    if (n.signal) {
      signals++;
      push(mats.pole, spot.x, base + POLE_H / 2, spot.z, 0, 0.14, POLE_H, 0.14);
      // the arm reaches left over the lanes to above the middle one
      const lanes = e.lanes;
      const mid = lanes[Math.floor(lanes.length / 2)] || 0;
      const toX = lx + e.rx * mid, toZ = lz + e.rz * mid;
      const reach = Math.max(2, Math.min(9, Math.hypot(toX - spot.x, toZ - spot.z)));
      const ux = (toX - spot.x) / reach, uz = (toZ - spot.z) / reach;
      mastArm.push(mats.arm.length);
      push(mats.arm, spot.x + ux * reach / 2, base + POLE_H - 0.3, spot.z + uz * reach / 2, Math.atan2(ux, uz), 0.11, 0.11, reach);
      push(mats.head, spot.x + ux * reach, base + HEAD_Y, spot.z + uz * reach, facing, 1, 1, 1);
      mats.lens.push(dummy.matrix.clone());
      mats.lensBase.push(base, n.signalOffset || 0, e.axisIndex === 0 ? 1 : 0);
    } else {
      stops++;
      push(mats.stopPole, spot.x, base + 1.15, spot.z, 0, 0.06, 2.3, 0.06);
      push(mats.stopPlate, spot.x, base + 2.35, spot.z, facing, 1, 1, 1);
    }
  }

  // (stage 0, compiler 0.13: OSM's street lamps (1), hydrants (2) and benches (3), GEO.streetProps [x, z, kind, ...];
  // where the town maps its lamps, the drawn ones keep DATA_LAMP_CLEAR m off them; where it maps hydrants, only those)
  const SP = window.NYC.GEO.streetProps || [];
  const dataOf = (k) => { const o = []; for (let i = 0; i + 2 < SP.length; i += 3) if (SP[i + 2] === k) o.push([SP[i], SP[i + 1]]); return o; };
  const dataLamps = dataOf(1), dataHydrants = dataOf(2), dataBenches = dataOf(3);
  const DATA_LAMP_CLEAR = 20, LAMP_CELL = 20, lampCells = new Map();
  for (const [x, z] of dataLamps) {
    const k = Math.floor(x / LAMP_CELL) * 100000 + Math.floor(z / LAMP_CELL);
    if (!lampCells.has(k)) lampCells.set(k, []);
    lampCells.get(k).push([x, z]);
  }
  const nearDataLamp = (x, z) => {
    for (let gx = Math.floor(x / LAMP_CELL) - 1; gx <= Math.floor(x / LAMP_CELL) + 1; gx++) {
      for (let gz = Math.floor(z / LAMP_CELL) - 1; gz <= Math.floor(z / LAMP_CELL) + 1; gz++) {
        for (const [px, pz] of lampCells.get(gx * 100000 + gz) || []) if (Math.hypot(px - x, pz - z) < DATA_LAMP_CLEAR) return true;
      }
    }
    return false;
  };
  const lampAt = (spot, rx, rz, side) => {
    const base = groundAt(spot.x, spot.z) + CURB_H;
    const out = Math.atan2(-rx * side, -rz * side); // the arm leans out over the road
    push(mats.lampPole, spot.x, base + 4, spot.z, 0, 0.09, 8, 0.09);
    lampArm.push(mats.arm.length);
    push(mats.arm, spot.x - rx * side * 0.7, base + 7.98, spot.z - rz * side * 0.7, out, 0.07, 0.07, 1.4);
    dummy.position.set(spot.x - rx * side * 1.4, base + 7.9, spot.z - rz * side * 1.4);
    dummy.rotation.set(0, out, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mats.lampHead.push(dummy.matrix.clone());
    footprints.push({ minX: spot.x - 0.2, maxX: spot.x + 0.2, minZ: spot.z - 0.2, maxZ: spot.z + 0.2 });
  };

  // 3. Lamps along every street (each road once: its edges one way, or the only way of a one-way street)
  const seen = new Set();
  let lamps = 0;
  for (const e of network.edges) {
    const key = Math.min(e.from.id, e.to.id) + ':' + Math.max(e.from.id, e.to.id);
    if (seen.has(key) || e.bore) continue; // (not in tunnels, lit inside, or on bridges: grade-separation.js)
    seen.add(key);
    for (let s = LAMP_STEP / 2, k = 0; s < e.len; s += LAMP_STEP, k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const off = e.half + 0.6;
      const spot = findSpot(e.sx + e.dx * s + e.rx * off * side, e.sz + e.dz * s + e.rz * off * side, e.dx, e.dz, e.rx * side, e.rz * side);
      if (!spot) continue;
      if (dataLamps.length && nearDataLamp(spot.x, spot.z)) continue;
      lampAt(spot, e.rx, e.rz, side);
      lamps++;
    }
  }

  // 4. A hydrant on a corner of every junction (the first approach's right-hand corner, set back from it); a junction
  // with one of the town's own (below) within HYDRANT_CLEAR m has that one instead (a town that maps a few keeps the
  // rest of its junctions' own)
  const HYDRANT_CLEAR = 35;
  const nearDataHydrant = (x, z) => dataHydrants.some(([px, pz]) => Math.abs(px - x) < HYDRANT_CLEAR && Math.abs(pz - z) < HYDRANT_CLEAR && Math.hypot(px - x, pz - z) < HYDRANT_CLEAR);
  for (const n of network.nodes) {
    if (dataHydrants.length && nearDataHydrant(n.x, n.z)) continue;
    if (n.shape || !n.in || !n.in.length) continue;
    const e = n.in[0];
    const x = n.x - e.dx * (e.half + 6) + e.rx * (e.half + 0.5);
    const z = n.z - e.dz * (e.half + 6) + e.rz * (e.half + 0.5);
    const spot = findSpot(x, z, -e.dx, -e.dz, e.rx, e.rz);
    if (!spot) continue;
    push(mats.hydrant, spot.x, groundAt(spot.x, spot.z) + CURB_H + 0.38, spot.z, 0, 1, 1, 1);
  }

  // Directed edges by 20 m cell, sampled every 10 m: the edge nearest a point (optionally running within ~45 degrees of
  // a direction), with how far along it and to its right the point lies
  const EC = 20;
  const edgeGrid = new Map();
  for (const e of network.edges) {
    for (let t = 0; t <= e.len; t += 10) {
      const k = Math.floor((e.sx + e.dx * t) / EC) * 100000 + Math.floor((e.sz + e.dz * t) / EC);
      if (!edgeGrid.has(k)) edgeGrid.set(k, new Set());
      edgeGrid.get(k).add(e);
    }
  }
  const nearestEdge = (x, z, dx = 0, dz = 0, maxD = 15) => {
    let best = null;
    for (let gx = Math.floor(x / EC) - 1; gx <= Math.floor(x / EC) + 1; gx++) {
      for (let gz = Math.floor(z / EC) - 1; gz <= Math.floor(z / EC) + 1; gz++) {
        for (const e of edgeGrid.get(gx * 100000 + gz) || []) {
          if ((dx || dz) && e.dx * dx + e.dz * dz < 0.7) continue;
          const s = Math.max(0, Math.min(e.len, (x - e.sx) * e.dx + (z - e.sz) * e.dz));
          const px = e.sx + e.dx * s, pz = e.sz + e.dz * s;
          const d = Math.hypot(x - px, z - pz);
          if (d < maxD && (!best || d < best.d)) best = { e, s, d, off: (x - px) * e.rx + (z - pz) * e.rz };
        }
      }
    }
    return best;
  };

  // 4b. (stage 0) OSM's own lamps, hydrants and benches, each moved up to ~3 m onto the sidewalk (else left out), turned
  // to its nearest street
  let dataLampN = 0, dataHydrantN = 0;
  const benches = [];
  const snapIsland = (x, z) => (onIsland(x, z) ? { x, z } : findSpot(x, z, 1, 0, 0, 1) || findSpot(x, z, -1, 0, 0, -1));
  for (const [x, z] of dataLamps) {
    const spot = snapIsland(x, z);
    if (!spot) continue;
    const near = nearestEdge(spot.x, spot.z, 0, 0, 20);
    if (near && near.e.bore) continue;
    if (near) lampAt(spot, near.e.rx, near.e.rz, near.off >= 0 ? 1 : -1);
    else lampAt(spot, 1, 0, 1);
    lamps++;
    dataLampN++;
  }
  for (const [x, z] of dataHydrants) {
    const spot = snapIsland(x, z);
    if (!spot) continue;
    push(mats.hydrant, spot.x, groundAt(spot.x, spot.z) + CURB_H + 0.38, spot.z, 0, 1, 1, 1);
    dataHydrantN++;
  }
  for (const [x, z] of dataBenches) {
    const spot = snapIsland(x, z);
    if (!spot) continue;
    const near = nearestEdge(spot.x, spot.z, 0, 0, 25);
    // (its seat faces the street: the back away from it)
    const ry = near ? Math.atan2(-near.e.rx * (near.off >= 0 ? 1 : -1), -near.e.rz * (near.off >= 0 ? 1 : -1)) : 0;
    push(benches, spot.x, groundAt(spot.x, spot.z) + CURB_H, spot.z, ry, 1, 1, 1);
    footprints.push({ minX: spot.x - 0.85, maxX: spot.x + 0.85, minZ: spot.z - 0.85, maxZ: spot.z + 0.85 });
  }

  // 5. Muni stops: the pole at the curb on the stop's side of the street, a shelter 1.6 m behind it facing the road
  let muniStops = 0, shelters = 0;
  const M = window.NYC.GEO.muniStops || [];
  for (let i = 0; i < M.length; i += 3) {
    const near = nearestEdge(M[i], M[i + 1]);
    if (!near || near.e.bore) continue;
    const { e } = near;
    const side = near.off >= 0 ? 1 : -1;
    const sx = e.rx * side, sz = e.rz * side; // towards the stop's curb
    const cx = e.sx + e.dx * near.s, cz = e.sz + e.dz * near.s;
    const spot = findSpot(cx + sx * (e.half + 0.5), cz + sz * (e.half + 0.5), e.dx, e.dz, sx, sz);
    if (!spot) continue;
    const base = groundAt(spot.x, spot.z) + CURB_H;
    muniStops++;
    push(mats.muniPole, spot.x, base + 1.6, spot.z, 0, 0.055, 3.2, 0.055);
    push(mats.muniBand, spot.x, base + 2.3, spot.z, 0, 0.062, 0.45, 0.062);
    footprints.push({ minX: spot.x - 0.2, maxX: spot.x + 0.2, minZ: spot.z - 0.2, maxZ: spot.z + 0.2 });
    if (!M[i + 2]) continue;
    // the shelter: 3.6 m along the curb, 1.5 m deep, its back 2.4 m from the pole; every corner on the sidewalk
    const bx = spot.x + sx * 1.7, bz = spot.z + sz * 1.7;
    const corners = [[-1.8, -0.75], [1.8, -0.75], [-1.8, 0.75], [1.8, 0.75]].every(([a, o]) => onIsland(bx + e.dx * a + sx * o, bz + e.dz * a + sz * o, 0.2));
    if (!corners) continue;
    shelters++;
    const g = groundAt(bx, bz) + CURB_H;
    // a part a m along the curb, o m back from the shelter's middle, y m up; the unit box's x along the curb
    const R = (list, a, o, y, along, up, across) => push(list, bx + e.dx * a + sx * o, g + y, bz + e.dz * a + sz * o, Math.atan2(-e.dz, e.dx), along, up, across);
    R(mats.shelterFrame, 0, 0, 2.45, 3.7, 0.08, 1.6); // roof
    R(mats.shelterGlass, 0, 0.72, 1.3, 3.6, 2.1, 0.03); // back
    R(mats.shelterGlass, -1.78, 0.1, 1.3, 0.03, 2.1, 1.25); // ends
    R(mats.shelterAd, 1.78, 0.1, 1.25, 0.12, 1.9, 1.25); // the lit advert at one end
    for (const a of [-1.75, 1.75]) R(mats.shelterFrame, a, 0.72, 1.2, 0.08, 2.4, 0.08); // back posts
    footprints.push({ minX: bx - 1.9, maxX: bx + 1.9, minZ: bz - 1.9, maxZ: bz + 1.9 });
  }

  // 6. Trolleybus wires: per OSM way, the curb lane's offset of the road it follows (median over its length) for each
  //    way it runs; contact wire pairs (0.6 m apart) between samples every 8 m, span wires & poles every TROLLEY_SPAN m
  let wireKm = 0, trolleyPoles = 0;
  // wires are drawn as lines (a pixel wide at any distance, as thin wires look against the sky)
  const wireSeg = (ax, ay, az, bx, by, bz) => mats.wire.push(ax, ay, az, bx, by, bz);
  for (const tw of window.NYC.GEO.trolley || []) {
    const P = tw.pts;
    const samples = [];
    for (let i = 2; i < P.length; i += 2) {
      const ax = P[i - 2], az = P[i - 1], bx = P[i], bz = P[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let t = 0; t < L; t += 8) samples.push({ x: ax + ux * t, z: az + uz * t, ux, uz });
      if (i + 2 >= P.length) samples.push({ x: bx, z: bz, ux, uz });
    }
    if (samples.length < 2) continue;
    // which ways it runs: +1 along the drawing, -1 against it
    const ways = tw.oneway ? [tw.oneway] : [1, -1];
    for (const w of ways) {
      const offs = [];
      const halves = [];
      for (const p of samples) {
        const near = nearestEdge(p.x, p.z, p.ux * w, p.uz * w, 12);
        if (!near || near.e.bore) { p.skip = true; continue; }
        offs.push(Math.max(...near.e.lanes) + near.off * -1); // the curb lane, measured from the OSM line
        halves.push(near.e.half - near.off * -1);
      }
      if (offs.length < 2) continue;
      offs.sort((a, b) => a - b);
      halves.sort((a, b) => a - b);
      const off = offs[offs.length >> 1], half = halves[halves.length >> 1];
      let prev = null;
      samples.forEach((p, k) => {
        // to the right of the way's travel
        const rx = -p.uz * w, rz = p.ux * w;
        const y = groundAt(p.x, p.z) + TROLLEY_H;
        const cur = p.skip ? null : [p.x + rx * off, y, p.z + rz * off, rx, rz];
        if (prev && cur) {
          for (const o of [-0.3, 0.3]) wireSeg(prev[0] + prev[3] * o, prev[1], prev[2] + prev[4] * o, cur[0] + cur[3] * o, cur[1], cur[2] + cur[4] * o);
          wireKm += Math.hypot(cur[0] - prev[0], cur[2] - prev[2]) / 1000;
        }
        prev = cur;
        // a span wire from a pole on this way's curb across to the wires (every 4th sample: 32 m)
        if (cur && k % (TROLLEY_SPAN / 8) === 0) {
          const spot = findSpot(p.x + rx * (half + 0.5), p.z + rz * (half + 0.5), p.ux, p.uz, rx, rz);
          if (!spot) return;
          const base = groundAt(spot.x, spot.z) + CURB_H;
          push(mats.trolleyPole, spot.x, base + 3.8, spot.z, 0, 0.11, 7.6, 0.11);
          wireSeg(spot.x, base + 6.6, spot.z, cur[0] - rx * 0.6, y + 0.35, cur[2] - rz * 0.6);
          footprints.push({ minX: spot.x - 0.25, maxX: spot.x + 0.25, minZ: spot.z - 0.25, maxZ: spot.z + 0.25 });
          trolleyPoles++;
        }
      });
    }
  }

  // 7. Parking meters downtown: every METER_STEP m along both curbs, 12 m clear of the junctions (each road once)
  const RG = window.NYC.GEO.roadGraph;
  const LC = 40;
  const linkGrid = new Map();
  RG.links.forEach((l, li) => {
    const [a, b] = l;
    const x = (RG.nodes[2 * a] + RG.nodes[2 * b]) / 2, z = (RG.nodes[2 * a + 1] + RG.nodes[2 * b + 1]) / 2;
    const k = Math.floor(x / LC) * 100000 + Math.floor(z / LC);
    if (!linkGrid.has(k)) linkGrid.set(k, []);
    linkGrid.get(k).push([x, z, RG.nhoods[RG.linkNhood[li]]]);
  });
  const nhoodAt = (x, z) => {
    let best = null, bd = Infinity;
    for (let gx = Math.floor(x / LC) - 1; gx <= Math.floor(x / LC) + 1; gx++) {
      for (let gz = Math.floor(z / LC) - 1; gz <= Math.floor(z / LC) + 1; gz++) {
        for (const [lx, lz, nh] of linkGrid.get(gx * 100000 + gz) || []) {
          const d = (lx - x) ** 2 + (lz - z) ** 2;
          if (d < bd) { bd = d; best = nh; }
        }
      }
    }
    return best;
  };
  const meterRoads = new Set();
  for (const e of network.edges) {
    const key = Math.min(e.from.id, e.to.id) + ':' + Math.max(e.from.id, e.to.id);
    if (meterRoads.has(key) || e.bore || e.len < 30) continue;
    meterRoads.add(key);
    if (!METER_NHOODS.has(nhoodAt(e.sx + e.dx * e.len * 0.5, e.sz + e.dz * e.len * 0.5))) continue;
    for (const side of [1, -1]) {
      for (let s = 12; s < e.len - 12; s += METER_STEP) {
        const x = e.sx + e.dx * s + e.rx * side * (e.half + 0.45), z = e.sz + e.dz * s + e.rz * side * (e.half + 0.45);
        if (!onIsland(x, z, 0.3)) continue;
        const base = groundAt(x, z) + CURB_H;
        push(mats.meterPost, x, base + 0.55, z, 0, 0.035, 1.1, 0.035);
        push(mats.meterHead, x, base + 1.25, z, Math.atan2(e.rx * side, e.rz * side), 0.2, 0.32, 0.14);
      }
    }
  }

  // 8. Street trees: on a curb island, or moved onto the nearest one within TREE_SNAP m (tree pits sit at the curb, and
  //    the inventory's points and the 2016 curbs disagree by a metre or so), else left out and counted; turned at
  //    random, scaled by trunk diameter
  //    (3 in: a young tree at 0.42 of a mature park tree's size, 24 in and more: full size; palms keep most of their
  //    height whatever the diameter)
  //    A Hometown town in the warm band (tools/hometown/compile.py TREE_CLASS 6..10) adds royal, coconut and sabal palms
  //    (their trunk field a height share), sea grape, and clipped hedge blocks whose fourth field is their yaw (degrees)
  const SPECIES_OF = [0, 3, 4, 2, 5, 1, 6, 7, 8, 9, 10]; // tree-classes.json class -> trees.js species
  // (r7) a smooth 0..1 field over the ground: value noise on a `cell` m lattice (hashed corners, smoothstepped), for a
  // hedge's height and colour to drift along its run; and its colour from it: stretches lighter and yellower (new growth,
  // a different shrub) or darker
  const hedgeField = (x, z, cell, seed) => {
    const fx = x / cell, fz = z / cell, i = Math.floor(fx), j = Math.floor(fz);
    const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
    const sx = (fx - i) * (fx - i) * (3 - 2 * (fx - i)), sz = (fz - j) * (fz - j) * (3 - 2 * (fz - j));
    const a = h(i, j) + (h(i + 1, j) - h(i, j)) * sx, b = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * sx;
    return a + (b - a) * sz;
  };
  const hedgeTint = (x, z) => {
    const f = hedgeField(x, z, 15, 3);
    return f > 0.55 ? [0x6f8c3c, Math.min(0.6, (f - 0.55) * 1.5)] : f < 0.3 ? [0x2c4420, Math.min(0.5, (0.3 - f) * 1.6)] : null;
  };
  const HEDGE = 10;
  const TREE_SNAP = 2;
  const sites = [];
  let offSidewalk = 0, snapped = 0;
  const TR = window.NYC.GEO.trees || [];
  const mountainWest = window.NYC.PkgBuildings?.pkgRegion?.() === 'mountain', SPRUCE = window.NYC.TREE_SPRUCE ?? 5;
  for (let i = 0; i < TR.length; i += 4) {
    let x = TR[i], z = TR[i + 1];
    const cls = TR[i + 2], dbh = TR[i + 3];
    if (!blockAt(x, z)) {
      let best = null;
      for (let r = 0.5; r <= TREE_SNAP && !best; r += 0.5) {
        for (let k = 0; k < 8 && !best; k++) {
          const px = x + Math.cos((k * Math.PI) / 4) * r, pz = z + Math.sin((k * Math.PI) / 4) * r;
          if (blockAt(px, pz) && blockAt(px + Math.cos((k * Math.PI) / 4) * 0.4, pz + Math.sin((k * Math.PI) / 4) * 0.4)) best = [px + Math.cos((k * Math.PI) / 4) * 0.4, pz + Math.sin((k * Math.PI) / 4) * 0.4];
        }
      }
      if (!best) { offSidewalk++; continue; }
      [x, z] = best;
      snapped++;
    }
    if (cls === HEDGE) {
      // (a yaw of 180 or more: a hedge wall, the compiler's 0.8.2 hedges along the main roads and round the car parks:
      // r7: 2.6 m blocks 1.15 m thick and 1.8 to 2.2 m tall, the height drifting along the run (hedgeField: a smooth
      // field over the ground, so neighbouring blocks differ by centimetres and a run rises and dips over tens of
      // metres), not one 2.4 m wall; an older engine draws it as a plain hedge)
      const wall = dbh >= 180;
      const hgt = wall ? 1.8 + 0.42 * (0.65 * hedgeField(x, z, 11, 1) + 0.35 * hedgeField(x, z, 4.5, 2)) : 0;
      sites.push({ x, y: groundAt(x, z) + CURB_H - 0.05, z, scale: 1, sx: wall ? 1.15 : 1, sz: wall ? 1.15 : 1, sy: wall ? hgt / 1.7 : 1,
        species: SPECIES_OF[cls], yaw: ((dbh % 180) * Math.PI) / 180, tier: 2, exact: true, wall, mix: hedgeTint(x, z) });
      continue;
    }
    const s = cls === 2 ? 0.75 + Math.min(dbh, 30) / 120 : cls >= 6 && cls <= 8 ? 0.78 + Math.min(dbh, 42) / 110 : cls === 9 ? 0.75 + Math.min(dbh, 42) / 90
      : Math.min(1, 0.36 + dbh / 40);
    const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    let species = SPECIES_OF[cls] ?? 2;
    // (montana: a mountain-west town's yards are spruce among the cottonwoods and ashes: its ficus (no ficus grows there)
    // a spruce or an elm-like cottonwood, a fifth of its planes spruces, its conifers spruces (trees.js 11, a dense spire;
    // the open pine, 5, read as a dead snag there))
    if (mountainWest && (cls === 0 || cls === 1 || cls === 4)) {
      const q = Math.abs(Math.sin(x * 4.1414 + z * 9.1731) * 24634.6345) % 1;
      species = cls === 4 ? SPRUCE : cls === 1 ? (q < 0.55 ? SPRUCE : 2) : q < 0.2 ? SPRUCE : species;
    }
    sites.push({ x, y: groundAt(x, z) + CURB_H, z, scale: s, species, yaw: r * Math.PI * 2, tier: 1 });
  }
  // (a Hometown town: its tree levels by the graphics tier, and (r14) no shadow from a level beyond the cascades' reach, no
  // far tree well outside the view; trees.js)
  const town = document.documentElement.dataset.city === 'pkg';
  // (Hotel Week round 2: a phone's too, as a town's, with its street trees hidden beyond PHONE_PROFILE.treeFar m: on the
  // Fold ~1.5 M triangles of street trees a frame, most of them whole-crown cards far down the hills)
  const phone = !!window.NYC.quality?.phone, lean = town || phone;
  const treeField = sites.length && window.NYC.createTreeField ? window.NYC.createTreeField(scene, sites, { tierLod: lean, shadowReach: town, viewCull: lean, far: phone ? window.NYC.PHONE_PROFILE?.treeFar : null }) : null;
  if (treeField) group.add(treeField.group);

  // Meshes: one instanced mesh per part
  const metal = new THREE.MeshStandardNodeMaterial({ color: 0x5b6067, roughness: 0.5, metalness: 0.7 });
  const housing = new THREE.MeshStandardNodeMaterial({ color: 0x2a2f2a, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
  const lampGlow = new THREE.MeshBasicNodeMaterial();
  lampGlow.colorNode = mix(color(0x8f918c), color(0xfff1d6).mul(2.1), smoothstep(0.4, 1.1, cityUniforms.uInteriorGlow));
  const stopRed = new THREE.MeshStandardNodeMaterial({ color: 0xb3121b, roughness: 0.45, side: THREE.DoubleSide });
  const hydrantMat = new THREE.MeshStandardNodeMaterial({ color: 0xe8e4da, roughness: 0.5, metalness: 0.2 });
  const lensMat = createTrafficSignalLensMaterial(true, signalClock, true);

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  // signal head: housing (lenses on both faces, see street-details.js) over 3 lenses
  const HEAD_D = 0.28;
  const LENS_Y = [0.36, 0, -0.36];
  const headGeo = mergeGeometries([new THREE.BoxGeometry(0.4, 1.12, HEAD_D), new THREE.BoxGeometry(0.07, 0.4, 0.07).translate(0, 0.76, 0)].map((g) => g.toNonIndexed()));
  const lensGeo = mergeGeometries(LENS_Y.flatMap((ly) => [
    new THREE.CircleGeometry(0.145, 16).translate(0, ly, HEAD_D / 2 + 0.004),
    new THREE.CircleGeometry(0.145, 16).rotateY(Math.PI).translate(0, ly, -HEAD_D / 2 - 0.004)
  ]));
  const plateGeo = mergeGeometries([
    new THREE.CircleGeometry(0.38, 8).rotateZ(Math.PI / 8).translate(0, 0, 0.02),
    new THREE.CircleGeometry(0.38, 8).rotateZ(Math.PI / 8).rotateY(Math.PI).translate(0, 0, -0.02)
  ]);
  // (the cobra head closed underneath by its lens: the open dome alone showed only its rim from the pavement, a white
  // crescent that read as floating off the arm (Hotel Week q1, beat 11))
  const lampHeadGeo = mergeGeometries([new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.CircleGeometry(1, 12).rotateX(Math.PI / 2)]).scale(0.3, 0.16, 0.65);
  const hydrantGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.14, 0.17, 0.62, 10),
    new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.31, 0),
    new THREE.CylinderGeometry(0.06, 0.06, 0.42, 6).rotateZ(Math.PI / 2).translate(0, 0.08, 0)
  ].map((g) => g.toNonIndexed()));

  const add = (geo, mat, list, name, cast = true, attr = null) => {
    if (!list.length) return null;
    if (attr) geo.setAttribute(attr.name, new THREE.InstancedBufferAttribute(new Float32Array(attr.data), attr.size));
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  // (Mog City: the meshes kept by name, for the breakables below)
  const inst = {};
  inst.pole = add(unitCyl, metal, mats.pole, 'SignalPoles');
  inst.arm = add(unitBox, metal, mats.arm, 'SignalArms');
  inst.head = add(headGeo, housing, mats.head, 'SignalHeads');
  inst.lens = add(lensGeo, lensMat, mats.lens, 'SignalLenses', false, { name: 'signalBase', data: mats.lensBase, size: 3 });
  inst.stopPole = add(unitCyl, metal, mats.stopPole, 'StopSignPoles');
  inst.stopPlate = add(plateGeo, stopRed, mats.stopPlate, 'StopSigns');
  inst.lampPole = add(unitCyl, metal, mats.lampPole, 'LampPoles');
  inst.lampHead = add(lampHeadGeo, lampGlow, mats.lampHead, 'LampHeads', false);
  inst.hydrant = add(hydrantGeo, hydrantMat, mats.hydrant, 'Hydrants');
  // (stage 0) a park bench: seat, back and a leg frame, 3 boxes (36 triangles), one draw call; its seat faces +z
  if (benches.length) {
    const benchGeo = mergeGeometries([
      new THREE.BoxGeometry(1.7, 0.07, 0.46).translate(0, 0.45, 0),
      new THREE.BoxGeometry(1.7, 0.36, 0.05).translate(0, 0.72, -0.21),
      new THREE.BoxGeometry(1.5, 0.42, 0.36).translate(0, 0.21, -0.02)
    ].map((g) => g.toNonIndexed()));
    const benchMat = new THREE.MeshStandardNodeMaterial({ color: 0x5b4636, roughness: 0.8 });
    inst.bench = add(benchGeo, benchMat, benches, 'Benches');
  }
  // Muni: a dark-grey pole with a yellow band; shelters: grey frame, see-through glass, an advert lit at night
  const muniYellow = new THREE.MeshStandardNodeMaterial({ color: 0xf2c230, roughness: 0.5 });
  const frame = new THREE.MeshStandardNodeMaterial({ color: 0x45494e, roughness: 0.45, metalness: 0.6 });
  const glass = new THREE.MeshStandardNodeMaterial({ color: 0xbcd0d8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
  const advert = new THREE.MeshStandardNodeMaterial({ roughness: 0.3 });
  advert.colorNode = color(0xd8d2c4);
  advert.emissiveNode = color(0xfff3dc).mul(smoothstep(0.4, 1.1, cityUniforms.uInteriorGlow).mul(0.9).add(0.08));
  const wireMat = new THREE.LineBasicNodeMaterial({ color: 0x2a2c2e });
  const meterMat = new THREE.MeshStandardNodeMaterial({ color: 0x3a3e42, roughness: 0.5, metalness: 0.5 });
  inst.muniPole = add(unitCyl, frame, mats.muniPole, 'MuniStopPoles');
  inst.muniBand = add(unitCyl, muniYellow, mats.muniBand, 'MuniStopBands');
  add(unitBox, frame, mats.shelterFrame, 'MuniShelterFrames');
  add(unitBox, glass, mats.shelterGlass, 'MuniShelterGlass', false);
  add(unitBox, advert, mats.shelterAd, 'MuniShelterAdverts');
  if (mats.wire.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(mats.wire, 3));
    const lines = new THREE.LineSegments(g, wireMat);
    lines.name = 'TrolleyWires';
    group.add(lines);
  }
  add(unitCyl, metal, mats.trolleyPole, 'TrolleyPoles');
  inst.meterPost = add(unitCyl, meterMat, mats.meterPost, 'ParkingMeterPosts', false);
  inst.meterHead = add(unitBox, meterMat, mats.meterHead, 'ParkingMeterHeads', false);

  // (Mog City) What a car knocks over (window.NYC.breakables, wagmi/crash/props.js), in New York's form
  // (js/street-details.js): each a kind, where its foot stands (x, y, z), how far round it is solid (r), and the
  // instances drawing it ([instanced mesh, index] pairs; the crash finds them again in the culling's chunks itself).
  // The signal masts, lamps, stop signs and Muni poles snap and fall, the hydrants and the parking meters fly, the
  // street trees are solid, as New York's are
  const breakables = [];
  {
    const at = (m) => [m.elements[12], m.elements[14]];
    const foot = (x, z) => groundAt(x, z) + CURB_H;
    const parts = (...p) => p.filter(([mesh]) => mesh);
    mats.pole.forEach((m, k) => {
      const [x, z] = at(m);
      breakables.push({ kind: 'mast', x, y: foot(x, z), z, r: 0.2, h: POLE_H, parts: parts([inst.pole, k], [inst.arm, mastArm[k]], [inst.head, k], [inst.lens, k]) });
    });
    mats.lampPole.forEach((m, k) => {
      const [x, z] = at(m);
      breakables.push({ kind: 'cobra', x, y: foot(x, z), z, r: 0.18, h: 8.4, parts: parts([inst.lampPole, k], [inst.arm, lampArm[k]], [inst.lampHead, k]) });
    });
    mats.stopPole.forEach((m, k) => {
      const [x, z] = at(m);
      breakables.push({ kind: 'post', x, y: foot(x, z), z, r: 0.16, h: 2.8, parts: parts([inst.stopPole, k], [inst.stopPlate, k]) });
    });
    mats.muniPole.forEach((m, k) => {
      const [x, z] = at(m);
      breakables.push({ kind: 'post', x, y: foot(x, z), z, r: 0.16, h: 3.2, parts: parts([inst.muniPole, k], [inst.muniBand, k]) });
    });
    mats.hydrant.forEach((m, k) => {
      const [x, z] = at(m);
      breakables.push({ kind: 'hydrant', x, y: foot(x, z), z, r: 0.26, parts: parts([inst.hydrant, k]) });
    });
    // (stage 0: OSM's benches fly, as New York's plaza benches do: a box turned with them)
    if (inst.bench) benches.forEach((m, k) => {
      const e = m.elements;
      breakables.push({ kind: 'bench', x: e[12], y: e[13], z: e[14], r: 0.3, w: 1.75, d: 0.5, yaw: Math.atan2(e[8], e[10]), parts: [[inst.bench, k]] });
    });
    mats.meterPost.forEach((m, k) => {
      const [x, z] = at(m);
      breakables.push({ kind: 'mailbox', x, y: foot(x, z), z, r: 0.2, parts: parts([inst.meterPost, k], [inst.meterHead, k]) });
    });
    // (the trees: their trunks, a little over their radius, sized as trees.js grows them)
    for (const t of sites) breakables.push({ kind: 'tree', x: t.x, y: t.y, z: t.z, r: t.species === HEDGE ? (t.wall ? 0.75 : 0.55) : 0.3 * (t.scale || 1) + 0.05, solid: true });
  }

  const sceneObstacles = footprints.concat(sites.map(p => ({ minX:p.x-.65,maxX:p.x+.65,minZ:p.z-.65,maxZ:p.z+.65 })));
  for (const matrix of [...mats.hydrant,...mats.meterPost]) {
    const x=matrix.elements[12],z=matrix.elements[14];
    sceneObstacles.push({minX:x-.3,maxX:x+.3,minZ:z-.3,maxZ:z+.3});
  }
  const sidewalkScenes = window.NYC.buildSidewalkScenes(group, network, buildingColliders, sceneObstacles);

  scene.add(group);
  // (Mog City: what the street crowd steps round (wagmi/street) and what a car knocks over (wagmi/crash), as New York's
  // street-details.js publishes them)
  window.NYC.streetFootprints = footprints;
  window.NYC.breakables = breakables;
  console.info(`[details] ${sites.length} street trees (${snapped} moved up to ${TREE_SNAP} m onto the sidewalk, ${offSidewalk} further off left out)`);
  if (SP.length) console.info(`[details] OSM street props: ${dataLampN} of ${dataLamps.length} lamps, ${dataHydrantN} of ${dataHydrants.length} hydrants, ${benches.length} of ${dataBenches.length} benches`);
  console.info(`[details] ${signals} signal masts, ${stops} stop signs, ${lamps} lamps, ${mats.hydrant.length} hydrants, ${muniStops} Muni stops (${shelters} shelters), ${wireKm.toFixed(1)} km of trolley wire pairs on ${trolleyPoles} poles, ${mats.meterHead.length} parking meters`);
  return { group, footprints, signalClock, trees: treeField, sidewalkScenes };
}

Object.assign(window.NYC, { buildSFStreetDetails });
})();
