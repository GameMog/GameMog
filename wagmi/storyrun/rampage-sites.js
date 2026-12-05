// Mog City story runner: the Goon Squad rampage's ACT II SITES (Goonstown Story V2, STORY-V2-OUTLINE section 3, R2 to R5,
// and the white car's run for the goose chase's chase stop). Plain data, no three.js (tests/goonstown-act2.test.mjs).
// Every point is read off San Francisco's road graph (cities/sf/js/sf-geodata.js roadGraph: its centreline nodes, x east,
// z south, metres from Market & Montgomery), never guessed:
//   POLK ST      Pacific (-1719, -700), Clay (-1672, -406), Sacramento (-1657, -308), Bush (-1607, 3), Sutter (-1590, 107), Post (-1573, 210), Geary (-1557, 314), O'Farrell (-1540, 417) ... two-way
//   THE EMBARCADERO  (259, -1351), (387, -1167), Washington (587, -884), (775, -611: the Ferry Building's front), Mission
//                (843, -560), Howard (966, -412)
//   04TH ST      Harrison (216, 880), Bryant (353, 1016), Brannan (488, 1154), Townsend (624, 1291), King (707, 1375),
//                Channel (919, 1598), Mission Rock (942, 1764)
//   LARKIN ST    Sutter (-1436, 137), Post (-1427, 187), Geary (-1411, 291), O'Farrell (-1395, 395), Ellis (-1378, 498),
//                Eddy (-1362, 601)
// A site: route (the crew's way, the centreline, in order), at (the act's spot on it), side (the facade's side of the
// route: 1 its left, -1 its right, as rampage-rules.js offsetAt's sign), lane (the crew's lateral place: negative is the
// right of the way), kerb (the kerb's lateral distance), start (the player's place: back m behind `at`, at his own lat),
// light (the hour the outline gives it), and the act's own marks.
export const ACT_SITES = {
  // R2, POLK STREET DRIVE-BY: Day Three, dusk neon; dispatch: "shots fired, Polk and Clay. Multiple storefronts"; the Kastell
  // down Polk from the red at Pacific, three shops PAST DUE on its west side between Clay and Sacramento
  'polk-clay': {
    act: 'driveby', city: 'sf', light: { at: 'D3 18:40', sky: null },
    route: [[-1719, -700], [-1703, -602], [-1688, -503], [-1672, -406], [-1657, -308], [-1640, -206], [-1623, -100], [-1615, -49], [-1607, 3], [-1598, 55], [-1590, 107], [-1581, 160], [-1573, 210], [-1565, 262], [-1557, 314]],
    // (V2.2: the shops on the Kastell's RIGHT, the west side: Duke's shooter window is its rear right)
    at: [-1665, -357], side: -1, lane: -2.2, kerb: 5.6, start: { back: 46, lat: -2.2 },
    shops: [{ ds: -15, name: 'Lark Nails', sub: 'Walk-ins', neon: '#FF2BD6' }, { ds: 0, name: 'Nine Ramen', sub: 'Open Late', neon: '#21E6E0' }, { ds: 15, name: 'Polk Records', sub: 'Vinyl · Tapes', neon: '#FF2BD6' }],
    crawl: 6.0, pre: 26, end: null,
  },
  // R3, EMBARCADERO RAM: Day Four, morning fog; from the piers south toward the Ferry Building's farmers' market
  'embarcadero-ferry': {
    act: 'ram', city: 'sf', light: { at: 'D4 08:20', fog: 'marine' },
    route: [[259, -1351], [387, -1167], [587, -884], [775, -611], [843, -560], [966, -412], [1062, -234]],
    at: [440, -1092], side: 1, lane: -3.0, kerb: 7.4, start: { back: 40, lat: -3.0 },
    // (the market on the Ferry Building's plaza: the water's side of the road at its front, the stalls set out along it)
    market: { s: -1, at: [775, -611], back: 15, stalls: 6 }, guard: { r: 14 },
    pre: 0, end: null,
  },
  // R4, THE IRONBAY HIJACK: Day Four, golden hour; dispatch: "Ironbay Armored truck taken at Fourth and Brannan. Black SUV
  // escorting"; south on 4th past King toward Mission Bay (the rail crossing ends it: STAGING-NOTES flag Z, a staging hook)
  'fourth-brannan': {
    act: 'hijack', city: 'sf', light: { at: 'D4 16:35' },
    route: [[216, 880], [353, 1016], [399, 1064], [441, 1107], [488, 1154], [557, 1223], [624, 1291], [707, 1375], [767, 1436], [856, 1520], [894, 1558], [919, 1598], [935, 1674], [942, 1764], [950, 1867], [957, 1966]],
    at: [470, 1135], side: -1, lane: -3.0, kerb: 8.2, start: { back: 52, lat: -3.0 },
    escort: { back: 13 }, pre: 0, end: null,
    // (the end, STAGING-NOTES flag Z's fallback: the Mission Bay rail crossing past Channel, its arms down and a freight
    // train across the street once the truck and the van are over; Doug brakes gently short of it: "Lost visual. Train.")
    crossing: { at: [906, 1578], over: 22, stopBack: 16, train: { cars: 9, speed: 9 } },
  },
  // R5, THE ATM RIP: Day Five, overcast; a Bayline Credit Union ATM on Larkin between Post and Geary, the Kastell's winch
  'larkin-geary': {
    act: 'atm', city: 'sf', light: { at: 'D5 13:10', sky: 'overcast' },
    route: [[-1436, 137], [-1427, 187], [-1419, 239], [-1411, 291], [-1403, 342], [-1395, 395], [-1386, 445], [-1378, 498], [-1370, 549], [-1362, 601], [-1345, 704], [-1328, 807]],
    at: [-1418, 246], side: -1, lane: -2.4, kerb: 5.4, start: { back: 44, lat: -2.4 },
    atm: { chain: 5.5 }, pre: 0, end: null,
    // (Duke and Kessler on the winch on foot beside the chain in the cut-in (ACT2-STAGING-NOTES: "on the winch like hired
    // hands, working for her"), in the Kastell's back seats by the drag)
    winch: [['Duke', 'rear'], ['Kessler', 'passenger']],
  },
  // M07.polk, RULE TWO: Day Four 10:30, overcast bright; the women in the Kastell (Whiteout driving, the 'women' phantom:
  // every sign obeyed, uncatchable) pull out of a two-hour space on Polk below Bush and go north, Jake filming alongside;
  // out through the car wash at the Pacific end (STAGING-NOTES flag Y's fallback: the foam, a white-out, gone).
  // The Kastell keeps to the inside of the northbound half (lane), so there is room to hold its passenger side (its right)
  'polk-north': {
    act: 'polk', city: 'sf', light: { at: 'D4 10:30', sky: 'overcast' },
    route: [[-1557, 314], [-1565, 262], [-1573, 210], [-1581, 160], [-1590, 107], [-1598, 55], [-1607, 3], [-1615, -49], [-1623, -100], [-1640, -206], [-1657, -308], [-1672, -406], [-1688, -503], [-1703, -602], [-1719, -700]],
    at: [-1594, 80], side: -1, lane: -1.4, kerb: 5.6, start: { back: 38, lat: -1.6 },
    wash: { back: 34, name: 'POLK AUTO SPA' }, pre: 0, end: null,
  },
  // the goose chase's CHASE stop: the women in the KASTELL (the owner, 4 Dec: the black Kastell is the women's car in Act II;
  // no separate white car), waiting at the kerb on Larkin below Geary, then away south, driven clean (the 'women' profile)
  'women-larkin': {
    act: 'bait', city: 'sf', light: null,
    route: [[-1411, 291], [-1403, 342], [-1395, 395], [-1386, 445], [-1378, 498], [-1370, 549], [-1362, 601], [-1345, 704], [-1328, 807]],
    at: [-1399, 368], side: -1, lane: -2.4, kerb: 5.0, start: { back: 40, lat: -2.4 },
    pre: 0, end: null,
  },
};
// which crew car leads each act, and who is in it (the outline's casting: Jay drives and taps the roof, Duke shoots from
// the window; in R3 Duke takes the wheel "for fun"; in R4 Duke drives the truck off, Jay in the Kastell; the women in white)
// (the AI a crew car drives by: 'jay' the aggressor (aggressor.js: rams, swipes, wrong way, brake-checks), 'women' the
// phantom (rampage-acts.js createPhantom: lawful, precise, always one light ahead); a step's `profile` overrides)
export const PROFILES = Object.freeze(['jay', 'women']);
export const ACT_CREW = {
  driveby: { cars: ['kastell'], seats: [['Jay', 'driver'], ['Duke', 'rear']], gunner: 'Duke', line: 'Hi, Jenna.' },
  // (ACT2-STAGING-NOTES, the cars (4 Dec): the Kastell is the women's from M06; Rocky drives it in R3 and R5, Duke along
  // wanting out; the men's grey van (Jay) escorts the Ironbay truck in R4)
  // (R3: Rocky at the wheel, masked; Duke strapped in the back, both hands on the grab handle, begging to get out)
  ram: { cars: ['kastell'], seats: [['Rocky', 'driver'], ['Duke', 'rear']], gunner: null },
  // (R4, the screenplay: Jay swaps into the truck's cab and taps its roof twice; Kessler takes the van, its escort)
  hijack: { cars: ['ironbay', 'gray-van'], seats: [['Jay', 'driver', 0], ['Kessler', 'driver', 1]], gunner: null },
  // (R5: Rocky at the wheel; Duke and Kessler work the winch on foot (the site's winch), then ride in the back)
  atm: { cars: ['kastell'], seats: [['Rocky', 'driver']], gunner: null },
  // (M07.polk: Whiteout at the wheel reading every sign, Rocky beside her; the 'women' phantom at the city's pace)
  polk: { cars: ['kastell'], seats: [['Whiteout', 'driver'], ['Rocky', 'passenger']], gunner: null, profile: 'women' },
  // (the women's chase: Whiteout at the wheel, Rocky beside her, the Kastell on the PHANTOM profile: every sign obeyed, never
  // caught, never a ram)
  bait: { cars: ['kastell'], seats: [['Whiteout', 'driver'], ['Rocky', 'passenger']], gunner: null, line: 'Hi, Hotel.', profile: 'women' },
};
/** a site's anchor's distance along its route (s), as rampage-rules.js routeLine's nearest would put it: plain maths */
export function siteS(site) {
  const P = site.route, [x, z] = site.at; let best = 0, bd = Infinity, cum = 0;
  for (let k = 1; k < P.length; k++) {
    const a = P[k - 1], b = P[k], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L))), px = a[0] + dx * u, pz = a[1] + dz * u, d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; best = cum + u * L; }
    cum += L;
  }
  return { s: best, off: bd, len: cum };
}
// (the old key, before the owner's 4 Dec answer)
ACT_SITES['white-larkin'] = ACT_SITES['women-larkin'];
