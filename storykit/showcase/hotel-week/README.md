# Hotel Week: the pack's sources

`storykit/packs/hotel-week.json` is the pack, a showcase (`SHOWCASE_PACKS`) on Mog City's San Francisco (`sf-mogcity-1`).
Nothing here is published: no migration, no record, no voices yet (the owner's rule, 30 Nov: nothing Hotel Week goes live).

| file | what it is |
|---|---|
| `script/act1.mjs` .. `act3.mjs` | the screenplay: 84 scenes, every spoken line, written once (notation: `script/dsl.mjs`) |
| `campaign.mjs` | the campaign: 14 missions and 7 nights, the countdown checked against the clock, lights, objectives, favors, evidence, state; writes `campaign.json` |
| `gen.mjs` | the pack, from the screenplay and the campaign |
| `sheets.mjs` | the seen people's Character Forge sheets (`sheets/`) and every voice |
| `ledger.mjs` | the continuity ledger, checked by the gate script |
| `narrative.mjs` | the narrative specification (HotelWeek/NARRATIVE.md), in the canonical words from a private file outside this repo |
| `LINES.md` | every line the gate voices (written by the gate script) |

```
node storykit/showcase/hotel-week/sheets.mjs
node storykit/showcase/hotel-week/campaign.mjs [--out <CAMPAIGN.json>]
node storykit/showcase/hotel-week/gen.mjs
node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --gate
node --import ./scripts/ts-resolve.mjs scripts/storykit-showcase-hotel.ts --lines storykit/showcase/hotel-week/LINES.md
node storykit/showcase/hotel-week/narrative.mjs --canon <canon.json> --out <NARRATIVE.md>
```

## The rules this pack keeps

- **Brands.** Real brands are never written here. The screenplay writes a token (`{WAYMO}`, `{CLIFT}`, `{GTA}` ...), the build
  says the fictional substitute (`script/dsl.mjs` `BUILD_WORDS`: Driftline, the Halcyon, the game, the console), and the gate
  script refuses any real brand in the pack.
- **One clock.** The countdown is the hours to midnight at the end of Day Seven; every mission and night starts with its
  countdown, and `time` steps move the clock on (the sky follows it: Mog City's campaign clock, HotelWeek/CONTRACT.md).
- **The passenger seat.** Jake rides all week (`robotaxi`, `ridealong`) and drives only when Doug tells him to (Missions 03
  and 04), and his own car only in Mission 14. Every favor is filmed and logged; Mission 09 plays the log back.
- **The nights.** Each night is a mission of its own whose `ritual` step holds the night's scenes in its beats.
- **Jake's body** is a private premium asset made with his real-life counterpart's consent; it is never in this repo.
