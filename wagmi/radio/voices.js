// Mog City: the cast's voices. Every spoken line is a file (assets/voice/<id>.m4a) listed in assets/voice/manifest.json
// with its speaker and words (built from the game's own lines by wagmi/radio/build/voices.mjs). The subtitles drive
// them: ui.sub(speaker, text) shows a line and calls WAGMI.voice.sub(speaker, text), which plays that line's file
// from the top (once per showing; ui.sub(null) between lines). A call's sound is put on live: Mr. Big's video call, Jane's
// phone. Speech ducks the radio.
//   W.voice.has(speaker, text) · dur(speaker, text) (s, 0 if none) · decode(speaker, text) (a promise of its length) ·
//   breath(speaker, text) (D5, s to wait) · say(speaker, text) · stop(secs) · level() (0..1,
//   the voice playing now, for mouths and meters) · fx(speaker, 'phone' | 'video' | null) (a speaker's call sound)
//   cue({ overlap, cut }) · room('street' | 'park' | 'garage' | 'interior' | null): radio/turns.js's hand-over, a scene's room
//   speaks(speaker, text): the line will be heard (its recording, or the browser's voice for a Mog's changed line: the
//   mumbles stand aside for both) · synthOn: the browser's voice is speaking · synthLog: what it said
// A Mog's changed or new line (the story pack, wagmi/story/index.js S.changed: words that are not one of Mog City's
// lines) has no recording: shown, it is spoken by the browser's speechSynthesis in the character's voice from the pack
// ({ pitch, rate, prefer }, an English voice picked once per speaker), ducking the music as a recording does. It never
// goes through the phone or video filters (it is not in the Web Audio graph). Mog City's own pack never gets here.
import { S as story } from '../story/index.js'; import { fetchRetry } from '../net.js'; import { budget } from '../mem.js';

export async function createVoice(W, out) {
  const key = (speaker, text) => `${String(speaker).toLowerCase()}|${String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
  let man = { lines: [] };
  // (a story world, ?pack=: its own clips only (clip() below); Mog City's own lines are never fetched or decoded there)
  const PACKED = (() => { try { return new URLSearchParams(location.search).has('pack'); } catch { return false; } })();
  if (!PACKED) try { const r = await fetchRetry('assets/voice/manifest.json', { cache: 'no-cache' }); if (r.ok) man = await r.json(); } catch {}
  const byKey = new Map(man.lines.map((l) => [key(l.speaker, l.text), l]));
  const fxOf = {}; // a speaker's call sound, set at run time (else the manifest's)
  const bufs = new Map();
  // (29 Nov, phone memory: the decoded lines are an LRU, ~24 MB on a phone and 96 MB elsewhere (wagmi/mem.js): every line
  // decoded and kept was ~610 MB in a story world. bufs' order is the recency (a line asked for, played or decoded ahead
  // goes to the end); past the budget the oldest decoded lines are let go, never one sounding now or still loading. A line
  // let go is decoded again when it is next wanted, and lines are decoded AHEAD of the one playing (AHEAD, in the order
  // they are listed: a world's lines are in its story's order), so a line is ready when its subtitle comes up)
  const BUDGET = budget(24e6, 96e6), AHEAD = budget(8, 24);
  const sizes = new Map(); let held = 0;
  const order = [];
  function touch(id) { const p = bufs.get(id); if (p) { bufs.delete(id); bufs.set(id, p); } }
  function trim() {
    if (held <= BUDGET) return;
    const busy = new Set(); for (const p of live) busy.add(p.l.id); if (shown) busy.add(shown.id);
    for (const id of bufs.keys()) {
      if (held <= BUDGET) break;
      if (!sizes.has(id) || busy.has(id)) continue;
      held -= sizes.get(id); sizes.delete(id); bufs.delete(id);
      const l = byId.get(id); if (l) l.again = true;
    }
  }
  const byId = new Map();
  let ctx = null, bus = null, ana = null, data = null;
  function graph() {
    if (ctx) return true;
    ctx = out.ctx(); if (!ctx) return false;
    ana = ctx.createAnalyser(); ana.fftSize = 512; data = new Float32Array(ana.fftSize);
    bus = ctx.createGain(); bus.gain.value = 1; bus.connect(ana); ana.connect(out.bus('voice'));
    return true;
  }
  // (C4.2, the owner: "Det. Doug's mouth doesn't match his voice". The lips walked the line's letters on the clock, start to
  // end, but a recorded line has pauses in it (Doug's slowed delivery holds each of his up to 0.9 s): through every pause
  // his lips went on shaping words and came out of each one ahead of them. Where the voice is actually sounding, read off
  // the decoded clip once: 10 ms windows, a window speech when its peak is over 4% of the line's loudest, gaps under 0.12 s
  // kept inside a word. face.js maps a line's time onto it: the letters move only while speech sounds)
  function speechOf(buf) {
    const d = buf.getChannelData(0), sr = buf.sampleRate, w = Math.max(1, Math.round(sr * 0.01)), n = Math.floor(d.length / w), env = new Float32Array(n);
    let top = 0; for (let i = 0; i < n; i++) { let m = 0; for (let j = i * w, e = j + w; j < e; j++) { const a = d[j] < 0 ? -d[j] : d[j]; if (a > m) m = a; } env[i] = m; if (m > top) top = m; }
    if (!(top > 0)) return null;
    const on = top * 0.04, segs = []; let s0 = -1, last = -1;
    for (let i = 0; i < n; i++) { if (env[i] >= on) { if (s0 < 0) s0 = i; else if (i - last > 12) { segs.push([s0 * 0.01, (last + 1) * 0.01]); s0 = i; } last = i; } }
    if (s0 >= 0) segs.push([s0 * 0.01, (last + 1) * 0.01]);
    const total = segs.reduce((a, [x, y]) => a + (y - x), 0);
    return total > 0.05 ? { segs, total } : null;
  }
  function load(l) {
    if (!bufs.has(l.id)) {
      if (!graph()) return Promise.reject(new Error('no audio'));
      byId.set(l.id, l);
      const p = fetchRetry(l.file).then((r) => { if (!r.ok) throw new Error(l.file); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b))
        .then((buf) => { if (!l.speech) try { l.speech = speechOf(buf); } catch {} if (bufs.get(l.id) === p) { const n = buf.length * buf.numberOfChannels * 4; sizes.set(l.id, n); held += n; trim(); } return buf; })
        .catch((e) => { if (bufs.get(l.id) === p) bufs.delete(l.id); throw e; });
      bufs.set(l.id, p);
    } else touch(l.id);
    return bufs.get(l.id);
  }
  // (the lines after this one, decoded ahead a few at a time)
  function ahead(l) {
    const i = order.indexOf(l); if (i < 0) return;
    const next = order.slice(i + 1, i + 1 + AHEAD);
    let k = 0; const step = () => { const batch = next.slice(k, k + 2); k += 2; if (batch.length) Promise.allSettled(batch.map(load)).then(() => setTimeout(step, 30)); };
    step();
  }
  // (the lines decoded ahead, a few at a time, once there is sound: the opening's first)
  let warmed = false;
  function warm() {
    if (warmed || !graph()) return; warmed = true;
    // (the first lines only, the opening's first: the rest are decoded ahead as the story plays, ahead())
    const list = order.slice(0, AHEAD);
    // (the loading meter's voices stage: the lines decoded of the lines to do, window.mcLoad; the opening's first)
    const ml = globalThis.mcLoad && !globalThis.mcLoad.ended ? globalThis.mcLoad : null; if (ml && list.length) ml.expect('voices');
    let i = 0; const step = () => { const batch = list.slice(i, i + 4); i += 4; if (ml) ml.count('voices', Math.min(i - 4, list.length), list.length); if (!batch.length) return; Promise.allSettled(batch.map(load)).then(() => setTimeout(step, 30)); };
    step();
  }
  const filters = (kind) => {
    const f = (type, freq, q = 0.7, gain = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; b.gain.value = gain; return b; };
    if (kind === 'phone') return [f('highpass', 320, 0.8), f('highpass', 320, 0.8), f('peaking', 1800, 1, 4), f('lowpass', 3400, 0.8), f('lowpass', 3400, 0.8)];
    if (kind === 'video') return [f('highpass', 160), f('peaking', 2500, 1, 2), f('lowpass', 6500)];
    // (a story world's call, 14 Nov: the owner heard the story lines "very muffled". Mog City's phone band above, two
    // high-passes at 320 Hz and two low-passes at 3,400 Hz, is a landline's, made for its own recorded calls; on a
    // creator's Kokoro lines it took the words' consonants away. A call still sounds like one: one high-pass, a
    // presence lift and one gentler low-pass, the words kept)
    if (kind === 'call') return [f('highpass', 260, 0.7), f('peaking', 2200, 0.9, 4), f('lowpass', 5200, 0.6)];
    // (C3 context: a telephone, levelled, with a codec's grit; a laptop speaker)
    if (kind === 'tel') { const c = ctx.createDynamicsCompressor(); c.threshold.value = -24; c.ratio.value = 4; c.attack.value = 0.004; c.release.value = 0.12;
      const sh = ctx.createWaveShaper(); const N = 1024, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; cv[i] = Math.round(Math.tanh(1.6 * x) * 48) / 48; } sh.curve = cv;
      return [f('highpass', 300, 0.8), f('highpass', 300, 0.8), f('peaking', 1700, 1, 5), f('lowpass', 3400, 0.8), f('lowpass', 3400, 0.8), c, sh]; }
    if (kind === 'laptop') return [f('highpass', 150, 0.7), f('peaking', 900, 1.2, -2), f('peaking', 3000, 1, 3), f('lowpass', 7000, 0.7)];
    return [];
  };
  // the place a line is heard in now (def.voice.context worlds only), or null for as before
  const CONTEXTUAL = () => !!W.pack?.def?.voice?.context;
  function placeOf(l) {
    const k = l.speaker in fxOf ? fxOf[l.speaker] : l.fx;
    if (k === 'phone' || k === 'call' || k === 'tel') return { band: 'tel' };
    if (k === 'video' || k === 'laptop') return { band: 'laptop' };
    if (k && ROOMS[k]) return { room: k };
    if (k === 'dry') return {};
    try {
      if (W.hwInSet?.()) { const r = String(W.hwSetDebug?.()?.room || ''); return { room: /hearing|rotunda|hall|warehouse|cold-storage|church|station|gym/.test(r) ? 'hall' : /bar|restaurant|diner|club|party|terrace|market|shop|lobby|reception|counter|noodle|cafe|bakery/.test(r) ? 'medium' : 'small' }; }
      if (W.app?.controllerManager?.activeMode === 'car') return { room: 'cabin' };
    } catch {}
    return {};
  }
  // (a line that runs on past the next one's subtitle, said at a natural pace, is let finish if it is nearly done: the
  // next one waits for it, up to HOLD s; a line further from done is cut)
  // (a line cued as an overlap (radio/turns.js: a reply of two words or fewer, flagged) starts at once over the end of the
  // one before, which plays on under it; a line after a trail-off ('...') cuts in, the one before faded out under it)
  const HOLD = 1.0;
  let cur = null, shown = null, cued = null;
  const live = new Set();
  // ---- the room (MC5): an in-person line in a scene tagged 'street' | 'park' | 'garage' | 'interior' gets a little of
  // that place round it (a short synthesised room and the distance's top end rolled off), the dry voice kept under it;
  // a call's bands (phone, video) are never touched, and no tag (the default) is the dry path as before
  // (Goonstown C3, the owner's rule for every voice: "not a fixed thing, dependent on environment". In a world whose voice
  // plan asks for it (def.voice.context: its clips recorded dry), every line takes its sound from where it is heard, at
  // the moment it plays: a phone call's far end a telephone (300-3,400 Hz, levelled, a codec's grit); a video call's a
  // laptop's speaker (150-7,000 Hz); in a car the cabin (short early reflections, a little low-mid); in a set its room by
  // size (small: a hotel room, an office; medium: a bar, a shop, a terrace; hall: the hearing, a warehouse); the street
  // dry, under the city's own bed. A clip's manifest field `acoustic` (cast.js) holds it to one of these)
  const ROOMS = { cabin: { secs: 0.09, decay: 9, wet: 0.16, lp: 7800, pre: 0.002, lowmid: 3 }, small: { secs: 0.28, decay: 4.6, wet: 0.11, lp: 12000, pre: 0.004 },
    medium: { secs: 0.55, decay: 3.4, wet: 0.14, lp: 10500, pre: 0.008 }, hall: { secs: 1.3, decay: 2.6, wet: 0.2, lp: 9000, pre: 0.02 },
    street: { secs: 0.32, decay: 3.2, wet: 0.13, lp: 9000, pre: 0.012 }, park: { secs: 0.22, decay: 4.2, wet: 0.09, lp: 10500, pre: 0.018 },
    garage: { secs: 0.7, decay: 2.4, wet: 0.2, lp: 7600, pre: 0.008 }, interior: { secs: 0.38, decay: 3.6, wet: 0.14, lp: 11500, pre: 0.005 } };
  let room = null; const irs = {};
  function roomOf(tag) {
    const R = ROOMS[tag]; if (!R || !ctx) return null;
    if (!irs[tag]) {
      const n = Math.round(R.secs * ctx.sampleRate), ir = ctx.createBuffer(2, n, ctx.sampleRate), p0 = Math.round(R.pre * ctx.sampleRate);
      let s = 0x2545f491 ^ tag.length; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1; };
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = p0; i < n; i++) d[i] = rnd() * Math.exp((-R.decay * (i - p0)) / (n - p0)) * 0.5; }
      irs[tag] = ir;
    }
    return R;
  }
  function play(l, cue = null) {
    if (!graph()) return;
    warm();
    const asked = ctx.currentTime, again = !bufs.has(l.id) && !!l.again;
    load(l).then((buf) => {
      // (still the line on screen; started late by however long the load took, so it keeps to the picture)
      if (shown !== l) return;
      const over = !!(cue && (cue.overlap || cue.cut));
      const left = cur ? cur.end - ctx.currentTime : 0, wait = !over && left > 0 && left <= HOLD ? left + 0.04 : 0;
      // (a line let go by the LRU and decoded again starts from its top, not late by the decode)
      const late = wait || again ? 0 : Math.max(0, ctx.currentTime - asked); if (late > buf.duration - 0.2) return;
      if (cue?.overlap) { /* the line before plays on under this one */ } else if (cue?.cut) V.stop(0.12); else if (!wait) V.stop(0.05);
      if (!l.dur) l.dur = buf.duration; // (a world's clip: its length known once decoded, wagmi/storyrun)
      const src = ctx.createBufferSource(); src.buffer = buf;
      const ctxd = l.pack && CONTEXTUAL() ? placeOf(l) : null;
      const kind = ctxd ? (ctxd.band || null) : (l.speaker in fxOf ? fxOf[l.speaker] : l.fx);
      // (a story world's line down a phone gets the story's call band; a band takes level with it, given back)
      const fx = l.pack && kind === 'phone' ? 'call' : kind; // (a context's band is 'tel' or 'laptop', never 'phone')
      // (a line said on mute, a video call's (storyrun/vcall.js): played to nobody, its level kept for the mouth)
      const muted = !!cue?.mute;
      const g = ctx.createGain(); g.gain.value = muted ? 0 : fx === 'call' || fx === 'tel' ? 1.3 : fx === 'laptop' ? 1.15 : 1;
      const chain = filters(fx);
      let n = src; for (const f of chain) { n.connect(f); n = f; } n.connect(g); g.connect(bus);
      // (in person, in a tagged scene: the room under the dry voice, the top end of the distance rolled off it)
      const rk = ctxd ? (ctxd.room || null) : room;
      const R = !kind && !chain.length && rk ? roomOf(rk) : null;
      if (R) {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = R.lp; lp.Q.value = 0.5;
        if (R.lowmid) { const lm = ctx.createBiquadFilter(); lm.type = 'peaking'; lm.frequency.value = 320; lm.Q.value = 1; lm.gain.value = R.lowmid; lm.connect(lp); g.disconnect(); g.connect(lm); }
        const cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = irs[rk];
        const wet = ctx.createGain(); wet.gain.value = R.wet;
        if (!R.lowmid) { g.disconnect(); g.connect(lp); } lp.connect(bus); lp.connect(cv); cv.connect(wet); wet.connect(bus);
      }
      if (cue?.cut && !muted) { const to = g.gain.value; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(to, ctx.currentTime + 0.08); }
      src.start(ctx.currentTime + wait, late);
      const secs = buf.duration - late;
      const me = (cur = { src, g, l, end: ctx.currentTime + wait + secs, how: cue?.how || null });
      live.add(me);
      V.log.push({ id: l.id, ...(ctxd ? { place: ctxd.band || ctxd.room || 'dry' } : {}), at: +(performance.now() / 1000).toFixed(3), late: +late.toFixed(3), wait: +wait.toFixed(3), intro: W.intro?.t != null ? +W.intro.t.toFixed(2) : null, ...(cue?.how ? { how: cue.how } : {}), ...(muted ? { muted: true } : {}) }); if (V.log.length > 60) V.log.shift();
      src.onended = () => { live.delete(me); if (cur === me) cur = null; trim(); };
      ahead(l);
      if (out.via() === 'mixer') W.audio.duck('music', 0.6, wait + secs + 0.2); else W.radio?.duck?.(0.3, wait + secs + 0.2);
      // (a story world's line dips the effects and the street under it: a creature's roar, a fight's hits, the car's
      // engine or the traffic never bury the words. 14 Nov: the street was left at full level under the cast's lines,
      // the effects dipped 3 dB; both now about 5 dB, the music 8 dB as before)
      if (l.pack && out.via() === 'mixer') { W.audio.duck('sfx', 0.45, wait + secs + 0.2); W.audio.duck('amb', 0.45, wait + secs + 0.2); }
      // (a tagged scene's place left under its voices, a little down: about 0.6)
      else if (R && out.via() === 'mixer') W.audio.duck('amb', 0.6, wait + secs + 0.2);
    }).catch(() => {});
  }
  // ---- the browser's voice, for a Mog's changed lines
  const synth = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
  const picked = new Map();
  let said = null;
  const FEMALE = /female|woman|samantha|victoria|karen|moira|tessa|fiona|zira|susan|serena|allison|ava|kate|veena|hazel|libby|sonia|aria|jenny|google uk english female/i;
  const MALE = /\bmale|\bman\b|daniel|alex\b|fred|david|mark|tom\b|aaron|arthur|oliver|ryan|guy|george|rishi|gordon|google uk english male/i;
  function voiceFor(speaker, prefer) {
    if (picked.has(speaker)) return picked.get(speaker);
    const all = synth.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
    if (!all.length) return null;
    const pool = prefer === 'female' ? all.filter((v) => FEMALE.test(v.name)) : prefer === 'male' ? all.filter((v) => MALE.test(v.name) && !FEMALE.test(v.name)) : all;
    const list = pool.length ? pool : all;
    // (the same speaker the same voice, others spread over what there is)
    let h = 0; for (const c of String(speaker)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const v = list[h % list.length]; picked.set(speaker, v); return v;
  }
  if (synth) try { synth.addEventListener?.('voiceschanged', () => picked.clear()); } catch {}
  function speak(speaker, text) {
    if (said === text + '|' + speaker) return; said = text + '|' + speaker;
    const P = story.voiceOf(speaker) || { pitch: 1, rate: 1, prefer: 'any' };
    V.synthLog.push({ speaker, text, at: +(performance.now() / 1000).toFixed(3), ok: !!synth }); if (V.synthLog.length > 60) V.synthLog.shift();
    if (!synth) return;
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text), v = voiceFor(speaker, P.prefer);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
      u.pitch = P.pitch; u.rate = P.rate; u.volume = 1;
      u.onstart = () => { V.synthOn = true; };
      u.onend = u.onerror = () => { V.synthOn = false; };
      V.synthOn = true; synth.speak(u);
      const secs = Math.max(1.4, text.length / 14 / P.rate);
      if (out.via() === 'mixer') W.audio?.duck?.('music', 0.6, secs + 0.2); else W.radio?.duck?.(0.3, secs + 0.2);
    } catch { V.synthOn = false; }
  }
  const V = {
    lines: man.lines, log: [], synthLog: [], synthOn: false,
    has: (speaker, text) => byKey.has(key(speaker, text)),
    speaks: (speaker, text) => byKey.has(key(speaker, text)) || (!!text && story.changed(speaker, text)),
    dur: (speaker, text) => byKey.get(key(speaker, text))?.dur || 0,
    // (how long the line playing has left, s: a story's next line, a call's, waits it out instead of cutting it)
    left: () => (cur && ctx ? Math.max(0, cur.end - ctx.currentTime) : 0),
    line: (speaker, text) => byKey.get(key(speaker, text)) || null,
    // the subtitles' hook: a line shown plays it (once per showing)
    sub(speaker, text) {
      if (!text) { shown = null; said = null; return; }
      const l = byKey.get(key(speaker, text));
      // (a Mog's changed line: once per showing, as a recording is; the line before it, recorded or spoken, cut)
      if (!l) { cued = null; if (speaker && story.changed(speaker, text) && said !== text + '|' + speaker) { shown = null; V.stop(0.08); speak(speaker, text); } return; }
      if (shown === l) return;
      if (V.synthOn) try { synth?.cancel(); } catch {}
      const c = cued; cued = null;
      shown = l; play(l, c);
    },
    // the next line's hand-over (radio/turns.js): { overlap, cut, how }, used by the next sub() only (how alone is kept
    // too: the line's delivery, on the voices' log, for the faces: face.js voiceOf, a warm line's smile)
    cue(o) { cued = o && (o.overlap || o.cut || o.how || o.mute) ? { overlap: !!o.overlap, cut: !!o.cut && !o.overlap, how: o.how || null, ...(o.mute ? { mute: true } : {}) } : null; },
    // (the delivery of the line playing now, or null)
    get how() { return cur?.how || null; },
    // the room in-person lines are heard in: 'street' | 'park' | 'garage' | 'interior' | null (dry, the default)
    room(tag) { room = tag && ROOMS[tag] ? tag : null; return room; },
    get roomTag() { return room; },
    // a line's recording decoded now (a promise of its length, s; 0 with none, or no sound yet): a world's clip has no
    // length until it is, and radio/turns.js waits on this before it puts the line up, so it is held for all of it
    decode(speaker, text) {
      const l = byKey.get(key(speaker, text)); if (!l) return Promise.resolve(0);
      if (l.dur > 0) return Promise.resolve(l.dur);
      return load(l).then((b) => { if (!(l.dur > 0)) l.dur = b.duration; return l.dur; }).catch(() => 0);
    },
    // D5: a short in-breath before a scene's first line, in person (no call band on the speaker, a recording to follow,
    // the sound up): soft filtered noise, about 0.2 s, in the scene's room. Returns how long to wait before the line
    breath(speaker, text) {
      const l = byKey.get(key(speaker, text));
      if (!l || !graph() || ctx.state !== 'running') return 0;
      const kind = l.speaker in fxOf ? fxOf[l.speaker] : l.fx; if (kind) return 0;
      const secs = 0.24, n = Math.round(secs * ctx.sampleRate);
      if (!irs.breath) { const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let s = 0x1b873593; for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = ((s >>> 0) / 4294967296) * 2 - 1; } irs.breath = b; }
      try {
        const src = ctx.createBufferSource(); src.buffer = irs.breath;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.6;
        const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.13); g.gain.linearRampToValueAtTime(0, t + secs);
        src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(bus); src.start(t); src.stop(t + secs + 0.02);
        return 0.2;
      } catch { return 0; }
    },
    // a line spoken without a subtitle
    say(speaker, text) { const l = byKey.get(key(speaker, text)); if (!l) return false; shown = l; play(l); return true; },
    stop(secs = 0.15) {
      cur = null;
      if (V.synthOn && synth) { try { synth.cancel(); } catch {} V.synthOn = false; said = null; }
      for (const p of live) try { p.g.gain.setTargetAtTime(0, ctx.currentTime, secs / 3); p.src.stop(ctx.currentTime + secs + 0.05); } catch {}
      live.clear();
    },
    level() {
      // (nothing while the sound is held: the pause menu)
      if (!cur || !ana || ctx.state !== 'running') return 0;
      ana.getFloatTimeDomainData(data); let e = 0; for (const v of data) e += v * v;
      return Math.min(1, Math.sqrt(e / data.length) * 3.5);
    },
    fx(speaker, kind) { if (kind === undefined) delete fxOf[speaker]; else fxOf[speaker] = kind; },
    // (a speaker's call sound set at run time, or undefined: the manifest's; a scene that sets one puts this back after it)
    fxOf(speaker) { return speaker in fxOf ? fxOf[speaker] : undefined; },
    // a world's own recording of a line (wagmi/storyrun: a Story Kit voice clip, by its URL), played as a recorded line
    // is (its subtitle, the music ducked, the call filters, the speaker's mouth); never over one of Mog City's own
    clip(speaker, text, file, { dur = 0, fx = null } = {}) {
      const k = key(speaker, text); if (!file || (byKey.has(k) && !byKey.get(k).pack)) return false;
      const l = { id: 'pack:' + k, speaker, text, file, dur, fx, pack: true };
      byKey.set(k, l); man.lines.push(l); order.push(l);
      return true;
    },
    warm,
    // (the decoded lines kept: their count and bytes, against the budget)
    mem: () => ({ lines: sizes.size, bytes: held, budget: BUDGET }),
  };
  // (Mog City's own lines, in the order they come: the opening's first)
  for (const l of [...man.lines].sort((a, b) => (a.scene === 'intro' ? 0 : 1) - (b.scene === 'intro' ? 0 : 1))) order.push(l);
  // (decoding needs the sound up: the first key or click after the gate)
  const kick = () => { if (out.ctx()) warm(); };
  for (const ev of ['keydown', 'pointerdown']) addEventListener(ev, kick, { passive: true });
  return V;
}
