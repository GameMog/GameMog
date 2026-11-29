// tools/release/bundle-wagmi.mjs: the PLAN and a dry run for bundling wagmi/*.js at engine release (phone-ready story
// worlds, Workstream C5). NOT wired into the dev setup or any release: the game is still served unbundled, as before.
//
// Why: a story world's boot asks for ~240 ES modules of wagmi/ one by one (each a request; on a phone on a mobile
// network, ~250 round trips before play). Bundled, the boot graph is a few chunks.
//
// The plan (each step its own release, checked with the phone probe and the engine tests):
//   1. Entries: the module scripts index.html loads (wagmi/game.js, wagmi/touch.js, wagmi/phone.js) and every module
//      the game imports at run time by a literal path (import('./storyrun/index.js') ...): esbuild follows them with
//      code splitting, so a module first imported late (a mission's, a vehicle's) stays a chunk of its own, loaded when
//      it was before.
//      A module game.js installs by a variable path (importRetry(() => import(m), m), its install list) is not followed:
//      the release lists those paths as entries too (the dry run of 29 Nov: 104 of 243 modules reached from the three
//      module scripts alone, 37 chunks, 2,621 KB of source to 1,324 KB minified; the rest by those variable paths).
//   2. External: three, three/webgpu, three/tsl, three/addons/* (the import map, jsDelivr) and every vendor/ wasm glue
//      (recast, jolt): never bundled; they stay where the import map and VENDOR say.
//   3. Kept as files: a module that finds its own files by import.meta.url (listed by this script) is either left
//      unbundled (external, by its path) or given its base by the release (a constant); a module imported by a
//      template path (import(`./${name}.mjs`)) cannot be followed and is left as a file.
//   4. Out: release/wagmi/ beside wagmi/ (same depth, so every relative fetch in a chunk resolves as it did), with the
//      cache stamp in the chunk names (the ?v= stamp's job); index.html's module scripts point at the entry chunks in the
//      release commit only. Dev keeps wagmi/ as it is: index.html in the repo is unchanged, the release script rewrites
//      a copy.
//   5. Check: node --test tests/*.test.*, the phone probe (requests before play), a desktop and a phone playthrough of
//      one story world and New York, before the owner's go-ahead.
//
// The dry run (this script): bundles the entries into an out folder you name (never into the repo) and reports the
// modules, requests and bytes before and after, and the modules step 3 has to keep as files.
//   node tools/release/bundle-wagmi.mjs <out dir> [--esbuild <path to a node_modules with esbuild>]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '../..');
const out = process.argv[2];
if (!out || path.resolve(out).startsWith(ROOT + path.sep)) { console.error('usage: bundle-wagmi.mjs <out dir outside the repo> [--esbuild <node_modules dir>]'); process.exit(2); }
const at = process.argv.indexOf('--esbuild'), from = at > 0 ? process.argv[at + 1] : path.join(ROOT, '..', 'GameMog', 'node_modules');
const esbuild = createRequire(path.join(from, 'x.js'))('esbuild');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const entries = [...html.matchAll(/<script type="module" src="(wagmi\/[\w/.-]+\.js)[^"]*"><\/script>/g)].map((m) => path.join(ROOT, m[1]));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'build' ? [] : walk(path.join(d, e.name))) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const all = walk(path.join(ROOT, 'wagmi'));
const metaUrl = all.filter((f) => /import\.meta\.url/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
const templated = all.filter((f) => /import\(\s*`[^`]*\$\{/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));

const r = await esbuild.build({
  entryPoints: entries, bundle: true, splitting: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true,
  outdir: path.join(out, 'wagmi'), outbase: path.join(ROOT, 'wagmi'), metafile: true, logLevel: 'error', write: true,
  // (step 2: the import map's three and the vendor glue stay outside; any other bare or absolute path likewise)
  external: ['three', 'three/*', '/vendor/*', '../vendor/*', './vendor/*', 'https:*'],
  // (step 3: the modules that find their own files stay files)
  plugins: [{ name: 'keep-files', setup(b) { b.onResolve({ filter: /\.js$/ }, (a) => { const p = path.resolve(a.resolveDir, a.path); return metaUrl.includes(path.relative(ROOT, p)) && a.kind !== 'entry-point' ? { path: a.path, external: true } : null; }); } }],
});
const inputs = Object.keys(r.metafile.inputs).filter((f) => f.includes('wagmi/'));
const outs = Object.entries(r.metafile.outputs).filter(([f]) => f.endsWith('.js'));
const bytesIn = inputs.reduce((n, f) => n + fs.statSync(path.resolve(process.cwd(), f)).size, 0), bytesOut = outs.reduce((n, [, o]) => n + o.bytes, 0);
console.log(JSON.stringify({
  entries: entries.map((f) => path.relative(ROOT, f)), wagmiModules: all.length, bundledModules: inputs.length, chunks: outs.length,
  kb: { modules: Math.round(bytesIn / 1024), chunks: Math.round(bytesOut / 1024) }, keptAsFiles: { importMetaUrl: metaUrl, templateImports: templated },
}, null, 1));
