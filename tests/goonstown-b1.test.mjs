// Goonstown B1 (Phase B, chaos): the boost crash beat (wagmi/crash/director.js, beat-rules.js), opt-in per world
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BEAT, BOOST_MEMORY, isBeat, slowFor, stepSlow, shotsFor } from '../wagmi/crash/beat-rules.js';
import { chaosOn, chaosFull } from '../wagmi/crash/beat-rules.js';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('b1: the beat comes only with the boost AND a major impact (the owner\'s rule)', () => {
  assert.equal(BEAT, 18); assert.equal(BOOST_MEMORY, 0.3);
  // no boost, a big hit: no beat
  assert.equal(isBeat({ kind: 'car', speed: 40 }, 5), false);
  assert.equal(isBeat({ kind: 'wall', speed: 50 }, Infinity), false);
  // boost, a small hit (ordinary traffic contact): no beat
  assert.equal(isBeat({ kind: 'car', speed: 6 }, 0), false);
  assert.equal(isBeat({ kind: 'car', speed: BEAT - 0.1 }, 0), false);
  // boost, a major hit: a beat (and just after letting go of the boost)
  assert.equal(isBeat({ kind: 'car', speed: 30 }, 0), true);
  assert.equal(isBeat({ kind: 'wall', speed: BEAT }, 0.25), true);
  assert.equal(isBeat({ kind: 'car', speed: 30 }, 0.4), false);
  // a pole snapped or a bin sent flying is never a beat; a solid thing (a tree) is
  assert.equal(isBeat({ kind: 'prop', speed: 40 }, 0), false);
  assert.equal(isBeat({ kind: 'prop', solid: true, speed: 40 }, 0), true);
});

test('b1: the slow motion ramps in, holds and comes back to full speed (Low Sun scaleDt; C3.1 longer: 3.2-6.5 s, 10 s cap)', () => {
  const s = slowFor(30); assert.ok(s.target >= 0.1 && s.target <= 0.16 && s.hold >= 3.2 && s.hold <= 6.5);
  const S = { ts: 1, hold: s.hold, target: s.target, run: 0 };
  for (let i = 0; i < 30; i++) stepSlow(S, 1 / 60);
  assert.ok(S.ts < 0.3);
  for (let i = 0; i < 600; i++) stepSlow(S, 1 / 60);
  assert.equal(S.ts, 1);
  const L = { ts: 1, hold: 99, target: 0.2, run: 0 }; for (let i = 0; i < 60 * 12; i++) stepSlow(L, 1 / 60);
  assert.ok(L.ts > 0.9, 'never held past 10 s');
  assert.deepEqual(shotsFor('car', -1, null).slice(0, 1), ['low34']);
  assert.notEqual(shotsFor('car', -1, 'low34')[0], 'low34');
});

test('b1: on in every world (the owner, 7 Dec: "rolled out platform wide"); off by cine.chaos off/false or ?chaos=0', () => {
  assert.equal(chaosOn({ pack: { ok: true, def: { cine: { chaos: { crash: true } } } } }, ''), true);
  assert.equal(chaosOn({ pack: { ok: true, def: { cine: {} } } }, ''), true);
  assert.equal(chaosOn({}, ''), true);
  assert.equal(chaosOn({ pack: { ok: true, def: { id: 'hotel-week', cine: {} } } }, ''), true, 'Goonstown by its id');
  assert.equal(chaosOn({ pack: { ok: true, def: { id: 'hotel-week', cine: { chaos: 'off' } } } }, ''), false);
  assert.equal(chaosOn({ pack: { ok: true, def: { id: 'pickup-time', cine: { chaos: false } } } }, ''), false, 'a world that turns it off');
  assert.equal(chaosOn({ pack: { ok: true, def: { id: 'pickup-time', cine: {} } } }, ''), true, 'any other world: on');
  assert.equal(chaosOn({}, '?chaos=1'), true);
  assert.equal(chaosOn({ pack: { ok: true, def: { cine: { chaos: { crash: true } } } } }, '?chaos=0'), false);
  // (the Goonstown-only extras (the coupes, the hero's light) stay Goonstown's: chaosFull)
  assert.equal(chaosFull({ pack: { ok: true, def: { id: 'hotel-week', cine: {} } } }), true);
  assert.equal(chaosFull({ pack: { ok: true, def: { id: 'pickup-time', cine: {} } } }), false);
  assert.equal(chaosFull({ pack: { ok: true, def: { cine: { chaos: 'full' } } } }), true);
  const idx = src('wagmi/crash/index.js');
  assert.match(idx, /if \(chaosOn\(W\)\)/);
  assert.match(idx, /api\.director\?\.inBeat\?\.\(\)/);
});
