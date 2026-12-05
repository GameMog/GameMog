// Goonstown V2.1, the Goon Squad rampage's rules (wagmi/storyrun/rampage-rules.js): the step's fields, the cut-in's length,
// fail-forward outcomes, the bands, and the aggressor's choices, above all the HARD RULE (it steers round people).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rampageErrors, normRampage, fitCutin, clockShown, chaseState, coverState, coverOutcome, interceptState, protectState, outcomeOf, leadSpeed, brakeCheck, pedDodge, rammable, roofTaps, stageOf, routeLine, offsetAt, ACTS, GOALS, CUTIN, AGG, BAND, CREW_CARS } from '../wagmi/storyrun/rampage-rules.js';

const R1 = { type: 'rampage', id: 'r1', anchor: 'market-4th', act: 'smash', car: 'kastell', switchTo: 'goon-blue', crew: ['Jay', 'Duke'], playAs: 'jake', goal: 'chase', cap: 120,
  lines: [{ who: 'Det. Doug', at: 'mouth', text: 'Four-David, lost visual.' }], outcomes: { kept: { flags: ['r1_saw_doug_let_go'], meters: { doug: -1 } } } };

test('the step: R1 as the demo writes it passes the check; every outline field is checked', () => {
  assert.deepEqual(rampageErrors(R1), []);
  assert.deepEqual(ACTS, ['smash', 'driveby', 'ram', 'hijack', 'atm', 'pileup', 'bait', 'polk']);
  assert.deepEqual(GOALS, ['chase', 'intercept', 'protect', 'coverChase', 'record']);
  assert.ok(rampageErrors({ ...R1, act: 'arson' }).some((e) => /act/.test(e)));
  assert.ok(rampageErrors({ ...R1, goal: 'win' }).some((e) => /goal/.test(e)));
  assert.ok(rampageErrors({ ...R1, playAs: 'mandi' }).some((e) => /playAs/.test(e)));
  assert.ok(rampageErrors({ ...R1, car: 'tank' }).some((e) => /car/.test(e)));
  assert.ok(rampageErrors({ ...R1, cap: 5 }).some((e) => /cap/.test(e)));
  assert.ok(rampageErrors({ ...R1, outcomes: { kept: { meters: { doug: 50 } } } }).some((e) => /meters/.test(e)));
  assert.ok(rampageErrors({ ...R1, then: { type: 'fight' } }).some((e) => /then/.test(e)));
  assert.deepEqual(rampageErrors({ ...R1, then: { type: 'pursuit', goal: 'lose', level: 2 } }), []);
  assert.deepEqual(rampageErrors({ type: 'say' }), []); // (only a rampage step is its business)
});

test('the step: defaults (the Kastell, the blue coupe switch, Jay and Duke, as Jake, a chase)', () => {
  const d = normRampage({ type: 'rampage', anchor: 'market-4th', act: 'smash' });
  assert.equal(d.car, 'kastell'); assert.equal(d.switchTo, 'goon-blue'); assert.deepEqual(d.crew, ['Jay', 'Duke']);
  assert.equal(d.playAs, 'jake'); assert.equal(d.goal, 'chase'); assert.equal(d.cap, 90);
  assert.equal(normRampage({ ...R1, switchTo: false }).switchTo, false);
  assert.equal(CREW_CARS.kastell, 'hotel/kastell'); assert.equal(CREW_CARS['goon-blue'], 'hotel/goon-blue');
});

test('the cut-in: always 3-6 s, each shot at least 0.6 s; the clock never over it (driving only)', () => {
  const sum = (l) => l.reduce((n, s) => n + s.dur, 0);
  assert.ok(Math.abs(sum(fitCutin([{ dur: 1 }, { dur: 0.5 }])) - CUTIN.min) < 1e-6);
  assert.ok(Math.abs(sum(fitCutin([{ dur: 4 }, { dur: 4 }])) - CUTIN.max) < 1e-6);
  assert.equal(sum(fitCutin([{ dur: 2.1 }, { dur: 1.7 }, { dur: 1.4 }])).toFixed(1), '5.2');
  assert.equal(clockShown({ cutin: true }), false); assert.equal(clockShown({ cutscene: true }), false);
  assert.equal(clockShown({ driving: true }), true); assert.equal(clockShown({ driving: false }), false);
});

test('fail-forward: every result is an outcome with flags and costs, never a fail', () => {
  const kept = outcomeOf(R1, 'kept');
  assert.equal(kept.key, 'kept'); assert.deepEqual(kept.flags, ['rampage:r1:kept', 'r1_saw_doug_let_go']); assert.deepEqual(kept.meters, { doug: -1 });
  const lost = outcomeOf(R1, 'lost'); assert.equal(lost.key, 'lost'); assert.deepEqual(lost.flags, ['rampage:r1:lost']); assert.deepEqual(lost.meters, {});
  // (an unknown result is the goal's last outcome: still an outcome)
  assert.equal(outcomeOf(R1, 'crashed').key, 'lost');
  assert.equal(outcomeOf({ ...R1, goal: 'coverChase' }, 'x').key, 'tooClose');
  for (const o of [kept, lost]) assert.equal(Object.keys(o).filter((k) => /fail/i.test(k)).length, 0);
});

test('the bands: a chase lost only after lostSecs out past `lost`; COVER calls once per spell', () => {
  const S = {}; let r;
  for (let i = 0; i < 60 * 5; i++) r = chaseState(S, 200, 1 / 60);
  assert.equal(r.state, 'far'); assert.ok(!S.lost);
  for (let i = 0; i < 60 * 4; i++) r = chaseState(S, 200, 1 / 60);
  assert.equal(r.state, 'lost'); assert.ok(S.lost);
  assert.equal(chaseState({}, 5, 0.1).state, 'close'); assert.equal(chaseState({}, 40, 0.1).state, 'on');
  const C = {}; const calls = [];
  for (let i = 0; i < 60 * 6; i++) { const c = coverState(C, 140, 1 / 60); if (c.call) calls.push(c.call); }
  assert.deepEqual(calls, ['dispatch']); assert.equal(coverOutcome(C), 'noticed');
  const C2 = {}; for (let i = 0; i < 60 * 6; i++) coverState(C2, 50, 1 / 60); assert.equal(coverOutcome(C2), 'clean');
  const C3 = {}; for (let i = 0; i < 60 * 6; i++) coverState(C3, 10, 1 / 60); assert.equal(coverOutcome(C3), 'tooClose');
  assert.equal(interceptState({}, { dist: 5, hits: 2 }), 'stopped'); assert.equal(interceptState({}, { dist: 30, hits: 5 }), 'on');
  const P = {}; for (let i = 0; i < 60 * 3; i++) protectState(P, { distToGuard: 80, speed: 0, dt: 1 / 60 }); assert.equal(protectState(P, { distToGuard: 80, speed: 0, dt: 0 }), 'boxed');
});

test('the aggressor: the lead it keeps, the brake-check, the rams, the taps, the damage states', () => {
  assert.ok(leadSpeed(5, 20) > 20, 'close behind: it pulls away');
  assert.ok(leadSpeed(60, 20) < 20, 'far behind: it lets him close');
  assert.equal(leadSpeed(200, 20), AGG.vmin, 'very far: it idles on, daring him');
  assert.ok(leadSpeed(0, 40) <= AGG.vmax);
  const S = {};
  assert.equal(brakeCheck(S, { gap: 8, closing: 4, t: 10 }), true);
  assert.equal(brakeCheck(S, { gap: 8, closing: 4, t: 12 }), false, 'not again so soon');
  assert.equal(brakeCheck(S, { gap: 8, closing: 4, t: 10 + AGG.check.every + 0.1 }), true);
  assert.equal(brakeCheck({}, { gap: 30, closing: 4, t: 0 }), false); assert.equal(brakeCheck({}, { gap: 8, closing: 0, t: 0 }), false);
  assert.equal(rammable({ along: 10, lat: 0.5 }, { lat: 0 }), true);
  assert.equal(rammable({ along: 10, lat: 0.5 }, { lat: 0, pedNear: true }), false, 'never a car with a person by it');
  assert.equal(rammable({ along: 40, lat: 0 }, { lat: 0 }), false);
  assert.deepEqual(roofTaps(1), [1, 1.28]);
  assert.deepEqual([0, 17, 18, 54, 55, 99, 100].map(stageOf), [0, 0, 1, 1, 2, 2, 3]);
});

test('the HARD RULE: it steers round people, and stops short when there is no way round', () => {
  const hw = 1.0, clear = AGG.ped.clear;
  // (one person in its lane: it moves over far enough that they are `clear` m outside its body)
  const one = pedDodge([{ along: 12, lat: 0 }], { lat: 0, hw, room: 7 });
  assert.equal(one.vcap, Infinity); assert.ok(Math.abs(one.lat) >= hw + clear, `lat ${one.lat}`);
  // (someone behind it or out of its look is not its business)
  assert.equal(pedDodge([{ along: -5, lat: 0 }], { lat: 0 }).lat, 0); assert.equal(pedDodge([{ along: 60, lat: 0 }], { lat: 0 }).lat, 0);
  // (a crossing group across the whole road: no way round, so it stops short of the first)
  const wall = []; for (let x = -7; x <= 7; x += 1) wall.push({ along: 15, lat: x });
  const blocked = pedDodge(wall, { lat: 0, hw, room: 7 });
  assert.ok(blocked.vcap < Infinity && blocked.blocked, 'blocked');
  // (from that speed cap it stops at least stopAt short of them: v^2 / 2a <= along - stopAt)
  assert.ok((blocked.vcap ** 2) / (2 * AGG.ped.decel) <= 15 - AGG.ped.stopAt + 1e-6);
  // (whatever the mix, any lateral place it is given keeps every person ahead clear of its body, or it is braking)
  for (let k = 0; k < 400; k++) {
    const people = Array.from({ length: 1 + (k % 6) }, (_, i) => ({ along: ((k * 7 + i * 13) % 26) - 1, lat: (((k * 5 + i * 11) % 15) - 7) }));
    const r = pedDodge(people, { lat: ((k % 9) - 4) * 0.5, hw, room: 7 });
    if (r.vcap === Infinity) for (const p of people) if (p.along > -2 && p.along < AGG.ped.look) assert.ok(Math.abs(p.lat - r.lat) >= hw + clear - 1e-9, JSON.stringify({ k, p, r }));
  }
});

test('a route: length, points along it, the nearest place on it, and its sides', () => {
  const r = routeLine([[0, 0], [0, 100], [100, 100]]);
  assert.equal(r.len, 200);
  assert.deepEqual([r.at(50).x, r.at(50).z], [0, 50]); assert.deepEqual([r.at(150).x, r.at(150).z], [50, 100]);
  assert.equal(Math.round(r.nearest(3, 40)), 40); assert.equal(Math.round(r.nearest(60, 97, 150)), 160);
  const q = r.local(2, 50, 50); assert.equal(Math.round(q.along), 0); assert.equal(Math.round(q.lat), 2);
  const o = offsetAt(r, 50, 2); assert.equal(Math.round(o.x), 2); assert.equal(Math.round(o.z), 50);
});

test('the engine hooks: the step kind is known to the pack check, the runner plays it, the crew cars are story cars', () => {
  const pack = readFileSync(new URL('../wagmi/storyrun/pack.js', import.meta.url), 'utf8');
  assert.match(pack, /'rampage'[,\]]/); assert.match(pack, /rampageErrors\(s\)/);
  const runner = readFileSync(new URL('../wagmi/storyrun/runner.js', import.meta.url), 'utf8');
  assert.match(runner, /STEPS\.rampage = async/);
  const cars = readFileSync(new URL('../wagmi/storyrun/vehicles/hotel-cars.js', import.meta.url), 'utf8');
  assert.match(cars, /'kastell': \{[^}]*gwagon: true/); assert.match(cars, /'goon-blue':[\s\S]*?paint: \{ base: '#0F2E8A', finish: 'gloss'/);
  // (no fire anywhere in the rampage: no fire module, no ignite or blaze call)
  for (const f of ['rampage.js', 'aggressor.js', 'kastell.js', 'storefront-smash.js']) {
    const src = readFileSync(new URL(`../wagmi/storyrun/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /import[^;]*fire\.js|\.ignite\(|\.blaze\(|createFire/, f);
  }
  // (no real brand: the store and the cars are invented names)
  const ramp = readFileSync(new URL('../wagmi/storyrun/rampage.js', import.meta.url), 'utf8');
  assert.match(ramp, /Halden & Vane/);
});
