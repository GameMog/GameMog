/**
 * Story Kit: Hotel Week, GameMog's fourth showcase story world and its first in Mog City's San Francisco (sf-mogcity-1).
 * Like Mandi's Revenge (scripts/storykit-showcase-mandi.ts) it is a hand-written pack in the repo
 * (storykit/packs/hotel-week.json, written by storykit/showcase/hotel-week/gen.mjs from the screenplay in script/ and the
 * campaign in campaign.mjs; listed in SHOWCASE_PACKS). Nothing about it is published: no migration, no record (the owner's
 * rule for the night of 30 Nov: nothing Hotel Week goes live).
 *
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --gate
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --lines <LINES.md>
 *
 * --gate runs the pack through the gate as a showcase and the story's own checks (hwProblems): the campaign's countdowns
 * against its clock, every mission and night in the campaign's order with its countdown first, every night's ritual,
 * the favor log and its replay, the clock moving forward inside each mission, every spoken line of the screenplay in the
 * pack, no real brand in it, and the continuity ledger. --lines writes the casting sheet: every spoken line, by speaker.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gatePack, isLicensed } from '../storykit/pack/gate.ts';
import { PLACES } from '../storykit/pack/cities.ts';
// @ts-ignore (plain ES modules)
import { UNITS, FAVORS, problems as campaignProblems } from '../storykit/showcase/hotel-week/campaign.mjs';
// @ts-ignore
import { SCENES, spoken } from '../storykit/showcase/hotel-week/script/index.mjs';
// @ts-ignore
import { ledgerProblems } from '../storykit/showcase/hotel-week/ledger.mjs';

export const HW_ID = 'hotel-week';
export const HW_PACK = `storykit/packs/${HW_ID}.json`;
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

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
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
