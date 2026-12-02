/**
 * Story Kit: the phone gate (mobile-first, the owner, 29 Nov: "every present and future world" is built and judged on
 * phones as well as desktop, because players arrive on phones; docs/RULES.md "Mobile-first"). Pure data in, a verdict
 * out, with no browser and no city loaded, so it runs on the Render server when a story world is published.
 *
 *   phoneGate(world, blob, opts)  ->  { ok, problems, warnings, measured }
 *
 *   world     the sealed world as Mog City plays it (lib/storykit-store.ts StoryStore.world: the runner's pack, its cast
 *             with each person's `glb` and, when made, `glbPhone`, and the voice plan with each clip's `secs`)
 *   blob      what the store knows of a file by its URL (/storykit/f/<sha256>.<ext>): its size, and its bytes when they
 *             can be read (a showcase's private bodies are known by size only: their textures are NOT ASSESSED)
 *   problems  refusals: a STORY figure (people or voice in one mission) over TWICE its budget. Publishing refuses the
 *             world (lib/storykit-publish.ts): only the story's writer can change those.
 *   warnings  a figure over its budget, a body with no phone copy, a whole town with no lite bundle: published, worth a look.
 *             The BODY figures (a body's or all bodies' download, a phone copy's textures and their side) are warnings
 *             at any size, never refusals (the owner, 2 Dec, after Home Court was refused for Lyle's 67.6 MB of phone
 *             textures: a Create never fails for something the pipeline can fix). The pipeline fits them itself: the
 *             work page's phone copy (scripts/forge/phone.mjs, textures halved until they fit PHONE.gpuMB, which is
 *             textureMBPerBody here), and for a world already published the owner's backfill
 *             (scripts/storykit-phone-bodies.ts).
 *
 * What a phone loads is measured: a person's phone copy (glbPhone) where there is one, else their desktop body (Mog City
 * wagmi/storyrun/pack.js phoneBodies). The figures (PHONE_STATIC):
 *   bodyMB             one body's download
 *   bodiesMB           every body's download together (the cast is fetched as the world starts)
 *   peoplePerMission   the people one mission names (its steps, shots and lines), the hero included: each is drawn, skinned
 *   voiceMBPerMission  one mission's voice clips decoded (48 kHz mono float32, as an AudioContext holds them; the clip's
 *                      own `secs` x 192,000 bytes): what the phone's memory holds while that mission plays
 *   textureMBPerBody   one PHONE COPY's textures on the GPU (width x height x 4 bytes, plus a third for mipmaps), read
 *                      from the GLB's own images. Desktop bodies are not held to it (their textures are reported in the
 *                      missing-phone-copy warning instead): the phone copy is the platform's fix (scripts/forge/phone.mjs,
 *                      textures at most 1,024 px), and a world without phone copies is warned, not refused, so every
 *                      world published before phone copies existed still plays.
 *   textureSide        the largest texture side in a phone copy, px
 *
 * The browser half is `npm run check:phone -- <slug>` (scripts/phone-check.ts, PHONE_BUDGET): a real Chrome on an
 * emulated phone, the release checklist's step before a showcase ships (storykit/README.md), then the owner's own
 * phone over adb. This gate is the part that can run on every publish.
 */

/**
 * The static phone budgets. Over one: a warning. Over twice one: a problem (refused), for the story figures only
 * (STORY_FIGURES); a body figure over twice is a warning. They sit inside the phone's download before play, 40 MB
 * (the owner's number, scripts/phone-check.ts PHONE_BUDGET.readyMB): all bodies 24 MB of it, the town, code and the
 * first mission's voices the rest. textureMBPerBody is GPU memory, not download (a 1,024 px map is about 0.3 MB as
 * WebP and 5.3 MB on the GPU), and is the forge's own target (scripts/forge/phone.mjs PHONE.gpuMB).
 */
export const PHONE_STATIC = {
  bodyMB: 4,
  bodiesMB: 24,
  peoplePerMission: 8,
  voiceMBPerMission: 64,
  textureMBPerBody: 32,
  textureSide: 1024,
} as const;
/** The refusal line: twice the budget. */
export const PHONE_REFUSE = 2;
/** The figures that can refuse a world: the story's own. Every other figure is the pipeline's to fit (a warning). */
export const STORY_FIGURES = new Set(['most people in one mission', 'most voice decoded in one mission']);

export type BlobInfo = { bytes: number; data?: Uint8Array | null } | null;
export type PhoneMeasured = {
  bodies: number; phoneCopies: number; missingPhone: string[];
  bodiesMB: number; bodyMB: { who: string; mb: number } | null;
  peoplePerMission: { mission: string; people: number } | null;
  voiceMBPerMission: { mission: string; mb: number } | null;
  textureMBPerBody: { who: string; mb: number } | null; textureSide: { who: string; px: number } | null;
  desktopTextureMB: number | null; notAssessed: string[]; liteTown: boolean | null;
};
export type PhoneVerdict = { ok: boolean; problems: string[]; warnings: string[]; measured: PhoneMeasured };

const MB = (b: number) => +(b / 1048576).toFixed(1);
const DECODED_BYTES_PER_SEC = 48_000 * 4;

/** A GLB's images: each one's width and height (PNG, JPEG, WebP, KTX2), read from its own bytes. Null when not a GLB. */
export function glbTextures(b: Uint8Array): { w: number; h: number; mime: string }[] | null {
  if (b.length < 20) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (v.getUint32(0, true) !== 0x46546c67) return null;   // 'glTF'
  const jsonLen = v.getUint32(12, true);
  if (v.getUint32(16, true) !== 0x4e4f534a || 20 + jsonLen > b.length) return null;   // 'JSON'
  let gltf: any;
  try { gltf = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + jsonLen))); } catch { return null; }
  const binAt = 20 + jsonLen + 8;
  // (only the images a texture uses: an image no material reaches is never uploaded)
  const used = new Set<number>();
  for (const t of gltf.textures ?? []) {
    const s = t?.extensions?.EXT_texture_webp?.source ?? t?.extensions?.KHR_texture_basisu?.source ?? t?.source;
    if (Number.isInteger(s)) used.add(s);
  }
  const out: { w: number; h: number; mime: string }[] = [];
  (gltf.images ?? []).forEach((im: any, i: number) => {
    if (!used.has(i)) return;
    const bv = gltf.bufferViews?.[im?.bufferView];
    if (!bv) return;
    const at = binAt + (bv.byteOffset ?? 0), img = b.subarray(at, at + bv.byteLength);
    const d = imageSize(img);
    if (d) out.push({ ...d, mime: im.mimeType ?? '' });
  });
  return out;
}

/** An encoded image's width and height from its header (PNG, JPEG, WebP lossy/lossless/extended, KTX2), or null. */
export function imageSize(b: Uint8Array): { w: number; h: number } | null {
  if (b.length < 30) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ascii = (at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
  if (b[0] === 0x89 && b[1] === 0x50) return { w: v.getUint32(16), h: v.getUint32(20) };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const c = ascii(12, 4);
    if (c === 'VP8 ') return { w: v.getUint16(26, true) & 0x3fff, h: v.getUint16(28, true) & 0x3fff };
    if (c === 'VP8L') { const x = v.getUint32(21, true); return { w: (x & 0x3fff) + 1, h: ((x >>> 14) & 0x3fff) + 1 }; }
    if (c === 'VP8X') return { w: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1, h: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1 };
    return null;
  }
  if (ascii(1, 6) === 'KTX 20') return { w: v.getUint32(20, true), h: v.getUint32(24, true) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: v.getUint16(i + 7), h: v.getUint16(i + 5) };
      i += 2 + v.getUint16(i + 2);
    }
  }
  return null;
}
/** GPU bytes of these textures: RGBA, with a third more for mipmaps (KTX2 is compressed on the GPU: a quarter). */
export const textureBytes = (t: { w: number; h: number; mime: string }[]) =>
  t.reduce((a, x) => a + x.w * x.h * 4 * (4 / 3) * (x.mime === 'image/ktx2' ? 0.25 : 1), 0);

/**
 * The phone verdict of a sealed world. `blob(url)`: the store's size (and bytes, when it can read them) of a file the
 * world names. `liteTown`: for a hometown story on a whole town, whether its lite bundle is stored (null: not asked,
 * not a whole town, or made right after publishing, app/api/games/route.ts ensureStoryLite).
 */
export function phoneGate(world: any, blob: (url: string) => BlobInfo, opts: { liteTown?: boolean | null } = {}): PhoneVerdict {
  const problems: string[] = [], warnings: string[] = [];
  const cast: Record<string, any> = world && typeof world.cast === 'object' && world.cast ? world.cast : {};
  const hero = typeof world?.hero === 'string' ? world.hero : null;
  const m: PhoneMeasured = {
    bodies: 0, phoneCopies: 0, missingPhone: [], bodiesMB: 0, bodyMB: null, peoplePerMission: null, voiceMBPerMission: null,
    textureMBPerBody: null, textureSide: null, desktopTextureMB: null, notAssessed: [], liteTown: opts.liteTown ?? null,
  };
  const hold = (what: string, value: number, budget: number, unit: string, where: string) => {
    if (value > budget * PHONE_REFUSE) (STORY_FIGURES.has(what) ? problems : warnings).push(`phone: ${what} ${value}${unit} (${where}), over twice the phone budget of ${budget}${unit}${STORY_FIGURES.has(what) ? '' : '; published (the phone copies fit it: scripts/storykit-phone-bodies.ts)'}`);
    else if (value > budget) warnings.push(`phone: ${what} ${value}${unit} (${where}), over the phone budget of ${budget}${unit}`);
  };

  // the bodies a phone loads
  let total = 0, desktopTex = 0, desktopTexKnown = false;
  for (const [who, c] of Object.entries(cast)) {
    if (!c || typeof c !== 'object' || typeof c.glb !== 'string') continue;
    m.bodies++;
    const phone = typeof c.glbPhone === 'string' ? c.glbPhone : null;
    if (phone) m.phoneCopies++; else m.missingPhone.push(who);
    const f = blob(phone ?? c.glb);
    if (!f) { m.notAssessed.push(`${who}: the body's file is not in the store`); continue; }
    total += f.bytes;
    const mb = MB(f.bytes);
    if (!m.bodyMB || mb > m.bodyMB.mb) m.bodyMB = { who, mb };
    const tex = f.data ? glbTextures(f.data) : null;
    if (!tex) { m.notAssessed.push(`${who}: textures NOT ASSESSED (${f.data ? 'not a GLB' : 'the file is known by size only'})`); continue; }
    const texMB = MB(textureBytes(tex)), side = Math.max(0, ...tex.map((t) => Math.max(t.w, t.h)));
    if (!phone) { desktopTex += textureBytes(tex); desktopTexKnown = true; continue; }
    if (!m.textureMBPerBody || texMB > m.textureMBPerBody.mb) m.textureMBPerBody = { who, mb: texMB };
    if (!m.textureSide || side > m.textureSide.px) m.textureSide = { who, px: side };
  }
  m.bodiesMB = MB(total);
  if (desktopTexKnown) m.desktopTextureMB = MB(desktopTex);
  if (m.bodyMB) hold('largest body', m.bodyMB.mb, PHONE_STATIC.bodyMB, ' MB', m.bodyMB.who);
  if (m.bodies) hold('all bodies together', m.bodiesMB, PHONE_STATIC.bodiesMB, ' MB', `${m.bodies} people`);
  if (m.textureMBPerBody) hold('largest phone copy\'s textures on the GPU', m.textureMBPerBody.mb, PHONE_STATIC.textureMBPerBody, ' MB', m.textureMBPerBody.who);
  if (m.textureSide) hold('largest texture side in a phone copy', m.textureSide.px, PHONE_STATIC.textureSide, ' px', m.textureSide.who);
  if (m.missingPhone.length) {
    warnings.push(`phone: ${m.missingPhone.length} of ${m.bodies} people have no phone copy, so a phone draws their desktop body${m.desktopTextureMB != null ? ` (${m.desktopTextureMB} MB of textures on the GPU, from their images\' sizes${m.notAssessed.length ? `; ${m.notAssessed.length} NOT ASSESSED` : ''})` : ''}: ${m.missingPhone.join(', ')}. Make them: scripts/storykit-phone-bodies.ts`);
  }

  // per mission: the people it names (the hero always), and its voice decoded
  const names = new Set(Object.keys(cast));
  const secs: Record<string, number> = {};
  for (const c of Object.values((world?.voice?.clips ?? {}) as Record<string, any>)) {
    const mission = String(c?.line ?? '').split('.')[0];
    if (mission && typeof c?.secs === 'number' && Number.isFinite(c.secs)) secs[mission] = (secs[mission] ?? 0) + c.secs;
  }
  for (const mission of Array.isArray(world?.missions) ? world.missions : []) {
    const people = new Set<string>(hero && names.has(hero) ? [hero] : []);
    const walk = (x: unknown) => {
      if (typeof x === 'string') { if (names.has(x)) people.add(x); return; }
      if (Array.isArray(x)) { for (const y of x) walk(y); return; }
      if (x && typeof x === 'object') for (const y of Object.values(x)) walk(y);
    };
    walk(mission);
    const id = String(mission?.id ?? '?');
    if (!m.peoplePerMission || people.size > m.peoplePerMission.people) m.peoplePerMission = { mission: id, people: people.size };
    const mb = MB((secs[id] ?? 0) * DECODED_BYTES_PER_SEC);
    if (!m.voiceMBPerMission || mb > m.voiceMBPerMission.mb) m.voiceMBPerMission = { mission: id, mb };
  }
  if (m.peoplePerMission) hold('most people in one mission', m.peoplePerMission.people, PHONE_STATIC.peoplePerMission, '', `mission ${m.peoplePerMission.mission}`);
  if (m.voiceMBPerMission) hold('most voice decoded in one mission', m.voiceMBPerMission.mb, PHONE_STATIC.voiceMBPerMission, ' MB', `mission ${m.voiceMBPerMission.mission}`);

  if (m.liteTown === false) warnings.push('phone: the whole town has no lite bundle yet, so a phone plays the full town (lib/storykit-publish.ts ensureStoryLite makes it)');
  return { ok: !problems.length, problems, warnings, measured: m };
}

/** The store's view of a world's files for phoneGate: size and bytes by URL, through a read of /storykit/f/<file>. */
export function storeBlobs(read: (file: string) => { bytes: Uint8Array } | null): (url: string) => BlobInfo {
  return (url) => {
    const f = /^\/storykit\/f\/([0-9a-f]{64}\.[a-z0-9]+)$/.exec(url)?.[1];
    const r = f ? read(f) : null;
    return r ? { bytes: r.bytes.length, data: r.bytes } : null;
  };
}
