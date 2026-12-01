# Mog City's title art (assets/ui/keyart)

The title screen is set as GameMog's thumbnails are (the owner, 30 Nov 2026: "stick to the style and look and feel of
the THUMBNAILS, just larger for a title page" and "don't make a replica, make it stylish like the thumbnail but outfitted
for a title page"). Its stills are shot in the game itself, one composition per screen shape, never the link poster
(og.jpg) enlarged:

| File | Shape | Size | Composition |
|---|---|---|---|
| `mc-land.webp` | wide screens (over 6:5) | 2560x1440, ~220 KB | Dan by his car on the right, the towers over them, the Empire State past his shoulder; the left half's dark facades and sky for the lockup and START |
| `mc-fold.webp` | squarer (3:4 to 6:5, the Fold open) | 1600x1920, ~200 KB | the lockup and START over the avenue's sky, Dan and the car below |
| `mc-port.webp` | upright (under 3:4) | 1080x1920, ~140 KB | the same, taller |

Fifth Avenue at about 47th St at dusk (the `twilight` preset, the road's sheen turned down: `wet`), from the kerb at
0.3 m: a low hero angle looking up, as the thumbnail is. Dan in his own clothes, arms folded (the `arms` clip's top half
over the `idleLook` clip's legs, `pose.js`), a soft warm key on his face and a cool rim from behind (`stage.js`).

## Remaking them

In headless Chrome on `/?nointro&tier=high&noaudio`, once `WAGMI.app.ready`:

1. set the viewport to the still's size (dpr 1);
2. `window.__K = <mc-land.json | mc-fold.json | mc-port.json>`, then run `stage.js` (the lens, the car, Dan, the lights,
   the HUD hidden) and `pose.js` with `window.__POSE = { top: 'arms', legs: 'idleLook', t: 1.0 }`;
3. to frame a new shot: `window.__A = { pos: [x, y, z], at: [sx, sy], fov }` and `aim.js` aims the lens so Dan's hip
   lands at (sx, sy) of the frame; screenshot; `proj.js` reports where Dan's head and feet, the car and the Empire State
   fall (0..1 of the frame);
4. `cwebp -q 85 -sharp_yuv -m 6 <png> -o assets/ui/keyart/mc-<shape>.webp`.

**The lens's shape:** `stage.js` sets the camera's aspect to the viewport's. (The first set of stills, 30 Nov, set a
1000x1000 view offset, which squeezed every still to a square lens: people looked wide and squat on the wide stills and
thin on the upright ones.)

The live touches over them (the street lamps, the deli's sign, the car's light strip, cars down the avenue) are
`MC_OWN_ART.fx` in `index.html` (`mcTitleFx`), in fractions of the still.
