/**
 * The lists (the owner, 2 Dec 2026: "only the homepage is curated, everything else should show raw data/all games";
 * docs/RULES.md "Lists"). Three throwaway games in this checkout's database, one of each state (Live, Link only, Only
 * me), a Mog of each under the Live one, removed afterwards. Checked: the homepage's list (lib/db.ts listHomepageGames)
 * is Live only; every other list (listOpenGames, the charts' sorts with New Releases among them, a game's Mogs, its
 * family, the Mog counts) is Live and Link only, never Only me; and no page but the homepage reads the homepage's list.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { db, listHomepageGames, listOpenGames, mogsOf, familyByRoot, tileStats } from '../lib/db.ts';
import { sortGames } from '../lib/catalog.ts';

type Ok = (name: string, cond: boolean, detail?: string) => void;
const ROOT = path.resolve(new URL('..', import.meta.url).pathname);

export function runListsChecks(ok: Ok) {
  const tag = randomUUID().slice(0, 8), t = Date.now() + 60_000;
  const ids = { live: `lists-live-${tag}`, link: `lists-link-${tag}`, owner: `lists-owner-${tag}`, mogLink: `lists-moglink-${tag}`, mogOwner: `lists-mogowner-${tag}` };
  const add = (id: string, hidden: number, meta: Record<string, unknown>, at: number, parent: string | null = null) =>
    db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, hidden, parent_id, root_id, generation, new_release)
      VALUES (?, ?, ?, '', '', 'endless', '{}', NULL, 0, ?, 'world', '', ?, ?, ?, ?, ?, 0)`).run(id, id, `Lists check ${id}`, at, JSON.stringify(meta), hidden, parent, parent, parent ? 1 : 0);
  try {
    add(ids.live, 0, {}, t);
    add(ids.link, 1, { unlisted: 1 }, t + 1);
    add(ids.owner, 1, {}, t + 2);
    add(ids.mogLink, 1, { unlisted: 1 }, t + 3, ids.live);
    add(ids.mogOwner, 1, {}, t + 4, ids.live);
    const home = new Set(listHomepageGames(5000).map((g) => g.id)), open = listOpenGames(5000), openIds = new Set(open.map((g) => g.id));
    ok('the homepage\'s list is Live games only (the owner curates it)', home.has(ids.live) && !home.has(ids.link) && !home.has(ids.owner) && !home.has(ids.mogLink));
    ok('every other list is every game a visitor can open: Live and Link only, never Only me', openIds.has(ids.live) && openIds.has(ids.link) && openIds.has(ids.mogLink) && !openIds.has(ids.owner) && !openIds.has(ids.mogOwner));
    ok('the raw list is newest first', open.findIndex((g) => g.id === ids.mogLink) < open.findIndex((g) => g.id === ids.link) && open.findIndex((g) => g.id === ids.link) < open.findIndex((g) => g.id === ids.live));
    const stats = tileStats(), homeStats = tileStats({ homepage: true });
    const newest = sortGames(open, 'up-and-coming', stats).map((g) => g.id);
    ok('New Releases (/charts/up-and-coming) lists a new Link only world the owner never ticked', newest.includes(ids.link) && newest.includes(ids.live) && !newest.includes(ids.owner));
    ok('New Mogs lists a Link only Mog, not an Only me one', sortGames(open, 'new-mogs', stats).some((g) => g.id === ids.mogLink) && !sortGames(open, 'new-mogs', stats).some((g) => g.id === ids.mogOwner));
    ok('a game\'s Mogs and its family hold its Link only Mog, not its Only me one', mogsOf(ids.live).map((g) => g.id).join() === ids.mogLink
      && familyByRoot(ids.live).map((g) => g.id).sort().join() === [ids.live, ids.mogLink].sort().join());
    ok('a tile counts the Mogs its list can show (the homepage\'s: Live only)', stats[ids.live]?.mogs === 1 && (homeStats[ids.live]?.mogs ?? 0) === 0, `${stats[ids.live]?.mogs} / ${homeStats[ids.live]?.mogs ?? 0}`);
  } finally {
    for (const id of Object.values(ids)) db.prepare('DELETE FROM games WHERE id = ?').run(id);
  }
  ok('its throwaway games are gone', !Object.values(ids).some((id) => db.prepare('SELECT 1 FROM games WHERE id = ?').get(id)));

  // (static: the homepage's list is read by the homepage alone; the old catch-all listGames is gone)
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f)) files.push(p); } };
  walk(path.join(ROOT, 'app')); walk(path.join(ROOT, 'lib'));
  const readers = files.filter((f) => /\blistHomepageGames\b/.test(readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f)).filter((f) => f !== 'lib/db.ts');
  const old = files.filter((f) => /\blistGames\b/.test(readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  ok('only the homepage (app/page.tsx) reads the curated list, and nothing reads the old listGames', readers.join() === 'app/page.tsx' && !old.length, [...readers, ...old].join(', '));
}
