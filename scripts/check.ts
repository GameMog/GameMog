/**
 * Regression guard. `npm run check`
 *
 * The featured game is the canary: if the engine or the rules ever stop
 * accepting Muse Sprint, a world we have actually played, then a threshold has
 * been tuned by vibes and the abstraction has drifted. This catches that
 * before a creator does.
 *
 * The design contract runs here too, for the same reason: a rule that only
 * lives in a brief is a rule that lasts until the next hurried component.
 */
import { MUSE_SPRINT } from '../lib/presets/muse-sprint.ts';
import { playtest } from '../lib/playtest.ts';
import { compileWorld } from '../lib/worldspec.ts';
import { protectCharacter } from '../lib/character.ts';
import { buildTrack, buildLanes } from '../lib/track.ts';
import { distance } from '../lib/color.ts';
import { BOUNDS } from '../lib/rig.ts';
import { runDesignChecks } from './design-check.ts';
import { runDifficultyChecks } from './difficulty-check.ts';
import { runEpisodeChecks } from './episode-check.ts';
import { runStoryPackChecks } from './storykit-pack-check.ts';
import { runStoryPhoneChecks, runPhoneFitChecks } from './storykit-phone-check.ts';
import { runCastRegistryChecks } from './storykit-cast-check.ts';
import { runAnchorChecks } from './storykit-anchors-check.ts';
import { runStoryStoreChecks } from './storykit-store-check.ts';
import { runStoryOwnerChecks } from './storykit-owner-check.ts';
import { runStoryPatchChecks } from './storykit-patch-check.ts';
import { runOwnRefreshChecks } from './storykit-own-refresh-check.ts';
import { runKeyArtChecks } from './storykit-keyart-check.ts';
import { runLongWayHomeChecks } from './long-way-home-check.ts';
import { runJensenTitleChecks } from './jensen-heist-title-check.ts';
import { runJensenPolish1Checks } from './jensen-heist-polish1-check.ts';
import { runMandiVoiceChecks } from './mandis-revenge-voice-check.ts';
import { runMandiArtChecks } from './mandis-revenge-art-check.ts';
import { runJensenPolish2Checks } from './jensen-heist-polish2-check.ts';
import { runJensenPolish3Checks } from './jensen-heist-polish3-check.ts';
import { runJensenDay1Checks } from './jensen-heist-day1-check.ts';
import { runJensenReturnChecks } from './jensen-return-check.ts';
import { runRevoiceChecks } from './storykit-revoice-check.ts';
import { runForgeBrowserChecks } from './storykit-forge-browser-check.ts';
import { runHometownChecks } from './storykit-hometown-check.ts';
import { runAstrayChecks } from './hometown-astray-check.ts';
import { runReachChecks } from './storykit-reach-check.ts';
import { runWardrobeChecks } from './storykit-wardrobe-check.ts';
import { runDialogueChecks } from './storykit-dialogue-check.ts';
import { runTownChecks } from './hometown-towns-check.ts';
import { runPlacesChecks } from './places-check.ts';
import { runHometownTilesChecks } from './hometown-tiles-check.ts';
import { runBuildChecks } from './hometown-build-check.ts';
import { runDispatchChecks } from './hometown-dispatch-check.ts';
import { runPerfChecks } from './perf-check.ts';
import { runBackupChecks } from './backups-check.ts';
import { runSpendDoorChecks } from './spend-door-check.ts';
import { runPublishGapChecks } from './storykit-publish-gap-check.ts';
import { runClientKeyChecks } from './client-key-check.ts';
import { runSameOriginChecks } from './same-origin-check.ts';
import { runListsChecks } from './lists-check.ts';

let failures = 0;
const ok = (name: string, cond: boolean, detail = '') => {
  console.log(`${cond ? '  ok  ' : '  FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  if (!cond) failures++;
};

console.log('\nfeatured game');
const base = playtest(MUSE_SPRINT);
ok('Muse Sprint passes its own playtest', base.ok,
  base.findings.filter((f) => f.level === 'error').map((f) => f.code).join(', ') || `${base.findings.length} warnings`);
ok('lap is the 538m we shipped', Math.abs(base.stats.lapMetres - 538) < 12, `${base.stats.lapMetres}m`);
ok('compiles to a 3-level ladder', compileWorld(MUSE_SPRINT, 'x').tempi.length === 3);
ok('player fur compiles to an integer (the HUD renders it as hex)',
  typeof compileWorld(MUSE_SPRINT, 'x').racers[0].fur === 'number');

console.log('\nthresholds are calibrated against a cast we have played');
const me = MUSE_SPRINT.racers.find((r) => r.you)!;
const closest = Math.min(...MUSE_SPRINT.racers.filter((r) => !r.you).map((r) => distance(r.fur, me.fur)));
ok('no verified-good pair is flagged as confusable', closest >= 34, `closest pair is ${closest.toFixed(0)}`);
const toGround = Math.min(...MUSE_SPRINT.racers.map((r) => distance(r.fur, MUSE_SPRINT.palette.terrain.moss)));
ok('no verified-good racer is flagged as camouflaged', toGround >= 90, `closest to ground is ${toGround.toFixed(0)}`);

console.log('\ncharacter protection');
const cream = { name: 'Muse', fur: '#F0DEBD', source: 'upload' as const };
const hostile = structuredClone(MUSE_SPRINT);
hostile.palette.terrain.moss = '#F0DEBD';   // ground wearing the character
hostile.racers[1].fur = '#F0DEBD';          // rival wearing the character
ok('a camouflaged player is rejected before repair', !playtest(hostile).ok);
const { spec: fixed, moved } = protectCharacter(hostile, cream);
ok('repair makes it publishable', playtest(fixed).ok,
  playtest(fixed).findings.filter((f) => f.level === 'error').map((f) => f.message).join('; '));
ok('the character kept its exact colour', fixed.racers.find((r) => r.you)!.fur === '#F0DEBD');
ok('the world is what moved, and said so', moved.length > 0, `${moved.length} adjustments`);
ok('protection is idempotent', protectCharacter(fixed, cream).moved.length === 0);

console.log('\ncharacter rigs');
{
  const { DEFAULT_RIG, coerceRig, varyRig } = await import('../lib/rig.ts');
  ok('every shipped racer carries the identity rig',
    MUSE_SPRINT.racers.every((r) => r.rig.height === 1 && r.rig.girth === 1 && r.rig.topper === 'none'));
  // a rig is only safe if nothing can escape its envelope
  const wild = coerceRig({ height: 99, girth: -5, furLength: NaN, topper: 'dragon', eye: 'nonsense' });
  ok('absurd input is clamped, not rejected',
    wild.height === 1.22 && wild.girth === 0.78 && wild.furLength === 1 && wild.topper === 'none' && wild.eye === '#0E0C0B');
  let escaped = 0;
  for (let s = 1; s <= 300; s++) {
    const r = varyRig(DEFAULT_RIG, s, s % 6);
    for (const [k, [lo, hi]] of Object.entries(BOUNDS)) {
      const v = (r as unknown as Record<string, number>)[k];
      if (typeof v === 'number' && (v < lo - 1e-9 || v > hi + 1e-9)) escaped++;
    }
  }
  ok('300 sibling rigs stay inside the envelope', escaped === 0, `${escaped} escapes`);
  const sib = varyRig(DEFAULT_RIG, 42, 1);
  ok('siblings differ from the player', sib.height !== 1 || sib.girth !== 1);
  ok('siblings keep the species topper and eye', sib.topper === DEFAULT_RIG.topper && sib.eye === DEFAULT_RIG.eye);
}

console.log('\nprocedural tracks');
{
  const { TRACK_LENGTHS, TRACK_SHAPES } = await import('../lib/track.ts');
  const TARGET: Record<string, number> = { sprint: 340, short: 520, standard: 740, long: 1000, epic: 1280 };
  let degenerate = 0, pinched = 0, offLength = 0;
  const lobings: number[] = [];
  for (const length of TRACK_LENGTHS) {
    for (const shape of TRACK_SHAPES) {
      for (let s = 1; s <= 12; s++) {
        const t = buildTrack({ length, shape, elevation: (s % 7) / 6, seed: s * 7919 }, 5.9);
        const rad = t.points.map((p) => Math.hypot(p[0], p[2]));
        // star-shaped about the origin => cannot self-intersect
        if (rad.some((r) => r <= 0.001)) degenerate++;
        for (let i = 0; i < t.points.length; i++) {
          const a = t.points[i], b = t.points[(i + 1) % t.points.length];
          if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 5.9 * 2.2) pinched++;
        }
        let per = 0;
        for (let i = 0; i < t.points.length; i++) {
          const a = t.points[i], b = t.points[(i + 1) % t.points.length];
          per += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        }
        per *= 1.04;
        // the pinch repair can only lengthen a loop, so allow headroom above
        if (per < TARGET[length] * 0.88 || per > TARGET[length] * 1.35) offLength++;
        lobings.push((Math.max(...rad) - Math.min(...rad)) / Math.max(...rad));
      }
    }
  }
  const n = TRACK_LENGTHS.length * TRACK_SHAPES.length * 12;
  ok(`${n} tracks across every shape stay star-shaped`, degenerate === 0, `${degenerate} degenerate`);
  ok(`${n} tracks have no pinched corners`, pinched === 0, `${pinched} pinches`);
  ok(`${n} tracks land near their requested length`, offLength === 0, `${offLength} off target`);
  // the whole point of named shapes: the gallery must not be one oval repeated
  const spread = Math.max(...lobings) - Math.min(...lobings);
  ok('shapes differ enough to tell apart', spread > 0.35,
    `lobing spans ${(Math.min(...lobings) * 100).toFixed(0)}%-${(Math.max(...lobings) * 100).toFixed(0)}%`);
}

console.log('\ncatalogue diversity');
{
  const { debias } = await import('../lib/diversity.ts');
  const SH = ['oval', 'lobed', 'serpentine', 'hairpins', 'sprawling'] as const;
  const saturated = { serpentine: 8, sprawling: 1 };
  ok('a saturated favourite is rotated away', debias('serpentine', SH, saturated, 's').value !== 'serpentine');
  ok('it rotates to a genuinely unused option',
    ['oval', 'lobed', 'hairpins'].includes(debias('serpentine', SH, saturated, 's').value as string));
  ok('an under-used pick is left alone', debias('oval', SH, saturated, 's').value === 'oval');
  ok('a thin catalogue is not second-guessed',
    debias('serpentine', SH, { serpentine: 1, lobed: 1 }, 's').value === 'serpentine');
  ok('an override is reported, never silent', !!debias('serpentine', SH, saturated, 's').note);
  // feeding the rule its own output must converge, not oscillate
  const counts: Record<string, number> = { serpentine: 8, sprawling: 1 };
  for (let i = 0; i < 20; i++) {
    const v = debias('serpentine', SH, counts, 's').value as string;
    counts[v] = (counts[v] ?? 0) + 1;
  }
  const share = Math.max(...SH.map((o) => counts[o] ?? 0)) / Object.values(counts).reduce((a, b) => a + b, 0);
  ok('20 saturated picks in a row still spread out', share < 0.45, `top option ends at ${Math.round(share * 100)}%`);
}

console.log('\nlanes (the road holds 7 at a readable spacing)');
for (const n of [2, 3, 4, 5, 6, 7]) {
  const lanes = buildLanes(n, 5.9);
  const edge = 5.9 - 1.2;
  const inside = lanes.every((l) => Math.abs(l) <= edge);
  const gaps = lanes.slice(1).map((l, i) => l - lanes[i]);
  ok(`${n} lanes fit on the road`, inside && (gaps.length === 0 || Math.min(...gaps) >= 1.3),
    `spread ${lanes[0]} to ${lanes[lanes.length - 1]}`);
}

console.log('\nworlds are 3D: the camera is the runtime\'s');
{
  const { staticCheckWorld } = await import('../lib/custom-game.ts');
  const { readFileSync, readdirSync } = await import('node:fs');
  const ref = readFileSync('lib/runtime/reference-world.js', 'utf8');
  const cam = (line: string) => staticCheckWorld(ref.replace('update(ctx, t) {', `update(ctx, t) {\n    ${line}`)).some((p) => /camera/i.test(p));
  ok('the reference world passes the static check', staticCheckWorld(ref).length === 0, staticCheckWorld(ref).join(' | '));
  for (const line of ['new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);', 'ctx.camera.position.set(0, 200, 0);', 'ctx.camera.position.y = 90;',
    'ctx.camera.lookAt(0, 0, 0);', 'ctx.camera.fov = 5;', 'ctx.camera.zoom *= 0.1;', 'ctx.camera.projectionMatrix.makeOrthographic(-1, 1, 1, -1, 0, 1);', 'ctx.camera.add(new THREE.Mesh());']) {
    ok(`refused: ${line}`, cam(line));
  }
  for (const line of ['const p = ctx.camera.position.clone();', 'sprite.lookAt(ctx.camera.position);', 'if (ctx.camera.fov > 60) {}']) {
    ok(`allowed (reading the camera): ${line}`, !cam(line));
  }
  // the size limit: 750KB for every world (owner, 5 Oct 2026: 500KB; 15 Oct 2026: "raise to 750 KB")
  const big = ref + '\n' + '//'.padEnd(730_000, '.'), huge = ref + '\n' + '//'.padEnd(770_000, '.');
  ok('a world over 750KB is refused', staticCheckWorld(huge).some((p) => /under 750KB/.test(p)));
  ok('a world up to 750KB passes the size check', !staticCheckWorld(big).some((p) => /KB/.test(p)));
  // the nature helpers (20 Oct, gap 7 of the overexposure review): ctx.lava and ctx.ranges ride only in the runtime of a
  // world that calls them (lib/runtime/nature.js, v1.js's /*@nature*/ parts), so every other world's page is unchanged
  {
    const cg = await import('../lib/custom-game.ts');
    const plain = cg.runtimeSource(1), kart = cg.runtimeSource(1, true), withN = cg.runtimeSource(1, false, false, false, true);
    ok('a world without them carries none of the nature helpers, a world that calls them does', !/GameMogNature|@nature/.test(plain) && !/GameMogNature|@nature/.test(kart) && withN.includes('var GameMogNature') && withN.includes('ctx.lava = NAT.lava') && !withN.includes('/*@nature*/'));
    ok('the helpers are asked for by the call, and no first-party world asks', cg.usesNature('build(ctx) { ctx.scenery.add(ctx.ranges({ radius: 600 })); }') && cg.usesNature('const m = ctx.lava({ bank: true });') && readdirSync('worlds').filter((f) => f.endsWith('.js')).every((f) => !cg.usesNature(readFileSync(`worlds/${f}`, 'utf8'))));
  }
  // a Grand Prix (14-18 Oct, ARTIFICIAL1.; docs/RULES.md 1f): a sixth kind of world with static rules of its own, ranked by its
  // race time; made only as a Mog of one, and a Mog of one stays one (21 Oct)
  {
    const cg = await import('../lib/custom-game.ts'), gen = await import('../lib/generate-game.ts');
    const gp = readFileSync('worlds/artificial1.js', 'utf8'), kart = readFileSync('worlds/aspen-gp.js', 'utf8');
    ok('a world naming gp: { ... } among its own keys is a Grand Prix, and no other first-party world is', cg.isGpWorld(gp) && cg.worldMode(gp) === 'gp' && !cg.isGpWorld(kart) && !cg.isGpWorld(ref));
    const mogOf = (code: string) => ({ parent: { format: 'world', code, meta: null }, instruction: 'gold liveries' }) as unknown as Parameters<typeof gen.gpKindProblems>[1];
    ok('a Grand Prix can be mogged, but is made only as a Mog of one: a Create or a Mog of another kind that writes one is sent back, and a Mog of one that is not one is sent back',
      cg.canMog({ format: 'world', code: gp, meta: '{"mode":"gp"}' }) && gen.gpKindProblems(gp).length === 1 && gen.gpKindProblems(kart).length === 0
        && gen.gpKindProblems(gp, mogOf(gp)).length === 0 && gen.gpKindProblems(gp, mogOf(kart)).length === 1 && gen.gpKindProblems(kart, mogOf(gp)).length === 1);
    ok('the Grand Prix\'s place is a runtime map its gp.map asks for, served ahead of the world (lib/runtime/maps/port-artificial.js), and its module fits a Mog\'s reply',
      /\bmap\s*:\s*'port-artificial'/.test(gp) && readdirSync('lib/runtime/maps').includes('port-artificial.js') && cg.renderWorldGame(gp, { title: 'A', tagline: 'b' }, 'x').includes('function A_install(') && gp.length < 120_000);
    ok('a Grand Prix never names a real racing series, its body or its marks (GP4), and its own words pass', ['Formula 1', 'F1 ', 'the FIA', 'DRS zone'].every((w) => cg.gpDenied(w) !== null) && cg.gpDenied('the Flap on the harbour straight') === null);
    ok('a Grand Prix that sits beside another kind of world is refused (GP2)', cg.staticCheckWorld(gp.replace('GameMog.world({', 'GameMog.world({\n  kart: { laps: 3 },')).some((p) => /one kind/.test(p)));
    ok('a Grand Prix reads its laps from its own gp: { laps } and bounds a plausible lap (the board and the dares)', cg.gpLaps(gp) === 3 && cg.gpLaps('GameMog.world({ gp: { laps: 2 } })') === 2 && cg.GP_MIN_LAP_MS === 50_000);
  }
  for (const f of readdirSync('worlds').filter((f) => f.endsWith('.js'))) {
    const problems = staticCheckWorld(readFileSync(`worlds/${f}`, 'utf8'));
    ok(`first-party world ${f} passes the static check`, problems.length === 0, problems.join(' | '));
  }
}

// (the builder's manual is the whole of what a world builder is told: a name in it the runtime lacks is a world that
// throws, an option that does nothing, and a paid repair pass; the live half, the examples run as worlds: npm run check:api)
console.log('\nthe builder\'s manual matches the runtime (lib/runtime/API.md, scripts/api-doc-check.ts)');
{
  const { checkManual } = await import('./api-doc-check.ts');
  const { readFileSync } = await import('node:fs');
  const r = checkManual(readFileSync('lib/runtime/API.md', 'utf8')), s = r.stats;
  const show = (ps: typeof r.problems) => ps.slice(0, 8).map((p) => `${p.where ?? `API.md:${p.line}`} ${p.name}: ${p.why}`).join(' | ') + (ps.length > 8 ? ` (and ${ps.length - 8} more)` : '');
  const names = r.problems.filter((p) => p.name !== 'example'), ex = r.problems.filter((p) => p.name === 'example');
  ok(`every name it promises is the runtime's, read where the runtime reads it (${s.names} names, ${s.scoped} of them on their own object or key; ${s.ctx} ctx paths, ${s.assets} ids, ${s.never} forbidden names, by kind of world)`, !names.length, show(names));
  ok(`its ${s.examples} code examples parse as worlds and define what they use (${s.fragments} known fragments not run)`, !ex.length, show(ex));
}

console.log('\nthe asset library: every file licensed, listed and unchanged');
{
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const lib = JSON.parse(readFileSync('public/assets/library.json', 'utf8'));
  // and Spiderbench's city textures, used with its author's written permission (the owner's go-ahead, 2 Oct 2026;
  // lib/runtime/maps/city/LICENSE): GameMog only, non-commercial
  // and Creative Commons Attribution (the owner, 14 Nov 2026: people4's skin, hair and cloth sources), allowed only with
  // its credit: the source's title, author, licence and page, which the credits page (/library) lists for every asset
  // built from it, and its line in THIRD-PARTY-NOTICES.md
  const ALLOWED = new Set(['CC0-1.0', 'LicenseRef-CMU-Mocap', 'LicenseRef-Spiderbench-Permission', 'CC-BY-4.0', 'CC-BY-2.5']);
  const notices = readFileSync('THIRD-PARTY-NOTICES.md', 'utf8');
  const credited = (s: any) => !/^CC-BY-/.test(s.license) || (s.title && s.author && s.homepage && s.licenseUrl && notices.includes(s.homepage));
  const dirs = readdirSync('public/assets').filter((d) => statSync(`public/assets/${d}`).isDirectory());
  ok('every folder in public/assets is a listed asset', dirs.every((d) => lib.assets[d]), dirs.filter((d) => !lib.assets[d]).join(', '));
  for (const [id, a] of Object.entries<any>(lib.assets)) {
    const onDisk = readdirSync(`public/assets/${id}`).sort(), listed = Object.keys(a.files).sort();
    ok(`${id}: the files on disk are exactly the files listed`, JSON.stringify(onDisk) === JSON.stringify(listed), onDisk.filter((f) => !a.files[f]).concat(listed.filter((f) => !onDisk.includes(f))).join(', '));
    const bad = listed.filter((f) => createHash('sha256').update(readFileSync(`public/assets/${id}/${f}`)).digest('hex') !== a.files[f].sha256);
    ok(`${id}: every file matches its SHA-256`, bad.length === 0, bad.join(', '));
    const lic = a.sources.map((s: string) => lib.sources[s]);
    ok(`${id}: built only from sources under an allowed licence`, lic.length > 0 && lic.every((s: any) => s && ALLOWED.has(s.license) && s.licenseUrl && s.author), a.sources.join(', '));
    ok(`${id}: every attribution source credited (title, author, licence, page; THIRD-PARTY-NOTICES.md)`, lic.every((s: any) => s && credited(s)), a.sources.join(', '));
  }
}

console.log('\nthe Story Kit\'s shipped cast: every file credited, every licence that is not MIT or CC0 in the notices');
{
  // (16 Nov: the licence gate above covers public/assets only; the Story Kit ships its own cast, clip pack and one GPL file)
  const { readFileSync, readdirSync, statSync, existsSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const SK = 'public/storykit', notices = readFileSync('THIRD-PARTY-NOTICES.md', 'utf8');
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
  const credits = readFileSync(`${SK}/CREDITS.md`, 'utf8');
  // every file in public/storykit/cast: its folder's own CREDITS.md, the Story Kit's CREDITS.md naming it, or a forged
  // test cast (cast/<pack>/, a pack in packs/<pack>.json, each body beside its sheet: "the cast's bodies" in CREDITS.md)
  const files = walk(`${SK}/cast`).filter((f) => !f.endsWith('/CREDITS.md'));
  const uncredited = files.filter((f) => {
    const rel = f.slice(SK.length + 1), dir = rel.split('/').slice(0, -1).join('/');
    if (existsSync(`${SK}/${dir}/CREDITS.md`) || credits.includes(`\`${rel}\``)) return false;
    const pack = rel.split('/')[1];
    if (dir === `cast/${pack}` && existsSync(`${SK}/packs/${pack}.json`) && credits.includes('`cast/<pack>/*.glb`')) return !(f.endsWith('.glb') ? existsSync(f.replace(/\.glb$/, '.sheet.json')) : /\.(sheet\.json|forge)$/.test(f));
    // (the voice manifest is in its folder's parent's table)
    return !(dir.startsWith('cast/mogcity') && existsSync(`${SK}/cast/mogcity/CREDITS.md`) && readFileSync(`${SK}/cast/mogcity/CREDITS.md`, 'utf8').includes(`\`${rel.slice('cast/mogcity/'.length)}\``));
  });
  ok(`every file in public/storykit/cast is credited (${files.length} files)`, uncredited.length === 0, uncredited.join(', '));
  // a credit that names a non-commercial or GPL licence: every file it names (a GLB or a script) is on disk and in THIRD-PARTY-NOTICES.md
  const blocks = (txt: string) => txt.split(/\n(?=- |\||\n)/);
  const named: string[] = [];
  for (const cf of [`${SK}/CREDITS.md`, ...walk(`${SK}/cast`).filter((f) => f.endsWith('/CREDITS.md'))]) {
    const base = cf.split('/').slice(0, -1).join('/');
    for (const b of blocks(readFileSync(cf, 'utf8'))) {
      if (!/CC BY-NC|GPL/.test(b)) continue;
      for (const m of b.matchAll(/`([^`]+\.(?:glb|js))`/g)) named.push(existsSync(`${base}/${m[1]}`) ? `${base}/${m[1]}` : `${SK}/${m[1]}`);
    }
  }
  const unnoticed = [...new Set(named)].filter((f) => !existsSync(f) || !notices.includes(`\`${f}\``));
  ok(`every Story Kit file under CC BY-NC or the GPL is in THIRD-PARTY-NOTICES.md (${new Set(named).size}: ${[...new Set(named)].map((f) => f.split('/').pop()).join(', ')})`,
    named.length >= 4 && unnoticed.length === 0, unnoticed.join(', '));
  // the clip pack says what it carries; the notices say so too
  const glbJson = (f: string) => { const b = readFileSync(f); return b.toString('utf8', 20, 20 + b.readUInt32LE(12)); };
  // (every GLB in the Story Kit, not only the cast: the forge's kit/clips-src.glb carries Dan's idle)
  const bandai = walk(SK).filter((f) => f.endsWith('.glb') && /bandai/i.test(glbJson(f)));
  ok('every Story Kit GLB that names Bandai Namco motion inside it is in the notices, under CC BY-NC 4.0', bandai.length > 0 && bandai.every((f) => notices.includes(`\`${f}\``)) && /Bandai Namco Research Motion Dataset[\s\S]{0,400}CC BY-NC 4\.0/.test(notices), bandai.join(', '));
  // the one GPL file: its licence text and source offer beside it, unchanged
  const gpl = `${SK}/vendor/gpl/phonemizer.js`;
  ok('the GPL phonemizer ships with its licence and source offer, byte for byte', existsSync(gpl) && /GNU GENERAL PUBLIC LICENSE\s+Version 3/.test(readFileSync(`${SK}/vendor/gpl/COPYING`, 'utf8'))
    && readFileSync(`${SK}/vendor/gpl/SOURCE.md`, 'utf8').includes(createHash('sha256').update(readFileSync(gpl)).digest('hex')) && notices.includes(`\`${gpl}\``) && /GPL-3\.0-or-later/.test(notices));
}

// the owner, 3 Oct: hands looked like claws. Motion capture has no fingers, so the build poses them: a relaxed hand
// with its fingers together (the library hand rests splayed, 16 degrees between index and middle finger), a fighter's
// hand closed into a fist
console.log('\nthe library humans\' hands: together when relaxed, closed in a fist');
{
  const { readFileSync } = await import('node:fs');
  const { inflateSync } = await import('node:zlib');
  type Q4 = [number, number, number, number]; type V = [number, number, number];
  const qmul = (a: Q4, b: Q4): Q4 => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qrot = (q: Q4, v: V): V => { const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]); return [p[0], p[1], p[2]]; };
  const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const deg = (a: V, b: V) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
  const FISTS = new Set(['fight', 'guardF', 'guardB', 'guardL', 'guardR', 'jab', 'cross', 'hook', 'upperL', 'uppercut', 'body']);
  for (const id of ['human-athlete-male', 'human-athlete-female']) {
    const J = JSON.parse(readFileSync(`public/assets/${id}/asset.json`, 'utf8')), buf = inflateSync(readFileSync(`public/assets/${id}/${J.clips.file}`));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), sk = J.skeleton as { name: string; parent: number; head: V; tail: V }[];
    const bi = (n: string) => sk.findIndex((b) => b.name === n), dir = (n: string) => { const b = sk[bi(n)]; return unit([b.tail[0] - b.head[0], b.tail[1] - b.head[1], b.tail[2] - b.head[2]]); };
    const splayed: string[] = [], open: string[] = [];
    for (const c of J.clips.list as { name: string; frames: number }[]) {
      if (!/CMU/.test(J.clips.credits[c.name] || '')) continue;           // the captures without fingers
      const L = J.clips.layout[`${c.name}:q`], q16 = new Int16Array(ab, L.offset, L.length), f = Math.floor(c.frames / 2), W: Q4[] = [];
      sk.forEach((b, i) => { const o = (f * sk.length + i) * 4, q: Q4 = [q16[o] / 32767, q16[o + 1] / 32767, q16[o + 2] / 32767, q16[o + 3] / 32767]; W[i] = b.parent < 0 ? q : qmul(W[b.parent], q); });
      const world = (n: string) => qrot(W[bi(n)], dir(n));
      for (const s of ['L', 'R']) {
        const gap = Math.max(deg(world(`finger2-1.${s}`), world(`finger3-1.${s}`)), deg(world(`finger5-1.${s}`), world(`finger3-1.${s}`)));
        if (gap > (FISTS.has(c.name) ? 7 : 10)) splayed.push(`${c.name}.${s} ${gap.toFixed(0)}°`);
        // a fist: the middle fingertip folded in near the middle of the palm (under half its open distance)
        if (FISTS.has(c.name)) {
          const chain = [`wrist.${s}`, `finger3-1.${s}`, `finger3-2.${s}`, `finger3-3.${s}`].map(bi), P: V[] = [[0, 0, 0]];
          for (let k = 1; k < chain.length; k++) { const a = sk[chain[k - 1]], b = sk[chain[k]], r = qrot(W[chain[k - 1]], [b.head[0] - a.head[0], b.head[1] - a.head[1], b.head[2] - a.head[2]]); P.push([P[k - 1][0] + r[0], P[k - 1][1] + r[1], P[k - 1][2] + r[2]]); }
          const last = sk[chain[3]], t = qrot(W[chain[3]], [last.tail[0] - last.head[0], last.tail[1] - last.head[1], last.tail[2] - last.head[2]]), tip: V = [P[3][0] + t[0], P[3][1] + t[1], P[3][2] + t[2]];
          const w = sk[chain[0]].head, m1 = sk[chain[1]].head, rest = Math.hypot(last.tail[0] - (w[0] + m1[0]) / 2, last.tail[1] - (w[1] + m1[1]) / 2, last.tail[2] - (w[2] + m1[2]) / 2);
          const now = Math.hypot(tip[0] - P[1][0] / 2, tip[1] - P[1][1] / 2, tip[2] - P[1][2] / 2);
          if (now / rest > 0.5) open.push(`${c.name}.${s} ${(now / rest).toFixed(2)}`);
        }
      }
    }
    ok(`${id}: relaxed fingers lie together, a fighter's too (the library hand rests 16 degrees apart)`, splayed.length === 0, splayed.slice(0, 6).join(', '));
    ok(`${id}: a fighter's hand is closed in a fist`, open.length === 0, open.slice(0, 6).join(', '));
  }
}

// 5 Oct, the first Mog of AI Alps: "it was looking good the first few passes, then the third pass screwed up the
// lightening to way overexposed". A world that passed with notes goes back once; the repair ships only if it is no
// worse (lib/look.ts pickPass, used by lib/generate-game.ts). The frames are the saloon's own, driven on the local
// server on 5 Oct: with its original's light (moonlit, exposure 1), as it shipped (golden, exposure 1.7), and between.
console.log('\nthe build keeps the better pass: a repair of a passing world\'s notes ships only if it is no worse');
{
  const { pickPass, lookNotes, lookAdvisories, lookScore } = await import('../lib/look.ts');
  type L = Parameters<typeof lookScore>[0];
  const MOONLIT: L = { entropy: 6.8, dominant: 0.048, edges: 0.134, contrast: 131, mean: 83, clipped: 0, floor: 16, player: 0.0283, seen: 0.79, apart: 14 };
  const MOONLIT2: L = { entropy: 6.8, dominant: 0.053, edges: 0.145, contrast: 114, mean: 76, clipped: 0, floor: 17, player: 0.0365, seen: 1, apart: 31 };
  const SHIPPED: L = { entropy: 7.14, dominant: 0.051, edges: 0.193, contrast: 178, mean: 155, clipped: 0.005, floor: 57, player: 0.0422, seen: 1, apart: 53 };
  const SHIPPED2: L = { entropy: 7.12, dominant: 0.049, edges: 0.17, contrast: 172, mean: 156, clipped: 0.001, floor: 59, player: 0.0369, seen: 0.55, apart: 98 };
  const EXP1: L = { entropy: 6.97, dominant: 0.048, edges: 0.147, contrast: 190, mean: 137, clipped: 0, floor: 41, player: 0.0378, seen: 0.99, apart: 94 };
  const EXP1B: L = { entropy: 7.19, dominant: 0.038, edges: 0.199, contrast: 184, mean: 129, clipped: 0, floor: 34, player: 0.0272, seen: 1, apart: 71 };
  const pass = (look: L, notes = lookAdvisories(look), status = 'passed') => ({ status, look, notes });
  const kinds = (m: L) => lookNotes(m).map((n) => n.kind).join(',');

  const saloon = pickPass(pass(MOONLIT), pass(SHIPPED));
  ok('the over-lit saloon does not ship over the pass before it (a note about the player, answered by relighting the world)', saloon.keep === 'prev' && /brightened/.test(saloon.why), saloon.why);
  ok('which a better score alone would have shipped: washed out is not blown out', lookScore(SHIPPED) > lookScore(MOONLIT) && kinds(SHIPPED) === '', `${lookScore(MOONLIT).toFixed(2)} to ${lookScore(SHIPPED).toFixed(2)}`);
  ok('the moonlit saloon\'s note is about the player, not the light', kinds(MOONLIT) === 'blends', kinds(MOONLIT));
  for (const [name, a, b] of [['moonlit', MOONLIT, MOONLIT2], ['as shipped', SHIPPED, SHIPPED2], ['exposure 1', EXP1, EXP1B], ['exposure 1, the other way', EXP1B, EXP1]] as const) {
    const p = pickPass(pass(a), pass(b));
    ok(`the same code driven twice is never refused as worse (${name})`, p.keep === 'next', p.why);
  }

  const lit = (mean: number, more: Partial<L> = {}): L => ({ ...EXP1, mean, ...more });
  const p1 = pickPass(pass(lit(18)), pass(lit(70)));
  ok('a nearly black world lifted, as its note asked, ships', kinds(lit(18)).startsWith('dark') && p1.keep === 'next', p1.why);
  const p2 = pickPass(pass(lit(18)), pass(lit(215)));
  ok('a nearly black world over-corrected to blown out does not', p2.keep === 'prev' && /blown out/.test(p2.why), p2.why);
  const p3 = pickPass(pass(lit(215)), pass(lit(140)));
  ok('a blown-out world dimmed, as its note asked, ships', p3.keep === 'next', p3.why);
  const p4 = pickPass(pass(EXP1), pass(lit(130, { clipped: 0.08 })));
  ok('a repair that turns the view glare white does not', p4.keep === 'prev' && /glare/.test(p4.why), p4.why);
  const p5 = pickPass(pass(EXP1), pass(lit(80)));
  ok('a repair that darkens the whole view unasked does not', p5.keep === 'prev' && /darkened/.test(p5.why), p5.why);
  const LOUD = 'A PointLight has intensity 80. The runtime uses legacy light units: a sun of 2 to 4, a sky light of 0.4 to 1.5, a lamp of 0.5 to 4 with a distance (it fades to nothing there; without one it never fades). Values over 12 wash the picture out white.';
  // (20 Oct) a burnt hero and washed key art, at the lines calibrated that day (lib/look.ts header): Magma Crown with the
  // bloom it shipped with burnt its hero 62 to 64%; every published world stays under 30%, snow and neon included
  {
    const { artBlown, artBadness, artFair } = await import('../lib/look.ts');
    const burnt = lit(78, { burnt: 0.63, white: 0.012 }), snow = lit(160, { burnt: 0.3, white: 0.29 }), neon = lit(45, { burnt: 0.29, white: 0.002 });
    ok('a hero burnt out past 45% gets a note and weighs on the cover; a white hero on snow and neon lightbikes do not', kinds(burnt).includes('burnt') && !kinds(snow).includes('burnt') && !kinds(neon).includes('burnt') && lookScore(burnt) < lookScore(lit(78, { burnt: 0.2, white: 0.012 })), kinds(burnt));
    const pb = pickPass(pass(EXP1), pass(lit(140, { burnt: 0.6 })));
    ok('a repair that newly burns the player out does not ship', pb.keep === 'prev' && /burn/.test(pb.why), pb.why);
    ok('the key art: washed (near-white over 6%) or burnt is judged blown; the published worlds\' front shots are not', artBlown({ ...EXP1, white: 0.112 }) && artBlown({ ...EXP1, white: 0.01, burnt: 0.5 }) && !artBlown({ ...EXP1, white: 0.019, burnt: 0.174 }) && !artBlown({ ...EXP1, white: 0.004, burnt: 0.033 }));
    ok('a second key-art angle wins only if less washed and it still shows the hero with the frame\'s detail', artBadness({ ...EXP1, white: 0.02 }) < artBadness({ ...EXP1, white: 0.11 }) && artFair(EXP1, { ...EXP1, white: 0.02 }) && !artFair(EXP1, { ...EXP1, seen: 0.2 }) && !artFair(EXP1, { ...EXP1, player: 0.005 }) && !artFair(EXP1, { ...EXP1, entropy: 2.8, edges: 0.011 }));
  }
  const p6 = pickPass(pass(EXP1, [LOUD]), pass(lit(80)));
  ok('the runtime\'s light-units warning asks for less light: dimmed, it ships', p6.keep === 'next', p6.why);
  const p7 = pickPass(pass(EXP1), pass(lit(130, { entropy: 5.4, edges: 0.06 })));
  ok('a repair that looks worse by more than a drive\'s noise does not ship', p7.keep === 'prev' && /looks worse/.test(p7.why), p7.why);
  const p8 = pickPass(pass(EXP1, ['one note']), pass(EXP1B, ['one note', 'and another']));
  ok('nor one that ends with more notes than it was given', p8.keep === 'prev' && /more notes/.test(p8.why), p8.why);
  const p9 = pickPass(pass(EXP1), { problems: ['Runtime error: x is not defined'], status: 'failed' });
  const p10 = pickPass(pass(EXP1), { status: 'unverified', notes: [] });
  ok('a repair with problems, or one never driven, never ships over a pass', p9.keep === 'prev' && p10.keep === 'prev', `${p9.why}; ${p10.why}`);
  const p11 = pickPass({ status: 'passed', notes: ['a note'] }, { status: 'passed', notes: [] });
  ok('with no frames to compare, a passing repair ships', p11.keep === 'next', p11.why);

  const all: L = { entropy: 3, dominant: 0.4, edges: 0.03, contrast: 40, mean: 20, clipped: 0.08, floor: 0, player: 0.03, seen: 0.3, apart: 10 };
  const notes = lookNotes(all);
  ok('the advisories are the notes\' words', JSON.stringify(lookAdvisories(all)) === JSON.stringify(notes.map((n) => n.text)));
  const light = notes.filter((n) => ['dark', 'blown', 'murky', 'glare'].includes(n.kind)).concat(lookNotes({ ...all, mean: 230, edges: 0.2 }).filter((n) => n.kind === 'blown' || n.kind === 'murky'));
  ok('every light note gives the runtime\'s ranges and asks for one change, one step', light.length === 4 && light.every((n) => /never above 1\.5/.test(n.text) && /Change one thing, one step/.test(n.text)), light.map((n) => n.kind).join(','));
  const frame = notes.filter((n) => ['one-colour', 'empty', 'hidden', 'blends'].includes(n.kind));
  ok('every note about what is in the frame says to leave the light as it is', frame.length === 4 && frame.every((n) => /Leave the graphics, the exposure and the lights as they are/.test(n.text)), frame.map((n) => n.kind).join(','));
  ok('the player\'s note changes the hero, not the world\'s light', /Change the hero, not the world's light/.test(notes.find((n) => n.kind === 'blends')?.text ?? ''));
}

// the owner, 6 Oct 2026, "Mogs keep their parent": "A DNA check after each pass: if the map, hero, crews, story or game
// type disappear and the idea didn't ask for that, the builder gets a repair note to put them back". The case: Zcity
// Mogged with the Oaktown idea came back a derby arena with none of Zcity in it (scripts/fixtures/mog-oaktown-derby.js).
// The check is lib/mog-dna.ts, run by lib/generate-game.ts after each pass of a Mog that passes; here on real worlds.
console.log('\na Mog keeps its parent: the DNA check, on real worlds');
{
  const { readFileSync, readdirSync } = await import('node:fs');
  const { dna, compareDna, askedKind, readIdea, pickMogPass, describeDna } = await import('../lib/mog-dna.ts');
  const R = (f: string) => readFileSync(f, 'utf8');
  const ZCITY = R('worlds/zcity.js'), OAKTOWN = R('scripts/fixtures/mog-oaktown-derby.js'), BEACH = R('worlds/zombie-beach.js');
  const ALPS = R('worlds/ai-alps.js'), COUNTRY = R('deploy/migrations/typson-honky-tonk-havoc.js');
  const OAK = 'set it at daytime driving around in a red ferrari testarossa GTA 5 style. city is called "Oaktown"';
  const keys = (v: { dropped: { key: string }[] }) => v.dropped.map((d) => d.key).join(', ');

  const z = dna(ZCITY);
  ok('Zcity\'s DNA: an open world on foot on the city map at night, with the traversal and a patrol SUV',
    z.kind === 'survival' && z.map === 'city' && z.city?.time === 'night' && z.city?.district === 'midtown' && z.traversal && z.patrol === 'suv', JSON.stringify({ kind: z.kind, map: z.map, city: z.city, traversal: z.traversal, patrol: z.patrol }));
  ok('its hero is the OG, a library human, still sick', z.hero.kind === 'human' && z.hero.name === 'The OG' && z.hero.body === 'human-athlete-male' && z.hero.traits.includes('sick'), JSON.stringify(z.hero));
  ok('its four crews are people, with their names', (['thug', 'biker', 'cop', 'boss'] as const).every((k) => z.crews[k]?.as === 'people') && z.crews.thug!.names[0] === 'Infected courier' && z.crews.boss!.names[0] === 'Patient Zero');
  ok('its story: an intro, the goal Cured at 10,000 GM for the Vaccine fund, an outro with Dr. Reyes',
    z.intro?.shots === 7 && z.goal?.title === 'Cured' && z.goal.gm === 10000 && z.fund === 'Vaccine fund' && !!z.outro?.cast.includes('Dr. Reyes'), JSON.stringify({ intro: z.intro, outro: z.outro, goal: z.goal, fund: z.fund }));
  const o = dna(OAKTOWN);
  ok('the Oaktown Mog\'s DNA: a derby with no map, a car for a hero and crews in cars', o.kind === 'derby' && o.map === null && !o.traversal && o.hero.kind === 'car' && Object.values(o.crews).every((c) => c.as === 'cars'), JSON.stringify({ kind: o.kind, hero: o.hero }));
  const a = dna(ALPS);
  ok('AI Alps\'s DNA reads through its variables (crew: MAIN_CREW, intro: INTRO, assets joined from four lists)',
    a.crews.thug?.names[0] === 'Après-ski bro' && a.intro?.shots === 6 && a.beats === 6 && a.assets.includes('heightfield-massif') && a.assets.includes('human-moves-male') && a.places[0] === 'COURCHEVEL 1850', JSON.stringify({ intro: a.intro, beats: a.beats, places: a.places, assets: a.assets.length }));
  ok('and its hero\'s moves: punches only, no jump, no dodge, a tank', a.moves.join(',') === 'kicks: false,jump: false,dodge: false,tank' && a.hero.traits.includes('a chrome endoskeleton'), a.moves.join(','));

  const v = compareDna(ZCITY, OAKTOWN, OAK);
  const must = ['kind', 'map', 'traversal', 'hero', 'crews', 'story'];
  ok('Zcity to the Oaktown derby: the kind, the map, the traversal, the hero, the crews and the story are flagged as dropped', must.every((k) => v.dropped.some((d) => d.key === k)), keys(v));
  ok('and the patrol car too, and nothing the idea asked for (its daytime, its new name)', v.dropped.some((d) => d.key === 'patrol') && !v.dropped.some((d) => d.key === 'time' || d.key === 'places'), keys(v));
  const map = v.dropped.find((d) => d.key === 'map')?.note ?? '';
  ok('the map\'s note says the idea only renamed the city: keep it, "Oaktown" on its signs', /only renames it/.test(map) && /"Oaktown" on its billboards and shop signs/.test(map), map);
  ok('the kind\'s note asks for the original\'s kind back', /Keep an open world on foot/.test(v.dropped.find((d) => d.key === 'kind')?.note ?? ''));
  ok('Zcity next to itself drops nothing', compareDna(ZCITY, ZCITY, OAK).dropped.length === 0, keys(compareDna(ZCITY, ZCITY, OAK)));
  let selfDrops = '';
  for (const f of readdirSync('worlds').filter((f) => f.endsWith('.js'))) { const w = R(`worlds/${f}`), s = compareDna(w, w, 'make it better'); if (s.dropped.length) selfDrops += `${f}: ${keys(s)}; `; }
  ok('every first-party world next to itself drops nothing', !selfDrops, selfDrops);

  // the real first-party Mog: Zombie Beach to Zcity, an idea that takes the outbreak to the city
  const zb = compareDna(BEACH, ZCITY, 'Take the outbreak to the city at night: the OG runs up the towers and swings between them, and the infected climb after him.');
  ok('Zombie Beach to Zcity: the move to the city map is the idea\'s (it names the city), not a drop', !zb.dropped.some((d) => d.key === 'map') && zb.allowed.some((d) => d.key === 'map' && /city/.test(d.why)), keys(zb) || zb.allowed.map((d) => `${d.key}: ${d.why}`).join('; '));
  ok('and nothing else is flagged: the OG, the vaccine story, the scenes are all kept', zb.dropped.length === 0, keys(zb));

  // AI Alps to Country Box: "Put Iron Mike Typson in a country dance club with faster punches and ..."
  const cb = compareDna(ALPS, COUNTRY, 'Put Iron Mike Typson in a country dance club with faster punches and morendevastinf knockout moves that sends opponents across the room. This is peak Mike Tyson');
  ok('AI Alps to Country Box: "a country dance club" is a new place (AI Alps has a club, not a country one), and Iron Mike Typson a new hero', cb.idea.place === 'country dance club' && cb.idea.hero, JSON.stringify({ place: cb.idea.place, hero: cb.idea.hero }));
  ok('so the place, the hero, the crews and the story are the idea\'s', ['hero', 'crews', 'story', 'places', 'scenery'].every((k) => cb.allowed.some((d) => d.key === k)) && !cb.dropped.some((d) => ['map', 'hero', 'crews', 'story', 'kind', 'intro', 'outro'].includes(d.key)), keys(cb));
  ok('what it dropped unasked: the motion pack (human-moves-*), whose crush is the knockout the idea asks for', keys(cb) === 'kits' && /human-moves-male, human-moves-female/.test(cb.dropped[0].note), cb.dropped.map((d) => d.note).join(' | '));
  ok('a kit is minor: recorded, never a reason to send a pass back on its own (the Oaktown drops all are)', cb.dropped[0].minor === true && v.dropped.every((d) => !d.minor));

  // the idea's own words
  ok('the kind of game is asked for only by name', askedKind('turn it into a demolition derby') === 'derby' && askedKind(OAK) === null && askedKind('make it a night race through the swamp') === 'race' && askedKind('make it better') === null);
  const oi = readIdea(OAK, z);
  ok('"city is called Oaktown" is a rename, not a move; "daytime" is a time of day; no new hero', oi.rename === 'Oaktown' && oi.place === null && oi.time && !oi.hero, JSON.stringify(oi));
  ok('a new city, the moon or a forest is a move', !!readIdea('set it in a new city called Oaktown', z).place && readIdea('take it to the moon', z).place === 'moon' && readIdea('Take it somewhere nobody would expect in a forrest', z).place === 'forrest');
  ok('naming the place the parent is already in is not', readIdea('more people in the city at rush hour', z).place === null && readIdea('a party on south beach', dna(BEACH)).place === null
    && readIdea('more guests in the club and a second bar', a).place === null);
  ok('nor a word that only sounds like a place (a club to swing, a sea of zombies, a full moon)', readIdea('give him a club and a bigger health bar', z).place === null && readIdea('a sea of zombies under a full moon', z).place === null);

  // the rules that let a change through, one at a time, on Zcity's own code
  const noSwing = ZCITY.replace("traversal: { line: '#E6F2EA' },", '');
  ok('a Mog that loses the traversal is flagged, unless the idea asks for no swinging', keys(compareDna(ZCITY, noSwing, 'make it rain')) === 'traversal' && compareDna(ZCITY, noSwing, 'no swinging, just street fights').dropped.length === 0);
  const day = ZCITY.replace("time: 'night'", "time: 'day'");
  ok('the city\'s time of day changes only when the idea names one', keys(compareDna(ZCITY, day, 'more looters')) === 'time' && compareDna(ZCITY, day, 'set it at noon').dropped.length === 0);
  const derby = compareDna(ZCITY, OAKTOWN, 'turn it into a demolition derby in Oaktown');
  ok('an idea that asks for a derby lets the kind, the place, the hero and the crews change, never the story', keys(derby) === 'story', keys(derby));
  const vegas = R('worlds/vegas.js');
  ok('a lap world of cars that loses its cars is flagged, unless the idea names a new hero', keys(compareDna(vegas, vegas.replace(/vehicle:\s*true/, 'vehicle: false'), 'make it rain')) === 'play'
    && compareDna(vegas, vegas.replace(/vehicle:\s*true/, 'vehicle: false'), 'the main character is a sprinter').dropped.every((d) => d.key !== 'play'));

  // which pass ships after the repair turn
  const passed = (dropped: number, more = {}) => ({ status: 'passed', notes: [] as string[], dropped, ...more });
  ok('a repair that put the parent back ships', pickMogPass(passed(7), passed(0)).keep === 'next');
  ok('one that broke the world, or was never driven, does not', pickMogPass(passed(7), { problems: ['Runtime error: x'], status: 'failed', dropped: 0 }).keep === 'prev' && pickMogPass(passed(7), { status: 'unverified', dropped: 0 }).keep === 'prev');
  ok('one that dropped more of the parent does not', pickMogPass(passed(2), passed(5)).keep === 'prev');
  ok('one that put nothing back does not', pickMogPass(passed(7), passed(7)).keep === 'prev', pickMogPass(passed(7), passed(7)).why);
  const BLOWN = { entropy: 7, dominant: 0.05, edges: 0.18, contrast: 170, mean: 230, clipped: 0.02, floor: 60, player: 0.04, seen: 1, apart: 60 };
  const FINE = { ...BLOWN, mean: 120, clipped: 0, floor: 30 };
  ok('putting the parent back outranks the look (and says what the look was)', pickMogPass(passed(7, { look: FINE }), passed(0, { look: BLOWN })).keep === 'next' && /though/.test(pickMogPass(passed(7, { look: FINE }), passed(0, { look: BLOWN })).why));
  ok('with nothing dropped, a repair of notes is the look\'s choice, as before', pickMogPass(passed(0, { look: FINE, notes: ['a note'] }), passed(0, { look: BLOWN })).keep === 'prev');

  const said = describeDna(z).join(' ');
  ok('the Mog prompt\'s keep-list names Zcity\'s place, hero, crews, patrol and story', /library map 'city' \(midtown, at night\)/.test(said) && /The OG/.test(said) && /Infected courier/.test(said) && /an SUV/.test(said) && /Dr\. Reyes/.test(said), said);

  // Mogs of a penalty shootout (13 Oct): a Mog changes only the world's side (the sides and their kits, the stadium,
  // the sky and the weather, the crowd, how the keeper looks); the kind is locked both ways
  const SHOOT = R('worlds/shootout.js'), s = dna(SHOOT);
  ok('SHOOTOUT\'s DNA: the sides, the side taking the kicks, the body, the keeper, the filmed crowd and its moods, the goal, the floodlights, the sky',
    s.kind === 'shootout' && s.shootout?.teams.map((t) => `${t.name}/${t.short}/${t.color}`).join() === 'Uruguay/URU/#74BDE8,Spain/ESP/#B3122E' && s.shootout.taker === 0
    && s.shootout.body === 'human-athlete-male' && s.shootout.keeper.kind === 'human' && !s.shootout.keeper.endo && s.shootout.crowd
    && s.shootout.moods.join() === 'walk,whistle,kick,woodwork,goal,save,miss,replay,finish' && s.shootout.goal?.frame === '#F6F6F4' && s.shootout.floods === 3
    && s.shootout.sky.join() === 'sky-night' && s.hero.kind === 'human' && s.hero.name === 'D. Arroyo' && s.assets.includes('audio-crowd-shootout'), JSON.stringify({ hero: s.hero, shootout: s.shootout }));
  ok('every other kind of world has no shootout DNA', readdirSync('worlds').filter((f) => f.endsWith('.js') && f !== 'shootout.js').every((f) => dna(R(`worlds/${f}`)).shootout === null));
  const shootSaid = describeDna(s).join('\n');
  ok('its keep-list names the match, the taker, the keeper, the crowd and the light',
    shootSaid.includes('The match: Uruguay (URU, #74BDE8) v Spain (ESP, #B3122E); Uruguay take the kicks') && shootSaid.includes('ctx.shootout.impostors')
    && /The taker: D\. Arroyo, a library human \(player\(\), on shootout\.body human-athlete-male\)/.test(shootSaid) && /rival\(ctx, k, o\)/.test(shootSaid) && /sky-night, 3 floodlights/.test(shootSaid), shootSaid);
  // the integration Mog, by hand: new sides, the taker renamed with his side, a chrome robot keeper, a grey sky
  const KEEPER_LINE = 'person(id, KEEPER_LOOK, KEEPER_KIT, false) : person(id, REF_LOOK, REF_KIT, false)';
  const ICE = SHOOT.replace(/'Uruguay'/g, "'Iceland'").replace(/'URU'/g, "'ISL'").replace(/#74BDE8/g, '#02529C').replace(/'Spain'/g, "'Norway'").replace(/'ESP'/g, "'NOR'").replace(/#B3122E/g, '#BA0C2F')
    .replace(/'D\. Arroyo'/g, "'K. Jonsson'").replace(KEEPER_LINE, "ctx.assets.human(id, { endo: { metal: '#D9DEE6', eyes: '#FF2A12' }, height: 1.95, name: 'Keeper', color: '#B8E336' }) : person(id, REF_LOOK, REF_KIT, false)")
    .replace(/'sky-night'/g, "'sky-overcast'");
  const ICE_IDEA = 'a snowy night final in Reykjavik, Iceland v Norway, a chrome robot keeper';
  const iv = compareDna(SHOOT, ICE, ICE_IDEA), allowedKeys = iv.allowed.map((d) => d.key).sort().join();
  ok('a shootout Mog with new sides, a renamed taker and a robot keeper, as its idea asks, drops nothing', SHOOT.includes(KEEPER_LINE) && dna(ICE).shootout?.keeper.endo === true
    && iv.dropped.length === 0 && allowedKeys === 'hero,keeper,match', `${keys(iv)} | ${iv.allowed.map((d) => `${d.key}: ${d.why}`).join('; ')}`);
  const rain = compareDna(SHOOT, ICE, 'make it rain');
  ok('the same Mog for an idea that names none of it: the sides and the taker are dropped, the robot keeper is minor', keys(rain) === 'hero, match, keeper'
    && rain.dropped.find((d) => d.key === 'keeper')?.minor === true && rain.dropped.filter((d) => d.key !== 'keeper').every((d) => !d.minor), rain.dropped.map((d) => d.note).join(' | '));
  const boxKeeper = SHOOT.replace(/rival: function \(ctx, k, o\) \{[\s\S]*?\n {4}\},\n {4}obstacles/, 'rival: function (ctx) { return { object: new ctx.THREE.Group() }; },\n    obstacles');
  const bk = compareDna(SHOOT, boxKeeper, 'make the keeper a robot');
  ok('a keeper that is not a library human is dropped whatever the idea (the runtime rigs him to dive)', boxKeeper !== SHOOT && keys(bk) === 'keeper' && !bk.dropped[0].minor && /must stay a library human/.test(bk.dropped[0].note), keys(bk));
  const quiet = SHOOT.replace(/ctx\.shootout\.impostors\(/g, 'nobody(');
  ok('a Mog without the filmed crowd is dropped, unless the idea empties the stands', quiet !== SHOOT && keys(compareDna(SHOOT, quiet, 'make it rain')) === 'crowd'
    && compareDna(SHOOT, quiet, 'play it behind closed doors').dropped.length === 0);
  // the crowd's moods, however the Mog registers them: its own on('goal', ...) calls, or a table of handlers in a loop
  const [m0, m1] = [SHOOT.indexOf("      on('walk'"), SHOOT.indexOf('\n', SHOOT.indexOf("      on('finish'"))];
  const table = SHOOT.slice(0, m0) + "      var H = { walk: function () {}, whistle: function () {}, goal: function () {}, save: function () {}, miss: function () {} };\n      Object.keys(H).forEach(function (n) { on(n, H[n]); });" + SHOOT.slice(m1);
  ok('a crowd that answers the whistle, goals, saves and misses from a table of handlers keeps its moods; one that answers nothing is dropped',
    m0 > 0 && compareDna(SHOOT, table, 'make it rain').dropped.length === 0 && keys(compareDna(SHOOT, SHOOT.slice(0, m0) + SHOOT.slice(m1), 'make it rain')) === 'crowd');
  const swapped = SHOOT.replace('taker: 0,\n      body', 'taker: 1,\n      body');
  ok('the side taking the kicks changes only when the idea names the sides', swapped !== SHOOT && keys(compareDna(SHOOT, swapped, 'make it rain')) === 'match' && compareDna(SHOOT, swapped, 'Spain take the kicks').dropped.length === 0);
  const sunny = SHOOT.replace(/'sky-night'/g, "'sky-noon'").replace(/'texture-grass'/g, "'texture-snow'");
  ok('a new sky and surface are the weather or the time of day the idea names', keys(compareDna(SHOOT, sunny, 'more fans')) === 'scenery' && compareDna(SHOOT, sunny, 'a sunny afternoon final').dropped.length === 0);
  // the kind is locked both ways: "a North London derby" still reads as a derby, and the lock refuses it
  const ld = compareDna(SHOOT, OAKTOWN, 'a North London derby penalty shootout');
  ok('a shootout never becomes another kind, whatever its idea says', askedKind('a North London derby penalty shootout') === 'derby' && ld.dropped.some((d) => d.key === 'kind' && /stays one, whatever its idea says/.test(d.note)), keys(ld));
  ok('and nothing becomes a shootout', compareDna(ZCITY, SHOOT, 'make it a penalty shootout').dropped.some((d) => d.key === 'kind' && /made only as a Mog of one/.test(d.note)));
  ok('the idea\'s shootout words', ((i) => i.teams && i.keeper && i.weather && !i.noCrowd && !i.taker)(readIdea(ICE_IDEA)) && readIdea('Swap the sides: Brazil v Japan').teams
    && readIdea('an empty stadium').noCrowd && readIdea('make the taker a robot').taker && !readIdea('make it rain').teams);
  // (13 Oct review) the taker keeps his name unless the idea names new sides or a new taker, as compareDna allows: a
  // keep-line that always asked for a new name sent four of the Mog page's five ideas to a paid repair
  ok('its keep-list keeps the taker\'s name unless the idea names new sides or a new taker, and then asks for an invented one',
    shootSaid.includes('Keep his name (D. Arroyo) unless the idea names new sides or a new taker; only then invent a new one for him, a name no footballer is known by, never a real footballer\'s.')
    && !/a new name for him is invented/.test(shootSaid), shootSaid.split('\n').find((l) => l.startsWith('The taker')) ?? '');
  const renamed = SHOOT.replace(/'D\. Arroyo'/g, "'K. Jonsson'");
  ok('...and that is what compareDna allows: the taker renamed for an idea that keeps the sides is a drop; for new sides or a new taker it is not',
    renamed !== SHOOT && ['A snowy night final in Reykjavik', 'Make the keeper a chrome robot', 'A sunny afternoon final in an old bowl', 'A thunderstorm under the floodlights'].every((i) => keys(compareDna(SHOOT, renamed, i)) === 'hero')
      && ['Swap the sides: Brazil v Japan', 'a new penalty taker'].every((i) => compareDna(SHOOT, renamed, i).dropped.length === 0));
  // (13 Oct review) the shootout chapter is read only by a Mog of a shootout: every other build reads the manual it read
  // before, and a Create cannot be steered into writing a shootout the static check then refuses
  const { system } = await import('../lib/generate-game.ts');
  // (21 Oct) and the Grand Prix chapter likewise, only by a Mog of a Grand Prix
  // (3 Nov) and the "Mog City episodes" chapter is read by nobody but an episode Mog, whose short prompt holds it alone
  const sysPlain = system(), sysShoot = system('shootout'), sysGp = system('gp'), sysEp = system('episode'), api0 = R('lib/runtime/API.md');
  const cut = (text: string, head: string) => { const a = text.indexOf(head), b = text.indexOf('\n## ', a + 5); return a < 0 || b < 0 ? text : text.slice(0, a) + text.slice(b + 1); };
  const api = cut(api0, '## Mog City episodes\n');
  const at = api.indexOf('## Penalty shootouts\n'), gpAt = api.indexOf('## Grand Prix\n');
  ok('the builder\'s manual: a shootout Mog reads the "Penalty shootouts" chapter and its rule, a Grand Prix Mog the "Grand Prix" chapter and its rule; every other build reads the manual without them, every other chapter whole',
    at > 0 && gpAt > 0 && sysShoot.includes(cut(api, '## Grand Prix\n')) && sysShoot.includes('plays by the "Penalty shootouts" section instead') && !sysPlain.includes('## Penalty shootouts') && !sysPlain.includes('Penalty shootouts" section')
      && sysGp.includes(cut(api, '## Penalty shootouts\n')) && sysGp.includes('plays by the "Grand Prix" section instead') && !sysPlain.includes('## Grand Prix') && !sysShoot.includes('## Grand Prix') && !sysGp.includes('## Penalty shootouts')
      && sysPlain.includes(cut(cut(api, '## Penalty shootouts\n'), '## Grand Prix\n')) && sysShoot.length - sysPlain.length > 15_000, `${sysPlain.length} / ${sysShoot.length} / ${sysGp.length}`);
  const epAt = api0.indexOf('## Mog City episodes\n'), epEnd = api0.indexOf('\n## ', epAt + 5);
  ok('the builder\'s manual: the "Mog City episodes" chapter goes only to an episode Mog, alone (none of the runtime\'s manual), and to no other build',
    epAt > 0 && sysEp.includes(api0.slice(epAt, epEnd).trim()) && !sysEp.includes('## The world module') && !sysEp.includes('## Penalty shootouts')
      && ![sysPlain, sysShoot, sysGp].some((x) => x.includes('## Mog City episodes')) && sysEp.length < 20_000, `${sysEp.length} characters`);
  // (13 Oct review) the real-names list: the famous shootout names, sponsors and the Olympics refused anywhere; the players'
  // names that are everyday words (neuer, pele, salah) only where they name someone, never on a board meaning the word
  const { shootoutDenied, staticCheckWorld: staticCheck } = await import('../lib/custom-game.ts');
  ok('a shootout names no famous shootout taker or keeper, sponsor or other competition; an everyday word that is a player\'s name is refused only as a name',
    ['BAGGIO', 'Southgate', 'Montiel', 'Dibu', 'CR7', 'Zlatan', 'Adidas', 'NIKE', 'Fly Emirates', 'Olympic', 'Copa del Rey', 'Jules Rimet', 'F.I.F.A.', 'Socceroos', 'Pelé'].every((w) => shootoutDenied(w) !== null)
      && ['NEUER REKORD', 'PELE', 'salah', 'United Arab Emirates', 'OLYMPIAKOS', 'THE FINAL', 'D. Arroyo'].every((w) => shootoutDenied(w) === null)
      && ['Neuer', 'Pele', 'Salah', 'Kane', 'Saka'].every((w) => shootoutDenied(w, true) !== null)
      && staticCheck(SHOOT.replace("name: 'Keeper' }", "name: 'Neuer' }")).some((p) => /found: "Neuer"/.test(p)) && !staticCheck(SHOOT.replace("'THE FINAL'", "'NEUER REKORD'")).some((p) => /real competition/.test(p))
      && staticCheck(SHOOT).length === 0);
}

runDifficultyChecks(ok);
runDesignChecks(ok);
// Mog City episodes (3 Nov): the schema copy, the kind, the gate, the words, the consent rules
runEpisodeChecks(ok);
// Story Kit (4 Nov): story pack v2 and its static gate (storykit/pack)
runStoryPackChecks(ok);
runStoryPhoneChecks(ok);
await runPhoneFitChecks(ok);
runCastRegistryChecks(ok);
runAnchorChecks(ok);
// Story Kit (4 Nov): the world store on GameMog's disk, and the GPL phonemizer's licence and source offer
await runStoryStoreChecks(ok);
// Story Kit (5 Nov): the switch's owner-only setting (STORYKIT=owner) at every door, and no machine-local paths
runStoryOwnerChecks(ok);
// Story Kit (5 Nov): the owner's patch of a published world (an opening added to a kept world, the old one kept)
runStoryPatchChecks(ok);
// Story Kit (16 Nov): Mog City's own story world refreshed in place to its record (deploy/migrate.mjs)
await runOwnRefreshChecks(ok);
// Story Kit (14 Nov): a published story world's key art taken again by the owner's browser (no test drive had taken it)
await runKeyArtChecks(ok);
// (16 Nov): /g/the-long-way-home titled Long Way, its key art titled again from the plain frame (deploy/migrate.mjs)
await runLongWayHomeChecks(ok);
// (21 Nov): Jensen Heist retitled SAN JOSE, CA in place, its cover and key art titled (deploy/migrate.mjs)
await runJensenTitleChecks(ok);
await runJensenPolish1Checks(ok);
await runJensenPolish2Checks(ok);
await runJensenPolish3Checks(ok);
await runJensenDay1Checks(ok);
// (23 Nov): Jensen Heist renamed Jensen Return, its address /g/jensen-return (the old one redirects), its art retitled
await runJensenReturnChecks(ok);
// (27 Nov): Mandi's Revenge voiced in place, every spoken line a clip (deploy/migrate.mjs 2026-11-27-mandis-revenge-voice)
await runMandiVoiceChecks(ok);
// (28 Nov): Mandi's Revenge's card art lettered by the platform's lockup, "same size as other homepage titles" (deploy/migrate.mjs 2026-11-28-mandis-revenge-art)
await runMandiArtChecks(ok);
// Story Kit (14 Nov): a published story world's voices recorded again by the owner's browser (hometown stories sealed with no lines)
runRevoiceChecks(ok);
// Hometown (12 Nov): the builder reads a town's CityPackage, the town lock on Mogs, and the real-place safety rules
runHometownChecks(ok);
runAstrayChecks(ok);
// Story Kit (14 Nov): only where a player can stand: the gate, the place list, a drive's unreachable place swapped
await runReachChecks(ok);
// Story Kit (13 Nov): a forged person's clothes follow their work (a mechanic is never forged in a business suit)
runWardrobeChecks(ok);
// Story Kit (16 Nov): how people talk: the builder's rules, the dialogue read-back, delivery tags, the voice step
await runDialogueChecks(ok);
await runTownChecks(ok);
// Story Kit (B6): the Character Forge in a creator's browser: its sharp, and every anchor forged in Chrome under the store's cap
await runForgeBrowserChecks(ok);
runPlacesChecks(ok);
// Hometown hosting (12 Nov): the disk store's cap and floor, the GC's dry run and pins, the pre-warm list, the routes
await runHometownTilesChecks(ok);
// Hometown production builder (13 Nov): one box, stage 1 against the compiler, the queue, towns, the worker protocol, lock v3
await runBuildChecks(ok);
await runDispatchChecks(ok);
// Machines (16 Nov): how each machine runs the game, its report kept anonymous and bounded (lib/perf.ts)
await runPerfChecks(ok);
// Backups (16 Nov): the nightly snapshot, the owner's download, the restore and the boot's catalog step, on throwaway disks
await runBackupChecks(ok);
// Spend (16 Nov): the selfie's limits and cost in the day's spend, the raw-spec publish and the race brief the owner's only
await runSpendDoorChecks(ok);
// Story Kit (16 Nov): a story world's publish cut short anywhere never leaves a listed game with an unkept world
await runPublishGapChecks(ok);
// Limits (16 Nov): every per-address limit keys on the trusted hop, and the sign-in lockout across all addresses
await runClientKeyChecks(ok);
// Owner writes (16 Nov): never from another origin, and the site's own headers
await runSameOriginChecks(ok);
// Lists (2 Dec): only the homepage is curated; every other list is every game a visitor can open
console.log('\nLists (scripts/lists-check.ts)');
runListsChecks(ok);
// Public analytics (the owner, 23 Nov): plays and likes are off the homepage, its cards and the game pages; they live on
// the admin dashboard's Games tab, from the same functions the public pages read
{
  const { readFileSync } = await import('node:fs');
  const tile = readFileSync('app/tile.tsx', 'utf8'), home = readFileSync('app/page.tsx', 'utf8');
  const pages = ['app/g/[slug]/page.tsx', 'app/g/[slug]/custom-page.tsx'].map((f) => readFileSync(f, 'utf8'));
  const dash = readFileSync('app/admin/dashboard.tsx', 'utf8'), admin = readFileSync('app/admin/page.tsx', 'utf8');
  ok('cards show no plays; only the homepage shows a rating %, 100% when unrated (owner, 23 Nov: like roblox.com)', !/g\.plays/.test(tile) && /rating \? <span/.test(tile) && /votes \? Math\.round[^:]*: 100/.test(tile) && /stats=\{stats\[g\.id\]\} rating \/>/.test(home));
  ok('no plays in the homepage hero', !/game\.plays/.test(home));
  ok('no stats panel (plays, players, likes) on a game page', pages.every((p) => !p.includes('gstats') && !p.includes('playerStats') && !p.includes('game.plays')));
  ok("the admin dashboard's Games tab, fed by adminGames", /\{ id: 'games', label: 'Games' \}/.test(dash) && dash.includes("tab === 'games' && <Games") && dash.includes('Download CSV') && (admin.includes('games={adminGames()}') || (admin.includes('= adminGames()') && admin.includes('games={games}'))));
}
// Story Kit (16 Nov): who may open a store draft, and the store's caps asked at the build route's door. Its own process:
// it runs in a throwaway folder (its own data/) and drives the real routes, so nothing here sees its databases
{
  console.log('\nStory Kit: the store\'s door (scripts/storykit-door-check.ts, its own process)');
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['--import', './scripts/ts-resolve.mjs', 'scripts/storykit-door-check.ts'], { encoding: 'utf8', timeout: 120_000 });
  const lines = `${r.stdout ?? ''}`.split('\n').filter((l) => /^\s+(ok|FAIL)\s/.test(l));
  for (const l of lines) ok(l.replace(/^\s+(ok|FAIL)\s+/, ''), /^\s+ok\s/.test(l));
  ok('the door check ran to the end', r.status === 0 && lines.length > 0, `${r.status} ${(r.stderr ?? '').slice(-400)}`);
}
// Story Kit (16 Nov): a Mog of a hometown story world through the real build route (a stand-in model on 127.0.0.1) and
// the gate with Oakland's published town table; its own process and throwaway folder, as the door check
{
  console.log('\nStory Kit: a hometown world\'s Mog (scripts/storykit-hometown-mog-check.ts, its own process)');
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['--import', './scripts/ts-resolve.mjs', 'scripts/storykit-hometown-mog-check.ts'], { encoding: 'utf8', timeout: 180_000 });
  const lines = `${r.stdout ?? ''}`.split('\n').filter((l) => /^\s+(ok|FAIL)\s/.test(l));
  for (const l of lines) ok(l.replace(/^\s+(ok|FAIL)\s+/, ''), /^\s+ok\s/.test(l));
  ok('the hometown Mog check ran to the end', r.status === 0 && lines.length > 0, `${r.status} ${(r.stderr ?? '').slice(-400)}`);
}

console.log('\nOckams Inc. and Powered by WHY. (owner, 23 Nov 2026: back everywhere; GameMog Community removed)');
{
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const hits: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|css|html|json|md)$/.test(f) && /gamemog community/i.test(readFileSync(p, 'utf8'))) hits.push(p); } };
  for (const d of ['app', 'lib', 'public/storykit']) walk(d);
  const h = readFileSync('app/header.tsx', 'utf8');
  ok('the footer reads "© 2026 Ockams Inc." with "Powered by WHY." (why.com), and no "GameMog Community" on the site', !hits.length && h.includes('© 2026 Ockams Inc.') && /Powered by <a href="https:\/\/why\.com"/.test(h), hits.join(', '));
  ok('Terms and Privacy name Ockams Inc. as the operator', ['app/terms/page.tsx', 'app/privacy/page.tsx'].every((f) => readFileSync(f, 'utf8').includes('operated by Ockams Inc.')));
}

console.log(`\n${failures ? `${failures} FAILED` : 'all checks passed'}\n`);
process.exit(failures ? 1 : 0);
