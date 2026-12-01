// Hotel Week's cars carry no stale brand (1 Dec, s2 round 2, ui-audio: Det. Doug's interceptor said "MOG CITY" under
// POLICE, the free-roam game's name on a San Francisco story's car, and its crest "MCPD"). The world-text rule, extended
// to vehicle livery: every livery texture shipped in assets/vehicles/hotel-week is listed in LIVERY.json with the words it
// shows and its sha256 (HotelWeek/vehicles/relivery.mjs writes both), so a sheet put back without its words fails here;
// no listed word, no name in a car's glTF, and no word the car builds set as geometry (plates, PATROL, Driftline) is
// "Mog City" or a real agency's mark. The free-roam Mog City cruiser is not a file here and is not touched.
//   node --test tests/hw-livery.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PRIVATE_FILES } from '../wagmi/storyrun/private-files.js';

const DIR = new URL('../assets/vehicles/hotel-week/', import.meta.url);
const STALE = /mog\s*city|\bmcpd\b|\bsfpd\b|san\s+francisco\s+police/i;
export const staleWord = (s) => STALE.test(String(s ?? ''));

// a GLB's JSON and its binary chunk
function glb(file) {
  const b = readFileSync(new URL(file, DIR));
  assert.equal(b.readUInt32LE(0), 0x46546c67, `${file}: not a GLB`);
  const jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bo = 20 + jl, bin = b.readUInt32LE(bo + 4) === 0x004e4942 ? b.subarray(bo + 8, bo + 8 + b.readUInt32LE(bo)) : null;
  return { json, bin };
}
// each material's base colour image: { material name: sha256 of the image's bytes }
function liveryImages({ json, bin }) {
  const out = {};
  for (const m of json.materials || []) {
    const ti = m.pbrMetallicRoughness?.baseColorTexture?.index;
    if (ti == null || !/^Livery_/.test(m.name || '')) continue;
    const t = json.textures[ti], src = t.extensions?.EXT_texture_webp?.source ?? t.source, img = json.images[src];
    const bv = json.bufferViews[img.bufferView];
    out[m.name] = createHash('sha256').update(bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)).digest('hex');
  }
  return out;
}
const strings = (o, acc = []) => { if (typeof o === 'string') acc.push(o); else if (o && typeof o === 'object') for (const v of Object.values(o)) strings(v, acc); return acc; };
const glbs = readdirSync(DIR).filter((f) => f.endsWith('.glb'));
const manifest = JSON.parse(readFileSync(new URL('LIVERY.json', DIR), 'utf8'));

test('the stale-brand word test sees the words it must (and leaves POLICE)', () => {
  for (const w of ['MOG CITY', 'Mog City', 'MOGCITY', 'MCPD', 'SFPD', 'San Francisco Police']) assert.ok(staleWord(w), w);
  for (const w of ['POLICE', 'EMERGENCY', '911', 'PATROL', 'Driftline', 'Waymo', 'EXEMPT']) assert.ok(!staleWord(w), w);
});

test('every Hotel Week livery texture is in LIVERY.json, byte for byte', () => {
  const listed = {};
  for (const car of Object.values(manifest.cars)) Object.assign(listed, car.textures || {});
  for (const f of glbs) {
    const got = liveryImages(glb(f));
    if (!Object.keys(got).length) continue;
    assert.ok(listed[f], `${f}: a livery texture not listed in LIVERY.json (run HotelWeek/vehicles/relivery.mjs)`);
    assert.deepEqual(got, listed[f], `${f}: its livery textures are not the ones LIVERY.json lists`);
  }
  // (a purchased car's files are in no public repository (private-files.js): a checkout without them still passes)
  for (const f of Object.keys(listed)) assert.ok(glbs.includes(f) || `vehicles/hotel-week/${f}` in PRIVATE_FILES, `LIVERY.json lists ${f}, which is not shipped`);
});

test("no livery word, glTF name or built car's lettering says Mog City (Doug's interceptor: POLICE, the city line blank)", () => {
  const bad = [];
  for (const [id, car] of Object.entries(manifest.cars)) for (const w of strings(car.words)) if (staleWord(w)) bad.push(`${id} livery: ${w}`);
  assert.ok(strings(manifest.cars['doug-interceptor'].words.side).includes('POLICE'), 'the interceptor stays marked POLICE (the owner, 30 Nov)');
  for (const f of glbs) for (const s of strings(glb(f).json)) if (staleWord(s)) bad.push(`${f}: ${s}`);
  // (the words the Blender builds set as geometry on the body: text_geom's string, a plate, a unit number)
  for (const py of ['hotel-week-build.py', 'doug-coupe-build.py']) {
    const u = new URL(`../wagmi/storyrun/vehicles/${py}`, import.meta.url);
    if (!existsSync(u)) continue;
    const src = readFileSync(u, 'utf8');
    for (const m of src.matchAll(/text_geom\([^,]+,\s*'([^']*)'|\b(?:plate|unit)\s*=\s*'([^']*)'/g)) if (staleWord(m[1] ?? m[2])) bad.push(`${py}: ${m[1] ?? m[2]}`);
  }
  assert.deepEqual(bad, []);
});
