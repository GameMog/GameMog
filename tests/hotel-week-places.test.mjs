// Hotel Week, the places crew: the story's places on San Francisco's grid, the Clift on its corner, the set rooms, the
// clock in a set's windows (HotelWeek/PLACES.md).
//   node --test tests/hotel-week-places.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { SF_PLACES } = await import('../wagmi/world/places-sf.js');
// (real brands the build never names; the owner licensed GTA VI, Waymo, the Clift Royal Sonesta and PlayStation on 30 Nov,
// so the hotel's name may be on its signs, but Reddit and every other brand may not)
const BRANDS = /\b(Reddit|Hilton|Marriott|Hyatt|Uber|Lyft|Cruise|Xbox|Nintendo)\b/;
const KEYS = ['halcyon', 'reyes-market', 'larkin-coffee', 'noodle-counter', 'cold-storage', 'city-hall', 'fidi-restaurant', 'soma-building', 'glass-house', 'bridge-lot', 'body-shop', 'jake-house', 'post-clinic', 'bakery-embarcadero', 'hospital'];

test("the story's places are on the map: every key the brief names, on the real grid, named by their streets only", () => {
  const geo = read('cities/sf/js/sf-geodata.js');
  const box = JSON.parse(geo.match(/"box":(\{[^}]*\})/)[1]);
  for (const k of KEYS) {
    const p = SF_PLACES[k];
    assert.ok(p, k);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), k);
    assert.doesNotMatch(p.name, BRANDS, k);
    // (all inside the core box but the lot under the bridge's south tower, out on the region's ground, a foot place)
    if (k === 'bridge-lot') assert.ok(p.foot && p.x < box.x0, k);
    else assert.ok(p.x > box.x0 && p.x < box.x1 && p.z > box.z0 && p.z < box.z1, k);
  }
  // (the hotel on Geary west of Taylor: the junction (-832.4, 197.7) by the road graph; its door a foot place on the front)
  assert.ok(SF_PLACES.halcyon.x < -832 && SF_PLACES.halcyon.z > 190 && SF_PLACES['halcyon-door'].foot);
});

test('the Clift: the hotel on the corner of Geary & Taylor, built to a phone budget, its own name only', () => {
  const lm = read('cities/sf/js/landmarks.js');
  const at = lm.indexOf("model('The Clift'"), block = lm.slice(lm.indexOf('Hotel Week: The Clift'), lm.indexOf("}, { yaw: -0.1555, centre: 'site' });", at));
  assert.ok(at > 0 && block.length > 1000);
  assert.match(lm, /const site = \(name\) => LANDMARK_SITES\[name\] \|\| INVENTED_SITES\[name\];/);
  assert.doesNotMatch(block, BRANDS);
  assert.match(block, /fillText\('T H E   C L I F T'/);
  assert.doesNotMatch(lm, /HALCYON|Halcyon'/);
  assert.match(block, /getContext\('2d', \{ willReadFrequently: true \}\)/);
  // (the lot: the DataSF footprint on the corner, 42 m square, its centre south-west of the junction)
  const [, cx, cz] = block.match(/const cx = (-?[\d.]+), cz = (-?[\d.]+)/).map(Number);
  assert.ok(cx < -832.4 && cz > 197.7 && Math.hypot(cx + 858, cz - 232) < 5);
});

test('the set rooms: every Hotel Week room in ROOMS, each with its marks and its shots, no real brand on a sign', async () => {
  const rooms = read('wagmi/storyrun/rooms.js'), hw = read('wagmi/storyrun/rooms-hw.js');
  assert.match(rooms, /import \{ HW_ROOMS \} from '\.\/rooms-hw\.js';/);
  assert.match(rooms, /export const ROOMS = \{[^}]*\.\.\.HW_ROOMS, stage \}/);
  const names = ['hotel-lobby', 'hotel-elevator', 'hotel-hallway-14', 'room-1412', 'reyes-market', 'noodle-counter', 'city-hall-rotunda', 'glass-house-reception', 'hospital-room', 'bakery', 'jake-kitchen', 'body-shop-booth', 'cold-storage-office', 'fidi-restaurant',
    // (hwsr places-2: Act II's flower shop back room and the hospital's corridor)
    'flower-shop-back', 'hospital-corridor',
    // (hwsr places-3: Park's office and the cold-storage freezer floor)
    'park-office', 'cold-storage-floor',
    // (Goonstown: Jensen Wong's garage under the Mega Corp tower)
    'mega-garage',
    // (Goonstown Act II: Room 1413, next door to 1412)
    'room-1413'];
  const list = hw.slice(hw.indexOf('export const HW_ROOMS'));
  for (const n of names) assert.ok(list.includes(`'${n}'`) || list.includes(` ${n},`), n);
  assert.equal((hw.match(/\n {4}shots: \{ wide: /g) || []).length, names.length);
  assert.equal((hw.match(/\n {4}marks: \{/g) || []).length, names.length);
  assert.doesNotMatch(hw, BRANDS);
  // (only the keynote stage gives the people's key its own colour: tests/hero-clips.test.mjs)
  assert.doesNotMatch(hw, /\b(keyColor|fillColor)\s*:/);
  // (the phone's cost: the canvases drawn here are willReadFrequently, every room shares its materials for the bake)
  assert.match(hw, /getContext\('2d', \{ willReadFrequently: true \}\)/);
  assert.equal((hw.match(/^ {2}share\(K\);$/gm) || []).length, names.length);
  // (Room 1412's things the master prompt names)
  const r = hw.slice(hw.indexOf('function room1412'), hw.indexOf('function ultrasound'));
  for (const thing of ['laptop', 'TV', 'console', 'usb', 'controller', 'suitcase', 'bed', 'nightstand', 'DO NOT', 'chain', 'water', 'ultra', 'timeWindow']) assert.ok(r.toLowerCase().includes(thing.toLowerCase()), thing);
  // (Reyes Market's: the four vegetables' bins and the recorder under the counter)
  const m = hw.slice(hw.indexOf('function reyesMarket'), hw.indexOf('function noodleCounter'));
  for (const v of ["'broccoli'", "'tomatoes'", "'peppers'", "'avocados'", 'recorder']) assert.ok(m.includes(v), v);
});

test("the clock in a set: phaseOf reads a scene's time, day and weather into the hour's light", async () => {
  const src = read('wagmi/storyrun/setkit.js');
  const body = src.slice(src.indexOf('const PHASES = {'), src.indexOf('// the sky through a window at a phase'));
  const { lookAt } = await import('../wagmi/storyrun/clock.js');
  const ctx = { clockLook: lookAt }; vm.createContext(ctx);
  vm.runInContext(body.replace(/export /g, '') + '\nthis.phaseOf = phaseOf; this.clockHours = clockHours;', ctx);
  const at = (time, more = {}) => ctx.phaseOf({ time, ...more });
  assert.equal(at('02:10').phase, 'late'); assert.equal(at('02:10').mood, 'night');
  assert.equal(at('05:40').phase, 'dawn');
  assert.equal(at('07:45').phase, 'fog'); assert.ok(at('07:45').veil > 0.3);
  assert.equal(at('07:45', { weather: 'clear' }).veil, 0);
  assert.equal(at('12:00').phase, 'day'); assert.equal(at('12:00').mood, 'day');
  // (round 3, the June sun (sunset 20:35): 17:00 a blue sky over a warming sun, the golden light from 17:30, the amber sky
  // from 19:18, dusk after the sunset)
  assert.equal(at('17:00').phase, 'day'); assert.ok(at('17:00').warm > 0.2 && at('17:00').warm < at('18:48').warm);
  assert.equal(at('18:48').phase, 'golden'); assert.equal(at('18:48').mood, 'golden'); assert.equal(at('18:48').amber, false); assert.equal(at('19:45').amber, true);
  assert.equal(at('21:00').phase, 'dusk'); assert.equal(at('21:00').mood, 'night'); assert.ok(at('21:00').lit);
  assert.equal(at('23:30').phase, 'night');
  // (Day Six rains; Day Five is overcast; a story's `light` wins the mood)
  assert.ok(at('21:00', { day: 6 }).rain); assert.equal(at('12:00', { day: 5 }).weather, 'overcast');
  assert.equal(at('12:00', { light: 'night' }).mood, 'night');
  // (no time and no light: the kit's own mood, as every older room had it)
  assert.equal(ctx.phaseOf({}, { night: true }).phase, 'night'); assert.equal(ctx.phaseOf({}, { golden: true }).phase, 'golden'); assert.equal(ctx.phaseOf({}).phase, 'day');
  assert.equal(ctx.clockHours('7:30'), 7.5); assert.equal(ctx.clockHours('x'), null);
});
