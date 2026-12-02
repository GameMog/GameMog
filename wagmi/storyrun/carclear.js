// Mog City story runner: never a person stood inside a car (Hotel Week, 2 Dec, the owner's 49.webp class). Pure.
// a spot moved out of any car standing over it (WAGMI.kerbBodies: the story's and the kerb's cars, [x, z, yaw, hw, hl])
export function clearOfCars(at, bodies = null, pad = 0.35) {
  let list = bodies; try { list = list || (typeof window !== 'undefined' && window.WAGMI?.kerbBodies?.(at.x, at.z, 6)) || []; } catch { list = []; }
  let { x, z } = at;
  for (const [cx, cz, yaw, hw, hl] of list) {
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - cx, dz = z - cz;
    // (the car's own frame: u across it, v along it (nose along +z at yaw 0))
    const u = dx * c - dz * s, v = dx * s + dz * c, W = hw + pad, L = hl + pad;
    if (Math.abs(u) >= W || Math.abs(v) >= L) continue;
    let nu = u, nv = v; if (W - Math.abs(u) <= L - Math.abs(v)) nu = Math.sign(u || 1) * W; else nv = Math.sign(v || 1) * L;
    x = cx + nu * c + nv * s; z = cz - nu * s + nv * c;
  }
  return x === at.x && z === at.z ? at : { ...at, x, z };
}

