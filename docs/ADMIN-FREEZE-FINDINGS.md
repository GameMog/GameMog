# The admin freeze of 2 Dec 2026: findings

Since the morning of 2 Dec, loading the owner's admin page held the server's event loop long enough for Render's
health check to fail and the instance to be restarted (09:52, 11:10, 12:25, 20:06, 20:19 PT). Nothing crashed: one
synchronous call was simply taking seconds to minutes.

## The culprit

**Commit `701eee8e`** (2 Dec, 07:55 PT, "Lists show every game a visitor can open; Create story builds never fail on
fixable budgets"), its "Frisco Trail" rule in the story gate. Line numbers are at `7e7621d3`.

- `storykit/pack/cities.ts:248` and `:254`, in `foreignIn`: for each of the 88 signature words ("Chicago", "Frisco",
  ...) it asks `places.some((n) => wordIn(w, n))`, and `wordIn` builds a **new RegExp for every place name**. It does
  this before it looks at the text at all, so every text pays for it whether or not it names a city.
- `storykit/pack/gate.ts:789`, in `gatePack`: calls `foreignIn` once for **every text of the pack**, handing it every
  place name of the town.

So one gate of a hometown pack costs (the pack's texts) x 88 words x (the town's places) RegExp builds. Before the
commit it was (the pack's texts) x 88, and the town's size did not matter.

How the admin page reaches it, on every load, for every published hometown story:

```
app/admin/page.tsx:73            storyTownsAdmin()
lib/storykit-publish.ts:344      townGap(g.meta, id ? storyStore().world(id) : null)   <- the world is made first, needed or not
lib/storykit-store.ts:426        voicePlanOf(pack, '', townOf(pack).city)
storykit/pack/runner.ts:32       gatePack(pack, { ..., city })                          <- the whole pack gated again
storykit/pack/gate.ts:789        foreignIn(text, city, self, every place name)          <- once a text
storykit/pack/cities.ts:254      new RegExp(...) once a word, once a place name
```

## Why it was never a problem before

The admin page has gated every published hometown story on every load for as long as the Story towns card has existed
(`storyTownsAdmin` makes each story's world just to hand it to `townGap`, which only reads it for a town served as a
district). That was wasteful but cheap: about 20 ms for a small story, about half a second for a showcase. `701eee8e`
made each of those gates roughly 50 to 100 times slower on a town of Oakland's size (more on a bigger one), and every
published hometown story pays it on each load. Publishing Home Court at 08:25 added one more story to the loop; it is
not the cause.

## Measured

On this checkout's own fixtures, Node v22.23.5, a 2-core Xeon 2.1 GHz container. The town is Oakland's city package
(`storykit/hometown/fixtures/oakland-us-0653000.citypackage.json.gz`: 877 places, 876 a story may name).
"Before" is `f696ac81`, the commit under `701eee8e`.

| What | Before | At `7e7621d3` | Patched |
|---|---|---|---|
| One text through `foreignIn` with the town's names | 0.09 to 0.10 ms | 29.6 to 37.2 ms | 0.007 ms |
| The same with 1,752 names / 3,504 names | 0.1 / 0.1 ms | 59 to 64 / 114 to 128 ms | 0.007 / 0.007 ms |
| `gatePack`, the Okemah fixture story moved to Oakland (8 KB pack, 10 lines) | 12 to 25 ms (a process's first run 133 to 166) | 1,832 to 2,366 ms | 9 to 14 ms (first run 123 to 124) |
| `gatePack`, Jensen Heist's pack (120 KB, 1,107 texts) on the same table | 429 to 495 ms | 35,275 ms | 407 to 564 ms |
| `gatePack`, Mandi's Revenge's pack (111 KB, 767 texts) on the same table | 513 ms | 24,056 ms | 553 ms |
| `storyTownsAdmin()`, 3 small published hometown stories | 52 to 71 ms | 5,893 to 6,006 ms | 1 to 9 ms |
| `storyTownsAdmin()`, 20 such stories | not run | not run | 4 to 12 ms |
| `storyTownsAdmin()`, 3 stories whose town is served as a district only | 49 to 58 ms | not run | 45 to 58 ms |

Jensen Heist and Mandi's Revenge are published as hometown stories by migrations (`deploy/migrate.mjs`:
`2026-11-18-jensen-heist`, `2026-11-27-mandis-revenge`), so unless they were taken down since, they are in the admin
page's loop on production with Home Court and every other hometown story. On a table of Oakland's size those two
packs alone are 59 s of every admin load at `7e7621d3` (35.3 s + 24.1 s), against about 1 s before. (The two packs
were timed on Oakland's table, not their own towns', which the repo does not hold: the gate refuses their places and
still checks every text.)

**NOT ASSESSED: production.** This was measured on the repo's fixtures, not on the server: how many hometown stories
are published, how many places Fayetteville's and Jensen Heist's own towns have, and the real length of the freeze were
not read. The log line `[admin] story towns <ms>` (added in `7e7621d3`) names it on Render: it should carry nearly all
of the page's time before this patch and almost none after.

## Ruled out

- **The uncached town package** (`cityPackageByLock` -> `cityPackageFromStore`, `lib/hometown/towns.ts:161`): real,
  small. 1.9 ms a read for Oakland's 193 KB package, 2.5 ms for `cityTableOf`.
- **Hotel Week r54 to r57** (728 files, a `was-` row a release): nothing on the page scans the store. `usage()`,
  `storyReconcile()` and `backupsAdmin()` are a few SQL counts, one `statSync` a story game and one manifest read.
  Hotel Week is set in San Francisco, so it is not in the Story towns loop either.
- **The lists change in `lib/db.ts`** (same commit): `json_extract` over 85 rows.
- `builderStatus()` / `townsStatus()`, `stats`, `mcStats`, `perfAdmin`, `adminGames`, `adminWorlds`, `adminScores`,
  `activeNow`, `kartReports`, `dareLoop`: SQL on small tables, no file work beyond the above. Their times on production
  data are NOT ASSESSED; the lists change above is the only change to any of them that morning.

## The fix

1. `storykit/pack/cities.ts`, `foreignIn`: ask the text first, with one RegExp compiled once a word (`WORD_RE`), and
   go through the town's place names only for a word the text actually names. The answer is the same (a word is
   foreign when the text names it and no place name of the town's has it); the cost no longer depends on the town.
2. `storykit/pack/gate.ts`, `gatePack`: list the town's place names once a pack, not once a text.
3. `lib/storykit-publish.ts`, `townGap` and `storyTownsAdmin`: the world is passed as a function and read only when it
   is needed (a meta with no town pinned, or a town served as a district). A story on a whole town, or on a town not
   built, is no longer gated by the admin page at all.
4. `scripts/storykit-hometown-check.ts`: a check that a text naming no other city never goes through the town's place
   names (counted, not timed). It fails on `7e7621d3` and passes here.
5. `scripts/check.ts`: the "Games tab, fed by adminGames" check was already failing at `7e7621d3` (the section timers
   moved `adminGames()` into a `const`); it now accepts that form.

Checked:

- The patched `foreignIn` against the original on 14,274 texts (every string of the repo's packs and fixtures, and
  texts made to hit each rule) in 20 settings: 125,592 comparisons, 14,971 of them naming another city, 0 differences.
- The whole gate's answer on 88 hometown packs whose titles and lines name other cities, original against patched:
  byte-identical, 24 of them with a foreign-city warning.
- `npm run check`: all checks passed (2,244). `npx tsc --noEmit -p .`: clean.
- NOT RUN: `npm run check:platform` (it needs the dev server and Chrome), and nothing was run against production.

## The same slow gate, elsewhere

Every path that gates a hometown pack runs in the web process and was slowed by the same amount; fix 1 cures all of
them: a hometown Create or Mog (each builder pass, and opening the draft), the creator's work page (the draft's status,
its pack, every voice clip stored, the seal), publishing, and the owner's re-voice list (every published story).
Until this ships, a hometown story being made can hold the server the same way the admin page does.

## Left as it is

- A story whose town is served as a district only still has its world made on each admin load (about 15 to 20 ms a
  small story here). Keeping `townGap`'s answer for the sealed world and the bundle it plays would make that free.
- `cityPackageFromStore` is still read and parsed on every call (the 64-entry cache in `cityPackageByLock` covers only
  the in-process builder's bundles).
- The admin page still runs every section synchronously in one render. With this patch the Story towns section is a
  few milliseconds; the per-section timers stay as the alarm.
