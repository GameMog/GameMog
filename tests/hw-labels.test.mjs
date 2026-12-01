// Hotel Week s2 round 2 (UI): every speaker's name in a colour of its own that reads on the subtitle plate (contrast.js
// labelSet, ui.labels). The critic: PRICE (#1E2A44, navy) came out #ABAFB9, a mid-grey that read as disabled text beside
// Det. Doug's pink and Jake's blue; BOYD, PARK and SAL were one green; the masked man and the Waymo one gold.
//   node --test tests/hw-labels.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { labelSet, labelColor, contrast, labDist, oklab, SUB_WORST, BOX, LABEL_APART } from '../wagmi/mission/contrast.js';

// the Hotel Week cast's colours (story pack, in its order; the world is local and never committed)
const CAST = {
  Jake: '#3E7CB1', Dana: '#D98E04', 'Det. Doug': '#B23A48', Victor: '#6B8F3C', Mercer: '#8C6A5D', Kessler: '#4A4E54', Boyd: '#556B4F',
  Price: '#1E2A44', Park: '#7A7F8C', Ruiz: '#2F4A7A', Priya: '#2F4858', Marcus: '#7D8B99', Hoang: '#C8A97E', Teo: '#C23B22', Auntie: '#3D4A57',
  Sal: '#5B5F63', Junie: '#4C6A92', Rosa: '#7E9C6B', Brandt: '#5A3A4A', Ocampo: '#3A2A2E', 'Masked man': '#222222', 'The Chair': '#8A8A8A',
  'News anchor': '#E0B0FF', Waymo: '#E8F1F5', Mother: '#9A7FB8', Toddler: '#7FB89A', 'Old man': '#B89A7F',
};
const chroma = (c) => { const [, a, b] = oklab(c); return Math.hypot(a, b); };
const hue = (c) => { const [, a, b] = oklab(c); return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360; };

test('every name reads at least 4.5:1 on the plate at its lightest, has a hue (no grey), and is apart from every other', () => {
  const set = labelSet(CAST);
  assert.equal(set.size, Object.keys(CAST).length);
  const all = [...set];
  for (const [n, c] of all) {
    assert.ok(contrast(c, SUB_WORST) >= 4.5, `${n} ${c}: ${contrast(c, SUB_WORST).toFixed(2)} on the plate over white`);
    assert.ok(contrast(c, BOX) >= 4.5, `${n} ${c} on the plate`);
    assert.ok(chroma(c) >= 0.08, `${n} ${c}: chroma ${chroma(c).toFixed(3)}, reads grey`);
    assert.ok(labDist(c, '#FFFFFF') >= LABEL_APART, `${n} ${c}: as near white as the words`);
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++)
    assert.ok(labDist(all[i][1], all[j][1]) >= 0.06, `${all[i][0]} ${all[i][1]} and ${all[j][0]} ${all[j][1]}: ${labDist(all[i][1], all[j][1]).toFixed(3)}`);
});

test("PRICE: not a grey, and his own colour apart from Jake's blue and Det. Doug's pink (the lunch, 11)", () => {
  const set = labelSet(CAST), p = set.get('Price');
  assert.ok(chroma(p) >= 0.09, p);
  for (const o of ['Jake', 'Det. Doug', 'Dana']) assert.ok(labDist(p, set.get(o)) >= LABEL_APART, `${o}: ${labDist(p, set.get(o)).toFixed(3)}`);
  assert.ok(Math.abs(hue(p) - hue(set.get('Jake'))) >= 30, `Price ${p} and Jake ${set.get('Jake')} one hue`);
  assert.notEqual(p.toUpperCase(), '#ABAFB9');
});

test('the leads keep their own hue; one colour a person (labelColor for a name the world did not list)', () => {
  const set = labelSet(CAST);
  for (const [n, c] of [['Jake', CAST.Jake], ['Det. Doug', CAST['Det. Doug']], ['Dana', CAST.Dana], ['Victor', CAST.Victor]]) {
    const d = Math.abs(((hue(set.get(n)) - hue(c) + 540) % 360) - 180);
    assert.ok(d <= 12, `${n}: ${c} -> ${set.get(n)} turned ${d.toFixed(0)} degrees`);
    assert.equal(set.get(n), labelColor(c, n));
  }
  // (ui.labels gives the world's names their set colours)
  const ui = readFileSync(new URL('../wagmi/mission/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /labels\(map\) \{ labelCol\.clear\(\); for \(const \[n, c\] of labelSet\(/);
});
