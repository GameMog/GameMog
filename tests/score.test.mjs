// A story world's film score (wagmi/audio/score-logic.js, score.js; Mandi's Revenge 28 Nov): the cue state machine,
// the crossfade, the ducking, the pack's `score` check, and a world without one unchanged.
//   node --test tests/score.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://127.0.0.1:4981/?pack=x');
const { createScoreLogic, XFADE, DUCK_SPEECH, DUCK_CALL } = await import('../wagmi/audio/score-logic.js');
const { MAKEUP, MAKEUP_DB } = await import('../wagmi/audio/score.js');
const { installScore, cuesOf } = await import('../wagmi/audio/score.js');
const { check } = await import('../wagmi/storyrun/pack.js');

const CUES = { theme: { url: 'a' }, tension: { url: 'b', loop: true, bar: 2 }, action: { url: 'c', loop: true }, diego: { url: 'd' } };
const run = (L, secs, o = {}) => { let r; for (let i = 0; i < Math.round(secs * 20); i++) r = L.tick(0.05, o); return r; };
const gain = (r, n) => r.layers.find((l) => l.name === n)?.gain ?? 0;

test('start fades a cue in over the crossfade, equal power', () => {
  const L = createScoreLogic(CUES);
  assert.equal(L.start('tension'), true);
  const mid = run(L, XFADE / 2);
  assert.ok(Math.abs(gain(mid, 'tension') - Math.sin(Math.PI / 4)) < 0.05);
  assert.equal(gain(run(L, XFADE), 'tension'), 1);
});
test('a second cue crossfades: the old one out, the new one in, then it is gone', () => {
  const L = createScoreLogic(CUES);
  L.start('tension'); run(L, 2);
  L.start('action');
  const mid = run(L, XFADE / 2);
  const a = gain(mid, 'tension'), b = gain(mid, 'action');
  assert.ok(a > 0.5 && b > 0.5 && Math.abs(a * a + b * b - 1) < 0.1, `equal power ${a} ${b}`);
  const end = run(L, XFADE);
  assert.deepEqual(end.layers.map((l) => l.name), ['action']);
  assert.equal(L.current, 'action');
});
test('the same cue again changes nothing; an unknown cue is ignored', () => {
  const L = createScoreLogic(CUES);
  L.start('tension'); run(L, 2);
  assert.equal(L.start('tension'), true);
  assert.equal(gain(run(L, 0.05), 'tension'), 1);
  assert.equal(L.start('nope'), false); assert.equal(L.current, 'tension');
  assert.equal(L.sting('nope'), null);
});
test('stop fades the music out over the crossfade and clears it', () => {
  const L = createScoreLogic(CUES);
  L.start('tension'); run(L, 2);
  L.fire({ music: null });
  assert.ok(gain(run(L, XFADE / 2), 'tension') < 0.8);
  assert.equal(run(L, XFADE).layers.length, 0); assert.equal(L.current, null);
});
test('a bar-delayed start waits, then crossfades (4 s at most)', () => {
  const L = createScoreLogic(CUES);
  L.start('tension'); run(L, 2);
  L.start('action', 1);
  assert.equal(L.current, 'tension'); run(L, 0.5); assert.equal(L.current, 'tension'); assert.equal(L.pending.name, 'action');
  run(L, 0.6); assert.equal(L.current, 'action');
  L.start('theme', 99); assert.ok(L.pending.wait <= 4);
});
test('fire: music starts, null stops, sting returns the one-shot and leaves the music', () => {
  const L = createScoreLogic(CUES);
  assert.equal(L.fire({ music: 'tension', sting: 'diego' }), 'diego'); assert.equal(L.current, 'tension');
  assert.equal(L.fire({ type: 'walk' }), null); assert.equal(L.current, 'tension');
  assert.equal(L.fire({ sting: 'nope' }), null);
  L.fire({ music: null }); assert.equal(L.current, null);
});
test('a once-through cue that ends, or whose file fails, leaves the music none', () => {
  const L = createScoreLogic(CUES);
  L.start('theme'); run(L, 2); L.finish('theme');
  assert.equal(L.current, null); assert.equal(run(L, 0.1).layers.length, 0);
});
test('ducking: about -5.5 dB under a line, -8 dB under a call, recovers', () => {
  const L = createScoreLogic(CUES);
  L.start('tension'); run(L, 2);
  assert.equal(run(L, 0.1).duck > 0.99, true);
  const sp = run(L, 1, { speaking: true }).duck;
  assert.ok(Math.abs(sp - DUCK_SPEECH) < 0.01, sp);
  assert.ok(Math.abs(20 * Math.log10(sp) + 5.5) < 0.1);
  const call = run(L, 1.5, { speaking: true, onCall: true }).duck;
  assert.ok(Math.abs(call - DUCK_CALL) < 0.01, call);
  assert.ok(run(L, 0.1, { speaking: true }).duck < 0.5, 'not instant back');
  assert.ok(run(L, 3).duck > 0.97, 'recovers');
  assert.ok(DUCK_CALL < DUCK_SPEECH);
  assert.ok(Math.abs(20 * Math.log10(DUCK_CALL) + 8) < 0.01);
});

// ---- the glue, with a fake audio context ----
function fakeEnv({ fail = false } = {}) {
  const made = { sources: [], gains: [] };
  const node = () => ({ connect() {}, disconnect() {}, gain: { value: 0, setTargetAtTime(v) { this.value = v; } } });
  const ctx = { state: 'running', currentTime: 0, destination: {}, createGain() { const g = node(); made.gains.push(g); return g; },
    createBufferSource() { const s = { ...node(), start() { this.started = true; }, stop() { this.stopped = true; } }; made.sources.push(s); return s; },
    async decodeAudioData(b) { return { duration: 100, bytes: b.byteLength }; } };
  let cb = null; const fetched = [];
  const W = { audio: { ctx, bus: { music: node(), master: node() } }, asset: (u) => `http://127.0.0.1:4981/${u}`, voice: { left: () => 0 } };
  const store = new Map();
  const env = { W, ctx, made, fetched, store,
    opts: { raf: (f) => { cb = f; }, fetchFn: async (u) => { fetched.push(u); if (fail) return { ok: false, status: 404 }; return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; },
      store: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } },
    frames: async (n = 3) => { for (let i = 0; i < n; i++) { cb?.(); await new Promise((r) => setTimeout(r, 5)); } } };
  return env;
}
const DEF = { id: 'mandi-test', score: { cues: { tension: { url: 'score/tension.ogg', loop: true, loopStart: 4, loopEnd: 60 }, diego: 'score/diego.ogg' } } };

test('cues load lazily: nothing fetched until a cue is wanted; a sting plays over everything', async () => {
  const e = fakeEnv(); const S = installScore(e.W, DEF, e.opts);
  await e.frames(); assert.equal(e.fetched.length, 0);
  S.fire({ music: 'tension' }); await e.frames(4);
  assert.deepEqual(e.fetched, ['http://127.0.0.1:4981/score/tension.ogg']);
  const src = e.made.sources[0]; assert.equal(src.loop, true); assert.equal(src.loopStart, 4); assert.equal(src.loopEnd, 60); assert.ok(src.started);
  S.fire({ sting: 'diego' }); await e.frames(3);
  assert.equal(e.made.sources.length, 2); assert.equal(e.made.sources[1].loop === true, false);
  assert.equal(e.fetched.length, 2);
});
test('a file that fails to load: the game carries on silently', async () => {
  const e = fakeEnv({ fail: true }); const S = installScore(e.W, DEF, e.opts);
  const warn = console.warn; console.warn = () => {};
  try { S.fire({ music: 'tension', sting: 'diego' }); await e.frames(6); } finally { console.warn = warn; }
  assert.equal(e.made.sources.length, 0); assert.equal(S.logic.current, null);
  S.fire({ music: null }); await e.frames(2);
});
test('the Score toggle and volume are saved per game; off makes no sound and no fetch', async () => {
  const e = fakeEnv(); const S = installScore(e.W, DEF, e.opts);
  S.setOn(false); S.setVol(0.5);
  assert.deepEqual(JSON.parse(e.store.get('mc.score.mandi-test.v1')), { on: false, vol: 0.5 });
  S.fire({ music: 'tension' }); await e.frames(4); assert.equal(e.fetched.length, 0);
  const e2 = fakeEnv(); e2.store.set('mc.score.mandi-test.v1', JSON.stringify({ on: false, vol: 0.3 }));
  const S2 = installScore(e2.W, DEF, e2.opts); assert.equal(S2.on, false); assert.equal(S2.vol, 0.3);
});
test('the score ducks under a spoken line and a call in the glue too', async () => {
  const e = fakeEnv(); const S = installScore(e.W, DEF, e.opts);
  S.fire({ music: 'tension' }); await e.frames(3);
  e.W.voice.left = () => 2; await e.frames(1);
  const t0 = performance.now(); while (performance.now() - t0 < 900) await e.frames(1);
  assert.ok(S.logic.duck < 0.6 && S.logic.duck > 0.5, S.logic.duck);
});

// ---- a world without a score is as before ----
test('no score: installScore does nothing, W gets nothing, no timer, no fetch', async () => {
  const e = fakeEnv(); let raf = 0; const before = Object.keys(e.W).join();
  assert.equal(installScore(e.W, { id: 'x' }, { ...e.opts, raf: () => raf++ }), null);
  assert.equal(raf, 0); assert.equal(e.fetched.length, 0); assert.equal(Object.keys(e.W).join(), before); assert.equal(e.W.score, undefined);
  assert.equal(installScore(e.W, { id: 'x', score: { cues: {} } }, e.opts), null);
  assert.equal(installScore(e.W, { id: 'x', score: { cues: { a: { url: 5 } } } }, e.opts), null);
});
test('pack check: a valid score passes, bad ones are refused, none is as before', () => {
  const dir = new URL('../tools/storyrun/test-packs/', import.meta.url);
  const w = JSON.parse(require_read(new URL('fold-phone.json', dir)));
  const base = check(w);
  const w2 = { ...w, score: DEF.score }; assert.deepEqual(check(w2), base);
  const w3 = { ...w }; assert.deepEqual(check(w3), base);
  for (const bad of [{ cues: {} }, { cues: { 'Bad Name': { url: 'x' } } }, { cues: { a: {} } }, { cues: { a: { url: 'x', vol: 2.5 } } }, { cues: { a: { url: 'x', bar: -1 } } }, 'loud', []])
    assert.ok(check({ ...w, score: bad }).length > base.length, JSON.stringify(bad));
});
test('cuesOf resolves urls and drops bad cues', () => {
  const c = cuesOf({ cues: { a: 'x.ogg', b: { url: 'y.ogg', loop: true, bar: 2, vol: 0.5 }, c: {}, d: { url: 'z' } } }, (u) => (u === 'z' ? null : `/p/${u}`));
  assert.deepEqual(Object.keys(c), ['a', 'b']); assert.equal(c.a.url, '/p/x.ogg'); assert.equal(c.b.vol, 0.5); assert.equal(c.b.loop, true);
  assert.equal(cuesOf({ cues: { a: { url: 'x', vol: 1.5 }, b: { url: 'y', vol: 9 } } }).a.vol, 1.5);
  assert.equal(cuesOf({ cues: { b: { url: 'y', vol: 9 } } }).b.vol, 2);
});
test('makeup gain: +6 dB into a limiter on the music bus; stings through their own chain', async () => {
  assert.ok(Math.abs(20 * Math.log10(MAKEUP) - 6) < 0.01 && MAKEUP_DB === 6);
  const e = fakeEnv(); const made = []; const ctx = e.ctx;
  ctx.createDynamicsCompressor = () => { const c = { connect() {}, disconnect() {}, threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } }; made.push(c); return c; };
  const S = installScore(e.W, DEF, e.opts);
  S.fire({ music: 'tension' }); await e.frames(3);
  assert.equal(made.length, 1); assert.equal(made[0].threshold.value, -6); assert.equal(made[0].ratio.value, 12);
  assert.ok(e.made.gains.some((g) => Math.abs(g.gain.value - MAKEUP) < 1e-9));
  S.fire({ sting: 'diego' }); await e.frames(3); assert.equal(made.length, 2);
});
import fs from 'node:fs';
function require_read(u) { return fs.readFileSync(u, 'utf8'); }
