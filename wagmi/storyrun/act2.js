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
  // the wall. (a) a close on his face from the wall's side, the TV's blue on him, as he turns to it; (b) his eyes' line:
  // over his shoulder, his head dark against the headboard's wall, the lens creeping in on it; the call's voice goes on,
  // small, in the corner
  const onWall = () => {
    st.wall.heard = 2; st.wall.state = 'heard'; st.wall.t = performance.now();
    try { R.setAct?.([{ who: 'Jake', look: wall }]); } catch {}
    // (no resting smile on him from here: the face set, the eyes on the wall)
    for (const f of W.faces || []) if (String(f.speaker) === (R.castName('Jake') || 'Jake') && f.baked) { unsmile.push([f, f.baked.state.smile]); f.baked.smileTo(0); }
    const fA = [2.05, 1.7, 1.05], fB = [1.9, 1.69, 1.12];
    move(fA, fB, head, [head[0] + 0.1, head[1] - 0.02, head[2] - 0.05], 30, 26, 1.8);
    st.wall.shot = 'face';
    setTimeout(() => { if (st.wall.state !== 'heard') return; st.wall.shot = 'wall'; if (tall()) move([0.05, 1.78, 2.45], [0.2, 1.76, 2.25], ots, ots, 64, 56, 4.4); else move([0.2, 1.75, 2.25], [0.45, 1.73, 1.98], wall, wall, 46, 38, 4.4); }, 1900);
  };
  await runTaunt(R, { type: 'taunt', id: `${d.id || 'wall'}-call`, who: d.who || 'Whiteout', reader: 'Whiteout', from: 'Dana', lines, clues: [], wall: { at: d.at ?? 2.4, on: onWall }, overSet: true, office: 'hideout', light: 'night' }, t);
  if (!st.wall.heard) onWall();
  await R.delay(d.hold ?? 2.2, t);
  // (his line after it, to the wall (N5.chime 9: "...Fourteen-thirteen."): the same over-the-shoulder, closer; then black)
  st.wall.shot = 'line';
  if (tall()) move([0.2, 1.76, 2.25], [0.3, 1.75, 2.12], ots, ots, 56, 50, 5); else move([0.45, 1.73, 1.98], [0.62, 1.72, 1.84], wall, wall, 38, 32, 5);
  // (no subtitles by default (the owner): hidden as on the calls, unless the player turned them on)
  const noSubs = !document.body.classList.contains('a2-nosubs'); document.body.classList.add('a2-nosubs');
  try { for (const l of d.after || []) await R.sayLine(R.castName(l.who) || l.who, l.text, t, {}); } finally { if (noSubs) setTimeout(() => document.body.classList.remove('a2-nosubs'), 400); }
  await R.delay(0.8, t);
  if (d.black !== false) { try { await R.ui?.fade?.(1, 1.6); } catch {} st.wall.black = true; }
  mv++;
  for (const [f, sm] of unsmile) try { f.baked.smileTo(sm); } catch {}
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
