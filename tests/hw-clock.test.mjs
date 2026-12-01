// Hotel Week's campaign clock (wagmi/storyrun/clock.js): the countdown and the time of day are one clock, and the
// city's light follows the hour smoothly, landing on the city's own presets at their hours.
//   node --test tests/hw-clock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseClock, parseCountdown, countdownText, dayHour, tOf, clockText, unlockOf, lookAt, gradeAt, bandOf, trafficAt, fogAt, UNLOCK, KEYS, sunElev } from '../wagmi/storyrun/clock.js';

test('clock strings and countdowns parse; the countdown is the unlock less the clock', () => {
  assert.deepEqual(parseClock('D3 19:30'), { day: 3, hour: 19.5 });
  assert.deepEqual(parseClock('07:05'), { day: null, hour: 7 + 5 / 60 });
  assert.equal(parseClock('25:00'), null); assert.equal(parseClock('D8 01:00'), null); assert.equal(parseClock('dusk'), null);
  assert.equal(parseCountdown('160:00:00'), 160); assert.equal(parseCountdown('00:04:00'), 4 / 60); assert.equal(parseCountdown('1:2'), null);
  assert.equal(countdownText(160), '160:00:00'); assert.equal(countdownText(4 / 60), '00:04:00'); assert.equal(countdownText(-1), '00:00:00');
  assert.equal(unlockOf('D7 24:00'), UNLOCK); assert.equal(unlockOf(null), 168);
  assert.deepEqual(dayHour(tOf(5, 9)), { day: 5, hour: 9 }); assert.equal(clockText(tOf(6, 2)), 'D6 02:00');
});

test("the master prompt's countdowns fall on the hours its scenes name", () => {
  const at = (cd) => clockText(UNLOCK - parseCountdown(cd));
  assert.equal(at('160:00:00'), 'D1 08:00'); // Mission 01: morning, the bridge out of the fog
  assert.equal(at('136:00:00'), 'D2 08:00'); // Mission 03: Doug outside at eight
  assert.equal(at('63:00:00'), 'D5 09:00'); // Mission 09: wakes at 9 a.m.
  assert.equal(at('46:00:00'), 'D6 02:00'); // Night Five: at 2 a.m.
  assert.equal(at('16:00:00'), 'D7 08:00'); // Mission 13 ... 8 p.m. reads 04:00:00
  assert.equal(clockText(UNLOCK - 4), 'D7 20:00');
  assert.equal(at('00:04:00'), 'D7 23:56'); // Night Seven
});

test("the blend lands on the city's own presets at their hours, and is continuous everywhere", () => {
  const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
  // (round 3: the evening keyed to the June sun, the golden preset at 19:45, the twilight at 21:09)
  assert.ok(near(lookAt(12.5).sunIntensity, 6.6) && near(lookAt(19.75).sunIntensity, 5.8) && near(lookAt(21.15).sunIntensity, 3.1) && near(lookAt(23.5).skyExposure, 0.022));
  assert.equal(lookAt(19.75).skyHorizon, 0xebd1b5); assert.equal(lookAt(12.5).skyTop, 0x225ea8);
  // (no jumps: the light changes by little from one minute to the next, all day; the streetlights on at night, off at noon)
  let prev = lookAt(0), worst = 0;
  for (let m = 1; m <= 24 * 60; m++) { const p = lookAt(m / 60); worst = Math.max(worst, Math.abs(p.interiorGlow - prev.interiorGlow), Math.abs(p.sunIntensity - prev.sunIntensity) / 6); prev = p; }
  assert.ok(worst < 0.02, `largest change in a minute ${worst}`);
  assert.ok(lookAt(2).interiorGlow > 1.4 && lookAt(12.5).interiorGlow < 0.3 && lookAt(6.7).interiorGlow < lookAt(5.9).interiorGlow);
  // (the sun comes up in the east (+x) and goes down in the west (-x), a unit vector)
  assert.ok(lookAt(6.7).sunDir[0] > 0.5 && lookAt(19).sunDir[0] < -0.3);
  // (the sun's height the real one by day: low and warm in the evening, the late afternoon still high and blue)
  assert.ok(Math.abs(Math.asin(lookAt(18.8).sunDir[1]) * 180 / Math.PI - sunElev(18.8)) < 0.5 && sunElev(16.67) > 40 && sunElev(18.8) < 20 && sunElev(20.6) < 0);
  assert.ok(lookAt(18.8).sunColor !== lookAt(17.1).sunColor && (lookAt(18.8).sunColor & 0xff) < (lookAt(17.1).sunColor & 0xff));
  for (const h of [0, 3.3, 7.7, 15, 21.9]) assert.ok(Math.abs(Math.hypot(...lookAt(h).sunDir) - 1) < 1e-9);
  assert.ok(KEYS.every((k, i) => i === 0 || k > KEYS[i - 1]));
});

test('the bands, the grade, the traffic and the fog follow the hour; a day may darken its sky', () => {
  assert.equal(bandOf(2), 'midnight'); assert.equal(bandOf(12), 'midday'); assert.equal(bandOf(19), 'golden'); assert.equal(bandOf(21), 'twilight');
  assert.ok(Math.abs(gradeAt(19.75).exposure - 1.04) < 1e-9 && gradeAt(12.5).balance.length === 3);
  assert.ok(trafficAt(3) < 0.3 && trafficAt(12) === 1 && trafficAt(22) < trafficAt(19));
  assert.equal(fogAt(7), 'marine'); assert.equal(fogAt(13), 'haze'); assert.equal(fogAt(7, 'clear'), 'clear');
  assert.ok(lookAt(13, { sky: 'overcast' }).sunIntensity < lookAt(13).sunIntensity * 0.5 && lookAt(13, { sky: 'overcast' }).cloudCoverage >= 0.82);
  assert.ok(gradeAt(13, { sky: 'storm' }).saturation < gradeAt(13).saturation);
});

test("pack.js storyHour's own bands agree with the clock's", async () => {
  globalThis.location = globalThis.location || new URL('http://127.0.0.1:4981/?city=sf&pack=x');
  const { storyHour } = await import('../wagmi/storyrun/pack.js');
  for (let m = 0; m < 24 * 60; m += 7) {
    const h = m / 60, t = `${String(Math.floor(h)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    assert.equal(storyHour({ missions: [{ id: 'A', time: t, steps: [] }], acts: [] }), bandOf(h), t);
  }
});
