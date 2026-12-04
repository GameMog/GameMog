#!/usr/bin/env node
// Goonstown V2.1: the R1 DEMO world, a LOCAL test world (never committed, never in the live story): a built Goonstown world
// (hw-world.mts's output, e.g. the live C3.3 worktree's tools/storyrun/test-packs/hotel-week/world.json) with one more
// unit, R1 "Market Street Smash", the `rampage` step (wagmi/storyrun/rampage.js) played as Jake at the wheel of Doug's
// unmarked black coupe, Doug beside him coaching (badly), from Market & 4th into the Stockton tunnel, the crash-and-switch
// past it. Its lines are text placeholders (no new voice renders). Its bodies, voices and title are the source world's
// own folders, linked (symlinks: the private files are never copied into the repo).
//   node tools/storyrun/rampage-demo.mjs [--from <world.json>] [--out tools/storyrun/test-packs/goonstown-r1]
// Play (dev only):
//   node tools/serve.mjs 6461 127.0.0.1
//   http://127.0.0.1:6461/?city=sf&pack=/tools/storyrun/test-packs/goonstown-r1/world.json&nogate&mission=R1
import { readFileSync, writeFileSync, mkdirSync, existsSync, symlinkSync, unlinkSync, lstatSync, realpathSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const FROM = path.resolve(opt('from', '../MogCity-c33live/tools/storyrun/test-packs/hotel-week/world.json'));
const OUT = path.resolve(opt('out', 'tools/storyrun/test-packs/goonstown-r1'));
const world = JSON.parse(readFileSync(FROM, 'utf8'));
mkdirSync(OUT, { recursive: true });

// (the player's start on Market St east of the store, facing west: rampage.js RAMPAGE_SITES['market-4th'] start)
const A = [-222, 221], B = [-332, 330], u = 0.42, L = Math.hypot(B[0] - A[0], B[1] - A[1]);
const w = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], M = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u], h = Math.atan2(w[0], w[1]);
const S = [M[0] - w[0] * 48 - Math.cos(h) * 3.2, M[1] - w[1] * 48 + Math.sin(h) * 3.2];
world.places = { ...(world.places || {}), 'r1-market': { at: [+S[0].toFixed(1), +S[1].toFixed(1), +(h * 180 / Math.PI).toFixed(1)], name: 'Market St at Fourth' } };

// R1: Doug "coaching" badly on purpose, then the radio at the tunnel's mouth (STORY-V2-OUTLINE R1, D3). Placeholders.
const R1 = {
  id: 'R1', title: 'Market Street Smash', vehicle: 'doug-car', start: '@r1-market', time: 'D2 14:58',
  clock: { day: 2, start: '14:58', end: '15:20', light: 'afternoon' }, card: 'slam', city: 'San Francisco',
  stakes: 'The Goon Squad hits Market Street.', passLine: 'Four-David. Lost visual.',
  steps: [
    { type: 'time', at: 'D2 14:58', blend: 0, light: 'afternoon', id: 'r1-time' },
    { type: 'rampage', id: 'r1', anchor: 'market-4th', act: 'smash', car: 'kastell', switchTo: 'goon-blue', crew: ['Jay', 'Duke'], playAs: 'jake', passenger: 'Det. Doug', goal: 'chase', cap: 120,
      lines: [
        { who: 'Det. Doug', at: 'smash', text: '[placeholder] Oh, come on. In daylight?' },
        { who: 'Det. Doug', at: 1.5, text: "[placeholder] Easy. Don't tailgate him, it's rude." },
        { who: 'Jake', at: 7, text: "[placeholder] He's going the wrong way!" },
        { who: 'Det. Doug', at: 10, text: '[placeholder] Then let him. Give him the lane. Give him the lane!' },
        { who: 'Det. Doug', at: 17, text: "[placeholder] Signal. You didn't signal." },
        { who: 'Det. Doug', at: 24, text: '[placeholder] Brake! No. Gas. Brake.' },
        { who: 'Det. Doug', at: 'mouth', text: 'Four-David, lost visual.', radio: true },
        { who: 'Jake', at: 'end', text: "[placeholder] He's right there, Doug." },
      ],
      outcomes: { kept: { flags: ['r1_saw_doug_let_go'], meters: { doug: -1 } }, lost: { flags: ['r1_lost_them'], meters: { doug: 1 } } } },
    { type: 'say', who: 'Det. Doug', text: '[placeholder] Tunnel eats the radio. Happens all the time.', id: 'r1-after' },
  ],
};
world.missions = world.missions.filter((m) => m.id !== 'R1');
const i4 = world.missions.findIndex((m) => m.id === 'M04');
world.missions.splice(i4 + 1, 0, R1);
for (const act of world.acts || []) if (act.order?.includes('M04') && !act.order.includes('R1')) act.order.splice(act.order.indexOf('M04') + 1, 0, 'R1');
writeFileSync(path.join(OUT, 'world.json'), JSON.stringify(world));
// (the source world's bodies, voices and title, linked)
const src = path.dirname(FROM);
for (const k of ['bodies', 'voice', 'title']) {
  const from = path.join(src, k); if (!existsSync(from)) continue;
  const to = path.join(OUT, k); try { if (lstatSync(to)) unlinkSync(to); } catch {}
  symlinkSync(realpathSync(from), to);
}
console.log(JSON.stringify({ out: path.relative(process.cwd(), path.join(OUT, 'world.json')), from: FROM, start: world.places['r1-market'], missions: world.missions.length }));
