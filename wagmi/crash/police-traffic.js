// Mog City (Goonstown C5.4, the owner's note 25: "replace ALL old police cars with the newer 3D model we imported"): the
// city's own police cruisers in the traffic (cities/sf/js/traffic.js: 1 car in 20, the lofted sedan in the NYPD-style
// livery with its instanced roof bar) drawn as the world's police car (world.policeCar, 'hotel/doug-interceptor': the
// interceptor Doug and Ruiz drive) wherever a world names one. The cars stay the city's: they drive, stop, crash and
// pull over as before (c.skin, the hook coupe-traffic.js uses); only their body is the model's. One clone of the model
// per cruiser (LOD0, its phone copy on a phone; there are 2-4 of them), hidden when the traffic does not draw it that frame. The roof-bar instance
// of the lofted cruiser is not drawn under a skin (traffic.js), the model has its own beacons, strobed here.
// ?copskin=0 keeps the lofted cruisers.
import * as THREE from 'three/webgpu';
import { buildHotelCar, preloadHotelCars, hotelCarLoaded } from '../storyrun/vehicles/hotel-cars.js';

export function installPoliceSkins(W) {
  const TS = W.app?.trafficSystem, def = W.pack?.ok ? W.pack.def : null;
  if (!TS || !TS.cars || !def) return null;
  if (new URLSearchParams(location.search).get('copskin') === '0') return null;
  const name = String(def.policeCar || '');
  if (!/^hotel\//.test(name)) return null;
  const id = name.slice(6), tier = window.NYC?.quality?.tier || 'high', phone = tier === 'phone' || tier === 'low', lod = 0; // (LOD0: the phone copy on a phone, hotel-cars.js; the LODs 1-2 are far proxies, broken up close)
  const cops = TS.cars.filter((v) => v.isNYPD && !v.bus);
  const P = { id, n: cops.length, ready: false, drawn: 0, cars: [] };
  if (!cops.length) return P;
  const scene = W.app.scene, _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  preloadHotelCars([id], { lod }).then(() => {
    if (!hotelCarLoaded(id, lod) && !hotelCarLoaded(id)) return;
    for (const [i, v] of cops.entries()) {
      const car = buildHotelCar(THREE, id, { lod, siren: false });
      if (!car) continue;
      car.group.name = `wagmi-traffic-police-${i}`; car.group.visible = false; car.group.matrixAutoUpdate = false;
      car.group.traverse((m) => { if (m.isMesh) { m.castShadow = !phone; m.receiveShadow = true; } });
      scene.add(car.group);
      // (the patrol keeps its lights dark unless the city's own cruiser would flash: a pursuit's cars are the chase's, not these)
      car.setSiren(false);
      const skin = {
        model: 'police-' + id,
        draw(c, matrix) { P.drawn++; car._seen = true; car.group.matrix.copy(matrix); car.group.matrixWorldNeedsUpdate = true; car.group.visible = true;
          matrix.decompose(_p, _q, _s); const sp = Math.hypot(c.x - (c._px ?? c.x), c.z - (c._pz ?? c.z)); c._px = c.x; c._pz = c.z; car.update(1 / 60, sp * 60); },
        lamps() {},
      };
      v.skin = skin; v.copSkin = car;
      v.bodyW = Math.max(v.bodyW || 0.86, car.hw); v.bodyL = Math.max(v.bodyL || 2.18, car.hl);
      P.cars.push(car);
    }
    P.ready = true;
    console.log(`[police] ${P.cars.length} traffic cruisers drawn as ${id} (lod ${lod})`);
  }).catch((e) => console.warn('[police] traffic skin', e));
  if (TS.update && !TS.update.__copskin) {
    const inner = TS.update;
    const wrapped = function (...a) {
      for (const c of P.cars) c._seen = false;
      P.drawn = 0;
      const r = inner.apply(this, a);
      for (const c of P.cars) if (!c._seen) c.group.visible = false;
      return r;
    };
    wrapped.__copskin = true; TS.update = wrapped;
  }
  P.stats = () => ({ id, n: P.n, skinned: P.cars.length, drawn: P.drawn, ready: P.ready, lod });
  W.copSkins = P;
  return P;
}
