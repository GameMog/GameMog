// Mog City story runner: THE BEAT that ends Goonstown's Act II (a pack's `wallchime` step; the OWNER ANSWERS of 4 Dec, C:
// "Jake is back in 1412, beaten and alone. The wall is thin. The next FaceTime rings, and he hears the elevator chime
// twice: once through the phone, once through the wall"):
//   1. Room 1412 at night, Jake alone (rooms-hw.js room-1412), held on screen (a linger)
//   2. the FaceTime from "Dana" (taunt.js, over the set): the masked face, its line; under it, at `at` s, the CHIME through
//      the phone, then again THROUGH THE WALL, later, muffled and low-passed (clue-audio.js wallChime, act2-rules.js WALL)
//   3. his head comes round to the wall, the lens pushes in on it (the shared wall, behind his bed)
//   4. (reveal: true, Act III's M11 only) the other side of it: Room 1413 (rooms-hw.js room-1413), Dana in the armchair by the drawn curtains,
//      a blanket round her shoulders, unharmed; the women masked by the window and the door; the phone on its tripod
// Tasteful by the owner's rule: she is pregnant; no restraint, no harm, nothing on screen threatens her.
//   step: { type: 'wallchime', id, time: '03:10', day: 5, who: 'Whiteout', lines: [{ who, text }], at: 2.4,
//           jake: { at: [x, z], face, pose }, wall: [x, y, z] (1412's shared wall), after: [{ who, text }], black, reveal, revealLines }
import * as THREE from 'three/webgpu';
import { runTaunt } from './taunt.js';

// THE WALL BEAT's staging in the bought 1412 (rooms-hw.js room1412Bought: the shared wall's face at x 3.08, the bed's
// headboard on it from z -0.6 to 1.75, its nightstands at z -0.9 and 1.95, the window's curtains at z -1.83): Jake at the
// strip of the shared wall between the window and the near nightstand, facing along the wall (+z), his LEFT palm flat on
// it by his head (the elbow bent and down, the fingers up and spread, the back of the hand to the room), his weight
// leaned into it (lean), his head tilted to it, the eyes down along the wall (listening, not looking). The lens:
// from the room's side over the bed, then, on his line, pushed in to a profile three-quarter (his head about 45 degrees
// off the lens). [x, z] marks; cams [from, to]
export const WALLBEAT = Object.freeze({
  at: [2.58, -1.5], face: 10, side: 'L', hand: [-0.43, 1.56, 0.24], pole: [-0.3, 0.75, -0.2], palm: [[0.12, 1, 0.18], [-1, 0, 0]], tilt: -0.3, lean: -0.08,
  listen: [2.86, 1.22, 0.35], lineLook: [2.92, 1.5, 0.05],
  wallCam: [[1.7, 1.66, -0.2], [1.86, 1.64, -0.46]], wallLook: [2.84, 1.5, -1.38], wallTall: [[1.55, 1.72, -0.05], [1.72, 1.69, -0.32]],
  // (on a phone held upright the line's lens is further back, wider and aimed between his face and the palm, so the
  // narrow frame holds both: 0.65 m across at the aim; the landscape push stays on his face)
  lineCam: [[2.12, 1.65, -0.27], [2.3, 1.64, -0.68]], lineTall: [[2.22, 1.64, 0.02], [2.32, 1.63, -0.21]], tallAim: [2.86, 1.6, -1.45], tallFov: [56, 50], lineAim: [2.62, 1.6, -1.42], push: 5,
  glow: [2.68, 1.4, -1.12], glowI: 0.5, key: [2.1, 1.95, -0.65], keyI: 1.6,
});

export async function runWallChime(R, d, t) {
  const { W } = R;
  const st = W.act2 = { ...(W.act2 || {}), wall: { state: 'room', heard: 0 } };
  const time = d.time || '03:10', day = d.day || 5;
  // (the bought room's: the bed's headboard against the +x wall, its face at x 3.08 (a ray from Jake's mark); the built
  // room's the same side)
  const wall = d.wall || [3.08, 1.38, 0.5];
  const jake = { who: 'Jake', at: d.jake?.at || [0.95, 1.55], face: d.jake?.face ?? 75, pose: d.jake?.pose || 'idle' };
  const head = [jake.at[0], 1.66, jake.at[1]], unsmile = [];
  // (on a phone held upright: the over-the-shoulder aimed between his head and the wall, wider, so both are in the tall frame)
  const tall = () => innerHeight > innerWidth, ots = [(head[0] + wall[0]) / 2 - 0.35, 1.55, (head[2] + wall[2]) / 2 + 0.2];
  // (a lens moved over time in the held set: from A to B, its look from LA to LB, eased; the next move or the end stops it)
  let mv = 0;
  const move = (A, B, LA, LB, f0, f1, secs) => {
    const id = ++mv, t0 = performance.now(), e = (u) => u * u * (3 - 2 * u), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const step = () => { if (id !== mv || st.wall.state === 'done') return; const u = Math.min(1, (performance.now() - t0) / 1000 / secs), k = e(u);
      try { R.setFrame?.({ pos: mix(A, B, k), look: mix(LA, LB, k), fov: f0 + (f1 - f0) * k }); } catch {} if (u < 1) requestAnimationFrame(step); };
    step();
  };
  // 1. the room at ten to midnight, the TV on (its blue the only light but the lamps'), Jake alone at the foot of the bed,
  // held; a slow creep in on him while the call rings
  await R.cutscene({ type: 'cutscene', id: `${d.id || 'wall'}-room`, set: { room: 'room-1412', time: d.roomTime || '23:50', day, night: d.night || 5, tv: true, mussed: false, people: [jake] },
    shots: d.shots || [{ cam: [0.15, 1.65, 2.4], to: [0.22, 1.66, 2.25], look: [1.1, 0.95, -1.0], fov: 62, dur: 2.2 }], linger: ['taunt', 'wallchime'] }, t);
  // 2. the call over the set, the chime twice in it
  st.wall.state = 'call';
  move([0.22, 1.66, 2.25], [0.3, 1.67, 2.1], [1.1, 0.95, -1.0], [1.3, 1.05, -0.4], 62, 54, 9);
  const lines = Array.isArray(d.lines) && d.lines.length ? d.lines : [{ who: d.who || 'Whiteout', text: '[placeholder] Room service, Hotel. Can you hear it?' }];
  // 3. THE BEAT (the lead, 4 Dec: it must read in the frame, chilling): the second chime lands and his head comes round to
  // the wall: (a) a close on his face from the wall's side, the TV's blue on him, as he turns to it; (b) he is AT THE WALL
  // (the lead's second pass, 4 Dec): the shared wall by the window, past the bed's nightstand (WALLBEAT.at), his palm flat
  // against it, the fingers spread, his head leaned to it (ahead of the framed print there, never on it), listening; no talk gesture on him from here (noTalk)
  const WB = { ...WALLBEAT, ...(d.wallBeat || {}) };
  // (the lights for his line, in the room from the start at nothing, so the push never waits for a pipeline: the phone's
  // cool glow from under his face and a soft warm key from the lens's side)
  const lights = [];
  try { const sc = R.setScene?.(); if (sc) for (const [c, at, dist] of [['#BFD3FF', WB.glow, 1.1], ['#FFE2C8', WB.key, 2.6]]) { const L = new THREE.PointLight(c, 0, dist, 2); L.position.set(...at); L.castShadow = false; sc.add(L); lights.push(L); } } catch {}
  const lightUp = (k, secs) => { const t0 = performance.now(), from = lights.map((L) => L.intensity), to = [WB.glowI * k, WB.keyI * k]; const step = () => { const u = Math.min(1, (performance.now() - t0) / 1000 / secs); lights.forEach((L, i) => { L.intensity = from[i] + (to[i] - from[i]) * u; }); if (u < 1 && st.wall.state !== 'done') requestAnimationFrame(step); }; step(); };
  const atWall = (lookAt, tilt) => { try { R.setAct?.([{ who: 'Jake', at: WB.at, face: WB.face, noTalk: true, tilt, lean: WB.lean, look: lookAt, hand: { side: WB.side, at: WB.hand, pole: WB.pole, palm: WB.palm, flat: true } }]); } catch {} };
  const onWall = () => {
    st.wall.heard = 2; st.wall.state = 'heard'; st.wall.t = performance.now();
    try { R.setAct?.([{ who: 'Jake', look: wall, noTalk: true }]); } catch {}
    // (no resting smile on him from here: the face set, the eyes on the wall)
    for (const f of W.faces || []) if (String(f.speaker) === (R.castName('Jake') || 'Jake') && f.baked) { unsmile.push([f, f.baked.state.smile]); f.baked.smileTo(0); }
    const fA = [2.05, 1.7, 1.05], fB = [1.9, 1.69, 1.12];
    move(fA, fB, head, [head[0] + 0.1, head[1] - 0.02, head[2] - 0.05], 30, 26, 1.8);
    st.wall.shot = 'face';
    // (the cut: he is at the wall, the palm on it, listening; the lens from the room's side over the bed, creeping in)
    setTimeout(() => { if (st.wall.state !== 'heard') return; st.wall.shot = 'wall'; atWall(WB.listen, WB.tilt); st.wall.palm = true;
      if (tall()) move(WB.wallTall[0], WB.wallTall[1], WB.wallLook, WB.wallLook, 58, 50, 4.4); else move(WB.wallCam[0], WB.wallCam[1], WB.wallLook, WB.wallLook, 44, 36, 4.4); }, 1900);
  };
  // (his line after the chime (N5.chime 9: "...Fourteen-thirteen."), said over the call, which goes dark on it: a slow push to
  // a profile three-quarter so his face reads, his body come round a little to the lens (the head never past 45 degrees
  // off his chest), the phone's glow and the key up on him)
  const tail = async ({ dark }) => {
    await R.delay(d.hold ?? 2.2, t);
    if (!st.wall.heard) onWall();
    if (!st.wall.palm) { atWall(WB.listen, WB.tilt); st.wall.palm = true; }
    st.wall.shot = 'line';
    atWall(WB.lineLook, WB.tilt * 0.5);
    lightUp(1, 1.2);
    if (tall()) move(WB.lineTall[0], WB.lineTall[1], WB.tallAim, WB.tallAim, WB.tallFov[0], WB.tallFov[1], WB.push); else move(WB.lineCam[0], WB.lineCam[1], WB.lineAim, WB.lineAim, 34, 26, WB.push);
    // (no subtitles by default (the owner): hidden as on the calls, unless the player turned them on)
    const noSubs = !document.body.classList.contains('a2-nosubs'); document.body.classList.add('a2-nosubs');
    try { const ls = d.after || []; for (let i = 0; i < ls.length; i++) { if (i === ls.length - 1) { dark(); st.wall.dark = +(performance.now() / 1000).toFixed(2); } await R.sayLine(R.castName(ls[i].who) || ls[i].who, ls[i].text, t, {}); } if (!ls.length) dark(); }
    finally { if (noSubs) setTimeout(() => document.body.classList.remove('a2-nosubs'), 400); }
    await R.delay(0.8, t);
  };
  await runTaunt(R, { type: 'taunt', id: `${d.id || 'wall'}-call`, who: d.who || 'Whiteout', reader: 'Whiteout', from: 'Dana', lines, clues: [], wall: { at: d.at ?? 2.4, on: onWall }, overSet: true, office: 'hideout', light: 'night', tail }, t);
  if (!st.wall.heard) onWall();
  if (d.black !== false) { try { await R.ui?.fade?.(1, 1.6); } catch {} st.wall.black = true; }
  mv++;
  for (const L of lights) L.removeFromParent();
  for (const [f, sm] of unsmile) try { f.baked.smileTo(sm); } catch {}
  try { R.setAct?.([{ who: 'Jake', noTalk: false, tilt: 0, lean: 0, hand: null }]); } catch {}
  // 4. (Act III, M11, only: reveal true) the other side of the wall. Never in Act II: 1413 is seen only through the
  // FaceTime there (ACT2-STAGING-NOTES section 3), and never Dana's face
  if (d.reveal === true) {
    try { await R.ui?.fade?.(0, 0.6); } catch {}
    st.wall.state = 'reveal';
    const people = [
      { who: 'Dana', at: [1.55, -2.0], face: 220, pose: 'sit', wear: ['blanket'] },
      { who: 'Whiteout', at: [-0.9, -1.6], face: 120, pose: 'idle' },
      { who: 'Rocky', at: [0.6, 2.2], face: 200, pose: 'arms' },
    ];
    await R.cutscene({ type: 'cutscene', id: `${d.id || 'wall'}-1413`, set: { room: 'room-1413', time, day, people },
      shots: d.revealShots || [
        { cam: [-1.6, 1.38, 0.95], look: [-2.7, 1.3, 0.9], to: [-1.25, 1.38, 0.95], fov: 48, dur: 2.0 },
        { cam: [-1.3, 1.65, 2.7], look: [1.2, 0.95, -1.8], fov: 56, dur: 2.6 },
        { cam: [0.4, 1.12, -0.7], look: [1.55, 0.95, -2.0], fov: 40, dur: 2.4 },
      ], lines: d.revealLines || [] }, t);
  }
  st.wall.state = 'done';
  return { heard: st.wall.heard };
}

// Mog City story runner: M09.puzzle's PLAYER-ONLY CUTAWAY inside 1413 (the screenplay's "Dana's victory", ACT2-STAGING-NOTES
// N4): right after the puzzle call, tight inside the room (no window, no door plate), never a face: Stitch's mask turned to
// the door a second too late and then to Dana; Dana's hands round her tea, not looking up; Whiteout's gloved thumb still on
// the phone. Jake never sees or hears it. Tasteful: Dana seated, unharmed, nothing threatens her.
//   { lines: [Stitch, Dana, Stitch], time, day }
export const CUTAWAY = Object.freeze({
  dana: { at: [1.55, -2.0], face: 330 }, stitch: { at: [0.85, -1.15], face: 0 }, whiteout: { at: [2.05, -1.0], face: 250 },
  lines: [{ who: 'Stitch', text: 'You waited for the elevator.' }, { who: 'Dana', text: 'I was counting.' }, { who: 'Stitch', text: 'Next time, I hold the phone.' }],
});
export async function runCutaway(R, c = {}, t) {
  const C = CUTAWAY, L = Array.isArray(c.lines) && c.lines.length ? c.lines : C.lines, st = (R.W.act2 ||= {});
  st.cutaway = { state: 'on', t0: performance.now() };
  const f = (h) => [Math.sin((h * Math.PI) / 180), Math.cos((h * Math.PI) / 180)];
  // (the cup in front of her chest; Stitch's head; Whiteout's phone hand: the shots' aims)
  const [dx, dz] = f(C.dana.face), cup = [C.dana.at[0] + dx * 0.27, 0.93, C.dana.at[1] + dz * 0.27];
  const sh = [C.stitch.at[0], 1.64, C.stitch.at[1]], [wx, wz] = f(C.whiteout.face), ph = [C.whiteout.at[0] + wx * 0.3, 1.42, C.whiteout.at[1] + wz * 0.3];
  const people = [
    { who: 'Dana', at: C.dana.at, face: C.dana.face, pose: 'sit', prop: 'teacup', look: 'prop' },
    { who: 'Stitch', at: C.stitch.at, face: C.stitch.face, pose: 'idle' },
    { who: 'Whiteout', at: C.whiteout.at, face: C.whiteout.face, pose: 'phone' },
  ];
  // (1) Stitch's mask from over Dana's shoulder, turned to the door, then round to Dana as she says it
  // (2) Dana's hands round the cup, low and close: her face out of the frame
  // (3) Whiteout's gloved thumb on the phone, Stitch's last line over it
  const sCam = [C.dana.at[0] - 0.22, 1.5, C.dana.at[1] + 0.62], cCam = [cup[0] + dx * 0.42 - dz * 0.22, 1.0, cup[2] + dz * 0.42 + dx * 0.22], wCam = [ph[0] + wx * 0.34 + wz * 0.2, 1.48, ph[2] + wz * 0.34 - wx * 0.2];
  await R.cutscene({ type: 'cutscene', id: `${c.id || 'cutaway'}-1413`, set: { room: 'room-1413', time: c.time || '12:06', day: c.day || 5, people },
    shots: c.shots || [
      { cam: sCam, look: sh, to: [sCam[0] - 0.02, sCam[1], sCam[2] - 0.025], fov: 30, dur: 1.1 },
      { cam: [sCam[0] - 0.02, sCam[1], sCam[2] - 0.025], look: sh, to: [sCam[0] - 0.05, sCam[1], sCam[2] - 0.06], fov: 29, dur: 2.4, act: [{ who: 'Stitch', face: 'Dana' }], who: L[0].who, text: L[0].text },
      { cam: cCam, look: cup, to: [cCam[0] - dx * 0.05, cCam[1] - 0.01, cCam[2] - dz * 0.05], fov: 30, dur: 2.4, who: L[1].who, text: L[1].text },
      { cam: wCam, look: ph, fov: 30, dur: 2.8, who: L[2].who, text: L[2].text },
    ] }, t);
  st.cutaway.state = 'done'; st.cutaway.secs = +((performance.now() - st.cutaway.t0) / 1000).toFixed(2);
  return st.cutaway;
}
