// The one loading meter (index.html, window.mcLoad): weighted stages, monotonic, held under 100% until done(), the place's own
// name, and the markup it fills (the overlay's bar and stage line, the gate's meter). Its inline script is run here against a
// small fake page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.split('<script>').map((x) => x.split('</script>')[0]).find((x) => x.includes('window.mcLoad = {'));
assert.ok(src, 'the meter script is in index.html');

function page(search = '') {
  const els = {}; const mk = (id) => (els[id] = { id, style: { setProperty() {} }, textContent: '', classList: { add() {}, remove() {}, contains: () => false }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, querySelector: (q) => (q === '.mm-fill' ? (els.fill ||= { style: {} }) : q === '.mm-label' ? (els.label ||= { textContent: '' }) : q === '.loader-track' ? (els.track ||= { classList: { remove() {} } }) : null) });
  for (const id of ['loading-overlay', 'loading-progress', 'loading-status', 'loading-stage', 'mc-meter']) mk(id);
  els['loading-overlay'].classList = { add() {}, remove() {}, contains: () => false };
  const document = { documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {}, contains: () => false } }, getElementById: (id) => els[id] || null };
  const window = {}; let frames = [];
  const fn = new Function('window', 'document', 'location', 'URLSearchParams', 'requestAnimationFrame', 'setInterval', 'clearInterval', src);
  fn(window, document, { search }, URLSearchParams, (f) => frames.push(f), () => 0, () => {});
  const flush = () => { const f = frames; frames = []; f.forEach((x) => x()); };
  return { M: window.mcLoad, els, flush };
}

test('weighted stages: the bar is their share, never backward, and held under 1 until done()', () => {
  const { M, flush } = page('?pack=x.json&town=us-1714000');
  const seen = [];
  const note = () => seen.push(M.value);
  note(); M.count('engine', 5, 10); note(); M.set('town', 0.5); note(); M.set('town', 0.2); note();   // a stage never goes back
  M.set('pack', 1); note(); M.expect('cast'); note();                                              // a stage appearing late does not pull the bar back
  M.set('engine', 1); M.set('town', 1); M.set('build', 1); M.set('cast', 1); note();
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1] - 1e-12, `backward at ${i}: ${seen}`);
  assert.ok(M.value < 1, 'start is still to do');
  assert.ok(M.value <= 0.99);
  M.done(); flush(); assert.equal(M.value, 1);
});
test('stage labels follow the first stage not yet full', () => {
  const { M } = page('?pack=x.json&town=t');
  assert.equal(M.stage, 'Loading the engine');
  M.set('engine', 1); assert.equal(M.stage, 'Loading the city');
  M.set('town', 1); assert.equal(M.stage, 'Loading the story');
  M.set('pack', 1); assert.equal(M.stage, 'Getting the city ready');
  M.set('build', 1); M.expect('cast'); assert.equal(M.stage, 'Loading characters');
  M.set('cast', 1); M.expect('voices'); assert.equal(M.stage, 'Loading voices');
  M.set('voices', 1); assert.equal(M.stage, 'Almost there');
});
test('the place name is the pack\'s or the town\'s own; generic while unknown; New York is Manhattan; SF is San Francisco', () => {
  const a = page('?city=pkg&town=us-1714000&pack=x.json'); assert.equal(a.M.line(), 'Loading…');
  a.M.place('Chicago, Illinois, United States'); assert.equal(a.M.line(), 'Loading Chicago…');
  a.M.place(''); assert.equal(a.M.line(), 'Loading Chicago…');
  assert.equal(page('').M.line(), 'Loading Manhattan…');
  assert.equal(page('?city=sf').M.line(), 'Loading San Francisco…');
  assert.equal(page('?city=pkg&town=x').M.line(), 'Loading…');
});
test('it draws: the overlay bar and stage line, the gate\'s meter with its words, all from the same number', () => {
  const { M, els, flush } = page('?pack=x.json');
  M.count('engine', 5, 10); flush();
  assert.match(els['loading-stage'].textContent, /^Loading the engine · \d+%$/);
  assert.equal(els['loading-status'].textContent, 'Loading Manhattan…');
  assert.equal(els['loading-progress'].style.transform, `scaleX(${M.value})`);
  assert.equal(els.fill.style.transform, `scaleX(${M.value})`);
  assert.match(els.label.textContent, /· \d+%$/);
});
test('markup: the starting words and the meter are in the page, the bar no longer indeterminate by text, "Manhattan" not hard-coded in the loader', () => {
  assert.match(html, /id="mc-meter"/); assert.match(html, /id="loading-stage"/);
  assert.ok(!/Loading Manhattan…<\/div>/.test(html));
  const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(!main.includes("'Loading Manhattan…'"));
  assert.match(main, /mcLoad\.set\('build'/);
});
