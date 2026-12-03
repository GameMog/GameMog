/**
 * Hometown (Build Spec v1): the Story Kit builder grounded in a town's CityPackage, the town lock on Mogs, and the
 * real-place safety rules. Part of `npm run check`; alone:
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-hometown-check.ts
 *
 * No model call: the builder's replies are fixtures (storykit/hometown/fixtures/*.reply.json, a stand-in model's two
 * blocks), checked by the same pass the build loop would run (lib/storykit-hometown.ts checkHometownReply). Checked:
 * the packages (an Okemah-like fixture town and San Francisco's place library through its adapter), the builder's
 * context (homes never offered, businesses by descriptor, sensitive places marked, the rules), both fixture stories
 * passing with every place they name in the town, the gate's rule 16 (no table, a table for another city, a pin that is
 * not the package's), the Mog lock (place, compiler version and tile set, each refused when moved, and a recompiled
 * package refused for a pinned Mog), and each safety rule refusing what it is meant to (and letting by what it is not).
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gatePack, toRunnerPack, type PackV2 } from '../storykit/pack/gate.ts';
import { PLACES, HOTEL_WEEK_SF, foreignIn } from '../storykit/pack/cities.ts';
import { places as sfLibrary } from '../storykit/cities/sf/city.js';
import { packageProblems, hometownBase, cityLock, tileSetHash, type CityPackage } from '../storykit/hometown/city-package.ts';
import { classify, displayName, withheldNames, SENSITIVE_KINDS, violenceIn } from '../storykit/hometown/safety.ts';
import { gateHometown, cityTableOf, storyPlan, violentMissions, unknownPlaces } from '../storykit/hometown/hometown-gate.ts';
import { sfCityPackage, SF_PLACE_ID } from '../storykit/hometown/sf-package.ts';
import { hometownPlaceList, hometownSystem, hometownTurn, checkHometownReply, REAL_PLACE_RULES } from '../lib/storykit-hometown.ts';
import { storykitSystem, placeList, pacingProblems, CINEMATIC } from '../lib/storykit-build.ts';
import { voicePlanOf } from '../storykit/pack/runner.ts';

type Ok = (name: string, cond: boolean, detail?: string) => void;
const R = (p: string) => JSON.parse(readFileSync(`storykit/hometown/fixtures/${p}`, 'utf8'));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const reply = (r: { meta: unknown; pack: unknown }) => '```json\n' + JSON.stringify(r.meta) + '\n```\n\n```json\n' + JSON.stringify(r.pack) + '\n```';
const show = (xs: string[]) => xs.slice(0, 3).join(' | ').slice(0, 400);

export function runHometownChecks(ok: Ok) {
  console.log('\nHometown: the builder reads the town, the town lock, real-place safety (storykit/hometown)');
  const OK: CityPackage = R('okemah.citypackage.json'), SF = sfCityPackage();

  // ── the packages ──
  ok('the Okemah fixture is a readable city package', packageProblems(OK).length === 0, show(packageProblems(OK)));
  ok('San Francisco\'s adapter builds a readable city package', packageProblems(SF).length === 0, show(packageProblems(SF)));
  const sfKeys = SF.places.map((p) => p.id).sort().join();
  // (Hotel Week's own places, HOTEL_WEEK_SF, are Mog City's San Francisco's, not the storykit-1 module's: left out here)
  ok('SF\'s package offers exactly the keys of the gate\'s San Francisco list (arrivals and the place library)', sfKeys === Object.keys(PLACES.sf).filter((k) => !(k in HOTEL_WEEK_SF)).sort().join(), `${SF.places.length} places`);
  const lib = sfLibrary() as Record<string, { x: number; z: number; foot?: boolean }>;
  ok('SF\'s library places keep city.js\'s coordinates and walk-only marks', Object.entries(lib).every(([k, p]) => { const q = SF.places.find((x) => x.id === k)!; return q.x === p.x && q.z === p.z && !!q.foot === !!p.foot; }));
  ok('SF\'s package has districts, landmarks in the core, arrivals and roads', SF.districts.length >= 10 && SF.landmarks.length > 100 && SF.spawnPoints.length === 14 && SF.roadsSummary.streets > 100);
  ok('SF\'s tile set hash is the city data files\' (64 hex, stable)', /^[0-9a-f]{64}$/.test(SF.tileSet.hash) && SF.tileSet.count > 2 && SF.placeId === SF_PLACE_ID);
  ok('the tile set hash ignores order and changes with any tile', tileSetHash([{ id: 'a', sha256: '1' }, { id: 'b', sha256: '2' }]) === tileSetHash([{ id: 'b', sha256: '2' }, { id: 'a', sha256: '1' }]) && tileSetHash([{ id: 'a', sha256: '1' }]) !== tileSetHash([{ id: 'a', sha256: '3' }]));
  ok('a broken package is refused, each problem named', packageProblems({ ...OK, placeId: 'Okemah!', tileSet: { hash: 'x', count: 0 }, places: [OK.places[0], OK.places[0]] }).length >= 3);

  // ── the reviewed kind list and the classifier ──
  const C = (kind: string, name = 'X', tags: string[] = []) => classify({ kind, name, tags });
  ok('the reviewed list covers every rule\'s kind (school, childcare, health, worship, police, fire, memorial, shelter)', ['school', 'kindergarten', 'hospital', 'clinic', 'place_of_worship', 'police', 'fire_station', 'memorial', 'grave_yard', 'social_facility'].every((k) => SENSITIVE_KINDS[k]));
  ok('OSM kinds, Overture categories and names each make a place sensitive', C('hospital').sensitive === 'health' && C('yes', 'X', ['overture=elementary_school']).sensitive === 'school' && C('yes', "Saint Mark's Lutheran Church").sensitive === 'worship' && C('yes', 'Tenderloin Police Station').sensitive === 'police' && C('yes', 'Next Door Shelter').sensitive === 'shelter');
  ok('a home is a home (by kind, by name, or tagged private), a business by kind or brand', C('house').residence && C('apartments').residence && C('yes', "Fire Chief's Residence").residence && C('yes', 'X', ['private']).residence && C('fast_food').business && C('yes', 'X', ['brand=Somebrand']).business && !C('park').business);
  ok('a public place keeps its name; a business goes by a descriptor; a home is never offered', displayName(OK.places.find((p) => p.id === 'water-tower')!) === 'the water tower' && displayName(OK.places.find((p) => p.id === 'prairie-rose')!) === 'the diner on Broadway' && displayName(OK.places.find((p) => p.id === 'hollow-creek-house')!) === null);
  const held = withheldNames(OK).map((w) => w.name);
  ok('the withheld names: the town\'s businesses, brands, homes and memorials, and the national chains', ['Prairie Rose Diner', 'BurgerBarn', 'Crossroads Fuel', 'Thunderbird Motel', 'the Hollow Creek house', 'Veterans Memorial', 'Walmart'].every((n) => held.includes(n)) && !held.includes('the salvage yard') && !held.includes('the water tower'), held.join(', ').slice(0, 300));

  // ── the builder's context ──
  const list = hometownPlaceList(OK);
  ok('the builder reads every public place of the town by its key', OK.places.filter((p) => !classify(p).residence).every((p) => list.includes(`@${p.id}:`)));
  ok('the builder never reads a home (its key or its name)', !list.includes('hollow-creek-house') && !list.includes('Hollow Creek'));
  ok('the builder never reads a business\'s real name, only its descriptor', !/Prairie Rose|BurgerBarn|Crossroads Fuel|Thunderbird|Feed & Seed/.test(list) && list.includes('the diner on Broadway') && list.includes('the gas station on Highway 62'));
  ok('the builder reads which places are sensitive, the districts, arrivals, roads and the rules', /@high-school: Okemah High School \([^)]*\*\*sensitive\*\*/.test(list) && list.includes('the East Side') && list.includes('Arrivals') && list.includes('Highway 62') && list.includes(REAL_PLACE_RULES));
  const sys = hometownSystem(OK);
  ok('the system prompt carries the town, not New York\'s place list', sys.includes(list) && sys.includes('playing Okemah, Oklahoma') && !sys.includes("Mog City's place list (base.city \"ny\""));
  ok('the New York system prompt is unchanged by the place-list parameter', storykitSystem('ny') === storykitSystem('ny', placeList('ny')));
  ok('a Create\'s turn pins the town\'s base exactly', hometownTurn('a mechanic comes home', OK).includes(JSON.stringify(hometownBase(OK))));
  ok('SF\'s builder list is the gate\'s SF keys (the same path as a town)', Object.keys(PLACES.sf).filter((k) => !(k in HOTEL_WEEK_SF)).every((k) => hometownPlaceList(SF).includes(`@${k}:`)));

  // ── the fixture stories (the stand-in model's replies) ──
  const okReply = R('okemah.reply.json'), sfReply = R('sf.reply.json');
  const okPass = checkHometownReply(reply(okReply), { pkg: OK, id: 'sk-okemah1' });
  ok('an Okemah story (6 missions, a fight, a chase) passes the builder\'s pass in the town', okPass.problems.length === 0 && !!okPass.pack, show(okPass.problems));
  const sfPass = checkHometownReply(reply(sfReply), { pkg: SF, id: 'sk-sf00001' });
  ok('a San Francisco story passes the same pass on SF\'s package (its base written by the platform)', sfPass.problems.length === 0 && JSON.stringify(sfPass.pack?.base) === JSON.stringify(hometownBase(SF)), show(sfPass.problems));
  for (const [n, p, pkg] of [['Okemah', okPass.pack, OK], ['SF', sfPass.pack, SF]] as const) {
    ok(`the ${n} story names only places that exist in its town`, !!p && storyPlan(p).length > 10 && unknownPlaces(p, pkg).length === 0, p ? unknownPlaces(p, pkg).join(', ') : 'no pack');
    ok(`the ${n} story's fights and chases target no sensitive place`, !!p && storyPlan(p).filter((r) => r.role === 'target').every((r) => !classify(pkg.places.find((x) => x.id === (p.places?.[r.key]?.['@'] ?? r.key))!).sensitive));
  }
  // ── the hero: the story's own, as in New York and San Francisco; Dan only when the creator chose to play as Dan ──
  const heroOf = (r: { pack: PackV2 }) => r.pack.cast.find((c: PackV2) => c.id === r.pack.hero);
  ok('the Okemah story\'s hero is its own forged person (a sheet, Wade), not a model', !!heroOf(okReply)?.sheet && !heroOf(okReply)?.model && /Wade/.test(heroOf(okReply)?.sheet?.name ?? ''));
  const lookPass = checkHometownReply(reply(okReply), { pkg: OK, id: 'sk-okemah4', hero: { look: 'late twenties, stubble, a dark jacket' } });
  ok('given the creator\'s look, the forged hero passes in a town', lookPass.problems.length === 0, show(lookPass.problems));
  const asDanRefused = checkHometownReply(reply(okReply), { pkg: OK, id: 'sk-okemah5', hero: { model: 'dan' } });
  ok('"Play as Dan" in a town holds the hero to the shipped Dan (a forged hero is sent back)', asDanRefused.problems.some((p) => /plays this story as Dan/.test(p)), show(asDanRefused.problems));
  const danReply = clone(okReply); { const h = heroOf(danReply); delete h.sheet; delete h.anchor; delete h.voice; h.model = 'mogcity/dan'; }
  const danUnasked = checkHometownReply(reply(danReply), { pkg: OK, id: 'sk-okemah6' });
  ok('not played as Dan, a town\'s hero that is Mog City\'s Dan is sent back (the engine would draw Dan)', danUnasked.problems.some((p) => /not a "mogcity\/\.\.\." model/.test(p)), show(danUnasked.problems));
  const danAsked = checkHometownReply(reply(danReply), { pkg: OK, id: 'sk-okemah7', hero: { model: 'dan' } });
  ok('played as Dan, the same Dan hero is not sent back for being Dan', !danAsked.problems.some((p) => /mogcity\/\.\.\.|plays this story as Dan/.test(p)), show(danAsked.problems));
  ok('a town Create\'s turn asks for the story\'s own hero, and not when played as Dan', /never Mog City's Dan/.test(hometownTurn('a mechanic comes home', OK)) && !/never Mog City's Dan/.test(hometownTurn('a mechanic comes home', OK, undefined, { model: 'dan' })));
  ok('violent missions are the ones with a fight or a chase', [...violentMissions(okReply.pack)].sort().join() === 'M3,M4,M6');
  ok('a mission with no violence may visit a sensitive place (M2 to the clinic)', storyPlan(okReply.pack).some((r) => r.mission === 'M2' && r.key === 'county-clinic'));

  // ── rule 16: the gate's town ──
  const okPack: PackV2 = okPass.pack!;
  ok('a hometown pack gated without its package is refused', !gatePack(okPack).ok && gatePack(okPack).problems.some((p) => /gated with its town's city package/.test(p)));
  const ny = clone(JSON.parse(readFileSync('storykit/pack/fixtures/good-ny.json', 'utf8')));
  ok('a package given for a New York pack is refused', gatePack(ny, { city: cityTableOf(OK) }).problems.some((p) => /city package is for a hometown/.test(p)));
  ok('a New York pack never pins a town', gatePack({ ...clone(ny), base: { ...ny.base, hometown: cityLock(OK) } }).problems.some((p) => /only a hometown world/.test(p)));
  ok('a hometown pack pinning another town than its package is refused', gateHometown({ ...clone(okPack), base: { ...okPack.base, hometown: { ...okPack.base.hometown, place: 'us-ok-boley' } } }, OK).problems.some((p) => /base\.hometown\.place/.test(p)));
  ok('New York\'s own foreign-city rule is as before', foreignIn('Meet me in Chicago', 'ny').length === 1 && foreignIn('Back to Manhattan', 'ny').length === 0);
  // (2 Dec, Home Court in Fayetteville: "the Frisco Trail lot" is the town's own trail, never San Francisco)
  const fay = ['Fayetteville'];
  ok('a hometown\'s own street or place named like another city is not foreign ("the Frisco Trail lot", "Dallas St")',
    !foreignIn('the Frisco Trail lot', 'hometown', fay).length && !foreignIn('Dallas St at Boston Ave', 'hometown', fay).length && !foreignIn('Frisco', 'hometown', fay, ['Frisco Trail']).length);
  ok('a hometown story that names another city outright still names it ("back to Frisco", "a run to Chicago")', foreignIn('back to Frisco tonight', 'hometown', fay)[0]?.city === 'San Francisco' && foreignIn('a run to Chicago', 'hometown', fay)[0]?.city === 'Chicago');
  ok('New York keeps Chicago\'s streets foreign ("Wacker Drive")', foreignIn('Wacker Drive', 'ny')[0]?.city === 'Chicago');
  // (2 Dec, the admin freeze: the town's place names are gone through only for a word the text itself names, never for
  // every word of every text. Counted, not timed, so a busy machine cannot fail it)
  let listed = 0;
  const townNames = new Proxy(['Frisco Trail', 'College Ave'], { get: (t, k, r) => { if (k === 'some' || k === 'filter') listed++; return Reflect.get(t, k, r); } });
  const clean = foreignIn('Meet me at the diner before the game.', 'hometown', fay, townNames), afterClean = listed;
  const named = foreignIn('the lot by Frisco tonight', 'hometown', fay, townNames);
  ok('a text that names no other city never goes through the town\'s place names; one that names a word goes through them once',
    !clean.length && afterClean === 0 && !named.length && listed === 1, `gone through ${afterClean} then ${listed} times`);
  const labelled = clone(okPack); (labelled.acts[0].missions[0] as { title: string }).title = 'Back to Chicago';
  const lv = gateHometown(labelled, OK);
  ok('a hometown label naming another city is a warning, never a refusal (a build never fails on it)', !lv.problems.some((p) => /names Chicago/.test(p)) && lv.warnings.some((w) => /names Chicago .*a hometown label/.test(w)), show(lv.problems));

  // ── ranches (Mog City wagmi/storyrun/ranch.js): a hometown's, at one of the pack's places, its marks by alias ──
  const ranched = (f: (p: PackV2) => void = () => {}) => { const p = clone(okPack); p.places = { ...p.places, 'hollis-ranch': { '@': 'feed-store', name: 'the Hollis Ranch' }, 'hollis-barn': { '@': 'feed-store', ranch: 'barn', name: 'the barn' } }; p.ranches = [{ place: 'hollis-ranch', sign: 'Hollis Ranch', brand: 'H', cattle: 8, horses: 2 }]; f(p); return p; };
  const rOk = gateHometown(ranched(), OK);
  ok('a ranch at one of the pack\'s places, its barn by a ranch mark, passes in a town', rOk.ok, show(rOk.problems));
  const rw = rOk.pack ? toRunnerPack(rOk.pack, { townName: 'Okemah, Oklahoma' }) as PackV2 : null;
  ok('the runner world names the ranch by its place (at), with its sign, brand and herds; the mark alias as written', !!rw && JSON.stringify(rw.ranches) === JSON.stringify([{ at: 'hollis-ranch', sign: 'Hollis Ranch', brand: 'H', cattle: 8, horses: 2 }]) && rw.places['hollis-barn'].ranch === 'barn', JSON.stringify(rw?.ranches));
  ok('a story with no ranch has none in its runner world', !('ranches' in (toRunnerPack(okPack, { townName: 'Okemah, Oklahoma' }) as PackV2)));
  const rBad = (f: (p: PackV2) => void, re: RegExp) => { const r = gateHometown(ranched(f), OK); return !r.ok && r.problems.some((x) => re.test(x)); };
  ok('a ranch at a place the pack has not got is refused', rBad((p) => { p.ranches[0].place = 'nowhere'; }, /ranches\[0\]\.place/));
  ok('a ranch mark with no ranch at its town place is refused', rBad((p) => { p.places['hollis-barn']['@'] = 'depot'; }, /places\.hollis-barn\.ranch/));
  ok('a ranch mark that is not one of the ranch\'s marks is refused', rBad((p) => { p.places['hollis-barn'].ranch = 'kitchen'; }, /ranch/));
  ok('two ranches at one town place, or three ranches, are refused', rBad((p) => { p.places['other'] = { '@': 'feed-store', name: 'the other ranch' }; p.ranches.push({ place: 'other' }); }, /two ranches/) && !gateHometown(ranched((p) => { p.ranches = [1, 2, 3].map(() => ({ place: 'hollis-ranch' })); }), OK).ok);
  ok('a New York story asking for a ranch is refused (no open land)', gatePack({ ...clone(ny), places: { ...(ny.places || {}), r: { '@': Object.keys(PLACES.ny)[0], name: 'the ranch' } }, ranches: [{ place: 'r' }] }).problems.some((p) => /ranches: a ranch is dressed on a hometown/.test(p)));

  // ── the Mog lock: the town stays, the game, people and missions change ──
  const mog = (f: (p: PackV2) => void) => { const p = clone(okPack); p.id = 'sk-okemog1'; p.parent = okPack.id; p.title = 'Harvest Moon'; f(p); return p; };
  const good = gateHometown(mog((p) => { p.acts[0].missions[0].stakes = 'Somebody moved the ledger.'; }), OK, { parent: okPack });
  ok('a Mog of a hometown world keeping its town passes', good.ok, show(good.problems));
  ok('the Okemah package is on the national grid: its lock is v2 and pins the frame (origin, k0, gamma0, yOffset, waterLevel)', OK.grid === 'hg1' && cityLock(OK).formatVersion === 2 && cityLock(OK).origin?.c0 === 5806 && cityLock(OK).gamma0 === -0.190411 && cityLock(OK).compiler === OK.buildId);
  ok('the tile set hash is the tile service\'s and the compiler\'s (sorted "id sha256\\n" lines)', tileSetHash([{ id: 'hg1-conus/0/1/2', sha256: 'ab' }]) === createHash('sha256').update('hg1-conus/0/1/2 ab\n').digest('hex'));
  ok('a package whose frame is broken is refused (domain, build id, origin)', packageProblems({ ...OK, domain: 'mars', buildId: 'htc-x', origin: { c0: -1, r0: 2 } }).length >= 3);
  for (const k of ['place', 'compiler', 'tiles', 'origin', 'k0', 'gamma0', 'yOffset', 'waterLevel', 'domain'] as const) {
    const moved = gateHometown(mog((p) => { const h = p.base.hometown as Record<string, unknown>; h[k] = k === 'tiles' ? 'f'.repeat(64) : k === 'compiler' ? 'htc-0.2.0' : k === 'place' ? 'us-ok-boley' : k === 'origin' ? { c0: 5807, r0: 8582 } : k === 'domain' ? 'ak' : (h[k] as number) + (k === 'k0' ? 0.001 : 1); }), OK, { parent: okPack });
    ok(`a Mog that moves the town's ${k} is refused (the town is locked)`, !moved.ok && moved.problems.some((p) => new RegExp(`base\\.hometown\\.${k}: a Mog keeps its parent's town exactly`).test(p)), show(moved.problems));
  }
  const recompiled = { ...clone(OK), compilerVersion: 'htc-0.2.0', tileSet: { hash: 'a'.repeat(64), count: 24 } };
  ok('a Mog gated on a recompiled package (new compiler, new tiles) is refused: it plays the pinned town', !gateHometown(mog(() => {}), recompiled, { parent: okPack }).ok);
  ok('a Mog that moves to New York is refused', !gateHometown(mog((p) => { p.base = { engine: 'mogcity-1', city: 'ny', cityBuild: 'ny-mogcity-1' }; }), OK, { parent: okPack }).ok);
  const mogReply = clone(okReply); delete mogReply.pack.base; mogReply.pack.title = 'Harvest Moon';
  const mogPass = checkHometownReply(reply(mogReply), { pkg: OK, id: 'sk-okemog2', parent: okPack });
  ok('a Mog reply that leaves the base out gets its parent\'s town, exactly', mogPass.problems.length === 0 && JSON.stringify(mogPass.pack?.base) === JSON.stringify(okPack.base), show(mogPass.problems));
  ok('a Mog reply that writes another town\'s base is sent back', checkHometownReply(reply({ ...mogReply, pack: { ...mogReply.pack, base: hometownBase(SF) } }), { pkg: OK, id: 'sk-okemog3', parent: okPack }).problems.some((p) => /The town is locked/.test(p)));
  ok('the hometown Mog prompt says the town is locked', hometownTurn('', OK, { parent: okPack, instruction: 'make it a heist' }).includes('The town is locked'));

  // ── the safety rules, each refusing what it is meant to ──
  const story = (f: (p: PackV2) => void) => { const p = clone(okPack); f(p); return gateHometown(p, OK); };
  const refused = (name: string, r: ReturnType<typeof story>, re: RegExp) => ok(name, !r.ok && r.safety.some((p) => re.test(p)), show(r.safety.length ? r.safety : r.problems));
  refused('a fight at a school is refused', story((p) => { p.acts[0].missions[2].steps[1].arena = '@high-school'; }), /high-school.*never targets it/);
  refused('a chase ending at a hospital is refused', story((p) => { Object.assign(p.acts[0].missions[3].steps[0], { goal: 'reach', to: '@community-hospital' }); }), /community-hospital.*never targets it/);
  refused('a fight at the cemetery is refused', story((p) => { p.acts[0].missions[5].steps[0].arena = '@highland-cemetery'; }), /highland-cemetery/);
  refused('a violent mission that goes to a place of worship is refused', story((p) => { p.acts[0].missions[2].steps.unshift({ type: 'drive', to: '@first-street-chapel', objective: 'Go to the chapel.' }); }), /first-street-chapel.*violent/);
  refused('a violent mission starting at the police station is refused', story((p) => { p.acts[0].missions[3].start = { '@': 'police-station' }; }), /police-station.*violent/);
  refused('a private home is never a story place', story((p) => { p.acts[0].missions[4].steps[0].to = '@hollow-creek-house'; }), /private home/);
  refused('a business\'s real name in a line is refused', story((p) => { p.acts[0].missions[1].steps[1].text = 'Meet me at Prairie Rose Diner.'; }), /Prairie Rose Diner/);
  refused('a brand tag in a label is refused', story((p) => { p.acts[0].missions[1].steps[0].objective = 'Grab food at **BurgerBarn**.'; }), /BurgerBarn/);
  refused('a national chain in a line is refused', story((p) => { p.acts[0].missions[1].steps[1].text = 'Pick up a card at Dollar General.'; }), /Dollar General/);
  refused('a street address is refused', story((p) => { p.acts[0].missions[4].steps[1].text = 'She lives at 1200 Example Road.'; }), /street address/);
  refused('violence at a school in words is refused', story((p) => { p.acts[0].missions[5].steps[1].text = 'Next time I blow up the school.'; }), /violence/);
  refused('violence at a named place of worship is refused', story((p) => { p.acts[0].missions[5].steps[1].text = 'Burn down First Street Chapel.'; }), /First Street Chapel/);
  refused('violence at an alias of a sensitive place is refused', story((p) => { p.places['white-chapel'] = { '@': 'first-street-chapel', name: 'the white steeple' }; p.acts[0].missions[5].steps[1].text = 'Torch the white steeple.'; }), /white steeple/);
  refused('a brand in an end step\'s fail line (the MISSION FAILED text) is refused', story((p) => { p.acts[0].missions[1].steps.push({ type: 'end', fail: 'You never made it back to the Walmart.' }); }), /Walmart/);
  refused('violence at a school in an end step\'s fail line is refused', story((p) => { p.acts[0].missions[1].steps.push({ type: 'end', fail: 'They blew up the school.' }); }), /violence/);
  refused('a street address as a stop\'s on-screen name is refused', story((p) => { p.acts[0].missions[1].steps.unshift({ type: 'stops', stops: [{ '@': 'town-park', name: '412 N 4th Street' }] }); }), /street address/);
  refused('a memorial\'s name (maybe a private person\'s) is withheld', story((p) => { p.acts[0].missions[1].steps[1].text = 'Meet me by the Veterans Memorial.'; }), /Veterans Memorial/);
  refused('a fight at SF\'s cathedral (an arrival) is refused', (() => { const p = clone(sfPass.pack!); p.acts[0].missions[2].steps[1].arena = '@nobhill'; return gateHometown(p, SF); })(), /nobhill/);
  const passes = (name: string, r: ReturnType<typeof story>) => ok(name, r.ok, show(r.problems));
  passes('a fight passing by is fine: words about the depot and a fight at the old gin', story((p) => { p.acts[0].missions[2].steps[0].text = 'The fight is at the old gin, not the depot.'; }));
  passes('an opening that shows the hospital is fine (looked at, not targeted)', story((p) => { p.opening.stage[1].at = '@community-hospital'; }));
  passes('a hurt friend taken to the clinic (no violence in the sentence) is fine', story((p) => { p.acts[0].missions[1].steps[1].text = 'She is hurt. Get her to the clinic.'; }));

  // ── a name's core and short forms (not only the full name) ──
  const said = (text: string) => story((p) => { p.acts[0].missions[5].steps[1].text = text; });
  refused('violence at a school by its short form ("Okemah High" for Okemah High School) is refused', said('They attack Okemah High tonight.'), /violence.*Okemah High School/);
  refused('a withheld business by its core ("the Prairie Rose" for Prairie Rose Diner) is refused', said('Meet at the Prairie Rose.'), /Prairie Rose Diner/);
  refused('a core is matched case- and punctuation-insensitively ("PRAIRIE-ROSE")', said('Meet at the PRAIRIE-ROSE.'), /Prairie Rose Diner/);
  refused('a one-word distinctive core is matched ("the Thunderbird" for Thunderbird Motel)', said('We hide out at the Thunderbird.'), /Thunderbird Motel/);
  refused('a home by its core ("Hollow Creek" for the Hollow Creek house) is refused', said('He grew up out at Hollow Creek.'), /Hollow Creek house/);
  passes('the town\'s own name is not a core (Okemah High School, Okemah Police Department)', said('They fight their way out of Okemah tonight.'));
  passes('a street is not a core ("First Street" for First Street Chapel)', said('They crash on First Street.'));
  passes('a common word is not a core ("veterans" for Veterans Memorial, "crossroads" for Crossroads Fuel)', said('The veterans meet at the crossroads.'));
  passes('a core\'s words in another order are not the name ("a rose on the prairie")', said('She left a rose on the prairie.'));
  passes('"Okemah High" is a whole-word match ("Okemah Highway" is a road)', said('They attack the convoy on the Okemah Highway.'));

  // ── the story's horse: a hometown story in horse country rides one alongside the car (Mog City's two rides) ──
  const ranch = (f?: (p: PackV2) => void) => { const p = clone(okPack); p.horse = { name: 'Dusty' };
    p.acts[0].missions[4].steps = [
      { type: 'drive', to: '@town-park', objective: 'Drive to **the town park**.' },
      { type: 'mount', at: '@town-park', objective: 'Saddle up on **Dusty**.' },
      { type: 'say', who: p.hero, text: 'Easy, Dusty. Fence line first.' },
      { type: 'ride', to: '@creek-trailhead', objective: 'Ride **Dusty** up to **the creek trailhead**.' },
      { type: 'dismount', objective: 'Get down from **Dusty**.' },
      ...p.acts[0].missions[4].steps];
    f?.(p); return p; };
  const horseGate = (f?: (p: PackV2) => void) => gateHometown(ranch(f), OK);
  const horseRefused = (name: string, f: (p: PackV2) => void, re: RegExp) => { const r = horseGate(f); ok(name, !r.ok && r.problems.some((x) => re.test(x)), show(r.problems)); };
  const hg = horseGate();
  ok('a hometown story with a horse (mount at the park, ride to the creek trailhead, dismount, drive on) passes', hg.ok, show(hg.problems));
  if (hg.pack) {
    const w = toRunnerPack(hg.pack, { townName: 'Okemah, Oklahoma' }) as PackV2;
    const kinds = w.missions[4].steps.map((x: PackV2) => x.type).slice(0, 5).join();
    ok('the runner pack carries the horse by name and the mount, ride and dismount steps as written', w.horse?.name === 'Dusty' && kinds === 'drive,mount,say,ride,dismount' && w.missions[4].steps[1].at === '@town-park', JSON.stringify(w.horse) + ' ' + kinds);
    ok('saddle words in a horse mission are the horse\'s, not a bike rename', !hg.problems.some((x) => /Bike words/.test(x)));
  }
  horseRefused('a ride before any mount is refused', (p) => { p.acts[0].missions[4].steps.splice(1, 1); }, /a ride follows a mount/);
  horseRefused('a drive while he is up on the horse is refused (dismount first)', (p) => { const st = p.acts[0].missions[4].steps; st.splice(4, 1); }, /is the car's, and he is on the horse; dismount first/);
  horseRefused('a second mount while he is up is refused', (p) => { p.acts[0].missions[4].steps.splice(3, 0, { type: 'mount' }); }, /up on the horse already/);
  horseRefused('a dismount with nobody up is refused', (p) => { p.acts[0].missions[3].steps.push({ type: 'dismount' }); }, /a dismount follows a mount/);
  horseRefused('a story that rides a horse names him (horse { name })', (p) => { delete p.horse; }, /names him: horse/);
  horseRefused('a mount as a side step is refused', (p) => { p.acts[0].missions[4].steps[0].during = [{ type: 'mount', at: '@town-park' }]; }, /never a side step/);
  horseRefused('a mount at a place that is not in the town is refused', (p) => { p.acts[0].missions[4].steps[1].at = '@the-ranch'; }, /"@the-ranch" is not a place/);
  horseRefused('a horse\'s name that is not a plain name is refused', (p) => { p.horse = { name: 'dusty<b>' }; }, /horse/);
  { const p = clone(okPack); p.vehicles = [...p.vehicles, { stock: 'trailhand', id: 'rides.horse' }];
    const r = gateHometown(p, OK); ok('a vehicle named a horse is refused, and told the horse is the story\'s (horse, mount, ride)', !r.ok && r.problems.some((x) => /never a vehicle/.test(x)), show(r.problems)); }
  { const nyp = clone(JSON.parse(readFileSync('storykit/pack/fixtures/good-ny.json', 'utf8'))); nyp.horse = { name: 'Dusty' }; const m = nyp.acts[0].missions[0]; m.steps = [{ type: 'mount' }, { type: 'ride', to: m.steps.find((x: PackV2) => x.type === 'drive')?.to ?? m.start }, { type: 'dismount' }, ...m.steps];
    const r = gatePack(nyp); ok('a horse in a New York story is refused (horse country is a hometown story)', !r.ok && r.problems.some((x) => /ridden only in a hometown story/.test(x)), show(r.problems)); }
  { const r = gateHometown((() => { const p = clone(okPack); p.acts[0].missions[4].steps[0].objective = 'Saddle up and drive to **the water tower**.'; return p; })(), OK);
    ok('saddle in a car mission with no horse is still a bike word on a car (refused)', !r.ok && r.problems.some((x) => /Bike words on a car/.test(x)), show(r.problems)); }
  { const p = ranch((q) => { q.places = { ...q.places, 'park-gate': { '@': 'town-park', name: 'the park gate' } }; q.acts[0].missions[4].steps[3].to = '@park-gate'; }); const pp = pacingProblems({ acts: p.acts, places: p.places }, OK);
    ok('a ride of a couple of hundred metres is sent back by pacing (250 to 1,800 m)', pp.some((x) => /rides \d+ m .*too short to feel the horse/.test(x)), pp.join(' | ').slice(0, 300)); }
  { const pp = pacingProblems({ acts: ranch().acts, places: okPack.places }, OK);
    ok('a 660 m ride from the park to the trailhead is not sent back', !pp.some((x) => /rides .* horse/.test(x)), pp.join(' | ').slice(0, 300)); }
  ok('the builder reads when a horse may be ridden (BUILDER.md Horses, the schema\'s horse, mount, ride)', /## Horses \(a hometown story in horse country\)/.test(sys) && sys.includes('"const":"ride"') && sys.includes('"const":"mount"') && /horse country/.test(sys));

  // ── names that make a place sensitive with a bare kind ──
  ok('worship names with a bare kind are sensitive (denominations, masjid, parish, St. X\'s)', ['First Baptist', 'Grace Methodist', 'Trinity Lutheran', 'First Presbyterian', 'St. Paul\'s Episcopal', 'Holy Family Catholic', 'Okemah Pentecostal Holiness', 'Okemah Assembly of God', 'Okemah Church of Christ', 'Islamic Masjid', 'Beth El Synagogue', 'Hope Temple', 'Wayside Chapel', 'Sacred Heart Parish', "St. Mary's", "Saint Anne's"].every((n) => C('yes', n).sensitive === 'worship'), ['First Baptist', 'Grace Methodist', 'Islamic Masjid', "St. Mary's"].map((n) => `${n}: ${C('yes', n).sensitive}`).join(', '));
  ok('childcare names with a bare kind are sensitive (learning center, daycare, preschool, montessori, head start, kindergarten)', ['Little Explorers Learning Center', 'Sunshine Daycare', 'Kids Day Care', 'Tiny Tots Preschool', 'Okemah Montessori', 'Okfuskee Head Start', 'Bright Kindergarten'].every((n) => C('yes', n).sensitive === 'childcare'), ['Little Explorers Learning Center', 'Okemah Montessori', 'Okfuskee Head Start'].map((n) => `${n}: ${C('yes', n).sensitive}`).join(', '));
  ok('an academy with a bare kind is a school', C('yes', 'Okemah Christian Academy').sensitive !== null && C('yes', 'Prairie Academy').sensitive === 'school');
  ok('"St. X\'s" a business by kind is a business, not a place of worship; tagged religion it is', !C('pub', "St. James's").sensitive && C('pub', "St. James's").business && C('yes', "St. Luke's", ['religion=christian']).sensitive === 'worship');
  ok('a bare kind without those words stays plain ("Stevens Hardware", "St. Louis Street", "Learning Tree Books" as a shop)', !C('yes', 'Stevens Hardware').sensitive && !C('yes', 'St. Louis Street').sensitive && !C('books', 'Learning Tree Books').sensitive);
  const withPlace = (q: { id: string; kind: string; name: string }) => ({ ...clone(OK), places: [...OK.places, { ...q, x: 10, z: 10, tags: [] }] });
  for (const q of [{ id: 'first-baptist', kind: 'yes', name: 'First Baptist' }, { id: 'st-marys', kind: 'yes', name: "St. Mary's" }, { id: 'little-explorers', kind: 'yes', name: 'Little Explorers Learning Center' }]) {
    const p = clone(okPack); p.acts[0].missions[2].steps[1].arena = `@${q.id}`;
    const r = gateHometown(p, withPlace(q));
    ok(`a fight at "${q.name}" (kind "yes") is refused`, !r.ok && r.safety.some((s) => new RegExp(`${q.id}.*never targets it`).test(s)), show(r.safety.length ? r.safety : r.problems));
  }

  // ── "shot" the camera word is not violence ──
  passes('a camera shot of a sensitive place is not violence ("wide shot of the school")', said('Open on a wide shot of the school.'));
  passes('"close shot" and "establishing shot" are camera words', said('Close shot: the clinic doors. Establishing shot of the hospital at dawn.'));
  passes('"shot of" a sensitive place is a camera word', said('One last shot of the church steeple.'));
  refused('"he was shot" at a sensitive place is still violence', said('He was shot outside the clinic.'), /violence \("shot"\)/);
  refused('"shot at" a sensitive place is still violence', said('They shot at the school.'), /violence \("shot"\)/);
  refused('"shoot" at a sensitive place is still violence', said('They shoot up the hospital.'), /violence \("shoot"\)/);
  // a camera word that is also a noun ("group", "hero", "drone", "still") followed by a target is gunfire, not a shot
  refused('"the group shot at the church" is still violence', said('The group shot at the church.'), /violence \("shot"\)/);
  refused('"the hero shot the guard at the school" is still violence', said('The hero shot the guard at the school.'), /violence \("shot"\)/);
  refused('"they were still shot at the clinic" is still violence', said('They were still shot at the clinic.'), /violence \("shot"\)/);
  refused('"the drone shot Marcus outside the hospital" is still violence', said('The drone shot Marcus outside the hospital.'), /violence \("shot"\)/);
  passes('"a wide shot, the school at dawn" and "group shot: the church choir" are camera words', said('A wide shot, the school at dawn. Group shot: the church choir.'));
  // "shot" is a camera word only in a camera phrase; as a verb, or when unclear, it is gunfire
  passes('"Wide shot of the school." is a camera phrase', said('Wide shot of the school.'));
  passes('"in this shot", "the shot shows", "aerial shots of", "a tracking shot along" are camera phrases', said('In this shot the school is quiet. The shot shows the hospital. Aerial shots of the church. Cut to a tracking shot along the clinic.'));
  refused('"the hero shot guards at the school" is violence', said('The hero shot guards at the school.'), /violence \("shot"\)/);
  refused('"then the hero shot." (a sentence ending at "shot") at a sensitive place is violence', said('They reached the school, and then the hero shot.'), /violence \("shot"\)/);
  refused('"he was shot, get him to the hospital" is violence', said('He was shot, get him to the hospital.'), /violence \("shot"\)/);
  refused('"got shot" at a sensitive place is violence', said('He got shot near the school.'), /violence \("shot"\)/);
  refused('"shot him" at a sensitive place is violence', said('She shot him at the hospital.'), /violence \("shot"\)/);
  refused('"shots rang out" at a sensitive place is violence', said('Shots rang out at the school.'), /violence \("Shots"\)/);
  refused('a camera word followed by a target is violence ("wide shot guards the school")', said('Wide shot guards the school.'), /violence \("shot"\)/);
  // a firing, weapon or impact word anywhere in the sentence makes every "shot" gunfire, however camera-like
  refused('"the sniper took a long shot across the schoolyard" is violence', said('The sniper took a long shot across the schoolyard.'), /violence \("shot"\)/);
  refused('"a long shot then shattered the hospital window" is violence', said('A long shot then shattered the hospital window.'), /violence \("shot"\)/);
  refused('"he fired a wide shot over the school" is violence', said('He fired a wide shot over the school.'), /violence \("shot"\)/);
  refused('"the sniper took a close shot from above the school" is violence', said('The sniper took a close shot from above the school.'), /violence \("shot"\)/);
  passes('"Take a wide shot of the school." and "Wide shot of the fire station." are camera directions', said('Take a wide shot of the school. Wide shot of the fire station.'));
  const cam = ['Wide shot of the school.', 'Open on a wide shot of the school.', 'Close shot: the clinic doors.', 'One last shot of the church steeple.', 'Group shot: the church choir.', 'In this shot the school is quiet.', 'The shot shows the school.', 'An over-the-shoulder shot of the clinic.', 'Then a close-up shot.', 'A long shot of the church.', 'Take a wide shot of the school.', 'Wide shot of the fire station.', 'Then a crane shot rises over the school.'];
  const gun = ['the hero shot guards at the school', 'Then the hero shot.', 'He was shot, get him to the hospital', 'They shot at the school.', 'He got shot.', 'She shot him.', 'They shot them.', 'The guards shot.', 'The drone shot Marcus.', 'The two shot the guards.', 'A wide shot at the school.', 'The shot rang out.', 'Outside the school, the hero shot.', 'The master shot.', 'Shots rang out.', 'The sniper took a long shot across the schoolyard.', 'A long shot then shattered the hospital window.', 'He fired a wide shot over the school.', 'The sniper took a close shot from above the school.', 'The gunman lined up a wide shot of the clinic.', 'A close shot hit the guard.', 'A long shot, then another, rang out at the school.', 'A wide shot and the teacher at the school falls.', 'Bang: a wide shot across the schoolyard.'];
  ok('violenceIn: camera phrases are not violence', cam.every((t) => !violenceIn(t)), cam.filter((t) => violenceIn(t)).join(' | '));
  ok('violenceIn: verb "shot" (and unclear "shot") is violence', gun.every((t) => violenceIn(t)), gun.filter((t) => !violenceIn(t)).join(' | '));

  // ── the browser's test drive takes a town's whole frame address (public/storykit/work.js): with room for three parts
  // after city=pkg, a town with a bundle variant (&tv=, 13 Nov) fell back to New York and never took its key art
  const work = readFileSync('public/storykit/work.js', 'utf8');
  const m = /const frame0 = (\/\^.*?\$\/)\.test/.exec(work);
  const frameRe = m ? new RegExp(m[1].slice(1, -1)) : null;
  const town = 'city=pkg&town=us-1203275&tc=htc-0.8.0-hg1-b9120c8ae&ts=095fbb92b1411bbf0fb0d7432eb2f6cfa653bb9580943761d46e22c96d492d15&tv=district-9011-10385';
  ok('the test drive keeps a town\'s frame with its bundle variant (town, tc, ts, tv)', !!frameRe && frameRe.test(town) && frameRe.test(town + '&') && frameRe.test('city=sf') && frameRe.test(''));
  ok('the test drive still refuses a frame with anything else in it', !!frameRe && !frameRe.test('city=pkg&town=x&evil=<b>') && !frameRe.test('city=ny&x=1'));
  // ── a hometown story's voice plan lists its lines (storykit/pack/runner.ts voicePlanOf with the town's table): without
  // the table the gate refused the pack before listing a line, and every hometown story was voiced with none (14 Nov)
  {
    const reply = R('okemah.reply.json'), pk = reply.pack ?? reply;
    const withTown = voicePlanOf(pk, '', cityTableOf(OK)).lines.length, without = voicePlanOf(pk, '').lines.length;
    ok('a hometown story\'s voice plan lists its spoken lines (with the town\'s table)', withTown > 0, `${withTown} lines (without the table: ${without})`);
  }
  // ── pacing and the action layer (r8, 14 Nov: the owner, "flat and uninteresting, need to be cinematic and adrenaline
  // filled fun"; BUILDER.md Set pieces, lib/storykit-build.ts pacingProblems, Mog City's wagmi/storyrun/action.js) ──
  {
    const flat = R('okemah.reply.json');
    const flatPace = pacingProblems(flat.pack);
    ok('pacing sends back a flat story: missions with no set piece, too few kinds, Mission 1 not opening cold', flatPace.some((p) => /M1, M2, M5 have no set piece/.test(p)) && flatPace.some((p) => /three kinds/.test(p)) && flatPace.some((p) => /opens cold/.test(p)), flatPace.join(' | ').slice(0, 300));
    ok('a town Create\'s turn asks for an action film (cold open, set pieces, cliffhangers, the town\'s landmarks as stages)', hometownTurn('a mechanic comes home', OK).includes(CINEMATIC) && /cliffhanger/.test(CINEMATIC));
    ok('the builder\'s manual has the set-piece chapter and a Mission 1 that opens cold', hometownSystem(OK).includes('## Set pieces: make it cinematic and adrenaline-filled') && hometownSystem(OK).includes('**It opens cold, in motion**'));
    const cine = clone(flat), ms = cine.pack.acts[0].missions;
    ms[0].card = 'slam';
    ms[0].steps = [
      { type: 'timer', name: 'run', seconds: 150, label: 'RUN', fail: 'hard', why: 'Too slow. The ledger is gone.', checkpoint: true, sting: 'roar', shake: 0.3 },
      { type: 'pursuit', goal: 'lose', kind: 'crew', name: "Hutch's pickups", count: 1, level: 1, loseDist: 150, loseTime: 3.5, cam: 'low', sting: 'screech', slowmo: 0.6, objective: 'Shake **the pickups**.',
        during: [{ at: 1, type: 'call', who: 'ally', auto: true, inCar: true, lines: [{ who: 'ally', text: 'Two pickups behind you. Go!' }] }] },
      ...ms[0].steps.slice(1, 4).map((x: PackV2) => (x.type === 'drive' ? { ...x, stopTimer: 'run' } : x)),
      { type: 'cutscene', shots: [{ frame: 'push', on: 'hero', dur: 3, say: 'hero', line: 'Half a ledger. Somebody tore it clean.' }, { frame: 'ots', on: 'hero', at: 'ally', dur: 3, say: 'ally', line: 'Then somebody has the other half.' }, { frame: 'react', on: 'ally', dur: 2 }] },
    ];
    ms[0].steps.splice(2, 0, { type: 'npc', who: 'ally', id: 'ally-depot', at: { rel: 'player', right: 3, fwd: 1 } });
    ms[1].steps = [{ type: 'timer', name: 'clinic', seconds: 200, label: 'CLINIC', fail: 'hard', why: 'Too late for the clinic.' }, { ...ms[1].steps[0], stopTimer: 'clinic' }, ...ms[1].steps.slice(1)];
    ms[4].steps = [{ type: 'roadblock', at: '@town-square', cars: 2, kind: 'crew', crew: 1, text: 'Pickups across Broadway. Ram through.', sting: 'crash' }, ...ms[4].steps];
    cine.pack.acts[0].end = { title: 'Dust on Broadway', story: ['The ledger was whole by dawn.'], cliff: { kicker: 'NEXT', text: 'THE SHERIFF HAD THE OTHER HALF', sub: 'And he knew where June lived.' } };
    const cp = checkHometownReply(reply(cine), { pkg: OK, id: 'sk-okemah8' });
    ok('a cinematic story passes the town\'s pass: a cold open, named chases with stings and a low camera, shot grammar, a roadblock in a Create, a cliffhanger', cp.problems.length === 0 && !!cp.pack, show(cp.problems));
    ok('and pacing has nothing to send back', pacingProblems(cine.pack).length === 0, pacingProblems(cine.pack).join(' | '));
    // (leg lengths in the town, Colter Land 16 Nov: a 250 m Mission 1 drive, a 1.9 km Mission 2 opener; LEG)
    const legs = pacingProblems(flat.pack, OK);
    const haul = clone(flat); haul.pack.acts[0].missions[3].steps = haul.pack.acts[0].missions[3].steps.filter((x: PackV2) => x.type !== 'pursuit');
    const hl = pacingProblems(haul.pack, OK);
    ok('in the town, pacing sends back a Mission 1 under two minutes of play and an opener over 1.2 km', legs.some((p) => /^Pacing: Mission 1 \(M1\) plays about \d+ s/.test(p)) && hl.some((p) => /^Pacing: M4 opens with a 1\.9 km drive/.test(p)), hl.join(' | ').slice(0, 400));
    ok('a long drive after a chase is not the mission\'s opener (M4: a pursuit, then 1.9 km)', !legs.some((p) => /^Pacing: M4 opens/.test(p)), legs.join(' | ').slice(0, 400));
    const near = clone(flat), nm = near.pack.acts[0].missions, goal = (nm[0].steps.find((x: PackV2) => x.type === 'drive')?.to as string).replace(/^@/, '');
    const gp = OK.places.find((p) => p.id === (near.pack.places?.[goal]?.['@'] ?? goal))!;
    const by = OK.places.filter((p) => p.id !== gp.id && displayName(p) !== null).map((p) => ({ p, d: Math.hypot(p.x - gp.x, p.z - gp.z) })).filter((x) => x.d > 60 && x.d < 300).sort((a, b) => a.d - b.d)[0];
    nm[0].start = { '@': by.p.id };
    ok('a Mission 1 whose first drive is a couple of hundred metres is sent back (400 to 900 m)', pacingProblems(near.pack, OK).some((p) => /^Pacing: Mission 1 \(M1\) opens with a \d+ m drive .*too short to learn the car/.test(p)), `${by.p.id} ${Math.round(by.d)} m`);
    const far = clone(flat), fm = far.pack.acts[0].missions; fm[3].start = { '@': 'water-tower' };
    ok('an opener started near its goal is not sent back', !pacingProblems(far.pack, OK).some((p) => /^Pacing: M4 opens/.test(p)));
    const junk = clone(flat), bm = junk.pack.acts[0].missions;
    bm[0].steps = [...bm[0].steps, { type: 'stops', stops: { a: 1 } }, { type: 'tail', route: 5 }, { type: 'fight', during: 7 }]; bm[1].steps = { a: 1 };
    let threw = '';
    try { pacingProblems(junk.pack, OK); pacingProblems({ ...junk.pack, acts: {} }, OK); pacingProblems({ ...junk.pack, acts: 5 }); } catch (e) { threw = String(e); }
    ok('malformed stops, route, during, steps or acts in a reply never throw out of pacing', !threw, threw);
    if (cp.pack) {
      const w = toRunnerPack(cp.pack, { townName: 'Okemah, Oklahoma' }) as PackV2;
      const shot = w.missions[0].steps.find((x: PackV2) => x.type === 'cutscene').shots[1];
      ok('the runner pack keeps the action fields and names a frame\'s people as the engine does', shot.frame === 'ots' && shot.on === cp.pack.cast.find((c: PackV2) => c.id === 'hero').sheet.name && shot.at === cp.pack.cast.find((c: PackV2) => c.id === 'ally').sheet.name
        && w.missions[0].card === 'slam' && w.missions[0].steps[1].name === "Hutch's pickups" && w.missions[0].steps[1].cam === 'low' && w.acts[0].end.cliff.text === 'THE SHERIFF HAD THE OTHER HALF', JSON.stringify(shot));
    }
    const atGoal = clone(cine); atGoal.pack.acts[0].missions[4].steps[0].at = '@water-tower'; atGoal.pack.acts[0].missions[4].steps.splice(1, 0, { type: 'drive', to: '@water-tower', objective: 'Back to **the water tower**.' });
    const ag = checkHometownReply(reply(atGoal), { pkg: OK, id: 'sk-okemah8' }).problems;
    ok('a roadblock at a place the mission drives to is sent back (the GPS routes round it: nowhere to arrive)', ag.some((p) => /stands where the mission goes/.test(p)), show(ag));
    const bad = clone(cine); bad.pack.acts[0].missions[0].steps.find((x: PackV2) => x.type === 'cutscene').shots.push({ dur: 2 }, { frame: 'ots', on: 'hero', dur: 2 });
    const bp = checkHometownReply(reply(bad), { pkg: OK, id: 'sk-okemah8' }).problems;
    ok('a shot with neither a camera nor a frame, and an over-the-shoulder with nobody to look at, are sent back', bp.some((p) => /a camera \(cam\) or a frame/.test(p)) && bp.some((p) => /over-the-shoulder shot looks at someone/.test(p)), show(bp));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failures = 0;
  runHometownChecks((name, cond, detail = '') => { if (!cond) failures++; console.log(`${cond ? '  ok  ' : 'FAIL  '}${name}${!cond && detail ? `\n        ${detail}` : ''}`); });
  console.log(`\n${failures ? `${failures} FAILED` : 'all hometown checks passed'}\n`);
  process.exit(failures ? 1 : 0);
}
