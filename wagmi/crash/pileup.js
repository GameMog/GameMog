// Mog City (Goonstown B2): the pile-up. After a beat, the city's cars coming up on the wrecks react as drivers do in Low
// Sun (crash.js attention/surprise/profil, the panic brake and swerve, chaineVive; github.com/Nizm/low-sun, MIT, Lovis
// Odin), rewritten for Mog City's lanes (cities/sf/js/traffic.js) and wrecks (wrecks.js): each driver that comes on a wreck
// in its lane is drawn once (its attention): most brake hard, hazards on, some swerve; the inattentive (by how fast they
// come and how little room they have) brake too late and run into it, and a hard enough hit wrecks them too (wrecks.push),
// so the chain goes on from car to car. Capped: CHAIN cars a pile-up (8; 4 on a phone), and it watches only while the
// beat's accident is live (CHAIN_SECS after the last hit). Never the player's car: it stays in his hands.
//   const P = createPileup(W, api, { phone }); P.start(x, z) on a beat; P.update(dt) on the game clock; P.stats()
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const CHAIN = 8, CHAIN_PHONE = 4, CHAIN_SECS = 9;
// how likely a driver is not to stop in time: closing speed against the room left (Low Sun's surprise, in seconds to impact)
export function surprised(speed, gap, attention) {
  if (speed < 3) return false;
  const ttc = gap / speed, need = speed / 8.5; // (seconds to stop at a hard 8.5 m/s^2)
  return ttc < need * (0.6 + 0.8 * (1 - attention));
}

export function createPileup(W, api, { phone = false } = {}) {
  const wr = api.wrecks; if (!wr) return null;
  const cap = phone ? CHAIN_PHONE : CHAIN;
  const P = { live: 0, chained: 0, braked: 0, swerved: 0, at: null };
  const seen = new WeakMap(); // car -> { attentive, decided }
  P.start = (x, z) => { P.live = CHAIN_SECS; P.at = { x, z }; P.chained = 0; try { P.fed = W.app.trafficSystem?.feed?.(x, z, phone ? 2 : 4) || 0; } catch (e) { P.fed = 0; } };
  P.more = () => { if (P.live > 0) P.live = CHAIN_SECS; };
  P.update = (dt) => {
    if (P.live <= 0 || dt <= 0) return;
    P.live -= dt;
    const wrecks = wr.vehicles.filter((v) => v.edge && v.wreck && v._wreck && Math.hypot(v._wreck.x - P.at.x, v._wreck.z - P.at.z) < 90); P.wrecks = wrecks.length;
    if (!wrecks.length) return;
    for (const v of wr.vehicles) {
      if (!v.edge || v.wreck || v.bus || v.parked || !(v.speed > 1)) continue;
      const hy = v.yaw + (v.yawOffset || 0), fx = Math.sin(hy), fz = Math.cos(hy);
      // the nearest wreck ahead of it in its path
      let best = null, bg = 1e9;
      for (const w of wrecks) {
        const R = w._wreck, dx = R.x - v.x, dz = R.z - v.z, along = dx * fx + dz * fz, across = Math.abs(dx * fz - dz * fx);
        if (along < 1 || along > 60 || across > 2.6) continue;
        if (along < bg) { bg = along; best = w; }
      }
      if (!best) continue;
      P.seen = (P.seen || 0) + (seen.has(v) ? 0 : 1);
      // its driver sees it after a reaction time of its own (Low Sun's attention: 0.3 s alert to 2.1 s looking at a phone);
      // until then it drives on, then it brakes hard, hazards on, and may swerve where there is room
      let s = seen.get(v);
      if (!s) { const att = Math.random(); s = { react: 0.3 + (1 - att) * 1.8, t: 0, noticed: false, swerve: 0, hit: false }; seen.set(v, s); }
      s.t += dt;
      if (!s.noticed && s.t >= s.react) { s.noticed = true; P.braked++; v.blink = 2; if (Math.random() < 0.35) { s.swerve = Math.random() < 0.5 ? -1 : 1; P.swerved++; } }
      if (s.noticed) {
        v.speed = Math.max(0, v.speed - 9.5 * dt);
        if (s.swerve) { v.vx = (v.vx || 0) + fz * s.swerve * 2.2 * dt; v.vz = (v.vz || 0) - fx * s.swerve * 2.2 * dt; }
      }
      // too late: it reaches it still moving; on contact, the blow (and a wreck, hit hard enough)
      if (bg < 4.4) {
        const R = best._wreck, m = 1.4, sp = v.speed;
        if (sp > 2 && !s.hit && P.chained < cap) { s.hit = true;
          wr.push(v, -fx * sp * m * 0.9, -fz * sp * m * 0.9, v.x + fx * 2, v.z + fz * 2, sp > 4);
          wr.push(best, fx * sp * m * 0.9, fz * sp * m * 0.9, R.x, R.z, true);
          try { W.audio?.play?.('carHit', { pos: [R.x, 0.6, R.z], vol: clamp(sp / 14, 0.3, 1.1) }); api.fx?.spark(R.x, 0.55, R.z, -fz, fx, Math.round(clamp(sp * 1.4, 8, 26)), 7); } catch {}
          P.chained++; P.more();
        }
      }
    }
  };
  P.stats = () => ({ fed: P.fed || 0, wrecks: P.wrecks || 0, approached: P.seen || 0, live: +Math.max(0, P.live).toFixed(1), chained: P.chained, braked: P.braked, swerved: P.swerved, cap });
  return P;
}
