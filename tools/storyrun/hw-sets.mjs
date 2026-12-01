// Hotel Week: the campaign's slices after the opening (ACT-ROUNDS-PLAN.md), each a beat set for the beat camera
// (hw-beats.mjs --set <tag>) and a unit list for the play-through (hw-slice.mjs --set <tag>, or --missions <list>).
// The opening (M01, M02, N1) keeps its own BEATS in hw-beats.mjs.
//
// A beat (the same fields as hw-beats.mjs BEATS):
//   n, name        its number in the set and its file name: <prefix>-<n>-<name>(-phone).png
//   m, jump        the unit and the step it starts from (?mission=&step=; a step id as hw-world.mts compiles it: the
//                  story's own id, else s<i>-<type>); null: the unit from its start (a card, a night's ritual)
//   step, si, secs a cutscene's moment: shot when the runner is on that step's shot si (W.shotNow) `secs` into it
//   when, wait     or a page test (JS) for a moment that is played, not watched: shot `wait` s after it first holds
//   clock          the game clock at the start of the jump step (CAMPAIGN.json's scene clocks); the full run's own
//                  clock replaces it once learned (hw-beats.mjs --learn <slice log>, hw-sets-clocks.json[<set>])
//   span           how many game minutes past that clock the shot may be (a drive's beat is minutes into its drive)
//   drive          the drive played by the test assist (&driveassist=<drive>: s of real driving before a long leg is
//                  jumped; a chase's 600 never jumps), seen in Mog City's chase camera
//   answer         the phone's call answered (E, or the green button tapped)
//   nosettle       shot without waiting for the fade to clear (a day's card is drawn over the fade)

// (a subtitle's hyphens are drawn non-breaking (U+2011): a hyphen in a test is [-\\u2011], as the opening's 13 'Fourteen-twelve')
const SUB = (re) => `${re}.test(document.querySelector('#wg .wg-line')?.textContent || '')`;
const RUN = `WAGMI.mission?.run?.()`;
const TYPE = (t) => `${RUN}?.type === '${t}'`;
const DRIVING = `WAGMI.hwDrive?.state === 'driving' && __NYC_APP.controllerManager.activeMode === 'car'`;
const CARD = (re) => `(() => { const c = document.querySelector('.sr-card.on'); return !!c && ${re}.test(c.textContent || ''); })()`;
const AT_WHEEL = `__NYC_APP.controllerManager.activeMode === 'car' && Math.abs(WAGMI.car?.speed || 0) > 2`;
const FIGHTING = `${TYPE('fight')} && (WAGMI.combat?.enemies || []).some((e) => e.alive && !e.out)`;
// (the night's window: its time step logged and the night's pass card not yet over it; s2r0's 16 was shot on N2's
// MISSION PASSED card 6 s in)
const RITUAL_WINDOW = `(${RUN}?.log || []).some((x) => x[0] === 'time') && !document.querySelector('.wg-big.on, #wg .sr-pass.on')`;

export const SETS = {
  s2: {
    name: 'Rest of Act I: The Passenger Seat, Friends in High Places, Night Two',
    missions: ['M03', 'M04', 'N2'],
    beats: [
      { n: '01', name: 'day-two-card', m: 'M03', jump: null, when: CARD('/DAY TWO/i'), wait: 0.8, nosettle: true },
      { n: '02', name: 'coffee-kerb', m: 'M03', jump: 's2-npc', step: 'coffee', si: 1, secs: 1.6, clock: 'D2 08:00' },
      { n: '03', name: 'five-cities-drive', m: 'M03', jump: 'five', drive: 90, when: `${DRIVING} && ${SUB('/one city/i')}`, wait: 1.2, clock: 'D2 08:06', span: 30 },
      { n: '04', name: 'noodle-counter', m: 'M03', jump: 'noodle', step: 'noodle', si: 2, secs: 1.6, clock: 'D2 08:40' },
      { n: '05', name: 'envelope-favor', m: 'M03', jump: 'to-hyde', drive: 8, when: `${RUN}?.id === 'envelope'`, wait: 3, clock: 'D2 09:10', span: 30 },
      // (s2 round 1: HONK is up on the cue as .hw-honk.on (hotelweek.js), Jake at the wheel; the button is made at the step's start)
      { n: '06', name: 'dock-horn', m: 'M03', jump: 'to-dock', drive: 8, when: `${RUN}?.id === 'horn' && !!document.querySelector('.hw-honk.on')`, wait: 1, clock: 'D2 09:10', span: 40,
        // (hws2q2 cinema: the side door held in the picture: on it, in its middle 80%, its leaf at least 4% of it)
        watch: { area: 0.04 } },
      // (the drive to Polk at the wheel: the 'block' favour's own drive ends where it starts (its `to` is @polk-block,
      // where to-polk has just parked), so it is over in a frame and never held; s2r0 baseline, 30 Nov)
      { n: '07', name: 'polk-block-drive', m: 'M03', jump: 'to-polk', drive: 8, when: `${RUN}?.id === 'to-polk' && ${AT_WHEEL}`, wait: 4, clock: 'D2 09:10', span: 50 },
      { n: '08', name: 'station-lineup', m: 'M03', jump: 's28-npc', step: 'lineup', si: 1, secs: 1.6, clock: 'D2 11:45' },
      { n: '09', name: 'not-him', m: 'M03', jump: 's33-npc', step: 'lineup2', si: 5, secs: 1.4, clock: 'D2 11:45', span: 12 },
      { n: '10', name: 'lunch-table', m: 'M04', jump: 'lunch', step: 'lunch', si: 0, secs: 2.2, clock: 'D2 13:00' },
      { n: '11', name: 'price', m: 'M04', jump: 'lunch', step: 'lunch', si: 2, secs: 1.8, clock: 'D2 13:00' },
      { n: '12', name: 'white-van', m: 'M04', jump: 's5-npc', step: 'van', si: 1, secs: 1.6, clock: 'D2 14:40', span: 20 },
      { n: '13', name: 'van-tail', m: 'M04', jump: 's7-npc', drive: 90, when: `${TYPE('tail')} && ${AT_WHEEL}`, wait: 6, clock: 'D2 14:40', span: 30 },
      { n: '14', name: 'the-bag', m: 'M04', jump: 's10-npc', step: 'bag', si: 2, secs: 1.6, clock: 'D2 14:45', span: 30 },
      { n: '15', name: 'night2-lobby', m: 'N2', jump: null, when: SUB('/twenty[-\\u2011]one hours/i'), wait: 0.8 },
      { n: '16', name: 'night2-window', m: 'N2', jump: null, when: RITUAL_WINDOW, wait: 1.5 },
    ],
  },
  s3: {
    name: 'Act II, part 1: A Better San Francisco, Thirteen More Years, Night Three, Officer Mercer',
    missions: ['M05', 'M06', 'N3', 'M07'],
    beats: [
      { n: '01', name: 'day-three-card', m: 'M05', jump: null, when: CARD('/DAY THREE/i'), wait: 0.8, nosettle: true },
      { n: '02', name: 'doug-voicemail', m: 'M05', jump: 's2-voicemail', when: TYPE('voicemail'), wait: 2, clock: 'D3 07:50' },
      { n: '03', name: 'waymo-to-hospital', m: 'M05', jump: 'to-hospital', drive: 60, when: DRIVING, wait: 6, clock: 'D3 08:00', span: 30 },
      { n: '04', name: 'avocado-man', m: 'M05', jump: 'victor', step: 'victor', si: 1, secs: 1.6, clock: 'D3 08:30' },
      { n: '05', name: 'doug-calls', m: 'M05', jump: 's8-call', answer: true, when: `${TYPE('call')} && ${SUB("/our grocer/i")}`, wait: 1.5, clock: 'D3 08:52' },
      { n: '06', name: 'city-hall', m: 'M05', jump: 'hearing', step: 'hearing', si: 0, secs: 2.2, clock: 'D3 10:00' },
      { n: '07', name: 'officer-by-the-wall', m: 'M05', jump: 's12-search', when: TYPE('search'), wait: 2, clock: 'D3 10:00', span: 20 },
      { n: '08', name: 'park', m: 'M05', jump: 'park', step: 'park', si: 1, secs: 1.6, clock: 'D3 11:40' },
      { n: '09', name: 'waymo-home', m: 'M06', jump: 'home', drive: 60, when: DRIVING, wait: 8, clock: 'D3 19:00', span: 30 },
      { n: '10', name: 'pregnant', m: 'M06', jump: 'dinner-1', step: 'dinner-1', si: 0, secs: 1.8, clock: 'D3 19:10' },
      { n: '11', name: 'next-one-with-me', m: 'M06', jump: 'dinner-1', step: 'dinner-1', si: 4, secs: 1.8, clock: 'D3 19:10' },
      { n: '12', name: 'doug-at-the-bar', m: 'N3', jump: null, when: SUB("/You didn.t pick up/i"), wait: 0.8 },
      { n: '13', name: 'posted-photo', m: 'N3', jump: null, when: SUB('/Somebody posted it/i'), wait: 0.8 },
      { n: '14', name: 'bakery-park', m: 'M07', jump: 'bakery', step: 'bakery', si: 1, secs: 1.6, clock: 'D4 10:00' },
      { n: '15', name: 'one-last-ride', m: 'M07', jump: 's8-npc', step: 'curb', si: 1, secs: 1.6, clock: 'D4 17:00', span: 20 },
      { n: '16', name: 'mask-drive', m: 'M07', jump: 'mask', drive: 90, when: `${DRIVING} && ${SUB('/Twenty[-\\u2011]two years/i')}`, wait: 1.2, clock: 'D4 17:20', span: 30 },
    ],
  },
  s4: {
    name: 'Act II, part 2: The Arrangement (the robotaxi chase), Night Four, A Wanted Man, The Men Behind the Badge, Night Five',
    missions: ['M08', 'N4', 'M09', 'M10', 'N5'],
    beats: [
      { n: '01', name: 'glass-house', m: 'M08', jump: 'party', step: 'party', si: 0, secs: 2.2, clock: 'D4 20:00' },
      { n: '02', name: 'price-you-came', m: 'M08', jump: 'party', step: 'party', si: 3, secs: 1.8, clock: 'D4 20:00' },
      { n: '03', name: 'i-shot-a-grocer', m: 'M08', jump: 's3-impair', step: 'terrace', si: 3, secs: 1.4, clock: 'D4 20:30', span: 30 },
      { n: '04', name: 'mercer-door', m: 'M08', jump: 'door', step: 'door', si: 1, secs: 1.6, clock: 'D4 20:58' },
      { n: '05', name: 'mercer-fight', m: 'M08', jump: 's7-fight', when: FIGHTING, wait: 3, clock: 'D4 20:58', span: 10 },
      { n: '06', name: 'robotaxi-chase', m: 'M08', jump: 'escape', drive: 600, when: DRIVING, wait: 10, clock: 'D4 21:08', span: 30 },
      { n: '07', name: 'following-closely', m: 'M08', jump: 'escape', drive: 600, when: `${DRIVING} && ${SUB('/following closely/i')}`, wait: 1, clock: 'D4 21:08', span: 30 },
      { n: '08', name: 'doug-outside-1412', m: 'N4', jump: null, when: SUB('/There he is/i'), wait: 0.8 },
      { n: '09', name: 'hydrate-note', m: 'M09', jump: 's2-explore', when: `!!document.querySelector('.hw-explore .hw-ring')`, wait: 2, clock: 'D5 09:00' },
      { n: '10', name: 'breaking-news', m: 'M09', jump: 'news', step: 'news', si: 1, secs: 2, clock: 'D5 09:08' },
      { n: '11', name: 'the-feed', m: 'M09', jump: 's5-feed', when: TYPE('feed'), wait: 3, clock: 'D5 09:08', span: 15 },
      { n: '12', name: 'gray-van', m: 'M09', jump: 's13-npc', step: 'florist', si: 6, secs: 1.8, clock: 'D5 11:30', span: 20 },
      { n: '13', name: 'ruiz-knew', m: 'M10', jump: 's3-npc', step: 'ruiz', si: 1, secs: 1.6, clock: 'D5 19:40', span: 30 },
      { n: '14', name: 'bridge-lot', m: 'M10', jump: 's13-npc', step: 'lot', si: 1, secs: 1.6, clock: 'D5 22:45', span: 20 },
      { n: '15', name: 'he-drew', m: 'M10', jump: 's16-npc', step: 'shot', si: 8, secs: 1.4, clock: 'D5 22:45', span: 30 },
      { n: '16', name: 'night5-2am', m: 'N5', jump: null, when: TYPE('walk'), wait: 3 },
    ],
  },
  s5: {
    name: 'Act III, part 1: No More Passenger Seat (the coupe), The Call (the chase), Night Six',
    missions: ['M11', 'M12', 'N6'],
    beats: [
      { n: '01', name: 'day-six-card', m: 'M11', jump: null, when: CARD('/DAY SIX/i'), wait: 0.8, nosettle: true },
      { n: '02', name: 'the-arrangement-call', m: 'M11', jump: 's2-call', answer: true, when: `${TYPE('call')} && ${SUB("/the arrangement/i")}`, wait: 1.5, clock: 'D6 08:00' },
      { n: '03', name: 'waymo-in-the-rain', m: 'M11', jump: 'to-park', drive: 60, when: DRIVING, wait: 8, clock: 'D6 08:00', span: 60 },
      { n: '04', name: 'the-watch', m: 'M11', jump: 'watch', step: 'watch', si: 1, secs: 1.6, clock: 'D6 11:00' },
      { n: '05', name: 'kessler-grab', m: 'M11', jump: 's8-npc', step: 'grab', si: 1, secs: 1.4, clock: 'D6 17:50', span: 20 },
      { n: '06', name: 'coupe-drive', m: 'M11', jump: 'last', drive: 90, when: DRIVING, wait: 6, clock: 'D6 18:00', span: 30 },
      { n: '07', name: 'coupe-talk', m: 'M11', jump: 'last', drive: 90, when: `${DRIVING} && ${SUB('/before you finished/i')}`, wait: 1.2, clock: 'D6 18:00', span: 30 },
      { n: '08', name: 'body-shop', m: 'M11', jump: 'shop', step: 'shop', si: 1, secs: 1.6, clock: 'D6 19:00' },
      { n: '09', name: 'struggle', m: 'M11', jump: 's13-fight', when: FIGHTING, wait: 3, clock: 'D6 19:00', span: 15 },
      { n: '10', name: 'thats-hotel-guy', m: 'M11', jump: 'booth', step: 'booth', si: 3, secs: 1.6, clock: 'D6 19:08' },
      { n: '11', name: 'four-million', m: 'M11', jump: 'booth-1', step: 'booth-1', si: 0, secs: 2, clock: 'D6 19:08' },
      { n: '12', name: 'rain-fight', m: 'M11', jump: 's17-npc', when: FIGHTING, wait: 4, clock: 'D6 19:30', span: 20 },
      { n: '13', name: 'ruiz-step-away', m: 'M11', jump: 's21-npc', step: 'ruiz11', si: 0, secs: 1.6, clock: 'D6 19:30', span: 20 },
      { n: '14', name: 'chase-in-the-rain', m: 'M12', jump: 'chase', drive: 600, when: DRIVING, wait: 10, clock: 'D6 21:06', span: 30 },
      { n: '15', name: 'the-stock', m: 'M12', jump: 's3-npc', step: 'stock', si: 1, secs: 1.6, clock: 'D6 22:10', span: 20 },
      { n: '16', name: 'ruiz-guards-1412', m: 'N6', jump: null, when: SUB('/About the uniform/i'), wait: 0.8 },
    ],
  },
  s6: {
    name: 'The finale: The City Doesn\'t Belong to You, Hotel Week, Night Seven and the credits',
    missions: ['M13', 'M14', 'N7'],
    beats: [
      { n: '01', name: 'day-seven-card', m: 'M13', jump: null, when: CARD('/DAY SEVEN/i'), wait: 0.8, nosettle: true },
      { n: '02', name: 'price-and-doug', m: 'M13', jump: 'partners', step: 'partners', si: 1, secs: 1.6, clock: 'D7 08:30' },
      { n: '03', name: 'public-filings', m: 'M13', jump: 'table', step: 'table', si: 2, secs: 1.8, clock: 'D7 13:00' },
      { n: '04', name: 'raid-drive', m: 'M13', jump: 'raid', drive: 60, when: DRIVING, wait: 8, clock: 'D7 18:00', span: 40 },
      { n: '05', name: 'hazard-lights', m: 'M13', jump: 's14-npc', step: 'dock', si: 10, secs: 1.6, clock: 'D7 19:20', span: 20 },
      { n: '06', name: 'avocado-man', m: 'M13', jump: 'victor13', step: 'victor13', si: 1, secs: 1.6, clock: 'D7 19:34' },
      { n: '07', name: 'i-wrote-it-down', m: 'M13', jump: 'victor13', step: 'victor13', si: 3, secs: 1.6, clock: 'D7 19:34' },
      { n: '08', name: 'carry-victor', m: 'M13', jump: 'carry', step: 'carry', si: 0, secs: 1.6, clock: 'D7 19:42' },
      { n: '09', name: 'doug-on-the-dock', m: 'M13', jump: 's30-npc', step: 'dock2', si: 2, secs: 1.4, clock: 'D7 19:42', span: 20 },
      { n: '10', name: 'water-edge', m: 'M13', jump: 's41-npc', step: 'edge', si: 4, secs: 1.6, clock: 'D7 19:50', span: 20 },
      { n: '11', name: 'ask-me-in-thirteen-years', m: 'M13', jump: 's44-npc', step: 'knees', si: 8, secs: 1.6, clock: 'D7 19:50', span: 30 },
      { n: '12', name: 'one-night-of-peace', m: 'M14', jump: 'home14', step: 'home14', si: 5, secs: 1.8, clock: 'D7 23:00' },
      { n: '13', name: 'drive-to-the-clift', m: 'M14', jump: 's7-drive', drive: 60, when: `${TYPE('drive')} && ${AT_WHEEL}`, wait: 6, clock: 'D7 23:20', span: 20 },
      { n: '14', name: 'four-minutes', m: 'N7', jump: null, when: SUB('/Four minutes/i'), wait: 0.8 },
      { n: '15', name: 'zero', m: 'N7', jump: 'zero', step: 'zero', si: 3, secs: 2, clock: 'D7 23:59' },
      { n: '16', name: 'credits', m: 'N7', jump: 'zero', when: `${TYPE('actEnd')} && !!document.querySelector('#wg-big.on, .wg-big.on')`, wait: 1.5, nosettle: true, clock: 'D7 23:59', span: 5 },
    ],
  },
};

/** The set's beats, numbered as they are filed. */
export const setOf = (tag) => { const s = SETS[tag]; if (!s) throw new Error(`no beat set ${tag} (${Object.keys(SETS).join(', ')})`); return s; };

// (hw-beats.mjs --learn: a set's clocks from a full run's log. hw-slice.mjs prints { mission, start } then
// { step: 'i:type:id', clock } at each step it sees start. A beat's clock is the run's at its jump step, or at the first
// step seen after it (a step that is over in one frame, an npc, is not seen). A beat with no jump (a card, a night)
// starts its unit and needs none.)
export function learnClocks(beats, logs) {
  const seen = {};
  for (const text of logs) {
    let m = null;
    for (const ln of text.split('\n')) {
      let o; try { o = JSON.parse(ln); } catch { continue; }
      if (o.mission && o.start) m = o.mission;
      if (m && o.step && o.clock) { const [i, , id] = String(o.step).split(':'); (seen[m] ||= []).push({ i: +i, id, clock: o.clock }); }
    }
  }
  const out = {}, miss = [];
  for (const b of beats) {
    if (!b.jump) continue;
    const L = seen[b.m] || [], at = L.find((x) => x.id === b.jump);
    const idx = /^s(\d+)-/.exec(b.jump)?.[1];
    const k = at || (idx != null ? L.filter((x) => x.i >= +idx).sort((p, q) => p.i - q.i)[0] : null);
    if (k) out[b.n] = k.clock; else miss.push(`${b.n} ${b.m}:${b.jump}`);
  }
  return { out, miss };
}
