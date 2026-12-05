// Mog City story runner: DOUG'S RADIO DIRECTIONS, the WILD GOOSE CHASE (a pack's `goosechase` step; Goonstown Act II,
// OWNER AMENDMENTS 2 point 3 and the OWNER ANSWERS of 4 Dec). Det. Doug runs Jake round San Francisco by radio, every lead
// wrong on purpose (it keeps him off the evidence and puts him at each rampage just after it: the news "Hotel Guy seen
// at ..."), while Dana's clues on the women's calls point somewhere else. Each STOP is its own kind of play:
//   timed      a drive across the city against the women's clock (the taunt's rule, or the stop's own secs)
//   chase      after the white car (a `rampage` step: its goal and the pursuit)
//   rescue     a crowd to protect (a `rampage` step, goal protect: R3's market)
//   intercept  cut the crew off (a `rampage` step, goal intercept: R5)
//   fight      the men left as a trap (the existing `fight` step)
//   puzzle     a PUZZLE CALL: a choice keyed to Dana's words; the right answer is where her clue points, against Doug's
//              wrong lead (act2-rules.js puzzlePick), and the drive there. With a `replay` (M09.puzzle, V2.2) Jake replays
//              the recorded call and taps what matters (puzzle-replay.js): the chime tapped sets chimeFound and plays
//              BRANCH A, missed BRANCH B (`branch: { A: [items], B: [items] }`, then `join`), both on to Dana's place;
//              an item is a line { who, text, radio, phone }, { taunt }, { register: { text, secs } } (the Clift's
//              register cut-in) or { deadline: { secs, flag } } (the women's live-screen clock, run into the next drive)
// A stop's `byBranch: { A: {...}, B: {...} }` is laid over it once the branch is known (M09.laundromat's tablet line);
// `tauntAt: 'before'` rings its call before the play (the tablet before the fight).
// At each stop: Doug's radio first, the play, a taunt call if the stop has one, then the women's CALLING CARD (avocado.js:
// the avocado and its reveal). Fail-forward: every outcome is flags and costs (act2-rules.js stopOutcome), never a fail.
//   runGoose(R, d, t) -> { stops: [{ id, play, key, flags, late }], flags }
import { normStop, stopOutcome, puzzlePick } from './act2-rules.js';
import { act2Hud } from './act2-hud.js';
import { runCard } from './avocado.js';
import { runTaunt } from './taunt.js';
import { runReplay, registerCard } from './puzzle-replay.js';

export async function runGoose(R, d, t) {
  const { W } = R;
  const stops = (d.stops || []).map(normStop);
  const G = W.act2 = { ...(W.act2 || {}), goose: { id: d.id || null, stop: null, i: -1, of: stops.length, log: [], flags: [] } };
  const note = (...a) => { G.goose.log.push([+(performance.now() / 1000).toFixed(1), ...a]); R.M?.()?.log?.push(['goose', ...a]); };
  const hud = act2Hud(W);
  // (no subtitles by default (the owner): Doug's radio and the rest, unless the player turned them on)
  document.body.classList.add('a2-nosubs'); if (!document.getElementById('a2-css-goose')) { const c = document.createElement('style'); c.id = 'a2-css-goose'; c.textContent = 'body.a2-nosubs:not(.wg-subs) #wg .wg-sub { visibility: hidden !important; }'; document.head.appendChild(c); }
  const out = [];
  const setFlags = (flags, meters) => {
    try { const st = R.M?.()?.state; if (st) { st.flags = st.flags || {}; for (const f of flags) st.flags[f] = true; } } catch {}
    for (const [m, v] of Object.entries(meters || {})) try { R.applySet?.({ meters: { [m]: { add: v } } }); } catch {}
    G.goose.flags.push(...flags);
  };
  const radio = async (lines) => { for (const l of lines) await R.sayLine(R.castName(l.who) || l.who, l.text, t, { radio: l.radio !== false }); };
  // (a branch's items, in order: lines, a call, the register, the deadline)
  const runItems = async (items) => {
    for (const it of items || []) {
      if (!it || typeof it !== 'object') continue;
      if (it.taunt) await runTaunt(R, { type: 'taunt', ...it.taunt }, t);
      else if (it.register) { note('register'); await registerCard(R, it.register.text, it.register.secs || 3.2, t); }
      else if (it.deadline) { const dl = it.deadline; G.goose.deadline = dl.secs; note('deadline', dl.secs); hud.timer(dl.secs, { onEnd: () => { G.goose.late = 'deadline'; setFlags([dl.flag || 'live_screen_late']); } }); }
      else if (it.text) await R.sayLine(R.castName(it.who) || it.who, it.text, t, it.phone ? { phone: true } : it.radio ? { radio: true } : {});
    }
  };
  for (const [i, s0] of stops.entries()) {
    const s = G.goose.branch && s0.byBranch?.[G.goose.branch] ? { ...s0, ...s0.byBranch[G.goose.branch] } : s0;
    G.goose.i = i; G.goose.stop = s.id; G.goose.play = s.play;
    note('stop', s.id, s.play, s.lead, s.wrong);
    let to = s.to, result = { key: 'done' };
    // Doug's directions (or, on a puzzle stop, his lead against her words)
    if (s.play === 'puzzle') {
      const z = s.puzzle || {};
      await radio(s.radio);
      if (z.taunt) await runTaunt(R, { type: 'taunt', ...z.taunt }, t);
      if (z.replay || z.branch) {
        // (the replay: the chime tapped or missed picks the branch; both go on to Dana's place, fail-forward)
        G.goose.puzzle = 'replay'; G.goose.state = 'replay';
        const rp = z.replay ? await runReplay(R, z.replay, t) : { found: false, words: [] };
        const br = rp.found ? 'A' : 'B'; G.goose.branch = br; note('branch', br, rp.words);
        setFlags(rp.found ? ['chimeFound'] : ['chime_missed']);
        try { const st = R.M?.()?.state; if (st) { st.vars = st.vars || {}; st.vars.chimeFound = rp.found; } } catch {}
        G.goose.state = 'branch';
        await runItems(z.after); await runItems(z.branch?.[br]); await runItems(z.join);
        const dana = (z.options || []).find((o) => o.from === 'dana');
        to = dana?.to ?? s.to ?? null; result = { key: 'heard' }; G.goose.puzzle = 'right';
        setFlags(puzzlePick({ ...z, id: s.id }, (z.options || []).indexOf(dana)).flags);
      } else {
      G.goose.puzzle = 'choosing';
      const r = await R.choose({ prompt: z.prompt || 'Where is she?', who: 'Jake', options: z.options.map((o) => ({ text: o.text })), timeout: z.timeout || 0, default: z.options.findIndex((o) => o.from === 'doug') }, t).catch((e) => { throw e; });
      const pick = R.M?.()?.log?.slice().reverse().find((e) => e[0] === 'choice')?.[2];
      const p = puzzlePick({ ...z, id: s.id }, Number.isInteger(pick) && pick >= 0 ? pick : z.options.findIndex((o) => o.from === 'doug'));
      G.goose.puzzle = p.right ? 'right' : 'wrong'; note('puzzle', p.from, p.right);
      setFlags(p.flags);
      to = p.to; result = { key: p.right ? 'heard' : 'misled' };
      if (p.right && z.rightLine) await R.sayLine(R.castName(z.rightLine.who) || z.rightLine.who, z.rightLine.text, t, {});
      if (!p.right && z.wrongLine) await R.sayLine(R.castName(z.wrongLine.who) || z.wrongLine.who, z.wrongLine.text, t, { radio: true });
      void r;
      }
    } else await radio(s.radio);
    // the drive there (against the clock: the women's rule, or this stop's own)
    if (to != null && s.drive !== false) {
      const secs = s.play === 'timed' ? (s.secs || null) : null;
      // (C4.7, the owner 5 Dec: "clock starts without ability to move". A fair start, as Mission 2's (rules.js): the clock
      // waits till he is at the wheel, out of any cutscene, and rolling (over 2.5 m/s), or 10 s at the wheel with control)
      const runningFromCall = !secs && hud.timerLeft() != null;
      let fair = null;
      if (secs) {
        let atWheel = 0, last = performance.now();
        fair = setInterval(() => {
          const tt = performance.now(), dt = (tt - last) / 1000; last = tt;
          const cm = W.app && W.app.controllerManager, inCar = cm ? cm.activeMode === 'car' : !!W.inCar;
          if (!inCar || W.cutscene) { atWheel = 0; return; }
          atWheel += dt;
          if (Math.abs((W.car && W.car.speed) || 0) > 2.5 || atWheel > 10) { clearInterval(fair); fair = null; hud.timer(secs, { onEnd: () => { G.goose.late = s.id; } }); note('clock-start', Math.round(atWheel * 10) / 10); }
        }, 100);
      }
      G.goose.state = 'drive';
      try { await R.run({ type: 'drive', to, id: `${s.id}-drive`, objective: s.objective || undefined, radius: s.radius || 14, stop: s.stopAtEnd === false ? false : undefined }, t); }
      finally { if (fair) clearInterval(fair); }
      const left = hud.timerLeft();
      result.late = left != null && left <= 0;
      if (secs || runningFromCall) { note('clock', left != null ? Math.round(left) : null, result.late); hud.timer(null); }
    }
    // (a call before the play: the tablet ringing on the laundromat's table before the fight)
    if (s.taunt && s.tauntAt === 'before') await runTaunt(R, { type: 'taunt', ...s.taunt }, t);
    // the play itself
    G.goose.state = s.play;
    if (s.play === 'chase' || s.play === 'rescue' || s.play === 'intercept') {
      const r = await R.run({ type: 'rampage', ...s.rampage }, t);
      result.key = r?.outcome || 'done';
    } else if (s.play === 'fight') {
      try { await R.run({ type: 'fight', ...s.fight }, t); result.key = 'won'; } catch (e) { if (e && e.name === 'Fail') { result.key = 'lost'; } else throw e; }
    }
    // a call at the stop (the women ringing as he gets there: always a step ahead)
    if (s.taunt && s.tauntAt !== 'before') await runTaunt(R, { type: 'taunt', ...s.taunt }, t);
    // the calling card
    if (s.card) { G.goose.state = 'card'; try { await runCard(R, { ...s.card, id: s.id }, t); } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[goose] card', e); } }
    // the outcome: flags (and the news when Doug's lead put him at a scene)
    const o = stopOutcome(s, result);
    setFlags(o.flags, o.meters);
    if (o.news && s.newsLine !== false) { G.goose.news = o.news; note('news', o.news); if (s.anchor) await R.sayLine(R.castName('News anchor') || 'News anchor', s.anchor, t, { radio: true }).catch(() => {}); }
    out.push({ id: s.id, play: s.play, key: o.key, flags: o.flags, late: !!result.late, ...(G.goose.branch ? { branch: G.goose.branch } : {}) });
    for (const l of s.after || []) await R.sayLine(R.castName(l.who) || l.who, l.text, t, { radio: !!l.radio });
  }
  G.goose.state = 'done'; G.goose.result = out; document.body.classList.remove('a2-nosubs');
  hud.clear();
  return { stops: out, flags: G.goose.flags };
}
