# Third-party work in Hotel Week's cars

## The Waymo (`waymo.js`): ported from Slop San Francisco

`wagmi/storyrun/vehicles/waymo.js` is a by-hand port of the Waymo detail pass in Slop San Francisco
(https://github.com/unable12/slop-sanfrancisco, `js/waymo-detail.js`, `docs/vehicles/waymo.md`), changed for Hotel Week
(a generic grille and running lights, the name as plain text, named nodes, seat marks and a full cabin; see the file's
header). It builds on the city's lofted car body (`cities/sf/js/actor-models.js`, Slop San Francisco / slop-newyork, see
`cities/sf/NOTICE.md`). No logo artwork is used; the owner has written permission for the Waymo name.

```
MIT License

Copyright (c) 2026 Mr.doob
Copyright (c) 2026 Kamil (@unable0_) — San Francisco contributions

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Doug's car (`assets/vehicles/hotel-week/doug-interceptor*.glb`): a purchased model

"Interceptor Police Car" by Naudaff3D, bought by the owner on Fab under the Fab Standard License, which allows its use in
the game and not the redistribution of the source. Only processed game files ship here (made by the private
`HotelWeek/vehicles/interceptor.py`: resized, decimated, new wheels, beacons, an added police cabin, "INTERCEPTOR" painted out,
the city line under POLICE left blank, and an invented crest with no lettering; the livery's words and texture hashes are in
`assets/vehicles/hotel-week/LIVERY.json`, checked by `tests/hw-livery.test.mjs`). The purchased source file is in no repository. Do not extract or
redistribute the model from these files.
