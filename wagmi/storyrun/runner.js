// Mog City story runner: plays one mission of a world, step by step, on Mog City's own parts. The semantics are the
// Story Kit's (GameMog storykit/BUILDER.md, public/storykit/framework/missions/README.md): steps in order, `during`
// side steps alongside (a call while driving: from `at` s in, ended with their step unless persist or until), `if`
// skips a step, `goto` / `end` jump, `checkpoint: true` is where Retry goes back to, a set's meters and flags, the one
// mission timer (hard: fails; soft: LATE and on). The presentation is Mog City's, every piece of it: mission/ui.js's
// objective line, tracker, subtitles, place card, caller card, DMs, counter, hold ring, MISSION PASSED / FAILED (Retry,
// Quit, Skip after three fails) and title cards; gps.js routes and blips, marker.js coronas, turns.js's next-turn
// banner (the GPS draws it in the car); cine.js's director for cutscenes (bars, hold Space to skip); calls.js's car
// phone; combat's fights; pursuit's chases; m2-drive.js for a car to tail; the pause menu's checkpoints. hud.js adds a
// choice, a timer and meters in the same look.
//   createRunner(ctx) -> { play(def, { act }) -> Promise<'pass' | 'quit'>, opening(def.opening), stop(), state, M }
// ctx: { W, world, places, cast, hud, host, save, flags: { autoAnswer, autoChoose, autoCard } }
// Every kind of the pack schema is handled; the two with no Mog City part yet (patrol, wallet) say so in the console and
// pass, so a story still plays through (KINDS_STUB). stealth stands Mog City's own lookouts (m2-stealth.js) at the
// story's places; convoy and ally drive the story's own cars through the city (m2-drive.js); roadblock parks cars across
// a street (the GPS routes round it, a ram at speed goes through); passenger has a pick-up, a drop-off and rules. `scene` plays
// one of Mog City's own authored set pieces by name (SCENES: the opening, Mission 1's swap and tracker, Missions 2 and
// 3's scenes), never a copy. A step with a `ref` (PART_REFS: 'm2.tail', 'm3.escape'...) is one of Mog City's own mission
// phases, played by its own code (m2.js / m3.js playPart): its rules, objective, calls, cast and fail reasons; the
// world keeps the order, the checkpoints, the fail screen and the card. `passenger`: a cast member walks to the car and
// rides in a seat of it (the roadster's passenger seat, a sheet car's front or back), seen through the glass, and gets
// out again; `comfort`: a passenger's comfort meter (braking, cornering and knocks drain it, smooth driving refills it).
import * as THREE from 'three/webgpu';
import { createGPS } from '../mission/gps.js';
import { createMarker } from '../mission/marker.js';
import { createDirector, keys, handheld, clamp, ease, portLens } from '../mission/cine.js';
import { missions as registry } from '../mission/pause.js';
import { place as putAt, outBesideCar } from '../intro.js';
import { rideWanted, yours } from './rides.js';
import { test, value, flagName } from './cond.js';
import { createTimers, meterText, deltaText, progress, damageOf, seen as inSight, band as bandRule, convoyRule, speedRule, MPH, tailStart, tailRule, retryChoices, chaseOpening, standingOpens, wayThere, shortestRoute, CLEAR_WAY } from './rules.js';
import { createSets } from './sets.js'; import { ROOMS } from './rooms.js';
import { warmList, feedList } from './prewarm.js';
import { createVcall } from './vcall.js';
import { createStoryProps, stretchCar } from './storyprops.js';
import { propKind } from './props.js';
import { shotMove, pathOf, carSight, clearRoom, outOfBoxes, inBoxes } from './shotcam.js';
import { chairProp, lanyardOn, lanyardOff, pushHands } from './npc-dress.js';
import { createJuice } from './juice.js';
import { lineUp } from './talkfirst.js';
import { ownsSub, lineBusy, PASS_HOLD } from './subs.js';
import { createGuide, propOf, reword, PROP_RIDES } from './guide.js';
import { nearestRoad } from './hw-drive-s4.js'; import { gunshot } from './gunner.js'; import { QUIET_CUT } from './hw-drive.js';
import { createAction, clearLens, lensOnPerson, readable, speakerLens, bodyOn, FAR, SWUNG } from './action.js';
import { gazeAim, gazeStep, neckLimit } from './cast.js';
// (C3.1, the owner's pace: a world whose voice asks for it (voice.pace) holds a wordless shot at most PACE_HOLD s, a fade at most PACE_FADE s)
const PACED = () => !!globalThis.WAGMI?.pack?.def?.voice?.pace, PACE_HOLD = 1.5, PACE_FADE = 0.4;
const SET_AHEAD = new WeakSet(); // (C3.2: a scene's set already built ahead, runner step loop)
import { armTo } from '../mission/m3-set.js';
import { world as cityWorld } from '../world/index.js';
import { createReach, reachReason } from './reach.js';
import { createLensGuard, headRoom, bodyRoom } from './lensguard.js'; import { landmarkSight } from './landmark-sight.js';
import { closeLock } from './headlock.js';
import { charLook } from './charlight.js'; import { eyeLevel } from './vcall-plan.js';
import { gaitPace } from '../retarget.js';
import { pointsOf, portAim, lensOf, frameProblems, bodyOf, nearest, faceLens } from './framing.js';
import { createClock, parseClock, parseCountdown, unlockOf, clockText, bandOf as clockBand, dayHour, duskLit, EVENINGS } from './clock.js'; import { createPhoneHud } from './phone-hud.js';
import { createHotelWeek, HW_STEPS } from './hotelweek.js'; import { unmaskedBefore, unmaskShots } from './act2-rules.js'; import * as wardrobe from './wardrobe.js'; import { createHwDrive, boostFor } from './hw-drive.js'; import { createExploreUI } from './explore-ui.js';
import { beatOf, gapAfter, readingTime, playTurns, DECODE, cutInto } from '../radio/turns.js'; import { reactPools, callTup, OVERLAP_IN } from './talk.js'; import { importRetry } from '../net.js';

const PI = Math.PI;
export const KINDS_STUB = new Set(['patrol', 'wallet']);
// (the steps that fight or bring the Suits: they wait for the fights' install, game.js WAGMI.combatReady)
const COMBAT_STEPS = ['fight', 'ambush', 'flee', 'roadblock', 'pursuit', 'chase', 'herd'];
// (a limo's stretch, m: the sedan made a stretch limousine, about 7.4 m long)
export const LIMO_STRETCH = 2.6;
// (the crash that fires a world call's 'hit' pool, m/s: a knock under it is driving, not a crash)
export const HIT_SPEED = 4.5;
// a phone's ring at most, and at least (s), in a world whose ring-outs are answered (calls.ringOut 'answer': ringSecs,
// jh-polish2 B5); every other world's ring when its step names none (s)
export const RING_SECS = 4, RING_MIN = 1.5;
export const RING_OLD = 8;
// Mog City's own mission phases a step can play by ref ('m2.tail'): m2.js and m3.js playPart
const PART_IDS = { m2: ['start', 'go', 'tail', 'yard', 'fight', 'chase', 'crash', 'phone', 'chat'], m3: ['garage', 'square', 'rally', 'rigs', 'dump', 'escape', 'ret', 'home'] };
const PART_MOD = { m2: () => importRetry(() => import('../mission/m2.js')), m3: () => importRetry(() => import('../mission/m3.js')) };
export const partOf = (ref) => { const [m, n, x] = String(ref || '').split('.'); return !x && Object.prototype.hasOwnProperty.call(PART_IDS, m) && PART_IDS[m].includes(n) ? [m, n] : null; };
export const PART_REFS = Object.entries(PART_IDS).flatMap(([m, l]) => l.map((n) => `${m}.${n}`));
// the authored set pieces a `scene` step can name: Mog City's own code, as the shipped game plays them
export const SCENES = {
  opening: (W) => importRetry(() => import('../intro.js')).then((m) => m.playOpening(W)),
  'm1.arrival': (W) => importRetry(() => import('../mission/m1.js')).then((m) => m.playScene(W, 'arrival')),
  'm1.tracker': (W) => importRetry(() => import('../mission/m1.js')).then((m) => m.playScene(W, 'tracker')),
  // (set dressing, at once: the park as Mission 1 dresses it, the van at its mark, the street there held clear)
  'm1.park': (W) => importRetry(() => import('../mission/m1.js')).then((m) => m.playScene(W, 'park')),
  // (the Suits' van alone at its mark, as Mission 1's drive puts it there 320 m out: a drive's dressNear)
  'm1.van': (W) => importRetry(() => import('../mission/m1.js')).then((m) => m.playScene(W, 'van')),
  // Missions 2 and 3's authored scenes, their phases of the same name (the runner plays them as parts: runPart)
  ...Object.fromEntries(['m2.start', 'm2.crash', 'm2.chat', 'm3.garage', 'm3.rally', 'm3.dump', 'm3.home'].map((id) => [id, (W, o) => PART_MOD[id.slice(0, 2)]().then((m) => m.playPart(W, id.slice(3), o))])),
};
const TRAVEL = new Set(['drive', 'stops', 'walk', 'pursuit', 'tail', 'search', 'tow']);
const BACKGROUND = new Set(['trigger', 'comfort', 'patrol', 'stealth', 'roadblock']);
// (a stealth with somewhere to get to or a time to last, and a roadblock with somewhere past it, are steps of their own;
// without, they run beside the steps after them until the mission ends)
const background = (d) => BACKGROUND.has(d.type) && !d.ref && !((d.type === 'stealth' && (d.to || d.secs)) || (d.type === 'roadblock' && d.to));
const QUIET_STEPS = new Set(['call', 'wait', 'say', 'choice', 'dm', 'voicemail', 'voicenote']);
const ENDS_WITH_HOST = new Set([...BACKGROUND, 'pursuit', 'beat', 'tail', 'convoy', 'call']);
const TIPS = {
  ko: ['Hit with [J]. When the cue over a man turns ', { yellow: 'yellow' }, ', counter with [Q]; when it is ', { red: 'red' }, ', roll away with [C].'],
  left: ['Stay with the fight until it is over: it is lost past 150 m.'],
  time: ['Take the quickest route: the ', { 'yellow line': 'yellow' }, ' on the radar. Hold [Shift] to boost.'],
  caught: ['Break their line of sight, then keep moving until the search circle runs out.'],
  seen: ['Keep out of the cones on the ground. Go round behind them, or take one down from behind with [E].'],
  // (in a car with no boost, a van or a truck: wagmi/storyrun/ride.js setClass)
  timeSlow: ['Take the quickest route: the ', { 'yellow line': 'yellow' }, ' on the radar, and keep your foot down on the straights.'],
  speed: ['Watch the ', { 'speed limit': 'yellow' }, ' on the right: ease off before it counts.'],
  wreck: ['Give the car room: hold back in the ', { 'band': 'blue' }, ', and brake early when it stops.'],
  lost: ['Stay close enough to keep them in sight, and back off if they slow down.'],
  // (the wild steps: a sneak heard, a flee caught)
  heard: ['Near them, walk: press [Q] and Ranger goes at a walk. Keep the ', { 'NOISE': 'yellow' }, ' bar from filling, and give them a wide berth.'],
  overrun: ['Meet each wave before it reaches the tents: ride out toward the ', { 'red marker': 'red' }, ' and they turn on you instead.'],
  chased: ['Hold [Shift] to gallop and keep to the ', { 'yellow line': 'yellow' }, ': it is never quite as fast as a gallop. Jump what is in the way with [Space].'],
  // (a place the story names that this map does not have: Colter Land on its spawn district, 16 Nov. Retrying cannot
  // bring it back, so Skip is offered at once)
  place: ['This part of the story is somewhere this map does not reach yet. ', { 'Skip': 'yellow' }, ' goes on to the next part.'],
};
class Fail extends Error { constructor(reason, kind = null, o = {}) { super(reason); this.reason = reason; this.kind = kind; this.tip = o.tip || null; this.sounded = !!o.sounded; this.reach = o.reach || null; } }
class Stop extends Error {}

export function createRunner(ctx) {
  const { W, world, places, cast, hud, host } = ctx;
  const app = W.app, cm = app.controllerManager, P = W.person, car = W.car, ui = W.ui, sfx = W.sfx;
  const gps = W.gps || (W.gps = createGPS(W));
  const marker = W.marker || (W.marker = createMarker(THREE, app.scene, { color: '#FFC93C', radius: 3 }));
  // (the action beats' punch: alerts, stings, a beat of slow motion, the clock's red edge: juice.js)
  const juice = W.juice || (W.juice = createJuice(W));
  // (where to go, always: a beacon over the objective's spot, on the screen over everything, its name and how far; the
  // hold-F prompt from 40 m on foot; 'Follow the marker' after 90 s stuck far off: guide.js. Its source, below, is the
  // GPS's own target (a reachable spot) and the hold the step waits on)
  const guide = W.guide || (W.guide = createGuide(W, THREE, { gps, ui, groundY: (x, z) => groundY(x, z), createMarker }));
  // (free roam between missions: the next one's start, its marker and its name, as index.js has routed the GPS there
  // (W.nextMission); the RC playtest, P9: "no direction during free roam between missions", 160 s from BT-3 to DL-4)
  const nextSource = () => {
    const n = W.nextMission;
    if (!n || W.cutscene || (M && M.live && !M.tok.dead)) return null;
    return { x: n.x, z: n.z, name: n.name || '', hold: null, key: `next|${n.id || ''}` };
  };
  guide.source = () => {
    if (!M || !M.live || M.tok.dead || M.inScene) return M?.inScene ? null : nextSource();
    const g = gps.dest; if (!g) return null;
    const q = g.follow ? g.follow() : g; if (!q) return null;
    const h = M.holding;
    return { x: q.x, z: q.z, name: g.name || '', hold: h ? { reach: h.reach, label: h.label } : null,
      key: `${ui.stepId}|${g.follow ? 'follow' : `${Math.round(q.x / 4)},${Math.round(q.z / 4)}`}` };
  };
  // (the action layer, r8: title slams, a step's sting / shake / slow motion / camera, the chase's lens, speed lines and
  // its moments, an act's cliffhanger, a cutscene shot's grammar: action.js; on by itself in a hometown world)
  const action = W.action || (W.action = createAction(W, juice, world.def));
  const def0 = world.def;
  // (Goonstown C5.2, the owner: every police car a cutscene parks or a chase sends is the marked interceptor the story's
  // police drive, not the cast crew's old boxy patrol car: a world names it (`policeCar`, hw-world.mts); else as before)
  // (C5.4, the coordinator on M09: a line's subtitle showed at the wheel as the car stopped, though the owner wants none (3 Dec):
  // only a line the voice plan finds by its exact words is 'voiced' and hidden (mission/ui.js), so a line whose words drift by
  // a character showed. In Goonstown every story line is voiced: all subtitles hidden unless the player turns them on
  // (Pause > Settings: body.wg-subs). ?subs=1 shows them as before)
  if (def0.id === 'hotel-week' && typeof document !== 'undefined' && !document.getElementById('hw-nosubs-css')) { const st = document.createElement('style'); st.id = 'hw-nosubs-css'; st.textContent = 'body.hw-nosubs:not(.wg-subs) #wg .wg-sub { visibility: hidden !important; }'; document.head.appendChild(st); document.body.classList.add('hw-nosubs'); }
  const POLICE_CAR = String(def0.policeCar || (def0.id === 'hotel-week' ? 'hotel/doug-interceptor' : 'hotel/patrol-cruiser')).replace(/^hotel\//, ''); // (C5.4: Goonstown's police are the interceptor even on a world that does not name it)
  const now = () => (W.clock ? W.clock.now() : performance.now());
  const inCar = () => cm.activeMode === 'car';
  const me = () => (inCar() ? car.position : P.position);
  const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
  const heroName = world.heroName || def0.hero || 'Dan';
  let M = null;
  // (Hotel Week: the campaign clock (clock.js: the time of day and the launch countdown, one clock) and Jake's phone
  // (phone-hud.js), only for a world that uses them: a pack clock, a clock time ('19:30', 'D3 19:30'), or one of the
  // steps (hotelweek.js). Every other world's hours are as they were)
  const usesHw = (() => { const any = (l) => (l || []).some((x) => x && (HW_STEPS.includes(x.type) || (x.type === 'ride' && x.driver) || (typeof x.time === 'string' && parseClock(x.time)) || any(x.during) || any(x.do) || (x.beats && Object.values(x.beats).some(any)))); return !!def0.clock || (def0.missions || []).some((m) => (typeof m?.time === 'string' && parseClock(m.time)) || any(m?.steps)); })();
  const hwClock = usesHw ? (W.hwClock || (W.hwClock = createClock(W, { unlock: unlockOf(def0.clock?.unlock) }))) : null;
  // (a world's own evenings by its id, clock.js EVENINGS: Hotel Week's Mission 07 golden hour and Day Seven dusk)
  if (hwClock) hwClock.evenings = EVENINGS[def0.id] || null;
  if (hwClock && def0.clock?.start && ctx.save?.campaign?.T == null) hwClock.T = hwClock.unlock - (parseCountdown(def0.clock.start) ?? 160);
  if (hwClock && typeof ctx.save?.campaign?.T === 'number') hwClock.T = ctx.save.campaign.T;
  const hwPhone = usesHw ? (W.hwPhone || (W.hwPhone = createPhoneHud(W, { clock: hwClock }))) : null;
  const isClockTime = (id) => !!hwClock && typeof id === 'string' && (id === 'clock' || !!parseClock(id));
  // (a world call's 'hit' pool: his car hitting something hard (crash.js 'hit': a car, a wall, a solid prop, at 4.5 m/s
  // or more) while a world's car-phone call talks; calls.js keeps 7 s between reacts. Until 18 Nov nothing fired it:
  // Colter Land's chase calls' hit lines were voiced and stored and never heard (live, OF-2: 21 hits, no react)
  if (W.crash?.on && !W.packHitOff) W.packHitOff = W.crash.on('hit', (e) => {
    const id = W.calls?.live; if (!id || !String(id).startsWith('pack:') || W.cutscene || W.paused) return;
    if ((e?.kind === 'prop' && !e.solid) || !((e?.speed || 0) >= HIT_SPEED)) return;
    W.calls.react?.('hit');
  });

  /* ------------------------------------------------------------------ tokens -- */
  const tokOf = (parent = null) => ({ dead: false, err: null, parent });
  const deadOf = (t) => { for (let x = t; x; x = x.parent) if (x.dead) return x; return null; };
  const wait = (cond, t) => new Promise((res, rej) => {
    const f = () => {
      const d = deadOf(t); if (d) return rej(d.err || new Stop());
      if (W.paused) return requestAnimationFrame(f);
      let ok = false; try { ok = cond(); } catch (e) { return rej(e); }
      if (ok) res(); else requestAnimationFrame(f);
    };
    f();
  });
  const delay = (secs, t) => { const end = now() + secs * 1000; return wait(() => now() >= end, t); };
  const kill = (t, err = null) => { if (t && !t.dead) { t.dead = true; t.err = err; } };

  /* -------------------------------------------------------------- the words -- */
  // (the ride's own words where it has them, a horse's 'Mount', 'Ride', 'Halt': wagmi/horse fitHorse; a car's Mog City's)
  const rideWord = (k, dflt) => (car.words && car.words[k]) || dflt;
  const COLOUR6 = /^#[0-9A-Fa-f]{6}$/;
  const tokens = (s) => String(s ?? '')
    .replace(/\{ride\.name\}|\{ride\}/g, car.label || 'your car').replace(/\{ride\.board\}/g, rideWord('board', 'Get in')).replace(/\{ride\.go\}/g, rideWord('go', 'Drive')).replace(/\{ride\.park\}/g, rideWord('park', 'Stop'))
    .replace(/\{name\}/g, heroName)
    // (a site of the mission by its id, its name in this city: 'Fill up at **{site.gas}**', places.js)
    .replace(/\{site\.([a-z][a-z0-9_-]{0,31})\}/g, (all, id) => (M && places.siteName?.(M.def, id)) || 'there');
  // '**bold**' -> Mog City's one coloured noun (yellow: a place); '**bold**{red}' names its colour (yellow, red, blue, green)
  const parts = (s, color = 'yellow') => {
    const out = []; const re = /\*\*(.+?)\*\*(?:\{(yellow|red|blue|green)\})?/g; let at = 0, m; s = tokens(s);
    while ((m = re.exec(s))) { if (m.index > at) out.push(s.slice(at, m.index)); out.push({ [m[1]]: m[2] || color }); at = m.index + m[0].length; }
    if (at < s.length) out.push(s.slice(at));
    return out.length ? out : [s];
  };
  const colorOf = (who) => (who ? cast.color(who) : '#FFFFFF');
  let saying = 0; // (lines being said now: the idle nudge waits for them)
  const VOICED = (who, text) => !!W.voice?.speaks?.(who, text) || !!W.voice?.has?.(who, text);
  function mumble(who, text, secs) {
    if (!sfx || VOICED(who, text)) return;
    const f0 = cast.f0(who), ph = text.match(/[^.?!]+[.?!']*/g) || [text];
    let at = 0;
    for (const p of ph) { const n = p.trim().length; if (!n) continue; setTimeout(() => sfx.play('mumble', { f0: f0 * (0.96 + Math.random() * 0.08), dur: Math.min(0.5, Math.max(0.2, 0.1 + n * 0.02)), gain: 0.26, q: /\?/.test(p) }), at * 1000 + 30); at += p.length / text.length * secs; }
  }
  // a line: its subtitle (its recording or clip plays from it: radio/voices.js), held as long as its voice (its
  // recording's length, or a world clip's or the browser voice's followed to its end), else its reading time or the
  // line's own secs. Handed over from the line said just before as the beat says (radio/turns.js: a quick reply 0.12 s,
  // else 0.3 s, a written pause / pre / post as written); its subtitle stays up into that gap, until the next one.
  //   beat: { how, pre, post, pause, overlap } (a story line's own optional fields; anything else ignored)
  let lastSaid = null, lastEnd = -1e9, subGen = 0;
  // (how a line is said, on its subtitle for the speaker's face: face.js reads it with the words, a tense line's brows up
  // and no resting smile, the characters crew 30 Nov: Jake's 911 call wore the avocado joke's half-smile)
  const subHow = (how) => { try { const el = document.querySelector('#wg .wg-sub'); if (el) el.dataset.how = how || ''; } catch {} };
  // (C3.2: the floor, read by mission/calls.js: a car-phone call never starts its next line over one of the runner's)
  W.floorBusy = () => saying > 0;
  async function say(who, text, t, { secs = null, phone = false, radio = null, ...beat } = {}) {
    text = tokens(text);
    // (a recorded line still playing, a car-phone call's or the last step's, is heard out first, up to 6 s; not the
    // line before, written to be cut into (its cut, or a trail-off): this one cuts in over it)
    const cutIn = !!lastSaid && (now() - lastEnd) / 1000 < 0.5 && cutInto(lastSaid);
    if (!cutIn && W.voice?.left?.() > 0.08) { const t0 = now(); await wait(() => !(W.voice.left() > 0.08) || now() - t0 > 6000, t); }
    // (C3.2, the owner: "Gone silent how?" cut off by Ruiz's radio. No speaker ever starts over another's line: a car-phone
    // call's line up (W.calls.talking, its clip may not have started yet), or another of the runner's own lines still
    // saying (a drive's talk beside a step's), is heard out first, up to 10 s; then the hand-over gap)
    if (!cutIn && (W.calls?.talking || saying > 0)) { const t0 = now(); await wait(() => (!W.calls?.talking && saying <= 0 && !(W.voice?.left?.() > 0.08)) || now() - t0 > 10000, t); lastEnd = Math.max(lastEnd, now() - 1); }
    const L = { who, text, ...beatOf(beat) };
    // (C3.2 plays: M12's Ruiz and Park's video call both found the floor free in the same instant and spoke over each other:
    // the floor is claimed here, before the hand-over gap, so a second speaker waits for this one)
    if (!cutIn && saying > 0) { const t0 = now(); await wait(() => saying <= 0 || now() - t0 > 10000, t); }
    saying++;
    try { const since = (now() - lastEnd) / 1000, g = lastSaid && since < 1.5 ? gapAfter(lastSaid, { ...L, overlap: false }) - since : L.pre || 0; if (g > 0.02) await delay(g, t); } catch (e) { saying--; throw e; }
    const rec = W.voice?.dur?.(who, text) || 0, voiced = VOICED(who, text);
    // (a line written with a cut: held for that share of it, the next one cuts in)
    const read = Math.max(readingTime(text), secs || 0), hold = (rec > 0 ? rec : read) * (L.cut > 0 ? L.cut : 1);
    // (C3: in a world whose voices are placed live (def.voice.context), a video call's far end is a laptop's speaker, not a telephone)
    if (phone) W.voice?.fx?.(who, phone === 'video' && W.pack?.def?.voice?.context ? 'video' : 'phone');
    W.voice?.cue?.({ cut: cutIn, how: L.how || null });
    subGen++; ui.sub(who || null, text, colorOf(who), radio ?? (phone || onAir(who))); subHow(L.how);
    mumble(who, text, hold);
    M?.log.push(['say', who, text]);
    try {
      if (rec > 0 || !voiced || L.cut > 0) await delay(hold, t);
      else {
        // (a world's clip, its length known once decoded, or the browser's voice: followed to its end, never cut)
        const t0 = now(), on = () => W.voice?.left?.() > 0.03 || !!W.voice?.synthOn;
        await wait(() => on() || now() - t0 > 900, t);
        if (on()) await wait(() => !on() || now() - t0 > (read + 6) * 1000, t); else { const rest = read - (now() - t0) / 1000; if (rest > 0) await delay(rest, t); }
      }
    } finally {
      saying--; if (phone) W.voice?.fx?.(who);
      lastSaid = L; lastEnd = now();
      // (the subtitle up through the hand-over: cleared only if no line follows it, and only while it is still this
      // line's: a cutscene's, a call's or a video call's line put up meanwhile is theirs to take down, subs.js)
      const g = subGen; setTimeout(() => { if (g === subGen && !saying && ownsSub(document.querySelector('#wg .wg-sub'), text)) ui.sub(null); }, 450);
    }
    if (L.post) await delay(L.post, t);
  }
  // (a story line: [who, text, secs] or { who, text, secs, how, pre, post, pause, overlap })
  const tuple = (l) => (Array.isArray(l) ? { who: l[0], text: l[1], secs: l[2] } : l);
  const beatIn = (l) => (l && typeof l === 'object' && !Array.isArray(l) ? { how: l.how, pre: l.pre, post: l.post, pause: l.pause, overlap: l.overlap, cut: l.cut, beat: l.beat } : {});
  // (a voice only ever heard over the air: its lines are radio lines on screen too)
  // (one heard only over the air, except in the missions where he is there in person: his cast entry's `present`,
  // mission ids: Deacon Vale in M6, the last wave's boss)
  // (a body of his own and `present`: in person only in those missions, on the air in every other: Pike in M1)
  const onAir = (w) => { const c = w && world.castOf?.(w); return !!((c?.voiceOnly || Array.isArray(c?.present)) && !(Array.isArray(c.present) && M && c.present.includes(M.def?.id))); };
  // the runner pack writes call speakers upper-cased: back to the cast's own name
  // (C4: Mandi is Jenna in Goonstown (the owner, 4 Dec): the engine's own 'Mandi' (barks, the passenger, the gunner) finds a
  // world's Jenna, and the other way round (Mandi's Revenge keeps its Mandi))
  const NAME_ALIAS = { MANDI: 'JENNA', JENNA: 'MANDI' };
  const castName = (w) => { if (!w) return w; if (world.castOf(w)) return w; const keys = Object.keys(def0.cast || {}), U = String(w).toUpperCase(); const k = keys.find((n) => n.toUpperCase() === U) || (NAME_ALIAS[U] && keys.find((n) => n.toUpperCase() === NAME_ALIAS[U])); return k || w; };

  /* ---------------------------------------------------------- state and sets -- */
  const meterDefs = () => (def0.hud?.meters || []);
  // the world's meters on the HUD (rules.js meterText: money with commas, and its goal: '$430,000 / $1,000,000', its
  // progress under it); from = a mission's state, or the save between missions
  function showMeters(from = M?.state.meters, hiddenIds = M?.def.hiddenMeters) {
    const hidden = new Set(hiddenIds || []);
    hud.meters(meterDefs().filter((m) => m.kind !== 'hidden' && !hidden.has(m.id)).map((m) => {
      const v = Math.round(from?.[m.id] ?? m.start ?? 0);
      return { label: m.label || m.id, text: meterText(m, v), k: progress(m, v) };
    }));
  }
  const cond = (c) => test(c, M.state, ctx.save.done);
  function applySet(set) {
    if (!set) return;
    if (Array.isArray(set)) { for (const e of set) applySet(e); return; }
    if (set.if && !cond(set.if)) return;
    for (const [k, raw] of Object.entries(set.meters || {})) {
      const cur = M.state.meters[k] || 0, md = meterDefs().find((m) => m.id === k);
      let next = raw && typeof raw === 'object' ? (raw.to != null ? raw.to : cur + (raw.add || 0)) : cur + raw;
      if (md) { if (md.min != null) next = Math.max(md.min, next); if (md.max != null) next = Math.min(md.max, next); }
      M.state.meters[k] = next;
      // (a change while he plays, flashed beside the meter: '+$85,000', '-$5,000'; with a till's ring for money)
      if (M.live && md && md.kind !== 'hidden' && Math.round(next - cur)) { hud.delta?.(md.label || md.id, deltaText(md, next - cur), next > cur); if (md.kind === 'money') sfx.play(next > cur ? 'ding' : 'thunk', next > cur ? { gain: 0.22 } : { gain: 0.2, f: 110, ring: false }); }
    }
    for (const [k0, v] of Object.entries(set.flags || {})) { const k = flagName(k0); M.state.flags[k] = v && typeof v === 'object' && 'add' in v ? (+M.state.flags[k] || 0) + v.add : v; }
    if (set.label) M.state.label = set.label;
    showMeters();
  }

  /* --------------------------------------------------------------- the world -- */
  // (a place the map does not have fails the step loudly, never idles: its MISSION FAILED with Skip at once (play()), on
  // the test drive's page too (index.js); logged once a mission and place. 16 Nov: Colter Land on its spawn district
  // stood him on foot with no objective under ?autopilot=1, the tail's whole route on places the district lacks)
  const missingSaid = new Set();
  // (hwsr ui-driving-3: a desk phone's bell, synthesised: two bell partials struck at 20 Hz for 1.6 s, 2.4 s apart)
  const deskBell = (times = 2) => {
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      const ac = deskBell.ac || (deskBell.ac = new AC()); ac.resume?.();
      for (let k = 0; k < times; k++) {
        const t0 = ac.currentTime + 0.02 + k * 4.0, g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination);
        for (const f of [1180, 1560, 2350]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; const og = ac.createGain(); og.gain.value = f === 1180 ? 1 : 0.45; o.connect(og).connect(g); o.start(t0); o.stop(t0 + 1.7); }
        for (let i = 0; i < 32; i++) { const ti = t0 + i * 0.05; g.gain.setValueAtTime(0.09, ti); g.gain.exponentialRampToValueAtTime(0.012, ti + 0.045); }
        g.gain.setValueAtTime(0, t0 + 1.65);
      }
    } catch {}
  };
  // (C4: a step's `from` that is a place (a ref '@x', a place key, a site), not a caller's name (a taunt's from 'Dana'))
  const placeLike = (r) => !!r && (typeof r === 'object' || /^@/.test(String(r)) || Object.prototype.hasOwnProperty.call(def0.places || {}, String(r)));
  const placeOf = (ref, why) => {
    const p = places.at(ref); if (p) { p.ref = ref; return p; }
    const name = typeof ref === 'string' ? ref : ref?.site ? `a ${String(ref.site.kind || ref.site).replace('_', ' ')}` : ref?.['@'];
    const k = `${M?.def?.id || '-'}|${name}`;
    if (!missingSaid.has(k)) { missingSaid.add(k); console.warn('[storyrun] missing place', name, 'in', M?.def?.id || '-', 'step', M ? M.i : '-', M?.def?.steps?.[M.i]?.type || ''); }
    throw new Fail(`The story names a place this city doesn't have (${name}).`, 'place');
  };
  // can a person stand at x, z (the controllers' own arrival test: buildings and walls, not other people; New York's
  // controllers have none: the same test over their colliders, a person's 0.48 m and 0.1 m round him, by a collider's
  // outline, its turned box, else its bounds)
  // (r: how far round him, 0.1 a point, 0.4 his width)
  const standable = (x, z, rr = 0.1) => {
    try {
      const y = cm.getGroundHeight(x, z, 'person');
      if (typeof cm.isWorldPositionClear === 'function') return cm.isWorldPositionClear({ x, z, y }, 0, 'person', rr) !== false;
      const r = 0.48 + rr;
      for (const c of cm.nearColliders?.(x, z, r + 2) || []) {
        if (y + 1 > (c.maxY ?? Infinity) + 1.5 || y + 1 < (c.minY ?? -Infinity) - 2) continue;
        const P = c.polygon, o = c.obb;
        if (Array.isArray(P) && P.length >= 3) {
          let inside = false, d = Infinity;
          for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
            const a = P[i], q = P[j], dx = q.x - a.x, dz = q.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1e-9)));
            if ((a.z > z) !== (q.z > z) && x < ((q.x - a.x) * (z - a.z)) / (q.z - a.z) + a.x) inside = !inside;
            d = Math.min(d, Math.hypot(a.x + dx * t - x, a.z + dz * t - z));
          }
          if (inside || d < r) return false;
        } else if (o && Number.isFinite(o.cx)) {
          const dx = x - o.cx, dz = z - o.cz, lx = dx * o.cs - dz * o.sn, lz = dx * o.sn + dz * o.cs;
          if (Math.hypot(Math.max(Math.abs(lx) - o.hx, 0), Math.max(Math.abs(lz) - o.hz, 0)) < r) return false;
        } else if (Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ)) < r) return false;
      }
      return true;
    } catch { return true; }
  };
  // THE GUARD (the owner's rule, 14 Nov: every place a mission sends him is outdoors, on ground a person stands on; nobody
  // can enter a building on the platform). footing(x, z, p, why) -> { x, z, moved }: a target he could not stand on (a
  // place's centre inside its building, a ring in a wall) walks back toward the place's lane point p.x, p.z, 1 m at a
  // time, until he can (d7e6092's search walk-back, for every step); else the nearest spot round it he can stand on
  // (rings out to 12 m), else the lane point itself. A warning names it once. (A compiled town's places come with an
  // approach already, wagmi/world/pkg.js: this catches what the data missed and every package compiled before it)
  const warnedFoot = new Set();
  function footing(x, z, p, why) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || standable(x, z)) return { x, z, moved: false };
    const lx = Number.isFinite(p?.x) ? p.x : x, lz = Number.isFinite(p?.z) ? p.z : z, L = Math.hypot(lx - x, lz - z);
    let to = null;
    for (let k = 1; k <= Math.ceil(L) && !to; k++) { const f = Math.min(1, k / L), qx = x + (lx - x) * f, qz = z + (lz - z) * f; if (standable(qx, qz)) to = { x: qx, z: qz }; }
    for (let r = 1; r <= 12 && !to; r++) for (let j = 0; j < 16 && !to; j++) { const a = (j / 16) * 2 * PI, qx = x + Math.sin(a) * r, qz = z + Math.cos(a) * r; if (standable(qx, qz)) to = { x: qx, z: qz }; }
    if (!to) to = { x: lx, z: lz };
    const key = `${why}|${Math.round(x * 10)}|${Math.round(z * 10)}`;
    if (!warnedFoot.has(key)) {
      warnedFoot.add(key);
      console.warn(`[storyrun] ${why}: ${p?.name || 'a target'} at ${x.toFixed(1)}, ${z.toFixed(1)} is where nobody can stand (inside a building); moved ${Math.hypot(to.x - x, to.z - z).toFixed(1)} m to ${to.x.toFixed(1)}, ${to.z.toFixed(1)}`);
      M?.log?.push(['footing', why, p?.name || null, +x.toFixed(1), +z.toFixed(1), +to.x.toFixed(1), +to.z.toFixed(1)]);
    }
    return { ...to, moved: true };
  }
  // the guard again once he is within 120 m (the buildings round a target far off may not be up yet when the step
  // starts): once; onMove(pt) redraws the ring, the blip and the route there
  function footWatch(pt, p, why, onMove) {
    let done = false;
    return () => {
      if (done || dist(me(), pt.x, pt.z) > 120) return;
      done = true;
      const g = footing(pt.x, pt.z, p, why);
      if (g.moved) { pt.x = g.x; pt.z = g.z; onMove(pt); }
    };
  }
  // where he is sent on foot at a place: its approach (a compiled town's, ax, az) where it has one, else its lane point
  // (walk, npc: as they always were in New York and San Francisco), guarded
  const footAt = (p, why) => footing(p.ax ?? p.x, p.az ?? p.z, p, why);
  // a story car parked at a place (tow, car): from the place's lane point in a compiled town (a car stops on its lane;
  // the approach, cx there, is the sidewalk), its cx elsewhere (New York's and San Francisco's, as always); where the car
  // would stand in a building, on the lane point itself
  const carBase = (p) => (p.ax != null ? { x: p.x, z: p.z } : { x: p.cx ?? p.x, z: p.cz ?? p.z });
  function carSpot(x, z, h, p, why) {
    let ok = true;
    try { ok = cm.isWorldPositionClear({ x, z, y: cm.getGroundHeight(x, z, 'car') }, h, 'car', 0) !== false; } catch {}
    if (ok || !p) return { x, z };
    console.warn(`[storyrun] ${why}: the car at ${p.name || 'a place'} (${x.toFixed(1)}, ${z.toFixed(1)}) would stand in a building; on its lane point instead`);
    M?.log?.push(['footing', why, p.name || null, +x.toFixed(1), +z.toFixed(1), +p.x.toFixed(1), +p.z.toFixed(1)]);
    return { x: p.x, z: p.z };
  }
  // (the test drive, ?autopilot: every spot a step sends him to is one a player can reach (reach.js: outdoors, on ground
  // he can stand on, a way to it on foot from a street; a car's step, a spot a car stops on by a lane). The owner, 14
  // Nov: "putting rings inside buildings does not work especially since you can NOT enter buildings on the platform".
  // A spot that fails fails the mission at once with where and why (Fail kind 'reach', its `reach`: the mission, step,
  // the pack's place key and the town's place it names), so the Story Kit's builder can swap the place
  const reach = createReach(W, cityWorld);
  // (the story's props, its flotillas: storyprops.js; their points for a shot's lens)
  const sprops = createStoryProps(W, THREE, { app, cm, places, cast, castName: (n) => castName(n), heroName, car, inCar: () => inCar(), groundY: (x, z) => groundY(x, z), placeOf: (r) => placeOf(r) });
  const refInfo = (ref, p = null) => {
    const key = typeof ref === 'string' ? ref.replace(/^@/, '') : ref && typeof ref === 'object' && typeof ref['@'] === 'string' ? ref['@'] : null;
    const alias = key && def0.places && Object.prototype.hasOwnProperty.call(def0.places, key) ? def0.places[key] : null;
    const place = alias && typeof alias['@'] === 'string' ? alias['@'] : key;
    const kind = (place && places.lib?.[place]?.kind) || p?.kind || null;
    return { ...(key ? { at: key } : {}), ...(place ? { place } : {}), ...(kind ? { kind } : {}), ...(p?.name || alias?.name ? { name: String(p?.name || alias?.name).slice(0, 60) } : {}) };
  };
  // (a ride's rule: a car's spot is one a car stops on by a lane; a horse goes where a man on foot goes, off the
  // asphalt too, a plaza, a park's lawn: SF 2040's M3 rides to Civic Center Plaza, a car's rule failed it at once)
  const rideRule = () => (car.kind === 'horse' ? 'person' : 'car');
  const inPocket = (x, z) => { try { return (window.NYC?.groundPockets || []).some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ); } catch { return false; } };
  const pocketMark = (who) => String(castName(who) || who || '').replace(/^(det|officer|mr|mrs|ms|dr)\.?\s+/i, '').split(/\s+/)[0].toLowerCase();
  function mustReach(x, z, mode, d, p = null, more = {}) {
    if (!M?.auto || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    // (hwfix3: a spot in a story place's own pocket of ground past the core (M10's lot at Fort Point) is reached from the
    // place itself, not from a street: there is none there)
    try { if ((window.NYC?.groundPockets || []).some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)) { M.reachPath = null; M.reachSpot = { x, z }; return { ok: true, path: null, len: 0 }; } } catch {}
    const info = { mission: M.def.id, step: M.i, type: d?.type || null, ...refInfo(p?.ref, p), x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, mode, ...more };
    const r = reach.fromRoad(x, z, mode);
    reach.note({ check: info, ok: r.ok, why: r.why, len: Math.round(r.len), cells: r.cells });
    M.reachAt = info;
    if (r.ok) { M.reachPath = mode === 'car' ? null : r.path; M.reachSpot = { x, z }; return r; }
    M.reachPath = null;
    throw new Fail(reachReason({ ...info, why: r.why }), 'reach', { reach: { ...info, why: r.why } });
  }
  // the player at a place: at the wheel (the car on its lane) or on foot beside the car
  // the street round where he is put cleared for a moment: the traffic's hold zone (traffic.js hold) moves the cars and
  // people in it somewhere out of view on its next frame, then lets go. Added to any hold a scene has, which is given
  // back as it was. Colter Land, 16 Nov: a pedestrian stood in the road in front of the car at the start, cars stopped in
  // the lane beside it
  const TS0 = app.trafficSystem;
  if (TS0?.hold && !TS0.__rectsKept) { const h0 = TS0.hold.bind(TS0); TS0.__rectsKept = true; TS0.__rects = []; TS0.hold = (rects = []) => { TS0.__rects = rects; return h0(rects); }; }
  function clearSpot(x, z, r = 14, secs = 1.2) {
    const TS = app.trafficSystem; if (!TS?.hold || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const was = TS.__rects || [], mine = [...was, { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r }];
    try { TS.hold(mine); } catch { return; }
    setTimeout(() => { if (TS.__rects === mine) try { TS.hold(was); } catch {} }, secs * 1000);
  }
  // a ranch's place as a fight stands in it: its yard (ranch.js), yard: true; any other place as it is
  const yardOf = (p) => (p && p.kind === 'ranch' && Number.isFinite(p.ax) && Number.isFinite(p.az) ? { ...p, x: p.ax, z: p.az, yard: true } : p);
  function putPlayer(p, mode = 'car') {
    clearSpot(p.x, p.z);
    if (mode === 'walk' || mode === 'person') {
      // (a place that says where his car is left (places.js { at, car }): the car there, him on foot at the place)
      if (Array.isArray(p.car)) { putAt(W, { car: p.car, dan: [p.x, p.z, p.heading ?? 0] }); app.selectMode('person'); }
      else { putAt(W, { car: [p.x, p.z, p.heading ?? 0] }); outBesideCar(W); }
    } else {
      putAt(W, { car: [p.x, p.z, p.heading ?? 0], dan: [p.x, p.z, p.heading ?? 0] });
      P.inVehicle = true; P.mesh.visible = false; P.speed = 0; app.selectMode('car');
    }
    app.cameraSystem.resetForTeleport?.();
  }
  const TIME_IDS = { dusk: 'twilight', night: 'midnight', day: 'midday', morning: 'golden', dawn: 'twilight' };
  const HOUR_FADE = [0.45, 0.9]; // s: down to black and back up when a mission starts at another hour
  const TITLE_DUE = 5000; // ms: the longest a mission's title card may be due (W.titleDue, game.js cardUp) before it lands
  const setTime = (id) => { try {
    if (!id) return;
    if (isClockTime(id)) { if (id !== 'clock') { const c = parseClock(id); hwClock.setHour(c.hour, { day: c.day }); } hwClock.apply(true); app.selectTime('clock'); hwClock.apply(true); return; }
    app.selectTime(TIME_IDS[id] || id);
  } catch (e) { console.warn('[storyrun] time', e); } };
  // (the weather round the camera, js/weather.js: the mission's own `weather`, else the world's dressing.nightWeather
  // when the mission is at night, else clear. A new mission starts in its weather at once, under its title. Not at dusk:
  // the engine's dusk is its twilight preset, the sun still 21 degrees up and the sky bright, where a drizzle read as
  // rain out of a clear evening (Mandi's Revenge M1 and M2, 27 Nov); a dusk mission that wants it names its own)
  const missionWeather = (def, hour) => {
    const Wx = globalThis.window?.NYC?.Weather;
    if (!Wx) return;
    const night = (hour === 'clock' && hwClock ? clockBand(dayHour(hwClock.T).hour) : hour) === 'midnight';
    const want = def?.weather || (night ? def0.dressing?.nightWeather : null) || 'clear';
    try { Wx.set(want, { fade: 0 }); } catch (e) { console.warn('[storyrun] weather', e); }
  };
  // a mission's own time of day (its `time`, or its act's timeline's) is pinned: held through its cutscenes and Mog City's
  // set pieces (which set their own: twilight, golden), put back the moment anything else changes it; a step's own time
  // (place, transition, scene) moves the pin. A mission without one keeps the city's time as its scenes leave it
  const pinTo = (id) => { if (M) M.pin = id ? (isClockTime(id) ? 'clock' : (TIME_IDS[id] || id)) : null; if (id) setTime(id); };
  const pinClock = () => { if (!hwClock) return; if (M) M.pin = 'clock'; hwClock.apply(true); try { app.selectTime('clock'); } catch {} hwClock.apply(true); };
  function holdPin() {
    if (!M?.pin || M.inScene) return;
    const cur = app.lightingSystem?.activePresetId;
    if (cur && cur !== M.pin) setTime(M.pin);
  }

  /* ---------------------------------------------------------- the timer -- */
  // the mission's timers (rules.js createTimers), by name: a timer step starts one ('mission' when it names none), and it
  // runs across the steps after it until a timer step stops it, the mission ends, or it runs out: a hard one fails the
  // mission, a soft one costs its set (money off the meter) and runs on as LATE. The HUD shows the soonest to run out,
  // its last ten seconds red, pulsing and ticking. Paused in the pause menu and in cutscenes.
  function createTimer() {
    const TT = createTimers();
    let last = now(), tickAt = -1;
    const T = {
      timers: TT,
      get running() { return TT.running; },
      start: (secs, o = {}, name = 'mission') => TT.start(name, secs, o),
      stop: (name = null) => { TT.stop(name); if (!TT.running) hud.timer(null); },
      add: (s, name = null) => TT.add(name, s),
      tick() {
        const t = now(), dt = (t - last) / 1000; last = t;
        if (!TT.running || W.paused || W.cutscene) return [];
        const out = TT.tick(dt), sh = TT.shown();
        if (!sh) hud.timer(null);
        else if (sh.late) hud.timer(sh.over, sh.opts.lateLabel || sh.opts.label || 'LATE', true);
        else {
          hud.timer(sh.left, sh.opts.label || 'TIME');
          const sec = Math.ceil(sh.left); if (sh.left <= 10 && sec !== tickAt) { tickAt = sec; sfx.play('thunk', { gain: 0.12, f: 880, ring: false }); if (sh.opts.fail !== 'soft') juice.pulse(1 - sh.left / 10); }
        }
        return out;
      },
    };
    return T;
  }

  /* --------------------------------------------------------------- the steps -- */
  const STEPS = {};
  // place: the player there (in the car, or on foot), the time of day
  // (the mission's own ride worn by the hero's car (mission start, and again after a driven ride or a Waymo left it out of
  // sight: C5.1.1, M11's purple supercar after the Waymo to Park's office)
  async function wearOwnRide(def) {
    const sheet = (def0.rides && def.vehicle && def0.rides[def.vehicle]) || null;
        // (a car he took in a town, wagmi/jack.js, 'jack-' worn: it stays his unless this mission has a ride of its own)
        const took = String(car.roadster?.__worn?.id || '').startsWith('jack-');
        // (Hotel Week: the mission's car on the cast crew's model, Det. Doug's interceptor in Missions 03-04, Jake's hatch in
        // 14: ride.js wearHotel; the hero's car seen again if a driven ride left it out of sight, hw-drive.js)
        const hm = sheet && def0.carModels?.[def.vehicle];
        if (W.hwShowCar) W.hwShowCar();
        if (typeof hm === 'string' && hm.startsWith('hotel/')) { try { const R = await importRetry(() => import('./ride.js')), H = await importRetry(() => import('./vehicles/hotel-cars.js')), T = await importRetry(() => import('./vehicles/tune.js')); await H.preloadHotelCars([hm.slice(6)]); const hc = H.buildHotelCar(THREE, hm.slice(6)); const w = hc && R.wearHotel(THREE, car, hc, sheet, T.driveTune); if (w) R.seatOnHotel(THREE, car, w); else R.wearRide(THREE, car, sheet); } catch (e) { console.warn('[storyrun] hotel ride', e); } }
        else if (sheet || (car.roadster?.__worn?.id && !took)) { try { const R = await importRetry(() => import('./ride.js')); R.wearRide(THREE, car, sheet); } catch (e) { console.warn('[storyrun] ride', e); } }
  }
  // (C5.3, the owner's note 23: after M11's keys scene the place step at @emb_mission moved him ~1.7 km and the car would
  // not move for ~4 s with the throttle held: the new area's ground and colliders still streaming in. A place step that
  // puts him in the car far from where he was (ARRIVE_FAR) holds the car braked (whatever is pressed) through a short
  // arriving beat: at least ARRIVE_MIN, then until the frames run smooth again (ARRIVE_SMOOTH frames in a row under
  // ARRIVE_FRAME ms: the streaming's hitches over), at most ARRIVE_MAX. ?arrive=0: as before)
  const ARRIVE_FAR = 300, ARRIVE_MIN = 900, ARRIVE_MAX = 6000, ARRIVE_SMOOTH = 20, ARRIVE_FRAME = 50;
  const arriveOn = () => { try { return new URLSearchParams(globalThis.location?.search || '').get('arrive') !== '0'; } catch { return true; } };
  async function settleArrival() {
    const t0 = performance.now(), halt0 = car.halt || 0; let good = 0, last = t0;
    car.halt = Math.max(halt0, 40); car.speed = 0;
    try { while (performance.now() - t0 < ARRIVE_MAX) { await new Promise((r) => requestAnimationFrame(r)); const now = performance.now(), dt = now - last; last = now; good = dt < ARRIVE_FRAME ? good + 1 : 0; if (good >= ARRIVE_SMOOTH && now - t0 > ARRIVE_MIN) break; } } catch {}
    car.halt = halt0; M?.log?.push?.(['arrive', Math.round(performance.now() - t0)]);
  }
  STEPS.place = async (d) => { const p = placeOf(d.at), mode = (typeof d.at === 'object' && d.at.mode) || (M.def.vehicle ? 'car' : 'walk'); mustReach(p.x, p.z, mode === 'car' ? rideRule() : 'person', d, p); if (mode === 'car' && M.def.vehicle && W.hwCarHidden) { await wearOwnRide(M.def); M?.log.push(['own-ride', 'place']); } const far = mode === 'car' && arriveOn() && Math.hypot(p.x - (car.position?.x ?? p.x), p.z - (car.position?.z ?? p.z)) > ARRIVE_FAR; putPlayer(p, mode); if (far) await settleArrival(); if (d.time) { if (M.pin) pinTo(d.time); else setTime(d.time); } M.timer.add(d.bonus || 0); };
  // (a say's `radio`: true or false forces the line's look, over the air or in person)
  // (a car-phone call's line on screen: heard out first, up to 6 s, so a mission's line never cuts it and it is never said
  // twice (calls.js says a line cut short again): M1's arena stop cut "I've watched nineteen from the wings" and it was
  // heard twice, 18 Nov)
  async function callLineOut(t) { if (!W.calls?.talking || !W.calls.live) return; const t0 = now(); await wait(() => !W.calls.talking || now() - t0 > 6000, t); }
  // (a scene coming while a call that spans the drive is still on at the wheel: its wrap first, its extra block under way
  // dropped, up to 24 s; a scene would hang it up at once (calls.js), and M1's Marge never said "Four o'clock. Then I
  // call it." at the market, 18 Nov)
  async function wrapSpan(t) {
    const st0 = W.calls?.state?.(); if (!st0?.id || !(st0.spanning || st0.finishing) || st0.state !== 'talk' || !inCar()) return;
    // (a call waiting just over (W1 to the market's door): the live call's hold let go first, its resume line then owed)
    { const t1 = now(); await wait(() => !W.calls.state()?.held || now() - t1 > 2000, t); }
    const st = W.calls.state(); if (!st?.id || st.id !== st0.id || st.held || !inCar()) return;
    (W.calls.wrapNow || W.calls.wrap)?.(); const t0 = now();
    await wait(() => { const s2 = W.calls.state(); return !s2?.id || s2.id !== st.id || s2.held || !inCar() || now() - t0 > 24000; }, t);
  }
  STEPS.say = async (d, t) => { const who = castName(d.who), o = { secs: d.secs, radio: typeof d.radio === 'boolean' ? d.radio : null }; if (d.wait === false) { say(who, d.text, M.tok, o).catch(() => {}); return; } W.calls?.hush?.(1.5); await callLineOut(t); await say(who, d.text, t, o); };
  // (a wait for the calls, call: true: up to secs, over once the car phone is done and no call that rang beside the
  // step before (a persist call waiting, Delgado ringing mid-chase) is still being said)
  const ringingBeside = () => [...M.sides].some((s) => s.def.type === 'call' && !(s.def.inCar || (s.def.auto && !s.def.interrupts)) && !deadOf(s.tok));
  STEPS.wait = async (d, t) => { const end = now() + (d.secs || 0) * 1000; await wait(() => now() >= end || (d.call && !W.calls?.live && !ringingBeside() && now() > end - (d.secs || 0) * 1000 + 300), t); };
  STEPS.dm = async (d, t) => { sfx.play('ding', { gain: 0.3 }); ui.dm(d.from || d.name || 'Unknown number', tokens(d.text), d.secs || 8); M.log.push(['dm', d.from, d.text]); await delay(d.wait ? (d.secs || 8) : 1.2, t); };
  STEPS.set = async (d) => applySet(d.set);
  STEPS.label = async (d) => { M.state.label = d.label; };
  // a story's prop (storyprops.js): a duck, the duffel shut or open, a sponge, a bucket, a jacket... placed at a place,
  // beside someone, on a car, or in a hand; swapped, dropped or put away
  STEPS.prop = async (d) => { sprops.prop(d, M.parked); };
  // a flotilla (flotilla.js): the ducks on the river, one instanced draw; pour: tipped in from the hero's hands (from the
  // duffel he holds, or the one beside him: its id `from`), in arcs, over `pour` s
  STEPS.flotilla = async (d, t) => {
    let from = null;
    if (d.pour) {
      const bag = d.from ? sprops.props.get(String(d.from))?.obj : null, e = cm.getActiveEntity();
      if (bag) { const v = new THREE.Vector3(); new THREE.Box3().setFromObject(bag).getCenter(v); from = [v.x, v.y + 0.3, v.z]; }
      else from = [e.position.x + Math.sin(e.heading) * 0.7, e.position.y + 1.15, e.position.z + Math.cos(e.heading) * 0.7];
    }
    const info = sprops.flotilla(d, from);
    if (info) M.log.push(['flotilla', d.id || 'flotilla', info.count]);
    if (info && d.pour && d.wait) await delay(+d.pour + 1, t);
  };
  STEPS.goto = async (d) => ({ goto: d.to });
  // (Hotel Week's steps: hotelweek.js and robotaxi.js, on the runner's own parts)
  let hwParts = null, hwW = null, hwTaxi = null;
  const hw = () => {
    if (hwW) return hwW;
    hwParts = {
      W, app, cm, P, gps, ui, juice, sfx, hud, cast, heroName, castName, placeOf, routeOf, towCar, me, wait, delay, now, applySet, tokens, parts, Fail, M: () => M,
      clock: hwClock, phone: hwPhone, save: ctx.save, pinClock, flags: ctx.flags,
      say: (who, text) => { try { if (world.castOf(castName(who))) say(castName(who), text, M?.tok, {}).catch(() => {}); else ui.help(text, 3); } catch { ui.help(text, 3); } },
      sayLine: (who, text, t, beat = {}) => say(who, text, t, beat),
      // (the step an Act II step runs inside it (a goose chase's drive, a stop's fight), for the test drive: W.storySub)
      run: async (s, t) => { const prev = W.storySub; W.storySub = s; try { return await STEPS[s.type](s, t); } finally { W.storySub = prev; } },
      // (a short insert on the street, its lenses as a cutscene's: shotList, the street held round him meanwhile)
      shots: async (list, t) => { const free = holdStreet(); try { await shotList(list, t); } finally { free(); } },
      // (the driven rides, hw-drive.js: at the wheel, the GPS's legs)
      putPlayer, goTo, inCar, standable, rides: def0.rides || null,
      // (hws2q2 cinema: the mission's car put at a mark (the stake-out's kerb), the view reset behind it)
      parkCar: (x, z, h) => { putAt(W, { car: [x, z, h] }); app.cameraSystem.resetForTeleport?.(); },
      streetAt: (x, z) => { try { return cityWorld.streetNameAt?.(x, z) || ''; } catch { return ''; } },
      favor: (f) => hwW.steps.favor({ ...f, verb: f.verb || 'wait', secs: 0 }, M.tok),
      persist: () => { try { ctx.onCampaign?.(); } catch {} },
      carModels: def0.carModels || null,
      // (a lens's line to what it looks at, the buildings and the ground: the rides' outside views, lensguard.js)
      sight: (a, b) => Math.min(reach.sight(a, b), lmSight()(a, b)), streetGroup: cityWorld?.sceneGroups?.streetDetails || null,
      inRoom: (room, extra, shot, fn, t, o) => inRoom(room, extra, shot, fn, t, o),
      // (a night's ritual: each set it plays held on its last frame into the next beat, hotelweek.js)
      holdSet: (on) => { if (M) M.holdSet = !!on; },
      // (a story car parked by a `car` step: by its name, else the last one parked)
      parked: (name) => { const c = (name && M.parked.get(name)) || [...M.parked.values()].pop(); return c ? { x: c.obj.position.x, z: c.obj.position.z, h: c.obj.rotation.y } : null; },
      // (round 3: a mark on a story block's sidewalk near (x, z), a little nearer the kerb than the shop fronts, and the
      // street's two directions (along: its heading one way): the 10 insert's Jake on the market's pavement, not in Ellis's
      // traffic lane)
      kerbMark: (x, z, r = 45) => {
        for (const b of blockMarks.values()) {
          const qx = x - b.O.x, qz = z - b.O.z; if (Math.hypot(qx, qz) > r) continue;
          const lx = Math.max(b.x0 + 1.5, Math.min(b.x1 - 1.5, qx * b.xdir.x + qz * b.xdir.z)), lz = Math.max(0.8, Math.min(b.walk - 0.9, b.walk * 0.58));
          return { x: b.O.x + b.xdir.x * lx + b.zdir.x * lz, z: b.O.z + b.xdir.z * lx + b.zdir.z * lz, along: Math.atan2(b.xdir.x, b.xdir.z), out: Math.atan2(b.zdir.x, b.zdir.z) };
        }
        return null;
      },
      place: (x, z, h) => { putAt(W, { dan: [x, z, h] }); app.cameraSystem.resetForTeleport?.(); },
      // (Goonstown Act II: the taunt calls' feeds (vcall.js), the goose chase's choices and the 1413 set)
      vcall: () => vcallOf(), colorOf, tokOf, choose: (c, t) => choose(c, t), steps: STEPS,
      cutscene: (s, t) => STEPS.cutscene(s, t),
      setFrame: (f) => setRun?.frame?.(f), setAct: (l) => setRun?.act?.(l), setActive: () => !!setRun?.active, setScene: () => setRun?.active?.scene || null,
    };
    W.wardrobe = wardrobe; // (the hero's carried things: wardrobe.js heroCarry)
    hwW = createHotelWeek(hwParts); hwTaxi = createHwDrive(hwParts);
    // (hws2q2 cinema: the story's people on the street stand on a soft contact shadow, every tier, one draw (contact.js);
    // the hero on foot too. A set's people have their own (sets.js))
    if (!W.hwContact) importRetry(() => import('./contact.js')).then(({ createStreetContact }) => {
      if (W.hwContact) return;
      const C = W.hwContact = createStreetContact({ app, cm, people: () => { const out = []; for (const n of cast.names?.() || []) { const f = cast.get(n); if (f?.root) out.push(f.root); } if (cm.activeMode === 'person' && P.mesh) out.push(P.mesh); return out; } });
      const loop = () => { if (W.hwContact !== C) return; try { C.tick(); } catch {} requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    }).catch((e) => console.warn('[storyrun] contact', e));
    // (a world on the cast crew's cars: its chases on them, the ride cars fetched ahead: the Waymo and Doug's car as the world maps it)
    if (def0.carModels) {
      importRetry(() => import('../pursuit/cars.js')).then((m) => m.setChaseModels({ police: `hotel/${POLICE_CAR}`, suits: 'hotel/mercer-sedan', plain: 'hotel/gray-van' })).catch((e) => console.warn('[storyrun] chase models', e));
      importRetry(() => import('./vehicles/hotel-cars.js')).then((H) => H.preloadHotelCars(['driftline-robotaxi', String(def0.carModels['doug-car'] || 'hotel/doug-interceptor').replace(/^hotel\//, '')])).catch((e) => console.warn('[storyrun] hotel cars', e));
    }
    return hwW;
  };
  for (const k of ['countdown', 'time', 'favor', 'impair', 'ritual', 'feed']) STEPS[k] = (d, t) => hw().steps[k](d, t);
  // (driven: the player at the wheel, Mog City's own car view; hw-drive.js)
  STEPS.robotaxi = (d, t) => { hw(); return hwTaxi.robotaxi(d, t); };
  // (Goonstown V2.1: the Goon Squad rampage, a cut-in at its anchor handed off to the pursuit, fail-forward: rampage.js)
  STEPS.rampage = async (d, t) => { hw(); const { runRampage } = await importRetry(() => import('./rampage.js')); return runRampage(hwParts, d, t); };
  // (Goonstown Act II: the women's taunt call (taunt.js), Doug's goose chase (goosechase.js), the 1413 wall beat (act2.js))
  STEPS.taunt = async (d, t) => { hw(); const { runTaunt } = await importRetry(() => import('./taunt.js')); return runTaunt(hwParts, d, t); };
  STEPS.goosechase = async (d, t) => { hw(); const { runGoose } = await importRetry(() => import('./goosechase.js')); return runGoose(hwParts, d, t); };
  STEPS.wallchime = async (d, t) => { hw(); const { runWallChime } = await importRetry(() => import('./act2.js')); return runWallChime(hwParts, d, t); };
  // (Goonstown C4, Act III: M11's rescue of Dana from 1413, the capture and the unmasking (rescue.js))
  // (Goonstown C4: the women's entrance, the Kastell out of the yard's dark and away (debut.js))
  STEPS.kastell = async (d, t) => { hw(); const { runKastell } = await importRetry(() => import('./debut.js')); return runKastell(hwParts, d, t); };
  STEPS.rescue = async (d, t) => { hw(); const { runRescue } = await importRetry(() => import('./rescue.js')); return runRescue(hwParts, d, t); };
  STEPS.card = async (d, t) => { hw(); const { runCard } = await importRetry(() => import('./avocado.js')); return runCard(hwParts, d, t); };
  // (Hotel Week: the story crew's name for a police passenger ride, a ride with a driver: GameMog's gate refuses a `ride`
  // with no horse. Played as one)
  function callFace(d, who) {
    const F = world?.def?.calls?.faces; if (!F || typeof F !== 'object' || d.video !== undefined || !who || who === heroName) return d;
    if (d.bell === true || /room phone/i.test(String(d.role || ''))) return d;
    const c = world?.castOf?.(who) || W.castOf?.(who); if (!c || !(c.glb || c.glbPhone)) return d;
    const office = typeof F[who] === 'string' ? F[who] : typeof F['*'] === 'string' ? F['*'] : null; if (!office) return d;
    let light = 'day'; try { const h = W.hwClock?.dayHour?.().hour; if (Number.isFinite(h)) light = h >= 20.6 || h < 6 ? 'night' : h >= 17 ? 'golden' : 'day'; } catch {}
    return { ...d, video: { office, light } };
  }
  STEPS.ridealong = (d, t) => STEPS.ride({ ...d, driver: d.driver || 'doug' }, t);
  // explore: a room's things looked at one by one (Hotel Week: Mission 01's Room 1412, M09's note and phone, Night Five's
  // chain and the console). { interior: 'hotel-room' | a set room, items: [{ id, label, say: { who, text, how }, need,
  // mark | at: [x, y, z] }], objective, set: { light, night, ... }, heroAt: [x, z], heroFace: degrees }
  // The room is built as a cutscene's set with him in it; each thing gets a ring (a button over it: a tap or a click, 1-9
  // on a keyboard); the lens moves onto it and he says its line, then back to the room. Done when every `need` thing has
  // been looked at; with none needed, the done button (Enter), or every thing looked at. A room this engine does not have:
  // the lines said in order. When the next step is a line, a call, a message or a choice, the room stays on screen for it
  const EXPLORE_ROOMS = { 'hotel-room': 'room-1412', room: 'room-1412', lobby: 'hotel-lobby', market: 'reyes-market' };
  const EXPLORE_MARKS = { laptop: 'laptop', television: 'tv', tv: 'tv', console: 'console', controller: 'console', 'usb-stick': 'console', usb: 'console',
    drive: 'console', watch: 'nightstand', phone: 'nightstand', telephone: 'nightstand', note: 'nightstand', glass: 'nightstand', reservation: 'desk',
    folder: 'desk', countdown: 'desk', 'door-sign': 'door', sign: 'door', dnd: 'door', chain: 'door', window: 'window', suitcase: 'suitcase', bed: 'bed' };
  // a room held on screen while some steps play in it (Hotel Week's nightly ritual: the room, the countdown and the window
  // beats in Room 1412 when the story gives them no set of their own): built as a set, his double in it, the lens on the
  // room's named shot ('window', 'wide', ...), fn() run, then let go behind a dip. A room the engine lacks: fn() as it is
  async function inRoom(room, extra, shotName, fn, t, { keep = false } = {}) {
    if (!ROOMS[room]) return fn();
    const dh = hwClock ? dayHour(hwClock.T) : null;
    const def = { room, ...(dh ? { time: `${String(Math.floor(dh.hour) % 24).padStart(2, '0')}:${String(Math.floor((dh.hour % 1) * 60)).padStart(2, '0')}`, day: dh.day } : {}), ...(extra || {}),
      people: (extra && extra.people) || (heroName ? [{ who: heroName, at: EXPLORE_VIEWS[room]?.windowAt || [0.35, -2.2], face: 180, pose: 'idle' }] : []) };
    hudOutNow(); await ui.fade(1, 0.25); ui.cine(true); ui.objective(null);
    if (linger) await endLinger(false);
    try { await setsOf().prepare({ cut: def }, { prime: true }); } catch (err) { console.warn('[storyrun] room', err); return fn(); }
    setRun.use('cut');
    const R0 = setRun.active?.room || {}, portrait = innerHeight > innerWidth;
    const sh = (portrait && R0.shots?.[shotName + 'Phone']) || R0.shots?.[shotName] || R0.shots?.wide || { pos: [0, 1.6, 3], look: [0, 1.2, 0], fov: 55 };
    const D = createDirector(W); D.take(); W.cutscene = true;
    const fov = portrait ? Math.min(100, (sh.fov || 50) * 1.45) : sh.fov || 50;
    D.onFrame = () => { D.camera = { pos: sh.pos.slice(), look: sh.look.slice(), fov, roll: 0, band: false }; setRun?.frame({ pos: sh.pos, look: sh.look, fov }); };
    ui.fade(0, 0.4);
    let kept = false;
    try { const r = await fn(); kept = keep && !M.tok.dead && !(r && (r.goto || r.end)); return r; }
    finally {
      D.onFrame = null; await D.release(0);
      // (keep: the room held on its frame for the mission's end (a night's window to its MISSION PASSED), as a set's
      // last frame is held: let go behind a dip by the next step that leaves it, or the mission's tidy)
      if (kept && setRun?.active) { setRun.frame({ pos: sh.pos, look: sh.look, fov }); startLinger(); linger.also = new Set(['set', 'label', 'countdown']); }
      else { await ui.fade(1, 0.3).catch(() => {}); try { await setRun.release(); } catch {} W.cutscene = false; ui.cine(false); ui.fade(0, 0.45); }
    }
  }
  const EXPLORE_STAY = new Set(['call', 'dm', 'choice', 'say', 'feed']);
  // (a call in a set: the lens cut in to him, chest up, on the left third and the call's card in the open side (on a phone
  // held upright, his face over the card's), where a room's wide held him small in the middle for the whole call, the
  // quality loop's 04)
  // (round 2, the critics' 04: on a phone he was jammed against the right edge, his glasses cut, the card on his hair, 60%
  // of the frame wall and mirror; on a computer his phone sat on the subtitle line and his look went off the frame. The
  // lens nearer his own line (his look comes back toward it), the look a little low (his face on the upper third, the
  // phone in his hand above the subtitle), and on a phone the look set toward his far side so his face sits about 40% from
  // the left with room on the side he looks)
  // (round 3, 04 on a phone: his phone hand came in from the left edge with no arm: the look onto his middle and wider,
  // the hand, its forearm and his face all in the tall frame)
  // (hwfix2, 1 Dec: the phone now held up in front of him as on a video call (sets.js phoneOf): the look a little higher,
  // his face and the phone in his hand both in the frame)
  function heroCallLens() {
    if (!setRun?.active) return null;
    try { const up = innerHeight > innerWidth, L0 = setRun.point({ rel: heroName, fwd: up ? 1.5 : 1.45, right: up ? -0.05 : 0.16, up: up ? 0.04 : 0.0 }), H = setRun.point({ rel: heroName, right: up ? 0.02 : -0.3, up: up ? -0.2 : -0.16 });
      const L1 = setRun.clampLens ? setRun.clampLens(L0, H) : L0; return { pos: L1, look: H, fov: up ? 54 : 38 }; } catch (e) { console.warn('[storyrun] call lens', e); return null; }
  }
  // (a room's own look round: a lens that takes in the whole room, where he stands out of its middle, and the things the
  // room's marks share (the desk's laptop and folder) set apart; rooms-hw.js room1412's layout)
  const EXPLORE_VIEWS = {
    // (the purchased room's layout, rooms-hw.js room1412Bought; the built room, ?room1412=built, keeps its own below)
    'room-1412': { wide: { pos: [0.1, 1.66, 2.4], look: [1.15, 0.95, -1.35], fov: 66 }, phone: { pos: [0.1, 1.66, 2.4], look: [0.5, 0.98, -1.35], fov: 70 }, // (round 2: 100 degrees up spent the top fifth on a bright ceiling, 03 on a phone) (round 3: from the computer's lens, its place and height, the tall frame turned a little right: Jake on the left third whole, arms and all, the window and the bed beside him, the floor under a quarter; it had stood lower and right, Jake jammed at the left edge, his arm cut, 40% floor)
      heroAt: [0.15, 0.35], heroFace: 20, center: [1.0, 0.3], windowAt: [1.05, -1.4],
      at: { laptop: [-0.56, 0.86, -1.06], reservation: [-0.5, 0.72, -0.78], countdown: [1.12, 0.62, 0.95], watch: [2.72, 0.6, -0.72], phone: [2.72, 0.62, -0.97], note: [2.68, 0.58, -0.8],
        console: [-0.8, 0.95, -0.04], 'usb-stick': [-0.81, 0.82, 0.12], controller: [-0.78, 0.78, -0.32], television: [-0.83, 1.25, 0.63], tv: [-0.83, 1.25, 0.63], window: [1.15, 1.5, -2.0],
        'door-sign': [0.12, 0.88, 4.95], chain: [0.02, 1.45, 4.95], suitcase: [2.25, 0.5, -1.4] } },
    'room-1412-built': { wide: { pos: [0.15, 1.68, 3.0], look: [-0.05, 1.0, -1.3], fov: 60 }, phone: { pos: [0.9, 1.7, 3.05], look: [-0.6, 0.25, -1.4], fov: 100 },
      heroAt: [0.55, -2.35], heroFace: 15, center: [0, 0.4], windowAt: [0.35, -2.2],
      at: { laptop: [2.26, 0.92, -1.7], reservation: [2.3, 0.8, -1.1], countdown: [-2.66, 2.2, -1.6], watch: [2.42, 0.62, 0.02], phone: [2.38, 0.66, -0.22], note: [2.45, 0.62, 0.05],
        console: [-2.38, 0.95, 0.55], 'usb-stick': [-2.3, 0.86, 0.82], controller: [-2.18, 0.72, -0.5], television: [-2.38, 1.3, 0.05], tv: [-2.38, 1.3, 0.05], window: [0.2, 1.55, -3.1],
        'door-sign': [0.87, 0.95, 3.1], chain: [0.84, 1.45, 3.1], suitcase: [-2.25, 0.62, 1.85] } },
  };
  if (/[?&]room1412=built\b/.test(location.search)) EXPLORE_VIEWS['room-1412'] = EXPLORE_VIEWS['room-1412-built'];
  STEPS.explore = async (d, t) => {
    const items = (d.items || []).filter((x) => x && typeof x.id === 'string');
    const room = d.room || EXPLORE_ROOMS[d.interior] || d.interior;
    const lineOf = (x) => (x.say && typeof x.say.text === 'string' ? x.say : null);
    const sayIt = (L) => say(castName(L.who || heroName) || heroName, L.text, t, L.how ? { how: L.how } : {});
    M.log.push(['explore', d.id || room, items.length]);
    if (!ROOMS[room]) { for (const x of items) { const L = lineOf(x); if (L) await sayIt(L); } return; }
    const dh = hwClock ? dayHour(hwClock.T) : null;
    const hm = dh ? `${String(Math.floor(dh.hour) % 24).padStart(2, '0')}:${String(Math.floor((dh.hour % 1) * 60)).padStart(2, '0')}` : null;
    const def = { room, ...(dh ? { time: hm, day: dh.day } : {}), ...(d.set || {}),
      people: (d.set && d.set.people) || (heroName ? [{ who: heroName, at: d.heroAt || EXPLORE_VIEWS[room]?.heroAt || [-0.7, 1.7], face: d.heroFace ?? EXPLORE_VIEWS[room]?.heroFace ?? 160, pose: 'idle' }] : []) };
    hudOutNow();
    await ui.fade(1, 0.25); ui.cine(true); ui.objective(null);
    if (linger) await endLinger(false);
    try { await setsOf().prepare({ cut: def }, { prime: true }); } catch (err) { console.warn('[storyrun] explore set', err); }
    setRun.use('cut');
    const S = setRun.active, R0 = S?.room || {}, marks = R0.marks || {};
    const portrait = innerHeight > innerWidth, EV = EXPLORE_VIEWS[room] || {};
    const wide = (portrait && (EV.phone || R0.shots?.phone)) || EV.wide || R0.shots?.wide || { pos: [0, 1.6, 3], look: [0, 1.2, 0], fov: 55 };
    const spotOf = (x, k) => { if (Array.isArray(x.at) && x.at.length === 3) return x.at; if (EV.at?.[x.id]) return EV.at[x.id]; const m = marks[x.mark || EXPLORE_MARKS[x.id]]; if (m) return [m[0], m[1] ?? 1, m[2]];
      const a = (k / Math.max(1, items.length)) * PI * 1.4 - PI * 0.7; return [wide.look[0] + Math.sin(a) * 1.6, 1, wide.look[2] + Math.cos(a) * 1.2]; };
    // (two things on one mark, the console and its drive: spread a hand's width apart so each has its own ring)
    const used = new Map();
    const spots = items.map((x, k) => { const p = spotOf(x, k).slice(), key = p.map((v) => v.toFixed(2)).join(','), n = used.get(key) || 0; used.set(key, n + 1); if (n) { p[0] += (n % 2 ? 1 : -1) * 0.16 * Math.ceil(n / 2); p[1] += 0.1 * n; } return p; });
    const D = createDirector(W); D.take();
    const heroAt = def.people?.[0]?.who === heroName && Array.isArray(def.people[0].at) ? def.people[0].at : null;
    const cur = { pos: wide.pos.slice(), look: wide.look.slice(), fov: wide.fov || 55 };
    let goal = { pos: wide.pos, look: wide.look, fov: cur.fov };
    const cam3 = new THREE.PerspectiveCamera(cur.fov, innerWidth / innerHeight, 0.05, 200), _p = new THREE.Vector3();
    // (the marks: a ring over each thing, touch first, laid out by explore-ui.js: on a computer each ring named, inside the
    // picture, apart, off him; on a phone rings for what is in the frame and arrows for what is not, the focused one named
    // in the bottom band with the prompt and Done)
    const phoneUI = document.documentElement.classList.contains('mc-phone');
    const seen = new Set(), need = items.filter((x) => x.need);
    let busy = false, finished = false;
    const XU = createExploreUI({ items, phone: phoneUI, objective: d.objective ? String(tokens(d.objective)).replace(/\*\*/g, '') : '', onLook: (k) => look(k), onDone: () => { if (!busy) finished = true; } });
    const root = XU.root;
    XU.doneShown(!need.length);
    (document.getElementById('wg') || document.body).appendChild(root);
    // (keys: E looks at the focused mark, the arrows choose another (1 Dec, round 2: the marks carry no numbers now; the
    // digits still look at a thing by its place in the list), Enter is Done)
    const onKey = (e) => { if (e.repeat) return; const n = /^Digit([1-9])$/.exec(e.code); if (n && +n[1] <= items.length) look(+n[1] - 1);
      else if (e.code === 'KeyE') { const k = XU.focused(); if (k >= 0) { e.stopImmediatePropagation(); look(k); } }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.stopImmediatePropagation(); XU.cycle(e.code === 'ArrowLeft' ? -1 : 1); }
      else if (e.code === 'Enter' && (!need.length || need.every((x) => seen.has(x.id))) && !busy) finished = true; };
    addEventListener('keydown', onKey, true);
    async function look(k) {
      if (busy || finished) return; busy = true; XU.looking?.(k); XU.busy(true);
      const x = items[k], p = spots[k];
      try {
        // (from the room's middle side of it: a thing behind the lens (the door's sign) is looked at from inside the room too)
        const c0 = EV.center || [wide.look[0], wide.look[2]], dx = c0[0] - p[0], dz = c0[1] - p[2], L = Math.hypot(dx, dz) || 1, r = x.dist || 1.25;
        goal = { pos: [p[0] + (dx / L) * r, p[1] + 0.35, p[2] + (dz / L) * r], look: p, fov: innerHeight > innerWidth ? 72 : 42 };
        M.log.push(['explore', 'look', x.id]);
        await delay(0.7, t);
        const L2 = lineOf(x);
        if (L2) await sayIt(L2); else { ui.help(x.label || x.id, 2); await delay(1.4, t); }
        seen.add(x.id); XU.seen(k);
        await delay(0.3, t);
      } catch (e) { if (!(e instanceof Stop)) console.warn('[storyrun] explore', e); }
      finally {
        goal = { pos: wide.pos, look: wide.look, fov: wide.fov || 55 };
        if (need.every((n) => seen.has(n.id))) XU.doneShown(true);
        busy = false; XU.busy(false);
      }
    }
    D.onFrame = (dt) => {
      const k = Math.min(1, dt * 2.6);
      for (const f of ['pos', 'look']) for (let i = 0; i < 3; i++) cur[f][i] += (goal[f][i] - cur[f][i]) * k;
      cur.fov += (goal.fov - cur.fov) * k;
      // (band: false: a look round is played, not watched; on a phone held upright it fills the screen, no cinema band)
      D.camera = { pos: cur.pos.slice(), look: cur.look.slice(), fov: cur.fov, roll: 0, band: false };
      setRun?.frame({ pos: cur.pos, look: cur.look, fov: cur.fov });
      cam3.fov = cur.fov; cam3.aspect = innerWidth / innerHeight; cam3.updateProjectionMatrix(); cam3.position.set(...cur.pos); cam3.lookAt(...cur.look); cam3.updateMatrixWorld();
      // (each thing's spot through the lens: out of the frame or behind it is `out`; the picture is the screen between the
      // cinema bars; the hero's head and shoulders kept clear of the marks)
      const pts = spots.map((sp) => { _p.set(...sp).project(cam3); const behind = _p.z > 1; if (behind) { _p.x = -_p.x * 4; _p.y = -_p.y * 4; } return { out: behind || Math.abs(_p.x) > 1 || Math.abs(_p.y) > 1, x: ((_p.x + 1) / 2) * innerWidth, y: ((1 - _p.y) / 2) * innerHeight }; });
      const bt = document.querySelector('#wg .wg-bar.top')?.getBoundingClientRect(), bb = document.querySelector('#wg .wg-bar.bot')?.getBoundingClientRect();
      const pic = { l: 0, r: innerWidth, t: bt ? Math.max(0, bt.bottom) : 0, b: bb ? Math.min(innerHeight, bb.top) : innerHeight };
      // (on a phone the bottom band is part of the picture's edge: nothing under it)
      const bandEl = root.querySelector('.band'); if (phoneUI && bandEl) pic.b = Math.min(pic.b, bandEl.getBoundingClientRect().top - 4);
      const avoid = [];
      // (his head where his double stands in the set (sets.js point), else where the step put him)
      let hd = null; try { hd = setRun?.point?.('player'); } catch {}
      if (!hd && heroAt) hd = [heroAt[0], 1.68, heroAt[1]];
      if (hd) {
        // (1 Dec, round 2: his whole figure, head to feet and an arm's reach either side (0.45 m), not his head and shoulders:
        // a phone's marks sat on his hand and his hip)
        const top = _p.set(hd[0], hd[1] + 0.2, hd[2]).project(cam3).clone(), feet = _p.set(hd[0], Math.max(0, hd[1] - 1.62), hd[2]).project(cam3).clone(), fx = cur.look[0] - cur.pos[0], fz = cur.look[2] - cur.pos[2], fl = Math.hypot(fx, fz) || 1, side = _p.set(hd[0] - (fz / fl) * 0.45, hd[1] - 0.5, hd[2] + (fx / fl) * 0.45).project(cam3).clone();
        // (round 3: his shoes too: the floor a step toward the lens from his feet, and a margin under them; a '+5' pill had
        // sat on his shoe)
        const toe = _p.set(hd[0] - (fx / fl) * 0.3, Math.max(0, hd[1] - 1.68), hd[2] - (fz / fl) * 0.3).project(cam3).clone();
        if (top.z < 1 && feet.z < 1) {
          const X0 = ((top.x + 1) / 2) * innerWidth, hw = Math.max(30, Math.abs(((side.x + 1) / 2) * innerWidth - X0));
          const fb = Math.max((1 - feet.y) / 2, toe.z < 1 ? (1 - toe.y) / 2 : 0) * innerHeight + 10;
          avoid.push({ l: X0 - hw, r: X0 + hw, t: ((1 - top.y) / 2) * innerHeight, b: fb });
        }
      }
      XU.frame({ pts, pic, avoid });
    };
    ui.fade(0, 0.35);
    // (a test drive (?autopilot): every thing it needs looked at in turn, then done)
    if (ctx.flags.autopilot) (async () => { for (let k = 0; k < items.length && !finished; k++) { if (need.length && !items[k].need) continue; await wait(() => !busy, t).catch(() => {}); await delay(0.4, t).catch(() => {}); look(k); } await wait(() => !busy, t).catch(() => {}); finished = true; })().catch(() => {});
    try {
      await wait(() => finished || (!busy && items.length > 0 && items.every((x) => seen.has(x.id))) || (!busy && need.length > 0 && need.every((n) => seen.has(n.id))), t);
    } finally {
      removeEventListener('keydown', onKey, true); XU.dispose();
      D.onFrame = null;
    }
    M.log.push(['explore', 'done', [...seen]]);
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
    // (the room held for a line, a call or a choice after it; else let go behind a dip)
    const st = M.def.steps, n = st[M.i + 1];
    const stay = !!n && !n.ref && (EXPLORE_STAY.has(n.type) || (n.type === 'cutscene' && !!n.set && typeof n.set === 'object'));
    await D.release(stay ? 0 : 0.4);
    // (a call or a message next: the lens cut in to him, chest up, on the left third and the call's card in the open side
    // (on a phone held upright, his face over the card's), where the room's wide held him small in the middle for the
    // whole call, the quality loop's 04)
    let hold = wide;
    if (stay && (n.type === 'call' || n.type === 'dm') && setRun?.active) hold = heroCallLens() || wide;
    if (stay) { setRun?.frame({ pos: hold.pos, look: hold.look, fov: hold.fov || 55 }); startLinger(); linger.also = EXPLORE_STAY; }
    else { await ui.fade(1, 0.25); try { await setRun.release(); } catch {} ui.cine(false); ui.fade(0, 0.4); }
  };
  STEPS.end = async (d) => { if (d.fail) throw new Fail(tokens(d.fail)); return { end: true }; };
  // timer: { name, seconds, label, fail: hard | soft, why, set, flag, lateLabel } starts one; { name, stop: true } stops
  // it (every one when it names none); { name, add: s } puts seconds on (or, negative, takes them off) a running one
  STEPS.timer = async (d) => {
    const name = d.name || 'mission';
    if (d.stop) { M.timer.stop(d.name || null); return; }
    if (d.add != null && d.seconds == null) { M.timer.add(d.add, name); return; }
    const secs = value(d.seconds, M.state, ctx.save.done) || 60;
    M.timer.start(secs, { label: d.label, fail: d.fail || 'hard', why: d.why, flag: d.flag, set: d.set, lateLabel: d.lateLabel }, name);
    // (a clock that fails the mission says so as it starts: its label and its time. Its `why` is what is said when it
    // runs out, 'Five came and went. Mercer took his offer to the bank.': the end of the story, never its start. Colter
    // Land's OF-1, 17 Nov, opened on it)
    if ((d.fail || 'hard') === 'hard' && d.label) juice.alert(`${d.label} · ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`, { tone: 'yellow', sting: 'up', secs: 2.8 });
  };

  // drive: the corona, the GPS ('get there' the Mog City way: gps.drive), there inside the radius and slowed down
  async function goTo(p, d, t, { name = p.name, objective = null, onFoot = 250, needsCar = false, back = null, until = null } = {}) {
    const radius = d.radius || 8, stopV = d.stopSpeed ?? 4;
    mustReach(p.x, p.z, inCar() || needsCar || M.def.vehicle ? rideRule() : 'person', d, p);
    marker.at(p.x, groundY(p.x, p.z), p.z); M.dest = p;
    const dest = { x: p.x, z: p.z, name };
    const nav = gps.drive({ dest, objective: objective ? parts(objective) : ['Go to ', { [name]: 'yellow' }, '.'], onFoot, needsCar, ...(back ? { back } : {}) });
    M.nav = nav;
    // (the metres left along the route, told to a framing GameMog each second as a tail's are: a long leg or a long chase
    // to a place is progress, not stuck. 7 Nov: PT-11's pursuit to Bryant Park ran 137 s, past the test drive's 90 s,
    // and every Mog of Pickup Time and a Create's chase to the precinct were stopped there)
    let told = 0;
    try {
      await wait(() => {
        nav.step();
        const tt = now();
        if (tt - told > 1000) { told = tt; const q = me(), L = gps.length; host.tell('progress', { mission: M.def?.id, step: d.id || null, kind: d.type, i: M.i, n: M.def?.steps.length, left: Math.max(0, Math.round(Number.isFinite(L) && L > 0 ? L : dist(q, p.x, p.z))) }); }
        // (a leg that may end early: a ride's via place passed, hw-drive.js)
        if (until && until()) return true;
        if (inCar()) return dist(car.position, p.x, p.z) < radius && (d.stop === false || Math.hypot(car.speed, car.slipV || 0) < stopV);
        return dist(P.position, p.x, p.z) < Math.max(3, radius * 0.75);
      }, t);
    } finally { nav.stop(); M.nav = null; M.dest = null; marker.hide(); gps.clear(); }
    if (inCar() && d.stop !== false) { car.speed = 0; car.vx = car.vz = car.slipV = 0; car.angularVel = 0; }
    // (the arrival's ding and place card, unless a scene straight after is the arrival: card false)
    if (d.card !== false) { sfx.play('ding', { gain: 0.22 }); ui.place(name, '', 3); if (M) M.cardAt = now(); }
  }
  STEPS.drive = async (d, t) => {
    const list = [].concat(d.to).map((r) => placeOf(r));
    const p = list.length > 1 ? list.reduce((a, b) => (dist(me(), b.x, b.z) < dist(me(), a.x, a.z) ? b : a)) : list[0];
    // (a thing on the radar running ahead along a path over `secs`, then stopped where it ends: Mission 1's laptop tracker)
    const bl = d.blip && Array.isArray(d.blip.path) && d.blip.path.length > 1 ? d.blip : null;
    let blipOn = !!bl;
    if (bl) {
      const path = bl.path, segs = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1])), L = segs.reduce((a, b) => a + b, 0) || 1, t0 = now();
      const at = (k) => { let s0 = k * L; for (let i = 0; i < segs.length; i++) { if (s0 <= segs[i]) { const u = s0 / (segs[i] || 1); return [path[i][0] + (path[i + 1][0] - path[i][0]) * u, path[i][1] + (path[i + 1][1] - path[i][1]) * u]; } s0 -= segs[i]; } return path[path.length - 1]; };
      (function f() { if (!blipOn) return; const [x, z] = at(Math.min(1, (now() - t0) / 1000 / (bl.secs || 20))); gps.blip('tag', { x, z, kind: bl.kind || 'object', edge: true, name: bl.name || '' }); requestAnimationFrame(f); })();
    }
    // (the areas he drives through, each one's place card once, Mission 1's Garment District, Hell's Kitchen and
    // Chelsea: a box on the map, { name, sub, minX, maxX, minZ, maxZ }; and a set piece dressed once he is `within` m of
    // the mark, Mission 1's van at the park 320 m out: dressNear { dress, within })
    const areas = Array.isArray(d.areas) ? d.areas.filter((a) => a && a.name) : [], seen = new Set();
    let near = d.dressNear && Object.prototype.hasOwnProperty.call(SCENES, d.dressNear.dress) ? d.dressNear : null;
    if (areas.length || near) wait(() => {
      const q = me();
      for (const a of areas) if (!seen.has(a) && q.x >= (a.minX ?? -Infinity) && q.x <= (a.maxX ?? Infinity) && q.z >= (a.minZ ?? -Infinity) && q.z <= (a.maxZ ?? Infinity)) { seen.add(a); ui.place(a.name, a.sub ?? '', 3); }
      if (near && dist(q, p.x, p.z) < (near.within || 300)) { const n = near; near = null; SCENES[n.dress](W).catch((e) => console.warn('[storyrun] dress', n.dress, e)); }
      return false;
    }, t).catch(() => {});
    // (C3.2: the player's own drive is never cut or teleported (driving is gameplay). Only a non-interactive autopilot leg
    // (d.autopilot: true) in a paced world may be cut after QUIET_CUT s with nothing said, as hw-drive.js drive() does)
    let skipRest = false, quietAt = now(), jumping = false, qTick = null;
    const qOk = PACED() && d.autopilot === true && !bl && !areas.length && !d.dressNear && d.quiet !== false && (() => { try { return new URLSearchParams(location.search).get('quietcut') !== '0'; } catch { return true; } })();
    if (qOk) qTick = setInterval(() => {
      if (skipRest || jumping || !inCar()) { quietAt = now(); return; }
      if (saying > 0 || !!W.calls?.talking || (W.voice?.left?.() || 0) > 0.05 || !!W.voice?.synthOn) { quietAt = now(); return; }
      if (now() - quietAt < QUIET_CUT * 1000 || dist(car.position, p.x, p.z) < 140) return;
      jumping = true;
      (async () => {
        try { await ui.fade(1, 0.3); } catch {}
        try { const nr = nearestRoad(app, p) || { x: p.x, z: p.z, heading: car.heading }; const from = { x: car.position.x, z: car.position.z };
          putPlayer({ x: nr.x, z: nr.z, heading: nr.heading ?? car.heading, name: 'here' }, 'car'); car.speed = 0; car.vx = car.vz = car.slipV = 0; skipRest = true;
          M?.log.push(['quiet-cut', d.id || null, Math.round(Math.hypot(from.x - nr.x, from.z - nr.z))]); } catch (e) { console.warn('[storyrun] quiet cut', e); }
        try { await ui.fade(0, 0.4); } catch {}
        jumping = false;
      })();
    }, 250);
    try { await goTo(p, d, t, { objective: d.objective || `${rideWord('go', 'Drive')} to **${p.name}**.`, until: () => skipRest }); } finally { blipOn = false; if (bl) gps.unblip('tag'); if (qTick) clearInterval(qTick); }
    M.timer.add(d.bonus || 0);
    if (d.stopTimer) M.timer.stop(d.stopTimer === true ? null : d.stopTimer);
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };
  STEPS.stops = async (d, t) => {
    const n = d.stops.length;
    for (let k = 0; k < n; k++) {
      const s = d.stops[k], p = placeOf(s), label = (typeof s === 'object' && s.name) || p.name;
      ui.counter('STOPS', `${k}/${n}`);
      await goTo({ ...p, name: label }, d, t, { name: label, objective: d.objective ? d.objective.replace(/\{n\}/g, k + 1).replace(/\{of\}/g, n).replace(/\{name\}/g, label) : `Stop at **${label}**.` });
      if (typeof s === 'object') { applySet(s.set); M.timer.add(s.bonus || 0); }
    }
    ui.counter('STOPS', `${n}/${n}`); await delay(1, t); ui.counter(null);
  };
  // ride: a drive on the horse (a world with a horse alongside its car, wagmi/game.js the two rides: rideFor has him in
  // the saddle first). Its leg, its GPS (a horse's: the streets, either way down a one-way, as a man walks them) and its
  // arrival a drive's; off the horse, 'Get back on <name>.' A world with no horse plays it as a drive
  STEPS.ride = async (d, t) => {
    // (the player takes control as the driver, Det. Doug or Ruiz: hw-drive.js; no passenger view)
    if (d.driver) { hw(); return hwTaxi.ride(d, t); }
    const list = [].concat(d.to).map((r) => placeOf(r));
    const p = list.length > 1 ? list.reduce((a, b) => (dist(me(), b.x, b.z) < dist(me(), a.x, a.z) ? b : a)) : list[0];
    const horse = car.kind === 'horse', name = car.label || (horse ? 'your horse' : 'your car');
    await goTo(p, { ...d, radius: d.radius || (horse ? 9 : 8), stopSpeed: d.stopSpeed ?? (horse ? 2.6 : 4) }, t, {
      objective: d.objective || `${rideWord('go', 'Drive')} to **${p.name}**.`, needsCar: true, onFoot: 120,
      back: horse ? ['Get back on ', { [name]: 'blue' }, '.'] : ['Get back in your ', { car: 'blue' }, '.'] });
    M.timer.add(d.bonus || 0);
    if (d.stopTimer) M.timer.stop(d.stopTimer === true ? null : d.stopTimer);
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };
  STEPS.walk = async (d, t) => {
    const p = d.enterCar && !d.to ? null : placeOf(d.to);
    if (d.leaveCar && inCar()) {
      const horse = car.kind === 'horse';
      gps.objective(horse ? ['Get down from ', { [car.label || 'your horse']: 'blue' }, '.'] : ['Get out of your ', { car: 'blue' }, '.'], null);
      ui.help(horse ? 'Press [F] to dismount.' : 'Press [F] to get out.', 8);
      await wait(() => !inCar() && !W.ride?.phase, t);
    }
    if (d.enterCar) {
      const horse = car.kind === 'horse';
      gps.objective(d.objective ? parts(d.objective, 'blue') : horse ? [`${rideWord('board', 'Mount')} `, { [car.label || 'your horse']: 'blue' }, '.'] : ['Get in your ', { [car.label || 'car']: 'blue' }, '.'], { follow: () => car.position, name: car.label });
      gps.blip('car', { x: car.position.x, z: car.position.z, kind: 'car', edge: true, name: car.label });
      ui.help(horse ? 'Press [F] to mount.' : 'Press [F] to get in a vehicle.', 8);
      try { await wait(inCar, t); } finally { gps.unblip('car'); ui.help(null); }
      return;
    }
    const r = d.radius || 3, pt = footAt(p, 'walk'), obj = parts(d.objective || `Walk to **${p.name}**.`);
    // (Goonstown, the owner 2 Dec: "no walking anywhere". A world with cine.noWalk cuts every walk: a dip to black, and he
    // is there)
    if (def0.cine?.noWalk) {
      M.log.push(['walk-cut', p.name || d.to]);
      await ui.fade(1, 0.25);
      try { if (inCar()) putPlayer(p, 'walk'); putAt(W, { dan: [pt.x, pt.z, W.person?.heading || 0] }); app.cameraSystem.resetForTeleport?.(); } catch (err) { console.warn('[storyrun] walk cut', err); }
      await delay(0.2, t); ui.fade(0, 0.35);
      return;
    }
    mustReach(pt.x, pt.z, 'person', d, p);
    gps.objective(obj, { x: pt.x, z: pt.z, name: p.name });
    const ring = createMarker(THREE, app.scene, { color: '#FFC93C', radius: Math.max(1.2, r * 0.6), height: d.beam ? 6 : 1.1, alpha: 0.22 }); ring.at(pt.x, groundY(pt.x, pt.z), pt.z);
    const watch = footWatch(pt, p, 'walk', (q) => { mustReach(q.x, q.z, 'person', d, p); ring.at(q.x, groundY(q.x, q.z), q.z); gps.objective(obj, { x: q.x, z: q.z, name: p.name }); });
    M.walkTo = pt; // (where the walk goes, for a test drive's look: W.mission.run)
    try { await wait(() => { watch(); return !inCar() && dist(P.position, pt.x, pt.z) < r; }, t); } finally { M.walkTo = null; ring.hide(); app.scene.remove(ring.group); gps.clear(); }
  };
  // search: hold F there on foot (the van's search, ui.holdAct). The hold counts at the spot its ring is drawn on (a
  // corner's centre, cx/cz, when the place is a corner: the ring and the hold were 7 m apart there, VR 5 Nov).
  // A search of the player's own car (on: 'ride', or a search whose words name its trunk, boot, glovebox or hood, or the
  // car by name: carSearch) is held at the car wherever he parked it: its trunk (or door, or hood), the ring, the blip and
  // the route following the car; the place stays the route's target while he is still driving there, more than 40 m out.
  // F at the car then searches it rather than getting in (W.carF, as the tow's hook-up)
  // the nearest spot a person can stand on to (x, z), out to 30 m (rings of 12 bearings, 1.5 m apart), or (x, z) itself
  const spotNear = (x, z) => {
    if (standable(x, z, 0.4)) return { x, z };
    for (let r = 1.5; r <= 30; r += 1.5) for (let k = 0; k < 12; k++) { const a = k * PI / 6, sx = x + Math.sin(a) * r, sz = z + Math.cos(a) * r; if (standable(sx, sz, 0.4)) return { x: sx, z: sz }; }
    return { x, z };
  };
  // where a person goes for a place, outdoors and reachable: from its lane point (on the street: lx/lz for a site he
  // walks to, x/z otherwise) straight toward its centre for as long as he can walk it clear of every building, kept
  // `margin` m short of the first wall so a ring there is whole on open ground; the centre itself when the whole way
  // there is clear (a corner's, a park's). A town's parking place can be a tower's garage, its centre inside the tower:
  // The Courtesy Lane's salvage log (14 Nov), a ring nobody could reach, then one against the tower's wall
  const approach = (p, { margin = 2.5 } = {}) => {
    const lx = p.lx ?? p.x, lz = p.lz ?? p.z, cx = p.cx ?? p.x, cz = p.cz ?? p.z, L = Math.hypot(cx - lx, cz - lz);
    const s0 = spotNear(lx, lz);
    if (L < 0.5) return { x: s0.x, z: s0.z, u: null };
    const ux = (cx - lx) / L, uz = (cz - lz) / L;
    let ok = 0;
    for (let s = 0.5; s <= L + 1e-6; s += 0.5) { if (!standable(lx + ux * s, lz + uz * s, 0.4)) break; ok = s; }
    if (ok >= L - 0.5) return { x: cx, z: cz, u: [ux, uz], run: L };
    const k = Math.max(0, ok - margin);
    return k > 0 ? { x: lx + ux * k, z: lz + uz * k, u: [ux, uz], run: k } : { x: s0.x, z: s0.z, u: [ux, uz], run: 0 };
  };
  // the thing a step's words name, there: 'Take the log from **his truck**' with no truck in the world is a line about
  // nothing. A vehicle named (truck, van, car...) not one of the story's own parked within 25 m is parked there (the
  // city's own body of that kind, plain, no badge): its tailgate at the spot, nose on toward the place; a bag, a case, a
  // crate, a locker... is set down on the spot. No room for it there: the objective says the place instead ('Take the
  // log at **the boat-trailer lot**'). The words of the place's own name don't count (a car wash is no car). prop: false
  // on the step leaves it be; prop: 'pickup' | 'van' | 'sedan' | 'suv' | 'taxi' | 'bag' | 'case' | 'crate' says which
  // (a parked ride of that kind: the city's own lofted body when it has one, New York's; else one built from a plain sheet
  // of that class, vehicles/build-vehicle.js, as a story's own rides are: a town's or San Francisco's)
  const PROP_NOUN = { pickup: 'pickup', van: 'van', minivan: 'van', suv: 'suv', taxi: 'cab', sedan: 'sedan' };
  async function propRide(kind, color) {
    const N = cityWorld.assets;
    if (N.BODY_SPECS?.[kind] && N.buildCarGeometry) { const T = await towCar({ car: kind, color }); return { ...T, tail: T.nose }; }
    const { buildVehicle } = await importRetry(() => import('./vehicles/build-vehicle.js'));
    const v = buildVehicle(THREE, { v: 1, id: `prop.${kind}`, label: 'Parked', noun: PROP_NOUN[kind] || 'car', family: 'car4', class: kind, condition: 'tired', paint: { base: color, finish: 'satin' }, plate: '' });
    v.group.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
    return { obj: v.group, rs: v, wr: v.shape.WR, half: v.width / 2, nose: v.shape.ZF, tail: -v.shape.ZR };
  }
  // (a story's own vehicle by the spot already: one of its parked cars, a set piece's (Mission 1's van, 'wagmi-suv'), a
  // ride built from a sheet; never the hero's own car, which the words would name otherwise: carSearch)
  const RIDE_NAME = /(^|[-_ ])(suv|van|truck|car|vehicle|parked|pickup|taxi|cab|sedan)([-_ ]|$)/i;
  const rideNear = (x, z, r = 14) => app.scene.children.some((o) => o.visible !== false && RIDE_NAME.test(o.name || '') && Math.hypot(o.position.x - x, o.position.z - z) < r && Math.hypot(o.position.x - car.position.x, o.position.z - car.position.z) > 0.5);
  async function placeProp(d, p, spot) {
    // (one of the story's own props by its kind, props.js: the duffel, not a bag's green stand-in; its id the step's
    // `propId` (a later prop step or shot swaps or moves it: the duffel unzipped), else search:<step>)
    const own = typeof d.prop === 'string' ? propKind(d.prop) : null;
    if (own) { const id = d.propId || `search:${M.i}`, o = sprops.prop({ id, kind: own, at: [spot.x, groundY(spot.x, spot.z), spot.z], heading: d.propHeading || 0 }, M.parked); return o ? { x: spot.x, z: spot.z, kind: own, id } : null; }
    // (a step that dresses its place with a set piece has the thing its words name: Mission 1's van search)
    const want = d.dress ? null : propOf(d, p); if (!want) return null;
    const kind = want[0], isRide = PROP_RIDES.some(([k]) => k === kind), id = `prop:${M.i}`;
    if (isRide) {
      // (one of the story's own cars already parked by the spot is the one the words mean)
      for (const c of M.parked.values()) if (!c.prop && Math.hypot(c.obj.position.x - spot.x, c.obj.position.z - spot.z) < 25) return null;
      if (rideNear(spot.x, spot.z)) return null;
      const T = await propRide(kind, COLOUR6.test(d.propColor || '') ? d.propColor : '#5E6A70').catch((e) => { console.warn('[storyrun] prop', kind, e); return null; });
      if (!T) return null;
      const u = spot.u || [Math.sin(p.heading ?? 0), Math.cos(p.heading ?? 0)], h = Math.atan2(u[0], u[1]), n = [u[1], -u[0]];
      const half = T.half || 1.0, nose = T.nose || 2.3, tail = T.tail || nose;
      // (its footprint clear of the buildings, every metre of it and a hand's width round, and the spot behind its
      // tailgate a person can reach from the street)
      const fits = (cx, cz) => {
        for (let a = -tail - 0.3; a <= nose + 0.3; a += 0.8) for (const b of [-half - 0.2, 0, half + 0.2]) if (!standable(cx + u[0] * a + n[0] * b, cz + u[1] * a + n[1] * b, 0.2)) return false;
        const hx = cx - u[0] * (tail + 1.6), hz = cz - u[1] * (tail + 1.6);
        return standable(hx, hz, 0.4) ? { hx, hz } : false;
      };
      for (const [ox, oz] of [[-u[0] * (nose + 0.6), -u[1] * (nose + 0.6)], [n[0] * 2.8, n[1] * 2.8], [-n[0] * 2.8, -n[1] * 2.8], [-u[0] * (nose + 4), -u[1] * (nose + 4)]]) {
        const cx = spot.x + ox, cz = spot.z + oz, f = fits(cx, cz);
        if (!f) continue;
        T.obj.position.set(cx, cm.getGroundHeight(cx, cz, 'car'), cz); T.obj.rotation.set(0, h, 0); T.obj.name = 'wagmi-parked';
        const old = M.parked.get(id); if (old) app.scene.remove(old.obj);
        app.scene.add(T.obj); M.parked.set(id, { ...T, ride: kind, prop: true });
        return { x: f.hx, z: f.hz, kind };
      }
      return { reword: true, kind };
    }
    const g = supplyMesh(kind, '#4ADE80');
    g.position.set(spot.x, groundY(spot.x, spot.z), spot.z); g.rotation.y = (p.heading ?? 0) + 0.4; g.name = 'wagmi-parked';
    const old = M.parked.get(id); if (old) app.scene.remove(old.obj);
    app.scene.add(g); M.parked.set(id, { obj: g, prop: true });
    return { x: spot.x, z: spot.z, kind };
  }
  STEPS.search = async (d, t) => {
    const p = placeOf(d.at), on = carSearch(d);
    if (on) return searchCar(d, p, on, t);
    const reach = d.radius || 3.2, ringR = d.ring || reach * 0.8;
    // (the spot: outdoors, reachable from the place's street, the ring whole beside any wall: approach. A town's places
    // come with their approach (cx, cz there; wagmi/world/pkg.js); a place's centre a person cannot stand on, inside a
    // building, is walked back toward its lane point. A town's parking place can be a tower's garage, its centre inside
    // the tower: The Courtesy Lane's salvage log, 14 Nov, a ring nobody could reach)
    const spot = p.cx != null ? approach(p, { margin: Math.max(2.5, ringR) }) : { ...spotNear(p.x, p.z), u: null };
    { const g = footing(spot.x, spot.z, p, 'search'); spot.x = g.x; spot.z = g.z; }
    let hx = spot.x, hz = spot.z, objective = d.objective || `Search **${d.label}**.`;
    // (the thing its words name, there; or the words say the place: placeProp)
    const prop = await placeProp(d, p, spot);
    if (prop?.reword) objective = reword(objective, d, p);
    else if (prop) { hx = prop.x; hz = prop.z; }
    // (a search of one of the story's parked cars (car: its name, a car step's): the ring at its door, on the side
    // nearer the street (side: 1 right, -1 left), not at the place's middle 15 m off; OF-1's 'search Jay's car')
    if (d.car && M.parked.has(d.car)) { const q = sprops.spot({ car: d.car, part: 'side', side: d.side ?? -1, along: d.along ?? 0.4 }, M.parked); if (q) { hx = q.x; hz = q.z; } }
    const pt = { x: hx, z: hz };
    // (hwsr cinema s6: a search held on a set (`stay`): the street is not on screen, so he is stood at its spot at once
    // and the hold plays over the set's frame; M13's office and floor)
    if (d.stay && linger) try { putAt(W, { dan: [hx + 0.5, hz, W.person?.heading || 0] }); } catch (err) { console.warn('[storyrun] stay search', err); }
    // (Goonstown, cine.noWalk: no walk to the spot either; he is stood at it under a dip to black, only the hold is played)
    else if (def0.cine?.noWalk && Math.hypot(P.position.x - hx, P.position.z - hz) > reach * 0.8) {
      await ui.fade(1, 0.2);
      try { if (inCar()) putPlayer({ x: hx, z: hz, name: p.name }, 'walk'); putAt(W, { dan: [hx + 0.6, hz, Math.atan2(-0.6, 0)] }); app.cameraSystem.resetForTeleport?.(); } catch (err) { console.warn('[storyrun] search cut', err); }
      await delay(0.15, t); ui.fade(0, 0.3);
    }
    // (the test drive: a spot no player can reach fails the mission: reach.js)
    mustReach(hx, hz, 'person', d, p, { label: d.label });
    // (the route and the blip lead to that same spot: they went to the place's lane point, up to 7 m off the corner's
    // centre, so the autopilot stood at the lane point beside a ring it never reached; MCM, 5 Nov: a Mog of Mog City's
    // own story stuck at Mission 1's '@chelseapark' van search)
    const obj = parts(objective, 'green');
    gps.objective(obj, { x: hx, z: hz, name: d.label }, { blip: false });
    gps.blip('search', { x: hx, z: hz, kind: 'object', edge: true, name: d.label });
    // (on the ground there: a town's ground is metres up, and a ring at 0 lay under it, never seen)
    const ring = createMarker(THREE, app.scene, { color: '#4ADE80', radius: ringR, height: 1.1, alpha: 0.2 }); ring.at(hx, groundY(hx, hz) + 0.02, hz);
    const act = ui.holdAct({ label: d.label, noun: d.noun || d.label.replace(/^\w+\s+((over|off|up|in|out|down|back|on|away|through|for)\s+)?/i, ''), secs: d.secs || 1.0, show: reach + 6, reach });
    M.holding = { x: hx, z: hz, act, reach, label: tokens(d.label) };
    M.log.push(['search-spot', +hx.toFixed(1), +hz.toFixed(1), prop ? (prop.reword ? 'reword' : prop.kind) : null]);
    const watch = footWatch(pt, p, 'search', (q) => {
      mustReach(q.x, q.z, 'person', d, p, { label: d.label });
      hx = q.x; hz = q.z; ring.at(hx, groundY(hx, hz) + 0.02, hz); M.holding.x = hx; M.holding.z = hz;
      gps.objective(obj, { x: hx, z: hz, name: d.label }, { blip: false }); gps.blip('search', { x: hx, z: hz, kind: 'object', edge: true, name: d.label });
    });
    let last = now();
    try { await wait(() => { watch(); const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt; return act.step(dt, dist(P.position, hx, hz), !inCar()) || (M.auto && !inCar() && dist(P.position, hx, hz) < reach); }, t); }
    finally { act.stop(); ring.hide(); app.scene.remove(ring.group); gps.unblip('search'); gps.clear(); M.holding = null; }
    sfx.play('ding', { gain: 0.25 });
    // (found: the prop opened (open: its open kind, the duffel unzipped), or taken (take: in the hero's hand))
    if (prop?.id && d.open) sprops.prop({ id: prop.id, swap: d.open }, M.parked);
    if (prop?.id && d.take) sprops.prop({ id: prop.id, kind: prop.kind, at: { hold: 'player', hand: 'right' } }, M.parked);
  };
  // which part of the player's car a search is of, or null (a search at the place). on: 'ride' says so (part: trunk,
  // door, hood; trunk if left out), on: 'place' says not; else the step's words: a trunk, boot, tailgate, glovebox, hood
  // or bonnet, or the car's own name ('Search the Vesper's trunk', its sheet's label 'Vesper V12'), unless they name some
  // other vehicle ('search the van's trunk': the van is the story's, not his)
  const CAR_PARTS = [['door', /\b(glove ?box|glove compartment|door pocket|dash ?board)\b/i], ['hood', /\b(hood|bonnet)\b/i], ['trunk', /\b(trunk|boot|tailgate)\b/i]];
  const OTHER_RIDES = /\b(van|truck|lorry|taxi|cab|bus|ambulance|suv|sedan|pickup|wagon|limo|limousine|hearse|coupe|motorbike|moped|scooter|wrecker|tow truck|cruiser|squad car)\b/gi;
  function carSearch(d) {
    if (d.on === 'place') return null;
    if (d.on === 'ride') return ['trunk', 'door', 'hood'].includes(d.part) ? d.part : 'trunk';
    const words = `${d.label || ''} ${d.noun || ''} ${d.objective || ''}`.replace(/\*\*|\{(yellow|red|blue|green)\}/g, '');
    const sheet = (def0.rides && M.def.vehicle && def0.rides[M.def.vehicle]) || def0.car?.sheet || null;
    const label = String(sheet?.label || car.label || ''), noun = String(sheet?.noun || '').toLowerCase();
    // (r59: never an article or a possessive: Goonstown's ride is "The purple supercar", and "The" named every search whose
    // words had a "the" in them as a search of its trunk (M13's "find the office, up by the stairs", held on the floor's
    // set, out of the car's reach: the mission stopped there))
    const name = label.split(/\s+/).find((w) => w.length >= 3 && /^[A-Z]/.test(w) && !/^(the|and|her|his|its|our|your|their)$/i.test(w));
    const named = !!name && new RegExp(`\\b${name.replace(/[^\w]/g, '')}\\b`, 'i').test(words);
    const other = (words.match(OTHER_RIDES) || []).some((w) => w.toLowerCase() !== noun && !label.toLowerCase().includes(w.toLowerCase()));
    if (other && !named) return null;
    const part = CAR_PARTS.find(([, re]) => re.test(words));
    return part ? part[0] : named ? 'trunk' : null;
  }
  async function searchCar(d, p, part, t) {
    const b = car.body || { hx: 1.05, z0: -2.3, z1: 2.4 }, hx = b.hx || 1.05;
    const reach = part === 'door' ? 1.5 : 1.7, FAR = 40;
    // (the car's frame: along its length, across it; a point or a segment of its outline in the world)
    const local = (x, z) => { const s = Math.sin(car.heading), c = Math.cos(car.heading), dx = x - car.position.x, dz = z - car.position.z; return [dx * s + dz * c, dx * c - dz * s]; };
    const world_ = (along, across) => { const s = Math.sin(car.heading), c = Math.cos(car.heading); return { x: car.position.x + along * s + across * c, z: car.position.z + along * c - across * s }; };
    // how far he is from the part: the rear bumper's width (trunk), the front's (hood), a front door's length on either side
    const partDist = () => {
      const [al, ac] = local(P.position.x, P.position.z);
      if (part === 'door') { const sd = Math.abs(Math.abs(ac) - hx), lo = (b.z1 ?? 2.4) * -0.2, hi = (b.z1 ?? 2.4) * 0.45; return Math.hypot(sd, Math.max(0, lo - al, al - hi)); }
      // (off the end of the car the full reach; along its side, past the bumper, only its corner)
      const zz = part === 'hood' ? (b.z1 ?? 2.4) : (b.z0 ?? -2.3), out = part === 'hood' ? al - zz : zz - al;
      return Math.hypot(Math.max(0, Math.abs(ac) - hx), out >= 0 ? out : -out * 1.8);
    };
    // where he goes: a step behind the trunk (in front of the hood, beside the door on the side he is on)
    const anchor = () => {
      if (part === 'door') { const [, ac] = local(P.position.x, P.position.z); return world_((b.z1 ?? 2.4) * 0.15, (ac < 0 ? -1 : 1) * (hx + 0.7)); }
      return part === 'hood' ? world_((b.z1 ?? 2.4) + 0.8, 0) : world_((b.z0 ?? -2.3) - 0.8, 0);
    };
    const what = part === 'door' ? 'the glovebox' : part === 'hood' ? 'the hood' : 'the trunk';
    const label = d.label || `search ${what}`, noun = d.noun || (/^\w+\s+(the|his|her|its|their|my|your)\b/i.test(label) && CAR_PARTS.some(([, re]) => re.test(label)) ? label.replace(/^\w+\s+/, '') : what);
    const objective = parts(d.objective || `Search ${what.replace('the ', 'the **')}**.`, 'green');
    const tgt = { follow: anchor, name: car.label || what, still: true };
    const ring = createMarker(THREE, app.scene, { color: '#4ADE80', radius: 1.0, height: 0.9, alpha: 0.22 });
    const act = ui.holdAct({ label, noun, secs: d.secs || 1.0, show: reach + 7, reach });
    const carF0 = W.carF;
    W.carF = () => !inCar() && partDist() <= reach + 0.4;
    M.holding = { car: part, act, reach, label: tokens(label), get x() { return anchor().x; }, get z() { return anchor().z; } };
    let mode = null, helped = false, last = now();
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        const want = inCar() && dist(car.position, p.x, p.z) > FAR ? 'place' : 'car';
        if (want !== mode) { mode = want; gps.objective(objective, want === 'place' ? { x: p.x, z: p.z, name: p.name } : tgt, { blip: false }); }
        const a = anchor(), q = mode === 'place' ? p : a;
        gps.blip('search', { x: q.x, z: q.z, kind: 'object', edge: true, name: mode === 'place' ? p.name : (car.label || what) });
        if (mode === 'car') ring.at(a.x, groundY(a.x, a.z) + 0.02, a.z); else ring.hide();
        if (mode === 'car' && inCar() && Math.abs(car.speed || 0) < 1 && !helped) { helped = true; ui.help('Press [F] to get out.', 6); }
        const dd = partDist();
        return act.step(dt, dd, !inCar()) || (M.auto && !inCar() && dd < reach);
      }, t);
    } finally { act.stop(); ring.hide(); app.scene.remove(ring.group); gps.unblip('search'); gps.clear(); M.holding = null; W.carF = carF0; }
    M.log.push(['search', 'car', part]);
    sfx.play('ding', { gain: 0.25 });
  }

  // npc: a cast member at a place, or beside the player, facing him
  // (an npc step's own id names who it stood up: { remove: 'knox-door' } hides Knox, as { remove: 'Knox' } does)
  const npcIds = new Map();
  STEPS.npc = async (d) => {
    const who = castName(d.who);
    if (d.remove) { cast.hide(castName(npcIds.get(d.remove) || d.remove)); return; }
    if (d.id) npcIds.set(d.id, who);
    // (back on his feet after a fight in his own body: STEPS.fight puppet)
    cast.get(who)?.restore?.();
    let x, z;
    // (a street scene's people are stood round where the scene is played: its cutscene's `place`, when the steps from
    // here to it are only its people, lines and props. A full run arrives there by its ride, a ?step= jump (the beat
    // camera, Mission select) at the mission's start: the people had been stood 0.8-3 km from the scene's lens, 08's lineup
    // at the Clift and the lens at the station (hws2q1 cinema). Put at the scene's place first, both alike)
    if (d.at && d.at.rel === 'player') { const sp = sceneAhead(); if (sp && M.sceneAt !== sp) { M.sceneAt = sp; putPlayer(placeOf(sp.place), inCar() && !sp.kerb ? 'car' : 'walk'); } }
    if (d.at && d.at.rel === 'player') {
      const e = cm.getActiveEntity(), h = e.heading, r = d.at.right || 0, f = d.at.fwd || 0;
      x = e.position.x - Math.cos(h) * r + Math.sin(h) * f; z = e.position.z + Math.sin(h) * r + Math.cos(h) * f;
    } else { const p = placeOf(d.at || '@' + Object.keys(def0.places || {})[0]); ({ x, z } = footAt(p, 'npc')); }
    if (d.at && d.at.rel === 'player') ({ x, z } = footing(x, z, null, 'npc'));
    // (never stood up inside a building or a wall: moved out to the nearest ground he can stand on, within 6 m; none
    // there, in the test drive, the mission fails as unreachable: reach.js)
    // (hwfix3: in a story lot's pocket of ground past the core (M10 at Fort Point), a person put where the ground is
    // water or a wall (a lens-relative spot past the seawall) stands on the lot's own mark for them, when it has one)
    if (!reach.clear(x, z) && inPocket(x, z)) { const L = Object.values(W.hwLots || {}).find((l) => l && Array.isArray(l[pocketMark(who)])); const m = L && L[pocketMark(who)]; if (m && reach.clear(m[0], m[2])) { x = m[0]; z = m[2]; } }
    if (!reach.clear(x, z)) {
      const q = reach.nearestClear(x, z, inPocket(x, z) ? 14 : 6);
      reach.note({ npc: who, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, moved: q && [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10] });
      if (q) { x = q.x; z = q.z; }
      else if (M.auto && !inPocket(x, z)) { const info = { mission: M.def.id, step: M.i, type: 'npc', who, ...(d.at && !d.at.rel ? refInfo(d.at) : {}), x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, mode: 'person', why: 'spawn' }; throw new Fail(reachReason(info), 'reach', { reach: info }); }
    }
    // (never stood in another of the mission's people: several stood at one place (Mandi's Revenge WW-6: Jay and both
    // deckhands at the stadium lot, the reunion's close-up had a deckhand inside Jay) are spread round it, the first where
    // the place says, the next on a ring 1.3 m out, then 2.4 m, on ground he can stand on)
    // (C4, the lead's sweep: Duke stood inside Jenna at M06's debut: two marks beside the hero pulled to one clear spot by
    // the footing; every placement now kept apart from the mission's other people, the hero's own marks too)
    ({ x, z } = apart(who, x, z));
    const fig = await cast.spawn(who, { x, z, heading: Math.atan2(me().x - x, me().z - z) });
    if (fig) M.npcs.add(who);
    // (stood up on the street in their idle: a body kept from a set's scene kept its pose there (the noodle counter's
    // stool 'sit': Det. Doug crouched on the air at the kerb in M04's van scene, s2r0-slice-23)
    if (fig && !d.pose) { try { if (fig.play) fig.play('idle', true, 0.2); else playClip(fig, 'idle'); } catch {} }
    if (fig && (d.push || d.lanyard || d.walk)) npcDress(fig, who, d, x, z);
  };
  // (the street cutscene the steps from here lead into, with its place: only its people, lines, props and parked cars
  // between)
  const SCENE_LEAD = new Set(['npc', 'say', 'set', 'prop', 'car', 'label', 'time', 'countdown', 'kastell']);
  function sceneAhead() {
    const st = M?.def?.steps || [];
    for (let k = M.i; k < st.length; k++) { const q = st[k]; if (!q) return null;
      if (q.type === 'cutscene') return q.place && !(q.set && typeof q.set === 'object') && !q.board ? q : null;
      if (!SCENE_LEAD.has(q.type) || q.remove) return null; }
    return null;
  }
  function apart(who, x, z) {
    const others = [];
    for (const n of M.npcs) { if (n === who) continue; const f = cast.get(n); if (f && f.root && f.root.visible !== false) others.push(f.root.position); }
    const free = (qx, qz) => others.every((q) => Math.hypot(q.x - qx, q.z - qz) > 0.95);
    if (free(x, z)) return { x, z };
    const toMe = Math.atan2(me().x - x, me().z - z);
    for (const r of [1.3, 2.4]) for (let k = 0; k < 8; k++) {
      // (round from beside the first, across the player's line of sight, so the newcomer stands next to him, not behind)
      const a = toMe + Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 4);
      const qx = x + Math.sin(a) * r, qz = z + Math.cos(a) * r;
      if (free(qx, qz) && reach.clear(qx, qz)) return { x: qx, z: qz };
    }
    return { x, z };
  }
  // what a person stood on the street has with them (npc-dress.js) and where they go: a lanyard, a chair they push, a
  // walk (from where they stand, in the player's frame: fwd along his heading, right toward the kerb) with their walk
  // clip, then idle; the chair stays where they leave it until the mission ends
  function npcDress(fig, who, d, x0, z0) {
    if (d.lanyard) { try { lanyardOn(fig); (M.props ||= []).push({ removeFromParent: () => lanyardOff(fig) }); } catch (err) { console.warn('[storyrun] lanyard', err); } }
    let chair = null;
    if (d.push === 'chair') { chair = chairProp(); app.scene.add(chair); (M.props ||= []).push(chair); }
    let walk = null;
    if (d.walk) {
      // (from where they stand, in the player's frame: fwd along his heading, right toward the kerb)
      const e = cm.getActiveEntity(), h = e.heading, r = d.walk.right || 0, f = d.walk.fwd || 0;
      let tx = x0 - Math.cos(h) * r + Math.sin(h) * f, tz = z0 + Math.sin(h) * r + Math.cos(h) * f;
      // (never into a building: the walk stops short where the way is blocked)
      for (let k = 1; k >= 0.2; k -= 0.1) { const qx = x0 + (tx - x0) * k, qz = z0 + (tz - z0) * k; if (reach.clear(qx, qz)) { tx = qx; tz = qz; break; } }
      walk = { x0, z0, tx, tz, t0: now() + (d.walk.after || 0) * 1000, dur: Math.max(1, d.walk.secs || 8) * 1000, started: false };
      fig.heading = Math.atan2(tx - x0, tz - z0); fig.root.rotation.y = fig.heading;
    }
    // (the chair 0.62 m ahead of him, its back's rail in his hands: at 0.78 his hands never reached it, 19 Nov, 'a man
    // walking near a chair'; his hands on it while it rolls, and a second after he stops, then let go)
    const placeChair = () => { if (!chair) return; const h = fig.heading, cx = fig.root.position.x + Math.sin(h) * 0.62, cz = fig.root.position.z + Math.cos(h) * 0.62; chair.position.set(cx, cm.getGroundHeight(cx, cz, 'person'), cz); chair.rotation.y = h; };
    placeChair();
    let hold = chair ? 1 : 0, let0 = 0;
    fig.post = (dt) => {
      if (walk) {
        const tt = now(); if (tt < walk.t0) { placeChair(); pushHands(fig, chair, armTo, hold); return; }
        // (cross-faded into the walk, at its pace on their legs: the planted foot stays put, wagmi/retarget.js gaitPace)
        if (!walk.started) { walk.started = true; const a = fig.play ? fig.play('walk', true, 0.3) : playClip(fig, 'walk'); a?.setEffectiveTimeScale?.(gaitPace('walk', Math.hypot(walk.tx - walk.x0, walk.tz - walk.z0) / (walk.dur / 1000), fig.legRatio)); }
        const u = Math.min(1, (tt - walk.t0) / walk.dur), x = walk.x0 + (walk.tx - walk.x0) * u, z = walk.z0 + (walk.tz - walk.z0) * u;
        fig.root.position.set(x, cm.getGroundHeight(x, z, 'person'), z);
        if (u >= 1) { walk = null; if (fig.play) fig.play('idle', true, 0.35); else playClip(fig, 'idle'); let0 = now() + 1000; }
      }
      placeChair();
      if (chair) { if (!walk && let0 && now() > let0) hold = Math.max(0, hold - (dt || 0.016) / 0.5); pushHands(fig, chair, armTo, hold); }
    };
    fig.npcPost = fig.post;
  }

  // the cutscene camera: a point is 'player' (his head), '@place', or { rel: 'player' | <cast name>, right, up, fwd }
  const _v = new THREE.Vector3();
  // the hero's head on foot: his body's own head bone, wherever his pose puts it (standing, crouched, kneeling, down),
  // as a cast body's head is its bone (cast.js head). Colter Land's RD-2, 18 Nov: the close-up on Jack's 'Shake on
  // this' looked at a head 1.55 m up, a fixed standing height, and Jack's head is at 1.79 m: his shirt filled the frame,
  // his head cut off. Null in a car or on a horse, or with no bone found near him (the fixed height then, as before)
  let heroBone = null, heroBoneOf = null;
  const _osv = new THREE.Vector3();
  const isHeadBone = (o) => o.isBone && /^(mixamorig:?)?head$/i.test(o.name);
  function heroHead() {
    if (inCar()) return null;
    const e = cm.getActiveEntity(), m = e?.mesh || e?.model; if (!m) return null;
    let ok = heroBone && heroBoneOf === m; for (let o = heroBone; ok && o && o !== m; o = o.parent) if (!o.parent) ok = false;
    if (!ok) { heroBone = null; heroBoneOf = m; m.traverse((o) => { if (!heroBone && isHeadBone(o)) heroBone = o; }); }
    if (!heroBone) return null;
    const v = heroBone.getWorldPosition(new THREE.Vector3()), up = v.y - e.position.y;
    if (!(up > 0.1 && up < 2.4) || Math.hypot(v.x - e.position.x, v.z - e.position.z) > 2) return null;
    return v;
  }
  // a city's named camera points (GameMog's CAM_POINTS, storykit/cities/sf/city.js camPoint, the same frame as this SF):
  // the Bay Bridge's west span, worked out from the bridge as drawn ('bridge:bay'), and the Golden Gate's ('gg-*', Hotel
  // Week's opening: the bridge out of the morning fog). Null for a name it does not know
  const camNamed = new Map();
  function namedCam(name) {
    if (camNamed.has(name)) return camNamed.get(name);
    const box = (n) => { let g = null; app.scene.traverse((o) => { if (!g && o.name === n) g = o; }); return g ? new THREE.Box3().setFromObject(g) : null; };
    let q = null;
    if (/^bridge-|^bay-/.test(name)) {
      const b = box('bridge:bay'), ux = 0.87, uz = -0.5, x0 = 900, z0 = 200, c = b ? b.getCenter(new THREE.Vector3()) : { x: x0 + ux * 1600, z: z0 + uz * 1600 };
      const mid = (k) => [x0 + (c.x - x0) * k, 70, z0 + (c.z - z0) * k];
      q = { 'bridge-west-span': [1420, 11, 120], 'bridge-from-rincon': [760, 95, 330], 'bridge-deck-far': [1500, 6, -320], 'bridge-mid': mid(0.45), 'bridge-near': mid(0.15), 'bay-east': [x0 + ux * 5000, 30, z0 + uz * 5000 + 800] }[name] || null;
    } else if (/^gg-/.test(name)) {
      const b = box('bridge:golden-gate'); if (b) { const c = b.getCenter(new THREE.Vector3()), top = b.max.y;
        q = { 'gg-mid': [c.x, top * 0.55, c.z], 'gg-south-tower': [c.x, top * 0.7, c.z + (b.max.z - c.z) * 0.6], 'gg-aerial': [c.x + 700, top + 60, b.max.z + 900], 'gg-aerial-to': [c.x + 420, top + 25, b.max.z + 420], 'gg-north': [c.x, top * 0.5, b.min.z] }[name] || null; }
    }
    if (q) camNamed.set(name, q);
    return q;
  }
  // (a body that is in the street scene: not one the cast keeps hidden under the street (prewarm(), sets.js pool(): 60 m
  // down, every one on the same spot) nor one a set has (its own scene). A street lens on such a body sat under the city
  // at the water with the kept bodies' heads in one another, 1 Dec; it frames the hero instead)
  function onStreet(fig) {
    if (!fig || !fig.root) return fig;
    try {
      if (setRun?.active) return fig;
      let p = fig.root; while (p.parent) p = p.parent; if (p !== app.scene) return null;
      const w = fig.root.getWorldPosition(_osv), g = cm.getGroundHeight(w.x, w.z, 'person');
      if (Number.isFinite(g) && w.y < g - 5) return null;
    } catch {}
    return fig;
  }
  function camPt(ref, fallbackUp = 1.5) {
    // (a shot in a set: its own room's points, sets.js)
    if (setRun?.active) return setRun.point(ref, fallbackUp);
    // (a point the runner works out itself: a boss's wake beat)
    if (Array.isArray(ref) && ref.length === 3) return ref;
    // (a point by the scene's house front (FRONTS: its marks, out toward the street, along it, up): Mission 02's doorstep,
    // whose door stands back in the entry's arch, where a lens worked out from the people's heads ended in its walls)
    if (ref && typeof ref === 'object' && ref.front && M?.front?.pl) { const F = M.front, b = F.pl[ref.front]; if (b) { const o = ref.out || 0, al = ref.along || 0; return [b[0] + F.out.x * o + F.ax.x * al, b[1] + (ref.up || 0), b[2] + F.out.z * o + F.ax.z * al]; } }
    // (a point in a kerb scene's frame, kerbStage: { kerb: [along, out, up] }, along the kerb from his car's middle, out
    // from the kerb line onto the pavement (negative: into the road), up over the ground there)
    if (ref && typeof ref === 'object' && Array.isArray(ref.kerb) && M?.kerbF) { const [al, o, u] = ref.kerb, q = M.kerbF.at(+al || 0, +o || 0); return [q.x, cm.getGroundHeight(q.x, q.z, 'person') + (+u || 0), q.z]; }
    // (a point on one of the story's props or on a flotilla: storyprops.js)
    if (sprops.has(ref)) { const q = sprops.point(ref); if (q) return q; }
    const e = cm.getActiveEntity(), hh = !ref || ref === 'player' || (typeof ref === 'object' && ref.rel === 'player') ? heroHead() : null;
    if (!ref || ref === 'player') return hh ? [hh.x, hh.y, hh.z] : [e.position.x, e.position.y + (inCar() ? (car.kind === 'horse' ? 2.55 : 1.2) : 1.55), e.position.z];
    if (typeof ref === 'string' && !ref.startsWith('@')) { const q = namedCam(ref); if (q) return q; }
    if (typeof ref === 'string' && ref.startsWith('@')) { const p = places.at(ref); if (p) return [p.cx ?? p.x, cm.getGroundHeight(p.cx ?? p.x, p.cz ?? p.z, 'person') + fallbackUp, p.cz ?? p.z]; }
    if (typeof ref === 'object' && ref.rel) {
      const fig = ref.rel !== 'player' ? onStreet(cast.get(castName(ref.rel))) : null;
      const base = fig ? fig.head(_v) : hh ? _v.copy(hh) : _v.set(e.position.x, e.position.y + (inCar() ? (car.kind === 'horse' ? 2.55 : 1.2) : 1.55), e.position.z);
      const h = fig ? fig.heading : e.heading, f = ref.fwd || 0, r = ref.right || 0;
      return [base.x + Math.sin(h) * f - Math.cos(h) * r, base.y + (ref.up || 0), base.z + Math.cos(h) * f + Math.sin(h) * r];
    }
    return [e.position.x, e.position.y + 1.5, e.position.z];
  }
  // (a frame's people, action.js frame(): a head on the street, [x, y, z] with its heading h; the hero's 'player')
  function headOf(ref) {
    const e = cm.getActiveEntity();
    // (down: the head under DOWN m from the feet, crouched, kneeling or on the ground: action.js frames it from above)
    if (isHeroRef(ref)) {
      const hh = heroHead(), o = hh ? [hh.x, hh.y, hh.z] : [e.position.x, e.position.y + (inCar() ? (car.kind === 'horse' ? 2.55 : 1.2) : 1.55), e.position.z];
      o.h = e.heading; o.car = inCar() && car.kind !== 'horse'; o.down = !!hh && hh.y - e.position.y < DOWN;
      if (hh && heroBone) { if (heroRig.of !== heroBoneOf) { heroRig.of = heroBoneOf; heroRig._fok = null; } faceOfBone(o, heroBone, e.heading, heroRig); } return o;
    }
    const fig = onStreet(cast.get(castName(ref))); if (!fig || !fig.head) return null;
    const v = fig.head(new THREE.Vector3()), o = [v.x, v.y, v.z]; o.h = fig.heading || 0; o.down = !!fig.root && v.y - fig.root.position.y < DOWN;
    if (fig.bones?.head) faceOfBone(o, fig.bones.head, fig.root?.rotation.y ?? o.h, fig);
    // (a body the cutscene turns to look at someone (cast.js gazeStep): its face where the turn puts it, the gaze's
    // way and the world's up, not where its clip has it this moment: the turn eases in over the shot's first half
    // second, and the cut to a speaker is chosen as their line starts. RD-2's Mercer on the ground, 18 Nov: his fall's
    // head bone pointed 80 degrees off the way his face came round to Jack, and the cut saw it side on)
    if (o.face && fig.gaze && !fig.noGaze && fig._gok !== false && fig.root) {
      let g = null; try { g = fig.gaze(); } catch { g = null; }
      if (g) {
        const [yaw, pitch] = gazeAim({ x: o[0], y: o[1], z: o[2] }, g, fig.root.rotation.y), d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
        const u = [-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]], un = Math.hypot(u[0], u[1], u[2]) || 1;
        o.face = d; o.up = [u[0] / un, u[1] / un, u[2] / un]; o.gaze = true;
      }
    }
    return o;
  }
  // the way the face itself points, o.face [x, y, z], and its crown's way, o.up: the head bone's +Z and +Y in the world
  // (Dan's rig, every forged body's: cast.js gazeStep turns the same axes), its pitch, its turn toward who they talk to
  // and a body down on the ground's head included (action.js faceFwd, readable, speakerLens). Trusted once the rig is
  // seen to be that make, standing: its head's +Z ahead of the body and its +Y up (rig._fok); a standing head turned
  // further round from its body than a neck goes (110 degrees) is a pose's bone pointing anywhere, and not trusted
  // (OF-2's Tessa, 18 Nov: her idle's hand at her hat brim); with none, faceDir works from the heading as before
  const heroRig = {}, _fq = new THREE.Quaternion(), _fz = new THREE.Vector3(), _fy = new THREE.Vector3();
  function faceOfBone(o, b, h, rig) {
    b.getWorldQuaternion(_fq);
    const z = _fz.set(0, 0, 1).applyQuaternion(_fq), y = _fy.set(0, 1, 0).applyQuaternion(_fq), fl = Math.hypot(z.x, z.z);
    const ahead = fl > 1e-6 ? (z.x * Math.sin(h) + z.z * Math.cos(h)) / fl : 0;
    if (rig._fok == null && !o.down) rig._fok = fl > 0.5 && ahead > 0.2 && y.y > 0.5;
    if (!rig._fok) return;
    if (!o.down && fl > 0.3 && ahead < Math.cos((110 * Math.PI) / 180)) return;
    o.face = [z.x, z.y, z.z]; o.up = [y.x, y.y, y.z];
  }
  const DOWN = 1.1;
  const isHeroRef = (ref) => !ref || ref === 'player' || cast.isHero?.(castName(ref)) || castName(ref) === heroName;
  // the cutscene's key light on the face it looks at, placed as Mog City's night scene places it (m2-scenes.js
  // burnerMeet's keyL: loc(0.8, 0.5, 1.9), 1.9 m out in front of the face, 0.8 m to one side, 0.5 m up, 2.6): from the
  // camera's side of the face but off its axis, so the face is modelled, not flattened. (VR, 5 Nov: it was put between
  // the lens and the face, 0.5 m from a close-up's face and straight on: seven times the light, a flat pale mask.) In
  // the scene from the start at 0 (no material rebuilt when a cutscene starts), up only while a cutscene runs
  const keyL = new THREE.PointLight('#FFE6CC', 0, 4.5, 2); app.scene.add(keyL);
  // (C3.4, the owner's bar (an R2 frame at dusk: neon over a wet street, the subject readable): a shot's neon, a coloured
  // practical behind its subject and to one side, a sign's rim on the hair and the shoulder. Only in a world that has one
  // (one light more for every lit material), put in the scene from the start at 0 like the key)
  const rimL = (def0.missions || []).some((m) => (m?.steps || []).some((st) => (st?.shots || []).some((x) => x?.neon))) ? new THREE.PointLight('#FF3FD0', 0, 3.5, 2) : null;
  if (rimL) app.scene.add(rimL);
  function neonLight(p, l, ne) {
    if (!rimL) return; if (!ne) { rimL.intensity = 0; return; }
    const dx = l[0] - p[0], dz = l[2] - p[2], h = Math.hypot(dx, dz) || 1, fx = dx / h, fz = dz / h, sd = ne.side ?? 0.8;
    rimL.position.set(l[0] + fx * 1.1 - fz * sd, l[1] + (ne.up ?? 0.45), l[2] + fz * 1.1 + fx * sd);
    rimL.color.set(ne.color || '#FF3FD0'); rimL.intensity = ne.k ?? 5; rimL.distance = ne.dist ?? 3.5; // (up/dist: kept high and short, so it rims her and leaves no pool on the pavement)
  }
  const keyOff = () => { keyL.intensity = 0; if (rimL) rimL.intensity = 0; W.hwShotStance = null; W.hwShotChin = null; };
  // (a close-up, the lens within CLOSE m of what it looks at: the city's screen-space reflections off for the shot. The
  // glass behind a face, a bus's windows, a shop front, would 'reflect' the face itself from the screen, stretched
  // and striped: VR, 5 Nov, 'a ghost in the bus window'. The reflection's strength is a uniform: nothing is rebuilt)
  const CLOSE = 3.5, ssrOf = () => app.postFX?.ssrPass || null;
  // (a shot's warm: true, a scene's tender moment: the key a low sun's amber, stronger, and kept on the people in a
  // wider shot too)
  function keyLight(p, l, warm = false) {
    const dx = p[0] - l[0], dz = p[2] - l[2], dy = p[1] - l[1], n = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz) || 1;
    const fx = dx / h, fz = dz / h, out = Math.min(1.9, n * 0.9);
    keyL.position.set(l[0] + fx * out - fz * 0.8, l[1] + 0.5, l[2] + fz * out + fx * 0.8);
    // (at night a lamp, a doorway, headlights: the face's key is warmer and stronger, and a wide shot keeps a softer
    // practical on its people, 2 m out, so the cast reads on a night street)
    const nt = W.storyrun?.nightLit?.night?.() || 0;
    keyL.color.set(nt > 0.5 ? '#FFD9AE' : '#FFE6CC'); keyL.distance = n < 6 ? 4.5 : 9;
    keyL.intensity = n < 6 ? 2.6 * (1 + 0.9 * nt) : 3.2 * nt;
    if (warm) { keyL.color.set('#FFB27A'); keyL.intensity = n < 6 ? 3.4 * (1 + 0.6 * nt) : 7; keyL.distance = n < 6 ? 5 : 11; }
    // (a world's cutscene grade (cinegrade.js W.cineStreet): the face's key stronger, so it reads through the grade; the
    // rim is the people's own (charlight.js, W.cineRig), never a light on the street behind them)
    if (W.cineStreet) keyL.intensity *= W.cineStreet.key;
    return n;
  }
  // (opening: the world's opening (opening()), its shots' place card, title and name cards played as Mog City's opening
  // plays them; never on a mission's cutscene)
  // a cutscene staged in a set (sets.js: Mr. Big's study's way, a room of its own drawn in place of the city's frame),
  // made the first time a world asks for one; on the street, the traffic is held clear round the hero for it (nobody
  // is driven through), and let go after
  let setRun = null;
  const setsOf = () => setRun || (W.storySets = setRun = createSets(W, { cast, castName, heroName, idleOf: (n) => world.castOf(n)?.idle || null, shouldersOf: (n) => world.castOf(n)?.shoulders || null, talkOf: (n) => world.castOf(n)?.talk ?? null }));
  W.hwInSet = () => !!setRun?.drawing; W.hwSetDebug = () => setRun?.debug || null; W.hwSetScene = () => setRun?.scene || null; W.hwSetFrame = (f) => setRun?.frame?.(f); W.hwSetIds = () => ({ ids: setRun?.ids || null, feeding: setRun?.feeding }); W.hwFeedRT = () => setRun?.feedRT?.() || null;
  // (a point where a lens is worked out, for a playtest's probe: a head in the set or on the street, hw-beats.mjs --probe)
  W.hwPoint = (ref) => { try { return camPt(ref); } catch { return null; } };
  // (round 2: no street or ride lens within the near plane + HEAD_ROOM of a shown head, the cast's and the hero's own:
  // cine.js applies it to every director lens, last; lensguard.js headRoom)
  // (it is checked again as the frame is drawn (the scene's onBeforeRender: every matrix final, before the frustum is
  // worked out): a ride's lens is set before the car takes this frame's step and is carried on by the car's last one
  // (robotaxi.js), so at the director's apply the seats' heads were still a step behind; at 13 mph the lens had stood
  // 0.45 m from the faces with the guard reading 0.62)
  { const heads = [], _hv = new THREE.Vector3(), _fw = new THREE.Vector3(), _lk = new THREE.Vector3(); let lensT = -1e9;
    const gather = () => {
      heads.length = 0; try { cast.heads?.(heads); } catch {}
      const Q = W.dan, hb = Q?.bones?.head;
      if (hb) { let vis = true; for (let o = Q.body; o; o = o.parent) if (o.visible === false) { vis = false; break; } if (vis) { hb.getWorldPosition(_hv); heads.push([_hv.x, _hv.y + 0.06, _hv.z]); } }
      return heads.length;
    };
    // (?lensnear=0: the guard off, for a before shot)
    const LENSBODY = /[?&]lensbody=1\b/.test(globalThis.location?.search || '');
    if (!/[?&]lensnear=0\b/.test(globalThis.location?.search || '')) {
      W.lensNear = (P, L, near) => { lensT = performance.now(); return gather() ? headRoom(P, L, heads, near) : 0; };
      const sc = app.scene, prev = sc.onBeforeRender, cam0 = app.cameraSystem?.camera;
      sc.onBeforeRender = function (r, s2, cam, rt) {
        if (prev) prev.call(this, r, s2, cam, rt);
        // (C3.1: a street cutscene's lens is guarded every frame it is drawn, the director's own call or not: M11 'rain1'
        // and M13 'knees' were placed without one and kept the back of a head and the inside of a body)
        // (C3.1: lensguard.js bodyRoom, opt-in with ?lensbody=1 until it is verified beat by beat: in a first play it slid
        // M11 'rain1' onto the next head instead of clear of it. Off, the frame is guarded as in C3)
        const cut = LENSBODY && !!W.cutscene && !setRun?.active && !W.crash?.director?.shot;
        if (cam !== cam0 || (!cut && performance.now() - lensT > 250) || !gather()) return;
        cam.getWorldDirection(_fw); _lk.copy(cam.position).addScaledVector(_fw, lookD());
        // (C3.1: out of a body, round a head in the way, back from a face too close, the crown in: lensguard.js bodyRoom;
        // only in a cutscene's street shot (not the chase or the player's own camera))
        let moved = false;
        if (cut) { const was = cam.position.clone(), L0 = _lk.clone(); const did = bodyRoom(cam.position, _lk, heads, { fov: cam.fov }); if (did) { moved = true; cam.lookAt(_lk); W.lensBody = { did, at: performance.now(), moved: +was.distanceTo(cam.position).toFixed(2), tilt: +(_lk.y - L0.y).toFixed(2) }; (W.lensBodyLog ||= []).push({ did, t: Math.round(performance.now()) }); if (W.lensBodyLog.length > 60) W.lensBodyLog.shift(); } }
        if (headRoom(cam.position, _lk, heads, cam.near) > 0) moved = true;
        if (moved) cam.updateMatrixWorld(true);
      };
      // (how far ahead the lens looks: to the nearest head near its line, else 4 m)
      const lookD = () => { const P = cam0.position; let best = 4; for (const h of heads) { const dx = h[0] - P.x, dy = h[1] - P.y, dz = h[2] - P.z, b = dx * _fw.x + dy * _fw.y + dz * _fw.z; if (b > 0.3 && b < best + 6) { const off = Math.hypot(dx - _fw.x * b, dy - _fw.y * b, dz - _fw.z * b); if (off < 0.5) best = Math.max(best, b); } } return best; };
    } }
  // the cars a shot's lens must not be inside or look through: his own (unless he is out of it and it is put away), and
  // the story's parked ones, each a box in its own frame (shotcam.js carSight)
  function carBoxes() {
    const out = [];
    try {
      const e = cm.entities?.car, b = car.body || {};
      if (e?.mesh?.visible !== false && car.kind !== 'horse') out.push({ x: car.position.x, z: car.position.z, h: car.heading, hx: b.hx || 1.0, z0: b.z0 ?? -2.3, z1: b.z1 ?? 2.4, y0: car.position.y - 0.1, y1: car.position.y + 1.55 });
      for (const c of M?.parked?.values() || []) {
        const o = c.obj; if (!o || o.visible === false) continue;
        const bb = new THREE.Box3().setFromObject(o), h = o.rotation.y, s = Math.sin(h), cc = Math.cos(h);
        // (its half sizes in its own frame, from the world box: near enough for a car turned any way)
        const sx = (bb.max.x - bb.min.x) / 2, sz = (bb.max.z - bb.min.z) / 2, al = Math.abs(s) > Math.abs(cc) ? sx : sz, ac = Math.abs(s) > Math.abs(cc) ? sz : sx;
        out.push({ x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, h, hx: ac, z0: -al, z1: al, y0: bb.min.y, y1: bb.max.y });
      }
    } catch (err) { console.warn('[storyrun] car boxes', err); }
    return out;
  }
  // the people near a shot's look point, each a standing box (0.3 m round, 1.9 m tall): the story's cast on the street
  // and the hero on foot
  function peopleBoxes(L) {
    const out = [], add = (x, y, z) => { if (Math.hypot(x - L[0], z - L[2]) < 14) out.push({ person: true, x, z, h: 0, hx: 0.26, z0: -0.26, z1: 0.26, y0: y, y1: y + 1.9 }); };
    try {
      for (const n of cast.live || []) { const f = cast.get(n); const r = f?.root; if (!r || r.visible === false || !r.parent || r.parent !== app.scene) continue; add(r.position.x, r.position.y, r.position.z); }
      if (!inCar()) { const e = cm.getActiveEntity(); add(e.position.x, e.position.y, e.position.z); }
    } catch (err) { console.warn('[storyrun] people boxes', err); }
    // (the face's own body left out: the box nearest under it)
    let k = -1, best = 0.6; out.forEach((B, i) => { const d = Math.hypot(B.x - L[0], B.z - L[2]); if (d < best) { best = d; k = i; } });
    if (k >= 0) out.splice(k, 1);
    return out;
  }
  function holdStreet() {
    const e = cm.getActiveEntity(), x = e.position.x, z = e.position.z;
    try { app.trafficSystem.hold?.([{ minX: x - 45, maxX: x + 45, minZ: z - 45, maxZ: z + 45 }]); } catch {}
    return () => { try { app.trafficSystem.hold?.([]); } catch {} };
  }
  // (a cutscene on the street on foot: the hero and whoever stands with him are walked up onto the pavement first, the
  // same step for all of them so they keep their places to each other, each then onto the kerb's paving if still off
  // it; the road's own sidewalk map: road-network.js onSidewalk)
  // (C4.1: the paving nearest a point, off every roadway: the opening's people stood at a place (a street key's point is
  // the middle of its road: Doug stood in Hyde Street's lane at the owner's first look of the game))
  // (the way to the nearest roadway from a point: the bearing, of 32, whose first step on a road's lanes is the shortest)
  function roadNear(x, z) {
    const net = app.trafficSystem?.network; if (!net?.edges) return null;
    const onRoad = (px, pz) => { for (const e of net.edges) { if (!e.len) continue; const qx = px - e.sx, qz = pz - e.sz, al = qx * e.dx + qz * e.dz; if (al < -2 || al > e.len + 2) continue; if (Math.abs(qx * e.rx + qz * e.rz) < (e.half || 4)) return true; } return false; };
    let best = null;
    for (let k = 0; k < 32; k++) { const h = (k * PI) / 16; for (let r = 1; r <= 12; r += 0.5) if (onRoad(x + Math.sin(h) * r, z + Math.cos(h) * r)) { if (!best || r < best.d) best = { h, d: r }; break; } }
    return best && { x: x + Math.sin(best.h) * best.d, z: z + Math.cos(best.h) * best.d, d: best.d };
  }
  function paveNear(x, z) {
    const net = app.trafficSystem?.network; if (!net?.edges) return null;
    const onRoad = (px, pz) => { for (const e of net.edges || []) { if (!e.len) continue; const qx = px - e.sx, qz = pz - e.sz, al = qx * e.dx + qz * e.dz; if (al < -12 || al > e.len + 12) continue; if (Math.abs(qx * e.rx + qz * e.rz) < (e.half || 4) + 0.9) return true; } return false; };
    const on = (px, pz) => { try { return !onRoad(px, pz) && (!!net.onSidewalk?.(px, pz) || !!net.walkable?.(px - 0.35, px + 0.35, pz - 0.35, pz + 0.35)) && reach.clear(px, pz); } catch { return false; } };
    if (on(x, z)) return [x, z];
    for (let r = 0.5; r <= 22; r += 0.5) for (let a = 0; a < 24; a++) { const q = (a * PI) / 12, px = x + Math.cos(q) * r, pz = z + Math.sin(q) * r; if (on(px, pz)) return [px, pz]; }
    return null;
  }
  function toPavement() {
    const net = app.trafficSystem?.network; if (!net?.onSidewalk || inCar()) return;
    // (on the paving: off every roadway, curb to curb, past the ends of its block into the crossing too, and on the
    // map's sidewalk where it has one)
    const onRoad = (x, z) => { for (const e of net.edges || []) { if (!e.len) continue; const qx = x - e.sx, qz = z - e.sz, al = qx * e.dx + qz * e.dz; if (al < -12 || al > e.len + 12) continue; if (Math.abs(qx * e.rx + qz * e.rz) < (e.half || 4) + 0.6) return true; } return false; };
    const on = (x, z) => { try { return !onRoad(x, z) && (!!net.onSidewalk?.(x, z) || !!net.walkable?.(x - 0.35, x + 0.35, z - 0.35, z + 0.35)); } catch { return true; } };
    const near = (x, z) => { if (on(x, z)) return [x, z]; for (let r = 0.5; r <= 22; r += 0.5) for (let a = 0; a < 24; a++) { const q = (a * PI) / 12, px = x + Math.cos(q) * r, pz = z + Math.sin(q) * r; if (on(px, pz)) return [px, pz]; } return null; };
    const hx = P.position.x, hz = P.position.z, hp = near(hx, hz); if (!hp) { console.warn('[storyrun] pavement: none within 22 m of', Math.round(hx), Math.round(hz)); return; }
    let dx = hp[0] - hx, dz = hp[1] - hz;
    if (dx || dz) { const n = Math.hypot(dx, dz), ex = hp[0] + (dx / n) * 1.0, ez = hp[1] + (dz / n) * 1.0; if (on(ex, ez)) { hp[0] = ex; hp[1] = ez; } dx = hp[0] - hx; dz = hp[1] - hz; putAt(W, { dan: [hp[0], hp[1], P.heading] }); }
    // (C4.1: each one kept apart from those already moved and from him: two snapped to the same nearest paving stood
    // one inside the other (M06's debut, Kessler inside Jenna for the whole scene, "Hi, Jay." a coat round two bodies))
    const placed = [hp];
    const free = (x, z) => placed.every((p) => Math.hypot(p[0] - x, p[1] - z) > 0.95);
    for (const n of M?.npcs || []) {
      const f = cast.get(n); if (!f || !f.root.visible) continue;
      let q = near(f.root.position.x + dx, f.root.position.z + dz); if (!q) continue;
      if (!free(q[0], q[1])) {
        const toMe = Math.atan2(hp[0] - q[0], hp[1] - q[1]);
        found: for (const r of [1.1, 1.8, 2.6]) for (let k = 0; k < 8; k++) { const a = toMe + PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (PI / 4), px = q[0] + Math.sin(a) * r, pz = q[1] + Math.cos(a) * r; if (on(px, pz) && free(px, pz)) { q = [px, pz]; break found; } }
      }
      placed.push(q);
      f.at(q[0], q[1], Math.atan2(hp[0] - q[0], hp[1] - q[1]));
    }
    app.cameraSystem.resetForTeleport?.();
  }
  // a street cutscene's people moved by its shots (`act` on a shot, as a set's: [{ who, walk: { to, secs, after, clip },
  // face, hug }]): `walk.to` a point as a camera's ({ rel: 'player' | <who>, fwd, right }), walked or run there over
  // `secs` (clip 'run' | 'walk'), then stood; `hug: 'player' | <who>` their arms round that one's upper back (a two-bone
  // reach on the clip, every frame after it, as sets.js hugs), `hug: null` lets go; `face` turns them to someone.
  // The people stay as they are left until the step's cutscene ends (cast.hide at the mission's end lets them go).
  const MH_ARM = ['upperarm01_', 'lowerarm01_', 'wrist_'];
  const _h1 = new THREE.Vector3(), _h2 = new THREE.Vector3(), _h3 = new THREE.Vector3(), _hf = new THREE.Vector3(), _hr = new THREE.Vector3();
  const _hq = new THREE.Vector3(), _hq2 = new THREE.Vector3(), _hg = new THREE.Quaternion();
  // (a hand resting on someone: the fingers together and gently curled, palm to them: each finger's bones eased to the
  // rig's own rest (MakeHuman's relaxed hand, the same on every cast body: one rig), then a little more about each
  // finger's hinge (wagmi/horse/rider.js's), the middle joint most)
  const REST = { 2: [[0.17, 0.08, 0.1], [0.11, 0.15, 0.14], [0.06, 0.09, 0.08]], 3: [[0.08, 0.1, 0.15], [0.12, 0.15, 0.19], [0.07, 0.08, 0.12]],
    4: [[0.04, 0.12, 0.2], [0.12, 0.14, 0.24], [0.06, 0.07, 0.15]], 5: [[0, 0.12, 0.21], [0.11, 0.11, 0.28], [0.07, 0.06, 0.17]] };
  const HINGE = { 2: [0.45, 0.66, 0.6], 3: [0.43, 0.56, 0.71], 4: [0.39, 0.46, 0.8], 5: [0.35, 0.35, 0.87] }, SOFT = [0.18, 0.3, 0.2];
  const _hr0 = new THREE.Quaternion(), _hq3 = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hqa = new THREE.Quaternion(), _hqb = new THREE.Quaternion(), _hqw = new THREE.Quaternion();
  // the hand turned to a frame: its fingers along `fin`, its palm facing -`out` (toward the one held); w blends
  const BLADE_DEPTH = 0.05;
  function squareHand(B, side, fin, out, w) {
    const wr = B['wrist_' + side], m = B['finger3-1_' + side], m3 = B['finger3-3_' + side]; if (!wr || !m || !m3 || w < 0.01) return;
    // (the palm's side read off the hand itself: the way its fingers curl, from the knuckle line to the fingertip's bone)
    const p0 = wr.getWorldPosition(new THREE.Vector3()), pm = m.getWorldPosition(new THREE.Vector3()), f0 = pm.clone().sub(p0).normalize();
    const n0 = m3.getWorldPosition(new THREE.Vector3()).sub(pm).normalize(); n0.addScaledVector(f0, -n0.dot(f0)); if (n0.lengthSq() < 1e-6) return; n0.normalize();
    // (the wanted: fingers along fin, the palm toward the one held (-out), pressed to them)
    const f1 = fin.clone().normalize(), n1 = out.clone().multiplyScalar(-1); n1.addScaledVector(f1, -n1.dot(f1)).normalize();
    _hqa.setFromRotationMatrix(_hm.makeBasis(f0, n0, new THREE.Vector3().crossVectors(f0, n0))); _hqb.setFromRotationMatrix(_hm.makeBasis(f1, n1, new THREE.Vector3().crossVectors(f1, n1)));
    const turn = _hqb.multiply(_hqa.invert()); if (w < 0.999) turn.slerpQuaternions(new THREE.Quaternion(), turn.clone(), w);
    wr.getWorldQuaternion(_hqw); const q2 = turn.clone().multiply(_hqw); wr.parent.getWorldQuaternion(_hqw); wr.quaternion.copy(_hqw.invert().multiply(q2)); wr.updateMatrixWorld(true);
    // (most of that roll taken by the forearm's twist bone, as the rider's hands: no wrung wrist)
    const tw = B['lowerarm02_' + side];
    if (tw && wr.parent === tw) { const dd = wr.position.clone().normalize(), qq = wr.quaternion, s2 = dd.x * qq.x + dd.y * qq.y + dd.z * qq.z;
      const part = new THREE.Quaternion().slerp(new THREE.Quaternion(dd.x * s2, dd.y * s2, dd.z * s2, qq.w).normalize(), 0.6); tw.quaternion.multiply(part); wr.quaternion.premultiply(part.invert()); tw.updateMatrixWorld(true); }
  }

  // (a hand laid flat on someone's back: the fingers together and nearly straight, a quarter to three fifths of the relaxed
  // hand's own curl (the index straightest, the little finger most bent), so each finger follows the back's curve)
  const _hid = new THREE.Quaternion(), FLAT = { 2: 0.25, 3: 0.35, 4: 0.48, 5: 0.6 };
  function flatHand(B, side, w) {
    for (const n of [2, 3, 4, 5]) REST[n].forEach(([qx, qy, qz], j) => { const b = B[`finger${n}-${j + 1}_${side}`]; if (!b) return;
      _hr0.set(qx, side === 'R' ? qy : -qy, side === 'R' ? qz : -qz, 1).normalize(); _hg.slerpQuaternions(_hid, _hr0, FLAT[n] * (j === 1 ? 1.25 : 1)); b.quaternion.slerp(_hg, w); });
  }
  function softHand(B, side, w) {
    for (const n of [2, 3, 4, 5]) { const [x, y, z] = HINGE[n], ax = (side === 'R' ? _hq.set(x, y, z) : _hq.set(x, -y, -z)).normalize();
      SOFT.forEach((a, j) => { const b = B[`finger${n}-${j + 1}_${side}`]; if (!b) return; const [qx, qy, qz] = REST[n][j];
        _hr0.set(qx, side === 'R' ? qy : -qy, side === 'R' ? qz : -qz, 1).normalize(); _hg.setFromAxisAngle(ax, a).multiply(_hr0); b.quaternion.slerp(_hg, w); }); }
  }
  const bonesOf = (who) => (who === 'player' || who === heroName ? W.dan?.bones : cast.get(castName(who))?.bones) || null;
  const rootOf = (who) => (who === 'player' || who === heroName ? P.position : cast.get(castName(who))?.root.position) || null;
  // (hug: one name, both arms round that one; or { L: <who>, R: <who> }, an arm round each, as a father holds his wife
  // and his daughter at once. Each arm comes round over half a second from when its own one is first named: t0 per side)
  function hugArms(fig, hug, t0) {
    const B = fig.bones; if (!B) return;
    for (const [side, sg] of [['L', 1], ['R', -1]]) {
      const who = typeof hug === 'string' ? hug : hug?.[side]; if (!who) continue;
      const ob = bonesOf(who); if (!ob) continue;
      const sp = ob.spine03 || ob.spine02 || ob.neck01; if (!sp) continue;
      const ts = typeof t0 === 'number' ? t0 : t0?.[side] ?? now();
      const u = Math.min(1, Math.max(0, (now() - ts) / 550)), k = 0.95 * u * u * (3 - 2 * u);
      let hw = 0.17; if (ob.upperarm01_L && ob.upperarm01_R) { ob.upperarm01_L.getWorldPosition(_h1); ob.upperarm01_R.getWorldPosition(_h2); hw = Math.min(0.24, Math.max(0.1, _h1.distanceTo(_h2) / 2)); }
      sp.getWorldPosition(_h1);
      // (a child's spine bone sits near her back, a grown-up's mid-chest: the hands go to the back's surface either way)
      const orr = rootOf(who), small = !!orr && _h1.y - orr.y < 1.15;
      const dx = _h1.x - fig.root.position.x, dz = _h1.z - fig.root.position.z, n = Math.hypot(dx, dz) || 1;
      _hf.set(dx / n, 0, dz / n); _hr.set(_hf.z, 0, -_hf.x);
      // (someone shorter reaches round lower: the hands under the other's shoulder blades, not above their own head)
      const myTop = (B.neck01 ? B.neck01.getWorldPosition(_h3).y : fig.root.position.y + 1.5);
      if (_h1.y > myTop - 0.12) _h1.y = myTop - 0.12;
      // (an arm round one of two goes round that one's far side: across their back to the shoulder blade away from him)
      // (an arm round one of two: the hand on that one's back by the spine, the arm across their near side)
      // (SF 2040's cast: a forged body's chest is deeper about its spine bone than Dan's: the hands a torso's half-depth
      // behind it (0.95 of the half-shoulder), so the forearm comes round the side to the back, not through the chest)
      const one = typeof hug === 'string', reach = sg * hw * (one ? 0.55 : 0.3), back = small ? hw * 0.12 : hw * (one ? 0.95 : 1.05);
      // (round a child: high across her shoulder blades, just under her neck, the hands on her back where they are seen
      // from behind her, the forearms over her shoulders' backs; not down at her waist, his arms hanging)
      if (small) { const nk = ob.neck01 || ob.neck02; if (nk) { nk.getWorldPosition(_h3); _h1.y = Math.max(_h1.y, _h3.y - 0.13); } }
      const tg = _h2.copy(_h1).addScaledVector(_hf, small ? hw * 0.55 : back).addScaledVector(_hr, small ? sg * hw * 0.5 : reach); tg.y += side === 'L' ? 0.035 : -0.045;
      // (round a child (the owner: 'his hands squarely on her back, placed on her shoulder blades'): each hand flat on the
      // shoulder blade on its own side, found from her own rig: between her upper spine and that shoulder's joint, a little
      // under the joint, on her back's surface; the palm flat on it, the wrist straight, the fingers up and in toward her neck)
      let blade = null;
      if (small) { const us = ob.spine01 || ob.spine02 || ob.spine03; let pick = null, pd = -9;
        for (const s2 of ['L', 'R']) { const ua = ob['upperarm01_' + s2] || ob['shoulder01_' + s2]; if (!ua || !us) continue; ua.getWorldPosition(_hq); us.getWorldPosition(_hq2);
          const bp = _hq2.clone().lerp(_hq, 0.62); bp.y = _hq.y - 0.06; const d = sg * bp.clone().sub(_h1).dot(_hr); if (d > pd) { pd = d; pick = bp; } }
        if (pick) {
          // (her back's surface there: the joints lie mid-depth, her back about 7 cm behind them; the palm's middle on it)
          blade = pick.addScaledVector(_hf, BLADE_DEPTH); const fin = _hq3.copy(_hr).multiplyScalar(-sg * 0.55).add(_hq.set(0, 0.8, 0)).normalize();
          tg.copy(blade).addScaledVector(fin, -0.055); blade.fin = fin.clone(); } }
      // (a shorter arm than the reach round them (a girl round her father): the hold goes down his back toward his waist,
      // where he is narrower, until her arm can get there; not straight out past his side)
      { const ua = B['upperarm01_' + side], la = B['lowerarm01_' + side], wr = B['wrist_' + side];
        if (ua && la && wr && !small) { ua.getWorldPosition(_h3); const L = _h3.distanceTo(la.getWorldPosition(_hq)) + _hq.distanceTo(wr.getWorldPosition(_hq2));
          const y0 = tg.y; for (let i = 0; i < 10 && _h3.distanceTo(tg) > 0.96 * L; i++) { tg.y -= 0.025; tg.addScaledVector(_hf, -0.008); tg.addScaledVector(_hr, -sg * 0.004); }
          // (still out of reach (an arm on the far side of someone already held from the other side): the hand on their
          // back on this arm's own side, by the shoulder blade, not in the air beside them)
          if (_h3.distanceTo(tg) > 0.96 * L) { const sd = Math.sign(_hq.copy(_h3).sub(_h1).dot(_hr)) || sg; tg.copy(_h1).addScaledVector(_hf, back * 0.75).addScaledVector(_hr, sd * hw * 0.4); tg.y = y0 - 0.06;
            for (let i = 0; i < 10 && _h3.distanceTo(tg) > 0.96 * L; i++) tg.addScaledVector(_hf, -0.025); } } }
      const pole = new THREE.Vector3().copy(_h1).addScaledVector(_hf, small ? -0.15 : 0.05).addScaledVector(_hr, sg * (hw + 0.55)); pole.y = tg.y - (small ? 0.05 : 0.25);
      try { armTo(B, side, tg.clone(), pole, k, MH_ARM); } catch {}
      // (on a shoulder blade: the hand turned so its fingers run toward her spine along her back and its palm faces her)
      // (the fingers soft-curled on the back they hold, not flat out; on a shoulder blade flatter, the palm on it)
      if (blade) { flatHand(B, side, k); B['wrist_' + side].updateMatrixWorld(true); squareHand(B, side, blade.fin, _hf, k); } else softHand(B, side, k);
    }
  }
  // (into their arms: whoever runs to hug someone is brought in chest to chest as the hug begins, their spines HUG_GAP
  // apart on the line between them; marks left a body's width between them, and arms reaching round from there went
  // through the other's chest: SF 2040's June and Nina to Cal)
  const HUG_GAP = 0.24;
  function snapIn(fig, who) {
    if (typeof who !== 'string') return;
    const mb = fig.bones?.spine03 || fig.bones?.spine02, ob = bonesOf(who), os = ob && (ob.spine03 || ob.spine02); if (!mb || !os) return;
    mb.getWorldPosition(_h1); os.getWorldPosition(_h2);
    const dx = _h2.x - _h1.x, dz = _h2.z - _h1.z, n = Math.hypot(dx, dz) || 1, mv = n - HUG_GAP; if (mv <= 0) return;
    const x = fig.root.position.x + (dx / n) * mv, z = fig.root.position.z + (dz / n) * mv;
    fig.root.position.set(x, cm.getGroundHeight(x, z, 'person'), z); fig.heading = Math.atan2(dx, dz); fig.root.rotation.y = fig.heading; fig.root.updateMatrixWorld(true);
  }
  // (the hero's own arms in a street cutscene: { who: <hero>, hug, after } held over his clip each frame (W.dan.post,
  // after his pose), let go when the cutscene ends (heroHug(null)))
  let heroHugOn = null;
  function heroHug(hug, after = 0) {
    const Q = W.dan; if (!Q) return;
    if (!hug) { heroHugOn = null; if (Q.post === heroPost && !heroGazeOn) Q.post = null; return; }
    const at = now() + after * 1000, prev = heroHugOn, t0 = {};
    for (const side of ['L', 'R']) { const who = typeof hug === 'string' ? hug : hug[side]; const was = prev && (typeof prev.hug === 'string' ? prev.hug : prev.hug?.[side]); t0[side] = was && was === who ? prev.t0[side] : at; }
    heroHugOn = { hug, t0, at };
    Q.post = heroPost;
  }
  const heroFig = { get bones() { return W.dan?.bones; }, root: P };
  function heroPost(d) {
    if (heroLook.gaze && W.cutscene && P.mesh) { try { gazeStep(heroLook, typeof d === 'number' && d > 0 ? Math.min(0.05, d) : 1 / 60); neckLimit(heroLook); } catch (e) { heroLook.gaze = null; console.warn('[storyrun] hero gaze', e); } }
    const h = heroHugOn; if (!h || !W.cutscene) return;
    // (until its own moment, the hug before it is kept: a hand that was round her stays round her)
    if (now() < h.at && h.prev) { hugArms(heroFig, h.prev.hug, h.prev.t0); return; }
    hugArms(heroFig, h.hug, h.t0);
  }
  function playClip(fig, name) {
    if (fig.play) return fig.play(name);
    const R = fig.native?.rig, have = fig.native?.clips || [];
    if (R && have.includes(name)) { try { R.set([[0, name]]); return true; } catch {} }
    return false;
  }
  function streetAct(list) {
    for (const a of list || []) {
      // (hwsr cinema s6: a scene car parked hidden (sceneCars `hidden`) shown from this shot on, by its name: M13's four
      // robotaxis arriving across the dock's gate at Junie's phone)
      if (a && typeof a.show === 'string') { const T = M?.parked?.get(a.show); if (T?.obj) T.obj.visible = true; continue; }
      if (!a || typeof a.who !== 'string') continue;
      if (a.who === 'player' || castName(a.who) === heroName) {
        if ('hug' in a) { const prev = heroHugOn; heroHug(a.hug, a.after || 0); if (heroHugOn && prev && a.after) heroHugOn.prev = prev; }
        // (a thing in his hand for the scene, and put down at a mark of the scene's front (the bag on the doorstep))
        if ('carry' in a) wardrobe.heroCarry(W, a.carry || null);
        if (a.put) { const at = M?.front?.[a.put]; if (at) { const o = wardrobe.heroPut(W, at, M.front.pl?.heading || 0); if (o && M) (M.props ||= []).push(o); } else wardrobe.heroCarry(W, null); }
        continue;
      }
      const fig = cast.get(castName(a.who)); if (!fig) continue;
      // (s2 round 1: a thing in their hands for the scene, { R, L }: wardrobe.js holdOn; Det. Doug's iced coffees, the bag)
      if (a.hold && typeof a.hold === 'object') wardrobe.holdOn(fig, a.hold);
      // (hwsr characters: what they wear for the scene, as a set's act has it: `wear` the whole list (a watch, a blanket,
      // glasses on a cord, a hi-vis vest: wardrobe.js MAKERS), the ones worn before taken off)
      if (a.unmask) try { cast.unmask?.(castName(a.who) || a.who, true); } catch {}
      if ('wear' in a) { for (const k of fig.streetWear || []) if (!fig.alwaysWear?.includes(k)) wardrobe.wear(fig, k, false); fig.streetWear = [].concat(a.wear || []).filter((k) => typeof k === 'string'); for (const k of fig.streetWear) wardrobe.wear(fig, k, true); }
      const faceTo = (who) => { const q = rootOf(who); if (q) { fig.heading = Math.atan2(q.x - fig.root.position.x, q.z - fig.root.position.z); fig.root.rotation.y = fig.heading; } };
      if (a.face) faceTo(a.face);
      let walking = null;
      if (a.walk && a.walk.to) {
        const to = camPt(a.walk.to), x0 = fig.root.position.x, z0 = fig.root.position.z, t0 = now() + (a.walk.after || 0) * 1000, dur = Math.max(0.3, a.walk.secs || 1.2) * 1000;
        walking = { to, x0, z0, t0, dur, started: false };
      }
      // (a clip of their own: { play: 'getup', time: 0.9 } held there (on his knees), or played on from it: { play,
      // from, speed })
      if (a.play && fig.mixer && fig.clip) {
        const cl = fig.clip(a.play);
        if (cl) { fig.mixer.stopAllAction(); const ac = fig.mixer.clipAction(cl); ac.reset(); ac.setLoop(THREE.LoopOnce, 1); ac.clampWhenFinished = true; ac.time = a.time ?? a.from ?? 0; ac.timeScale = a.time != null ? 0 : (a.speed ?? 1); ac.play(); }
      }
      const hug = 'hug' in a ? a.hug : undefined;
      let hugT = null;
      fig.post = (dt) => {
        if (walking) {
          const tt = now(); if (tt < walking.t0) return;
          if (!walking.started) { walking.started = true; playClip(fig, a.walk.clip || 'run'); }
          const u = Math.min(1, (tt - walking.t0) / walking.dur), e = 1 - (1 - u) * (1 - u);
          const x = walking.x0 + (walking.to[0] - walking.x0) * e, z = walking.z0 + (walking.to[2] - walking.z0) * e;
          fig.heading = Math.atan2(walking.to[0] - walking.x0, walking.to[2] - walking.z0);
          fig.root.position.set(x, cm.getGroundHeight(x, z, 'person'), z); fig.root.rotation.y = fig.heading;
          if (u >= 1) { walking = null; playClip(fig, 'idle'); if (hug) faceTo(hug); }
          return;
        }
        if (hug) { if (hugT == null) { hugT = now(); faceTo(hug); snapIn(fig, hug); } hugArms(fig, hug, hugT); }
        // (round 2: a doorway's own arms (stageFront: Dana's hand on the jamb and on her hip) kept through a shot's act on
        // her; an act had replaced them, and she stood with a talking hand splayed at her chest)
        else fig.frontPost?.(dt);
      };
      if (hug === null && !walking) fig.post = fig.frontPost || null;
    }
  }
  // a shot's spoken lines: lines [[who, text] | { who, text, how, pre, post, pause, overlap }] (2-4, S4: several lines in
  // one shot), else its say [who, text] | { who, text, ... }, else its sub [who, text]; tokens and cast names resolved
  function shotLines(s) {
    const one = (l) => { const o = Array.isArray(l) ? { who: l[0], text: l[1] } : l && typeof l === 'object' ? l : null; if (!o || o.text == null || o.text === '') return null; return { ...beatOf(o), who: castName(o.who) || null, text: tokens(o.text) }; };
    if (Array.isArray(s.lines) && s.lines.length) return s.lines.slice(0, 6).map(one).filter(Boolean);
    if (s.say && (Array.isArray(s.say) || typeof s.say === 'object')) { const o = one(s.say); return o ? [o] : []; }
    const sub = s.sub && (Array.isArray(s.sub) ? s.sub : ['', s.sub]);
    if (sub && sub[1]) { const o = one([sub[0] || null, sub[1]]); return o ? [o] : []; }
    return [];
  }
  // who each body on the street looks at through a shot (cast.js gazeStep): the shot's `on` at its `at` and back, every
  // other one at whoever is saying a line, else at the hero; the hero's own body is his clip's. A set's room is its own
  function shotGaze(s, talking) {
    const isHero = (n) => !n || n === 'player' || n === heroName || cast.isHero?.(castName(n));
    const onN = isHero(s?.on) ? heroName : castName(s.on), atN = !s?.at ? null : isHero(s.at) ? heroName : castName(s.at);
    const aim = (name) => (name === onN && atN && atN !== name ? atN : name === atN && onN !== name ? onN : talking() && talking() !== name ? talking() : heroName);
    for (const name of cast.live || []) {
      const fig = cast.get(name); if (!fig) continue;
      fig.gaze = !s || setRun?.active ? null : () => { const who = aim(name); if (!who || who === name) return null; const p = headOf(isHero(who) ? 'player' : who); return p ? { x: p[0], y: p[1], z: p[2] } : null; };
      // (C3.1, the owner's eye contact: the eyes on the same person the head turns to, not the nearest face)
      if (fig.face) fig.face.look = fig.gaze ? (() => { const g = fig.gaze(); return g ? new THREE.Vector3(g.x, g.y, g.z) : null; }) : null;
    }
    // (C3.1: and the hero too, who was left to his clip: his head and eyes to whoever talks to him, else to whom he talks
    // (the shot's other person, else the nearest of the cast in the shot within 6 m), as cast.js gazeStep turns theirs)
    const near = () => { const me = headOf('player'); if (!me) return null; let best = null, bd = 6; for (const n of cast.live || []) { const p = headOf(n); if (!p) continue; const d = Math.hypot(p[0] - me[0], p[2] - me[2]); if (d < bd && d > 0.3) { bd = d; best = n; } } return best; };
    const heroAim = () => { const t = talking?.(); if (t && !isHero(t)) return t; if (onN && !isHero(onN)) return onN; if (atN && !isHero(atN)) return atN; return near(); };
    heroGaze(!s || setRun?.active || inCar() ? null : () => { const who = heroAim(); const p = who ? headOf(who) : null; return p ? { x: p[0], y: p[1], z: p[2] } : null; });
  }
  // (C3.1: the hero's look in a street cutscene: a proxy of his body for cast.js gazeStep, run after his pose each frame)
  const heroLook = { get bones() { return W.dan?.bones; }, get root() { return P.mesh; }, gaze: null };
  let heroGazeOn = false;
  function heroGaze(fn) {
    heroLook.gaze = fn; const Q = W.dan; if (!Q) return;
    if (Q.face) Q.face.look = fn ? (() => { const g = fn(); return g ? new THREE.Vector3(g.x, g.y, g.z) : null; }) : null;
    if (fn && !heroGazeOn) { heroGazeOn = true; if (!Q.post) Q.post = heroPost; }
    if (!fn && heroGazeOn) { heroGazeOn = false; if (Q.post === heroPost && !heroHugOn) Q.post = null; }
  }
  // the cut to whoever says a line (shotList): null when the shot's own lens at p looking at l shows their face
  // (action.js readable), they are a voice on the air, have no body here or stand FAR m and more from the shot's
  // people; else the lens on them, toward who they talk to (the shot's other person, else its `on`), kept clear
  // (the hero's car's box in the world, when it stands drawn in the street: none when it is the speaker's own seat)
  function carBox(own) {
    const m = cm.entities?.car?.mesh; if (own || !m || !m.visible || !m.parent) return null;
    const b = new THREE.Box3().setFromObject(m); return b.isEmpty() ? null : b.expandByScalar(-0.05);
  }
  const segBox = (a, b, box) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = d.length(); if (n < 1e-3) return false; const hit = new THREE.Ray(new THREE.Vector3(a[0], a[1], a[2]), d.divideScalar(n)).intersectBox(box, new THREE.Vector3()); return !!hit && hit.distanceTo(new THREE.Vector3(a[0], a[1], a[2])) < n; };
  // (the heads of the bodies within r m of the face H, its own left out: the cast, the hero, a fight's men, people;
  // each with the ground under it, where its feet are: action.js bodyOn)
  function headsNear(H, r) {
    const out = [], v = new THREE.Vector3();
    app.scene.traverseVisible((o) => { if (!isHeadBone(o)) return; o.getWorldPosition(v); const d = Math.hypot(v.x - H[0], v.z - H[2]); if (d < r && Math.hypot(d, v.y - H[1]) > 0.25) out.push([v.x, v.y, v.z]); });
    for (const q of out) { const g = cm.getGroundHeight(q[0], q[2], 'person'); q.push(Number.isFinite(g) ? Math.max(g, q[1] - 2.2) : q[1] - 1.6); }
    return out;
  }
  function speakerCut(who, s, p, l, fov, si) {
    if (onAir(who)) return null;
    const H = headOf(who); if (!H) return null;
    const same = (a, b) => (isHeroRef(a) && isHeroRef(b)) || (!isHeroRef(a) && !isHeroRef(b) && castName(a) === castName(b));
    const other = same(who, s.on || 'player') ? s.at : s.at && same(who, s.at) ? (s.on || 'player') : (s.on || 'player');
    const O = other && !same(who, other) ? headOf(other) : null, C = headOf(s.on || 'player') || O;
    if (C && C !== H && Math.hypot(C[0] - H[0], C[2] - H[2]) >= FAR) return null;
    // (the hero's own car stands in the street with them, and reach.js's sight is the town's walls and ground only: a
    // line through its body is shut too (OF-2 on Peets Hill, 18 Nov: Tessa and Wade's two-shot was the SUV's door))
    // (nor through anyone else standing in the street between the lens and the face: OF-1's cut to Jack for 'That was
    // the polite one' was the back of a hired man's hat; every body's head bone near, the speaker's own left out)
    const cb = carBox(isHeroRef(who) && inCar()), others = headsNear(H, 25), see = (a, b) => (cb && segBox(a, b, cb) || bodyOn(a, b, others) ? 0 : reach.sight(a, b));
    if (readable(p, l, fov, H, O, see)) return null;
    const L0 = speakerLens(H, O); if (!L0) return null;
    // (the lens on their face, kept clear (action.js clearLens: a swing kept within SWUNG of the face's way); when that
    // leaves it shut or off the face, the same lens raised over the heads between (OF-1's 'That was the polite one',
    // 18 Nov: a hired man between, and the lens pulled in to 0.9 m stood inside his head; RD-2's Mercer on the ground
    // with Jack standing at his head: the cut pulled in between Jack's legs). Never a lens pulled in to the last
    // ('tight') when a raised one is open: the highest raised lens as it is, else
    // (a face on the ground, turned up, is seen from round it too: the lens turned about it, 45 and 90 degrees either
    // way, when someone stands at its head (RD-2's Jack over Mercer, 18 Nov); readable keeps each within the face's way)
    const turn = (P, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), x = P[0] - H[0], z = P[2] - H[2]; return [H[0] + x * c - z * sn, P[1], H[2] + x * sn + z * c]; };
    const tries = H.car ? [[0, 0]] : H.down ? [0, 45, -45, 90, -90].flatMap((d) => [[d, 0], [d, 0.5]]).concat([[0, 1]]) : [[0, 0], [0, 0.45], [0, 0.8]];
    let pick = null, open = null;
    for (const [deg, up] of tries) {
      const L = { ...L0, A: turn([L0.A[0], L0.A[1] + up, L0.A[2]], deg), B: turn([L0.B[0], L0.B[1] + up * 0.9, L0.B[2]], deg) };
      for (const q of [L.A, L.B]) q[1] = Math.max(q[1], cm.getGroundHeight(q[0], q[2], 'person') + 0.35);
      const cl = clearLens(L, see, (P, Lk) => readable(P, Lk, L.fov, H, O, null, SWUNG));
      const seen = cl.how !== 'tight' && cl.how !== 'kept' && readable(cl.lens.A, L.LA, L.fov, H, O, see) && readable(cl.lens.B, L.LB, L.fov, H, O, see);
      if (seen) { pick = { cl, L, up, deg }; break; }
      if (!open && cl.how !== 'tight') open = { cl, L, up, deg };
      pick = { cl: { lens: L, how: 'raised' }, L, up, deg };
    }
    if (pick.cl.how === 'raised' && open) pick = open;
    const { cl, L } = pick;
    console.info('[storyrun] speaker', M?.def?.id || '-', 'shot', si, s.frame, who, cl.how, H.gaze ? 'gaze' : H.face ? 'bone' : 'body', (pick.up ? 'up ' + pick.up : '') + (pick.deg ? ' turn ' + pick.deg : ''));
    return { A: cl.lens.A, B: cl.lens.B, LA: L.LA, LB: L.LB, fov: L.fov };
  }
  // (a world whose cutscenes fill a phone held upright, no band: cine.portrait 'fill', cine.js portLens)
  const cs0 = app.cameraSystem, portFill = () => def0.cine?.portrait === 'fill' && !!(cs0?.portK && cs0.portK() > 0);
  // (?portaim=0: the portrait lens as round 2 left it, for the framing assert's before shots)
  const PORT_AIM = !/[?&]portaim=0\b/.test(String(globalThis.location?.search || ''));
  // (round 3, framing.js: the people a shot's lens can see, by name: the set's, else the cast on the street and the hero)
  function shotPeople() {
    const out = [], add = (name, fig) => { if (!fig) return; const P = pointsOf(fig); if (P) out.push({ name, pts: P, fig }); };
    if (setRun?.active && setRun.figures) { for (const [n, f] of setRun.figures()) add(n, f); return out; }
    for (const n of cast.names?.() || []) if (n !== heroName) add(n, cast.get(n));
    if (!inCar()) { heroHead(); if (heroBone) { let r = heroBone; while (r.parent && !r.parent.isScene) r = r.parent; add(heroName, { root: r, bones: { head: heroBone } }); } }
    return out;
  }
  // (the shot's subject when no one is talking: the person its look (its portrait look first) is on, its card's, its frame's)
  const relOf = (r) => (r && typeof r === 'object' && typeof r.rel === 'string' && r.rel !== 'cam' ? r.rel : null);
  // (who the shot names: its on and at, the people its lens and look are written on; the playtest's assert wants each
  // within 50 m of the lens)
  function shotNames(s) { const out = new Set(); for (const n of [s?.on, s?.at, relOf(s?.cam), relOf(s?.look), relOf(s?.port?.look)]) { if (!n || typeof n !== 'string') continue; out.add(isHeroRef(n) ? heroName : castName(n)); } return [...out].filter(Boolean); }
  function subjectOf(s) { const n = relOf(s?.port?.look) || relOf(s?.look) || relOf(s?.cam) || s?.card?.who || s?.on || null; return n ? (isHeroRef(n) ? heroName : castName(n)) : null; }
  function portAimStep(st, p, l, fov, talking, s) {
    const t = now(), who0 = talking ? castName(talking) : subjectOf(s), who = who0 && isHeroRef(who0) ? heroName : who0;
    if (!who) return null;
    if (t - st.t > 250 || who !== st.who) {
      const ppl = shotPeople(), sp = ppl.find((q) => q.name === who); st.t = t;
      if (!sp) st.to = null;
      else {
        // (the two-shot's other: the shot's subject when someone else is talking, else whoever else is nearest the line)
        const subj = subjectOf(s), pn = subj && subj !== who ? ppl.find((q) => q.name === subj) : null;
        const lens0 = lensOf(p, l, fov, cs0.camera.aspect || 0.46), others = ppl.filter((q) => q !== sp && q !== pn).map((q) => q.pts);
        let partner = pn?.pts || null;
        if (!partner) { let bd = Infinity; for (const q of ppl) { if (q === sp) continue; const b = bodyOf(lens0, q.pts); if (b && b.z > 0 && Math.abs(b.head.x - 0.5) < 0.9 && b.z < bd && b.z > bodyOf(lens0, sp.pts).z - 0.25) { bd = b.z; partner = q.pts; } } }
        st.to = portAim({ pos: p, look: l, fov, aspect: cs0.camera.aspect || 0.46, speaker: sp.pts, partner, others: others.filter((x) => x !== partner) });
      }
      if (st.who === undefined && st.to) { st.yaw = st.to.yaw; st.pitch = st.to.pitch; }
      st.who = who;
    }
    const k = 1 - Math.exp(-Math.min(0.1, (t - (st.last || t)) / 1000) * 5); st.last = t;
    const ty = st.to ? st.to.yaw : 0, tp = st.to ? st.to.pitch : 0; st.yaw += (ty - st.yaw) * k; st.pitch += (tp - st.pitch) * k;
    if (Math.abs(st.yaw) < 1e-4 && Math.abs(st.pitch) < 1e-4) return null;
    return lensOf(p, l, fov, cs0.camera.aspect || 0.46, st.yaw, st.pitch).look();
  }
  const LENS_RULE = !/[?&]lensrule=0\b/.test(String(globalThis.location?.search || ''));
  function clearStep(st, p, l, fov, talking, s) {
    const t = now(), who0 = talking ? castName(talking) : subjectOf(s), who = who0 && isHeroRef(who0) ? heroName : who0;
    if (!who) return null;
    if (t - st.t > 500 || who !== st.who) {
      st.t = t; const ppl = shotPeople(), sp = ppl.find((q) => q.name === who);
      const aspect = (setRun?.active && setRun.cam?.aspect) || cs0.camera.aspect || 16 / 9;
      const c = sp ? faceLens({ pos: p, look: l, fov, aspect, speaker: sp.pts, others: ppl.filter((q) => q !== sp).map((q) => q.pts), room: !!setRun?.active }) : null;
      if (c && (!st.to || who !== st.who)) console.info('[storyrun] lens rule', M?.def?.id || '-', who, c.why);
      // (the move kept as an offset from the written lens, so a moving shot keeps moving)
      st.to = c ? { dp: c.pos.map((v, i) => v - p[i]), dl: c.look.map((v, i) => v - l[i]) } : (who !== st.who ? null : st.to);
      if (st.who === undefined && st.to) st.w = 1;
      st.who = who;
    }
    const k = 1 - Math.exp(-Math.min(0.1, (t - (st.last || t)) / 1000) * 6); st.last = t;
    st.w += ((st.to ? 1 : 0) - st.w) * k;
    if (!st.to || st.w < 1e-3) return null;
    return { pos: p.map((v, i) => v + st.to.dp[i] * st.w), look: l.map((v, i) => v + st.to.dl[i] * st.w) };
  }
  // (the playtest's framing assert, hw-beats.mjs / hw-slice.mjs: the speaker (else the shot's subject) on the picture as
  // drawn, the lens as it is this frame)
  // (r59, the exposure guard (hw-exposure.mjs): how far a person's body is turned to the lens, -1 (its back) .. 1 (square
  // on): a face is judged only when it is turned to the lens)
  const toLens = (q, c) => { try { const r = q.fig?.root; if (!r) return null; const f = r.getWorldDirection(new THREE.Vector3()), w = r.getWorldPosition(new THREE.Vector3()), d = c.getWorldPosition(new THREE.Vector3()).sub(w); f.y = 0; d.y = 0; return +(f.normalize().dot(d.normalize())).toFixed(2); } catch { return null; } };
  W.hwFrame = (opts = {}) => {
    try {
      // (in a set, the set's own camera: the picture is drawn through it, from the shot's lens before the city camera's
      // near-plane guard backs that one off; a phone's close two-shot read 0.27 of the frame off)
      const c = (setRun?.active && setRun.cam) || cs0.camera; c.updateMatrixWorld(); const d = c.getWorldDirection(new THREE.Vector3());
      const pos = c.position.toArray(), look = [pos[0] + d.x, pos[1] + d.y, pos[2] + d.z], lens = lensOf(pos, look, c.fov, c.aspect);
      const S = W.shotNow, ppl = shotPeople(), talking = S?.who || null;
      let who = talking; if (who && !ppl.some((q) => q.name === who)) who = null;
      if (!who) who = S?.subject || null;
      const people = ppl.map((q) => { const b = bodyOf(lens, q.pts); return { name: q.name, head: b && [+b.head.x.toFixed(3), +b.head.y.toFixed(3)], z: b && +b.z.toFixed(2), cover: b ? +b.cover.toFixed(3) : 0, m: +nearest(lens, q.pts).toFixed(2), toLens: toLens(q, c) }; });
      // (hws2q1: the speaker within 15 m, the shot's people within 50, no lens in a person, the phone's middle 60%)
      const o2 = { phone: c.aspect < 1, pov: !!S?.pov, names: (S?.names || []).filter((n) => ppl.some((q) => q.name === n) || n === talking), talking, ...opts };
      return { speaker: who, talking, people, problems: who || talking ? frameProblems(lens, ppl, who, o2) : [] };
    } catch (e) { return { error: String(e).slice(0, 200), problems: [] }; }
  };
  // (hws2q2 cinema, for writing a lens: the shot's people as a lens written like a shot's (cam, look: points, marks,
  // { rel }, { kerb }, { front }) would see them at this moment, for an aspect (1.78 a computer, 0.46 a phone), without
  // moving the camera: [{ name, head: [x, y], z, cover, m }], the lens's points)
  W.hwLensTry = (cam, look, fov, aspect = 1280 / 720) => {
    try {
      const p = camPt(cam), l = camPt(look), lens = lensOf(p, l, fov, aspect);
      return { pos: p.map((v) => +v.toFixed(2)), look: l.map((v) => +v.toFixed(2)), people: shotPeople().map((q) => { const b = bodyOf(lens, q.pts); return { name: q.name, head: b && [+b.head.x.toFixed(3), +b.head.y.toFixed(3)], z: b && +b.z.toFixed(2), cover: b ? +b.cover.toFixed(3) : 0, m: +nearest(lens, q.pts).toFixed(2) }; }) };
    } catch (e) { return { error: String(e).slice(0, 200) }; }
  };
  async function shotList(shots, t, { skippable = true, beat = false, opening = false, set = null, hold = false } = {}) {
    const D = createDirector(W);
    const ssr0 = ssrOf()?.intensity.value ?? 0;
    W.cutscene = !beat;
    // (a recorded line still playing, a car-phone call's or the last step's, is heard out before the first shot, up to
    // 4 s: the cutscene's first line cut it with a second left, PT-3's 'Dino sticker' as the minivan scene began. The
    // scene is on first, so a call hangs up after the line it is saying and starts no other: calls.js end())
    if (!beat && W.voice?.left?.() > 0.08) { const t0 = now(); try { await wait(() => !(W.voice.left() > 0.08) || now() - t0 > 4000, t); } catch (e) { W.cutscene = false; throw e; } }
    if (!beat) { ui.cine(true); ui.objective(null); }
    let skip = false, anySaid = false, fogWas;
    const local = tokOf(t);
    if (skippable && !beat) D.block(true, { onSkip: () => { skip = true; kill(local); } });
    D.take();
    let lastFrame = now();
    const stepSkip = () => { const tt = now(); D.skipStep(Math.min(0.05, (tt - lastFrame) / 1000), ui); lastFrame = tt; };
    try {
      const live = shots.filter((s) => !(s.if && !cond(s.if)));
      for (let si = 0; si < live.length; si++) {
        let s = live[si];
        if (skip) break;
        W.score?.fire(s);
        // (the shot on screen, for a playtest's camera: hw-beats.mjs shoots a beat at the same step, shot and time on a
        // computer and a phone)
        W.shotNow = { step: opening ? 'opening' : M?.def?.steps?.[M.i]?.id || null, si, n: live.length, at: now(), who: null, subject: subjectOf(s), pov: !!s.pov, names: shotNames(s) };
        // (C3.1.1, the owner: "we must HEAR the gunshot". The class rule: a shot on screen or implied in a cutscene is written
        // on the shot it lands on, `bang` (true, or the seconds into the shot of each report: [0, 0.9]), and heard there: a
        // loud sharp report with a short room tail (gunner.js gunshot), the one sound the cut keeps)
        if (s.bang != null && s.bang !== false) for (const dl of [].concat(s.bang === true ? 0 : s.bang)) if (Number.isFinite(+dl)) setTimeout(() => { if (!local.dead) { gunshot(W, { gain: 1.0, room: true }); M?.log.push(['bang', W.shotNow?.step || null]); } }, Math.max(0, +dl) * 1000);
        // (a shot's subtitle at the top of the picture, `subPos: 'top'` (the line's words are its `sub`): what matters is at
        // its foot. 1 Dec, round 2: mission/ui.js body.wg-subtop)
        document.body.classList.toggle('wg-subtop', s.subPos === 'top');
        // (S5: 'single' is the grammar's close-up)
        if (s.frame === 'single') s = { ...s, frame: 'close' };
        // (the shot's set: its own, else the cutscene's; false or none, the street)
        if (setRun) { const id = s.set === false ? null : (s.set || set); setRun.use(id && setRun.has(id) ? id : null); if (s.act) setRun.act(s.act); }
        // (on the street: the shot's changes to the people in it, a run to someone and a hug: streetAct)
        if (s.act && !setRun?.active) streetAct(s.act);
        // (their heads to who they talk to: shotGaze)
        let talking = null; if (!beat) shotGaze(s, () => talking);
        // (a shot by its grammar, action.js frame(): the lens from where its people stand; a lens written out wins)
        const fr = !s.cam && s.frame && !setRun?.active ? action.frame(s, headOf) : null;
        // (a phone held upright, the world filling it: an over-the-shoulder's lens 0.85 m behind and 0.42 m beside the near
        // head put that shoulder 26 degrees off the axis, outside a tall frame's 11; brought in behind it, 1.05 m back,
        // 0.17 m off and a little over it, so the shoulder stays in the frame's edge and the face across from it fills the rest (the quality
        // loop's 12 on a phone: Dana a small figure on the pavement, Jake cut off by the edge))
        if (fr && s.frame === 'ots' && portFill()) {
          const H = headOf(s.on || 'player'), T = fr.LA;
          if (H && T) { let dx = H[0] - T[0], dz = H[2] - T[2]; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
            const sd = Math.sign((fr.A[0] - H[0]) * -dz + (fr.A[2] - H[2]) * dx) || 1, at = (b, r, u) => [H[0] + dx * b - dz * r * sd, H[1] + u, H[2] + dz * b + dx * r * sd];
            fr.A = at(1.05, 0.17, 0.2); fr.B = at(0.95, 0.16, 0.19); fr.fov = Math.min(fr.fov, 26); }
        }
        // (and a two-shot on one: the tall frame holds the one who is talking, the other at its edge)
        if (fr && s.frame === 'two' && portFill()) { const who = shotLines(s)[0]?.who || s.on, H = who ? headOf(who) : null; if (H) { fr.LA = [H[0], H[1] - 0.05, H[2]]; fr.LB = fr.LA; } }
        // (a worked-out lens is never under the street: kept 0.35 m over the ground where it stands)
        if (fr) for (const q of [fr.A, fr.B]) q[1] = Math.max(q[1], cm.getGroundHeight(q[0], q[2], 'person') + 0.35);
        const sc = fr ? null : (s.cam || (s.frame ? { rel: s.on && s.on !== 'player' && cast.get(castName(s.on)) ? s.on : 'player', fwd: 1.6, right: 0.4, up: 0.05 } : s.cam));
        const scL = s.look || (!fr && s.frame ? { rel: sc.rel } : s.look);
        // (a lineless reaction shot, react: true or frame 'react' with no line: 0.6-1.2 s, after a reveal)
        const said = shotLines(s), reactOnly = !said.length && (s.react === true || s.frame === 'react') && !s.text && !s.caption && !s.card && !s.title;
        // (the shot's props first: the duffel unzipped as the insert begins, a flotilla laid for the look at the water)
        if (!setRun?.active) { for (const x of [].concat(s.props || [])) if (x && typeof x === 'object') sprops.prop(x, M?.parked); for (const x of [].concat(s.flotilla || [])) if (x && typeof x === 'object') sprops.flotilla(x); }
        let dur = reactOnly ? Math.max(0.6, Math.min(1.2, s.dur || 0.9)) : s.dur || 3; const A0 = fr ? fr.A : camPt(sc), LA = fr ? fr.LA : camPt(scL, 1.4);
        let B0 = fr ? fr.B : s.to ? camPt(s.to) : A0, LB = fr ? fr.LB : s.lookTo ? camPt(s.lookTo, 1.4) : LA;
        // (follow: true, the lens and its look carried along with the hero as he moves through the shot: a walk)
        const follow0 = s.follow && !setRun?.active ? [P.position.x, P.position.z] : null;
        // (a move over the shot, shotcam.js: push, pull, orbit, crane, drift, track; a world's cine.drift gives a still
        // street shot a slow one. A path through lens points instead: path)
        const street = !setRun?.active && !opening && !beat;
        const mv = !fr && !s.to && !s.path ? (s.move || (street && !s.title && !s.where && !s.card && def0.cine?.drift) || null) : null;
        if (mv) { const m = shotMove(mv, A0, LA, s.move ? s.amount : def0.cine?.amount ?? (String(def0.cine?.drift) === 'push' ? 0.06 : 0.35)); if (m) { B0 = m.B; if (!s.lookTo) LB = m.LB; } }
        const path = Array.isArray(s.path) && s.path.length >= 2 ? s.path.map((r) => camPt(r)) : null;
        // (never through a wall: a lens with a building, a wall or the hill between it and its people pulled in or swung
        // round them, action.js clearLens; a set's room is its own; only a lens on a person (lensOnPerson) or on a prop
        // or the flotilla: a title, a place's name or a look at a spot in the street is as it was written. The line
        // stops at a car too (the story's, his own, unless the face is in it: shotcam.js carSight))
        // (and at a person standing between: the reunion's frame on Jay was Mandi's hair, the one on her Jay's back
        // (audit 27 Nov): the people round it as boxes too, for the line only; the one looked at is left out by carSight)
        const boxes = street ? carBoxes() : [], seen = street ? boxes.concat(peopleBoxes(LA)) : [], csight = seen.length ? carSight(seen) : null, sight0 = (a, b) => Math.min(reach.sight(a, b), lmSight()(a, b)), sight1 = csight ? (a, b) => Math.min(sight0(a, b), csight(a, b)) : sight0;
        // (and on the street a pole or a tree's trunk in the line is a wall too: lensguard.js, the 05:15 review's lens
        // behind a pole)
        const sight2 = street ? (a, b) => { const k = sight1(a, b); return k < 0.999 ? k : Math.min(k, streetPoles().poleClear(a, b)); } : sight1;
        // (hwfix2, the owner's 24.webp: a grey bollard filled the foreground beside a close-up's lens, its line to the face
        // open. On the street the line to a lens is tested as a lens sees: two more lines from the face to either side of
        // it, 0.3 m out, so a thing just beside the lens counts as in the way)
        const sightL = street ? (a, b) => { const k = sight2(a, b); if (k < 0.999) return k; const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz); if (n < 0.5) return k;
          const ox = (-dz / n) * 0.3, oz = (dx / n) * 0.3; return Math.min(k, sight2(a, [b[0] + ox, b[1], b[2] + oz]), sight2(a, [b[0] - ox, b[1] - 0.15, b[2] - oz])); } : sight2;
        // (in a set: its own room's walls, ceiling and furniture, sets.js sight: a lens written outside the room (the
        // witness's from 3.6 m off in a car's front seat) is pulled in or swung round inside it)
        const setSight = setRun?.active && setRun.sight ? (a, b) => setRun.sight(a, b) : null;
        const cl = (setRun?.active && !setSight) || path || !(lensOnPerson(s, scL) || sprops.has(scL)) ? { lens: { A: A0, B: B0 }, how: 'clear' } : clearLens({ A: A0, B: B0, LA, LB }, setSight || sightL);
        let A = cl.lens.A, B = cl.lens.B;
        if (setSight && setRun.clampLens && !path) { A = setRun.clampLens(A, LA); B = B === cl.lens.A ? A : setRun.clampLens(B, LB); }
        // (its room, on the street: out of a car's body it is not meant to be in (inside: true), under a deck its subject
        // is under, and ROOM m off the walls when the world asks (cine.room), its line to the face kept open)
        if (street && !path) {
          if (!s.inside) { const aIn = inBoxes(A, boxes); A = outOfBoxes(A, LA, boxes); B = outOfBoxes(B, LB, boxes, { keepSame: aIn }); }
          const G = globalThis.window?.NYC?.GradeSeparation, fy = LA[1] - 1.5, roof = G?.roofAt ? (x, z) => G.roofAt(x, z, fy) : null;
          const room = def0.cine?.room ? sight2 : null;
          if (roof || room) { const A1 = clearRoom(A, LA, room, roof), B1 = B === A ? A1 : clearRoom(B, LB, room, roof); if (A1 !== A || B1 !== B) cl.how = cl.how === 'clear' ? 'room' : cl.how; A = A1; B = B1; }
        }
        // (charlook, a world's `look: 'cinematic'`: a close shot on a face at the face's eye level, vcall-plan.js eyeLevel)
        if (charLook() && !fr && scL && typeof scL === 'object' && scL.rel && !(Math.abs(scL.up || 0) > 0.15) && !s.lookTo) {
          const hd = camPt({ rel: scL.rel }, 1.4);
          for (const P of B === A ? [A] : [A, B]) { const e = eyeLevel(P, LA, hd); if (e) { P[1] = e.lens[1]; LA[1] = e.look[1]; } }
        }
        if (cl.how !== 'clear' && cl.how !== 'kept') console.info('[storyrun] lens', cl.how, M?.def?.id || (opening ? 'opening' : '-'), 'shot', si, s.frame || 'cam');
        // (an opening's name card: the lens settles on its person through the first part of the shot, then the frame
        // freezes on them, their body held mid-move, as their name and role come up: openCard())
        const card = opening && s.card && s.card.who ? s.card : null, hold = card ? Math.min(dur * 0.42, 1.6) : dur;
        const along = path ? pathOf(path) : null, pos = along ? (k) => along(ease.inOut(Math.min(1, k / Math.max(0.01, hold)))) : keys([[0, A], [hold, B]]), look = keys([[0, LA], [hold, LB]]);
        // (a close in a set kept on the face it is on: the lens and its look follow the head as drawn, headlock.js)
        const lock = setRun?.active ? closeLock(sc, scL, A, LA) : null;
        let lockT = null;
        const t0 = now();
        if (s.caption) ui.caption(s.caption, '', '#FFC93C', Math.min(dur, 3));
        let frozen = null;
        if (opening) openBeat(s, dur);
        // (a shot's own air, fog: 'haze' | 'clear' | 'marine' over the clock's: the opening's aerial from over the bay
        // through the sky-matched haze, not the marine deck's flat grey, which whited out the bridge and cut the far hills
        // off the sky in a hard grey step (the quality loop's 01). The clock's own back after the cutscene)
        // (round 3: and its own grade over the clock's, s.grade { exposure factor, contrast, saturation }: clock.js)
        { const g0 = W.shotGrade || null, g1 = s.grade && typeof s.grade === 'object' ? s.grade : null; if (g0 !== g1) { W.shotGrade = g1; try { hwClock?.apply(true); } catch {} } }
        if (hwClock && s.fog && ['haze', 'clear', 'marine'].includes(s.fog)) { if (fogWas === undefined) fogWas = hwClock.fog; hwClock.fog = s.fog; hwClock.apply(true); }
        else if (hwClock && fogWas !== undefined && hwClock.fog !== fogWas) { hwClock.fog = fogWas; hwClock.apply(true); }
        // (Hotel Week round 2: a shot's marine layer at its own height, fogTop m (the opening's aerial: the deck at the
        // bridge's roadway, the towers rising out of it); the city's own drifting 200 m layer back after)
        { const ls = app.lightingSystem; if (ls) { ls.layerTop = Number.isFinite(s.fogTop) ? s.fogTop : null; if (ls.uLayerK) ls.uLayerK.value = Number.isFinite(s.fogK) ? s.fogK : 1; if (ls.uHazeK) ls.uHazeK.value = Number.isFinite(s.hazeK) ? s.hazeK : 1; if (ls.uLayerSoft) ls.uLayerSoft.value = Number.isFinite(s.fogSoft) ? s.fogSoft : 80; if (ls.uDeckEdge) ls.uDeckEdge.value = Number.isFinite(s.fogEdge) ? s.fogEdge : 1e6; } if (window.NYC) window.NYC.noRegionTrees = !!s.noTrees; }
        // (whoever says a line is seen saying it: a shot by its grammar whose lens does not show the speaker's face, too
        // small in a wide or a two-shot of people far apart, turned away, off the frame or behind something (action.js
        // readable), cuts to them for their line (speakerLens) and back for a line it does show; a wide that sets a
        // place, or one with a caption, is held EST s first. Never in an opening, in a set, or on a voice on the air)
        const est = s.frame === 'wide' || s.caption || s.where ? 1.2 : 0;
        let spkWho, spk = null;
        const aimSt = { t: -1e9, yaw: 0, pitch: 0, to: null, who: undefined };
        const clearSt = { t: -1e9, who: undefined, to: null, w: 0, last: 0 };
        const canCut = !!fr && !opening && !beat && !setRun?.active && !s.card && !s.title;
        // the shot's lines (one, or several in one shot: lines [...]), said in turn (radio/turns.js) while the lens moves.
        // A voiced line holds the shot for its voice and the beat after it, no longer: the shot's dur is the most a
        // recorded line waits in it (the old 1.4 s and reading-time floors are for lines with no voice); an unvoiced
        // line, a name card, a title or a caption keep the shot's whole dur as before
        let linesDone = !said.length, linesEnd = 0, lastL = null, cut = false;
        if (said.length) playTurns(W, said, {
          more: !!(shotLines(live[si + 1] || {})[0]), first: !anySaid,
          dead: () => skip || cut || local.dead, sleep: (ms) => delay(ms / 1000, local).catch(() => {}),
          show: (L, i, secs) => { ui.sub(L.who || null, L.text, colorOf(L.who), onAir(L.who)); subHow(L.how); if (L.who) mumble(L.who, L.text, secs); M?.log.push(['say', L.who, L.text]); lastL = L; talking = L.who || null; if (W.shotNow) W.shotNow.who = talking ? castName(talking) : null; },
          hide: () => {},
        }).finally(() => { linesDone = true; linesEnd = now(); });
        else if (s.text) ui.sub(null, tokens(s.text));
        const voicedAll = said.length && said.every((L) => (W.voice?.dur?.(L.who, L.text) || 0) > 0);
        const nextL = shotLines(live[si + 1] || {})[0] || null;
        const keepDur = !said.length || !voicedAll || !!(s.card || s.title || s.caption || s.where || opening);
        // (C3.1, the owner: a held shot with nothing happening is at most PACE_HOLD s in a paced world (voice.pace): a shot
        // with no line, no action of its own, no card, title, caption or place, not the opening and not a set piece's beat)
        if (PACED() && !said.length && !s.act && !s.card && !s.title && !s.caption && !s.where && !opening && !beat && !s.walk && !s.keep && dur > PACE_HOLD) dur = PACE_HOLD;
        const len = keepDur ? Math.max(dur, said.length && !voicedAll ? said.reduce((a, L) => a + readingTime(L.text), 0) : 0) : Math.min(dur, 0.6);
        // (a shot is never held for ever: past its own time, every line's voice or reading time with a decode's wait and
        // a breath each, and 4 s more, it cuts to the next, said once in the log. Colter Land's OF-2 was reported stuck
        // on its first shot after "On the ground?" for 2 minutes, 16 Nov; on the game clock, so a pause is not counted)
        const cap = Math.max(dur, len) + said.reduce((a, L) => a + Math.max(readingTime(L.text), W.voice?.dur?.(L.who, L.text) || 0) + DECODE + 1, 0) + 4;
        try {
          await wait(() => {
            if ((now() - t0) / 1000 > cap) { if (!cut) { cut = true; console.warn('[storyrun] a shot held past its time, cut:', M?.def?.id || '-', 'shot', si, linesDone ? 'lines said' : 'lines still going'); } return true; }
            const k = Math.min(dur, (now() - t0) / 1000), still = card && k >= hold, hh = handheld(k + t0 / 1000, still ? 0 : 0.4);
            if (still && !frozen) frozen = openCard(card, dur - hold);
            let p = pos(Math.min(k, hold)), l = look(Math.min(k, hold)), fov = s.fov || fr?.fov || 40;
            // (a lens that closes in over the shot: fovTo, eased (Goonstown's avocado card, act2-rules.js cardShots))
            if (s.fov && Number.isFinite(s.fovTo)) { const u = Math.min(1, k / Math.max(0.01, hold)), e = u * u * (3 - 2 * u); fov = s.fov + (s.fovTo - s.fov) * e; }
            if (follow0) { const fx = P.position.x - follow0[0], fz = P.position.z - follow0[1]; p = [p[0] + fx, p[1], p[2] + fz]; l = [l[0] + fx, l[1], l[2] + fz]; }
            if (lock && !still && setRun?.active) {
              const tt = now(), m = lock.step(setRun.point({ rel: lock.who }), lockT == null ? 0 : (tt - lockT) / 1000); lockT = tt;
              p = p.map((x, i) => x + m[i]); l = l.map((x, i) => x + m[i]);
            }
            if (canCut && k >= est) {
              const who = talking || (said[0]?.who ?? null);
              if (who !== spkWho) { spkWho = who; spk = who ? speakerCut(who, s, p, l, fov, si) : null; if (spk) spk.t0 = now(); }
              if (spk) { const u = Math.min(1, (now() - spk.t0) / 3000), e = u * (2 - u); p = spk.A.map((x, i) => x + (spk.B[i] - x) * e); l = spk.LA.map((x, i) => x + (spk.LB[i] - x) * e); fov = spk.fov; }
            }
            // (a phone held upright, a world that fills it (cine.portrait 'fill'): the shot's own portrait lens if it has
            // one (port: { cam, look, fov, third, across }), else this lens re-aimed for the tall frame, cine.js portLens)
            let pl = null;
            if (portFill() && !s.title) {
              const po = s.port && typeof s.port === 'object' ? s.port : null;
              const u = Math.min(1, Math.min(k, hold) / Math.max(0.01, hold)), e = ease.inOut(u), mix3 = (a, b) => a.map((x, i) => x + (b[i] - x) * e);
              if (po?.cam) p = po.to ? mix3(camPt(po.cam), camPt(po.to)) : camPt(po.cam);
              const pq = po?.look ? (po.lookTo ? mix3(camPt(po.look, 1.4), camPt(po.lookTo, 1.4)) : camPt(po.look, 1.4)) : l;
              pl = portLens(cs0, p, pq, po?.fov || (setRun?.active && !fr ? s.fov || 40 : fov), po || {});
            }
            if (pl) { l = pl.look; fov = pl.fov; }
            // (round 3: the tall frame turned, from where the lens stands, onto whoever is talking (else the shot's own
            // subject), the two-shot's other head kept with them where both fit, and off a near shoulder that would
            // cover them: framing.js portAim; never moved in nor down. Worked out every quarter second, eased)
            // (hws2q2 cinema: a portrait lens composed for two people (port.aim false: both in the middle band, written with
            // W.hwLensTry) is held as written; the aim's turn onto the speaker alone had pushed the other out of the frame)
            if (pl && !opening && PORT_AIM && s.port?.aim !== false) { const a = portAimStep(aimSt, p, l, fov, talking || null, s); if (a) l = a; }
            // (r56, THE LENS RULE, framing.js faceLens: in a line's shot on a wide screen the speaker's face is never
            // covered and a listener's shoulder takes at most a fifth of the picture; where the written lens breaks it, the
            // least move in toward the speaker and round them that keeps it, worked out as the speaker changes and every
            // half second, eased in. ?lensrule=0 or a shot's clear: false keeps the lens as written)
            // (r57: on a phone's tall frame too, after the aim: the owner's M11 Ruiz and M13 avocado shots had Jake's back over
            // 66-76% of the portrait picture, the speaker a sliver beside it. A shot's port.clear: false keeps its tall lens)
            if (!opening && LENS_RULE && s.clear !== false && !(pl && s.port?.clear === false)) { const c = clearStep(clearSt, p, l, pl ? pl.fov : fov, talking || null, s); if (c) { p = c.pos; l = c.look; } }
            D.camera = { pos: [p[0] + hh.x, p[1] + hh.y, p[2]], look: l, fov, roll: 0, shake: hh, ...(pl ? { band: false } : {}) };
            if (setRun?.active) setRun.frame({ pos: D.camera.pos, look: l, fov: pl ? pl.fov : s.fov || 40 });
            { const n = keyLight(p, l, !!s.warm), ssr = ssrOf(); if (ssr) ssr.intensity.value = n < CLOSE ? 0 : ssr0; if (Number.isFinite(s.keyK)) keyL.intensity *= s.keyK; if (s.keyColor) keyL.color.set(s.keyColor); if (Number.isFinite(s.keyDist)) keyL.distance = s.keyDist; if (Number.isFinite(s.keyUp)) keyL.position.y += s.keyUp; neonLight(p, l, s.neon); W.hwShotStance = s.stance || null; W.hwShotChin = Number.isFinite(s.chin) ? s.chin : null; } // (round 2: a shot's own key weight, keyK: a face in a porch's shade not lit as the sunlit wall)
            if (!beat) stepSkip();
            // (its lines said, and the beat before the next shot's first line: a reply lands as the line ends)
            // (the last line's own pause and post were waited out in playTurns already: not again here)
            const after = lastL ? Math.max(0, gapAfter(lastL, nextL || { text: '' }) - (lastL.pause || 0) - (lastL.post || 0) - (nextL ? 0 : 0.1)) : 0;
            return (now() - t0) / 1000 >= len && linesDone && (!linesEnd || (now() - linesEnd) / 1000 >= (keepDur ? 0 : after));
          }, local);
        } catch (e) { if (!(e instanceof Stop) || !skip) throw e; }
        finally { frozen?.(); if (opening && s.title) ui.gameTitle(false); }
        // (the subtitle stays up into the cut when the next shot opens on a line: it replaces it; a beat with no lines of
        // its own leaves the line on screen be: its say, or a car-phone call's going on under it (M1's arena beat cleared
        // Marge's line, and the call said it again, 18 Nov))
        if (said.length) anySaid = true;
        if (!nextL && !(beat && !said.length)) ui.sub(null);
      }
    } finally {
      W.shotNow = null; document.body.classList.remove('wg-subtop');
      if (hwClock && fogWas !== undefined) { hwClock.fog = fogWas; hwClock.apply(true); }
      if (app.lightingSystem) { app.lightingSystem.layerTop = null; if (app.lightingSystem.uLayerK) app.lightingSystem.uLayerK.value = 1; if (app.lightingSystem.uHazeK) app.lightingSystem.uHazeK.value = 1; if (W.shotGrade) { W.shotGrade = null; try { hwClock?.apply(true); } catch {} } if (window.NYC) window.NYC.noRegionTrees = false; if (app.lightingSystem.uLayerSoft) app.lightingSystem.uLayerSoft.value = 80; if (app.lightingSystem.uDeckEdge) app.lightingSystem.uDeckEdge.value = 1e6; }
      if (!beat || anySaid) ui.sub(null); ui.caption(null); ui.skip(null); keyOff(); if (ssrOf()) ssrOf().intensity.value = ssr0;
      if (!beat) { heroHug(null); shotGaze(null); }
      // (hold: the set stays drawn on its last frame, the steps after it are in it: linger)
      if (!hold) setRun?.use(null);
      if (opening) { ui.placeOff(); ui.gameTitle(false, true); }
      if (!beat) D.block(false);
      await D.release(0.6);
      W.cutscene = false; if (!beat && !hold) ui.cine(false);
    }
  }
  /* ------------------------------------------------------------- the opening -- */
  // A world's opening (def.opening), played once before Mission 1 as Mog City's own opening plays (intro.js): the city
  // first, with the place card (ui.place: 'Murray Hill' / 'E 37th St · Midtown · 5:45 PM'), the people who matter each
  // brought on with a name card (ui.caption: the name in white, the role in their colour, as 'Dan / the fall guy' and
  // 'The Suits / Knox & Hooks · JPBank security'), here on a held frame, the premise in a few spoken lines, and the
  // world's title in its own lockup (the start gate's: title.js). Hold Space to skip, as every cutscene.
  //   opening: { place, time, stage: [{ who, at: '@place' | { rel: 'player', right, fwd }, heading }], shots: [{ cam,
  //              to, look, lookTo, dur, fov, sub: [who, text], where: { name, sub }, card: { who, role }, title }] }
  // The hero stands at `place` on foot by the car; each staged person is stood where `at` says, facing the hero when
  // near him (else along the place); all of them are put away after it (a mission stands its own people up).
  function openBeat(s, dur) {
    if (s.where && s.where.name) { ui.place(tokens(s.where.name), tokens(s.where.sub || ''), Math.min(dur, 4.6)); sfx.play('stinger', { gain: 0.3 }); }
    if (s.title) { ui.gameTitle(true); sfx.play('whoosh', { gain: 0.2 }); sfx.play('stinger', { gain: 0.42, notes: [130.81, 155.56, 196, 261.63] }); }
  }
  function openCard(card, secs) {
    const who = castName(card.who), hero = cast.isHero(who) || who === heroName, inSet = setRun?.active ? setRun.figure(who) : null, fig = inSet || cast.get(who);
    // (the card above the subtitle line, which sits where Mog City's captions do: its line is said under it)
    const capEl = document.querySelector('#wg .wg-cap'); if (capEl) capEl.style.bottom = 'calc(var(--bar) + 10vh + 92px)';
    ui.caption(who, tokens(card.role || world.castOf(who)?.role || ''), colorOf(who), Math.max(1.2, secs + 0.2));
    sfx.play('thunk', { gain: 0.16, f: 140, ring: false }); sfx.play('whoosh', { gain: 0.12, dur: 0.35 });
    // (the frame held: their clip stopped where it was, the lens still)
    const mixer = hero && !inSet ? W.dan?.mixer : null, ts = mixer ? mixer.timeScale : 1;
    if (fig) fig.hold = true; if (mixer) mixer.timeScale = 0;
    return () => { if (fig) fig.hold = false; if (mixer) mixer.timeScale = ts; setTimeout(() => { if (capEl && !capEl.classList.contains('on')) capEl.style.bottom = ''; }, 600); };
  }
  async function opening(o, { time = null, covered = false } = {}) {
    const t = tokOf(null), staged = []; let opTrees = null;
    // (the first mission's video call, pooled while the opening plays: Goonstown's Mega Corp call connects at once)
    try { W.hwPoolFirstCalls?.(); } catch {}
    if (o.place) putPlayer(placeOf(o.place), 'walk');
    // (its own time, else Mission 1's: index.js firstTime)
    if (o.time || time) setTime(o.time || time);
    const e = cm.getActiveEntity();
    for (const s of o.stage || []) {
      const who = castName(s.who);
      if (!who || cast.isHero(who) || who === heroName) continue;
      let x, z, h = null;
      if (s.at && s.at.rel === 'player') {
        const hh = e.heading, r = s.at.right || 0, f = s.at.fwd || 0;
        x = e.position.x - Math.cos(hh) * r + Math.sin(hh) * f; z = e.position.z + Math.sin(hh) * r + Math.cos(hh) * f;
      } else { const p = places.at(s.at); if (!p) { console.warn('[storyrun] opening: no place', s.at); continue; } x = p.x; z = p.z; h = p.heading ?? 0;
        // (on the kerb, not in the road: the paving nearest the place, turned to the street he stepped off)
        const q = paveNear(x, z); if (q && (q[0] !== x || q[1] !== z)) { h = s.heading != null ? h : Math.atan2(x - q[0], z - q[1]);
          // (a stride in off the kerb's edge, clear of the street trees and the poles along it)
          const n = Math.hypot(q[0] - x, q[1] - z), ex = q[0] + ((q[0] - x) / n) * 1.6, ez = q[1] + ((q[1] - z) / n) * 1.6, q2 = paveNear(ex, ez);
          if (q2 && Math.hypot(q2[0] - ex, q2[1] - ez) < 0.6) { q[0] = q2[0]; q[1] = q2[1]; } x = q[0]; z = q[1]; }
        // (turned three-quarters to the street, along the pavement: a lens in front of him is down the walk, not inside the
        // shop he stands at nor behind the street trees at the kerb)
        if (s.heading == null) { const rd = roadNear(x, z); if (rd && rd.d > 0.5) h = Math.atan2(rd.x - x, rd.z - z) + 1.1; } }
      if (s.heading != null) h = (s.heading * PI) / 180;
      else if (h == null || (s.at?.rel === 'player' && Math.hypot(e.position.x - x, e.position.z - z) < 30)) h = Math.atan2(e.position.x - x, e.position.z - z);
      // (C4.1: and he keeps that way: his gaze had turned him round toward the hero a mile off, his back to the street lens)
      try { const fig = await cast.spawn(who, { x, z, heading: h }); if (fig) { staged.push(who); fig.noGaze = true; } }
      catch (err) { console.warn('[storyrun] opening: cast', who, err); }
      // (and the street trees round him out while it plays: at a kerb his close and his wide were shot through branches)
      { const N = window.NYC; if (N) { const R = { x0: x - 6, x1: x + 6, z0: z - 6, z1: z + 6 }; N.treeHide = [...(N.treeHide || []), R]; N.treeHideV = (N.treeHideV || 0) + 1; (opTrees ||= []).push(R); } }
    }
    // (its sets, stood up and compiled before the first shot; the street round the hero held clear of traffic)
    if (o.sets && Object.keys(o.sets).length) try { await setsOf().prepare(o.sets); } catch (err) { console.warn('[storyrun] opening: sets', err); }
    // (loadfix: its people, the hero and his car compiled for the city's frame before the first shot (main.js warm()):
    // on their first frame they stalled the opening for seconds, a frozen picture under the voices; on WebGL 2 a minute)
    try {
      const E = cm.entities || {}, objs = [...staged.map((n) => cast.get(n)?.root), E.person?.mesh, E.car?.mesh].filter(Boolean);
      if (W.app?.warm) await W.app.warm(objs);
    } catch (err) { console.warn('[storyrun] opening: warm', err); }
    // (the hero stays where the world's wide shots are framed on him, by his car, and the traffic is held off him: the
    // people who talk are in the sets)
    const free = holdStreet();
    host.tell('opening', { phase: 'start', shots: (o.shots || []).length });
    const t0 = now();
    // (covered: the start's cover (index.js) up since the click, the HUD away, taken down on the first shot's frame,
    // two frames on: the lens is the shot's by then, never the street he was stood in while it was all made)
    if (covered) requestAnimationFrame(() => requestAnimationFrame(() => { ui.fade(0, 0.6); host.tell('opening', { phase: 'uncover' }); }));
    try { await shotList(o.shots || [], t, { opening: true }); }
    finally {
      free(); if (setRun) await setRun.release();
      // (to black, and back up on Mission 1 once it has put him at its start)
      try { await ui.fade(1, 0.45); } catch {}
      setTimeout(() => ui.fade(0, 0.8), 650);
      for (const n of staged) { const f = cast.get(n); if (f) { f.hold = false; f.noGaze = false; } cast.hide(n); }
      { const N = window.NYC; if (N?.treeHide && opTrees) { N.treeHide = N.treeHide.filter((x) => !opTrees.includes(x)); N.treeHideV = (N.treeHideV || 0) + 1; } }
      { const c = document.querySelector('#wg .wg-cap'); if (c) c.style.bottom = ''; }
      host.tell('opening', { phase: 'end', secs: Math.round((now() - t0) / 1000) });
    }
  }
  // a video call (vcall.js): every person in an office of their own, on their own webcam, in a call's layout; the
  // city held as for a cutscene
  let vcallRun = null;
  const vcallOf = () => vcallRun || (vcallRun = createVcall(W, { setsOf, castName, heroName, ui, colorOf, tokens, mumble, delay, wait, tokOf, kill, log: (e) => M?.log.push(e), sfx, fold: ui.fold || null }));
  STEPS.vcall = async (d, t, ride) => {
    await wrapSpan(t);
    vcallOf();
    // (a live call, live: true: played while he drives or walks, the street and the controls his: vcall.js playLive.
    // It goes on beside the steps after it (the tail it sets up starts while it talks), through to its last line or the
    // mission's end; live: 'wait' holds the steps until it is over. In a step's during it outlives that step too)
    if (d.live) {
      if (d.live === 'wait' || ride) { await callLineOut(t); return vcallRun.play(d, t); }
      side({ ...d, live: 'wait', at: 0, persist: true }, M.tok, true); return;
    }
    const free = holdStreet();
    try { await vcallRun.play(d, t); } finally { free(); }
  };
  // a set held on screen after its cutscene while the steps after it stay in it (a choice, a line, the next set
  // cutscene): Showtime's choices and their replies were played on the street outside the arena, between its stage
  // scenes (18 Nov). The last shot's frame is held (the house in it goes on), the HUD kept out but the meters; a step
  // that leaves the set dips to black and lets it go; the next set cutscene is built behind the dip
  let linger = null;
  const STAY_TYPES = new Set(['choice', 'say']);
  // (hwsr cinema s6: a search or the act's end marked `stay: true` holds the set on screen under it: M13's hold inside the
  // cold storage (s25/s27-search) over the floor and the office, never Terry A. Francois Blvd; N7's end card on black)
  const STAY_ALSO = new Set(['search', 'actEnd']);
  const stayStep = (n) => !!n?.stay && STAY_ALSO.has(n.type);
  function staysInSet() {
    const st = M.def.steps; let k = M.i + 1;
    while (k < st.length && st[k].if && !cond(st[k].if)) k++;
    const n = st[k]; return !!n && !n.ref && (STAY_TYPES.has(n.type) || stayStep(n) || (n.type === 'cutscene' && !!n.set && typeof n.set === 'object'));
  }
  function startLinger() { linger = { at: now() }; W.cutscene = true; ui.cine(true); document.body.classList.add('wg-linger'); }
  async function endLinger(dip = true) {
    if (!linger) return; linger = null;
    if (dip) await ui.fade(1, 0.25);
    document.body.classList.remove('wg-linger'); W.cutscene = false;
    try { await setRun?.release(); } catch (err) { console.warn('[storyrun] set', err); }
    if (dip) ui.cine(false);
    if (dip) ui.fade(0, 0.4);
  }
  // (the help panels out at once before a set's dip: the fight's key card ('FIGHT · Strike · Counter a yellow cue...')
  // was still fading out over ST1's keynote wide when the dip lifted, 19 Nov; the objective and the mission's help with it)
  function hudOutNow() {
    ui.objective(null); ui.help(null);
    try { W.combat?.hushHud?.(); } catch {}
    for (const el of document.querySelectorAll('#wg .wg-help')) { el.style.transition = 'none'; el.classList.remove('on'); void el.offsetWidth; el.style.transition = ''; }
  }
  // (a river bridge rising or coming down, Chicago's bascules (cities/sf/js/bascule.js): d { at: a place ('@bridge'), an
  // [x, z], 'nearest' or a street's name; to: degrees (70 by default, 0 down); dur: s (8); delay: s; ease }. A city with
  // no bascules: nothing, said once. -> the raise's promise (null: none)
  const bascules = () => { const B = globalThis.window?.NYC?.Bascules; return B && B.spans?.length ? B : null; };
  const bridgeRef = (d) => {
    let ref = d.at ?? 'nearest';
    try { if (typeof ref === 'object' && !Array.isArray(ref) || (typeof ref === 'string' && ref.startsWith('@'))) { const p = placeOf(ref); ref = [p.x, p.z]; } } catch { ref = 'nearest'; }
    return ref;
  };
  const bridgeCue = (d, o = {}) => {
    const B = bascules();
    if (!B) { if (!bridgeCue.said) { bridgeCue.said = true; console.info('[storyrun] bridge: this city has no bascules'); } return null; }
    return B.raise(bridgeRef(d), { to: d.to ?? 70, dur: d.dur ?? 8, delay: d.delay || 0, ease: d.ease, ...o });
  };
  // (the span a step names: the river bridge nearest its place)
  const bridgeSpan = (d) => {
    const B = bascules(); if (!B) return null;
    const ref = bridgeRef(d);
    const id = Array.isArray(ref) ? B.nearest(ref[0], ref[1]) : typeof ref === 'number' ? ref : (B.spans.find((s) => s.name.toLowerCase().includes(String(ref).toLowerCase())) || {}).id;
    return B.spans.find((s) => s.id === id) || null;
  };
  // (every bridge down, its gates up: a mission's start (a retry finds the bridge as it was), the story's end)
  const BRIDGE_LAST_CALL = 75; // m from the nearer hinge: the latest the leaves start up under a set piece's near
  const bridgesDown = () => { try { bascules()?.down?.(); } catch {} };
  // The bridge as a set piece (M8's "Bridge Up"): with `near` it waits for the hero to come within near m of the span,
  // and for the car he follows (a tail's) to be over it and off the far side (8 s at most), then the bells ring, its `do`
  // side steps start (the lines over it) and the leaves rise, timed to be up when he gets there (its dur at most). The
  // city's cars are held off the span and its approaches until he is over. `jump`: the hero shot when his car leaves the
  // rising leaf (controllers.js's leap): slow motion over the gap (scale, the share of real time), the lens flying
  // alongside the car (side 'right' by default, out, ahead (behind it when negative), up m, fov, lead), the far bank's
  // towers behind it, the car lit by a lent key light (key), handed back once he lands (hold s after). Without near, jump or do: the plain cue (wait: the story waits)
  STEPS.bridge = async (d, t) => {
    const s = bridgeSpan(d);
    if (!s || (!d.near && !d.jump && !(d.do && d.do.length))) { const p = bridgeCue(d); if (d.wait && p) await p; return; }
    const B = bascules(), tok = M.tok, mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2;
    B.set(s.id, 0);
    const run = (async () => {
      if (d.near) {
        await wait(() => dist(me(), mx, mz) < d.near, tok);
        // (the car he tails goes over first: it floors it (M.tailRush) till it is off the far end; if it is not over by
        // the time he is LAST_CALL m from the nearer hinge (he caught it up, or passed it), it is put just across: it
        // made it, the leaves rise behind it)
        const side = Math.sign((me().x - mx) * s.ux + (me().z - mz) * s.uz) || -1;
        const over = (p) => ((p.x - mx) * s.ux + (p.z - mz) * s.uz) * side < -(s.L / 2 + 8);
        const hinge = () => Math.min(dist(me(), s.ax, s.az), dist(me(), s.bx, s.bz));
        M.tailRush = 34;
        try {
          await wait(() => {
            const T = M.tail; if (!T || !T.pos || over(T.pos)) return true;
            if (hinge() > (d.lastCall ?? BRIDGE_LAST_CALL)) return false;
            for (let k = Math.max(0, T.s || 0); k < T.length; k += 2) { const q = T.at(k); if (q && over(q)) { T.place(k + 10); M.log.push(['bridge', 'tail put over']); break; } }
            return true;
          }, tok);
        } finally { M.tailRush = 0; }
      }
      sfx.play('bell', { gain: 0.3, times: 8 });
      juice.alert(d.alert ? tokens(d.alert) : 'Bridge going up', { sub: 'The gates are down. The leaves are rising.', tone: 'yellow', secs: 2.4 });
      for (const x of d.do || []) side(x, tok, true);
      // (up by the time he gets there: his way to the nearer hinge at his speed, never longer than its dur)
      let dur = d.dur ?? 8;
      const lead = d.near ? 0.5 : 1.1;
      if (d.near) { const hd = Math.min(dist(me(), s.ax, s.az), dist(me(), s.bx, s.bz)); dur = clamp((hd / Math.max(10, Math.abs(car.speed || 0))) * 0.8 - lead, 1.2, dur); }
      // (the city's cars off the span and 70 m of road either side of it, till he is over: a queue at the gate in his lane)
      if (d.near || d.jump) {
        const rects = [];
        for (let a = -70; a <= s.L + 70; a += 12) { const x = s.ax + s.ux * a - s.uz * ((s.lo + s.hi) / 2), z = s.az + s.uz * a + s.ux * ((s.lo + s.hi) / 2), r = Math.max(8, (s.hi - s.lo) / 2 + 3); rects.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r }); }
        try { app.trafficSystem.hold?.(rects); } catch {}
        // (let go 30 s on, or once he is over and 40 m on past the far end)
        const t1 = now(), along = () => (me().x - mx) * s.ux + (me().z - mz) * s.uz, from = Math.sign(along()) || -1;
        wait(() => now() - t1 > 30000 || along() * from < -(s.L / 2 + 40), tok)
          .catch(() => {}).finally(() => { try { app.trafficSystem.hold?.([]); } catch {} });
      }
      if (d.jump) jumpShot(s, d.jump === true ? {} : d.jump, tok);
      return B.raise(s.id, { to: d.to ?? 70, dur, delay: d.delay || 0, ease: d.ease, gateLead: lead, clearMax: d.near ? 1.5 : 5 });
    })().catch((e) => { if (!(e instanceof Stop)) console.warn('[storyrun] bridge', e); });
    if (d.wait) await run;
  };
  // the hero shot over the gap (STEPS.bridge's jump): once, the first time his car leaves this span's leaf
  function jumpShot(s, o, tok) {
    let D = null, start = 0, landed = 0, p0 = null;
    const scale = clamp(o.scale ?? 0.32, 0.12, 0.9), side0 = o.side === 'left' ? -1 : 1;
    // (the HUD away for the shot, as a cutscene's, and back with the camera)
    const release = () => { if (D) { const d0 = D; D = null; keyOff(); d0.release(o.release ?? 0.45).catch?.(() => {}); if (!W.cutscene) ui.cine(false); } };
    wait(() => {
      const L = car.leap;
      if (!D) {
        if (!(L && inCar() && (L.span == null || L.span === s.id))) return false;
        // (slow motion for about its time in the air: up and down again at its vertical speed, a little more)
        const air = 2 * Math.max(1, L.vy) / 9.81 + 0.35;
        try { W.crash?.slowmo?.(Math.min(7, (air / scale) * 0.8), scale); } catch {}
        start = now(); p0 = { x: car.position.x, y: car.position.y, z: car.position.z, h: car.heading };
        // (his right is (-fz, fx): x east, z south)
        const fx = Math.sin(p0.h), fz = Math.cos(p0.h), rx = -fz * side0, rz = fx * side0;
        // (the lens: `ahead` m along his way from the car (behind it when negative), `out` m to its side, `up` m over
        // the lip's height (under it when negative: the car against the lit towers and the sky); it flies alongside the
        // car (track, the default) or stands where the car left the leaf (track: false), and looks `lead` m ahead of it)
        const ahead = o.ahead ?? -6, out = o.out ?? 14, up = o.up ?? 0, lead = o.lead ?? 6, track = o.track !== false;
        const lensAt = (q) => (track ? [q.x + fx * ahead + rx * out, Math.max(q.y, p0.y) + up, q.z + fz * ahead + rz * out] : [p0.x + fx * ahead + rx * out, p0.y + up, p0.z + fz * ahead + rz * out]);
        D = createDirector(W); D.take(); ui.cine(true);
        // (a phone held upright, 27 Nov review: through the cutscenes' landscape band the jump was a strip across the
        // middle of the screen, the Kastell small in it. Upright (js/cameras.js portK) the shot fills the tall screen
        // (band: false) at a lens that sees PORT_HFOV degrees across, its look point pulled in onto the car (PORT_LEAD m
        // ahead of it) so the car, side on, stays in that narrower width: the car about half the frame's width, the
        // river under it and the towers over it in the height. Landscape (portK 0): the shot exactly as before)
        const cs = W.app.cameraSystem, pk = cs && cs.portK ? cs.portK() : 0, PORT_HFOV = 34, PORT_LEAD = 1.5;
        const fovL = o.fov ?? 44, aspect = (cs && cs.camera && cs.camera.aspect) || 16 / 9;
        const fovP = Math.min(80, (2 * Math.atan(Math.tan((PORT_HFOV * Math.PI) / 360) / Math.min(1, aspect)) * 180) / Math.PI);
        const leadK = lead + (PORT_LEAD - lead) * pk;
        D.camera = { pos: lensAt(p0), look: [p0.x + fx * leadK, p0.y + 0.9, p0.z + fz * leadK], fov: fovL + (fovP - fovL) * pk, roll: 0, ...(pk > 0 ? { band: false } : {}) };
        // (a black car over a dark river at night reads only by its lamps: the cutscenes' key light (keyL, in the scene from
        // the start, nothing rebuilt) lent to it, cool as the moon, over it on the lens's side; `key` its strength)
        keyL.color.set('#C8D6FF'); keyL.distance = 16; keyL.intensity = o.key ?? 60;
        // (the far bank's bridge houses stand at the far hinge: the lens flies with the car only as far as FAR_STOP m short
        // of it, then holds there over the river and cranes up CRANE m, so it looks over the houses at the landing)
        const farHinge = Math.max(((s.ax - p0.x) * fx + (s.az - p0.z) * fz), ((s.bx - p0.x) * fx + (s.bz - p0.z) * fz));
        const FAR_STOP = 9, CRANE = 9; // (27 Nov: 4 and 6 left the far corner's bridge house roof filling the bottom of the landing, worst on a phone)
        // (the landing, 27 Nov review: held over the river while the Kastell rolled on 30 m and more, the black car went
        // to a few dark pixels on a dark street. Once the lens holds, it zooms after the car so it keeps the size it had
        // in the frame when the lens stopped (to LAND_FOV at the tightest), its look point pulled in onto the car as it
        // does, and the key comes round to the lens's side of the car, nearer and stronger (LAND_KEY), with a reach
        // long enough to light the whole body: its roof, its flank and the road round it read against the street)
        const fov0 = D.camera.fov, LAND_FOV = 16 * (fov0 / fovL), LAND_KEY = 1.9;
        let hold = null, lift = 0, d0 = 0;
        const _k = new THREE.Vector3();
        D.onFrame = (dt = 1 / 60) => { const q = car.position; let L0 = lensAt(q);
          if (track && !hold && (L0[0] - p0.x) * fx + (L0[2] - p0.z) * fz > farHinge - FAR_STOP) { hold = L0; d0 = Math.max(4, Math.hypot(q.x - L0[0], q.y - L0[1], q.z - L0[2])); }
          if (hold) { L0 = hold; lift += (CRANE - lift) * Math.min(1, dt * 2.5); }
          const pos = [L0[0], L0[1] + lift, L0[2]];
          D.camera.pos = pos;
          if (!hold) {
            D.camera.look = [q.x + fx * leadK, q.y + 0.9, q.z + fz * leadK];
            keyL.position.set(q.x + rx * out * 0.45 - fx * 2, q.y + 3.5, q.z + rz * out * 0.45 - fz * 2);
            return;
          }
          const d = Math.max(d0, Math.hypot(q.x - pos[0], q.y - pos[1], q.z - pos[2])), k = d0 / d;
          D.camera.fov = Math.max(LAND_FOV, (2 * Math.atan(Math.tan((fov0 * Math.PI) / 360) * k) * 180) / Math.PI);
          D.camera.look = [q.x + fx * leadK * k, q.y + 0.7, q.z + fz * leadK * k];
          _k.set(pos[0] - q.x, 0, pos[2] - q.z).normalize();
          keyL.position.set(q.x + _k.x * 4.5, q.y + 3.2, q.z + _k.z * 4.5);
          keyL.distance = 22; keyL.intensity = (o.key ?? 60) * LAND_KEY; };
        M.log.push(['jump', s.name, +L.vy.toFixed(1), +(car.speed || 0).toFixed(1)]);
        W.jumpShot = { span: s.id, at: performance.now(), vy: L.vy, speed: car.speed, lens: D.camera.pos };
        return false;
      }
      if (!landed && !L) landed = now();
      // (held a beat on the landing, then handed back; never longer than 9 s)
      if ((landed && now() - landed > (o.hold ?? 0.6) * 1000) || now() - start > 9000) { if (W.jumpShot) W.jumpShot.landed = { at: performance.now(), x: car.position.x, z: car.position.z, wet: !!car.wet }; release(); return true; }
      return false;
    }, tok).catch(() => release());
  }
  STEPS.cutscene = async (d, t) => {
    // (Goonstown C4: an unmask a shot early, off her face; a bare face not ready for a close single seen wider: act2-rules.js)
    if (Array.isArray(d.shots)) { const sh = unmaskShots(d.shots); if (sh !== d.shots) d = { ...d, shots: sh }; }
    await wrapSpan(t);
    if (d.bridge) bridgeCue(d.bridge); // (the M8 jump's leaves rising under the shots)
    // (a kerb scene is played on foot at the kerb: out of the car he arrived in (M04's bag after the chase, at the wheel))
    if (d.place) { const p = placeOf(d.place); putPlayer(p, inCar() && !d.kerb ? 'car' : 'walk'); }
    // (in a set: its room and its people; else on the street with the traffic held)
    if (d.set && typeof d.set === 'object') {
      // (into a set (a room of its own, off the street): a dip to black while it is built and compiled, the HUD out
      // behind it; from a set held on screen (linger) too, never the street between. ST1's first frame had the radar,
      // the street's name and TAKEDOWN READY over it, the frames held while the stage compiled)
      hudOutNow();
      await ui.fade(1, 0.25); ui.cine(true); ui.objective(null);
      if (linger) await endLinger(false);
      try { await setsOf().prepare({ cut: d.set }, { prime: true }); } catch (err) { console.warn('[storyrun] set', err); }
      // (1 Dec: a set that did not come up is built again once, from nothing (a half-made one let go first); a scene is
      // never played on the street in place of its room: its lenses would go to its people's bodies wherever the cast
      // keeps them (prewarm(): hidden 60 m under the street, all on one spot))
      if (!setRun?.has?.('cut')) {
        console.warn('[storyrun] set: not built, again', M?.def?.id, M?.def?.steps?.[M.i]?.id);
        try { await setRun?.release(); } catch {}
        try { await setsOf().prepare({ cut: d.set }, { prime: true }); } catch (err) { console.warn('[storyrun] set (again)', err); }
        M?.log.push(['set-again', !!setRun?.has?.('cut')]);
      }
      ui.fade(0, 0.35);
      // (hwsr cinema-s3: a set cutscene's `linger: [step types]` holds its room on its last frame through the next steps
      // of those types (M05's wake in Room 1412 under the voicemail and Jake's answer; M06's kitchen under Doug's call))
      // (hwsr cinema-s5: `linger: true` holds it through the next call (M11's 08:00 call in Room 1412))
      const hold = staysInSet() || !!M?.holdSet;
      const keep = hold || !!d.linger;
      let held = false;
      try { await shotList(d.shots, t, { set: 'cut', hold: keep }); held = keep && !!setRun?.active; }
      finally { if (held) { startLinger(); if (d.linger) linger.also = new Set([].concat(d.linger === true ? ['call'] : d.linger)); } else await setRun?.release(); }
      return;
    }
    // (board: { back, side, speed, after }: the hero starts on foot `back` m behind the car (`side` m across), and walks
    // to its door and gets in under the shots, wagmi/game.js getIn at a cutscene's pace; the step ends with him in.
    // Mandi's Revenge OF-1, 29 Nov: the owner's opening, her walk to the Kastell with the lens rising from her heels)
    const boarding = d.board ? boardStart(d.board) : null;
    const free = holdStreet();
    if (!boarding) try { toPavement(); } catch (err) { console.warn('[storyrun] pavement', err); }
    // (a house front the scene's place needs, built against the buildings there and the people stood at it: FRONTS)
    if (!boarding) try { await stageFront(d); } catch (err) { console.warn('[storyrun] frontage', err); }
    // (s2q1: a lot the scene's place needs, built where he stands, the people on its marks: LOTS)
    if (!boarding) try { await stageLot(d); } catch (err) { console.warn('[storyrun] lot', err); }
    // (a scene played at the kerb beside his car (`kerb`): the car, him and its people stood in the kerb's frame;
    // and the scene's own cars, parked in it for its shots: sceneCars)
    const kf = !boarding && d.kerb && !inCar() ? kerbStage(d.kerb) : null;
    const sc = boarding ? [] : await sceneCars(d.cars, kf);
    try {
      // (a board under the mission's title card: placed behind it, the walk and the lens held till it has cleared)
      if (boarding) { const hold = d.board.hold ?? (M?.i === 0 || M?.def?.steps?.[0] === d ? 2.7 : 0); if (hold > 0) await delay(hold, t); boarding.start(); }
      await shotList(d.shots, t); if (boarding) await boarding.done(t);
    } finally { free(); M.kerbF = null; for (const c of sc) if (!c.keep) { app.scene.remove(c.obj); if (c.name && M.parked.get(c.name) === c.T) M.parked.delete(c.name); } }
  };
  // a scene at the kerb by his car (a cutscene's `kerb`: { car: { along } | false, hero: { along, out, face }, people:
  // { <name>: { along, out, face } } }): the kerb nearest him (the road's edge), his car parked against it (`along` m
  // down it from where he stood, in the lane, the way the traffic on that side goes), him and the scene's people on the
  // pavement `out` m from the kerb line and `along` m down it from the car's middle, each turned to `face` (a name, or
  // degrees off the kerb's way). Mission 03's coffee at the Clift's kerb, M04's van and bag: Det. Doug at his
  // interceptor with Jake across it; toPavement had walked them 11 m off it, the car out of every shot (s2r0-slice-23)
  function kerbStage(o) {
    const net = app.trafficSystem?.network, J = { x: P.position.x, z: P.position.z };
    let best = null;
    for (const ed of net?.edges || []) { if (!ed.len) continue; const qx = J.x - ed.sx, qz = J.z - ed.sz, al = qx * ed.dx + qz * ed.dz; if (al < -4 || al > ed.len + 4) continue; const lat = qx * ed.rx + qz * ed.rz; if (Math.abs(lat) - (ed.half || 4) < -0.5) continue; if (!best || Math.abs(lat) - (best.ed.half || 4) < Math.abs(best.lat) - (best.ed.half || 4)) best = { ed, lat, al }; }
    if (!best) return null;
    const { ed, lat, al } = best, sg = Math.sign(lat) || 1, half = ed.half || 4;
    // (the way the cars against this kerb go: the kerb on their right)
    const fx = ed.dx * sg, fz = ed.dz * sg, nx = ed.rx * sg, nz = ed.rz * sg, h = Math.atan2(fx, fz);
    const ox = ed.sx + ed.dx * al + ed.rx * sg * half, oz = ed.sz + ed.dz * al + ed.rz * sg * half;
    const c0 = o.car === false ? 0 : +(o.car?.along || 0);
    const at = (along, out) => ({ x: ox + fx * (c0 + along) + nx * out, z: oz + fz * (c0 + along) + nz * out });
    const faceTo = (q, f, self) => { if (typeof f === 'number') return h + (f * PI) / 180; const t = f === 'car' ? at(0, -1.05) : f && f !== self ? spotOf[f] : null; return t ? Math.atan2(t.x - q.x, t.z - q.z) : h; };
    const spotOf = {};
    const hero = o.hero || {}, pq = at(+hero.along || 0, hero.out ?? 0.9); spotOf[heroName] = pq; spotOf.player = pq;
    const ppl = Object.entries(o.people || {}).map(([n, v]) => { const nm = castName(n), q = at(+v.along || 0, v.out ?? 0.9); spotOf[nm] = q; spotOf[n] = q; return [nm, v, q]; });
    if (o.car !== false) { const c = at(0, -1.05); putAt(W, { car: [c.x, c.z, h] }); }
    putAt(W, { dan: [pq.x, pq.z, faceTo(pq, hero.face, 'player')] });
    for (const [nm, v, q] of ppl) { const f = cast.get(nm); if (f && f.root.visible) f.at(q.x, q.z, faceTo(q, v.face, nm)); }
    app.cameraSystem.resetForTeleport?.();
    M.log.push(['kerb', Math.round(ox), Math.round(oz), +h.toFixed(2)]);
    return (M.kerbF = { at, h });
  }
  // a street scene's cars (a cutscene's `cars`: [{ car: 'hotel/white-van' | a city body | a world's ride, color, name,
  // fwd, right (m from where the hero stands, in his frame: fwd along his heading, right to his right), yaw (degrees off
  // his heading), keep (left parked after the scene, else put away as it ends) }]): M04's white van at the SoMa kerb and
  // stopped against the bollard under the freeway (the story: "two men in hi-vis run out with a duffel into a white van";
  // "the van stops against a bollard"), the scene's lenses see it and their lines go round it (carBoxes)
  // (in a kerb scene, kf: a car's `along` m down the kerb from his car's middle and `out` m from the kerb line (-1.05, the
  // default, its middle in the lane against the kerb), turned `yaw` off the kerb's way)
  async function sceneCars(list, kf = null) {
    const out = [];
    for (const x of [].concat(list || [])) {
      if (!x || typeof x !== 'object' || !x.car) continue;
      // (a car written in a kerb's frame with no kerb found: left out, never parked on him)
      if (!kf && x.along != null) continue;
      try {
        const T = await towCar({ car: x.car, color: x.color, siren: !!x.beacons }), e = cm.getActiveEntity(); // (hwsr cinema-s5: `beacons` lights a parked car's bar, no siren sound)
        let h = e.heading, px, pz;
        if (kf) { const q = kf.at(+x.along || 0, x.out ?? -1.05); px = q.x; pz = q.z; h = kf.h; }
        else { const r = +x.right || 0, f = +x.fwd || 0; px = e.position.x - Math.cos(h) * r + Math.sin(h) * f; pz = e.position.z + Math.sin(h) * r + Math.cos(h) * f; }
        T.obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        T.obj.position.set(px, cm.getGroundHeight(px, pz, 'car'), pz); T.obj.rotation.set(0, h + ((+x.yaw || 0) * PI) / 180, 0);
        T.obj.name = 'wagmi-parked'; app.scene.add(T.obj);
        // (hwsr cinema s6: `hazards`, its amber corner lamps blinking as the robotaxi's do while it waits at a kerb
        // (robotaxi.js buildLamps); `hidden`, parked out of sight until a shot's act { show: name })
        if (x.hidden) T.obj.visible = false;
        if (x.hazards) try { const R = await importRetry(() => import('./robotaxi.js')); const lp = R.buildLamps(+x.len || 2.3, +x.half || 0.9); T.obj.add(lp.L, lp.R);
          const tk = setInterval(() => { const on = Math.floor(performance.now() / 450) % 2 === 0; lp.L.visible = on; lp.R.visible = on; }, 90);
          const undo = new THREE.Object3D(); undo.removeFromParent = () => { clearInterval(tk); return undo; }; (M.props ||= []).push(undo); } catch (err) { console.warn('[storyrun] hazards', err); }
        const name = x.name || null; if (name) { const old = M.parked.get(name); if (old) app.scene.remove(old.obj); M.parked.set(name, T); }
        out.push({ obj: T.obj, T, name, keep: !!x.keep });
      } catch (err) { console.warn('[storyrun] scene car', x.car, err); }
    }
    return out;
  }
  // (a landmark model's walls for a lens's line: lensguard.js landmarkSight, made on first use)
  let lmS = null; const lmSight = () => lmS || (lmS = landmarkSight(app.scene));
  // the street's poles and trunks for a cutscene's lens (lensguard.js), made on first use
  let polesG = null;
  const streetPoles = () => polesG || (polesG = createLensGuard({ app, cm, sight: null, groupName: cityWorld?.sceneGroups?.streetDetails || null }));
  // a place whose scene needs a house front the city does not have (frontage.js): Jake and Dana's door on Guerrero St
  // (Mission 02, the 05:15 slice review: "Dana stands in a plaza, with no house, door or porch behind her"). The front is
  // stood against the nearest building on the far side of the pavement from the road, its stairs' foot in front of the
  // hero; who answers the door (`at`) stands at its foot, the hero on the pavement facing them, the rest by the kerb.
  // Built once a mission (M.front), put away with the mission's props
  // (door: who answers opens it that far (rad) and stands in it, on the threshold, a hand flat on the jamb; barefoot, a
  // pencil in the hair: Mission 02's "Dana, barefoot, a pencil through her hair, her hand flat on the frame so it only
  // opens a foot", the characters crew 30 Nov. The hero a step off the stairs, the doorstep his bag's: the cutscene's
  // acts carry and put it, streetAct)
  // (round 2, 12: barefoot took her feet away (the forge leaves no feet under the shoes: ragged jean hems over nothing) and
  // the pencil lay flat across her crown like a halo; she keeps her sneakers, the pencil is gone, and her free hand is on
  // her hip: a guarded doorway, not a mannequin's splayed hand)
  // (C3.2, the owner: "at the door her pose twists badly: hand behind her hip, torso bent, head cocked". The hand on the hip
  // reached behind her waist past the leaf and pulled the chest round with it: gone, her free arm hangs in her own idle; the
  // hand on the jamb stays)
  const FRONTS = { 'jake-house': { at: 'Dana', seed: 1482, door: 0.6, barefoot: false, hair: null, hip: null } };
  // (hwsr places-3: o.buildOnly builds the front at o.from (a mission that starts at the house: M14's start, double-back
  // and departure) without anyone at its door, in the car or not)
  async function stageFront(d, o = {}) {
    const key = String(d.place || '').replace(/^@/, ''), spec = FRONTS[key];
    if (!spec || (inCar() && !o.buildOnly)) return;
    const e = cm.getActiveEntity(), J = o.from || { x: e.position.x, z: e.position.z };
    if (!M.front || M.front.key !== key) {
      const net = app.trafficSystem?.network;
      // (the road nearest him: its way along and the side he is on)
      let best = null;
      for (const ed of net?.edges || []) { if (!ed.len) continue; const qx = J.x - ed.sx, qz = J.z - ed.sz, al = qx * ed.dx + qz * ed.dz; if (al < -6 || al > ed.len + 6) continue; const lat = qx * ed.rx + qz * ed.rz; if (!best || Math.abs(lat) < Math.abs(best.lat)) best = { ed, lat }; }
      const n = best ? { x: best.ed.rx * Math.sign(best.lat || 1), z: best.ed.rz * Math.sign(best.lat || 1) } : { x: -Math.sin(e.heading || 0), z: -Math.cos(e.heading || 0) };
      // (away from the road to the first building: its face)
      let F = null;
      // (a metre out from its collision outline: the city's bay windows and stoops stand out past it, and showed through)
      for (let k = 0.5; k <= 14; k += 0.25) { const x = J.x + n.x * k, z = J.z + n.z * k; if (reach.inside(x, z)) { F = { x: x - n.x * 1.3, z: z - n.z * 1.3 }; break; } }
      if (!F) F = { x: J.x + n.x * 3.2, z: J.z + n.z * 3.2 };
      const out = { x: -n.x, z: -n.z }, h = Math.atan2(out.x, out.z), ax = { x: Math.cos(h), z: -Math.sin(h) };
      const { buildRowhouse, placeFrontage } = await importRetry(() => import('./frontage.js'));
      // (lit for the hour: the porch light and the rooms on from the golden hour's end, off by day)
      const night = (() => { let hr = null; try { hr = W.hwClock?.dayHour?.().hour; } catch {} if (typeof hr !== 'number') return true; hr = ((hr % 24) + 24) % 24; return hr >= 18.5 || hr < 6.5; })();
      // (as tall as the building behind it, so none of it shows over the top: a floor for every 3 m of it)
      let behindTop = 0; try { for (const c of cm.nearColliders(F.x + n.x * 3, F.z + n.z * 3, 5)) if (!c.carOnly && Number.isFinite(c.maxY)) behindTop = Math.max(behindTop, c.maxY); } catch {}
      const gy0 = cm.getGroundHeight(F.x, F.z, 'person') || 0, floors = behindTop ? Math.round((behindTop - gy0 - 3.4) / 3.0) : 1;
      const litK = (() => { let hr = null; try { hr = W.hwClock?.dayHour?.().hour; } catch {} return typeof hr === 'number' ? duskLit(hr) : 1; })();
      const B = buildRowhouse({ night, lit: litK, seed: spec.seed, floors });
      try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
      // (its stairs' foot in front of where he stood: the front slid along the street by the foot's offset)
      // (slid along the street, a step at a time either way, off a street tree or a pole standing in its arch's mouth or
      // in front of its garage: the first spot whose front has none within reach, still against a building)
      const foot = B.marks.stairFoot[0];
      let slide = 0;
      { const pg = streetPoles(), blockedAt = (sl) => { const cx = F.x + ax.x * sl, cz = F.z + ax.z * sl; for (const o of pg.near(cx - 6, cz - 6, cx + 6, cz + 6)) { if (o.r > 0.35) continue; const dx = o.x - cx, dz = o.z - cz, along = dx * ax.x + dz * ax.z, outw = dx * out.x + dz * out.z; if (outw > -0.2 && outw < 4.4 && along > -2.6 && along < 2.6) return true; } return false; };
        const walled = (sl) => { const x = F.x + ax.x * sl + n.x * 1.5, z = F.z + ax.z * sl + n.z * 1.5; return reach.inside(x, z); };
        for (const sl of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 7.5, -7.5]) if (!blockedAt(sl) && walled(sl)) { slide = sl; break; } }
      const at = { x: F.x + ax.x * (slide - foot), z: F.z + ax.z * (slide - foot) }, gy = cm.getGroundHeight(at.x, at.z, 'person') || 0;
      app.scene.add(B.group);
      const pl = placeFrontage(B, { at, out, y: gy });
      (M.props ||= []).push(B.group);
      // (the street trees standing in its footprint or in front of its entry, hidden while it stands: trees.js treeHide)
      { const N = window.NYC, pts = [], foot0 = pl.stairFoot, c = { x: at.x, z: at.z };
        for (const [al, ow] of [[-4.4, -2.2], [4.4, -2.2], [-4.4, 0.7], [4.4, 0.7], [-11, -2.2], [11, -2.2], [-11, 0.2], [11, 0.2]]) pts.push([c.x + ax.x * al + out.x * ow, c.z + ax.z * al + out.z * ow]);
        for (const [al, ow] of [[-2.3, 0], [2.3, 0], [-2.3, 3.4], [2.3, 3.4]]) pts.push([foot0[0] + ax.x * al + out.x * ow, foot0[2] + ax.z * al + out.z * ow]);
        const R = { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])) };
        if (N) { N.treeHide = [...(N.treeHide || []), R]; N.treeHideV = (N.treeHideV || 0) + 1; }
        const undo = new THREE.Object3D(); undo.removeFromParent = () => { if (N?.treeHide) { N.treeHide = N.treeHide.filter((x) => x !== R); N.treeHideV = (N.treeHideV || 0) + 1; } return undo; };
        M.props.push(undo); }
      M.front = { key, pl, out, ax };
      console.info('[storyrun] frontage', key, Math.round(at.x), Math.round(at.z), 'out', out.x.toFixed(2), out.z.toFixed(2), best ? 'road' : 'no road');
    }
    if (o.buildOnly) return;
    // the people at it: whoever answers the door at the foot of the stairs, the hero facing them, the rest by the kerb
    const { pl, out, ax } = M.front, foot = pl.stairFoot, h = pl.heading;
    const who = cast.get(castName(spec.at));
    const inDoor = !!(spec.door && pl.threshold && pl.openDoor);
    if (inDoor) {
      pl.openDoor(spec.door);
      if (who?.at) { who.at(pl.threshold[0], pl.threshold[2], h); who.root.position.y = pl.threshold[1]; }
      if (who?.root) {
        // (her own clip's idle, not the folded arms she waits in: one hand is on the door)
        who.fidget = null; try { who.play?.('idle'); } catch {}
        if (spec.barefoot) who.root.traverse((o) => { if (o.isMesh && /^(sneakers|shoes|boots|work-boots|heels|flats|slides)/.test(o.material?.name || '')) o.visible = false; });
        if (spec.hair && !who.pencil) { const pc = wardrobe.thing(spec.hair); if (pc) who.pencil = wardrobe.onHead(who, pc, [0.03, 0.085, -0.095], [0.95, 0.2, 1.05]); }
        const jamb = new THREE.Vector3(...pl.jamb), pole = new THREE.Vector3();
        // (the hand flat on the jamb at shoulder height, the elbow out and down; the feet not planted (she stands on the
        // threshold, over the street's ground))
        who.noPlant = true;
        who.post = who.frontPost = () => { const B = who.bones; if (!B?.upperarm01_L) return; B.upperarm01_L.getWorldPosition(pole); pole.y -= 0.35; pole.x += Math.cos(h) * 0.35; pole.z -= Math.sin(h) * 0.35;
          // (round 3, the critics' 12, the cause: the jamb's mark is the frame's street face, and she stands 20-30 cm back
          // in the doorway: her hand sent to it came out in front of her own chest, palm to the street, fingers splayed:
          // the "claw at her chest" of loop 2 (frontPost itself ran every frame). Now the hand goes to the jamb at her
          // shoulder's own depth, at least 30 cm out to her left, the palm flat on it (the back of the hand to her middle),
          // the fingers up)
          try { const fw = new THREE.Vector3(Math.sin(h), 0, Math.cos(h)), lf = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)), sh = B.upperarm01_L.getWorldPosition(new THREE.Vector3());
            // (hwfix 1 Dec, the owner's 6.webp: "wife doesn't even show her arm". On the standard body (her shoulders at
            // their own width) the 30 cm out to her left from the jamb's line put the hand past the jamb, inside the
            // wall: the whole arm behind the casing from the street. Now she stands far enough from the jamb (moved
            // once along the threshold, at most 20 cm, toward the opening's middle) that it is 28 cm out to her left,
            // and the hand is on the jamb's inside face, 5 cm back from its street face: in the opening, seen)
            let d = jamb.clone().sub(sh), lat = d.dot(lf);
            if (!who.jambSet) { who.jambSet = true; const mv = Math.min(0.2, Math.max(0, 0.28 - lat)); if (mv > 0) { who.root.position.addScaledVector(lf, -mv); who.root.updateMatrixWorld(true); B.upperarm01_L.getWorldPosition(sh); d = jamb.clone().sub(sh); lat = d.dot(lf); } }
            const t = jamb.clone().addScaledVector(fw, -0.05).addScaledVector(lf, -0.035);
            t.y = Math.min(t.y, sh.y + 0.02);
            const pl = sh.clone().addScaledVector(lf, 0.3).addScaledVector(fw, -0.25); pl.y -= 0.35;
            armTo(B, 'L', t, pl, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); wardrobe.orientHand(B, 'L', new THREE.Vector3(0, 1, 0).addScaledVector(fw, 0.15).normalize(), lf.clone().negate(), 0.9); wardrobe.grip?.(B, 'L', 0.12, { thumb: 0.2, index: 0.1 }); } catch {}
          // (C3.4, the owner: "Dana is missing an arm". With no hand on the hip (spec.hip null since C3.2) her right arm stayed
          // where the idle clip holds it, the forearm across her middle inside the torso: only the hand showed, at her jeans.
          // It hangs at her side now: the hand down by her thigh, 10 cm out from her side and a little forward, the elbow back)
          if (!spec.hip && B.upperarm01_R) try { const fw = new THREE.Vector3(Math.sin(h), 0, Math.cos(h)), rt = new THREE.Vector3(-Math.cos(h), 0, Math.sin(h)), sh = B.upperarm01_R.getWorldPosition(new THREE.Vector3());
            const t = sh.clone().addScaledVector(rt, 0.1).addScaledVector(fw, 0.04); t.y -= 0.58;
            const pl = sh.clone().addScaledVector(rt, 0.12).addScaledVector(fw, -0.3); pl.y -= 0.3;
            armTo(B, 'R', t, pl, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); } catch {}
          // (the other hand on her hip: the heel of the hand at the waist's side, the fingers forward and down, the elbow
          // out to the side and a little back)
          // (hwfix 1 Dec: the standard bodies have no 'pelvis' bone, only pelvis_L / pelvis_R (the hip joints), so this never
          // ran and her right arm hung in the idle clip's place, inside her torso's width: no arm seen from the street. The
          // hips' middle stands for the pelvis)
          const pv = B.pelvis ? B.pelvis.getWorldPosition(new THREE.Vector3()) : B.pelvis_L && B.pelvis_R ? B.pelvis_L.getWorldPosition(new THREE.Vector3()).add(B.pelvis_R.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5) : null;
          if (spec.hip && pv) try { const sd = spec.hip, sx = sd === 'R' ? 1 : -1, rt = new THREE.Vector3(-Math.cos(h) * sx, 0, Math.sin(h) * sx), fw = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
            // (hwfix 1 Dec: the hand a little forward of the waist and the elbow out and a little forward of her body's
            // plane, clear of the open leaf that swings in on her right, so the arm reads from the street)
            const hp = pv.clone().addScaledVector(rt, 0.17).addScaledVector(fw, 0.05); hp.y += 0.09;
            const el = hp.clone().addScaledVector(rt, 0.3).addScaledVector(fw, 0.08); el.y += 0.12;
            armTo(B, sd, hp, el, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); wardrobe.orientHand(B, sd, new THREE.Vector3(0, -1, 0).addScaledVector(fw, 0.6).normalize(), rt.clone(), 0.8); } catch {} };
      }
      M.front.doorstep = pl.doorstep;
    } else if (who?.at) who.at(foot[0], foot[2], h);
    const jOut = inDoor ? 1.05 : 1.9, jx = foot[0] + out.x * jOut - ax.x * 0.35, jz = foot[2] + out.z * jOut - ax.z * 0.35;
    putAt(W, { dan: [jx, jz, h + Math.PI] });
    let k = 0;
    for (const nm of M?.npcs || []) {
      const f = cast.get(nm); if (!f || f === who || !f.root?.visible) continue;
      const x = foot[0] + out.x * (1.5 + k * 0.4) - ax.x * (2.1 + k * 1.1), z = foot[2] + out.z * (1.5 + k * 0.4) - ax.z * (2.1 + k * 1.1);
      f.at(x, z, Math.atan2(foot[0] - x, foot[2] - z)); k++;
    }
    app.cameraSystem.resetForTeleport?.();
  }
  // (s2q1, places) Hotel Week's own street places (lots-hw.js), each built in a frame on the city's street: its origin at
  // the kerb, local x along the street, local z away from the road (a turn of the frame, never a mirror). Mission 03:
  //   - 'cold-storage': the cold-storage building on the water side of Terry A. Francois Blvd at the dock's place, its
  //     end wall and side door facing the stake-out's car, the dock along the boulevard; built as the mission starts
  //   - 'hyde-st': the envelope stop's stoop, bins and kerb furniture where the car pulls over, and the people standing
  //     about there in twos and threes (the city's own people, PersonCrowd, idle), the walkers kept off that pavement
  //   - 'station': the station's back lot, built when the line-up begins, where Jake gets out (his side of the street):
  //     the fence and gate, the lot, the station's back wall and door, the bins, the patrol cruiser with the bag on its
  //     hood; Jake, Doug, Teo and Boyd stood on its marks (M.front: a lens may name its marks, as a house front's)
  // The city's building parts and street trees standing in a place's footprint are put away while it stands, and every
  // thing put back with the mission's props
  //   - 'clift-kerb' (s2q2): M03's coffee on the Clift's kerb on Geary (its place named 'Geary St at Taylor St', hw-world.mts
  //     CLIFT_KERB): the kerbstone and gutter, the valet's stand and sign, two box planters, people walking past both sides of
  //     Geary, the kerb's parked cars; the city's parking meters along it put away (lots-hw.js buildCliftKerb)
  const LOTS = { 'cold-storage': { ref: '@cold-storage-dock', street: /TERRY/i, seed: 4201 }, 'hyde-st': { ref: '@hyde-st', seed: 4301 }, station: { ref: '@station', seed: 4101 },
    'clift-kerb': { named: 'Geary St at Taylor St', street: /GEARY/i, seed: 4401 },
    // (hwsr places-2: Act II's lots: Price's glass house on Broadway (M08) and the lot under the bridge at Fort Point (M10))
    'glass-house': { ref: '@glass-house', street: /BROADWAY/i, seed: 4501 }, 'bridge-lot': { ref: '@bridge-lot', seed: 4601, fixed: true },
    // (hwsr places-2, S4-P8: Night Five's bus stop on Geary, the mission's start)
    'night-stop': { ref: '@night-stop', street: /GEARY/i, seed: 4701, start: true },
    // (hwsr places-2, S4-P5: the clinic's front on Post St, Mission 09's give blood)
    'post-clinic': { ref: '@post-clinic', street: /POST/i, seed: 4801 },
    // (hwsr places-2, s3 03: Bay Mercy's entrance where the Waymo stops, Pine & Franklin)
    hospital: { ref: '@hospital', seed: 4901, front: 'hospital' },
    // (hwsr places-3, Act III: Auntie's Auto Body under I-280 at 16th (M11, M12's start), lots-hw.js buildBodyShop; and the
    // water's edge by the cold storage (M13's finale), lots-hw.js buildPierEnd, found from the lot's side door at run time)
    'body-shop': { ref: '@body-shop', street: /16TH/i, seed: 4402 }, 'water-edge': { ref: '@water-edge', seed: 4901 },
    // (and M14's corner grocery at Valencia & 15th, lots-hw.js buildCornerGrocery, on the kerb at the place)
    'corner-grocery': { ref: '@corner-grocery', street: /VALENCIA/i, seed: 4601 },
    // (M12's stand-off at City Hall at night: lots-hw.js buildCityHallNight on the Polk St pavement before the steps, M12 only)
    'city-hall': { ref: '@city-hall', street: /POLK/i, seed: 4501, only: 'M12' } };
  // (the street at a point: its nearest edge (by name when given), the point's side of it and the kerb's frame there)
  function streetFrame(x, z, streetRe = null, side0 = 0) {
    const net = app.trafficSystem?.network; let best = null;
    for (const ed of net?.edges || []) { if (!ed.len || (streetRe && !streetRe.test(ed.name || ''))) continue; const qx = x - ed.sx, qz = z - ed.sz, al = qx * ed.dx + qz * ed.dz; if (al < -8 || al > ed.len + 8) continue; const lat = qx * ed.rx + qz * ed.rz; if (!best || Math.abs(lat) < Math.abs(best.lat)) best = { ed, lat, al }; }
    if (!best) return null;
    // (a point on the lane itself (a place is laid on its lane): the kerb on the lane's right, where a car pulls over)
    const { ed } = best, side = side0 || (Math.abs(best.lat) < 0.5 ? 1 : Math.sign(best.lat)), n = { x: ed.rx * side, z: ed.rz * side }, half = ed.half || 6;
    // (the kerb: a little past the road's half width, where the city's sidewalk map starts, if it says)
    let kerb = half + 0.2; try { for (let k = half - 1; k <= half + 4; k += 0.1) { if (net.onSidewalk?.(ed.sx + ed.dx * best.al + n.x * k, ed.sz + ed.dz * best.al + n.z * k)) { kerb = k; break; } } } catch {}
    const O = { x: ed.sx + ed.dx * best.al + n.x * kerb, z: ed.sz + ed.dz * best.al + n.z * kerb };
    const h = Math.atan2(n.x, n.z), xdir = { x: Math.cos(h), z: -Math.sin(h) };
    return { ed, al: best.al, lat: best.lat, side, n, half, kerb, O, h, xdir, road: 2 * kerb };
  }
  const lotW = (F, lx, lz) => ({ x: F.O.x + F.xdir.x * lx + F.n.x * lz, z: F.O.z + F.xdir.z * lx + F.n.z * lz });
  // (the city's building parts and street trees in a local rect of a frame, put away until the mission ends)
  function clearFootprint(F, x0, x1, z0, z1, key) {
    const inside = (wx, wz) => { const qx = wx - F.O.x, qz = wz - F.O.z, lx = qx * F.xdir.x + qz * F.xdir.z, lz = qx * F.n.x + qz * F.n.z; return lx > x0 && lx < x1 && lz > z0 && lz < z1; };
    const hidden = [], zero = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), p = new THREE.Vector3(), cb = app.scene.children.find((o) => o.name === 'ManhattanCityBlocks');
    const sweep = () => { const ch = new Set(); cb?.traverse((o) => { if (!o.isInstancedMesh || !o.geometry?.attributes?.boxBase) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); if (m4.elements[0] === 0 && m4.elements[5] === 0) continue; p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); if (!inside(p.x, p.z)) continue; hidden.push({ o, i, m: m4.clone() }); o.setMatrixAt(i, zero); ch.add(o); } }); for (const o of ch) o.instanceMatrix.needsUpdate = true; };
    sweep();
    const N = window.NYC, pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([a, b]) => lotW(F, a, b)), R = { x0: Math.min(...pts.map((q) => q.x)), x1: Math.max(...pts.map((q) => q.x)), z0: Math.min(...pts.map((q) => q.z)), z1: Math.max(...pts.map((q) => q.z)) };
    if (N) { N.treeHide = [...(N.treeHide || []), R]; N.treeHideV = (N.treeHideV || 0) + 1; }
    // (the city writes its instances again as the lens moves: swept again every second while it stands)
    const tk = setInterval(() => { try { sweep(); } catch {} }, 1000);
    const undo = new THREE.Object3D(); undo.name = 'hw-lot-undo-' + key;
    undo.removeFromParent = () => { clearInterval(tk); const ch = new Set(); for (const x of hidden) { x.o.setMatrixAt(x.i, x.m); ch.add(x.o); } for (const o of ch) o.instanceMatrix.needsUpdate = true; hidden.length = 0; if (N?.treeHide) { N.treeHide = N.treeHide.filter((x) => x !== R); N.treeHideV = (N.treeHideV || 0) + 1; } return undo; };
    (M.props ||= []).push(undo);
  }
  function placeLot(B, F, key, mid = 8) {
    // (the frame's floor at the ground a little in from the kerb (the city's paving stands a kerb's height over the road),
    // and each of its ground pieces laid on the city's own ground under it: userData.drape, its lift)
    const q = lotW(F, 0, mid), gy = cm.getGroundHeight(q.x, q.z, 'person') || cm.getGroundHeight(F.O.x, F.O.z, 'person') || 0;
    B.group.position.set(F.O.x, gy, F.O.z); B.group.rotation.y = F.h; B.group.name = 'hw-lot-' + key; app.scene.add(B.group); (M.props ||= []).push(B.group);
    B.group.updateMatrixWorld(true);
    B.group.traverse((o) => { if (!o.isMesh || o.userData.drape == null) return; const pa = o.geometry.attributes.position, v = new THREE.Vector3(), inv = o.matrixWorld.clone().invert();
      for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const gyy = cm.getGroundHeight(v.x, v.z, 'person'); if (!Number.isFinite(gyy)) continue; v.y = gyy + o.userData.drape; v.applyMatrix4(inv); pa.setY(i, v.y); }
      pa.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); });
    try { app.warm?.(B.group, { hold: false }); } catch {}
    return gy;
  }
  async function stageLots(def) {
    const js = JSON.stringify(def.steps || []);
    // (the Clift's kerb first: M03 opens on it)
    for (const [key, spec] of Object.entries(LOTS).sort((a, b) => (b[0] === 'clift-kerb') - (a[0] === 'clift-kerb'))) {
      let P = null;
      if (spec.named) { const m = js.match(new RegExp(`"at":\\[(-?[\\d.]+),(-?[\\d.]+)[^\\]]*\\][^{}]*"name":"${spec.named}"`)); if (!m) continue; P = { x: +m[1], z: +m[2] }; }
      else { if (!js.includes(`"@${key}"`) && !(spec.start && def.start?.['@'] === key)) continue; try { P = placeOf(spec.ref); } catch {} }
      if (!P) continue;
      if (spec.only && def.id !== spec.only) continue;
      // (hwfix3: a fixed lot past the core opens its pocket of ground at once, before anything is built or anyone is put
      // there (a ?step= jump into M10's lot stood him at the shore's edge 4.4 km east of it: the pocket came with the lot))
      if (spec.fixed) try { const N = window.NYC; if (N && !(N.groundPockets || []).some((r) => r.key === key)) { const r = { minX: P.x - 95, maxX: P.x + 95, minZ: P.z - 95, maxZ: P.z + 95, key, early: true }; (N.groundPockets ||= []).push(r);
        const un = new THREE.Object3D(); un.removeFromParent = () => { try { N.groundPockets = (N.groundPockets || []).filter((q) => q !== r); } catch {} return un; }; (M.props ||= []).push(un); } } catch {}
      const L = await importRetry(() => import('./lots-hw.js'));
      const night = (() => { let hr = null; try { hr = W.hwClock?.dayHour?.().hour; } catch {} if (typeof hr !== 'number') return false; hr = ((hr % 24) + 24) % 24; return hr >= 19.5 || hr < 6.5; })();
      if (key === 'cold-storage') {
        const F = streetFrame(P.x, P.z, spec.street); if (!F) continue;
        // (the far pavement: from the road's other kerb to the first building across)
        let across = 0; { const m = { x: -F.n.x, z: -F.n.z }; for (let k = F.kerb + 0.5; k <= F.kerb + 16; k += 0.25) { const q = { x: F.O.x + m.x * (k + F.kerb), z: F.O.z + m.z * (k + F.kerb) }; if (reach.inside(q.x, q.z)) { across = k - 0.2; break; } } }
        const B = L.buildColdStorage({ night, seed: spec.seed, across, road: F.road, backGate: js.includes('"@water-edge"'), m13: def.id === 'M13' });
        try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
        clearFootprint(F, -70, 22, 0.5, 34, key); const gy = placeLot(B, F, key);
        // (the stake-out watches the side door: once Jake is out of the car by it (the ride over, the lines before the horn),
        // he turns to face the door and the chase lens swings round behind him on its own; once. A reset of the lens there
        // had started it overhead, looking down on the car, for the horn's first second)
        { const dm = B.marks.door, door = lotW(F, dm[0], dm[2]); let done = false;
          const tk = setInterval(() => { try { if (done || inCar() || M?.def?.steps?.[M.i]?.type === 'ridealong') return; const P = W.person, e = P?.position; if (!e || Math.hypot(door.x - e.x, door.z - e.z) > 80) return;
            done = true; clearInterval(tk); const h = Math.atan2(door.x - e.x, door.z - e.z); P.heading = h; if (P.mesh) P.mesh.rotation.y = h; } catch {} }, 200);
          const undo = new THREE.Object3D(); undo.removeFromParent = () => { clearInterval(tk); return undo; }; M.props.push(undo); void gy; }
        // (hws2q2 cinema, 06: the stake-out's mark. The horn favour's `watch` ('@cold-side-door') had resolved to an open
        // lot (the building stands in the lot's own frame, not in the city's collision), so the held view turned to the
        // nearest city wall: the tan block ACROSS the boulevard and its red front door (s2r1-06). The side door is the
        // lot's own mark now, with where the cruiser waits for it: at the far kerb, nose to the end wall 26 m along the
        // boulevard, the door ahead across the road on the driver's side, seen through the yard's chain-link at a third off
        // square (the door opens into the fenced yard: from the road it is seen through the fence or edge-on) (hotelweek.js
        // honk parks it there and holds a long lens on it))
        { const dm = B.marks.door, dc = lotW(F, dm[0] + 0.1, dm[2]), pk = lotW(F, 2.0, -F.road + 1.05);
          (M.watchMarks ||= {})['@cold-side-door'] = { x: dc.x, y: gy + 0.18 + 1.05, z: dc.z, w: 0.95, h: 2.1, along: { x: F.n.x, z: F.n.z }, face: { x: F.xdir.x, z: F.xdir.z }, gy,
            park: { x: pk.x, z: pk.z, h: Math.atan2(-F.xdir.x, -F.xdir.z) }, name: 'the cold-storage side door' }; }
        // (hwsr places-3: the story's own '@cold-side-door' (an offset off the dock's place, 14 right 6 forward) landed across
        // the boulevard by a tan block (s2r1-06). Put on the lot's own door mark: 1.8 m out on the apron, facing the red door;
        // M13's walks and door2/dock2 stand there. M03's horn keeps its watch mark above)
        M.coldLot = { F, B, gy }; if (def.id === 'M13') { exportLot('cold-storage', F, B, gy); try { W.hwColdDoor = B.openDoor; } catch {} }
        if (js.includes('"@cold-side-door"') && places.aliases) { const dm = B.marks.door, q = lotW(F, dm[0] + 1.8, dm[2]);
          places.aliases['cold-side-door'] = { at: [q.x, q.z, Math.atan2(-F.xdir.x, -F.xdir.z) * 180 / PI], name: places.aliases['cold-side-door']?.name || 'the side door with no handle on the outside' }; }
        console.info('[storyrun] lot', key, Math.round(F.O.x), Math.round(F.O.z), 'across', across.toFixed(1));
      } else if (key === 'body-shop') {
        try { await stageBodyShop(L, P, spec, night); } catch (err) { console.warn('[storyrun] lot body-shop', err); }
      } else if (key === 'corner-grocery') {
        try { const F = streetFrame(P.x, P.z, spec.street) || streetFrame(P.x, P.z); if (F) {
          let walk = 3.4; for (let k = 0.5; k <= 8; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.15; break; } }
          const B = L.buildCornerGrocery({ night, seed: spec.seed, walk }); try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
          const gy = placeLot(B, F, key, walk / 2); const mk = exportLot(key, F, B, gy);
          // (the search at the stand: the place on the pavement in front of the produce, facing it (it had been the junction's lane))
          if (places.aliases?.['corner-grocery']) places.aliases['corner-grocery'] = { at: [mk.crate[0], mk.crate[2], F.h * 180 / PI], name: places.aliases['corner-grocery'].name };
          console.info('[storyrun] lot corner-grocery', Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1)); } } catch (err) { console.warn('[storyrun] lot corner-grocery', err); }
      } else if (key === 'city-hall') {
        // (the story's @city-hall (-1440, 1037) is ordinary blocks: for M12 the place is put on the Polk St pavement before
        // the steps (the city's own City Hall arrival, civiccenter), and put back when the mission ends (M05 keeps its own))
        try { const C0 = (() => { try { return placeOf('@civiccenter'); } catch { return null; } })() || P, F = streetFrame(C0.x, C0.z, spec.street) || streetFrame(C0.x, C0.z); if (F) {
          let walk = 4.0; for (let k = 0.5; k <= 12; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.15; break; } }
          const B = L.buildCityHallNight({ night: true, seed: spec.seed, walk }); try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
          const gy = placeLot(B, F, key, 2); const mk = exportLot(key, F, B, gy, { danaCar: F.h + PI / 2, ruizCar: F.h + PI / 2, truck: F.h + PI / 2 });
          const was = places.aliases['city-hall']; places.aliases['city-hall'] = { at: [mk.jakeMark[0], mk.jakeMark[2], (F.h + PI) * 180 / PI], name: was?.name || 'City Hall on Polk St' };
          const undo = new THREE.Object3D(); undo.removeFromParent = () => { if (was) places.aliases['city-hall'] = was; else delete places.aliases['city-hall']; return undo; }; M.props.push(undo);
          console.info('[storyrun] lot city-hall', Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1)); } } catch (err) { console.warn('[storyrun] lot city-hall', err); }
      } else if (key === 'water-edge') {
        try { await stageWaterEdge(L, P, spec, night); } catch (err) { console.warn('[storyrun] lot water-edge', err); }
      } else if (key === 'station') {
        const F = streetFrame(P.x, P.z); if (F) await buildStation(L, F, spec, night);
      } else if (key === 'clift-kerb') {
        const F = streetFrame(P.x, P.z, spec.street); if (!F) continue;
        let walk = 3.0; for (let k = 0.5; k <= 8; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.15; break; } }
        // (hwsr places-2, s3 15: the hotel's door along this kerb (@halcyon-door), for the entrance's dressing on the face)
        let doorX = null; try { const D = placeOf('@halcyon-door'); const lx = (D.x - F.O.x) * F.xdir.x + (D.z - F.O.z) * F.xdir.z; if (Math.abs(lx) < 30 && def.id !== 'M03') doorX = lx; } catch {} // (Act I's M03 kerb left as shot)
        const B = L.buildCliftKerb({ night, seed: spec.seed, walk, doorX });
        try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
        const gy = placeLot(B, F, key, walk / 2);
        // (M03 opens on this kerb: compiled before the scene's first frame, or it popped in seconds into the coffee)
        try { await Promise.race([app.warm?.(B.group, { hold: true }), new Promise((r) => setTimeout(r, 4000))]); } catch {}
        // (the city's parking meters along this stretch put away while it stands: a grey box on a pole by the cruiser in 02)
        hideDetails(F, -14, 8, -1.2, walk + 0.5, /^ParkingMeter/, key);
        // (the walkers: the two on the hotel's side, and two on the far pavement across Geary)
        const far = -(F.road + 1.6);
        walkPeople([...B.walkers, [-26, far, 8, far, 1.3], [14, far - 0.8, -18, far - 0.8, 1.1]], F, gy, key);
        // (the kerb's parked cars past the hotel's loading zone, the city's own models, noses with the traffic)
        try { const SK = await importRetry(() => import('./streetkit.js')), ql = lotW(F, 0, -1.25), yr0 = cm.getGroundHeight(ql.x, ql.z, 'car'), yr = (Number.isFinite(yr0) ? yr0 : gy) - gy;
          const flip = F.xdir.x * F.ed.dx + F.xdir.z * F.ed.dz < 0;
          SK.parkedFleet(B.group, SK.kerbCars({ x0: -34, x1: 34, z: -1.2, y: yr, flip, seed: spec.seed + 9, fill: 0.8, skip: [[-16, 9]] })).catch(() => {}); } catch (err) { console.warn('[storyrun] kerb cars', err); }
        console.info('[storyrun] lot', key, Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1));
      } else if (key === 'post-clinic' || key === 'hospital') {
        let F = streetFrame(P.x, P.z, spec.street); if (!F) continue;
        let walk = null; for (let k = 0.5; k <= 10; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.1; break; } }
        if (walk == null) { const F2 = streetFrame(P.x, P.z, spec.street, -F.side); if (F2) { F = F2; for (let k = 0.5; k <= 10; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.1; break; } } } }
        const B = key === 'hospital' ? L.buildHospitalEntrance({ night, seed: spec.seed, walk: walk ?? 4.0 }) : L.buildClinicFront({ night, seed: spec.seed, walk: walk ?? 4.0 });
        try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
        const gy = placeLot(B, F, key, (walk ?? 4) / 2); hideDetails(F, -7, 7, -1.2, (walk ?? 4) + 0.5, /^ParkingMeter/, key);
        const mk = {}; for (const [k, v] of Object.entries(B.marks)) { const q = lotW(F, v[0], v[2]); mk[k] = [q.x, gy + (v[1] || 0), q.z]; } (W.hwLots ||= {})[key] = { ...mk, heading: F.h, along: Math.atan2(F.xdir.x, F.xdir.z) };
        console.info('[storyrun] lot', key, Math.round(F.O.x), Math.round(F.O.z), 'walk', String(walk));
      } else if (key === 'night-stop') {
        const F = streetFrame(P.x, P.z, spec.street); if (!F) continue;
        let walk = 4.0; for (let k = 0.5; k <= 9; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.15; break; } }
        const B = L.buildNightStop({ night: true, seed: spec.seed, walk });
        try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
        const gy = placeLot(B, F, key, walk / 2); hideDetails(F, -4, 4, -1.2, walk + 0.5, /^ParkingMeter/, key);
        const mk = {}; for (const [k, v] of Object.entries(B.marks)) { const q = lotW(F, v[0], v[2]); mk[k] = [q.x, gy + (v[1] || 0), q.z]; } (W.hwLots ||= {})[key] = { ...mk, heading: F.h, along: Math.atan2(F.xdir.x, F.xdir.z) };
        console.info('[storyrun] lot', key, Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1));
      } else if (key === 'glass-house' || key === 'bridge-lot') {
        await stageActIILot(L, key, spec, P, night);
      } else if (key === 'hyde-st') {
        const F = streetFrame(P.x, P.z, null, 0); if (!F) continue;
        // (the pavement's width: to the first building from the kerb)
        let walk = 4.2; for (let k = 0.5; k <= 10; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.15; break; } }
        const B = L.buildHydeStop({ night, seed: spec.seed, walk });
        try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
        const gy = placeLot(B, F, key, walk / 2);
        idlePeople(B.people, F, gy, key);
        // (the kerb's parked cars both ways from where Doug pulls over, the city's own everyday models, noses with the traffic)
        try { const SK = await importRetry(() => import('./streetkit.js')), ql = lotW(F, 0, -1.25), yr0 = cm.getGroundHeight(ql.x, ql.z, 'car'), yr = (Number.isFinite(yr0) ? yr0 : gy) - gy;
          const flip = F.xdir.x * F.ed.dx + F.xdir.z * F.ed.dz < 0;
          SK.parkedFleet(B.group, SK.kerbCars({ x0: -30, x1: 30, z: -1.2, y: yr, flip, seed: spec.seed + 9, fill: 0.85, skip: [[-6, 6]] })).catch(() => {}); } catch (err) { console.warn('[storyrun] lot cars', err); }
        // (the walkers kept off this pavement while he is near it: hold rects along it, kerb to wall, 50 m)
        const TS = app.trafficSystem, rects = []; for (let a = -26; a < 26; a += 4) { const q = [[a, 0.6], [a + 4, 0.6], [a, walk], [a + 4, walk]].map(([u, v]) => lotW(F, u, v)); rects.push({ minX: Math.min(...q.map((o) => o.x)), maxX: Math.max(...q.map((o) => o.x)), minZ: Math.min(...q.map((o) => o.z)), maxZ: Math.max(...q.map((o) => o.z)) }); }
        const tk = setInterval(() => { try { if (!TS?.hold) return; const e = cm.getActiveEntity(), near = Math.hypot(e.position.x - F.O.x, e.position.z - F.O.z) < 70, cur = TS.__rects || [], has = cur.includes(rects[0]);
          if (near && !has) TS.hold([...cur, ...rects]); else if (!near && has) TS.hold(cur.filter((r) => !rects.includes(r))); } catch {} }, 500);
        const undo = new THREE.Object3D(); undo.removeFromParent = () => { clearInterval(tk); try { const cur = TS.__rects || []; if (cur.includes(rects[0])) TS.hold(cur.filter((r) => !rects.includes(r))); } catch {} return undo; }; M.props.push(undo);
        console.info('[storyrun] lot', key, Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1));
      }
    }
    // (hwsr places-3: City Hall's dome floodlit gold on a night mission (landmarks.js cityHallDome), off again after it)
    try { let hr = null; try { hr = W.hwClock?.dayHour?.().hour; } catch {} if (typeof hr !== 'number') { const m = String(def.time || '').match(/(\d{1,2}):(\d{2})\s*$/); if (m) hr = +m[1] + m[2] / 60; }
      const D = window.NYC?.cityHallDome; if (D && typeof hr === 'number' && (((hr % 24) + 24) % 24 >= 20.6 || ((hr % 24) + 24) % 24 < 5.8)) { D.lit(true); const undo = new THREE.Object3D(); undo.removeFromParent = () => { try { D.lit(false); } catch {} return undo; }; (M.props ||= []).push(undo); } } catch {}
    // (the station's cruiser fetched now, for the line-up's lot)
    if (js.includes('"@station"')) try { const HC = await importRetry(() => import('./vehicles/hotel-cars.js')); HC.preloadHotelCars([POLICE_CAR]).catch(() => {}); } catch {}
  }
  // (hwsr places-2: Act II's lots, built where the mission goes, their marks in the world for the cinema crews:
  // W.hwLots[key] = { <mark>: [x, y, z], heading (the frame's +z, away from the street or the water), along (its +x),
  // taxiHeading (glass house: the Waymo at the kerb facing downhill), tray (glass house: tray.fall()) })
  //   - 'glass-house' (S4-P1): on Broadway's uphill (north) side at the place, the city's building on the plot put away
  //   - 'bridge-lot' (S4-P2): no street there (the region's ground, 3.8 km past the last road): a fixed frame at the place,
  //     its +z turned away from the Golden Gate's south tower (window.NYC.GEO), so the tower stands over the seawall
  async function stageActIILot(L, key, spec, P, night) {
    const gh = (q, d = 0) => { const y = cm.getGroundHeight(q.x, q.z, 'person'); return Number.isFinite(y) ? y : d; };
    let F = null, B = null, gy = 0;
    if (key === 'glass-house') {
      F = streetFrame(P.x, P.z, spec.street); if (!F) return;
      // (the uphill side: north, -z in the city's frame)
      if (F.n.z > 0) F = streetFrame(P.x, P.z, spec.street, -F.side) || F;
      const g0 = gh(lotW(F, 0, 8)), rise = gh(lotW(F, 0, 19.5), g0) - g0;
      B = L.buildGlassHouseFront({ night: true, seed: spec.seed, rise });
      try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
      clearFootprint(F, -15, 19, 0.5, 36, key); gy = placeLot(B, F, key);
      // (the guests' cars on the pad, the city's own models, each on the ground under it)
      try { const SK = await importRetry(() => import('./streetkit.js')); for (const pk of B.parked || []) SK.parkedCar(B.group, { ...pk, y: gh(lotW(F, pk.x, pk.z), gy) - gy })?.catch?.(() => {}); } catch {}
    } else {
      let dir = { x: 0, z: -1 };
      try { const T = window.NYC?.GEO?.bridges?.goldenGate?.towers || []; const tS = T.slice().sort((p, q) => q.c[1] - p.c[1])[0]; if (tS) { const dx = tS.c[0] - P.x, dz = tS.c[1] - P.z, n = Math.hypot(dx, dz) || 1; dir = { x: dx / n, z: dz / n }; } } catch {}
      const n = { x: -dir.x, z: -dir.z }, h = Math.atan2(n.x, n.z), xdir = { x: Math.cos(h), z: -Math.sin(h) };
      F = { O: { x: P.x, z: P.z }, n, h, xdir, fixed: true };
      B = L.buildBridgeLot({ seed: spec.seed, night: true });
      try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
      // (the lot's floor at the highest of the region's ground under it, so no DEM pokes through the asphalt; its verge's
      // skirt (lots-hw.js) runs down to the ground where it falls away)
      gy = -Infinity; for (let a = -22; a <= 22; a += 4) for (let b = -15; b <= 17; b += 4) { const y = cm.getGroundHeight(F.O.x + F.xdir.x * a + F.n.x * b, F.O.z + F.xdir.z * a + F.n.z * b, 'person'); if (Number.isFinite(y) && y > gy) gy = y; }
      if (!Number.isFinite(gy)) gy = gh(F.O, 0);
      B.group.position.set(F.O.x, gy, F.O.z); B.group.rotation.y = F.h; B.group.name = 'hw-lot-' + key; app.scene.add(B.group); (M.props ||= []).push(B.group);
      // (the region's ground under the lot flattened to the lot's: its asphalt, verge and path laid flat at the frame's floor;
      // only the pieces past the seawall (none) would follow the DEM)
      B.group.updateMatrixWorld(true); try { app.warm?.(B.group, { hold: false }); } catch {}
      // (hwfix3, the owner stuck in the Marina, 2 Dec: the lot stands 3.8 km past the detailed core's west edge, where the
      // controllers put every ground step back to the core's edge: the Waymo's arrival put him down at Fort Point and the
      // next frame stood him on Chestnut St, the search 4.1 km off. A pocket of ground round the lot, 95 m every way (the
      // seawall path is 55 m on), is walkable while the lot stands: cities/sf/js/controllers.js groundPockets)
      try { const N = window.NYC; if (N) { const r = { minX: F.O.x - 95, maxX: F.O.x + 95, minZ: F.O.z - 95, maxZ: F.O.z + 95, key }; (N.groundPockets ||= []).push(r);
        const un = new THREE.Object3D(); un.removeFromParent = () => { try { N.groundPockets = (N.groundPockets || []).filter((q) => q !== r); } catch {} return un; }; (M.props ||= []).push(un); } } catch {}
    }
    const mk = {}; for (const [k, v] of Object.entries(B.marks)) { const q = lotW(F, v[0], v[2]); mk[k] = [q.x, gy + (v[1] || 0), q.z]; }
    const out = { ...mk, heading: F.h, along: Math.atan2(F.xdir.x, F.xdir.z), key };
    if (key === 'glass-house') {
      out.tray = B.tray;
      const a = gh(lotW(F, -20, -2), gy), b = gh(lotW(F, 20, -2), gy); out.taxiHeading = b <= a ? Math.atan2(F.xdir.x, F.xdir.z) : Math.atan2(-F.xdir.x, -F.xdir.z);
    }
    (W.hwLots ||= {})[key] = out;
    const undo = new THREE.Object3D(); undo.removeFromParent = () => { if (W.hwLots) delete W.hwLots[key]; return undo; }; M.props.push(undo);
    console.info('[storyrun] lot', key, Math.round(F.O.x), Math.round(F.O.z), 'h', F.h.toFixed(2));
  }
  // (hwsr places-3: a built lot's marks in the world, [x, y, z] (and h for a car: radians, the way its nose points), for the
  // cinema's staging and lenses: W.hwLots[key].marks)
  function exportLot(key, F, B, gy, heads = {}) {
    const mk = {}; for (const [k, v] of Object.entries(B.marks)) { const q = lotW(F, v[0], v[2]); mk[k] = [q.x, gy + (v[1] || 0), q.z]; if (heads[k] != null) mk[k].push(heads[k]); }
    (M.lots ||= {})[key] = { F, B, gy, marks: mk }; try { (W.hwLots ||= {})[key] = { origin: [F.O.x, gy, F.O.z], h: F.h, marks: mk }; } catch {}
    return mk;
  }
  // Auntie's Auto Body: on 16th St's kerb at the place, its front set back behind the apron; the city's building parts in
  // the lot's footprint put away. The cinema's marks exported (thugCar nose out to the street, coupeDoor along the kerb)
  async function stageBodyShop(L, P, spec, night) {
    const F = streetFrame(P.x, P.z, spec.street) || streetFrame(P.x, P.z); if (!F) return;
    let walk = 3.0; for (let k = 0.5; k <= 8; k += 0.2) { const q = lotW(F, 0, k); if (reach.inside(q.x, q.z)) { walk = k - 0.15; break; } }
    const B = L.buildBodyShop({ night, seed: spec.seed, walk, deck: !!W.hwBodyShopDeck });
    try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
    clearFootprint(F, -14, 22, 0.5, 21, 'body-shop'); const gy = placeLot(B, F, 'body-shop', 4);
    exportLot('body-shop', F, B, gy, { thugCar: F.h + PI, ruizStop: Math.atan2(F.xdir.x, F.xdir.z), coupeDoor: Math.atan2(F.xdir.x, F.xdir.z) });
    console.info('[storyrun] lot body-shop', Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1));
  }
  // the water's edge: from the cold storage's side door (M13), the nearest edge of the bay he can walk to in a straight line
  // within 120 m, clear of the lot's own building and its yard's fences (neither is in the city's collision) and of the
  // city's; there the pier end is built in a frame whose z runs out over the water, its deck on the land to the edge and
  // a metre past it. '@water-edge' is put on its marks (it had been Pier 48, 675 m north: the 75 s timer could not be walked)
  async function stageWaterEdge(L, P, spec, night) {
    const C = M.coldLot; let best = null;
    if (C) {
      const { F: CF, B: CB } = C, dm = CB.marks.door, ox = dm[0] + 1.8, oz = dm[2];
      const blockedLocal = (lx, lz, px, pz) => (lx < -23.6 && lx > -66.5 && lz > 4.2 && lz < 30.3) || (lx > -17.2 && lx < -2.8 && lz > 10.5 && lz < 13.5)
        || ((pz < 24) !== (lz < 24) && lx > -24 && lx < 18 && !(lx > -22 && lx < -14))
        || ((px < 18) !== (lx < 18) && lz > 0.7 && lz < 24) || ((pz < 0.7) !== (lz < 0.7) && lx > -23 && lx < 18);
      for (let a = 0; a < 360; a += 6) {
        const ca = Math.cos(a * PI / 180), sa = Math.sin(a * PI / 180); let px = ox, pz = oz, ok = true;
        for (let d = 1.5; d <= 120 && ok; d += 1.5) {
          const lx = ox + ca * d, lz = oz + sa * d; if (blockedLocal(lx, lz, px, pz)) { ok = false; break; }
          const q = lotW(CF, lx, lz);
          if (reach.water(q.x, q.z)) { const e = lotW(CF, px, pz); if (d > 3 && (!best || d < best.d)) best = { d, e, w: q }; ok = false; break; }
          if (!reach.clear(q.x, q.z, 'person')) { ok = false; break; }
          px = lx; pz = lz;
        }
      }
    }
    if (!best) { console.warn('[storyrun] water-edge: no edge within 120 m of the side door; the place as it is'); return; }
    // (the frame: the origin a step in from the edge, z out over the water)
    const nx = best.w.x - best.e.x, nz = best.w.z - best.e.z, nl = Math.hypot(nx, nz) || 1, n = { x: nx / nl, z: nz / nl }, h = Math.atan2(n.x, n.z);
    const F = { O: { x: best.e.x, z: best.e.z }, n, h, xdir: { x: Math.cos(h), z: -Math.sin(h) }, road: 0 };
    const B = L.buildPierEnd({ night, seed: spec.seed, flood: !!W.cineGrade });
    try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
    clearFootprint(F, -B.wid / 2 - 1, B.wid / 2 + 1, -B.len, 2, 'water-edge'); const gy = placeLot(B, F, 'water-edge', -3);
    const mk = exportLot('water-edge', F, B, gy, { car: h + PI / 2 });
    const j = mk.jake; places.aliases['water-edge'] = { at: [j[0], j[2], h * 180 / PI], name: places.aliases['water-edge']?.name || "the water's edge, the end of the pier" };
    console.info('[storyrun] lot water-edge', Math.round(F.O.x), Math.round(F.O.z), 'from the side door', best.d.toFixed(1), 'm');
  }
  // (people standing about at a place: the city's own (PersonCrowd, PersonRig), each still on their spot, the weight
  // shifting, a hand with a phone now and then; [x along, z out, heading] in the frame. Drawn till the mission ends)
  function idlePeople(list, F, gy, key) {
    const N = window.NYC; if (!N?.PersonCrowd || !N?.PersonRig || N.quality?.backend === 'webgl2' || !list?.length) return;
    importRetry(() => import('./crowd-plan.js')).then(({ pose: handsOf, cheerer }) => {
      let s0 = 4400; const rnd = () => ((s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296);
      const C = new N.PersonCrowd(list.length, { farDistance: 30, name: 'HwIdle-' + key });
      const G = new THREE.Group(); G.name = 'hw-idle-' + key; for (const m of C.meshes) G.add(m); app.scene.add(G); M.props.push(G);
      const ppl = list.map(([lx, lz, lh], i) => { const female = rnd() < 0.5, q = lotW(F, lx, lz); return { x: q.x, z: q.z, h: F.h + lh, ...cheerer(rnd, i), style: i % 3 === 1 ? 'phone' : 'rest', rig: new N.PersonRig({ seed: 900 + i * 13.7, female, scale: female ? 0.9 + rnd() * 0.07 : 0.95 + rnd() * 0.08, girth: 0.86 + rnd() * 0.3, hair: female ? 0.5 + rnd() * 0.5 : rnd() * 0.35 }) }; });
      // (the rig asks the ground as (owner, x, z): apocalypse/camps.js's)
      const ground = (owner, x, z) => { const y = cm.getGroundHeight(x, z, 'person'); return Number.isFinite(y) ? y : gy; };
      const phoneM = new THREE.MeshStandardMaterial({ color: '#101114', roughness: 0.3, emissive: '#5A7FA8', emissiveIntensity: 0.35 });
      const phones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.072, 0.145, 0.009), phoneM, list.length); phones.frustumCulled = false; G.add(phones);
      const mx = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), hide = new THREE.Matrix4().makeScale(0, 0, 0), hp = new THREE.Vector3();
      let last = performance.now(), t = 0;
      const tick = (now) => {
        if (!G.parent) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        const cam = app.cameraSystem?.camera?.position; let np = 0;
        C.begin();
        for (const p of ppl) { const hh = p.h + Math.sin(t * 0.3 + p.ph) * 0.08; if (!p.placed) { p.placed = true; p.rig.reset?.(p.x, p.z, hh, ground, p); }
          handsOf(p.style, p, t, p.hands, p.poles); p.rig.update(Math.max(1e-4, dt), p.x, p.z, hh, ground, p, 0, true); if (p.style !== 'rest' && p.rig.reach) p.rig.reach(p.hands, p.poles);
          C.add(p.rig, cam ? Math.hypot(p.x - cam.x, p.z - cam.z) : 0);
          if (p.style === 'phone' && p.rig.handAt) { hp.copy(p.rig.handAt[p.hand]); hp.y += 0.05; phones.setMatrixAt(np++, mx.compose(hp, qq.setFromEuler(ee.set(-0.5, p.rig.yaw ?? hh, 0)), one)); } }
        for (let i = np; i < list.length; i++) phones.setMatrixAt(i, hide); phones.instanceMatrix.needsUpdate = true;
        C.end(); requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }).catch((e) => console.warn('[storyrun] idle people', e));
  }
  // (s2q2: the city's street details (instanced: meters, posts) whose name matches, in a local rect of a frame, put away
  // until the mission ends, as clearFootprint puts away the building parts)
  function hideDetails(F, x0, x1, z0, z1, re, key) {
    const SD = app.scene.getObjectByName('SFStreetDetails') || app.scene.getObjectByName(cityWorld?.sceneGroups?.streetDetails || ''); if (!SD) return;
    const inside = (wx, wz) => { const qx = wx - F.O.x, qz = wz - F.O.z, lx = qx * F.xdir.x + qz * F.xdir.z, lz = qx * F.n.x + qz * F.n.z; return lx > x0 && lx < x1 && lz > z0 && lz < z1; };
    const hidden = [], zero = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), p = new THREE.Vector3();
    const sweep = () => { const ch = new Set(); SD.traverse((o) => { if (!o.isInstancedMesh || !re.test(o.name || '')) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); if (m4.elements[0] === 0 && m4.elements[5] === 0 && m4.elements[10] === 0) continue; p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); if (!inside(p.x, p.z)) continue; hidden.push({ o, i, m: m4.clone() }); o.setMatrixAt(i, zero); ch.add(o); } }); for (const o of ch) o.instanceMatrix.needsUpdate = true; };
    sweep(); const tk = setInterval(() => { try { sweep(); } catch {} }, 1000);
    const undo = new THREE.Object3D(); undo.name = 'hw-details-undo-' + key;
    undo.removeFromParent = () => { clearInterval(tk); const ch = new Set(); for (const x of hidden) { x.o.setMatrixAt(x.i, x.m); ch.add(x.o); } for (const o of ch) o.instanceMatrix.needsUpdate = true; hidden.length = 0; return undo; };
    (M.props ||= []).push(undo);
  }
  // (s2q2: people walking past at a place, the city's own (PersonCrowd, PersonRig): each up and down its own stretch of
  // pavement [x0, z0, x1, z1, m/s] in the frame, turning at its ends, the rig's gait from its own motion. Drawn till the
  // mission ends)
  function walkPeople(list, F, gy, key) {
    const N = window.NYC; if (!N?.PersonCrowd || !N?.PersonRig || N.quality?.backend === 'webgl2' || !list?.length) return;
    let s0 = 4600; const rnd = () => ((s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296);
    const C = new N.PersonCrowd(list.length, { farDistance: 40, name: 'HwWalk-' + key });
    const G = new THREE.Group(); G.name = 'hw-walk-' + key; for (const m of C.meshes) G.add(m); app.scene.add(G); M.props.push(G);
    const ppl = list.map(([x0, z0, x1, z1, v], i) => { const female = rnd() < 0.5, a = lotW(F, x0, z0), b = lotW(F, x1, z1), L = Math.hypot(b.x - a.x, b.z - a.z);
      return { a, b, L, v: v || 1.2, u: rnd() * L, dir: rnd() < 0.5 ? 1 : -1, rig: new N.PersonRig({ seed: 1200 + i * 17.3, female, scale: female ? 0.9 + rnd() * 0.07 : 0.95 + rnd() * 0.08, girth: 0.86 + rnd() * 0.3, hair: female ? 0.5 + rnd() * 0.5 : rnd() * 0.35 }) }; });
    const ground = (owner, x, z) => { const y = cm.getGroundHeight(x, z, 'person'); return Number.isFinite(y) ? y : gy; };
    let last = performance.now();
    const tick = (now) => {
      if (!G.parent) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const cam = app.cameraSystem?.camera?.position; C.begin();
      for (const p of ppl) {
        p.u += p.dir * p.v * dt; if (p.u > p.L) { p.u = p.L; p.dir = -1; } else if (p.u < 0) { p.u = 0; p.dir = 1; }
        const k = p.u / (p.L || 1), x = p.a.x + (p.b.x - p.a.x) * k, z = p.a.z + (p.b.z - p.a.z) * k, h = Math.atan2((p.b.x - p.a.x) * p.dir, (p.b.z - p.a.z) * p.dir);
        if (!p.placed) { p.placed = true; p.rig.reset?.(x, z, h, ground, p); }
        p.rig.update(Math.max(1e-4, dt), x, z, h, ground, p, 0, true);
        C.add(p.rig, cam ? Math.hypot(x - cam.x, z - cam.z) : 0);
      }
      C.end(); requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  // the station's back lot, on the place's side of Golden Gate Ave (hw-world.mts puts the place at an open stretch of
  // its kerb), the patrol cruiser on it and the bag on its hood; its marks kept for the line-up (stageLot)
  async function buildStation(L, F, spec, night) {
    let walk = 3.0; for (let k = 1.5; k <= 6; k += 0.25) { const q = lotW(F, 0, k); try { if (!app.trafficSystem.network.onSidewalk(q.x, q.z)) { walk = Math.max(2.4, k); break; } } catch { break; } }
    const B = L.buildStationLot({ night, seed: spec.seed, walk });
    try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
    clearFootprint(F, -16, 16, walk + 0.3, B.D + 15, 'station');
    const gy = placeLot(B, F, 'station');
    // (the patrol cruiser: the cast crew's, parked nose along the lot, the bag on its hood at the hood's height)
    try { const HC = await importRetry(() => import('./vehicles/hotel-cars.js')); await HC.preloadHotelCars([POLICE_CAR]);
      const car = HC.buildHotelCar(THREE, POLICE_CAR, { lod: 0 });
      if (car) { car.group.position.set(B.car.x, 0, B.car.z); car.group.rotation.y = B.car.ry; B.group.add(car.group); B.group.updateMatrixWorld(true);
        const rc = new THREE.Raycaster(B.group.localToWorld(new THREE.Vector3(B.marks.bag[0], 3, B.marks.bag[2])), new THREE.Vector3(0, -1, 0)); const hit = rc.intersectObject(car.group, true)[0];
        B.bag.position.y = hit ? B.group.worldToLocal(hit.point.clone()).y - 0.01 : 1.0; } } catch (err) { console.warn('[storyrun] lot cruiser', err); }
    // (the station's own cars parked nose to the wall on the lot's west half: the city's everyday models, dark paint)
    try { const SK = await importRetry(() => import('./streetkit.js')); for (const [i, pk] of (B.parked || []).entries()) SK.parkedCar(B.group, { ...pk, id: ['sedan10', 'suv10', 'sedan80'][i % 3], paint: ['#3A3E44', '#22282E', '#5A5E62'][i % 3] })?.catch?.(() => {}); } catch {}
    M.lot = { key: 'station', F, B, gy };
    const mk = {}; for (const [k, v] of Object.entries(B.marks)) { const q = lotW(F, v[0], v[2]); mk[k] = [q.x, gy + (v[1] || 0), q.z]; }
    // (its marks for a lens, as a house front's: { front: 'teo', out, along, up }; out is toward the street)
    M.front = { key: 'station', pl: { ...mk, heading: F.h + Math.PI }, out: { x: -F.n.x, z: -F.n.z }, ax: { x: F.xdir.x, z: F.xdir.z } };
    console.info('[storyrun] lot station', Math.round(F.O.x), Math.round(F.O.z), 'walk', walk.toFixed(1));
  }
  // the line-up on the lot's marks
  async function stageLot(d) {
    const key = String(d.place || '').replace(/^@/, '');
    if (key !== 'station' || !M.lot || M.lot.key !== key) return;
    // the people on the lot's marks: Jake at the gate facing in, Doug beside him turned to him, Teo at the cruiser's hood
    // facing them, Boyd at Teo's shoulder
    const { F, B } = M.lot, wp = (k) => { const v = B.marks[k]; return lotW(F, v[0], v[2]); };
    const J = wp('jake'), Dg = wp('doug'), T = wp('teo'), Bo = wp('boyd');
    // (Jake turned to Doug, a little toward Teo: the line-up is a conversation with the boy in Jake's eyeline)
    const mid = { x: Dg.x * 0.7 + T.x * 0.3, z: Dg.z * 0.7 + T.z * 0.3 };
    // (hws2q2 cinema: a cutscene may turn them on their marks, `lotFace: { <mark>: { <mark>: weight, ... } }`: each faces
    // the weighted sum of the ways to the others (08's "That him?": Doug turned to the boy at the cruiser, Jake with him))
    const MK = { jake: J, doug: Dg, teo: T, boyd: Bo };
    const faceOf = (k, dflt) => { const w = d.lotFace?.[k]; if (!w) return dflt; let x = 0, z = 0; for (const [o, k2] of Object.entries(w)) { const q = MK[o]; if (!q) continue; const dx = q.x - MK[k].x, dz = q.z - MK[k].z, n = Math.hypot(dx, dz) || 1; x += (dx / n) * k2; z += (dz / n) * k2; } return Math.hypot(x, z) > 1e-3 ? { x: MK[k].x + x, z: MK[k].z + z } : dflt; };
    const jTo = faceOf('jake', mid);
    putAt(W, { dan: [J.x, J.z, Math.atan2(jTo.x - J.x, jTo.z - J.z)] });
    // (each stood on his mark in his own idle: Doug had kept the driver's seat's pose from the ride, sat on the air)
    // (by the scene's own names for them: the story's 'doug' is 'Det. Doug' since the owner's rename, which castName's
    // letter match does not find)
    const named = (id) => [...(M?.npcs || [])].find((n) => n.toLowerCase().replace(/[^a-z]/g, '').endsWith(id)) || castName(id);
    const put = (nm, q, to) => { const f = cast.get(named(nm)); if (!f?.at) return; f.at(q.x, q.z, Math.atan2(to.x - q.x, to.z - q.z)); f.fidget = null; try { f.play?.('idle'); } catch {} };
    put('doug', Dg, faceOf('doug', J)); put('teo', T, faceOf('teo', J)); put('boyd', Bo, faceOf('boyd', J));
    app.cameraSystem.resetForTeleport?.();
  }
  // a story's own block (Hotel Week, quality loop 2, places): the city's building at a place gets the storefronts a scene
  // needs on its ground floor and the kerb its furniture and parked cars (block-hw.js), built when a mission that goes
  // there starts and put away with its props. Mission 02's Ellis St: Reyes Market's front on its own block, beside the
  // liquor store, the SRO hotel's door and the cafe; the city's cars parked both sides where the street has room beside
  // its outer lanes, none where the story parks its own (Doug pulls up at the market's kerb)
  // (kerb: a point at the kerb the block's side is on and its market centred on: Mission 02's, where its car step parks
  // Doug's interceptor at the market (the place's own point lies in the roadway, between the two kerbs))
  const _bm = new THREE.Matrix4(), _bz = new THREE.Matrix4().makeScale(0, 0, 0);
  const BLOCKS = { 'reyes-market': { street: /ELLIS/i, seed: 3301, left: 15.4, right: 23.8, kerb: [-1060.4, 438.9] } };
  // (round 3: each built block's frame, for a mark on its sidewalk (hwParts.kerbMark): its face's origin, along the
  // street (x), out to the street (z), the sidewalk's width, its extent along the street)
  const blockMarks = new Map();
  async function stageBlock(def) {
    const js = JSON.stringify(def.steps || []);
    for (const [key, spec] of Object.entries(BLOCKS)) {
      if (!js.includes(`"@${key}"`)) continue;
      let P = null; try { P = placeOf('@' + key); } catch {} if (!P) continue;
      const net = app.trafficSystem?.network; let best = null;
      for (const ed of net?.edges || []) { if (!ed.len || (spec.street && !spec.street.test(ed.name || ''))) continue; const qx = P.x - ed.sx, qz = P.z - ed.sz, al = qx * ed.dx + qz * ed.dz; if (al < -14 || al > ed.len + 14) continue; const lat = qx * ed.rx + qz * ed.rz; if (!best || Math.abs(lat) < Math.abs(best.lat)) best = { ed, lat, al }; }
      if (!best) { console.warn('[storyrun] block', key, 'no street'); continue; }
      const { ed } = best, kq = spec.kerb ? { x: spec.kerb[0] - ed.sx, z: spec.kerb[1] - ed.sz } : null;
      const side = Math.sign((kq ? kq.x * ed.rx + kq.z * ed.rz : best.lat) || 1), n = { x: ed.rx * side, z: ed.rz * side }, half = ed.half || 7;
      // (the market where the story's car pulls up along the street, the block kept 8 m clear of either junction)
      const al = Math.max(spec.left + 8, Math.min(ed.len - spec.right - 8, kq ? kq.x * ed.dx + kq.z * ed.dz : best.al));
      const at = (a, k) => ({ x: ed.sx + ed.dx * a + n.x * k, z: ed.sz + ed.dz * a + n.z * k });
      let faceK = null; for (let k = half + 0.5; k <= half + 14; k += 0.25) { const q = at(al, k); if (reach.inside(q.x, q.z)) { faceK = k - 0.15; break; } }
      if (faceK == null) { console.warn('[storyrun] block', key, 'no building'); continue; }
      const zdir = { x: -n.x, z: -n.z }, h = Math.atan2(zdir.x, zdir.z), xdir = { x: zdir.z, z: -zdir.x };
      const O = at(al, faceK), gy = cm.getGroundHeight(O.x, O.z, 'person') || 0;
      const toW = (lx, lz) => ({ x: O.x + xdir.x * lx + zdir.x * lz, z: O.z + xdir.z * lx + zdir.z * lz });
      const dy = (lx) => { const q = toW(lx, 1.0); return (cm.getGroundHeight(q.x, q.z, 'person') || gy) - gy; };
      // (a bay only where the city's building stands behind it: its middle and both ends 1.5 m in)
      const bayOk = (cx, w) => [cx - w / 2 + 0.6, cx, cx + w / 2 - 0.6].every((lx) => { const q = toW(lx, -1.5); return reach.inside(q.x, q.z); });
      const night = (() => { let hr = null; try { hr = W.hwClock?.dayHour?.().hour; } catch {} if (typeof hr !== 'number') return false; hr = ((hr % 24) + 24) % 24; return hr >= 19.5 || hr < 6.5; })();
      const { buildBlock, ACROSS } = await importRetry(() => import('./block-hw.js'));
      // (hwsr places-2, S4-P4: Day Five on Ellis from Mission 09 on: the market shuttered, Rosa's flowers next door;
      // hwsr places-3: M14's drive past, the night before it reopens: the grille down with OPENING SATURDAY (block-hw.js: closed wins))
      const day5 = key === 'reyes-market' && /^M(09|1\d)$/.test(String(def.id || ''));
      const B = buildBlock({ night, seed: spec.seed, walk: faceK - half, bayOk, dy, day5, closed: key === 'reyes-market' && def.id === 'M14' });
      B.group.position.set(O.x, gy, O.z); B.group.rotation.y = h; B.group.name = 'hw-block-' + key; app.scene.add(B.group); (M.props ||= []).push(B.group);
      blockMarks.set(key, { O, xdir, zdir, walk: faceK - half, x0: -spec.left, x1: spec.right });
      // (round 3, the Fold's hitches at a mission's load: the block's pipelines built now, off the loop (app.warm hold
      // false), not on the frame it first comes into view)
      try { app.warm?.(B.group, { hold: false }); } catch {}
      const fronts = [{ O, xdir, zdir, x0: B.x0 ?? -20, x1: B.x1 ?? 20 }];
      // (q3: the market's door and window on the pavement, in the world, for a lens or a mark: W.hwBlocks[key])
      { const mk = {}; for (const [k, v] of Object.entries(B.marks || {})) { const q = toW(v[0], v[2]); mk[k] = [q.x, gy + dy(v[0]), q.z]; }
        (W.hwBlocks ||= {})[key] = { ...mk, heading: h, face: [O.x, gy, O.z] }; }
      // (q3: the far side of the street, opposite the market (block-hw.js ACROSS): the favour's insert looks across Ellis
      // from in front of Jake, at the city's bare ground floor (loop2-10). Its face found as the market's is, from the
      // street's middle out the other way; its own pavement, a can, a lamp)
      let B2 = null;
      { const n2 = { x: -n.x, z: -n.z }, at2 = (a, k) => ({ x: ed.sx + ed.dx * a + n2.x * k, z: ed.sz + ed.dz * a + n2.z * k });
        let fk2 = null; for (let k = half + 0.5; k <= half + 14; k += 0.25) { const q = at2(al, k); if (reach.inside(q.x, q.z)) { fk2 = k - 0.15; break; } }
        if (fk2 != null) {
          const zd2 = { x: -n2.x, z: -n2.z }, h2 = Math.atan2(zd2.x, zd2.z), xd2 = { x: zd2.z, z: -zd2.x }, O2 = at2(al, fk2), gy2 = cm.getGroundHeight(O2.x, O2.z, 'person') || 0;
          const toW2 = (lx, lz) => ({ x: O2.x + xd2.x * lx + zd2.x * lz, z: O2.z + xd2.z * lx + zd2.z * lz });
          const dy2 = (lx) => { const q = toW2(lx, 1.0); return (cm.getGroundHeight(q.x, q.z, 'person') || gy2) - gy2; };
          const bayOk2 = (cx, w) => [cx - w / 2 + 0.6, cx, cx + w / 2 - 0.6].every((lx) => { const q = toW2(lx, -1.5); return reach.inside(q.x, q.z); });
          B2 = buildBlock({ night, seed: spec.seed + 101, walk: fk2 - half, bayOk: bayOk2, dy: dy2, bays: ACROSS, kerb: 'light' });
          B2.group.name = 'hw-block-across'; B2.group.position.set(O2.x, gy2, O2.z); B2.group.rotation.y = h2; app.scene.add(B2.group); M.props.push(B2.group);
          try { app.warm?.(B2.group, { hold: false }); } catch {}
          fronts.push({ O: O2, xdir: xd2, zdir: zd2, x0: B2.x0 ?? -17, x1: B2.x1 ?? 17 });
        } }
      // (q3: the city's building parts that start in the air over these fronts, put away while the block stands: its SF
      // bays are boxes from the second floor up with nothing under them, and over a storefront they read as a black slab
      // cantilevered off the facade (loop2-10). Each such part (min height over 2.5 m) whose middle is within 3 m of a
      // front's face and along its length; put back when the mission ends. Checked again with the lens's distance, as the
      // city may write its instances again)
      const hidden = [], faceMax = Math.max(faceK, ...fronts.slice(1).map((f) => Math.abs((f.O.x - ed.sx) * ed.rx + (f.O.z - ed.sz) * ed.rz)));
      { const zero = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), p = new THREE.Vector3(), cb = app.scene.children.find((o) => o.name === 'ManhattanCityBlocks');
        cb?.traverse((o) => {
          const bb = o.isInstancedMesh && o.geometry?.attributes?.boxBase; if (!bb) return;
          for (let i = 0; i < o.count; i++) {
            if (bb.array[i * 4 + 1] < 2.5) continue;
            o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld);
            // (along this street between its junctions, either side, from the kerb to 3 m behind either front's face)
            const qx = p.x - ed.sx, qz = p.z - ed.sz, t = qx * ed.dx + qz * ed.dz, lat = Math.abs(qx * ed.rx + qz * ed.rz);
            if (t < -6 || t > ed.len + 6 || lat < half - 1 || lat > faceMax + 3) continue;
            hidden.push({ o, i, m: m4.clone() }); o.setMatrixAt(i, zero);
          }
          if (hidden.some((x) => x.o === o)) o.instanceMatrix.needsUpdate = true;
        }); }
      const rehide = () => { const ch = new Set(); for (const x of hidden) { x.o.getMatrixAt(x.i, _bm); if (_bm.elements[0] !== 0 || _bm.elements[5] !== 0) { x.o.setMatrixAt(x.i, _bz); ch.add(x.o); } } for (const o of ch) o.instanceMatrix.needsUpdate = true; };
      // (out of the frame's way once the lens is 140 m off (Doug's ride away from the market): its draws and its cars' shadows
      // not spent on a block behind him; back when he returns)
      { const tk = setInterval(() => { try { const q = app.cameraSystem.camera.position; const on = Math.hypot(q.x - O.x, q.z - O.z) < 140; B.group.visible = on; if (B2) B2.group.visible = on; if (on) rehide(); } catch {} }, 500);
        const undo = new THREE.Object3D(); undo.removeFromParent = () => { clearInterval(tk); const ch = new Set(); for (const x of hidden) { x.o.setMatrixAt(x.i, x.m); ch.add(x.o); } for (const o of ch) o.instanceMatrix.needsUpdate = true; hidden.length = 0; if (W.hwBlocks) delete W.hwBlocks[key]; return undo; }; M.props.push(undo); }
      // (the parked cars: each kerb where its outer lane leaves a car's width, the city's own models; none in front of the
      // market (Doug's kerb), the bus stop or the hydrant, nor within 8 m of a junction)
      try {
        const SK = await importRetry(() => import('./streetkit.js'));
        // (every lane of the street here, both ways: a two-way street is two edges on one axis, the other's lanes on the
        // other side of it)
        const offs = [];
        for (const e2 of net?.edges || []) { if (!e2.len || (e2.name || '') !== (ed.name || '')) continue; const par = e2.dx * ed.dx + e2.dz * ed.dz; if (Math.abs(par) < 0.95) continue;
          const qx = e2.sx - ed.sx, qz = e2.sz - ed.sz; if (Math.abs(qx * ed.rx + qz * ed.rz) > 2.5) continue; const a2 = qx * ed.dx + qz * ed.dz; if (a2 > ed.len + 20 || a2 + e2.len * Math.sign(par) < -20) continue;
          const sg = Math.sign(e2.rx * ed.rx + e2.rz * ed.rz) || 1; for (const l of e2.lanes || []) offs.push(l * sg); }
        if (!offs.length) offs.push(...(ed.lanes || [-1.7, 1.7]));
        const lo = Math.min(...offs), hi = Math.max(...offs);
        const room = (s) => (s > 0 ? half - 1.35 - hi : half - 1.35 + lo) >= 2.3;
        const myS = side, farS = -side, x0 = -(al - 8), x1 = ed.len - 8 - al;
        const along = ed.dx * xdir.x + ed.dz * xdir.z;
        const cars = [];
        // (a kerb's cars drive the way of the lanes on its side: +d on the right of the edge's way; both kerbs one set of
        // three models, so the dozen and more cars are a handful of instanced draws)
        let only = null;
        if (room(myS)) { const k1 = SK.kerbCars({ x0, x1, z: faceK - half + 1.2, flip: (myS > 0) !== (along > 0), seed: spec.seed + 11, fill: 0.8, skip: [[-7, 6], [11, 17], [-8.5, -4.5]] }); only = k1.models; cars.push(...k1); }
        if (room(farS)) cars.push(...SK.kerbCars({ x0, x1, z: faceK + half - 1.2, flip: (farS > 0) !== (along > 0), seed: spec.seed + 13, fill: 0.85, only }));
        for (const c of cars) c.y = dy(c.x);
        const PG = await SK.parkedFleet(B.group, cars);
        void PG; console.info('[storyrun] block', key, 'cars', cars.length, 'half', half.toFixed(1), 'lanes', lo, hi, 'walk', (faceK - half).toFixed(1));
      } catch (e) { console.warn('[storyrun] block cars', e); }
      try { await Promise.race([B.K.ready(), new Promise((r) => setTimeout(r, 2500))]); } catch {}
      console.info('[storyrun] block', key, Math.round(O.x), Math.round(O.z), 'bays', B.bays.map((b) => b.kind).join(','), 'across', B2 ? B2.bays.map((b) => b.kind).join(',') : 'none', 'parts put away', hidden.length);
    }
  }
  function boardStart(b) {
    if (!W.ride?.getIn || !car?.position) return null;
    try {
      if (inCar()) W.ride.getOut?.(true);
      // (in line with the driver's door, `back` m behind it and a little out from the body: a straight walk up the car's
      // own side to its door, the lens beside her in the open; from straight behind, the way to the door went round the
      // far side and the car came between the lens and her. `side` m further out)
      const h = car.heading || 0, sn = Math.sin(h), cs = Math.cos(h), back = b.back ?? 7, dr = W.ride.driver?.door;
      const lx = dr ? dr[0] + Math.sign(dr[0] || 1) * (0.55 + (b.side || 0)) : (b.side || 0), lz = (dr ? dr[1] : 0) - back;
      const x = car.position.x + lx * cs + lz * sn, z = car.position.z - lx * sn + lz * cs;
      putAt(W, { dan: [x, z, h] });
      app.cameraSystem.resetForTeleport?.();
    } catch (e) { console.warn('[storyrun] board', e); return null; }
    let started = false;
    const go = () => { if (started) return; started = true; try { W.ride.getIn(false, { speed: b.speed || 1.5, scene: true }); } catch (e) { console.warn('[storyrun] board getIn', e); } };
    return {
      start() { if (b.after > 0) setTimeout(go, b.after * 1000); else go(); },
      async done(t) {
        go(); const t0 = now();
        await wait(() => (inCar() && !W.ride.phase) || now() - t0 > 12000, t).catch(() => {});
        if (!inCar()) { try { W.ride.getIn(true); } catch {} }
      },
    };
  }
  STEPS.beat = async (d, t) => {
    await callLineOut(t);
    // (the call quiet through the beat: its line and the mission's lines after it are one exchange)
    W.calls?.hush?.((d.dur || 1.8) + 2.5);
    if (d.say) { const s = tuple(d.say); say(castName(s.who), s.text, M.tok).catch(() => {}); }
    await shotList([{ ...d.shot, dur: d.dur || 1.8 }], t, { beat: true });
  };
  STEPS.vignette = async (d, t) => {
    const filmed = d.shots.filter((s) => s.cam);
    if (filmed.length === d.shots.length) return shotList(d.shots, t);
    // (an off-map room: the city behind a veil, each shot's words over it)
    await ui.fade(0.92, 0.5); ui.cine(true);
    try {
      for (const s of d.shots) {
        if (s.if && !cond(s.if)) continue;
        if (s.caption) ui.caption(s.caption, '', s.color || '#FFC93C', s.dur || 3);
        if (s.say) { const sy = tuple(s.say); await say(castName(sy.who), sy.text, t); }
        else { if (s.text || s.sub) ui.sub(null, tokens(s.text || s.sub)); await delay(s.dur || 3, t); ui.sub(null); }
      }
    } finally { ui.cine(false); ui.caption(null); await ui.fade(0, 0.5); }
  };
  // a camera that rides with him (a transition's drone): each frame from where he and his ride are now, not a path
  // laid down when it began. Its place round him in polar terms, eased from `from` to `to` over secs: a (rad round him
  // from straight behind, + to his right), r (m out), h (m up); it looks at the rider (his chest up in the saddle, his
  // head on foot) with `lead` m of the way ahead of him in the frame. His heading is smoothed, so a turn of the reins
  // swings the shot round him rather than snapping it. The director is handed back by the caller (D.release)
  function followShot(D, t, { secs = 2.5, from, to, lead = [3, 3], fov = [46, 46], ez = 'inOut' }) {
    const e0 = cm.getActiveEntity(); let hs = e0.heading;
    const t0 = now(), E = ease[ez] || ease.inOut;
    const lp = (a, b, k) => a + (b - a) * k;
    return wait(() => {
      const e = cm.getActiveEntity(), dt = Math.min(0.05, Math.max(0, (now() - (D._ft || now())) / 1000)); D._ft = now();
      hs += Math.atan2(Math.sin(e.heading - hs), Math.cos(e.heading - hs)) * (1 - Math.exp(-3 * dt));
      const u = clamp((now() - t0) / 1000 / secs, 0, 1), k = E(u);
      const a = hs + Math.PI + lp(from.a, to.a, k), r = lp(from.r, to.r, k), h = lp(from.h, to.h, k);
      const up = inCar() ? (car.kind === 'horse' ? 2.05 : 1.1) : 1.5, y = e.position.y;
      const lx = e.position.x + Math.sin(hs) * lp(lead[0], lead[1], k), lz = e.position.z + Math.cos(hs) * lp(lead[0], lead[1], k);
      // (a+pi from his heading: behind him; + turns it round to his right)
      const cx = e.position.x + Math.sin(a) * r, cz = e.position.z + Math.cos(a) * r;
      const gy = cm.getGroundHeight?.(cx, cz, 'person') ?? y, cy = Math.max(y + h, gy + 1.2);
      const hh = handheld(now() / 1000, 0.25);
      D.camera = { pos: [cx + hh.x, cy + hh.y, cz], look: [lx, y + up, lz], fov: lp(fov[0], fov[1], k), roll: 0, shake: hh };
      return u >= 1;
    }, t);
  }
  // the next scenes' people built while a transition card is up (prewarm.js): a body not yet in the world made now and
  // hidden (its GLB read, its skin, face and surfaces finished: the build that held a scene's first frame); the hero's
  // double too. Not compiled here: a set compiles its own people under its own lights as it is prepared (sets.js), and
  // a pipeline compiled for the canvas rather than the scene pass's targets is one WebGPU can reject when the pass asks
  // for it (sets.js's loadfix). Never more than the cast's room (cast.js keeps 8 bodies: one standing in the street is
  // never let go for a warm-up)
  const WARM_HOLD = 0.4;
  async function prewarm(from) {
    // (the GPS's walking graph too, once a session: built under the card, not on the first drive's frame, gps.js warm())
    try { gps.warm?.(); } catch (e) { console.warn('[storyrun] prewarm gps', e); }
    const names = warmList(M?.def?.steps, from, { castName, heroName });
    if (!names.length) return 0;
    const me0 = me();
    let room = Math.max(0, 8 - (cast.live?.length || 0)), n = 0;
    for (const name of names) {
      if (!M || M.tok.dead) break;
      const hero = name === heroName;
      if (!hero && (cast.get(name) || room <= 0)) continue;
      let f = null;
      try { f = hero ? await cast.double(name) : await cast.spawn(name); } catch {}
      if (!f) continue;
      if (!hero) room--;
      // (out of sight until a step stands it somewhere: hidden, under the street where he is)
      f.root.visible = false; f.root.position.set(me0.x, (me0.y || 0) - 60, me0.z); n++;
    }
    // (and the calls on the car's screen up to the next card: their offices built and compiled for the call's tile now,
    // under this one, and kept for them (sets.js pool()), not built as each rings mid-drive (the RC review's 180-400 ms
    // frozen frame on the street). Not holding the loop: what is not done by the card's end goes on behind the street)
    if (M && !M.tok.dead) n += await poolFeeds(from);
    return n;
  }
  // (a graded world's video calls (Goonstown r58.1): the offices of the next vcall up to the next card pooled too, so it
  // connects at once (vcall.js playPool / play's adopt))
  function callPool(steps, from) {
    if (!W.cineGrade) return {};
    for (let i = Math.max(0, from), n = 0; i < (steps || []).length && n < 6; i++, n++) {
      const s = steps[i]; if (n > 0 && s && s.type === 'transition') break;
      if (s && s.type === 'vcall' && !s.live) { try { return vcallOf().playPool(s); } catch (e) { console.warn('[storyrun] call pool', e); return {}; } }
    }
    return {};
  }
  W.hwPoolFirstCalls = () => { const m = (world.def.missions || [])[0]; const defs = callPool(m?.steps, 0); return Object.keys(defs).length ? setsOf().pool(defs).catch(() => 0) : Promise.resolve(0); };
  async function poolFeeds(from) {
    // (Goonstown r58.1: a call whose face the world gives it (calls.faces, callFace) is pooled as well, so its picture is up
    // as it is answered, not a letter while its office builds)
    const steps0 = M?.def?.steps || [], steps = W.cineGrade ? steps0.map((s) => (s && s.type === 'call' && !s.video ? callFace(s, castName(s.who) || s.who) : s)) : steps0;
    const feeds = feedList(steps, from, { castName, heroName });
    if (!feeds.length && !setRun) return 0; // (a mission with no call on the car's screen: no sets made for it)
    const vc = vcallOf(), defs = { ...callPool(M?.def?.steps, from) };
    if (!feeds.length && !Object.keys(defs).length) return 0;
    for (const f of feeds) defs[vc.poolKey(f.video, f.who)] = vc.feedDef(f.video, f.who);
    try { return await setsOf().pool(defs); } catch (e) { console.warn('[storyrun] prewarm feeds', e); return 0; }
  }
  // (the campaign clock as a chapter card shows it: the countdown / time steps straight after the card, set now, and the
  // clock held (rate 0) until release(); null when nothing follows to set and nothing runs)
  function cardClock(steps, from) {
    const rate = hwClock.rate;
    for (let i = from; i < (steps || []).length; i++) {
      const s = steps[i];
      if (s?.type === 'countdown' && !s.blend) { const h = parseCountdown(s.at); if (h != null) hwClock.setCountdown(h, { blend: 0 }); continue; }
      if (s?.type === 'time' && !s.blend) { const c = parseClock(s.at); if (c) hwClock.setHour(c.hour, { day: c.day, blend: 0 }); continue; }
      break;
    }
    hwClock.stop();
    return { release: () => { if (hwClock.rate === 0 && rate > 0) hwClock.run(rate, { to: hwClock.to }); } };
  }
  STEPS.transition = async (d, t) => {
    // (drone: the lens rides with him, lifting off his shoulder and up and out over the street as the picture goes, him
    // and his horse kept in the frame wherever he rides them (followShot); behind the card he is put on the far side,
    // and the picture comes back on him from out in front as he canters on, the lens swinging round behind him into the
    // ride's own view. ride: m/s he is still going when it comes back, a canter on, not stood still)
    const drone = d.drone && !ctx.flags.flowFast && !W.cutscene;
    let lift = null, D = null;
    if (drone) {
      D = createDirector(W); D.take();
      lift = followShot(D, t, { secs: 2.7, from: { a: 0.08, r: 7, h: 3.0 }, to: { a: 0.62, r: 16, h: 11 }, lead: [3, 10], fov: [46, 52] }).catch((e) => { if (!(e instanceof Stop)) console.warn('[storyrun] drone', e); });
      await delay(1.2, t).catch((e) => { D.release(0); throw e; });
    }
    let back = null, clock0 = null;
    // (a day's card in a world on the clock (Hotel Week's DAY TWO, 08:00) over black, never over the night it follows:
    // 0.97 left the last night's Geary, the Clift's marquee and the patrol car, faint under it (s2r0-01))
    const dayCard = !!(hwClock && d.clock && parseClock(String(d.clock)));
    await ui.fade(dayCard ? 1 : 0.97, d.drone ? 1.1 : 0.6);
    try {
      if (lift) await lift;
      if (d.place) putPlayer(placeOf(d.place), inCar() ? 'car' : 'walk');
      // (and its hour the clock's, the card's own `clock`: its preset word ('dawn': the engine's twilight) had put the
      // morning card and the first frames after it in a dim blue at 08:00)
      if (dayCard) pinTo(String(d.clock)); else if (d.time) { if (M.pin) pinTo(d.time); else setTime(d.time); }
      applySet(d.set);
      // (the next scenes' people readied under the card, and held under the fade a moment more if they are not yet:
      // their first frame no hitch on the street, prewarm.js)
      const warm = ctx.flags.flowFast ? null : prewarm(M.i + 1).catch((e) => console.warn('[storyrun] prewarm', e));
      // (s2 round 1, the UI critic's 01: DAY TWO's card said '136:00:00 to launch' while the launch clock beside it read
      // 135:58:59 / D2 08:01, the last mission's clock still running under the card, and the countdown step after the card
      // put it back a minute. The card is the moment: the clock steps the story sets straight after it (a countdown, an
      // hour, with no blend) are set under it now, and the clock is held there until the card has gone; those steps
      // still run after it as written (the same value again, and the phone's glance))
      clock0 = hwClock ? cardClock(M.def.steps, M.i + 1) : null;
      await hud.card({ kicker: d.kicker || d.clock || '', text: tokens(d.text), sub: tokens(d.sub || '') }, ctx.flags.flowFast ? 0.8 : (d.secs || 2.6));
      // (the card's own time is the warm-up's: past it, held a beat at most, never up to 3 s more of black (the RC
      // review); whatever is not built by then is built on its first use)
      if (warm) await Promise.race([warm, delay(WARM_HOLD, t).catch(() => {})]);
      if (d.ride && inCar()) { car.speed = d.ride; app.cameraSystem.resetForTeleport?.(); }
      if (D) back = followShot(D, t, { secs: 3.4, from: { a: 2.7, r: 9, h: 1.6 }, to: { a: 0.12, r: 7.5, h: 3.1 }, lead: [1, 4], fov: [40, 46] }).catch((e) => { if (!(e instanceof Stop)) console.warn('[storyrun] drone', e); });
    } finally {
      if (clock0) clock0.release();
      await ui.fade(0, d.drone ? 1.0 : 0.6);
      if (D) { try { if (back) await back; } finally { await D.release(0.6); } }
    }
  };
  STEPS.actEnd = async (d, t) => {
    // (hwsr cinema s6: `black`, the act's end on full black: the last frame faded out, the set let go behind the black, the
    // card and the credits over it; on a phone no text over the city)
    if (d.black) { await ui.fade(1, 0.9); if (linger) await endLinger(false); else try { await setRun?.release(); } catch {} }
    const stats = (d.stats || []).map((s) => [s.label, s.value]);
    ui.passed({ title: tokens(d.heading || d.title || ''), stats, note: d.quote ? `"${d.quote.text}"${d.quote.by ? ' · ' + d.quote.by : ''}` : '' }, ctx.flags.autoCard ? 1.5 : Math.max(4, d.minSecs || 0));
    await delay(ctx.flags.autoCard ? 1.6 : Math.max(4, d.minSecs || 0) + 0.4, t);
    if (d.cliff) await action.cliff(d.cliff, ctx.flags.autoCard ? 1.2 : 3.6);
    if (d.next) await hud.card({ kicker: d.next.kicker || 'NEXT', text: d.next.text, sub: d.next.sub || '' }, ctx.flags.autoCard ? 0.8 : (d.next.secs || 3));
  };

  // a choice: hud.choice; each option's set, reply and goto; the silence when it times out
  async function choose(c, t) {
    const options = c.options.map((o) => ({ text: tokens(o.text), locked: false }));
    const who = castName(c.who);
    const shown = hud.choice({ prompt: tokens(c.prompt), who, color: colorOf(who), options, secs: c.timeout || 0, dflt: c.timeout && c.default != null ? c.default : null });
    // (a test drive takes option n after a beat, as a player would)
    if (ctx.flags.autoChoose != null) { const pick = hud.choosing; setTimeout(() => { if (hud.choosing === pick) pick?.pick(Math.min(options.length - 1, ctx.flags.autoChoose)); }, 1200); }
    let i = await Promise.race([shown, wait(() => false, t).catch((e) => { hud.choosing?.cancel(); throw e; })]);
    if (i < 0 && c.default != null) i = c.default;
    M.log.push(['choice', c.prompt, i]);
    if (c.fork) M.state.forks = { ...(M.state.forks || {}), [c.fork]: i };
    if (i < 0) {
      if (c.silenceValue && c.flag) M.state.flags[flagName(c.flag)] = c.silenceValue;
      if (c.silenceReply) { const s = tuple(c.silenceReply); await say(castName(s.who), s.text, t); }
      return {};
    }
    const o = c.options[i];
    if (c.flag) M.state.flags[flagName(c.flag)] = o.value ?? i;
    applySet(o.set);
    if (o.reply) { const s = tuple(o.reply); await say(castName(s.who), s.text, t); }
    return o.goto ? { goto: o.goto } : {};
  }
  STEPS.choice = async (d, t) => choose(d, t);
  // a world call's react pools and register for calls.js define(): { react: { tooClose: [[tup], [tup, tup]...] },
  // cool: 7, mode } (up to 4 variants a pool, the four kinds only, each a line or an exchange of up to 4: talk.js
  // reactPools; a register only one of the three)
  const REGISTERS = ['normal', 'whisper', 'fast'];
  function callReacts(d, toTup) {
    const out = {}, pools = reactPools(d.react, toTup);
    if (pools) { out.react = pools; out.cool = 7; }
    if (REGISTERS.includes(d.register)) out.mode = d.register;
    return out;
  }

  // a call: the car phone (auto / inCar: calls.js, its rules: only at the wheel, on hold on foot, wraps when its leg
  // ends) or a phone that rings (E or Y answers, X or N declines; the caller card, Mog City's), then its choice
  STEPS.call = async (d, t, ride) => {
    // (hwsr cinema-s5: a call taken in a room (`room`: { set, shots }): the room built and its shots played first, held
    // on screen through the call (roomCall below poses the hero on his phone); a ?step= jump to the call lands there too)
    if (d.room?.set && !inCar() && !setRun?.active) { try { await STEPS.cutscene({ type: 'cutscene', set: d.room.set, shots: d.room.shots || [], linger: ['call'] }, t); } catch (e) { console.warn('[storyrun] call room', e); } }
    // (the card is the far end of the line: a call the hero makes (who: Cal) shows the one he calls, the first other
    // speaker; the hero never shows on a call card of his own)
    const lines0 = (d.lines || []).map(tuple), far = castName(d.who) === heroName ? lines0.map((l) => castName(l.who)).find((w) => w && w !== heroName) : null;
    const who = far || castName(d.who), color = colorOf(who);
    // (hwfix3, the owner, 2 Dec: "especially with the cell phone or facetime calls, i don't see any faces or talking when
    // they happen across entire game". In a world that asks for it (calls.faces: { <cast name>: office look, '*': look }),
    // every call from someone with a body is a video call by default: the caller on their own webcam in their own place,
    // talking, where the call had only their initial on the card; the light by the clock's hour when it rings. A call's own
    // `video` (or video: false), a landline (bell, 'the room phone') and a call from the hero are as they were)
    d = callFace(d, who);
    // (a car-phone line with its beat: calls.js times a world's lines by turns.js, as a scene's: talk.js callTup)
    const lines = lines0, toTup = (l) => callTup(l, castName, colorOf, tokens);
    // one of Mog City's own car-phone calls by its id (calls.js CALLS: its lines, recordings and rules), wrapped and
    // hurried by the distance left to the leg's mark, as its mission does
    if (d.ref && W.calls?.CALLS && Object.prototype.hasOwnProperty.call(W.calls.CALLS, d.ref)) {
      const near = (k) => (k ? () => !!M.dest && dist(me(), M.dest.x, M.dest.z) < k : undefined);
      W.calls.start(d.ref, { step: ui.stepId, wrapWhen: near(d.wrapNear), hurryWhen: near(d.hurryNear) });
      M.log.push(['call', d.ref]);
      if (ride) { await wait(() => false, t).catch(() => {}); if (W.calls.owes?.(d.ref)) W.calls.stop({ quiet: true, of: 'pack:' }); return; }
      await wait(() => W.calls.state()?.id !== d.ref || W.calls.owes?.(d.ref) !== 'main', t);
      return;
    }
    // call waiting (interrupts: true): a call that rings while a car-phone call is on comes up as a second card, CALL
    // WAITING; answered, the live call goes on hold (its pause line, as when he gets out: calls.js hold), this one is
    // said on the phone, then the live one is back (its resume line) and goes on from where it was; declined (or not
    // answered), its voicemail, and the live call never stopped
    // (a ride-along call of the step before still finishing (calls.js def.finish): it hangs up after the line it is
    // saying, then this one rings; a call waiting is the exception, it holds the call instead)
    if (!d.interrupts && !ride && W.calls?.yieldFinishing?.()) { const t0 = now(); await wait(() => !W.calls.state()?.finishing || now() - t0 > 9000, t); await delay(0.4, t); }
    // (a ride-along call of this step still ringing, or about to (rung after the car rolls, 1.5 s of ringing): it is
    // given up to 6 s to be answered, so the call waiting finds it on the line instead of ringing over it)
    if (d.interrupts && W.calls?.state) {
      const pending = () => { const s = W.calls.state(); return !!s?.id && String(s.id).startsWith('pack:') && (s.state === 'wait' || s.state === 'ring'); };
      if (pending()) { const t0 = now(); await wait(() => !pending() || now() - t0 > 6000, t); }
    }
    if (d.interrupts && W.calls?.live && W.calls.state?.()?.state === 'talk') return callWaiting(d, t, who, color, lines);
    // (a live video call on the phone (vcall live): this call rings once it has hung up, not over it on the same phone;
    // KC-2's Kiki on the tail's car phone while her live call was still on, the picture lost between them)
    if (W.vcallLive) await wait(() => !W.vcallLive, t);
    // (the car phone: an inCar call, or one that answers itself while he drives or is at the wheel; an `auto` call on
    // foot, as a video call outside his building, is answered at once and played on the phone below: calls.js would
    // hold it for a car he is not in)
    if ((d.inCar || (d.auto && (ride || inCar()))) && W.calls?.define) {
      const id = `pack:${M.def.id}:${M.i}:${ride ? 'd' : 's'}:${who}`;
      const f0 = {}; for (const n of new Set([who, ...lines.map((l) => castName(l.who))])) f0[n] = cast.f0(n);
      // (GM5: a world's action call has Jane's tools: react pools for what he does (too close, hit, lost, spotted: 2-3
      // lines each, 7 s apart) and a register (normal, whisper, fast); a world without them is as before)
      // (span: the call goes on over the next `span` steps (legs of the drive, a tail, a chase), its extras and all,
      // and wraps when the last of them ends: a long talk across a multi-leg drive (Jane's m1-drive) not cut at the
      // first arrival; a cutscene, the mission's end or the next call still end it, the next call after its wrap)
      const span = Math.max(0, Math.min(6, Math.round(+d.span || 0)));
      const ok = (a) => a.filter(Boolean);
      // (a ride-along call with nothing more to say once its lines are said (no extra blocks, no wrap lines, no react
      // pools, no span): it hangs up then, its picture and the phone put away, not held open silent until the leg ends
      // (PP-5's Bernie tile, up 3 minutes after his last line, audit 27 Nov). hangup: false keeps it on)
      const done = ride && d.hangup !== false && !(d.extra || []).length && !(d.wrap || []).length && !d.react && !span;
      W.calls.define(id, { ...callReacts(d, toTup), who, color, f0, step: ui.stepId, main: ok(lines.map(toTup)), extra: (d.extra || []).map((b) => ok(b.map(toTup))).filter((b) => b.length), wrap: ok((d.wrap || []).map(toTup)),
        pause: ok((d.hold?.pause || []).map(toTup)), resume: ok((d.hold?.resume || []).map(toTup)), trigger: d.inCar || d.auto ? 'enter-car' : 'phase-start', delay: 2, wrapAfterMain: !ride || done, finish: !!ride, span, beats: true });
      const hostDone = { v: false };
      W.calls.start(id, { step: ui.stepId, wrapWhen: () => hostDone.v || done });
      // (a video call on the car's screen: the caller in their office, top right, while the call is on; vcall.js feed)
      if (d.video && who !== heroName) { const vc = vcallOf(); const tf = tokOf(M.tok); vc.feed(d.video, who, () => !!W.calls.state() && W.calls.state()?.id === id, tf, 'vfeed', () => !W.calls.state()?.held).catch((err) => console.warn('[storyrun] vcall feed', err)); }
      M.log.push(['call', who]);
      if (ride) { await wait(() => false, t).catch(() => {}); if (!span) { hostDone.v = true; W.calls.wrap?.(); } return; }
      // (as its own step: until it has said its main lines, at the wheel)
      await wait(() => W.calls.live === id || !W.calls.state() || W.calls.state()?.id !== id, t);
      await wait(() => W.calls.state()?.id !== id || W.calls.owes?.(id) !== 'main', t);
      if (d.choice) return choose(d.choice, t);
      return;
    }
    // (not over a line of the story's: it rings once the line is said, as the car phone's calls do (calls.js waiting);
    // ww6-05, the ring over Jay's line in the chase. 8 s at most)
    await lineClear(t);
    // (hwsr ui-driving-3, N6: a call on the room phone (role 'the room phone', or bell: true) rings as the hotel's desk
    // phone does, a classic bell, not Jake's cell ringtone, and its card says so)
    const bell = d.bell === true || /room phone/i.test(String(d.role || ''));
    if (bell) deskBell(d.auto ? 1 : 2); else sfx.play('ring', { gain: 0.16, times: d.auto ? 1 : 2 });
    const roleText = bell ? String(d.role || 'the room phone').replace(/^./, (c) => c.toUpperCase()) : null;
    ui.caller(who, color, roleText || (d.auto ? (d.role || 'Incoming call') : 'Incoming call'));
    // (hwsr ui-driving-3, M12: a call that rings on a lock screen (lock: 'post', Dana's on Junie's phone: its wallpaper Jake's
    // viral post) shows that screen beside the card while it rings, inside the phone's frame only; off once answered)
    const lockEl = d.lock ? document.querySelector('.wg-caller') : null;
    if (lockEl) lockEl.classList.add(`hw-lock-${String(d.lock).replace(/\W/g, '')}`);
    let answer = d.auto ? true : null;
    const onKey = (e) => { if (W.paused || e.repeat) return; if (['KeyE', 'KeyY'].includes(e.code)) { answer = true; e.stopImmediatePropagation(); } else if (['KeyX', 'KeyN'].includes(e.code)) { answer = false; e.stopImmediatePropagation(); } };
    addEventListener('keydown', onKey, true);
    const rs = ringOf(d);
    if (!d.auto) ui.help('Press [E|ANSWER] to answer, [X|DECLINE] to decline.', rs + 1);
    const t0 = now();
    try {
      await wait(() => answer != null || (ctx.flags.autoAnswer && now() - t0 > 1500) || (now() - t0) / 1000 > rs, t);
      if (d.auto) await wait(() => now() - t0 > 900, t);
    } finally { removeEventListener('keydown', onKey, true); ui.help(null); }
    // (a ring that runs out: answered in a world that asks for it (calls.ringOut 'answer', ringSecs), else as it always
    // was, declined, its voicemail played (Pickup Time's), unless the run answers every call)
    if (answer == null && (ringOutAnswers() || ctx.flags.autoAnswer)) answer = true;
    // (a call the story cannot do without (pickup: true, Mission 01's Dana with the shopping list): a ring that runs out is
    // answered, and a decline is rung straight back)
    if (d.pickup === true && !answer) { if (answer === false) { ui.help(`${who} calls straight back.`, 2.2); sfx.play('ring', { gain: 0.14, times: 1 }); await delay(1.6, t); } answer = true; }
    if (!answer) {
      ui.caller(null); sfx.play('hangup', { gain: 0.12 });
      applySet(d.decline);
      M.state.declined = (M.state.declined || 0) + 1;
      if (d.voicemail) { await voicemail({ who: castName(d.voicemail.from) || who, text: d.voicemail.text, secs: d.voicemail.secs }, t); applySet(d.voicemail.set); }
      return;
    }
    if (lockEl) lockEl.className = lockEl.className.replace(/\bhw-lock-\w+/g, '').trim();
    applySet(d.answer);
    ui.caller(who, color, d.role || 'On call');
    M.log.push(['call', who]);
    // (on a world's foldable phone (calls.style 'fold', fold.js) a video call on foot shows its caller on the phone too)
    let talking = true;
    // (on foot, the phone to the hero's ear while it lasts: game.js W.dan.phone)
    // (r56: a video call (the caller's face on his phone) held in front of his face, a voice call at the ear: game.js)
    // (C3.2, the owner: no phone in Jake's hand on a call at all, the grip gone with it: a world's def.heroEarbuds puts
    // NOTICEABLE white earbuds in both his ears instead (wardrobe.js 'earbuds-call'), his hands free and natural; the call's
    // tile and screen as they were)
    const buds = !!W.pack?.def?.heroEarbuds, heroFig = () => { const b = W.dan?.body; if (!b) return null; return b.isObject3D ? (b.__fig ||= { root: b }) : b; };
    const budsOn = (on) => { const f = heroFig(); if (f) try { wardrobe.wear(f, 'earbuds-call', on); } catch {} };
    const onFoot = !inCar() && W.dan?.phone; if (onFoot) { if (buds) budsOn(true); else W.dan.phone(true, d.video ? 'video' : 'ear'); }
    // (in a set (Room 1412: the explore lingers through Dana's call), the hero's double holds his phone out on speaker,
    // and the phone that lay lit on the bed is the one in his hand)
    const roomCall = !!(setRun?.active && setRun.people?.get(heroName)) && who !== heroName;
    const bedPhone = roomCall ? setRun.active.scene?.getObjectByName('hw-bed-phone') : null;
    if (roomCall) { try { setRun.act([buds ? { who: heroName, pose: 'idle', prop: null, wear: ['earbuds-call'] } : { who: heroName, pose: 'phone', prop: 'phone' }]); } catch {} if (bedPhone && !buds) bedPhone.visible = false; }
    // (hwfix2, 1 Dec, the owner: "I can't see Dana on the video call". A call taken in a room it built (`room`, its `lens`
    // 'hero'): the lens cut in to him on his phone, as after a look round)
    if (roomCall && d.room?.lens === 'hero' && linger) { const L = heroCallLens(); if (L) setRun.frame({ pos: L.pos, look: L.look, fov: L.fov }); }
    // (a video call on foot (`video`): the caller on their webcam in their own place, on the phone (a world's foldable
    // phone: its inner screen) or the top-right picture; over a room held on screen too (overSet: the call in Room 1412 is
    // played in its set, held as a linger, where a cutscene hides the street's call picture)
    if (d.video && who !== heroName && (ui.fold || roomCall)) vcallOf().feed(d.video, who, () => talking, tokOf(M.tok), 'vfeed', () => true, { overSet: roomCall }).catch((err) => console.warn('[storyrun] vcall feed', err));
    try {
      for (const l of lines) await say(castName(l.who), l.text, t, { secs: l.secs, phone: castName(l.who) !== heroName ? (d.video ? 'video' : true) : false, ...beatIn(l) });
      if (d.choice) return await choose(d.choice, t);
    } finally { talking = false; if (onFoot) { if (buds) budsOn(false); else W.dan.phone(false); } if (roomCall) { try { setRun.act([{ who: heroName, pose: 'idle', prop: null, ...(buds ? { wear: [] } : {}) }]); } catch {} if (bedPhone) bedPhone.visible = true; } ui.caller(null); sfx.play('hangup', { gain: 0.12 }); }
  };
  // (jh-polish2 B5, opt-in per world: a world's `calls: { ringOut: 'answer' }` (Jensen Heist's) rings RING_SECS at most
  // (a pack's own `ring` shorter only, never under RING_MIN) and a ring that runs out answers itself; only X or N
  // declines. It rang 8 s, and 6 in three of Jensen Heist's calls, and running out counted as declined, so a player who
  // only waited took the declined branch. Every other world keeps its ring (`ring`, else RING_OLD) and running out
  // declines, its voicemail played (Pickup Time's live calls))
  function ringOutAnswers() { return world?.def?.calls?.ringOut === 'answer'; }
  function ringSecs(d) { const r = Number.isFinite(+d.ring) && +d.ring > 0 ? +d.ring : RING_SECS; return Math.max(RING_MIN, Math.min(RING_SECS, r)); }
  function ringOf(d) { return ringOutAnswers() ? ringSecs(d) : (d.ring || RING_OLD); }
  // (a line of the story's up, not the call's own: waited out, 8 s at most, then a breath)
  async function lineClear(t) { if (!lineUp()) return; const t0 = now(); await wait(() => !lineUp() || now() - t0 > 8000, t); await delay(0.35, t); }
  async function callWaiting(d, t, who, color, lines) {
    await lineClear(t);
    const live = W.calls.state()?.id;
    sfx.play('ring', { gain: 0.12, times: 1 });
    const show = (status) => ui.caller(who, color, status);
    show('Call waiting');
    // (its office built while it rings: answered, its picture is up at once)
    if (d.video && who !== heroName) vcallOf().prefetch?.(d.video, who, 'vfeed2');
    let answer = d.auto ? true : null;
    const onKey = (e) => { if (W.paused || e.repeat) return; if (['KeyE', 'KeyY'].includes(e.code)) { answer = true; e.stopImmediatePropagation(); } else if (['KeyX', 'KeyN'].includes(e.code)) { answer = false; e.stopImmediatePropagation(); } };
    addEventListener('keydown', onKey, true);
    const rs = ringOf(d);
    if (!d.auto) ui.help('Call waiting: [E|ANSWER] to answer, [X|DECLINE] to decline.', rs + 1);
    const t0 = now();
    try { await wait(() => answer != null || (ctx.flags.autoAnswer && now() - t0 > 1500) || (now() - t0) / 1000 > rs, t); }
    finally { removeEventListener('keydown', onKey, true); ui.help(null); }
    // (a call waiting that rings out, in a world that asks for it, is answered too: the live call goes on hold, as when
    // E is pressed; else declined, as it always was)
    if (answer == null && (ringOutAnswers() || ctx.flags.autoAnswer)) answer = true;
    M.log.push(['call-waiting', who, live, !!answer]);
    if (!answer) {
      applySet(d.decline); M.state.declined = (M.state.declined || 0) + 1;
      if (W.calls.state()?.id === live) ui.caller(null);
      if (d.voicemail) { await voicemail({ who: castName(d.voicemail.from) || who, text: d.voicemail.text, secs: d.voicemail.secs }, t); applySet(d.voicemail.set); }
      return;
    }
    // (the live call on hold: its line playing finished, its pause line, then this one's card over it)
    W.calls.hold?.(true);
    // (on hold once its line playing is done, its hold line said: 'Go, I'll hold.' heard out before the new caller)
    { const t0 = now(); await wait(() => W.calls.state()?.id !== live || (W.calls.state()?.held && !W.calls.talking) || now() - t0 > 15000, t).catch(() => {}); }
    await delay(0.3, t);
    applySet(d.answer); show(d.role || 'On call');
    // (a video call waiting: its caller on the car's screen while it talks, over the held call's picture)
    let talking = true;
    if (d.video && who !== heroName) { const vc = vcallOf(); vc.feed(d.video, who, () => talking, tokOf(M.tok), 'vfeed2', () => true, { cardOff: true }).catch((err) => console.warn('[storyrun] vcall feed', err)); }
    try {
      for (const l of lines) { show(d.role || 'On call'); await say(castName(l.who), l.text, t, { secs: l.secs, phone: castName(l.who) !== heroName, ...beatIn(l) }); }
      if (d.choice) return await choose(d.choice, t);
    } finally { talking = false; sfx.play('hangup', { gain: 0.1 }); ui.caller(null); W.calls.hold?.(false); }
  }
  async function voicemail(d, t, label = 'Voicemail') {
    const who = castName(d.who);
    sfx.play('ding', { gain: 0.25 });
    ui.caller(who, colorOf(who), label);
    try { await say(who, d.text, t, { secs: d.secs, phone: true }); } finally { ui.caller(null); }
  }
  STEPS.voicemail = async (d, t) => { await voicemail(d, t); applySet(d.set); };
  STEPS.voicenote = async (d, t) => { await voicemail(d, t, 'Voice note'); applySet(d.set); };

  // a fight on foot: combat's crew at the arena (the Suits' men, as many as the step names), the counter, out cold or
  // 150 m off fails. A man the forge made (a cast member with his own body: Pickup Time's Pedro Delgado) fights in it:
  // the Suit combat spawns for him (its brain, its hits, its knockdowns and ragdoll) is not drawn, and his own body is its
  // puppet (puppet): where it stands and how it tumbles, and each of its clips played as Dan's clip for the same move
  // (DAN_OF: a jab as his jab, a knockdown as his fall), at the same point through it, so his blows land when its do
  const DAN_OF = { suitIdle: 'fight', thugIdle: 'fight', suitIdleGuide: 'argue', guard: 'fight', suitWalk: 'guardF', suitWalk2: 'guardF', walk: 'guardF', jog: 'jog', suitRun: 'jog', run: 'run', sprint: 'sprint', suitDash: 'run',
    suitBack: 'guardB', suitLeft: 'guardL', suitRight: 'guardR', thugPunch1: 'jab', thugPunch2: 'cross', thugKick: 'ffKick', bruteSlam: 'hook', hitReact: 'hit', thugKnockdown: 'fall', thugGetUp: 'getup',
    thugStumbleBack: 'hitChest', thugStumbleLeft: 'hitHead', thugStumbleRight: 'hitHead', suitTauntBye: 'shrug', suitTauntByebye: 'shrug' };
  function puppet(e, who) {
    const c = def0.cast?.[who];
    if (!c || c.model || !c.glb || cast.isHero(who)) return null;
    const hide = () => e.inner.traverse((o) => { if (o.isMesh) o.visible = false; });
    hide();
    const P0 = { e, fig: null, sync() {} };
    cast.get(who)?.restore?.();
    cast.spawn(who, { x: e.pos.x, z: e.pos.z, heading: e.root.rotation.y }).then((fig) => {
      if (!fig?.clip || !fig.mixer) { e.inner.traverse((o) => { if (o.isMesh) o.visible = true; }); return; }
      M.npcs.add(who); P0.fig = fig;
      const inner = fig.root.children[0], q0 = inner.quaternion.clone(), p0 = inner.position.clone();
      fig.mixer.stopAllAction();
      let curN = null, act = null;
      P0.sync = () => {
        if (!e.root.parent) return;
        hide();
        fig.root.visible = true; fig.root.position.copy(e.root.position); fig.root.rotation.y = fig.heading = e.root.rotation.y;
        inner.quaternion.copy(e.inner.quaternion).multiply(q0); inner.position.copy(p0).add(e.inner.position);
        const n = e.curName, idle = e.state === 'idle';
        const want = idle && /^(suitIdle|thugIdle|guard)$/.test(n) ? 'idle' : idle && /walk/i.test(n || '') ? 'walk' : DAN_OF[n] || 'fight';
        if (want !== curN) {
          curN = want;
          const cl = fig.clip(want) || fig.clip('fight') || fig.clip('idle');
          if (cl) { const a = fig.mixer.clipAction(cl); a.reset(); a.enabled = true; a.setLoop(THREE.LoopRepeat, Infinity); a.timeScale = 0; a.play(); if (act && act !== a) a.crossFadeFrom(act, 0.12, false); act = a; }
        }
        if (act && e.cur) {
          const dur = e.cur.getClip().duration || 1, k = e.cur.loop === THREE.LoopOnce ? Math.min(1, e.cur.time / dur) : ((e.cur.time / dur) % 1 + 1) % 1;
          act.time = k * act.getClip().duration * 0.999;
        }
      };
      fig.restore = () => { inner.quaternion.copy(q0); inner.position.copy(p0); fig.mixer.stopAllAction(); fig.play?.(c.idle || 'idle'); fig.restore = null; };
    }).catch((err) => console.warn('[storyrun] fight body', who, err));
    return P0;
  }
  STEPS.fight = async (d, t) => {
    const combat = W.combat;
    if (!combat?.spawnCrew) { console.warn('[storyrun] no fight on this page'); return; }
    // (the library's creatures for foes, or a boss: creatureFight; New York's fights never name them)
    if (d.foes || d.boss || d.waves) return creatureFight(d, t);
    // (a ranch's fight is in its yard, never at its gate on the road verge, ranch.js: the place's x, z is the gate, a
    // car's end; its ax, az the yard, yardOf. Off the car at the gate, he is put on foot at the yard's front, the car
    // left at the gate)
    const p = placeOf(d.arena);
    mustReach(yardOf(p).x, yardOf(p).z, 'person', d, p);
    const pa = yardOf(p);
    if (inCar()) { putAt(W, { car: [car.position.x, car.position.z, car.heading] }); outBesideCar(W); }
    if (dist(P.position, pa.x, pa.z) > 30) {
      if (pa.yard) { const h = pa.heading ?? 0, g = footing(pa.x - Math.sin(h) * 9, pa.z - Math.cos(h) * 9, pa, 'fight'); putAt(W, { dan: [g.x, g.z, h] }); app.cameraSystem.resetForTeleport?.(); }
      else putPlayer(p, 'walk');
    }
    const ax = P.position.x, az = P.position.z;
    app.trafficSystem.hold?.([{ minX: ax - 40, maxX: ax + 40, minZ: az - 40, maxZ: az + 40 }]);
    combat.clear?.();
    // (the lesson's first line names the men to hit: a world's men are never Mog City's Suits; Colter Land, 16 Nov)
    // (Mog City's own story as a world, packs/mog-city.json, keeps its Suits)
    combat.foeLine = d.lessonLine || (def0.id === 'mog-city' ? null : 'Hit them');
    // (the rules: the step's, else combat's own: Mog City's first fight teaches, FIGHT BASICS)
    if (d.rules) try { combat.debug?.rules?.(d.rules); } catch {}
    combat.player.maxHp = d.hp || combat.player.maxHp; combat.player.hp = combat.player.maxHp;
    const autoGetUp = combat.player.autoGetUp; combat.player.autoGetUp = d.win === 'survive';
    let down = false;
    const offDown = combat.player.onDown(() => { if (d.win !== 'survive') down = true; });
    const n = Math.max(1, d.enemies.length), f = P.heading;
    // (where they stand: the step's place, else 7 m ahead of him)
    const at0 = d.crewAt ? placeOf(d.crewAt) : null;
    const c0 = footing(at0 ? (at0.cx ?? at0.x) : ax + Math.sin(f) * 7, at0 ? (at0.cz ?? at0.z) : az + Math.cos(f) * 7, at0 || { x: ax, z: az }, 'fight');
    const crews = [combat.spawnCrew({ x: c0.x, z: c0.z, count: n, props: true }).engage()];
    // (a forged man in his own body: puppet)
    const puppets = d.enemies.map((who, k) => (crews[0].enemies[k] ? puppet(crews[0].enemies[k], castName(who)) : null)).filter(Boolean);
    const crew = { alive: () => crews.reduce((a, c) => a + c.alive(), 0) };
    M.crew = crew;
    let total = n, more = d.reinforce || null, lastK = 0, talk = false, lastHp = combat.player.hp;
    // (in the saddle, as in a creature fight: what the mission put in his hand is his again and lasts the fight)
    const H = W.horse, armK = d.arm || (d.saddle ? 'bat' : null) || M.def.steps.slice(0, M.i).reverse().find((x) => x.type === 'mount' && x.arm)?.arm;
    const arming = () => { if (H?.saddle && armK && H.mounted && !H.saddle.weapon) try { H.arm(armK); } catch {} };
    const fightSay = (lines) => { talk = true; (async () => { for (const l of lines.map(tuple)) await say(castName(l.who), l.text, M.tok); })().catch(() => {}).finally(() => { talk = false; }); };
    const timedBarks = Array.isArray(d.barks) ? d.barks.filter((l) => l && Number.isFinite(+l.at)).map((l) => ({ ...l, at: +l.at })).sort((x, y) => x.at - y.at) : [];
    const climaxHp = new Map(), climaxOut = new Set();
    const label = d.counter || 'DOWN';
    ui.counter(label, `0/${n}`);
    gps.objective(parts(d.objective || (d.win === 'survive' ? 'Stay on your feet.' : 'Beat them all.'), 'red'), null);
    const t0 = now();
    if (d.win === 'survive' || d.timer) M.fightTimer = { left: d.timer || 60 };
    try {
      await wait(() => {
        for (const pp of puppets) pp.sync();
        const alive = crew.alive(), k = total - alive;
        // (the hits he takes, for the MISSION PASSED card)
        const hp = combat.player.hp; if (hp < lastHp - 0.5) M.stats.hits++; lastHp = hp;
        if (armK) arming();
        // more of them run in at `at` down (Mission 1's Dash), from about 30 m off him; a bark at each count
        if (more && k >= (more.at ?? 1)) {
          const src = more.from ? placeOf(more.from) : null, dx = src ? src.x - P.position.x : -Math.sin(f) * 30, dz = src ? src.z - P.position.z : -Math.cos(f) * 30, kk = Math.min(1, 30 / Math.max(1, Math.hypot(dx, dz)));
          crews.push(combat.spawnCrew({ x: P.position.x + dx * kk, z: P.position.z + dz * kk, count: more.count || 1, props: false }).engage());
          total += more.count || 1; if (more.say) fightSay(more.say); more = null; return false;
        }
        if (k !== lastK) { lastK = k; const b = Array.isArray(d.barks) ? null : d.barks?.[k]; if (b && !talk && alive > 0) fightSay([b]); }
        // (C3.4, the climax: lines at their second into the fight (a list of { who, text, at }), never over one another (a
        // line still being said holds the next back); and with `climax`, every heavy blow on a man a beat of slow motion
        // with the camera punched in on it, and his going down a low cinematic beat of its own)
        { const secs0 = (now() - t0) / 1000; while (timedBarks.length && secs0 >= timedBarks[0].at && !talk) fightSay([timedBarks.shift()]); }
        if (d.climax) for (const e of combat.enemies || []) {
          const was = climaxHp.has(e) ? climaxHp.get(e) : e.hp; climaxHp.set(e, e.hp);
          if (e.alive && was - e.hp >= 8) { try { combat.slowmo?.(0.42, 0.3, 0.22); combat.cam?.punch?.(1.15); } catch {} }
          if (!e.alive && !climaxOut.has(e)) { climaxOut.add(e); try { combat.cine?.(e, 2.2, { slow: true, low: true }); } catch {} }
        }
        ui.counter(label, `${k}/${total}`);
        for (const e of combat.enemies) if (e.alive) gps.blip('e:' + e.id, { x: e.pos.x, z: e.pos.z, kind: 'enemy' }); else gps.unblip('e:' + e.id);
        if (down) throw new Fail(tokens(d.why || `${heroName} got knocked out.`), 'ko');
        if (dist(me(), ax, az) > 150) throw new Fail('You left the fight.', 'left');
        const secs = (now() - t0) / 1000;
        if (d.timer) hud.timer(d.timer - secs, d.win === 'survive' ? 'HOLD ON' : 'TIME');
        if (d.win === 'survive') return secs >= (d.timer || 60);
        if (d.timer && secs > d.timer) throw new Fail(tokens(d.why || 'You ran out of time.'), 'time');
        return alive === 0 && !more;
      }, t);
      M.stats.ko += total;
    } finally {
      offDown?.(); combat.player.autoGetUp = autoGetUp; if (d.rules) try { combat.debug?.rules?.(null); } catch {}
      for (const id of [...gps.blips.keys()]) if (id.startsWith('e:')) gps.unblip(id);
      ui.counter(null); hud.timer(null); M.crew = null; M.fightTimer = null;
    }
    if (d.win === 'survive') combat.clear?.();
    // (won: FIGHT BASICS down with the fight, and done for the session, combat/index.js lessonOff)
    combat.lessonOff?.();
    // (a puppet goes on with its man's fall for the beat after)
    if (puppets.length) { const t1 = now(); await wait(() => { for (const pp of puppets) pp.sync(); return now() - t1 > 1000; }, t); }
    else await delay(1.0, t);
  };

  // a fight with the library's creatures (W.creatures, where the city has them: San Francisco): `foes` a crew round the
  // arena ([id | { id, count, height, name, heavy, stats }], ids creature-knight / -ogre / -centaur / -ape / -mech /
  // -scorpion / -trex), and a `boss` ({ id, name, height, phases, stats, at, hold: { wake, leash } }) at the arena's
  // middle (or its own `at` place) under the boss bar, in its lair when it has `hold` (it waits at home until he comes
  // within `wake` m or hits it, then fights within `leash` m of home). Done when every one of them is down; out cold,
  // or 150 m off, fails. On a horse he may stay in the saddle and fight from it (wagmi/horse/saddle.js); on foot as ever.
  //   { type: 'fight', arena: '@place', foes: [...], boss: {...}, objective, counter, hp, timer, why, barks }
  const nW0 = (d) => (d.foes || d.boss ? 1 : 0) + (Array.isArray(d.waves) ? d.waves.length : 0);
  async function creatureFight(d, t) {
    const combat = W.combat, C = W.creatures;
    if (!C?.fight) { console.warn('[storyrun] no creatures on this page: the fight passes'); return; }
    const p = placeOf(d.arena), { x: cx, z: cz } = footing(p.cx ?? p.x, p.cz ?? p.z, p, 'fight');
    // (too far to have ridden there: put at the arena's edge, as a fight of men puts him in it)
    if (dist(me(), cx, cz) > 80) putPlayer(p, inCar() ? 'car' : 'walk');
    const ex = me().x, ez = me().z;
    app.trafficSystem.hold?.([{ minX: Math.min(ex, cx) - 45, maxX: Math.max(ex, cx) + 45, minZ: Math.min(ez, cz) - 45, maxZ: Math.max(ez, cz) + 45 }]);
    // (the fight's slate cleared, unless it fights a creature an earlier step kept: a flee's chaser, on him already)
    const keeps = [d.boss, ...(d.waves || []).map((w) => w.boss)].some((b) => b && b.from && M.kept?.has(b.from));
    if (!keeps) combat.clear?.();
    combat.player.maxHp = d.hp || combat.player.maxHp; combat.player.hp = combat.player.maxHp;
    const autoGetUp = combat.player.autoGetUp; combat.player.autoGetUp = true;
    // (in the saddle: what the mission put in his hand (a mount step's `arm`, or the step's own) is his again, a retry
    // from the checkpoint too, and it lasts the fight: J is always a blow, never the buck in its place)
    // (SF 2040's creatures fight fiercely: the owner, 'way more aggressive in their approach of Cal': from 40 m, at a run,
    // more often, two at once, at him in the saddle too: wagmi/combat c.fierce)
    const fierce0 = combat.fierce; combat.fierce = d.fierce !== false;
    if (nW0(d) > 1) combat.waves = true; // (its own WAVE CLEARED, not the fight's ALL CLEAR after each)
    const H = W.horse, armK = d.arm || (d.saddle ? 'bat' : null) || M.def.steps.slice(0, M.i).reverse().find((x) => x.type === 'mount' && x.arm)?.arm;
    const arming = () => { if (H?.saddle && armK && H.mounted && !H.saddle.weapon) try { H.arm(armK); } catch {} };
    if (H?.saddle && armK) { H.saddle.keep = true; arming(); }
    let down = false;
    const offDown = combat.player.onDown(() => { down = true; });
    const handles = [];
    let lastK = 0, talk = false, lastHp = combat.player.hp, bossName = null, loading = 0;
    // (the guarded place and its integrity: `guard: { at, radius, hp, drain, label, why }`, a fight's camp. Every one of
    // them still marching that is inside it takes `drain` a second off; at none left the fight is lost)
    const G = d.guard ? (() => { const gp = d.guard.at ? placeOf(d.guard.at) : p; return { x: gp.cx ?? gp.x, z: gp.cz ?? gp.z, r: d.guard.radius || 18, hp: d.guard.hp || 100, left: d.guard.hp || 100, drain: d.guard.drain || 4, label: d.guard.label || 'CAMP' }; })() : null;
    const fightSay = (lines) => { talk = true; (async () => { for (const l of lines.map(tuple)) await say(castName(l.who), l.text, M.tok); })().catch(() => {}).finally(() => { talk = false; }); };
    // (a wave: its foes round its place (the arena, or its own `from`: they come from there), its boss at the middle or
    // at its own `at`, or a creature an earlier step kept (boss.from: a flee's id, already on him))
    function spawnWave(w) {
      const foes = (Array.isArray(w.foes) ? w.foes : []).map((x) => (typeof x === 'string' ? { id: x } : x));
      const B = w.boss ? (typeof w.boss === 'string' ? { id: w.boss } : w.boss) : null;
      const src = w.from ? markOf(w.from) : { x: cx, z: cz };
      const mine = [];
      if (foes.length) mine.push(C.fight({ foes, at: src }));
      if (B) {
        const kept = B.from ? M.kept?.get(B.from) : null;
        let h = kept;
        if (kept) {
          M.kept.delete(B.from);
          // (fought where the chase ended: a chaser more than 25 m off him (a block away) put on his trail 16 m back)
          const f = kept.fighters[0], q = me();
          if (f && !f.out && dist(q, f.pos.x, f.pos.z) > 25 && kept.trail?.length) {
            let k = kept.trail.length - 1; while (k > 0 && dist(q, kept.trail[k].x, kept.trail[k].z) < 16) k--;
            const b = kept.trail[k]; f.pos.set(b.x, cm.getGroundHeight(b.x, b.z, 'person'), b.z); f.yaw = Math.atan2(q.x - b.x, q.z - b.z);
          }
        }
        else {
          const bp = B.at ? placeOf(B.at) : null, at = bp ? { x: bp.cx ?? bp.x, z: bp.cz ?? bp.z } : src;
          h = C.spawn(B.id, { at, height: B.height, name: B.name, heavy: B.heavy, stats: B.stats, look: B.look, yaw: B.yaw != null ? (B.yaw * PI) / 180 : undefined,
            boss: { name: B.name, phases: B.phases, kind: B.kind }, hold: B.hold ? { wake: B.hold.wake ?? 20, leash: B.hold.leash ?? 40 } : null, aggro: !B.hold });
        }
        bossName = B.name || bossName;
        mine.push(h);
        watchWake(h, B.name, w);
        if (kept) { try { h.engage(); } catch {} }
      }
      // (a wave that comes from somewhere: in at a run, not waiting to be found)
      // (a fight with a `guard`: a wave from somewhere marches on the guarded place (their lair's home: the camp), and
      // turns on him only when he meets them on the way (13 m) or hits one)
      if (w.from && G) for (const h of mine) h.ready.then(() => { for (const f of h.fighters) { if (f.out) continue; f._march = f.T.speed; f.T.speed *= 1.8; f.lair = { home: new THREE.Vector3(G.x, 0, G.z), yaw: 0, wake: 13, leash: 90 }; f.set('home'); } });
      else if (w.from) for (const h of mine) { h.ready.then(() => { try { h.engage(); } catch {} }); }
      if (w.from && G) { const q = src; marker.at(q.x, groundY(q.x, q.z), q.z); gps.blip('wave', { x: q.x, z: q.z, kind: 'enemy', edge: true, name: w.alert || 'They come' }); juice.pointer({ x: q.x, z: q.z, label: w.alert || 'They come' }); }
      for (const h of mine) { loading++; Promise.resolve(h.ready).finally(() => { loading--; }); }
      handles.push(...mine);
      M.creatures = handles;
      return mine;
    }
    // (the lair's boss woken: its name called, and the step's line for it)
    function watchWake(boss, name, w) {
      let woke = false;
      boss.on('wake', () => {
        if (woke) return; woke = true; juice.alert(name || 'Boss', { sub: (w.alert || d.alert) ? tokens(w.alert || d.alert) : '', tone: 'red', sting: 'up', jolt: 0.4, secs: 2.4 }); const wl = w.wake || d.wake; if (wl && !talk) fightSay([wl]);
        // (the wake framed: a low lens behind his shoulder looking up at it, its whole height in the frame, while it shows
        // itself; then the fight's own camera. wakeShot: false leaves it out)
        const f = boss.fighters[0];
        if (f && d.wakeShot !== false && w.wakeShot !== false) {
          const hx = P.position.x, hz = P.position.z, dx = f.pos.x - hx, dz = f.pos.z - hz, n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n, H = f.height || 3;
          // (in the saddle the lens starts from his seat, 1.5 m up and a little further back, not the horse's flank)
          const back = 2.6 + H * 0.35 + (inCar() ? 1.6 : 0), gy = cm.getGroundHeight(hx, hz, 'person') + (inCar() ? 1.5 : 0);
          const cam = [hx - fx * back + fz * 1.4, gy + 0.9 + H * 0.12, hz - fz * back - fx * 1.4], cam2 = [hx - fx * (back + 1.2) + fz * 1.8, gy + 1.2 + H * 0.18, hz - fz * (back + 1.2) - fx * 1.8];
          const look = [f.pos.x, f.pos.y + H * 0.62, f.pos.z];
          // (first close on it from low down, looking up: its size; then over his shoulder: the two of them)
          const by = cm.getGroundHeight(f.pos.x, f.pos.z, 'person'), qx = f.pos.x - fx * H * 1.5 + fz * H * 0.55, qz = f.pos.z - fz * H * 1.5 - fx * H * 0.55;
          const close = [qx, by + 0.5, qz], close2 = [qx - fx * H * 0.25, by + 0.7, qz - fz * H * 0.25], up = [f.pos.x, by + H * 0.78, f.pos.z];
          // (a step's wakeCam: [x, y, z], the second a wide from there instead, the boss against what is behind it (The
          // Matriarch on the hill's top against the crater's glow in the west), its lens rising a little)
          const wc = Array.isArray(d.wakeCam) && d.wakeCam.length === 3 ? d.wakeCam : null;
          const second = wc ? { cam: wc, to: [wc[0], wc[1] + 1.2, wc[2]], look: [f.pos.x, by + H * 0.55, f.pos.z], dur: 2.4, fov: d.wakeFov || 40 } : { cam, to: cam2, look, dur: 1.6, fov: 44 };
          shotList([{ cam: close, to: close2, look: up, dur: 1.7, fov: 50 }, second], M.tok, { beat: true }).catch(() => {});
        }
      });
    }
    // waves: the step's own foes and boss first (when it has them), then each of `waves` in turn, once the last is down
    const waves = [...(d.foes || d.boss ? [{ foes: d.foes, boss: d.boss }] : []), ...(Array.isArray(d.waves) ? d.waves : [])];
    const nW = waves.length;
    let wi = 0;
    const first = spawnWave(waves[0]);
    await Promise.race([Promise.all(first.map((h) => h.ready)), wait(() => false, t)]);
    const fighters = () => handles.flatMap((h) => h.fighters);
    const crew = { alive: () => fighters().filter((f) => !f.out).length, creatures: true };
    M.crew = crew;
    const label = d.counter || 'DOWN';
    const tally = () => { const all = fighters(), k = all.filter((f) => f.out).length; if (nW > 1) ui.counter('WAVE', `${wi + 1}/${nW}`); else if (all.length > 1 && !cardLeft()) ui.counter(label, `${k}/${all.length}`); return k; };
    tally();
    gps.objective(parts(d.objective || (bossName ? `Beat **${bossName}**.` : 'Beat them all.'), 'red'), null);
    if (nW > 1) juice.alert(`WAVE 1/${nW}`, { sub: waves[0].alert ? tokens(waves[0].alert) : '', tone: 'red', sting: 'up', secs: 2 });
    if (waves[0].say) fightSay([waves[0].say]);
    const t0 = now();
    let between = 0, lastClear = -1;
    try {
      await wait(() => {
        const all = fighters(), alive = all.filter((f) => !f.out).length, k = all.length - alive;
        const hp = combat.player.hp; if (hp < lastHp - 0.5) M.stats.hits++; lastHp = hp;
        if (armK) arming();
        if (k !== lastK) { lastK = k; const b = d.barks?.[k]; if (b && !talk && alive > 0) fightSay([b]); }
        tally();
        // (the beats a player should feel: a boss's phase called out, a big one's roar felt through the screen, the
        // last of a wave and the last of the fight landed in slow motion)
        for (const f of all) {
          if (f.out) continue;
          if (f.boss && (f._ph ?? 0) !== f.boss.next) { f._ph = f.boss.next; juice.alert(f.boss.next >= f.boss.phases.length ? 'Last stand' : 'Enraged', { sub: `${f.boss.name || f.name} is faster now. Keep moving.`, tone: 'red', sting: 'hit', jolt: 0.45, secs: 2.2 }); juice.pulse(0.8); }
          const roaring = f.state === 'intro' || f.state === 'special';
          if (roaring && !f._roar && (f.big || f.boss)) { const q = me(), dd = dist(q, f.pos.x, f.pos.z); if (dd < 45) { try { W.crash?.jolt?.(clamp(0.7 - dd / 70, 0.15, 0.6), 0, 0); } catch {} juice.pulse(0.35); } }
          f._roar = roaring;
        }
        if (alive === 0 && all.length && loading <= 0 && k !== lastClear) { lastClear = k; if (nW > 1) juice.alert(wi + 1 < nW ? 'Wave cleared' : 'All clear', { sub: wi + 1 < nW && waves[wi + 1].alert ? `Next: ${tokens(waves[wi + 1].alert)}` : '', tone: 'green', sting: 'win', secs: 2 }); }
        for (const f of all) if (!f.out && !f.disposed) gps.blip('e:' + f.id, { x: f.pos.x, z: f.pos.z, kind: 'enemy', edge: !!f.boss || nW > 1, name: f.boss ? (f.name || '') : '' }); else gps.unblip('e:' + f.id);
        if (down) throw new Fail(tokens(d.why || `${heroName} got knocked out.`), 'ko');
        if (G) {
          const tt = now(), dt = Math.min(0.1, (tt - (G.t || tt)) / 1000); G.t = tt;
          let marching = 0;
          const q = me();
          for (const f of all) {
            if (f.out || f.disposed) continue;
            // (a body knocked to nowhere (a non-finite position): put back where it last stood)
            if (!Number.isFinite(f.pos.x) || !Number.isFinite(f.pos.z)) { if (f._ok) f.pos.copy(f._ok); else f.pos.set(G.x, cm.getGroundHeight(G.x, G.z, 'person'), G.z); } else (f._ok || (f._ok = new THREE.Vector3())).copy(f.pos);
            // (met on the way, in the saddle too (the fight's own wake reads him on foot): it turns on him)
            if ((f.state === 'home' || f.state === 'idle') && dist(q, f.pos.x, f.pos.z) < 13) try { f.wake(true); } catch {}
            const idle = f.state === 'home' || f.state === 'idle';
            if (!idle && f._march) { f.T.speed = f._march; f._march = null; }
            const inside = Math.hypot(f.pos.x - G.x, f.pos.z - G.z) < G.r;
            // (one walking in unopposed takes the whole of it; a fight among the tents a quarter)
            if (inside) G.left -= (idle && f.lair ? 1 : 0.25) * G.drain * dt;
            if (idle && f._march) marching++;
          }
          // (the next wave's way shown from June's call, before it comes: kept up through the breather)
          if (!marching && !between) { marker.hide(); gps.unblip('wave'); juice.pointer(null); }
          hud.bar(G.label, clamp(G.left / G.hp, 0, 1), `${Math.max(0, Math.round(G.left / G.hp * 100))}%`);
          if (G.left <= 0) throw new Fail(tokens(d.guard.why || 'They overran the camp.'), 'overrun');
        }
        const secs = (now() - t0) / 1000;
        // (not in its first seconds: a hero just put at the arena's edge (from 80 m out) is read where he was for a frame)
        if (secs > 2 && dist(me(), cx, cz) > 150) throw new Fail('You left the fight.', 'left');
        if (d.timer) { hud.timer(d.timer - secs, 'TIME'); if (secs > d.timer) throw new Fail(tokens(d.why || 'You ran out of time.'), 'time'); }
        if (alive > 0 || !all.length || loading > 0) return false;
        if (wi + 1 >= nW) return true;
        // (a wave down: a breather (`pause` s, 5), its line, then the next, called by name)
        if (!between) {
          between = now();
          const w = waves[wi + 1];
          if (w.say) fightSay([w.say]);
          if (w.from && G) { const q = markOf(w.from); marker.at(q.x, groundY(q.x, q.z), q.z); gps.blip('wave', { x: q.x, z: q.z, kind: 'enemy', edge: true, name: w.alert || 'They come' }); juice.pointer({ x: q.x, z: q.z, label: w.alert || 'They come' }); }
          // (he is healed a little between waves: a third of what he has lost)
          combat.player.hp = Math.min(combat.player.maxHp, combat.player.hp + (combat.player.maxHp - combat.player.hp) / 3);
          gps.objective(parts(w.objective || 'Get ready.', 'red'), null);
        }
        if (now() - between > (waves[wi + 1].pause ?? 5) * 1000) {
          between = 0; wi++;
          const w = waves[wi];
          spawnWave(w);
          juice.alert(`WAVE ${wi + 1}/${nW}`, { sub: w.alert ? tokens(w.alert) : '', tone: 'red', sting: 'up', jolt: 0.3, secs: 2 });
          gps.objective(parts(w.objective || d.objective || 'Beat them all.', 'red'), null);
        }
        return false;
      }, t);
      M.stats.ko += fighters().length;
    } finally {
      offDown?.(); combat.player.autoGetUp = autoGetUp;
      if (H?.saddle) H.saddle.keep = false;
      combat.waves = false; combat.fierce = fierce0;
      for (const id of [...gps.blips.keys()]) if (id.startsWith('e:')) gps.unblip(id);
      ui.counter(null); hud.timer(null); M.crew = null;
      if (G) { hud.bar(null); marker.hide(); gps.unblip('wave'); juice.pointer(null); }
    }
    // (a beat for the last one's fall, then the street let go)
    await delay(1.6, t);
    app.trafficSystem.hold?.([]);
  }
  // (the counter's corner is the place card's: how long the card just put up (a ride's arrival) has left)
  const cardLeft = () => Math.max(0, (M?.cardAt || 0) + 3300 - now());
  const dropCreatures = () => { for (const h of M?.creatures || []) try { h.remove(); } catch {} if (M) M.creatures = null; };

  // collect: supplies set out at spots (`items`: '@place' | { at: [x, z] } | [x, z]), each a glowing pickup with a soft
  // beam over it (crate, case, bag or can: `look`), on the radar; ridden or walked over it is taken (within `radius` m,
  // more in the saddle). The HUD's counter keeps the tally ('FOOD 3/5'); done when `need` are taken (all of them when it
  // names none). The route goes to the nearest one left.
  //   { type: 'collect', kind: 'food', label: 'Food', items: [...], need, look, color, radius, objective }
  const LOOKS = { crate: '#A8743C', case: '#E8E4DA', bag: '#8A7A55', can: '#B9C2C8' };
  function supplyMesh(look, color) {
    const g = new THREE.Group(), glow = new THREE.Color(color);
    const mat = (c, e = 0.18) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: look === 'can' ? 0.6 : 0 }); m.emissive = glow.clone(); m.emissiveIntensity = e; return m; };
    if (look === 'case') {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.22), mat(LOOKS.case, 0.12)); b.position.y = 0.21; g.add(b);
      const crossM = new THREE.MeshStandardMaterial({ color: color, roughness: 0.5 }); crossM.emissive = glow.clone(); crossM.emissiveIntensity = 0.9;
      for (const [w, h] of [[0.26, 0.08], [0.08, 0.26]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.232), crossM); c.position.y = 0.21; g.add(c); }
      const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), mat('#333333', 0)); hdl.position.y = 0.45; g.add(hdl);
    } else if (look === 'bag') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mat(LOOKS.bag)); b.scale.set(1, 1.15, 0.8); b.position.y = 0.32; g.add(b);
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.14, 8), mat(LOOKS.bag)); n.position.y = 0.66; g.add(n);
    } else if (look === 'can') {
      for (const [x, z] of [[-0.12, 0], [0.12, 0.02], [0, 0.18]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 12), mat(LOOKS.can, 0.25)); c.position.set(x, 0.13, z); g.add(c); }
    } else {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.46, 0.5), mat(LOOKS.crate)); b.position.y = 0.23; g.add(b);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 0.54), mat('#6E4A26', 0.1)); lid.position.y = 0.47; g.add(lid);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.06), mat(color, 0.9)); band.position.set(0, 0.32, 0.26); g.add(band);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  // (the ground a pickup, a marker or a ring stands on: the world's surface there, a hill's or a sidewalk's)
  const groundY = (x, z) => cityWorld.sampleSurface(x, z).y;
  STEPS.collect = async (d, t) => {
    const kind = d.kind || 'supplies', label = d.label || kind.charAt(0).toUpperCase() + kind.slice(1), color = COLOUR6.test(d.color || '') ? d.color : '#FFC93C';
    const items = (d.items || []).map((r, i) => {
      const q = Array.isArray(r) ? { x: r[0], z: r[1] } : r && Array.isArray(r.at) ? { x: r.at[0], z: r.at[1] } : (() => { const pp = placeOf(r), g = footing(pp.cx ?? pp.x, pp.cz ?? pp.z, pp, 'collect'); mustReach(g.x, g.z, 'person', d, pp); return g; })();
      if (q.moved == null) Object.assign(q, footing(q.x, q.z, null, 'collect'));
      return { i, x: q.x, z: q.z, taken: false, name: (r && r.name) || label };
    });
    const need = Math.min(items.length, d.need || items.length);
    const look = d.look || ({ food: 'crate', medicine: 'case', water: 'can' }[kind] || 'crate');
    // (each one drawn: the pickup, a soft beam over it seen down the street, a slow bob and turn)
    for (const it of items) {
      const y = groundY(it.x, it.z);
      it.obj = supplyMesh(look, color); it.obj.position.set(it.x, y, it.z); it.obj.rotation.y = it.i * 1.7; app.scene.add(it.obj);
      it.beam = createMarker(THREE, app.scene, { color, radius: 0.55, height: 9, alpha: 0.32 }); it.beam.at(it.x, y, it.z); it.y = y;
      gps.blip('sup:' + it.i, { x: it.x, z: it.z, kind: 'object', name: it.name });
    }
    M.collect = { items, need, kind };
    let n = 0, cur = null, nav = null, last = now();
    const COUNTER = label.toUpperCase();
    // (the tally's corner is the place card's: after a card just up (a ride's arrival), it comes up once the card has gone)
    const tally = (txt) => { const w = cardLeft(); if (w > 0) setTimeout(() => { if (M?.collect) ui.counter(COUNTER, txt); }, w); else ui.counter(COUNTER, txt); };
    tally(`0/${need}`);
    // (the objective with the tally after it: 'Scavenge food along Market St · 3/5', its full stop dropped for it)
    const objective = parts(d.objective || `Collect **${label.toLowerCase()}**.`, 'green');
    if (typeof objective[objective.length - 1] === 'string') objective[objective.length - 1] = objective[objective.length - 1].replace(/\.\s*$/, '');
    const next = () => { let b = null, bd = Infinity; const q = me(); for (const it of items) if (!it.taken) { const dd = dist(q, it.x, it.z); if (dd < bd) { bd = dd; b = it; } } return b; };
    const stopNav = () => { if (nav) { nav.stop(); nav = null; } };
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        for (const it of items) if (!it.taken) { it.obj.rotation.y += dt * 0.9; it.obj.position.y = it.y + 0.06 + Math.sin(tt / 420 + it.i) * 0.05; }
        const q = me(), r = (d.radius || 2.2) + (inCar() ? 1.6 : 0);
        for (const it of items) if (!it.taken && dist(q, it.x, it.z) < r) {
          it.taken = true; n++; app.scene.remove(it.obj); it.beam.hide(); app.scene.remove(it.beam.group); gps.unblip('sup:' + it.i);
          sfx.play('ding', { gain: 0.28 }); tally(`${n}/${need}`);
          juice.alert(`${label} ${n}/${need}`, { tone: n >= need ? 'green' : 'yellow', secs: 1.3 });
          M.log.push(['collect', kind, n]);
          host.tell('progress', { mission: M.def?.id, step: d.id || null, kind: 'collect', i: M.i, n: M.def?.steps.length, got: n, need });
          if (d.barks?.[n]) { const b = tuple(d.barks[n]); say(castName(b.who), b.text, M.tok).catch(() => {}); }
        }
        if (n >= need) return true;
        // (the route to the nearest one left, re-aimed when another is nearer by a margin or that one is taken)
        const b = next();
        if (b && (b !== cur || !nav) && (!cur || cur.taken || dist(q, b.x, b.z) < dist(q, cur.x, cur.z) - 15)) {
          stopNav(); cur = b; M.dest = b;
          nav = gps.drive({ dest: { x: b.x, z: b.z, name: b.name }, objective: [...objective, ` · ${n}/${need}`], onFoot: 250 });
        }
        nav?.step();
        return false;
      }, t);
    } finally {
      stopNav(); M.dest = null; gps.clear();
      for (const it of items) { if (!it.taken) { app.scene.remove(it.obj); it.beam.hide(); app.scene.remove(it.beam.group); } gps.unblip('sup:' + it.i); }
      M.collect = null;
    }
    ui.counter(COUNTER, `${need}/${need}`); await delay(1.0, t); ui.counter(null);
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };

  // herd: wildlife set out where the story says (W.creatures.herd: they graze, drift and run from him), at once; they stay
  // until the mission ends, or a herd step with { remove: <its id> } lets them go. Not a step to wait on.
  //   { type: 'herd', id, creature: 'creature-horse', at: '@place' | [x, z], count, radius, height }
  // a herd's behaviour, for a set piece (a cutscene's creatures): `hold: true` keeps each where it stands, quiet, never
  // running from him (WARDEN-7's dead hulk); `walkTo: '@place' | [x, z]` walks them there together (the herds going
  // home); `scatter: true` sends each its own way out from the herd's middle (loose for good). Given to a herd that
  // already stands (the step names its id and no `at`), or with a new one. Kept up every frame until the mission ends
  // or another herd step changes it.
  function steerHerd(d, h) {
    if (!(d.hold || d.walkTo || d.scatter)) return;
    const tok = tokOf(M.tok); if (h._steer) kill(h._steer, new Stop()); h._steer = tok;
    const goal = d.walkTo ? markOf(d.walkTo) : null;
    let held = null, out = null;
    wait(() => {
      const A = h.animals || [];
      if (!A.length) return false;
      if (d.hold && !held) held = A.map((a) => ({ x: a.pos.x, z: a.pos.z, yaw: a.yaw }));
      if (d.scatter && !out) { const cx = A.reduce((n, a) => n + a.pos.x, 0) / A.length, cz = A.reduce((n, a) => n + a.pos.z, 0) / A.length; out = A.map((a, i) => { const ang = Math.atan2(a.pos.x - cx, a.pos.z - cz) + i * 0.9; return { x: a.pos.x + Math.sin(ang) * 80, z: a.pos.z + Math.cos(ang) * 80 }; }); }
      A.forEach((a, i) => {
        if (held) { const k = held[i]; a.pos.x = k.x; a.pos.z = k.z; a.yaw = k.yaw; a.state = 'graze'; a.t = 0; a.next = 99; a.want = 0; return; }
        const g = goal ? { x: goal.x + Math.sin(i * 2.1) * 4, z: goal.z + Math.cos(i * 2.1) * 4 } : out?.[i];
        if (g) { a.state = 'wander'; a.t = 0; a.goal = new THREE.Vector3(g.x, 0, g.z); }
      });
      return false;
    }, tok).catch(() => {});
  }
  STEPS.herd = async (d) => {
    const C = W.creatures; M.herds = M.herds || new Map();
    if (d.remove) { const h = M.herds.get(d.remove); if (h) { if (h._steer) kill(h._steer, new Stop()); h.remove(); M.herds.delete(d.remove); } return; }
    if (d.id && d.at == null) {
      // (a change to a standing herd; started past the step that stood it up (a checkpoint, ?step=): that step first)
      if (!M.herds.has(d.id)) { const hs = M.def.steps.find((x) => x.type === 'herd' && x.id === d.id && x.at != null); if (hs) await STEPS.herd({ ...hs, hold: false, walkTo: null, scatter: false }); }
      if (M.herds.has(d.id)) steerHerd(d, M.herds.get(d.id));
      return;
    }
    if (!C?.herd) { console.warn('[storyrun] no wildlife on this page'); return; }
    // (corpse: the fight's own dead one of this kind, if it still lies there, is the one: moved to `at` once he is
    // away from it and it is out of the lens's sight (WARDEN-7's wreck), no second one stood up)
    if (d.corpse) {
      const dead = (W.combat?.enemies || []).find((e) => e.creature && e.model === (d.creature || 'creature-horse') && e.out && !e.disposed);
      if (dead) {
        const q0 = Array.isArray(d.at) ? { x: d.at[0], z: d.at[1] } : (() => { const pp = placeOf(d.at); return { x: pp.cx ?? pp.x, z: pp.cz ?? pp.z }; })();
        dead.keepBody = true;
        if (dist(q0, dead.pos.x, dead.pos.z) > 3) (function look() {
          if (dead.disposed || !M?.live) return;
          const cam = app.cameraSystem?.camera, p = me();
          const seen = cam && (() => { const v = dead.pos.clone().setY(dead.pos.y + 1).project(cam); return v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; })();
          if ((!seen && dist(p, dead.pos.x, dead.pos.z) > 25) || W.cutscene) { dead.pos.set(q0.x, cm.getGroundHeight(q0.x, q0.z, 'person'), q0.z); dead.root.updateMatrixWorld(true); return; }
          setTimeout(look, 400);
        })();
        return;
      }
    }
    const q = Array.isArray(d.at) ? { x: d.at[0], z: d.at[1] } : (() => { const pp = placeOf(d.at); return { x: pp.cx ?? pp.x, z: pp.cz ?? pp.z }; })();
    const h = C.herd(d.creature || 'creature-horse', { at: q, count: d.count || 4, radius: d.radius || 10, height: d.height });
    M.herds.set(d.id || 'herd' + M.herds.size, h);
    steerHerd(d, h);
  };

  /* ------------------------------------------------------ the two rides -- */
  // A world with a horse alongside its car (wagmi/game.js W.rides): the ride a step wants. A mount or a ride wants the
  // horse; a drive, its stops, a tail, a chase, a tow, a convoy or a passenger the car; anything else either. In the
  // other one he gets out or down first (the test drive at once); on foot the two are swapped where they stand, so the
  // car entity is the ride the step wants and every leg, its GPS, the prompts and the test drive work as they always
  // have. One left far behind (over 150 m) is brought: the horse trots up beside him at his whistle, the car is stood at
  // the kerb nearest him. W.rides.lock is the wanted ride while the step runs (F at the other does nothing)
  // (which ride a step wants, and a ride's name to start a line with: ./rides.js)
  async function rideFor(d, t) {
    const R = W.rides; if (!R?.dual) return;
    const want = rideWanted(d);
    R.lock = want;
    if (!want || d.type === 'mount') return;
    if (inCar() && R.active() === want) return;
    if (inCar()) await offRide(t);
    if (R.active() !== want) R.swap(want);
    const at = R.at(want);
    if (at && dist(P.position, at.x, at.z) > 150) bring(want);
  }
  // out of the ride he is in (the test drive: stopped, then out at once)
  async function offRide(t) {
    const horse = car.kind === 'horse';
    gps.objective(horse ? ['Get down from ', { [car.label || 'your horse']: 'blue' }, '.'] : ['Get out of your ', { car: 'blue' }, '.'], null);
    ui.help(horse ? 'Press [F] to dismount.' : 'Press [F] to get out.', 8);
    try {
      if (M.auto) { await wait(() => Math.abs(car.speed || 0) < 1.5, t); if (!W.ride?.phase && inCar()) W.ride?.getOut?.(true); }
      await wait(() => !inCar() && !W.ride?.phase, t);
    } finally { ui.help(null); gps.objective(null, null); }
  }
  // the ride he left far behind, brought to him (on foot, the car entity that ride already)
  function bring(kind) {
    if (inCar()) return;
    if (kind === 'horse') { if (W.horse?.give?.()) { ui.help([...yours(car.label || 'horse'), ' trots up at your whistle.'], 4); } return; }
    const keep = { x: car.position.x, y: car.position.y, z: car.position.z };
    car.position.set(P.position.x, car.position.y, P.position.z);
    let ok = false; try { ok = !!W.recoverCar?.(); } catch (e) { console.warn('[storyrun] bring', e); }
    if (ok) ui.help([...yours(car.label || 'car'), ' is parked nearby.'], 4); else car.position.set(keep.x, keep.y, keep.z);
  }
  // where a horse stands at a place: its approach (where he walks up to it), off the walls by the horse's own girth
  function horseSpot(p) {
    const q = footAt(p, 'mount'), v = new THREE.Vector3(q.x, 0, q.z);
    try { cm.resolveHorizontalCollision(v, 1.0, cm.getGroundHeight(v.x, v.z, 'person') + 1.9); } catch {}
    return { x: v.x, z: v.z, heading: p.heading ?? 0 };
  }

  // mount / dismount: on to the world's horse (its car { model: 'mogcity/horse' }: wagmi/horse), or off it. A mount with
  // `at` stands the horse there first (W.horse.give); else it is where he left it (blipped, the route to it)
  STEPS.mount = async (d, t) => {
    const H = W.horse, R = W.rides?.dual ? W.rides : null;
    // (a horse alongside the car: stood at `at` now, where he can walk up to him (the place's approach, clear of its
    // walls); in the car, driven up to him first if he is over 60 m off, then out of it; on foot the car entity is the
    // horse from here (swapped where they stand). Already up on him: the step is done)
    if (R) {
      if (inCar() && R.active() === 'horse') { if (d.arm && H?.arm) try { H.arm(d.arm); } catch {} return; }
      const p = d.at ? placeOf(d.at) : null;
      // (stood there already, the mission's start put him there: left as he stands)
      if (p) { const sp = horseSpot(p), h = R.at('horse'); if (!h || Math.hypot(h.x - sp.x, h.z - sp.z) > 4) R.put('horse', sp); }
      const hn = H?.name || 'your horse';
      if (inCar()) {
        // (the place's own street front, a car's spot there: the horse stands on its approach, a few metres in)
        if (p && dist(car.position, p.x, p.z) > 60) await goTo(p, { radius: 14, card: false, type: 'mount' }, t, { objective: `${rideWord('go', 'Drive')} to **${p.name}**.` });
        await offRide(t);
      }
      if (R.active() !== 'horse') R.swap('horse');
      { const h = R.at('horse'); if (h && dist(P.position, h.x, h.z) > 150) bring('horse'); }
    }
    // (quick: put up into the saddle at once, for a scene that wants him up there whether he fought on foot or not)
    if (d.quick && H && !inCar()) { H.mount(true); await wait(() => inCar() && !W.ride?.phase, t); if (d.arm && H.arm) try { H.arm(d.arm); } catch {} return; }
    if (inCar()) { if (d.arm && H?.arm) try { H.arm(d.arm); } catch {} return; }
    if (H && d.at && !R) { const p = placeOf(d.at); H.give({ x: p.cx ?? p.x, z: p.cz ?? p.z, heading: p.heading ?? 0 }); }
    const name = car.label || 'your horse';
    gps.objective(d.objective ? parts(d.objective, 'blue') : [`${rideWord('board', 'Get in')} `, { [name]: 'blue' }, '.'], { follow: () => car.position, name });
    gps.blip('car', { x: car.position.x, z: car.position.z, kind: 'car', edge: true, name });
    ui.help(`Press [F] to ${rideWord('board', 'get in').toLowerCase()}.`, 8);
    try { await wait(() => inCar() && !W.ride?.phase, t); } finally { gps.unblip('car'); ui.help(null); gps.clear(); }
    // (something put in his hand for the saddle's blows: `arm` 'bat' | 'bottle', wagmi/horse arm)
    if (d.arm && H?.arm) try { H.arm(d.arm); } catch (e) { console.warn('[storyrun] arm', e); }
  };
  STEPS.dismount = async (d, t) => {
    if (!inCar()) return;
    // (a horse alongside the car, and he is in the car: off the horse already)
    if (W.rides?.dual && car.kind !== 'horse') return;
    gps.objective(d.objective ? parts(d.objective, 'blue') : [W.horse ? 'Get down.' : 'Get out.'], null);
    ui.help(`Press [F] to ${W.horse ? 'dismount' : 'get out'}.`, 8);
    if (d.quick || M.auto) { await wait(() => Math.abs(car.speed || 0) < 1.5, t); W.ride?.getOut?.(true); }
    try { await wait(() => !inCar() && !W.ride?.phase, t); } finally { ui.help(null); }
  };

  // ambush: a ride broken up (SF 2040, the owner: "the 2 mile trek ... put a fight with an animal or character to break
  // it up"). A `during` item of a drive: once he has covered `along` of the ride (0.45), `foes` come at him out of the
  // street 40 m ahead on his route, with a line and an alert; he can fight them from the saddle (the bat is in his
  // hand for it) or ride on: it is over when they are all down or when he is `escape` m (60) clear of every one of them
  // still up. Never a fail: knocked down, he gets up.
  //   { type: 'ambush', along, foes: [...], say: [who, text], alert, sub, escape }
  STEPS.ambush = async (d, t) => {
    const C = W.creatures, combat = W.combat; if (!C?.fight || !combat) return;
    await wait(() => gps.length > 0, t);
    const L0 = gps.length, along = d.along ?? 0.45;
    await wait(() => gps.length > 0 && gps.length <= L0 * (1 - along) && !W.cutscene, t);
    // (40 m on along his route, else ahead of him)
    const q = me(), r = gps.route; let at = null;
    if (r && r.length > 1) { let left = 40, px = q.x, pz = q.z; for (let i = 1; i < r.length && left > 0; i++) { const Lg = Math.hypot(r[i][0] - px, r[i][1] - pz); if (Lg >= left) { px += (r[i][0] - px) / Lg * left; pz += (r[i][1] - pz) / Lg * left; left = 0; } else { left -= Lg; px = r[i][0]; pz = r[i][1]; } } at = { x: px, z: pz }; }
    if (!at) { const e = cm.getActiveEntity(); at = { x: q.x + Math.sin(e.heading) * 40, z: q.z + Math.cos(e.heading) * 40 }; }
    const foes = (d.foes || []).map((x) => (typeof x === 'string' ? { id: x } : x));
    const h = C.fight({ foes, at });
    const H = W.horse, autoGetUp = combat.player.autoGetUp, fierce0 = combat.fierce; combat.player.autoGetUp = true; combat.fierce = true;
    let keep = false;
    const arming = () => { if (H?.saddle && H.mounted && !H.saddle.weapon) try { H.arm('bat'); } catch {} };
    if (H?.saddle) { H.saddle.keep = true; arming(); }
    const ids = new Set();
    try {
      await Promise.race([h.ready, wait(() => false, t)]);
      try { h.engage(); } catch {}
      juice.alert(d.alert || 'Ambush', { sub: d.sub ? tokens(d.sub) : '', tone: 'red', sting: 'up', jolt: 0.3, secs: 2 });
      if (d.say) { const l = tuple(d.say); say(castName(l.who), l.text, M.tok, l.radio != null ? { radio: l.radio } : undefined).catch(() => {}); }
      const t0 = now();
      let how = null;
      await wait(() => {
        arming();
        const up = h.fighters.filter((f) => !f.out);
        for (const f of h.fighters) { const id = 'amb:' + f.id; if (!f.out && !f.disposed) { ids.add(id); gps.blip(id, { x: f.pos.x, z: f.pos.z, kind: 'enemy', edge: true }); } else gps.unblip(id); }
        if (!up.length) { how = 'down'; return true; }
        const p = me();
        if (now() - t0 > 3000 && up.every((f) => dist(p, f.pos.x, f.pos.z) > (d.escape ?? 60))) { how = 'gone'; return true; }
        return false;
      }, t);
      if (how === 'down') { keep = true; juice.alert(d.done || 'Clear', { tone: 'green', sting: 'win', secs: 1.6 }); }
      else juice.alert(d.lost || 'Left them behind', { tone: 'green', sting: 'down', secs: 1.6 });
      M.stats.ko += h.fighters.filter((f) => f.out).length;
      await delay(1.5, t).catch(() => {});
    } finally {
      for (const id of ids) gps.unblip(id);
      combat.player.autoGetUp = autoGetUp; combat.fierce = fierce0;
      if (H?.saddle && !M.crew) H.saddle.keep = false;
      // (put down, they lie where they fell for the rest of the mission; ridden past, they go)
      if (keep) M.creatures = [...(M.creatures || []), h]; else try { h.remove(); } catch {}
    }
  };

  /* ---------------------------------------------- the wild steps (SF 2040) -- */
  // sneak, flee, drove and track: the verbs of a ride through a city of creatures (W.creatures, San Francisco only).
  // Each tells the test drive what it needs in M.wild ({ kind, walk, push, near }: autopilot.js).
  const markOf = (r) => { if (Array.isArray(r)) return { x: r[0], z: r[1] }; const pp = placeOf(r); return { x: pp.cx ?? pp.x, z: pp.cz ?? pp.z }; };
  const paceNow = () => (inCar() ? Math.abs(car.speed || 0) : Math.abs(P.speed || 0));
  // (how loud he is: a horse's walk, trot or gallop by its speed (wagmi/horse/drive.js PACE 1.8 / 4.5 / 12), a man's
  // walk or run; and how far a sleeper hears each, in metres)
  const gaitNow = () => { const v = paceNow(); return inCar() ? (v < 2.6 ? 'walk' : v < 7 ? 'trot' : 'gallop') : (v < 2.4 ? 'walk' : 'run'); };
  const HEAR = { walk: 6, trot: 17, gallop: 36, run: 11 };
  const arrived = (p, radius) => (inCar() ? dist(car.position, p.x, p.z) < radius : dist(P.position, p.x, p.z) < Math.max(3, radius * 0.75));
  // a whistle, three short blasts (a ranger's "I'm here"), or one: synthesized, near (loud) or far (soft and dull)
  function whistle(k = 1, n = 3) {
    const ac = sfx?.unlock?.(); if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime + 0.02, lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800 + 4200 * k;
    const out = ac.createGain(); out.gain.value = 0.05 + 0.2 * k; lp.connect(out); out.connect(ac.destination);
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 0.32, o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = 2650; v.frequency.value = 38; vg.gain.value = 70; v.connect(vg); vg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.02); g.gain.setValueAtTime(1, t + 0.17); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(lp); o.start(t); v.start(t); o.stop(t + 0.25); v.stop(t + 0.25);
    }
    setTimeout(() => { try { out.disconnect(); } catch {} }, 2000);
  }
  const growl = () => { sfx.play('thunk', { gain: 0.35, f: 55, ring: true }); sfx.play('grunt', { gain: 0.22, f0: 70, vowel: 'o', dur: 0.5 }); };
  // the creatures a step keeps for a later one (flee's chaser, fought at the bottom of the hill: a fight's boss.from)
  const keptOf = () => (M.kept = M.kept || new Map());

  // sneak: past sleeping creatures to a place, without waking them. They lie in their lairs (`sleepers`, on the radar);
  // each hears him within HEAR m for his gait (a horse's gallop 36, trot 17, walk 6; a man running 11, walking 6), times
  // its `ears`. While one hears him the NOISE bar fills (faster the nearer he is), and drains when none does; at a
  // half it stirs (a growl, the step's `warn` line); full, or hit, they wake: the step fails (`why`, the tip: walk) or,
  // with `woke: <step id>`, goes there (a fight). There, they are let be (gone with the step).
  //   { type: 'sneak', to: '@place', radius, sleepers: [{ id, at, name, height, yaw, ears }], objective, help, warn, why, woke }
  STEPS.sneak = async (d, t) => {
    const C = W.creatures, p = placeOf(d.to), radius = d.radius || 10;
    const hs = [];
    if (C?.spawn) for (const s of d.sleepers || []) {
      const o = typeof s === 'string' ? { id: s, at: d.to } : s;
      hs.push({ o, h: C.spawn(o.id, { at: markOf(o.at), height: o.height, name: o.name, yaw: o.yaw != null ? (o.yaw * PI) / 180 : undefined, hold: { wake: 1.5, leash: 30 }, aggro: false }) });
    }
    M.creatures = [...(M.creatures || []), ...hs.map((x) => x.h)];
    await Promise.race([Promise.all(hs.map((x) => x.h.ready)), wait(() => false, t)]);
    let noise = 0, warned = false, woke = false, last = now();
    for (const x of hs) x.h.on('wake', () => { woke = true; });
    marker.at(p.x, groundY(p.x, p.z), p.z); M.dest = p;
    const nav = gps.drive({ dest: { x: p.x, z: p.z, name: p.name }, objective: parts(d.objective || `Get to **${p.name}** without waking them.`), onFoot: 250 });
    M.nav = nav;
    ui.help(parts(d.help || 'Near them, slow to a walk: [Q] walks Ranger. Keep the NOISE bar from filling.'), 10);
    M.wild = { kind: 'sneak', walk: false, near: Infinity };
    try {
      await wait(() => {
        nav.step();
        const tt = now(), dt = Math.min(0.1, (tt - last) / 1000); last = tt;
        const hear = HEAR[gaitNow()] || 10, q = me();
        let heat = 0, near = Infinity, nearAt = null;
        for (const x of hs) for (const f of x.h.fighters) {
          if (f.out || f.disposed) continue;
          const dd = dist(q, f.pos.x, f.pos.z) - (f.T?.radius || 0), r = hear * (x.o.ears || 1);
          if (dd < near) { near = dd; nearAt = { x: f.pos.x, z: f.pos.z, r: hear * (x.o.ears || 1) + (f.T?.radius || 0) }; }
          if (dd < r) heat = Math.max(heat, 1 - Math.max(0, dd) / r);
          gps.blip('sl:' + f.id, { x: f.pos.x, z: f.pos.z, kind: 'enemy', name: x.o.name || '' });
        }
        M.wild.near = near; M.wild.nearAt = nearAt; M.wild.walk = near < 45; M.wild.trot = near < 90; M.wild.gait = gaitNow(); M.wild.noise = noise;
        noise = clamp(noise + (heat > 0 ? (0.12 + heat * 1.0) * dt : -0.25 * dt), 0, 1);
        hud.bar('NOISE', noise, heat > 0 ? (noise > 0.55 ? 'It stirs' : 'It can hear you') : near < 60 ? 'Quiet' : '', { danger: true });
        if (noise > 0.5 && !warned) { warned = true; growl(); juice.pulse(0.5); if (d.warn) { const b = tuple(d.warn); say(castName(b.who), b.text, M.tok).catch(() => {}); } }
        if (noise < 0.15) warned = false;
        if (noise >= 1 || woke) { woke = true; return true; }
        return arrived(p, radius);
      }, t);
    } finally {
      nav.stop(); M.nav = null; M.dest = null; marker.hide(); gps.clear(); hud.bar(null); ui.help(null); M.wild = null;
      for (const x of hs) { for (const f of x.h.fighters) gps.unblip('sl:' + f.id); }
    }
    if (woke) {
      M.log.push(['sneak', 'woke']);
      for (const x of hs) try { x.h.engage(); } catch {}
      juice.alert(d.alert || 'They heard you', { tone: 'red', sting: 'up', jolt: 0.35, secs: 2 });
      await delay(1.2, t);
      for (const x of hs) try { x.h.remove(); } catch {}
      M.creatures = (M.creatures || []).filter((h) => !hs.some((x) => x.h === h));
      if (d.woke) return { goto: d.woke };
      throw new Fail(tokens(d.why || 'They heard you.'), 'heard');
    }
    for (const x of hs) try { x.h.remove(); } catch {}
    M.creatures = (M.creatures || []).filter((h) => !hs.some((x) => x.h === h));
    if (d.card !== false) { sfx.play('ding', { gain: 0.22 }); ui.place(p.name, '', 3); M.cardAt = now(); }
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };

  // flee: a creature on his heels, to a place. It comes from `from` (a place, or `behind` m back along his way), fast:
  // never quite as fast as a gallop, gaining on anything slower, and closing up when it falls far behind (it never
  // loses him: the chase stays close). Within its reach (`catch` m past its body) for `grace` s in all, it has him: the
  // step fails ('caught'). Knocked out, too. It comes from its own `creature.at` (a place or [x, z]), else `behind` m back. There, it stops; with `keep: true` it is kept for the next fight (its
  // boss.from: this step's id), else it is let go.
  //   { type: 'flee', to: '@place', radius, creature: { id, name, height, boss: true, phases, at }, behind, speed,
  //     catch, grace, objective, alert, keep, barks: { <secs in>: [who, text] } }
  STEPS.flee = async (d, t) => {
    const C = W.creatures, p = placeOf(d.to), radius = d.radius || 14;
    const B = typeof d.creature === 'string' ? { id: d.creature } : d.creature || {};
    let h = null;
    if (C?.spawn && B.id) {
      const e = cm.getActiveEntity(), back = d.behind || 30;
      const at = B.at ? markOf(B.at) : { x: e.position.x - Math.sin(e.heading) * back, z: e.position.z - Math.cos(e.heading) * back };
      h = C.spawn(B.id, { at, height: B.height, name: B.name, stats: B.stats, boss: B.boss ? { name: B.name, phases: B.phases } : null, aggro: true });
      M.creatures = [...(M.creatures || []), h];
      await Promise.race([h.ready, wait(() => false, t)]);
      try { h.engage(); } catch {}
    }
    const f = h?.fighters?.[0] || null, speed0 = f?.T?.speed;
    juice.alert(B.name || 'Run', { sub: tokens(d.alert || 'Ride!'), tone: 'red', sting: 'up', jolt: 0.45, secs: 2.2 });
    marker.at(p.x, groundY(p.x, p.z), p.z); M.dest = p;
    const nav = gps.drive({ dest: { x: p.x, z: p.z, name: p.name }, objective: parts(d.objective || `Ride for **${p.name}**!`, 'red'), onFoot: 250 });
    M.nav = nav;
    const top = d.speed || 11, reach = d.catch ?? 2.5, grace = d.grace ?? 1.6, t0 = now();
    let held = 0, last = now(), down = false, trailT = 0;
    // (his trail, a point every 0.25 s: a chaser left behind a block (the city's walls stop it) is put back on it, out of
    // his sight behind him, never through a building)
    const trail = [];
    const offDown = W.combat?.player?.onDown?.(() => { down = true; });
    const barks = Object.entries(d.barks || {}).map(([k, l]) => [+k, l]).sort((a, b) => a[0] - b[0]);
    M.wild = { kind: 'flee' };
    try {
      await wait(() => {
        nav.step();
        const tt = now(), dt = Math.min(0.1, (tt - last) / 1000); last = tt;
        const secs = (tt - t0) / 1000;
        while (barks.length && secs >= barks[0][0]) { const b = tuple(barks.shift()[1]); say(castName(b.who), b.text, M.tok).catch(() => {}); }
        if (f && !f.out && !f.disposed) {
          const q = me(), gap = dist(q, f.pos.x, f.pos.z) - (f.T?.radius || 0), v = paceNow();
          // (its pace: a little under his when he gallops, its own top when he is slower; far behind, it closes up)
          f.T.speed = Math.min(top, Math.max(top * 0.82, v * 0.94));
          if (tt - trailT > 250) { trailT = tt; trail.push({ x: q.x, z: q.z }); if (trail.length > 160) trail.shift(); }
          if (gap > 36) {
            // (the newest point of his trail at least 26 m back from him: there, on his way)
            let k = trail.length - 1; while (k > 0 && dist(q, trail[k].x, trail[k].z) < 26) k--;
            const b = trail[k];
            if (b && dist(q, b.x, b.z) >= 20) { f.pos.x = b.x; f.pos.z = b.z; f.pos.y = cm.getGroundHeight(b.x, b.z, 'person'); f.yaw = Math.atan2(q.x - b.x, q.z - b.z); }
          }
          held = gap < reach ? held + dt : Math.max(0, held - dt * 0.5);
          hud.bar(B.name ? B.name.toUpperCase() : 'BEHIND YOU', clamp(1 - gap / 40, 0, 1), `${Math.max(0, Math.round(gap))} m`, { danger: true });
          gps.blip('chaser', { x: f.pos.x, z: f.pos.z, kind: 'enemy', edge: true, name: B.name || '' });
          if (held > grace) throw new Fail(tokens(d.why || `${B.name || 'It'} caught you.`), 'chased');
        }
        if (down) throw new Fail(tokens(d.why || `${heroName} got knocked out.`), 'ko');
        return arrived(p, radius);
      }, t);
    } finally {
      offDown?.(); nav.stop(); M.nav = null; M.dest = null; marker.hide(); gps.clear(); hud.bar(null); gps.unblip('chaser'); M.wild = null;
    }
    if (f && speed0 != null) f.T.speed = speed0;
    if (h && d.keep && d.id) { h.trail = trail; keptOf().set(d.id, h); }
    else if (h) { try { h.remove(); } catch {} M.creatures = (M.creatures || []).filter((x) => x !== h); }
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };

  // drove: a herd (a herd step's, by its id) driven into a pen. They run from him (W.creatures.herd), so he rides round
  // behind them; running, they drift toward the pen (`pull` m/s), and once in it (within `radius` m) they stay. The
  // route goes to the herd, the pen is a ring and a blip; the counter keeps the tally ('HERD 2/3'). Done when `need`
  // are in (all of them when it names none).
  //   { type: 'drove', herd: '<herd id>', to: '@place', radius, need, pull, label, objective, help, barks }
  STEPS.drove = async (d, t) => {
    // (a start past the herd's own step (a checkpoint, ?step=): that step stood up now)
    if (!M.herds?.get(d.herd)) { const hs = M.def.steps.find((s) => s.type === 'herd' && s.id === d.herd && !s.remove); if (hs) await STEPS.herd(hs, t); }
    const hd = M.herds?.get(d.herd);
    if (!hd) { console.warn('[storyrun] drove: no herd', d.herd); return; }
    await Promise.race([hd.ready, wait(() => false, t)]);
    const p = placeOf(d.to), px = p.cx ?? p.x, pz = p.cz ?? p.z, R = d.radius || 14, pull = d.pull ?? 1.6;
    const A = hd.animals || [], need = Math.min(A.length, d.need || A.length), label = (d.label || 'Herd').toUpperCase();
    const ring = createMarker(THREE, app.scene, { color: '#4ADE80', radius: R, height: 1.4, alpha: 0.16 }); ring.at(px, groundY(px, pz), pz);
    gps.blip('pen', { x: px, z: pz, kind: 'object', edge: true, name: p.name || 'the pen' });
    ui.counter(label, `0/${need}`);
    if (d.help !== false) ui.help(parts(d.help || 'They run from Ranger. Ride round behind them and push them toward the **green ring**.'), 10);
    const objective = parts(d.objective || `Drive the herd into **${p.name}**`, 'green');
    let nav = null, navAt = 0, last = now(), got = 0;
    const t0 = now(), penned = new Set();
    M.wild = { kind: 'drove', push: null };
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.1, (tt - last) / 1000); last = tt;
        const q = me(), assist = M.auto && (tt - t0) / 1000 > 45;
        let cx = 0, cz = 0, n = 0;
        for (const a of A) {
          const dp = Math.hypot(a.pos.x - px, a.pos.z - pz);
          if (penned.has(a)) {
            // (in: kept in the pen, grazing)
            if (dp > R * 0.8) { a.pos.x += (px - a.pos.x) / dp * Math.min(dp - R * 0.8, 3 * dt); a.pos.z += (pz - a.pos.z) / dp * Math.min(dp - R * 0.8, 3 * dt); }
            if (a.state === 'flee') { a.state = 'graze'; a.t = 0; a.next = 6; }
            continue;
          }
          if (dp < R) { penned.add(a); got++; sfx.play('ding', { gain: 0.26 }); juice.alert(`${d.label || 'Herd'} ${got}/${need}`, { tone: got >= need ? 'green' : 'yellow', secs: 1.3 });
            if (d.barks?.[got]) { const b = tuple(d.barks[got]); say(castName(b.who), b.text, M.tok).catch(() => {}); }
            continue; }
          cx += a.pos.x; cz += a.pos.z; n++;
          // (running from him, and he near: a drift toward the pen; the test drive's after 45 s is a firm one)
          const dq = dist(q, a.pos.x, a.pos.z), k = assist ? 4 : a.state === 'flee' && dq < 45 ? pull : 0;
          if (k > 0) { a.pos.x += (px - a.pos.x) / dp * k * dt; a.pos.z += (pz - a.pos.z) / dp * k * dt; }
        }
        ui.counter(label, `${got}/${need}`);
        if (got >= need) return true;
        if (n) {
          cx /= n; cz /= n;
          // (where to ride: behind the herd, the far side from the pen; the route there, re-aimed every 2 s)
          const ax = cx - px, az = cz - pz, L = Math.hypot(ax, az) || 1, bx = cx + ax / L * 14, bz = cz + az / L * 14;
          M.wild.push = { x: bx, z: bz, cx, cz };
          if (!nav || tt - navAt > 2000) { nav?.stop(); navAt = tt; nav = gps.drive({ dest: { x: bx, z: bz, name: d.label || 'the herd' }, objective: [...objective, ` · ${got}/${need}`], onFoot: 250 }); M.dest = { x: bx, z: bz }; }
          nav.step();
          gps.blip('herd', { x: cx, z: cz, kind: 'object', name: d.label || 'the herd' });
        }
        return false;
      }, t);
    } finally {
      nav?.stop(); M.dest = null; gps.clear(); gps.unblip('pen'); gps.unblip('herd'); ring.hide(); app.scene.remove(ring.group); ui.help(null); M.wild = null;
    }
    ui.counter(label, `${need}/${need}`); await delay(1.0, t); ui.counter(null);
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };

  // track: something heard, not seen. No route and no marker: a SIGNAL bar that fills as he gets nearer, and a sound
  // from the place every `every` s (`cue`: 'whistle', three short blasts, louder and brighter the nearer he is), with a
  // word ('Colder', 'Warmer', 'Close'). After `hint` s (90) the route is given as a last resort. Done within `radius` m.
  //   { type: 'track', at: '@place', radius, label, every, cue: 'whistle' | 'ding', call: [who, text], objective, hint }
  STEPS.track = async (d, t) => {
    const p = placeOf(d.at), px = p.cx ?? p.x, pz = p.cz ?? p.z, radius = d.radius || 12, every = (d.every || 7) * 1000, label = (d.label || 'Signal').toUpperCase();
    const d0 = Math.max(60, dist(me(), px, pz));
    gps.objective(parts(d.objective || `Follow the sound to **${p.name}**.`), null);
    let nav = null, lastPing = 0, best = d0, word = '';
    const t0 = now(), hint = (d.hint ?? 90) * 1000;
    const help = d.help ?? 'No route for this one: listen, and watch the bar fill as you get closer.';
    if (help) ui.help(parts(help), 9);
    M.wild = { kind: 'track' };
    try {
      await wait(() => {
        const tt = now(), dd = dist(me(), px, pz), k = clamp(1 - dd / d0, 0, 1);
        // (the test drive, or a player still lost after `hint` s: the route, as a last resort)
        if (!nav && (M.auto || tt - t0 > hint)) { nav = gps.drive({ dest: { x: px, z: pz, name: p.name }, objective: parts(d.objective || `Follow the sound to **${p.name}**.`), onFoot: 250 }); M.dest = { x: px, z: pz }; if (!M.auto) ui.help('The route is on the map.', 5); }
        nav?.step();
        if (tt - lastPing > every * (0.45 + 0.55 * (1 - k))) {
          lastPing = tt;
          if ((d.cue || 'whistle') === 'whistle') whistle(0.15 + 0.85 * k); else sfx.play('ding', { gain: 0.08 + 0.3 * k });
          word = dd < best - 8 ? 'Warmer' : dd > best + 15 ? 'Colder' : word; best = Math.min(best, dd);
          if (d.call && tt - t0 < 1000) { const b = tuple(d.call); say(castName(b.who), b.text, M.tok).catch(() => {}); }
        }
        hud.bar(label, k, dd < radius * 3 ? 'Close' : word);
        return dd < radius;
      }, t);
    } finally { nav?.stop(); M.dest = null; gps.clear(); hud.bar(null); ui.help(null); M.wild = null; }
    sfx.play('ding', { gain: 0.24 });
    if (d.card !== false) { ui.place(p.name, '', 3); M.cardAt = now(); }
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };

  // a chase: pursuit's heat and cars; lose them, reach a place with them on you, or keep going (escort) for `until` s
  STEPS.pursuit = async (d, t, ride) => {
    const pu = W.pursuit; if (!pu?.start) { console.warn('[storyrun] no pursuit on this page'); return; }
    if (!inCar()) { /* (the chase needs the car: the GPS sends him back to it) */ }
    // (a chase to a place with his car standing by (within 80 m), him on foot beside it: it starts once he is in it. TP-6's
    // began while he walked to the Tensore after the fight, and the crew pulled up on the lawn either side of the car)
    if (d.goal === 'reach' && d.to && !inCar() && M.def.vehicle && dist(me(), car.position.x, car.position.z) < 80) {
      ui.objective(parts('Get in your **car**{blue}.'));
      await wait(() => inCar(), t);
    }
    // (in a ride with no boost, a van or a truck (ride.js noBoost: 25.9 m/s flat out), the crew's cars are held to nine
    // tenths of its top speed instead of the heat's own (30 m/s at heat 2, made to chase the GT): at real pace the slice
    // van in PT-11 was run down and pinned by three faster cars; they still close in on a ram and on any mistake)
    const h0 = d.level || 2, vcap = car.noBoost ? Math.min(pu.RULE?.vmax ? pu.RULE.vmax(h0) : 24 + 3 * h0, (car.topSpeed || 26) * 0.9) : null;
    // (a chase to a place from a standing car: the crew sets out behind him, along the way there, after a calm
    // (rules.js chaseOpening); the way there the shortest of the routes planned from the car with its heading, against
    // it and with none, 80 m along (rules.js wayThere), else the bearing to the place: the car's own heading alone set
    // TP-6's off forward and U-turned, and the crew stood on his real way, ahead of him (the RC review, 20 Nov))
    let open = null, wayRoute = null;
    if (standingOpens(d) && inCar() && Math.abs(car.speed || 0) < 4) {
      let routeH = null;
      // (a chase to lose has no way there: the crew behind him along the car's heading)
      if (d.to) try {
        const p = placeOf(d.to), c0 = { x: car.position.x, z: car.position.z }, to = { x: p.x, z: p.z }, h = car.heading;
        const routes = [h, h + PI, null].map((hh) => { try { return gps.plan(c0, to, hh); } catch { return null; } });
        routeH = wayThere(routes, c0, to); wayRoute = shortestRoute(routes);
      } catch (e) { console.warn('[storyrun] chase opening', e); }
      open = chaseOpening(d, { speed: car.speed || 0, routeH, carH: car.heading });
    }
    // (an action world's crew is the story's own, never Delgado's Suits: plain wheels, not his acid-green rims and glow;
    // the Directors' black cars in Jensen Heist read as wearing the Tensore's lime, the final replay, 20 Nov)
    const chase = pu.start({ heat: h0, kind: d.kind === 'police' ? 'police' : 'suits', count: value(d.count, M.state, ctx.save.done) || undefined, lose: d.goal !== 'escort', ...(d.loseTime ? { escape: d.loseTime } : {}), ...(vcap ? { vmax: vcap } : {}), ...(open || {}), ...(action.on ? { plain: true } : {}) });
    let lost = false, caught = false;
    chase?.on?.('lost', () => { lost = true; juice.alert('Lost them', { tone: 'green', sting: 'down', secs: 1.8 }); }); chase?.on?.('caught', () => { caught = true; });
    // (a world call's 'spotted' pool: they have him in sight again after losing it (pursuit 'hidden' then 'spotted'), as
    // Jane's m2 tail has hers; never fired before 18 Nov)
    { let hid = false; chase?.on?.('hidden', () => { hid = true; }); chase?.on?.('spotted', () => { if (hid) { hid = false; W.calls?.react?.('spotted'); } }); }
    // (the chase's alarm: who is on him, and the camera jolted)
    // (who is on him: the step's name, else Police, else Mog City's own crew; an action world never names Delgado)
    juice.alert(d.name ? tokens(d.name) : d.kind === 'police' ? 'Police' : action.on ? 'On your tail' : "Delgado's crew", { sub: d.alert ? tokens(d.alert) : d.kind === 'police' ? 'Lose the cops.' : ride ? 'They found you. Keep moving.' : d.goal === 'reach' ? 'Keep moving.' : 'Lose them.', tone: 'red', sting: 'up', jolt: 0.35 });
    M.chase = chase;
    const chaseFx = action.chase(chase, d);
    // (a chase that starts with his car standing, parked or in a queue at a light: the traffic round it cleared, and for
    // a chase to a place the first 180 m of the way there too (d.clear m round the car, 32 by default; 0 leaves it),
    // kept clear until he has driven past it, 25 s at most. PT-14's chase began with the car boxed in by a bus and two
    // taxis on Broadway at W 64th, and the queue at the W 65th light behind them; they caught him before he got going)
    // (a standing start's chase to a place (open, above): the way there cleared further, CLEAR_WAY.open m of it for up to
    // CLEAR_WAY.secs s; TP-6's crew came from behind at last, but S Market St's queue of buses still held him for the
    // 4.5 s that is 'caught' on one try in three, the fix's playtest)
    const cr = d.clear ?? 32, wayLen = open ? CLEAR_WAY.open : CLEAR_WAY.base, waySecs = open ? CLEAR_WAY.secs : 25;
    let clearT = 0;
    if (cr > 0 && Math.abs(car.speed || 0) < 4 && dist(me(), car.position.x, car.position.z) < 60) {
      const c0 = { x: car.position.x, z: car.position.z }, rects = [{ minX: c0.x - cr, maxX: c0.x + cr, minZ: c0.z - cr, maxZ: c0.z + cr }];
      const way = [[c0.x, c0.z]];
      if (d.goal === 'reach' && d.to) {
        try {
          // (the way there the crew's opening took (wayRoute), else as the GPS plans it from the car)
          const p = placeOf(d.to), r = wayRoute || gps.plan({ x: c0.x, z: c0.z }, { x: p.x, z: p.z }, car.heading) || [];
          let L = 0;
          for (let k = 1; k < r.length && L < wayLen; k++) {
            const [ax, az] = r[k - 1], [bx, bz] = r[k], seg = Math.hypot(bx - ax, bz - az);
            for (let u = 0; u < seg && L + u < wayLen; u += 15) { const x = ax + (bx - ax) * u / seg, z = az + (bz - az) * u / seg; rects.push({ minX: x - 14, maxX: x + 14, minZ: z - 14, maxZ: z + 14 }); way.push([x, z]); }
            L += seg;
          }
        } catch (e) { console.warn('[storyrun] chase clear', e); }
      }
      try { app.trafficSystem.hold?.(rects); } catch {}
      const t0 = now(), end = way[way.length - 1];
      clearT = setInterval(() => {
        if (now() - t0 > waySecs * 1000 || (dist(car.position, c0.x, c0.z) > cr + 12 && dist(car.position, end[0], end[1]) < 20) || dist(car.position, c0.x, c0.z) > wayLen + 50) { clearInterval(clearT); clearT = 0; try { app.trafficSystem.hold?.([]); } catch {} }
      }, 250);
    }
    try {
      if (d.goal === 'reach' && d.to) {
        const p = placeOf(d.to);
        await Promise.race([goTo(p, d, t, { objective: d.objective || `Get to **${p.name}**.`, needsCar: true }), wait(() => { if (caught) throw new Fail('They caught you.', 'caught'); return false; }, t)]);
      } else if (ride) {
        await wait(() => { if (caught) throw new Fail('They caught you.', 'caught'); return false; }, t);
      } else {
        gps.objective(parts(d.objective || (d.goal === 'escort' ? 'Keep going.' : 'Lose them.'), 'red'), null);
        const t0 = now();
        await wait(() => { if (caught) throw new Fail('They caught you.', 'caught'); return d.goal === 'escort' ? (now() - t0) / 1000 > (d.until || 45) : lost || (M.auto && M.loseAssist); }, t);
      }
      M.timer.add(d.bonus || 0); if (d.flag) M.state.flags[flagName(d.flag)] = true;
    } finally { if (clearT) { clearInterval(clearT); try { app.trafficSystem.hold?.([]); } catch {} } try { chaseFx(); } catch {} try { chase?.stop?.(); } catch {} M.chase = null; M.loseAssist = false; gps.clear(); }
  };

  // a tail: a car on the planner's route through the step's places (m2-drive.js: it lives in the traffic, brakes for
  // what is ahead of it), the city's own body in the step's colour; too close for too long and it bolts, too far and it
  // is lost
  // the chase lens up and back while he follows a car (a tail, a convoy): the car ahead seen over his own roof, never
  // hidden behind a tall car's back for the whole step (KC-2's Derby van behind the Kastell, audit 27 Nov). By how much
  // the car's own height asks (a tall car more); a world's cine.tail false keeps the lens as it is. -> the put-back
  function liftChase() {
    if (def0.cine?.tail === false || !Number.isFinite(car.chaseHeight) || car.kind === 'horse') return () => {};
    const h0 = car.chaseHeight, d0 = car.chaseDistance, tall = Math.max(0, Math.min(1, (h0 - 1.9) / 0.6));
    car.chaseHeight = h0 + 1.2 + 0.6 * tall; car.chaseDistance = d0 + 1.6 + 0.8 * tall;
    console.info('[storyrun] chase lens lifted for a car ahead', JSON.stringify({ h: +car.chaseHeight.toFixed(2), d: +car.chaseDistance.toFixed(2) }));
    let done = false;
    return () => { if (done) return; done = true; if (car.chaseHeight === h0 + 1.2 + 0.6 * tall) { car.chaseHeight = h0; car.chaseDistance = d0; } };
  }
  STEPS.tail = async (d, t) => {
    const route = d.route.map((r) => placeOf(r));
    const pts = [];
    for (let k = 0; k + 1 < route.length; k++) { const seg = gps.plan({ x: route[k].x, z: route[k].z }, { x: route[k + 1].x, z: route[k + 1].z }, route[k].heading) || [[route[k].x, route[k].z], [route[k + 1].x, route[k + 1].z]]; for (const q of seg) if (!pts.length || Math.hypot(q[0] - pts[pts.length - 1][0], q[1] - pts[pts.length - 1][1]) > 3) pts.push(q); }
    const name = d.name || 'the car';
    // (where it starts, measured from where he is, in his car or on foot (rules.js tailStart): far from the route's first place, he is driven there
    // first, no lost clock (16 Nov: Cold Harbor CH-2 started 700 m off and failed 'You lost' 8 s in, flat out); near,
    // `ahead` m on along it, before its first bend, facing away (it started on top of him, his car shoved 3 m))
    if (dist(me(), route[0].x, route[0].z) > 96) await goTo(route[0], { type: 'tail', id: d.id, radius: 90, stop: false, card: false }, t, { objective: `Get over to **${route[0].name}**. ${name.replace(/^the /, 'The ')} leaves from there.`, needsCar: true });
    const { createDriver } = await importRetry(() => import('../mission/m2-drive.js'));
    const N = cityWorld.assets, g = new THREE.Group(), limo = d.car === 'limo', spec = N.BODY_SPECS?.[d.car === 'lowered' || limo ? 'sedan' : d.car || 'sedan'];
    if (spec && N.buildCarGeometry) { const m = new THREE.Mesh(N.buildCarGeometry(spec, true), N.createLoftedCarMaterial(spec, new THREE.Color(d.color || '#1b1d22').getHex())); m.castShadow = true; g.add(m); }
    else { const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, 4.6), new THREE.MeshStandardMaterial({ color: d.color || '#1b1d22' })); m.position.y = 0.8; g.add(m); }
    // (a limo: stretched at its waist, props.js stretchCar; its length for the driver's room)
    const stretch = limo || +d.stretch > 0 ? (+d.stretch > 0 ? Math.min(6, +d.stretch) : LIMO_STRETCH) : 0;
    if (stretch) stretchCar(THREE, g, stretch);
    app.scene.add(g);
    const D = createDriver(W, { obj: g, path: pts, halfW: 1.0, halfL: 2.4 + stretch / 2 });
    const st = tailStart({ at: (s) => D.at(s), length: D.length, car: me(), ahead: clamp(d.ahead ?? 45, 20, 200) });
    D.place(st.far ? 0 : st.s0);
    // (the followed car, for the test drive's autopilot: autopilot.js jumps a long tail on, as it does a long leg)
    M.tail = D;
    gps.objective(parts(d.objective || `Follow **${name}**. Don't get too close.`, 'red'), { follow: () => D.pos, name });
    gps.blip('tail', { x: D.pos.x, z: D.pos.z, kind: 'enemy', edge: true, name });
    let last = now(), lastLeft = 0;
    const S = {};
    const lift = liftChase();
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        const dd = dist(me(), D.pos.x, D.pos.z);
        // (rules.js tailRule: a fair start, it waits for him rolling in a car, or 10 s; then too close / too far)
        const r = tailRule(S, { dd, held: (D.v || 0) < 3, rolling: inCar() && Math.abs(car.speed) > 2.5, ring: d.ring, lostDist: d.lostDist, speed: d.speed, spotTime: d.spotTime, lostTime: d.lostTime }, dt);
        // (a bridge going up ahead (STEPS.bridge): it floors it to be over before the leaves rise, M.tailRush m/s)
        D.step(dt, M.tailRush ? Math.max(r.want, M.tailRush) : r.want);
        gps.blip('tail', { x: D.pos.x, z: D.pos.z, kind: 'enemy', edge: true, name });
        // (the metres the followed car has left, told to a framing GameMog each second: a long tail is progress, not stuck)
        if (tt - lastLeft > 1000) { lastLeft = tt; host.tell('progress', { mission: M.def.id, step: d.id || null, kind: 'tail', i: M.i, n: M.def.steps.length, left: Math.max(0, Math.round(D.length - D.s)) }); }
        if (r.warn) { juice.alert(r.warn === 'close' ? 'Too close' : 'Losing them', { sub: r.warn === 'close' ? 'Back off or they make you.' : `Catch up to ${name}.`, tone: 'yellow', secs: 1.6 }); W.calls?.react?.(r.warn === 'close' ? 'tooClose' : 'lost'); }
        if (r.verdict === 'spotted') throw new Fail(`${name.replace(/^the /, 'The ')} spotted you.`, 'lost');
        if (r.verdict === 'lost') throw new Fail(`You lost ${name}.`, 'lost');
        return D.done;
      }, t);
    } finally { app.scene.remove(g); gps.unblip('tail'); gps.clear(); if (M.tail === D) M.tail = null; lift(); }
  };
  // (Hotel Week, the owner 30 Nov: whenever a car moves he drives it as in free roam, "playable as usual with boosts",
  // the route on the top-left map: the world's own drive and tail steps (Mission 04's tail, Mission 14's drives in Jake's
  // hatch) get the driven rides' radar corner (body.hw-driving, phone-hud.js) and boost (hw-drive.js boostFor))
  if (def0.carModels) for (const k of ['drive', 'tail']) {
    const base = STEPS[k];
    STEPS[k] = async (d, t, ...rest) => {
      boostFor(car); document.body.classList.add('hw-driving');
      // (hwsr ui-driving-3: Jake's own hatch (M14, "a quiet grey electric hatchback") drives in ALL ELECTRIC mode, as the
      // Waymo does: quietly set, not saved, the player's mode put back after)
      const hm = String(def0.carModels?.[M?.def?.vehicle] || ''), ev = d.electric === true || /jake-hatch/.test(hm);
      let DM = null, before = null;
      if (ev) { try { DM = await importRetry(() => import('../audio/drivemode.js')); before = DM.drive.mode; DM.setDriveMode('electric', { cue: false, save: false }); } catch {} }
      try { return await base(d, t, ...rest); } finally { if (!W.hwDrive?.state) document.body.classList.remove('hw-driving'); if (DM && before) DM.setDriveMode(before, { cue: false, save: false }); }
    };
  }

  // a cue's sound (a trigger's `cue`): one of Mog City's sounds by name, or a walkie-talkie's: 'walkie' one beep with a
  // squelch, 'walkie2' two, 'walkie3' three (the crew closing in), made from the sound bank's own tones
  function cue(name) {
    const m = /^walkie(\d)?$/.exec(name);
    if (!m) { sfx.play(name, { gain: 0.3 }); return; }
    const n = Math.min(3, +(m[1] || 1));
    sfx.play('glitch', { gain: 0.06 });
    for (let i = 0; i < n; i++) setTimeout(() => sfx.play('thunk', { gain: 0.16, f: 1250, ring: false }), 90 + i * 170);
  }
  // a trigger: once (or every time) the player is in an area, on a street, or a condition holds: its line, set and side steps
  STEPS.trigger = async (d, t) => {
    const area = d.area ? placeOf('@' + d.area['@']) : null;
    let fired = false;
    const turns = gps.turns;
    await wait(() => {
      const hit = (area ? dist(me(), area.x, area.z) < d.area.r : true) && (d.when ? cond(d.when) : true) && (d.street ? String(turns?.nameAt?.(me().x, me().z) || '').toLowerCase().includes(d.street.toLowerCase()) : true);
      if (hit && !fired) {
        fired = true;
        if (d.cue) try { cue(d.cue); } catch {}
        if (d.say) { const s = tuple(d.say); say(castName(s.who), s.text, M.tok).catch(() => {}); }
        applySet(d.set); if (d.flag) M.state.flags[flagName(d.flag)] = true;
        for (const x of d.do || []) side(x, M.tok, true);
        if (d.once !== false) return true;
      }
      if (!hit) fired = false;
      return false;
    }, t);
  };
  // scene: one of Mog City's own set pieces (SCENES), its camera, cast, lines and skip its own
  STEPS.scene = async (d, t) => {
    if (partOf(d.name)) { M.log.push(['scene', d.name]); ui.objective(null); M.inScene = true; try { await runPart(d.name, d, t); } finally { M.inScene = false; } if (d.time) pinTo(d.time); holdPin(); if (d.time && !M.pin) setTime(d.time); return; }
    const play = Object.prototype.hasOwnProperty.call(SCENES, d.name) ? SCENES[d.name] : null;
    if (!play) { console.info(`[storyrun] ${M.def.id}: no Mog City scene '${d.name}'; it passes`); return; }
    M.log.push(['scene', d.name]);
    ui.objective(null);
    M.inScene = true;
    try { await play(W); } finally { M.inScene = false; }
    if (d.time) { if (M.pin) pinTo(d.time); else setTime(d.time); }
    holdPin();
  };
  // one of Mog City's own mission phases (a step's ref, a scene's name): m2.js / m3.js playPart, one instance per mission
  // module through the world's mission (the van the go set rolling is the one tailed); fresh: the first step of this
  // try, where the shipped restart puts him; keep: a retry (the card's stats carried, as the shipped restart does).
  // Its fail is the world's fail screen with Mog City's own reason and tip; the step's token dying ends the phase.
  async function runPart(ref, d, t) {
    const [m, n] = partOf(ref);
    const mod = await PART_MOD[m]();
    M.partMods.set(m, mod);
    const go = mod.playPart(W, n, { fresh: M.fresh, keep: M.keep, chat: d.chat !== false });
    let r;
    // (Mog City's own phases set their own time of day: a pinned mission's is put back after, holdPin)
    M.inScene = true;
    try { r = await Promise.race([go, wait(() => false, t)]); }
    catch (e) { go.catch(() => {}); mod.endParts(W); M.partMods.delete(m); throw e; }
    finally { M.inScene = false; }
    if (r?.stats) M.partStats = r.stats;
    if (r?.fail != null) throw new Fail(r.fail, r.ko ? 'ko' : 'part', { tip: r.tip, sounded: r.sounded });
    if (r?.quit) throw new Stop();
    M.timer.add(d.bonus || 0); if (d.flag) M.state.flags[flagName(d.flag)] = true;
    return r;
  }

  // a passenger: a cast member walks to the car's door and rides in a seat of it (the roadster's passenger seat; a sheet
  // car's front or its back bench: 'rear' behind the passenger, 'rear-left' behind him), seated on the sit clip, his hips
  // on the seat's mark in the car's own frame, so he is seen through the glass and goes where the car goes; board false:
  // out at that door and a few steps off, then gone. A car with no seat left for him (the roadster's two taken): he
  // rides unseen, and the console says so.
  const riders = new Map();
  const _rv = new THREE.Vector3();
  function seatOf(rs, seat) {
    const [hx, hy, hz] = rs.seat.hip, taken = new Set([...riders.values()].map((r) => r.seat));
    const rear = rs.rear || null;
    const marks = { front: [-hx, hy, hz], rear: rear ? rear.pass : null, 'rear-left': rear ? rear.drv : null };
    const order = [seat || 'front', 'front', 'rear', 'rear-left'];
    for (const k of order) if (marks[k] && !taken.has(k)) return [k, marks[k]];
    return [null, null];
  }
  function doorPoint(side, out = 1.5) {
    // (the car's side, in the world: x across it, +x the driver's side)
    const h = car.heading, x = side * ((car.roadster?.width || 1.9) / 2 + out);
    return { x: car.position.x + Math.cos(h) * x, z: car.position.z - Math.sin(h) * x };
  }
  STEPS.passenger = async (d, t) => {
    const who = castName(d.who), rs = car.roadster;
    if (d.board === false) {
      const r = riders.get(who); if (!r) return;
      await wait(() => Math.abs(car.speed || 0) < 1.5, t);
      riders.delete(who);
      const f = r.f, side = r.mark[0] > 0 ? 1 : -1, at = doorPoint(side, 0.9);
      app.scene.attach(f.root); f.root.rotation.set(0, car.heading + side * PI / 2, 0); f.heading = f.root.rotation.y;
      f.root.position.set(at.x, cm.getGroundHeight(at.x, at.z, 'person'), at.z);
      f.play?.('walk') || f.play?.('idle');
      const t0 = now(), secs = d.secs || 2.5, from = { x: at.x, z: at.z }, to = doorPoint(side, 3.2);
      try { await wait(() => { const k = Math.min(1, (now() - t0) / 1000 / secs); f.root.position.x = from.x + (to.x - from.x) * k; f.root.position.z = from.z + (to.z - from.z) * k; return k >= 1; }, t); }
      finally { f.play?.('idle'); cast.hide(who); M.log.push(['passenger-out', who]); }
      return;
    }
    if (!rs?.anchor || !rs.seat?.hip) { console.info(`[storyrun] ${M.def.id}: no seat on this car for ${who}`); return; }
    await wait(() => Math.abs(car.speed || 0) < 1.5, t);
    const [seatName, mark] = seatOf(rs, d.seat);
    const side = mark && mark[0] > 0 ? 1 : -1, door = doorPoint(side, 2.6), at = doorPoint(side, 0.7);
    const f = await cast.spawn(who, { x: door.x, z: door.z, heading: Math.atan2(at.x - door.x, at.z - door.z) });
    if (!f) { console.info(`[storyrun] ${M.def.id}: ${who} has no body to ride (a voice or a pet); passes`); return; }
    // (to the door, walking)
    f.play?.('walk');
    const t0 = now(), secs = Math.max(1, (d.secs || 3) * 0.7);
    await wait(() => { const k = Math.min(1, (now() - t0) / 1000 / secs), a = doorPoint(side, 2.6 - 1.9 * k); f.at(a.x, a.z, Math.atan2(car.position.x - a.x, car.position.z - a.z)); return k >= 1; }, t);
    if (!mark) { cast.hide(who); riders.set(who, { f, seat: 'unseen', mark: [side, 0, 0] }); console.info(`[storyrun] ${M.def.id}: no seat left for ${who}; rides unseen`); return; }
    // (in: the sit clip, his hips on the seat's mark, facing the way the car does)
    rs.anchor.add(f.root); f.root.rotation.set(0, 0, 0); f.root.position.set(0, 0, 0); f.heading = 0;
    if (!(f.play?.('sit'))) try { const nat = f.native; if (nat?.rig && (nat.clips || []).includes('sit')) nat.rig.set([[0, 'sit']]); } catch {}
    f.mixer?.update?.(0.016); f.root.updateMatrixWorld(true);
    const hip = f.bones?.root || f.bones?.pelvis || null;
    if (hip) { rs.anchor.worldToLocal(hip.getWorldPosition(_rv)); f.root.position.set(mark[0] - _rv.x, mark[1] - _rv.y, mark[2] - _rv.z); }
    else f.root.position.set(mark[0], mark[1] - 0.95, mark[2]);
    f.root.visible = true;
    riders.set(who, { f, seat: seatName, mark });
    M.log.push(['passenger', who, seatName]);
    sfx.play('thunk', { gain: 0.18, f: 120 });
    await delay(0.4, t);
  };
  function dropRiders() { for (const [who, r] of riders) { app.scene.attach(r.f.root); cast.hide(who); } riders.clear(); }

  // comfort: a passenger's comfort (1 calm .. 0 can't take it), a bar in the tail meter's look; hard braking, fast
  // corners and knocks drain it (its drain weights), smooth driving refills it (refill /s); its lines at their levels;
  // at 0 a soft one sets its flag and set and goes on, a hard one fails with its why
  STEPS.comfort = async (d, t) => {
    const who = castName(d.who), label = String(d.label || 'COMFORT').toUpperCase();
    const w = { brake: 1, lateral: 1, hit: 1, bump: 0.5, time: 0, ...(d.drain || {}) }, refill = d.refill ?? 0.04;
    let k = d.start ?? 1, out = false, last = now(), lv = car.speed || 0, lh = car.heading, lx = car.position.x, lz = car.position.z, calm = 0;
    const said = new Set();
    const offHit = W.crash?.on?.('hit', (e) => { if (inCar() && !W.cutscene) k -= 0.14 * w.hit * Math.min(2, Math.max(0.4, (e?.speed || 8) / 8)); });
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        if (!dt || W.cutscene) return false;
        if (inCar()) {
          const v = car.speed || 0, jumped = Math.hypot(car.position.x - lx, car.position.z - lz) > 12;
          const acc = (v - lv) / dt, yaw = Math.atan2(Math.sin(car.heading - lh), Math.cos(car.heading - lh)) / dt;
          lv = v; lh = car.heading; lx = car.position.x; lz = car.position.z;
          if (!jumped) {
            const brake = Math.max(0, -acc * Math.sign(v || 1) - 4), lat = Math.max(0, Math.abs(v * yaw) - 5);
            const drain = brake * 0.02 * w.brake + lat * 0.015 * w.lateral + w.time;
            if (drain > 0.002) { k -= drain * dt; calm = 0; } else { calm += dt; if (calm > 1) k += refill * dt; }
            k = Math.max(0, Math.min(1, k));
          }
        }
        hud.bar(label, k, k < 0.3 ? 'SHAKEN' : k < 0.6 ? 'UNEASY' : 'CALM');
        for (const l of d.lines || []) if (k < l.below && !said.has(l)) { said.add(l); say(castName(l.who), l.text, M.tok).catch(() => {}); }
        if (k <= 0 && !out) {
          out = true;
          if (d.fail === 'hard') throw new Fail(tokens(d.why || `${who} couldn't take any more.`), 'comfort');
          if (d.flag) M.state.flags[flagName(d.flag)] = true;
          applySet(d.set);
          ui.help(tokens(d.why || `${who} is shaken. Drive smoother.`), 5);
        }
        return false;
      }, t);
    } finally { offHit?.(); hud.bar(null); }
  };

  // tow: the hero's wrecker (a sheet with the tow ability: its wheel-lift and light bar, rs.tow) hooks a car and hauls it.
  // A car stands at the target place, parked on the kerb (the city's own body, sedan by default, or a ride of the
  // world's by its id, built from its sheet); he drives up to it (the GPS), backs the truck's tail up to its nose
  // (a green ring where the tail goes), holds F at the wheel to hook it: the light bar on, the lift out and down under
  // its front wheels, then up. Then he tows it to `to`: its front wheels in the cradle, its back wheels rolling on the
  // road, trailing the hitch as a trailer does (its back axle follows the front's along the line between them, so it
  // swings wide behind him in a turn and folds when he reverses), pitched nose up by the lift's height, bobbing on the
  // truck's starts and stops and knocked aside by walls; the truck slower and heavier for it. At the drop-off, slowed,
  // the lift lets it down and it stays there, parked. M.tow says where it is for the test drive (autopilot.js).
  const parked = [];
  const _tv = new THREE.Vector3(), _tq = new THREE.Quaternion(), _te = new THREE.Euler(0, 0, 0, 'YXZ');
  // (every story car solid to him on foot, streetkit.js storySolid: the owner walked through the Waymo, 49.webp)
  async function towCar(d) {
    const T = await towCar0(d);
    try { if (T?.obj) { const { storySolid } = await importRetry(() => import('./streetkit.js')); storySolid(T.obj, (T.half || 0.9) + 0.05, Math.max(T.nose || 2.25, -(T.zR || 0) + 0.9, 2.0)); } } catch {}
    return T;
  }
  async function towCar0(d) {
    const N = cityWorld.assets, ride = d.car && def0.rides?.[d.car];
    // (Hotel Week: a car on the cast crew's ready-made model, wagmi/storyrun/vehicles/hotel-cars.js: a world's ride with
    // model 'hotel/<id>', its carModels by the car's name, or 'hotel/<id>' named outright)
    const hm = (ride && ride.model) || def0.carModels?.[d.car] || (typeof d.car === 'string' && d.car.startsWith('hotel/') ? d.car : null);
    if (typeof hm === 'string' && hm.startsWith('hotel/')) {
      try {
        const H = await importRetry(() => import('./vehicles/hotel-cars.js')), id = hm.slice(6);
        await H.preloadHotelCars([id]);
        // (hwsr ui-driving-3: `lights: true` the same bar strobing for a parked story car: beacons only, no siren is heard)
        const c = H.buildHotelCar(THREE, id, { siren: !!(d.siren || d.lights) });
        if (c) {
          const { seatsOf } = await importRetry(() => import('./robotaxi.js')), seats = seatsOf(c);
          const zs = c.rims.map((w) => w.getWorldPosition(new THREE.Vector3()).z);
          return { obj: c.group, hotel: c, seats, rs: null, wr: c.wheelR, zF: Math.max(...zs), zR: Math.min(...zs), half: c.hw, nose: c.hl };
        }
      } catch (e) { console.warn('[storyrun] hotel car', hm, e); }
    }
    if (ride) {
      try {
        const { buildVehicle } = await importRetry(() => import('./vehicles/build-vehicle.js'));
        const v = buildVehicle(THREE, ride.sheet || ride);
        v.group.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
        return { obj: v.group, rs: v, wr: v.shape.WR, zF: v.shape.AXF, zR: v.shape.AXR, half: v.width / 2, nose: v.shape.ZF };
      } catch (e) { console.warn('[storyrun] tow car', d.car, e); }
    }
    const spec = N.BODY_SPECS?.[['sedan', 'suv', 'taxi', 'pickup', 'van', 'minivan'].includes(d.car) ? d.car : 'sedan'] || null, g = new THREE.Group();
    if (spec && N.buildCarGeometry) { const m = new THREE.Mesh(N.buildCarGeometry(spec, true), N.createLoftedCarMaterial(spec, new THREE.Color(d.color || '#D9D6CF').getHex())); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    else { const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, 4.6), new THREE.MeshStandardMaterial({ color: d.color || '#D9D6CF' })); m.position.y = 0.8; g.add(m); }
    const wz = spec?.wheelZ || 1.4;
    return { obj: g, rs: null, wr: spec?.wheelRadius || 0.35, zF: wz, zR: -wz, half: (spec?.wheelX || 0.8) + 0.15, nose: spec?.zFront || 2.25 };
  }
  STEPS.tow = async (d, t) => {
    for (const c of parked.splice(0)) app.scene.remove(c.obj);
    const p = placeOf(d.target), dest = placeOf(d.to), name = d.name || 'the car', rs = car.roadster, rig = rs?.tow || null;
    const T = await towCar(d); app.scene.add(T.obj);
    const wb = T.zF - T.zR, gy = (x, z) => cm.getGroundHeight(x, z, 'car');
    // (parked on the kerb at the place, facing along its lane)
    // (mid-block, before the corner the place names: back along its lane, on the kerb side)
    const h0 = p.heading ?? 0, side = 3.2, back = d.back ?? 18;
    const st = { fx: 0, fz: 0, rx: 0, rz: 0, fy: 0, pitch: 0, pv: 0, h: h0, spin: 0 };
    const b0 = carBase(p), { x: cx, z: cz } = carSpot(b0.x - Math.cos(h0) * side - Math.sin(h0) * back, b0.z + Math.sin(h0) * side - Math.cos(h0) * back, h0, p, 'tow');
    mustReach(cx, cz, 'car', d, p, { what: 'the car to tow' });
    st.fx = cx + Math.sin(h0) * T.zF; st.fz = cz + Math.cos(h0) * T.zF; st.rx = cx + Math.sin(h0) * T.zR; st.rz = cz + Math.cos(h0) * T.zR;
    const pose = (dt = 0) => {
      // the body from its two axles: the front at the hitch's height (fy over the ground), the back on the road
      const h = Math.atan2(st.fx - st.rx, st.fz - st.rz), gR = gy(st.rx, st.rz), lift = Math.max(0, st.fy);
      const want = Math.asin(Math.min(0.5, lift / wb));
      st.pv += ((want - st.pitch) * 90 - st.pv * 11) * dt; st.pitch += st.pv * dt; if (!dt) st.pitch = want;
      st.h = h;
      _te.set(-st.pitch, h, 0); _tq.setFromEuler(_te);
      T.obj.quaternion.copy(_tq);
      _tv.set(0, T.wr, T.zR).applyQuaternion(_tq);
      T.obj.position.set(st.rx - _tv.x, gR + T.wr - _tv.y, st.rz - _tv.z);
      if (T.rs) T.rs.update(dt, st.spin, 0);
    };
    pose();
    M.towing = T; M.tow = { phase: 'reach', name };
    const front = () => ({ x: st.fx, z: st.fz });
    // where the truck's lift reaches when it is out (its crossbar), in the world
    const liftZ = rig ? (rig.zOut ?? rs.shape.ZR - 1.05) : (car.body?.z0 ?? -2.3) - 0.9;
    const reachOf = () => { const c = Math.cos(car.heading), sn = Math.sin(car.heading); return { x: car.position.x + liftZ * sn, z: car.position.z + liftZ * c }; };
    // (the spot the truck backs to: in front of the car, facing its way, its lift's crossbar under the front wheels)
    const spot = { x: st.fx - Math.sin(h0) * liftZ, z: st.fz - Math.cos(h0) * liftZ, h: h0 };
    M.tow.spot = spot; M.tow.front = front;
    gps.blip('tow', { x: cx, z: cz, kind: 'object', edge: true, name });
    // 1. up to it
    try {
      await goTo({ x: spot.x + Math.sin(h0) * 9, z: spot.z + Math.cos(h0) * 9, name }, { radius: 14, stop: false, card: false }, t, { objective: d.objective || `Drive to **${name}**.`, needsCar: true });
    } catch (e) { gps.unblip('tow'); throw e; }
    // 2. back up to its nose and hold F at the wheel
    M.tow.phase = 'hook';
    const ring = createMarker(THREE, app.scene, { color: '#4ADE80', radius: 1.3, height: 0.6, alpha: 0.22 }); { const rx = spot.x + Math.sin(h0) * (liftZ * 0.5), rz = spot.z + Math.cos(h0) * (liftZ * 0.5); ring.at(rx, groundY(rx, rz) + 0.02, rz); }
    gps.objective(parts(d.hookObjective || `Back up to **${name}**, then hold **F** to hook it.`, 'green'), { x: cx, z: cz, name }, { blip: false });
    const act = ui.holdAct({ label: `hook up ${name}`, verb: 'Back up to', noun: name, secs: d.secs || 1.2, show: 14, reach: 1.6 });
    W.carF = () => !!M?.tow && M.tow.phase === 'hook' && inCar();
    let last = now();
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        const r = reachOf(), dd = Math.hypot(r.x - st.fx, r.z - st.fz), al = Math.abs(Math.atan2(Math.sin(car.heading - h0), Math.cos(car.heading - h0)));
        const ok = inCar() && Math.abs(car.speed || 0) < 1.2 && al < 0.45;
        M.tow.d = dd; M.tow.al = al;
        return act.step(dt, ok ? dd : Math.max(dd, 1.7), inCar());
      }, t);
    } finally { act.stop(); ring.hide(); app.scene.remove(ring.group); gps.unblip('tow'); gps.clear(); W.carF = null; }
    // the hook-up: the light bar on, the lift out and down under its wheels, then up with its nose
    M.tow.phase = 'hooking';
    rs.setBeacon?.(true); sfx.play('thunk', { gain: 0.25, f: 90 });
    const hk = now(), hold0 = { x: car.position.x, z: car.position.z, h: car.heading };
    await wait(() => {
      const k = (now() - hk) / 1000;
      car.speed = 0; car.slipV = 0; car.position.x = hold0.x; car.position.z = hold0.z; car.heading = hold0.h;
      rig?.set(Math.min(1, k / 0.8), Math.max(0, Math.min(1, (k - 0.9) / 0.8)));
      if (k > 0.9) { const H = rig ? rig.hitch(_tv) : _tv.set(reachOf().x, 0.45 * Math.min(1, (k - 0.9) / 0.8), reachOf().z); const a = Math.min(1, (k - 0.9) / 0.5); st.fx += (H.x - st.fx) * a; st.fz += (H.z - st.fz) * a; st.fy = Math.max(0, H.y - gy(H.x, H.z) - 0.07); pose(0.016); }
      return k > 1.8;
    }, t);
    sfx.play('ding', { gain: 0.22 }); M.log.push(['tow', 'hooked', name]);
    // 3. haul it: the truck slower and heavier
    M.tow.phase = 'haul';
    // (the chase camera back and up over what is on the hook, so the road ahead shows past it)
    // (jh-drive round 2: cars now carry their weight off the line (ride.js weigh), so the haul keeps a floor of pull)
    const keep = { topSpeed: car.topSpeed, boostSpeed: car.boostSpeed, accel: car.accel, boostAccel: car.boostAccel, boostLaunch: car.boostLaunch, mass: car.mass, chaseDistance: car.chaseDistance, chaseHeight: car.chaseHeight };
    Object.assign(car, { topSpeed: keep.topSpeed * 0.72, boostSpeed: keep.boostSpeed * 0.75, accel: Math.max(3.2, keep.accel * 0.6), boostAccel: keep.boostAccel * 0.65, boostLaunch: (keep.boostLaunch || 0) * 0.65, mass: (keep.mass || 2) * 1.6,
      chaseDistance: (keep.chaseDistance || 6) + (T.nose - T.zR) * 0.9 + 1.5, chaseHeight: (keep.chaseHeight || 2) + 1.1 });
    M.towKeep = keep;
    let lastV = car.speed || 0;
    const follow = (dt) => {
      const H = rig ? rig.hitch(_tv) : _tv.set(reachOf().x, gy(reachOf().x, reachOf().z) + 0.5, reachOf().z);
      st.fx = H.x; st.fz = H.z; st.fy = Math.max(0, H.y - gy(H.x, H.z) - 0.07);
      // (the back axle follows the front's along the line between them: a trailer)
      let dx = st.rx - st.fx, dz = st.rz - st.fz, L = Math.hypot(dx, dz) || 1;
      if (L > wb * 3) { dx = -Math.sin(car.heading); dz = -Math.cos(car.heading); L = 1; }
      st.rx = st.fx + dx / L * wb; st.rz = st.fz + dz / L * wb;
      // (into a wall: knocked back out of it)
      const q = { x: st.rx, y: 0, z: st.rz }; cm.resolveHorizontalCollision(q, T.half, cityWorld.roadY(st.rx, st.rz) + 1.0); st.rx = q.x; st.rz = q.z;
      // (the truck's starts and stops rock it on its back springs)
      const acc = dt > 0 ? ((car.speed || 0) - lastV) / dt : 0; lastV = car.speed || 0;
      st.pv += -acc * 0.006; st.spin = car.speed || 0;
      pose(dt);
    };
    let lastF = now(), live = true;
    (function loop() { if (!live) return; const tt = now(), dt = Math.min(0.05, (tt - lastF) / 1000); lastF = tt; if (!W.paused) try { follow(dt); } catch (e) { console.warn('[storyrun] tow', e); } requestAnimationFrame(loop); })();
    try {
      await goTo(dest, { radius: d.radius || 10, stopSpeed: 2.5 }, t, { objective: d.dropObjective || `Tow **${name}** to **${dest.name}**.`, needsCar: true });
      // 4. let it down there
      M.tow.phase = 'drop';
      const k0 = now();
      await wait(() => { const k = (now() - k0) / 1000; car.speed = 0; rig?.set(1, Math.max(0, 1 - k / 0.7)); if (k > 0.8) rig?.set(Math.max(0, 1 - (k - 0.8) / 0.6), 0); return k > 1.5; }, t);
    } finally {
      live = false;
      if (M.towKeep) { Object.assign(car, M.towKeep); M.towKeep = null; }
      rs.setBeacon?.(false); rig?.set(0, 0);
    }
    // (left there, on its wheels, a little back from the truck)
    const bx = Math.sin(st.h), bz = Math.cos(st.h); st.fx -= bx * 0.5; st.fz -= bz * 0.5; st.rx -= bx * 0.5; st.rz -= bz * 0.5; st.fy = 0; st.pitch = 0; st.pv = 0; pose(0);
    parked.push(T); M.towing = null; M.tow = null;
    M.timer.add(d.bonus || 0); if (d.flag) M.state.flags[flagName(d.flag)] = true;
    M.log.push(['tow', 'dropped', name]);
  };

  /* ------------------------------------------------- a passenger's ride -- */
  // passenger with from / to: he drives to `from` (the pick-up), they get in (boardStep, above), and he drives them to
  // `to` under their rules: a speed limit (limit, in mph, on the HUD with his speed: over it for limitSecs s, a hard
  // one fails, a soft one costs its set and is said), and their comfort (comfort: a comfort step's own fields, run
  // beside the drive: its bar, its lines). At `to` they get out (drop: false keeps them in, for a later step).
  const boardStep = STEPS.passenger;
  STEPS.passenger = async (d, t) => {
    if (d.board === false || (!d.from && !d.to)) return boardStep(d, t);
    const who = castName(d.who);
    if (d.from) { const p = placeOf(d.from); await goTo(p, { radius: d.radius || 10 }, t, { objective: d.pickObjective || `Pick up **${who}**{blue} at **${p.name}**.`, needsCar: true }); }
    await boardStep({ ...d, from: null, to: null }, t);
    if (!d.to) return;
    const q = placeOf(d.to), st = tokOf(t), limit = d.limit || 0, rule = { over: 0 };
    if (d.comfort) side({ ...d.comfort, type: 'comfort', who: d.who, at: 0 }, st);
    let warned = 0, last = now();
    M.ride = { who, limit };
    try {
      await Promise.race([
        goTo(q, { radius: d.radius || 10 }, st, { objective: d.objective || `Take **${who}**{blue} to **${q.name}**.`, needsCar: true }),
        limit ? wait(() => {
          const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
          if (!inCar() || W.cutscene) return false;
          const mph = Math.abs(car.speed || 0) * MPH;
          ui.counter(mph > limit ? 'SLOW DOWN' : 'SPEED LIMIT', `${Math.round(mph)} / ${limit} MPH`);
          const r = speedRule(rule, car.speed || 0, dt, { max: limit / MPH, grace: d.limitSecs ?? 3 });
          if (r === 'warn' && tt - warned > 6000) { warned = tt; ui.help(tokens(d.warn || `${who} wants you to slow down.`), 3); }
          if (r === 'over') {
            if (d.fail === 'hard') throw new Fail(tokens(d.why || `You drove too fast with ${who} in the car.`), 'speed');
            rule.over = 0; applySet(d.set); if (d.flag) M.state.flags[flagName(d.flag)] = true;
            ui.help(tokens(d.why || `Too fast. ${who} didn't like that.`), 4);
          }
          return false;
        }, st) : new Promise(() => {}),
      ]);
    } finally { kill(st, new Stop()); for (const s of [...M.sides]) if (s.tok.parent === st) kill(s.tok, new Stop()); ui.counter(null); M.ride = null; }
    if (d.drop !== false) await boardStep({ who: d.who, board: false, secs: d.secs }, t);
  };

  /* ------------------------------------------- cars of the story's, driving -- */
  // A car the story drives (an ally's, a convoy's lead): its body as a tow's (towCar: a ride of the world's by id, or the
  // city's own body in a colour), on the planner's route through its places (m2-drive.js createDriver: it lives in the
  // traffic, brakes for what is ahead of it, and is solid to his car: a knock is onHit). M.allies by id: an ally's car
  // stays where it stopped for the rest of the mission, and a later ally or convoy step takes it on from there.
  function routeOf(list) {
    const pts = [];
    for (let k = 0; k + 1 < list.length; k++) {
      const a = list[k], b = list[k + 1];
      const seg = gps.plan({ x: a.x, z: a.z }, { x: b.x, z: b.z }, a.heading) || [[a.x, a.z], [b.x, b.z]];
      for (const q of seg) if (!pts.length || Math.hypot(q[0] - pts[pts.length - 1][0], q[1] - pts[pts.length - 1][1]) > 3) pts.push(q);
    }
    return pts.length > 1 ? pts : [[list[0].x, list[0].z], [list[0].x + Math.sin(list[0].heading || 0) * 5, list[0].z + Math.cos(list[0].heading || 0) * 5]];
  }
  const ALLY_BODY = { hearse: 'van', van: 'van', sedan: 'sedan', suv: 'suv' };
  async function storyCar(id, d, at, name) {
    let A = M.allies.get(id);
    if (A) { if (d.name) A.name = name; return A; }
    const T = await towCar({ car: d.car || ALLY_BODY[d.lead] || 'sedan', color: d.color || '#5B1E2B' });
    T.obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    app.scene.add(T.obj);
    A = { id, T, name, who: castName(d.who) || null, x: at.x, z: at.z, h: at.heading ?? 0, D: null };
    T.obj.position.set(at.x, cm.getGroundHeight(at.x, at.z, 'car'), at.z); T.obj.rotation.set(0, A.h, 0);
    M.allies.set(id, A);
    return A;
  }
  // drive A through `to` (a list of places, or 'player': to wherever he is, re-planned when it gets there and he has
  // moved on, up to 4 times). rules: { start(D) -> m along its route to start at (the convoy's: never on top of him),
  // want(D, pd, dt) -> m/s, hit(sp), tick(D, pd, dt) -> true when done }. Far from him
  // (300 m+, out of sight) it goes at twice its pace or more: `secs` is about how long it takes to get there.
  async function driveCar(A, to, d, t, rules = {}) {
    const { createDriver } = await importRetry(() => import('../mission/m2-drive.js'));
    const toPlayer = to === 'player', near = d.near || 14, base = d.speed || 13;
    const plan = () => routeOf([{ x: A.x, z: A.z, heading: A.h }, ...(toPlayer ? [{ x: me().x, z: me().z }] : to)]);
    let D = null, replans = 0, planned = now();
    const make = () => {
      D = createDriver(W, { obj: A.T.obj, path: plan(), halfW: A.T.half || 1.0, halfL: 2.35, onWheels: (dt, v, steer) => { try { A.T.rs?.update?.(dt, v, steer); } catch {} }, onHit: (sp) => rules.hit?.(sp) });
      D.place(0); A.D = D; planned = now();
    };
    make();
    if (rules.start) D.place(rules.start(D));
    const pace = d.secs ? D.length / d.secs : 0;
    let last = now(), told = 0;
    const blip = () => gps.blip('ally:' + A.id, { x: D.pos.x, z: D.pos.z, kind: 'friend', edge: true, name: A.name, label: true });
    blip();
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        if (!dt || W.cutscene) return false;
        const pd = dist(me(), D.pos.x, D.pos.z);
        let want = rules.want ? rules.want(D, pd, dt) : base;
        // (out of his sight it makes up the time: on along its route at the pace that gets it there in secs)
        if (!rules.want && pd > 300) { want = Math.max(want, base * 2); if (pace > D.v && D.s < D.length - 60) D.s = Math.min(D.length - 60, D.s + (pace - D.v) * dt); }
        const s1 = D.s, v1 = D.v;
        D.step(dt, want);
        // (told to wait, it stands still: with nothing wanted the driver's car-following still creeps at 1 m/s behind traffic)
        if (rules.want && want <= 0 && v1 < 1.2) { D.s = s1; D.v = 0; }
        A.x = D.pos.x; A.z = D.pos.z; A.h = D.heading;
        blip();
        if (tt - told > 1000) { told = tt; host.tell('progress', { mission: M.def.id, step: d.id || null, kind: d.type, i: M.i, n: M.def.steps.length, left: Math.max(0, Math.round(D.length - D.s)) }); }
        if (rules.tick && rules.tick(D, pd, dt)) return true;
        // (to him: there once it has pulled up beside or behind him, stopped (its route ends at his car, which it brakes for))
        if (toPlayer && pd < near && D.v < 0.8 && D.s > D.length * 0.5) return true;
        if (!D.done) return false;
        if (toPlayer && pd > near * 1.6 && replans < 4 && tt - planned > 2500) { replans++; make(); return false; }
        return !rules.tick;
      }, t);
    } finally { A.x = D.pos.x; A.z = D.pos.z; A.h = D.heading; A.D = null; gps.unblip('ally:' + A.id); }
  }
  // ally: a friend's car driving itself through the city (Carissa's): from `from` (or where it last stopped) to `to`, a
  // place or 'player' (wherever he is: it arrives where he is). Its blue blip on the radar the whole way; a step of its
  // own waits for it (the objective says so: d.objective, else 'Wait for <name>.'); as a side step (during) it drives
  // while the steps go on. There, its driver gets out beside it with out: true.
  STEPS.ally = async (d, t) => {
    const who = castName(d.who), name = tokens(d.name || (who ? `${who}'s car` : 'the car'));
    const A = await storyCar(d.ally || 'ally', d, placeOf(d.from || M.def.start), name);
    if (d.objective) gps.objective(parts(d.objective, 'blue'), null);
    M.ally = A;
    try { await driveCar(A, d.to === 'player' ? 'player' : [placeOf(d.to)], d, t); } finally { if (M.ally === A) M.ally = null; }
    M.log.push(['ally', A.id, 'arrived']);
    if (d.out && who) {
      const h = A.h, x = A.x + Math.cos(h) * 2.2, z = A.z - Math.sin(h) * 2.2;
      const f = await cast.spawn(who, { x, z, heading: Math.atan2(me().x - x, me().z - z) }); if (f) M.npcs.add(who);
    }
    if (d.flag) M.state.flags[flagName(d.flag)] = true;
  };
  // convoy: a car to stay with to its place (Carissa's, by its ally id; else one of the story's: lead, car, colour): its
  // route through the step's places at its pace; a band [near, far] m to keep in (a bar: WITH THEM, TOO CLOSE, TOO FAR,
  // draining outside it, refilling in it); knocks into it are its damage (hp, 100). rules.js convoyRule: a fair start
  // (the car waits, and nothing drains, till he is rolling at the wheel inside the band's far end: CATCH UP), then it
  // slows when he falls behind and stops for him past the far end. The story's own car starts ahead of him along its
  // route, in the middle of the band, before its first bend (tailStart), never on top of him; an attempt that begins
  // at this step (a retry from its checkpoint, a Continue) first puts him at the wheel on the route's first place, so
  // he is close behind it and facing its way. On foot the objective is his car; at the wheel 'Follow <the car>' till
  // first contact, then the pack's own objective. Out of the band too long (the bar empty): hard (the default) fails,
  // soft costs its set and goes on, null only says so. Wrecked: fails. Done when it is there and he is in the band's
  // far end.
  STEPS.convoy = async (d, t) => {
    const route = d.route.map((r) => placeOf(r));
    const known = d.ally && M.allies.get(d.ally);
    if (!known && M.from === M.i) putPlayer(route[0], 'car');
    const resumed = M.from === M.i; M.from = -1;
    const A = await storyCar(d.ally || 'convoy', d, route[0], tokens(d.name || known?.name || 'the car'));
    if (!known) A.T.obj.visible = false; // (till it is on its start, rules.start below: built on the place he is parked on)
    const [near, far] = Array.isArray(d.band) ? d.band : [6, 60];
    const st = {}, label = String(d.label || 'CONVOY').toUpperCase(), speed = d.speed || 11;
    let hp = d.hp || 100, wrecked = false, lastHit = 0, shown = '', told = -1e9, pd0 = null, rate = 0, r = { want: 0, where: 'wait', warn: null };
    const lead = { follow: () => (A.D ? A.D.pos : { x: A.x, z: A.z }), name: A.name }, horse = car.kind === 'horse';
    // (what the screen says, by where he is: his car first, then the car to follow, then the pack's line)
    const show = (ph) => {
      if (ph === shown) return; shown = ph;
      if (ph === 'foot') gps.objective(horse ? [`${rideWord('board', 'Mount')} `, { [car.label || 'your horse']: 'blue' }, '.'] : ['Get in your ', { [car.label || 'car']: 'blue' }, '.'], { follow: () => car.position, name: car.label });
      else if (ph === 'back') gps.objective(parts(`Catch up to **${A.name}**{blue}. It waits for you.`, 'blue'), lead);
      else gps.objective(parts(ph === 'go' && d.objective ? d.objective : `Follow **${A.name}**{blue}.${ph === 'go' ? '' : ' It waits for you.'}`, 'blue'), lead);
    };
    show(inCar() ? 'wait' : 'foot');
    M.convoy = { A, near, far };
    const lift = liftChase();
    try {
      await driveCar(A, known ? route : route.slice(1), { ...d, near: far }, t, {
        start: known ? null : (D) => {
          const s0 = tailStart({ at: (s) => D.at(s), length: D.length, car: me(), ahead: clamp((near + far) / 2, near + 7, 60), min: near + 7 });
          A.T.obj.visible = true;
          return s0.far ? 0 : s0.s0;
        },
        want: (D, pd, dt) => {
          // (closing: the gap shrinking by over 1 m/s, smoothed. First contact is rolling TOWARD it, never away)
          rate += ((pd - (pd0 ?? pd)) / dt - rate) * Math.min(1, dt * 4); pd0 = pd;
          const closing = rate < -1;
          r = convoyRule(st, { dd: pd, inCar: inCar(), rolling: inCar() && Math.abs(car.speed) > 2.5 && closing, closing, held: (D.v || 0) < 3, near, far, speed, drain: d.drain, refill: d.refill }, dt);
          return r.want;
        },
        hit: (sp) => {
          if (now() - lastHit < 400 || sp < 1.5) return; lastHit = now();
          hp -= sp * (d.knock ?? 7); sfx.play('hit', { gain: 0.3 });
          if (hp <= 0) wrecked = true; else ui.help(tokens(d.hitLine || `Careful: that's ${A.name}.`), 2.5);
        },
        tick: (D, pd) => {
          if (wrecked) throw new Fail(tokens(d.wreckWhy || `You wrecked ${A.name}.`), 'wreck');
          show(!inCar() ? 'foot' : !st.met ? 'wait' : r.where === 'far' ? 'back' : 'go');
          // (said at the wheel before first contact, and again every 12 s he sits there; after a restart's title card, not under it)
          if (st.t - told > 12 && !st.met && inCar() && st.t > (resumed ? 3.2 : 0.3)) { told = st.t; juice.alert(`Follow ${A.name}`, { sub: 'It waits for you. Stay close behind.', tone: 'yellow', secs: 2.6 }); }
          if (r.warn) { juice.alert(r.warn === 'close' ? 'Too close' : 'Falling behind', { sub: r.warn === 'close' ? `Give ${A.name} some room.` : `Catch up to ${A.name}. It waits for you.`, tone: 'yellow', secs: 1.8 }); W.calls?.react?.(r.warn === 'close' ? 'tooClose' : 'lost'); }
          hud.bar(label, st.k, r.where === 'wait' ? 'CATCH UP' : r.where === 'far' ? 'TOO FAR' : r.where === 'close' ? 'TOO CLOSE' : 'WITH THEM');
          if ((d.hp || hp < 100)) ui.counter('DAMAGE', `${Math.round(100 - Math.max(0, hp) / (d.hp || 100) * 100)}%`);
          if (st.k <= 0) {
            if (d.fail === 'soft') { st.k = 0.5; applySet(d.set); if (d.flag) M.state.flags[flagName(d.flag)] = true; ui.help(tokens(d.why || `You fell behind ${A.name}.`), 4); }
            else if (d.fail !== null) throw new Fail(tokens(d.why || `You lost ${A.name}.`), 'lost', { tip: ['Follow the ', { 'yellow marker': 'yellow' }, ` to ${A.name}. It stops and waits when you fall behind.`] });
          }
          return D.done && pd < far;
        },
      });
    } finally { A.T.obj.visible = true; hud.bar(null); ui.counter(null); gps.clear(); M.convoy = null; lift(); }
    if (d.flag && d.fail !== 'soft') M.state.flags[flagName(d.flag)] = true;
  };

  /* --------------------------------------------------------------- stealth -- */
  // stealth: Mog City's own lookouts (m2-stealth.js, Mission 2's yard: a crew of one each, a cone on the ground going
  // yellow to red, the '?' over the head filling to '!', a sprint near one heard, E from behind takes one down) stood at
  // the step's units: '@place', on the kerb beside its lane, looking `heading` (degrees; across the street when left out),
  // sweeping, or walking `roam` m up and down the block. Goals: secs (stay unseen that long), to (get there unseen), or
  // neither (a watch kept beside the steps after it, the mission long). Seen (or one of them hit in the open):
  // onDetect 'fail' (the default: SPOTTED!, then the fail screen), { set } (it costs, and they look away a moment),
  // { goto } (the story goes on there), { pursuit } (they come after him: a chase to lose).
  STEPS.stealth = async (d, t) => {
    const [{ createStealth }, { createM2UI }] = await Promise.all([importRetry(() => import('../mission/m2-stealth.js')), importRetry(() => import('../mission/m2-ui.js'))]);
    const U = W.m2ui || (W.m2ui = createM2UI(ui));
    const posts = d.units.map((u) => {
      // (on the pavement on the kerb side of its lane: the first point that is pavement going out from the lane, 2 to 16 m)
      const p = placeOf(u['@'] ? '@' + u['@'] : u), h = p.heading ?? 0, side = u.side ?? -1;
      let kerb = u.kerb ?? null;
      if (kerb == null) { kerb = 6.5; for (let k = 2; k <= 16; k += 0.5) if (cm.isPointOnSidewalk?.(p.x + Math.cos(h) * k * side, p.z - Math.sin(h) * k * side)) { kerb = k + 1.2; break; } }
      const x = p.x + Math.cos(h) * kerb * side, z = p.z - Math.sin(h) * kerb * side;
      const yaw = u.heading != null ? (u.heading * PI) / 180 : h - (PI / 2) * side;
      // (a beat along its lane, or `dir` degrees (0 the lane's way, 90 +x: down a cross street from a corner's place))
      if (u.roam > 0) { const r = Math.min(80, u.roam), hd = u.dir != null ? (u.dir * PI) / 180 : h; return { path: [[x, z], [x + Math.sin(hd) * r, z + Math.cos(hd) * r]], yaw: u.heading != null ? yaw : hd, speed: u.speed || 1.1, pause: u.pause ?? 2.5, name: u.name }; }
      return { at: [x, z], yaw, sweep: u.sweep ?? 0.8, period: 7, name: u.name };
    });
    const S = createStealth(W, { posts, U });
    await S.spawn();
    // (a moment to see them before they can see him: the step starts with him wherever the last one left him)
    S.grace = d.grace ?? 3;
    // (detect: the seconds a lookout has to keep him in sight 10 m off before he is seen; Mission 2's own is about 0.9 s.
    // Pickup Time's sneak says 2.5: time to see the bar empty and step back out of the cone. Up close it is at once.)
    if (d.detect > 0) S.rate = 0.92 / d.detect;
    M.stealth = S;
    // (a sneak takes no car off the street: no 'F · Take the SUV' over it, game.js)
    W.noJack = true;
    const dest0 = d.to ? placeOf(d.to) : null, secs = d.secs || 0, onD = d.onDetect || 'fail';
    // (where he gets to, guarded: cx, cz a spot he can stand on)
    const dest = dest0 ? (() => { const g = footing(dest0.cx ?? dest0.x, dest0.cz ?? dest0.z, dest0, 'stealth'); return { ...dest0, cx: g.x, cz: g.z }; })() : null;
    if (d.hint) ui.help(parts(d.hint), 8);
    if (dest) gps.objective(parts(d.objective || `Get to **${dest.name}** without being seen.`, 'yellow'), { x: dest.cx ?? dest.x, z: dest.cz ?? dest.z, name: dest.name });
    else if (secs) gps.objective(parts(d.objective || "Stay out of their sight."), null);
    let ring = null;
    if (dest) { ring = createMarker(THREE, app.scene, { color: '#FFC93C', radius: d.radius || 2.5, height: 1.1, alpha: 0.22 }); const rx = dest.cx ?? dest.x, rz = dest.cz ?? dest.z; ring.at(rx, groundY(rx, rz) + 0.02, rz); }
    let last = now(), unseen = 0, pursuing = null;
    const blipAll = () => { for (const L of S.lookouts) if (L.watching && L.e.alive) gps.blip('lk:' + L.id, { x: L.e.pos.x, z: L.e.pos.z, kind: 'enemy' }); else gps.unblip('lk:' + L.id); };
    try {
      await wait(() => {
        const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
        if (!dt || W.cutscene) return false;
        // (the test drive is never seen: it checks that the story plays through, the cones and all, not the sneaking)
        // (&stealthfair: the test drive sneaks for itself, seen if it is seen: a check that the sneak can be done)
        if (M.auto && !ctx.flags.stealthFair) S.grace = 5;
        const r0 = S.step(dt); blipAll();
        // (the cones read on a sunlit street: Mog City's are drawn for its twilight yard)
        for (const L of S.lookouts) if (L.cone.visible) L.cone.material.opacity = Math.max(L.cone.material.opacity * 2.4, 0.2);
        if (secs) { unseen += dt; hud.timer(Math.max(0, secs - unseen), d.label || 'STAY HIDDEN'); }
        // (how close he is to being seen, on the HUD: the most suspicious lookout's '?' as a bar, full while nobody has
        // noticed him, emptying as one does, so a player sees it coming, not just the SPOTTED! when it has)
        if (d.meter !== false && (dest || secs)) {
          const k = S.lookouts.reduce((a, L) => (L.watching && L.e.alive ? Math.max(a, L.sus) : a), 0);
          hud.bar(d.label || 'UNSEEN', 1 - k, k >= 0.66 ? 'THEY SEE YOU' : k > 0.05 ? 'SUSPICIOUS' : 'HIDDEN');
        }
        if (r0) {
          M.log.push(['stealth', 'seen', S.by?.name || '']);
          U.banner('SPOTTED!', tokens(d.why || `${S.by?.name || 'A lookout'} saw you.`), { color: '#EF4444', secs: 2.2 });
          sfx.play('stinger', { gain: 0.35, notes: [146.83, 138.59, 130.81, 123.47] });
          if (onD === 'fail') throw new Fail(tokens(d.why || 'You were spotted.'), 'seen');
          // (seen and the story goes on: a world call's 'spotted' pool, when one is talking and he is at the wheel)
          W.calls?.react?.('spotted');
          if (onD.set) { applySet(onD.set); for (const L of S.lookouts) { L.sus = 0; L.look = null; } S.by = null; S.grace = 4; unseen = 0; return false; }
          if (onD.goto) { M.gotoNow = onD.goto; return true; }
          if (onD.pursuit && !pursuing) { S.alarm(); pursuing = side({ type: 'pursuit', goal: 'lose', level: onD.pursuit.level || 2, count: onD.pursuit.count }, M.tok, true); return !dest && !secs; }
        }
        if (dest) return dist(me(), dest.cx ?? dest.x, dest.cz ?? dest.z) < (d.radius || 2.5) * (inCar() ? 3 : 1);
        if (secs) return unseen >= secs;
        return false;
      }, t);
    } finally {
      if (secs) hud.timer(null);
      if (d.meter !== false && (dest || secs)) hud.bar(null);
      ring?.hide(); if (ring) app.scene.remove(ring.group);
      for (const L of S.lookouts) gps.unblip('lk:' + L.id);
      try { S.dispose(); } catch {} U.banner?.(null);
      W.combat?.clear?.();
      if (M.stealth === S) M.stealth = null;
      W.noJack = false;
      gps.clear();
    }
  };

  /* ------------------------------------------------------------- a parked car -- */
  // car: one of the story's cars parked at the kerb at a place (a city body in a colour, or a ride of the world's by id:
  // the green minivan at Canal, Carissa's SUV), along its lane or `heading` degrees, `back` m short of the corner; solid
  // to his car (crash's standing vehicles). `name` names it; { name, remove: true } takes it away. A search beside it is a
  // search at the place
  STEPS.car = async (d) => {
    const id = d.name || d.id || d.car || 'car';
    if (d.remove) { const c = M.parked.get(id); if (c) { app.scene.remove(c.obj); M.parked.delete(id); } return; }
    const p = placeOf(d.at), h = d.heading != null ? (d.heading * PI) / 180 : p.heading ?? 0, back = d.back ?? 16, side = d.kerb ?? 3.2;
    // (a limo: the city's sedan stretched at its waist, props.js stretchCar; `stretch` m stretches any car)
    const limo = d.car === 'limo', T = await towCar({ car: limo ? 'sedan' : d.car, color: d.color || (limo ? '#F4F2EC' : '#2F5D3A') });
    if (limo || +d.stretch > 0) stretchCar(THREE, T.obj, +d.stretch > 0 ? Math.min(6, +d.stretch) : LIMO_STRETCH);
    T.obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const b0 = carBase(p), { x, z } = carSpot(b0.x - Math.cos(h) * side - Math.sin(h) * back, b0.z + Math.sin(h) * side - Math.cos(h) * back, h, p, 'car');
    // (ahead of the car's body: the lane point is its middle)
    T.obj.position.set(x, cm.getGroundHeight(x, z, 'car'), z); T.obj.rotation.set(0, h, 0);
    T.obj.name = 'wagmi-parked';
    const old = M.parked.get(id); if (old) app.scene.remove(old.obj);
    app.scene.add(T.obj); M.parked.set(id, T);
  };

  /* -------------------------------------------------------------- roadblock -- */
  // roadblock: `cars` cars (2 by default; police: NYPD cruisers, their bars lit; crew: the black cars of the story's
  // crew) parked across the street at `at`, before its corner, with `crew` men stood beside them (they don't fight unless
  // he gets out among them). The GPS routes round it (gps.avoid: r m round it); the traffic goes round them. Rammed at
  // speed (ramSpeed m/s, 11: ram false stops that) a car is knocked out of the way and he is through, slowed.
  // With `to` it is a step of its own: get past it to there; without, the block stays up beside the steps after it.
  STEPS.roadblock = async (d, t) => {
    const p = placeOf(d.at), h = p.heading ?? 0, n = Math.max(1, Math.min(4, d.cars || 2));
    const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const back = d.back ?? 10, c0 = { x: (p.cx ?? p.x) - fx * back, z: (p.cz ?? p.z) - fz * back };
    // (across the whole street: centred on its middle, the corner's line, not the lane's)
    const { buildChaseCar } = await importRetry(() => import('../pursuit/cars.js'));
    const TS = app.trafficSystem, police = d.kind === 'police';
    const B = { id: 'rb:' + (++blockSeq), at: c0, r: d.r || 16, cars: [], avoid: { x: c0.x, z: c0.z, r: d.r || 16 }, crew: null, hit: null };
    for (let i = 0; i < n; i++) {
      const c = buildChaseCar(police ? 'police' : 'suits', i, { plain: action.on }), g = c.group, off = (i - (n - 1) / 2) * 3.6;
      g.name = 'wagmi-parked';
      const x = c0.x + rx * off + fx * (i % 2 ? 1.2 : -1.2), z = c0.z + rz * off + fz * (i % 2 ? 1.2 : -1.2), yaw = h + PI / 2 + (i % 2 ? 0.32 : -0.32);
      g.position.set(x, cm.getGroundHeight(x, z, 'car'), z); g.rotation.set(0, yaw, 0);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      app.scene.add(g);
      const bl = { x, z, yaw, halfW: c.hw || 0.95, halfL: c.hl || 2.3, vx: 0, vz: 0 };
      if (Array.isArray(TS.blockers)) TS.blockers.push(bl);
      B.cars.push({ g, bl, knocked: false, v: null });
    }
    gps.avoid?.push(B.avoid);
    if (d.crew && W.combat?.spawnCrew) try { B.crew = W.combat.spawnCrew({ x: c0.x + fx * 4 + rx * 5, z: c0.z + fz * 4 + rz * 5, count: Math.min(4, d.crew), aggro: false, props: false }); } catch (e) { console.warn('[storyrun] roadblock crew', e); }
    gps.blip(B.id, { x: c0.x, z: c0.z, kind: 'enemy', edge: false, name: tokens(d.text || 'Roadblock') });
    M.blocks.push(B);
    // rammed: a hit on one of them at speed knocks it aside (no longer solid), spinning, and he goes on through slowed
    const ramAt = d.ram === false ? Infinity : (d.ramSpeed || 11);
    let last = now();
    B.hit = W.crash?.on?.('hit', (e) => {
      if (e?.other !== 'wagmi-parked' || !(e.speed >= ramAt)) return;
      let best = null, bd = 6; for (const c of B.cars) { if (c.knocked) continue; const q = Math.hypot(c.g.position.x - car.position.x, c.g.position.z - car.position.z); if (q < bd) { bd = q; best = c; } }
      if (!best) return;
      best.knocked = true; best.g.name = 'wagmi-knocked';
      const k = TS.blockers?.indexOf(best.bl); if (k >= 0) TS.blockers.splice(k, 1);
      const s = Math.sin(car.heading), co = Math.cos(car.heading), side = ((best.g.position.x - car.position.x) * co - (best.g.position.z - car.position.z) * s) >= 0 ? 1 : -1;
      best.v = { x: s * e.speed * 0.6 + co * side * 4, z: co * e.speed * 0.6 - s * side * 4, spin: side * 3.2, t: 0 };
      car.speed = Math.max(car.speed || 0, e.speed * 0.55);
      sfx.play('boom', { gain: 0.35 }); M.state.flags[flagName(d.flag || 'rammed roadblock')] = true; M.log.push(['roadblock', 'rammed']);
      // (through it: a beat of slow motion on the hit, the camera thrown, the word)
      juice.slow(0.7, 0.3); juice.alert('Through!', { tone: 'green', sting: 'hit', secs: 1.6, jolt: 0.6 });
    });
    const anim = () => {
      const tt = now(), dt = Math.min(0.05, (tt - last) / 1000); last = tt;
      if (!warned && dist(me(), c0.x, c0.z) < 170) { warned = true; juice.alert(police ? 'Police roadblock' : 'Roadblock', { sub: 'Ram it at speed, or find a way round.', tone: 'red', sting: 'hit', secs: 2.6 }); }
      for (const c of B.cars) if (c.v && c.v.t < 1.6) { c.v.t += dt; const f = Math.max(0, 1 - c.v.t / 1.6); c.g.position.x += c.v.x * dt * f; c.g.position.z += c.v.z * dt * f; c.g.rotation.y += c.v.spin * dt * f; c.g.position.y = cm.getGroundHeight(c.g.position.x, c.g.position.z, 'car'); }
    };
    if (d.text) ui.help(parts(d.text), 6);
    // (its alarm as he comes up on it, not when it is stood up blocks away)
    let warned = false;
    const dest = d.to ? placeOf(d.to) : null;
    try {
      if (dest) await Promise.race([goTo(dest, d, t, { objective: d.objective || `Get past the roadblock to **${dest.name}**.`, needsCar: !!M.def.vehicle }), wait(() => { anim(); return false; }, t)]);
      else await wait(() => { anim(); return false; }, t);
    } finally { dropBlock(B); }
  };
  let blockSeq = 0;
  function dropBlock(B) {
    const i = M.blocks.indexOf(B); if (i < 0) return;
    M.blocks.splice(i, 1); gps.unblip(B.id);
    const TS = app.trafficSystem;
    for (const c of B.cars) { app.scene.remove(c.g); const k = TS.blockers?.indexOf(c.bl); if (k >= 0) TS.blockers.splice(k, 1); }
    const k = gps.avoid?.indexOf(B.avoid); if (k >= 0) gps.avoid.splice(k, 1);
    try { B.hit?.(); } catch {}
  }

  // (Hotel Week round 2: a story world's fights install alongside the story (game.js WAGMI.combatReady); a step that
  // fights or brings the Suits waits for them, 20 s at most, as it begins)
  // (hwsr ui-driving-3, Hotel Week baseline s5-09: 'F · Get in' over the struggle, a story car parked nearby. On foot in a
  // fight no car is offered: F is held (W.carF, game.js), so neither the prompt nor the get-in comes up until it is over)
  if (def0.carModels && STEPS.fight) { const base = STEPS.fight; STEPS.fight = async (d, t, ...rest) => { const f0 = W.carF, mine = () => true; W.carF = mine; try { return await base(d, t, ...rest); } finally { if (W.carF === mine) W.carF = f0; } }; }
  for (const k of COMBAT_STEPS) { const f = STEPS[k]; if (f) STEPS[k] = async (...a) => { if (W.combatReady && !W.combat) await Promise.race([W.combatReady, new Promise((r) => setTimeout(r, 20000))]); return f(...a); }; }
  for (const k of KINDS_STUB) STEPS[k] = async (d) => { if (!M.stubbed.has(k)) { M.stubbed.add(k); console.info(`[storyrun] ${M.def.id}: '${k}' has no Mog City part yet; it passes`); } applySet(d.set); };

  /* ------------------------------------------------------- side steps -- */
  function side(d, hostTok, persist = false) {
    if (d.if && !cond(d.if)) return null;
    const st = tokOf(persist || d.persist || d.until || (d.type === 'vcall' && d.live) ? M.tok : hostTok);
    const s = { def: d, tok: st, until: typeof d.until === 'string' ? d.until : null };
    M.sides.add(s);
    (async () => {
      try {
        // (a side step's at is seconds in; a roadblock's or a car's at is its place, never a delay: a roadblock kept
        // beside the steps after it waited on delay('@toll') for ever and never stood up)
        if (typeof d.at === 'number' && d.at > 0) await delay(d.at, st);
        // (Goonstown C2: a side step held for its ride's set-piece moment (hyde-jump.js W.storyEvents: 'jump', 'landed', 'wreck', 'gate'))
        if (typeof d.on === 'string') await wait(() => !!W.storyEvents?.[d.on], st);
        const r = await (d.ref && partOf(d.ref) && d.type !== 'call' ? runPart(d.ref, d, st) : STEPS[d.type](d, st, true));
        if (d.after) applySet(d.after);
        // (C2: a side step held for a set piece's moment says when it is done: W.storyEvents['<on>:done'])
        if (typeof d.on === 'string' && W.storyEvents) W.storyEvents[d.on + ':done'] = true;
        if (r?.end) M.endNow = true;
        if (r?.goto) M.gotoNow = r.goto;
      } catch (e) {
        // (a side step at a place the map lacks, a roadblock on the way: left out, logged once by placeOf; the step it
        // runs beside goes on. Colter Land's last pursuit failed on its roadblock's corner)
        if (e instanceof Fail && e.kind === 'place') { /* dropped */ }
        else if (e instanceof Fail) M.fail(e);
        else if (!(e instanceof Stop)) console.warn('[storyrun] side step', d.type, e);
      } finally { M.sides.delete(s); }
    })();
    return s;
  }

  /* ------------------------------------------------------- the idle nudge -- */
  // a player who has stopped getting anywhere is told again what to do: on a step he travels or acts in, after `idle`
  // s (the step's, the mission's, the world's; 25) with no 4 m covered and nothing said, the step's `nudge` line
  // ([who, text], else the mission's or the world's `nudge`, its {objective} the step's objective in plain words) said
  // over the radio, the objective flashed again with its help; then again every 40 s, at most three times a step.
  const IDLE_STEPS = new Set(['drive', 'walk', 'collect', 'search', 'mount', 'sneak', 'drove', 'track', 'stops', 'ride', 'robotaxi', 'ridealong']);
  const plain = (o) => tokens(String(o || '')).replace(/\*\*(.+?)\*\*(\{\w+\})?/g, '$1');
  function idleNudge(d, t) {
    const line = d.nudge || M.def.nudge || def0.nudge;
    if (!line && !d.objective) return;
    const after = (d.idle || M.def.idle || def0.idle || 25) * 1000;
    let at = me(), since = now(), told = 0;
    wait(() => {
      const q = me(), tt = now();
      if (W.cutscene || W.paused || saying > 0 || W.calls?.live || M.crew) { since = tt; return false; }
      if (dist(q, at.x, at.z) > 4) { at = { x: q.x, z: q.z }; since = tt; return false; }
      if (tt - since > (told ? 40000 : after) && told < 3) {
        told++; since = tt;
        if (d.objective) { ui.help(parts(d.objective), 6); juice.alert('Objective', { sub: plain(d.objective), tone: 'yellow', secs: 2.4 }); }
        if (line) { const b = tuple(line); say(castName(b.who), String(b.text).replace(/\{objective\}/g, plain(d.objective).replace(/\.$/, '').toLowerCase()), M.tok, { phone: castName(b.who) !== heroName }).catch(() => {}); }
        M.log.push(['nudge', d.id || d.type]);
      }
      return false;
    }, t).catch(() => {});
  }

  /* --------------------------------------------------------- a mission -- */
  function snapshot(i) {
    const e = cm.getActiveEntity();
    return { i, stats: { ...M.stats }, state: JSON.parse(JSON.stringify(M.state)), timers: M.timer.timers.snapshot(), pin: M.pin, ...(hwClock ? { clock: hwClock.state() } : {}), at: { x: e.position.x, z: e.position.z, heading: e.heading, mode: inCar() ? 'car' : 'walk', ...(W.rides?.dual ? { ride: W.rides.active() } : {}) } };
  }
  function tidy() {
    for (const s of M.sides) kill(s.tok, new Stop());
    M.sides.clear();
    W.calls?.stop({ quiet: true, of: 'pack:' });
    try { M.chase?.stop?.(); } catch {}
    if (M.crew) W.combat?.clear?.();
    if (M.creatures) dropCreatures();
    if (M.kept) { for (const h of M.kept.values()) try { h.remove(); } catch {} M.kept = null; }
    M.wild = null; hud.bar?.(null);
    if (M.herds) { for (const h of M.herds.values()) try { h.remove(); } catch {} M.herds = null; }
    hud.clear(); M.timer.stop(); juice.clear(); juice.live = false; action.clear();
    ui.objective(null); ui.sub(null); ui.help(null); ui.counter(null); ui.caller(null); ui.hold(null); ui.phone?.hide?.(); ui.offer?.(null);
    gps.clear(); app.mapSystem.waypoint = null; for (const id of [...gps.blips.keys()]) gps.unblip(id); marker.hide();
    for (const n of M.npcs) { const f = cast.get(n); if (f && f.post && f.post === f.npcPost) f.post = null; if (f?.frontPost) { if (f.post === f.frontPost) f.post = null; f.frontPost = null; f.noPlant = false; } cast.hide(n); } M.npcs.clear();
    if (M.props) { for (const o of M.props) o.removeFromParent(); M.props = null; }
    sprops.tidy();
    if (linger) { linger = null; W.cutscene = false; document.body.classList.remove('wg-linger'); setRun?.release?.().catch?.(() => {}); ui.cine(false); }
    dropRiders();
    // (a tow cut short: the car on the hook put away, the truck as it was)
    if (M.towing) { app.scene.remove(M.towing.obj); M.towing = null; }
    if (M.towKeep) { Object.assign(car, M.towKeep); M.towKeep = null; }
    M.tow = null; W.carF = null; car.roadster?.tow?.set(0, 0); car.roadster?.setBeacon?.(false);
    // (the story's cars, its roadblocks, its lookouts: put away)
    for (const A of M.allies.values()) { app.scene.remove(A.T.obj); gps.unblip('ally:' + A.id); } M.allies.clear(); M.ally = null; M.convoy = null; M.ride = null;
    for (const B of [...M.blocks]) dropBlock(B);
    for (const c of M.parked.values()) app.scene.remove(c.obj); M.parked.clear();
    if (M.stealth) { try { M.stealth.dispose(); } catch {} M.stealth = null; W.m2ui?.clear?.(); }
    W.noJack = false;
    // (Mog City's own mission phases it played: their instances stopped, all they put in the world put away)
    for (const mod of M.partMods.values()) try { mod.endParts(W); } catch (e) { console.warn('[storyrun] parts', e); }
    M.partMods.clear();
    app.trafficSystem.hold?.([]);
    if (W.cutscene) W.cutscene = false;
    if (W.rides) W.rides.lock = null;
    W.titleDue = 0;
  }

  async function attempt(def, cp, act) {
    const steps = def.steps;
    // (Goonstown C4: the women unmasked by a mission before this one stand unmasked in it (act2-rules.js unmaskedBefore))
    try { const mi = (def0.missions || []).findIndex((m) => m?.id === def.id); if (mi >= 0) cast.unmasking?.([...unmaskedBefore(def0.missions, mi), ...(cp && cp.i > 0 ? unmaskedBefore([{ steps: def.steps.slice(0, cp.i) }], 1) : [])]); } catch (e) { console.warn('[storyrun] unmasking', e); }
    const find = (id) => steps.findIndex((s) => s.id === id);
    M = {
      def, i: cp ? cp.i : 0, from: cp ? cp.i : -1, tok: tokOf(), sides: new Set(), npcs: new Set(), stubbed: new Set(), log: [], t0: now(), timer: createTimer(),
      // (the car's knocks going in, for the pass's DAMAGE and its medal: crash/damage.js taken)
      dmg0: +W.crash?.damage?.taken || 0, whole: !cp,
      partMods: new Map(), partStats: null, fresh: true, keep: !!cp,
      state: cp ? JSON.parse(JSON.stringify(cp.state)) : { meters: { ...ctx.save.meters }, flags: { ...ctx.save.flags }, forks: {} },
      cp: cp || null, auto: !!ctx.flags.autopilot, stats: cp?.stats ? { ...cp.stats } : { hits: 0, ko: 0 }, live: false, pin: null, inScene: false, allies: new Map(), blocks: [], parked: new Map(),
      fail(e) { if (!M.tok.dead) kill(M.tok, e instanceof Fail ? e : new Fail(e?.reason || e?.message || String(e), 'timeout')); },
    };
    for (const m of meterDefs()) if (M.state.meters[m.id] == null) M.state.meters[m.id] = m.start ?? 0;
    W.mission = { id: def.id, phase: null, stop: () => kill(M.tok, new Stop()), pack: true };
    // (Hotel Week: a mission that goes into Room 1412 fetches the purchased room ahead, so its first shot has it)
    try { if (/"(room-1412|hotel-room)"/.test(JSON.stringify(def.steps))) importRetry(() => import('./rooms-hw.js')).then((R) => R.preloadRoom1412?.()).catch(() => {}); } catch {}
    // (a test drive's look inside: the step it is on and its log, tools/storyrun/hw-drive.mjs)
    W.mission.run = () => { const q = me(), dst = M.dest || M.walkTo || null, hd = M.holding || null;
      return { i: M.i, n: steps.length, type: steps[M.i]?.type, id: steps[M.i]?.id || null, log: M.log.slice(-12), me: [+q.x.toFixed(1), +q.z.toFixed(1)], dest: dst ? [+dst.x.toFixed(1), +dst.z.toFixed(1)] : null,
        hold: hd ? [+hd.x.toFixed(1), +hd.z.toFixed(1), hd.reach] : null, inCar: inCar(), cut: !!W.cutscene, ok: !M.tok.dead }; };
    // (jh-polish A8: its title card is due: no 'F · Get out' over the frames before it lands (the ride's module awaited,
    // the player put in the car), game.js cardUp; at most TITLE_DUE ms, so nothing stuck keeps the prompts off)
    W.titleDue = def.card !== false && !(cp && cp.from) ? performance.now() + TITLE_DUE : 0;
    juice.live = true;
    showMeters();
    // the mission timer and the countdown's end
    const timerLoop = (async () => {
      try {
        await wait(() => {
          // (the mission won and its last line being heard out: no clock runs out on it, below)
          if (!M.ending) for (const x of M.timer.tick()) {
            const o = x.opts;
            if (o.fail === 'soft') { if (o.flag) M.state.flags[flagName(o.flag)] = true; applySet(o.set); ui.help(tokens(o.why || 'Late.'), 4); sfx.play('failed', { gain: 0.18 }); }
            else throw new Fail(tokens(o.why || 'You ran out of time.'), 'time');
          }
          holdPin();
          return false;
        }, M.tok);
      }
      catch (e) { if (e instanceof Fail) M.fail(e); }
    })();
    // (a horse alongside the car, the two rides: a mission starts with the car the ride (a checkpoint with the ride it
    // was taken on), whichever he was on when the last one ended; the horse stands where he left him)
    if (W.rides?.dual) {
      W.rides.lock = null; const want = cp?.at?.ride === 'horse' ? 'horse' : 'car';
      if (W.rides.active() !== want) try { W.rides.swap(want, { hard: true }); } catch (e) { console.warn('[storyrun] ride swap', e); }
      // (the horse waiting where the mission's first mount is, saddled, before he gets there: seen as he drives up)
      const mt = want === 'car' && steps.slice(cp ? cp.i : 0).find((s) => s && s.type === 'mount' && s.at);
      if (mt) try { W.rides.put('horse', horseSpot(placeOf(mt.at))); } catch (e) { console.warn('[storyrun] horse stood', e); }
    }
    // (the mission's own ride: a world's rides sheet its vehicle names is worn by the hero's car for it (ride.js
    // wearRide); every other mission puts the hero car's own body back)
    await wearOwnRide(def);
    if (cp && cp.from) {
      // (a start at a step, Mission select or ?step=: where its `from` puts him)
      const fr = cp.from;
      // (a start that says where his car is left (places.js { at, car: [x, z, deg] }) is a place, not a from's car ref)
      if ((fr.car && !Array.isArray(fr.car)) || fr.dan) { const c = fr.car && placeOf(fr.car), q = fr.dan && placeOf(fr.dan); putAt(W, { ...(c ? { car: [c.x, c.z, c.heading ?? 0] } : {}), ...(q ? { dan: [q.x, q.z, q.heading ?? 0] } : {}) }); if (!q) putPlayer(c, fr.mode || 'car'); }
      else { const p = placeOf(fr); putPlayer(p, (typeof fr === 'object' && fr.mode) || 'walk'); }
      M.cp = snapshot(cp.i);
      // (getIn: a step from his car door, and in he gets, the door up and all: the shipped ?m1=drive's way in, the ride's)
      if (fr.getIn && W.ride?.getIn && !inCar()) { W.ride.getIn(); await wait(() => !W.ride.phase, M.tok).catch(() => {}); }
      if (fr.getIn && !inCar() && fr.car) putPlayer(placeOf(fr.car), 'car');
    } else if (cp) {
      putPlayer(cp.at, cp.at.mode);
      M.timer.timers.restore(cp.timers);
    } else {
      M.cp = { ...snapshot(0) };
      if (def.start) { const p = placeOf(def.start), mode = (typeof def.start === 'object' && def.start.mode) || (def.vehicle ? 'car' : 'walk'); mustReach(p.x, p.z, mode === 'car' ? rideRule() : 'person', { type: 'start' }, p); putPlayer(p, mode); M.cp = snapshot(0); }
    }
    // (the mission's time of day: its own, pinned (holdPin), else the world's; a world that says none is in daylight)
    let own = def.time || act?.timeline?.[def.id]?.time || null;
    // (Hotel Week: a mission that opens on its countdown is at that hour: the countdown and the clock are one)
    if (!own && hwClock) { const c0 = steps.slice(0, 4).find((s) => s && s.type === 'countdown'); const h = c0 && parseCountdown(c0.at); if (h != null) own = clockText(hwClock.unlock - h); }
    if (hwClock && cp?.clock) hwClock.restore(cp.clock);
    // (a new hour over a city already showing another, Cold Harbor's CH-6 at midnight to CH-7 at dawn: a short fade
    // through black over the change, not a cut; the first mission's hour is already the city's (game.js), no fade)
    const nextHour = cp?.pin || own || (def0.dressing ? (def0.dressing.time || 'day') : null);
    const curHour = app.lightingSystem?.activePresetId, toHour = nextHour ? (isClockTime(nextHour) ? 'clock' : (TIME_IDS[nextHour] || nextHour)) : null;
    // (a clock hour: faded only when the light really changes, the band of the hour it comes to not the city's now)
    const clockTo = toHour === 'clock' && typeof nextHour === 'string' && parseClock(nextHour);
    const bandTo = clockTo ? clockBand(clockTo.hour) : toHour, bandCur = curHour === 'clock' && hwClock ? clockBand(dayHour(hwClock.T).hour) : curHour;
    const hourFade = !!(toHour && curHour && (clockTo ? bandTo !== bandCur : toHour !== curHour) && ui?.fade);
    if (hourFade) {
      try { await ui.fade(1, HOUR_FADE[0]); } catch {}
      // (the fade is a CSS transition, started when the page next lays out: on a busy frame (a mission's start, the gate
      // handing over) it is still mostly clear when its time is up. The hour changes only once it is dark, 1.5 s at most)
      const fe = document.querySelector('.wg-fade'), t1 = performance.now();
      while (fe && +getComputedStyle(fe).opacity < 0.9 && performance.now() - t1 < 1500) await new Promise((r) => requestAnimationFrame(r));
    }
    if (cp?.pin) { if (cp.pin === 'clock' && hwClock) pinClock(); else pinTo(cp.pin); } else if (own) pinTo(own); else setTime(def0.dressing ? (def0.dressing.time || 'day') : null);
    // (the clock runs through the mission: its own rate (game minutes a real second), the world's, else a quarter;
    // the day's sky and fog; the countdown up on his phone as it starts)
    if (hwClock) { hwClock.sky = def.clock?.sky ?? def.sky ?? null; hwClock.fog = def.clock?.fog ?? null; hwClock.run(def.clock?.rate ?? def0.clock?.rate ?? 0.25); if (M.pin === 'clock') hwClock.apply(true); hwPhone?.glance(5); }
    // (Hotel Week round 2: a start at a step (?step=, Mission select) is at the hour the mission had reached there: the
    // countdown and time steps before it said again at once (their sky, fog and rate too), and with ?clock=<'D1 19:16'>
    // (a dev's and the beat camera's, tools/storyrun/hw-beats.mjs) the clock put at that hour, as a full run reaches it.
    // M01's room was shot at 08:00, the 16:40 the story sets before it skipped; M02's beats ran back to 18:00 each)
    if (hwClock && cp && cp.i > 0 && cp.from && !cp.clock) {
      for (const s of steps.slice(0, cp.i)) if (s && (s.type === 'countdown' || s.type === 'time')) { try { await hw().steps[s.type]({ ...s, blend: 0, glance: 0, wait: false }, M.tok); } catch (e) { console.warn('[storyrun] replay', s.type, e); } }
      const qc = parseClock(new URLSearchParams(location.search).get('clock') || '');
      if (qc) { hwClock.setHour(qc.hour, { day: qc.day ?? dayHour(hwClock.T).day, blend: 0 }); pinClock(); }
      if (M.pin === 'clock') hwClock.apply(true);
    }
    missionWeather(def, toHour);
    // (a story's own block on the city's street, dressed for the mission: BLOCKS, block-hw.js)
    try { await stageBlock(def); } catch (err) { console.warn('[storyrun] block', err); }
    // (s2q1: Hotel Week's own street places the mission goes to: LOTS, lots-hw.js)
    try { await stageLots(def); } catch (err) { console.warn('[storyrun] lots', err); }
    // (hwsr places-3: M14 starts, doubles back and leaves at Jake's own house: its front built at the start, porch lit)
    if (def.id === 'M14' && def.start === '@jake-house') try { const p = placeOf('@jake-house'); await stageFront({ place: '@jake-house' }, { buildOnly: true, from: { x: p.x, z: p.z } }); } catch (err) { console.warn('[storyrun] M14 house front', err); }
    // (sr ui-driving-2: Hotel Week's waiting Waymo at the kerb before the first drive, the scene cars on their lot marks)
    if (usesHw) { try { hw(); await hwTaxi?.stage?.(def, cp?.i || 0); } catch (err) { console.warn('[storyrun] hw stage', err); } }
    bridgesDown(); // (a raised river bridge is back down for a new start or a retry: bascule.js)
    if (hourFade) { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); try { await ui.fade(0, HOUR_FADE[1]); } catch {} }
    M.live = true;
    // (the title card, unless the mission's first scene draws its own: Mog City's opening ends on ACT I · BAGGED)
    if (def.card !== false && !(cp && cp.from)) {
      // (an action world, or a mission that asks: its title slammed in with a hit, action.js)
      // (the act's name over it, unless it is the title itself: Colter Land's act 1 is THE OFFER and so is its OF-1)
      const kick = act?.name && String(act.name).trim().toUpperCase() !== String(def.title || '').trim().toUpperCase() ? act.name : '';
      if (action.on || def.card === 'slam') action.slam({ kicker: kick, title: def.title }, ctx.flags.autoCard ? 1.2 : 2.4);
      else { ui.title(kick, def.title, ctx.flags.autoCard ? 1.2 : 2.6); juice.hold((ctx.flags.autoCard ? 1.2 : 2.6) * 1000 + 750); }
    }
    W.titleDue = 0; // (the card is up now and keeps the prompts off itself)
    host.tell('mission-start', { id: def.id, title: def.title });
    // (its calls on the car's screen up to its first card, their offices pooled behind its title as it starts, the loop
    // not held (CB-2's first call rings in its first step, no card before it); its card's prewarm() pools the rest)
    if (!ctx.flags.flowFast) poolFeeds(M.i);
    let i = M.i;
    while (i < steps.length) {
      const d = steps[i];
      if (d.if && !cond(d.if)) { i++; continue; }
      if (d.checkpoint && (!M.cp || M.cp.i !== i)) { M.cp = snapshot(i); try { ctx.onCheckpoint?.(def.id, M.cp); } catch {} }
      M.i = i; W.mission.phase = d.id || `${d.type}:${i}`;
      ui.step(`pack:${def.id}:${i}`);
      host.tell('progress', { mission: def.id, step: d.id || null, kind: d.type, i, n: steps.length });
      // (a set held on screen: let go before a step that leaves it)
      if (linger && (d.ref || !(STAY_TYPES.has(d.type) || stayStep(d) || linger.also?.has(d.type) || (d.type === 'cutscene' && d.set && typeof d.set === 'object')))) await endLinger(true);
      if (background(d)) { side(d, M.tok, true); if (d.after) applySet(d.after); i++; continue; }
      // (set dressing a step needs, a Mog City set piece: 'm1.park'; at once, before the step)
      if (d.dress && Object.prototype.hasOwnProperty.call(SCENES, d.dress)) { try { await SCENES[d.dress](W); } catch (e) { console.warn('[storyrun] dress', d.dress, e); } }
      const st = tokOf(M.tok);
      // (a step with nothing to go and do, a call after a drive, a wait, a line, a choice: the last step's objective, done
      // now ('Take the van to Murray Hill Grammar' under the headmaster's call), comes down; its own objective if it has one)
      if (QUIET_STEPS.has(d.type) && !d.ref) ui.objective(d.objective ? parts(d.objective) : null);
      // (the step's help lines, Mog City's tips: [secs in, text, 'car' | 'person' only])
      for (const h of Array.isArray(d.help) ? d.help : []) if (Array.isArray(h)) delay(h[0] || 0, st).then(() => ui.help(parts(String(h[1] || '')), h[3] || 7, h[2] ? { mode: h[2] } : {})).catch(() => {});
      for (const x of d.during || []) side(x, st);
      // (hwsr ui-driving-3: a step with chip: false hides the launch countdown's chip while it runs (N7's zero, whose own
      // captions count 00:00:03, 02, 01: the chip's figure would disagree with them))
      if (typeof document !== 'undefined') document.body.classList.toggle('hw-nochip', d.chip === false);
      if (IDLE_STEPS.has(d.type) && !d.ref) idleNudge(d, st);
      for (const k of ['trigger', 'comfort', 'patrol', 'stealth']) for (const x of [].concat(d[k] || [])) side({ at: 0, ...x, type: k }, st);
      let r;
      // (the step's own moment as it starts, action.js: its sting, shake, slow motion, and its camera while it runs)
      let undoFx = null; try { undoFx = action.stepFx(d); } catch (e) { console.warn('[storyrun] action', e); }
      W.score?.fire(d);
      // (C3.2, the owner: "BLACK SCREEN for a while just before the public hearing": a set (a room of its own) was built and
      // compiled only once its scene began, ~6 s held behind the dip to black. In a paced world the next scene's set is built
      // while the drive, the time cut or the walk before it runs (no other set or call between), so the dip is only the fade)
      if (W.pack?.def?.voice?.pace && /^(ridealong|robotaxi|drive|ride|time|npc|search|place|walk|favor|say)$/.test(d.type) && !setRun?.active) {
        const sts = M.def.steps || [];
        for (let j = M.i + 1; j < Math.min(sts.length, M.i + 6); j++) { const n = sts[j];
          if (n?.type === 'cutscene' && n.set && typeof n.set === 'object') { if (!SET_AHEAD.has(n.set)) { SET_AHEAD.add(n.set); setsOf().prepare({ cut: n.set }, { prime: true, hold: false }).then(() => M?.log.push(['set-ahead', n.id || null])).catch((e) => console.warn('[storyrun] set ahead', e)); } break; }
          if (n?.type === 'cutscene' || n?.type === 'call' || n?.type === 'set' || n?.type === 'vcall' || n?.type === 'explore') break; }
      }
      // (a horse alongside the car: in the ride the step wants first, rideFor)
      const run = W.rides?.dual ? (async () => { await rideFor(d, st); return d.ref && partOf(d.ref) && d.type !== 'call' ? runPart(d.ref, d, st) : STEPS[d.type](d, st); })()
        : d.ref && partOf(d.ref) && d.type !== 'call' ? runPart(d.ref, d, st) : STEPS[d.type](d, st);
      try { r = (await Promise.race([run, wait(() => M.gotoNow || M.endNow, st).then(() => ({}))])) || {}; }
      finally {
        try { undoFx?.(); } catch {}
        kill(st, new Stop());
        for (const s of [...M.sides]) if (s.tok.parent === st || (s.until && steps[i + 1]?.id === s.until)) kill(s.tok, new Stop());
      }
      if (deadOf(M.tok)) throw deadOf(M.tok).err || new Stop();
      M.fresh = false;
      if (d.after) applySet(d.after);
      // (a video call's own `end` ('leave' | 'drop': how the call ends) is not the mission's: Mission 01's leadership call
      // ended the mission with it, 30 Nov)
      if (M.endNow || r.end || (d.end && !(d.type === 'vcall' && typeof d.end === 'string'))) break;
      const to = M.gotoNow || r.goto || d.goto; M.gotoNow = null;
      const j = to ? find(to) : -1;
      if (to && j < 0) console.warn('[storyrun] no step', to);
      i = j >= 0 ? j : i + 1;
    }
    // (a live video call still talking (vcall live, beside the steps): heard out to its last line before the mission
    // ends, 3 minutes at most: WW-6's a6 is its last step)
    { const t0 = now(), live = () => [...M.sides].some((x) => x.def.type === 'vcall' && x.def.live && !deadOf(x.tok)); if (live()) await wait(() => !live() || now() - t0 > 180000, M.tok).catch(() => {}); }
    // (its last line heard out before MISSION PASSED, PASS_HOLD s at most: subs.js lineBusy)
    M.ending = true;
    { const t0 = now(); await wait(() => !lineBusy(saying, W.voice?.left?.() || 0) || now() - t0 > PASS_HOLD * 1000, M.tok).catch(() => {}); }
    if (deadOf(M.tok)) throw deadOf(M.tok).err || new Stop();
    kill(M.tok, new Stop()); await timerLoop;
    applySet(def.reward);
    // (the card's counts from Mog City's own phases it played: their Suits down, takedowns, rigs, hits)
    const ps = M.partStats;
    if (ps) { M.stats.ko += ps.ko || 0; M.stats.hits += ps.hits || 0; for (const k of ['quiet', 'smashed', 'lookouts']) if (ps[k] != null) M.stats[k] = ps[k]; }
    // (its DAMAGE: what the car took on this attempt and the hits on foot; whole: played from its start, so its time
    // is the mission's (a checkpoint's retry, a Continue or a skip starts the clock late: no medal, rules.js medalOf))
    const parts = { car: Math.max(0, (+W.crash?.damage?.taken || 0) - M.dmg0), hits: M.stats.hits };
    const damage = damageOf(parts);
    return { secs: (now() - M.t0) / 1000, stats: M.stats, damage, parts, whole: M.whole };
  }

  // a mission, with Mog City's fail screen: Retry (from its checkpoint), Quit, and Skip after three fails
  // (resume: a checkpoint saved in an earlier session (index.js Continue), its snapshot as attempt() took it)
  async function play(def, { act = null, from = null, resume = null } = {}) {
    // (the mission's sites, the places it asks for by what they are: picked once, here at its start, and kept: places.js)
    places.prepare?.(def);
    let cp = resume && Number.isInteger(resume.i) && resume.i > 0 && resume.i < def.steps.length && resume.at ? resume : null, fails = 0;
    // (?step=<id>: from that step, where its `from` puts him; a dev and Mission select start)
    if (from) { const i = def.steps.findIndex((s) => s.id === from); if (i >= 0) cp = { i, from: placeLike(def.steps[i].from) ? def.steps[i].from : def.start, state: { meters: { ...ctx.save.meters }, flags: { ...ctx.save.flags }, forks: {} }, timers: [] }; }
    const reg = registry(W).register({
      id: 'pack:' + def.id, title: def.title, act: act?.name || '',
      checkpoints: [{ id: 'start', label: 'Start' }, ...def.steps.map((s, i) => [s, i]).filter(([s]) => s.checkpoint).map(([s, i]) => ({ id: 'cp' + i, label: s.id || s.type }))],
      active: () => !!M && M.def === def && !M.tok.dead,
      at: () => (M?.cp && M.cp.i > 0 ? 'cp' + M.cp.i : 'start'),
      restart: (id) => { restartTo = id; kill(M.tok, new Stop()); },
    });
    let restartTo = null;
    try {
      for (;;) {
        try {
          const r = await attempt(def, cp, act);
          tidy();
          return { how: 'pass', secs: r.secs, stats: r.stats, damage: r.damage, parts: r.parts, whole: r.whole, state: M.state, log: M.log };
        } catch (e) {
          // (the attempt is over: its token killed, as a pass kills it. A step that throws its Fail (a pursuit's 'They
          // caught you') left it alive, and that attempt's timer loop ran on for good, ticking and pinning whatever
          // mission came after: after PT-14's retry it held PT-15's midnight over the story's free roam)
          const at = M; kill(at.tok, e instanceof Fail ? e : new Stop()); tidy();
          // (a retry, a restart or the pause menu's checkpoint: the mission's calls said again on the steps it replays
          // (calls.js forget), never started past their lines as if heard: the polish list B7, 21 Nov)
          try { W.calls?.forget?.(`pack:${def.id}:`); } catch {}
          if (restartTo) { cp = restartTo === 'start' ? null : at.cp; restartTo = null; continue; }
          if (!(e instanceof Fail)) { if (!(e instanceof Stop)) console.error('[storyrun]', def.id, e); return { how: 'quit' }; }
          fails++;
          const step = def.steps[at.i];
          host.tell('mission-fail', { id: def.id, why: e.reason, step: step?.id || null, kind: step?.type || null, ...(e.reach ? { reach: e.reach } : {}) });
          if (!e.sounded) sfx.play('failed');
          // (a spot a player cannot reach is the story's to fix, never the drive's to retry: reach.js)
          if (ctx.flags.autopilot && (ctx.flags.failStop || fails >= 3 || e.kind === 'timeout' || e.kind === 'place' || e.kind === 'reach')) return { how: 'fail', why: e.reason, ...(e.reach ? { reach: e.reach } : {}) };
          // (after a checkpoint, RETRY from it and RESTART from the mission's start, both offered (retryChoices); before
          // one, RETRY from the start. SS-5's only retry replayed 5 min to get back to its chase: the RC playtest, P3)
          const rc = retryChoices(at.cp);
          const pick = ctx.flags.autoRetry ? (await new Promise((r) => setTimeout(r, 1200)), 'retry') : await ui.failed(e.reason, { skip: fails >= 3 || e.kind === 'place', ...(e.kind === 'place' ? { skipLabel: 'Skip: this part' } : {}), tip: e.tip || TIPS[e.kind === 'time' && car.noBoost ? 'timeSlow' : e.kind] || null, ...rc });
          if (pick === 'quit') return { how: 'quit' };
          if (pick === 'restart') { cp = null; host.tell('mission-restart', { id: def.id }); continue; }
          // (a start place that failed fails before step 0 runs (M.live is set only after it): Skip then plays step 0, never
          // past it. A step that failed mid-mission: the next one. Either way from where the hero stands now, the story's
          // flags and meters as the steps before it left them (the last checkpoint's own spot and state would put him
          // back there and undo them), and never a direct start's `from` again (its place is the one that failed). Its
          // timers stay the checkpoint's: a timer that ran out is never restored to fail him again)
          if (pick === 'skip') {
            const next = Math.min(def.steps.length, at.live ? (at.i || 0) + 1 : (at.i || 0));
            const { from: _from, ...base } = at.cp || {};
            let here = null;
            try { const e = cm.getActiveEntity(); here = { x: e.position.x, z: e.position.z, heading: e.heading, mode: inCar() ? 'car' : 'walk' }; } catch {}
            cp = { ...base, i: next, state: JSON.parse(JSON.stringify(at.state)), stats: { ...at.stats }, timers: base.timers || [], ...(here ? { at: here } : {}) };
            if (!cp.at) cp = null; // (nowhere to put him: the mission from its start)
            continue;
          }
          cp = at.cp && at.cp.i > 0 ? at.cp : null;
        }
      }
    } finally { registry(W).unregister?.(reg.id); }
  }
  // the key light lent to the key art's hero shot (index.js heroShot): placed where it says, at its strength and reach,
  // or back to off (null). Its position, strength and reach are uniforms: nothing is rebuilt
  const lamp = (at, intensity = 0, reach = 4.5) => {
    if (!at) { keyOff(); keyL.distance = 4.5; return; }
    keyL.position.set(at[0], at[1], at[2]); keyL.intensity = intensity; keyL.distance = reach;
  };
  // the test drive's autopilot could only finish this step by cheating (through a wall, from inside a building): the
  // mission fails as unreachable, naming the step's place where a reach check named it (autopilot.js)
  function unreachable(info = {}) {
    if (!M || M.tok.dead) return;
    const d = M.def.steps[M.i];
    // (the place the step names, where no reach check named it: its at, to or arena)
    const ref = d && [].concat(d.at ?? d.to ?? d.arena ?? [])[0];
    const at = M.reachAt && M.reachAt.step === M.i ? M.reachAt : ref && !ref.rel ? (() => { try { return refInfo(ref, places.at(ref)); } catch { return {}; } })() : {};
    const full = { mission: M.def.id, step: M.i, type: d?.type || null, ...(d?.label ? { label: d.label } : {}), ...at, ...info };
    kill(M.tok, new Fail(reachReason(full), 'reach', { reach: full }));
  }
  return { play, opening, get M() { return M; }, get sets() { return setRun; }, tidy: () => M && tidy(), say, putPlayer, placeOf, goTo, lamp, showMeters, streetAct, reach, unreachable };
}
