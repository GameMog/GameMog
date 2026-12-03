// C2.2: one render pipeline for the life of the page (a tier change puts its grade on the same object), so every
// override of the frame's render (a story's set, its dressing, the crash camera) survives a tier drop; and the play's
// check that a set scene is really drawn
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
test('a tier change never swaps the RenderPipeline object (San Francisco)', () => {
  const m = src('cities/sf/js/main.js');
  assert.match(m, /const renderPipeline = new THREE\.RenderPipeline\(renderer, colorGrade\.outputNode\);/);
  assert.equal((m.match(/new THREE\.RenderPipeline\(/g) || []).length, 1, 'one pipeline built');
  assert.doesNotMatch(m, /\{[^}]*renderPipeline[^}]*\} = pipelineCache\.get/, 'the cache gives the grade, never a pipeline');
  assert.match(m, /renderPipeline\.outputNode = colorGrade\.outputNode; renderPipeline\.needsUpdate = true;/);
  assert.match(m, /urlParams\.get\('tierdrop'\)/);
});
test('New York builds one pipeline too', () => {
  assert.equal((src('js/main.js').match(/new THREE\.RenderPipeline\(/g) || []).length, 1);
});
test("the set's draws are counted and the play checks them", () => {
  assert.match(src('wagmi/storyrun/sets.js'), /get drawn\(\) \{ return drawn; \}/);
  assert.match(src('tools/storyrun/hw-slice.mjs'), /set scene not drawn/);
});
