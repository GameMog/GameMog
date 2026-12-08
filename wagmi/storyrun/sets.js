// Mog City story runner: a cutscene staged in a set, the way Mog City's opening stages Mr. Big in his study
// (wagmi/mission/mrbig.js): the set is a little scene of its own (a room, or a closed exterior), built from the set kit
// (setkit.js), lit by its own lights, and drawn in place of the city's frame while a shot is in it, so nobody in it is
// ever on a street with the traffic. The people in it are the world's cast: each one's body is lifted out of the city
// into the set for the cutscene (and put back after, where it was), the hero as a double (his own body, the cast's
// copy: Dan's own stays with the car). The cutscene's cameras work as they do on the street ({ rel: <who> } on someone's
// head, 'player' the hero), in the set's own room.
//   const S = createSets(W, { cast, castName, heroName });
//   await S.prepare({ id: def, ... })   build the rooms, stand the people up, compile it all (before the first shot)
//   S.use(id | null)                     the set the next frames are drawn in (null: the city)
//   S.act(list)                          a shot's changes: [{ who, at, face, pose, walk, hug, hold }]
//   S.frame({ pos, look, fov, roll })    this frame's camera in the set;   S.point(ref) the hero's or someone's head
//   await S.release()                    everyone back where they were; the sets let go
// A set (pack: a cutscene's `set`, the opening's `sets`):
//   { room: 'bank-office' | 'school' | 'hideout' | 'pizzeria' | 'apartment' | 'garage' | 'steps' | 'park' | 'lobby'
//            | 'plaza' | 'alley', light: 'day' | 'golden' | 'night' (else the city's time),
//     people: [{ who, at: [x, z], face: <who> | degrees, pose: <clip>, walk: { to: [x, z], secs, after }, hug: <who>,
//                hold: { who, side } (a hand in theirs), y, hidden (not seen until an act shows them),
//                wear: ['balaclava', 'gloves'] (wardrobe.js, worn while in the set), prop: 'phone' | 'walkie' | 'pistol' |
//                'tickets' | 'towel' | 'bag' (in the right hand), press: { who, at: 'shoulder' | 'chest' } (both hands
//                down on them, a folded towel under the hands, leaning in), chin: 'phone' (held between the chin and
//                the shoulder), hair: 'pencil', hands: [{ side, at: [right, up, fwd], pole, palm: [fwd, up] }] (both
//                hands to points of their own), stance: 'proud' (chest up, weight back) }] }
//   pose 'lie': on their back on the floor, the head the way they face away from (their feet at `at`)
import * as THREE from 'three/webgpu';
import { kit, blobTexture } from './setkit.js';
import { ROOMS } from './rooms.js';
import { OFFICE_ROOMS } from './offices.js';
import { createGrid } from './vcall-draw.js';
import { tileHand } from './tilehands.js';
import { armTo } from '../mission/m3-set.js';
import { subLine } from '../face.js';
import { gaitPace } from '../retarget.js';
import { setScene as rigScene, charLook } from './charlight.js';
import { relightSet } from './cinegrade.js';
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js';
import { wear, thing, grip, inHand, onHead, turnOnce, thisFrame, orientHand, handFrame } from './wardrobe.js';
import { avocadoGeo, avocadoMaterial } from './goods.js';
import { bonesOf } from './framing.js';

const PI = Math.PI;
const MH_ARM = ['upperarm01_', 'lowerarm01_', 'wrist_'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const now = () => performance.now() / 1000;
// (a call's office on the car screen: its shadow maps at most this many px, feedShadows)
export const FEED_SHADOW = 1024;
// a pose's clip (Dan's names; the cast's bodies carry Dan's clips: cast.js); kneel and crouch are made here (arms():
// idle's upper body over legs bent by the two-bone reach); the sitting ones put the hips on the seat's mark
const SIT = new Set(['sit', 'sitTalk']);

export function createSets(W, { cast, castName, heroName, idleOf = () => null, shouldersOf = () => null, talkOf = () => null }) {
  const app = W.app, renderer = app.renderer;
  const sets = new Map(); // id -> { scene, K, room, people: Map(name -> P), lights, cam, shown }
  const moved = new Map(); // figure -> { parent, pos, rot, vis, hold }
  let active = null, hero = null, frameCam = null, warmFrames = 0;
  const _sqP = new THREE.Quaternion(), _sqQ = new THREE.Quaternion();

  /* ------------------------------------------------------------ the draw -- */
  // (in place of the city's frame, as Mr. Big's study: the set's frame replaces it while a shot is in a set). Drawn
  // through the city's own frame (its scene pass given the set's scene and lens for the frame): the same exposure,
  // grade, filmic tone and bloom as the street, so a bright window blooms and a lamp glows. Its screen-space
  // reflections are off for it (they follow the city's lens). Without the city's passes (a tier with none), straight.
  const rp = app.renderPipeline, render0 = rp.render.bind(rp);
  rp.render = function (...a) {
    try {
      // (a video call: every participant's office drawn through their own webcam into their tile, vcall-draw.js)
      if (grid.on) { const f0 = fogOff(); try { grid.draw(sets, { direct, render0, args: a }); drawn++; } finally { fogBack(f0); } return; }
      // (a call on the car's screen: its office drawn into its picture, then the city's frame as ever)
      if (grid.feedOn) grid.drawFeed(sets, active && frameCam ? active.scene : null);
      if (active && frameCam) {
        const S = active, c = frameCam;
        S.cam.position.set(c.pos[0], c.pos[1], c.pos[2]); S.cam.up.set(0, 1, 0); S.cam.lookAt(c.look[0], c.look[1], c.look[2]); if (c.roll) S.cam.rotateZ(c.roll);
        const asp = app.cameraSystem.camera.aspect || 16 / 9;
        if (S.cam.fov !== c.fov || S.cam.aspect !== asp) { S.cam.fov = c.fov; S.cam.aspect = asp; S.cam.updateProjectionMatrix(); }
        S.update();
        const sp = app.postFX?.scenePass;
        if (sp && !direct) {
          const ssr = app.postFX.ssrPass, s0 = sp.scene, c0 = sp.camera, i0 = ssr ? ssr.intensity.value : 0;
          sp.scene = S.scene; sp.camera = S.cam; if (ssr) ssr.intensity.value = 0; drawn++;
          const g0 = gradeOn(S.room.grade), f0 = fogOff();
          try { return render0(...a); } finally { sp.scene = s0; sp.camera = c0; if (ssr) ssr.intensity.value = i0; gradeOff(g0); fogBack(f0); }
        }
        drawn++;
        renderer.setRenderTarget(null); renderer.render(S.scene, S.cam);
        return;
      }
    } catch (e) { console.warn('[storyrun] set draw', e); if (!direct) { direct = true; return; } if (grid.on && ++gridFails > 3) grid.set(null); active = null; }
    return render0(...a);
  };
  let direct = false;
  // (C2.2: the frames this wrapper has drawn the set in: a play's check that a set scene is really on the screen, not
  // the city through its lens; hw-slice.mjs reads it at each beat)
  let drawn = 0;
  // (the city's aerial fog is the street's: laid over a set's frame in the post pass it read the set's depth through the
  // city's own lens and position, and greyed the room out (Mission 02's robbery close-up washed grey, Night One's
  // window a flat navy where the skyline is). Off while a set or a call's tiles are drawn, given back after)
  function fogOff() { const u = app.postFX?.colorGrade?.fogEnabled; if (!u) return null; const v = u.value; u.value = 0; return { u, v }; }
  function fogBack(o) { if (o) o.u.value = o.v; }
  // (a room's own grade for its frame, room.grade { split, saturation, balance: [r, g, b] }: the street's look given back
  // after it. jh-polish2 A7, the keynote stage: the street's warm-highlight split pushed a face under the stage's bright
  // key towards orange, stage-room.js)
  const GRADE_KEYS = ['split', 'saturation', 'exposure', 'contrast'];
  function gradeOn(g) {
    const C = g && app.postFX?.colorGrade; if (!C) return null;
    const was = {};
    for (const k of GRADE_KEYS) if (Number.isFinite(g[k]) && C[k]?.value != null) { was[k] = C[k].value; C[k].value = g[k]; }
    if (Array.isArray(g.balance) && g.balance.length === 3 && C.balance?.value) { was.balance = C.balance.value.toArray(); C.balance.value.set(...g.balance); }
    // (and the bloom's strength: a room whose windows burn white had the whole frame hazed by it (Hotel Week's market))
    const bp = app.postFX?.bloomPass; if (Number.isFinite(g.bloom) && bp?.strength) { was.bloom = bp.strength.value; bp.strength.value = g.bloom; }
    // (round 3: and its threshold, room.grade.bloomThreshold: a room whose skin highlights and pale sheets crossed the
    // street's threshold had a white glow with no source on a hand (Room 1412, 03))
    if (Number.isFinite(g.bloomThreshold) && bp?.threshold) { was.threshold = bp.threshold.value; bp.threshold.value = g.bloomThreshold; }
    return { C, was };
  }
  function gradeOff(o) {
    if (!o) return;
    for (const [k, v] of Object.entries(o.was)) { if (k === 'balance') o.C.balance.value.set(...v); else if (k === 'bloom') app.postFX.bloomPass.strength.value = v; else if (k === 'threshold') app.postFX.bloomPass.threshold.value = v; else o.C[k].value = v; }
  }
  const grid = createGrid(W); let gridFails = 0;
  const pooling = new Set(); // (pool(): call offices being built now)
  const poolWait = new Map(); // (pool(): each office being built now, its promise: a call that rings meanwhile waits for it, whenPooled())
  // (one frame of a set through the city's frame (the draw above), its lens at the room's middle; whoever was drawn is
  // put back)
  function primeFrame(S) {
    const a0 = active, f0 = frameCam;
    active = S; frameCam = { pos: [0, 1.6, 3], look: [0, 1.2, 0], fov: 50 };
    try { rp.render(); } catch (e) { console.warn('[storyrun] set prime', e); } finally { active = a0; frameCam = f0; }
  }

  // (Hotel Week round 2: the campaign clock's hour, 'HH:MM', while the city is on the clock's own preset ('clock'): a
  // set's mood and its room's phase (setkit.js phaseOf: golden at 18:20, night at 23:06) come from it. Read as a preset
  // name 'clock' matched none of the words below, so every set built under the clock was lit as midday: the Clift's
  // lobby at 23:06, Reyes Market's golden hour, Dana's door at 19:16)
  function clockNow() {
    const C = W.hwClock; if (!C || app.lightingSystem?.activePresetId !== 'clock') return null;
    try { const h = ((C.dayHour().hour % 24) + 24) % 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return { h, text: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` }; } catch { return null; }
  }
  function moodOf(def) {
    if (def.light) return def.light;
    const c = clockNow();
    if (c) return c.h >= 20.5 || c.h < 5.5 ? 'night' : (c.h >= 17.5 || c.h < 7) ? 'golden' : 'day';
    const id = app.lightingSystem?.activePresetId || 'midday';
    return /midnight|night|twilight|blackout/.test(id) ? 'night' : /golden|sunset|dusk/.test(id) ? 'golden' : 'day';
  }

  /* ---------------------------------------------------------- a set built -- */
  // (the area lights' tables, once: a window's daylight is one)
  let ltc = false;
  function build(id, def) {
    const builder = ROOMS[def.room] || OFFICE_ROOMS[def.room];
    if (!builder) { console.warn('[storyrun] no set room', def.room); return null; }
    const mood = moodOf(def), night = mood === 'night', golden = mood === 'golden';
    const scene = new THREE.Scene(); scene.name = 'storyrun-set-' + id;
    const K = kit(scene, { night, golden });
    const c = def.time ? null : clockNow();
    // (s2q1: the set's hour on its kit, for a clock on its wall: setkit.js K.clock)
    K.time = c ? c.text : def.time;
    const room = builder(K, c ? { ...def, time: c.text } : def) || {};
    scene.background = new THREE.Color(room.sky || (night ? '#070A14' : golden ? '#E9C9A0' : '#BFD6EE'));
    scene.environment = app.scene.environment || null; scene.environmentIntensity = night ? (room.envNight ?? 0.16) : (room.env ?? 0.5);
    // (a room's haze: its air thick enough to show depth, the stage's beams in it)
    if (room.fog) scene.fog = new THREE.FogExp2(room.fog.color || '#10141C', room.fog.density ?? 0.02);
    // the light, as Mr. Big's study is lit and a film's interior is: low sky fill (the corners go dark), the sun
    // through the windows with its shadows (the blinds' stripes, the people's own), each window's daylight an area
    // light into the room (soft, wide, cool), the room's practicals warm and blooming, and on the people a key, a fill
    // and a rim that follow the lens (update): the key from the side the daylight comes from, soft-shadowed, the rim
    // from behind them on the far side, the fill low on the other
    const L = room.light || {};
    const hemi = new THREE.HemisphereLight(L.sky || (night ? '#3A4A78' : golden ? '#FFE2BC' : '#DCE8FF'), L.ground || (night ? '#1A1410' : '#7A6A58'), (L.hemi ?? (night ? 0.5 : golden ? 0.8 : 0.85)) * (L.hemiK ?? 0.5));
    scene.add(hemi);
    if (L.ambient) scene.add(new THREE.AmbientLight(L.ambientColor || '#FFFFFF', L.ambient));
    let sun = null;
    if (L.sun !== false) {
      const s = L.sun || {};
      sun = new THREE.DirectionalLight(s.color || (night ? '#9DB4FF' : golden ? '#FFC98A' : '#FFEFD6'), s.k ?? (night ? 0.5 : golden ? 2.6 : 3.0));
      sun.position.set(...(s.from || [2, 6, -8])); sun.target.position.set(...(s.to || [0, 0, 0])); scene.add(sun, sun.target);
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
      const ext = s.ext || 8; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 40 }); sun.shadow.camera.updateProjectionMatrix();
    }
    // (each window's daylight: two at most, the largest)
    const rects = (K.rects || []).filter((r) => r.k > 0).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, L.rects ?? 2);
    if (rects.length) {
      try { if (!ltc) { THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init()); ltc = true; } } catch (e) { console.warn('[storyrun] set area lights', e); }
      for (const r of rects) {
        const rl = new THREE.RectAreaLight(L.window || (night ? '#7F95D0' : golden ? '#FFD9A8' : '#E4EEFF'), (night ? 0.6 : golden ? 3.4 : 4.2) * (L.windowK ?? 1) * r.k, r.w, r.h);
        rl.position.set(...r.at); rl.lookAt(...r.to); scene.add(rl);
      }
    }
    for (const p of L.points || []) {
      const pl = new THREE.PointLight(p.color || '#FFE2B8', p.k ?? 6, p.dist ?? 0, 2); pl.position.set(...p.at);
      if (p.shadow) { pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); pl.shadow.bias = -0.002; }
      scene.add(pl);
    }
    for (const p of L.spots || []) {
      const sl = new THREE.SpotLight(p.color || '#FFE2B8', p.k ?? 20, p.dist ?? 0, p.angle ?? 0.7, p.pen ?? 0.6, 2); sl.position.set(...p.at); sl.target.position.set(...(p.to || [0, 0, 0]));
      if (p.shadow) { sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -0.001; sl.shadow.radius = 4; }
      scene.add(sl, sl.target);
    }
    // the people's key (soft shadows on the face and the body), fill and rim: placed every frame with the lens (update)
    // (a room may give its own: keyColor, fillColor; the keynote stage's key is the truss's warm white, stage-room.js,
    // where the night's amber turned a face orange under the stage's own white keys)
    const tint = (c) => (typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c) ? c : null);
    const key = new THREE.SpotLight(tint(room.keyColor) || (night ? '#FFD2A0' : golden ? '#FFE0B8' : '#FFF2E2'), 0, 4.5, 0.42, 0.95, 2);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.015; key.shadow.radius = 6; key.shadow.camera.near = 0.2; key.shadow.camera.far = 7;
    const fill = new THREE.PointLight(tint(room.fillColor) || (night ? '#8EA2D8' : '#FFE9D2'), 0, 5, 2);
    const rim = new THREE.SpotLight(night ? '#A9C0FF' : golden ? '#FFC98A' : '#F2F6FF', 0, 7, 0.6, 0.9, 2);
    scene.add(key, key.target, fill, rim, rim.target);
    // (the side the daylight comes from, in the room: the key's side)
    const sunDir = sun ? sun.position.clone().sub(sun.target.position).setY(0).normalize() : V(0, 0, -1);
    const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 600);
    // (charlook: the people's own rig, charlight.js, down to its floor here, under the set's own key, fill and rim; its key
    // on the side of the set's daylight)
    rigScene(scene, 'set', { mood, sunDir: sun ? sun.position.clone().sub(sun.target.position).normalize() : new THREE.Vector3(0, 0.3, -1).normalize(), keyColor: tint(room.keyColor) });
    const S = { id, def, scene, K, room, mood, people: new Map(), key, fill, rim, sunDir, cam, t0: 0, shown: false, update: () => update(S) };
    // (Goonstown: a world's cutscene grade relights every set for it, cinegrade.js: the fill low, the daylight a cool dusk,
    // the practicals warm)
    if (W.cineGrade) try { relightSet(THREE, scene, { ...S, grade: W.cineGrade }, { night, golden }); } catch (e) { console.warn('[storyrun] set relight', e); }
    return S;
  }

  /* ----------------------------------------------------- people in a set -- */
  const _v = V(), _w = V(), _q = new THREE.Quaternion(), _sa = V(), _sb = V(), ray = new THREE.Raycaster();
  function heading(S, P) {
    const f = P.face;
    if (typeof f === 'number') return (f * PI) / 180;
    if (typeof f === 'string') { const o = S.people.get(castName(f) || f) || (f === 'player' || castName(f) === heroName ? S.people.get(heroName) : null); if (o) return Math.atan2(o.x - P.x, o.z - P.z); }
    return P.h ?? 0;
  }
  function place(S, P) {
    const f = P.fig; if (!f) return;
    f.root.position.set(P.x, P.y || 0, P.z); f.heading = P.h = heading(S, P); f.root.rotation.set(0, P.h, 0); f.root.visible = !P.hidden;
    if (P.pose === 'lie') lie(P);
    if (P.blob) { P.blob.position.set(P.x, 0.012, P.z); P.blob.visible = !P.hidden; }
    // (where their eyes go: the lens (a look straight down it), the thing in their hand, or someone in the set)
    if (f.face) {
      const O = typeof P.look === 'string' && P.look !== 'lens' && P.look !== 'prop' ? S.people.get(P.look === 'player' ? heroName : castName(P.look) || P.look) : null;
      // (a point of the room, [x, y, z]: Goonstown's 1412 wall beat, his eyes on the shared wall)
      f.face.look = P.look === 'lens' ? S.cam : P.look === 'prop' ? (P.prop || null) : Array.isArray(P.look) && P.look.length === 3 ? V(P.look[0], P.look[1], P.look[2]) : O ? () => O.fig.face?.eyes?.(V()) || O.fig.head(V()) : null;
      // (C3.1, the owner's eye contact: in a set the head comes round too, not only the eyes: a good half of the turn to
      // whom they talk to (face.tick: the one talking, the one they answer), the phone in their hand, or the lens)
      f.face.headOn = P.pose === 'lie' ? false : true; f.face.headShare = P.pose === 'lie' ? 0 : 0.6; // (C3.2: on the floor the head stays down)
    }
  }
  // a clip crossfaded in (fade s), the first one from a random point of its loop (people standing together are not in
  // step); a body with no clips by name (Mog City's own built ones) plays it outright
  function blend(P, name, fade = 0.4) {
    const f = P.fig, cl = f.clip?.(name);
    if (!cl || !f.mixer) { P.action = null; return f.play ? f.play(name) : false; }
    const a = f.mixer.clipAction(cl);
    if (P.action === a && a.isRunning()) return true;
    a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; a.enabled = true; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1);
    // (a cut to a clip: everything stopped, the new one played and evaluated at once. Stopping a mixer's last action puts
    // its bones back to the state they were saved in when they were first bound (three.js restoreOriginalState), and a
    // lens worked out before the next frame read the head there. Earlier in a full M8 run the hero's double is first bound
    // low (sat in H1's call office); his head then read 1.0 m against 1.5 m drawn, and Jensen's closes in ST4 framed his
    // belt. A run from ST3 skips the call and read it 0.2 m high instead, 19 Nov)
    if (!P.action || fade <= 0) { f.mixer.stopAllAction(); a.play(); if (!P.started) { a.time = Math.random() * cl.duration; P.started = true; } f.mixer.update(0); }
    else { a.play(); P.action.crossFadeTo(a, fade, false); }
    P.action = a; P.clipName = name; return true;
  }
  // (on the phone, reading it: the hand with it up in front of the chest, the screen to the eyes, the other arm easy at
  // the side as idle has it. Dan's 'phone' clip is a call held to the ear with the free hand talking, which in a set's
  // close shot read as a hand thrown up and the other one waving)
  function phoneOf(P) {
    // (hwfix2, 1 Dec, the owner: "he should be holding the phone with his hand". As on a video call: the phone up in front
    // of him between the chest and the face, about a forearm out, the hand under and behind it, the elbow down at his
    // side; the height from his own head (a tall man's hand higher), not one height for every body)
    // (hwfix3, the owner's 66.webp: on Det. Doug's call in Room 1412 (M11) Jake held the phone at full stretch toward the
    // window: the set had his right hand on the glass (a `hand` of its own) and the call's phone pose kept it. On the phone
    // the phone's hand always wins, 25 cm under his eyes and a forearm out, the elbow down; the set's own hand comes back
    // when the call is over)
    // (Goonstown, the owner 2 Dec: "Jake moves around too much" on a call: in a graded world a body on the phone holds still,
    // its idle at a third of its pace (the phone steady at the face), and back to its own pace after)
    if (W.cineGrade && P.fig?.mixer) P.fig.mixer.timeScale = P.pose === 'phone' ? 0.3 : 1; // (C3.1: with cast.js's STILL on its idle, 0.075 of the idle's pace on a call: near still)
    if (P.pose === 'phone') { if (!P.autoHand) { P.handBefore = P.hand || null; const hy = headY(P); P.hand = W.cineGrade ? { side: 'R', at: [0.07, hy ? hy - 0.25 : 1.41, 0.25], pole: [0.3, 0.95, -0.2], k: 1 } : { side: 'R', at: [0.03, hy ? hy - 0.15 : 1.5, 0.33], pole: [0.3, 0.9, -0.12], k: 1 }; /* (r56: a video call's phone 33 cm in front of his face, 15 cm under his eyes, the elbow down: 66.webp) */ P.autoHand = true; } if (!P.look || P.autoLook) { P.look = 'prop'; P.autoLook = true; } }
    else if (P.autoHand) { P.hand = P.handBefore || null; P.handBefore = null; P.autoHand = false; if (P.autoLook) { P.look = null; P.autoLook = false; } }
  }
  // the clip a pose plays: kneel and crouch are idle's upper body over legs bent here (arms()); a talking pose is the
  // person's idle while someone else talks and their talk while they do (talkPoses); sitting puts the hips on the seat
  // (the head bone's height over the feet, in the clip's pose now: for a hand held up to the face)
  function headY(P) { const hd = P.fig?.bones?.head; if (!hd) return null; P.fig.root.updateMatrixWorld(true); hd.getWorldPosition(_hy); const y = _hy.y - P.fig.root.position.y; return y > 1.1 && y < 2.1 ? y : null; }
  const _hy = new THREE.Vector3();
  const clipOf = (P) => (P.kneel || P.pose === 'phone' || P.pose === 'lie' ? 'idle' : !P.pose || P.pose === 'idle' || P.pose === 'talk' ? (P.talking ? 'talk' : P.idle || 'idle') : SIT.has(P.pose) ? (P.talking && !P.noSitTalk ? 'sitTalk' : 'sit') : P.pose);
  function pose(S, P, fade = 0) {
    const f = P.fig; if (!f) return;
    // (down on one knee, or crouched: idle's upper body over legs bent here, arms())
    P.kneel = P.pose === 'kneel' || P.pose === 'crouch' ? P.pose : null;
    // (down on a knee or on the floor: the feet are not planted on the ground by the foot lock, cast.js)
    f.noPlant = !!P.kneel || P.pose === 'lie'; f.lying = P.pose === 'lie';
    // (C3.1.1, the owner: Jake "shakes uncontrollably" over Victor, hovering and contorted. Root cause: a body posed here bone
    // by bone each frame (kneel, press, lie: turnOnce over the clip) had the cast's C3.1 breath (spine04) and gaze (neck)
    // written over the same bones after it, so turnOnce no longer found its own last write, kept it as the clip's pose and
    // turned it again: the lean and the neck piled up frame on frame. f.posed: the cast leaves such a body to its set)
    f.posed = !!P.kneel || !!P.press || P.pose === 'lie';
    phoneOf(P);
    // (sitting from a walk, crossfaded: the hips measured on the sitting clip at its full weight, then the walk put back
    // and faded into it. Measured mid-fade they were the standing hips, and the body went 0.4 m down into the seat: ST3,
    // Marge walking to the mahogany chair sat sunk to her shoulders behind the barrier, 19 Nov)
    let sat = false;
    const prev = P.action;
    if (SIT.has(P.pose) && P.seat != null && f.mixer && fade > 0 && prev && f.clip?.(clipOf(P))) {
      const t0 = prev.time; P.action = null; blend(P, clipOf(P), 0);
      f.root.position.set(P.x, 0, P.z); f.mixer.update(0.016); f.root.updateMatrixWorld(true);
      const hip = f.bones?.root || f.bones?.pelvis;
      if (hip) { hip.getWorldPosition(_v); P.y = P.seat - _v.y + (P.y0 || 0); sat = true; }
      P.action.stop(); prev.reset(); prev.time = t0; prev.setEffectiveWeight(1); prev.play(); P.action = prev;
      f.root.position.y = P.y;
    }
    let ok = blend(P, clipOf(P), fade);
    if (!ok) ok = blend(P, 'idle', fade);
    // (on the floor: the idle held still, its weight shift would roll him side to side; the face still talks and looks)
    // (C3.1.1: and down on a knee, crouched or pressing: held still too, grounded, no idle sway under the pose)
    if (P.action) P.action.setEffectiveTimeScale(P.pose === 'lie' || P.kneel || P.press ? 0 : 1);
    // (sitting: his hips on the seat's mark, y the seat's height)
    if (!sat && SIT.has(P.pose) && P.seat != null && f.mixer) {
      f.root.position.set(P.x, 0, P.z); f.mixer.update(0.016); f.root.updateMatrixWorld(true);
      const hip = f.bones?.root || f.bones?.pelvis;
      if (hip) { hip.getWorldPosition(_v); P.y = P.seat - (_v.y - 0) + (P.y0 || 0); f.root.position.y = P.y; }
    }
  }
  // (each frame: whoever's line is up talks, with their hands, the others listen in their idle; a pose of their own
  // (arms folded, a wave, sitting forward) is kept. Not while walking, held on a name card, or in a hug)
  function talkPoses(S) {
    const sub = subLine(), who = sub ? String(sub.who || '').toLowerCase() : '';
    for (const P of S.people.values()) {
      if (P.walk?.going || P.fig.hold || P.hug || !P.fig.clip) continue;
      // (noTalk: their line said with no talk gesture, the pose kept (Goonstown's wall beat: his palm on the wall))
      // (C4.1, a class: an armed hand never gestures: a robber's line said over his gun, not with a fist in the air)
      const armed = P.prop && (P.prop.userData?.grip || /smg|pistol|gun/i.test(P.prop.name || ''));
      const talking = !!who && P.name.toLowerCase() === who && !P.noTalk && !armed;
      if (talking === !!P.talking) continue;
      P.talking = talking;
      const name = clipOf(P);
      // (a body without a talk of its own (a Suit's pack has none) keeps its idle)
      if (name !== P.clipName && P.fig.clip(name)) blend(P, name, 0.5);
    }
  }
  async function stand(S, p) {
    const raw = p.who === 'player' ? heroName : castName(p.who) || p.who, isHero = raw === heroName;
    let fig = null;
    // (whether the body was seen where it stood before the set took it, read before the cast is asked for it: cast.spawn
    // shows a live body as it hands it over, so a body kept hidden 60 m under the street (prewarm()) was put back there
    // SHOWN when the set let it go, and after the market every one of its people stood visible on that one spot, heads
    // in one another: the owner's 1 Dec 'Sign here'. A body made for the set has nowhere it was seen: hidden after)
    const was = isHero ? null : (cast.get?.(raw) || null), vis0 = was ? !!was.root?.visible : false;
    try { fig = isHero ? (hero || (hero = await cast.double(heroName))) : await cast.spawn(raw, null); } catch (e) { console.warn('[storyrun] set: cast', raw, e); }
    if (!fig) { console.warn('[storyrun] set: no body for', raw); return; }
    if (!moved.has(fig)) moved.set(fig, { parent: fig.root.parent, pos: fig.root.position.clone(), rot: fig.root.rotation.y, h: fig.heading, vis: isHero ? fig.root.visible : was === fig ? vis0 : false });
    S.scene.add(fig.root);
    // (hidden: in the set, not seen until a shot's act shows them. It was read only from an act, so ST1's Jensen, hidden
    // for his walk on, stood in the wings from the first shot with his head in Marge's close, 19 Nov)
    const P = { name: raw, fig, x: p.at?.[0] ?? 0, z: p.at?.[1] ?? 0, y: p.y || 0, y0: p.y || 0, face: p.face, pose: p.pose, seat: p.seat, hidden: !!p.hidden, walk: p.walk || null, hug: p.hug || null, hold: p.hold || null, hand: p.hand || null, look: p.look || (p.pose === 'phone' ? 'prop' : null), autoLook: !p.look && p.pose === 'phone', k: p.k, idle: p.idle || idleOf(raw) || null, hands: Array.isArray(p.hands) ? p.hands : null, stance: p.stance || null, shoulders: p.shoulders || shouldersOf(raw) || null,
      // (C5.4.1, the owner's 'Auntie is missing an arm': a big-bodied cast whose talk gesture sinks the forearms into her front
      // says her lines with her own idle kept (cast field talk: false; a set's person noTalk: true the same))
      noTalk: !!p.noTalk || talkOf(raw) === false,
      // (C5.5, the owner's note 35: Dana's arm 'disappears' at the kitchen table: her seated talk swings an arm behind her back,
      // the sleeve left as a stub. talk: 'stand' keeps her talk gestures standing and her seated pose while she talks seated)
      noSitTalk: talkOf(raw) === 'stand' };
    if (p.prop) P.prop = propOf(S, p.prop);
    // (worn while in the set: a balaclava, gloves (wardrobe.js); a phone at the chin, a pencil in the hair; both hands
    // pressed down on someone)
    // (Goonstown C4: a set's person with unmask: true is stood unmasked, for good: cast.unmask)
    if (p.unmask) try { cast.unmask?.(raw, true); } catch {}
    if (Array.isArray(p.wear)) { P.wear = p.wear.filter((k) => typeof k === 'string'); for (const k of P.wear) wear(fig, k, true); }
    // (the phone pinned between the left cheek and the shoulder: flat to the jaw, from the ear down toward the mouth)
    if (p.chin === 'phone') P.chin = onHead(fig, thing('phone'), [0.071, -0.072, -0.04], { y: [1, 0.1, 0], z: [0, -0.62, 0.78] });
    if (p.hair === 'pencil') P.pencil = onHead(fig, thing('pencil'), [0.02, 0.09, -0.1], [0.9, 0, 1.0]);
    if (p.press) P.press = p.press;
    // (a call's office or a car's front seat (offices.js: rooms with a seat) is a place to sit: whoever is stood in its
    // seat's spot standing is sat in it. Mission 02's witness, Mercer in a car's front seat, stood with his head through
    // the roof and the lens above it)
    if (S.room.seat && /^office-/.test(S.def?.room || '') && !SIT.has(P.pose) && !P.walk && !p.standCall && Math.hypot(P.x - (S.room.seat.at?.[0] ?? 0), P.z - (S.room.seat.at?.[1] ?? 0)) < 1.0) {
      P.pose = 'sit'; P.seat = S.room.seat.y; P.x = S.room.seat.at?.[0] ?? 0; P.z = S.room.seat.at?.[1] ?? 0;
    }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(isHero || !/milo/i.test(raw) ? 0.9 : 0.6, isHero || !/milo/i.test(raw) ? 0.9 : 0.6), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    blob.rotation.x = -PI / 2; blob.renderOrder = 1; S.scene.add(blob); P.blob = blob;
    P.isHero = isHero; S.people.set(raw, P);
    // (their arms after their clip, every frame: a hug, a hand held)
    fig.post = () => { if (active === S || S.inGrid) arms(S, P); };
  }
  function act(S, list) {
    for (const a of list || []) {
      const P = S.people.get(a.who === 'player' ? heroName : castName(a.who) || a.who); if (!P) continue;
      if (a.at) { P.x = a.at[0]; P.z = a.at[1]; }
      if (a.y != null) P.y = P.y0 = a.y;
      if ('face' in a) P.face = a.face;
      if ('hug' in a) P.hug = a.hug; if ('hold' in a) P.hold = a.hold; if ('hand' in a) P.hand = a.hand;
      if ('hands' in a) P.hands = Array.isArray(a.hands) ? a.hands : null; if ('stance' in a) P.stance = a.stance || null;
      if ('prop' in a) { if (P.prop) { P.prop.removeFromParent(); P.prop = null; } if (a.prop) P.prop = propOf(S, a.prop); }
      if ('hidden' in a) P.hidden = !!a.hidden; if ('look' in a) { P.look = a.look; P.autoLook = false; }
      if ('press' in a) P.press = a.press || null;
      if ('noTalk' in a) P.noTalk = !!a.noTalk; if ('tilt' in a) P.tilt = Number.isFinite(a.tilt) ? a.tilt : 0; if ('lean' in a) P.lean = Number.isFinite(a.lean) ? a.lean : 0;
      // (Goonstown C4, M11: caught and unmasked, for good: cast.unmask)
      if (a.unmask) { try { cast.unmask?.(castName(a.who) || a.who, true); } catch (e) { console.warn('[sets] unmask', e); } }
      if ('wear' in a) { for (const k of P.wear || []) if (!P.fig?.alwaysWear?.includes(k)) wear(P.fig, k, false); P.wear = [].concat(a.wear || []); for (const k of P.wear) wear(P.fig, k, true); }
      if (a.pose === 'phone' && !('look' in a)) { P.look = 'prop'; P.autoLook = true; }
      if ('hug' in a && a.hug) P.hugT0 = null;
      if (a.walk) { P.walk = { ...a.walk }; P.walk.t0 = null; }
      place(S, P);
      if ('pose' in a || 'seat' in a) { P.pose = a.pose ?? P.pose; P.seat = a.seat ?? P.seat; pose(S, P); }
    }
    // (an act that moved someone onto someone else: apart again, sets.js spaceOut)
    if ((list || []).some((a) => a.at || 'hidden' in a)) { spaceOut(S, 'act'); for (const P of S.people.values()) if (P.fig) { const f = P.fig; f.root.position.x = P.x; f.root.position.z = P.z; if (P.blob) P.blob.position.set(P.x, 0.012, P.z); } }
    // (everyone's heading again: who faces whom may have moved)
    for (const P of S.people.values()) if (typeof P.face === 'string') { P.h = heading(S, P); P.fig.root.rotation.y = P.h; P.fig.heading = P.h; }
  }
  // a hug: both hands to the other's back, round them (their upper back, a hand either side of the spine), the elbows
  // out and down; a held hand: one hand to the other's (theirs to a point by them at hand height)
  const _a = V(), _b = V(), _f = V(), _r = V();
  // down on one knee (the left foot planted ahead, the right knee on the ground) or crouched (both feet planted): the
  // hips lowered, each leg's foot put where it goes and its knee bent toward its pole (the arms' two-bone reach)
  const LEG = ['upperleg01_', 'lowerleg01_', 'foot_'];
  function kneel(P) {
    const B = P.fig.bones, o = P.fig.root, h = P.h || 0, crouch = P.kneel === 'crouch';
    // (pressing down on someone on the floor: the hips lower still, sat back toward the heel)
    const drop = P.press ? P.press.drop ?? 0.12 : 0;
    o.position.y = (P.y || 0) - (crouch ? 0.4 : 0.44) - drop; o.updateMatrixWorld(true);
    const fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h), X = o.position.x, Z = o.position.z, Y = P.y || 0;
    const pt = (l, f, y) => V(X + lx * l + fx * f, Y + y, Z + lz * l + fz * f);
    // (crouched beside someone: down on the other knee, the right foot ahead, so two people down together are not one
    // pose twice; the old both-feet crouch read as a squat with the knees up at the chest)
    const m = crouch ? -1 : 1, A = crouch ? 'R' : 'L', K = crouch ? 'L' : 'R';
    if (crouch) o.position.y = (P.y || 0) - 0.44 - drop, o.updateMatrixWorld(true);
    // (pressing down on someone: both knees down, sat back toward the heels; else the left foot planted ahead)
    if (P.press) { try { armTo(B, A, pt(m * 0.15, -0.4, 0.07), pt(m * 0.15, 0.9, -0.3), 1, LEG); } catch {} }
    else try { armTo(B, A, pt(m * 0.13, 0.36, 0.09), pt(m * 0.15, 1.2, 0.7), 1, LEG); } catch {}
    try { armTo(B, K, pt(-m * 0.13, -0.4, 0.07), pt(-m * 0.13, 0.9, -0.3), 1, LEG); } catch {}
  }
  // on their back on the floor (Mission 02: Victor, shot, between the shelves): the body laid back about its feet (its
  // heading the way the feet point from the head), lifted by the depth of the back so nothing goes into the floor, the
  // idle's breathing on it; the head turned to whoever they look at by the face (face.js)
  const LIE = { lift: 0.118, back: 0.1, tilt: -PI / 2 + 0.035 };
  // (C3.2, the owner: "When he's shot he must LIE FLAT ON THE FLOOR, settled and STILL ... no kneeling or half-sitting, no
  // floating, no clipping, no idle motion". On his back: the legs out straight from the hips (their bind pose: the idle's
  // stance knees had read as kneeling), the root tilted flat, the back's bones at LIE.back over the floor measured each
  // time (a fixed lift floated a slim body and sank a heavy one), the head on the floor (no head turn: f.lying stops the
  // cast's gaze, breath, fidget and rest idle, cast.js), the eyes still free to look)
  const LEGS = /^(upperleg0[12]|lowerleg0[12]|foot|toe\d?)_[LR]$|^(upperleg|lowerleg|thigh|calf|shin|foot)/i;
  function bindLegs(f) {
    if (f.lieBind) return f.lieBind;
    let sk = null; f.root.traverse((o) => { if (!sk && o.isSkinnedMesh && o.skeleton) sk = o.skeleton; });
    const B = f.bones || {}, out = new Map(); if (!sk) return (f.lieBind = out);
    const keep = sk.bones.map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
    try { sk.pose(); for (const b of sk.bones) if (LEGS.test(b.name) || Object.entries(B).some(([n, x]) => x === b && LEGS.test(n))) out.set(b, b.quaternion.clone()); }
    finally { for (const [b, p, q, s] of keep) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); } }
    return (f.lieBind = out);
  }
  function lie(P) {
    const f = P.fig, o = f.root; f.lying = true;
    for (const [b, q] of bindLegs(f)) b.quaternion.copy(q);
    o.rotation.order = 'YXZ'; o.rotation.set(LIE.tilt, P.h || 0, 0); o.position.y = (P.y || 0); o.updateMatrixWorld(true);
    if (P.lift != null) { o.position.y += P.lift; o.updateMatrixWorld(true); }
    else {
      const B = f.bones || {}; let lo = Infinity;
      for (const n of ['root', 'pelvis', 'spine01', 'spine02', 'spine03', 'spine04', 'spine05']) { const b = B[n]; if (b) { b.getWorldPosition(_v); lo = Math.min(lo, _v.y); } }
      o.position.y += Number.isFinite(lo) ? LIE.back - (lo - (P.y || 0)) : LIE.lift; o.updateMatrixWorld(true);
    }
    if (f.face) { f.face.headOn = false; f.face.headShare = 0; }
  }
  // both hands pressed down hard on someone down on the floor (the dish towel on Victor's wound, Mission 02): leaning in
  // from the hips toward them, the hands one over the other on the folded towel laid on their chest under the shoulder
  // (press.side, theirs: L), the elbows out and locked a little
  function press(S, P) {
    const O = S.people.get(castName(P.press.who) || P.press.who), B = P.fig.bones, ob = O?.fig?.bones; if (!O || !B || !ob) return;
    const sd = P.press.side || 'L', sp = ob.spine03 || ob.spine02; if (!sp) return;
    // (on their chest under that shoulder: from the spine out to the side by the body's own frame, not the arm's bone,
    // which a breath or a word moves)
    O.fig.root.updateMatrixWorld(true); sp.getWorldPosition(_b);
    const side = V(sd === 'L' ? 1 : -1, 0, 0).transformDirection(O.fig.root.matrixWorld);
    const t0 = V().copy(_b).addScaledVector(side, P.press.out ?? 0.11); t0.y = _b.y + (P.press.up ?? 0.125);
    // (C4.4, the owner: "jakes hands shake a bit unnaturally on victor": the point read off Victor's spine each frame moves
    // with his breath and settle, and the hands chased it. Eased toward it (about a quarter second), so they rest on him)
    const nowT = performance.now(), dtP = P._pressAt ? Math.min(0.1, (nowT - P._pressAt) / 1000) : 1; P._pressAt = nowT;
    if (!P._pressT || dtP >= 1 || P._pressT.distanceTo(t0) > 0.25) P._pressT = t0.clone(); else P._pressT.lerp(t0, 1 - Math.exp(-dtP / 0.25));
    const t = P._pressT;
    // (the towel under the hands, flat on them, along their body)
    if (!P.towel) { P.towel = thing('towel'); if (P.towel) S.scene.add(P.towel); }
    if (P.towel) { P.towel.position.copy(t); P.towel.rotation.set(0, (O.h || 0) + 0.35, 0); P.towel.position.y -= 0.006; }
    // (leaning in: the spine turned forward over the hips, toward them)
    const h = P.h || 0, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    const lean = P.press.lean ?? 0.72, ax = V(rx, 0, rz);
    const fr = thisFrame();
    for (const [n, k] of [['spine05', 0.2], ['spine04', 0.25], ['spine03', 0.3], ['spine02', 0.25]]) { const b = B[n]; if (b) turnOnce(b, new THREE.Quaternion().setFromAxisAngle(ax, -lean * k), fr); }
    // (the head kept up out of the lean, toward the face they talk to: the neck turned back by part of it)
    for (const [n, k] of [['neck01', 0.28], ['neck02', 0.22]]) { const b = B[n]; if (b) turnOnce(b, new THREE.Quaternion().setFromAxisAngle(ax, lean * k), fr); }
    P.fig.root.updateMatrixWorld(true);
    // (the hands side by side on the towel, the heels of the hands down, a hand's width apart: stacked one over the other
    // the right hand had passed through the left forearm, round 2's 09)
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const tg = V().copy(t).addScaledVector(V(fx, 0, fz), -0.07); tg.y += 0.042; /* (C3.4: the palms resting on the towel's soft 4.5 cm pad, not over it) */ tg.x += rx * s * -0.055; tg.z += rz * s * -0.055;
      const shp = B['upperarm01_' + side]; if (!shp) continue; shp.getWorldPosition(_c);
      const pole = V().copy(_c).addScaledVector(V(rx, 0, rz), (side === 'R' ? 1 : -1) * 0.55); pole.y += 0.05; pole.addScaledVector(V(fx, 0, fz), -0.15);
      try { armTo(B, side, tg, pole, 1, MH_ARM); } catch {}
      // (the hand flat on the towel: the fingers on toward them and a little down, the palm down)
      // (C4.4, the owner: "jakes hands shake a bit unnaturally on victor": the turn was laid over whatever the wrist held,
      // and on a slow frame the frame counter split one frame in two, so the turn stacked or was undone every other frame
      // (the wrists flipped ~40 degrees frame to frame). His pose is held still while he presses: the wrist's own pose is
      // taken once and the turn made from it every frame)
      const wb = B['wrist_' + side];
      if (wb) { if (P._wbFor !== P.press) { P._wb = {}; P._wbFor = P.press; } if (!P._wb[side]) P._wb[side] = wb.quaternion.clone(); wb.quaternion.copy(P._wb[side]); wb.userData.hwWrote = null; wb.updateMatrixWorld(true); }
      try { orientHand(B, side, V(fx, -0.35, fz), V(0, 1, 0)); } catch {}
    }
    // (C3.4, the owner's "the bug is still here in Jake's hands": the towel laid where the hands landed, not where they were
    // aimed (a long reach fell short and the pad lay beside his palms): under both palms, between the wrists and a little on
    // toward the fingers, turned along the line between them, its top just under the palms; never higher than where it lies)
    if (P.towel) { const wl = B.wrist_L, wr = B.wrist_R; if (wl && wr) { P.fig.root.updateMatrixWorld(true); wl.getWorldPosition(_c); const r = wr.getWorldPosition(V());
      const mid = V().addVectors(_c, r).multiplyScalar(0.5).addScaledVector(V(fx, 0, fz), 0.05); const y = Math.min(mid.y - 0.045, t.y - 0.006);
      P.towel.position.set(mid.x, y, mid.z); P.towel.rotation.set(0, Math.atan2(r.x - _c.x, r.z - _c.z) + Math.PI / 2, 0); } }
  }
  function arms(S, P) {
    const B = P.fig.bones; if (!B) return;
    if (P.pose === 'lie') lie(P);
    if (P.kneel) kneel(P);
    if (P.press) press(S, P);
    // (a hug once they are there, not while walking into it; the arms come round over half a second). Round the other's
    // upper back, a hand either side of the spine; or, reaching up to someone whose neck is at their shoulders (a child to
    // a father down on one knee), round the neck, the hands crossed behind it, the elbows out over the shoulders
    if (P.hug && !P.walk) {
      const O = S.people.get(castName(P.hug) || P.hug) || (P.hug === 'player' ? S.people.get(heroName) : null); if (!O) return;
      const ob = O.fig.bones, sp = ob?.spine03 || ob?.spine02 || ob?.neck01; if (!sp) return;
      if (P.hugT0 == null) {
        P.hugT0 = S.clock || 0;
        // (in a hug the eyes go past the other's shoulder, not into their face: the head stays easy, cheek by cheek)
        if (P.fig.face) { const f = P.fig, far = V(); f.face.look = () => { f.head(far); return far.set(far.x + Math.sin(f.heading) * 3, far.y - 0.1, far.z + Math.cos(f.heading) * 3); }; }
      }
      // (into their arms: someone standing who hugs someone down on a knee is brought in chest to chest, whatever their
      // marks left between them: their upper backs 0.2 m apart on the line between them; once, as the hug begins)
      if (!P.snapped && !P.kneel && O.kneel) {
        P.snapped = true; const mb = B.spine03 || B.spine02;
        if (mb) { mb.getWorldPosition(_b); sp.getWorldPosition(_a); const dx = _a.x - _b.x, dz = _a.z - _b.z, n = Math.hypot(dx, dz) || 1, mv = n - (P.hugGap ?? 0.2);
          // (and a little to one side, so the heads go cheek by cheek over a shoulder: P.hugSide, + their right)
          const sd = P.hugSide ?? 0.5, lx = -dz / n, lz = dx / n;
          if (mv > 0) { P.x += (dx / n) * mv - lx * 0.12 * sd; P.z += (dz / n) * mv - lz * 0.12 * sd; P.fig.root.position.x = P.x; P.fig.root.position.z = P.z; if (P.blob) P.blob.position.set(P.x, 0.012, P.z); P.h = Math.atan2(dx, dz); P.fig.root.rotation.y = P.h; P.fig.heading = P.h; P.fig.root.updateMatrixWorld(true); } }
      }
      const u = Math.min(1, Math.max(0, ((S.clock || 0) - P.hugT0) / 0.55)), ease = u * u * (3 - 2 * u);
      // (round their upper back: the hands on it, either side of the spine, as far out and back as their own torso is wide,
      // so the arms go round them, not into them; a child to a father on one knee the same, under his shoulders: the
      // neck-hug before put a forearm through his face from the side the child's head was on)
      const nk = ob.neck01 || ob.neck02, neck = !!nk && P.hugAt === 'neck';
      // (someone standing who hugs someone down on one knee: round the shoulders, the forearms over them and the hands on
      // the upper back either side of the neck's base, wider than the head, so from behind him they are seen holding on)
      const over = !!nk && !neck && !!O.kneel && !P.kneel;
      let hw = 0.17; if (ob.upperarm01_L && ob.upperarm01_R) { ob.upperarm01_L.getWorldPosition(_a); ob.upperarm01_R.getWorldPosition(_b); hw = Math.min(0.24, Math.max(0.1, _a.distanceTo(_b) / 2)); }
      sp.getWorldPosition(_a); const small = _a.y - O.fig.root.position.y < 1.15 && !O.kneel; (neck || over ? nk : sp).getWorldPosition(_a); if (over) _a.y -= 0.07;
      // (round them from where we stand: our side of them, then behind)
      const dx = _a.x - P.fig.root.position.x, dz = _a.z - P.fig.root.position.z, n = Math.hypot(dx, dz) || 1;
      _f.set(dx / n, 0, dz / n); _r.set(_f.z, 0, -_f.x);
      const k = (P.hugK ?? 0.95) * ease, lift = P.hugUp ?? (neck ? 0.03 : 0.0);
      // (a grown man's spine bone sits in the middle of his chest, a child's near his back: the hands go to the back's
      // surface either way)
      const back = neck ? 0.1 : over ? 0.09 : small ? hw * 0.12 : hw * 0.62, lat = neck ? 0.03 : over ? Math.max(0.12, hw * 0.65) : hw * 0.6;
      for (const [side, s] of [['L', 1], ['R', -1]]) {
        const t = _b.copy(_a).addScaledVector(_f, back).addScaledVector(_r, s * lat); t.y += lift + (side === 'L' ? 0.035 : -0.045);
        // (the elbows out wide round their sides, a little below the hands)
        const pole = V().copy(_a).addScaledVector(_f, -0.15).addScaledVector(_r, s * (hw + 0.55)); pole.y = t.y + (neck || over ? 0.15 : -0.25);
        try { armTo(B, side, t.clone(), pole, k, MH_ARM); } catch {}
      }
    }
    // (round 2: a stance. 'proud': the chest up and the weight back, the head kept level: Doug's entrance at the market,
    // the owner's "imposing", where the talk clip had him hunched over his own hands)
    if (P.stance === 'proud' && !P.kneel && !P.press && P.pose !== 'lie') {
      const h = P.h || 0, ax = V(-Math.cos(h), 0, Math.sin(h)), fr = thisFrame();
      for (const [n, k] of [['spine02', 0.05], ['spine03', 0.07], ['spine04', 0.07], ['spine05', 0.05], ['neck01', -0.1], ['neck02', -0.07]]) { const b = B[n]; if (b) turnOnce(b, new THREE.Quaternion().setFromAxisAngle(ax, k), fr); }
      for (const sd of ['L', 'R']) { const c = B['clavicle_' + sd]; if (c) turnOnce(c, new THREE.Quaternion().setFromAxisAngle(ax, 0.08), fr); }
      P.fig.root.updateMatrixWorld(true);
    }
    // (C3.3, the owner's robbery goon: 'square', menacing, not limp: the chest and shoulders over the front foot, the head
    // kept level. Each bone's own turn from its first frame here (kept): turnOnce's base piled the lean up frame on frame
    // when another pass wrote the same bones after it (the men folded over), so the spine is set from that base each frame)
    if (P.stance === 'square' && !P.kneel && !P.press && P.pose !== 'lie') {
      const h = P.h || 0, ax = V(-Math.cos(h), 0, Math.sin(h));
      for (const [n, k] of [['spine03', -0.06], ['spine04', -0.06], ['spine05', -0.04], ['neck01', 0.09], ['neck02', 0.07]]) { const b = B[n]; if (!b) continue;
        const u = b.userData; if (!u.sqBase) u.sqBase = b.quaternion.clone(); b.quaternion.copy(u.sqBase);
        b.parent.getWorldQuaternion(_sqP); _sqQ.copy(_sqP).invert().multiply(new THREE.Quaternion().setFromAxisAngle(ax, k)).multiply(_sqP); b.quaternion.premultiply(_sqQ); }
      P.fig.root.updateMatrixWorld(true);
    }
    // (Hotel Week standard human, 30 Nov: 'tall', the owner's "imposing" without the 'proud' arch. 'proud' bent the
    // spine back 0.24 rad and tipped the chest 11 degrees back, the belly forward: a pigeon chest, the owner's "gorilla".
    // 'tall' lifts only the head and neck a little; the chest stays as the clip has it)
    if (P.stance === 'tall' && !P.kneel && !P.press && P.pose !== 'lie') {
      const h = P.h || 0, ax = V(-Math.cos(h), 0, Math.sin(h)), fr = thisFrame();
      for (const [n, k] of [['neck01', -0.05], ['neck02', -0.04]]) { const b = B[n]; if (b) turnOnce(b, new THREE.Quaternion().setFromAxisAngle(ax, k), fr); }
      P.fig.root.updateMatrixWorld(true);
    }
    // (Hotel Week standard human: P.shoulders [lo, hi] (degrees; a cast field, or the set's), each collarbone kept between
    // lo and hi above level (clavicle joint to the humeral head). Dan's loco idle and walk drop it 21-24 degrees under level
    // (the shoulders slope like a coat hanger, 57 degrees neck to acromion on Det. Doug); the arm's own world turn is kept,
    // so it still hangs as the clip has it, from a shoulder at a relaxed man's height. Measured (HotelWeek/cast/standard): [2, 10] takes
    // Doug's idle from 58 to 40 degrees and his bideltoid from 51.8 to 54.4 cm; the talk and folded-arms shrug (17-19) is
    // held to 10, so his duty shirt's shoulders no longer square up in the folded arms (slope 4.6 -> 13.8 degrees))
    if (P.shoulders && !P.kneel && P.pose !== 'lie') {
      const [lo, hi] = P.shoulders, fr = thisFrame(), up = V(0, 1, 0);
      for (const sd of ['L', 'R']) { const c = B['clavicle_' + sd], u = B['upperarm01_' + sd]; if (!c || !u) continue;
        c.getWorldPosition(_a); u.getWorldPosition(_b); const d = _b.sub(_a), hz = Math.hypot(d.x, d.z); if (hz < 1e-4) continue;
        const e = Math.atan2(d.y, hz) * 180 / Math.PI, t = Math.min(hi, Math.max(lo, e)); if (Math.abs(t - e) < 0.05) continue;
        const keep = new THREE.Quaternion(); u.getWorldQuaternion(keep);
        const axis = V(d.x / hz, 0, d.z / hz).cross(up).normalize();
        turnOnce(c, new THREE.Quaternion().setFromAxisAngle(axis, ((t - e) * Math.PI) / 180), fr); c.updateMatrixWorld(true);
        const now = new THREE.Quaternion(); u.getWorldQuaternion(now); turnOnce(u, keep.multiply(now.invert()), fr); u.updateMatrixWorld(true); }
      P.fig.root.updateMatrixWorld(true);
    }
    // (a hand to a point of their own: [right, up, fwd] from their feet, the elbow down and out; a phone held to look at;
    // `hands`: both, each its own { side, at, k, pole } (round 2: Doug's at his belt, thumbs hooked, elbows out))
    // (lean: the body's weight leaned toward one side, rad (+ toward their right), at the low and middle spine, before any
    // hand is put anywhere (the 1412 wall beat: his weight into the palm on the wall). Never spine04: the cast's breath
    // (cast.js breathe) writes it after this pass, so turnOnce would not find its own write and the lean would pile up
    // frame on frame (seen 4 Dec: the body folded to the floor in two seconds)
    if (P.lean && !P.kneel && P.pose !== 'lie') { const h = P.fig.root.rotation.y, ax = V(Math.sin(h), 0, Math.cos(h)), fr = thisFrame();
      for (const [n, k] of [['spine05', 0.55], ['spine03', 0.45]]) { const b = B[n]; if (b) turnOnce(b, new THREE.Quaternion().setFromAxisAngle(ax, P.lean * k), fr); }
      P.fig.root.updateMatrixWorld(true); }
    const reachOwn = (H) => {
      const side = H.side || 'R', [hr, hu, hf] = H.at || [0.12, 1.12, 0.32], h = P.h || 0, sx = side === 'R' ? -1 : 1;
      const o = P.fig.root.position, po = H.pole || [0.6 * -sx, 0.6, 0];
      let t, pole;
      // (C2.1, the owner's Act I: on Dana's call Jake's phone arm went across his chest, the phone off at his left: the
      // body had been turned to the call's lens (its root's own turn) and the hand's point was still taken from the
      // set's mark heading P.h. In a graded world the point and the elbow's pole are in the body's own frame as it stands)
      if (W.cineGrade && Math.abs(Math.atan2(Math.sin(P.fig.root.rotation.y - h), Math.cos(P.fig.root.rotation.y - h))) > 0.02) { const ry = P.fig.root.rotation.y, c = Math.cos(ry), sn = Math.sin(ry);
        t = V(o.x + sn * hf - c * hr, o.y + hu, o.z + c * hf + sn * hr); pole = V(o.x + sn * po[2] - c * po[0], o.y + po[1], o.z + c * po[2] + sn * po[0]); }
      else { t = V(o.x + Math.sin(h) * hf + Math.cos(h) * hr * -1, o.y + hu, o.z + Math.cos(h) * hf - Math.sin(h) * hr * -1);
        pole = V(o.x + Math.sin(h) * po[2] + Math.cos(h) * po[0] * -1, o.y + po[1], o.z + Math.cos(h) * po[2] - Math.sin(h) * po[0] * -1); }
      try { armTo(B, side, t, pole, H.k ?? 1, MH_ARM); } catch {}
      if (H.palm) try { orientHand(B, side, V(...H.palm[0]).applyAxisAngle(V(0, 1, 0), h), V(...H.palm[1]).applyAxisAngle(V(0, 1, 0), h), H.flat ? 1 : 0.85); } catch {}
      // (flat: the fingers straight out and the thumb open, a palm pressed flat on something (the 1412 wall))
      if (H.flat) flatHand(B, side, H.spread ?? 1);
    };
    // (C4.1: a body whose hands the scene places is not also folding its arms (the robbers' two-handed SMG hold under the
    // cast's 'arms' idle: armfold.js crossed the forearms over the gun every frame, the owner's "arms inverted"))
    if ((P.hand || P.hands) && !(P.hug && !P.walk)) P.fig.handsAt = performance.now();
    if (P.hand && !(P.hug && !P.walk) && !P.press) reachOwn(P.hand);
    // (C5.5, the owner's kidnap room: Jake down on one knee kept the idle's arms, which go into his wide tee; a hand given
    // `kneel: true` is placed while kneeling too (its point from the lowered body, as standing))
    if (P.hands && !(P.hug && !P.walk) && !P.press) for (const H of P.hands) if (!P.kneel || H.kneel) reachOwn(H);
    rest(S, P);
    // (in a call's tile: the talk clip's hands kept under the chin and in close, tilehands.js)
    if (S.inGrid && !P.hand && !P.hold && !(P.hug && !P.walk)) tileArms(P);
    if (P.prop) holdProp(P);
    // (tilt: the head leaned toward one shoulder, rad (+ toward their right), about the way they face: listening at a wall)
    if (P.tilt && B.head) { const h = P.fig.root.rotation.y; turnOnce(B.head, new THREE.Quaternion().setFromAxisAngle(V(Math.sin(h), 0, Math.cos(h)), P.tilt), thisFrame()); }
    if (P.hold) {
      const O = S.people.get(castName(P.hold.who) || P.hold.who); if (!O) return;
      const side = P.hold.side || 'R', ob = O.fig.bones, h = ob?.[`wrist_${P.hold.their || (side === 'R' ? 'L' : 'R')}`];
      if (!h) return;
      h.getWorldPosition(_a); const pole = V().copy(_a).add(V(0, -0.3, 0)); pole.addScaledVector(_r.set(Math.cos(P.h), 0, -Math.sin(P.h)), side === 'R' ? -0.5 : 0.5);
      try { armTo(B, side, _a.clone(), pole, P.hold.k ?? 0.9, MH_ARM); } catch {}
    }
  }
  // (waiting their turn: someone standing in their plain idle, not talking, with nothing in their hands, does not stand
  // to attention with the arms hanging dead straight (Pell, owner: "stiff arms"): the hands come together in front, one
  // over the other's wrist, low, the elbows easy and a little out, drifting with the breath; it eases out as they start
  // to talk (their talk clip's hands) and back in after. The hero's double is left to his clip (the arms check)
  // (a palm pressed flat on something (the 1412 wall, the owner 4 Dec: "his PALM pressed flat, fingers spread"): every
  // finger straight (the rig's fingers rest unturned: straight out of the palm), the thumb open, the fingers fanned a
  // little about the palm's normal (the index to the thumb's side, the little finger away), by `spread`)
  function flatHand(B, side, spread = 1) {
    for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = B[`finger${f}-${j}_${side}`]; if (b) { b.quaternion.identity(); b.userData.hwWrote = null; b.userData.hwFrame = -1; } }
    const F = handFrame(B, side); if (!F) return;
    const fr = thisFrame(), sg = Math.sign(V().crossVectors(F.up, F.fwd).dot(F.side)) || 1;
    for (const [f, a] of [[2, 0.13], [3, 0.03], [4, -0.07], [5, -0.17]]) { const b = B[`finger${f}-1_${side}`]; if (b) turnOnce(b, new THREE.Quaternion().setFromAxisAngle(F.up, a * sg * spread), fr); }
    const t = B[`finger1-1_${side}`]; if (t) turnOnce(t, new THREE.Quaternion().setFromAxisAngle(F.up, 0.22 * sg * spread), fr);
  }
  const _c = V(), _d = V();
  function rest(S, P) {
    const B = P.fig.bones, t = S.clock || 0, dt = Math.min(0.1, Math.max(0, t - (P.restT ?? t))); P.restT = t;
    const want = !P.isHero && !P.talking && !P.walk && !P.hug && !P.hand && !P.hands && !P.hold && !P.prop && !P.kneel && (!P.pose || P.pose === 'idle') && (!P.idle || P.idle === 'idle') && !!P.fig.clip && !!B?.wrist_L && !!B?.upperarm01_L && !P.fig.native && !P.fig.clip('suitIdle');
    P.restW = (P.restW || 0) + ((want ? 1 : 0) - (P.restW || 0)) * Math.min(1, dt * 2.5);
    if (P.restW < 0.01) return;
    const h = P.fig.heading ?? P.h ?? 0, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    // (where the clip has the hands now: the clasp a little above that, in front of the body's middle)
    B.wrist_L.getWorldPosition(_c); B.wrist_R.getWorldPosition(_d);
    const o = P.fig.root.position, y = (_c.y + _d.y) / 2 + 0.05 + 0.006 * Math.sin(t * 1.7 + (P.name.length || 0));
    B.upperarm01_L.getWorldPosition(_a); B.upperarm01_R.getWorldPosition(_b); const sw = _a.distanceTo(_b) / 2;
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      // (low and close to the body, the elbows back by the sides: reached further out, the upper arms swung forward
      // and the shoulders read rounded)
      // (round 3, the critics' 09: Det. Doug's clasp at 0.1 + a little of the shoulders' width stood inside his jacket's
      // front: his forearms went through it and its sleeves' cuffs tore open round them. Clear of the body's own front at
      // that height (bodyFront: measured once on the body and its clothes in the bind pose), 6 cm out from it)
      const fw = Math.max(0.1 + sw * 0.12, bodyFront(P.fig, y - o.y) + 0.06);
      const tg = V(o.x + fx * fw + lx * s * 0.045, y + (side === 'L' ? 0.012 : -0.012), o.z + fz * fw + lz * s * 0.045);
      const pole = V(o.x + lx * s * (sw + 0.3) - fx * 0.45, y + 0.15, o.z + lz * s * (sw + 0.3) - fz * 0.45);
      try { armTo(B, side, tg, pole, P.restW * 0.8, MH_ARM); } catch {}
    }
  }
  // how far forward of the feet a body (its skin and its clothes, in the bind pose) stands out at a height over them, in
  // its middle (|x| under 0.2 m): its front at the belly. Sampled once a body, every 2 cm up
  function bodyFront(fig, yRel) {
    let F = fig.userData_front;
    if (!F) {
      F = new Float32Array(120).fill(0); const p = V(), sc = fig.root.scale?.x || 1;
      fig.root.traverse((o) => { if (!o.isSkinnedMesh || !o.geometry?.attributes?.position) return; const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 6000));
        for (let v = 0; v < P.count; v += step) { p.fromBufferAttribute(P, v).applyMatrix4(o.bindMatrix); if (Math.abs(p.x) > 0.2) continue; const i = Math.round(p.y / 0.02); if (i >= 0 && i < 120 && p.z > F[i]) F[i] = p.z; } });
      for (let i = 0; i < 120; i++) F[i] *= sc;
      fig.userData_front = F;
    }
    const i = Math.round(yRel / ((fig.root.scale?.x || 1) * 0.02)); let z = 0; for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < 120) z = Math.max(z, F[k]); return z;
  }
  // (a call's tile: each wrist the clip puts up past the chin, toward the lens or out wide brought back inside the tile's
  // bounds (tilehands.js), its arm reached there over the clip's own elbow (the pole the elbow itself, so the arm keeps
  // its bend and nothing jumps as a hand crosses a bound); a hand inside them is the clip's)
  const _e = V(), _t = V(), _p = V();
  function tileArms(P) {
    const B = P.fig.bones, f = P.fig; if (!B?.wrist_L || !B?.wrist_R || !B?.upperarm01_L || !B?.lowerarm01_L) return;
    f.root.updateMatrixWorld(true);
    const h = f.heading ?? P.h ?? 0, fwd = [Math.sin(h), Math.cos(h)], left = [Math.cos(h), -Math.sin(h)];
    const eyes = f.face?.eyes ? f.face.eyes(_e) : f.head(_e), eyesY = eyes.y;
    for (const side of ['L', 'R']) {
      const w = B['wrist_' + side], sh = B['upperarm01_' + side], el = B['lowerarm01_' + side]; if (!w || !sh || !el) continue;
      w.getWorldPosition(_a); sh.getWorldPosition(_b);
      const out = side === 'L' ? left : [-left[0], -left[1]];
      // (C3, the owner's Act I: Dana's tile (and Lucy's) held both hands clutched at her chest: the talk clip's hands
      // clamped inside the tile's bounds. In a graded world the one on the other end of a call rests them, low and a
      // forearm ahead, on the table or the lap, a little out to each side, under the tile's bottom edge)
      const t = W.cineGrade ? [_b.x + fwd[0] * 0.24 + out[0] * 0.07, _b.y - 0.43, _b.z + fwd[1] * 0.24 + out[1] * 0.07]
        : tileHand({ wrist: [_a.x, _a.y, _a.z], shoulder: [_b.x, _b.y, _b.z], eyesY, fwd, out });
      if (!t) continue;
      el.getWorldPosition(_p); _p.x += out[0] * 0.08; _p.z += out[1] * 0.08; _p.y -= 0.06;
      try { armTo(B, side, _t.set(t[0], t[1], t[2]), _p.clone(), 1, MH_ARM); } catch {}
    }
  }
  // a thing in a hand (made here, small): a phone lit with a call, Milo's dinosaur walkie-talkie
  function propOf(S, kind) {
    const g = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.4, ...o });
    if (kind === 'walkie') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.12), std({ color: '#43A047', roughness: 0.6 })); g.add(body);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 8), std({ color: '#2B2B2B' })); ant.rotation.x = PI / 2; ant.position.set(0.018, 0, 0.09); g.add(ant);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: '#FF4040' })); led.position.set(-0.015, 0.019, 0.04); g.add(led);
      g.userData.len = 0.06;
    } else if (kind === 'avocado') {
      // (an avocado in the palm, its long axis along the fingers: Mission 02's "Avocados. How do I know if they're ripe?",
      // the quality loop's 06 (goods.js: the bin's own skin and egg shape))
      const m = new THREE.Mesh(avocadoGeo(), avocadoMaterial()); m.userData.keep = true; m.scale.setScalar(0.04); m.rotation.x = PI / 2; m.position.set(0, 0.035, 0.01); g.add(m);
      g.userData.len = 0.055; g.userData.cup = true;
    } else { const t = thing(kind); if (!t) return null; t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); S.scene.add(t); if (!t.userData.len) t.userData.len = 0.06; return t; }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); S.scene.add(g); return g;
  }
  // (a thing put in the world where it is held, then made a child of the hand's bone there, its world place kept)
  const _hm = new THREE.Matrix4();
  function boneHeld(obj, bone) {
    obj.scale.set(1, 1, 1); obj.updateMatrix(); bone.updateMatrixWorld(true);
    _hm.copy(bone.matrixWorld).invert().multiply(obj.matrix);
    if (obj.parent !== bone) bone.add(obj);
    _hm.decompose(obj.position, obj.quaternion, obj.scale); obj.updateMatrixWorld(true);
  }
  // (C3.1: a phone wrapped by the hand holding it. The phone's box (0.072 x 0.0085 x 0.152 m, its frame as placed) grown by
  // a finger's half thickness; each finger (2-5) curled at its three joints (the grip's own shares, wardrobe.js CURL) by
  // the most of 24 steps up to 1.5 that keeps its joints and the points between them out of that box, and a little more
  // only where its tip is still off the box's edge; the thumb turned in across until its tip is at the near edge. Tried
  // on the bones and put back between tries; the result kept with turnOnce (this frame's turn over the clip))
  const WRAP = { hx: 0.036, hy: 0.00425, hz: 0.076, pad: 0.0075, steps: 24, max: 1.5 };
  const WCURL = { 2: [1.05, 1.15, 0.7], 3: [1.1, 1.2, 0.75], 4: [1.12, 1.2, 0.75], 5: [1.1, 1.15, 0.7] };
  const _wm = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _wq2 = new THREE.Quaternion(), _wp = V(), _wl = V();
  function phoneWrap(B, s, phone, F) {
    // (the phone's place in the world as holdProp has just set it: its own matrix (it may still be the wrist's child from
    // the frame before; boneHeld re-seats it after), not its matrixWorld)
    phone.updateMatrix(); _wm.copy(phone.matrix).invert();
    const inside = (p) => { _wl.copy(p).applyMatrix4(_wm); return Math.abs(_wl.x) < WRAP.hx + WRAP.pad && Math.abs(_wl.y) < WRAP.hy + WRAP.pad && Math.abs(_wl.z) < WRAP.hz + WRAP.pad; };
    const ax = V().crossVectors(F.fwd, F.up.clone().negate()).normalize();
    const turn = (b, a) => { b.parent.getWorldQuaternion(_wq2); _wq.setFromAxisAngle(ax, a); const loc = _wq2.clone().invert().multiply(_wq).multiply(_wq2); b.quaternion.premultiply(loc); };
    const fr = thisFrame(), out = { fingers: {}, thumb: 0 };
    for (const f of [2, 3, 4, 5]) {
      const bs = [1, 2, 3].map((j) => B[`finger${f}-${j}_${s}`]); if (bs.some((b) => !b)) continue;
      const q0 = bs.map((b) => b.quaternion.clone());
      // (the tip: past the last joint by the last bone's own length again)
      const pts = () => { bs[0].updateMatrixWorld(true); const P0 = bs.map((b) => b.getWorldPosition(V())), tip = V().subVectors(P0[2], P0[1]).multiplyScalar(0.85).add(P0[2]); const all = [...P0, tip]; const seg = []; for (let i = 0; i < 3; i++) for (const t of [0.33, 0.66]) seg.push(V().lerpVectors(all[i], all[i + 1], t)); return [...all, ...seg]; };
      // (the knuckle and the two joints after it, together: the most curled pose (the knuckle first, then the rest) with
      // every point clear of the phone, from a knuckle bent back (-1) to closed (0.5), the rest from straightened (-0.6)
      // to closed (1.4). The clip's own relaxed hand already bends the fingers toward the palm, into the phone's slab, so
      // straightening is part of the search. A coarse grid, worked out every 12th frame per finger and held between)
      const set = (k1, k2) => { bs.forEach((b, i) => { b.quaternion.copy(q0[i]); }); turn(bs[0], k1); turn(bs[1], k2 * 1.2); turn(bs[2], k2 * 0.8); return !pts().some(inside); };
      const memo = (phone.userData.wrap ||= {}), mk = memo[f];
      let k1 = 0, k2 = 0, found = false;
      if (mk && mk.n-- > 0) { k1 = mk.k1; k2 = mk.k2; found = true; }
      else {
        for (let a1 = 0.5; a1 >= -1.0 - 1e-6 && !found; a1 -= 0.1) for (let a2 = 1.4; a2 >= -0.6 - 1e-6; a2 -= 0.1) if (set(a1, a2)) { k1 = a1; k2 = a2; found = true; break; }
        memo[f] = { k1, k2, n: found ? 12 : 0 };
      }
      bs.forEach((b, i) => { b.quaternion.copy(q0[i]); }); bs[0].updateMatrixWorld(true);
      if (found) { turnOnce(bs[0], _wq.setFromAxisAngle(ax, k1), fr); turnOnce(bs[1], _wq.setFromAxisAngle(ax, k2 * 1.2), fr); turnOnce(bs[2], _wq.setFromAxisAngle(ax, k2 * 0.8), fr); }
      const best = k2;
      out.fingers[f] = found ? [+k1.toFixed(2), +best.toFixed(2)] : 'none';
    }
    // (the thumb: about the fingers' line, in across the palm, until its tip is at the near edge or the next step would be in)
    const tb = [1, 2, 3].map((j) => B[`finger1-${j}_${s}`]);
    if (tb.every(Boolean)) {
      const q0 = tb.map((b) => b.quaternion.clone()), sg = s === 'R' ? 1 : -1;
      const tturn = (b, a) => { b.parent.getWorldQuaternion(_wq2); _wq.setFromAxisAngle(F.fwd, a); const loc = _wq2.clone().invert().multiply(_wq).multiply(_wq2); b.quaternion.premultiply(loc); };
      const tip = () => { tb[0].updateMatrixWorld(true); const a = tb[1].getWorldPosition(V()), b = tb[2].getWorldPosition(V()); return [a, b, V().subVectors(b, a).multiplyScalar(0.9).add(b)]; };
      let best = 0;
      // (from turned out (-1.4) to in across (1.2): the pose that keeps it off the phone and brings its tip nearest the
      // near long edge (the wrist's side), the thumb lying along that edge, not across the glass)
      const wl = B['wrist_' + s].getWorldPosition(V()).applyMatrix4(_wm), nearX = (Math.sign(wl.x) || -1) * WRAP.hx;
      let bestD = 1e9; best = 0; let fewest = 1e9, bestK = 0, clear = false;
      for (let k = 1.2; k >= -1.4 - 1e-6; k -= 0.1) { tb.forEach((b, j) => b.quaternion.copy(q0[j])); tb.forEach((b, j) => tturn(b, sg * k * [0.5, 0.3, 0.2][j])); const T = tip(), n = T.filter(inside).length;
        if (!n) { _wl.copy(T[2]).applyMatrix4(_wm); const d = Math.hypot(_wl.x - nearX, Math.max(0, Math.abs(_wl.y) - WRAP.hy)); if (d < bestD) { bestD = d; best = k; clear = true; } }
        else if (!clear && n < fewest) { fewest = n; bestK = k; } }
      if (!clear) best = bestK;
      tb.forEach((b, j) => b.quaternion.copy(q0[j])); tb[0].updateMatrixWorld(true);
      if (best) tb.forEach((b, j) => turnOnce(b, _wq.setFromAxisAngle(F.fwd, sg * best * [0.5, 0.3, 0.2][j]), fr));
      out.thumb = +best.toFixed(2);
    }
    // (for a look at it: what the last wrap did, and whether anything is still in the phone)
    { let n = 0; for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = B[`finger${f}-${j}_${s}`]; if (b && inside(b.getWorldPosition(_wp))) n++; } out.inside = n; }
    W.phoneWrap = out;
    return out;
  }
  // (the prop in the right hand: along the fingers, its face turned up to the eyes)
  function holdProp(P) {
    const B = P.fig.bones, w = B?.wrist_R, f = B?.['finger3-1_R'], hd = B?.head; if (!w || !f || !hd) return;
    // (a pistol: the hand closed round its grip, the barrel along the forearm; a towel under a press is laid by press())
    if (P.prop.userData.grip) { grip(B, 'R', 0.85, { index: 0.55 }); inHand(P.prop, B, 'R', { along: 'forearm', off: [-0.035, -0.012, 0] });
      // (C3.3, the robbery's SMG: held level at the chest, the muzzle forward where the body faces (a little down, on the
      // people it holds), whatever the forearm's own angle: the grip stays in the hand)
      // (C4.2, the owner's 'arms inverted' again: with the barrel straight ahead of the grip the support hand's point was out
      // of the arm's reach (64 cm from the shoulder, the arm 53), so the arm locked out level at the lens. A two-handed hold
      // points the barrel from the grip hand to the support hand, as a held SMG lies across the chest (the owner's
      // REFERENCE-115), level, and never more than 50 degrees off the way the body faces)
      const sup = P.hands?.find((H) => H.side === 'L') && B.wrist_L;
      if (P.prop.userData.level) { const h = P.h ?? P.fig.root.rotation.y; let z = V(Math.sin(h), -0.04, Math.cos(h)).normalize();
        if (sup) { const a = w.getWorldPosition(V()), b = sup.getWorldPosition(V()), d = b.sub(a); d.y = 0; const fw = V(Math.sin(h), 0, Math.cos(h));
          if (d.lengthSq() > 1e-4) { d.normalize(); let ang = Math.atan2(V().crossVectors(fw, d).y, fw.dot(d)); ang = Math.max(-0.87, Math.min(0.87, ang)); z = fw.applyAxisAngle(V(0, 1, 0), ang); z.y = -0.04; z.normalize(); } }
        const y = V(0, 1, 0); const x = V().crossVectors(y, z).normalize(); y.crossVectors(z, x).normalize();
        P.prop.matrix.makeBasis(x, y, z); P.prop.quaternion.setFromRotationMatrix(P.prop.matrix); P.prop.updateMatrixWorld(true); }
      return; }
    if (P.prop.userData.laid) return;
    // (Goonstown Act II, Dana's tea on the women's calls: a cup held in BOTH hands, close under the chest, the palms round
    // its sides, the fingers forward round it, the thumbs over; the cup at the middle between the hands, upright)
    if (P.prop.userData.twoHand) {
      const sL = B.upperarm01_L, sR = B.upperarm01_R; if (!sL || !sR) return;
      const a = sL.getWorldPosition(V()), b = sR.getWorldPosition(V()), mid = a.clone().add(b).multiplyScalar(0.5), across = V().subVectors(a, b); across.y = 0; across.normalize();
      const h = P.h ?? P.fig.root.rotation.y, fwd = V(Math.sin(h), 0, Math.cos(h)), up = V(0, 1, 0), at = mid.clone().addScaledVector(up, -0.15).addScaledVector(fwd, 0.24);
      for (const [s, k] of [['L', 1], ['R', -1]]) {
        const t = at.clone().addScaledVector(across, k * 0.05).addScaledVector(fwd, -0.035), pole = (k > 0 ? a : b).clone().addScaledVector(up, -0.35).addScaledVector(across, k * 0.22).addScaledVector(fwd, -0.05);
        try { armTo(B, s, t, pole, 1, MH_ARM); } catch {}
        try { orientHand(B, s, fwd.clone().addScaledVector(across, -k * 0.55).normalize(), across.clone().multiplyScalar(k).addScaledVector(up, 0.25).normalize(), 1); } catch {}
        grip(B, s, 0.55, { thumb: 0.6, index: 0.7 });
      }
      const x = V().crossVectors(up, fwd).normalize(); P.prop.matrix.makeBasis(x, up, fwd); P.prop.quaternion.setFromRotationMatrix(P.prop.matrix); P.prop.position.copy(at).addScaledVector(up, 0.012);
      const par = P.prop.parent; if (par && par !== P.fig.root.parent) { par.updateMatrixWorld(true); P.prop.position.applyMatrix4(new THREE.Matrix4().copy(par.matrixWorld).invert()); }
      return;
    }
    // (round 3, the critics' 06: the avocado pressed to his shirt over an open palm. Now cupped: the fingers and the thumb
    // closed half way round it, the fruit in the palm's hollow, its long axis along the fingers)
    if (P.prop.userData.cup) {
      grip(B, 'R', 0.5, { thumb: 0.8, index: 0.85 });
      const F = handFrame(B, 'R'); if (!F) return;
      const z = F.fwd.clone(), y = F.up.clone().negate(); y.addScaledVector(z, -y.dot(z)).normalize(); const x = V().crossVectors(y, z).normalize();
      P.prop.matrix.makeBasis(x, y, z); P.prop.quaternion.setFromRotationMatrix(P.prop.matrix);
      // (the group's fruit stands 0.035 m up its +y and 0.01 along +z: the fruit's middle 0.028 m off the palm, under the fingers' middle)
      P.prop.position.copy(F.at).addScaledVector(F.up, -0.007).addScaledVector(F.fwd, -0.012);
      return;
    }
    // (round 2, 04: a phone held to look at, in a curled hand: the palm turned to the face, the fingers up and across, the
    // phone's back in the palm and its screen to the face, the fingers closed round its edges. It had lain across an
    // open palm like a tray, through the fingers)
    if (P.prop.userData.phone) {
      // (hwfix2, 1 Dec, the owner's 13.webp: the phone still sat between his bent fingers at his chest: the grip closed
      // the fingers 85% to a fist, through a phone 8 mm thick, and it lay 1.6 cm off a palm turned up. Now held as on a
      // video call: the palm turned to his eyes, the phone's back in the palm and along the fingers, its screen to his
      // face, its long side up; the fingers up its back and a little across toward his other hand, only their tips
      // closed round its far edge, the thumb on its near edge. The phone is put on the hand as the hand is posed each
      // frame (its palm, its fingers' line), so it moves with it and never floats)
      // (C3.1, the owner's Act I play: "Jake's fingers go THROUGH the phone. They must WRAP it, with the thumb on the edge
      // and the fingers curled around the back." The hand now runs ACROSS the phone's back, not up it: the palm and the
      // fingers' first joints flat on its back, the fingers past its far long edge curled round it onto the glass's rim,
      // the thumb on its near edge. Each finger's curl and the thumb's turn are searched for (phoneWrap): the most that
      // keeps every joint and the segments between them outside the phone (a finger's thickness off it), the tips
      // brought to its edge. The FaceTime arm is untouched (phoneOf: the elbow at the ribs, the phone in front))
      const s = 'R', h = P.h || 0, left = V(Math.cos(h), 0, -Math.sin(h)), upW = V(0, 1, 0);
      const eyes = P.fig.face?.eyes ? P.fig.face.eyes(V()) : hd.getWorldPosition(V()).add(V(0, 0.09, 0)).addScaledVector(V(Math.sin(h), 0, Math.cos(h)), 0.08);
      w.getWorldPosition(_a);
      // (the screen turned toward his eyes but held up, not lying flat on the palm like a tray: its face at most 32 degrees
      // above level, toward him; he looks down into it)
      const toEyes = (() => { const d = V().subVectors(eyes, _a); const hz = V(d.x, 0, d.z).normalize(); return hz.addScaledVector(upW, Math.min(0.62, Math.max(0.25, d.y / (Math.hypot(d.x, d.z) || 1)))).normalize(); })();
      // (the long side: up, tipped back to his eyes)
      const long = V().copy(upW).addScaledVector(toEyes, -upW.dot(toEyes)).normalize();
      // (the fingers across its back toward his other hand, a little down: as a hand holds a phone up to a face)
      const fw = V().copy(left).multiplyScalar(0.95).addScaledVector(long, -0.25); fw.addScaledVector(toEyes, -fw.dot(toEyes)).normalize();
      try { orientHand(B, s, fw, toEyes.clone().negate(), 1); } catch {}
      // (the clip's fingers flat first: the wrap is searched from open)
      grip(B, s, 0, { thumb: 0, index: 0 });
      { const F0 = handFrame(B, s); if (F0) { const fr = thisFrame(), pn = F0.up;
        for (const f of [2, 4, 5]) { const b1 = B[`finger${f}-1_${s}`], b2 = B[`finger${f}-2_${s}`]; if (!b1 || !b2) continue;
          b1.getWorldPosition(_a); b2.getWorldPosition(_b); const d = V().subVectors(_b, _a); d.addScaledVector(pn, -d.dot(pn)).normalize();
          const m = F0.fwd.clone().addScaledVector(pn, -F0.fwd.dot(pn)).normalize(); const ang = Math.acos(Math.min(1, Math.max(-1, d.dot(m)))); if (ang < 0.03) continue;
          const sg = Math.sign(V().crossVectors(d, m).dot(pn)) || 1;
          turnOnce(b1, new THREE.Quaternion().setFromAxisAngle(pn, sg * ang * (f === 2 ? 0.75 : 0.6)), fr); } } }
      const F = handFrame(B, s); if (!F) return;
      // (the phone's frame: its screen (+y) to his eyes off the palm, its length (+z) up, +x across)
      // (the call screen's top is the phone's -z (wardrobe.js callScreen): -z up, so the caller's circle reads the right way up)
      const scrN = F.up.clone().negate(), z = V().copy(long).negate(); z.addScaledVector(scrN, -z.dot(scrN)).normalize(); const x = V().crossVectors(scrN, z).normalize();
      P.prop.matrix.makeBasis(x, scrN, z); P.prop.quaternion.setFromRotationMatrix(P.prop.matrix);
      // (its back on the palm's skin (1.4 cm under the bones' line) and the fingers' pads; across, its near edge at the
      // palm's middle and its far edge just short of the fingers' middle joints, so they close round it; along, its middle
      // a little above the hand)
      const ax = F.fwd.clone().addScaledVector(scrN, -F.fwd.dot(scrN)); const acr = Math.sign(ax.dot(x)) || 1;
      // (the far edge two thirds of the way down the middle finger's first bone, so its middle joint is past it and can
      // close round it: the knuckle's place across, plus that bone's own length (the clip's bend does not change it))
      const k3 = B[`finger3-1_${s}`], m3 = B[`finger3-2_${s}`]; let cx = 0.032; const W2 = 0.036;
      if (k3 && m3) { k3.getWorldPosition(_a); m3.getWorldPosition(_b); const L1 = _a.distanceTo(_b), kx = V().subVectors(_a, F.at).dot(x) * acr; cx = Math.max(0.01, kx + L1 * 0.42 - W2); }
      // (and its near edge just past the thumb's middle joint, so the thumb lies along that edge on the glass's rim and the
      // ball of the thumb stays under the phone's back, not through it)
      const t2 = B[`finger1-2_${s}`]; if (t2) { t2.getWorldPosition(_a); const tx = V().subVectors(_a, F.at).dot(x) * acr; cx = Math.max(cx, tx + W2 + 0.004); }
      P.prop.position.copy(F.at).addScaledVector(scrN, 0.02 + 0.00425 + 0.0015).addScaledVector(x, acr * (cx + 0.008)).addScaledVector(z, -0.012);
      try { phoneWrap(B, s, P.prop, F); } catch (e) { console.warn('[sets] phone wrap', e); }
      boneHeld(P.prop, w);
      return;
    }
    w.getWorldPosition(_a); f.getWorldPosition(_b); hd.getWorldPosition(_f);
    const ax = V().subVectors(_b, _a).normalize(), at = V().copy(_a).addScaledVector(ax, P.prop.userData.len || 0.07);
    const up = V().subVectors(_f, at); up.addScaledVector(ax, -up.dot(ax)).normalize();
    const side = V().crossVectors(up, ax).normalize();
    P.prop.matrix.makeBasis(side, up, ax); P.prop.quaternion.setFromRotationMatrix(P.prop.matrix); P.prop.position.copy(at);
  }
  // (a person this drawn set stands taken back into it: a body is one object and stands in one set at a time. A call's
  // office pooled for a later call on the car's screen (pool(), under the mission's title, not awaited) stood PH-1's
  // Marge in its own scene while the opening call k1 had her in her tile, then gave her body back to the street: her
  // tile drew the backstage office with nobody in it for the whole call (day audit, 22 Nov). Each drawn frame now puts
  // its people back in it, posed as it has them, unless a live set that is not a pool holds the body (update()))
  function reclaim(S) {
    for (const P of S.people.values()) {
      const fig = P.fig; if (!fig || fig.root.parent === S.scene) continue;
      const holder = [...sets.values()].find((O) => O !== S && !O.pooled && O.scene === fig.root.parent);
      if (holder && (holder === active || holder.inGrid)) continue;
      if (!moved.has(fig)) moved.set(fig, { parent: fig.root.parent, pos: fig.root.position.clone(), rot: fig.root.rotation.y, h: fig.heading, vis: fig.root.visible });
      S.scene.add(fig.root); fig.root.visible = !P.hidden;
      fig.post = () => { if (active === S || S.inGrid) arms(S, P); };
      place(S, P); pose(S, P);
      S.reclaimed = (S.reclaimed || 0) + 1; note('reclaim', S.id, P.name);
    }
  }
  const _cb = new THREE.Vector3();
  // (the contact shadow's own falloff: dark where the body meets the floor, gone at its edge; the round blob's 0.55 core
  // fading from the middle read as nothing on the market's white tile)
  let CONTACT = null;
  const contactTex = () => {
    if (CONTACT) return CONTACT;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 63);
    g.addColorStop(0, 'rgba(0,0,0,0.82)'); g.addColorStop(0.35, 'rgba(0,0,0,0.6)'); g.addColorStop(0.7, 'rgba(0,0,0,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); CONTACT = new THREE.CanvasTexture(c); CONTACT.userData.keep = true; return CONTACT;
  };
  function contactBlob(P) {
    if (!P.blob.userData.contact) { P.blob.userData.contact = true; P.blob.material.map = contactTex(); P.blob.material.needsUpdate = true; }
    const B = bonesOf(P.fig.root), y0 = P.fig.root.getWorldPosition(_cb).y; let W = 0, mx = 0, mz = 0; const pts = [];
    for (const b of B) { b.getWorldPosition(_cb); const h = _cb.y - y0; if (h > 0.75) continue; const w = 1 - Math.max(0, h) / 0.75; pts.push([_cb.x, _cb.z, w]); W += w; mx += _cb.x * w; mz += _cb.z * w; }
    if (W < 1e-3) return;
    mx /= W; mz /= W; let xx = 0, zz = 0, xz = 0;
    for (const [x, z, w] of pts) { xx += (x - mx) ** 2 * w; zz += (z - mz) ** 2 * w; xz += (x - mx) * (z - mz) * w; }
    xx /= W; zz /= W; xz /= W;
    const tr = xx + zz, det = xx * zz - xz * xz, d = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + d, l2 = Math.max(0, tr / 2 - d), ang = 0.5 * Math.atan2(2 * xz, xx - zz);
    const low = Math.min(1, W / 12);
    P.blob.position.set(mx, 0.012, mz); P.blob.rotation.set(-PI / 2, 0, -ang);
    P.blob.scale.set(Math.max(0.45, Math.sqrt(l1) * 2.9 + 0.3) / 0.9, Math.max(0.4, Math.sqrt(l2) * 2.9 + 0.25) / 0.9, 1);
    P.blob.material.opacity = Math.min(1, 0.7 + 0.3 * low);
  }
  function update(S) {
    // (a call's tile or the car screen's picture only: a cutscene's set has its own hand-over, use(), and a set built
    // behind the dip for the next scene takes the hero's double into it to compile him there)
    if (S.inGrid && active !== S) reclaim(S);
    // (the set's own clock: it stops while a name card holds someone's frame, and the whole frame holds with them)
    const t1 = now(), dt = Math.min(0.1, t1 - (S.last || t1)); S.last = t1;
    // (hwfix2, the owner's 19.webp: Det. Doug's name card came up as he walked in to Victor, and the held frame froze him
    // mid-stride, one knee high, for the card's seconds: "legs in awkward places". Nobody walking is frozen: while someone
    // in the set is mid-walk the set is not held (the card shows over the walk) and the walker's own hold is let go)
    const walking = [...S.people.values()].filter((P) => P.walk?.going);
    for (const P of walking) if (P.fig.hold) { P.fig.hold = false; P.heldBySet = false; }
    const held = !walking.length && [...S.people.values()].some((P) => P.fig.hold && !P.heldBySet);
    for (const P of S.people.values()) { if (held && !P.fig.hold) { P.fig.hold = true; P.heldBySet = true; } else if (!held && P.heldBySet) { P.fig.hold = false; P.heldBySet = false; } }
    if (!held) S.clock = (S.clock || 0) + dt;
    const t = S.clock || 0;
    for (const P of S.people.values()) {
      const w = P.walk; if (!w || !w.to) continue;
      if (w.t0 == null) { w.t0 = t + (w.after || 0); w.from = [P.x, P.z]; w.going = false; }
      const k = Math.min(1, Math.max(0, (t - w.t0) / (w.secs || 3)));
      if (k > 0 && !w.going && k < 1) { w.going = true; blend(P, w.clip || 'walk', 0.25); }
      // (the gait at the walk's own pace on their legs, so the planted foot stays put: wagmi/retarget.js gaitPace)
      if (w.going && P.action) P.action.setEffectiveTimeScale(gaitPace(w.clip || 'walk', Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]) / (w.secs || 3), P.fig.legRatio));
      const x = w.from[0] + (w.to[0] - w.from[0]) * k, z = w.from[1] + (w.to[1] - w.from[1]) * k;
      P.fig.root.position.x = x; P.fig.root.position.z = z; if (P.blob) { P.blob.position.x = x; P.blob.position.z = z; }
      if (w.going) { const h = Math.atan2(w.to[0] - w.from[0], w.to[1] - w.from[1]); P.fig.root.rotation.y = h; P.fig.heading = h; }
      if (k >= 1 && w.going) { w.going = false; P.x = w.to[0]; P.z = w.to[1]; P.walk = null; P.hugT0 = t; if (w.then) { P.pose = w.then; } if (typeof P.face === 'number') { P.h = heading(S, P); P.fig.root.rotation.y = P.h; P.fig.heading = P.h; } pose(S, P, 0.35); for (const Q of S.people.values()) if (typeof Q.face === 'string' && !Q.walk) { Q.h = heading(S, Q); Q.fig.root.rotation.y = Q.h; Q.fig.heading = Q.h; } }
    }
    // (round 3, contact shadows (08: Victor on his back and Jake on his knees floated on the bright tile): each person's
    // blob laid under what of them is near the floor, by their bones: stretched along a body lying down, under the knees
    // and shins of one kneeling, between the feet of one standing; the nearer the floor, the darker)
    for (const P of S.people.values()) if (P.blob && P.blob.visible) contactBlob(P);
    // (the room's own motion: a stage's beams and its house, rooms.js tick)
    if (S.room.tick) { try { S.room.tick(dt, t, S); } catch (e) { if (!S.tickErr) { S.tickErr = true; console.warn('[storyrun] set tick', e); } } }
    // (who is talking: their talk, the others' idle, crossfaded)
    talkPoses(S);
    // (the people's key, fill and rim with the lens: round the point it looks at, the key 40 degrees off the lens's
    // axis on the daylight's side and above the eyes, the fill low on the other side, the rim behind them, high, on
    // the far side; strong on a close shot, gentle on a wide one, where the room's own light does the work)
    const fc = S.fcam || frameCam;
    if (fc) {
      const p = fc.pos, l = fc.look, dx = p[0] - l[0], dz = p[2] - l[2], dy = p[1] - l[1], n = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz) || 1;
      const fx = dx / h, fz = dz / h, rx = fz, rz = -fx;
      // (the key's side: the side of the lens the daylight comes from; a set may fix it)
      const side = S.room.keySide ?? (rx * S.sunDir.x + rz * S.sunDir.z >= 0 ? 1 : -1);
      const close = Math.max(0, Math.min(1, (7 - n) / 4)), night = S.mood === 'night', base = S.room.key ?? (night ? 2.4 : 1.6);
      const kc = Math.cos(0.75), ks = Math.sin(0.75), kd = 1.9;
      S.key.position.set(l[0] + (fx * kc + rx * side * ks) * kd, l[1] + 0.55, l[2] + (fz * kc + rz * side * ks) * kd);
      S.key.target.position.set(l[0], l[1] - 0.15, l[2]); S.key.target.updateMatrixWorld();
      S.key.intensity = (2.2 + 4.2 * close) * base;
      S.fill.position.set(l[0] + (fx * 0.6 - rx * side * 0.8) * 2.0, l[1] - 0.1, l[2] + (fz * 0.6 - rz * side * 0.8) * 2.0);
      S.fill.intensity = (0.5 + 1.0 * close) * base * (S.room.fill ?? 1);
      // (round 3, 03: a wide whose look is low (Room 1412's look round, at his hips) aimed the rim at his thighs from
      // behind: a white sheen inside his black trousers that bloomed, "a glow with no source". The rim kept on the
      // shoulders and the head, whatever the lens looks at)
      const ry = Math.max(l[1], 1.25);
      S.rim.position.set(l[0] - fx * 1.7 - rx * side * 0.9, ry + 0.9, l[2] - fz * 1.7 - rz * side * 0.9);
      S.rim.target.position.set(l[0], ry - 0.2, l[2]); S.rim.target.updateMatrixWorld();
      S.rim.intensity = (3 + 6 * close) * base * (S.room.rim ?? 1);
      // (charlook, a world's `look: 'cinematic'`: the portrait key of CharacterPipeline's soft lab (review/lab/
      // people-soft.html, light=soft): the key 35 degrees round from the lens and 20 over the eyes, 1.8 m out, its edge
      // all penumbra and its shadow wide; the fill from the other side, low; the rim a third of the set's: the face read
      // soft, its sockets and the nose's side never cut black, a rim not burning the cheek. A room's own key weight kept)
      if (charLook()) {
        const at = (sd, up, d) => [l[0] + (fx * Math.cos(sd) + rx * Math.sin(sd)) * Math.cos(up) * d, l[1] + Math.sin(up) * d, l[2] + (fz * Math.cos(sd) + rz * Math.sin(sd)) * Math.cos(up) * d];
        const kr = S.room.key != null ? S.room.key / (night ? 2.4 : 1.6) : 1;
        // (round 3: a room may swing the key further round, keyYaw (radians off the lens's axis): Room 1412 by day, Jake
        // backlit by the window, a face with a lit side and a shadow side, not lit flat from the front (04))
        S.key.position.set(...at((S.room.keyYaw ?? 0.61) * side, 0.35, 1.8)); S.key.target.position.set(l[0], l[1], l[2]); S.key.target.updateMatrixWorld();
        S.key.angle = S.room.keyAngle ?? 0.6; S.key.penumbra = 1; S.key.shadow.radius = 12; // (round 3: a room may narrow it, keyAngle: Room 1412 at night, where its cone went on past him and laid a warm pool on the curtain)
        S.key.intensity = (4 + 5 * close) * kr;
        // (the fill a warm neutral at night, not the moon's blue: a blue fill turned the nose's shadow side cold and
        // bruised on a close shot; a room's own fill colour kept)
        S.fill.position.set(...at(-0.9 * side, 0.1, 1.6)); S.fill.intensity = (1.0 + 1.0 * close) * (S.room.fill ?? 1);
        if (night && !S.room.fillColor) S.fill.color.set('#E9DCD2');
        S.rim.intensity = (1.5 + 1.0 * close) * (S.room.rim ?? 1);
      }
    }
  }

  // (a set built: its room, its scans in before anything is compiled (a prop does not pop in on the first frame), its
  // people stood up and posed)
  // (1 Dec, the owner's play: four heads stacked into each other in one frame. Nobody in a scene stands inside anybody
  // else: two people on marks under SPACE m apart (a missing mark is [0, 0] for everyone who lacks one) are moved apart
  // along the line between them, the later one off the earlier, unless the scene puts them together (a hug, a held hand,
  // both hands pressed on someone, a lie on the floor beside them). A guard, never a mark the story chose: it is logged)
  const SPACE = 0.6;
  const linked = (A, B) => [[A, B], [B, A]].some(([p, q]) => {
    const n = (w) => (w === 'player' ? heroName : castName(w) || w);
    return (p.hug && n(p.hug) === q.name) || (p.hold && n(p.hold.who || p.hold) === q.name) || (p.press && n(p.press.who) === q.name) || (p.hands && p.hands.some?.((h) => h && n(h.who) === q.name)) || p.pose === 'lie' || SIT.has(p.pose);
  });
  // (C4, a class, the owner's "nothing covering faces": a set's PROP between the lens and a head in the frame (M11's floor
  // lamp over Jenna in 1413's first cut, a plant, a shade) is not drawn while it is in the way: checked whenever the lens
  // moves on, against every shown head inside the frame; walls and floors (anything over 2.6 m) and the people are left
  // alone; given back when the set is let go)
  const _rc = new THREE.Raycaster(), _hv = new THREE.Vector3(), _cv = new THREE.Vector3(), _nd = new THREE.Vector3();
  let lensAt = null;
  const NO_LENS = /[?&]lensclear=0\b/.test(globalThis.location?.search || '');
  const _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _tp = new THREE.Vector3(), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const FACE_RAYS = [[0, 0.05], [-0.11, 0.05], [0.11, 0.05], [0, 0.16], [0, -0.06], [-0.08, -0.12], [0.08, -0.12], [0, -0.2], [0, -0.3]];
  function clearLens(c) {
    const S = active; if (!S || !c?.pos || NO_LENS) return;
    if (lensAt && lensAt.S === S && Math.hypot(c.pos[0] - lensAt.p[0], c.pos[1] - lensAt.p[1], c.pos[2] - lensAt.p[2]) < 0.2 && Math.hypot(c.look[0] - lensAt.l[0], c.look[1] - lensAt.l[1], c.look[2] - lensAt.l[2]) < 0.2) return;
    lensAt = { S, p: [...c.pos], l: [...c.look] };
    if (!S.lensProps) {
      // (C4.1: and what the people hold (a robber's SMG at his chest, Jake's towel) is theirs, never cleared from the lens)
      const roots = new Set([...S.people.values()].flatMap((P) => [P.fig?.root, P.prop, P.towel]).filter(Boolean)), list = [], box = new THREE.Box3(), sz = new THREE.Vector3();
      const under = (o) => { for (let x = o; x; x = x.parent) if (roots.has(x)) return true; return false; };
      S.scene.updateMatrixWorld(true);
      S.scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.visible || under(o)) return; if (o.isInstancedMesh) { o.computeBoundingSphere?.(); o.computeBoundingBox?.(); if (o.count > 1) { list.push(o); return; } } box.setFromObject(o); box.getSize(sz); if (Math.max(sz.x, sz.y, sz.z) <= 2.6 && Math.max(sz.x, sz.y, sz.z) > 0.01) list.push(o); });
      S.lensProps = list; S.lensHidden = S.lensHidden || new Set();
    }
    const cam = S.cam; _cv.set(c.pos[0], c.pos[1], c.pos[2]);
    cam.position.copy(_cv); cam.up.set(0, 1, 0); cam.lookAt(c.look[0], c.look[1], c.look[2]); if (c.roll) cam.rotateZ(c.roll); if (c.fov && cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
    for (const P of S.people.values()) {
      if (!P.fig || P.hidden) continue;
      const hb = bonesOf(P.fig.root).find((b) => /^head$/i.test(b.name)); if (!hb) continue;
      hb.getWorldPosition(_hv); _nd.copy(_hv).project(cam); if (Math.abs(_nd.x) > 1 || Math.abs(_nd.y) > 1 || _nd.z > 1) continue;
      // (C4.1: the whole face and neck, not the head bone's one ray: M11's kerb in the Clift lobby, the centrepiece's
      // flowers over Dana's cheek and chin while the ray to her skull's bone went by them. Nine rays, the face's width and
      // the neck's depth in the lens's own right and up; an instanced prop (the lobby's flowers, 1,500 of one mesh) loses
      // only the instances in the way, never the room's every vase)
      _cr.setFromMatrixColumn(cam.matrixWorld, 0); _cu.setFromMatrixColumn(cam.matrixWorld, 1);
      for (const [ox, oy] of FACE_RAYS) {
        _tp.copy(_hv).addScaledVector(_cr, ox).addScaledVector(_cu, oy);
        const dist = _cv.distanceTo(_tp); _rc.set(_cv, _tp.clone().sub(_cv).normalize()); _rc.far = Math.max(0, dist - 0.3);
        for (const h of _rc.intersectObjects(S.lensProps, false)) {
          const o = h.object; if (!o.visible) continue;
          if (o.isInstancedMesh && h.instanceId != null) { const key = o.uuid + ':' + h.instanceId; if (S.lensInst?.has(key)) continue; const m = new THREE.Matrix4(); o.getMatrixAt(h.instanceId, m); (S.lensInst ||= new Map()).set(key, [o, h.instanceId, m]); o.setMatrixAt(h.instanceId, _zero); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); note('lens-prop', S.id, P.name, 'instance'); continue; }
          o.visible = false; S.lensHidden.add(o); note('lens-prop', S.id, P.name, o.name || o.type);
        }
      }
      // (and the lens never inside a prop on the way to a face: M11's kerb had its lens in the centrepiece's dome, the face
      // clear of every ray and the frame a wall of petals. Any piece within NEAR of the line from the lens to the head,
      // before the face, or within a lens-width of the lens itself, goes for the shot)
      hideNear(S, _cv, _hv, P.name);
    }
  }
  const _sp = new THREE.Vector3(), _sm = new THREE.Matrix4(), _sd = new THREE.Vector3(), _sc = new THREE.Vector3();
  const NEAR = 0.32;
  function segNear(p, a, b) { _sd.copy(b).sub(a); const L2 = _sd.lengthSq() || 1; const t = Math.max(0, Math.min(1, _sc.copy(p).sub(a).dot(_sd) / L2)); return [t, p.distanceTo(_sc.copy(a).addScaledVector(_sd, t)), Math.sqrt(L2)]; }
  function hideNear(S, a, b, who) {
    for (const o of S.lensProps || []) {
      if (!o.visible) continue;
      if (o.isInstancedMesh) {
        let any = false;
        for (let i = 0; i < o.count; i++) {
          const key = o.uuid + ':' + i; if (S.lensInst?.has(key)) continue;
          o.getMatrixAt(i, _sm); _sp.setFromMatrixPosition(_sm).applyMatrix4(o.matrixWorld);
          const [t, d, L] = segNear(_sp, a, b);
          if ((t * L < L - 0.28 && d < NEAR) || _sp.distanceTo(a) < 0.55) { (S.lensInst ||= new Map()).set(key, [o, i, _sm.clone()]); o.setMatrixAt(i, _zero); any = true; }
        }
        if (any) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); note('lens-near', S.id, who, 'instances'); }
        continue;
      }
      if (!o.geometry) continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const bs = o.geometry.boundingSphere; _sp.copy(bs.center).applyMatrix4(o.matrixWorld); const r = bs.radius * o.matrixWorld.getMaxScaleOnAxis();
      if (r > 0.9) continue; // (only small pieces by this rule: a table, a sofa or a counter is the ray's alone)
      const [t, d, L] = segNear(_sp, a, b);
      if ((t * L < L - 0.28 && d < NEAR + r) || _sp.distanceTo(a) < 0.55 + r) { o.visible = false; S.lensHidden.add(o); note('lens-near', S.id, who, o.name || o.type); }
    }
  }
  function spaceOut(S, why) {
    const list = [...S.people.values()].filter((P) => P.fig && !P.hidden);
    // (C4: nobody stood behind a wall: a mark outside the room's floor (M11's raid in the hideout, Det. Doug at x -3.7 in a
    // 6.2 m room: every one of his lines a shot of wallpaper) is brought in to 0.45 m inside it. A guard, logged)
    const D = S.K?.dims;
    // (C4.1: only a mark just past a wall (under 1.5 m: the raid's Doug at 0.6 m): one well out of the room stands on the
    // set's own outdoor floor (the glass house's deck at x -13.5..-7.5): M08's terrace had Doug, Mercer and Price pulled in
    // off the deck and stood in a knot at Jake's shoulder)
    if (D && D.w > 1 && D.d > 1) for (const P of list) { const hx = D.w / 2 - 0.45, hz = D.d / 2 - 0.45, x = Math.max(-hx, Math.min(hx, P.x)), z = Math.max(-hz, Math.min(hz, P.z));
      if (Math.hypot(x - P.x, z - P.z) > 1.5) continue;
      if (x !== P.x || z !== P.z) { note('inside', S.id, why, P.name, [+P.x.toFixed(2), +P.z.toFixed(2)]); console.warn('[storyrun] set: outside the room, brought in', S.id, P.name, P.x, P.z); P.x = x; P.z = z; } }
    for (let pass = 0; pass < 3; pass++) {
      let moved = 0;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j]; if (linked(A, B)) continue;
        if (Math.abs((A.y || 0) - (B.y || 0)) > 1.2) continue; // (one up a stair, a stage, a seat over the other)
        let dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
        if (d >= SPACE) continue;
        if (d < 1e-3) { const a = (j * 2.399) % (2 * PI); dx = Math.sin(a); dz = Math.cos(a); d = 1; } else { dx /= d; dz /= d; }
        const push = SPACE - Math.min(d, SPACE) + 0.02;
        B.x += dx * push; B.z += dz * push; moved++;
        note('space', S.id, why, A.name, B.name, +d.toFixed(2));
        console.warn('[storyrun] set: too close, moved apart', S.id, A.name, B.name, +d.toFixed(2));
      }
      if (!moved) break;
    }
  }
  async function raise(id, def) {
    const S = build(id, def); if (!S) return null;
    S.id = id;
    try { await Promise.race([S.K.ready(), new Promise((r) => setTimeout(r, 12000))]); } catch {}
    try { S.baked = S.K.bake(); } catch (e) { console.warn('[storyrun] set bake', e); }
    // (one person's body failing to stand (a lost body, a wardrobe piece) costs that person, never the whole set: a set
    // that threw here was never built, and its cutscene played on the street on the bodies prewarm() keeps hidden 60 m
    // under it, every one on the same spot: the owner's 1 Dec 'Sign here', four heads in one place under the city)
    for (const p of def.people || []) { try { await stand(S, p); } catch (e) { console.warn('[storyrun] set: could not stand', p && p.who, e); } }
    spaceOut(S, 'marks');
    for (const P of S.people.values()) place(S, P);
    for (const P of S.people.values()) { place(S, P); pose(S, P); }
    return S;
  }
  // (a set compiled for a call's tile targets, its people over its blurred office as well (vcall-draw.js shoot()); its
  // hidden people shown for it)
  async function tileWarm(S, hold) {
    const shown = [];
    for (const P of S.people.values()) if (P.fig && !P.fig.root.visible) { P.fig.root.visible = true; shown.push(P.fig.root); }
    S.cam.position.set(0, 1.6, 3); S.cam.lookAt(0, 1.2, 0);
    try { for (const rt of grid.warmTargets()) await app.warm(S.scene, { scene: S.scene, camera: S.cam, target: rt, hold }); }
    finally { for (const r of shown) r.visible = false; }
  }
  // (a call's office drawn only into the car screen's small picture (pool(), a feed's prepare { tile, hold: false }):
  // its daylight's shadow map at FEED_SHADOW px, not the room's 2048 (a 320 x 180 picture shows no more of it). The
  // feed draws the office every other frame while he drives, its shadow pass with it, the first of them on the street's
  // frame (jh-polish2 A4): a quarter of the map to make and to draw. Only before its first draw: a map already made is
  // left as it is)
  function feedShadows(S) {
    if (S.feedShadows) return; S.feedShadows = true;
    S.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow && !o.shadow.map && o.shadow.mapSize.x > FEED_SHADOW) o.shadow.mapSize.set(FEED_SHADOW, FEED_SHADOW); });
  }
  // (a pooled office's bodies let go by it: the cast may let them go again past its MAX)
  function unpin(S) { for (const nm of S.pins || []) cast.pin?.(nm, false); S.pins = null; }
  // (a body put back where the cast keeps it hidden, 60 m under the street (prewarm()): never shown there)
  const _us = V();
  function underStreet(fig) {
    try { if (fig.root.parent !== app.scene) return false; const w = fig.root.getWorldPosition(_us), g = app.controllerManager?.getGroundHeight?.(w.x, w.z, 'person'); return Number.isFinite(g) && w.y < g - 5; } catch { return false; }
  }
  // (a body back where it was before a set took it)
  function giveBack(fig) {
    const m = fig && moved.get(fig); if (!m) return;
    fig.post = null; fig.hold = false; if (fig.face) { fig.face.look = null; fig.face.headOn = null; fig.face.headShare = null; }
    m.parent ? m.parent.add(fig.root) : app.scene.add(fig.root); fig.root.position.copy(m.pos); fig.root.rotation.set(0, m.rot, 0); fig.heading = m.h; fig.root.visible = m.vis && !underStreet(fig); try { fig.play?.('idle'); } catch {}
    moved.delete(fig);
  }
  // (a set's own geometry, materials and drawn textures let go; the library's scans and the shared city layers are
  // kept for the next set)
  // (Hotel Week round 2, the Fold's freezes: the materials are let go only once the next set is compiled (retire, then
  // prepare's end). M02's market is four sets in a row (towel, doug, doug-1, favor1), each the same room rebuilt; let
  // go at once, each one's pipelines went with it and the next built them all again, a 450 ms hold on a Mac per set
  // and seconds on a phone. Kept until then, the next set's identical materials find their pipelines cached)
  let retired = [];
  function letGo(list) {
    for (const { geos, mats } of list) {
      for (const g of geos) g.dispose?.();
      for (const m of mats) { for (const k of Object.keys(m)) { const t = m[k]; if (t?.isTexture && !t.userData?.keep) t.dispose(); } m.dispose?.(); }
    }
  }
  function dropSet(S) {
    const mats = new Set(), geos = new Set();
    S.scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.parent && !o.userData.keep) { if (o.geometry) geos.add(o.geometry); for (const m of [].concat(o.material || [])) mats.add(m); } });
    retired.push({ geos, mats });
    // (never more than two sets waiting: a run of drops with no set built between lets the oldest go)
    if (retired.length > 2) letGo(retired.splice(0, retired.length - 2));
  }
  function flushRetired() { const l = retired; retired = []; letGo(l); }

  /* ------------------------------------------------------------- the API -- */
  // (what the pool did, the last 40: for a look at it, W.sets.log)
  const log = [];
  const note = (...a) => { log.push([+now().toFixed(2), ...a]); if (log.length > 40) log.shift(); };
  const api = {
    log,
    get active() { return active; },
    // (the lens a set's frame is drawn through (its own camera, at the shot's lens as given, before the city camera's
    // near-plane guard moves that one): the playtest's framing assert reads it, runner.js W.hwFrame)
    get cam() { return active && frameCam ? active.cam : null; },
    get drawn() { return drawn; },
    // (a set or a call's tiles on screen: Hotel Week's clock keeps the city's marine fog off them, clock.js)
    get drawing() { return !!active || !!grid.on; },
    // (for a playtest's look: which set is drawn, the call grid, the lens)
    get debug() { return { active: active?.id || null, room: active?.def?.room || null, grid: !!grid.on, frameCam: !!frameCam }; },
    get scene() { return active?.scene || null; },
    get ids() { return [...sets.entries()].map(([k, S]) => `${k}:${S.def?.room}:${[...S.people.keys()].join('+')}:${S.pooled ? 'pool' : ''}`); },
    get feeding() { return !!grid.feedOn; },
    // (a call's office the pool is building now: wait for it, then adopt() it, rather than build a second (vcall.js play))
    whenPooled(key) { return poolWait.get(key)?.p || null; },
    feedRT() { return grid.rt?.('feed') || null; },
    // (for a look at it: the call's tiles and the car screen's picture, vcall-draw.js)
    get draw() { return grid; },
    // (for a look at it: the drawn set's people)
    get people() { return active ? active.people : null; },
    has: (id) => sets.has(id),
    // { hold: false }: compiled without holding the city's loop (main.js warm()), for a call's office prepared while he
    // drives (vcall.js feed()): its picture is put up once it is ready, the street never frozen for it
    async prepare(defs, { tile = false, prime = false, hold = true } = {}) {
      const built = new Set();
      for (const [id, def] of Object.entries(defs || {})) {
        if (!def || sets.has(id)) continue;
        const S = await raise(id, def); if (!S) continue;
        sets.set(id, S); built.add(S);
        if (tile && !hold) feedShadows(S);
      }
      // (the pipelines built now, not on the set's first frame: each set's materials under its own lights)
      // (loadfix: for the target the set is drawn into, the city's scene pass (main.js warm(): its colour, normal and
      // metalRough attachments, its samples), the frames held meanwhile. Compiled for the canvas, the hair's cards came
      // out with one output for the pass's three, a pipeline WebGPU rejects (renderPipeline_hair: 'targets[1]'), and
      // nothing was ready for the set's real first frame. Straight onto the canvas when the set is drawn so (direct))
      // (its hidden people too, shown for the compile: ST-8's Jensen, hidden in st1 until he walks on, built his
      // pipelines on the frame he did)
      for (const S of sets.values()) {
        if (S.pooled) continue; // (a call's office kept for later, already compiled for its tile: pool())
        S.cam.position.set(0, 1.6, 3); S.cam.lookAt(0, 1.2, 0);
        // (and everything in it with its frustum culling off, as the city's own precompile has it: compileAsync() and
        // the frame drawn only build what the lens sees, and the warm-up's lens, at the room's middle, had ST-8's stage
        // half behind it: Wesley Trout's first close-up held a 220 ms frame mid-scene)
        const shown = [], culled = [];
        for (const P of S.people.values()) if (P.fig && !P.fig.root.visible) { P.fig.root.visible = true; shown.push(P.fig.root); }
        S.scene.traverseVisible((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
        try {
          // (a set that is drawn only into a call's tile (a feed's office, mid-drive) is not compiled for the scene
          // pass as well: that was a second hold of the loop for pipelines it never uses)
          if (tile && !hold && app.warm && !direct) {}
          else if (app.warm && !direct) await app.warm(S.scene, { scene: S.scene, camera: S.cam, hold }); else await renderer.compileAsync(S.scene, S.cam);
          // (prime: a set built now drawn once as well, through the city's real frame, behind the dip it is prepared
          // under (only there: the frame goes to the screen). A frame's draw objects (the buffers and bindings of each
          // mesh, per lens and target) are made on the first frame that draws it, compiled or not: ST-8's st2 and
          // st3 held a 230-260 ms frame on their first, and st1's culled people the frame each was first in shot)
          if (prime && built.has(S) && !direct) primeFrame(S);
          // (tile: a video call's office, drawn into its tile's own target, not the scene pass: compiled for that too,
          // its people over its blurred office as well (vcall-draw.js shoot()). ST-8's h1 call held a 140-180 ms frame
          // as it opened, the RC review)
          if (tile && app.warm && !S.tileWarmed) { S.tileWarmed = true; await tileWarm(S, hold); }
        } catch (e) { console.warn('[storyrun] set compile', e); }
        finally { for (const r of shown) r.visible = false; for (const o of culled) o.frustumCulled = true; }
      }
      // (the sets let go before these were compiled: their pipelines found or not, now theirs go)
      if (built.size) flushRetired();
    },
    // pool({ key: def }): the mission's calls on the car's screen, their offices built and compiled for the tile while
    // its opening card is up (runner.js prewarm(), prewarm.js feedList()), kept until a call takes one (adopt()). Their
    // people go back where they were once compiled (a caller seen in the street before their call is not stood in an
    // office meanwhile): the pipelines stay, held by the office's own meshes and the bodies' (a pipeline is let go only
    // when nothing uses it). Offices pooled for another mission are let go
    async pool(defs, { hold = false } = {}) {
      const want = new Set(Object.keys(defs || {}));
      for (const [id, S] of [...sets]) if (S.pooled && !want.has(id)) { sets.delete(id); unpin(S); dropSet(S); }
      let n = 0, room = Math.max(0, 8 - (cast.live?.length || 0)); // (never past the cast's room: cast.js keeps 8)
      for (const [id, def] of Object.entries(defs || {})) {
        if (!def || sets.has(id) || pooling.has(id)) continue;
        const names = (def.people || []).map((p) => castName(p.who) || p.who), fresh = names.filter((n) => !cast.get?.(n));
        if (fresh.length > room) { note('pool-skip', id, 'room'); continue; }
        room -= fresh.length;
        pooling.add(id);
        let S = null; { let r = null; const p = new Promise((res) => { r = res; }); poolWait.set(id, { p, done: r }); }
        const settle = () => { const w = poolWait.get(id); poolWait.delete(id); w?.done?.(); };
        try { S = await raise(id, def); } finally { pooling.delete(id); }
        if (!S) { settle(); continue; }
        if (!S) continue;
        S.pooled = true; sets.set(id, S);
        feedShadows(S);
        // (its people's bodies kept for it by the cast until its call takes it, or it is let go: unpin())
        S.pins = [...S.people.values()].filter((P) => !P.isHero && P.fig).map((P) => P.name); for (const nm of S.pins) cast.pin?.(nm, true);
        const culled = [];
        S.scene.traverseVisible((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
        try { if (app.warm && !direct) { S.tileWarmed = true; await tileWarm(S, hold); } } catch (e) { console.warn('[storyrun] set pool', e); }
        finally { for (const o of culled) o.frustumCulled = true; }
        settle();
        // (its people back where they were; stood in it again when a call takes it)
        // (one made for it hidden under the street where he is, as prewarm() leaves a body)
        const me = app.controllerManager?.getActiveEntity?.()?.position;
        // (a body a live set holds meanwhile (the call that rang as the pool was built: PH-1's k1 and its Marge) is left
        // standing there, not given back to the street from under it)
        for (const P of S.people.values()) {
          const holder = P.fig && [...sets.values()].find((O) => O !== S && !O.pooled && O.people.has(P.name) && O.people.get(P.name).fig === P.fig);
          if (holder) { const H = holder.people.get(P.name); holder.scene.add(P.fig.root); P.fig.root.visible = !H.hidden; P.fig.post = () => { if (active === holder || holder.inGrid) arms(holder, H); }; place(holder, H); pose(holder, H); note('pool-keep', id, P.name, holder.id); continue; }
          giveBack(P.fig); if (fresh.includes(P.name) && P.fig) { P.fig.root.visible = false; if (me) P.fig.root.position.set(me.x, (me.y || 0) - 60, me.z); }
        }
        note('pool', id);
        n++;
      }
      return n;
    },
    // a pooled office (pool()) taken by a call as its set `id` (vcall.js feed()): its people stood in it again
    adopt(key, id) {
      const S = sets.get(key);
      if (!S || !S.pooled || sets.has(id)) { note('adopt-miss', key, !S ? 'none' : !S.pooled ? 'taken' : 'has'); return false; }
      // (a body the cast has let go since (cast.js keeps 8): the office is let go too, the call builds its own)
      const lost = [...S.people.values()].filter((P) => !P.fig || (!P.isHero && cast.get?.(P.name) !== P.fig));
      if (lost.length) { note('adopt-miss', key, 'body', lost.map((P) => P.name + (cast.get?.(P.name) ? ':other' : ':gone')).join(',')); sets.delete(key); unpin(S); dropSet(S); return false; }
      sets.delete(key); sets.set(id, S); S.pooled = false; S.id = id; unpin(S); note('adopt', key);
      // (compiled for its tile again as its call takes it, its people stood in it: what was compiled under the card was
      // built for the office's lights as they were then, and the lights' cache key is not the same by the call (PH-1's
      // Marge: every material of the office and her body built again on the street's frame as the picture came up,
      // 180-207 ms at 4.6 m/s, jh-polish4 A4). prepare() does it without holding the loop and the picture comes up after)
      S.tileWarmed = false;
      for (const P of S.people.values()) {
        const fig = P.fig; if (!fig) continue;
        if (!moved.has(fig)) moved.set(fig, { parent: fig.root.parent, pos: fig.root.position.clone(), rot: fig.root.rotation.y, h: fig.heading, vis: fig.root.visible });
        S.scene.add(fig.root); fig.root.visible = !P.hidden;
        fig.post = () => { if (active === S || S.inGrid) arms(S, P); };
        place(S, P); pose(S, P);
      }
      return true;
    },
    pooled: (key) => !!sets.get(key)?.pooled,
    use(id) {
      const S = id ? sets.get(id) : null;
      if (S && !S.shown) { S.shown = true; S.clock = 0; S.last = now(); for (const P of S.people.values()) if (P.walk) P.walk.t0 = null; }
      if (S && active !== S) S.last = now();
      // (a person in two sets stands in the one being drawn)
      if (S && active !== S) for (const P of S.people.values()) if (P.fig.root.parent !== S.scene) { S.scene.add(P.fig.root); place(S, P); pose(S, P); }
      active = S; if (!S) frameCam = null;
      for (const P of S ? S.people.values() : []) if (P.fig) P.fig.root.visible = !P.hidden;
    },
    act(list) { if (active) act(active, list); },
    // who stands in the drawn set by that name (the hero's double for the hero)
    // (the set's people as [name, figure]: framing.js)
    get activeSet() { return active; },
    figures: () => (active ? [...active.people].map(([n, P]) => [n, P.fig]).filter(([, f]) => f) : []),
    figure(name) { const P = active?.people.get(name === 'player' ? heroName : castName(name) || name); return P ? P.fig : null; },
    frame(c) { frameCam = c; try { clearLens(c); } catch (e) { if (!clearLens.warned) { clearLens.warned = true; console.warn('[sets] clear lens', e); } } },
    // a video call's tiles (vcall-draw.js): [{ id, rect: [x, y, w, h] css px, cam: { pos, look, fov }, frozen, blur,
    // dim }] drawn in place of the city's frame, or null (back to the city / a single set)
    grid(tiles, opt) { grid.set(tiles, opt); },
    get gridOn() { return grid.on; },
    // a call on the car's screen (vcall-draw.js feed): { id, rect, cam, blur } or null
    feed(f, slot) { grid.feed(f, slot); },
    // a set by its id (its scene, its lens, its people: a call's webcam is framed on them)
    set: (id) => sets.get(id) || null,
    // the share of the line from a (what a lens looks at) out to b (the lens) open before the drawn set's walls, ceiling
    // or furniture (1: all of it): a lens is never inside the room's walls or behind its counter (runner.js clearLens on
    // a set's shot). The people are left out (their own bodies), and the glass and whatever draws without depth
    sight(a, b) {
      const S = active; if (!S || !S.K?.group) return 1;
      const A = _sa.set(a[0], a[1], a[2]), B = _sb.set(b[0], b[1], b[2]), d = A.distanceTo(B); if (d < 1e-3) return 1;
      ray.set(A, B.sub(A).divideScalar(d)); ray.far = d; ray.near = 0;
      const hits = ray.intersectObject(S.K.group, true);
      for (const h of hits) {
        const m = h.object.material, o = h.object;
        if (!o.visible || o.isSkinnedMesh || o.isSprite || o.isLine || o.isPoints) continue;
        const mm = Array.isArray(m) ? m[0] : m; if (!mm || mm.transparent || mm.depthWrite === false || mm.visible === false || o.userData?.noLens) continue;
        let hid = false; for (let p = o; p; p = p.parent) if (p.visible === false) { hid = true; break; } if (hid) continue;
        return Math.max(0, h.distance / d);
      }
      return 1;
    },
    // a lens kept inside the drawn set's room (its box: the room's own `box`, else the kit's K.room walls, 0.12 m in):
    // moved along its line toward what it looks at until it is in. A room with neither (an exterior) is left alone
    clampLens(P, L) {
      const S = active, b = S && (S.room.box || S.K?.box3); if (!b || !P || !L) return P;
      const m = 0.12, inside = (q) => q[0] > b.x[0] + m && q[0] < b.x[1] - m && q[1] > b.y[0] + m && q[1] < b.y[1] - m && q[2] > b.z[0] + m && q[2] < b.z[1] - m;
      if (inside(P) || !inside(L)) return P;
      let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const k = (lo + hi) / 2, q = [L[0] + (P[0] - L[0]) * k, L[1] + (P[1] - L[1]) * k, L[2] + (P[2] - L[2]) * k]; if (inside(q)) lo = k; else hi = k; }
      return [L[0] + (P[0] - L[0]) * lo, L[1] + (P[1] - L[1]) * lo, L[2] + (P[2] - L[2]) * lo];
    },
    // a camera point in the set: 'player' (the hero's double's head) or { rel: <who>, right, up, fwd } (runner.js camPt's)
    point(ref, fallbackUp = 1.5) {
      const S = active; if (!S) return null;
      // (a point in the room's own frame, [x, y, z]: a lens written where it stands (Hotel Week's market coverage), or for a
      // pose the people's own frames don't serve, a man on his back on the floor)
      if (Array.isArray(ref) && ref.length === 3) return ref.slice();
      const who = !ref || ref === 'player' || ref.rel === 'player' ? heroName : (typeof ref === 'object' ? castName(ref.rel) || ref.rel : null);
      if (typeof ref === 'string' && ref !== 'player') { const m = S.room.marks?.[ref.replace(/^@/, '')]; return m ? [m[0], m[1] ?? fallbackUp, m[2]] : [0, fallbackUp, 0]; }
      const P = who && S.people.get(who), f = P?.fig;
      const base = f ? f.head(_w) : _w.set(0, fallbackUp, 0), h = f ? f.heading : 0;
      if (!ref || typeof ref !== 'object') return [base.x, base.y, base.z];
      const fw = ref.fwd || 0, r = ref.right || 0;
      return [base.x + Math.sin(h) * fw - Math.cos(h) * r, base.y + (ref.up || 0), base.z + Math.cos(h) * fw + Math.sin(h) * r];
    },
    async release() {
      active = null; frameCam = null; grid.set(null); grid.feed(null); grid.dispose();
      for (const S of sets.values()) { for (const o of S.lensHidden || []) o.visible = true; S.lensHidden?.clear?.(); for (const [o, i, m] of S.lensInst?.values() || []) { o.setMatrixAt(i, m); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); } S.lensInst?.clear?.(); S.lensProps = null; }
      for (const S of sets.values()) for (const P of S.people.values()) { for (const k of P.wear || []) if (!P.fig?.alwaysWear?.includes(k)) wear(P.fig, k, false); P.chin?.removeFromParent(); P.pencil?.removeFromParent(); if (P.prop && P.prop.parent !== S.scene) { S.scene.add(P.prop); P.prop.scale.set(1, 1, 1); } P.towel?.removeFromParent(); if (P.fig) P.fig.noPlant = false; }
      for (const [fig, m] of moved) { fig.post = null; fig.hold = false; fig.noPlant = false; fig.lying = false; fig.posed = false; if (fig.face) { fig.face.look = null; fig.face.headOn = null; fig.face.headShare = null; } m.parent ? m.parent.add(fig.root) : app.scene.add(fig.root); fig.root.position.copy(m.pos); fig.root.rotation.set(0, m.rot, 0); fig.heading = m.h; fig.root.visible = m.vis && !underStreet(fig); try { fig.play?.('idle'); } catch {} }
      if (hero) { hero.root.visible = false; }
      moved.clear();
      // (the set's own geometry, materials and drawn textures let go; the library's scans and the shared city layers
      // are kept for the next set)
      // (the mission's pooled call offices are kept: pool())
      for (const [id, S] of [...sets]) if (!S.pooled) { sets.delete(id); dropSet(S); }
    },
  };
  // (for a look at it from the page: the pool's log, the sets)
  W.sets = api;
  return api;
}
