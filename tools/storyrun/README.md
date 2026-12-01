# The story runner's tools

`wagmi/storyrun` plays a Story Kit world (a sealed runner pack from GameMog's world store) on Mog City's own engine and
presentation. It is loaded only with `?pack=`; without it the game is exactly mc.gamemog.com.

## Test worlds (`test-packs/`)

- `native.json`: Mog City's own people (Dan, Jane, a Suit) on Dan's roadster. Two missions: a drive with Jane on the car
  phone (a recorded line), a cutscene, a choice, a DM, then a search, a fight and a transition card.
- `night-shift/world.json`: the Story Kit's Night Shift world: three forged people (the hero among them), a vehicle-sheet
  cab, 24 Kokoro clips, a chase. Its `.glb` and `.ogg` files are not committed. Copy them from the Story Kit branch:

  ```
  SK=$GAMEMOG_DIR/public/storykit      # GAMEMOG_DIR: a GameMog checkout with the Story Kit
  cp $SK/cast/test-night-shift/*.glb tools/storyrun/test-packs/night-shift/
  mkdir -p tools/storyrun/test-packs/night-shift/voice && cp $SK/packs/test-night-shift/voice/*.ogg tools/storyrun/test-packs/night-shift/voice/
  ```
- `fold-phone.json`: Fold Call, a world's calls on its foldable phone (`calls: { style: "fold" }`, docs/VCALL.md):
  FP-1 a video call from Jane at the wheel (`&autopilot=1&flowfast=1&mission=FP-1`), FP-2 on foot a call from Knox
  that rings until answered (E, or the phone's green button) and then a `vcall` played on the phone (`&mission=FP-2`).
- `tow.json`: Night Hook, two tows in a vehicle-sheet wrecker (the Story Kit's `wrecker` sheet: tow rig, light bar,
  opening doors): TW-1 hooks a stalled van (a ride of the world's, from its sheet) on 6th Ave and tows it to 11th Ave;
  TW-2 a blue sedan (the city's own body) to Chelsea Park. Both pass under the autopilot (`&autopilot=1&mission=TW-1`).
- `dressing-*.json`: still worlds (one mission that waits) for the set dressing (`wagmi/storyrun/dressing.js`), each
  with the look its `dressing` asks for: `blackout` (midnight, `blackout: "midtown"`), `christmas` (midnight,
  `holiday: ["christmas"]`), `xmasday` (the same at midday, for the hats), `snow` (midday), `rain` (twilight), and
  the city as it is at the same times for the before shots: `night`, `day`, `dusk`. A world without these words (or
  in the clear) is never dressed: `node --test tests/dressing.test.mjs`.

- `sf2040.json`: **SF 2040** (San Francisco, `?city=sf`), the owner's post-impact story: Cal Mercer rides Ranger (the
  world's car `{ "model": "mogcity/horse" }`) through the city after the asteroid Erebus, looking for his wife Nina and
  their daughter June, and finds the Iron Saints steering the Bio-Preserve's creatures with WARDEN-7's tone. An opening
  at the Embarcadero camp, then six missions in three acts, each with its own verb: Market Street (mount, gaits, collect
  in the saddle, the first saddle fight), Quiet Hooves (`sneak` past the Brood Mother's nest, medicine, Nina's note, the
  Brood Mother), Wild Horses (Old Silver, June's backpack, `drove` the herd into the corral), The Shepherd (WARDEN-7,
  three relays against a clock, the choice, Hollis's confession), Lafayette Park (`track` June's whistle, `flee` The
  Matriarch downhill and fight her, the reunion), Homecoming (hold the camp: three `waves`, Deacon Vale last), then a
  `coda`. Radio on the rides (`during` calls) and between missions (`between.radio`). Its design:
  `.scratch/story2/DESIGN.md`. `dressing.apocalypse: "dusk"`. Play it at
  `/?city=sf&pack=/tools/storyrun/test-packs/sf2040.json` (`&autopilot=1&autocard=1&flowfast=1` for the test drive).
  Stand-ins: Cal is Dan's body, Nina is Jane's, Hollis is Gears'; June is GameMog's hand-built `young-mother` body
  (`sf2040/june.glb`, credits beside it) stood at 0.88 (the cast's `scale`) until she has a body of her own. Street
  cutscenes take a shot's `act` as a set's do (`walk` to a point, `hug`: the reunion), and a lair boss's wake is framed
  by a short beat (`wakeShot: false` leaves it out).
  Every spoken line is voiced (Qwen3-TTS designs, `wagmi/radio/build/tts-voices.mjs` cal-*, nina-*, june-*, hollis-*;
  the picks in `wagmi/radio/build/tts/packs/sf2040.json`; Radio is Nina on the emergency band, its static baked in).
  The clips are `assets/voice/sf2040/<words hash>-<voice hash>.m4a`, listed in the pack's own `voice` plan (its `clips`
  urls), so the runner plays them on their subtitles and the speaker's jaw follows (a stand-in's face answers to the
  world's name: Jane's body moves with Nina's lines). After the script changes, voice it again (only new or changed
  lines are rendered; the rest of the pack is left as it is):

  ```
  WAGMI_TTS=~/tts-local WAGMI_TTS_MODELS=~/tts-local node wagmi/radio/build/pack-voices.mjs tools/storyrun/test-packs/sf2040.json
  ```
  (`--dry` lists what it would make, `--prune` deletes clips no line uses; a new speaker needs a voice in the packs file.)
- `sf-steps.json`: the SF 2040 steps close together by the Ferry Building (a test drive of about a minute): collect in
  the saddle, dismount, collect on foot, mount, a herd, two knights and a held scorpion boss.

- `horse-town.json`: **Ride Out** (a hometown, Bozeman's district: `?city=pkg&town=us-3008950&tc=...&ts=...&tv=district-3578-6179`
  with a local `&host=`, the address GameMog's play page gives it), a horse alongside the car: Wade drives the ranch
  truck to Bogert Park, gets out and mounts Dusty (`horse: { name: "Dusty" }`), rides to Soroptomist Park and on down
  Main Street, gets down, and drives on (the truck brought to the kerb near him: he left it 1 km back). Under the test
  drive (`&autopilot=1&autocard=1&flowfast=1&mission=HR-1`) it plays through in about 40 s; with `&realpace=1` a
  player's pace. Mog City's own Dan rides (no forged people, no clips).

### A stock car's paint and the stage set (any world; `node --test tests/storyrun.test.mjs`)

A world whose car is a stock one (`"car": "roadster"`) may give it a paint, `"carPaint": "#76B900"` (a colour, nothing
else: no livery, no logo): Mog City's roadster is built in it (`wagmi/game.js`; GameMog's `toRunnerPack` writes it from a
stock vehicle's `paint`). A sheet or model car has its own paint, so `carPaint` is refused there. A car parked while the
hero walks (an opening, a mission on foot) stands on the ground under it (`intro.js place`), not at 0, so it is there
on a hometown's streets. A cutscene's set may be `stage` (`stage-room.js`): an arena's keynote stage from the floor, lit
as a keynote is (a front-of-house key and a cool upstage rim on the presenter, haze in the truss's beams, an LED wall the
width of the stage glowing with the set's `sign` (a long sign shrinks to fit) and lighting the deck and the front rows),
the standing pit packed to the barrier (the city's own people, `PersonCrowd`, kept a metre clear of the set's people
and their walks), the seats rising behind it, phones up, the front row's mahogany chair at [-1, 3.5]; its `house`
`calm` (watching, swaying) or `up` (on its feet cheering: the rally crowd's takes, a bounce without them). A room may
carry `fog` (its haze), `envNight`, and a `tick(dt, t, S)` the set calls each frame (sets.js). A cutscene in a set is entered
through a dip to black (the set built and compiled behind it, the HUD out), and a set is held on its last frame
through the steps after it that stay in it (a `choice`, a `say`, the next set cutscene: `linger`), so a choice and
its reply are played in the room, not on the street outside it. Or a video call's office
as a room of its own, `office-<look>`.

### The street, the calls and the scenes (any world; `node --test tests/storyrun-talk.test.mjs`)

An `npc` may `push: 'chair'` (the executive chair rolled in front of them), wear a `lanyard`, and `walk` from where they
stand (`fwd` m along the player's heading, `right` m toward the kerb, over `secs`): a plant shown, not told
(`npc-dress.js`; the chair is gone when the mission ends). A mission's `say` waits (up to 6 s) for a car-phone call's
line on screen and keeps the call from starting another meanwhile, and a `beat` does too and keeps the call quiet through itself, so a mission's exchange is never cut
into nor a call's line said twice. A scene (a `vcall` or a `cutscene`) arriving while a call that spans the drive is
still on at the wheel lets it wrap first (`calls.wrapNow`: its resume line if owed, its wrap, up to 24 s). A call
waiting's office is built while it rings, and its picture is the call's one card from the moment it is answered; a
car-screen feed's name tag says a call waiting for someone else. The video call offices are eight: `exec`,
`startup`, `backstage`, `boardroom`, `kitchen`, `study`, `van` (a broadcast van's back), `greenroom` (an arena's green
room: the mirror's bulbs, the fruit, a jacket on the rail).

### A horse alongside the car (any world; `node --test tests/storyrun-horse.test.mjs`)

A world whose car is a car and whose story mounts or rides a horse (`mount` / `ride` steps, or a `horse: { name }`;
`pack.js horseAlongOf`) gets Ranger (by the world's name for him) saddled alongside the car: **the two rides**
(`wagmi/game.js`, `WAGMI.rides`). One of them is the city's car entity at a time, the one he is in or last left, so
every step, the GPS, the camera, the fight and the test drive read it as they read SF 2040's horse (`car.kind
'horse'`); the other stands by where he left it (its body in the street, `wagmi-parked`: solid to him and to the
traffic; a horse stood by keeps his idle). F beside the one stood by swaps them over and gets him in or up, so the
player can go from the horse to the car and back at any time on foot. The car's own numbers (box, framing, paces,
handling, name, lamps, a mission's worn ride) are kept while he rides and put back after.
- `ride` (`to`, `radius`, `stop`, `objective`, `bonus`, `flag`, `stopTimer`): a drive on the horse; off him, 'Get back
  on Dusty.' A world with no horse plays it as a drive.
- `mount` (`at`): the horse is stood at the place's approach (where he can be walked up to, clear of its walls) as the
  mission starts; in the car, the hero drives to the place's front if over 60 m off, gets out, and climbs up.
- `dismount`: as before; in the car (not on the horse) it is done at once.
- Each step's ride (`runner.js rideFor`, `rides.js rideWanted`): a mount or a ride wants the horse; a drive, its
  stops, a tail, a chase, a tow, a convoy or a passenger the car. In the other one he gets out or down first (the test
  drive at once); on foot the two are swapped where they stand; one left over 150 m off is brought to him (the horse
  at his whistle, the car to the nearest kerb). `W.rides.lock` is the wanted ride while the step runs: F at the other
  does nothing, `W.ride.getIn` swaps to it first (so the test drive's quick get-in mounts the horse for a ride).
- Each mission starts with the car the ride (a checkpoint with the ride it was taken on); no town car is taken
  (`wagmi/jack.js`) while he is on the horse or a step wants him.

### The SF 2040 steps (San Francisco; `node --test tests/storyrun-sf2040.test.mjs`)

- `fight` with `foes` and/or `boss`: the library's creatures (`creature-knight`, `-ogre`, `-centaur`, `-ape`, `-mech`,
  `-scorpion`, `-trex`) through `W.creatures`: `foes: [id | { id, count, height, name, heavy, stats }]` round the
  `arena`, `boss: { id, name, height, phases: [0.66, 0.33], stats, at: '@place', hold: { wake, leash } }` under the boss
  bar (with `hold` it waits in its lair until he comes within `wake` m or hits it, then fights within `leash` m of
  home). `wake: [who, line]` is said when it wakes; `counter`, `barks`, `hp`, `timer`, `why` as a fight of men. Done when
  every one is down. At most 8 creatures; refused outside San Francisco. A fight of men (`enemies`) is unchanged.
- `collect`: `{ kind, label, items: ['@place' | [x, z] | { at: [x, z], name }], need, look: crate | case | bag | can,
  color, radius, objective, barks }`: glowing pickups with a beam, on the radar, the route to the nearest one left, the
  tally on the HUD ('FOOD 3/5'), taken on foot or in the saddle (1.6 m further). Done when `need` (all) are taken.
- `mount` (`at`: Ranger stood there first) and `dismount`; `walk` with `enterCar` / `leaveCar` say Mount / dismount on a
  horse. Every leg, chase and the GPS work in the saddle: the horse is the car entity (wagmi/horse).
- `herd`: `{ id, creature: 'creature-horse', at, count, radius }` wildlife for the mission (gone when it ends, or with
  `{ type: 'herd', remove: id }`). For a set piece: `hold: true` keeps each where it stands, never running (WARDEN-7's
  dead hulk); `walkTo: '@place' | [x, z]` walks them there together; `scatter: true` sends each its own way. A herd
  step naming a standing herd's `id` and no `at` changes what that herd does (M4's consequence beat).
- `mount` takes `arm: 'bat' | 'bottle'` (something in his hand for the saddle's blows: J from the saddle).

### The wild steps (the verbs of SF 2040's rides; each tells the test drive what it needs in `M.wild`)

- `sneak`: `{ to, radius, sleepers: [{ id, at, name, height, yaw, ears }], objective, help, warn: [who, text], why, woke }`
  past sleeping creatures to a place. Each hears him within a distance set by his gait (a horse's walk 6 m, trot 17,
  gallop 36; a man walking 6, running 11) times its `ears`; while one does, the NOISE bar fills (faster the nearer), and
  drains when none does. At half it stirs (a growl, `warn`); full, or hit, they wake: the step fails (`why`, the tip:
  walk with Q) or, with `woke: <step id>`, goes there. They are on the radar, and gone when the step ends.
- `flee`: `{ to, radius, creature: { id, name, height, boss, phases, stats, at }, behind, speed, catch, grace, keep,
  objective, alert, barks: { <secs in>: [who, text] } }` a creature on his heels to a place (from its `at`, else `behind` m back). It is never quite as fast
  as a gallop (`speed`, 11) and gains on anything slower; far behind (32 m) it closes up. Within `catch` m of its body
  for `grace` s in all it has him (fails, tip: gallop); knocked out fails too. A bar shows how close it is. `keep: true`
  (with an `id`) keeps it for the next fight: that fight's `boss.from: <the flee's id>` fights the same creature.
- `drove`: `{ herd: <a herd step's id>, to, radius, need, pull, label, objective, help, barks }` a herd driven into a
  pen: they run from him, so he rides round behind them; running and near him they drift toward the pen (`pull` m/s);
  in, they stay. The route leads behind the herd, the pen is a green ring; the counter keeps the tally ('HORSES 2/3').
- `track`: `{ at, radius, label, cue: 'whistle' | 'ding', every, objective, help, hint }` something heard, not seen: no
  route, a bar that fills as he nears, and a sound from the place every `every` s (the whistle's three short blasts,
  louder and brighter as he nears) with 'Warmer' / 'Colder'. After `hint` s (90) the route is given.
- `fight` takes `waves: [{ foes, boss, from, pause, say, alert, objective, wake }]`: after the step's own foes and boss
  (if any), each wave comes in turn once the last is down, `pause` s later (5), running in from its `from` place, its
  `say` line in the breather; he gets back a third of what he lost between waves. The counter shows WAVE n/N. A boss
  (in a wave or not) with `from: <flee id>` is the creature that flee kept.

### Between missions, Continue, the coda

- a mission's `between.radio: [[who, text], ...]` is said over the radio a few seconds into the free roam before it
  (`radioAt` s, 4), cut off when he reaches the start.
- Continue: every checkpoint reached is saved (`mc.pack.<id>.v1`'s `resume`, the runner's snapshot); loading the story
  again (no `?mission=`, no test drive) puts him back in that mission at that checkpoint, under a CONTINUE card. Passing
  the mission clears it. `&nosave` leaves the save alone.
- a world's `coda` (an opening's shape: `place`, `shots`) plays after STORY COMPLETE and the title: a post-credits
  scene.
- the test drive's `&fair=1`: fights and chases without the autopilot's help (no health topped up, no finishing blow),
  to see whether a fight can be won by a player pressing J; `&realpace=1` with it for a player's pace.

On a local server (`python3 -m http.server 4981 --bind 127.0.0.1` in the repo):
`http://127.0.0.1:4981/?pack=/tools/storyrun/test-packs/native.json`.

- `packs/mog-city.json` (repo root, committed): Mog City's own story as a world, the parity world: the opening and
  Missions 1-3 (Bagged, Burner, Occupied). Its cutscenes are `scene` steps naming Mog City's own set pieces (`opening`,
  `m1.arrival`, `m1.tracker`, `m2.start`, `m2.crash`, `m2.chat`, `m3.garage`, `m3.rally`, `m3.dump`, `m3.home`; `m1.park`
  as a step's `dress`, `m1.van` as the drive's `dressNear` 320 m out), its car-phone calls are Mog City's own by id
  (`{ "type": "call", "ref": "m1-drive" }`; a mission's `between.step` 'free:J' / 'free:G' rings m2-handoff and
  m3-handoff on the way to the J and the G). Mission 1's steps are the runner's own on Mog City's parts (the drive's
  area cards are its `areas`, the get-in its `from.getIn`); Missions 2 and 3's play steps name Mog City's own mission
  phases by `ref` (`m2.go`, `m2.tail`, `m2.yard`, `m2.fight`, `m2.chase`, `m2.phone`, `m3.square`, `m3.rigs`,
  `m3.escape`, `m3.ret`: m2.js / m3.js `playPart`, their own rules, objectives, calls and fail reasons). A mission's
  `after` is its afterword (DMs, a line) after MISSION PASSED; its `pass.stats` take `{ label, stat, of }` or
  `{ label, value }`. Read from the game's own origin on any host: `?pack=/packs/mog-city.json`.

## A sealed world from a local Story Kit store

A store's world and its files are content-addressed (`/storykit/f/<sha256>.<ext>`). Copy the world's blobs (the store's
`files` rows for the draft) into one folder, serve the repo with `/storykit/f/` mapped to that folder, and pass the
server as the dev host: `?pack=/storykit/f/<world hash>.json&host=http://127.0.0.1:4981`.

## The test drive (`drive.mts`)

Under the shared Chrome lock, from the GameMog checkout:

```
node --import ./scripts/ts-resolve.mjs MogCity/.scratch/integrate/reg/locked.mts \
  <repo>/tools/storyrun/drive.mts http://127.0.0.1:4981/ /tools/storyrun/test-packs/night-shift/world.json <shots prefix> 220
```

It loads the world with `&nogate&trailer=0&autopilot=1&autocard=1&flowfast=1`, prints every message the game would post
to a framing GameMog (`ready`, `mission-start`, `progress`, `mission-fail`, `mission-end`, `story-end`), the page's
errors and the autopilot's nudges, and saves a JPEG every 20 s.

## Side by side (`parity.mts`) and stills (`moments.mts`)

`parity.mts <base> ship|pack <prefix> [moments]` takes the same moments in the shipped game (`?m1=...`) and in
`packs/mog-city.json` (`&step=...`): the opening at 22 s, Mr. Big's study at 52 s, Jane's call, the fight, the tracker
close-up, MISSION PASSED. `moments.mts <base> <world> <prefix> [query]` takes a world's gate, first call, choice, night
drive, cutscene close-up and MISSION PASSED.

`parity23.mts <base> ship|pack <prefix> <moments>` does the same for Missions 2 and 3 (`m2meet`, `m2tail`, `m2yard`,
`m2fight`, `m2chase`, `m2chat`, `m2passed`, `m3garage`, `m3rigs`, `m3escape`, `m3passed`; the shipped game at
`?nointro&m2=...` / `?m3=...`, the world at `&mission=M2&step=...`). `m1diff.mts <base> ship|pack <prefix>` checks
Mission 1's get-in, its Garment District card and the van at the park 320 m out in both.

A test drive of a long mission inside the 4-minute Chrome budget: `drive.mts ... 225 "mission=M2&skipscenes=4&missionsecs=600"`
(authored scenes skipped after 4 s, as a held Space would); `flowfast=0&autocontinue=1` plays the free roam between
missions too (the test drive is put down by the next one's corona).

## The cast close up (`lab/people.html`)

`/lab/people.html?a=<glb>,<glb>!,dan&view=face|close|mid|full&t=1` stands bodies side by side, each built as `cast.js`
builds a forged person (Dan's clips, the face, the set's key, fill and rim on a close shot), the same lens on each
head; a name ending in `!` is drawn with `polish.js` (the hair lit as one head of hair with a strand's sheen and soft
edges, the scalp's line at the temples drawn again without its teeth, pores and skin's light, wet eyes), so
`x.glb,x.glb!` is a before and after; `&polish=r8` draws `!` with r8's finish instead (the last round's look). `&hide=<regex>` hides pieces by material name (`^suit` the made jacket, `^clothes` the pack's garments),
`&clip=bind` the rest pose, `&light=golden|night|street`.

## Address switches

| Switch | What it does |
|---|---|
| `?pack=<world>` | the world (allow.js: sealed `/storykit/f/<sha256>.json` on gamemog.com; locally also the dev host's drafts and these test worlds) |
| `&host=<origin>&game=<id>` | the framing GameMog (messages go there only) and its game id (`result` messages) |
| `&mission=<ID>` | start at that mission |
| `&step=<id>` | start that mission at that step, where the step's `from` puts him (`{ car, dan }` marks, or a place) |
| `&nogate` | no start gate |
| `&autopilot=1` | the test drive (autopilot.js); with it calls are answered and the first choice taken |
| `&autoanswer=1`, `&autochoose=<n>` | answer calls; take option n of every choice |
| `&autocard=1`, `&flowfast=1` | short cards; no free roam between missions |
| `&missionsecs=<s>` | the test drive's time limit per mission (240) |
| `&skipscenes=<s>` | under the autopilot, each authored scene skipped after s seconds |
| `&keyart=1` | under the autopilot, a wide and a square JPEG of the first drive, posted as `keyart` |
| `&realpace=1` | under the autopilot, a player's pace: no leg jumped, a sneak walked round its sleepers |
| `&fair=1` | under the autopilot, no health topped up and no finishing blow (is the fight winnable?) |
| `&nosave` | no Continue checkpoint saved |
| `&polish=0` | every forged person as their GLB has them (no `polish.js`: hard hair cards, the skin ungraded), for a look at the difference |
| `&polish=r8` | every forged person with r8's finish only (alpha to coverage, the skin graded), the look before people2 |

## Hotel Week (local only, never committed: `test-packs/hotel-week/`)

`hw-world.mts` seals the story crew's pack (GameMog `storykit/packs/hotel-week.json`, from the worktree `--gamemog` names)
into `test-packs/hotel-week/world.json`, the bodies and voice clips linked, never copied. Every ride is **driven** (the
owner, 30 Nov): a `robotaxi` step puts Jake at the wheel of the Waymo, a `ridealong` puts the player at the wheel as its
driver (Det. Doug's Interceptor M02-M09, his coupe from M10, Ruiz's patrol car), Jake in the passenger seat, all on Mog
City's own car controller, chase camera, boost and touch controls, the route on the top-left map (a computer's radar
moves there for the drive, `body.hw-driving`) (`wagmi/storyrun/hw-drive.js`). A chase's car is the step's `chaserCar`. `&driveassist=<s>` steers only the drives along the GPS route for a playtest that plays
the rest itself, a long leg jumped after `<s>` s of real driving (`autopilot.js` drivesOnly); `&autopilot=1` steers them
too. `hw-slice.mjs --assist <s> [--missions M08 --step escape]` plays the slice (or a mission jump) that way.

### The campaign's slices after the opening (`hw-sets.mjs`)

The quality loop's slices s2..s6 (HotelWeek/ACT-ROUNDS-PLAN.md): s2 M03,M04,N2; s3 M05,M06,N3,M07; s4 M08,N4,M09,M10,N5;
s5 M11,M12,N6; s6 M13,M14,N7. Each is a set of 12-16 named beats (a cutscene's shot `step/si/secs`, or a played moment's
page test `when/wait`; the jump step, its clock, and `drive` for a drive seen in the chase camera, played by the assist).

| Command | What it does |
|---|---|
| `hw-slice.mjs --set s2 --both --out <dir>` | plays the slice's units on the computer (1280x720), then the phone (393x852, touch, a phone's user agent), the drives (and a favour's drive) by the assist, calls answered, the horn on cue, fights fought, a fail retried twice; logs `<prefix>-desktop.jsonl` / `-phone.jsonl` (prefix `s2r0-slice`) |
| `hw-slice.mjs --missions M08,N4 [--phone]` | exactly those units |
| `hw-beats.mjs --set s2 --learn <dir>/s2r0-slice-desktop.jsonl` | the set's clocks from that run into `hw-sets-clocks.json` (`"s2": {...}`); no Chrome |
| `hw-beats.mjs --set s2 --both --sheet --out <dir>` | the set's beats, computer then phone (`s2r0-NN-<beat>(-phone).png`), and the labelled sheets `s2r0-sheet-desktop.png` / `-phone.png` |
| `hw-beats.mjs ... --dextra '&gfx=high'` | url params for the computer's shots only (headless Chrome's Auto settles on the low tier, no sun shadows, on a busy Mac) |

The beat camera's gate (hws2q1, `framing.js frameProblems`, `hw-check.mjs FRAME`): a beat is `ok: false` (and the run exits 1)
when it was not reached or has any problem: the speaker off the picture or more than 15 m from the lens (a shot marked
`pov: true` is exempt), anyone the shot names (its on, at, the people its lens is written on) more than 50 m off, a lens
within 0.4 m of a person, on a phone the speaker's head outside the middle 60% of the width, a line said with no one on
the picture. With `--only --sheet --prior <logs>` the summary counts the sheet's other beats from their earlier logs.

A street scene's people (`npc` steps placed by the player) are stood where its cutscene is played: its `place`, put first
by the first of them, so a `?step=` jump and a full run stage it alike. A street cutscene may carry `kerb: { car: { along } |
false, hero: { along, out, face }, people: { <name>: { along, out, face } } }` (the hero's car parked against the nearest
kerb, the people on the pavement in the kerb's frame: `along` m down the kerb from the car's middle, `out` m from the kerb
line, `face` a name or degrees off the kerb's way, + toward the road), lens points `{ kerb: [along, out, up] }`, and `cars:
[{ car: 'hotel/white-van', name, along, out (-1.05), yaw }]` (or `fwd`/`right` from the hero without a kerb) parked for its
shots and put away after (`keep: true` leaves them). A night's ritual holds each set on its last frame into the next beat
and plays the beats after a set of its own (N2's news) in Room 1412, at the window.

(hws2q2 cinema) More for writing and checking a scene's lenses:
- `W.hwLensTry(cam, look, fov, aspect)`: the shot's people as a lens written like a shot's (points, `{ rel }`, `{ kerb }`,
  `{ front }`, a set's room points) would see them now, for an aspect (1.78 a computer, 0.46 a phone), without moving the
  camera: each one's head on the picture, depth, cover and nearest distance. Evaluate many lenses at one moment of a
  `?step=` jump instead of re-shooting each.
- A shot's `port: { ..., aim: false }`: a portrait lens composed for two people is held as written (the auto-aim onto the
  speaker alone had pushed the other out of the tall frame).
- A station line-up cutscene's `lotFace: { <mark>: { <mark>: weight } }` turns people on the lot's marks (`jake`, `doug`,
  `teo`, `boyd`): each faces the weighted sum of the ways to the others.
- A horn favour's `watch` names a mark a staged place leaves (`M.watchMarks`, the cold storage's `@cold-side-door`): the
  mission's car is parked at the mark's kerb and a long lens is held on it while he waits (hotelweek.js `watchLens`);
  `W.hwWatchFrame()` gives the watched door's bounds on the picture, and a beat's `watch: { area }` (hw-sets.mjs) fails
  when they are off the picture, outside its middle 80%, or under `area` of it.
- The story's people on the street stand on a soft contact shadow (`contact.js`, one instanced decal, every tier; darker
  where the tier has no sun shadow map).

