/**
 * The phone gate (storykit/pack/phone.ts; docs/RULES.md 1m, mobile-first). Part of `npm run check`; alone:
 *   node --import ./scripts/ts-resolve.mjs scripts/storykit-phone-check.ts
 * Offline and deterministic: the budgets refuse (a story figure over twice) and warn (over once, or a body figure over
 * twice) as written, on small made-up worlds
 * and GLBs; the image readers read every format a body may carry; publishing is wired to refuse; and the two hometown
 * showcases, Mandi's Revenge and Jensen Heist, pass from their release records (deploy/migrations/<slug>-story.json and
 * world.json, their bodies' bytes where the repo has them; a private body is known by size only, its textures NOT
 * ASSESSED). Their warnings are expected and listed here (EXPECTED): a new or lost warning fails, so a change to a
 * showcase or a budget is seen.
 */
import { existsSync, readFileSync } from 'node:fs';
import { phoneGate, glbTextures, imageSize, textureBytes, PHONE_STATIC, PHONE_REFUSE, STORY_FIGURES, type BlobInfo } from '../storykit/pack/phone.ts';

type Ok = (name: string, cond: boolean, detail?: string) => void;

/**
 * The warnings each showcase has today (30 Nov 2026, release r49 of Mandi's Revenge; Jensen Heist as live). Both play
 * every body as a desktop body on a phone until the owner's phone-copy rollout (scripts/storykit-phone-bodies.ts).
 * Matched by their start (the figures may move with a re-export; the kind of warning may not).
 */
export const EXPECTED: Record<string, string[]> = {
  'mandis-revenge': [
    'phone: largest body 6 MB (Mandi Reyes)',
    'phone: all bodies together 32.1 MB (10 people)',
    'phone: 10 of 10 people have no phone copy',
    'phone: most people in one mission 10 (mission BU-8)',
  ],
  'jensen-heist': [
    'phone: largest body 5.9 MB (Jensen)',
    'phone: all bodies together 44 MB (11 people)',
    'phone: 11 of 11 people have no phone copy',
    'phone: most people in one mission 9 (mission ST-8)',
    'phone: most voice decoded in one mission 69.7 MB (mission PH-1)',
  ],
};

/** A showcase's world and its files, from its release record. */
export function showcaseVerdict(slug: string) {
  const R = JSON.parse(readFileSync(`deploy/migrations/${slug}-story.json`, 'utf8'));
  const world = JSON.parse(readFileSync(`deploy/migrations/${slug}/world.json`, 'utf8'));
  const files = new Map<string, any>(R.files.map((f: any) => [`/storykit/f/${f.hash}.${f.ext}`, f]));
  const blob = (url: string): BlobInfo => {
    const f = files.get(url); if (!f) return null;
    const src = String(f.src);
    return { bytes: f.bytes, data: !src.startsWith('private:') && existsSync(src) ? readFileSync(src) : null };
  };
  return phoneGate(world, blob);
}

// ── small made-up files ──
/** A WebP (VP8X header) of this size: enough of one for imageSize. */
const webp = (w: number, h: number) => {
  const b = Buffer.alloc(30); b.write('RIFF', 0); b.write('WEBP', 8); b.write('VP8X', 12);
  b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b;
};
const png = (w: number, h: number) => { const b = Buffer.alloc(33); b[0] = 0x89; b.write('PNG', 1); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const jpeg = (w: number, h: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
/** A GLB whose textures are these images (and one image no texture uses). */
function glb(images: Buffer[], pad = 0): Buffer {
  const views: any[] = []; let at = 0;
  const bin = Buffer.concat([...images, webp(4096, 4096)].map((im) => { views.push({ buffer: 0, byteOffset: at, byteLength: im.length }); at += im.length; return im; }).concat([Buffer.alloc(pad)]));
  const json = {
    asset: { version: '2.0' }, buffers: [{ byteLength: bin.length }], bufferViews: views,
    images: views.map((_, i) => ({ bufferView: i, mimeType: 'image/webp' })),
    textures: images.map((_, i) => ({ extensions: { EXT_texture_webp: { source: i } } })),
  };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const b = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  const c = (len: number, type: number) => { const x = Buffer.alloc(8); x.writeUInt32LE(len, 0); x.writeUInt32LE(type, 4); return x; };
  return Buffer.concat([head, c(j.length, 0x4e4f534a), j, c(b.length, 0x004e4942), b]);
}
const MiB = 1048576;

/** A small world: `people` cast (each with a body, and a phone copy when `phone`), one mission naming them all, voice. */
function world(o: { people: number; phone?: boolean; voiceSecs?: number; bodyBytes?: number; phoneTex?: number }) {
  const files = new Map<string, BlobInfo>();
  const cast: Record<string, any> = {};
  for (let i = 0; i < o.people; i++) {
    const name = `Person ${i}`, body = `/storykit/f/${String(i).padStart(64, 'a')}.glb`, phone = `/storykit/f/${String(i).padStart(64, 'b')}.glb`;
    files.set(body, { bytes: o.bodyBytes ?? 2 * MiB, data: glb([webp(2048, 2048)]) });
    cast[name] = { glb: body };
    if (o.phone) { cast[name].glbPhone = phone; const d = glb([webp(o.phoneTex ?? 1024, o.phoneTex ?? 1024)]); files.set(phone, { bytes: d.length, data: d }); }
  }
  const names = Object.keys(cast);
  const w = {
    hero: names[0], cast,
    missions: [{ id: 'M-1', steps: names.map((n) => ({ type: 'npc', who: n })) }],
    voice: { clips: { a: { line: 'M-1.s0.d0.l0', secs: o.voiceSecs ?? 60 }, o: { line: 'OPEN.c0.l0', secs: 999 } } },
  };
  return { w, blob: (u: string) => files.get(u) ?? null };
}
const has = (list: string[], start: string) => list.some((x) => x.startsWith(start));

export function runStoryPhoneChecks(ok: Ok) {
  console.log('\nStory Kit: the phone gate (storykit/pack/phone.ts, docs/RULES.md 1m)');

  // the image readers
  ok('the phone gate reads a WebP, PNG and JPEG\'s size from its header', JSON.stringify([imageSize(webp(1024, 512)), imageSize(png(640, 480)), imageSize(jpeg(300, 200))]) === JSON.stringify([{ w: 1024, h: 512 }, { w: 640, h: 480 }, { w: 300, h: 200 }]));
  const t = glbTextures(glb([webp(1024, 1024), png(512, 512)]));
  ok('the phone gate counts only the images a GLB\'s textures use (an unused 4096 px image is never uploaded)', t?.length === 2 && Math.max(...t.map((x) => x.w)) === 1024, JSON.stringify(t));
  ok('the phone gate\'s GPU figure is RGBA with a third more for mipmaps', Math.round(textureBytes([{ w: 1024, h: 1024, mime: 'image/webp' }])) === Math.round(1024 * 1024 * 4 * 4 / 3));
  ok('a file that is not a GLB has no textures to read', glbTextures(Buffer.from('not a glb at all, not at all')) === null);

  // the budgets: within, over once (a warning), over twice (a problem for the story's figures, a warning for a body's)
  const fine = world({ people: 4, phone: true });
  const v0 = phoneGate(fine.w, fine.blob);
  ok('a light world with phone copies passes the phone gate with no warning', v0.ok && !v0.warnings.length, JSON.stringify(v0));
  const crowd = world({ people: PHONE_STATIC.peoplePerMission + 1, phone: true });
  const v1 = phoneGate(crowd.w, crowd.blob);
  ok(`${PHONE_STATIC.peoplePerMission + 1} people in one mission: published, with a warning`, v1.ok && has(v1.warnings, 'phone: most people in one mission 9'), JSON.stringify(v1.warnings));
  const mob = world({ people: PHONE_STATIC.peoplePerMission * PHONE_REFUSE + 1, phone: true });
  const v2 = phoneGate(mob.w, mob.blob);
  ok(`${PHONE_STATIC.peoplePerMission * PHONE_REFUSE + 1} people in one mission: refused (over twice the budget)`, !v2.ok && has(v2.problems, 'phone: most people in one mission 17'), JSON.stringify(v2.problems));
  const talky = world({ people: 2, phone: true, voiceSecs: 400 });
  const v3 = phoneGate(talky.w, talky.blob);
  ok('a mission\'s voice decoded over the budget: a warning (400 s = 73.2 MB); the opening is not a mission', v3.ok && has(v3.warnings, 'phone: most voice decoded in one mission 73.2 MB (mission M-1)'), JSON.stringify(v3.warnings));
  const v4 = phoneGate(world({ people: 2, phone: true, voiceSecs: 800 }).w, world({ people: 2, phone: true, voiceSecs: 800 }).blob);
  ok('a mission\'s voice decoded over twice the budget: refused', !v4.ok && has(v4.problems, 'phone: most voice decoded in one mission'), JSON.stringify(v4.problems));
  const big = world({ people: 2, phone: true, phoneTex: 4096 });
  const v5 = phoneGate(big.w, big.blob);
  ok('a phone copy with a 4096 px texture: published, warned (its side and its GPU bytes over twice; the pipeline fits bodies, 2 Dec)', v5.ok && has(v5.warnings, 'phone: largest texture side in a phone copy 4096 px') && has(v5.warnings, 'phone: largest phone copy\'s textures on the GPU'), JSON.stringify(v5));
  const heavy = world({ people: 2, bodyBytes: 9 * MiB });
  const v6 = phoneGate(heavy.w, heavy.blob);
  ok('a 9 MB body with no phone copy: published, warned (over twice the 4 MB budget)', v6.ok && has(v6.warnings, 'phone: largest body 9 MB'), JSON.stringify(v6));
  const bare = world({ people: 3 });
  const v7 = phoneGate(bare.w, bare.blob);
  ok('bodies with no phone copy: published, warned, their desktop textures reported from their images\' sizes (not held to the phone copy\'s budget)',
    v7.ok && has(v7.warnings, 'phone: 3 of 3 people have no phone copy') && v7.warnings.some((x) => x.includes('MB of textures on the GPU')) && v7.measured.textureMBPerBody === null, JSON.stringify(v7.warnings));
  const v8 = phoneGate(fine.w, fine.blob, { liteTown: false });
  ok('a whole town with no lite bundle: a warning', v8.ok && has(v8.warnings, 'phone: the whole town has no lite bundle'));
  const sizeOnly = phoneGate(fine.w, (u) => { const f = fine.blob(u); return f && { bytes: f.bytes }; });
  ok('a body known by size only: its textures NOT ASSESSED, never guessed', sizeOnly.ok && sizeOnly.measured.notAssessed.length === 4 && sizeOnly.measured.textureMBPerBody === null);

  // publishing is wired to it
  const pub = readFileSync('lib/storykit-publish.ts', 'utf8'), games = readFileSync('app/api/games/route.ts', 'utf8');
  ok('publishing a story world runs the phone gate and refuses its problems (sealStoryDraft, 422)', /const phone = storyPhoneVerdict\(sealed\.hash, null\);\s*\n\s*if \(phone && !phone\.ok\) return \{ ok: false, status: 422/.test(pub));
  ok('the publish route answers the phone gate\'s problems', /story\.problems \? \{ problems: story\.problems \}/.test(games));
  ok('the owner\'s patch and phone-copy routes report the new world\'s phone verdict', (pub.match(/const phone = storyPhoneVerdict\(r\.hash, /g) ?? []).length === 2);
  ok('check:phone\'s emulated timing is advisory (ready time, frame p95), its other budgets fail the run',
    /PHONE_ADVISORY = new Set<keyof typeof PHONE_BUDGET>\(\['readyS', 'p95FrameMs'\]\)/.test(readFileSync('scripts/phone-check.ts', 'utf8')));
  ok('docs/RULES.md carries the mobile-first rule (1m) and storykit/README.md its release checklist',
    readFileSync('docs/RULES.md', 'utf8').includes('## 1m. Mobile-first') && readFileSync('storykit/README.md', 'utf8').includes('## Phones (mobile-first'));

  ok('the phone gate refuses only the story\'s own figures (people and voice in one mission)', [...STORY_FIGURES].sort().join() === 'most people in one mission,most voice decoded in one mission');

  // the showcases pass, with exactly their known warnings
  for (const [slug, expected] of Object.entries(EXPECTED)) {
    const v = showcaseVerdict(slug);
    ok(`${slug} passes the phone gate (warnings allowed)`, v.ok, v.problems.join(' | '));
    const unknown = v.warnings.filter((w) => !expected.some((e) => w.startsWith(e)));
    const gone = expected.filter((e) => !v.warnings.some((w) => w.startsWith(e)));
    ok(`${slug}'s phone warnings are the ones listed (${expected.length})`, !unknown.length && !gone.length, `new: ${unknown.join(' | ')}; gone: ${gone.join(' | ')}`);
  }
}

/**
 * The forge's phone copy fits the gate's texture budget by itself (scripts/forge/phone.mjs fitTextures; 2 Dec, Home
 * Court's Lyle: some twelve 1,024 px maps, 67.6 MB on the GPU, refused): the sizes it picks, on Lyle's maps and on a few
 * others, are within PHONE_STATIC.textureMBPerBody by the gate's own sum, the face's maps halved last, never under 256 px.
 */
export async function runPhoneFitChecks(ok: Ok) {
  const forge = await import(new URL('./forge/phone.mjs', import.meta.url).href) as { PHONE: { gpuMB: number; tex: number; minTex: number }; fitTextures: (l: { w: number; h: number; face?: boolean }[], o: { tex: number; minTex: number; cap: number }) => { w: number; h: number }[] };
  const { PHONE, fitTextures } = forge, cap = PHONE.gpuMB * 1048576;
  ok('the forge\'s phone copy aims at the phone gate\'s texture budget (PHONE.gpuMB = PHONE_STATIC.textureMBPerBody)', PHONE.gpuMB === PHONE_STATIC.textureMBPerBody, `${PHONE.gpuMB} / ${PHONE_STATIC.textureMBPerBody}`);
  const gpu = (l: { w: number; h: number }[]) => textureBytes(l.map((x) => ({ ...x, mime: 'image/png' })));
  const lyle = Array.from({ length: 13 }, (_, i) => ({ w: 2048, h: 2048, face: i < 3 }));
  const fit = fitTextures(lyle, { tex: PHONE.tex, minTex: PHONE.minTex, cap });
  const asIs = gpu(lyle.map(() => ({ w: 1024, h: 1024 })));
  ok('thirteen 2,048 px maps (as Home Court\'s Lyle): 1,024 px alone is over the budget, the fitted copy is within it',
    asIs / 1048576 > PHONE_STATIC.textureMBPerBody * 2 && gpu(fit) <= cap && fit.every((x) => Math.max(x.w, x.h) >= PHONE.minTex && Math.max(x.w, x.h) <= PHONE.tex),
    `${(asIs / 1048576).toFixed(1)} MB at 1,024 px -> ${(gpu(fit) / 1048576).toFixed(1)} MB: ${fit.map((x) => x.w).join(',')}`);
  ok('the face\'s maps are halved last', Math.min(...fit.slice(0, 3).map((x) => x.w)) >= Math.max(...fit.slice(3).map((x) => x.w)));
  const light = [{ w: 1024, h: 1024 }, { w: 512, h: 512 }];
  ok('a copy already within the budget keeps its sizes', JSON.stringify(fitTextures(light, { tex: PHONE.tex, minTex: PHONE.minTex, cap })) === JSON.stringify(light));
  const wide = [{ w: 4096, h: 1024 }];
  ok('a map keeps its shape (4,096 x 1,024 -> 1,024 x 256)', JSON.stringify(fitTextures(wide, { tex: PHONE.tex, minTex: PHONE.minTex, cap })) === JSON.stringify([{ w: 1024, h: 256 }]));
  const many = Array.from({ length: 200 }, () => ({ w: 1024, h: 1024 }));
  ok('with too many maps to fit, each stops at 256 px (no loop without end)', fitTextures(many, { tex: PHONE.tex, minTex: PHONE.minTex, cap }).every((x) => x.w === 256));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failed = 0;
  await runPhoneFitChecks((name, cond, detail = '') => { console.log(`${cond ? '  ok  ' : '  FAIL'} ${name}${!cond && detail ? `\n         ${detail}` : ''}`); if (!cond) failed++; });
  runStoryPhoneChecks((name, cond, detail = '') => { console.log(`${cond ? '  ok  ' : '  FAIL'} ${name}${!cond && detail ? `\n         ${detail}` : ''}`); if (!cond) failed++; });
  for (const slug of Object.keys(EXPECTED)) { const v = showcaseVerdict(slug); console.log(`\n${slug}:\n  ${v.warnings.join('\n  ')}`); }
  process.exit(failed ? 1 : 0);
}
