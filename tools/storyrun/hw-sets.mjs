import { readFileSync } from 'node:fs';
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
      { n: '05', name: 'kessler-grab', m: 'M11', jump: 's10-npc', step: 'grab', si: 1, secs: 1.4, clock: 'D6 17:50', span: 20 },
      { n: '06', name: 'coupe-drive', m: 'M11', jump: 'last', drive: 90, when: DRIVING, wait: 6, clock: 'D6 18:00', span: 30 },
      { n: '07', name: 'coupe-talk', m: 'M11', jump: 'last', drive: 90, when: `${DRIVING} && ${SUB('/before you finished/i')}`, wait: 1.2, clock: 'D6 18:00', span: 30 },
      { n: '08', name: 'body-shop', m: 'M11', jump: 'shop', step: 'shop', si: 1, secs: 1.6, clock: 'D6 19:00' },
      { n: '09', name: 'struggle', m: 'M11', jump: 's15-fight', when: FIGHTING, wait: 3, clock: 'D6 19:00', span: 15 },
      { n: '10', name: 'thats-hotel-guy', m: 'M11', jump: 'booth', step: 'booth', si: 3, secs: 1.6, clock: 'D6 19:08' },
      { n: '11', name: 'four-million', m: 'M11', jump: 'booth-1', step: 'booth-1', si: 0, secs: 2, clock: 'D6 19:08' },
      { n: '12', name: 'rain-fight', m: 'M11', jump: 's18-npc', when: FIGHTING, wait: 4, clock: 'D6 19:30', span: 20 },
      { n: '13', name: 'ruiz-step-away', m: 'M11', jump: 's22-npc', step: 'ruiz11', si: 0, secs: 1.6, clock: 'D6 19:30', span: 20 },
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
      { n: '05', name: 'hazard-lights', m: 'M13', jump: 's15-npc', step: 'dock', si: 10, secs: 1.6, clock: 'D7 19:20', span: 20 },
      { n: '06', name: 'avocado-man', m: 'M13', jump: 'victor13', step: 'victor13', si: 1, secs: 1.6, clock: 'D7 19:34' },
      { n: '07', name: 'i-wrote-it-down', m: 'M13', jump: 'victor13', step: 'victor13', si: 3, secs: 1.6, clock: 'D7 19:34' },
      { n: '08', name: 'carry-victor', m: 'M13', jump: 'carry', step: 'carry', si: 0, secs: 1.6, clock: 'D7 19:42' },
      { n: '09', name: 'doug-on-the-dock', m: 'M13', jump: 's30-npc', step: 'dock2', si: 2, secs: 1.4, clock: 'D7 19:42', span: 20 },
      { n: '10', name: 'water-edge', m: 'M13', jump: 's37-npc', step: 'edge', si: 4, secs: 1.6, clock: 'D7 19:50', span: 20 },
      { n: '11', name: 'ask-me-in-thirteen-years', m: 'M13', jump: 's37-npc', step: 'knees', si: 8, secs: 1.6, clock: 'D7 19:50', span: 30 },
      { n: '12', name: 'one-night-of-peace', m: 'M14', jump: 'home14', step: 'home14', si: 5, secs: 1.8, clock: 'D7 23:00' },
      { n: '13', name: 'drive-to-the-clift', m: 'M14', jump: 's7-drive', drive: 60, when: `${TYPE('drive')} && ${AT_WHEEL}`, wait: 6, clock: 'D7 23:20', span: 20 },
      { n: '14', name: 'four-minutes', m: 'N7', jump: null, when: SUB('/Four minutes/i'), wait: 0.8 },
      { n: '15', name: 'zero', m: 'N7', jump: 'zero', step: 'zero', si: 3, secs: 2, clock: 'D7 23:59' },
      { n: '16', name: 'credits', m: 'N7', jump: 'zero', when: `${TYPE('actEnd')} && !!document.querySelector('#wg-big.on, .wg-big.on')`, wait: 1.5, nosettle: true, clock: 'D7 23:59', span: 5 },
    ],
  },
};

// (a fix round's own beat sets: shot with --set like the slices, but not slices of the campaign (no unit list, any length))
export const FIX_SETS = {
  // (hwfix3, 2 Dec: the owner's dec1-play2 follow-up, each item's moment, before and after: Ocampo's hair and hands at the
  // Clift's desk (14/15/32/33.webp), Price's hair, shirt and hands (31/35), Mercer at the hearing (36), the bakery's window
  // and Park (40), every set with a window, Det. Doug on the bar stool (37/38), the kerb cars on the way to the bakery (39),
  // the Waymo's end lens (24), the ward and the hearing on a phone)
  fix3: {
    name: 'Hotel Week fix 3: the owner\'s play of 1-2 Dec, the follow-up',
    missions: ['M01', 'M02', 'M04', 'M05', 'N1', 'N2', 'N3', 'M07', 'M11'],
    beats: [
      { n: '01', name: 'ocampo-n1', m: 'N1', jump: 's4-ritual', when: SUB('/Fourteen[-\\u2011]twelve/'), wait: 0.8 },
      { n: '02', name: 'ocampo-n2', m: 'N2', jump: null, when: SUB('/How long now/i'), wait: 0.8 },
      { n: '03', name: 'price-lunch', m: 'M04', jump: 'lunch', step: 'lunch', si: 2, secs: 1.8, clock: 'D2 13:00' },
      { n: '04', name: 'tidewater-wide', m: 'M04', jump: 'lunch', step: 'lunch', si: 0, secs: 2.2, clock: 'D2 13:00' },
      { n: '05', name: 'hearing-wide', m: 'M05', jump: 'hearing', step: 'hearing', si: 0, secs: 2.2, clock: 'D3 10:00' },
      { n: '06', name: 'price-lectern', m: 'M05', jump: 'hearing', step: 'hearing', si: 5, secs: 2.0, clock: 'D3 10:00', span: 12 },
      { n: '07', name: 'doug-and-mercer', m: 'M05', jump: 'hearing', step: 'hearing', si: 6, secs: 1.0, clock: 'D3 10:00', span: 12 },
      { n: '08', name: 'mercer-close', m: 'M05', jump: 'hearing', step: 'hearing', si: 7, secs: 0.8, clock: 'D3 10:00', span: 12 },
      { n: '09', name: 'ward', m: 'M05', jump: 'victor', step: 'victor', si: 1, secs: 1.6, clock: 'D3 08:30' },
      { n: '10', name: 'doug-bar-stool', m: 'N3', jump: null, when: SUB('/A man should/i'), wait: 0.8 },
      { n: '11', name: 'doug-bar', m: 'N3', jump: null, when: SUB('/You didn.t pick up/i'), wait: 0.8 },
      { n: '12', name: 'kerb-cars', m: 'M07', jump: 'to-bakery', drive: 60, when: DRIVING, wait: 6, clock: 'D4 10:00', span: 30 },
      { n: '13', name: 'bakery-park', m: 'M07', jump: 'bakery', step: 'bakery', si: 1, secs: 1.6, clock: 'D4 10:00' },
      { n: '14', name: 'bakery-wide', m: 'M07', jump: 'bakery', step: 'bakery', si: 0, secs: 2.2, clock: 'D4 10:00' },
      { n: '15', name: 'bakery-park-close', m: 'M07', jump: 'bakery', step: 'bakery', si: 11, secs: 1.2, clock: 'D4 10:00', span: 12 },
      { n: '16', name: 'room-1412', m: 'M01', jump: 's3-call', when: `${TYPE('call')} && WAGMI.hwInSet?.()`, wait: 1.2, clock: 'D1 16:40' },
      { n: '17', name: 'waymo-end', m: 'M02', jump: 'ridein', step: 'ridein', si: 5, secs: 1.2, clock: 'D1 19:01', span: 12 },
      { n: '18', name: 'park-office', m: 'M11', jump: 'watch', step: 'watch', si: 1, secs: 1.6, clock: 'D6 11:00' },
      { n: '19', name: 'masked-a', m: 'M02', jump: 'robbery', step: 'robbery', si: 1, secs: 1.6, clock: 'D1 18:08' },
      // (the calls class: the caller's face live and talking on every call, the phone in his hand)
      { n: '20', name: 'call-doug-m05', m: 'M05', jump: 's8-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D3 08:52' },
      { n: '21', name: 'call-park-m09', m: 'M09', jump: 's7-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D5 10:00', span: 120 },
      { n: '22', name: 'call-doug-room-m11', m: 'M11', jump: 's2-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D6 08:00' },
      { n: '23', name: 'call-mercer-m10', m: 'M10', jump: 's9-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D5 22:00', span: 30 },
      { n: '24', name: 'news-tv-m09', m: 'M09', jump: 'news', step: 'news', si: 1, secs: 2, clock: 'D5 09:08' },
      { n: '25', name: 'm08-terrace-mercer', m: 'M08', jump: 's3-impair', step: 'terrace', si: 3, secs: 1.4, clock: 'D4 20:30', span: 30 },
    ],
  },
  // (hwfix4 / r56, 2 Dec: the owner's r56 list, each issue class at several of its instances, before and after: Rosa,
  // the hair, Park's face, Jake's profile and phone, Doug at the bar, the backdrops and stage sets, a story car on foot,
  // the foreground blockers, the clock's light, the calls, the M01 plants)
  fix4: {
    name: 'Hotel Week fix 4 (r56): the owner\'s classes, swept',
    missions: ['M01', 'M03', 'M04', 'M05', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12', 'M13', 'N3', 'N4'],
    beats: [
      { n: '01', name: 'rosa-scheme', m: 'M10', jump: 'scheme', step: 'scheme', si: 1, secs: 1.6, clock: 'D5 19:00', span: 20 },
      { n: '02', name: 'rosa-florist', m: 'M09', jump: 's13-npc', step: 'florist', si: 2, secs: 1.6, clock: 'D5 11:30', span: 20 },
      { n: '03', name: 'ocampo-n4-lobby', m: 'N4', jump: 'lobby4', step: 'lobby4', si: 1, secs: 1.4, clock: 'D5 01:00', span: 20 },
      { n: '04', name: 'price-lunch', m: 'M04', jump: 'lunch', step: 'lunch', si: 2, secs: 1.8, clock: 'D2 13:00' },
      { n: '05', name: 'park-bakery', m: 'M07', jump: 'bakery', step: 'bakery', si: 1, secs: 1.6, clock: 'D4 10:00' },
      { n: '06', name: 'jake-call-m11', m: 'M11', jump: 's2-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D6 08:00' },
      { n: '07', name: 'dana-call-m01', m: 'M01', jump: 's3-call', answer: true, when: `${TYPE('call')} && WAGMI.hwInSet?.() && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D1 16:40' },
      { n: '08', name: 'doug-bar-n3', m: 'N3', jump: null, when: SUB("/You didn.t pick up/i"), wait: 0.8 },
      { n: '09', name: 'glass-house', m: 'M08', jump: 'party', step: 'party', si: 0, secs: 2.0, clock: 'D4 20:00' },
      { n: '10', name: 'coffee-kerb', m: 'M03', jump: 's2-npc', step: 'coffee', si: 1, secs: 1.6, clock: 'D2 08:00' },
      { n: '11', name: 'station-lineup', m: 'M03', jump: 's28-npc', step: 'lineup', si: 1, secs: 1.6, clock: 'D2 11:45' },
      { n: '12', name: 'dana-call-m10-foot', m: 'M10', jump: 's7-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D5 19:20', span: 30 },
      { n: '13', name: 'ruiz-step-away', m: 'M11', jump: 's22-npc', step: 'ruiz11', si: 0, secs: 1.6, clock: 'D6 19:30', span: 20 },
      { n: '14', name: 'avocado-man', m: 'M13', jump: 'victor13', step: 'victor13', si: 1, secs: 1.6, clock: 'D7 19:34' },
      { n: '15', name: 'the-stock', m: 'M12', jump: 's3-npc', step: 'stock', si: 1, secs: 1.6, clock: 'D6 22:10', span: 20 },
      { n: '16', name: 'hearing-wide', m: 'M05', jump: 'hearing', step: 'hearing', si: 0, secs: 2.2, clock: 'D3 10:00' },
      { n: '17', name: 'park-rotunda', m: 'M05', jump: 'park', step: 'park', si: 1, secs: 1.6, clock: 'D3 11:40' },
      { n: '18', name: 'mercer-door', m: 'M08', jump: 'door', step: 'door', si: 2, secs: 1.6, clock: 'D4 20:44', span: 20 },
      { n: '19', name: 'price-and-doug', m: 'M13', jump: 'partners', step: 'partners', si: 1, secs: 1.6, clock: 'D7 08:30' },
      { n: '20', name: 'call-park-m09', m: 'M09', jump: 's7-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 2.5, clock: 'D5 10:00', span: 120 },
    ],
  },
  // (hwfix5 / r57, 2 Dec: the owner's r57 list as classes: the hair (Ocampo at the Clift's desk on all seven nights, the
  // N3/N5/N6 lobby never shot before; Price; Park; Jake), Park's face, Jake's profile, the lens rule (phone portrait and
  // the leftovers), the backdrops, the light for the clock, the calls)
  fix5: {
    name: 'Hotel Week fix 5 (r57): the owner\'s classes, swept',
    missions: ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'M03', 'M04', 'M05', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12', 'M13'],
    beats: [
      { n: '01', name: 'ocampo-n1', m: 'N1', jump: 's4-ritual', when: SUB('/Fourteen[-\\u2011]twelve/'), wait: 0.8 },
      { n: '02', name: 'ocampo-n2', m: 'N2', jump: 's1-ritual', when: SUB('/How long now/i'), wait: 0.8 },
      { n: '03', name: 'ocampo-n3', m: 'N3', jump: 's1-ritual', when: SUB('/been here since nine/i'), wait: 0.8 },
      { n: '04', name: 'ocampo-n4', m: 'N4', jump: 'lobby4', step: 'lobby4', si: 1, secs: 1.4, clock: 'D5 01:00', span: 20 },
      { n: '05', name: 'ocampo-n5', m: 'N5', jump: 's3-ritual', when: SUB('/didn.t see you/i'), wait: 0.8 },
      { n: '06', name: 'ocampo-n6', m: 'N6', jump: 's2-ritual', when: `WAGMI.hwInSet?.() && JSON.stringify(WAGMI.shotNow?.names || '').includes('Ocampo') && WAGMI.shotNow?.si >= 1`, wait: 1.2 },
      { n: '07', name: 'ocampo-n7', m: 'N7', jump: 's1-ritual', when: SUB('/what are you doing talking/i'), wait: 0.8 },
      { n: '08', name: 'price-lunch', m: 'M04', jump: 'lunch', step: 'lunch', si: 2, secs: 1.8, clock: 'D2 13:00' },
      { n: '09', name: 'glass-house', m: 'M08', jump: 'party', step: 'party', si: 0, secs: 2.0, clock: 'D4 20:00' },
      { n: '10', name: 'park-bakery', m: 'M07', jump: 'bakery', step: 'bakery', si: 1, secs: 1.6, clock: 'D4 10:00' },
      { n: '11', name: 'park-rotunda', m: 'M05', jump: 'park', step: 'park', si: 1, secs: 1.6, clock: 'D3 11:40' },
      { n: '12', name: 'jake-1412-d6', m: 'M11', jump: 's2-call', when: `${TYPE('call')} && WAGMI.hwInSet?.()`, wait: 1.2, clock: 'D6 08:00' },
      { n: '13', name: 'doug-bar-n3', m: 'N3', jump: 's1-ritual', when: SUB("/You didn.t pick up/i"), wait: 0.8 },
      { n: '14', name: 'ruiz-step-away', m: 'M11', jump: 's22-npc', step: 'ruiz11', si: 0, secs: 1.6, clock: 'D6 19:30', span: 20 },
      { n: '15', name: 'avocado-man', m: 'M13', jump: 'victor13', step: 'victor13', si: 1, secs: 1.6, clock: 'D7 19:34' },
      { n: '16', name: 'the-stock', m: 'M12', jump: 's3-npc', step: 'stock', si: 1, secs: 1.6, clock: 'D6 22:10', span: 20 },
      { n: '17', name: 'price-and-doug', m: 'M13', jump: 'partners', step: 'partners', si: 1, secs: 1.6, clock: 'D7 08:30' },
      { n: '18', name: 'scheme-1', m: 'M10', jump: 'scheme-1', step: 'scheme-1', si: 0, secs: 1.4, clock: 'D5 19:10', span: 20 },
      { n: '19', name: 'shot-1', m: 'M10', jump: 'shot-1', step: 'shot-1', si: 0, secs: 1.4, clock: 'D5 23:10', span: 30 },
      { n: '20', name: 'coffee-kerb', m: 'M03', jump: 's2-npc', step: 'coffee', si: 1, secs: 1.6, clock: 'D2 08:00' },
      { n: '21', name: 'station-lineup', m: 'M03', jump: 's28-npc', step: 'lineup', si: 1, secs: 1.6, clock: 'D2 11:45' },
      { n: '22', name: 'hearing-wide', m: 'M05', jump: 'hearing', step: 'hearing', si: 0, secs: 2.2, clock: 'D3 10:00' },
      { n: '23', name: 'mercer-door', m: 'M08', jump: 'door', step: 'door', si: 2, secs: 1.6, clock: 'D4 20:44', span: 20 },
      { n: '24', name: 'm08-escape-street', m: 'M08', jump: 'escape', drive: 40, when: DRIVING, wait: 5, clock: 'D4 21:05', span: 30 },
      { n: '25', name: 'call-park-m09', m: 'M09', jump: 's7-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 8, clock: 'D5 10:00', span: 120 },
      { n: '26', name: 'call-dana-m10-foot', m: 'M10', jump: 's7-call', answer: true, when: `${TYPE('call')} && !!document.querySelector('#wg .wg-line:not(.hide)')`, wait: 8, clock: 'D5 19:20', span: 30 },
    ],
  },
};

/** The set's beats, numbered as they are filed. */
export const setOf = (tag) => { const s = SETS[tag] || FIX_SETS[tag]; if (!s) throw new Error(`no beat set ${tag} (${Object.keys(SETS).join(', ')})`); return s; };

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

// (Goonstown, 2 Dec, the owner: "every cutscene gets the dark underworld look": the cutscene grade swept as a class. Every
// cutscene of Acts I-III, each at its second shot (its first if it has one), the opening's noodle counter and Room 1412,
// and the seven nights' lobby at the Clift's desk (fix5's beats). Built from the local world as it is, so a scene added
// to the story is in the sheet. `&cinegrade=off` (hw-beats --extra) shoots the same beats without the grade: the before)
Object.defineProperty(FIX_SETS, 'goon', { enumerable: true, get() {
  const w = JSON.parse(readFileSync(new URL('./test-packs/hotel-week/world.json', import.meta.url), 'utf8'));
  const beats = [{ n: '001', name: 'opening-counter', opening: true, step: 'opening', si: 4, secs: 2.2 }, { n: '002', name: 'opening-1412', opening: true, step: 'opening', si: 6, secs: 1.4 }];
  let i = 3;
  for (const m of w.missions) m.steps.forEach((s, k) => {
    if (s.type !== 'cutscene' || !s.id || !Array.isArray(s.shots) || !s.shots.length) return;
    // (r59: started at the steps that stage it, the run of npc and time steps just before it (a street scene's other
    // people stood beside the hero, its hour and light), so its listener is in the frame; jumped to the cutscene itself,
    // M10's lot and M13's water's edge were shot with Jake alone, his back to an empty lens)
    // (and past the scene's own earlier cutscenes, so a second cutscene at a place (M10's shot-1) has its people too: the
    // jump the first npc or time step of that run)
    let j = k; while (j > 0 && ['npc', 'time', 'cutscene'].includes(m.steps[j - 1]?.type) && m.steps[j - 1]?.id) j--;
    while (j < k && !['npc', 'time'].includes(m.steps[j].type)) j++;
    beats.push({ n: String(i++).padStart(3, '0'), name: `${m.id}-${s.id}`, m: m.id, jump: m.steps[j].id, step: s.id, si: s.shots.length > 1 ? 1 : 0, secs: 1.4, span: 600 });
  });
  for (const b of FIX_SETS.fix5.beats.slice(0, 7)) beats.push({ ...b, n: String(i++).padStart(3, '0'), name: b.name.replace('ocampo', 'desk') });
  // (r59: the shots that open two scenes on purpose, as beats of their own (at their first shot): M13's footage on the
  // laptop's clips, the climax's hero wide at the water's edge)
  for (const [nm, si] of [['M13-footage', 0], ['M13-edge', 0]]) { const b = beats.find((x) => x.name === nm); if (b) beats.push({ ...b, n: String(i++).padStart(3, '0'), name: `${nm}-open`, si }); }
  return { name: 'Goonstown: every cutscene, the grade', missions: [...new Set(w.missions.map((m) => m.id))], beats };
} });
