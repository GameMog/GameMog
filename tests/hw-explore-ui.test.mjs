// Hotel Week round 1 (UI): the explore step's marks (wagmi/storyrun/explore-ui.js layoutMarks) and the subtitle's
// speaker names (wagmi/mission/contrast.js subName).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutMarks, nearestRing, PILL_EDGE, COL } from '../wagmi/storyrun/explore-ui.js';
import { subName, contrast, SUB_WORST, SUB_MINOR, labelColor } from '../wagmi/mission/contrast.js';

const inter = (A, B) => Math.max(0, Math.min(A.r, B.r) - Math.max(A.l, B.l)) * Math.max(0, Math.min(A.b, B.b) - Math.max(A.t, B.t)) > 0;
// Room 1412 on a computer as the critic saw it (1280x720, bars of 79 px): the laptop and the reservation on each other,
// the window on his head, three things off the bottom of the frame and the door sign behind the lens
const PIC = { l: 0, t: 79, r: 1280, b: 641 };
const PTS = [[372, 391], [134, 413], [52, 700, true], [276, 471], [883, 414], [52, 760, true], [377, 419], [800, 690, true], [618, 280], [793, 408], [819, 570]].map(([x, y, out]) => ({ x, y, out: !!out }));
const WIDTHS = [64, 96, 104, 86, 66, 86, 104, 86, 72, 84, 100];
const HEAD = { l: 580, r: 660, t: 200, b: 360 };

test('a computer: no more than four marks in view, one focused with its name, all inside, apart and off him', () => {
  const M = layoutMarks({ pts: PTS, widths: WIDTHS, pic: PIC, avoid: [HEAD] });
  assert.equal(M.length, PTS.length);
  const shown = M.filter((m) => m.mode === 'dot' || m.mode === 'focus');
  assert.ok(shown.length <= 4 && shown.length >= 3, `in view: ${shown.length}`);
  assert.equal(M.filter((m) => m.mode === 'focus').length, 1);
  const vis = M.filter((m) => m.mode !== 'hidden');
  for (const m of vis) {
    // (round 3: a '+n' pill flush to its own edge, PILL_EDGE px in; the dots 40 px inside)
    const e = m.mode === 'more' ? PILL_EDGE : 40;
    assert.ok(m.box.l >= PIC.l + e - 0.5 && m.box.r <= PIC.r - e + 0.5 && m.box.t >= PIC.t + e - 0.5 && m.box.b <= PIC.b - e + 0.5, `${e} px inside: ${JSON.stringify(m.box)}`);
    if (m.mode === 'more') assert.ok({ l: Math.abs(m.box.l - PIC.l - PILL_EDGE), r: Math.abs(PIC.r - PILL_EDGE - m.box.r), t: Math.abs(m.box.t - PIC.t - PILL_EDGE), b: Math.abs(PIC.b - PILL_EDGE - m.box.b) }[m.side] < 0.5, `flush to its ${m.side} edge: ${JSON.stringify(m.box)}`);
    if (m.mode !== 'more') assert.ok(!inter(m.box, HEAD), `off him: ${JSON.stringify(m.box)}`);
  }
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) assert.ok(!inter(vis[i].box, vis[j].box), `${i} and ${j} apart`);
  // (the three off the bottom of the frame and the one behind the lens: pills with their count, '+n')
  const more = M.filter((m) => m.mode === 'more');
  assert.ok(more.length >= 1);
  assert.equal(more.reduce((a, m) => a + m.group.length, 0), 3);
  // (the things looked at give way: with the four nearest seen, the next ones come)
  const seen = M.map((m, i) => i).filter((i) => M[i].mode === 'dot' || M[i].mode === 'focus');
  const M2 = layoutMarks({ pts: PTS, widths: WIDTHS, pic: PIC, avoid: [HEAD], seen });
  const fresh = M2.filter((m, i) => (m.mode === 'dot' || m.mode === 'focus') && !seen.includes(i));
  assert.ok(fresh.length >= 3, `next ones shown: ${fresh.length}`);
});

test('a phone: three dots at most, 48 px apart, the things off the frame one "+n" pill an edge', () => {
  const pic = { l: 0, t: 37, r: 393, b: 740 };
  const pts = [{ x: -40, y: 380, out: true }, { x: -60, y: 400, out: true }, { x: -30, y: 520, out: true }, { x: 200, y: 420 }, { x: 205, y: 430 }, { x: 30, y: 300 }, { x: 260, y: 900, out: true }, { x: 210, y: 410 }];
  const M = layoutMarks({ pts, pic, phone: true, avoid: [{ l: 150, r: 260, t: 300, b: 700 }] });
  assert.deepEqual(M.slice(0, 3).map((m) => m.mode), ['more', 'hidden', 'hidden']);
  assert.deepEqual(M[0].group, [0, 1, 2]); assert.equal(M[0].n, 3); assert.equal(M[1].lead, 0);
  assert.equal(M[6].mode, 'more'); assert.equal(M[6].n, 1);
  const dots = M.filter((m) => m.mode === 'dot' || m.mode === 'focus');
  assert.ok(dots.length <= 3);
  for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) assert.ok(Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y) >= 48 - 0.5, `${i} and ${j} 48 px apart`);
  for (const m of M.filter((x) => x.mode !== 'hidden')) { const e = m.mode === 'more' ? PILL_EDGE : 40; assert.ok(m.box.l >= e - 0.5 && m.box.r <= 393 - e + 0.5 && m.box.t >= 37 + e - 0.5 && m.box.b <= 740 - e + 0.5, JSON.stringify(m.box)); }
  // (round 3: the left pill at the left edge, the bottom one at the bottom edge)
  assert.ok(Math.abs(M[0].box.l - PILL_EDGE) < 0.5, 'left pill flush ' + JSON.stringify(M[0].box));
  assert.ok(Math.abs(M[6].box.b - (740 - PILL_EDGE)) < 0.5, 'bottom pill flush ' + JSON.stringify(M[6].box));
  // (nothing on his figure: the edge pills slide along their edge past him too)
  for (const m of M.filter((x) => x.mode !== 'hidden')) assert.ok(!inter(m.box, { l: 150, r: 260, t: 300, b: 700 }) || m.mode === 'more' && false, 'off him ' + JSON.stringify(m.box));
  const M3 = layoutMarks({ pts, pic, phone: true, avoid: [{ l: 20, r: 140, t: 250, b: 650 }] });
  assert.ok(!inter(M3[0].box, { l: 20, r: 140, t: 250, b: 650 }), 'the left pill off him: ' + JSON.stringify(M3[0].box));
  // (the arrows the way the things lie: left for the first three, down for the last)
  assert.ok(Math.cos(M[0].angle) < -0.9);
  assert.ok(Math.sin(M[6].angle) > 0.7);
  assert.ok(nearestRing(M) >= 0 && M[nearestRing(M)].mode === 'focus');
});

test('the speaker names read on the subtitle box at its lightest, the grey ones at least #C8CDD4', () => {
  for (const c of ['#4A4E54', '#3A2A2E', '#3E7CB1', '#D98E04', '#B23A48', '#2F4858', '#1E2A44', '#222222', '#E0B0FF', '#FFFFFF']) {
    const n = subName(c);
    assert.ok(contrast(n, SUB_WORST) >= 4.5, `${c} -> ${n}: ${contrast(n, SUB_WORST).toFixed(2)}`);
  }
  assert.equal(subName('#4A4E54'), SUB_MINOR);
  assert.equal(subName('#3A2A2E'), SUB_MINOR);
  assert.equal(subName('#E8F1F5'), '#E8F1F5');
});

test('one label colour a person, each readable, the grey ones given a hue of their own', () => {
  const cast = { 'Det. Doug': '#B23A48', Kessler: '#4A4E54', Ocampo: '#3A2A2E', Priya: '#2F4858', Dana: '#D98E04', Jake: '#3E7CB1', 'Masked man': '#222222' };
  const got = Object.fromEntries(Object.entries(cast).map(([n, c]) => [n, labelColor(c, n)]));
  for (const [n, c] of Object.entries(got)) assert.ok(contrast(c, SUB_WORST) >= 4.5, `${n} ${c}`);
  assert.notEqual(got.Kessler, got.Ocampo);
  assert.equal(labelColor('#B23A48', 'Det. Doug'), got['Det. Doug']);
});

test('round 3: never two unfocused dots in one 120 px column (two stacked on the window glass)', () => {
  const pic = { l: 0, t: 37, r: 393, b: 740 };
  // (Room 1412 on a phone as the critic saw it: two things on the window glass one over the other, the countdown on the bed)
  const pts = [{ x: 170, y: 290 }, { x: 172, y: 330 }, { x: 230, y: 470 }, { x: 330, y: 200 }];
  for (const seen of [[], [2], [2, 3]]) {
    const M = layoutMarks({ pts, pic, phone: true, seen });
    const dots = M.filter((m) => m.mode === 'dot');
    for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) assert.ok(Math.abs(dots[i].x - dots[j].x) >= COL, `seen ${seen}: dots ${dots[i].x}, ${dots[j].x}`);
    assert.equal(M.filter((m) => m.mode === 'focus').length, 1);
  }
  // (the one asked for keeps the focus: a tap's thing, after it is seen)
  const M2 = layoutMarks({ pts, pic, phone: true, seen: [0], focus: 0 });
  assert.equal(M2[0].mode, 'focus');
});

test('round 3: a pill slides along its edge off his whole figure, feet included', () => {
  const pic = { l: 0, t: 37, r: 393, b: 740 };
  const him = { l: 0, r: 120, t: 120, b: 500 };
  const M = layoutMarks({ pts: [{ x: -80, y: 480, out: true }, { x: 200, y: 400 }], pic, phone: true, avoid: [him] });
  assert.equal(M[0].mode, 'more');
  assert.ok(!inter(M[0].box, him), JSON.stringify(M[0].box));
  assert.ok(Math.abs(M[0].box.l - PILL_EDGE) < 0.5);
});

test('round 3: a suggestion tapped past is passed over; the next names another thing', () => {
  const pic = { l: 0, t: 37, r: 393, b: 740 };
  const pts = [{ x: 200, y: 400 }, { x: 80, y: 250 }, { x: 330, y: 600 }];
  const A = layoutMarks({ pts, pic, phone: true });
  const f0 = A.findIndex((m) => m.mode === 'focus');
  const B = layoutMarks({ pts, pic, phone: true, passed: [f0] });
  const f1 = B.findIndex((m) => m.mode === 'focus');
  assert.notEqual(f1, f0);
  // (all passed: the nearest unseen again)
  const C = layoutMarks({ pts, pic, phone: true, passed: [0, 1, 2] });
  assert.equal(C.findIndex((m) => m.mode === 'focus'), f0);
});
