// Mog City: the memory budgets (29 Nov, phone readiness). A phone (js/gfx-auto.js's rule: a coarse primary pointer and a
// screen no wider than 500 CSS px either way up, or touch with no mouse at all) or a tab that came back from being
// killed (window.mcLite, set by wagmi/perf.js's boot marker) keeps less decoded and cached: iPhone Safari reloads a tab
// that holds too much. budget(phone, desk) is the number for this machine.
const mm = (q) => { try { return matchMedia(q).matches; } catch { return false; } };
let phoneOf = null;
export function isPhone() {
  if (phoneOf == null) {
    try {
      const g = globalThis.mcGfx?.isPhone;
      if (typeof g === 'function') phoneOf = !!g();
      else { const short = Math.min(screen.width || Infinity, screen.height || Infinity); const mob = navigator.userAgentData?.mobile ?? /\b(Android|iPhone)\b.*\bMobile\b/.test(navigator.userAgent || ''); phoneOf = mm('(pointer: coarse)') && (short <= 500 || !mm('(any-pointer: fine)') || !!mob); }
    } catch { phoneOf = false; }
  }
  return phoneOf;
}
// (lite: a phone, or a tab reloaded after it was killed)
export const lite = () => !!globalThis.mcLite || isPhone();
export const budget = (phone, desk) => (lite() ? phone : desk);

// (29 Nov) The static city's CPU copies of its geometry: three keeps every attribute's array in memory after the GPU has
// it, ~600 MB in a Hometown town (the road paint ~180 MB, the elevated line ~160, the curbs and island tops ~145, the
// roofs ~85). Nothing reads these meshes on the CPU once built (no raycast or collider uses them: the ground is
// Terrain.heightAt, the raycasts are onto cars and props), so in the lite profile each one's arrays are let go once the
// renderer has uploaded them (its bounds measured first, for culling), a sweep every few seconds catching the meshes
// first drawn later. A geometry with userData.keepCpu keeps its arrays.
export const STATIC_CITY = new Set(['RoadMarkings', 'Elevated', 'SFCurbs', 'SFCurbIslands', 'SFParkLawns', 'PkgRoofs']);
export function freeStaticGeometry(scene, renderer, names = STATIC_CITY) {
  const map = renderer?._attributes?.data;
  if (!scene || !map || typeof map.get !== 'function') return 0;
  let freed = 0;
  const named = (o) => { for (let x = o, i = 0; x && i < 3; x = x.parent, i++) if (names.has(x.name)) return true; return false; };
  const uploaded = (a) => map.get(a)?.version !== undefined;
  scene.traverse((o) => {
    const g = o.geometry;
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !g || g.userData.keepCpu || g.userData.cpuFreed || !named(o)) return;
    const attrs = [...Object.values(g.attributes), ...(g.index ? [g.index] : [])];
    if (!attrs.length || attrs.some((a) => !a.isBufferAttribute || a.usage === 35048 /* DynamicDrawUsage */ || !uploaded(a))) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingBox) g.computeBoundingBox();
    for (const a of attrs) { freed += a.array.byteLength; a.array = new a.array.constructor(0); }
    g.userData.cpuFreed = true;
  });
  return freed;
}
let sweeping = false;
export function sweepStaticGeometry(getScene, getRenderer, every = 5000) {
  if (sweeping || !lite()) return; sweeping = true;
  let total = 0;
  const run = () => { try { total += freeStaticGeometry(getScene(), getRenderer()); globalThis.mcMemFreed = total; } catch (e) { console.warn('[mem] static geometry', e); } };
  setInterval(run, every); setTimeout(run, 1500);
}
