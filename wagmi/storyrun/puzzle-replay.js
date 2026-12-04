// Mog City story runner: M09.puzzle's REPLAY (Goonstown Act II, ACT2-STAGING-NOTES N: "Screen-record replay + puzzle mode
// + branch"). After the puzzle call Jake replays his screen recording and taps what matters: WORD chips for Dana's line
// (fourteen, weeks, thirteen, years, counting; fourteen and thirteen are the ones that count) and one SOUND chip, the
// Clift's elevator chime, heard clean in the gap Dana left after "counting". Tapping the chime sets chimeFound (BRANCH A:
// the Ocampo call, the register, the live-screen deadline); missing it is BRANCH B (the original decode). Fail-forward.
//   runReplay(R, z, t) -> { found, words: [tapped], heard: s (the chime's time) }
//   registerCard(R, text, secs, t): the Clift's register on Ocampo's desk screen, a cut-in (BRANCH A)
// ?autochime=1 taps the chime as it rings (a proof run of BRANCH A); ?autochoose taps the two numbers.
import { clueAudio } from './clue-audio.js';
import { cutOn } from './rampage-extra.js';

const CSS = `#a2-replay { position: fixed; left: 50%; bottom: 9vh; transform: translateX(-50%); z-index: 34; display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 14px 16px 12px; border-radius: 18px; background: rgba(10,11,14,.78); color: #F3F1EA; font: 600 15px system-ui, sans-serif; box-shadow: 0 10px 40px rgba(0,0,0,.45); max-width: 94vw; }
#a2-replay .hd { display: flex; align-items: center; gap: 8px; font-size: 12px; letter-spacing: .14em; opacity: .8; }
#a2-replay .hd svg { width: 16px; height: 16px; } #a2-replay .bar { width: 100%; height: 3px; border-radius: 2px; background: rgba(255,255,255,.15); overflow: hidden; } #a2-replay .bar i { display: block; height: 100%; width: 0; background: #F3F1EA; }
#a2-replay .row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
#a2-replay button { all: unset; cursor: pointer; padding: 8px 13px; border-radius: 999px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.18); transition: background .15s, transform .1s; }
#a2-replay button.now { border-color: #F3F1EA; } #a2-replay button.on { background: #F3F1EA; color: #111; } #a2-replay button:active { transform: scale(.96); }
#a2-replay button.snd { display: flex; align-items: center; gap: 6px; } #a2-replay button.snd svg { width: 18px; height: 18px; }
#a2-replay button.snd.ring { animation: a2ring .5s ease-in-out 3; } @keyframes a2ring { 50% { box-shadow: 0 0 0 6px rgba(243,241,234,.25); } }
#a2-replay.phone { padding: 10px; bottom: 6vh; } #a2-replay.phone .hd span, #a2-replay.phone button.snd span { display: none; }
#a2-register { position: fixed; inset: 0; z-index: 41; display: flex; align-items: center; justify-content: center; background: #05070B; opacity: 0; transition: opacity .35s; pointer-events: none; }
#a2-register.on { opacity: 1; } #a2-register .scr { width: min(86vw, 880px); padding: 3.2vmin 3.6vmin; border-radius: 6px; background: linear-gradient(#0E2236, #0A1A2B); border: 2px solid #213B57;
  color: #CFE3F5; font: 500 clamp(13px, 2.1vmin, 20px) "Courier New", monospace; box-shadow: 0 0 60px rgba(60,140,220,.18) inset; filter: blur(.2px); }
#a2-register .scr .t { color: #7FA9CF; font-size: .8em; letter-spacing: .12em; margin-bottom: 1.6vmin; } #a2-register .scr .r { padding: .7vmin 0; border-top: 1px solid rgba(127,169,207,.18); opacity: .55; }
#a2-register .scr .r.hl { opacity: 1; background: rgba(229,72,77,.16); color: #FFE7E7; font-weight: 700; padding-left: 1vmin; }`;
const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const css = () => { if (!document.getElementById('a2-replay-css')) { const s = document.createElement('style'); s.id = 'a2-replay-css'; s.textContent = CSS; document.head.appendChild(s); } };
const phoneNow = () => !!(window.NYC?.quality?.tier === 'phone' || window.NYC?.quality?.phone || document.body.classList.contains('touch-enabled'));
const Q = () => new URLSearchParams(globalThis.location?.search || '');

/** the replay: its words lit in turn as the recording plays (`wordSecs` each), the chime `chimeAfter` s after the last,
 *  the panel up `secs` in all (or until both numbers and the chime are tapped) */
export async function runReplay(R, z = {}, t) {
  css();
  const { W } = R;
  const words = Array.isArray(z.words) && z.words.length ? z.words : ['fourteen', 'weeks', 'thirteen', 'years', 'counting'];
  const need = Array.isArray(z.need) ? z.need : ['fourteen', 'thirteen'];
  const wordSecs = z.wordSecs || 0.55, lead = z.lead ?? 0.8, chimeAt = lead + words.length * wordSecs + (z.chimeAfter ?? 0.3), secs = Math.max(chimeAt + 3, z.secs || 10);
  const el = document.createElement('div'); el.id = 'a2-replay'; if (phoneNow()) el.className = 'phone';
  el.innerHTML = `<div class="hd">${PLAY}<span>SCREEN RECORDING · DANA</span></div><div class="bar"><i></i></div><div class="row">${words.map((w, i) => `<button data-w="${i}">${w}</button>`).join('')}</div><div class="row"><button class="snd" data-snd="chime">${BELL}<span>sound</span></button></div>`;
  document.body.appendChild(el);
  const st = W.act2 = W.act2 || {}; st.replay = { state: 'play', tapped: [], chime: false, heardAt: null };
  const tapped = new Set(); let found = false, heard = false;
  const tap = (b) => { if (b.dataset.snd) { if (!heard) return; found = true; b.classList.add('on'); st.replay.chime = true; } else { const w = words[+b.dataset.w]; if (tapped.has(w)) { tapped.delete(w); b.classList.remove('on'); } else { tapped.add(w); b.classList.add('on'); } st.replay.tapped = [...tapped]; } };
  el.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (b) { e.preventDefault(); tap(b); } });
  const C = clueAudio(W), t0 = performance.now(), bar = el.querySelector('.bar i'), btn = [...el.querySelectorAll('button[data-w]')], snd = el.querySelector('button.snd');
  const auto = Q(), autoChime = auto.has('autochime') && auto.get('autochime') !== '0', autoWords = auto.has('autochoose');
  let lit = -1;
  try {
    await R.wait(() => {
      const u = (performance.now() - t0) / 1000;
      bar.style.width = `${Math.min(100, (u / secs) * 100).toFixed(1)}%`;
      const k = u < lead ? -1 : Math.floor((u - lead) / wordSecs);
      if (k !== lit) { lit = k; btn.forEach((b, i) => b.classList.toggle('now', i === k)); if (autoWords && need.includes(words[k])) tap(btn[k]); }
      // (the chime: clean, unmasked, the clearest of the act (N3), in the gap after "counting")
      if (!heard && u >= chimeAt) { heard = true; st.replay.heardAt = +u.toFixed(2); snd.classList.add('ring'); try { C.play('chime', { gain: z.gain ?? 0.12, via: 'phone' }); } catch {} if (autoChime) setTimeout(() => tap(snd), 450); }
      if (found && need.every((w) => tapped.has(w))) return u > chimeAt + 0.8;
      return u >= secs;
    }, t);
  } finally { el.remove(); }
  st.replay.state = 'done'; st.replay.found = found;
  return { found, words: [...tapped], heard: +chimeAt.toFixed(2) };
}

/** BRANCH A's cut-in: the register screen on the day desk, its one row lit (no clock on it) */
export async function registerCard(R, text = '1413 · MEGA CORP BLOCK · VIP · PRIVACY REQUESTED', secs = 3.2, t) {
  css();
  const { W } = R;
  const rows = ['1409 · LEISURE · 2 ADULTS · CHECK-OUT SUN', '1410 · ---- · VACANT CLEAN', '1411 · GROUP · TECH SUMMIT · LATE CHECK-OUT', '1412 · ---- · LONG STAY · DO NOT DISTURB', text, '1414 · ---- · VACANT DIRTY'];
  const el = document.createElement('div'); el.id = 'a2-register';
  el.innerHTML = `<div class="scr"><div class="t">CLIFT · FRONT DESK · FLOOR 14</div>${rows.map((r) => `<div class="r${r === text ? ' hl' : ''}">${r}</div>`).join('')}</div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  cutOn(W, true); W.act2 = W.act2 || {}; W.act2.register = 'on';
  try { await R.delay(secs, t); } finally { el.classList.remove('on'); setTimeout(() => el.remove(), 400); cutOn(W, false); W.act2.register = 'done'; }
}
