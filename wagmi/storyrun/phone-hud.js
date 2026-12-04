// Mog City story runner: Jake's phone on the HUD (Hotel Week). One small, quiet object that carries what the master
// prompt puts on the phone: the launch countdown (the clock chip), the robotaxi's in-ride app, the comment feed under
// the viral post, the favour toasts and the news replay card. No maker's name, logo or system UI.
// The phone rule (BRIEF 5, Mog City r49 html.mc-phone): on a phone in play nothing with words lies over the city. So on a
// phone the chip is the compact pill in a slot of its own under the toolbar, up wherever a computer has it (30 Nov), and every app is a row of icon buttons at the bottom edge (aria-labels, no words) that the player opens into
// a sheet with a tap. A computer, touch screen or not, keeps the words up.
// Reduced motion (prefers-reduced-motion): no drifting digits, no sliding sheets, no shuffling buttons; the impairment
// shows as a blur-free dim and a "slowed" tag instead (impair()).
//   const H = createPhoneHud(W, { clock })
//   H.glance(secs)                the countdown up for a while (a mission's or a night's start)
//   H.chip(on)                    pin it up (a scene that wants it: the ritual's countdown beat)
//   H.app({ title, rows, actions }) -> { update({ title, rows }), close() }   an app on the sheet (the robotaxi's)
//   H.feed(comments, { secs, title })   the comment feed, stacked in one by one
//   H.toast(text, secs)           a one-line notification (a favour filmed, a text)
//   H.news(clips, { title, secs }) -> Promise   the news replay card: each favour as footage, in order
//   H.impair(level)               0..1: the digits drift, the sheet swims (or the reduced-motion alternative)
//   H.dispose()
import { countdownText } from './clock.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export const isPhone = () => { try { return document.documentElement.classList.contains('mc-phone'); } catch { return false; } };
// a few plain glyphs for the app buttons (no system icons)
export const ICONS = {
  dest: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
  reroute: '<svg viewBox="0 0 24 24"><path d="M4 18l6-9 4 5 3-4 3 8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  pull: '<svg viewBox="0 0 24 24"><path d="M7 4h2v12h8v2H7z"/><path d="M14 8l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 10 0v3h1v11H6V10zm2 0h6V7a3 3 0 0 0-6 0z"/></svg>',
  unlock: '<svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 9.6-2l-1.8.9A3 3 0 0 0 9 7v3h9v11H6V10z"/></svg>',
  hazard: '<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2zm0 5l-5.6 10h11.2z"/></svg>',
  view: '<svg viewBox="0 0 24 24"><path d="M12 5c5 0 9 5 10 7-1 2-5 7-10 7S3 14 2 12c1-2 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/></svg>',
  go: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
  // (the phone dock's open button: its own glyph, not the view's eye: 30 Nov, round 1, the dock showed two eyes side by side)
  more: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const CSS = `/* (a passenger ride: the stick, jump and sprint are not his; the ride app is. Not drawn at all: 30 Nov, round 1, the
   on-foot JUMP and SPRINT rings (wagmi/touch.js #wg-touch) showed through the ride's dock under its buttons) */
body.hw-riding #touch-controls, body.hw-riding #wg-touch, body.hw-riding .touch-hint, body.hw-riding .touch-look-hint { display: none !important; }

#hw-phone { position: absolute; inset: 0; pointer-events: none; z-index: 6; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #fff; }
#hw-phone .chip { position: absolute; left: 50%; top: 14px; transform: translate(-50%, -8px); opacity: 0; transition: opacity .35s, transform .35s; display: flex; gap: 10px; align-items: baseline;
  padding: 6px 14px; border-radius: 999px; background: rgba(12,14,18,.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); box-shadow: 0 6px 20px rgba(0,0,0,.35); }
#hw-phone .chip.on { opacity: 1; transform: translate(-50%, 0); }
/* (a computer, at the wheel of a driven ride or any drive with the GPS's next turn up (turns.js .wg-turn, top centre): the
   countdown stood on the turn cue and hid it. It goes to the top right, under the map and pause buttons, while the cue is up) */
/* (round 2: the turn cue comes and goes as the GPS re-plans and between a ride's legs, and the pill jumped back over it
   each time: still on top of the cue in the Waymo's shots. At the wheel of a driven ride (body.hw-driving, hw-drive.js)
   it stays on the right the whole drive) */
html:not(.mc-phone) body.wg-turnon:not(.wg-cine) #hw-phone .chip, html:not(.mc-phone) body.hw-driving:not(.wg-cine) #hw-phone .chip { left: auto; right: 22px; top: 84px; transform: translateY(-8px); }
html:not(.mc-phone) body.wg-turnon:not(.wg-cine) #hw-phone .chip.on, html:not(.mc-phone) body.hw-driving:not(.wg-cine) #hw-phone .chip.on { transform: none; }
/* (round 2: the owner, twice: "navigate based on top left map". A phone has its radar top-left already; a computer's sat
   bottom-left. At the wheel of a driven ride the computer's radar, with the route on it, goes to the top-left corner, the
   objective and the street signs under it; back where it was on his feet and in free roam) */
body.hw-driving:not(.touch-enabled):not(.wg-cine) .hud-bottom-left { top: max(var(--edge), env(safe-area-inset-top)); bottom: auto; }
body.hw-driving:not(.touch-enabled):not(.wg-cine) .hud-bottom-left .radar { order: -2; }
#hw-phone .chip .cd { font: 600 17px/1 ui-monospace, 'SF Mono', Menlo, monospace; letter-spacing: .5px; font-variant-numeric: tabular-nums; }
#hw-phone .chip .cd span { display: inline-block; transition: transform .25s; }
#hw-phone .chip .tm { font-size: 12px; opacity: .72; letter-spacing: .4px; }
#hw-phone .chip .lb { font-size: 10px; opacity: .6; letter-spacing: 1.4px; text-transform: uppercase; }
#hw-phone .sheet { position: absolute; right: 18px; bottom: 18px; width: 300px; max-width: calc(100vw - 36px); border-radius: 22px; background: rgba(16,18,24,.9);
  box-shadow: 0 14px 40px rgba(0,0,0,.5); pointer-events: auto; overflow: hidden; opacity: 0; transform: translateY(24px); transition: opacity .3s, transform .35s cubic-bezier(.2,.8,.25,1); }
#hw-phone .sheet.on { opacity: 1; transform: none; }
#hw-phone .sheet .hd { padding: 14px 16px 6px; display: flex; justify-content: space-between; align-items: baseline; }
#hw-phone .sheet .hd b { font-size: 15px; letter-spacing: .3px; }
#hw-phone .sheet .hd i { font-style: normal; font-size: 11px; opacity: .6; letter-spacing: 1px; text-transform: uppercase; }
#hw-phone .sheet .rows { padding: 0 16px 8px; font-size: 13px; line-height: 1.45; }
#hw-phone .sheet .rows div { opacity: .86; } #hw-phone .sheet .rows div.k { opacity: 1; font-weight: 600; }
#hw-phone .sheet .acts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 8px 12px 14px; }
#hw-phone .sheet .acts button { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 4px; border-radius: 14px; background: rgba(255,255,255,.08);
  font-size: 11px; text-align: center; min-height: 44px; justify-content: center; transition: background .15s, transform .25s; }
#hw-phone .sheet .acts button:active, #hw-phone .sheet .acts button.on { background: rgba(120,220,210,.28); }
#hw-phone .sheet .acts button[disabled] { pointer-events: none; color: rgba(255,255,255,.6); background: rgba(255,255,255,.04); }
#hw-phone .sheet .acts button[disabled] svg { opacity: .5; }
#hw-phone .sheet .ln { display: none; }
#hw-phone .sheet .acts svg { width: 22px; height: 22px; fill: currentColor; }
#hw-phone .sheet .pick { display: none; padding: 0 12px 12px; } #hw-phone .sheet.picking .pick { display: grid; gap: 6px; } #hw-phone .sheet.picking .acts { display: none; }
#hw-phone .sheet .pick button { all: unset; cursor: pointer; padding: 11px 12px; border-radius: 12px; background: rgba(255,255,255,.1); font-size: 13px; min-height: 22px; }
#hw-phone .toast { position: absolute; left: 50%; top: 58px; transform: translate(-50%, -10px); opacity: 0; transition: opacity .3s, transform .3s; padding: 8px 14px; border-radius: 14px;
  background: rgba(16,18,24,.85); font-size: 13px; max-width: min(420px, 86vw); text-align: center; }
#hw-phone .toast.on { opacity: 1; transform: translate(-50%, 0); }
#hw-phone .feed { position: absolute; left: 18px; bottom: 18px; width: 300px; max-width: calc(100vw - 36px); max-height: 46vh; overflow: hidden; border-radius: 20px; background: rgba(16,18,24,.88);
  padding: 12px 14px; opacity: 0; transition: opacity .3s; pointer-events: auto; }
#hw-phone .feed.on { opacity: 1; }
/* (a computer, at the wheel with the GPS's turn cue up (a driven ride): the feed over the right side, above the speed panel,
   never over the radar and its route on the left) */
/* (round 2: and in play after the drive too: on his feet the feed covered the objective, the street signs and the radar.
   In play (not a cutscene) a computer's feed is always on the right, above the speed panel's place) */
html:not(.mc-phone) body:not(.wg-cine) #hw-phone .feed { left: auto; right: 18px; bottom: 148px; max-height: 38vh; }
#hw-phone .feed .post { font-size: 12px; opacity: .7; margin-bottom: 8px; letter-spacing: .3px; }
#hw-phone .feed .c { font-size: 13px; line-height: 1.35; padding: 6px 0; border-top: 1px solid rgba(255,255,255,.08); animation: hwIn .35s both; }
#hw-phone .feed .c b { font-weight: 600; opacity: .8; margin-right: 6px; } #hw-phone .feed .c em { font-style: normal; opacity: .5; font-size: 11px; margin-left: 6px; }
@keyframes hwIn { from { opacity: 0; transform: translateY(8px); } }
#hw-phone .news { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,.55); opacity: 0; transition: opacity .4s; }
#hw-phone .news.on { opacity: 1; }
#hw-phone .news .card { width: min(560px, 92vw); border-radius: 14px; overflow: hidden; background: #0d0f14; box-shadow: 0 20px 60px rgba(0,0,0,.6); }
#hw-phone .news .bar { background: #b3121b; padding: 6px 12px; font: 700 12px/1.2 system-ui; letter-spacing: 2px; }
#hw-phone .news .shot { aspect-ratio: 16/9; position: relative; background: radial-gradient(circle at 40% 40%, #333a44, #0b0d11); display: grid; place-items: center; }
#hw-phone .news .shot .v { font-size: 15px; padding: 0 22px; text-align: center; line-height: 1.4; }
#hw-phone .news .shot .rec { position: absolute; left: 10px; top: 10px; font: 600 11px system-ui; letter-spacing: 1px; } #hw-phone .news .shot .rec::before { content: ''; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #e3242b; margin-right: 6px; }
#hw-phone .news .shot .by { position: absolute; right: 10px; bottom: 8px; font-size: 11px; opacity: .7; }
#hw-phone .news .low { padding: 8px 12px; font-size: 13px; background: #161a22; }
#hw-phone .news .low small { display: block; opacity: .6; font-size: 11px; margin-top: 2px; }
#hw-phone.impaired .chip .cd span { transition: transform .9s ease-in-out; }
#hw-phone.impaired .chip { animation: hw-swim 3.2s ease-in-out infinite; }
@keyframes hw-swim { 0%, 100% { filter: blur(0); opacity: 1; } 50% { filter: blur(1.4px); opacity: .72; } }
#hw-phone.slowed .chip::after { content: 'slowed'; font-size: 10px; opacity: .6; letter-spacing: 1px; margin-left: 6px; }
/* (a phone: the countdown only while asked for; the apps a row of icons along the bottom, opened with a tap) */
/* (30 Nov, round 1: on a phone the pill lost its LAUNCH IN and its day and time, sat over the toolbar's map button and
   was missing where a computer shows it. Now it is up wherever a computer has it, compact, in a slot of its own under the
   toolbar on the right (the radar keeps the left), LAUNCH IN over the day and time beside the digits; in a cutscene, in
   the top bar) */
html.mc-phone #hw-phone .chip { top: calc(max(12px, env(safe-area-inset-top)) + 62px); left: auto; right: max(10px, env(safe-area-inset-right)); transform: translateY(-8px);
  display: grid; grid-template-columns: auto auto; grid-template-rows: auto auto; column-gap: 8px; row-gap: 1px; align-items: center; padding: 5px 11px 5px 10px; }
html.mc-phone #hw-phone .chip.on { transform: none; }
html.mc-phone #hw-phone .chip .lb { grid-column: 1; grid-row: 1; font-size: 8.5px; letter-spacing: 1.1px; opacity: .72; }
html.mc-phone #hw-phone .chip .tm { grid-column: 1; grid-row: 2; font-size: 10px; letter-spacing: .3px; opacity: .8; }
html.mc-phone #hw-phone .chip .cd { grid-column: 2; grid-row: 1 / span 2; font-size: 16px; }
/* (the caller card's place is that slot too (fold.js, a phone upright): while a call is up the pill goes under the radar) */
html.mc-phone body:not(.wg-cine):has(#wg .wg-fold.on:not(.scene)) #hw-phone .chip { right: auto; left: max(12px, env(safe-area-inset-left)); top: calc(max(12px, env(safe-area-inset-top)) + 112px); }
html.mc-phone body.wg-cine #hw-phone .chip { top: max(4px, env(safe-area-inset-top)); right: 50%; transform: translate(50%, -8px); }
html.mc-phone body.wg-cine #hw-phone .chip.on { transform: translate(50%, 0); }
/* (C3.1.1, the owner: the countdown is seen ONLY while driving: never in a cutscene, a set, a call or on foot. Its own
   rules above still place it; these take it out of every other moment, phone and computer alike) */
body.wg-cine #hw-phone .chip, body.wg-vcall #hw-phone .chip, body.wg-onfoot #hw-phone .chip, body.sr-chapter #hw-phone .chip,
  body:has(#wg .wg-fold.on) #hw-phone .chip, body:has(#wg .wg-caller.on) #hw-phone .chip { opacity: 0 !important; visibility: hidden !important; }
/* (the video call's device in the middle of the screen (fold.js .wg-fold.scene, top 28px): it sat on its bezel. A computer
   docks the pill in the top-left corner, clear of it; a phone, whose device is the screen's width, keeps the pill in the
   top bar and lets the device down under it (fold.js) */
html:not(.mc-phone) body.wg-vcall #hw-phone .chip { left: max(16px, env(safe-area-inset-left)); right: auto; transform: translateY(-8px); }
html:not(.mc-phone) body.wg-vcall #hw-phone .chip.on { transform: none; }
html.mc-phone #hw-phone .sheet { left: 8px; right: 8px; bottom: calc(env(safe-area-inset-bottom) + 8px); width: auto; max-width: none; border-radius: 18px; }
html.mc-phone #hw-phone .sheet:not(.open) .hd, html.mc-phone #hw-phone .sheet:not(.open) .rows { display: none; }
/* (the dock, closed: one line, where to and when (the app's line), and each icon its short name under it; a sheet's words
   sit in the bottom band, never over the city) */
html.mc-phone #hw-phone .sheet:not(.open) .ln { display: block; padding: 8px 14px 0; font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
html.mc-phone #hw-phone .sheet:not(.open) .ln.msg { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-weight: 500; }
html.mc-phone #hw-phone .sheet:not(.open) .ln.msg b { color: #6CB8FF; font-weight: 700; margin-right: 6px; }
html.mc-phone #hw-phone .sheet:not(.open) .acts { grid-template-columns: repeat(auto-fit, minmax(36px, 1fr)); grid-auto-flow: column; padding: 6px 8px 8px; gap: 4px; }
html.mc-phone #hw-phone .sheet:not(.open) .acts button { padding: 5px 0 4px; gap: 2px; min-height: 46px; }
html.mc-phone #hw-phone .sheet:not(.open) .acts button span { font-size: 9.5px; line-height: 1; letter-spacing: .1px; white-space: nowrap; }
html.mc-phone #hw-phone .sheet:not(.open) .acts svg { width: 20px; height: 20px; }
html.mc-phone #hw-phone .sheet .acts button.more { display: flex; } #hw-phone .sheet .acts button.more { display: none; }
html.mc-phone #hw-phone .sheet.open .acts button.more svg { transform: rotate(180deg); }
html.mc-phone #hw-phone .feed { left: 8px; right: 8px; width: auto; bottom: calc(env(safe-area-inset-bottom) + 8px); max-height: 40vh; }
html.mc-phone body:not(.wg-cine) #hw-phone .toast { display: none; }
/* (the feed in play on a phone: a round button with the count, no words, over the city's edge; a tap opens it) */
html.mc-phone body:not(.wg-cine) #hw-phone .feed:not(.open) { left: auto; right: calc(env(safe-area-inset-right) + 10px); bottom: 42%; width: 50px; height: 50px; padding: 0; border-radius: 50%; display: grid; place-items: center; }
html.mc-phone body:not(.wg-cine) #hw-phone .feed:not(.open) > * { display: none; }
html.mc-phone body:not(.wg-cine) #hw-phone .feed:not(.open)::after { content: attr(data-n); font: 700 15px/1 system-ui; }
@media (prefers-reduced-motion: reduce) { #hw-phone * { transition: none !important; animation: none !important; } }
`;

export function createPhoneHud(W, { clock = null } = {}) {
  if (!document.getElementById('hw-phone-css')) { const s = document.createElement('style'); s.id = 'hw-phone-css'; s.textContent = CSS; document.head.appendChild(s); }
  const root = document.createElement('div'); root.id = 'hw-phone';
  (document.getElementById('wg') || document.body).appendChild(root);
  root.innerHTML = '<div class="chip" aria-live="off"><span class="lb">Launch in</span><span class="cd"></span><span class="tm"></span></div><div class="toast" role="status"></div>';
  const chipEl = root.querySelector('.chip'), cdEl = chipEl.querySelector('.cd'), tmEl = chipEl.querySelector('.tm'), toastEl = root.querySelector('.toast');
  let pinned = false, glanceUntil = 0, level = 0, toastT = 0, raf = 0, sheetOpen = 0;
  const H = { root, level: () => level };
  function digits(text) {
    // (the impairment: each digit drifts by its own little offset; reduced motion keeps them still. sr ui-driving-2, S4-U7:
    // 2 px / 4 px / 7 deg at most, so the digits never run into each other or the clock beside them)
    // (hwfix3, the owner's 42-47.webp: the bouncing digits read as a broken clock, "a UI bug". The digits now stay on their
    // line, tabular, impaired or not; the impairment is the whole pill swimming out of focus instead (.impaired .chip,
    // a slow blur and fade, CSS), never a digit off its place. W.hwDigitDrift = true: the old per-digit drift)
    if (!level || reducedMotion() || W.hwDigitDrift !== true) { if (cdEl.textContent !== text || cdEl.children.length) cdEl.textContent = text; return; }
    const t = performance.now() / 1000;
    cdEl.innerHTML = [...text].map((c, i) => `<span style="transform:translate(${(Math.sin(t * 0.9 + i * 1.7) * 2 * level).toFixed(1)}px,${(Math.cos(t * 0.7 + i * 2.3) * 4 * level).toFixed(1)}px) rotate(${(Math.sin(t * 0.5 + i) * 7 * level).toFixed(0)}deg)">${esc(c)}</span>`).join('');
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const cine = document.body.classList.contains('wg-cine');
    const on = !!clock && (pinned || now < glanceUntil || sheetOpen > 0 || W.hwChipAlways !== false || (cine && W.hwChipInCine));
    chipEl.classList.toggle('on', on);
    if (on && clock) { digits(countdownText(clock.countdown())); tmEl.textContent = clock.text(); }
    if (toastT && now > toastT) { toastEl.classList.remove('on'); toastT = 0; }
  }
  raf = requestAnimationFrame(frame);
  H.glance = (secs = 4) => { glanceUntil = performance.now() + secs * 1000; };
  H.chip = (on) => { pinned = !!on; };
  H.toast = (text, secs = 3) => { toastEl.textContent = String(text || ''); toastEl.classList.add('on'); toastT = performance.now() + secs * 1000; };
  H.impair = (k) => {
    level = Math.max(0, Math.min(1, +k || 0));
    root.classList.toggle('impaired', level > 0 && !reducedMotion());
    root.classList.toggle('slowed', level > 0 && reducedMotion());
  };
  // an app on the sheet: title, rows (strings; the first bold), actions [{ id, label, icon, on, disabled, pick: [{ label,
  // value }] }] and onAction(id, value). On a phone the sheet is a row of icons until it is tapped open (the ⋯ button)
  // line: the one-line summary the phone's closed dock shows (where to · when); each action's `short` its name under the icon there
  H.app = ({ title = '', tag = '', rows = [], line = '', actions = [], onAction = () => {} } = {}) => {
    const el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    root.appendChild(el); sheetOpen++;
    let acts = actions, pickFor = null, msg = null, msgT = 0;
    // (a message that comes in on a phone during the ride (ui.js dm: its card is not drawn over the city): in the dock's line
    // for a while, then the line goes back to where and when)
    const onDm = (e) => { if (!isPhone() || !e.detail) return; msg = e.detail; clearTimeout(msgT); msgT = setTimeout(() => { msg = null; if (!pickFor) draw(); }, Math.max(4, Math.min(10, e.detail.secs || 7)) * 1000); if (!pickFor) draw(); };
    addEventListener('wg:dm', onDm);
    const draw = () => {
      const ph = isPhone() && !el.classList.contains('open');
      el.innerHTML = `<div class="hd"><b>${esc(title)}</b><i>${esc(tag)}</i></div><div class="ln${msg ? ' msg' : ''}">${msg ? `<b>${esc(msg.from)}</b>${esc(msg.text)}` : esc(line || rows[0] || title)}</div><div class="rows">${rows.map((r, i) => `<div class="${i === 0 ? 'k' : ''}">${esc(r)}</div>`).join('')}</div>`
        + `<div class="acts">${acts.map((a) => `<button type="button" data-id="${esc(a.id)}" aria-label="${esc(a.label)}" class="${a.on ? 'on' : ''}" ${a.disabled ? 'disabled' : ''}>${ICONS[a.icon] || ''}<span>${esc(ph && a.short ? a.short : a.label)}</span></button>`).join('')}<button type="button" class="more" data-id="__more" aria-label="Open the app">${ICONS.more}<span>${el.classList.contains('open') ? 'Less' : 'More'}</span></button></div>`
        + `<div class="pick">${pickFor ? pickFor.pick.map((p, i) => `<button type="button" data-pick="${i}">${esc(p.label)}</button>`).join('') + '<button type="button" data-pick="-1">Back</button>' : ''}</div>`;
      el.classList.toggle('picking', !!pickFor);
    };
    const onClick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      e.stopPropagation();
      if (b.dataset.id === '__more') { el.classList.toggle('open'); if (!pickFor) draw(); return; }
      if (b.dataset.pick != null) { const i = +b.dataset.pick, a = pickFor; pickFor = null; draw(); if (i >= 0 && a) onAction(a.id, a.pick[i].value); return; }
      const a = acts.find((x) => x.id === b.dataset.id); if (!a || a.disabled) return;
      if (Array.isArray(a.pick) && a.pick.length) { pickFor = a; el.classList.add('open'); draw(); return; }
      onAction(a.id, null);
    };
    el.addEventListener('click', onClick);
    for (const t of ['pointerdown', 'touchstart']) el.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    draw(); requestAnimationFrame(() => el.classList.add('on'));
    return {
      el,
      update(o = {}) { if (o.title != null) title = o.title; if (o.tag != null) tag = o.tag; if (o.rows) rows = o.rows; if (o.line != null) line = o.line; if (o.actions) acts = o.actions; if (!pickFor) draw(); },
      // (the impairment's rearranging choices: the buttons change places under the thumb; never with reduced motion)
      shuffle() { if (reducedMotion() || pickFor) return; acts = acts.slice(1).concat(acts.slice(0, 1)); draw(); },
      close() { removeEventListener('wg:dm', onDm); clearTimeout(msgT); el.classList.remove('on'); sheetOpen = Math.max(0, sheetOpen - 1); setTimeout(() => el.remove(), 400); },
    };
  };
  H.feed = (comments = [], { title = 'Thirteen years. Do not disturb.', secs = 10, every = 0.9 } = {}) => {
    const el = document.createElement('div'); el.className = 'feed'; el.setAttribute('aria-label', 'Comments'); el.setAttribute('role', 'button'); el.dataset.n = '0';
    el.addEventListener('click', (e) => { e.stopPropagation(); el.classList.toggle('open'); });
    el.innerHTML = `<div class="post">${esc(title)}</div>`; root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    const timers = [];
    comments.slice(0, 24).forEach((c, i) => timers.push(setTimeout(() => {
      const o = typeof c === 'string' ? { text: c } : c || {};
      const d = document.createElement('div'); d.className = 'c';
      d.innerHTML = `<b>${esc(o.user || 'someone')}</b>${esc(o.text)}${o.likes ? `<em>♥ ${esc(o.likes)}</em>` : ''}`;
      el.appendChild(d); el.dataset.n = String(i + 1);
      while (el.children.length > 7) el.children[1].remove();
    }, i * every * 1000)));
    const done = new Promise((r) => timers.push(setTimeout(r, Math.max(secs, comments.length * every + 1.5) * 1000)));
    return { done, close() { timers.forEach(clearTimeout); el.classList.remove('on'); setTimeout(() => el.remove(), 400); } };
  };
  // the news replay: each clip a card in turn, 'filmed by' under it (Mission 09: every favour, in order)
  H.news = async (clips = [], { title = 'BREAKING', secs = 3.2, line = '' } = {}) => {
    const el = document.createElement('div'); el.className = 'news'; root.appendChild(el);
    const show = (c, i) => {
      el.innerHTML = `<div class="card"><div class="bar">${esc(title)}</div><div class="shot"><span class="rec">${esc(c.time || '')}</span><div class="v">${esc(c.label || '')}</div><span class="by">${esc(c.filmedBy ? 'Filmed by ' + c.filmedBy : '')}</span></div>`
        + `<div class="low">${esc(line || 'Viral hotel guest linked to string of incidents')}<small>${esc(c.where || '')} · clip ${i + 1} of ${clips.length}</small></div></div>`;
    };
    requestAnimationFrame(() => el.classList.add('on'));
    for (let i = 0; i < clips.length; i++) { show(clips[i], i); await new Promise((r) => setTimeout(r, secs * 1000)); }
    el.classList.remove('on'); await new Promise((r) => setTimeout(r, 400)); el.remove();
  };
  H.dispose = () => { cancelAnimationFrame(raf); root.remove(); };
  return H;
}
