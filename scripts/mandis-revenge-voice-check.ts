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
const PUB_ID = '2026-11-27-mandis-revenge', ID = '2026-11-27-mandis-revenge-voice', DLG_ID = '2026-11-28-mandis-revenge-dialogue', J56_ID = '2026-11-28-mandis-revenge-jay56', R46_ID = '2026-11-28-mandis-revenge-r46', R47_ID = '2026-11-29-mandis-revenge-r47';
const sha = (b: string | Uint8Array) => createHash('sha256').update(b).digest('hex');
/** The bodies gamemog.com's sealed draft holds that the record has changed since (name -> the old SHA-256 and bytes). */
export const MR_BODIES_WAS: Record<string, { hash: string; bytes: number }> = {
  mandi: { hash: 'e0f5712010a4fda910de89ad180f182d0fe059024c37ebdba4018e746c6f873d', bytes: 6431220 },
  jay: { hash: 'efdd4836b1603c0a6516d46656fe493ae640315c597a9a99c6dd15b1e7666156', bytes: 4333104 },
  diego: { hash: 'a8dc8bfcc5d869d7ea1f1799ac1b324f8360016d6d3c107de08c99164910827f', bytes: 2900496 },
  brick: { hash: 'dd8603fa7ca2e5668b29dc4f56f7a8a4dfbc333159e54c72ec79b3d4bb0e7d54', bytes: 2873216 },
};

/** The bodies release r45 sealed (MR_R46_FROM's draft) that the record has changed since: Mandi before the white fox coat, Diego before the black overcoat. */
export const MR_BODIES_R45: Record<string, { hash: string; bytes: number }> = {
  mandi: { hash: '156760365f47c5e3bd889211527e60598bc3fcd12b2060bb49af0aef18241a24', bytes: 6240084 },
  diego: { hash: '192e8dbffa49f13d8bd2131c2c476aef8b22ebf7390965c2b3a2b804d4e63c98', bytes: 3479756 },
};

/** The bodies release r46 sealed (MR_R47_FROM's draft) that the record has changed since: the six side-cast bodies before their smoother shoulders. */
export const MR_BODIES_R46: Record<string, { hash: string; bytes: number }> = {
  brick: { hash: 'f727c3013bc5b9bf23e768c0f6ead7ba46d70ec2b409fd6b25eb3b97ab8910f3', bytes: 2631560 },
  gloria: { hash: '743acecc55814761944168d7dfd64aac295bf83899a8e0b035b85d061db0d60b', bytes: 2453972 },
  simone: { hash: '268279b48fb56134aaa3c8debad7506ab5130c56cc060a49efd5674ed407b683', bytes: 1938860 },
  bernie: { hash: 'fbaf1664ab7391ffa3ead31738ca5de91a02a7da748635be23754054991592ca', bytes: 2409712 },
  'deckhand-red': { hash: '89e7b03f9ef34ab94606f7367d57215ef6390e9428ca73779f0aaaca9d8b6f30', bytes: 4313712 },
  'deckhand-blue': { hash: '540276a68afb4ac25f19e69c91b29bce3ebddd6f58ee9bb5307689af955e43d3', bytes: 2833928 },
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
  const { migrate, MIGRATIONS, MR_VOICE_FROM, MR_DIALOGUE_FROM, MR_JAY56_FROM, MR_R46_FROM, MR_R47_FROM, MR_R49_FROM } = await import('../deploy/migrate.mjs') as { migrate: (p: string) => Promise<void> | void; MIGRATIONS: Migration[]; MR_VOICE_FROM: string; MR_DIALOGUE_FROM: string; MR_JAY56_FROM: string; MR_R46_FROM: string; MR_R47_FROM: string; MR_R49_FROM: string };
  const iPub = MIGRATIONS.findIndex((m) => m.id === PUB_ID), iV = MIGRATIONS.findIndex((m) => m.id === ID);
  ok('the voices are one migration of their own, async, after the publish', iPub >= 0 && iV > iPub && !!MIGRATIONS[iV].async, `${iPub} ${iV}`);
  const iD = MIGRATIONS.findIndex((m) => m.id === DLG_ID);
  ok('the dialogue pass is a migration of its own, async, after the voices (chained on release r43\'s world)', iD > iV && !!MIGRATIONS[iD]?.async && /^[0-9a-f]{64}$/.test(MR_DIALOGUE_FROM) && MR_DIALOGUE_FROM !== MR_VOICE_FROM, `${iV} ${iD}`);
  const iJ = MIGRATIONS.findIndex((m) => m.id === J56_ID);
  ok('Jay jmh-56 (release r45) is a migration of its own, async, after the dialogue pass (chained on release r44\'s world)', iJ > iD && !!MIGRATIONS[iJ]?.async && /^[0-9a-f]{64}$/.test(MR_JAY56_FROM) && ![MR_VOICE_FROM, MR_DIALOGUE_FROM].includes(MR_JAY56_FROM), `${iD} ${iJ}`);
  const iR = MIGRATIONS.findIndex((m) => m.id === R46_ID);
  ok('release r46 (the story pass, the score, the new bodies, the words and the town pin) is a migration of its own, async, after the earlier passes and the art (chained on release r45\'s world)',
    iR > iJ && iR > MIGRATIONS.findIndex((m) => m.id === '2026-11-28-mandis-revenge-art') && iR > MIGRATIONS.findIndex((m) => m.id === '2026-11-28-mandis-revenge-hometown') && !!MIGRATIONS[iR]?.async
      && /^[0-9a-f]{64}$/.test(MR_R46_FROM) && ![MR_VOICE_FROM, MR_DIALOGUE_FROM, MR_JAY56_FROM].includes(MR_R46_FROM) && MR_R46_FROM.startsWith('9c37ddb79c09'), `${iJ} ${iR}`);
  const iR7 = MIGRATIONS.findIndex((m) => m.id === R47_ID);
  ok('release r47 (six side-cast bodies, smoother shoulders) is a migration of its own, async, appended after r46 (chained on release r46\'s world)',
    iR7 > iR && !!MIGRATIONS[iR7]?.async && /^[0-9a-f]{64}$/.test(MR_R47_FROM)
      && ![MR_VOICE_FROM, MR_DIALOGUE_FROM, MR_JAY56_FROM, MR_R46_FROM].includes(MR_R47_FROM) && MR_R47_FROM.startsWith('2aa60c35c01b'), `${iR} ${iR7}`);
  // (owner, 29 Nov: release r49, the opening cut to her walk to the Kastell: chained on release r47's world, the last migration)
  const iR9 = MIGRATIONS.findIndex((m) => m.id === '2026-11-30-mandis-revenge-r49');
  ok('release r49 (the opening: her walk to the Kastell, the audition cut) is a migration of its own, async, appended after r47 (chained on release r47\'s world)',
    // (the last Mandi's Revenge migration; Hotel Week's publish, 2026-12-01-hotel-week, may follow it)
    iR9 === MIGRATIONS.map((m) => m.id).filter((id) => id.includes('mandis-revenge')).length - 1 + MIGRATIONS.findIndex((m) => m.id.includes('mandis-revenge')) && iR9 > iR7 && !!MIGRATIONS[iR9]?.async && /^[0-9a-f]{64}$/.test(MR_R49_FROM)
      && ![MR_VOICE_FROM, MR_DIALOGUE_FROM, MR_JAY56_FROM, MR_R46_FROM, MR_R47_FROM].includes(MR_R49_FROM) && MR_R49_FROM.startsWith('11588fc19bcd'), `${iR7} ${iR9}`);
  if (iPub < 0 || iV < 0 || iD < 0 || iJ < 0 || iR < 0 || iR7 < 0) return;
  const PUB = MIGRATIONS[iPub], V = MIGRATIONS[iV], R46 = MIGRATIONS[iR], R47 = MIGRATIONS[iR7];
  const R = JSON.parse(readFileSync('deploy/migrations/mandis-revenge-story.json', 'utf8'));
  const worldText = readFileSync('deploy/migrations/mandis-revenge/world.json', 'utf8'), W = JSON.parse(worldText);
  const clips = R.files.filter((f: any) => f.kind === 'voice' && !String(f.name).startsWith('score-')), man = JSON.parse(readFileSync(MR_VOICE, 'utf8'));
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

    // gamemog.com's state after release r45: the dialogue pass's world (MR_R46_FROM, Jay jmh-56) sealed in the kept draft with its
    // clips, Mandi's and Diego's old bodies, no score, the old words and an old town pin on the row. (The earlier passes' own
    // migrations are recorded there already; their runs are not simulated against this record, which is the r46 world.)
    const store = new StoryStore(path.join(dir, 'storykit'));
    const g0 = row(), m0 = JSON.parse(g0.meta), draftId = m0.storykit.pack;
    const oldText = JSON.stringify({ ...W, voice: { ...W.voice, clips: {} } });
    const oldWords = { tagline: 'the old tagline', blurb: 'the old blurb' };
    const setLive = (FROM = MR_R46_FROM) => {
      const bp = store.blobPath(FROM, 'json');
      mkdirSync(path.dirname(bp), { recursive: true }); writeFileSync(bp, oldText);
      store.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(FROM, 'json', Buffer.byteLength(oldText), 1);
      store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(FROM, Buffer.byteLength(oldText), draftId);
      // (r45 held its own clips, none of the score: every clip of this record but the score is in the draft already; the score is not)
      store.db.prepare("DELETE FROM files WHERE draft_id = ? AND (name LIKE 'was-%' OR name LIKE 'score-%')").run(draftId);
      for (const [name, w] of Object.entries(MR_BODIES_R45)) store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(w.hash, w.bytes, draftId, name);
      store.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run('{"was":1}', FROM, draftId);
      const old = { ...m0, ...oldWords, storykit: { ...m0.storykit, world: FROM, base: { ...m0.storykit.base, cityBuild: 'hometown-htc-0.15.0-hg1-b6f7c162d' }, hometown: { ...m0.storykit.hometown, compiler: 'htc-0.15.0-hg1-b6f7c162d' } } };
      db.prepare('UPDATE games SET meta = ?, code = ?, tagline = ?, blurb = ?, hidden = 0 WHERE id = ?').run(JSON.stringify(old), 'GameMog.world({ storykit: {"was":1} });\n', oldWords.tagline, oldWords.blurb, g0.id);
    };
    const scoreFiles = R.files.filter((f: any) => f.kind === 'voice' && /^score-/.test(f.name));
    ok('the record carries the score: every cue of the pack\'s score is a file of the record, each in the build and an Ogg',
      scoreFiles.length === Object.keys(R.pack.score.cues).length && scoreFiles.length === 8 && scoreFiles.every((f: any) => sha(readFileSync(f.src)) === f.hash)
        && Object.entries<any>(R.pack.score.cues).every(([k, c]) => W.score.cues[k].url === `/storykit/f/${scoreFiles.find((f: any) => f.name === `score-${c.file}`).hash}.ogg`), `${scoreFiles.length}`);
    ok('... the voice plan\'s clips hold no score file (a cue is not a line)', Object.keys(W.voice.clips).every((k) => !/^score-/.test(k)));
    setLive();
    { const before = row(), note = await run(R46, db), g = row(), m = JSON.parse(g.meta), d = store.db.prepare('SELECT * FROM drafts WHERE id = ?').get(draftId) as any;
      const was = store.db.prepare('SELECT hash FROM files WHERE draft_id = ? AND name = ?').get(draftId, `was-${MR_R46_FROM}.json`) as any;
      ok('on release r45\'s state it seals the record\'s world in place: same id and slug, meta and module the record\'s',
        g.id === g0.id && g.slug === 'mandis-revenge' && m.storykit.world === R.world.hash && m.storykit.pack === draftId
          && g.code === `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n` && note.includes(`plays ${R.world.hash.slice(0, 12)} (was ${MR_R46_FROM.slice(0, 12)}, kept)`), note);
      ok('... into the same kept store draft (its pack the record\'s), the old world kept as a was- row, both served',
        d.state === 'kept' && d.game_id === g.id && d.world === R.world.hash && d.pack === JSON.stringify(R.pack) && was?.hash === MR_R46_FROM
          && store.read(`${R.world.hash}.json`)?.hash === R.world.hash && store.read(`${MR_R46_FROM}.json`)?.hash === MR_R46_FROM);
      ok(`... the score (${scoreFiles.length} files) added to the draft, each served as the world's cue url`,
        scoreFiles.every((f: any) => store.read(`${f.hash}.ogg`)?.hash === f.hash && (store.db.prepare("SELECT meta FROM files WHERE draft_id = ? AND name = ?").get(draftId, f.name) as any)?.meta?.includes('"score"'))
          && note.includes(`${scoreFiles.length} voice clips added`), note);
      const rec = Object.fromEntries(R.files.filter((x: any) => x.kind === 'glb').map((x: any) => [x.name, x.hash]));
      const bodyNow = (n: string) => (store.db.prepare("SELECT hash FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(draftId, n) as any)?.hash;
      ok(`... Mandi's and Diego's bodies swapped for the record's (${Object.keys(MR_BODIES_R45).join(', ')}), each served; every other body as it was`,
        Object.keys(MR_BODIES_R45).every((n) => rec[n] !== MR_BODIES_R45[n].hash && bodyNow(n) === rec[n] && store.read(`${rec[n]}.glb`)?.hash === rec[n]) && Object.keys(rec).every((n) => bodyNow(n) === rec[n])
          && note.includes(`${Object.keys(MR_BODIES_R45).length} bodies changed`), note);
      ok('... the row\'s tagline and blurb are the record\'s (the columns and the meta), the town pin base AND hometown too',
        g.tagline === R.meta.tagline && g.blurb === R.meta.blurb && m.tagline === R.meta.tagline && m.blurb === R.meta.blurb
          && JSON.stringify(m.storykit.base) === JSON.stringify(R.meta.storykit.base) && JSON.stringify(m.storykit.hometown) === JSON.stringify(R.meta.storykit.hometown)
          && m.storykit.base.cityBuild !== 'hometown-htc-0.15.0-hg1-b6f7c162d' && note.includes('town pin base+hometown'), note);
      ok('... its title, art and hidden as they were; the rest of its meta too',
        g.title === before.title && Buffer.from(g.cover).equals(Buffer.from(before.cover)) && Buffer.from(g.art_wide).equals(Buffer.from(before.art_wide)) && g.hidden === 0
          && m.title === m0.title && m.storykit.credit === R.meta.storykit.credit && m.storykit.packId === 'mandis-revenge' && m.storykit.showcase === true);
      const again = await run(R46, db);
      ok('... run again it is already there', /^already there/.test(again), again); }

    { setLive();
      const g = row(), m = JSON.parse(g.meta), other = 'f'.repeat(64);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m, storykit: { ...m.storykit, world: other } }), g.id);
      const note = await run(R46, db), h = row();
      ok('a game playing some other world (patched since) is left alone', /^left alone/.test(note) && JSON.parse(h.meta).storykit.world === other, note); }

    { setLive();
      // (a changed private body not in the server's store yet: it waits, nothing written)
      const mandi = R.files.find((f: any) => f.kind === 'glb' && f.name === 'mandi'), pj = path.join(dir, 'storykit-private', `${mandi.hash}.glb`), kept = readFileSync(pj);
      rmSync(pj);
      const note = await run(R46, db), g = row();
      ok('Mandi\'s new private body not on the server yet: it waits (nothing written)', /^threw: waiting: the private body mandi/.test(note) && JSON.parse(g.meta).storykit.world === MR_R46_FROM
        && !(store.db.prepare("SELECT COUNT(*) n FROM files WHERE draft_id = ? AND name LIKE 'score-%'").get(draftId) as any).n, note);
      writeFileSync(pj, kept); }
    // gamemog.com's state after release r46: the r46 world (MR_R47_FROM) in the kept draft with every clip, the score and the new words,
    // the six side-cast bodies before their smoother shoulders.
    const setLive47 = () => {
      setLive(MR_R47_FROM);
      store.db.prepare("DELETE FROM files WHERE draft_id = ? AND name LIKE 'was-%'").run(draftId);
      for (const f of scoreFiles) store.db.prepare("INSERT OR IGNORE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'voice', ?, ?, 'ogg', ?, '{\"score\":1}', 0, 1)").run(draftId, f.name, f.hash, f.bytes);
      // (r46 already holds Mandi's and Diego's bodies as the record names them)
      for (const f of R.files.filter((x: any) => x.kind === 'glb' && ['mandi', 'diego'].includes(x.name))) store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(f.hash, f.bytes, draftId, f.name);
      for (const [name, w] of Object.entries(MR_BODIES_R46)) store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(w.hash, w.bytes, draftId, name);
      db.prepare('UPDATE games SET meta = ?, code = ?, tagline = ?, blurb = ? WHERE id = ?').run(JSON.stringify({ ...m0, storykit: { ...m0.storykit, world: MR_R47_FROM } }), 'GameMog.world({ storykit: {"was":1} });\n', R.meta.tagline, R.meta.blurb, g0.id);
    };
    const six = Object.keys(MR_BODIES_R46), recB = Object.fromEntries(R.files.filter((x: any) => x.kind === 'glb').map((x: any) => [x.name, x.hash]));
    const bodyAt = (n: string) => (store.db.prepare("SELECT hash FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(draftId, n) as any)?.hash;
    ok('release r47 changes exactly six bodies of the record: each file of the build is the record\'s hash, none is the r46 body', six.length === 6
      && six.every((n) => recB[n] !== MR_BODIES_R46[n].hash && sha(readFileSync(`deploy/migrations/mandis-revenge/cast/${n}.glb`)) === recB[n]));
    setLive47();
    { const before = row(), note = await run(R47, db), g = row(), m = JSON.parse(g.meta), d = store.db.prepare('SELECT * FROM drafts WHERE id = ?').get(draftId) as any;
      const was = store.db.prepare('SELECT hash FROM files WHERE draft_id = ? AND name = ?').get(draftId, `was-${MR_R47_FROM}.json`) as any;
      ok('on release r46\'s state it seals the record\'s world in place: same id and slug, the old world kept as a was- row, both served',
        g.id === g0.id && m.storykit.world === R.world.hash && d.world === R.world.hash && d.state === 'kept' && was?.hash === MR_R47_FROM
          && store.read(`${R.world.hash}.json`)?.hash === R.world.hash && store.read(`${MR_R47_FROM}.json`)?.hash === MR_R47_FROM
          && note.includes(`plays ${R.world.hash.slice(0, 12)} (was ${MR_R47_FROM.slice(0, 12)}, kept)`), note);
      ok('... the six bodies swapped for the record\'s, each served; every other body as it was; no clip added', six.every((n) => bodyAt(n) === recB[n] && store.read(`${recB[n]}.glb`)?.hash === recB[n])
        && Object.keys(recB).every((n) => bodyAt(n) === recB[n]) && note.includes('0 voice clips added') && note.includes('6 bodies changed'), note);
      ok('... the row\'s words, art and hidden state are as they were',
        g.tagline === before.tagline && g.blurb === before.blurb && g.title === before.title && g.hidden === before.hidden && Buffer.from(g.cover).equals(Buffer.from(before.cover)) && m.tagline === JSON.parse(before.meta).tagline);
      const again = await run(R47, db);
      ok('... run again it is already there', /^already there/.test(again), again); }

    { setLive47();
      const g = row(), m = JSON.parse(g.meta), other = 'f'.repeat(64);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m, storykit: { ...m.storykit, world: other } }), g.id);
      const note = await run(R47, db), h = row();
      ok('r47: a game playing some other world is left alone', /^left alone/.test(note) && JSON.parse(h.meta).storykit.world === other && six.every((n) => bodyAt(n) === MR_BODIES_R46[n].hash), note); }

    { setLive47();
      // (a private body the record names, not in the server's store yet: it waits, nothing written)
      const mandi = R.files.find((f: any) => f.kind === 'glb' && f.name === 'mandi'), pj = path.join(dir, 'storykit-private', `${mandi.hash}.glb`), kept = readFileSync(pj);
      store.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'glb' AND name = 'mandi'").run(draftId);
      rmSync(pj);
      const note = await run(R47, db), g = row();
      ok('r47: a private body missing from the server waits (nothing written)', /^threw: waiting: the private body mandi/.test(note) && JSON.parse(g.meta).storykit.world === MR_R47_FROM && six.every((n) => bodyAt(n) === MR_BODIES_R46[n].hash), note);
      writeFileSync(pj, kept); }

    // (release r49, from what gamemog.com plays after r47: the r47 world in the draft with every clip and body of the
    // record already there; a story-only change, nothing new but the world. The release's first boot threw here: a seal
    // then had to add a clip or name bodies, and this one removes lines only)
    const R49 = MIGRATIONS[iR9];
    const setLive49 = () => {
      setLive47();
      // (every body as the record names it; Mandi's row put back, the missing-body case above took it out)
      for (const f of R.files.filter((x: any) => x.kind === 'glb')) {
        store.db.prepare("INSERT OR IGNORE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'glb', ?, ?, 'glb', ?, '{}', 0, 1)").run(draftId, f.name, f.hash, f.bytes);
        store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(f.hash, f.bytes, draftId, f.name);
      }
      const bp = store.blobPath(MR_R49_FROM, 'json');
      mkdirSync(path.dirname(bp), { recursive: true }); writeFileSync(bp, oldText);
      store.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(MR_R49_FROM, 'json', Buffer.byteLength(oldText), 1);
      store.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(MR_R49_FROM, Buffer.byteLength(oldText), draftId);
      store.db.prepare('UPDATE drafts SET world = ? WHERE id = ?').run(MR_R49_FROM, draftId);
      const g = row(), m = JSON.parse(g.meta);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m, storykit: { ...m.storykit, world: MR_R49_FROM } }), g.id);
    };
    { setLive49();
      const note = await run(R49, db), g = row(), m = JSON.parse(g.meta), d = store.db.prepare('SELECT world FROM drafts WHERE id = ?').get(draftId) as any;
      ok('release r49 on release r47\'s state (every clip and body already in the store) seals the record\'s world: a story-only change, the old world kept',
        m.storykit.world === R.world.hash && d.world === R.world.hash && note.includes(`(was ${MR_R49_FROM.slice(0, 12)}, kept)`) && note.includes('0 voice clips added'), note);
      const again = await run(R49, db);
      ok('... run again it is already there', /^already there/.test(again), again); }
    { setLive49();
      const g = row(), m = JSON.parse(g.meta), other = 'f'.repeat(64);
      db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m, storykit: { ...m.storykit, world: other } }), g.id);
      const note = await run(R49, db);
      ok('r49: a game playing some other world is left alone', /^left alone/.test(note), note); }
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
