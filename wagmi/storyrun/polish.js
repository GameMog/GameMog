// Mog City story runner: a forged person's body finished for the close lens, at load (r8 people, after the owner's
// "smoother looking characters" on a hometown story's cast; people2, after the director's review of r8: "barely shows",
// the temples' saw-toothed hairline, the white collar shards, waxy skin, crumpled-foil hair). A world's forged people are
// content-addressed GLBs that are never forged again, so what reads rough on them is finished here, for every forged and
// hand-built person the runner draws (cast.js build, pack.js the forged hero); Mog City's own people (Dan, Jane, Gears,
// Fiona, Mr. Big, the Suits) are never passed in. Mr. Big and Dan are the bar:
//   polishBody(inner, opt) -> { cards, skin, hair, eyes, cloth } (what it finished; materials replaced in place, a few
//   attributes added to the hair's and the skin's geometry, the inner cloth's weights near an outer layer's collar)
// What it does, each only where the GLB needs it:
//   - the hair: drawn as hair is, not as a helmet of foil cards. Its light comes from the shape of the head of hair (each
//     card's normal turned most of the way to the hair's volume: a cap over the skull, a fall below it), its sheen from
//     strands (two Kajiya-Kay bands along the hair's flow, a white one and one in the hair's own colour, Dan's soft
//     sheen) instead of a mirror on every card, the source's baked mottle softened, and its cut edges soft (alpha to
//     coverage on the texture's own alpha under the MSAA, the shadow still cut as before).
//   - the brows, lashes and beard: the same soft edges.
//   - the skin, when it has no relief map of its own (a hand-built body has one and keeps it): the forge paints the scalp
//     on the skin, and its line at the temples came out as a saw (the strand noise left long teeth on bare skin); here
//     the line is drawn again, soft, from a blurred copy (the teeth's paint averaged into a graded edge between the hair's
//     and the skin's own colours, read off the same texture), only in the band where skin meets the scalp's paint and
//     never over the brows, eyes or a beard. Then skin, not wax: pores and fine grain (a small tiling relief made here,
//     once), the T-zone a touch glossier than the cheeks and the pores rougher, the specular of skin (F0 ~0.03), light
//     wrapping a little red past the shadow's edge (skin's scatter), the hand-built cast's daylight grade (r8) and Dan's
//     warm sheen.
//   - the eyes: wet, as Mr. Big's (a clear coat, so a set's key and the sky show in them as catchlights).
//   - a jacket or coat the forge cut through before r8's fix (published, never forged again: Mara's): its sleeves kept, its
//     shreds dropped (mendCoat).
//   - the cloth: an inner garment's points within reach of an outer layer's collar or lapels move with that layer's
//     points (their skin weights), so a turned head or a raised arm doesn't open a gap between a shirt's collar and the
//     jacket's over it. (The forge's own cut of a shirt collar under a jacket's leaves a few corner flecks in the GLB's
//     geometry; those stay as forged.)
// opt.msaa: the graphics tier draws with MSAA (the low tier does not: there the alpha test stays a cut)
// (?polish=0: every body as its GLB has it; ?polish=r8: r8's materials only, for a before and after)
import * as THREE from 'three/webgpu';
import {
  Fn, If, materialColor, texture, uv, uniform, attribute, vec2, vec3, vec4, float, dot, smoothstep, max, mix,
  normalize, normalView, normalViewGeometry, positionViewDirection, tangentView, normalMap, BRDF_Lambert, diffuseContribution, vertexColor,
  dFdx, dFdy, abs, normalFlat, faceDirection,
} from 'three/tsl'; import { textureLoad } from '../net.js';
import { charLook, rigDirect } from './charlight.js';
import { installPSD } from './psd.js';

/* ------------------------------------------------- the shared detail -- */
// (people4) the scanned tiles every finished body shares (assets/people/detail: RG a normal's x and y, OpenGL's y up, B
// the roughness; the wrinkles a plain normal map on MakeHuman's face uvs). Loaded once, the first body that needs them;
// the graphics tier's high draws the full size, the phone and low tiers half (?detail=0: none, for a before and after)
const DETAIL = new URL('../../assets/people/detail/', import.meta.url).href;
const DMODE = typeof location === 'undefined' ? '' : (/[?&]detail=([a-z0-9]+)/.exec(location.search) || [])[1] || '';
const tiles = new Map(), pending = [];
// (loadfix: the low tier (WebGL 2, a weak GPU, or picked) draws no scanned tiles at all, as ?detail=0: no pore,
// wrinkle or weave textures to fetch, no extra samplers in the skin's and cloth's shaders)
const noDetail = () => DMODE === '0' || (typeof window !== 'undefined' && window.NYC?.quality?.tier === 'low');
const bigTier = () => typeof window === 'undefined' || (window.NYC?.quality?.tier || 'high') === 'high';
function tile(name, hi, lo, wrap = true) {
  const f = `${name}-${bigTier() ? hi : lo}.jpg`;
  if (tiles.has(f)) return tiles.get(f);
  let done0; pending.push(new Promise((r) => (done0 = r)));
  const t = textureLoad(new THREE.TextureLoader(), DETAIL + f, () => done0(), () => done0());
  Object.assign(t, { flipY: false, colorSpace: THREE.NoColorSpace, anisotropy: 4, name: 'p4-' + name,
    wrapS: wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping });
  tiles.set(f, t);
  return t;
}
// (for a page that waits for its bodies to be drawn as they will be: every tile asked for so far, loaded or failed)
export const polishReady = () => Promise.all(pending);

export const POLISH = {
  // KK: [primary exponent, primary strength, secondary exponent, secondary strength (x the hair's colour), shift]
  hair: { volume: 0.72, mottle: 0.3, crisp: 0.3, kk: [140, 0.03, 30, 0.14, 0.1], strand: 0.8, wrap: 0.3, rough: 0.78, spec: 0.25, soft: 0.2, cut: 0.5,
    // (people7: a light head of hair's: mottle, crisp, the sky's specular, the strands in the sheen, the sheen itself)
    // (people8 r6: mottle 0.75, crisp -0.5: the grandmother's silver still showed its source's swirl and zigzag)
    light: { mottle: 0.75, crisp: -0.5, spec: 0.5, strand: 0.25, kk: 0.45 },
    // (mandi-hair: a GLB's flagged strand cards (extras.hair): mip, the coverage kept as the texture shrinks (alpha x
    // 1 + mip * mip, Golus's alpha test fix: a distant head of hair stays a head, not frizz); edge, the coverage of a card
    // seen edge on (its |n.v| window, and what is left of it below), so a profile is soft strands, not slabs; deep, the
    // depth (m) at which an under layer is fully under, and depth, how dark its light is there; shadow, how much of the
    // light a shadow takes (hair passes some of it: the crown's own cards no black patches on each other); kk and wrap,
    // the sheen's bands (as kk above) and the diffuse's wrap for these cards)
    cards: { mip: 0.3, edge: [0.04, 0.3], edgeMin: 0.3, deep: 0.035, depth: 0.3, depthLight: 0.14, shadow: 0.6, kk: [90, 0.08, 26, 0.2, 0.12], tint: 0.4, wrap: 0.4 } },
  skin: {
    gain: 0.88, sat: 1.08, warm: [1.025, 0.99, 0.975], dark: 0.03, sheen: [0.06, 0.035, 0.025], sheenRough: 0.75,
    // the hairline: the blur's mip level and reach (texels of a 2048 map), the band's coverage window, the line's place
    line: { lod: 4.2, reach: 14, lo: 0.04, hi: 0.9, edge: [0.3, 0.72], keep: 0.15 },
    pores: { repeat: 15, repeat2: 23.7, scale: 0.3, rough: 0.12 }, spec: 0.72, tzone: 0.16, wrap: [0.36, 0.17, 0.11],
    // (blood under the skin: the cheeks, the nose and the ears a little redder; a faint blotch over all of it)
    flush: [1.05, 0.965, 0.955], blotch: 0.05,
    // (people4: the skin's relief from scans, not made here: a pore tile (Human Materials 1, britdawgmasterfunk, CC BY 4.0)
    // over the whole skin, and the face's wrinkles (Einar's sculpted detail, Blender Studio, CC BY 4.0, baked onto
    // MakeHuman's face uvs: assets/people/detail) by age: none under young, all of them old)
    tile: { repeat: 26, repeat2: 41, scale: 0.55, rough: 0.35 },
    wrinkles: { rect: [0.70, 0.30, 0.99, 0.73], young: 0.2, old: 0.7, min: 0.12, max: 1.05, cavity: 0.07 },
  },
  // (people4: the cloth's weave from scans (Poly Haven, ambientCG; CC0): per garment a tile, its size on the body (m) and
  // its strength over the garment's own relief)
  fabric: {
    wool: [0.05, 3], coat: [0.06, 2.6], poplin: [0.025, 2.2], jersey: [0.035, 3], fleece: [0.05, 2.8], denim: [0.045, 3], leather: [0.1, 1.4], plain: [0.04, 2.6],
    rough: 0.3,
  },
  eyes: { rough: 0.2, coat: 0.03, env: 1.35 },
  // (a cut jacket's pieces kept: those on these bones)
  mend: { arm: '^(upperarm|lowerarm|wrist|finger)' },
};

const CARD = /^(hair|hairShell|hairCards|brows|lashes|beard)$/;
// (the cards of a head of hair; a buzz's shell over the scalp (hairShell: short hairs stippled on the skull, the forged
// captain's under his cap) keeps its own cut and light, soft edges only: eased, its stipple read as coral)
const HAIR = /^hair$/;
// (mandi-hair: a GLB can flag its strand cards outright (extras.hair = true on the material: the forge's FiberBake cards,
// named anything): drawn as hair whatever their name; and, on a tier without MSAA, their cut hashed (alphaHash, the
// texture's alpha as the chance a pixel is drawn) instead of a hard cut, flagged cards only: no other body changes)
// (Hotel Week round 2: a MetaHuman groom's cards (extras.metahumanCards, Jake's private head) are strand cards too: without
// the flag its thin strands' alpha averaged away down the mips and the back of his head went bald past a few metres, the
// night window's 14; flagged, their coverage is kept and the low tier hashes their cut)
const flagged = (m) => m?.userData?.hair === true || m?.userData?.metahumanCards === true;
// (Hotel Week, MetaHuman faces: a GLB's MetaHuman parts (extras.metahuman / metahumanCards on the material: Jake's and
// Doug's heads, CharacterPipeline / cast/metahuman builds) keep the colour and light their build gave them: their hair,
// brows and lashes only get the soft cut edges (no volume normals, no strand sheen, no mottle, their own roughness and
// specular), and their skin, with its own relief map, is never regraded (skinOf already passes a skin with a normal map))
// (Hotel Week round 3: only a part flagged `metahuman` (cast/metahuman's integrate: Det. Doug's head, its own groom and
// light). Jake's head (Jake/out/metahuman jk_assemble) flags its groom `metahumanCards` alone: its cards are drawn as the
// round-2 close-up the owner picked had them (q2-characters-jake-glasses-after-forged.png): the hair's volume normals and
// strand light, dark and soft, their own card normals kept (no volume normals: that close-up had none, since its head frame
// then failed on the per-eye meshes; turned to the volume they light up grey-brown). Under the faces merge they had been
// left flat, a mid-brown helmet)
const isMH = (m) => m?.userData?.metahuman === true;
const TEETH = /^(teeth|teethUp|teethLow)$/;
const isHairMat = (m) => HAIR.test(m?.name || '') || flagged(m);
const done = new WeakMap(), shaped = new WeakSet();

// (?polish=0: every body as its GLB has it, for a look at the difference; ?polish=r8: r8's finish only)
const MODE = typeof location === 'undefined' ? '' : (/[?&]polish=([a-z0-9]+)/.exec(location.search) || [])[1] || '';
const OFF = MODE === '0';

// a head of hair's strays: each card point's distance from the head's middle against the hair's own in its direction (24
// x 12 cells round the middle, the 80th percentile of the points there); a point more than 1.2 cm out past it (a card
// standing up off the cut, a horn) is brought back to 4 mm over it, along its own line from the middle. A ponytail's or a
// bun's points stand together in their cells and are their own percentile; a stray is a few. In the mesh's own units
// (a quantized mesh: its size against a head's 22 cm). Once per geometry
export function despike(o, { over = 0.018, keep = 0.004 } = {}) {
  const g = o.geometry; if (!g || g.userData.hwDespiked) return 0; g.userData.hwDespiked = true;
  const P = g.attributes.position; if (!P || P.count < 60) return 0;
  g.computeBoundingBox(); const bb = g.boundingBox, sz = new THREE.Vector3(); bb.getSize(sz); const u = Math.max(sz.x, sz.z) / 0.22 || 1;
  const c = new THREE.Vector3(); bb.getCenter(c); c.y -= sz.y * 0.25;
  const AZ = 24, EL = 12, n = P.count, cell = new Int32Array(n), R = new Float32Array(n), lists = Array.from({ length: AZ * EL }, () => []);
  for (let v = 0; v < n; v++) { const dx = P.getX(v) - c.x, dy = P.getY(v) - c.y, dz = P.getZ(v) - c.z, r = Math.hypot(dx, dy, dz); R[v] = r; if (r < 1e-6) { cell[v] = -1; continue; }
    const a = Math.floor(((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * AZ) % AZ, e = Math.min(EL - 1, Math.max(0, Math.floor(((Math.asin(Math.max(-1, Math.min(1, dy / r))) + Math.PI / 2) / Math.PI) * EL)));
    cell[v] = e * AZ + a; lists[cell[v]].push(r); }
  const lim = new Float32Array(AZ * EL).fill(Infinity);
  for (let k = 0; k < lists.length; k++) { const L = lists[k]; if (L.length < 12) continue; L.sort((p, q) => p - q); lim[k] = L[Math.floor(L.length * 0.8)]; }
  // (a cell with too few points of its own (a lone card standing out where there is little hair: Ocampo's horn) takes the
  // highest of its neighbours' limits)
  const lim0 = Float32Array.from(lim);
  for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) { const k = e * AZ + a; if (Number.isFinite(lim0[k]) || !lists[k].length) continue; let m = -Infinity;
    for (let de = -1; de <= 1; de++) for (let da = -1; da <= 1; da++) { const ee = e + de; if (ee < 0 || ee >= EL) continue; const v = lim0[ee * AZ + ((a + da + AZ) % AZ)]; if (Number.isFinite(v)) m = Math.max(m, v); }
    if (Number.isFinite(m)) lim[k] = m; }
  let moved = 0;
  for (let v = 0; v < n; v++) { const k = cell[v]; if (k < 0 || !Number.isFinite(lim[k]) || R[v] <= lim[k] + over * u) continue;
    const f = (lim[k] + keep * u) / R[v]; P.setXYZ(v, c.x + (P.getX(v) - c.x) * f, c.y + (P.getY(v) - c.y) * f, c.z + (P.getZ(v) - c.z) * f); moved++; }
  if (moved) { P.needsUpdate = true; g.computeBoundingSphere(); }
  return moved;
}
export function polishBody(inner, { msaa = typeof window === 'undefined' || window.NYC?.quality?.antialias !== false, hair = true, skin = true, eyes = true, cloth = true } = {}) {
  const out = { cards: 0, skin: 0, hair: 0, eyes: 0, cloth: 0, mended: 0, weave: 0 };
  // (a body whose GLB carries shoulder correctives (extras.psd on its skin): driven each frame by its arms, psd.js; any
  // other body is untouched)
  { let psd = 0; inner.traverse((o) => { if (o.isSkinnedMesh && o.geometry?.userData?.psd) psd++; }); if (psd) { installPSD(); out.psd = psd; } }
  if (OFF) return out;
  const r8 = MODE === 'r8';
  const head = r8 ? null : headFrame(inner);
  // (hwfix3, the owner's 14/15/32/33/41/46.webp: a card standing out of a forged head of hair (Ocampo's horn at the back
  // right, Price's white flecks at the back): every forged head's cards brought back into the hair before it is shaped)
  // (not over a head that has its own under-layer (hairUnder, Price's slicked cut): its cards are its outer layer, pulled
  // in they showed the cap under them)
  { let under = false; inner.traverse((o) => { if (o.isMesh && o.material?.name === 'hairUnder') under = true; });
    if (hair && !under) inner.traverse((o) => { if (o.isMesh && /^hair$/.test(o.material?.name || '') && !isMH(o.material) && !o.material.userData?.metahumanCards) { const k = despike(o); if (k) out.despiked = (out.despiked || 0) + k; } }); }
  if (head && hair) inner.traverse((o) => { if (o.isMesh && isHairMat(o.material) && !isMH(o.material) && !o.material.userData?.metahumanCards && shapeHair(o, head)) out.hair++; });
  if (head && cloth && !r8) { out.cloth = collarWeights(inner); out.mended = mendCoat(inner); }
  // (the skin's band on every primitive its material draws, and the line's two colours once a material)
  const lines = new Map();
  if (head && skin && !r8) {
    const by = new Map(); inner.traverse((o) => { if (o.isMesh && o.material?.name === 'skin' && !o.material.normalMap && o.material.map && !done.has(o.material)) (by.get(o.material) || by.set(o.material, []).get(o.material)).push(o); });
    // (a body forged since people2 has its scalp's line graded already (extras.scalpLine): its pores and light only)
    for (const [m, list] of by) lines.set(m, m.userData?.scalpLine === 'graded' ? (list.forEach((o) => skinBand(o, head)), null) : skinLine(list, head));
  }
  const one = (m, o) => {
    if (!m || m.userData?.polished) return m;
    if (done.has(m)) return done.get(m);
    let n = m;
    if (hair && (CARD.test(m.name || '') || flagged(m)) && (m.alphaTest > 0 || m.transparent)) {
      n = r8 || m.name === 'hairShell' ? r8Card(m, msaa) : isMH(m) ? softCard(m, msaa, false, false, true) : softCard(m, msaa, isHairMat(m) && !!o.geometry.attributes.tangent, !!o.geometry.userData.hairDepth); out.cards++;
    } else if (skin && m.name === 'skin' && !m.normalMap && m.map) {
      n = r8 ? r8Skin(m) : skinOf(m, lines.get(m) || null, !!head, ageOf(inner, m)); out.skin++;
    } else if (eyes && !r8 && m.name === 'eyes' && m.map && !m.userData?.polished) { // (C3.1: an eye loaded as physical (KHR_materials_specular: Det. Doug's) is wetted too)
      n = wetEyes(m); out.eyes++;
    } else if (cloth && !r8 && !noDetail() && fabricOf(m) && sizeOf(o.geometry) > 0.06) {
      n = weave(m, o, fabricOf(m)); out.weave = (out.weave || 0) + 1;
    } else if (eyes && !r8 && isEyeOcc(m)) {
      n = eyeShade(m); out.eyes++;
    } else if (eyes && !r8 && isTear(m)) {
      n = tearLine(m); out.eyes++;
    } else if (!r8 && charLook() && BODY.test(m.name || '') && !m.isNodeMaterial) {
      // (charlook: a hand-built body's own skin (its relief map kept: skinOf leaves it), its clear-coated eyes, its teeth
      // and its garments as the GLB has them, made node materials here so the rig reaches them: the skin on skin's light
      // (its wrap, and on the high tier its layers), the rest as they are)
      n = asNode(m, m.name === 'skin' ? SkinMaterial : null); out.rigged = (out.rigged || 0) + 1;
    }
    // (Hotel Week round 2, the critics: Jake's and Doug's black clothes crushed to flat silhouettes in every shot: a
    // garment's albedo given a soft floor, CLOTH_FLOOR (linear; about sRGB 45 for a black), its darks lifted on a toe
    // that leaves anything over twice the floor as painted, so a black shirt keeps its folds under the key and the rim)
    if (!r8 && m.map && (fabricOf(m) || GARMENT.test(m.name || '')) && !(CARD.test(m.name || '') || flagged(m))) { if (!n.isNodeMaterial) n = asNode(n); if (n.isNodeMaterial && !n.userData?.floor) liftDark(n); }
    // (the high quality lighting tier: skin and cloth layers, hqLayers above)
    if (hqOn()) n = n.name === 'skin' && n !== m ? hqLayers(n, 'skin') : n !== m && (n.userData?.fabric || (GARMENT.test(n.name || '') && n.sheen > 0)) ? hqLayers(n, 'cloth') : n;
    // (s2 round 1, the critics' 15 phone: a grey-silver strip across Jake's upper teeth. A MetaHuman head's teeth are
    // fairly glossy (roughness 0.45) and take the sky's reflection at full strength: on the low tier, with no contact
    // shadow inside the mouth, the upper row's front caught it as a silver band. Teeth as enamel under lips: rougher, the
    // reflection a third, never metal)
    if (!r8 && TEETH.test(m.name || '')) { if (n === m) n = m.clone(); n.roughness = Math.max(0.62, n.roughness ?? 0.62); n.metalness = 0; n.envMapIntensity = Math.min(0.33, n.envMapIntensity ?? 1); out.teeth = (out.teeth || 0) + 1; }
    if (n !== m) n.userData = { ...m.userData, ...n.userData, polished: true };
    // (charlook: a world's people lit by their own rig as well, charlight.js; the GLB's own materials left alone)
    if (n !== m) n = rigged(n);
    done.set(m, n);
    return n;
  };
  inner.traverse((o) => { if (o.isMesh && o.material) o.material = Array.isArray(o.material) ? o.material.map((m) => one(m, o)) : one(o.material, o); });
  return out;
}

/* ------------------------------------------------ the eyes' own layers -- */
// (a forged head since the pipeline's eyes pass declares them: extras.kind 'eyeOcclusion' and 'tearLine', its alpha in
// the points' colour) the eye's occlusion: the soft shadow the lids and the lashes cast on the eyeball, drawn as a
// shadow is, a darkening over what is under it (no light of its own, no specular: the GLB's black PBR film caught the
// sky and greyed the whites), its alpha the points' (0 at its edge, most at the lids), a little less than painted
const isEyeOcc = (m) => m?.userData?.kind === 'eyeOcclusion' || m?.name === 'eyeOcclusion';
const isTear = (m) => m?.userData?.kind === 'tearLine' || m?.name === 'tearLine';
export const EYE_LAYERS = { occ: 0.85, tear: { rough: 0.04, opacity: 0.9, coat: 1 } };
function eyeShade(m) {
  const n = new THREE.MeshBasicNodeMaterial();
  n.name = m.name; n.transparent = true; n.depthWrite = false; n.side = m.side ?? THREE.FrontSide; n.toneMapped = true;
  n.colorNode = vec3(0, 0, 0); n.opacityNode = (m.vertexColors ? vertexColor().a : float(1)).mul(materialColor.a).mul(EYE_LAYERS.occ);
  n.vertexColors = false; n.polygonOffset = true; n.polygonOffsetFactor = -1; n.polygonOffsetUnits = -1;
  n.userData = { ...m.userData };
  return n;
}
// the tear line: the thin wet edge where the lower lid meets the eye, a clear, glossy film (the key and the sky in it)
function tearLine(m) {
  const T = EYE_LAYERS.tear, n = new THREE.MeshPhysicalNodeMaterial();
  for (const k of ['name', 'color', 'side']) if (m[k] !== undefined) n[k] = m[k] && m[k].isColor ? m[k].clone() : m[k];
  n.transparent = true; n.depthWrite = false; n.metalness = 0; n.roughness = T.rough; n.clearcoat = T.coat; n.clearcoatRoughness = T.rough;
  n.opacityNode = (m.vertexColors ? vertexColor().a : float(1)).mul(materialColor.a).mul(T.opacity);
  n.polygonOffset = true; n.polygonOffsetFactor = -1; n.polygonOffsetUnits = -1;
  n.userData = { ...m.userData };
  return n;
}

// (charlook) a GLB's own material as a node material of the same kind, every property carried over (as three's renderer
// itself converts one: NodeMaterialLibrary.fromMaterial), so the rig can be added to its light
const BODY = /^(skin|eyes|teethUp|teethLow|teeth|tongue|lashes|brows|slides|boots|shoes|clothes|overshirt|shirt|top|bottom|bikini|dress|jacket|trousers|shorts|skirt)$/;
function asNode(m, Cls = null) {
  const C = Cls || (m.isMeshPhysicalMaterial ? THREE.MeshPhysicalNodeMaterial : m.isMeshStandardMaterial ? THREE.MeshStandardNodeMaterial : null);
  if (!C) return m;
  const n = new C();
  for (const k in m) { if (k === 'uuid' || k === 'id' || k === '_listeners') continue; try { n[k] = m[k]; } catch {} }
  if (Cls === SkinMaterial) { if (hqOn()) hqLayers(n, 'skin'); garmentSafe(n); }
  return n;
}

// (charlook) a skin material's skin-only layers kept off what is painted on it (skinMask): its wrap and its light
// through (SkinLighting) and its sheen
function garmentSafe(n) {
  n.userData = { ...n.userData, skinMask: true };
  if (n.sheen > 0 && n.sheenColor) { const sc = uniform(n.sheenColor.clone()); n.sheenNode = sc.mul(skinMask(materialColor.rgb)); }
  return n;
}

/* ------------------------------------------------------------- the rig -- */
// (charlook, a world's `look: 'cinematic'`: charlight.js) a finished material's lighting model given the people's rig after
// its sky light: the key at eye level, the fill and the rim (rigDirect). Its programs keyed apart from an unrigged one's
export function rigged(n) {
  if (!n?.isNodeMaterial || n.userData?.rig || !charLook()) return n;
  const base = n.setupLightingModel, key0 = n.customProgramCacheKey;
  // (r59: a groom's, a brow's or a lash's share of the rig apart, RIG.hairK)
  const hair = /hair|brow|lash|beard|stubble|groom|buzz|fade/i.test(n.name || '');
  n.setupLightingModel = function (builder) {
    const lm = base.call(this, builder); if (!lm) return lm;
    const ind = lm.indirect;
    lm.indirect = function (b) { ind.call(this, b); rigDirect(this, b, { hair }); };
    return lm;
  };
  n.customProgramCacheKey = function () { return (key0 ? key0.call(this) : '') + '|charrig'; };
  n.userData = { ...n.userData, rig: true };
  return n;
}

/* ------------------------------------------------------------ the head -- */
// the head's frame in the skin's bind space (the space every forged primitive is drawn in): the eyes' middle (from the
// eyes' own points), the front of the eyes, the middle of the skull behind them (the forge's own: core.mjs HC)
function headFrame(inner) {
  // (every eyes mesh: a MetaHuman head on a forged body (Hotel Week's Jake and Doug) draws each eye as a mesh of its own,
  // and one eye alone failed the two-eyes test below: no frame, so no collar weights on the body either)
  let skin = null; const eyes = [];
  inner.traverse((o) => { if (!o.isSkinnedMesh) return; const n = o.material?.name; if (n === 'skin' && !skin) skin = o; if (n === 'eyes' && o.geometry.index) eyes.push(o); });
  if (!skin || !eyes.length) return null;
  const p = new THREE.Vector3(); let n = 0, sx = 0, sy = 0, fz = -Infinity, lo = Infinity, hi = -Infinity;
  for (const e of eyes) {
    const P = e.geometry.attributes.position, ix = e.geometry.index.array, M = toSkin(e, skin); const seen = new Set();
    for (const v of ix) { if (seen.has(v)) continue; seen.add(v); p.fromBufferAttribute(P, v); if (M) p.applyMatrix4(M); sx += p.x; sy += p.y; fz = Math.max(fz, p.z); lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); n++; }
  }
  // (two eyes, 5-8 cm apart, in metres: anything else is not a MakeHuman-built head, and nothing here is guessed for it)
  if (n < 20 || !(hi - lo > 0.04 && hi - lo < 0.12)) return null;
  const X = sx / n, EY = sy / n, EZ = fz;
  return { skin, X, EY, EZ, HC: new THREE.Vector3(X, EY + 0.02, EZ - 0.09) };
}
// the matrix from a skinned mesh's geometry space to the skin's (identity on every forged body: null then)
function toSkin(mesh, skin) {
  if (mesh === skin || !mesh.bindMatrix || !skin.bindMatrixInverse) return null;
  const M = skin.bindMatrixInverse.clone().multiply(mesh.bindMatrix);
  return M.equals(new THREE.Matrix4()) ? null : M;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------ the hair -- */
// the hair's shape: each card's normal turned toward the volume of the hair (a sphere round the skull, a capsule down the
// back for a fall), so a head of hair is lit as one form with soft strands in it, not as a heap of tilted cards; its flow
// (the strands' direction: away from the crown, along the surface) as the tangent, for the strands' sheen
function shapeHair(mesh, head) {
  const g = mesh.geometry;
  if (shaped.has(g)) return !!g.attributes.tangent;
  shaped.add(g);
  const P = g.attributes.position, N0 = g.attributes.normal; if (!P || !N0 || !g.index) return false;
  const M = toSkin(mesh, head.skin), Mi = M ? M.clone().invert() : null, Mn = M ? new THREE.Matrix3().getNormalMatrix(M) : null, Mni = Mn ? Mn.clone().invert() : null;
  const N = new Float32Array(P.count * 3), T = new Float32Array(P.count * 4);
  for (let v = 0; v < P.count; v++) { N[v * 3] = N0.getX(v); N[v * 3 + 1] = N0.getY(v); N[v * 3 + 2] = N0.getZ(v); T[v * 4] = 1; T[v * 4 + 3] = 1; }
  const { HC } = head, crown = new THREE.Vector3(HC.x, HC.y + 0.1, HC.z - 0.02), axisB = new THREE.Vector3(HC.x, HC.y - 0.32, HC.z - 0.03);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3(), vol = new THREE.Vector3(), f = new THREE.Vector3(), AB = axisB.clone().sub(HC), ab2 = AB.lengthSq();
  // (a body forged since people2 has its hair's normals turned already (extras.hairNormals): the flow only)
  const seen = new Uint8Array(P.count), W = mesh.material?.userData?.hairNormals === 'volume' ? 0 : POLISH.hair.volume;
  for (const v of g.index.array) {
    if (seen[v]) continue; seen[v] = 1;
    p.fromBufferAttribute(P, v); if (M) p.applyMatrix4(M);
    n.set(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); if (Mn) n.applyMatrix3(Mn); n.normalize();
    // (the volume: above the skull's middle a sphere, flattened a little side to side; below it a capsule down the back)
    const t = Math.min(1, Math.max(0, c.copy(p).sub(HC).dot(AB) / ab2));
    c.copy(HC).addScaledVector(AB, t); vol.copy(p).sub(c); vol.x *= 1.15; if (vol.lengthSq() < 1e-8) vol.set(0, 1, 0); vol.normalize();
    // (a card seen from its back faces in: its normal on the outward side first)
    if (n.dot(vol) < 0) n.negate();
    if (W > 0) n.lerp(vol, W).normalize();
    // (the flow: away from the crown along the surface; at the crown itself, back)
    f.copy(p).sub(crown); f.addScaledVector(n, -f.dot(n)); if (f.lengthSq() < 1e-8) f.set(0, 0, -1).addScaledVector(n, -n.z); f.normalize();
    if (Mni) { n.applyMatrix3(Mni).normalize(); f.transformDirection(Mi); }
    N[v * 3] = n.x; N[v * 3 + 1] = n.y; N[v * 3 + 2] = n.z; T[v * 4] = f.x; T[v * 4 + 1] = f.y; T[v * 4 + 2] = f.z;
  }
  // (mandi-hair: a flagged head of hair's depth under its outer layer in the tangent's w, where the strands' light reads
  // it: these cards have no normal map, so nothing reads w as the bitangent's sign, and a skinned card with vertex colours
  // already binds 7 of the 8 vertex buffers WebGPU guarantees: an attribute of its own would take the last one)
  if (flagged(mesh.material)) { const D = hairDepth(P, g.index.array, M, HC, AB, ab2); for (let v = 0; v < P.count; v++) T[v * 4 + 3] = D[v]; g.userData.hairDepth = true; }
  // (the hair's own copies: the pack's primitives share one list of points)
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('tangent', new THREE.BufferAttribute(T, 4));
  return true;
}

// (mandi-hair) how deep each point of a flagged head of hair lies under its outer layer: the volume's radius at the
// point against the outermost point's in its direction (bins of the direction round the hair's axis, 24 round by 12 up,
// each the widest of itself and its neighbours), 0 on top and 1 a few centimetres in; the under layers are lit less
// (cards.depth), so a head of hair reads as layers with shade between them, not one flat wall of strips. Once a geometry.
function hairDepth(P, index, M, HC, AB, ab2) {
  const n = P.count, R = new Float32Array(n), B = new Int16Array(n).fill(-1), A = 24, U = 12, top = new Float32Array(A * U);
  const p = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  for (const v of index) {
    if (B[v] >= 0) continue;
    p.fromBufferAttribute(P, v); if (M) p.applyMatrix4(M);
    const t = Math.min(1, Math.max(0, c.copy(p).sub(HC).dot(AB) / ab2)); c.copy(HC).addScaledVector(AB, t);
    d.copy(p).sub(c); const r = d.length(); if (r < 1e-6) { B[v] = 0; continue; }
    const az = Math.floor((Math.atan2(d.x, d.z) / (2 * Math.PI) + 0.5) * A) % A, up = Math.min(U - 1, Math.floor((d.y / r * 0.5 + 0.5) * U));
    B[v] = up * A + az; R[v] = r; top[B[v]] = Math.max(top[B[v]], r);
  }
  const wide = new Float32Array(A * U);
  for (let u = 0; u < U; u++) for (let a = 0; a < A; a++) {
    let w = 0; for (let du = -1; du <= 1; du++) for (let da = -1; da <= 1; da++) { const uu = u + du; if (uu < 0 || uu >= U) continue; w = Math.max(w, top[uu * A + (a + da + A) % A]); }
    wide[u * A + a] = w;
  }
  const D = new Float32Array(n), S = POLISH.hair.cards.deep;
  for (let v = 0; v < n; v++) if (B[v] >= 0) D[v] = Math.min(1, Math.max(0, (wide[B[v]] - R[v]) / S));
  return D;
}

// hair, brows, lashes and beard: soft cut edges (alpha to coverage on the texture's own alpha, eased round the GLB's cut,
// under the MSAA; the low tier keeps the alpha test), their relief and sheen calmed; the hair lit as strands (hairShaded)
function softCard(m, msaa, strands, deep = false, mh = false) {
  const H = POLISH.hair, isHair = isHairMat(m) && !mh;
  const n = strands ? new HairMaterial() : new THREE.MeshPhysicalNodeMaterial();
  for (const k of ['name', 'color', 'map', 'roughness', 'roughnessMap', 'metalness', 'metalnessMap', 'side', 'vertexColors', 'specularIntensity', 'specularColor', 'envMapIntensity'])
    if (m[k] !== undefined && k in n) n[k] = m[k] && m[k].isColor ? m[k].clone() : m[k];
  n.metalness = 0;
  // (people6: the forge's marks kept (extras: a brow of single hairs, browStrands, which face.js moves with the skin))
  n.userData = { ...m.userData };
  const cut = m.alphaTest > 0 ? m.alphaTest : H.cut;
  if (!m.map) { n.alphaTest = cut; return n; }
  // (mandi-hair: a flagged card's texture with its colour bled into the cut-away texels, see bleedMap)
  // (a MetaHuman groom's cards (mh) as flagged ones here: their strands' coverage kept down the mips, or the back of the head
  // goes bald past a few metres (the night window), and their cut hashed on a tier without MSAA)
  const strandCards = flagged(m) || mh;
  const map = strandCards ? bleedMap(m.map) : m.map; n.map = map;
  const tex = texture(map), tint = uniform(m.color ? m.color.clone() : new THREE.Color(1, 1, 1));
  // (the colour: the source's broad mottle (its own painted light and shade, the foil's crumple: patches a few
  // centimetres across) taken down, the single strands over it kept a little crisper)
  // (people7: a light head of hair (the forge's hairTone 'light': grey, silver, blond) calmer: more of its mottle taken
  // down, its strands softer against each other, less sheen: the grandmother's silver read as crumpled foil)
  const light = isHair && (m.userData?.hairTone === 'light' || lightHair(m)), L7 = POLISH.hair.light;
  let rgb = tex.rgb;
  const a = tex.a;
  if (isHair && H.mottle > 0) { const m2 = texture(map).level(2).rgb, m5 = texture(map).level(5).rgb; rgb = m5.add(m2.sub(m5).mul(1 - (light ? L7.mottle : H.mottle))).add(tex.rgb.sub(m2).mul(1 + (light ? L7.crisp : H.crisp))).max(0); }
  rgb = rgb.mul(tint);
  // (mandi-hair: flagged cards' coverage kept down the mips and thinned on a card seen edge on, see POLISH.hair.cards)
  const cov = strandCards ? cardCoverage(map, a, mh) : a;
  if (msaa) {
    n.alphaToCoverage = true; n.alphaTest = 0;
    // (the coverage eased over the texture's own alpha round the GLB's cut, so a strand's end fades over a few samples)
    n.colorNode = vec4(rgb, float(1));
    // (people5 r3: a beard's coverage eased over +-0.07, not +-0.2: its mipped strand cards' faint texels (0.25-0.45)
    // came out a dithered translucent ghost round the beard's edge, the old boss's halo)
    const sw = m.name === 'beard' ? Math.min(H.soft, 0.07) : H.soft;
    n.opacityNode = smoothstep(float(cut - sw), float(cut + sw), cov);
    n.maskNode = cov.greaterThan(Math.max(0.02, cut - sw));
  } else if (strandCards) { n.colorNode = vec4(rgb, cov); n.alphaHash = true; n.alphaTest = 0; }
  else { n.colorNode = vec4(rgb, a); n.alphaTest = cut; }
  // (its shadow cut as before)
  n.maskShadowNode = a.greaterThan(cut);
  if (flagged(m) && strands && deep) {
    const C = H.cards; n.cards = C;
    // (the under layers' light: the depth under the outer layer (shapeHair: the tangent's w), the sky's light as well as
    // the lamps')
    // (C5.4, the owner's note 29: Jenna's blonde cards' under layers took down to 70 % and read as brown chunks round her neck:
    // a GLB's own strand cards (Mandi's, extras.hair) to 86 % only)
    n.underNode = attribute('tangent', 'vec4').w.mul(m.userData?.hair === true ? (C.depthLight ?? C.depth) : C.depth).oneMinus();
    n.aoNode = n.underNode;
    // (a shadow on hair is not black: some of the light goes through)
    n.receivedShadowNode = (s) => s.mul(C.shadow).add(1 - C.shadow);
  }
  if (isHair) { n.roughness = Math.max(m.roughness ?? 0.6, H.rough); n.specularIntensity = (m.specularIntensity ?? 1) * H.spec * (light ? L7.spec : 1); }
  else if (m.specularIntensity != null && !mh) n.specularIntensity = m.specularIntensity * 0.7;
  if (strands) {
    n.side = THREE.DoubleSide; n.normalNode = normalViewGeometry;
    // (the strands in the sheen: a strand lighter than the hair round it catches more of it)
    const lum = (c) => dot(c, vec3(0.2126, 0.7152, 0.0722));
    n.strandNode = lum(tex.rgb).add(0.004).div(lum(texture(map).level(4).rgb).add(0.004)).clamp(0.3, 2).sub(1).mul(light ? L7.strand : H.strand).add(1).max(0);
    if (light) n.kkScale = L7.kk;
    // (the GLB's own specular, when its maker set one (KHR_materials_specular: Hotel Week's cast crew took Jake's hair down
    // to 0.3, its 'glossy cap'): the strands' sheen scaled with it, so the finish here follows the body's material
    // instead of drawing its own sheen over it; a GLB without one (1) as before)
    if (isHair && m.specularIntensity != null && m.specularIntensity < 0.999) n.kkScale = (n.kkScale ?? 1) * Math.max(0.15, m.specularIntensity);
  }
  else if (m.normalMap) { n.normalMap = m.normalMap; n.normalScale = m.normalScale.clone().multiplyScalar(0.35); }
  return n;
}

// (C5.4, the owner's note 30, 'Hoang's foil hair': a grey or silver head of hair whose GLB does not say so (no hairTone
// 'light' in its extras: the noodle-counter's Mr. Hoang) got the dark hair's strong white sheen bands and crisp mottle, and
// read as crumpled foil. A grey head of hair is light when its own map says so (bright and unsaturated): the mean of its covered texels, read once off
// a tiny copy, brighter than LIGHT_HAIR. ?lighthair=0 asks the GLB only, as before)
const LIGHT_HAIR = 0.28, _light = new WeakMap();
function lightHair(m) {
  const t = m.map, img = t?.image; if (!img || /[?&]lighthair=0\b/.test(globalThis.location?.search || '')) return false;
  if (_light.has(t)) return _light.get(t);
  let v = false;
  try { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let s = 0, w = 0;
    let sat = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < 0.4) continue; s += a * (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); sat += a * (mx ? (mx - mn) / mx : 0); w += a; }
    const k = m.color ? (0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b) : 1;
    // (grey and silver only: a blonde (saturated, the cast's approved colour) keeps its own finish)
    const cs = m.color ? (Math.max(m.color.r, m.color.g, m.color.b) - Math.min(m.color.r, m.color.g, m.color.b)) / Math.max(1e-3, Math.max(m.color.r, m.color.g, m.color.b)) : 0, L = (s / w) * k;
    v = w > 4 && L > LIGHT_HAIR && L < 0.75 && sat / w < 0.15 && cs < 0.15; } catch { v = false; }
  _light.set(t, v); return v;
}
// (mandi-hair) a strand card's texture as its mips need it: the texels cut away (alpha ~0) given the strands' own mean
// colour. A card pack paints them anything (Mandi's: a dark grey at 51 against strands at 203), and the mips and the
// bilinear filter average them into the strands: a dark rim on every strand up close and, down the mips, the whole head
// of hair darker and dirtier with distance. Once a texture, at load (a pass over its texels; the original is not drawn).
const bled = new WeakMap();
function bleedMap(map) {
  if (bled.has(map)) return bled.get(map);
  let out = map;
  try {
    const img = map.image, w = img?.width, h = img?.height;
    if (w && h && typeof OffscreenCanvas !== 'undefined') {
      const cx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0);
      const px = cx.getImageData(0, 0, w, h).data, sum = [0, 0, 0]; let k = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { sum[0] += px[i]; sum[1] += px[i + 1]; sum[2] += px[i + 2]; k++; }
      if (k > 64) {
        const c = sum.map((v) => Math.round(v / k));
        for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 8) { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
        const t = new THREE.DataTexture(new Uint8Array(px.buffer), w, h, THREE.RGBAFormat);
        for (const key of ['colorSpace', 'wrapS', 'wrapT', 'magFilter', 'anisotropy', 'channel', 'name']) t[key] = map[key];
        Object.assign(t, { flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, needsUpdate: true });
        out = t;
      }
    }
  } catch (e) { console.warn('polish: hair texture kept as it is', e); }
  bled.set(map, out);
  return out;
}

// (mandi-hair) a flagged card's coverage: its alpha kept as the texture shrinks (the mip the lens reads, from the uv's
// own derivatives over the texture's size: x 1 + mip * cards.mip, so the thin strands' alpha, averaged away down the
// mips, still covers the hair at full-body distance), then thinned on a card seen edge on (its own flat face's |n.v|:
// the strip's sliver in a profile goes to strands, not a slab's hard edge). A few instructions a pixel, no texture reads.
// (s2q2: a MetaHuman groom's cards (mh) thinned less seen edge on, to 70 % at the least: the cards under the back of
// Jake's head curl in toward the nape, so from behind (Night Two's window, his head bowed) they were seen edge on and
// thinned to 30 %, the hashed cut left almost none of them, and the back of his head read as a small curly cap over bare
// skin while his front read as straight, full hair)
function cardCoverage(map, a, mh = false) {
  const C = POLISH.hair.cards, img = map.image || {}, size = vec2(img.width || 1024, img.height || 1024), edgeMin = mh ? Math.max(C.edgeMin, 0.7) : C.edgeMin;
  const st = uv(map.channel || 0).mul(size), dx = dFdx(st), dy = dFdy(st);
  const mip = max(dot(dx, dx), dot(dy, dy)).max(1e-8).log2().mul(0.5).max(0);
  const edge = smoothstep(C.edge[0], C.edge[1], abs(dot(normalFlat, positionViewDirection))).mul(1 - edgeMin).add(edgeMin);
  return a.mul(mip.mul(C.mip).add(1)).mul(edge);
}

// the hair's light: its diffuse wrapped soft round the volume (hair scatters), its sheen two Kajiya-Kay bands along the
// flow (Marschner's R and TRT, cheaply: a narrow white one shifted toward the root, a broad one in the hair's colour
// toward the tip); the sky's reflection through the physical model's own (its specular turned down)
class HairLighting extends THREE.PhysicalLightingModel {
  direct({ lightDirection: L, lightColor, reflectedLight }, builder) {
    // (mandi-hair: a flagged head of hair (cards, softCard) its own bands and wrap, its under layers' light taken down,
    // and its flow the same on a card's two faces: the tangent is not turned with the back face (its normal isn't either))
    const C = builder.material.cards, H = C || POLISH.hair, [p1, s1, p2, s2, sh] = H.kk, N = normalView, V = positionViewDirection, st = builder.material.strandNode || float(1);
    const under = (x) => C ? x.mul(builder.material.underNode) : x;
    const ndl = N.dot(L), wrap = ndl.add(H.wrap).div(1 + H.wrap).max(0);
    reflectedLight.directDiffuse.addAssign(under(wrap).mul(lightColor).mul(BRDF_Lambert({ diffuseColor: diffuseContribution })));
    const Hv = L.add(V).normalize(), Tn = C ? normalize(tangentView).mul(faceDirection) : normalize(tangentView);
    const band = (T, p) => { const th = T.dot(Hv); return th.mul(th).oneMinus().max(0.0001).sqrt().pow(p); };
    const t1 = normalize(Tn.add(N.mul(sh))), t2 = normalize(Tn.sub(N.mul(sh * 1.5)));
    // (no sheen on the side away from the light, nor from a light behind (a rim's light through the hair is not a sheen
    // over its top: it greyed a dark head in a set's close shot); none where the strands face away from the eye)
    const lit = smoothstep(0.0, 0.45, ndl).mul(smoothstep(-0.2, 0.25, N.dot(V))).mul(smoothstep(-0.6, 0.0, L.dot(V)));
    // (a flagged head of hair's narrow band a little in the hair's own colour (cards.tint): on dark roots a white one read
    // as grey foil)
    const spec = (C ? mix(vec3(1), diffuseContribution.mul(2.5).min(1), C.tint).mul(band(t1, p1).mul(s1)) : vec3(band(t1, p1).mul(s1))).add(band(t2, p2).mul(s2).mul(diffuseContribution.mul(2.2).min(1))).mul(builder.material.kkScale ?? 1);
    reflectedLight.directSpecular.addAssign(under(spec.mul(lit).mul(st)).mul(lightColor));
  }
}
class HairMaterial extends THREE.MeshPhysicalNodeMaterial {
  static get type() { return 'HairMaterial'; }
  constructor(p) { super(p); this.strandNode = null; this.kkScale = 1; this.cards = null; this.underNode = null; }
  setupLightingModel() { return new HairLighting(); }
}

/* ------------------------------------------------------------ the skin -- */
// the skin's band per point: x, where the scalp's line may be drawn again (the head above the cheekbones, never the face
// in front of the ears under the brows' top: eyes, brows, nose, mouth, a beard); y, the T-zone (the forehead's middle and
// the nose: a little glossier). Every primitive the skin's material draws gets it (cached on its geometry); the two
// colours the line runs between are read off the texture itself, at the body's own points: the bare skin between the
// brows and the scalp's paint at the crown.
function skinBand(mesh, head) {
  const g = mesh.geometry;
  if (g.userData.p2band) return g.userData.p2band;
  const P = g.attributes.position, out = { scalp: [], bare: [], tris: g.index ? g.index.count / 3 : 0 };
  g.userData.p2band = out;
  const A = new Float32Array(P.count * 3);
  if (g.index) {
    const M = toSkin(mesh, head.skin), p = new THREE.Vector3(), { X, EY, EZ } = head;
    const seen = new Uint8Array(P.count);
    for (const v of g.index.array) {
      if (seen[v]) continue; seen[v] = 1;
      p.fromBufferAttribute(P, v); if (M) p.applyMatrix4(M);
      const dx = p.x - X, dy = p.y - EY, dz = p.z - EZ, ax = Math.abs(dx);
      // (where to read the two colours: the top of the scalp either side of the parting, inside its patch of the texture
      // (the crown itself lies on the patch's edge); bare skin between the brows, down the nose's bridge, high on the cheeks)
      if (dy > 0.085 && ax > 0.018 && ax < 0.05 && dz > -0.15 && dz < -0.05) out.scalp.push(v);
      if ((ax < 0.006 && dy > -0.012 && dy < 0.014 && dz > -0.012) || (ax > 0.03 && ax < 0.04 && dy > -0.032 && dy < -0.02 && dz > -0.03)) out.bare.push(v);
      if (dy < -0.12 || Math.hypot(dx, dy - 0.02, dz + 0.09) > 0.17) continue;
      // (the ear's box (MakeHuman's ear: 7.5-8.6 cm out, 9-14 cm behind the eyes' front, from 6 cm under them to 2 cm
      // over): its folds are dark, not hair)
      const above = sm(-0.055, -0.03, dy), front = sm(-0.042, -0.028, dz) * (1 - sm(0.036, 0.05, dy));
      const ear = sm(0.05, 0.06, ax) * sm(-0.15, -0.14, dz) * (1 - sm(-0.088, -0.078, dz)) * sm(-0.07, -0.06, dy) * (1 - sm(0.018, 0.03, dy));
      A[v * 3] = above * (1 - front) * (1 - ear);
      A[v * 3 + 1] = (1 - sm(0.022, 0.045, ax)) * sm(-0.06, -0.035, dy) * (1 - sm(0.075, 0.1, dy)) * sm(-0.03, -0.012, dz);
      // (the flush: the cheeks under the eyes, the nose's tip and wings, the ears)
      const cheek = (1 - sm(0.012, 0.03, Math.hypot(ax - 0.038, dy + 0.035))) * sm(-0.05, -0.025, dz);
      const nose = (1 - sm(0.006, 0.02, Math.hypot(ax, dy + 0.045))) * sm(-0.004, 0.006, dz);
      A[v * 3 + 2] = Math.min(1, cheek + nose + ear * 0.8);
    }
  }
  g.setAttribute('p2skin', new THREE.BufferAttribute(A, 3));
  return out;
}
function skinLine(meshes, head) {
  const bands = meshes.map((o) => [o, skinBand(o, head)]).sort((a, b) => b[1].tris - a[1].tris);
  const [o, b] = bands[0] || []; const U = o?.geometry.attributes.uv;
  if (!o || !U || b.scalp.length < 4 || b.bare.length < 3) return null;
  // (each colour the median of its points', channel by channel: a seam or a stray brow hair among them doesn't move it)
  const uvs = (L) => L.map((v) => [U.getX(v), U.getY(v)]);
  const sc = sampleRefs(o.material.map, uvs(b.scalp)), bc = sampleRefs(o.material.map, uvs(b.bare)); if (!sc || !bc) return null;
  const med = (L) => [0, 1, 2].map((c) => { const a = L.map((x) => x[c]).sort((x, y) => x - y); return a[a.length >> 1]; });
  const hair = med(sc), skinC = med(bc), d = Math.hypot(hair[0] - skinC[0], hair[1] - skinC[1], hair[2] - skinC[2]);
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  // (the scalp's paint must differ from the skin plainly: a bald crown, or a head of hair the colour of its skin, keeps
  // its line as forged)
  if (d < 0.08 || Math.abs(lum(hair) - lum(skinC)) < 0.035) return null;
  return { hair, skin: skinC };
}
// each UV's colour (linear, its pixel with the map drawn at 256 px: 8 x 8 texels averaged) from the map's image, or null where the image
// can't be read
let refCanvas = null;
function sampleRefs(map, uvs) {
  const img = map && map.image; if (!img || !(img.width > 0)) return null;
  try {
    const S = 256;
    refCanvas = refCanvas || (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S }));
    const cx = refCanvas.getContext('2d', { willReadFrequently: true }); cx.clearRect(0, 0, S, S); cx.drawImage(img, 0, 0, S, S);
    const D = cx.getImageData(0, 0, S, S).data, lin = (c) => Math.pow(c / 255, 2.2);
    // (the image as the GLB has it: v down, unflipped; a flipped texture reads its row from the bottom)
    return uvs.map(([u, v]) => { const x = Math.min(S - 1, Math.max(0, Math.floor(u * S))), y = Math.min(S - 1, Math.max(0, Math.floor((map.flipY ? 1 - v : v) * S))), k = (y * S + x) * 4; return [lin(D[k]), lin(D[k + 1]), lin(D[k + 2])]; });
  } catch { return null; }
}

// the pores: a small tiling relief made once (256 px, a jittered grid of dimples ~2 mm apart on the face, fine grain over
// it); RGB its normal, A its cavity (where the pores are, for the roughness)
let poreTex = null;
function pores() {
  if (poreTex) return poreTex;
  const S = 256, H = new Float32Array(S * S), cell = 8;
  let s = 1234567; const R = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  // (dimples: one per cell, jittered, 0.9-1.9 px across, of their own depth)
  for (let gy = 0; gy < S / cell; gy++) for (let gx = 0; gx < S / cell; gx++) {
    const cx = (gx + 0.15 + 0.7 * R()) * cell, cy = (gy + 0.15 + 0.7 * R()) * cell, r = 0.9 + R(), dep = 0.5 + 0.5 * R();
    for (let y = Math.floor(cy - 4); y <= cy + 4; y++) for (let x = Math.floor(cx - 4); x <= cx + 4; x++) {
      const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); if (d2 > 9) continue;
      H[((y + S) % S) * S + ((x + S) % S)] -= dep * Math.exp(-d2);
    }
  }
  // (fine grain: value noise at 3 px and 11 px, wrapped)
  const vn = (per) => { const n = S / per, L = new Float32Array(n * n); for (let i = 0; i < n * n; i++) L[i] = R();
    return (x, y) => { const fx = x / per, fy = y / per, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, at = (i, j) => L[((j % n + n) % n) * n + ((i % n + n) % n)];
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy; }; };
  const n1 = vn(4), n2 = vn(16);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] += 0.35 * (n1(x, y) - 0.5) + 0.25 * (n2(x, y) - 0.5);
  const D = new Uint8Array(S * S * 4), at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
  let lo = Infinity, hi = -Infinity; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 1.6, dy = (at(x, y + 1) - at(x, y - 1)) * 1.6, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    D[i] = Math.round((-dx / l * 0.5 + 0.5) * 255); D[i + 1] = Math.round((dy / l * 0.5 + 0.5) * 255); D[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255);
    D[i + 3] = Math.round(255 * (1 - (at(x, y) - lo) / (hi - lo)));
  }
  poreTex = new THREE.DataTexture(D, S, S, THREE.RGBAFormat);
  Object.assign(poreTex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, colorSpace: THREE.NoColorSpace, name: 'p2-pores' });
  poreTex.needsUpdate = true;
  return poreTex;
}

// skin's light: the physical model's, its diffuse wrapped a little past the shadow's edge, more in red than in blue
// (light scattered under the skin comes out redder and further on), and as much taken off the lit side as the wrap
// adds at the edge (energy-conserving wrap: (n.l + w) / (1 + w)^2), so the face is no brighter, only softer
// (charlook) how much of a skin texel is skin: a garment painted on the skin (Mandi's leopard bikini and its pink trim,
// a forged swimsuit) keeps its own colour and light, not skin's red scatter, its sheen or its grade. Skin's albedo is warm
// and ordered red > green >= blue, neither near black nor near white; a print's black and white spots, a pink or a blue
// fail one of those. 1 skin, 0 not
export function skinMask(c) {
  const r = c.r.max(0.0005), Y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  const warm = smoothstep(0.12, 0.28, c.r.sub(c.b).div(r)), order = smoothstep(-0.1, 0.02, c.g.sub(c.b).div(r)).mul(smoothstep(-0.04, 0.04, c.r.sub(c.g).div(r)));
  return warm.mul(order).mul(smoothstep(0.008, 0.025, Y)).mul(smoothstep(0.8, 0.95, Y).oneMinus());
}
class SkinLighting extends THREE.PhysicalLightingModel {
  direct(input, builder) {
    super.direct(input, builder);
    const { lightDirection: L, lightColor, reflectedLight } = input, w = vec3(...POLISH.skin.wrap);
    const mk = builder.material.userData?.skinMask ? skinMask(diffuseContribution) : float(1);
    const ndl = normalView.dot(L), wrapped = vec3(ndl).add(w).div(w.add(1).mul(w.add(1))).max(0), extra = wrapped.sub(ndl.max(0)).mul(mk);
    reflectedLight.directDiffuse.addAssign(extra.mul(lightColor).mul(BRDF_Lambert({ diffuseColor: diffuseContribution })));
    // (Mog City, the high quality lighting tier only, material.userData.hqSSS: light through thin skin seen against it,
    // the ears and the nose's edge lit red with the sun behind them. The translucency term of three.js's
    // MeshSSSNodeMaterial (SSSLightingModel, MIT), its thickness a constant: no thickness map on a forged body)
    if (this.sss) {
      const T = HQ_SKIN.sss, h = L.add(normalView.mul(T.distortion));
      const d = positionViewDirection.dot(h.negate()).clamp(0, 1).pow(T.power).mul(T.scale);
      reflectedLight.directDiffuse.addAssign(d.mul(mk).mul(lightColor).mul(diffuseContribution).mul(vec3(...T.color)));
    }
  }
}
// (Mog City) the high quality lighting tier's skin and cloth layers (js/sky-occlusion.js window.NYC.HQL): the skin's
// specular IOR 1.4 (F0 ~0.028) and a slight sheen kept, the light through it (sss); the cloth's sheen lobe (fibres
// catching the light at grazing angles), its colour from the fabric's own
const HQ_SKIN = { ior: 1.4, sss: { distortion: 0.25, power: 3, scale: 0.5, color: [1.0, 0.32, 0.22] } };
const HQ_CLOTH = { sheen: 1, sheenRoughness: 0.6, tint: 0.6 };
const hqOn = () => !!(typeof window !== 'undefined' && window.NYC?.HQL?.on?.());
class SkinMaterial extends THREE.MeshPhysicalNodeMaterial {
  static get type() { return 'SkinMaterial'; }
  setupLightingModel() {
    const l = new SkinLighting(this.useClearcoat, this.useSheen, this.useIridescence, this.useAnisotropy, this.useTransmission, this.useDispersion);
    l.sss = !!this.userData?.hqSSS;
    return l;
  }
}
// on the high tier: a finished skin or cloth material given its layers (in place: before its first draw)
function hqLayers(n, kind) {
  if (!hqOn() || !n || !n.isMeshPhysicalNodeMaterial) return n;
  if (kind === 'skin') {
    n.ior = HQ_SKIN.ior;
    if (!(n.sheen > 0)) { n.sheen = 1; n.sheenColor = new THREE.Color(0.06, 0.035, 0.025); n.sheenRoughness = 0.75; }
    if (n instanceof SkinMaterial) n.userData = { ...n.userData, hqSSS: true };
  } else if (kind === 'cloth' && !(n.sheen > 0)) {
    n.sheen = HQ_CLOTH.sheen;
    n.sheenColor = (n.color ? n.color.clone() : new THREE.Color(1, 1, 1)).multiplyScalar(HQ_CLOTH.tint).addScalar(0.08);
    n.sheenRoughness = HQ_CLOTH.sheenRoughness;
    // (s2 round 1: the sheen's tint from the cloth's own colour, texture and all (materialColor), not the material's
    // `color`: on a textured garment that is white, so every black tee and jacket got a 0.68-grey sheen at grazing angles
    // on this tier (Jake's tee read mid-grey on foot, Det. Doug's jacket slate). The 0.08 lift only on a light cloth: a
    // dark one's sheen stays as dark as it is)
    const c = materialColor.rgb, lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    n.sheenNode = c.mul(HQ_CLOTH.tint).add(vec3(0.08).mul(smoothstep(0.06, 0.3, lum)));
  } else if (kind === 'cloth' && n.sheen > 0 && n.sheenColor && !n.sheenNode) {
    // (hwsr characters, BRIEF 1 Dec 00:25: a garment that came with a sheen of its own (the GLB's KHR_materials_sheen, a
    // MetaHuman tee's) kept its flat sheen colour, a light grey or warm one, so Jake's black tee read grey-brown under the
    // kitchen's warm key. Its sheen tinted from the cloth's own colour, texture and all, as above, at no more than its
    // own strength: a black garment's sheen stays black)
    const c = materialColor.rgb, lum = dot(c, vec3(0.2126, 0.7152, 0.0722)), own = Math.min(HQ_CLOTH.tint, Math.max(n.sheenColor.r, n.sheenColor.g, n.sheenColor.b));
    n.sheenNode = c.mul(own).add(vec3(0.06).mul(smoothstep(0.06, 0.3, lum)));
  }
  n.userData = { ...n.userData, hqLayers: kind };
  return n;
}

const SKIN_KEYS = ['name', 'color', 'map', 'roughness', 'roughnessMap', 'metalness', 'metalnessMap', 'emissive', 'emissiveMap', 'emissiveIntensity', 'aoMap', 'aoMapIntensity',
  'alphaMap', 'alphaTest', 'transparent', 'opacity', 'side', 'envMapIntensity', 'vertexColors', 'depthWrite', 'depthTest', 'specularIntensity', 'specularColor'];
function skinOf(m, line, banded, age = 0.35) {
  const S = POLISH.skin, n = new SkinMaterial();
  for (const k of SKIN_KEYS) if (m[k] !== undefined && k in n) n[k] = m[k] && m[k].isColor ? m[k].clone() : m[k];
  n.metalness = 0; n.sheen = 1; n.sheenColor = new THREE.Color(...S.sheen); n.sheenRoughness = S.sheenRough;
  n.specularIntensity = S.spec;
  const band = banded ? attribute('p2skin', 'vec3') : vec3(0, 0, 0), P = pores(), pt = texture(P, uv().mul(S.pores.repeat));
  // (a second, finer and turned, so the pores' grid never shows)
  const pt2 = texture(P, vec2(uv().x.mul(0.8).add(uv().y.mul(0.6)), uv().y.mul(0.8).sub(uv().x.mul(0.6))).mul(S.pores.repeat2));
  // (the colour: the scalp's line drawn again in its band, then r8's daylight grade)
  let c = materialColor.rgb;
  if (line) {
    const L = S.line, map = m.map, r = L.reach / 2048, lod = float(L.lod), at = (dx, dy) => texture(map, uv().add(vec2(dx, dy))).level(lod).rgb;
    const tint = uniform(m.color ? m.color.clone() : new THREE.Color(1, 1, 1));
    const hairC = uniform(new THREE.Vector3(...line.hair)), skinC = uniform(new THREE.Vector3(...line.skin)), axis = hairC.sub(skinC);
    const cov = (x) => dot(x.sub(skinC), axis).div(dot(axis, axis)).clamp(0, 1);
    const c0 = c;
    // (only in the band: the rest of the skin never takes the blur's eight samples)
    c = Fn(() => {
      const out = c0.toVar();
      If(band.x.greaterThan(0.002), () => {
        const blur = at(r, 0).add(at(-r, 0)).add(at(0, r)).add(at(0, -r)).add(at(r * 0.7, r * 0.7)).add(at(-r * 0.7, -r * 0.7)).add(at(r * 0.7, -r * 0.7)).add(at(-r * 0.7, r * 0.7)).mul(0.125).mul(tint);
        const tb = cov(blur), ts = cov(c0);
        // (the band: where the blurred paint is neither bare skin nor the scalp's full paint; there the line is the
        // blurred coverage, eased into a soft edge at the body of the paint (the teeth fall short of it), with a little of
        // the sharp texture's own strands kept)
        const k = band.x.mul(smoothstep(L.lo, L.lo + 0.12, tb)).mul(smoothstep(L.hi - 0.05, L.hi + 0.08, tb).oneMinus());
        const t = smoothstep(L.edge[0], L.edge[1], mix(tb, ts, L.keep));
        const drawn = mix(skinC.mul(blur.add(0.02).div(mix(skinC, hairC, tb).add(0.02)).clamp(0.75, 1.3)), hairC, t);
        out.assign(mix(c0, drawn, k));
      });
      return out;
    })();
  }
  const c0grade = c;
  // (the flush and the blotch: a large, soft variation read off the pores' own relief far down its mips)
  const blot = texture(P, uv().mul(2.3)).level(5).a.sub(0.5).mul(S.blotch * 2).add(1);
  c = c.mul(mix(vec3(1), vec3(...S.flush), band.z)).mul(blot);
  const Y = dot(c, vec3(0.2126, 0.7152, 0.0722)), tt = smoothstep(S.dark, S.dark * 3, Y);
  const gn = tt.mul(S.gain - 1).add(1), sat = tt.mul(S.sat - 1).add(1), Y2 = Y.mul(gn), mid = smoothstep(0.35, 0.7, Y).mul(-0.5).add(1);
  const warm = vec3(...S.warm).sub(1).mul(tt.mul(mid)).add(1);
  n.colorNode = vec4(max(c.mul(gn).sub(Y2).mul(sat).add(Y2), float(0)).mul(warm), materialColor.a);
  const rough0 = m.roughnessMap ? texture(m.roughnessMap).g.mul(m.roughness ?? 1) : float(m.roughness ?? 0.6);
  if (noDetail()) {
    // (the relief: the pores over the geometry's own normal)
    n.normalNode = normalMap(pt.rgb.add(pt2.rgb).mul(0.5), vec2(S.pores.scale, S.pores.scale));
    // (the roughness: the map's, the pores rougher, the T-zone glossier)
    n.roughnessNode = rough0.mul(pt.a.add(pt2.a).mul(0.5 * S.pores.rough).add(1 - S.pores.rough / 2)).mul(band.y.mul(-S.tzone).add(1)).clamp(0.3, 1);
    return n;
  }
  // (people4: the scanned pores, two turned copies so the tile never shows, and the face's wrinkles by age, laid over
  // each other (their slopes added) on the geometry's own normal; the wrinkles' creases a little darker)
  const T = S.tile, Wk = S.wrinkles, PT = tile('skin-pores', 512, 256), WT = tile('skin-wrinkles', 1024, 512, false);
  const q1 = texture(PT, uv().mul(T.repeat)), q2 = texture(PT, vec2(uv().x.mul(0.8).add(uv().y.mul(0.6)), uv().y.mul(0.8).sub(uv().x.mul(0.6))).mul(T.repeat2));
  const R = Wk.rect, wuv = uv().sub(vec2(R[0], R[1])).div(vec2(R[2] - R[0], R[3] - R[1])), wr = texture(WT, wuv).rgb.mul(2).sub(1);
  const wk = Wk.min + (Wk.max - Wk.min) * sm(Wk.young, Wk.old, age);
  const xy = q1.rg.add(q2.rg).sub(1).mul(T.scale).add(wr.xy.mul(wk));
  n.normalNode = normalMap(vec3(xy, 1).normalize().mul(0.5).add(0.5), vec2(1, -1));
  n.colorNode = vec4(n.colorNode.rgb.mul(float(1).sub(wr.xy.length().mul(Wk.cavity * wk)).max(0.7)), materialColor.a);
  n.roughnessNode = rough0.mul(q1.b.add(q2.b).mul(0.5).sub(0.5).mul(T.rough).add(1)).mul(band.y.mul(-S.tzone).add(1)).clamp(0.3, 1);
  n.userData.age = age;
  // (charlook: the grade, the wrap and the sheen on the skin only, never on a garment painted on it: garmentSafe)
  if (charLook()) { n.colorNode = vec4(mix(c0grade, n.colorNode.rgb, skinMask(c0grade)), materialColor.a); garmentSafe(n); }
  return n;
}

// (people4) a body's age, 0 young .. 1 old: the forge's own (extras.age on the skin, since people4), else read off the
// brows: a body forged before it with grey or white brows is old, any other middle-aged
const ages = new WeakMap();
function ageOf(inner, skinM) {
  if (ages.has(inner)) return ages.get(inner);
  let a = Number.isFinite(skinM.userData?.age) ? skinM.userData.age : null;
  if (a == null) {
    let brows = null; inner.traverse((o) => { if (!brows && o.isMesh && o.material?.name === 'brows' && o.material.map) brows = o.material; });
    const c = brows ? browColour(brows.map) : null;
    a = c && c.lum > 0.3 && c.sat < 0.25 ? 0.85 : 0.4;
  }
  ages.set(inner, a);
  return a;
}
// the brows' mean colour where they are drawn (alpha over a half), in linear light: { lum, sat }, or null
function browColour(map) {
  const img = map && map.image; if (!img || !(img.width > 0)) return null;
  try {
    const S = 64, cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S });
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, S, S);
    const D = cx.getImageData(0, 0, S, S).data, lin = (c) => Math.pow(c / 255, 2.2); let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 128) { r += lin(D[i]); g += lin(D[i + 1]); b += lin(D[i + 2]); n++; }
    if (n < 8) return null; r /= n; g /= n; b /= n;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return { lum: 0.2126 * r + 0.7152 * g + 0.0722 * b, sat: mx > 0 ? (mx - mn) / mx : 0 };
  } catch { return null; }
}

/* ---------------------------------------------------------- the weave -- */
// (people4) a garment's fabric, by the forge's garment (extras.garment) or the pack's outfit it was cut from
const FABRIC = [
  [/^(suit-jacket|suit-jacket-db|blazer)|elegantsuit|suit-trousers/, 'wool'], [/^(overcoat|doorman-coat|peacoat|trench)/, 'coat'],
  [/^(uniform-jacket|loose-trousers)|worksuit/, 'plain'], [/^chef-jacket|shirt/, 'poplin'], [/^(hoodie|hood-up)/, 'jersey'],
  [/^puffer/, 'plain'], [/^scarf|beanie|knit/, 'fleece'], [/jeans|denim/, 'denim'], [/leather/, 'leather'], [/casualsuit|sportsuit|tee|top/, 'jersey'],
];
// (shoes, boots and caps keep their own surfaces: leather, rubber and a cap's peak are not woven)
const NOT_CLOTH = /boots|sneakers|shoes|peaked|cap|hat|helmet|glasses|button/;
function fabricOf(m) {
  const u = m.userData || {}; if (u.kind !== 'cloth' && !u.garment) return null;
  // (a garment re-woven by its world (wardrobe.js dyeCloth): its fabric named outright)
  if (typeof u.fabric === 'string' && POLISH.fabric[u.fabric]) return u.fabric;
  const g = String(u.garment || m.name || ''); if (u.kind === 'shoes' || NOT_CLOTH.test(g)) return null; for (const [re, f] of FABRIC) if (re.test(g)) return f;
  return u.kind === 'cloth' ? 'plain' : null;
}
// a piece's size (its bounding box's longest side, m): a button or a rivet is not woven
function sizeOf(g) { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); }
// metres of the body per unit of a mesh's uvs (its edges' lengths over their lengths in uv, the median of a sample)
function metresPerUv(g) {
  if (g.userData.p4mpu) return g.userData.p4mpu;
  const P = g.attributes.position, U = g.attributes.uv, ix = g.index?.array; if (!P || !U || !ix) return 1;
  const r = []; for (let t = 0; t < ix.length && r.length < 4000; t += 3 * Math.max(1, Math.floor(ix.length / 3 / 4000))) {
    const a = ix[t], b = ix[t + 1], du = Math.hypot(U.getX(a) - U.getX(b), U.getY(a) - U.getY(b)); if (du < 1e-6) continue;
    r.push(Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)) / du); }
  r.sort((x, y) => x - y); return (g.userData.p4mpu = r.length ? r[r.length >> 1] : 1);
}
const CLOTH_KEYS = ['name', 'color', 'map', 'normalMap', 'normalScale', 'roughness', 'roughnessMap', 'metalness', 'metalnessMap', 'aoMap', 'aoMapIntensity', 'alphaMap', 'alphaTest',
  'transparent', 'opacity', 'side', 'envMapIntensity', 'vertexColors', 'specularIntensity', 'specularColor', 'emissive', 'emissiveMap', 'sheen', 'sheenColor', 'sheenRoughness'];
// the garment's own relief (its normal map, the forge's weave and folds) with the scanned weave laid over it, the tile at
// its size on the body; its roughness varied by the weave's
const GARMENT = /^(clothes|suit|suit-collar|suit-lapels|suit-hem|jacket|overshirt|shirt|top|bottom|trousers|shorts|skirt|dress|hoodie)$/;
export const CLOTH_FLOOR = 0.026;
function liftDark(n) {
  const map = n.map, c = uniform(n.color ? n.color.clone() : new THREE.Color(1, 1, 1)), f = float(CLOTH_FLOOR);
  const t = texture(map), b = t.rgb.mul(c);
  // (b + floor * max(0, 1 - b / (2 floor)): floor at black, b itself from 2x the floor up, rising all the way)
  n.colorNode = vec4(b.add(f.mul(max(float(1).sub(b.div(f.mul(2))), vec3(0)))), t.a);
  n.userData = { ...n.userData, floor: CLOTH_FLOOR };
  return n;
}
function weave(m, mesh, fab) {
  const F = POLISH.fabric, [size, k] = F[fab] || F.plain, n = new THREE.MeshPhysicalNodeMaterial();
  for (const key of CLOTH_KEYS) if (m[key] !== undefined && key in n) n[key] = m[key] && (m[key].isColor || m[key].isVector2) ? m[key].clone() : m[key];
  const rep = metresPerUv(mesh.geometry) / size, d = texture(tile('fabric-' + fab, 512, 256), uv().mul(rep));
  const dxy = d.rg.mul(2).sub(1).mul(k);
  if (m.normalMap) { const b = texture(m.normalMap).rgb.mul(2).sub(1); n.normalNode = normalMap(vec3(b.xy.add(dxy), b.z).normalize().mul(0.5).add(0.5), m.normalScale.clone()); }
  else n.normalNode = normalMap(vec3(dxy, 1).normalize().mul(0.5).add(0.5), vec2(1, -1));
  const r0 = m.roughnessMap ? texture(m.roughnessMap).g.mul(m.roughness ?? 1) : float(m.roughness ?? 0.9);
  n.roughnessNode = r0.mul(d.b.sub(0.5).mul(F.rough).add(1)).clamp(0.2, 1);
  n.userData = { ...m.userData, fabric: fab, weaveRepeat: +rep.toFixed(2) };
  return n;
}

/* ------------------------------------------------------------ the eyes -- */
// wet, as Mr. Big's (wagmi/mission/mrbig.js): a clear coat over the map, so a key light and the sky show as catchlights
function wetEyes(m) {
  const E = POLISH.eyes, n = new THREE.MeshPhysicalNodeMaterial();
  for (const k of ['name', 'color', 'map', 'alphaTest', 'side', 'transparent', 'vertexColors']) if (m[k] !== undefined) n[k] = m[k] && m[k].isColor ? m[k].clone() : m[k];
  n.roughness = E.rough; n.metalness = 0; n.clearcoat = 1; n.clearcoatRoughness = E.coat; n.envMapIntensity = E.env;
  return n;
}

/* ----------------------------------------------------------- the cloth -- */
// an inner garment's points within reach of an outer layer (the forge's layers: a shirt under a jacket, extras.layer)
// move as that layer's nearest point does (its four bones and weights), near the neck and the lapels only, so the
// pose can't open a gap the inner one shows through. The forge lays each garment over the body by its own nearest
// body points; a jacket's collar and a shirt's collar took different neck points and parted when the head turned.
function collarWeights(inner) {
  const meshes = []; inner.traverse((o) => { if (o.isSkinnedMesh && o.material?.userData?.kind === 'cloth' && o.geometry.index) meshes.push(o); });
  if (meshes.length < 2) return 0;
  const layer = (o) => +o.material.userData.layer || 0;
  // (the cloth's points on a 2 cm grid, with their layer: an inner garment's point looks only at the layers over it)
  const cell = 0.02, G = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const pts = [];
  for (const o of meshes) {
    const P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, Wt = o.geometry.attributes.skinWeight, seen = new Uint8Array(P.count), L = layer(o);
    for (const v of o.geometry.index.array) { if (seen[v]) continue; seen[v] = 1; const x = P.getX(v), y = P.getY(v), z = P.getZ(v), k = key(x, y, z); (G.get(k) || G.set(k, []).get(k)).push(pts.length); pts.push([x, y, z, I, Wt, v, L]); }
  }
  const top = Math.max(...meshes.map(layer)), inside = meshes.filter((o) => layer(o) < top), outer = meshes.filter((o) => layer(o) > Math.min(...meshes.map(layer)));
  const neck = inner.getObjectByName('neck01') || inner.getObjectByName('neck') || inner.getObjectByName('head');
  if (!neck) return 0;
  const nb = new THREE.Vector3(); neck.updateWorldMatrix(true, false);
  // (the neck's bind position: its inverse bind matrix's, in the bind space, then into the garments' own (bindMatrixInverse))
  const sk = (outer[0] || meshes[0]).skeleton, bi = sk.bones.indexOf(neck); if (bi < 0) return 0;
  nb.setFromMatrixPosition(sk.boneInverses[bi].clone().invert()).applyMatrix4((outer[0] || meshes[0]).bindMatrixInverse);
  let moved = 0;
  for (const o of inside) {
    const g = o.geometry, P = g.attributes.position, I0 = g.attributes.skinIndex, W0 = g.attributes.skinWeight, Lo = layer(o);
    if (!P || !I0 || !W0 || g.userData.p2collar) continue;
    // (the inner garment's own copies: the pack's primitives share one list)
    const I = I0.clone(), Wt = W0.clone(); let n = 0;
    const seen = new Uint8Array(P.count);
    for (const v of g.index.array) {
      if (seen[v]) continue; seen[v] = 1;
      const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
      // (the collar's reach: within 16 cm of the neck's base, above the chest's middle)
      if (y < nb.y - 0.2 || Math.hypot(x - nb.x, y - nb.y, z - nb.z) > 0.16) continue;
      let best = -1, bd = 0.025;
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const q of G.get(`${cx + i},${cy + j},${cz + k}`) || []) {
        const p = pts[q]; if (p[6] <= Lo) continue; const d = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (d < bd) { bd = d; best = q; } }
      if (best < 0) continue;
      const [, , , Io, Wo, vo] = pts[best], w = 1 - sm(0.012, 0.025, bd);
      if (w >= 0.999) { for (let c = 0; c < 4; c++) { I.setComponent(v, c, Io.getComponent(vo, c)); Wt.setComponent(v, c, Wo.getComponent(vo, c)); } n++; }
      else if (w > 0.01) {
        // (between: the two sets of weights blended, the strongest four kept)
        const acc = new Map();
        for (let c = 0; c < 4; c++) { const a = I0.getComponent(v, c), b = Io.getComponent(vo, c); acc.set(a, (acc.get(a) || 0) + W0.getComponent(v, c) * (1 - w)); acc.set(b, (acc.get(b) || 0) + Wo.getComponent(vo, c) * w); }
        const four = [...acc.entries()].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = four.reduce((s, e) => s + e[1], 0) || 1;
        for (let c = 0; c < 4; c++) { I.setComponent(v, c, four[c] ? four[c][0] : 0); Wt.setComponent(v, c, four[c] ? four[c][1] / sum : 0); } n++;
      }
    }
    if (n) { g.setAttribute('skinIndex', I); g.setAttribute('skinWeight', Wt); moved += n; }
    g.userData.p2collar = n;
  }
  return moved;
}

// a jacket or a coat the forge cut through its own body (before r8 fixed it in the forge, 461b8423: on MakeHuman's
// woman at full lean the library found no crotch, every garment hemmed at it lost its whole torso, and The Courtesy Lane's
// hero wore two sleeves and a shredded collar floating over her top, white shards at her shoulders). A published GLB is
// never forged again, so here: a jacket or coat with almost nothing left over the chest keeps its sleeves (its triangles
// on the arms' bones) and drops the shreds (its collar, lapels, hem, buttons and whatever else rides the spine, the
// neck or the shoulders), so she reads as a top over long sleeves, not as a torn one. A whole jacket is left alone.
const COAT = /^(suit-jacket|suit-jacket-db|overcoat|doorman-coat|blazer|trench|peacoat|coat)/;
function mendCoat(inner) {
  const parts = new Map(); inner.traverse((o) => { const g = o.isSkinnedMesh && o.material?.userData?.garment; if (g && COAT.test(g) && o.geometry.index) (parts.get(g) || parts.set(g, []).get(g)).push(o); });
  if (!parts.size) return 0;
  const bone = (o, i) => o.skeleton.bones[i]?.name || '', arm = new RegExp(POLISH.mend.arm);
  const neck = inner.getObjectByName('neck01'); let mended = 0;
  for (const list of parts.values()) {
    const sk = list[0].skeleton, bi = neck ? sk.bones.indexOf(neck) : -1; if (bi < 0) continue;
    const nb = new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[bi].clone().invert()).applyMatrix4(list[0].bindMatrixInverse);
    // (its body (the garment's biggest piece: not its collar, lapels, hem or buttons) over the chest and the back, between
    // the arms: a whole jacket's has hundreds of points there, a cut one none)
    const count = (o) => { const P = o.geometry.attributes.position, seen = new Uint8Array(P.count); let torso = 0, all = 0;
      for (const v of o.geometry.index.array) { if (seen[v]) continue; seen[v] = 1; all++; if (Math.abs(P.getX(v) - nb.x) < 0.09 && P.getY(v) < nb.y - 0.1 && P.getY(v) > nb.y - 0.38) torso++; }
      return { torso, all }; };
    const body = list.map((o) => ({ o, ...count(o) })).sort((a, b) => b.all - a.all)[0];
    if (!body || body.all < 300 || body.torso > body.all * 0.02) continue;
    for (const o of list) {
      const g = o.geometry, I = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index.array;
      if (!I || !W || g.userData.p2mended) continue; g.userData.p2mended = true;
      const onArm = (v) => { let a = 0; for (let c = 0; c < 4; c++) if (arm.test(bone(o, I.getComponent(v, c)))) a += W.getComponent(v, c); return a > 0.6; };
      const keep = []; for (let t = 0; t < ix.length; t += 3) if (onArm(ix[t]) && onArm(ix[t + 1]) && onArm(ix[t + 2])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
      if (keep.length) g.setIndex(keep); else o.visible = false;
      mended++;
    }
  }
  return mended;
}

/* ------------------------------------------------------------- r8 only -- */
// (r8's finish, for ?polish=r8: the alpha test's cut under alpha to coverage, relief at a third, a graded skin)
function r8Card(m, msaa) {
  const n = m.clone();
  if (msaa) n.alphaToCoverage = true;
  // (people5: a crop forged as a soft shell (extras.coverage 'soft': every texel some alpha, 0.3 between the hairs) drawn
  // by its coverage alone under the MSAA, its cut down to 0.12: under the forge's 0.42 cut only single texels passed, the
  // veteran's blue-white specks)
  // (people5 r2: and since round 2 such a crop is forged blended (alpha BLEND): drawn so on every tier, its texels' alpha
  // as it is, no cut and no coverage (alpha to coverage over a cut made every texel past it opaque: a camouflage cap with
  // a torn edge))
  if (m.name === 'hairShell' && m.userData?.coverage === 'soft' && m.transparent) { n.alphaToCoverage = false; n.alphaTest = 0; n.depthWrite = false; }
  else if (msaa && m.name === 'hairShell' && m.userData?.coverage === 'soft') n.alphaTest = 0.12;
  if (n.normalMap && n.normalScale) n.normalScale.multiplyScalar(0.35);
  if (m.name === 'hair' || m.name === 'hairShell') n.roughness = Math.max(n.roughness, 0.74);
  if (n.specularIntensity != null) n.specularIntensity *= 0.55;
  return n;
}
function r8Skin(m) {
  const S = POLISH.skin, n = new THREE.MeshPhysicalNodeMaterial();
  for (const k of SKIN_KEYS) if (m[k] !== undefined && k in n) n[k] = m[k] && m[k].isColor ? m[k].clone() : m[k];
  n.sheen = 1; n.sheenColor = new THREE.Color(...S.sheen); n.sheenRoughness = S.sheenRough;
  n.bumpMap = m.map; n.bumpScale = 0.6;
  const c = materialColor.rgb, Y = dot(c, vec3(0.2126, 0.7152, 0.0722)), t = smoothstep(S.dark, S.dark * 3, Y);
  const gn = t.mul(S.gain - 1).add(1), s = t.mul(S.sat - 1).add(1), Y2 = Y.mul(gn), mid = smoothstep(0.35, 0.7, Y).mul(-0.5).add(1);
  const warm = vec3(...S.warm).sub(1).mul(t.mul(mid)).add(1);
  n.colorNode = max(c.mul(gn).sub(Y2).mul(s).add(Y2), float(0)).mul(warm);
  return n;
}

// (C3.4, the owner on Det. Doug, game-wide: "looks like he is wearing a mask". His head is a scanned MetaHuman head
// (its own skin, its normal map, left as the GLB has it) on the forge's body, whose skin alone took the polish's grade
// (skinOf: the gain, the warmth, the flush): two skins of two tones and two shadings meeting in a line round the neck.
// A cast's `neckMatch`: the head's open edge found (its edges used by one triangle, the lowest ring of them), the two
// skins' paint read where they meet (the head's just over the ring, the body's within 2.5 cm of it, each the median), the
// body's skin tinted and its roughness scaled to the head's there and left on the head's own shading (not graded), so
// the neck reads as one skin. -> { ratio, rough } or null (nothing done)
export function matchNeck(inner) {
  const heads = [], bodies = [];
  inner.updateMatrixWorld(true);
  inner.traverse((o) => { if (!o.isMesh) return; const m = o.material; if (!m || Array.isArray(m) || m.name !== 'skin' || !m.map) return; (m.normalMap ? heads : bodies).push(o); });
  if (!heads.length || !bodies.length) return null;
  const H = heads.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0], g = H.geometry, idx = g.index; if (!idx) return null;
  // (each vertex where it stands, in metres: through its bones (a scanned head's mesh is in units of its own, the body's in
  // another), then the world)
  const bp = (o, v, out) => { out.fromBufferAttribute(o.geometry.attributes.position, v); if (o.isSkinnedMesh) (o.applyBoneTransform || o.boneTransform).call(o, v, out); return out.applyMatrix4(o.matrixWorld); };
  const P = g.attributes.position, N = P.count, edges = new Map();
  for (let t = 0; t < idx.count; t += 3) for (let e = 0; e < 3; e++) { const a = idx.getX(t + e), b = idx.getX(t + ((e + 1) % 3)), k = a < b ? a * N + b : b * N + a; edges.set(k, (edges.get(k) || 0) + 1); }
  const bnd = new Set(); for (const [k, n] of edges) if (n === 1) { bnd.add(Math.floor(k / N)); bnd.add(k % N); }
  if (bnd.size < 12) return null;
  const v = new THREE.Vector3(); let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < N; i++) { bp(H, i, v); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  const ring = []; for (const i of bnd) { bp(H, i, v); if (v.y < y0 + (y1 - y0) * 0.3) ring.push([i, v.clone()]); }
  if (ring.length < 8) return null;
  const ry = ring.reduce((s, r) => s + r[1].y, 0) / ring.length;
  // (the head's paint just over the ring (1-4 cm up the neck), the body's within 2.5 cm of the ring)
  const hu = [], U = g.attributes.uv; if (!U) return null;
  for (let i = 0; i < N; i += 2) { bp(H, i, v); if (v.y > ry + 0.01 && v.y < ry + 0.04) { let near = false; for (const r of ring) if (Math.hypot(v.x - r[1].x, v.z - r[1].z) < 0.03) { near = true; break; } if (near) hu.push([U.getX(i), U.getY(i)]); } }
  const out = [];
  for (const B of bodies) { const BU = B.geometry.attributes.uv, BP = B.geometry.attributes.position; if (!BU) continue; const bu = [];
    for (let i = 0; i < BP.count; i++) { bp(B, i, v); if (Math.abs(v.y - ry) > 0.045) continue; for (const r of ring) if (v.distanceToSquared(r[1]) < 0.025 * 0.025) { bu.push([BU.getX(i), BU.getY(i)]); break; } }
    out.push([B, bu]); }
  const med = (L) => [0, 1, 2].map((c) => { const a = L.map((x) => x[c]).sort((x, y) => x - y); return a[a.length >> 1]; });
  const hc = hu.length >= 6 ? sampleRefs(H.material.map, hu) : null; if (!hc) return null;
  const HC = med(hc), Hr = H.material.roughnessMap ? med(sampleRefs(H.material.roughnessMap, hu) || [[0.5, 0.5, 0.5]])[1] : null;
  let res = null;
  for (const [B, bu] of out) { if (bu.length < 6) continue; const bc = sampleRefs(B.material.map, bu); if (!bc) continue; const BC = med(bc);
    const ratio = HC.map((h, c) => Math.min(2.2, Math.max(0.4, (h + 0.004) / (BC[c] + 0.004))));
    const m = B.material.clone(); m.color.multiply(new THREE.Color(...ratio));
    const Br = m.roughnessMap ? med(sampleRefs(m.roughnessMap, bu) || [[0.5, 0.5, 0.5]])[1] : null;
    let rough = 1; if (Hr != null && Br != null) { rough = Math.min(1.5, Math.max(0.65, Math.pow(Hr, 1 / 2.2) / Math.max(0.05, Math.pow(Br, 1 / 2.2)))); m.roughness = (m.roughness ?? 1) * rough; }
    m.userData = { ...m.userData, polished: true, neckMatched: true }; B.material = m;
    res = { ratio: ratio.map((x) => +x.toFixed(3)), rough: +rough.toFixed(3), ring: ring.length, head: hu.length, body: bu.length, hc: HC.map((x) => +x.toFixed(3)), bc: BC.map((x) => +x.toFixed(3)), ry: +ry.toFixed(3), y0: +y0.toFixed(3), y1: +y1.toFixed(3) }; }
  return res;
}
