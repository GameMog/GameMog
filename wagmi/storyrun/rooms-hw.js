// Mog City story runner: Hotel Week's set rooms (rooms.js adds them to ROOMS; sets.js stages a world's cutscenes in them,
// setkit.js builds them). Laid out as every room is: round x 0 z 0, the windows (or the open side) at -z, the way in at
// +z, the floor at y 0. Each returns { light, marks, shots, sky, env, key }: shots are the room's own establishing
// frames ({ pos, look, fov }: `wide` for a 16:9 screen, `phone` for one held upright), for the room preview
// (tools/places/room-preview.html) and for a cutscene that wants them.
// The clock (BRIEF 4b): a set's def carries `time` ('HH:MM'), `day` (1..7) and `weather`; setkit.js phaseOf turns them
// into the hour's light, and every window here follows it (timeWindow): morning fog, noon, golden hour, dusk, night,
// 2 a.m., dawn; rain on Day Six. Give the set `light` too (phaseOf(def).mood) so the kit's lamps agree with the window.
// Per night (Room 1412, the hallway, the lobby): `night` 1..7 changes the small things the master prompt names (the
// chain, the glass of water, the ultrasound photograph, the DO NOT DISTURB sign, the chair in the hall); each one can be
// set outright too (def.chain, def.water, def.ultrasound, def.dnd, def.usb, def.tv, ...).
// The hotel is the Clift (the Clift Royal Sonesta, 495 Geary: named with the owner's written permission, 30 Nov; its name
// in plain lettering, never its logo; nobody on its staff does wrong). Everything else here is invented: Reyes Market, the noodle counter, the bakery, the body shop, the
// cold-storage building, the glass house; no real brand, logo or person. The only real place shown is public: the
// rotunda of City Hall, as a fictional hearing's room. The launch's game is never shown: the television glows, nothing on it.
// Phone cost: a set is built once per cutscene and baked (K.bake: one mesh per material); produce, bottles, pastries,
// chairs and the like are instanced; canvases are willReadFrequently (setkit.js canvas, cv here).
import * as THREE from 'three/webgpu';
import { SURF, lettering, photo, painting, phaseOf, timeWindow, lightFor, phaseSky, clockHours, cityLayer } from './setkit.js';
import { loadGLB } from '../glb.js';
import { privateUrl } from './private-files.js';
import { outlook1412 } from './outlook.js';
import { dvr } from './dvr.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { torsoGeo } from './stage-room.js'; // (hwsr places-2: the rotunda's seated public)
import { counterTop, receiptPrinter, deliScale, cardTerminal, candyRack, backUnit, ticketBins, handCard, calendar, avocadoCrate, picado, aisleSign, convexMirror, domeCam, pegboard, corkboard, caseStack } from './market-dress.js';
import { phoBowl, spoonAndSticks, herbPlate, icedCoffee, caddy, teaSet, steam, menuLightbox } from './eatery-hw.js';
import { goodsMesh, facings, avocadoGeo, avocadoMaterial, basket, register, cooler, streetOutlook, ATLAS } from './goods.js';

const PI = Math.PI;
// (a canvas the CPU draws into and reads back: willReadFrequently, as setkit's own)
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
// (r57, the owner's placeholder class: "cardboard palms" through the bakery's glass, the painted Golden Gate at the glass
// house, 56/40.webp: a painted view read as a stage flat because every edge in it was sharp at a distance the lens is not
// focused at. Each painted view is now seen as a camera sees the street beyond a window: out of focus (blur, by the view's
// own depth), the air between (a haze toward the horizon, the hour's tint), a fine grain; drawn once per set)
function soften(c, { blur = 3, haze = 0.1, tint = '205,214,222', grain = 5 } = {}) {
  const [o, x] = cv(c.width, c.height);
  try { x.filter = `blur(${blur}px)`; } catch {}
  x.drawImage(c, 0, 0); try { x.filter = 'none'; } catch {}
  if (haze > 0) { const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, `rgba(${tint},${haze * 0.4})`); g.addColorStop(0.55, `rgba(${tint},${haze})`); g.addColorStop(1, `rgba(${tint},0)`); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
  if (grain > 0) { const im = x.getImageData(0, 0, c.width, c.height), d = im.data; let s = 977; for (let i = 0; i < d.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const n = ((s >>> 24) / 255 - 0.5) * grain; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(im, 0, 0); }
  return o;
}
// (one material for each look a room asks for: a room's K.std calls memoised on this kit, so the bake (K.bake: one mesh
// per material) folds the room's boxes into a few dozen draws instead of hundreds. A material with a map is its own)
function share(K) {
  if (K._shared) return K; const raw = K.std, seen = new Map();
  K.std = (o = {}) => { if (o.map || o.emissiveMap || o.alphaMap || o.normalMap) return raw(o); const k = JSON.stringify(o); if (!seen.has(k)) seen.set(k, raw(o)); return seen.get(k); };
  K._shared = true; return K;
}
// (a cylinder K.cyl turned on its side stands its centre h / 2 too high: put its centre at y)
const at = (m, y) => { m.position.y = y; return m; };
// the walls' groups (x along the wall, +z into the room), for things fixed to a wall
const walls = (K, w, d) => ({ back: K.grp(0, 0, -d / 2 + 0.005, 0), front: K.grp(0, 0, d / 2 - 0.005, PI), left: K.grp(-w / 2 + 0.005, 0, 0, PI / 2), right: K.grp(w / 2 - 0.005, 0, 0, -PI / 2) });
// many of one small thing as one draw: [[x, y, z, sx, sy, sz, ry, colour]]
function many(K, geo, mat, list, { parent = K.group, shadow = true } = {}) {
  if (!list.length) return null;
  const I = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, col = null, rx = 0, rz = 0], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (col) I.setColorAt(i, c.set(col)); });
  I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true;
  I.castShadow = shadow; I.receiveShadow = true; parent.add(I); return I;
}
const sign = (K, text, { w = 1024, h = 192, bg = '#1A1410', fg = '#E8C878', font = '600 110px Georgia, serif', border = null } = {}) => K.tex(lettering(text, { w, h, bg, fg, font, border }));
const glowMat = (K, map, k = 0.8, o = {}) => K.std({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: k, roughness: 0.6, ...o });
// a wall sconce: a brass back plate, a frosted glass shade lit, its bulb blooming
function sconce(K, x, y, z, ry = 0, { glass = '#FFF1D6', k = 6, parent = K.group } = {}) {
  const G = K.grp(x, y, z, ry, parent);
  K.box(0.1, 0.22, 0.02, K.mat.brass, 0, -0.11, 0.01, { parent: G, shadow: false });
  K.cyl(0.06, 0.045, 0.16, K.std({ color: glass, emissive: glass, emissiveIntensity: K.night ? 1.4 : 0.6, roughness: 0.4, transparent: true, opacity: 0.92 }), 0, 0.02, 0.1, { parent: G, seg: 14, shadow: false });
  K.bulb(0, 0.08, 0.1, 0.025, '#FFDDA8', k, G);
  return G;
}
// a drum chandelier: a brass ring, a frosted drum lit from inside, crystal drops as one instanced draw
function chandelier(K, x, z, y, top, { r = 0.55, k = 8 } = {}) {
  const G = K.grp(x, 0, z), M = K.mat;
  K.cyl(0.008, 0.008, top - y - 0.4, M.brass, 0, y + 0.4, 0, { parent: G, shadow: false, seg: 6 });
  K.cyl(r, r, 0.36, K.std({ color: '#FFF2D8', emissive: '#FFE0A8', emissiveIntensity: K.night ? 1.6 : 0.8, roughness: 0.5, transparent: true, opacity: 0.9, side: THREE.DoubleSide }), 0, y, 0, { parent: G, seg: 28, shadow: false });
  for (const yy of [y, y + 0.36]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.014, 6, 32), M.brass); t.rotation.x = PI / 2; t.position.y = yy; G.add(t); }
  const drops = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; drops.push([Math.cos(a) * (r + 0.02), y - 0.06 - (i % 3) * 0.03, Math.sin(a) * (r + 0.02), 0.02, 0.05, 0.02]); }
  many(K, new THREE.OctahedronGeometry(1, 0), K.std({ color: '#F4F8FF', roughness: 0.05, metalness: 0.2, emissive: '#FFF1D8', emissiveIntensity: 0.4 }), drops, { parent: G, shadow: false });
  K.bulb(0, y + 0.18, 0, 0.08, '#FFE2B0', k, G);
  return G;
}
// the hotel's carpet: a deep ground with a repeating medallion and border, as a canvas (the hallway's runner, the room)
function hotelCarpet(base = '#5A1E24', ink = '#C9A45A', seed = 5) {
  const [c, x] = cv(512, 512), r = (() => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = ink; x.globalAlpha = 0.35; x.lineWidth = 3;
  for (let i = -1; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128 + 512, 512); x.stroke(); x.beginPath(); x.moveTo(i * 128 + 512, 0); x.lineTo(i * 128, 512); x.stroke(); }
  x.fillStyle = ink; x.globalAlpha = 0.45;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = 64 + i * 128, cy = j * 128 + 0; for (const [dx, dy] of [[0, -9], [9, 0], [0, 9], [-9, 0]]) { x.beginPath(); x.arc(cx + dx, cy + 64 + dy, 6, 0, 2 * PI); x.fill(); } }
  x.globalAlpha = 1; const d = x.getImageData(0, 0, 512, 512), D = d.data; for (let i = 0; i < D.length; i += 4) { const v = (r() - 0.5) * 18; D[i] += v; D[i + 1] += v; D[i + 2] += v; } x.putImageData(d, 0, 0);
  return c;
}
// the room's returns, the clock's light over its own: a window room's sky is the phase's
function out(ph, { light = {}, marks = {}, shots = {}, ...rest } = {}) { return { sky: ph.bg, light: lightFor(ph, light), marks, shots, ...rest }; }
const night = (def) => Math.max(0, Math.min(7, Number(def.night) || 0));
const flag = (v, d) => (v === undefined || v === null ? d : !!v);

/* ========================================================================== The Clift -- */
// the lobby of an old Union Square hotel, and its bar: black-and-cream marble, walnut to the dado and cream plaster over
// it, three drum chandeliers, the front desk with its brass bell and the key cubbies lit behind it, two brass lift doors
// (their dials), the revolving door and the tall windows onto Geary at -z, a round table of flowers, sofas; the bar down
// the left at the back: a walnut counter, stools, the back bar's lit bottles and its mirror (Night Three: Doug on a stool
// with a drink, as if he had been there for hours). def.bar: 'low' (the Day Three low light: the chandeliers down, the
// bar's amber up)
// (q3) the guest register open on a walnut book rest, its slope toward the guest (local: the guest at +z): the two pages
// ruled in columns (date, name, room) with a few entries in ink, the ribbon, a brass pen in its holder at the foot
function guestRegister(K, x, y, z, { ry = 0, walnut } = {}) {
  // (q3: steep, as a lectern holds a register: the phone's 13 lens sits a little under the desk's top, and at a shallow
  // slope it saw the rest's underside and the pen as a dark wedge and a black bar; at 60 degrees the open pages face it)
  const G = K.grp(x, y, z, ry), lean = 1.05;
  K.box(0.36, 0.02, 0.2, walnut, 0, 0, 0, { parent: G, r: 0.004 });
  // (the slope: from its front lip at the guest's edge up toward the back, the page's face up and toward the guest)
  const S = K.grp(0, 0.02, 0.09, 0, G); S.rotation.x = lean;
  K.box(0.36, 0.012, 0.26, walnut, 0, 0, -0.13, { parent: S });
  K.box(0.36, 0.025, 0.014, walnut, 0, 0.012, -0.005, { parent: S });
  // (its prop behind)
  { const zb = 0.09 - 0.26 * Math.cos(lean) - 0.012; K.box(0.3, 0.02 + 0.24 * Math.sin(lean), 0.012, walnut, 0, 0, zb, { parent: G }); for (const sx of [-0.16, 0.16]) K.box(0.012, 0.02 + 0.24 * Math.sin(lean), 0.14, walnut, sx, 0, zb + 0.07, { parent: G, shadow: false }); }
  const [c, g] = cv(768, 512); g.fillStyle = '#F2ECDC'; g.fillRect(0, 0, 768, 512);
  for (const px of [0, 384]) { const gr = g.createLinearGradient(px, 0, px + 384, 0); if (px) { gr.addColorStop(0, 'rgba(120,96,60,0.35)'); gr.addColorStop(0.12, 'rgba(120,96,60,0)'); } else { gr.addColorStop(0.88, 'rgba(120,96,60,0)'); gr.addColorStop(1, 'rgba(120,96,60,0.35)'); } g.fillStyle = gr; g.fillRect(px, 0, 384, 512); }
  g.fillStyle = '#7A1E26'; g.font = '700 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('THE CLIFT', 192, 40); g.fillText('GUEST REGISTER', 576, 40);
  g.strokeStyle = 'rgba(120,130,170,0.6)'; g.lineWidth = 1.5; for (let i = 0; i < 13; i++) { const yy = 70 + i * 32; g.beginPath(); g.moveTo(20, yy); g.lineTo(364, yy); g.moveTo(404, yy); g.lineTo(748, yy); g.stroke(); }
  g.strokeStyle = 'rgba(170,60,60,0.55)'; for (const vx of [90, 300, 474, 684]) { g.beginPath(); g.moveTo(vx, 56); g.lineTo(vx, 490); g.stroke(); }
  g.fillStyle = '#1E2A4A'; g.font = 'italic 20px "Snell Roundhand", "Segoe Script", cursive'; g.textAlign = 'left';
  const rows = [['11/28', 'M. Alvarez', '0908'], ['11/28', 'K. & D. Lin', '1103'], ['11/29', 'R. Okafor', '0611'], ['11/29', 'S. Bauer', '1210'], ['11/30', 'J. —', '1412'], ['11/30', 'T. Nguyen', '0315']];
  rows.forEach(([d, n, rm], i) => { const page = i < 4 ? 0 : 384, yy = 64 + ((i % 4) + 1) * 32 + (i < 4 ? 0 : 0); g.fillText(d, page + 28, yy); g.fillText(n, page + 100, yy); g.fillText(rm, page + 310, yy); });
  const pg = K.plane(0.3, 0.2, K.std({ map: K.tex(c), roughness: 0.85 }), 0, 0.0135, -0.12, { parent: S, rx: -PI / 2 }); pg.castShadow = false;
  K.box(0.008, 0.002, 0.2, K.std({ color: '#7A1E26', roughness: 0.6 }), 0.004, 0.0138, -0.1, { parent: S, shadow: false });
  // (the pen in its brass holder on the base's front corner)
  // (the pen lying in the ledge's groove at the pages' foot: lacquered green with a gold clip and cap band)
  { const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.004, 0.13, 10), K.std({ color: '#1E3A2A', roughness: 0.25, metalness: 0.3 })); pen.rotation.z = PI / 2; pen.position.set(0.02, 0.03, 0.006); pen.castShadow = true; S.add(pen);
    K.cyl(0.0048, 0.0048, 0.01, K.mat.brass, -0.03, 0.03, 0.006, { parent: S, rz: PI / 2, seg: 10, shadow: false }); }
  return G;
}
// (q3) a white phalaenopsis in a glazed cachepot: moss over the soil, broad leaves, a stake and the spike arching out,
// flat blooms along the arch (three sepals, two broad petals, the lip with its yellow throat), buds at the tip
// (local: the spike arches toward +z)
let ORCH = null;
function orchidTex() {
  if (ORCH) return ORCH; const [c, g] = cv(256, 256);
  g.clearRect(0, 0, 256, 256); const gr = g.createRadialGradient(128, 128, 6, 128, 128, 128); gr.addColorStop(0, '#E8A8C8'); gr.addColorStop(0.28, '#F8E8F0'); gr.addColorStop(1, '#FFFDFE'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(200,90,150,0.35)'; g.lineWidth = 1.5; for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14); g.lineTo(128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58); g.stroke(); }
  ORCH = K0tex(c); return ORCH;
}
const K0tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; return t; };
function bloomGeometry() {
  // (a petal: a rounded teardrop in the bloom's plane, its base at the middle; planar UVs over the bloom's disc)
  const petal = (len, wid, ang) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(wid, len * 0.25, wid * 1.1, len * 0.85, 0, len); sh.bezierCurveTo(-wid * 1.1, len * 0.85, -wid, len * 0.25, 0, 0);
    const g = new THREE.ShapeGeometry(sh, 8); g.rotateZ(ang); return g; };
  const parts = [petal(0.04, 0.012, 0), petal(0.038, 0.011, PI * 0.78), petal(0.038, 0.011, -PI * 0.78), petal(0.036, 0.022, PI * 0.42), petal(0.036, 0.022, -PI * 0.42)];
  // (the sepals a hair behind the petals)
  parts.forEach((g, i) => { if (i < 3) g.translate(0, 0, -0.001); const p = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < p.count; k++) uv.setXY(k, 0.5 + p.getX(k) / 0.09, 0.5 + p.getY(k) / 0.09); });
  // (cupped a little: the petals' tips forward)
  const all = mergeGeometries(parts.map((g) => g.toNonIndexed()), false); const p = all.attributes.position;
  for (let k = 0; k < p.count; k++) { const rr = Math.hypot(p.getX(k), p.getY(k)); p.setZ(k, p.getZ(k) + rr * rr * 6); }
  all.computeVertexNormals(); return all;
}
// (s2q1, places) the Clift's lift bank on a wall (G's local x along the wall, +z into the room; x the wall's line, zs the
// lifts' places along it): each lift a pair of brass doors etched in a sunburst (a brushed brass that holds its colour at
// night, not a mirror of the dark), in a brass architrave on a walnut surround; over it a half-moon floor indicator
// (cream face, its numerals L to 14 round the arc, a black pointer at the car's floor) in a brass bezel, and a hall
// lantern; a brass call plate with its two buttons (the down one lit) beside it. The room lights each from above
let LIFT_TEX = null;
function liftTextures() {
  if (LIFT_TEX) return LIFT_TEX;
  // (a door leaf: brushed brass, the deco sunburst etched from the seam's foot, a border line)
  const [c, g] = cv(256, 512); const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#9A7434'); gr.addColorStop(0.5, '#C8A050'); gr.addColorStop(1, '#A47C3A'); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  g.globalAlpha = 0.18; for (let y = 0; y < 512; y += 2) { g.fillStyle = y % 4 ? '#FFF2C8' : '#5A4018'; g.fillRect(0, y, 256, 1); } g.globalAlpha = 1;
  g.strokeStyle = 'rgba(70,46,14,0.75)'; g.lineWidth = 3; g.strokeRect(14, 14, 228, 484); g.strokeRect(24, 24, 208, 464);
  g.lineWidth = 2; for (let i = 0; i <= 14; i++) { const a = PI + (i / 14) * PI * 0.5; g.beginPath(); g.moveTo(256, 470); g.lineTo(256 + Math.cos(a) * 420, 470 + Math.sin(a) * 420); g.stroke(); }
  g.beginPath(); for (const r0 of [90, 150, 210]) { g.moveTo(256 - r0, 470); g.arc(256, 470, r0, PI, PI * 1.5); } g.stroke();
  g.fillStyle = 'rgba(70,46,14,0.6)'; g.fillRect(24, 300, 208, 3);
  const door = K0tex(c);
  // (the indicator's face: a half-moon, numerals round its arc)
  const [c2, h] = cv(512, 272); h.clearRect(0, 0, 512, 272); h.fillStyle = '#EFE4C8'; h.beginPath(); h.arc(256, 256, 250, PI, 0); h.closePath(); h.fill();
  h.strokeStyle = '#7A5A2A'; h.lineWidth = 4; h.beginPath(); h.arc(256, 256, 236, PI, 0); h.stroke(); h.beginPath(); h.arc(256, 256, 150, PI, 0); h.stroke();
  const F = ['L', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '14'];
  h.fillStyle = '#2A1E12'; h.font = '700 34px Georgia, serif'; h.textAlign = 'center'; h.textBaseline = 'middle';
  F.forEach((f, i) => { const a = PI + (i / (F.length - 1)) * PI * 0.92 + PI * 0.04, r = 196; h.fillText(f, 256 + Math.cos(a) * r, 256 + Math.sin(a) * r); h.fillRect(256 + Math.cos(a) * 152 - 2, 256 + Math.sin(a) * 152 - 2, 4, 4); });
  h.font = '600 22px Georgia, serif'; h.fillText('THE CLIFT', 256, 222);
  LIFT_TEX = { door, dial: K0tex(c2), floors: F.length }; return LIFT_TEX;
}
function liftBank(K, x, zs, { night = false, low = false, walnut } = {}) {
  const M = K.mat, T = liftTextures();
  const brassDoor = K.std({ map: T.door, roughness: 0.34, metalness: 0.55, emissive: '#FFFFFF', emissiveMap: T.door, emissiveIntensity: night ? 0.1 : 0.04 });
  const surround = K.std({ color: '#3A2416', roughness: 0.4 }), frameB = K.std({ color: '#B68A3E', roughness: 0.28, metalness: 0.8 });
  const face = K.std({ map: T.dial, transparent: true, roughness: 0.5, emissive: '#FFFFFF', emissiveMap: T.dial, emissiveIntensity: night ? 0.55 : 0.3 });
  zs.forEach((z, i) => {
    const G = K.grp(x, 0, z, PI / 2);
    // (the surround and the architrave round the opening, 1.1 x 2.4)
    K.box(1.7, 3.0, 0.05, surround, 0, 0, 0.025, { parent: G });
    for (const s of [-1, 1]) K.box(0.1, 2.45, 0.08, frameB, s * 0.6, 0, 0.06, { parent: G });
    K.box(1.3, 0.1, 0.08, frameB, 0, 2.4, 0.06, { parent: G }); K.box(1.42, 0.05, 0.1, frameB, 0, 2.5, 0.06, { parent: G, shadow: false });
    // (the doors: two leaves, the seam between them, a recess behind)
    K.box(1.12, 2.4, 0.02, M.black, 0, 0, 0.052, { parent: G, shadow: false });
    // (the right leaf the left one mirrored in its UVs, not by a negative scale: that turned its face away, a black leaf)
    for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.545, 2.38); if (s > 0) { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k)); } const leaf = new THREE.Mesh(g, brassDoor); leaf.position.set(s * 0.2775, 1.19, 0.066); leaf.receiveShadow = true; G.add(leaf); }
    K.box(0.008, 2.38, 0.01, K.std({ color: '#2A1A0A', roughness: 0.6 }), 0, 0, 0.068, { parent: G, shadow: false });
    // (the floor indicator: its half-moon face in a brass bezel, the pointer at this car's floor: one at the lobby, one up at 12)
    const D = K.grp(0, 2.62, 0.08, 0, G);
    K.box(0.74, 0.04, 0.03, frameB, 0, -0.03, 0, { parent: D, shadow: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.018, 6, 28, PI), frameB); ring.position.set(0, 0.0, 0.0); D.add(ring);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.36), face); f.position.set(0, 0.17, 0.006); D.add(f);
    const k = i === 0 ? 0 : 11, a = PI + (k / (T.floors - 1)) * PI * 0.92 + PI * 0.04;
    const ptr = new THREE.Group(); ptr.position.set(0, 0.0, 0.016); ptr.rotation.z = a - PI / 2 - PI; D.add(ptr);
    { const nd = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.27, 0.004), K.std({ color: '#141414', roughness: 0.4 })); nd.position.y = 0.135; ptr.add(nd); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14), frameB); hub.rotation.x = PI / 2; hub.position.z = 0.016; D.add(hub);
    // (the hall lantern over the surround's corner: an amber arrow, lit on the car that is coming down)
    { const lit = K.std({ color: '#FFD9A0', emissive: '#FFB54A', emissiveIntensity: i === 1 ? 1.8 : 0.15, roughness: 0.4 });
      const sh = new THREE.Shape(); sh.moveTo(-0.05, 0.03); sh.lineTo(0.05, 0.03); sh.lineTo(0, -0.04); sh.closePath();
      const ar = new THREE.Mesh(new THREE.ShapeGeometry(sh), lit); ar.position.set(0.74, 2.3, 0.07); G.add(ar);
      K.box(0.16, 0.14, 0.02, frameB, 0.74, 2.23, 0.05, { parent: G, shadow: false }); }
    // (the call plate: brass, two round buttons, the down one lit)
    if (i === 0) { const P = K.grp(-0.78, 1.1, 0.05, 0, G); K.box(0.11, 0.22, 0.012, frameB, 0, 0, 0, { parent: P, r: 0.006 });
      for (const [y, on] of [[0.15, false], [0.07, true]]) { const b = K.cyl(0.018, 0.018, 0.012, on ? K.std({ color: '#FFE2B0', emissive: '#FFB54A', emissiveIntensity: 1.1 }) : K.std({ color: '#6A5434', roughness: 0.3, metalness: 0.6 }), 0, y, 0.012, { parent: P, rx: PI / 2, seg: 14, shadow: false }); b.position.y = y; } }
  });
  // (the bank's own wall between the cars and round them: walnut, so the brass reads against it)
  void walnut; void low;
}
// (s2q1, places) the lobby's centrepiece: a footed bronze urn on the round table, and in it a florist's arrangement in
// a low dome a metre and more across: garden roses (cream, blush, deep red; each a cup of curled petals), hydrangea heads
// (pale blue and white, each a ball of four-petalled florets), white phalaenopsis sprays arching out over the rim,
// glossy leaves round the base and a few curly willow branches standing up through it. Instanced: a draw a kind
function roseGeometry() {
  const parts = [];
  for (let i = 0; i < 11; i++) {
    const t = i / 10, len = 0.022 + t * 0.022, wid = 0.016 + t * 0.016, sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.bezierCurveTo(wid, len * 0.2, wid * 1.05, len * 0.9, 0, len); sh.bezierCurveTo(-wid * 1.05, len * 0.9, -wid, len * 0.2, 0, 0);
    const g = new THREE.ShapeGeometry(sh, 6); const p = g.attributes.position;
    // (each petal cupped round the rose's middle, the outer ones opening out and their tips curled back)
    for (let k = 0; k < p.count; k++) { const u = p.getY(k) / len, v = p.getX(k) / wid; p.setZ(k, -Math.abs(v) * wid * 0.6 + u * u * (t > 0.6 ? 0.01 : -0.004)); }
    g.rotateX(-(0.15 + t * 1.0)); g.translate(0, 0, 0.004 + t * 0.012); g.rotateY(i * 2.4);
    parts.push(g.toNonIndexed());
  }
  const all = mergeGeometries(parts, false); all.computeVertexNormals(); return all;
}
// (s2 round 2, places: the table's bud-vase rose, close enough to the phone's Price lens to show its facets: the flat
// 6-segment petals of roseGeometry with flat normals read as a faceted pink blob. Each petal here is a smooth grid,
// rounded and cupped across, the outermost a little turned back at the tip, its normals smooth; thirteen of them wrapped
// into a half-open bud, as a bud vase's rose is)
function roseCupGeometry() {
  const parts = [], NU = 9, NV = 7;
  for (let i = 0; i < 13; i++) {
    const t = i / 12, len = 0.02 + t * 0.02, wid = 0.016 + t * 0.016, pos = [], uvs = [], idx = [];
    for (let a = 0; a <= NU; a++) for (let b = 0; b <= NV; b++) {
      const u = a / NU, v = (b / NV) * 2 - 1, hw = wid * Math.pow(Math.sin(PI * (0.18 + 0.7 * u)), 0.45);
      const x = v * hw, y = u * len, z = -v * v * hw * (0.8 - 0.3 * t) + (t > 0.7 ? 0.006 : -0.002) * Math.pow(u, 3);
      pos.push(x, y, z); uvs.push(b / NV, u);
    }
    for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) { const q = a * (NV + 1) + b; idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    g.rotateX(-(0.04 + t * 0.62)); g.translate(0, 0, 0.002 + t * 0.008); g.rotateY(i * 2.4); g.computeVertexNormals();
    parts.push(g);
  }
  // (the calyx under it: five green sepals turned down)
  return mergeGeometries(parts, false);
}
function floretGeometry() {
  const parts = [];
  for (let i = 0; i < 4; i++) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.006, 0.003, 0.007, 0.009, 0, 0.011); sh.bezierCurveTo(-0.007, 0.009, -0.006, 0.003, 0, 0); const g = new THREE.ShapeGeometry(sh, 4); g.rotateZ(i * PI / 2 + 0.3); parts.push(g.toNonIndexed()); }
  const all = mergeGeometries(parts, false); all.computeVertexNormals(); return all;
}
function leafGeometry(len = 0.16, wid = 0.05) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(wid, len * 0.35, 0, len); sh.quadraticCurveTo(-wid, len * 0.35, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 8); const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const u = p.getY(k) / len; p.setZ(k, -u * u * 0.05 - Math.abs(p.getX(k)) * 0.35); }
  g.computeVertexNormals(); return g;
}
function lobbyFlowers(K, x, y, z, { seed = 309 } = {}) {
  const G = K.grp(x, y, z, 0), r = K.rng(seed);
  // the urn: a footed bronze vessel (lathed), a patina'd rim
  const bronze = K.std({ color: '#6A4A2A', roughness: 0.38, metalness: 0.75 });
  const prof = [[0, 0], [0.16, 0], [0.16, 0.03], [0.07, 0.06], [0.06, 0.14], [0.1, 0.17], [0.2, 0.26], [0.25, 0.36], [0.24, 0.42], [0.27, 0.45], [0.27, 0.47], [0.22, 0.47]].map(([a, b]) => new THREE.Vector2(a, b));
  const urn = new THREE.Mesh(new THREE.LatheGeometry(prof, 36), bronze); urn.castShadow = true; urn.receiveShadow = true; G.add(urn);
  K.cyl(0.215, 0.215, 0.01, K.std({ color: '#2A2016', roughness: 0.95 }), 0, 0.455, 0, { parent: G, seg: 28, shadow: false });
  const top = 0.47, R = 0.62, Hd = 0.62;
  // (a point on the arrangement's dome: its spread a little flattened, its foot over the rim)
  const dome = (u, a) => { const rr = R * Math.sin(u * PI / 2) * (0.92 + r() * 0.12), yy = top + 0.05 + Hd * Math.cos(u * PI / 2) * (0.9 + r() * 0.15); return [Math.cos(a) * rr, yy, Math.sin(a) * rr]; };
  const look = (o, p) => { o.position.set(...p); o.lookAt(p[0] * 2.2, top + (p[1] - top) * 2.4 + 0.15, p[2] * 2.2); };
  const o = new THREE.Object3D(), col = new THREE.Color();
  // (the mass of foliage the flowers are set in: a dark, leafy core, so a gap between blooms reads as depth, not air)
  { const core = new THREE.IcosahedronGeometry(1, 5), p = core.attributes.position; for (let k = 0; k < p.count; k++) { const n = 0.85 + 0.15 * Math.sin(p.getX(k) * 9 + p.getZ(k) * 7) * Math.cos(p.getY(k) * 8); p.setXYZ(k, p.getX(k) * n, p.getY(k) * n, p.getZ(k) * n); } core.computeVertexNormals();
    const cm = new THREE.Mesh(core, K.std({ color: '#1A3016', roughness: 0.85 })); cm.scale.set(R * 0.56, Hd * 0.6, R * 0.56); cm.position.y = top + 0.12; cm.castShadow = true; G.add(cm); }
  // glossy leaves: a skirt over the rim and through the dome
  { const L = new THREE.InstancedMesh(leafGeometry(0.12, 0.055), K.std({ color: '#FFFFFF', roughness: 0.5, side: THREE.DoubleSide }), 200); let n = 0;
    for (let i = 0; i < 200; i++) { const u = i < 70 ? 0.85 + r() * 0.2 : 0.1 + r() * 0.75, a = r() * 2 * PI, p = dome(Math.min(1, u), a);
      o.position.set(...p); o.rotation.set(0, -a + PI / 2, 0); o.rotateX(-0.6 - (u > 0.85 ? 0.9 : 0.3) * r()); o.rotateZ((r() - 0.5) * 0.8); o.scale.setScalar(0.8 + r() * 0.7); o.updateMatrix(); L.setMatrixAt(n, o.matrix); L.setColorAt(n, col.set(['#244A22', '#2E5A28', '#1E3C1A', '#33602C'][Math.floor(r() * 4)])); n++; }
    L.castShadow = true; L.receiveShadow = true; G.add(L); }
  // hydrangea heads: balls of florets
  { const heads = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI + r() * 0.4; heads.push({ p: dome(i < 2 ? 0.1 + r() * 0.2 : 0.4 + r() * 0.45, a), c: i % 3 === 0 ? '#F2F2EC' : i % 3 === 1 ? '#B8C8E8' : '#D8D0EC' }); }
    // (each head a full ball of florets, so no head shows its hollow from the side)
    const Fm = new THREE.InstancedMesh(floretGeometry(), K.std({ color: '#FFFFFF', roughness: 0.6, side: THREE.DoubleSide }), heads.length * 150); let n = 0;
    for (const hd of heads) for (let k = 0; k < 150; k++) { const th = Math.acos(1 - r() * 1.7), ph = r() * 2 * PI, rr = 0.1;
      const p = [hd.p[0] + Math.sin(th) * Math.cos(ph) * rr, hd.p[1] + Math.cos(th) * rr * 0.85, hd.p[2] + Math.sin(th) * Math.sin(ph) * rr];
      o.position.set(...p); o.lookAt(p[0] + (p[0] - hd.p[0]) * 3, p[1] + (p[1] - hd.p[1]) * 3, p[2] + (p[2] - hd.p[2]) * 3); o.rotateZ(r() * PI); o.scale.setScalar(0.9 + r() * 0.5); o.updateMatrix(); Fm.setMatrixAt(n, o.matrix);
      col.set(hd.c).offsetHSL(0, 0, (r() - 0.5) * 0.08); Fm.setColorAt(n, col); n++; }
    Fm.castShadow = true; G.add(Fm); }
  // garden roses
  { const N = 64, Rm = new THREE.InstancedMesh(roseGeometry(), K.std({ color: '#FFFFFF', roughness: 0.55, side: THREE.DoubleSide }), N);
    for (let i = 0; i < N; i++) { const p = dome(Math.sqrt(r()) * 0.92, r() * 2 * PI); look(o, p); o.rotateX(PI / 2); o.rotateY(r() * PI); o.scale.setScalar(1.2 + r() * 0.6); o.updateMatrix(); Rm.setMatrixAt(i, o.matrix);
      col.set(['#F4ECDC', '#F2D0CC', '#E8B0B0', '#8A1E2A', '#F6E8D8', '#A82A36'][Math.floor(r() * 6)]); Rm.setColorAt(i, col); }
    Rm.castShadow = true; G.add(Rm);
    // (their hearts: a darker tight bud in each)
    const hearts = []; for (let i = 0; i < N; i++) { const m = new THREE.Matrix4(); Rm.getMatrixAt(i, m); const q = new THREE.Vector3().setFromMatrixPosition(m); hearts.push([q.x, q.y, q.z, 0.012, 0.012, 0.012]); }
    many(K, new THREE.SphereGeometry(1, 8, 6), K.std({ color: '#C88A7A', roughness: 0.6 }), hearts, { parent: G, shadow: false }); }
  // white phalaenopsis sprays arching out over the rim, and curly willow standing up through the dome
  { const bloomM = K.std({ map: orchidTex(), roughness: 0.55, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: orchidTex(), emissiveIntensity: 0.05 });
    const stemM = K.std({ color: '#3A5A2A', roughness: 0.6 }), willow = K.std({ color: '#5A4632', roughness: 0.8 });
    const sprays = 5, B = new THREE.InstancedMesh(bloomGeometry(), bloomM, sprays * 7); let n = 0;
    for (let s = 0; s < sprays; s++) { const a = (s / sprays) * 2 * PI + 0.4, ca = Math.cos(a), sa = Math.sin(a);
      const pts = [[0.15, top + 0.3], [0.34, top + 0.5], [0.52, top + 0.45], [0.66, top + 0.28], [0.72, top + 0.12]].map(([d, yy]) => new THREE.Vector3(ca * d, yy, sa * d));
      const cu = new THREE.CatmullRomCurve3(pts); const st = new THREE.Mesh(new THREE.TubeGeometry(cu, 20, 0.003, 5, false), stemM); st.castShadow = true; G.add(st);
      for (let k = 0; k < 7; k++) { const q = cu.getPoint(0.35 + k * 0.095); o.position.set(q.x, q.y - 0.03, q.z); o.lookAt(q.x + ca * 0.5 + (k % 2 ? -sa : sa) * 0.3, q.y - 0.1, q.z + sa * 0.5 + (k % 2 ? ca : -ca) * 0.3); o.scale.setScalar(1.25); o.updateMatrix(); B.setMatrixAt(n++, o.matrix); } }
    B.castShadow = true; G.add(B);
    for (let i = 0; i < 5; i++) { const a = r() * 2 * PI, pts = []; let px = Math.cos(a) * 0.08, pz = Math.sin(a) * 0.08;
      for (let k = 0; k < 7; k++) { pts.push(new THREE.Vector3(px, top + 0.1 + k * 0.14, pz)); px += Math.cos(a + k * 1.7) * 0.05 + Math.cos(a) * 0.025; pz += Math.sin(a + k * 1.7) * 0.05 + Math.sin(a) * 0.025; }
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.005, 5, false), willow); tb.castShadow = true; G.add(tb); } }
  return G;
}
function phalaenopsis(K, x, y, z, { ry = 0 } = {}) {
  const G = K.grp(x, y, z, ry);
  // the pot: a glazed white cachepot, a lip, the moss over the soil
  const glaze = K.std({ color: '#F4F2EC', roughness: 0.12, metalness: 0.02 });
  K.cyl(0.05, 0.062, 0.11, glaze, 0, 0, 0, { parent: G, seg: 24 }); K.cyl(0.064, 0.064, 0.012, glaze, 0, 0.105, 0, { parent: G, seg: 24 });
  { const mo = [], r = K.rng(911); for (let i = 0; i < 26; i++) { const a = r() * PI * 2, rr = r() * 0.05; mo.push([Math.cos(a) * rr, 0.112 + r() * 0.008, Math.sin(a) * rr, 0.014, 0.008, 0.014, r() * 3, ['#5A7A2E', '#4A6A28', '#6A8A3A'][i % 3]]); }
    many(K, new THREE.IcosahedronGeometry(1, 0), K.std({ roughness: 0.95 }), mo, { parent: G, shadow: false }); }
  // the leaves: broad, glossy, arching out low over the rim
  const leafM = K.std({ color: '#2E5A26', roughness: 0.32, side: THREE.DoubleSide });
  for (const [a, len] of [[0.3, 0.17], [2.4, 0.15], [4.2, 0.16]]) { const sh = new THREE.Shape(); sh.moveTo(0, -0.025); sh.quadraticCurveTo(len * 0.6, -0.04, len, 0); sh.quadraticCurveTo(len * 0.6, 0.04, 0, 0.025); sh.lineTo(0, -0.025);
    const g = new THREE.ShapeGeometry(sh, 8); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getX(k) / len; p.setZ(k, -t * t * 0.07 + Math.abs(p.getY(k)) * 0.4); } g.computeVertexNormals();
    const L = new THREE.Mesh(g, leafM); L.rotation.set(-PI / 2, 0, a); L.position.y = 0.12; L.castShadow = true; G.add(L); }
  // the stake and the spike: up from the moss, then arching over toward +z and down; the blooms along the arch
  const pts = [[0, 0.11, 0], [0.005, 0.25, -0.01], [0.004, 0.38, 0.0], [0, 0.44, 0.05], [0, 0.45, 0.11], [0, 0.42, 0.18], [0, 0.37, 0.23]].map((q) => new THREE.Vector3(...q));
  const curve = new THREE.CatmullRomCurve3(pts);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.0028, 6, false), K.std({ color: '#3A5A2A', roughness: 0.6 })); stem.castShadow = true; G.add(stem);
  K.cyl(0.0025, 0.0025, 0.3, K.std({ color: '#7A5A3A', roughness: 0.8 }), 0.008, 0.11, -0.012, { parent: G, seg: 5, shadow: false });
  const bloomM = K.std({ map: orchidTex(), roughness: 0.55, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: orchidTex(), emissiveIntensity: 0.06 });
  const geo = bloomGeometry(), lips = [], buds = [], blooms = new THREE.InstancedMesh(geo, bloomM, 6), o = new THREE.Object3D();
  for (let i = 0; i < 6; i++) { const t = 0.42 + i * 0.09, at = curve.getPoint(t), tan = curve.getTangent(t);
    // (each bloom hung a little under the spike on its pedicel, facing out sideways and forward, alternately)
    const side = i % 2 ? 1 : -1; o.position.copy(at).add(new THREE.Vector3(side * 0.03, -0.035, 0)); o.lookAt(o.position.clone().add(new THREE.Vector3(side * 0.6, -0.1, 0.8))); o.rotateZ((i - 2.5) * 0.12); o.updateMatrix(); blooms.setMatrixAt(i, o.matrix);
    lips.push([o.position.x, o.position.y - 0.004, o.position.z, 0.009, 0.007, 0.012]); void tan; }
  blooms.castShadow = true; G.add(blooms);
  many(K, new THREE.SphereGeometry(1, 10, 8), K.std({ color: '#C82A7A', roughness: 0.45 }), lips, { parent: G, shadow: false });
  { const tip = curve.getPoint(0.97), tip2 = curve.getPoint(0.93); buds.push([tip.x, tip.y - 0.008, tip.z, 0.008, 0.011, 0.008, 0, '#D8E8C8'], [tip2.x + 0.008, tip2.y - 0.012, tip2.z, 0.01, 0.013, 0.01, 0, '#F0F4E8']); many(K, new THREE.SphereGeometry(1, 10, 8), K.std({ roughness: 0.5 }), buds, { parent: G }); }
  return G;
}
function hotelLobby(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 14, d = 11, h = 5.2, low = def.bar === 'low' || (ph.mood === 'night' && night(def) === 3);
  const marble = K.surf(SURF.checker('#E8E0CE', '#2A2624', 8, 301), [3.5, 2.75], { roughness: 0.08 }); marble.envMapIntensity = 1.3;
  const plaster = K.scan('plaster', { tint: '#E8DCC2', rough: 0.9, nscale: 0.4, color: false }), walnut = K.std({ color: '#3E2618', roughness: 0.38 });
  K.room({ w, d, h, floor: marble, wall: plaster, ceiling: K.std({ color: '#2A211C', roughness: 0.8 }), skirting: walnut, crown: K.std({ color: '#C9A45A', roughness: 0.35, metalness: 0.7 }), wainscot: null,
    holes: [{ wall: 'back', x: -4.2, y: 0.6, w: 2.6, h: 3.6 }, { wall: 'back', x: 0, y: 0, w: 3.0, h: 3.4 }, { wall: 'back', x: 4.2, y: 0.6, w: 2.6, h: 3.6 }], panels: false, ao: 0.45 });
  const WG = walls(K, w, d);
  // (walnut to 1.4 m round three walls, its panels; brass trim on top)
  for (const [G, len] of [[WG.left, d], [WG.right, d], [WG.front, w]]) { K.box(len - 0.02, 1.4, 0.03, walnut, 0, 0, 0.015, { parent: G, shadow: false }); K.box(len, 0.04, 0.05, M.brass, 0, 1.4, 0.025, { parent: G, shadow: false }); for (let i = 0; i < Math.floor(len / 0.9); i++) K.box(0.7, 1.0, 0.01, K.std({ color: '#33200F', roughness: 0.45 }), -len / 2 + 0.45 + i * 0.9 + (len % 0.9) / 2, 0.2, 0.035, { parent: G, shadow: false }); }
  // the ceiling's coffers: dark beams in a grid, a gilt line
  for (let i = -3; i <= 3; i++) K.box(0.25, 0.3, d, walnut, i * 2, h - 0.3, 0, { shadow: false });
  for (let j = -2; j <= 2; j++) K.box(w, 0.3, 0.25, walnut, 0, h - 0.3, j * 2.2, { shadow: false });
  // the windows onto Geary and the revolving door between them, the street at the phase
  for (const x of [-4.2, 4.2]) timeWindow(K, ph, { x, z: -d / 2, y: 0.6, w: 2.6, h: 3.6, seed: 311, out: 9, frameM: M.brass, mullions: 2, curtains: '#5A1E24', reveal: walnut });
  timeWindow(K, ph, { x: 0, z: -d / 2, y: 0, w: 3.0, h: 3.4, seed: 313, out: 9, frameM: M.brass, mullions: 0, sill: false, light: 0.6 });
  { const G = K.grp(0, 0, -d / 2 + 1.0); K.cyl(1.35, 1.35, 3.0, K.std({ color: '#DDE8EE', roughness: 0.04, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, { parent: G, seg: 32, shadow: false }); K.cyl(1.4, 1.4, 0.18, M.brass, 0, 3.0, 0, { parent: G, seg: 32 }); for (let i = 0; i < 4; i++) K.box(1.3, 2.9, 0.03, K.std({ color: '#CFDDE6', roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false }), 0, 0.02, 0, { parent: K.grp(0, 0, 0, (i * PI) / 4 + 0.3, G), shadow: false }); K.cyl(0.04, 0.04, 2.95, M.brass, 0, 0, 0, { parent: G }); K.box(2.4, 0.02, 2.4, K.std({ color: '#1A1410', roughness: 0.9 }), 0, 0, 0, { parent: G, shadow: false }); }
  // the front desk (right): cream stone panels between brass reveals on a walnut plinth, a marble top, the brass bell,
  // the clerk's screen turned to him; behind it the back wall's set (q1: it had been one gold grid over black): a walnut
  // credenza with a lit cove under its top, a backlit onyx panel in a brass frame with the hotel's name in plain brass
  // letters over it, the key cubbies (walnut, a brass grid, the keys) to its left, a sconce either side, two pendants
  // over the desk. The desk stands a step in front of the clerk's mark (Ocampo behind it, the guest in front)
  { const dx = 3.6, stone = K.surf(SURF.marble('#E2D6BE', '#A8957A', 303), [0.6, 0.5], { roughness: 0.22 });
    K.box(4.6, 0.12, 0.7, walnut, dx + 0.02, 0, 1.6, { ry: PI / 2 }); K.box(4.6, 1.0, 0.7, walnut, dx + 0.04, 0.1, 1.6, { ry: PI / 2 });
    for (let i = 0; i < 4; i++) K.box(0.03, 0.82, 1.08, stone, dx - 0.33, 0.16, 1.6 - 1.65 + i * 1.1, { shadow: false });
    for (let i = 0; i <= 4; i++) K.box(0.035, 0.84, 0.02, M.brass, dx - 0.335, 0.15, 1.6 - 2.2 + i * 1.1, { shadow: false });
    K.box(0.04, 0.025, 4.6, M.brass, dx - 0.34, 0.99, 1.6, { shadow: false });
        // (s2q2, places: at night the top had been a pale marble at 0.28, the pendants over it a white hotspot brighter than
    // Jake's face on the phone; a darker honed marble by night now)
        K.box(0.85, 0.05, 4.7, K.surf(SURF.marble(ph.mood === 'night' ? '#6A6152' : '#E9E2D2', '#4A4236', 305), [1, 2], { roughness: ph.mood === 'night' ? 0.5 : 0.1 }), dx, 1.1, 1.6);
    // (q2: the desk dressed where the 13 lenses see it (Ocampo stands at z 1.6-2.1 behind it, the guest's side at -x): the
    // brass service bell on its walnut foot, the key-card tray in leather with the cards in their sleeves, the monitor's
    // back, a bud vase with an orchid, the folded evening paper, the guest ledger with its pen; it had been a bare top)
    { const B = K.grp(dx - 0.26, 1.15, 1.16, 0); K.cyl(0.075, 0.08, 0.018, walnut, 0, 0, 0, { parent: B, seg: 24 }); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 10, 0, PI * 2, 0, PI / 2), M.brass); dome.position.y = 0.018; dome.castShadow = true; B.add(dome); K.cyl(0.006, 0.008, 0.022, M.brass, 0, 0.07, 0, { parent: B, seg: 10 }); K.cyl(0.012, 0.012, 0.008, M.brass, 0, 0.09, 0, { parent: B, seg: 12 }); }
    // (q3, 13: the guest register open on a walnut book rest by Ocampo's hand, tipped toward the guest: the phone's lens
    // sits a little under the desk's top, where a flat thing on it is an edge (the key-card tray there had read as a dark
    // slab with gold stripes); the key cards in their leather tray lie flat further along the top)
    guestRegister(K, dx + 0.02, 1.15, 1.2, { ry: -PI / 2 + 0.3, walnut });
    { const T = K.grp(dx - 0.05, 1.15, 1.72, 0.1), leather = K.std({ color: '#2A1A12', roughness: 0.55 }); K.box(0.2, 0.025, 0.14, leather, 0, 0, 0, { parent: T, r: 0.006 }); K.box(0.18, 0.012, 0.12, K.std({ color: '#1A100A', roughness: 0.7 }), 0, 0.02, 0, { parent: T, shadow: false });
      for (let i = 0; i < 5; i++) { const cdm = K.std({ color: i % 2 ? '#2E4A3E' : '#E8D8A8', roughness: 0.5 }); const cd = K.box(0.054, 0.004, 0.086, cdm, -0.06 + i * 0.03, 0.026 + i * 0.002, 0, { parent: T, shadow: false }); cd.rotation.y = (i - 2) * 0.08; } }
    // (q3, 13: a phalaenopsis in its glazed pot, not spheres on a rod: the moss over the soil, three broad leaves, the
    // spike rising and arching out over the desk toward the guest, its flat five-petalled blooms along the arch, each
    // with its lip, buds at the tip: phalaenopsis() below)
    // (s2q1, the critics' 15: it had stood at the guest's place (z 2.0, the spike arching out over the desk toward him) and
    // on the phone its spray went through Jake's forearms at his mark (z 1.6). At the desk's far end now, behind the
    // screen's corner, its spike arching back along the desk away from the guest's side)
    phalaenopsis(K, dx + 0.12, 1.15, 3.62, { ry: PI * 0.08 });
    { const P = K.grp(dx - 0.18, 1.15, 2.35, -0.35), paper = K.std({ color: '#E8E4DA', roughness: 0.9 }); K.box(0.3, 0.012, 0.2, paper, 0, 0, 0, { parent: P }); const [c, x] = cv(256, 170); x.fillStyle = '#ECE8DE'; x.fillRect(0, 0, 256, 170); x.fillStyle = '#1A1A1A'; x.font = '700 22px Georgia'; x.textAlign = 'center'; x.fillText('THE EVENING CHRONICLE', 128, 28); x.fillRect(10, 36, 236, 2); x.font = '800 18px Georgia'; x.fillText('City braces for launch week', 128, 62); for (let i = 0; i < 9; i++) { x.fillRect(12, 78 + i * 9, 110, 2); x.fillRect(134, 78 + i * 9, 110, 2); }
      K.plane(0.29, 0.19, K.std({ map: K.tex(c), roughness: 0.9 }), 0, 0.0125, 0, { parent: P, rx: -PI / 2 }); }

    // (the clerk's screen: slim, on its stand, its face to him; the guest sees its back)
    { const S = K.grp(dx + 0.15, 1.15, 3.0, PI / 2 - 0.45), dk = K.std({ color: '#4A4C52', roughness: 0.3, metalness: 0.5 });
      K.box(0.2, 0.012, 0.15, dk, 0, 0, 0, { parent: S }); K.box(0.035, 0.16, 0.025, dk, 0, 0.012, -0.03, { parent: S }); K.box(0.42, 0.26, 0.018, dk, 0, 0.15, 0, { parent: S, r: 0.006 });
      const [c, x] = cv(256, 160); x.fillStyle = '#F2EEE6'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#2E4A3E'; x.fillRect(0, 0, 256, 18); x.fillStyle = '#E8D8A8'; x.font = '700 11px Arial'; x.fillText('FRONT DESK  ·  ARRIVALS', 8, 13);
      for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#E6E0D4' : '#F6F2EA'; x.fillRect(6, 24 + i * 18, 244, 17); x.fillStyle = '#3A3A3A'; x.font = '600 10px Arial'; x.fillText(['1412  ·  IN HOUSE  ·  7N', '0908  ·  DUE OUT', '1103  ·  IN HOUSE', '0611  ·  VACANT CLEAN', '1210  ·  DUE IN', '0315  ·  IN HOUSE', '1501  ·  OOO'][i], 10, 36 + i * 18); }
      const t = K.tex(c); K.plane(0.4, 0.24, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: ph.mood === 'night' ? 0.3 : 0.5, roughness: 0.3 }), 0, 0.28, 0.01, { parent: S }); }
    K.papers(dx - 0.1, 1.152, 1.2, 2, 305); }
  { const G = K.grp(w / 2 - 0.02, 0, 1.6, -PI / 2), lit = K.std({ color: '#3A2416', emissive: '#FFC27A', emissiveIntensity: low ? 0.35 : ph.mood === 'night' ? 0.06 : 0.18, roughness: 0.6 });
    // (the credenza and its lit cove)
    const cred = K.std({ color: '#7A4E2C', roughness: 0.4 }); K.box(3.9, 0.95, 0.46, cred, 0, 0, 0.23, { parent: G }); K.box(4.0, 0.04, 0.5, K.surf(SURF.marble('#E9E2D2', '#8E8270', 309), [1, 0.5], { roughness: 0.12 }), 0, 0.95, 0.25, { parent: G });
    K.box(3.8, 0.012, 0.012, K.std({ color: '#FFFFFF', emissive: '#FFC27A', emissiveIntensity: 2.2 }), 0, 0.925, 0.47, { parent: G, shadow: false });
    for (let i = 0; i < 4; i++) { K.box(0.9, 0.78, 0.01, K.std({ color: '#6A4224', roughness: 0.35 }), -1.45 + i * 0.97, 0.08, 0.465, { parent: G, shadow: false }); K.box(0.14, 0.015, 0.02, M.brass, -1.45 + i * 0.97, 0.78, 0.475, { parent: G, shadow: false }); }
    // (the onyx: amber, veined, lit from behind, in its brass frame)
    { const [c, x] = cv(512, 384), r = K.rng(331); const g = x.createLinearGradient(0, 0, 512, 384); g.addColorStop(0, '#E8B878'); g.addColorStop(0.5, '#F6D8A0'); g.addColorStop(1, '#D89A58'); x.fillStyle = g; x.fillRect(0, 0, 512, 384);
      // (onyx's bands: long soft waves, cream and honey, a few darker seams; mirrored about the middle, book-matched)
      for (let i = 0; i < 46; i++) { const y0 = r() * 384, amp = 8 + r() * 26, f = 0.006 + r() * 0.012, ph0 = r() * 6, dark = r() < 0.3; x.strokeStyle = dark ? `rgba(150,86,34,${0.12 + r() * 0.2})` : `rgba(255,242,214,${0.1 + r() * 0.25})`; x.lineWidth = dark ? 1 + r() * 2 : 4 + r() * 14; x.beginPath(); for (let px = 0; px <= 256; px += 8) { const py = y0 + Math.sin(px * f + ph0) * amp + Math.sin(px * f * 2.7) * amp * 0.3; px ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
      x.save(); x.translate(512, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, 256, 384, 0, 0, 256, 384); x.restore();
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(255, 0, 2, 384); const t = K.tex(c);
      K.box(2.3, 1.55, 0.04, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: low ? 0.55 : ph.mood === 'night' ? 0.2 : 0.4, roughness: 0.25 }), 0.45, 1.2, 0.03, { parent: G, shadow: false });
      for (const [fx, fy, fw, fh] of [[0.45, 1.17, 2.4, 0.04], [0.45, 2.75, 2.4, 0.04], [-0.72, 1.17, 0.04, 1.62], [1.62, 1.17, 0.04, 1.62]]) K.box(fw, fh, 0.06, M.brass, fx, fy, 0.04, { parent: G, shadow: false }); }
    K.box(1.9, 0.22, 0.02, glowMat(K, sign(K, 'THE CLIFT', { w: 1024, h: 120, bg: '#1A1410', fg: '#E8C878', font: '600 96px Georgia, serif' }), 0.5), 0.45, 3.05, 0.02, { parent: G, shadow: false });
    // (the key cubbies to its left: walnut, a brass grid, the keys on their hooks, lit softly; at night only a low glow in
    // the slots (the quality loop's 13: a saturated amber wall that read as golden-hour windows, a bloom star over it))
    // (q2: each cubby's back a warm walnut lit low, envelopes standing in most of them and a brass key on its fob hanging
    // in others (they had read as black holes); the cubbies a little further left, so the sconce between them and the
    // onyx is on the wall on its own back plate)
    const CX = -1.62;
    // (q3, 13: pigeonholes with depth: each cell's back dark in its corners and lit low in the middle (a texture of the
    // sixteen cells' own shading, its lines on the dividers), the walnut dividers thicker with a brass-lit front edge, the
    // cells 32 cm deep, and in them what a front desk keeps: envelopes leaning, folded notes, a few key cards in a stack,
    // brass keys on their fobs hanging from hooks at the front; they had read as flat brown squares with black tabs)
    { const [c, x] = cv(512, 608); x.fillStyle = '#20140C'; x.fillRect(0, 0, 512, 608);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x0 = i * 128, y0 = j * 152, g = x.createRadialGradient(x0 + 64, y0 + 96, 8, x0 + 64, y0 + 80, 96);
        g.addColorStop(0, low ? '#8A5A32' : ph.mood === 'night' ? '#5A3A22' : '#7A5030'); g.addColorStop(1, '#1A100A'); x.fillStyle = g; x.fillRect(x0 + 4, y0 + 4, 120, 144);
        const sh = x.createLinearGradient(0, y0, 0, y0 + 40); sh.addColorStop(0, 'rgba(0,0,0,0.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sh; x.fillRect(x0 + 4, y0 + 4, 120, 40); }
      const t = K.tex(c); K.box(1.1, 1.3, 0.02, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: low ? 0.45 : ph.mood === 'night' ? 0.34 : 0.3, roughness: 0.7 }), CX, 1.3, 0.01, { parent: G, shadow: false }); }
    const DEP = 0.32, wal2 = K.std({ color: '#4A2E1A', roughness: 0.45 });
    for (const s2 of [-1, 1]) K.box(0.035, 1.34, DEP, walnut, CX + s2 * 0.5675, 1.28, DEP / 2, { parent: G }); K.box(1.17, 0.035, DEP, walnut, CX, 1.265, DEP / 2, { parent: G }); K.box(1.21, 0.05, DEP + 0.03, walnut, CX, 2.6, (DEP + 0.03) / 2, { parent: G });
    for (let i = 1; i < 4; i++) { K.box(0.022, 1.3, DEP - 0.01, wal2, CX - 0.55 + i * 0.275, 1.3, (DEP - 0.01) / 2, { parent: G }); K.box(0.024, 1.3, 0.006, M.brass, CX - 0.55 + i * 0.275, 1.3, DEP, { parent: G, shadow: false }); }
    for (let j = 1; j < 4; j++) { K.box(1.1, 0.02, DEP - 0.01, wal2, CX, 1.3 + j * 0.325 - 0.01, (DEP - 0.01) / 2, { parent: G }); K.box(1.1, 0.022, 0.006, M.brass, CX, 1.3 + j * 0.325 - 0.011, DEP, { parent: G, shadow: false }); }
    { const env = [], notes = [], cards = [], keys = [], fobs = [], hooks = [], r = K.rng(307);
      for (let i = 0; i < 16; i++) { const cx0 = CX - 0.4125 + (i % 4) * 0.275, cy0 = 1.3 + Math.floor(i / 4) * 0.325 + 0.01, k = r();
        // (envelopes on their long edge, leaning back against the cell's back, a few of them, the front one lower)
        if (k < 0.5) { const n = 1 + Math.floor(r() * 3); for (let e = 0; e < n; e++) env.push([cx0 - 0.07 + e * 0.04 + (r() - 0.5) * 0.02, cy0 + 0.055, 0.06 + e * 0.035, 0.17, 0.11 + r() * 0.03, 0.004, (r() - 0.5) * 0.12, ['#F4F0E4', '#E8DCC0', '#F2EEE6', '#DCE4EC'][Math.floor(r() * 4)], -0.22]); }
        // (a folded note lying in the cell's mouth, its fold up)
        if (k > 0.3 && k < 0.7) notes.push([cx0 + 0.04, cy0 + 0.006, DEP - 0.08, 0.1, 0.008, 0.07, (r() - 0.5) * 0.4, r() < 0.5 ? '#FFF6C8' : '#F6F4EE', 0, 0.12]);
        // (key cards in a little stack, their colours the hotel's)
        if (k > 0.75) for (let q = 0; q < 3; q++) cards.push([cx0 - 0.04, cy0 + 0.003 + q * 0.003, DEP - 0.12, 0.086, 0.0025, 0.054, (r() - 0.5) * 0.25, q % 2 ? '#2E4A3E' : '#E8D8A8']);
        // (a brass key on its tasselled fob, hung on a hook at the cell's top front)
        if (k > 0.4) { hooks.push([cx0 + 0.08, cy0 + 0.29, DEP - 0.03, 0.006, 0.02, 0.006]); keys.push([cx0 + 0.08, cy0 + 0.24, DEP - 0.025, 0.012, 0.055, 0.004]); fobs.push([cx0 + 0.08, cy0 + 0.17, DEP - 0.025, 0.02, 0.06, 0.008]); } }
      many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.85 }), env, { parent: G });
      many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), notes, { parent: G });
      many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.4 }), cards, { parent: G });
      many(K, new THREE.BoxGeometry(1, 1, 1), M.brass, keys.concat(hooks), { parent: G }); many(K, new THREE.CylinderGeometry(1, 0.6, 1, 8), K.std({ color: '#6A1E26', roughness: 0.5 }), fobs, { parent: G }); }
    for (const sx of [-0.88, 1.95]) sconce(K, sx, 2.15, 0.01, 0, { parent: G, k: low ? 7 : 5 });
    K.clock(-1.42, 3.0, 0.02, 0, G); }
  for (const z of [0.5, 2.7]) K.pendant(3.6, z, 2.55, h, { shadeC: '#1E2A24', r: 0.18 });
  // (past the credenza toward the way in: a framed painting lit by a picture light, a walnut console table under it with
  // a lamp and a vase, so the clerk's close-up has no dead wall beside him)
  // (q2: the lobby's signature piece in the background of the desk's lenses: an oversized high-backed armchair, twice a
  // person's size, in oxblood velvet on carved gilt legs, stood against the wall past the credenza; the painting over it,
  // the console's lamp beside it)
  { const BC = K.grp(w / 2 - 0.75, 0, 4.75, -PI / 2), vel = K.std({ color: '#6A1A22', roughness: 0.92 }), gilt = K.std({ color: '#C9A04A', roughness: 0.3, metalness: 0.9 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lg = K.cyl(0.05, 0.035, 0.42, gilt, sx * 0.62, 0, sz * 0.42, { parent: BC, seg: 10 }); lg.rotation.z = sx * 0.08; }
    K.box(1.4, 0.32, 1.0, gilt, 0, 0.4, 0, { parent: BC, r: 0.04 }); K.box(1.3, 0.22, 0.95, vel, 0, 0.7, 0.03, { parent: BC, r: 0.08 });
    K.box(1.5, 2.6, 0.22, gilt, 0, 0.6, -0.45, { parent: BC, r: 0.06 }); K.box(1.32, 2.35, 0.12, vel, 0, 0.82, -0.32, { parent: BC, r: 0.06 });
    for (const sx of [-1, 1]) { K.box(0.16, 0.5, 0.95, gilt, sx * 0.7, 0.72, 0, { parent: BC, r: 0.05 }); K.box(0.14, 0.12, 0.9, vel, sx * 0.7, 1.2, 0.02, { parent: BC, r: 0.05 }); }
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 24, PI), gilt); crest.position.set(0, 3.15, -0.45); BC.add(crest);
    K.blob(w / 2 - 0.75, 4.75, 1.8, 1.4, 0.45); }
  { const G = K.grp(w / 2 - 0.02, 0, 3.85, -PI / 2);
    K.box(0.5, 0.7, 0.36, walnut, 0, 0, 0.2, { parent: G }); K.box(0.54, 0.03, 0.4, K.surf(SURF.marble('#E9E2D2', '#8E8270', 335), [0.5, 0.2], { roughness: 0.12 }), 0, 0.7, 0.22, { parent: G });
    K.cyl(0.06, 0.08, 0.3, K.std({ color: '#C9B48A', roughness: 0.35 }), 0, 0.73, 0.22, { parent: G, seg: 16 }); K.cyl(0.12, 0.16, 0.2, K.std({ color: '#F2E8D4', emissive: '#FFD9A0', emissiveIntensity: 1.0, roughness: 0.9, side: THREE.DoubleSide }), 0, 1.03, 0.22, { parent: G, seg: 18 }); }
  // the lifts (left wall, toward the way in) as a lift bank: each in a brass architrave on a walnut surround, a half-moon
  // floor indicator over it (its numerals L to 14 round the arc, the pointer at the floor), a hall lantern, a brass call
  // plate with its two buttons; the nearer car standing open, lit (walnut, its mirror, the rail, the lit ceiling), the
  // other shut on etched doors, each under its own downlight
  // (s2q1, places, the critics' 15: the doors had been brass at 0.95 metalness over a black box, a pitch-black void at
  // night; their dials blank cream discs with one stick (read as clocks at 12:00); the call buttons floating white squares)
  liftBank(K, -w / 2 + 0.01, [2.3, 4.0], { night: ph.mood === 'night', low, walnut });
  // the lounge: a round table of flowers under the middle chandelier, sofas and chairs on a rug, ferns
  // (s2q1, the critics' 15: its centrepiece had been a cone of flat-coloured spheres with flat green discs: now a modelled
  // arrangement in a footed bronze urn: lobbyFlowers())
  { K.cyl(0.75, 0.75, 0.05, walnut, 0, 0.78, 0.2, { seg: 32 }); K.cyl(0.12, 0.3, 0.78, walnut, 0, 0, 0.2, { seg: 20 });
    lobbyFlowers(K, 0, 0.83, 0.2, { seed: 309 }); }
  K.rug(5.2, 3.4, 0.4, 2.6, '#5A1E24', '#C9A45A', 311);
  const velvet = K.std({ color: '#3C5E4E', roughness: 0.88 });
  K.sofa(0.4, 3.9, PI, 2.4, velvet); K.blob(0.4, 3.9, 2.8, 1.2, 0.45); K.armchair(-1.8, 2.6, PI / 2, velvet); K.armchair(2.6, 2.6, -PI / 2, velvet);
  K.box(1.2, 0.42, 0.6, walnut, 0.4, 0, 2.7, { r: 0.02 }); K.blob(0.4, 2.7, 1.5, 0.9, 0.4);
  for (const [x, z] of [[-6.2, -4.6], [6.2, -4.6], [-1.6, -4.7], [1.6, -4.7]]) K.potted(x, z, 1.3, { pot: '#1E1A16', h: 0.6 });
  // the bar, back left: its counter in walnut with a brass rail, five stools, the back bar's shelves of lit bottles
  // before a smoked mirror, a pendant over each stool; a glass and a bottle where Doug sits (Night Three)
  { const bx = -4.6, bz = -1.6, G = K.grp(bx, 0, bz, 0);
    K.box(0.7, 1.08, 3.8, walnut, 0, 0, 0, { parent: G }); K.box(0.86, 0.05, 3.9, K.std({ color: '#1C120A', roughness: 0.18 }), 0.06, 1.08, 0, { parent: G }); at(K.cyl(0.025, 0.025, 3.8, M.brass, 0.5, 0.2, 0, { parent: G, rx: PI / 2 }), 0.2);
    const mirror = K.std({ color: '#3A3228', roughness: 0.05, metalness: 0.9 }); mirror.envMapIntensity = 1.4; K.box(0.03, 2.2, 3.6, mirror, -w / 2 - bx + 0.03, 1.1, 0, { parent: G, shadow: false });
    const glowBar = K.std({ color: '#3A2210', emissive: '#FFB060', emissiveIntensity: low || ph.mood === 'night' ? 1.4 : 0.6, roughness: 0.5 });
    for (const y of [1.25, 1.75, 2.25]) { K.box(0.32, 0.03, 3.6, walnut, -w / 2 - bx + 0.2, y, 0, { parent: G }); K.box(0.02, 0.02, 3.5, glowBar, -w / 2 - bx + 0.34, y - 0.02, 0, { parent: G, shadow: false }); }
    const r = K.rng(313), bt = []; for (const y of [1.28, 1.78, 2.28]) for (let i = 0; i < 22; i++) if (r() < 0.85) bt.push([-w / 2 - bx + 0.2, y + 0.13, -1.7 + i * 0.16, 0.035, 0.13 + r() * 0.05, 0.035, 0, ['#5A2A0A', '#2E5A2E', '#C9A45A', '#7E9488', '#7A1F1F', '#2A3A5A'][Math.floor(r() * 6)]]);
    // (hwsr places-2, s3 12: bottles, not glowing cylinders: a lathed body, shoulder and neck at a bottle's height each (the
    // spirits' squat and tall), a paper label round each in a cream or a dark band, the caps)
    { const prof = [[0, 0], [0.9, 0], [1, 0.05], [1, 0.62], [0.92, 0.72], [0.36, 0.84], [0.3, 0.9], [0.3, 1.0], [0, 1.0]].map(([a, b]) => new THREE.Vector2(a, b));
      const bg = new THREE.LatheGeometry(prof, 12); bt.forEach((b) => { b[3] *= 1.1; b[5] *= 1.1; b[4] = (0.22 + (b[4] - 0.13) * 2.2) * (r() < 0.25 ? 1.3 : 1); b[1] -= 0.13; });
      many(K, bg, K.std({ roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.9, emissive: '#FFB060', emissiveIntensity: 0.12 }), bt, { parent: G, shadow: false });
      many(K, new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), K.std({ roughness: 0.8 }), bt.map((b) => [b[0], b[1] + b[4] * 0.32, b[2], b[3] * 1.04, b[4] * 0.22, b[5] * 1.04, 0, r() < 0.6 ? '#E8DEC8' : r() < 0.5 ? '#1A1A1A' : '#C9A45A']), { parent: G, shadow: false });
      many(K, new THREE.CylinderGeometry(1, 1, 1, 8), K.std({ roughness: 0.4, metalness: 0.6 }), bt.map((b) => [b[0], b[1] + b[4] * 1.0 + 0.012, b[2], b[3] * 0.34, 0.025, b[5] * 0.34, 0, '#2A2420']), { parent: G, shadow: false }); }
    const st = []; for (let i = 0; i < 5; i++) { st.push([1.0, 0, -1.5 + i * 0.75]); K.prop('bar-stool', 1.0, 0, -1.5 + i * 0.75, { parent: G, ry: (i * 0.9) % 2 }); K.pendant(0.2, -1.5 + i * 0.75, 2.4, h, { shadeC: '#2A1A10', r: 0.14, parent: G }); }
    // (hwsr places-2, s3 12: an upright piano in the bar's far corner against the left wall, its bench, the lid's lamp; the
    // pianist's mark on the bench. In the lobby's wide past the bar's end)
    { const Pn = K.grp(-w / 2 + 0.32, 0, -4.55, PI / 2), lac = K.std({ color: '#0E0A08', roughness: 0.12, metalness: 0.2 }); lac.envMapIntensity = 1.3;
      K.box(1.5, 1.28, 0.6, lac, 0, 0, 0, { parent: Pn }); K.box(1.42, 0.06, 0.3, lac, 0, 0.7, 0.42, { parent: Pn }); K.box(1.36, 0.25, 0.04, lac, 0, 0.45, 0.56, { parent: Pn });
      const [kc, kx] = cv(512, 64); kx.fillStyle = '#F2EEE4'; kx.fillRect(0, 0, 512, 64); kx.fillStyle = '#222'; for (let i = 0; i < 52; i++) kx.fillRect(i * (512 / 52), 0, 1, 64); for (let i = 0; i < 52; i++) if ([1, 2, 4, 5, 6].includes(i % 7)) kx.fillRect(i * (512 / 52) - 3, 0, 6, 38);
      K.plane(1.34, 0.16, K.std({ map: K.tex(kc), roughness: 0.4 }), 0, 0.765, 0.46, { parent: Pn, rx: -PI / 2 });
      K.box(0.9, 0.05, 0.36, lac, 0, 0.48, 1.0, { parent: Pn }); for (const sx of [-0.4, 0.4]) for (const sz of [0.86, 1.14]) K.box(0.04, 0.48, 0.04, lac, sx, 0, sz, { parent: Pn });
      K.box(0.3, 0.38, 0.02, K.std({ color: '#F4EEDC', roughness: 0.9 }), 0.2, 1.0, 0.36, { parent: Pn }).rotation.x = -0.25;
      K.cyl(0.006, 0.006, 0.2, M.brass, -0.55, 1.28, 0.1, { parent: Pn, seg: 6 }); K.cyl(0.06, 0.04, 0.05, K.std({ color: '#FFF0D0', emissive: '#FFD090', emissiveIntensity: 2.0 }), -0.55, 1.47, 0.16, { parent: Pn, seg: 10, shadow: false });
      K.blob(-w / 2 + 0.6, -4.55, 1.8, 1.6, 0.4); }
    if (flag(def.drink, night(def) === 3)) { K.cyl(0.035, 0.03, 0.09, K.std({ color: '#D9A85A', roughness: 0.05, transparent: true, opacity: 0.7 }), 0.25, 1.13, 0.75, { parent: G }); K.cyl(0.04, 0.045, 0.26, K.std({ color: '#4A1E08', roughness: 0.08, transparent: true, opacity: 0.85 }), 0.1, 1.13, 1.05, { parent: G }); } }
  // (the side walls' sconces, each once, on the wall itself; none on the desk's back wall, where the one at z 2.8 had
  // stood its glass out in front of the onyx with its plate buried behind it, the 13 frame's floating white cylinder)
  for (const [s, z] of [[-1, -2.4], [-1, 0.95], [1, -2.4]]) sconce(K, s < 0 ? -w / 2 + 0.01 : w / 2 - 0.01, 2.4, z, s < 0 ? PI / 2 : -PI / 2);
  const ch = low ? 4 : ph.mood === 'night' ? 5 : 5;
  for (const [x, z] of [[-3.4, 0.2], [0, 0.2], [3.4, 0.2]]) chandelier(K, x, z, 3.7, h, { k: ch });
  K.frame(painting(317, ['#2E4A3E', '#C9A45A', '#E8E2D4', '#5A1E24']), 2.0, 1.4, 0, 3.6, d / 2 - 0.03, PI, M.brass);
  // (s2q2, places, the critics' 15: the wall facing the desk had been an evenly lit lavender-grey plane above the walnut
  // wainscot, filling the upper left of Jake's single. Dark walnut panelling to the coffers now, in brass-lined bays; a
  // mirror in a brass frame either side of the painting, catching the lamps; warm sconces between, as at the lift bank;
  // the wall falls off into shadow between their pools)
  { const G = WG.front, pan = K.std({ color: '#26180E', roughness: 0.42 }), lineM = M.brass;
    K.box(w - 0.04, h - 1.75, 0.03, pan, 0, 1.44, 0.03, { parent: G, shadow: false });
    for (let i = 0; i <= 10; i++) K.box(0.025, h - 1.85, 0.015, lineM, -w / 2 + 0.3 + (i * (w - 0.6)) / 10, 1.5, 0.05, { parent: G, shadow: false });
    K.box(w - 0.1, 0.03, 0.02, lineM, 0, h - 0.42, 0.05, { parent: G, shadow: false });
    const mir = K.std({ color: '#2A2620', roughness: 0.06, metalness: 0.92 }); mir.envMapIntensity = 1.2;
    for (const x of [-3.9, 3.9]) { K.box(1.3, 1.8, 0.04, M.brass, x, 1.9, 0.05, { parent: G, shadow: false }); K.box(1.16, 1.66, 0.02, mir, x, 1.97, 0.08, { parent: G, shadow: false }); }
    for (const x of [-5.3, -2.3, 2.3, 5.3]) sconce(K, x, 2.4, 0.01, 0, { parent: G, k: ph.mood === 'night' ? 5 : 4 }); }
  // (the lamps on the side tables either end of the sofa: walnut drums, brass columns, warm silk shades; their pools hold
  // the velvet's shape at night, where it had dropped to black)
  for (const x of [-1.15, 1.95]) { K.cyl(0.24, 0.24, 0.55, walnut, x, 0, 3.95, { seg: 20 }); K.cyl(0.05, 0.07, 0.32, M.brass, x, 0.55, 3.95, { seg: 12 });
    K.cyl(0.15, 0.21, 0.24, K.std({ color: '#C8B08A', emissive: '#FFB870', emissiveIntensity: ph.mood === 'night' ? 0.75 : 0.35, roughness: 0.9, side: THREE.DoubleSide }), x, 0.86, 3.95, { seg: 20, shadow: false }); }
  const warm = low ? 0.55 : 1, nt = ph.mood === 'night';
  // (round 2, 13 at 23:06: high key, a hard hotspot on the onyx from the point 0.6 m off it, the counter a white streak:
  // it read as day. At night: the onyx's glow halved, that light off the wall and soft, the counter's under-light and
  // the room's fill down, the chandeliers lower: the pools of the lamps and sconces carry the room; the clerk keyed
  // from one side, the people's key down)
  // (hwsr places-2, S4-P7: def.tv set: a wall-mounted television over the desk on the right wall, Night Five's press
  // conference on it ('news'), dark glass ('off'); an object named 'hw-lobby-tv' with setOn(bool) for the set to switch it off
  // on Ocampo's line. Act I's lobby (def.tv unset) unchanged)
  if (def.tv) { const T = K.grp(w / 2 - 0.06, 2.62, 0.7, -PI / 2); T.name = 'hw-lobby-tv';
    K.box(1.16, 0.68, 0.05, K.std({ color: '#0C0C0E', roughness: 0.4, metalness: 0.3 }), 0, 0, 0, { parent: T }); K.box(0.2, 0.2, 0.06, K.std({ color: '#1A1A1C', roughness: 0.5, metalness: 0.4 }), 0, 0.24, -0.04, { parent: T });
    const nt = newsT(K, newsTex('OFFICER KILLED · PERSON OF INTEREST SOUGHT', { sub: 'BREAKING NEWS', inset: 'STORE CAMERA', line: 'POLICE PRESS BRIEFING  ·  A PERSON OF INTEREST SOUGHT', clock: '23:40', ticker: 'CITY POLICE DEPARTMENT PRESS BRIEFING  ·  ANYONE WITH INFORMATION IS ASKED TO CALL  ·  ' }));
    const onM = K.std({ map: nt, emissive: '#FFFFFF', emissiveMap: nt, emissiveIntensity: 1.2, roughness: 0.3 }), offM = K.std({ color: '#050608', roughness: 0.06, metalness: 0.4 });
    const scr = K.plane(1.1, 0.62, def.tv === 'news' ? onM : offM, 0, 0.34, 0.028, { parent: T }); scr.userData.keep = true;
    const tl = new THREE.PointLight('#8AB0FF', def.tv === 'news' ? 1.2 : 0, 4.5, 2); tl.position.set(-0.4, 0.3, 0.6); T.add(tl);
    T.traverse((o) => { o.userData.keep = true; });
    T.setOn = (on) => { scr.material = on ? onM : offM; tl.intensity = on ? 1.2 : 0; }; T.userData.setOn = T.setOn; }
  return out(ph, {
    light: { sun: { from: [-3, 7, -14], to: [0, 0, 1], ext: 9 }, hemiScale: low ? 0.6 : nt ? 0.5 : 1, windowK: 0.8,
      points: [[-3.4, 0.2], [0, 0.2], [3.4, 0.2]].map(([x, z]) => ({ at: [x, 3.4, z], k: 2.2 * warm, color: '#FFD9A0', dist: 9 })).concat([
        { at: [-4.5, 1.9, -1.6], k: low ? 2.6 : 1.4, color: '#FFAE5A', dist: 4.5 }, nt ? { at: [w / 2 - 1.6, 2.6, 1.2], k: 0.7, color: '#FFC27A', dist: 4.5 } : { at: [w / 2 - 0.6, 2.2, 1.6], k: 1.6, color: '#FFC27A', dist: 4.5 },
        { at: [3.6, 2.3, 0.5], k: nt ? 0.7 : 1.1, color: '#FFD9A0', dist: 3.5 }, { at: [3.6, 2.3, 2.7], k: nt ? 0.7 : 1.1, color: '#FFD9A0', dist: 3.5 },
        // (s2q2: the lamps by the sofas, so the lounge holds its shape at night; the front wall's sconces)
        ...[[-1.15, 3.95], [1.95, 3.95]].map(([x, z]) => ({ at: [x, 1.15, z], k: nt ? 1.3 : 0.6, color: '#FFC88A', dist: 3.2 })), ...[-5.3, -2.3, 2.3, 5.3].map((x) => ({ at: [x, 2.4, d / 2 - 0.4], k: nt ? 0.55 : 0.35, color: '#FFC27A', dist: 2.6 })), { at: [w / 2 - 1.0, 0.9, 1.6], k: nt ? 0.35 : 0.9, color: '#FFC890', dist: 2.6 }, { at: [w / 2 - 0.8, 1.35, 3.85], k: 0.7, color: '#FFD49A', dist: 2.2 }, { at: [w / 2 - 2.2, 3.4, 4.6], k: 0.45, color: '#FFE2B0', dist: 3.5 },
        // (s2q1: a downlight in front of each lift, so the bank reads at night: liftBank)
        ...[2.3, 4.0].map((z) => ({ at: [-w / 2 + 0.9, 3.3, z], k: nt ? 0.9 : 0.6, color: '#FFD9A0', dist: 3.6 }))]) },
    key: low ? 1.2 : nt ? 1.1 : 1.5,
    marks: { pianist: [-w / 2 + 1.32, 0.48, -4.55], stoolJake: [-3.6, 0.75, -0.1], desk: [3.45, 1.0, 1.6], bell: [3.35, 1.15, 0.4], lift: [-w / 2 + 0.8, 1.2, 3.1], bar: [-4.6, 1.1, -1.6], stool: [-3.6, 0.75, -0.85], door: [0, 1.2, -d / 2 + 1], sofa: [0.4, 0.9, 3.9], flowers: [0, 1.4, 0.2] },
    shots: { wide: { pos: [1.8, 1.7, 5.1], look: [-2.6, 1.6, -3.0], fov: 56 }, phone: { pos: [3.2, 1.6, 4.8], look: [-3.6, 1.3, -1.4], fov: 62 }, bar: { pos: [-2.6, 1.55, 1.2], look: [-5.2, 1.2, -2.0], fov: 45 } },
  });
}

// the lift's car: walnut panels to a brass rail, a smoked mirror at the back, the call panel lit to 14, the floor's
// number over the doors, the key card's reader under the panel (the ritual's key card), a ceiling of lit glass
function hotelElevator(K, def) {
  share(K);
  const M = K.mat, w = 2.1, d = 1.8, h = 2.6, floor = String(def.floor ?? 14);
  const walnut = K.std({ color: '#4A2E1C', roughness: 0.32 });
  K.room({ w, d, h, floor: K.surf(SURF.marble('#2A2624', '#6E625A', 321), [1, 1], { roughness: 0.15 }), wall: walnut, ceiling: K.std({ color: '#1E1612', roughness: 0.6 }), skirting: M.brass, crown: M.brass, panels: false, ao: 0.5 });
  const WG = walls(K, w, d);
  const mirror = K.std({ color: '#4A4238', roughness: 0.04, metalness: 0.95 }); mirror.envMapIntensity = 1.5;
  K.box(w - 0.3, 1.5, 0.02, mirror, 0, 0.95, 0.01, { parent: WG.back, shadow: false });
  for (const G of [WG.left, WG.right]) for (let i = 0; i < 2; i++) K.box(0.7, 1.8, 0.012, K.std({ color: '#3A2416', roughness: 0.35 }), -0.42 + i * 0.84, 0.35, 0.012, { parent: G, shadow: false });
  for (const [G, len] of [[WG.back, w], [WG.left, d], [WG.right, d]]) { at(K.cyl(0.022, 0.022, len - 0.2, M.brass, 0, 0.95, 0.07, { parent: G, rz: PI / 2 }), 0.95); }
  // (the doors at +z: brass, shut; the panel beside them; the floor's number over them, lit)
  K.box(w - 0.5, 2.15, 0.04, K.std({ color: '#B68A3E', roughness: 0.18, metalness: 0.95 }), 0, 0, 0.03, { parent: WG.front }); K.box(0.01, 2.15, 0.05, M.black, 0, 0, 0.05, { parent: WG.front, shadow: false });
  const P = K.grp(0.78, 0, 0.06, 0, WG.front); K.box(0.22, 0.9, 0.02, M.brass, 0, 0.85, 0, { parent: P });
  const lit = K.std({ color: '#FFFFFF', emissive: '#FFD27A', emissiveIntensity: 2 }), unlit = K.std({ color: '#2A2420', roughness: 0.3 });
  for (let i = 0; i < 16; i++) { const y = 0.95 + Math.floor(i / 2) * 0.085, x = (i % 2) * 0.09 - 0.045; K.cyl(0.024, 0.024, 0.012, String(i + 1) === floor ? lit : unlit, x, y, 0.012, { parent: P, rx: PI / 2, seg: 12, shadow: false }); }
  K.box(0.12, 0.08, 0.015, K.std({ color: '#151515', emissive: '#3A8C4A', emissiveIntensity: def.card ? 1.6 : 0.4 }), 0, 0.78, 0.012, { parent: P, shadow: false });
  K.box(0.36, 0.18, 0.02, glowMat(K, sign(K, floor, { w: 256, h: 128, bg: '#0A0806', fg: '#FFB84A', font: '700 96px Georgia, serif' }), 1.6), 0, 2.25, 0.02, { parent: WG.front, shadow: false });
  K.box(w - 0.2, 0.02, d - 0.2, K.std({ color: '#FFF4DC', emissive: '#FFE8C0', emissiveIntensity: 1.4, roughness: 0.5 }), 0, h - 0.04, 0, { shadow: false });
  for (let i = -1; i <= 1; i++) K.box(0.03, 0.03, d - 0.2, M.brass, i * 0.55, h - 0.06, 0, { shadow: false });
  return {
    sky: '#0A0806', env: 0.6,
    light: { sun: false, hemi: 0.5, hemiK: 0.5, sky: '#FFE8C8', ground: '#2A1A10', rects: 0, points: [{ at: [0, h - 0.25, 0], k: 2.2, color: '#FFE6C0', dist: 4 }, { at: [0, 1.6, -0.6], k: 0.6, color: '#FFD9A0', dist: 3 }] },
    key: 1.3,
    marks: { panel: [0.78, 1.2, d / 2], doors: [0, 1.2, d / 2], mirror: [0, 1.5, -d / 2], centre: [0, 0, 0] },
    shots: { wide: { pos: [-0.2, 1.62, -0.78], look: [0.25, 1.35, 0.9], fov: 64 }, phone: { pos: [-0.25, 1.6, -0.8], look: [0.3, 1.3, 0.9], fov: 76 } },
  };
}

// the fourteenth floor's hallway: a long run of patterned carpet, cream walls over walnut wainscot, sconces between the
// doors (1401 to 1416, odd on the left, even on the right), 1412 on the right with its DO NOT DISTURB sign when it hangs
// out (def.dnd; Night Seven), the window at the far end (-z) over the city at the hour, the lift lobby behind the lens
// (+z), the ice machine's alcove; Night Four Doug sits on the carpet against 1412's door (a mark), Night Six a chair
// outside it for Ruiz (def.chair)
function hotelHallway14(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 2.4, d = 22, h = 2.75, n = night(def);
  const plaster = K.scan('plaster', { tint: '#EDE3CF', rough: 0.9, nscale: 0.4, color: false }), walnut = K.std({ color: '#3E2618', roughness: 0.4 });
  K.room({ w, d, h, floor: K.surf(hotelCarpet('#4A1A22', '#C9A45A', 331), [2, 18], { roughness: 1 }), wall: plaster, ceiling: K.std({ color: '#EFE8DA', roughness: 0.9 }), skirting: walnut, crown: K.std({ color: '#E4DAC4', roughness: 0.7 }), wainscot: null,
    holes: [{ wall: 'back', x: 0, y: 0.7, w: 1.3, h: 1.7 }], panels: false, ao: 0.42 });
  const WG = walls(K, w, d);
  for (const G of [WG.left, WG.right]) { K.box(d - 0.02, 0.95, 0.025, walnut, 0, 0, 0.012, { parent: G, shadow: false }); K.box(d, 0.04, 0.04, walnut, 0, 0.95, 0.02, { parent: G, shadow: false }); }
  timeWindow(K, ph, { x: 0, z: -d / 2, y: 0.7, w: 1.3, h: 1.7, seed: 333, out: 7, high: true, curtains: '#5A1E24', frameM: M.offwhite });
  // the doors: every 4.4 m each side, numbered on a brass plate, a key card lock lit green over the handle
  const doorM = K.std({ color: '#4A2E1C', roughness: 0.4 }), plates = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = -7.8 + i * 4.4 + (s > 0 ? 1.0 : 0), num = 1401 + i * 4 + (s > 0 ? 3 : 0) + (s > 0 && i === 2 ? 0 : 0);
    // (Goonstown Act II, def.r1413: the door past 1412 toward the lift is 1413, next door, the same wall: room1413)
    const room = s > 0 ? [1404, 1408, 1412, def.r1413 ? 1413 : 1416][i] : [1403, 1407, 1411, 1415][i];
    const G = K.grp(s * (w / 2 - 0.02), 0, z, s > 0 ? -PI / 2 : PI / 2); G.add(K.door(0, 0, 0, doorM, { w: 0.95, h: 2.15 }));
    K.box(0.2, 0.08, 0.01, glowMat(K, sign(K, String(room), { w: 256, h: 96, bg: '#B68A3E', fg: '#1A1410', font: '700 72px Georgia, serif' }), 0.15, { metalness: 0.6, roughness: 0.3 }), 0, 1.55, 0.06, { parent: G, shadow: false });
    K.box(0.05, 0.1, 0.02, K.std({ color: '#151515', emissive: '#3AC85A', emissiveIntensity: 0.8 }), 0.33, 1.08, 0.08, { parent: G, shadow: false });
    if (room === 1412) plates.push([G, z, s]);
    void num;
  }
  const [G1412, z1412] = plates[0];
  // (1412's sign: hung out on Night Seven, or when the story says)
  if (flag(def.dnd, n === 7)) { const sg = K.grp(0.33, 0.8, 0.1, 0, G1412); K.box(0.11, 0.24, 0.004, K.std({ map: sign(K, ['DO NOT', 'DISTURB'], { w: 256, h: 512, bg: '#5A1E24', fg: '#F2E6C9', font: '700 64px Georgia, serif' }), roughness: 0.6 }), 0, 0, 0, { parent: sg, shadow: false }); K.cyl(0.03, 0.03, 0.004, M.black, 0, 0.27, 0, { parent: sg, rx: PI / 2, seg: 16, shadow: false }); }
  // the sconces between the doors, the ice machine's alcove on the left, an exit sign at the far end, a fire extinguisher
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) sconce(K, s * (w / 2 - 0.01), 1.85, -9.6 + i * 4.4, s > 0 ? -PI / 2 : PI / 2, { k: ph.mood === 'night' ? 7 : 5 });
  K.box(0.55, 0.9, 0.6, K.std({ color: '#C9CDD2', roughness: 0.3, metalness: 0.7 }), -w / 2 + 0.32, 0, 6.6); K.box(0.4, 0.2, 0.02, K.std({ color: '#151515', emissive: '#7AB8FF', emissiveIntensity: 0.6 }), -w / 2 + 0.32, 0.6, 6.91, { shadow: false });
  K.box(0.4, 0.16, 0.04, glowMat(K, sign(K, 'EXIT', { w: 256, h: 96, bg: '#1A1A1A', fg: '#FF3B30', font: '700 72px Arial' }), 1.2), 0.9, 2.45, -d / 2 + 0.05, { shadow: false });
  K.cyl(0.07, 0.07, 0.42, K.std({ color: '#B22A20', roughness: 0.35 }), w / 2 - 0.1, 0.9, -9.0);
  // (Night Six: Ruiz's chair outside 1412; the room-service tray on the floor across from it on Night Two)
  if (flag(def.chair, n === 6)) { K.chair(w / 2 - 0.55, z1412 + 0.9, -PI / 2, walnut, K.std({ color: '#5A1E24', roughness: 0.9 })); K.blob(w / 2 - 0.55, z1412 + 0.9, 0.7, 0.7, 0.4); }
  if (flag(def.tray, n === 2)) { K.box(0.45, 0.03, 0.35, M.steel, -w / 2 + 0.35, 0, z1412 - 0.6); K.cyl(0.11, 0.11, 0.06, M.chrome, -w / 2 + 0.32, 0.03, z1412 - 0.6, { seg: 18 }); }
  for (let i = 0; i < 5; i++) K.box(0.5, 0.02, 0.5, K.std({ color: '#FFF4DC', emissive: '#FFE8C0', emissiveIntensity: ph.mood === 'night' ? 0.8 : 0.5 }), 0, h - 0.02, -8 + i * 4, { shadow: false });
  return out(ph, {
    light: { sun: { from: [0.5, 4, -24], to: [0, 0, -4], ext: 4, kScale: 0.6 }, windowK: 0.7, rects: 1,
      points: [-8, -4, 0, 4, 8].map((z) => ({ at: [0, h - 0.3, z], k: 0.9, color: '#FFE2B8', dist: 5 })).concat([{ at: [w / 2 - 0.3, 1.9, z1412], k: 1.1, color: '#FFD9A0', dist: 3 }]) },
    key: 1.4,
    marks: { door1412: [w / 2 - 0.1, 1.1, z1412], against1412: [w / 2 - 0.45, 0, z1412], lift: [0, 1.2, d / 2], window: [0, 1.5, -d / 2], chair: [w / 2 - 0.55, 0.45, z1412 + 0.9] },
    shots: { wide: { pos: [-0.55, 1.62, 6.0], look: [0.4, 1.3, -6.0], fov: 50 }, phone: { pos: [-0.6, 1.55, 3.2], look: [0.5, 1.15, -2.5], fov: 60 }, door: { pos: [-0.6, 1.5, z1412 + 2.2], look: [w / 2, 1.2, z1412], fov: 48 } },
  });
}

// Room 1412: the window over the skyline (it follows the clock: the room never changes, Jake does), the desk with his
// laptop and the hotel's reservation folder, the television on the credenza and the console standing beside it, its
// spare USB drive in the back (turned so the lens sees it), the controller, the suitcase on its rack, the bed, the
// nightstand with its lamp and the room's telephone, the DO NOT DISTURB sign on the door's handle. A night's small
// changes (def.night, or each one outright): 1 the suitcase shut; 2 it open, clothes out; 3 the ultrasound photograph
// on the desk; 4 the glass of water on the nightstand, the covers pulled; 5 the chain on the door, the glass and the
// note ("Hydrate. D."), the laptop shut; 6 the USB drive gone, the photograph gone (in his jacket); 7 the sign out on
// the door, the photograph beside the screen, the television lit, the controller on the bed
function room1412(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 5.4, d = 6.4, h = 2.8, n = night(def);
  const chain = flag(def.chain, n === 5), water = flag(def.water, n === 4 || n === 5), note = flag(def.note, n === 5), usb = flag(def.usb, n < 6);
  const ultra = def.ultrasound ?? (n === 3 || n === 4 || n === 5 ? 'desk' : n === 7 ? 'tv' : null), tvOn = flag(def.tv, n === 7), open = flag(def.suitcaseOpen, n >= 2), sign7 = flag(def.dnd, n === 7);
  const lapOpen = flag(def.laptop, n !== 5 && n !== 6), mussed = flag(def.mussed, n === 4 || n === 5);
  // (the owner's purchased room, when it is there: room1412Bought below; the built room is the fallback, ?room1412=built)
  if (useBought(def)) return room1412Bought(K, def, { ph, n, chain, water, note, usb, ultra, tvOn, open, sign7, lapOpen, mussed });
  const wall = K.surf(SURF.paper('#E3D8C2', '#BFAE8C', 341, false), [3, 1.4], { roughness: 0.9 }), walnut = K.std({ color: '#4A2E1C', roughness: 0.38 });
  K.room({ w, d, h, floor: K.surf(hotelCarpet('#3A3A4A', '#8C7A5A', 343), [3, 3], { roughness: 1 }), wall, ceiling: M.white, skirting: walnut, crown: M.offwhite, wainscot: null,
    holes: [{ wall: 'back', x: 0.2, y: 0.45, w: 3.2, h: 2.05 }], panels: false, ao: 0.42 });
  // the window: high over the city, sheers and heavy curtains drawn back, a reading chair before it
  timeWindow(K, ph, { x: 0.2, z: -d / 2, y: 0.45, w: 3.2, h: 2.05, seed: 1412, out: 10, high: true, curtains: '#6E5A4A', frameM: M.offwhite, mullions: 2, reveal: K.std({ color: '#E6DCC8', roughness: 0.9 }) });
  K.radiator(0.2, -d / 2 + 0.14, 0, 1.6);
  K.armchair(-1.7, -2.3, 0.6, K.std({ color: '#7A6A58', roughness: 0.95 })); K.blob(-1.7, -2.3, 1.1, 1.1, 0.45);
  K.floorLamp(-2.35, -2.75, 1.55); K.bulb(-2.35, 1.42, -2.75, 0.03, '#FFD49A', ph.mood === 'night' ? 6 : 3);
  // the desk (right of the window): his laptop (a video call's grid by day, its glow), the phone, the folder, a lamp,
  // a mug; the chair pulled out
  const desk = K.grp(w / 2 - 0.42, 0, -1.6, -PI / 2);
  desk.add(K.desk(0, 0, 0, 1.5, 0.6, walnut, { pedestals: false }));
  { const L = K.grp(0.05, 0.765, -0.02, 0, desk); K.box(0.34, 0.018, 0.24, M.steel, 0, 0, 0, { parent: L, r: 0.006 });
    const scr = K.grp(0, 0.018, -0.12, 0, L); scr.rotation.x = lapOpen ? -0.28 : -PI / 2 + 0.02; K.box(0.34, 0.22, 0.01, M.steel, 0, 0, 0, { parent: scr });
    if (lapOpen) { const [c, x] = cv(256, 160); x.fillStyle = '#10141C'; x.fillRect(0, 0, 256, 160); for (let i = 0; i < 6; i++) { x.fillStyle = ['#3A5A7A', '#5A4A6A', '#4A6A5A', '#6A5A4A', '#2A3A5A', '#5A3A3A'][i]; x.fillRect(8 + (i % 3) * 82, 10 + Math.floor(i / 3) * 72, 76, 66); x.fillStyle = 'rgba(240,220,200,0.55)'; x.beginPath(); x.arc(46 + (i % 3) * 82, 40 + Math.floor(i / 3) * 72, 14, 0, 2 * PI); x.fill(); } K.plane(0.32, 0.2, K.std({ map: K.tex(c), emissive: '#FFFFFF', emissiveMap: K.tex(c), emissiveIntensity: 1.0 }), 0, 0.11, 0.006, { parent: scr }); } }
  K.box(0.07, 0.008, 0.15, M.black, -0.32, 0.766, 0.1, { parent: desk });
  K.box(0.24, 0.012, 0.31, K.std({ map: sign(K, ['THE CLIFT', { t: 'Room 1412 · seven nights', font: 'italic 40px Georgia' }], { w: 512, h: 640, bg: '#2E4A3E', fg: '#E8D8A8', font: '600 56px Georgia, serif' }), roughness: 0.7 }), -0.48, 0.766, -0.05, { parent: desk });
  desk.add(K.deskLamp(0.6, 0.765, -0.18, K.std({ color: '#E8DFC8', roughness: 0.6, emissive: '#FFD9A0', emissiveIntensity: 0.4, side: THREE.DoubleSide })));
  K.officeChair(w / 2 - 1.05, -1.5, PI / 2 + 0.4, K.std({ color: '#5A4A3A', roughness: 0.6 }));
  if (ultra === 'desk') { const p = K.plane(0.1, 0.075, K.std({ map: K.tex(ultrasound()), roughness: 0.6 }), w / 2 - 0.5, 0.768, -1.28, { rx: -PI / 2 }); p.rotation.z = 0.3; }
  // the credenza on the left wall, the television on it (dark, or lit: a soft glow, nothing on it), the console standing
  // beside it with the drive in its back port, the controller
  const cz = 0.1, cred = K.grp(-w / 2 + 0.3, 0, cz, PI / 2);
  K.box(1.9, 0.66, 0.5, walnut, 0, 0, 0, { parent: cred }); K.box(1.94, 0.03, 0.54, K.std({ color: '#2A1A10', roughness: 0.25 }), 0, 0.66, 0, { parent: cred });
  { const T = K.grp(-0.1, 0.69, -0.05, 0, cred); K.box(0.3, 0.02, 0.18, M.black, 0, 0, 0, { parent: T }); K.box(0.05, 0.12, 0.04, M.black, 0, 0, -0.02, { parent: T });
    K.box(1.24, 0.72, 0.05, M.black, 0, 0.1, 0, { parent: T });
    // (integrate: places-2's Mission 09 headline when the set names one (def.newsHead), else places-3's morning news picture)
    const scr = def.tv === 'news' && def.newsHead ? (() => { const nt = newsT(K, newsTex(def.newsHead)); return K.std({ map: nt, emissive: '#FFFFFF', emissiveMap: nt, emissiveIntensity: 1.2, roughness: 0.3 }); })() : def.tv === 'news' ? (() => { const t = newsT(K, newsScreen()); return K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 1.1, roughness: 0.3 }); })() : tvOn ? K.std({ color: '#0A1020', emissive: '#3A5A9A', emissiveIntensity: 0.9, roughness: 0.2 }) : K.std({ color: '#06080A', roughness: 0.08, metalness: 0.3 });
    K.plane(1.18, 0.66, scr, 0, 0.46, 0.027, { parent: T });
    if (ultra === 'tv') { const p = K.plane(0.1, 0.075, K.std({ map: K.tex(ultrasound()), roughness: 0.6 }), 0.7, 0.02, 0.08, { parent: T }); p.rotation.x = -0.25; } }
  { const C = K.grp(0.75, 0.69, 0.02, 2.2, cred); // (turned so its back, and the drive in it, faces the room)
    const white = K.std({ color: '#ECEEF0', roughness: 0.35 }), dark = K.std({ color: '#1A1C20', roughness: 0.4 });
    K.box(0.1, 0.38, 0.27, white, 0, 0, 0, { parent: C, r: 0.02 }); K.box(0.04, 0.39, 0.28, dark, 0, 0, 0, { parent: C });
    K.box(0.1, 0.006, 0.01, K.std({ color: '#FFFFFF', emissive: '#9AC8FF', emissiveIntensity: tvOn ? 2 : 0.4 }), 0, 0.03, 0.14, { parent: C, shadow: false });
    if (usb) { K.box(0.018, 0.012, 0.045, K.std({ color: '#C22A2A', roughness: 0.4 }), 0.02, 0.07, -0.155, { parent: C }); K.box(0.012, 0.006, 0.012, M.steel, 0.02, 0.073, -0.13, { parent: C, shadow: false }); } }
  const pad = (x, y, z, ry, parent) => { const G = K.grp(x, y, z, ry, parent), m = K.std({ color: '#ECEEF0', roughness: 0.4 }); K.box(0.16, 0.035, 0.07, m, 0, 0, 0, { parent: G, r: 0.015 }); for (const s of [-1, 1]) K.box(0.05, 0.04, 0.06, m, s * 0.065, -0.005, 0.03, { parent: G, r: 0.02 }); K.box(0.02, 0.01, 0.02, K.std({ color: '#1A1C20' }), -0.04, 0.035, 0, { parent: G, shadow: false }); K.box(0.02, 0.01, 0.02, K.std({ color: '#1A1C20' }), 0.04, 0.035, 0, { parent: G, shadow: false }); return G; };
  if (n === 7 || def.controller === 'bed') pad(1.1, 0.62, 1.25, 0.4); else pad(-0.55, 0.69, 0.05, 0.2, cred);
  // the bed against the right wall, headboard, two pillows a side, the throw; the nightstand with its lamp, the phone,
  // the glass of water, the note
  const bed = K.grp(w / 2 - 1.15, 0, 1.25, -PI / 2), linen = K.std({ color: '#F4F1EA', roughness: 0.95 });
  K.box(2.0, 0.3, 2.1, walnut, 0, 0.05, 0, { parent: bed }); K.box(1.96, 0.28, 2.06, linen, 0, 0.35, 0, { parent: bed, r: 0.06 });
  K.box(2.15, 1.25, 0.1, K.std({ color: '#3A3A4A', roughness: 0.95 }), 0, 0, -1.07, { parent: bed, r: 0.03 });
  for (const s of [-1, 1]) { K.box(0.62, 0.16, 0.38, linen, s * 0.48, 0.62, -0.78, { parent: bed, r: 0.07 }); K.box(0.6, 0.14, 0.34, linen, s * 0.46, 0.72, -0.72, { parent: bed, r: 0.06 }); }
  const throwM = K.std({ color: '#6E5A4A', roughness: 0.95 }); const t = K.box(2.0, 0.05, 0.6, throwM, 0, 0.62, 0.62, { parent: bed, r: 0.02 }); if (mussed) { t.rotation.y = 0.35; t.position.x = 0.2; const cov = K.box(1.4, 0.12, 1.2, linen, -0.2, 0.6, 0.1, { parent: bed, r: 0.05 }); cov.rotation.y = -0.2; }
  K.blob(w / 2 - 1.15, 1.25, 2.6, 2.6, 0.5);
  const ns = K.grp(w / 2 - 0.3, 0, -0.1, -PI / 2); K.box(0.5, 0.58, 0.42, walnut, 0, 0, 0, { parent: ns }); K.box(0.52, 0.025, 0.44, K.std({ color: '#2A1A10', roughness: 0.25 }), 0, 0.58, 0, { parent: ns });
  { K.cyl(0.07, 0.09, 0.32, K.std({ color: '#C9B48A', roughness: 0.4 }), 0.12, 0.6, -0.06, { parent: ns, seg: 16 }); K.cyl(0.13, 0.17, 0.2, K.std({ color: '#F2E8D4', emissive: '#FFD9A0', emissiveIntensity: ph.mood === 'night' ? 1.0 : 0.3, roughness: 0.9, side: THREE.DoubleSide }), 0.12, 0.92, -0.06, { parent: ns, seg: 18 }); K.bulb(0.12, 0.98, -0.06, 0.03, '#FFD49A', ph.mood === 'night' ? 6 : 3, ns); }
  { const T = K.grp(-0.12, 0.605, -0.08, 0.3, ns); K.box(0.16, 0.05, 0.12, K.std({ color: '#1E1E20', roughness: 0.5 }), 0, 0, 0, { parent: T, r: 0.01 }); K.box(0.18, 0.04, 0.05, K.std({ color: '#1E1E20', roughness: 0.5 }), 0, 0.05, -0.02, { parent: T, r: 0.015 }); K.box(0.03, 0.01, 0.02, K.std({ color: '#FFFFFF', emissive: '#FF4A3A', emissiveIntensity: def.ringing ? 3 : 0.3 }), 0.05, 0.051, 0.04, { parent: T, shadow: false }); }
  if (water) K.cyl(0.033, 0.028, 0.11, K.std({ color: '#DDEEF6', roughness: 0.02, transparent: true, opacity: 0.45 }), -0.1, 0.605, 0.12, { parent: ns, seg: 18 });
  if (note) { const p = K.plane(0.1, 0.14, K.std({ map: sign(K, ['THE CLIFT', { t: 'Hydrate. D.', font: 'italic 56px Georgia', fg: '#1E2A4A' }], { w: 256, h: 360, bg: '#F4F0E4', fg: '#7A6A4A', font: '600 30px Georgia, serif' }), roughness: 0.9 }), 0.1, 0.607, 0.12, { parent: ns, rx: -PI / 2 }); p.rotation.z = -0.2; }
  // the suitcase on its rack by the door: shut, or open with his clothes
  { const S = K.grp(-w / 2 + 0.45, 0, 1.85, PI / 2), rack = M.brass; for (const s of [-1, 1]) { K.box(0.03, 0.5, 0.03, rack, s * 0.32, 0, -0.22, { parent: S }); K.box(0.03, 0.5, 0.03, rack, s * 0.32, 0, 0.22, { parent: S }); }
    for (const z of [-0.18, 0, 0.18]) K.box(0.66, 0.012, 0.04, K.std({ color: '#2A1A10', roughness: 0.8 }), 0, 0.5, z, { parent: S });
    const shell = K.std({ color: '#2B3A4A', roughness: 0.35, metalness: 0.2 });
    if (!open) K.box(0.7, 0.26, 0.46, shell, 0, 0.51, 0, { parent: S, r: 0.03 });
    else { K.box(0.7, 0.12, 0.46, shell, 0, 0.51, 0, { parent: S, r: 0.03 }); const lid = K.grp(0, 0.63, -0.23, 0, S); lid.rotation.x = -1.9; K.box(0.7, 0.12, 0.46, shell, 0, 0, 0.23, { parent: lid, r: 0.03 });
      const r = K.rng(347), cl = []; for (let i = 0; i < 7; i++) cl.push([(r() - 0.5) * 0.5, 0.6 + i * 0.012, (r() - 0.5) * 0.3, 0.28, 0.025, 0.2, r() * 0.6, ['#E8E2D4', '#2A3A5A', '#7A1F1F', '#3A3A3A', '#C9B48A'][i % 5]]); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.95 }), cl, { parent: S }); } }
  // the door (+z, by the bathroom's), its chain (hanging, or across: Night Five), the sign on its handle; a print over the bed
  const dx = 1.2, door = K.door(dx, d / 2 - 0.03, PI, K.std({ color: '#4A2E1C', roughness: 0.4 }), { w: 0.95 });
  { const G = K.grp(dx - 0.36, 1.45, d / 2 - 0.1, PI); K.box(0.05, 0.08, 0.02, M.brass, 0, 0, 0, { parent: G }); K.box(0.05, 0.03, 0.03, M.brass, chain ? -0.22 : -0.24, 0, 0, { parent: G });
    const links = []; for (let i = 0; i < 9; i++) links.push(chain ? [-0.025 * i, 0, 0.01, 0.012, 0.007, 0.007] : [0, -0.025 * i, 0.012, 0.007, 0.012, 0.007]); many(K, new THREE.TorusGeometry(1, 0.35, 5, 8), M.brass, links, { parent: G, shadow: false }); }
  if (!sign7) { const sg = K.grp(dx - 0.33, 0.9, d / 2 - 0.1, PI); K.box(0.11, 0.24, 0.004, K.std({ map: sign(K, ['DO NOT', 'DISTURB'], { w: 256, h: 512, bg: '#5A1E24', fg: '#F2E6C9', font: '700 64px Georgia, serif' }), roughness: 0.6 }), 0, 0, 0, { parent: sg, shadow: false }); }
  void door;
  K.frame(painting(1412, ['#2E3A4A', '#C9A45A', '#E8E2D4', '#6E5A4A']), 1.2, 0.8, w / 2 - 0.03, 1.85, 1.25, -PI / 2, M.brass);
  K.rug(2.4, 1.7, -0.4, 0.4, '#5A4A3A', '#C9B48A', 349);
  K.clock(-w / 2 + 0.01, 2.2, -1.6, PI / 2);
  const nt = ph.mood === 'night';
  return out(ph, {
    light: { sun: { from: [2.5, 6, -12], to: [0, 0, 0.6], ext: 6 }, windowK: 0.9,
      points: [{ at: [w / 2 - 0.42, 1.25, -0.1], k: nt ? 1.6 : 0.6, color: '#FFD49A', dist: 4 }, { at: [-2.35, 1.4, -2.75], k: nt ? 1.4 : 0.5, color: '#FFD49A', dist: 4 }, { at: [w / 2 - 0.5, 1.1, -1.6], k: nt ? 1.0 : 0.4, color: '#FFE2B0', dist: 3 },
        { at: [0, h - 0.2, 1.8], k: nt ? 0.7 : 0.5, color: '#FFE8C8', dist: 5 }].concat(tvOn ? [{ at: [-w / 2 + 0.9, 1.2, cz], k: 1.4, color: '#8AB0FF', dist: 4 }] : []).concat(lapOpen ? [{ at: [w / 2 - 0.6, 0.95, -1.6], k: 0.35, color: '#9AC0FF', dist: 2 }] : []) },
    key: nt ? 1.3 : 1.5,
    marks: { desk: [w / 2 - 0.42, 0.8, -1.6], laptop: [w / 2 - 0.45, 0.9, -1.55], window: [0.2, 1.5, -d / 2], tv: [-w / 2 + 0.3, 1.2, cz], console: [-w / 2 + 0.32, 0.9, cz - 0.75], bed: [w / 2 - 1.15, 0.6, 1.25], nightstand: [w / 2 - 0.3, 0.6, -0.1],
      door: [dx, 1.2, d / 2], floor: [w / 2 - 1.2, 0, 2.5], suitcase: [-w / 2 + 0.45, 0.6, 1.85], chair: [-1.7, 0.45, -2.3] },
    shots: { wide: { pos: [-1.9, 1.62, 2.75], look: [0.9, 1.05, -1.6], fov: 58 }, phone: { pos: [-0.9, 1.45, 2.2], look: [1.2, 0.62, -1.6], fov: 74 }, window: { pos: [1.4, 1.5, 0.8], look: [0.0, 1.5, -d / 2], fov: 55 }, console: { pos: [-0.9, 1.1, 0.9], look: [-w / 2 + 0.4, 0.85, -0.6], fov: 45 } },
  });
}
// Room 1412 on the purchased "Modern Hotel Room" (Next Level 3D; assets/places/hotel-week/CREDITS.md): its bedroom and
// hall, turned a quarter so its window wall (-x in the source) is at -z as the built room's is, and set over so the story's
// standing place ([0, 1.2]) falls on the open floor between the television wall and the foot of the bed. The source's
// (x, z) is (1.0 - z, x + 0.6) here. The window: the floor-to-ceiling glass at z -2.05, the city behind it by the clock
// (timeWindow's layers; its own frame hidden, the model has one). The bed's headboard on the right wall (x 3.1), the
// nightstands either side of it, the television on its wall panel at the left (x -0.83) with a ledge under it (y 0.75),
// the desk in the corner by the window, the wardrobe on the back wall (z 2.5), the hall to the door (z 5.05). The story's
// own things (the console and its drive, the controller, the suitcase, the signs, the chain, the phone, the note, the
// glass, the photograph, the clock, the reservation card) are built here, as the built room's, on the model's furniture.
// (purchased: in no public repository, private-files.js serves it from the world's origin; not there, the plain shell below)
const ROOM_URL = (phone) => { const rel = `places/hotel-week/room-1412${phone ? '-phone' : ''}.glb`; return privateUrl(rel, new URL(`../../assets/${rel}`, import.meta.url).href); };
// (phones draw the phone copy: the rule of the people's and the cars' phone copies; ?bodies= or ?cars= forces either)
function phoneRoom(g = globalThis) {
  const q = g.location?.search || '', f = /[?&]cars=(phone|full)\b/.exec(q) || /[?&]bodies=(phone|full)\b/.exec(q);
  if (f) return f[1] === 'phone';
  const mm = (x) => { try { return !!g.matchMedia?.(x).matches; } catch { return false; } };
  const short = Math.min(g.screen?.width || Infinity, g.screen?.height || Infinity);
  if (!(mm('(pointer: coarse)') && (short <= 500 || !mm('(any-pointer: fine)')))) return false;
  const tier = g.window?.NYC?.quality?.tier;
  return tier == null || tier === 'phone' || tier === 'low';
}
const useBought = (def) => def.built !== true && !/[?&]room1412=built\b/.test(globalThis.location?.search || '');
// (fetched ahead by a world that has Room 1412 in it: runner.js, at the world's start)
export const preloadRoom1412 = () => loadGLB(ROOM_URL(phoneRoom())).catch(() => null);
const CONSOLE_Z = -0.04;
function room1412Bought(K, def, { ph, n, chain, water, note, usb, ultra, tvOn, open, sign7, lapOpen, mussed }) {
  const M = K.mat, nt = ph.mood === 'night';
  // (the inside, for a lens kept in it: the bedroom and the hall to the door)
  K.box3 = { x: [-0.66, 3.05], y: [0.1, 2.7], z: [-1.85, 4.85] };
  const R = K.grp(1.0, 0, 0.6, -PI / 2);
  K.pending.push(loadGLB(ROOM_URL(phoneRoom())).then((g) => {
    const sc = g.scene.clone(true);
    sc.traverse((o) => {
      if (o.name === 'SM_Laptop' && !lapOpen) o.visible = false;
      if (!o.isMesh) return;
      o.userData.keep = true; o.receiveShadow = true; o.castShadow = !/Curtain|Window|Point_lamp|Picture|Mirror|Room/i.test(o.name + (o.parent?.name || ''));
      for (const m of [].concat(o.material)) {
        if (!m || m.userData.hw1412) continue; m.userData.hw1412 = true;
        const nm = m.name || '';
        // (the glass nearly clear, so the city reads through it; the sheers thin)
        // (the window's glass left out: a lamp's highlight on it read as a white blot over the city at night)
        if (/Window_Glass/.test(nm)) { m.visible = false; }
        // (at night thinner and darker: lit from the room, their folds were pale vertical streaks over the skyline, the
        // quality loop's 14)
        // (q2: by day a little thinner too, 0.42 to 0.3: the morning city reads through them, 03)
        if (/Curtains_transparent/.test(nm)) { m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, nt ? 0.14 : 0.22); m.depthWrite = false; if (nt) m.color?.multiplyScalar?.(0.5); }
        // (the lamps and the ceiling's cove lit by the hour: bright at night, a glow by day)
        // (the ceiling's downlights dimmer than the lamps: at night a downlight's disc bloomed into a white blot over the
        // window shot)
        if (/glow|Glowing/i.test(nm)) { m.emissive?.set?.('#FFD9A8'); m.emissiveIntensity = /Point_lamp|Ceiling/i.test(nm) ? (nt ? 0.08 : 0.06) : (nt ? 0.75 : 0.12); } // (round 2: at night the ceiling's cove and downlights near off (a pale ceiling over the night sky, 14), the bedside lamp's shade under clipping; by day all of them down, the window keys the room)
        // (r57, the owner's 63.webp and s5-02: the bought room's prints showed as blank white cards in their frames: each
        // print given a painting of its own (the set's painting(): an abstract in the room's palette), matte under glass)
        if (/^M_Picture(_2)?$/.test(nm)) { const t = new THREE.CanvasTexture(painting(nm === 'M_Picture' ? 14121 : 14122, nm === 'M_Picture' ? ['#2E3A4A', '#C9A45A', '#E8E2D4', '#6E5A4A'] : ['#3A5A6E', '#C9B48A', '#E8E2D4', '#8C3B2E'])); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; m.map = t; m.color?.set?.('#FFFFFF'); m.roughness = 0.7; m.metalness = 0; }
        // (and the mirror over the desk: chrome-white at roughness 0.1, it gave back only the room's bright surroundings and
        // read as a blank white card in its frame (63.webp): silvered glass, darker, a little soft, so the room shows in it)
        if (nm === 'M_Mirror') { m.color?.set?.('#6A7078'); m.metalness = 1; m.roughness = 0.16; m.envMapIntensity = 0.55; }
        // (the bedding cloth, not satin: the export's shine read as a quilted silver duvet)
        if (/^M_(Bed|Pillows)/.test(nm) && !/drawer|Lamp/i.test(nm)) { m.roughness = Math.max(m.roughness ?? 0.8, 0.88); m.metalness = 0; }
        // (the screen dark, or lit on the last night)
        // (q1: matte and dark, the menu's glow over it (below): glossy, it had mirrored the bright window as a beige panel)
        if (/TV_Display/.test(nm)) { m.color?.set?.('#060708'); m.emissive?.set?.('#000000'); m.emissiveIntensity = 0; m.roughness = 0.55; m.metalness = 0; m.envMapIntensity = 0.15; }
        m.needsUpdate = true;
      }
      // (q3: as a video call's office by day, its lamps and the cove off, the window behind the lens lights it: this copy's
      // own materials, the model's are shared with the room's other sets)
      if (def.office && !nt) o.material = Array.isArray(o.material) ? o.material.map((m) => (/glow|Glowing/i.test(m?.name || '') ? Object.assign(m.clone(), { emissiveIntensity: 0 }) : m)) : /glow|Glowing/i.test(o.material?.name || '') ? Object.assign(o.material.clone(), { emissiveIntensity: 0 }) : o.material;
    });
    R.add(sc);
  }).catch((e) => {
    // (no model: a plain shell, so the room's things do not float)
    console.warn('[storyrun] room 1412 model', e && e.message);
    K.room({ w: 3.8, d: 7.0, h: 2.75, floor: K.std({ color: '#6A5A48', roughness: 0.8 }), wall: K.std({ color: '#E6DCC8', roughness: 0.9 }), holes: [{ wall: 'back', x: -0.04, y: 0.05, w: 2.8, h: 2.6 }], panels: false });
  }));
  // the city through the glass, by the clock: one outlook from 495 Geary's fourteenth floor at every hour (outlook.js:
  // the same roofs, blocks and towers by day and by night, the bridge behind the towers; q1: the day and the night had
  // been two different painted cities). The window's daylight from K.window, its frame hidden (the model has one)
  const fr = K.window({ x: 1.145, z: -2.2, y: 0.05, w: 2.8, h: 2.62, city: false, mullions: 0, sill: false });
  if (fr) fr.visible = false;
  outlook1412(K, ph, { x: 1.145, z: -2.2, y: 0.05, w: 2.8, h: 2.62 });
  // the console standing on the television's ledge, its back (and the drive in it) to the room; the controller
  // (q1: on the ledge just right of the screen, where the room's lens takes it in; logo-free: a black core between two
  // white wings that flare at the top, its light strip lit blue along the front; the drive in its back port, the room's side)
  { const C = K.grp(-0.79, 0.752, CONSOLE_Z, PI), white = K.std({ color: '#F2F3F5', roughness: 0.3 }), dark = K.std({ color: '#141518', roughness: 0.35, metalness: 0.2 });
    K.box(0.06, 0.39, 0.25, dark, 0, 0, 0, { parent: C, r: 0.01 });
    for (const sx of [-1, 1]) { const wg = K.box(0.024, 0.4, 0.27, white, sx * 0.04, 0, 0, { parent: C, r: 0.01 }); wg.rotation.z = sx * 0.03; const fl = K.box(0.02, 0.1, 0.27, white, sx * 0.05, 0.32, 0, { parent: C, r: 0.008 }); fl.rotation.z = sx * 0.18; }
    K.box(0.11, 0.008, 0.14, dark, 0, -0.008, 0, { parent: C, shadow: false });
    { const glow = K.std({ color: '#FFFFFF', emissive: '#7AB4FF', emissiveIntensity: tvOn ? 2.4 : 1.4 }); K.box(0.064, 0.33, 0.006, glow, 0, 0.03, 0.128, { parent: C, shadow: false }); K.box(0.004, 0.36, 0.2, glow, -0.031, 0.02, 0, { parent: C, shadow: false }); }
    if (usb) { K.box(0.018, 0.012, 0.045, K.std({ color: '#C22A2A', roughness: 0.4 }), 0.02, 0.07, -0.155, { parent: C }); K.box(0.012, 0.006, 0.012, M.steel, 0.02, 0.073, -0.13, { parent: C, shadow: false }); } }
  const pad = (x, y, z, ry) => { const G = K.grp(x, y, z, ry), m = K.std({ color: '#ECEEF0', roughness: 0.4 }); K.box(0.16, 0.035, 0.07, m, 0, 0, 0, { parent: G, r: 0.015 }); for (const s of [-1, 1]) K.box(0.05, 0.04, 0.06, m, s * 0.065, -0.005, 0.03, { parent: G, r: 0.02 }); K.box(0.02, 0.01, 0.02, K.std({ color: '#1A1C20' }), -0.04, 0.035, 0, { parent: G, shadow: false }); K.box(0.02, 0.01, 0.02, K.std({ color: '#1A1C20' }), 0.04, 0.035, 0, { parent: G, shadow: false }); return G; };
  if (n === 7 || def.controller === 'bed') pad(1.25, 0.6, 1.1, 0.4); else pad(-0.785, 0.756, -0.32, PI / 2 + 0.2);
  // (the television: its home menu's glow, dim (a dark field, a row of plain tiles, the clock): the launch's game never on
  // it; brighter on the last night)
  if (def.tv === 'news' && !def.newsHead) { const t = newsT(K, newsScreen()); K.plane(1.1, 0.62, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 1.1, roughness: 0.4 }), -0.82, 1.25, 0.63, { ry: PI / 2 }); }
  else { const [c, x] = cv(512, 288), g = x.createLinearGradient(0, 0, 512, 288); g.addColorStop(0, '#0A1228'); g.addColorStop(0.6, '#142A52'); g.addColorStop(1, '#0A1430'); x.fillStyle = g; x.fillRect(0, 0, 512, 288);
    for (let i = 0; i < 6; i++) { x.fillStyle = i === 0 ? 'rgba(200,220,255,0.55)' : 'rgba(120,150,210,0.28)'; x.fillRect(32 + i * 76, 150, i === 0 ? 92 : 64, i === 0 ? 92 : 64); }
    x.fillStyle = 'rgba(230,238,255,0.8)'; x.font = '600 18px Arial'; x.textAlign = 'right'; x.fillText(def.time || '', 488, 34);
    // (hwsr places-2, S4-P6: def.tv 'news': Mission 09's breaking news on the screen, bright enough to light his face)
    const news = def.tv === 'news', t = news ? newsT(K, newsTex(def.newsHead || 'HOTEL GUY LINKED TO ROBBERIES')) : K.tex(c); K.plane(1.1, 0.62, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: news ? 1.2 : tvOn ? 1.0 : 0.45, roughness: 0.4 }), -0.82, 1.25, 0.63, { ry: PI / 2 }); }
  // the desk by the window: the hotel's reservation card, the laptop (the room's own, open; shut on nights 5 and 6), the
  // photograph some nights
  K.box(0.24, 0.012, 0.31, K.std({ map: sign(K, ['THE CLIFT', { t: 'Room 1412 · seven nights', font: 'italic 40px Georgia' }], { w: 512, h: 640, bg: '#2E4A3E', fg: '#E8D8A8', font: '600 56px Georgia, serif' }), roughness: 0.7 }), -0.5, 0.702, -0.78, { ry: 0.25 });
  if (!lapOpen) { const L = K.grp(-0.58, 0.702, -1.08, 0.24); K.box(0.34, 0.018, 0.24, M.steel, 0, 0, 0, { parent: L, r: 0.006 }); K.box(0.34, 0.01, 0.24, M.steel, 0, 0.018, 0, { parent: L, r: 0.004 }); }
  if (ultra === 'desk') { const p = K.plane(0.1, 0.075, K.std({ map: K.tex(ultrasound()), roughness: 0.6 }), -0.45, 0.703, -1.38, { rx: -PI / 2 }); p.rotation.z = 0.3; }
  if (ultra === 'tv') { const p = K.plane(0.1, 0.075, K.std({ map: K.tex(ultrasound()), roughness: 0.6 }), -0.78, 0.757, 0.2, { rx: -PI / 2 }); p.rotation.z = 1.2; }
  // the nightstand by the window (its lamp the model's): the room's telephone, the glass, the note
  { const T = K.grp(2.72, 0.562, -0.97, PI / 2 + 0.3); K.box(0.16, 0.05, 0.12, K.std({ color: '#1E1E20', roughness: 0.5 }), 0, 0, 0, { parent: T, r: 0.01 }); K.box(0.18, 0.04, 0.05, K.std({ color: '#1E1E20', roughness: 0.5 }), 0, 0.05, -0.02, { parent: T, r: 0.015 }); K.box(0.03, 0.01, 0.02, K.std({ color: '#FFFFFF', emissive: '#FF4A3A', emissiveIntensity: def.ringing ? 3 : 0.3 }), 0.05, 0.051, 0.04, { parent: T, shadow: false }); }
  if (water) K.cyl(0.033, 0.028, 0.11, K.std({ color: '#DDEEF6', roughness: 0.02, transparent: true, opacity: 0.45 }), 2.7, 0.562, -0.66, { seg: 18 });
  if (note) { const p = K.plane(0.1, 0.14, K.std({ map: sign(K, ['THE CLIFT', { t: 'Hydrate. D.', font: 'italic 56px Georgia', fg: '#1E2A4A' }], { w: 256, h: 360, bg: '#F4F0E4', fg: '#7A6A4A', font: '600 30px Georgia, serif' }), roughness: 0.9 }), 2.68, 0.564, -0.78, { rx: -PI / 2 }); p.rotation.z = -1.4; }
  // (the covers pulled back, nights 4 and 5)
  if (mussed) { const cov = K.box(1.3, 0.1, 1.0, K.std({ color: '#F4F1EA', roughness: 0.95 }), 1.45, 0.5, 0.35, { r: 0.05 }); cov.rotation.y = -0.25; }
  // the suitcase on its rack by the window: shut, or open with his clothes
  { const S = K.grp(2.25, 0, -1.42, 0), rack = M.brass; if (open) { for (const s of [-1, 1]) { K.box(0.03, 0.5, 0.03, rack, s * 0.32, 0, -0.22, { parent: S }); K.box(0.03, 0.5, 0.03, rack, s * 0.32, 0, 0.22, { parent: S }); }
    for (const z of [-0.18, 0, 0.18]) K.box(0.66, 0.012, 0.04, K.std({ color: '#2A1A10', roughness: 0.8 }), 0, 0.5, z, { parent: S }); }
    const shell = K.std({ color: '#2B3A4A', roughness: 0.35, metalness: 0.2 });
    // (shut: stood on its wheels beside the rack, the handle up; open: on the rack, the lid back, his clothes in it)
    if (!open) { const U = K.grp(0.0, 0, 0.02, 0.35, S); K.box(0.44, 0.62, 0.25, shell, 0, 0.06, 0, { parent: U, r: 0.04 });
      for (let i = -2; i <= 2; i++) K.box(0.012, 0.56, 0.006, shell, i * 0.075, 0.09, 0.127, { parent: U, shadow: false });
      K.box(0.45, 0.012, 0.26, K.std({ color: '#1A1E24', roughness: 0.5 }), 0, 0.37, 0, { parent: U, shadow: false });
      for (const sx of [-0.12, 0.12]) K.box(0.016, 0.34, 0.016, M.steel, sx, 0.68, -0.09, { parent: U });
      K.box(0.27, 0.025, 0.035, K.std({ color: '#141414', roughness: 0.6 }), 0, 1.02, -0.09, { parent: U, r: 0.008 });
      for (const sx of [-0.17, 0.17]) for (const sz of [-0.09, 0.09]) at(K.cyl(0.025, 0.025, 0.02, K.std({ color: '#141414', roughness: 0.7 }), sx, 0.03, sz, { parent: U, rz: PI / 2, seg: 10 }), 0.03); }
    else { K.box(0.7, 0.12, 0.46, shell, 0, 0.51, 0, { parent: S, r: 0.03 }); const lid = K.grp(0, 0.63, -0.23, 0, S); lid.rotation.x = -1.9; K.box(0.7, 0.12, 0.46, shell, 0, 0, 0.23, { parent: lid, r: 0.03 });
      const r = K.rng(347), cl = []; for (let i = 0; i < 7; i++) cl.push([(r() - 0.5) * 0.5, 0.6 + i * 0.012, (r() - 0.5) * 0.3, 0.28, 0.025, 0.2, r() * 0.6, ['#E8E2D4', '#2A3A5A', '#7A1F1F', '#3A3A3A', '#C9B48A'][i % 5]]); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.95 }), cl, { parent: S }); }
    K.blob(2.25, -1.42, 0.9, 0.6, 0.4); }
  // the door at the end of the hall (the model's): its chain (hanging, or across: Night Five), the sign on its handle
  { const G = K.grp(0.02, 1.45, 4.99, PI); K.box(0.05, 0.08, 0.02, M.brass, 0, 0, 0, { parent: G }); K.box(0.05, 0.03, 0.03, M.brass, chain ? -0.22 : -0.24, 0, 0, { parent: G });
    const links = []; for (let i = 0; i < 9; i++) links.push(chain ? [-0.025 * i, 0, 0.01, 0.012, 0.007, 0.007] : [0, -0.025 * i, 0.012, 0.007, 0.012, 0.007]); many(K, new THREE.TorusGeometry(1, 0.35, 5, 8), M.brass, links, { parent: G, shadow: false }); }
  if (!sign7) { const sg = K.grp(0.12, 0.88, 4.98, PI); K.box(0.11, 0.24, 0.004, K.std({ map: sign(K, ['DO NOT', 'DISTURB'], { w: 256, h: 512, bg: '#5A1E24', fg: '#F2E6C9', font: '700 64px Georgia, serif' }), roughness: 0.6 }), 0, 0, 0, { parent: sg, shadow: false }); }
  // (his phone face up on the bed, lit: the countdown's place in the room)
  // (q1: a black handset, its glass lit with the countdown: LAUNCH IN and the hours left at this hour of this day (the
  // clock starts at 160:00:00 at 08:00 on Day One); it had been a flat blue slab)
  { const P = K.grp(1.12, 0.6, 0.95, 0.5); P.name = 'hw-bed-phone'; K.box(0.075, 0.009, 0.155, K.std({ color: '#0B0B0D', roughness: 0.25, metalness: 0.35 }), 0, 0, 0, { parent: P, r: 0.004 });
    const [c, x] = cv(128, 256), hh = (() => { const m = /^(\d{1,2}):(\d{2})/.exec(String(def.time || '')); if (!m) return null; const el = ((Number(def.day) || 1) - 1) * 24 + (+m[1] + +m[2] / 60) - 8; return Math.max(0, 160 - el); })();
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#05070C'); g.addColorStop(1, '#0E1424'); x.fillStyle = g; x.fillRect(0, 0, 128, 256);
    x.fillStyle = '#8A96AE'; x.font = '600 11px Arial'; x.textAlign = 'center'; x.fillText('LAUNCH IN', 64, 104);
    x.fillStyle = '#F2F4F8'; x.font = '700 22px monospace'; x.fillText(hh == null ? '160:00:00' : `${Math.floor(hh)}:${String(Math.floor((hh % 1) * 60)).padStart(2, '0')}:00`, 64, 132);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(44, 244, 40, 3);
    const t = K.tex(c); K.plane(0.067, 0.145, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: nt ? 1.0 : 0.8, roughness: 0.15 }), 0, 0.0095, 0, { parent: P, rx: -PI / 2 }); }
  return out(ph, {
    // (the ceiling's lights kept 2 m off the window wall; the window shot looks at him, not at the glass: the people's key
    // follows the shot's look, and aimed at the window it laid a round pool of light on the sheers)
    // (round 2, the critics: by day the window lit nothing in the room (a blown ceiling, a stray glow on the left wall);
    // at night a pale ceiling brighter than the sky. By day the sun lower through the glass, a patch on the floor, the
    // window's daylight up and the room's lamps off; at night almost no fill: the bedside lamp's pool and the city's
    // spill through the glass)
    // (round 3, 14: at night the window's frame and the ceiling had read cream as if by day, and the bedside lamp laid a
    // hot spot on the right curtain brighter than the city: the room's fill and the window's spill down, the lamp's pool
    // smaller and dimmer, so the skyline is the brightest thing in the frame and the mullions read dark against it)
    light: { sun: { from: [1.3, nt ? 6 : 3.6, -12], to: [1.0, 0, 0.9], ext: 6, kScale: nt ? 1 : 0.95 }, windowK: nt ? 0.5 : 0.8, hemiScale: nt ? 0.16 : 0.75, // (round 3, 03: by day the window's area light and the sun patch a little down: they lit a white sheen on the inside of his black trousers that bloomed, "a glow with no source")
      points: [{ at: [2.85, 1.0, -0.86], k: nt ? 0.3 : 0.12, color: '#FFD49A', dist: nt ? 1.8 : 3.2 }, { at: [2.86, 1.0, 1.94], k: nt ? 0.5 : 0.1, color: '#FFD49A', dist: 3 },
        { at: [0.3, 2.45, 0.6], k: nt ? 0.1 : 0.12, color: '#FFE8C8', dist: 4.5 }, { at: [1.6, 2.5, 1.5], k: nt ? 0.08 : 0.15, color: '#FFE8C8', dist: 5 }]
        .concat(tvOn ? [{ at: [-0.3, 1.2, 0.63], k: 1.4, color: '#8AB0FF', dist: 4 }] : []).concat(lapOpen ? [{ at: [-0.42, 0.95, -1.06], k: 0.35, color: '#9AC0FF', dist: 2 }] : []) },
    key: nt ? 0.3 : 1.5,
    // (round 3, 03: a white bloom on Jake's hand and thigh with no source: the skin's and the sheets' highlights under the
    // key and the window crossed the street's threshold. The room's own, over them; the window and the lamps still bloom)
    grade: { bloomThreshold: nt ? 1.35 : 4.5 },
    // (round 3, 04: by day backlit by the window and lit flat from the front: the key swung round to the side, the fill
    // under half, the rim (the window's edge on his hair and shoulders) up. At night the set's rim spot (it stands between
    // him and the glass) lit the window's frame cream and the key pooled on the right curtain (14): both down, his edge
    // against the skyline the people's own rim (charlight.js, the people only))
    keyYaw: nt ? 0.75 : 1.05, fill: nt ? 0.55 : 0.42, rim: nt ? 0.15 : 1.5, ...(nt ? { keyAngle: 0.26 } : {}),
      marks: { desk: [-0.58, 0.8, -1.1], laptop: [-0.59, 0.9, -1.06], window: [1.15, 1.5, -1.95], tv: [-0.83, 1.25, 0.63], console: [-0.8, 0.95, CONSOLE_Z], bed: [1.94, 0.6, 0.58], nightstand: [2.8, 0.6, -0.88],
        door: [-0.17, 1.2, 5.0], floor: [0.0, 0, 1.6], suitcase: [2.25, 0.6, -1.42], chair: [-0.06, 0.45, -1.19] },
      shots: { wide: { pos: [0.15, 1.65, 2.4], look: [1.1, 0.95, -1.4], fov: 64 }, phone: { pos: [0.1, 1.55, 2.4], look: [1.2, 0.7, -1.2], fov: 78 }, window: { pos: [2.05, 1.4, -0.2], look: [1.3, 1.72, -2.2], fov: 54 }, windowPhone: { pos: [2.05, 1.4, -0.2], look: [1.04, 1.37, -1.69], fov: 42 }, // (round 3, 14 phone: from the computer's lens, its place and height, turned onto him: his head on the upper third inside the frame, it had been cut by the left edge with the skyline taking the frame)
        // (round 2, 14: a centred figure from behind, his head on the skyline and the transom across his neck on a phone;
        // now three-quarters from behind on his right, low, his cheek and glasses' arm read, his head against the night
        // sky between the towers on the left third (the phone: its own lens, his head on the upper third))
        console: { pos: [0.05, 1.12, 1.05], look: [-0.8, 0.9, CONSOLE_Z], fov: 45 } },
  });
}
// Room 1412 as a video call's office (vcall.js: 'office-room1412'; q1: Jake's tile had been the walnut study): the
// purchased room by the morning's light, turned and set over so that he sits on the office's mark (x 0, z 0, facing +z,
// the webcam over the laptop in front of him) facing the window, the room behind him (the bed, the wall of panels, the
// hall). Its lights, marks, the window's daylight and the inside box turned with it
// (hwsr places-3: M13.morning, Day 7 08:00, the anchor on the television (def.tv 'news'): an invented morning news picture, a
// studio anchor's silhouette at the desk, a lower third, an invented channel bug; no real station, never the game)
// (the morning's news (Mission 13, the room's other mornings): the same broadcast as the night's, its own headline
// (hwfix3: the dark field with a silhouette and blank tiles replaced))
function newsScreen() {
  return newsTex('SECURITY CONTRACTOR, TASK FORCE UNDER INVESTIGATION', { line: 'CITY HALL HEARING TODAY  ·  RAIN CLEARING BY NOON', clock: '8:00', inset: 'STORE CAMERA', ticker: 'BAY AREA MORNING  ·  CITY HALL HEARING TODAY  ·  RAIN CLEARING  ·  ' });
}
const SEAT1412 = [0.95, -0.85];
// (q3, 02: the room turned a little off the straight-back view (PI less YAW1412), so his webcam takes in the teal headboard
// and the slat wall behind him, not the side wall's grey and the hall's white door alone (loop2-02-video-call-phone: the
// phone's wider tile read as another room); by the morning's window behind the lens: its light filling the room as a
// real webcam's picture has it, the lamps off (they had lit it like dusk, a lamp's bulb a hot dot))
const YAW1412 = 0.42;
function room1412Office(K, def) {
  const d2 = { night: 0, ...def, time: def.time || (def.light === 'night' ? '23:30' : def.light === 'golden' ? '17:30' : '08:10'), day: def.day || 1, room: 'room-1412', office: true };
  delete d2.people;
  const rects0 = K.rects.length, before = new Set(K.group.children);
  const R = room1412(K, d2);
  const ang = PI - YAW1412, ca = Math.cos(ang), sa = Math.sin(ang);
  // (a room point a: its place in the office, with the seat at the origin: the room turned by ang about the seat)
  const rot = (x, z) => [x * ca + z * sa, -x * sa + z * ca];
  const tf = (a) => { if (!(Array.isArray(a) && a.length >= 3)) return a; const [x, z] = rot(a[0] - SEAT1412[0], a[2] - SEAT1412[1]); return [x, a[1], z]; };
  const P = new THREE.Group(); { const [px, pz] = rot(-SEAT1412[0], -SEAT1412[1]); P.position.set(px, 0, pz); } P.rotation.y = ang; K.group.add(P);
  for (const o of K.group.children.slice()) if (!before.has(o) && o !== P) P.add(o);
  for (let i = rects0; i < K.rects.length; i++) { const r = K.rects[i]; r.at = tf(r.at); r.to = tf(r.to); }
  if (K.box3) { const xs = [], zs = []; for (const x of K.box3.x) for (const z of K.box3.z) { const q = tf([x, 0, z]); xs.push(q[0]); zs.push(q[2]); } K.box3 = { x: [Math.min(...xs), Math.max(...xs)], y: K.box3.y, z: [Math.min(...zs), Math.max(...zs)] }; }
  const L = R.light || {}, sun = L.sun ? { ...L.sun, from: tf(L.sun.from), to: tf(L.sun.to) } : L.sun, day = !(d2.light === 'night' || /^(2[0-3]|[0-4]):/.test(String(d2.time)));
  // (a small table and his laptop under the lens, the webcam's foreground; the screen's light on his face)
  K.officeChair(0, -0.12, 0, K.std({ color: '#6A4A32', roughness: 0.55 })); K.blob(0, -0.1, 0.9, 0.9, 0.35);
  K.box(1.1, 0.04, 0.6, K.std({ color: '#7A5234', roughness: 0.45 }), 0, 0.72, 0.62, { r: 0.006 }); K.cyl(0.03, 0.05, 0.72, K.mat.steel, 0, 0, 0.62);
  K.box(0.34, 0.018, 0.24, K.mat.steel, 0, 0.76, 0.6, { r: 0.006 });
  // (by day: the room's lamps' points off, and the window's light behind the lens filling the room: a broad soft source
  // over the laptop, neutral daylight, and the sky's fill a little whiter)
  const roomPts = (L.points || []).map((q) => ({ ...q, at: tf(q.at) })).map((q) => (day && q.color === '#FFD49A' ? { ...q, k: 0 } : q)).filter((q) => q.k > 0);
  const fillDay = day ? [{ at: [0.2, 2.1, 1.7], k: 2.6, color: '#F4F6FA', dist: 9 }, { at: [-1.4, 1.6, -0.6], k: 0.8, color: '#EEF2F8', dist: 5 }] : [];
  return { ...R, light: { ...L, sun, ...(day ? { sky: '#EEF0F2', hemi: (L.hemi ?? 0.8) * 1.25 } : {}), points: [{ at: [0, 1.25, 0.75], k: 1.0, color: '#E4ECFF', dist: 2.2 }].concat(fillDay, roomPts) },
    marks: Object.fromEntries(Object.entries(R.marks || {}).map(([k, v]) => [k, tf(v)])), shots: {}, seat: { at: [0, 0], y: 0.5 } };
}
// the ultrasound photograph: a grey fan on black, a scale down its side, a line of type
function ultrasound() {
  const [c, x] = cv(256, 192); x.fillStyle = '#0A0A0A'; x.fillRect(0, 0, 256, 192);
  const g = x.createRadialGradient(128, 20, 10, 128, 20, 170); g.addColorStop(0, 'rgba(150,150,150,0.7)'); g.addColorStop(1, 'rgba(40,40,40,0.2)');
  x.fillStyle = g; x.beginPath(); x.moveTo(128, 20); x.arc(128, 20, 165, PI * 0.25, PI * 0.75); x.closePath(); x.fill();
  x.fillStyle = 'rgba(10,10,10,0.9)'; x.beginPath(); x.ellipse(128, 110, 46, 32, 0.2, 0, 2 * PI); x.fill();
  x.strokeStyle = 'rgba(220,220,220,0.85)'; x.lineWidth = 3; x.beginPath(); x.ellipse(122, 108, 30, 20, 0.3, 0.3, 5.6); x.stroke(); x.beginPath(); x.arc(150, 98, 12, 0, 2 * PI); x.stroke();
  x.fillStyle = '#DDD'; x.font = '12px Arial'; x.fillText('12W 3D', 8, 16); for (let i = 0; i < 9; i++) x.fillRect(244, 30 + i * 16, 6, 2);
  return c;
}

/* ===================================================================== the city's rooms -- */
// produce as one draw each: broccoli (a stalk's crown of green lumps), tomatoes, peppers, avocados heaped in their bins
function produceBin(K, x, z, kind, { w = 0.7, d = 0.5, y = 0.7, ry = 0, seed = 1, n = 44, spill = 0 } = {}) {
  // (q2: a display bin as a shop builds one, not a solid brown block: four corner posts, the sides open slats with gaps
  // between them, a dark inside behind them, a false bottom high in the bin tilted toward the aisle, and the produce
  // mounded over the rim, many more of them; the 09 lens had read the bins as plain brown tapered boxes)
  const G = K.grp(x, 0, z, ry), wood = K.std({ color: '#8A6038', roughness: 0.8 }), post = K.std({ color: '#5E4028', roughness: 0.8 }), r = K.rng(seed);
  const inner = K.std({ color: '#1E1610', roughness: 1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.05, y + 0.04, 0.05, post, sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025), { parent: G });
  K.box(w - 0.08, y - 0.2, d - 0.08, inner, 0, 0.06, 0, { parent: G, shadow: false });
  // (slats: four a side, 9 cm boards with 4 cm gaps, the top one at the rim)
  for (let k = 0; k < 4; k++) { const yy = y - 0.09 - k * 0.15;
    for (const s of [-1, 1]) { K.box(w - 0.04, 0.09, 0.018, wood, 0, yy, s * (d / 2 - 0.012), { parent: G }); K.box(0.018, 0.09, d - 0.04, wood, s * (w / 2 - 0.012), yy, 0, { parent: G }); } }
  K.box(w - 0.06, 0.02, d - 0.06, K.std({ color: '#3E2E1E', roughness: 0.9 }), 0, y - 0.1, 0, { parent: G, shadow: false });
  const look = { broccoli: ['#3F7A2E', 0.06, new THREE.IcosahedronGeometry(1, 1), 0.9], tomatoes: ['#C8321E', 0.045, new THREE.SphereGeometry(1, 12, 8), 0.95], peppers: [null, 0.045, new THREE.CapsuleGeometry(1, 1.2, 4, 10), 1.1], avocados: ['#2E3A1C', 0.04, null, 1.0] }[kind];
  const list = [], pal = { peppers: ['#C8241E', '#E8B41E', '#3A8A2A', '#D8661E'], broccoli: ['#3F7A2E', '#4E8A36', '#36692A'], tomatoes: ['#C8321E', '#B82A1A', '#D84A2A'], avocados: ['#2E3A1C', '#3A4422', '#26301A'] }[kind];
  const N = Math.round(n * 2.2), R = look[1];
  // (the mound: a dome over the rim, highest at the back, every piece sitting on the ones under it)
  for (let i = 0; i < N + spill; i++) {
    const sp = i >= N;
    let px, pz, py;
    if (sp) { px = (r() - 0.5) * 1.2; pz = d / 2 + 0.1 + r() * 0.6; py = R; }
    else { px = (r() - 0.5) * (w - 0.1); pz = (r() - 0.5) * (d - 0.1); const q = 1 - Math.min(1, Math.hypot(px / (w / 2), (pz - 0.04) / (d / 2))); py = y - 0.1 + R + q * 0.2 + (0.5 - pz / d) * 0.04 + r() * 0.015; }
    list.push([px, py, pz, R, R * look[3], R, r() * PI, pal[Math.floor(r() * pal.length)], kind === 'peppers' ? PI / 2 : 0, r()]);
  }
  if (kind === 'avocados') {
    many(K, avocadoGeo(), avocadoMaterial(), list.slice(0, N).map((q) => { const v = q.slice(); v[7] = ['#FFFFFF', '#F0F4E8', '#E4E8DC', '#FFFFFF'][Math.floor(q[9] * 4)]; v[8] = (q[9] - 0.5) * 1.2; return v; }), { parent: G });
    // (q3: the ones knocked onto the floor, 08: the crate's skin on them as in 06, but at the tile's height in the bin's
    // shade the near-black Hass skin read as black bowling balls. Their own instance: the skin a ripe green-purple a little
    // lighter, a waxy shine that catches the tubes, each lying on its side at its own turn, a few nested against each other)
    if (spill) { const am = avocadoMaterial(); am.roughness = 0.4; am.envMapIntensity = 1.4; const tone = [new THREE.Color(1.9, 1.95, 1.5), new THREE.Color(1.6, 1.45, 1.4), new THREE.Color(2.1, 2.15, 1.6)];
      many(K, avocadoGeo(), am, list.slice(N).map((q, k) => { const v = q.slice(); v[7] = tone[k % 3]; v[8] = PI / 2; v[9] = (q[9] - 0.5) * 0.6; return v; }), { parent: G, shadow: true }); }
  }
  else many(K, look[2], K.std({ roughness: kind === 'broccoli' ? 0.95 : 0.35 }), list, { parent: G });
  if (kind === 'broccoli') { const st = list.map(([px, py, pz]) => [px, py - 0.06, pz, 0.018, 0.05, 0.018, 0, '#8AA860']); many(K, new THREE.CylinderGeometry(1, 1.3, 1, 6), K.std({ roughness: 0.8 }), st, { parent: G }); }
  // (a hand-lettered card on a stick)
  const card = K.box(0.18, 0.11, 0.005, K.std({ map: sign(K, [kind.toUpperCase(), { t: { broccoli: '1.99 lb', tomatoes: '2.49 lb', peppers: '3 for 4', avocados: '2 for 3' }[kind], font: '700 60px Arial' }], { w: 256, h: 160, bg: '#F6F0DC', fg: '#1E3A8C', font: '700 44px Arial' }) }), 0, y + 0.26, d / 2 - 0.02, { parent: G, shadow: false }); card.rotation.x = -0.2;
  K.cyl(0.004, 0.004, 0.2, K.std({ color: '#C8B48A', roughness: 0.8 }), 0, y + 0.08, d / 2 - 0.02, { parent: G, seg: 5, shadow: false });
  return G;
}
// (q3, 08: the floor by the counter after the shot, where the 911 call's lens looks down past Jake to it (it had been
// spotless): the candy rack's bars knocked down in a fan off the counter's edge, a box of gum on its side spilling its
// packs, a handful of coins, the receipt printer's spare roll unspooled across the tile; kept off the floor round
// Victor's head (x 1.4-1.9, z -1.5..-0.6) so nothing sits over his face. Plain colours, no brand)
function marketAftermath(K, { counterX = 2.0 } = {}) {
  const r = K.rng(4421), x0 = counterX - 0.1;
  const bars = [], cols = ['#B8241C', '#E8B41E', '#2E5A9C', '#6A3A1E', '#1E7A4A', '#E0602A', '#7A2E8C', '#F2E8D8'];
  const spot = (zLo, zHi, xLo, xHi) => [xLo + r() * (xHi - xLo), zLo + r() * (zHi - zLo)];
  for (let i = 0; i < 12; i++) { const [x, z] = i < 8 ? spot(-2.45, -1.6, x0 - 0.45, x0) : spot(-0.45, -0.15, x0 - 0.4, x0); bars.push([x, 0.007, z, 0.13, 0.014, 0.035, r() * PI, cols[i % cols.length], 0, (r() - 0.5) * 0.15]); }
  // (each bar in its wrapper: the crimped ends, a light label band with a few dark strokes of type, the foil's sheen;
  // the instance colour is the wrapper's)
  const [wc, wx] = cv(128, 32); wx.fillStyle = '#FFFFFF'; wx.fillRect(0, 0, 128, 32); wx.fillStyle = 'rgba(0,0,0,0.35)'; for (const ex of [0, 118]) for (let i = 0; i < 10; i += 2) wx.fillRect(ex + i, 0, 1, 32);
  wx.fillStyle = 'rgba(255,255,255,0.9)'; wx.fillRect(34, 6, 60, 20); wx.fillStyle = 'rgba(20,20,20,0.85)'; wx.fillRect(40, 11, 30, 5); wx.fillRect(40, 19, 44, 3); wx.fillStyle = 'rgba(255,255,255,0.35)'; wx.fillRect(0, 2, 128, 2);
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ map: K.tex(wc), roughness: 0.3, metalness: 0.25 }), bars, { shadow: true });
  // (the gum box on its side, its packs out of it)
  { const B = K.grp(x0 - 0.22, 0, -2.05, 0.7); K.box(0.16, 0.05, 0.09, K.std({ color: '#1E8AC8', roughness: 0.5 }), 0, 0, 0, { parent: B }); K.box(0.15, 0.012, 0.07, K.std({ color: '#F2F2F2', roughness: 0.6 }), 0, 0.05, 0, { parent: B, shadow: false });
    const pk = []; for (let i = 0; i < 6; i++) pk.push([0.1 + i * 0.035 + (r() - 0.5) * 0.02, 0.006, (r() - 0.5) * 0.12, 0.075, 0.012, 0.022, r() * 2, ['#3AB87A', '#E83A8A', '#3A8AE0'][i % 3]]); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.4 }), pk, { parent: B }); }
  // (coins: dimes, quarters, a few pennies)
  { const cn = []; for (let i = 0; i < 11; i++) { const [x, z] = i < 7 ? spot(-2.3, -1.65, x0 - 0.55, x0 - 0.05) : spot(-0.4, -0.1, x0 - 0.5, x0 - 0.1); const big = r() < 0.5; cn.push([x, 0.001, z, big ? 0.012 : 0.009, 0.0015, big ? 0.012 : 0.009, 0, i % 4 === 0 ? '#B87333' : '#C8C8CC']); }
    many(K, new THREE.CylinderGeometry(1, 1, 1, 14), K.std({ roughness: 0.25, metalness: 0.9 }), cn); }
  // (the spare receipt roll on the floor, unspooled: the paper's tail a long curl across the tile)
  { const R = K.grp(x0 - 0.3, 0, -1.72, -0.4), paper = K.std({ color: '#F6F4EE', roughness: 0.85, side: THREE.DoubleSide });
    // (the roll on its side, its axis across the tail's way; the cardboard core a ring at each end)
    { const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.058, 20), paper); roll.rotation.x = PI / 2; roll.position.set(0, 0.032, 0); roll.castShadow = true; R.add(roll);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.0585, 12), K.std({ color: '#8A7A5A', roughness: 0.8 })); core.rotation.x = PI / 2; core.position.set(0, 0.032, 0); R.add(core); }
    const n = 24, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n, x = 0.035 + t * 0.6, y = 0.002 + 0.012 * Math.sin(t * 9) ** 2 * (1 - t), zz = 0.06 * Math.sin(t * 4.2); for (const s2 of [-1, 1]) { pos.push(x, y, zz + s2 * 0.029); uv.push(t, s2 > 0 ? 1 : 0); } }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tail = new THREE.Mesh(g, paper); tail.receiveShadow = true; R.add(tail); }
}
// Reyes Market, in the Tenderloin: a corner grocery, its glass front onto Ellis at -z (the street at the hour), the
// produce bins inside the door (broccoli, tomatoes, peppers, avocados), the counter on the right with its register,
// the dish towel, and under it on the open shelf the black security recorder, its light blinking; aisles of shelves,
// the coolers glowing at the back, a hand-lettered sign. def.shuttered: Mission 09 (the gate down, the lights off);
// def.after: the robbery's after (a basket down, avocados on the floor; nothing more: no blood)
function reyesMarket(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 7.2, d = 8.4, h = 3.2, shut = !!def.shuttered, after = !!def.after;
  K.room({ w, d, h, floor: K.surf(SURF.tiles('#D8D2C2', '#9AA89A', 12, 361, 0.12), [4, 5], { roughness: 0.55 }), wall: K.scan('plaster', { tint: '#E8E0C8', rough: 0.9, nscale: 0.5, color: false }), ceiling: K.std({ color: '#E8E6E0', roughness: 0.9 }), skirting: K.std({ color: '#2E5E4A', roughness: 0.5 }), crown: null,
    holes: [{ wall: 'back', x: -1.3, y: 0.5, w: 3.6, h: 2.2 }, { wall: 'back', x: 1.9, y: 0, w: 1.2, h: 2.35 }], panels: false, ao: 0.45 });
  // (the glass onto Ellis: the street outside built in depth (goods.js streetOutlook): the pavement and kerb, the one-way
  // street, cars at the kerbs, the storefronts opposite under their awnings, by the hour; q1: the window had shown a flat
  // facade a few metres off, no street)
  K.window({ x: -1.3, z: -d / 2, y: 0.5, w: 3.6, h: 2.2, city: false, frameM: K.std({ color: '#2E5E4A', roughness: 0.4 }), mullions: 2 });
  K.window({ x: 1.9, z: -d / 2, y: 0, w: 1.2, h: 2.35, city: false, frameM: K.std({ color: '#2E5E4A', roughness: 0.4 }), mullions: 0, sill: false, light: 0.5 });
  streetOutlook(K, ph, { x: 0, z: -d / 2 - 0.2, width: 64, street: 12, walk: 3.4, seed: 3301 });
  // (the window's lettering from inside, backwards; a bell over the door; the gate down when it is shut)
  { const t = sign(K, 'REYES MARKET', { w: 1024, h: 160, bg: 'rgba(0,0,0,0)', fg: '#E8C25A', font: '700 104px Arial' }); t.repeat.x = -1; t.offset.x = 1; K.plane(2.6, 0.4, new THREE.MeshBasicMaterial({ map: t, transparent: true }), -1.3, 2.35, -d / 2 + 0.06); }
  K.cyl(0.04, 0.05, 0.06, M.brass, 1.9, 2.3, -d / 2 + 0.12);
  if (shut) { const gm = K.std({ color: '#6E7276', roughness: 0.45, metalness: 0.7 }); for (let i = 0; i < 30; i++) K.box(5.2, 0.07, 0.02, gm, 0.1, 0.02 + i * 0.08, -d / 2 - 0.25, { shadow: false }); }
  // the produce, by the door
  produceBin(K, -2.7, -2.6, 'broccoli', { seed: 367, spill: 0 }); produceBin(K, -1.85, -2.6, 'tomatoes', { seed: 369 });
  produceBin(K, -1.0, -2.6, 'peppers', { seed: 371 }); produceBin(K, -0.15, -2.6, 'avocados', { seed: 373, spill: after ? 9 : 0 });
  K.blob(-1.4, -2.6, 3.6, 0.9, 0.45);
  // the counter (right, by the door): its front, the top, the register, a scale, a jar of candy, the dish towel; the open
  // shelf under it from the customers' end, the recorder on it, its light
  const C = K.grp(2.4, 0, -1.4, 0), green = K.std({ color: '#2E5E4A', roughness: 0.45 }), top = K.std({ color: '#C9BFA6', roughness: 0.3 });
  // (built open: its front to the customers, closed at the far end, its near end (toward the door) open under the top
  // on the shelf where the recorder sits, the clerk's side open)
  K.box(0.04, 1.0, 2.4, green, -0.355, 0, 0, { parent: C }); K.box(0.75, 1.0, 0.04, green, 0, 0, 1.18, { parent: C }); K.box(0.75, 0.25, 0.04, green, 0, 0.75, -1.18, { parent: C });
  K.box(0.75, 0.06, 2.4, K.std({ color: '#1E3A2E', roughness: 0.6 }), 0, 0, 0, { parent: C }); K.box(0.04, 0.62, 1.5, green, 0.355, 0, 0.42, { parent: C });
  // (q2: the top a speckled laminate, its customer's edge a bevelled nosing (market-dress.js counterTop); it had been a
  // plain pale slab that the lens read as an empty white box)
  counterTop(K, { x: -0.05, y: 1.0, z: 0, w: 0.85, d: 2.5, edge: '#2E5E4A', parent: C });
  K.box(0.7, 0.03, 0.7, K.std({ color: '#3A2E22', roughness: 0.7 }), 0, 0.38, -0.82, { parent: C, shadow: false }); K.box(0.02, 0.6, 0.7, K.std({ color: '#141414', roughness: 0.9 }), -0.36, 0.38, -0.82, { parent: C, shadow: false });
  K.box(0.38, 0.03, 0.66, K.std({ color: '#1C1E20', roughness: 0.9 }), 0, 0.03, -0.82, { parent: C, shadow: false });
  // (q3: the recorder itself, dvr.js: the bezel and its lights toward the customers' end, its cords still in, down behind
  // the shelf; it had been a black box with two dots)
  { const R = K.grp(0, 0.41 + 0.0295, -0.82, PI, C); const rec = dvr({ cut: false }); rec.traverse((o) => { if (o.isMesh) o.userData.keep = true; }); R.add(rec); }
  // (the register: its drawer, keypad, the clerk's screen with the sale on it, the customer's pole display, the card reader
  // and the receipt printer (goods.js); q1: it had been a box with a green rectangle)
  register(K, 0.05, 1.04, 0.35, { ry: -PI / 2 + 0.2, parent: C, peripherals: false });
  // (q2: the counter dressed as a corner grocery's is, where the 06 lens looks down it: the modelled receipt printer by
  // the drawer, the card terminal on its stand at the customer's edge, the gum and candy rack, a crate of ripe avocados at
  // the near end (Jake's "Avocados. How do I know if they're ripe?" with avocados in the frame), hand-lettered cards; it
  // had held a white cube, a grey slab and the towel)
  receiptPrinter(K, 0.25, 1.04, 0.78, { ry: -PI / 2 + 0.35, parent: C });
  cardTerminal(K, -0.27, 1.04, 0.02, { ry: -PI / 2 - 0.25, parent: C });
  candyRack(K, -0.28, 1.04, 0.78, { ry: -PI / 2, w: 0.46, parent: C });
  avocadoCrate(K, -0.2, 1.04, -0.62, { ry: PI - 0.25, parent: C, card: ['ASK ME', 'if they\u2019re ripe!'] });
  handCard(K, ['NO CARD', 'UNDER $5'], -0.33, 1.13, 0.4, { w: 0.13, h: 0.085, ry: -PI / 2, rx: 0, parent: C, ink: '#B81E1E', seed: 11 });
  handCard(K, ['CASH · EBT', 'CARD OK'], -0.38, 0.86, -0.55, { w: 0.16, h: 0.1, ry: -PI / 2, parent: C, ink: '#1E2E8C', seed: 13 });
  handCard(K, ['Gracias!', 'Come again'], -0.38, 0.86, 0.55, { w: 0.15, h: 0.1, ry: -PI / 2, parent: C, ink: '#1E6A2E', seed: 17, rz: 0.06 });
  // (a family snapshot tucked under the pole display's foot)
  { const p = K.plane(0.09, 0.065, K.std({ map: K.tex(photo(383, { tone: '#C8A878' })), roughness: 0.6 }), -0.05, 1.045, 0.2, { parent: C, rx: -PI / 2 }); p.rotation.z = 0.4; }
  // (the produce scale: a steel pan on its base, a small lit readout toward the customer)
  { const Sg = deliScale(K, 0.12, 1.04, -0.98, { ry: -PI / 2 + 0.3, parent: C }); handCard(K, ['PRODUCE', 'weigh here'], -0.027, 0.25, -0.13, { w: 0.11, h: 0.075, ry: -PI / 2, parent: Sg, ink: '#1E3A8C', seed: 19 }); }
  { const tw = K.box(0.34, 0.02, 0.22, K.std({ color: '#E8E2D4', roughness: 1 }), -0.15, 1.04, -0.05, { parent: C }); tw.rotation.y = 0.4; for (let i = 0; i < 3; i++) K.box(0.34, 0.021, 0.02, K.std({ color: '#B23A3A', roughness: 1 }), -0.15, 1.041, -0.12 + i * 0.07, { parent: C, shadow: false }).rotation.y = 0.4; }
  // the aisles: three gondolas of shelves, their goods instanced (one draw for the shop)
  const shelfM = K.std({ color: '#D8D8D0', roughness: 0.5, metalness: 0.3 }), goods = [], r = K.rng(375), pal = ['#B8432E', '#E0B44A', '#3E6E8E', '#7FA35A', '#E8E2D4', '#8C5A3A', '#5A4A7A', '#C97A4A', '#2E5E4A', '#D8C8A0', '#F2F2EA'];
  // (the goods faced up as a shop faces them: a product repeated side by side, then the next, cans, boxes and bags with
  // their labels, all of the shop's shelves one mesh (goods.js: labels drawn in the page, nothing fetched); q1: they had
  // been plain coloured cuboids)
  // (each gondola a shop's: a pegboard spine down the middle, the kick plate, the decks both sides, end panels; the goods
  // stand on the decks in front of the spine (it had been one solid block, the goods sunk inside it))
  // (q2: the spine and the end panels powder-coated pegboard, not a flat pale box (the 09 lens's foreground); the top
  // shelf's goods kept to a top shelf's size; each end an end cap: its shelves faced toward the front, a header over it)
  const peg = pegboard(K, '#D2D0C6'), endM = pegboard(K, '#C8CCC4');
  for (const x of [-2.4, -0.8, 0.8]) { K.box(0.05, 1.45, 2.6, peg, x, 0, 2.0); K.box(0.7, 0.13, 2.6, K.std({ color: '#3A3C40', roughness: 0.6 }), x, 0, 2.0); for (const zz of [0.71, 3.29]) K.box(0.72, 1.47, 0.03, endM, x, 0, zz);
    for (const y of [0.15, 0.55, 0.95, 1.35]) K.box(0.7, 0.02, 2.56, shelfM, x, y - 0.02, 2.0, { shadow: false });
    for (const y of [0.15, 0.55, 0.95, 1.35]) for (const s of [-1, 1]) { K.box(0.04, 0.02, 2.6, shelfM, x + s * 0.37, y, 2.0, { shadow: false });
    facings(r, { x0: -1.25, x1: 1.25, y: y + 0.01, z: 0.35, depth: 2, maxH: y > 1.3 ? 0.2 : 0.3, kinds: y < 0.5 ? ['bag', 'box', 'jar'] : y > 1.3 ? ['can', 'jar', 'can'] : ['can', 'box', 'can', 'jar'], out: goods, frame: (it) => ({ ...it, x: x + s * it.z, z: 2.0 + (s > 0 ? -it.x : it.x), ry: it.ry + s * PI / 2 }) }); } }
  for (const x of [-2.4, -0.8, 0.8]) K.blob(x, 2.0, 1.1, 3.0, 0.45);
  // (round 2: the contact shadows the critics missed under the counter, the wall's shelving, the coolers and the chest)
  K.blob(2.35, -1.4, 1.15, 2.9, 0.55); K.blob(-2.9, 0.75, 0.75, 5.2, 0.5); K.blob(-0.2, d / 2 - 0.45, 5.9, 1.0, 0.45); K.blob(1.75, 0.35, 1.4, 0.95, 0.5);
  // (the end caps toward the front of the shop: three shelves faced toward the door, a pegboard back, the header card; the
  // clip strip of chips stays on the panel's corner)
  { const ec = [], re = K.rng(5161), hdrs = [['SALE', '2 for $5'], ['NEW', 'Masa · Tortillas'], ['DEAL', 'Soup 3 for $4']];
    [-2.4, -0.8, 0.8].forEach((x, k) => { const z0 = 0.69;
      for (const y of [0.12, 0.5, 0.88]) { K.box(0.66, 0.02, 0.3, shelfM, x, y, z0 - 0.15, { shadow: false }); K.box(0.66, 0.035, 0.006, K.std({ color: '#F2D84A', roughness: 0.6 }), x, y - 0.01, z0 - 0.302, { shadow: false });
        facings(re, { x0: -0.31, x1: 0.31, y: y + 0.02, z: -0.02, depth: 2, maxH: 0.3, kinds: y < 0.3 ? ['box', 'bag'] : ['can', 'jar', 'box'], out: ec, frame: (it) => ({ ...it, x: x + it.x, z: z0 + it.z, ry: it.ry + PI }) }); }
      for (const s2 of [-1, 1]) K.box(0.02, 1.2, 0.3, shelfM, x + s2 * 0.33, 0, z0 - 0.15);
      K.box(0.66, 0.22, 0.012, K.std({ map: sign(K, [hdrs[k][0], { t: hdrs[k][1], font: '700 46px Arial', fg: '#141414' }], { w: 512, h: 176, bg: '#F2D84A', fg: '#C81E1E', font: '900 80px Arial' }), roughness: 0.6 }), x, 1.2, z0 - 0.29, { shadow: false }); });
    goodsMesh(K, ec); }
  // the coolers along the back (+z), glowing; bottles behind the glass
  // (the coolers: a lit cabinet behind each glass door, the bottles in the light; the glass itself dark and glossy, the
  // door frames black, a lit header strip: a glow, not a white wall (it burned the robbery's close-up out))
  // (q1: a real cooler bay: glass doors in black frames, lit inside, wire shelves faced up with bottles, cans and
  // cartons (goods.js cooler), the COLD DRINKS header lit over it; it had read as an empty grey room)
  { const hdr = sign(K, [{ t: 'COLD DRINKS · BEER · DAIRY', font: '800 64px Arial' }], { w: 1024, h: 96, bg: '#0E3A5E', fg: '#E8F4FF' });
    cooler(K, -0.2, 0, d / 2 - 0.36, { ry: PI, n: 5, dw: 1.1, h: 1.9, on: !shut, header: hdr }); }
  // (the shop's own sign over the coolers, hand-painted; a calendar; a crate of onions; boxes; a basket on the floor)
  K.box(3.2, 0.45, 0.03, K.std({ map: sign(K, ['REYES MARKET', { t: 'since 1987 · fresh every morning', font: 'italic 52px Georgia', fg: '#2E5E4A' }], { w: 1024, h: 160, bg: '#F2E8C8', fg: '#8C2A1E', font: '700 84px Georgia, serif' }) }), -0.2, 2.45, d / 2 - 0.03, { ry: PI, shadow: false });
  K.frame(photo(377, { tone: '#B8A88E' }), 0.3, 0.4, w / 2 - 0.03, 1.8, 1.4, -PI / 2, M.walnut);
  // (the left wall's shelving, floor to head height, full: cans, jars, boxes, the rice and the beans, the paper goods up top)
  { const wg = []; const rr = K.rng(379), x = -w / 2 + 0.22; K.box(0.04, 2.05, 4.9, K.std({ color: '#C8C8C0', roughness: 0.55, metalness: 0.25 }), x - 0.2, 0, 0.75); K.box(0.42, 0.12, 4.9, K.std({ color: '#3A3C40', roughness: 0.6 }), x - 0.01, 0, 0.75); for (const zz of [-1.67, 3.17]) K.box(0.44, 2.05, 0.03, shelfM, x - 0.01, 0, zz);
    for (const y of [0.12, 0.5, 0.88, 1.26, 1.64]) { K.box(0.44, 0.025, 4.9, shelfM, x + 0.0, y, 0.75, { shadow: false }); K.box(0.005, 0.035, 4.88, K.std({ color: '#F2D84A', roughness: 0.6 }), x + 0.222, y - 0.03, 0.75, { shadow: false });
      facings(rr, { x0: -1.6 - 0.775, x1: 3.15 - 0.775, y: y + 0.025, z: 0.2, depth: 2, maxH: y > 1.6 ? 0.4 : 0.34, kinds: y > 1.6 ? ['bag', 'box'] : y === 0.88 ? ['can', 'can', 'jar'] : y < 0.2 ? ['bag', 'box'] : ['can', 'box', 'jar', 'bag'], out: goods, frame: (it) => ({ ...it, x: x + it.z, z: 0.775 - it.x, ry: it.ry + PI / 2 }) }); } }
  goodsMesh(K, goods);
  // (q2: the wall shelving's uprights and brackets: slotted standards every 1.2 m down the run, a bracket under each
  // shelf at each one; the 07 lens had seen shelves hung on nothing)
  { const std2 = K.std({ color: '#8E9094', roughness: 0.4, metalness: 0.6 }), x = -w / 2 + 0.03, br = [];
    for (let zz = -1.6; zz <= 3.2; zz += 1.2) { K.box(0.03, 2.0, 0.035, std2, x, 0.0, zz, { shadow: false }); for (const y of [0.12, 0.5, 0.88, 1.26, 1.64]) br.push([x + 0.2, y - 0.04, zz, 0.4, 0.035, 0.012, 0, null]); }
    many(K, new THREE.BoxGeometry(1, 1, 1), std2, br); }
  K.prop('plastic-crate', -3.1, 0, -0.8, { ry: 0.3 }); K.prop('cardboard-box', w / 2 - 0.4, 0, 2.6, { ry: 0.2 }); K.prop('cardboard-box', w / 2 - 0.45, 0.33, 2.62, { ry: -0.2 });
  // (the robbery's after: his basket down on its side by the avocados, a few things out of it; q1: a red cube)
  // (q2: on its side ON the floor: turned about its own long axis inside a group that carries its heading (rx after ry
  // had tipped it up into the air: the 09 lens's red basket hanging over the avocados))
  if (after) { basket(K, 0, 0.14, 0, { parent: K.grp(0.35, 0, -1.65, 0.5), rx: PI / 2 }); goodsMesh(K, [{ kind: 'bag', cell: ATLAS.BAG[0] + 1, x: 0.75, y: 0, z: -1.5, w: 0.2, h: 0.26, d: 0.07, ry: 0.4, rx: -PI / 2 }, { kind: 'can', cell: ATLAS.CAN[0] + 8, x: 0.55, y: 0.04, z: -1.95, w: 0.075, h: 0.11, d: 0.075, ry: 0, rz: PI / 2 },
      // (q3: cans rolled out under the nearest gondola's end, a jar on its side)
      { kind: 'can', cell: ATLAS.CAN[0] + 3, x: 0.62, y: 0.04, z: 0.58, w: 0.075, h: 0.11, d: 0.075, ry: 0.9, rz: PI / 2 }, { kind: 'can', cell: ATLAS.CAN[0] + 11, x: 1.02, y: 0.04, z: 0.48, w: 0.075, h: 0.11, d: 0.075, ry: 2.2, rz: PI / 2 },
      { kind: 'can', cell: ATLAS.CAN[0] + 5, x: 1.45, y: 0.04, z: -0.12, w: 0.075, h: 0.11, d: 0.075, ry: -0.5, rz: PI / 2 }]);
    marketAftermath(K, { counterX: 2.4 - 0.4 }); }
  // (the back bar behind the clerk, on the right wall: a low cabinet, the shelves over it of small packs and bottles (no
  // brand: colour and shape only), the lottery's lit sign over the shelves, the scratchers' case on the counter, a clock)
  { const BB = walls(K, w, d).right, wood = K.std({ color: '#5A4232', roughness: 0.7 }), rr = K.rng(391);
    K.box(2.4, 0.86, 0.46, wood, -1.4, 0, 0.23, { parent: BB }); K.box(2.44, 0.03, 0.5, top, -1.4, 0.86, 0.25, { parent: BB });
    // (q2: behind the clerk the overhead tobacco rack in its black frame (rows of plain packs in their pushers, the 21+
    // header), the scratch tickets' bins on the back counter under it; the shelves of packs had hung on the bare wall
    // with no standards or brackets (the 07 lens). A shelf of small things over the cabinet's end, on its brackets)
    void rr; backUnit(K, -1.4, 1.22, 0.0, { w: 2.1, rows: 5, parent: BB, night: ph.mood === 'night' });
    ticketBins(K, -1.55, 0.89, 0.22, { n: 9, parent: BB });
    calendar(K, 0.35, 1.62, 0.0, { parent: BB });
    handCard(K, ['ASK ME ABOUT', 'THE AVOCADOS'], -2.75, 1.48, 0.02, { w: 0.22, h: 0.14, parent: BB, ink: '#1E6A2E', seed: 23, rz: -0.05 });
    const lotto = sign(K, [{ t: 'LOTTERY', font: '900 118px Arial' }, { t: 'SCRATCHERS · TICKETS HERE', font: '700 46px Arial', fg: '#FFE24A' }], { w: 1024, h: 288, bg: '#B3121C', fg: '#FFFFFF' });
    K.box(1.3, 0.38, 0.06, glowMat(K, lotto, shut ? 0.05 : 2.2), -1.4, 2.22, 0.05, { parent: BB, shadow: false });
    K.plane(0.46, 0.2, K.std({ map: K.tex(lettering([{ t: 'WE ACCEPT EBT', font: '800 70px Arial' }, { t: 'NO CHECKS · CASH BACK', font: '600 40px Arial' }], { w: 512, h: 220, bg: '#F4F1E6', fg: '#1E3A8C' })), roughness: 0.8 }), -3.0, 1.6, 0.012, { parent: BB });
    // (the scratchers' dispenser on the counter by the register: a clear case of rolls, their colours through it)
    const SC = K.grp(2.62, 1.04, -0.7, -PI / 2), case_ = K.std({ color: '#E8F0F4', roughness: 0.05, transparent: true, opacity: 0.35 });
    K.box(0.5, 0.3, 0.16, case_, 0, 0, 0, { parent: SC, shadow: false });
    const rolls = []; for (let i = 0; i < 8; i++) rolls.push([-0.21 + i * 0.06, 0.15, 0, 0.026, 0.12, 0.05, 0, ['#E04A3A', '#3A8AE0', '#E0B83A', '#3AB87A', '#B83AE0', '#E07A3A', '#3AE0D8', '#E03A8A'][i]]);
    many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.4, emissive: '#222222' }), rolls, { parent: SC, shadow: false });
  }
  // (the OPEN sign in the window, its tubes lit; flyers taped to the glass from inside; the shop bell on its curled
  // bracket over the door, brass)
  if (!shut) { const open = sign(K, [{ t: 'OPEN', font: 'italic 900 170px Arial' }], { w: 512, h: 200, bg: 'rgba(0,0,0,0)', fg: '#FF3A4A' });
    K.plane(0.7, 0.28, new THREE.MeshBasicMaterial({ map: open, transparent: true, color: new THREE.Color(4.2, 1.9, 2.2), fog: false, depthWrite: false }), -2.6, 1.55, -d / 2 + 0.09);
    K.box(0.78, 0.36, 0.01, K.std({ color: '#0E0E10', roughness: 0.6, transparent: true, opacity: 0.35 }), -2.6, 1.37, -d / 2 + 0.07, { shadow: false });
    const lp = [{ x: 0.9, y: 0.75, t: 'ROOM FOR RENT' }, { x: 0.15, y: 0.62, t: 'LOST CAT' }, { x: -0.5, y: 0.8, t: 'COMMUNITY POTLUCK SAT' }];
    for (const f of lp) K.plane(0.24, 0.32, K.std({ map: K.tex(lettering([{ t: f.t, font: '700 34px Arial' }, { t: '· · ·', font: '400 30px Arial' }], { w: 192, h: 256, bg: '#F6F4EC', fg: '#262626' })), roughness: 0.9 }), -1.3 + f.x, f.y + 0.5, -d / 2 + 0.08, { ry: 0 }); }
  { const B = K.grp(1.9, 2.42, -d / 2 + 0.16, 0); K.box(0.03, 0.03, 0.14, M.brass, 0, 0, 0.05, { parent: B, shadow: false }); K.cyl(0.004, 0.004, 0.05, M.brass, 0, -0.06, 0.12, { parent: B, seg: 6 });
    K.cyl(0.018, 0.045, 0.06, M.brass, 0, -0.12, 0.12, { parent: B, seg: 18 }); K.cyl(0.008, 0.008, 0.012, M.brass, 0, -0.13, 0.12, { parent: B, seg: 8 }); }
  // (bananas hung on their hook by the produce; a stack of baskets by the door; a mat; the ice cream chest freezer
  // humming in the aisle's end, its glass lid lit from inside)
  { const hook = K.grp(-3.25, 0, -2.0, 0); K.cyl(0.012, 0.012, 1.7, M.steel, 0, 0, 0, { parent: hook, seg: 8 }); K.cyl(0.11, 0.11, 0.02, M.steel, 0, 0, 0, { parent: hook, seg: 16 });
    const bn = [], rb = K.rng(393); for (let i = 0; i < 3; i++) for (let k2 = 0; k2 < 7; k2++) { const a = (k2 / 7) * 2 * PI + i; bn.push([Math.cos(a) * 0.07, 1.28 - i * 0.16 - rb() * 0.03, Math.sin(a) * 0.07, 0.022, 0.09, 0.022, a, rb() < 0.15 ? '#9AAA3A' : '#E6C43A', 0.35 * Math.cos(a), 0.35 * Math.sin(a)]); }
    many(K, new THREE.CapsuleGeometry(1, 1.6, 3, 8), K.std({ roughness: 0.55 }), bn, { parent: hook }); }
  // (the hand baskets nested in a stack by the door, open; q1: a red block)
  for (let i = 0; i < 5; i++) basket(K, 1.15, i * 0.045, -3.55, { ry: 0.1 + i * 0.03, handles: i === 4 });
  K.box(1.2, 0.01, 0.8, K.std({ color: '#2A2A2C', roughness: 1 }), 1.9, 0, -3.65, { shadow: false });
  { const F = K.grp(1.75, 0, 0.35, 0); K.box(1.1, 0.82, 0.62, K.std({ color: '#ECEEF0', roughness: 0.35 }), 0, 0, 0, { parent: F, r: 0.03 });
    K.box(1.0, 0.02, 0.52, K.std({ color: '#CFE6F6', roughness: 0.05, transparent: true, opacity: 0.5 }), 0, 0.82, 0, { parent: F, shadow: false });
    K.box(0.98, 0.01, 0.5, K.std({ color: '#FFFFFF', emissive: '#CFE8FF', emissiveIntensity: shut ? 0.05 : 0.9 }), 0, 0.7, 0, { parent: F, shadow: false });
    const ic = [], ri = K.rng(395); for (let i = 0; i < 16; i++) ic.push({ kind: 'can', cell: ATLAS.CAN[0] + [9, 12, 13, 6, 5, 2][Math.floor(ri() * 6)], x: -0.42 + (i % 8) * 0.12, y: 0.71, z: -0.12 + Math.floor(i / 8) * 0.22, w: 0.095, h: 0.1, d: 0.095, ry: ri() * 6 }); goodsMesh(K, ic, { parent: F });
    K.box(0.5, 0.12, 0.01, K.std({ map: sign(K, [{ t: 'ICE CREAM', font: '900 90px Arial' }], { w: 512, h: 128, bg: '#2E6EC8', fg: '#FFFFFF' }) }), 0, 0.5, 0.315, { parent: F, shadow: false }); }
  // (the shelves' price strips, yellow, along every shelf edge on the aisle side)
  { const strip = K.std({ color: '#F2D84A', roughness: 0.6 }); for (const x of [-2.4, -0.8, 0.8]) for (const y of [0.15, 0.55, 0.95, 1.35]) for (const sgn of [-1, 1]) K.box(0.005, 0.035, 2.58, strip, x + sgn * 0.392, y - 0.03, 2.0, { shadow: false }); }
  // (a clip strip of chips hung off the end of each gondola: small bags down a metal strip)
  { const chips = []; const rc = K.rng(397); for (const x of [-2.4, -0.8, 0.8]) for (let i = 0; i < 6; i++) chips.push({ kind: 'bag', cell: ATLAS.BAG[0] + Math.floor(rc() * 12), x: x + (rc() - 0.5) * 0.04, y: 1.22 - i * 0.17, z: 0.655, w: 0.15, h: 0.16, d: 0.05, ry: PI + (rc() - 0.5) * 0.2, rx: 0.08 });
    goodsMesh(K, chips);
    for (const x of [-2.4, -0.8, 0.8]) K.box(0.03, 1.1, 0.01, M.steel, x, 0.3, 0.68, { shadow: false }); }
  // (q2: the walls over head height dressed, as a corner grocery's are: papel picado strung across under the ceiling,
  // the aisles' hanging signs, a hand-painted band of what the shop sells along the left wall, the convex mirror in the
  // corner over the door and the camera's dome; they had been bare cream)
  if (!shut) for (const zz of [-2.9, -0.6, 1.4]) picado(K, [-w / 2 + 0.05, h - 0.06, zz], [w / 2 - 0.05, h - 0.06, zz + 0.35], { sag: 0.16 });
  aisleSign(K, 1, ['ARROZ · FRIJOLES', 'TORTILLAS · MASA'], -1.6, 2.35, 1.2, { top: h });
  aisleSign(K, 2, ['CANNED · SOUP', 'COFFEE · TEA'], 0.0, 2.35, 1.2, { top: h });
  { const [c, x2] = cv(2048, 192); x2.fillStyle = '#2E5E4A'; x2.fillRect(0, 0, 2048, 192); x2.fillStyle = '#F2E8C8'; x2.fillRect(0, 10, 2048, 4); x2.fillRect(0, 178, 2048, 4);
    x2.fillStyle = '#F6E2A8'; x2.font = '800 96px Georgia, serif'; x2.textAlign = 'center'; x2.fillText('FRUTAS · VERDURAS · ABARROTES · CARNICERÍA', 1024, 126);
    K.plane(5.6, 0.52, K.std({ map: K.tex(c), roughness: 0.85 }), -w / 2 + 0.012, 2.55, 0.4, { ry: PI / 2 }); }
  // (q3: the mirror up in the ceiling's corner over the tobacco unit's end, looking down the aisles toward the back for the
  // clerk; it had hung in the front corner behind the robber's head in 07, a blue dome in an open hoop read as a halo.
  // The front corner's wall under it dressed instead: the neighbourhood's cork board, a stack of drink flats)
  convexMirror(K, w / 2 - 0.3, h - 0.42, -0.3, { ry: -PI / 2 + 0.5, tilt: 0.45, mount: 'ceiling', r: 0.26 });
  // (the cork board right of where the robber's head falls on that wall from the 07 lens (z about -3.8, y 2.5), its
  // left edge clear of it; the camera sign moved up beside the lottery's; a fire extinguisher low in the corner)
  corkboard(K, w / 2 - 0.02, 1.95, -3.08, { ry: -PI / 2 });
  { const E = K.grp(w / 2 - 0.1, 0.95, -4.0, -PI / 2), red = K.std({ color: '#B8141A', roughness: 0.35, metalness: 0.2 });
    K.cyl(0.075, 0.075, 0.42, red, 0, 0, 0, { parent: E, seg: 16 }); K.cyl(0.03, 0.05, 0.06, K.mat.steel, 0, 0.42, 0, { parent: E, seg: 10 }); K.box(0.12, 0.02, 0.03, K.mat.black, 0.03, 0.5, 0, { parent: E });
    K.box(0.04, 0.3, 0.02, K.mat.black, 0, 0.06, -0.085, { parent: E, shadow: false });
    K.plane(0.16, 0.2, K.std({ map: sign(K, [{ t: 'FIRE', font: '900 64px Arial' }, { t: 'EXTINGUISHER', font: '800 30px Arial' }], { w: 256, h: 320, bg: '#C8141A', fg: '#FFFFFF' }), roughness: 0.6 }), 0, 0.62, -0.09, { parent: E }); }
  if (!shut) caseStack(K, w / 2 - 0.36, -3.72, { ry: -PI / 2 + 0.12, seed: 409 });
  domeCam(K, 1.9, h, -1.0);
  { const p = K.plane(0.42, 0.16, K.std({ map: sign(K, [{ t: 'SMILE · YOU\u2019RE ON CAMERA', font: '800 44px Arial' }], { w: 768, h: 128, bg: '#F2D84A', fg: '#141414' }), roughness: 0.7 }), w / 2 - 0.012, 2.6, -2.42, { ry: -PI / 2 }); void p; }
  K.clock(-w / 2 + 0.02, 2.9, -2.2, PI / 2);
  // the tubes over the aisles, off when it is shut
  // (round 2: the tubes lit and seen: they had sat inside their housing's edge, grey bars on a phone's lens; a cool
  // fluorescent white, a little under the housing, bright enough to bloom)
  const tube = K.std({ color: '#F2F8FF', emissive: '#EAF3FF', emissiveIntensity: shut ? 0 : 4.2 });
  for (const x of [-1.6, 0, 1.6]) { K.box(0.16, 0.06, 2.6, K.std({ color: '#D0D2D6', roughness: 0.5 }), x, h - 0.08, 0.6, { shadow: false }); K.box(0.07, 0.04, 2.5, tube, x, h - 0.135, 0.6, { shadow: false }); }
  const k = shut ? 0.1 : 1;
  // (round 3, 07: the hold-up's own light (def.rig 'hold-up'): the room's fill about an EV down, a hard key from the
  // ceiling over the door with its shadows (a shadow side on the gunman, his shadow on the wall), the LOTTERY sign's red
  // spilling on the back wall and the counter, a cooler grade; the small talk's light (06) and after (08, 09) as they were)
  const holdup = def.rig === 'hold-up' && !shut;
  const rig = holdup ? {
    points: [{ at: [3.2, 2.05, -1.45], k: 0.9, color: '#FF2A30', dist: 2.6 }],
    // (C3.3, the owner: the store in the game's one look, no green or cyan cast: the key a clean warm white, the tubes' and
    // the room's light warm practicals, the grade's balance neutral)
    spots: [{ at: [0.2, 2.45, -3.95], to: [3.6, 0.6, -2.3], k: 16, color: '#FFEBD6', angle: 0.6, pen: 0.2, dist: 7, shadow: true }],
  } : null;
  return out(ph, {
    // (graded for the lens: the white tile and the cream walls under the tubes and a golden sun had the frame blown out
    // (the 05:15 review); exposure down, the contrast and the warmth up, the tubes a touch cooler than the sun)
    // (the quality loop's 06-09: the coolers' light 0.3 m off their glass at head height read as a bare white bulb by
    // the gunman's head (its highlight in the glass and the shelf steel): up under the ceiling now, over the aisle's end.
    // The bloom a little up so the OPEN and LOTTERY signs glow, the white tile still under it)
    // (round 2, the critics: evenly lit, no falloff, a blown pool on the floor round Jake, the street outside neutral. The
    // fill (the hemisphere) down so the back and the corners fall off; the tubes' light cool and shorter; the golden
    // hour's sun low through the front glass (a raking warm patch across the floor, long shadows off the produce); the
    // tile matte enough not to throw the key back; the people's key down (it pooled on the tile under Jake); the OPEN
    // neon's red on the glass and the sill)
    grade: holdup ? { exposure: 0.8, contrast: 1.26, saturation: 1.02, split: 1.0, bloom: 0.16, balance: [1.03, 1.0, 0.95] } : { exposure: ph.mood === 'night' ? 0.92 : 0.84, contrast: 1.16, saturation: 1.08, split: 1.0, bloom: 0.16 },
    light: { sun: { from: [-5.5, 3.6, -14], to: [0, 0, 0], ext: 7, kScale: ph.phase === 'golden' ? 1.25 : 0.8 }, hemiScale: holdup ? 0.3 : 0.62, windowK: shut ? 0.25 : holdup ? 0.5 : ph.phase === 'golden' ? 0.95 : 0.6,
      points: [-1.6, 0, 1.6].map((x) => ({ at: [x, h - 0.35, 0.6], k: 1.55 * k * (holdup ? 0.55 : 1), color: holdup ? '#FFDDB4' : '#E6EEFF', dist: 4.6 })).concat([{ at: [-0.2, 2.55, d / 2 - 1.6], k: 0.8 * k * (holdup ? 0.5 : 1), color: '#DCEEFF', dist: 3.6 }, { at: [2.4, 2.2, -1.4], k: 0.6 * k * (holdup ? 0.5 : 1), color: '#FFE8C8', dist: 3.2 }],
        shut ? [] : [{ at: [-2.6, 1.5, -d / 2 + 0.35], k: 0.45, color: '#FF3A4A', dist: 1.8 }], rig ? rig.points : [],
        // (round 3, 09: the door's sconce lit nothing and the front of the shop fell to a grey box behind Doug: the sconce's
        // own warm pool on the door and on whoever stands in it, and the front's ceiling light carried on to the door wall,
        // so 06-09 hold one level)
        shut ? [] : [{ at: [1.9, 2.18, -d / 2 + 0.3], k: 0.55 * (holdup ? 0.6 : 1), color: '#FFD9A8', dist: 2.4 }, { at: [1.2, h - 0.3, -d / 2 + 1.3], k: 0.55 * (holdup ? 0.5 : 1), color: '#E6EEFF', dist: 3.4 }]), spots: rig ? rig.spots : [] },
    key: holdup ? 0.7 : 1.0, ...(holdup ? { fill: 0.4, keyYaw: 1.1 } : {}),
    marks: { counter: [2.4, 1.05, -1.4], recorder: [2.4, 0.45, -2.22], register: [2.4, 1.15, -1.05], produce: [-1.4, 0.9, -2.6], avocados: [-0.15, 0.9, -2.6], door: [1.9, 1.2, -d / 2], aisle: [0, 0, 2.0], coolers: [-0.2, 1.2, d / 2 - 0.8] },
    shots: { wide: { pos: [1.7, 1.66, 0.6], look: [-1.3, 0.95, -2.9], fov: 60 }, phone: { pos: [1.1, 1.6, 0.4], look: [-1.0, 0.9, -2.7], fov: 70 }, counter: { pos: [1.45, 1.05, -3.75], look: [2.4, 0.5, -2.3], fov: 50 } },
  });
}

// the noodle counter (Tenderloin, off Hyde): long and narrow, a counter down the left with its stools, the stock pots
// steaming behind it, the menu board, paper lanterns, the street through the front at -z. def.bill: Day Seven (a bill
// set down beside the bowl, the first in twenty-two years)
function noodleCounter(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 4.6, d = 8, h = 3.0;
  K.room({ w, d, h, floor: K.surf(SURF.tiles('#B9463A', '#E8E2D4', 14, 381, 0.06), [3, 5], { roughness: 0.3 }), wall: K.scan('plaster', { tint: '#E8D8B8', rough: 0.9, nscale: 0.5, color: false }), ceiling: K.std({ color: '#3A2A22', roughness: 0.8 }), skirting: K.std({ color: '#5A2A1E', roughness: 0.5 }), crown: null,
    holes: [{ wall: 'back', x: -0.6, y: 0.7, w: 2.6, h: 1.8 }, { wall: 'back', x: 1.55, y: 0, w: 1.0, h: 2.3 }], panels: false, ao: 0.5 });
  const fr = K.std({ color: '#5A2A1E', roughness: 0.4 });
  timeWindow(K, ph, { x: -0.6, z: -d / 2, y: 0.7, w: 2.6, h: 1.8, seed: 383, out: 8, frameM: fr, mullions: 1 });
  timeWindow(K, ph, { x: 1.55, z: -d / 2, y: 0, w: 1.0, h: 2.3, seed: 385, out: 8, frameM: fr, mullions: 0, sill: false, light: 0.4 });
  // the counter down the left: its front in red lacquer, a pale wood top, stools; behind it the kitchen: stock pots on a
  // range, steam, a shelf of bowls, ladles hanging
  // (s2 round 2, places: the top's edge at x -0.46 and its face at 0.985, so Det. Doug's forearms rest on it, not through
  // it (the phone 04 had the top's edge jogging through his right forearm at 1.0-1.05); the red lacquer is the customers'
  // face only, the kitchen's side a steel carcass with its shelves of bowls, as the counter's lens from the kitchen sees it)
  const lac = K.std({ color: '#8C2A1E', roughness: 0.3 }), wood = K.std({ color: '#B98E5A', roughness: 0.38 }), carcass = K.std({ color: '#5E6468', roughness: 0.4, metalness: 0.6 });
  K.box(0.03, 0.9, 5.4, lac, -0.495, 0.04, 0.6); K.box(0.05, 0.04, 5.4, K.std({ color: '#2A1210', roughness: 0.6 }), -0.5, 0, 0.6);
  K.box(0.56, 0.94, 5.4, carcass, -0.79, 0, 0.6); K.box(0.66, 0.045, 5.5, wood, -0.79, 0.94, 0.6); K.box(0.012, 0.045, 5.5, M.steel, -0.455, 0.94, 0.6, { shadow: false });
  { const bw = [], r = K.rng(393); for (const y of [0.18, 0.55]) { K.box(0.02, 0.02, 5.2, M.steel, -1.07, y - 0.02, 0.6, { shadow: false }); for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) bw.push([-1.0, y + k * 0.032, -1.7 + i * 0.32 + (r() - 0.5) * 0.02, 0.085, 0.03, 0.085, 0, '#F2EEE5']); }
    many(K, new THREE.CylinderGeometry(1, 0.62, 1, 14), K.std({ roughness: 0.25 }), bw, { shadow: false }); }
  for (let i = 0; i < 6; i++) K.prop('bar-stool', -0.05, 0, -1.4 + i * 0.85, { ry: i * 0.6 });
  const steel = M.steel; K.box(1.0, 0.85, 5.0, steel, -w / 2 + 0.55, 0, 0.6);
  for (let i = 0; i < 3; i++) { const z = -0.8 + i * 1.3; K.cyl(0.26, 0.24, 0.5, M.chrome, -w / 2 + 0.55, 0.87, z, { seg: 22 }); K.cyl(0.2, 0.2, 0.02, K.std({ color: '#6A3A1A', roughness: 0.15 }), -w / 2 + 0.55, 1.33, z, { seg: 22, shadow: false }); }
  { const r = K.rng(387), bw = []; for (const y of [1.65, 2.05]) for (let i = 0; i < 18; i++) bw.push([-w / 2 + 0.2, y + 0.04, -1.6 + i * 0.28 + (r() - 0.5) * 0.04, 0.09, 0.05, 0.09, 0, r() < 0.5 ? '#F2EEE4' : '#E8DDC8']); K.box(0.3, 0.03, 5.2, wood, -w / 2 + 0.2, 1.65, 0.6); K.box(0.3, 0.03, 5.2, wood, -w / 2 + 0.2, 2.05, 0.6); many(K, new THREE.CylinderGeometry(1, 0.6, 1, 12), K.std({ roughness: 0.3 }), bw); }
  // (the kitchen pass at the counter's far end: a steel shelf on posts under two heat lamps, the order tickets on their
  // rail, two bowls up waiting and a ladle across the nearest pot)
  { const zp = 2.75, pass = K.std({ color: '#B8BEC2', roughness: 0.3, metalness: 0.8 });
    for (const dz of [-0.55, 0.55]) K.box(0.03, 0.4, 0.03, pass, -0.8, 0.985, zp + dz, { shadow: false });
    K.box(0.5, 0.025, 1.2, pass, -0.8, 1.385, zp); K.box(0.02, 0.05, 1.1, pass, -0.56, 1.42, zp, { shadow: false });
    for (const dz of [-0.3, 0.3]) { K.cyl(0.004, 0.004, 0.55, M.black, -0.8, 1.95, zp + dz, { seg: 5, shadow: false }); K.cyl(0.07, 0.11, 0.12, K.std({ color: '#2A2A2A', roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }), -0.8, 1.83, zp + dz, { seg: 16, shadow: false }); K.cyl(0.08, 0.08, 0.01, K.std({ color: '#FF9A50', emissive: '#FF7A30', emissiveIntensity: 1.6, roughness: 0.6 }), -0.8, 1.83, zp + dz, { seg: 16, shadow: false }); }
    const tk = K.std({ color: '#F6F2E2', roughness: 0.9 }); for (let i = 0; i < 4; i++) K.box(0.003, 0.12, 0.075, tk, -0.552, 1.33, zp - 0.4 + i * 0.12, { shadow: false });
    phoBowl(K, -0.78, 1.41, zp - 0.25, { seed: 31 }); phoBowl(K, -0.8, 1.41, zp + 0.2, { seed: 37, ry: 1.2 });
    K.cyl(0.006, 0.006, 0.5, M.steel, -w / 2 + 0.55, 1.36, -0.8, { rz: 1.2, seg: 6, shadow: false }); }
  // (the bowls on the counter: Det. Doug's pho between his hands, its spoon and chopsticks and the side plate of herbs; Jake's
  // iced coffee in its glass; a finished bowl down the counter. Condiment caddies along it)
  phoBowl(K, -0.7, 0.985, -0.56, { seed: 23 }); spoonAndSticks(K, -0.66, 0.985, -0.34, 0.25); herbPlate(K, -0.84, 0.985, -0.1, { seed: 29 });
  icedCoffee(K, -0.62, 0.985, 0.22, { seed: 41 });
  phoBowl(K, -0.72, 0.985, 1.55, { seed: 43, eaten: 0.9 }); spoonAndSticks(K, -0.68, 0.985, 1.72, -0.2);
  caddy(K, -0.92, 0.985, 0.78, { ry: PI / 2 }); caddy(K, -0.92, 0.985, 2.05, { ry: PI / 2 });
  if (def.bill) { const p = K.plane(0.08, 0.16, K.std({ map: sign(K, ['GUEST CHECK', { t: '1 noodle  11.50', font: '28px Courier New' }, { t: 'total  11.50', font: '700 28px Courier New' }], { w: 256, h: 512, bg: '#F6F2E2', fg: '#1A1A1A', font: '700 32px Arial' }) }), -0.5, 0.988, -0.45, { rx: -PI / 2 }); p.rotation.z = 0.25; }
  // the menu board over the kitchen, lit; paper lanterns down the room; framed photograph of the founder; a cat figure
  K.box(0.04, 0.8, 3.0, glowMat(K, sign(K, [{ t: 'PHỞ · NOODLES', font: '700 120px Georgia, serif', fg: '#F2C14E' }, { t: 'PHỞ TÁI 12 · PHỞ GÀ 11 · BÚN BÒ HUẾ 13', font: '500 54px Arial' }, { t: 'CÀ PHÊ SỮA ĐÁ 5 · TRÀ ĐÁ 2', font: '500 54px Arial' }], { w: 1600, h: 440, bg: '#1C1C1C', fg: '#FFFFFF' }), 0.5), -w / 2 + 0.03, 2.25, 0.6, { ry: PI / 2, shadow: false });
  const lan = K.std({ color: '#E8D8B8', emissive: '#FFC070', emissiveIntensity: ph.mood === 'night' ? 1.3 : 0.6, roughness: 0.9 });
  for (let i = 0; i < 4; i++) { const z = -2.4 + i * 1.6; K.cyl(0.003, 0.003, 0.5, M.black, 0.6, h - 0.5, z, { shadow: false }); const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10), lan); l.scale.y = 1.2; l.position.set(0.6, h - 0.75, z); K.group.add(l); }
  // (the tables: two regulars' (hw-world ROOM_EXTRAS: one at the far table's near chair over his bowl, one side-on at the
  // near table with her tea and the paper) and one cleared; a caddy and a napkin box on each)
  const tables = [-1.6, 0.3, 2.2];
  tables.forEach((z, i) => { K.cyl(0.32, 0.32, 0.03, wood, 1.4, 0.74, z, { seg: 24 }); K.cyl(0.04, 0.04, 0.74, M.black, 1.4, 0, z); K.cyl(0.2, 0.22, 0.02, M.black, 1.4, 0, z, { seg: 16 });
    caddy(K, 1.58, 0.77, z - 0.05, { ry: -PI / 2 });
    if (i === 0) { K.prop('plastic-chair', 0.85, 0, z, { ry: PI / 2, tint: '#B23A2A' }); K.prop('plastic-chair', 1.4, 0, z - 0.55, { ry: 0, tint: '#B23A2A' }); teaSet(K, 1.3, 0.77, z - 0.18, { ry: 0.4 }); }
    else for (const sd of [-1, 1]) K.prop('plastic-chair', 1.4 + sd * 0.55, 0, z, { ry: sd > 0 ? -PI / 2 : PI / 2, tint: '#B23A2A' });
    if (i === 2) { phoBowl(K, 1.22, 0.77, z, { seed: 47, eaten: 0.4 }); spoonAndSticks(K, 1.2, 0.77, z + 0.15, PI / 2); icedCoffee(K, 1.3, 0.77, z - 0.18, { seed: 53 }); } });
  // (the customers' wall: green tile to the dado, the photo menu lit along it, the lunar calendar, the founder's photograph,
  // the clock; the small red altar on the floor by the front with its fruit and its two electric candles)
  { const tile = K.surf(SURF.tiles('#9DB8A6', '#93AF9C', 10, 395, 0.04), [5, 1.2], { roughness: 0.25 }); K.box(0.02, 1.15, d - 0.2, tile, w / 2 - 0.012, 0, 0, { shadow: false });
    K.box(0.03, 0.04, d - 0.2, K.std({ color: '#2E5E4A', roughness: 0.4 }), w / 2 - 0.02, 1.15, 0, { shadow: false });
    const mb = K.tex(menuLightbox()); K.box(0.06, 0.58, 3.4, K.std({ color: '#1A1A1A', roughness: 0.5 }), w / 2 - 0.03, 1.6, 0.25, { shadow: false });
    const mp = K.plane(3.3, 0.54, glowMat(K, mb, 0.55, { roughness: 0.4 }), w / 2 - 0.065, 1.89, 0.25, { ry: -PI / 2 }); mp.castShadow = false;
    K.frame(photo(391, { tone: '#B8A88E' }), 0.32, 0.42, w / 2 - 0.03, 1.72, 2.75, -PI / 2, M.walnut);
    const cal = document.createElement('canvas'); cal.width = 256; cal.height = 384; { const x = cal.getContext('2d'); x.fillStyle = '#C2241C'; x.fillRect(0, 0, 256, 384); x.fillStyle = '#F2C14E'; x.font = '700 40px Arial'; x.textAlign = 'center'; x.fillText('2026', 128, 60); x.fillStyle = '#FFF6E0'; x.fillRect(24, 90, 208, 270); x.fillStyle = '#C2241C'; x.font = '800 120px Arial'; x.fillText('1', 128, 240); x.font = '600 28px Arial'; x.fillStyle = '#1A1410'; x.fillText('THÁNG 12', 128, 300); }
    K.frame(cal, 0.26, 0.39, w / 2 - 0.03, 1.72, -2.05, -PI / 2, K.std({ color: '#C2241C', roughness: 0.5 }));
    const red = K.std({ color: '#9E1C14', roughness: 0.3 }), gold = K.std({ color: '#C9A042', roughness: 0.3, metalness: 0.8 });
    K.box(0.42, 0.62, 0.62, red, w / 2 - 0.26, 0, -2.9); K.box(0.44, 0.03, 0.64, gold, w / 2 - 0.26, 0.62, -2.9);
    K.box(0.02, 0.4, 0.5, gold, w / 2 - 0.47, 0.1, -2.9, { shadow: false });
    many(K, new THREE.SphereGeometry(1, 12, 8), K.std({ color: '#E8861E', roughness: 0.5 }), [[w / 2 - 0.25, 0.69, -2.85, 0.04], [w / 2 - 0.3, 0.69, -2.93, 0.04], [w / 2 - 0.22, 0.69, -2.97, 0.04], [w / 2 - 0.27, 0.75, -2.91, 0.038]]);
    for (const dz of [-0.24, 0.24]) { K.cyl(0.018, 0.022, 0.16, red, w / 2 - 0.3, 0.65, -2.9 + dz, { seg: 10 }); K.cyl(0.012, 0.012, 0.03, K.std({ color: '#FF6A3A', emissive: '#FF4A1A', emissiveIntensity: 2.2 }), w / 2 - 0.3, 0.81, -2.9 + dz, { seg: 8, shadow: false }); }
    K.cyl(0.04, 0.035, 0.06, gold, w / 2 - 0.2, 0.65, -2.9, { seg: 12 }); for (let k = 0; k < 3; k++) K.cyl(0.0015, 0.0015, 0.16, K.std({ color: '#7A2A1A', roughness: 0.8 }), w / 2 - 0.2 + (k - 1) * 0.008, 0.68, -2.9, { seg: 3, shadow: false }); }
  K.potted(w / 2 - 0.4, d / 2 - 0.5, 0.9, { pot: '#2E5E4A' });
  K.clock(w / 2 - 0.01, 2.55, -0.4, -PI / 2);
  // (steam off the stock pots, the pass's bowls and Det. Doug's bowl: one instanced draw, turned to the lens by the set)
  const st = steam(K, [...[-0.8, 0.5, 1.8].map((z) => ({ at: [-w / 2 + 0.55, 1.36, z], w: 0.34, h: 0.9, n: 3, spread: 0.2 })), { at: [-0.7, 1.06, -0.56], w: 0.12, h: 0.36, n: 3, spread: 0.04 }, { at: [-0.79, 1.49, 2.6], w: 0.12, h: 0.3, n: 2 }, { at: [-0.8, 1.49, 2.95], w: 0.12, h: 0.3, n: 2 }], { k: 0.5 });
  // (integrator, s2 loop 2: places owns the counter's dressing and cinema its light; the second sconce moved from z 1.3 to
  // 2.3, off the places crew's photo-menu lightbox (z -1.45..1.95) on the same wall, between it and the founder's photo)
  // (hws2q2 cinema, 04: the room had been lit flat, no falloff anywhere and the bowls clipped to white. Two brass wall
  // lamps on the dining wall, the wall behind the men from the kitchen: a warm pool down the plaster from each and the
  // corners between them falling off; the sky fill lower so the practicals read; the bowls a glazed off-white)
  const sconceM = K.std({ color: '#FFE6C0', emissive: '#FFC27A', emissiveIntensity: ph.mood === 'night' ? 1.6 : 0.9, roughness: 0.6 });
  for (const z of [-1.7, 2.3]) { K.box(0.06, 0.16, 0.12, M.brass, w / 2 - 0.03, 1.88, z, { shadow: false }); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.18, 14, 1, true), sconceM); sh.position.set(w / 2 - 0.16, 2.02, z); K.group.add(sh); }
  return out(ph, {
    light: { sun: { from: [2, 7, -13], to: [0, 0, 0], ext: 6 }, windowK: 0.8, hemiK: 0.32,
      spots: [-1.7, 2.3].map((z) => ({ at: [w / 2 - 0.2, 2.05, z], to: [w / 2 - 0.05, 0.6, z], k: 9, color: '#FFB266', dist: 3.2, angle: 1.0, pen: 0.85 })),
      points: [-2.4, -0.8, 0.8, 2.4].map((z) => ({ at: [0.6, h - 0.8, z], k: 1.2, color: '#FFC27A', dist: 4 })).concat([{ at: [-w / 2 + 0.6, 2.2, 0.6], k: 1.4, color: '#FFE0B0', dist: 4 }]) },
    key: 1.4,
    marks: { counter: [-0.7, 0.985, 0.6], stool: [-0.05, 0.75, -0.55], stool2: [-0.05, 0.75, 0.3], kitchen: [-w / 2 + 0.55, 1.2, 0.6], door: [1.55, 1.2, -d / 2], table: [1.4, 0.75, 0.3], pass: [-0.8, 1.41, 2.75] },
    shots: { wide: { pos: [1.5, 1.65, 3.4], look: [-0.9, 1.15, -1.6], fov: 55 }, phone: { pos: [1.2, 1.55, 2.2], look: [-1.0, 1.1, -1.2], fov: 68 } },
    tick: (dt, t, S) => st.tick(dt, t, S?.cam),
  });
}

// City Hall's rotunda as a hearing's room (the master prompt: a fictional municipal hearing): the marble floor, the
// colonnade round it, the grand staircase going up at the back (-z), the light from high windows; the dais at the foot
// of the stairs with its table, microphones and blank placards, a lectern for the public, rows of folding chairs, the
// press's cameras on tripods, a banner of the hearing's own words; officers stand along the right (marks)
function cityHallRotunda(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 22, d = 24, h = 13;
  const marble = K.surf(SURF.marble('#D8CDB8', '#6E6252', 401), [6, 6], { roughness: 0.16 }); // (hwsr places-2: stone, veined, not white plaster) marble.envMapIntensity = 1.2;
  const stone = K.surf(SURF.marble('#D6CCB6', '#8A7C66', 405), [5, 2.5], { roughness: 0.4 }), stoneM = K.surf(SURF.marble('#DCD2BE', '#9A8C74', 406), [2, 2], { roughness: 0.5 });
  K.room({ w, d, h, floor: marble, wall: stone, ceiling: K.std({ color: '#D8CFBC', roughness: 0.8 }), skirting: K.std({ color: '#8C8270', roughness: 0.5 }), crown: stoneM, panels: false, ao: 0.3,
    holes: [{ wall: 'left', x: 0, y: 7, w: 6, h: 4.5 }, { wall: 'right', x: 0, y: 7, w: 6, h: 4.5 }] });
  for (const s of [-1, 1]) timeWindow(K, ph, { x: s * w / 2, z: 0, ry: s < 0 ? PI / 2 : -PI / 2, y: 7, w: 6, h: 4.5, seed: 403 + s, out: 14, high: true, frameM: K.std({ color: '#3A3A36', roughness: 0.4, metalness: 0.6 }), mullions: 3, sill: false });
  // the colonnade: a ring of columns on their plinths, the entablature over them, the gallery's balustrade
  const col = K.std({ color: '#EDE6D6', roughness: 0.55 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, R = 9.2, x = Math.sin(a) * R, z = Math.cos(a) * R * 0.95; if (z < -6.5 && Math.abs(x) < 4) continue; K.box(1.2, 0.5, 1.2, stoneM, x, 0, z); K.cyl(0.42, 0.48, 7.6, col, x, 0.5, z, { seg: 18 }); K.box(1.1, 0.4, 1.1, stoneM, x, 8.1, z); }
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.6, 6, 48), stoneM); ring.rotation.x = PI / 2; ring.scale.set(1, 0.95, 1.2); ring.position.y = 8.9; K.group.add(ring); }
  // the grand staircase at the back: a wide flight up to a landing, its balustrades
  for (let i = 0; i < 14; i++) K.box(7.6 - i * 0.12, 0.17, 0.38, stoneM, 0, i * 0.17, -6.4 - i * 0.38);
  K.box(9, 2.38, 3.2, stoneM, 0, 0, -12.0 + 1.6 - 0.2);
  for (const s of [-1, 1]) { const b = K.box(0.35, 1.0, 5.6, stoneM, s * 3.95, 0, -9.0); b.rotation.x = 0.42; b.position.y = 1.7; }
  // (high up: the gallery's arches as dark recesses, the dome's soft light from above)
  for (let i = -2; i <= 2; i++) K.box(2.6, 4.2, 0.2, K.std({ color: '#5A5448', roughness: 0.8 }), i * 3.6, 9.4, -d / 2 + 0.12, { shadow: false });
  K.cyl(6, 6, 0.1, K.std({ color: '#FFF6E2', emissive: '#FFF0D0', emissiveIntensity: 1.2 }), 0, h - 0.12, 0, { seg: 48, shadow: false });
  // the dais at the stairs' foot: a long table draped in navy, its microphones and placards (blank), chairs behind
  const navy = K.std({ color: '#1E2A44', roughness: 0.85 });
  K.box(8.4, 0.3, 2.6, K.std({ color: '#3A3A44', roughness: 0.7 }), 0, 0, -4.6); K.box(7.2, 0.78, 0.9, navy, 0, 0.3, -4.6);
  // (hwsr places-2: the dais's front a curved wood panel (walnut, its rails), blank brass nameplates along it, the Chair's
  // seat in the middle a step higher)
  { const R = 9.0, arc = 0.82, pan = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.95, 48, 1, true, -arc / 2, arc), K.std({ color: '#4A2E1C', roughness: 0.45, side: THREE.DoubleSide })); pan.position.set(0, 0.3 + 0.475, -4.6 - R + 0.62); pan.rotation.y = 0; pan.castShadow = true; pan.receiveShadow = true; K.group.add(pan);
    for (const y of [0.34, 1.2]) { const rl = new THREE.Mesh(new THREE.TorusGeometry(R + 0.02, 0.025, 6, 48, arc), M.brass); rl.rotation.x = PI / 2; rl.rotation.z = PI / 2 - arc / 2; rl.position.set(0, y, -4.6 - R + 0.62); K.group.add(rl); }
    for (let i = 0; i < 7; i++) { const t = -arc / 2 + 0.05 + (i / 6) * (arc - 0.1), x = Math.sin(t) * (R + 0.04), z = -4.6 - R + 0.62 + Math.cos(t) * (R + 0.04); const np = K.box(0.36, 0.08, 0.015, M.brass, x, 0.98, z, { shadow: false }); np.rotation.y = t; }
    K.chair(0, -5.55, 0, M.walnut, K.std({ color: '#5A1E24', roughness: 0.6 })).scale.set(1.15, 1.25, 1.15); }
  for (let i = 0; i < 7; i++) { const x = -3.0 + i; K.chair(x, -5.4, 0, M.walnut, K.std({ color: '#1E1E24', roughness: 0.6 })); K.cyl(0.006, 0.006, 0.28, M.black, x, 1.08, -4.45, { rx: 0.4 }); K.cyl(0.03, 0.04, 0.02, M.black, x, 1.08, -4.5); K.box(0.32, 0.1, 0.01, M.white, x - 0.25, 1.08, -4.18); }
  // the lectern for the public, its microphone; the banner over the dais
  { const G = K.grp(0, 0, -1.6, PI); K.box(0.7, 1.1, 0.5, M.walnut, 0, 0, 0, { parent: G }); K.box(0.8, 0.05, 0.55, M.walnut, 0, 1.1, 0.04, { parent: G }).rotation.x = -0.2; K.cyl(0.006, 0.006, 0.36, M.black, 0, 1.12, -0.1, { parent: G, rx: 0.5 }); }
  K.box(8.0, 1.0, 0.04, K.std({ map: sign(K, [{ t: 'PUBLIC HEARING', font: '700 92px Georgia, serif' }, { t: 'Neighborhood Safety, Redevelopment and Security Contracts', font: 'italic 46px Georgia' }], { w: 1600, h: 220, bg: '#1E2A44', fg: '#E8E2D4' }) }), 0, 3.0, -5.95, { shadow: false });
  // the rows of folding chairs, the public in them (marks), the aisle down the middle; the press's cameras at the back
  const fold = [], legs = []; for (let rw = 0; rw < 6; rw++) for (let c = 0; c < 10; c++) { const x = (c < 5 ? -5.2 : 1.0) + (c % 5) * 0.85, z = 0.6 + rw * 1.0; fold.push([x, 0.45, z, 0.46, 0.04, 0.42, 0, '#3A3A40']); fold.push([x, 0.72, z + 0.2, 0.44, 0.38, 0.03, 0, '#3A3A40']); legs.push([x, 0.22, z, 0.42, 0.44, 0.36, 0, '#6E6E74']); }
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.45, metalness: 0.4 }), fold); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.5, metalness: 0.5 }), legs.map((l) => [l[0], l[1], l[2], 0.03, 0.44, 0.4, 0, l[7]]));
  for (let i = 0; i < 2; i++) { const G = K.grp(-6.2 + i * 12.4, 0, 6.2, PI + (i ? -0.5 : 0.5)); for (let k = 0; k < 3; k++) { const a = (k / 3) * 2 * PI; K.cyl(0.012, 0.012, 1.45, M.black, Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25, { parent: G, rx: Math.cos(a) * 0.17, rz: -Math.sin(a) * 0.17 }); } K.box(0.25, 0.3, 0.5, M.black, 0, 1.45, 0, { parent: G, r: 0.03 }); at(K.cyl(0.07, 0.07, 0.2, M.black, 0, 1.6, -0.3, { parent: G, rx: PI / 2 }), 1.6); }
  // (stanchions with velvet rope, flags' poles without flags, potted palms)
  // (hwsr places-2, s3 06: slim brass stanchion posts (a weighted base, a thin post, a ball top), not fat gold cones)
  for (let i = 0; i < 6; i++) { const x = -4 + i * 1.6; K.cyl(0.13, 0.15, 0.04, M.brass, x, 0, -2.6, { seg: 20 }); K.cyl(0.018, 0.018, 0.92, M.brass, x, 0.04, -2.6, { seg: 10 }); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass); bl.position.set(x, 0.98, -2.6); K.group.add(bl); } for (let i = 0; i < 5; i++) { at(K.cyl(0.02, 0.02, 1.6, K.std({ color: '#7A1F1F', roughness: 0.9 }), -3.2 + i * 1.6, 0.8, -2.6, { rz: PI / 2 }), 0.82); }
  for (const x of [-5.6, 5.6]) K.potted(x, -4.6, 1.8, { pot: '#3A3A36', h: 0.6 });
  // (hwsr places-2, s3 06: a column of daylight from the dome onto the lectern's ground: a soft additive shaft, its pool on the floor)
  { const [c, x] = cv(64, 256), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,246,220,0.0)'); g.addColorStop(0.15, 'rgba(255,246,220,0.22)'); g.addColorStop(1, 'rgba(255,246,220,0.12)'); x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, h - 0.2, 24, 1, true), new THREE.MeshBasicMaterial({ map: K.tex(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); shaft.position.set(0, (h - 0.2) / 2, -1.8); shaft.rotation.z = 0.06; shaft.userData.keep = true; K.group.add(shaft);
    const [pc, px] = cv(128, 128), pg = px.createRadialGradient(64, 64, 4, 64, 64, 64); pg.addColorStop(0, 'rgba(255,240,210,0.45)'); pg.addColorStop(1, 'rgba(255,240,210,0)'); px.fillStyle = pg; px.fillRect(0, 0, 128, 128);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: K.tex(pc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pool.rotation.x = -PI / 2; pool.position.set(0.3, 0.012, -1.8); pool.userData.keep = true; K.group.add(pool); }
  // (hwsr places-2, s3 06: the hearing full: the public seated on the folding chairs (instanced: a torso, a head, its hair;
  // their clothes and skins varied), a standing row at the back round Jake's mark; every seat within 1 m of a person's mark
  // left empty (the hearing's and Park's), the aisle clear. Five draws)
  if (def.crowd !== false) { const marks = [[-1, 7.2], [-1.4, -1.2], [1.4, -1.2], [0, -1.6], [6.6, -2], [7.4, -2], [0.8, 3], [-0.1, 3]], clear = (x, z) => marks.every(([mx, mz]) => Math.hypot(x - mx, z - mz) > 1.0);
    const seats = []; for (let rw = 0; rw < 6; rw++) for (let c = 0; c < 10; c++) { const x = (c < 5 ? -5.2 : 1.0) + (c % 5) * 0.85, z = 0.6 + rw * 1.0; if (clear(x, z)) seats.push([x, z, false]); }
    for (let i = 0; i < 12; i++) { const x = -6.0 + i * 1.0 + ((i * 37) % 7) * 0.04, z = 7.0 + ((i * 13) % 5) * 0.08; if (clear(x, z) && Math.abs(x + 1) > 1.3) seats.push([x, z, true]); }
    const r = K.rng(4071), n = seats.length, IM = (g, m, col) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = false; o.receiveShadow = true; if (col) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); o.userData.keep = true; K.group.add(o); return o; };
    const bodies = IM(torsoGeo(), K.std({ color: '#FFFFFF', roughness: 0.9 }), true), heads = IM(new THREE.SphereGeometry(0.105, 12, 10), K.std({ color: '#FFFFFF', roughness: 0.7 }), true), hair = IM(new THREE.SphereGeometry(0.112, 10, 8, 0, 2 * PI, 0, PI * 0.55), K.std({ color: '#FFFFFF', roughness: 0.85 }), true), legs = IM(new THREE.BoxGeometry(0.34, 1, 0.2), K.std({ color: '#FFFFFF', roughness: 0.85 }), true);
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at2 = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
    const SKIN = ['#F1C9A5', '#E0AC86', '#C68B62', '#A86F4B', '#8A5639', '#6B3F28', '#F4D3B8', '#D9A07A'], CLOTH = ['#1F2A44', '#3B3B3B', '#7A1F2B', '#2E5E4A', '#C9C2B4', '#1C1C1E', '#3E6E8E', '#8C5A3A', '#B8432E', '#5A4A7A', '#E8E2D4'], HAIR = ['#1A1410', '#2B1D14', '#4A3222', '#6B4A2E', '#A07A4A', '#7A7A7A', '#0E0E0E'];
    seats.forEach(([x, z, stand], k) => { const by = stand ? 1.2 : 0.76, hy = by + 0.58 + (r() - 0.5) * 0.05, dx = (r() - 0.5) * 0.06, gs = 0.9 + r() * 0.25, yaw = PI + (r() - 0.5) * 0.35 + (stand ? 0 : x * -0.02);
      bodies.setMatrixAt(k, mx.compose(at2.set(x + dx, by, z + 0.02), q.setFromEuler(e.set((r() - 0.5) * 0.08, yaw, 0)), sc.set(gs, 0.95 + r() * 0.12, gs)));
      heads.setMatrixAt(k, mx.compose(at2.set(x + dx, hy, z), q.identity(), sc.set(0.95, 1.1, 1))); hair.setMatrixAt(k, mx.compose(at2.set(x + dx, hy + 0.01, z + 0.015), q.setFromEuler(e.set(-0.35, 0, 0)), sc.set(1, 1, 1)));
      legs.setMatrixAt(k, stand ? mx.compose(at2.set(x + dx, 0.45, z), q.setFromEuler(e.set(0, yaw, 0)), sc.set(gs, 0.9, 1)) : mx.compose(at2.set(x + dx, 0.5, z - 0.2), q.setFromEuler(e.set(0, yaw, 0)), sc.set(gs, 0.12, 2.0)));
      const cl = CLOTH[Math.floor(r() * CLOTH.length)]; bodies.setColorAt(k, col.set(cl).multiplyScalar(0.7 + r() * 0.3)); heads.setColorAt(k, col.set(SKIN[Math.floor(r() * SKIN.length)])); hair.setColorAt(k, col.set(HAIR[Math.floor(r() * HAIR.length)])); legs.setColorAt(k, col.set(['#2A2C30', '#3A3A3E', '#4A4A52', '#2E3A4A'][k % 4])); });
    for (const o of [bodies, heads, hair, legs]) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; } void hide; }
  return out(ph, {
    light: { sun: { from: [-14, 18, 4], to: [0, 0, -2], ext: 14, kScale: 0.72 }, hemiScale: 0.85, windowK: 0.5, rects: 2,   // (r57, the owner's 35/36.webp and s3-06/08: the rotunda read white on white at 10:00 and 11:40: the fill and sun down a quarter, the stone keeps its tone)
   
      points: [{ at: [0, h - 1.5, 0], k: 4.0, color: '#FFF4E0', dist: 22 }, { at: [0, 3.2, -4.2], k: 1.6, color: '#FFE8C8', dist: 7 }, { at: [0, 2.5, 4], k: 1.2, color: '#FFE8C8', dist: 9 }] },
    key: 1.5, env: 0.6,
    marks: { lectern: [0, 1.2, -1.6], dais: [0, 1.1, -4.6], back: [-1.0, 0, 7.2], officers: [6.6, 0, -2.0], stairs: [0, 2.4, -10.5], aisle: [-0.1, 0, 3.0] },
    shots: { wide: { pos: [-2.4, 1.75, 8.6], look: [0.6, 2.2, -5.0], fov: 55 }, phone: { pos: [-1.3, 1.7, 6.2], look: [0.3, 2.4, -6.0], fov: 66 } },
  });
}

// the Bay from a glass house on the hill: the water at the hour, its far hills, a bridge's towers and cables against
// the sky, sails by day, the lights round the shore at dusk and after; one canvas
function bayView(ph, seed = 411) {
  const [c, x] = cv(2048, 1024), r = (() => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const sky = ph.sky || (ph.mood === 'night' ? ['#04060E', '#0E1630', '#2A2440'] : ph.phase === 'golden' ? ['#5F8FC9', '#E3C29A', '#F6D8AE'] : ['#4E8CD8', '#8DBCEB', '#DCE9F5']);
  const g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, sky[0]); g.addColorStop(0.6, sky[1]); g.addColorStop(1, sky[2]); x.fillStyle = g; x.fillRect(0, 0, 2048, 560);
  const lit = ph.lit, dark = ph.mood === 'night';
  // (r57, the owner's 56.webp: Day Four's party at 20:3x had a flat violet card behind the terrace. Within the hour after
  // the June sunset (20:35) the west keeps its afterglow: a band of amber and rose low over the hills, fading up into the
  // blue; past 21:40 the sky is night)
  if (dark && ph.hour != null && ph.hour > 19.8 && ph.hour < 21.7) { const k = Math.max(0, Math.min(1, (21.7 - ph.hour) / 1.2)), ag = x.createLinearGradient(0, 240, 0, 560);
    ag.addColorStop(0, 'rgba(60,70,140,0)'); ag.addColorStop(0.55, `rgba(150,90,120,${0.35 * k})`); ag.addColorStop(1, `rgba(255,150,90,${0.6 * k})`); x.fillStyle = ag; x.fillRect(0, 240, 2048, 320); }
  // (the far hills, a darker range, the water)
  x.fillStyle = dark ? '#0C1018' : ph.phase === 'golden' || ph.phase === 'dawn' ? '#7A6A74' : '#8A9AA6'; x.beginPath(); x.moveTo(0, 560); for (let i = 0; i <= 32; i++) x.lineTo(i * 64, 470 - Math.sin(i * 0.5 + 1) * 30 - r() * 22); x.lineTo(2048, 560); x.fill();
  x.fillStyle = dark ? '#080A10' : '#5A6A62'; x.beginPath(); x.moveTo(1100, 560); for (let i = 0; i <= 15; i++) x.lineTo(1100 + i * 64, 500 - Math.sin(i * 0.7) * 26 - r() * 10); x.lineTo(2048, 560); x.fill();
  const wg = x.createLinearGradient(0, 560, 0, 1024); wg.addColorStop(0, dark ? '#10182A' : ph.phase === 'golden' || ph.phase === 'dusk' ? '#C88A6A' : '#5E86A8'); wg.addColorStop(1, dark ? '#05070C' : '#2A4A62'); x.fillStyle = wg; x.fillRect(0, 560, 2048, 464);
  for (let i = 0; i < 260; i++) { x.fillStyle = dark ? `rgba(255,210,150,${r() * 0.25})` : `rgba(255,255,255,${r() * 0.18})`; x.fillRect(r() * 2048, 570 + r() * 450, 20 + r() * 60, 2); }
  // (a bridge: two towers and the cables' sag, low on the left)
  const tw = dark ? '#1A1416' : '#A8483A'; x.strokeStyle = tw; x.fillStyle = tw; for (const tx of [260, 720]) { x.fillRect(tx - 7, 330, 6, 240); x.fillRect(tx + 7, 330, 6, 240); for (const yy of [350, 420, 490]) x.fillRect(tx - 7, yy, 20, 5); }
  x.lineWidth = 3; x.beginPath(); x.moveTo(0, 470); x.quadraticCurveTo(130, 450, 263, 334); x.quadraticCurveTo(490, 520, 723, 334); x.quadraticCurveTo(860, 450, 980, 500); x.stroke(); x.fillRect(0, 520, 1000, 7);
  if (lit) { for (let i = 0; i < 40; i++) { x.fillStyle = '#FFD58A'; x.fillRect(i * 25, 522, 3, 3); } for (let i = 0; i < 400; i++) { x.fillStyle = r() < 0.7 ? '#FFD58A' : '#CFE3FF'; x.globalAlpha = 0.5 + r() * 0.5; x.fillRect(r() * 2048, 470 + r() * 80, 2, 2); } x.globalAlpha = 1; x.fillStyle = '#FF3A2A'; for (const tx of [263, 723]) x.fillRect(tx, 326, 5, 5); }
  if (!dark) for (let i = 0; i < 7; i++) { const sx = 300 + r() * 1600, sy = 620 + r() * 260; x.fillStyle = '#F4F2EC'; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 14, sy - 46); x.lineTo(sx + 20, sy); x.fill(); }
  if (ph.veil) { x.fillStyle = `rgba(205,211,215,${ph.veil * 0.6})`; x.fillRect(0, 300, 2048, 724); }
  return c;
}
// the glass house above the Bay, its reception: floor-to-ceiling glass at -z over the water at the hour (Day Four: the
// Bay at dusk), polished concrete, white sofas, a linear fire, a bar with champagne flutes in rows and a tray of them on
// a stand (it falls: the tray that saves him), cocktail tables, art; the terrace door half open on the left (the three
// voices through it), the terrace and its glass rail beyond; the drive and the way out at +z
function glassHouseReception(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 15, d = 10, h = 3.8;
  const conc = K.surf(SURF.concrete('#B8B4AC', 421), [5, 4], { roughness: 0.22 }); conc.envMapIntensity = 1.3;
  K.room({ w, d, h, floor: conc, wall: K.std({ color: '#F2F0EA', roughness: 0.85 }), ceiling: K.std({ color: '#F4F2EE', roughness: 0.9 }), skirting: null, crown: null, panels: false, ao: 0.3,
    holes: [{ wall: 'back', x: 0, y: 0, w: 14.9, h: 3.75 }, { wall: 'left', x: 1.5, y: 0, w: 3.2, h: 2.9 }] });
  // the glass wall: the Bay (one view, a few metres out), slim black mullions, the glass faintly catching the room
  const bay = soften(bayView(ph), { blur: 2.5, haze: ph.mood === 'night' ? 0.04 : 0.1, tint: ph.mood === 'night' ? '40,44,70' : '205,214,222' });
  const view = K.std({ map: K.tex(bay), emissive: '#FFFFFF', emissiveMap: K.tex(bay), emissiveIntensity: ph.mood === 'night' ? 0.9 : 0.85, roughness: 1 });
  K.plane(64, 32, view, 0, 4.5, -d / 2 - 22, {}); K.window({ x: 0, z: -d / 2, y: 0, w: 14.9, h: 3.75, city: false, frameM: K.std({ color: '#111214', roughness: 0.3, metalness: 0.7 }), mullions: 5, sill: false, light: 1 });
  // the terrace beyond the glass and through the door: its deck, the glass rail, a heater, two figures' marks
  const deck = K.std({ color: '#6E5A48', roughness: 0.7 }); K.box(16, 0.1, 5, deck, 0, -0.1, -d / 2 - 2.5); K.box(6, 0.1, 9, deck, -w / 2 - 3, -0.1, 0.5);
  K.box(16, 1.05, 0.04, K.std({ color: '#CFE0EA', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0, -d / 2 - 4.9, { shadow: false }); K.box(16, 0.04, 0.08, M.steel, 0, 1.05, -d / 2 - 4.9);
  K.box(0.04, 1.05, 9, K.std({ color: '#CFE0EA', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }), -w / 2 - 5.9, 0, 0.5, { shadow: false });
  { const H = K.grp(-w / 2 - 2.2, 0, -1.0); K.cyl(0.05, 0.2, 2.2, M.steel, 0, 0, 0, { parent: H }); K.cyl(0.45, 0.1, 0.22, M.steel, 0, 2.2, 0, { parent: H }); K.bulb(0, 2.0, 0, 0.08, '#FF8A3A', 4, H);
 }
  // (the terrace door: a slider, half open, its frame black)
  { const G = K.grp(-w / 2 + 0.02, 0, -1.5, PI / 2); K.box(3.3, 0.06, 0.12, M.black, 0, 2.9, 0, { parent: G }); for (const s of [-1, 1]) K.box(0.06, 2.9, 0.12, M.black, s * 1.63, 0, 0, { parent: G });
    const pane = K.std({ color: '#CFE0EA', roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false }); K.box(1.6, 2.86, 0.03, pane, -0.78, 0, 0.04, { parent: G, shadow: false }); K.box(1.6, 2.86, 0.03, pane, -0.35, 0, -0.04, { parent: G, shadow: false });
    K.box(0.05, 2.86, 0.06, M.black, 0.45, 0, -0.04, { parent: G }); }
  // (hwsr places-2, S4-P9: a sheer full-height curtain gathered at the slider's inner side over its fixed pane, 0.25 m in from
  // the glass (no fight with the panes), its folds deep enough for Jake to stand in; the deck's string lights on a catenary
  // and two uplights, so the three on the terrace read at 20:50 through the open gap)
  { const sheer = K.std({ color: '#F4F0E8', roughness: 0.95, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), fl = [];
    K.box(0.04, 0.04, 3.4, M.black, -w / 2 + 0.28, h - 0.12, -0.9);
    for (let i = 0; i < 9; i++) fl.push([-w / 2 + 0.25 + (i % 2) * 0.09, (h - 0.14) / 2, -0.15 - i * 0.09, 0.07, (h - 0.14) / 2, 0.05, 0, '#F4F0E8']);
    many(K, new THREE.CylinderGeometry(1, 1.15, 2, 12, 1, true), sheer, fl, { shadow: false });
    const bulb = K.std({ color: '#FFF2D0', emissive: '#FFD890', emissiveIntensity: 3.2 }), bl = [];
    for (const [z0, z1] of [[-4.0, 4.4]]) for (let i = 0; i <= 18; i++) { const t = i / 18, zz = z0 + (z1 - z0) * t, sag = Math.sin(t * PI) * 0.45; bl.push([-w / 2 - 5.6, 2.5 - sag, zz, 0.035, 0.05, 0.035, 0, '#FFF2D0']); bl.push([-w / 2 - 0.4, 2.7 - sag * 0.8, zz, 0.035, 0.05, 0.035, 0, '#FFF2D0']); }
    many(K, new THREE.SphereGeometry(1, 8, 6), bulb, bl, { shadow: false });
    for (const sx of [-5.6, -0.4]) for (const zz of [-4.0, 4.4]) K.cyl(0.03, 0.03, 2.7, M.black, -w / 2 + sx, 0, zz, { seg: 6 });
    for (const zz of [-2.6, 0.9]) { K.cyl(0.07, 0.08, 0.1, M.black, -w / 2 - 5.4, 0, zz, { seg: 10 }); K.cyl(0.05, 0.05, 0.01, K.std({ color: '#FFF0D0', emissive: '#FFD8A0', emissiveIntensity: 3 }), -w / 2 - 5.4, 0.1, zz, { seg: 10, shadow: false }); } }
  // the bar along the right: white stone, the flutes in rows, the champagne in buckets, the tray on its stand
  const stone = K.surf(SURF.marble('#F4F2EE', '#B8B0A4', 423), [2, 1], { roughness: 0.1 });
  K.box(0.8, 1.05, 5, stone, w / 2 - 1.4, 0, 0.6); K.box(0.9, 0.04, 5.1, stone, w / 2 - 1.4, 1.05, 0.6);
  const flutes = []; for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) flutes.push([w / 2 - 1.6 + k * 0.08, 1.15, -1.2 + i * 0.1, 0.028, 0.11, 0.028, 0, '#F2E8C0']);
  for (let i = 0; i < 12; i++) flutes.push([-3.6 + (i % 4) * 0.12, 1.08, 3.2 + Math.floor(i / 4) * 0.12, 0.028, 0.11, 0.028, 0, '#F2E8C0']);
  many(K, new THREE.CylinderGeometry(1, 0.35, 2, 10), K.std({ roughness: 0.05, transparent: true, opacity: 0.6, emissive: '#FFE8B0', emissiveIntensity: 0.15 }), flutes, { shadow: false });
  for (const z of [1.2, 2.4]) { K.cyl(0.13, 0.11, 0.24, M.chrome, w / 2 - 1.4, 1.09, z, { seg: 20 }); K.cyl(0.04, 0.045, 0.32, K.std({ color: '#1E3A22', roughness: 0.1 }), w / 2 - 1.4, 1.2, z, { seg: 12 }); }
  { const S = K.grp(-3.45, 0, 3.32); for (let k = 0; k < 3; k++) { const a = (k / 3) * 2 * PI; K.cyl(0.012, 0.012, 0.96, M.brass, Math.sin(a) * 0.16, 0, Math.cos(a) * 0.16, { parent: S, rx: Math.cos(a) * 0.12, rz: -Math.sin(a) * 0.12 }); } K.cyl(0.32, 0.32, 0.02, M.chrome, 0, 0.98, 0, { parent: S, seg: 28 }); }
  // the lounge: white sofas round a low table on a pale rug, the linear fire in the wall at +z, art, sculpture plinths
  const white = K.std({ color: '#EEEAE2', roughness: 0.95 });
  K.sofa(-2.0, 1.6, PI, 3.0, white); K.sofa(1.8, 0.2, -PI / 2, 2.4, white); K.box(1.6, 0.35, 0.9, K.std({ color: '#2A2A2C', roughness: 0.2 }), -1.2, 0, 0.2, { r: 0.02 }); K.blob(-1.0, 0.8, 4.6, 3.6, 0.35);
  K.rug(5, 3.6, -1.0, 0.8, '#D8D2C4', '#B8AE9A', 425);
  { K.box(4.0, 0.5, 0.25, K.std({ color: '#1A1A1C', roughness: 0.4 }), 0, 0.5, d / 2 - 0.15); K.box(3.6, 0.22, 0.04, K.std({ color: '#2A0A04', emissive: '#FF7A2A', emissiveIntensity: 1.1 }), 0, 0.64, d / 2 - 0.29, { shadow: false }); }
  // (hwfix3, the owner's 45.webp: "a hot orange glow, fire-like, at Mercer's crotch": the linear fire at hip height behind
  // whoever stands at the lounge's far side, at 3x emissive and its own 1.4 orange lamp a metre off their legs, bloomed
  // round their jeans. The flame a glow, not a lamp (1.1), its light a third and up at the shelf, off the people's legs)
  K.frame(painting(427, ['#1E2A44', '#E8E2D4', '#C9A45A', '#8C3B2E']), 2.6, 1.6, 4.2, 2.6, d / 2 - 0.03, PI, M.black);
  for (const [x, z] of [[4.8, -2.8], [-5.8, 3.4]]) { K.box(0.5, 1.0, 0.5, white, x, 0, z); K.cyl(0.15, 0.22, 0.5, K.std({ color: '#2A2A2C', roughness: 0.15, metalness: 0.6 }), x, 1.0, z, { seg: 16 }); }
  // the cocktail tables standing, the caterers' marks; the downlights' row
  for (const [x, z] of [[-4.6, -2.6], [-1.6, -3.2], [2.0, -2.8], [4.4, 2.6]]) { K.cyl(0.32, 0.32, 0.03, white, x, 1.08, z, { seg: 24 }); K.cyl(0.03, 0.03, 1.08, M.chrome, x, 0, z); K.cyl(0.24, 0.24, 0.02, M.chrome, x, 0, z, { seg: 20 }); K.blob(x, z, 0.8, 0.8, 0.3); }
  for (let i = -3; i <= 3; i++) K.cyl(0.08, 0.08, 0.02, K.std({ color: '#FFFFFF', emissive: '#FFE8C8', emissiveIntensity: 2 }), i * 2, h - 0.02, -1.0, { seg: 14, shadow: false });
  return out(ph, {
    // (r59, the lead on the terrace at night: the men keyed by the heat lamp, its light the terrace's own point, warmer and
    // stronger after dark (a light added here blacked the set: it is at the most its lights can be))
    light: { sun: { from: [-10, 4, -16], to: [0, 0, 0], ext: 10, kScale: 1.1 }, windowK: 1.0, rects: 1,
      points: [-4, 0, 4].map((x) => ({ at: [x, h - 0.4, -1], k: ph.mood === 'night' ? 1.6 : 0.6, color: '#FFE8C8', dist: 7 })).concat([{ at: [0, 1.3, d / 2 - 0.3], k: 0.45, color: '#FF8A3A', dist: 3 }, { at: [w / 2 - 1.4, 2.4, 0.6], k: 1.0, color: '#FFE2B8', dist: 5 }, { at: [-w / 2 - 3.0, 2.3, -1.0], k: ph.mood === 'night' ? 7 : 1.3, color: ph.mood === 'night' ? '#FF9A50' : '#FFD090', dist: ph.mood === 'night' ? 7 : 6 }]) },
    key: 1.4, env: 0.55,
    marks: { curtain: [-w / 2 + 0.55, 0, -0.5], terraceMercer: [-9.8, 0, -2.4], terraceDoug: [-10.6, 0, -0.8], terracePrice: [-9.2, 0, 0.2], terrace: [-w / 2 - 1.5, 1.2, -1.5], door: [-w / 2 + 0.2, 1.2, -1.5], bar: [w / 2 - 1.4, 1.1, 0.6], tray: [-3.45, 1.0, 3.32], lounge: [-1.0, 0.9, 0.8], glass: [0, 1.6, -d / 2], exit: [0, 1.2, d / 2] },
    shots: { wide: { pos: [5.6, 1.7, 3.6], look: [-3.0, 1.3, -3.2], fov: 56 }, phone: { pos: [2.4, 1.6, 3.8], look: [-4.6, 1.2, -1.8], fov: 66 }, terrace: { pos: [-3.4, 1.55, 0.4], look: [-w / 2 - 1.8, 1.4, -1.6], fov: 48 } },
  });
}

// a hospital room (fictional: Bay Mercy): the bed with its rails and the white blanket, the monitor's green line, the
// drip on its pole, the curtain on its track, the visitor's chair, the window (Victor turns his face to it) at the
// hour, a board with the day's nurse, a tray table and its cup, the door to the corridor at +z
function hospitalRoom(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 11.0, d = 5.2, h = 2.8; // (hwsr places-2: a six-bed ward on the fourth floor, not a single room)
  K.room({ w, d, h, floor: K.surf(SURF.tiles('#D8D6CE', '#B8C4C8', 10, 431, 0.08), [3, 3], { roughness: 0.25 }), wall: K.std({ color: '#E2E6E2', roughness: 0.8 }), wallBack: K.std({ color: '#C9D8D4', roughness: 0.8 }), ceiling: M.white, skirting: K.std({ color: '#8A9A96', roughness: 0.5 }), crown: null,
    holes: [{ wall: 'back', x: 0.5, y: 0.8, w: 2.2, h: 1.6 }], lightsAt: [[0, 0.4], [-3.6, 0.4], [3.6, 0.4]], ao: 0.35 });
  // (the window's view: a concrete parking structure across the way at morning light, its decks' openings with cars in them,
  // a gull on the roof's edge)
  { const [c, x] = cv(1024, 512), r = K.rng(4331), sky = x.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#9AB8D4'); sky.addColorStop(1, '#E8E0D0'); x.fillStyle = sky; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#B8B4AA'; x.fillRect(0, 90, 1024, 422); for (let f = 0; f < 4; f++) { const y = 120 + f * 98; x.fillStyle = '#2A2C2E'; x.fillRect(0, y, 1024, 58); x.fillStyle = '#A8A49A'; for (let i = 0; i < 1024; i += 128) x.fillRect(i, y, 18, 58);
      for (let i = 0; i < 9; i++) if (r() < 0.7) { x.fillStyle = ['#8A2A2A', '#3A4A5A', '#C8C8C4', '#1A1A1A', '#5A6A4A'][Math.floor(r() * 5)]; const cx = 30 + i * 112 + r() * 30; x.fillRect(cx, y + 30, 70, 24); x.fillStyle = '#1A1A1A'; x.fillRect(cx + 8, y + 50, 12, 8); x.fillRect(cx + 50, y + 50, 12, 8); } }
    x.fillStyle = '#C8C4BA'; x.fillRect(0, 86, 1024, 10); x.fillStyle = 'rgba(255,236,200,0.25)'; x.fillRect(0, 90, 1024, 30);
    x.fillStyle = '#F4F4F0'; x.beginPath(); x.ellipse(612, 78, 14, 8, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(624, 70, 6, 5, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#8A9098'; x.beginPath(); x.ellipse(606, 76, 10, 4, -0.2, 0, Math.PI * 2); x.fill(); x.fillStyle = '#E8A020'; x.fillRect(629, 69, 6, 2); x.fillStyle = '#D8A040'; x.fillRect(610, 84, 1, 5); x.fillRect(615, 84, 1, 5);
    K.window({ x: 0.5, z: -d / 2, y: 0.8, w: 2.2, h: 1.6, city: false, view: soften(c), out: 9, blinds: 0.25, frameM: K.std({ color: '#C8CCC8', roughness: 0.4, metalness: 0.4 }), mullions: 1 }); }
  const bed = K.grp(-0.6, 0, -0.2, 0), frame = K.std({ color: '#D8DCDC', roughness: 0.35, metalness: 0.4 }), sheet = K.std({ color: '#F6F6F2', roughness: 0.95 });
  K.box(1.0, 0.55, 2.1, frame, 0, 0.1, 0, { parent: bed }); K.box(0.95, 0.16, 2.0, sheet, 0, 0.65, 0, { parent: bed, r: 0.05 });
  // (hwfix2, the owner: Victor lies flat on it, so the head end is raised only a little, the pillow on it under his head)
  const back = K.box(0.95, 0.12, 0.7, sheet, 0, 0.75, -0.7, { parent: bed, r: 0.05 }); back.rotation.x = 0.12; back.position.y = 0.74;
  K.box(0.6, 0.12, 0.34, sheet, 0, 0.81, -0.92, { parent: bed, r: 0.06 }).rotation.x = 0.12;
  // (C3.2, the owner: "the blanket not clipping": the bed's own blanket stood at 0.79-0.85, through the middle of Victor lying
  // on the mattress (0.73) in his own quilted one: a pale band cut across him. Laid flat on the mattress, under him, its foot
  // turned down past his feet)
  K.box(0.98, 0.025, 1.2, K.std({ color: '#E8ECEE', roughness: 1 }), 0, 0.742, 0.35, { parent: bed, r: 0.01 });
  for (const s of [-1, 1]) { K.box(0.03, 0.22, 1.0, frame, s * 0.52, 0.75, 0.1, { parent: bed }); } K.box(1.05, 0.5, 0.05, frame, 0, 0.4, 1.06, { parent: bed });
  for (const [x, z] of [[-0.4, -0.95], [0.4, -0.95], [-0.4, 0.95], [0.4, 0.95]]) K.cyl(0.05, 0.05, 0.05, M.black, x, 0, z, { parent: bed, rx: PI / 2 });
  K.blob(-0.6, -0.2, 1.4, 2.6, 0.45);
  // (the monitor on its arm, its line; the drip; the call button's cord)
  { const G = K.grp(-1.55, 1.5, -1.4, 0.5); K.box(0.36, 0.28, 0.1, K.std({ color: '#2A2E30', roughness: 0.4 }), 0, 0, 0, { parent: G }); const [c, x] = cv(256, 192); x.fillStyle = '#05100A'; x.fillRect(0, 0, 256, 192); x.strokeStyle = '#3AFF7A'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 256; i++) { const y = 70 + (i % 64 === 30 ? -40 : i % 64 === 33 ? 30 : 0); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); x.fillStyle = '#3AFF7A'; x.font = '700 40px Arial'; x.fillText('72', 170, 160); x.fillStyle = '#5AC8FF'; x.fillText('97', 30, 160); K.plane(0.32, 0.24, K.std({ map: K.tex(c), emissive: '#FFFFFF', emissiveMap: K.tex(c), emissiveIntensity: 1.2 }), 0, 0.14, 0.052, { parent: G }); K.cyl(0.015, 0.015, 1.5, M.steel, 0, -1.5, -0.1, { parent: G }); }
  { const G = K.grp(0.15, 0, -1.2); K.cyl(0.012, 0.012, 1.9, M.chrome, 0, 0, 0, { parent: G }); for (let k = 0; k < 5; k++) { const a = (k / 5) * 2 * PI; K.box(0.3, 0.02, 0.03, M.chrome, Math.cos(a) * 0.13, 0.02, Math.sin(a) * 0.13, { parent: G }).rotation.y = -a; } K.box(0.12, 0.2, 0.04, K.std({ color: '#E8F4FA', roughness: 0.1, transparent: true, opacity: 0.6 }), 0.06, 1.62, 0, { parent: G }); K.cyl(0.003, 0.003, 0.9, K.std({ color: '#E8F4FA', transparent: true, opacity: 0.6 }), -0.1, 0.9, 0.1, { parent: G, rz: 0.5, shadow: false }); }
  // the curtain's track and the curtain gathered at the wall; the chair; the tray table, its cup and a card; the board
  { K.box(0.03, 0.03, 3.4, M.steel, 0.25, h - 0.1, 0.4); const cm = K.std({ color: '#8AB0B8', roughness: 0.95, side: THREE.DoubleSide }); for (let i = 0; i < 7; i++) { const f = K.cyl(0.05, 0.06, 2.1, cm, 0.25 + (i % 2) * 0.04, 0.55, 1.6 + i * 0.07, { seg: 10 }); f.scale.x = 0.6; } }
  K.chair(0.95, 0.4, -PI / 2 - 0.4, K.std({ color: '#5A6A6E', roughness: 0.4, metalness: 0.4 }), K.std({ color: '#3E6A6E', roughness: 0.8 })); K.blob(0.95, 0.4, 0.7, 0.7, 0.4);
  { const G = K.grp(0.3, 0, 1.45); K.box(0.6, 0.03, 0.4, K.std({ color: '#C8B898', roughness: 0.4 }), 0, 0.95, 0, { parent: G }); K.box(0.05, 0.95, 0.05, M.steel, 0.26, 0, -0.15, { parent: G }); K.box(0.4, 0.03, 0.4, M.steel, 0.26, 0, 0, { parent: G }); K.cyl(0.035, 0.03, 0.1, M.white, -0.1, 0.98, 0.05, { parent: G, seg: 14 }); K.box(0.1, 0.12, 0.002, K.std({ color: '#F4E8C8' }), 0.12, 0.98, 0.0, { parent: G }).rotation.z = 0.3; }
  K.box(0.9, 0.6, 0.02, K.std({ map: sign(K, [{ t: 'BAY MERCY', font: '700 64px Arial', fg: '#2E6A7A' }, { t: 'Your nurse today: Imani', font: '40px Arial', fg: '#1A1A1A' }, { t: 'Ward 4B · Beds 1-6', font: '40px Arial', fg: '#1A1A1A' }], { w: 768, h: 512, bg: '#F8F8F4', fg: '#1A1A1A' }) }), 1.4, 1.4, d / 2 - 0.02, { ry: PI, shadow: false });
  K.door(-1.3, d / 2 - 0.03, PI, K.std({ color: '#B8A888', roughness: 0.5 }), { w: 1.1, glass: true });
  K.box(0.5, 0.6, 0.02, K.std({ color: '#E8E8E4', roughness: 0.5 }), -w / 2 + 0.01, 1.4, -0.3, { ry: PI / 2 }); K.plate(-w / 2 + 0.01, 1.2, 1.0, PI / 2);
  K.clock(w / 2 - 0.01, 2.2, -0.4, -PI / 2);
  // (hwsr places-2, s3 04: the ward's other beds down the room, each with its curtain half drawn round it on a ceiling track,
  // a locker and a chair; one occupied (a heap under the blanket); Victor's crossword on his blanket, a folded newspaper and a pen)
  { const curt = K.std({ color: '#9AC0C8', roughness: 0.95, side: THREE.DoubleSide }), lock = K.std({ color: '#D8DCD8', roughness: 0.5 });
    for (const [bx, occ] of [[-3.4, false], [-5.0 + 0.2, true], [2.9, true], [4.5, false]]) { const B = K.grp(bx, 0, -0.2, 0);
      K.box(1.0, 0.55, 2.1, frame, 0, 0.1, 0, { parent: B }); K.box(0.95, 0.16, 2.0, sheet, 0, 0.65, 0, { parent: B, r: 0.05 }); const bk = K.box(0.95, 0.12, 0.7, sheet, 0, 0.75, -0.7, { parent: B, r: 0.05 }); bk.rotation.x = 0.4; bk.position.y = 0.9;
      K.box(0.98, 0.06, 1.2, K.std({ color: occ ? '#C8D4E0' : '#E8ECEE', roughness: 1 }), 0, 0.82, 0.35, { parent: B, r: 0.02 }); if (occ) { K.box(0.6, 0.28, 1.3, K.std({ color: '#C8D4E0', roughness: 1 }), 0.05, 0.82, 0.2, { parent: B, r: 0.14 }); K.box(0.34, 0.18, 0.26, K.std({ color: '#B89A80', roughness: 0.8 }), 0.05, 0.95, -0.72, { parent: B, r: 0.09 }); }
      K.box(1.05, 0.5, 0.05, frame, 0, 0.4, 1.06, { parent: B }); K.box(0.45, 0.9, 0.45, lock, 0.8, 0, -0.75, { parent: B });
      K.box(0.03, 0.03, 2.6, M.steel, 0.62, h - 0.1 - 0.0, 0.0, { parent: B }); for (let i = 0; i < 9; i++) { const f = K.cyl(0.05, 0.06, 2.05, curt, 0.62 + (i % 2) * 0.04, 0.65, -1.2 + i * 0.09, { parent: B, seg: 10 }); f.scale.x = 0.6; }
      K.blob(bx, -0.2, 1.4, 2.6, 0.45); } }
  { const C = K.grp(-0.55, 0.9, 0.45, 0.3); const np = K.std({ map: K.tex((() => { const [c, x] = cv(256, 256); x.fillStyle = '#EEEAE0'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#222'; x.lineWidth = 2; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { x.fillStyle = (i * 7 + j * 3) % 5 === 0 ? '#222' : '#FFFFFF'; x.fillRect(110 + i * 15, 20 + j * 15, 14, 14); }
      x.fillStyle = '#333'; for (let k = 0; k < 14; k++) x.fillRect(10, 20 + k * 10, 80 + (k * 13) % 15, 4); for (let k = 0; k < 8; k++) x.fillRect(10, 170 + k * 10, 230, 4); return c; })()), roughness: 0.9 });
    K.box(0.32, 0.01, 0.26, np, 0, 0.02, 0, { parent: C, shadow: false }); const pen = K.cyl(0.005, 0.005, 0.14, K.std({ color: '#1A3A8A', roughness: 0.4 }), 0.12, 0.035, 0.05, { parent: C, rz: PI / 2, seg: 6 }); pen.position.y = 0.035; pen.rotation.y = 0.6; }
  return out(ph, {
    light: { sun: { from: [3, 6, -11], to: [0, 0, 0], ext: 5 }, windowK: 0.9, points: [{ at: [0, h - 0.2, 0.4], k: 1.4, color: '#EEF4FF', dist: 6 }, { at: [-1.5, 1.6, -1.2], k: 0.4, color: '#7AFFAA', dist: 2 }] },
    key: 1.4,
    marks: { crossword: [-0.55, 0.92, 0.45], bed: [-0.6, 0.9, -0.3], pillow: [-0.6, 1.1, -1.05], chair: [0.95, 0.45, 0.4], window: [0.5, 1.5, -d / 2], door: [-1.3, 1.2, d / 2], corridor: [-1.3, 0, d / 2 + 1] },
    shots: { wide: { pos: [1.55, 1.65, 2.2], look: [-0.7, 0.95, -1.2], fov: 56 }, phone: { pos: [1.3, 1.55, 1.8], look: [-0.7, 0.95, -1.1], fov: 70 } },
  });
}

// a crowded bakery near the Embarcadero (fictional): glass cases of pastries (one draw), loaves on the wall's racks
// behind the counter, a chalkboard, the espresso machine, small tables by the front glass at -z (the street at the
// hour, the waterfront's light), the queue's marks. def.photos: Park's photographs of the task force spread on the table
function bakery(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 8, d = 7, h = 3.6;
  K.room({ w, d, h, floor: K.surf(SURF.tiles('#EFE8DA', '#3A3A3A', 16, 441, 0.0), [4, 4], { roughness: 0.3 }), wall: K.scan('brick', { tint: '#F2E8DE', rough: 0.9, nscale: 0.8 }), wallBack: K.std({ color: '#F2EEE6', roughness: 0.8 }), ceiling: K.std({ color: '#F4F0E8', roughness: 0.9 }), skirting: K.std({ color: '#2E3A44', roughness: 0.5 }), crown: null,
    holes: [{ wall: 'back', x: -0.6, y: 0.4, w: 5.6, h: 2.6 }, { wall: 'back', x: 3.0, y: 0, w: 1.2, h: 2.5 }], panels: false, ao: 0.35 });
  const navy = K.std({ color: '#2E3A44', roughness: 0.4 });
  // (hwsr places-2, s3 14: the big window looks east across the Embarcadero to the Ferry Building and its clock tower at the
  // morning hour: the roadway and its palms, the streetcar's rails, the long arcaded shed and the tower, the bay beyond)
  { const [c, x] = cv(2048, 1024), r = K.rng(4441), sky = x.createLinearGradient(0, 0, 0, 640); sky.addColorStop(0, '#8AB4DC'); sky.addColorStop(1, '#E4ECEE'); x.fillStyle = sky; x.fillRect(0, 0, 2048, 1024);
    x.fillStyle = '#7A9AAA'; x.fillRect(0, 560, 2048, 60); x.fillStyle = '#A8B4AE'; x.fillRect(0, 540, 2048, 22);
    // (the shed: its long arcade, the tower in the middle with its clock face and the pyramid roof, the flag)
    const sh = '#E8E0CE', sd = '#C8BEA8'; x.fillStyle = sh; x.fillRect(200, 430, 1650, 190); x.fillStyle = sd; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(250 + i * 62, 560, 24, Math.PI, 0); x.fill(); x.fillRect(226 + i * 62, 560, 48, 60); }
    x.fillStyle = '#8A8070'; x.fillRect(200, 420, 1650, 14); x.fillStyle = sh; x.fillRect(960, 120, 130, 320); x.fillStyle = sd; for (let j = 0; j < 6; j++) x.fillRect(975, 300 + j * 22, 100, 6); x.fillStyle = '#7A6A58'; x.beginPath(); x.moveTo(950, 120); x.lineTo(1025, 40); x.lineTo(1100, 120); x.fill(); x.fillRect(1022, 10, 4, 34);
    x.fillStyle = '#F4F0E4'; x.beginPath(); x.arc(1025, 200, 40, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#2A2A2A'; x.lineWidth = 4; x.stroke(); x.beginPath(); x.moveTo(1025, 200); x.lineTo(1025, 168); x.moveTo(1025, 200); x.lineTo(1050, 200); x.stroke();
    // (the roadway, its median of palms, cars and the streetcar's rails; the near pavement)
    x.fillStyle = '#5A5C5E'; x.fillRect(0, 620, 2048, 260); x.fillStyle = '#E8E4D8'; for (let i = 0; i < 2048; i += 90) x.fillRect(i, 740, 50, 6); x.fillStyle = '#8A8A86'; x.fillRect(0, 690, 2048, 4); x.fillRect(0, 710, 2048, 4);
    // (r57: the Embarcadero's Canary palms as palms, not cut-out stars: a tapered trunk with a slight lean and its rings, a
    // crown of long arching fronds (each a rib drawn down and out with its leaflets), lit from the morning sun at the left,
    // the dead fronds hanging under it; no two alike)
    const palm = (px, base, H, lean) => { const top = [px + lean, base - H];
      for (let k = 0; k < 18; k++) { const t = k / 18, w0 = 13 - 6 * t; x.fillStyle = k % 2 ? '#6E5E48' : '#7C6A50'; x.fillRect(px + lean * t - w0 / 2, base - H * t - H / 18, w0, H / 18 + 1); }
      x.fillStyle = '#5A4A34'; for (let k = 0; k < 6; k++) { x.save(); x.translate(top[0], top[1] + 6); x.rotate(Math.PI / 2 + (k - 2.5) * 0.18); x.fillRect(0, -2, 30 + r() * 10, 4); x.restore(); }
      for (let k = 0; k < 16; k++) { const a = -Math.PI + (k / 15) * Math.PI + (r() - 0.5) * 0.25, L = 58 + r() * 26, droop = 0.55 + r() * 0.35;
        const ex = top[0] + Math.cos(a) * L, ey = top[1] + Math.sin(a) * L * 0.55 + L * droop * 0.5, cx = top[0] + Math.cos(a) * L * 0.5, cy = top[1] + Math.sin(a) * L * 0.5 - 6;
        const lit = Math.cos(a + 0.6) * 0.5 + 0.5, col = `rgb(${Math.round(46 + 36 * lit)},${Math.round(78 + 44 * lit)},${Math.round(40 + 22 * lit)})`;
        x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(top[0], top[1]); x.quadraticCurveTo(cx, cy, ex, ey); x.stroke();
        x.lineWidth = 1.2; for (let j = 2; j < 14; j++) { const u = j / 14, qx = (1 - u) * (1 - u) * top[0] + 2 * u * (1 - u) * cx + u * u * ex, qy = (1 - u) * (1 - u) * top[1] + 2 * u * (1 - u) * cy + u * u * ey, ll = 16 * (1 - u * 0.6);
          x.beginPath(); x.moveTo(qx, qy); x.lineTo(qx + ll * 0.4, qy + ll); x.moveTo(qx, qy); x.lineTo(qx - ll * 0.4, qy + ll); x.stroke(); } } };
    for (let i = 0; i < 9; i++) palm(120 + i * 230 + (r() - 0.5) * 40, 672, 175 + r() * 50, (r() - 0.5) * 24);
    // (the cars as cars: a body with its shoulder line and a lighter roof, the glass, wheels under the arches, a shadow)
    for (let i = 0; i < 7; i++) { const body = ['#C8C8C4', '#2A2A2A', '#8A2A2A', '#3A4A6A'][i % 4], px = 80 + i * 290 + r() * 60, py = i % 2 ? 760 : 800, L = 140, Hc = 34;
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(px + L / 2, py + Hc + 6, L * 0.55, 6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = body; x.beginPath(); x.moveTo(px, py + Hc); x.lineTo(px + 2, py + 14); x.quadraticCurveTo(px + 6, py + 10, px + 22, py + 9); x.lineTo(px + 40, py - 6); x.quadraticCurveTo(px + 70, py - 12, px + 98, py - 6); x.lineTo(px + 116, py + 9); x.quadraticCurveTo(px + L, py + 11, px + L, py + 20); x.lineTo(px + L, py + Hc); x.closePath(); x.fill();
      x.fillStyle = 'rgba(30,40,52,0.85)'; x.beginPath(); x.moveTo(px + 44, py - 3); x.quadraticCurveTo(px + 70, py - 8, px + 95, py - 3); x.lineTo(px + 108, py + 8); x.lineTo(px + 32, py + 8); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(px + 4, py + 15, L - 8, 2);
      x.fillStyle = '#141414'; for (const wx of [px + 28, px + L - 28]) { x.beginPath(); x.arc(wx, py + Hc, 11, 0, Math.PI * 2); x.fill(); x.fillStyle = '#7A7A7A'; x.beginPath(); x.arc(wx, py + Hc, 5, 0, Math.PI * 2); x.fill(); x.fillStyle = '#141414'; } }
    x.fillStyle = '#B8B2A6'; x.fillRect(0, 880, 2048, 144);
    K.window({ x: -0.6, z: -d / 2, y: 0.4, w: 5.6, h: 2.6, city: false, view: soften(c, { blur: 3.5 }), out: 10, frameM: navy, mullions: 3 }); }
  timeWindow(K, ph, { x: 3.0, z: -d / 2, y: 0, w: 1.2, h: 2.5, seed: 445, out: 10, frameM: navy, mullions: 0, sill: false, light: 0.4 });
  { const t = sign(K, 'FOG LINE BAKERY', { w: 1024, h: 160, bg: 'rgba(0,0,0,0)', fg: '#F2F0EA', font: '700 96px Georgia, serif' }); t.repeat.x = -1; t.offset.x = 1; K.plane(3.4, 0.5, new THREE.MeshBasicMaterial({ map: t, transparent: true }), -0.6, 2.75, -d / 2 + 0.06); }
  // the counter and its glass cases along the back (+z), the pastries in them; racks of loaves on the wall behind
  const wood = K.std({ color: '#B8865A', roughness: 0.5 });
  K.box(6.0, 1.0, 0.8, navy, -0.6, 0, 1.4); K.box(6.1, 0.04, 0.85, K.surf(SURF.marble('#F4F2EE', '#B8B0A4', 447), [3, 1], { roughness: 0.12 }), -0.6, 1.0, 1.4);
  K.box(3.8, 0.45, 0.6, K.std({ color: '#E8F0F4', roughness: 0.03, transparent: true, opacity: 0.2, depthWrite: false }), -1.5, 1.04, 1.4, { shadow: false });
  const r = K.rng(449), pa = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) pa.push([-3.2 + k * 0.25 + (r() - 0.5) * 0.05, 1.08 + (i % 2) * 0.2, 1.2 + Math.floor(i / 2) * 0.22, 0.08, 0.045, 0.06, r() * PI, ['#D9973A', '#C8803A', '#E8B86A', '#8A4A2A', '#F2D8A8'][Math.floor(r() * 5)]]);
  // (hwsr places-2: the pastries shaped: croissants (a crescent of rolled dough), round buns, twists; not spheres)
  { const cro = new THREE.TorusGeometry(1, 0.5, 8, 14, PI * 1.25); cro.rotateX(PI / 2); cro.rotateY(-PI * 0.12); const bun = new THREE.SphereGeometry(1, 12, 8); bun.scale(1, 0.62, 1);
    const kind = pa.map((q, i) => i % 3); many(K, cro, K.std({ roughness: 0.55 }), pa.filter((q, i) => kind[i] === 0).map((q) => [q[0], q[1] + 0.01, q[2], 0.05, 0.05, 0.035, q[6], '#D8963A']));
    many(K, bun, K.std({ roughness: 0.6 }), pa.filter((q, i) => kind[i] === 1).map((q) => [q[0], q[1] + 0.01, q[2], 0.055, 0.05, 0.055, q[6], ['#C8803A', '#E8B86A', '#8A4A2A'][Math.floor(q[0] * 7 + 30) % 3]]));
    many(K, new THREE.CapsuleGeometry(0.4, 1.6, 4, 10), K.std({ roughness: 0.6 }), pa.filter((q, i) => kind[i] === 2).map((q) => [q[0], q[1] + 0.02, q[2], 0.045, 0.045, 0.045, q[6], '#D9973A']).map((q) => (q.push(0, PI / 2), q))); }
  const lo = []; for (let j = 0; j < 4; j++) { K.box(5.4, 0.03, 0.35, wood, -0.6, 1.2 + j * 0.45, d / 2 - 0.2); for (let k = 0; k < 16; k++) if (r() < 0.85) lo.push([-3.1 + k * 0.33, 1.3 + j * 0.45, d / 2 - 0.22, 0.14, 0.08, 0.13 + r() * 0.04, r() * 0.3, ['#C8803A', '#A8682A', '#D9973A'][Math.floor(r() * 3)]]); }
  // (the loaves: long batards and round boules, scored tops)
  many(K, new THREE.CapsuleGeometry(0.5, 1.2, 4, 12), K.std({ roughness: 0.7 }), lo.map((q) => [q[0], q[1] - 0.02, q[2], q[3] * 0.55, q[4] * 0.9, q[5] * 0.55, q[6], q[7]]).map((q) => (q.push(0, PI / 2), q)));
  { const E = K.grp(2.0, 1.04, 1.5); K.box(0.7, 0.45, 0.45, M.chrome, 0, 0, 0, { parent: E, r: 0.04 }); for (const s of [-1, 1]) K.cyl(0.03, 0.03, 0.1, M.black, s * 0.18, 0.12, -0.25, { parent: E, rx: PI / 2 }); K.box(0.2, 0.08, 0.2, K.std({ color: '#3A2A1E' }), 0, 0.45, 0, { parent: E }); }
  K.box(2.0, 1.2, 0.04, K.std({ map: sign(K, [{ t: 'TODAY', font: '700 110px Georgia', fg: '#F2F0EA' }, { t: 'sourdough · morning bun', font: '56px Georgia' }, { t: 'croissant · coffee', font: '56px Georgia' }], { w: 1024, h: 620, bg: '#1E2422', fg: '#E8D8A8' }) }), 2.6, 2.1, d / 2 - 0.03, { ry: PI, shadow: false });
  // the small tables by the glass, chairs; on the middle one Park's photographs when she lays them out
  // (hwfix3, the owner's 40.webp: the table between Park and Jake glowed white, its near-white top a polished mirror of
  // the pendant over it and the morning sun at the glass: a warm stone grey, honed, so it reads as a table top)
  const tops = K.std({ color: '#C9C0B2', roughness: 0.62 });
  for (const [x, z] of [[-2.8, -2.2], [-0.6, -2.3], [1.6, -2.2]]) { K.cyl(0.36, 0.36, 0.03, tops, x, 0.74, z, { seg: 24 }); K.cyl(0.035, 0.035, 0.74, M.black, x, 0, z); K.cyl(0.22, 0.22, 0.02, M.black, x, 0, z, { seg: 18 }); K.blob(x, z, 1.2, 1.2, 0.35); for (const s of [-1, 1]) { if (x === -0.6) K.chair(x, z + s * 0.62, s < 0 ? 0 : PI, M.black, K.std({ color: '#2E3A44', roughness: 0.6 })); else K.chair(x + s * 0.55, z, -s * PI / 2, M.black, K.std({ color: '#2E3A44', roughness: 0.6 })); } // (hwsr places-2: the photos table's chairs across it, where the cast sits (z -1.7 / -2.9))
    K.cyl(0.04, 0.035, 0.09, M.white, x + 0.12, 0.77, z - 0.08, { seg: 14 }); }
  // (hwsr places-2: a croissant on a plate at the corner table; the photographs on a manila folder, one of them distinct
  // (Mercer's: a colour print, larger, a red ring round his face))
  { const pl = K.cyl(0.11, 0.09, 0.012, M.white, -2.8 + 0.1, 0.77, -2.2 + 0.1, { seg: 22 }); void pl; const cro = new THREE.TorusGeometry(1, 0.5, 8, 14, PI * 1.25); cro.rotateX(PI / 2); const cm = new THREE.Mesh(cro, K.std({ color: '#D8963A', roughness: 0.55 })); cm.scale.set(0.055, 0.035, 0.055); cm.position.set(-2.7, 0.8, -2.1); cm.castShadow = true; K.group.add(cm); }
  if (def.photos !== false) { const fo = K.box(0.36, 0.006, 0.27, K.std({ color: '#D8B878', roughness: 0.8 }), -0.6, 0.768, -2.3, { shadow: false }); fo.rotation.y = 0.08;
    { const [mc, mx] = cv(256, 320); mx.drawImage(photo(4449, { tone: '#B89A7A' }), 0, 0, 256, 320); mx.strokeStyle = '#C81E1E'; mx.lineWidth = 6; mx.beginPath(); mx.ellipse(128, 120, 50, 60, 0, 0, Math.PI * 2); mx.stroke(); const mp = K.plane(0.12, 0.15, K.std({ map: K.tex(mc), roughness: 0.6 }), -0.42, 0.776, -2.22, { rx: -PI / 2 }); mp.rotation.z = 0.25; } }
  if (def.photos !== false) { const pr = K.rng(451); for (let i = 0; i < 6; i++) { const p = K.plane(0.1, 0.13, K.std({ map: K.tex(photo(453 + i, { tone: '#A8A8A0' })), roughness: 0.8 }), -0.6 + (i % 3 - 1) * 0.13 + (pr() - 0.5) * 0.03, 0.772, -2.3 + (Math.floor(i / 3) - 0.5) * 0.15, { rx: -PI / 2 }); p.rotation.z = (pr() - 0.5) * 0.4; } }
  for (const x of [-2.6, -0.6, 1.4]) K.pendant(x, 0.2, 2.5, h, { shadeC: '#2E3A44', r: 0.22 });
  K.potted(-w / 2 + 0.45, d / 2 - 0.5, 1.1, { pot: '#2E3A44' }); K.frame(painting(457, ['#2E3A44', '#E8D8A8', '#C8803A', '#86A8B8']), 1.0, 0.7, -w / 2 + 0.03, 2.0, 0.2, PI / 2, M.black);
  return out(ph, {
    light: { sun: { from: [-4, 7, -14], to: [0, 0, 0], ext: 7 }, windowK: 0.9, points: [-2.6, -0.6, 1.4].map((x) => ({ at: [x, 2.35, 0.2], k: 1.3, color: '#FFE2B8', dist: 5 })).concat([{ at: [-0.6, 1.5, 1.2], k: 0.7, color: '#FFE8C8', dist: 3 }]) },
    key: 1.5,
    marks: { table: [-0.6, 0.78, -2.3], counter: [-0.6, 1.05, 1.4], queue: [-1.8, 0, 0.4], door: [3.0, 1.2, -d / 2], window: [-0.6, 1.5, -d / 2] },
    shots: { wide: { pos: [2.6, 1.62, 0.3], look: [-1.6, 1.0, -2.0], fov: 58 }, phone: { pos: [1.2, 1.55, 0.2], look: [-0.9, 0.8, -2.4], fov: 68 }, photos: { pos: [-0.1, 1.45, -1.55], look: [-0.6, 0.75, -2.3], fov: 45 } },
  });
}

// Jake and Dana's kitchen (residential, off Guerrero): the refrigerator and the ultrasound photograph under a magnet
// on it (there since Day One; it explains itself in Mission 06), the table set for dinner with what he bought (broccoli,
// peppers, avocados), the counter, the stove, the window over the sink at -z at the hour, pendant lights, the back door.
// def.dinner (Mission 06: the table set), def.groceries (Mission 14: vegetables on the counter), def.ultrasound
// ('fridge' | 'table' | false)
function jakeKitchen(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 5.8, d = 5.2, h = 2.8, ultra = def.ultrasound ?? 'fridge';
  K.room({ w, d, h, floor: K.surf(SURF.planks('#9A7048', 461), [2.5, 2.5], { roughness: 0.4 }), wall: K.std({ color: '#E8E2D2', roughness: 0.85 }), wallBack: K.surf(SURF.tiles('#F4F1EA', '#A8C0C8', 12, 463, 0.05), [4, 2], { roughness: 0.3 }), ceiling: M.white, skirting: M.white, crown: M.white,
    holes: [{ wall: 'back', x: -0.6, y: 1.05, w: 1.6, h: 1.2 }, { wall: 'right', x: 0.4, y: 0, w: 0.95, h: 2.1 }], panels: false, ao: 0.35 });
  // (hwsr places-2: the window looks onto a Mission back yard (a fence, a lawn with its sprinkler, a lemon tree, the
  // neighbours' backs), at the hour's light; it had been a brick wall with fire escapes)
  { const hr = Number(String(def.time || '').split(':')[0]) + Number(String(def.time || '').split(':')[1] || 0) / 60, dusk = Number.isFinite(hr) && hr >= 19.6, nightV = ph.mood === 'night' || (Number.isFinite(hr) && hr >= 20.6);
    const [c, x] = cv(1024, 512), r = K.rng(4651), sky = x.createLinearGradient(0, 0, 0, 300);
    if (nightV) { sky.addColorStop(0, '#0A1022'); sky.addColorStop(1, '#2A3050'); } else if (dusk) { sky.addColorStop(0, '#3A4A7A'); sky.addColorStop(0.6, '#C87A6A'); sky.addColorStop(1, '#F0A868'); } else { sky.addColorStop(0, '#7AA4CC'); sky.addColorStop(0.7, '#F2D4A0'); sky.addColorStop(1, '#F8C888'); }
    x.fillStyle = sky; x.fillRect(0, 0, 1024, 512);
    // (the neighbours' backs: stucco houses with their lit windows, a palm, the hill behind)
    const k = nightV ? 0.35 : dusk ? 0.6 : 1; const sh = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`; };
    x.fillStyle = sh('#6A7A5A'); x.beginPath(); x.moveTo(0, 210); for (let i = 0; i <= 16; i++) x.lineTo(i * 64, 190 + Math.sin(i * 0.9) * 18); x.lineTo(1024, 300); x.lineTo(0, 300); x.fill();
    [['#E8D8B8', 40, 170], ['#C8B0A0', 300, 150], ['#D8C8A8', 560, 180], ['#B8C0C8', 800, 160]].forEach(([col, hx, top]) => { x.fillStyle = sh(col); x.fillRect(hx, top, 200, 160); x.fillStyle = sh('#5A4A40'); x.beginPath(); x.moveTo(hx - 10, top); x.lineTo(hx + 100, top - 40); x.lineTo(hx + 210, top); x.fill();
      for (let i = 0; i < 3; i++) { x.fillStyle = nightV || dusk ? 'rgba(255,214,150,0.95)' : sh('#4A5A6A'); x.fillRect(hx + 20 + i * 62, top + 40, 36, 44); } });
    // (the fence: weathered redwood boards across the yard; the lawn; the lemon tree with its fruit; the sprinkler's arc)
    x.fillStyle = sh('#8A5A3A'); x.fillRect(0, 300, 1024, 110); x.fillStyle = sh('#6A4430'); for (let i = 0; i < 1024; i += 22) x.fillRect(i, 300, 3, 110);
    x.fillStyle = sh('#5A8A3A'); x.fillRect(0, 410, 1024, 102); for (let i = 0; i < 1600; i++) { x.fillStyle = r() < 0.5 ? sh('#4A7A2E') : sh('#6A9A48'); x.fillRect(r() * 1024, 410 + r() * 102, 2, 4); }
    x.fillStyle = sh('#5A4030'); x.fillRect(700, 300, 18, 140); x.fillStyle = sh('#3E6A2E'); x.beginPath(); x.ellipse(709, 280, 110, 90, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = sh('#4E7E36'); x.beginPath(); x.ellipse(680, 260, 70, 55, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = sh('#F2D23A'); for (let i = 0; i < 18; i++) { x.beginPath(); x.ellipse(620 + r() * 180, 210 + r() * 130, 7, 9, 0, 0, Math.PI * 2); x.fill(); }
    if (!nightV) { x.strokeStyle = 'rgba(220,235,255,0.55)'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(300, 470); x.quadraticCurveTo(300 + (i - 4) * 30, 400 - i * 2, 300 + (i - 4) * 60, 470); x.stroke(); } x.fillStyle = sh('#2A2A2A'); x.fillRect(296, 466, 8, 8); }
    K.window({ x: -0.6, z: -d / 2, y: 1.05, w: 1.6, h: 1.2, frameM: M.white, mullions: 1, city: false, view: soften(c), out: 6 }); }
  // the counter run along the back: lower cabinets (sage), a butcher-block top, the sink under the window, the stove,
  // uppers either side of the window
  const sage = K.std({ color: '#7F9A7A', roughness: 0.5 }), block = K.std({ color: '#B8865A', roughness: 0.45 });
  K.box(w - 0.4, 0.88, 0.62, sage, -0.2, 0, -d / 2 + 0.32); K.box(w - 0.36, 0.04, 0.66, block, -0.2, 0.88, -d / 2 + 0.33);
  for (let i = 0; i < 8; i++) K.box(0.58, 0.7, 0.01, K.std({ color: '#6E8A6A', roughness: 0.5 }), -2.6 + i * 0.68, 0.1, -d / 2 + 0.635, { shadow: false });
  K.box(0.7, 0.05, 0.45, M.steel, -0.6, 0.87, -d / 2 + 0.33, { shadow: false }); K.cyl(0.015, 0.015, 0.3, M.chrome, -0.6, 0.92, -d / 2 + 0.12, { rx: 0.4 });
  { const S = K.grp(1.4, 0.92, -d / 2 + 0.33); K.box(0.76, 0.02, 0.6, K.std({ color: '#1A1A1C', roughness: 0.2 }), 0, 0, 0, { parent: S }); for (const [x, z] of [[-0.18, -0.14], [0.18, -0.14], [-0.18, 0.14], [0.18, 0.14]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 20), M.black); t.rotation.x = PI / 2; t.position.set(x, 0.025, z); S.add(t); } K.cyl(0.14, 0.13, 0.1, M.steel, 0.18, 0.03, -0.14, { parent: S, seg: 18 }); }
  for (const x of [-2.2, 1.4]) K.box(1.3, 0.8, 0.35, sage, x, 1.55, -d / 2 + 0.18);
  // the refrigerator (left, by the counter's end): stainless, its handles, the ultrasound under a magnet, a child's
  // drawing (a niece's), a list
  { const F = K.grp(-w / 2 + 0.45, 0, -1.3, PI / 2); K.box(0.9, 1.85, 0.72, M.steel, 0, 0, 0, { parent: F, r: 0.02 }); K.box(0.88, 0.01, 0.01, M.black, 0, 1.15, 0.365, { parent: F, shadow: false }); for (const y of [0.55, 1.45]) K.box(0.02, 0.4, 0.04, M.chrome, 0.38, y, 0.39, { parent: F });
    if (ultra === 'fridge') { K.plane(0.13, 0.1, K.std({ map: K.tex(ultrasound()), roughness: 0.6 }), -0.12, 1.5, 0.362, { parent: F }); K.cyl(0.015, 0.015, 0.01, K.std({ color: '#C22A2A' }), -0.12, 1.55, 0.37, { parent: F, rx: PI / 2 }); }
    K.plane(0.2, 0.26, K.std({ map: K.tex(lettering([{ t: 'broccoli', font: 'italic 44px Georgia' }, { t: 'tomatoes', font: 'italic 44px Georgia' }, { t: 'peppers', font: 'italic 44px Georgia' }, { t: 'avocados!', font: 'italic 44px Georgia' }], { w: 256, h: 340, bg: '#FFF8DC', fg: '#2A3A6A' })), roughness: 0.8 }), 0.15, 1.3, 0.362, { parent: F }); }
  // the table set for two, its dinner (the vegetables he bought), the chairs; the pendants over it
  const T = K.grp(0.3, 0, 0.6), oak = K.std({ color: '#A57A4F', roughness: 0.45 }); K.box(1.6, 0.05, 0.9, oak, 0, 0.74, 0, { parent: T }); for (const [x, z] of [[-0.72, -0.38], [0.72, -0.38], [-0.72, 0.38], [0.72, 0.38]]) K.box(0.06, 0.74, 0.06, oak, x, 0, z, { parent: T }); K.blob(0.3, 0.6, 2.2, 1.6, 0.4);
  for (const [x, z, ry] of [[-0.5, -0.65, 0], [0.5, 0.65, PI]]) K.chair(0.3 + x, 0.6 + z, ry, oak, K.std({ color: '#7F9A7A', roughness: 0.9 }));
  if (def.dinner !== false) { for (const s of [-1, 1]) { K.cyl(0.13, 0.1, 0.02, M.white, s * 0.4, 0.79, s * 0.15, { parent: T, seg: 24 }); K.box(0.02, 0.005, 0.18, M.steel, s * 0.4 + 0.17, 0.79, s * 0.15, { parent: T }); K.cyl(0.035, 0.03, 0.14, K.std({ color: '#DDEEF6', roughness: 0.05, transparent: true, opacity: 0.4 }), s * 0.25, 0.79, s * 0.3, { parent: T, seg: 14 }); }
    K.cyl(0.18, 0.12, 0.08, K.std({ color: '#E8E2D4', roughness: 0.3 }), 0, 0.79, 0, { parent: T, seg: 22 });
    const r = K.rng(467), v = []; for (let i = 0; i < 14; i++) v.push([(r() - 0.5) * 0.2, 0.86, (r() - 0.5) * 0.2, 0.04, 0.035, 0.04, r() * PI, ['#3F7A2E', '#C8241E', '#E8B41E', '#3A8A2A'][i % 4]]); many(K, new THREE.IcosahedronGeometry(1, 1), K.std({ roughness: 0.6 }), v, { parent: T });
    if (ultra === 'table') { const p = K.plane(0.13, 0.1, K.std({ map: K.tex(ultrasound()), roughness: 0.6 }), 0.05, 0.768, -0.25, { parent: T, rx: -PI / 2 }); p.rotation.z = -0.4; } }
  // (hwsr places-2: the dinner laid properly for once: on each plate roasted peppers, broccoli, avocado slices; a napkin
  // folded under the fork; a candle between them, unlit at 19:10, lit at dusk (19:50 on); the ultrasound's spot by Jake's
  // plate kept clear (def.ultrasound 'table'))
  if (def.dinner) { const hr = Number(String(def.time || '').split(':')[0]) + Number(String(def.time || '').split(':')[1] || 0) / 60, lit = def.candle ?? (Number.isFinite(hr) ? hr >= 19.6 : ph.mood === 'night');
    const r = K.rng(4653), food = [], slices = [];
    for (const s2 of [-1, 1]) { const px = s2 * 0.4, pz = s2 * 0.15; for (let i = 0; i < 4; i++) food.push([px + (r() - 0.5) * 0.12, 0.815, pz + (r() - 0.5) * 0.1, 0.035, 0.02, 0.022, r() * PI, ['#C8241E', '#E8A41E', '#C8241E', '#8A2A1A'][i]]); for (let i = 0; i < 4; i++) food.push([px + 0.04 + (r() - 0.5) * 0.08, 0.82, pz - 0.05 + (r() - 0.5) * 0.06, 0.028, 0.03, 0.028, r() * PI, '#3A7A2A']);
      for (let i = 0; i < 4; i++) slices.push([px - 0.06 + i * 0.022, 0.812, pz + 0.06, 0.012, 0.008, 0.045, 0.5, '#B8D070']);
      K.box(0.14, 0.006, 0.14, K.std({ color: '#E8E2D4', roughness: 0.95 }), px - 0.22 * s2, 0.765, pz, { parent: T, shadow: false }); }
    many(K, new THREE.IcosahedronGeometry(1, 1), K.std({ roughness: 0.55 }), food, { parent: T, shadow: false }); many(K, new THREE.SphereGeometry(1, 8, 6), K.std({ roughness: 0.5 }), slices, { parent: T, shadow: false });
    const C = K.grp(-0.25, 0.765, 0.0, 0, T); K.cyl(0.04, 0.045, 0.03, K.std({ color: '#C8A060', roughness: 0.3, metalness: 0.8 }), 0, 0, 0, { parent: C, seg: 16 }); K.cyl(0.022, 0.022, 0.2, K.std({ color: '#F4F0E4', roughness: 0.6 }), 0, 0.03, 0, { parent: C, seg: 14 }); K.cyl(0.002, 0.002, 0.012, M.black, 0, 0.23, 0, { parent: C, seg: 4, shadow: false });
    if (lit) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.2) })); fl.scale.y = 2.0; fl.position.y = 0.26; fl.userData.keep = true; C.add(fl); const pl = new THREE.PointLight('#FFB060', 0.6, 2.5, 2); pl.position.y = 0.3; C.add(pl); } }
  // (hwsr places-2: the front wall (+z, behind the chair at the table's near side in the 11 lens) no longer blank cream: the
  // doorway to the hall (its dark run, a runner, a coat on a hook), open shelving with dishes and jars, framed photos)
  { const WF = K.grp(0, 0, d / 2 - 0.01, PI);
    K.box(1.0, 2.15, 0.02, K.std({ color: '#3A3430', roughness: 0.9 }), 1.7, 0, 0.0, { parent: WF, shadow: false }); for (const sx of [-1, 1]) K.box(0.08, 2.2, 0.06, M.white, 1.7 + sx * 0.54, 0, 0.03, { parent: WF }); K.box(1.16, 0.08, 0.06, M.white, 1.7, 2.17, 0.03, { parent: WF });
    K.box(0.9, 0.01, 0.6, K.std({ color: '#7A3A2A', roughness: 0.9 }), 1.7, 0.01, -0.3, { parent: WF, shadow: false }); K.box(0.3, 0.8, 0.12, K.std({ color: '#4A5A6A', roughness: 0.9 }), 1.4, 1.0, -0.05, { parent: WF, r: 0.05 });
    const oak = K.std({ color: '#A57A4F', roughness: 0.45 }), dish = []; for (const y of [1.25, 1.65]) { K.box(1.3, 0.03, 0.26, oak, -0.4, y, 0.13, { parent: WF }); for (let i = 0; i < 7; i++) dish.push([-0.95 + i * 0.18, y + 0.03 + 0.06, 0.13, 0.06, 0.12, 0.06, 0, ['#E8E2D4', '#2E5E7A', '#C47A5A', '#F2EEE4', '#7F9A7A'][(i + (y > 1.4 ? 2 : 0)) % 5]]); }
    many(K, new THREE.CylinderGeometry(1, 0.85, 1, 14), K.std({ roughness: 0.4 }), dish, { parent: WF });
  }
  // (the framed photos on that wall, in the room's own coordinates: K.frame hangs on the room's group)
  K.frame(photo(4655, { tone: '#B8A88A' }), 0.36, 0.28, 1.65, 1.55, d / 2 - 0.03, PI, M.black); K.frame(photo(4657, { tone: '#C8B49A' }), 0.26, 0.34, 1.65, 2.05, d / 2 - 0.03, PI, M.walnut); K.frame(photo(4659, { tone: '#A89A88' }), 0.3, 0.24, -0.6, 2.2, d / 2 - 0.03, PI, M.white);
  if (def.groceries) { const r = K.rng(469), v = []; for (let i = 0; i < 10; i++) v.push([-2.2 + i * 0.12, 0.96, -d / 2 + 0.4 + (r() - 0.5) * 0.15, 0.05, 0.045, 0.05, r() * PI, ['#3F7A2E', '#2E3A1C', '#C8241E', '#E8B41E'][i % 4]]); many(K, new THREE.IcosahedronGeometry(1, 1), K.std({ roughness: 0.5 }), v); K.box(0.32, 0.36, 0.2, K.std({ color: '#C8A878', roughness: 0.95 }), -2.4, 0.92, -d / 2 + 0.4); }
  for (const x of [-0.2, 0.8]) K.pendant(x, 0.6, 1.8, h, { shadeC: '#E8E2D4', r: 0.18 });
  // (the back door on the right, a window in it; a fruit bowl; a dish towel on the oven's bar; a calendar; a plant)
  K.door(w / 2 - 0.03, 0.4, -PI / 2, K.std({ color: '#F2EEE4', roughness: 0.6 }), { glass: true });
  K.cyl(0.16, 0.1, 0.08, K.std({ color: '#2E5E7A', roughness: 0.3 }), 2.2, 0.92, -d / 2 + 0.33, { seg: 20 });
  K.frame(lettering([{ t: 'NOVEMBER', font: '700 64px Georgia' }, { t: '· · · · · · ·', font: '64px Georgia' }, { t: '· · · · · · ·', font: '64px Georgia' }], { w: 384, h: 512, bg: '#FFFFFF', fg: '#2A2A2A' }), 0.3, 0.4, w / 2 - 0.03, 1.9, -1.4, -PI / 2, M.white);
  K.potted(-0.6, -d / 2 + 0.35, 0.5, { y: 0.92, pot: '#C47A5A' });
  K.rug(1.8, 1.1, 0.3, 0.6, '#7F9A7A', '#E8E2D4', 471);
  for (const y of [1.3, 1.75]) { K.box(0.25, 0.03, 1.6, oak, -w / 2 + 0.13, y, 1.0); } K.books(-w / 2 + 0.14, 1.33, 0.7, 0.8, PI / 2, 473, 0.18); K.potted(-w / 2 + 0.15, 1.6, 0.35, { y: 1.78, pot: '#E8E2D4' });
  K.frame(photo(475, { tone: '#C9B79C' }), 0.5, 0.36, -w / 2 + 0.03, 2.25, 1.0, PI / 2, M.black); K.frame(painting(477, ['#7F9A7A', '#E8E2D4', '#C47A5A', '#2E5E7A']), 0.6, 0.8, -w / 2 + 0.03, 1.75, -0.2, PI / 2, M.white);
  return out(ph, {
    light: { sun: { from: [-1, 6, -12], to: [0, 0, 0.5], ext: 6 }, windowK: 0.9, points: [{ at: [-0.2, 1.65, 0.6], k: 1.2, color: '#FFD9A0', dist: 4 }, { at: [0.8, 1.65, 0.6], k: 1.2, color: '#FFD9A0', dist: 4 }, { at: [0, h - 0.2, -1], k: 0.6, color: '#FFE8C8', dist: 5 }] },
    key: 1.45,
    marks: { fridge: [-w / 2 + 0.45, 1.5, -1.3], table: [0.3, 0.8, 0.6], counter: [-0.6, 0.95, -d / 2 + 0.35], window: [-0.6, 1.6, -d / 2], door: [w / 2, 1.2, 0.4], chairA: [-0.2, 0.45, -0.05], chairB: [0.8, 0.45, 1.25] },
    shots: { wide: { pos: [2.2, 1.6, 2.2], look: [-1.4, 1.0, -1.0], fov: 58 }, phone: { pos: [1.4, 1.55, 2.0], look: [-1.6, 1.1, -1.2], fov: 70 }, fridge: { pos: [-0.6, 1.5, 0.2], look: [-w / 2 + 0.4, 1.45, -1.3], fov: 45 } },
  });
}

// the body shop's paint booth under the freeway (Auntie's crew): white walls of filter panels, the floor and the walls'
// foot under fresh plastic sheeting (creased, catching the light), harsh light panels in the ceiling, a spray gun on its
// hook, the booth's door open at +z to the shop: the tool chest with Doug's envelope on it, a car under a cover, the
// roller door to the night's rain. Threat, not torture: nothing here but the room
function bodyShopBooth(K, def) {
  share(K);
  const ph = phaseOf({ day: 6, weather: 'rain', ...def }, K), M = K.mat, w = 6, d = 8, h = 3.4;
  const panelM = K.std({ color: '#EEF0EE', roughness: 0.7 });
  K.room({ w, d, h, floor: K.std({ color: '#5A5C5E', roughness: 0.8 }), wall: panelM, ceiling: K.std({ color: '#D8DADC', roughness: 0.6 }), skirting: null, crown: null, panels: false, ao: 0.4,
    holes: [{ wall: 'front', x: 0, y: 0, w: 2.6, h: 2.6 }] });
  const WG = walls(K, w, d);
  for (const [G, len] of [[WG.left, d], [WG.right, d], [WG.back, w]]) for (let i = 0; i < Math.floor(len / 1.2); i++) K.box(1.1, 2.6, 0.02, K.std({ color: '#F6F6F2', roughness: 0.95 }), -len / 2 + 0.65 + i * 1.2, 0.4, 0.012, { parent: G, shadow: false });
  // the plastic: the floor's sheeting (a creased surface as one mesh), up the walls' foot, taped
  { const g = new THREE.PlaneGeometry(w - 0.1, d - 0.4, 48, 64), p = g.attributes.position, r = K.rng(481);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.01 + Math.abs(Math.sin(x * 3.1 + y * 0.7) * Math.cos(y * 2.3 - x)) * 0.025 + r() * 0.006); } g.computeVertexNormals();
    // (C5.5, the owner's kidnap room: the sheeting's sharp highlights of the lamps read as white blobs on the floor by Junie
    // (a glitch, not plastic): a little less glossy, so they spread into a sheen)
    const pm = K.std({ color: '#E8EEF2', roughness: 0.3, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }); pm.envMapIntensity = 1.2; const m = new THREE.Mesh(g, pm); m.rotation.x = -PI / 2; m.position.set(0, 0.002, -0.2); m.renderOrder = 1; K.group.add(m);
    for (const s of [-1, 1]) { const wm = K.box(0.01, 0.6, d - 0.4, pm, s * (w / 2 - 0.03), 0, -0.2, { shadow: false }); wm.renderOrder = 1; } const bm = K.box(w - 0.1, 0.6, 0.01, pm, 0, 0, -d / 2 + 0.03, { shadow: false }); bm.renderOrder = 1;
    for (const s of [-1, 1]) K.box(0.06, 0.005, d - 0.4, K.std({ color: '#3A6AC8', roughness: 0.6 }), s * (w / 2 - 0.08), 0.6, -0.2, { shadow: false }); }
  // (sheets hung down the walls from the ceiling's edge, folded, catching the light)
  { const g = new THREE.PlaneGeometry(d - 1, h - 0.1, 40, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4.7) * 0.06 + Math.sin(p.getX(i) * 11.3) * 0.02); g.computeVertexNormals();
    const sh = K.std({ color: '#F2F6F8', roughness: 0.15, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }); for (const s of [-1, 1]) { const m = new THREE.Mesh(g, sh); m.rotation.y = s * PI / 2; m.position.set(s * (w / 2 - 0.12), (h - 0.1) / 2, -0.4); m.renderOrder = 1; K.group.add(m); } }
  // the light: panels down both sides of the ceiling, harsh and white
  // (hwsr cinema-s5: the panels at 1.8, not 2.6 (blown on the phone tier), a cool white, the rain night's exposure)
  const lp = K.std({ color: '#FFFFFF', emissive: '#EEF3FF', emissiveIntensity: 1.8 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { K.box(0.5, 0.06, 1.8, K.std({ color: '#C8CACC', roughness: 0.4, metalness: 0.4 }), s * 1.6, h - 0.06, -2.4 + i * 2.2, { shadow: false }); K.box(0.42, 0.02, 1.7, lp, s * 1.6, h - 0.08, -2.4 + i * 2.2, { shadow: false }); }
  // (the spray gun on its hook, the hose coiled, a respirator; a stool; a roll of masking paper)
  // (hwsr places-3: BASELINE 11 had the hose as a ring floating off the wall and the gun a black block in the air. The gun
  // sits in its bracket now (a back plate on the wall, a cradle under the body, all touching), the hose hung on a wall hook
  // below it in two loops that rest against the wall, and a length of it from the gun's foot down to the hook)
  { const G = K.grp(w / 2 - 0.012, 1.5, -1.6, -PI / 2), gunM = K.std({ color: '#3A3C40', roughness: 0.4, metalness: 0.6 }), hoseM = K.std({ color: '#2A2A2A', roughness: 0.6 });
    K.box(0.14, 0.22, 0.012, M.steel, 0, -0.16, 0.006, { parent: G }); K.box(0.1, 0.03, 0.1, M.steel, 0, -0.17, 0.05, { parent: G });
    K.box(0.06, 0.16, 0.1, gunM, 0, -0.14, 0.06, { parent: G }); K.cyl(0.045, 0.045, 0.12, M.steel, 0, 0.02, 0.06, { parent: G }); K.box(0.012, 0.06, 0.1, M.steel, 0, -0.02, 0.12, { parent: G });
    K.cyl(0.012, 0.012, 0.12, M.steel, 0, -0.48, 0.0, { parent: G, rx: PI / 2 });
    K.cyl(0.011, 0.011, 0.36, hoseM, 0, -0.5, 0.03, { parent: G });
    for (const [r0, dx] of [[0.2, -0.01], [0.18, 0.02]]) { const hose = new THREE.Mesh(new THREE.TorusGeometry(r0, 0.012, 6, 30), hoseM); hose.position.set(dx, -0.48 - r0, 0.013 + (dx > 0 ? 0.024 : 0)); G.add(hose); } }
  K.prop('plastic-chair', -1.4, 0, -2.6, { ry: 0.6, tint: '#5A5A5A' });
  at(K.cyl(0.12, 0.12, 0.5, K.std({ color: '#B8A070', roughness: 0.9 }), -w / 2 + 0.3, 0, 2.2, { rz: PI / 2 }), 0.12);
  // the shop through the open door: the tool chest (red) with the envelope on it, the covered car, the roller door at
  // the far end open on the rain, a strip light
  { const S = K.grp(0, 0, d / 2); K.plane(9, 9, K.scan('concrete', { tint: '#8A8880', rough: 0.75, tile: 2.2 }), 0, 0.001, 4, { parent: S, rx: -PI / 2 });
    K.box(9, 4, 0.2, K.scan('brick', { tint: '#9A8A80', nscale: 1.1 }), 0, 0, 8.4, { parent: S }); K.box(0.2, 4, 8.4, K.std({ color: '#7A7874', roughness: 0.9 }), -4.4, 0, 4.2, { parent: S }); K.box(0.2, 4, 8.4, K.std({ color: '#7A7874', roughness: 0.9 }), 4.4, 0, 4.2, { parent: S });
    const red = K.std({ color: '#B8221A', roughness: 0.35, metalness: 0.4 }); K.box(1.2, 1.0, 0.5, red, 0.95, 0, 2.0, { parent: S, ry: -0.3 }); for (let i = 0; i < 5; i++) K.box(1.1, 0.01, 0.01, M.black, 0.95, 0.18 + i * 0.17, 2.0, { parent: S, ry: -0.3, shadow: false });
    K.box(0.22, 0.012, 0.11, K.std({ color: '#E8DCC0', roughness: 0.9 }), 0.9, 1.0, 1.95, { parent: S, ry: 0.2 });
    K.prop('covered-car', -1.6, 0, 4.4, { parent: S, ry: 0.15 }); K.prop('old-tyre', -3.8, 0.08, 7.4, { parent: S, rx: -PI / 2 });
    // (hwsr places-3: a working shop. A second car in grey primer with its windows masked in paper, on the right; a radio on
    // a shelf on the left wall; the roller door half open: the lower 1.2 m open on the wet night outside and the rain, the
    // shutter's slats above (it had been a 3 x 3 m dark emissive slab))
    { const C = K.grp(2.7, 0, 5.4, -0.06, S), pr = K.std({ color: '#8C8E8A', roughness: 0.85 }), pap = K.std({ color: '#C8B48A', roughness: 0.95 }), tyreM = K.std({ color: '#161616', roughness: 0.8 });
      K.box(1.78, 0.62, 4.4, pr, 0, 0.32, 0, { parent: C, r: 0.12 }); K.box(1.56, 0.5, 2.1, pr, 0, 0.94, -0.2, { parent: C, r: 0.1 });
      K.box(1.5, 0.44, 0.02, pap, 0, 0.97, 0.86, { parent: C, shadow: false }).rotation.x = -0.5; K.box(1.5, 0.4, 0.02, pap, 0, 0.97, -1.26, { parent: C, shadow: false }).rotation.x = 0.5;
      for (const sx of [-1, 1]) { K.box(0.02, 0.4, 1.9, pap, sx * 0.79, 0.99, -0.2, { parent: C, shadow: false }); for (const sz of [-1.4, 1.4]) K.cyl(0.33, 0.33, 0.24, tyreM, sx * 0.82, 0.33, sz, { parent: C, rz: PI / 2, seg: 16 }); }
      K.box(1.7, 0.08, 0.02, K.std({ color: '#3A6AC8', roughness: 0.6 }), 0, 0.72, 2.21, { parent: C, shadow: false }); K.blob(2.7, 5.4, 2.4, 5, 0.5, -0.06, 0.004, S); }
    { K.box(0.32, 0.03, 1.2, K.std({ color: '#6A5A44', roughness: 0.8 }), -4.12, 1.5, 1.6, { parent: S }); K.box(0.3, 0.17, 0.12, K.std({ color: '#2A2C2E', roughness: 0.5 }), -4.12, 1.53, 1.3, { parent: S }); K.cyl(0.045, 0.045, 0.02, K.std({ color: '#C8C8C0', metalness: 0.8, roughness: 0.3 }), -3.96, 1.6, 1.24, { parent: S, rz: PI / 2, seg: 14 }); K.box(0.008, 0.25, 0.008, M.steel, -4.1, 1.7, 1.42, { parent: S, shadow: false }).rotation.x = 0.4;
      many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.7 }), [[-4.12, 1.64, 1.75, 0.18, 0.22, 0.12, 0, '#B83A2A'], [-4.12, 1.66, 1.95, 0.16, 0.26, 0.12, 0.1, '#2A5A9A'], [-4.12, 1.59, 2.12, 0.2, 0.12, 0.14, 0, '#D8C048']], { parent: S }); }
    { const [c, x] = cv(256, 256); x.fillStyle = '#9AA0A4'; x.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { x.fillStyle = 'rgba(50,54,58,0.7)'; x.fillRect(0, y, 256, 3); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(0, y + 4, 256, 2); } x.fillStyle = 'rgba(80,60,40,0.25)'; x.fillRect(0, 200, 256, 56);
      const t = K.tex(c, [1, 2]); K.box(3.0, 1.8, 0.05, K.std({ map: t, roughness: 0.5, metalness: 0.5 }), 0.6, 1.2, 8.28, { parent: S }); K.box(3.0, 0.06, 0.1, M.steel, 0.6, 1.18, 8.28, { parent: S });
      K.box(3.2, 0.5, 0.5, K.std({ color: '#7A7E82', roughness: 0.5, metalness: 0.5 }), 0.6, 3.0, 8.15, { parent: S });
      // (outside, under the door's lower gap: the wet apron and the night's dark street, lit by a sodium lamp's spill)
      K.plane(4, 4, K.std({ color: '#2A2A2C', roughness: 0.15, metalness: 0.3 }), 0.6, 0.004, 10.4, { parent: S, rx: -PI / 2 });
      K.box(4.5, 3.2, 0.05, K.std({ color: '#101218', emissive: '#3A2A1A', emissiveIntensity: 0.35, roughness: 0.9 }), 0.6, 0, 12.3, { parent: S, shadow: false }); }
    { const rm = new THREE.MeshBasicMaterial({ map: (() => { const t = K.tex((() => { const [c, x] = cv(256, 256); x.clearRect(0, 0, 256, 256); x.strokeStyle = 'rgba(200,210,230,0.5)'; for (let i = 0; i < 160; i++) { const px = Math.random() * 256, py = Math.random() * 256; x.beginPath(); x.moveTo(px, py); x.lineTo(px - 2, py + 22); x.stroke(); } return c; })(), [2, 2]); return t; })(), transparent: true, depthWrite: false }); const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), rm); p.position.set(0.6, 0.6, 8.5); S.add(p); }
    for (const [tx, tz] of [[0, 3.2], [-2.2, 3.2], [2.2, 3.2], [0, 6.4]]) { K.box(0.26, 0.05, 2.1, K.std({ color: '#C8CACC', roughness: 0.4, metalness: 0.4 }), tx, 3.68, tz, { parent: S, shadow: false }); K.box(0.2, 0.06, 2.0, K.std({ color: '#FFFFFF', emissive: '#F0F4FF', emissiveIntensity: 1.6 }), tx, 3.6, tz, { parent: S, shadow: false }); } }
  // (the booth's door frame; the booth's exhaust grille in the back wall)
  for (const s of [-1, 1]) K.box(0.12, 2.6, 0.2, M.steel, s * 1.36, 0, d / 2 - 0.05); K.box(2.84, 0.12, 0.2, M.steel, 0, 2.6, d / 2 - 0.05);
  K.box(2.4, 1.0, 0.04, K.std({ color: '#8A8C8E', roughness: 0.5, metalness: 0.6 }), 0, 0.6, -d / 2 + 0.03);
  for (let i = 0; i < 12; i++) K.box(2.3, 0.02, 0.05, M.black, 0, 0.65 + i * 0.08, -d / 2 + 0.06, { shadow: false });
  return {
    sky: '#05070C', env: 0.6,
    light: { sun: false, hemi: 0.9, hemiK: 0.6, sky: '#F4F6FF', ground: '#4A4C4E', rects: 0,
      // (hwsr cinema-s5: the booth's light turned down and cooler; hwsr places-3: the shop and booth marks and the shop shot)
      points: [-1.6, 1.6].flatMap((x) => [-2.4, 0, 2.2].map((z) => ({ at: [x, h - 0.3, z], k: 1.5, color: '#E6EEFF', dist: 6 }))).concat([{ at: [0, 3.2, d / 2 + 3.2], k: 1.6, color: '#E8EEFF', dist: 7 }]) },
    key: 1.25,
    marks: { centre: [0, 0, -0.6], door: [0, 1.2, d / 2], toolchest: [0.95, 1.0, d / 2 + 2.0], car: [-1.6, 0, d / 2 + 4.4], gun: [w / 2 - 0.1, 1.4, -1.6],
      // (hwsr places-3: the shop floor's marks (shop z 4..12.4) and the booth's, [x, y, z])
      shopJake: [-0.6, 0, 8.0], shopSal: [-0.95, 0, 8.7], shopDoug: [0.5, 0, 6.9], shopAuntie: [1.7, 0, 6.3], shopJunie: [-2.3, 0, 6.6], rollerDoor: [0.6, 0, 11.8], primerCar: [2.7, 0, d / 2 + 5.4],
      boothJake: [0, 0, -0.6], boothJunie: [-0.55, 0, -0.15], boothAuntie: [0.35, 0, 1.5], boothSal: [0.85, 0, -1.6] },
    shots: { wide: { pos: [1.9, 1.75, -3.3], look: [-0.5, 0.9, 3.4], fov: 62 }, shop: { pos: [2.2, 1.75, 4.6], look: [-0.6, 1.0, 9.6], fov: 62 }, shopPhone: { pos: [1.9, 1.7, 4.4], look: [-0.5, 0.9, 9.0], fov: 76 }, phone: { pos: [1.6, 1.7, -3.4], look: [-0.3, 0.8, 3.0], fov: 74 }, booth: { pos: [-1.8, 1.7, 3.2], look: [0.8, 0.6, -2.6], fov: 60 }, out: { pos: [0.4, 1.6, -2.4], look: [0.8, 1.0, d / 2 + 2.6], fov: 55 } },
    phase: ph.phase,
  };
}

// the cold-storage building's office (Price's, on the waterfront): a steel desk and a chair, filing cabinets, a
// clipboard, frost on everything, the cold's blue tubes, the window into the freezer floor at -z (racks of pallets in
// the fog of the cold), the door at +z behind its strip curtain; Victor on the floor in the corner, wrapped in a moving
// blanket (a mark: def.victor shows the blanket's heap)
function coldStorageOffice(K, def) {
  share(K);
  const M = K.mat, w = 5, d = 5, h = 2.8;
  const frost = K.std({ color: '#D8E4EC', roughness: 0.6 });
  K.room({ w, d, h, floor: K.std({ color: '#7A8088', roughness: 0.5 }), wall: K.surf(SURF.concrete('#B8C4CC', 491), [2, 1.4], { roughness: 0.6 }), ceiling: K.std({ color: '#C8D0D8', roughness: 0.6 }), skirting: null, crown: null, panels: false, ao: 0.4,
    holes: [{ wall: 'back', x: 0.6, y: 0.9, w: 2.4, h: 1.2 }] });
  // the window into the freezer: its frost-edged glass, the racks beyond, pallets, the cold's haze, the dock's far door
  K.window({ x: 0.6, z: -d / 2, y: 0.9, w: 2.4, h: 1.2, city: false, frameM: M.steel, mullions: 1, light: 0.4 });
  { const F = K.grp(0, 0, -d / 2 - 0.2); K.plane(30, 12, K.std({ color: '#4A5662', roughness: 0.6 }), 0, -0.01, -6.5, { parent: F, rx: -PI / 2 });
    const rack = K.std({ color: '#C86A1E', roughness: 0.5, metalness: 0.5 }), pal = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -6 + i * 4, z = -4 - j * 5; for (const s of [-1, 1]) K.box(0.1, 5, 0.1, rack, x + s * 1.4, 0, z, { parent: F }); for (const y of [0.1, 1.7, 3.3]) { K.box(2.9, 0.1, 1.1, rack, x, y, z, { parent: F }); pal.push([x, y + 0.65, z, 2.4, 1.1, 1.0, 0, ['#B8A27A', '#E8E2D4', '#8A9AA8'][(i + j) % 3]]); } }
    many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), pal, { parent: F });
    for (let k = 0; k < 3; k++) { const fm = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.MeshBasicMaterial({ color: '#C8D8E8', transparent: true, opacity: 0.18, depthWrite: false, fog: false })); fm.position.set(0, 3, -3 - k * 4); F.add(fm); }
    for (let i = 0; i < 3; i++) K.box(0.2, 0.05, 6, K.std({ color: '#FFFFFF', emissive: '#CFE4FF', emissiveIntensity: 2 }), -4 + i * 4, 6, -8, { parent: F, shadow: false }); }
  // the desk, its chair, a lamp, papers and a clipboard, a mug frozen; the cabinets; a calendar from a supplier
  K.desk(-1.2, -1.2, 0.3, 1.5, 0.75, K.std({ color: '#8A9298', roughness: 0.4, metalness: 0.5 }), { pedestals: true }); K.officeChair(-1.05, -0.4, PI + 0.4, K.std({ color: '#2A2C30', roughness: 0.6 }));
  K.papers(-1.2, 0.766, -1.2, 4, 493); K.box(0.23, 0.01, 0.32, K.std({ color: '#8A6A44', roughness: 0.8 }), -0.8, 0.766, -1.0); mug(K, -1.65, 0.766, -1.35);
  K.cabinet(w / 2 - 0.35, -1.6, -PI / 2, 0.5, 1.3, K.std({ color: '#7A848C', roughness: 0.45, metalness: 0.5 })); K.cabinet(w / 2 - 0.35, -1.0, -PI / 2, 0.5, 1.3, K.std({ color: '#7A848C', roughness: 0.45, metalness: 0.5 }));
  K.frame(lettering([{ t: 'HARBORLINE', font: '700 64px Arial' }, { t: 'COLD STORAGE', font: '700 48px Arial' }, { t: 'DECEMBER', font: '40px Arial' }], { w: 384, h: 512, bg: '#E8EEF2', fg: '#1E3A5A' }), 0.36, 0.48, -w / 2 + 0.03, 1.9, -0.6, PI / 2, M.white);
  // (frost: a pale skin on the walls' foot, the corners and the ceiling's edges; icicles off the pipe along the ceiling)
  at(K.cyl(0.06, 0.06, w - 0.2, M.steel, 0, h - 0.25, -d / 2 + 0.25, { rz: PI / 2 }), h - 0.25);
  { const ic = []; const r = K.rng(495); for (let i = 0; i < 30; i++) ic.push([-w / 2 + 0.2 + r() * (w - 0.4), h - 0.36 - r() * 0.05, -d / 2 + 0.25, 0.01, 0.05 + r() * 0.12, 0.01, 0, '#EAF4FF']); many(K, new THREE.ConeGeometry(1, 1, 5), K.std({ roughness: 0.1, transparent: true, opacity: 0.8 }), ic.map((a) => { a[1] -= a[4] / 2; return a; }), { shadow: false }); }
  for (const s of [-1, 1]) K.box(0.012, 0.5, d, frost, s * (w / 2 - 0.006), 0, 0, { shadow: false });
  // the door and its strip curtain (+z), the cold's tubes
  K.door(1.4, d / 2 - 0.03, PI, K.std({ color: '#9AA4AC', roughness: 0.4, metalness: 0.6 }), { w: 1.0 });
  { const sm = K.std({ color: '#DCE8F0', roughness: 0.15, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }); for (let i = 0; i < 6; i++) K.box(0.2, 2.1, 0.005, sm, 1.0 + i * 0.16, 0, d / 2 - 0.15, { shadow: false }); }
  const tube = K.std({ color: '#FFFFFF', emissive: '#D8ECFF', emissiveIntensity: 2.2 });
  for (const x of [-1, 1]) { K.box(0.14, 0.05, 2.2, K.std({ color: '#C8D0D8', roughness: 0.4 }), x, h - 0.05, 0.2, { shadow: false }); K.box(0.07, 0.02, 2.1, tube, x, h - 0.07, 0.2, { shadow: false }); }
  // Victor in the corner on the floor, in the moving blanket (its quilted blue)
  // (hwsr places-3: the white plastic stacking chair in the corner on Victor's mark, turned to the room; with
  // def.victorSeated (cinema sets it: Victor himself sat on it) the blanket's heap is not drawn, or he was there twice)
  K.prop('plastic-chair', -w / 2 + 0.7, 0, 1.6, { ry: 0.6 + PI, tint: '#ECEAE4' });
  if (def.victor !== false && !def.victorSeated) { const G = K.grp(-w / 2 + 0.7, 0, 1.6, 0.6), [qc, qx] = cv(256, 256); qx.fillStyle = '#26408A'; qx.fillRect(0, 0, 256, 256); qx.strokeStyle = 'rgba(10,20,50,0.7)'; qx.lineWidth = 3; for (let i = -256; i < 512; i += 32) { qx.beginPath(); qx.moveTo(i, 0); qx.lineTo(i + 256, 256); qx.stroke(); qx.beginPath(); qx.moveTo(i + 256, 0); qx.lineTo(i, 256); qx.stroke(); } const bl = K.std({ map: K.tex(qc, [2, 2]), roughness: 0.95 });
    K.box(1.0, 0.32, 0.75, bl, 0, 0, 0.05, { parent: G, r: 0.12 }); K.box(0.62, 0.62, 0.55, bl, -0.12, 0.2, -0.05, { parent: G, r: 0.2 }); const hd = K.box(0.3, 0.3, 0.32, bl, -0.2, 0.75, -0.02, { parent: G, r: 0.14 }); hd.rotation.z = 0.25; K.blob(-w / 2 + 0.7, 1.6, 1.3, 1.1, 0.5); }
  return {
    sky: '#0A1018', env: 0.4,
    light: { sun: false, hemi: 0.7, hemiK: 0.6, sky: '#C8DCF0', ground: '#3A4048', rects: 1, window: '#B8D4F0', windowK: 0.8,
      points: [{ at: [-1, h - 0.3, 0.2], k: 1.6, color: '#D8ECFF', dist: 5 }, { at: [1, h - 0.3, 0.2], k: 1.6, color: '#D8ECFF', dist: 5 }, { at: [0.6, 1.5, -d / 2 - 2], k: 2.0, color: '#C8E0FF', dist: 8 }] },
    key: 1.3,
    marks: { victor: [-w / 2 + 0.7, 0.4, 1.6], desk: [-1.2, 0.8, -1.2], door: [1.4, 1.2, d / 2], window: [0.6, 1.5, -d / 2] },
    shots: { wide: { pos: [1.7, 1.62, 1.9], look: [-1.0, 0.8, -0.6], fov: 60 }, phone: { pos: [1.5, 1.55, 1.9], look: [-1.2, 0.6, 0.4], fov: 74 } },
  };
}
// (hwsr places-3) the cold-storage building's freezer floor (M13 floor, the searches, the carry: beats 06-08): 12 x 16 m
// under a 7 m roof. Three runs of orange pallet racking down its length (instanced: uprights, beams, the pallets and their
// shrink-wrapped loads), blue-white tubes overhead, frost on the pipes, a haze of cold; a forklift parked in the left aisle,
// a pallet jack in the middle one; a steel stair at the back right up to the mezzanine office with its FROSTED window lit
// from inside, over the floor (the story's "up a level, by the stairs, with a window over the floor"); the side door open
// at the +z end, its warm gold light spilling in across the floor. The carry path: stairsFoot, aisle0..aisle2, door
function coldStorageFloor(K, def) {
  share(K);
  const M = K.mat, w = 12, d = 16, h = 7, r = K.rng(4801);
  K.room({ w, d, h, floor: K.surf(SURF.concrete('#8A9098', 4803), [4, 5], { roughness: 0.35 }), wall: K.surf(SURF.concrete('#C4CCD2', 4805), [4, 2], { roughness: 0.6 }), ceiling: K.std({ color: '#8A949C', roughness: 0.6 }), skirting: null, crown: null, panels: false, ao: 0.45,
    holes: [{ wall: 'front', x: -4, y: 0, w: 1.2, h: 2.2 }] });
  // the racking: uprights and beams (one instanced mesh each), the pallets, the shrink-wrapped loads
  const rack = K.std({ color: '#D2661A', roughness: 0.5, metalness: 0.5 }), beam = [], up = [], pal = [], load = [];
  const rows = [[-5.3, -6.5, 5.0, 1.1], [-1.6, -6.5, 5.0, 2.2], [2.2, -2.0, 5.0, 1.1]];
  for (const [rx, z0, z1, dep] of rows) for (let z = z0; z <= z1 + 0.01; z += 2.875) {
    for (const s of [-1, 1]) up.push([rx + s * dep / 2, 2.6, z, 0.08, 5.2, 0.08]);
    if (z + 2.875 > z1 + 0.01) continue;
    for (const y of [0.15, 1.85, 3.55]) { for (const s of [-1, 1]) beam.push([rx + s * dep / 2, y, z + 1.4375, 0.06, 0.12, 2.875]);
      for (const k of [0.5, 1.5]) { const zz = z + k * 1.4375 + (k > 1 ? 0 : 0); if (r() < 0.12) continue; for (const half of dep > 1.5 ? [-0.55, 0.55] : [0]) {
        pal.push([rx + half, y + 0.13, zz, 1.0, 0.14, 1.2, 0, '#B08A58']); const lh = 0.9 + r() * 0.5; load.push([rx + half, y + 0.2 + lh / 2, zz, 0.98, lh, 1.15, (r() - 0.5) * 0.04, ['#D8DCD8', '#C8B898', '#E8E4DA', '#9AB0C0'][Math.floor(r() * 4)]]); } } } }
  many(K, new THREE.BoxGeometry(1, 1, 1), rack, up); many(K, new THREE.BoxGeometry(1, 1, 1), rack, beam);
  many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), pal);
  // (the wrap: a glossy film over each load, catching the tubes)
  { const wm = K.std({ roughness: 0.18, metalness: 0.05 }); wm.envMapIntensity = 1.6; many(K, new THREE.BoxGeometry(1, 1, 1), wm, load); }
  // (floor pallets by the door and a few on the cross aisle)
  { const fp = [], fl = []; for (const [x, z] of [[-1.2, 6.6], [-0.1, 6.9], [4.9, 5.2], [4.9, 3.6]]) { fp.push([x, 0.07, z, 1.0, 0.14, 1.2, (r() - 0.5) * 0.2, '#B08A58']); fl.push([x, 0.75, z, 0.98, 1.2, 1.15, 0, '#E0E2DC']); }
    many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), fp); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.2 }), fl); }
  // the tubes: four runs of blue-white strips down the length
  const tube = K.std({ color: '#FFFFFF', emissive: '#D8ECFF', emissiveIntensity: 2.4 });
  for (const x of [-3.4, 0.4, 4.4]) for (const z of [-5, 0, 5]) { K.box(0.16, 0.05, 2.6, K.std({ color: '#B8C0C8', roughness: 0.4, metalness: 0.4 }), x, h - 0.6, z, { shadow: false }); K.box(0.08, 0.03, 2.5, tube, x, h - 0.63, z, { shadow: false }); }
  // (the pipes along the ceiling, frosted, and the evaporator units on the back wall with their fans)
  { const frostM = K.std({ color: '#E4EEF4', roughness: 0.55 }); for (const x of [-4.5, 3.6]) { K.cyl(0.09, 0.09, d - 0.4, frostM, x, h - 0.35, 0, { rx: PI / 2, seg: 10 }); K.cyl(0.11, 0.11, d - 0.6, K.std({ color: '#F2F8FC', roughness: 0.8, transparent: true, opacity: 0.55 }), x, h - 0.35, 0, { rx: PI / 2, seg: 10, shadow: false }); }
    for (const x of [-3.5, 0.5]) { K.box(2.4, 0.9, 0.8, K.std({ color: '#C8D0D6', roughness: 0.5, metalness: 0.4 }), x, h - 1.6, -d / 2 + 0.45); for (const s of [-1, 1]) K.cyl(0.32, 0.32, 0.04, M.black, x + s * 0.6, h - 1.15, -d / 2 + 0.86, { rx: PI / 2, seg: 18, shadow: false }); }
    const ic = []; for (let i = 0; i < 40; i++) ic.push([-5.6 + r() * 11, h - 0.5 - r() * 0.1, -d / 2 + 0.5 + r() * (d - 1), 0.012, 0.05 + r() * 0.1, 0.012, 0, '#EAF4FF']); many(K, new THREE.ConeGeometry(1, 1, 5), K.std({ roughness: 0.1, transparent: true, opacity: 0.8 }), ic.map((a) => { a[1] -= a[4] / 2; return a; }), { shadow: false }); }
  // the mezzanine office at the back right: a box up on steel legs, its deck at 3 m, its frosted window over the floor lit
  // from inside, the steel stair down to the floor by the right wall
  const MX = 3.9, MZ = -6.2, MY = 3.0, mw = 4.0, md = 3.4, steel = K.std({ color: '#5A6268', roughness: 0.45, metalness: 0.7 });
  { K.box(mw + 0.4, 0.2, md + 0.6, steel, MX, MY - 0.2, MZ); for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(0.16, MY - 0.2, 0.16, steel, MX + lx * (mw / 2), 0, MZ + lz * (md / 2 + 0.2));
    const wall = K.std({ color: '#D4DCE0', roughness: 0.6 }); K.box(mw, 2.6, 0.12, wall, MX, MY, MZ - md / 2); K.box(0.12, 2.6, md, wall, MX - mw / 2, MY, MZ); K.box(mw, 0.15, md, wall, MX, MY + 2.6, MZ);
    // (its front at +z: the wall with the frosted window in it, the door at its right end onto the landing)
    K.box(0.9, 2.6, 0.12, wall, MX - mw / 2 + 0.45, MY, MZ + md / 2); K.box(mw - 0.9, 0.9, 0.12, wall, MX + 0.45, MY, MZ + md / 2); K.box(mw - 0.9, 0.45, 0.12, wall, MX + 0.45, MY + 2.15, MZ + md / 2);
    const [c, x] = cv(256, 128); const g = x.createRadialGradient(128, 64, 10, 128, 64, 140); g.addColorStop(0, '#FFF6E0'); g.addColorStop(1, '#C8D8E4'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 300; i++) x.fillRect(r() * 256, r() * 128, 3, 3);
    K.box(mw - 0.9 - 0.9, 1.25, 0.04, K.std({ map: K.tex(c), emissive: '#FFF0D8', emissiveMap: K.tex(c), emissiveIntensity: 1.1, roughness: 0.4 }), MX + 0.0, MY + 0.9, MZ + md / 2 + 0.02, { shadow: false });
    K.box(0.9, 1.25, 0.12, wall, MX + mw / 2 - 0.45, MY + 0.9, MZ + md / 2);
    // (the rail along the deck's front, the stair: stringers and treads down to the floor along the right wall)
    K.box(mw + 0.4, 0.05, 0.05, K.std({ color: '#E8B81E', roughness: 0.5 }), MX, MY + 1.05, MZ + md / 2 + 0.28); for (let i = 0; i <= 5; i++) K.box(0.04, 1.05, 0.04, K.std({ color: '#E8B81E', roughness: 0.5 }), MX - mw / 2 - 0.2 + i * (mw + 0.4) / 5, MY, MZ + md / 2 + 0.28);
    const sx = w / 2 - 0.6, z0 = MZ + md / 2 + 0.3, run = 4.2, n = 15; for (let i = 0; i < n; i++) K.box(0.9, 0.04, run / n + 0.04, K.std({ color: '#6A7278', roughness: 0.4, metalness: 0.7 }), sx, MY - (i + 1) * (MY / n), z0 + i * (run / n));
    for (const s of [-1, 1]) { const st = K.box(0.04, 0.22, Math.hypot(run, MY), steel, sx + s * 0.47, 0, 0); st.position.set(sx + s * 0.47, MY / 2, z0 + run / 2); st.rotation.x = Math.atan2(MY, run); }
    const rl = K.box(0.04, 0.04, Math.hypot(run, MY), K.std({ color: '#E8B81E', roughness: 0.5 }), 0, 0, 0); rl.position.set(sx - 0.47, MY / 2 + 1.0, z0 + run / 2); rl.rotation.x = Math.atan2(MY, run); }
  // the forklift parked in the left aisle, a pallet jack in the middle aisle
  { const F = K.grp(-3.45, 0, -3.6, 0), y = K.std({ color: '#E8A81E', roughness: 0.5, metalness: 0.2 }), dk = K.std({ color: '#2A2C2E', roughness: 0.6 });
    K.box(1.1, 1.0, 2.0, y, 0, 0.25, 0, { parent: F, r: 0.08 }); K.box(1.0, 0.5, 0.6, dk, 0, 0.25, -0.8, { parent: F }); K.box(0.6, 0.12, 0.6, M.black, 0, 1.25, 0.1, { parent: F });
    for (const s of [-1, 1]) { K.box(0.06, 2.0, 0.06, dk, s * 0.45, 1.25, 0.6, { parent: F }); K.box(0.06, 2.0, 0.06, dk, s * 0.45, 1.25, -0.4, { parent: F }); K.box(0.1, 2.3, 0.1, dk, s * 0.35, 0.2, 1.05, { parent: F }); K.box(0.1, 0.05, 1.1, M.steel, s * 0.25, 0.04, 1.65, { parent: F }); }
    K.box(1.0, 0.06, 1.1, dk, 0, 3.25, 0.1, { parent: F }); for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(0.22, 0.22, 0.2, M.black, a * 0.55, 0.22, b * 0.65, { parent: F, rz: PI / 2, seg: 14 }); K.blob(-3.45, -3.6, 1.6, 2.8, 0.5); }
  { const J = K.grp(0.6, 0, 3.4, 0.2), red = K.std({ color: '#B8221A', roughness: 0.45, metalness: 0.3 }); for (const s of [-1, 1]) K.box(0.16, 0.08, 1.15, M.steel, s * 0.26, 0.04, 0.4, { parent: J }); K.box(0.6, 0.3, 0.2, red, 0, 0.05, -0.25, { parent: J }); const hnd = K.cyl(0.02, 0.02, 1.1, M.steel, 0, 0.35, -0.55, { parent: J }); hnd.rotation.x = -0.35; K.box(0.3, 0.04, 0.04, M.black, 0, 1.38, -0.75, { parent: J }); }
  // the side door open at the +z end: the door swung out, the night's gold light outside spilling in on the floor
  { const dm = K.std({ color: '#8A2A22', roughness: 0.5, metalness: 0.4 }); K.box(0.05, 2.15, 1.15, dm, -3.37, 0, d / 2 + 0.62); for (const s2 of [-1, 1]) K.box(0.08, 2.25, 0.14, M.steel, -4 + s2 * 0.64, 0, d / 2 - 0.04); K.box(1.36, 0.08, 0.14, M.steel, -4, 2.2, d / 2 - 0.04);
    K.box(3, 3, 0.05, K.std({ color: '#2A1E10', emissive: '#E8A040', emissiveIntensity: 0.9, roughness: 0.9 }), -4, 0, d / 2 + 2.2, { shadow: false });
    const [c, x] = cv(128, 256); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,196,110,0.75)'); g.addColorStop(1, 'rgba(255,196,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 256);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), new THREE.MeshBasicMaterial({ map: K.tex(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.rotation.x = -PI / 2; sp.rotation.z = PI; sp.position.set(-4, 0.012, d / 2 - 2.1); K.group.add(sp);
    K.box(1.6, 0.3, 0.02, K.std({ map: sign(K, ['EXIT ONLY'], { w: 512, h: 96, bg: '#F4F2EC', fg: '#B0181C', font: '900 72px Arial' }), roughness: 0.5 }), -4, 2.35, d / 2 - 0.05, { shadow: false, ry: PI }); }
  // (the strip curtain on the dock door in the left wall, a lit dock beyond)
  { K.box(0.04, 3.2, 3.0, K.std({ color: '#DCE8F0', emissive: '#E8F4FF', emissiveIntensity: 0.6, roughness: 0.6 }), -w / 2 + 0.02, 0, 2.0, { shadow: false }); const sm = K.std({ color: '#D8E4E8', roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false }); for (let k = 0; k < 13; k++) K.box(0.005, 3.0, 0.2, sm, -w / 2 + 0.1, 0, 0.6 + k * 0.215, { shadow: false }); }
  K.blob(0, 0, 10, 14, 0.25);
  return {
    sky: '#0A1018', env: 0.55, fog: { color: '#B8C8D8', density: 0.035 },
    light: { sun: false, hemi: 0.8, hemiK: 0.6, sky: '#C8DCF0', ground: '#3A4048', rects: 0,
      points: [[-3.4, -4], [0.4, 0], [4.4, 4], [-3.4, 5]].map(([x, z]) => ({ at: [x, h - 0.9, z], k: 1.7, color: '#D8ECFF', dist: 9 })).concat([{ at: [-4, 2.0, d / 2 - 0.8], k: 2.2, color: '#FFC27A', dist: 6 }, { at: [MX, MY + 1.6, MZ], k: 1.2, color: '#FFE8C8', dist: 4 }]) },
    key: 1.4,
    marks: { door: [-4, 0, d / 2 - 0.8], aisle0: [4.6, 0, 2.0], aisle1: [2.0, 0, 6.6], aisle2: [-2.5, 0, 6.8], stairsFoot: [w / 2 - 0.6, 0, MZ + md / 2 + 0.3 + 4.2 + 0.6], officeWindow: [MX, MY + 1.5, MZ + md / 2], palletJack: [0.6, 0, 3.4], forklift: [-3.45, 0, -3.6] },
    shots: { wide: { pos: [-3.3, 2.2, 7.2], look: [2.8, 2.4, -5.5], fov: 62 }, phone: { pos: [-3.3, 2.0, 7.2], look: [2.0, 2.2, -4.5], fov: 78 }, door: { pos: [3.2, 1.7, 1.0], look: [-4, 1.1, 7.8], fov: 55 } },
  };
}
// (a mug, for the cold office's desk)
function mug(K, x, y, z, c = '#F2EEE6') { const m = K.std({ color: c, roughness: 0.35 }); const G = K.grp(x, y, z); K.cyl(0.04, 0.036, 0.095, m, 0, 0, 0, { parent: G, seg: 18 }); return G; }

/* ============================================= hwsr places-3: Park's borrowed office, above the clinic -- */
// (hwsr places-3) Inspector Park's borrowed office, the floor above the Post Street clinic (M11.watch, M13.table,
// M13.footage: the story's 'office' interior; it had played in office-exec, a high-rise suite with a blue sky and a gold
// vase). A modest second-floor room, 5 x 4.5 m: one tall window wall onto Post St at -z (the wet facades across the street
// at the first storey, rain down the glass on Day Six), scuffed carpet tiles, a steel-and-laminate table doing duty as a
// desk and a conference table, chairs, banker's boxes, a coat rack, a whiteboard with a handwritten timeline, ceiling panels,
// a warm desk lamp, the door at +z. On the table: a laptop, a small digital recorder, an open watch box, a mug.
// def.filings (M13.table): the contract filings spread over the table, highlighted pages, a waterfront plat with four
// buildings circled in red, one marked COLD. def.laptop === 'footage' (M13.footage): the laptop's screen a 2-up of two
// clips (a night view under a bridge from a roof sensor, a street corner with a dark car parked; invented UI)
function parkOffice(K, def) {
  share(K);
  const ph = phaseOf({ day: 6, weather: 'rain', ...def }, K), M = K.mat, w = 5, d = 4.5, h = 2.8;
  const carpet = (() => { const [c, x] = cv(512, 512); x.fillStyle = '#4E5458'; x.fillRect(0, 0, 512, 512); const r = K.rng(611);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(${60 + r() * 20},${66 + r() * 18},${70 + r() * 16},0.9)`; x.fillRect(i * 128 + 1, j * 128 + 1, 126, 126); }
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? 20 : 120},${r() < 0.5 ? 24 : 126},${r() < 0.5 ? 28 : 130},0.18)`; x.fillRect(r() * 512, r() * 512, 2, 2); }
    for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(30,30,28,0.12)'; x.beginPath(); x.ellipse(r() * 512, r() * 512, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, 7); x.fill(); } return c; })();
  K.room({ w, d, h, floor: K.std({ map: K.tex(carpet, [2.5, 2.2]), roughness: 0.98 }), wall: K.std({ color: '#D9D4C8', roughness: 0.85 }), ceiling: K.std({ color: '#E4E2DC', roughness: 0.8 }),
    skirting: K.std({ color: '#3A3A38', roughness: 0.6 }), crown: null, holes: [{ wall: 'back', x: 0, y: 0.75, w: 3.2, h: 1.8 }], lightsAt: [[-1.2, -0.6], [1.2, -0.6], [0, 1.2]], ao: 0.4 });
  // the window wall onto Post St: the facades across at the first storey, the rain sheeting down the glass
  timeWindow(K, ph, { x: 0, z: -d / 2, y: 0.75, w: 3.2, h: 1.8, seed: 613, out: 16, blinds: 0.12, frameM: K.std({ color: '#E8E6E0', roughness: 0.5 }), mullions: 2 });
  K.box(3.4, 0.05, 0.22, K.std({ color: '#E8E6E0', roughness: 0.5 }), 0, 0.72, -d / 2 + 0.1);
  // the table: a steel frame, a pale laminate top, its edge banded
  const lam = K.std({ color: '#CFC8B8', roughness: 0.55 }), tz = -0.45;
  K.desk(0, tz, 0, 1.8, 0.95, lam, { pedestals: false }); K.box(1.8, 0.012, 0.95, K.std({ color: '#5A5A58', roughness: 0.5 }), 0, 0.705, tz, { shadow: false });
  K.blob(0, tz, 2.2, 1.4, 0.4);
  const top = 0.76;
  // the chairs: Jake's at the near side (facing -z), one across by the window; a guest chair by the door (the table's ends
  // kept clear for the people standing there: sideL, sideR)
  const chairM = K.std({ color: '#2A2C2E', roughness: 0.5, metalness: 0.4 }), seatM = K.std({ color: '#3A4652', roughness: 0.9 });
  K.chair(0.4, 0.3, PI, chairM, seatM); K.chair(-0.9, -1.35, 0, chairM, seatM); K.chair(-1.9, 1.5, 0.5, chairM, seatM);
  // on the table: the laptop (its screen at the table's head, toward Jake's side), the recorder, the watch box, a mug, a pad
  { const G = K.grp(-0.35, top, -0.55, 0.35); K.box(0.34, 0.018, 0.24, K.std({ color: '#3A3C40', roughness: 0.4, metalness: 0.6 }), 0, 0, 0, { parent: G });
    const scr = (() => { const [c, x] = cv(512, 320); x.fillStyle = '#0E1116'; x.fillRect(0, 0, 512, 320);
      if (def.laptop === 'footage') { x.fillStyle = '#1C2230'; x.fillRect(0, 0, 512, 26); x.fillStyle = '#C8D2E0'; x.font = '600 16px Arial'; x.fillText('CLIP 0417  |  CLIP 0418', 12, 18);
        // (left: the night under a bridge from a roof sensor: the deck's underside, its columns, a sodium smear; right: a
        // street corner, a dark car parked at the kerb under a lamp)
        const gl = x.createLinearGradient(0, 30, 0, 300); gl.addColorStop(0, '#1A1E28'); gl.addColorStop(1, '#2A2418'); x.fillStyle = gl; x.fillRect(6, 34, 246, 220);
        x.fillStyle = '#0A0C10'; x.fillRect(6, 34, 246, 46); for (const cx of [50, 130, 210]) x.fillRect(cx, 80, 16, 174); x.fillStyle = 'rgba(255,170,70,0.45)'; x.beginPath(); x.ellipse(170, 230, 60, 18, 0, 0, 7); x.fill();
        const gr = x.createLinearGradient(0, 30, 0, 300); gr.addColorStop(0, '#161A22'); gr.addColorStop(1, '#30302C'); x.fillStyle = gr; x.fillRect(260, 34, 246, 220);
        x.fillStyle = '#22262C'; x.fillRect(260, 34, 90, 160); x.fillStyle = '#0A0A0C'; x.fillRect(360, 190, 110, 34); x.fillRect(378, 172, 70, 22); x.fillStyle = 'rgba(255,214,140,0.5)'; x.beginPath(); x.arc(470, 80, 10, 0, 7); x.fill();
        x.fillStyle = '#C8D2E0'; x.font = '14px Courier New'; x.fillText('ROOF CAM 2  02:14:07', 12, 270); x.fillText('CORNER  02:31:50', 266, 270);
        x.fillStyle = '#3A4458'; x.fillRect(12, 286, 488, 6); x.fillStyle = '#E8B860'; x.fillRect(12, 286, 300, 6); }
      else { x.fillStyle = '#E8ECF0'; x.fillRect(0, 0, 512, 320); x.fillStyle = '#2A3A5A'; x.fillRect(0, 0, 512, 28); x.fillStyle = '#9AA4B0'; for (let i = 0; i < 9; i++) x.fillRect(24, 48 + i * 28, 300 + (i * 53) % 160, 10); }
      return c; })();
    const sc = K.grp(0, 0.01, -0.12, 0, G); sc.rotation.x = -0.28; K.box(0.34, 0.22, 0.012, K.std({ color: '#3A3C40', roughness: 0.4, metalness: 0.6 }), 0, 0, 0, { parent: sc });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.195), new THREE.MeshBasicMaterial({ map: K.tex(scr) })); sp.position.set(0, 0.11, 0.007); sc.add(sp); }
  K.box(0.045, 0.012, 0.11, K.std({ color: '#1A1A1C', roughness: 0.4, metalness: 0.5 }), 0, top, -0.6, { shadow: false }); K.box(0.012, 0.002, 0.012, K.std({ color: '#FF3A2A', emissive: '#FF3A2A', emissiveIntensity: 2 }), 0.012, top + 0.012, -0.64, { shadow: false });
  { const G = K.grp(0.45, top, -0.75, -0.3); K.box(0.12, 0.05, 0.1, K.std({ color: '#2A1A14', roughness: 0.5 }), 0, 0, 0, { parent: G }); const lid = K.box(0.12, 0.012, 0.1, K.std({ color: '#2A1A14', roughness: 0.5 }), 0, 0.05, -0.05, { parent: G }); lid.rotation.x = -1.2; lid.position.set(0, 0.05, -0.05);
    K.box(0.1, 0.01, 0.08, K.std({ color: '#E8E0D0', roughness: 0.9 }), 0, 0.045, 0.005, { parent: G, shadow: false }); K.cyl(0.018, 0.018, 0.008, K.std({ color: '#C8C8C0', roughness: 0.2, metalness: 0.9 }), 0, 0.052, 0.005, { parent: G, seg: 18 }); }
  mug(K, 0.72, top, -0.2, '#2E4A6A'); K.box(0.21, 0.006, 0.297, M.paper, 0.15, top, -0.2, { shadow: false }).rotation.y = 0.2;
  // (M13.table: the contract filings over the table, highlighted pages, the waterfront plat with four buildings circled)
  if (def.filings) {
    const r = K.rng(617), hl = K.std({ color: '#F4F0E4', roughness: 0.9 });
    const page = () => { const [c, x] = cv(256, 362); x.fillStyle = '#F6F4EE'; x.fillRect(0, 0, 256, 362); x.fillStyle = '#3A3A3A'; for (let i = 0; i < 24; i++) x.fillRect(20, 30 + i * 13, 150 + ((i * 37) % 70), 4); x.fillStyle = 'rgba(250,240,60,0.55)'; x.fillRect(16, 30 + 6 * 13 - 4, 200, 12); x.fillRect(16, 30 + 15 * 13 - 4, 160, 12); return c; };
    const pm = K.std({ map: K.tex(page()), roughness: 0.9 });
    for (let i = 0; i < 7; i++) { const p = K.box(0.21, 0.003, 0.297, i % 2 ? pm : hl, -0.75 + r() * 0.5 + (i > 3 ? 1.0 : 0), top + 0.002 + i * 0.002, -0.3 - r() * 0.35, { shadow: false }); p.rotation.y = (r() - 0.5) * 0.7; }
    const plat = (() => { const [c, x] = cv(768, 512); x.fillStyle = '#EEF0EA'; x.fillRect(0, 0, 768, 512); x.fillStyle = '#B8C8D8'; x.fillRect(0, 0, 768, 120); x.fillStyle = '#5A6A7A'; x.font = '700 28px Arial'; x.fillText('SAN FRANCISCO BAY', 260, 70);
      x.strokeStyle = '#3A3A3A'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 120); x.lineTo(768, 120); x.stroke(); x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.strokeRect(40 + i * 120, 150, 100, 70 + (i % 2) * 30); } x.fillStyle = '#9A9A90'; x.fillRect(0, 300, 768, 40); x.fillStyle = '#3A3A3A'; x.font = '20px Arial'; x.fillText('TERRY A FRANCOIS BLVD', 280, 327);
      for (let i = 0; i < 7; i++) x.strokeRect(30 + i * 105, 360, 90, 110); x.fillText('PARCEL PLAT  BLK 8721', 30, 500);
      x.strokeStyle = '#D21E1E'; x.lineWidth = 6; for (const [cx, cy] of [[90, 190], [330, 200], [570, 190], [450, 195]]) { x.beginPath(); x.ellipse(cx, cy, 70, 55, 0.1, 0, 7); x.stroke(); }
      x.fillStyle = '#D21E1E'; x.font = '700 34px Arial'; x.fillText('COLD', 535, 268); return c; })();
    K.box(0.62, 0.003, 0.42, K.std({ map: K.tex(plat), roughness: 0.9 }), 0.05, top + 0.018, -0.5, { shadow: false }).rotation.y = -0.08;
    K.box(0.3, 0.05, 0.24, K.std({ color: '#C8B898', roughness: 0.8 }), 0.75, top, -0.75); }
  // the whiteboard on the left wall: the handwritten timeline (marker, arrows), magnets, a photo or two
  { const [c, x] = cv(1024, 512); x.fillStyle = '#F4F6F4'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = 'rgba(160,170,170,0.35)'; x.lineWidth = 18; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(100 + i * 180, 40); x.lineTo(60 + i * 200, 480); x.stroke(); }
    x.strokeStyle = '#1A2A6A'; x.lineWidth = 5; x.beginPath(); x.moveTo(60, 250); x.lineTo(960, 250); x.stroke(); x.font = 'italic 700 38px "Marker Felt", "Comic Sans MS", cursive'; x.fillStyle = '#1A2A6A';
    const notes = [['D2', 'dock  3rd St?'], ['D3', 'market  robbery'], ['D4', 'bag  station lot'], ['D5', 'Ruiz  statement'], ['D6', 'body shop']];
    notes.forEach(([a, b], i) => { const px = 80 + i * 185; x.beginPath(); x.moveTo(px, 236); x.lineTo(px, 264); x.stroke(); x.fillText(a, px - 18, 220); x.font = 'italic 600 26px "Marker Felt", "Comic Sans MS", cursive'; x.fillText(b, px - 30, 300); x.font = 'italic 700 38px "Marker Felt", "Comic Sans MS", cursive'; });
    x.fillStyle = '#B21E1E'; x.fillText('WHO OWNS THE CONTRACT?', 120, 110); x.strokeStyle = '#B21E1E'; x.beginPath(); x.moveTo(600, 120); x.lineTo(700, 200); x.stroke();
    x.fillStyle = '#1A2A6A'; x.font = 'italic 600 30px "Marker Felt", "Comic Sans MS", cursive'; x.fillText('task force  ->  contractor  ->  waterfront', 120, 400); x.fillText('cold storage = ?', 120, 450);
    for (const [mx, my] of [[40, 30], [980, 30], [500, 30]]) { x.fillStyle = '#D23A2A'; x.beginPath(); x.arc(mx, my, 10, 0, 7); x.fill(); }
    const G = K.grp(-w / 2 + 0.02, 1.0, 0.1, PI / 2); K.box(1.8, 0.95, 0.02, K.std({ color: '#B8BCC0', roughness: 0.3, metalness: 0.7 }), 0, 0, 0, { parent: G }); const bp = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.89), K.std({ map: K.tex(c), roughness: 0.25 })); bp.position.set(0, 0.475, 0.012); G.add(bp);
    K.box(1.2, 0.03, 0.06, K.std({ color: '#B8BCC0', roughness: 0.3, metalness: 0.7 }), 0, -0.02, 0.03, { parent: G }); }
  // the banker's boxes stacked by the right wall, a coat rack by the door with a coat on it, a small filing cabinet
  { const bx = K.std({ color: '#E2D8C0', roughness: 0.9 }), lbl = K.std({ map: sign(K, ['CASE FILES', { t: 'BOX 3 / 7', font: '600 60px Arial' }], { w: 512, h: 256, bg: '#F6F2E6', fg: '#2A2A2A', font: '700 70px Arial' }) });
    for (const [x, y, z, ry] of [[w / 2 - 0.35, 0, -1.2, 0.05], [w / 2 - 0.35, 0, -0.75, -0.04], [w / 2 - 0.35, 0.3, -1.0, 0.1], [w / 2 - 0.4, 0, 0.4, 0.02]]) { const G = K.grp(x, y, z, ry - PI / 2); K.box(0.4, 0.3, 0.32, bx, 0, 0, 0, { parent: G }); K.box(0.16, 0.08, 0.002, lbl, 0, 0.14, 0.161, { parent: G, shadow: false }); } }
  { const G = K.grp(w / 2 - 0.4, 0, d / 2 - 0.45); K.cyl(0.18, 0.2, 0.03, M.black, 0, 0, 0, { parent: G }); K.cyl(0.018, 0.018, 1.75, M.black, 0, 0, 0, { parent: G }); for (let i = 0; i < 4; i++) { const a = i * PI / 2; K.box(0.16, 0.015, 0.015, M.black, Math.sin(a) * 0.08, 1.68, Math.cos(a) * 0.08, { parent: G }).rotation.y = a; }
    K.box(0.42, 0.9, 0.16, K.std({ color: '#3A3428', roughness: 0.9 }), 0.05, 0.85, 0.06, { parent: G, r: 0.05 }); }
  K.cabinet(-w / 2 + 0.35, -1.6, PI / 2, 0.5, 1.0, K.std({ color: '#8A8E90', roughness: 0.45, metalness: 0.5 }));
  K.deskLamp(-0.75, top, -0.75);
  K.door(1.3, d / 2 - 0.03, PI, K.std({ color: '#A89878', roughness: 0.55 }), { w: 0.95, glass: true });
  K.clock(w / 2 - 0.01, 2.2, 0.9, -PI / 2);
  return out(ph, {
    light: { sun: { from: [0, 5, -12], to: [0, 0, 0], ext: 4, kScale: 0.6 }, windowK: 1.1, points: [{ at: [0, h - 0.2, -0.4], k: 1.1, color: '#F2F4F6', dist: 6 }, { at: [-0.75, 1.15, -0.75], k: 0.9, color: '#FFC88A', dist: 2.6 }, { at: [0, h - 0.2, 1.3], k: 0.8, color: '#F2F4F6', dist: 5 }] },
    key: 1.3,
    marks: { jakeSeat: [0.4, 0.45, 0.3], parkStand: [-0.5, 0, -1.3], techStand: [0.95, 0, 0.0], recorder: [0.0, 0.78, -0.6], tableHead: [-0.9, 0.45, -1.35], sideL: [-1.3, 0, -0.5], sideR: [1.3, 0, -0.5], parkTable: [0.6, 0, -1.35], laptop: [-0.35, 0.78, -0.55], window: [0, 1.6, -d / 2], door: [1.3, 1.2, d / 2], board: [-w / 2 + 0.05, 1.5, 0.1] },
    // (the wide from the door's corner with the window behind Park; the phone's from the same corner, taller)
    shots: { wide: { pos: [1.9, 1.62, 1.85], look: [-0.6, 1.0, -1.4], fov: 58 }, phone: { pos: [1.85, 1.6, 1.9], look: [-0.45, 0.95, -1.1], fov: 72 }, table: { pos: [0.6, 1.75, 0.6], look: [-0.05, 0.76, -0.5], fov: 50 } },
  });
}

/* ============================================================ Tidewater, the waterfront restaurant -- */
// (s2q1, places) Mission 04's lunch (PLACES.md fidi-restaurant: "Tidewater", the Embarcadero at Washington St; the
// signed-off scene: white tablecloths, the Bay Bridge out the window, Price already at the table). It had played in Mog
// City's stock pizzeria (the story's 'restaurant' interior had no room of its own: a checker floor, brick, the window's
// lettering read backwards from inside, a '.50' menu board). Laid out as the other rooms: the glass at -z, the way in at +z.
// The room: wide oak planks, white plaster over a navy wainscot, a beamed white ceiling with opal globe pendants, a long
// navy leather banquette down the left with its two-tops, a lit wine wall down the right, the bar and the host stand at
// the back; every table in white cloth (the cloth's folds hang from its edge), set: charger and plate, the napkin folded,
// cutlery, a wine glass and a water tumbler, a candle in glass and a bud vase. The hero table by the window, its three
// chairs and three seated marks (price, doug, jake). No word on the glass (so nothing reads backwards from inside); the
// name is on the bar's back wall in brass, facing the room.
// The window is a depth plate, not a card: the deck outside with its rail, the bay's water to the far shore, the Bay
// Bridge's west span modelled (its four towers, the centre anchorage, the cables' sag, the deck's truss) running from the
// near right out to Yerba Buena Island, sailboats and a ferry on the water between, Treasure Island and the East Bay
// hills last; the room's air (fog) takes the far things toward the hour's haze
let CLOTH_TEX = null;
function clothTex() {
  if (CLOTH_TEX) return CLOTH_TEX; const [c, g] = cv(256, 256); g.fillStyle = '#F6F4EE'; g.fillRect(0, 0, 256, 256);
  const d = g.getImageData(0, 0, 256, 256), D = d.data; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, v = ((x % 2) ^ (y % 2)) * 5 - 2 + ((x * 7 + y * 13) % 5) - 2; D[i] += v; D[i + 1] += v; D[i + 2] += v; } g.putImageData(d, 0, 0);
  CLOTH_TEX = K0tex(c); CLOTH_TEX.wrapS = CLOTH_TEX.wrapT = THREE.RepeatWrapping; CLOTH_TEX.repeat.set(6, 6); return CLOTH_TEX;
}
// a round table in white cloth: its top, the cloth over the edge hanging in soft folds to a little off the floor
function clothTable(K, x, z, { r = 0.55, h = 0.75, cloth } = {}) {
  const G = K.grp(x, 0, z);
  K.cyl(0.05, 0.06, h - 0.02, K.mat.black, 0, 0, 0, { parent: G, seg: 10 }); K.cyl(0.26, 0.28, 0.03, K.mat.black, 0, 0, 0, { parent: G, seg: 18 });
  K.cyl(r, r, 0.025, cloth, 0, h - 0.025, 0, { parent: G, seg: 40 });
  const drop = 0.5, g = new THREE.CylinderGeometry(r + 0.012, r + 0.05, drop, 72, 6, true), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const xx = p.getX(k), zz = p.getZ(k), yy = p.getY(k), t = 0.5 - yy / drop, a = Math.atan2(zz, xx), f = 1 + t * (0.035 * Math.sin(a * 14) + 0.02 * Math.sin(a * 23 + 1.3)); p.setX(k, xx * f); p.setZ(k, zz * f); }
  g.computeVertexNormals(); const sk = new THREE.Mesh(g, cloth); sk.material.side = THREE.DoubleSide; sk.position.y = h - drop / 2; sk.castShadow = true; sk.receiveShadow = true; G.add(sk);
  return G;
}
// a wine glass (lathed) and a tumbler, in clear glass
const WINE_PROF = [[0, 0], [0.036, 0], [0.036, 0.004], [0.004, 0.008], [0.0035, 0.1], [0.02, 0.112], [0.038, 0.14], [0.041, 0.175], [0.036, 0.205], [0.034, 0.21]].map(([a, b]) => new THREE.Vector2(a, b));
const TUMB_PROF = [[0, 0], [0.033, 0], [0.036, 0.004], [0.038, 0.11], [0.036, 0.11], [0.034, 0.008], [0, 0.008]].map(([a, b]) => new THREE.Vector2(a, b));
// a place setting at a table's edge (G's frame: the diner at +z, the table's middle at -z): charger, plate, the folded
// napkin, fork and knife, the glasses to the right; `dish` puts lunch on the plate
function placeSetting(K, parent, { glass, cut, dish = false, wine = 0, seed = 1 } = {}) {
  const M = K.mat, white = K.std({ color: '#F6F4EF', roughness: 0.22 }), r = K.rng(seed);
  K.cyl(0.155, 0.155, 0.006, K.std({ color: '#C8B896', roughness: 0.35, metalness: 0.4 }), 0, 0, 0, { parent, seg: 32, shadow: false });
  K.cyl(0.135, 0.11, 0.016, white, 0, 0.006, 0, { parent, seg: 32 });
  if (dish) { K.cyl(0.07, 0.075, 0.022, K.std({ color: '#E8DCC2', roughness: 0.5 }), -0.01, 0.02, 0.0, { parent, seg: 18 }); K.box(0.09, 0.018, 0.05, K.std({ color: '#F2E8D8', roughness: 0.35 }), 0.02, 0.04, -0.01, { parent, r: 0.008 });
    const gr = []; for (let i = 0; i < 9; i++) gr.push([-0.05 + r() * 0.1, 0.045, 0.02 + r() * 0.05, 0.012, 0.004, 0.006, r() * 3, ['#4A7A2E', '#6A9A3A', '#C83A2A'][i % 3]]); many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.6 }), gr, { parent, shadow: false }); }
  // (the napkin folded on the left, the fork on it; the knife on the right, its edge in)
  K.box(0.11, 0.012, 0.18, K.std({ color: '#ECEAE2', roughness: 0.9 }), -0.21, 0.0, 0.0, { parent, r: 0.004 });
  K.box(0.016, 0.004, 0.18, cut, -0.21, 0.013, 0.0, { parent, shadow: false }); K.box(0.014, 0.003, 0.2, cut, 0.19, 0.002, 0.0, { parent, shadow: false });
  const wg = new THREE.Mesh(new THREE.LatheGeometry(WINE_PROF, 20), glass); wg.position.set(0.17, 0, -0.17); wg.castShadow = false; parent.add(wg);
  if (wine) { const wn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.035 * wine + 0.005, 16), K.std({ color: '#E8D27A', roughness: 0.1, transparent: true, opacity: 0.75 })); wn.position.set(0.17, 0.115 + (0.035 * wine) / 2, -0.17); parent.add(wn); }
  const tb = new THREE.Mesh(new THREE.LatheGeometry(TUMB_PROF, 18), glass); tb.position.set(0.07, 0, -0.21); parent.add(tb);
  const wat = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.032, 0.07, 14), K.std({ color: '#DCEAF0', roughness: 0.05, transparent: true, opacity: 0.35 })); wat.position.set(0.07, 0.043, -0.21); parent.add(wat);
}
// the Bay Bridge's west span seen from the Embarcadero, modelled at a fifth of its size a fifth as far off (so it stands
// as it does in the window, and moves against the near things as a lens moves): from a (its city end) to b (Yerba Buena)
function bayBridge(K, a, b, { steel, concrete, sun = 1 } = {}) {
  const G = K.grp(0, 0, 0), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ry = Math.atan2(ux, uz);
  const P = (t) => [a[0] + dx * t, a[1] + dz * t];
  const deckY = 12, towerH = 34, water = -4;
  // (the double deck as one long truss box, its upper rail, the piers under it)
  const T = K.grp(0, 0, 0, 0, G); T.position.set(a[0] + dx / 2, 0, a[1] + dz / 2); T.rotation.y = ry;
  K.box(2.2, 2.0, L, steel, 0, deckY - 2.0, 0, { parent: T, shadow: false });
  K.box(2.4, 0.25, L, concrete, 0, deckY, 0, { parent: T, shadow: false });
  // (its truss: the diagonals along the side facing the city, a dark band under them)
  { const n = Math.floor(L / 3.2), tr = []; for (let i = 0; i < n; i++) { const zz = -L / 2 + (i + 0.5) * (L / n); tr.push([1.12, deckY - 1.0, zz, 0.08, 2.4, 0.12, 0, null, (i % 2 ? 1 : -1) * 0.7]); }
    many(K, new THREE.BoxGeometry(1, 1, 1), steel, tr, { parent: T, shadow: false }); }
  // (the towers: two legs with their X bracing to their tops; the centre anchorage a concrete block; the piers)
  const towers = [0.113, 0.34, 0.568, 0.795], legs = [];
  for (const t of towers) { const [x, z] = P(t), TG = K.grp(x, water, z, ry, G);
    K.box(3.4, 3, 3.6, concrete, 0, 0, 0, { parent: TG, shadow: false });
    for (const s of [-1, 1]) K.box(0.9, towerH - water, 1.0, steel, s * 1.25, 3, 0, { parent: TG, shadow: false });
    for (let k = 0; k < 5; k++) { const y0 = 3 + k * (towerH - water - 3) / 5, hh = (towerH - water - 3) / 5; for (const s of [-1, 1]) legs.push([x, water + y0 + hh / 2, z, 0.25, hh * 1.18, 0.25, ry, null, 0, s * 0.72]); }
    K.box(3.2, 0.7, 1.0, steel, 0, towerH - water - 0.7 + 3, 0, { parent: TG, shadow: false }); }
  many(K, new THREE.BoxGeometry(1, 1, 1), steel, legs, { parent: G, shadow: false });
  // (s2 round 2: the centre anchorage had been one plain box behind Price's head in 11. It steps in now as the real one
  // does: a wide footing, the shaft in two setbacks with vertical recessed panels and a cornice, the cable housing on top
  // with its cap; shaded darker below where the water stains it)
  { const [x, z] = P(0.454), AG = K.grp(x, water, z, ry, G), Hh = deckY - water, dk = K.std({ color: '#8E8A82', roughness: 0.95 }), stain = K.std({ color: '#76736C', roughness: 0.95 });
    K.box(7.2, 3.2, 11, stain, 0, 0, 0, { parent: AG, shadow: false });
    K.box(6.0, Hh * 0.55, 9.6, concrete, 0, 3.2, 0, { parent: AG, shadow: false });
    K.box(5.2, Hh * 0.45 + 1.2, 8.4, concrete, 0, 3.2 + Hh * 0.55, 0, { parent: AG, shadow: false });
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) K.box(0.25, Hh * 0.75, 1.1, dk, sx * 3.02, 4.2, -3.3 + k * 2.2, { parent: AG, shadow: false });
    K.box(5.8, 0.6, 9.0, dk, 0, Hh + 4.4, 0, { parent: AG, shadow: false });
    K.box(3.6, 3.4, 6.2, concrete, 0, Hh + 5.0, 0, { parent: AG, shadow: false }); K.box(4.0, 0.45, 6.6, dk, 0, Hh + 8.4, 0, { parent: AG, shadow: false }); }
  for (let t = 0.02; t < 1; t += 0.045) { if (towers.some((q) => Math.abs(q - t) < 0.03) || Math.abs(t - 0.454) < 0.04) continue; const [x, z] = P(t); K.box(1.4, deckY - water - 2, 1.4, concrete, x, water, z, { parent: G, shadow: false }); }
  // (the main cables: from each anchorage over the towers, sagging to just above the deck at mid span; the hangers)
  const cable = (t0, t1, y0, y1, sag) => { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24, [x, z] = P(t0 + (t1 - t0) * u), y = y0 + (y1 - y0) * u - sag * 4 * u * (1 - u); pts.push(new THREE.Vector3(x, y, z)); } return pts; };
  const spans = [[0.0, 0.113, deckY + 1, towerH + 3, 2], [0.113, 0.34, towerH + 3, towerH + 3, towerH - deckY - 1], [0.34, 0.454, towerH + 3, deckY + 3, 2], [0.454, 0.568, deckY + 3, towerH + 3, 2], [0.568, 0.795, towerH + 3, towerH + 3, towerH - deckY - 1], [0.795, 0.909, towerH + 3, deckY + 1, 2]];
  const hang = [];
  for (const [t0, t1, y0, y1, sag] of spans) for (const s of [-1, 1]) { const pts = cable(t0, t1, y0, y1, sag).map((v) => v.add(new THREE.Vector3(-uz * s * 1.25, 0, ux * s * 1.25)));
    const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.18, 4, false), steel); G.add(tb);
    if (s > 0) for (let i = 1; i < pts.length - 1; i++) { const q = pts[i], hh = q.y - deckY; if (hh > 0.6) hang.push([q.x, deckY + hh / 2, q.z, 0.05, hh, 0.05]); } }
  many(K, new THREE.BoxGeometry(1, 1, 1), steel, hang, { parent: G, shadow: false });
  void sun; return G;
}
function fidiRestaurant(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 11, d = 9, h = 3.8, nt = ph.mood === 'night';
  const oak = K.surf(SURF.planks('#9A7048', 611), [3, 4], { roughness: 0.42 });
  const plaster = K.scan('plaster', { tint: '#D4C8B2', rough: 0.9, nscale: 0.5, color: false }), navy = K.std({ color: '#1E2A3A', roughness: 0.5 }), brass = M.brass;
  // (the window wall: four tall bays, floor to ceiling but for a low sill)
  const bays = [-3.9, -1.3, 1.3, 3.9];
  K.room({ w, d, h, floor: oak, wall: plaster, ceiling: K.std({ color: '#F2EEE6', roughness: 0.85 }), skirting: navy, crown: K.std({ color: '#E8E2D6', roughness: 0.7 }), panels: false, ao: 0.4,
    holes: bays.map((x) => ({ wall: 'back', x, y: 0.3, w: 2.4, h: 3.2 })) });
  const WG = walls(K, w, d);
  // (the navy wainscot round three walls, its cap rail)
  for (const [G, len] of [[WG.left, d], [WG.right, d], [WG.front, w]]) { K.box(len - 0.02, 1.0, 0.025, navy, 0, 0, 0.012, { parent: G, shadow: false }); K.box(len, 0.04, 0.05, K.std({ color: '#2A3648', roughness: 0.45 }), 0, 1.0, 0.025, { parent: G, shadow: false }); }
  // the ceiling's beams and the opal globe pendants on brass stems
  const beam = K.std({ color: '#C8B08A', roughness: 0.7 });
  for (let i = -2; i <= 2; i++) K.box(0.22, 0.26, d, beam, i * 2.2, h - 0.26, 0, { shadow: false });
  const opal = K.std({ color: '#FFF6E6', emissive: '#FFE6BE', emissiveIntensity: nt ? 2.0 : 1.1, roughness: 0.5 });
  const globes = [[-3.3, -2.4], [0.6, -2.2], [3.6, -2.4], [-3.3, 0.8], [0, 0.6], [3.3, 0.8], [-1.6, 2.6], [1.8, 2.6]];
  for (const [x, z] of globes) { K.cyl(0.006, 0.006, 1.3, brass, x, h - 1.3, z, { seg: 6, shadow: false }); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), opal); gl.position.set(x, h - 1.42, z); K.group.add(gl); K.cyl(0.045, 0.03, 0.06, brass, x, h - 1.32, z, { seg: 12, shadow: false }); }
  // the windows: slim bronze frames, a transom bar; the glass faintly catching the room
  const bronze = K.std({ color: '#3A3026', roughness: 0.35, metalness: 0.6 });
  for (const x of bays) K.window({ x, z: -d / 2, y: 0.3, w: 2.4, h: 3.2, city: false, frameM: bronze, mullions: 1, light: 1, sill: true });
  // ---- the outlook (all of it out past the glass) ----
  const haze = ph.bg || '#C9D8E6';
  // (the deck outside: planks to a glass-and-steel rail, two closed umbrellas, a heater)
  { const deckM = K.surf(SURF.planks('#8A7458', 613), [6, 2], { roughness: 0.8 }); K.plane(w + 6, 4.4, deckM, 0, -0.02, -d / 2 - 2.2, { rx: -PI / 2 });
    K.box(w + 6, 0.06, 0.06, M.steel, 0, 1.05, -d / 2 - 4.3, { shadow: false }); K.box(w + 6, 0.04, 0.04, M.steel, 0, 0.1, -d / 2 - 4.3, { shadow: false });
    for (let x = -8; x <= 8; x += 1.6) K.box(0.05, 1.1, 0.05, M.steel, x, 0, -d / 2 - 4.3, { shadow: false });
    K.box(w + 6, 0.95, 0.012, K.std({ color: '#DDE8EE', roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false }), 0, 0.1, -d / 2 - 4.29, { shadow: false });
    for (const x of [-3.9, 4.6]) { K.cyl(0.025, 0.025, 2.6, M.steel, x, 0, -d / 2 - 2.6, { seg: 8 }); K.cyl(0.02, 0.15, 1.5, K.std({ color: '#2A3446', roughness: 0.85 }), x, 1.2, -d / 2 - 2.6, { seg: 14 }); K.cyl(0.004, 0.004, 0.08, K.mat.steel, x, 2.7, -d / 2 - 2.6, { seg: 6, shadow: false }); K.cyl(0.3, 0.34, 0.06, K.mat.black, x, 0, -d / 2 - 2.6, { seg: 14 }); }
    K.cyl(0.05, 0.08, 2.1, M.steel, -1.6, 0, -d / 2 - 3.6, { seg: 10 }); K.cyl(0.32, 0.1, 0.2, M.steel, -1.6, 2.1, -d / 2 - 3.6, { seg: 14 }); }
  // (the water: from under the deck to the far shore, its ripples; pilings near)
  { const [c, g] = cv(512, 512), rr = K.rng(615); g.fillStyle = '#5A7580'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) { const x = rr() * 512, y = rr() * 512, l = 6 + rr() * 26; g.strokeStyle = rr() < 0.5 ? 'rgba(220,235,240,0.18)' : 'rgba(30,50,60,0.22)'; g.lineWidth = 1 + rr() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rr() - 0.5) * 2); g.stroke(); }
    const t = K.tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 30);
    const wm = K.std({ map: t, color: '#6E8A96', roughness: 0.12, metalness: 0.1 }); wm.envMapIntensity = 1.6;
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), wm); wp.rotation.x = -PI / 2; wp.position.set(0, -3.6, -d / 2 - 350); wp.receiveShadow = false; K.group.add(wp);
    const pl = []; for (let i = 0; i < 9; i++) pl.push([-7 + i * 1.8, -3.6, -d / 2 - 4.6 - (i % 2) * 0.4, 0.16, 3.6, 0.16]); many(K, new THREE.CylinderGeometry(1, 1, 1, 8), K.std({ color: '#4A3C30', roughness: 0.9 }), pl.map((q) => [q[0], q[1] + 1.8, q[2], q[3], q[4], q[5]]), { shadow: false }); }
  // (the Bay Bridge, its steel the grey-silver it is painted; the city's end near the right edge, out to the island)
  const steel = K.std({ color: '#AEB4BA', roughness: 0.5, metalness: 0.5 }), conc = K.std({ color: '#B8B2A6', roughness: 0.9 });
  const far0 = K.group.children.length;
  bayBridge(K, [120, -d / 2 - 110], [-70, -d / 2 - 470], { steel, concrete: conc });
  // (Yerba Buena Island where it lands, Treasure Island low to its left, the East Bay hills last; the city's own towers by
  // the bridge's foot at the right edge)
  { const hill = K.std({ color: '#5E6E4A', roughness: 1 }), far = K.std({ color: '#7E8A7A', roughness: 1 });
    const yb = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI / 2), hill); yb.scale.set(70, 30, 55); yb.position.set(-95, -4, -d / 2 - 500); K.group.add(yb);
    K.box(160, 3, 70, far, -230, -4, -d / 2 - 590, { shadow: false });
    const ridge = new THREE.Shape(); ridge.moveTo(-900, 0); for (let i = 0; i <= 40; i++) ridge.lineTo(-900 + i * 45, 30 + 18 * Math.sin(i * 0.7) + 10 * Math.sin(i * 1.9)); ridge.lineTo(900, 0); ridge.closePath();
    const rm = new THREE.Mesh(new THREE.ShapeGeometry(ridge), K.std({ color: '#8C9AA2', roughness: 1 })); rm.position.set(0, -4, -d / 2 - 595); K.group.add(rm);
    const tw = []; const rr = K.rng(617); for (let i = 0; i < 9; i++) { const hh = 25 + rr() * 60; tw.push([190 + i * 14 + rr() * 8, -4 + hh / 2, -d / 2 - 120 - rr() * 60, 9 + rr() * 6, hh, 9 + rr() * 6, 0, ['#C8C4BC', '#A8B0B8', '#D8D2C8'][i % 3]]); }
    many(K, new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.7 }), tw, { shadow: false }); }
  // (on the water: two sailboats and a ferry)
  { const hullM = K.std({ color: '#F4F2EC', roughness: 0.4 }), sailM = K.std({ color: '#FBFAF6', roughness: 0.8, side: THREE.DoubleSide });
    for (const [x, z, s] of [[-30, -d / 2 - 90, 1], [55, -d / 2 - 210, 1.3]]) { const B = K.grp(x, -3.6, z, 0.6); K.box(1.2 * s, 0.7 * s, 4.5 * s, hullM, 0, 0, 0, { parent: B, r: 0.2 }); K.cyl(0.05, 0.05, 7 * s, M.steel, 0, 0.7 * s, 0.4 * s, { parent: B, seg: 6 });
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 6.6 * s); sh.lineTo(-2.6 * s, 0.3 * s); sh.closePath(); const sm = new THREE.Mesh(new THREE.ShapeGeometry(sh), sailM); sm.position.set(0, 0.9 * s, 0.35 * s); sm.rotation.y = PI / 2 + 0.3; B.add(sm); }
    const F = K.grp(-150, -3.6, -d / 2 - 330, 1.2); K.box(5, 2.2, 22, K.std({ color: '#E8E6E0', roughness: 0.5 }), 0, 0, 0, { parent: F, shadow: false }); K.box(4.2, 2.2, 14, K.std({ color: '#2A3A4A', roughness: 0.4 }), 0, 2.2, 0, { parent: F, shadow: false }); K.box(4.2, 0.4, 14.5, K.std({ color: '#F2F0EA', roughness: 0.5 }), 0, 4.4, 0, { parent: F, shadow: false }); }
  // (s2 round 2: the bridge, the islands, the hills and the boats a quarter further out (each scaled with its distance, so
  // the view frames as before), where the room's haze takes more of them: the plate read too near behind Price)
  for (const o of K.group.children.slice(far0)) { o.position.multiplyScalar(1.25); o.scale.multiplyScalar(1.25); }
  // (the sky behind it all: the hour's sky, past the haze)
  { const sky = ph.sky ? phaseSky(ph, { seed: 619 }) : cityLayer('sky', { night: ph.lit, golden: ph.phase === 'golden', seed: 619 }); const sp = new THREE.Mesh(new THREE.PlaneGeometry(3300, 1150), new THREE.MeshBasicMaterial({ map: sky, fog: false, depthWrite: false })); sp.position.set(0, 200, -d / 2 - 760); sp.renderOrder = -20; K.group.add(sp); }
  // ---- the room ----
  const cloth = K.std({ map: clothTex(), color: '#E4DFD6', roughness: 0.92 }), cut = K.std({ color: '#D8DADC', roughness: 0.22, metalness: 0.9 });
  const glass = K.std({ color: '#E8F0F4', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }); glass.envMapIntensity = 1.8;
  const chairWood = K.std({ color: '#3A2618', roughness: 0.42 }), seatM = K.std({ color: '#2A3446', roughness: 0.7 });
  const candleM = K.std({ color: '#FFF2D6', emissive: '#FFC27A', emissiveIntensity: nt ? 2.2 : 1.0, roughness: 0.3, transparent: true, opacity: 0.85 });
  // a table, set for n, the diners' places round it (angle list from +x, CCW toward -z), chairs pulled up
  const setTable = (x, z, angles, { r = 0.55, dish = false, wine = [], seats = true, seed = 1 } = {}) => {
    clothTable(K, x, z, { r, cloth });
    angles.forEach((a, i) => { const ca = Math.cos(a), sa = Math.sin(a), px = x + ca * (r - 0.17), pz = z + sa * (r - 0.17), hd = Math.atan2(x - px, z - pz);
      const S = K.grp(px, 0.752, pz, hd + PI); placeSetting(K, S, { glass, cut, dish, wine: wine[i] || 0, seed: seed * 7 + i });
      if (seats) { const cx = x + ca * (r + 0.32), cz = z + sa * (r + 0.32); K.chair(cx, cz, Math.atan2(x - cx, z - cz), chairWood, seatM); } });
    // (the candle in its glass, the bud vase with one rose, salt and pepper)
    K.cyl(0.035, 0.03, 0.07, glass, x + 0.06, 0.752, z + 0.04, { seg: 14, shadow: false }); K.cyl(0.018, 0.018, 0.03, candleM, x + 0.06, 0.756, z + 0.04, { seg: 10, shadow: false });
    K.cyl(0.018, 0.026, 0.14, K.std({ color: '#DCE8EC', roughness: 0.05, transparent: true, opacity: 0.5 }), x - 0.07, 0.752, z - 0.02, { seg: 12, shadow: false });
    { const rose = new THREE.Mesh(roseCupGeometry(), K.std({ color: '#B8404E', roughness: 0.55, side: THREE.DoubleSide })); rose.position.set(x - 0.07, 0.945, z - 0.02); K.group.add(rose); K.cyl(0.006, 0.002, 0.012, M.plant, x - 0.07, 0.935, z - 0.02, { seg: 8, shadow: false }); K.cyl(0.003, 0.003, 0.08, M.plant, x - 0.07, 0.87, z - 0.02, { seg: 5, shadow: false }); }
    for (const s of [-1, 1]) K.cyl(0.012, 0.014, 0.05, s < 0 ? K.std({ color: '#F4F2EC', roughness: 0.3 }) : K.std({ color: '#2A2A2A', roughness: 0.3 }), x - 0.12 + s * 0.02, 0.752, z + 0.1, { seg: 10, shadow: false });
  };
  // the hero table by the window (its marks below): Price's place toward the glass, Doug's and Jake's round it; lunch
  // on the plates, Price's wine glass half full, the bread between them
  const HT = [1.15, -2.2], seatA = [-1.3694, 2.8194, 0.7250];
  setTable(HT[0], HT[1], seatA, { r: 0.56, dish: true, wine: [0.6, 0, 0.2], seed: 3 });
  { const bb = K.grp(HT[0] - 0.05, 0.752, HT[1] + 0.12); K.cyl(0.11, 0.08, 0.05, K.std({ color: '#C8A878', roughness: 0.9 }), 0, 0, 0, { parent: bb, seg: 16 }); many(K, new THREE.SphereGeometry(1, 10, 8), K.std({ color: '#C88A4A', roughness: 0.7 }), [[0.03, 0.06, 0, 0.05, 0.03, 0.035], [-0.04, 0.06, 0.02, 0.045, 0.028, 0.033], [0, 0.07, -0.04, 0.04, 0.028, 0.03]], { parent: bb }); }
  // the other tables by the glass and down the room, set and waiting; the banquette's two-tops along the left
  setTable(-2.6, -2.5, [PI * 0.25, PI * 1.25], { seed: 11 }); setTable(3.6, -2.7, [PI * 0.5, PI * 1.5, 0, PI], { r: 0.6, seed: 13 });
  setTable(-1.2, 0.4, [0, PI], { seed: 17 }); setTable(2.6, 0.7, [PI * 0.5, PI * 1.5], { seed: 19 });
  // (the banquette: a long navy leather bench against the left wall, its tufted back, and its small tables)
  { const lth = K.std({ color: '#1E2C44', roughness: 0.45 }); K.box(0.6, 0.45, 6.4, chairWood, -w / 2 + 0.32, 0, 0.0, {}); K.box(0.58, 0.12, 6.4, lth, -w / 2 + 0.32, 0.45, 0, { r: 0.04 }); K.box(0.16, 0.6, 6.4, lth, -w / 2 + 0.1, 0.55, 0, { r: 0.05 });
    const tufts = []; for (let i = 0; i < 26; i++) for (const y of [0.72, 0.95]) tufts.push([-w / 2 + 0.19, y, -3.1 + i * 0.25, 0.012, 0.012, 0.012]); many(K, new THREE.SphereGeometry(1, 6, 4), K.std({ color: '#121A2A', roughness: 0.5 }), tufts, { shadow: false });
    for (const z of [-2.0, 0.2, 2.3]) setTable(-w / 2 + 1.05, z, [PI, 0], { r: 0.38, seats: false, seed: 23 + Math.round(z * 10) }); for (const z of [-2.0, 0.2, 2.3]) K.chair(-w / 2 + 1.75, z, -PI / 2, chairWood, seatM); }
  // (framed black-and-white photographs of the waterfront over the banquette, a picture light over each)
  for (let i = 0; i < 3; i++) { const z = -2.0 + i * 2.15; K.frame(photo(621 + i, { tone: '#B8B4AC' }), 0.7, 0.5, -w / 2 + 0.03, 1.85, z, PI / 2, M.black); K.box(0.3, 0.03, 0.06, brass, -w / 2 + 0.05, 2.22, z, { shadow: false }); }
  // (the wine wall down the right: lit oak racks of bottles lying on their sides, a ladder rail)
  { const G = K.grp(w / 2 - 0.02, 0, -0.4, -PI / 2), rack = K.std({ color: '#7A5A3A', roughness: 0.6 });
    K.box(4.6, 3.0, 0.4, rack, 0, 0.2, 0.2, { parent: G }); K.box(4.4, 2.8, 0.02, K.std({ color: '#2A1A10', emissive: '#FFB868', emissiveIntensity: nt ? 0.5 : 0.25, roughness: 0.8 }), 0, 0.3, 0.405, { parent: G, shadow: false });
    const bt = [], rr = K.rng(625); for (let row = 0; row < 14; row++) for (let col = 0; col < 26; col++) if (rr() < 0.82) bt.push([-2.1 + col * 0.165, 0.45 + row * 0.18, 0.42, 0.036, 0.15, 0.036, 0, ['#2A1A10', '#3A1E18', '#1E2A18', '#4A3A1A'][Math.floor(rr() * 4)], PI / 2]);
    many(K, new THREE.CylinderGeometry(1, 1, 2, 8), K.std({ roughness: 0.15, metalness: 0.2 }), bt, { parent: G, shadow: false });
    for (let i = 0; i <= 13; i++) K.box(4.4, 0.012, 0.05, rack, 0, 0.36 + i * 0.18, 0.43, { parent: G, shadow: false });
    at(K.cyl(0.014, 0.014, 4.4, brass, 0, 3.2, 0.5, { parent: G, rz: PI / 2 }), 3.2); }
  // (the bar at the back, the way in beside it: walnut counter, a zinc top, stools; the back bar's lit shelves, and the
  // restaurant's name over it in brass letters facing the room; the host stand by the door)
  { const G = K.grp(-1.4, 0, d / 2 - 0.02, PI), wal = K.std({ color: '#4A3020', roughness: 0.4 });
    K.box(4.0, 2.6, 0.32, wal, 0, 0, 0.16, { parent: G }); K.box(3.8, 2.0, 0.01, K.std({ color: '#3A3228', roughness: 0.05, metalness: 0.9 }), 0, 0.5, 0.325, { parent: G, shadow: false });
    const glowS = K.std({ color: '#3A2210', emissive: '#FFB868', emissiveIntensity: nt ? 1.2 : 0.6, roughness: 0.5 });
    for (const y of [1.1, 1.6, 2.1]) { K.box(3.8, 0.03, 0.26, wal, 0, y, 0.3, { parent: G }); K.box(3.7, 0.015, 0.015, glowS, 0, y - 0.02, 0.43, { parent: G, shadow: false }); }
    const bt = [], rr = K.rng(627); for (const y of [1.13, 1.63, 2.13]) for (let i = 0; i < 26; i++) if (rr() < 0.85) bt.push([-1.8 + i * 0.145, y + 0.14, 0.32, 0.035, 0.14 + rr() * 0.05, 0.035, 0, ['#5A2A0A', '#2E5A2E', '#C9A45A', '#7E9488', '#7A1F1F', '#2A3A5A'][Math.floor(rr() * 6)]]);
    many(K, new THREE.CylinderGeometry(1, 1, 2, 10), K.std({ roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9, emissive: '#FFB060', emissiveIntensity: 0.12 }), bt, { parent: G, shadow: false });
    K.box(2.6, 0.32, 0.03, glowMat(K, sign(K, 'TIDEWATER', { w: 1024, h: 128, bg: '#1A140E', fg: '#D8B06A', font: '600 92px Georgia, serif' }), 0.6), 0, 2.85, 0.33, { parent: G, shadow: false });
    // (the counter, out in the room before it, the stools on the room's side)
    K.box(3.6, 1.05, 0.6, wal, 0, 0, 1.3, { parent: G }); K.box(3.7, 0.04, 0.7, K.std({ color: '#9AA0A4', roughness: 0.3, metalness: 0.8 }), 0, 1.05, 1.32, { parent: G });
    for (let i = 0; i < 4; i++) K.prop('bar-stool', -1.3 + i * 0.85, 0, 1.95, { parent: G, ry: i * 0.5 }); }
  { const H = K.grp(2.6, 0, d / 2 - 1.2, PI); K.box(0.6, 1.12, 0.4, K.std({ color: '#4A3020', roughness: 0.4 }), 0, 0, 0, { parent: H }); K.box(0.66, 0.03, 0.46, brass, 0, 1.12, 0, { parent: H }); K.box(0.34, 0.03, 0.25, K.std({ color: '#2A1A12', roughness: 0.5 }), -0.05, 1.15, 0, { parent: H }); K.box(0.3, 0.004, 0.22, M.paper, -0.05, 1.18, 0, { parent: H, shadow: false }); }
  // (on the front wall by the door: a big oil of the bay in a gilt frame, a sconce either side)
  K.frame(painting(631, ['#3A5A6E', '#C9B48A', '#E8E2D4', '#2A3A4A']), 1.6, 1.0, 2.9, 2.55, d / 2 - 0.03, PI, K.std({ color: '#B89A5A', roughness: 0.35, metalness: 0.7 }));
  for (const x of [1.75, 4.05]) sconce(K, x, 2.2, d / 2 - 0.01, PI);
  K.potted(w / 2 - 0.6, -d / 2 + 0.7, 1.6, { kind: 'shrub', pot: '#2A2A2A', h: 0.5 }); K.potted(-w / 2 + 0.6, -d / 2 + 0.7, 1.4, { kind: 'fern', pot: '#2A2A2A', h: 0.5 });
  K.clock(w / 2 - 0.02, 2.95, 2.5, -PI / 2);
  const hm = clockHours(def.time); void hm;
  return out(ph, {
    // (the sun high in the south, the glass's side, in through the window over the near tables; the globes' warm pools)
    // (hws2q2 cinema, 10/11: the bay window faces east, and at lunch the sun is high in the south: it does not stream in.
    // Its hard diagonal shafts across the walls and the corner of the phone frame are gone by day (night keeps none
    // anyway); the daylight is the window's own soft area light, the sky fill lower so the jackets read near-black and
    // the room is not one milky lifted grey, the linen a warm white that holds its weave)
    light: { sun: nt ? { from: [7, 10, -9], to: [0.5, 0, -2], ext: 8 } : false, windowK: nt ? 1.0 : 1.15, rects: 2, hemiScale: nt ? 0.9 : 0.55,
      points: globes.map(([x, z]) => ({ at: [x, h - 1.6, z], k: nt ? 1.4 : 0.7, color: '#FFDDB0', dist: 4.5 })).concat([{ at: [-1.4, 2.4, d / 2 - 0.8], k: nt ? 1.2 : 0.6, color: '#FFC27A', dist: 4 }, { at: [w / 2 - 0.8, 2.0, -0.4], k: nt ? 0.9 : 0.5, color: '#FFC890', dist: 3.5 }]) },
    fog: { color: haze, density: 0.0019 },
    key: 1.2,
    marks: { table: [HT[0], 0.78, HT[1]], price: [1.31, 1.2, -2.984], doug: [0.391, 1.2, -1.947], jake: [1.749, 1.2, -1.67], window: [0.6, 1.5, -d / 2], bar: [-1.4, 1.2, d / 2 - 1.3], door: [3.6, 1.2, d / 2] },
    seats: { price: { at: [1.31, -2.984], face: -11.5, y: 0.5 }, doug: { at: [0.391, -1.947], face: 108.5, y: 0.5 }, jake: { at: [1.749, -1.67], face: -131.5, y: 0.5 } },
    shots: { wide: { pos: [3.4, 1.65, 1.6], look: [0.2, 1.2, -3.4], fov: 52 }, phone: { pos: [2.6, 1.6, 0.6], look: [0.4, 1.1, -3.0], fov: 66 }, price: { pos: [1.7, 1.22, -1.75], look: [1.31, 1.15, -2.98], fov: 36 } },
  });
}
// (hwfix3, the owner's 48.webp: "the TV needing an asset from the internet to look real, that doesn't cut it": the news
// was a blue field of blank tiles with a cartoon face in its inset. Every television's news is now a broadcast: real
// footage over the full frame (the game's own renders, our own pictures, no stock and no outside image: media/
// hw-news-street.jpg, the Tenderloin's Ellis St with a police car, from shots/car-doug-interceptor-street.png; media/
// hw-news-cctv.jpg, Reyes Market's counter as a store camera's black-and-white still, from fix1-play-4-market-after-
// robbery.png), a broadcast's grade over it, the station's bug and LIVE tag (an invented station,
// 'CITYDESK': no real channel, no logo), the two-tier lower third (the tag, the headline, the line under it),
// the clock and the crawl. The footage is drawn as soon as its picture is loaded; until then the frame without it)
const NEWS_IMG = (() => { const o = {}; if (typeof Image === 'undefined') return o; for (const k of ['street', 'cctv']) { const im = new Image(); im.decoding = 'async'; im.src = new URL(`./media/hw-news-${k}.jpg`, import.meta.url).href; o[k] = im; } return o; })();
const newsReady = (k) => { const im = NEWS_IMG[k]; return !!(im && im.complete && im.naturalWidth); };
function newsTex(head, { sub = 'BREAKING NEWS', ticker = 'POLICE ASK PUBLIC FOR INFORMATION  ·  CALL THE TIP LINE  ·  ', inset = 'STORE CAMERA', line = 'TENDERLOIN  ·  POLICE ASK THE PUBLIC FOR INFORMATION', clock = '9:11', w = 1024, h = 576 } = {}) {
  const [c, x] = cv(w, h);
  const paint = () => {
    x.save(); x.textAlign = 'left';
    // (the footage: full frame, a broadcast's grade (a touch of contrast and warmth, the corners down))
    if (newsReady('street')) x.drawImage(NEWS_IMG.street, 0, 0, w, h);
    else { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5A6470'); g.addColorStop(1, '#2A2E34'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    const vg = x.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)'); x.fillStyle = vg; x.fillRect(0, 0, w, h);
    // (the inset: the store camera's still, its frame, its timestamp)
    const ix = w - 330, iy = 34, iw = 300, ih = 225;
    if (newsReady('cctv')) x.drawImage(NEWS_IMG.cctv, ix, iy, iw, ih); else { x.fillStyle = '#4A4A4A'; x.fillRect(ix, iy, iw, ih); }
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.font = '600 14px "Courier New", monospace'; x.fillText('CAM 2   06-01 18:07:43', ix + 10, iy + 22);
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 3; x.strokeRect(ix, iy, iw, ih);
    x.fillStyle = 'rgba(10,16,28,0.82)'; x.fillRect(ix, iy + ih, iw, 28); x.fillStyle = '#FFFFFF'; x.font = '700 16px Arial'; x.fillText(inset, ix + 10, iy + ih + 20);
    // (the bug: LIVE and the place, top left)
    x.fillStyle = '#C8141E'; x.fillRect(30, 30, 78, 34); x.fillStyle = '#FFFFFF'; x.font = '900 22px Arial'; x.fillText('LIVE', 42, 56);
    x.fillStyle = 'rgba(10,16,28,0.78)'; x.fillRect(108, 30, 170, 34); x.fillStyle = '#FFFFFF'; x.font = '700 18px Arial'; x.fillText('SAN FRANCISCO', 120, 54);
    // (the lower third: the tag over the headline's bar, the line under it in the station's navy, the clock and the bug)
    const y0 = 382;
    x.fillStyle = '#C8141E'; x.fillRect(40, y0, 250, 40); x.fillStyle = '#FFFFFF'; x.font = '900 24px Arial'; x.fillText(sub, 56, y0 + 29);
    x.fillStyle = '#F6F6F2'; x.fillRect(40, y0 + 40, w - 80, 70); x.fillStyle = '#C8141E'; x.fillRect(40, y0 + 40, 8, 70);
    x.fillStyle = '#0C1420'; let fs = 46; x.font = `900 ${fs}px Arial`; while (x.measureText(head).width > w - 140 && fs > 24) { fs -= 2; x.font = `900 ${fs}px Arial`; } x.fillText(head, 64, y0 + 92);
    x.fillStyle = '#12284A'; x.fillRect(40, y0 + 110, w - 80, 34); x.fillStyle = '#E6ECF4'; x.font = '700 19px Arial'; x.fillText(line, 64, y0 + 134);
    x.fillStyle = '#12284A'; x.fillRect(w - 190, y0, 150, 40); x.fillStyle = '#FFFFFF'; x.font = '800 20px Arial'; x.fillText('CITYDESK', w - 178, y0 + 27); x.fillStyle = '#C8141E'; x.fillRect(w - 190, y0 + 36, 150, 4);
    // (the crawl)
    x.fillStyle = '#0A0E14'; x.fillRect(0, h - 46, w, 46); x.fillStyle = '#F2C230'; x.fillRect(0, h - 46, 96, 46); x.fillStyle = '#0A0E14'; x.font = '900 22px Arial'; x.fillText(clock, 16, h - 15);
    x.fillStyle = '#FFFFFF'; x.font = '700 22px Arial'; x.fillText((ticker + ticker).slice(0, 96), 112, h - 15);
    x.restore();
  };
  paint();
  // (a picture still loading: drawn again when it lands, every texture made from this canvas told)
  for (const k of ['street', 'cctv']) { const im = NEWS_IMG[k]; if (im && !newsReady(k)) im.addEventListener('load', () => { paint(); for (const t of c.__texs || []) t.needsUpdate = true; }, { once: true }); }
  return c;
}
// a news canvas made into a texture that hears when its footage lands
function newsT(K, c) { const t = K.tex(c); (c.__texs ||= []).push(t); return t; }

/* ====================================================== the hospital's corridor (hwsr places-2, s3 05) -- */
// Bay Mercy's fourth-floor corridor outside the ward: 2.4 m wide, 10 m long (along z), vinyl floor, the handrail along both
// walls, fluorescent ceiling panels, a lit vending machine (plain words, no brand), a row of moulded plastic chairs with a
// sleeper's mark on one, the ward doors with their numbers (418 among them), the window at the far end (-z) at the hour.
// marks: jake (by the vending machine), sleeper; shots wide / phone
function hospitalCorridor(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 2.4, d = 10, h = 2.8;
  K.room({ w, d, h, floor: K.surf(SURF.tiles('#C8CCC4', '#B0BAB8', 8, 4341, 0.06), [1.2, 5], { roughness: 0.3 }), wall: K.std({ color: '#E4E8E2', roughness: 0.8 }), ceiling: K.std({ color: '#E8E8E4', roughness: 0.8 }), skirting: K.std({ color: '#6A7A78', roughness: 0.5 }), crown: null, panels: false, ao: 0.35,
    holes: [{ wall: 'back', x: 0, y: 0.9, w: 1.6, h: 1.4 }] });
  timeWindow(K, ph, { x: 0, z: -d / 2, y: 0.9, w: 1.6, h: 1.4, seed: 4343, out: 8, frameM: K.std({ color: '#C8CCC8', roughness: 0.4, metalness: 0.4 }), mullions: 1 });
  // (the handrails along both walls, the bumper rail under them; the ceiling's panels lit)
  const rail = K.std({ color: '#B8A88A', roughness: 0.5 }), panel = K.std({ color: '#FFFFFF', emissive: '#EEF4FF', emissiveIntensity: 1.6 });
  for (const sx of [-1, 1]) { at(K.cyl(0.025, 0.025, d - 0.4, rail, sx * (w / 2 - 0.07), 0.9, 0, { rx: PI / 2, seg: 10 }), 0.9); K.box(0.02, 0.18, d - 0.2, K.std({ color: '#9AB0B0', roughness: 0.5 }), sx * (w / 2 - 0.012), 0.25, 0, { shadow: false }); }
  for (let i = 0; i < 4; i++) K.box(0.6, 0.02, 1.2, panel, 0, h - 0.03, -3.6 + i * 2.4, { shadow: false });
  // (the ward doors on the right wall with their numbers, a door's glass slot; a sign of the ward)
  for (const [z, num] of [[-3.2, '416'], [0.4, '418'], [3.6, '420']]) { K.door(w / 2 - 0.03, z, -PI / 2, K.std({ color: '#B8A888', roughness: 0.5 }), { w: 1.1, glass: true });
    K.box(0.02, 0.12, 0.26, K.std({ map: sign(K, [{ t: num, font: '700 120px Arial', fg: '#1A1A1A' }], { w: 512, h: 256, bg: '#F4F4F0', fg: '#1A1A1A' }), roughness: 0.6 }), w / 2 - 0.02, 2.25, z, { shadow: false }); }
  // (the vending machine against the left wall: its lit front of rows of plain snacks and drinks, the keypad, the slot)
  { const V = K.grp(-w / 2 + 0.42, 0, -1.6, PI / 2), [c, x] = cv(256, 512); x.fillStyle = '#1A1E24'; x.fillRect(0, 0, 256, 512);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) { x.fillStyle = ['#C8321E', '#E8B41E', '#3E6E8E', '#7FA35A', '#E8E2D4', '#8C5A3A'][(i + j) % 6]; x.fillRect(12 + i * 36, 20 + j * 72, 28, 50); x.fillStyle = '#C8C8C8'; x.fillRect(12 + i * 36, 74 + j * 72, 28, 4); }
    x.fillStyle = '#2A2E34'; x.fillRect(196, 0, 60, 512); x.fillStyle = '#7AC8FF'; x.fillRect(204, 60, 44, 20); x.fillStyle = '#C8C8C8'; for (let k = 0; k < 12; k++) x.fillRect(204 + (k % 3) * 15, 100 + Math.floor(k / 3) * 18, 12, 12); x.fillStyle = '#FFFFFF'; x.font = '700 22px Arial'; x.fillText('SNACKS', 60, 470);
    const t = K.tex(c); K.box(0.95, 1.85, 0.8, K.std({ color: '#2A2E34', roughness: 0.4, metalness: 0.4 }), 0, 0, 0, { parent: V }); K.plane(0.85, 1.6, K.std({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 1.1, roughness: 0.1 }), 0, 1.0, 0.405, { parent: V }); }
  // (the row of moulded chairs on a beam along the left wall, the sleeper's mark on the middle one; a bin)
  { const seatM = K.std({ color: '#3E6A8A', roughness: 0.45 }), beam = K.std({ color: '#7A7E82', roughness: 0.4, metalness: 0.6 }), Ch = K.grp(-w / 2 + 0.34, 0, 2.0, PI / 2);
    K.box(2.6, 0.06, 0.06, beam, 0, 0.36, 0, { parent: Ch }); for (const sx of [-1.1, 1.1]) K.box(0.06, 0.36, 0.4, beam, sx, 0, 0, { parent: Ch });
    for (let i = 0; i < 4; i++) { const x0 = -0.96 + i * 0.64; K.box(0.48, 0.05, 0.44, seatM, x0, 0.42, 0.02, { parent: Ch, r: 0.02 }); const bk = K.box(0.48, 0.42, 0.04, seatM, x0, 0.47, -0.2, { parent: Ch, r: 0.02 }); bk.rotation.x = -0.12; }
    K.cyl(0.16, 0.14, 0.42, K.std({ color: '#5A6A6E', roughness: 0.5 }), -w / 2 + 0.3, 0, 3.6, { seg: 12 }); }
  K.clock(w / 2 - 0.01, 2.35, -1.4, -PI / 2);
  K.box(0.5, 0.7, 0.02, K.std({ map: sign(K, [{ t: 'WARD 4B', font: '700 80px Arial', fg: '#2E6A7A' }, { t: 'Visiting 10-8', font: '44px Arial', fg: '#1A1A1A' }], { w: 512, h: 512, bg: '#F8F8F4', fg: '#1A1A1A' }), roughness: 0.6 }), w / 2 - 0.02, 1.6, -0.9, { ry: -PI / 2, shadow: false });
  return out(ph, {
    light: { sun: false, windowK: 0.9, points: [{ at: [0, h - 0.2, -2.4], k: 1.2, color: '#EEF4FF', dist: 5 }, { at: [0, h - 0.2, 2.4], k: 1.2, color: '#EEF4FF', dist: 5 }, { at: [-w / 2 + 0.9, 1.2, -1.6], k: 0.6, color: '#BFE0FF', dist: 2.5 }] },
    key: 1.3,
    marks: { jake: [-0.35, 0, -1.6], sleeper: [-w / 2 + 0.4, 0.45, 2.0], door418: [w / 2, 1.2, 0.4], window: [0, 1.5, -d / 2] },
    shots: { wide: { pos: [0.6, 1.6, 4.4], look: [-0.4, 1.2, -2.6], fov: 52 }, phone: { pos: [0.5, 1.55, 3.6], look: [-0.5, 1.1, -1.6], fov: 66 } },
  });
}

/* ===================================================== Rosa's flower shop, the back room (hwsr places-2) -- */
// (speed run, places Act II, S4-P3) Mission 10's scheme: "the back room of Rosa's flower shop on Ellis". It had played in
// Mog City's stock pizzeria (the gate's older map: flower-shop -> pizzeria). Concrete floor with the buckets' water marks,
// plaster walls with steel shelving, tiered stands of flower buckets (carnations red, white and pink, roses, eucalyptus),
// cellophane and kraft paper on a rail, the work bench with the wire spool and cutters under a fluorescent tube and a warm
// clip lamp, the glass-door flower cooler lit inside, a folding table with six folding chairs in the middle, the back door
// to the alley open (+x wall: the fog's orange evening beyond), a hand-written order board, a mop bucket.
// The story's people stand (Jake at [0, 1.2] across from Park [-0.7, -0.6], Rosa [0.8, -0.6]): the table between them,
// the chairs at its ends and pushed in where no one stands; the owners' marks round the far side
function flowerShopBack(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 6.6, d = 6.0, h = 3.0, r = K.rng(5101);
  const plaster = K.surf(SURF.concrete('#D8CFC0', 5103), [2, 1.4], { roughness: 0.85 });
  // (the floor: sealed concrete, darker rings where the buckets stood wet)
  const [fc, fx] = cv(1024, 1024); fx.fillStyle = '#8C8A84'; fx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 3000; i++) { fx.fillStyle = `rgba(${r() < 0.5 ? 60 : 180},${r() < 0.5 ? 60 : 175},${r() < 0.5 ? 58 : 168},${0.04 + r() * 0.05})`; fx.fillRect(r() * 1024, r() * 1024, 2 + r() * 6, 2 + r() * 6); }
  for (let i = 0; i < 40; i++) { const x = r() * 1024, y = r() * 1024, rr = 18 + r() * 30; fx.strokeStyle = `rgba(40,42,44,${0.12 + r() * 0.12})`; fx.lineWidth = 3 + r() * 4; fx.beginPath(); fx.arc(x, y, rr, 0, 2 * PI); fx.stroke(); fx.fillStyle = 'rgba(50,52,54,0.06)'; fx.fill(); }
  fx.strokeStyle = 'rgba(40,40,40,0.35)'; fx.lineWidth = 3; for (const k of [341, 682]) { fx.beginPath(); fx.moveTo(k, 0); fx.lineTo(k + 8, 1024); fx.stroke(); fx.beginPath(); fx.moveTo(0, k); fx.lineTo(1024, k - 6); fx.stroke(); }
  K.room({ w, d, h, floor: K.std({ map: K.tex(fc), roughness: 0.55 }), wall: plaster, ceiling: K.std({ color: '#CFCBC2', roughness: 0.9 }), skirting: K.std({ color: '#6A6A66', roughness: 0.6 }), crown: null, panels: false, ao: 0.4,
    holes: [{ wall: 'right', x: 1.2, y: 0, w: 1.0, h: 2.15 }] });
  // the back door, open: its steel leaf swung out against the alley's wall, the alley beyond in the fog's evening orange
  { const G = K.grp(w / 2, 0, -1.2, 0), steel = K.std({ color: '#5A5E58', roughness: 0.55, metalness: 0.5 });
    K.box(0.08, 2.2, 0.06, steel, 0.02, 0, -0.53, { parent: G }); K.box(0.08, 2.2, 0.06, steel, 0.02, 0, 0.53, { parent: G }); K.box(0.08, 0.06, 1.12, steel, 0.02, 2.15, 0, { parent: G });
    const leaf = K.box(0.95, 2.1, 0.045, steel, 0.5, 0, -0.98, { parent: G }); leaf.rotation.y = 0.15; K.box(0.03, 0.03, 0.25, M.steel, 0.9, 1.0, -0.9, { parent: G });
    const [ac, ax] = cv(512, 512), gr = ax.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#E8A868'); gr.addColorStop(0.55, '#C8885A'); gr.addColorStop(1, '#4A3A30'); ax.fillStyle = gr; ax.fillRect(0, 0, 512, 512);
    ax.fillStyle = 'rgba(70,46,36,0.55)'; for (let y = 0; y < 380; y += 22) for (let x = (y / 22) % 2 ? 0 : 30; x < 512; x += 60) ax.fillRect(x + 2, y + 2, 56, 18);
    ax.fillStyle = 'rgba(30,24,22,0.7)'; ax.fillRect(300, 160, 70, 150); ax.fillStyle = 'rgba(255,214,150,0.9)'; ax.beginPath(); ax.arc(140, 120, 16, 0, 2 * PI); ax.fill();
    const haze = ax.createRadialGradient(140, 120, 0, 140, 120, 260); haze.addColorStop(0, 'rgba(255,200,140,0.55)'); haze.addColorStop(1, 'rgba(255,200,140,0)'); ax.fillStyle = haze; ax.fillRect(0, 0, 512, 512);
    const al = K.std({ map: K.tex(ac), emissive: '#FFFFFF', emissiveMap: K.tex(ac), emissiveIntensity: 0.9, roughness: 1 });
    K.plane(3.2, 3.2, al, 2.4, 1.5, 0, { parent: G, ry: -PI / 2 });
    K.plane(2.4, 3.0, K.std({ color: '#5A5048', roughness: 1 }), 1.2, 0.01, 0, { parent: G, rx: -PI / 2 });
    for (const s of [-1, 1]) K.box(2.4, 3.2, 0.1, K.std({ color: '#6A4A3A', roughness: 0.9 }), 1.2, 0, s * 1.4, { parent: G });
    K.box(0.6, 1.0, 0.7, K.std({ color: '#2E4A3A', roughness: 0.6 }), 1.6, 0, 0.9, { parent: G }); }
  // steel shelving on the back wall (-z): rolls of ribbon, vases, boxes of floral foam, a radio
  { const sh = K.std({ color: '#9A9E9C', roughness: 0.45, metalness: 0.6 }), G = K.grp(-1.2, 0, -d / 2 + 0.3);
    for (const x of [-1.2, 0, 1.2]) for (const z of [-0.22, 0.22]) K.box(0.035, 2.2, 0.035, sh, x, 0, z, { parent: G });
    const goods = []; for (const y of [0.15, 0.7, 1.25, 1.8]) { K.box(2.45, 0.025, 0.48, sh, 0, y, 0, { parent: G });
      for (let x = -1.1; x < 1.1; x += 0.16 + r() * 0.14) { const k = r(); if (k < 0.12) continue; const c = k < 0.45 ? ['#D8E4E8', '#B8D0C8', '#E8E8E8'][Math.floor(r() * 3)] : k < 0.75 ? ['#3E7A4A', '#2E5A3A'][Math.floor(r() * 2)] : ['#C83A4A', '#E8C83A', '#7A4A9A', '#E89AB8'][Math.floor(r() * 4)]; const hh = k < 0.45 ? 0.2 + r() * 0.15 : k < 0.75 ? 0.08 : 0.1; goods.push([x, y + 0.025 + hh / 2, (r() - 0.5) * 0.2, k < 0.75 ? 0.12 : 0.1, hh, k < 0.75 ? 0.12 : 0.1, r(), c]); } }
    many(K, new THREE.CylinderGeometry(0.5, 0.45, 1, 12), K.std({ roughness: 0.35 }), goods, { parent: G }); }
  // the cooler: glass doors on the left wall (-x), lit inside, buckets of stems on its three shelves
  { const G = K.grp(-w / 2 + 0.45, 0, -0.6, PI / 2), body = K.std({ color: '#E8ECEC', roughness: 0.35, metalness: 0.3 });
    K.box(2.2, 2.2, 0.06, body, 0, 0, -0.42, { parent: G }); for (const s of [-1, 1]) K.box(0.06, 2.2, 0.85, body, s * 1.1, 0, 0, { parent: G }); K.box(2.26, 0.12, 0.85, body, 0, 2.2, 0, { parent: G }); K.box(2.26, 0.18, 0.85, body, 0, 0, 0, { parent: G });
    K.box(2.1, 0.05, 0.05, K.std({ color: '#FFFFFF', emissive: '#E8F4FF', emissiveIntensity: 2.4 }), 0, 2.12, 0.2, { parent: G, shadow: false });
    K.plane(2.12, 2.0, K.std({ color: '#F4F8F8', emissive: '#DCEAF0', emissiveIntensity: 0.35, roughness: 0.9 }), 0, 1.15, -0.385, { parent: G });
    const st = [], bl = []; for (const y of [0.18, 0.9, 1.5]) { K.box(2.1, 0.02, 0.7, K.std({ color: '#C8D0D0', roughness: 0.3, metalness: 0.6 }), 0, y, 0, { parent: G }); for (let x = -0.85; x <= 0.86; x += 0.34) { st.push([x, y + 0.13, -0.05, 0.13, 0.24, 0.13, 0, '#3A4A44']); for (let k = 0; k < 7; k++) bl.push([x + (r() - 0.5) * 0.18, y + 0.42 + r() * 0.06, -0.05 + (r() - 0.5) * 0.15, 0.045, 0.04, 0.045, r(), ['#C8203A', '#F2EEE6', '#E890B0', '#F0C83A', '#B8304A'][(Math.floor(x * 3 + 3) + (y > 1 ? 2 : 0)) % 5]]); } }
    many(K, new THREE.CylinderGeometry(0.5, 0.42, 1, 10), K.std({ roughness: 0.5 }), st, { parent: G }); many(K, new THREE.IcosahedronGeometry(1, 1), K.std({ roughness: 0.8 }), bl, { parent: G, shadow: false });
    const gl = K.std({ color: '#DDE8EE', roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false }); for (const x of [-0.55, 0.55]) { K.box(1.08, 2.0, 0.02, gl, x, 0.18, 0.43, { parent: G, shadow: false }); K.box(0.03, 0.5, 0.04, M.chrome, x + (x < 0 ? 0.45 : -0.45), 0.9, 0.46, { parent: G }); for (const y of [0.18, 2.16]) K.box(1.08, 0.04, 0.04, body, x, y, 0.43, { parent: G }); } }
  // tiered stands of flower buckets along the front wall (+z) and by the cooler: carnations (red, white, pink), roses, eucalyptus
  const buckets = [], heads = [], roses = [], leaves = [];
  const stand = (x0, z0, ry, n, tiers) => { const G = K.grp(x0, 0, z0, ry), wood = K.std({ color: '#6A5038', roughness: 0.7 });
    for (let t = 0; t < tiers; t++) { const y = t * 0.32, zz = -t * 0.34; K.box(n * 0.36 + 0.1, 0.04, 0.36, wood, 0, y + 0.28, zz, { parent: G }); for (const s of [-1, 1]) K.box(0.05, y + 0.3, 0.05, wood, s * (n * 0.18), 0, zz + 0.15, { parent: G });
      for (let i = 0; i < n; i++) { const bx = -n * 0.18 + 0.18 + i * 0.36, by = y + 0.32, kind = (i + t * 2) % 5; const p = new THREE.Vector3(bx, by, zz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x0, 0, z0));
        buckets.push([p.x, by + 0.15, p.z, 0.15, 0.3, 0.15, 0, ['#3A4A5A', '#4A4E52', '#2E3A3A'][i % 3]]);
        const col = ['#C8203A', '#F4F0E8', '#EC8AB0', '#D8304A', null][kind];
        for (let k = 0; k < 14; k++) { const a = r() * 2 * PI, rr = r() * 0.09, q = [p.x + Math.cos(a) * rr, by + 0.42 + r() * 0.12, p.z + Math.sin(a) * rr];
          if (kind === 4) leaves.push([q[0], q[1] - 0.04, q[2], 0.05, 0.16, 0.02, r() * PI, r() < 0.5 ? '#7A9A8A' : '#8AAA98', (r() - 0.5) * 0.6, (r() - 0.5) * 0.6]);
          else if (kind === 3 && k < 9) roses.push([q[0], q[1], q[2], 1.6, 1.6, 1.6, r() * 6, col, -PI / 2 + (r() - 0.5) * 0.5]);
          else heads.push([q[0], q[1], q[2], 0.04, 0.032, 0.04, r() * 6, col || '#F4F0E8']); } } }
    return G; };
  stand(0.3, d / 2 - 0.35, PI, 6, 3); stand(-w / 2 + 0.4, 1.9, PI / 2, 4, 2);
  many(K, new THREE.CylinderGeometry(0.5, 0.42, 1, 12), K.std({ roughness: 0.45, metalness: 0.2 }), buckets);
  many(K, new THREE.IcosahedronGeometry(1, 2), K.std({ roughness: 0.85 }), heads, { shadow: false });
  if (roses.length) many(K, roseGeometry(), K.std({ roughness: 0.7, side: THREE.DoubleSide }), roses.map((q) => [q[0], q[1], q[2], 1.6, 1.6, 1.6, q[6], q[7], -PI / 2]), { shadow: false });
  many(K, new THREE.SphereGeometry(1, 6, 4), K.std({ roughness: 0.9 }), leaves, { shadow: false });
  // the work bench along the right wall (+x, toward the front): wire spool, cutters, a bound bunch, a roll of kraft; the rail of cellophane and kraft above
  { const G = K.grp(w / 2 - 0.4, 0, 1.4, -PI / 2), top = K.std({ color: '#8A6A48', roughness: 0.6 }), leg = K.std({ color: '#5A5E60', roughness: 0.5, metalness: 0.5 });
    K.box(2.2, 0.05, 0.7, top, 0, 0.88, 0, { parent: G }); for (const x of [-1.0, 1.0]) for (const z of [-0.28, 0.28]) K.box(0.05, 0.88, 0.05, leg, x, 0, z, { parent: G }); K.box(2.1, 0.03, 0.6, leg, 0, 0.2, 0, { parent: G });
    K.cyl(0.07, 0.07, 0.06, K.std({ color: '#7A7A72', roughness: 0.3, metalness: 0.8 }), -0.6, 0.93, 0.1, { parent: G, rx: PI / 2 });
    { const c = K.grp(-0.3, 0.935, 0.05, 0.6, G); K.box(0.16, 0.012, 0.018, M.steel, 0.06, 0, 0, { parent: c }); K.box(0.11, 0.02, 0.03, K.std({ color: '#C8202A', roughness: 0.5 }), -0.06, 0, 0.012, { parent: c }); K.box(0.11, 0.02, 0.03, K.std({ color: '#C8202A', roughness: 0.5 }), -0.06, 0, -0.012, { parent: c }); }
    K.cyl(0.1, 0.1, 0.6, K.std({ color: '#B08A5A', roughness: 0.9 }), 0.5, 0.93, -0.1, { parent: G, rz: PI / 2 }).position.y = 1.03;
    const bunch = []; for (let k = 0; k < 12; k++) bunch.push([0.05 + (r() - 0.5) * 0.12, 1.0 + r() * 0.05, 0.15 + (r() - 0.5) * 0.08, 0.035, 0.03, 0.035, 0, ['#C8203A', '#F4F0E8'][k % 2]]); many(K, new THREE.IcosahedronGeometry(1, 1), K.std({ roughness: 0.85 }), bunch, { parent: G, shadow: false });
    K.cyl(0.008, 0.008, 0.4, K.std({ color: '#4A6A3A', roughness: 0.8 }), 0.05, 0.93, 0.15, { parent: G, rz: PI / 2 + 0.1 }).position.y = 0.95;
    K.box(0.42, 0.003, 0.3, K.std({ color: '#C8A878', roughness: 0.9 }), 0.05, 0.905, 0.15, { parent: G });
    // (the rail above the bench, its rolls hung: cellophane (clear, a glint), kraft, a pink tissue)
    K.cyl(0.015, 0.015, 2.0, M.chrome, 0, 1.75, -0.28, { parent: G, rz: PI / 2 }).position.y = 1.75;
    const rollM = [K.std({ color: '#E8F0F4', roughness: 0.1, transparent: true, opacity: 0.55 }), K.std({ color: '#A8865A', roughness: 0.9 }), K.std({ color: '#F0B8C8', roughness: 0.9 }), K.std({ color: '#A8865A', roughness: 0.9 })];
    rollM.forEach((m, i) => { K.cyl(0.07, 0.07, 0.42, m, -0.75 + i * 0.5, 1.75, -0.28, { parent: G, rz: PI / 2 }).position.y = 1.75; });
    K.box(0.4, 0.9, 0.003, rollM[0], -0.75, 0.85, -0.2, { parent: G, shadow: false });
    // (the fluorescent tube over the bench; the warm clip lamp on its edge)
    K.box(1.3, 0.06, 0.14, K.std({ color: '#D8D8D4', roughness: 0.4 }), 0, h - 0.06, 0.05, { parent: G, shadow: false }); K.box(1.2, 0.03, 0.05, K.std({ color: '#FFFFFF', emissive: '#EEF6FF', emissiveIntensity: 2.4 }), 0, h - 0.09, 0.05, { parent: G, shadow: false });
    { const c = K.grp(0.95, 0.9, -0.3, -0.4, G); K.cyl(0.006, 0.006, 0.45, K.std({ color: '#2A2A2A', roughness: 0.5 }), 0, 0, 0, { parent: c }); const sh2 = K.cyl(0.07, 0.03, 0.12, K.std({ color: '#C88A3A', roughness: 0.4, metalness: 0.6 }), 0.05, 0.42, 0.05, { parent: c }); sh2.rotation.x = 0.8; K.cyl(0.05, 0.05, 0.01, K.std({ color: '#FFF0C8', emissive: '#FFD890', emissiveIntensity: 3 }), 0.05, 0.46, 0.1, { parent: c, rx: 0.8, shadow: false }); } }
  // the hand-written order board on the back wall, by the shelving
  { const [bc, bx] = cv(768, 512); bx.fillStyle = '#F6F4EE'; bx.fillRect(0, 0, 768, 512); bx.strokeStyle = '#9AB0C8'; bx.lineWidth = 2; for (let y = 90; y < 512; y += 52) { bx.beginPath(); bx.moveTo(20, y); bx.lineTo(748, y); bx.stroke(); }
    bx.fillStyle = '#1A2A6A'; bx.font = 'italic 700 52px "Comic Sans MS", "Marker Felt", cursive'; bx.fillText('ORDERS', 28, 64);
    bx.font = 'italic 36px "Marker Felt", "Comic Sans MS", cursive'; ['Fri  - 2 doz red carn. (Lopez)', 'Sat  - wedding table x6, white', 'Sat  - eucalyptus, 4 bunch', 'Sun  - funeral spray, call first', 'Mon  - church, lilies?'].forEach((t, i) => { bx.fillStyle = i === 3 ? '#B8202A' : '#1A2A6A'; bx.fillText(t, 30, 130 + i * 52); });
    K.frame(bc, 0.9, 0.6, 1.2, 1.65, -d / 2 + 0.03, 0, K.std({ color: '#B8B8B4', roughness: 0.4, metalness: 0.6 })); }
  // a wall calendar and a clock on the left wall's rear; the mop bucket by the door; a stack of empty buckets
  K.clock(-w / 2 + 0.02, 2.35, -2.2, PI / 2);
  { const G = K.grp(w / 2 - 0.55, 0, -2.3, 0.4); K.cyl(0.2, 0.17, 0.32, K.std({ color: '#E8C020', roughness: 0.5 }), 0, 0, 0, { parent: G }); K.cyl(0.18, 0.18, 0.01, K.std({ color: '#6A6A5A', roughness: 0.1 }), 0, 0.25, 0, { parent: G }); K.cyl(0.012, 0.012, 1.25, M.wood, 0.05, 0.15, 0.04, { parent: G }).rotation.z = 0.2; K.blob(w / 2 - 0.55, -2.3, 0.6, 0.6, 0.4); }
  for (let i = 0; i < 4; i++) K.cyl(0.16, 0.13, 0.3, K.std({ color: '#3A4A5A', roughness: 0.45, metalness: 0.2 }), -w / 2 + 0.35, i * 0.06, 2.6, { seg: 12 });
  // the folding table in the middle with its six folding chairs
  const TZ = 0.3; { const top = K.std({ color: '#E6E2D8', roughness: 0.6 }), leg = K.std({ color: '#3A3C3E', roughness: 0.4, metalness: 0.6 });
    K.box(1.85, 0.035, 0.8, top, 0, 0.71, TZ); for (const x of [-0.82, 0.82]) { K.box(0.03, 0.71, 0.03, leg, x, 0, TZ - 0.32); K.box(0.03, 0.71, 0.03, leg, x, 0, TZ + 0.32); K.box(0.02, 0.02, 0.64, leg, x, 0.12, TZ); }
    K.blob(0, TZ, 2.2, 1.2, 0.45);
    mug(K, -0.4, 0.745, TZ - 0.15); mug(K, 0.55, 0.745, TZ + 0.1, '#C83A3A'); K.papers(0.05, 0.745, TZ, 3, 5107);
    { const env = K.box(0.23, 0.008, 0.11, K.std({ color: '#E8DCC0', roughness: 0.8 }), -0.05, 0.745, TZ + 0.2); env.rotation.y = 0.3; }
    const chairM = K.std({ color: '#4A4E52', roughness: 0.45, metalness: 0.5 }), seatM = K.std({ color: '#5A5E62', roughness: 0.5, metalness: 0.4 });
    const fold = (x, z, ry) => { const G = K.grp(x, 0, z, ry); K.box(0.42, 0.03, 0.4, seatM, 0, 0.44, 0, { parent: G }); K.box(0.4, 0.28, 0.025, seatM, 0, 0.62, -0.2, { parent: G }); for (const s of [-1, 1]) { const a = K.box(0.022, 0.92, 0.022, chairM, s * 0.19, 0, -0.18, { parent: G }); a.rotation.x = -0.06; const b = K.box(0.022, 0.46, 0.022, chairM, s * 0.19, 0, 0.17, { parent: G }); b.rotation.x = 0.12; } K.blob(x, z, 0.5, 0.5, 0.3); };
    fold(-1.28, TZ, PI / 2); fold(1.28, TZ, -PI / 2); fold(0.05, TZ - 0.68, 0); fold(-0.95, TZ + 0.95, PI + 0.15); fold(0.95, TZ + 0.95, PI - 0.15); fold(1.85, TZ - 1.3, -0.9); }
  return out(ph, {
    light: { sun: false, windowK: 0.4, hemiScale: 0.8,
      points: [{ at: [w / 2 - 0.4, h - 0.3, 1.4], k: 1.4, color: '#EEF6FF', dist: 5 }, { at: [0, h - 0.3, 0.2], k: 1.2, color: '#FFE8C8', dist: 6 }, { at: [w / 2 - 0.6, 1.4, 1.0], k: 0.6, color: '#FFC878', dist: 2.5 },
        { at: [w / 2 + 0.8, 1.8, -1.2], k: 1.3, color: '#FFAA60', dist: 5 }, { at: [-w / 2 + 0.6, 1.4, -0.6], k: 0.7, color: '#DCEEFF', dist: 3 }] },
    key: 1.25,
    marks: { table: [0, 0.75, TZ], park: [-0.7, 0, -0.6], jake: [0, 0, 1.2], rosa: [0.8, 0, -0.6], owner1: [-1.75, 0, -0.3], owner2: [-1.6, 0, 0.9], owner3: [1.7, 0, 0.9], owner4: [1.85, 0, -1.3], door: [w / 2, 1.1, -1.2], buckets: [0.3, 0.6, d / 2 - 0.7] },
    seats: { owner1: { at: [-1.28, TZ], face: 90, y: 0.45 }, owner4: { at: [1.85, TZ - 1.3], face: -51.6, y: 0.45 } },
    shots: { wide: { pos: [2.4, 1.7, 2.6], look: [-0.6, 1.0, -0.8], fov: 58 }, phone: { pos: [2.2, 1.65, 2.5], look: [-0.5, 0.9, -0.6], fov: 72 } },
  });
}

// Goonstown (2 Dec, the owner): Act III opens on Jensen Wong, CEO of Mega Corp, handing Jake the keys to a purple
// supercar. A private garage under a tower at night, low and dark as the owner's reference stills: bare concrete gone to
// shadow, three amber pendants on long cords over the car, a backlit shelf of bottles and trophies along the back wall
// (his bar), the city's blue through a slot window high up, and the car itself (hotel-cars.js 'jensen-wedge', the
// Tensore in purple) in the one hard pool of light. Marks: jensen by its nose, jake across from him.
function megaGarage(K, def) {
  share(K);
  const M = K.mat, w = 12, d = 11, h = 3.6;
  const conc = K.scan('concrete', { tint: '#5A5852', rough: 0.55, tile: 2.4 });
  K.room({ w, d, h, floor: K.std({ color: '#1C1B1A', roughness: 0.22, metalness: 0.15 }), wall: K.scan('concrete', { tint: '#6E6A62', rough: 0.85, tile: 2.0 }),
    ceiling: K.std({ color: '#141414', roughness: 1 }), skirting: null, crown: null, panels: false, ao: 0.6 });
  // (the columns, a painted bay line, the ceiling's beams)
  for (const x of [-w / 2 + 1.2, w / 2 - 1.2]) for (const z of [-2.6, 2.6]) K.box(0.6, h, 0.6, conc, x, 0, z);
  for (const x of [-2.6, 2.6]) K.box(0.08, 0.004, 5.6, K.std({ color: '#B8A878', roughness: 0.8 }), x, 0.002, -0.6, { shadow: false });
  for (let i = -1; i <= 1; i++) K.box(w, 0.35, 0.3, K.std({ color: '#1E1E1E', roughness: 0.9 }), 0, h - 0.35, i * 3.4);
  // (the bar along the back wall: a dark-wood counter, the shelves behind it backlit amber, bottles in silhouette)
  { const z = -d / 2 + 0.4, wood = K.std({ color: '#2A1A10', roughness: 0.35, metalness: 0.05 });
    K.box(4.2, 1.05, 0.6, wood, 1.2, 0, z + 0.9); K.box(4.3, 0.05, 0.7, K.std({ color: '#140C08', roughness: 0.15 }), 1.2, 1.05, z + 0.9);
    const glow = K.std({ color: '#4A2E1A', emissive: '#FF8A3A', emissiveIntensity: 0.35 });
    K.box(4.2, 1.6, 0.04, glow, 1.2, 1.2, z - 0.15, { shadow: false });
    // (in front of the glow, dark louvred slats: the light comes through in lines, with depth, not a flat orange slab)
    { const slat = K.std({ color: '#141210', roughness: 0.7, metalness: 0.3 }); for (let i = 0; i < 9; i++) K.box(4.24, 0.1, 0.03, slat, 1.2, 1.24 + i * 0.18, z - 0.1, { shadow: false }); }
    const r = K.rng(907), glass = [K.std({ color: '#3A2410', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 }), K.std({ color: '#0E2A18', roughness: 0.1, transparent: true, opacity: 0.85 }), K.std({ color: '#140C06', roughness: 0.1 })];
    for (const y of [1.25, 1.85]) { K.box(4.2, 0.03, 0.28, K.std({ color: '#1A120C', roughness: 0.5 }), 1.2, y - 0.03, z); for (let i = 0; i < 22; i++) { const x = -0.8 + i * 0.19 + r() * 0.04, bh = 0.22 + r() * 0.12; K.cyl(0.035, 0.038, bh, glass[i % 3], x, y, z + 0.02 + r() * 0.04, { seg: 10, shadow: false }); } } }
  // (the slot window high on the left: the city's blue hour, out of reach)
  K.box(0.05, 0.28, 3.2, K.std({ color: '#0A1424', emissive: '#22406E', emissiveIntensity: 0.35 }), -w / 2 + 0.03, 2.95, -0.5, { shadow: false });
  // (a violet neon line round the walls at shoulder height, the car's colour, the garage's one flourish; it lights the
  // concrete in a long low band so the room reads behind the people)
  { const neon = K.std({ color: '#B98CFF', emissive: '#9A5CFF', emissiveIntensity: 3.2 });
    K.box(w - 1.2, 0.035, 0.03, neon, 0, 1.55, -d / 2 + 0.05, { shadow: false }); for (const sx of [-1, 1]) K.box(0.03, 0.035, d - 1.4, neon, sx * (w / 2 - 0.05), 1.55, 0, { shadow: false });
    // (and on the front wall, the reverse shots' background: the neon, two caged bulkhead lamps and the dark roller door)
    K.box(w - 1.2, 0.035, 0.03, neon, 0, 1.55, d / 2 - 0.05, { shadow: false });
    for (const x of [-3.2, 3.2]) K.bulb(x, 2.5, d / 2 - 0.12, 0.05, '#FFB070', 7);
    { const door = K.std({ color: '#1E1D1B', roughness: 0.6, metalness: 0.5 }); for (let i = 0; i < 12; i++) K.box(3.6, 0.2, 0.04, door, -0.4, 0.05 + i * 0.22, d / 2 - 0.06); } }
  // (the three pendants over the car, warm)
  for (const x of [-1.7, -0.4, 0.9]) K.pendant(x, -1.8, 2.55, h, { shadeC: '#1A1410', r: 0.24 });
  // (a doorway on the right wall, the lift lobby's cool light spilling across the floor)
  K.box(0.04, 2.3, 1.3, K.std({ color: '#5A6A88', emissive: '#7F98C8', emissiveIntensity: 0.55 }), w / 2 - 0.03, 0, 2.6, { shadow: false });
  // (a leather armchair and a side table by the bar, his)
  K.box(0.9, 0.45, 0.85, K.std({ color: '#3A1E12', roughness: 0.5 }), -2.8, 0, -3.6, { r: 0.06 }); K.box(0.9, 0.5, 0.18, K.std({ color: '#3A1E12', roughness: 0.5 }), -2.8, 0.45, -3.95, { r: 0.05 });
  K.cyl(0.25, 0.25, 0.55, K.std({ color: '#120C08', roughness: 0.3 }), -1.95, 0, -3.6, { seg: 20 });
  // (the car: built at run time, the wedge's own body in purple; added when it is there)
  import('./vehicles/hotel-cars.js').then((H) => H.preloadHotelCars(['jensen-wedge']).then(() => {
    const c = H.buildHotelCar(THREE, 'jensen-wedge'); if (!c) return;
    c.group.position.set(-0.4, 0, -1.8); c.group.rotation.y = 0.42; K.group.add(c.group);
    K.blob(-0.4, -1.8, 2.3, 5.0, 0.6, 0.42);
  })).catch((e) => console.warn('[storyrun] garage car', e));
  return {
    sky: '#05070C', env: 0.18, envNight: 0.12,
    // (a scene's own haze, def.haze: the beams and rims read in it)
    ...(Number.isFinite(def.haze) ? { fog: { color: '#120E20', density: def.haze } } : {}),
    light: { sun: false, hemi: 1.0, hemiK: 0.5, sky: '#24314A', ground: '#0C0A08', rects: 0,
      points: [[-1.7, 2.4, -1.8], [-0.4, 2.4, -1.8], [0.9, 2.4, -1.8]].map((at) => ({ at, k: 12, color: '#FFB060', dist: 8 })).concat([{ at: [1.2, 1.6, -d / 2 + 0.9], k: 4, color: '#FF9A48', dist: 5 }, { at: [-3.4, 1.8, -3.2], k: 6, color: '#FFB470', dist: 5 },
        { at: [0, 1.6, -d / 2 + 0.4], k: 5, color: '#9A6CFF', dist: 7 }, { at: [-w / 2 + 0.4, 1.6, 0], k: 4, color: '#9A6CFF', dist: 6 }, { at: [w / 2 - 0.4, 1.6, 0], k: 4, color: '#9A6CFF', dist: 6 }]),
      spots: [{ at: [0.4, h - 0.1, -0.2], to: [-0.4, 0.4, -1.8], k: 46, color: '#FFC890', angle: 0.6, pen: 0.8, dist: 9, shadow: true },
        // (a warm wash down the back wall behind the bar and the columns, so the room reads past the people's shoulders)
        { at: [1.2, h - 0.2, -d / 2 + 2.2], to: [1.2, 0.8, -d / 2], k: 22, color: '#FFA860', angle: 0.9, pen: 1, dist: 7 },
        { at: [-4.6, h - 0.2, 1.8], to: [-5.6, 0.6, 1.8], k: 12, color: '#FFB878', angle: 1.0, pen: 1, dist: 6 },
        // (the doorway's spill, and a hard rim on the car's far flank so its purple reads against the dark)
        { at: [w / 2 - 0.3, 2.0, 2.6], to: [0, 0, 1.6], k: 18, color: '#A8C0F0', angle: 0.7, pen: 0.9, dist: 9 },
        { at: [-4.2, 2.6, -4.4], to: [-0.4, 0.6, -1.8], k: 30, color: '#C9A0FF', angle: 0.5, pen: 0.7, dist: 9 },
        // (the front wall washed from its two bulkheads, warm, falling off to the floor)
        { at: [-3.2, 2.4, d / 2 - 0.4], to: [-3.2, 0.4, d / 2 - 0.1], k: 14, color: '#FFB070', angle: 0.9, pen: 1, dist: 5 },
        { at: [3.2, 2.4, d / 2 - 0.4], to: [3.2, 0.4, d / 2 - 0.1], k: 14, color: '#FFB070', angle: 0.9, pen: 1, dist: 5 },
        // (a scene's own extra lamps, def.spots: a key on someone for a frame of its own)
        ...(Array.isArray(def.spots) ? def.spots : [])] },
    fill: 0.8, rim: 2.2,
    marks: { car: [-0.4, 0.8, -1.8], bar: [1.2, 1.1, -d / 2 + 1.2] },
    shots: { wide: { pos: [3.6, 1.6, 3.4], look: [-0.2, 0.8, -0.8], fov: 50 }, phone: { pos: [3.2, 1.7, 3.6], look: [-0.2, 0.9, -0.8], fov: 70 } },
  };
}

// Room 1413 (Goonstown Act II, the OWNER ANSWERS of 4 Dec, C): next door to 1412, the same corridor, the SAME WALL: 1412's
// mirror, its bed's headboard against the wall it shares with his (its left, x -w/2), the curtains drawn day and night.
// Where the women keep Dana for the crew: she sits in the armchair by the drawn window, a blanket round her shoulders,
// water and the room-service tray beside her, unharmed and unrestrained (she is pregnant: nothing on screen hurts her);
// the phone they call him on stands on a little tripod on the desk, facing her chair (every FaceTime came from here); the
// tray's avocados in a bowl (one fewer every stop). The women's marks by the window and the door. No clock anywhere.
//   marks: dana (her chair), wall (the shared wall's middle, this side), tripod, door, window, w1, w2
function room1413(K, def) {
  share(K);
  const ph = phaseOf(def, K), M = K.mat, w = 5.4, d = 6.4, h = 2.8;
  const wall = K.surf(SURF.paper('#E3D8C2', '#BFAE8C', 1413, false), [3, 1.4], { roughness: 0.9 }), walnut = K.std({ color: '#4A2E1C', roughness: 0.38 });
  K.room({ w, d, h, floor: K.surf(hotelCarpet('#3A3A4A', '#8C7A5A', 1415), [3, 3], { roughness: 1 }), wall, ceiling: M.white, skirting: walnut, crown: M.offwhite, wainscot: null,
    holes: [{ wall: 'back', x: -0.2, y: 0.45, w: 3.2, h: 2.05 }], panels: false, ao: 0.42 });
  // (the window behind drawn curtains: only a seam of the city's light between them)
  timeWindow(K, ph, { x: -0.2, z: -d / 2, y: 0.45, w: 3.2, h: 2.05, seed: 1413, out: 10, high: true, curtains: '#4A1E22', frameM: M.offwhite, mullions: 2, reveal: K.std({ color: '#E6DCC8', roughness: 0.9 }) });
  const drape = K.std({ color: '#4A1E22', roughness: 0.95 });
  for (let i = 0; i < 18; i++) if (Math.abs(i - 9) > 0) K.cyl(0.085, 0.085, 2.6, drape, -1.75 + i * 0.19, 0.05, -d / 2 + 0.2, { seg: 8, shadow: false });
  // the bed against the SHARED wall (left): headboard on the wall, linen, the throw
  const bed = K.grp(-w / 2 + 1.15, 0, 1.25, PI / 2), linen = K.std({ color: '#F4F1EA', roughness: 0.95 });
  K.box(2.0, 0.3, 2.1, walnut, 0, 0.05, 0, { parent: bed }); K.box(1.96, 0.28, 2.06, linen, 0, 0.35, 0, { parent: bed, r: 0.06 });
  K.box(2.15, 1.25, 0.1, K.std({ color: '#3A3A4A', roughness: 0.95 }), 0, 0, -1.07, { parent: bed, r: 0.03 });
  for (const s of [-1, 1]) K.box(0.62, 0.16, 0.38, linen, s * 0.48, 0.62, -0.78, { parent: bed, r: 0.07 });
  K.box(2.0, 0.05, 0.6, K.std({ color: '#6E5A4A', roughness: 0.95 }), 0, 0.62, 0.62, { parent: bed, r: 0.02 });
  // the armchair by the window (her chair), a side table: the glass of water, the tray, the bowl of avocados
  K.armchair(1.55, -2.0, -0.5, K.std({ color: '#7A6A58', roughness: 0.95 })); K.blob(1.55, -2.0, 1.1, 1.1, 0.45);
  K.box(0.5, 0.58, 0.5, walnut, 2.25, 0, -1.25);
  K.cyl(0.035, 0.03, 0.12, K.std({ color: '#DDEAF0', roughness: 0.05, transparent: true, opacity: 0.45 }), 2.12, 0.58, -1.18, { seg: 14 });
  K.box(0.38, 0.02, 0.28, M.steel, 2.32, 0.58, -1.35);
  { const bowl = K.cyl(0.11, 0.07, 0.06, K.std({ color: '#F2EEE6', roughness: 0.3 }), 2.32, 0.6, -1.35, { seg: 20 }); void bowl;
    for (const [dx, dz, ry] of [[-0.03, 0.01, 0.3], [0.035, -0.02, 1.4]]) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), K.std({ color: '#2F3D1C', roughness: 0.75 })); a.scale.set(1, 1.35, 1); a.position.set(2.32 + dx, 0.68, -1.35 + dz); a.rotation.z = ry; a.castShadow = true; K.group.add(a); } }
  // (C4, the lead's sweep: the lamp stood right behind Dana's head in her singles, a white glare halo; moved to the corner by the door,
  // behind the lenses (by the window it sat behind the women instead), her face keyed instead by a warm lamp-height light from the desk side)
  // (C4: no floor lamp drawn at all: wherever it stood it glared behind someone's head in a single; its warm light kept,
  // unseen, by the window, the desk lamp's key on Dana)
  // the desk on the right wall, the phone on its little tripod facing her chair (the calls' camera); a ring light, off
  const desk = K.grp(w / 2 - 0.42, 0, 0.6, -PI / 2);
  desk.add(K.desk(0, 0, 0, 1.4, 0.6, walnut, { pedestals: false }));
  { const T = K.grp(-0.2, 0.765, 0.05, 0.6, desk), blk = K.std({ color: '#151515', roughness: 0.5 });
    for (let i = 0; i < 3; i++) { const l = K.cyl(0.004, 0.004, 0.2, blk, Math.sin(i * 2.1) * 0.05, 0.08, Math.cos(i * 2.1) * 0.05, { parent: T, seg: 6 }); l.rotation.z = Math.sin(i * 2.1) * 0.35; l.rotation.x = -Math.cos(i * 2.1) * 0.35; }
    K.box(0.08, 0.16, 0.009, blk, 0, 0.26, 0, { parent: T, r: 0.008 }); K.box(0.072, 0.15, 0.002, K.std({ color: '#0B1420', emissive: '#7FA8D8', emissiveIntensity: 0.5 }), 0, 0.26, 0.006, { parent: T, shadow: false }); }
  K.officeChair(w / 2 - 1.05, 0.7, -PI / 2 - 0.3, K.std({ color: '#5A4A3A', roughness: 0.6 }));
  // the door (+z), its chain hanging; the DO NOT DISTURB sign on the corridor side
  K.door(0.9, d / 2 - 0.02, PI, walnut, { w: 0.95, h: 2.15 });
  return out(ph, {
    light: { windowK: 0.25, rects: 1,
      // (Goonstown Act II, the owner's aesthetic bar: practicals that light, a cool rim of the city through the curtains' seam
      // from behind, deep but never crushed: the warm lamp stronger, the ceiling's pool up, a cool back light by the window)
      points: [{ at: [0.35, 1.45, -2.6], k: 1.8, color: '#FFD49A', dist: 5.5 }, { at: [2.35, 1.5, -0.9], k: 1.3, color: '#FFDDB0', dist: 3.5 }, { at: [0, h - 0.3, 0.8], k: 0.85, color: '#FFE2B8', dist: 5.5 }, { at: [w / 2 - 0.6, 1.1, 0.6], k: 0.4, color: '#9FC2FF', dist: 2.5 }, { at: [-0.6, 1.9, -d / 2 + 0.35], k: 1.1, color: '#86A6FF', dist: 5 }] },
    key: 1.3,
    marks: { dana: [1.55, 0, -2.0], wall: [-w / 2 + 0.05, 1.3, 0.4], tripod: [w / 2 - 0.47, 1.0, 0.8], door: [0.9, 1.1, d / 2], window: [-0.2, 1.5, -d / 2], w1: [-0.9, 0, -1.6], w2: [0.6, 0, 2.2] },
    shots: { wide: { pos: [-1.3, 1.65, 2.7], look: [1.2, 0.95, -1.8], fov: 56 }, dana: { pos: [0.4, 1.12, -0.7], look: [1.55, 0.95, -2.0], fov: 40 }, wall: { pos: [1.4, 1.5, 0.6], look: [-w / 2, 1.3, 0.9], fov: 50 } },
  });
}

export const HW_ROOMS = {
  'hotel-lobby': hotelLobby, 'hotel-elevator': hotelElevator, 'hotel-hallway-14': hotelHallway14, 'room-1412': room1412, 'room-1413': room1413,
  'reyes-market': reyesMarket, 'noodle-counter': noodleCounter, 'city-hall-rotunda': cityHallRotunda, 'glass-house-reception': glassHouseReception,
  'office-room1412': room1412Office, 'hospital-room': hospitalRoom, bakery, 'jake-kitchen': jakeKitchen, 'body-shop-booth': bodyShopBooth, 'cold-storage-office': coldStorageOffice, 'fidi-restaurant': fidiRestaurant,
  // (hwsr places-2)
  'flower-shop-back': flowerShopBack, 'hospital-corridor': hospitalCorridor,
  // (hwsr places-3)
  'park-office': parkOffice, 'cold-storage-floor': coldStorageFloor,
  // (Goonstown)
  'mega-garage': megaGarage,
};
// (the sky at a phase, for anyone drawing a window of their own)
export { phaseSky };
