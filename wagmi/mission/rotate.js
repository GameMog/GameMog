// "Turn your phone sideways for the full picture" (29 Nov, the phone plan's Workstream D): a soft card, never a wall. On a
// touch screen held upright the game plays as it is (the portrait HUD, the cutscene's band: cine.js setBand); this card
// only says the picture is bigger sideways, at two moments: the start gate (body.wg-gating) and the first cutscene
// (body.wg-cine). It goes by itself when the phone is turned, when the gate or that cutscene is over, or (the cutscene's)
// after a few seconds;
// a tap on it (or its x) puts it away for the rest of the tab's session (sessionStorage), as turning the phone does.
// (30 Nov, Hotel Week round 1: it came up on every page load, the opening's first cutscene and again on the next mission's,
// and its icon was a phone mid-turn, caught upright in one picture and sideways in the next. Now it is one hint a session:
// shown at the first of the two moments only (sessionStorage SHOWN, kept across a mission's reload), a dismissal remembered
// on this device (localStorage), and one still icon: the phone on its side with the turn's arrow)
//
// Nothing here runs on a computer: it waits for body.touch-enabled (js/touch-controls.js) and an upright screen. Its taps
// never reach the gate under it: its own capture listeners on the window are added before the gate's (createUI runs
// first), and stop a press, a release or a click that lands on the card.

const KEY = 'wg.rotate.off', SHOWN = 'wg.rotate.shown';
const CSS = `
#wg .wg-rot { position: absolute; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 60px); z-index: 9; display: flex; align-items: center; gap: 12px;
  width: max-content; max-width: calc(100vw - 32px); padding: 10px 10px 10px 14px; transform: translate(-50%, -8px); opacity: 0; pointer-events: none;
  background: rgba(8,10,14,0.84); border-left: 3px solid #FFC93C; border-radius: 10px; transition: opacity .3s, transform .3s;
  font: 600 17px/1.25 'Barlow Condensed', system-ui, sans-serif; color: #fff; }
/* (under the top row: the toolbar, the radar's top, and on GameMog's page the frame's Close, all within 56px) */
#wg .wg-rot.on { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
#wg .wg-rot svg.ic { flex: none; width: 30px; height: 30px; }
#wg .wg-rot .x { flex: none; display: grid; place-items: center; width: 36px; height: 36px; margin-left: 2px; border: 0; border-radius: 8px; background: rgba(255,255,255,.08); color: rgba(255,255,255,.8); font: 700 18px/1 system-ui; cursor: pointer; }
/* (in a cutscene's band upright, the card sits in the black bar over the picture, not on it) */
body.wg-cine.wg-band #wg .wg-rot { top: max(12px, calc(var(--bar) / 2 - 26px)); }
`;

export function createRotateCard(root) {
  const body = document.body;
  let off = false;
  try { off = sessionStorage.getItem(KEY) === '1' || sessionStorage.getItem(SHOWN) === '1' || localStorage.getItem(KEY) === '1'; } catch { /* storage blocked: this view only */ }
  if (off) return null;
  const upright = matchMedia('(orientation: portrait)');
  let el = null, moment = null, hideT = 0, cineSeen = false, gateSeen = false;

  function build() {
    if (el) return el;
    const st = document.createElement('style'); st.id = 'wg-rot-css'; st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div');
    el.className = 'wg-rot'; el.setAttribute('role', 'status');
    el.innerHTML = `<svg class="ic" viewBox="0 0 30 30" aria-hidden="true"><g class="ph"><rect x="4" y="11" width="22" height="12" rx="2.5" fill="none" stroke="#FFC93C" stroke-width="2"/><line x1="22.5" y1="15.5" x2="22.5" y2="18.5" stroke="#FFC93C" stroke-width="2" stroke-linecap="round"/><path d="M8 7.5a8 8 0 0 1 11-1.5" fill="none" stroke="#FFC93C" stroke-width="1.6" stroke-linecap="round"/><path d="M19.6 3.4l.2 3.2-3.1.6" fill="none" stroke="#FFC93C" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
      + `<span>Turn your phone sideways for the full picture</span><button class="x" type="button" aria-label="Got it">×</button>`;
    (root || document.getElementById('wg') || body).appendChild(el);
    return el;
  }
  function dismiss() {
    off = true;
    try { sessionStorage.setItem(KEY, '1'); localStorage.setItem(KEY, '1'); } catch { /* this view only */ }
    hide();
  }
  // (a moment the card was up for is spent, however it went: it is not shown for it again)
  function hide() {
    clearTimeout(hideT);
    if (moment === 'gate') gateSeen = true; else if (moment === 'cine') cineSeen = true;
    // (one moment a session: the first one it was up for spends both)
    if (moment) { off = true; gateSeen = cineSeen = true; }
    moment = null;
    el?.classList.remove('on');
  }
  function show(m) {
    if (off || moment === m) return;
    moment = m; build(); void el.offsetWidth; el.classList.add('on');
    try { sessionStorage.setItem(SHOWN, '1'); } catch { /* this view only */ }
    // (soft: the gate's stays while the gate waits and goes with it; the cutscene's goes by itself after a while)
    clearTimeout(hideT); if (m === 'cine') hideT = setTimeout(hide, 12000);
  }
  // (1 Dec, round 2: a world whose cutscenes are composed for the upright screen (Hotel Week's cine.portrait 'fill',
  // html.wg-portfill, set by the story runner before this card is made) has nothing to gain sideways: the card never comes
  // up by itself there. It sat across the opening's aerial title on the phone)
  const portFill = () => document.documentElement.classList.contains('wg-portfill');
  function check() {
    if (off) return;
    if (portFill()) { if (moment) { clearTimeout(hideT); moment = null; el?.classList.remove('on'); } return; }
    const touch = body.classList.contains('touch-enabled');
    const gating = body.classList.contains('wg-gating'), cine = body.classList.contains('wg-cine');
    // (the moments, each once: the gate, then the first cutscene; a cutscene after that is never one)
    if ((moment === 'cine' && !cine) || (moment === 'gate' && !gating)) hide();
    if (!touch) { if (moment) hide(); return; }
    if (!upright.matches) {
      // (a first cutscene played sideways is the first cutscene all the same)
      if (cine) cineSeen = true;
      if (gating) gateSeen = true;
      // (turned sideways while it was up: the card did its job)
      if (moment) dismiss();
      return;
    }
    if (gating && !gateSeen) show('gate');
    else if (cine && !cineSeen) show('cine');
    else if (moment) hide();
  }

  // its taps are its own, before the gate's capture listeners hear them (see the top)
  const mine = (e) => !!(el && el.classList.contains('on') && e.target instanceof Node && el.contains(e.target));
  for (const t of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
    addEventListener(t, (e) => {
      if (!mine(e)) return;
      e.stopImmediatePropagation();
      if (t === 'click') dismiss();
    }, true);
  }
  new MutationObserver(check).observe(body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(check).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  upright.addEventListener?.('change', check);
  check();
  return { check, dismiss, get on() { return !!moment; } };
}
