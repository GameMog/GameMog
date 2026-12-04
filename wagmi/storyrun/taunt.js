// Mog City story runner: the women's TAUNT CALL (a pack's `taunt` step; Goonstown Act II, OWNER AMENDMENTS 2: "every move
// is a test with a rule and a timer, announced by a phone call from Dana's own phone"). Built on the video call's feed
// (vcall.js feed: an office of its own, the face on its webcam, eye contact with the lens):
//   1. it RINGS as a FaceTime from "Dana" (her phone: the caller card and the picture's name tag say Dana), and is taken
//      (the story's call: Jake never lets Dana's number ring out)
//   2. a white three-hole balaclava FILLS the screen (Whiteout, Rocky or Stitch: the cast's own masks, never off), the
//      women's lines, then WHITEOUT READS THE RULE aloud (her tell: she reads every sign) and the TIMER starts: the HUD's
//      stopwatch and its seconds (act2-hud.js), its end a flag, never a fail (fail-forward)
//   3. DANA gets ONE line, her hidden clue in it, heard with the mask still on the screen (never a face: Dana off its frame,
//      seated, unharmed; ACT2-STAGING-NOTES section 2 rule 4)
//   4. under it all, faint, the CLUE LAYERS (clue-audio.js, per the step's `clues`): the Clift's elevator chime, the lobby
//      piano's one wrong note, Ocampo's voice in a corridor
// No subtitles by default (body.a2-nosubs hides them unless the player turned them on: body.wg-subs). Jake on a call wears
// his white earbuds, no phone in his hand (the world's heroEarbuds: runner.js STEPS.call's own rule).
//   step: act2-rules.js normTaunt;  runTaunt(R, d, t) -> { rule, timer, clues, script }
import { normTaunt, tauntScript, WOMEN, WOMEN_KIT } from './act2-rules.js';
import { act2Hud } from './act2-hud.js';
import { clueAudio } from './clue-audio.js';

export async function runTaunt(R, d0, t) {
  const d = normTaunt(d0);
  const { W, ui, sfx } = R;
  const script = tauntScript(d);
  const st = W.act2 = { ...(W.act2 || {}), taunt: { id: d.id || null, state: 'ring', face: null, script: script.map((l) => [l.part, l.who]), lines: 0, clues: [], from: d.from } };
  installCss();
  const from = R.castName(d.from) || d.from;
  const video = { office: d.office || 'hideout', light: d.light || 'night' };
  const vc = R.vcall?.();
  // (both faces' rooms built while it rings: the woman's and Dana's, the same room)
  const faces = [...new Set(script.map((l) => R.castName(l.feed) || l.feed))];
  const feedId = (f) => { const i = faces.indexOf(f); return i === 0 ? 'vfeed' : i > 0 ? `vfeed${i + 1}` : 'vfeed9'; };
  try { for (const f of faces) vc?.prefetch?.(video, f, feedId(f)); } catch {}
  // 1. the ring: a FaceTime from Dana
  await R.delay(0.2, t);
  try { sfx.play('ring', { gain: 0.16, times: 2 }); } catch {}
  ui.caller(from, R.colorOf?.(from) || '#D98E04', 'FaceTime');
  await R.delay(Math.max(1.2, Math.min(4, d.ring || 2.5)), t);
  ui.caller(from, R.colorOf?.(from) || '#D98E04', 'FaceTime · on call');
  // (the lead, 4 Dec: a cinematic takeover, not the corner widget. First a beat on Jake (his white earbuds, no phone in
  // hand), then the FaceTime over most of the screen in a phone's frame, the city dimmed round it, a handheld wobble and a
  // video call's grain on the picture; at the wheel it stays big for its first seconds, then goes to the corner)
  if (d.big !== false && !d.overSet) { document.body.classList.add('a2-takeover'); await jakeBeat(R, t).catch((e) => { if (e && e.name === 'Fail') throw e; }); }
  st.taunt.state = 'talk'; st.taunt.t0 = performance.now();
  const hadNoSubs = document.body.classList.contains('a2-nosubs');
  document.body.classList.add('a2-nosubs');
  const bigSecs = d.bigSecs ?? 5;
  const driving = () => !!R.inCar?.() && Math.abs(W.car?.speed || 0) > 1.5;
  const bigRect = d.big === false ? null : () => {
    if (st.taunt.state !== 'talk') return null;
    if (driving() && (performance.now() - st.taunt.t0) / 1000 > bigSecs) { document.body.classList.remove('a2-takeover'); return null; }
    document.body.classList.add('a2-takeover');
    const H = Math.round(innerHeight * (innerWidth < innerHeight ? 0.66 : 0.76)), Wd = Math.round(Math.min(innerWidth * 0.86, H * 0.54));
    const k = performance.now() / 1000, wx = Math.sin(k * 1.7) * 3 + Math.sin(k * 4.3) * 1.2, wy = Math.cos(k * 1.3) * 2.4 + Math.sin(k * 5.1) * 0.8;
    return [Math.round((innerWidth - Wd) / 2 + wx), Math.round((innerHeight - H) / 2 + wy - (innerWidth < innerHeight ? 10 : 0)), Wd, H];
  };
  // (on foot: his white earbuds, no phone in hand)
  const heroFig = () => { const b = W.dan?.body; if (!b) return null; return b.isObject3D ? (b.__fig ||= { root: b }) : b; };
  const onFoot = !R.inCar?.();
  if (onFoot) try { W.wardrobe?.wear?.(heroFig(), 'earbuds-call', true); } catch {}
  // 4. the clue layers, timed from the answer
  const C = clueAudio(W), timers = [];
  // (THE BEAT in 1412, act2.js: the elevator's chime through the phone, then through the wall, at d.wall.at s)
  if (d.wall) timers.push(setTimeout(() => { if (st.taunt.state !== 'talk') return; C.wallChime(); st.taunt.wall = +(performance.now() / 1000).toFixed(2); st.taunt.clues.push(['chime', 'phone+wall']); try { d.wall.on?.(); } catch {} }, (d.wall.at || 2) * 1000));
  // (never under Dana's own words: a layer due while she talks waits until she has finished, ACT2-STAGING-NOTES 2 rule 3)
  const layer = (c) => { if (st.taunt.state !== 'talk') return; if (st.taunt.dana) { timers.push(setTimeout(() => layer(c), 600)); return; } const len = C.play(c.kind, { gain: c.gain, via: 'phone' }); st.taunt.clues.push([c.kind, +c.gain.toFixed(3), len != null, +((performance.now() - st.taunt.t0) / 1000).toFixed(2)]); };
  for (const c of d.wall ? [] : d.clues) timers.push(setTimeout(() => layer(c), c.at * 1000));
  // 2-3. the lines, each on its face's feed: the feed of the face talking is live, the other let go
  let cur = null, ended = false;
  const noMask = new Set();
  const faceOf = (f) => (noMask.has(f) ? (R.castName('Whiteout') || 'Whiteout') : f);
  const feedFor = (face, id) => vc?.feed(video, face, () => !ended && cur === face, R.tokOf ? R.tokOf(R.M()?.tok) : t, id, () => true, { cardOff: true, label: from, overSet: !!d.overSet, big: d.overSet ? null : bigRect, onFig: (fig) => { if (!masked(W, fig, face)) { noMask.add(face); if (cur === face) { const wf = faceOf(face); cur = wf; st.taunt.face = wf; pend.push(feedFor(wf, feedId(wf))); } } } }).catch((e) => console.warn('[taunt] feed', e));
  const pend = [];
  let timer = null;
  try {
    for (const l of script) {
      const face = faceOf(R.castName(l.feed) || l.feed);
      if (face !== cur) { cur = face; st.taunt.face = face; pend.push(feedFor(face, feedId(face))); await R.delay(cur && st.taunt.lines ? 0.35 : 0.6, t); }
      if (l.part === 'rule' && l.secs) {
        // (the rule read aloud: the clock starts as she reads it)
        timer = { secs: l.secs, label: d.rule.label || null, flag: d.rule.flag || `taunt_${d.id || 'rule'}_late`, t0: performance.now() };
        W.act2.timer = timer;
        act2Hud(W).timer(l.secs, { onEnd: () => { timer.out = true; try { const ms = R.M()?.state; if (ms) { ms.flags = ms.flags || {}; ms.flags[timer.flag] = true; } } catch {} const tl = (d.rule.timeout || [])[Math.floor(Math.random() * (d.rule.timeout || []).length)]; if (tl) R.sayLine(R.castName(tl.who) || tl.who, tl.text, R.M()?.tok, { phone: true }).catch(() => {}); } });
      }
      devTag(l);
      st.taunt.dana = l.part === 'dana'; if (st.taunt.dana) st.taunt.danaAt = +((performance.now() - st.taunt.t0) / 1000).toFixed(2);
      await R.sayLine(R.castName(l.who) || l.who, l.text, t, { phone: 'video' });
      if (st.taunt.dana) st.taunt.danaEnd = +((performance.now() - st.taunt.t0) / 1000).toFixed(2);
      st.taunt.dana = false; st.taunt.lines++;
      await R.delay(l.part === 'dana' ? 0.5 : 0.25, t);
    }
  } finally {
    ended = true; st.taunt.state = 'done';
    for (const x of timers) clearTimeout(x);
    ui.caller(null); try { sfx.play('hangup', { gain: 0.12 }); } catch {}
    if (onFoot) try { W.wardrobe?.wear?.(heroFig(), 'earbuds-call', false); } catch {}
    document.body.classList.remove('a2-takeover'); if (!hadNoSubs) document.body.classList.remove('a2-nosubs');
  }
  await Promise.race([Promise.all(pend), new Promise((r) => setTimeout(r, 1500))]);
  if (d.set) try { R.applySet(d.set); } catch {}
  return { rule: d.rule?.text || null, timer, clues: st.taunt.clues, script: st.taunt.script };
}

// (the beat on Jake as the call connects: a close lens on his face through the side window, 1.3 s: in the car the driver's
// seat's head, on foot his own head; the earbuds are the world's call rule (heroEarbuds))
async function jakeBeat(R, t) {
  const { W } = R, c = W.car;
  let head, side;
  if (R.inCar?.() && c) { const h = c.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h); head = [c.position.x + lx * 0.38 - fx * 0.15, (c.position.y || 0) + 1.12, c.position.z + lz * 0.38 - fz * 0.15]; side = [lx, lz, fx, fz]; }
  else { const p = W.person?.position, h = W.person?.heading ?? 0; if (!p) return; head = [p.x, (p.y || 0) + 1.62, p.z]; side = [Math.sin(h), Math.cos(h), Math.sin(h), Math.cos(h)]; }
  const [ox, oz, fx, fz] = side, inCar = !!R.inCar?.();
  const cam = inCar ? [head[0] + ox * 1.35 + fx * 0.75, head[1] + 0.06, head[2] + oz * 1.35 + fz * 0.75] : [head[0] + ox * 1.1, head[1] + 0.02, head[2] + oz * 1.1];
  W.act2.taunt.beat = 'jake';
  await R.shots([{ id: 'taunt-jake', dur: 1.3, cam, look: head, to: [cam[0] - (cam[0] - head[0]) * 0.12, cam[1], cam[2] - (cam[2] - head[2]) * 0.12], fov: 30 }], t);
  W.act2.taunt.beat = null;
}
// (the women stay masked on every call (OWNER AMENDMENTS 1): their white three-hole balaclava and gloves put on the call's
// figure whatever its office's pool built it with)
// (a body whose mask cannot be built is never shown unmasked: hidden, and the call's picture goes to Whiteout's -> false.
// The owner, 4 Dec: the mask on the calls is the one Whiteout's body wears (smooth white, defined eye holes, the dark mouth
// hole, the black glossy suit); a MakeHuman head (Rocky's w2 body: mh-head) wears it as a rounder bald mannequin head,
// "not as good": such a body is not shown on a call either, the picture is Whiteout's (the voice stays the speaker's))
function masked(W, fig, who) {
  if (!WOMEN.includes(who) || !fig) return true;
  let mh = false; fig.root.traverse((o) => { if (o.isMesh && o.name === 'mh-head') mh = true; });
  if (mh && who !== 'Whiteout') { fig.root.visible = false; (W.act2.maskless ||= []).push(who + ':mh'); return false; }
  for (const k of WOMEN_KIT) try { W.wardrobe?.wear?.(fig, k, true); } catch {}
  if (fig.wardrobe && !fig.wardrobe['balaclava-knit-white']) { fig.root.visible = false; (W.act2.maskless ||= []).push(who); return false; }
  return true;
}
const DEVLINES = /[?&]devlines=1\b/.test(globalThis.location?.search || '');
function devTag(l) {
  if (!DEVLINES || !l) return;
  let el = document.getElementById('rampage-devline'); if (!el) { el = document.createElement('div'); el.id = 'rampage-devline'; Object.assign(el.style, { position: 'fixed', left: '12px', bottom: '12px', zIndex: 70, font: "600 11px system-ui, sans-serif", color: '#FFD27A', background: 'rgba(0,0,0,.6)', padding: '3px 7px', borderRadius: '4px', pointerEvents: 'none', maxWidth: '40vw', transition: 'opacity .3s' }); document.body.appendChild(el); }
  el.textContent = `DEV · ${l.who}: ${l.text}`; el.style.opacity = '1'; clearTimeout(devTag.t); devTag.t = setTimeout(() => { el.style.opacity = '0'; }, 3500);
}
function installCss() {
  if (document.getElementById('a2-css')) return;
  const st = document.createElement('style'); st.id = 'a2-css';
  // (no subtitles by default: hidden unless the player turned them on, Pause > Settings: body.wg-subs)
  st.textContent = 'body.a2-nosubs:not(.wg-subs) #wg .wg-sub { visibility: hidden !important; }'
    // (the takeover: the phone's frame round the picture, the city dimmed outside it (a shadow that fills the screen), the
    // call's grain and scanlines over it; the HUD's corners out of its way)
    + ' #wg .wg-vfeed.a2-big { border-radius: 28px; box-shadow: 0 0 0 9px #0B0C0F, 0 0 0 10px #2A2D33, 0 18px 50px rgba(0,0,0,.6), 0 0 0 200vmax rgba(4,5,8,.55) !important; transition: opacity .35s; z-index: 30; overflow: hidden; }'
    + ' #wg .wg-vfeed.a2-big::before { content: ""; position: absolute; top: -2px; left: 50%; width: 32%; height: 18px; margin-left: -16%; border-radius: 0 0 12px 12px; background: #0B0C0F; z-index: 2; }'
    + ' #wg .wg-vfeed.a2-big::after { content: ""; position: absolute; inset: 0; border-radius: 26px; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, rgba(0,0,0,.05) 1px 3px), radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.38) 100%); mix-blend-mode: overlay; animation: a2grain .18s steps(2) infinite; }'
    + ' @keyframes a2grain { 0% { transform: translate(0,0); } 50% { transform: translate(-1px,1px); } 100% { transform: translate(1px,0); } }'
    + ' #wg .wg-vfeed.a2-big .nm { left: 50%; top: 26px; bottom: auto; transform: translateX(-50%); font-size: 18px; padding: 5px 12px 6px; }'
    + ' body.a2-takeover #wg .wg-caller, body.a2-takeover .wg-fold { opacity: 0 !important; }';
  document.head.appendChild(st);
}
