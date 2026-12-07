// Mog City (Goonstown B1): the crash beat's rules, plain (no three.js), for director.js and the tests. Ported from Low
// Sun (github.com/Nizm/low-sun, MIT, Lovis Odin): crash.js scaleDt and impact()'s slow motion, crash_cam.js's choice.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// (closing speed, m/s. Low Sun's RALENTI is 6.5 on its own scale; Mog City's cars hit far harder at boost, 20-55 m/s)
// The owner's rule (2 Dec): the crash beat comes ONLY with the car boosting (or within BOOST_MEMORY s of letting go)
// AND a major impact (closing speed BEAT m/s and up: ~40 mph; ordinary traffic contact, a scrape, a nudge at the lights
// or a kerb, is far under it). Every other hit keeps the game's ordinary crash: dents, sparks and its own crunch.
export const BEAT = 18, BOOST_MEMORY = 0.3, PUSH_K = 1.45;
// is this hit a beat? (d: the crash's 'hit' event; sinceBoost: seconds since the car last boosted, 0 while it does)
export function isBeat(d, sinceBoost) {
  if (!d || !(d.speed >= BEAT) || !(sinceBoost <= BOOST_MEMORY)) return false;
  if (d.kind === 'prop' && !d.solid) return false; // (a pole snapped or a bin sent flying is not a beat)
  return d.kind === 'car' || d.kind === 'wall' || d.kind === 'prop';
}
// the slow motion for a severity (Low Sun impact(): deeper and held longer the harder; the player's own hit)
// (C3.1, the owner: EXAGGERATED and PROLONGED, as Low Sun's own feels: deeper and held about half as long again as
// Low Sun's 1.5-4.5 s, 3.2-6.5 s by severity, inside a run of RUN_CAP s)
export const RUN_CAP = 10;
export function slowFor(sev) {
  const target = sev > 45 ? 0.1 : sev > 26 ? 0.12 : 0.16;
  const hold = clamp(2.4 + sev * 0.075, 3.2, 6.5);
  return { target, hold };
}
// Low Sun's scaleDt: the rate eases toward the target while held (tau 85 ms), then back up, softly then firmly
export function stepSlow(S, dt) {
  if (S.hold > 0 && S.run < RUN_CAP) {
    S.ts += (S.target - S.ts) * (1 - Math.exp(-dt / 0.085));
    S.hold -= dt; S.run += dt;
  } else {
    S.hold = 0;
    S.ts += (1 - S.ts) * (1 - Math.exp(-dt / (0.62 - 0.30 * clamp((S.ts - 0.2) / 0.6, 0, 1))));
    S.run = Math.max(0, S.run - dt * 0.7);
    if (S.ts > 0.985) { S.ts = 1; S.run = 0; }
  }
  return S.ts;
}
// the shots to try for a hit, in order (crash_cam.js's choice by the kind of hit: a nose-on hit from the front low, a
// side blow from the side, a wall from the side or high)
export function shotsFor(kind, front, lastFirst) {
  // (B2: eight shots, crash_cam.js's: the first two by the kind of hit, the rest to fall back on or follow with)
  let list = kind === 'wall' ? ['side', 'crane', 'wide', 'corner', 'orbit', 'wheel', 'low34', 'pursuit']
    : front < -0.5 ? ['low34', 'side', 'crane', 'orbit', 'corner', 'wheel', 'wide', 'pursuit']
    : front > 0.5 ? ['pursuit', 'side', 'corner', 'orbit', 'crane', 'low34', 'wide', 'wheel']
    : ['side', 'corner', 'orbit', 'crane', 'wheel', 'low34', 'wide', 'pursuit'];
  if (lastFirst && list[0] === lastFirst) list = [...list.slice(1, 3), list[0], ...list.slice(3)];
  return list;
}


// (a world's boost crashes asked for: its cine.chaos, or the address's ?chaos=1; ?chaos=0 turns them off)
export const CHAOS_WORLDS = new Set(['hotel-week']);
export function chaosOn(W, q = globalThis.location?.search || '') {
  const m = /[?&]chaos=(0|1)\b/.exec(q);
  if (m) return m[1] === '1';
  const d = W?.pack?.ok ? W.pack.def : null, c = d?.cine?.chaos;
  if (c === 'off' || c === false) return false;
  // (7 Dec, the owner: "on Goonstown, when you crash with boost you get that dramatic look, can this be rolled out platform
  // wide?": every world now, Mog City's own free roam and every story world, unless its cine.chaos says 'off'. Goonstown's
  // own extras (Low Sun's coupe in traffic, its chase light) stay its own: chaosFull)
  return true;
}
// (the crash director's Goonstown extras, the coupe in traffic and the hero light: Goonstown by its world id, or a world
// whose cine.chaos asks for them ('full'))
export function chaosFull(W) {
  const d = W?.pack?.ok ? W.pack.def : null, c = d?.cine?.chaos;
  return c === 'full' || CHAOS_WORLDS.has(d?.id);
}
