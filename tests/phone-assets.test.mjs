// Phone-ready story worlds (Workstream C): a world's phone bodies (cast[name].glbPhone, drawn on a phone:
// wagmi/storyrun/pack.js phoneBodies / usePhoneBodies). node --test tests/phone-assets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://127.0.0.1:4981/?pack=x');
const { phoneBodies, usePhoneBodies, check } = await import('../wagmi/storyrun/pack.js');

const media = (coarse, fine) => (q) => ({ matches: q === '(pointer: coarse)' ? coarse : q === '(any-pointer: fine)' ? fine : false });
const env = ({ coarse = true, fine = false, w = 393, h = 852, tier } = {}) => ({ matchMedia: media(coarse, fine), screen: { width: w, height: h }, window: { NYC: tier ? { quality: { tier } } : {} } });
const Q = (s = '') => new URLSearchParams(s);

test('phone bodies on a touch phone on the phone or low tier; never on a computer', () => {
  assert.equal(phoneBodies(Q(), env()), true, 'a phone, the tier not picked yet');
  assert.equal(phoneBodies(Q(), env({ tier: 'low' })), true);
  assert.equal(phoneBodies(Q(), env({ tier: 'phone' })), true);
  assert.equal(phoneBodies(Q(), env({ tier: 'medium' })), false, 'a phone its player put on Medium');
  assert.equal(phoneBodies(Q(), env({ coarse: false, fine: true, w: 1440, h: 900, tier: 'low' })), false, 'a computer on low');
  assert.equal(phoneBodies(Q(), env({ coarse: true, fine: true, w: 1024, h: 1366 })), false, 'a tablet with a trackpad');
  assert.equal(phoneBodies(Q(), env({ coarse: true, fine: false, w: 1024, h: 1366 })), true, 'touch with no mouse at all');
  assert.equal(phoneBodies(Q('bodies=phone'), env({ coarse: false, fine: true, w: 1440, h: 900 })), true);
  assert.equal(phoneBodies(Q('bodies=full'), env()), false);
});

test('usePhoneBodies draws glbPhone in place of glb; a person without one keeps their body', () => {
  const def = { cast: { A: { glb: '/storykit/f/a.glb', glbPhone: '/storykit/f/ap.glb' }, B: { glb: '/storykit/f/b.glb' }, C: { model: 'mogcity/dan' } } };
  assert.equal(usePhoneBodies(def), 1);
  assert.deepEqual(def.cast.A, { glb: '/storykit/f/ap.glb', glbPhone: '/storykit/f/ap.glb', glbFull: '/storykit/f/a.glb' });
  assert.deepEqual(def.cast.B, { glb: '/storykit/f/b.glb' });
  assert.deepEqual(def.cast.C, { model: 'mogcity/dan' });
});

test('check refuses a glbPhone that is not a .glb beside a glb', () => {
  const errs = (c) => check({ storykit: 1, id: 'x', title: 'X', cast: { A: c }, missions: [] }).filter((e) => /glbPhone/.test(e));
  assert.equal(errs({ glb: '/storykit/f/a.glb', glbPhone: '/storykit/f/ap.glb' }).length, 0);
  assert.equal(errs({ glb: '/storykit/f/a.glb', glbPhone: 'x.png' }).length, 1);
  assert.equal(errs({ model: 'mogcity/dan', glbPhone: '/storykit/f/ap.glb' }).length, 1);
});

test('a lite town (&tv=lite) is a town address to index.html and to town-src.js alike', async () => {
  const fs = await import('node:fs');
  const { VARIANT, townFromQuery } = await import('../wagmi/world/town-src.js');
  assert.ok(VARIANT.test('lite'));
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = /MC_Q\.get\('tv'\)\)\s*\?|\(!MC_Q\.has\('tv'\) \|\| (\/[^/]+\/)\.test/.exec(html);
  assert.ok(m && m[1], 'index.html checks tv');
  const re = new RegExp(m[1].slice(1, -1));
  for (const v of ['full', 'lite', 'district-7208-7128']) assert.ok(re.test(v) && VARIANT.test(v), v);
  const q = new URLSearchParams(`city=pkg&town=us-1714000&tc=htc-0.15.1-hg1-b60e24988&ts=${'a'.repeat(64)}&tv=lite`);
  assert.match(townFromQuery(q, { hostname: 'mc.gamemog.com' }).base, /\/lite\/$/);
});
