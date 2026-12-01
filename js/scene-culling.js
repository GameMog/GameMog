(function () {
// js/scene-culling.js
// Spatial culling for the island-wide static geometry. Most of Manhattan's street furniture and building massing is
// built as a handful of instanced meshes spanning the whole island (bounding spheres ~7 km across), which three.js can
// never cull: every frame the GPU transformed every lamp post, signal and facade box of the island three times (the
// view and both sun shadow cascades). This module, run once after the city is built (main.js):
// 1. Splits the instanced meshes of small props into spatial chunks, each culled by the view frustum and hidden beyond
//    the distance where its props shrink below a pixel or two (updateSceneCulling, every frame).
// 2. Gives the big static shadow casters (facade boxes, piers, viaducts...) position-only stand-ins cut into cells, on
//    a layer only the shadow cascade cameras render (they cull the cells outside the ~300 m the cascades cover); the
//    originals stop casting. The stand-ins share one material per face side, so a cell costs one draw.
// 3. Splits the remaining large batches into cells for view-frustum culling, keeping their full draw distance.
//    (Mog City: after Slop New York 539289a)

const { THREE } = window.NYC;

const SHADOW_PROXY_LAYER = 3;
// Distance at which an instance of typical size s (m) is culled: about s / d * 1100 px tall on a 1300 px viewport
const CULL_PER_METRE = 1100;
const CULL_MIN = 300; // never closer: the shadow cascades reach ~300 m at street level
const CULL_MAX = 2000; // beyond this the props are kept at any distance
const PROXY_CELL = 500; // the far cascade spans ~400 m at street level: a cascade sees a few cells
const STATIC_CELL = 1000; // the large batches' cells (view-frustum culled only)

const _m = new THREE.Matrix4();
const _wm = new THREE.Matrix4();
const _size = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

const triangleCount = (geo) => (geo.index ? geo.index.count : geo.attributes.position.count) / 3;

// Typical size of an instance: sqrt(middle x largest of its extents), so thin poles count by their length and flat
// decals by their area. The 90th percentile, so the larger instances of a mesh set its cull distance.
function instanceSize(mesh) {
  const geo = mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  geo.boundingBox.getSize(_size);
  const e = mesh.instanceMatrix.array;
  const n = mesh.count;
  const step = Math.max(1, Math.floor(n / 1024));
  const sizes = [];
  for (let i = 0; i < n; i += step) {
    const o = i * 16;
    const d = [
      Math.hypot(e[o], e[o + 1], e[o + 2]) * _size.x,
      Math.hypot(e[o + 4], e[o + 5], e[o + 6]) * _size.y,
      Math.hypot(e[o + 8], e[o + 9], e[o + 10]) * _size.z
    ].sort((p, q) => p - q);
    sizes.push(Math.sqrt(d[1] * d[2]));
  }
  sizes.sort((p, q) => p - q);
  return sizes[Math.floor(sizes.length * 0.9)] || 0;
}

function isStaticMesh(o) {
  return o.isMesh && !o.isSkinnedMesh && o.visible && o.frustumCulled !== false && !o.morphTargetInfluences;
}

function copyObjectState(dst, src) {
  dst.name = src.name;
  dst.castShadow = src.castShadow;
  dst.receiveShadow = src.receiveShadow;
  dst.renderOrder = src.renderOrder;
  dst.layers.mask = src.layers.mask;
  dst.visible = src.visible;
  dst.userData = { ...src.userData };
  dst.position.copy(src.position);
  dst.quaternion.copy(src.quaternion);
  dst.scale.copy(src.scale);
  dst.matrixAutoUpdate = src.matrixAutoUpdate;
  dst.matrix.copy(src.matrix);
  if (Object.prototype.hasOwnProperty.call(src, 'onBeforeRender')) dst.onBeforeRender = src.onBeforeRender;
  if (Object.prototype.hasOwnProperty.call(src, 'onAfterRender')) dst.onAfterRender = src.onAfterRender;
}

// One InstancedMesh per `cell` x `cell` m square of the instances' positions, sharing the source's vertex data and
// material (so the same shader pipeline) with its per-instance data split up
// (Mog City, Hotel Week round 2: `pick(i)`, only the instances it keeps: the phone's split of a batch into its tall and
// its short instances, below)
function chunkInstancedMesh(mesh, cell, pick = null) {
  const n = mesh.count;
  const src = mesh.instanceMatrix.array;
  const cells = new Map();
  for (let i = 0; i < n; i++) {
    if (pick && !pick(i)) continue;
    const key = Math.floor(src[i * 16 + 12] / cell) + ',' + Math.floor(src[i * 16 + 14] / cell);
    let ids = cells.get(key);
    if (!ids) cells.set(key, (ids = []));
    ids.push(i);
  }
  const geo0 = mesh.geometry;
  if (!geo0.boundingSphere) geo0.computeBoundingSphere();
  if (!geo0.boundingBox) geo0.computeBoundingBox();
  const attrs = Object.entries(geo0.attributes);
  const chunks = [];
  for (const ids of cells.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(geo0.index);
    for (const [name, a] of attrs) {
      if (!a.isInstancedBufferAttribute) {
        geo.setAttribute(name, a);
        continue;
      }
      const s = a.itemSize;
      const arr = new a.array.constructor(ids.length * s);
      ids.forEach((id, j) => arr.set(a.array.subarray(id * s, id * s + s), j * s));
      geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, s, a.normalized, a.meshPerAttribute));
    }
    for (const g of geo0.groups) geo.addGroup(g.start, g.count, g.materialIndex);
    geo.setDrawRange(geo0.drawRange.start, geo0.drawRange.count);
    geo.boundingSphere = geo0.boundingSphere;
    geo.boundingBox = geo0.boundingBox;

    const chunk = new THREE.InstancedMesh(geo, mesh.material, ids.length);
    ids.forEach((id, j) => chunk.instanceMatrix.array.set(src.subarray(id * 16, id * 16 + 16), j * 16));
    if (mesh.instanceColor) {
      const c = mesh.instanceColor.array;
      const arr = new Float32Array(ids.length * 3);
      ids.forEach((id, j) => arr.set(c.subarray(id * 3, id * 3 + 3), j * 3));
      chunk.instanceColor = new THREE.InstancedBufferAttribute(arr, 3);
    }
    copyObjectState(chunk, mesh);
    chunk.computeBoundingSphere();
    chunks.push(chunk);
  }
  return chunks;
}

// A caster can stand in as bare positions only if its material neither moves its vertices nor cuts holes in it
function proxyableMaterial(mat) {
  return !!mat && !Array.isArray(mat) && !mat.transparent && !(mat.alphaTest > 0) && !mat.alphaMap &&
    !mat.positionNode && !mat.castShadowPositionNode && !mat.castShadowNode && !mat.alphaTestNode &&
    !mat.maskNode && !mat.maskShadowNode && !mat.depthNode && !mat.displacementMap;
}

function replaceWithChunks(mesh, cell, pick = null, keep = false) {
  const parent = mesh.parent;
  const chunks = chunkInstancedMesh(mesh, cell, pick);
  if (!keep) parent.remove(mesh);
  chunks.forEach((chunk, k) => {
    parent.add(chunk);
    // Shader precompile: every chunk shares the first chunk's pipeline (main.js).
    if (k > 0) chunk.userData.sharesPipelineWith = chunks[0];
    chunk.updateMatrixWorld(true);
  });
  return chunks;
}

/**
 * Sets up the culling of the static city under `roots` (Object3Ds). `shadow` is the SunLightShadow whose cascade
 * cameras render the shadow stand-ins (none are made without it). Returns stats; the culling itself runs in
 * updateSceneCulling().
 * (Mog City) `quality`: the graphics tier's knobs (main.js, window.NYC.quality), all unset on the high tier:
 * - propScale brings every chunk's cull distance nearer (the chunks themselves stay the same: a phone's screen is a
 *   third of the 1300 px these distances were made for, so the props shrink below a pixel or two that much sooner);
 * - propShadows false stops the chunked small props casting;
 * - staticFar (m) also hides the outer boroughs' building chunks and the far bridges beyond it (in the haze);
 * - nearShadowsOnly: the far sun cascade draws the building stand-ins only, so beyond the near cascade (~40 m at
 *   street level) only the buildings cast. Each cascade draws its casters again, so this nearly halves the shadow
 *   draws, which is what a phone's CPU pays for.
 * - propCell (a Hometown town's, cities/sf/js/main.js): the small props' chunks this many times wider. A town's props
 *   are few (a few hundred hydrants, a thousand lamps) and cheap to draw, so what they cost is the draw calls: the
 *   view and both cascades draw each chunk in reach, and a wider chunk is fewer of them for the same props.
 */
function setupSceneCulling(scene, roots, shadow = null, quality = {}) {
  const propScale = quality.propScale ?? 1;
  const propShadows = quality.propShadows !== false;
  const staticFar = quality.staticFar ?? Infinity;
  const propCell = quality.propCell ?? 1;
  scene.updateMatrixWorld(true);
  const stats = { chunkedMeshes: 0, chunks: 0, proxiedMeshes: 0, proxies: 0, proxyTriangles: 0 };
  const culled = [];

  // 1. Small props: chunked & distance culled
  const chunkable = [];
  const largeMeshes = [];
  for (const root of roots) {
    root.traverse((o) => {
      if (!o.isInstancedMesh || !isStaticMesh(o) || o.count < 64 || o.count !== o.instanceMatrix.count) return;
      if (o.count * triangleCount(o.geometry) < 40000) return;
      if (!o.boundingSphere) o.computeBoundingSphere();
      if (o.boundingSphere.radius < 1500) return;
      chunkable.push(o);
    });
  }
  for (const mesh of chunkable) {
    // unlit (glowing) props, like signal lenses & lamp bulbs, read from much further away at night
    // (phone tier: quality.glowScale, 1: a lamp's head goes when its pole does; ~2.2 M triangles of heads in a town)
    const glow = mesh.material.isMeshBasicNodeMaterial || mesh.material.type === 'MeshBasicNodeMaterial' ? (quality.glowScale ?? 3) : 1;
    // (a mesh may ask to go sooner: userData.cullScale, e.g. the signal masts' palm-sized heads, blades and walk signals)
    const cullDist = Math.max(CULL_MIN, instanceSize(mesh) * CULL_PER_METRE * glow * (mesh.userData.cullScale || 1));
    // big things (sidewalk slabs, light pools...) are kept at any distance: split for the view frustum only (3.)
    // (Mog City, Hotel Week round 2, the phone tier: quality.phoneLarge { propFar, shortFar, tallH, cell }. A phone casts
    // no shadows, so a batch's casting no longer keeps it whole (3. below): the stoops, garage doors and gables (a few
    // metres each: propFar m), and the city's massing boxes split by height, the short ones (houses, under tallH m)
    // hidden beyond shortFar m and the tall ones (the skyline) kept at any distance, all in cells the view frustum culls.
    // On the Fold, San Francisco's ~84k massing boxes were ~1 M triangles every frame, all of them, wherever he looked)
    if (cullDist > CULL_MAX && quality.phoneLarge && !shadow) {
      const P = quality.phoneLarge, size = instanceSize(mesh);
      const geo = mesh.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
      const gh = geo.boundingBox.max.y - geo.boundingBox.min.y, e = mesh.instanceMatrix.array;
      const tall = (i) => Math.hypot(e[i * 16 + 4], e[i * 16 + 5], e[i * 16 + 6]) * gh >= P.tallH;
      const parts = size < P.propSize ? [[null, P.propFar]] : [[(i) => !tall(i), P.shortFar], [tall, Infinity]];
      const parent = mesh.parent;
      parts.forEach(([pick, d], k) => {
        const chunks = replaceWithChunks(mesh, P.cell, pick, true);
        for (const chunk of chunks) {
          chunk.castShadow = false;
          if (Number.isFinite(d)) {
            const sphere = chunk.boundingSphere.clone().applyMatrix4(chunk.matrixWorld);
            culled.push({ mesh: chunk, x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, r: sphere.radius, d });
          }
        }
        stats.chunks += chunks.length;
      });
      parent.remove(mesh);
      stats.phoneLarge = (stats.phoneLarge || 0) + 1;
      continue;
    }
    if (cullDist > CULL_MAX) {
      largeMeshes.push(mesh);
      continue;
    }
    const cell = Math.min(600, Math.max(250, cullDist * 0.5)) * propCell;
    const chunks = replaceWithChunks(mesh, cell);
    for (const chunk of chunks) {
      if (!propShadows) chunk.castShadow = false;
      const sphere = chunk.boundingSphere.clone().applyMatrix4(chunk.matrixWorld);
      culled.push({ mesh: chunk, x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, r: sphere.radius, d: cullDist * propScale });
    }
    stats.chunkedMeshes++;
    stats.chunks += chunks.length;
  }

  // 1b. (Mog City) The far static city, beyond staticFar: the outer boroughs' building chunks (instanced, 1.2 km
  // squares) and the bridges
  if (Number.isFinite(staticFar)) {
    const done = new Set(culled.map((c) => c.mesh));
    for (const root of roots) {
      root.traverse((o) => {
        if (done.has(o) || !isStaticMesh(o) || !/^BoroughBuildings|Bridge$/.test(o.name)) return;
        let sphere;
        if (o.isInstancedMesh) {
          if (o.count !== o.instanceMatrix.count) return;
          if (!o.boundingSphere) o.computeBoundingSphere();
          sphere = o.boundingSphere.clone().applyMatrix4(o.matrixWorld);
        } else {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          sphere = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
        }
        culled.push({ mesh: o, x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, r: sphere.radius, d: staticFar, far: true });
        stats.farStatic = (stats.farStatic || 0) + 1;
      });
    }
  }

  // 1c. (phone tier) The ground's own detail, quality.groundFar { names, d }: meshes already split in cells (the curb
  // islands' tops, the curbs, the lawns, the road paint's squares) hidden beyond d m, sub-pixel on a phone's screen there
  if (quality.groundFar) {
    const { names, d } = quality.groundFar, done = new Set(culled.map((c) => c.mesh));
    for (const root of roots) {
      root.traverse((o) => {
        if (done.has(o) || !o.isMesh || o.isInstancedMesh || !names.test(o.name)) return;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const sphere = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
        culled.push({ mesh: o, x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, r: sphere.radius, d });
        stats.groundFar = (stats.groundFar || 0) + 1;
      });
    }
  }

  // 2. Shadow stand-ins for the big static casters
  const cams = [];
  if (shadow && typeof shadow.getCamera === 'function') {
    const count = typeof shadow.getViewportCount === 'function' ? shadow.getViewportCount() : 2;
    for (let i = 0; i < count; i++) {
      const cam = shadow.getCamera(i);
      if (cam && cam.layers) cams.push(cam);
    }
  }
  if (cams.length) {
    const instancedBySig = new Map(); // geometry signature + face side -> { geometry, material, cells: Map(key -> [matrices]) }
    const triCells = new Map(); // face side -> Map(key -> number[] world positions)
    const proxyMaterials = new Map();
    const proxyMaterial = (side) => {
      let m = proxyMaterials.get(side);
      if (!m) {
        m = new THREE.MeshBasicNodeMaterial({ side: side.side, color: 0x000000 });
        m.shadowSide = side.shadowSide;
        m.name = 'ShadowProxy';
        proxyMaterials.set(side, m);
      }
      return m;
    };
    const sideKeys = new Map();
    const sideOf = (mat) => {
      const k = mat.side + ',' + mat.shadowSide;
      let s = sideKeys.get(k);
      if (!s) sideKeys.set(k, (s = { side: mat.side, shadowSide: mat.shadowSide }));
      return s;
    };
    const cellKey = (x, z) => Math.floor(x / PROXY_CELL) + ',' + Math.floor(z / PROXY_CELL);

    const sources = [];
    for (const root of roots) {
      root.traverse((o) => {
        if (!o.castShadow || !isStaticMesh(o) || !proxyableMaterial(o.material)) return;
        if (o.isInstancedMesh && o.count !== o.instanceMatrix.count) return;
        // Opt-ins (userData.shadowStandIn: a coarser BufferGeometry to cast with): thin props (street-details.js) cast
        // the same shadow with far fewer triangles (Mog City: after Slop New York 0630114)
        if (o.userData.shadowStandIn) {
          sources.push(o);
          return;
        }
        const tris = triangleCount(o.geometry) * (o.isInstancedMesh ? o.count : 1);
        if (tris < 20000) return;
        let radius;
        if (o.isInstancedMesh) {
          if (!o.boundingSphere) o.computeBoundingSphere();
          radius = o.boundingSphere.radius;
        } else {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          radius = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
        }
        if (radius > 600) sources.push(o);
      });
    }

    for (const o of sources) {
      const side = sideOf(o.material);
      const standIn = o.userData.shadowStandIn?.isBufferGeometry ? o.userData.shadowStandIn : null;
      const geo = standIn || o.geometry;
      if (o.isInstancedMesh) {
        const pos = geo.attributes.position;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const sig = [pos.count, geo.index ? geo.index.count : -1, bb.min.toArray().map((v) => v.toFixed(3)), bb.max.toArray().map((v) => v.toFixed(3)), side.side, side.shadowSide].join('|');
        let entry = instancedBySig.get(sig);
        if (!entry) {
          const g = new THREE.BufferGeometry();
          g.setIndex(geo.index);
          g.setAttribute('position', pos);
          entry = { geometry: g, material: proxyMaterial(side), cells: new Map() };
          // (Mog City: a coarser stand-in no longer shares the vertex data of what it stands in for; wagmi/crash/props.js
          // finds a knocked-over post's shadow again by this)
          if (standIn) entry.standInOf = o.geometry.attributes.position;
          instancedBySig.set(sig, entry);
        }
        const e = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) {
          _wm.multiplyMatrices(o.matrixWorld, _m.fromArray(e, i * 16));
          const key = cellKey(_wm.elements[12], _wm.elements[14]);
          let list = entry.cells.get(key);
          if (!list) entry.cells.set(key, (list = []));
          list.push(..._wm.elements);
        }
      } else {
        let bySide = triCells.get(side);
        if (!bySide) triCells.set(side, (bySide = new Map()));
        const pos = geo.attributes.position;
        const idx = geo.index;
        const start = geo.drawRange.start;
        const end = Math.min(idx ? idx.count : pos.count, start + geo.drawRange.count);
        for (let t = start; t + 2 < end; t += 3) {
          const i0 = idx ? idx.getX(t) : t;
          const i1 = idx ? idx.getX(t + 1) : t + 1;
          const i2 = idx ? idx.getX(t + 2) : t + 2;
          _a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
          _b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
          _c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
          const key = cellKey((_a.x + _b.x + _c.x) / 3, (_a.z + _b.z + _c.z) / 3);
          let list = bySide.get(key);
          if (!list) bySide.set(key, (list = []));
          list.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, _c.x, _c.y, _c.z);
        }
      }
      o.castShadow = false;
      stats.proxiedMeshes++;
    }

    const firstProxy = new Map(); // material + kind -> the stand-in that compiles their shared pipeline
    const addProxy = (mesh, tris) => {
      mesh.name = 'ShadowProxy';
      mesh.layers.set(SHADOW_PROXY_LAYER);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;
      mesh.userData.shadowProxy = true;
      const kind = mesh.material.uuid + (mesh.isInstancedMesh ? ':i' : ':m');
      if (firstProxy.has(kind)) mesh.userData.sharesPipelineWith = firstProxy.get(kind);
      else firstProxy.set(kind, mesh);
      scene.add(mesh);
      stats.proxies++;
      stats.proxyTriangles += tris;
    };
    for (const entry of instancedBySig.values()) {
      const tris = triangleCount(entry.geometry);
      for (const list of entry.cells.values()) {
        const n = list.length / 16;
        const mesh = new THREE.InstancedMesh(entry.geometry, entry.material, n);
        mesh.instanceMatrix.array.set(list);
        mesh.computeBoundingSphere();
        if (entry.standInOf) mesh.userData.standInOf = entry.standInOf;
        addProxy(mesh, tris * n);
      }
    }
    for (const [side, bySide] of triCells) {
      for (const list of bySide.values()) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
        g.computeBoundingSphere();
        addProxy(new THREE.Mesh(g, proxyMaterial(side)), list.length / 9);
      }
    }
    for (const cam of cams) cam.layers.enable(SHADOW_PROXY_LAYER);
    // (Mog City) the far cascade: the stand-ins only
    if (quality.nearShadowsOnly && cams.length > 1) cams[cams.length - 1].layers.set(SHADOW_PROXY_LAYER);
  }

  // 3. The large batches, once their shadow stand-ins above are made: cells for the view frustum, at any distance (no
  // per-frame distance checks). One still casting itself stays whole (each cell would be another shadow draw).
  // (Mog City: one the far static city hides beyond staticFar (1b) hands that on to its cells)
  stats.largeChunked = 0;
  for (const mesh of largeMeshes) {
    if (mesh.castShadow) continue;
    const chunks = replaceWithChunks(mesh, STATIC_CELL);
    stats.largeChunked++;
    stats.chunks += chunks.length;
    const far = culled.findIndex((c) => c.mesh === mesh);
    if (far < 0) continue;
    const d = culled[far].d, isFar = culled[far].far;
    culled.splice(far, 1);
    for (const chunk of chunks) {
      const sphere = chunk.boundingSphere.clone().applyMatrix4(chunk.matrixWorld);
      culled.push({ mesh: chunk, x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, r: sphere.radius, d, ...(isFar ? { far: true } : {}) });
    }
  }

  state.culled = culled;
  return stats;
}

const state = { culled: [] };

// Per frame (after the warm-up frame, which must see everything): hide the chunks beyond their cull distance
function updateSceneCulling(cameraPosition) {
  const { x, y, z } = cameraPosition;
  for (const c of state.culled) {
    const dx = c.x - x;
    const dy = c.y - y;
    const dz = c.z - z;
    c.mesh.visible = Math.sqrt(dx * dx + dy * dy + dz * dz) - c.r < c.d;
  }
}

// (Mog City, the high quality lighting tier's hero probe, js/sky-occlusion.js; after Ben Houston's enhanced Slop New York
// 7f4a50e, MIT) A face of the probe is a 128 px view, where a metre is a pixel at 64 m: it is drawn without the prop
// chunks it could not show (beyond PROBE_PROP_RANGE m of their bounds) and without the far static city (the outer
// boroughs' buildings and the bridges), which were most of its draw calls. hideFromProbe(position) hides them for one
// render, showAfterProbe() puts back what it hid.
const PROBE_PROP_RANGE = 60;
const _probeHidden = [];
function hideFromProbe(position) {
  const { x, y, z } = position;
  for (const c of state.culled) {
    if (!c.mesh.visible) continue;
    if (!c.far) { // (the far static city's entries, staticFar, at any distance)
      const dx = c.x - x, dy = c.y - y, dz = c.z - z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - c.r < PROBE_PROP_RANGE) continue;
    }
    c.mesh.visible = false;
    _probeHidden.push(c.mesh);
  }
}
function showAfterProbe() {
  for (const m of _probeHidden) m.visible = true;
  _probeHidden.length = 0;
}

Object.assign(window.NYC, { setupSceneCulling, updateSceneCulling, hideFromProbe, showAfterProbe, SHADOW_PROXY_LAYER });
})();
