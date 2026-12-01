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

- **Brands.** The screenplay writes a token (`{WAYMO}`, `{CLIFT}`, `{GTA}` ...) and the build says `script/dsl.mjs`
  `BUILD_WORDS`. The owner confirmed in writing (30 Nov) that Hotel Week may name GTA VI, PlayStation, Waymo and the Clift
  Royal Sonesta: the pack lists them in `licensed` (`LICENSED`: the names and the owner's attestation), which the gate accepts
  only on an owner-published showcase (`storykit/pack/gate.ts` rule 19). The gate script refuses every other real brand in
  the pack, Reddit included (the build says "the internet"). No GTA VI gameplay, footage or artwork and no real logo is shown.
- **One clock.** The countdown is the hours to midnight at the end of Day Seven; every mission and night starts with its
  countdown, and `time` steps move the clock on (the sky follows it: Mog City's campaign clock, HotelWeek/CONTRACT.md).
- **No passenger seat: every ride is driven** (the owner, 30 Nov: "no cutscenes with driving ... main character like GTA
  moving around the city as Jake or taking control as Det. Doug"). A `robotaxi` step is the Waymo with Jake at the wheel,
  a `ridealong` the player taking control as its driver (Det. Doug, Ruiz) with Jake in the passenger seat; Mog City plays
  both on its classic car controller, chase camera and boost, the route on the top-left map, the ride's talk as he drives
  (MogCity `wagmi/storyrun/hw-drive.js`). Doug drives the marked Interceptor (`doug-car`) in Missions 02-09 and his own
  coupe (`doug-coupe`, a stand-in model) from Mission 10. Jake's own car is Mission 14's. Every favor is filmed and logged;
  Mission 09 plays the log back. No cutscene shows a car being driven (STATUS-driving.md lists each one checked). No view
  of Jake riding is left either: Night Five's night bus is now the walk from its stop on Geary St to the hotel's door at
  2 a.m., the anchor's line over a phone's radio (the words as they were). A chase's car is the step's `chaserCar`
  (Mercer's sedan in Mission 08, the task force's unmarked sedan in Mission 12), never the grey kidnap van.
- **The nights.** Each night is a mission of its own whose `ritual` step holds the night's scenes in its beats.
- **Jake's body** is a private premium asset made with his real-life counterpart's consent; it is never in this repo.
