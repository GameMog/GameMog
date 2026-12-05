// Mog City story runner: GOONSTOWN ACT II's rules (Story V2, OWNER AMENDMENTS 2 "THE WOMEN IN WHITE TAKE DANA" and the
// OWNER ANSWERS of 4 Dec). Plain functions, no three.js and no DOM, so node --test runs them (tests/goonstown-act2.test.mjs):
//   - the TAUNT CALL (taunt.js): a FaceTime from Dana's own phone, a white three-hole balaclava filling the screen (Whiteout,
//     Rocky or Stitch), Whiteout reading a RULE and a TIMER aloud (the timer HUD runs), then Dana's ONE line (her hidden
//     clue), the CLUE LAYERS under it all (the Clift's elevator chime, the lobby piano's one wrong note, Ocampo's voice in
//     a corridor), no subtitles by default
//       { type: 'taunt', id, who: 'Rocky', reader: 'Whiteout', from: 'Dana', office: 'hideout', light,
//         lines: [{ who, text }], rule: { text, secs, label, flag }, dana: { text, clue, points }, clues: [{ kind, at, gain }] }
//   - DOUG'S RADIO DIRECTIONS, the GOOSE CHASE (goosechase.js): a run of stops, each its own kind of play (PLAYS), Doug's
//     lead or Dana's clue (lead), wrong on purpose (wrong: the news "Hotel Guy seen at ..." flag), the avocado calling
//     card at each, fail-forward (every outcome is flags, nothing fails)
//       { type: 'goosechase', id, stops: [{ id, to, name, play, lead, wrong, radio: [{ who, text }], secs, rampage, fight,
//         puzzle: { prompt, words, options: [{ text, to, from: 'dana' | 'doug' }], timeout, replay: { words, need },
//           after, branch: { A: [items], B: [items] }, join }, taunt, tauntAt, byBranch: { A, B }, card, news, outcomes }] }
//   - CLIFT ROOM 1413's beat (wallchime): the elevator chime heard twice, through the phone, then through the wall (later,
//     muffled, low-passed): WALL
//   - the HEAT and COVER HUD's model: icons only on a phone (no text over the city): hudModel
// Nothing here is a real person's or brand's: the hotel is the story's Clift (its own invented lobby), the armoured truck
// Ironbay Armored, the credit union Bayline.

export const WOMEN = Object.freeze(['Whiteout', 'Rocky', 'Stitch']);
// (their look on every call and in person (the owner's model reference, 4 Dec, superseding the white mask shell): WHITE FACE
// PAINT over her own features, her real eyes in dark smoky sockets, the lips near black (wardrobe.js 'face-paint'), her
// identity hidden until Act III's capture (OWNER AMENDMENTS 1); a black ribbed knit BEANIE pulled low, a worn black
// LEATHER jacket with its collar over a dark knit turtleneck, each silhouette her own (WOMEN_LOOK: Whiteout the long coat, Rocky the cropped moto jacket, Stitch the belted
// jacket). The gloves before the leather, so they are leather too)
export const WOMEN_KIT = Object.freeze(['face-paint', 'beanie', 'gloves']);
export const WOMEN_LOOK = Object.freeze({ Whiteout: 'leather-long', Rocky: 'leather-moto', Stitch: 'leather-belted' });
/** a woman's whole kit, in the order it is put on: [] for anyone else */
export const womenKit = (who) => (WOMEN.includes(who) ? [...WOMEN_KIT, WOMEN_LOOK[who]] : []);
// (a world's own masks on them (its cast `wearing`: the C3 white knit balaclava) left off: the paint is their face now)
export const NOT_ON_WOMEN = /^balaclava/;
// (Goonstown C4, Act III's M11: the women CAUGHT and UNMASKED by Doug's task force (OWNER AMENDMENTS 1): a shot's
// act { who, unmask: true } takes the paint, the beanie and any mask off for good (the leather and the gloves stay on:
// they are in custody, not changed). From the mission after the one that unmasks her, she is stood unmasked from the start
// (unmaskedBefore: the pack's own order, so a mission played on its own still knows))
export const UNMASK_OFF = /^(face-paint|beanie|balaclava)/;
export const unmaskedKit = (who) => womenKit(who).filter((k) => !UNMASK_OFF.test(k));
const actsOf = (x, out = []) => { if (!x || typeof x !== 'object') return out; if (Array.isArray(x)) { for (const y of x) actsOf(y, out); return out; }
  if (x.unmask && typeof x.who === 'string') out.push(x.who); for (const k of Object.keys(x)) if (x[k] && typeof x[k] === 'object') actsOf(x[k], out); return out; };
/** the women unmasked by a mission before missions[index] (anything in its steps with { who, unmask: true }) */
export function unmaskedBefore(missions, index) {
  const out = new Set(); (missions || []).slice(0, Math.max(0, index)).forEach((m) => { for (const w of actsOf(m?.steps)) out.add(w); }); return [...out];
}
export const CLUE_KINDS = Object.freeze(['chime', 'piano', 'corridor', 'door', 'hum']);
// (ACT2-STAGING-NOTES section 2's layer names, and its caller ids: w1 Whiteout, w2 Rocky, w3 Stitch)
export const LAYER_ALIAS = Object.freeze({ chime: 'chime', 'piano-miss': 'piano', piano: 'piano', ocampo: 'corridor', corridor: 'corridor', door: 'door' });
export const CALLER_ALIAS = Object.freeze({ w1: 'Whiteout', w2: 'Rocky', w3: 'Stitch', whiteout: 'Whiteout', rocky: 'Rocky', stitch: 'Stitch' });
const womanOf = (v) => (WOMEN.includes(v) ? v : CALLER_ALIAS[String(v || '').toLowerCase()] || null);
// Dana's clues: things only Jake knows (the outline's list) and where each points
export const DANA_CLUES = Object.freeze({
  avocado: 'the grocery run (M01): the avocados',
  thirteen: '"thirteen more years" (the ultrasound)',
  buildings: 'her filings: "four buildings"',
  bed: '"the bed\'s too soft, like yours" (a hotel bed: the Clift)',
  chime: 'the Clift elevator\'s chime behind her',
});
export const PLAYS = Object.freeze(['timed', 'chase', 'rescue', 'fight', 'intercept', 'puzzle']);
export const LEADS = Object.freeze(['doug', 'dana']);
export const TAUNT_DEFAULTS = Object.freeze({ who: 'Rocky', reader: 'Whiteout', from: 'Dana', office: 'hideout', ring: 2.5 });
// the timer a rule sets: 20 s to 4 min, read aloud and shown (icon + seconds)
export const TIMER = Object.freeze({ min: 20, max: 240 });
// the clue layers' levels: faint, about -24 dB under the dialogue (ACT2-STAGING-NOTES B: mixed so they can be missed; gain
// of the voice bus, 0.063 is -24 dB); never louder than LOUDEST. Never under Dana's own words (before or after them)
export const CLUE_GAIN = Object.freeze({ chime: 0.075, piano: 0.06, corridor: 0.06, door: 0.07, hum: 0.05, loudest: 0.12 });
// M09.puzzle's DANA-TIMED CHIME (ACT2-STAGING-NOTES N3, the screenplay's "Dana's victory"): after Whiteout's "Dana. One."
// Dana makes them wait (`pause` s, her eyes past the lens toward the door, the elevator's hum climbing under it), Rocky's
// "Today, Dana." off, then her line; `after` s after "...I'm counting" the chime, CLEAN (the act's clearest: `gain`), with
// nothing said over it for `gap` s. `cue`: the line that hands it to her
export const DANA_TIMED = Object.freeze({ cue: /\bDana\. One\.\s*$/, pause: 2.0, after: 0.3, gap: 1.6, gain: 0.12, hum: 0.05, humLen: 2.6 });
/** where a call's Dana-timed beat falls in its script: { cue (the index of the line that hands it to her), dana (her line's
 *  index), off: [the lines between, said off her picture] } | null */
export function danaTimedPlan(script, cue = DANA_TIMED.cue) {
  const c = script.findIndex((l) => l.part !== 'dana' && cue.test(l.text)); if (c < 0) return null;
  const dn = script.findIndex((l, i) => i > c && l.part === 'dana'); if (dn < 0) return null;
  return { cue: c, dana: dn, off: script.slice(c + 1, dn).map((_, k) => c + 1 + k) };
}
// THE BEAT in 1412 (ACT2-STAGING-NOTES flag L's fallback): the chime through the phone (band-passed), then the same chime
// through the wall `delay` s later, low-passed at `lowpass` Hz, `gain` of the phone's, panned toward the wall (`pan`)
export const WALL = Object.freeze({ delay: 0.4, lowpass: 520, gain: 0.8, phoneLowpass: 3400, pan: -0.6, phoneGain: 0.16 });

const isStr = (v, n = 64) => typeof v === 'string' && v.length > 0 && v.length <= n;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lineOk = (l) => l && isStr(l.who, 32) && isStr(l.text, 300);

/** the pack check's words for a `taunt` step: [] when it is good */
export function tauntErrors(s) {
  const e = [];
  if (!s || typeof s !== 'object' || s.type !== 'taunt') return e;
  if (s.who != null && !womanOf(s.who)) e.push(`taunt who: one of ${WOMEN.join(', ')} (masked)`);
  if (s.caller != null && !womanOf(s.caller)) e.push('taunt caller: w1 | w2 | w3');
  if (s.reader != null && !womanOf(s.reader)) e.push(`taunt reader: one of ${WOMEN.join(', ')}`);
  if (s.from != null && !isStr(s.from, 32)) e.push('taunt from: the caller id (a name)');
  if (s.lines != null && !(Array.isArray(s.lines) && s.lines.length <= 8 && s.lines.every(lineOk))) e.push('taunt lines: up to 8 [{ who, text }]');
  if (s.rule != null) {
    if (!s.rule || !isStr(s.rule.text, 300)) e.push('taunt rule: { text, secs }');
    else if ((s.rule.secs ?? s.rule.timer) != null && !num(s.rule.secs ?? s.rule.timer, TIMER.min, 600)) e.push(`taunt rule secs: ${TIMER.min}-600`);
  }
  if (s.dana != null && !(s.dana && isStr(s.dana.text, 300))) e.push('taunt dana: { text } (her ONE line)');
  if (s.dana?.clue != null && !DANA_CLUES[s.dana.clue]) e.push(`taunt dana clue: one of ${Object.keys(DANA_CLUES).join(', ')}`);
  if (s.clues != null && !(Array.isArray(s.clues) && s.clues.every((c) => c && CLUE_KINDS.includes(c.kind) && (c.at == null || num(c.at, 0, 120)) && (c.gain == null || num(c.gain, 0, CLUE_GAIN.loudest))))) e.push(`taunt clues: [{ kind: ${CLUE_KINDS.join(' | ')}, at: s, gain <= ${CLUE_GAIN.loudest} }]`);
  if (s.layers != null && !(Array.isArray(s.layers) && s.layers.every((k) => k === 'none' || LAYER_ALIAS[k]))) e.push('taunt layers: chime | piano-miss | ocampo | door | none');
  return e;
}

/** a taunt with its defaults: the runner reads only this. The women's lines, then the rule (read by the reader), then
 *  Dana's one line; the clue layers by default one of each, spread over the call */
export function normTaunt(s = {}) {
  const d = { ...TAUNT_DEFAULTS, ...s };
  // (the staging notes' fields as well: caller (w1 | w2 | w3), danaLine, rule.timer, layers)
  d.who = womanOf(s.caller) || womanOf(s.who) || TAUNT_DEFAULTS.who;
  d.reader = womanOf(s.reader) || 'Whiteout';
  d.lines = Array.isArray(s.lines) ? s.lines.filter(lineOk).slice(0, 8).map((l) => ({ ...l, who: womanOf(l.who) || l.who })) : [];
  const rule = s.rule && isStr(s.rule.text, 300) ? s.rule : null, rsecs = rule ? (rule.secs ?? rule.timer) : null;
  d.rule = rule ? { ...rule, secs: num(rsecs, TIMER.min, 600) ? rsecs : null } : null;
  const dl = s.dana || (s.danaLine ? (typeof s.danaLine === 'string' ? { text: s.danaLine } : s.danaLine) : null);
  d.dana = dl && isStr(dl.text, 300) ? { who: 'Dana', ...dl } : null;
  const fromLayers = Array.isArray(s.layers) ? s.layers.filter((k) => LAYER_ALIAS[k]).map((k, i) => ({ kind: LAYER_ALIAS[k], at: 1.0 + i * 3.2 })) : null;
  d.clues = (Array.isArray(s.clues) ? s.clues : fromLayers || [{ kind: 'chime', at: 1.2 }, { kind: 'piano', at: 4.0 }, { kind: 'corridor', at: 7.5 }])
    .filter((c) => c && CLUE_KINDS.includes(c.kind)).map((c) => ({ kind: c.kind, at: num(c.at, 0, 120) ? c.at : 1, gain: clamp(num(c.gain, 0, 1) ? c.gain : CLUE_GAIN[c.kind], 0, CLUE_GAIN.loudest), ...(c.text ? { text: c.text } : {}) }));
  return d;
}

/** the call's script in order: [{ who, text, part: 'taunt' | 'rule' | 'dana', feed: the face on the screen }]. The rule is
 *  read by the reader (Whiteout reads every sign). Dana's line: the phone turned to her (the lead, 4 Dec: Dana on the bed,
 *  plain hotel walls, a headboard corner; seated, unharmed); danaFace: false keeps the mask up instead (the staging notes'
 *  "never a face"). The women's own faces never: always masked. A step in the screenplay's order (`order: 'lines'`) keeps
 *  each row where it stands, the rule and Dana's line found among them */
export function tauntScript(d) {
  const out = [];
  if (d.order === 'lines') {
    for (const l of d.lines) {
      const part = l.who === 'Dana' ? 'dana' : /^rule\b/i.test(l.text) && d.rule && l.text === d.rule.text ? 'rule' : 'taunt';
      out.push({ who: l.who, text: l.text, part, feed: part === 'dana' && d.danaFace !== false ? 'Dana' : WOMEN.includes(l.who) ? l.who : d.who, ...(part === 'rule' ? { secs: d.rule.secs } : {}) });
    }
    return out;
  }
  for (const l of d.lines) out.push({ who: l.who, text: l.text, part: 'taunt', feed: WOMEN.includes(l.who) ? l.who : d.who });
  if (d.rule) out.push({ who: d.reader, text: d.rule.text, part: 'rule', feed: d.reader, secs: d.rule.secs });
  if (d.dana) out.push({ who: 'Dana', text: d.dana.text, part: 'dana', feed: d.danaFace === false ? d.who : 'Dana', clue: d.dana.clue || null });
  return out;
}

/** the timer HUD's words: seconds as m:ss, or s under a minute; `urgent` in the last 30 s (it pulses and ticks) */
export const URGENT = 30;
export function timerText(secs) { const s = Math.max(0, Math.ceil(secs)); return { text: s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s), urgent: s <= URGENT }; }

// ------------------------------------------------------------------------------------------------ the goose chase
/** the pack check's words for a `goosechase` step */
export function gooseErrors(s) {
  const e = [];
  if (!s || typeof s !== 'object' || s.type !== 'goosechase') return e;
  if (!Array.isArray(s.stops) || s.stops.length < 1 || s.stops.length > 8) { e.push('goosechase stops: 1-8'); return e; }
  s.stops.forEach((p, i) => {
    const at = `goosechase stop ${i}`;
    if (!p || typeof p !== 'object') { e.push(`${at}: an object`); return; }
    if (!PLAYS.includes(p.play)) e.push(`${at} play: one of ${PLAYS.join(', ')}`);
    if (p.lead != null && !LEADS.includes(p.lead)) e.push(`${at} lead: doug | dana`);
    if (p.play !== 'puzzle' && p.to == null && !p.rampage) e.push(`${at}: a place (to) or a rampage`);
    if (p.play === 'timed' && p.secs != null && !num(p.secs, TIMER.min, TIMER.max)) e.push(`${at} secs: ${TIMER.min}-${TIMER.max}`);
    if ((p.play === 'chase' || p.play === 'rescue' || p.play === 'intercept') && !(p.rampage && typeof p.rampage === 'object')) e.push(`${at}: its rampage step`);
    if (p.play === 'fight' && !(p.fight && typeof p.fight === 'object')) e.push(`${at}: its fight step`);
    if (p.play === 'puzzle') {
      const z = p.puzzle;
      if (!z || !Array.isArray(z.options) || z.options.length < 2 || z.options.length > 4) e.push(`${at} puzzle: 2-4 options`);
      else {
        if (z.options.filter((o) => o?.from === 'dana').length !== 1) e.push(`${at} puzzle: exactly one option is Dana's clue (from: 'dana')`);
        if (!z.options.some((o) => o?.from === 'doug')) e.push(`${at} puzzle: Doug's wrong lead among the options (from: 'doug')`);
        if (!z.options.every((o) => o && isStr(o.text, 80))) e.push(`${at} puzzle options: { text, to, from }`);
      }
    }
    if (p.play === 'puzzle' && p.puzzle) {
      const z = p.puzzle;
      if (z.replay != null && !(z.replay && typeof z.replay === 'object' && (z.replay.words == null || (Array.isArray(z.replay.words) && z.replay.words.length <= 8 && z.replay.words.every((w) => isStr(w, 24)))))) e.push(`${at} puzzle replay: { words, need, secs }`);
      if (z.branch != null) {
        if (!z.branch || typeof z.branch !== 'object' || !Array.isArray(z.branch.A) || !Array.isArray(z.branch.B)) e.push(`${at} puzzle branch: { A: [items], B: [items] }`);
        else for (const k of ['A', 'B']) if (!z.branch[k].every(branchItemOk)) e.push(`${at} puzzle branch ${k}: items are lines { who, text }, { taunt }, { register: { text } } or { deadline: { secs } }`);
      }
      for (const k of ['after', 'join']) if (z[k] != null && !(Array.isArray(z[k]) && z[k].every(branchItemOk))) e.push(`${at} puzzle ${k}: items`);
    }
    if (p.byBranch != null && !(p.byBranch && typeof p.byBranch === 'object' && Object.keys(p.byBranch).every((k) => k === 'A' || k === 'B'))) e.push(`${at} byBranch: { A: {...}, B: {...} }`);
    if (p.tauntAt != null && !['before', 'after'].includes(p.tauntAt)) e.push(`${at} tauntAt: before | after`);
    if (p.radio != null && !(Array.isArray(p.radio) && p.radio.every(lineOk))) e.push(`${at} radio: [{ who, text }]`);
    if (p.news != null && !isStr(p.news, 120)) e.push(`${at} news: a headline`);
  });
  return e;
}
// (M09.puzzle's branch items (goosechase.js runItems): a line, a call, the register cut-in, the live-screen deadline)
const branchItemOk = (it) => !!it && typeof it === 'object' && (lineOk(it) || (it.taunt && typeof it.taunt === 'object') || (it.register && isStr(it.register.text, 120)) || (it.deadline && num(it.deadline.secs, TIMER.min, 1800)));
/** a stop with its defaults: Doug's lead unless it is a puzzle (Dana's words against his); a wrong lead's news line */
export function normStop(p = {}, i = 0) {
  const d = { ...p };
  d.id = isStr(p.id, 32) ? p.id : `stop${i + 1}`;
  d.play = PLAYS.includes(p.play) ? p.play : 'timed';
  d.lead = LEADS.includes(p.lead) ? p.lead : d.play === 'puzzle' ? 'dana' : 'doug';
  d.wrong = p.wrong === true;
  d.radio = Array.isArray(p.radio) ? p.radio.filter(lineOk) : [];
  d.card = p.card === false ? false : { reveal: true, ...(p.card && typeof p.card === 'object' ? p.card : {}) };
  d.outcomes = p.outcomes && typeof p.outcomes === 'object' ? p.outcomes : {};
  return d;
}
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
/** the flag a wrong lead leaves: the news has Hotel Guy at the scene ("Hotel Guy seen at <place>"), just after a rampage */
export const newsFlag = (place) => `news_hotel_guy_seen_${slug(place) || 'scene'}`;
export const newsLine = (place) => `Hotel Guy seen at ${String(place || 'the scene').replace(/^the /i, 'the ')}`;
/** a puzzle call's pick: right when it is Dana's clue's place (her words), wrong when it is Doug's lead.
 *  -> { right, from, to, flags } (fail-forward: a wrong pick is a cost, the chase goes on) */
export function puzzlePick(z, i) {
  const o = z?.options?.[i] || null;
  const dana = (z?.options || []).find((x) => x?.from === 'dana') || null;
  const right = !!o && o.from === 'dana';
  const id = slug(z?.id || 'puzzle');
  return { right, from: o?.from || null, to: right ? o.to : (o?.to ?? dana?.to ?? null), flags: [right ? `${id}_heard_dana` : `${id}_followed_doug`, ...(right ? [] : ['doug_lead_followed'])] };
}
/** a stop's outcome: its flags and the chase's tally (the Act II engine: Dana's clues and Doug's directions never agree;
 *  the player starts to notice: `trust` goes down with each wrong lead he drove) */
export function stopOutcome(stop, result = {}) {
  const key = result.key || 'done', o = stop.outcomes?.[key] || {};
  const flags = [`goose:${stop.id}:${key}`, ...(Array.isArray(o.flags) ? o.flags : [])];
  if (stop.wrong) flags.push(newsFlag(stop.news || stop.name || stop.id), 'doug_wrong_lead');
  if (result.late) flags.push(`goose:${stop.id}:late`);
  const meters = { ...(o.meters || {}) };
  if (stop.wrong) meters.doug = (meters.doug || 0) - 1;
  return { key, flags, meters, news: stop.wrong ? newsLine(stop.news || stop.name) : null };
}

// ------------------------------------------------------------------------------------------------ the HUD
export const HEAT = Object.freeze({ max: 5, crash: 0.35, near: 0.08, nearR: 60, cool: 0.04 });
/** HEAT: police attention when Jake is wanted; crashes and time near the scene raise it, distance lets it cool.
 *  S { v }; -> the level 0..HEAT.max (whole pips) */
export function heatStep(S, { dt = 1 / 60, crash = 0, nearScene = false } = {}) {
  S.v = clamp((S.v || 0) + crash * HEAT.crash + (nearScene ? HEAT.near * dt : -HEAT.cool * dt), 0, HEAT.max);
  return Math.floor(S.v + 1e-6);
}
/** the HUD's model: what each meter shows. Icons only on a phone (no text over the city); a desktop may add its short word.
 *  in: { phone, heat: 0..5 | null, cover: { state: 'in' | 'near' | 'far', k: 0..1 (place in the band) } | null,
 *        timer: { left } | null } */
export function hudModel({ phone = false, heat = null, cover = null, timer = null } = {}) {
  const items = [];
  if (timer && Number.isFinite(timer.left)) { const t = timerText(timer.left); items.push({ id: 'timer', icon: 'stopwatch', value: t.text, urgent: t.urgent, word: null }); }
  if (heat != null) items.push({ id: 'heat', icon: 'siren', pips: clamp(Math.round(heat), 0, HEAT.max), of: HEAT.max, word: phone ? null : 'HEAT' });
  if (cover) items.push({ id: 'cover', icon: 'eye', state: cover.state, k: clamp(cover.k ?? 0.5, 0, 1), word: phone ? null : cover.state === 'in' ? 'COVER' : cover.state === 'near' ? 'TOO CLOSE' : 'TOO FAR' });
  return { phone, items, text: items.some((x) => x.word) };
}
/** COVER's place in its band, 0 (on top of them) .. 1 (too far), for the band icon */
export const coverK = (dist, band = { near: 25, far: 90 }) => clamp((dist - band.near * 0.5) / (band.far * 1.15 - band.near * 0.5), 0, 1);

// ------------------------------------------------------------------------------------------------ the calling card
/** the avocado's reveal (the lead's review, 4 Dec: the women's dread signature): a LOW, CLOSE lens, near the plate's
 *  height, the avocado about a third of the frame's height, a slow 1.5 s push-in, then held, the note under it readable.
 *  The avocado ~0.1 m tall: at fovTo 30 a third of the frame is ~0.55 m out (h / (2 tan 15) / 3) */
export const CARD = Object.freeze({ back: 1.05, close: 0.55, push: 1.5, hold: 1.35, up: 0.13, upTo: 0.105, look: 0.05, fovFrom: 34, fovTo: 30 });
export function cardShots(at, out, { up = CARD.up, back = CARD.back, close = CARD.close, push = CARD.push, hold = CARD.hold } = {}) {
  const [x, y, z] = at, [ox, oz] = out;
  const cam = (k, h) => [x + ox * k, y + h, z + oz * k];
  return [
    { id: 'card-push', dur: push, cam: cam(back, up), to: cam(close, CARD.upTo), look: [x, y + CARD.look, z], fov: CARD.fovFrom, fovTo: CARD.fovTo },
    { id: 'card-hold', dur: hold, cam: cam(close, CARD.upTo), look: [x, y + CARD.look, z], fov: CARD.fovTo },
  ];
}

// THE M11 RESCUE's staging (rescue.js), in the sets' own marks. The corridor (rooms-hw.js hotelHallway14 with r1413: the
// door of 1413 on the right wall at z 6.4, x 1.18, facing -x): Jake and Jenna at it, Ocampo with the key card behind them.
// Room 1413 (room1413: the door at [0.9, 3.2], Dana's armchair at [1.55, -2.0], the bed along the left wall from z 0.25 to
// 2.25): Jake and Jenna just inside the door, the women between them and Dana (Whiteout by the window, Rocky off the bed's
// foot, Stitch by the desk), all three facing the door; the task force in behind Jake, fanned toward the window.
// face: degrees, 0 = +z, 90 = +x
export const RESCUE = Object.freeze({
  time: '07:40', day: 6,
  // (C4: Stitch's bare w3 head still reads blotchy in a close single (logged for the cast pass): her unmask in the wide)
  wideFaces: ['Stitch'],
  women: ['Whiteout', 'Rocky', 'Stitch'], taskForce: ['Det. Doug', 'Ruiz', 'Officer A', 'Officer B'],
  hall: { jake: [0.35, 5.7], jenna: [0.75, 6.35], ocampo: [-0.55, 6.6], doorFace: 90,
    wide: { cam: [-0.7, 1.62, 2.3], look: [0.8, 1.35, 6.3], fov: 48 } },
  room: { jake: [-0.3, 2.6], jenna: [0.3, 2.75], inFace: 180, dana: [1.55, -2.0], danaFace: 350,
    women: [[-0.9, -1.6], [-0.3, -0.2], [1.6, -0.6]], womenFace: [20, 30, 340],
    outside: [[0.9, 3.9], [0.9, 4.5], [0.9, 5.1], [0.9, 5.7]], storm: [[1.0, 1.4], [1.6, 1.8], [0.45, 1.05], [1.95, 1.15]],
    byDana: [0.9, -1.35], custody: [[-1.9, -0.3], [-1.9, -1.1], [-1.9, -1.9]], guard: [[-0.95, -0.2], [-0.95, -1.5], [-0.6, 0.6], [-0.6, -2.4]],
    wide: { cam: [1.0, 1.75, -2.65], look: [-0.2, 1.2, 1.6], fov: 58 },
    doorCam: { cam: [-1.0, 1.7, -0.6], look: [0.9, 1.3, 2.6], fov: 50 },
    twoCam: { cam: [-0.25, 1.5, 0.35], look: [1.35, 1.0, -1.85], fov: 46 } },
});

// (C4: a cutscene's unmask played well whatever the pack's lenses: (1) an unmask moves to the shot before it when that
// shot's lens is on someone else (the bare skin's first frame compiles off camera, not a second into her line: the M11
// raid's 'Nia Adeyemi.' on Doug, then her face); (2) a face in RESCUE.wideFaces is never in a close single once bare (the
// lens pulled back to a medium). Returns new shots; the pack's own are left as they are)
const relOf = (s) => (s && s.cam && typeof s.cam === 'object' ? s.cam.rel : null);
export function unmaskShots(shots, wide = RESCUE.wideFaces) {
  if (!Array.isArray(shots) || !shots.some((s) => Array.isArray(s?.act) && s.act.some((a) => a?.unmask))) return shots;
  const out = shots.map((s) => (s && typeof s === 'object' ? { ...s, ...(Array.isArray(s.act) ? { act: [...s.act] } : {}) } : s));
  for (let i = 1; i < out.length; i++) {
    const s = out[i]; if (!Array.isArray(s?.act)) continue;
    const mv = s.act.filter((a) => a?.unmask && relOf(out[i - 1]) !== a.who && relOf(out[i - 1]) != null);
    if (!mv.length) continue;
    s.act = s.act.filter((a) => !mv.includes(a)); out[i - 1].act = [...(out[i - 1].act || []), ...mv];
  }
  const bare = new Set();
  for (const s of out) {
    for (const a of s?.act || []) if (a?.unmask) bare.add(a.who);
    const r = relOf(s);
    if (r && bare.has(r) && wide.includes(r) && (s.fov || 40) < 50) { s.cam = { ...s.cam, fwd: 3.2, right: 0.9, up: 0.25 }; s.fov = 52; }
  }
  return out;
}
