# Hotel Week's cars

Every file here is Mog City's own model, made from nothing by `wagmi/storyrun/vehicles/hotel-week-build.py` (Blender 5.3,
headless; a copy of the cast crew's `HotelWeek/vehicles/build.py`) and packed by the Character Forge's own diet
(quantized, meshopt-compressed; names, materials and wheel pivots kept). No downloaded model, scan or texture is in any of
them; colour is by material and vertex colour.

| File | What | LOD0 tris |
|---|---|---|
| doug-sedan | Doug's unmarked task-force sedan: gloss black, push bar, A-pillar spotlight, hidden red and blue lights (grille, visor bar, rear shelf), a cabin for the passenger-seat scenes | 9.0k |
| patrol-cruiser | a marked patrol car of an invented department: white with navy doors, "PATROL" and the unit number as geometry, a silver stripe, an invented crest (a shield with two towers and a span), a roof bar | 12.4k |
| driftline-robotaxi | Driftline (an invented brand): a white EV crossover with a roof sensor dome, a spinning lidar puck, camera pods, a teal wordmark, a cabin with seat-back screens | 11.4k |
| mercer-sedan | an older boxy unmarked sedan, steel wheels, grille lights | 9.0k |
| gray-van, white-van | a panel van, grey and white | 8.4k, 8.2k |
| price-saloon | a long luxury saloon in deep green | 8.6k |
| jake-hatch | Jake's own deep-blue hatchback | 8.1k |

Each has `-lod1` (3-5k tris, no cabin) and `-lod2` (under 1k). The cars are look-alikes of nothing: no maker's name,
crest, badge or model lettering; the police department, its crest, Driftline and every plate are invented, and nothing in
Mog City claims a connection with any car maker, police department or robotaxi company.

## Added 30 Nov (the owner's choices)

| File | What | LOD0 tris |
|---|---|---|
| doug-interceptor | Officer Doug's car from Mission 02 on: "Interceptor Police Car" by **Naudaff3D** (Fab, Standard License, bought by the owner), processed for the game: black and white, POLICE kept, the maker-style "INTERCEPTOR" painted out and the city line under POLICE left blank (no city named; LIVERY.json), an invented crest with no lettering, red/blue beacons, a police cabin (laptop, partition). Phone copy `-phone` (1,024 px WebP, 37k tris, 0.65 MB) | 171k (2.26 MB) |

These files are **not** Mog City's own and **not** MIT: the licence allows use in the game only; do not extract or
redistribute the model. See `wagmi/storyrun/vehicles/THIRD-PARTY.md`.

The Waymo has no file: it is built at run time (`wagmi/storyrun/vehicles/waymo.js`, MIT, ported from Slop San Francisco).

## Added 30 Nov (evening): Det. Doug's own car, the hero coupe

| File | What | LOD0 tris |
|---|---|---|
| doug-coupe | Det. Doug's own car from Mission 10 on (the owner: a look-alike of the Training Day car, a black 1978-80 personal-luxury coupe): on the 1979 car's wheelbase and width (2.746 m, 1.82 m; 1.32 m tall, slammed ~5 cm) with a much shorter back than the real car (the owner, 30 Nov: 4.73 m long, rear overhang 0.98 m), deep gloss-black clearcoat, an upright chrome egg-crate grille standing proud, single rectangular lamps in deep chrome bezels with clear-over-amber corner lamps wrapping the fenders, a plain chrome stand-up hood ornament (no emblem), chrome blade bumpers with rubber strips and guards, a formal notch roof with a thin B post, one small opera window in a satin black vinyl C pillar and a sunroof; a slimmer back (tapered to 1.46 m at the tail, a narrower rear track) that sits low and level (deck level with the hood), horizontal tail lamps either side of the plate, chrome 72-spoke reverse wire wheels with knock-offs and thin whitewalls, a cabin (bucket seats, bench, dash with gauges, small chrome wheel). Made from nothing by `wagmi/storyrun/vehicles/doug-coupe-build.py` (Blender 5.3, Mog City's own, MIT like the cars above); no maker's name, badge, crest, emblem or lettering; the plate is invented. `-phone` 14.3k tris (cabin simplified), `-lod1` 4.3k (no cabin), `-lod2` 1.0k. Packed by the Character Forge diet (quantized, meshopt). Replaces the afternoon's stand-in of the same name. | 57.2k (0.35 MB) |
