/**
 * Story Kit: Goonstown (until 2 Dec: Hotel Week; its id, pack and files keep that name), GameMog's fourth showcase story world and its first in Mog City's San Francisco (sf-mogcity-1).
 * Like Mandi's Revenge (scripts/storykit-showcase-mandi.ts) it is a hand-written pack in the repo
 * (storykit/packs/hotel-week.json, written by storykit/showcase/hotel-week/gen.mjs from the screenplay in script/ and the
 * campaign in campaign.mjs; listed in SHOWCASE_PACKS). Published LINK ONLY (the owner, 1 Dec: "push everything to live but
 * don't list under New Releases. link only") by the migration 2026-12-01-hotel-week (deploy/migrate.mjs) from the record
 * --export writes.
 *
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --gate
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --lines <LINES.md>
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --export <world dir> --art <dir> --engine <MogCity checkout> [--private-out <dir>]
 *
 * --export takes the world Mog City's own tool built for this pack (MogCity tools/storyrun/hw-world.mts --gamemog <this
 * checkout> --out <world dir>: <dir>/world.json, with its bodies/, voice/ and title/ beside it as links) and writes the record
 * (HW_RECORD) and the sealed world (HW_DIR/world.json), every file named by its SHA-256 at /storykit/f/<sha256>.<ext>:
 *   private  EVERY body (Jake's likeness, Det. Doug's MetaHuman-derived head, and the rest of the cast and extras with them),
 *            the title's key art and the game's cards (they show Jake): never in this public repo. Their rows say
 *            src 'private:<sha256>.<ext>'; --private-out gets a copy of each as <sha256>.<ext> for the owner to put in the
 *            server's data/storykit-private/ (as Mandi's Revenge's private bodies are)
 *   voice    every spoken line's clip (invented voices, Qwen3-TTS: no real person's voice), HW_DIR/voice/<clip>.ogg, their
 *            lengths and provenance in HW_VOICE, as Mandi's Revenge's are
 * --art <dir> holds the game's cards: cover.jpg (the plain frame), wide.jpg (the lettered card), icon.jpg, sky.jpg (the headshot).
 *
 * --gate runs the pack through the gate as a showcase and the story's own checks (hwProblems): the campaign's countdowns
 * against its clock, every mission and night in the campaign's order with its countdown first, every night's ritual,
 * the favor log and its replay, the clock moving forward inside each mission, every spoken line of the screenplay in the
 * pack, no real brand in it, and the continuity ledger. --lines writes the casting sheet: every spoken line, by speaker.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gatePack, isLicensed } from '../storykit/pack/gate.ts';
import { inheritance, storykitMeta } from '../lib/storykit-build.ts';
import { PLACES } from '../storykit/pack/cities.ts';
// @ts-ignore (plain ES modules)
import { UNITS, FAVORS, problems as campaignProblems } from '../storykit/showcase/hotel-week/campaign.mjs';
// @ts-ignore
import { SCENES, spoken } from '../storykit/showcase/hotel-week/script/index.mjs';
// @ts-ignore
import { ledgerProblems } from '../storykit/showcase/hotel-week/ledger.mjs';

export const HW_ID = 'hotel-week';
export const HW_PACK = `storykit/packs/${HW_ID}.json`;
/** The game's id (fixed, as every first-party world's is). */
export const HW_GAME = 'd9f6cd0b-7501-44bc-aa0f-ef973ba5876b';
export const HW_RECORD = `deploy/migrations/${HW_ID}-story.json`;
export const HW_DIR = `deploy/migrations/${HW_ID}`;
/** The clips' lengths and how they were made (written by --export, from the world's voice folder's manifest.json). */
export const HW_VOICE = `deploy/migrations/${HW_ID}-voice.json`;
const HW_BLURB = 'Jake, the Hotel Guy, has waited thirteen years for GTA VI. He checks into the Clift for launch week, does a favour for a grocer '
  + 'on Ellis Street and wakes up famous, with Det. Doug, a friend of the city, at his door. Seven days and seven nights in the Yay Area\'s '
  + 'underworld, every drive at the wheel, in three acts. Goonstown.';
/**
 * Real brands, refused by default (HotelWeek/SUBSTITUTIONS.md): whole words, any case. The pack may say only those its
 * `licensed` names cover (the owner's written attestation, 30 Nov: GTA VI, PlayStation, Waymo, the Clift Royal Sonesta;
 * gate.ts rule 19); Reddit, the city's real police and every other brand stay refused.
 */
export const BRANDS = /\b(gta|grand theft|waymo|clift|sonesta|playstation|ps5|ps4|reddit|sfpd|nypd)\b/gi;

type Json = any;
const missionsOf = (p: Json): Json[] => (p.acts || []).flatMap((a: Json) => a.missions || []);
// (a step and every step inside it: side steps, and a ritual's beats)
const allSteps = (steps: Json[] = []): Json[] => steps.flatMap((s) => [s, ...allSteps(s?.during), ...allSteps(s?.do), ...Object.values(s?.beats || {}).flatMap((b: any) => allSteps(b))]);
/** The gate's warning on a step's own `at` (its side-step seconds): Mog City's countdown and time steps read `at` as their time. */
const AT_TIME = /^mission [A-Z0-9]+\.steps\[\d+\]: "at" only means something on a side step/;

/** The story's own checks, beyond the gate's. */
export function hwProblems(pack: Json): string[] {
  const out: string[] = [...campaignProblems(), ...ledgerProblems()];
  const ms = missionsOf(pack), ids = ms.map((m) => m.id);
  const want = UNITS.map((u: Json) => u.id);
  if (JSON.stringify(ids) !== JSON.stringify(want)) out.push(`the missions are ${ids.join(' ')}, not the campaign's ${want.join(' ')}`);
  for (const u of UNITS as Json[]) {
    const m = ms.find((x) => x.id === u.id);
    if (!m) continue;
    const first = m.steps.find((s: Json) => s.type !== 'transition');
    if (first?.type !== 'countdown' || first.at !== u.countdown) out.push(`${u.id}: its first step is not the countdown ${u.countdown}`);
    if (m.time !== `D${m.clock?.day} ${u.clock.start}`) out.push(`${u.id}: time ${m.time} is not its clock's start (D${m.clock?.day} ${u.clock.start})`);
    if (m.clock?.start !== u.clock.start) out.push(`${u.id}: clock.start ${m.clock?.start} is not the campaign's ${u.clock.start}`);
    if (u.kind === 'night' && !m.steps.some((s: Json) => s.type === 'ritual' && s.night === Number(u.id.slice(1)))) out.push(`${u.id}: no ritual step for night ${u.id.slice(1)}`);
    // (the clock only moves forward inside a mission: every time step names its day)
    const abs = (s: string) => { const d = /^D(\d) /.exec(s); const [h, mi] = s.replace(/^D\d /, '').split(':').map(Number); return (Number(d?.[1] ?? m.clock?.day) - 1) * 1440 + h * 60 + mi; };
    let t = abs(m.time);
    for (const s of allSteps(m.steps)) if (s.type === 'time') { if (!/^D\d /.test(s.at)) out.push(`${u.id}: time ${s.at} names no day`); const n = abs(s.at); if (n < t) out.push(`${u.id}: the clock goes back to ${s.at}`); t = n; }
    for (const f of u.favors || []) if (!allSteps(m.steps).some((s: Json) => s.type === 'favor' && s.id === f)) out.push(`${u.id}: favor ${f} is in the log but not played`);
  }
  const favorsPlayed = ms.flatMap((m) => allSteps(m.steps)).filter((s: Json) => s.type === 'favor' && !s.newsReplay).map((s: Json) => s.id);
  if (JSON.stringify(favorsPlayed) !== JSON.stringify(FAVORS.map((f: Json) => f.id))) out.push(`the favors played (${favorsPlayed.join(', ')}) are not the log's, in order (${FAVORS.map((f: Json) => f.id).join(', ')})`);
  if (!ms.find((m) => m.id === 'M09')?.steps.some((s: Json) => s.type === 'favor' && s.newsReplay)) out.push('M09: the favor log is not played back as the news');
  // every place named anywhere (a ritual's beats too, which the gate does not walk) is San Francisco's or the pack's own
  const known = new Set([...Object.keys(PLACES.sf), ...Object.keys(pack.places || {})]);
  const refs = (v: Json, at: string): void => { if (typeof v === 'string') { if (/^@[a-z0-9][a-z0-9_-]*$/.test(v) && !known.has(v.slice(1))) out.push(`${at}: "${v}" is not a place`); } else if (Array.isArray(v)) v.forEach((x, i) => refs(x, `${at}[${i}]`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) refs(x, `${at}.${k}`); };
  refs(pack.acts, 'acts');
  // every spoken line of the screenplay is in the pack
  const text = JSON.stringify(pack);
  for (const sc of SCENES as Json[]) for (const l of spoken(sc)) if (!text.includes(JSON.stringify(l.text).slice(1, -1))) out.push(`${sc.id}: "${l.text.slice(0, 50)}" is not in the pack`);
  // no real brand anywhere in what the build shows or says, but the names the owner licensed (`licensed`, kept out of the walk)
  const lic = pack.licensed;
  const walk = (v: Json, at: string) => { if (typeof v === 'string') { for (const m of v.matchAll(BRANDS)) if (!isLicensed(m[0], lic)) out.push(`${at}: names "${m[0]}" (a real brand the pack is not licensed to name; the build uses its substitute)`); } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`); };
  const { licensed: _licensed, ...rest } = pack;
  walk(rest, 'pack');
  return out;
}

export function hwGate() {
  const raw = JSON.parse(readFileSync(HW_PACK, 'utf8'));
  const g = gatePack(raw, { showcase: true });
  // (the gate's note on every countdown's and time step's `at`: Mog City reads it as their time, HotelWeek/CONTRACT.md)
  const atTime = g.warnings.filter((w) => AT_TIME.test(w)).length;
  g.warnings = g.warnings.filter((w) => !AT_TIME.test(w));
  return { raw, g, story: hwProblems(raw), atTime };
}

/** The casting sheet: every spoken line the gate voices, by speaker. */
export function hwLines(g: Json): string {
  const names = new Map<string, string>((g.pack?.cast || []).map((c: Json) => [c.id, c.sheet?.name || c.name || c.id]));
  const out = ['# Hotel Week: every spoken line', '', `${g.lines.length} lines, written by \`scripts/storykit-showcase-hotel.ts --lines\` (do not edit). Talk on a ride (ridealong, robotaxi \`talk\`) is not in the gate's voice plan yet: see STATUS.`, '',
    '| # | id | speaker | line |', '|---:|---|---|---|'];
  g.lines.forEach((l: Json, i: number) => out.push(`| ${i + 1} | \`${l.id}\` | ${names.get(l.who) ?? l.who} | ${String(l.text).replace(/\|/g, '\\|')} |`));
  return out.join('\n') + '\n';
}

type HwFile = { kind: 'glb' | 'phone' | 'voice' | 'art' | 'model'; name: string; hash: string; ext: string; bytes: number; src: string; meta?: Record<string, unknown> };
const sha = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const isGlb = (b: Buffer) => b.length >= 12 && b.readUInt32LE(0) === 0x46546c67;
const isOgg = (b: Buffer) => b.subarray(0, 4).toString('latin1') === 'OggS';
const isJpg = (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const isWebp = (b: Buffer) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP';

/**
 * The record and the sealed world from Mog City's local world (hw-world.mts's <dir>): every body and the key art private
 * (copied to `privateOut` as <sha256>.<ext>), every clip copied into HW_DIR/voice, the game's cards (`art`) private too.
 */
export async function hwExport(worldDir: string, artDir: string, privateOut: string | null, engineDir: string | null) {
  const { g, story } = hwGate();
  if (!g.ok || !g.pack || story.length) throw new Error(`${HW_ID} is refused: ${[...g.problems, ...story].slice(0, 5).join(' | ')}`);
  const pack = g.pack;
  const world = JSON.parse(readFileSync(join(worldDir, 'world.json'), 'utf8'));
  if (world.id !== HW_ID || world.engine !== 'mogcity-1') throw new Error(`${worldDir}/world.json is not Hotel Week's world on Mog City's engine`);
  const files: HwFile[] = [], byHash = new Map<string, HwFile>();
  if (privateOut) mkdirSync(privateOut, { recursive: true });
  const priv = (src: string, b: Buffer, ext: string) => { const h = sha(b); if (privateOut && !existsSync(join(privateOut, `${h}.${ext}`))) copyFileSync(src, join(privateOut, `${h}.${ext}`)); return h; };
  // (the bodies: "bodies/<file>.glb" anywhere in the world, each private, its address /storykit/f/<sha256>.glb)
  const body = (ref: string): string => {
    const src = realpathSync(join(worldDir, ref)), b = readFileSync(src);
    if (!isGlb(b)) throw new Error(`${ref}: not a GLB`);
    const h = priv(src, b, 'glb');
    if (!byHash.has(h)) {
      const base = basename(ref, '.glb'), phone = base.endsWith('-phone');
      const f: HwFile = { kind: phone ? 'phone' : 'glb', name: phone ? base.slice(0, -6) : base, hash: h, ext: 'glb', bytes: b.length, src: `private:${h}.glb` };
      // (one row per kind and name: a second file under a taken name keeps its own whole name)
      if (files.some((x) => x.kind === f.kind && x.name === f.name)) f.name = base + '-' + h.slice(0, 8);
      files.push(f); byHash.set(h, f);
    }
    return `/storykit/f/${h}.glb`;
  };
  const walk = (v: any): any => {
    if (typeof v === 'string') return /^bodies\/[A-Za-z0-9._-]+\.glb$/.test(v) ? body(v) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) if (k !== 'voice' || v !== world) v[k] = walk(v[k]); return v; }
    return v;
  };
  walk(world);
  // (the key art: private, beside the world at /storykit/f/, so its address is the bare <sha256>.webp Mog City's
  // index.html mcTitleArt reads relative to the world's own)
  if (world.titleArt) for (const k of ['land', 'port', 'fold']) {
    const ref = world.titleArt[k]; if (typeof ref !== 'string') continue;
    const src = realpathSync(join(worldDir, ref)), b = readFileSync(src);
    if (!isWebp(b)) throw new Error(`${ref}: not a WebP`);
    const h = priv(src, b, 'webp');
    if (!byHash.has(h)) { const f: HwFile = { kind: 'art', name: `title-${k}.webp`, hash: h, ext: 'webp', bytes: b.length, src: `private:${h}.webp` }; files.push(f); byHash.set(h, f); }
    world.titleArt[k] = `${h}.webp`;
  }
  // (the voices: each clip the world plays, copied into HW_DIR/voice, its address /storykit/f/<sha256>.ogg)
  const V = world.voice;
  if (!V || V.dir !== 'voice/' || !V.clips) throw new Error(`${worldDir}/world.json has no voice (build it with its clips)`);
  const vdir = join(worldDir, 'voice'), man = JSON.parse(readFileSync(join(vdir, 'manifest.json'), 'utf8'));
  mkdirSync(`${HW_DIR}/voice`, { recursive: true });
  const clips: Record<string, unknown> = {}, keep: Record<string, unknown> = {};
  for (const [clip, c] of Object.entries<any>(V.clips).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{8}$/.test(clip)) throw new Error(`voice: a bad clip name ${clip}`);
    const src = join(vdir, `${clip}.ogg`), b = readFileSync(src);
    if (!isOgg(b)) throw new Error(`${src}: not an Ogg file`);
    if (!(c.secs > 0 && c.secs <= 120)) throw new Error(`${clip}: no length`);
    const dst = `${HW_DIR}/voice/${clip}.ogg`;
    if (!existsSync(dst) || sha(readFileSync(dst)) !== sha(b)) copyFileSync(src, dst);
    const h = sha(b), who = man.clips?.[clip]?.who;
    const f: HwFile = { kind: 'voice', name: `${clip}.ogg`, hash: h, ext: 'ogg', bytes: b.length, src: dst, meta: { codec: 'opus', secs: c.secs, ...(typeof who === 'string' ? { who } : {}) } };
    files.push(f);
    clips[clip] = { file: f.name, url: `/storykit/f/${h}.ogg`, bytes: b.length, secs: c.secs };
    keep[clip] = { secs: c.secs, ...(typeof who === 'string' ? { who } : {}) };
  }
  for (const f of readdirSync(`${HW_DIR}/voice`)) if (!keep[f.replace(/\.ogg$/, '')]) unlinkSync(`${HW_DIR}/voice/${f}`);
  world.voice = { model: V.model, cast: V.cast, lines: V.lines, clips };
  const left = JSON.stringify(world).match(/"(bodies|title|voice)\/[^"]*"/);
  if (left) throw new Error(`the world still names a local file: ${left[0]}`);
  // (the purchased models Mog City draws for this world, Det. Doug's interceptor and Room 1412 (Fab Standard License: use in
  // the game, no redistribution): in no public repository; the engine names each by SHA-256 (its wagmi/storyrun/private-files.js
  // PRIVATE_FILES) and fetches it from the world's origin, /storykit/f/<sha256>.glb. Private files of the world's draft, so
  // the store serves them; read from the engine checkout's assets/ (--engine), checked against the engine's own hash)
  if (!engineDir) throw new Error('--engine <MogCity checkout> is needed: its private-files.js names the purchased models');
  const { PRIVATE_FILES } = await import(join(realpathSync(engineDir), 'wagmi/storyrun/private-files.js'));
  for (const [rel, want] of Object.entries<string>(PRIVATE_FILES)) {
    const src = join(engineDir, 'assets', rel), b = readFileSync(src);
    if (!isGlb(b) || sha(b) !== want) throw new Error(`${src}: not the GLB private-files.js names (${want.slice(0, 12)})`);
    const h = priv(src, b, 'glb');
    if (!byHash.has(h)) { const f: HwFile = { kind: 'model', name: rel, hash: h, ext: 'glb', bytes: b.length, src: `private:${h}.glb` }; files.push(f); byHash.set(h, f); }
  }
  // (the game's cards, private: cover (the plain frame), wide (the lettered card), icon, sky (the headshot))
  const art: Record<string, { hash: string; bytes: number; src: string }> = {};
  for (const k of ['cover', 'wide', 'icon', 'sky']) {
    const src = join(artDir, `${k}.jpg`), b = readFileSync(src);
    if (!isJpg(b)) throw new Error(`${src}: not a JPEG`);
    const h = priv(src, b, 'jpg');
    art[k] = { hash: h, bytes: b.length, src: `private:${h}.jpg` };
  }
  const worldBytes = JSON.stringify(world);
  const meta = storykitMeta(pack, { tagline: pack.tagline, blurb: HW_BLURB, people: [], brands: [] }, inheritance(pack, g.lines, null), '');
  Object.assign(meta.storykit as Record<string, unknown>, { showcase: true, credit: (pack.credits?.lines ?? []).join(' ') });
  // (link only, the owner, 1 Dec: hidden from every list, playable by anyone with the link: lib/analytics.ts setVisibility 'link')
  Object.assign(meta as Record<string, unknown>, { unlisted: 1 });
  files.sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const record = { v: 1, id: HW_GAME, slug: HW_ID, pack, meta, world: { hash: sha(worldBytes), bytes: Buffer.byteLength(worldBytes) }, art, files };
  const voiceRec = { v: 1, model: man.model, loudness: man.loudness, credit: man.credit, clips: keep };
  return { record: JSON.stringify(record) + '\n', world: worldBytes, voice: JSON.stringify(voiceRec, null, 1) + '\n', files, art };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const ei = args.indexOf('--export');
  if (ei >= 0) {
    const ai = args.indexOf('--art'), pi = args.indexOf('--private-out'), ni = args.indexOf('--engine');
    if (ai < 0 || ni < 0) { console.error('--export <world dir> needs --art <dir of cover.jpg, wide.jpg, icon.jpg, sky.jpg> and --engine <MogCity checkout>'); process.exit(2); }
    const w = await hwExport(args[ei + 1], args[ai + 1], pi >= 0 ? args[pi + 1] : null, ni >= 0 ? args[ni + 1] : null);
    mkdirSync(HW_DIR, { recursive: true });
    writeFileSync(HW_RECORD, w.record); writeFileSync(`${HW_DIR}/world.json`, w.world); writeFileSync(HW_VOICE, w.voice);
    const rec = JSON.parse(w.record), priv = rec.files.filter((f: HwFile) => f.src.startsWith('private:'));
    console.log(`wrote ${HW_RECORD}, ${HW_DIR}/world.json, ${HW_VOICE}: ${rec.files.filter((f: HwFile) => f.kind === 'glb' || f.kind === 'phone').length} bodies, ${rec.files.filter((f: HwFile) => f.kind === 'model').length} purchased models, ${rec.files.filter((f: HwFile) => f.kind === 'voice').length} clips, world ${rec.world.bytes} bytes (${rec.world.hash.slice(0, 12)})`);
    console.log(JSON.stringify({ private: [...priv.map((f: HwFile) => ({ name: `${f.kind}:${f.name}`, file: `${f.hash}.${f.ext}`, bytes: f.bytes })), ...Object.entries<any>(rec.art).map(([k, a]) => ({ name: `card:${k}`, file: `${a.hash}.jpg`, bytes: a.bytes }))] }));
    process.exit(0);
  }
  const { g, story, atTime } = hwGate();
  if (args.includes('--gate')) {
    const talk = missionsOf(g.pack || {}).flatMap((m) => allSteps(m.steps)).reduce((n: number, s: Json) => n + (s.talk?.length || 0), 0);
    const inBeats = missionsOf(g.pack || {}).flatMap((m) => m.steps.filter((s: Json) => s.type === 'ritual')).reduce((n: number, r: Json) => n + JSON.stringify(r.beats || {}).split('"text":').length - 1 + JSON.stringify(r.beats || {}).split('"line":').length - 1, 0);
    console.log(JSON.stringify({ ok: g.ok && !story.length, gate: { ok: g.ok, problems: g.problems, warnings: g.warnings, timeAtNotes: atTime, clamped: g.clamped.length, lines: g.lines.length },
      story: { ok: !story.length, problems: story }, rideTalk: talk, ritualLines: inBeats }, null, 1));
    process.exit(g.ok && !story.length ? 0 : 1);
  }
  const li = args.indexOf('--lines');
  if (li >= 0) { writeFileSync(args[li + 1], hwLines(g)); console.log(`wrote ${args[li + 1]}: ${g.lines.length} lines`); process.exit(0); }
  console.error('usage: storykit-showcase-hotel.ts --gate | --lines <LINES.md>');
  process.exit(2);
}
