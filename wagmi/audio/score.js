// Mog City: a story world's film score (28 Nov, Mandi's Revenge; the owner approved it for that game only: every other
// world stays silent, and a world with no `score` never loads this). The pack:
//   "score": { "cues": {
//       "theme":   { "url": "score/theme.ogg" },                                   plays once
//       "tension": { "url": "score/tension.ogg", "loop": true, "loopStart": 8.0, "loopEnd": 72.0, "bar": 2.0, "vol": 0.8 },
//       "diego":   { "url": "score/diego.ogg" } } }
//   a step or a cutscene shot: "music": "tension" (start), "music": null (stop), "sting": "diego" (a one-shot over all)
//   url: a file the pack may name (Ogg Opus as .ogg), fetched the first time the cue is wanted; loop: loops (between
//   loopStart and loopEnd s when given, else the whole file); bar: s per bar, a cue that replaces this one waits for the
//   next bar (4 s at most); vol: 0..2 (1; above 1 is louder).
// Loops crossfade over 1.5 s, stings play over everything, each cue is lifted by its own measured peak (up to 8 dB, none past -2 dBFS) with no compressor, and the score ducks ~5.5 dB under a spoken line and ~8 dB under a
// phone call. The pause menu's Sound panel has a Score on / off and volume (saved per game). A file that fails to load
// leaves that cue silent and the game goes on.
import { createScoreLogic } from './score-logic.js'; import { budget } from '../mem.js';
export { createScoreLogic };

const clamp01 = (v) => Math.max(0, Math.min(1, +v || 0));
const clampVol = (v) => Math.max(0, Math.min(VOL_MAX, +v || 0));
// The score's level (29 Nov, the owner: "lower than other games"; 29 Nov again: "static, something is blowing it out"). r47 put
// +6 dB and a DynamicsCompressor in front of the mixer's own glue and limiter; Chrome's compressor adds automatic makeup
// gain of its own (about +3 dB here), so the loud cues went into the master 8 to 9 dB hotter and were crushed there. Now
// there is no compressor and no fixed makeup: each cue's gain comes from its own measured peak (cueGain), so a quiet cue
// (tension, reunion) is lifted by up to LIFT_DB_MAX and a loud one (theme, stings) is left alone, and none goes past
// CEIL_DB before the mixer. The pack's `vol` (0..2) still multiplies, within the same ceiling.
export const VOL_MAX = 2, LIFT_DB_MAX = 8, CEIL_DB = -2, HARD_DB = -1;
// The music bus sits at 0.7 (the radio's songs); the stings go to the master at 1. The score is on the music bus for its
// ducking and its place in the mix, so it is brought up by the bus's own 1/0.7 and sounds at the stings' level: a cue past
// CEIL_DB cannot come out of it, and the master's glue and limiter see what they saw from a sting.
export const BUS_TRIM = 1 / 0.7;
const dbToGain = (d) => 10 ** (d / 20);
// the gain a cue plays at: its lift from its peak (0..1 linear, of the decoded file), times the pack's vol, never past HARD_DB
export function cueGain(peak, vol = 1) {
  const pk = +peak > 1e-6 ? +peak : 1, pkDb = 20 * Math.log10(pk);
  const lift = Math.max(0, Math.min(LIFT_DB_MAX, CEIL_DB - pkDb));
  return Math.min(dbToGain(lift) * vol, dbToGain(HARD_DB) / pk);
}
export function peakOf(buf) {
  let m = 0;
  for (let c = 0; c < (buf?.numberOfChannels || 0); c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > m) m = v; } }
  return m;
}

// (the cue table a pack's `score` makes: urls resolved by asset(); a bad cue is left out)
export function cuesOf(score, asset = (u) => u) {
  const out = {};
  const c = score && typeof score === 'object' ? score.cues : null;
  if (!c || typeof c !== 'object') return out;
  for (const [name, v] of Object.entries(c)) {
    const o = typeof v === 'string' ? { url: v } : v;
    if (!o || typeof o.url !== 'string') continue;
    const url = asset(o.url); if (!url) continue;
    out[name] = { url, loop: !!o.loop, loopStart: +o.loopStart > 0 ? +o.loopStart : 0, loopEnd: +o.loopEnd > 0 ? +o.loopEnd : 0, bar: +o.bar > 0 ? +o.bar : 0, vol: o.vol == null ? 1 : clampVol(o.vol) };
  }
  return out;
}

export function installScore(W, def, { asset = (u) => W.asset?.(u), fetchFn = (u) => fetch(u, { credentials: 'omit', redirect: 'error' }), raf = requestAnimationFrame, store = localStorage } = {}) {
  if (!def?.score || W.score) return null;
  const cues = cuesOf(def.score, asset);
  if (!Object.keys(cues).length) return null;
  const logic = createScoreLogic(cues);
  const KEY = `mc.score.${def.id}.v1`;
  const pref = { on: true, vol: 1 };
  try { const s = JSON.parse(store.getItem(KEY) || 'null'); if (s) { pref.on = s.on !== false; pref.vol = s.vol == null ? 1 : clamp01(s.vol); } } catch {}
  const save = () => { try { store.setItem(KEY, JSON.stringify(pref)); } catch {} };
  const bufs = new Map();       // name -> Promise<AudioBuffer|null>
  const peaks = new Map();      // name -> the decoded file's peak (0..1)
  const gainOf = (name) => cueGain(peaks.get(name), cues[name].vol);
  const nodes = new Map();      // name -> { src, g, t0 }
  const starting = new Set();   // cues asked for and not yet sounding
  let out = null, outCtx = null, last = performance.now(), warned = new Set();
  const ctxOf = () => { try { return W.audio?.ctx || null; } catch { return null; } };
  // (29 Nov, phone memory: on a phone the cues sounding now and the one asked for last are kept decoded, the rest let
  // go and fetched again when next wanted (a decoded minute of stereo is ~23 MB); elsewhere up to 8 are kept)
  const KEEP = budget(1, 8), used = [];
  function trimCues(name) {
    const i = used.indexOf(name); if (i >= 0) used.splice(i, 1); used.push(name);
    const keep = new Set([...nodes.keys(), ...starting, ...used.slice(-1 - KEEP)]);
    for (const n of [...bufs.keys()]) if (!keep.has(n)) { bufs.delete(n); const j = used.indexOf(n); if (j >= 0) used.splice(j, 1); }
  }
  function load(name) {
    trimCues(name);
    if (bufs.has(name)) return bufs.get(name);
    const ctx = ctxOf(); if (!ctx) return null;
    const p = (async () => {
      const r = await fetchFn(cues[name].url); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = await ctx.decodeAudioData(await r.arrayBuffer()); peaks.set(name, peakOf(buf)); return buf;
    })().catch((e) => { if (!warned.has(name)) { warned.add(name); console.warn('[score] cue', name, 'unavailable:', e?.message || e); } logic.finish(name); return null; });
    bufs.set(name, p); return p;
  }
  function bus(ctx) {
    if (out && outCtx === ctx) return out;
    out = ctx.createGain(); outCtx = ctx; out.connect(W.audio.bus?.music || ctx.destination); return out;
  }
  const stingBus = (ctx) => W.audio.bus?.master || ctx.destination;
  function play(name, ctx, { sting = false } = {}) {
    const p = load(name); if (!p) { starting.delete(name); return; }
    p.then((buf) => {
      starting.delete(name);
      if (!buf) return;
      const c = cues[name], g = ctx.createGain(), src = ctx.createBufferSource(); src.buffer = buf;
      if (c.loop && !sting) { src.loop = true; if (c.loopEnd > c.loopStart && c.loopEnd <= buf.duration) { src.loopStart = c.loopStart; src.loopEnd = c.loopEnd; } }
      src.connect(g); const n = { src, g, t0: ctx.currentTime, sting };
      if (sting) { g.gain.value = gainOf(name) * pref.vol; g.connect(stingBus(ctx)); src.onended = () => { try { g.disconnect(); } catch {} }; src.start(); return; }
      g.gain.value = 0; g.connect(bus(ctx)); nodes.set(name, n);
      src.onended = () => { if (nodes.get(name) === n) { nodes.delete(name); logic.finish(name); } try { g.disconnect(); } catch {} };
      src.start();
    });
  }
  const speaking = () => !!(W.voice?.left?.() > 0.03 || W.voice?.synthOn || W.__talkFirst?.talking);
  function frame() {
    raf(frame);
    const t = performance.now(), dt = (t - last) / 1000; last = t;
    try {
      const ctx = ctxOf(); const s = logic.tick(dt, { speaking: speaking(), onCall: !!W.calls?.live });
      if (!ctx || ctx.state !== 'running') return;
      const o = bus(ctx);
      o.gain.setTargetAtTime(pref.on ? pref.vol * s.duck * BUS_TRIM : 0, ctx.currentTime, 0.05);
      const live = new Set(s.layers.map((l) => l.name));
      for (const l of s.layers) {
        const n = nodes.get(l.name);
        if (n) n.g.gain.setTargetAtTime(l.gain * gainOf(l.name), ctx.currentTime, 0.05);
        else if (pref.on && !starting.has(l.name)) { starting.add(l.name); play(l.name, ctx); }
      }
      for (const [name, n] of nodes) if (!live.has(name)) { nodes.delete(name); try { n.src.stop(ctx.currentTime + 0.1); } catch {} }
    } catch (e) { console.warn('[score]', e); }
  }
  raf(frame);
  const api = W.score = {
    logic, cues, has: true,
    get on() { return pref.on; }, get vol() { return pref.vol; },
    setOn(v) { pref.on = !!v; save(); },
    setVol(v) { pref.vol = clamp01(v); save(); },
    // (a step or a shot: music / sting)
    fire(d) {
      try {
        let delay = 0;
        const cur = logic.current, n = cur && nodes.get(cur), bar = cur && cues[cur]?.bar;
        if (n && bar && ctxOf()) { const e = (ctxOf().currentTime - n.t0) % bar; delay = e < 0.15 ? 0 : bar - e; }
        const st = logic.fire(d, delay);
        const ctx = ctxOf();
        if (st && pref.on && ctx && ctx.state === 'running') play(st, ctx, { sting: true });
      } catch (e) { console.warn('[score] fire', e); }
    },
    debug() { return { current: logic.current, duck: +logic.duck.toFixed(3), nodes: [...nodes.keys()], loaded: [...bufs.keys()], gains: Object.fromEntries([...peaks.keys()].map((k) => [k, +gainOf(k).toFixed(3)])), on: pref.on, vol: pref.vol }; },
  };
  return api;
}
