// Mog City story runner: Goonstown Act III's M11 RESCUE (a pack's `rescue` step; the OWNER ANSWERS of 4 Dec, A-C):
// Jake and Jenna go next door; Ocampo, guilty, gives Jake the master key; Room 1413: Dana in the armchair, the three women
// (masked: the paint and the beanie) by the window, the bed and the desk; then Doug's task force storms in "on a tip" to
// take the credit; the women are CAUGHT and UNMASKED on camera, one by one (their faces seen for the first time: cast.unmask,
// for good); Dana, wrapped in Jenna's coat, to Jake, low: "He sent you everywhere else." Doug's cover holds.
// Tasteful: Dana seated and unharmed, nobody shot; the task force's guns drawn, never fired.
//   step: { type: 'rescue', id, time: '07:40', day: 6,
//           hall:     [{ who, text }]   at the door of 1413 (Ocampo's key; Jake and Jenna)
//           standoff: [{ who, text }]   in 1413, before the storm (the women, Dana, Jake, Jenna)
//           storm:    [{ who, text }]   Doug's task force in through the door (Doug first)
//           unmask:   [{ who: 'Whiteout' | 'Rocky' | 'Stitch', by: 'Det. Doug', line: { who, text } }]   in this order
//           after:    [{ who, text }]   Dana and Jake (her whisper last), Doug for the cameras
//           taskForce: ['Det. Doug', 'Ruiz', 'Officer A', 'Officer B'], women: ['Whiteout', 'Rocky', 'Stitch'] }
// Every line array may be empty: its scene still plays, held on its wide.
import { RESCUE } from './act2-rules.js';

const L = (x) => (Array.isArray(x) ? x.filter((l) => l && l.text) : []);
// (a close single on someone's head, the `rel` lens the sets read: from in front and a little to the side)
const single = (who, o = {}) => ({ cam: { rel: who, fwd: o.fwd ?? 1.35, right: o.right ?? 0.55, up: o.up ?? 0.04 }, look: { rel: who, up: o.look ?? -0.06 }, fov: o.fov ?? 34 });
const sayShot = (l, lens, extra = {}) => ({ ...lens, say: { who: l.who, text: l.text }, dur: extra.dur ?? Math.max(2.2, 0.9 + String(l.text).split(/\s+/).length * 0.36), ...extra });

export async function runRescue(R, d = {}, t) {
  const st = (R.W.act2 ||= {}); st.rescue = { state: 'hall', t0: performance.now(), unmasked: [] };
  const time = d.time || RESCUE.time, day = d.day ?? RESCUE.day, hero = R.heroName || 'Jake';
  const jenna = R.castName('Jenna') || R.castName('Mandi') || 'Jenna';
  const women = (d.women || RESCUE.women).map((w) => R.castName(w) || w), force = (d.taskForce || RESCUE.taskForce).map((w) => R.castName(w) || w);
  const doug = force[0];
  // ---- 1. the corridor: the door of 1413, Ocampo's master key
  const H = RESCUE.hall, hall = L(d.hall);
  await R.cutscene({ type: 'cutscene', id: `${d.id || 'rescue'}-hall`, set: { room: 'hotel-hallway-14', r1413: true, time, day, people: [
    // (Jake and Jenna side by side, turned to Ocampo and his key; the door of 1413 beside them)
    { who: 'player', at: H.jake, face: 'Ocampo' }, { who: jenna, at: H.jenna, face: 'Ocampo' },
    { who: R.castName('Ocampo') || 'Ocampo', at: H.ocampo, face: 'player', prop: 'tickets' }] },
  shots: [{ cam: H.wide.cam, look: H.wide.look, fov: H.wide.fov, dur: hall.length ? 1.6 : 3.2 },
    ...hall.map((l, i) => sayShot(l, single(l.who === 'Jake' ? 'player' : l.who, { right: i % 2 ? -0.55 : 0.55 })))] }, t);
  // ---- 2. 1413: the standoff (the women still masked)
  st.rescue.state = 'room';
  const P = RESCUE.room, standoff = L(d.standoff), storm = L(d.storm), unm = Array.isArray(d.unmask) && d.unmask.length ? d.unmask : women.map((w) => ({ who: w }));
  const people = [
    { who: R.castName('Dana') || 'Dana', at: P.dana, face: P.danaFace, pose: 'sit', wear: ['blanket'] },
    { who: 'player', at: P.jake, face: P.inFace }, { who: jenna, at: P.jenna, face: P.inFace },
    ...women.map((w, i) => ({ who: w, at: P.women[i % P.women.length], face: P.womenFace[i % P.womenFace.length], pose: 'idle' })),
    // (the task force behind the door until it opens: Doug first, then his three)
    ...force.map((w, i) => ({ who: w, at: P.outside[i % P.outside.length], face: P.inFace, hidden: true, prop: 'pistol' })),
  ];
  const shots = [
    { cam: P.wide.cam, look: P.wide.look, fov: P.wide.fov, dur: 2.4 },
    ...standoff.map((l, i) => sayShot(l, single(l.who === 'Jake' ? 'player' : l.who, { right: i % 2 ? -0.5 : 0.5 }))),
    // the door: Doug's task force in, fanned out, guns on the women
    { cam: P.doorCam.cam, look: P.doorCam.look, fov: P.doorCam.fov, dur: 2.2,
      act: force.map((w, i) => ({ who: w, hidden: false, walk: { to: P.storm[i % P.storm.length], secs: 1.4 + i * 0.25 } })) },
    ...storm.map((l, i) => sayShot(l, single(l.who === 'Jake' ? 'player' : l.who, { right: i % 2 ? -0.5 : 0.5 }))),
  ];
  // the capture: each woman in a close single as her paint and beanie come off (her face, for the first time)
  for (const u of unm) {
    const w = R.castName(u.who) || u.who; if (!women.includes(w)) continue;
    const by = u.by ? (R.castName(u.by) || u.by) : null;
    // (the paint and the beanie off on the cop's shot, her face out of it: the bare skin's first frame compiles there, not on
    // her line; then her face, for the first time, in a close single)
    shots.push({ ...(by ? single(by, { fwd: 1.5, right: -0.5, fov: 38 }) : { cam: P.wide.cam, look: P.wide.look, fov: P.wide.fov }), dur: 1.6,
      act: [...(by ? [{ who: by, face: w }] : []), { who: w, unmask: true }] });
    // (a face not yet ready for a close single is seen in the wide instead: u.wide, or RESCUE.wideFaces (Stitch's w3 head, logged))
    const lens = (u.wide ?? RESCUE.wideFaces.includes(u.who)) ? { cam: P.wide.cam, look: P.wide.look, fov: P.wide.fov } : single(w, { fwd: 1.25, right: 0.4, fov: 32 });
    shots.push(u.line?.text ? sayShot(u.line, lens) : { ...lens, dur: 2.2 });
    st.rescue.unmasked.push(w);
  }
  // ---- 3. after: Dana and Jake, her whisper; Doug for the cameras (his cover holds)
  const after = L(d.after);
  // (in custody: the women stood against the bed's wall, the task force over them, out of Jake and Dana's frame)
  shots.push({ cam: P.twoCam.cam, look: P.twoCam.look, fov: P.twoCam.fov, dur: 2.0, act: [{ who: 'player', walk: { to: P.byDana, secs: 1.6 }, face: R.castName('Dana') || 'Dana' },
    ...women.map((w, i) => ({ who: w, at: P.custody[i % P.custody.length], face: 90 })), ...force.map((w, i) => ({ who: w, at: P.guard[i % P.guard.length], face: 270 }))] });
  for (const [i, l] of after.entries()) shots.push(sayShot(l, single(l.who === 'Jake' ? 'player' : l.who, { right: i % 2 ? -0.5 : 0.5 })));
  await R.cutscene({ type: 'cutscene', id: `${d.id || 'rescue'}-1413`, set: { room: 'room-1413', time, day, people }, shots }, t);
  // (in case a shot was skipped: everyone the scene unmasked stays unmasked)
  for (const w of st.rescue.unmasked) try { R.cast?.unmask?.(w, true); } catch {}
  st.rescue.state = 'done'; st.rescue.secs = +((performance.now() - st.rescue.t0) / 1000).toFixed(2);
  return { unmasked: st.rescue.unmasked };
}
