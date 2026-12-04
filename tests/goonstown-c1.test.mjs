// Goonstown Phase C1 (Mandi's entrance, the Goon Squad, the first chase in Lucy's car): what the engine must keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test("C1: the passenger gunner shoots cars, never people: its only hit is the chase's own shoot() on a car", () => {
  const g = src('wagmi/storyrun/gunner.js');
  assert.match(g, /chase\?\.\(\)\?\.shoot\?\.\(c\.i, \{ hp \}\)/);
  assert.doesNotMatch(g, /combat|takeHit|ragdoll|cast\.get/);
  // (her arc: behind her and out to her side, never across the driver or over the bonnet)
  assert.match(g, /if \(fwd > 0\.55 \|\| right < -0\.35\) continue;/);
});

test('C1: a chase car hit by the gunner loses a tyre for good and takes the damage as his', () => {
  const p = src('wagmi/pursuit/index.js');
  assert.match(p, /shoot\(i, \{ hp = 34, kick = 0\.9 \} = \{\}\)/);
  assert.match(p, /P\.flat = \(P\.flat \|\| 0\) \+ 1;/);
  assert.match(p, /damage\(P, hp \/ 5\.5 \+ 4, 'hero'\);/);
  assert.match(p, /vmaxOf\(ch\) \* \(P\.flat \? Math\.max\(0\.45, 1 - 0\.22 \* P\.flat\) : 1\)/);
  // (a crew in more than one car, and the chase's own words when it is lost)
  assert.match(p, /if \(ch\.models && ch\.models\.length\) ch\.model = ch\.models\[i % ch\.models\.length\];/);
  assert.match(p, /hud\.say\(ch\.lostLine \|\|/);
});

test("C1: Lucy's company car is Mog City's own white electric car, a story car with both seats and the story's plate", () => {
  const h = src('wagmi/storyrun/vehicles/hotel-cars.js');
  assert.match(h, /'mc-roadster': \{ noun: 'electric car'[^}]*electric: true, roadster: true \}/);
  assert.match(h, /seats: \{ driver, passenger, rear: null \}/);
  assert.match(h, /plate: meta\.plate \|\| 'MEGA 7'/);
  assert.match(src('wagmi/roadster.js'), /o\.plate \? String\(o\.plate\)/);
});

test('C1: a ride seats `passenger` beside the hero at the wheel, wakes the car screen, and an all-wrecked crew is shaken off', () => {
  const d = src('wagmi/storyrun/hw-drive.js');
  assert.match(d, /if \(d\.passenger\) \{ const who = R\.castName\(d\.passenger\);/);
  assert.match(d, /sedanScreen\(hc, d\.screen\); carCard\(d\.screen\);/);
  assert.match(d, /if \(left === 0 && chase\)/);
  assert.match(d, /if \(o\.shoot && gunner\) gunner\.fire\(\);/);
  // (the robotaxi is untouched: a taxi drive has no gunner, no passenger, no screen)
  assert.match(d, /const ownCar = police &&/);
});

test("C1: the Goon Squad's puffer is built over the body's own top, the shoulder taken down, the top hidden under it", () => {
  const w = src('wagmi/storyrun/wardrobe.js');
  assert.match(w, /function puffer\(fig\)/);
  assert.match(w, /- PUFF\.drop \* shoulder - PUFF\.waist \* waist - PUFF\.gather \* hemG/);
  assert.match(w, /for \(const o of under\) o\.visible = !v;/);
  assert.match(w, /raincoat, puffer[,}]/); // (C3.3: the robbery goon's kit after it)
  // (the grins drawn large, cheek to cheek, and kept off the chin)
  assert.match(w, /const GRIN = \{ k: 1\.65, up: 0\.004 \};/);
  assert.match(w, /p\.y > F\.mouth\.y - 0\.042/);
});
