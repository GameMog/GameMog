/**
 * The owner's publish of a story draft built on /create whose publish was refused (2 Dec: Home Court, a Fayetteville
 * Create refused by the phone gate for Lyle's phone textures, which no longer refuse a world). The same request the
 * Create page's Publish button sends (POST /api/games { draftId }), signed as the owner's session, so it works whatever
 * the Story Kit switch (STORYKIT=owner opens publishing to the owner only), from the owner's Mac:
 *
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-publish-draft.ts --draft <GameMog draft id>
 *        [--site https://gamemog.com] [--creator <the name shown as "Created by">]
 *
 * The draft id is the drafts table's (data/gamemog.db on the server: the row whose meta's title is the world's). Its
 * store draft must still be there (a store draft not published is kept 24 hours after it was last touched; a refused
 * publish touches it): a 410 says it is gone, and the world is built again on /create. The owner's session is signed
 * here from ADMIN_PASSWORD in the environment or .env.local, never printed. Once published, the phone copies are made
 * again within the phone budget by scripts/storykit-phone-bodies.ts --slug <slug> --site <site>.
 */
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const arg = (k: string, d?: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const draft = arg('draft'), site = (arg('site', 'https://gamemog.com') as string).replace(/\/$/, ''), creator = arg('creator');
if (!draft || !/^[0-9a-f-]{36}$/.test(draft)) { console.error('--draft <the GameMog draft id, a UUID>'); process.exit(2); }

let pw = process.env.ADMIN_PASSWORD ?? '';
if (!pw && existsSync('.env.local')) pw = /^ADMIN_PASSWORD=(.*)$/m.exec(readFileSync('.env.local', 'utf8'))?.[1]?.trim().replace(/^["']|["']$/g, '') ?? '';
if (pw.length < 12) { console.error('ADMIN_PASSWORD (the site\'s owner password) is needed, in the environment or .env.local'); process.exit(2); }
const exp = Math.floor(Date.now() / 1000) + 3600;
const cookie = `gm_admin=v1.${exp}.${createHmac('sha256', `gamemog-admin:${pw}`).update(`v1.${exp}`).digest('hex')}`;

const r = await fetch(`${site}/api/games`, { method: 'POST', headers: { cookie, origin: site, 'content-type': 'application/json' }, body: JSON.stringify({ draftId: draft, ...(creator ? { creator } : {}) }) });
const j = await r.json().catch(() => ({})) as { slug?: string; error?: string; problems?: string[] };
console.log(r.status, JSON.stringify(j));
if (!r.ok) process.exit(1);
console.log(`published: ${site}/g/${j.slug}\nnext, its phone copies within budget: node --import ./scripts/ts-resolve.mjs scripts/storykit-phone-bodies.ts --slug ${j.slug} --site ${site}`);
