// Mog City: the pause menu, GTA's. Esc (or P) in play: the city stops where it is (its frame loop held: the traffic,
// the crowd, the fight, the car; the missions' clocks with it), the sound dips, and the menu comes up: Resume, the brief
// (the objective, the last lines said, the last help), the controls, restart from a checkpoint, the sound, back to the
// title. Esc, P or Resume plays on. In a cutscene too (its clock stops with the city's; Space held still skips it); not
// at the start gate, on the fail screen, or over the full map (its own Esc closes it).
// (A pointer locked to the view for a fight lets go on the browser's own Esc, which the page never hears: that letting
// go, when the game didn't ask for it, opens the menu too.)
// B, any time in play: the brief (the tracker over the radar opened on the last lines: ui.brief).
//   W.paused              true while the menu is up
//   W.clock.now()         game time in ms: performance.now() less the time spent paused (missions time things on it)
//   W.missions            the missions 'Restart' knows: register({ id, title, act, checkpoints: [{ id, label }], active(),
//                         at(), restart(id) }): active() true while it runs, at() the checkpoint it would restart from
//                         now (the later ones are locked until reached), restart(id) starts it again from there
//   import { missions } from './pause.js';  missions(W).register({ ... })   (the same registry, made if not yet)
//   carry(W, id, keep, make)  the mission's stats (TIME, HITS...): kept through a checkpoint restart (keep), new from
//                         make() when it starts from the top
//   ui.pause.restartCurrent() the running mission from its last checkpoint (the stall help's 'Restart the checkpoint')
// In the car, with WAGMI.recoverCar (the driving track's), the menu has 'Reset car to road'.
// Credits: the music, sounds, voices and the rest (wagmi/credits.js); Enter, then ↑↓ scroll it.
// Graphics (only with the city's quality switch, world.look.quality: js/main.js): Auto, High, Medium, Phone (New York,
// on a touch screen) or Low, saved for the next load (a live switch would stall the game for seconds), and 'Reload now';
// what Auto picked here and why (js/gfx-auto.js), the resolution now, 'Reset' when Auto lowered it after slow frames,
// and the machine's report code (wagmi/perf.js) for a friend to read out.
// On a phone (body.touch-enabled): finger-sized rows, the menu scrolling where the screen is short, upright or
// sideways, and the controls' Touch column (wagmi/touch.js's buttons).
//   ui.pause.open(id)     open on one item ('select': Mission select); open() on Resume
//   ui.pause.hold(on, pre) the city held still with no menu (photo mode, photo.js): the clock, the frame loop, the sound;
//                         pre() run before each held frame is drawn. Photo mode: Pause > Photo mode, or O in play
import { creditsHTML } from '../credits.js';
import { world } from '../world/index.js';
// (the story pack, wagmi/story: the missions' names and checkpoints as a Mog has them; Story, `story` being the mission
// select's list here)
import { S as Story } from '../story/index.js';
const Q = new URLSearchParams(location.search);
const DEBUG = Q.has('debug');
// (C3.1, the owner: Subtitles, Pause > Settings, OFF by default: a line with its own recorded voice shows no words unless
// they are turned on (mission/ui.js .wg-sub.voiced); kept on this device; ?subs=1 / ?subs=0 for a session)
export function subsOn() { const m = /[?&]subs=(0|1)\b/.exec(location.search); if (m) return m[1] === '1'; try { return localStorage.getItem('wagmi.subs') === 'on'; } catch { return false; } }
export function setSubs(on) { try { localStorage.setItem('wagmi.subs', on ? 'on' : 'off'); } catch {} document.body?.classList.toggle('wg-subs', !!on); return !!on; }
try { document.body?.classList.toggle('wg-subs', subsOn()); } catch {}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function missions(W = window.WAGMI) {
  if (W.missions) return W.missions;
  const list = new Map();
  return (W.missions = {
    register(m) { list.set(m.id, m); return m; },
    unregister(id) { list.delete(id); },
    get list() { return [...list.values()]; },
    // the one running now (the newest registered first)
    active() { return [...list.values()].reverse().find((m) => { try { return !!m.active?.(); } catch { return false; } }) || null; },
  });
}
export function carry(W, id, keep, make) {
  if (keep && W._mstats?.id === id) return W._mstats.s;
  W._mstats = { id, s: make() };
  return W._mstats.s;
}

const CSS = `
#wg-pause { position: fixed; inset: 0; z-index: 60; display: none; font-family: 'Barlow Condensed', system-ui, sans-serif; color: #fff; user-select: none;
  background: linear-gradient(90deg, rgba(5,6,9,.9), rgba(5,6,9,.7) 48%, rgba(5,6,9,.45)); }
#wg-pause.on { display: block; animation: wgpIn .18s ease-out; }
@keyframes wgpIn { from { opacity: 0; } to { opacity: 1; } }
body.wg-paused .hud, body.wg-paused #wg .wg-line, body.wg-paused #wg .wg-help { opacity: 0 !important; }
#wg-pause * { box-sizing: border-box; }
#wg-pause .mapcr { position: absolute; left: 16px; right: 16px; bottom: max(4px, 1.6vh, env(safe-area-inset-bottom)); text-align: center; font: 500 12px/1.35 Inter, system-ui, sans-serif;
  color: rgba(255,255,255,.62); text-decoration: none; text-shadow: 0 1px 2px rgba(0,0,0,.8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#wg-pause .mapcr[hidden] { display: none; }
#wg-pause .mapcr:hover, #wg-pause .mapcr:focus-visible { color: #fff; text-decoration: underline; }
#wg-pause .sh { text-shadow: 0 2px 10px rgba(0,0,0,.55), 0 1px 2px rgba(0,0,0,.85); }
#wg-pause .wrap { position: absolute; left: max(16px, 6vw); right: max(16px, 6vw); top: max(16px, 9vh); bottom: max(16px, 7vh); display: flex; gap: clamp(16px, 3vw, 44px); }
#wg-pause .side { flex: 0 0 clamp(220px, 26vw, 330px); display: flex; flex-direction: column; }
#wg-pause .hd { font: italic 800 clamp(44px, 6.4vw, 76px)/.9 'Barlow Condensed'; letter-spacing: 1px; text-transform: uppercase; }
#wg-pause .hd b { color: #FFC93C; font-weight: 800; }
#wg-pause .rule { width: 110px; height: 3px; background: #FFC93C; margin: 12px 0 18px; }
#wg-pause .mi { display: block; width: 100%; text-align: left; font: 700 clamp(18px, 2vw, 24px)/1 'Barlow Condensed'; letter-spacing: 2px; text-transform: uppercase; color: rgba(255,255,255,.82);
  background: none; border: 0; border-left: 4px solid transparent; padding: 11px 14px 10px; margin: 2px 0; border-radius: 0 10px 10px 0; cursor: pointer; }
#wg-pause .mi.sel { background: rgba(8,10,14,0.62); border-left-color: #FFC93C; color: #FFC93C; }
#wg-pause .mi:hover:not(.sel) { color: #fff; background: rgba(255,255,255,.06); }
#wg-pause .keys { margin-top: auto; font: 600 14px/1.6 'Barlow Condensed'; letter-spacing: 1px; color: rgba(255,255,255,.6); }
#wg-pause kbd { display: inline-block; min-width: 22px; padding: 0 6px; margin: 0 2px; border: 1px solid rgba(255,255,255,.55); border-radius: 5px; background: rgba(255,255,255,.12); font: 700 14px/20px 'Barlow Condensed'; text-align: center; color: #fff; }
#wg-pause .panel { flex: 1 1 auto; max-width: 640px; align-self: flex-start; max-height: 100%; overflow: auto; padding: 18px 22px 20px; background: rgba(8,10,14,0.62); border-radius: 10px; }
#wg-pause .panel.focus { box-shadow: inset 0 0 0 1px rgba(255,201,60,.45); }
#wg-pause .t { font: 700 13px/1 'Barlow Condensed'; letter-spacing: 3px; text-transform: uppercase; color: #FFC93C; margin: 0 0 8px; }
#wg-pause .t.g { color: rgba(255,255,255,.55); margin-top: 18px; }
#wg-pause .ms { font: italic 800 30px/1 'Barlow Condensed'; text-transform: uppercase; margin-bottom: 14px; }
#wg-pause .ob { font: 600 24px/1.25 'Barlow Condensed'; }
#wg-pause .ln { font: 600 18px/1.3 'Barlow Condensed'; margin: 0 0 5px; color: rgba(255,255,255,.92); }
#wg-pause .ln b { font-weight: 700; letter-spacing: .5px; margin-right: 8px; }
#wg-pause .mu { color: rgba(255,255,255,.55); font: 600 18px/1.3 'Barlow Condensed'; }
#wg-pause .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 6px 28px; }
#wg-pause .row { display: flex; justify-content: space-between; gap: 14px; font: 600 17px/1.75 'Barlow Condensed'; border-bottom: 1px solid rgba(255,255,255,.07); }
#wg-pause .row span:last-child { color: rgba(255,255,255,.7); text-align: right; }
/* the controls: what, the keyboard's, a game pad's */
#wg-pause .ctl { grid-template-columns: repeat(auto-fit, minmax(268px, 1fr)); }
#wg-pause .ctl .row { display: grid; grid-template-columns: 1fr auto 58px; align-items: center; gap: 10px; line-height: 1.25; padding: 4px 0; }
#wg-pause .ctl .row span:nth-child(2) { color: rgba(255,255,255,.7); text-align: right; }
#wg-pause .ctl .row .pd { display: flex; align-items: center; justify-content: flex-end; gap: 2px; white-space: nowrap; }
#wg-pause .ctl .row .pd i { font-style: normal; color: rgba(255,255,255,.55); font-size: 14px; margin: 0 2px; }
#wg-pause .ctl .row .pd kbd { font-size: 15px; }
#wg-pause .ctl .row.th { border-bottom: 0; line-height: 1; margin-bottom: 4px; }
#wg-pause .ctl .row.th .t { margin: 0; }
#wg-pause .ctl .row.th span:not(.t) { font: 700 11px/1 'Barlow Condensed'; letter-spacing: 2px; text-transform: uppercase; color: rgba(255,255,255,.45); }
#wg-pause .opt { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; font: 700 20px/1 'Barlow Condensed'; letter-spacing: 1px; color: #fff; background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.1); border-radius: 10px; padding: 12px 14px; margin: 0 0 8px; cursor: pointer; }
#wg-pause .opt small { margin-left: auto; font: 600 13px/1 'Barlow Condensed'; letter-spacing: 2px; text-transform: uppercase; color: rgba(255,255,255,.5); }
#wg-pause .opt.sel { border-color: #FFC93C; background: rgba(255,201,60,.12); }
#wg-pause .opt.lock { opacity: .4; cursor: default; }
#wg-pause .opt.cur small { color: #FFC93C; }
#wg-pause .sl { display: grid; grid-template-columns: 90px 1fr 48px; align-items: center; gap: 14px; padding: 10px 12px; border-radius: 10px; border: 1px solid transparent; font: 700 19px/1 'Barlow Condensed'; letter-spacing: 1px; }
#wg-pause .sl.sel { border-color: #FFC93C; background: rgba(255,201,60,.08); }
#wg-pause .sl .bar { position: relative; height: 8px; border-radius: 4px; background: rgba(255,255,255,.15); cursor: pointer; }
#wg-pause .sl .bar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 4px; background: #FFC93C; }
#wg-pause .sl .v { text-align: right; color: rgba(255,255,255,.8); }
@media (max-width: 760px) { #wg-pause .wrap { flex-direction: column; overflow: auto; } #wg-pause .side { flex: 0 0 auto; } #wg-pause .keys { display: none; } #wg-pause .mi { padding: 9px 12px 8px; }
  #wg-pause .panel { flex: 0 0 auto; align-self: stretch; max-width: none; overflow: visible; max-height: none; } }
/* the toolbar's Pause (story mode): the menu found without knowing the key, and the only way in on a phone */
#btn-pause { display: none; }
body.wg-story #btn-pause { display: inline-flex; }
/* (and its Brief, a phone's only, 29 Nov: the B key's brief, the objective with the last lines and help, found without
   a keyboard; the toolbar a button wider for it. A computer's toolbar is as it was) */
#btn-brief { display: none; }
body.touch-enabled.wg-story #btn-brief { display: inline-flex; }
body.touch-enabled.wg-story { --wg-toolbar: 204px; }
body.touch-enabled .wg-track .k kbd { display: none; }
/* on a phone (touch only), upright or sideways: rows a finger can hit, nothing under the notch or the home bar, the
   menu scrolled where it doesn't fit, the fight's card away while paused */
body.touch-enabled.wg-paused #wf, body.touch-enabled.wg-paused #touch-controls { visibility: hidden; }
body.touch-enabled #wg-pause .wrap { left: max(16px, 5vw, var(--wg-l)); right: max(16px, 5vw, var(--wg-r)); top: max(16px, 7vh, var(--wg-t)); bottom: max(16px, 5vh, var(--wg-b)); }
body.touch-enabled #wg-pause .mi { min-height: 44px; margin: 0 0 2px; padding: 12px 14px 10px; }
body.touch-enabled #wg-pause .opt { min-height: 44px; }
body.touch-enabled #wg-pause .sl { min-height: 44px; }
body.touch-enabled #wg-pause .sl .bar { height: 12px; border-radius: 6px; }
body.touch-enabled #wg-pause .side { min-height: 0; }
body.touch-enabled #wg-pause .menu { min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
body.touch-enabled #wg-pause .panel { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
body.touch-enabled #wg-pause .keys { display: none; }
#wg-pause .ctl.tch .row { grid-template-columns: 1fr auto auto 58px; }
#wg-pause .ctl.tch .row .tc { color: #FFC93C; text-align: right; font-weight: 700; letter-spacing: .5px; }
#wg-pause .ctl.tch .row .ky { color: rgba(255,255,255,.7); text-align: right; }
#wg-pause .gn { font: 600 18px/1.3 'Barlow Condensed'; margin: 0 0 12px; color: rgba(255,255,255,.92); }
#wg-pause .gn b { color: #FFC93C; font-weight: 700; }
/* (a short screen, a phone on its side: the menu beside its panel, both scrolled) */
@media (max-height: 500px) {
  body.touch-enabled #wg-pause .wrap { flex-direction: row; overflow: hidden; gap: clamp(12px, 3vw, 32px); }
  body.touch-enabled #wg-pause .side { flex: 0 0 clamp(190px, 30vw, 270px); }
  body.touch-enabled #wg-pause .hd { font-size: 36px; }
  body.touch-enabled #wg-pause .rule { margin: 6px 0 8px; width: 80px; }
  body.touch-enabled #wg-pause .mi { font-size: 18px; padding: 12px 12px 10px; }
  body.touch-enabled #wg-pause .panel { flex: 1 1 auto; align-self: flex-start; max-width: 640px; max-height: 100%; overflow: auto; padding: 12px 16px 14px; }
  body.touch-enabled #wg-pause .ms { font-size: 24px; margin-bottom: 8px; }
  body.touch-enabled #wg-pause .ob { font-size: 20px; }
  body.touch-enabled #wg-pause .ln { font-size: 16px; }
  body.touch-enabled #wg-pause .t.g { margin-top: 10px; }
}
/* (upright: the menu two to a row over its panel; the page scrolls) */
@media (orientation: portrait) {
  body.touch-enabled #wg-pause .menu { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px; overflow: visible; }
  body.touch-enabled #wg-pause .mi { margin: 0; font-size: 17px; letter-spacing: 1px; padding: 12px 10px 10px; }
  body.touch-enabled #wg-pause .rule { margin: 8px 0 12px; }
}
/* (a finger's controls: what, then the touch screen's way, nothing else; and the keyboard's footer never on a phone) */
#wg-pause .ctl.tap .row { grid-template-columns: minmax(0, 1fr) auto; }
#wg-pause .ctl.tap .row .tc { text-align: right; color: rgba(255,255,255,.8); }
html.mc-phone #wg-pause .keys, body.wg-tapui #wg-pause .keys { display: none; }
@media (max-width: 600px) {
  #wg-pause .ctl.tch .row { grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; }
  #wg-pause .ctl.tch .row .ky { display: none; }
}
`;

// [what, the keyboard's, a game pad's] (the pad's: its buttons by their standard names, A B X Y, LB RB LT RT, LS RS
// (the sticks) L3 R3 (pressed in), Up Down Left Right (the D-pad), View, Start: drawn as the pad's own, wagmi/pad.js)
// (and the fourth: the touch screen's, wagmi/touch.js's buttons by the names they show; shown only on a touch screen)
const CONTROLS = [
  ['On foot', [['Move', 'W A S D', 'LS', 'stick'], ['Sprint', 'Shift', 'LT · L3', 'SPRINT'], ['Jump', 'Space', 'A', 'JUMP'], ['Get in the car', 'F', 'Y', 'GET IN'], ['Look round', 'drag the mouse', 'RS', 'drag the view']]],
  ['In the car', [['Drive · brake', 'W · S', 'RT · LT', 'stick up · down'], ['Steer', 'A · D', 'LS', 'stick left · right'], ['Boost', 'Shift', 'X', 'BOOST'], ['Get out', 'F (slow down first)', 'Y', 'EXIT'], ['Reset car to road', 'recover', 'B', 'RESET CAR'], ['Electric / Engine', 'Q', 'Up', 'ELECTRIC'], ['Handbrake (a slide, a 180)', 'Space', 'A', 'DRIFT'], ['Thrusters: hop (in place of the handbrake once you have them)', 'Space', 'A', 'HOP'], ['Thrusters: dash left · right', 'Z · C', 'LB · RB', 'DASH ◀ · ▶'], ['Radio on / off (Mog Music)', 'T', 'Down', 'hold RADIO'], ['Radio: next song', 'R', 'Right', 'RADIO'], ['Radio: song back', '', 'Left', ''], ['Look round', 'drag the mouse', 'RS', 'drag the view']]],
  ['Fighting', [['Strike', 'Left click · J', 'X', 'STRIKE'], ['Heavy', 'Right click · K', 'Y', 'HEAVY'], ['Counter (on the cue)', 'Q · L', 'LB', 'DODGE · COUNTER'], ['Dodge', 'C · Space', 'B', 'DODGE · COUNTER'], ['Grab · pick up · throw', 'E', 'RB', 'GRAB'], ['Lock the mouse to the view', 'click in a fight', '', '']]],
  ['Anywhere', [['Map', 'M', 'View', 'Map button'], ['Brief: the objective, the last lines', 'B', 'R3', 'tap the objective'], ['Pause', 'Esc · P', 'Start', 'Pause button'], ['Photo mode', 'O', '', 'Pause › Photo mode'], ['Skip a cutscene', 'hold Space', 'hold A', 'hold anywhere'], ['Menus: choose · OK · back', '↑ ↓ · Enter · Esc', 'Up Down · A · B', 'tap'], ['Need a hand? options', '1 · 2 · 3', 'Up · Right · Down', 'tap one']]],
];
// (a world ridden on Ranger (W.car.kind 'horse'): the car's column is the horse's, and on foot F mounts him)
const HORSE_CONTROLS = [
  ['On foot', [['Move', 'W A S D', 'LS', 'stick'], ['Sprint', 'Shift', 'LT · L3', 'SPRINT'], ['Jump', 'Space', 'A', 'JUMP'], ['Mount Ranger', 'F', 'Y', 'GET IN'], ['Look round', 'drag the mouse', 'RS', 'drag the view']]],
  ['On Ranger', [['Ride · halt', 'W · S', 'RT · LT', 'stick up · down'], ['Steer', 'A · D', 'LS', 'stick left · right'], ['Gallop', 'Shift', 'X', 'BOOST'], ['Walk / trot', 'Q', '', ''], ['Jump (he clears rubble at a gallop)', 'Space', 'A', 'HOP'], ['Swing the bat', 'J · left click', '', ''], ['Buck: hind legs out', 'K · right click', '', ''], ['Dismount', 'F (slow down first)', 'Y', 'EXIT'], ['Back on the road', 'recover', 'B', 'RESET CAR'], ['Look round', 'drag the mouse', 'RS', 'drag the view']]],
];
const controlsFor = () => (window.WAGMI?.car?.kind === 'horse' ? [...HORSE_CONTROLS, ...CONTROLS.slice(2).map(([h, rows]) => [h === 'Fighting' ? 'Fighting on foot' : h, rows])] : CONTROLS);
// Graphics: [the saved choice, its name, what it means] (world.look.quality.set(choice): the next load's)
const GFX_ALL = [['auto', 'Auto', 'Picks for this device: Low unless it plays smooth'], ['high', 'High', 'Every effect'], ['medium', 'Medium', 'Shadows, no reflections'], ['phone', 'Phone', 'Lighter, for phones'], ['low', 'Low', 'Lightest, smoothest']];
const TIER = { high: 'High', medium: 'Medium', phone: 'Phone', low: 'Low' };
// (why Auto picked what it did: js/gfx-auto.js pick)
const WHY = {
  default: 'the safe pick on a computer', measuring: 'checking how smooth it runs here', measured: 'it ran smooth here before',
  'slow-before': 'it ran slow here before', webgl2: 'this browser draws with WebGL 2', software: 'this browser is drawing without the graphics card',
  weak: 'a lighter graphics chip', unknown: 'a graphics card it does not know', 'cpu-slow': 'a slower processor', 'warmup-slow': 'the screen ran slow while loading',
  memory: 'less memory', cores: 'fewer processor cores', phone: 'a phone', 'phone-light': 'a lighter phone', rule: 'the default'
};
// (the graphics card's name, short: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x2504) Direct3D11 ...)' -> 'NVIDIA GeForce RTX 3060')
const gpuName = (p) => {
  const r = String(p?.gpu?.renderer || p?.gpu?.desc || '');
  const m = r.match(/ANGLE \([^,]*,\s*(?:ANGLE Metal Renderer:\s*)?([^,(]+)/);
  return (m ? m[1] : r).replace(/\s+(Direct3D|vs_|OpenGL|Vulkan|Unspecified).*$/i, '').trim().slice(0, 40);
};
// (a pad's column: its buttons drawn, the words between them as they are)
const PAD_IDS = new Set(['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'LS', 'RS', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'View', 'Start']);
const padCol = (s) => (s ? s.split(' ').map((t) => (PAD_IDS.has(t) ? (window.WAGMI?.pad?.glyph?.(t) || `<kbd>${esc(t)}</kbd>`) : `<i>${esc(t)}</i>`)).join('') : '<i>—</i>');
const VOLS = [['master', 'Master'], ['music', 'Music'], ['voice', 'Voices']];

export function createPause(ui) {
  try { document.body.classList.toggle('wg-subs', subsOn()); } catch {}
  const W = window.WAGMI; if (!W || !W.app) return null;
  const app = W.app, cm = app.controllerManager;
  missions(W);
  // game time: the paused stretches left out
  let pausedMs = 0, since = 0;
  W.paused = false;
  W.clock = { now: () => (W.paused ? since : performance.now()) - pausedMs };

  if (!document.getElementById('wg-pause-css')) { const st = document.createElement('style'); st.id = 'wg-pause-css'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div'); root.id = 'wg-pause';
  root.innerHTML = `<div class="wrap"><div class="side"><div class="hd sh">Paused</div><div class="rule"></div><div class="menu"></div>
    <div class="keys"><kbd>↑</kbd><kbd>↓</kbd> select · <kbd>Enter</kbd> OK · <kbd>Esc</kbd> back</div></div><div class="panel"></div></div><a class="mapcr" target="_blank" rel="noopener noreferrer" hidden></a>`;
  document.body.appendChild(root);
  // (a Hometown town: the map data's credit at the menu's foot, linked to OpenStreetMap's copyright page; the full lines
  // on the Credits page. Its place in a game, not over the play: cities/pkg/js/pkg-hud.js, NOTICE)
  const mapCr = root.querySelector('.mapcr');
  const mapCredit = () => {
    const c = window.NYC?.PKG && window.NYC.PKG_CREDIT;
    if (!c) { mapCr.hidden = true; return; }
    mapCr.hidden = false; mapCr.href = c.href; mapCr.title = c.full; mapCr.textContent = `Map data ${c.short}`;
  };
  const menuEl = root.querySelector('.menu'), panel = root.querySelector('.panel');
  // the toolbar's button, beside the Map's
  const btn = document.createElement('button');
  btn.id = 'btn-pause'; btn.className = 'tool-btn'; btn.type = 'button'; btn.title = 'Pause [Esc]';
  btn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/></svg><span class="tool-label">Pause</span><kbd>Esc</kbd>`;
  (document.getElementById('btn-open-map') || null)?.after(btn);
  btn.addEventListener('click', () => { if (pausable()) open(); });
  const briefBtn = document.createElement('button');
  briefBtn.id = 'btn-brief'; briefBtn.className = 'tool-btn'; briefBtn.type = 'button'; briefBtn.title = 'Brief [B]'; briefBtn.setAttribute('aria-label', 'Brief');
  briefBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><line x1="8.5" y1="9" x2="15.5" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8.5" y1="13" x2="15.5" y2="13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8.5" y1="17" x2="12.5" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="tool-label">Brief</span><kbd>B</kbd>`;
  btn.before(briefBtn);
  // (as the B key: never over the gate or a cutscene)
  briefBtn.addEventListener('click', () => {
    const b = document.body.classList;
    if (!isOpen && !b.contains('wg-gating') && !b.contains('wg-cine') && !W.cutscene) ui.brief?.();
  });

  /* ---------------------------------------------------------- the sound -- */
  const vol = { master: 1, music: 1, voice: 1 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem('wagmi.volume') || '{}')); } catch {}
  const base = new Map();
  function applyVol() {
    const bus = W.audio?.bus; if (!bus) return;
    for (const [k] of VOLS) {
      const g = bus[k]; if (!g || !g.gain) continue;
      if (!base.has(g)) base.set(g, g.gain.value);
      g.gain.setTargetAtTime(base.get(g) * Math.max(0, Math.min(1, vol[k])), g.context.currentTime, 0.05);
    }
  }
  if (VOLS.some(([k]) => vol[k] !== 1)) { try { applyVol(); } catch (e) { console.warn('[pause] volume', e); } }
  // the dip while paused: each bus held down a second at a time, so it comes back up a moment after Resume
  let duckT = 0;
  const duck = () => { for (const b of ['music', 'amb', 'sfx', 'voice']) W.audio?.duck?.(b, 0.9, 0.8); };

  /* ---------------------------------------------- holding the city still -- */
  // the city's frame loop (main.js, through the renderer's animation loop): while paused it only draws the frame
  // (the scene as it stood); failing that, its updates are held one by one
  let heldPre = null; // (photo mode's camera, put before each held frame: hold())
  function holdLoop() {
    const anim = app.renderer?._animation;
    if (anim && typeof anim._animationLoop === 'function') {
      if (anim._wgHeld) return;
      const loop = anim._animationLoop; anim._wgHeld = true;
      anim._animationLoop = (t, xr) => { if (!W.paused) return loop(t, xr); try { heldPre?.(); app.renderPipeline?.render(); } catch {} };
      return;
    }
    for (const o of [cm, app.cameraSystem, app.trafficSystem, app.highwayTraffic]) {
      if (!o || o._wgHeld || typeof o.update !== 'function') continue;
      const f = o.update; o._wgHeld = true;
      o.update = function (...a) { if (!W.paused) return f.apply(this, a); };
    }
  }

  /* --------------------------------------------------------- when it may -- */
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable;
  function pausable() {
    const b = document.body.classList;
    if (!app.ready || b.contains('wg-gating') || W.photo?.on) return false;
    if (app.mapSystem?.isFullMapOpen) return false;
    if (document.querySelector('#wg .wg-big.on .choices')) return false; // (the fail screen asks its own question)
    return true;
  }

  /* ----------------------------------------------------------- the menu -- */
  const ALL = [
    ['resume', 'Resume'], ['brief', 'Brief'], ['controls', 'Controls'], ['recover', 'Reset car to road'], ['restart', 'Restart checkpoint'], ['select', 'Mission select'], ['sound', 'Sound'], ['settings', 'Settings'], ['graphics', 'Graphics'], ['photo', 'Photo mode'], ['credits', 'Credits'], ['title', 'Return to title'],
  ];
  // (the car's reset only in the car, and only with the driving track's WAGMI.recoverCar: fixed while the menu is up;
  // Graphics only with the city's quality switch)
  let ITEMS = ALL;
  const quality = () => world.look.quality || null;
  const items = () => (ITEMS = ALL.filter(([id]) => (id !== 'recover' || (cm.activeMode === 'car' && typeof W.recoverCar === 'function')) && (id !== 'graphics' || !!quality()) && (id !== 'photo' || !!W.photo?.can?.(true))));
  // (the choice made here this session: the switch's own may only say so on the next load)
  let gfxPick = null;
  const gfxChoice = () => gfxPick || quality()?.choice || 'auto';
  // (the engine's tiers: San Francisco and the towns have no phone tier; Phone only on a touch screen)
  const GFX = () => GFX_ALL.filter(([k]) => k === 'auto' || ((quality()?.tiers || ['high', 'phone', 'low']).includes(k) && (k !== 'phone' || touchUI())));
  // (the buttons under the choices: Reset what Auto learned, when it lowered the tier here; Reload now)
  // (and the high quality lighting's switch, a computer's only: js/sky-occlusion.js, Auto = on with High; the next load's)
  const HQL = () => (!touchUI() && window.NYC?.HQL) || null;
  const LIGHT_NEXT = { auto: 'on', on: 'off', off: 'auto' }, LIGHT_NAME = { auto: 'Auto', on: 'On', off: 'Off' };
  const gfxExtra = () => [...(HQL() ? ['light'] : []), ...(quality()?.learned?.reason === 'slow' || quality()?.learnedSlow ? ['reset'] : []), 'reload'];
  function gfxDo(x) {
    if (x === 'reset') { try { quality()?.resetLearned?.(); } catch (e) { /* none */ } drawPanel(); return; }
    if (x === 'light') { const H = HQL(); if (H) { try { H.setChoice(LIGHT_NEXT[H.choice] || 'auto'); } catch (e) { /* none */ } } drawPanel(); return; }
    location.reload();
  }
  function setGfx(k) { const q = quality(); if (!q) return; try { q.set(k); } catch (e) { console.warn('[pause] graphics', e); } gfxPick = k; drawPanel(); }
  const touchUI = () => document.body.classList.contains('touch-enabled');
  // (the words for a finger: a phone, or a finger the last thing used, and no game pad in hand (touch.js wg-tapui))
  const tapOnly = () => !document.body.classList.contains('wg-pad') && (document.documentElement.classList.contains('mc-phone') || !!W.tapUI?.() || document.body.classList.contains('wg-tapui'));
  // the recover key's name, from the driving track (WAGMI.recoverCar.key: 'KeyX' or 'X'), for the controls
  const recoverKey = () => { const k = W.recoverCar?.key; return k ? String(k).replace(/^Key|^Digit/, '') : 'see the car controls'; };
  // Mission select: the story's missions (W.storyList(), mission/m3-save.js); a passed one can be played again (W.replay)
  const story = () => W.storyList?.() || [];
  let sel = 0, inPanel = false, sub = 0, isOpen = false, openedAt = 0;
  function brief() {
    const r = ui.recent(), M = W.missions.active();
    const head = M ? `<div class="t">${esc(Story.t(M.act || 'Mission'))}</div><div class="ms sh">${esc(Story.t(M.title || ''))}</div>` : '';
    const lines = r.lines.map(([w, c, t]) => `<div class="ln">${w ? `<b style="color:${c}">${esc(w.toUpperCase())}</b>` : ''}${esc(t)}</div>`).join('');
    return `${head}<div class="t">Objective</div><div class="ob sh">${r.objective || '<span class="mu">No objective right now.</span>'}</div>
      ${lines ? `<div class="t g">Lately</div>${lines}` : ''}${r.help.length ? `<div class="t g">Help</div>${r.help.map((h) => `<div class="ln">${h}</div>`).join('')}` : ''}`;
  }
  // (a help line's key caps for a finger: a cap that names its button ([F|TAKE PHONE]) reads as that name, any other goes;
  // the words beside it say what to do)
  function untouchCaps(el) { for (const k of el.querySelectorAll('kbd')) { const t = k.dataset.touchAs; if (t) k.replaceWith(document.createTextNode(t.toUpperCase())); else k.remove(); } }
  function checkpoints() {
    const M = W.missions.active();
    if (!M) return { M: null, list: [] };
    const ids = M.checkpoints.map((c) => c.id), at = Math.max(0, ids.indexOf(M.at?.() ?? ids[0]));
    return { M, list: M.checkpoints.map((c, i) => ({ ...c, cur: i === at, lock: i > at && !DEBUG })) };
  }
  function drawMenu() {
    menuEl.innerHTML = ITEMS.map(([id, label], i) => `<button class="mi sh${i === sel ? ' sel' : ''}" data-i="${i}">${esc(id === 'recover' && W.car?.kind === 'horse' ? 'Back on the road' : label)}</button>`).join('');
  }
  function drawPanel() {
    const id = ITEMS[sel][0];
    panel.classList.toggle('focus', inPanel);
    if (id === 'resume' || id === 'brief') { panel.innerHTML = brief(); if (tapOnly()) untouchCaps(panel); }
    // (a phone (html.mc-phone) or a finger the last thing used (body.wg-tapui), no pad: the touch screen's controls only, no
    // key and no controller button anywhere on the page; 1 Dec, round 3: the owner saw the keyboard's column on the Fold)
    else if (id === 'controls' && tapOnly()) panel.innerHTML = `<div class="cols ctl tch tap">${controlsFor().map(([h, rows]) => [h, rows.filter(([, k, , t]) => t && (k !== 'recover' || W.recoverCar))]).filter(([, rows]) => rows.length).map(([h, rows]) => `<div><div class="row th"><span class="t">${esc(h)}</span><span>Touch</span></div>${rows.map(([a, , , t]) => `<div class="row"><span>${esc(a)}</span><span class="tc">${esc(t)}</span></div>`).join('')}</div>`).join('')}</div>`;
    else if (id === 'controls' && touchUI()) panel.innerHTML = `<div class="cols ctl tch">${controlsFor().map(([h, rows]) => `<div><div class="row th"><span class="t">${esc(h)}</span><span>Touch</span><span class="ky">Keys</span><span>Controller</span></div>${rows.filter(([, k]) => k !== 'recover' || W.recoverCar).map(([a, k, p, t]) => `<div class="row"><span>${esc(a)}</span><span class="tc">${esc(t || '—')}</span><span class="ky">${esc(k === 'recover' ? recoverKey() : k || '—')}</span><span class="pd">${padCol(p)}</span></div>`).join('')}</div>`).join('')}</div>`;
    else if (id === 'controls') panel.innerHTML = `<div class="cols ctl">${controlsFor().map(([h, rows]) => `<div><div class="row th"><span class="t">${esc(h)}</span><span>Keys</span><span>Controller</span></div>${rows.filter(([, k]) => k !== 'recover' || W.recoverCar).map(([a, k, p]) => `<div class="row"><span>${esc(a)}</span><span>${esc(k === 'recover' ? recoverKey() : k || '—')}</span><span class="pd">${padCol(p)}</span></div>`).join('')}</div>`).join('')}</div>`;
    else if (id === 'recover') panel.innerHTML = W.car?.kind === 'horse' ? `<div class="t">Back on the road</div><div class="ln">Ranger caught on rubble, a wall or a wreck? He's put back on the nearest street, facing along it.</div>` : `<div class="t">Reset car to road</div><div class="ln">Stuck on a wall, a kerb or a lamp post? Your car goes back on the nearest lane, upright and facing the way the traffic goes.</div>
      ${tapOnly() ? `<div style="height:10px"></div><button class="opt" data-recover="1">Reset car to road<small>In the car, any time: RESET CAR</small></button>` : `<div class="mu" style="margin-top:10px;font-size:15px"><kbd>Enter</kbd> to reset${W.recoverCar?.key ? ` · in the car, any time: <kbd>${esc(recoverKey())}</kbd>` : ''}</div>`}`;
    else if (id === 'restart') {
      const { M, list } = checkpoints();
      panel.innerHTML = M ? `<div class="t">${esc(Story.t(M.act || 'Mission'))}</div><div class="ms sh">${esc(Story.t(M.title))}</div>
        ${list.map((c, i) => `<button class="opt${inPanel && i === sub ? ' sel' : ''}${c.lock ? ' lock' : ''}${c.cur ? ' cur' : ''}" data-cp="${i}">${esc(Story.t(c.label))}<small>${c.cur ? 'Last checkpoint' : c.lock ? 'Not reached' : ''}</small></button>`).join('')}`
        : `<div class="t">Restart</div><div class="mu">No mission running: nothing to restart.</div>`;
    } else if (id === 'sound') {
      panel.innerHTML = `<div class="t">Sound</div>${W.audio?.bus ? VOLS.map(([k, label], i) => `<div class="sl${inPanel && i === sub ? ' sel' : ''}" data-v="${k}"><span>${label}</span><div class="bar"><i style="width:${Math.round(vol[k] * 100)}%"></i></div><span class="v">${Math.round(vol[k] * 100)}%</span></div>`).join('')
        : radioRows().length ? '' : '<div class="mu">No sound in this session.</div>'}${radioHTML()}<div class="mu" style="margin-top:12px;font-size:15px">${tapOnly() ? 'Tap a bar to set it' : inPanel ? '<kbd>←</kbd><kbd>→</kbd> change · <kbd>↑</kbd><kbd>↓</kbd> choose · <kbd>Enter</kbd> OK' : '<kbd>Enter</kbd> to change'}</div>`;
    } else if (id === 'settings') {
      const on = document.body.classList.contains('wg-subs');
      panel.innerHTML = `<div class="t">Settings</div><button class="opt${inPanel && sub === 0 ? ' sel' : ''}" data-subs="1">Subtitles<small>${on ? 'On' : 'Off'}</small></button>
        <div class="mu" style="margin-top:8px;font-size:15px">${on ? 'Every line said is shown in words.' : 'Off: voiced lines are heard, not shown. The objective and the HUD stay.'}</div>`;
    } else if (id === 'select') {
      panel.innerHTML = `<div class="t">Mission select</div>${story().map((m, i) => `<button class="opt${inPanel && i === sub ? ' sel' : ''}${m.passed ? '' : ' lock'}" data-ms="${i}">${esc(Story.t(m.title))}<small>${m.passed ? 'Replay' : 'Not passed yet'}</small></button>`).join('') || '<div class="mu">No missions yet.</div>'}
        <div class="mu" style="margin-top:8px;font-size:15px">A replay starts the mission from the top. Your story stays where it is.</div>`;
    } else if (id === 'graphics') {
      const q = quality(), cur = gfxChoice(), now = TIER[q?.tier] || q?.tier || '', opts = GFX(), extra = gfxExtra();
      const be = q?.backend === 'webgpu' ? 'WebGPU' : q?.backend === 'webgl2' ? 'WebGL 2' : '';
      const res = q?.scale && q.scale < 1 ? ` · ${Math.round(q.scale * 100)}% resolution` : '';
      const gpu = gpuName(q?.probe), code = window.mcPerf?.code || '';
      const autoLine = q && q.choice === 'auto' && !q.override ? `Auto picked <b>${esc(TIER[q.auto] || q.auto || '')}</b>${gpu ? ` for ${esc(gpu)}` : ''}${WHY[q.why] ? `: ${esc(WHY[q.why])}` : ''}` : '';
      const learnLine = q?.learnedSlow || q?.learned?.reason === 'slow' ? 'Auto lowered this after slow frames.' : q?.learnedUp ? `Smooth here: Auto tries <b>${esc(TIER[q.learnedUp] || q.learnedUp)}</b> next load.` : '';
      panel.innerHTML = `<div class="t">Graphics</div><div class="gn">Now: <b>${esc(now)}</b>${be ? ` · ${be}` : ''}${res}${gfxPick ? ` · next load: <b>${esc(GFX_ALL.find(([k]) => k === gfxPick)?.[1] || gfxPick)}</b>` : ''}</div>
        ${autoLine ? `<div class="mu" style="margin:0 0 4px;font-size:15px">${autoLine}</div>` : ''}${learnLine ? `<div class="mu" style="margin:0 0 4px;font-size:15px">${learnLine}</div>` : ''}
        ${opts.map(([k, label, note], i) => `<button class="opt${inPanel && i === sub ? ' sel' : ''}${k === cur ? ' cur' : ''}" data-gfx="${k}">${esc(label)}<small>${k === cur ? 'Chosen' : esc(note)}</small></button>`).join('')}
        <div class="mu" style="margin:2px 0 10px;font-size:15px">Changes apply when the game next loads.</div>
        ${extra.map((x, j) => x === 'light' ? `<button class="opt${inPanel && sub === opts.length + j ? ' sel' : ''}" data-gfxlight="1">High quality lighting: ${esc(LIGHT_NAME[HQL()?.choice] || 'Auto')}<small>${HQL()?.on?.() ? 'On now' : 'Off now'} · sky light between the buildings, car reflections · Auto: on with High</small></button>`
          : x === 'reset' ? `<button class="opt${inPanel && sub === opts.length + j ? ' sel' : ''}" data-gfxreset="1">Reset Auto<small>Measure this device again</small></button>`
          : `<button class="opt${inPanel && sub === opts.length + j ? ' sel' : ''}" data-reload="1">Reload now<small>Progress since the last checkpoint is lost</small></button>`).join('')}
        ${code ? `<div class="mu" style="margin-top:8px;font-size:14px">Machine report code: <b>${esc(code)}</b></div>` : ''}`;
    } else if (id === 'photo') {
      panel.innerHTML = `<div class="t">Photo mode</div><div class="ln">The game held where it is, the HUD gone, a free camera round you and your ride: orbit, zoom, height, a look (none, warm, noir, vivid), then save a PNG.</div>
        <div class="mu" style="margin-top:10px;font-size:15px">${touchUI() || tapOnly() ? 'Tap Photo mode to start · drag to orbit, pinch to zoom' : '<kbd>Enter</kbd> to start · in play, any time: <kbd>O</kbd>'}</div>`;
    } else if (id === 'credits') {
      panel.innerHTML = creditsHTML();
    } else if (id === 'title') {
      panel.innerHTML = `<div class="t">Return to title</div><div class="ln">Back to the start screen. This mission starts over from the opening.</div><div style="height:10px"></div>
        <button class="opt${inPanel && sub === 0 ? ' sel' : ''}" data-yes="1">Return to title</button><button class="opt${inPanel && sub === 1 ? ' sel' : ''}" data-no="1">Cancel</button>`;
    }
  }
  const draw = () => { drawMenu(); drawPanel(); };
  // the Sound panel's rows: its sliders (with the game's mixer), then the car radio's Mog Music on / off and, while on,
  // skip the song (wagmi/radio: the choice remembered on this device). Not on horseback: Ranger has no radio.
  const nVol = () => (W.audio?.bus ? VOLS.length : 0);
  const radioRows = () => [...(W.score?.has ? ['score'] : []), ...(!W.radio?.set || W.car?.kind === 'horse' ? [] : W.radio.on ? ['radio', 'skip'] : ['radio'])];
  function radioHTML() {
    const R = W.radio, all = radioRows(); if (!all.length) return '';
    const title = R?.title?.();
    // (a story world's film score: Score on / off, and ←/→ its volume, saved for the game: wagmi/audio/score.js)
    const sc = all.map((r, i) => r !== 'score' ? '' : `<button class="opt${inPanel && sub === nVol() + i ? ' sel' : ''}" data-score="1">Score<small>${W.score.on ? `On ${Math.round(W.score.vol * 100)}%` : 'Off'}</small></button>`).join('');
    const rows = all.filter((r) => r !== 'score'), off = all.length - rows.length;
    return sc + (rows.length ? `<div class="t g">Car radio</div>` : '') + rows.map((r, i) => {
      const s = inPanel && sub === nVol() + off + i ? ' sel' : '';
      return r === 'radio' ? `<button class="opt${s}" data-radio="1">Mog Music<small>${R.on ? 'On' : 'Off'}</small></button>`
        : `<button class="opt${s}" data-skip="1">Skip song<small>${title ? esc(title) : 'Next song'}</small></button>`;
    }).join('') + (!rows.length ? '' : `<div class="mu" style="font-size:15px">${R.on ? 'Plays in the car.' : 'Off: nothing plays in the car until you turn it on.'}</div>`);
  }
  function radioAct(i) { const r = radioRows()[i]; if (r === 'score') W.score.setOn(!W.score.on); else if (r === 'radio') W.radio.toggle(); else if (r === 'skip') W.radio.skip(); sub = Math.min(sub, nVol() + radioRows().length - 1); drawPanel(); }
  const subCount = () => { const id = ITEMS[sel][0]; return id === 'restart' ? checkpoints().list.length : id === 'select' ? story().length : id === 'sound' ? nVol() + radioRows().length : id === 'graphics' ? GFX().length + gfxExtra().length : id === 'title' ? 2 : id === 'settings' ? 1 : 0; };
  // (from inside a cutscene: it is skipped first, as a held Space would, and has let go of the camera before the restart)
  async function leaveScene() {
    if (!W.cutscene || !W.cineSkip?.()) return;
    for (let i = 0; i < 60 && W.cutscene; i++) await new Promise((r) => setTimeout(r, 50));
  }
  async function replay(i) {
    const m = story()[i]; if (!m || !m.passed || !W.replay) return;
    close();
    await ui.fade(1, 0.35);
    await leaveScene();
    try { await W.replay(m.id); } catch (e) { console.warn('[pause] replay', e); }
    setTimeout(() => ui.fade(0, 0.6), 250);
  }

  // the city held (the menu's, and photo mode's without it)
  let held = false;
  function freeze() {
    if (held) return; held = true;
    holdLoop();
    W.paused = true; since = performance.now();
    cm.resetInput?.();
    if (document.pointerLockElement) { gameLetGo = performance.now(); document.exitPointerLock?.(); }
    duck(); duckT = setInterval(duck, 500);
  }
  function thaw() {
    if (!held) return; held = false;
    clearInterval(duckT);
    pausedMs += performance.now() - since; W.paused = false;
    cm.resetInput?.();
  }
  function hold(on, pre = null) {
    if (on) { if (isOpen) close(); heldPre = pre; freeze(); } else { heldPre = null; if (!isOpen) thaw(); }
  }
  function open(at) {
    if (isOpen || W.photo?.on) return;
    freeze();
    isOpen = true; openedAt = performance.now();
    ui.brief?.(false);
    items(); sel = Math.max(0, typeof at === 'string' ? ITEMS.findIndex(([id]) => id === at) : 0); inPanel = false; sub = 0; draw();
    mapCredit();
    root.classList.add('on'); document.body.classList.add('wg-paused');
  }
  function close() {
    if (!isOpen) return;
    isOpen = false; root.classList.remove('on'); document.body.classList.remove('wg-paused');
    thaw();
  }
  function act(id) {
    if (id === 'resume') close();
    else if (id === 'recover') { close(); try { W.recoverCar?.(); } catch (e) { console.warn('[pause] recover', e); } }
    else if (id === 'photo') { W.photo?.open?.(); }
    else if (id === 'credits') { inPanel = true; panel.classList.add('focus'); }
    else if (subCount()) { inPanel = true; sub = 0; if (id === 'restart') { const l = checkpoints().list; sub = Math.max(0, l.findIndex((c) => c.cur)); } if (id === 'graphics') sub = Math.max(0, GFX().findIndex(([k]) => k === gfxChoice())); draw(); }
  }
  // the running mission from its last checkpoint (the stall help)
  function restartCurrent() {
    const { list } = checkpoints(), i = list.findIndex((c) => c.cur);
    if (i >= 0) restart(i);
  }
  async function restart(i) {
    const { M, list } = checkpoints(), c = list[i]; if (!M || !c || c.lock) return;
    close();
    await ui.fade(1, 0.35);
    await leaveScene();
    try { await M.restart(c.id); } catch (e) { console.warn('[pause] restart', e); }
    setTimeout(() => ui.fade(0, 0.6), 250);
  }
  function toTitle() {
    const q = new URLSearchParams(location.search);
    for (const k of ['m1', 'm2', 'm3', 'm4', 'nogate', 'nointro', 'fight']) q.delete(k);
    const s = q.toString();
    close(); ui.fade(1, 0.3).then(() => location.assign(location.pathname + (s ? '?' + s : '')));
  }
  function setVol(k, v) { vol[k] = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10; try { localStorage.setItem('wagmi.volume', JSON.stringify(vol)); } catch {} applyVol(); drawPanel(); }
  function enterSub() {
    const id = ITEMS[sel][0];
    if (id === 'restart') restart(sub);
    else if (id === 'select') replay(sub);
    else if (id === 'graphics') { const o = GFX(); if (sub < o.length) setGfx(o[sub][0]); else gfxDo(gfxExtra()[sub - o.length]); }
    else if (id === 'title') { if (sub === 0) toTitle(); else { inPanel = false; draw(); } }
    else if (id === 'sound' && sub >= nVol()) radioAct(sub - nVol());
    else if (id === 'settings') { setSubs(!document.body.classList.contains('wg-subs')); drawPanel(); }
  }

  /* --------------------------------------------------------- the inputs -- */
  function menuKey(e) {
    const c = e.code, up = c === 'ArrowUp' || c === 'KeyW', down = c === 'ArrowDown' || c === 'KeyS';
    const left = c === 'ArrowLeft' || c === 'KeyA', right = c === 'ArrowRight' || c === 'KeyD', ok = c === 'Enter' || c === 'NumpadEnter' || c === 'Space';
    const back = c === 'Escape' || c === 'Backspace' || c === 'KeyP';
    if (!inPanel) {
      if (up || down) { sel = (sel + (up ? -1 : 1) + ITEMS.length) % ITEMS.length; draw(); }
      else if (ok || right) act(ITEMS[sel][0]);
      else if (back && !(c === 'Escape' && performance.now() - openedAt < 300)) close();
      return;
    }
    const n = subCount(), id = ITEMS[sel][0];
    // (the credits only scroll: redrawing them would jump back to the top)
    if (id === 'credits') { if (up || down) panel.scrollBy({ top: up ? -90 : 90 }); else if (back || left) { inPanel = false; draw(); } return; }
    if (up || down) { sub = (sub + (up ? -1 : 1) + n) % Math.max(1, n); drawPanel(); }
    else if (id === 'sound' && (left || right) && sub < nVol()) { const k = VOLS[sub][0]; setVol(k, vol[k] + (right ? 0.1 : -0.1)); }
    else if (id === 'sound' && (left || right) && radioRows()[sub - nVol()] === 'score') { W.score.setVol(W.score.vol + (right ? 0.1 : -0.1)); if (!W.score.on) W.score.setOn(true); drawPanel(); }
    else if (ok) enterSub();
    else if (back || left) { inPanel = false; draw(); }
  }
  addEventListener('keydown', (e) => {
    if (W.photo?.on) return; // (photo mode's own keys: photo.js)
    if (isOpen) { if (!typing(e) && !e.metaKey && !e.ctrlKey && !e.altKey) { if (!e.repeat || /Arrow/.test(e.code)) menuKey(e); e.stopImmediatePropagation(); e.preventDefault(); } return; }
    if (typing(e) || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!pausable()) return;
      // (an Esc the browser also used to let the pointer go: the menu is up already)
      if (performance.now() - openedAt < 300) { e.stopImmediatePropagation(); return; }
      e.stopImmediatePropagation(); e.preventDefault(); open();
    } else if (e.code === 'KeyB') {
      const b = document.body.classList;
      if (!b.contains('wg-gating') && !b.contains('wg-cine') && !W.cutscene) ui.brief?.();
    }
  }, true);
  addEventListener('keyup', (e) => { if (isOpen && !typing(e)) e.stopImmediatePropagation(); }, true);
  // the browser's own Esc lets a locked pointer go and the page never hears the key: the letting go opens the menu
  // (unless the game let it go itself: the end of a fight)
  let gameLetGo = 0;
  const exitPL = document.exitPointerLock?.bind(document);
  if (exitPL) document.exitPointerLock = () => { gameLetGo = performance.now(); return exitPL(); };
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement || isOpen || W.photo?.on || performance.now() - gameLetGo < 500 || !document.hasFocus()) return;
    if (pausable()) open();
  });
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button, .bar'); if (!t) return;
    if (t.dataset.i != null) { const i = +t.dataset.i; if (i === sel && ITEMS[i][0] === 'resume') return close(); if (ITEMS[i][0] === 'photo') return act('photo'); sel = i; inPanel = false; draw(); if (ITEMS[i][0] === 'resume') close(); return; }
    if (t.dataset.cp != null) { inPanel = true; sub = +t.dataset.cp; return restart(sub); }
    if (t.dataset.ms != null) { inPanel = true; sub = +t.dataset.ms; return replay(sub); }
    if (t.dataset.gfx) { inPanel = true; sub = GFX().findIndex(([k]) => k === t.dataset.gfx); return setGfx(t.dataset.gfx); }
    if (t.dataset.gfxreset) return gfxDo('reset');
    if (t.dataset.gfxlight) { inPanel = true; sub = GFX().length + gfxExtra().indexOf('light'); return gfxDo('light'); }
    if (t.dataset.reload) return location.reload();
    if (t.dataset.recover) return act('recover');
    if (t.dataset.radio || t.dataset.skip || t.dataset.score) { inPanel = true; const i = radioRows().indexOf(t.dataset.score ? 'score' : t.dataset.radio ? 'radio' : 'skip'); sub = nVol() + i; return radioAct(i); }
    if (t.dataset.subs) { inPanel = true; sub = 0; setSubs(!document.body.classList.contains('wg-subs')); return drawPanel(); }
    if (t.dataset.yes) return toTitle();
    if (t.dataset.no) { inPanel = false; return draw(); }
    if (t.classList.contains('bar')) { const k = t.parentElement.dataset.v, r = t.getBoundingClientRect(); inPanel = true; sub = VOLS.findIndex(([v]) => v === k); setVol(k, (e.clientX - r.left) / r.width); }
  });
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  // (opened on one item and into its choices, as Enter there would: REPLAY A MISSION's Mission select)
  function openTo(id) { open(id); if (ITEMS[sel] && ITEMS[sel][0] === id) act(id); }
  return { open, openTo, close, hold, get isOpen() { return isOpen; }, pausable, restartCurrent };
}
