// Mog City (Hotel Week): Det. Doug's coupe, heard from the driver's seat: a big carburetted cross-plane V8 on a lazy
// four-speed automatic, through loose dual pipes. Synthesized here, nothing recorded or downloaded:
//   the firing   each bank's own exhaust pulses baked into loops (a cross-plane crank fires 1-8-4-3-6-5-7-2, so each bank
//                hears its four cylinders at uneven gaps: 270-180-90-180 degrees: the burble), each cylinder its own
//                strength, each cycle its own (a long-duration cam's lope at idle, steadier as it revs), the two banks a
//                little apart in the stereo; three loops (idle 650, 1600, 3200 rpm) crossfaded and pitched by the rpm
//   the voice    a little drive that grows with the load, a low-pass that opens with the rpm and the load (throaty
//                under throttle, dark and round off it), +7 dB of low shelf (the rumble), a 380 Hz throat
//   the gearbox  four speeds (a 70s-80s automatic: a lazy first-to-second at a cruise, late shifts flat out), a
//                torque converter that flares the revs on a hard launch (the shove), a kick-down, an upshift's dip
//   the pops     lifting off from over 2200 rpm: a string of exhaust pops and burbles on the overrun (lower and rounder
//                than the supercar's crackle), a few more while it coasts down in gear
//   the idle     a loping, hunting tick-over (its rpm wanders ±30)
// createCoupeV8(M, out) -> { update(dt, s) -> state, stop(t), rev(delay), state, ready, loaded }: the supercar's
// interface (wagmi/audio/playercar.js picks it for a car whose voice is 'v8coupe', wagmi/storyrun/vehicles/doug-coupe-feel.js).
// The loops bake in three short slices (a few ms each) after it is made; until they are, only the pops and the rumble.

const IDLE = 650, RED = 5200, STALL = 2300;
// road speed (m/s) per 1000 rpm in each gear: first to 4400 rpm is about 15 m/s, the fourth's cruise at 31 m/s ~2400 rpm
const GEARS = [3.4, 6.0, 9.2, 13.0];
const BANKS = [650, 1600, 3200];
const FIRE = [1, 8, 4, 3, 6, 5, 7, 2];   // cross-plane firing order; odd cylinders on the left bank

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// one loop: `cycles` four-stroke cycles at `rpm`, two channels (left bank, right bank, each a little of the other)
export function bakeBank(ctx, rpm, cycles, seed, lope) {
  const sr = ctx.sampleRate, cyc = 120 / rpm, len = Math.round(cycles * cyc * sr);
  const buf = ctx.createBuffer(2, len, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  const r = rng(seed), nz = rng(seed ^ 0x5eed);
  const cylAmp = Array.from({ length: 9 }, () => 0.85 + r() * 0.3);
  // each bank's pipe: its own ring (Hz) and decay
  const pipe = [{ f: 92 + r() * 8, d: 0.030 }, { f: 104 + r() * 8, d: 0.026 }];
  const dur = Math.round(0.085 * sr);
  for (let c = 0; c < cycles; c++) {
    for (let k = 0; k < 8; k++) {
      const cyl = FIRE[k], bank = cyl % 2 ? 0 : 1;
      // (the lope: a strong cam's misfiring-ish idle: some firings weak, some fat; timing smeared a little)
      const amp = cylAmp[cyl] * (1 - lope * 0.45 + r() * lope * 0.9) * (0.9 + r() * 0.2);
      const at = Math.round(((c * 8 + k) / 8 + (r() - 0.5) * 0.02 * (0.3 + lope)) * cyc * sr);
      const P = pipe[bank];
      let low = 0;
      for (let i = 0; i < dur; i++) {
        const t = i / sr;
        const w = nz() * 2 - 1; low += (w - low) * 0.12;
        const att = 1 - Math.exp(-t / 0.0009);
        const body = Math.sin(2 * Math.PI * P.f * t) * Math.exp(-t / P.d);
        const knock = Math.exp(-t / 0.0025) - 0.4 * Math.exp(-t / 0.011);
        const second = 0.35 * Math.sin(2 * Math.PI * P.f * 2.02 * t) * Math.exp(-t / (P.d * 0.5));
        const v = amp * att * (0.75 * body + 0.55 * knock + second + low * 0.5 * Math.exp(-t / 0.02));
        const j = (at + i) % len;
        if (bank === 0) { L[j] += v; R[j] += v * 0.38; } else { R[j] += v; L[j] += v * 0.38; }
      }
    }
  }
  // no DC, a set loudness
  for (const d of [L, R]) {
    let m = 0; for (let i = 0; i < len; i++) m += d[i]; m /= len;
    let e = 0, pk = 0; for (let i = 0; i < len; i++) { d[i] -= m; e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
    const sc = Math.min(0.9 / Math.max(pk, 1e-4), 0.28 / Math.max(Math.sqrt(e / len), 1e-4));
    for (let i = 0; i < len; i++) d[i] *= sc;
  }
  return buf;
}

export function createCoupeV8(M, out, opt = {}) {
  const ctx = M.ctx, now = () => M.now();
  const ramp = (p, v, k = 0.04) => p.setTargetAtTime(v, now(), k);
  let stopped = false;
  // the chain: banks -> mix -> drive (dry and driven) -> low-pass -> throat -> rumble -> level -> out
  const mix = M.gain(1), drive = M.shaper(2.2), dryG = M.gain(0.7), wetG = M.gain(0.3);
  const lp = M.filt('lowpass', 500, 0.8), throat = M.filt('peaking', 380, 1.1), low = M.filt('lowshelf', 120, 0.7), level = M.gain(0, out);
  throat.gain.value = 3; low.gain.value = 7;
  mix.connect(dryG); mix.connect(drive); drive.connect(wetG); dryG.connect(lp); wetG.connect(lp); lp.connect(throat); throat.connect(low); low.connect(level);
  // the chassis rumble: brown noise low-passed, with the load
  const rum = M.src(M.brown, { rate: 0.7 }), rumF = M.filt('lowpass', 70, 0.9), rumG = M.gain(0); rum.connect(rumF); rumF.connect(rumG); rumG.connect(low); rum.start();
  const banks = [];   // { src, g, ref }
  const S = { gear: 1, rpm: IDLE, load: 0, stuck: 0, shiftT: 0, cut: 0, lastV: null, acc: 0, prevGas: 0, popsLeft: 0, popT: 0, coastPop: 0, hunt: 0, huntT: 0, revT: 0, blip: 0, kick: false };
  let loadedN = 0;
  const seed = opt.seed || 0x7a11;
  const bake = (i) => {
    if (stopped) return;
    const ref = BANKS[i];
    const buf = bakeBank(ctx, ref, i === 0 ? 14 : 24, seed + i * 977, i === 0 ? 1 : i === 1 ? 0.45 : 0.15);
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const g = M.gain(0, mix); src.connect(g); src.start(now() + 0.01, Math.random() * buf.duration);
    banks.push({ src, g, ref }); loadedN++;
  };
  const ready = new Promise((res) => {
    if (!M.live) { for (let i = 0; i < BANKS.length; i++) bake(i); res(true); return; }
    let i = 0; const step = () => { if (stopped) return res(false); bake(i++); if (i < BANKS.length) setTimeout(step, 30); else res(true); };
    setTimeout(step, 0);
  });

  const gearRpm = (v, g) => (v / GEARS[g - 1]) * 1000;
  function pop(k = 1, delay = 0) {
    if (S.mute || stopped) return;
    const t = now() + 0.003 + delay;
    // a round, bassy pop: a short dark crack, a thump under it, sometimes a double
    M.burst(level, { t, dur: 0.03 + Math.random() * 0.04, type: 'bandpass', f0: 650 + Math.random() * 700, f1: 260, q: 0.8, peak: 0.42 * k, a: 0.001 });
    M.tone(level, { t, f0: 70 + Math.random() * 30, f1: 38, dur: 0.09, peak: 0.5 * k, type: 'sine', a: 0.002 });
    if (Math.random() < 0.3) M.burst(level, { t: t + 0.03 + Math.random() * 0.03, dur: 0.025, type: 'bandpass', f0: 900, f1: 400, q: 1, peak: 0.25 * k, a: 0.001 });
  }

  // s: { speed (m/s, signed), throttle -1..1, on, mute }
  function update(dt, s) {
    if (stopped) return S;
    const vs = s.speed || 0, v = Math.abs(vs), th = s.throttle || 0, on = s.on === false ? 0 : 1;
    const fwd = vs >= -0.3 ? 1 : -1;
    const gas = th > 0 ? (fwd > 0 ? th : 0) : th < 0 ? (fwd < 0 || v < 0.3 ? -th : 0) : 0;
    S.mute = !!s.mute;
    if (S.lastV == null) { S.lastV = v; let g = 1; while (g < GEARS.length && gearRpm(v, g) > 2200) g++; S.gear = g; }
    S.acc += (((v - S.lastV) / Math.max(1e-3, dt)) - S.acc) * Math.min(1, dt * 8); S.lastV = v;
    S.shiftT -= dt; S.cut = Math.max(0, S.cut - dt); S.blip = Math.max(0, S.blip - dt);
    if (S.revT > 0 && (S.revT -= dt) <= 0) S.blip = 0.5;
    // the automatic: lazy at a cruise, late flat out; a kick-down when the foot goes in at speed
    if (v > 0.5 && S.shiftT <= 0) {
      const r = gearRpm(v, S.gear), upAt = gas > 0.85 ? 4600 : gas > 0.3 ? 2600 : 1900;
      if (S.gear < GEARS.length && r > upAt) { S.gear++; S.shiftT = 0.7; S.cut = gas > 0.3 ? 0.09 : 0; }
      else if (S.gear > 1 && (r < 1150 || (gas > 0.85 && !S.kick && gearRpm(v, S.gear - 1) < 4300))) { S.gear--; S.shiftT = 0.6; S.blip = gas > 0.5 ? 0.18 : 0; if (gas > 0.85) S.kick = true; }
    } else if (v <= 0.5) S.gear = 1;
    if (gas < 0.5) S.kick = false;
    // the revs: the gear's, plus the converter's slip (a flare on a hard launch), a blip, the idle's hunt
    S.huntT -= dt; if (S.huntT <= 0) { S.huntT = 0.35 + Math.random() * 0.6; S.hunt = (Math.random() - 0.5) * 60; }
    const slip = gas * (STALL - IDLE) * Math.max(0, 1 - v / 9) + gas * 300;
    let target = Math.max(IDLE + S.hunt * (1 - gas), gearRpm(v, S.gear) * (vs < -0.3 ? 1.6 : 1) + slip);
    if (S.blip > 0) target += 900 * Math.min(1, S.blip / 0.15);
    target = Math.min(RED, target);
    S.rpm += (target - S.rpm) * Math.min(1, dt / (target > S.rpm ? 0.11 : 0.16));
    // the load: what the engine is giving (the pedal, and the car pulling with it), a little at a cruise
    const want = gas > 0 ? Math.min(1, gas * (0.55 + Math.min(0.45, Math.max(0, S.acc) / 5))) : Math.min(0.08, v / 300);
    S.load += (want - S.load) * Math.min(1, dt / (want > S.load ? 0.08 : 0.22));
    const L = S.cut > 0 ? 0.05 : S.load;
    // the pops: lifting off from the revs, a string of them; coasting down in gear, a few more
    if (S.prevGas > 0.45 && gas < 0.1 && S.rpm > 2200 && on) { S.popsLeft = 3 + Math.floor(Math.random() * 5); S.popT = 0.05; }
    S.prevGas = gas;
    if (S.popsLeft > 0 && (S.popT -= dt) <= 0) { pop(0.7 + Math.random() * 0.5); S.popsLeft--; S.popT = 0.05 + Math.random() * 0.17; }
    if (gas < 0.05 && S.rpm > 1700 && v > 4 && on) { S.coastPop -= dt; if (S.coastPop <= 0) { S.coastPop = 0.25 + Math.random() * 0.9; if (Math.random() < 0.5) pop(0.35 + Math.random() * 0.3); } }
    // the banks: pitched by the revs, crossfaded between their own speeds (equal power)
    const rpm = S.rpm;
    for (let i = 0; i < banks.length; i++) {
      const b = banks[i]; ramp(b.src.playbackRate, rpm / b.ref, 0.03);
      const lo = BANKS[i - 1], hi = BANKS[i + 1];
      let w = 1;
      if (lo != null && rpm < b.ref) w = Math.sin(Math.max(0, Math.min(1, (rpm - lo) / (b.ref - lo))) * Math.PI / 2);
      if (hi != null && rpm > b.ref) w = Math.cos(Math.max(0, Math.min(1, (rpm - b.ref) / (hi - b.ref))) * Math.PI / 2);
      if (i === banks.length - 1 && rpm > b.ref) w = 1;
      if (i === 0 && rpm < b.ref) w = 1;
      ramp(b.g.gain, w, 0.04);
    }
    ramp(lp.frequency, 260 + rpm * 0.22 + L * (900 + rpm * 0.35), 0.05);
    ramp(dryG.gain, 0.75 - 0.35 * L, 0.05); ramp(wetG.gain, 0.25 + 0.6 * L, 0.05);
    ramp(throat.gain, 2 + 5 * L, 0.08);
    ramp(rumG.gain, on * (0.10 + 0.25 * L) * Math.min(1, 0.5 + rpm / 3000), 0.08);
    ramp(level.gain, on * (S.mute ? 0.4 : 1) * (0.55 + 0.5 * L) * (S.cut > 0 ? 0.6 : 1), S.cut > 0 ? 0.015 : 0.05);
    S.stuck = 0;
    return S;
  }
  function stop(t = now()) {
    stopped = true;
    try { level.gain.setTargetAtTime(0, t, 0.05); } catch {}
    for (const b of banks) try { b.src.stop(t + 0.3); } catch {}
    try { rum.stop(t + 0.3); } catch {}
    if (M.live) setTimeout(() => { try { level.disconnect(); } catch {} }, 600);
  }
  return { update, stop, rev(delay = 0) { S.revT = Math.max(0.001, delay); }, state: S, ready, get loaded() { return loadedN === BANKS.length; } };
}
