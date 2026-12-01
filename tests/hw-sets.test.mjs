// Hotel Week: the campaign's later slices as beat sets (tools/storyrun/hw-sets.mjs) are whole: five slices s2..s6 cover
// every unit after the opening once and in order, each with 12-16 named beats, each beat a step, a clock and a framing
// moment; a run's log teaches the clocks (learnClocks). Against the local world when it is there (tools/storyrun/
// test-packs/hotel-week/world.json, hw-world.mts; never committed): every jump and every cutscene step is a real step of
// its unit and every shot index is inside its cutscene.
//   node --test tests/hw-sets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETS, setOf, learnClocks } from '../tools/storyrun/hw-sets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAMPAIGN = ['M01', 'M02', 'N1', 'M03', 'M04', 'N2', 'M05', 'M06', 'N3', 'M07', 'M08', 'N4', 'M09', 'M10', 'N5', 'M11', 'M12', 'N6', 'M13', 'M14', 'N7'];

test('the five slices cover the campaign after the opening, once each, in order', () => {
  assert.deepEqual(Object.keys(SETS), ['s2', 's3', 's4', 's5', 's6']);
  assert.deepEqual(Object.values(SETS).flatMap((s) => s.missions), CAMPAIGN.slice(3));
  assert.throws(() => setOf('s9'), /no beat set/);
});

test('each slice has 12-16 named beats, each with a step, a clock and a framing moment', () => {
  for (const [tag, s] of Object.entries(SETS)) {
    assert.ok(s.beats.length >= 12 && s.beats.length <= 16, `${tag}: ${s.beats.length} beats`);
    assert.deepEqual(s.beats.map((b) => b.n), s.beats.map((_, i) => String(i + 1).padStart(2, '0')), `${tag} numbering`);
    assert.equal(new Set(s.beats.map((b) => b.name)).size, s.beats.length, `${tag}: two beats share a name`);
    for (const b of s.beats) {
      const at = `${tag} ${b.n} ${b.name}`;
      assert.match(b.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, at);
      assert.ok(s.missions.includes(b.m), `${at}: ${b.m} is not in the slice`);
      // (the framing moment: a cutscene's shot (step, si, secs) or a played moment's page test (when, wait))
      assert.ok(b.step ? Number.isInteger(b.si) && b.secs > 0 && !b.when : typeof b.when === 'string' && b.wait >= 0, `${at}: no framing moment`);
      if (b.when) assert.doesNotThrow(() => new Function(`return (${b.when});`), `${at}: when is not an expression`);
      // (the clock: the jump's own, or the unit's start when it starts the unit)
      if (b.jump) assert.match(b.clock || '', /^D[1-7] \d\d:\d\d$/, `${at}: no clock`);
      if (b.drive) assert.ok(b.drive >= 8 && b.when, `${at}: a drive is a played moment`);
    }
    // (a slice shows its drives in the chase camera and its faces)
    assert.ok(s.beats.some((b) => b.drive), `${tag}: no drive`);
    assert.ok(s.beats.filter((b) => b.step).length >= 6, `${tag}: too few cutscene moments`);
  }
});

test('the Act II robotaxi chase and the chases are played at the wheel, never jumped', () => {
  const chase = Object.values(SETS).flatMap((s) => s.beats).filter((b) => ['escape', 'chase'].includes(b.jump));
  assert.ok(chase.length >= 2);
  for (const b of chase) assert.ok(b.drive >= 600, `${b.name}: a chase's leg is never jumped`);
});

test('a run log teaches the clocks: the jump step, else the first step seen after it', () => {
  const log = [
    { mission: 'M03', start: true }, { step: '0:transition:s0-transition', clock: 'D2 08:00' }, { step: '5:ridealong:five', clock: 'D2 08:06' },
    { step: '31:cutscene:lineup', clock: 'D2 11:47' }, { mission: 'M04', start: true }, { step: '1:cutscene:lunch', clock: 'D2 13:00' },
  ].map((o) => JSON.stringify(o)).join('\n') + '\nnot json\n';
  const { out, miss } = learnClocks([
    { n: '01', m: 'M03', jump: null }, { n: '02', m: 'M03', jump: 'five' }, { n: '03', m: 'M03', jump: 's28-npc' },
    { n: '04', m: 'M04', jump: 'lunch' }, { n: '05', m: 'M04', jump: 's10-npc' },
  ], [log]);
  assert.deepEqual(out, { '02': 'D2 08:06', '03': 'D2 11:47', '04': 'D2 13:00' });
  assert.deepEqual(miss, ['05 M04:s10-npc']);
});

const WORLD = path.join(ROOT, 'tools/storyrun/test-packs/hotel-week/world.json');
test('every jump and cutscene moment is a real step of its unit (the local world)', { skip: !fs.existsSync(WORLD) && 'no local world (hw-world.mts)' }, () => {
  const w = JSON.parse(fs.readFileSync(WORLD, 'utf8')), steps = Object.fromEntries(w.missions.map((m) => [m.id, m.steps]));
  for (const [tag, s] of Object.entries(SETS)) for (const b of s.beats) {
    const at = `${tag} ${b.n} ${b.name}`, L = steps[b.m];
    assert.ok(L, `${at}: no unit ${b.m}`);
    const j = b.jump ? L.findIndex((x) => x.id === b.jump) : 0;
    assert.ok(j >= 0, `${at}: no step ${b.jump} in ${b.m}`);
    if (b.step) {
      const k = L.findIndex((x) => x.id === b.step);
      assert.ok(k >= j, `${at}: ${b.step} is not at or after ${b.jump}`);
      assert.equal(L[k].type, 'cutscene', at);
      assert.ok(b.si < L[k].shots.length, `${at}: shot ${b.si} of ${L[k].shots.length}`);
    }
  }
});
