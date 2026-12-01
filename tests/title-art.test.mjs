// The title as GameMog's thumbnails are (owner, 30 Nov 21:05-21:10), for Mog City and every story world: index.html
// mcTitleArt + html.wg-tl + mcTitleFx + mcTitleMusic, wagmi/storyrun/title.js (kicker, accent), pack.js titleArtOf,
// ui.js's gate (kicker and 'play free' in its lockup, the music button never a start).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HW = { title: 'Hotel Week', kicker: 'SAN FRANCISCO', tagline: 'He waited 13 years to play GTA. He spent a week living it.', clock: { unlock: 'D7 24:00', start: '160:00:00' },
  titleArt: { land: 'title/keyart-land.webp', port: 'title/keyart-port.webp', fold: 'title/keyart-fold.webp', accent: '#FF5A3C' } };
const html = () => fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test("a world's title line and accent are its own: the tagline over the name, a #rrggbb accent or none", async () => {
  const { kickOf, accentOf, LOCKUPS } = await import('../wagmi/storyrun/title.js');
  assert.deepEqual(LOCKUPS, []);
  assert.equal(kickOf(HW), 'He waited 13 years to play GTA. He spent a week living it.');
  assert.equal(kickOf({ ...HW, titleArt: { ...HW.titleArt, kick: 'Short line.' } }), 'Short line.');
  assert.equal(kickOf({ tagline: 'x'.repeat(91) }), '');
  assert.equal(accentOf(HW), '#FF5A3C');
  assert.equal(accentOf({ titleArt: { accent: 'red; background: url(x)' } }), null);
});

test("the brochure lockup is gone: no Bodoni, no key fob, no 'room' lockup", () => {
  const h = html(), t = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/title.js'), 'utf8');
  assert.doesNotMatch(h, /Bodoni|hwl-fob|wg-art-room|wg-art-mog/);
  assert.doesNotMatch(t, /Bodoni|lockupHTML|hwl-/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'assets/fonts/bodoni-moda')));
});

test("a world's key art is allowed where its other files are, and only images", async () => {
  globalThis.location ??= new URL('http://127.0.0.1:6437/');
  const { titleArtOf } = await import('../wagmi/storyrun/pack.js');
  const url = 'http://127.0.0.1:6437/tools/storyrun/test-packs/hotel-week/world.json';
  const a = titleArtOf(HW, url);
  assert.equal(a.land, 'http://127.0.0.1:6437/tools/storyrun/test-packs/hotel-week/title/keyart-land.webp');
  assert.equal(a.fold, 'http://127.0.0.1:6437/tools/storyrun/test-packs/hotel-week/title/keyart-fold.webp');
  assert.equal(titleArtOf({ titleArt: { land: '../../secret.webp' } }, url), null);
  assert.equal(titleArtOf({ titleArt: { land: 'title/x.js' } }, url), null);
  assert.equal(titleArtOf({ titleArt: { land: 'https://evil.example/x.webp' } }, url), null);
  assert.equal(titleArtOf({}, url), null);
});

test('index.html: every title is set as the thumbnails are, over its art, from the first script', () => {
  const h = html();
  assert.match(h, /window\.mcTitleArt = \(def, packHref, keep = true\) =>/);
  assert.match(h, /H\.classList\.add\('wg-t', 'wg-tl'\)/);
  assert.match(h, /window\.__mcPackPre = \{ href: u\.href, bytes \}/);
  for (const k of ['land', 'port', 'fold']) assert.ok(h.includes(`var(--wg-art-${k})`), k);
  // (the still in a box of its own shape, so the live touches sit on the picture; its stand-in under it)
  assert.match(h, /width: max\(100vw, calc\(100vh \* var\(--wg-ar\)\)\)/);
  assert.match(h, /background: #07070c var\(--wg-art-ph, none\)/);
  // (the kicker over the name and 'play free' under it, in the instant title and the gate alike)
  assert.match(h, /<div class="wg-boot-kick">They framed the wrong guy\.<\/div>/);
  assert.match(h, /<div class="wg-boot-free">Play free in your browser<\/div>/);
  const ui = fs.readFileSync(path.join(ROOT, 'wagmi/mission/ui.js'), 'utf8');
  assert.match(ui, /<div class="kick" aria-hidden="true">/);
  assert.match(ui, /<div class="free" aria-hidden="true">Play free in your browser<\/div>/);
  // (a first visit guesses the still where a world keeps it; a world with none is noted and never asked again)
  assert.match(h, /new URL\('title\/keyart-' \+ shape \+ '\.webp', packHref\)/);
  assert.match(h, /localStorage\.setItem\('mc\.art:' \+ u\.href, '"none"'\)/);
  // (no words under the meter's line before the tap)
  assert.match(h, /html\.wg-tl:not\(\.wg-t-start\) #mc-meter \.mm-label \{ visibility: hidden; \}/);
  const pack = fs.readFileSync(path.join(ROOT, 'wagmi/storyrun/pack.js'), 'utf8');
  assert.match(pack, /pre\.href === String\(url\)/);
});

test("Mog City's own art is in the engine, small, one still per shape", () => {
  for (const k of ['land', 'port', 'fold']) {
    const f = path.join(ROOT, `assets/ui/keyart/mc-${k}.webp`), n = fs.statSync(f).size;
    assert.ok(n > 40_000 && n < 350_000, `${k} ${n}`);
    assert.equal(fs.readFileSync(f).subarray(8, 12).toString(), 'WEBP');
  }
  assert.match(html(), /window\.MC_OWN_ART = \{ land: 'assets\/ui\/keyart\/mc-land\.webp'/);
});

test("the still's live touches: numbers and known kinds only, at most 12 a shape", () => {
  const h = html();
  const src = h.slice(h.indexOf('const FXK ='), h.indexOf('window.mcTitleFx = () =>'));
  // eslint-disable-next-line no-new-func
  const fxOf = new Function(src + '; return fxOf;')();
  const o = fxOf({ fx: { land: [{ t: 'glow', x: 0.2, y: 0.4, s: 0.05, c: '#ffe6b8' }, { t: 'script', x: 1 }, { t: 'car', x: 0.5, y: 0.5, c: 'url(x)' }, { t: 'bar', x: 1e9 }], port: 'no', fold: Array(20).fill({ t: 'glow' }) } });
  assert.deepEqual(o.land, [{ t: 'glow', x: 0.2, y: 0.4, s: 0.05, c: '#ffe6b8' }, { t: 'car', x: 0.5, y: 0.5 }, { t: 'bar', x: 60 }]);
  assert.equal(o.port, undefined);
  assert.equal(o.fold.length, 12);
});

test('the title music: the owner\'s song streamed from the game\'s own folder on the first gesture, never a start, never with ?noaudio', () => {
  const h = html();
  assert.match(h, /url = new URL\('media\/mog-music\/' \+ s\.song \+ '\.mp3', document\.baseURI\)\.href/);
  assert.match(h, /if \(Q\.has\('noaudio'\) \|\| !spec\)/);
  // (one media element, made on the gesture: nothing of it before; never looped; paused on a hidden tab)
  assert.match(h, /const el = \(M\.el = new Audio\(\)\); el\.preload = 'auto'; el\.loop = false; el\.volume = 0;/);
  assert.match(h, /if \(document\.hidden\) \{ if \(!el\.paused\) \{ el\.pause\(\);/);
  // (its level the pause menu's Master times Music)
  assert.match(h, /localStorage\.getItem\('wagmi\.volume'\)/);
  // (the button is the music's own: neither the instant title nor the gate starts on it)
  assert.match(h, /if \(e\.target && e\.target\.closest && e\.target\.closest\('#wg-snd'\)\) return;/);
  const ui = fs.readFileSync(path.join(ROOT, 'wagmi/mission/ui.js'), 'utf8');
  assert.match(ui, /if \(e\.target\?\.closest\?\.\('#wg-snd'\)\) return;/);
  assert.match(ui, /window\.mcTitleMusic\?\.stop\(trailer\(\) \? 0\.8 : 4\.5\)/);
  // (with 'Starting…' up, the song under it, never ahead of the trailer)
  assert.match(ui, /if \(!trailer\(\)\) try \{ window\.mcTitleMusic\?\.play\('start'\); \} catch \{\}/);
  // (Mog City's and Hotel Week's song is Last Song, named, never copied)
  assert.match(h, /window\.mcTitleMusic\.set\('last-song'\);/);
  assert.ok(fs.existsSync(path.join(ROOT, 'media/mog-music/last-song.mp3')));
  assert.match(fs.readFileSync(path.join(ROOT, 'tools/storyrun/hw-world.mts'), 'utf8'), /world\.titleMusic = \{ song: 'last-song' \};/);
});

// The title's song as a state machine, run on the page's own code (index.html, from mcIsStart to the music's module) in a
// small stand-in of a page: the critique's two bugs (30 Nov) kept fixed. A START as the first gesture never starts the
// song and never leaves it playing; a song stopped before it was heard is let go at once; a late 'playing' never turns a
// fade out back up; music at 0 means no song and any key starts.
import vm from 'node:vm';
function page({ volume = null, query = '' } = {}) {
  const h = html();
  const a = h.indexOf('    // mcIsStart(e):'), b = h.indexOf("addEventListener('pagehide'", a), e = h.indexOf('})();', b) + 5;
  const src = h.slice(a, e);
  const cls = new Set(['wg-t', 'wg-tl']), L = {}, audios = [];
  const pill = { classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 100, right: 300, top: 400, bottom: 450, width: 200, height: 50 }), animate() {} };
  class Audio {
    constructor() { this.h = {}; this.volume = 1; this.paused = true; audios.push(this); }
    addEventListener(k, f) { (this.h[k] ||= []).push(f); }
    fire(k) { for (const f of this.h[k] || []) f(); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; } removeAttribute() { this.src = null; } load() {}
  }
  const ctx = {
    Audio, URL, URLSearchParams, Math, JSON, isFinite, String, console, setInterval, clearInterval, setTimeout, Promise,
    performance: { now: () => Date.now() }, navigator: { userAgent: 'x', platform: 'x', maxTouchPoints: 0 },
    location: { search: query, href: 'http://x/' + query },
    localStorage: { getItem: (k) => (k === 'wagmi.volume' && volume ? JSON.stringify(volume) : null), setItem() {} },
    addEventListener: (k, f) => { (L[k] ||= new Set()).add(f); }, removeEventListener: (k, f) => { L[k]?.delete(f); },
    document: { baseURI: 'http://x/', hidden: false, addEventListener() {}, querySelector: (q) => (/wg-boot-go/.test(q) ? pill : null),
      documentElement: { classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), contains: (c) => cls.has(c) } } },
  };
  ctx.window = ctx;
  vm.runInNewContext(src, ctx);
  const fire = (ev) => { for (const f of [...(L[ev.type] || [])]) f(Object.assign({ isTrusted: true, target: null }, ev)); };
  return { M: ctx.mcTitleMusic, isStart: ctx.mcIsStart, cls, audios, fire };
}
test('title music: START as the first gesture starts no song and leaves none playing', () => {
  const p = page(); p.M.set('last-song');
  assert.equal(p.M.state, 'armed'); assert.ok(p.cls.has('wg-pill'));
  const enter = { type: 'keydown', code: 'Enter' }, onPill = { type: 'click', clientX: 200, clientY: 420 }, onArt = { type: 'click', clientX: 900, clientY: 100 };
  assert.ok(p.isStart(enter)); assert.ok(p.isStart(onPill)); assert.ok(!p.isStart(onArt)); assert.ok(!p.isStart({ type: 'keydown', code: 'KeyW' }));
  p.fire(enter); p.fire(onPill);
  assert.equal(p.M.state, 'armed'); assert.equal(p.audios.length, 0);
  p.M.stop(4.5);
  assert.equal(p.M.state, 'done'); assert.equal(p.audios.length, 0);
});
test('title music: a click on the art plays it; stopped before it is heard it is let go at once, and a late "playing" does not bring it up', () => {
  const p = page(); p.M.set('last-song');
  p.fire({ type: 'click', clientX: 900, clientY: 100 });
  assert.equal(p.M.state, 'playing'); assert.equal(p.audios.length, 1);
  const el = p.audios[0];
  p.M.stop(4.5);
  assert.equal(p.M.state, 'done'); assert.equal(el.paused, true);
  el.fire('playing');
  assert.equal(p.M.state, 'done'); assert.equal(el.volume, 0);
});
test('title music: heard, then stopped: it fades, and a later "playing" never turns the fade around', async () => {
  const p = page(); p.M.set('last-song');
  p.fire({ type: 'keydown', code: 'KeyM' });
  const el = p.audios[0]; el.fire('playing');
  await new Promise((r) => setTimeout(r, 300));
  const up = el.volume; assert.ok(up > 0);
  p.M.stop(0.3);
  assert.equal(p.M.state, 'fading');
  el.fire('playing');
  await new Promise((r) => setTimeout(r, 450));
  assert.equal(p.M.state, 'done'); assert.equal(el.paused, true);
});
test('title music: music at 0 or ?noaudio means no song, no button, and any key starts', () => {
  const p = page({ volume: { master: 1, music: 0 } }); p.M.set('last-song');
  assert.equal(p.M.state, 'silent'); assert.ok(!p.cls.has('wg-pill')); assert.ok(!p.cls.has('wg-snd'));
  assert.ok(p.isStart({ type: 'click', clientX: 900, clientY: 100 }));
  const q = page({ query: '?noaudio' }); q.M.set('last-song');
  assert.equal(q.M.state, 'idle'); assert.ok(!q.cls.has('wg-pill'));
  assert.ok(q.isStart({ type: 'keydown', code: 'KeyW' }));
});
