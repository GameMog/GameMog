/**
 * Changes to the live database's content, made once each (deploy/boot.mjs runs
 * this before every start; on the Mac, `node deploy/migrate.mjs`). The server's
 * database lives on its own disk, so a change to what is published travels as
 * a migration: an id, and what it does. Each one is recorded and never rerun,
 * and each is written to be harmless if what it changes is already changed.
 */
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const DIR = 'deploy/migrations';
const file = (name) => { const p = join(DIR, name); return existsSync(p) ? readFileSync(p) : null; };

/**
 * Meme Kart's track signature (8 Oct; lib/runtime/kart.js kartTrackSig), worked out on the Mac with the node sim for the
 * code each row carries (sha256 of the code without the blank lines at either end): the live world's
 * (deploy/migrations/meme-kart.js) and The Original's (meme-kart-original.js, the same track). Its lap and laps are
 * the constants' own. `node scripts/kart-score/test-mog.mjs` works each signature out again from those files.
 */
export const MEME_KART_TRACKS = [
  { slug: 'meme-kart', file: 'meme-kart.js', code: '6242e421a0e8435697013100c728f94a7836859527a7c6cdb29e8229ad987212', sig: 'd90450e9fd3eddee', laps: 3, lap: 1574.9 },
  { slug: 'meme-kart-original', file: 'meme-kart-original.js', code: '2e55c9d5c9e61b85e218eb0379a03f0af00e73b4ff80a7df8a2f8824958aef63', sig: 'd90450e9fd3eddee', laps: 3, lap: 1574.9 },
];

/**
 * The live games with a soundtrack of their own (9 Oct; lib/world-options.ts Soundtrack): each as the runtime plays it,
 * read in headless Chrome on the Mac from the very code the row carries (lib/runtime/v1.js state().soundtrack, the
 * page against the dev server), and named for the Mog page (the runtime's own name is the title's: "Great Wall Shinobi
 * score", "Meme Kart: The Original theme"); a score carries its seed, the title it was composed from, so a Mog plays
 * the very notes. Code: sha256 of the row's code without the blank lines at either end. Every other live world plays
 * none of its own: none of the rest defines music or asks for kart.score, and a world built with options plays its
 * creator's choice. scripts/soundtrack-check.ts reads each again from the files.
 */
export const OWN_SOUNDTRACKS = [
  { slug: 'meme-kart', file: 'deploy/migrations/meme-kart.js', code: '6242e421a0e8435697013100c728f94a7836859527a7c6cdb29e8229ad987212', soundtrack: { kart: true, label: 'Meme Kart theme' } },
  { slug: 'meme-kart-original', file: 'deploy/migrations/meme-kart-original.js', code: '2e55c9d5c9e61b85e218eb0379a03f0af00e73b4ff80a7df8a2f8824958aef63', soundtrack: { kart: true, label: 'Meme Kart theme' } },
  { slug: 'great-wall-shinobi', file: 'worlds/greatwall.js', code: 'a53999fe09f0aa6e605ff5655c7a424b24b4bda991b81624104d83a2a89f1ad2', soundtrack: { music: { style: 'taiko', key: 'D', mode: 'in', tempo: 100, seed: 'Great Wall Shinobi' }, label: 'Great Wall score' } },
  { slug: 'las-vegas-night-gp', file: 'worlds/vegas.js', code: '133b1b26c767d2fccc9b5dc7910d2b866c8980e8db12df9283f8f5a6e196eecc', soundtrack: { track: 'music-dance-field', label: 'Dance Field' } },
  { slug: 'ai-alps', file: 'deploy/migrations/ai-alps.js', code: 'dec24fca424105680a9f6e49641b015a1e2fcf57f38c91afaff3262d07e50bcd', soundtrack: { track: 'music-funky-house', label: 'Funky House' } },
];

/**
 * The heroes' headshots (4 to 5 Nov; the owner: the homepage's "Jump in" bubbles should be "profile pics of the games'
 * main characters", "looking straight into camera like a headshot"): straight on, eyes 40% down, 512 px, shot on the Mac in headless Chrome from each live game's own code (as
 * /api/games served it on 4 Nov) by the platform's key-art pass (lib/key-art.ts capturePortrait, lib/runtime/portrait.js),
 * each judged by eye at the bubbles' 90 px. deploy/migrations/<slug>-avatar.jpg. Code: sha256 of the row's code, first 16
 * hex. Set by 2026-11-05-hero-headshots (where a game has none or still has its 4 Nov portrait), only on the code it was
 * shot from; any other game shows a square of its cover (app/g/[slug]/avatar/route.ts) until its next build shoots its own.
 */
export const AVATARS = [
  { slug: 'artificial1', id: '82667fc6-d77e-4bfd-b466-cf174645587f', code: '745abbb65d5779b5' },
  { slug: 'wonderwake-skywhale-rally', id: '68d184f8-4d2c-4846-ba72-2f0036971ef0', code: '1f0826eae18cc40b' },
  { slug: 'eye-of-the-meme-storm', id: 'e77b2a60-2974-4215-8e02-86162bfce883', code: 'a1e77bc8680bd193' },
  { slug: 'qatar-gp-golden-dunes', id: '37d7b3a3-91cc-4c3e-b545-00157c3b5a99', code: 'dc83b96ec3854b0a' },
  { slug: 'meme-kart-midnight-mog', id: '90da1a00-0272-4e56-8b38-ffc088699026', code: '7d253a8fb6fed54b' },
  { slug: 'meme-kart', id: '88cd2bad-86fb-45a0-87ce-d312e1acb244', code: '1b48b6d7a19ef083' },
  { slug: 'amazon-gold-2026', id: '20583b14-077c-4fd9-a92f-1a3ed0b37412', code: '0ef9226c0b2556db' },
  { slug: 'ai-alps', id: 'd7625caf-7e78-41f2-af35-08cd4fb63dac', code: 'f3dbb1dd7732cb8b' },
  { slug: 'neon-canvas-alley', id: '51c2b800-189f-4208-b996-4572c9018a63', code: '0f3d95dba9c4035a' },
  { slug: 'wanderer-of-the-ring', id: '19d07fac-41e7-4c7f-8f69-ef5f4ff4086c', code: '87f4ffabc5fa8956' },
  { slug: 'three-on-the-line', id: '7f16dd2e-26f5-4600-b3d5-feab7b8aa175', code: '208b9fcf24810249' },
  { slug: 'mog-derby', id: '5e118e8c-07b0-4f15-b551-1a1b3ab4101a', code: '3a46566445504402' },
  { slug: 'iara-of-the-amazon', id: '0e1fd6e5-8255-4631-8cde-2ae482d0fa8c', code: 'af544bd362aad190' },
  { slug: 'zombie-beach', id: '7ecfbbb2-5697-4903-844e-40a6b79f0348', code: '20387636c75517cd' },
  { slug: 'invisible-world', id: '3a646312-8002-4cbc-9386-0be572a2a5b4', code: '51a860a8fab19398' },
  { slug: 'magma-crown', id: 'ae46cc09-9dfb-4975-b8f4-6138b7b4e66f', code: 'bf6f3bf50c66462e' },
  { slug: 'santa-south-beach-gp', id: '29042c94-6772-4b6a-a2ff-34fe48ced3f1', code: '2d504c013594e881' },
  { slug: 'darkmog-frostbite-gp', id: 'f3603ade-68bc-40ea-8322-1665c1edeb83', code: 'a36f20e76a91e887' },
  { slug: 'shootout', id: '70a68452-134f-4a25-bfbe-89edaacb1fc1', code: '2c35cc8615404c3b' },
  { slug: 'great-wall-shinobi', id: '09438e11-8062-4952-8b21-9720e89574b3', code: '26731bc8f8bfe63c' },
  { slug: 'rustwalker-ranger', id: '529675fa-ff03-432f-963b-c11d5347c5b4', code: '25e332d215767b16' },
  { slug: 'moonrover-ranger', id: 'a25ab539-c8bc-4521-a2f7-ef972a28cd11', code: '76652426b83b09a1' },
  { slug: 'meme-match', id: '427f5849-f0c1-4f39-8dc6-d5c2f3166427', code: 'c708847ae9228521' },
  { slug: 'country-box', id: '3859e557-f2ae-49f1-a59b-6fbd3796fb4b', code: 'f94abd878f595637' },
  { slug: 'manila-thrilla-2026', id: '8262aaea-e57d-4f2b-9674-7cdb9f4ee21f', code: '63796cac6ddbfc9d' },
  { slug: 'aspen-gp', id: 'c1093f21-d3d3-4735-9b40-1d532ca13892', code: 'f2722635e78362eb' },
];

/** The 4 Nov portraits as they were shipped (sha256 of the bytes, first 16 hex): the headshots replace only these. */
export const OLD_AVATARS = [
  { slug: 'ai-alps', sha: 'c8f478e771b2aec3' },
  { slug: 'amazon-gold-2026', sha: 'a90e40440d6e8d20' },
  { slug: 'artificial1', sha: '5abb246293e20c30' },
  { slug: 'aspen-gp', sha: '79a0ef4f5047b37e' },
  { slug: 'country-box', sha: '6bc1e62b9e7344ba' },
  { slug: 'darkmog-frostbite-gp', sha: '32dcfef70455e796' },
  { slug: 'eye-of-the-meme-storm', sha: 'a5e626abae8c80f0' },
  { slug: 'great-wall-shinobi', sha: '77877546ae6ae646' },
  { slug: 'iara-of-the-amazon', sha: 'b73385dbc7e74613' },
  { slug: 'invisible-world', sha: '298bff4091fde4d0' },
  { slug: 'lantern-hour-moon-whale-midway', sha: '83d6e3d763cc2782' },
  { slug: 'magma-crown', sha: '339ae9378dab9d88' },
  { slug: 'mallow-the-lantern-sea', sha: 'c84ea6cd7cd62a9e' },
  { slug: 'mane-event-savanna-run', sha: '745f911fe0f39eec' },
  { slug: 'manila-thrilla-2026', sha: 'fe0354093439dcfa' },
  { slug: 'meme-kart', sha: '19d09d5067b05121' },
  { slug: 'meme-kart-midnight-mog', sha: '829a69a3ffeff0f8' },
  { slug: 'meme-match', sha: 'b8df6e5601a25886' },
  { slug: 'mog-derby', sha: 'e28e500794637120' },
  { slug: 'mog-kart-canyon-gp', sha: 'c9b6df4779afeccf' },
  { slug: 'mogdune', sha: '0f43fb0ea8422bff' },
  { slug: 'moonrover-ranger', sha: '8f2d299f4348e357' },
  { slug: 'neon-canvas-alley', sha: '6cd1b22f5fec7178' },
  { slug: 'qatar-gp-golden-dunes', sha: '5dd7cf20cd1ecac3' },
  { slug: 'ruse-cloudquake-carnival', sha: 'a16afa71388dfe2e' },
  { slug: 'rustwalker-ranger', sha: 'd3988046e32c61c5' },
  { slug: 'sandrider', sha: '0f3e53e010ced1a0' },
  { slug: 'santa-south-beach-gp', sha: 'b0d9618ab164ec87' },
  { slug: 'shootout', sha: '01295c890f6b082c' },
  { slug: 'three-on-the-line', sha: '9ae31940107810be' },
  { slug: 'wanderer-of-the-ring', sha: '646cd4a3d8516417' },
  { slug: 'wonderwake-skywhale-rally', sha: '8eca21c4d0949da8' },
  { slug: 'zombie-beach', sha: '51581979dcdf19a7' },
];

/**
 * 5 Nov, the owner: "why aren't classic and up & coming centered in the circle like this instagram". The three creatures
 * whose 4 Nov portraits were kept get a centred headshot: Mallow cut from a frontal reshoot, Lantern Hour and Ruse
 * from their own 4 Nov portraits (they turn away from any lens that follows them), each cut round its eyes as found
 * in the picture (.scratch eyes.cjs: the two dark round blobs most level and alike), the eyes 50% across and 40% down.
 * Each replaces only the very 4 Nov portrait (old: its bytes) on the code it was shot from (code).
 */
export const CREATURE_HEADSHOTS = [
  { slug: 'mallow-the-lantern-sea', id: 'bc676b38-450e-4120-bcfa-50f1b9a32d9a', code: 'aad04cc5e4ccb808', old: 'c84ea6cd7cd62a9e' },
  { slug: 'lantern-hour-moon-whale-midway', id: '23f61497-cc86-43ee-adbb-061b099b4fd9', code: '28caf4905f640d0f', old: '83d6e3d763cc2782' },
  { slug: 'ruse-cloudquake-carnival', id: 'b845718a-be6e-4d11-a87e-75afd2e1371e', code: 'f7d7f71b98c9854b', old: 'a16afa71388dfe2e' },
];

/**
 * 6 Nov, the owner: "for Jump In section, it should show main character headshot against a light blue background, not
 * car, for ASPEN GP show the darklord headshot". Every listed world's hero re-shot as a headshot on the light-blue sky
 * (lib/runtime/portrait.js backdrop: the world out of the picture, the hero laid on the sky through his matte), on the
 * Mac in headless Chrome from each game's own code by the platform's portrait pass (lib/key-art.ts capturePortrait); a
 * kart or car world's is its driver's face, Aspen GP's is Lord Black Diamond's. Each judged by eye; a few framed by
 * hand (darkmog-frostbite-gp zoomed to the driver, mog-kart-canyon-gp, Lantern Hour and Ruse from turned lenses, Oaktown
 * and Zcity with their guard up). Las Vegas Night GP (a helmet behind glass), MogDune and Mog City (not a Runtime
 * world) have none: they show the card. deploy/migrations/<slug>-sky.jpg. Code:
 * sha256 of the row's code, first 16 hex. Set by 2026-11-06-sky-headshots only on the code it was shot from (a game
 * rebuilt since keeps the portrait its own build shot); a world with no headshot here shows the headshot card
 * (app/g/[slug]/avatar/route.ts, lib/portrait-sky.ts).
 */
export const SKY_HEADSHOTS = [
  { slug: 'ai-alps', id: 'd7625caf-7e78-41f2-af35-08cd4fb63dac', code: 'f3dbb1dd7732cb8b' },
  { slug: 'amazon-gold-2026', id: '20583b14-077c-4fd9-a92f-1a3ed0b37412', code: '0ef9226c0b2556db' },
  { slug: 'artificial1', id: '82667fc6-d77e-4bfd-b466-cf174645587f', code: '745abbb65d5779b5' },
  { slug: 'aspen-gp', id: 'c1093f21-d3d3-4735-9b40-1d532ca13892', code: 'f2722635e78362eb' },
  { slug: 'country-box', id: '3859e557-f2ae-49f1-a59b-6fbd3796fb4b', code: 'f94abd878f595637' },
  { slug: 'darkmog-frostbite-gp', id: 'f3603ade-68bc-40ea-8322-1665c1edeb83', code: 'a36f20e76a91e887' },
  { slug: 'dead-tide-disco', id: 'c5b2f6b5-d813-49eb-b5ab-287482b6240f', code: 'b4d5afee9a7908e2' },
  { slug: 'eye-of-the-meme-storm', id: 'e77b2a60-2974-4215-8e02-86162bfce883', code: 'a1e77bc8680bd193' },
  { slug: 'great-wall-shinobi', id: '09438e11-8062-4952-8b21-9720e89574b3', code: '26731bc8f8bfe63c' },
  { slug: 'iara-of-the-amazon', id: '0e1fd6e5-8255-4631-8cde-2ae482d0fa8c', code: 'af544bd362aad190' },
  { slug: 'invisible-world', id: '3a646312-8002-4cbc-9386-0be572a2a5b4', code: '51a860a8fab19398' },
  { slug: 'lantern-hour-moon-whale-midway', id: '23f61497-cc86-43ee-adbb-061b099b4fd9', code: '28caf4905f640d0f' },
  { slug: 'magma-crown', id: 'ae46cc09-9dfb-4975-b8f4-6138b7b4e66f', code: 'bf6f3bf50c66462e' },
  { slug: 'mallow-the-lantern-sea', id: 'bc676b38-450e-4120-bcfa-50f1b9a32d9a', code: 'aad04cc5e4ccb808' },
  { slug: 'mane-event-savanna-run', id: '7bf331a3-5abd-4995-baf3-61b89f70399c', code: 'c83015a449b2300d' },
  { slug: 'manila-thrilla-2026', id: '8262aaea-e57d-4f2b-9674-7cdb9f4ee21f', code: '63796cac6ddbfc9d' },
  { slug: 'meme-kart', id: '88cd2bad-86fb-45a0-87ce-d312e1acb244', code: '1b48b6d7a19ef083' },
  { slug: 'meme-kart-midnight-mog', id: '90da1a00-0272-4e56-8b38-ffc088699026', code: '7d253a8fb6fed54b' },
  { slug: 'meme-match', id: '427f5849-f0c1-4f39-8dc6-d5c2f3166427', code: 'c708847ae9228521' },
  { slug: 'mog-derby', id: '5e118e8c-07b0-4f15-b551-1a1b3ab4101a', code: '3a46566445504402' },
  { slug: 'mog-kart-canyon-gp', id: '670ab5a5-0ef9-44cc-b216-345904f419e8', code: '4a8adbdf4067b34d' },
  { slug: 'moonrover-ranger', id: 'a25ab539-c8bc-4521-a2f7-ef972a28cd11', code: '76652426b83b09a1' },
  { slug: 'neon-canvas-alley', id: '51c2b800-189f-4208-b996-4572c9018a63', code: '0f3d95dba9c4035a' },
  { slug: 'oaktown-testarossa', id: 'adb6a723-6655-481f-b1d4-ecd1464b4e46', code: 'd37706db0d309392' },
  { slug: 'qatar-gp-golden-dunes', id: '37d7b3a3-91cc-4c3e-b545-00157c3b5a99', code: 'dc83b96ec3854b0a' },
  { slug: 'ruse-cloudquake-carnival', id: 'b845718a-be6e-4d11-a87e-75afd2e1371e', code: 'f7d7f71b98c9854b' },
  { slug: 'rustwalker-ranger', id: '529675fa-ff03-432f-963b-c11d5347c5b4', code: '25e332d215767b16' },
  { slug: 'sandrider', id: 'f7663e89-bcfa-471d-876a-68a79836938f', code: '1ad4d82e385301fb' },
  { slug: 'santa-south-beach-gp', id: '29042c94-6772-4b6a-a2ff-34fe48ced3f1', code: '2d504c013594e881' },
  { slug: 'shootout', id: '70a68452-134f-4a25-bfbe-89edaacb1fc1', code: '2c35cc8615404c3b' },
  { slug: 'sunset-voltline', id: 'af42bd6b-3f93-4e62-ba55-ca313d768825', code: '973613a330f1a6c1' },
  { slug: 'three-on-the-line', id: '7f16dd2e-26f5-4600-b3d5-feab7b8aa175', code: '208b9fcf24810249' },
  { slug: 'wanderer-of-the-ring', id: '19d07fac-41e7-4c7f-8f69-ef5f4ff4086c', code: '87f4ffabc5fa8956' },
  { slug: 'wonderwake-skywhale-rally', id: '68d184f8-4d2c-4846-ba72-2f0036971ef0', code: '1f0826eae18cc40b' },
  { slug: 'zcity', id: '4ce0c82d-b16b-48ff-96db-d400ba9f34f3', code: '92e96d7b160228c7' },
  { slug: 'zombie-beach', id: '7ecfbbb2-5697-4903-844e-40a6b79f0348', code: '20387636c75517cd' },
];

/**
 * 6 Nov, round 2 (the owner: "every game should include media with a headshot so it can be featured"): the live worlds
 * the first sky headshots missed, on the same sky. Las Vegas Night GP and MogDune by the portrait pass's new ladder
 * (wider, turned, then the best moment: lib/runtime/portrait.js take); The Velvet Run's Lena Vale and Mog City's Dan by
 * the Story Kit's portrait studio from their own bodies (public/storykit/forge/portrait.html, frame 'avatar', on the
 * sky's key, laid on the sky by lib/portrait-sky-key.ts onSky). deploy/migrations/<slug>-sky.jpg. Code: sha256 of the
 * row's code, first 16 hex. Set by 2026-11-06-sky-headshots-2 only on that code and only where the game still has no
 * portrait of its own.
 */
export const SKY_HEADSHOTS_2 = [
  { slug: 'las-vegas-night-gp', id: '993a0020-bd75-4c2e-9e71-7fecb5e2b39c', code: 'aee21ad9419b0e0e' },
  { slug: 'mogdune', id: '6326cf02-b83d-4bbc-89b9-cb4d743ff97e', code: '14038421900f37a9' },
  { slug: 'the-velvet-run', id: '568083ce-a342-49fd-a564-061c59f6efad', code: '1001eaf24b2823e7' },
  { slug: 'mog-city', id: '5b0c2d0e-6f4a-4c1e-9a43-0d7c1e3a9b21', code: 'ecb9219e25fc7155' },
];

// (exported for the checks: scripts/kart-score/test-mog.mjs runs one on a database of its own)
export const MIGRATIONS = [
  {
    // the owner, 1 Oct: "IP fixes, just do Mario Kart to Mog Kart, that is all"
    id: '2026-10-01-mog-kart',
    run(db) {
      const g = db.prepare("SELECT id FROM games WHERE slug IN ('mariomog-canyon-gp', 'mog-kart-canyon-gp')").get();
      if (!g) return 'no such game';
      const swap = (s) => s == null ? s : s.replace(/MarioMog Canyon GP/g, 'Mog Kart Canyon GP').replace(/Mario ?kart/gi, 'Mog Kart').replace(/MarioMog/g, 'Mog');
      const r = db.prepare('SELECT title, tagline, blurb, meta, prompt, code, spec FROM games WHERE id = ?').get(g.id);
      db.prepare('UPDATE games SET slug = ?, title = ?, tagline = ?, blurb = ?, meta = ?, prompt = ?, code = ?, spec = ? WHERE id = ?')
        .run('mog-kart-canyon-gp', swap(r.title), swap(r.tagline), swap(r.blurb), swap(r.meta), swap(r.prompt), swap(r.code), swap(r.spec), g.id);
      // the key art carries the title in the picture: the new one, shot on the Mac
      const wide = file('mog-kart-canyon-gp-wide.jpg'), icon = file('mog-kart-canyon-gp-icon.jpg');
      if (wide && icon) db.prepare('UPDATE games SET art_wide = ?, art_icon = ? WHERE id = ?').run(wide, icon, g.id);
      return `renamed${wide && icon ? ', new key art' : ''}`;
    },
  },
  {
    // the owner, 1 Oct: two official open worlds; the first, Mog Derby, a car combat arena
    // (published on the Mac by `npm run publish:world -- mog-derby`, which playtested it and shot its art)
    id: '2026-10-01-mog-derby',
    run(db) {
      const code = file('mog-derby.js'), meta = file('mog-derby.meta.json');
      if (!code || !meta) return 'files missing';
      // mog-derby.meta.json: { id, title, tagline, blurb, meta } (meta: the games row's meta, as published)
      const m = JSON.parse(meta.toString('utf8')), cover = file('mog-derby-cover.jpg'), icon = file('mog-derby-icon.jpg'), wide = file('mog-derby-wide.jpg');
      const g = db.prepare("SELECT id FROM games WHERE slug = 'mog-derby'").get();
      if (g) {
        db.prepare('UPDATE games SET title = ?, tagline = ?, blurb = ?, code = ?, meta = ?, cover = ?, art_icon = ?, art_wide = ?, format = ? WHERE id = ?')
          .run(m.title, m.tagline, m.blurb, code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide, 'world', g.id);
        return 'updated';
      }
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'mog-derby', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: mog-derby', Date.now(), code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // 1 Oct: Lantern Hour (a Mog) was built in a background tab, its test drive never
    // ran, and it published with no cover; these were shot on the Mac from its own code
    id: '2026-10-01-lantern-hour-cover',
    run(db) {
      const cover = file('lantern-hour-moon-whale-midway-cover.jpg'), icon = file('lantern-hour-moon-whale-midway-icon.jpg'), wide = file('lantern-hour-moon-whale-midway-wide.jpg');
      if (!cover) return 'files missing';
      const r = db.prepare("UPDATE games SET cover = ?, art_icon = COALESCE(art_icon, ?), art_wide = COALESCE(art_wide, ?) WHERE slug = 'lantern-hour-moon-whale-midway' AND cover IS NULL").run(cover, icon, wide);
      return r.changes ? 'cover restored' : 'already has a cover (or no such game)';
    },
  },
  {
    // the owner, 1 Oct: MogDune, an official open world in Dune's deep desert (the owner chose
    // Dune's names); no GM. Published on the Mac by `npm run publish:world -- mogdune`, which
    // playtested it; the key art is its opening's eclipse shot, shot on the Mac from its own code
    id: '2026-10-02-mogdune',
    run(db) {
      const code = file('mogdune.js'), meta = file('mogdune.meta.json');
      if (!code || !meta) return 'files missing';
      const m = JSON.parse(meta.toString('utf8')), cover = file('mogdune-cover.jpg'), icon = file('mogdune-icon.jpg'), wide = file('mogdune-wide.jpg');
      const g = db.prepare("SELECT id FROM games WHERE slug = 'mogdune'").get();
      if (g) {
        db.prepare('UPDATE games SET title = ?, tagline = ?, blurb = ?, code = ?, meta = ?, cover = ?, art_icon = ?, art_wide = ?, format = ? WHERE id = ?')
          .run(m.title, m.tagline, m.blurb, code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide, 'world', g.id);
        return 'updated';
      }
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'mogdune', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: mogdune', Date.now(), code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 2 Oct: Zcity, "a showcase MOG of Zombie Beach based on Spiderbench": the OG at night in the city map,
    // running up the towers and swinging between them. Published on the Mac by `npm run publish:world -- zcity --mog
    // zombie-beach --prompt ...`, which playtested it and shot its art; it joins Zombie Beach's family, one generation down
    id: '2026-10-02-zcity',
    run(db) {
      const code = file('zcity.js'), meta = file('zcity.meta.json');
      if (!code || !meta) return 'files missing';
      const m = JSON.parse(meta.toString('utf8')), cover = file('zcity-cover.jpg'), icon = file('zcity-icon.jpg'), wide = file('zcity-wide.jpg');
      const parent = db.prepare('SELECT id, root_id, generation FROM games WHERE slug = ?').get(m.mogOf);
      if (!parent) return `no ${m.mogOf} to Mog`;
      const fam = [parent.id, parent.root_id ?? parent.id, parent.generation + 1, m.mogPrompt];
      const g = db.prepare("SELECT id FROM games WHERE slug = 'zcity'").get();
      if (g) {
        db.prepare('UPDATE games SET title = ?, tagline = ?, blurb = ?, code = ?, meta = ?, cover = ?, art_icon = ?, art_wide = ?, format = ?, parent_id = ?, root_id = ?, generation = ?, mog_prompt = ? WHERE id = ?')
          .run(m.title, m.tagline, m.blurb, code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide, 'world', ...fam, g.id);
        return 'updated';
      }
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'zcity', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: zcity', Date.now(), code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide, ...fam);
      return 'published, a Mog of ' + m.mogOf;
    },
  },
  {
    // the owner, 3 Oct: Zcity's quarantine troopers in the runtime's new hazmat suits (gloves, boots, respirators).
    // Republished on the Mac (playtested), its art reshot; the files above are that version
    id: '2026-10-03-zcity-troopers',
    run(db) {
      const code = file('zcity.js'), meta = file('zcity.meta.json');
      if (!code || !meta) return 'files missing';
      const m = JSON.parse(meta.toString('utf8'));
      const r = db.prepare("UPDATE games SET code = ?, meta = ?, cover = ?, art_icon = ?, art_wide = ? WHERE slug = 'zcity'")
        .run(code.toString('utf8'), JSON.stringify(m.meta), file('zcity-cover.jpg'), file('zcity-icon.jpg'), file('zcity-wide.jpg'));
      return r.changes ? 'updated' : 'no zcity';
    },
  },
  {
    // the owner, 4 Oct: AI Alps, an official open world: a chrome endoskeleton (the owner's reference,
    // replicated) at a Courchevel ski-resort DJ party, punches and bottles only, 10,000 GM to buy a name,
    // a story scene every 1,500 GM. Published on the Mac by `npm run publish:world -- ai-alps`, which
    // playtested it and shot its art
    id: '2026-10-05-ai-alps',
    run(db) {
      const code = file('ai-alps.js'), meta = file('ai-alps.meta.json');
      if (!code || !meta) return 'files missing';
      const m = JSON.parse(meta.toString('utf8')), cover = file('ai-alps-cover.jpg'), icon = file('ai-alps-icon.jpg'), wide = file('ai-alps-wide.jpg');
      const g = db.prepare("SELECT id FROM games WHERE slug = 'ai-alps'").get();
      if (g) {
        db.prepare('UPDATE games SET title = ?, tagline = ?, blurb = ?, code = ?, meta = ?, cover = ?, art_icon = ?, art_wide = ?, format = ? WHERE id = ?')
          .run(m.title, m.tagline, m.blurb, code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide, 'world', g.id);
        return 'updated';
      }
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'ai-alps', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: ai-alps', Date.now(), code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 5 Oct, of the first Mog of AI Alps: "the third pass screwed up the lightening to way
    // overexposed". Typson: Honky Tonk Havoc relit on the Mac: its lighting, fog and graphics values only
    // (exposure 1.7 -> 1.45 under far gentler lights: the photographed dusk drawn dark above the rafters
    // and barely lighting the room, the hemisphere 1.5 -> 1.35, the sun 2.8 -> 1.3, warm lamps, a dark
    // warm haze), playtested as a local draft, its art reshot from that code. Only the version this
    // repairs is replaced: if the creator has rebuilt it since, it is left as it is
    id: '2026-10-05-typson-light',
    run(db) {
      const code = file('typson-honky-tonk-havoc.js');
      if (!code) return 'files missing';
      // by either address: the game is renamed Country Box after this (2026-10-05-country-box, below); the old one first
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug IN ('typson-honky-tonk-havoc', 'country-box') ORDER BY slug = 'typson-honky-tonk-havoc' DESC").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the published code, as it was on 5 Oct (sha256 of its text, without the blank lines at either end)
      const WAS = 'b42d0d8a40e14a6635c93a90b3fbbd63e49293940f41fe3a2a4722a364bed137';
      if (g.code === next) return 'already relit';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since 5 Oct, so this repair no longer fits it';
      // the test record follows the code it describes (lib/test-drive.ts codeHash), and the cover is now of this code
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('typson-honky-tonk-havoc-cover.jpg'), file('typson-honky-tonk-havoc-icon.jpg'), file('typson-honky-tonk-havoc-wide.jpg'), g.id);
      return `relit (${hash ? 'test codeHash ' + hash : 'no test record'}), new cover and key art`;
    },
  },
  {
    // the owner, 5 Oct: "let's change name "Typson: Honky Tonk Havoc" to "Country Box"". Renamed in place, as Miami OG
    // became Zombie Beach: its title, its address and its meta's title (what the play page and the runtime show), and
    // the old name wherever its tagline or blurb says it. Its code, its family, its plays and its scores stay as they
    // are (the world inside still calls its fighter Iron Mike Typson). /g and /mog/typson-honky-tonk-havoc redirect
    // (next.config.ts). The key art carries the title in the picture: shot on the Mac from the relit code above
    // (typson-honky-tonk-havoc.js), titled Country Box. After 2026-10-05-typson-light, which finds it by either address
    id: '2026-10-05-country-box',
    run(db) {
      const OLD = 'Typson: Honky Tonk Havoc', NEW = 'Country Box';
      const g = db.prepare("SELECT id, title, tagline, blurb, meta, code FROM games WHERE slug = 'typson-honky-tonk-havoc'").get();
      const taken = db.prepare("SELECT id FROM games WHERE slug = 'country-box'").get();
      if (!g) return taken ? 'already Country Box' : 'no such game';
      if (taken) return 'left alone: another game already has the address country-box';
      const swap = (s) => (typeof s === 'string' ? s.split(OLD).join(NEW) : s);
      // the meta is rewritten only where the name is in it; anything else in it, the test record included, as it was
      let meta = g.meta;
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && typeof m === 'object' && !Array.isArray(m)) {
          const was = JSON.stringify(m);
          if (typeof m.title === 'string') m.title = NEW;
          if (typeof m.tagline === 'string') m.tagline = swap(m.tagline);
          if (typeof m.blurb === 'string') m.blurb = swap(m.blurb);
          if (JSON.stringify(m) !== was) meta = JSON.stringify(m);
        }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET slug = ?, title = ?, tagline = ?, blurb = ?, meta = ? WHERE id = ?')
        .run('country-box', NEW, swap(g.tagline), swap(g.blurb), meta, g.id);
      // the icon and the wide carry the name, so they are always the new ones; the cover (no title) is replaced only
      // while the code is the one it was shot from, so the test record's "cover: current" stays true
      const icon = file('country-box-icon.jpg'), wide = file('country-box-wide.jpg'), cover = file('country-box-cover.jpg');
      const shot = file('typson-honky-tonk-havoc.js'), same = !!shot && String(g.code ?? '').trim() === shot.toString('utf8').trim();
      if (icon && wide) db.prepare('UPDATE games SET art_icon = ?, art_wide = ? WHERE id = ?').run(icon, wide, g.id);
      if (cover && same) db.prepare('UPDATE games SET cover = ? WHERE id = ?').run(cover, g.id);
      // the intro's title card says the name too (the only place in the world's code that does): only in the relit
      // code, the test record following it (lib/test-drive.ts codeHash)
      let card = false;
      if (same && String(g.code).includes("title: 'HONKY TONK HAVOC'")) {
        const code = String(g.code).split("title: 'HONKY TONK HAVOC'").join("title: 'COUNTRY BOX'");
        let m2 = meta;
        try { const m = JSON.parse(meta ?? 'null'); if (m && m.test && typeof m.test === 'object') { m.test = { ...m.test, codeHash: createHash('sha256').update(code).digest('hex').slice(0, 16) }; m2 = JSON.stringify(m); } } catch { m2 = meta; }
        db.prepare('UPDATE games SET code = ?, meta = ? WHERE id = ?').run(code, m2, g.id); card = true;
      }
      return `renamed Country Box${icon && wide ? ', new key art' : ''}${cover && same ? ' and cover' : ', cover kept (its code is not the relit one)'}${card ? ', title card COUNTRY BOX' : ''}`;
    },
  },
  {
    // the owner, 6 Oct: Country Box's fighter, "Iron Mike Typson", is renamed Cash Callahan ("Cash" for short), so no
    // real boxer's name or nickname is left in the game: in its code (intro, outro, a heat line, the win line, the
    // player's name), its tagline, blurb and cast, and the Mog idea shown on its page (its last line, "This is peak
    // Mike Tyson", becomes "This is a heavyweight in his prime"). The code is changed only while it is the version
    // published by the two migrations above; a rebuild by its creator is left as it is
    id: '2026-10-06-cash-callahan',
    run(db) {
      const g = db.prepare("SELECT id, code, meta, tagline, blurb, mog_prompt FROM games WHERE slug IN ('country-box', 'typson-honky-tonk-havoc') ORDER BY slug = 'country-box' DESC").get();
      if (!g) return 'no such game';
      const name = (t) => (typeof t === 'string' ? t.split('Iron Mike Typson').join('Cash Callahan').split('Iron Mike').join('Cash') : t);
      const idea = (t) => (typeof t === 'string' ? name(t).split('This is peak Mike Tyson').join('This is a heavyweight in his prime').split('Mike Tyson').join('a heavyweight legend') : t);
      const sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      const relit = file('typson-honky-tonk-havoc.js');
      const known = relit ? [relit.toString('utf8'), relit.toString('utf8').split("title: 'HONKY TONK HAVOC'").join("title: 'COUNTRY BOX'")].map((c) => sha(c.trim())) : [];
      const ours = known.includes(sha(String(g.code ?? '').trim()));
      const code = ours ? name(String(g.code)) : g.code;
      let meta = g.meta;
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && typeof m === 'object' && !Array.isArray(m)) {
          const was = JSON.stringify(m), m2 = JSON.parse(name(was));
          if (ours && m2.test && typeof m2.test === 'object' && code !== g.code) m2.test = { ...m2.test, codeHash: sha(code).slice(0, 16) };
          if (JSON.stringify(m2) !== was) meta = JSON.stringify(m2);
        }
      } catch { meta = g.meta; }
      const r = db.prepare('UPDATE games SET code = ?, meta = ?, tagline = ?, blurb = ?, mog_prompt = ? WHERE id = ?')
        .run(code, meta, name(g.tagline), name(g.blurb), idea(g.mog_prompt), g.id);
      return `${r.changes ? 'renamed the fighter Cash Callahan' : 'unchanged'}${ours ? '' : ' (code left as it is: not the published version)'}`;
    },
  },  {
    // the owner, 6 Oct: "Oaktown is supposed to be a MOG, not a newly created city". Their Mog of Zcity ("set it at
    // daytime driving around in a red ferrari testarossa GTA 5 style. city is called Oaktown") had come back as a
    // car-derby arena with none of Zcity in it. Rebuilt on the Mac with the Mog fixes (lib/mog-dna.ts: the parent's
    // DNA kept unless the idea replaces it): Zcity's city in daylight, named Oaktown, the OG on foot, the crews, the
    // patrol and the vaccine story kept, a red Testarossa at the curb; test-driven (56 fps), its art shot then. Only
    // the derby that was published is replaced: if its creator has rebuilt it since, it is left as it is
    id: '2026-10-06-oaktown-mog',
    run(db) {
      const code = file('oaktown-testarossa.js'), metaFile = file('oaktown-testarossa.meta.json');
      if (!code || !metaFile) return 'files missing';
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'oaktown-testarossa'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the derby as it was published on 5 Oct (sha256 of its text, without the blank lines at either end)
      const WAS = 'e96a4a726414faa118c4c4a19fcb2401e3e7f531408bf2d0e475675e9eb42fc9';
      if (String(g.code ?? '').trim() === next.trim()) return 'already the Mog';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since 5 Oct';
      const add = JSON.parse(metaFile.toString('utf8'));
      let meta = g.meta;
      try { const m = JSON.parse(g.meta ?? 'null'); meta = JSON.stringify({ ...(m && typeof m === 'object' && !Array.isArray(m) ? m : {}), ...add }); } catch { meta = JSON.stringify(add); }
      db.prepare('UPDATE games SET code = ?, meta = ?, tagline = ?, blurb = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, add.tagline, add.blurb, file('oaktown-testarossa-cover.jpg'), file('oaktown-testarossa-icon.jpg'), file('oaktown-testarossa-wide.jpg'), g.id);
      return 'the Mog of Zcity (daylight Oaktown), new art';
    },
  },
  {
    // the owner, 6 Oct: Meme Kart, the first kart race and the kart kind's showcase, "Meme Kart starring Pepe.
    // featuring Doge, Shibu Inu & Bike Tyson": three laps of To The Moon, eight karts, contact never ends the run.
    // Published on the Mac by `npm run publish:world -- meme-kart`, which playtested it (60 fps, three laps, the
    // podium and a result); the key art is Pepe at the head of the pack under the start arch, shot on the Mac from
    // its own code with the platform's title. It races on the kart kit (lib/runtime/kart.js, kart-roster.js,
    // kart-items.js, and its score, kart-music.js), which only this release's code carries: on a build without it the
    // world would be served as an endless race (or race in silence), so it waits (unrecorded, tried again at the next
    // boot) until the kit is there
    id: '2026-10-07-meme-kart',
    run(db) {
      const code = file('meme-kart.js'), meta = file('meme-kart.meta.json');
      if (!code || !meta) return 'files missing';
      // (and its score, 8 Oct: lib/runtime/kart-score.js, which the runtime, the scores route and the page share)
      if (!['kart.js', 'kart-roster.js', 'kart-items.js', 'kart-music.js', 'kart-score.js', 'kart-guard.js'].every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the kart kit (lib/runtime/kart.js) is not in this build');
      const m = JSON.parse(meta.toString('utf8')), cover = file('meme-kart-cover.jpg'), icon = file('meme-kart-icon.jpg'), wide = file('meme-kart-wide.jpg');
      const g = db.prepare("SELECT id FROM games WHERE slug = 'meme-kart'").get();
      if (g) {
        db.prepare('UPDATE games SET title = ?, tagline = ?, blurb = ?, code = ?, meta = ?, cover = ?, art_icon = ?, art_wide = ?, format = ? WHERE id = ?')
          .run(m.title, m.tagline, m.blurb, code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide, 'world', g.id);
        return 'updated';
      }
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'meme-kart', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: meme-kart', Date.now(), code.toString('utf8'), JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 8 Oct: Meme Kart crashed while loading on their phone; the crowd's people were built and filmed on the
    // device at every load (six human packs, 96 images decoded, 22 people), so the crowd is now baked once into
    // picture sheets and the world loads those ("pre-bake the crowd ... the pre-baked goes on website for Mog and
    // general use"). Brings the live row up to the shipped world (code and meta: its perfect times and
    // fingerprints); art, plays and scores are kept
    id: '2026-10-08-meme-kart-prebaked',
    run(db) {
      const code = file('meme-kart.js'), meta = file('meme-kart.meta.json');
      if (!code || !meta) return 'files missing';
      if (!['kart.js', 'kart-roster.js', 'kart-items.js', 'kart-music.js', 'kart-score.js', 'kart-guard.js'].every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the kart kit (lib/runtime/kart.js) is not in this build');
      const m = JSON.parse(meta.toString('utf8'));
      const g = db.prepare("SELECT id FROM games WHERE slug = 'meme-kart'").get();
      if (!g) return 'no meme-kart yet';
      db.prepare('UPDATE games SET blurb = ?, code = ?, meta = ? WHERE id = ?').run(m.blurb, code.toString('utf8'), JSON.stringify(m.meta), g.id);
      return 'updated';
    },
  },
  {
    // the owner, 8 Oct: "let's preserve the current NON pre-baked game setup ... with a separate and special URL i
    // won't publish or share but have access to play for myself ... it will be The Original", then "open it up ... it
    // should be open to anyone I share the link". The world exactly as it went live on 8 Oct (a10c246, the crowd built
    // and filmed at load), as an UNLISTED game at /g/meme-kart-original: hidden from every list, feed, Mog and board,
    // never indexed, but anyone with the link can play it (meta.unlisted; app/g/[slug]/page.tsx and play/route.ts)
    id: '2026-10-08-meme-kart-original',
    run(db) {
      const code = file('meme-kart-original.js'), meta = file('meme-kart.meta.json');
      if (!code || !meta) return 'files missing';
      if (!['kart.js', 'kart-roster.js', 'kart-items.js', 'kart-music.js', 'kart-score.js', 'kart-guard.js'].every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the kart kit (lib/runtime/kart.js) is not in this build');
      if (db.prepare("SELECT id FROM games WHERE slug = 'meme-kart-original'").get()) return 'already there';
      const m = JSON.parse(meta.toString('utf8')), cover = file('meme-kart-cover.jpg'), icon = file('meme-kart-icon.jpg'), wide = file('meme-kart-wide.jpg');
      const title = 'Meme Kart: The Original';
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt, hidden)
        VALUES (?, 'meme-kart-original', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL, 1)`)
        .run('28d5cacb-e063-4433-9279-79a78c45ceda', title, m.tagline, m.blurb, 'first-party world: meme-kart (the original, unlisted)', Date.now(), code.toString('utf8'), JSON.stringify({ ...m.meta, title, unlisted: true }), cover, icon, wide);
      return 'kept, unlisted';
    },
  },
  {
    // the owner's Fold 5, 8 Oct: Chrome for Android closed itself a few seconds into Meme Kart's load (Firefox ran it).
    // Read over USB: Android killed Chrome for memory, with the graphics memory at 8 GB, all of it while the world
    // painted its four noise textures (moss, moon dust, bank, bark): ~10,700 shapes each drawn through a canvas blur on
    // its own, which Chrome for Android paints on the graphics card, a layer each. Now drawn sharp and blurred once a
    // pass (worlds/meme-kart.js noiseTex): the same textures to the eye, and the score's constants unchanged
    id: '2026-10-08-meme-kart-noise',
    run(db) {
      const code = file('meme-kart.js'), meta = file('meme-kart.meta.json');
      if (!code || !meta) return 'files missing';
      if (!['kart.js', 'kart-roster.js', 'kart-items.js', 'kart-music.js', 'kart-score.js', 'kart-guard.js'].every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the kart kit (lib/runtime/kart*.js) is missing: the world needs it');
      const m = JSON.parse(meta.toString('utf8'));
      const g = db.prepare("SELECT id FROM games WHERE slug = 'meme-kart'").get();
      if (!g) return 'no meme-kart yet';
      db.prepare('UPDATE games SET blurb = ?, code = ?, meta = ? WHERE id = ?').run(m.blurb, code.toString('utf8'), JSON.stringify(m.meta), g.id);
      return 'updated';
    },
  },
  {
    // 8 Oct, a Mog's score (the owner's "ok do #1 and #2"): a Mog of Meme Kart that races Meme Kart's track to the
    // centimetre scores against Meme Kart's measured perfect times, matched at publish by the track's signature (kart.js
    // kartTrackSig: the string the race gives in the browser and measure.mjs records; lib/kart-score.ts
    // publishedKartConstants). This adds that signature to the live rows' meta.kartScore and changes nothing else: no
    // perfect time, floor, cap or fingerprint, no score. It was worked out on the Mac with the node sim
    // (scripts/kart-score/sim.mjs, the same string headless Chrome gives) from the very code each row carries, so it is
    // added only to a row whose code is that code (sha256, without the blank lines at either end) and whose constants
    // were measured on that track (its lap, its laps); a row rebuilt since, or with another signature, is left alone
    id: '2026-10-09-meme-kart-track-sig',
    run(db) {
      const notes = [];
      for (const T of MEME_KART_TRACKS) {
        const g = db.prepare('SELECT id, code, meta FROM games WHERE slug = ?').get(T.slug);
        if (!g) { notes.push(`${T.slug}: no such game`); continue; }
        if (createHash('sha256').update(String(g.code ?? '').trim()).digest('hex') !== T.code) { notes.push(`${T.slug}: left alone (its code is not the one signed)`); continue; }
        let m = null;
        try { m = JSON.parse(g.meta ?? 'null'); } catch { m = null; }
        const C = m && typeof m === 'object' && !Array.isArray(m) ? m.kartScore : null;
        if (!C || typeof C !== 'object' || C.source !== 'measured' || C.laps !== T.laps || C.lap !== T.lap) { notes.push(`${T.slug}: left alone (no constants measured on this track)`); continue; }
        if (C.trackSig === T.sig) { notes.push(`${T.slug}: already signed`); continue; }
        if (C.trackSig != null) { notes.push(`${T.slug}: left alone (signed ${C.trackSig})`); continue; }
        const was = JSON.stringify(C);
        m.kartScore = { ...C, trackSig: T.sig };
        // (every other field as it was, in its order: the constants are not touched)
        const { trackSig: _t, ...rest } = m.kartScore;
        if (JSON.stringify(rest) !== was) throw new Error(`${T.slug}: the constants would change`);
        db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify(m), g.id);
        notes.push(`${T.slug}: signed ${T.sig}`);
      }
      return notes.join('; ');
    },
  },
  {
    // 9 Oct, the owner: "On a Mog of a game with its own soundtrack, the music choice starts on 'Original soundtrack
    // (Meme Kart theme)', with 'No music' and the library tracks as alternatives". The Mog page finds a game's own
    // soundtrack in its meta (meta.soundtrack); this writes it for the live games that have one (OWN_SOUNDTRACKS) and
    // changes nothing else: they play exactly as they did (a world without options plays its own music whatever its
    // meta says). Only to a row whose code is the code it was read from, built without options, with none yet; and only
    // these rows (Meme Kart: Midnight Mog, built with no music, is left as it is: the owner, "leave as is")
    id: '2026-10-09-own-soundtracks',
    run(db) {
      const notes = [];
      for (const S of OWN_SOUNDTRACKS) {
        const g = db.prepare('SELECT id, code, meta FROM games WHERE slug = ?').get(S.slug);
        if (!g) { notes.push(`${S.slug}: no such game`); continue; }
        if (createHash('sha256').update(String(g.code ?? '').trim()).digest('hex') !== S.code) { notes.push(`${S.slug}: left alone (its code is not the one read)`); continue; }
        let m = null;
        try { m = JSON.parse(g.meta ?? 'null'); } catch { m = null; }
        if (!m || typeof m !== 'object' || Array.isArray(m)) { notes.push(`${S.slug}: left alone (no meta)`); continue; }
        if (m.options !== undefined) { notes.push(`${S.slug}: left alone (built with options: it plays its creator's choice)`); continue; }
        if (JSON.stringify(m.soundtrack) === JSON.stringify(S.soundtrack)) { notes.push(`${S.slug}: already`); continue; }
        if (m.soundtrack != null) { notes.push(`${S.slug}: left alone (it has another)`); continue; }
        // (every other field as it was, in its order)
        db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...m, soundtrack: S.soundtrack }), g.id);
        notes.push(`${S.slug}: ${S.soundtrack.label}`);
      }
      return notes.join('; ');
    },
  },
  {
    // the owner, 9 Oct: Aspen GP, a first-party kart race in the snow (eight racers on snowmobiles, four laps), built so
    // it can be mogged once it is live: published on the Mac by `npm run publish:world -- aspen-gp` (its kart score
    // measured on its own track with its signature, its own soundtrack, meta.soundtrack, so its Mog page starts on the
    // original's music; playtested; art shot), its files written by scripts/.scratch/aspen/mog/ship.mts. Only inserted:
    // a row already at /g/aspen-gp is never overwritten (the same code: already there; another: left alone). It needs
    // this release's kart kit, the five racers it brings (kart-roster.js) and the sled; on a build without them it
    // waits (unrecorded, tried again at the next boot)
    id: '2026-10-09-aspen-gp',
    run(db) {
      const code = file('aspen-gp.js'), meta = file('aspen-gp.meta.json');
      // (not recorded without its files: written by ship.mts after the final assemble, they may come in a later deploy)
      if (!code || !meta) throw new Error('deploy/migrations/aspen-gp.js or aspen-gp.meta.json is not in this build');
      const kit = ['kart.js', 'kart-roster.js', 'kart-items.js', 'kart-music.js', 'kart-score.js', 'kart-guard.js'];
      if (!kit.every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the kart kit (lib/runtime/kart*.js) is not in this build');
      const roster = readFileSync(join('lib', 'runtime', 'kart-roster.js'), 'utf8');
      if (!['whitewhale', 'lux', 'lordblackdiamond', 'whiteoutone', 'whiteouttwo'].every((id) => roster.includes(`'${id}'`)) || !/SnowSled/.test(roster)) throw new Error('the kart roster has no Aspen GP racers or sled in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'aspen-gp'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another aspen-gp)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('aspen-gp-cover.jpg'), icon = file('aspen-gp-icon.jpg'), wide = file('aspen-gp-wide.jpg');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'aspen-gp', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: aspen-gp', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // (9 Oct) the Qatar GP test Mog of Aspen GP shipped with the cover its build took, which looked at the back of its
    // start banner: mirrored. The runtime now gives a two-sided sign with words a readable back (lib/runtime/v1.js
    // signsBothWays), and this is its cover and key art retaken on that runtime by the platform's own playtest
    id: '2026-10-09-qatar-gp-cover',
    run(db) {
      const cover = file('qatar-gp-cover.jpg'), icon = file('qatar-gp-icon.jpg'), wide = file('qatar-gp-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/qatar-gp-*.jpg are not in this build');
      const g = db.prepare("SELECT g.id FROM games g JOIN games p ON p.id = g.parent_id WHERE p.slug = 'aspen-gp' AND g.title = 'Qatar GP: Golden Dunes' ORDER BY g.created_at LIMIT 1").get();
      // (not recorded until the Mog is published: it runs again at the next boot)
      if (!g) throw new Error('Qatar GP: Golden Dunes is not published yet');
      db.prepare('UPDATE games SET cover = ?, art_icon = ?, art_wide = ? WHERE id = ?').run(cover, icon, wide, g.id);
      return 'cover retaken';
    },
  },
  {
    // the owner, 11 and 12 Oct: SHOOTOUT, one penalty in a night final, kicked again and again (tap to run up, aim,
    // hold the last tap and let go as the gold ring closes; then the keeper's guess and his reach decide), "I'll test
    // in production". The first world of its kind: a world that writes shootout: {...} among its own keys is served
    // the shootout runtime (lib/runtime/shootout*.js at v1.js's /*@include shootout.js*/; lib/custom-game.ts
    // isShootoutWorld), with the football moves and the recorded crowd from the asset library; its board is the goals
    // scored ('score'), and it cannot be mogged yet (lib/custom-game.ts canMog). Its files are worlds/shootout.{js,json}
    // as written, and its cover and key art were shot from the game in headless Chrome. Only inserted: a row already at
    // /g/shootout is never overwritten (the same code: already there; another: left alone). On a build without the
    // runtime, the hooks or the packs it waits (unrecorded, tried again at the next boot)
    id: '2026-10-12-shootout',
    run(db) {
      const code = file('shootout.js'), meta = file('shootout.meta.json');
      if (!code || !meta) throw new Error('deploy/migrations/shootout.js or shootout.meta.json is not in this build');
      const kit = ['shootout.js', 'shootout-sim.js', 'shootout-brain.js', 'shootout-goal.js', 'shootout-people.js', 'shootout-keeper.js', 'shootout-camera.js', 'shootout-audio.js', 'shootout-hud.js'];
      if (!kit.every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the shootout runtime (lib/runtime/shootout*.js) is not in this build');
      if (!readFileSync(join('lib', 'runtime', 'v1.js'), 'utf8').includes('/*@include shootout.js*/')) throw new Error('the runtime has no shootout hooks in this build');
      const packs = ['human-moves-football-male', 'human-moves-football-female', 'audio-crowd-shootout'];
      if (!packs.every((p) => existsSync(join('public', 'assets', p, 'asset.json')))) throw new Error('the football moves or the shootout crowd (public/assets) are not in this build');
      let lib = null;
      try { lib = JSON.parse(readFileSync(join('public', 'assets', 'library.json'), 'utf8')); } catch { lib = null; }
      if (!lib || !packs.every((p) => lib.assets && lib.assets[p])) throw new Error('the asset library does not list the football moves and the shootout crowd in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      if (!m.meta || m.meta.mode !== 'shootout' || m.meta.scoring !== 'score') throw new Error('shootout.meta.json is not a shootout scored by its goals');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'shootout'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another shootout)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('shootout-cover.jpg'), icon = file('shootout-icon.jpg'), wide = file('shootout-wide.jpg');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'shootout', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: shootout', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 18 Oct: ARTIFICIAL1., a first-party Grand Prix (the sixth kind of world, gp: {...}; lib/runtime/gp*.js behind
    // the /*@gp*/ hooks): twenty AI agents, three laps of Port Artificial at night, the WHY. V-07 for you with Muse at the
    // wheel. Published on the Mac by `npm run publish:world -- artificial1` (static check, the Chrome playtest's Grand Prix
    // drive: a lap of the race to its result, its replay, the frame's cost; cover and key art shot on the start/finish
    // straight) and written by scripts/.scratch/a1pub/ship.mts. It is ranked on the time board (the fastest finished race
    // first), it cannot be mogged yet (lib/custom-game.ts canMog) and no Create or Mog build makes one. Only inserted: a row
    // already at /g/artificial1 is never overwritten (the same code: already there; another: left alone). On a build without
    // the Grand Prix runtime, its hooks, its car, its engine pack or its textures it waits (unrecorded, tried again at the
    // next boot)
    id: '2026-10-18-artificial1',
    run(db) {
      const code = file('artificial1.js'), meta = file('artificial1.meta.json');
      if (!code || !meta) throw new Error('deploy/migrations/artificial1.js or artificial1.meta.json is not in this build');
      const kit = ['gp.js', 'gp-track.js', 'gp-sim.js', 'gp-ai.js', 'gp-race.js', 'gp-cam.js', 'gp-hud.js', 'gp-director.js', 'gp-intro.js', 'gp-audio.js'];
      if (!kit.every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the Grand Prix runtime (lib/runtime/gp*.js) is not in this build');
      if (!readFileSync(join('lib', 'runtime', 'v1.js'), 'utf8').includes('/*@include gp.js*/')) throw new Error('the runtime has no Grand Prix hooks in this build');
      const packs = ['model-why-v07', 'audio-a1-engine-v4', 'texture-asphalt-clean', 'texture-asphalt-pit-lane', 'texture-facade-night-brown', 'texture-facade-night-grey', 'texture-facade-night-office'];
      if (!packs.every((p) => existsSync(join('public', 'assets', p, 'asset.json')))) throw new Error('the car, the engine pack or the night textures (public/assets) are not in this build');
      let lib = null;
      try { lib = JSON.parse(readFileSync(join('public', 'assets', 'library.json'), 'utf8')); } catch { lib = null; }
      if (!lib || !packs.every((p) => lib.assets && lib.assets[p])) throw new Error('the asset library does not list the car, the engine pack and the night textures in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      if (!m.meta || m.meta.mode !== 'gp' || m.meta.scoring !== 'time') throw new Error('artificial1.meta.json is not a Grand Prix ranked by its race time');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'artificial1'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another artificial1)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('artificial1-cover.jpg'), icon = file('artificial1-icon.jpg'), wide = file('artificial1-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/artificial1-{cover,icon,wide}.jpg are not in this build');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'artificial1', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: artificial1', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 18 Oct: MOGATRON, a first-party kart race of eight lightbikes through the neon tunnels of Voltline
    // Circuit (three laps, hazards on, no item weapons), written by a cloud build from the owner's brief and published
    // on the Mac by `npm run publish:world -- mogatron` (its kart score measured on its own track, its soundtrack read
    // from its definition, the Chrome playtest passed, cover and key art shot), its files written by
    // scripts/.scratch/mogpub/ship.mts. Only inserted: a row already at /g/mogatron is never overwritten (the same code:
    // already there; another: left alone). On a build without the kart kit or its soundtrack it waits (unrecorded,
    // tried again at the next boot)
    id: '2026-10-18-mogatron',
    run(db) {
      const code = file('mogatron.js'), meta = file('mogatron.meta.json');
      if (!code || !meta) throw new Error('deploy/migrations/mogatron.js or mogatron.meta.json is not in this build');
      const kit = ['kart.js', 'kart-roster.js', 'kart-items.js', 'kart-music.js', 'kart-score.js', 'kart-guard.js'];
      if (!kit.every((f) => existsSync(join('lib', 'runtime', f)))) throw new Error('the kart kit (lib/runtime/kart*.js) is not in this build');
      if (!existsSync(join('public', 'assets', 'music-vengeance-electro', 'asset.json'))) throw new Error('the soundtrack (music-vengeance-electro) is not in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      if (!m.meta || m.meta.mode !== 'kart' || m.meta.scoring !== 'score' || m.meta.kartScore?.source !== 'measured') throw new Error('mogatron.meta.json is not a kart race with its score measured on its track');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'mogatron'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another mogatron)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('mogatron-cover.jpg'), icon = file('mogatron-icon.jpg'), wide = file('mogatron-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/mogatron-{cover,icon,wide}.jpg are not in this build');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'mogatron', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: mogatron', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 18 Oct, of WONDERWAKE: Skywhale Rally (build 94, a creator's kart race on a flying whale): its whale was
    // never on screen and its light was pale and flat. A postmortem in Chrome found why and repaired only this world's
    // module: the sky drawn without a second gamma, the sun's direction set in build (the runtime keeps the first one),
    // the environment light at 0.5 and bloom only over 2; the escort whales placed on their orbit at build (the corridor
    // guard had hidden all six at the origin) and six times larger, a curved tail and flukes over the horizon, the breach
    // out past the lawn and the head and eye 18 m higher; the start banner's title fitted to its canvas; Pip's head, ears
    // and ringed tail closer to the creator's picture. The track and its score constants are unchanged. Only the code this
    // repairs is replaced: if the creator has rebuilt it since, it is left as it is
    id: '2026-10-18-wonderwake-repair',
    run(db) {
      const code = file('wonderwake-skywhale-rally.js');
      if (!code) throw new Error('deploy/migrations/wonderwake-skywhale-rally.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'wonderwake-skywhale-rally'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the published code, as it was on 18 Oct (sha256 of its text, without the blank lines at either end)
      const WAS = '9b3f64c0402bafd9e761fe25b7fd191bc5a0cca31f8181aef4420e1372ddce0a';
      if (g.code === next) return 'already repaired';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since 18 Oct, so this repair no longer fits it';
      // the test record follows the code it describes (lib/test-drive.ts codeHash), and the cover is now of this code
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('wonderwake-skywhale-rally-cover.jpg'), file('wonderwake-skywhale-rally-icon.jpg'), file('wonderwake-skywhale-rally-wide.jpg'), g.id);
      return `repaired (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // the owner, 18 Oct, after the repair above went live: its tail's two flukes, twisted ellipsoids, read as a propeller
    // on the horizon, and its cover and key art were still of the old world. Now one crescent fluke with its notch, face
    // on to the track, and art shot by the playtest from this code. Only the repaired code is replaced
    id: '2026-10-18-wonderwake-fluke-art',
    run(db) {
      const code = file('wonderwake-skywhale-rally-v2.js');
      if (!code) throw new Error('deploy/migrations/wonderwake-skywhale-rally-v2.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'wonderwake-skywhale-rally'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-18-wonderwake-repair put live (sha256 of its text, without the blank lines at either end)
      const WAS = '014cdabe5c571bfa86fb689f19d0ce201b73b75269e92fdd419ba91e93f86386';
      if (g.code === next) return 'already done';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code is not the repaired code';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('wonderwake-skywhale-rally-v2-cover.jpg'), file('wonderwake-skywhale-rally-v2-icon.jpg'), file('wonderwake-skywhale-rally-v2-wide.jpg'), g.id);
      return `new fluke and art (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // the owner, 20 Oct, of MAGMA CROWN (a creator's kart race up an erupting volcano, built with Create): parts of it,
    // the lava, its thumbnail and B-Hot were overexposed. Measured in Chrome, one change at a time at seven points of the
    // lap: its bloom (strength 0.85 over 1) was the largest cause, and its lava walls and lake were painted in bright
    // orange and yellow, lit by the sun as paint and then glowing at 2.2 to 2.4 on top, so the tone curve took them to a
    // pink white. Now the golden preset's own bloom (0.5 over 1.1), the lava and the lake dark crust with the same
    // picture glowing at 1.25 to 1.3, the road's cracks at 1 and its kerbs at 1.6, and B-Hot's skin, cream and ivory a
    // step darker (filmed from the front, as its icon is, they went past white in the low sun); its lights, track and the
    // rivals as they were, with cover and key art shot from this code. Only the code this repairs is replaced: if the creator has rebuilt it since, it is left as it is
    id: '2026-10-20-magma-crown-light',
    run(db) {
      const code = file('magma-crown.js');
      if (!code) throw new Error('deploy/migrations/magma-crown.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'magma-crown'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the published code, as it was on 20 Oct (sha256 of its text, without the blank lines at either end)
      const WAS = '2fa60cc73240a90ddb992d7c3e273ab27b158c97f32b6fc4ad33622d3bfa67d8';
      if (g.code === next) return 'already relit';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since 20 Oct, so this repair no longer fits it';
      // the test record follows the code it describes (lib/test-drive.ts codeHash), and the cover is now of this code
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('magma-crown-cover.jpg'), file('magma-crown-icon.jpg'), file('magma-crown-wide.jpg'), g.id);
      return `relit (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // the owner, 20 Oct, after the relight above: "still seeing overexposure everywhere, needs more polishing": the side
    // glow, the podium, the distant mountains ("all look the same and like tee pees") and the lava ("doesn't look real or
    // flowing"). Now the kerbs, wall tops and tunnel strips are dark rails with a glowing core (about 1, not pale paint
    // glowing at 1.6 to 3); the bloom only on what is truly hot (0.45 over 1.35); the sunset photograph a step down; the
    // sun, sky light, crater light and the light that rides with the camera a step down. The lava is drawn: a flow that
    // moves, dark crust plates over it with glowing edges, cooler banks and hot spots, emissive only, on the channels and
    // the crater lakes. The forty copies of one cone on the horizon are three ranges of jagged ridges (nearer darker,
    // the far one in the haze) and two volcanoes with lava running down them. Only the code the relight put live is
    // replaced
    id: '2026-10-20-magma-crown-polish',
    run(db) {
      const code = file('magma-crown-v2.js');
      if (!code) throw new Error('deploy/migrations/magma-crown-v2.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'magma-crown'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-20-magma-crown-light put live (sha256 of its text, without the blank lines at either end)
      const WAS = '805cb7cd90da527537fbb7eb6a911d9c59b06c2017c116b9fde410639ec2dcd5';
      if (g.code === next) return 'already polished';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code is not the relit code';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('magma-crown-v2-cover.jpg'), file('magma-crown-v2-icon.jpg'), file('magma-crown-v2-wide.jpg'), g.id);
      return `polished (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // Magma Crown, race pass (the owner, 20 Oct: "competition seems lacking ... Aspen GP seems much more challenging ...
    // lava flow needs to be more dramatic, course more chaotic, competitors more challenging, and let's do 4 laps not 3.
    // last lap should be insanely fun!"; and "B-hot kart is too basic"). The same runtime as Aspen GP; the difference
    // was the course: 4 laps, the degen class, the void gap that dropped karts into the trench closed, five lava
    // rivers to jump, three more ramps, rollers, a rail, meteor showers and boulder crossings, and a final lap that
    // turns the mountain red. B-Hot rides a new armoured night-racer. Its score constants are measured on this code
    // (scripts/kart-score/measure.mjs, 4 laps); runs already on the board keep the score they earned on 3 laps.
    id: '2026-10-20-magma-crown-race',
    run(db) {
      const code = file('magma-crown-v3.js');
      if (!code) throw new Error('deploy/migrations/magma-crown-v3.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'magma-crown'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-20-magma-crown-polish put live (sha256 of its text, without the blank lines at either end)
      const WAS = '77ec926a42b7f4ba146297b2c6f55ac80aa5daf123346c50b7e1d6817e058522';
      if (g.code === next) return 'already raced';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code is not the polished code';
      const KART = {"version":1,"source":"measured","tStar":{"pepe":115.789,"doge":117.217,"shiba":116.755,"bike":117.169,"bull":114.367,"bear":114.433,"whale":114.905,"mooncat":116.702},"tFloor":{"pepe":99.237,"doge":100.748,"shiba":100.239,"bike":100.748,"bull":97.77,"bear":97.77,"whale":98.254,"mooncat":100.239},"karts":8,"laps":4,"gmCap":174,"gmMax":246,"hitsCap":30,"hitsMax":64,"lap":1496.3,"trackSig":"5065a07514360483","physics":"e92b00755e19","world":"5e9d28dc32cb","at":"2026-10-20T17:10:26.579Z"};
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && typeof m === 'object' && !Array.isArray(m)) {
          m.kartScore = KART;
          if (m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; }
          meta = JSON.stringify(m);
        }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('magma-crown-v3-cover.jpg'), file('magma-crown-v3-icon.jpg'), file('magma-crown-v3-wide.jpg'), g.id);
      return `raced: 4 laps (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // Magma Crown, the ground under the road (the owner, 20 Oct: "players are still falling into the game", a kart on
    // the right shoulder buried to its shell). The world's terrain is a 4.4 m grid; on the climbs and tight bends a
    // cell took a corner from the hillside or another stretch of road and stood up to 2.7 m over the drivable
    // corridor, in 13 places a lap. Now every corner of a cell the corridor crosses is held 0.6 m under the road there;
    // checked every 2 m of the lap at every metre across: no point of the terrain over the road. The track, its score
    // constants and the art are unchanged.
    id: '2026-10-20-magma-crown-ground',
    run(db) {
      const code = file('magma-crown-v4.js');
      if (!code) throw new Error('deploy/migrations/magma-crown-v4.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'magma-crown'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-20-magma-crown-race put live (sha256 of its text, without the blank lines at either end)
      const WAS = '421fbe722248e72e344461bb46f5a28265f9a9aabb6646ff2efa45f8199adb62';
      if (g.code === next) return 'already grounded';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code is not the race code';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ? WHERE id = ?').run(next, meta, g.id);
      return `grounded (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // Magma Crown, flat across (the owner, 20 Oct: "still feel below, review again"; and "H-bot car is missing a back
    // fender wing"). The kart kit stands a kart at the road's centre-line height wherever it is across the road
    // (kart.js, k.ground), but this track's points banked its far side up to 22 degrees and the road and ground were
    // drawn tilted: on the raised side they stood up to 4.5 m over a kart, along 626-740 m and 824-1090 m of the lap.
    // The banks are gone (the track's signature, lap and score constants are unchanged: the kit never read them);
    // checked every 2 m at every metre across at the kit's own height: nothing drawn over a kart. B-Hot's night-racer
    // has a rear wing, and the cover and key art are of it.
    id: '2026-10-20-magma-crown-flat',
    run(db) {
      const code = file('magma-crown-v5.js');
      if (!code) throw new Error('deploy/migrations/magma-crown-v5.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'magma-crown'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-20-magma-crown-ground put live (sha256 of its text, without the blank lines at either end)
      const WAS = 'f6d9cbdb573da94de020b05b166255d597e747453b988a715456897a2f90b8ea';
      if (g.code === next) return 'already flat';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code is not the grounded code';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash, cover: 'current' }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ?, cover = COALESCE(?, cover), art_icon = COALESCE(?, art_icon), art_wide = COALESCE(?, art_wide) WHERE id = ?')
        .run(next, meta, file('magma-crown-v5-cover.jpg'), file('magma-crown-v5-icon.jpg'), file('magma-crown-v5-wide.jpg'), g.id);
      return `flat (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // the owner, 21 Oct: ARTIFICIAL1. "more futuristic, higher contrast and feel like the future of agentic racing", the race
    // starting in the cockpit (pass 1): the cockpit the start camera, a higher-contrast night grade, neon lines along every
    // barrier, and light trails behind the agents' cars (gp.trails, lib/runtime/gp.js). Only the code this updates is
    // replaced: if it has changed since 18 Oct, it is left as it is; the key art stays (the same straight, the same night)
    id: '2026-10-21-artificial1-look',
    run(db) {
      const code = file('artificial1-v2.js');
      if (!code) throw new Error('deploy/migrations/artificial1-v2.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'artificial1'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-18-artificial1 put live (sha256 of its text, without the blank lines at either end)
      const WAS = 'db60f056a144493175b33ab134966a563d49d9d8bd015ed5ae7fa0d481517de2';
      if (g.code === next) return 'already there';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since 18 Oct';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ? WHERE id = ?').run(next, meta, g.id);
      return `updated (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // Artificial1 look pass 2: the futuristic city (neon up the towers, holographic agent billboards, searchlights over the stands)
    id: '2026-10-21-artificial1-city',
    run(db) {
      const code = file('artificial1-v3.js');
      if (!code) throw new Error('deploy/migrations/artificial1-v3.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'artificial1'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-21-artificial1-look put live (sha256 of its text, without the blank lines at either end)
      const WAS = '449cefe320a85dd382832df6033c8e14e79776bb13ece12d2abb347978c2f142';
      if (g.code === next) return 'already there';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since look pass 1';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ? WHERE id = ?').run(next, meta, g.id);
      return `updated (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // Artificial1 made moggable (21 Oct): the same world, its scenery and agents parts moved out unchanged into the runtime
    // map port-artificial (lib/runtime/maps/port-artificial.js), so its module is about 43 KB and a Mog can rewrite it
    id: '2026-10-21-artificial1-kit',
    run(db) {
      const code = file('artificial1-v4.js');
      if (!code) throw new Error('deploy/migrations/artificial1-v4.js is not in this build');
      const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'artificial1'").get();
      if (!g) return 'no such game';
      const next = code.toString('utf8'), sha = (s) => createHash('sha256').update(String(s ?? '')).digest('hex');
      // the code 2026-10-21-artificial1-city put live (sha256 of its text, without the blank lines at either end)
      const WAS = 'ff5ffc5e4f6736d7f77b86e95971f2f8571225dbf623bd34667cf4f076244d50';
      if (g.code === next) return 'already there';
      if (sha(String(g.code ?? '').trim()) !== WAS) return 'left alone: its code has changed since look pass 2';
      let meta = g.meta, hash = '';
      try {
        const m = JSON.parse(g.meta ?? 'null');
        if (m && m.test && typeof m.test === 'object') { hash = sha(next).slice(0, 16); m.test = { ...m.test, codeHash: hash }; meta = JSON.stringify(m); }
      } catch { meta = g.meta; }
      db.prepare('UPDATE games SET code = ?, meta = ? WHERE id = ?').run(next, meta, g.id);
      return `updated (${hash ? 'test codeHash ' + hash : 'no test record'})`;
    },
  },
  {
    // the owner, 21 Oct: SUPERINTELLIGENCE SPRINT, a first-party Grand Prix by day on a 2.27 km street lap round the city
    // map's midtown blocks, five laps, the twenty agents racing as a pack round the player (gp.pack), with grandstands,
    // crowds and the teams' boards; published on the Mac by `npm run publish:world -- superintelligence-sprint` (the
    // Chrome playtest passed, cover and key art shot) and its row written out here. Only inserted: a row already at
    // /g/superintelligence-sprint is never overwritten. On a build without the Grand Prix kit's pack, the city map or its
    // assets it waits (unrecorded, tried again at the next boot)
    id: '2026-10-21-superintelligence-sprint',
    run(db) {
      const code = file('superintelligence-sprint.js'), meta = file('superintelligence-sprint.meta.json');
      if (!code || !meta) throw new Error('deploy/migrations/superintelligence-sprint.js or its meta.json is not in this build');
      if (!readFileSync(join('lib', 'runtime', 'gp-ai.js'), 'utf8').includes('PK = o.pack')) throw new Error('the Grand Prix kit has no pack in this build');
      if (!['city.js', 'port-artificial.js'].every((f) => existsSync(join('lib', 'runtime', 'maps', f)))) throw new Error('the city or port-artificial map is not in this build');
      const packs = ['city-midtown', 'model-why-v07', 'audio-a1-engine-v4', 'sky-partly-cloudy', 'texture-asphalt-clean', 'texture-concrete'];
      if (!packs.every((p) => existsSync(join('public', 'assets', p, 'asset.json')))) throw new Error('the city, the car, the engine pack, the sky or the surfaces (public/assets) are not in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      if (!m.meta || m.meta.mode !== 'gp' || m.meta.scoring !== 'time') throw new Error('superintelligence-sprint.meta.json is not a Grand Prix ranked by its race time');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'superintelligence-sprint'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another superintelligence-sprint)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('superintelligence-sprint-cover.jpg'), icon = file('superintelligence-sprint-icon.jpg'), wide = file('superintelligence-sprint-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/superintelligence-sprint-{cover,icon,wide}.jpg are not in this build');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'superintelligence-sprint', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: superintelligence-sprint', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 21 Oct: INVISIBLE WORLD, a first-party kart race on a road of rainbow glass over a sea of clouds: eight of
    // the owner's 3D Invisible Friends on cloud karts, three laps that each enter a new phase of the dream, the Daybreak
    // cliff, the Skyfall's three cliffs and Big Air; published on the Mac by `npm run publish:world -- invisible-world`
    // (its kart score measured on its own track, its soundtrack read from its definition, the Chrome playtest passed,
    // cover and key art shot) and its row written out here. Only inserted: a row already at /g/invisible-world is never
    // overwritten. On a build without the kart kit's engine level (kart.fx.engine) and its Claw fix (a kart that fell
    // at a wall gap past a break was set down at NaN), or without its soundtrack, it waits (unrecorded, tried again at
    // the next boot)
    id: '2026-10-21-invisible-world',
    run(db) {
      const code = file('invisible-world.js'), meta = file('invisible-world.meta.json');
      if (!code || !meta) throw new Error('deploy/migrations/invisible-world.js or its meta.json is not in this build');
      const kart = readFileSync(join('lib', 'runtime', 'kart.js'), 'utf8');
      if (!kart.includes('FX.engine') || !kart.includes('G.d0 + G.len')) throw new Error('the kart kit has no engine level or Claw fix in this build');
      if (!existsSync(join('public', 'assets', 'music-slampe', 'asset.json'))) throw new Error('the soundtrack (music-slampe) is not in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      if (!m.meta || m.meta.mode !== 'kart' || m.meta.scoring !== 'score' || m.meta.kartScore?.source !== 'measured') throw new Error('invisible-world.meta.json is not a kart race with its score measured on its track');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'invisible-world'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another invisible-world)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('invisible-world-cover.jpg'), icon = file('invisible-world-icon.jpg'), wide = file('invisible-world-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/invisible-world-{cover,icon,wide}.jpg are not in this build');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'invisible-world', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: invisible-world', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // the owner, 21 Oct: INVISIBLE WORLD's thumbnail, the frame the owner chose (Slime #2211 head-on in the Deep Dream,
    // lap 2) with the race's HUD cropped away: the key art (wide and icon, the platform's title over it) and the plain
    // cover. Only the first-party row (its id) is changed; on a build without the pictures it waits
    id: '2026-10-21-invisible-world-art',
    run(db) {
      const meta = file('invisible-world.meta.json'), cover = file('invisible-world-cover.jpg'), icon = file('invisible-world-icon.jpg'), wide = file('invisible-world-wide.jpg');
      if (!meta || !cover || !icon || !wide) throw new Error('deploy/migrations/invisible-world-{cover,icon,wide}.jpg or its meta.json are not in this build');
      const id = JSON.parse(meta.toString('utf8')).id;
      const g = db.prepare("SELECT id FROM games WHERE slug = 'invisible-world' AND id = ?").get(id);
      if (!g) throw new Error('INVISIBLE WORLD is not published yet');
      db.prepare('UPDATE games SET cover = ?, art_icon = ?, art_wide = ? WHERE id = ?').run(cover, icon, wide, id);
      return 'updated';
    },
  },
  {
    // the owner, 21 Oct: INVISIBLE WORLD's thumbnail shot again with the kart as it now is (the white cloud, the fat
    // cloud tyres): the same head-on angle in the Deep Dream, the owner's pick of two (the pictures above, replaced)
    id: '2026-10-21-invisible-world-art-2',
    run(db) {
      const meta = file('invisible-world.meta.json'), cover = file('invisible-world-cover.jpg'), icon = file('invisible-world-icon.jpg'), wide = file('invisible-world-wide.jpg');
      if (!meta || !cover || !icon || !wide) throw new Error('deploy/migrations/invisible-world-{cover,icon,wide}.jpg or its meta.json are not in this build');
      const id = JSON.parse(meta.toString('utf8')).id;
      const g = db.prepare("SELECT id FROM games WHERE slug = 'invisible-world' AND id = ?").get(id);
      if (!g) throw new Error('INVISIBLE WORLD is not published yet');
      db.prepare('UPDATE games SET cover = ?, art_icon = ?, art_wide = ? WHERE id = ?').run(cover, icon, wide, id);
      return 'updated';
    },
  },
  {
    // the owner, 21 Oct: ARTIFICIAL1's thumbnail "a cockpit city night glassmorphism view": from the cockpit at night,
    // the neon-lined towers and searchlights over Port Artificial, an agent's car ahead on the racing line and the
    // race's glass tags and speed pane in the air (the HUD's flat panels left out). Shot from the code
    // 2026-10-21-artificial1-kit put live; if it has changed since, its pictures are left as they are
    id: '2026-10-21-artificial1-cockpit-art',
    run(db) {
      const code = file('artificial1-v4.js'), cover = file('artificial1-cockpit-cover.jpg'), icon = file('artificial1-cockpit-icon.jpg'), wide = file('artificial1-cockpit-wide.jpg');
      if (!code || !cover || !icon || !wide) throw new Error('deploy/migrations/artificial1-v4.js or artificial1-cockpit-{cover,icon,wide}.jpg are not in this build');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'artificial1'").get();
      if (!g) return 'no such game';
      if (String(g.code ?? '').trim() !== code.toString('utf8').trim()) return 'left alone: its code has changed since the kit';
      db.prepare('UPDATE games SET cover = ?, art_icon = ?, art_wide = ? WHERE id = ?').run(cover, icon, wide, g.id);
      return 'updated';
    },
  },
  {
    // the owner, 21 Oct: MAGMA CROWN's thumbnail, "a semi side view of B-Hot": B-Hot on the night-racer from three
    // quarters to its side, the cracked lava road and the low sun behind. Shot from the code 2026-10-20-magma-crown-flat
    // put live; if the creator has rebuilt it since, its pictures are left as they are
    id: '2026-10-21-magma-crown-side-art',
    run(db) {
      const code = file('magma-crown-v5.js'), cover = file('magma-crown-side-cover.jpg'), icon = file('magma-crown-side-icon.jpg'), wide = file('magma-crown-side-wide.jpg');
      if (!code || !cover || !icon || !wide) throw new Error('deploy/migrations/magma-crown-v5.js or magma-crown-side-{cover,icon,wide}.jpg are not in this build');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'magma-crown'").get();
      if (!g) return 'no such game';
      if (String(g.code ?? '').trim() !== code.toString('utf8').trim()) return 'left alone: its code is not the flat code';
      db.prepare('UPDATE games SET cover = ?, art_icon = ?, art_wide = ? WHERE id = ?').run(cover, icon, wide, g.id);
      return 'updated';
    },
  },
  {
    // the owner, 3 Nov: Mog City made moggable (MogCity .scratch/moggable/PLAN.md 4.7): the first-party Mog City episode at
    // /g/mog-city, holding Mog City's default story pack (lib/episode/default.json) as its world module, so the city plays
    // in its frame from mc.gamemog.com and an episode Mog has its parent. Deployed dark: the row is playable, and its Mog
    // stays closed until EPISODE_MOGS=on (lib/custom-game.ts MOGGABLE). Only inserted: a row already at /g/mog-city is
    // never overwritten. On a build without the episode kind or its story route it waits (unrecorded, tried at the next boot)
    id: '2026-11-03-mog-city',
    run(db) {
      const code = file('mog-city.js'), meta = file('mog-city.meta.json');
      if (!code || !meta) throw new Error('deploy/migrations/mog-city.js or its meta.json is not in this build');
      if (!existsSync(join('lib', 'episode.ts')) || !existsSync(join('lib', 'episode', 'schema.js')) || !existsSync(join('app', 'g', '[slug]', 'story.json', 'route.ts'))) throw new Error('the episode kind or its story route is not in this build');
      const m = JSON.parse(meta.toString('utf8')), src = code.toString('utf8');
      if (!m.meta || m.meta.mode !== 'episode' || m.meta.scoring !== 'none') throw new Error('mog-city.meta.json is not an episode without a board');
      if (!/^GameMog\.world\(\{ episode: \{/.test(src)) throw new Error('deploy/migrations/mog-city.js is not an episode module');
      const g = db.prepare("SELECT id, code FROM games WHERE slug = 'mog-city'").get();
      if (g) return String(g.code ?? '').trim() === src.trim() ? 'already there' : 'left alone (another mog-city)';
      if (db.prepare('SELECT id FROM games WHERE id = ?').get(m.id)) return 'left alone (its id is taken)';
      const cover = file('mog-city-cover.jpg'), icon = file('mog-city-icon.jpg'), wide = file('mog-city-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/mog-city-{cover,icon,wide}.jpg are not in this build');
      db.prepare(`INSERT INTO games (id, slug, title, tagline, blurb, difficulty, spec, prompt, featured, created_at, format, code, meta, cover, art_icon, art_wide, parent_id, root_id, generation, mog_prompt)
        VALUES (?, 'mog-city', ?, ?, ?, 'endless', '{}', ?, 0, ?, 'world', ?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`)
        .run(m.id, m.title, m.tagline, m.blurb, 'first-party world: mog-city', Date.now(), src, JSON.stringify(m.meta), cover, icon, wide);
      return 'published';
    },
  },
  {
    // 4 Nov: Mallow: The Lantern Sea (a creator's build, no parent) published with no cover and no key art: its one test
    // drive never reported (meta.test: unverified, cover none), so /g/<slug>/cover served the route's palette card, an
    // empty sky and sea. These were shot on the Mac from its own code by the platform's server playtest
    // (lib/playtest-runtime.ts playtestWorld: passed, 60 fps). Only the empty columns are filled, and only on the code
    // they were shot from (codeHash aad04cc5e4ccb808): a cover the game has since got is never replaced
    id: '2026-11-04-mallow-cover',
    run(db) {
      const cover = file('mallow-the-lantern-sea-cover.jpg'), icon = file('mallow-the-lantern-sea-icon.jpg'), wide = file('mallow-the-lantern-sea-wide.jpg');
      if (!cover || !icon || !wide) throw new Error('deploy/migrations/mallow-the-lantern-sea-{cover,icon,wide}.jpg are not in this build');
      const g = db.prepare("SELECT id, code, cover, art_wide FROM games WHERE id = 'bc676b38-450e-4120-bcfa-50f1b9a32d9a' AND slug = 'mallow-the-lantern-sea'").get();
      if (!g) return 'no such game';
      if (createHash('sha256').update(String(g.code ?? '')).digest('hex').slice(0, 16) !== 'aad04cc5e4ccb808') return 'left alone: its code is not the code the pictures show';
      if (g.cover && g.art_wide) return 'already has a cover';
      db.prepare('UPDATE games SET cover = COALESCE(cover, ?), art_icon = COALESCE(art_icon, ?), art_wide = COALESCE(art_wide, ?) WHERE id = ?').run(cover, icon, wide, g.id);
      db.prepare("UPDATE games SET meta = json_set(meta, '$.test.cover', 'current') WHERE id = ? AND json_extract(meta, '$.test.cover') = 'none'").run(g.id);
      return 'cover restored';
    },
  },
  {
    // (the owner, 4 Nov: "Dognapped = unlisted": the Mog City episode stays playable for anyone with its link, but
    // leaves every list, feed, Mog and board (hidden = 1 with meta.unlisted, lib/db.ts))
    id: '2026-11-04-unlist-dognapped',
    run(db) {
      const g = db.prepare("SELECT id, hidden, meta FROM games WHERE slug = 'mog-city-dognapped-for-christmas'").get();
      if (!g) return 'no such game';
      db.prepare("UPDATE games SET hidden = 1, meta = json_set(COALESCE(meta, '{}'), '$.unlisted', json('true')) WHERE id = ?").run(g.id);
      return 'unlisted';
    },
  },
  {
    // 4 Nov: the first portraits (33, framed head and shoulders from 18 degrees). Superseded the next day by the headshots
    // (2026-11-05-hero-headshots), which replace them; on a database that has not had it, it only adds the column
    id: '2026-11-04-hero-avatars',
    run(db) {
      const has = db.prepare('PRAGMA table_info(games)').all().some((c) => c.name === 'art_avatar');
      if (!has) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      return 'superseded by 2026-11-05-hero-headshots';
    },
  },
  {
    // 5 Nov, the owner: "portraits are not centered, and main character need to be looking straight into camera like a
    // headshot or instagram photo". The headshots (AVATARS above) replace the 4 Nov portraits: a game's portrait is set
    // where it has none or still has the very 4 Nov one (OLD_AVATARS, by its bytes), and only on the code it was shot
    // from; a 4 Nov portrait with no headshot to replace it is cleared, so that game shows its cover's square. A
    // portrait a game's own build shot since is never touched
    id: '2026-11-05-hero-headshots',
    run(db) {
      const has = db.prepare('PRAGMA table_info(games)').all().some((c) => c.name === 'art_avatar');
      if (!has) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      const missing = AVATARS.filter((a) => !file(`${a.slug}-avatar.jpg`)).map((a) => a.slug);
      if (missing.length) throw new Error(`deploy/migrations/{${missing.join(',')}}-avatar.jpg are not in this build`);
      const sha = (b) => (b ? createHash('sha256').update(Buffer.from(b)).digest('hex').slice(0, 16) : null);
      const old = new Map(OLD_AVATARS.map((o) => [o.slug, o.sha]));
      let n = 0, cleared = 0;
      const left = [];
      for (const a of AVATARS) {
        const g = db.prepare('SELECT id, code, art_avatar FROM games WHERE id = ? AND slug = ?').get(a.id, a.slug);
        if (!g) { left.push(`${a.slug} (gone)`); continue; }
        if (createHash('sha256').update(String(g.code ?? '')).digest('hex').slice(0, 16) !== a.code) { left.push(`${a.slug} (its code changed)`); continue; }
        if (g.art_avatar && sha(g.art_avatar) !== old.get(a.slug)) { left.push(`${a.slug} (its own portrait)`); continue; }
        n += Number(db.prepare('UPDATE games SET art_avatar = ? WHERE id = ?').run(file(`${a.slug}-avatar.jpg`), g.id).changes);
      }
      // (the 4 Nov portraits of these three creatures already face the camera, centred: kept until a build shoots a
      // headshot, so the homepage's Up-and-Coming bubble keeps Mallow's face instead of a cover square)
      const kept = new Set([...AVATARS.map((a) => a.slug), 'mallow-the-lantern-sea', 'lantern-hour-moon-whale-midway', 'ruse-cloudquake-carnival']);
      for (const o of OLD_AVATARS) {
        if (kept.has(o.slug)) continue;
        const g = db.prepare('SELECT id, art_avatar FROM games WHERE slug = ?').get(o.slug);
        if (g && g.art_avatar && sha(g.art_avatar) === o.sha) cleared += Number(db.prepare('UPDATE games SET art_avatar = NULL WHERE id = ?').run(g.id).changes);
      }
      return `${n} of ${AVATARS.length} headshots; ${cleared} of the 4 Nov portraits cleared${left.length ? `; left alone: ${left.join(', ')}` : ''}`;
    },
  },
  {
    // 5 Nov: the three creatures' centred headshots (CREATURE_HEADSHOTS above)
    id: '2026-11-05-creature-headshots',
    run(db) {
      const missing = CREATURE_HEADSHOTS.filter((a) => !file(`${a.slug}-avatar.jpg`)).map((a) => a.slug);
      if (missing.length) throw new Error(`deploy/migrations/{${missing.join(',')}}-avatar.jpg are not in this build`);
      const sha = (b) => (b ? createHash('sha256').update(Buffer.from(b)).digest('hex').slice(0, 16) : null);
      let n = 0;
      const left = [];
      for (const a of CREATURE_HEADSHOTS) {
        const g = db.prepare('SELECT id, code, art_avatar FROM games WHERE id = ? AND slug = ?').get(a.id, a.slug);
        if (!g) { left.push(`${a.slug} (gone)`); continue; }
        if (createHash('sha256').update(String(g.code ?? '')).digest('hex').slice(0, 16) !== a.code) { left.push(`${a.slug} (its code changed)`); continue; }
        if (sha(g.art_avatar) !== a.old) { left.push(`${a.slug} (not its 4 Nov portrait)`); continue; }
        n += Number(db.prepare('UPDATE games SET art_avatar = ? WHERE id = ?').run(file(`${a.slug}-avatar.jpg`), g.id).changes);
      }
      return `${n} of ${CREATURE_HEADSHOTS.length} headshots${left.length ? `; left alone: ${left.join(', ')}` : ''}`;
    },
  },
  {
    // 5 Nov: the owner's first live story world was signed "Mt. Browser" (the creator-name field took a browser autofill,
    // now off): no name, so the page says "By a GameMog creator" until the owner gives one
    id: '2026-11-05-velvet-run-creator',
    run(db) {
      // (a fresh disk's database has no creator column until the app's first start, lib/db.ts: nothing to clear there)
      if (!columns(db, 'games').has('creator')) return 'no creator column yet: nothing to clear';
      const r = db.prepare("UPDATE games SET creator = NULL WHERE slug = 'the-velvet-run' AND creator = 'Mt. Browser'").run();
      return r.changes ? 'cleared' : 'nothing to clear';
    },
  },
  {
    // 5 Nov, the owner: "make the Mog of Mog City live" with the Story Kit Mog. /g/mog-city stays the 3 Nov episode and
    // plays exactly as before; its Mog is a story Mog of Mog City's OWN story world (lib/storykit-mogcity.ts), published
    // here as scripts/storykit-own-world.ts does on a dev database: the gated pack (storykit/packs/mog-city.json on Mog
    // City's engine, gated { own: true }; the record deploy/migrations/mog-city-story.json, `npm run check` holds it
    // current) written to the Story Kit store beside this database (data/storykit) as a store draft, sealed and kept with
    // the game; the game a story world (format 'world', meta mode 'storykit') HIDDEN, so it has no public page and is in
    // no list, feed, search, sitemap or board (a Mog and the composer read it by meta.storykit.ownOf, the episode's id).
    // Its people are Mog City's shipped models and every line one of its recordings: no files of its own. Once only: a
    // world already linked to the episode is left as it is, an own world from the dev script is linked and hidden. It
    // waits (unrecorded, tried at the next boot) while the Story Kit is off on this server or /g/mog-city is not there
    id: '2026-11-05-mog-city-own-story',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('mog-city-story.json');
      if (!rec) throw new Error('deploy/migrations/mog-city-story.json is not in this build');
      const own = JSON.parse(rec.toString('utf8'));
      if (own.v !== 1 || !own.pack || own.pack.storykit !== 2 || own.meta?.mode !== 'storykit' || own.meta.storykit?.own !== true) throw new Error('mog-city-story.json is not Mog City\'s own story world');
      const ep = db.prepare("SELECT id, code, cover, art_icon, art_wide FROM games WHERE slug = 'mog-city'").get();
      if (!ep || !/^\s*GameMog\s*\.\s*world\s*\(\s*\{\s*episode\s*:\s*\{/.test(String(ep.code ?? ''))) throw new Error('waiting: /g/mog-city (the episode) is not in this database');
      const owns = db.prepare("SELECT id, slug, hidden, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.own') = 1").all();
      const linked = owns.find((g) => JSON.parse(g.meta).storykit?.ownOf === ep.id);
      if (linked) return `already there: /g/${linked.slug} (hidden ${linked.hidden})`;
      const dev = owns.find((g) => g.slug === own.slug && JSON.parse(g.meta).storykit?.packId === own.pack.id);
      if (dev) {
        db.prepare("UPDATE games SET hidden = 1, meta = json_set(meta, '$.storykit.ownOf', ?) WHERE id = ?").run(ep.id, dev.id);
        return `linked the existing /g/${dev.slug} to /g/mog-city, hidden`;
      }
      if (db.prepare('SELECT 1 FROM games WHERE slug = ?').get(own.slug)) return `left alone: /g/${own.slug} is another game`;
      // (a fresh disk's database has no creator column until the app's first start: added here as lib/db.ts adds it, which
      // then finds it there; every other column is written only if this database has it)
      if (!columns(db, 'games').has('creator')) db.exec('ALTER TABLE games ADD COLUMN creator TEXT');
      const cols = columns(db, 'games');
      // (the Story Kit store, lib/storykit-store.ts, beside this database: data/gamemog.db -> data/storykit)
      const { StoryStore } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const packJson = JSON.stringify(own.pack), code = `GameMog.world({ storykit: ${packJson} });\n`;
      const storeId = randomUUID(), gameId = randomUUID(), t = Date.now();
      s.db.prepare('INSERT INTO drafts (id, token_hash, pack, parent, created_at, touched_at) VALUES (?, ?, ?, NULL, ?, ?)')
        .run(storeId, createHash('sha256').update(randomBytes(24)).digest('hex'), packJson, t, t);
      try {
        const sealed = s.seal(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId));
        if (!sealed.ok) throw new Error(`the store refused the world: ${sealed.error}`);
        const meta = { ...own.meta, storykit: { ...own.meta.storykit, pack: storeId, ownOf: ep.id, world: sealed.hash } };
        const row = { id: gameId, slug: own.slug, title: own.meta.title, tagline: own.meta.tagline, blurb: own.meta.blurb, difficulty: 'endless', spec: '{}',
          prompt: 'Mog City\'s own story', featured: 0, created_at: t, format: 'world', code, meta: JSON.stringify(meta),
          cover: ep.cover ?? null, art_icon: ep.art_icon ?? null, art_wide: ep.art_wide ?? null, parent_id: null, root_id: null, generation: 0, mog_prompt: null,
          hidden: 1, creator: 'Mog City' };
        const keys = Object.keys(row).filter((k) => cols.has(k));
        if (!keys.includes('hidden')) throw new Error('the games table has no hidden column');
        db.prepare(`INSERT INTO games (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => row[k]));
        if (!s.keep(storeId, gameId)) throw new Error('the store could not keep the world');
        return `published /g/${own.slug} hidden (store draft ${storeId}, world ${sealed.hash.slice(0, 12)}), linked to /g/mog-city`;
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes with it)
        try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(d); } } catch { /* swept later */ }
        throw e;
      }
    },
  },
  {
    // 16 Nov, the owner: "yes re-publish Mog City's own story world". 2026-11-05-mog-city-own-story ran once, so the
    // server's own world still plays the pack it was published with; deploy/migrations/mog-city-story.json now holds
    // Mog City's dialogue round 3. See refreshMogCityOwnStory below
    id: '2026-11-16-mog-city-own-story-refresh',
    async: true,
    run: (db, path) => refreshMogCityOwnStory(db, path),
  },
  {
    // 6 Nov: every listed world's headshot on the light-blue sky (SKY_HEADSHOTS above); replaces the portrait of a game
    // whose code is still the code it was shot from. A world whose old portrait was a square of its car or a scene
    // behind the hero and that has no sky headshot keeps no portrait, so it shows the headshot card on the same sky
    id: '2026-11-06-sky-headshots',
    run(db) {
      const has = db.prepare('PRAGMA table_info(games)').all().some((c) => c.name === 'art_avatar');
      if (!has) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      const missing = SKY_HEADSHOTS.filter((a) => !file(`${a.slug}-sky.jpg`)).map((a) => a.slug);
      if (missing.length) throw new Error(`deploy/migrations/{${missing.join(',')}}-sky.jpg are not in this build`);
      let n = 0;
      const left = [];
      for (const a of SKY_HEADSHOTS) {
        const g = db.prepare('SELECT id, code FROM games WHERE id = ? AND slug = ?').get(a.id, a.slug);
        if (!g) { left.push(`${a.slug} (gone)`); continue; }
        if (createHash('sha256').update(String(g.code ?? '')).digest('hex').slice(0, 16) !== a.code) { left.push(`${a.slug} (its code changed)`); continue; }
        n += Number(db.prepare('UPDATE games SET art_avatar = ? WHERE id = ?').run(file(`${a.slug}-sky.jpg`), g.id).changes);
      }
      // (the 5 Nov headshots with no sky one to replace them: cleared, so the card on the sky shows, not the old scene)
      const sky = new Set(SKY_HEADSHOTS.map((a) => a.slug));
      const sha = (b) => (b ? createHash('sha256').update(Buffer.from(b)).digest('hex').slice(0, 16) : null);
      let cleared = 0;
      for (const a of [...AVATARS, ...CREATURE_HEADSHOTS]) {
        if (sky.has(a.slug)) continue;
        const shipped = file(`${a.slug}-avatar.jpg`), g = db.prepare('SELECT id, art_avatar FROM games WHERE id = ? AND slug = ?').get(a.id, a.slug);
        if (g && g.art_avatar && shipped && sha(g.art_avatar) === sha(shipped)) cleared += Number(db.prepare('UPDATE games SET art_avatar = NULL WHERE id = ?').run(g.id).changes);
      }
      return `${n} of ${SKY_HEADSHOTS.length} sky headshots; ${cleared} old headshots cleared${left.length ? `; left alone: ${left.join(', ')}` : ''}`;
    },
  },
  {
    // 6 Nov, round 2: the headshots the first pass missed (SKY_HEADSHOTS_2 above), where a game still has none
    id: '2026-11-06-sky-headshots-2',
    run(db) {
      const missing = SKY_HEADSHOTS_2.filter((a) => !file(`${a.slug}-sky.jpg`)).map((a) => a.slug);
      if (missing.length) throw new Error(`deploy/migrations/{${missing.join(',')}}-sky.jpg are not in this build`);
      let n = 0;
      const left = [];
      for (const a of SKY_HEADSHOTS_2) {
        const g = db.prepare('SELECT id, code, art_avatar FROM games WHERE id = ? AND slug = ?').get(a.id, a.slug);
        if (!g) { left.push(`${a.slug} (not here)`); continue; }
        if (createHash('sha256').update(String(g.code ?? '')).digest('hex').slice(0, 16) !== a.code) { left.push(`${a.slug} (its code changed)`); continue; }
        if (g.art_avatar) { left.push(`${a.slug} (has its own)`); continue; }
        n += Number(db.prepare('UPDATE games SET art_avatar = ? WHERE id = ? AND art_avatar IS NULL').run(file(`${a.slug}-sky.jpg`), g.id).changes);
      }
      return `${n} of ${SKY_HEADSHOTS_2.length} headshots${left.length ? `; left alone: ${left.join(', ')}` : ''}`;
    },
  },
  {
    // 7 Nov, the owner: Pickup Time, GameMog's first showcase story world (15 missions on Mog City's engine, the owner's
    // story), published PUBLIC at /g/pickup-time as a first-party world. Its record, deploy/migrations/pickup-time-story.json
    // (scripts/storykit-showcase.ts --export; `npm run check` holds it current), names the gated pack (a showcase,
    // gated { showcase: true }, which the store's open never passes, so the store draft is written here as
    // 2026-11-05-mog-city-own-story writes Mog City's), the game's meta and every file of the world by its SHA-256: the
    // nine hand-built bodies (the cast registry's GLBs in this build, public/storykit/cast/hand), its 910 voice clips
    // (deploy/migrations/pickup-time/voice) and the sealed world (deploy/migrations/pickup-time/world.json). A file
    // whose bytes are not the record's is refused and nothing is written. The files go into the Story Kit store beside
    // this database as a kept draft (never swept), served at /storykit/f/<sha256>.<ext> like every story world's; the
    // game gets its cover, key art and John's headshot (the homepage's Jump in). Once only: a showcase already there
    // (meta.storykit.packId) is left alone, so is another game at /g/pickup-time or with its id. It waits (unrecorded,
    // tried at the next boot) while the Story Kit is off on this server or the store has no room for it
    id: '2026-11-07-pickup-time',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('pickup-time-story.json'), worldBytes = file('pickup-time/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/pickup-time-story.json or pickup-time/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'pickup-time' || R.pack?.id !== 'pickup-time' || R.pack.storykit !== 2 || R.meta?.mode !== 'storykit' || R.meta.storykit?.showcase !== true || !Array.isArray(R.files)) throw new Error('pickup-time-story.json is not the Pickup Time showcase');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      const had = db.prepare("SELECT slug, hidden FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'pickup-time' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (had) return `already there: /g/${had.slug} (hidden ${had.hidden})`;
      if (db.prepare('SELECT 1 FROM games WHERE slug = ?').get(R.slug)) return `left alone: /g/${R.slug} is another game`;
      if (db.prepare('SELECT 1 FROM games WHERE id = ?').get(R.id)) return 'left alone: its id is taken';
      const cover = file('pickup-time-cover.jpg'), icon = file('pickup-time-icon.jpg'), wide = file('pickup-time-wide.jpg'), avatar = file('pickup-time-sky.jpg');
      if (!cover || !icon || !wide || !avatar) throw new Error('deploy/migrations/pickup-time-{cover,icon,wide,sky}.jpg are not in this build');

      // every file, read and checked against the record before anything is written
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('pickup-time/world.json is not the record\'s world');
      const SRC = /^(public\/storykit\/cast\/hand\/[a-z0-9-]+\.glb|deploy\/migrations\/pickup-time\/voice\/[0-9a-f]{8}-[0-9a-f]{8}\.ogg)$/;
      const blobs = new Map([[R.world.hash, { ext: 'json', bytes: worldBytes }]]);
      for (const f of R.files) {
        if (!['glb', 'voice'].includes(f.kind) || !SRC.test(String(f.src)) || !/^[0-9a-f]{64}$/.test(f.hash) || f.ext !== (f.kind === 'glb' ? 'glb' : 'ogg')) throw new Error(`pickup-time-story.json: a bad file (${f.kind} ${f.name})`);
        if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
        const b = readFileSync(f.src);
        if (sha(b) !== f.hash || b.length !== f.bytes) throw new Error(`${f.src} is not the file the world names (its SHA-256 differs)`);
        if (f.kind === 'glb' ? b.readUInt32LE(0) !== 0x46546c67 : b.subarray(0, 4).toString('latin1') !== 'OggS') throw new Error(`${f.src} is not a ${f.kind === 'glb' ? 'GLB' : 'Ogg file'}`);
        blobs.set(f.hash, { ext: f.ext, bytes: b });
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of worldBytes.toString('utf8').matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);

      // (a fresh disk's database may lack the columns the app adds at its first start: added here as lib/db.ts adds them)
      if (!columns(db, 'games').has('art_avatar')) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      const cols = columns(db, 'games');
      if (!cols.has('hidden')) throw new Error('the games table has no hidden column');
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const fresh = [...blobs].filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      const need = fresh.reduce((n, [, b]) => n + b.bytes.length, 0);
      if (s.used() + need > LIMITS.disk) throw new Error(`waiting: the Story Kit store has no room for Pickup Time (${need} bytes more than ${s.used()} used of ${LIMITS.disk})`);

      const storeId = randomUUID(), t = Date.now();
      for (const [h, b] of fresh) {
        const p = s.blobPath(h, b.ext);
        if (existsSync(p) && sha(readFileSync(p)) === h) continue;
        mkdirSync(dirname(p), { recursive: true });
        const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
        writeFileSync(tmp, b.bytes); renameSync(tmp, p);
      }
      s.db.exec('BEGIN');
      try {
        const blob = s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)');
        for (const [h, b] of blobs) blob.run(h, b.ext, b.bytes.length, t);
        s.db.prepare("INSERT INTO drafts (id, token_hash, pack, parent, state, created_at, touched_at) VALUES (?, ?, ?, NULL, 'draft', ?, ?)")
          .run(storeId, sha(randomBytes(24)), JSON.stringify(R.pack), t, t);
        const row = s.db.prepare('INSERT INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
        for (const f of R.files) row.run(storeId, f.kind, f.name, f.hash, f.ext, f.bytes, f.meta ? JSON.stringify(f.meta) : null, t);
        row.run(storeId, 'pack', 'world.json', R.world.hash, 'json', R.world.bytes, null, t);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        const meta = { ...R.meta, storykit: { ...R.meta.storykit, pack: storeId, world: R.world.hash } };
        const code = `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`;
        const g = { id: R.id, slug: R.slug, title: R.meta.title, tagline: R.meta.tagline, blurb: R.meta.blurb, difficulty: 'endless', spec: '{}',
          prompt: 'first-party world: pickup-time', featured: 0, created_at: t, format: 'world', code, meta: JSON.stringify(meta),
          cover, art_icon: icon, art_wide: wide, art_avatar: avatar, parent_id: null, root_id: null, generation: 0, mog_prompt: null, hidden: 0 };
        const keys = Object.keys(g).filter((k) => cols.has(k));
        db.prepare(`INSERT INTO games (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => g[k]));
        // kept with the game: sealed as the record's world, never swept
        if (!s.db.prepare("UPDATE drafts SET state = 'kept', world = ?, game_id = ? WHERE id = ?").run(R.world.hash, R.id, storeId).changes) throw new Error('the store could not keep the world');
        return `published /g/${R.slug} (store draft ${storeId}, world ${R.world.hash.slice(0, 12)}, ${R.files.length} files, ${need} bytes stored)`;
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes with it, and the blobs only it held)
        try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId)); } } catch { /* swept later */ }
        throw e;
      }
    },
  },
  {
    // 7 Nov, the owner: "change it to By GameMog". A first-party world read "By a GameMog creator" (Pickup Time, and every
    // world GameMog published by migration, whose creator column was empty). GameMog's own worlds are now by GameMog:
    // games.creator "GameMog" (lib/byline.ts; lib/names.ts reserves the name, so no creator can give it at publish). Each
    // is found by its slug and its first-party prompt (a migration's own, 'first-party world: ...'), and Mog City's own
    // story by its meta (storykit.own, written "Mog City"); a row whose creator is anything else is left alone, and a world
    // not in this database (Pickup Time before its migration runs) is by GameMog from its meta anyway (meta.storykit.showcase)
    id: '2026-11-07-by-gamemog',
    run(db) {
      if (!columns(db, 'games').has('creator')) return 'no creator column yet (the app adds it at its first start, and lib/byline.ts reads first-party worlds from their meta meanwhile)';
      const slugs = ['la-olympics-2028', 'tideline', 'velodrome-2028', 'road-race-2028', 'speed-skating-2030', 'great-wall-shinobi', 'las-vegas-night-gp',
        'zombie-beach', 'mog-derby', 'mogdune', 'zcity', 'ai-alps', 'meme-kart', 'meme-kart-original', 'aspen-gp', 'shootout', 'mogatron', 'artificial1',
        'invisible-world', 'mog-city', 'superintelligence-sprint', 'pickup-time'];
      const one = db.prepare("UPDATE games SET creator = 'GameMog' WHERE slug = ? AND prompt LIKE 'first-party world:%' AND creator IS NULL");
      const done = slugs.filter((slug) => one.run(slug).changes > 0);
      const own = db.prepare("UPDATE games SET creator = 'GameMog' WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.own') = 1 AND parent_id IS NULL AND (creator IS NULL OR creator = 'Mog City')").run().changes;
      return `${done.length} of ${slugs.length} first-party worlds by GameMog${done.length < slugs.length ? ` (left alone or not here: ${slugs.filter((x) => !done.includes(x)).join(', ')})` : ''}; Mog City's own story: ${own}`;
    },
  },
  {
    // 7 Nov, the owner: Pickup Time "needs a MUCH more compelling thumbnail with main characters, john & family in front
    // of the porsche" (the Vantor GT). New cover, key art and icon: the family with the car, rendered in the runtime
    // (deploy/migrations/pickup-time-*-2.jpg). Swapped only where the row still has the art its first migration wrote
    // (byte for byte), so art changed since by hand is left alone; the headshot (art_avatar) stays
    id: '2026-11-07-pickup-time-art',
    run(db) {
      const was = { cover: file('pickup-time-cover.jpg'), art_icon: file('pickup-time-icon.jpg'), art_wide: file('pickup-time-wide.jpg') };
      const now = { cover: file('pickup-time-cover-2.jpg'), art_icon: file('pickup-time-icon-2.jpg'), art_wide: file('pickup-time-wide-2.jpg') };
      if (Object.values(was).some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/pickup-time-{cover,icon,wide}{,-2}.jpg are not all in this build');
      const row = db.prepare("SELECT id, cover, art_icon, art_wide FROM games WHERE slug = 'pickup-time'").get();
      if (!row) throw new Error('waiting: /g/pickup-time is not in this database yet');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      const swap = Object.keys(now).filter((k) => same(row[k], was[k]));
      if (!swap.length) return 'left alone: Pickup Time\'s art was changed since its migration';
      db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
      return `Pickup Time's new art: ${swap.join(', ')}`;
    },
  },
  {
    // 7 Nov, the owner: the live test's two worlds (a Mog of Pickup Time and a Create, published from the test's own
    // browser under the creator name "Nov7 Live Test") read "By GameMog": "change it to By GameMog". Only those two rows,
    // and only while they still carry the test's name
    id: '2026-11-07-live-test-by-gamemog',
    run(db) {
      if (!columns(db, 'games').has('creator')) return 'no creator column yet';
      const one = db.prepare("UPDATE games SET creator = 'GameMog' WHERE slug = ? AND creator = 'Nov7 Live Test'");
      const done = ['silent-night-pickup', 'blackout-tow'].filter((slug) => one.run(slug).changes > 0);
      return `by GameMog: ${done.join(', ') || 'none (renamed already or not here)'}`;
    },
  },
  {
    // 7 Nov: Blackout Tow, the live test's Create, was published after 2026-11-07-live-test-by-gamemog had run; every
    // world still under the test's creator name reads "By GameMog" too (the owner: "change it to By GameMog")
    id: '2026-11-07-live-test-by-gamemog-2',
    run(db) {
      if (!columns(db, 'games').has('creator')) return 'no creator column yet';
      const n = db.prepare("UPDATE games SET creator = 'GameMog' WHERE creator = 'Nov7 Live Test'").run().changes;
      return `by GameMog: ${n} more`;
    },
  },
  {
    // 11 Nov: SF 2040, GameMog's second first-party story world (a horse-riding story in San Francisco after an impact,
    // six missions on Mog City's engine), published PUBLIC at /g/sf2040, by GameMog. Its record,
    // deploy/migrations/sf2040-story.json (scripts/storykit-sf2040.ts --export), names the sealed world
    // (deploy/migrations/sf2040/world.json: Mog City's own world for it, packs/sf2040.json on mogcity bcd35463, written
    // for Mog City directly, so there is no story-pack form to gate) by its SHA-256. Every file it names is one of Mog
    // City's own (assets/characters/sf2040/*.glb, its four bodies; assets/voice/sf2040/*.m4a, its 151 clips), which Mog
    // City loads from mc.gamemog.com itself: the store holds only the world. As Pickup Time's: the world is checked before
    // anything is written, then goes into the Story Kit store beside this database as a kept draft (never swept, its pack
    // the world itself), and the game gets its cover (the plain frame: ?plain, the dare card), key art (wide and square,
    // titled) and Cal's headshot (Jump in), creator GameMog. Once only: SF 2040 already there (meta.storykit.packId) is
    // left alone, so is another game at /g/sf2040 or with its id. It waits (unrecorded, tried at the next boot) while the
    // Story Kit is off on this server or the store has no room for it
    id: '2026-11-11-sf2040',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('sf2040-story.json'), worldBytes = file('sf2040/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/sf2040-story.json or sf2040/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'sf2040' || R.meta?.mode !== 'storykit' || R.meta.storykit?.packId !== 'sf2040' || R.meta.storykit.city !== 'sf' || R.meta.storykit.showcase !== true) throw new Error('sf2040-story.json is not SF 2040');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      const had = db.prepare("SELECT slug, hidden FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'sf2040' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (had) return `already there: /g/${had.slug} (hidden ${had.hidden})`;
      if (db.prepare('SELECT 1 FROM games WHERE slug = ?').get(R.slug)) return `left alone: /g/${R.slug} is another game`;
      if (db.prepare('SELECT 1 FROM games WHERE id = ?').get(R.id)) return 'left alone: its id is taken';
      const plain = file('sf2040/cover-plain.jpg'), wide = file('sf2040/cover-wide.jpg'), icon = file('sf2040/cover-square.jpg'), avatar = file('sf2040/headshot.jpg');
      if (!plain || !wide || !icon || !avatar) throw new Error('deploy/migrations/sf2040/{cover-plain,cover-wide,cover-square,headshot}.jpg are not in this build');
      for (const [n, b] of [['cover-plain', plain], ['cover-wide', wide], ['cover-square', icon], ['headshot', avatar]]) if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`deploy/migrations/sf2040/${n}.jpg is not a JPEG`);

      // the world, checked against the record before anything is written: SF 2040's runner world, every file it names
      // one of Mog City's own (an assets/ path, which Mog City loads from its own origin), none from this site's store
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('sf2040/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.storykit !== 1 || W.id !== 'sf2040' || W.city !== 'sf') throw new Error('sf2040/world.json is not SF 2040\'s runner world');
      if (text.includes('/storykit/f/')) throw new Error('sf2040/world.json names a file in the store, which this migration does not write');
      for (const [n, c] of Object.entries(W.cast ?? {})) if (c?.glb != null && !/^assets\/characters\/sf2040\/[a-z][a-z0-9-]{0,39}\.glb$/.test(String(c.glb))) throw new Error(`the world's ${n} is not one of Mog City's SF 2040 bodies`);
      for (const [k, c] of Object.entries(W.voice?.clips ?? {})) if (!/^[0-9a-f]{8}-[0-9a-f]{8}$/.test(k) || String(c?.url) !== `assets/voice/sf2040/${k}.m4a`) throw new Error(`the world's clip ${k} is not one of Mog City's SF 2040 clips`);

      // (a fresh disk's database may lack the columns the app adds at its first start: added here as lib/db.ts adds them)
      if (!columns(db, 'games').has('art_avatar')) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      if (!columns(db, 'games').has('creator')) db.exec('ALTER TABLE games ADD COLUMN creator TEXT');
      const cols = columns(db, 'games');
      if (!cols.has('hidden')) throw new Error('the games table has no hidden column');
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
      const fresh = !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(R.world.hash);
      const need = fresh ? worldBytes.length : 0;
      if (s.used() + need > LIMITS.disk) throw new Error(`waiting: the Story Kit store has no room for SF 2040 (${need} bytes more than ${s.used()} used of ${LIMITS.disk})`);

      const storeId = randomUUID(), t = Date.now();
      if (fresh) {
        const p = s.blobPath(R.world.hash, 'json');
        if (!(existsSync(p) && sha(readFileSync(p)) === R.world.hash)) {
          mkdirSync(dirname(p), { recursive: true });
          const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
          writeFileSync(tmp, worldBytes); renameSync(tmp, p);
        }
      }
      s.db.exec('BEGIN');
      try {
        s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(R.world.hash, 'json', worldBytes.length, t);
        s.db.prepare("INSERT INTO drafts (id, token_hash, pack, parent, state, created_at, touched_at) VALUES (?, ?, ?, NULL, 'draft', ?, ?)")
          .run(storeId, sha(randomBytes(24)), text, t, t);
        s.db.prepare("INSERT INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', 'world.json', ?, 'json', ?, NULL, 0, ?)")
          .run(storeId, R.world.hash, worldBytes.length, t);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        const meta = { ...R.meta, storykit: { ...R.meta.storykit, pack: storeId, world: R.world.hash } };
        // (the game's module names the world; it plays from meta.storykit.world, lib/storykit-publish.ts storyPlaySrc)
        const code = `GameMog.world({ storykit: ${JSON.stringify({ storykit: 1, id: 'sf2040', title: R.meta.title, city: 'sf', world: R.world.hash })} });\n`;
        const g = { id: R.id, slug: R.slug, title: R.meta.title, tagline: R.meta.tagline, blurb: R.meta.blurb, difficulty: 'endless', spec: '{}',
          prompt: 'first-party world: sf2040', featured: 0, created_at: t, format: 'world', code, meta: JSON.stringify(meta),
          cover: plain, art_icon: icon, art_wide: wide, art_avatar: avatar, parent_id: null, root_id: null, generation: 0, mog_prompt: null, hidden: 0, creator: 'GameMog' };
        const keys = Object.keys(g).filter((k) => cols.has(k));
        db.prepare(`INSERT INTO games (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => g[k]));
        // kept with the game: sealed as the record's world, never swept
        if (!s.db.prepare("UPDATE drafts SET state = 'kept', world = ?, game_id = ? WHERE id = ?").run(R.world.hash, R.id, storeId).changes) throw new Error('the store could not keep the world');
        return `published /g/${R.slug} (store draft ${storeId}, world ${R.world.hash.slice(0, 12)}, ${need} bytes stored; its bodies and clips are Mog City's own)`;
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes with it, and the world if only it held it)
        try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId)); } } catch { /* swept later */ }
        throw e;
      }
    },
  },
  {
    // 11 Nov, the owner ("yes refresh gamemog.com"): SF 2040 plays Mog City's world as it is now (mogcity cc88be61, the
    // feel pass: M2, M3 and M6 start without the ride between missions, wave sizes, tips). Its record,
    // deploy/migrations/sf2040-world-2.json (scripts/storykit-sf2040.ts --export <mogcity tree> --next 2), names the
    // world it replaces (from: what 2026-11-11-sf2040 sealed) and the new one (deploy/migrations/sf2040/world-2.json),
    // checked as that migration checks its world. The new world is sealed into the game's kept store draft as the patch
    // route seals one (world.json; the old one kept as a was-<sha256>.json row, never swept, so a page or a play still on
    // it loads and counts), the draft's pack becomes it, and the game's meta (storykit.world: what /g/sf2040 frames and
    // what a played mission counts against) and module name it. Only where the game still plays `from`: a world changed
    // since is left alone, as is a database without SF 2040 (it waits, unrecorded, for 2026-11-11-sf2040)
    id: '2026-11-11-sf2040-world-2',
    async: true,
    run: (db, path) => sf2040World(2, db, path),
  },
  {
    // 12 Nov, the owner ("refresh then polish"): SF 2040 plays Mog City's world as it is now (mogcity 506773f1: Pike in
    // person for M1's mercy beat, M1's ride home and M2's sneak tightened, WARDEN-7 a real boss). As
    // 2026-11-11-sf2040-world-2: deploy/migrations/sf2040-world-3.json (from: world-2's) and sf2040/world-3.json, sealed
    // in place of world-2's only while the game still plays it; world-2's and the first world stay served
    id: '2026-11-12-sf2040-world-3',
    async: true,
    run: (db, path) => sf2040World(3, db, path),
  },
  {
    // 12 Nov, the owner: SF 2040's cover again (the rider was lost against a red building). New cover (the plain frame),
    // key art and icon (deploy/migrations/sf2040/cover-{plain,wide,square}-2.jpg, scripts/storykit-sf2040.ts --art
    // --suffix -2), and Cal's headshot with his hairline fixed (headshot-2.jpg, Jump in). As
    // 2026-11-07-pickup-time-art: each swapped only where the row still has what 2026-11-11-sf2040 wrote (byte for
    // byte), so art changed since by hand is left alone
    id: '2026-11-12-sf2040-art-2',
    // (async only to run after 2026-11-11-sf2040, which is: on a fresh disk the row is there by the time this runs)
    async: true,
    async run(db) {
      const was = { cover: file('sf2040/cover-plain.jpg'), art_wide: file('sf2040/cover-wide.jpg'), art_icon: file('sf2040/cover-square.jpg'), art_avatar: file('sf2040/headshot.jpg') };
      const now = { cover: file('sf2040/cover-plain-2.jpg'), art_wide: file('sf2040/cover-wide-2.jpg'), art_icon: file('sf2040/cover-square-2.jpg'), art_avatar: file('sf2040/headshot-2.jpg') };
      if (Object.values(was).some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/sf2040/{cover-plain,cover-wide,cover-square,headshot}{,-2}.jpg are not all in this build');
      for (const [k, b] of Object.entries(now)) if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`the new ${k} is not a JPEG`);
      const row = db.prepare("SELECT id, cover, art_icon, art_wide, art_avatar FROM games WHERE slug = 'sf2040'").get();
      if (!row) throw new Error('waiting: /g/sf2040 is not in this database yet');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      if (Object.keys(now).every((k) => same(row[k], now[k]))) return 'already there: SF 2040 has its new art';
      const swap = Object.keys(now).filter((k) => same(row[k], was[k]));
      if (!swap.length) return 'left alone: SF 2040\'s art was changed since its migration';
      db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
      return `SF 2040's new art: ${swap.join(', ')}`;
    },
  },
  {
    // 12 Nov, the owner's review: the titled key art set SF 2040's wordmark and its SAN FRANCISCO plate over the Rex's
    // head, the art's hook. Titled again with the lockup in the top-left corner, over the dark sky (lib/story-art.ts
    // LockupPlace 'top-left'; scripts/storykit-sf2040.ts --art ... --suffix -3 --place top-left), the Rex, Cal and
    // Ranger clear: deploy/migrations/sf2040/cover-{wide,square}-3.jpg. As 2026-11-12-sf2040-art-2: each swapped only
    // where the row still has what that migration wrote; the plain cover and the headshot stay
    id: '2026-11-12-sf2040-art-3',
    async: true,
    async run(db) {
      const was = { art_wide: file('sf2040/cover-wide-2.jpg'), art_icon: file('sf2040/cover-square-2.jpg') };
      const now = { art_wide: file('sf2040/cover-wide-3.jpg'), art_icon: file('sf2040/cover-square-3.jpg') };
      if (Object.values(was).some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/sf2040/cover-{wide,square}-{2,3}.jpg are not all in this build');
      for (const [k, b] of Object.entries(now)) if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`the new ${k} is not a JPEG`);
      const row = db.prepare("SELECT id, art_icon, art_wide FROM games WHERE slug = 'sf2040'").get();
      if (!row) throw new Error('waiting: /g/sf2040 is not in this database yet');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      if (Object.keys(now).every((k) => same(row[k], now[k]))) return 'already there: SF 2040 has its corner-titled art';
      const swap = Object.keys(now).filter((k) => same(row[k], was[k]));
      if (!swap.length) return 'left alone: SF 2040\'s art is not the art 2026-11-12-sf2040-art-2 wrote';
      db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
      return `SF 2040's corner-titled art: ${swap.join(', ')}`;
    },
  },
  {
    // 12 Nov, the owner: a more prominent Rex face and giant ape. The art lane's final4 frames: the plain cover
    // (deploy/migrations/sf2040/cover-plain-4.jpg) and the key art and icon titled in the top-left corner, clear of the
    // Rex's head and Cal's bat (cover-{wide,square}-4.jpg; scripts/storykit-sf2040.ts --art ... --suffix -4 --place
    // top-left). Each swapped only where the row still has what an earlier SF 2040 art migration wrote (the plain cover
    // art-2's; the key art and icon art-3's, or art-2's should art-3 not have run); Cal's headshot stays
    id: '2026-11-12-sf2040-art-4',
    async: true,
    async run(db) {
      const was = { cover: [file('sf2040/cover-plain-2.jpg')], art_wide: [file('sf2040/cover-wide-3.jpg'), file('sf2040/cover-wide-2.jpg')], art_icon: [file('sf2040/cover-square-3.jpg'), file('sf2040/cover-square-2.jpg')] };
      const now = { cover: file('sf2040/cover-plain-4.jpg'), art_wide: file('sf2040/cover-wide-4.jpg'), art_icon: file('sf2040/cover-square-4.jpg') };
      if (Object.values(was).flat().some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/sf2040/cover-{plain,wide,square}-{2,3,4}.jpg are not all in this build');
      for (const [k, b] of Object.entries(now)) if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`the new ${k} is not a JPEG`);
      const row = db.prepare("SELECT id, cover, art_icon, art_wide FROM games WHERE slug = 'sf2040'").get();
      if (!row) throw new Error('waiting: /g/sf2040 is not in this database yet');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      if (Object.keys(now).every((k) => same(row[k], now[k]))) return 'already there: SF 2040 has its final4 art';
      const swap = Object.keys(now).filter((k) => was[k].some((b) => same(row[k], b)));
      if (!swap.length) return 'left alone: SF 2040\'s art is not what its art migrations wrote';
      db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
      return `SF 2040's final4 art: ${swap.join(', ')}`;
    },
  },
  {
    // 12 Nov, the owner: "go back to old cover immediately". The art art-4 replaced comes back: the plain cover art-2's
    // (cover-plain-2.jpg), the key art and icon art-3's (cover-{wide,square}-3.jpg). Only where the row still has what
    // art-4 wrote; Cal's headshot was never changed
    id: '2026-11-12-sf2040-art-5',
    async: true,
    async run(db) {
      const was = { cover: file('sf2040/cover-plain-4.jpg'), art_wide: file('sf2040/cover-wide-4.jpg'), art_icon: file('sf2040/cover-square-4.jpg') };
      const now = { cover: file('sf2040/cover-plain-2.jpg'), art_wide: file('sf2040/cover-wide-3.jpg'), art_icon: file('sf2040/cover-square-3.jpg') };
      if (Object.values(was).some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/sf2040/cover-{plain,wide,square}-{2,3,4}.jpg are not all in this build');
      const row = db.prepare("SELECT id, cover, art_icon, art_wide FROM games WHERE slug = 'sf2040'").get();
      if (!row) throw new Error('waiting: /g/sf2040 is not in this database yet');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      if (Object.keys(now).every((k) => same(row[k], now[k]))) return 'already there: SF 2040 has its art-3 cover back';
      const swap = Object.keys(now).filter((k) => same(row[k], was[k]));
      if (!swap.length) return 'left alone: SF 2040\'s art is not what 2026-11-12-sf2040-art-4 wrote';
      db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
      return `SF 2040's art-3 cover back: ${swap.join(', ')}`;
    },
  },  {
    // 12 Nov, the owner: "thumbnail should have SF 2040 in the center lettering like Velvet Run, it was before". The key
    // art and icon go back to art-2's, titled in the centre (cover-{wide,square}-2.jpg); only where the row still has
    // art-3's (what art-5 put back). The plain cover and Cal's headshot stay
    id: '2026-11-12-sf2040-art-6',
    async: true,
    async run(db) {
      const was = { art_wide: file('sf2040/cover-wide-3.jpg'), art_icon: file('sf2040/cover-square-3.jpg') };
      const now = { art_wide: file('sf2040/cover-wide-2.jpg'), art_icon: file('sf2040/cover-square-2.jpg') };
      if (Object.values(was).some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/sf2040/cover-{wide,square}-{2,3}.jpg are not all in this build');
      const row = db.prepare("SELECT id, art_icon, art_wide FROM games WHERE slug = 'sf2040'").get();
      if (!row) throw new Error('waiting: /g/sf2040 is not in this database yet');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      if (Object.keys(now).every((k) => same(row[k], now[k]))) return 'already there: SF 2040 is titled in the centre';
      const swap = Object.keys(now).filter((k) => same(row[k], was[k]));
      if (!swap.length) return 'left alone: SF 2040\'s art is not art-3\'s';
      db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
      return `SF 2040 titled in the centre again: ${swap.join(', ')}`;
    },
  },
  {
    // 12 Nov, the owner (refreshes approved): SF 2040 plays Mog City's world as it is now (mogcity 99337dce, the
    // playtest fixes: a fight on every long ride, a smooth LATER, wave arrows, Pike's mercy on Market St, 4 new lines).
    // As 2026-11-11-sf2040-world-2: deploy/migrations/sf2040-world-4.json (from: world-3's) and sf2040/world-4.json,
    // sealed in place of world-3's only while the game still plays it; every world it played before stays served
    id: '2026-11-12-sf2040-world-4',
    async: true,
    run: (db, path) => sf2040World(4, db, path),
  },
  {
    // 12 Nov, the owner ("nothing building, push it"): SF 2040 plays Mog City's world as it is now (mogcity 018eb316:
    // Ranger heard only as he sets off and pulls up, wood-fire crackle, Cal's hair, Hollis's beard, Old Silver's face,
    // fair bosses, fierce creatures, LATER follows Cal). As world-4: sealed in place of world-4's only while it plays it
    id: '2026-11-12-sf2040-world-5',
    async: true,
    run: (db, path) => sf2040World(5, db, path),
  },
  {
    // 16 Nov (friends' QA on many machines): how each machine runs the game, lib/perf.ts (POST /api/perf, the admin
    // screen's Machines tab). The same tables the module makes for itself (CREATE ... IF NOT EXISTS, so harmless twice):
    // a load per page load, its frame-time windows and its quality steps. No IP address, no account, no full user-agent
    id: '2026-11-16-perf-tables',
    run(db) {
      db.exec(PERF_DDL);
      return 'perf_loads, perf_frames, perf_events';
    },
  },
  {
    // 16 Nov, the owner: the title of /g/the-long-way-home "to two words, because it blocks the nice red car right now"
    // (Mog City's lockup stacked THE / LONG WAY / HOME down over the car). Its title becomes "Long Way" (the slug stays,
    // so links keep working; the sealed story's own title in the game is left as it is), and its key art goes back to the
    // plain frame so the cover route titles it again, once, in the lockup (lib/storykit-publish.ts titleStoryArt: it
    // titles only while art_wide is the cover): art_wide the plain cover, art_icon the plain square the publish titled
    // (the store draft's key-square, as the report's titling reads it), or none should the store not have it (then the
    // square is cut from the cover, as lib/story-art.ts storyKeyArt does), never the titled icon (it would be titled
    // twice). Only while the game still carries its old title; anything else is left alone
    id: '2026-11-16-long-way-home-title',
    run(db, path) {
      const row = db.prepare("SELECT id, title, meta, cover FROM games WHERE slug = 'the-long-way-home'").get();
      if (!row) return 'left alone: /g/the-long-way-home is not in this database';
      if (row.title !== 'The Long Way Home') return `left alone: /g/the-long-way-home is titled ${JSON.stringify(row.title)}`;
      if (!row.cover) {
        db.prepare("UPDATE games SET title = 'Long Way' WHERE id = ?").run(row.id);
        return 'titled Long Way; no plain frame, so its art is left as it is';
      }
      const square = storyPlainSquare(row.meta, path);
      db.prepare("UPDATE games SET title = 'Long Way', art_wide = cover, art_icon = ? WHERE id = ?").run(square, row.id);
      return `titled Long Way; key art back to the plain frame (square: ${square ? 'the store\'s key-square' : 'cut from the cover'}), titled again at its next cover request`;
    },
  },
  {
    // 16 Nov: Colter Land (the owner's hometown story world) read "Created by Claude": the publish's name field took the
    // builder's name. A model or its maker is never named to a player (lib/names.ts cleanName now refuses it at publish,
    // lib/byline.ts hides one stored before). Colter Land is the owner's, published as the site: "By GameMog", as the
    // owner had the live test's worlds (2026-11-07-live-test-by-gamemog). Any other row carrying exactly such a name has
    // it cleared ("By a GameMog creator"); a row named anything else is left alone
    id: '2026-11-16-no-model-creator',
    run(db) {
      if (!columns(db, 'games').has('creator')) return 'no creator column yet';
      const MODEL = ['claude', 'claude ai', 'anthropic', 'opus', 'sonnet', 'haiku', 'chatgpt', 'openai', 'gpt', 'gemini', 'copilot', 'ai', 'llm'];
      const inList = `lower(trim(creator)) IN (${MODEL.map(() => '?').join(', ')})`;
      const colter = db.prepare(`UPDATE games SET creator = 'GameMog' WHERE slug = 'colter-land' AND parent_id IS NULL AND ${inList}`).run(...MODEL).changes;
      const other = db.prepare(`UPDATE games SET creator = NULL WHERE ${inList}`).run(...MODEL).changes;
      return `Colter Land by GameMog: ${colter}; other model-named creators cleared: ${other}`;
    },
  },  {
    // 18 Nov: Colter Land's finale patch re-forged the cast in western wear (Jack in a cowboy hat), but the patch route
    // stores no art, so Jump In still showed Jack's old capped headshot. The new one is shot from the new body with the
    // platform's own portrait camera, on light blue. Only the old portrait is replaced; anything else is left alone
    id: '2026-11-18-colter-land-avatar',
    run(db) {
      const img = file('colter-land-avatar.jpg');
      if (!img) throw new Error('deploy/migrations/colter-land-avatar.jpg is not in this build');
      const sha = (b) => (b ? createHash('sha256').update(Buffer.from(b)).digest('hex').slice(0, 16) : null);
      const g = db.prepare("SELECT id, art_avatar FROM games WHERE slug = 'colter-land' AND parent_id IS NULL").get();
      if (!g) return 'no Colter Land';
      if (sha(g.art_avatar) !== 'c9cc56c00fbd79b0') return 'Colter Land avatar is not the old capped portrait: left alone';
      return `Colter Land avatar: ${db.prepare('UPDATE games SET art_avatar = ? WHERE id = ?').run(img, g.id).changes}`;
    },
  },
  {
    // 18 Nov, the owner: Jensen Heist, GameMog's second showcase story world and the first in a hometown (San Jose,
    // us-0668000, on Mog City's engine; every conversation a video call). Published as Pickup Time is
    // (2026-11-07-pickup-time): its record, deploy/migrations/jensen-heist-story.json (scripts/storykit-showcase-jensen.ts
    // --export; `npm run check` holds it current once written), names the gated pack, the game's meta and every file by
    // its SHA-256: the hand-built bodies (public/storykit/cast/hand/jh-*.glb), the voice clips
    // (deploy/migrations/jensen-heist/voice) and the sealed world. It WAITS (unrecorded, tried at the next boot) until the
    // record is in the build: the bodies and the voices are their own tracks, and the town is built first (an owner
    // session's POST /api/towns for us-0668000; the pack pins that build). Published HIDDEN: a parody of a real public
    // figure goes to friends' QA first, and the owner shows it (PLAN.md step 10). Once only, as Pickup Time's
    id: '2026-11-18-jensen-heist',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('waiting: deploy/migrations/jensen-heist-story.json and jensen-heist/world.json are not in this build yet (bodies and voices)');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.pack.storykit !== 2 || R.pack.base?.city !== 'hometown' || R.meta?.mode !== 'storykit' || R.meta.storykit?.showcase !== true || !Array.isArray(R.files)) throw new Error('jensen-heist-story.json is not the Jensen Heist showcase');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      const had = db.prepare("SELECT slug, hidden FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (had) return `already there: /g/${had.slug} (hidden ${had.hidden})`;
      if (db.prepare('SELECT 1 FROM games WHERE slug = ?').get(R.slug)) return `left alone: /g/${R.slug} is another game`;
      if (db.prepare('SELECT 1 FROM games WHERE id = ?').get(R.id)) return 'left alone: its id is taken';
      const cover = file('jensen-heist-cover.jpg'), icon = file('jensen-heist-icon.jpg'), wide = file('jensen-heist-wide.jpg'), avatar = file('jensen-heist-sky.jpg');
      if (!cover || !icon || !wide || !avatar) throw new Error('waiting: deploy/migrations/jensen-heist-{cover,icon,wide,sky}.jpg are not in this build yet');

      // every file, read and checked against the record before anything is written
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const SRC = /^(public\/storykit\/cast\/hand\/jh-[a-z0-9-]+\.glb|deploy\/migrations\/jensen-heist\/voice\/[0-9a-f]{8}-[0-9a-f]{8}\.ogg)$/;
      const blobs = new Map([[R.world.hash, { ext: 'json', bytes: worldBytes }]]);
      for (const f of R.files) {
        if (!['glb', 'voice'].includes(f.kind) || !SRC.test(String(f.src)) || !/^[0-9a-f]{64}$/.test(f.hash) || f.ext !== (f.kind === 'glb' ? 'glb' : 'ogg')) throw new Error(`jensen-heist-story.json: a bad file (${f.kind} ${f.name})`);
        if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
        const b = readFileSync(f.src);
        if (sha(b) !== f.hash || b.length !== f.bytes) throw new Error(`${f.src} is not the file the world names (its SHA-256 differs)`);
        if (f.kind === 'glb' ? b.readUInt32LE(0) !== 0x46546c67 : b.subarray(0, 4).toString('latin1') !== 'OggS') throw new Error(`${f.src} is not a ${f.kind === 'glb' ? 'GLB' : 'Ogg file'}`);
        blobs.set(f.hash, { ext: f.ext, bytes: b });
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of worldBytes.toString('utf8').matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);

      if (!columns(db, 'games').has('art_avatar')) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      const cols = columns(db, 'games');
      if (!cols.has('hidden')) throw new Error('the games table has no hidden column');
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const fresh = [...blobs].filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      const need = fresh.reduce((n, [, b]) => n + b.bytes.length, 0);
      if (s.used() + need > LIMITS.disk) throw new Error(`waiting: the Story Kit store has no room for Jensen Heist (${need} bytes more than ${s.used()} used of ${LIMITS.disk})`);

      const storeId = randomUUID(), t = Date.now();
      for (const [h, b] of fresh) {
        const p = s.blobPath(h, b.ext);
        if (existsSync(p) && sha(readFileSync(p)) === h) continue;
        mkdirSync(dirname(p), { recursive: true });
        const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
        writeFileSync(tmp, b.bytes); renameSync(tmp, p);
      }
      s.db.exec('BEGIN');
      try {
        const blob = s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)');
        for (const [h, b] of blobs) blob.run(h, b.ext, b.bytes.length, t);
        s.db.prepare("INSERT INTO drafts (id, token_hash, pack, parent, state, created_at, touched_at) VALUES (?, ?, ?, NULL, 'draft', ?, ?)")
          .run(storeId, sha(randomBytes(24)), JSON.stringify(R.pack), t, t);
        const row = s.db.prepare('INSERT INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
        for (const f of R.files) row.run(storeId, f.kind, f.name, f.hash, f.ext, f.bytes, f.meta ? JSON.stringify(f.meta) : null, t);
        row.run(storeId, 'pack', 'world.json', R.world.hash, 'json', R.world.bytes, null, t);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        const meta = { ...R.meta, storykit: { ...R.meta.storykit, pack: storeId, world: R.world.hash } };
        const code = `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`;
        const g = { id: R.id, slug: R.slug, title: R.meta.title, tagline: R.meta.tagline, blurb: R.meta.blurb, difficulty: 'endless', spec: '{}',
          prompt: 'first-party world: jensen-heist', featured: 0, created_at: t, format: 'world', code, meta: JSON.stringify(meta),
          cover, art_icon: icon, art_wide: wide, art_avatar: avatar, parent_id: null, root_id: null, generation: 0, mog_prompt: null, hidden: 1 };
        const keys = Object.keys(g).filter((k) => cols.has(k));
        db.prepare(`INSERT INTO games (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => g[k]));
        if (!s.db.prepare("UPDATE drafts SET state = 'kept', world = ?, game_id = ? WHERE id = ?").run(R.world.hash, R.id, storeId).changes) throw new Error('the store could not keep the world');
        return `published /g/${R.slug} HIDDEN (store draft ${storeId}, world ${R.world.hash.slice(0, 12)}, ${R.files.length} files, ${need} bytes stored)`;
      } catch (e) {
        try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId)); } } catch { /* swept later */ }
        throw e;
      }
    },
  },
  {
    // 21 Nov, the owner: Jensen Heist's title treatment, styled like /g/oaktown. Its title "Jensen Heist" (was "Jensen
    // Heist: San Jose"), the line under it (the pack's kicker) "SAN JOSE, CA" (was "TEN HOURS TO SHOWTIME"), its tagline
    // "San Jose, CA. One chip. One jacket."; the slug, every spoken line (and so every clip), the Showtime act and the
    // headshot stay. Its record (deploy/migrations/jensen-heist-story.json and jensen-heist/world.json, re-exported from
    // storykit/showcase/jensen-heist/gen.mjs) differs from what 2026-11-18-jensen-heist sealed only there: the world's
    // three top-level fields, so the world it replaces is the record's world with the old three put back, and must hash to
    // JH_TITLE_FROM (what that migration sealed on gamemog.com). As 2026-11-11-sf2040-world-2, the new world is sealed
    // into the game's kept store draft in place (the old one kept as a was-<sha256>.json row, still served), the draft's
    // pack becomes the record's, and the game's title, tagline, meta and module name them. The cover (the same frame,
    // now titled: JENSEN HEIST, a gold rule, a SAN JOSE, CA plate) and the key art (its plate SAN JOSE, CA) are
    // deploy/migrations/jensen-heist-{cover,wide}-2.jpg, each swapped only where the row still has what
    // 2026-11-18-jensen-heist wrote, byte for byte; the icon and the headshot stay. Only the game whose meta names the
    // jensen-heist showcase pack; hidden or shown as it is. On a fresh disk 2026-11-18 already seals the new world, so
    // only the art is swapped; it waits (unrecorded) while the Story Kit is off or the game is not there yet
    id: '2026-11-21-jensen-heist-title',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/jensen-heist-story.json or jensen-heist/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.meta?.storykit?.showcase !== true || R.pack.title !== R.meta.title || !JH_TITLES.includes(R.meta.title) || R.pack.kicker !== JH_TITLE.kicker || R.meta.tagline !== JH_TITLE.tagline) throw new Error('jensen-heist-story.json is not the retitled Jensen Heist');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.id !== 'jensen-heist' || W.title !== R.pack.title || W.kicker !== R.pack.kicker || W.tagline !== R.pack.tagline) throw new Error('jensen-heist/world.json is not the retitled runner world');
      const oldText = jhTitledWorld(text, JH_TITLE_WAS);
      // (a later record, the polish batch's (2026-11-21-jensen-heist-polish1, after this): its world is more than the
      // title, so it is never sealed here; on a fresh disk 2026-11-18 sealed it and only the words and the art are left)
      const retitle = sha(oldText) === JH_TITLE_FROM;
      if (!retitle && !JH_LATER.includes(R.world.hash)) throw new Error('the record\'s world is not 2026-11-18-jensen-heist\'s retitled (more than the title changed)');
      const art = { cover: [file('jensen-heist-cover.jpg'), file('jensen-heist-cover-2.jpg')], art_wide: [file('jensen-heist-wide.jpg'), file('jensen-heist-wide-2.jpg')] };
      for (const [k, [was, now]] of Object.entries(art)) {
        if (!was || !now) throw new Error('deploy/migrations/jensen-heist-{cover,wide}{,-2}.jpg are not all in this build');
        if (sha(was) !== JH_TITLE_ART[k]) throw new Error(`deploy/migrations/${k === 'cover' ? 'jensen-heist-cover' : 'jensen-heist-wide'}.jpg is not what 2026-11-18-jensen-heist wrote`);
        if (!(now[0] === 0xff && now[1] === 0xd8 && now[2] === 0xff)) throw new Error(`the new ${k} is not a JPEG`);
      }

      const g = db.prepare("SELECT id, slug, title, tagline, code, meta, cover, art_wide FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!g) throw new Error('waiting: Jensen Heist is not in this database yet (2026-11-18-jensen-heist)');
      if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
      const meta = JSON.parse(g.meta ?? '{}'), done = [];
      if (meta.storykit.world !== R.world.hash) {
        if (meta.storykit.world !== JH_TITLE_FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit.world).slice(0, 12)}, not ${JH_TITLE_FROM.slice(0, 12)}`;
        if (!retitle) return `left alone: /g/${g.slug} plays ${JH_TITLE_FROM.slice(0, 12)}, and the record's world is a later one than the retitle`;
        const { StoryStore, LIMITS } = await storykit();
        const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
        const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
        if (!d) throw new Error('Jensen Heist\'s kept store draft is not in the store');
        if (d.world !== JH_TITLE_FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${JH_TITLE_FROM.slice(0, 12)}`;
        // every body and clip the world names is the draft's already (no line changed), checked by its SHA-256
        const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
        for (const f of R.files) if (!has.get(d.id, f.hash, f.name)) throw new Error(`the store draft does not hold ${f.name} (${f.hash.slice(0, 12)}): more than the title changed`);
        const named = new Set(R.files.map((f) => f.hash));
        for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
        if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
        const fresh = !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(R.world.hash);
        if (fresh && s.used() + worldBytes.length > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Jensen Heist\'s retitled world');
        if (fresh) {
          const p = s.blobPath(R.world.hash, 'json');
          if (!(existsSync(p) && sha(readFileSync(p)) === R.world.hash)) {
            mkdirSync(dirname(p), { recursive: true });
            const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
            writeFileSync(tmp, worldBytes); renameSync(tmp, p);
          }
        }
        const t = Date.now(), old = s.db.prepare("SELECT pack FROM drafts WHERE id = ?").get(d.id).pack;
        const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(JH_TITLE_FROM)?.bytes ?? Buffer.byteLength(oldText);
        s.db.exec('BEGIN');
        try {
          s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(R.world.hash, 'json', worldBytes.length, t);
          const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
          row.run(d.id, `was-${JH_TITLE_FROM}.json`, JH_TITLE_FROM, oldBytes, t);
          row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
          s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
          s.db.exec('COMMIT');
        } catch (e) { s.db.exec('ROLLBACK'); throw e; }
        try {
          // (only the words and the world: the record's meta differs from 2026-11-18's in its title and tagline alone)
          const next = { ...meta, title: R.meta.title, tagline: R.meta.tagline, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
          const r = db.prepare('UPDATE games SET title = ?, tagline = ?, meta = ?, code = ? WHERE id = ?')
            .run(R.meta.title, R.meta.tagline, JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
          if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
        } catch (e) {
          // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
          try {
            s.db.exec('BEGIN');
            s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(JH_TITLE_FROM, oldBytes, d.id);
            s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${JH_TITLE_FROM}.json`);
            s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, JH_TITLE_FROM, d.id);
            s.db.exec('COMMIT');
          } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
          throw e;
        }
        done.push(`plays ${R.world.hash.slice(0, 12)} (was ${JH_TITLE_FROM.slice(0, 12)}, kept) in store draft ${d.id}, titled ${JSON.stringify(R.meta.title)}`);
      } else if (g.title !== R.meta.title || g.tagline !== R.meta.tagline || meta.title !== R.meta.title || meta.tagline !== R.meta.tagline) {
        // (the new world already, as 2026-11-18 seals it on a fresh disk: the row's words brought to the record's)
        db.prepare('UPDATE games SET title = ?, tagline = ?, meta = ? WHERE id = ?').run(R.meta.title, R.meta.tagline, JSON.stringify({ ...meta, title: R.meta.title, tagline: R.meta.tagline }), g.id);
        done.push(`titled ${JSON.stringify(R.meta.title)}`);
      }
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      const swap = Object.keys(art).filter((k) => same(g[k], art[k][0]));
      if (swap.length) db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => art[k][1]), g.id);
      const kept = Object.keys(art).filter((k) => !swap.includes(k) && !same(g[k], art[k][1]));
      if (swap.length) done.push(`new ${swap.join(', ')}`);
      if (kept.length) done.push(`left alone: its ${kept.join(', ')} (changed since 2026-11-18-jensen-heist)`);
      return done.length ? `/g/${g.slug} (hidden as it was): ${done.join('; ')}` : `already there: /g/${g.slug} is titled ${JSON.stringify(R.meta.title)}`;
    },
  },
  {
    // 21 Nov: Jensen Heist's first polish batch (storykit/showcase/jensen-heist POLISH-LIST A5, B3, B4): TP-6's board
    // meeting on the downtown plaza's lawn (it was on S Market St), its chase with four cars, the first 55 m back, and
    // three texts through ST-8's quiet back lot; and (A2, A3) two re-forged bodies, Director Grey's (no spikes off his
    // V) and Intern Two's (no trough under her collar, her top button seated): JH_POLISH1_BODIES, each swapped in the kept
    // draft only where it still holds the body 2026-11-18 stored, the old one kept as a was-<sha256>.glb row (still
    // served, so the old world still plays). No spoken line, speaker or clip changed: every other body and every clip
    // is the draft's already, and the world differs from the retitle's (JH_POLISH1_FROM, what
    // 2026-11-21-jensen-heist-title sealed on gamemog.com) in its steps and those two bodies' addresses. As the retitle, the new world is sealed into the game's kept store draft
    // in place (the old one kept as a was-<sha256>.json row, still served), the draft's pack becomes the record's, and the
    // game's meta and module name them; its title, words, art and hidden stay. Only the game whose meta names the
    // jensen-heist showcase pack, and only while it plays JH_POLISH1_FROM; on a fresh disk 2026-11-18 already seals the
    // record's world (already there). It waits (unrecorded) while the Story Kit is off or the game is not there yet
    id: '2026-11-21-jensen-heist-polish1',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/jensen-heist-story.json or jensen-heist/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.meta?.storykit?.showcase !== true || !JH_TITLES.includes(R.meta.title) || R.pack.kicker !== JH_TITLE.kicker || R.meta.tagline !== JH_TITLE.tagline) throw new Error('jensen-heist-story.json is not the titled Jensen Heist');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.id !== 'jensen-heist' || W.title !== R.pack.title || W.kicker !== R.pack.kicker || W.tagline !== R.pack.tagline) throw new Error('jensen-heist/world.json is not the titled runner world');

      const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!g) throw new Error('waiting: Jensen Heist is not in this database yet (2026-11-18-jensen-heist)');
      if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
      const meta = JSON.parse(g.meta ?? '{}');
      if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
      if (meta.storykit?.world !== JH_POLISH1_FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${JH_POLISH1_FROM.slice(0, 12)}`;
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
      if (!d) throw new Error('Jensen Heist\'s kept store draft is not in the store');
      if (d.world !== JH_POLISH1_FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${JH_POLISH1_FROM.slice(0, 12)}`;
      // (every clip and every other body the world names is the draft's already: no line changed, checked by its
      // SHA-256; a re-forged body (JH_POLISH1_BODIES) is read from this build and checked before anything is written)
      const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
      const bodies = [];
      for (const f of R.files) {
        if (has.get(d.id, f.hash, f.name)) continue;
        const B = JH_POLISH1_BODIES[f.name];
        if (f.kind !== 'glb' || !B || B.to !== f.hash || f.ext !== 'glb' || f.src !== `public/storykit/cast/hand/jh-${f.name}.glb`) throw new Error(`the store draft does not hold ${f.name} (${f.hash.slice(0, 12)}): a clip or another body changed`);
        const cur = s.db.prepare("SELECT hash, bytes FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(d.id, f.name);
        if (cur?.hash !== B.from) return `left alone: the store draft's ${f.name} is ${String(cur?.hash).slice(0, 12)}, not ${B.from.slice(0, 12)}`;
        if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
        const b = readFileSync(f.src);
        if (sha(b) !== f.hash || b.length !== f.bytes || b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${f.src} is not the body the world names`);
        if (b.length > LIMITS.glb.each) throw new Error(`${f.src} is ${b.length} bytes, over a body's ${LIMITS.glb.each}`);
        bodies.push({ name: f.name, hash: f.hash, bytes: b, was: cur });
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
      if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
      const blobs = [[R.world.hash, 'json', worldBytes], ...bodies.map((b) => [b.hash, 'glb', b.bytes])], fresh = blobs.filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      if (s.used() + fresh.reduce((n, [, , b]) => n + b.length, 0) > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Jensen Heist\'s polished world');
      for (const [h, ext, b] of fresh) {
        const p = s.blobPath(h, ext);
        if (!(existsSync(p) && sha(readFileSync(p)) === h)) {
          mkdirSync(dirname(p), { recursive: true });
          const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
          writeFileSync(tmp, b); renameSync(tmp, p);
        }
      }
      const t = Date.now(), old = d.pack;
      const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(JH_POLISH1_FROM)?.bytes ?? 0;
      s.db.exec('BEGIN');
      try {
        for (const [h, ext, b] of blobs) s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(h, ext, b.length, t);
        const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
        row.run(d.id, `was-${JH_POLISH1_FROM}.json`, JH_POLISH1_FROM, oldBytes, t);
        row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
        // (a re-forged body: the draft's body by that name, the old one kept as a was- row, as StoryStore.patch keeps one)
        for (const b of bodies) {
          s.db.prepare("UPDATE files SET hash = ?, bytes = ?, at = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.hash, b.bytes.length, t, d.id, b.name);
          s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'glb', ?, NULL, 0, ?)").run(d.id, `was-${b.was.hash}.glb`, b.was.hash, b.was.bytes, t);
        }
        s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        // (only the world and the module: the record's meta is the retitle's, the row's words and art stay)
        const next = { ...meta, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
        // (`text`: the game's own words, tagline and blurb, are the record's too, in the columns and in the meta that mirrors them)
    if (text) Object.assign(next, { tagline: R.meta.tagline, blurb: R.meta.blurb });
    const r = text ? db.prepare('UPDATE games SET meta = ?, code = ?, tagline = ?, blurb = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, R.meta.tagline, R.meta.blurb, g.id)
      : db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
        if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
        try {
          s.db.exec('BEGIN');
          s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(JH_POLISH1_FROM, oldBytes, d.id);
          s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${JH_POLISH1_FROM}.json`);
          for (const b of bodies) {
            s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.was.hash, b.was.bytes, d.id, b.name);
            s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${b.was.hash}.glb`);
          }
          s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, JH_POLISH1_FROM, d.id);
          s.db.exec('COMMIT');
        } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
        throw e;
      }
      return `/g/${g.slug} (hidden as it was): plays ${R.world.hash.slice(0, 12)} (was ${JH_POLISH1_FROM.slice(0, 12)}, kept) in store draft ${d.id}${bodies.length ? `; new bodies ${bodies.map((b) => b.name).join(', ')} (the old ones kept)` : ''}`;
    },
  },
  {
    // 21 Nov: Jensen Heist's second polish batch (storykit/showcase/jensen-heist POLISH-LIST A1): Mr. Board's re-forged
    // body (the suit without folds or see-through holes, a flat front, the belly held over the hips, the beard moved
    // whole; scripts/handbuilt/board/build.mjs with castpass9.mjs): JH_POLISH2_BODIES, swapped in the kept draft only
    // where it still holds the body 2026-11-18 stored, the old one kept as a was-<sha256>.glb row (still served, so the
    // old world still plays). No spoken line, speaker, clip or step changed: every other body and every clip is the
    // draft's already, and the world differs from the polish batch's (JH_POLISH2_FROM, what
    // 2026-11-21-jensen-heist-polish1 sealed on gamemog.com) only in that body's address. As polish1, the new world is
    // sealed into the game's kept store draft in place (the old one kept as a was-<sha256>.json row, still served), the
    // draft's pack becomes the record's, and the game's meta and module name them; its title, words, art and hidden stay.
    // Only the game whose meta names the jensen-heist showcase pack, and only while it plays JH_POLISH2_FROM; on a fresh
    // disk 2026-11-18 already seals the record's world (already there). It waits (unrecorded) while the Story Kit is off
    // or the game is not there yet
    id: '2026-11-21-jensen-heist-polish2',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/jensen-heist-story.json or jensen-heist/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.meta?.storykit?.showcase !== true || !JH_TITLES.includes(R.meta.title) || R.pack.kicker !== JH_TITLE.kicker || R.meta.tagline !== JH_TITLE.tagline) throw new Error('jensen-heist-story.json is not the titled Jensen Heist');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.id !== 'jensen-heist' || W.title !== R.pack.title || W.kicker !== R.pack.kicker || W.tagline !== R.pack.tagline) throw new Error('jensen-heist/world.json is not the titled runner world');

      const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!g) throw new Error('waiting: Jensen Heist is not in this database yet (2026-11-18-jensen-heist)');
      if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
      const meta = JSON.parse(g.meta ?? '{}');
      if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
      if (meta.storykit?.world !== JH_POLISH2_FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${JH_POLISH2_FROM.slice(0, 12)}`;
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
      if (!d) throw new Error('Jensen Heist\'s kept store draft is not in the store');
      if (d.world !== JH_POLISH2_FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${JH_POLISH2_FROM.slice(0, 12)}`;
      // (every clip and every other body the world names is the draft's already: no line changed, checked by its
      // SHA-256; a re-forged body (JH_POLISH2_BODIES) is read from this build and checked before anything is written)
      const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
      const bodies = [];
      for (const f of R.files) {
        if (has.get(d.id, f.hash, f.name)) continue;
        const B = JH_POLISH2_BODIES[f.name];
        if (f.kind !== 'glb' || !B || B.to !== f.hash || f.ext !== 'glb' || f.src !== `public/storykit/cast/hand/jh-${f.name}.glb`) throw new Error(`the store draft does not hold ${f.name} (${f.hash.slice(0, 12)}): a clip or another body changed`);
        const cur = s.db.prepare("SELECT hash, bytes FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(d.id, f.name);
        if (cur?.hash !== B.from) return `left alone: the store draft's ${f.name} is ${String(cur?.hash).slice(0, 12)}, not ${B.from.slice(0, 12)}`;
        if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
        const b = readFileSync(f.src);
        if (sha(b) !== f.hash || b.length !== f.bytes || b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${f.src} is not the body the world names`);
        if (b.length > LIMITS.glb.each) throw new Error(`${f.src} is ${b.length} bytes, over a body's ${LIMITS.glb.each}`);
        bodies.push({ name: f.name, hash: f.hash, bytes: b, was: cur });
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
      if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
      const blobs = [[R.world.hash, 'json', worldBytes], ...bodies.map((b) => [b.hash, 'glb', b.bytes])], fresh = blobs.filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      if (s.used() + fresh.reduce((n, [, , b]) => n + b.length, 0) > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Jensen Heist\'s polished world');
      for (const [h, ext, b] of fresh) {
        const p = s.blobPath(h, ext);
        if (!(existsSync(p) && sha(readFileSync(p)) === h)) {
          mkdirSync(dirname(p), { recursive: true });
          const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
          writeFileSync(tmp, b); renameSync(tmp, p);
        }
      }
      const t = Date.now(), old = d.pack;
      const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(JH_POLISH2_FROM)?.bytes ?? 0;
      s.db.exec('BEGIN');
      try {
        for (const [h, ext, b] of blobs) s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(h, ext, b.length, t);
        const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
        row.run(d.id, `was-${JH_POLISH2_FROM}.json`, JH_POLISH2_FROM, oldBytes, t);
        row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
        // (a re-forged body: the draft's body by that name, the old one kept as a was- row, as StoryStore.patch keeps one)
        for (const b of bodies) {
          s.db.prepare("UPDATE files SET hash = ?, bytes = ?, at = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.hash, b.bytes.length, t, d.id, b.name);
          s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'glb', ?, NULL, 0, ?)").run(d.id, `was-${b.was.hash}.glb`, b.was.hash, b.was.bytes, t);
        }
        s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        // (only the world and the module: the record's meta is the retitle's, the row's words and art stay)
        const next = { ...meta, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
        const r = db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
        if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
        try {
          s.db.exec('BEGIN');
          s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(JH_POLISH2_FROM, oldBytes, d.id);
          s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${JH_POLISH2_FROM}.json`);
          for (const b of bodies) {
            s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.was.hash, b.was.bytes, d.id, b.name);
            s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${b.was.hash}.glb`);
          }
          s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, JH_POLISH2_FROM, d.id);
          s.db.exec('COMMIT');
        } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
        throw e;
      }
      return `/g/${g.slug} (hidden as it was): plays ${R.world.hash.slice(0, 12)} (was ${JH_POLISH2_FROM.slice(0, 12)}, kept) in store draft ${d.id}${bodies.length ? `; new bodies ${bodies.map((b) => b.name).join(', ')} (the old ones kept)` : ''}`;
    },
  },
  {
    // 21 Nov evening: Jensen Heist's third polish batch (POLISH-LIST, "keep going"), one migration for the whole batch:
    // the world gains its end credits (credits: the approved parody line and the assets' credits; Mog City rolls the
    // cast as credited (credits.cast), the voices as the voice record credits them (credits.voices), San Jose's map data and
    // Ockams Inc. round them), a ring that runs out answered (calls.ringOut) and each mission its medals (gold, silver
    // and bronze by time and damage, on the MISSION PASSED card, kept on the player's device), and any re-forged body
    // the batch names (JH_POLISH3_BODIES: the one gamemog.com's draft holds now and the record's) is swapped in the kept
    // draft only where it still holds that one, the old one kept as a was-<sha256>.glb row (still served, so the old
    // world still plays). No spoken line, speaker, clip or step changed. As polish2, the new world is sealed into the
    // game's kept store draft in place (the old one kept as a was-<sha256>.json row, still served), the draft's pack
    // becomes the record's, and the game's meta and module name them; its title, words, art and hidden stay. Only the
    // game whose meta names the jensen-heist showcase pack, and only while it plays JH_POLISH3_FROM (what
    // 2026-11-21-jensen-heist-polish2 sealed); on a fresh disk 2026-11-18 already seals the record's world (already
    // there). It waits (unrecorded) while the Story Kit is off or the game is not there yet
    id: '2026-11-21-jensen-heist-polish3',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/jensen-heist-story.json or jensen-heist/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.meta?.storykit?.showcase !== true || !JH_TITLES.includes(R.meta.title) || R.pack.kicker !== JH_TITLE.kicker || R.meta.tagline !== JH_TITLE.tagline) throw new Error('jensen-heist-story.json is not the titled Jensen Heist');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.id !== 'jensen-heist' || W.title !== R.pack.title || W.kicker !== R.pack.kicker || W.tagline !== R.pack.tagline) throw new Error('jensen-heist/world.json is not the titled runner world');

      const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!g) throw new Error('waiting: Jensen Heist is not in this database yet (2026-11-18-jensen-heist)');
      if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
      const meta = JSON.parse(g.meta ?? '{}');
      if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
      if (meta.storykit?.world !== JH_POLISH3_FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${JH_POLISH3_FROM.slice(0, 12)}`;
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
      if (!d) throw new Error('Jensen Heist\'s kept store draft is not in the store');
      if (d.world !== JH_POLISH3_FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${JH_POLISH3_FROM.slice(0, 12)}`;
      // (every clip and every other body the world names is the draft's already: no line changed, checked by its
      // SHA-256; a re-forged body (JH_POLISH3_BODIES) is read from this build and checked before anything is written)
      const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
      const bodies = [];
      for (const f of R.files) {
        if (has.get(d.id, f.hash, f.name)) continue;
        const B = JH_POLISH3_BODIES[f.name];
        if (f.kind !== 'glb' || !B || B.to !== f.hash || f.ext !== 'glb' || f.src !== `public/storykit/cast/hand/jh-${f.name}.glb`) throw new Error(`the store draft does not hold ${f.name} (${f.hash.slice(0, 12)}): a clip or another body changed`);
        const cur = s.db.prepare("SELECT hash, bytes FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(d.id, f.name);
        if (cur?.hash !== B.from) return `left alone: the store draft's ${f.name} is ${String(cur?.hash).slice(0, 12)}, not ${B.from.slice(0, 12)}`;
        if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
        const b = readFileSync(f.src);
        if (sha(b) !== f.hash || b.length !== f.bytes || b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${f.src} is not the body the world names`);
        if (b.length > LIMITS.glb.each) throw new Error(`${f.src} is ${b.length} bytes, over a body's ${LIMITS.glb.each}`);
        bodies.push({ name: f.name, hash: f.hash, bytes: b, was: cur });
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
      if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
      const blobs = [[R.world.hash, 'json', worldBytes], ...bodies.map((b) => [b.hash, 'glb', b.bytes])], fresh = blobs.filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      if (s.used() + fresh.reduce((n, [, , b]) => n + b.length, 0) > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Jensen Heist\'s polished world');
      for (const [h, ext, b] of fresh) {
        const p = s.blobPath(h, ext);
        if (!(existsSync(p) && sha(readFileSync(p)) === h)) {
          mkdirSync(dirname(p), { recursive: true });
          const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
          writeFileSync(tmp, b); renameSync(tmp, p);
        }
      }
      const t = Date.now(), old = d.pack;
      const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(JH_POLISH3_FROM)?.bytes ?? 0;
      s.db.exec('BEGIN');
      try {
        for (const [h, ext, b] of blobs) s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(h, ext, b.length, t);
        const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
        row.run(d.id, `was-${JH_POLISH3_FROM}.json`, JH_POLISH3_FROM, oldBytes, t);
        row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
        // (a re-forged body: the draft's body by that name, the old one kept as a was- row, as StoryStore.patch keeps one)
        for (const b of bodies) {
          s.db.prepare("UPDATE files SET hash = ?, bytes = ?, at = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.hash, b.bytes.length, t, d.id, b.name);
          s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'glb', ?, NULL, 0, ?)").run(d.id, `was-${b.was.hash}.glb`, b.was.hash, b.was.bytes, t);
        }
        s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        // (only the world and the module: the record's meta is the retitle's, the row's words and art stay)
        const next = { ...meta, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
        const r = db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
        if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
        try {
          s.db.exec('BEGIN');
          s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(JH_POLISH3_FROM, oldBytes, d.id);
          s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${JH_POLISH3_FROM}.json`);
          for (const b of bodies) {
            s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.was.hash, b.was.bytes, d.id, b.name);
            s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${b.was.hash}.glb`);
          }
          s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, JH_POLISH3_FROM, d.id);
          s.db.exec('COMMIT');
        } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
        throw e;
      }
      return `/g/${g.slug} (hidden as it was): plays ${R.world.hash.slice(0, 12)} (was ${JH_POLISH3_FROM.slice(0, 12)}, kept) in store draft ${d.id}${bodies.length ? `; new bodies ${bodies.map((b) => b.name).join(', ')} (the old ones kept)` : ''}`;
    },
  },
  {
    // 22 Nov: Jensen Heist's day A (the day audit's quick wins, the pack's part; Mog City jh-release r39 carries the
    // engine's): SS-5's calls kept (the Board's call kept past a quickly shaken chase, Wesley's call waiting a step of its
    // own after it, so the chair, "Our chip" and the cone confession always play and no 'On hold' card sits in silence),
    // BT-3's Directors setting out behind the parked Tensore (behind, three cars), DL-4's ride to the arena's front on
    // Santa Clara (not the green's narrow park road), FL-7's convoy to the fan line at 13 m/s, the arena's side screens
    // showing GREENLIVE (screens: 'sign') and the calm driving HUD (hud.calm). No spoken line, speaker or clip changed, no
    // body either. As polish3, the new world is sealed into the game's kept store draft in place (the old one kept as a
    // was-<sha256>.json row, still served), the draft's pack becomes the record's, and the game's meta and module name
    // them; its title, words, art and hidden stay. Only the game whose meta names the jensen-heist showcase pack, and only
    // while it plays JH_DAY1_FROM (what 2026-11-21-jensen-heist-polish3 sealed); on a fresh disk 2026-11-18 already
    // seals the record's world (already there). It waits (unrecorded) while the Story Kit is off or the game is not there yet
    id: '2026-11-22-jensen-heist-day1',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/jensen-heist-story.json or jensen-heist/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.meta?.storykit?.showcase !== true || !JH_TITLES.includes(R.meta.title) || R.pack.kicker !== JH_TITLE.kicker || R.meta.tagline !== JH_TITLE.tagline) throw new Error('jensen-heist-story.json is not the titled Jensen Heist');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.id !== 'jensen-heist' || W.title !== R.pack.title || W.kicker !== R.pack.kicker || W.tagline !== R.pack.tagline) throw new Error('jensen-heist/world.json is not the titled runner world');

      const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!g) throw new Error('waiting: Jensen Heist is not in this database yet (2026-11-18-jensen-heist)');
      if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
      const meta = JSON.parse(g.meta ?? '{}');
      if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
      if (meta.storykit?.world !== JH_DAY1_FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${JH_DAY1_FROM.slice(0, 12)}`;
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
      if (!d) throw new Error('Jensen Heist\'s kept store draft is not in the store');
      if (d.world !== JH_DAY1_FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${JH_DAY1_FROM.slice(0, 12)}`;
      // (every clip and every body the world names is the draft's already: no line and no body changed, checked by its SHA-256)
      const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
      for (const f of R.files) if (!has.get(d.id, f.hash, f.name)) throw new Error(`the store draft does not hold ${f.name} (${f.hash.slice(0, 12)}): a clip or a body changed`);
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
      if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
      const fresh = !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(R.world.hash);
      if (fresh && s.used() + worldBytes.length > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Jensen Heist\'s day-1 world');
      { const p = s.blobPath(R.world.hash, 'json');
        if (!(existsSync(p) && sha(readFileSync(p)) === R.world.hash)) {
          mkdirSync(dirname(p), { recursive: true });
          const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
          writeFileSync(tmp, worldBytes); renameSync(tmp, p);
        } }
      const t = Date.now(), old = d.pack;
      const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(JH_DAY1_FROM)?.bytes ?? 0;
      s.db.exec('BEGIN');
      try {
        s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(R.world.hash, 'json', worldBytes.length, t);
        const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
        row.run(d.id, `was-${JH_DAY1_FROM}.json`, JH_DAY1_FROM, oldBytes, t);
        row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
        s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        // (only the world and the module: the record's meta is the retitle's, the row's words and art stay)
        const next = { ...meta, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
        const r = db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
        if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
      } catch (e) {
        // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
        try {
          s.db.exec('BEGIN');
          s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(JH_DAY1_FROM, oldBytes, d.id);
          s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${JH_DAY1_FROM}.json`);
          s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, JH_DAY1_FROM, d.id);
          s.db.exec('COMMIT');
        } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
        throw e;
      }
      return `/g/${g.slug} (hidden as it was): plays ${R.world.hash.slice(0, 12)} (was ${JH_DAY1_FROM.slice(0, 12)}, kept) in store draft ${d.id}`;
    },
  },
  {
    // 23 Nov, the owner: "rename game everywhere 'Jensen Return'". The title "Jensen Return" (was "Jensen Heist"); its
    // kicker SAN JOSE, CA and tagline stay, and so do every spoken line (and so every clip), every body, the game's id,
    // plays, scores, Mogs and medals. Its address moves to /g/jensen-return (was /g/jensen-heist, which next.config.ts
    // sends there for good, 301, as the Zombie Beach and Country Box renames do; the record's slug stays the address
    // 2026-11-18 first published it at). The record's world differs from day1's (JH_RETURN_FROM, what gamemog.com plays)
    // only in its title (jhTitledWorld with JH_TITLE puts the old one back, byte for byte). As day1, the new world is
    // sealed into the game's kept store draft in place (the old one kept as a was-<sha256>.json row, still served), the
    // draft's pack becomes the record's, and the game's title, meta and module name them. The cover, the key art and the
    // icon (the same pictures, the same lockup, now JENSEN RETURN) are deploy/migrations/jensen-heist-{cover-3,wide-3,
    // icon-2}.jpg, each swapped only where the row still has what the retitle (cover-2, wide-2) and 2026-11-18 (the icon)
    // wrote, byte for byte; the headshot and hidden stay. Only the game whose meta names the jensen-heist showcase pack,
    // and only while it plays JH_RETURN_FROM or the record's world (on a fresh disk 2026-11-18 already seals it, so the
    // address and the art are left); it waits (unrecorded) while the Story Kit is off or the game is not there yet
    id: '2026-11-23-jensen-return',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('jensen-heist-story.json'), worldBytes = file('jensen-heist/world.json');
      if (!rec || !worldBytes) throw new Error('deploy/migrations/jensen-heist-story.json or jensen-heist/world.json is not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'jensen-heist' || R.pack?.id !== 'jensen-heist' || R.meta?.storykit?.showcase !== true || R.pack.title !== R.meta.title || R.meta.title !== JH_RETURN.title || R.pack.kicker !== JH_TITLE.kicker || R.meta.tagline !== JH_TITLE.tagline || R.pack.tagline !== JH_TITLE.tagline) throw new Error('jensen-heist-story.json is not Jensen Return');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('jensen-heist/world.json is not the record\'s world');
      const text = worldBytes.toString('utf8'), W = JSON.parse(text);
      if (W.id !== 'jensen-heist' || W.title !== R.pack.title || W.kicker !== R.pack.kicker || W.tagline !== R.pack.tagline) throw new Error('jensen-heist/world.json is not the Jensen Return runner world');
      // (a later record (a batch after this one): its world is more than the title, so it is never sealed here)
      const oldText = jhTitledWorld(text, JH_TITLE), retitle = sha(oldText) === JH_RETURN_FROM;
      if (!retitle && !JH_LATER.slice(JH_LATER.indexOf(JH_RETURN_FROM) + 1).includes(R.world.hash)) throw new Error('the record\'s world is not day1\'s retitled Jensen Return (more than the title changed)');
      const art = { cover: [file('jensen-heist-cover-2.jpg'), file('jensen-heist-cover-3.jpg')], art_wide: [file('jensen-heist-wide-2.jpg'), file('jensen-heist-wide-3.jpg')], art_icon: [file('jensen-heist-icon.jpg'), file('jensen-heist-icon-2.jpg')] };
      for (const [k, [was, now]] of Object.entries(art)) {
        if (!was || !now) throw new Error('deploy/migrations/jensen-heist-{cover-2,cover-3,wide-2,wide-3,icon,icon-2}.jpg are not all in this build');
        if (sha(was) !== JH_RETURN_ART[k]) throw new Error(`the old ${k} in this build is not what gamemog.com has`);
        if (!(now[0] === 0xff && now[1] === 0xd8 && now[2] === 0xff)) throw new Error(`the new ${k} is not a JPEG`);
      }

      const g = db.prepare("SELECT id, slug, title, meta, cover, art_wide, art_icon FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'jensen-heist' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!g) throw new Error('waiting: Jensen Heist is not in this database yet (2026-11-18-jensen-heist)');
      if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
      const meta = JSON.parse(g.meta ?? '{}'), done = [];
      if (meta.storykit?.world !== R.world.hash) {
        if (meta.storykit?.world !== JH_RETURN_FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${JH_RETURN_FROM.slice(0, 12)}`;
        if (!retitle) return `left alone: /g/${g.slug} plays ${JH_RETURN_FROM.slice(0, 12)}, and the record's world is a later one than Jensen Return's`;
        const { StoryStore, LIMITS } = await storykit();
        const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
        const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
        if (!d) throw new Error('Jensen Heist\'s kept store draft is not in the store');
        if (d.world !== JH_RETURN_FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${JH_RETURN_FROM.slice(0, 12)}`;
        // (every clip and every body the world names is the draft's already: only the title changed, checked by its SHA-256)
        const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
        for (const f of R.files) if (!has.get(d.id, f.hash, f.name)) throw new Error(`the store draft does not hold ${f.name} (${f.hash.slice(0, 12)}): more than the title changed`);
        const named = new Set(R.files.map((f) => f.hash));
        for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
        if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
        const fresh = !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(R.world.hash);
        if (fresh && s.used() + worldBytes.length > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Jensen Return\'s world');
        { const p = s.blobPath(R.world.hash, 'json');
          if (!(existsSync(p) && sha(readFileSync(p)) === R.world.hash)) {
            mkdirSync(dirname(p), { recursive: true });
            const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
            writeFileSync(tmp, worldBytes); renameSync(tmp, p);
          } }
        const t = Date.now(), old = d.pack;
        const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(JH_RETURN_FROM)?.bytes ?? Buffer.byteLength(oldText);
        s.db.exec('BEGIN');
        try {
          s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(R.world.hash, 'json', worldBytes.length, t);
          const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
          row.run(d.id, `was-${JH_RETURN_FROM}.json`, JH_RETURN_FROM, oldBytes, t);
          row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
          s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
          s.db.exec('COMMIT');
        } catch (e) { s.db.exec('ROLLBACK'); throw e; }
        try {
          // (the words and the world: the record's meta differs from day1's in its title alone)
          const next = { ...meta, title: R.meta.title, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
          const r = db.prepare('UPDATE games SET title = ?, meta = ?, code = ? WHERE id = ?').run(R.meta.title, JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
          if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
        } catch (e) {
          // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
          try {
            s.db.exec('BEGIN');
            s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(JH_RETURN_FROM, oldBytes, d.id);
            s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${JH_RETURN_FROM}.json`);
            s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, JH_RETURN_FROM, d.id);
            s.db.exec('COMMIT');
          } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
          throw e;
        }
        done.push(`plays ${R.world.hash.slice(0, 12)} (was ${JH_RETURN_FROM.slice(0, 12)}, kept) in store draft ${d.id}, titled ${JSON.stringify(R.meta.title)}`);
      } else if (g.title !== R.meta.title || meta.title !== R.meta.title) {
        // (the record's world already, as 2026-11-18 seals it on a fresh disk: the row's words brought to the record's)
        db.prepare('UPDATE games SET title = ?, meta = ? WHERE id = ?').run(R.meta.title, JSON.stringify({ ...meta, title: R.meta.title }), g.id);
        done.push(`titled ${JSON.stringify(R.meta.title)}`);
      }
      // the address: /g/jensen-return, unless another game has it (the old one redirects there: next.config.ts)
      if (g.slug !== JH_RETURN.slug) {
        if (db.prepare('SELECT 1 FROM games WHERE slug = ? AND id != ?').get(JH_RETURN.slug, g.id)) done.push(`left alone: its address /g/${g.slug} (/g/${JH_RETURN.slug} is another game)`);
        else { db.prepare('UPDATE games SET slug = ? WHERE id = ?').run(JH_RETURN.slug, g.id); done.push(`moved to /g/${JH_RETURN.slug} (was /g/${g.slug})`); }
      }
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      const swap = Object.keys(art).filter((k) => same(g[k], art[k][0]));
      if (swap.length) db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => art[k][1]), g.id);
      const kept = Object.keys(art).filter((k) => !swap.includes(k) && !same(g[k], art[k][1]));
      if (swap.length) done.push(`new ${swap.join(', ')}`);
      if (kept.length) done.push(`left alone: its ${kept.join(', ')} (changed since)`);
      const slug = db.prepare('SELECT slug FROM games WHERE id = ?').get(g.id).slug;
      return done.length ? `/g/${slug} (hidden as it was): ${done.join('; ')}` : `already there: /g/${slug} is titled ${JSON.stringify(R.meta.title)}`;
    },
  },
  {
    // 27 Nov, the owner: Mandi's Revenge, GameMog's third showcase story world and its second in a hometown (Chicago,
    // us-1714000, on Mog City's engine; every call on Mandi's foldable phone). Published as Jensen Heist is
    // (2026-11-18-jensen-heist): its record, deploy/migrations/mandis-revenge-story.json, names the gated pack, the game's
    // meta and every file by its SHA-256, and the sealed world is deploy/migrations/mandis-revenge/world.json. Unlike
    // Jensen Heist its two leads, Mandi and Jay, are private premium bodies that never go in this public repo: their
    // record rows say src 'private:<sha256>.glb' and are read from the server's own private folder beside this database
    // (data/storykit-private/<sha256>.glb, put there by the owner, off the repo); the side cast's forged bodies are
    // deploy/migrations/mandis-revenge/cast/<id>.glb. It WAITS (unrecorded, tried at the next boot) until the record, the
    // world, the art and both private bodies are there; the town is built first (an owner session's POST /api/towns for
    // us-1714000 on compiler 0.15.0; the pack pins that production build, so its record is exported after it). Published
    // HIDDEN: the owner shows it from the admin screen once friends' QA has played it. Once only: a showcase already
    // there (meta.storykit.packId) is left alone, so is another game at /g/mandis-revenge or with its id
    id: '2026-11-27-mandis-revenge',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('mandis-revenge-story.json'), worldBytes = file('mandis-revenge/world.json');
      if (!rec || !worldBytes) throw new Error('waiting: deploy/migrations/mandis-revenge-story.json and mandis-revenge/world.json are not in this build yet (the production town, the bodies and the art first)');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'mandis-revenge' || R.pack?.id !== 'mandis-revenge' || R.pack.storykit !== 2 || R.pack.base?.city !== 'hometown' || R.pack.base.hometown?.place !== 'us-1714000' || R.meta?.mode !== 'storykit' || R.meta.storykit?.showcase !== true || !Array.isArray(R.files)) throw new Error('mandis-revenge-story.json is not the Mandi\'s Revenge showcase');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      const had = db.prepare("SELECT slug, hidden FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'mandis-revenge' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (had) return `already there: /g/${had.slug} (hidden ${had.hidden})`;
      if (db.prepare('SELECT 1 FROM games WHERE slug = ?').get(R.slug)) return `left alone: /g/${R.slug} is another game`;
      if (db.prepare('SELECT 1 FROM games WHERE id = ?').get(R.id)) return 'left alone: its id is taken';
      const cover = file('mandis-revenge-cover.jpg'), icon = file('mandis-revenge-icon.jpg'), wide = file('mandis-revenge-wide.jpg'), avatar = file('mandis-revenge-sky.jpg');
      if (!cover || !icon || !wide || !avatar) throw new Error('waiting: deploy/migrations/mandis-revenge-{cover,icon,wide,sky}.jpg are not in this build yet');

      // every file, read and checked against the record before anything is written (the private ones from the
      // server's own folder: a body not there yet waits, it is never fetched)
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('mandis-revenge/world.json is not the record\'s world');
      const PRIV = join(dirname(resolve(path)), 'storykit-private');
      const SRC = /^(deploy\/migrations\/mandis-revenge\/cast\/[a-z0-9-]+\.glb|deploy\/migrations\/mandis-revenge\/voice\/[0-9a-f]{8}-[0-9a-f]{8}\.ogg|deploy\/migrations\/mandis-revenge\/score\/[a-z0-9-]+\.ogg|private:[0-9a-f]{64}\.glb)$/;
      const blobs = new Map([[R.world.hash, { ext: 'json', bytes: worldBytes }]]);
      for (const f of R.files) {
        if (!['glb', 'voice'].includes(f.kind) || !SRC.test(String(f.src)) || !/^[0-9a-f]{64}$/.test(f.hash) || f.ext !== (f.kind === 'glb' ? 'glb' : 'ogg')) throw new Error(`mandis-revenge-story.json: a bad file (${f.kind} ${f.name})`);
        const priv = String(f.src).startsWith('private:');
        if (priv && (f.kind !== 'glb' || f.src !== `private:${f.hash}.glb`)) throw new Error(`mandis-revenge-story.json: a private file must be a body named by its own SHA-256 (${f.name})`);
        const at = priv ? join(PRIV, `${f.hash}.glb`) : f.src;
        if (!existsSync(at)) throw new Error(priv ? `waiting: the private body ${f.name} (${f.hash.slice(0, 12)}) is not in ${PRIV} yet` : `${f.src} is not in this build`);
        const b = readFileSync(at);
        if (sha(b) !== f.hash || b.length !== f.bytes) throw new Error(`${priv ? `the private body ${f.name}` : f.src} is not the file the world names (its SHA-256 differs)`);
        if (f.kind === 'glb' ? b.readUInt32LE(0) !== 0x46546c67 : b.subarray(0, 4).toString('latin1') !== 'OggS') throw new Error(`${f.name} is not a ${f.kind === 'glb' ? 'GLB' : 'Ogg file'}`);
        blobs.set(f.hash, { ext: f.ext, bytes: b });
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of worldBytes.toString('utf8').matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);

      if (!columns(db, 'games').has('art_avatar')) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      const cols = columns(db, 'games');
      if (!cols.has('hidden')) throw new Error('the games table has no hidden column');
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const fresh = [...blobs].filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      const need = fresh.reduce((n, [, b]) => n + b.bytes.length, 0);
      if (s.used() + need > LIMITS.disk) throw new Error(`waiting: the Story Kit store has no room for Mandi's Revenge (${need} bytes more than ${s.used()} used of ${LIMITS.disk})`);

      const storeId = randomUUID(), t = Date.now();
      for (const [h, b] of fresh) {
        const p = s.blobPath(h, b.ext);
        if (existsSync(p) && sha(readFileSync(p)) === h) continue;
        mkdirSync(dirname(p), { recursive: true });
        const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
        writeFileSync(tmp, b.bytes); renameSync(tmp, p);
      }
      s.db.exec('BEGIN');
      try {
        const blob = s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)');
        for (const [h, b] of blobs) blob.run(h, b.ext, b.bytes.length, t);
        s.db.prepare("INSERT INTO drafts (id, token_hash, pack, parent, state, created_at, touched_at) VALUES (?, ?, ?, NULL, 'draft', ?, ?)")
          .run(storeId, sha(randomBytes(24)), JSON.stringify(R.pack), t, t);
        const row = s.db.prepare('INSERT INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
        for (const f of R.files) row.run(storeId, f.kind, f.name, f.hash, f.ext, f.bytes, f.meta ? JSON.stringify(f.meta) : null, t);
        row.run(storeId, 'pack', 'world.json', R.world.hash, 'json', R.world.bytes, null, t);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        const meta = { ...R.meta, storykit: { ...R.meta.storykit, pack: storeId, world: R.world.hash } };
        const code = `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`;
        const g = { id: R.id, slug: R.slug, title: R.meta.title, tagline: R.meta.tagline, blurb: R.meta.blurb, difficulty: 'endless', spec: '{}',
          prompt: 'first-party world: mandis-revenge', featured: 0, created_at: t, format: 'world', code, meta: JSON.stringify(meta),
          cover, art_icon: icon, art_wide: wide, art_avatar: avatar, parent_id: null, root_id: null, generation: 0, mog_prompt: null, hidden: 1 };
        const keys = Object.keys(g).filter((k) => cols.has(k));
        db.prepare(`INSERT INTO games (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => g[k]));
        if (!s.db.prepare("UPDATE drafts SET state = 'kept', world = ?, game_id = ? WHERE id = ?").run(R.world.hash, R.id, storeId).changes) throw new Error('the store could not keep the world');
        return `published /g/${R.slug} HIDDEN (store draft ${storeId}, world ${R.world.hash.slice(0, 12)}, ${R.files.length} files, ${need} bytes stored)`;
      } catch (e) {
        try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId)); } } catch { /* swept later */ }
        throw e;
      }
    },
  },
  {
    // 27 Nov, the owner: Mandi's Revenge's thumbnail is cover B (Mandi and Jay by the Kastell), not the bridge jump.
    // The cards, the share image and the frame behind Play read art_wide first, so art_wide becomes cover B
    // (deploy/migrations/mandis-revenge-wide-2.jpg). Only over the jump shot 2026-11-27-mandis-revenge wrote: art the
    // owner has changed since is left alone.
    id: '2026-11-27-mandis-revenge-thumb',
    run(db) {
      const wide = file('mandis-revenge-wide-2.jpg');
      if (!wide) throw new Error('deploy/migrations/mandis-revenge-wide-2.jpg is not in this build');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(wide) !== '4002bc72021083b902d8cc93879a1d9b02ad8af4370e411b48cdfc10960fbe8a') throw new Error('mandis-revenge-wide-2.jpg is not cover B');
      const g = db.prepare("SELECT id, art_wide FROM games WHERE slug = 'mandis-revenge'").get();
      if (!g) return 'left alone: no /g/mandis-revenge';
      if (!g.art_wide || sha(g.art_wide) !== '20692d5893901b012d883efb9eed2349a12b259584ecb2bcf85342a5dc4d2f2d') return 'left alone: its wide art is not the jump shot';
      db.prepare('UPDATE games SET art_wide = ? WHERE id = ?').run(wide, g.id);
      return '/g/mandis-revenge: art_wide is cover B';
    },
  },
  {
    // 27 Nov: 2026-11-27-mandis-revenge-thumb made art_wide byte-identical to the cover, which titleStoryArt
    // (lib/storykit-publish.ts) reads as a plain frame: the first request for the cover titled it again, over its own
    // lettering, and redid the icon the same way. art_wide becomes cover B re-saved (deploy/migrations/mandis-revenge-wide-3.jpg:
    // the same picture, other bytes, so it is never titled again) and the icon is put back. Only over cover B or the
    // double-titled pair it made: art the owner has changed since is left alone.
    id: '2026-11-27-mandis-revenge-thumb-2',
    run(db) {
      const wide = file('mandis-revenge-wide-3.jpg'), icon = file('mandis-revenge-icon.jpg');
      if (!wide || !icon) throw new Error('deploy/migrations/mandis-revenge-{wide-3,icon}.jpg are not in this build');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      if (sha(wide) !== '292c39e399752cd583cb99bc8976432491dc15ef16421573adb0e8f5a2024440') throw new Error('mandis-revenge-wide-3.jpg is not cover B re-saved');
      if (sha(icon) !== '8cd9bed792026ef0ec1081332c4c57e01804081df359fbac1a691724ceb2f761') throw new Error('mandis-revenge-icon.jpg is not the icon');
      const g = db.prepare("SELECT id, art_wide, art_icon FROM games WHERE slug = 'mandis-revenge'").get();
      if (!g) return 'left alone: no /g/mandis-revenge';
      const w = g.art_wide ? sha(g.art_wide) : null, i = g.art_icon ? sha(g.art_icon) : null;
      const okWide = ['4002bc72021083b902d8cc93879a1d9b02ad8af4370e411b48cdfc10960fbe8a', '2b7433185dc0c5be3ce1d55167115a9df1f55ae627f1ab8d3a4f8256f35a91fe'];
      const okIcon = ['8cd9bed792026ef0ec1081332c4c57e01804081df359fbac1a691724ceb2f761', '7a60c53cfbe968ea0fe9f0261e3bc6df64c1180372c6caae3a942d414b56fba8'];
      if (!okWide.includes(w) || !okIcon.includes(i)) return `left alone: its art is not what the thumb migration left (wide ${w?.slice(0, 12)}, icon ${i?.slice(0, 12)})`;
      db.prepare('UPDATE games SET art_wide = ?, art_icon = ? WHERE id = ?').run(wide, icon, g.id);
      return '/g/mandis-revenge: art_wide is cover B (re-saved, never re-titled), the icon put back';
    },
  },
  {
    // 27 Nov, the owner ("there was also NO VOICES?!"): Mandi's Revenge voiced, every spoken line a clip as Jensen
    // Heist's are (rendered offline on the Mac, Qwen3-TTS clones of voices designed from written descriptions; the
    // clips in deploy/migrations/mandis-revenge/voice, their provenance in deploy/migrations/mandis-revenge-voice.json,
    // the credits roll naming the voices). The record's world differs from the one 2026-11-27-mandis-revenge sealed
    // (MR_VOICE_FROM) in its voice plan's clips and the credits' voices. 28 Nov, the story pass (the owner played it:
    // "disappointing, incomplete, not impressive, no polish"): the same migration (never on gamemog.com yet) now seals the
    // rewritten story too (the places re-pointed, the boss fight, the reunion, the dawn epilogue, every new line voiced)
    // and the bodies that changed with it (Jay's new private body, owner-approved 28 Nov, from the server's
    // data/storykit-private/ as 2026-11-27-mandis-revenge reads it; a re-forged side-cast body from
    // deploy/migrations/mandis-revenge/cast/), each checked by its SHA-256 and replacing the draft's row of the same name.
    // As Jensen Heist's polish
    // batches, the new world is sealed into the game's kept store draft in place (the old one kept as a was-<sha256>.json
    // row, still served), each clip stored and added to the draft as a voice file, the draft's pack becomes the record's,
    // and the game's meta and module name them; its title, words, art and hidden stay. Only the game whose meta names the
    // mandis-revenge showcase pack, and only while it plays MR_VOICE_FROM; on a fresh disk 2026-11-27-mandis-revenge
    // already seals the record's world (already there). It waits (unrecorded) while the Story Kit is off or the game is
    // not there yet
    id: '2026-11-27-mandis-revenge-voice',
    async: true,
    run: (db, path) => mrSealRecord(db, path, MR_VOICE_FROM),
  },
  {
    // Mandi's Revenge's dialogue pass (28 Nov; the owner played and listened: "need to sound like normal human
    // conversations and not robotic LLM sound bites, story needs to feel cinematic not like a chat bot"): every scene
    // rewritten and re-voiced with the same eight voices (each now with soft, hot and live delivery registers grown from
    // its own reference), and the credit naming Mog City's own Kastell (no longer the CC BY look-alike). Release r43 left
    // gamemog.com playing MR_DIALOGUE_FROM (2026-11-27-mandis-revenge-voice's record, re-pinned to production's Chicago
    // on compiler 0.15.1); this seals the record's world over it, exactly as that migration did: the old world kept as a
    // was- row and still served, every new clip a voice file of the same kept store draft, the one body changed (Jay
    // jmh-52, his shoulders shaved to a normal drape: bec733489033, private, read from data/storykit-private/; release r43
    // sealed jmh-37 56ff0cb30be2) and the rest the draft already holds, the meta's credit the record's; the title, words, art and hidden stay. Only while the game
    // plays MR_DIALOGUE_FROM; on a fresh disk 2026-11-27-mandis-revenge seals the record itself and this is "already there".
    id: '2026-11-28-mandis-revenge-dialogue',
    async: true,
    run: (db, path) => mrSealRecord(db, path, MR_DIALOGUE_FROM, { take: ['credit'] }),
  },
  {
    // Mandi's Revenge release r45 (28 Nov; owner-approved: "yes ship jmh-56 right after"): Jay's body only. Release r44
    // sealed Jay jmh-52 (bec733489033), whose shoulder correctives ballooned his shoulders in WW-6's reunion; jmh-56
    // (0c11120b9932, private, read from data/storykit-private/) is jmh-52 without them. The record's world differs from
    // r44's (MR_JAY56_FROM) only in Jay's body address: no clip, no word, no other body changes. Sealed in place as the
    // dialogue pass was (the old world kept as a was- row and still served); only while the game plays MR_JAY56_FROM.
    id: '2026-11-28-mandis-revenge-jay56',
    async: true,
    run: (db, path) => mrSealRecord(db, path, MR_JAY56_FROM, { only: ['jay'] }),
  },
  {
    // Mandi's Revenge's town pin on the games row (28 Nov hotfix). The seals above replace the world but keep the row's
    // meta.storykit.base, which still named the old Chicago (htc-0.15.0-hg1-b6f7c162d) after r43 re-pinned the world to
    // htc-0.15.1-hg1-b60e24988. The play page builds Mog City's address from that base (storyPlaySrc), so the frame
    // loaded the old town with the new world, Mog City refused the world, and the page played Mog City's own story.
    // This copies the record's base onto the row, only while the row plays the record's world.
    id: '2026-11-28-mandis-revenge-base',
    run: (db, path) => mrSyncBase(db, path),
  },
  {
    // (the same hotfix, second half) the play page reads the town lock from meta.storykit.hometown (storyTownOf), not
    // from meta.storykit.base, so the row's hometown lock is copied from the record too, with the base, while the row
    // plays the record's world.
    id: '2026-11-28-mandis-revenge-hometown',
    run: (db, path) => mrSyncBase(db, path, ['base', 'hometown']),
  },
  {
    // 28 Nov, the owner (the homepage's New Releases): "thumbnail needs to be rebuilt and lettering should be same size
    // as other homepage titles". Mandi's Revenge's card was lettered by hand (cover B, 27 Nov: a 116 px title, its
    // capitals 81 px tall on the 1280x720 card), where the other story cards carry the platform's lockup
    // (lib/story-art.ts: 156 px, capitals 109 px tall; Colter Land's and Oaktown's to the pixel). The interim art, until
    // the thumbnail is rebuilt with her new wardrobe: the same scene (Mandi and Jay by the Kastell, a wider frame of the
    // 27 Nov staging, so her head is clear of the tag line), lettered by the platform's own lockup and nothing else.
    // deploy/migrations/mandis-revenge-cover-2.jpg (the plain frame, no lettering, as a story world's cover is: the dare
    // card and ?plain), -wide-4.jpg (the card, the share image, the frame behind Play) and -icon-2.jpg (the square).
    // The art columns only, each swapped only where the row still has what an earlier Mandi's Revenge migration wrote
    // (byte for byte), so art the owner has changed since is left alone; run again it is "already there". Her headshot
    // (art_avatar), the title, the words, the world and hidden stay. It waits (unrecorded) while the game is not here.
    id: '2026-11-28-mandis-revenge-art',
    // (async only to run after 2026-11-27-mandis-revenge, which is: on a fresh disk the row is there by the time this runs)
    async: true,
    run: (db) => mrArt(db),
  },
  {
    // 28 Nov: her Jump In headshot in the new look (sunglasses on): art_avatar goes from the 27 Nov sky headshot
    // (deploy/migrations/mandis-revenge-sky.jpg, which 2026-11-27-mandis-revenge wrote) to mandis-revenge-sky-2.jpg. Only over
    // that file: a headshot changed since is left alone; a second run says it is already there.
    id: '2026-11-28-mandis-revenge-avatar',
    async: true,
    run: (db) => {
      const was = file('mandis-revenge-sky.jpg'), now = file('mandis-revenge-sky-2.jpg');
      if (!was || !now) throw new Error('deploy/migrations/mandis-revenge-{sky,sky-2}.jpg are not both in this build');
      if (!(now[0] === 0xff && now[1] === 0xd8 && now[2] === 0xff)) throw new Error('the new headshot is not a JPEG');
      const row = db.prepare("SELECT id, slug, art_avatar FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'mandis-revenge' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (!row) throw new Error('waiting: Mandi\'s Revenge is not in this database yet (2026-11-27-mandis-revenge)');
      const same = (a, b) => a != null && Buffer.from(a).equals(b);
      if (same(row.art_avatar, now)) return `already there: /g/${row.slug} has the new headshot`;
      if (!same(row.art_avatar, was)) return `left alone: /g/${row.slug}'s headshot is not the one its migration wrote`;
      const r = db.prepare('UPDATE games SET art_avatar = ? WHERE id = ?').run(now, row.id);
      if (r.changes !== 1) throw new Error(`/g/${row.slug} could not be updated`);
      return `/g/${row.slug}: the headshot in the new look`;
    },
  },
  {
    // Mandi's Revenge release r46 (28 Nov; the owner: no push until everything is done, "a sharper most cinematic intense story,
    // even richer dialogue, no computer monotone ... a spectacular product"): the story pass 3 (three acts, 364 lines, every one
    // re-voiced, the film score), Mandi in her white fox coat, black sunglasses and heels (a new private body, a5142e0d, read from
    // data/storykit-private/), Diego rebuilt in black (a new side-cast body from deploy/migrations/mandis-revenge/cast/), the score's
    // eight cues (store files `score-<cue>.ogg` of the same kept draft, deploy/migrations/mandis-revenge/score/) and the game's
    // words: its tagline and blurb. Sealed in place exactly as the earlier passes were (the old world kept as a was- row and still
    // served); only while the game plays MR_R46_FROM (what gamemog.com plays after release r45). Then the games row's town pin
    // (meta.storykit.base AND .hometown) is copied from the record as the hotfix migrations did, because a seal swaps the world
    // and the module but never the row's pin, and the play page builds Mog City's address from the row.
    id: '2026-11-28-mandis-revenge-r46',
    async: true,
    run: async (db, path) => {
      const sealed = await mrSealRecord(db, path, MR_R46_FROM, { take: ['credit'], text: true });
      return `${sealed}; ${mrSyncBase(db, path, ['base', 'hometown'])}`;
    },
  },
  {
    // Mandi's Revenge release r47 (29 Nov; owner-approved): six side-cast bodies swapped for the smoother-shoulder versions (Brick,
    // Gloria, Simone, Bernie and the two deckhands, public files of deploy/migrations/mandis-revenge/cast/). Skeletons, faces
    // and textures are untouched; Mandi, Jay, Diego and Kiki are as they were. The record's world differs from r46's (MR_R47_FROM)
    // only in those six body addresses: no clip, no word and no score cue changes. A body-only seal, as the jay56 pass was (the old
    // world kept as a was- row and still served); only while the game plays MR_R47_FROM (what gamemog.com plays after release r46).
    id: '2026-11-29-mandis-revenge-r47',
    async: true,
    run: (db, path) => mrSealRecord(db, path, MR_R47_FROM, { only: ['bernie', 'brick', 'deckhand-blue', 'deckhand-red', 'gloria', 'simone'] }),
  },
  {
    // Mandi's Revenge release r49 (owner, 29 Nov: the audition call and the cutscenes after it cut; Mission 1 opens on her walk
    // to the Kastell, the lens rising from her heels, straight into the drive). The record's world differs from r47's
    // (MR_R49_FROM) only in OF-1's opening steps and the 13 cut lines' clips (the voice list renumbered); bodies, score and
    // every other line as they were. Needs Mog City r49 (cutscene board, shot follow). Sealed in place as the earlier passes
    // were (the old world kept as a was- row and still served); only while the game plays MR_R49_FROM.
    id: '2026-11-30-mandis-revenge-r49',
    async: true,
    run: (db, path) => mrSealRecord(db, path, MR_R49_FROM, { story: true }),
  },
  {
    // 1 Dec, the owner: Hotel Week, GameMog's fourth showcase story world, the first in Mog City's San Francisco (base
    // { engine 'mogcity-1', city 'sf', cityBuild 'sf-mogcity-1' }: the play page frames Mog City with ?city=sf). "Push
    // everything to live but don't list under New Releases. link only": published HIDDEN with meta.unlisted = 1 (the admin's
    // "Link only": in no list, feed or New Releases, new_release 0; anyone with /g/hotel-week plays it). Its record,
    // deploy/migrations/hotel-week-story.json (scripts/storykit-showcase-hotel.ts --export), names the gated pack, the
    // game's meta and every file by its SHA-256; the sealed world is deploy/migrations/hotel-week/world.json. EVERY body
    // (Jake's likeness, Det. Doug's MetaHuman-derived head, the rest of the cast and extras with them), the title's key art
    // the game's four cards (they show Jake) and the two purchased models Mog City fetches from here by SHA-256 (Det. Doug's
    // interceptor, Room 1412: no redistribution) are private: src 'private:<sha256>.<ext>', read from the server's own
    // data/storykit-private/ (put there by the owner, off the repo). The voices are deploy/migrations/hotel-week/voice/.
    // It WAITS (unrecorded, tried at the next boot) until every private file is there. Once only: a showcase already
    // there (meta.storykit.packId) is left alone, so is another game at /g/hotel-week or with its id.
    id: '2026-12-01-hotel-week',
    async: true,
    async run(db, path) {
      if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
      const rec = file('hotel-week-story.json'), worldBytes = file('hotel-week/world.json');
      if (!rec || !worldBytes) throw new Error('waiting: deploy/migrations/hotel-week-story.json and hotel-week/world.json are not in this build');
      const R = JSON.parse(rec.toString('utf8'));
      if (R.v !== 1 || R.slug !== 'hotel-week' || R.pack?.id !== 'hotel-week' || R.pack.storykit !== 2 || R.pack.base?.engine !== 'mogcity-1' || R.pack.base?.city !== 'sf' || R.meta?.mode !== 'storykit' || R.meta.storykit?.showcase !== true || R.meta.storykit?.city !== 'sf' || R.meta.unlisted !== 1 || !Array.isArray(R.files) || !R.art) throw new Error('hotel-week-story.json is not the Hotel Week showcase');
      const sha = (b) => createHash('sha256').update(b).digest('hex');
      const had = db.prepare("SELECT slug, hidden FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'hotel-week' AND json_extract(meta, '$.storykit.showcase') = 1").get();
      if (had) return `already there: /g/${had.slug} (hidden ${had.hidden})`;
      if (db.prepare('SELECT 1 FROM games WHERE slug = ?').get(R.slug)) return `left alone: /g/${R.slug} is another game`;
      if (db.prepare('SELECT 1 FROM games WHERE id = ?').get(R.id)) return 'left alone: its id is taken';

      // every file, read and checked against the record before anything is written (the private ones from the server's
      // own folder: a file not there yet waits, it is never fetched)
      if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('hotel-week/world.json is not the record\'s world');
      const PRIV = join(dirname(resolve(path)), 'storykit-private');
      const SRC = /^(deploy\/migrations\/hotel-week\/voice\/[0-9a-f]{8}-[0-9a-f]{8}\.ogg|private:[0-9a-f]{64}\.(glb|webp|jpg))$/;
      // (model: a purchased model Mog City fetches from the world's origin by SHA-256, its wagmi/storyrun/private-files.js)
      const KIND_EXT = { glb: 'glb', phone: 'glb', voice: 'ogg', art: 'webp', model: 'glb' };
      const magic = (b, ext) => ext === 'glb' ? b.readUInt32LE(0) === 0x46546c67 : ext === 'ogg' ? b.subarray(0, 4).toString('latin1') === 'OggS'
        : ext === 'webp' ? b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
      const read = (f, what) => {
        if (!SRC.test(String(f.src)) || !/^[0-9a-f]{64}$/.test(f.hash)) throw new Error(`hotel-week-story.json: a bad file (${what})`);
        const priv = String(f.src).startsWith('private:');
        if (priv && f.src !== `private:${f.hash}.${f.src.split('.').pop()}`) throw new Error(`hotel-week-story.json: a private file must be named by its own SHA-256 (${what})`);
        const at = priv ? join(PRIV, f.src.slice('private:'.length)) : f.src;
        if (!existsSync(at)) throw new Error(priv ? `waiting: the private file ${what} (${f.hash.slice(0, 12)}) is not in ${PRIV} yet` : `${f.src} is not in this build`);
        const b = readFileSync(at);
        if (sha(b) !== f.hash || b.length !== f.bytes) throw new Error(`${what} is not the file the record names (its SHA-256 differs)`);
        if (!magic(b, String(f.src).split('.').pop())) throw new Error(`${what} is not the kind of file its name says`);
        return b;
      };
      const blobs = new Map([[R.world.hash, { ext: 'json', bytes: worldBytes }]]);
      for (const f of R.files) {
        if (!KIND_EXT[f.kind] || f.ext !== KIND_EXT[f.kind] || !String(f.src).endsWith(`.${f.ext}`)) throw new Error(`hotel-week-story.json: a bad file (${f.kind} ${f.name})`);
        blobs.set(f.hash, { ext: f.ext, bytes: read(f, `${f.kind} ${f.name}`) });
      }
      const art = {};
      for (const k of ['cover', 'wide', 'icon', 'sky']) {
        const a = R.art[k];
        if (!a || !String(a.src).endsWith('.jpg')) throw new Error(`hotel-week-story.json: no ${k} card`);
        art[k] = read(a, `the ${k} card`);
      }
      const named = new Set(R.files.map((f) => f.hash));
      for (const m of worldBytes.toString('utf8').matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);

      if (!columns(db, 'games').has('art_avatar')) db.exec('ALTER TABLE games ADD COLUMN art_avatar BLOB');
      const cols = columns(db, 'games');
      if (!cols.has('hidden')) throw new Error('the games table has no hidden column');
      const { StoryStore, LIMITS } = await storykit();
      const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
      const fresh = [...blobs].filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
      const need = fresh.reduce((n, [, b]) => n + b.bytes.length, 0);
      if (s.used() + need > LIMITS.disk) throw new Error(`waiting: the Story Kit store has no room for Hotel Week (${need} bytes more than ${s.used()} used of ${LIMITS.disk})`);

      const storeId = randomUUID(), t = Date.now();
      for (const [h, b] of fresh) {
        const p = s.blobPath(h, b.ext);
        if (existsSync(p) && sha(readFileSync(p)) === h) continue;
        mkdirSync(dirname(p), { recursive: true });
        const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
        writeFileSync(tmp, b.bytes); renameSync(tmp, p);
      }
      s.db.exec('BEGIN');
      try {
        const blob = s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)');
        for (const [h, b] of blobs) blob.run(h, b.ext, b.bytes.length, t);
        s.db.prepare("INSERT INTO drafts (id, token_hash, pack, parent, state, created_at, touched_at) VALUES (?, ?, ?, NULL, 'draft', ?, ?)")
          .run(storeId, sha(randomBytes(24)), JSON.stringify(R.pack), t, t);
        const row = s.db.prepare('INSERT INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
        for (const f of R.files) row.run(storeId, f.kind, f.name, f.hash, f.ext, f.bytes, f.meta ? JSON.stringify(f.meta) : null, t);
        row.run(storeId, 'pack', 'world.json', R.world.hash, 'json', R.world.bytes, null, t);
        s.db.exec('COMMIT');
      } catch (e) { s.db.exec('ROLLBACK'); throw e; }
      try {
        const meta = { ...R.meta, storykit: { ...R.meta.storykit, pack: storeId, world: R.world.hash } };
        const code = `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`;
        const g = { id: R.id, slug: R.slug, title: R.meta.title, tagline: R.meta.tagline, blurb: R.meta.blurb, difficulty: 'endless', spec: '{}',
          prompt: 'first-party world: hotel-week', featured: 0, created_at: t, format: 'world', code, meta: JSON.stringify(meta),
          cover: art.cover, art_icon: art.icon, art_wide: art.wide, art_avatar: art.sky, parent_id: null, root_id: null, generation: 0, mog_prompt: null,
          hidden: 1, new_release: 0 };
        const keys = Object.keys(g).filter((k) => cols.has(k));
        db.prepare(`INSERT INTO games (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => g[k]));
        if (!s.db.prepare("UPDATE drafts SET state = 'kept', world = ?, game_id = ? WHERE id = ?").run(R.world.hash, R.id, storeId).changes) throw new Error('the store could not keep the world');
        return `published /g/${R.slug} LINK ONLY (hidden, unlisted; store draft ${storeId}, world ${R.world.hash.slice(0, 12)}, ${R.files.length} files, ${need} bytes stored)`;
      } catch (e) {
        try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId)); } } catch { /* swept later */ }
        throw e;
      }
    },
  },
  {
    // 1 Dec, the owner played Act I and sent his notes ("walking through cars, hands in wrong place, wife doesn't even show
    // her arm and the last one i got stuck, couldn't get in car to go to next stop"). Release r53 (Mog City 20261201-r53):
    // the story's steps and staging (Night One starts at the station with Det. Doug driving Jake home; the statement's,
    // the favour's and the door's people placed apart) and Jake's head with his neck evened (s2q3: his two private bodies,
    // the desktop's and the phone's). HW_R53_FROM is the world 2026-12-01-hotel-week sealed. LINK ONLY as it was: the row's
    // hidden, unlisted and new_release are not touched. It WAITS until Jake's two new bodies are in data/storykit-private/.
    id: '2026-12-01-hotel-week-r53',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R53_FROM, { story: true, bodies: ['glb:jake', 'phone:jake'] }),
  },
  {
    // 1-2 Dec, the owner played Mission 01 again and on through Mission 03 (Room 1412's call, the market, the station's
    // line-up, the drive to the waterfront) and sent his notes: Jake holds the phone in his hand as on a video call, Dana is
    // seen on it (her webcam, her kitchen), the look round Room 1412 is cut (the time straight to her call), and Mog City
    // r54's fixes (the 3rd St bridge's invisible wall, the heads' turn limit, feet planted when a body is put on a mark).
    // A story change: no clip, art or model new to the draft, and no body changes. HW_R54_FROM is the world r53 sealed.
    // LINK ONLY as it was: the row's hidden, unlisted and new_release are not touched.
    id: '2026-12-02-hotel-week-r54',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R54_FROM, { story: true, bodies: [] }),
  },
  {
    // 2 Dec, the owner stuck in Mission 10 (put down in the Marina, the lot under the Golden Gate 4.1 km off: Mog City r55
    // opens the lot's ground), and his follow-up notes: every call a live face, the cast's hands relaxed, Mercer's and
    // Kessler's puffers a light down jacket (no gorilla barrel), Ocampo's and Price's shirt fronts made whole, Price's
    // crown. A story change with eight bodies new to the draft (each desktop body and its phone copy): Price, Ocampo,
    // Mercer and Kessler's (masked-b). The migration waits until all eight are in the server's private store, checked by
    // their SHA-256. HW_R55_FROM is the world r54 sealed. LINK ONLY as it was: hidden, unlisted and new_release untouched.
    id: '2026-12-02-hotel-week-r55',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R55_FROM, { story: true, bodies: ['glb:price', 'phone:price', 'glb:ocampo', 'phone:ocampo', 'glb:mercer', 'phone:mercer', 'glb:masked-b', 'phone:masked-b'] }),
  },
  {
    // 2 Dec, the owner's r56 list (Mog City r56 carries the engine's half: the lens rule over every dialogue shot, story cars
    // solid on foot, a video call's phone in front of the face, the trailer title card, the test drive's no-route fallback).
    // The world's half: Rosa rebuilt on the standard human (a whole tee, a cloth apron that follows her, her own arm hang;
    // cast/tools/anatomy-check.mjs PASS), Jake's watch worn from Mission 01 and a wordless second on the console's red drive
    // in Dana's call (no words changed), Det. Doug upright on his bar stool at Night Three, the line-up kept clear of the
    // cruiser. A story change with two bodies new to the draft (Rosa's desktop body and its phone copy); the migration waits
    // until both are in the server's private store, checked by their SHA-256. HW_R56_FROM is the world r55 sealed.
    // LINK ONLY as it was: hidden, unlisted and new_release untouched.
    id: '2026-12-02-hotel-week-r56',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R56_FROM, { story: true, bodies: ['glb:rosa', 'phone:rosa'] }),
  },
  {
    // 2 Dec, the owner's r57 list as classes (Mog City r57 carries the engine's half: Jake upright, Park's lids, the lens
    // rule on a phone's tall frame, painted views out of focus, night windows as rooms, the bought room's mirror and prints,
    // the chase frame by the car's width). The world's half: the hair class (Ocampo's painted cap and spike replaced by a
    // real card groom on his own head, his old cap paint a close-cropped hairline; Price's loose shard cards out and his
    // under-layer sunk under the cap; Park's hair and bun less glossy), Park's face (her jaw cap, no smile, her lids no longer
    // following her look down), the worst foreground blockers re-lensed (M13 avocado man, M12 the stock, M13 partners, M08
    // the door) and the title's key art without the stale MOG CITY door line, graded as a trailer frame. Nine private files
    // new to the draft (three bodies with their phone copies, the three key-art frames); the migration waits until every one
    // is in the server's private store, checked by its SHA-256. HW_R57_FROM is the world r56 sealed.
    // LINK ONLY as it was: hidden, unlisted and new_release untouched.
    id: '2026-12-02-hotel-week-r57',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R57_FROM, { story: true, bodies: ['glb:ocampo', 'phone:ocampo', 'glb:price', 'phone:price', 'glb:park', 'phone:park', 'art:title-land.webp', 'art:title-port.webp', 'art:title-fold.webp'] }),
  },
  {
    // 2 Dec, the owner: Hotel Week becomes GOONSTOWN, the flagship ("delete the name Hotel Week everywhere"; goonstown.com
    // comes here). Phase A (Mog City r58 carries the engine's half: one cutscene grade for the world, every set relit for it,
    // no walking anywhere, Jensen Wong's garage, the purple supercar, Oaktown's matte black coupe in place of the Monte Carlo
    // look-alike). The world's half: the title and the last act card GOONSTOWN, Act III opening on Jensen Wong (Jensen
    // Return's Jensen, CEO of Mega Corp) handing Jake the keys, every walk step cut, Act III's car legs at the wheel of the
    // purple supercar. Two private bodies new to the draft (Jensen's and its phone copy); it waits until both are in the
    // server's private store. Jensen Wong's lines and Jake's answers are ten clips new to the draft, from this build's
    // deploy/migrations/hotel-week/voice/ (each checked by its SHA-256). Then the game's words (title, tagline, blurb) are the record's, its cards (cover, wide, icon)
    // the record's GOONSTOWN cards from the private store (only where the row still has Hotel Week's, byte for byte), and
    // its address /g/goonstown (the old /g/hotel-week sends there for good, 301: next.config.ts). HW_R58_FROM is the world
    // r57 sealed. LINK ONLY as it was: hidden, unlisted and new_release untouched; the id, plays and voices stay.
    id: '2026-12-02-goonstown-r58',
    async: true,
    async run(db, path) {
      const sealed = await hwSealRecord(db, path, HW_R58_FROM, { story: true, bodies: ['glb:jensen', 'phone:jensen'], voices: true });
      return `${sealed}; ${hwGoonstown(db, path)}`;
    },
  },  {
    // 2 Dec, the owner on the live card: "low-res and blurry". The same card v4 (the same frame, the same lockup) at twice
    // the size: the wide and the cover 2560x1440, the icon 1024x1024 (they were 1280x720 and 512x512, shown larger than that
    // on a desktop and a retina screen). Private JPEGs read from data/storykit-private by their SHA-256 (it waits until all
    // three are there); each column is swapped only where the row still has card v4's bytes, as 2026-12-02-goonstown-r58
    // wrote them. Nothing else changes: link only as it was
    id: '2026-12-02-goonstown-cards-2k',
    run: (db, path) => goonCards2k(db, path),
  },
  {
    // 3 Dec, the owner on live r58: the title screen was still Hotel Week's (Jake by the Waymo in daylight, a red START).
    // r58.1's world: the title's key art in the Goonstown look (the card's garage, the purple supercar, Mandi and the Goon
    // Squad, mirrored for the lockup on the left; land, port and fold), GOONSTOWN in violet chrome over YAY AREA, CA, the
    // start pill violet (titleArt accent, look 'chrome', kick). Three private files new to the draft (the three frames,
    // webp); it waits until all three are in the server's private store, checked by their SHA-256. HW_R581_FROM is the
    // world 2026-12-02-goonstown-r58 sealed. LINK ONLY as it was. (Mog City r58.1 carries the engine's half: the calls'
    // faces and their connect time, Jake steady on a call, the chrome lettering)
    id: '2026-12-03-goonstown-r58-1',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R581_FROM, { story: true, bodies: ['art:title-land.webp', 'art:title-port.webp', 'art:title-fold.webp'] }),
  },
  {
    // 3 Dec, r59 (the owner's notes on r58.1): the supercar's two round lamp pods were gone from the car but drawn back on
    // its nose (in the game and so in the key art). The card at 2K and the title's three frames made again from card v4
    // with only the car's nose replaced (the same frame rendered with the pods gone); each card column swapped only where
    // the row still has r58.1's 2K card. Private JPEGs, by SHA-256, waited for
    id: '2026-12-03-goonstown-cards-r59',
    run: (db, path) => goonCardSwap(db, path, GOON_CARDS_R59, 'r59 card'),
  },
  {
    // 3 Dec, r59's world (HW_R59_FROM: what 2026-12-03-goonstown-r58-1 sealed): the title's three frames with the clean
    // nose (three private webps new to the draft), M13's footage scene opening on the laptop's two clips with Park beyond,
    // and the climax at the water's edge opening on a low wide under the dock floodlight. LINK ONLY as it was. (Mog City
    // r59 carries the engine's half: the exposure pass, dusk lit as dusk, the floodlight, the pods' fix, the sharp picture)
    id: '2026-12-03-goonstown-r59',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_R59_FROM, { story: true, bodies: ['art:title-land.webp', 'art:title-port.webp', 'art:title-fold.webp'] }),
  },
  {
    // 3 Dec, Goonstown Phase C1 (HW_C1_FROM: what 2026-12-03-goonstown-r59 sealed): Act II's "Fur Coat, June": Mandi Reyes
    // at the Clift's desk (Mandi's Revenge's Mandi, her own private body), the Goon Squad at the kerb (Kessler and Duke,
    // Duke a new forged body; the four Goons' trousers smoothed at the front), the first chase in Lucy's car with Mandi
    // shooting the Goon cars' tyres, Victor's plants, Mandi driving Jake home and to the clinic, the doorstep, Dana and
    // Mandi's three-way; the robotaxi ditched for Act II's rides but M08's escape and M10's bridge. New lines' clips from
    // this build's voice folder. LINK ONLY as it was. (Mog City C1 carries the engine's half: the passenger gunner, Lucy's
    // car, the Goon Squad's puffers and grins)
    id: '2026-12-03-goonstown-c1',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C1_FROM, { story: true, bodies: HW_C1_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown Phase C2 (HW_C2_FROM: what 2026-12-03-goonstown-c1 sealed): Act II's set piece, THE HYDE STREET JUMP
    // (M09: the grille and Mandi's secret, the van up Hyde St, over the crest at Filbert past a cable car, the Goon car's
    // crash and fire, the van into Pier 45 on its blue permit, the car's screen PARTNER ACCESS), and LUCY NAVARRO (a new
    // private body, her voice): her call with a calm voice behind her (M09), and Mandi's "You'd sell me for a quarter."
    // (M10). Mandi's barks as she shoots. New lines' clips from this build's voice folder. LINK ONLY as it was. (Mog City
    // C2 carries the engine's half: the set piece, the car in the air, the crash director's cue, the barks, the dash insert)
    id: '2026-12-03-goonstown-c2',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C2_FROM, { story: true, bodies: HW_C2_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown C2.1 (HW_C21_FROM: what 2026-12-03-goonstown-c2 sealed): the owner's Act I notes and the r6 sheet's.
    // Mandi's fur collar folded down off her face (her two private bodies), Lucy's and Det. Doug's arms at their sides
    // (their hang's elbow), the kerb's "Cute." and Jake's single from in front. LINK ONLY as it was. (Mog City C2.1 carries
    // the engine's half: the face key, the phone grip, the robotaxi with no boost, the night car light, the seated hold)
    id: '2026-12-03-goonstown-c21',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C21_FROM, { story: true, bodies: HW_C21_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown C3 (HW_C3_FROM: what 2026-12-03-goonstown-c21 sealed): Act I's final draft and Act II's next
    // pass. The owner-cast voices (ElevenLabs: Doug, Jake, Dana, Mandi, Lucy, Chief Che, Jay and the women in white; Act I
    // in whole-scene dialogue with its measured pauses), every voice recorded dry and placed live where it is heard; the
    // supporting cast's new faces (Dana, Victor, Park, Price, Ruiz, Jensen, Lucy; Che on his own body), Mandi's coat off
    // her face in every pose; Chief Che at the hearing, Duke unmasked, Jay and his crew (Whiteout, Rocky, Stitch) through
    // Acts II-III, Mandi's Act III on the dock. LINK ONLY as it was. (Mog City C3 carries the engine's half)
    id: '2026-12-03-goonstown-c3',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C3_FROM, { story: true, bodies: HW_C3_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown C3.1 (HW_C31_FROM: what 2026-12-03-goonstown-c3 sealed): the owner's notes from playing live Act I.
    // The opening without Room 1412's morning news and Dana's kitchen card (it opens on the noodle counter, the title,
    // then the leadership call); the owner's final Dana, round 3 (M01's call, M02 at the house: 28 clips, Jake and Doug in
    // the same takes); Dana's tee joined at the shoulders and Victor's neck as one skin (dana-t2b, victor-t2b); Det.
    // Doug's eyes, lashes, teeth and mouth at Jake's level (doug-c31); every body's elbows eased (no dead-straight arms).
    // LINK ONLY as it was. (Mog City C3.1 carries the engine's half: eye contact, subtitles off by default, the Low Sun
    // crash without fire, the patrol car at night, the phone wrapped, the framing guard)
    id: '2026-12-03-goonstown-c31',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C31_FROM, { story: true, bodies: HW_C31_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown C3.1.1 (HW_C311_FROM: what 2026-12-03-goonstown-c31 sealed), the owner's live notes, the hotfix: the
    // robbery's gunshot heard on its cut and M10's two shots (a shot's `bang`), Det. Doug's face at rest (lids, mouth
    // corners, brows: cast face), Mandi on Mandi's Revenge's own body with her coat's cool glow, Park on her forged body
    // (park-t2's head is never drawn), the goons' balaclavas plain black. LINK ONLY as it was. (Mog City C3.1.1 carries the engine's half: Jake
    // still and grounded over Victor, Doug's crouch, the gunshot sound, the countdown only while driving)
    id: '2026-12-03-goonstown-c311',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C311_FROM, { story: true, bodies: HW_C311_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown C3.1.2 (HW_C312_FROM: what 2026-12-03-goonstown-c311 sealed), for the owner's review of the women:
    // the crew on their ship bodies (Whiteout, Rocky, Stitch) and Lucy's, the white knit balaclava the crew's default,
    // Rocky unmasked at the dock for her lines and Mandi's fight. LINK ONLY as it was.
    id: '2026-12-03-goonstown-c312',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C312_FROM, { story: true, bodies: HW_C312_BODIES, voices: true }),
  },
  {
    // 3 Dec, Goonstown C3.2 (HW_C32_FROM: what 2026-12-03-goonstown-c312 sealed): the owner's notes. Victor much slimmer
    // (victor-c32) and flat and still on the floor once he is shot; the shoulder seams of the
    // forge women's tee fixed in the cloth (rosa, priya, brandt -c32), Ocampo's shirt whole (ocampo-c32); M01's call with nine new lines, re-performed
    // whole, and the dead-air fills (the drives talked through, the voicemail, the radio on Folsom), a shorter fight you
    // only survive; the six framing beats per shot; the title's key art re-rendered at 3840 (Mandi on her own body, glowing white, the goons' balaclavas plain). LINK ONLY as it was. (Mog City C3.2 carries the engine's half: the
    // quiet cut on a long silent drive, no speaker over another's line, the body on the floor held still)
    id: '2026-12-03-goonstown-c32',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C32_FROM, { story: true, bodies: HW_C32_BODIES, voices: true }),
  },
  {
    // 4 Dec, Goonstown C3.3 (HW_C33_FROM: what 2026-12-03-goonstown-c32 sealed): the lead's pass-derailers and the owner's
    // 3 Dec notes. Jay in M11's rain scenes (the story's Boyd: the world named him by a name no cast member answered to);
    // the robbery's men and the Act II men all black, the plain black balaclava, round dark goggles, the compact SMG on a
    // sling (two-handed at the chest at the robbery); six rides talked through (the dead air: Hyde Street, the dock, SoMa,
    // the hotel, the bridge, the raid), 26 new clips. LINK ONLY as it was. No private file is new (Mog City C3.3 carries
    // the engine's half: Jay's mouth, the goon's kit, the one grade across play and scenes, the speaker check)
    id: '2026-12-04-goonstown-c33',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C33_FROM, { story: true, bodies: HW_C33_BODIES, voices: true }),
  },
  {
    // 4 Dec, Goonstown C3.3: the game's cards (cover, wide, icon) from the title's 3840 key art (C3.2's), in place of r59's
    // (the old key art); only where the row still has r59's bytes. The three JPEGs are private files (release/private-c33-new)
    id: '2026-12-04-goonstown-cards-c33',
    run: (db, path) => goonCardSwap(db, path, GOON_CARDS_C33, 'C3.3 card'),
  },
  {
    // 4 Dec, Goonstown C3.4 (HW_C34_FROM: what 2026-12-04-goonstown-c33 sealed): Mandi on Mandi's Revenge's hero path (no
    // cover dye, no chin tilt), lit as a hero (her fur's own white, a rim, her face's key), on longer lenses close; Det. Doug's
    // neck one skin with his head; Mandi in the picture at M08's kerb and M09's florist; the dead air filled (52 new clips:
    // the port gate, the market ride, the station, the dock, the raid with Ruiz's own new voice, Mercer's door, the clinic
    // kerb, the Waymo to Park, the paint booth); the climax at the water's edge with its lines, slow motion and punch-ins, the
    // rain fight talked through (the pack's fight barks, the gate's C3.4 schema). LINK ONLY as it was. Two private files new: Mandi's sleeveless coat (HW_C34_BODIES)
    id: '2026-12-04-goonstown-c34',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C34_FROM, { story: true, bodies: HW_C34_BODIES, voices: true }),
  },
  {
    // 4 Dec, Goonstown C3.4: the game's cover and wide, the owner's call: C3.3's own titled card with its tagline taken off
    // (release/art-c34-c33notag), in place of C3.3's; only where the row still has C3.3's bytes. The JPEG is a private file
    // (release/private-c34-new); the cover and the wide are the same image. The icon stays C3.3's (not swapped)
    id: '2026-12-04-goonstown-cards-c34',
    run: (db, path) => goonCardSwap(db, path, GOON_CARDS_C34, 'C3.4 card'),
  },
  {
    // 5 Dec, Goonstown C4 (HW_C4_FROM: what 2026-12-04-goonstown-c34 sealed): Story v2, the whole game. Act II: the Female
    // Goon Squad (Whiteout, Rocky, Stitch) take Dana; Doug's wild goose chase by radio and FaceTime (the taunt calls, the
    // timed drives, the puzzle call and its replay), the rampages R2-R5 with real gunfire, the avocado calling card, the
    // chime through the wall of 1412. Act III: the rescue next door in 1413, the women caught and UNMASKED by Doug's task
    // force (his cover holds), Stitch's flip, Rocky's breakout for the dock; Jenna everywhere. 469 new clips (the v2 voices).
    // LINK ONLY as it was. No private body new (HW_C4_BODIES); Mog City C4 carries the engine's half (the Act II and III steps)
    id: '2026-12-05-goonstown-c4',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C4_FROM, { story: true, bodies: HW_C4_BODIES, voices: true }),
  },
  {
    // 5 Dec, Goonstown C4: the card fix live has had since C3.4 (GOON_CARDS_C4): the wide its own bytes, never the cover's
    // (the site titled it a second time), and C3.3's icon back; only where the row has C3.4's or the site's titled frames
    id: '2026-12-05-goonstown-cards-c4',
    run: (db, path) => goonCardSwap(db, path, GOON_CARDS_C4, 'C4 card'),
  },
  {
    // 5 Dec, Goonstown C4.1 (HW_C41_FROM: what 2026-12-05-goonstown-c4 sealed): the owner's live play of C4 and the polish
    // pass. The opening's noodle counter (Doug and the chef) cut: Doug met alone on Hyde Street at dawn, the same two voiced
    // lines. Jake on a slimmer body (the belly and the tee's front taken in: HW_C41_BODIES, his two private bodies new).
    // The pack's lenses: Doug's kerb lines at the Halcyon, the doorstep's Jake singles, the terrace, the dock's fence, the
    // yard's opener; the robbers' SMG two-handed at the chest. LINK ONLY as it was; no new clip. Mog City C4.1 carries the
    // engine's half (arms after a ride, riders inside the car, the women's hero shot, the lens class)
    id: '2026-12-05-goonstown-c41',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C41_FROM, { story: true, bodies: HW_C41_BODIES, voices: true }),
  },
  {
    // 5 Dec, Goonstown C4.2 (HW_C42_FROM: what 2026-12-05-goonstown-c41 sealed): the owner's morning play of C4.1. Jake's
    // hands back (C4.1's trim had pulled his hands 21 cm into his hips: HW_C42_BODIES, his two private bodies new); the
    // robbers' SMG two-handed within the arms' reach. LINK ONLY as it was; no new clip. Mog City C4.2 carries the engine's
    // half (riders' heads under every roof, the lips in time with the voice's own pauses)
    id: '2026-12-05-goonstown-c42',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C42_FROM, { story: true, bodies: HW_C42_BODIES, voices: true }),
  },
  {
    // 5 Dec, Goonstown C4.3 (HW_C43_FROM: what 2026-12-05-goonstown-c42 sealed): the owner's play of C4.2. Jake's car
    // IDENTICAL to Oaktown's Blackout (fleetCar muscle-car, matte black: Mog City C4.3 wears it on San Francisco); R1's
    // crash-and-switch on (the blue Oaktown's debut); Price's chest (HW_C43_BODIES, his two private bodies new: the clothing
    // layers pushed apart). LINK ONLY as it was; no new clip
    id: '2026-12-05-goonstown-c43',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C43_FROM, { story: true, bodies: HW_C43_BODIES, voices: true }),
  },
  {
    // 5 Dec, Goonstown C4.4 (HW_C44_FROM: what 2026-12-05-goonstown-c43 sealed): the owner's notes on C4.3. Chief Che's chest
    // and crown (che-t2h: a made shirt drawn in under his lapels, his collar stars, the scan's hair off for a grey crop) and
    // Det. Doug's neck (his body's skin toned to the MetaHuman head's): HW_C44_BODIES. LINK ONLY as it was; no new clip.
    // Mog City C4.4 carries the engine's half (Jake's hands still on Victor, the coupe black at dusk, Jay's collar)
    id: '2026-12-05-goonstown-c44',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C44_FROM, { story: true, bodies: HW_C44_BODIES, voices: true }),
  },
  {
    // 5 Dec, Goonstown C4.4 cards (GOON_CARDS_C44): the owner's new thumbnail ("let's replace current thumbnail with the image
    // attached"): his GOONSTOWN / YAY AREA, CA key art (Jenna, the purple G-Wagon, the three women) as the cover, and the
    // same picture as the wide in its own bytes (never the cover's: titleStoryArt would title it again). The icon unchanged
    id: '2026-12-05-goonstown-cards-c44',
    run: (db, path) => goonCardSwap(db, path, GOON_CARDS_C44, 'C4.4 card'),
  },
  {
    // 5 Dec, Goonstown C4.7 (HW_C47_FROM: what 2026-12-05-goonstown-c44 sealed): the owner's Act II notes on C4.4. Jenna
    // polished (mandi-c35: a black satin bustier over the painted bra, the fur coat smoothed in a cream fibre, the hair a
    // warmer platinum, glassy lenses) and Det. Doug's face (doug-c47: his MetaHuman face less orange, the throat's red band
    // gone): HW_C47_BODIES. LINK ONLY as it was; no new clip. Mog City C4.7 carries the engine's half (the timed drive's
    // clock waits till he can drive; the squad women's white gloves and hands in their laps; crisper leather)
    id: '2026-12-05-goonstown-c47',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C47_FROM, { story: true, bodies: HW_C47_BODIES, voices: true }),
  },
  {
    // 5 Dec, Goonstown C4.7b (HW_C47B_FROM: what 2026-12-05-goonstown-c47 sealed): the owner, "fix Jenna's hair too". Her
    // hair fuller (its cards cut at alpha 0.2, an inner layer a shade darker), a golden platinum with soft lowlights and a
    // little sheen (mandi-c35, HotelWeek/cast/mandi/c47/jenna-polish.mjs): HW_C47B_BODIES. LINK ONLY as it was; no new clip
    id: '2026-12-05-goonstown-c47b',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C47B_FROM, { story: true, bodies: HW_C47B_BODIES, voices: true }),
  },
  {
    // 5 Dec, Homecoming Code (gamemog.com/g/homecoming-code, the owner's own Toms River story): "Dan needs to be Jay ...
    // taller and muscler, wide shoulder", the car "Generic Supercar 'Cheetah'", "Doug shoulders and arm need major work".
    // deploy/migrations/homecoming-code/record.json: the world edited from 9fb980e4de4b (kept as was-), Jay's body, Doug's
    // reshaped bodies and the 8 lines that say Jay's name on their new clips (HotelWeek/homecoming/build-world.mjs). Its
    // listing and its pack as they were; the car the Mog City engine's Cheetah (wagmi/storyrun/glbcar.js)
    id: '2026-12-05-homecoming-code-jay',
    async: true,
    run: (db, path) => storyEditRecord(db, path, 'homecoming-code'),
  },
  {
    // 5 Dec, Homecoming Code, the owner on its cover: "let's use this one but remove the big post obstructing the shot".
    // deploy/migrations/homecoming-code-2: Jay's hands out with his arms (they sank into his thigh on the cover), the
    // world otherwise as 2026-12-05-homecoming-code-jay made it (from b9d554f2fa77, kept); its cover and icon the stand
    // by the Cheetah taken again with the street's posts out of the shot (Mog City index.js standShot), and its Jump In
    // headshot Jay's (was Dan's)
    id: '2026-12-05-homecoming-code-cover',
    async: true,
    run: (db, path) => storyEditRecord(db, path, 'homecoming-code-2'),
  },
  {
    // 7 Dec, Goonstown C5 (HW_C5_FROM: what 2026-12-05-goonstown-c47b sealed): the owner's notes. The title's key art the
    // owner's purple G-Wagon picture (it flashed the old purple-supercar art on the tap to play; its own lettering faded
    // into the wall, the engine letters it): HW_C5_BODIES. Det. Doug out of the opening (aerials, title, then straight to
    // the Mega Corp call); his eyes calmer and his walk upright; the robber's support arm; Mercer's throat covered by a
    // band in his jacket's grey-blue; the hotel-window waits shorter. LINK ONLY as it was; no new clip
    id: '2026-12-07-goonstown-c5',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C5_FROM, { story: true, bodies: HW_C5_BODIES, voices: true }),
  },
  {
    // 7 Dec, Goonstown C5.1 (HW_C51_FROM: what 2026-12-07-goonstown-c5 sealed), the owner: "fix Doug's neck seam" ->
    // "Rebuild the join". Det. Doug's body and phone body new (HW_C51_BODIES): his forged body's own neck, which poked
    // through the MetaHuman head's skin in a jagged dark line across his throat as he talked and turned, drawn in under the
    // head (HotelWeek/cast/jake-c41/necktuck.mjs), and the head's skin map's pale pink foot band given the neck's own colour
    // and grain (dougthroat.mjs). The world otherwise as C5; LINK ONLY as it was; no new clip
    id: '2026-12-07-goonstown-c51',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C51_FROM, { story: true, bodies: HW_C51_BODIES, voices: false }),
  },
  {
    // 7 Dec, Goonstown C5.2 (HW_C52_FROM: what 2026-12-07-goonstown-c51 sealed), the owner's notes after playing C5.1. Jenna
    // re-made (HW_C52_BODIES, HotelWeek/cast/c52/jenna-c52.mjs on mandi-c34): the black bustier gone for a white triangle
    // string bikini (fabric lifted off her skin, the scan's painted bra and bottom taken off the skin map), the coat white fur
    // again (soft facets, fur shells, a fringe on its open edges, its sawtooth edges straightened, slimmer at the sides and back,
    // clear of her hands), her hair one blonde (no grey cap seam), her teeth no longer self-lit. The world: every police car a
    // scene parks or a chase sends is the marked interceptor (world.policeCar), Jenna's coat lift and rim softer (no ghost
    // glow). Engine-side in the same release (MogCity goonstown-c52): the watch, the worn car's boost plume, Jay's puffer
    // sleeves. LINK ONLY as it was; no new clip
    id: '2026-12-07-goonstown-c52',
    async: true,
    // (C5.3's build: this build's record is C5.3's, not C5.2's; C5.2 never went out alone. Where this runs, C5.3's own
    // migration below seals from C5.1 or C5.2, whichever the game plays: here a note only)
    run: () => 'superseded by 2026-12-07-goonstown-c53 (this build carries C5.3)',
  },
  {
    // 7 Dec, Goonstown C5.3, the owner's round-3 notes and the coordinator's M09 note, on top of C5.2 and the live C5.1.1
    // engine hotfix. Jenna's coat white (HW_C53_BODIES, HotelWeek/cast/c53/coatwhite.mjs on mandi-c52: the scan's baked
    // shading taken out of the coat's vertex colours, its maps neutral, the fringe white; mesh untouched). The world: every
    // body's clothes worn 'cloth-smooth', Jenna's coat 'fur-white' with 'hero-glam-hair' (no rim on the coat). Engine-side
    // (MogCity goonstown-c53): standing/arms/seated posture, the seated coat folded and drivers lower under the roof, Jay's
    // collar fitted to his neck. From C5.1's world (live) or C5.2's, whichever the game plays (HW_C53_FROM). LINK ONLY as
    // it was; no new clip
    id: '2026-12-07-goonstown-c53',
    async: true,
    // (C5.4's build: where C5.3 never went out, this seals C5.1's (or C5.2's) world straight to this build's record, C5.4's,
    // with C5.4's new bodies too; where it did, it has run already and C5.4's own migration below moves the game on)
    run: async (db, path) => { let last = null; for (const from of HW_C53_FROM) { last = await hwSealRecord(db, path, from, { story: true, bodies: [...HW_C53_BODIES, ...HW_C54_BODIES, ...HW_C541_BODIES, ...HW_C55_BODIES], voices: false }); if (!/^left alone: \/g\/[^ ]+ plays /.test(String(last))) return last; } return last; },
  },
  {
    // 8 Dec, Goonstown C5.4, the owner's round-5 notes on top of C5.3 (overnight): Jake's tee let out straight (jake-c54),
    // Jensen Wong's shirt front a clean white shirt and black tie (jensen-c54), Mr. Hoang's collar slit (noodle-owner-c54), Sal and Auntie on a relaxed idle (their crossed arms clipped)
    // (HW_C54_BODIES, HotelWeek/cast/c54/). Engine-side (MogCity goonstown-c54): the traffic's police cruisers the
    // interceptor, the purple supercar's finish, fur shells on Jenna's coat, the cloth's weave, the women's skin under the
    // outfit, the MEGA 7's driver on its floor, no subtitles. From C5.3's world (HW_C54_FROM). LINK ONLY as it was; no new clip
    id: '2026-12-08-goonstown-c54',
    async: true,
    // (C5.4.1's build: where C5.4 never went out, this seals C5.3's world straight to this build's record, C5.4.1's, with the
    // hotfix's body too; where it did, it has run already and C5.4.1's own migration below moves the game on)
    run: (db, path) => hwSealRecord(db, path, HW_C54_FROM, { story: true, bodies: [...HW_C54_BODIES, ...HW_C541_BODIES, ...HW_C55_BODIES], voices: false }),
  },
  {
    // 8 Dec, Goonstown C5.4.1, a hotfix on live C5.4 (the owner: "Sal is missing an arm", "Auntie too", "Sal left hand is
    // missing", Hoang's hair): on the big bodies (Sal, Auntie, Mr. Hoang) Dan's idle, talk and folded-arms let-go swung the upper
    // arms inside the torso. They keep their folded arms with both hands on top (idle 'arms', talk: false, fidget: false,
    // foldHands 'top'; Hoang's raised onto his chest, foldAt 0.13; engine goonstown-c541); Sal's idle hang 14 deg out.
    // Mr. Hoang's hair a short neat silver cut of strand cards (the owner's option A) over the C5.4 crop, the C5.4 collar fix
    // kept (noodle-owner-c541, HotelWeek/cast/c541/, cast/c55/hoangcards.mjs). From C5.4's world (HW_C541_FROM). LINK ONLY as
    // it was; no new clip
    id: '2026-12-08-goonstown-c541',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C541_FROM, { story: true, bodies: [...HW_C541_BODIES, ...HW_C55_BODIES], voices: false }),
  },
  {
    // 8 Dec, Goonstown C5.5, the owner's C5.5 notes on top of C5.4.1: Jenna's neck re-toned and its normals rebuilt, her hair's
    // strands separated (mandi-c55); Jensen Wong's shirt front a clean white shirt and tie, his scalp silver under the hair, his
    // jacket smoothed (jensen-c55), and his and four others' lips given their own parting (cast face.fix: the mouth opens);
    // Dana holds her seated pose while she talks seated (talk 'stand'). Engine-side (MogCity goonstown-c55): the women's warm
    // faces, the supercar's real paint. From C5.4.1's world (HW_C55_FROM). LINK ONLY as it was; no new clip
    id: '2026-12-08-goonstown-c55',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C55_FROM, { story: true, bodies: HW_C55_BODIES, voices: false }),
  },
  {
    // 8 Dec, Goonstown C5.5.1 hotfix (the owner on live C5.5: Junie "has no arms" in the kidnap room): Junie's hands placed in
    // M11's shop, booth and booth-1 (both forearms in front of him at his phone, the elbows out; raised for the picture), the
    // world only (HotelWeek/tools/c551/world-c551.py). No new body, clip or voice. From C5.5's world (HW_C551_FROM). LINK ONLY
    id: '2026-12-08-goonstown-c551',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C551_FROM, { story: true, bodies: [], voices: false }),
  },
  {
    // 8 Dec, Goonstown C5.5.2 hotfix (the owner: two Jakes in the car at the train tracks): M07's rampage r4 had Jake as its own
    // passenger (with a 'playAs' the engine does not have: he drove too); its passenger is Det. Doug (HotelWeek/tools/c552/
    // world-c552.py). With it: M10's fog ride in Jenna's MEGA 7 and the four rewritten lines (their clips, voices), the missions'
    // default car the story's ride (Junie's hands left as C5.5.1's: the owner), and Mrs. Navarro behind the desk with her arms folded in a new
    // body (lucy-c552: her neck under the head's stepped edge in the head's own skin colour; HW_C552_BODIES). From C5.5.1's
    // world (HW_C552_FROM). LINK ONLY
    id: '2026-12-08-goonstown-c552',
    async: true,
    run: (db, path) => hwSealRecord(db, path, HW_C552_FROM, { story: true, bodies: HW_C552_BODIES, voices: true }),
  },
  {
    // 7 Dec, Homecoming Code, the owner: "fix Doug's shoulder flap". deploy/migrations/homecoming-code-3: Doug Halloran's
    // suit sleeves' fins (triangles bound wholly to his upper arms that stood out from the shoulder as he moved) pulled in
    // (HotelWeek/tools/sleevefin.mjs on doug-final), his body and phone body new; the world otherwise as
    // 2026-12-05-homecoming-code-cover made it (from e3897719953d, kept). Only the two new files ride in the record: every
    // other file the world names the draft already holds. Its cards as they were
    id: '2026-12-07-homecoming-code-doug',
    async: true,
    run: (db, path) => storyEditRecord(db, path, 'homecoming-code-3'),
  },
];

/**
 * (2026-11-28-mandis-revenge-art) Mandi's Revenge's art: `now` in place of `was`, the files an earlier migration put in
 * each column (2026-11-27-mandis-revenge: the cover, the icon and, as the wide, the bridge jump; -thumb and -thumb-2:
 * cover B as the wide). scripts/mandis-revenge-art-check.ts holds the new card to the platform's lockup.
 */
export const MR_ART = {
  was: { cover: ['mandis-revenge-cover-2.jpg', 'mandis-revenge-cover.jpg'], art_wide: ['mandis-revenge-wide-4.jpg', 'mandis-revenge-wide-3.jpg', 'mandis-revenge-wide-2.jpg', 'mandis-revenge-wide.jpg'], art_icon: ['mandis-revenge-icon-2.jpg', 'mandis-revenge-icon.jpg'] },
  now: { cover: 'mandis-revenge-cover-3.jpg', art_wide: 'mandis-revenge-wide-5.jpg', art_icon: 'mandis-revenge-icon-3.jpg' },
};
export function mrArt(db) {
  const was = Object.fromEntries(Object.entries(MR_ART.was).map(([k, names]) => [k, names.map(file)]));
  const now = Object.fromEntries(Object.entries(MR_ART.now).map(([k, name]) => [k, file(name)]));
  if (Object.values(was).flat().some((b) => !b) || Object.values(now).some((b) => !b)) throw new Error('deploy/migrations/mandis-revenge-{cover,cover-2,cover-3,wide,wide-2,wide-3,wide-4,wide-5,icon,icon-2,icon-3}.jpg are not all in this build');
  for (const [k, b] of Object.entries(now)) if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`the new ${k} is not a JPEG`);
  // (a wide that is the cover byte for byte reads as a plain frame: titleStoryArt would letter it again, over its lettering)
  if (now.art_wide.equals(now.cover)) throw new Error('the new wide is the cover byte for byte');
  const row = db.prepare("SELECT id, slug, cover, art_icon, art_wide FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'mandis-revenge' AND json_extract(meta, '$.storykit.showcase') = 1").get();
  if (!row) throw new Error('waiting: Mandi\'s Revenge is not in this database yet (2026-11-27-mandis-revenge)');
  const same = (a, b) => a != null && Buffer.from(a).equals(b);
  const keys = Object.keys(now);
  if (keys.every((k) => same(row[k], now[k]))) return `already there: /g/${row.slug} has its art in the platform's lettering`;
  const swap = keys.filter((k) => was[k].some((b) => same(row[k], b)));
  if (!swap.length) return `left alone: /g/${row.slug}'s art is not what its migrations wrote`;
  const r = db.prepare(`UPDATE games SET ${swap.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((k) => now[k]), row.id);
  if (r.changes !== 1) throw new Error(`/g/${row.slug} could not be updated`);
  const kept = keys.filter((k) => !swap.includes(k) && !same(row[k], now[k]));
  return `/g/${row.slug}: its art in the platform's lettering: ${swap.join(', ')}${kept.length ? `; left alone: its ${kept.join(', ')} (changed since)` : ''}`;
}

/** (2026-11-28-mandis-revenge-base) the games row's meta.storykit.base = the sealed record's, when it plays that world. */
export function mrSyncBase(db, path, keys = ['base']) {
  const rec = file('mandis-revenge-story.json');
  if (!rec) throw new Error('waiting: deploy/migrations/mandis-revenge-story.json is not in this build');
  const R = JSON.parse(rec.toString('utf8'));
  const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'mandis-revenge' AND json_extract(meta, '$.storykit.showcase') = 1").get();
  if (!g) return 'left alone: Mandi\'s Revenge is not in this database';
  const meta = JSON.parse(g.meta ?? '{}');
  const base = R.meta?.storykit?.base;
  if (!base?.hometown) throw new Error('mandis-revenge-story.json names no hometown base');
  if (meta.storykit?.world !== R.world.hash) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${R.world.hash.slice(0, 12)}`;
  const was = meta.storykit?.base?.cityBuild, wasLock = meta.storykit?.hometown?.compiler;
  const same = keys.every((k) => JSON.stringify(meta.storykit?.[k]) === JSON.stringify(R.meta.storykit[k]));
  if (same) return `already there: /g/${g.slug} on ${base.cityBuild}`;
  for (const k of keys) if (!R.meta.storykit[k]) throw new Error(`mandis-revenge-story.json names no storykit.${k}`);
  const next = { ...meta, storykit: { ...meta.storykit, ...Object.fromEntries(keys.map((k) => [k, R.meta.storykit[k]])) } };
  const r = db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify(next), g.id);
  if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
  return `/g/${g.slug}: town pin ${keys.join('+')}: ${was} / ${wasLock} -> ${base.cityBuild}`;
}

/**
 * Seal Mandi's Revenge's record (deploy/migrations/mandis-revenge-story.json) over the world FROM its game plays now:
 * 2026-11-27-mandis-revenge-voice (FROM = MR_VOICE_FROM) and 2026-11-28-mandis-revenge-dialogue (MR_DIALOGUE_FROM).
 * `take`: meta.storykit keys copied from the record's meta (else only the world, the pack and the module change).
 * `only`: a body-only seal (2026-11-28-mandis-revenge-jay56): no clip may be new and exactly these bodies must change.
 */
async function mrSealRecord(db, path, FROM, { take = [], only = null, story = false, text: withText = false } = {}) {
  if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
  const rec = file('mandis-revenge-story.json'), worldBytes = file('mandis-revenge/world.json');
  if (!rec || !worldBytes) throw new Error('deploy/migrations/mandis-revenge-story.json or mandis-revenge/world.json is not in this build');
  const R = JSON.parse(rec.toString('utf8'));
  if (R.v !== 1 || R.slug !== 'mandis-revenge' || R.pack?.id !== 'mandis-revenge' || R.meta?.storykit?.showcase !== true || !Array.isArray(R.files)) throw new Error('mandis-revenge-story.json is not the Mandi\'s Revenge showcase');
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('mandis-revenge/world.json is not the record\'s world');
  const text = worldBytes.toString('utf8'), W = JSON.parse(text);
  if (W.id !== 'mandis-revenge' || !W.voice?.clips || !Object.keys(W.voice.clips).length) throw new Error('mandis-revenge/world.json is not the voiced runner world');

  const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'mandis-revenge' AND json_extract(meta, '$.storykit.showcase') = 1").get();
  if (!g) throw new Error('waiting: Mandi\'s Revenge is not in this database yet (2026-11-27-mandis-revenge)');
  if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
  const meta = JSON.parse(g.meta ?? '{}');
  if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
  if (meta.storykit?.world !== FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${FROM.slice(0, 12)}`;
  const { StoryStore, LIMITS } = await storykit();
  const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
  const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
  if (!d) throw new Error('Mandi\'s Revenge\'s kept store draft is not in the store');
  if (d.world !== FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${FROM.slice(0, 12)}`;
  // (every file the world names that the draft does not hold, read and checked before anything is written: each
  // clip from this build; each changed body from this build (the side cast) or the private store (Mandi, Jay))
  const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND hash = ? AND name = ?');
  const CLIP = /^deploy\/migrations\/mandis-revenge\/voice\/([0-9a-f]{8}-[0-9a-f]{8})\.ogg$/;
  const SCORE = /^deploy\/migrations\/mandis-revenge\/score\/([a-z0-9][a-z0-9-]*)\.ogg$/;
  const BODY = /^deploy\/migrations\/mandis-revenge\/cast\/([a-z0-9-]+)\.glb$/;
  const PRIV = join(dirname(resolve(path)), 'storykit-private');
  const clips = [], bodies = [];
  for (const f of R.files) {
    if (has.get(d.id, f.hash, f.name)) continue;
    if (f.kind === 'glb') {
      const priv = String(f.src) === `private:${f.hash}.glb`, m = BODY.exec(String(f.src));
      if (f.ext !== 'glb' || !/^[0-9a-f]{64}$/.test(f.hash) || !(priv || (m && m[1] === f.name))) throw new Error(`mandis-revenge-story.json: a bad body (${f.name})`);
      const at = priv ? join(PRIV, `${f.hash}.glb`) : f.src;
      if (!existsSync(at)) throw new Error(priv ? `waiting: the private body ${f.name} (${f.hash.slice(0, 12)}) is not in ${PRIV} yet` : `${f.src} is not in this build`);
      const b = readFileSync(at);
      if (sha(b) !== f.hash || b.length !== f.bytes || b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${priv ? `the private body ${f.name}` : f.src} is not the body the world names`);
      bodies.push({ f, bytes: b });
      continue;
    }
    // (the film score's cues are files of the draft too: `score-<cue file>`, kind voice, meta.score)
    const sc = SCORE.exec(String(f.src));
    const m = sc ? [null, `score-${sc[1]}`] : CLIP.exec(String(f.src));
    if (f.kind !== 'voice' || !m || f.name !== `${m[1]}.ogg` || f.ext !== 'ogg' || !/^[0-9a-f]{64}$/.test(f.hash)) throw new Error(`the store draft does not hold ${f.name} (${String(f.hash).slice(0, 12)}): a bad clip`);
    if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
    const b = readFileSync(f.src);
    if (sha(b) !== f.hash || b.length !== f.bytes || b.subarray(0, 4).toString('latin1') !== 'OggS') throw new Error(`${f.src} is not the clip the world names`);
    if (b.length > LIMITS.voice.each) throw new Error(`${f.src} is ${b.length} bytes, over a clip's ${LIMITS.voice.each}`);
    clips.push({ f, bytes: b });
  }
  if (only) {
    const changed = bodies.map((c) => c.f.name).sort().join(','), want = [...only].sort().join(',');
    if (clips.length || changed !== want) throw new Error(`the record is not a body-only change of ${want}: ${clips.length} clips and the bodies ${changed || 'none'} are new to the store draft`);
  } else if (story) {
    // (a story-only change, release r49: the world's steps and lines, every clip and body of it already in the store draft)
    if (clips.length || bodies.length) throw new Error(`the record is not a story-only change: ${clips.length} clips and ${bodies.length} bodies (${bodies.map((c) => c.f.name).join(", ") || "none"}) are new to the store draft`);
  } else if (!clips.length) throw new Error('the record names no clip the store draft lacks: it is not the voiced world');
  const named = new Set(R.files.map((f) => f.hash));
  for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
  if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
  const blobs = [[R.world.hash, 'json', worldBytes], ...clips.map((c) => [c.f.hash, 'ogg', c.bytes]), ...bodies.map((c) => [c.f.hash, 'glb', c.bytes])], fresh = blobs.filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
  if (s.used() + fresh.reduce((n, [, , b]) => n + b.length, 0) > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for Mandi\'s Revenge\'s voices');
  for (const [h, ext, b] of fresh) {
    const p = s.blobPath(h, ext);
    if (!(existsSync(p) && sha(readFileSync(p)) === h)) {
      mkdirSync(dirname(p), { recursive: true });
      const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
      writeFileSync(tmp, b); renameSync(tmp, p);
    }
  }
  const t = Date.now(), old = d.pack;
  const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(FROM)?.bytes ?? 0;
  // (the body rows a changed body replaces, as they are now: put back if the games row cannot be updated)
  const oldBodies = bodies.map((c) => s.db.prepare("SELECT * FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").get(d.id, c.f.name) ?? { name: c.f.name });
  s.db.exec('BEGIN');
  try {
    for (const [h, ext, b] of blobs) s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(h, ext, b.length, t);
    const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
    row.run(d.id, `was-${FROM}.json`, FROM, oldBytes, t);
    row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
    const clip = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'voice', ?, ?, 'ogg', ?, ?, 0, ?)");
    for (const c of clips) clip.run(d.id, c.f.name, c.f.hash, c.f.bytes, c.f.meta ? JSON.stringify(c.f.meta) : null, t);
    // (a changed body replaces the draft's row of the same name: the old blob stays, still served to the old world)
    const body = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'glb', ?, ?, 'glb', ?, NULL, 0, ?)");
    for (const c of bodies) body.run(d.id, c.f.name, c.f.hash, c.f.bytes, t);
    s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
    s.db.exec('COMMIT');
  } catch (e) { s.db.exec('ROLLBACK'); throw e; }
  try {
    // (only the world and the module: the row's words and art stay)
    const next = { ...meta, ...(withText ? { tagline: R.meta.tagline ?? meta.tagline, blurb: R.meta.blurb ?? meta.blurb } : {}), storykit: { ...meta.storykit, ...Object.fromEntries(take.filter((k) => k in (R.meta.storykit ?? {})).map((k) => [k, R.meta.storykit[k]])), pack: d.id, world: R.world.hash } };
    const r = withText ? db.prepare('UPDATE games SET meta = ?, code = ?, tagline = ?, blurb = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, R.meta.tagline ?? next.tagline, R.meta.blurb ?? next.blurb, g.id) : db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
    if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
  } catch (e) {
    // (the games row is rolled back with the transaction; the store draft goes back to the world and pack it had)
    try {
      s.db.exec('BEGIN');
      s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(FROM, oldBytes, d.id);
      s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${FROM}.json`);
      for (const c of clips) s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'voice' AND name = ?").run(d.id, c.f.name);
      for (const c of clips) s.db.prepare('DELETE FROM files WHERE draft_id = ? AND kind = ? AND name = ? AND hash = ?').run(d.id, c.f.kind, c.f.name, c.f.hash);
      for (const b of oldBodies) {
        if (b.hash) s.db.prepare("UPDATE files SET hash = ?, bytes = ?, at = ? WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(b.hash, b.bytes, b.at, d.id, b.name);
        else s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'glb' AND name = ?").run(d.id, b.name);
      }
      s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, FROM, d.id);
      s.db.exec('COMMIT');
    } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
    throw e;
  }
  return `/g/${g.slug} (hidden as it was): plays ${R.world.hash.slice(0, 12)} (was ${FROM.slice(0, 12)}, kept) in store draft ${d.id}; ${clips.length} voice clips added${bodies.length ? `, ${bodies.length} bodies changed (${bodies.map((c) => c.f.name).join(', ')})` : ''}`;
}

/**
 * Mandi's Revenge's voices (2026-11-27-mandis-revenge-voice): the world it replaces, what 2026-11-27-mandis-revenge
 * sealed (the unvoiced record's, every line a subtitle).
 */
export const MR_VOICE_FROM = '0cb6f588cba073cdd52e77ea52f1bdf7b5a5f162d2a5acad8a12213092639aec';
/**
 * Mandi's Revenge's dialogue pass (2026-11-28-mandis-revenge-dialogue): the world it replaces, what gamemog.com plays
 * after release r43 (2026-11-27-mandis-revenge-voice's record, re-pinned to production's Chicago htc-0.15.1-hg1-b60e24988).
 */
export const MR_DIALOGUE_FROM = '527290160044985e47b1dc9498bd6b3f52439cc2a9631a45a0669c5dc8b94b3f';
/**
 * Mandi's Revenge release r45 (2026-11-28-mandis-revenge-jay56): the world it replaces, what gamemog.com plays after
 * release r44 (the dialogue pass's record, Jay jmh-52).
 */
/**
 * Mandi's Revenge release r46 (2026-11-28-mandis-revenge-r46): the world it replaces, what gamemog.com plays after release r45
 * (Jay jmh-56, the dialogue pass's story).
 */
export const MR_R46_FROM = '9c37ddb79c09baa42d4494d367248d703a074589908a212a58d39ef1e7d9f100';
/**
 * Mandi's Revenge release r47 (2026-11-29-mandis-revenge-r47): the world it replaces, what gamemog.com plays after release r46
 * (the story pass 3, the film score, Mandi's white fox coat, Diego in black).
 */
export const MR_R47_FROM = '2aa60c35c01bc21674b54b24f916af0f13ed85597e2dcdaa9cda837edacfa109';
/**
 * Mandi's Revenge release r49 (2026-11-30-mandis-revenge-r49): the world it replaces, what gamemog.com plays after release r47
 * (the smoother-shoulder side cast).
 */
export const MR_R49_FROM = '11588fc19bcda3752ac66a76677fc2c7f97212bbd517f2d288c724eb51da9abb';
export const MR_JAY56_FROM = '6db68589edfb16e84acb8c1c4cc753207164e6abe1f60cd42f598eb7e2c71f36';

/**
 * Hotel Week release r53 (2026-12-01-hotel-week-r53): the world it replaces, what 2026-12-01-hotel-week sealed.
 */
export const HW_R53_FROM = '70efe6cfd033950dae131c35b65789cb08c5b5a31705b352a32b3183134cafca';
/**
 * Hotel Week release r54 (2026-12-02-hotel-week-r54): the world it replaces, what 2026-12-01-hotel-week-r53 sealed.
 */
export const HW_R54_FROM = 'bfcc28637ae690fbaa4302655be669f8740e6cd82680282c6e2932d92a9cd91d';
/**
 * Hotel Week release r55 (2026-12-02-hotel-week-r55): the world it replaces, what 2026-12-02-hotel-week-r54 sealed.
 */
export const HW_R55_FROM = '8f4965a916ada91d0b2f3d38e8430872ba901f6c1a8800427e35c3b55e64fb13';
/**
 * Hotel Week release r56 (2026-12-02-hotel-week-r56): the world it replaces, what 2026-12-02-hotel-week-r55 sealed.
 */
export const HW_R56_FROM = '50892a8e236423286d87dfd31b374aedc0212d64f9b0cd06a0d8d328658e72bb';
/**
 * Hotel Week release r57 (2026-12-02-hotel-week-r57): the world it replaces, what 2026-12-02-hotel-week-r56 sealed.
 */
export const HW_R57_FROM = '1c29a09b03584f5608e04f0ae29c9b26f0e5e0b0df4ecb3912c5ba802f47dff1';

/**
 * Goonstown r58 (2026-12-02-goonstown-r58): the world it replaces, what 2026-12-02-hotel-week-r57 sealed; the cards it
 * replaces (Hotel Week's, as 2026-12-01-hotel-week wrote them, by SHA-256); its address.
 */
export const HW_R58_FROM = '9a75aab86ce7550aaf5365d8a0326c1b80a34e7a0abaf1a10729c861bfe3dfbd';
export const HW_OLD_ART = { cover: 'c50d36c9fed36a44cf4a9b67ba00c1ef5e481ccacc79ab7548896adbade3b50f', art_wide: 'd433bf9610e2599c9ab84c05aa2370460206e714b89bb0905c5f45ff0d6ff1ba', art_icon: 'a07f03a5b319bd7769d8ab5c341c60767bd392a6382c03f745bced8d1308f3ba' };
export const GOONSTOWN = { slug: 'goonstown', title: 'Goonstown' };
/**
 * The game's words, cards and address brought to the record's (Goonstown), once its world is the record's: title,
 * tagline and blurb from the record's meta; cover, art_wide and art_icon from the record's art (private JPEGs in
 * data/storykit-private/, checked by SHA-256; it waits for them), each only where the row still has Hotel Week's own;
 * the slug /g/goonstown unless another game has it. hidden, unlisted, new_release, plays and the id stay.
 */
function hwGoonstown(db, path) {
  const R = JSON.parse(file('hotel-week-story.json').toString('utf8'));
  if (R.meta?.title !== GOONSTOWN.title) throw new Error('hotel-week-story.json is not Goonstown\'s record');
  const g = db.prepare("SELECT id, slug, title, meta, cover, art_wide, art_icon FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'hotel-week' AND json_extract(meta, '$.storykit.showcase') = 1").get();
  if (!g || g.id !== R.id) return 'left alone: no Goonstown game';
  const meta = JSON.parse(g.meta ?? '{}');
  if (meta.storykit?.world !== R.world.hash) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not the record's world`;
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const PRIV = join(dirname(resolve(path)), 'storykit-private');
  const cards = {};
  for (const [col, k] of [['cover', 'cover'], ['art_wide', 'wide'], ['art_icon', 'icon']]) {
    const a = R.art?.[k]; if (!a || !/^[0-9a-f]{64}$/.test(a.hash)) throw new Error(`hotel-week-story.json: no ${k} card`);
    const at = join(PRIV, `${a.hash}.jpg`);
    if (!existsSync(at)) throw new Error(`waiting: the ${k} card (${a.hash.slice(0, 12)}) is not in ${PRIV} yet`);
    const b = readFileSync(at);
    if (sha(b) !== a.hash || !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`the ${k} card is not the card the record names`);
    cards[col] = b;
  }
  const done = [];
  if (g.title !== R.meta.title || meta.title !== R.meta.title || meta.tagline !== R.meta.tagline || meta.blurb !== R.meta.blurb) {
    const next = { ...meta, title: R.meta.title, tagline: R.meta.tagline, blurb: R.meta.blurb };
    db.prepare('UPDATE games SET title = ?, meta = ? WHERE id = ?').run(R.meta.title, JSON.stringify(next), g.id);
    done.push(`titled ${JSON.stringify(R.meta.title)}`);
  }
  const swap = Object.keys(cards).filter((col) => g[col] != null && sha(Buffer.from(g[col])) === HW_OLD_ART[col]);
  if (swap.length) { db.prepare(`UPDATE games SET ${swap.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((c) => cards[c]), g.id); done.push(`new ${swap.join(', ')}`); }
  const kept = Object.keys(cards).filter((col) => !swap.includes(col) && !(g[col] != null && Buffer.from(g[col]).equals(cards[col])));
  if (kept.length) done.push(`left alone: its ${kept.join(', ')} (changed since)`);
  if (g.slug !== GOONSTOWN.slug) {
    if (db.prepare('SELECT 1 FROM games WHERE slug = ? AND id != ?').get(GOONSTOWN.slug, g.id)) done.push(`left alone: its address /g/${g.slug} (/g/${GOONSTOWN.slug} is another game)`);
    else { db.prepare('UPDATE games SET slug = ? WHERE id = ?').run(GOONSTOWN.slug, g.id); done.push(`moved to /g/${GOONSTOWN.slug} (was /g/${g.slug})`); }
  }
  const slug = db.prepare('SELECT slug FROM games WHERE id = ?').get(g.id).slug;
  return done.length ? `/g/${slug} (link only as it was): ${done.join('; ')}` : `already there: /g/${slug} is Goonstown`;
}

/**
 * Goonstown's card v4 at 2K (2026-12-02-goonstown-cards-2k): each column, the card r58 wrote (from) and its 2K copy (to),
 * by SHA-256.
 */
/** Goonstown r58.1 (2026-12-03-goonstown-r58-1): the world it replaces, what 2026-12-02-goonstown-r58 sealed. */
export const HW_R581_FROM = '1839309a808d725421bdf73c30ceed4671f44f2573bbe3046d9d4dfdfb91df90';
export const GOON_CARDS_2K = {
  cover: { from: '80c91e1209b644277660052ceab266757e6a51bdc101160ee3dedd5478cafd55', to: 'e44726b633e188e9cb40724eedc3f6d54eca0e7b59bb26d89b23313c1dc1e96e' },
  art_wide: { from: 'dde3ff30f03dbd5e4e706832196e0a2a1295ff552ca24249cc09fda9c85aaf8c', to: '703a553e911cc4ec754d5401415acb2d294e1a7aa5a204207771188762fe8088' },
  art_icon: { from: 'acc9e5ca831db9b3be09d06908503783583401116b6bb54d5be43569c615d35c', to: 'f58c1c94b3c604b2df69381633c56d42d6e0ce3eb67d2730c86a4aca5c3d5f0b' },
};
/** Goonstown r59 (2026-12-03-goonstown-r59): the world it replaces, what 2026-12-03-goonstown-r58-1 sealed. */
export const HW_R59_FROM = 'c96bd4d09d52150002fb99159a8a8cb4109b002b1a85261fcf32f5af86fc383d';
/** Goonstown Phase C1 (2026-12-03-goonstown-c1): the world it replaces, what 2026-12-03-goonstown-r59 sealed. */
export const HW_C1_FROM = '2667da04cfb110b2b61c2a77e348a6f7b0e7ff6845bcfd938062345c746a5233';
/** The private bodies C1's record adds or changes (Mandi's and Duke's, and the Goons' trousers smoothed). */
export const HW_C1_BODIES = ['glb:duke', 'phone:duke', 'glb:mandi', 'phone:mandi', 'glb:masked-b', 'phone:masked-b', 'glb:mercer', 'phone:mercer', 'glb:patrol', 'phone:patrol'];
// (Goonstown C2: from C1's world; Lucy Navarro's private body and its phone copy are new)
export const HW_C2_FROM = '70ad1726c2c93ce42255576bab236a4d6bb48c91d62d130e903bbf8b499bdbe4';
export const HW_C2_BODIES = ['glb:lucy', 'phone:lucy'];
// (Goonstown C2.1: from C2's world; Mandi's bodies with the collar folded down)
export const HW_C21_FROM = 'df31367e7cd0327ecf38279cec057b9215a51daeab8925602fc6c86f3fc8a396';
export const HW_C21_BODIES = ['glb:mandi', 'phone:mandi'];
// (Goonstown C3: from C2.1's world; the t2 faces, Jay, the women in white, Mandi's coat-fixed bodies)
export const HW_C3_FROM = '71721103ddf4e516a1d0ce9bc244e10a3c6d849cfc370b27afc6c03488227058';
export const HW_C3_BODIES = ['glb:che-t2',  'glb:dana-t2',  'glb:jay',  'glb:jensen-t2',  'glb:lucy-t2',  'glb:mandi-coatfix',  'glb:park-t2',  'glb:price-t2',  'glb:ruiz-t2',  'glb:victor-t2',  'glb:w1-t2',  'glb:w2-t2',  'glb:w3-t2',  'phone:che-t2',  'phone:dana-t2',  'phone:jay',  'phone:jensen-t2',  'phone:lucy-t2',  'phone:mandi-coatfix',  'phone:park-t2',  'phone:price-t2',  'phone:ruiz-t2',  'phone:victor-t2',  'phone:w1-t2',  'phone:w2-t2',  'phone:w3-t2'];
// (Goonstown C3.1: from C3's world; Dana's and Victor's t2b bodies, Det. Doug's c31 pack)
export const HW_C31_FROM = '790d2f6117dd2f25af81375ce49db248c5918647ea1e1291c0df9dd8f30a37fd';
export const HW_C31_BODIES = ['glb:dana-t2b', 'phone:dana-t2b', 'glb:doug', 'phone:doug', 'glb:victor-t2b', 'phone:victor-t2b'];
// (Goonstown C3.1.1: from C3.1's world; no new files)
export const HW_C311_FROM = '8f4b13495f1b6bc8e42f83f827088f18a39a0d9247ca9ef18b9fa85f468bd8b8';
// (Mandi back on Mandi's Revenge's own body, Park on her forged one: files the server has had since C1/C2, named anew)
export const HW_C311_BODIES = ['glb:mandi-mr', 'phone:mandi-mr']; // (Park's forged body is already the draft's own file, unchanged)
// (Goonstown C3.1.2: from C3.1.1's world; the women's ship bodies)
export const HW_C312_FROM = '90e91968868fe7f5d06f1a90be0d9e99582f103e55f96e29889ba4ee9319c307';
export const HW_C312_BODIES = ['lucy-ship', 'w1-ship', 'w2-ship', 'w3-ship'].flatMap((f) => [`glb:${f}`, `phone:${f}`]);
// (Goonstown C3.2: from C3.1.2's world; Victor slimmer, the forge women's tee's shoulder seams, Ocampo's shirt, Doug's face)
export const HW_C32_FROM = 'f1f5876a5c3fbb8a2314afe3f92f227b2598076031f63616edbcedc8bbc0a061'; // (C3.1.2's world)
// (the slimmer Victor, the forge women's tee's seams, Ocampo's shirt front, Det. Doug's c32 face (doug-c32 as the doug
// files), and the title's new 3840 key art (art:title-*.webp, private as the bodies are))
export const HW_C32_BODIES = [...['brandt-c32', 'doug', 'ocampo-c32', 'priya-c32', 'rosa-c32', 'victor-c32'].flatMap((f) => [`glb:${f}`, `phone:${f}`]),
  'art:title-fold.webp', 'art:title-land.webp', 'art:title-port.webp'];
// (Goonstown C3.3: from C3.2's world; no private body is new)
export const HW_C33_FROM = '25280f6a9858303624a10dfe8ab167c61c3c21055cbc6545ba838ce6214a91f0'; // (C3.2's world)
export const HW_C33_BODIES = [];
// (Goonstown C3.4: from C3.3's world; no private file new)
export const HW_C34_FROM = 'b859bd5157f65e155bf89f4fe1a0df7555362a47cb424be3441bce50b9de2913'; // (C3.3's world)
// (Goonstown C3.4: Mandi on the sleeveless coat (mandi-c34, its phone copy): two private bodies new)
export const HW_C34_BODIES = ['glb:mandi-c34', 'phone:mandi-c34'];
// (Goonstown C4: from C3.4's world; no private body new)
export const HW_C4_FROM = 'bb39c78457c945956dfef601b74cd359208714d2dd6f5ec43606911932a0126e'; // (C3.4's world)
export const HW_C4_BODIES = [];
// (Goonstown C4.1: from C4's world; Jake's two bodies new (the slimmer s2q3, metahuman/q3/c41))
export const HW_C41_FROM = 'd8e89d596d7cfdd587e9167b0d672d3752c13223c74acd88c53317b62c125fee'; // (C4's world)
export const HW_C41_BODIES = ['glb:jake', 'phone:jake'];
// (Goonstown C4.2: from C4.1's world; Jake's two bodies new (his hands back, metahuman/q3/c42))
export const HW_C42_FROM = 'dcd52b52a0955ed62fc1df2a92e3f69f716d44f46a1047d026f1b63c49c86043'; // (C4.1's world)
export const HW_C42_BODIES = ['glb:jake', 'phone:jake'];
// (Goonstown C4.3: from C4.2's world; Price's two bodies new (his chest's layers apart, price-t2c))
export const HW_C43_FROM = '4dc3452320141454e716fe754d97ce8c7151440a5468e4d5ca5714a63ec272fb'; // (C4.2's world)
export const HW_C43_BODIES = ['glb:price-t2c', 'phone:price-t2c', 'glb:che-t2f', 'phone:che-t2f'];
// (Goonstown C4.4: from C4.3's world; the Chief's and Doug's bodies new)
export const HW_C44_FROM = '3409066b0805ba1de0d4b8d6378206e8cfe11a06df7064286a375927cc6eed35'; // (C4.3's world)
export const HW_C44_BODIES = ['glb:che-t2h', 'phone:che-t2h', 'glb:doug', 'phone:doug'];
export const HW_C47_FROM = '7ec6e5fff038522476052b03262dafb5464b982555b715ee086c422aeeeb0403'; // (C4.4's world)
export const HW_C47_BODIES = ['glb:mandi-c35', 'phone:mandi-c35', 'glb:doug', 'phone:doug'];
export const HW_C47B_FROM = 'e4710a981d0c00d454082dafe82323ae1b081fc9c21176b826d17ab6cb6ee3ac'; // (C4.7's world)
export const HW_C47B_BODIES = ['glb:mandi-c35', 'phone:mandi-c35'];
export const HW_C5_FROM = '37c3cc5445c86094d9152ffa786e1e3871a8c99a1d8d4d859e0d3a78a722fd59'; // (C4.7b's world)
export const HW_C5_BODIES = ['art:title-fold.webp', 'art:title-land.webp', 'art:title-port.webp'];
export const HW_C51_FROM = 'e4d2767e90fb136ae09b19461d23f0fc9cdd310b9d8bd038558c8179efdc66c2'; // (C5's world)
export const HW_C51_BODIES = ['glb:doug', 'phone:doug'];
export const HW_C52_FROM = '95577395e86577b5babb895d2b99688d30994bd0c951f9d9cd263b232cc13908'; // (C5.1's world)
export const HW_C52_BODIES = ['glb:mandi-c52', 'phone:mandi-c52'];
export const HW_C53_FROM = [HW_C52_FROM, '17acfc282ea9e5023a16cd1e9492f754a2ebeabd89ba4bdcc38966c5ffeed03e']; // (C5.1's world, live; C5.2's, if it went out first)
export const HW_C53_BODIES = ['glb:mandi-c53', 'phone:mandi-c53'];
export const HW_C54_FROM = 'd4f4f64ee2833ddbf2321d59abd8731546864886ce7c5965f0c6c674d01dccce'; // (C5.3's world)
export const HW_C54_BODIES = ['glb:jake-c54', 'phone:jake-c54', 'glb:jensen-c54', 'phone:jensen-c54', 'glb:noodle-owner-c54', 'phone:noodle-owner-c54', 'glb:sal-c54', 'phone:sal-c54', 'glb:auntie-c54', 'phone:auntie-c54', 'glb:mandi-c54', 'phone:mandi-c54'];
export const HW_C541_FROM = '5c130ff5b7f62a1375b7033f77e7e5f29f4c49c90cebdc45ae9fa62cdbeddf8c'; // (C5.4's world)
export const HW_C541_BODIES = ['glb:noodle-owner-c541', 'phone:noodle-owner-c541'];
export const HW_C55_FROM = 'efc1115d69250be8bb7d93389b8f0e2b8ac719e0a1ee68dfd5f16b9ace66bfc9'; // (C5.4.1's world)
export const HW_C551_FROM = '904a34688eef3c4c4fd4723d314087641f25e6f2dd6cc5b3548307468e1202ec'; // (C5.5's world)
export const HW_C552_FROM = 'cd1f55237788aeedafc024e4ef1d88316310089cd665c2bb54b22ae89d2913b0'; // (C5.5.1's world)
export const HW_C552_BODIES = ['glb:lucy-c552', 'phone:lucy-c552']; // (Mrs. Navarro's neck: HotelWeek/cast/c55/navneck.mjs)
export const HW_C55_BODIES = ['glb:mandi-c55', 'phone:mandi-c55', 'glb:jensen-c55b', 'phone:jensen-c55b', 'glb:duke-c55', 'phone:duke-c55']; // (round 3: Jensen's live hair back (jensen-c55b), Duke's mouth)
/** Goonstown's card with the supercar's nose clean (2026-12-03-goonstown-cards-r59): r58.1's 2K card (from) and its r59 copy (to). */
export const GOON_CARDS_R59 = {
  cover: { from: GOON_CARDS_2K.cover.to, to: 'dd719aff1343c656d8f19cf76955d1b4b796aa604ae7ab14632e99d18339d421' },
  art_wide: { from: GOON_CARDS_2K.art_wide.to, to: 'a82f963727f95aaf0b3c979505091a21a2fc75592ca04c4d14abdca0f5c34d09' },
  art_icon: { from: GOON_CARDS_2K.art_icon.to, to: '6826b3b4dfe9cc22b30eb2b271abbcf77c651b0796a999e4a6f4b67dfa1a8d59' },
};
/** Goonstown's cards from the title's 3840 key art (2026-12-04-goonstown-cards-c33): r59's card (from) and C3.3's (to). */
export const GOON_CARDS_C33 = {
  cover: { from: GOON_CARDS_R59.cover.to, to: 'bdabd2df11fc538bce6a63e1ea2953bdde4fc35f306a4077936c704c1557db8a' },
  art_wide: { from: GOON_CARDS_R59.art_wide.to, to: '9493b6cfa50b0399e4886e7c22abe6622d7cb028b0f8086bfaaf7377da70da9a' },
  art_icon: { from: GOON_CARDS_R59.art_icon.to, to: '1e85c0f59322120a5635bee96a27c0dbeac19b842486cb7cfc455634ad042516' },
};
/** Goonstown's C3.4 cover and wide (2026-12-04-goonstown-cards-c34): C3.3's card (from) and C3.3's without its tagline (to). */
export const GOON_CARDS_C34 = {
  // (the owner, 4 Dec: the original C3.3 titled card with the ABSOLUTE CINEMA tagline taken off; the icon is C3.3's own,
  // unchanged, so it is not in this map: nothing to swap, and no private file for it)
  cover: { from: GOON_CARDS_C33.cover.to, to: '6a8cf904dab2cd9e66caa988a743a9835307fc7599949eca9936b091b551fb30' },
  art_wide: { from: GOON_CARDS_C33.art_wide.to, to: '6a8cf904dab2cd9e66caa988a743a9835307fc7599949eca9936b091b551fb30' },
};
/**
 * Goonstown's C4 card fix (2026-12-05-goonstown-cards-c4), the hot fix made on live after C3.4, so a fresh database gets the
 * same: the wide may never be the cover's bytes (lib/storykit-publish.ts titleStoryArt reads art_wide == cover as an untitled
 * frame and titles it a second time). art_wide: C3.4's card re-encoded at q93 (the same image, other bytes); art_icon: C3.3's
 * own icon again. From C3.4's state (the wide = the cover, 6a8cf904) or the frames the site titled over them (c590b178,
 * 71fe7bce: known by their first 8 hex digits). The cover stays 6a8cf904. The wide's JPEG is a private file
 * (HotelWeek/release/private-c34-new); the icon's is C3.3's (private-c33-new).
 */
export const GOON_CARDS_C4 = {
  art_wide: { from: [GOON_CARDS_C34.art_wide.to, 'c590b178'], to: '98349e53f48933a8cbeb7c2436b58f0db03aa49f90c314089b00dd7e7410bf5c' },
  art_icon: { from: ['71fe7bce'], to: GOON_CARDS_C33.art_icon.to },
};
if (GOON_CARDS_C4.art_wide.to === GOON_CARDS_C34.cover.to) throw new Error('Goonstown: the wide may never be the cover\'s bytes');
/** Goonstown C4.4's cards: the owner's 5 Dec key art (HotelWeek/release/art-c44/owner-thumbnail-5dec.jpg) at 2560x1440, the
 * cover at q92 and the wide at q93 (other bytes), private files in HotelWeek/release/private-c44-new. From C4's cards. */
export const GOON_CARDS_C44 = {
  cover: { from: GOON_CARDS_C34.cover.to, to: 'de9f0c02c7799a9be335c0c5d844ac715224750f2a90c22187bae1025f07420d' },
  art_wide: { from: GOON_CARDS_C4.art_wide.to, to: '42cdce14e50194adcc1878527fa9700e3213934b193c6357bf7c928fb36504f9' },
};
if (GOON_CARDS_C44.art_wide.to === GOON_CARDS_C44.cover.to) throw new Error('Goonstown: the wide may never be the cover\'s bytes');
export function goonCards2k(db, path) { return goonCardSwap(db, path, GOON_CARDS_2K, '2K'); }
/** Goonstown's card columns swapped from one set of card bytes (from) to the next (to), each only where the row still has the from bytes. */
export function goonCardSwap(db, path, MAP, label) {
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const PRIV = join(dirname(resolve(path)), 'storykit-private');
  const g = db.prepare("SELECT id, slug, cover, art_wide, art_icon FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'hotel-week' AND json_extract(meta, '$.storykit.showcase') = 1").get();
  if (!g) throw new Error('waiting: Goonstown is not in this database yet');
  const now = {};
  for (const [col, { to }] of Object.entries(MAP)) {
    const at = join(PRIV, `${to}.jpg`);
    if (!existsSync(at)) throw new Error(`waiting: the ${label} ${col} (${to.slice(0, 12)}) is not in ${PRIV} yet`);
    const b = readFileSync(at);
    if (sha(b) !== to || !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`the ${label} ${col} is not the card this migration names`);
    now[col] = b;
  }
  const has = (col) => (g[col] == null ? null : sha(Buffer.from(g[col])));
  // (a column's `from` may be a list, each a SHA-256 or its first 8 hex digits: the C4 card fix's generated titled frames)
  const was = (col) => { const h = has(col); return h != null && [].concat(MAP[col].from).some((f) => (f.length === 64 ? h === f : h.startsWith(f))); };
  const swap = Object.keys(MAP).filter((col) => has(col) !== MAP[col].to && was(col));
  const already = Object.keys(MAP).filter((col) => has(col) === MAP[col].to);
  if (swap.length) { const r = db.prepare(`UPDATE games SET ${swap.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...swap.map((c) => now[c]), g.id); if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`); }
  const kept = Object.keys(MAP).filter((col) => !swap.includes(col) && !already.includes(col));
  return `/g/${g.slug}: ${swap.length ? `${label} ${swap.join(', ')}` : 'nothing to swap'}${already.length ? `; already ${label}: ${already.join(', ')}` : ''}${kept.length ? `; left alone: ${kept.join(', ')} (not the card it replaces)` : ''}`;
}

/**
 * Seal Hotel Week's record (deploy/migrations/hotel-week-story.json) over the world FROM its game plays now: the store
 * draft 2026-12-01-hotel-week kept takes the record's world and pack (the old world kept as a was- row, still served).
 * `story`: no voice clip, art or model may be new to the draft. `bodies`: exactly these private bodies ('<kind>:<name>',
 * kind glb or phone) change, each read from the server's data/storykit-private/ by its SHA-256 (it waits until each is
 * there). Only meta.storykit's world and pack and the module change: the row's words, art, hidden, unlisted and
 * new_release stay as they are (Hotel Week is LINK ONLY).
 */
/**
 * (2026-12-05-homecoming-code-jay) A creator's published story world edited by hand (deploy/migrations/<dir>/record.json:
 * { v: 1, slug, game, draft, from, world: { hash, bytes }, files: [{ kind, name, hash, ext, bytes, src }] }, the world in
 * <dir>/world.json, each new file in <dir>/<src>): only when the game still plays `from` from its kept store draft; every
 * file checked against its hash; the blobs written, the old world kept as was-<from>.json, the draft and the game moved to
 * the new world. The game's listing (title, art, visibility) and its pack untouched.
 */
async function storyEditRecord(db, path, dir) {
  if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
  const rec = file(`${dir}/record.json`), worldBytes = file(`${dir}/world.json`);
  if (!rec || !worldBytes) throw new Error(`deploy/migrations/${dir}/record.json or world.json is not in this build`);
  const R = JSON.parse(rec.toString('utf8'));
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  if (R.v !== 1 || !Array.isArray(R.files) || !/^[0-9a-f]{64}$/.test(R.from) || sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error(`${dir}/record.json does not name ${dir}/world.json`);
  const g = db.prepare("SELECT id, slug, meta FROM games WHERE id = ? AND slug = ? AND json_extract(meta, '$.mode') = 'storykit'").get(R.game, R.slug);
  if (!g) return `left alone: no story game ${R.slug} (${R.game}) here`;
  const meta = JSON.parse(g.meta ?? '{}');
  if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
  if (meta.storykit?.world !== R.from) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${R.from.slice(0, 12)}`;
  const { StoryStore, LIMITS } = await storykit();
  const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
  const d = s.db.prepare("SELECT id, world FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(R.draft, g.id);
  if (!d || meta.storykit.pack !== d.id) throw new Error(`/g/${g.slug}'s kept store draft is not ${R.draft}`);
  if (d.world !== R.from) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${R.from.slice(0, 12)}`;
  const text = worldBytes.toString('utf8'), named = new Set(R.files.map((f) => f.hash));
  const held = new Set(s.db.prepare('SELECT hash FROM files WHERE draft_id = ?').all(d.id).map((r) => r.hash));
  for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z0-9]{2,4})/g)) if (!named.has(m[1]) && !held.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which neither the record nor the draft holds`);
  const blobs = [[R.world.hash, 'json', worldBytes]];
  for (const f of R.files) {
    if (!['glb', 'phone', 'voice'].includes(f.kind) || !/^[0-9a-f]{64}$/.test(f.hash) || !/^(glb|ogg)$/.test(f.ext) || f.src !== `files/${f.hash}.${f.ext}`) throw new Error(`${dir}/record.json: a bad file (${f.kind}:${f.name})`);
    const b = file(`${dir}/${f.src}`); if (!b) throw new Error(`deploy/migrations/${dir}/${f.src} is not in this build`);
    if (sha(b) !== f.hash || b.length !== f.bytes || (f.ext === 'glb' ? b.readUInt32LE(0) !== 0x46546c67 : b.toString('latin1', 0, 4) !== 'OggS')) throw new Error(`${dir}/${f.src} is not the file the record names`);
    blobs.push([f.hash, f.ext, b]);
  }
  if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
  const fresh = blobs.filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
  if (s.used() + fresh.reduce((n, [, , b]) => n + b.length, 0) > LIMITS.disk) throw new Error(`waiting: the Story Kit store has no room for ${R.slug}'s edit`);
  for (const [h, ext, b] of fresh) {
    const p = s.blobPath(h, ext);
    if (!(existsSync(p) && sha(readFileSync(p)) === h)) { mkdirSync(dirname(p), { recursive: true }); const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`; writeFileSync(tmp, b); renameSync(tmp, p); }
  }
  const t = Date.now(), oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(R.from)?.bytes ?? 0;
  const old = R.files.map((f) => s.db.prepare('SELECT * FROM files WHERE draft_id = ? AND kind = ? AND name = ?').get(d.id, f.kind, f.name) ?? { kind: f.kind, name: f.name });
  s.db.exec('BEGIN');
  try {
    for (const [h, ext, b] of blobs) s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(h, ext, b.length, t);
    const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
    row.run(d.id, `was-${R.from}.json`, R.from, oldBytes, t);
    row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
    const put = s.db.prepare('INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?)');
    for (const f of R.files) put.run(d.id, f.kind, f.name, f.hash, f.ext, f.bytes, t);
    s.db.prepare('UPDATE drafts SET world = ?, touched_at = ? WHERE id = ?').run(R.world.hash, t, d.id);
    s.db.exec('COMMIT');
  } catch (e) { s.db.exec('ROLLBACK'); throw e; }
  try {
    const r = db.prepare('UPDATE games SET meta = ? WHERE id = ?').run(JSON.stringify({ ...meta, storykit: { ...meta.storykit, world: R.world.hash } }), g.id);
    if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
  } catch (e) {
    s.db.exec('BEGIN');
    s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(R.from, oldBytes, d.id);
    s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${R.from}.json`);
    for (const o of old) { if (o.hash) s.db.prepare('INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(d.id, o.kind, o.name, o.hash, o.ext, o.bytes, o.meta, o.inherited, o.at); else s.db.prepare('DELETE FROM files WHERE draft_id = ? AND kind = ? AND name = ?').run(d.id, o.kind, o.name); }
    s.db.prepare('UPDATE drafts SET world = ? WHERE id = ?').run(R.from, d.id);
    s.db.exec('COMMIT');
    throw e;
  }
  // (its cards, when the record gives them: the key art as saveStoryKeyArt sets it (the plain wide the cover and, untitled,
  // the art; the plain square the icon: the cover route titles them once, lib/storykit-publish.ts titleStoryArt) and the
  // Jump In headshot (art_avatar, already on the sky))
  let cards = '';
  if (R.cards) {
    const jpg = (c, k) => { const b = c && file(`${dir}/${c.src}`); if (!b || sha(b) !== c.hash || b.length !== c.bytes || !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw new Error(`${dir}/record.json: the ${k} card is not in this build as named`); return b; };
    const cover = jpg(R.cards.cover, 'cover'), square = jpg(R.cards.square, 'square'), avatar = R.cards.avatar ? jpg(R.cards.avatar, 'avatar') : null;
    db.prepare('UPDATE games SET cover = ?, art_wide = ?, art_icon = ?, art_avatar = COALESCE(?, art_avatar) WHERE id = ?').run(cover, cover, square, avatar, g.id);
    cards = '; its cover, icon' + (avatar ? ' and headshot' : '') + ' new (titled on first view)';
  }
  return `/g/${g.slug} plays ${R.world.hash.slice(0, 12)} (was ${R.from.slice(0, 12)}, kept) in store draft ${d.id}; ${R.files.length} files (${[...new Set(R.files.map((f) => f.kind + ':' + f.name.split('-')[0]))].join(', ')})${cards}`;
}

async function hwSealRecord(db, path, FROM, { story = true, bodies: want = [], voices = false } = {}) {
  if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
  const rec = file('hotel-week-story.json'), worldBytes = file('hotel-week/world.json');
  if (!rec || !worldBytes) throw new Error('deploy/migrations/hotel-week-story.json or hotel-week/world.json is not in this build');
  const R = JSON.parse(rec.toString('utf8'));
  if (R.v !== 1 || R.slug !== 'hotel-week' || R.pack?.id !== 'hotel-week' || R.meta?.storykit?.showcase !== true || R.meta.unlisted !== 1 || !Array.isArray(R.files)) throw new Error('hotel-week-story.json is not the Hotel Week showcase (link only)');
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  if (sha(worldBytes) !== R.world?.hash || worldBytes.length !== R.world.bytes) throw new Error('hotel-week/world.json is not the record\'s world');
  const text = worldBytes.toString('utf8');
  if (JSON.parse(text).id !== 'hotel-week') throw new Error('hotel-week/world.json is not the Hotel Week world');

  const g = db.prepare("SELECT id, slug, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.packId') = 'hotel-week' AND json_extract(meta, '$.storykit.showcase') = 1").get();
  if (!g) throw new Error('waiting: Hotel Week is not in this database yet (2026-12-01-hotel-week)');
  if (g.id !== R.id) return `left alone: /g/${g.slug} is not the record's game`;
  const meta = JSON.parse(g.meta ?? '{}');
  if (meta.storykit?.world === R.world.hash) return `already there: /g/${g.slug} plays ${R.world.hash.slice(0, 12)}`;
  if (meta.storykit?.world !== FROM) return `left alone: /g/${g.slug} plays ${String(meta.storykit?.world).slice(0, 12)}, not ${FROM.slice(0, 12)}`;
  const { StoryStore, LIMITS } = await storykit();
  const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
  const d = typeof meta.storykit.pack === 'string' ? s.db.prepare("SELECT id, world, pack FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(meta.storykit.pack, g.id) : null;
  if (!d) throw new Error('Hotel Week\'s kept store draft is not in the store');
  if (d.world !== FROM) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${FROM.slice(0, 12)}`;
  // (every file the world names that the draft does not hold, read and checked before anything is written: only the
  // bodies asked for, from the private store)
  const has = s.db.prepare('SELECT 1 FROM files WHERE draft_id = ? AND kind = ? AND name = ? AND hash = ?');
  const PRIV = join(dirname(resolve(path)), 'storykit-private');
  const bodies = [], other = [], clips = [];
  for (const f of R.files) {
    if (has.get(d.id, f.kind, f.name, f.hash)) continue;
    const k = `${f.kind}:${f.name}`;
    // (r58, `voices`: a spoken line's new clip, from this build's deploy/migrations/hotel-week/voice/, by its SHA-256)
    if (voices && f.kind === 'voice') {
      if (!/^deploy\/migrations\/hotel-week\/voice\/[0-9a-f]{8}-[0-9a-f]{8}\.ogg$/.test(String(f.src)) || f.ext !== 'ogg' || !/^[0-9a-f]{64}$/.test(f.hash)) throw new Error(`hotel-week-story.json: a bad clip (${k})`);
      if (!existsSync(f.src)) throw new Error(`${f.src} is not in this build`);
      const b = readFileSync(f.src);
      if (sha(b) !== f.hash || b.length !== f.bytes || b.toString('latin1', 0, 4) !== 'OggS') throw new Error(`the clip ${k} is not the clip the record names`);
      clips.push({ f, bytes: b }); continue;
    }
    // (r57: the title's key art too, kind 'art' (title-*.webp, private as the bodies are))
    if (!['glb', 'phone', 'art'].includes(f.kind) || !want.includes(k)) { other.push(k); continue; }
    const ext = f.kind === 'art' ? 'webp' : 'glb';
    if (f.ext !== ext || !/^[0-9a-f]{64}$/.test(f.hash) || String(f.src) !== `private:${f.hash}.${ext}`) throw new Error(`hotel-week-story.json: a bad body (${k})`);
    const at = join(PRIV, `${f.hash}.${ext}`);
    if (!existsSync(at)) throw new Error(`waiting: the private body ${k} (${f.hash.slice(0, 12)}) is not in ${PRIV} yet`);
    const b = readFileSync(at);
    if (sha(b) !== f.hash || b.length !== f.bytes || (ext === 'glb' ? b.readUInt32LE(0) !== 0x46546c67 : b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP')) throw new Error(`the private body ${k} is not the body the record names`);
    bodies.push({ f, bytes: b });
  }
  if (story && other.length) throw new Error(`the record is not a story change: ${other.join(', ')} new to the store draft`);
  const changed = bodies.map((c) => `${c.f.kind}:${c.f.name}`).sort().join(','), wanted = [...want].sort().join(',');
  if (changed !== wanted) throw new Error(`the record does not change exactly the bodies ${wanted || 'none'}: it changes ${changed || 'none'}`);
  const named = new Set(R.files.map((f) => f.hash));
  for (const m of text.matchAll(/\/storykit\/f\/([0-9a-f]{64})\.([a-z]{3,4})/g)) if (!named.has(m[1])) throw new Error(`the world names /storykit/f/${m[1]}.${m[2]}, which the record does not hold`);
  if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
  const blobs = [[R.world.hash, 'json', worldBytes], ...bodies.map((c) => [c.f.hash, c.f.ext, c.bytes]), ...clips.map((c) => [c.f.hash, c.f.ext, c.bytes])], fresh = blobs.filter(([h]) => !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(h));
  if (s.used() + fresh.reduce((n, [, , b]) => n + b.length, 0) > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for this Hotel Week release');
  for (const [h, ext, b] of fresh) {
    const p = s.blobPath(h, ext);
    if (!(existsSync(p) && sha(readFileSync(p)) === h)) {
      mkdirSync(dirname(p), { recursive: true });
      const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
      writeFileSync(tmp, b); renameSync(tmp, p);
    }
  }
  const t = Date.now(), old = d.pack;
  const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(FROM)?.bytes ?? 0;
  // (the body rows a changed body replaces, as they are now: put back if the games row cannot be updated)
  const oldBodies = bodies.map((c) => s.db.prepare('SELECT * FROM files WHERE draft_id = ? AND kind = ? AND name = ?').get(d.id, c.f.kind, c.f.name) ?? { kind: c.f.kind, name: c.f.name });
  s.db.exec('BEGIN');
  try {
    for (const [h, ext, b] of blobs) s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(h, ext, b.length, t);
    const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
    row.run(d.id, `was-${FROM}.json`, FROM, oldBytes, t);
    row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
    // (a changed body replaces the draft's row of its kind and name: the old blob stays, still served to the old world)
    const body = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)");
    for (const c of bodies) body.run(d.id, c.f.kind, c.f.name, c.f.hash, c.f.ext, c.f.bytes, c.f.meta ? JSON.stringify(c.f.meta) : null, t);
    for (const c of clips) body.run(d.id, c.f.kind, c.f.name, c.f.hash, c.f.ext, c.f.bytes, c.f.meta ? JSON.stringify(c.f.meta) : null, t);
    s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(JSON.stringify(R.pack), R.world.hash, t, d.id);
    s.db.exec('COMMIT');
  } catch (e) { s.db.exec('ROLLBACK'); throw e; }
  try {
    const next = { ...meta, storykit: { ...meta.storykit, pack: d.id, world: R.world.hash } };
    const r = db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), `GameMog.world({ storykit: ${JSON.stringify(R.pack)} });\n`, g.id);
    if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
  } catch (e) {
    try {
      s.db.exec('BEGIN');
      s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(FROM, oldBytes, d.id);
      s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${FROM}.json`);
      for (const b of oldBodies) {
        if (b.hash) s.db.prepare('UPDATE files SET hash = ?, bytes = ?, at = ? WHERE draft_id = ? AND kind = ? AND name = ?').run(b.hash, b.bytes, b.at, d.id, b.kind, b.name);
        else s.db.prepare('DELETE FROM files WHERE draft_id = ? AND kind = ? AND name = ?').run(d.id, b.kind, b.name);
      }
      s.db.prepare('UPDATE drafts SET pack = ?, world = ? WHERE id = ?').run(old, FROM, d.id);
      s.db.exec('COMMIT');
    } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
    throw e;
  }
  return `/g/${g.slug} (link only as it was): plays ${R.world.hash.slice(0, 12)} (was ${FROM.slice(0, 12)}, kept) in store draft ${d.id}; ${bodies.length} private bodies changed (${changed || 'none'})`;
}

/**
 * Jensen Heist's retitle (2026-11-21-jensen-heist-title): the words it carries now (JH_TITLE), the ones
 * 2026-11-18-jensen-heist published (JH_TITLE_WAS), the world that sealed (JH_TITLE_FROM: the record's world with the
 * old words put back, jhTitledWorld) and the art it wrote (JH_TITLE_ART, SHA-256 of deploy/migrations/jensen-heist-{cover,wide}.jpg).
 */
export const JH_TITLE = { title: 'Jensen Heist', kicker: 'SAN JOSE, CA', tagline: 'San Jose, CA. One chip. One jacket.' };
export const JH_TITLE_WAS = { title: 'Jensen Heist: San Jose', kicker: 'TEN HOURS TO SHOWTIME', tagline: 'Ten hours to showtime. One chip. One jacket.' };
export const JH_TITLE_FROM = '915d6afcbd5056b73fd939fbc7d5485cc30902d9d947c506795928369342c6cd';
/**
 * Jensen Heist's polish batch (2026-11-21-jensen-heist-polish1): the world it replaces (what the retitle sealed on
 * gamemog.com), and the records' worlds after the retitle's (JH_LATER: the retitle leaves each one to its own migration).
 */
export const JH_POLISH1_FROM = 'db4073fb0ddfecc7fddc176fee30dc56ac585d18ae717d355d382fee11f87085';
export const JH_LATER = ['6911c2d44e2cf7a912330222979ce92398c377b91d4ee78baaf0c427521cd40e', '71cb57932287df25a95d3f4238d48dde89912bcac0a2ba1518152fc5254d047c', '032193132a88cd3081ff516c86e7ced9658f8a87bfd04b80ec0d380761a6a16f',
  // (polish3: the end credits and the medals)
  '7c984f6b52a4be9a183e096829493e2bca4b2986bc07236732d1bb707f0c965f',
  // (day1: the day audit's quick wins, 22 Nov)
  '74df52d6c09ec6e99b7621a44f3894ca2f11e5436df7160b233083482da48c78',
  // (Jensen Return: the title, 23 Nov)
  'deac9af931c7bc3259584e480137b6eaf227d59af224dd92233744286c028dda'];
/** The polish batch's re-forged bodies (A2 Director Grey, A3 Intern Two): the one 2026-11-18 stored and the record's. */
export const JH_POLISH1_BODIES = {
  'director-a': { from: 'ade408278e5795fbf07330556a10d9b09265c3050b8a59c57a567b94b72af063', to: '9e434181182ddf0f7462b31aed2c0d5b55e7fd3bda63906ebfd893ee2e5bf24e' },
  'intern-b': { from: '697c21af9bfc2e9fd3e39c07ff5e11dc289fb92ffc317893d9dcc0d6d542cb44', to: '4382988e15e6da1a0a290a0d496f36321f021c501773ca0fdb0a90b5ed33e89e' },
};
/**
 * Jensen Heist's second polish batch (2026-11-21-jensen-heist-polish2): the world it replaces (what polish1 sealed on
 * gamemog.com) and its re-forged body (A1 Mr. Board): the one 2026-11-18 stored and the record's.
 */
export const JH_POLISH2_FROM = '71cb57932287df25a95d3f4238d48dde89912bcac0a2ba1518152fc5254d047c';
export const JH_POLISH2_BODIES = {
  board: { from: 'da3da9314aafde22a5ab17c56fcbfdb1d7771b48c0ac172bf480c2305207c323', to: '1b655493781e9416d6854ef57933c89c0d4ac8d828d5a120233d054e9df2dd7e' },
};
/**
 * Jensen Heist's third polish batch (2026-11-21-jensen-heist-polish3): the world it replaces (what polish2 sealed on
 * gamemog.com) and the bodies the batch may re-forge: the one gamemog.com's draft holds now and the jh-hero build's
 * (Mr. Board's chin and lap, side view; Jensen's own walk, talk and cheer). A body here the record does not name yet is
 * left as the draft has it (the migration only swaps a body the record names and the draft does not hold).
 */
export const JH_POLISH3_FROM = '032193132a88cd3081ff516c86e7ced9658f8a87bfd04b80ec0d380761a6a16f';
export const JH_POLISH3_BODIES = {
  board: { from: '1b655493781e9416d6854ef57933c89c0d4ac8d828d5a120233d054e9df2dd7e', to: '535ab605611d9914bf7361e130d438f8fbfc2909f1cc9bd81b3c8065d51ad96d' },
  jensen: { from: 'f3dcc239c4ecc5525db23521c4b94b9dc722dcb00c342deb5a7096264efc0864', to: '9af1cec1ce5677ca07f568cee92883c8f30d78078723102af0e2554f1a9a65b2' },
};
/**
 * Jensen Heist's day A (2026-11-22-jensen-heist-day1): the world it replaces (what polish3 sealed on gamemog.com). No
 * body changes in it.
 */
export const JH_DAY1_FROM = '7c984f6b52a4be9a183e096829493e2bca4b2986bc07236732d1bb707f0c965f';
/**
 * Jensen Return (2026-11-23-jensen-return; the owner, 23 Nov): its title and address now (JH_RETURN; the kicker and
 * the tagline are JH_TITLE's), the world it replaces (what day1 sealed on gamemog.com: the record's world with JH_TITLE's
 * title put back, jhTitledWorld) and the art it replaces (SHA-256 of deploy/migrations/jensen-heist-{cover-2,wide-2,icon}.jpg,
 * what the retitle and 2026-11-18 wrote). The titles a Jensen Heist record may carry (JH_TITLES): the earlier
 * migrations take a later record's title as their own.
 */
export const JH_RETURN = { title: 'Jensen Return', slug: 'jensen-return' };
export const JH_RETURN_FROM = '74df52d6c09ec6e99b7621a44f3894ca2f11e5436df7160b233083482da48c78';
export const JH_RETURN_ART = { cover: '6d3fd9f20f44db770aed5281e004a7b351dd401115e2e27bf0f08f15088b2d7e', art_wide: 'cafb9394af204744e2e2f88e1a647f884a6a939577da7761f51db6012199123f', art_icon: '809e3a3fed4b2326611cbc7bed2a36ec52847dcac15b53012924022b614346ba' };
export const JH_TITLES = [JH_TITLE.title, JH_RETURN.title];
const JH_TITLE_ART = { cover: '278e816e7518141944537d8ce239164c3d2ed6138f3be8cfb76b65a6639da69b', art_wide: '63e1ae79132cb423d42b0bbb3b8501d61f5ebeed1c2cdec6d2d5d427d7b756ea' };
/** A Jensen Heist runner world (its JSON text) with its title, kicker and tagline set to `w` (key order kept). */
export const jhTitledWorld = (text, w) => JSON.stringify({ ...JSON.parse(text), title: w.title, kicker: w.kicker, tagline: w.tagline });

/**
 * A published story world's plain square frame (its store draft's art key-square.jpg, which the report's titling reads:
 * lib/storykit-publish.ts), read straight from the Story Kit store beside this database (data/storykit), read only. Null
 * when there is none to be had: no store draft named, no store, no such file, or not a JPEG.
 */
function storyPlainSquare(meta, path) {
  let pack;
  try { pack = JSON.parse(meta ?? '{}')?.storykit?.pack; } catch { return null; }
  if (typeof pack !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(pack)) return null;
  const root = join(dirname(resolve(path)), 'storykit'), at = join(root, 'store.db');
  if (!existsSync(at)) return null;
  let s = null;
  try {
    s = new DatabaseSync(at, { readOnly: true });
    const f = s.prepare("SELECT hash FROM files WHERE draft_id = ? AND kind = 'art' AND name = 'key-square.jpg' AND ext = 'jpg'").get(pack);
    if (!f || !/^[0-9a-f]{64}$/.test(f.hash)) return null;
    const p = join(root, 'blobs', f.hash.slice(0, 2), `${f.hash}.jpg`);
    const b = existsSync(p) ? readFileSync(p) : null;
    return b && b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? b : null;
  } catch { return null; } finally { try { s?.close(); } catch { /* closed */ } }
}

/** lib/perf.ts PERF_DDL, as it is there (scripts/check.ts checks the two match). */
export const PERF_DDL = `
  CREATE TABLE IF NOT EXISTS perf_loads (
    id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, updated INTEGER NOT NULL, sid TEXT NOT NULL, n INTEGER NOT NULL,
    owner INTEGER NOT NULL DEFAULT 0, game TEXT, engine TEXT, town TEXT, browser TEXT, bver INTEGER, os TEXT, device TEXT,
    backend TEXT, backend_why TEXT, cls TEXT, gpu TEXT, gpu_vendor TEXT, gpu_arch TEXT, cores INTEGER, mem REAL, screen TEXT,
    dpr REAL, tier_auto TEXT, tier_choice TEXT, tier TEXT, override TEXT, why TEXT, ttfb INTEGER, ready_ms INTEGER,
    gate_ms INTEGER, story_ms INTEGER, outcome TEXT, errors INTEGER, lost INTEGER, data TEXT NOT NULL,
    UNIQUE (sid, n)
  );
  CREATE INDEX IF NOT EXISTS perf_loads_at ON perf_loads(at);
  CREATE INDEX IF NOT EXISTS perf_loads_game ON perf_loads(game, at);
  CREATE INDEX IF NOT EXISTS perf_loads_gpu ON perf_loads(gpu, browser);
  CREATE TABLE IF NOT EXISTS perf_frames (
    id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, sid TEXT NOT NULL, n INTEGER NOT NULL, scene TEXT, tier TEXT,
    scale REAL, secs INTEGER, frames INTEGER, hist TEXT NOT NULL, long50 INTEGER, long100 INTEGER, stalls INTEGER,
    p50 INTEGER, p95 INTEGER, p99 INTEGER, work50 INTEGER, work95 INTEGER, stall_secs REAL
  );
  CREATE INDEX IF NOT EXISTS perf_frames_at ON perf_frames(at);
  CREATE INDEX IF NOT EXISTS perf_frames_sid ON perf_frames(sid, n);
  CREATE TABLE IF NOT EXISTS perf_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, sid TEXT NOT NULL, n INTEGER NOT NULL, kind TEXT NOT NULL,
    tier TEXT, scene TEXT, data TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS perf_events_at ON perf_events(at);
  CREATE INDEX IF NOT EXISTS perf_events_sid ON perf_events(sid, n);
`;

/**
 * Mog City's own story world brought up to deploy/migrations/mog-city-story.json (2026-11-16-mog-city-own-story-refresh),
 * IN PLACE: the same game (id, slug, hidden, ownOf, its row's lineage), so /g/<slug> and everything that names the game
 * stay. The record's pack goes into a NEW store draft, sealed and kept with the game as 2026-11-05-mog-city-own-story
 * writes one (the store's open never passes { own }); the game's module becomes that pack and its meta the record's,
 * naming the new draft (storykit.pack) and its sealed world (storykit.world). The draft it replaces: a Mog's store draft
 * names its parent's store draft (drafts.parent: the gate's city lock and the parent's lines when the owner patches or
 * re-packs that Mog), so while any store draft names it, it stays kept (it holds only its pack and its sealed world,
 * no files of its own). Named by none, it stays kept too (16 Nov: the store commits on its own, so releasing it here
 * could leave the game naming a deleted draft if the games transaction rolled back; about 160 KB). A Mog already
 * published plays its own sealed world, so nothing here changes what it plays.
 * Without a linked own world it does what 2026-11-05-mog-city-own-story does (and waits as it waits: the Story Kit off
 * on this server, no /g/mog-city), then refreshes what that found. The stored pack already the record's: "already
 * current", nothing written.
 */
export async function refreshMogCityOwnStory(db, path) {
  if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
  const rec = file('mog-city-story.json');
  if (!rec) throw new Error('deploy/migrations/mog-city-story.json is not in this build');
  const own = JSON.parse(rec.toString('utf8'));
  if (own.v !== 1 || !own.pack || own.pack.storykit !== 2 || own.meta?.mode !== 'storykit' || own.meta.storykit?.own !== true) throw new Error('mog-city-story.json is not Mog City\'s own story world');
  const ep = db.prepare("SELECT id, code FROM games WHERE slug = 'mog-city'").get();
  if (!ep || !/^\s*GameMog\s*\.\s*world\s*\(\s*\{\s*episode\s*:\s*\{/.test(String(ep.code ?? ''))) throw new Error('waiting: /g/mog-city (the episode) is not in this database');
  const linked = () => db.prepare("SELECT id, slug, hidden, code, meta FROM games WHERE json_extract(meta, '$.mode') = 'storykit' AND json_extract(meta, '$.storykit.own') = 1 AND json_extract(meta, '$.storykit.ownOf') = ? ORDER BY created_at DESC").get(ep.id);
  let g = linked(), first = '';
  if (!g) {
    first = String(await MIGRATIONS.find((m) => m.id === '2026-11-05-mog-city-own-story').run(db, path));
    g = linked();
    if (!g) return `no own world to refresh (2026-11-05-mog-city-own-story: ${first})`;
    first = `${first}; `;
  }
  const meta = JSON.parse(g.meta);
  if (meta.storykit?.packId !== own.pack.id) return `${first}left alone: /g/${g.slug} is not Mog City's own story (pack ${meta.storykit?.packId})`;
  const { StoryStore } = await storykit();
  const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
  const oldId = meta.storykit.pack;
  const old = typeof oldId === 'string' ? s.db.prepare("SELECT * FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(oldId, g.id) : null;
  // (no throw when the old draft is missing or no longer kept: a refresh that failed after the store committed must
  // still converge on the next boot, so it refreshes anyway)
  const packJson = JSON.stringify(own.pack), code = `GameMog.world({ storykit: ${packJson} });\n`;
  if (old && old.pack === packJson && String(g.code ?? '') === code) return `${first}already current: /g/${g.slug} plays the record's pack (store draft ${old.id}, world ${String(old.world).slice(0, 12)})`;

  const storeId = randomUUID(), t = Date.now();
  s.db.prepare('INSERT INTO drafts (id, token_hash, pack, parent, created_at, touched_at) VALUES (?, ?, ?, NULL, ?, ?)')
    .run(storeId, createHash('sha256').update(randomBytes(24)).digest('hex'), packJson, t, t);
  let sealed;
  try {
    sealed = s.seal(s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId));
    if (!sealed.ok) throw new Error(`the store refused the world: ${sealed.error}`);
    const next = { ...meta, ...own.meta, storykit: { ...meta.storykit, ...own.meta.storykit, pack: storeId, ownOf: ep.id, world: sealed.hash } };
    const r = db.prepare('UPDATE games SET code = ?, meta = ? WHERE id = ? AND slug = ?').run(code, JSON.stringify(next), g.id, g.slug);
    if (r.changes !== 1) throw new Error(`/g/${g.slug} could not be updated`);
    if (!s.keep(storeId, g.id)) throw new Error('the store could not keep the world');
  } catch (e) {
    // (the games row is rolled back with the transaction; the new store draft goes with it, the old one is untouched)
    try { const d = s.db.prepare('SELECT * FROM drafts WHERE id = ?').get(storeId); if (d) { s.release(storeId); s.abandon(d); } } catch { /* swept later */ }
    throw e;
  }
  // the draft it replaces stays kept (about 160 KB): the store commits on its own, so releasing it here could leave the
  // game naming a deleted draft if this migration's transaction rolls back; and a Mog's store draft may name it as parent
  const was = old ? `old store draft ${old.id} kept` : `the old store draft (${oldId}) was not in the store`;
  return `${first}/g/${g.slug} refreshed in place (game ${g.id}, hidden ${g.hidden}): store draft ${storeId}, world ${sealed.hash.slice(0, 12)} (was ${old ? String(old.world).slice(0, 12) : 'none'}); ${was}`;
}

/**
 * SF 2040's world refreshed to world-<n> (deploy/migrations/sf2040-world-<n>.json, scripts/storykit-sf2040.ts --next <n>):
 * what 2026-11-11-sf2040-world-2 says, for each refresh. Only while the game and its kept draft play the record's
 * `from`; every world it played before stays served (a was- row each).
 */
async function sf2040World(n, db, path) {
  if (!['on', 'owner'].includes(String(process.env.STORYKIT ?? '').trim().toLowerCase())) throw new Error('waiting: the Story Kit is off on this server (STORYKIT)');
  const rec = file(`sf2040-world-${n}.json`), worldBytes = file(`sf2040/world-${n}.json`);
  if (!rec || !worldBytes) throw new Error(`deploy/migrations/sf2040-world-${n}.json or sf2040/world-${n}.json is not in this build`);
  const R = JSON.parse(rec.toString('utf8'));
  const HEX = /^[0-9a-f]{64}$/;
  if (R.v !== 1 || R.slug !== 'sf2040' || R.n !== n || !HEX.test(R.from?.hash) || !HEX.test(R.world?.hash)) throw new Error(`sf2040-world-${n}.json is not SF 2040's world ${n}`);
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const g = db.prepare("SELECT id, code, meta FROM games WHERE slug = 'sf2040' AND id = ?").get(R.id);
  if (!g) throw new Error('waiting: /g/sf2040 is not in this database yet');
  const meta = JSON.parse(g.meta ?? '{}');
  if (meta.mode !== 'storykit' || meta.storykit?.packId !== 'sf2040') return 'left alone: /g/sf2040 is not SF 2040';
  if (meta.storykit.world === R.world.hash) return 'already there: /g/sf2040 plays the new world';
  if (meta.storykit.world !== R.from.hash) return `left alone: /g/sf2040 plays ${String(meta.storykit.world).slice(0, 12)}, not ${R.from.hash.slice(0, 12)}`;

  // the new world, checked as 2026-11-11-sf2040 checks its own before anything is written
  if (sha(worldBytes) !== R.world.hash || worldBytes.length !== R.world.bytes) throw new Error(`sf2040/world-${n}.json is not the record's world`);
  const text = worldBytes.toString('utf8'), W = JSON.parse(text);
  if (W.storykit !== 1 || W.id !== 'sf2040' || W.city !== 'sf') throw new Error(`sf2040/world-${n}.json is not SF 2040's runner world`);
  if (text.includes('/storykit/f/')) throw new Error(`sf2040/world-${n}.json names a file in the store, which this migration does not write`);
  for (const [who, c] of Object.entries(W.cast ?? {})) if (c?.glb != null && !/^assets\/characters\/sf2040\/[a-z][a-z0-9-]{0,39}\.glb$/.test(String(c.glb))) throw new Error(`the world's ${who} is not one of Mog City's SF 2040 bodies`);
  for (const [k, c] of Object.entries(W.voice?.clips ?? {})) if (!/^[0-9a-f]{8}-[0-9a-f]{8}$/.test(k) || String(c?.url) !== `assets/voice/sf2040/${k}.m4a`) throw new Error(`the world's clip ${k} is not one of Mog City's SF 2040 clips`);

  const { StoryStore, LIMITS } = await storykit();
  const s = new StoryStore(join(dirname(resolve(path)), 'storykit'));
  const storeId = meta.storykit.pack;
  const d = typeof storeId === 'string' ? s.db.prepare("SELECT id, world FROM drafts WHERE id = ? AND state = 'kept' AND game_id = ?").get(storeId, g.id) : null;
  if (!d) throw new Error('SF 2040\'s kept store draft is not in the store');
  if (d.world !== R.from.hash) return `left alone: the store draft holds ${String(d.world).slice(0, 12)}, not ${R.from.hash.slice(0, 12)}`;
  if (worldBytes.length > LIMITS.sealed) throw new Error(`the world is ${worldBytes.length} bytes, over a sealed world's ${LIMITS.sealed}`);
  const fresh = !s.db.prepare('SELECT 1 FROM blobs WHERE hash = ?').get(R.world.hash);
  if (fresh && s.used() + worldBytes.length > LIMITS.disk) throw new Error('waiting: the Story Kit store has no room for SF 2040\'s new world');
  if (fresh) {
    const p = s.blobPath(R.world.hash, 'json');
    if (!(existsSync(p) && sha(readFileSync(p)) === R.world.hash)) {
      mkdirSync(dirname(p), { recursive: true });
      const tmp = `${p}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
      writeFileSync(tmp, worldBytes); renameSync(tmp, p);
    }
  }
  const t = Date.now();
  const oldBytes = s.db.prepare('SELECT bytes FROM blobs WHERE hash = ?').get(R.from.hash)?.bytes ?? R.from.bytes;
  s.db.exec('BEGIN');
  try {
    s.db.prepare('INSERT OR IGNORE INTO blobs (hash, ext, bytes, at) VALUES (?, ?, ?, ?)').run(R.world.hash, 'json', worldBytes.length, t);
    const row = s.db.prepare("INSERT OR REPLACE INTO files (draft_id, kind, name, hash, ext, bytes, meta, inherited, at) VALUES (?, 'pack', ?, ?, 'json', ?, NULL, 0, ?)");
    // (the world it replaces stays the draft's, as a was- row: never swept, still served)
    row.run(d.id, `was-${R.from.hash}.json`, R.from.hash, oldBytes, t);
    row.run(d.id, 'world.json', R.world.hash, worldBytes.length, t);
    s.db.prepare('UPDATE drafts SET pack = ?, world = ?, touched_at = ? WHERE id = ?').run(text, R.world.hash, t, d.id);
    s.db.exec('COMMIT');
  } catch (e) { s.db.exec('ROLLBACK'); throw e; }
  try {
    const next = { ...meta, storykit: { ...meta.storykit, world: R.world.hash } };
    // (the module names the world it plays: 2026-11-11-sf2040's, with the new hash)
    const code = String(g.code ?? '').includes(R.from.hash) ? String(g.code).split(R.from.hash).join(R.world.hash) : g.code;
    db.prepare('UPDATE games SET meta = ?, code = ? WHERE id = ?').run(JSON.stringify(next), code, g.id);
    return `/g/sf2040 plays ${R.world.hash.slice(0, 12)} (was ${R.from.hash.slice(0, 12)}, kept); store draft ${d.id}`;
  } catch (e) {
    // (the games row is rolled back with the transaction; the store draft goes back to the world it had)
    try {
      s.db.exec('BEGIN');
      s.db.prepare("UPDATE files SET hash = ?, bytes = ? WHERE draft_id = ? AND kind = 'pack' AND name = 'world.json'").run(R.from.hash, oldBytes, d.id);
      s.db.prepare("DELETE FROM files WHERE draft_id = ? AND kind = 'pack' AND name = ?").run(d.id, `was-${R.from.hash}.json`);
      s.db.prepare('UPDATE drafts SET world = ? WHERE id = ?').run(R.from.hash, d.id);
      s.db.exec('COMMIT');
    } catch { try { s.db.exec('ROLLBACK'); } catch { /* as it is */ } }
    throw e;
  }
}

/** A table's columns (the app adds some at its first start, lib/db.ts: a fresh disk's database may lack them). */
const columns = (db, table) => new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));

/**
 * The Story Kit's store module (TypeScript, loaded the way the scripts load it: Node strips the types, and the resolve
 * hook, scripts/ts-resolve-hooks.mjs, finds the lib's extensionless imports). Loaded only for a migration that needs it.
 */
let sk = null;
async function storykit() {
  if (!sk) {
    register(pathToFileURL(resolve('scripts/ts-resolve-hooks.mjs')).href);
    sk = await import(pathToFileURL(resolve('lib/storykit-store.ts')).href);
  }
  return sk;
}

/**
 * Runs every migration not yet recorded, each in its own transaction, in order. The ones marked `async` (they load the
 * Story Kit's modules) run after the others; then the returned promise settles (deploy/boot.mjs awaits it). Without an
 * async one pending, everything has run when this returns.
 */
export function migrate(path = 'data/gamemog.db') {
  if (!existsSync(path)) return;
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY, at INTEGER NOT NULL, note TEXT)');
  const done = new Set(db.prepare('SELECT id FROM migrations').all().map((r) => r.id));
  const later = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    if (m.async) { later.push(m); continue; }
    try {
      db.exec('BEGIN');
      const note = m.run(db, path) ?? '';
      db.prepare('INSERT INTO migrations (id, at, note) VALUES (?, ?, ?)').run(m.id, Date.now(), String(note));
      db.exec('COMMIT');
      console.log(`migrate: ${m.id} (${note})`);
    } catch (e) {
      db.exec('ROLLBACK');
      console.error(`migrate: ${m.id} failed: ${e.message}`);
    }
  }
  if (!later.length) { db.close(); return; }
  return (async () => {
    for (const m of later) {
      try {
        db.exec('BEGIN');
        const note = (await m.run(db, path)) ?? '';
        db.prepare('INSERT INTO migrations (id, at, note) VALUES (?, ?, ?)').run(m.id, Date.now(), String(note));
        db.exec('COMMIT');
        console.log(`migrate: ${m.id} (${note})`);
      } catch (e) {
        db.exec('ROLLBACK');
        console.error(`migrate: ${m.id} failed: ${e.message}`);
      }
    }
    db.close();
  })();
}

if (import.meta.url === `file://${process.argv[1]}`) await migrate(process.argv[2]);
