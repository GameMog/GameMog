#!/usr/bin/env node
// Hotel Week fix 3 (the owner stuck in the Marina, M10, 2 Dec): every place the story sends the player to on foot or by
// car must be where the ground controllers let him stand: inside San Francisco's detailed core, or in a lot the runner
// opens a pocket of ground for (runner.js stageActIILot, cities/sf/js/controllers.js groundPockets). Node only, from the
// generated world. Exit 1 on any place outside both.
//   node tools/storyrun/hw-reach-check.mjs [--world tools/storyrun/test-packs/hotel-week/world.json]
import fs from 'node:fs';
import { SF_PLACES } from '../../wagmi/world/places-sf.js';
const a = process.argv.slice(2), i = a.indexOf('--world'), WORLD = i < 0 ? 'tools/storyrun/test-packs/hotel-week/world.json' : a[i + 1];
// (the core: the measured land rings' box, approximately (cities/sf/js/city-config.js ISLAND_BOUNDS, at run time); the
// lots that open their own ground there)
const CORE = { minX: -2575, maxX: 1900, minZ: -1750, maxZ: 4300 }, POCKETS = new Set(['bridge-lot']);
const w = JSON.parse(fs.readFileSync(WORLD, 'utf8')), all = { ...SF_PLACES };
for (const [k, v] of Object.entries(w.places || {})) if (v && Array.isArray(v.at)) all[k] = { x: v.at[0], z: v.at[1], name: v.name };
const bad = [];
for (const m of w.missions) { const s = JSON.stringify(m.steps); for (const r of new Set([...s.matchAll(/"@([a-z0-9-]+)"/g)].map((x) => x[1]))) {
  const p = all[r]; if (!p) continue;
  const inCore = p.x >= CORE.minX && p.x <= CORE.maxX && p.z >= CORE.minZ && p.z <= CORE.maxZ;
  if (!inCore && !POCKETS.has(r)) bad.push({ mission: m.id, place: r, x: Math.round(p.x), z: Math.round(p.z), name: p.name }); } }
console.log(JSON.stringify({ checked: w.missions.length, outsideCore: bad }));
process.exit(bad.length ? 1 : 0);
