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
import { runTaunt } from './taunt.js';

export async function runWallChime(R, d, t) {
  const { W } = R;
  const st = W.act2 = { ...(W.act2 || {}), wall: { state: 'room', heard: 0 } };
  const time = d.time || '03:10', day = d.day || 5;
  // (1412's shared wall: the one behind the bed (the purchased room's and the built room's both put the bed against it))
  // (the purchased room's: the bed at [1.94, 0.6, 0.58], its wall beyond it on +x; the built room's the same side)
  const wall = d.wall || [3.2, 1.35, 0.55];
  const jake = { who: 'Jake', at: d.jake?.at || [0.95, 1.55], face: d.jake?.face ?? 75, pose: d.jake?.pose || 'idle' };
  // 1. the room, Jake alone, held
  await R.cutscene({ type: 'cutscene', id: `${d.id || 'wall'}-room`, set: { room: 'room-1412', time: d.roomTime || '23:50', day, night: d.night || 5, tv: true, people: [jake] },
    shots: d.shots || [{ cam: [0.15, 1.65, 2.4], look: [1.1, 0.95, -1.0], fov: 62, dur: 2.2 }], linger: ['taunt', 'wallchime'] }, t);
  // 2. the call over the set, the chime twice in it
  st.wall.state = 'call';
  const lines = Array.isArray(d.lines) && d.lines.length ? d.lines : [{ who: d.who || 'Whiteout', text: '[placeholder] Room service, Hotel. Can you hear it?' }];
  const onWall = () => {
    st.wall.heard = 2; st.wall.state = 'heard'; st.wall.t = performance.now();
    // 3. his head round to the wall, the lens on it
    try { R.setAct?.([{ who: 'Jake', look: wall }]); } catch {}
    setTimeout(() => { try { R.setFrame?.({ pos: [0.2, 1.55, 2.3], look: wall, fov: 40 }); } catch {} }, 900);
  };
  await runTaunt(R, { type: 'taunt', id: `${d.id || 'wall'}-call`, who: d.who || 'Whiteout', reader: 'Whiteout', from: 'Dana', lines, clues: [], wall: { at: d.at ?? 2.4, on: onWall }, overSet: true, office: 'hideout', light: 'night' }, t);
  if (!st.wall.heard) onWall();
  await R.delay(d.hold ?? 1.6, t);
  // (his line after it, to the wall (N5.chime 9: "...Fourteen-thirteen."), then black)
  for (const l of d.after || []) { try { R.setFrame?.({ pos: [wall[0] - 1.5, 1.4, wall[2] + 0.5], look: wall, fov: 34 }); } catch {} await R.sayLine(R.castName(l.who) || l.who, l.text, t, {}); }
  if (d.black !== false) { try { await R.ui?.fade?.(1, 1.1); } catch {} st.wall.black = true; }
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
