// Hotel Week: the continuity ledger (the master prompt, section 5), as data the checks verify. Each entry is a plant and
// its payoff: the scene each lives in and words that must be in it (what is said or what we see). If a scene moves, its
// partner moves with it; scripts/storykit-showcase-hotel.ts --gate fails when either side's words are gone. `ours` marks
// the story crew's own additions (BRIEF 4a), kept to the same rule. `cut` (plant null): a plant the owner cut, and where it was.
import { byId, words } from './script/index.mjs';

export const LEDGER = [
  { what: '"You\'re on mute" pays off as "You\'re not on mute"', plant: ['M01.call', "You're on mute"], payoff: ['M11.ride', "you're not on mute"] },
  { what: 'The viral post and its caption save Jake in the paint booth and end as the sign on the door', plant: ['M01.call', 'On the door handle, the sign from the photograph: DO NOT DISTURB'],
    payoff: ['M11.booth', 'Thirteen years. Do not disturb.'], end: ['N7.ritual', 'He hangs the DO NOT DISTURB sign on the door'] },
  { what: '"You don\'t even have to come inside" ends with vegetables on the kitchen counter', plant: ['M01.dana', "You don't even have to come inside."], payoff: ['M14.counter', 'He comes inside this time'] },
  { what: 'The robotaxi waiting outside the market becomes the footage of Doug\'s car, eleven minutes early', plant: ['M01.ride', 'I will wait here with my hazard lights on'],
    payoff: ['M13.footage', 'eleven minutes before the first emergency call'] },
  { what: 'The recorder, the envelope, the horn and the unmarked car return as the news footage', plant: ['M02.favor1', 'the camera recorder'], also: [['M03.favors', 'thick envelope'], ['M03.favors', 'tap the horn twice'], ['M03.favors', 'drives an unmarked police car']],
    payoff: ['M09.news', 'with the store\'s security recorder under his arm'] },
  { what: 'The horn at the cold-storage dock marks where Victor is held', plant: ['M03.favors', 'tap the horn twice'], payoff: ['M13.table', 'honked the horn for him'] },
  { what: 'The coffee is safe on Day Two, dosed on Day Four and refused on Day Six', plant: ['M03.coffee', 'Vietnamese iced coffee'], also: [['M07.mask', 'every drink that reaches Jake through Doug is dosed']], payoff: ['M11.ride', 'Thirsty?'] },
  { what: '"You can\'t automate judgment" is answered by "It just remembers"', plant: ['M03.ride', "You can't automate judgment."], payoff: ['M13.knees', 'It just remembers.'] },
  { what: '"It\'s not him" becomes "It didn\'t happen that way"', plant: ['M03.lineup', "It's not him."], payoff: ['M11.ride', "It didn't happen that way."] },
  { what: '"That\'s why you\'re still useful" becomes the hero-witness offer', plant: ['M03.lineup', "That's why you're still useful."], payoff: ['M11.offer', "you're my hero witness again"] },
  { what: 'The noodle owner who refuses Doug\'s money hands him a bill', plant: ['M03.noodle', 'never let me pay'], payoff: ['M13.falls', 'a bill'] },
  { what: '"Send it to me. You lose things" makes Dana\'s copy the only one left', plant: ['M06.video', 'Because you lose things. Send it.'], payoff: ['M09.dana', "He didn't wipe mine."], also: [['M12.dana', 'Park has everything: the video']] },
  { what: '"Congratulations, Dad" as a threat becomes "Enjoy your game, Dad" as a gift', plant: ['N3.ritual', 'Congratulations, Dad.'], payoff: ['N7.ritual', 'Enjoy your game, Dad.'] },
  { what: '"I\'m explaining how this looks" becomes "Now it looks"', plant: ['N3.ritual', "I'm explaining how this looks."], payoff: ['M09.doug', 'Now it looks.'] },
  { what: 'The USB drive in the {PS5} holds the bridge recording', plant: null, cut: 'its plant (M01.room, the look round Room 1412: "The spare drive in the back") was cut by the owner, 1 Dec', payoff: ['N5.ritual', 'He copies the recording from his phone to the USB drive'], end: ['N6.ritual', 'hands it through the door'] },
  { what: '"He drew" becomes "I\'m not saying it again"', plant: ['M10.bridge', 'He drew.'], payoff: ['M11.rain', "I'm not saying it again."] },
  { what: 'Jake never pays for the vegetables, and Victor "wrote it down"', plant: ['M02.towel', 'presses it down hard'], payoff: ['M13.victor', 'I wrote it down.'], end: ['M14.drive', 'You still owe me for the vegetables'] },
  { what: 'Fame frames Jake on Day Five and saves him on Day Six', plant: ['M09.news', 'Hotel Guy is now at the center'], payoff: ['M11.booth', "That's Hotel Guy"] },
  { what: 'Thirteen years of waiting, thirteen more, "Ask me in thirteen years"', plant: ['M01.call', "I've waited thirteen years"], also: [['M06.dinner', "Thirteen years from now he'll be thirteen."]], payoff: ['M13.knees', 'Ask me in thirteen years.'] },
  { what: 'Jake is a passenger all week and drives his own car only in Mission 14', plant: ['M02.ridein', 'Jake gets into the passenger seat'], payoff: ['M14.drive', 'For the first time in the game Jake drives his own car'] },
  // ── the story crew's own (BRIEF 4a): kept to the same rule ──
  { ours: true, what: '"I\'m always in the neighborhood" is answered by "He was the neighborhood"', plant: ['M02.doug', "I'm always in the neighborhood."], payoff: ['M13.footage', 'He was the neighborhood.'] },
  { ours: true, what: 'Park\'s "If you remember a fifth, call me" ends as a five-line statement', plant: ['M05.park', 'If you remember a fifth, call me directly.'], payoff: ['M14.drive', "It's five lines long."] },
  { ours: true, what: 'Doug\'s "Breathe out slower than you breathe in" comes back from Jake, with Doug on his knees', plant: ['M02.doug', 'Breathe out slower than you breathe in, Jake.'], payoff: ['M13.knees', 'Breathe out slower than you breathe in, Doug.'] },
  { ours: true, what: 'The watch Jake wears on Day One is the open call on Day Six', plant: null, cut: 'its plant (M01.room, the look round Room 1412: "The watch says") was cut by the owner, 1 Dec', payoff: ['M11.ride', 'green dot on Jake\'s wrist'] },
  { ours: true, what: 'The night clerk\'s "How long now?" every night, answered at last with "Four minutes"', plant: ['N1.ritual', 'How long now?'], payoff: ['N7.ritual', 'Four minutes.'] },
  { ours: true, what: 'Victor\'s book: "They took what I let them find" pays off as the book kept on his body', plant: ['M05.victor', 'They took what I let them find.'], payoff: ['M13.victor', 'The real book he kept on his body'] },
  { ours: true, what: 'The horn at the dock: two taps as Doug\'s accomplice on Day Two, two taps as Jake\'s key on Day Seven', plant: ['M03.favors', 'tap the horn twice'], payoff: ['M13.door', 'tap the horn twice'] },
  { ours: true, what: 'The robotaxi\'s "I will wait" (Day One) is the wall of waiting cars across Price\'s gate (Day Seven)', plant: ['M01.ride', 'I will wait here with my hazard lights on'], payoff: ['M13.dock', 'I will wait here with my hazard lights on'] },
  { ours: true, what: 'Jake carries things for Doug all week; on Day Seven he carries Victor', plant: ['M02.favor1', 'Carry it out to my car'], payoff: ['M13.carry', 'You carry things for people.'] },
  { ours: true, what: 'Doug promises coffee on Day One and keeps it on Day Two: the small promises that make the big ones believed', plant: ['M02.circle', "Then I'll bring coffee."], payoff: ['M03.coffee', 'I said I would.'] },
  { ours: true, what: 'Price\'s bridge lights, dark at midnight, are lit end to end on the last night', plant: ['M04.lunch', 'every one of them dark at midnight'], payoff: ['N7.ritual', 'the bridge lit end to end'] },
];

/** The scene's whole text (what is said and what we see), in the build's words. */
const textOf = (sid) => byId(sid).items.map((i) => (i.text ? words(i.text) : '')).join('\n');
export function ledgerProblems() {
  const out = [];
  for (const e of LEDGER) for (const [side, ref] of [['plant', e.plant], ['payoff', e.payoff], ['end', e.end], ...(e.also || []).map((r) => ['also', r])]) {
    if (!ref) continue;
    let t; try { t = textOf(ref[0]); } catch { out.push(`ledger "${e.what}": ${side} scene ${ref[0]} is gone`); continue; }
    if (!t.toLowerCase().includes(ref[1].toLowerCase())) out.push(`ledger "${e.what}": ${side} words "${ref[1]}" are not in ${ref[0]}`);
  }
  return out;
}
