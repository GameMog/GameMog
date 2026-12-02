import { readCapped, SHOWCASE_LIMITS } from '@/lib/storykit-store';
import { phoneStoryWorld } from '@/lib/storykit-publish';
import { storykitOff, ownerRequest, json } from '@/lib/storykit-http';
import { crossOriginRefusal } from '@/lib/same-origin';

export const runtime = 'nodejs';

/**
 * The owner's phone copies of a published story world's bodies (phone-ready story worlds, the backfill:
 * scripts/storykit-phone-bodies.ts makes them on the owner's Mac with scripts/forge/phone.mjs and sends them here).
 * Owner only, whatever the switch: 404 unless the Story Kit is on for this request and it carries the owner's session.
 *   POST /api/storykit/admin/phones
 *     { slug, files: [{ of: <the body's sha256>, base64: <its phone copy, a GLB> }] }
 *     -> 200 { hash, url, was, phones, phoneBytes, bytes, game, drafts, lite, phone } | 404 | 409 | 413 | 422 { error, problems }
 *   phone: the new world's phone verdict { problems, warnings } (storykit/pack/phone.ts; reported, never refused here: the
 *   owner's patch is how a heavy world is fixed). Null when the store cannot read the world.
 *   lite: the town's lite bundle for phones (lib/storykit-publish.ts ensureStoryLite): 'made' | 'had' | null
 * The checks and what changes: lib/storykit-store.ts StoryStore.phones, lib/storykit-publish.ts phoneStoryWorld. The
 * world it replaces is kept; patching back is the owner's patch with that world (admin/patch).
 */
const MAX = Math.ceil((SHOWCASE_LIMITS.phone.total * 4) / 3) + 64 * 1024;   // (a showcase's phone copies, as base64)

export async function POST(req: Request) {
  const off = storykitOff(req); if (off) return off;
  if (!ownerRequest(req)) return json({ error: 'Not found.' }, 404);
  const cross = crossOriginRefusal(req); if (cross) return cross;
  const raw = await readCapped(req, MAX);
  if (!raw) return json({ error: `At most ${Math.floor(MAX / (1 << 20))} MB.` }, 413);
  let body: { slug?: unknown; files?: unknown };
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { return json({ error: 'Send JSON: { slug, files }.' }, 400); }
  const list = body?.files;
  if (!Array.isArray(list) || !list.length || list.length > 64) return json({ error: 'files: 1 to 64 of { of, base64 }.' }, 400);
  const files: { of: string; bytes: Uint8Array }[] = [];
  for (const f of list as { of?: unknown; base64?: unknown }[]) {
    if (!f || typeof f.of !== 'string' || typeof f.base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(f.base64)) return json({ error: 'files: each { of, base64 }.' }, 400);
    files.push({ of: f.of, bytes: new Uint8Array(Buffer.from(f.base64, 'base64')) });
  }
  const r = await phoneStoryWorld(body?.slug, files);
  if (!r.ok) return json({ error: r.error, ...('problems' in r && r.problems ? { problems: r.problems } : {}) }, r.status);
  return json(r);
}
