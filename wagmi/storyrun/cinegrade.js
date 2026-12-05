// Mog City: a world's cutscene grade (Goonstown, 2 Dec, the owner: "every cutscene gets the dark underworld look": the
// amber bar under pendant lamps, the dark-wood hotel desk under warm sconces, Det. Doug at 1412's door in warm hallway
// light. Bright or plainly lit scenes "look cheap"). One grade for every cutscene, set and call of a world that asks for it,
// laid over the city's own (cities/sf/js/post-processing.js `cine`): low key, crushed blacks with lifted mids, teal shadows
// against warm practicals, a heavier vignette and more bloom off the lamps. It eases in as a cutscene starts and out as
// play comes back; play itself keeps the street's look.
//
// And every set relit for it (relightSet, sets.js build): the sky's fill and the ambient low (the corners go dark), the
// daylight through the windows turned to a cool dusk and dimmed, the room's own practicals warmer and brighter, the
// people's fill down and their rim up. Nothing changes in a world that does not ask.
//
// A world asks with `cine: { grade: 'underworld' }` (GameMog's pack schema); ?cinegrade=off | underworld overrides it for
// one load.
//   installCineGrade(W, name)       -> true when on; W.cineGrade is the grade's name
//   relightSet(THREE, scene, S, o)  a set's lights given the grade's (o: { night, golden })

// (each set's practical accent inside the one family (the owner, 2 Dec: "mood somewhat consistent throughout", the
// accent colour the only thing that changes): a coloured practical glow in the room's far corner, motivated by its neon,
// lamp, sconce or sign, and the window's cool city light from the other side. Room ids: rooms-hw.js, rooms.js)
// (C3.3, the owner: no per-scene colour casts (the store's green, the ward's cyan): every room's accent in the warm
// family of the approved interiors; the noodle counter's and the florist's neon pinks kept, as neon accents)
export const ACCENTS = {
  'hotel-lobby': '#FFB347', 'hotel-hallway-14': '#FF9E4A', 'hotel-elevator': '#FFB347', 'room-1412': '#FF9E4A', 'room-1413': '#FF9E4A', 'office-room1412': '#FF9E4A', 'office-hideout': '#FF9E4A',
  'reyes-market': '#FFA048', 'noodle-counter': '#FF3D6A', 'body-shop-booth': '#FF9A40', 'flower-shop-back': '#FF4F7A', bakery: '#FFA24A',
  'park-office': '#FFAA55', 'office-exec': '#FFAA55', 'bank-office': '#FFAA55', 'fidi-restaurant': '#FFB066', 'jake-kitchen': '#FFB070',
  'city-hall-rotunda': '#FFC170', 'hospital-room': '#FFB070', 'hospital-corridor': '#FFB070', 'cold-storage-office': '#FF9A30', 'cold-storage-floor': '#FF9A30',
  'glass-house-reception': '#FF9A40', 'mega-garage': '#FF9A40', pizzeria: '#FF8A40', garage: '#FF9A30', hideout: '#FF8A40', apartment: '#FFAA55',
};
export const CINE_GRADES = {
  underworld: {
    // (r59, the exposure pass (the owner, 3 Dec: "every face readable", dusk as dusk): the toe eased, the vignette lighter,
    // the mids lifted a little more, and the faintest print black under it (floor). The backgrounds keep their deep
    // blacks (the lead, 3 Dec: "deep blacks with readable, separated subjects"): the work is on the people's own light)
    post: { exposure: 0.66, toe: 0.008, lift: 0.34, split: 1.3, vignette: 0.36, bloom: 0.9, floor: 0.0036 },
    // (every face's own light under the grade, charlight.js: the rig's [key, fill, rim] levels multiplied, per frame kind.
    // A cutscene's close lens and a set's people get a stronger key and rim; play as it was)
    // (the lead, 3 Dec: "lit, but flat and frontal": the close fill back a third, the key swung round to 55 degrees so it
    // comes from the side, and hair's share of the rig a half (Kessler's buzz cut read as a pale cap))
    rig: { close: [2.5, 0.98, 4.0], set: [3.0, 1.2, 2.0], play: [1, 1, 1], keyYaw: 55, hair: 0.45,
      // (C2.1, the owner's Act I: a speaking face in a cutscene or a call never near black: a soft frontal key from the
      // lens (charlight.js front) in a cutscene and a set, on the people only; the rooms and streets stay dark)
      // (C3.4, the speaker check's light gated: the soft frontal key on faces up (Jake's face read 5-9 of 255 in the ward,
      // the bakery and at the dock); the rooms and streets as they were)
      front: { close: 1.5, set: 1.9 } },
    // (a street cutscene's key on the face it looks at (runner.js keyLight) stronger: the face modelled by a lamp)
    street: { key: 2.6 },
    // (the picture at the screen's own density on a computer, up to 2x (main.js NYC.setSharp); ?sharp=0 | 1 | 2 for one load)
    sharp: 2,
    // (the relight: factors on the set's own lights)
    sky: 0.35, ambient: 0.3, env: 0.45, daylight: 0.4, dusk: '#8FA6D6', practical: 1.6, warm: '#FFB46A', warmth: 0.45,
    fill: 0.18, rim: 2.2, background: 0.35, views: 0.42,
    // (r59: a night set's painted view through the glass (M07's bakery, its palms in daylight) down to the city at night,
    // and an evening set's (M08's terrace, the Golden Gate in a hot pink sky) to its dusk: the outside no longer outshines the room)
    viewsNight: 0.16, viewsGolden: 0.24, viewsDusk: 0.6,
    // (one key and one rim for every face in every set: a warm neutral key (skin natural, never orange) against a cool rim
    // that separates them from the dark; a thin haze so the practicals and beams bloom)
    // (play: the same grade, toned down so a drive stays readable; 1 in a cutscene)
    // (C3.3, the owner: ONE consistent grade across the whole game, play and driving included: the street at most of the
    // grade too (contrasty and cinematic in the day, not flat or pastel), and the key on a face a clean white, not amber)
    // (C3.4, the owner 4 Dec: "Hollywood cinematic lighting for cutscenes ONLY ... go back to lighting before this note, it was
    // good throughout driving and gameplay": play and driving back to C3.2's share and look (0.45, no day face, C3.2's split
    // tone, no shoulder); the C3.3 look below (the day face, post-processing's cineCut) in a cutscene and a set only)
    play: 0.45,
    // (C3.3, the owner's daytime: the full grade over a sunlit street read as an amber haze (its bloom off the sky and the
    // warm tint on every bright thing), flat and pastel. On the street by day (not in a set) the grade's day face: no bloom
    // haze, deeper blacks (the toe), the mids barely lifted, a lighter split, the exposure near the street's own: hard sun and
    // deep shadow, contrasty. It turns into the night face with the city's own dusk (its windows' glow); a set is always the
    // night face (the approved interiors))
    // (the lead on the first day face: still a warm veil of sun over the street: the street's own bloom taken down by
    // half by day (bloom -0.6: the bloom pass times 1 - 0.6 of the grade) and the blacks a little deeper)
    day: { exposure: 0.92, toe: 0.045, lift: 0.08, split: 0.5, vignette: 0.3, bloom: -0.7, floor: -0.04 }, // (floor below 0: the veil of haze taken off, a dehaze)
    key: '#FFF1E4', rimColor: '#A4C0FF', haze: '#0C1018', hazeDensity: 0.012,
  },
};

// (r58's grade as it was, for one load only (?cinegrade=underworld58): the key art's v4 frame was made in it, and a patch
// rendered for it (the supercar's nose without its pods) has to match it to the pixel. No world asks for it)
CINE_GRADES.underworld58 = { ...CINE_GRADES.underworld, day: null, post: { exposure: 0.6, toe: 0.03, lift: 0.24, split: 1.35, vignette: 0.55, bloom: 0.9, floor: 0 }, rig: null, street: null, sharp: 0,
  viewsNight: 0.42, viewsGolden: 0.42, viewsDusk: 0.35 };
// (C3.4, the owner's key art: a still that reads as a photograph, not a painting: the underworld's look with almost no bloom
// (no halos off the coat or the car), the blacks lifted a touch so they keep detail, no screen vignette (the still is rendered in tiles; its vignette is added after); only for ?cinegrade=keyart34)
CINE_GRADES.keyart34 = { ...CINE_GRADES.underworld58, post: { ...CINE_GRADES.underworld58.post, bloom: 0.08, lift: 0.2, vignette: 0, toe: 0.02 } };

const pick = () => { try { return new URLSearchParams(location.search).get('cinegrade'); } catch { return null; } };

export function installCineGrade(W, name0) {
  const q = pick(), name = q === 'off' ? null : CINE_GRADES[q] ? q : name0;
  const G = name && CINE_GRADES[name]; if (!G) return false;
  if (W.cineGrade === name) return true;
  W.cineGrade = name;
  W.cineRig = G.rig || null; W.cineStreet = G.street || null;
  try { const q = new URLSearchParams(location.search).get('sharp'), cap = q != null ? +q : G.sharp; if (cap > 0) window.NYC?.setSharp?.(cap); } catch {}
  // (the world's cards in its title treatment: violet chrome, as the key art's GOONSTOWN; a TO BE CONTINUED... card too)
  try {
    document.documentElement.classList.add('wg-cinegrade');
    if (!document.getElementById('wg-cinegrade-css')) { const st = document.createElement('style'); st.id = 'wg-cinegrade-css';
      st.textContent = 'html.wg-cinegrade #wg .sr-card .t { background: linear-gradient(180deg, #FFFFFF 0%, #E6D9FF 48%, #9C6BFF 52%, #5B2FC0 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 14px rgba(158, 92, 255, .65)); text-shadow: none; -webkit-text-fill-color: transparent; padding: 0 .08em; }'
        + ' html.wg-cinegrade #wg .sr-card .r { background: #B98CFF; } html.wg-cinegrade #wg .sr-card .k { color: #D9C8FF; }';
      document.head.appendChild(st); }
  } catch {}
  // (the rain finer, shorter and fainter, the wet road doing the work: the owner's lead, "the streaks look like scratches")
  try { const R = window.NYC?.WEATHER_MODES; for (const [k, f] of [['rain', 1], ['drizzle', 0.9]]) { const m = R?.[k]; if (m && !m.cineDone) { m.w *= 0.62 * f; m.h *= 0.66; m.alpha *= 0.55; if (m.sky && Number.isFinite(m.sky.wet)) m.sky.wet = Math.max(m.sky.wet, 0.85); m.cineDone = true; } } } catch {}
  let k = 0, cu = 0, last = performance.now();
  const on = () => document.body.classList.contains('wg-cine') || !!W.cutscene || !!W.hwInSet?.();
  const tick = () => {
    if (W.cineGrade !== name) return;
    const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
    // (in over a quarter second, out a little slower; a set's first frame comes up graded: it is built behind a dip to black)
    // (C2: W.cinePlay, a set piece's own share of the grade over play itself (the Hyde Street Jump: 0.75); else the grade's)
    const want = on() ? 1 : (Number.isFinite(W.cinePlay) ? W.cinePlay : (G.play ?? 0));
    k += (want - k) * Math.min(1, dt * (want > k ? 6 : 3.5));
    if (Math.abs(want - k) < 0.002) k = want;
    { const wc = on() ? 1 : 0; cu += (wc - cu) * Math.min(1, dt * (wc > cu ? 6 : 3.5)); if (Math.abs(wc - cu) < 0.002) cu = wc; }
    const C = W.app?.postFX?.colorGrade;
    if (C?.cine) {
      C.cine.value = k;
      const P = G.post, D = G.day;
      // (how much night: the city's window glow, as the hero car's light reads it (crash/herolight.js); a set always night)
      const gl = window.NYC?.cityUniforms?.uInteriorGlow?.value, nn = Number.isFinite(gl) ? Math.min(1, Math.max(0, (gl - 0.6) / 0.55)) : 1;
      // (the day face in a cutscene only: in play the night face throughout, C3.2's post as it was)
      const n0 = !D || W.hwInSet?.() ? 1 : nn * nn * (3 - 2 * nn), n = n0 + (1 - n0) * (1 - cu), mx = (k2) => (D ? D[k2] + (P[k2] - D[k2]) * n : P[k2]);
      W.cineNight = n0;
      C.cineExposure.value = mx('exposure'); C.cineToe.value = mx('toe'); C.cineLift.value = mx('lift'); C.cineSplit.value = mx('split'); C.cineVignette.value = mx('vignette'); C.cineBloom.value = mx('bloom');
      if (C.cineCut) C.cineCut.value = cu;
      if (C.cineFloor) C.cineFloor.value = D ? (D.floor ?? 0) + ((P.floor ?? 0) - (D.floor ?? 0)) * n : P.floor ?? 0;
    }
    W.cineK = k;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
}

// a set's lights under the grade (sets.js build, after the room's own lights are in the scene)
export function relightSet(THREE, scene, S, { night = false, golden = false } = {}) {
  const G = CINE_GRADES[S?.grade]; if (!G || !scene) return;
  // (a call's office, drawn into its tile or the phone's picture (offices.js, 'office-*'): left as it is. Its picture is
  // small and is graded with the frame it sits in; dimmed here as well, a caller's face went to black on the phone (Dana,
  // M01, r58), and a light or a fog added changes every pipeline in it, compiled as the call rings (the Mega Corp call sat
  // on CONNECTING for 16 s). The owner, 2 Dec: every call connects at once with the caller's face lit)
  if (/^office-/.test(String(S.def?.room || ''))) return;
  const dusk = new THREE.Color(G.dusk), warm = new THREE.Color(G.warm);
  const own = new Set([S.key, S.fill, S.rim].filter(Boolean));
  scene.traverse((o) => {
    if (!o.isLight || own.has(o) || o.userData.cineDone) return;
    o.userData.cineDone = true;
    if (o.isHemisphereLight) { o.intensity *= G.sky; o.color.lerp(dusk, 0.6); o.groundColor.multiplyScalar(0.6); return; }
    if (o.isAmbientLight) { o.intensity *= G.ambient; return; }
    // (the sun through the windows and the windows' own daylight: a cool dusk, dimmed; a night's moon as it is)
    if (o.isDirectionalLight || o.isRectAreaLight) { if (!night) { o.intensity *= G.daylight; o.color.lerp(dusk, 0.7); } return; }
    // (the room's practicals, its lamps and bulbs: warmer and brighter, so they carry the frame)
    if (o.isPointLight || o.isSpotLight) { o.color.lerp(warm, G.warmth); o.intensity *= G.practical; }
  });
  // (the lamps' own glow, their shades and bulbs: a little hotter for the bloom)
  scene.traverse((m) => {
    if (!m.isMesh || !m.material) return;
    // (once per material: a room's materials can be shared between builds of it)
    for (const mat of [].concat(m.material)) if (mat && !mat.userData.cineGlow && mat.emissive && (mat.emissiveIntensity ?? 0) > 0.5 && mat.emissive.getHSL({ h: 0, s: 0, l: 0 }).l > 0.25) { mat.emissiveIntensity *= 1.35; mat.userData.cineGlow = true; }
  });
  // (the painted views through the windows, big unlit pictures, brought down to a cool dusk: a bright day outside the glass
  // lit the whole frame. Only the large ones (over 2.5 m²): a phone's or a television's screen keeps its light)
  const box = new THREE.Box3(), size = new THREE.Vector3();
  scene.traverse((m) => {
    if (!m.isMesh || !m.material || !m.geometry) return;
    for (const mat of [].concat(m.material)) {
      // (r59: a view lit by its own picture (an emissive map: the glass house's Bay at dusk) taken down the same way)
      const lit = !!(mat.emissiveMap && mat.map && mat.emissive && !(mat.isMeshBasicMaterial || mat.type === 'MeshBasicNodeMaterial'));
      if (!mat || mat.userData.cineView || !(lit || mat.isMeshBasicMaterial || mat.type === 'MeshBasicNodeMaterial') || !mat.map || !mat.color) continue;
      m.geometry.computeBoundingBox?.(); box.copy(m.geometry.boundingBox || box.makeEmpty()).getSize(size); size.multiply(m.getWorldScale(new THREE.Vector3()));
      const dims = [size.x, size.y, size.z].sort((a, b) => b - a); if (dims[0] * dims[1] < 2.5) continue;
      const vk = night ? G.viewsNight ?? G.views : golden ? G.viewsGolden ?? G.views : G.views, dl = night || golden ? G.viewsDusk ?? 0.35 : 0.35;
      mat.color.multiplyScalar(vk).lerp(dusk.clone().multiplyScalar(vk), dl); mat.userData.cineView = true;
      if (lit) { mat.emissiveIntensity *= vk; mat.emissive.lerp(dusk, dl * 0.5); }
    }
  });
  scene.environmentIntensity = (scene.environmentIntensity ?? 1) * G.env;
  if (scene.background?.isColor) scene.background.multiplyScalar(G.background);
  if (S.room) { S.room.fill = (S.room.fill ?? 1) * G.fill; S.room.rim = (S.room.rim ?? 1) * G.rim; }
  if (S.key && !S.room?.keyColor) S.key.color.set(G.key);
  if (S.rim) S.rim.color.set(G.rimColor);
  if (!scene.fog) scene.fog = new THREE.FogExp2(G.haze, G.hazeDensity);
  // (the accent practical and the window's cool city light, placed by the room's own size: the accent low in a far corner,
  // the cool light high on the other side, both throwing colour across the walls and the people's shoulders)
  const room = S.def?.room || S.room?.id, acc = ACCENTS[room] || '#FFAA55';
  const bb = new THREE.Box3(); try { bb.setFromObject(S.K?.group || scene); } catch {}
  if (!bb.isEmpty() && !scene.userData.cineAccent) {
    const c = bb.getCenter(new THREE.Vector3()), z = bb.getSize(new THREE.Vector3());
    const hx = Math.min(z.x / 2, 6) * 0.7, hz = Math.min(z.z / 2, 6) * 0.7;
    const a = new THREE.PointLight(acc, 9, Math.max(6, hx * 2.2), 2); a.position.set(c.x - hx, 1.3, c.z - hz); scene.add(a);
    const b = new THREE.PointLight('#5F8FFF', 5, Math.max(6, hx * 2.2), 2); b.position.set(c.x + hx, 2.2, c.z - hz * 0.4); scene.add(b);
    scene.userData.cineAccent = true;
  }
  // (nothing pale and flat steals the frame: a white wall, a whiteboard or a pale tile taken down a stop)
  scene.traverse((m) => {
    if (!m.isMesh || !m.material) return;
    for (const mat of [].concat(m.material)) if (mat && !mat.userData.cinePale && mat.color && !(mat.isMeshBasicMaterial || mat.type === 'MeshBasicNodeMaterial') && (mat.emissiveIntensity ?? 0) < 0.5 && mat.color.getHSL({ h: 0, s: 0, l: 0 }).l > 0.72) { mat.color.multiplyScalar(0.6); mat.userData.cinePale = true; }
  });
}
