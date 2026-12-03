// Mog City (Goonstown B1): the crash bank, Low Sun's recorded crash sounds played through Mog City's mixer. Vehicle
// model and sound effects from Low Sun by Lovis Odin (github.com/Nizm/low-sun), used with permission of the author; not
// covered by Low Sun's MIT licence (assets/lowsun/NOTICE.md). The mixing rules (which impact by how hard, glass and
// debris after a big one, the slow motion's whoosh in and out, every world sound pitched down while the clock is slow)
// follow Low Sun's audio.js event()/update().
//   const bank = createBank(W); bank.load()   fetched and decoded once he first drives (never before play)
//   bank.hit({ pos, vol | k })   a crunch by how hard (vol = closing speed / 16, as crash/index.js asks for 'carHit')
//   bank.beat(sev, pos)           the boost crash's own layers: the heaviest impact, glass, debris, a roll
//   bank.update(sl)               every frame: the game clock's rate (1 full speed): the playing sounds pitched, the whoosh
//   bank.loopBuf(name)            a decoded engine loop (moteur_*), for the coupe in traffic (lazy: bank.engines())
// Every sound is a name in Mog City's own sound table (wagmi/audio/sounds.js, 'ls:<name>'), so it is placed against the
// camera, reverberated and voice-limited as the rest of the game's.
import { SOUNDS, META } from '../audio/sounds.js';

const BASE = new URL('../../assets/lowsun/sounds/', import.meta.url).href;
const CRASH = ['choc_fort_1', 'choc_fort_2', 'choc_fort_3', 'choc_moyen_1', 'choc_moyen_2', 'choc_leger_1', 'choc_leger_2',
  'verre_1', 'verre_2', 'debris', 'tonneau_1', 'tonneau_2', 'raclement', 'crissement', 'frein', 'ralenti_entree', 'ralenti_sortie', 'explosion_1', 'explosion_2', 'feu'];
export const ENGINES = ['moteur_ralenti', 'moteur_bas', 'moteur_moyen', 'moteur_haut', 'passage_1', 'passage_2'];
// (each engine loop's measured fundamental, Hz: Low Sun's sons.json f0)
export const ENGINE_F0 = { moteur_ralenti: 112.8, moteur_bas: 112.4, moteur_moyen: 84.0, moteur_haut: 243.2 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createBank(W) {
  const buf = {}, active = new Set(), last = {};
  let loading = null, engines = null, slVu = 1;
  const B = { ready: false, bytes: 0, played: {}, loadMs: 0 };
  const q = (sl) => 0.42 + 0.58 * sl; // (the pitch of the world's sounds at clock rate sl)
  // a decoded buffer as a sound of the table: its own source, pitched by the clock, tracked so the slow motion can bend it
  const register = (name) => {
    const key = 'ls:' + name;
    if (SOUNDS[key]) return;
    SOUNDS[key] = (M, out, o, t) => {
      const b = buf[name]; if (!b) return 0.1;
      const s = M.ctx.createBufferSource(); s.buffer = b;
      const rate = o.rate || 1, film = !!o.film;
      s.playbackRate.value = rate * (film ? 1 : q(W.time ? W.time.scale : 1));
      s.connect(out); s.start(t);
      if (!film) { const a = { s, rate }; active.add(a); s.onended = () => active.delete(a); }
      return b.duration / Math.max(0.3, rate * 0.42) + 0.1;
    };
    META[key] = { max: /^choc_fort|^verre|^debris/.test(name) ? 3 : 4, ref: 14, far: 320 };
  };
  async function fetchAll(names) {
    const ctx = W.audio?.ctx; if (!ctx) throw new Error('no audio');
    await Promise.all(names.map(async (n) => {
      if (buf[n]) return;
      try {
        const r = await fetch(BASE + n + '.mp3'); if (!r.ok) throw new Error(r.status);
        const a = await r.arrayBuffer(); B.bytes += a.byteLength;
        buf[n] = await new Promise((ok, ko) => ctx.decodeAudioData(a, ok, ko));
        register(n);
      } catch (e) { console.warn('[crash bank] missing', n, e); }
    }));
  }
  B.load = () => {
    if (loading) return loading;
    const t0 = performance.now();
    loading = fetchAll(CRASH).then(() => { B.ready = Object.keys(buf).length > 0; B.loadMs = Math.round(performance.now() - t0); console.log(`[crash bank] ${Object.keys(buf).length} sounds, ${Math.round(B.bytes / 1024)} KB, ${B.loadMs} ms`); })
      .catch((e) => { loading = null; console.warn('[crash bank]', e); });
    return loading;
  };
  B.engines = () => engines || (engines = fetchAll(ENGINES).then(() => true).catch(() => { engines = null; return false; }));
  B.loopBuf = (n) => buf[n] || null;
  const one = (base, n) => `${base}_${1 + Math.floor(Math.random() * n)}`;
  const free = (key, gap) => { const t = performance.now() / 1000; if (t - (last[key] || -9) < gap) return false; last[key] = t; return true; };
  const play = (name, o = {}) => { if (!buf[name]) return null; B.played[name] = (B.played[name] || 0) + 1; return W.audio?.play?.('ls:' + name, o) || null; };
  B.play = play;
  // a crunch by how hard (k 0..1, Low Sun's choc: closing speed / 28); true when it played (else the game's own crunch)
  B.hit = (o = {}) => {
    if (!B.ready) return false;
    const k = o.k != null ? clamp((o.k - 0.5) * 2 * 16 / 28, 0, 1.2) : clamp((o.vol ?? 0.5) * 16 / 28, 0, 1.2);
    const pos = o.pos, r = 0.92 + Math.random() * 0.16;
    if (k >= 0.62) {
      if (!free('fort', 0.3)) return true;
      play(one('choc_fort', 3), { pos, vol: 0.85 + 0.4 * k, rate: r });
      play(one('verre', 2), { pos, vol: 0.55 * k, rate: r, delay: 0.06 + Math.random() * 0.1 });
      play('debris', { pos, vol: 0.5 * k, rate: r, delay: 0.35 });
    } else if (k >= 0.3) {
      if (!free('moyen', 0.16)) return true;
      play(one('choc_moyen', 2), { pos, vol: 0.6 + 0.65 * k, rate: r });
      if (k > 0.45 && Math.random() < 0.6) play(one('verre', 2), { pos, vol: 0.4 * k, rate: r, delay: 0.05 });
    } else if (free('leger', 0.12)) play(one('choc_leger', 2), { pos, vol: 0.45 + 1.3 * k, rate: r });
    return true;
  };
  // the boost crash's own layers on top of its crunch: the heaviest impact twice over, the glass raining, the debris, the
  // metal scraping along, and a roll when the hit car goes over
  B.beat = (sev, pos, { roll = false } = {}) => {
    if (!B.ready) return;
    const k = clamp(sev / 30, 0.6, 1.3);
    play(one('choc_fort', 3), { pos, vol: 1.1 * k, rate: 0.86 + Math.random() * 0.08 });
    play(one('verre', 2), { pos, vol: 0.75 * k, rate: 0.95, delay: 0.09 });
    play('debris', { pos, vol: 0.7 * k, delay: 0.42 });
    play('raclement', { pos, vol: 0.5 * k, delay: 0.15 });
    if (roll) play(one('tonneau', 2), { pos, vol: 0.85 * k, delay: 0.3 });
  };
  // every frame: the world's sounds pitched down with the clock (the whoosh as it dips and as it comes back up)
  B.update = (sl) => {
    if (!B.ready) return;
    if (sl < 0.6 && slVu >= 0.6) play('ralenti_entree', { vol: 0.9, film: true, bus: 'voice' });
    if (sl > 0.8 && slVu <= 0.8) play('ralenti_sortie', { vol: 0.55, film: true, bus: 'voice' });
    if (Math.abs(sl - slVu) > 1e-3) {
      const ctx = W.audio?.ctx, t = ctx ? ctx.currentTime : 0, k = q(sl);
      for (const a of active) try { a.s.playbackRate.setTargetAtTime(a.rate * k, t, 0.05); } catch {}
    }
    slVu = sl;
  };
  // (B2) a loop placed in the world, as the fire's: its level by the distance to the camera, its pan by the bearing,
  // pitched with the clock like the rest; { set({ pos, vol }), stop(secs) }
  B.loopAt = (name, pos) => {
    const ctx = W.audio?.ctx, b = buf[name]; if (!ctx || !b || !W.audio.bus) return null;
    const s0 = ctx.createBufferSource(); s0.buffer = b; s0.loop = true;
    const g = ctx.createGain(); g.gain.value = 0; const pn = ctx.createStereoPanner();
    s0.connect(g); g.connect(pn); pn.connect(W.audio.bus.sfx); s0.start(0, Math.random() * b.duration);
    const a = { s: s0, rate: 1 }; active.add(a);
    let P = pos, V = 1;
    const place = () => {
      const cam = W.app.cameraSystem.camera, t = ctx.currentTime, dx = P[0] - cam.position.x, dz = P[2] - cam.position.z, d = Math.hypot(dx, dz) || 1;
      const e = cam.matrixWorld.elements, side = (dx * e[0] + dz * e[2]) / d;
      g.gain.setTargetAtTime(V * Math.min(1, 8 / Math.max(8, d)), t, 0.15); pn.pan.setTargetAtTime(clamp(side, -0.9, 0.9), t, 0.1);
    };
    place();
    return { set(o = {}) { if (o.pos) P = o.pos; if (o.vol != null) V = o.vol; place(); }, stop(secs = 1) { try { g.gain.setTargetAtTime(0, ctx.currentTime, secs / 3); setTimeout(() => { try { s0.stop(); } catch {} active.delete(a); }, secs * 1000 + 200); } catch {} } };
  };
  B.stats = () => ({ ready: B.ready, sounds: Object.keys(buf).length, kb: Math.round(B.bytes / 1024), loadMs: B.loadMs, played: { ...B.played }, active: active.size });
  return B;
}
