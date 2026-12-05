// Mog City story runner: Goonstown Act II's small HUD: the women's TIMER (a stopwatch and its seconds, from a taunt call's
// rule), HEAT (a light bar and its pips: police attention while Jake is wanted) and COVER (an eye on Doug's band: in it,
// too close, too far). Icons only on a phone: no text over the city (the owner's rule); a desktop adds a short word.
// Its model is act2-rules.js hudModel; this only draws it. One element, top left under the mission's objective, clear of
// the call's picture (top right), the map (a corner) and the phone: top centre, under the turn banner.
//   const H = act2Hud(W)   H.timer(secs | null, { onEnd })   H.heat(level | null)   H.cover({ state, k } | null)   H.clear()
import { hudModel, timerText } from './act2-rules.js';

const ICON = {
  // (the women's clock: a tomato kitchen timer, ACT2-STAGING-NOTES 2 rule 5: it matches R3's prop)
  stopwatch: '<svg viewBox="0 0 24 24" width="22" height="22"><ellipse cx="12" cy="13.8" rx="8.6" ry="7.6" fill="#E2462F"/><ellipse cx="9" cy="11.5" rx="2.2" ry="1.4" fill="#FF8A6E" opacity=".7"/><path d="M12 6.6c-1.2-1.8-3.2-2.1-4.4-1.6 1.6.3 2.6 1 3.2 2.1M12 6.6c1.2-1.8 3.2-2.1 4.4-1.6-1.6.3-2.6 1-3.2 2.1M12 6.8V3.6" stroke="#3E8E3A" stroke-width="1.8" fill="#4CAF50" stroke-linecap="round"/><path d="M12 9.8v4l2.6 1.6" stroke="#FFF4EE" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>',
  siren: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 17v-5a5.5 5.5 0 0 1 11 0v5"/><path d="M4.5 17h15v3h-15z"/><path d="M12 2.5v2M3.2 6.2l1.4 1.4M20.8 6.2l-1.4 1.4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};
const CSS = `
#a2-hud { position: fixed; left: 50%; top: 70px; transform: translateX(-50%); z-index: 22; display: flex; flex-direction: row; align-items: center; gap: 8px; pointer-events: none; font: 700 20px/1 'Barlow Condensed', system-ui, sans-serif; letter-spacing: .06em; color: #F4F1EA; }
body.touch-enabled #a2-hud { top: 64px; gap: 6px; font-size: 17px; }
body.wg-cine #a2-hud, body.wg-vcall #a2-hud { opacity: 0; }
/* (over a taunt call's takeover: above the phone's frame and its dimmed city, at the top) */
body.a2-takeover #a2-hud { top: 16px; z-index: 40; opacity: 1; }
body.a2-takeover.touch-enabled #a2-hud { top: 10px; }
#a2-hud .it { display: flex; align-items: center; gap: 7px; padding: 5px 9px 5px 7px; border-radius: 11px; background: rgba(8,10,14,0.58); box-shadow: 0 1px 8px rgba(0,0,0,.25); transition: color .2s, background .2s; }
#a2-hud .it svg { flex: none; }
#a2-hud .it small { font-size: 13px; font-weight: 600; letter-spacing: .12em; color: rgba(244,241,234,.7); }
#a2-hud .it.timer { font-size: 30px; padding: 7px 13px 7px 9px; gap: 9px; }
#a2-hud .it.timer svg { width: 32px; height: 32px; }
body.touch-enabled #a2-hud .it.timer { font-size: 24px; }
body.touch-enabled #a2-hud .it.timer svg { width: 26px; height: 26px; }
#a2-hud .it.urgent { color: #FFE14A; background: rgba(110,14,14,0.78); animation: a2pulse 1s ease-in-out infinite; transform-origin: center center; }
@keyframes a2pulse { 0%, 100% { transform: scale(1); box-shadow: 0 0 0 rgba(233,75,75,0); } 50% { transform: scale(1.1); box-shadow: 0 0 18px rgba(233,75,75,.7); } }
#a2-hud .pips { display: flex; gap: 3px; }
#a2-hud .pips i { width: 7px; height: 14px; border-radius: 2px; background: rgba(255,255,255,.18); }
#a2-hud .pips i.on { background: #E94B4B; box-shadow: 0 0 6px rgba(233,75,75,.6); }
#a2-hud .pips i.on:nth-child(2n) { background: #4B7BE9; box-shadow: 0 0 6px rgba(75,123,233,.6); }
#a2-hud .band { position: relative; width: 62px; height: 8px; border-radius: 4px; background: linear-gradient(90deg, #C9463D 0 22%, #3FBF7F 22% 74%, #C9A33D 74%); opacity: .85; }
#a2-hud .band b { position: absolute; top: -4px; width: 4px; height: 16px; margin-left: -2px; border-radius: 2px; background: #fff; box-shadow: 0 0 4px rgba(0,0,0,.6); }
#a2-hud .it.cover-near, #a2-hud .it.cover-far { color: #FFD24A; }
`;

function tick(W, gain) {
  const A = W.audio, ctx = A?.ctx; if (!ctx) return;
  const t = ctx.currentTime + 0.01, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(2300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.03);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(A.bus?.sfx || ctx.destination); o.start(t); o.stop(t + 0.06);
}
export function act2Hud(W) {
  if (W.act2Hud) return W.act2Hud;
  if (!document.getElementById('a2-hud-css')) { const st = document.createElement('style'); st.id = 'a2-hud-css'; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.id = 'a2-hud'; document.body.appendChild(el);
  const phone = () => !!(window.NYC?.quality?.tier === 'phone' || window.NYC?.quality?.phone || document.body.classList.contains('touch-enabled'));
  const st = { heat: null, cover: null, timer: null };
  let raf = 0;
  const draw = () => {
    const tm = st.timer ? { left: Math.max(0, st.timer.end - performance.now() / 1000) } : null;
    const m = hudModel({ phone: phone(), heat: st.heat, cover: st.cover, timer: tm });
    el.innerHTML = m.items.map((x) => {
      if (x.id === 'timer') return `<div class="it timer${x.urgent ? ' urgent' : ''}" data-id="timer">${ICON.stopwatch}<span>${x.value}</span></div>`;
      if (x.id === 'heat') return `<div class="it heat" data-id="heat">${ICON.siren}<span class="pips">${Array.from({ length: x.of }, (_, i) => `<i class="${i < x.pips ? 'on' : ''}"></i>`).join('')}</span>${x.word ? `<small>${x.word}</small>` : ''}</div>`;
      return `<div class="it cover cover-${x.state}" data-id="cover">${ICON.eye}<span class="band"><b style="left:${Math.round(x.k * 100)}%"></b></span>${x.word ? `<small>${x.word}</small>` : ''}</div>`;
    }).join('');
    W.act2HudModel = m;
  };
  const tick = () => {
    raf = 0;
    if (st.timer) {
      const left = st.timer.end - performance.now() / 1000;
      // (the last thirty seconds: a kitchen timer's tick each second, louder at the end)
      const sec = Math.ceil(left); if (left > 0 && left <= 30 && sec !== st.timer.tick) { st.timer.tick = sec; tick(W, sec <= 10 ? 0.22 : 0.12); }
      if (left <= 0 && !st.timer.done) { st.timer.done = true; try { st.timer.onEnd?.(); } catch {} }
    }
    draw();
    if (st.timer || st.heat != null || st.cover) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const api = W.act2Hud = {
    el,
    /** the women's clock: secs from now (null: off). onEnd once at zero (fail-forward: a flag, never a fail) */
    timer(secs, { onEnd = null } = {}) { st.timer = Number.isFinite(secs) ? { end: performance.now() / 1000 + secs, onEnd, secs } : null; draw(); go(); return api; },
    timerLeft: () => (st.timer ? Math.max(0, st.timer.end - performance.now() / 1000) : null),
    heat(level) { st.heat = level == null ? null : level; go(); return api; },
    cover(c) { st.cover = c || null; go(); return api; },
    clear() { st.timer = null; st.heat = null; st.cover = null; draw(); },
    text: (secs) => timerText(secs).text,
  };
  return api;
}
