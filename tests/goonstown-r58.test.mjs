// Goonstown r58 (Hotel Week renamed; Phase A): one cutscene grade for the world and every set relit for it, no walking,
// Jensen Wong's garage, the purple supercar, Oaktown's matte black coupe in place of the Monte Carlo, the Goon Squad's
// painted grins
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CINE_GRADES, ACCENTS } from '../wagmi/storyrun/cinegrade.js';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('r58: the cutscene grade is opt-in per world and off by default in the city grade', () => {
  const pp = src('cities/sf/js/post-processing.js');
  assert.match(pp, /const cine = uniform\(0\);/);
  assert.match(pp, /If\(cine\.greaterThan\(0\.001\)/);
  const G = CINE_GRADES.underworld;
  assert.ok(G && G.post.exposure < 1 && G.post.vignette > 0 && G.fill < 1 && G.rim > 1);
  for (const c of Object.values(ACCENTS)) assert.match(c, /^#[0-9A-F]{6}$/);
  const idx = src('wagmi/storyrun/index.js');
  assert.match(idx, /world\?\.def\?\.cine\?\.grade/);
  assert.match(src('wagmi/storyrun/sets.js'), /if \(W\.cineGrade\) try \{ relightSet\(/);
});

test('r58: no walking in a world that says so (cine.noWalk)', () => {
  const r = src('wagmi/storyrun/runner.js');
  assert.match(r, /if \(def0\.cine\?\.noWalk\) \{\n\s+M\.log\.push\(\['walk-cut'/);
  assert.match(r, /else if \(def0\.cine\?\.noWalk && Math\.hypot/);
});

test('r58: the purple supercar and the matte Blackout are story cars; the garage is a set room', () => {
  const h = src('wagmi/storyrun/vehicles/hotel-cars.js');
  assert.match(h, /'jensen-wedge': \{ noun: 'supercar'.*wedge: \{ paint: '#5E1FA6'/);
  assert.match(h, /'blackout': \{ noun: 'coupe'.*sheet: \{/);
  assert.match(h, /paint: \{ base: '#141414', finish: 'matte'/);
  assert.match(src('wagmi/storyrun/rooms-hw.js'), /'mega-garage': megaGarage,/);
  const w = src('tools/storyrun/hw-world.mts');
  assert.match(w, /'doug-coupe': a\.includes\('--old-doug-car'\) \? 'blackout' : 'doug-black'/);
  assert.match(w, /'jensen-car': 'jensen-wedge'/);
});

test("r58: the Goon Squad's balaclavas carry their painted grins", () => {
  const wd = src('wagmi/storyrun/wardrobe.js');
  assert.match(wd, /const GRIN_STYLES = \['grin', 'flat', 'tread', 'sweat'\];/);
  assert.match(wd, /`balaclava-\$\{g\}`/);
  assert.match(wd, /String\(kind\)\.startsWith\('balaclava'\)/);
});
