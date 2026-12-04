// Hotel Week r57 (the owner's r57 list as classes): Jake upright ('tall'), Park's lids, the lens rule on a phone's tall
// frame, the painted views seen out of focus, the night windows as rooms, the bought room's prints, the car frame by width
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carFrame, CAR_FRAME } from '../wagmi/carframe.js';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('r57: tall posture, lids knob, lens rule on phones, painted views softened, prints, night windows', () => {
  const pf = src('wagmi/pose-fix.js');
  assert.match(pf, /const FIXES = new Set\(\['lady', 'ear', 'upright', 'hands', 'tall'\]\)/);
  assert.match(pf, /if \(kind === 'tall'\) \{ upright\(ctx\); hands\(ctx\); \}/);
  assert.match(src('wagmi/face.js'), /lids = null(, wake = 0)? \} = \{\}\)/);
  assert.match(src('wagmi/storyrun/cast.js'), /lids: typeof fk\.lids === 'number'/);
  const rh = src('wagmi/storyrun/rooms-hw.js');
  assert.match(rh, /function soften\(c, \{ blur = 3/);
  assert.equal((rh.match(/view: soften\(c/g) || []).length, 3);
  assert.match(rh, /\/\^M_Picture\(_2\)\?\$\//);
  assert.match(src('wagmi/storyrun/setkit.js'), /const lit = night && r\(\) < 0\.32/);
  const w = src('tools/storyrun/hw-world.mts');
  assert.match(w, /world\.cast\.Jake\.poseFix = \{ '\*': 'tall' \}/);
  assert.match(w, /'price\.glb': 'price-r57\.glb'/);
});

test('r57: the chase frame follows the car width (Mog City\'s own car stands back)', () => {
  const R = CAR_FRAME.ref, dan = carFrame({ hx: 1.08, top: 1.28 });
  assert.ok(dan.chaseDistance > R.dist);
  assert.deepEqual(carFrame({ hx: R.w / 2, top: R.top }), { chaseDistance: R.dist, chaseHeight: R.height });
});
