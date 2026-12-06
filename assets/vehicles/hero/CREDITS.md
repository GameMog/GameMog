# Hero cars: downloaded models, CC BY 4.0

The hero cars a Story Kit world can give its player (`{ model: 'mogcity/cheetah' | 'mogcity/goblin' | 'mogcity/musclegt' }`,
`wagmi/storyrun/glbcar.js`), each licensed under **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). The adapted
files in this folder are shared under the same licence; they are **not** covered by the MIT License in `LICENSE`. Built by
`tools/vehicles/import-car.mjs` from the downloads (never committed; each file's asset extras record its source and the
download's SHA-256). The game shows these lines on its Credits page (`wagmi/credits.js`).

| File | Credit | Changes |
|---|---|---|
| `cheetah.glb` | "Generic Supercar "Cheetah"" by mk2design, CC BY 4.0, https://sketchfab.com/3d-models/f5420af7b30c4e8c874be33cc58724f2 | shadow plane removed; textures resized to 2048 px and re-encoded as WebP; welded, quantized, meshopt-compressed |
| `goblin.glb` | "Fictional supercar - V12 Goblin" by ollitei, CC BY 4.0, https://sketchfab.com/3d-models/0a20e49ad5774d778567cb5c3f345786 | as above; specular-glossiness materials converted to metal-roughness |
| `musclegt.glb` | "Muscle Car Concept" by ViktorKom, CC BY 4.0, https://sketchfab.com/3d-models/aa5dbdc7d492478ababfd4d385b8339f | as above; its wheels split from its body by geometry (four MWh_ nodes) |
