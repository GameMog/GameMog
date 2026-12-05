// Mog City story runner: the CLUE LAYERS of Goonstown Act II's taunt calls, in WebAudio, made here (no files): faint, under
// the voices, as heard through a phone (band-limited, a little small-room), each a thing of the story's Clift hotel that
// Jake has heard every day and will place at the end of Act II:
//   chime     the Clift elevator's two-note chime (a soft bell: a major sixth down, its own decay)
//   piano     the lobby piano's phrase with its ONE WRONG NOTE (the same slip every time: the fourth note, the B, played a half step flat)
//   corridor  a man's voice down a corridor (Ocampo, the night man: a murmur of syllables, no words, far and muffled), and
//             a door's latch after it (a placeholder for his KEPT "How long now?" clip, 614017f6-9aa44e80, in the voice pass)
//   door      a door's latch and thud through the room (the staging notes' door occlusion)
//   hum       the elevator climbing the shaft (M09.puzzle's Dana-timed pause, before the clean chime)
// And THE BEAT in 1412 (wallChime): the chime once through the phone, then again through the wall, later, low-passed and
// lower (act2-rules.js WALL): she was next door the whole time.
//   const C = clueAudio(W)   C.play(kind, { gain, via: 'phone' | 'wall' | 'room' })   C.wallChime()   C.stop()
// Every layer goes to the game's voice bus (so the call's own level and a pause's hold apply), never louder than
// CLUE_GAIN.loudest of it.
import { CLUE_GAIN, WALL } from './act2-rules.js';

export function clueAudio(W) {
  const A = W.audio, ctx = A?.ctx;
  const live = new Set();
  if (!ctx) return { play: () => null, wallChime: () => null, stop() {}, ok: false, log: [] };
  const log = [];
  const outBus = () => A.bus?.voice || A.bus?.sfx || ctx.destination;
  // (the way a sound reaches him: a phone's band (300 Hz to 3.4 kHz) and a little box; a wall's low-pass, lower; the room's
  // own air, as is)
  function chain(via, gain) {
    const g = ctx.createGain(); g.gain.value = Math.min(CLUE_GAIN.loudest, gain);
    let head = g;
    if (via === 'phone') {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 320;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = WALL.phoneLowpass; lp.Q.value = 0.9;
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1600; pk.gain.value = 4; pk.Q.value = 1.1;
      hp.connect(lp); lp.connect(pk); pk.connect(g); head = hp;
    } else if (via === 'wall') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = WALL.lowpass; lp.Q.value = 0.7;
      const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = WALL.lowpass * 1.6;
      lp.connect(lp2); lp2.connect(g); head = lp;
    }
    // (the wall's copy panned toward the wall: ACT2-STAGING-NOTES flag L's fallback, both copies on the 2D mix)
    let out = outBus();
    if (via === 'wall' && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = WALL.pan; pn.connect(outBus()); out = pn; }
    // (a short room: two slaps)
    const d1 = ctx.createDelay(0.2), d2 = ctx.createDelay(0.2), f1 = ctx.createGain(), f2 = ctx.createGain();
    d1.delayTime.value = via === 'wall' ? 0.045 : 0.023; d2.delayTime.value = via === 'wall' ? 0.091 : 0.051; f1.gain.value = 0.28; f2.gain.value = 0.16;
    g.connect(out); g.connect(d1); d1.connect(f1); f1.connect(out); g.connect(d2); d2.connect(f2); f2.connect(out);
    return { in: head, g, nodes: [head, g, d1, d2, f1, f2] };
  }
  // a bell partial stack (a soft struck tone: fundamental, its octave, a stretched third partial)
  function bell(dst, f, at, len, k = 1) {
    for (const [m, a, dec] of [[1, 1, 1], [2.0, 0.42, 0.6], [2.76, 0.18, 0.35], [5.4, 0.05, 0.18]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5 * a * k, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len * dec);
      o.connect(g); g.connect(dst); o.start(at); o.stop(at + len * dec + 0.05); live.add(o);
      o.onended = () => live.delete(o);
    }
  }
  function pianoNote(dst, f, at, len, k = 1) {
    for (const [m, a] of [[1, 1], [2, 0.5], [3, 0.22], [4, 0.12], [5, 0.06]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = m === 1 ? 'triangle' : 'sine'; o.frequency.value = f * m * (1 + (m - 1) * 0.0007);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.42 * a * k, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + len / Math.sqrt(m));
      o.connect(g); g.connect(dst); o.start(at); o.stop(at + len + 0.05); live.add(o); o.onended = () => live.delete(o);
    }
  }
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const MAKE = {
    // the elevator's two notes: E6 then C#6 (a soft descending sixth's cousin: a minor third), 1.6 s of ring
    chime(dst, t) { bell(dst, hz(88), t, 1.7); bell(dst, hz(85), t + 0.42, 2.1, 0.9); return 2.6; },
    // a slow lobby phrase in C (C E G [B flat instead of B: THE WRONG NOTE] C' G E), the left hand's low C and G under it
    piano(dst, t) {
      const mel = [72, 76, 79, 82, 84, 79, 76], dur = 0.46;
      mel.forEach((n, i) => pianoNote(dst, hz(n), t + i * dur, 1.4, i === 3 ? 1.05 : 0.9));
      pianoNote(dst, hz(48), t, 2.6, 0.55); pianoNote(dst, hz(55), t + dur * 4, 2.2, 0.45);
      return mel.length * dur + 1.4;
    },
    // a man's murmur far down a corridor: voiced syllables (a buzz through two moving formants), no words; a latch after
    corridor(dst, t) {
      const n = 7, syl = 0.17;
      const src = ctx.createOscillator(); src.type = 'sawtooth'; src.frequency.setValueAtTime(112, t);
      const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(); f1.type = 'bandpass'; f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 8;
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < n; i++) {
        const a = t + i * syl * (1 + (i % 3) * 0.25);
        src.frequency.linearRampToValueAtTime(104 + ((i * 37) % 23), a + syl * 0.5);
        f1.frequency.setValueAtTime([520, 700, 380, 640, 450, 600, 330][i], a); f2.frequency.setValueAtTime([1100, 1250, 2100, 900, 1700, 1050, 2300][i], a);
        g.gain.linearRampToValueAtTime(0.5, a + 0.03); g.gain.linearRampToValueAtTime(0.08, a + syl * 0.85);
      }
      const end = t + n * syl * 1.3;
      g.gain.linearRampToValueAtTime(0.0001, end + 0.1);
      src.connect(f1); src.connect(f2); f1.connect(g); f2.connect(g);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; g.connect(lp); lp.connect(dst);
      src.start(t); src.stop(end + 0.2); live.add(src); src.onended = () => live.delete(src);
      // (the latch: a short click and its thump)
      const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.08), ctx.sampleRate), dd = b.getChannelData(0);
      for (let i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dd.length, 6);
      const nb = ctx.createBufferSource(), ng = ctx.createGain(); nb.buffer = b; ng.gain.value = 0.35; nb.connect(ng); ng.connect(dst); nb.start(end + 0.5);
      return end - t + 0.7;
    },
  };
  // (M09.puzzle, ACT2-STAGING-NOTES N3: the elevator CLIMBING the shaft under Dana's pause: a low motor tone rising slowly,
  // its harmonics, a cable's faint whir, swelling in and easing off as the car arrives; `len` s long)
  MAKE.hum = (dst, t, { len = 2.4 } = {}) => {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + len * 0.35); g.gain.setValueAtTime(0.6, t + len * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; g.connect(lp); lp.connect(dst);
    for (const [m, a, ty] of [[1, 1, 'sawtooth'], [2, 0.35, 'sine'], [3.01, 0.18, 'sine'], [12.5, 0.05, 'triangle']]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = ty; o.frequency.setValueAtTime(58 * m, t); o.frequency.linearRampToValueAtTime(74 * m, t + len); og.gain.value = 0.3 * a;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + len + 0.05); live.add(o); o.onended = () => live.delete(o);
    }
    return len;
  };
  // (a door: the corridor's latch and the door's soft thud, through the room)
  MAKE.door = (dst, t) => {
    const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.5), ctx.sampleRate), dd = b.getChannelData(0);
    for (let i = 0; i < dd.length; i++) { const u = i / ctx.sampleRate; dd[i] = (Math.random() * 2 - 1) * (u < 0.03 ? Math.pow(1 - u / 0.03, 3) * 0.7 : 0) + Math.sin(2 * Math.PI * 62 * u) * Math.exp(-Math.max(0, u - 0.18) * 18) * (u > 0.18 ? 0.9 : 0); }
    const n = ctx.createBufferSource(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; n.buffer = b; n.connect(lp); lp.connect(dst); n.start(t);
    return 0.6;
  };
  /** one layer now (or `in` s from now), through `via`; -> its length (s) */
  function play(kind, { gain = CLUE_GAIN[kind] ?? 0.1, via = 'phone', in: after = 0, len: L = null } = {}) {
    const mk = MAKE[kind]; if (!mk) return null;
    try { if (ctx.state === 'suspended') ctx.resume(); } catch {}
    const c = chain(via, gain), t = ctx.currentTime + 0.02 + after;
    const len = mk(c.in, t, L ? { len: L } : {});
    log.push([kind, via, +gain.toFixed(3), +(performance.now() / 1000).toFixed(2)]);
    setTimeout(() => { for (const n of c.nodes) try { n.disconnect(); } catch {} }, (after + len + 1.2) * 1000);
    return len;
  }
  /** THE BEAT: the chime through the phone, then through the wall (later, muffled, lower). -> the wall's chime's delay */
  function wallChime({ phoneGain = WALL.phoneGain } = {}) {
    play('chime', { gain: phoneGain, via: 'phone' });
    play('chime', { gain: phoneGain * WALL.gain, via: 'wall', in: WALL.delay });
    return WALL.delay;
  }
  function stop() { for (const o of live) try { o.stop(); } catch {} live.clear(); }
  return { play, wallChime, stop, ok: true, log };
}
