// Mog City story runner: the street's own kit for a set's window and for a dressed block (Hotel Week, quality loop round
// 2, places). What the city draws, drawn the city's way, so a street seen through a shop's glass or along a story's block
// is the street the player walks:
//   parkedCar(parent, { x, z, ry, id, paint }) -> Promise   one of the city's ready-made traffic cars (fleet-models.js,
//                                                window.NYC.Fleet: CC BY 4.0, cleaned of badges; glass, lamps, wheels),
//                                                parked: its lamps dark, its paint its own. The models already loaded by
//                                                the city's traffic are used first (no bytes fetched); a pick not loaded
//                                                yet is fetched once (each ~0.2 MB), after play has started
//   pickCars(n, seed) -> [{ id, paint }]        a kerb's worth of everyday cars, varied models and colours
//   streetTree(parent, { x, y, z, s, species }) one of the city's street trees (trees.js: a London plane's limbs and leaf
//                                                cards, its wind sway), the full-detail level, one instanced draw a species
//   newsBox(K, ...) / busStop(K, ...) / bin(K, ...)  the kerb's furniture, drawn here (no fetch, no brand, no logo)
// Every mesh made here is marked userData.keep (a set's release disposes what is not: these share the city's geometry).
import * as THREE from 'three/webgpu';

const PI = Math.PI;
const rng = (seed = 1) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const N = () => globalThis.window?.NYC || null;
const keep = (o) => { o.traverse((x) => { x.userData.keep = true; }); return o; };

/* ---------------------------------------------------------------------------- parked cars -- */
// (everyday cars a Tenderloin kerb has: sedans, hatches, a van, an SUV, a pickup now and then; the sports cars of the
// city's own mix left to the traffic)
const KERB = { sedan10: 14, hatch11: 10, city07: 6, suv10: 8, suv20: 5, sedan80: 5, minivan20: 5, van92: 4, pickup89: 2, pickup20: 2, box95: 1, taxi20: 1 };
const PAINTS = ['#1E2A3A', '#8C949C', '#E8E6E0', '#141416', '#5A1E22', '#2E4A6A', '#6A6E72', '#B8B2A4', '#3A4A3A', '#7A6A52', '#C8CCD0', '#22303E', '#4A2A2E', '#D8D4CC'];
export function pickCars(n, seed = 1) {
  const F = N()?.Fleet, D = F?.data?.models; if (!D) return [];
  const ids = Object.keys(KERB).filter((k) => D[k]);
  const loaded = ids.filter((k) => F.get(k)), pool = loaded.length >= 3 ? loaded.concat(ids.filter((k) => !F.get(k)).slice(0, 2)) : ids;
  const total = pool.reduce((a, k) => a + KERB[k], 0), r = rng(seed), out = [];
  let last = null;
  for (let i = 0; i < n; i++) {
    let id = pool[0];
    for (let t = 0; t < 4; t++) { let q = r() * total; for (const k of pool) { q -= KERB[k]; if (q <= 0) { id = k; break; } } if (id !== last) break; }
    last = id; out.push({ id, paint: PAINTS[Math.floor(r() * PAINTS.length)], len: D[id]?.length || 4.5 });
  }
  return out;
}
// a parked car: nose along local +z turned ry, its tyres on y; resolves to the car's group (or null: no fleet here)
// a parked car's group stood on the road under it (the city's car ground there), its parent's frame kept
const _gc = new THREE.Vector3();
export function groundCar(G) {
  try { const cm = globalThis.window?.WAGMI?.app?.controllerManager; if (!cm?.getGroundHeight || !G.parent) return;
    G.parent.updateWorldMatrix(true, false); G.updateWorldMatrix(false, false); G.getWorldPosition(_gc);
    const gy = cm.getGroundHeight(_gc.x, _gc.z, 'car'); if (!Number.isFinite(gy)) return;
    _gc.y = gy; G.position.copy(G.parent.worldToLocal(_gc)); G.updateMatrixWorld(true); } catch {}
}
export function parkedCar(parent, { x = 0, y = 0, z = 0, ry = 0, id = 'sedan10', paint = '#5A6470' } = {}) {
  const F = N()?.Fleet; if (!F || !F.data?.models?.[id]) return Promise.resolve(null);
  const G = new THREE.Group(); G.position.set(x, y, z); G.rotation.y = ry; G.name = 'hw-parked-' + id; parent.add(G);
  return F.load(id).then((model) => {
    const c = F.buildCar(model, { paint });
    // (parked: its lamps dark, no flashing; livery 2 is the fleet's 'parked')
    c.setState?.(0, 0, 0, 2);
    G.add(c.group); keep(G);
    // (hwfix2, the owner's 39.webp, "cars are sunk": a kerb car was set at its lot's one floor height, read once at the
    // lot's middle; on Geary's slope the cars along it sat in the asphalt. Each is stood on the road under it now)
    groundCar(G);
    const D = F.data.models[id]; kerbApi();
    KERB_SOLIDS.add({ G, x: 0, z: 0, ry: 0, hw: (D.width || 1.9) / 2, hl: (D.length || 4.5) / 2, hide: (h) => { c.group.visible = !h; } });
    return G;
  }).catch((e) => { console.warn('[storyrun] parked car', id, e?.message || e); return null; });
}
// (1 Dec, the owner's play: Jake walked through the kerbs' parked cars, and the Waymo stopped inside one at Ellis St at
// Leavenworth St. Every story kerb car (parkedFleet's instances, parkedCar's groups) is kept in KERB_SOLIDS: its box for
// the on-foot body (wagmi/game.js person.collide, WAGMI.kerbBodies) and a way to take it off the kerb and put it back
// (a ride's stop zone, hw-drive.js: WAGMI.kerbClear))
const KERB_SOLIDS = new Set();
const _kv = new THREE.Vector3(), _kq = new THREE.Quaternion(), _ke = new THREE.Euler();
function kerbWorld(c) {
  const G = c.G; let p = G; while (p.parent) { if (!p.visible) return null; p = p.parent; } if (!G.visible) return null;
  if (!(p.isScene)) return null;
  G.updateWorldMatrix(true, false); _kv.set(c.x, c.y || 0, c.z).applyMatrix4(G.matrixWorld);
  G.getWorldQuaternion(_kq); _ke.setFromQuaternion(_kq, 'YXZ');
  return { x: _kv.x, y: _kv.y, z: _kv.z, yaw: _ke.y + (c.ry || 0) };
}
// (2 Dec, the owner (49.webp): Jake walked through the Waymo left at the kerb on Ellis St. Every story car (the runner's
// towCar: a ride left at the kerb (W.hwTaxi), a scene's police car, the coupe, a towed car) is solid to him on foot the
// same way: registered here with its own box, `story` so a ride's stop zone (kerbClear) never hides it. Never a person
// staged inside one either: sets.js reads WAGMI.kerbBodies for its marks.)
export function storySolid(G, hw, hl) {
  if (!G || !(hw > 0.3) || !(hl > 0.5)) return;
  kerbApi(); KERB_SOLIDS.add({ G, x: 0, z: 0, ry: 0, hw, hl, story: true, hide: () => {} });
}
function kerbApi() {
  const W = typeof window !== 'undefined' ? window.WAGMI : null; if (!W || W.kerbBodies) return;
  // [x, z, yaw, half width, half length] as wagmi/crash bodies() gives them; y: only those within 2.6 m of it
  W.kerbBodies = (x, z, r = 8, y = null) => {
    const out = [];
    for (const c of KERB_SOLIDS) {
      if (!c.G.parent) { KERB_SOLIDS.delete(c); continue; }
      if (c.off) continue;
      const q = kerbWorld(c); if (!q || Math.abs(q.x - x) > r + c.hl || Math.abs(q.z - z) > r + c.hl) continue;
      if (y != null && Math.abs(q.y - y) > 2.6) continue;
      out.push([q.x, q.z, q.yaw, c.hw, c.hl]);
    }
    return out;
  };
  // the kerb cars whose middle is inside a rect { minX, maxX, minZ, maxZ } taken off the kerb (hidden); returns a
  // function that puts them back
  W.kerbClear = (rects) => {
    const gone = [];
    for (const c of KERB_SOLIDS) {
      if (c.off || c.story || !c.G.parent) continue;
      const q = kerbWorld(c); if (!q) continue;
      if (!rects.some((r) => q.x > r.minX - c.hl && q.x < r.maxX + c.hl && q.z > r.minZ - c.hl && q.z < r.maxZ + c.hl)) continue;
      c.off = true; gone.push(c); c.hide(true);
    }
    return () => { for (const c of gone) { c.off = false; c.hide(false); } };
  };
}
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
// many parked cars at once, drawn as the traffic draws its cars: per model one instanced body, glass, lamps, decals and
// wheels (a phone's draw budget: a dozen cars of three models are ~15 draws, not ~110). list: [{ id, paint, x, y, z, ry }]
// resolves to the group (its children the instanced meshes)
const keepGeo = (g0, extra = {}) => { const g = new THREE.BufferGeometry(); for (const nm of Object.keys(g0.attributes)) if (nm !== 'paintColor' && nm !== 'carState') g.setAttribute(nm, g0.attributes[nm]); g.setIndex(g0.index); g0.boundingSphere || g0.computeBoundingSphere?.(); g.boundingSphere = g0.boundingSphere; for (const [k, v] of Object.entries(extra)) g.setAttribute(k, v); return g; };
export function parkedFleet(parent, list) {
  const F = N()?.Fleet; const G = new THREE.Group(); G.name = 'hw-parked-fleet'; parent.add(G);
  if (!F || !list.length) return Promise.resolve(G);
  const by = new Map(); for (const c of list) { if (!F.data?.models?.[c.id]) continue; if (!by.has(c.id)) by.set(c.id, []); by.get(c.id).push(c); }
  const o = new THREE.Object3D(), w = new THREE.Object3D(), M4 = new THREE.Matrix4(), col = new THREE.Color();
  return Promise.all([...by.entries()].map(([id, cars]) => F.load(id).then((model) => {
    const m = model.meta, g = model.geo, own = m.own ? id : null, n = cars.length;
    const paint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const mats = cars.map((c, i) => { o.position.set(c.x, c.y || 0, c.z); o.rotation.set(0, c.ry || 0, 0); o.updateMatrix(); col.set(c.paint || '#808080'); paint.setXYZ(i, col.r, col.g, col.b); state.setXYZW(i, 0, 0, 0, 2); return o.matrix.clone(); });
    const inst = (geo, mat, cap, body, shadow = true) => { const im = new THREE.InstancedMesh(body ? keepGeo(geo, { paintColor: paint, carState: state }) : keepGeo(geo), mat, cap); im.name = 'hw-parked-' + id; im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; im.userData.keep = true; G.add(im); return im; };
    const put = (im, list2) => { list2.forEach((mx, i) => im.setMatrixAt(i, mx)); im.instanceMatrix.needsUpdate = true; };
    put(inst(g.body, F.material('body', { livery: m.livery, instanced: true, own }), n, true), mats);
    put(inst(g.glass, F.material('glass'), n, false, false), mats);
    if (g.optics) put(inst(g.optics, F.material('optics', { instanced: true, own }), n, true, false), mats);
    if (g.decal) put(inst(g.decal, F.material('decal', { own }), n, false, false), mats);
    const W = F.wheelsOf(m), front = W.filter((q) => !q.rearMesh), rear = W.filter((q) => q.rearMesh);
    const wheelMats = (ws) => mats.flatMap((mx) => ws.map((q) => { w.position.set(q.x, q.y, q.z); w.rotation.set(0, q.side < 0 ? PI : 0, 0); w.updateMatrix(); return M4.multiplyMatrices(mx, w.matrix).clone(); }));
    if (front.length) put(inst(g.wheel, F.material('wheel', { own }), n * front.length, false, false), wheelMats(front));
    if (rear.length && g.wheelR) put(inst(g.wheelR, F.material('wheel', { own }), n * rear.length, false, false), wheelMats(rear));
    // (each car solid, and able to be taken off the kerb: its instances in every mesh scaled to nothing, then back)
    const D = F.data.models[id], ims = G.children.filter((im) => im.isInstancedMesh && im.name === 'hw-parked-' + id && im.count >= n); kerbApi();
    cars.forEach((cc, i) => {
      const slots = ims.map((im) => { const per = im.count / n; const idx = []; for (let k = 0; k < per; k++) idx.push(i * per + k); return { im, idx, keep: idx.map((j) => { const mm = new THREE.Matrix4(); im.getMatrixAt(j, mm); return mm; }) }; });
      KERB_SOLIDS.add({ G, x: cc.x, y: cc.y || 0, z: cc.z, ry: cc.ry || 0, hw: (D.width || 1.9) / 2, hl: (D.length || cc.len || 4.5) / 2,
        hide: (h) => { for (const s2 of slots) { s2.idx.forEach((j, k) => s2.im.setMatrixAt(j, h ? _zero : s2.keep[k])); s2.im.instanceMatrix.needsUpdate = true; } } });
    });
  }).catch((e) => console.warn('[storyrun] parked fleet', id, e?.message || e)))).then(() => G);
}
// a kerb's cars along local x from x0 to x1 (their noses along +x, or -x when flip), at z: the list for parkedFleet
export function kerbCars({ x0, x1, z, y = 0, flip = false, seed = 1, fill = 0.85, gap = [0.9, 2.4], skip = [], models = 3, only = null } = {}) {
  const r = rng(seed), picks = pickCars(64, seed + 7), out = []; let x = x0 + r() * 1.5, k = 0;
  // (a few models a kerb, so a dozen cars stay a handful of draws)
  const allow = only && only.length ? only : [...new Set(picks.map((p) => p.id))].slice(0, models);
  while (x < x1 && k < picks.length) {
    const p = picks[k++]; if (!allow.includes(p.id)) continue; const L = p.len;
    if (x + L > x1) break;
    const mid = x + L / 2, blocked = skip.some(([a, b]) => mid + L / 2 > a && mid - L / 2 < b);
    if (!blocked && r() < fill) out.push({ id: p.id, paint: p.paint, x: mid, y, z, ry: flip ? -PI / 2 : PI / 2 });
    x += L + gap[0] + r() * (gap[1] - gap[0]);
  }
  out.models = allow; return out;
}
// a kerb's cars along local x from x0 to x1 (their noses along +x, or -x when flip), at z, gaps between them
export function parkRow(parent, { x0, x1, z, y = 0, flip = false, seed = 1, fill = 0.85, gap = [0.9, 2.4], skip = [] } = {}) {
  const r = rng(seed), picks = pickCars(64, seed + 7), out = []; let x = x0 + r() * 1.5, k = 0;
  while (x < x1 && k < picks.length) {
    const p = picks[k++], L = p.len;
    if (x + L > x1) break;
    const mid = x + L / 2;
    const blocked = skip.some(([a, b]) => mid + L / 2 > a && mid - L / 2 < b);
    if (!blocked && r() < fill) out.push(parkedCar(parent, { x: mid, y, z, ry: flip ? -PI / 2 : PI / 2, id: p.id, paint: p.paint }));
    x += L + gap[0] + r() * (gap[1] - gap[0]);
  }
  return Promise.all(out);
}

/* ---------------------------------------------------------------------------- street trees -- */
let TREE = null;
function treeKit() {
  if (TREE) return TREE;
  const n = N(); if (!n?.createLeafAtlas || !n.buildTreeGeometries || !n.createTreeMaterial) return null;
  try {
    const atlas = n.createLeafAtlas(), mat = n.createTreeMaterial(atlas.texture);
    TREE = { atlas, mat, geo: new Map(), species: n.TREE_SPECIES || [] };
  } catch (e) { console.warn('[storyrun] street tree kit', e); TREE = null; }
  return TREE;
}
// the city's street tree (species 0 the London plane, SF's commonest street tree; 2 the elm), its full detail level
export function streetTree(parent, { x = 0, y = 0, z = 0, s = 1, species = 0, variant = 0, yaw = 0.7, seed = 0.37 } = {}) {
  const T = treeKit(); if (!T) return null;
  const key = species + '|' + variant;
  if (!T.geo.has(key)) { const L = N().buildTreeGeometries(species, variant, T.atlas.tileMeters); T.geo.set(key, Array.isArray(L) ? L[0] : L); }
  const g0 = T.geo.get(key); if (!g0) return null;
  const geo = new THREE.BufferGeometry();
  for (const nm of Object.keys(g0.attributes)) geo.setAttribute(nm, g0.attributes[nm]);
  geo.setIndex(g0.index); g0.computeBoundingSphere?.(); geo.boundingSphere = g0.boundingSphere;
  const tint = new THREE.Color(T.species[species]?.tints?.[0] ?? 0x6a8a4a);
  geo.setAttribute('aTreeData', new THREE.InstancedBufferAttribute(new Float32Array([tint.r, tint.g, tint.b, species + seed]), 4));
  const m = new THREE.InstancedMesh(geo, T.mat, 1), o = new THREE.Object3D();
  o.position.set(x, y, z); o.rotation.y = yaw; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(0, o.matrix); m.instanceMatrix.needsUpdate = true;
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = 'hw-street-tree'; m.userData.keep = true;
  parent.add(m); return m;
}

/* ----------------------------------------------------------------------- kerb furniture -- */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texOf(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; return t; }
const TX = new Map();
function newsTex(word, bg, fg) {
  const k = word + bg; if (TX.has(k)) return TX.get(k);
  const [c, x] = canvas(128, 256); x.fillStyle = bg; x.fillRect(0, 0, 128, 256);
  x.fillStyle = fg; x.font = '900 22px Arial'; x.textAlign = 'center'; x.fillText(word, 64, 34);
  // (the window: a folded front page behind scratched plexi, its headline lines)
  x.fillStyle = '#1A1A1C'; x.fillRect(14, 52, 100, 92); x.fillStyle = '#E8E4DA'; x.fillRect(20, 58, 88, 80);
  x.fillStyle = '#2A2A2A'; x.fillRect(26, 64, 76, 10); for (let i = 0; i < 8; i++) x.fillRect(26, 82 + i * 6, 30 + ((i * 17) % 40), 2);
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 150, 128, 4); x.fillStyle = shadeHex(bg, 0.75); x.fillRect(30, 170, 68, 20);
  const t = texOf(c); TX.set(k, t); return t;
}
function shadeHex(h, k) { const c = new THREE.Color(h); c.multiplyScalar(k); return '#' + c.getHexString(); }
// a newspaper box on its pedestal (local: its front +z), a free paper's or a daily's colours, plain words
export function newsBox(K, x, z, ry = 0, { word = 'FREE WEEKLY', bg = '#B8241C', fg = '#FFFFFF', parent = K.group } = {}) {
  const G = K.grp(x, 0, z, ry, parent), body = K.std({ color: bg, roughness: 0.45, metalness: 0.3 }), steel = K.mat.steel;
  K.box(0.04, 0.42, 0.04, steel, 0, 0, 0, { parent: G }); K.box(0.36, 0.02, 0.3, steel, 0, 0, 0, { parent: G, shadow: false });
  K.box(0.44, 0.6, 0.38, body, 0, 0.42, 0, { parent: G, r: 0.02 });
  K.box(0.46, 0.04, 0.4, K.std({ color: shadeHex(bg, 0.7), roughness: 0.4, metalness: 0.4 }), 0, 1.02, 0, { parent: G, r: 0.01 });
  K.plane(0.4, 0.58, K.std({ map: newsTex(word, bg, fg), roughness: 0.35 }), 0, 0.72, 0.192, { parent: G });
  return G;
}
// the Muni stop: a pole with its plain sign (the route's number, no agency mark), the yellow band round the pole
export function busStop(K, x, z, ry = 0, { route = '27', parent = K.group } = {}) {
  const G = K.grp(x, 0, z, ry, parent), pole = K.std({ color: '#5A5E64', roughness: 0.45, metalness: 0.7 });
  K.cyl(0.04, 0.045, 3.1, pole, 0, 0, 0, { parent: G, seg: 10 }); K.cyl(0.046, 0.046, 0.4, K.std({ color: '#F2C21E', roughness: 0.5 }), 0, 1.0, 0, { parent: G, seg: 10, shadow: false });
  const [c, xx] = canvas(256, 384); xx.fillStyle = '#F4F2EC'; xx.fillRect(0, 0, 256, 384); xx.fillStyle = '#C8321E'; xx.fillRect(0, 0, 256, 70);
  xx.fillStyle = '#FFFFFF'; xx.font = '900 44px Arial'; xx.textAlign = 'center'; xx.fillText('BUS STOP', 128, 50);
  xx.fillStyle = '#141414'; xx.font = '900 120px Arial'; xx.fillText(route, 128, 200); xx.font = '700 26px Arial'; xx.fillText('ELLIS · INBOUND', 128, 260); xx.font = '600 22px Arial'; xx.fillText('No stopping 7AM-7PM', 128, 330);
  K.box(0.36, 0.54, 0.02, K.std({ map: texOf(c), roughness: 0.5 }), 0, 2.45, 0.05, { parent: G, shadow: false });
  return G;
}
// a city litter can: the green steel basket on its foot, its domed lid
export function bin(K, x, z, { parent = K.group } = {}) {
  const G = K.grp(x, 0, z, 0, parent), green = K.std({ color: '#2E4A3A', roughness: 0.55, metalness: 0.35 });
  K.cyl(0.26, 0.24, 0.85, green, 0, 0.04, 0, { parent: G, seg: 16 }); K.cyl(0.28, 0.28, 0.06, green, 0, 0.89, 0, { parent: G, seg: 16 });
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 6, 0, 2 * PI, 0, PI / 2), green); lid.position.y = 0.95; lid.scale.y = 0.45; lid.castShadow = true; G.add(lid);
  K.box(0.18, 0.08, 0.02, K.std({ color: '#141414', roughness: 0.8 }), 0, 0.98, 0.25, { parent: G, shadow: false });
  K.cyl(0.18, 0.18, 0.04, K.std({ color: '#3A3A3C', roughness: 0.8 }), 0, 0, 0, { parent: G, seg: 12, shadow: false });
  return G;
}
// a cobra-head street light on its pole, its lamp lit at night (local: the arm toward +z, over the street)
export function streetLight(K, x, z, ry = 0, { night = false, h = 8.2, parent = K.group } = {}) {
  const G = K.grp(x, 0, z, ry, parent), pole = K.std({ color: '#6A6E72', roughness: 0.5, metalness: 0.6 });
  K.cyl(0.09, 0.13, h, pole, 0, 0, 0, { parent: G, seg: 10 }); K.cyl(0.18, 0.2, 0.4, pole, 0, 0, 0, { parent: G, seg: 10 });
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 8), pole); arm.rotation.x = PI / 2 - 0.12; arm.position.set(0, h - 0.05, 1.05); arm.castShadow = true; G.add(arm);
  K.box(0.36, 0.14, 0.7, pole, 0, h - 0.2, 2.15, { parent: G, r: 0.05 });
  K.box(0.3, 0.02, 0.6, K.std({ color: '#FFF4DC', emissive: '#FFC27A', emissiveIntensity: night ? 3 : 0, roughness: 0.3 }), 0, h - 0.22, 2.15, { parent: G, shadow: false });
  return G;
}
