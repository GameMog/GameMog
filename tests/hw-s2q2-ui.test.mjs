// Hotel Week s2 round 2 (UI-audio): the hold favour on a phone (05) and the horn favour on a computer (06), as the code
// lays them out. The play-through asserts (tools/storyrun/hw-check.mjs CHECK) test them in the running game; these keep the
// rules in the source.
//   node --test tests/hw-s2q2-ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('05: a hold is a stand-still beat: no JUMP or SPRINT on a phone until it ends, and no card held up for it', () => {
  const hw = src('wagmi/storyrun/hotelweek.js'), touch = src('wagmi/touch.js');
  const hold = hw.slice(hw.indexOf('async function hold('), hw.indexOf('S.favor = async'));
  assert.match(hold, /W\.standStill = true;/);
  assert.match(hold, /finally \{ show\(null\); W\.carF = carF0; W\.standStill = still0 \|\| false; \}/);
  assert.doesNotMatch(hold, /objectivePin\?\.\(true\)/, 'the objective card is not held up over the city for a hold');
  assert.match(touch, /const still = !!W\.standStill;\s*show\('jump', !ride && !still\); show\('sprint', !still\);/);
});

test("05: a phone's hold timer is a chip in the top HUD row, placed from the launch pill (not a row in the objective card)", () => {
  const ui = src('wagmi/mission/ui.js');
  assert.match(ui, /html\.mc-phone #wg \.wg-htimer \{ left: var\(--hwt-left, auto\); right: var\(--hwt-right/);
  assert.match(ui, /html\.mc-phone #wg \.wg-htimer\.on \{ display: grid; \}/);
  assert.doesNotMatch(ui, /html\.mc-phone #wg \.wg-htimer \{ display: none !important; \}/);
  const timer = ui.slice(ui.indexOf('    timer(o) {'), ui.indexOf('    recent() {'));
  assert.match(timer, /document\.querySelector\('#hw-phone \.chip\.on'\)/);
  assert.doesNotMatch(timer, /stripEl\.classList\.add\('timing'\)/);
});

test('06: HONK on a computer in a fixed HUD slot over the speed cluster, with a keyline; no DAMAGE row while the car is held', () => {
  const hw = src('wagmi/storyrun/hotelweek.js');
  const css = hw.slice(hw.indexOf('const HONK_CSS = `'), hw.indexOf('let honkBtn = null;'));
  assert.match(css, /#wg \.hw-honk \{ position: absolute; right: var\(--hk-right, 22px\); bottom: var\(--hk-bottom, 168px\);/);
  assert.doesNotMatch(css, /#wg \.hw-honk \{[^}]*left: 50%/, 'not at the bottom centre, over the car');
  assert.match(css, /box-shadow: inset 0 0 0 1px rgba\(17,17,17,\.55\), 0 0 0 1\.5px rgba\(10,12,16,\.9\), 0 0 0 3px rgba\(255,255,255,\.7\)/);
  assert.match(css, /body\.hw-watch \.wg-dmg \{ display: none !important; \}/);
  assert.match(hw, /cueUp = true; placeHonk\(btn\); btn\.classList\.add\('on'\);/);
  assert.match(hw, /function placeHonk\(btn\) \{[\s\S]*?getElementById\('hud-cluster'\)/);
});
