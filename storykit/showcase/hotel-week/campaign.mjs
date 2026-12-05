// Hotel Week: the machine-readable campaign (the master prompt's "machine-readable campaign definition"): fourteen
// missions and seven nights with stable ids, the countdown and the clock, the light, objectives, checkpoints, completion,
// the state each one leaves (day, safe places, favors, evidence, relationships), and the scenes that tell it. In the
// build's words (HotelWeek/SUBSTITUTIONS.md). gen.mjs builds the pack from it and the screenplay (script/); campaign.json
// is written beside it and the story crew copies it to HotelWeek/CAMPAIGN.json:
//   node storykit/showcase/hotel-week/campaign.mjs [--out <path>]
// Every countdown is checked against the clock: the unlock is midnight at the end of Day Seven, so a countdown of
// 160:00:00 is 08:00 on Day One.
import { writeFileSync } from 'node:fs';
import { SCENES } from './script/index.mjs';

export const WEEK = [
  { day: 1, weekday: 'Wednesday', name: 'A Perfectly Ordinary Day', act: 1, light: 'warm daylight, quiet humor, optimism' },
  { day: 2, weekday: 'Thursday', name: 'Welcome to the City', act: 1, light: 'bright, kinetic and seductive, with a trace of unease' },
  { day: 3, weekday: 'Friday', name: 'Something to Lose', act: 2, light: 'institutional marble, then domestic warmth, then the low light of the lobby bar' },
  { day: 4, weekday: 'Saturday', name: 'Nothing Is What It Seems', act: 2, light: 'glass, luxury and the Bay at dusk, then smeared light and chemical distortion' },
  { day: 5, weekday: 'Sunday', name: 'The Price of Knowing', act: 2, light: 'an overcast hangover, media glare, then fog and sodium light under the bridge' },
  { day: 6, weekday: 'Monday', name: 'The Last Ride', act: 3, light: 'rain, fog, isolation, night driving and betrayal' },
  { day: 7, weekday: 'Tuesday', name: 'Checkmate', act: 3, light: 'hard daylight on the waterfront, a violent dusk, then a calm, clear night' },
];

// June in San Francisco (the season the master prompt's light asks for: the Bay at dusk at 8 p.m., a violent dusk at the
// signing): first light 05:15, sunrise 05:48, the morning fog burning off by 11, golden hour from 19:40, sunset 20:35,
// dark by 21:10. Each light names the engine's nearest time preset (schema TIMES) for an engine without a clock.
export const LIGHTS = {
  'fog-morning': { time: 'dawn', sky: 'low fog, the sun a pale disc behind it; wet streets; street lamps just off', lamps: false },
  morning: { time: 'midday', sky: 'thin high fog burning off, white glare', lamps: false },
  noon: { time: 'midday', sky: 'clear, hard sun, short shadows', lamps: false },
  afternoon: { time: 'midday', sky: 'clear, the light lowering and warming', lamps: false },
  golden: { time: 'golden', sky: 'low warm sun down the east-west streets, long shadows', lamps: false },
  dusk: { time: 'twilight', sky: 'the sun just down, a pink band over the ocean, the first windows lit', lamps: true },
  'dusk-bay': { time: 'twilight', sky: 'the Bay at dusk: a peach sky behind the bridge, the water silver', lamps: true },
  'blue-hour': { time: 'twilight', sky: 'deep blue, every street lamp on, headlights', lamps: true },
  night: { time: 'midnight', sky: 'night, the fog coming in over the hills, lit windows', lamps: true },
  'lobby-bar': { time: 'midnight', sky: 'night outside; inside, low amber light', lamps: true },
  'late-night-smear': { time: 'midnight', sky: 'one in the morning, the lights smeared and doubled (the dose)', lamps: true },
  overcast: { time: 'midday', sky: 'a flat white overcast, no shadows: a hangover', lamps: false },
  'overcast-glare': { time: 'midday', sky: 'overcast, and the glare of the television in the room', lamps: false },
  marble: { time: 'midday', sky: 'daylight through a dome onto marble', lamps: false },
  'fog-evening': { time: 'golden', sky: 'the evening fog pouring over the hills, the sun gone orange inside it', lamps: false },
  'night-fog': { time: 'midnight', sky: 'night and thick fog, the street lamps haloed', lamps: true },
  'fog-sodium': { time: 'midnight', sky: 'fog under the bridge, orange sodium lamps, black water; the foghorn every twenty seconds', lamps: true },
  '2am': { time: 'midnight', sky: 'two in the morning, empty streets, the bus lit inside', lamps: true },
  'rain-morning': { time: 'dawn', sky: 'rain, grey morning light', lamps: true },
  rain: { time: 'midday', sky: 'rain, low cloud, the tops of the towers gone', lamps: false },
  'rain-dusk': { time: 'twilight', sky: 'rain at dusk, the wipers, red tail-lights smeared', lamps: true },
  'rain-night': { time: 'midnight', sky: 'rain and fog at night, the skyline gone', lamps: true },
  'late-night': { time: 'midnight', sky: 'one in the morning, rain stopped, everything wet', lamps: true },
  'hard-day': { time: 'midday', sky: 'hard clear daylight, sharp shadows on the waterfront', lamps: false },
  'afternoon-hard': { time: 'midday', sky: 'late afternoon, still hard and bright', lamps: false },
  'golden-hard': { time: 'golden', sky: 'the sun low over the industrial waterfront, the cranes black against it', lamps: false },
  'violent-dusk': { time: 'golden', sky: 'a violent dusk: a red and orange sky behind the cranes, the water copper', lamps: true },
  'clear-night': { time: 'midnight', sky: 'a calm, clear night, every light in the city on, the bridge lit end to end', lamps: true },
  dawn: { time: 'dawn', sky: 'first grey light in the window', lamps: true },
};

// The favor log (the four engines: the passenger seat). Every favor the player does, where, and who filmed it; Mission
// 09's news plays the log back in this order, then the reception.
export const FAVORS = [
  { id: 'recorder', unit: 'M02', verb: 'carry', label: "Carried the market's recorder out to Doug's car", place: 'reyes-market', filmedBy: 'a man across Ellis St' },
  { id: 'envelope', unit: 'M03', verb: 'hold', label: 'Held an envelope while Doug tied his shoe', place: 'hyde-st', filmedBy: 'a teenager across Hyde St' },
  { id: 'horn', unit: 'M03', verb: 'honk', label: 'Honked twice at the cold-storage side door', place: 'cold-storage', filmedBy: 'a dock worker on a forklift' },
  { id: 'block', unit: 'M03', verb: 'drive', label: "Drove Doug's police car round the block", place: 'polk-block', filmedBy: 'a woman walking a dog' },
  { id: 'pursuit', unit: 'M04', verb: 'drive', label: "Drove Doug's car in a chase through SoMa", place: 'soma-building', filmedBy: 'a passenger on a bus' },
];
// (the reception clip is not a favor: it is what sixty guests filmed at the glass house, M08)

// The evidence: what exists, who holds it, and when it changes hands.
export const EVIDENCE = {
  'robbery-video': 'four seconds of the shooter lifting his mask, on Jake\'s phone (M02); wiped by Doug (N4)',
  'dana-copy': "Dana's copy of the robbery video (M06); the only one left (M09, M12)",
  'portal-copy': "the copy Jake uploads to Park's evidence portal (M06); pulled by someone with a login (M09)",
  recorder: "Reyes Market's security recorder, carried to Doug's car (M02); never logged",
  statement: "Jake's four-line statement, typed by Doug (M02)",
  'park-card': "Inspector Park's card (M05)",
  ultrasound: 'the ultrasound photograph (M06): not evidence; Jake carries it to the end',
  'shoe-recording': "forty seconds of Jake's own shoe (M08): the terrace conversation is not on it",
  'blood-draw': 'blood drawn and logged at 09:51 at the clinic on Post Street (M09)',
  'hotel-camera': "the hotel camera: Jake sober at 17:00 and in Doug's car at 17:02 on Day Four (named by Park, M09)",
  'port-permit': "Rosa's detail: a port parking permit on the gray van's windshield (M09)",
  'bridge-recording': "Jake's phone recording of the shooting under the bridge (M10), copied to the USB drive in the PS5 (N5)",
  'usb-drive': 'the spare USB drive in the back of the PS5 (M01): holds the bridge recording (N5), handed to Ruiz (N6)',
  'watch-recording': "the open call on Jake's watch to Park's recorder: Doug's last ride (M11)",
  'ruiz-testimony': "Ruiz's testimony (M11 onward)",
  'robotaxi-footage': "the robotaxi company's warrant return: outside Reyes Market (Doug's car around the corner, eleven minutes early) and under the bridge (M13)",
  'victor-book': "Victor's book of payments, names and plates (kept on his body; found M13)",
  filings: 'the public contract filings from the hearing (Dana, M13)',
};

// The safe places, taken away one at a time (the master prompt): the store, the car, home, the hotel lobby, the hotel room.
export const SAFE = ['store', 'car', 'home', 'lobby', 'room'];

const U = (o) => o;
export const UNITS = [
  // ═══ ACT I ═══
  U({ id: 'M01', kind: 'mission', act: 1, day: 1, title: 'Out of Office', countdown: '160:00:00', clock: { start: '08:00', end: '17:41' },
    lights: [['08:00', 'fog-morning'], ['08:04', 'morning'], ['16:40', 'afternoon'], ['17:12', 'afternoon']], weather: 'clear',
    scenes: ['M01.open', 'M01.call', 'M01.dana', 'M01.ride', 'M01.feed'],
    objectives: [['call', 'Finish the conference call'], ['errand', "Accept Dana's grocery request"],
      ['ride', 'Ride through the city'], ['enter', 'Enter Reyes Market'], ['veg', 'Collect the vegetables']],
    checkpoints: [['room', 'in Room 1412 at 16:40, the call done'], ['ride', 'in the robotaxi on Geary, the errand accepted']],
    completion: 'Jake is inside Reyes Market with the vegetables in a bag; the robotaxi waits outside with its hazards on.',
    recovery: 'The robotaxi ride cannot fail; leaving the room early returns the player to it with the call done.',
    state: { robotaxiWaiting: 'reyes-market', post: { views: '4.1M', mood: 'legend' } }, relationship: {} }),
  U({ id: 'M02', kind: 'mission', act: 1, day: 1, title: 'The Witness', countdown: '150:00:00', clock: { start: '18:00', end: '20:40' },
    lights: [['18:00', 'golden'], ['19:42', 'golden'], ['20:30', 'dusk']], weather: 'clear',
    scenes: ['M02.aisle', 'M02.robbery', 'M02.towel', 'M02.d1', 'M02.doug', 'M02.favor1', 'M02.ridein', 'M02.witness', 'M02.circle', 'M02.door', 'M02.statement'],
    objectives: [['survive', 'Survive the robbery'], ['film', 'Film the shooter through the window'], ['help', 'Help Victor'], ['doug', 'Talk to Doug'],
      ['carry', 'Carry the recorder to his car'], ['rideDoug', 'Ride with Doug'], ['deliver', 'Deliver the groceries']],
    checkpoints: [['help', 'kneeling by Victor, the towel pressed down'], ['rideDoug', "in Doug's passenger seat on Ellis St"]],
    completion: "Jake leaves the bag on his own doorstep and signs a four-line statement; Doug runs him back to the hotel. The player has seen Doug's call to the shooter.",
    recovery: 'Jake is never a combatant in the robbery: staying down is the only way through, and a restart puts him behind the produce bin.',
    favors: ['recorder'], evidence: { add: ['robbery-video', 'statement', 'recorder'] }, safeLost: ['store'],
    state: { robotaxiWaiting: null, robotaxiSaw: 'reyes-market (17:41 to 18:16): Doug\'s car around the corner at 17:52', witnessKnownTo: 'doug' },
    relationship: { doug: 2, dana: -1 }, playerKnows: 'Doug is tied to the shooter' }),
  U({ id: 'N1', kind: 'night', act: 1, day: 1, title: 'Night One', countdown: '145:00:00', clock: { start: '23:00', end: '03:40' },
    lights: [['22:55', 'night'], ['03:40', 'night']], weather: 'clear', scenes: ['N1.ritual'],
    ritual: { breaks: 'He does not sleep.', call: 'a text from Dana: "The avocados are perfect. Who is that man?"', visitor: 'Doug, at the kerb' },
    objectives: [['lobby', 'Cross the lobby'], ['room', 'Go up to 1412'], ['window', 'Watch the footage again']],
    completion: 'Jake watches his four seconds of footage again and again; the clock reaches 03:40 and he is still awake.', relationship: {} }),
  U({ id: 'M03', kind: 'mission', act: 1, day: 2, title: 'The Passenger Seat', countdown: '136:00:00', clock: { start: '08:00', end: '11:55' },
    lights: [['08:00', 'fog-morning'], ['08:06', 'morning'], ['11:45', 'noon']], weather: 'clear',
    scenes: ['M03.coffee', 'M03.ride', 'M03.noodle', 'M03.favors', 'M03.tohyde', 'M03.todock', 'M03.topolk', 'M03.d2', 'M03.tostation', 'M03.lineup'],
    objectives: [['ride', 'Ride through the neighborhoods'], ['watch', 'Watch how people treat Doug'], ['favors', 'Do the three favors'],
      ['suspect', 'Look at the suspect'], ['refuse', 'Refuse the false identification']],
    checkpoints: [['favors', 'after the noodle counter, back in the car'], ['suspect', 'in the lot behind the station']],
    completion: 'Jake refuses to identify Teo, who is cut loose. "That\'s why you\'re still useful."',
    recovery: 'The one-block drive cannot fail: a crash puts the car back at the kerb with Doug laughing.',
    favors: ['envelope', 'horn', 'block'], drink: { coffee: 'safe' }, relationship: { doug: 2 } }),
  U({ id: 'M04', kind: 'mission', act: 1, day: 2, title: 'Friends in High Places', countdown: '131:00:00', clock: { start: '13:00', end: '15:20' },
    lights: [['13:00', 'noon'], ['14:40', 'afternoon']], weather: 'clear',
    scenes: ['M04.lunch', 'M04.tosoma', 'M04.call', 'M04.chase', 'M04.bag', 'M04.entrance', 'M04.r1'],
    objectives: [['price', 'Meet Price'], ['answer', 'Answer his question about the grocer'], ['pursuit', 'Drive the pursuit'], ['bag', 'Watch Doug take the documents']],
    checkpoints: [['pursuit', "at the wheel of Doug's car on Folsom, the van ahead"]],
    completion: 'Doug puts the bag of documents in his own trunk. No report, no radio call. Jake does not answer.',
    recovery: 'The van is never lost for good: lose it and Doug calls it back in ("He went under the freeway") and the chase resumes from the last turn.',
    favors: ['pursuit'], relationship: { doug: 1 } }),
  U({ id: 'N2', kind: 'night', act: 1, day: 2, title: 'Night Two', countdown: '121:00:00', clock: { start: '23:00', end: '23:30' },
    lights: [['23:00', 'night']], weather: 'clear', scenes: ['N2.ritual'],
    ritual: { breaks: 'He catches himself grinning at the city, and stops: the robbery, the lunch and the bag are one story.', call: 'Dana' },
    objectives: [['lobby', 'Cross the lobby'], ['room', 'Go up to 1412'], ['call', 'Answer Dana']],
    completion: 'Jake stops grinning at the window.', relationship: { dana: 1 } }),
  // ═══ ACT II ═══
  U({ id: 'M05', kind: 'mission', act: 2, day: 3, title: 'Fur Coat, June', countdown: '112:00:00', clock: { start: '08:00', end: '11:45' },
    lights: [['07:50', 'fog-morning'], ['08:30', 'morning'], ['10:00', 'marble']], weather: 'clear',
    scenes: ['M05.wake', 'M05.lobby', 'M05.curb', 'M05.chase', 'M05.victor', 'M05.corridor', 'M05.car', 'M05.hearing', 'M05.park'],
    objectives: [['victor', 'Visit Victor'], ['hearing', 'Attend the hearing'], ['listen', 'Listen to at least three speakers'], ['mercer', 'Notice Mercer'], ['card', "Take Park's card"]],
    checkpoints: [['hearing', 'at the back of the hearing room']],
    completion: "Jake has Park's card; across the rotunda Doug's eyes change.",
    evidence: { add: ['park-card'] }, relationship: { park: 1, doug: -1 } }),
  U({ id: 'M06', kind: 'mission', act: 2, day: 3, title: 'Thirteen More Years', countdown: '101:40:00', clock: { start: '18:20', end: '20:50' },
    lights: [['18:20', 'golden'], ['18:40', 'dusk'], ['19:50', 'golden'], ['20:25', 'dusk']], weather: 'clear',
    scenes: ['M06.ask', 'M06.polk', 'M06.dinner', 'M06.video', 'M06.door', 'M06.tail', 'M06.yard', 'M06.debut', 'M06.barks'],
    objectives: [['home', 'Come home'], ['polk', 'Stop the drive-by on Polk'], ['dinner', 'Have dinner'], ['review', 'Review the footage with Dana'], ['profile', 'Identify the profile'],
      ['send', 'Send the evidence to Park'], ['ignore', "Ignore Doug's call"], ['tail', 'Follow the Goon car'], ['duke', "Take Duke's mask"], ['debut', 'Face what comes out of the dark']],
    completion: 'The clip is with Park. Jay is done sending boys: three white masks in the black Kastell, and an avocado on the white sedan\'s hood.',
    evidence: { add: ['dana-copy', 'portal-copy', 'ultrasound'] }, relationship: { dana: 2, park: 1, doug: -2 } }),
  U({ id: 'N3', kind: 'night', act: 2, day: 3, title: 'Night Three', countdown: '97:00:00', clock: { start: '23:00', end: '23:20' },
    lights: [['23:00', 'lobby-bar']], weather: 'clear', scenes: ['N3.ritual'],
    ritual: { breaks: 'He checks the hallway in both directions before he closes the door.', visitor: 'Doug, in the lobby bar' },
    objectives: [['bar', 'Sit with Doug'], ['room', 'Go up to 1412']],
    completion: '"Congratulations, Dad." Jake checks the hallway both ways.', relationship: { doug: -2 } }),
  U({ id: 'M07', kind: 'mission', act: 2, day: 4, title: 'One Last Ride', countdown: '88:20:00', clock: { start: '07:40', end: '19:40' },
    lights: [['07:40', 'morning'], ['08:48', 'fog-morning'], ['09:12', 'morning'], ['10:30', 'overcast'], ['18:30', 'golden']], weather: 'clear',
    scenes: ['M07.ride', 'M07.hijack', 'M07.taking', 'M07.leash', 'M07.replay', 'M07.sixmin', 'M07.ram', 'M07.lucy', 'M07.park', 'M07.polk', 'M07.lombard', 'M07.rule3', 'M07.seacliff'],
    objectives: [['ride', "Drive Doug's car: one last ride"], ['cover', 'Stay on the armoured truck as Doug'], ['call', "Answer Dana's phone"], ['ferry', 'Reach the Ferry Building in six minutes'],
      ['protect', 'Box the Kastell in before the market'], ['park', 'Meet Park'], ['record', 'Film the women on Polk'], ['rule3', 'Hear rule three']],
    completion: 'Dana is taken, unharmed. Rule three: the glass house, eight o\'clock, drink what you\'re handed. Every one of Doug\'s leads was wrong.',
    drink: { coffee: 'dosed' }, safeLost: ['home'], relationship: { park: 1 } }),
  U({ id: 'M08', kind: 'mission', act: 2, day: 4, title: 'The Arrangement', countdown: '76:00:00', clock: { start: '20:00', end: '21:44' },
    lights: [['20:00', 'dusk-bay'], ['21:08', 'blue-hour']], weather: 'clear',
    scenes: ['M08.reception', 'M08.terrace', 'M08.door', 'M08.fight', 'M08.escape', 'M08.ditch', 'M08.getaway', 'M08.curb'],
    objectives: [['reception', 'Attend the reception'], ['overhear', 'Overhear the terrace conversation'], ['survive', 'Survive Mercer'], ['escape', 'Escape by robotaxi'], ['ditch', 'Get in the car that commits crimes'], ['hotel', 'Reach the hotel']],
    checkpoints: [['overhear', 'in the curtain by the terrace door'], ['escape', 'in the robotaxi at the foot of the drive']],
    completion: 'Jenna drives off; Doug has Jake at the Clift curb.', recovery: 'The robotaxi never crashes and is never in a crash beat; if Mercer reaches the door, the app\'s lock holds and the chase resumes.',
    impair: { level: 0.75, from: '20:30' }, evidence: { add: ['shoe-recording'] }, playerKnows: 'the scheme (with Jake)', relationship: { doug: -5 } }),
  U({ id: 'N4', kind: 'night', act: 2, day: 4, title: 'Night Four', countdown: '71:00:00', clock: { start: '01:00', end: '01:10' },
    lights: [['01:00', 'late-night-smear']], weather: 'clear', scenes: ['N4.ritual'],
    ritual: { breaks: 'The ritual does not happen at all: Doug is sitting outside 1412.', visitor: 'Doug, on the carpet outside 1412', skip: ['keycard', 'countdown', 'call', 'window'] },
    objectives: [['lobby', 'Cross the lobby'], ['hall', 'Get down the hallway']],
    completion: 'Fragments: the phone held up to Jake\'s face, Doug\'s thumb, a glass of water, the door closing.',
    evidence: { remove: ['robbery-video'] }, impair: { level: 0.9 }, relationship: {} }),
  U({ id: 'M09', kind: 'mission', act: 2, day: 5, title: 'A Wanted Man', countdown: '63:00:00', clock: { start: '09:00', end: '13:00' },
    lights: [['09:00', 'overcast'], ['09:08', 'overcast-glare'], ['09:48', 'overcast']], weather: 'clear',
    scenes: ['M09.note', 'M09.news', 'M09.doug', 'M09.park', 'M09.post', 'M09.atm', 'M09.rule4', 'M09.tomarket', 'M09.market', 'M09.jump', 'M09.navarro', 'M09.fuse', 'M09.puzzle', 'M09.tomission', 'M09.laundromat'],
    objectives: [['note', 'Read the note'], ['news', 'Watch the news report'], ['blood', 'Give blood at the clinic'], ['talk', 'Talk to Park and Dana'],
      ['atm', 'Stop the ATM rip'], ['market', 'Go back to Reyes Market'], ['neighbors', 'Talk to the neighbors'], ['van', 'Chase the van over Russian Hill'], ['port', 'See where the van goes'],
      ['puzzle', 'Work out where Dana is'], ['laundromat', 'Go to Fourteenth and Mission']],
    checkpoints: [['blood', 'leaving the clinic on Post St'], ['chase', 'the van pulling away on Ellis St']],
    completion: 'The Kastell is wrecked on Hyde; the van went into the port. Dana said Fourteenth and Mission; Doug said Pier Fourteen. Rocky won at the laundromat.', newsReplay: true,
    evidence: { add: ['blood-draw', 'hotel-camera', 'port-permit'], remove: ['portal-copy'] }, post: { mood: 'turned' }, relationship: { dana: 1, park: 1 } }),
  U({ id: 'M10', kind: 'mission', act: 2, day: 5, title: 'The Men Behind the Badge', countdown: '56:00:00', clock: { start: '16:00', end: '23:20' },
    lights: [['16:00', 'overcast'], ['17:10', 'fog-evening'], ['22:00', 'night-fog'], ['22:45', 'fog-sodium']], weather: 'mist',
    scenes: ['M10.hoang', 'M10.yard', 'M10.scheme', 'M10.ruiz', 'M10.mercer', 'M10.navarro', 'M10.alone', 'M10.bridge', 'M10.fog'],
    objectives: [['scheme', 'Assemble the scheme with Park'], ['ruiz', 'Talk to Ruiz'], ['call', "Take Mercer's call"], ['bridge', 'Get to the bridge'],
      ['hide', 'Hide'], ['record', 'Record the shooting'], ['evade', "Evade Ruiz's search"], ['fog', 'Escape on foot through the fog']],
    checkpoints: [['bridge', 'in the robotaxi at the edge of the lot'], ['hide', 'behind the seawall, recording']],
    completion: 'Doug kills Mercer under the foghorn and stages it. Ruiz lies for him once. Doug has the robotaxi hauled off as evidence.',
    recovery: "Seen by Doug, the player restarts behind the seawall; Ruiz's beam always finds Jake and Ruiz always says nothing.",
    evidence: { add: ['bridge-recording'] }, state: { danaAt: 'Room 1413 at the Clift, next door to 1412, held by the women', robotaxiSaw: 'bridge-lot (22:40 to 23:05): the shooting' },
    playerKnows: 'what Doug is capable of', relationship: { ruiz: 2, doug: -5 } }),
  U({ id: 'N5', kind: 'night', act: 2, day: 5, title: 'Night Five', countdown: '46:00:00', clock: { start: '02:00', end: '05:45' },
    lights: [['02:00', '2am'], ['05:20', 'dawn']], weather: 'mist', scenes: ['N5.ritual', 'N5.mandi', 'N5.lucy', 'N5.chime'],
    ritual: { breaks: 'The countdown has stopped being a treat. It is a deadline.', call: 'the women, on Dana\'s phone' },
    objectives: [['bus', 'Walk back from the night bus'], ['chain', 'Chain the door'], ['usb', 'Copy the recording to the drive in the PS5'], ['call', 'Answer the last call']],
    completion: 'The elevator chime, twice: once through the phone, once through the wall. Fourteen-thirteen.', evidence: { add: ['usb-drive'] }, safeLost: ['lobby'], relationship: { dana: 1 } }),
  // ═══ ACT III ═══
  U({ id: 'M11', kind: 'mission', act: 3, day: 6, title: 'No More Passenger Seat', countdown: '42:00:00', clock: { start: '06:00', end: '19:45' },
    lights: [['06:00', 'dawn'], ['08:00', 'rain-morning'], ['11:00', 'rain'], ['17:50', 'rain-dusk'], ['19:00', 'rain-night']], weather: 'rain',
    scenes: ['M11.key', 'M11.next', 'M11.raid', 'M11.curb', 'M11.offer', 'M11.taxi', 'M11.watch', 'M11.jensen', 'M11.grab', 'M11.ride', 'M11.shop', 'M11.struggle', 'M11.booth', 'M11.rain', 'M11.rainfight'],
    objectives: [['key', "Take Ocampo's master key"], ['rescue', 'Get Dana out of 1413'], ['offer', "Hear Doug's offer"], ['watch', 'Set up the watch call with Park'], ['keys', "Take Jensen Wong's keys"], ['drive', 'Drive the purple supercar to the meeting'], ['ride', 'Survive the ride'], ['refuse', 'Refuse to sign'],
      ['booth', 'Endure the paint booth'], ['fight', 'Survive the fight until Ruiz arrives']],
    checkpoints: [['rescue', 'at the door of 1413, the cart in front of him'], ['ride', "in Doug's passenger seat, the rain starting"], ['fight', 'outside the body shop, in the rain']],
    completion: '"I said \'he drew\' once. I\'m not saying it again." Jake is hurt badly enough that it changes how he moves for the rest of the game.',
    recovery: 'The paint booth struggle cannot be won and cannot be lost; the rain fight is survived, not won.',
    drink: { coffee: 'refused' }, injury: 'ribs and a limp, from here to the end', evidence: { add: ['watch-recording', 'ruiz-testimony'] },
    relationship: { ruiz: 3, doug: -5 } }),
  U({ id: 'M12', kind: 'mission', act: 3, day: 6, title: 'The Call', countdown: '27:00:00', clock: { start: '21:00', end: '22:20' },
    lights: [['21:00', 'rain-night']], weather: 'rain',
    scenes: ['M12.missing', 'M12.chase', 'M12.dana', 'M12.stock'],
    objectives: [['missing', 'Learn that Dana has gone on the news'], ['pursuit', 'Survive the pursuit'], ['call', "Take Dana's call"], ['brief', 'Brief Park'], ['footage', 'Point her to the robotaxi footage']],
    checkpoints: [['pursuit', "in Ruiz's patrol car, Doug's last loyal car behind"]],
    completion: 'Park can get a warrant for the robotaxi company\'s footage by morning.', recovery: 'A wrong call on the turns costs time, never the chase.',
    relationship: { dana: 2, park: 2, ruiz: 1 } }),
  U({ id: 'N6', kind: 'night', act: 3, day: 6, title: 'Night Six', countdown: '23:00:00', clock: { start: '01:00', end: '01:20' },
    lights: [['01:00', 'late-night']], weather: 'clear', scenes: ['N6.ritual'],
    ritual: { breaks: 'Tonight the room is guarded, and the call comes from Doug, not Dana.', visitor: 'Ruiz, in a chair in the hallway', call: 'Doug, on the room phone' },
    objectives: [['lobby', 'Cross the lobby'], ['usb', 'Hand Ruiz the drive'], ['phone', 'Answer the room phone']],
    completion: 'The line goes dead.', safeLost: ['room'], evidence: { move: { 'usb-drive': 'ruiz' } }, relationship: { ruiz: 1 } }),
  U({ id: 'M13', kind: 'mission', act: 3, day: 7, title: "The City Doesn't Belong to You", countdown: '16:00:00', clock: { start: '08:00', end: '20:20' },
    lights: [['08:00', 'hard-day'], ['16:00', 'afternoon-hard'], ['18:30', 'golden-hard'], ['20:00', 'violent-dusk']], weather: 'clear',
    scenes: ['M13.morning', 'M13.partners', 'M13.falls', 'M13.table', 'M13.footage', 'M13.raid', 'M13.dock', 'M13.rocky', 'M13.door', 'M13.victor', 'M13.carry', 'M13.edge', 'M13.fight', 'M13.knees'],
    objectives: [['locate', 'Locate the cold storage building with Dana'], ['footage', 'Review the robotaxi footage'], ['block', "Stop the truck leaving: four robotaxis across the gate, on Junie's phone"],
      ['door', 'Get in by the side door: two taps of the horn, then talk'], ['victor', 'Reach Victor'], ['carry', 'Carry Victor out'],
      ['pursuit', 'Lead Doug away from Victor, to the water'], ['defeat', 'Defeat Doug without killing him']],
    checkpoints: [['block', 'in Ruiz\'s car at the gate, the robotaxis waiting'], ['carry', 'inside the side door, Victor on his shoulders'], ['defeat', "at the water's edge"]],
    completion: 'Doug is arrested; Price is detained at his own signing; Victor is rescued and his book is in evidence. The city is not fixed.',
    recovery: 'The fight with Doug is won by lasting; Jake cannot kill him, and the gun only ever goes into the Bay.',
    evidence: { add: ['robotaxi-footage', 'victor-book', 'filings'] }, relationship: { dana: 2, ruiz: 1 },
    playerKnows: 'that Jake walked into the building alone when he could have waited in the car' }),
  U({ id: 'M14', kind: 'mission', act: 3, day: 7, title: 'Goonstown', countdown: '01:00:00', clock: { start: '23:00', end: '23:52' },
    lights: [['23:00', 'clear-night']], weather: 'clear',
    scenes: ['M14.home', 'M14.counter', 'M14.drive'],
    objectives: [['talk', 'Talk with Dana'], ['veg', 'Buy the vegetables and leave them on the counter'], ['drive', 'Drive to the hotel']],
    completion: 'Jake drives the purple supercar, for himself, to the hotel.', firstOwnCar: true, relationship: {} }),
  U({ id: 'N7', kind: 'night', act: 3, day: 7, title: 'Night Seven', countdown: '00:04:00', clock: { start: '23:56', end: '24:00' },
    lights: [['23:56', 'clear-night']], weather: 'clear', scenes: ['N7.ritual'],
    ritual: { breaks: 'Nothing breaks: the ritual is whole again.', call: 'Dana' },
    objectives: [['lobby', 'Cross the lobby'], ['room', 'Go up to 1412'], ['call', 'Answer one call'], ['sign', 'Hang the sign'], ['play', 'Pick up the controller']],
    completion: '00:00:00. The television lights his face. Fade to black. Free roam unlocks.', unlocks: ['free-roam'], relationship: {} }),
];

// ── the countdown is the clock: unlock at 24:00 on Day Seven ──
export const UNLOCK = { day: 7, at: '24:00' };
const mins = (day, hhmm) => { const [h, m] = hhmm.split(':').map(Number); return (day - 1) * 1440 + h * 60 + m; };
export function countdownAt(day, hhmm) {
  const left = mins(UNLOCK.day, UNLOCK.at) - mins(day, hhmm);
  const h = Math.floor(left / 60), m = left % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}
/** A night's clock after midnight belongs to the next calendar day; its unit's `day` is the day it closes. */
export const clockDay = (u, hhmm) => (u.kind === 'night' && Number(hhmm.slice(0, 2)) < 12 ? u.day + 1 : u.day);

export function problems() {
  const out = [], ids = new Set(SCENES.map((s) => s.id)), used = new Set();
  let prev = -Infinity;
  for (const u of UNITS) {
    const want = countdownAt(clockDay(u, u.clock.start), u.clock.start);
    if (want !== u.countdown) out.push(`${u.id}: countdown ${u.countdown} is not the clock's (${u.clock.start} on day ${clockDay(u, u.clock.start)} is ${want})`);
    const t = mins(clockDay(u, u.clock.start), u.clock.start);
    if (t < prev) out.push(`${u.id}: starts before the unit before it ends`);
    prev = mins(clockDay(u, u.clock.end === '24:00' ? '23:59' : u.clock.end), u.clock.end === '24:00' ? '23:59' : u.clock.end);
    for (const s of u.scenes) { if (!ids.has(s)) out.push(`${u.id}: no scene ${s}`); used.add(s); if (!s.startsWith(u.id + '.')) out.push(`${u.id}: scene ${s} belongs to another unit`); }
    for (const [, l] of u.lights) if (!LIGHTS[l]) out.push(`${u.id}: no light ${l}`);
    for (const f of u.favors || []) if (!FAVORS.find((x) => x.id === f && x.unit === u.id)) out.push(`${u.id}: favor ${f} is not logged for it`);
    for (const k of ['add', 'remove']) for (const e of u.evidence?.[k] || []) if (!EVIDENCE[e]) out.push(`${u.id}: no evidence ${e}`);
  }
  for (const s of SCENES) { if (!used.has(s.id)) out.push(`scene ${s.id} is in no unit`); if (!LIGHTS[s.light]) out.push(`scene ${s.id}: no light ${s.light}`); }
  return out;
}

export const CAMPAIGN = {
  id: 'hotel-week', version: 1, title: 'Goonstown', tagline: 'He waited 13 years to play the game. He spent a week living it.',
  note: "The build's words (HotelWeek/SUBSTITUTIONS.md); the canonical story is HotelWeek/NARRATIVE.md. Stable ids: M01..M14, N1..N7.",
  clock: { unlock: 'D7 24:00', start: '160:00:00', season: 'June', sunrise: '05:48', sunset: '20:35', rule: 'countdown = 24:00 on Day Seven minus the clock' },
  state: { fields: ['day', 'night', 'mission', 'checkpoint', 'completed', 'relationship.doug', 'relationship.dana', 'relationship.park', 'relationship.ruiz',
    'evidence', 'favorLog', 'vehicle', 'countdown', 'safe', 'injury', 'post', 'unlocked'],
    start: { day: 1, mission: 'M01', relationship: { doug: 0, dana: 5, park: 0, ruiz: 0 }, evidence: [], favorLog: [], vehicle: 'robotaxi', countdown: '160:00:00', safe: SAFE, injury: null, post: { views: '4.1M', mood: 'legend' }, unlocked: [] } },
  week: WEEK, lights: LIGHTS, favors: FAVORS, evidence: EVIDENCE, safePlaces: SAFE,
  units: UNITS.map((u, i) => ({ ...u, next: UNITS[i + 1]?.id ?? null, objectives: u.objectives.map(([id, text]) => ({ id, text })),
    checkpoints: (u.checkpoints || []).map(([after, at]) => ({ after, at })), lights: u.lights.map(([at, light]) => ({ at, light, time: LIGHTS[light].time })),
    scenes: u.scenes.map((id) => { const s = SCENES.find((x) => x.id === id); return { id, title: s.title, clock: s.clock, light: s.light, where: s.where, kind: s.kind }; }) })),
  postCampaign: { unlocks: ['free-roam'], futureChapters: ['Victor reopens his grocery store', 'Inspector Park asks for help with a new investigation', 'Ruiz tries to rebuild his career',
    'Jake prepares for fatherhood', "Price's former associates compete for influence", "Selected events replayed from Dana's perspective"] },
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = problems();
  if (p.length) { console.error(p.join('\n')); process.exit(1); }
  const json = JSON.stringify(CAMPAIGN, null, 1) + '\n';
  writeFileSync('storykit/showcase/hotel-week/campaign.json', json);
  const i = process.argv.indexOf('--out'); if (i > 0) writeFileSync(process.argv[i + 1], json);
  console.log(`campaign: ${UNITS.length} units, countdowns consistent with the clock; wrote campaign.json${i > 0 ? ' and ' + process.argv[i + 1] : ''}`);
}
