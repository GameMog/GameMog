/**
 * Mandi's Revenge's card art in the platform's lettering (deploy/migrate.mjs 2026-11-28-mandis-revenge-art; docs/RULES.md
 * 1l). Part of `npm run check`; alone:
 *   node --import ./scripts/ts-resolve.mjs scripts/mandis-revenge-art-check.ts
 * The owner (28 Nov, the homepage's New Releases): "thumbnail needs to be rebuilt and lettering should be same size as
 * other homepage titles". The card of 27 Nov was lettered by hand (a 116 px title where the platform's lockup sets 156),
 * so the shipped art is held to the lockup itself: the lockup is set again (lib/story-art.ts storyKeyArt: the record's
 * title and tag line over a flat dark frame), and every pixel well inside one of its white or gold shapes (the letters,
 * the rule, the tag line) must be the same ink in the shipped card and icon. A title of another size, in another place,
 * or with another rule or tag line fails, whatever the picture: the card of 27 Nov does. The cover is the plain frame
 * (none of that lettering) and never the card byte for byte (titleStoryArt would letter such a pair again).
 * Then the migration, on a fresh copy of deploy/seed.db.gz in a temporary folder: it waits while the game is not there;
 * on the art gamemog.com has it swaps the cover, the card and the icon and nothing else; run again it is "already
 * there"; the bridge jump a fresh disk has as its card is swapped too; art changed since by hand is left alone.
 * Nothing touches data/.
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { storyKeyArt } from '../lib/story-art.ts';

type Ok = (name: string, cond: boolean, detail?: string) => void;
type Migration = { id: string; async?: boolean; run: (db: unknown, p: string) => unknown };
type Art = { was: Record<string, string[]>; now: Record<string, string> };
const ID = '2026-11-28-mandis-revenge-art', PUB_ID = '2026-11-27-mandis-revenge', DIR = 'deploy/migrations';
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
/** The files the earlier Mandi's Revenge migrations name by their SHA-256 (replaced in place, those migrations would throw at every boot of a fresh disk). */
const PINNED: Record<string, string> = {
  'mandis-revenge-wide.jpg': '20692d5893901b012d883efb9eed2349a12b259584ecb2bcf85342a5dc4d2f2d',
  'mandis-revenge-wide-2.jpg': '4002bc72021083b902d8cc93879a1d9b02ad8af4370e411b48cdfc10960fbe8a',
  'mandis-revenge-wide-3.jpg': '292c39e399752cd583cb99bc8976432491dc15ef16421573adb0e8f5a2024440',
  'mandis-revenge-icon.jpg': '8cd9bed792026ef0ec1081332c4c57e01804081df359fbac1a691724ceb2f761',
};

/** A pixel of the lockup's ink: 1 the white, 2 the gold, 0 neither. */
const ink = (r: number, g: number, b: number) => (r >= 232 && g >= 232 && b >= 232 ? 1 : r >= 225 && g >= 165 && g <= 235 && b <= 125 && r - b >= 110 ? 2 : 0);

/** Of the pixels well inside the lockup's ink in `ref` (the lockup over a flat dark frame), the share that are the same ink in `art`. */
async function lettered(ref: Uint8Array, art: Uint8Array): Promise<{ share: number; n: number }> {
  const [a, b] = await Promise.all([ref, art].map((x) => sharp(x).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return { share: 0, n: 0 };
  const w = a.info.width, h = a.info.height, k = new Uint8Array(w * h);
  for (let p = 0, i = 0; p < w * h; p++, i += 3) k[p] = ink(a.data[i], a.data[i + 1], a.data[i + 2]);
  let n = 0, hit = 0;
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const p = y * w + x, c = k[p];
    if (!c) continue;
    // (well inside: a JPEG rings at an edge, and the picture shows through an edge's soft pixels)
    let inside = true;
    for (let dy = -2; dy <= 2 && inside; dy++) for (let dx = -2; dx <= 2; dx++) if (k[p + dy * w + dx] !== c) { inside = false; break; }
    if (!inside) continue;
    n++;
    if (ink(b.data[p * 3], b.data[p * 3 + 1], b.data[p * 3 + 2]) === c) hit++;
  }
  return { share: n ? hit / n : 0, n };
}

export async function runMandiArtChecks(ok: Ok) {
  console.log('\nMandi\'s Revenge\'s card art in the platform\'s lettering (deploy/migrate.mjs ' + ID + ')');
  const { MIGRATIONS, MR_ART } = await import('../deploy/migrate.mjs') as { MIGRATIONS: Migration[]; MR_ART: Art };
  const iPub = MIGRATIONS.findIndex((m) => m.id === PUB_ID), iM = MIGRATIONS.findIndex((m) => m.id === ID), M = MIGRATIONS[iM];
  ok('the art is one migration of its own, async, after the publish', iPub >= 0 && iM > iPub && !!M?.async, `${iPub} ${iM}`);
  if (!M) return;
  const file = (name: string) => readFileSync(path.join(DIR, name));
  ok('the files the earlier migrations name by SHA-256 are as they were (new art is new files, never theirs replaced)',
    Object.entries(PINNED).every(([f, h]) => sha(file(f)) === h) && Object.values(MR_ART.now).every((f) => !(f in PINNED) && !Object.values(MR_ART.was).flat().includes(f)));
  const now = Object.fromEntries(Object.entries(MR_ART.now).map(([k, f]) => [k, file(f)])) as Record<'cover' | 'art_wide' | 'art_icon', Buffer>;
  const dims = await Promise.all([now.cover, now.art_wide, now.art_icon].map(async (b) => { const m = await sharp(b).metadata(); return `${m.format} ${m.width}x${m.height}`; }));
  ok('the cover and the card are 1280x720 JPEGs, the icon 512x512', dims.join(', ') === 'jpeg 1280x720, jpeg 1280x720, jpeg 512x512', dims.join(', '));

  // the platform's lockup, set again for this game: its title and tag line over a flat dark frame
  const R = JSON.parse(readFileSync(path.join(DIR, 'mandis-revenge-story.json'), 'utf8'));
  const flat = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 24, g: 26, b: 34 } } }).jpeg({ quality: 90 }).toBuffer();
  const ref = await storyKeyArt({ wide: await flat(1280, 720), square: await flat(512, 512) }, R.meta.title, R.pack.kicker);
  ok('the lockup sets the record\'s title and tag line', !!ref && typeof R.pack.kicker === 'string' && R.pack.kicker.length > 0, `${R.meta.title} / ${R.pack.kicker}`);
  if (!ref) return;
  const [wide, icon, cover, old] = await Promise.all([lettered(ref.wide, now.art_wide), lettered(ref.icon, now.art_icon), lettered(ref.wide, now.cover), lettered(ref.wide, file('mandis-revenge-wide-3.jpg'))]);
  const pc = (x: { share: number; n: number }) => `${(100 * x.share).toFixed(1)}% of ${x.n} px`;
  ok('the card\'s lettering is the platform\'s lockup: its size, its place, its rule and its tag line (the owner: "same size as other homepage titles")', wide.n > 30_000 && wide.share >= 0.985, pc(wide));
  ok('... and the icon\'s is the lockup\'s stacked title', icon.n > 5_000 && icon.share >= 0.985, pc(icon));
  ok('... the card it replaces, lettered by hand at 116 px, is not (the check can tell)', old.share < 0.75, pc(old));
  ok('the cover is the plain frame: none of that lettering, and never the card byte for byte', cover.share < 0.2 && !now.cover.equals(now.art_wide), pc(cover));

  const dir = mkdtempSync(path.join(tmpdir(), 'mr-art-')), p = path.join(dir, 'gamemog.db');
  const run = async (d: DatabaseSync) => { d.exec('BEGIN'); try { const n = String(await M.run(d, p)); d.exec('COMMIT'); return n; } catch (e) { d.exec('ROLLBACK'); return `threw: ${(e as Error).message}`; } };
  try {
    writeFileSync(p, gunzipSync(readFileSync('deploy/seed.db.gz')));
    const db = new DatabaseSync(p);
    if (!(db.prepare('PRAGMA table_info(games)').all() as { name: string }[]).some((c) => c.name === 'art_avatar')) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
    const live = { cover: file('mandis-revenge-cover.jpg'), art_wide: file('mandis-revenge-wide-3.jpg'), art_icon: file('mandis-revenge-icon.jpg') }, sky = file('mandis-revenge-sky.jpg');
    const meta = JSON.stringify({ mode: 'storykit', storykit: { pack: randomUUID(), packId: 'mandis-revenge', showcase: true, world: 'a'.repeat(64) } });
    const seed = (art: Record<string, Uint8Array>, m = meta, slug = 'mandis-revenge') => db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, created_at, meta, hidden, cover, art_wide, art_icon, art_avatar)
      VALUES (?, ?, 'Mandi''s Revenge', 'a tagline', 'a blurb', 'endless', '{}', ?, ?, 1, ?, ?, ?, ?)`).run(randomUUID(), slug, Date.now(), m, art.cover, art.art_wide, art.art_icon, sky);
    const row = (slug = 'mandis-revenge') => db.prepare('SELECT title, tagline, blurb, meta, hidden, cover, art_wide, art_icon, art_avatar FROM games WHERE slug = ?').get(slug) as any;
    const same = (a: Uint8Array | null, b: Uint8Array) => !!a && Buffer.from(a).equals(b);
    const isNow = (r: any, keys = ['cover', 'art_wide', 'art_icon']) => keys.every((k) => same(r[k], now[k as keyof typeof now]));

    // (a game at the address that is not the showcase is never the migration's)
    seed(live, JSON.stringify({ mode: 'storykit', storykit: { pack: randomUUID(), world: 'b'.repeat(64) } }));
    const wait = await run(db), other = row();
    ok('while the showcase is not in the database it waits (unrecorded), and another game at the address is left alone', /^threw: waiting: /.test(wait) && same(other.cover, live.cover) && same(other.art_wide, live.art_wide), wait);
    db.prepare("DELETE FROM games WHERE slug = 'mandis-revenge'").run();

    seed(live);
    const note = await run(db), r = row();
    ok('on the art gamemog.com has it swaps the cover, the card and the icon', isNow(r) && /cover, art_wide, art_icon/.test(note), note);
    ok('... and nothing else: her headshot, the title, the words, the world and hidden stay', same(r.art_avatar, sky) && r.title === 'Mandi\'s Revenge' && r.tagline === 'a tagline' && r.blurb === 'a blurb' && r.meta === meta && r.hidden === 1);
    const again = await run(db);
    ok('run again it is "already there"', /^already there/.test(again) && isNow(row()), again);

    db.prepare("DELETE FROM games WHERE slug = 'mandis-revenge'").run();
    seed({ ...live, art_wide: file('mandis-revenge-wide.jpg') });
    const fresh = await run(db);
    ok('a fresh disk\'s card (the bridge jump the publish writes) is swapped too', isNow(row()), fresh);

    db.prepare("DELETE FROM games WHERE slug = 'mandis-revenge'").run();
    const mine = await sharp({ create: { width: 1280, height: 720, channels: 3, background: { r: 200, g: 60, b: 50 } } }).jpeg({ quality: 80 }).toBuffer();
    seed({ ...live, art_wide: mine });
    const part = await run(db), r2 = row();
    ok('a card changed since by hand is left alone, the cover and the icon still swapped', same(r2.art_wide, mine) && isNow(r2, ['cover', 'art_icon']) && /left alone: its art_wide/.test(part), part);
    db.prepare('UPDATE games SET cover = ?, art_icon = ? WHERE slug = ?').run(mine, mine, 'mandis-revenge');
    const none = await run(db), r3 = row();
    ok('with all of its art changed since it is left alone', /^left alone/.test(none) && same(r3.cover, mine) && same(r3.art_wide, mine) && same(r3.art_icon, mine), none);
    db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failures = 0;
  await runMandiArtChecks((name, cond, detail = '') => { if (!cond) failures++; console.log(`${cond ? '  ok  ' : 'FAIL  '}${name}${detail ? `: ${detail}` : ''}`); });
  console.log(`\n${failures ? `${failures} FAILED` : 'all Mandi\'s Revenge art checks passed'}\n`);
  process.exit(failures ? 1 : 0);
}
