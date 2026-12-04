// Mog City story runner: the campaign clock (Hotel Week, BRIEF 4b: real day-to-night over each 24 hours and across the
// week). One clock carries both the time of day and the launch countdown: T is campaign hours from Day 1 00:00, the
// unlock is the pack's clock.unlock ('D7 24:00' = T 168), the countdown is unlock - T (Mission 01's 160:00:00 is Day 1
// 08:00, Night Five's 46:00:00 is Day 6 02:00). The sky, the sun, the light's colour, the streetlights and windows (all
// of them read cityUniforms.uInteriorGlow), the haze and the traffic's density follow the clock's hour through a table
// of keyframes (LOOKS) laid over the city's own four presets (cities/sf/js/lighting.js golden, midday, twilight,
// midnight: their numbers, unchanged, at 19:45, 12:30, 21:09 and 23:00 since round 3, the June sun), blended smoothly in between.
// How it reaches the city without a new lighting system: the look of the hour is written into a preset of its own,
// LightingSystem.PRESETS.clock (and the grade's GRADE_LOOKS.clock), which app.selectTime('clock') applies as it applies
// any preset; while the clock runs, its cheap uniforms are written every frame and the sky's light probe re-baked about
// once a second (the bake is the only costly part). A set piece that puts the city at its own preset takes over as it
// always has; the runner's pin puts 'clock' back after it (runner.js holdPin).
// Plain functions (node --test tests/hw-clock.test.mjs) and one runtime object:
//   parseClock('D3 19:30' | '19:30' | '07:05') -> { day | null, hour } | null      parseCountdown('160:00:00') -> hours
//   countdownText(hours) -> '160:00:00'     dayHour(T) -> { day, hour }     tOf(day, hour) -> T
//   lookAt(hour, { sky }) -> the preset's numbers for that hour      gradeAt(hour, { sky }) -> the grade's
//   trafficAt(hour) -> 0..1 the share of the traffic out      bandOf(hour) -> 'golden' | 'midday' | 'twilight' | 'midnight'
//   fogAt(hour, fog) -> 'marine' | 'haze' | 'clear'      lampsAt(hour) -> 0..1 the headlamp beams by the sun
//   createClock(W, { unlock }) -> { T, rate, set(T, { blend }), setHour(hour, { day, blend }), run(rate, { to }), stop(),
//     countdown(), dayHour(), apply(force), on(fn), sky, fog, state() / restore(s) }
export const UNLOCK = 168; // D7 24:00
export const DAY_HOURS = 24;

export function parseClock(s) {
  if (typeof s !== 'string') return null;
  const m = /^\s*(?:D(\d)\s+)?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/i.exec(s);
  if (!m) return null;
  const day = m[1] ? +m[1] : null, h = +m[2], mi = +m[3], se = +(m[4] || 0);
  if (h > 24 || mi > 59 || se > 59 || (day != null && (day < 1 || day > 7))) return null;
  return { day, hour: h + mi / 60 + se / 3600 };
}
export function parseCountdown(s) {
  if (typeof s === 'number' && Number.isFinite(s)) return s;
  if (typeof s !== 'string') return null;
  const m = /^\s*(\d{1,3}):(\d{2}):(\d{2})\s*$/.exec(s);
  if (!m || +m[2] > 59 || +m[3] > 59) return null;
  return +m[1] + +m[2] / 60 + +m[3] / 3600;
}
export function countdownText(hours) {
  const s = Math.max(0, Math.round(hours * 3600));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`;
}
export function unlockOf(v) {
  const c = parseClock(v);
  return c && c.day ? (c.day - 1) * DAY_HOURS + c.hour : UNLOCK;
}
export const dayHour = (T) => { const t = Math.max(0, T); const day = Math.min(7, Math.floor(t / DAY_HOURS) + 1); return { day, hour: t - (day - 1) * DAY_HOURS }; };
export const tOf = (day, hour) => (Math.max(1, day) - 1) * DAY_HOURS + hour;
export function clockText(T) {
  const { day, hour } = dayHour(T), h = Math.floor(hour) % 24, m = Math.floor((hour - Math.floor(hour)) * 60);
  return `D${day} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// the city's four presets (cities/sf/js/lighting.js), copied as numbers so this file needs no page (the same values;
// tests/hw-clock.test.mjs checks the blend lands on each at its hour)
const SUN = {
  night: [0.42, 0.68, -0.6], predawn: [0.62, 0.5, -0.6], dawn: [0.86, 0.14, -0.49], sunrise: [0.82, 0.3, -0.48], morning: [0.55, 0.55, -0.62],
  noon: [-0.34, 0.82, -0.46], afternoon: [-0.4, 0.7, -0.58], golden: [-0.44, 0.58, -0.68], sunset: [-0.5, 0.42, -0.75], blue: [-0.52, 0.36, -0.77],
};
const BASE = {
  midnight: { sunColor: 0x8cb0e8, sunIntensity: 1.45, hemiSky: 0x263a62, hemiGround: 0x382e36, hemiIntensity: 0.72, skyTop: 0x060c1a, skyHorizon: 0x182640, fogColor: 0x0c1424, fogDensity: 0.00036, interiorGlow: 1.55, roadWetness: 0.62, envIntensity: 0.3, canyonBounce: 0.18, turbidity: 4.0, rayleigh: 1.5, mieCoefficient: 0.004, mieDirectionalG: 0.8, cloudCoverage: 0.22, cloudDensity: 0.25, skyExposure: 0.022, nightFactor: 0.86 },
  twilight: { sunColor: 0xff9466, sunIntensity: 3.1, hemiSky: 0x4c6ca8, hemiGround: 0x6e5048, hemiIntensity: 0.85, skyTop: 0x102248, skyHorizon: 0xb86b6c, fogColor: 0x353c58, fogDensity: 0.00032, interiorGlow: 1.25, roadWetness: 0.55, envIntensity: 0.36, canyonBounce: 0.32, turbidity: 9.5, rayleigh: 3.4, mieCoefficient: 0.01, mieDirectionalG: 0.9, cloudCoverage: 0.4, cloudDensity: 0.42, skyExposure: 0.115, nightFactor: 0.28 },
  golden: { sunColor: 0xffca92, sunIntensity: 5.8, hemiSky: 0x9abbe6, hemiGround: 0xc88a62, hemiIntensity: 1.48, skyTop: 0x2c568c, skyHorizon: 0xebd1b5, fogColor: 0xdcc5ae, fogDensity: 0.00024, interiorGlow: 0.48, roadWetness: 0.28, envIntensity: 0.54, canyonBounce: 0.52, turbidity: 8.0, rayleigh: 2.8, mieCoefficient: 0.008, mieDirectionalG: 0.88, cloudCoverage: 0.36, cloudDensity: 0.38, skyExposure: 0.148, nightFactor: 0 },
  midday: { sunColor: 0xfff5e8, sunIntensity: 6.6, hemiSky: 0xaad2ff, hemiGround: 0xb89678, hemiIntensity: 1.58, skyTop: 0x225ea8, skyHorizon: 0xc8dff5, fogColor: 0xc6dcf2, fogDensity: 0.00018, interiorGlow: 0.24, roadWetness: 0.08, envIntensity: 0.58, canyonBounce: 0.58, turbidity: 6.5, rayleigh: 2.4, mieCoefficient: 0.006, mieDirectionalG: 0.86, cloudCoverage: 0.32, cloudDensity: 0.35, skyExposure: 0.142, nightFactor: 0 },
};
const GRADE = {
  golden: { exposure: 1.04, contrast: 1.12, saturation: 1.08, balance: [1.045, 1.0, 0.955], bloom: 0.24, threshold: 1.2 },
  // (hws2q2 cinema: Day Two's street at noon read cyan-grey (08, 09: the concrete under a blue sky fill, 0xaad2ff, and a
  // blue fog); the noon balance a little warmer so grey concrete reads grey. The day's ramp is the keys': 08:00 on the
  // golden grade (warm), 12:30 this one (neutral), 16:30 still this, warming toward 18:45's golden)
  midday: { exposure: 1.0, contrast: 1.1, saturation: 1.04, balance: [1.035, 1.0, 0.968], bloom: 0.18, threshold: 1.35 },
  twilight: { exposure: 1.06, contrast: 1.1, saturation: 1.08, balance: [1.025, 0.995, 1.015], bloom: 0.28, threshold: 1.05 },
  midnight: { exposure: 1.04, contrast: 1.08, saturation: 1.06, balance: [0.985, 1.0, 1.035], bloom: 0.3, threshold: 1.0 },
};
const COLOR_KEYS = ['sunColor', 'hemiSky', 'hemiGround', 'skyTop', 'skyHorizon', 'fogColor'];
const NUM_KEYS = ['sunIntensity', 'hemiIntensity', 'fogDensity', 'interiorGlow', 'roadWetness', 'envIntensity', 'canyonBounce', 'turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG', 'cloudCoverage', 'cloudDensity', 'skyExposure', 'nightFactor'];
const mixHex = (a, b, k) => { let o = 0; for (const s of [16, 8, 0]) { const x = (a >> s) & 255, y = (b >> s) & 255; o |= Math.round(x + (y - x) * k) << s; } return o; };
const blend = (a, b, k) => { const o = {}; for (const c of COLOR_KEYS) o[c] = mixHex(a[c], b[c], k); for (const n of NUM_KEYS) o[n] = a[n] + (b[n] - a[n]) * k; return o; };
const tweak = (p, t) => ({ ...p, ...t });
// The day (hour: look). Between two keys the look is blended (smoothstep): dawn's pink comes up out of the night, the
// sun climbs from the east (+x) and sets in the west (-x) as the city's own presets have it; the windows and the
// streetlights (interiorGlow) come on through dusk and go off after sunrise; 2 a.m. is the deepest dark.
const K = [
  [0.0, tweak(BASE.midnight, { interiorGlow: 1.55 }), SUN.night, 'midnight'],
  [2.0, tweak(BASE.midnight, { interiorGlow: 1.5, skyExposure: 0.016, nightFactor: 0.9, hemiIntensity: 0.62, sunIntensity: 1.25 }), SUN.night, 'midnight'],
  [4.8, tweak(BASE.midnight, { skyTop: 0x081226, skyHorizon: 0x1e2c4a, interiorGlow: 1.45, skyExposure: 0.02, nightFactor: 0.82 }), SUN.predawn, 'midnight'],
  [5.9, tweak(blend(BASE.midnight, BASE.twilight, 0.6), { sunColor: 0xffa27c, skyTop: 0x16285a, skyHorizon: 0xc98478, fogColor: 0x4a4e66, interiorGlow: 1.3, nightFactor: 0.42, skyExposure: 0.07 }), SUN.dawn, 'twilight'],
  [6.7, tweak(blend(BASE.twilight, BASE.golden, 0.45), { sunColor: 0xffb486, sunIntensity: 3.6, skyHorizon: 0xf0bfa0, interiorGlow: 0.85, nightFactor: 0.08 }), SUN.sunrise, 'golden'],
  [8.0, tweak(blend(BASE.golden, BASE.midday, 0.35), { sunColor: 0xffe6c8, interiorGlow: 0.36, roadWetness: 0.22, fogColor: 0xd8d4cc }), SUN.morning, 'golden'],
  [12.5, BASE.midday, SUN.noon, 'midday'],
  // (round 3: the evening on San Francisco's late-June sun (sunset 20:35, civil dusk ~21:08; the elevation is the real
  // one, sunElev): a clear blue afternoon to ~17:30 (the sun 35-45 degrees up, a warm white), warmer and lower through
  // 18:45 (19 degrees), the amber golden hour 19:30-20:30, the sunset, the blue hour to ~21:15, night. Round 2's keys had
  // the golden hour at 18:00 and the sunset at 19:00, an hour and a half early: Room 1412 at 16:40 amber, the street at
  // 18:48 a noon blue (the quality loop's 03, 04 and 10))
  [16.5, blend(BASE.midday, BASE.golden, 0.18), SUN.afternoon, 'midday'],
  [18.75, tweak(blend(BASE.midday, BASE.golden, 0.62), { sunColor: 0xffd6a8 }), SUN.golden, 'golden'],
  [19.75, BASE.golden, SUN.golden, 'golden'],
  [20.5, tweak(blend(BASE.golden, BASE.twilight, 0.55), { sunColor: 0xff9e5e, skyHorizon: 0xf0a070, interiorGlow: 0.95 }), SUN.sunset, 'twilight'],
  [21.15, BASE.twilight, SUN.blue, 'twilight'],
  [21.9, blend(BASE.twilight, BASE.midnight, 0.6), SUN.night, 'midnight'],
  [23.0, BASE.midnight, SUN.night, 'midnight'],
  [24.0, tweak(BASE.midnight, { interiorGlow: 1.55 }), SUN.night, 'midnight'],
];
export const KEYS = K.map((k) => k[0]);
const smooth = (k) => k * k * (3 - 2 * k);
function span(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= h) i++;
  const a = K[i], b = K[i + 1], k = smooth((h - a[0]) / (b[0] - a[0] || 1));
  return { a, b, k, h };
}
// a day's own light on top (master prompt section 8): 'overcast' (Day Five's hangover), 'storm' (Day Six's rain),
// 'clear' (Day Seven's calm night), 'haze'; anything else, the hour's own
export const SKIES = ['overcast', 'storm', 'clear', 'haze', 'fog'];
// (a colour taken toward a storm's grey-blue at its own brightness, by k)
const stormHex = (c, k) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b; const t = [l * 0.9, l * 0.98, l * 1.12].map((v) => Math.min(255, Math.round(v))); return mixHex(c, (t[0] << 16) | (t[1] << 8) | t[2], k); };
function skyOf(p, sky) {
  if (sky === 'overcast') return { ...p, sunIntensity: p.sunIntensity * 0.42, cloudCoverage: Math.max(p.cloudCoverage, 0.82), cloudDensity: Math.max(p.cloudDensity, 0.7), hemiIntensity: p.hemiIntensity * 0.92, turbidity: p.turbidity + 2, fogDensity: p.fogDensity * 1.35 };
  // (hwsr cinema-s5, Day Six's storm: no sun. The baseline's 18:00-19:45 drove under a blue sky with a low golden sun
  // flaring under the I-280 deck (x0.3 of the golden hour's sun still cast shadows). The key down to a tenth (no sun
  // shadows, no disc: the sky's forward scatter cut), the sky, fog and the key's colour taken to a storm's grey-blue at
  // each colour's own brightness, the hemisphere kept near its own so the faces read)
  if (sky === 'storm') return { ...p, sunIntensity: p.sunIntensity * 0.1, sunColor: stormHex(p.sunColor, 0.75), skyTop: stormHex(p.skyTop, 0.6), skyHorizon: stormHex(p.skyHorizon, 0.7), fogColor: stormHex(p.fogColor, 0.7),
    cloudCoverage: 0.96, cloudDensity: 0.9, hemiIntensity: p.hemiIntensity * 0.9, hemiSky: stormHex(p.hemiSky, 0.5), fogDensity: p.fogDensity * 1.7, roadWetness: Math.max(p.roadWetness, 0.55), skyExposure: p.skyExposure * 0.7,
    mieDirectionalG: p.mieDirectionalG * 0.4, mieCoefficient: p.mieCoefficient * 0.3, turbidity: p.turbidity + 3 };
  // (Goonstown V2.2, R3's morning fog, the lead: "far too dark. Make real morning fog: soft, bright grey". The sun all but
  // gone behind it (no hard shadows, no low gold), the light all sky: a bright grey dome and a bright grey ground bounce,
  // the air a pale grey that eats the far blocks; whatever the hour's light was (goonHour's evening) under it)
  // (the 'sun' a high soft source behind the deck: lit from above, the street's asphalt and the plaza read grey, not black;
  // its shadows short and faint)
  if (sky === 'fog') return { ...p, sunDir: (() => { const hz = Math.hypot(p.sunDir?.[0] || 0, p.sunDir?.[2] || 0) || 1, e = 62 * Math.PI / 180; return [((p.sunDir?.[0] || 0) / hz) * Math.cos(e), Math.sin(e), ((p.sunDir?.[2] || 1) / hz) * Math.cos(e)]; })(), sunIntensity: Math.max(p.sunIntensity * 0.4, 1.6), sunColor: 0xe8e6e0, skyTop: 0xb4bcc2, skyHorizon: 0xd8dcde, fogColor: 0xcfd4d7, hemiSky: 0xdfe4e7, hemiGround: 0xc2beb5, roadWetness: 0.03,
    hemiIntensity: Math.max(p.hemiIntensity * 2.2, 3.2), fogDensity: Math.max(p.fogDensity * 3.2, 0.0011), cloudCoverage: 1, cloudDensity: 1, skyExposure: Math.max(p.skyExposure, 0.15) * 1.1,
    mieDirectionalG: p.mieDirectionalG * 0.35, mieCoefficient: p.mieCoefficient * 0.4, turbidity: p.turbidity + 4, envIntensity: Math.max(p.envIntensity, 0.62) * 1.2, canyonBounce: Math.max(p.canyonBounce, 0.6), interiorGlow: Math.min(p.interiorGlow, 0.5), nightFactor: 0 };
  if (sky === 'clear') return { ...p, cloudCoverage: p.cloudCoverage * 0.45, cloudDensity: p.cloudDensity * 0.6, fogDensity: p.fogDensity * 0.7 };
  if (sky === 'haze') return { ...p, fogDensity: p.fogDensity * 1.5, turbidity: p.turbidity + 1.5 };
  return p;
}
// the sun's real elevation over San Francisco in late June (degrees): latitude 37.77, declination 23.4, solar noon 13:12
// PDT. 08:00 23, 12:30 73, 16:40 44, 17:07 38, 18:06 27, 18:48 19, 19:22 12, 20:35 -1, 22:30 -22
// (Goonstown, the owner 2 Dec: "never a flat noon": a world in the cutscene grade (cinegrade.js) plays its daylight hours
// in the evening's light. 06:00-18:45 is lit as 18:55-20:55 (the golden hour into the sunset: long shadows, a deep sky,
// the windows and streetlights coming on), 18:45-21:15 as 20:55-21:40 (the blue hour), the night as it is. The clock, the
// countdown and every story time stay what they say; only the light moves)
export function goonHour(hour) {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 18.75) return 18.92 + ((h - 6) / 12.75) * 2.0;
  if (h >= 18.75 && h < 21.15) return 20.92 + ((h - 18.75) / 2.4) * 0.73;
  return h;
}
export function sunElev(hour) {
  const H = ((((hour % 24) + 24) % 24) - 13.2) * 15 * (Math.PI / 180), lat = 37.77 * (Math.PI / 180), dec = 23.4 * (Math.PI / 180);
  return (Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)) * 180) / Math.PI;
}
// (1 Dec, the owner: "Engine light change: make it for M07's golden hour and Day Seven's dusk? sure"; REVIEW-ACTS-II-III
// lesson 5) a world's evenings of its own: a look laid over the hour's by a weight that eases in, holds and eases out
// with the clock, on one day only. Hotel Week's two: Mission 07's low golden hour at the Clift kerb and on the mask
// drive west (D4 17:00-17:40: the June sun at 37 degrees read as a blue midday, so the sun is taken down to 13 degrees,
// a warm key, a soft warm haze) and Day Seven's violent dusk on the pier (D7 19:50-20:10: the sun at its own June
// height, 6 to 3 degrees (taken lower, the whole pier went into the sheds' shadow, black), a red-orange key, a purple
// fill, an orange horizon under a purple sky, a harder and more saturated grade, the lamps on). Numbers only, through
// the same preset and grade (the sky's tint and horizon glow are the sky shader's own uniforms, lighting.js): no new
// pass. A world has them only by its id (runner.js gives the clock EVENINGS[def0.id]); any other world, day or hour,
// or a storm or overcast day, the look as it was. Each window: day, [eases in from, full at], [eases out from, gone at]
export const EVENINGS = {
  'hotel-week': [
    { day: 4, from: [16.5, 17.0], to: [17.7, 18.4], look: 'golden-low' }, // Mission 07, the only mission on D4 16:00-19:40
    { day: 7, from: [19.65, 19.83], to: [20.17, 20.75], look: 'violent-dusk' }, // Mission 13, D7 08:00-20:20
  ],
};
const EVE = {
  'golden-low': {
    elev: 13, tint: 0xfff0dc, glowColor: 0xff9a48, glow: 0.18, lamps: 0,
    look: { sunColor: 0xffb877, sunIntensity: 5.4, hemiSky: 0x8ea8d4, hemiGround: 0xd0905e, hemiIntensity: 1.28, skyTop: 0x3a5f94, skyHorizon: 0xf3c592, fogColor: 0xe4bd96, fogDensity: 0.00034, canyonBounce: 0.48, envIntensity: 0.5, turbidity: 9.5, rayleigh: 2.6, mieCoefficient: 0.012, mieDirectionalG: 0.9 },
    grade: { exposure: 1.0, contrast: 1.14, saturation: 1.12, balance: [1.07, 1.0, 0.92], bloom: 0.26, threshold: 1.15 },
  },
  // (r59, the lead on the climax: the shore's ground under the low sun read as "shiny brown sludge": the dusk dry, no
  // road wetness, so the sky carries the frame)
  'violent-dusk': {
    elev: null, tint: 0xd8b4e6, glowColor: 0xff4a18, glow: 0.4, lamps: 1,
    look: { sunColor: 0xff8a4a, sunIntensity: 4.8, hemiSky: 0x6a5cae, hemiGround: 0x5e4048, hemiIntensity: 1.15, skyTop: 0x3c2470, skyHorizon: 0xf07a40, fogColor: 0x7a4458, fogDensity: 0.0003, interiorGlow: 1.05, roadWetness: 0, envIntensity: 0.36, canyonBounce: 0.3, turbidity: 9, rayleigh: 3.2, mieCoefficient: 0.012, mieDirectionalG: 0.92, cloudCoverage: 0.46, cloudDensity: 0.48, skyExposure: 0.15, nightFactor: 0.06 },
    grade: { exposure: 1.02, contrast: 1.16, saturation: 1.18, balance: [1.03, 0.98, 1.0], bloom: 0.3, threshold: 1.0 },
  },
};
// the evening on at this day and hour and its weight, 0..1, or null
export function eveningAt(hour, day, evenings, sky = null) {
  if (!evenings || !day || sky === 'storm' || sky === 'overcast') return null;
  const h = ((hour % 24) + 24) % 24;
  for (const e of evenings) {
    if (e.day !== day || h <= e.from[0] || h >= e.to[1] || !EVE[e.look]) continue;
    const w = h < e.from[1] ? smooth((h - e.from[0]) / (e.from[1] - e.from[0])) : h > e.to[0] ? 1 - smooth((h - e.to[0]) / (e.to[1] - e.to[0])) : 1;
    if (w > 0) return { ...EVE[e.look], id: e.look, w };
  }
  return null;
}
function evening(p, E) {
  const o = blend(p, { ...p, ...E.look }, E.w), w = E.w;
  o.sunDir = p.sunDir;
  if (E.elev != null) {
    const hz = Math.hypot(p.sunDir[0], p.sunDir[2]) || 1, ex = E.elev * (Math.PI / 180);
    const low = [(p.sunDir[0] / hz) * Math.cos(ex), Math.sin(ex), (p.sunDir[2] / hz) * Math.cos(ex)];
    const m = p.sunDir.map((v, j) => v + (low[j] - v) * w), n = Math.hypot(...m) || 1;
    o.sunDir = m.map((v) => v / n);
  }
  o.skyTint = mixHex(0xffffff, E.tint, w); o.glowColor = E.glowColor; o.glow = E.glow * w; o.glowDir = [o.sunDir[0], 0, o.sunDir[2]];
  return o;
}
const DUSK_K = 0.85;
export function lookAt(hour, { sky = null, day = null, evenings = null, evenHour = null } = {}) {
  const { a, b, k } = span(hour);
  const p = blend(a[1], b[1], k);
  const s = a[2].map((v, j) => v + (b[2][j] - v) * k), L = Math.hypot(...s) || 1;
  p.sunDir = s.map((v) => v / L);
  // (round 3: by day the sun at its real height, its bearing the city's own (east in the morning, west in the evening);
  // under 1 degree the presets' own (the night's light is the sky's, from above), blended over 1-4 degrees)
  const e = sunElev(hour), w = Math.max(0, Math.min(1, (e - 1) / 3));
  if (w > 0) {
    const ex = Math.max(2, e) * (Math.PI / 180), hz = Math.hypot(p.sunDir[0], p.sunDir[2]) || 1;
    const real = [(p.sunDir[0] / hz) * Math.cos(ex), Math.sin(ex), (p.sunDir[2] / hz) * Math.cos(ex)];
    const m = p.sunDir.map((v, j) => v + (real[j] - v) * w), n = Math.hypot(...m) || 1;
    p.sunDir = m.map((v) => v / n);
  }
  // (1 Dec, the owner's Act I play, D1 21:03 on Guerrero: "broad daylight" half an hour after the sunset. Under 1 degree
  // the key goes back to the presets' height (24 degrees at the sunset key, 21 at the twilight key) and the keys after
  // the sunset were still the engine's twilight preset at full strength: a 3-4 intensity key, the sky at 0.12 exposure,
  // the night's share 0.28: a low afternoon sun on the street at nine. Now, in the evening, from the sun's setting to
  // nautical dusk (1 to -8 degrees, 20:27 to 21:35) the look is taken toward the night's (DUSK_K of the way at most):
  // the key a dim night light from above, the sky the blue hour's, the windows and streetlights on by 21:00. The sun's
  // height while it is up (and so Mission 07's golden hour and Day Seven's dusk, both over 1 degree) and the morning
  // are as they were)
  const dk = ((hour % 24) + 24) % 24 >= 12 && e < 1 ? smooth(Math.min(1, (1 - e) / 9)) : 0;
  if (dk > 0) { const dir = p.sunDir; Object.assign(p, blend(p, BASE.midnight, DUSK_K * dk)); p.sunDir = dir; }
  // (evenHour: the story's own hour, for a world whose light runs at another (goonHour): its evening by the story's clock)
  const E = eveningAt(evenHour ?? hour, day, evenings, sky);
  const q = skyOf(E ? evening(p, E) : p, sky);
  // (hwsr cinema-s5: under the storm the streetlights and windows come on from 17:50, not at the clear sky's dusk)
  if (sky === 'storm') { const hh = ((hour % 24) + 24) % 24; if (hh >= 17.8 && hh < 23.5) q.nightFactor = Math.max(q.nightFactor, Math.min(0.75, 0.45 + (hh - 17.8) * 0.3)); }
  return q;
}
export function gradeAt(hour, { sky = null, day = null, evenings = null, evenHour = null } = {}) {
  const { a, b, k } = span(hour), A = GRADE[a[3]], B = GRADE[b[3]];
  const g = {}; for (const n of ['exposure', 'contrast', 'saturation', 'bloom', 'threshold']) g[n] = A[n] + (B[n] - A[n]) * k;
  g.balance = A.balance.map((v, j) => v + (B.balance[j] - v) * k);
  const E = eveningAt(evenHour ?? hour, day, evenings, sky);
  if (E) { for (const n of ['exposure', 'contrast', 'saturation', 'bloom', 'threshold']) g[n] += (E.grade[n] - g[n]) * E.w; g.balance = g.balance.map((v, j) => v + (E.grade.balance[j] - v) * E.w); }
  if (sky === 'overcast' || sky === 'storm') { g.saturation *= 0.88; g.contrast *= 0.96; g.balance = [g.balance[0] * 0.985, g.balance[1], g.balance[2] * 1.02]; }
  // (fog: lifted, soft and nearly neutral: the evening grade's warmth taken out, its contrast down)
  if (sky === 'fog') { g.exposure *= 1.12; g.saturation *= 0.82; g.contrast *= 0.9; g.balance = g.balance.map((v) => 1 + (v - 1) * 0.25); }
  return g;
}
// the nearest of the city's presets, for whatever asks for one by name (a night mission's weather, the runner's fades)
export function bandOf(hour) { const { a, b, k } = span(hour); return (k < 0.5 ? a : b)[3]; }
// how much of the traffic is out: the small hours near empty, the commute full, the evening thinning
const TRAFFIC = [[0, 0.4], [2, 0.22], [4.5, 0.18], [6.5, 0.55], [8, 1], [18.5, 1], [20.5, 0.75], [23, 0.5], [24, 0.4]];
export function trafficAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < TRAFFIC.length - 2 && TRAFFIC[i + 1][0] <= h) i++;
  const [x0, y0] = TRAFFIC[i], [x1, y1] = TRAFFIC[i + 1];
  return y0 + (y1 - y0) * smooth((h - x0) / (x1 - x0));
}
// San Francisco's morning fog: the marine layer (lighting.js setFogPreset('marine')) from 5 to 9:30 unless the pack
// says otherwise ('clear', 'haze', 'marine'); the rest of the day the city's haze
export function fogAt(hour, fog = null) {
  if (fog === 'clear' || fog === 'haze' || fog === 'marine') return fog;
  const h = ((hour % 24) + 24) % 24;
  return h >= 5 && h < 9.5 ? 'marine' : 'haze';
}

// (hws2q1) the marine layer's density on the downtown street by the hour (lighting.js uMarineInland, per metre): the
// fog sitting in the street at dawn and 08:00 (a block away soft, three blocks white), thinning through the morning
// drive ("the fog thins to a white glare") to the city's own thin layer by 09:30. Day Two's 08:00 had a clear cobalt
// street, the same as 14:50's (s2r0-02, -03)
const INLAND = [[0, 0.0015], [5.0, 0.0015], [6.0, 0.0055], [8.15, 0.0055], [8.75, 0.0032], [9.3, 0.0018], [9.6, 0.0015], [24, 0.0015]];
export function marineInland(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < INLAND.length - 2 && INLAND[i + 1][0] <= h) i++;
  const [x0, y0] = INLAND[i], [x1, y1] = INLAND[i + 1];
  return y0 + (y1 - y0) * smooth((h - x0) / (x1 - x0));
}
// the cars' headlamp beams (their ground pools) by the sun, 0..1: off while the sun is up, in through dusk, out after
// sunrise. The city's own gate is the windows' glow (uInteriorGlow > 0.6), and the clock brings the windows up from
// 18:00 for the golden hour's lit rooms: at 18:42 and 19:09 in June sun every car laid two white pools on sunlit asphalt
// (the quality loop's 10 and 11). The lamps' bodies still glow; only the beams wait for the dark
const LAMPS = [[0, 1], [6.0, 1], [6.8, 0], [20.45, 0], [21.2, 1], [24, 1]]; // (round 3: on with the June dusk, 20:30-21:15)
export function lampsAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < LAMPS.length - 2 && LAMPS[i + 1][0] <= h) i++;
  const [x0, y0] = LAMPS[i], [x1, y1] = LAMPS[i + 1];
  return y0 + (y1 - y0) * smooth((h - x0) / (x1 - x0 || 1));
}

// (Hotel Week round 2) how far into the evening a house front's own lights are, 0..1 (frontage.js buildRowhouse lit): off
// through the golden hour, up through dusk from 18:36 to 20:30, full through the night, off from 06:30. M02's doorstep at
// 19:16 had its lanterns, porch lights and hall at full night strength in the low sun: the frame burnt white
export function duskLit(hour) {
  const h = ((hour % 24) + 24) % 24;
  if (h < 12) return h < 6.5 ? 1 : 0;
  const k = Math.min(1, Math.max(0, (h - 19.6) / 1.6)); // (round 3: the June dusk, 19:36 to 21:12)
  return k * k * (3 - 2 * k);
}
const REBAKE_MS = 1000, TRAFFIC_STEP = 0.05;
export function createClock(W, { unlock = UNLOCK, evenings = null } = {}) {
  const C = {
    T: 8, rate: 0, to: null, sky: null, fog: null, unlock, evenings, listeners: new Set(), blendFrom: null,
    countdown: () => Math.max(0, C.unlock - C.T),
    dayHour: () => dayHour(C.T),
    text: () => clockText(C.T),
    on(fn) { C.listeners.add(fn); return () => C.listeners.delete(fn); },
    // jump (blend 0) or sweep there over `blend` real seconds: the sky visibly turning
    set(T, { blend = 0 } = {}) {
      if (!Number.isFinite(T)) return;
      if (blend > 0) { C.blendFrom = { T0: C.T, T1: T, t0: performance.now(), secs: blend }; return; }
      C.blendFrom = null; C.T = T; C.apply(true); emit();
    },
    setHour(hour, { day = null, blend = 0 } = {}) {
      const d = day || dayHour(C.T).day;
      let T = tOf(d, hour);
      // (a time with no day, later in the same day or the next morning: the clock never runs backwards by itself)
      if (!day && T < C.T - 0.01) T += DAY_HOURS;
      C.set(T, { blend });
    },
    setCountdown(hours, o) { C.set(C.unlock - hours, o); },
    // run: game minutes per real second (0 stops it); to: a T it stops at
    run(rate = 0, { to = null } = {}) { C.rate = Math.max(0, +rate || 0); C.to = Number.isFinite(to) ? to : null; },
    stop() { C.rate = 0; },
    state: () => ({ T: C.T, rate: C.rate, sky: C.sky, fog: C.fog }),
    restore(s) { if (!s) return; C.sky = s.sky ?? null; C.fog = s.fog ?? null; C.rate = s.rate || 0; C.set(s.T); },
    apply,
  };
  const L = () => W.app?.lightingSystem, PRE = () => L()?.constructor?.PRESETS;
  let lastGlow = false, bakeAt = 0, lastTraffic = -1, lastFog = null, raf = 0, last = performance.now(), lastEmit = 0;
  function emit() { for (const f of C.listeners) { try { f(C); } catch (e) { console.warn('[clock]', e); } } }
  // the hour's look into the 'clock' preset; written into the city's uniforms when it is the city's preset
  function apply(force = false) {
    const ls = L(), P = PRE();
    if (!ls || !P) return false;
    const { day, hour: hour0 } = dayHour(C.T), at = { sky: C.sky, day, evenings: C.evenings };
    // (r59: a world's own evening (EVENINGS: M07's golden hour, Day Seven's violent dusk on the pier) is lit at its own
    // hour, not moved on by goonHour: moved, D7 19:51 was lit as 21:15, after the dusk, and the pier's climax went to
    // black. Eased by the evening's own weight, so the light does not jump as it comes in)
    const eve0 = W.cineGrade ? eveningAt(hour0, day, C.evenings, C.sky) : null;
    const hour = W.cineGrade ? goonHour(hour0) + (hour0 - goonHour(hour0)) * (eve0 ? eve0.w : 0) : hour0;
    if (W.cineGrade) at.evenHour = hour0;
    const p = lookAt(hour, at), V = window.NYC?.THREE?.Vector3;
    const pre = P.clock || (P.clock = { id: 'clock', name: 'Clock' });
    // (the sky's tint and horizon glow white and none unless a world's evening is on: the preset's keys outlive a frame)
    Object.assign(pre, { skyTint: 0xffffff, glowColor: 0, glow: 1 }, p, { id: 'clock', name: `Clock · ${clockText(C.T).slice(3)}` });
    pre.sunDir = V ? new V(...p.sunDir) : pre.sunDir;
    pre.glowDir = p.glowDir && V ? new V(...p.glowDir) : undefined;
    // (round 3: a street shot's own grade over the hour's, W.shotGrade { exposure (a factor), contrast, saturation }:
    // the opening's aerial half an EV down with more contrast, so it is not a milky white-out)
    const G = window.NYC?.GRADE_LOOKS; if (G) { const g = gradeAt(hour, at), sg = W.shotGrade;
      if (sg) { if (Number.isFinite(sg.exposure)) g.exposure *= sg.exposure; for (const k of ['contrast', 'saturation', 'threshold']) if (Number.isFinite(sg[k])) g[k] = sg[k]; }
      G.clock = g; }
    // (the beams' gate, cities/sf/js/traffic.js and controllers.js: the clock's only while its look is the city's)
    const eve = eveningAt(W.cineGrade ? hour0 : hour, day, C.evenings, C.sky);
    if (window.NYC) window.NYC.beamGate = ls.activePresetId === 'clock' ? Math.max(lampsAt(hour), eve ? eve.lamps * eve.w : 0) : undefined;
    if (ls.activePresetId !== 'clock') return false;
    const t = performance.now();
    if (force || t - bakeAt > REBAKE_MS) { bakeAt = t; ls.applyPreset('clock', true); W.app.postFX?.colorGrade?.applyPreset?.('clock'); }
    else live(ls, pre);
    // (a set room or a call's tiles on screen: the marine layer is the street's, not theirs (it washed Mission 01's
    // morning video call out white, 30 Nov))
    const fog = W.hwInSet?.() ? 'clear' : fogAt(hour, C.fog);
    if (fog !== lastFog || force) { lastFog = fog; try { ls.setFogPreset(fog); } catch {} }
    if (ls.uMarineInland) ls.uMarineInland.value = marineInland(hour);
    const k = trafficAt(hour0), TS = W.app.trafficSystem;
    if (TS?.setDensity && (force || Math.abs(k - lastTraffic) >= TRAFFIC_STEP) && !TS.abandoned) { lastTraffic = k; try { TS.setDensity(k); if (TS.setPeds && TS.peds) TS.setPeds(TS.peds.length * Math.min(1, 0.25 + k)); } catch {} }
    return true;
  }
  // (between bakes: the sun, the sky dome and the city's own uniforms, no light-probe bake)
  function live(ls, p) {
    const U = window.NYC.cityUniforms;
    ls.sunLight.color.setHex(p.sunColor); ls.sunLight.position.copy(p.sunDir); ls.sunLight.updateMatrixWorld();
    ls.hemiLight.color.setHex(p.hemiSky); ls.hemiLight.groundColor.setHex(p.hemiGround); ls.hemiLight.intensity = p.hemiIntensity;
    ls.sky.turbidity.value = p.turbidity; ls.sky.rayleigh.value = p.rayleigh; ls.sky.sunPosition.value.copy(p.sunDir);
    ls.sky.cloudCoverage.value = p.cloudCoverage; ls.sky.cloudDensity.value = p.cloudDensity;
    ls.uSkyExposure.value = p.skyExposure; ls.uNightFactor.value = p.nightFactor;
    U.uSunColor.value.setHex(p.sunColor); U.uSkyTopColor.value.setHex(p.skyTop); U.uSkyHorizonColor.value.setHex(p.skyHorizon); U.uSkySunDir.value.copy(p.sunDir);
    U.uInteriorGlow.value = p.interiorGlow; U.uRoadWetness.value = p.roadWetness; if (U.uCanyonBounce) U.uCanyonBounce.value = p.canyonBounce;
    W.app.scene.environmentIntensity = p.envIntensity;
    // (a world's evening: the sky's tint and its glow toward the sun eased with the clock between bakes too)
    if (p.glowColor || lastGlow) { lastGlow = !!p.glowColor; ls.uSkyTint?.value.setHex(p.skyTint ?? 0xffffff); ls.uGlowColor?.value.setHex(p.glowColor ?? 0).multiplyScalar(p.glow ?? 1); if (p.glowDir) ls.uGlowDir?.value.copy(p.glowDir).setY(0).normalize(); }
    // (the fog's density from its preset again first: weatherSky 'apply' takes the values it finds as the weather's base
    // and puts the weather's share on them, and live() does not set the fog itself, so between bakes each frame's share
    // went on the last: Night One's drizzle took the night's aerial fog from 0.0009 to 186,000 in a minute, every street
    // frame a flat navy)
    try { ls.setFogPreset(ls.fogPreset); } catch {}
    if (window.NYC.weatherSky) window.NYC.weatherSky(ls, 'apply');
  }
  let wasInSet = false;
  function frame() {
    raf = requestAnimationFrame(frame);
    const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (W.paused) return;
    let moved = false;
    if (C.blendFrom) {
      const b = C.blendFrom, k = Math.min(1, (t - b.t0) / 1000 / b.secs);
      C.T = b.T0 + (b.T1 - b.T0) * smooth(k); moved = true;
      if (k >= 1) C.blendFrom = null;
    } else if (C.rate > 0) {
      let T = C.T + (C.rate * dt) / 60;
      if (C.to != null && T >= C.to) { T = C.to; C.rate = 0; }
      C.T = T; moved = true;
    }
    // (into a set or out of one: its fog again, clock stopped or not)
    { const inSet = !!W.hwInSet?.(); if (inSet !== wasInSet) { wasInSet = inSet; if (!moved) apply(false); } }
    if (moved) { apply(false); if (t - lastEmit > 250) { lastEmit = t; emit(); } }
  }
  raf = requestAnimationFrame(frame);
  C.dispose = () => cancelAnimationFrame(raf);
  return C;
}
