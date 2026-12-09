// Mog City story runner: a world's people on the street. A cast member (by display name, the world's cast) is a body,
// a face, a voice and a colour:
//   - Mog City's own people (registry 'mogcity/*') are native: Jane, Gears and Fiona through their own builders
//     (mission/jane.js, m3-set.js), Mr. Big and the Suits from their shipped models (assets/characters); Dan is the
//     player's own body (W.dan) and never spawned twice. The registry's copies of these GLBs are never fetched.
//   - forged people are their world's GLB (allowed URLs only: pack.js asset()), on Dan's 66-bone rig: Dan's clips under
//     their own, the export's armature turn taken out as Dan's is, their surfaces finished for the close lens (polish.js),
//     and a face from face.js (its jaw, lips and lids found from the geometry: any MakeHuman-built body) that moves with
//     their voice.
//   - the voice: each line of the world's voice plan with a clip is given to W.voice (radio/voices.js clip), so it plays
//     through the same chain as Mog City's own lines (subtitle, ducking, the phone filter, the mouth); a line with no
//     clip is its subtitle and Mog City's mumble at the speaker's pitch.
//   createCast(W, world) -> { color(name), f0(name), spawn(name, { x, z, heading }) -> figure, get(name), clear(),
//                             registerVoices(), isHero(name), native(name) }
//   figure: { name, root, head(v) (their eyes' world point), heading, at(x, z, h), dispose() }
// At most MAX bodies are kept (the oldest let go past it: geometry and textures disposed).
import { tuck } from './tuck.js';
import * as THREE from 'three/webgpu';
import { attribute, float, step, positionGeometry, vec3, abs, min, smoothstep, clamp as tclamp, pow } from 'three/tsl';
import { loadGLB, releaseGLB } from '../glb.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { createFace, dropFace } from '../face.js';
import { clearOfCars } from './carclear.js';
import { relaxArms } from '../combat/suitarms.js';
import { unhang, DAN_CLIPS } from './pack.js';
import { danOn, loadLoco, walkStyled, walkSpeedOf } from '../retarget.js';
import { polishBody, matchNeck } from './polish.js'; import { importRetry } from '../net.js';
import { createFootLock, FOOTLOCK } from '../footlock.js';
import { createShoulders } from '../shoulders.js';
import { createSeatHold } from './seathold.js';
import { armTo } from '../mission/m3-set.js';
import { createSlipMeter } from '../footslip.js';
import { createArmFold } from './armfold.js';
import { eyewearOf, wearGlasses, faceFit } from './eyewear.js';
const _head = new THREE.Vector3();
import { womenKit, NOT_ON_WOMEN, UNMASK_OFF, unmaskedKit } from './act2-rules.js';
import { unmask, coverSkin, coverCloth, tintBrows, tintHair, dyeCloth, heldTick, wear as wearOn, turnOnce, thisFrame } from './wardrobe.js';

// (8: a set's cutscene stands up to seven at once, the hero's double besides: sets.js)
const MAX = 8;
// the registry's people this repo ships, by model key: [builder, file]
const NATIVE = {
  'mogcity/jane': ['jane'], 'mogcity/gears': ['gears'], 'mogcity/fiona': ['fiona'],
  'mogcity/mrbig': ['glb', 'assets/characters/mrbig.glb'],
};
const SUIT = /^mogcity\/suit(-[a-z]+)?$/;
// a Suit's clip for one of Dan's names (wagmi/game.js), from the Suits' pack (assets/anim/suits-dan.glb)
const SUIT_CLIP = { idle: 'suitIdle', talk: 'suitIdle', phone: 'suitIdle', walk: 'suitWalk', walkCool: 'suitWalk2', walkHeavy: 'suitWalk', walkF: 'suitWalk',
  walkBack: 'suitBack', jog: 'jog', run: 'suitRun', sprint: 'suitDash', dash: 'suitDash', arms: 'suitIdleGuide', wave: 'suitTauntBye', shrug: 'suitTauntByebye',
  argue: 'suitIdleGuide', fight: 'guard', guardF: 'guard', guardL: 'suitLeft', guardR: 'suitRight', guardB: 'suitBack', jab: 'thugPunch1', cross: 'thugPunch2',
  hook: 'bruteSlam', hit: 'hitReact', hitChest: 'hitReact', hitHead: 'hitReact', fall: 'thugKnockdown', death: 'thugKnockdown', getup: 'thugGetUp' };
// a placeholder voice's pitch (Hz) for a line with no clip: the registry's where known, else by the cast's sheet
const F0 = { 'mogcity/dan': 110, 'mogcity/jane': 205, 'mogcity/mrbig': 95, 'mogcity/gears': 92, 'mogcity/fiona': 230 };

export function createCast(W, world) {
  const unmasked = new Set();
  const def = world.def, live = new Map(), order = [], doubles = new Map(), pins = new Map(), building = new Map(), bodyUrls = new Map();
  const touch = (name) => { const i = order.indexOf(name); if (i >= 0 && i < order.length - 1) { order.splice(i, 1); order.push(name); } };
  const scene = W.app.scene, cm = W.app.controllerManager;
  let danClips = null;
  const clipsOfDan = () => danClips || (danClips = loadLoco(loadGLB).then(() => loadGLB(DAN_CLIPS).catch(() => loadGLB('assets/characters/dan.glb'))).catch(() => null));
  const entry = (name) => world.castOf(name);
  const cast = {
    color(name) { const c = entry(name); return (c && c.color) || '#FFFFFF'; },
    f0(name) { const c = entry(name); if (c?.model && F0[c.model]) return F0[c.model]; const v = def.voice?.cast?.[name]?.block; const fem = v && /^[ab]f_/.test(v.base || ''); return (fem ? 205 : 118) * Math.pow(2, (v?.pitch || 0) / 12); },
    isHero: (name) => !!name && name === world.heroName,
    // (what a cast member always wears besides their entry's `wearing`: the Female Goon Squad's kit, act2-rules.js)
    kitOf: (name) => (unmasked.has(name) ? unmaskedKit(name) : womenKit(name)),
    // (Goonstown C4, M11: a woman caught and unmasked, for good: her paint, beanie and mask off every body of hers, her
    // face let go of its set menace; unmasking(names) sets who is unmasked at a mission's start (put back on the rest))
    unmask(name, on = true) {
      if (!womenKit(name).length) return false;
      if (on) unmasked.add(name); else unmasked.delete(name);
      for (const f of [live.get(name), doubles.get(name)]) {
        if (!f) continue;
        if (on) { for (const k of (f.alwaysWear || []).filter((k) => UNMASK_OFF.test(k))) try { wearOn(f, k, false); } catch {} f.alwaysWear = (f.alwaysWear || []).filter((k) => !UNMASK_OFF.test(k)); f.chin = 0; if (f.face) f.face.tenseHold = 0; 
          // (a MakeHuman head on a forged body (Rocky's w2, Stitch's w3): the body's own face lies under it; painted, both were
          // one white; bare, the two skins fought in blotches. The head's skin (the one with its own normal map) drawn in front)
          f.root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m && m.name === 'skin' && m.normalMap && !m.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8; m.needsUpdate = true; } });
          // (and the body's own face under it cut away: its skin past the neck (face-paint's 'fp' head weight) not drawn, so only
          // the head's own skin is seen; the turtleneck covers the seam)
          { let head = false; f.root.traverse((o) => { if (o.isMesh && /^mh-head/.test(o.name)) head = true; });
            if (head) f.root.traverse((o) => { if (!o.isSkinnedMesh || /^mh-/.test(o.name) || !o.geometry?.attributes?.fp) return; const m = o.material; if (!m || Array.isArray(m) || m.name !== 'skin' || m.userData.headCut) return;
              const c = m.clone(); c.userData = { ...m.userData, headCut: true }; c.opacityNode = float(1).sub(step(0.5, attribute('fp', 'vec3').x)); c.alphaTest = 0.5; c.needsUpdate = true; o.material = c; }); }
          }
        else { const kit = womenKit(name).filter((k) => !(f.alwaysWear || []).includes(k)); for (const k of kit) try { wearOn(f, k, true); } catch {} f.alwaysWear = [...(f.alwaysWear || []), ...kit]; f.chin = -0.09; if (f.face) f.face.tenseHold = 0.6; }
      }
      return true;
    },
    unmasking(names = []) { const want = new Set(names); for (const n of [...unmasked]) if (!want.has(n)) cast.unmask(n, false); for (const n of want) if (!unmasked.has(n)) cast.unmask(n, true); },
    isUnmasked: (name) => unmasked.has(name),
    native: (name) => !!entry(name)?.model,
    get: (name) => live.get(name) || null,
    // (the live cast's names: framing.js, the playtest's framing assert)
    names: () => [...live.keys()],
    // every shown head's middle (the live cast and the doubles; a hidden one, as a rider's own seat in his eye view, left
    // out): the lens's near-plane guard (lensguard.js headRoom)
    // (bones: [bone, its world position] pairs instead, for a caller that follows each head from frame to frame)
    heads(out = [], bones = false) {
      for (const M of [live, doubles]) for (const f of M.values()) {
        const b = f?.bones?.head; if (!b) continue;
        let vis = true; for (let o = f.root; o; o = o.parent) if (o.visible === false) { vis = false; break; }
        if (!vis || !f.root.parent) continue;
        const v = b.getWorldPosition(bones ? new THREE.Vector3() : _head); out.push(bones ? [b, v] : [v.x, v.y + 0.06, v.z]);
      }
      return out;
    },
    // the voice plan's clips into W.voice (a recorded registry line needs nothing: its words find its recording)
    registerVoices() {
      const V = W.voice, plan = def.voice; if (!V?.clip || !plan) return 0;
      let n = 0;
      for (const l of plan.lines || []) {
        if (l.rec) continue;
        const c = plan.clips?.[l.clip];
        const raw = c?.url || (plan.dir != null && l.clip ? `${plan.dir}${l.clip}.ogg` : null);
        const url = raw && world.asset(raw);
        // (fx: a line heard down a phone, a call's caller or a voicemail, plays through Mog City's phone band: the car phone too)
        if (url && V.clip(l.who, l.text, url, { dur: c?.secs || 0, fx: c?.acoustic || (l.fx === 'phone' ? 'phone' : null) })) n++; // (C3: a clip's manifest `acoustic` holds its place)
      }
      return n;
    },
    async spawn(name, at = null) {
      // (never stood inside a car: a mark inside a story or kerb car's box (49.webp's class, the line-up's suspect in the
      // cruiser's tyre) is moved out to its nearest side, 0.35 m clear; a seat (robotaxi.js seatIn) is meant to be in one)
      if (at && !at.seat) at = clearOfCars(at);
      // (asked for again: the last to be let go now, jh-polish2 A4)
      // (hwsr: a body built for another mission's dress (byMission) let go, so this mission's is built)
      if (live.has(name) && (live.get(name).variant || '') !== (entry(name)?.variant || '') && !building.has(name)) cast.remove(name);
      // (C3.4: stood up in the street, a body a ride left seated in its parked car (Mandi after the ride she drove in M09:
      // her figure still a child of the car, 700 m off, the street's spot taken as the car's own frame) is taken out of the car
      // to the city's scene first)
      if (live.has(name)) { const f = live.get(name); touch(name); if (at && !at.seat && f.root.parent && !f.root.parent.isScene && W.app?.scene && /^wagmi-hw|car|ride/i.test(f.root.parent.name || '')) { W.app.scene.attach(f.root); f.root.rotation.x = 0; f.root.rotation.z = 0; f.post = null; f.seatDrop = 0; f.root.userData.seatDrop = 0; if (f.root.userData.seatScale0 != null) { f.root.scale.setScalar(f.root.userData.seatScale0); delete f.root.userData.seatScale0; } try { tuck(f.root, false); } catch {} standUp(f); try { f.play?.("idle"); } catch {} } if (at) { f.at(at.x, at.z, at.heading ?? f.heading); if (!at.seat && f.root.parent?.isScene && !f.lying) { f.root.rotation.x = 0; f.root.rotation.z = 0; } } f.root.visible = true; return f; }
      const c = entry(name);
      if (!c || c.voiceOnly || c.pet) return null;
      if (cast.isHero(name)) return null;
      // (one build per name at a time: two asking at once (a call's office pooled while the opening call stands the same
      // person) each built a body, the second put over the first in live, and the office kept a body the cast no
      // longer knew: its call found it gone and built the office again mid-drive, jh-polish2 A4)
      if (building.has(name)) {
        await building.get(name);
        const f = live.get(name); if (!f) return null;
        touch(name); if (at) f.at(at.x, at.z, at.heading ?? f.heading); f.root.visible = true;
        return f;
      }
      let f = null;
      const job = build(name, c).catch((err) => { console.warn('[storyrun] cast', name, err); return null; });
      building.set(name, job);
      try { f = await job; } finally { building.delete(name); }
      if (!f) return null;
      // (hwsr characters: a world's cast entry may wear something on every appearance, `wearing: [kind]` (`wear` is the hero's own, pack.js WEARS) (wardrobe.js MAKERS:
      // Park's grey raincoat), shown before the first frame; a set's or a scene's own `wear` is kept apart from it)
      // (the Female Goon Squad's own kit (cast.kitOf) in place of the world's masks: their faces painted now, not masked)
      if (Array.isArray(c.wearing)) { const own = (cast.kitOf?.(name) || []).length > 0; f.alwaysWear = c.wearing.filter((k) => typeof k === 'string' && !(own && NOT_ON_WOMEN.test(k))); for (const k of f.alwaysWear) try { wearOn(f, k, true); } catch {} }
      // (Goonstown Act II, the owner, 4 Dec: the Female Goon Squad wherever they are stood, the same look as on their calls:
      // the mask, the beanie, the gloves and her own cut of black leather (act2-rules.js womenKit))
      { const kit = (cast.kitOf?.(name) || []).filter((k) => !(f.alwaysWear || []).includes(k)); if (kit.length) { f.alwaysWear = [...(f.alwaysWear || []), ...kit]; for (const k of kit) try { wearOn(f, k, true); } catch {} }
        // (menace (the owner's reference): the head a little down, the mouth flat and set, no resting smile)
        if ((cast.kitOf?.(name) || []).length) { f.chin = -0.09; if (f.face) { f.face.tenseHold = 0.6; try { f.face.baked?.smileTo?.(0); } catch {} } } }
      f.variant = c.variant || '';
      live.set(name, f); order.push(name);
      // (past MAX the one used longest ago goes, one a call's pooled office holds (pin) only when every other is held)
      // (C3.1.1, the owner at the hearing: "nobody speaking, lips weren't moving". A set of fifteen (the hearing, the party)
      // went over MAX, and the oldest bodies, the speakers already standing in the set, were let go: their faces dropped
      // (no lips) while the set kept drawing them. A body still in use (seen, or carried into a set's scene) is never let go;
      // over MAX with none free, the cast stays over until one is)
      while (order.length > MAX) { let k = order.findIndex((n) => !pins.get(n) && !(live.get(n)?.root && (live.get(n).root.visible || (live.get(n).root.parent && live.get(n).root.parent !== scene)))); if (k < 0) k = order.findIndex((n) => !(live.get(n)?.root && (live.get(n).root.visible || (live.get(n).root.parent && live.get(n).root.parent !== scene)))); if (k < 0) break; const old = order.splice(k, 1)[0]; live.get(old)?.dispose(); live.delete(old); }
      if (at) f.at(at.x, at.z, at.heading ?? 0);
      // (a world may stand someone a little shorter or taller: its cast's `scale`, 0.7 to 1.15; a stand-in teenager)
      if (typeof c.scale === 'number' && c.scale >= 0.7 && c.scale <= 1.15) f.root.scale.setScalar(c.scale);
      f.root.visible = true;
      return f;
    },
    // the hero's double: his own body as the cast's (his GLB on the clip pack, with a face), for a set's cutscene
    // (sets.js), where Dan's body (the player's, with the car) can't go; built once, kept
    async double(name) {
      if (doubles.has(name)) { const f = doubles.get(name); f.root.visible = true; return f; }
      const c = entry(name); if (!c || !(c.glb || c.model)) return null;
      let f = null; try { f = await build(name, c); } catch (err) { console.warn('[storyrun] double', name, err); return null; }
      // (the hero's own `wearing` on his double in every set too: Hotel Week's Jake wears his watch from Mission 01 (the
      // owner's approved plant, 2 Dec), seen in Dana's call; a set taking its own wear off leaves it on: f.alwaysWear)
      if (f && Array.isArray(c.wearing)) { f.alwaysWear = c.wearing.filter((k) => typeof k === 'string'); for (const k of f.alwaysWear) try { wearOn(f, k, true); } catch {} }
      if (f) doubles.set(name, f); return f;
    },
    // a body a call's pooled office stands (sets.js pool()): kept past the cast's MAX while it is pinned, so the office
    // is still whole when its call comes (PH-1's Marge was let go by the opening call's bodies, and her office built
    // again mid-drive: the stutter, jh-polish2 A4). Counted: pin(name, true) twice needs two pin(name, false)
    pin(name, on = true) { const n = Math.max(0, (pins.get(name) || 0) + (on ? 1 : -1)); if (n) pins.set(name, n); else pins.delete(name); return n; },
    get pinned() { return [...pins.keys()]; },
    remove(name) { const f = live.get(name); if (!f) return; f.dispose(); live.delete(name); const i = order.indexOf(name); if (i >= 0) order.splice(i, 1); },
    hide(name) { const f = live.get(name); if (f) f.root.visible = false; },
    clear() { for (const f of live.values()) f.dispose(); live.clear(); order.length = 0; },
    get live() { return [...live.keys()]; },
  };

  async function build(name, c) {
    const nat = c.model ? (SUIT.test(c.model) ? ['glb', 'assets/characters/thug.glb', true] : NATIVE[c.model]) : null;
    if (nat && nat[0] !== 'glb') {
      const m = nat[0] === 'jane' ? await importRetry(() => import('../mission/jane.js')).then((x) => x.buildJane(W)) : await importRetry(() => import('../mission/m3-set.js')).then((x) => (nat[0] === 'gears' ? x.buildGears(W) : x.buildFiona(W)));
      // (a stand-in's face answers to the world's name: Jane's body as Nina moves with Nina's lines, face.js face.speaker)
      if (m.face) m.face.speaker = name;
      return figureOf(name, m.root, m.mixer, m.bones, m.clips ? null : null, m.face, () => { scene.remove(m.root); }, m);
    }
    const url = nat ? nat[1] : world.asset(c.glb);
    if (!url) { console.warn('[storyrun] no allowed body for', name); return null; }
    const g = await loadGLB(url);
    const root = new THREE.Group(); root.name = 'storyrun-' + name.replace(/[^A-Za-z0-9]+/g, '-');
    const inner = skClone(g.scene); root.add(inner);
    // (a hand-built body's arm-hang bones levelled, as the hero's: pack.js unhang)
    unhang(inner);
    // (the export's armature turn out, as Dan's: wagmi/game.js)
    const arm = inner.getObjectByName('root')?.parent;
    if (arm && arm !== inner) { arm.quaternion.identity(); arm.position.y += c.model ? 0 : 0.02; }
    inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    // (a forged or hand-built body finished for the close lens: its cloth laid under the layer over it, soft hair edges,
    // its skin graded: polish.js; Mog City's own people as they shipped)
    // (the forge's painted mask, Hotel Week's masked men (the head's own skin tinted black): the skin given back; a
    // balaclava is worn over it where the story masks them, wardrobe.js)
    // (C3.4, the owner: "Mandi must look stunning", far better in Mandi's Revenge than here on the same file. A cast's
    // `heroPath`: the body finished exactly as a world's hero is (pack.js heroGLTF: the cover, the brows and hair, the polish,
    // the glasses), none of the cast's own steps over it: no unmask, no dyed cloth, no pose fix; a chin only where the world sets one)
    const hp = !nat && c.heroPath === true;
    // (C3.4, the owner on Mandi's lobby single: "face is obstructed, white huge sleeves are unnecessary". A cast's `sleeves`:
    // 'short' (a cut above the elbow) or 'none' (at the shoulder): the coat's triangles carried mostly by the arm's bones below
    // that point are not drawn (its index only: the mesh, its weights and the GLB untouched, the body panels and the collar as
    // they are; a triangle goes only when every corner of it is the arm's, so no edge is left ragged into the body))
    if (!nat && (c.sleeves === 'short' || c.sleeves === 'none')) try { inner.userData.sleeves = trimSleeves(inner, c.sleeves); } catch (err) { console.warn('[storyrun] sleeves', name, err); }
    if (!nat && !hp) try { unmask(inner); } catch {}
    // (the skin under its clothes not drawn, so a bent limb's skin doesn't poke through the cloth: wardrobe.js coverSkin)
    if (!nat) try { inner.updateMatrixWorld(true); coverSkin(inner); coverCloth(inner); } catch (err) { console.warn('[storyrun] cover', name, err); }
    if (!nat && c.brows) try { tintBrows(inner, c.brows); } catch {}
    if (!nat && c.hair) try { tintHair(inner, c.hair); } catch {}
    if (!nat && !hp && c.cloth) try { dyeCloth(inner, c.cloth); } catch {}
    // (a world's extra stood as someone else: a garment or a thing of the body's left off, by its material: `strip`)
    if (Array.isArray(c.strip)) inner.traverse((o) => { if (o.isMesh && c.strip.includes(o.material?.name)) o.visible = false; });
    // (C3.2, the owner on Dana's hair from behind, "a ragged helmet or hood": a world's `hairCards` flags the body's hair as
    // strand cards (polish.js flagged: Mandi's groom's route), its coverage kept, its cut hashed into strands; the mesh as it is)
    if (!nat && c.hairCards) inner.traverse((o) => { if (o.isMesh && /^hair$/.test(o.material?.name || '')) o.material.userData = { ...o.material.userData, hair: true }; });
    // (and `hairUnder` (a colour): a body whose groom has no under-layer (no hairUnder: Dana's cards hang from the crown's
    // sides as a curtain, and between them her scalp shows, painted brown, smooth and lit as skin: the owner's "helmet" from
    // behind) gets one at load, as Price's: the skin's own triangles over the scalp (behind a hairline from the brow to the
    // nape, the ears left out; the head frame: eyewear.js faceFit), a mesh of their own on the same skeleton, drawn just over
    // the skin (a depth offset), a matte mottled hair colour; the head's mesh as it is)
    if (!nat && typeof c.hairUnder === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c.hairUnder)) try { const F = faceFit(inner); if (F) {
      const skins = []; inner.traverse((o) => { if (o.isSkinnedMesh && o.material?.name === 'skin') skins.push(o); });
      const cvs = document.createElement('canvas'); cvs.width = cvs.height = 256; const x = cvs.getContext('2d'), base = new THREE.Color(c.hairUnder);
      let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let yy = 0; yy < 256; yy++) for (let xx = 0; xx < 256; xx += 2) { const k = 0.55 + 0.75 * rnd(); x.fillStyle = `rgb(${Math.min(255, base.r * 255 * k) | 0},${Math.min(255, base.g * 255 * k) | 0},${Math.min(255, base.b * 255 * k) | 0})`; x.fillRect(xx, yy, 2, 1); }
      const tex = new THREE.CanvasTexture(cvs); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14); tex.colorSpace = THREE.SRGBColorSpace;
      const q = new THREE.Vector3();
      for (const sk of skins) { const g = sk.geometry, P = g.attributes.position, idx = g.index; if (!idx) continue;
        const keep = new Uint8Array(P.count);
        for (let v = 0; v < P.count; v++) { q.fromBufferAttribute(P, v).applyMatrix4(sk.bindMatrix).applyMatrix4(F.inv);
          const back = Math.max(0, Math.min(1, (F.zE - 0.02 - q.z) / 0.17)), line = 0.065 - 0.15 * back; // (the hairline: at the brow 6.5 cm over the eyes, at the nape 8.5 cm under)
          const ear = Math.abs(q.x) > 0.062 && q.y < 0.035 && q.z > F.zE - 0.16;
          keep[v] = q.y > line && !ear && Math.abs(q.x) < 0.11 && q.y < 0.2 ? 1 : 0; }
        const tri = []; for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), cc = idx.getX(t + 2); if (keep[a] && keep[b] && keep[cc]) tri.push(a, b, cc); }
        if (tri.length < 30) continue;
        const ug = g.clone(); ug.setIndex(tri); ug.clearGroups();
        const um = new THREE.MeshStandardMaterial({ name: 'hairUnder', color: '#FFFFFF', map: g.attributes.uv ? tex : null, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
        if (!g.attributes.uv) um.color.copy(base);
        const U = new THREE.SkinnedMesh(ug, um); U.name = 'hair-under'; U.bind(sk.skeleton, sk.bindMatrix); U.castShadow = true; U.receiveShadow = true; U.frustumCulled = false;
        sk.parent.add(U); U.position.copy(sk.position); U.quaternion.copy(sk.quaternion); U.scale.copy(sk.scale); um.userData.polished = true; } } } catch (err) { console.warn('[storyrun] hairUnder', name, err); }
    // (C3.4, the owner: Det. Doug "looks like he is wearing a mask": the body's skin matched to his scanned head's at the neck, polish.js matchNeck)
    if (!nat && c.neckMatch) try { const r = matchNeck(inner); inner.userData.neckMatch = r; if (!r) console.warn('[storyrun] neckMatch: no seam found', name); } catch (err) { console.warn('[storyrun] neckMatch', name, err); }
    if (!nat) try { polishBody(inner); } catch (err) { console.warn('[storyrun] polish', name, err); }
    // (hwfix2, the owner's 20/31/33.webp: the shirt fronts under Det. Doug's, Price's and Ocampo's jackets read torn, white
    // and grey shards through the jacket's front: the shirt's shell lies within millimetres of the jacket's and the two
    // fight in the depth buffer at a distance. A body's outer garment is drawn a hair nearer than what is under it)
    try { inner.traverse((o) => { if (!o.isMesh || !/^(suit|jacket|coat|blazer|vest|lapel)/i.test(o.name || '')) return; for (const m of [].concat(o.material || [])) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; } }); } catch {}
    // (their glasses, when the world gives them: eyewear.js, on the head bone)
    { const e = !nat && eyewearOf(c); if (e) try { wearGlasses(inner, e); } catch (err) { console.warn('[storyrun] glasses', name, err); } }
    if (nat && nat[2]) try { W.combat?.dressSuit?.(inner, 'a'); } catch {}
    const bones = {}; inner.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const mixer = new THREE.AnimationMixer(inner);
    const own = g.animations.slice(), names = new Set(own.map((a) => a.name)), suit = !!(nat && nat[2]);
    let legRatio = 1, walkSp = 1;
    // (a Suit moves as the fight's Suits do: their pack, Dan's clips retargeted onto thug.glb's rig (combat/index.js),
    // a name of Dan's played as its Suit clip, standing by default: Dan's own clips only move a Suit's head (the rigs share
    // no other bone name), which left him in the rig's bind pose)
    if (suit) {
      const pack = await loadGLB('assets/anim/suits-dan.glb').catch(() => null);
      for (const a of pack?.animations || []) { const i = own.findIndex((x) => x.name === a.name); if (i >= 0) own[i] = a; else own.push(a); names.add(a.name); }
      try { relaxArms(own, g.scene); } catch {}
    } else {
      // (Dan's clips put on this body's own rest, a forged or hand-built body's: wagmi/retarget.js. Mr. Big as he shipped)
      // (s2q2: the body's own arm hang, a world's cast field `hang` (hw-hangs.json), read by danOn off the GLTF)
      if (!nat && c.hang && typeof c.hang === 'object') g.userData.hwHang = c.hang;
      // (hwfix3: the body's own pose fixes, a world's cast field `poseFix` ({ '*': 'hands' }: relaxed fingers), read by danOn)
      if (!nat && !hp && c.poseFix && typeof c.poseFix === 'object') g.userData.hwPoseFix = c.poseFix;
      const dan = await clipsOfDan(), rt = dan && !nat ? danOn(THREE, dan, g) : null;
      if (rt) legRatio = rt.legRatio;
      // (their walk style, when their entry's walk names one: retarget.js WALK_STYLES)
      for (const a of rt ? walkStyled(THREE, rt.clips, c.walk) : dan?.animations || []) if (!names.has(a.name)) own.push(a);
      if (rt) walkSp = walkSpeedOf(c.walk) / walkSpeedOf(null);
    }
    const find = (n) => (n ? THREE.AnimationClip.findByName(own, n) : null);
    const clip = suit ? (n) => find(n) || find(SUIT_CLIP[n]) : find;
    const idle = clip(!nat && c.idle === 'shift' ? 'idle' : c.idle) || (suit && find('suitIdle')) || clip('idle') || clip('thugIdle');
    if (idle) {
      const a = mixer.clipAction(idle); a.play();
      // (a forged person's idle from their own moment in it and at their own pace, by their name: two people on one set
      // no longer shift their weight in step, a still figure doesn't read as a clip on a loop)
      if (!nat) { let h = 2166136261; for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; a.time = (h % 997) / 997 * idle.duration; a.timeScale = 0.92 + ((h >>> 10) % 160) / 1000; }
    }
    let face = null;
    // (a cast member's face knobs (the pack's cast face { smile, open }): a resting smile on a baked face, the jaw's cap)
    // (C5.5, the owner: Jensen's mouth does not move: on a forged face whose lips the landmark finder misses, the jaw split
    // sits at the default 63 mm under the eyes, at his upper lip, and the lips move together. face.fix { parting, chin,
    // lipZ } (m, measured on the body) puts the split where his lips part)
    // (?facefix=Name:parting,chin,lipZ;Name2:...: a dev knob for fitting a face's lips, in place of its world face.fix)
    const ffq = (() => { try { const v = new URLSearchParams(location.search).get('facefix'); if (!v) return null; for (const part of v.split(';')) { const [n, nums] = part.split(':'); if (n === name) { const [pa, ch, lz] = nums.split(',').map(Number); return { parting: pa, chin: ch, lipZ: lz }; } } } catch {} return null; })();
    const fk0 = c.face && typeof c.face === 'object' ? c.face : {}, fk = ffq ? { ...fk0, fix: ffq } : fk0, num = (v, a, b, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    try { face = createFace(W, { speaker: name, inner, bones, head: true, open: num(fk.open, 0.2, 0.7, 0.45), smile: num(fk.smile, 0, 0.4, 0), stern: fk.stern === true, lids: typeof fk.lids === 'number' ? num(fk.lids, 0, 0.3, 0.3) : null, wake: num(fk.wake, 0, 0.6, 0), ...(fk.fix && typeof fk.fix === 'object' ? { fix: Object.fromEntries(Object.entries(fk.fix).filter(([k, v]) => ['parting', 'chin', 'lipZ', 'lidUp', 'lidMid'].includes(k) && Number.isFinite(v))) } : {}) }); } catch (err) { console.warn('[storyrun] face', name, err.message); }
    // (C5.5, coordinator: a face given face.fix opens its mouth, and the open mouth showed a flat grey slab, then (the atlas
    // texels dropped) a hard bright band. That band was the LOWER row riding up with the jaw; the upper row sat above the
    // opening. Now (fitted on Jensen in false colour, the mid-line frames): the lower row dropped 12 mm and back behind the
    // lower lip (hidden), the upper row 30% shorter from its edge, lowered 4 mm and 1 mm back: a narrow upper row under
    // the top lip over the dark mouth; shaded in bind space: value ~0.46 (0.55 read near white under a key light), darker to the corners, toward the back and at the
    // gum, a soft seam between the teeth, matte)
    // (C5.5: a face the finder reads itself (no fix) may still give its own teeth fit, face.teeth, to have its rows toned: Jenna's
    // bright upper row read as a white strip once her face came clear of the collar)
    if ((fk.fix && typeof fk.fix === 'object') || Array.isArray(fk.teeth)) teethShade(inner, fk.teeth);
    scene.add(root);
    bodyUrls.set(name, url);
    const f = figureOf(name, root, mixer, bones, own, face, () => {
      scene.remove(root);
      if (face) try { dropFace(W, face); } catch {}
      inner.traverse((o) => { if (o.isMesh) { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { for (const k of Object.keys(m)) if (m[k]?.isTexture) m[k].dispose(); m.dispose?.(); } } });
      // (29 Nov, phone memory: a forged body's parsed file let go with it, when no one else standing wears it; Mog City's
      // own people (the fights' Suits, Jane, Mr. Big) stay cached, the game itself uses them)
      if (bodyUrls.get(name) === url) bodyUrls.delete(name);
      if (!nat && ![...bodyUrls.values()].includes(url)) releaseGLB(url);
    });
    // (its clips by name, Dan's under its own: a fight's puppet (runner.js STEPS.fight) crossfades them itself)
    f.clip = clip; f.idleClip = idle || null;
    // (its feet planted where they land, its legs solved to them, its weight shifting standing: wagmi/footlock.js. A
    // Suit's rig (thug.glb) has none of Dan's leg names: left as its clips have it)
    if (!suit) { let h = 2166136261; for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; f.feet = createFootLock(THREE, root, bones, { seed: h });
      // (its shoulders kept down where the clips shrug them: wagmi/shoulders.js; made now, while its bones are at rest)
      // (and a cast field `shoulders: [lo, hi]` keeps each collarbone that many degrees above level on the street too, not
      // only in a set (sets.js): Det. Doug's standard human, 30 Nov)
      f.seat = createSeatHold(THREE, bones);
      // (C3.2, the owner's standing rule: the coat never covers Mandi's face. A cast's `chin` (rad, at most 0.25): the head
      // carried a little up out of a tall collar, every frame after the clip and the gaze (chinUp), so her mouth is clear)
      if (Number.isFinite(c.chin)) f.chin = Math.max(0, Math.min(0.25, c.chin)); if (Number.isFinite(c.gazeYaw)) f.gazeYaw = Math.max(0.2, Math.min(GAZE.yaw, c.gazeYaw)); // (C3.4: a body that turns to whom it looks at sooner: its head never far round from its chest (Mandi over her collar)) // (C3.4: on the hero path too, when the world asks: a gentler knob)
      if (c.stance === 'hero') f.stance = 'hero';
      f.shoulders = createShoulders(THREE, root, bones, { ref: clip('idle'), range: Array.isArray(c.shoulders) && c.shoulders.length === 2 ? c.shoulders.map(Number) : null });
      // (arms folded, held: now and then let go a while, the weight on one hip, then folded again: fidget() below)
      // (hwfix3, the owner's 36/41-45.webp: Dan's 'shift' take on a forged body is a hunch, the head bowed into the collar,
      // the shoulders up round the ears and the arms hung forward off them: Mercer's "gorilla barrel", Jake's sway, every
      // folded-arms person's release. A forged body lets go into the plain idle; a Suit or Dan himself keeps 'shift')
      const fa = clip('arms'), fr = (nat ? clip('shift') : null) || clip('idle');
      // (C5.4.1: cast field fidget: false keeps the arms folded (Auntie: her let-go idle sank her forearms into her front))
      if (fa && fr && fr !== fa && c.fidget !== false) f.fidget = fidget(mixer, mixer.clipAction(fa), mixer.clipAction(fr), h);
      // (and while they are folded, the forearms laid on this body's own front, armfold.js)
      if (fa && !nat) try { f.fold = createArmFold(inner, root, bones, mixer, fa, { at: c.foldAt, hands: c.foldHands, lat: c.foldLat }); } catch (e) { console.warn('[storyrun] arm fold', name, e); } }
    // (its leg over Dan's: a gait's capture speed times it is the pace its feet stay planted at, sets.js / runner.js walks)
    f.legRatio = legRatio * walkSp;
    // (played: evaluated at once, so its bones are the clip's from the first read, not the state they were first bound in: sets.js blend)
    // (fade > 0: cross-faded from the clip it played last, the way a walk starts and stops; 0, a cut, as before. The action
    // returned (truthy), so a caller can set its pace)
    f.play = (n, loop = true, fade = 0) => { const cl = clip(n); if (!cl) return false; const a = mixer.clipAction(cl), prev = f.current;
      if (fade > 0 && prev && prev !== a && prev.isRunning()) { a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); a.play(); prev.crossFadeTo(a, fade, false); }
      else { mixer.stopAllAction(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.setEffectiveTimeScale(1); a.play(); mixer.update(0); }
      f.current = a; return a; };
    return f;
  }
  function figureOf(name, root, mixer, bones, clips, face, dispose, nativeP = null) {
    const f = {
      name, root, mixer, bones, face, heading: 0, native: nativeP,
      // (hwfix2, the owner's 26/27/29/30.webp: Det. Doug stood on his line-up mark leaning 30 degrees back, and frozen
      // mid-stride: put on a mark a few metres off, or turned on it, the feet stayed planted where they had been (the foot
      // lock counts only a move over its JUMP as a new place) and the legs pulled the hips over. Put somewhere, the feet
      // are let go and planted again where he now stands)
      at(x, z, h = f.heading) { f.heading = h; root.position.set(x, cm.getGroundHeight(x, z, 'person'), z); root.rotation.y = h; root.visible = true; try { f.feet?.release?.(); } catch {} },
      head(v = new THREE.Vector3()) { const b = bones.head; if (b) { b.getWorldPosition(v); return v; } return v.copy(root.position).setY(root.position.y + 1.6); },
      lookAt(p) { if (!p) return; f.heading = Math.atan2(p.x - root.position.x, p.z - root.position.z); root.rotation.y = f.heading; },
      update(dt) { if (root.visible && mixer && !nativeP?.rig?.active) mixer.update(dt); },
      dispose,
    };
    if (nativeP && nativeP.rig && !f.play) {
      const have = nativeP.clips || [];
      const pick = have.includes('idle') ? 'idle' : have.includes('thugIdle') ? 'thugIdle' : have[0];
      if (pick) try { nativeP.rig.set([[0, pick]]); } catch {}
      let t = 0; f.update = (dt) => { if (!root.visible) return; t += dt; try { nativeP.rig.pose(t); } catch { mixer?.update(dt); } };
    }
    return f;
  }
  // every live body's clips each frame (the pause holds them)
  let last = performance.now();
  (function tick() {
    requestAnimationFrame(tick);
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (W.paused) return;
    // (a body held still: an opening's name card freezes its frame on them, runner.js openCard)
    // (then a set's arms over the clip: a hug, a hand held: sets.js post)
    // (?slip=1: the hero's own feet too, on foot: game.js's stand and plant, not this)
    if (HERO) try { const P = W.person, B = W.dan?.bones; if (P?.mesh?.visible && B && W.app?.controllerManager?.activeMode === 'person') { W.heroSlip = HERO; for (const s of ['L', 'R']) if (B['foot_' + s]) HERO.sample('hero' + s, B['foot_' + s].getWorldPosition(_sv), P.position.y, P.position, dt); } } catch {}
    // (C3.1, the owner on M01's call: "Jake sways way too much". In a graded world (Goonstown), a cast body
    // standing in its idle (the weight shifting from hip to hip over a few seconds) plays that idle at STILL of its pace:
    // a breath and a slow shift at most, the head left to turn for eye contact; a body on the phone is slowed again by
    // its set (sets.js phoneOf: the mixer at 0.3). Walks, talks, fights and sits keep their pace)
    const still = !!W.cineGrade;
    FOOTLOCK.swayK = still ? 0.3 : 1;
    // (and the hero's own body standing in a scene (his idle on the street, a call on foot): the same, while a scene plays)
    try { const Q = W.dan, hs = still && !!W.cutscene; if (Q?.act) for (const n of ['idle', 'shift']) { const a = Q.clips?.includes(n) ? Q.act(n) : null; if (a && (hs || a.__still)) { const want = hs ? STILL : 1; if (a.timeScale !== want) a.timeScale = want; a.__still = hs; } } } catch {}
    // (C3.2, the owner: Victor shot must LIE FLAT and STILL: a body laid on the floor (f.lying, sets.js lie) gets none of
    // this (no slowed idle, no breath, no fidget, no head turn, no talk gesture, no rest idle): its mixer and its set's pose only)
    // (the weight shift so slowed, a breath in its place: the chest's slow rise and fall, ~0.7 degrees over 4.2 s, after
    // the clip (breathe(), below))
    for (const f of [...live.values(), ...doubles.values()]) if (f.mixer?._actions && !f.lying && !f.posed) for (const a of f.mixer._actions) { const n = a.getClip?.()?.name || ''; if (STILL_IDLE.test(n)) { const want = still ? STILL : 1; if (a.timeScale !== want && (still || a.__still)) { a.timeScale = want; a.__still = still; } } }
    for (const f of [...live.values(), ...doubles.values()]) if ((f.lying || f.posed) && !f.hold) try { f.update(dt); f.feet?.restore(); f.post?.(dt); if (f.feet) f.feet.apply(dt, { idle: false, seated: true }); } catch {} else if (!f.hold) try { f.fidget?.(dt); f.update(dt); if (still) breathe(f, now); f.feet?.restore(); f.shoulders?.restore(); f.seat?.restore(); f.post?.(dt); if (f.feet) { const top = topClip(f); f.feet.apply(dt, { idle: IDLES.test(top), seated: SEATED.test(top) || !!f.noPlant }); slipOf(f, dt, top); } f.shoulders?.apply(); if (!(f.handsAt && performance.now() - f.handsAt < 250)) f.fold?.(); if (f.held) heldTick(f); gazeStep(f, dt); neckLimit(f); chinUp(f); if (f.seat) f.seat.apply(dt, SEATED.test(topClip(f)) || !!(f.root.parent && !f.root.parent.isScene)); talkLow(f); heroStance(f); restIdle(f); } catch {}
  })();
  // every body the cast holds, the doubles too (a probe's: the foot-slip meter)
  cast.figures = () => [...live.values(), ...doubles.values()];
  cast.fidgets = () => FID.n;
  return cast;
}

// Arms folded and held (a cast's idle 'arms', or a scene's): nobody holds that for minutes (the audit's ww6-01, the
// reunion's deckhands and Jay locked in one pose). While the folded arms play alone, every FID.every s (their own
// rhythm, by name) they are let go for FID.hold s, the clip crossfaded (FID.ease) to the relaxed idle (Dan's shift,
// else his idle), then folded again. Anything else played on them (a talk, a walk, a scene's pose, a fight) takes
// over at once: the relaxed idle fades away and the folded arms are left at their full weight for whoever plays them.
// (FID.n: how many times arms were let go this session, for a check)
export const FID = { every: [7, 15], hold: [3.5, 6.5], ease: 0.7, first: [3, 9], n: 0 };
function fidget(mixer, base, rel, seed) {
  let t = 0, k = 0, phase = 'arms', mark = FID.first[0] + ((seed >>> 3) % 1000) / 1000 * (FID.first[1] - FID.first[0]), n = seed;
  const rnd = () => ((n = Math.imul(n ^ (n >>> 15), 2246822507) >>> 0) % 1000) / 1000;
  rel.setLoop(THREE.LoopRepeat, Infinity); rel.clampWhenFinished = false;
  return (dt) => {
    t += dt;
    let others = false; for (const a of mixer._actions) if (a !== base && a !== rel && a.isRunning() && a.getEffectiveWeight() > 0.02) { others = true; break; }
    if (!base.isRunning() || others) {
      if (rel.isRunning() && k > 0) { rel.fadeOut(0.3); k = 0; }
      if (!base.isRunning()) base.setEffectiveWeight(1);
      phase = 'arms'; mark = t + FID.first[0]; return;
    }
    if (phase === 'arms' && t >= mark) { phase = 'rel'; FID.n++; mark = t + FID.hold[0] + rnd() * (FID.hold[1] - FID.hold[0]); if (!rel.isRunning() || rel.getEffectiveWeight() < 0.01) { rel.reset(); rel.setEffectiveTimeScale(1); rel.setEffectiveWeight(0); rel.play(); } }
    else if (phase === 'rel' && t >= mark) { phase = 'arms'; mark = t + FID.every[0] + rnd() * (FID.every[1] - FID.every[0]); }
    k += ((phase === 'rel' ? 1 : 0) - k) * Math.min(1, dt / FID.ease);
    if (phase === 'arms' && k < 0.005) { k = 0; if (rel.isRunning()) rel.stop(); base.setEffectiveWeight(1); return; }
    rel.setEffectiveWeight(k); base.setEffectiveWeight(1 - k);
  };
}

// standing, by the clip that has the most of the body: an idle, a talk, a phone held (a walk, a fight, a sit: not)
// (C3.1: the standing idles a scene holds near still, and how far: cast.js's frame loop)
export const STILL_IDLE = /^(idle|idleLook|shift|suitIdle|thugIdle)$/, STILL = 0.06;
const _bq = new THREE.Quaternion(), _bx = new THREE.Vector3(1, 0, 0);
function breathe(f, now) {
  const a = f.mixer?._actions?.find((x) => x.isRunning() && x.getEffectiveWeight() > 0.5 && STILL_IDLE.test(x.getClip?.()?.name || ''));
  const b = a && (f.bones?.spine04 || f.bones?.spine03); if (!b) return;
  // (over the clip's own value: the mixer writes a bone only when its value changes, so last frame's breath is taken off first)
  // (C3.4: the neck limit's turn of this bone (turnOnce, after the breath) taken back first, so neither stacks on the other:
  // each had kept the other's last write as its new base, and the upper back wound round further every frame Mandi looked
  // past the limit at M09's florist, folded over and twisted)
  const u = b.userData; if (u.hwWrote && b.quaternion.equals(u.hwWrote)) { b.quaternion.copy(u.hwBase); u.hwFrame = -1; }
  if (u.brWrote && b.quaternion.equals(u.brWrote)) b.quaternion.copy(u.brBase); (u.brBase ||= new THREE.Quaternion()).copy(b.quaternion);
  b.quaternion.multiply(_bq.setFromAxisAngle(_bx, 0.012 * Math.sin((now / 1000) * (2 * Math.PI / 4.2) + (f.seed || 0)))); (u.brWrote ||= new THREE.Quaternion()).copy(b.quaternion);
}
const IDLES = /^(idle|idleLook|shift|arms|phone|phoneCall|talk|argue|shrug|suitIdle|thugIdle|drunkIdle|leanBar)$/;
const SEATED = /^(sit|sitTalk|drive|ride|lie|sleep)/;
// (C3, the lens rule "the speaker is never covered", by their own arms too: Mandi's talk at the kerb raised both fur
// sleeves in front of her face for the whole line. In a graded world a talking body's hands stay under its chin: a wrist
// the talk clip puts over the chest line (its shoulders' height less 12 cm) is reached down to that line, where it was
// across and ahead, the elbow kept down and out. The talk's other gestures, under the line, are its own)
const TALKISH = /^(talk|sitTalk|argue|explain|gesture|shrug|insist|plead)/i;
const _tw = new THREE.Vector3(), _ts = new THREE.Vector3(), _te = new THREE.Vector3(), _tt = new THREE.Vector3();
// (C3: a body left with nothing playing (a fight's one-shot clip ran out and was let go: Mandi after the kerb fight held
// the last frame of a kick for the rest of the scene, both fur sleeves up over her face) eases back into its own idle)
function restIdle(f) {
  // (C3.2: a body laid on the floor (sets.js lie: f.lying) holds its frame; never eased back into a standing idle)
  if (!f.mixer || !f.idleClip || f.hold || f.held || f.lying) return;
  for (const a of f.mixer._actions) if (a.isRunning() && a.getEffectiveWeight() > 0.02) return;
  const a = f.mixer.clipAction(f.idleClip); a.reset(); a.setEffectiveWeight(1); a.fadeIn(0.4); a.play();
}
function talkLow(f) {
  if (!globalThis.WAGMI?.cineGrade || !f.bones?.wrist_L || !f.mixer || f.held || f.hold) return;
  if (!TALKISH.test(topClip(f))) return;
  const B = f.bones;
  for (const s of ['L', 'R']) {
    const w = B['wrist_' + s], u = B['upperarm01_' + s], e = B['lowerarm01_' + s]; if (!w || !u || !e) continue;
    w.getWorldPosition(_tw); u.getWorldPosition(_ts);
    const line = _ts.y - 0.12; if (_tw.y <= line) continue;
    e.getWorldPosition(_te); _te.y -= 0.12;
    try { armTo(B, s, _tt.set(_tw.x, line, _tw.z), _te, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); } catch {}
  }
}
// (C3.4, the owner: "Mandi needs to be perfect, the sleeves are blocking her beautiful body". A cast's `stance: 'hero'`:
// standing, idle or talking, her arms never in front of her: the right hand on the hip, the elbow out and back so that
// sleeve falls to the side and the coat is swept back off the body there; the left arm relaxed down at her side a little
// behind the body's line. After the clip and the set's own arms; not while she holds something, sits, walks or fights)
const STANCE_CLIPS = /^(idle|idleLook|shift|arms|talk|argue|explain|gesture|shrug|listen|nod|stand|think|wait)/i;
const _hs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
// (?stance=0: the hero stance off, for a before shot or a probe)
const NO_STANCE = /[?&]stance=0\b/.test(globalThis.location?.search || '');
const FORCE_CAPED = /[?&]stance=caped\b/.test(globalThis.location?.search || ''); // (?stance=caped: every hero stance caped, for a turnaround check)
// (C3.4: a body taken out of a car's seat stood at M09's florist folded at the hips, head thrown back: the drive clip's
// sitting pose stayed on every bone the idle does not key (the mixer writes a bone only when its value changes). Its
// skeleton back to the rest pose and its clips started over, so the idle stands it up whole)
// (C4.1, the owner's live play: Det. Doug and Jake stood with their arms out level, sleeves stretched, in every scene after
// a ride (M02's door, C3.4 the same). The skeleton's bind pose is not the standing body's: a forged body is posed at
// load (pose-fix, the arm-hang levelled, the shoulders' range) and Dan's clips key its arms relative to that; the bind
// pose put the upper arms back to the forge's T, and the idle (whose arm keys barely move) never wrote them again. So the
// body's own standing pose is kept when it sits (snapStand) and put back when it stands, the bind pose only without one)
export function snapStand(f) {
  if (!f?.root || f._standSnap) return;
  const out = []; f.root.traverse((o) => { if (o.isBone || /^armhang_[LR]$/.test(o.name)) out.push([o, o.quaternion.clone(), o.position.clone(), o.scale.clone()]); });
  f._standSnap = out;
}
export function standUp(f) {
  if (f._standSnap) { for (const [o, q, p, sc] of f._standSnap) { o.quaternion.copy(q); o.position.copy(p); o.scale.copy(sc); } f._standSnap = null; }
  else try { f.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.pose(); }); } catch {}
  // (and the mixer's bindings dropped: it writes a bone only when the value changes, so a cached idle value would leave the
  // rest pose's arms out)
  try { f.mixer?.stopAllAction(); f.mixer?.uncacheRoot(f.mixer.getRoot()); f.current = null; } catch {}
}
function heroStance(f) {
  if (f.stance !== 'hero' || NO_STANCE || f.held || f.hold || f.lying || !f.bones?.upperarm01_L || !f.mixer) return;
  if (f.root.parent && !f.root.parent.isScene) return; // (in a car)
  if (!STANCE_CLIPS.test(topClip(f))) return;
  const B = f.bones, [sL, sR, right, fwd, up, tg, pole] = _hs;
  B.upperarm01_L.getWorldPosition(sL); B.upperarm01_R.getWorldPosition(sR);
  right.subVectors(sR, sL); right.y = 0; const w = right.length(); if (!(w > 0.15 && w < 0.7)) return; right.normalize();
  up.set(0, 1, 0); fwd.crossVectors(up, right).normalize();
  // (C3.4, the owner: on the kerb her arms down inside the coat, worn as a cape: a shot's stance 'caped' (runner.js
  // W.hwShotStance). Each hand straight down her side, a little behind the line of her body and in to the thigh, so the
  // coat's fronts fall over arm and hand; the elbow kept back)
  // (C3.4, the owner on the fuse wide: "right arm is sticking out": with her hands on her hips her elbows jut out through the
  // sleeveless coat's armholes in any wide or medium. Caped is her stance everywhere now; a shot's stance 'hips' asks for the other)
  if (FORCE_CAPED || globalThis.WAGMI?.hwShotStance !== 'hips') {
    for (const [s0, sg, side] of [[sR, 1, 'R'], [sL, -1, 'L']]) {
      // (in to the thigh and a touch forward, under the coat's front panels: further back the forearm passed out through its back)
      tg.copy(s0).addScaledVector(up, -0.6).addScaledVector(right, sg * -0.05).addScaledVector(fwd, 0.015); /* (not in front of her: 9 cm in had brought the hands to her middle, seen between the open fronts) */
      pole.copy(s0).addScaledVector(up, -0.3).addScaledVector(right, sg * -0.03).addScaledVector(fwd, -0.3); /* (the elbow in against the ribs: the upper arm behind the coat's side panel, not out through the armhole in profile) */
      try { armTo(B, side, tg, pole, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); } catch {}
    }
    return;
  }
  // (the right hand on the hip: down the side to the top of the pelvis, the elbow out to the side and back)
  tg.copy(sR).addScaledVector(up, -0.47).addScaledVector(right, 0.06).addScaledVector(fwd, 0.015);
  pole.copy(sR).addScaledVector(right, 0.4).addScaledVector(up, -0.22).addScaledVector(fwd, -0.16);
  try { armTo(B, 'R', tg, pole, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); } catch {}
  // (and the left hand on the left hip the same, the elbow out and back: with both elbows out the coat's fronts are held
  // open off her body (they hang from her arms), so it frames her and never falls across her top (the lead, 4 Dec))
  tg.copy(sL).addScaledVector(up, -0.47).addScaledVector(right, -0.06).addScaledVector(fwd, 0.015);
  pole.copy(sL).addScaledVector(right, -0.4).addScaledVector(up, -0.22).addScaledVector(fwd, -0.16);
  try { armTo(B, 'L', tg, pole, 1, ['upperarm01_', 'lowerarm01_', 'wrist_']); } catch {}
}
function trimSleeves(inner, mode) {
  // (the sleeve gathered in, not cut: each coat vertex carried by the forearm's bones (below the elbow) drawn onto the
  // forearm's own line, all the way where the forearm carries it wholly, so the cuff and the lower sleeve fold away inside
  // the bare arm and the sleeve ends at the elbow in a smooth taper; above the elbow it is slimmed (mode 'short': to 70 %,
  // 'none': to the arm, a bare shoulder). Bind-space positions only: no triangle removed (no edge, no shard), the weights,
  // the body panels and the collar untouched; the GLB as it is)
  const LOW = /^(lowerarm|wrist|hand|finger|thumb|index|middle|ring|pinky|metacarpal)/i, UP = /^upperarm/i;
  let moved = 0;
  inner.updateMatrixWorld(true);
  inner.traverse((o) => {
    if (!o.isSkinnedMesh || !/^coat$/.test(o.material?.name || '') || !o.geometry.attributes.skinIndex) return;
    const g = o.geometry.clone(), P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, sk = o.skeleton, bones = sk.bones;
    // (each bone's place in bind space, and its child's: the segment its vertices are drawn onto)
    const at = bones.map((b, k) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[k]).invert()));
    const kid = bones.map((b) => { const c = b.children.find((x) => x.isBone); return c ? bones.indexOf(c) : -1; });
    const bm = o.bindMatrix, bi = o.bindMatrixInverse, p = new THREE.Vector3(), q = new THREE.Vector3(), seg = new THREE.Vector3(), t0 = new THREE.Vector3();
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const idx = (n) => bones.findIndex((x) => x.name === n), gone = new Uint8Array(P.count);
    for (let v = 0; v < P.count; v++) {
      let lw = 0, uw = 0, tot = 0, lb = -1, lbw = 0, ub = -1, ubw = 0;
      for (let k = 0; k < 4; k++) { const w = SW.getComponent(v, k), bi2 = SI.getComponent(v, k), n = bones[bi2]?.name || ''; tot += w; if (LOW.test(n)) { lw += w; if (w > lbw) { lbw = w; lb = bi2; } } else if (UP.test(n)) { uw += w; if (w > ubw) { ubw = w; ub = bi2; } } }
      if (!(tot > 0)) continue; lw /= tot; uw /= tot;
      const kl = sm(0.02, 0.18, lw), ku = mode === 'none' ? sm(0.05, 0.3, uw + lw) : sm(0.3, 0.8, uw) * 0.3;
      const k = Math.max(kl, ku), b = kl >= ku ? lb : ub; if (!(k > 0.001) || b < 0) continue;
      // (onto the arm's own line inside it: below the elbow the forearm's (the elbow to the wrist), above it the upper arm's
      // (the shoulder to the elbow), on the vertex's side; a hand's bones never (their line leaves the arm))
      const sd = /_L$/.test(bones[b].name) ? 'L' : /_R$/.test(bones[b].name) ? 'R' : null; if (!sd) continue;
      const lower = kl >= ku, A = idx(lower ? 'lowerarm01_' + sd : 'upperarm01_' + sd), Bn = idx(lower ? 'wrist_' + sd : 'lowerarm01_' + sd);
      if (A < 0 || Bn < 0) continue; const a0 = A, a1 = Bn;
      p.fromBufferAttribute(P, v).applyMatrix4(bm);
      seg.subVectors(at[a1], at[a0]); const L2 = seg.lengthSq(); if (!(L2 > 1e-10)) continue;
      const t = Math.min(1, Math.max(0, t0.subVectors(p, at[a0]).dot(seg) / L2)); q.copy(at[a0]).addScaledVector(seg, t);
      p.lerp(q, k); p.applyMatrix4(bi); P.setXYZ(v, p.x, p.y, p.z); moved++; if (k > 0.9) gone[v] = 1;
    }
    // (and the triangles wholly gathered onto the line inside the arm not drawn: nothing of them to see, and their slivers
    // flickered through the skin)
    if (g.index) { const I = g.index.array, keep = []; for (let i = 0; i < I.length; i += 3) if (!(gone[I[i]] && gone[I[i + 1]] && gone[I[i + 2]])) keep.push(I[i], I[i + 1], I[i + 2]); g.setIndex(new THREE.BufferAttribute(new I.constructor(keep), 1)); }
    o.geometry = g; // (its own normals kept: the fur shades as it did)
  });
  return { moved };
}
function topClip(f) {
  let best = null, w = 0;
  for (const a of f.mixer?._actions || []) { if (!a.isRunning()) continue; const k = a.getEffectiveWeight(); if (k > w) { w = k; best = a; } }
  return best ? best.getClip().name : '';
}
// (?slip=1: every cast body's feet measured as they play, wagmi/footslip.js; window.WAGMI.feetSlip.report())
const SLIP = /[?&]slip=1\b/.test(globalThis.location?.search || '') ? createSlipMeter() : null, HERO = SLIP ? createSlipMeter() : null;
const _sv = new THREE.Vector3(), _sr = new THREE.Vector3();
function slipOf(f, dt, top) {
  // (not measured seated or riding: the feet are not on the ground there)
  if (!SLIP || !f.root.visible || SEATED.test(top) || (f.root.parent && !f.root.parent.isScene)) return;
  const W = globalThis.window?.WAGMI; if (W && !W.feetSlip) W.feetSlip = SLIP;
  f.root.updateMatrixWorld(true); _sr.setFromMatrixPosition(f.root.matrixWorld);
  for (const s of ['L', 'R']) { const b = f.bones['foot_' + s]; if (b) SLIP.sample(f.name + s, b.getWorldPosition(_sv), _sr.y, _sr, dt); }
}

// Who they look at in a cutscene (the owner's bar, 17 Nov: Colter Land's OF-2 close-up on Wade framed the crown of his
// cap: his idle hangs his head 25-45 degrees, so a lens at his eyes saw the top of it). While a cutscene runs and the
// runner has given a body someone to look at (f.gaze = () => a world point, their head: runner.js shotGaze), the head
// and neck are turned over the clip toward them, the head's lean taken out: the face comes up and round to who they
// talk to, within GAZE.yaw of the way the body faces and GAZE.pitch up or down, eased in and out (GAZE.ease /s); the
// neck takes GAZE.neck of the turn, the head the rest. Every forged body is on Dan's rig, whose head bone faces +Z; a rig
// whose head's +Z is not ahead of its body (a native body of another make) is left as its clip has it.
// (C3.1.1, the owner's owl heads: the cast's gaze at most 45 degrees round (r54 had 52; 1.15 rad with a face's own turn on
// top went past 90); further round, the body turns to the one it looks at (gazeStep). NECK the same limit, more of it the spine's)
export const GAZE = { yaw: 0.785, pitch: 0.32, weight: 0.88, neck: 0.45, ease: 3.5, turn: 1.4 };
// (hwfix2, 1 Dec, the owner: "det doug neck turns like an owl ... necks always connected". However the head got there (a
// clip's look over the shoulder, the gaze above, a set's look), it is never turned more than NECK.yaw from the way the
// chest faces: past that the upper back takes NECK.spine of the rest, as a person turns, and the head is brought back
// to the limit. Every body, every frame, after everything else that turns the head. A rig whose head's +Z is not ahead
// (gazeStep's test) is left alone)
export const NECK = { yaw: 0.785, spine: 0.6, spineMax: 0.55 };
const _nv = [0, 1, 2].map(() => new THREE.Vector3()), _nq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
// the head a little up (f.chin, rad): about the horizontal axis across its own forward, once a frame (turnOnce), the neck a
// third of it; not on a body laid down or posed
export function chinUp(f) {
  if (!f.chin || f.lying || f.posed) return;
  // (a shot's own chin (runner.js W.hwShotChin) for a body that has one: her head higher over the coat's collar on a close)
  const chin = Number.isFinite(globalThis.WAGMI?.hwShotChin) ? globalThis.WAGMI.hwShotChin : f.chin; const B = f.bones, hb = B?.head; if (!hb) return;
  const hq = hb.getWorldQuaternion(_gq[3]), hz = _nv[1].set(0, 0, 1).applyQuaternion(hq); hz.y = 0; if (hz.lengthSq() < 0.05) return; hz.normalize();
  const ax = _gv[3].crossVectors(hz, _up).normalize(), fr = thisFrame(), nb = B.neck01 || B.neck;
  if (nb) turnOnce(nb, _nq.setFromAxisAngle(ax, chin / 3), fr);
  turnOnce(hb, _nq.setFromAxisAngle(ax, nb ? (chin * 2) / 3 : chin), fr);
}
export function neckLimit(f) {
  const B = f.bones, hb = B?.head, ch = B?.spine05 || B?.spine04 || B?.spine03; if (!hb || !ch || f._nOff) return;
  const h = f.heading ?? f.root.rotation.y, fx = Math.sin(h), fz = Math.cos(h);
  f.root.updateMatrixWorld(true);
  const hq = hb.getWorldQuaternion(_gq[0]), cq = ch.getWorldQuaternion(_gq[1]);
  // (the chest's own forward axis, once: of its local axes the one nearest the body's way in the pose it has now)
  if (!f._nAx) { let best = null, bd = 0.5; for (const a of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]]) { const v = _nv[0].set(...a).applyQuaternion(cq); const d = (v.x * fx + v.z * fz) / (Math.hypot(v.x, v.z) || 1); if (d > bd) { bd = d; best = a; } }
    const hz = _nv[1].set(0, 0, 1).applyQuaternion(hq); if (!best || (hz.x * fx + hz.z * fz) / (Math.hypot(hz.x, hz.z) || 1) < 0.2) { f._nOff = true; return; } f._nAx = best; }
  const hz = _nv[1].set(0, 0, 1).applyQuaternion(hq), cz = _nv[2].set(...f._nAx).applyQuaternion(cq);
  if (Math.hypot(hz.x, hz.z) < 0.3 || Math.hypot(cz.x, cz.z) < 0.3) return;
  const a = wrapA(Math.atan2(hz.x, hz.z) - Math.atan2(cz.x, cz.z)), over = Math.abs(a) - NECK.yaw; if (over <= 0) return;
  const sg = Math.sign(a), fr = thisFrame(), sp = Math.min(over * NECK.spine, NECK.spineMax);
  // (the upper back turns toward the look, over three bones; the head, carried with it, then brought back to the limit)
  const spine = [B.spine03, B.spine04, B.spine05].filter(Boolean);
  for (const b of spine) turnOnce(b, _nq.setFromAxisAngle(_up, sg * sp / spine.length), fr);
  const nb = B.neck01 || B.neck;
  if (nb) turnOnce(nb, _nq.setFromAxisAngle(_up, -sg * over * 0.45), fr);
  turnOnce(hb, _nq.setFromAxisAngle(_up, -sg * over * (nb ? 0.55 : 1)), fr);
}
const _gq = [0, 1, 2, 3, 4].map(() => new THREE.Quaternion()), _gv = [0, 1, 2, 3].map(() => new THREE.Vector3()), _gm = new THREE.Matrix4();
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// the head's way for a body at heading h looking from its head (hp) to P: [yaw, pitch], held within GAZE's reach
export function gazeAim(hp, P, h) {
  const dx = P.x - hp.x, dy = P.y - hp.y, dz = P.z - hp.z;
  const yaw = h + Math.max(-GAZE.yaw, Math.min(GAZE.yaw, wrapA(Math.atan2(dx, dz) - h)));
  const pitch = Math.max(-GAZE.pitch, Math.min(GAZE.pitch, Math.atan2(dy, Math.hypot(dx, dz) || 1e-6)));
  return [yaw, pitch];
}
export function gazeStep(f, dt) {
  const want = f.gaze && !f.noGaze && f.root.visible && (globalThis.window?.WAGMI?.cutscene || f.gazeAlways) ? GAZE.weight : 0;
  f._gw = (f._gw || 0) + (want - (f._gw || 0)) * Math.min(1, dt * GAZE.ease);
  if (f._gw < 0.01 || !f.gaze) return;
  const hb = f.bones?.head, nb = f.bones?.neck01 || f.bones?.neck;
  if (!hb || !nb || !nb.parent || !hb.parent) { f.noGaze = true; return; }
  let P = null; try { P = f.gaze(); } catch { P = null; }
  if (!P) return;
  f.root.updateMatrixWorld(true);
  const hp = hb.getWorldPosition(_gv[0]), hq = hb.getWorldQuaternion(_gq[0]);
  const h = f.root.rotation.y;
  // (the rig's own way, once: the head's +Z ahead of the body, or this body is left alone)
  if (f._gok == null) { const z = _gv[1].set(0, 0, 1).applyQuaternion(hq); const n = Math.hypot(z.x, z.z) || 1; f._gok = (z.x * Math.sin(h) + z.z * Math.cos(h)) / n > 0.2; if (!f._gok) { f.noGaze = true; return; } }
  // (C3.1.1: someone further round than the neck goes is faced: the whole body turns toward them, a little each frame (not
  // a body down on a knee, seated or laid down, nor one walking))
  { const raw = wrapA(Math.atan2(P.x - hp.x, P.z - hp.z) - h), over = Math.abs(raw) - (f.gazeYaw ?? GAZE.yaw);
    if (over > 0.02 && f._gw > 0.5 && !f.noPlant && !f.posed && !f.seat?.on) { const dh = Math.sign(raw) * Math.min(over, dt * (f.gazeYaw != null ? 0.6 : GAZE.turn)); /* (a body with its own sooner turn (gazeYaw) turns slowly, 0.6 rad/s: a 20-degree turn over half a second or more, no pivot on a glance) */ f.root.rotation.y += dh; f.heading = f.root.rotation.y; f.root.updateMatrixWorld(true); } }
  const [yaw, pitch] = gazeAim(hp, P, f.root.rotation.y);
  const d = _gv[1].set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const up = _gv[2].set(0, 1, 0).addScaledVector(d, -d.y).normalize(), x = _gv[3].crossVectors(up, d).normalize();
  const want_ = _gq[1].setFromRotationMatrix(_gm.makeBasis(x, up, d));
  // (the turn in the world, from where the clip has the head, by the weight; the neck's share first)
  const full = _gq[2].copy(want_).multiply(_gq[3].copy(hq).invert());
  full.copy(_gq[4].identity().slerp(full, f._gw));
  const half = _gq[3].identity().slerp(full, GAZE.neck);
  const nq = nb.getWorldQuaternion(_gq[1]).premultiply(half);
  nb.quaternion.copy(nb.parent.getWorldQuaternion(_gq[4]).invert().multiply(nq)); nb.updateMatrixWorld(true);
  const hq2 = _gq[1].copy(full).multiply(hq);
  hb.quaternion.copy(hb.parent.getWorldQuaternion(_gq[4]).invert().multiply(hq2)); hb.updateMatrixWorld(true);
}

// (C5.5: a face.fix body's teeth, see createCast: moved once per shared position buffer (bodies cloned from one glb share it),
// only vertices no other primitive uses; shaded by a colour node on their bind-space position)
function teethShade(inner, own = null) {
  const meshes = []; inner.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const vertsOf = (g) => { const s = new Set(), ix = g.index; if (ix) for (let i = 0; i < ix.count; i++) s.add(ix.getX(i)); return s; };
  for (const o of meshes) {
    const m = o.material, nm = m?.name || ''; if (!/^teeth(Up|Low)$/.test(nm) || m.userData?.teethToned) continue;
    const up = nm === 'teethUp', g = o.geometry, P = g.attributes.position, mine = vertsOf(g); if (!mine.size) continue;
    const others = new Set(); for (const q of meshes) if (q !== o && q.geometry.attributes.position === P) for (const v of vertsOf(q.geometry)) others.add(v);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const v of mine) { const x = P.getX(v), y = P.getY(v), z = P.getZ(v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    // (?teeth=upDy,upShort,lowDy,dz[,upDz] in m / fraction: a dev knob for the fit)
    const TQ = (() => { try { const v = new URLSearchParams(location.search).get('teeth'); return v ? v.split(',').map(Number) : null; } catch { return null; } })();
    const ok = (v) => Array.isArray(v) && v.length >= 4 && v.every(Number.isFinite) && v.every((x) => Math.abs(x) < 1.5);
    // (a body's own fit: its cast face.teeth [upDy, upShort, lowDy, dz, upDz], else Jensen's)
    const T = ok(TQ) ? TQ : ok(own) ? own : [-0.004, 0.3, -0.012, -0.003, -0.001];
    const dy = up ? T[0] : T[2], dz = up && T.length > 4 ? T[4] : T[3], key = up ? '__teethUpMoved' : '__teethLowMoved';
    // (the upper row shortened by T[1] of its height from its biting edge, hung from its gum line)
    const sq = (y) => (up ? y1 - (y1 - y) * (1 - T[1]) : y);
    if (!P[key]) { P[key] = true; for (const v of mine) if (!others.has(v)) { P.setY(v, sq(P.getY(v)) + dy); P.setZ(v, P.getZ(v) + dz); } P.needsUpdate = true; g.computeBoundingSphere?.(); }
    // (bounds after the move, for the shade)
    const cx = (x0 + x1) / 2, hw = Math.max(0.005, (x1 - x0) / 2), zf = z1 + dz, zs = Math.max(0.004, z1 - z0);
    const p = positionGeometry, u = tclamp(abs(p.x.sub(cx)).div(hw), 0, 1), ax = abs(p.x.sub(cx));
    const corner = float(1).sub(pow(u, 1.5).mul(0.6)), back = float(1).sub(tclamp(float(zf).sub(p.z).div(zs), 0, 1).mul(0.65));
    const d = min(min(ax, abs(ax.sub(0.008))), min(abs(ax.sub(0.0135)), abs(ax.sub(0.018))));
    const seam = float(0.8).add(smoothstep(0.0001, 0.0009, d).mul(0.2));
    // (under the top lip's shadow at the gum, a little lighter at the biting edge)
    const yt = y1 + dy, lip = tclamp(float(yt).sub(p.y).div(up ? Math.max(0.001, (y1 - y0) * (1 - T[1])) : y1 - y0), 0, 1), gum = float(0.86).add(lip.mul(0.14));
    // (C5.5, coordinator on Duke under a close key light: a bright paper-white band with hard straight edges. A body's own fit may
    // also carry T[5], the row's value (x the 0.46 tone), and T[6], a soft biting edge: the lowest T[6] of the row shaded into
    // the dark mouth (0: the edge as before). Jensen's (no T[5], T[6]) unchanged)
    const vk = up && T.length > 5 ? Math.max(0.3, Math.min(1.2, T[5])) : 1, soft = up && T.length > 6 ? Math.max(0, Math.min(0.6, T[6])) : 0;
    const edge = soft > 0 ? float(1).sub(smoothstep(1 - soft, 1, lip).mul(0.75)) : float(1);
    const base = up ? vec3(0.46 * vk, 0.43 * vk, 0.38 * vk) : vec3(0.2, 0.17, 0.15);
    const c = m.clone(); c.map = null; c.color?.setRGB(1, 1, 1); c.colorNode = base.mul(corner).mul(back).mul(seam).mul(gum).mul(edge);
    // (Jenna's teeth also glow by an emissive map of their own: off, so the tone is the tone)
    // (the map kept bound, its colour black: dropping the map from the clone failed its WebGPU pipeline in M05's curb)
    c.emissive?.setRGB(0, 0, 0); if ('emissiveIntensity' in c) c.emissiveIntensity = 0;
    c.roughness = 0.9; c.metalness = 0; if ('envMapIntensity' in c) c.envMapIntensity = 0.15; if ('specularIntensity' in c) c.specularIntensity = 0.3; c.userData = { ...m.userData, teethToned: true }; o.material = c;
  }
}
