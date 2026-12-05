// Mog City story runner: the `rampage` STEP (Goonstown Story V2.1: "The Goon Squad Rampage", STORY-V2-OUTLINE section 3).
// A short, playable interruption in a car, fail-forward:
//   1. the CUT-IN at the anchor: 3 to 6 s, no walking, the countdown clock hidden (driving only): the crew's act staged on
//      the street (R1, 'smash': the Kastell reverses through Halden & Vane Jewelers' window, Duke loads the trays out of his
//      window, Jay taps the roof twice), its lenses as a cutscene's (the runner's own shot list, R.shots)
//   2. the HAND-OFF to the pursuit: the crew's cars are the pursuit's own (wagmi/pursuit: their collisions with him, the
//      traffic and the street furniture, their smoke), driven by the story (P.script): the Kastell on the AGGRESSOR profile
//      (aggressor.js) along the site's route, Duke at the shooter window firing at tyres and property only (gunner.js, every
//      shot heard); the player plays the event's goal against it (chase | intercept | protect | coverChase); a step's
//      `then` (a pursuit step: R5's heat on Jake) is played after it, the existing `pursuit` step itself
//   3. the CRASH-AND-SWITCH (the owner's amendment 3): the crew crash the Kastell (its run-flats fail at the site's switch
//      point, or it is wrecked sooner) and ditch it for the BLUE OAKTOWN COUPE parked ahead: a second cut-in
//   4. the OUTCOME: flags and costs only (rampage-rules.js outcomeOf), never a fail: the story goes on either way
// Its geometry is the city's (a pack has no coordinates): RAMPAGE_SITES by the step's `anchor`.
//   step: { type: 'rampage', id, anchor: 'market-4th', act: 'smash', car: 'kastell', switchTo: 'goon-blue',
//           crew: ['Jay', 'Duke'], playAs: 'jake', passenger: 'Det. Doug', goal: 'chase', cap: 90,
//           lines: [{ who, text, at: s | 'start' | 'smash' | 'mouth' | 'switch' | 'end' }], outcomes: { kept: {...}, lost: {...} },
//           then: { type: 'pursuit', ... } }
//   runRampage(R, d, t) -> { outcome, flags, stats }        (R: the runner's Hotel Week parts, hwParts)
import * as THREE from 'three/webgpu';
import { normRampage, fitCutin, chaseState, coverState, coverOutcome, interceptState, protectState, outcomeOf, routeLine, offsetAt, CREW_CARS, BAND } from './rampage-rules.js';
import { createAggressor } from './aggressor.js';
import { buildStorefront, placeStorefront, findFrontage } from './storefront-smash.js';
import { dressKastell, roofThump } from './kastell.js';
import { seatIn, unseatFrom } from './robotaxi.js';
import { createGunner } from './gunner.js';
import { wear } from './wardrobe.js';
import { armTo } from '../mission/m3-set.js';
import { createProximity } from './hw-drive-s4.js';
import { preloadHotelCars } from './vehicles/hotel-cars.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const V = () => new THREE.Vector3();
const ARMS = ['upperarm01_', 'lowerarm01_', 'wrist_'];
// (the goons' look, C3.3's robbery goon (hw-world.mts): all black, the slit-mouth black balaclava, round goggles. Jay drives unmasked)
export const GOON_KIT = Object.freeze(['balaclava-black', 'goggles', 'gloves', 'all-black']);
const MASKED = new Set(['Duke', 'Kessler', 'Mercer']);

// the sites, by anchor: world metres (cities/sf: x east, z south), read off the road graph (STOCKTON ST, STOCKTON TUNL,
// MARKET ST, 04TH ST). market: Market St from 3rd toward 4th (a, b) and the store's place along it (u); its north side is
// the store's (north: -z). route: the Kastell's way after the smash: west on Market, right up Stockton the WRONG way
// (one-way south there), through the tunnel; mouth: the tunnel's south portal (Doug's "lost visual"); bore: the tunnel's
// two portals (its floor a straight line between them); crash / coupe: how far along the route past the north portal the
// Kastell is put into the kerb, and where the blue coupe waits
export const RAMPAGE_SITES = {
  'market-4th': {
    city: 'sf',
    market: { a: [-222, 221], b: [-332, 330], u: 0.42 },
    start: { back: 48, right: 3.2 },
    route: [[-332, 330], [-366, 330], [-382, 234], [-398, 128], [-407, 76], [-414, 25], [-423, -29], [-431, -79], [-499, -495], [-514, -593], [-530, -690], [-545, -788], [-561, -886]],
    mouth: [-431, -79], bore: [[-431, -79], [-499, -495]],
    crash: { past: 62, kerb: 4.2 }, coupe: { past: 75, kerb: 3.6 },
    lane: -2.0, room: 5.5,
  },
};

// (C4.3, the owner: "i got STUCK and couldn't move after goon squad robbery" (R2 on Polk). Out of the car mid-event (F),
// the chase went on with him on foot, nothing to do for its 90 s and his car left behind. Every rampage (this file's and
// Act II's, rampage-acts.js): once its event is on and he is at the wheel, he stays there, as on a police ride or a Waymo
// (hw-drive.js: W.carF taken, the touch exit hidden); always given back when the rampage ends, however it ends)
export async function runRampage(R, d0, t) {
  const W = R.W, cm = R.app?.controllerManager, carF0 = W.carF, noExit0 = W.hwNoExit;
  let held = false;
  const iv = setInterval(() => { try { if (!held && W.rampage?.state === 'event' && cm?.activeMode === 'car') { held = true; W.carF = () => true; W.hwNoExit = true; } } catch {} }, 150);
  try { return await runRampage0(R, d0, t); } finally { clearInterval(iv); if (held) { W.carF = carF0; W.hwNoExit = noExit0; } }
}
async function runRampage0(R, d0, t) {
  // (Act II's acts, R2-R5 and the white car: their own sites and cut-ins, rampage-acts.js)
  if (!RAMPAGE_SITES[d0?.anchor]) { const { runActRampage } = await import('./rampage-acts.js'); return runActRampage(R, d0, t); }
  const d = normRampage(d0);
  const { W, app } = R, cm = app.controllerManager, car = W.car, scene = app.scene;
  const site = RAMPAGE_SITES[d.anchor];
  if (!site) { console.warn('[rampage] no site', d.anchor); return { outcome: null }; }
  const phone = !!(window.NYC?.quality?.tier === 'phone' || window.NYC?.quality?.phone);
  const log = []; const note = (...a) => { log.push([+((performance.now() - T0) / 1000).toFixed(2), ...a]); R.M?.()?.log?.push(['rampage', ...a]); };
  const T0 = performance.now();
  const ground = (x, z, mode = 'car') => { const y = cm.getGroundHeight(x, z, mode); return Number.isFinite(y) ? y : 0; };
  W.rampage = { log, site: d.anchor, state: 'prep' };
  document.body.classList.add('rampage-on');
  installCss();
  // ---------------------------------------------------------------- the site's frame
  const A = site.market.a, B = site.market.b, ml = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const west = { x: (B[0] - A[0]) / ml, z: (B[1] - A[1]) / ml };
  const north = { x: west.z, z: -west.x }; // (Market's north side: its normal with -z)
  if (north.z > 0) { north.x *= -1; north.z *= -1; }
  const M = { x: lerp(A[0], B[0], site.market.u), z: lerp(A[1], B[1], site.market.u) };
  const fr = findFrontage(W, { x: M.x, z: M.z, nx: north.x, nz: north.z });
  const walk = Math.max(2, fr.line - fr.kerb), inset = clamp(walk * 0.5, 1.8, 2.6);
  const F = { x: M.x + north.x * (fr.line - inset), z: M.z + north.z * (fr.line - inset) };
  const outH = Math.atan2(-north.x, -north.z);
  note('frontage', { kerb: +fr.kerb.toFixed(1), line: +fr.line.toFixed(1), inset: +inset.toFixed(1) });
  // ---------------------------------------------------------------- the store (R1's destructible)
  const store = buildStorefront(THREE, { name: 'Halden & Vane', sub: 'Jewelers', depth: inset });
  placeStorefront(store, { x: F.x, z: F.z, out: outH, y: ground(F.x, F.z, 'person') });
  store.attach(scene);
  try { const r = app.renderer?.compileAsync?.(store.group, app.cameraSystem.camera, scene); r?.catch?.(() => {}); } catch {}
  const local = (lx, ly, lz) => { const v = V().set(lx, ly, lz); store.group.localToWorld(v); return v; };
  // ---------------------------------------------------------------- the player's car, on Market east of the store
  const wH = Math.atan2(west.x, west.z), rgt = { x: -Math.cos(wH), z: Math.sin(wH) };
  const S0 = { x: M.x - west.x * site.start.back + rgt.x * site.start.right, z: M.z - west.z * site.start.back + rgt.z * site.start.right };
  if (Math.hypot(car.position.x - S0.x, car.position.z - S0.z) > 30 || cm.activeMode !== 'car') R.putPlayer({ x: S0.x, z: S0.z, heading: wH, name: 'Market St' }, 'car');
  car.speed = 0; app.cameraSystem.resetForTeleport?.();
  // (his passenger: Det. Doug beside him, coaching; the worn model's own seat)
  let passenger = null;
  if (d.passenger) { try { const st = car.roadster?.__worn, w = st?.rigs?.[st.id], hc = w?.hotel; if (hc?.group) { const seats = {}; hc.group.updateMatrixWorld(true); for (const [k, o] of Object.entries(hc.seats || {})) if (o) { const v = o.getWorldPosition(V()); hc.group.worldToLocal(v); seats[k] = [v.x, v.y, v.z]; } if (seats.passenger) passenger = await seatIn(R, hc.group, R.castName(d.passenger), seats.passenger); if (passenger) noGaze(passenger); } } catch (e) { console.warn('[rampage] passenger', e); } }
  // ---------------------------------------------------------------- the crew's cars: the pursuit's own
  const kModel = CREW_CARS[d.car], cModel = d.switchTo ? CREW_CARS[d.switchTo] : null;
  try { await preloadHotelCars([kModel, cModel].filter(Boolean).map((m) => m.replace(/^hotel\//, ''))); } catch (e) { console.warn('[rampage] crew cars', e); }
  const pu = W.pursuit; if (!pu?.start) { console.warn('[rampage] no pursuit'); return { outcome: null }; }
  const preH = outH; // (nose to the street before it reverses in)
  const winX = store.window.x;
  const chase = pu.start({ heat: 1, kind: 'suits', count: cModel ? 2 : 1, lose: false, plain: true, models: [kModel, ...(cModel ? [cModel] : [])], from: { x: F.x - north.x * 10, z: F.z - north.z * 10 }, calm: 1e6, reinforce: false });
  if (!chase) { console.warn('[rampage] pursuit did not start'); return { outcome: null }; }
  W.rampage.chase = chase;
  const Pk = chase.car(0), Pc = cModel ? chase.car(1) : null;
  if (!Pk) { chase.stop(); return { outcome: null }; }
  Pk.spare = true; Pk.hp = 1e6; Pk.scriptPose = true;
  // (the HARD RULE for the crowd's side of it (V2.2): the crew's cars registered with the street, so the people on foot dodge
  // them and are kept outside their bodies as round Dan's car: wagmi/street addMover)
  const unmovers = [Pk, ...(Pc ? [Pc] : [])].map((P) => moverOf(W, P)).filter(Boolean);
  // (a set piece's car is never respawned round him by the chase's far rule (pursuit step: farT > 5 s): its script holds it)
  const hold = (P) => { P.farT = -1e6; };
  const K = dressKastell(THREE, Pk, { phone }) || { stage: 0, hit() {}, flat() {}, fail() {}, marks: {}, setStage() {} };
  W.rampage.kastell = K;
  // (its glass without transmission, as the Hyde Street Jump's crew: a transmissive glass mid-pass drops frames in WebGPU)
  unglass(Pk.group); if (Pc) unglass(Pc.group);
  // the Kastell's pose before the smash: nose out at the kerb in front of window A, rear to the glass
  const hl = Pk.hl || 2.4, rearIn = Math.min(1.5, inset - 0.5);
  const inAt = local(winX, 0, -rearIn + hl), outAt = local(winX, 0, -rearIn + hl + 6.8);
  Object.assign(Pk, { x: outAt.x, z: outAt.z, h: preH, y: ground(outAt.x, outAt.z), speed: 0, pitch: 0, roll: 0, vx: 0, vz: 0 });
  Pk.script = (P, dt) => { hold(P); }; // (held where it stands until the cut-in moves it)
  W.rampage.debug = { F, outH, inAt: [inAt.x, inAt.z], outAt: [outAt.x, outAt.z], hl, rearIn, winX };
  // the blue coupe: parked at the kerb past the tunnel, out of sight until the switch
  const bore0 = site.bore[0], bore1 = site.bore[1];
  const routePts = [[outAt.x - north.x * 3, outAt.z - north.z * 3], [M.x + west.x * 16 - north.x * 2, M.z + west.z * 16 - north.z * 2], ...site.route];
  const route = routeLine(routePts);
  W.rampage.route = route;
  const sMouth = route.nearest(site.mouth[0], site.mouth[1]), sNorth = route.nearest(bore1[0], bore1[1]);
  const yM = ground(bore0[0], bore0[1]), yN = ground(bore1[0], bore1[1]);
  const yOf = (x, z, s) => (s > sMouth + 4 && s < sNorth - 4 ? lerp(yM, yN, (s - sMouth) / Math.max(1, sNorth - sMouth)) : null);
  const crashS = sNorth + site.crash.past, coupeS = sNorth + site.coupe.past;
  const coupeAt = offsetAt(route, coupeS, -site.coupe.kerb);
  if (Pc) { Object.assign(Pc, { x: coupeAt.x, z: coupeAt.z, h: coupeAt.h, y: ground(coupeAt.x, coupeAt.z), speed: 0, pitch: 0, roll: 0 }); Pc.spare = true; Pc.hp = 1e6; Pc.scriptPose = true; Pc.script = (P) => { hold(P); }; }
  // ---------------------------------------------------------------- the crew, seated
  const figs = {};
  const crew = d.crew.map((n) => R.castName(n) || n);
  const kMarks = K.marks || {};
  const seatCrew = async (P, marks, order) => {
    for (const [who, mark, wheel] of order) {
      if (!who || !mark) continue;
      const f = await seatIn(R, P.group, who, mark, 0, wheel).catch(() => null);
      if (!f) { note('seat-missing', who); continue; }
      figs[who] = f; noGaze(f); if (MASKED.has(who)) for (const k of GOON_KIT) try { wear(f, k, true); } catch {}
      if (who === 'Jay') { /* (Jay drives unmasked: the outline) */ }
    }
  };
  await seatCrew(Pk, kMarks, [[crew[0], kMarks.driver, true], [crew[1], kMarks.rear, false], [crew[2], kMarks.passenger, false]]);
  note('crew', Object.keys(figs));
  W.rampage.figs = () => ({ ...figs, ...(passenger ? { [R.castName(d.passenger)]: passenger } : {}) });
  // ---------------------------------------------------------------- the arms: Duke's reach, Jay's taps (over the clip)
  const reach = { who: crew[1], to: null, k: 0, want: 0 }, taps = { who: crew[0], t: -1, k: 0 };
  const posts = [];
  const armPost = (f, side, fn) => { if (!f) return; const p0 = f.post; f.post = (dt) => { try { p0?.(dt); } catch {} try { fn(dt); } catch {} }; posts.push([f, p0]); };
  const dk = figs[reach.who];
  armPost(dk, 'R', (dt) => {
    reach.k += (reach.want - reach.k) * Math.min(1, dt * 10);
    if (reach.k < 0.02 || !reach.to || !dk.bones) return;
    const B = dk.bones, sh = B[ARMS[0] + 'R']; if (!sh) return;
    dk.root.updateMatrixWorld(true); const a = sh.getWorldPosition(V()), to = reach.to(), dir = to.clone().sub(a);
    const L = Math.min(0.62, dir.length()); dir.normalize();
    const hand = a.clone().addScaledVector(dir, L), pole = a.clone().add(V().set(0, -0.4, 0));
    armTo(B, 'R', hand, pole, reach.k, ARMS);
  });
  const jy = figs[taps.who];
  armPost(jy, 'L', (dt) => {
    const on = taps.t >= 0 && performance.now() - taps.t < 900;
    taps.k += ((on ? 1 : 0) - taps.k) * Math.min(1, dt * 12);
    if (taps.k < 0.02 || !jy.bones) return;
    const B = jy.bones, sh = B[ARMS[0] + 'L']; if (!sh) return;
    // (his hand out of his window onto the roof's edge above it, patting: down on each tap)
    Pk.group.updateMatrixWorld(true);
    const u = (performance.now() - taps.t) / 1000, pat = Math.max(0, Math.sin(u * Math.PI / 0.28)) * 0.07;
    const roofEdge = V().set((Pk.hw || 1) + 0.05, (Pk.roof || 1.95) + 0.02 - pat, (kMarks.driver?.[2] || 0.2) + 0.1); Pk.group.localToWorld(roofEdge);
    armTo(B, 'L', roofEdge, sh.getWorldPosition(V()).add(V().set(0, -0.3, 0)), taps.k, ARMS);
  });
  const tapTwice = (why) => { taps.t = performance.now(); roofThump(W, 0.8); setTimeout(() => roofThump(W, 0.8), 280); K.taps = (K.taps || 0) + 1; note('taps', why); };
  // (the kerb in front of the store and the Kastell's way out kept clear: the traffic's hold zone (nothing placed or parked
  // in it) and any parked car standing in it taken off the street, as a ride's kerb is (hw-drive.js clearKerbs))
  const TS = app.trafficSystem, zone = [];
  for (let k = -6; k <= 16; k += 4) { const c = local(winX, 0, k); zone.push({ minX: c.x - 6, maxX: c.x + 6, minZ: c.z - 6, maxZ: c.z + 6 }); }
  let held = false; const rects0 = [...(TS?.__rects || [])];
  try { if (TS?.hold) { TS.hold([...rects0, ...zone]); held = true; } let n = 0; for (const v of TS?.parked || []) if (v.placed && !v.taken && zone.some((r) => v.x > r.minX - 2 && v.x < r.maxX + 2 && v.z > r.minZ - 2 && v.z < r.maxZ + 2)) { try { if (TS.take(v)) n++; } catch {} } note('kerb-clear', n); } catch (e) { console.warn('[rampage] kerb', e); }
  const unhold = () => { if (held) { held = false; try { TS.hold(rects0); } catch {} } };
  // ---------------------------------------------------------------- 1. the cut-in at the anchor
  W.rampage.state = 'cutin';
  const L0 = local(winX, 1.3, 0), Lcar = () => V().set(Pk.x, (Pk.y || 0) + 1.3, Pk.z);
  const cam = (lx, ly, lz) => { const v = local(lx, 0, lz); return [v.x, ground(v.x, v.z, 'person') + ly, v.z]; };
  const rearWin = () => { const v = V().set(-(Pk.hw || 1) - 0.15, 1.45, (K.window?.z0 != null ? (K.window.z0 + K.window.z1) / 2 : -0.6)); Pk.group.updateMatrixWorld(true); return Pk.group.localToWorld(v); };
  const shots = fitCutin([
    { id: 'smash', dur: 2.1, cam: cam(winX + 7.5, 1.0, 12.5), look: [L0.x, L0.y - 0.2, L0.z], fov: 40 },
    { id: 'loot', dur: 1.7, cam: cam(winX - 4.2, 1.55, 3.4), look: (() => { const v = local(winX - 1.6, 1.25, 0.6); return [v.x, v.y, v.z]; })(), fov: 38 },
    { id: 'taps', dur: 1.4, cam: cam(winX + 3.4, 2.4, 6.8), look: (() => { const v = local(winX + 0.9, 1.9, 2.6); return [v.x, v.y, v.z]; })(), fov: 40 },
  ]);
  const cut = { t0: 0, smashed: false, took: 0, tapped: false, out: false };
  const lineAt = (mark) => d.lines.filter((l) => l.at === mark);
  // (every line the story's own voiced way (runner say: its clip if it has one, the radio's sound on a radio bark); no
  // subtitle in the default view (the owner: subtitles off, Pause > Settings turns them on); ?devlines=1 shows a small
  // dev tag with an unrecorded placeholder's words)
  const speak = (l) => { devTag(l); return R.sayLine(R.castName(l.who) || l.who, l.text, t, l.radio ? { radio: true } : {}).catch(() => {}); };
  const sayLines = (mark) => { for (const l of lineAt(mark)) speak(l); };
  const tStart = (shots[0].dur), tLoot = shots[0].dur + shots[1].dur;
  Pk.script = (P, dt) => {
    hold(P);
    const u = (performance.now() - cut.t0) / 1000;
    if (u < 0.25) return;
    if (!cut.out) {
      // (backward, fast, through the glass: its speed up to 7 m/s, the glass at the car's rear)
      const target = inAt, dx = target.x - P.x, dz = target.z - P.z, dist = Math.hypot(dx, dz);
      const v = dist > 0.05 ? Math.min(7.5, Math.max(1, dist * 3.2)) : 0;
      if (dist > 0.05) { P.x += dx / dist * Math.min(dist, v * dt); P.z += dz / dist * Math.min(dist, v * dt); }
      P.speed = -v; P.y = ground(P.x, P.z, 'person');
      // (the glass meets its rear bumper: the smash)
      const back = V().set(P.x - Math.sin(P.h) * hl, 0, P.z - Math.cos(P.h) * hl), q = store.group.worldToLocal(back.clone());
      if (!cut.smashed && q.z < 0.1) { cut.smashed = true; store.smash(W, { dir: [north.x, north.z], phone, speed: 7 }); try { W.crash?.bank?.hit?.({ pos: [back.x, 0.8, back.z], vol: 1.1 }); } catch {} try { W.crash?.jolt?.(0.35, north.x, north.z); } catch {} K.hit(back.x, back.z, 8); note('smash'); sayLines('smash'); }
      P.pitch = lerp(P.pitch, dist > 0.3 ? 0.03 : 0, dt * 6);
      // (the trays: Duke's arm to each in turn, carried in at his window)
      if (u > tStart + 0.1 && cut.took < 3) {
        const i = cut.took, at = tStart + 0.15 + i * 0.48;
        if (u > at && !cut[`t${i}`]) {
          cut[`t${i}`] = true; cut.took++;
          const tr = store.trays[[0, 1, 4][i]] || store.trays[i]; reach.to = () => (tr?.g ? tr.g.getWorldPosition(V()) : rearWin()); reach.want = 1;
          store.takeTray([0, 1, 4][i], () => rearWin().add(V().set(0, -0.15, 0)), 0.42).then(() => { reach.want = cut.took >= 3 ? 0 : reach.want; });
        }
      }
      if (u > tLoot + 0.2 && !cut.tapped) { cut.tapped = true; reach.want = 0; tapTwice('smash'); }
      if (u > tLoot + 0.85) { cut.out = true; note('out'); }
    } else {
      // (out of the window and away: forward, hard; never into a person on the sidewalk (the HARD RULE): stood still
      // while one is in its way, the rest hurried off it)
      let blocked = false;
      try { const C = W.street?.crowd; for (const o of C?.around?.(P.x, P.z, 9, []) || []) { const dx = o.x - P.x, dz = o.z - P.z, al = dx * Math.sin(P.h) + dz * Math.cos(P.h), la = Math.abs(dx * Math.cos(P.h) - dz * Math.sin(P.h)); if (al > -hl && al < hl + 3.5 && la < (Pk.hw || 1) + 0.9) { blocked = true; C.scare?.(o, P.x, P.z, 4); C.aside?.(o, P.x, P.z); } } } catch {}
      if (blocked) { P.speed = 0; cut.held = (cut.held || 0) + 1; return; }
      P.speed = Math.min(14, (P.speed > 0 ? P.speed : 0) + 16 * dt);
      P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
    }
    try { P.update?.(dt, P.speed); } catch {}
  };
  R.juice?.alert?.('Market St', { sub: 'Halden & Vane Jewelers', tone: 'red', sting: 'up', secs: 1.6 });
  cut.t0 = performance.now();
  try { const C = W.street?.crowd, c0 = local(winX, 0, 3); for (const o of C?.around?.(c0.x, c0.z, 16, []) || []) { C.scare?.(o, c0.x, c0.z, 6); C.aside?.(o, c0.x, c0.z); } } catch {}
  try { await R.shots(shots, t); } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[rampage] cut-in', e); }
  // (a skipped cut-in: its end state at once)
  if (!cut.smashed) { cut.smashed = true; store.smash(W, { dir: [north.x, north.z], phone }); }
  for (let i = 0; i < store.trays.length; i++) if (!store.trays[i].taken && i < 2) { store.trays[i].taken = true; store.trays[i].g.visible = false; }
  if (!cut.tapped) { cut.tapped = true; tapTwice('smash'); }
  W.cutin = false; setTimeout(unhold, 3000);
  note('cutin-done', +((performance.now() - cut.t0) / 1000).toFixed(2));
  // ---------------------------------------------------------------- 2. the event: the aggressor ahead of him
  W.rampage.state = 'event';
  const agg = createAggressor(R, { P: Pk, route, target: () => car, lane: site.lane, room: site.room, phone, yOf,
    onTap: (why) => tapTwice(why),
    onRam: (r) => {
      try { K.hit(r.x, r.z, Math.min(16, r.speed * 0.6)); } catch {} note(r.side ? 'swipe' : 'ram', Math.round(r.speed));
      // (sparks and bits off the push bar: its nose, or the flank that swiped)
      try { const fx = Math.sin(Pk.h), fz = Math.cos(Pk.h), bx = Pk.x + fx * (hl + 0.2), bz = Pk.z + fz * (hl + 0.2), F3 = W.crash?.fx;
        F3?.spark?.(r.side ? r.x : bx, 0.55, r.side ? r.z : bz, fx, fz, phone ? 24 : 70, 9); F3?.bits?.(r.x, 0.8, r.z, fx * 5, fz * 5, phone ? 10 : 30, 'plastic'); F3?.bits?.(r.x, 0.9, r.z, fx * 4, fz * 4, phone ? 6 : 18, 'glass'); } catch {}
      // (a close lens on it for a beat: the crash director's own cut, at the game's own pace (no slow motion: that is the
      // player's, boost and a major hit), at most one every 12 s)
      const nowT = performance.now();
      if (nowT - (closeT || 0) > 12000) { closeT = nowT; try { W.crash?.director?.cue?.({ name: 'kastell-ram', subject: { x: Pk.x, z: Pk.z }, track: Pk, shots: ['side', 'lowside', 'wide'], target: 1, hold: 1.5, len: 1.4 }); note('close-lens'); } catch {} }
    } });
  let closeT = 0;
  W.rampage.aggressor = agg;
  Pk.s = route.nearest(Pk.x, Pk.z);
  Pk.script = (P, dt) => { hold(P); agg.script(P, dt); };
  agg.mode('lead');
  // (his rams on it: its own damage states and run-flats; Mandi's tyres (a gunner in another event) the same)
  chase.on('hit', ({ speed, car: P }) => { if (P === Pk) { const st = K.hit(Pk.x, Pk.z, speed); note('hit', Math.round(speed), st); } });
  const shoot0 = chase.shoot.bind(chase);
  chase.shoot = (i, o) => { const r = shoot0(i, o); if (i === 0 && r) { const c = ['FL', 'FR', 'BL', 'BR'][Math.floor(Math.random() * 4)]; K.flat(c); note('flat', c); } return r; };
  // (Duke at the shooter window: tyres and property only, every shot heard)
  const proxyCar = { position: V(), heading: 0 };
  const targets = { view: () => {
    const cars = [];
    // (his car's tyres: the front ones, low; never at a person: no cast or crowd figure is ever a target)
    const h = car.heading, fx = Math.sin(h), fz = Math.cos(h);
    cars.push({ i: 99, x: car.position.x + fx * 1.4 + Math.cos(h) * 0.9, z: car.position.z + fz * 1.4 - Math.sin(h) * 0.9, wrecked: false });
    return { cars };
  } };
  let gunner = null, gunShots = 0, dukeT = performance.now();
  if (!dk) note('gunner', 'no Duke seated');
  if (dk && d.act !== 'ram') try { gunner = createGunner(R, { fig: dk, car: proxyCar, chase: () => targets, side: 'R', who: crew[1], auto: true, every: phone ? 3.0 : 2.2, max: 10, range: 38, hp: 0, phone, flashScale: 0.95 }); } catch (e) { console.warn('[rampage] gunner', e); }
  const syncProxy = () => { proxyCar.position.set(Pk.x, Pk.y || 0, Pk.z); proxyCar.heading = Pk.h; };
  const prox = d.goal === 'chase' ? createProximity(W, 'Kastell', () => (Pk.gone ? Infinity : Math.hypot(Pk.x - car.position.x, Pk.z - car.position.z))) : null;
  R.ui?.objective?.(R.parts ? R.parts(d.objective || (d.goal === 'chase' ? 'Stay on the **Kastell**.' : d.goal === 'coverChase' ? 'Stay with them. **Not too close.**' : d.goal === 'protect' ? 'Stop the **Kastell**.' : 'Get the **Kastell**.'), 'red') : null);
  sayLines('start');
  // the timed lines (s from the event's start), each once
  const timed = d.lines.filter((l) => typeof l.at === 'number').sort((a, b) => a.at - b.at);
  const ev0 = performance.now(); let ti = 0;
  const St = {}; let result = null, mouthSaid = false;
  const sMeOf = () => route.nearest(car.position.x, car.position.z, Pk.s, 200);
  try {
    await R.wait(() => {
      syncProxy();
      // (Duke's rhythm kept whatever the body's per-frame hook does (on a phone his arm's hook may not run, so the gunner
      // never came up to aim: 0 shots): a shot at a target in his arc each `every` s, the gunner's own fire)
      if (gunner && performance.now() - (dukeT || 0) > (phone ? 3000 : 2200) * 1.3) { const c = gunner.target?.(); if (c && performance.now() - (gunner.lastAt || 0) > 900) { const n0 = gunner.shots; gunner.fire(c); if (gunner.shots > n0) dukeT = performance.now(); } else dukeT = performance.now() - 1500; }
      const el = (performance.now() - ev0) / 1000;
      while (ti < timed.length && el >= timed[ti].at) { speak(timed[ti++]); }
      const dist = Math.hypot(Pk.x - car.position.x, Pk.z - car.position.z);
      W.rampage.dist = Math.round(dist);
      if (d.goal === 'chase') { const c = chaseState(St, dist, 1 / 60); W.rampage.band = c.state; }
      else if (d.goal === 'coverChase') { const c = coverState(St, dist, 1 / 60); if (c.call === 'dispatch') speak({ who: 'Dispatch', text: 'Four-David, confirm your location.', radio: true }); if (c.call === 'jay') speak({ who: crew[0], text: 'You trying to catch me, Doug?', radio: true }); }
      else if (d.goal === 'intercept') interceptState(St, { dist, hits: K.hits || 0, stage: K.stage || 0 });
      else if (d.goal === 'protect') protectState(St, { distToGuard: Infinity, speed: Pk.speed, dt: 1 / 60 });
      // (the mouth: the Kastell into the tunnel with him behind it: Doug's line, then it is out of their hands)
      if (!mouthSaid && Pk.s >= sMouth - 2) { mouthSaid = true; note('mouth', Math.round(dist)); W.rampage.mouthDist = Math.round(dist); sayLines('mouth'); agg.mode('run'); }
      if (mouthSaid && (performance.now() - (St.mouthT ||= performance.now())) > (d.afterMouth ?? 3.2) * 1000) return true;
      // (wrecked sooner by him: it limps on (run-flats); the cap: the event ends where it is)
      if (el > d.cap) { note('cap'); return true; }
      return false;
    }, t);
  } finally { prox?.stop(); R.ui?.objective?.(null); }
  // ---------------------------------------------------------------- 3. the crash-and-switch
  if (Pc && d.switchTo) {
    W.rampage.state = 'switch';
    gunner?.stop?.();
    // (put it on its way out of the tunnel's north portal, past where he can see, the coupe ahead at the kerb)
    // (C4.3, the owner's R1 cameo: from 22 m out, not 34, so it hits the pole inside the crash shot, not on the cut)
    const s0 = Math.max(Pk.s, crashS - 22), p0 = offsetAt(route, s0, site.lane);
    Object.assign(Pk, { x: p0.x, z: p0.z, h: p0.h, s: s0, y: ground(p0.x, p0.z), speed: 19 });
    gunShots = gunner?.shots || 0;
    K.fail(); note('run-flats failed');
    const crashAt = offsetAt(route, crashS, -site.crash.kerb), coupe = Pc;
    // (what it hits: a street-light pole at the kerb, which goes over, and the hydrant beside it, which bursts: water, never fire)
    const pole = new THREE.Group(); pole.name = 'rampage-pole';
    { const pm = new THREE.MeshStandardMaterial({ color: '#3A3D40', roughness: 0.6, metalness: 0.6 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.5, 10), pm); c.position.y = 3.25; c.castShadow = true; pole.add(c);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.6), pm); arm.position.set(0, 6.4, 0.7); pole.add(arm); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.5), new THREE.MeshStandardMaterial({ color: '#D8D2C0', emissive: '#FFE7B0', emissiveIntensity: 0.6 })); lamp.position.set(0, 6.32, 1.45); pole.add(lamp); }
    const poleAt = offsetAt(route, crashS + 1.6, -site.crash.kerb - 1.3);
    pole.position.set(poleAt.x, ground(poleAt.x, poleAt.z, 'person'), poleAt.z); pole.rotation.y = poleAt.h - Math.PI / 2; scene.add(pole);
    let poleFall = -1;
    const sw = { t0: 0, hit: false, moved: false, gone: false };
    Pk.script = (P, dt) => {
      hold(P);
      try { K.wrecked?.update?.(dt); } catch {}
      if (poleFall >= 0 && poleFall < 1) { poleFall = Math.min(1, poleFall + dt * 1.6); pole.rotation.z = -poleFall * poleFall * 1.45; }
      if (sw.hit) { P.speed = Math.max(0, P.speed - 30 * dt); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); P.roll = lerp(P.roll, 0.07, dt * 4); P.pitch = lerp(P.pitch, 0.05, dt * 4); return; }
      const dx = crashAt.x - P.x, dz = crashAt.z - P.z, dist = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz); P.h += clamp(Math.atan2(Math.sin(want - P.h), Math.cos(want - P.h)), -1.6 * dt, 1.6 * dt);
      P.speed = Math.max(14, P.speed - 2 * dt); P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z);
      P.roll = lerp(P.roll, 0.05 * Math.sin(performance.now() / 70), dt * 8); // (the shredded tyres: it shimmies)
      try { if (Math.random() < 0.5) W.crash?.fx?.spark?.(P.x - Math.sin(P.h) * 1.4, 0.2, P.z - Math.cos(P.h) * 1.4, -Math.sin(P.h), -Math.cos(P.h), phone ? 2 : 5, 5); } catch {}
      if (dist < 2.2) {
        sw.hit = true; note('crash');
        try { K.hit(P.x + Math.sin(P.h) * hl, P.z + Math.cos(P.h) * hl, 22); K.setStage(3); } catch {}
        try { W.crash?.bank?.beat?.(34, [P.x, 0.7, P.z], { roll: false }); } catch { try { W.crash?.bank?.hit?.({ pos: [P.x, 0.7, P.z], vol: 1.2 }); } catch {} }
        try { W.crash?.director?.parts?.burst?.(null, P.x + Math.sin(P.h) * hl, P.z + Math.cos(P.h) * hl, 30, [Math.sin(P.h), Math.cos(P.h)]); } catch {}
        try { W.crash?.fx?.bits?.(P.x, 1.0, P.z, Math.sin(P.h) * 5, Math.cos(P.h) * 5, phone ? 14 : 40, 'glass'); W.crash?.fx?.spark?.(P.x, 0.5, P.z, Math.sin(P.h), Math.cos(P.h), phone ? 16 : 50, 10); } catch {}
        // (smoke from under its bonnet, the pursuit's own wreck smoke: never fire)
        P.wrecked = true; P.smoke = Math.max(P.smoke || 0, 1);
        try { K.wreck?.(W); } catch (e) { console.warn('[rampage] wreck look', e); }
        // (the pole goes over, the hydrant bursts; it slews round off the blow)
        poleFall = 0; P.h += 0.35;
        try { W.crash?.fx?.hydrant?.(poleAt.x + Math.sin(P.h) * 0.6, ground(poleAt.x, poleAt.z, 'person'), poleAt.z + Math.cos(P.h) * 0.6, 12); } catch {}
        try { W.crash?.jolt?.(0.5, Math.sin(P.h), Math.cos(P.h)); } catch {}
      }
      try { P.update?.(dt, P.speed); } catch {}
    };
    coupe.script = (P, dt) => {
      hold(P);
      if (!sw.moved) return;
      P.speed = Math.min(26, P.speed + 11 * dt); P.s = route.nearest(P.x, P.z, P.s ?? coupeS, 30);
      const aim = offsetAt(route, (P.s || coupeS) + 9, site.lane), want = Math.atan2(aim.x - P.x, aim.z - P.z);
      P.h += clamp(Math.atan2(Math.sin(want - P.h), Math.cos(want - P.h)), -1.8 * dt, 1.8 * dt);
      P.x += Math.sin(P.h) * P.speed * dt; P.z += Math.cos(P.h) * P.speed * dt; P.y = ground(P.x, P.z); P.pitch = lerp(P.pitch, -0.03, dt * 5);
      try { P.update?.(dt, P.speed); } catch {}
    };
    const c0 = offsetAt(route, crashS + 11, site.lane + 4.0), c1 = offsetAt(route, coupeS + 10, site.lane + 6.5), c2 = offsetAt(route, coupeS - 12, -site.coupe.kerb + 1.6);
    const gy = (p) => ground(p.x, p.z, 'person');
    const sshots = fitCutin([
      { id: 'crash', keep: true, dur: 2.6, cam: [c0.x, gy(c0) + 1.1, c0.z], look: [lerp(crashAt.x, p0.x, 0.15), gy(crashAt) + 1.1, lerp(crashAt.z, p0.z, 0.15)], fov: 42 },
      // (one composed frame, from the far lane and a little up: the wrecked Kastell, the crew running for the blue coupe, and
      // the coupe pulling away past the lens; the street's asphalt kept to the frame's lower third)
      // (C4.3: both kept from the pace rule's wordless-shot cap (it had cut the pair to 3 s: the crash on the cut, the
      // coupe never seen leaving); held 3.6 s so the blue Oaktown is seen pulling away (its debut), the look up so the shaded asphalt, which the
      // cut-in grade takes to black, is less of the frame)
      { id: 'ditch', keep: true, dur: 3.6, cam: [c1.x, gy(c1) + 2.1, c1.z], look: [lerp(crashAt.x, coupeAt.x, 0.5), gy(crashAt) + 1.15, lerp(crashAt.z, coupeAt.z, 0.5)], fov: 50 },
    ]);
    // (the CREW RUN for it: on the cut to the second shot they are out of the wreck at its doors, running for the blue
    // coupe in the frame (a cut-in: no walking is the player's rule); on the cut to the third they are in it and it goes)
    const tDitch = sshots[0].dur, RUN_SECS = 1.35;
    const runners = [];
    const toW = (P, lx, lz) => { const v = V().set(lx, 0, lz); P.group.updateMatrixWorld(true); return P.group.localToWorld(v); };
    const runTick = () => {
      if (!runners.length) return; const now = performance.now();
      for (const r of runners) { const u = clamp((now - r.t0) / (r.secs * 1000), 0, 1), f = r.f; const x = lerp(r.a.x, r.b.x, u), z = lerp(r.a.z, r.b.z, u);
        f.root.position.set(x, ground(x, z, 'person'), z); f.root.rotation.y = r.h; f.heading = r.h; }
      if (runners.length && !sw.seated) requestAnimationFrame(runTick);
    };
    const mover = setInterval(async () => {
      const u = sw.t0 ? (performance.now() - sw.t0) / 1000 : 0;
      if (!sw.ran && u >= tDitch - 0.05) {
        sw.ran = true;
        try { for (const k of ['L', 'R']) Pk.rs?.setDoor?.(k, 1); } catch {}
        const hw0 = Pk.hw || 1, cHw = coupe.hw || 0.95;
        const plan = [[crew[0], [hw0 + 0.5, 0.3], [cHw + 0.6, 0.2]], [crew[1], [-hw0 - 0.5, -0.9], [-cHw - 0.6, 0.2]]];
        for (const [who, [ax, az], [bx, bz]] of plan) {
          const f = figs[who]; if (!f) continue;
          const P0 = f.post; f.post = null; unseatFrom(R, f); f.post = P0;
          try { R.cast?.show?.(who); } catch {}
          f.root.visible = true; try { scene.attach(f.root); } catch {}
          const a = toW(Pk, ax, az), b = toW(coupe, bx, bz), h = Math.atan2(b.x - a.x, b.z - a.z);
          try { f.play?.('run') || f.play?.('jog') || f.play?.('walk'); } catch {}
          runners.push({ f, a, b, h, t0: performance.now(), secs: RUN_SECS });
        }
        requestAnimationFrame(runTick); note('crew-run', runners.length);
      }
      if (sw.ran && !sw.moved && u >= tDitch + RUN_SECS) {
        sw.moved = true; sw.seated = true; clearInterval(mover);
        try { const cs = {}; coupe.group.updateMatrixWorld(true); for (const [k, o] of Object.entries(coupe.seats || {})) if (o) { const v = o.getWorldPosition(V()); coupe.group.worldToLocal(v); cs[k] = [v.x, v.y, v.z]; }
          for (const r of runners) { try { r.f.play?.('sit'); } catch {} }
          for (const k of Object.keys(figs)) delete figs[k];
          await seatCrew(coupe, cs, [[crew[0], cs.driver, true], [crew[1], cs.passenger, false]]);
        } catch (e) { console.warn('[rampage] switch seats', e); }
        note('switched', 'goon-blue'); W.rampage.switched = true;
        sayLines('switch');
      }
    }, 30);
    sw.t0 = performance.now();
    try { await R.shots(sshots, t); } catch (e) { if (e && e.name === 'Fail') throw e; console.warn('[rampage] switch cut-in', e); }
    clearInterval(mover); if (!sw.moved) { sw.moved = true; W.rampage.switched = true; }
    note('switch-done', +((performance.now() - sw.t0) / 1000).toFixed(2));
  }
  // ---------------------------------------------------------------- 4. the outcome: flags and costs, never a fail
  W.rampage.state = 'outcome';
  const res = d.goal === 'chase' ? (St.lost ? 'lost' : 'kept') : d.goal === 'coverChase' ? coverOutcome(St) : d.goal === 'intercept' ? (St.stopped ? 'stopped' : 'escaped') : (St.boxed ? 'boxed' : 'through');
  const out = outcomeOf(d, res);
  try { const st = R.M?.()?.state; if (st) { st.flags = st.flags || {}; for (const f of out.flags) st.flags[f] = true; for (const [m, v] of Object.entries(out.meters)) { if (R.applySet) R.applySet({ meters: { [m]: { add: v } } }); } } } catch (e) { console.warn('[rampage] outcome', e); }
  note('outcome', out.key, out.flags);
  sayLines('end');
  if (out.line) speak(out.line);
  const stats = { ...agg.stats(), stage: K.stage, hits: K.hits || 0, taps: K.taps || 0, flats: [...(K.flats || [])], gunner: { shots: Math.max(gunShots, gunner?.shots || 0) }, mouthDist: W.rampage.mouthDist ?? null, cutin: shots.map((s) => [s.id, s.dur]) };
  W.rampage.stats = stats; W.rampage.outcome = out;
  // ---------------------------------------------------------------- the hand-off after it: the existing pursuit step
  gunner?.stop?.();
  for (const [f, p0] of posts) { if (f) f.post = p0; }
  for (const f of Object.values(figs)) try { giveGaze(f); unseatFrom(R, f); } catch {}
  if (passenger) try { giveGaze(passenger); unseatFrom(R, passenger); } catch {}
  try { chase.stop(); } catch {}
  for (const u of unmovers) try { u(); } catch {}
  document.body.classList.remove('rampage-on');
  W.rampage.state = 'done';
  if (d.keepStore !== true) setTimeout(() => { try { store.dispose(); } catch {} try { scene.getObjectByName('rampage-pole')?.removeFromParent(); } catch {} }, 20000);
  else W.rampage.store = store;
  if (d.then && typeof d.then === 'object' && d.then.type === 'pursuit' && R.run) { note('then', 'pursuit'); await R.run(d.then, t); }
  return { outcome: out.key, flags: out.flags, stats };
}

/** a crew car registered with the street's crowd (a story car on a script: kept clear of, dodged) -> remove() */
export function moverOf(W, P) {
  if (!P || !W.street?.addMover) return null;
  return W.street.addMover(() => (P.gone || P.group?.visible === false ? null : { x: P.x, z: P.z, h: P.h, speed: P.speed || 0, hx: P.hw || 1, z0: -(P.hl || 2.4), z1: P.hl || 2.4 }));
}
// (the crew and the passenger keep their heads to the clip's way in the cut-ins: the runner's shot gaze would turn every
// cast member's head to the hero (48 m behind them) up to the neck's limit. Given back when they leave the car)
export function noGaze(f) { try { Object.defineProperty(f, 'gaze', { configurable: true, get: () => null, set: () => {} }); } catch {} }
export function giveGaze(f) { try { delete f.gaze; f.gaze = null; } catch {} }
export function unglass(g) {
  if (!g?.traverse) return;
  g.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const one = (m) => { if (!m || !(m.transmission > 0)) return m; const c = m.clone(); c.transmission = 0; c.transparent = true; c.opacity = Math.min(m.opacity ?? 1, 0.42); c.depthWrite = false; return c; };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
}
// the pursuit's HEAT meter is not this event's (Jake is not wanted in a rampage unless its `then` says so); the clock is
// never over a cut-in (body.wg-cine: the runner's own cutscene class)
const DEVLINES = /[?&]devlines=1\b/.test(globalThis.location?.search || '');
export function devTag(l) {
  if (!DEVLINES || !l) return;
  let el = document.getElementById('rampage-devline'); if (!el) { el = document.createElement('div'); el.id = 'rampage-devline'; document.body.appendChild(el); }
  el.textContent = `DEV · ${l.who}: ${l.text}`; el.style.opacity = '1'; clearTimeout(devTag.t); devTag.t = setTimeout(() => { el.style.opacity = '0'; }, 3500);
}
export function installCss() {
  if (document.getElementById('rampage-css')) return;
  const st = document.createElement('style'); st.id = 'rampage-css';
  st.textContent = 'body.rampage-on:not(.wg-subs) #wg .wg-sub { visibility: hidden !important; } #rampage-devline { position: fixed; left: 12px; bottom: 12px; z-index: 70; font: 600 11px system-ui, sans-serif; color: #FFD27A; background: rgba(0,0,0,.6); padding: 3px 7px; border-radius: 4px; pointer-events: none; opacity: 0; transition: opacity .3s; max-width: 40vw; } body.rampage-on #wg-heat { display: none !important; } body.wg-cine .sr-countdown, body.wg-cine .hw-countdown, body.wg-cine #hw-countdown, body.wg-cine .wg-countdown { opacity: 0 !important; }';
  document.head.appendChild(st);
}
