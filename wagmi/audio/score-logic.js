// Mog City: a story world's film score, the pure part (28 Nov, Mandi's Revenge). No audio in here: the state machine
// the glue (score.js) plays, so it is tested in node. A world opts in with a top-level `score` (see score.js); a world
// without one never builds this.
//   createScoreLogic(cues) -> { start(name, delay), stop(), sting(name), finish(name), tick(dt, { speaking, onCall }), ... }
//   cues: { name: { loop, ... } }                       a cue is music (looped or once) or a sting (one-shot over everything)
//   start(name, delay)  the cue becomes the music: the old one fades out as the new one fades in over XFADE s (equal power);
//                       delay: s to wait first (the glue waits for the old cue's next bar). Same cue again: nothing.
//   stop()              the music fades out over XFADE s
//   sting(name)         a one-shot, over everything: returns the cue's name to play (or null: unknown)
//   finish(name)        a once-through cue came to its end (or its file failed): its layer goes, the music is none
//   tick(dt, o)         -> { layers: [{ name, gain }], duck }  gains 0..1 (equal power), duck 0..1 for the music bus
// Ducking: about -5.5 dB while a spoken line plays (a line's voice or subtitle), -8 dB under a phone call; down in 0.12 s,
// back up over about 0.7 s. (29 Nov, the owner: the score was too low, so it ducked 9 / 12 dB before; the mixer's own
// duck of the music bus under a line, 0.6, comes on top of these.)
export const XFADE = 1.5;
export const DUCK_SPEECH_DB = -5.5, DUCK_CALL_DB = -8;
export const DUCK_SPEECH = 10 ** (DUCK_SPEECH_DB / 20);   // 0.531
export const DUCK_CALL = 10 ** (DUCK_CALL_DB / 20);       // 0.398
const ATTACK = 0.12, RELEASE = 0.7, BAR_WAIT = 4;

export function createScoreLogic(cues = {}) {
  const has = (n) => typeof n === 'string' && Object.prototype.hasOwnProperty.call(cues, n) && !!cues[n];
  const layers = new Map();               // name -> level 0..1 (linear ramp; sin() makes it equal power)
  let current = null, pending = null, duck = 1;
  const api = {
    has,
    get current() { return current; },
    get pending() { return pending; },
    get duck() { return duck; },
    start(name, delay = 0) {
      if (!has(name)) return false;
      if (name === current && !pending) return true;
      if (delay > 0 && current) { pending = { name, wait: Math.min(BAR_WAIT, delay) }; return true; }
      pending = null; current = name;
      if (!layers.has(name)) layers.set(name, 0);
      return true;
    },
    stop() { pending = null; current = null; },
    sting(name) { return has(name) ? name : null; },
    finish(name) { layers.delete(name); if (current === name) current = null; if (pending?.name === name) pending = null; },
    tick(dt, { speaking = false, onCall = false } = {}) {
      dt = Math.max(0, Math.min(0.25, dt || 0));
      if (pending) { pending.wait -= dt; if (pending.wait <= 0) { const n = pending.name; pending = null; api.start(n); } }
      const step = dt / XFADE;
      for (const [n, l] of layers) {
        const to = n === current ? 1 : 0;
        const v = to > l ? Math.min(to, l + step) : Math.max(to, l - step);
        if (v <= 0 && to === 0) layers.delete(n); else layers.set(n, v);
      }
      const want = onCall ? DUCK_CALL : speaking ? DUCK_SPEECH : 1;
      duck += (want - duck) * (1 - Math.exp(-dt / (want < duck ? ATTACK : RELEASE)));
      return { layers: [...layers].map(([name, l]) => ({ name, gain: Math.sin(l * Math.PI / 2) })), duck };
    },
    // (a step or a shot: `music: 'tension'` starts, `music: null` stops, `sting: 'diego'` one-shots; returns the sting to play)
    fire(d, delay = 0) {
      if (!d || typeof d !== 'object') return null;
      if ('music' in d) { if (d.music === null) api.stop(); else if (typeof d.music === 'string') api.start(d.music, delay); }
      return typeof d.sting === 'string' ? api.sting(d.sting) : null;
    },
  };
  return api;
}
