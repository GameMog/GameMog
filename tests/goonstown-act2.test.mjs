// Goonstown Story V2.2: the Act II engine's rules (wagmi/storyrun/act2-rules.js, rampage-sites.js) and the hooks it adds
// (runner STEPS, pack STEP_KINDS, the street's movers, the 1413 set, the hideout office).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WOMEN, normTaunt, tauntErrors, tauntScript, timerText, gooseErrors, normStop, puzzlePick, stopOutcome, newsFlag, heatStep, hudModel, coverK, cardShots, CLUE_GAIN, WALL, HEAT } from '../wagmi/storyrun/act2-rules.js';
import { ACT_SITES, ACT_CREW, siteS } from '../wagmi/storyrun/rampage-sites.js';
import { CREW_CARS, rampageErrors } from '../wagmi/storyrun/rampage-rules.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('taunt: the staging notes\' fields (caller w1-w3, danaLine, rule.timer, layers) and its checks', () => {
  const d = normTaunt({ type: 'taunt', caller: 'w2', lines: [{ who: 'w2', text: 'Hi, Hotel.' }], rule: { text: 'Rule one. No badges.', timer: 360 }, danaLine: 'Tell him I\'m fine.', layers: ['chime', 'ocampo', 'piano-miss', 'none'] });
  assert.equal(d.who, 'Rocky'); assert.equal(d.reader, 'Whiteout'); assert.equal(d.rule.secs, 360); assert.equal(d.dana.text, 'Tell him I\'m fine.');
  assert.deepEqual(d.clues.map((c) => c.kind), ['chime', 'corridor', 'piano']);
  for (const c of d.clues) assert.ok(c.gain <= CLUE_GAIN.loudest && c.gain <= 0.08, 'faint: about -24 dB under the voices');
  assert.deepEqual(tauntErrors({ type: 'taunt', caller: 'w2', rule: { text: 'x', timer: 360 }, layers: ['chime', 'door'] }), []);
  assert.ok(tauntErrors({ type: 'taunt', who: 'Duke' }).length, 'only the women call');
  assert.ok(tauntErrors({ type: 'taunt', layers: ['siren'] }).length);
});

test('taunt: the women always masked; the rule read by Whiteout; Dana gets one line', () => {
  const d = normTaunt({ caller: 'w2', lines: [{ who: 'Rocky', text: 'Hi, Hotel.' }], rule: { text: 'Rule one.', secs: 90 }, dana: { text: 'Avocado on toast.' } });
  const s = tauntScript(d);
  assert.deepEqual(s.map((l) => l.part), ['taunt', 'rule', 'dana']);
  assert.equal(s[1].who, 'Whiteout');
  assert.equal(s.filter((l) => l.who === 'Dana').length, 1);
  for (const l of s) assert.ok(WOMEN.includes(l.feed) || (l.part === 'dana' && l.feed === 'Dana'), `a mask, or Dana turned to on her line (${l.feed})`);
  assert.equal(tauntScript(normTaunt({ caller: 'w2', dana: { text: 'x' }, danaFace: false }))[0].feed, 'Rocky');
  // (the screenplay's order kept: order 'lines')
  const o = tauntScript(normTaunt({ caller: 'w1', order: 'lines', lines: [{ who: 'w1', text: 'Dana. One.' }, { who: 'Dana', text: 'Are you hurt?' }, { who: 'w1', text: 'Get some sleep, Hotel.' }] }));
  assert.deepEqual(o.map((l) => l.part), ['taunt', 'dana', 'taunt']); assert.equal(o[1].feed, 'Dana'); assert.equal(o[2].feed, 'Whiteout');
});

test('the timer: m:ss, urgent in the last thirty seconds', () => {
  assert.equal(timerText(31).urgent, false); assert.equal(timerText(29.5).urgent, true);
  assert.deepEqual(timerText(359.2), { text: '6:00', urgent: false });
  assert.deepEqual(timerText(9.1), { text: '10', urgent: true });
  assert.deepEqual(timerText(-3), { text: '0', urgent: true });
});

test('goose chase: stops checked, a wrong lead leaves the news flag, the puzzle\'s right answer is Dana\'s', () => {
  const g = { type: 'goosechase', stops: [{ play: 'timed', to: '@x', secs: 150, wrong: true, news: 'the Ferry Building' }, { play: 'puzzle', puzzle: { options: [{ text: 'Pier Fourteen', from: 'doug', to: '@p' }, { text: 'Fourteenth and Mission', from: 'dana', to: '@m' }] } }, { play: 'chase', rampage: { anchor: 'white-larkin' } }] };
  assert.deepEqual(gooseErrors(g), []);
  assert.ok(gooseErrors({ type: 'goosechase', stops: [{ play: 'puzzle', puzzle: { options: [{ text: 'a', from: 'doug' }, { text: 'b', from: 'doug' }] } }] }).length, 'one option is Dana\'s');
  assert.ok(gooseErrors({ type: 'goosechase', stops: [{ play: 'fight', to: '@x' }] }).length, 'a fight stop has its fight');
  const st = normStop(g.stops[0], 0);
  const o = stopOutcome(st, { key: 'done', late: true });
  assert.ok(o.flags.includes(newsFlag('the Ferry Building')) && o.flags.includes('doug_wrong_lead') && o.flags.includes('goose:stop1:late'));
  assert.equal(o.news, 'Hotel Guy seen at the Ferry Building'); assert.equal(o.meters.doug, -1);
  const right = puzzlePick({ id: 'p', ...g.stops[1].puzzle }, 1), wrong = puzzlePick({ id: 'p', ...g.stops[1].puzzle }, 0);
  assert.equal(right.right, true); assert.equal(right.to, '@m');
  assert.equal(wrong.right, false); assert.equal(wrong.to, '@p'); assert.ok(wrong.flags.includes('doug_lead_followed'));
});

test('HEAT climbs with crashes and time near the scene, cools away; the HUD is icons only on a phone', () => {
  const S = {}; let lv = 0;
  for (let i = 0; i < 60; i++) lv = heatStep(S, { dt: 1, nearScene: true });
  assert.ok(lv >= 4 && lv <= HEAT.max);
  heatStep(S, { dt: 0.1, crash: 3 }); assert.equal(heatStep(S, { dt: 0 }), HEAT.max);
  for (let i = 0; i < 200; i++) lv = heatStep(S, { dt: 1 }); assert.equal(lv, 0);
  const ph = hudModel({ phone: true, heat: 3, cover: { state: 'far', k: 0.9 }, timer: { left: 42 } });
  assert.equal(ph.text, false, 'no words over the city on a phone');
  assert.deepEqual(ph.items.map((x) => x.icon), ['stopwatch', 'siren', 'eye']);
  assert.equal(hudModel({ phone: false, cover: { state: 'near' } }).items[0].word, 'TOO CLOSE');
  assert.ok(coverK(10) < coverK(60) && coverK(60) < coverK(120));
});

test('the calling card\'s reveal: a push in and a held beat, 2-4 s', () => {
  const s = cardShots([10, 0, 20], [1, 0]);
  const dur = s.reduce((n, x) => n + x.dur, 0); assert.ok(dur >= 2 && dur <= 4);
  assert.ok(Math.hypot(s[0].cam[0] - 10, s[0].cam[2] - 20) > Math.hypot(s[0].to[0] - 10, s[0].to[2] - 20), 'it pushes in');
});

test('the wall beat: the second chime later, lower, low-passed, toward the wall', () => {
  assert.ok(WALL.delay >= 0.3 && WALL.delay <= 0.8); assert.ok(WALL.gain < 1); assert.ok(WALL.lowpass < 1000); assert.ok(WALL.pan < 0);
});

test('R2-R5 sites: on San Francisco\'s road graph, each anchor on its route; their crews and cars', () => {
  for (const [k, s] of Object.entries(ACT_SITES)) {
    const r = siteS(s);
    assert.ok(r.off < 6, `${k}: its anchor on the route (${r.off.toFixed(1)} m off)`);
    assert.ok(r.s - s.start.back >= 0, `${k}: room behind it for the player`);
    assert.ok(r.len - r.s > 150, `${k}: a run after it`);
    assert.ok(ACT_CREW[s.act], `${k}: its crew`);
    for (const c of ACT_CREW[s.act].cars) assert.ok(CREW_CARS[c], `${k}: car ${c}`);
    assert.deepEqual(rampageErrors({ type: 'rampage', anchor: k, act: s.act === 'bait' ? 'bait' : s.act, car: ACT_CREW[s.act].cars[0] }), []);
  }
  assert.equal(ACT_SITES['polk-clay'].shops.length, 3);
  assert.ok(ACT_SITES['polk-clay'].shops.every((x) => /^#/.test(x.neon)) && new Set(ACT_SITES['polk-clay'].shops.map((x) => x.neon)).size === 2, 'magenta and teal');
  // (the women in the white car, masked by the cast; the men's masks rampage-acts.js puts on)
  assert.deepEqual(ACT_CREW.bait.seats.map((x) => x[0]), ['Whiteout', 'Rocky']);
});

test('hooks: the runner\'s steps, the pack\'s kinds, the street\'s movers, the 1413 set, the hideout office, the cars', () => {
  const run = src('wagmi/storyrun/runner.js'), pack = src('wagmi/storyrun/pack.js');
  for (const k of ['taunt', 'goosechase', 'wallchime', 'card']) { assert.match(run, new RegExp(`STEPS\\.${k} = async`)); assert.match(pack, new RegExp(`'${k}'`)); }
  assert.match(pack, /tauntErrors\(s\), \.\.\.gooseErrors\(s\)/);
  const st = src('wagmi/street/index.js'), cr = src('wagmi/street/crowd.js');
  assert.match(st, /addMover\(get\)/); assert.match(st, /moversVsPeople\(\)/); assert.match(cr, /function keepClear\(p\)/); assert.match(cr, /if \(movers\.length\) keepClear\(p\)/);
  assert.match(src('wagmi/storyrun/rampage.js'), /moverOf\(W, P\)/); assert.match(src('wagmi/storyrun/rampage-acts.js'), /moverOf\(W, P\)/);
  const rooms = src('wagmi/storyrun/rooms-hw.js');
  assert.match(rooms, /'room-1413': room1413/); assert.match(rooms, /def\.r1413 \? 1413 : 1416/);
  assert.doesNotMatch(rooms.slice(rooms.indexOf('function room1413'), rooms.indexOf('export const HW_ROOMS')), /K\.clock\(/, 'no clock in 1413');
  const off = src('wagmi/storyrun/offices.js'); assert.match(off, /^function hideout\(K, def\)/m);
  assert.doesNotMatch(off.slice(off.indexOf('function hideout'), off.indexOf('export const OFFICES')), /K\.clock\(/, 'no clock on the women\'s calls');
  const cars = src('wagmi/storyrun/vehicles/hotel-cars.js'); assert.match(cars, /'ironbay': \{/); assert.match(cars, /IRONBAY ARMORED/); assert.match(cars, /'white-car': \{ noun: 'estate'/);
  // (no fire, ever: nothing of the act's own is named so)
  for (const f of ['rampage-acts.js', 'avocado.js', 'act2.js', 'taunt.js', 'goosechase.js']) assert.doesNotMatch(src(`wagmi/storyrun/${f}`), /name = '[^']*(fire|flame|blaze|explo)/i);
});

test('the women\'s look: the face paint, the beanie, the gloves, then each her own cut of leather; nobody else wears it; no world mask on them', async () => {
  const { womenKit, WOMEN_LOOK, NOT_ON_WOMEN } = await import('../wagmi/storyrun/act2-rules.js');
  assert.deepEqual(womenKit('Whiteout'), ['face-paint', 'beanie', 'gloves', 'leather-long']);
  assert.ok(NOT_ON_WOMEN.test('balaclava-knit-white') && !NOT_ON_WOMEN.test('gloves'));
  assert.deepEqual(womenKit('Rocky').slice(-1), ['leather-moto']);
  assert.deepEqual(womenKit('Stitch').slice(-1), ['leather-belted']);
  assert.equal(new Set(Object.values(WOMEN_LOOK)).size, 3, 'each silhouette distinct');
  assert.deepEqual(womenKit('Dana'), []);
  assert.ok(womenKit('Rocky').indexOf('gloves') < womenKit('Rocky').indexOf('leather-moto'), 'the gloves before the leather, so they are leather too');
});

test('M09.puzzle\'s Dana-timed beat: the pause after "Dana. One.", Rocky\'s line off her picture, the chime after her line', async () => {
  const { danaTimedPlan, DANA_TIMED, CLUE_GAIN } = await import('../wagmi/storyrun/act2-rules.js');
  const d = normTaunt({ type: 'taunt', caller: 'w1', order: 'lines', lines: [
    { who: 'Whiteout', text: 'Rule five. No rule.' }, { who: 'Rocky', text: "She's never done that before." },
    { who: 'Whiteout', text: "Dana's going to tell you where she is. Listen carefully. Dana. One." }, { who: 'Rocky', text: 'Today, Dana.' },
    { who: 'Dana', text: "Fourteen weeks, Jake. Thirteen more years. I'm counting." }, { who: 'Whiteout', text: 'Bye, Hotel.' }] });
  const P = danaTimedPlan(tauntScript(d));
  assert.deepEqual(P, { cue: 2, dana: 4, off: [3] });
  assert.ok(DANA_TIMED.pause >= 2 && DANA_TIMED.after >= 0.2 && DANA_TIMED.after <= 0.5 && DANA_TIMED.gap >= 1.2);
  assert.ok(DANA_TIMED.gain <= CLUE_GAIN.loudest && DANA_TIMED.gain > CLUE_GAIN.chime, 'the clearest chime of the act');
  assert.equal(danaTimedPlan(tauntScript(normTaunt({ type: 'taunt', lines: [{ who: 'Rocky', text: 'Hi, Hotel.' }] }))), null);
});
