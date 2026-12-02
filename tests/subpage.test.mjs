// Hotel Week round 3 (UI): a phone's subtitle pages (wagmi/mission/subpage.js), as mission/ui.js sub() lays them out on a
// 393 px phone: never a page that begins in lowercase, never the name with one word on the first line, never a break at
// a hyphen; and the words never changed. Over the critic's three lines, and every spoken line of the local Hotel Week
// world when it is there (tools/storyrun/hw-world.mts writes it; never committed: the test says so and skips it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pageSub, displayText, NBH, breakCost, MAX_TEXT } from '../wagmi/mission/subpage.js';

const M = JSON.parse(readFileSync(new URL('./fixtures/hw-sub-metrics.json', import.meta.url), 'utf8'));
// (ui.js chunk: the line's box less the plate's padding and 6 px; the name's margin and 4 px)
const WIDTH = M.lineW - 2 * M.pad - 6, GAP = M.gap + 4;
const avg = Object.values(M.wid).reduce((a, b) => a + b, 0) / Object.keys(M.wid).length;
const measure = (s) => [...s].reduce((a, c) => a + (M.wid[c] ?? avg), 0);
const labelW = (who) => M.lab[String(who).toUpperCase()] ?? measure(String(who).toUpperCase()) * 1.1;

// the three rules (and the words kept), for one line; returns the problems
function problems(who, text, nameAbove = false) {
  const pages = pageSub(text, { measure, width: WIDTH, label: labelW(who), gap: GAP, maxLines: 3, ...(nameAbove ? { nameAbove: true, maxText: MAX_TEXT } : {}) });
  const P = [];
  const back = pages.map((p) => p.text).join(' ').split(NBH).join('-');
  if (back.split(/\s+/).join(' ') !== text.trim().split(/\s+/).join(' ')) P.push('words changed');
  pages.forEach((p, i) => {
    if (p.cont && !/[,;:\u2014\u2013.!?…]["'”’)\]]*$/.test(pages[i - 1].text)) P.push(`page ${i + 1}: a continuation not after a clause`);
    if (i > 0 && !p.cont && /^["'“‘(]*[a-z]/.test(p.text)) P.push(`page ${i + 1} starts in lowercase: ${p.text.slice(0, 24)}`);
    if (!p.labelBlock && p.lines.length > 1 && p.lines[0].split(' ').length < 2) P.push(`page ${i + 1}: the name and one word on the first line`);
    for (const l of p.lines) if (/\p{L}-$/u.test(l)) P.push(`a break at a hyphen: ${l}`);
    if (/\p{L}-\p{L}/u.test(p.text)) P.push('a breakable hyphen shown');
  });
  return { P, pages };
}

test("the critic's three lines (01b, 13, slice-05)", () => {
  const a = problems('Det. Doug', "Everything's on the house, Hoang. That's what a house is for.");
  assert.deepEqual(a.P, []);
  const b = problems('Ocampo', 'Mr. Fourteen-twelve. How long now?');
  assert.deepEqual(b.P, []);
  assert.ok(b.pages[0].text.includes(`Fourteen${NBH}twelve`));
  const c = problems('News anchor', "He's booked a hotel for a week to play a video game. Seven nights. Four million views, and counting.");
  assert.deepEqual(c.P, []);
  for (const p of c.pages) assert.ok(!/^week/.test(p.text), p.text);
});

// (s2 round 1, the UI critic's phone frames 04, 08 and 12: each broke inside a clause beside the name)
test("s2 round 1: the critic's three lines break after a sentence, never inside a clause", () => {
  const ends = (who, text) => { const { P, pages } = problems(who, text); assert.deepEqual(P, []); return pages.flatMap((p) => p.lines.slice(0, -1).map((l) => l.split(' ').pop())); };
  for (const [who, text] of [['Det. Doug', "This is Jake. He's famous."], ['Det. Doug', 'Take your time. That him?'], ['Det. Doug', "You drive, I'll talk. Stay on the white van."]]) {
    for (const w of ends(who, text)) assert.ok(breakCost(w) < 1, `${text}: a line ends inside a clause at '${w}'`);
  }
  const { pages } = problems('Det. Doug', "This is Jake. He's famous.");
  assert.deepEqual(pages[0].lines, ['This is Jake.', "He's famous."]);
});

test('a page begins only at a sentence or a clause with a capital; a long sentence is not cut', () => {
  const long = 'and then he said that the city was a thing you held together with your hands and your patience and your friends, every single day, without asking anybody for anything at all';
  const { pages } = problems('Det. Doug', long);
  assert.equal(pages.length, 1);
  const two = problems('Jake', 'For the video game. I have waited thirteen years. I have waited longer for this than I have been married. Longer than my kids have been alive, Dana.');
  assert.deepEqual(two.P, []);
  assert.ok(two.pages.every((p) => /^[A-Z"]/.test(p.text)), JSON.stringify(two.pages.map((p) => p.text)));
});

test('displayText: a hyphen between letters does not break; a dash between words is left', () => {
  assert.equal(displayText('Fourteen-twelve'), `Fourteen${NBH}twelve`);
  assert.equal(displayText('wait - no'), 'wait - no');
  assert.equal(displayText('2-1'), '2-1');
});

const WORLD = new URL('../tools/storyrun/test-packs/hotel-week/world.json', import.meta.url);
test('every spoken line of the Hotel Week world: no lowercase page start, no name-and-one-word first line, no break at a hyphen', { skip: existsSync(WORLD) ? false : 'no local Hotel Week world (tools/storyrun/hw-world.mts)' }, () => {
  const w = JSON.parse(readFileSync(WORLD, 'utf8'));
  // (every line the world says: the voiced ones (629 since the owner cut Mission 01's look round Room 1412 and its 11
  // lines, 1 Dec) and every other [who, text] or
  // { who, text } in its missions and its opening: call lines, ride talk, the voicemail)
  const seen = new Set(), lines = [];
  const add = (id, who, text) => { if (typeof who !== 'string' || typeof text !== 'string' || !text.trim()) return; const k = who + '|' + text; if (seen.has(k)) return; seen.add(k); lines.push({ id, who, text }); };
  for (const l of w.voice?.lines || []) add(l.id, l.who, l.text);
  const walk = (o, id) => { if (Array.isArray(o)) { if (o.length >= 2 && typeof o[0] === 'string' && typeof o[1] === 'string' && w.cast[o[0]]) add(id, o[0], o[1]); else o.forEach((x) => walk(x, id)); return; }
    if (!o || typeof o !== 'object') return; if (typeof o.who === 'string' && typeof o.text === 'string' && w.cast[o.who]) add(id, o.who, o.text); for (const v of Object.values(o)) walk(v, id); };
  walk(w.opening, 'opening'); for (const m of w.missions) walk(m.steps, m.id);
  assert.ok(lines.length >= 629, `lines: ${lines.length}`);
  const masked = new Map((w.labelAs || []).map((r) => [r.who, r.as]));
  const bad = [];
  let paged = 0, over = 0, inClause = 0;
  for (const l of lines) {
    const { P, pages } = problems(masked.get(l.who) || l.who, l.text);
    if (pages.length > 1) paged++;
    over += pages.filter((p) => p.count > 3).length;
    inClause += pages.reduce((a, p) => a + p.lines.slice(0, -1).filter((x) => breakCost(x.split(' ').pop()) >= 1).length, 0);
    // (a page over three lines only for one long sentence, and never over five)
    for (const p of pages) if (p.count > 5) bad.push(`${l.id} ${l.who}: a page of ${p.count} lines`);
    for (const x of P) bad.push(`${l.id} ${l.who}: ${x}`);
  }
  assert.deepEqual(bad, []);
  // (the record: how many lines are shown in pages, how many pages are a long sentence over more than three lines)
  console.log(JSON.stringify({ lines: lines.length, paged, pagesOverThreeLines: over, breaksInsideAClause: inClause }));
});

// (s2 round 2, the UI critic: on the phone 04 and 08 put DET. DOUG inline before the words, 02 and 15 on a line of its own:
// the plate changed shape line to line. ui.js chunk lays every phone cutscene caption with nameAbove: one rule)
test("s2 round 2: nameAbove puts the name on its own line on every page, and the words in at most 3 lines", () => {
  for (const [who, text] of [['Det. Doug', "This is Jake. He's famous."], ['Det. Doug', 'Take your time. That him?'], ['Det. Doug', 'Vietnamese iced coffee, from Larkin Street.'], ['Ocampo', 'Mr. Fourteen-twelve. How long now?'],
    ['News anchor', "Nolan Price says tonight's contract signing will go ahead as planned, at eight p.m., and that any misconduct was the work of isolated individuals."]]) {
    const { P, pages } = problems(who, text, true);
    assert.deepEqual(P, [], text);
    for (const p of pages) { assert.equal(p.labelBlock, true, p.text); assert.ok(p.lines.length <= MAX_TEXT, `${p.lines.length} lines: ${p.text}`); }
  }
  const { pages } = problems('Det. Doug', "This is Jake. He's famous.", true);
  assert.deepEqual(pages[0].lines, ["This is Jake. He's famous."]);
  // (a sentence too long for three lines even at the smallest size goes on at a clause, the next page a continuation)
  const long = problems('News anchor', "Nolan Price says tonight's contract signing will go ahead as planned, at eight p.m., and that any misconduct was the work of isolated individuals.", true).pages;
  assert.equal(long.length, 2); assert.equal(long[1].cont, true); assert.match(long[1].text, /^and that/);
  // (and the ui lays the phone's captions so)
  const ui = readFileSync(new URL('../wagmi/mission/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /pageSub\(text, \{ measure: subMeasure\(tEl\), width, label, gap, maxLines: 3, nameAbove: true, maxText: 3 \}\)/);
  assert.match(ui, /html\.mc-phone #wg \.wg-sub b \{ display: block;/);
});

test('every spoken line of the Hotel Week world with nameAbove: the name on its own line, the words never over 3 lines', { skip: existsSync(WORLD) ? false : 'no local Hotel Week world (tools/storyrun/hw-world.mts)' }, () => {
  const w = JSON.parse(readFileSync(WORLD, 'utf8'));
  const masked = new Map((w.labelAs || []).map((r) => [r.who, r.as]));
  const bad = []; let pages = 0, cont = 0, three = 0;
  for (const l of w.voice?.lines || []) {
    const r = problems(masked.get(l.who) || l.who, l.text, true);
    for (const x of r.P) bad.push(`${l.id} ${l.who}: ${x}`);
    for (const p of r.pages) { pages++; if (p.cont) cont++; if (p.lines.length === 3) three++; if (!p.labelBlock) bad.push(`${l.id}: the name inline`); if (p.lines.length > MAX_TEXT) bad.push(`${l.id} ${l.who}: ${p.lines.length} lines: ${p.text.slice(0, 40)}`); }
  }
  assert.deepEqual(bad, []);
  console.log(JSON.stringify({ nameAbove: true, pages, continuations: cont, pagesOfThreeLines: three }));
});
