/**
 * Mandi's Revenge's voices (deploy/migrate.mjs 2026-11-27-mandis-revenge-voice). Part of `npm run check`. The record's
 * world differs from the unvoiced one 2026-11-27-mandis-revenge sealed (MR_VOICE_FROM, what gamemog.com plays) in its
 * story (the 28 Nov story pass), its voice plan's clips, the credits' voices and the bodies that changed since (MR_BODIES_WAS:
 * what gamemog.com's draft holds for each; the migration adds the record's in their place). On a fresh copy of deploy/seed.db.gz in a temporary folder
 * (its Story Kit store beside it): it waits while the Story Kit is off and while the game is not there; after
 * 2026-11-27-mandis-revenge on a fresh disk (which already seals the voiced record) it is "already there"; on the state
 * gamemog.com has (the unvoiced world sealed in the kept draft, no clips, its pack and module) it seals the voiced world
 * and every clip into the kept store draft in place (the old world kept, still served) and leaves the title, the words,
 * the art and hidden as they are; run again it is "already there"; a game playing some other world is left alone.
 * The publish needs Mandi's and Jay's private bodies (never in the repo): on a machine without them (MR_<ID>_GLB or the
 * character folders beside the checkout) only the record's own checks run. Nothing touches data/.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { StoryStore } from '../lib/storykit-store.ts';
import { privateSource, PREMIUM, MR_VOICE } from './storykit-showcase-mandi.ts';

type Ok = (name: string, cond: boolean, detail?: string) => void;
type Migration = { id: string; async?: boolean; run: (db: unknown, p: string) => unknown };
const PUB_ID = '2026-11-27-mandis-revenge', ID = '2026-11-27-mandis-revenge-voice', DLG_ID = '2026-11-28-mandis-revenge-dialogue', J56_ID = '2026-11-28-mandis-revenge-jay56';
const sha = (b: string | Uint8Array) => createHash('sha256').update(b).digest('hex');
/** The bodies gamemog.com's sealed draft holds that the record has changed since (name -> the old SHA-256 and bytes). */
export const MR_BODIES_WAS: Record<string, { hash: string; bytes: number }> = {
  mandi: { hash: 'e0f5712010a4fda910de89ad180f182d0fe059024c37ebdba4018e746c6f873d', bytes: 6431220 },
  jay: { hash: 'efdd4836b1603c0a6516d46656fe493ae640315c597a9a99c6dd15b1e7666156', bytes: 4333104 },
  diego: { hash: 'a8dc8bfcc5d869d7ea1f1799ac1b324f8360016d6d3c107de08c99164910827f', bytes: 2900496 },
  brick: { hash: 'dd8603fa7ca2e5668b29dc4f56f7a8a4dfbc333159e54c72ec79b3d4bb0e7d54', bytes: 2873216 },
};

/** The bodies release r44 sealed (MR_JAY56_FROM's draft) that the record has changed since: Jay jmh-52 (now jmh-56). */
export const MR_BODIES_R44: Record<string, { hash: string; bytes: number }> = {
  jay: { hash: 'bec733489033f1b26becb62676d221cfde6198ad327031df528ae2ea75390547', bytes: 4241528 },
};

/** The bodies release r43 sealed (MR_DIALOGUE_FROM's draft) that the record has changed since: Jay jmh-37 (now jmh-56). */
export const MR_BODIES_R43: Record<string, { hash: string; bytes: number }> = {
  jay: { hash: '56ff0cb30be25fd9bc48c0d87d8e30fb7aa6bf99eafd68f1fee03ef4afaa8d25', bytes: 4200832 },
};

export async function runMandiVoiceChecks(ok: Ok) {
  console.log('\nMandi\'s Revenge voices (deploy/migrate.mjs ' + ID + ')');
  const { migrate, MIGRATIONS, MR_VOICE_FROM, MR_DIALOGUE_FROM, MR_JAY56_FROM } = await import('../deploy/migrate.mjs') as { migrate: (p: string) => Promise<void> | void; MIGRATIONS: Migration[]; MR_VOICE_FROM: string; MR_DIALOGUE_FROM: string; MR_JAY56_FROM: string };
  const iPub = MIGRATIONS.findIndex((m) => m.id === PUB_ID), iV = MIGRATIONS.findIndex((m) => m.id === ID);
  ok('the voices are one migration of their own, async, after the publish', iPub >= 0 && iV > iPub && !!MIGRATIONS[iV].async, `${iPub} ${iV}`);
  const iD = MIGRATIONS.findIndex((m) => m.id === DLG_ID);
  ok('the dialogue pass is a migration of its own, async, after the voices (chained on release r43\'s world)', iD > iV && !!MIGRATIONS[iD]?.async && /^[0-9a-f]{64}$/.test(MR_DIALOGUE_FROM) && MR_DIALOGUE_FROM !== MR_VOICE_FROM, `${iV} ${iD}`);
  const iJ = MIGRATIONS.findIndex((m) => m.id === J56_ID);
  ok('Jay jmh-56 (release r45) is a migration of its own, async, after the dialogue pass (chained on release r44\'s world)', iJ > iD && !!MIGRATIONS[iJ]?.async && /^[0-9a-f]{64}$/.test(MR_JAY56_FROM) && ![MR_VOICE_FROM, MR_DIALOGUE_FROM].includes(MR_JAY56_FROM), `${iD} ${iJ}`);
  if (iPub < 0 || iV < 0 || iD < 0 || iJ < 0) return;
  const PUB = MIGRATIONS[iPub], V = MIGRATIONS[iV], DLG = MIGRATIONS[iD], J56 = MIGRATIONS[iJ];
  const R = JSON.parse(readFileSync('deploy/migrations/mandis-revenge-story.json', 'utf8'));
  const worldText = readFileSync('deploy/migrations/mandis-revenge/world.json', 'utf8'), W = JSON.parse(worldText);
  const clips = R.files.filter((f: any) => f.kind === 'voice'), man = JSON.parse(readFileSync(MR_VOICE, 'utf8'));
  const lines = new Set((W.voice.lines as any[]).filter((l) => !l.rec).map((l) => l.clip));
  ok('the record\'s world is voiced: every line of its plan has its clip, each in the voice record and the build', R.world.hash !== MR_VOICE_FROM
    && lines.size === clips.length && Object.keys(W.voice.clips).length === lines.size && [...lines].every((c) => W.voice.clips[c] && man.clips[c]?.secs > 0)
    && clips.every((f: any) => sha(readFileSync(f.src)) === f.hash), `${clips.length} clips, ${lines.size} lines`);
  ok('... the credits roll names the voices as the voice record credits them, and no credit names the assistant',
    JSON.stringify(R.pack.credits.voices) === JSON.stringify(man.credit.split(/(?<=\.) (?=[A-Z])/)) && !/claude|opus|anthropic/i.test(JSON.stringify(R.pack.credits) + man.credit));
  const priv = PREMIUM.map((id) => [id, privateSource(id)] as const);
  if (priv.some(([, s]) => !s)) { ok('(the migration\'s run waits for the private bodies: not on this machine, skipped)', true); return; }

  const dir = mkdtempSync(path.join(tmpdir(), 'mr-voice-')), p = path.join(dir, 'gamemog.db');
  const sk = process.env.STORYKIT, log = console.log, err = console.error;
  const run = async (m: Migration, d: DatabaseSync) => { d.exec('BEGIN'); try { const n = String(await m.run(d, p)); d.exec('COMMIT'); return n; } catch (e) { d.exec('ROLLBACK'); return `threw: ${(e as Error).message}`; } };
  try {
    // (the private bodies where the server keeps them, beside its database)
    mkdirSync(path.join(dir, 'storykit-private'));
    for (const [, s] of priv) copyFileSync(s!, path.join(dir, 'storykit-private', `${sha(readFileSync(s!))}.glb`));
    writeFileSync(p, gunzipSync(readFileSync('deploy/seed.db.gz')));
    delete process.env.STORYKIT;
    console.log = () => {}; console.error = () => {};
    try { await migrate(p); } finally { console.log = log; console.error = err; }
    const db = new DatabaseSync(p);
    ok('with the Story Kit off it waits (unrecorded)', /^threw: waiting: the Story Kit is off/.test(await run(V, db)) && !db.prepare('SELECT 1 FROM migrations WHERE id = ?').get(ID));
    process.env.STORYKIT = 'on';
    ok('before the game is published it waits', /^threw: waiting: Mandi's Revenge is not in this database/.test(await run(V, db)));
    const pub = await run(PUB, db);
    ok('2026-11-27-mandis-revenge still publishes on a fresh disk (the voiced record)', /^published \/g\/mandis-revenge HIDDEN/.test(pub), pub);
    const row = () => db.prepare("SELECT * FROM games WHERE slug = 'mandis-revenge'").get() as any;
    { const note = await run(V, db);
      ok('after it, on a fresh disk it is already there (the publish sealed the record\'s world)', /^already there/.test(note), note); }

    // gamemog.com's state: the unvoiced world sealed in the kept draft (the same bodies, no clips), its pack and module,
    // the game shown. The old world is a stand-in with MR_VOICE_FROM's hash
    const store = new StoryStore(path.join(dir, 'storykit'));
    const g0 = row(), m0 = JSON.parse(g0.meta), draftId = m0.storykit.pack;
    const oldText = JSON.stringify({ ...W, voice: { ...W.voice, clips: {} } });
    const setLive = (FROM = MR_VOICE_FROM, oldBodies = true) => {
      const bp = store.blobPath(FROM, 'json');
      mkdirSync(path.dirname(bp), { recursive: true }); writeFileSync(bp, oldText);
      store.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(FROM, 'json', Buffer.byteLength(oldText), 1);
      store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(FROM, Buffer.byteLength(oldText), draftId);
      store.db.prepare("DELETE FROM files WHERE draft_id = ? AND (name LIKE 'was-%' OR kind = 'voice')").run(draftId);
      // (the bodies as gamemog.com's draft has them: the ones changed since, at their old hashes)
      if (oldBodies) for (const [name, w] of Object.entries(MR_BODIES_WAS)) store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(w.hash, w.bytes, draftId, name);
      store.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run('{"was":1}', FROM, draftId);
      const meta = { ...m0, storykit: { ...m0.storykit, world: FROM } };
      db.prepare('UPDATE games SET meta = ?, code = ?, hidden = 0 WHERE id = ?').run(JSON.stringify(meta), 'GameMog.world({ storykit: {"was":1} });\n', g0.id);
    };
    setLive();
    { const before = row(), note = await run(V, db), g = row(), m = JSON.parse(g.meta), d = store.db.prepare('SELECT * FROM drafts WHERE id = ?').get(draftId) as any;
      const was = store.db.prepare('SELECT hash FROM files WHERE draft_id = ? AND name = ?').get(draftId, `was-${MR_VOICE_FROM}.json`) as any;
      ok('on gamemog.com\'s state it plays the voiced world in place: same id and slug, meta and module the record\'s',
        g.id === g0.id && g.slug === 'mandis-revenge' && m.storykit.world === R.world.hash && m.storykit.pack === draftId
          && g.code === `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n` && note.includes(`plays ${R.world.hash.slice(0, 12)} (was ${MR_VOICE_FROM.slice(0, 12)}, kept)`), note);
      ok('... sealed into the same kept store draft (its pack the record\'s), the old one kept as a was- row, both served',
        d.state === 'kept' && d.game_id === g.id && d.world === R.world.hash && d.pack === JSON.stringify(R.pack) && was?.hash === MR_VOICE_FROM
          && store.read(`${R.world.hash}.json`)?.hash === R.world.hash && store.read(`${MR_VOICE_FROM}.json`)?.hash === MR_VOICE_FROM);
      const n = (store.db.prepare("SELECT COUNT(*) n FROM files WHERE draft_id = ? AND kind = 'voice'").get(draftId) as any).n;
      ok(`... every clip (${clips.length}) a voice file of the draft, each served`, n === clips.length && clips.every((f: any) => store.read(`${f.hash}.ogg`)?.hash === f.hash) && note.includes(`${clips.length} voice clips added`), `${n} ${note}`);
      const bodiesNow = R.files.filter((f: any) => f.kind === 'glb' && MR_BODIES_WAS[f.name]);
      ok(`... the changed bodies (${Object.keys(MR_BODIES_WAS).join(', ')}) replaced by the record's, each served`,
        bodiesNow.length === Object.keys(MR_BODIES_WAS).length && bodiesNow.every((f: any) => f.hash !== MR_BODIES_WAS[f.name].hash
          && (store.db.prepare("SELECT hash FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(draftId, f.name) as any)?.hash === f.hash
          && store.read(`${f.hash}.glb`)?.hash === f.hash) && note.includes(`${bodiesNow.length} bodies changed`), note);
      ok('... its title, tagline, art and hidden as they were; the rest of its meta too',
        g.title === before.title && g.tagline === before.tagline && Buffer.from(g.cover).equals(Buffer.from(before.cover)) && Buffer.from(g.art_wide).equals(Buffer.from(before.art_wide)) && g.hidden === 0
          && m.title === m0.title && m.blurb === m0.blurb && m.storykit.credit === m0.storykit.credit && m.storykit.packId === 'mandis-revenge' && m.storykit.showcase === true);
      const again = await run(V, db);
      ok('... run again it is already there', /^already there/.test(again), again); }

    { setLive();
      const g = row(), m = JSON.parse(g.meta), other = 'f'.repeat(64);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m, storykit: { ...m.storykit, world: other } }), g.id);
      const note = await run(V, db), h = row();
      ok('a game playing some other world (patched since) is left alone', /^left alone/.test(note) && JSON.parse(h.meta).storykit.world === other, note); }

    { setLive();
      // (a changed private body not in the server's store yet: it waits, nothing written)
      const jay = R.files.find((f: any) => f.kind === 'glb' && f.name === 'jay'), pj = path.join(dir, 'storykit-private', `${jay.hash}.glb`), kept = readFileSync(pj);
      rmSync(pj);
      const note = await run(V, db), g = row();
      ok('a changed private body not on the server yet: it waits (nothing written)', /^threw: waiting: the private body jay/.test(note) && JSON.parse(g.meta).storykit.world === MR_VOICE_FROM
        && !(store.db.prepare("SELECT COUNT(*) n FROM files WHERE draft_id = ? AND kind = 'voice'").get(draftId) as any).n, note);
      writeFileSync(pj, kept); }
    { // (gamemog.com after release r43: the voiced record of 28 Nov morning (MR_DIALOGUE_FROM) sealed, its bodies the
      // record's; the dialogue pass seals over it, the credit the record's)
      setLive(MR_DIALOGUE_FROM, false);
      // (the bodies as release r43 sealed them: the record's, but Jay's jmh-37)
      for (const f of R.files.filter((x: any) => x.kind === 'glb')) {
        const w = MR_BODIES_R43[f.name] ?? f;
        store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(w.hash, w.bytes, draftId, f.name);
      }
      const g0 = row(), m0 = JSON.parse(g0.meta);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m0, storykit: { ...m0.storykit, credit: 'the old credit' } }), g0.id);
      const v = await run(V, db), note = await run(DLG, db), g = row(), m = JSON.parse(g.meta), d = store.db.prepare('SELECT * FROM drafts WHERE id = ?').get(draftId) as any;
      const was = store.db.prepare('SELECT hash FROM files WHERE draft_id = ? AND name = ?').get(draftId, `was-${MR_DIALOGUE_FROM}.json`) as any;
      ok('on release r43\'s state the voices migration leaves it alone and the dialogue pass seals the record\'s world in place, the old one kept',
        /^left alone/.test(v) && m.storykit.world === R.world.hash && d.world === R.world.hash && was?.hash === MR_DIALOGUE_FROM && g.code === `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`
          && note.includes(`was ${MR_DIALOGUE_FROM.slice(0, 12)}`), `${v} | ${note}`);
      const bodyNow = (n: string) => (store.db.prepare("SELECT hash FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(draftId, n) as any)?.hash;
      const rec = Object.fromEntries(R.files.filter((x: any) => x.kind === 'glb').map((x: any) => [x.name, x.hash]));
      ok(`... only Jay's body changed (r43's jmh-37 -> the record's ${String(rec.jay).slice(0, 12)}), served; every other body as it was`,
        note.includes(`${Object.keys(MR_BODIES_R43).length} bodies changed (${Object.keys(MR_BODIES_R43).join(', ')})`) && rec.jay !== MR_BODIES_R43.jay.hash
          && Object.keys(rec).every((n) => bodyNow(n) === rec[n]) && store.read(`${rec.jay}.glb`)?.hash === rec.jay, note);
      ok('... the credit is the record\'s (Mog City\'s own Kastell); title and the rest of the meta as they were',
        m.storykit.credit === R.meta.storykit.credit && !/DemuriaGT/.test(JSON.stringify(m)) && g.title === g0.title && m.title === m0.title && g.hidden === g0.hidden);
      const again = await run(DLG, db);
      ok('... run again it is already there', /^already there/.test(again), again); }
    { // (gamemog.com after release r44: the dialogue pass's world (MR_JAY56_FROM) sealed with every clip, Jay's body
      // jmh-52; release r45 swaps only Jay's body)
      const g0 = row(), m0 = JSON.parse(g0.meta), draftId = m0.storykit.pack;
      const bp = store.blobPath(MR_JAY56_FROM, 'json');
      mkdirSync(path.dirname(bp), { recursive: true }); writeFileSync(bp, oldText);
      store.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(MR_JAY56_FROM, 'json', Buffer.byteLength(oldText), 1);
      store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(MR_JAY56_FROM, Buffer.byteLength(oldText), draftId);
      for (const [name, w] of Object.entries(MR_BODIES_R44)) store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(w.hash, w.bytes, draftId, name);
      store.db.prepare('UPDATE drafts SET world = ? WHERE id = ?').run(MR_JAY56_FROM, draftId);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m0, storykit: { ...m0.storykit, world: MR_JAY56_FROM } }), g0.id);
      const nClips = () => (store.db.prepare("SELECT COUNT(*) n FROM files WHERE draft_id = ? AND kind = 'voice'").get(draftId) as any).n;
      const clips0 = nClips();
      const dlg = await run(DLG, db), note = await run(J56, db), g = row(), m = JSON.parse(g.meta), d = store.db.prepare('SELECT * FROM drafts WHERE id = ?').get(draftId) as any;
      const was = store.db.prepare('SELECT hash FROM files WHERE draft_id = ? AND name = ?').get(draftId, `was-${MR_JAY56_FROM}.json`) as any;
      const rec = Object.fromEntries(R.files.filter((x: any) => x.kind === 'glb').map((x: any) => [x.name, x.hash]));
      const bodyNow = (n: string) => (store.db.prepare("SELECT hash FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(draftId, n) as any)?.hash;
      ok('on release r44\'s state the dialogue pass leaves it alone and Jay jmh-56 seals the record\'s world in place, the old one kept',
        /^left alone/.test(dlg) && m.storykit.world === R.world.hash && d.world === R.world.hash && was?.hash === MR_JAY56_FROM && g.title === g0.title && g.hidden === g0.hidden
          && note.includes(`was ${MR_JAY56_FROM.slice(0, 12)}`), `${dlg} | ${note}`);
      ok(`... only Jay's body changed (r44's jmh-52 -> the record's ${String(rec.jay).slice(0, 12)}), served; no clip added, every other body as it was`,
        note.includes('0 voice clips added, 1 bodies changed (jay)') && rec.jay !== MR_BODIES_R44.jay.hash && nClips() === clips0
          && Object.keys(rec).every((n) => bodyNow(n) === rec[n]) && store.read(`${rec.jay}.glb`)?.hash === rec.jay, note);
      const again = await run(J56, db);
      ok('... run again it is already there', /^already there/.test(again), again); }
    db.close(); store.db.close();
  } finally {
    console.log = log; console.error = err;
    if (sk === undefined) delete process.env.STORYKIT; else process.env.STORYKIT = sk;
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failed = 0;
  await runMandiVoiceChecks((name, cond, detail) => { console.log(`${cond ? '  ok  ' : '  FAIL'} ${name}${!cond && detail ? `: ${detail}` : ''}`); if (!cond) failed++; });
  process.exit(failed ? 1 : 0);
}
