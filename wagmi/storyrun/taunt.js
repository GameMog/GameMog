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
import * as THREE from 'three/webgpu';
import { normTaunt, tauntScript, WOMEN, womenKit, DANA_TIMED, danaTimedPlan } from './act2-rules.js';
import { act2Hud } from './act2-hud.js';
import { clueAudio } from './clue-audio.js';

export async function runTaunt(R, d0, t) {
  const d = normTaunt(d0);
  const { W, ui, sfx } = R;
  const script = tauntScript(d);
  const st = W.act2 = { ...(W.act2 || {}), taunt: { id: d.id || null, state: 'ring', face: null, script: script.map((l) => [l.part, l.who]), lines: 0, clues: [], from: d.from } };
  installCss();
  const from = R.castName(d.from) || d.from;
  // (Dana's tea cup in both hands on her tile (vcall.js feedDef's per-person extras))
  const video = { office: d.office || 'hideout', light: d.light || 'night', people: { [R.castName('Dana') || 'Dana']: { prop: d.danaProp === false ? undefined : d.danaProp || 'teacup' } } };
  const vc = R.vcall?.();
  // (THE THREE-WAY (M07.polk): two tiles up together for the whole call, each from its own place: Whiteout's from inside
  // the Kastell ('car'), Dana's from 1413 ('hideout'); d.threeWay = { tiles: [who, who], offices: { who: office } })
  const TW = d.threeWay && Array.isArray(d.threeWay.tiles) && d.threeWay.tiles.length === 2 ? { tiles: d.threeWay.tiles.map((w) => R.castName(w) || w), offices: d.threeWay.offices || {} } : null;
  const videoOf = (face) => { const o = TW?.offices?.[face] || TW?.offices?.[Object.keys(TW?.offices || {}).find((k) => (R.castName(k) || k) === face)]; return o ? { ...video, office: o } : video; };
  // (both faces' rooms built while it rings: the woman's and Dana's, the same room)
  const faces = [...new Set([...(TW ? TW.tiles : []), ...script.map((l) => R.castName(l.feed) || l.feed)])];
  const feedId = (f) => { const i = faces.indexOf(f); return i === 0 ? 'vfeed' : i > 0 ? `vfeed${i + 1}` : 'vfeed9'; };
  try { for (const f of faces) vc?.prefetch?.(videoOf(f), f, feedId(f)); } catch {}
  // (M09.puzzle's Dana-timed chime: where her pause and her line fall in the script, act2-rules.js danaTimedPlan)
  const DT = d.danaTimed ? danaTimedPlan(script) : null, DTO = { ...DANA_TIMED, ...(typeof d.danaTimed === 'object' ? d.danaTimed : {}) };
  const danaName = R.castName('Dana') || 'Dana';
  if (DT) { st.taunt.timed = { cue: DT.cue, dana: DT.dana }; for (const i of DT.off) script[i] = { ...script[i], feed: danaName, off: true }; }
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
  // (a Dana-timed call keeps its chime for her gap: no faint one before it)
  for (const c of d.wall ? [] : DT ? d.clues.filter((c) => c.kind !== 'chime') : d.clues) timers.push(setTimeout(() => layer(c), c.at * 1000));
  // 2-3. the lines, each on its face's feed: the feed of the face talking is live, the other let go
  let cur = null, ended = false;
  const noMask = new Set();
  const faceOf = (f) => (noMask.has(f) ? (R.castName('Whiteout') || 'Whiteout') : f);
  const undo = []; let danaFig = null;
  // (the three-way's two tiles: the big phone's picture split, the woman's on top, Dana's under it; small and stacked in the
  // corner once it has gone small at the wheel)
  const twRect = (k) => () => {
    const B = bigRect ? bigRect() : null;
    if (B) { const [x, y, w, h] = B, g = 6, hh = Math.round((h - g) / 2); return k === 0 ? [x, y, w, hh] : [x, y + hh + g, w, h - hh - g]; }
    if (st.taunt.state !== 'talk') return null;
    const touch = document.body.classList.contains('touch-enabled'), w = Math.round(Math.min(touch ? 160 : 240, innerWidth * 0.26)), h = Math.round(w * 0.62), x = innerWidth - w - (touch ? 10 : 18), y0 = touch ? 70 : 86;
    return [x, y0 + k * (h + 6), w, h];
  };
  // (the dev record of each picture's way up: when it was asked for (st.taunt.asked) and when it was first on the screen
  // (st.taunt.shown [face, s into the call, s after it was asked]): the 'Dana tile late' check)
  const feedFor = (face, id, k = -1) => ((st.taunt.asked ||= {})[face] = performance.now(), vc?.feed(videoOf(face), face, () => !ended && (TW ? TW.tiles.includes(face) : cur === face), R.tokOf ? R.tokOf(R.M()?.tok) : t, id, () => true, { cardOff: true, label: from, overSet: !!d.overSet, big: d.overSet ? null : TW ? twRect(k) : bigRect, ...(TW ? { slot: k === 0 ? null : 'feed2', cls: k === 0 ? 'a2-tw a2-top' : 'a2-tw a2-bot' } : {}), onShown: () => { const sh = (st.taunt.shown ||= []); if (sh.length < 24) sh.push([face, +((performance.now() - (st.taunt.t0 || performance.now())) / 1000).toFixed(2), +(((performance.now() - (st.taunt.asked?.[face] ?? performance.now())) / 1000)).toFixed(2)]); }, onFig: (fig) => { if (face === danaName) { danaFig = fig; const u = danaOnCall(W, fig); if (u) undo.push(u); return; } if (!masked(W, fig, face)) { noMask.add(face); if (cur === face) { const wf = faceOf(face); cur = wf; st.taunt.face = wf; pend.push(feedFor(wf, feedId(wf))); } } } }).catch((e) => console.warn('[taunt] feed', e)));
  const pend = [];
  let timer = null;
  try {
    if (TW) { TW.tiles.forEach((f, k) => pend.push(feedFor(f, feedId(f), k))); st.taunt.threeWay = [...TW.tiles]; cur = TW.tiles[0]; st.taunt.face = cur; await R.delay(0.6, t); }
    for (let li = 0; li < script.length; li++) {
      const l = script[li];
      const face = faceOf(R.castName(l.feed) || l.feed);
      if (!TW && face !== cur) { cur = face; st.taunt.face = face; pend.push(feedFor(face, feedId(face))); await R.delay(cur && st.taunt.lines ? 0.35 : 0.6, t); }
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
      // (Dana-timed: after the line that hands it to her, her picture, and she makes them wait: her eyes past the lens to the
      // door, the elevator's hum climbing under the silence)
      if (DT && li === DT.cue) {
        cur = danaName; st.taunt.face = danaName; pend.push(feedFor(danaName, feedId(danaName)));
        await R.delay(0.35, t);
        const look0 = danaFig?.face?.look, door = new THREE.Vector3();
        if (danaFig?.face) { const h = danaFig.heading ?? danaFig.root.rotation.y, hp = danaFig.head(new THREE.Vector3()); door.set(hp.x + Math.sin(h) * 1.6 + Math.cos(h) * 1.1, hp.y + 0.05, hp.z + Math.cos(h) * 1.6 - Math.sin(h) * 1.1); danaFig.face.look = door; danaFig.gazeAlways = false; }
        C.play('hum', { gain: DTO.hum, via: 'phone', len: DTO.humLen }); st.taunt.hum = +((performance.now() - st.taunt.t0) / 1000).toFixed(2);
        await R.delay(DTO.pause, t);
        if (danaFig?.face) { danaFig.face.look = look0; danaFig.gazeAlways = true; }
        st.taunt.pause = +((performance.now() - st.taunt.t0) / 1000 - st.taunt.hum).toFixed(2);
        continue;
      }
      // (...and after "...I'm counting", the chime, clean, in the gap she left: nothing said over it)
      if (DT && li === DT.dana) {
        // (scheduled off her clip's END (the lead: M09.puzzle.5 is 4.25 s with short gaps in it): her voice finished playing,
        // not only its known length waited, then `after` s, so the chime is never inside the clip)
        { const t0 = performance.now(); while ((W.voice?.left?.() || 0) > 0.03 && performance.now() - t0 < 3000) await R.delay(0.03, t); }
        st.taunt.danaEnd = +((performance.now() - st.taunt.t0) / 1000).toFixed(2); st.taunt.danaClip = +(W.voice?.dur?.(R.castName(l.who) || l.who, l.text) || 0).toFixed(2);
        await R.delay(DTO.after, t);
        C.play('chime', { gain: DTO.gain, via: 'phone' }); st.taunt.cleanChime = { at: +((performance.now() - st.taunt.t0) / 1000).toFixed(2), afterDana: +((performance.now() - st.taunt.t0) / 1000 - st.taunt.danaEnd).toFixed(2) }; st.taunt.clues.push(['chime', DTO.gain, true, st.taunt.cleanChime.at, 'clean']);
        await R.delay(DTO.gap, t);
        continue;
      }
      await R.delay(l.part === 'dana' ? 0.5 : 0.25, t);
    }
    // (the call's tail, before it hangs up: the wall beat's line said over it, the picture going dark on it, act2.js)
    if (typeof d.tail === 'function') await d.tail({ dark: () => darkFeeds(true) });
  } finally {
    ended = true; st.taunt.state = 'done';
    for (const u of undo) try { u(); } catch {}
    for (const x of timers) clearTimeout(x);
    ui.caller(null); try { sfx.play('hangup', { gain: 0.12 }); } catch {}
    if (onFoot) try { W.wardrobe?.wear?.(heroFig(), 'earbuds-call', false); } catch {}
    document.body.classList.remove('a2-takeover'); if (!hadNoSubs) document.body.classList.remove('a2-nosubs');
  }
  await Promise.race([Promise.all(pend), new Promise((r) => setTimeout(r, 1500))]);
  darkFeeds(false);
  if (d.set) try { R.applySet(d.set); } catch {}
  // (M09.puzzle: the PLAYER-ONLY CUTAWAY inside 1413 once the call is over (Jake never sees it): act2.js runCutaway)
  if (d.cutaway) try { const { runCutaway } = await import('./act2.js'); await runCutaway(R, d.cutaway, t); } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[taunt] cutaway', e); }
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
// (the women stay hidden on every call (OWNER AMENDMENTS 1; the owner's model reference, 4 Dec): the white face paint, the
// black knit beanie, the gloves and her own cut of black leather (act2-rules.js womenKit), put on the call's figure whatever
// its office's pool built it with; a paint on the skin, so Rocky's and Stitch's MakeHuman heads wear it as Whiteout's does,
// each woman herself on her calls)
// (a body whose paint cannot be put on is never shown bare-faced: hidden, and the call's picture goes to Whiteout's -> false)
function masked(W, fig, who) {
  if (!WOMEN.includes(who) || !fig) return true;
  for (const k of womenKit(who)) try { W.wardrobe?.wear?.(fig, k, true); } catch {}
  if (fig.wardrobe && !fig.wardrobe['face-paint']) { fig.root.visible = false; (W.act2.maskless ||= []).push(who); return false; }
  return true;
}
// (Dana on the women's calls (the lead, 4 Dec): composed and furious, straight down the lens (vcall.js feed turns her head
// to the webcam), her mouth set (face.js tenseHold), no smirk; a soft key on her face from the lens's side, as a phone's
// screen and a lamp would give; her own hair (cast.js hairUnder: the approved under-layer, never the helmet))
export const DANA_CALL = Object.freeze({ tense: 1.75, eyes: { rough: 0.32, coat: 0.04, env: 0.35, color: '#D9D2CB' }, key: { color: '#FFE9D6', intensity: 2.2, distance: 2.2, decay: 2, at: [0.18, 0.12, 0.55] } });
function danaOnCall(W, fig) {
  if (!fig?.root) return null;
  if (fig.face) { fig.face.tenseHold = DANA_CALL.tense; if (fig.face.baked?.smileTo) try { fig.face.baked.smileTo(0); } catch {} }
  // (her eyes (the lead, 4 Dec: pale, washed out, glowing): the wet coat's sky reflection had spread over the whole eye and
  // the cast's grey tint flattened the hazel iris. On the call: less of the sky on them, the coat sharp (one small wet
  // highlight), the sclera a touch lighter so the iris reads against it; given back after)
  const eyeBack = [], E = DANA_CALL.eyes;
  fig.root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m && /^eyes/.test(m.name || '') && !eyeBack.some((x) => x[0] === m)) {
    eyeBack.push([m, m.roughness, m.clearcoatRoughness, m.envMapIntensity, m.color?.clone()]);
    m.roughness = E.rough; if ('clearcoatRoughness' in m) m.clearcoatRoughness = E.coat; m.envMapIntensity = E.env; m.color?.set(E.color); } });
  const eyesBack = () => { for (const [m, r, c, e, col] of eyeBack) { m.roughness = r; if (c !== undefined) m.clearcoatRoughness = c; m.envMapIntensity = e; if (col) m.color.copy(col); } };
  const sc = fig.root.parent; if (!sc) { return eyesBack; }
  const K = DANA_CALL.key, L = new THREE.PointLight(K.color, K.intensity, K.distance, K.decay); L.name = 'dana-key'; L.castShadow = false;
  const h = fig.heading ?? fig.root.rotation.y, head = fig.head ? fig.head(new THREE.Vector3()) : fig.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  L.position.set(head.x + fx * K.at[2] + rx * K.at[0], head.y + K.at[1], head.z + fz * K.at[2] + rz * K.at[0]); sc.add(L);
  (W.act2.keys ||= []).push(L);
  return () => { L.removeFromParent(); eyesBack(); if (fig.face) fig.face.tenseHold = 0; };
}
const DEVLINES = /[?&]devlines=1\b/.test(globalThis.location?.search || '');
function devTag(l) {
  if (!DEVLINES || !l) return;
  let el = document.getElementById('rampage-devline'); if (!el) { el = document.createElement('div'); el.id = 'rampage-devline'; Object.assign(el.style, { position: 'fixed', left: '12px', bottom: '12px', zIndex: 70, font: "600 11px system-ui, sans-serif", color: '#FFD27A', background: 'rgba(0,0,0,.6)', padding: '3px 7px', borderRadius: '4px', pointerEvents: 'none', maxWidth: '40vw', transition: 'opacity .3s' }); document.body.appendChild(el); }
  el.textContent = `DEV · ${l.who}: ${l.text}`; el.style.opacity = '1'; clearTimeout(devTag.t); devTag.t = setTimeout(() => { el.style.opacity = '0'; }, 3500);
}
// (the call going dark: its picture black under its frame, the name tag kept (the wall beat: on his line))
function darkFeeds(on) {
  // (the foldable phone's picture too (a call over a set, the wall beat): its inner screen's video)
  for (const el of document.querySelectorAll('#wg .wg-vfeed, #wg .wg-vfeed-fold, .wg-fold .vid')) {
    let b = el.querySelector('.a2-blk'); if (!b && on) { b = document.createElement('div'); b.className = 'a2-blk'; el.prepend(b); }
    if (b) b.classList.toggle('on', !!on);
  }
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
    + ' body.a2-takeover #wg .wg-caller, body.a2-takeover .wg-fold { opacity: 0 !important; }'
    // (the three-way: two pictures in the one phone, the woman's over Dana's, the notch on the top one only)
    + ' #wg .wg-vfeed.a2-big.a2-top { border-radius: 28px 28px 8px 8px; } #wg .wg-vfeed.a2-big.a2-bot { border-radius: 8px 8px 28px 28px; } #wg .wg-vfeed.a2-big.a2-bot::before { display: none; } #wg .wg-vfeed.a2-bot .nm { display: none; }'
    // (dark: the picture gone to black, as a call's does when they cut the camera)
    + ' #wg .wg-vfeed .nm { z-index: 2; } #wg .a2-blk { position: absolute; inset: 0; border-radius: inherit; background: #000; opacity: 0; transition: opacity .5s; z-index: 1; } #wg .a2-blk.on { opacity: 1; }';
  document.head.appendChild(st);
}
