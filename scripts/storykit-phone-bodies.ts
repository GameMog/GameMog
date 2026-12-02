/**
 * The phone copies of a published story world's bodies (phone-ready story worlds, Workstream C1: the backfill for
 * worlds sealed before the work page made phone copies, Mandi's Revenge first). On the owner's Mac (the forge's glTF
 * toolbox, scripts/forge/paths.mjs FORGE_TOOLBOX_DIR):
 *
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-phone-bodies.ts --slug <slug> [--site http://localhost:3939]
 *        [--out <dir>] [--dry]
 *
 *   1. reads the world the game page plays (/g/<slug>/play names it: /storykit/f/<sha256>.json on --site)
 *   2. downloads every body it draws (cast and hero glb), makes each one's phone copy (scripts/forge/phone.mjs
 *      phoneDiet: textures at most 1,024 px and within the phone gate's GPU budget, clothes and shoes simplified, the
 *      face untouched, diet() at 1.5 MB)
 *   3. --dry: writes them to --out (default scripts/.scratch/phone-bodies/<slug>/) and stops; else posts them to
 *      --site's POST /api/storykit/admin/phones (owner only: the owner's session, signed here from ADMIN_PASSWORD in the
 *      environment or .env.local, never printed), which stores them and seals the world again with glbPhone.
 *
 * A body's phone copy is made from its stored bytes alone, so the same body always gives the same copy. Premium bodies
 * (Mandi's) are never written into this repo: --out is git-ignored scratch.
 */
import { createHash, createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (k: string, d?: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const slug = arg('slug'), site = (arg('site', 'http://localhost:3939') as string).replace(/\/$/, ''), dry = process.argv.includes('--dry');
if (!slug || !/^[a-z0-9-]{1,80}$/.test(slug)) { console.error('--slug <a published story world\'s slug>'); process.exit(2); }
const out = arg('out', path.join('scripts/.scratch/phone-bodies', slug)) as string;
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const MB = (n: number) => (n / 1048576).toFixed(2);

function ownerCookie(): string {
  let pw = process.env.ADMIN_PASSWORD ?? '';
  if (!pw && existsSync('.env.local')) pw = /^ADMIN_PASSWORD=(.*)$/m.exec(readFileSync('.env.local', 'utf8'))?.[1]?.trim().replace(/^["']|["']$/g, '') ?? '';
  if (pw.length < 12) throw new Error('ADMIN_PASSWORD (the site\'s owner password) is needed to post the phone copies; or use --dry');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `gm_admin=v1.${exp}.${createHmac('sha256', `gamemog-admin:${pw}`).update(`v1.${exp}`).digest('hex')}`;
}

async function bytes(url: string): Promise<Uint8Array> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

const cookie = dry ? '' : ownerCookie();
const play = await fetch(`${site}/g/${slug}/play`, { headers: cookie ? { cookie } : {}, redirect: 'follow' });
if (!play.ok) throw new Error(`/g/${slug}/play: ${play.status}`);
const html = await play.text();
const m = /storykit%2Ff%2F([0-9a-f]{64})\.json|\/storykit\/f\/([0-9a-f]{64})\.json/.exec(html);
if (!m) throw new Error(`/g/${slug}/play names no story world`);
const worldHash = m[1] ?? m[2];
const world = JSON.parse(new TextDecoder().decode(await bytes(`${site}/storykit/f/${worldHash}.json`))) as { cast?: Record<string, { glb?: string; glbPhone?: string }>; hero?: { glb?: string } };
const bodies = new Set<string>();
for (const c of [...Object.values(world.cast ?? {}), world.hero]) {
  const h = typeof c?.glb === 'string' ? /^\/storykit\/f\/([0-9a-f]{64})\.glb$/.exec(c.glb)?.[1] : null;
  if (h) bodies.add(h);
}
console.log(`${slug}: world ${worldHash.slice(0, 12)}…, ${bodies.size} bodies`);

const forge = path.resolve('scripts/forge');
const { nodeEnv } = await import(path.join(forge, 'env-node.mjs'));
const { phoneDiet } = await import(path.join(forge, 'phone.mjs'));
const env = await nodeEnv(); env.log = () => {};
mkdirSync(out, { recursive: true });
const files: { of: string; base64: string }[] = [];
let before = 0, after = 0;
for (const h of bodies) {
  const b = await bytes(`${site}/storykit/f/${h}.glb`);
  if (sha(b) !== h) throw new Error(`${h}: the served bytes are not that body`);
  const t = Date.now(), r = await phoneDiet(b, env);
  writeFileSync(path.join(out, `${h}.phone.glb`), r.glb);
  before += b.length; after += r.glb.length;
  console.log(`  ${h.slice(0, 12)}… ${MB(b.length)} -> ${MB(r.glb.length)} MB, ${r.tris.before} -> ${r.tris.after} triangles, ${r.gpuMB} MB of textures on the GPU, ${Date.now() - t} ms`);
  files.push({ of: h, base64: Buffer.from(r.glb).toString('base64') });
}
console.log(`bodies ${MB(before)} MB -> phone copies ${MB(after)} MB (in ${out})`);
if (dry) process.exit(0);
const r = await fetch(`${site}/api/storykit/admin/phones`, { method: 'POST', headers: { cookie, origin: site, 'content-type': 'application/json' }, body: JSON.stringify({ slug, files }) });
const j = await r.json().catch(() => ({}));
console.log(r.status, JSON.stringify(j));
if (!r.ok) process.exit(1);
