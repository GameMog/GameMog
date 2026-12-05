// Hotel Week: the screenplay's notation. Every scene of the story is written once, in script/act1.mjs .. act3.mjs, as a
// screenplay block; this file reads it. Three things are built from the same scenes, so they never drift apart:
//   gen.mjs        the StoryKit pack (storykit/packs/hotel-week.json): every spoken line, in the build's words
//   campaign.mjs   the machine-readable campaign (CAMPAIGN.json): clock, light, objectives, state
//   narrative.mjs  the narrative specification (NARRATIVE.md): every beat, line and change, in the canonical words
//
// A scene: scene(id, meta, body). meta: { title, clock 'HH:MM', light, where, kind, room?, note? }. The body, line by line:
//   > text                 what we see (action, camera, the city): the narrative only
//   // text                the subtext under the scene (a director's note): the narrative only
//   ~ 1.2                  a silence of that many seconds: the next line's `pre`
//   @ 17:20                the clock moves on inside the scene (the sky follows it)
//   JAKE: text             a line written for the build (connecting dialogue)
//   JAKE*: text            a canonical line of the master prompt, word for word (but for the brand tokens)
//   JAKE~: text            a canonical line the story crew retuned (BRIEF 4a), followed by:
//   = was: text            the canonical words
//   = why: text            why it changed
//   JAKE/hushed: text      a delivery (schema DELIVERY); /muted is said on mute (a video call)
//   + text                 the same speaker goes on: one utterance, a separate subtitle (a pack line is 200 characters)
//   text ||| build text    the build says it differently (a verb the gate reads as a ride's: towed; a bike word in a car)
//   (words)                inside a line: how it is said or what is done; kept in the narrative, cut from the build's subtitle
// Brand tokens ({GTA6}, {GTA}, {CLIFT}, {Clift}, {WAYMO}, {PS}, {PS5}, {REDDIT}): the build's words for the real names
// (HotelWeek/SUBSTITUTIONS.md). The owner confirmed in writing on 30 Nov that the game may name GTA VI, Waymo, the Clift
// Royal Sonesta and PlayStation (LICENSED, the pack's `licensed` field, which only an owner-published showcase may carry);
// Reddit is never named: the build says "the internet". The narrative renderer reads the canonical words from a private
// file outside this repo (only Reddit differs now).

export const DELIVERY = ['warm', 'tease', 'deadpan', 'urgent', 'angry', 'shout', 'scared', 'hushed', 'hesitant', 'sad', 'smug'];

export const BUILD_WORDS = {
  GTA6: 'GTA VI', GTA: 'GTA', CLIFT: 'the Clift', Clift: 'Clift', WAYMO: 'Waymo', PS: 'PlayStation', PS5: 'PS5',
  REDDIT: 'the internet',
};

/** The real names the build says, attested by the owner (the pack's `licensed`; storykit/pack/gate.ts rule 19). */
export const LICENSED = {
  names: ['GTA VI', 'GTA', 'PlayStation', 'PS5', 'Waymo', 'Clift Royal Sonesta', 'Clift'],
  attestation: 'The owner confirmed in writing on 30 Nov 2026 that Hotel Week has permission to name GTA VI, Waymo, the Clift Royal Sonesta and PlayStation. No GTA VI gameplay, footage or artwork and no real logo is shown; Reddit is not named.',
  by: 'owner', date: '2026-11-30',
};

export const SPEAKERS = {
  JAKE: 'jake', DANA: 'dana', DOUG: 'doug', VICTOR: 'victor', MERCER: 'mercer', 'MASKED MAN': 'masked-man', PRICE: 'price',
  PARK: 'park', RUIZ: 'ruiz', PRIYA: 'priya', MARCUS: 'marcus', HOANG: 'hoang', TEO: 'teo', AUNTIE: 'auntie', SAL: 'sal',
  JUNIE: 'junie', ROSA: 'rosa', ADVOCATE: 'advocate', CHAIR: 'chair', ANCHOR: 'anchor', ROBOTAXI: 'driftline', OCAMPO: 'ocampo',
  KESSLER: 'kessler', BOYD: 'boyd', JENSEN: 'jensen',
  // (Goonstown Phase C: Mandi Reyes, the Goon Squad's Duke, Lucy Navarro, Chief Che, and the sedan's own voice)
  MANDI: 'mandi', DUKE: 'duke', LUCY: 'lucy', CHE: 'che', SEDAN: 'sedan',
  // (Goonstown C3: Che's voice where it must not be named yet (T3): the terrace's speakerphone, the room behind Lucy's call)
  'THE VOICE': 'che-voice',
  // (Goonstown C3, the owner's cast decision: Jay (Mandi's ex) in Boyd's place as THE WHEEL, never masked; and the crew he
  // calls in when the men keep failing, three women in white knit balaclavas: Nia "Whiteout" Adeyemi, Roxanne "Rocky"
  // Kapoor and Wren "Stitch" Halloran)
  JAY: 'boyd', WHITEOUT: 'w1', ROCKY: 'w2', STITCH: 'w3',
  // (Goonstown C4, Story v2: the police dispatcher on the radio, heard and never seen)
  DISPATCH: 'dispatch',
};

export const SCENES = [];
const LINE = /^([A-Z][A-Z ]*[A-Z])([*~])?(?:\/([a-z]+))?:\s*(.*)$/;

export function words(text, table = BUILD_WORDS) {
  return text.replace(/\{([A-Za-z0-9]+)\}/g, (m, k) => {
    if (!(k in table)) throw new Error(`unknown brand token ${m}`);
    return table[k];
  });
}

/** The build's subtitle: brand tokens to the build's words, stage directions in parentheses cut. */
export function buildText(text) {
  return words(text).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

export function scene(id, meta, body) {
  const items = [];
  let pre = null, last = null;
  for (const raw of body.split('\n')) {
    const s = raw.trim();
    if (!s) continue;
    if (s.startsWith('>')) { items.push({ t: 'do', text: s.slice(1).trim() }); continue; }
    if (s.startsWith('//')) { items.push({ t: 'note', text: s.slice(2).trim() }); continue; }
    if (s.startsWith('~')) { pre = Math.min(1.2, Number(s.slice(1).trim()) || 1); items.push({ t: 'quiet', secs: Number(s.slice(1).trim()) || 1 }); continue; }
    if (s.startsWith('@')) { items.push({ t: 'clock', at: s.slice(1).trim().split(/\s+/)[0], text: s.slice(1).trim().split(/\s+/).slice(1).join(' ') }); continue; }
    if (s.startsWith('= was:')) { if (!last) throw new Error(`${id}: "= was" with no line`); last.was = s.slice(6).trim(); continue; }
    if (s.startsWith('= why:')) { if (!last) throw new Error(`${id}: "= why" with no line`); last.why = s.slice(6).trim(); continue; }
    if (s.startsWith('+')) {
      if (!last) throw new Error(`${id}: "+" with no line`);
      const [text, build] = s.slice(1).trim().split(/\s*\|\|\|\s*/);
      const l = { t: 'line', who: last.who, speaker: last.speaker, text, build, canon: last.canon, cont: true, how: last.how };
      items.push(l); last.parts = (last.parts || 1) + 1; continue;
    }
    const m = LINE.exec(s);
    if (!m) throw new Error(`${id}: cannot read "${s}"`);
    const [, speaker, mark, how, rest] = m;
    const who = SPEAKERS[speaker];
    if (!who) throw new Error(`${id}: no speaker "${speaker}"`);
    if (how && !DELIVERY.includes(how) && how !== 'muted') throw new Error(`${id}: no delivery "${how}"`);
    const [text, build] = rest.split(/\s*\|\|\|\s*/);
    last = { t: 'line', who, speaker, text, build, canon: mark === '*' ? 'kept' : mark === '~' ? 'retuned' : null, ...(how ? { how } : {}), ...(pre != null ? { pre } : {}) };
    pre = null;
    items.push(last);
  }
  for (const l of items) if (l.t === 'line' && l.canon === 'retuned' && !l.cont && (!l.was || !l.why)) throw new Error(`${id}: a retuned canonical line needs "= was:" and "= why:" ("${l.text.slice(0, 40)}")`);
  const sc = { id, ...meta, items };
  if (SCENES.some((x) => x.id === id)) throw new Error(`two scenes are ${id}`);
  SCENES.push(sc);
  return sc;
}

/** A scene's spoken lines as the pack says them: { who, text, how?, pre? }, each 200 characters at most. */
export function spoken(sc) {
  const out = [];
  for (const l of sc.items) {
    if (l.t !== 'line') continue;
    const text = l.build ? buildText(l.build) : buildText(l.text);
    if (!text) continue;
    if (text.length > 200) throw new Error(`${sc.id}: a line is ${text.length} characters (200 at most): "${text.slice(0, 60)}..."`);
    const o = { who: l.who, text };
    if (l.how && l.how !== 'muted') o.how = l.how;
    if (l.how === 'muted') o.muted = true;
    if (l.pre != null) o.pre = l.pre;
    out.push(o);
  }
  return out;
}

export const byId = (id) => { const s = SCENES.find((x) => x.id === id); if (!s) throw new Error(`no scene ${id}`); return s; };
