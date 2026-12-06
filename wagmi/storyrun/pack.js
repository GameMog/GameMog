// Mog City story runner: the world from ?pack=. Imported only when the address has ?pack= (wagmi/game.js); its load()
// is awaited there before Dan and the car are built, as wagmi/story's top-level await is.
// A world is the runner pack GameMog's Story Kit store seals (lib/storykit-store.ts world(): the gated pack v2 as the
// runner reads it: { storykit: 1, id, title, cast: { <name>: { color, model | glb } }, hero, car, places, acts,
// missions, voice: { cast, lines, clips } }). It is fetched from an allowed address only (allow.js), no redirects, at
// most 1 MB; a content-addressed one is checked against its name (SHA-256 of the body); then checked here (check()):
// the shapes the runner reads, closed lists for step kinds and modes, colours as #rrggbb, every text a string of
// bounded length, every file it names an allowed one (allow.js assetUrl), else it is refused and the game is Mog City
// as it is (free roam: the gate says why in the console). Its text is never put into HTML unescaped (ui.js esc and
// textContent; hud.js the same).
//   await load() -> world | null      world: { ok, why, url, hash, id, title, def (the checked JSON), asset(path) -> URL
//                                     or null, heroGLTF(loadGLB), sheetCar, modelCar, ... }
import { packUrl, packHash, assetUrl, hostOf } from './allow.js';
import { setPackAt } from './private-files.js';
import { watch, error as hostError } from './host.js';
import { showTitle, plainTitle, isOwn, loaderTitle } from './title.js';
import { applyTheme, THEMES } from './theme.js';
import { world as cityWorld, CITIES, cityQuery } from '../world/index.js';
import { townLockMismatch } from '../world/town-src.js';
import { SITE_KINDS } from '../world/common.js';
import { isSiteRef, siteRefs, SITE_KEYS } from './places.js';
import { RANCH_MARKS } from './ranch-plan.js';
import { hwStepErrors } from './hotelweek.js'; import { rampageErrors } from './rampage-rules.js'; import { tauntErrors, gooseErrors } from './act2-rules.js'; import { parseClock, parseCountdown } from './clock.js';
import { fleetPickOf } from '../fleet-picks.js'; import { fetchRetry, importRetry } from '../net.js';
// Dan's clips without his mesh or textures, for forged bodies (tools/clips-pack.mjs)
export const DAN_CLIPS = /[?&]danclips=0\b/.test(String(globalThis.location?.search || '')) ? 'assets/characters/dan.glb' : 'assets/anim/dan-clips.glb';
// (a world's `look`: charlight.js reads the same words)
export const PEOPLE_LOOKS = ['cinematic'];
// (a hero's wear: wear.js WEARS, kept here too so the check needs no three.js)
const WEARS = new Set(['rider']);

export const STEP_KINDS = new Set(['drive', 'stops', 'walk', 'pursuit', 'timer', 'call', 'voicemail', 'voicenote', 'choice', 'cutscene',
  'place', 'set', 'say', 'wait', 'goto', 'end', 'label', 'transition', 'vignette', 'wallet', 'actEnd', 'comfort', 'tail',
  'stealth', 'patrol', 'convoy', 'trigger', 'beat', 'roadblock', 'passenger', 'npc', 'fight', 'dm', 'search', 'scene', 'tow', 'ally', 'car',
  'collect', 'mount', 'dismount', 'herd', 'sneak', 'flee', 'drove', 'track', 'ambush', 'ride', 'vcall', 'bridge', 'prop', 'flotilla',
  // (Hotel Week: hotelweek.js, robotaxi.js; CONTRACT.md. ridealong is a ride with a driver under the story crew's name for
  // it, GameMog's gate refusing a ride with no horse; explore, a room's things looked at one by one: runner.js)
  'countdown', 'time', 'favor', 'impair', 'ritual', 'feed', 'robotaxi', 'ridealong', 'explore',
  // (Goonstown V2.1: the Goon Squad rampage, rampage.js; its fields rampage-rules.js rampageErrors. Act II: the women's
  // taunt call, Doug's goose chase, the avocado calling card, the 1413 wall beat: act2-rules.js)
  'rampage', 'taunt', 'goosechase', 'card', 'wallchime', 'rescue', 'kastell']);
// the steps that ride the horse (a world whose car is a car rides one alongside it: wagmi/game.js the two rides)
export const HORSE_STEPS = new Set(['mount', 'ride']);
/** A world's horse alongside its car: { label } (its `horse`, else Ranger), or null (no step rides one, or its car is the horse). */
export function horseAlongOf(def) {
  if (!def || typeof def !== 'object') return null;
  if (def.car && typeof def.car === 'object' && def.car.model === 'mogcity/horse') return null;
  const any = (list) => (list || []).some((s) => s && ((HORSE_STEPS.has(s.type) && !(s.type === 'ride' && s.driver)) || any(s.during) || any(s.do)));
  const named = def.horse && typeof def.horse === 'object' && !Array.isArray(def.horse);
  if (!named && !(def.missions || []).some((m) => any(m && m.steps))) return null;
  const label = named && typeof def.horse.name === 'string' && /^[A-Za-z][A-Za-z' .-]{0,23}$/.test(def.horse.name.trim()) ? def.horse.name.trim() : 'Ranger';
  return { label };
}
const STOCK = new Set(['roadster', 'trailhand', 'vandal']);
// the hero cars Mog City builds in code besides Dan's roadster, by the name a world's `car.model` gives (wagmi/storyrun/gt.js)
// (C4.7 / Homecoming Code: the kit's downloaded hero cars, wagmi/storyrun/glbcar.js GLB_CARS: the Cheetah, the Goblin V12, the Muscle GT)
export const MODEL_CARS = new Set(['mogcity/gt', 'mogcity/wedge', 'mogcity/gwagon', 'mogcity/horse', 'mogcity/cheetah', 'mogcity/goblin', 'mogcity/musclegt']);
const MAX_BYTES = 1_000_000, MAX_TEXT = 600;
const q = new URLSearchParams(location.search);
const COLOUR = /^#[0-9A-Fa-f]{6}$/;
// the cities Mog City's engine plays (wagmi/world: San Francisco or New York): a world plays in the city the page has
// loaded, one city a page (GameMog's frame names it in the address)
const CITY_NAMES = CITIES;
const PAGE_CITY = cityWorld.id;

async function sha256(buf) {
  try { const d = await crypto.subtle.digest('SHA-256', buf); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); } catch { return null; }
}
async function getBytes(url) {
  // (the world index.html's first script asked for already, for its key art (window.__mcPackPre): those bytes, once)
  const pre = globalThis.window?.__mcPackPre;
  if (pre && pre.href === String(url)) {
    globalThis.window.__mcPackPre = null;
    const b = await Promise.resolve(pre.bytes).catch(() => null);
    if (b && b.byteLength && b.byteLength <= MAX_BYTES) return b;
  }
  const r = await fetchRetry(url, { credentials: 'omit', redirect: 'error', cache: 'no-cache' }, { network: false });
  if (!r.ok) throw new Error(`${r.status}`);
  if (r.url && r.url !== String(url)) throw new Error('redirected');
  const b = await r.arrayBuffer();
  if (b.byteLength > MAX_BYTES) throw new Error('too large');
  return b;
}

// what the city wears that Mog City draws (dressing.js): a blackout in one of these parts of Manhattan, Christmas, snow,
// rain. Everything else in a world's dressing (its time, its season, other holidays and weather) leaves the city as it is
// the hour a world opens at, as a lighting preset of the city's (golden, midday, twilight, midnight) or null (a world
// that says no time at all: the city's own): its first mission's time (the acts' order, then any left out), else its
// act's timeline for it, else its dressing's; a dressed world that says none is in daylight. index.js puts the city at
// it under the gate; wagmi/game.js already as the pack arrives, under the title, so a night world never shows the city
// in daylight first (the owner, 15 Nov, Cold Harbor: "why did it switch to night view")
export const HOURS = { dusk: 'twilight', night: 'midnight', day: 'midday', morning: 'golden', dawn: 'twilight' };
const PRESETS = new Set(['golden', 'midday', 'twilight', 'midnight']);
export function storyHour(def) {
  if (!def || typeof def !== 'object') return null;
  const missions = Array.isArray(def.missions) ? def.missions : [], acts = Array.isArray(def.acts) ? def.acts : [];
  const byId = new Map(missions.map((m) => [m && m.id, m]));
  let first = null, act = null;
  for (const a of acts) { for (const id of (a && a.order) || []) if (byId.has(id)) { first = byId.get(id); act = a; break; } if (first) break; }
  if (!first && missions[0]) { first = missions[0]; act = acts[0] || null; }
  let t = first?.time || act?.timeline?.[first?.id]?.time || def.dressing?.time || (def.dressing ? 'day' : null);
  // (Hotel Week: a clock time, or the first mission opening on its countdown: the band of that hour, clock.js)
  // (self-contained: tests/coldharbor.test.mjs reads this function's own text. The bands are clock.js bandOf's, its keys' midpoints)
  const band = (h) => (h < 5.35 ? 'midnight' : h < 6.3 ? 'twilight' : h < 10.25 ? 'golden' : h < 17.625 ? 'midday' : h < 20.125 ? 'golden' : h < 21.525 ? 'twilight' : 'midnight'); // (round 3: the June evening)
  if (!t && Array.isArray(first?.steps)) { const c = first.steps.slice(0, 4).find((s) => s && s.type === 'countdown'), m = c && /^\s*(\d{1,3}):(\d{2}):(\d{2})\s*$/.exec(String(c.at)); if (m) t = band((((168 - (+m[1] + +m[2] / 60 + +m[3] / 3600)) % 24) + 24) % 24); }
  { const m = typeof t === 'string' && /^\s*(?:D\d\s+)?(\d{1,2}):(\d{2})\s*$/i.exec(t); if (m) t = band(+m[1] + +m[2] / 60); }
  if (typeof t !== 'string') return null;
  const id = HOURS[t] || t;
  return PRESETS.has(id) ? id : null;
}

export const BLACKOUTS = ['midtown', 'downtown', 'manhattan'];
// the weather round the camera a mission may ask for (js/weather.js): its own `weather`, or the world's
// dressing.nightWeather for each mission at night (midnight, not dusk's bright twilight) that names none (runner.js missionWeather)
export const WEATHERS = ['clear', 'drizzle', 'rain', 'mist', 'wind'];
export function asksDressing(d) {
  if (!d || typeof d !== 'object') return false;
  return BLACKOUTS.includes(d.blackout) || (Array.isArray(d.holiday) && d.holiday.includes('christmas')) || ['snow', 'rain', 'storm'].includes(d.weather);
}
// (SF 2040) San Francisco after Erebus (wagmi/apocalypse): a world for city 'sf' asks with dressing.apocalypse: true |
// 'dusk' | 'day' | 'night' (its look; true is dusk). New York's worlds cannot ask for it
export const APOCALYPSE = [true, 'dusk', 'day', 'night'];
export function asksApocalypse(d, city) { return city === 'sf' && !!d && typeof d === 'object' && APOCALYPSE.includes(d.apocalypse); }
// (SF 2040) the library's creatures a fight may name (wagmi/creatures/profiles.js: the ones that fight), only in a city
// that has them (San Francisco); how many at once (W.creatures.CAP); a collect step's looks and how many it sets out
export const CREATURES = new Set(['creature-knight', 'creature-ogre', 'creature-centaur', 'creature-ape', 'creature-mech', 'creature-scorpion', 'creature-trex']);
const CREATURE_CAP = 8, LOOKS = new Set(['crate', 'case', 'bag', 'can']), MAX_SUPPLIES = 24;
const isMark = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 20000);
const isPlaceRef = (v) => (typeof v === 'string' && /^@[\w-]{1,40}$/.test(v)) || (v && typeof v === 'object' && !Array.isArray(v) && typeof v['@'] === 'string') || isSiteRef(v);
// a mission's sites (places.js, wagmi/world/MISSION-SITES.md): the closed vocabulary, every number in range, every
// { site: '<id>' } naming a site the mission picks before it. [] when sound
const SITE_ID = /^[a-z][a-z0-9_-]{0,31}$/;
export function siteErrors(m) {
  const errs = [], ids = new Set(), num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  siteRefs(m).forEach((r, i) => {
    const at = `site ${i}`;
    if (typeof r.site === 'string') { if (!ids.has(r.site)) errs.push(`${at}: no earlier site ${r.site}`); return; }
    const s = r.site;
    for (const k of Object.keys(s)) if (!SITE_KEYS.includes(k)) errs.push(`${at}: ${k}`);
    if (!SITE_KINDS.includes(s.kind)) errs.push(`${at}: kind ${s.kind} (one of ${SITE_KINDS.join(', ')})`);
    if (s.id != null) { if (typeof s.id !== 'string' || !SITE_ID.test(s.id) || ids.has(s.id)) errs.push(`${at}: id`); else ids.add(s.id); }
    const n = s.near;
    if (n != null && !(n === 'start' || isMark(n) || (typeof n === 'string' && (/^@[\w-]{1,40}$/.test(n) || (SITE_ID.test(n) && ids.has(n)))))) errs.push(`${at}: near`);
    for (const k of ['min', 'max', 'reach', 'minLen', 'maxLen', 'apart']) if (s[k] != null && !num(s[k], 0, 20000)) errs.push(`${at}: ${k}`);
    if (s.open != null && !num(s.open, 0, 60)) errs.push(`${at}: open`);
    if (s.road != null && !['avenue', 'street', 'any'].includes(s.road)) errs.push(`${at}: road`);
    if (s.access != null && !['car', 'foot'].includes(s.access)) errs.push(`${at}: access`);
    for (const k of ['roadView', 'signal', 'fallback']) if (s[k] != null && typeof s[k] !== 'boolean') errs.push(`${at}: ${k}`);
    if (s.name != null && (typeof s.name !== 'string' || s.name.length > 80)) errs.push(`${at}: name`);
    if (s.seed != null && !(typeof s.seed === 'string' || num(s.seed, -1e12, 1e12))) errs.push(`${at}: seed`);
  });
  return errs;
}
// a creature fight's and a collect's shapes (runner.js creatureFight, STEPS.collect): [] when sound, else what is wrong
export function creatureStep(s, city) {
  const errs = [];
  if (s.type === 'fight' && (s.foes != null || s.boss != null || s.waves != null)) {
    if (city !== 'sf') errs.push('creatures fight in San Francisco only');
    if (!isPlaceRef(s.arena)) errs.push('arena');
    let n = 0;
    const foe = (o, at) => {
      const x = typeof o === 'string' ? { id: o } : o;
      if (!x || typeof x !== 'object' || !CREATURES.has(x.id)) { errs.push(`${at}: no creature ${x && x.id}`); return; }
      if (x.count != null && !(Number.isInteger(x.count) && x.count >= 1 && x.count <= CREATURE_CAP)) errs.push(`${at}: count`);
      if (x.height != null && !(typeof x.height === 'number' && x.height >= 0.5 && x.height <= 12)) errs.push(`${at}: height`);
      if (x.name != null && (typeof x.name !== 'string' || x.name.length > 32)) errs.push(`${at}: name`);
      n += x.count || 1;
    };
    if (s.foes != null) { if (!Array.isArray(s.foes) || !s.foes.length) errs.push('foes'); else s.foes.forEach((o, i) => foe(o, `foes[${i}]`)); }
    if (s.boss != null) {
      foe(s.boss, 'boss');
      const B = typeof s.boss === 'object' ? s.boss : {};
      if (B.phases != null && !(Array.isArray(B.phases) && B.phases.length <= 4 && B.phases.every((k) => typeof k === 'number' && k > 0 && k < 1))) errs.push('boss: phases');
      if (B.hold != null && !(typeof B.hold === 'object' && ['wake', 'leash'].every((k) => B.hold[k] == null || (typeof B.hold[k] === 'number' && B.hold[k] > 0 && B.hold[k] <= 200)))) errs.push('boss: hold');
      if (B.at != null && !isPlaceRef(B.at)) errs.push('boss: at');
      if (B.look != null && !['deacon'].includes(B.look)) errs.push('boss: look');
    }
    if (n > CREATURE_CAP) errs.push(`${n} creatures: ${CREATURE_CAP} fight at once at most`);
    // (waves: each a crew of its own after the last is down, from the arena or its own place; a boss in one may be a
    // creature an earlier flee kept: boss.from)
    if (s.waves != null) {
      if (!Array.isArray(s.waves) || !s.waves.length || s.waves.length > 6) errs.push('waves');
      else s.waves.forEach((w, i) => {
        if (!w || typeof w !== 'object' || (!w.foes && !w.boss)) { errs.push(`waves[${i}]`); return; }
        let m = 0; const was = n; n = 0;
        if (w.foes != null) { if (!Array.isArray(w.foes) || !w.foes.length) errs.push(`waves[${i}].foes`); else w.foes.forEach((o, j) => foe(o, `waves[${i}].foes[${j}]`)); }
        if (w.boss != null) foe(w.boss, `waves[${i}].boss`);
        m = n; n = was;
        if (m > CREATURE_CAP) errs.push(`waves[${i}]: ${m} creatures: ${CREATURE_CAP} fight at once at most`);
        if (w.from != null && !(isMark(w.from) || isPlaceRef(w.from))) errs.push(`waves[${i}].from`);
      });
    }
  }
  if (s.type === 'sneak') {
    if (!isPlaceRef(s.to)) errs.push('to');
    if (city !== 'sf') errs.push('creatures sleep in San Francisco only');
    if (!Array.isArray(s.sleepers) || !s.sleepers.length || s.sleepers.length > CREATURE_CAP) errs.push('sleepers');
    else s.sleepers.forEach((o, i) => { const x = typeof o === 'string' ? { id: o } : o; if (!x || !CREATURES.has(x.id)) errs.push(`sleepers[${i}]: no creature ${x && x.id}`); else if (x.at != null && !(isMark(x.at) || isPlaceRef(x.at))) errs.push(`sleepers[${i}].at`); });
  }
  if (s.type === 'flee') {
    if (!isPlaceRef(s.to)) errs.push('to');
    if (city !== 'sf') errs.push('creatures chase in San Francisco only');
    const x = typeof s.creature === 'string' ? { id: s.creature } : s.creature;
    if (!x || !CREATURES.has(x.id)) errs.push(`no creature ${x && x.id}`);
    if (x && x.at != null && !(isMark(x.at) || isPlaceRef(x.at))) errs.push('creature.at');
    if (s.keep && !s.id) errs.push('keep: needs an id');
  }
  if (s.type === 'drove') {
    if (typeof s.herd !== 'string' || !s.herd) errs.push('herd');
    if (!isPlaceRef(s.to)) errs.push('to');
    if (s.need != null && !(Number.isInteger(s.need) && s.need >= 1 && s.need <= 8)) errs.push('need');
  }
  if (s.type === 'track' && !isPlaceRef(s.at)) errs.push('at');
  if (s.type === 'collect') {
    if (!Array.isArray(s.items) || !s.items.length || s.items.length > MAX_SUPPLIES) errs.push('items');
    else s.items.forEach((r, i) => { if (!(isMark(r) || isPlaceRef(r) || (r && typeof r === 'object' && isMark(r.at)))) errs.push(`items[${i}]`); });
    if (s.need != null && !(Number.isInteger(s.need) && s.need >= 1 && s.need <= (s.items?.length || 0))) errs.push('need');
    if (s.kind != null && (typeof s.kind !== 'string' || !/^[a-z-]{1,20}$/.test(s.kind))) errs.push('kind');
    if (s.look != null && !LOOKS.has(s.look)) errs.push('look');
    if (s.color != null && !COLOUR.test(s.color)) errs.push('colour');
  }
  if (s.type === 'mount' && s.at != null && !isPlaceRef(s.at)) errs.push('at');
  // (a ride: a drive on the horse, to a place or the nearest of a few)
  // (a ride with a driver is Hotel Week's police passenger ride: its route, hotelweek.js hwStepErrors)
  if (s.type === 'ride' && !s.driver && !(isPlaceRef(s.to) || (Array.isArray(s.to) && s.to.length >= 1 && s.to.length <= 6 && s.to.every(isPlaceRef)))) errs.push('to');
  if (s.type === 'herd' && !s.remove && !(s.id && s.at == null && (s.hold || s.walkTo || s.scatter))) {
    if (city !== 'sf') errs.push('wildlife in San Francisco only');
    if (s.creature != null && !['creature-horse', ...CREATURES].includes(s.creature)) errs.push(`no creature ${s.creature}`);
    if (!(isMark(s.at) || isPlaceRef(s.at))) errs.push('at');
    if (s.count != null && !(Number.isInteger(s.count) && s.count >= 1 && s.count <= 8)) errs.push('count');
  }
  if (s.type === 'herd' && s.walkTo != null && !(isMark(s.walkTo) || isPlaceRef(s.walkTo))) errs.push('walkTo');
  return errs;
}
// a world's ranches (ranch.js) and its places' ranch marks: [] when sound
export function ranchErrors(w) {
  const errs = [], P = w && w.places && typeof w.places === 'object' ? w.places : {};
  if (w.ranches != null) {
    if (!Array.isArray(w.ranches) || w.ranches.length > 2) errs.push('ranches: up to two');
    else w.ranches.forEach((r, i) => {
      const at = `ranches[${i}]`;
      if (!r || typeof r !== 'object' || Array.isArray(r)) { errs.push(at); return; }
      for (const k of Object.keys(r)) if (!['at', 'sign', 'brand', 'cattle', 'horses'].includes(k)) errs.push(`${at}: ${k}`);
      if (typeof r.at !== 'string' || !/^@?[\w-]{1,40}$/.test(r.at)) errs.push(`${at}: at`);
      if (r.sign != null && (typeof r.sign !== 'string' || r.sign.length > 32)) errs.push(`${at}: sign`);
      if (r.brand != null && (typeof r.brand !== 'string' || !/^[A-Z]$/.test(r.brand))) errs.push(`${at}: brand`);
      if (r.cattle != null && !(Number.isInteger(r.cattle) && r.cattle >= 0 && r.cattle <= 16)) errs.push(`${at}: cattle`);
      if (r.horses != null && !(Number.isInteger(r.horses) && r.horses >= 0 && r.horses <= 6)) errs.push(`${at}: horses`);
    });
  }
  for (const [k, a] of Object.entries(P)) if (a && typeof a === 'object' && a.ranch != null && !RANCH_MARKS.includes(a.ranch)) errs.push(`places.${k}.ranch: one of ${RANCH_MARKS.join(', ')}`);
  return errs;
}
// Mog City's own mission phases a step may name by `ref` (runner.js PART_IDS: m2.js / m3.js playPart)
export const PART_REFS = new Set(['m2.start', 'm2.go', 'm2.tail', 'm2.yard', 'm2.fight', 'm2.chase', 'm2.crash', 'm2.phone', 'm2.chat',
  'm3.garage', 'm3.square', 'm3.rally', 'm3.rigs', 'm3.dump', 'm3.escape', 'm3.ret', 'm3.home']);
// the lists a whole story may hold more of: its voice plan's lines (Mog City's own story has 445, every one recorded)
const LONG = { 'world.voice.lines': 2000 };
// the world's own checks (the store's gate ran before it was sealed; this is what the runner relies on)
export function check(w) {
  const errs = [];
  const bad = (m) => { if (errs.length < 12) errs.push(m); };
  const walk = (v, at, depth = 0) => {
    if (depth > 14) return bad(`${at}: nested too deep`);
    if (typeof v === 'string') { if (v.length > MAX_TEXT) bad(`${at}: text too long`); return; }
    if (typeof v === 'number') { if (!Number.isFinite(v)) bad(`${at}: not a number`); return; }
    if (v === null || typeof v === 'boolean') return;
    if (Array.isArray(v)) { if (v.length > (LONG[at] || 400)) bad(`${at}: list too long`); v.forEach((x, i) => walk(x, `${at}[${i}]`, depth + 1)); return; }
    if (typeof v === 'object') { for (const k of Object.keys(v)) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') bad(`${at}: key ${k}`); walk(v[k], `${at}.${k}`, depth + 1); } return; }
    bad(`${at}: ${typeof v}`);
  };
  if (!w || typeof w !== 'object' || Array.isArray(w)) return ['not a world'];
  walk(w, 'world');
  if (w.storykit !== 1) bad('storykit: not a runner world (1)');
  if (typeof w.id !== 'string' || !/^[a-z0-9][a-z0-9-]{1,39}$/.test(w.id)) bad('id');
  if (typeof w.title !== 'string' || !w.title) bad('title');
  // (a hometown world, GameMog's base.city 'hometown': it plays only on a page that loaded its exact town, a GameMog town
  // bundle (?city=pkg&town=...), its pin (world.hometown) the bundle's lock field by field: wagmi/world/town-src.js)
  if (w.city === 'hometown') {
    const T = globalThis.window?.NYC?.TOWN, miss = PAGE_CITY === 'pkg' && T ? townLockMismatch(w.hometown, globalThis.window.NYC.PKG?.lock) : 'no town loaded';
    if (miss) bad(`city hometown: this page has not loaded the town the world pins (${miss})`);
  } else if (w.city && !CITY_NAMES[w.city]) bad(`city ${w.city}: Mog City's engine plays New York and San Francisco`);
  else if ((w.city || 'ny') !== PAGE_CITY) bad(`city ${w.city || 'ny'}: this page plays ${CITY_NAMES[PAGE_CITY]} (${cityQuery(w.city || 'ny')} for ${CITY_NAMES[w.city || 'ny']})`);
  if (!w.cast || typeof w.cast !== 'object') bad('cast');
  else for (const [name, c] of Object.entries(w.cast)) {
    if (!c || typeof c !== 'object') { bad(`cast ${name}`); continue; }
    if (c.color != null && !COLOUR.test(c.color)) bad(`cast ${name}: colour`);
    if (c.model != null && !/^mogcity\/[a-z0-9-]{2,30}$/.test(c.model)) bad(`cast ${name}: model ${c.model}`);
    if (c.scale != null && !(typeof c.scale === 'number' && c.scale >= 0.7 && c.scale <= 1.15)) bad(`cast ${name}: scale`);
    if (c.wear != null && !WEARS.has(c.wear)) bad(`cast ${name}: wear ${c.wear}`);
    // (a phone copy of the body, GameMog's glbPhone: only beside a glb, and a .glb itself)
    if (c.glbPhone != null && (typeof c.glbPhone !== 'string' || !/\.glb$/.test(c.glbPhone) || typeof c.glb !== 'string')) bad(`cast ${name}: glbPhone`);
    // (their hair's tint: a colour, wardrobe.js tintHair)
    if (c.hair != null && (typeof c.hair !== 'string' || !COLOUR.test(c.hair))) bad(`cast ${name}: hair`);
    // (their glasses: eyewear.js; true, or { color, style, lens })
    if (c.eyewear != null && c.eyewear !== true && (typeof c.eyewear !== 'object' || (c.eyewear.color != null && !COLOUR.test(c.eyewear.color)))) bad(`cast ${name}: eyewear`);
  }
  if (!Array.isArray(w.missions) || !w.missions.length) bad('missions');
  else for (const m of w.missions) {
    if (!m || typeof m.id !== 'string' || !/^[A-Z0-9][A-Z0-9-]{0,11}$/.test(m.id)) { bad('mission id'); continue; }
    if (!Array.isArray(m.steps) || !m.steps.length) { bad(`${m.id}: steps`); continue; }
    const kinds = (list, at) => { for (const [i, s] of (list || []).entries()) { if (!s || !STEP_KINDS.has(s.type)) bad(`${m.id} ${at}[${i}]: kind ${s && s.type}`); else if (s.ref != null && s.type !== 'call' && !PART_REFS.has(s.ref)) bad(`${m.id} ${at}[${i}]: no Mog City part ${s.ref}`); else { kinds(s.during, `${at}[${i}].during`); kinds(s.do, `${at}[${i}].do`);
      // (a ritual's beats are steps too: hotelweek.js plays them)
      if (s.beats && typeof s.beats === 'object') for (const [b, l] of Object.entries(s.beats)) if (Array.isArray(l)) kinds(l, `${at}[${i}].beats.${b}`); } } };
    kinds(m.steps, 'steps');
    // (the shapes the play steps read: a stealth's watchers, a convoy's route, an ally's way there)
    const shapes = (list, at) => { for (const [i, s] of (list || []).entries()) {
      if (!s) continue;
      if (s.type === 'stealth' && !s.ref && !(Array.isArray(s.units) && s.units.length && s.units.length <= 8)) bad(`${m.id} ${at}[${i}]: stealth units`);
      if (s.type === 'convoy' && !(Array.isArray(s.route) && s.route.length >= 2)) bad(`${m.id} ${at}[${i}]: convoy route`);
      if (s.type === 'ally' && s.to !== 'player' && !(typeof s.to === 'string' || (s.to && typeof s.to === 'object'))) bad(`${m.id} ${at}[${i}]: ally to`);
      if (s.type === 'roadblock' && !s.at) bad(`${m.id} ${at}[${i}]: roadblock at`);
      // (a river bridge's leaves: cities/sf/js/bascule.js, a step or a cutscene's cue { at, to: 0-80 deg, dur: s })
      for (const cue of [s.type === 'bridge' ? s : null, s.type === 'cutscene' ? s.bridge : null]) {
        if (cue == null) continue;
        if (typeof cue !== 'object' || Array.isArray(cue) || (cue.to != null && !(cue.to >= 0 && cue.to <= 80)) || (cue.dur != null && !(cue.dur > 0 && cue.dur <= 60))
          || (cue.delay != null && !(cue.delay >= 0 && cue.delay <= 60))) bad(`${m.id} ${at}[${i}]: bridge (to 0-80 deg, dur up to 60 s)`);
        // (the set piece's: near, m; jump, true or the hero shot's { scale, side, ahead, out, up, fov, hold })
        if (cue === s && ((s.near != null && !(s.near >= 20 && s.near <= 600)) || (s.jump != null && typeof s.jump !== 'boolean' && (typeof s.jump !== 'object' || Array.isArray(s.jump) || (s.jump.scale != null && !(s.jump.scale >= 0.12 && s.jump.scale <= 0.9)) || (s.jump.side != null && !['left', 'right'].includes(s.jump.side))))))
          bad(`${m.id} ${at}[${i}]: bridge (near 20-600 m; jump true or { scale 0.12-0.9, side left or right })`);
      }
      if (s.type === 'convoy' && s.band != null && !(Array.isArray(s.band) && s.band.length === 2 && s.band[0] < s.band[1])) bad(`${m.id} ${at}[${i}]: convoy band`);
      for (const e of creatureStep(s, w.city || 'ny')) bad(`${m.id} ${at}[${i}]: ${e}`);
      for (const e of hwStepErrors(s)) bad(`${m.id} ${at}[${i}]: ${e}`);
      for (const e of rampageErrors(s)) bad(`${m.id} ${at}[${i}]: ${e}`);
      for (const e of [...tauntErrors(s), ...gooseErrors(s)]) bad(`${m.id} ${at}[${i}]: ${e}`);
      if (s.type === 'ritual' && s.beats) for (const [b, l] of Object.entries(s.beats)) { if (Array.isArray(l)) { kinds(l, `${at}[${i}].beats.${b}`); shapes(l, `${at}[${i}].beats.${b}`); } }
      shapes(s.during, `${at}[${i}].during`);
    } };
    shapes(m.steps, 'steps');
    // (a checkpoint: a top-level step marked { checkpoint: true } is where a retry starts from (runner.js snapshot); a
    // failed attempt after it offers RETRY from it and RESTART from the start. docs/CHECKPOINTS.md)
    for (const [i, s] of m.steps.entries()) if (s && s.checkpoint != null && typeof s.checkpoint !== 'boolean') bad(`${m.id} steps[${i}]: checkpoint (true or false)`);
    for (const e of siteErrors(m)) bad(`${m.id} ${e}`);
    if (m.vehicle != null && typeof m.vehicle !== 'string') bad(`${m.id}: vehicle`);
    if (m.weather != null && !WEATHERS.includes(m.weather)) bad(`${m.id}: weather (one of ${WEATHERS.join(', ')})`);
  }
  if (!Array.isArray(w.acts) || !w.acts.length) bad('acts');
  // (Hotel Week's clock: { unlock: 'D7 24:00', start: '160:00:00', rate: game minutes a real second }; a mission's own clock { rate, sky, fog })
  if (w.clock != null && (typeof w.clock !== 'object' || Array.isArray(w.clock) || (w.clock.unlock != null && !(parseClock(w.clock.unlock) || {}).day) || (w.clock.start != null && parseCountdown(w.clock.start) == null) || (w.clock.rate != null && !(w.clock.rate >= 0 && w.clock.rate <= 120)))) bad("clock: { unlock: 'D7 24:00', start: '160:00:00', rate }");
  for (const m of w.missions || []) if (m && m.clock != null && (typeof m.clock !== 'object' || Array.isArray(m.clock) || (m.clock.rate != null && !(m.clock.rate >= 0 && m.clock.rate <= 120)))) bad(`${m.id}: clock { rate, sky, fog }`);
  // (the world's film score, wagmi/audio/score.js: { cues: { name: { url, loop, loopStart, loopEnd, bar, vol } } }; none, silent as before)
  if (w.score != null) {
    const c = w.score && typeof w.score === 'object' && !Array.isArray(w.score) ? w.score.cues : null;
    if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.keys(c).length || Object.keys(c).length > 24) bad('score.cues: { name: { url } } (1 to 24 cues)');
    else for (const [k, v] of Object.entries(c)) {
      const o = typeof v === 'string' ? { url: v } : v;
      if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(k)) bad(`score cue ${k}: name`);
      else if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.url !== 'string' || !o.url) bad(`score cue ${k}: url`);
      else for (const f of ['loopStart', 'loopEnd', 'bar']) if (o[f] != null && !(typeof o[f] === 'number' && o[f] >= 0)) bad(`score cue ${k}: ${f}`);
      if (o && typeof o === 'object' && o.vol != null && !(typeof o.vol === 'number' && o.vol >= 0 && o.vol <= 2)) bad(`score cue ${k}: vol (0 to 2)`);
    }
  }
  // (the world's UI theme, wagmi/storyrun/theme.js: { theme: 'glass' }; none, Mog City's own look)
  if (w.ui != null && (typeof w.ui !== 'object' || Array.isArray(w.ui) || (w.ui.theme != null && !THEMES.includes(w.ui.theme)))) bad(`ui.theme: one of ${THEMES.join(', ')}`);
  // (the horse a world rides alongside its car: { name }, wagmi/game.js the two rides)
  if (w.horse != null && (typeof w.horse !== 'object' || Array.isArray(w.horse) || (w.horse.name != null && (typeof w.horse.name !== 'string' || w.horse.name.length > 24)))) bad('horse: { name } (24 characters at most)');
  for (const mt of w.hud?.meters || []) if (mt && mt.goal != null && !(typeof mt.goal === 'number' && mt.goal > 0)) bad(`hud meter ${mt.id}: goal`);
  // (the opening, before Mission 1: its shots are a cutscene's, plus a place card, a name card and the title)
  if (w.opening != null) {
    const o = w.opening;
    if (typeof o !== 'object' || Array.isArray(o)) bad('opening');
    else {
      if (!Array.isArray(o.shots) || !o.shots.length || o.shots.length > 24) bad('opening.shots');
      else for (const [i, s] of o.shots.entries()) {
        if (!s || typeof s !== 'object' || Array.isArray(s)) { bad(`opening.shots[${i}]`); continue; }
        if (s.card != null && (typeof s.card !== 'object' || typeof s.card.who !== 'string')) bad(`opening.shots[${i}].card`);
        if (s.where != null && (typeof s.where !== 'object' || typeof s.where.name !== 'string')) bad(`opening.shots[${i}].where`);
        if (s.dur != null && !(s.dur > 0 && s.dur <= 15)) bad(`opening.shots[${i}].dur`);
      }
      if (o.stage != null && (!Array.isArray(o.stage) || o.stage.length > 8 || o.stage.some((x) => !x || typeof x.who !== 'string'))) bad('opening.stage');
    }
  }
  // (the end credits, rolled after STORY COMPLETE and the title: its own lines, rules.js creditsRoll adds the cast, the
  // voices, the map's data and Ockams Inc.)
  if (w.credits != null && (typeof w.credits !== 'object' || Array.isArray(w.credits) || (w.credits.lines != null && (!Array.isArray(w.credits.lines) || w.credits.lines.length > 12
    || w.credits.lines.some((l) => typeof l !== 'string' || l.length > 160))))) bad('credits: { lines } (12 at most, 160 characters each)');
  // (its own cast credits, [{ name, role }], and its own voices lines, rules.js creditsRoll)
  if (w.credits && typeof w.credits === 'object' && w.credits.cast != null && (!Array.isArray(w.credits.cast) || w.credits.cast.length > 24
    || w.credits.cast.some((c) => !c || typeof c !== 'object' || typeof c.name !== 'string' || c.name.length > 40 || (c.role != null && (typeof c.role !== 'string' || c.role.length > 60)))))
    bad('credits.cast: [{ name, role }] (24 at most; a name 40 characters, a role 60)');
  if (w.credits && typeof w.credits === 'object' && w.credits.voices != null && (!Array.isArray(w.credits.voices) || w.credits.voices.length > 4
    || w.credits.voices.some((l) => typeof l !== 'string' || l.length > 200))) bad('credits.voices: [lines] (4 at most, 200 characters each)');
  // (how its people are lit and framed, charlight.js: 'cinematic' a lighting rig of their own (a key at eye level, a
  // fill, a rim) and a portrait lens on its calls; none, as Mog City lights everyone)
  if (w.look != null && !PEOPLE_LOOKS.includes(w.look)) bad(`look: one of ${PEOPLE_LOOKS.join(', ')}`);
  // (its calls: { ringOut: 'answer' } a ring that runs out is answered (runner.js ringOf), 'decline' as by default;
  // style 'fold': its calls on a foldable phone (fold.js), 'card' the caller card and car screen as by default)
  if (w.calls != null && (typeof w.calls !== 'object' || Array.isArray(w.calls) || (w.calls.ringOut != null && !['answer', 'decline'].includes(w.calls.ringOut)) || (w.calls.style != null && !['card', 'fold'].includes(w.calls.style))))
    bad("calls: { ringOut: 'answer' | 'decline', style: 'card' | 'fold' }");
  // (a mission's medals, rules.js medalOf: { gold | silver | bronze: { secs, damage } })
  for (const m of w.missions || []) {
    const md = m && m.medals;
    if (md == null) continue;
    if (typeof md !== 'object' || Array.isArray(md) || Object.keys(md).some((k) => !['gold', 'silver', 'bronze'].includes(k))
      || Object.values(md).some((t) => !t || typeof t !== 'object' || !(t.secs > 0 && t.secs <= 7200) || (t.damage != null && !(t.damage >= 0 && t.damage <= 1000)))) bad(`${m.id}: medals`);
  }
  // (the coda, after the credits: an opening's shape, index.js plays it with runner.opening)
  if (w.coda != null && (typeof w.coda !== 'object' || Array.isArray(w.coda) || !Array.isArray(w.coda.shots) || !w.coda.shots.length || w.coda.shots.length > 24
    || w.coda.shots.some((s) => !s || typeof s !== 'object' || (s.dur != null && !(s.dur > 0 && s.dur <= 15))))) bad('coda');
  // (what the city wears: closed words only, dressing.js reads nothing else)
  if (w.dressing != null) {
    const d = w.dressing;
    if (typeof d !== 'object' || Array.isArray(d)) bad('dressing');
    else {
      for (const k of ['time', 'season', 'weather']) if (d[k] != null && (typeof d[k] !== 'string' || !/^[a-z-]{1,24}$/.test(d[k]))) bad(`dressing.${k}`);
      if (d.nightWeather != null && !WEATHERS.includes(d.nightWeather)) bad(`dressing.nightWeather (one of ${WEATHERS.join(', ')})`);
      if (d.blackout != null && !BLACKOUTS.includes(d.blackout)) bad('dressing.blackout');
      if (d.apocalypse != null && d.apocalypse !== false && (!APOCALYPSE.includes(d.apocalypse) || w.city !== 'sf')) bad('dressing.apocalypse: San Francisco only (true, dusk, day or night)');
      if (d.holiday != null && (!Array.isArray(d.holiday) || d.holiday.some((h) => typeof h !== 'string' || !/^[a-z-]{1,24}$/.test(h)))) bad('dressing.holiday');
    }
  }
  // (a ranch dressed at one of its places, ranch.js: up to two; a place alias's `ranch` mark one of the ranch's)
  for (const e of ranchErrors(w)) bad(e);
  if (w.car != null && !(typeof w.car === 'string' ? STOCK.has(w.car) : w.car && (typeof w.car.sheet === 'object' || MODEL_CARS.has(w.car.model)))) bad('car');
  // (a stock car's paint, carPaint: '#76B900', any world whose car is a stock one (car: 'roadster'): Mog City's roadster
  // built in that colour, paint only (wagmi/game.js); a sheet or model car has its own paint, so it is refused there)
  if (w.carPaint != null && (!COLOUR.test(w.carPaint) || typeof w.car !== 'string')) bad('carPaint');
  // (a Mog City model as the hero's car: { model: 'mogcity/gt', paint?, plate?, label?, body? }, wagmi/storyrun/gt.js;
  // it wears the downloaded body, wagmi/storyrun/vantor.js; body: 'built' the one built in code, gt.js. 'mogcity/wedge': the
  // Tensore, the lime wedge with scissor doors, wagmi/storyrun/wedge.js, on the same handling. 'mogcity/gwagon': the
  // Kastell, the black luxury off-roader, wagmi/storyrun/gwagon.js, on an SUV's handling)
  if (w.car && typeof w.car === 'object' && MODEL_CARS.has(w.car.model)) {
    if (w.car.paint != null && !COLOUR.test(w.car.paint)) bad('car.paint');
    if (w.car.plate != null && (typeof w.car.plate !== 'string' || !/^[A-Z0-9 ]{0,8}$/.test(w.car.plate))) bad('car.plate');
    if (w.car.label != null && (typeof w.car.label !== 'string' || w.car.label.length > 32)) bad('car.label');
    if (w.car.body != null && w.car.body !== 'ext' && w.car.body !== 'built') bad('car.body');
  }
  return errs;
}

// the forged hero's clips: Dan's, with the body's own clips that Dan lacks; but a body's own seated clips (sit, sitTalk:
// HERO_OWN) are its own, upright for its proportions (Jensen Heist's hand-built bodies), where Dan's leaned a longer head
// forward of the chair's line. A body without them sits on Dan's, as before; Dan himself never comes here. (Idempotent:
// the loaded GLTF is cached, glb.js, so a second call, or the cast's double of the hero on the same file, finds the same)
// A body may also name more of its clips as its own in its GLB (asset extras heroOwn: ['walk', 'talk', 'cheer'], Jensen
// Heist's Jensen: his own walk, keynote talk and celebration, retargeted from CC0 clips): those win over Dan's too. A body
// that names none is as before (its other clips under Dan's: older hand-built bodies carry clips that decode laid flat)
export const HERO_OWN = new Set(['sit', 'sitTalk']);
export function heroOwnOf(gltf) {
  const l = gltf?.asset?.extras?.heroOwn;
  return Array.isArray(l) ? l.filter((n) => typeof n === 'string' && /^[A-Za-z][\w-]{0,31}$/.test(n)).slice(0, 16) : [];
}
export function heroClips(danClips, own, marked = []) {
  const ownNames = new Set([...HERO_OWN, ...(marked || [])]);
  const mine = new Map(); for (const c of own || []) if (ownNames.has(c.name) && !mine.has(c.name)) mine.set(c.name, c);
  const names = new Set(danClips.map((c) => c.name));
  return [...danClips.map((c) => mine.get(c.name) || c), ...(own || []).filter((c) => !names.has(c.name))];
}

// a forged body on Dan's clips: the hand-built cast (John, Milo, Pell, the old boss, the young hero) carry an extra node
// between each shoulder and upper arm, armhang_L / _R (not one of the skin's joints), turned 13 degrees in at rest.
// Dan's rig has none, so no clip of his moves it and it stayed at that turn under every clip: on top of Dan's upper-arm
// turn (made for an upper arm hung straight off the shoulder) it swung each arm in and forward, the hands in front of the
// belly and the arms inside the jacket (the owner: "i can't see John's arms", from behind square shoulders and nothing
// hanging). Levelled, the upper arm hangs off the shoulder as Dan's does and the clips put the arms where they put his.
export function unhang(root) {
  root?.traverse?.((o) => { if (/^armhang_[LR]$/.test(o.name)) o.quaternion.identity(); });
}

// Phone bodies (phone-ready story worlds): a world may give a person a lighter copy of their body (cast[name].glbPhone,
// GameMog's phone copy: textures at most 1,024 px, clothes and shoes simplified, the face as it is). It is drawn in place
// of glb on a phone: the graphics pick's rule (js/gfx-auto.js isPhone: a coarse primary pointer and a screen no wider
// than 500 CSS px either way up, or touch with no mouse at all) on the phone or low tier (window.NYC.quality, when it is
// picked; a phone is picked onto one of them unless its player chose Medium or High). ?bodies=phone|full forces either.
// A person without one is drawn with glb, as before.
export function phoneBodies(Q = q, g = globalThis) {
  const force = Q.get('bodies'); if (force === 'phone') return true; if (force === 'full') return false;
  const mm = (x) => { try { return !!g.matchMedia?.(x).matches; } catch { return false; } };
  const short = Math.min(g.screen?.width || Infinity, g.screen?.height || Infinity);
  if (!(mm('(pointer: coarse)') && (short <= 500 || !mm('(any-pointer: fine)')))) return false;
  const tier = g.window?.NYC?.quality?.tier;
  return tier == null || tier === 'phone' || tier === 'low';
}
// (the world's people on their phone copies: glb becomes glbPhone, so every part that draws them, cast.js and the
// hero's body here, loads the phone copy; the desktop body is kept as glbFull)
export function usePhoneBodies(def) {
  let n = 0;
  for (const c of Object.values(def?.cast || {})) if (c && typeof c.glbPhone === 'string' && typeof c.glb === 'string') { c.glbFull = c.glb; c.glb = c.glbPhone; n++; }
  for (const c of Object.values(def?.cast || {})) for (const v of Object.values(c?.byMission || {})) if (v && typeof v.glbPhone === 'string' && typeof v.glb === 'string') { v.glbFull = v.glb; v.glb = v.glbPhone; }
  // (a set's background people marked `phone: false` (Hotel Week's M08 party: 6 of its 13 extras on a phone) are not stood
  // on a phone: dropped from every step's set, its `during` and a ritual's beats too, before anything prewarms or fetches
  // their bodies)
  const drop = (st, d = 0) => {
    if (!st || typeof st !== 'object' || d > 4) return;
    const S = st.set; if (S && Array.isArray(S.people) && S.people.some((p) => p && p.phone === false)) S.people = S.people.filter((p) => !(p && p.phone === false));
    for (const x of Array.isArray(st.during) ? st.during : []) drop(x, d + 1);
    if (st.beats && typeof st.beats === 'object') for (const b of Object.values(st.beats)) for (const x of [].concat(b || [])) drop(x, d + 1);
  };
  for (const m of def?.missions || []) for (const st of m?.steps || []) drop(st);
  return n;
}

// a world's key art (def.titleArt { land, port, fold, accent, kick, fx }: a still per screen shape, beside the world): their
// addresses as its other files' are allowed (allow.js assetUrl), or null; title.js puts them under the title
export function titleArtOf(def, url) {
  const a = def?.titleArt;
  if (!a || typeof a !== 'object') return null;
  const at = (p) => (typeof p === 'string' && /\.(webp|avif|jpe?g|png)$/i.test(p) ? assetUrl(p, url) : null);
  const land = at(a.land);
  return land ? { land, port: at(a.port) || land, fold: at(a.fold) || at(a.port) || land } : null;
}

export async function load() {
  watch();
  const raw = q.get('pack');
  const out = { ok: false, why: null, url: null, hash: null, id: null, title: null, def: null };
  const url = packUrl(raw, location, hostOf(q.get('host')));
  if (!url) { out.why = 'address not allowed'; hostError('load', 'the world did not load: its address is not allowed'); plainTitle(); return out; }
  out.url = url; setPackAt(url);
  try {
    const bytes = await getBytes(url);
    const h = await sha256(bytes), want = packHash(url);
    if (want && h !== want) throw new Error('its bytes do not match its name');
    const def = JSON.parse(new TextDecoder().decode(bytes));
    try { globalThis.mcLoad?.set('pack', 1); } catch {}
    // (its name on the loading screen now, while its town loads behind it: title.js loaderTitle)
    if (def && typeof def.title === 'string' && !isOwn({ def, url })) loaderTitle(def);
    // (a hometown world is checked against the town the page loaded: index.html's NYC.townReady, the bundle fetched)
    if (def && def.city === 'hometown' && globalThis.window?.NYC?.townReady) await globalThis.window.NYC.townReady;
    const errs = check(def);
    if (errs.length) throw new Error('refused: ' + errs.slice(0, 4).join('; '));
    Object.assign(out, { ok: true, hash: h, id: def.id, title: def.title, def, hour: storyHour(def) });
    // (its people's look, before any of them is built: charlight.js charLook)
    if (PEOPLE_LOOKS.includes(def.look) && globalThis.window?.NYC) globalThis.window.NYC.charLook = def.look;
  } catch (err) { out.why = String(err.message || err); }
  if (!out.ok) { console.warn('[storyrun] world refused:', out.why); hostError('load', `the world did not load: ${out.why}`); plainTitle(); try { globalThis.window?.mcTitleMusic?.stop(1.5); } catch {} return out; }
  if (phoneBodies()) out.phoneBodies = usePhoneBodies(out.def);
  applyTheme(out.def);
  out.titleArt = titleArtOf(out.def, url);
  showTitle(out.def, null, isOwn(out), out.titleArt);
  // (its title song, def.titleMusic: index.html's mcTitleMusic, armed for the first gesture if the page's first script
  // has not already; a song of the game's own Mog Music by name, or a file beside the world)
  try { globalThis.window?.mcTitleMusic?.set(out.def.titleMusic, url); } catch {}
  const W = out, def = W.def;
  W.asset = (p) => (typeof p === 'string' && /^assets\/[\w/.-]+$/.test(p) && !p.includes('..') ? p : assetUrl(p, url));
  // (the cast by display name; the hero's)
  W.castOf = (name) => { const c = name && Object.prototype.hasOwnProperty.call(def.cast, name) ? def.cast[name] : null;
    // (hwsr characters: a person dressed for one mission, `byMission: { M10: { glb, glbPhone, cloth, wear, ... } }` over
    // their own entry while that mission runs: Ruiz out of uniform in M10, Mercer off duty at the reception)
    const v = c && c.byMission && W.mission?.id ? c.byMission[W.mission.id] : null; return v ? { ...c, ...v, variant: W.mission.id } : c; };
  W.heroName = def.hero || null;
  const hero = W.castOf(W.heroName);
  // the hero's body: a registry Dan is Dan's own file; a forged hero is their GLB, with Dan's clips on it (one rig)
  W.heroGlb = hero && !hero.model && hero.glb ? W.asset(hero.glb) : null;
  // (onBody(dan, g) -> Dan's clips put on this body's rest (wagmi/retarget.js, from game.js); without it, as they are)
  // (Hotel Week round 3, the phone's download: a forged hero draws none of Dan's mesh or textures, only his clips go on
  // the body, so it loads the clips-only pack (assets/anim/dan-clips.glb, tools/clips-pack.mjs: his skeleton and every
  // clip, 1.96 MB against 3.67); Dan's whole file only for a registry Dan, or if the forged body fails)
  W.heroGLTF = async (loadGLB, onBody = null) => {
    if (!W.heroGlb) return loadGLB('assets/characters/dan.glb');
    const dan = await loadGLB(DAN_CLIPS).catch(() => loadGLB('assets/characters/dan.glb'));
    try {
      const g = await loadGLB(W.heroGlb);
      // (s2q2: the hero's own arm hang, his cast entry's `hang`, read by retarget.js danOn off the GLTF)
      if (hero.hang && typeof hero.hang === 'object') g.userData.hwHang = hero.hang;
      if (hero.poseFix && typeof hero.poseFix === 'object') g.userData.hwPoseFix = hero.poseFix;
      g.animations = heroClips(onBody ? onBody(dan, g) : dan.animations, g.animations, heroOwnOf(g));
      // (the skin under the clothes not drawn, as the cast's: wardrobe.js coverSkin)
      try { g.scene.updateMatrixWorld(true); const Wd = await importRetry(() => import('./wardrobe.js')); Wd.coverSkin(g.scene); Wd.coverCloth?.(g.scene); if (hero.brows) Wd.tintBrows(g.scene, hero.brows); if (hero.hair) Wd.tintHair?.(g.scene, hero.hair); } catch (err) { console.warn('[storyrun] hero cover', err); }
      // (their surfaces finished as the cast's are: polish.js)
      try { (await importRetry(() => import('./polish.js'))).polishBody(g.scene); } catch (err) { console.warn('[storyrun] hero polish', err); }
      // (their glasses, when the world gives them: eyewear.js)
      try { const E = await importRetry(() => import('./eyewear.js')), e = E.eyewearOf(hero); if (e) E.wearGlasses(g.scene, e); } catch (err) { console.warn('[storyrun] hero glasses', err); }
      unhang(g.scene);
      return g;
    } catch (err) { console.warn('[storyrun] hero body', err); return loadGLB('assets/characters/dan.glb'); }
  };
  // the player's car: a vehicle sheet (wagmi/storyrun/vehicles) or a stock one (the roadster is Dan's own)
  W.sheetCar = def.car && typeof def.car === 'object' && def.car.sheet ? def.car.sheet : null;
  W.stockCar = typeof def.car === 'string' ? def.car : null;
  // (its paint, when the world gives one: carPaint, a stock car's only)
  W.stockPaint = W.stockCar && typeof def.carPaint === 'string' && COLOUR.test(def.carPaint) ? def.carPaint : null;
  // (or one of Mog City's own models: the Vantor GT, built by wagmi/storyrun/gt.js with the roadster's handling)
  W.modelCar = def.car && typeof def.car === 'object' && MODEL_CARS.has(def.car.model) ? def.car : null;
  // (trailhand and vandal are their sheets: none in this repo yet, so Dan's roadster stands in for them)
  // (the car the creator picked on GameMog's Create, by its generic name: wagmi/fleet-picks.js; in a town wagmi/game.js
  // builds the hero's car as the fleet's realistic model of that name. An unknown name is no pick: today's car)
  W.fleetCar = fleetPickOf(def.fleetCar) ? def.fleetCar : null;
  // (a horse alongside the car: a world that rides one as well as driving, its mount and ride steps; wagmi/game.js)
  W.horseAlong = horseAlongOf(def);
  return W;
}
