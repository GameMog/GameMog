// The story runner's play rules (wagmi/storyrun/rules.js): the money meter, timers across steps, sight cones, a car to
// stay with, a passenger's speed limit, the MISSION PASSED card, the GPS's held-off streets; and the engine-check world
// (tools/storyrun/test-packs/pickup-eng.json) that plays each of them under the autopilot.
//   node --test tests/storyrun-rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.location = new URL('http://127.0.0.1:4981/?pack=x');
const R = await import('../wagmi/storyrun/rules.js');
const { check, STEP_KINDS } = await import('../wagmi/storyrun/pack.js');
const ENG = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/storyrun/test-packs/pickup-eng.json'), 'utf8'));

test('the money meter: dollars with commas, and its goal', () => {
  const ransom = { id: 'ransom', label: 'RANSOM', kind: 'money', goal: 1_000_000 };
  assert.equal(R.meterText(ransom, 430000), '$430,000 / $1,000,000');
  assert.equal(R.meterText({ kind: 'money' }, 85000), '$85,000');
  assert.equal(R.meterText({ kind: 'money' }, -5000), '-$5,000');
  assert.equal(R.meterText({ kind: 'money' }, 999), '$999');
  assert.equal(R.meterText({ kind: 'count', goal: 5 }, 3), '3 / 5');
  assert.equal(R.meterText({ kind: 'count' }, 3), '3');
  assert.equal(R.meterText({ kind: 'pips', pips: 4 }, 2), '●●○○');
  assert.equal(R.deltaText(ransom, 85000), '+$85,000');
  assert.equal(R.deltaText(ransom, -5000), '-$5,000');
  assert.equal(R.deltaText({ kind: 'count' }, 2), '+2');
  assert.equal(R.deltaText(ransom, 0), '');
  assert.equal(R.progress(ransom, 430000), 0.43);
  assert.equal(R.progress({ kind: 'money' }, 5), null);
});

test('timers run across steps by name; hard ones fail, soft ones cost and run on late; minus tightens', () => {
  const T = R.createTimers();
  T.start('drop', 10, { fail: 'soft', label: 'THE DROP' });
  T.start('school', 30, { fail: 'hard' });
  assert.equal(T.shown().name, 'drop');
  assert.deepEqual(T.tick(4), []);
  T.add('drop', -3); // (tightened: 3 s off)
  assert.equal(T.list.get('drop').left, 3);
  T.add(null, 2); // (a bonus onto every running timer)
  assert.equal(T.list.get('drop').left, 5); assert.equal(T.list.get('school').left, 28);
  const out = T.tick(5);
  assert.equal(out.length, 1); assert.equal(out[0].name, 'drop'); assert.equal(out[0].late, true);
  assert.deepEqual(T.tick(1), []); // (fired once)
  assert.equal(T.list.get('drop').over, 1);
  assert.equal(T.shown().name, 'school'); // (one still counting down is shown before a late one)
  const snap = T.snapshot();
  const hard = T.tick(28); assert.equal(hard[0].name, 'school'); assert.equal(T.list.has('school'), false);
  T.restore(snap); assert.equal(T.list.get('school').left, 22); // (a retry from a checkpoint)
  T.stop('school'); assert.equal(T.list.has('school'), false); assert.equal(T.running, true);
  T.stop(); assert.equal(T.running, false);
  T.start('x', 2); T.add('x', -10); assert.equal(T.list.get('x').left, 0.5); // (never below half a second by a minus)
});

test("a watcher's cone: in front within range, not behind, always very close", () => {
  const w = { x: 0, z: 0, yaw: 0 };
  assert.equal(R.seen(w, { x: 0, z: 10 }), true);
  assert.equal(R.seen(w, { x: 0, z: 20 }), false);
  assert.equal(R.seen(w, { x: 0, z: -10 }), false);
  assert.equal(R.seen(w, { x: 9, z: 9 }), false); // (45 degrees off: outside a 41-degree half cone)
  assert.equal(R.seen(w, { x: 0, z: -2 }), true);
  assert.equal(R.seen({ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 10, z: 0 }), true);
});

test('a car to stay with: the bar drains outside the band (faster the further) and refills in it', () => {
  const s = { k: 1, out: 0 }, o = { near: 6, far: 60, drain: 0.1, refill: 0.08 };
  assert.equal(R.band(s, 30, 1, o), 'ok'); assert.equal(s.k, 1);
  assert.equal(R.band(s, 3, 1, o), 'close'); assert.ok(Math.abs(s.k - 0.9) < 1e-9);
  assert.equal(R.band(s, 120, 1, o), 'far'); assert.ok(Math.abs(s.k - 0.7) < 1e-9); // (twice the far end: twice the drain)
  assert.equal(R.band(s, 30, 1, o), 'ok'); assert.ok(Math.abs(s.k - 0.78) < 1e-9);
  let n = 0; while (s.k > 0 && n < 100) { R.band(s, 400, 1, o); n++; } assert.equal(s.k, 0); assert.ok(n < 5);
});

test('a convoy: a fair start. The car waits and nothing drains until he is rolling at the wheel inside the band', () => {
  const o = { near: 8, far: 40, speed: 12 }; // (Mandi's Revenge MP-4)
  // (sat at the wheel 24 m behind it, a minute: it has not moved, the bar is full; MP-4 failed him 13 s in)
  let s = {}, r;
  for (let t = 0; t < 60; t += 0.05) { r = R.convoyRule(s, { ...o, dd: 24, inCar: true, rolling: false, held: true }, 0.05); assert.equal(r.want, 0); assert.equal(r.where, 'wait'); assert.equal(r.warn, null); }
  assert.equal(s.k, 1); assert.ok(!s.met);
  // (on foot 150 m off, or driving about beyond the band, two minutes: the same)
  s = {};
  for (let t = 0; t < 120; t += 0.05) { r = R.convoyRule(s, { ...o, dd: 150, inCar: t > 60, rolling: t > 60, held: true }, 0.05); assert.equal(r.want, 0); assert.equal(r.where, 'wait'); }
  assert.equal(s.k, 1); assert.ok(!s.met);
  // (on foot beside it: never a lead-off, he has no car to follow in)
  s = {};
  for (let t = 0; t < 60; t += 0.05) assert.equal(R.convoyRule(s, { ...o, dd: 5, inCar: false, rolling: false, held: true }, 0.05).want, 0);
  // (first contact: rolling at the wheel inside the far end; from then it drives)
  r = R.convoyRule(s, { ...o, dd: 24, inCar: true, rolling: true, held: true }, 0.05);
  assert.equal(s.met, true); assert.equal(r.where, 'ok'); assert.equal(r.want, 12);
});

test('a convoy: sat at the wheel on its bumper, it pulls out to half the band after 8 s and waits there, no clock', () => {
  const o = { near: 8, far: 40, speed: 12 }, s = {};
  let dd = 5, moved = 0, r;
  for (let t = 0; t < 7.9; t += 0.05) assert.equal(R.convoyRule(s, { ...o, dd, inCar: true, rolling: false, held: true }, 0.05).want, 0);
  for (let t = 0; t < 60; t += 0.05) { r = R.convoyRule(s, { ...o, dd, inCar: true, rolling: false, held: r ? r.want === 0 : true }, 0.05); dd += r.want * 0.05; moved += r.want * 0.05; assert.equal(r.where, 'wait'); }
  assert.ok(moved > 10, 'it led off'); assert.ok(dd >= 20 && dd < 21, `stopped at half the band (${dd.toFixed(1)} m)`); assert.equal(r.want, 0);
  assert.equal(s.k, 1); assert.ok(!s.met);
});

test('a convoy under way: it slows, then stops for him past the far end; 25 s from full to empty; a warning first', () => {
  const o = { near: 8, far: 40, speed: 12 }, on = { inCar: true, rolling: true, held: false };
  const s = {}; R.convoyRule(s, { ...o, ...on, dd: 20 }, 0.05); assert.equal(s.met, true);
  assert.equal(R.convoyRule(s, { ...o, ...on, dd: 5 }, 0.05).want, 12 * 1.15); // (inside the near end: it pulls away)
  assert.equal(R.convoyRule(s, { ...o, ...on, dd: 20 }, 0.05).want, 12);
  assert.ok(Math.abs(R.convoyRule(s, { ...o, ...on, dd: 35 }, 0.05).want - 3.6) < 1e-9); // (past 0.8 of the far end: slowing)
  assert.equal(R.convoyRule(s, { ...o, ...on, dd: 41 }, 0.05).want, 0); // (past the far end: stopped, waiting)
  // (left behind and standing still, far beyond it: the first warning 1.2 s out, then every 5 s; empty at 25 s, not 4)
  const s2 = {}; R.convoyRule(s2, { ...o, ...on, dd: 20 }, 0.05);
  const warns = []; let n = 0;
  while (s2.k > 0 && n < 2000) { n++; const r = R.convoyRule(s2, { ...o, inCar: true, rolling: false, held: false, dd: 400 }, 0.05); assert.equal(r.where, 'far'); assert.equal(r.want, 0); if (r.warn) warns.push(+(n * 0.05).toFixed(2)); }
  assert.ok(Math.abs(n * 0.05 - 25) < 0.2, `empty after ${n * 0.05} s`);
  assert.ok(warns[0] > 1.1 && warns[0] < 1.4 && warns.length === 5, 'warned ' + warns.join(','));
  // (while the car stands waiting for him it drains a quarter as fast, 100 s; while he is closing on it, not at all)
  const s5 = {}; R.convoyRule(s5, { ...o, ...on, dd: 20 }, 0.05); let m = 0;
  while (s5.k > 0 && m < 4000) { m++; R.convoyRule(s5, { ...o, inCar: true, rolling: false, held: true, dd: 400 }, 0.05); }
  assert.ok(Math.abs(m * 0.05 - 100) < 0.5, `waiting: empty after ${m * 0.05} s`);
  const s6 = {}; R.convoyRule(s6, { ...o, ...on, dd: 20 }, 0.05);
  for (let k = 0; k < 2400; k++) R.convoyRule(s6, { ...o, inCar: true, rolling: true, closing: true, held: true, dd: 400 }, 0.05);
  assert.equal(s6.k, 1);
  // (the pack's own drain and refill still rule: 0.1 a second is 10 s)
  const s3 = {}; R.convoyRule(s3, { ...o, ...on, dd: 20 }, 0.05);
  for (let k = 0; k < 100; k++) R.convoyRule(s3, { ...o, ...on, dd: 60, drain: 0.1, refill: 0.5 }, 0.05);
  assert.ok(Math.abs(s3.k - 0.5) < 1e-6);
  R.convoyRule(s3, { ...o, ...on, dd: 20, drain: 0.1, refill: 0.5 }, 1.1); assert.equal(s3.k, 1); assert.equal(s3.out, 0);
  // (too close counts against a car that is moving, never one stopped at a light or waiting for him)
  const s4 = {}; R.convoyRule(s4, { ...o, ...on, dd: 20 }, 0.05);
  assert.equal(R.convoyRule(s4, { ...o, ...on, dd: 5, held: true }, 1).where, 'ok'); assert.equal(s4.k, 1);
  assert.equal(R.convoyRule(s4, { ...o, ...on, dd: 5 }, 1).where, 'close'); assert.ok(Math.abs(s4.k - 0.96) < 1e-9);
});

test('a convoy: the step plays by that rule, its car starts ahead of him, and a retry puts him at the wheel behind it', () => {
  const src = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/runner.js'), 'utf8');
  const i0 = src.indexOf('STEPS.convoy = async'), step = src.slice(i0, src.indexOf('  /* ---', i0));
  assert.ok(/convoyRule\(st,/.test(step) && !/bandRule\(/.test(step));
  assert.ok(/start: known \? null : /.test(step) && /tailStart\(/.test(step));
  assert.ok(/M\.from === M\.i\) putPlayer\(route\[0\], 'car'\)/.test(step));
  assert.ok(/CATCH UP/.test(step));
  // (where the car is put: in the middle of MP-4's band ahead of a player parked on its first place, on a straight)
  const at = (s) => ({ x: 0, z: s, h: 0 });
  const st = R.tailStart({ at, length: 1100, car: { x: 1, z: 3 }, ahead: 24, min: 15 });
  assert.equal(st.far, false); assert.ok(st.s0 >= 15 + 3 && st.s0 <= 24 + 3.5, 's0 ' + st.s0);
});

test("a passenger's speed limit: a moment over is a warning, past the grace it counts", () => {
  const s = { over: 0 }, max = 40 / R.MPH;
  assert.equal(R.speedRule(s, max * 0.9, 1, { max, grace: 3 }), 'ok');
  assert.equal(R.speedRule(s, max * 1.2, 1, { max, grace: 3 }), 'warn');
  assert.equal(R.speedRule(s, max * 1.2, 1.5, { max, grace: 3 }), 'warn');
  assert.equal(R.speedRule(s, max * 1.2, 1, { max, grace: 3 }), 'over');
  assert.equal(R.speedRule({ over: 0 }, -max * 1.5, 4, { max, grace: 3 }), 'over'); // (backwards counts too)
});

test('the MISSION PASSED card: what was gained, the meter toward its goal, the line, what is next', () => {
  const meters = [{ id: 'ransom', label: 'Ransom', kind: 'money', goal: 1_000_000 }, { id: 'heat', kind: 'hidden' }, { id: 'trust', label: 'TRUST', kind: 'count' }];
  const c = R.passCard({ title: 'The Loan', passLine: 'The bank said yes.', meters, before: { ransom: 345000, trust: 1 }, after: { ransom: 430000, trust: 1, heat: 4 }, next: { title: 'Ms. Okafor', stakes: 'The school knows something.' } });
  assert.deepEqual(c.gains, [{ label: 'RANSOM', text: '+$85,000', good: true }]);
  assert.deepEqual(c.progress, { label: 'RANSOM', text: '$430,000 / $1,000,000', k0: 0.345, k1: 0.43 });
  assert.equal(c.line, 'The bank said yes.');
  assert.deepEqual(c.next, { title: 'Ms. Okafor', sub: 'The school knows something.' });
  const lost = R.passCard({ meters, before: { ransom: 10000 }, after: { ransom: 5000 } });
  assert.deepEqual(lost.gains, [{ label: 'RANSOM', text: '-$5,000', good: false }]);
  assert.equal(lost.next, null);
  assert.deepEqual(c.stands, []); // (a card with a next mission: no standings)
});

test("the story's last MISSION PASSED card shows where its other goal meters ended: Pickup Time's CLUES 10 / 10", () => {
  const meters = [{ id: 'ransom', label: 'RANSOM', kind: 'money', goal: 1_000_000 }, { id: 'clues', label: 'CLUES', kind: 'count', goal: 10 }];
  const fin = R.passCard({ title: 'Pickup', meters, before: { ransom: 975200, clues: 10 }, after: { ransom: 1_000_000, clues: 10 }, next: null });
  assert.deepEqual(fin.gains, [{ label: 'RANSOM', text: '+$24,800', good: true }]);
  assert.equal(fin.progress.text, '$1,000,000 / $1,000,000');
  assert.deepEqual(fin.stands, [['CLUES', '10 / 10']]);
});

test("the GPS's held-off streets (a roadblock's circle)", () => {
  assert.equal(R.avoids([{ x: 0, z: 0, r: 10 }], 3, 4), true);
  assert.equal(R.avoids([{ x: 0, z: 0, r: 10 }], 30, 4), false);
  assert.equal(R.avoids([], 0, 0), false);
});

// a route sampled by distance: north (+z) from the origin for `bendAt` m, then east (+x)
const route = (bendAt = 500, length = 600) => ({ length, at: (s) => (s <= bendAt ? { x: 0, z: s, h: 0 } : { x: s - bendAt, z: bendAt, h: Math.PI / 2 }) });

test("a tail's start: ahead of his car along the route, before its first bend, never on top of him; far: drive there", () => {
  const r = route();
  // (on the route's first place: the pack's ahead, 45 by default; 16 Nov: 8 of 11 published tails started on top of him)
  assert.equal(R.tailStart({ ...r, car: { x: 0, z: 0 } }).s0, 45);
  assert.equal(R.tailStart({ ...r, car: { x: 0, z: 0 }, ahead: 60 }).s0, 60);
  // (along it already: from where he is)
  assert.equal(R.tailStart({ ...r, car: { x: 3, z: 30 } }).s0, 75);
  // (short of its start: that much less, and never closer than 15 m)
  assert.equal(R.tailStart({ ...r, car: { x: 0, z: -20 } }).s0, 25);
  assert.equal(R.tailStart({ ...r, car: { x: 0, z: -40 } }).s0, 15);
  // (a bend 30 m on: held before it, so it starts in view, facing away; still at least 15 m on)
  const b = R.tailStart({ ...route(30), car: { x: 0, z: 0 } });
  assert.ok(b.s0 <= 30 && b.s0 >= 15, `before the bend: ${b.s0}`);
  assert.equal(R.tailStart({ ...route(12), car: { x: 0, z: 0 } }).s0, 15);
  // (the route's first metres jogging from the place onto its lane are not a bend (LW-3 started 15 m out for one))
  const jog = { length: 600, at: (s) => (s < 8 ? { x: s * 0.7, z: s * 0.7, h: Math.PI / 4 } : { x: 5.6, z: 5.6 + (s - 8), h: 0 }) };
  assert.equal(R.tailStart({ ...jog, car: { x: 0, z: 0 } }).s0, 45);
  // (and never past its end)
  assert.equal(R.tailStart({ ...route(500, 30), car: { x: 0, z: 0 } }).s0, 29);
  // (from his car more than 96 m from the first place: far, he is driven there first (Cold Harbor CH-2, ~700 m))
  assert.equal(R.tailStart({ ...r, car: { x: 700, z: 0 } }).far, true);
  assert.equal(R.tailStart({ ...r, car: { x: 90, z: 0 } }).far, false);
  // (the runner: the far drive is a goTo (no lost clock) before the tail's rule starts; its start from tailStart)
  const src = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/runner.js'), 'utf8'), tail = src.slice(src.indexOf('STEPS.tail = async'));
  assert.ok(tail.indexOf('await goTo(route[0]') > 0 && tail.indexOf('await goTo(route[0]') < tail.indexOf('tailRule('), 'drives him to the start first');
  assert.ok(/D\.place\(st\.far \? 0 : st\.s0\)/.test(tail) && /ahead: clamp\(d\.ahead \?\? 45, 20, 200\)/.test(tail) && /car: me\(\)/.test(tail));
});

test("a tail's fair start: it waits, no clock running, till he is rolling in a car or 10 s", () => {
  const s = {}, o = { dd: 900, held: true, rolling: false };
  for (let k = 0; k < 99; k++) { const r = R.tailRule(s, o, 0.1); assert.equal(r.verdict, 'wait'); assert.equal(r.want, 0); assert.equal(r.warn, null); }
  assert.equal(R.tailRule(s, o, 0.2).verdict, 'ok'); // (10 s: it goes, rolling or not)
  const s2 = {};
  assert.equal(R.tailRule(s2, { dd: 45, rolling: false }, 0.5).verdict, 'wait');
  const r = R.tailRule(s2, { dd: 45, rolling: true }, 0.5);
  assert.equal(r.verdict, 'ok'); assert.equal(r.want, 13); assert.equal(s2.goT, 1);
});

test("a tail's clocks: too close and it makes him, too far and he loses it, a warning first", () => {
  // (lost: beyond lostDist for lostTime s, warned once at 0.35 of it, again no sooner than 3.5 s later)
  let s = { }, warns = [], v;
  R.tailRule(s, { dd: 45, rolling: true }, 0.1);
  for (let k = 1; k <= 100 && v !== 'lost'; k++) { const r = R.tailRule(s, { dd: 200, rolling: true, held: false }, 0.1); v = r.verdict; if (r.warn) warns.push([+(k * 0.1).toFixed(1), r.warn]); if (v !== 'lost') assert.equal(r.want, 6.5); }
  assert.equal(v, 'lost'); assert.ok(s.far > 8 && s.far < 8.2);
  assert.deepEqual(warns.map((w) => w[1]), ['far', 'far']); assert.ok(warns[1][0] - warns[0][0] >= 3.5);
  // (spotted: inside half the ring once it has pulled away, for spotTime s; backing off drains it)
  s = {}; R.tailRule(s, { dd: 45, rolling: true }, 0.1);
  for (let k = 0; k < 30; k++) assert.equal(R.tailRule(s, { dd: 8, rolling: true }, 0.1).verdict, 'ok');
  for (let k = 0; k < 30; k++) R.tailRule(s, { dd: 30, rolling: true }, 0.1);
  assert.equal(s.close, 0);
  let n = 0; while (R.tailRule(s, { dd: 8, rolling: true }, 0.1).verdict !== 'spotted' && n < 100) n++;
  assert.ok(n >= 39 && n <= 41, `${n}`); // (4 s, give or take a frame)
  // (held up in traffic it is a car in a queue: only a car's length counts as too close)
  s = {}; R.tailRule(s, { dd: 45, rolling: true }, 0.1);
  for (let k = 0; k < 100; k++) assert.equal(R.tailRule(s, { dd: 9, held: true, rolling: true }, 0.1).verdict, 'ok');
  // (just started and not yet pulled away to half the ring: being close does not count for its first 6 s)
  s = {}; R.tailRule(s, { dd: 4, rolling: true }, 0.1);
  for (let k = 0; k < 55; k++) assert.equal(R.tailRule(s, { dd: 4, rolling: true }, 0.1).verdict, 'ok');
});

test('the engine-check world passes the checks; each new step kind is played (no longer a stub)', () => {
  assert.deepEqual(check(ENG), []);
  for (const k of ['stealth', 'convoy', 'roadblock', 'passenger', 'ally', 'car']) assert.ok(STEP_KINDS.has(k), k);
  const kinds = new Set(ENG.missions.flatMap((m) => m.steps.map((s) => s.type)));
  for (const k of ['stealth', 'convoy', 'roadblock', 'passenger', 'ally', 'timer', 'car', 'tail']) assert.ok(kinds.has(k), `the world plays ${k}`);
  // (EN-8: a tail from where he starts (near) and one from across town (far: driven there first))
  assert.deepEqual(ENG.missions.find((m) => m.id === 'EN-8').steps.map((s) => s.route[0]), ['@bank', '@office']);
  // (call waiting, a walkie cue, a sub-place)
  const all = ENG.missions.flatMap((m) => m.steps.flatMap((s) => [s, ...(s.during || [])]));
  assert.ok(all.some((s) => s.type === 'call' && s.interrupts) && all.some((s) => s.cue === 'walkie2') && ENG.places.sidedoor.offset.right === 24);
  // (the runner's own list of stubs, read from its source: it imports the engine, so not loaded here)
  const src = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/runner.js'), 'utf8');
  const stub = /export const KINDS_STUB = new Set\(\[([^\]]*)\]\)/.exec(src)[1];
  for (const k of ['stealth', 'convoy', 'roadblock', 'passenger']) assert.ok(!stub.includes(`'${k}'`), `${k} is played`);
  for (const k of ['stealth', 'convoy', 'roadblock', 'ally', 'car']) assert.ok(new RegExp(`STEPS\\.${k} = async`).test(src), `STEPS.${k}`);
  // (the money meter has its goal; every mission is pinned to daylight)
  assert.equal(ENG.hud.meters[0].goal, 1_000_000);
  assert.ok(ENG.missions.every((m) => m.time === 'midday'));
  assert.ok(/hold\(on\)/.test(fs.readFileSync(path.join(ROOT, 'wagmi/mission/calls.js'), 'utf8')), "calls.js holds a live call for a call waiting");
});

test('bad shapes of the play steps are refused', () => {
  const bad = (f) => { const w = structuredClone(ENG); f(w); return check(w); };
  assert.ok(bad((w) => { w.missions[1].steps[0].units = []; }).some((e) => /stealth units/.test(e)));
  assert.ok(bad((w) => { w.missions[2].steps[2].route = ['@school']; }).some((e) => /convoy route/.test(e)));
  assert.ok(bad((w) => { w.missions[2].steps[2].band = [60, 6]; }).some((e) => /convoy band/.test(e)));
  assert.ok(bad((w) => { delete w.missions[2].steps[0].to; }).some((e) => /ally to/.test(e)));
  assert.ok(bad((w) => { w.hud.meters[0].goal = 'lots'; }).some((e) => /goal/.test(e)));
});
