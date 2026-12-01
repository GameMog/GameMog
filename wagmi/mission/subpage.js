// A phone's subtitle in pages (1 Dec, round 3, the UI critic: 'That's / what a house is for.' with the speaker's name and
// one word on the first line; 'Fourteen- / twelve' broken at its hyphen; a page that began 'week / to play a video game.').
// The words are never changed; only where the lines and the pages fall, and a hyphen between two letters shown as a
// non-breaking one (U+2011) so the line can't break there.
//   pageSub(text, { measure, width, label, gap, maxLines })
//     measure(s): the width in px of the words s as the plate draws them; width: the plate's inside width in px;
//     label: the speaker's name's width in px (0: none), gap: the room after it; maxLines: lines a page may hold (3)
//     scales: the type sizes a page may be drawn at, largest first ([1, 0.9, 0.82]): a sentence too long for maxLines at
//     the full size is drawn a little smaller before it is given a fourth line
//     nameAbove: the name always on a line of its own above the words (a phone's cutscene captions, ui.js chunk: one
//     shape for every caption; maxLines counts the name's line); maxText: the words never over this many lines (a phone's
//     captions: MAX_TEXT, 3), a long sentence drawn smaller and, past that, cut at a clause (the page after it `cont`)
//   -> [{ text, lines: [string], labelBlock, count, scale, cont }]  (labelBlock: the name on a line of its own above the
//      words; cont: a page that goes on with the sentence before it, the one kind that may begin in lowercase)
// The rules (tests/subpage.test.mjs, over every line of the story):
//   - a page begins only where a sentence or a clause begins with a capital (or a digit, or a quote): never a lowercase
//     fragment, never mid-sentence; a sentence too long for a page is one page over more lines rather than cut;
//   - the first line, which holds the name, never holds a single word when the words run on to a second line (the name
//     goes on a line of its own above them instead);
//   - no line breaks at a hyphen.
//   - (s2 round 1, the UI critic: 'DET. DOUG This is / Jake. He's famous.', 'Take your / time. That him?', 'You drive, I'll /
//     talk. Stay on the white van.') a line ends after a sentence where it can, else after a clause, and only then inside
//     one: the even lines are chosen among the breaks of the least weight (breakCost). When the words cannot keep their
//     clauses whole beside the name but can under it, the name goes on a line of its own above them.
//   - (s2 round 2, the UI critic: on the phone 04 and 08 had DET. DOUG inline before the words, 02 and 15 had it on a line
//     of its own, so the plate changed shape line to line) nameAbove: one rule, the name always on its own short line.

export const NBH = '‑';
// (a hyphen between two letters, shown as the non-breaking hyphen; a dash between words is left alone)
export const displayText = (s) => String(s ?? '').replace(/(\p{L})-(?=\p{L})/gu, `$1${NBH}`);

const END = /[.!?…]["'”’)\]]*$/; // (the end of a sentence)
const CLAUSE = /[,;:—–]["'”’)\]]*$|—$|^[—–]$/; // (the end of a clause)
const STARTS = /^["'“‘(\[¿¡]*[\p{Lu}\p{N}]/u; // (a page may begin here)

// the words laid in lines as a browser lays them (greedy), the first line `indent` px in (the name before it)
export function lineBreak(words, measure, width, indent = 0) {
  const lines = []; let cur = [], w = indent;
  const sp = measure(' ');
  for (const word of words) {
    const ww = measure(word);
    if (cur.length && w + sp + ww > width) { lines.push(cur); cur = [word]; w = ww; }
    else { w += (cur.length ? sp : 0) + ww; cur.push(word); }
  }
  if (cur.length) lines.push(cur);
  return lines;
}

// the weight of a line ending after this word, in units of the line's width squared: none after a sentence, a little after
// a clause, a whole line's worth inside one (so the least-slack balance below only ever trades evenness between breaks of
// the same kind: a sentence's end is taken over any clause's, a clause's over any break inside one)
export function breakCost(word) {
  if (END.test(word)) return 0;
  if (CLAUSE.test(word)) return 0.2;
  return 1;
}
// (how many of a layout's line ends fall inside a clause)
export const midBreaks = (lines) => lines.slice(0, -1).filter((l) => breakCost(l[l.length - 1]) >= 1).length;

// the same number of lines as the browser's greedy wrap, as even as they go (a centred plate: no last word alone on its
// line, 'face / down!'): the breaks that keep every line inside its width and make the lines' spare room most alike
// (least sum of squares, the last line counted too), the first line indent px in; never the name and one word on line 1
export function balance(words, measure, width, indent = 0) {
  const best = lineBreak(words, measure, width, indent), n = best.length, N = words.length;
  if (n < 2 || N > 120) return best;
  const sp = measure(' '), ww = words.map((w) => measure(w)), pre = [0];
  for (let i = 0; i < N; i++) pre.push(pre[i] + ww[i]);
  const lw = (a, b) => pre[b] - pre[a] + sp * (b - a - 1);
  // (D[k][i]: the least cost of words 0..i in k lines; from: where line k begins)
  const D = Array.from({ length: n + 1 }, () => new Array(N + 1).fill(Infinity)), F = Array.from({ length: n + 1 }, () => new Array(N + 1).fill(-1));
  D[0][0] = 0;
  for (let k = 1; k <= n; k++) for (let i = 1; i <= N; i++) for (let a = k - 1; a < i; a++) {
    if (D[k - 1][a] === Infinity) continue;
    const room = (k === 1 ? width - indent : width), w = lw(a, i);
    if (w > room && i - a > 1) continue;
    const pen = (k === 1 && indent > 0 && i - a === 1 && N > 1 ? 1e7 : 0) + (i < N ? breakCost(words[i - 1]) * width * width : 0);
    const c = D[k - 1][a] + (room - w) * (room - w) + pen;
    if (c < D[k][i]) { D[k][i] = c; F[k][i] = a; }
  }
  if (D[n][N] === Infinity) return best;
  const out = []; let i = N;
  for (let k = n; k >= 1; k--) { const a = F[k][i]; out.unshift(words.slice(a, i)); i = a; }
  return out[0].length === 1 && indent > 0 && best[0].length > 1 ? best : out;
}

// one page of words: its lines, and whether its name has a line of its own
export function layPage(words, { measure, width, label = 0, gap = 8, nameAbove = false }) {
  if (nameAbove && label > 0) { const lines = balance(words, measure, width, 0); return { lines: lines.map((l) => l.join(' ')), labelBlock: true, count: lines.length + 1 }; }
  const indent = label > 0 ? label + gap : 0;
  let lines = balance(words, measure, width, indent), labelBlock = false;
  // (the name and one word, then the rest under them: the name on its own line, the words below it)
  if (label > 0 && lines.length > 1 && lines[0].length === 1) { lines = balance(words, measure, width, 0); labelBlock = true; }
  // (beside the name the words had to break inside a clause: under it, if that keeps more of them whole)
  else if (label > 0 && lines.length > 1 && midBreaks(lines) > 0) {
    const under = balance(words, measure, width, 0);
    if (midBreaks(under) < midBreaks(lines) && under.length + 1 <= Math.max(3, lines.length)) { lines = under; labelBlock = true; }
  }
  return { lines: lines.map((l) => l.join(' ')), labelBlock, count: lines.length + (labelBlock ? 1 : 0) };
}

// (a page at the largest of the sizes at which it fits, else at the smallest; the name keeps its size)
// (s2 round 2, maxText (a phone's captions: MAX_TEXT): the words never over maxText lines; a long sentence that is still
// over them at the smallest of `scales` is drawn at the size of FLOOR_SCALES at which it fits, never under 0.7 of its size)
export const MAX_TEXT = 3, FLOOR_SCALES = [0.76, 0.7];
function fitPage(words, { measure, width, label, gap, maxLines, scales, nameAbove, maxText = Infinity }) {
  let p = null;
  const at = (k) => ({ ...layPage(words, { measure, width: width / k, label: label / k, gap: gap / k, nameAbove }), scale: k });
  for (const k of scales) { p = at(k); if (p.count <= maxLines) return p; }
  if (scales.length > 1 && p.lines.length > maxText) for (const k of FLOOR_SCALES) { p = at(k); if (p.lines.length <= maxText) return p; }
  return p;
}

export function pageSub(text, { measure, width, label = 0, gap = 8, maxLines = 3, scales = [1, 0.9, 0.82], nameAbove = false, maxText = Infinity } = {}) {
  const words = displayText(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const opt = { measure, width, label, gap, maxLines, scales: [1], nameAbove, maxText };
  const whole = fitPage(words, opt);
  if (whole.count <= maxLines) return [{ text: whole.lines.join(' '), ...whole }];
  // (where a page may begin: after a sentence's or a clause's end, at a word that begins with a capital, a digit or a quote)
  const starts = [];
  for (let i = 1; i < words.length; i++) if ((END.test(words[i - 1]) || CLAUSE.test(words[i - 1])) && STARTS.test(words[i])) starts.push(i);
  const pages = [];
  let s = 0;
  while (s < words.length) {
    const ends = [...starts.filter((i) => i > s), words.length];
    // (the most words that fit; else, the next place a page may begin: a long sentence on more lines, never cut)
    let e = ends[0];
    for (const x of ends) { if (fitPage(words.slice(s, x), opt).count <= maxLines) e = x; else break; }
    // (a sentence that is a page on its own and still too long: drawn a size smaller, or two, before a fourth line)
    let p = fitPage(words.slice(s, e), { ...opt, scales });
    // (s2 round 2, maxText: still over maxText lines at the smallest size: cut at the last clause's end that leaves this page
    // in maxText lines; the page after it is a continuation (cont: ui.js marks it '…'), the only page that may begin in
    // lowercase. Two lines of the world's 640 (a news anchor's, Price's), one sentence each)
    if (p.lines.length > maxText) {
      for (let x = e - 1; x > s; x--) {
        if (!(END.test(words[x - 1]) || CLAUSE.test(words[x - 1]))) continue;
        const q = fitPage(words.slice(s, x), { ...opt, scales });
        if (q.lines.length <= maxText) { p = q; e = x; break; }
      }
    }
    pages.push({ text: p.lines.join(' '), ...p, ...(s > 0 && !starts.includes(s) ? { cont: true } : {}) });
    s = e;
  }
  return pages;
}
