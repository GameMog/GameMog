// Mog City story runner: the explore step's marks on the screen (Hotel Week's Room 1412: runner.js STEPS.explore). The
// step projects each thing's spot through its lens every frame; this lays the marks out and draws them.
// 30 Nov, round 1: rings inside the picture, apart, off his head; a phone's things off the frame as edge arrows.
// 1 Dec, round 2 (the UI critic, both platforms): still a numbered checklist, eleven rings and names at once, over each
// other and the props ('the PlayStation' into ring 3), white names on the bright window with no plate, no input hint;
// on the phone rings stacked at the left edge, one on Jake's hand and one on his hip, the off-screen '2' badges read as
// ring numbers. Now, on both:
//   - no numbers. At most MAX in-view marks (4 on a computer, 3 on a phone) as small dots, the things not yet looked at
//     first, nearest the middle first; the rest come as those are seen.
//   - one mark is focused (a computer: the one the mouse is on, or chosen with the arrows; else the nearest to the
//     middle): only it grows into a ring, its name on a dark plate (white on rgba(8,10,14,.9): over 15:1).
//   - every mark stays off the hero's whole figure (his head to his feet, his arms' reach) and EDGE px inside the picture's
//     edges; a phone's marks (each a 48 px target) at least SEP_PHONE px apart, centre to centre.
//   - the things off the frame: one pill an edge, '+2' and an arrow the way they lie; a tap looks at the first not seen.
//   - a computer: a one-time hint in the bottom bar, 'Click / E to look' (E looks at the focused one; the arrows choose).
// Plain parts (tests/hw-explore-ui.test.mjs): layoutMarks, nearestRing.
//   const X = createExploreUI({ items, phone, objective, onLook(k), onDone() })   X.root (put in #wg), X.frame(input), X.busy(on),
//   X.seen(k), X.doneShown(on), X.focused(), X.cycle(d), X.dispose()

// 1 Dec, round 3 (the UI critic: 03, slice-09, slice-10): the phone had no hint how to look; its focus label stayed on the
// same thing at 0/11, 2/11 and 9/11; the '+n' pills floated (one on Jake's shoe, one 95 px in from the edge, the desktop's
// over the bed); two unlabelled dots stacked on the window glass read as a glitch. Now:
//   - a one-time 'Tap a dot to look' on the phone;
//   - the focus follows the thing being looked at (a tap focuses it; after it, its name stays until the next look);
//   - each '+n' pill flush to the edge its arrow names (PILL_EDGE px in), sliding along it off his figure (feet included);
//   - at most one unfocused dot in any COL px column: a second one waits until the first is seen.
export const MAX = 4, MAX_PHONE = 3, EDGE = 40, SEP = 44, SEP_PHONE = 48, DOT_BOX = 44, RING = 40, LABEL_H = 26, MORE_W = 62, MORE_H = 34, PILL_EDGE = 10, COL = 120;

const overlap = (A, B) => Math.max(0, Math.min(A.r, B.r) - Math.max(A.l, B.l)) * Math.max(0, Math.min(A.b, B.b) - Math.max(A.t, B.t));

// The marks' places. pts: [{ x, y, out }] (a projected spot in px; out: off the frame or behind the lens), pic: { l, t, r, b }
// (the picture between the bars), avoid: [{ l, t, r, b }] (the hero's figure), seen: indices already looked at, focus: the
// index asked for (-1: none), widths: each name's plate width in px (the focused one's label), phone.
// -> [{ x, y, mode: 'dot' | 'focus' | 'more' | 'hidden', angle, box, group?, n? (a pill's count), lead? }]
export function layoutMarks({ pts, pic, avoid = [], seen = [], focus = -1, widths = [], phone = false, max = phone ? MAX_PHONE : MAX, edge = EDGE, passed = [] }) {
  const sep = phone ? SEP_PHONE : SEP, seenS = new Set(seen), passedS = new Set(passed);
  const cx = (pic.l + pic.r) / 2, cy = (pic.t + pic.b) / 2;
  const L = pic.l + edge, T = pic.t + edge, R = pic.r - edge, B = pic.b - edge;
  // (a pill's own bounds: flush to its edge on that edge's axis, the usual margin along it)
  const pl = pic.l + PILL_EDGE, pt = pic.t + PILL_EDGE, pr = pic.r - PILL_EDGE, pb = pic.b - PILL_EDGE;
  const marks = pts.map((p, i) => {
    const out = !!p.out || p.x < pic.l || p.x > pic.r || p.y < pic.t || p.y > pic.b;
    return { i, out, x: p.x, y: p.y, angle: Math.atan2(p.y - cy, p.x - cx), mode: 'hidden', w: 0, up: 0, down: 0 };
  });
  // (the in-view ones shown: not looked at first, then nearest the middle; the one asked for always, if in view)
  const inView = marks.filter((m) => !m.out);
  inView.sort((a, b) => (seenS.has(a.i) - seenS.has(b.i)) || (Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)));
  let shown = inView.slice(0, max);
  const asked = marks[focus];
  if (asked && !asked.out && !shown.includes(asked)) shown = [...shown.slice(0, max - 1), asked];
  // (the focused one: the one asked for, else the nearest not looked at and not passed over (a phone's suggestion the
  // player tapped past: the next suggestion is another thing, round 3), else the nearest not looked at, else the nearest)
  const fm = asked && shown.includes(asked) ? asked : shown.find((m) => !seenS.has(m.i) && !passedS.has(m.i)) || shown.find((m) => !seenS.has(m.i)) || shown[0] || null;
  for (const m of shown) {
    if (m === fm) { const lw = Math.max(RING, (widths[m.i] || 0) + 4); m.mode = 'focus'; m.w = Math.max(sep, lw); m.up = RING / 2 + 2; m.down = RING / 2 + 6 + LABEL_H; }
    else { m.mode = 'dot'; m.w = sep; m.up = sep / 2; m.down = sep / 2; }
  }
  // (the things off the frame: one pill an edge, at their middle, with their count)
  const side = (m) => { const dx = Math.cos(m.angle), dy = Math.sin(m.angle); return Math.abs(dx) * (B - T) >= Math.abs(dy) * (R - L) ? (dx < 0 ? 'l' : 'r') : (dy < 0 ? 't' : 'b'); };
  const groups = new Map();
  for (const m of marks) if (m.out) { const k = side(m); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  for (const [k, g] of groups) {
    const lead = g.find((m) => !seenS.has(m.i)) || g[0];
    const ax = Math.atan2(g.reduce((a, m) => a + Math.sin(m.angle), 0), g.reduce((a, m) => a + Math.cos(m.angle), 0));
    const dx = Math.cos(ax), dy = Math.sin(ax), hw = (R - L) / 2 - MORE_W / 2, hh = (B - T) / 2 - MORE_H / 2;
    const s = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    // (where the way they lie meets the frame, then pinned flush to the edge it names: a left pill at the left edge, ...)
    let x = cx + dx * s, y = cy + dy * s;
    if (k === 'l') x = pl + MORE_W / 2; else if (k === 'r') x = pr - MORE_W / 2; else if (k === 't') y = pt + MORE_H / 2; else y = pb - MORE_H / 2;
    Object.assign(lead, { mode: 'more', x, y, angle: ax, w: MORE_W, up: MORE_H / 2, down: MORE_H / 2, group: g.map((m) => m.i), n: g.filter((m) => !seenS.has(m.i)).length || g.length, side: k });
    for (const m of g) if (m !== lead) m.lead = lead.i;
  }
  const live = marks.filter((m) => m.mode !== 'hidden');
  const box = (m) => ({ l: m.x - m.w / 2, r: m.x + m.w / 2, t: m.y - m.up, b: m.y + m.down });
  const clamp = (m) => {
    const lr = m.mode === 'more' && (m.side === 'l' || m.side === 'r'), tb = m.mode === 'more' && !lr;
    m.x = Math.min((lr ? pr : R) - m.w / 2, Math.max((lr ? pl : L) + m.w / 2, m.x)); m.y = Math.min((tb ? pb : B) - m.down, Math.max((tb ? pt : T) + m.up, m.y));
    // (a pill stays flush to its edge, whatever moved it along)
    if (m.mode === 'more') { if (m.side === 'l') m.x = pl + m.w / 2; else if (m.side === 'r') m.x = pr - m.w / 2; else if (m.side === 't') m.y = pt + m.up; else m.y = pb - m.down; }
  };
  live.forEach(clamp);
  // (off the hero: a mark on his figure goes to the nearer side of it that has room, its height kept)
  const unhero = (m) => {
    // (a pill keeps its edge and slides along it, above or below him (a side's), or past him (the top's or the bottom's))
    if (m.mode === 'more') {
      for (const a of avoid) {
        if (!overlap(box(m), a)) continue;
        if (m.side === 'l' || m.side === 'r') { const up = a.t - m.down - 4, dn = a.b + m.up + 4; m.y = up - m.up >= T && (Math.abs(m.y - up) <= Math.abs(m.y - dn) || dn + m.down > B) ? up : dn; }
        else { const lf = a.l - m.w / 2 - 4, rt = a.r + m.w / 2 + 4; m.x = lf - m.w / 2 >= L && (Math.abs(m.x - lf) <= Math.abs(m.x - rt) || rt + m.w / 2 > R) ? lf : rt; }
        clamp(m);
      }
      return;
    }
    for (const a of avoid) {
      if (!overlap(box(m), a)) continue;
      const left = a.l - m.w / 2 - 2, right = a.r + m.w / 2 + 2, roomL = left - m.w / 2 >= L, roomR = right + m.w / 2 <= R;
      m.x = roomL && (!roomR || Math.abs(m.x - left) <= Math.abs(m.x - right)) ? left : roomR ? right : m.x;
      clamp(m);
    }
  };
  live.forEach(unhero);
  // (two marks too close: pushed apart the shorter way, a few passes, kept in the picture and off him)
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
      const A = live[a], Bm = live[b], ba = box(A), bb = box(Bm);
      if (!overlap(ba, bb)) continue;
      moved = true;
      const ox = Math.min(ba.r, bb.r) - Math.max(ba.l, bb.l) + 2, oy = Math.min(ba.b, bb.b) - Math.max(ba.t, bb.t) + 2;
      const pin = (m) => m.mode === 'more';
      const vert = oy <= ox;
      const sA = pin(A) ? 0 : pin(Bm) ? 2 : 1, sB = pin(Bm) ? 0 : pin(A) ? 2 : 1;
      if (vert) { const s = A.y <= Bm.y ? -1 : 1; A.y += (s * oy * sA) / 2; Bm.y -= (s * oy * sB) / 2; }
      else { const s = A.x <= Bm.x ? -1 : 1; A.x += (s * ox * sA) / 2; Bm.x -= (s * ox * sB) / 2; }
      clamp(A); clamp(Bm); unhero(A); unhero(Bm);
    }
    if (!moved) break;
  }
  // (at most one unfocused dot in a COL px column: the one first in line (not seen, nearest the middle) kept, the other
  // waits; two stacked on the window glass with no names read as a glitch)
  const kept = [];
  for (const m of shown) {
    if (m.mode !== 'dot') continue;
    if (kept.some((o) => Math.abs(o.x - m.x) < COL)) m.mode = 'hidden'; else kept.push(m);
  }
  return marks.map((m) => ({ x: m.x, y: m.y, mode: m.mode, angle: m.angle, edge: m.out, box: box(m),
    ...(m.group ? { group: m.group, n: m.n, side: m.side } : {}), ...(m.lead != null ? { lead: m.lead } : {}) }));
}

// the focused mark's index (layoutMarks' own pick), or -1
export const nearestRing = (marks) => marks.findIndex((m) => m.mode === 'focus');

const CSS = `
.hw-explore { position: absolute; inset: 0; z-index: 8; pointer-events: none; font: 600 13px system-ui, sans-serif; color: #fff; }
.hw-explore .hw-ring { position: absolute; width: ${DOT_BOX}px; height: ${DOT_BOX}px; margin: -${DOT_BOX / 2}px 0 0 -${DOT_BOX / 2}px; padding: 0; border: 0; background: none; color: #fff; pointer-events: auto;
  cursor: pointer; display: grid; place-items: center; -webkit-tap-highlight-color: transparent; }
.hw-explore .hw-ring[data-mode='hidden'] { display: none; }
/* (a dot: small, quiet, a dark rim so it reads on the bright window and the pillows) */
.hw-explore .hw-ring .d { width: 14px; height: 14px; border-radius: 50%; background: #FFC93C; box-shadow: 0 0 0 2px rgba(8,10,14,.75), 0 0 10px rgba(255,201,60,.55); transition: width .2s, height .2s, background .2s, box-shadow .2s; }
.hw-explore .hw-ring[data-seen='1'] .d { background: #8FE0A0; box-shadow: 0 0 0 2px rgba(8,10,14,.75); }
/* (the focused one: a ring, its name on a plate under it) */
.hw-explore .hw-ring[data-mode='focus'] .d { width: ${RING}px; height: ${RING}px; background: rgba(255,201,60,.18); box-shadow: inset 0 0 0 3px #FFC93C, 0 0 0 2px rgba(8,10,14,.6), 0 4px 18px rgba(0,0,0,.35); }
.hw-explore .hw-ring[data-mode='focus'][data-seen='1'] .d { background: rgba(143,224,160,.2); box-shadow: inset 0 0 0 3px #8FE0A0, 0 0 0 2px rgba(8,10,14,.6); }
.hw-explore .hw-ring .lb { position: absolute; top: calc(50% + ${RING / 2 + 6}px); left: 50%; transform: translateX(-50%); white-space: nowrap; padding: 4px 9px 5px; border-radius: 7px;
  background: rgba(8,10,14,.9); color: #fff; font: 600 13px/1.2 system-ui, sans-serif; letter-spacing: .2px; pointer-events: none; display: none; }
.hw-explore .hw-ring[data-mode='focus'] .lb { display: block; }
/* (the things off the frame: a pill, '+2', an arrow the way they lie) */
.hw-explore .hw-ring[data-mode='more'] { width: ${MORE_W}px; height: ${MORE_H}px; margin: -${MORE_H / 2}px 0 0 -${MORE_W / 2}px; border-radius: ${MORE_H / 2}px; background: rgba(8,10,14,.86);
  box-shadow: 0 0 0 1px rgba(255,255,255,.22); font: 700 14px/1 system-ui, sans-serif; display: flex; align-items: center; justify-content: center; gap: 5px; }
.hw-explore .hw-ring .mo { display: none; }
.hw-explore .hw-ring[data-mode='more'] .mo { display: inline; } .hw-explore .hw-ring[data-mode='more'] .d { display: none; }
.hw-explore .hw-ring .ar { display: none; width: 0; height: 0; border: 5px solid transparent; border-left: 7px solid #FFC93C; margin-right: -4px; }
.hw-explore .hw-ring[data-mode='more'] .ar { display: block; }
/* (the prompt and Done: a computer's in the bottom bar, off the picture) */
.hw-explore .band { position: absolute; left: 0; right: 0; bottom: 0; height: var(--bar, 64px); display: flex; align-items: center; justify-content: center; gap: 18px; pointer-events: none; transition: opacity .25s; }
.hw-explore .band .pr { font: 600 15px/1.2 system-ui, sans-serif; letter-spacing: .3px; color: rgba(255,255,255,.88); }
.hw-explore .band .pr em { font-style: normal; opacity: .6; margin-left: 8px; font-size: 13px; }
.hw-explore .band .hint { font: 600 13px/1 system-ui, sans-serif; color: #fff; padding: 6px 10px; border-radius: 8px; background: rgba(255,255,255,.12); }
.hw-explore .band .hint kbd { display: inline-block; min-width: 18px; padding: 1px 5px; margin: 0 2px; border: 1px solid rgba(255,255,255,.6); border-radius: 4px; font: 700 12px/1.2 system-ui; text-align: center; }
.hw-explore .hw-explore-done { pointer-events: auto; min-width: 64px; height: 40px; padding: 0 18px; border-radius: 20px; border: 0; background: rgba(255,255,255,.92); color: #111; font: 700 15px system-ui; cursor: pointer; }
/* (while he says a thing's line: the marks and the band away, the subtitle has the bar) */
.hw-explore[data-busy='1'] .hw-ring, .hw-explore[data-busy='1'] .band { opacity: 0; pointer-events: none; }
/* (a phone: one band at the bottom, the prompt and Done) */
html.mc-phone .hw-explore .band { height: auto; min-height: var(--bar, 40px); gap: 10px; padding: 8px 10px calc(env(safe-area-inset-bottom) + 8px); background: rgba(8,10,14,.86); }
html.mc-phone .hw-explore .band .pr { flex: 1; text-align: left; font-size: 14px; padding-left: 6px; }
html.mc-phone .hw-explore .hw-explore-done { height: 44px; }
html.mc-phone .hw-explore .band .hint { flex: none; font-size: 13px; padding: 6px 9px; background: rgba(255,201,60,.18); color: #FFE7A6; }
.hw-explore.looked .band .hint { display: none; }
`;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HINT = 'hw.explore.hint';

export function createExploreUI({ items, phone = false, objective = '', onLook = () => {}, onDone = () => {} }) {
  if (!document.getElementById('hw-explore-css')) { const s = document.createElement('style'); s.id = 'hw-explore-css'; s.textContent = CSS; document.head.appendChild(s); }
  const root = document.createElement('div'); root.className = 'hw-explore';
  const name = (x) => x.label || x.id;
  const seen = new Set();
  let focusK = -1, widths = null, marks = [];
  const passed = new Set();
  const target = (k) => { const g = marks[k]?.group; return g ? g.find((i) => !seen.has(i)) ?? g[0] : k; };
  const rings = items.map((x, k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hw-ring'; b.dataset.id = x.id; b.setAttribute('aria-label', `Look at ${name(x)}`);
    b.innerHTML = `<i class="d"></i><span class="ar"></span><span class="mo"></span><span class="lb">${esc(name(x))}</span>`;
    // (the thing looked at takes the focus: its name shown on it, and kept after it until the next look)
    b.onclick = (e) => { e.stopPropagation(); const j = target(k);
      // (a phone: the thing the ring suggested, tapped past, is passed over: the next suggestion names another, so the label
      // moves with the player's steps (round 3: it stayed on 'the countdown' at 0/11, 2/11 and 9/11))
      if (phone) { const was = marks.findIndex((m) => m.mode === 'focus'); if (was >= 0 && was !== j && !seen.has(was)) passed.add(was); }
      focusK = j; onLook(j); };
    // (a computer: the mouse on a mark focuses it; a finger looks at once, on the click)
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && marks[k]?.mode !== 'more') focusK = k; });
    root.appendChild(b); return b;
  });
  let hint = false;
  // (shown until the player's first look, once a session, a finger's and a computer's apart: the hint is spent by a look,
  // not by the room coming up; round 3, the phone run had none: a computer's look round earlier in the tab had spent it)
  const hintKey = HINT + (phone ? '.tap' : '.click');
  try { hint = sessionStorage.getItem(hintKey) !== '1'; } catch { hint = true; }
  const band = document.createElement('div'); band.className = 'band';
  band.innerHTML = `<span class="pr"></span>${hint ? (phone ? '<span class="hint">Tap a dot to look</span>' : '<span class="hint">Click / <kbd>E</kbd> to look</span>') : ''}<button type="button" class="hw-explore-done" aria-label="Done looking">${phone ? '✓ Done' : '✓  Done'}</button>`;
  root.appendChild(band);
  const prEl = band.querySelector('.pr'), doneB = band.querySelector('.hw-explore-done');
  doneB.onclick = (e) => { e.stopPropagation(); onDone(); };
  const prompt = () => { prEl.innerHTML = `${esc(objective || 'Look round')}<em>${seen.size}/${items.length}</em>`; };
  prompt();
  const X = {
    root, rings,
    // { pts: [{ x, y, out }], pic, avoid }: the marks laid out and drawn
    frame({ pts, pic, avoid = [] }) {
      if (!widths) widths = rings.map((b) => { const l = b.querySelector('.lb'); l.style.display = 'block'; const w = l.offsetWidth; l.style.display = ''; return w; });
      for (const k of passed) if (seen.has(k)) passed.delete(k);
      if (passed.size && passed.size >= items.length - seen.size) passed.clear();
      marks = layoutMarks({ pts, pic, avoid, seen: [...seen], focus: focusK, widths, phone, passed: [...passed] });
      marks.forEach((m, i) => {
        const b = rings[i]; b.style.left = `${m.x.toFixed(1)}px`; b.style.top = `${m.y.toFixed(1)}px`;
        if (b.dataset.mode !== m.mode) b.dataset.mode = m.mode;
        if (m.lead != null) b.dataset.lead = items[m.lead].id; else delete b.dataset.lead;
        if (m.mode === 'more') {
          const mo = b.querySelector('.mo'), t = `+${m.n}`; if (mo.textContent !== t) mo.textContent = t;
          const ar = b.querySelector('.ar'); ar.style.transform = `rotate(${m.angle.toFixed(3)}rad)`;
          // (the arrow on the pill's side the things lie: before the count on the left and at the top, after it else; round 3:
          // the two had been the wrong way round, the left pill's arrow on its inner side)
          b.style.flexDirection = m.side === 'l' || m.side === 't' ? 'row' : 'row-reverse';
          b.setAttribute('aria-label', `${m.n} more off the ${{ l: 'left', r: 'right', t: 'top', b: 'bottom' }[m.side]}`);
        } else b.setAttribute('aria-label', `Look at ${name(items[i])}`);
      });
    },
    busy(on) { root.dataset.busy = on ? '1' : ''; if (on) { root.classList.add('looked'); try { sessionStorage.setItem(hintKey, '1'); } catch {} } },
    // (a computer's E moves on to the next; a tap's thing keeps the focus, its name, until the next tap)
    seen(k) { seen.add(k); rings[k].dataset.seen = '1'; if (focusK === k && !phone) focusK = -1; prompt(); },
    // (the thing being looked at: E and the digits too)
    looking(k) { focusK = k; },
    doneShown(on) { doneB.style.display = on ? '' : 'none'; },
    // (the focused mark's thing, for E: its group's first not seen if it is a pill)
    focused() { const k = nearestRing(marks); return k >= 0 ? target(k) : -1; },
    // (the arrows: the focus to the next shown mark across the picture, left to right)
    cycle(d) {
      const list = marks.map((m, i) => [m, i]).filter(([m]) => m.mode === 'dot' || m.mode === 'focus').sort((a, b) => a[0].x - b[0].x);
      if (!list.length) return;
      const at = list.findIndex(([m]) => m.mode === 'focus');
      focusK = list[(Math.max(0, at) + d + list.length) % list.length][1];
    },
    get marks() { return marks; },
    dispose() { root.remove(); },
  };
  return X;
}
