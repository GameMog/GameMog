(function () {
// js/controllers.js
// Sculpted, non-blocky GTA 6-style 3D models, animations, and physics controllers
// for Third-Person Navigation:
// 1. Person (Skinned Pedestrian: planted-footstep IK walk/run/jump, see pedestrians.js)
// 2. Car (Aerodynamic Sculpted NYC Medallion Yellow Taxi with Sloped Windshield & Clearcoat)
// 3. Cyclist (Sculpted Road Cyclist with Drop-Bar Frame & Aero Helmet)
// 4. Helicopter (Manhattan Sightseeing Twin-Turbine Chopper)

const { THREE } = window.NYC;
const { ISLAND_BOUNDS, CENTRAL_PARK_BOUNDS, LANDMARK_SITES, getIslandBoundsAtZ, isTypingInField, blockAt, streetZ } = window.NYC;
// Spawn on 5th Ave at 37th St, facing south down the avenue toward the Empire State Building (34th St)
const SPAWN_Z = streetZ(37);
const {
  cityUniforms,
  createCarPaintMaterial,
  createContactShadowMaterial
} = window.NYC;
const {
  BODY_SPECS,
  buildCarGeometry,
  buildCarSidePatch,
  buildSteerableWheelGeo,
  carTipZ,
  createLoftedCarMaterial,
  buildHelicopterBodyGeometry,
  buildHelicopterMainRotorGeometry,
  buildHelicopterTailRotorGeometry,
  createLoftedHelicopterMaterial
} = window.NYC;
const { PersonCrowd, PersonRig } = window.NYC;
const { HEADLIGHTS, createVehicleHeadlight, placeVehicleHeadlight } = window.NYC;
// Walking surface for the player's pedestrian (its rig samples it around its feet)
const personGround = (controllers, x, z) => controllers.getGroundHeight(x, z, 'person');
// (Mog City) on foot the way to go is the camera's (readFootMove, walkToward): how briskly he turns to it, and how
// lazily the view comes round behind him as he walks away from it
// (how briskly he turns: js/drive-model.js footTurn, jh-drive round 2; it was a flat 11 rad/s)
const FOOT_FOLLOW = 0.35; // 1/s
const _footView = new THREE.Vector3();
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// (Mog City, after Slop New York f3132b6, 0e92315 and 6ae28ae) a car's speed along its way after dt, from its pace d
// (speed, boostSpeed, reverse: a share of either, accel, boostAccel) and how it slows (rolling, drag, coast, brake,
// boostBrake):
//  - always a steady rolling resistance and the air's drag (drag * v^2), never taking it through zero;
//  - lifted off, coast more on top (a car rolls on, it doesn't stop dead); against its way of travel, the brakes;
//  - under power its pull up to its top, net of that resistance, so its pace stays its own (Dan's car: 0-60 mph in
//    1.7 s); over its top (the boost let go with the throttle held, a shove) the extra dies away instead of snapping
function driveSpeed(speed, throttle, boost, dt, d) {
  // (a crawl the wrong way, a turn's slide fed back into speed after braking to a stop, is a stop: changing direction
  // can't hold the brakes on for ever)
  if (speed * throttle < 0 && Math.abs(speed) < 0.05) speed = 0;
  const braking = speed * throttle < 0, magnitude = Math.abs(speed);
  // (Mog City: the brakes follow the boost the way the pull does, as they always did here: the boost's with the boost
  // held, or while it is still over its top from the boost (Shift let go at 125 mph, S: hard down to 76, then the
  // plain brakes))
  const brake = boost || magnitude > d.speed ? d.boostBrake : d.brake;
  const deceleration = d.rolling + (!throttle ? d.coast : braking ? Math.abs(throttle) * brake : 0);
  const coasting = Math.max(0, magnitude - deceleration * dt) / (1 + d.drag * magnitude * dt);
  if (!throttle || braking) return Math.sign(speed) * coasting;
  const top = boost ? d.boostSpeed : d.speed, limit = throttle < 0 ? top * d.reverse : top;
  // (jh-drive round 2: a boost from below the car's own top pushes with boostLaunch, if it has one, a shove on its
  // weight; over its top, the boost's own pull as before)
  // (Hotel Week: a car with a torque curve, d.torque { k, v }: its pull k more at a standstill, easing to its plain pull
  // by v m/s, a big engine's shove off the line; none: as before)
  const shove = d.torque ? 1 + d.torque.k * Math.max(0, 1 - magnitude / d.torque.v) : 1;
  const pull = Math.abs(throttle) * (boost ? (d.boostLaunch && magnitude < d.speed ? d.boostLaunch : d.boostAccel) : d.accel) * shove * dt;
  return Math.sign(throttle) * Math.min(Math.max(limit, coasting), magnitude + pull);
}
const _drive = {};
// (Mog City: the car on its tyres, its slide, the handbrake and how it meets a wall: js/drive-model.js)
const { DriveModel } = window.NYC;
// (x, z) inside a ring of { x, z } points (its bounds kept on it)
function inRing(pts, x, z) {
  let b = pts._b;
  if (!b) { b = pts._b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }; for (const p of pts) { b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x); b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z); } }
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], c = pts[j];
    if ((a.z > z) !== (c.z > z) && x < ((c.x - a.x) * (z - a.z)) / (c.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function createTaxiDoorDecalTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffbe14';
  ctx.fillRect(0, 0, 256, 128);
  // Black T&LC circle emblem
  ctx.fillStyle = '#111317';
  ctx.beginPath();
  ctx.arc(58, 64, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffbe14';
  ctx.font = '900 32px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T', 58, 66);
  // NYC TAXI typography & Fare Rate
  ctx.fillStyle = '#111317';
  ctx.textAlign = 'left';
  ctx.font = '900 26px Inter, Arial, sans-serif';
  ctx.fillText('NYC TAXI', 112, 42);
  ctx.font = '700 15px JetBrains Mono, monospace';
  ctx.fillText('7Y48 · MEDALLION', 112, 68);
  ctx.font = '600 13px Inter, Arial, sans-serif';
  ctx.fillText('$3.00 INITIAL FARE', 112, 90);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16; // (Mog City, after Slop New York 52f84db: mostly seen at grazing angles from the chase camera)
  return tex;
}

function createNYLicensePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffb81c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0d2244';
  ctx.fillRect(6, 6, 244, 24);
  ctx.fillStyle = '#ffb81c';
  ctx.font = '800 15px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEW YORK', 128, 23);
  ctx.fillStyle = '#0d2244';
  ctx.font = '900 48px JetBrains Mono, monospace';
  ctx.fillText('7Y48A', 128, 82);
  ctx.font = '700 13px Inter, Arial, sans-serif';
  ctx.fillText('NYC T&LC', 128, 114);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16; // (Mog City, after Slop New York 52f84db)
  return tex;
}

class ThirdPersonControllerManager {
  constructor(scene, colliders = []) {
    this.scene = scene;
    this.colliders = colliders;
    this._colliderCells = null; // built on first use, see nearColliders()
    this.activeMode = 'car'; // 'person' | 'car' | 'cyclist' | 'helicopter'

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false,
      boost: false
    };
    // (Mog City: on foot, the way they point from the camera: readFootMove)
    this.footMove = { mag: 0, x: 0, z: 0, away: 0 };

    this.entities = {
      person: this.createPersonEntity(),
      car: this.createCarEntity(),
      cyclist: this.createCyclistEntity(),
      helicopter: this.createHelicopterEntity()
    };

    Object.values(this.entities).forEach((ent) => {
      if (ent.mesh) {
        ent.mesh.traverse((child) => {
          if (
            child.isMesh &&
            !child.material?.isMeshBasicNodeMaterial &&
            child.material?.type !== 'MeshBasicNodeMaterial' &&
            !child.material?.transparent
          ) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
      }
    });

    this.bindKeyboard();
  }

  bindKeyboard() {
    const bindings = {
      forward: ['KeyW', 'ArrowUp'],
      backward: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      up: ['Space'], // (Mog City: E is the fight's grab now, no longer a second jump key)
      down: ['KeyQ', 'KeyC'],
      boost: ['ShiftLeft', 'ShiftRight']
    };
    const actionsByCode = new Map(Object.entries(bindings).flatMap(([action, codes]) => codes.map((code) => [code, action])));
    this._pressedCodes = new Set();
    this._keyboardKeys = {};
    this._touchKeys = {};
    this._gamepadKeys = {};

    const onKey = (e, isDown) => {
      const action = actionsByCode.get(e.code);
      if (!action || (isDown && isTypingInField(e))) return;
      if (isDown) this._pressedCodes.add(e.code);
      else this._pressedCodes.delete(e.code);
      // Releasing one binding must not cancel another key held for the same action.
      this._keyboardKeys[action] = bindings[action].some((code) => this._pressedCodes.has(code));
      this._blendInput(action);
    };

    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    window.addEventListener('blur', () => this.resetInput());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetInput();
    });
  }

  _blendInput(action) {
    const keyboard = this._keyboardKeys[action] || false;
    const touch = this._touchKeys[action] || false;
    const gamepad = this._gamepadKeys[action] || false;
    const strength = Math.max(keyboard, touch, gamepad);
    // Preserve digital button values while allowing either analog source to be strongest.
    this.keys[action] = keyboard === true || touch === true || gamepad === true ? true : strength || false;
  }

  _setAnalogInput(source, action, value) {
    if (!Object.hasOwn(this.keys, action)) return;
    const strength = Number(value);
    source[action] = typeof value === 'boolean' ? value : Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 0;
    this._blendInput(action);
  }

  setTouchInput(action, value) {
    this._setAnalogInput(this._touchKeys, action, value);
  }

  setGamepadInput(action, value) {
    this._setAnalogInput(this._gamepadKeys, action, value);
  }

  clearTouchInput() {
    this._touchKeys = {};
    for (const action of Object.keys(this.keys)) this._blendInput(action);
  }

  clearGamepadInput() {
    this._gamepadKeys = {};
    for (const action of Object.keys(this.keys)) this._blendInput(action);
  }

  resetInput() {
    this._pressedCodes.clear();
    this._keyboardKeys = {};
    this._touchKeys = {};
    this._gamepadKeys = {};
    for (const action of Object.keys(this.keys)) this.keys[action] = false;
  }

  setMode(mode) {
    if (!this.entities[mode]) return;
    this.activeMode = mode;
  }

  getActiveEntity() {
    return this.entities[this.activeMode];
  }

  teleportActiveTo(x, z, heading = Math.PI) {
    const ent = this.getActiveEntity();
    this.resetInput();
    if (!Number.isFinite(heading)) heading = ent.heading;
    const heli = this.activeMode === 'helicopter';
    const altitude = heli ? Math.max(92, Math.min(380, ent.position.y)) : 0;
    const destination = this.findTeleportPosition(x, z, heading, altitude);
    if (destination) {
      ent.position.x = destination.x;
      ent.position.z = destination.z;
      ent.heading = heading;
      ent.position.y = heli ? altitude : this.getGroundHeight(destination.x, destination.z, this.activeMode);
    }
    ent.speed = 0;
    if (this.activeMode === 'person') {
      ent.verticalVel = 0;
      ent.rig.reset(ent.position.x, ent.position.z, ent.heading, personGround, this);
      ent.crowd.begin();
      ent.crowd.add(ent.rig, 0);
      ent.crowd.end();
    } else if (this.activeMode === 'car') {
      ent.vx = ent.vz = ent.slipV = ent.angularVel = ent.steerAngle = ent.steerK = 0;
      ent.pitchVel = ent.rollVel = ent.heaveY = ent.heaveVel = 0;
      ent.chassisPivot.rotation.x = ent.chassisPivot.rotation.z = 0;
      ent.chassisPivot.position.y = 0;
      ent.lastCollisionSpark = null;
      for (const wheel of ent.wheels) if (wheel.isFront) wheel.steerPivot.rotation.y = 0;
      if (ent.carState) ent.carState.value.x = 1;
    } else if (this.activeMode === 'cyclist') {
      ent.leanAngle = ent.leanPivot.rotation.z = 0;
    } else if (heli) {
      ent.verticalSpeed = ent.pitchAngle = ent.rollAngle = 0;
      ent.tiltPivot.rotation.x = ent.tiltPivot.rotation.z = 0;
      ent.tiltPivot.position.y = 0;
    }
    ent.mesh.position.copy(ent.position);
    ent.mesh.rotation.y = ent.heading;
    return { x: ent.position.x, z: ent.position.z };
  }

  // Find a fully clear arrival before moving the player. Sequential collision pushes can leave a player trapped
  // between overlapping buildings, so test whole candidate footprints instead; retain the old position if none fits.
  findTeleportPosition(x, z, heading, altitude) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const heli = this.activeMode === 'helicopter';
    const car = this.activeMode === 'car';
    const radius = heli ? 4.5 : this.activeMode === 'person' ? 0.48 : 0.65;
    const sinH = Math.sin(heading), cosH = Math.cos(heading);
    const extX = (car ? Math.abs(cosH) * 0.86 + Math.abs(sinH) * 2.18 : radius) + 0.1;
    const extZ = (car ? Math.abs(sinH) * 0.86 + Math.abs(cosH) * 2.18 : radius) + 0.1;
    const reach = Math.max(extX, extZ);
    const margin = heli ? 6000 : 0;
    const entity = this.getActiveEntity();
    // Conservative body cylinders, including the taxi's corners, bicycle wheels and helicopter tail/rotor.
    const body = { person: [0.48, 1.9], car: [2.4, 1.9], cyclist: [1.0, 1.9], helicopter: [6.2, 3.2] };
    const others = Object.values(this.entities).filter(e => e !== entity).map(e => ({
      x: e.position.x, z: e.position.z, radius: body[e.type][0],
      bottom: e.position.y - (e.type === 'helicopter' ? 0.7 : 0), top: e.position.y + body[e.type][1]
    }));
    const cameraBack = Math.cos(0.09) * entity.chaseDistance;
    const cameraUp = entity.chaseHeight + Math.sin(0.09) * entity.chaseDistance * 0.85;
    const clampPoint = (px, pz) => {
      pz = Math.max(ISLAND_BOUNDS.minZ + (heli ? -6000 : 30), Math.min(ISLAND_BOUNDS.maxZ + margin, pz));
      px = Math.max(ISLAND_BOUNDS.minX - margin, Math.min(ISLAND_BOUNDS.maxX + margin, px));
      if (!heli && getIslandBoundsAtZ) {
        const shore = getIslandBoundsAtZ(pz);
        const west = shore.westX + 8, east = shore.eastX - 8;
        if (west > east) return null;
        px = Math.max(west, Math.min(east, px));
      }
      return { x: px, z: pz };
    };
    const clear = (p) => {
      if (!p) return false;
      const baseY = heli ? altitude : this.getGroundHeight(p.x, p.z, this.activeMode);
      const y = heli ? altitude : this.activeMode === 'person' ? baseY + 1 : 1;
      // Keep other player models out of both the arrival and its default chase view. A corridor also prevents a
      // parked car between camera and character from hiding the character even when the camera itself is outside it.
      const viewTop = baseY + Math.max(body[entity.type][1], cameraUp);
      for (const other of others) {
        if (other.bottom > viewTop + 0.3 || other.top < baseY - (heli ? 0.7 : 0) - 0.3) continue;
        const dx = other.x - p.x, dz = other.z - p.z;
        const back = Math.max(0, Math.min(cameraBack, -dx * sinH - dz * cosH));
        if (Math.hypot(dx + sinH * back, dz + cosH * back) < other.radius + Math.max(body[entity.type][0], 0.5) + 0.1) return false;
      }
      // (Mog City: and the building parts that start above the body, arcades and overhangs: buildings.js minY)
      const top = heli ? altitude + 3.2 : baseY + 1.9;
      for (const c of this.nearColliders(p.x, p.z, reach)) {
        if (y > c.maxY + 1.5 || c.minY >= top) continue;
        if (p.x + extX <= c.minX || p.x - extX >= c.maxX || p.z + extZ <= c.minZ || p.z - extZ >= c.maxZ) continue;
        if (c.obb) {
          const o = c.obb, dx = p.x - o.cx, dz = p.z - o.cz;
          const ls = sinH * o.cs - cosH * o.sn, lc = sinH * o.sn + cosH * o.cs;
          const ex = (car ? Math.abs(lc) * 0.86 + Math.abs(ls) * 2.18 : radius) + 0.1;
          const ez = (car ? Math.abs(ls) * 0.86 + Math.abs(lc) * 2.18 : radius) + 0.1;
          if (Math.abs(dx * o.cs - dz * o.sn) >= o.hx + ex || Math.abs(dx * o.sn + dz * o.cs) >= o.hz + ez) continue;
        }
        return false;
      }
      return true;
    };
    const origin = clampPoint(x, z);
    if (clear(origin)) return origin;
    // Four-metre rings cover nearby streets and courtyards, with bounded work even for a click inside a large block.
    const cx = origin ? origin.x : Math.max(ISLAND_BOUNDS.minX, Math.min(ISLAND_BOUNDS.maxX, x));
    const cz = origin ? origin.z : Math.max(ISLAND_BOUNDS.minZ + 30, Math.min(ISLAND_BOUNDS.maxZ, z));
    for (let distance = 4; distance <= 256; distance += 4) {
      for (let i = 0; i < 32; i++) {
        const angle = i * Math.PI / 16;
        const p = clampPoint(cx + Math.cos(angle) * distance, cz + Math.sin(angle) * distance);
        if (clear(p)) return p;
      }
    }
    return null;
  }

  // =========================================================================
  // 1. PERSON (SKINNED NYC PEDESTRIAN WITH PLANTED-FOOTSTEP IK GAIT, see pedestrians.js)
  // =========================================================================
  createPersonEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerPerson';

    // One skinned person, posed in world space every frame by its rig (walk, run, turn, jump)
    const crowd = new PersonCrowd(1, { farDistance: Infinity });
    crowd.meshes.forEach((m) => this.scene.add(m));
    const rig = new PersonRig({ seed: 4.2, scale: 1.0, girth: 1.02, hair: 0.18, armSwing: 1.0 });

    // Soft Under-Foot Contact Shadow (AO)
    const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const pedShadow = new THREE.Mesh(shadowGeo, createContactShadowMaterial());
    pedShadow.position.y = 0.02;
    pedShadow.renderOrder = 998;
    root.add(pedShadow);

    this.scene.add(root);

    return {
      type: 'person',
      label: 'Pedestrian',
      mesh: root,
      crowd,
      rig,
      position: new THREE.Vector3(-11.6, ISLAND_BOUNDS.sidewalkHeight, SPAWN_Z + 12),
      heading: 0,
      speed: 0,
      verticalVel: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.55, 0),
      chaseDistance: 4.3,
      chaseHeight: 1.95
    };
  }

  // =========================================================================
  // 2. CAR (3D LOFTED SCULPTED NYC MEDALLION YELLOW TAXI SEDAN)
  // =========================================================================
  createCarEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerTaxiCar';

    const chassisPivot = new THREE.Group();
    root.add(chassisPivot);

    const spec = BODY_SPECS.taxi;
    const taxiLoftMat = createLoftedCarMaterial(spec, 0xffbe14);

    // 1. 3D Lofted Taxi Body + Curved Windscreens + Crowned Roof + Side Mirrors + Roof Sign
    const carBodyGeo = buildCarGeometry(spec, false);
    const carBodyMesh = new THREE.Mesh(carBodyGeo, taxiLoftMat);
    carBodyMesh.castShadow = true;
    carBodyMesh.receiveShadow = true;
    chassisPivot.add(carBodyMesh);

    // 2. Authentic NYC Taxi Side Door T&LC Medallion & Fare Tariff Emblem Decals, hugging the curved front doors
    const doorDecalTex = createTaxiDoorDecalTexture();
    const doorDecalMat = new THREE.MeshStandardNodeMaterial({
      map: doorDecalTex,
      roughness: 0.24,
      metalness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const doorMid = (spec.doors[0] + spec.doors[1]) / 2;
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(buildCarSidePatch(spec, side, doorMid - 0.36, doorMid + 0.36, 0.53, 0.81, 0.003), doorDecalMat);
      chassisPivot.add(decal);
    }

    // 3. High-Detail NY Empire Gold License Plates on the raked bumpers, tilted to follow the fascias (Mog City, after
    // Slop New York 52f84db: the modern bodies' bumpers are raked)
    const nyPlateTex = createNYLicensePlateTexture();
    const nyPlateMat = new THREE.MeshStandardNodeMaterial({ map: nyPlateTex, roughness: 0.28 });
    for (const front of [true, false]) {
      const y = spec.plates[front ? 0 : 1];
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.008), nyPlateMat);
      plate.position.set(0, y, carTipZ(spec, y, front) + (front ? 0.003 : -0.003));
      plate.rotation.x = Math.atan((carTipZ(spec, y + 0.07, front) - carTipZ(spec, y - 0.07, front)) / 0.14);
      chassisPivot.add(plate);
    }

    // 3b. Brake lights, CHMSL & turn signals are lit by the taxi material from its carState uniform (see updateCar)
    const carState = taxiLoftMat.userData.carState;

    // 4. Steerable & Spinning 3D LatheGeometry Tyres + Recessed 5-Spoke Alloy Wheels
    const leftWheelGeo = buildSteerableWheelGeo(spec, -1);
    const rightWheelGeo = buildSteerableWheelGeo(spec, 1);

    const wheels = [];
    const wheelCoords = [
      { side: -1, z: spec.wheelZ, isFront: true },
      { side: 1, z: spec.wheelZ, isFront: true },
      { side: -1, z: -spec.wheelZ, isFront: false },
      { side: 1, z: -spec.wheelZ, isFront: false }
    ];
    for (const wc of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.side * spec.wheelX, spec.wheelRadius, wc.z);
      const tire = new THREE.Mesh(wc.side < 0 ? leftWheelGeo : rightWheelGeo, taxiLoftMat);
      tire.castShadow = true;
      tire.receiveShadow = true;
      steerPivot.add(tire);
      root.add(steerPivot);
      wheels.push({ steerPivot, tire, isFront: wc.isFront });
    }

    // 5. Soft Under-Car Contact Shadow (AO) + Clustered Dual LED Headlight SpotLights & Rear Brake PointLight
    const carShadowGeo = new THREE.PlaneGeometry(2.22, 5.05);
    carShadowGeo.rotateX(-Math.PI * 0.5);
    const carShadow = new THREE.Mesh(carShadowGeo, createContactShadowMaterial());
    carShadow.position.set(0, 0.02, 0.0);
    carShadow.renderOrder = 998;
    root.add(carShadow);

    const headLights = [];
    for (const side of [-1, 1]) {
      const spot = createVehicleHeadlight();
      placeVehicleHeadlight(spot, spec, side);
      chassisPivot.add(spot, spot.target);
      headLights.push(spot);
    }

    this.scene.add(root);

    return {
      type: 'car',
      label: 'NYC Yellow Taxi',
      mesh: root,
      chassisPivot,
      carState,
      headLights,
      wheels,
      position: new THREE.Vector3(3.6, 0.0, SPAWN_Z + 12),
      heading: 0,
      speed: 0,
      vx: 0,
      vz: 0,
      angularVel: 0,
      pitchVel: 0,
      rollVel: 0,
      heaveY: 0,
      heaveVel: 0,
      lastCollisionSpark: null,
      steerAngle: 0,
      wheelSpin: 0,
      cameraTargetOffset: new THREE.Vector3(0, 0.96, 0),
      chaseDistance: 6.9,
      chaseHeight: 2.12
    };
  }

  // =========================================================================
  // 3. CYCLIST (3D LOFTED RIDER + ROAD/CITI BICYCLE)
  // =========================================================================
  createCyclistEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerCyclist';

    const leanPivot = new THREE.Group();
    root.add(leanPivot);

    const frameMat = createCarPaintMaterial(0x0078e8);
    const tireMat = new THREE.MeshStandardNodeMaterial({
      color: 0x181a1e,
      roughness: 0.60
    });
    const chromeMat = new THREE.MeshStandardNodeMaterial({
      color: 0xe0e8f0,
      roughness: 0.16,
      metalness: 0.78
    });
    const shortsMat = new THREE.MeshStandardNodeMaterial({
      color: 0x1c2028,
      roughness: 0.55
    });
    const helmetMat = new THREE.MeshStandardNodeMaterial({
      color: 0xf4f7fb,
      emissive: 0x181c22,
      roughness: 0.22,
      metalness: 0.25
    });

    const wheelTorusGeo = new THREE.TorusGeometry(0.35, 0.038, 12, 24);
    wheelTorusGeo.rotateY(Math.PI * 0.5);
    const rimTorusGeo = new THREE.TorusGeometry(0.31, 0.018, 8, 24);
    rimTorusGeo.rotateY(Math.PI * 0.5);

    const frontWheel = new THREE.Mesh(wheelTorusGeo, tireMat);
    frontWheel.add(new THREE.Mesh(rimTorusGeo, chromeMat));
    frontWheel.position.set(0, 0.38, 0.58);
    leanPivot.add(frontWheel);

    const rearWheel = new THREE.Mesh(wheelTorusGeo, tireMat);
    rearWheel.add(new THREE.Mesh(rimTorusGeo, chromeMat));
    rearWheel.position.set(0, 0.38, -0.58);
    leanPivot.add(rearWheel);

    // Rear red LED safety strobe on seatpost
    const tailLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicNodeMaterial({ color: 0xff1e26 })
    );
    tailLed.position.set(0, 0.86, -0.32);
    leanPivot.add(tailLed);

    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10), frameMat);
    topTube.rotation.x = Math.PI * 0.46;
    topTube.position.set(0, 0.78, 0.04);
    leanPivot.add(topTube);

    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 10), frameMat);
    downTube.rotation.x = Math.PI * 0.28;
    downTube.position.set(0, 0.58, 0.16);
    leanPivot.add(downTube);

    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 10), frameMat);
    seatTube.rotation.x = -0.22;
    seatTube.position.set(0, 0.66, -0.22);
    leanPivot.add(seatTube);

    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 8, 10), shortsMat);
    saddle.rotation.x = Math.PI * 0.5;
    saddle.scale.set(1.15, 1.0, 0.55);
    saddle.position.set(0, 0.96, -0.28);
    leanPivot.add(saddle);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.68, 10), chromeMat);
    fork.rotation.x = -0.24;
    fork.position.set(0, 0.68, 0.48);
    leanPivot.add(fork);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 10), chromeMat);
    handlebar.rotation.z = Math.PI * 0.5;
    handlebar.position.set(0, 0.98, 0.40);
    leanPivot.add(handlebar);

    // Pedal cranks at the bottom bracket (they turn with the pedal phase, the pedals stay level)
    const bikeFrame = {
      seat: new THREE.Vector3(0, 0.98, -0.28),
      bars: new THREE.Vector3(0, 0.98, 0.4),
      gripHalf: 0.22,
      bracket: new THREE.Vector3(0, 0.34, -0.145),
      crankLength: 0.17
    };
    const crankPivot = new THREE.Group();
    crankPivot.position.copy(bikeFrame.bracket);
    const crankGeo = new THREE.BoxGeometry(0.016, bikeFrame.crankLength, 0.03).translate(0, -bikeFrame.crankLength / 2, 0);
    const pedalGeo = new THREE.BoxGeometry(0.09, 0.018, 0.07);
    const pedals = [];
    for (const side of [1, -1]) {
      const arm = new THREE.Group();
      arm.rotation.x = side > 0 ? 0 : Math.PI;
      const crank = new THREE.Mesh(crankGeo, chromeMat);
      crank.position.x = side * 0.065;
      const pedal = new THREE.Mesh(pedalGeo, tireMat);
      pedal.position.set(side * 0.1, -bikeFrame.crankLength, 0);
      arm.add(crank, pedal);
      crankPivot.add(arm);
      pedals.push(pedal);
    }
    leanPivot.add(crankPivot);

    // Skinned rider (see pedestrians.js), posed every frame with its hands on the grips and feet on the pedals; the
    // helmet rides on its head
    const riderCrowd = new PersonCrowd(1, { farDistance: Infinity });
    riderCrowd.meshes.forEach((m) => this.scene.add(m));
    const riderRig = new PersonRig({ seed: 12.8, scale: 1.0, girth: 0.97, hair: 0.1 });
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), helmetMat);
    helmet.scale.set(0.95, 0.68, 1.28);
    this.scene.add(helmet);

    const bikeShadowGeo = new THREE.PlaneGeometry(0.85, 2.25);
    bikeShadowGeo.rotateX(-Math.PI * 0.5);
    const bikeShadow = new THREE.Mesh(bikeShadowGeo, createContactShadowMaterial());
    bikeShadow.position.set(0, 0.02, 0.0);
    bikeShadow.renderOrder = 998;
    root.add(bikeShadow);

    const headLight = new THREE.SpotLight(0xf2f7ff, 0, 20, 0.34, 0.76, 1.25);
    headLight.position.set(0, 1.32, 0.62);
    headLight.target.position.set(0, 0.0, 7.6);
    leanPivot.add(headLight, headLight.target);

    this.scene.add(root);

    return {
      type: 'cyclist',
      label: 'NYC Bike Lane Cyclist',
      mesh: root,
      leanPivot,
      frontWheel,
      rearWheel,
      crankPivot,
      pedals,
      bikeFrame,
      riderCrowd,
      riderRig,
      helmet,
      headLight,
      position: new THREE.Vector3(5.2, 0.0, SPAWN_Z - 8),
      heading: 0,
      speed: 0,
      leanAngle: 0,
      pedalPhase: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.35, 0),
      chaseDistance: 4.8,
      chaseHeight: 2.05
    };
  }

  // =========================================================================
  // 4. HELICOPTER (3D LOFTED MANHATTAN SIGHTSEEING TWIN-TURBINE CHOPPER)
  // =========================================================================
  createHelicopterEntity() {
    const root = new THREE.Group();
    root.name = 'PlayerHelicopter';

    const tiltPivot = new THREE.Group();
    root.add(tiltPivot);

    const heliLoftMat = createLoftedHelicopterMaterial();
    const blurDiscMat = new THREE.MeshBasicNodeMaterial({
      color: 0xc8d8e8,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    // 1. 3D Lofted Monocoque Fuselage + Tailboom + Twin-Turbine Cowling + Swept Fin + Stabilizers + Tubular Skids
    const heliBodyGeo = buildHelicopterBodyGeometry();
    const heliBodyMesh = new THREE.Mesh(heliBodyGeo, heliLoftMat);
    heliBodyMesh.castShadow = true;
    heliBodyMesh.receiveShadow = true;
    tiltPivot.add(heliBodyMesh);

    // 2. 4-Blade Main Rotor Assembly with Swashplate, Hub Dome & Yellow Safety Blade Tips
    const mainRotorPivot = new THREE.Group();
    mainRotorPivot.position.set(0, 2.66, -0.35);
    const mainRotorGeo = buildHelicopterMainRotorGeometry();
    const mainRotorMesh = new THREE.Mesh(mainRotorGeo, heliLoftMat);
    mainRotorMesh.castShadow = true;
    mainRotorPivot.add(mainRotorMesh);

    const blurDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 4.85, 0.015, 32), blurDiscMat);
    mainRotorPivot.add(blurDisc);
    tiltPivot.add(mainRotorPivot);

    // 3. 4-Blade Tail Rotor Assembly on Swept Vertical Fin
    const tailRotorPivot = new THREE.Group();
    tailRotorPivot.position.set(0.18, 2.02, -5.62);
    const tailRotorGeo = buildHelicopterTailRotorGeometry();
    const tailRotorMesh = new THREE.Mesh(tailRotorGeo, heliLoftMat);
    tailRotorPivot.add(tailRotorMesh);
    tiltPivot.add(tailRotorPivot);

    // 4. FAA Port (Red), Starboard (Green) & Anti-Collision Fin Beacon (Red) Navigation Strobes
    const navRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshBasicNodeMaterial({ color: 0xff2b2b })
    );
    // (the nose is +z, so port, the pilot's left, is +x: red there, green to starboard; they were mirrored)
    navRed.position.set(1.09, 1.54, -4.35);
    const navGreen = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshBasicNodeMaterial({ color: 0x22ff66 })
    );
    navGreen.position.set(-1.09, 1.54, -4.35);
    const navTail = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 8),
      new THREE.MeshBasicNodeMaterial({ color: 0xff3b2b })
    );
    navTail.position.set(0, 2.84, -6.04);
    tiltPivot.add(navRed, navGreen, navTail);

    this.scene.add(root);

    return {
      type: 'helicopter',
      label: 'Sightseeing Helicopter',
      mesh: root,
      tiltPivot,
      mainRotorPivot,
      tailRotorPivot,
      position: new THREE.Vector3(-110, 96, SPAWN_Z - 60),
      heading: 0.62,
      speed: 0,
      verticalSpeed: 0,
      pitchAngle: 0,
      rollAngle: 0,
      cameraTargetOffset: new THREE.Vector3(0, 1.55, 0),
      chaseDistance: 11.4,
      chaseHeight: 3.3
    };
  }

  // On a raised curb island (city-config.js BLOCKS: the real blocks, malls & plazas), not in a park
  isPointOnSidewalk(x, z) {
    const b = blockAt(x, z);
    return !!b && !(b.park > 0.6 && !b.median);
  }

  getGroundHeight(x, z, mode = 'person') {
    // Inside Central Park (5th Ave to Central Park West, 59th St to 110th St); the Reservoir's running track stands
    // above the lawns (Mog City: window.NYC.cpTrack, city-grid.js)
    const cp = CENTRAL_PARK_BOUNDS;
    if (x > cp.minX && x < cp.maxX && z > cp.minZ && z < cp.maxZ) {
      return window.NYC.cpTrack && inRing(window.NYC.cpTrack, x, z) ? 1.56 : 1.24;
    }
    // The parks' paving & lawns, the plazas, Bryant Park's terrace (the highest under the point): everyone stands on
    // them, wheels too (a terrace a car can't climb is a wall to it, see nearColliders)
    const top = this.groundPatchTop(x, z);
    if (top !== null) return top;
    // The sidewalks, for wheels too: a car driven up the curb rides on them (updateCar)
    return this.isPointOnSidewalk(x, z) ? ISLAND_BOUNDS.sidewalkHeight : 0.0;
  }

  // (Mog City) In Central Park's water: the Lake, the Reservoir, the ponds (window.NYC.cpWater, city-grid.js)
  inParkWater(x, z) {
    const cp = CENTRAL_PARK_BOUNDS;
    if (!(x > cp.minX && x < cp.maxX && z > cp.minZ && z < cp.maxZ)) return false;
    for (const w of window.NYC.cpWater || []) if (inRing(w, x, z)) return true;
    return false;
  }

  // The top of the raised ground under (x, z) (window.NYC.groundPatches, city-grid.js & landmarks.js), or null. A patch
  // with an `edge` rises from `base` over that many metres in from its sides (steps up a terrace)
  groundPatchTop(x, z) {
    const P = window.NYC.groundPatches;
    if (!P || !P.length) return null;
    const CELL = 32;
    const key = (ix, iz) => (ix + 4096) * 8192 + (iz + 4096);
    if (this._patchCount !== P.length) {
      this._patchCount = P.length;
      this._patchCells = new Map();
      for (const p of P) {
        for (let ix = Math.floor(p.minX / CELL); ix <= Math.floor(p.maxX / CELL); ix++) {
          for (let iz = Math.floor(p.minZ / CELL); iz <= Math.floor(p.maxZ / CELL); iz++) {
            const k = key(ix, iz);
            let list = this._patchCells.get(k);
            if (!list) this._patchCells.set(k, (list = []));
            list.push(p);
          }
        }
      }
    }
    const list = this._patchCells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    let top = null;
    for (const p of list) {
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (p.r) {
        if ((x - p.cx) * (x - p.cx) + (z - p.cz) * (z - p.cz) > p.r * p.r) continue;
      } else if (p.poly) {
        let inside = false;
        for (let i = 0, j = p.poly.length - 1; i < p.poly.length; j = i++) {
          const a = p.poly[i], b = p.poly[j];
          if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
        }
        if (!inside) continue;
      }
      let h = p.top;
      if (p.edge) {
        const d = Math.min(x - p.minX, p.maxX - x, z - p.minZ, p.maxZ - z) / p.edge;
        if (d < 1) h = p.base + (p.top - p.base) * d * d * (3 - 2 * d);
      }
      if (p.stair) {
        // a flight of steps from (ax, az) up along (ux, uz): n treads, each a riser higher than the one before
        const s = p.stair, k = Math.floor(((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.tread);
        if (k < 0) continue;
        h = s.base + Math.min(s.n, k + 1) * s.riser;
      }
      if (top === null || h > top) top = h;
    }
    return top;
  }

  // The colliders whose bounds come within `r` of (x, z), in their original order. They never move, so they are
  // bucketed once into 48 m cells (tens of thousands of buildings: testing them all every frame cost ~0.5 ms)
  nearColliders(x, z, r) {
    const CELL = 48;
    const key = (ix, iz) => (ix + 4096) * 8192 + (iz + 4096);
    if (!this._colliderCells) {
      this._colliderCells = new Map();
      // (and the raised terraces a car can't climb, to cars only: city-grid.js groundPatches with `wall`)
      const walls = (window.NYC.groundPatches || []).filter((p) => p.wall)
        .map((p) => ({ minX: p.minX, maxX: p.maxX, minZ: p.minZ, maxZ: p.maxZ, maxY: p.top, carOnly: true }));
      this.colliders.concat(walls).forEach((c, i) => {
        c._order = i;
        for (let ix = Math.floor(c.minX / CELL); ix <= Math.floor(c.maxX / CELL); ix++) {
          for (let iz = Math.floor(c.minZ / CELL); iz <= Math.floor(c.maxZ / CELL); iz++) {
            const k = key(ix, iz);
            let list = this._colliderCells.get(k);
            if (!list) this._colliderCells.set(k, (list = []));
            list.push(c);
          }
        }
      });
      this._nearList = [];
      this._nearStamp = 0;
    }
    const out = this._nearList;
    out.length = 0;
    const stamp = ++this._nearStamp;
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
        const list = this._colliderCells.get(key(ix, iz));
        if (!list) continue;
        for (const c of list) {
          if (c._seen === stamp) continue;
          c._seen = stamp;
          out.push(c);
        }
      }
    }
    if (out.length > 1) out.sort((a, b) => a._order - b._order);
    return out;
  }

  // (Mog City) The low things in his way on foot: the parks' iron fences, railings and lawn hoops (city-grid.js
  // solidFence: a wall to the car already; the gates are the gaps in the runs), the benches and the plazas' granite and
  // planters (window.NYC.breakables; a bench the car has knocked flying is gone till it is put back). Solid to the player
  // below their tops, nothing to him above them; hurdled (wagmi/vault.js). Each a turned box { cx, cz, cs, sn, hx, hz,
  // top } as the colliders' obb (lx = dx * cs - dz * sn across, lz = dx * sn + dz * cs along), bucketed once in 16 m
  // cells. The people on the sidewalks don't know them (they walk their own ways, as before); the fight's men do (solid
  // to them too, and hopped: wagmi/combat/enemy.js moveXZ)
  lowObstacles(x, z, r) {
    const CELL = 16;
    const key = (ix, iz) => (ix + 8192) * 16384 + (iz + 8192);
    if (!this._lowCells) {
      const N = window.NYC, all = [];
      for (const c of this.colliders) if (c.fence && c.obb) all.push({ ...c.obb, top: c.maxY, fence: true });
      const HEIGHT = { bench: 0.92, granite: 0.46, planter: 0.85 };
      for (const b of N.breakables || []) {
        if (!(b.kind in HEIGHT) || !b.w) continue;
        const yaw = b.yaw || 0;
        all.push({ cx: b.x, cz: b.z, cs: Math.cos(yaw), sn: Math.sin(yaw), hx: b.w * 0.5, hz: b.d * 0.5, top: (b.y || 0.24) + HEIGHT[b.kind], b, kind: b.kind });
      }
      this._lowCells = new Map();
      for (const o of all) {
        const ex = Math.abs(o.cs) * o.hx + Math.abs(o.sn) * o.hz, ez = Math.abs(o.sn) * o.hx + Math.abs(o.cs) * o.hz;
        for (let ix = Math.floor((o.cx - ex) / CELL); ix <= Math.floor((o.cx + ex) / CELL); ix++) {
          for (let iz = Math.floor((o.cz - ez) / CELL); iz <= Math.floor((o.cz + ez) / CELL); iz++) {
            const k = key(ix, iz);
            let list = this._lowCells.get(k);
            if (!list) this._lowCells.set(k, (list = []));
            list.push(o);
          }
        }
      }
      this._lowList = [];
      this._lowSeen = new Set();
    }
    const out = this._lowList, seen = this._lowSeen;
    out.length = 0;
    seen.clear();
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
        const list = this._lowCells.get(key(ix, iz));
        if (!list) continue;
        for (const o of list) if (!seen.has(o) && !(o.b && o.b.taken)) { seen.add(o); out.push(o); }
      }
    }
    return out;
  }

  // (Mog City) Kept out of the low things whose tops are above his feet (pos.y), a body r m round: out the nearest side
  // of the box grown by r. this.vaultPass: the ones he is going over now (an array, wagmi/vault.js), let through. True
  // when moved
  resolveLowCollision(pos, r) {
    let hit = false;
    for (const o of this.lowObstacles(pos.x, pos.z, r + 1)) {
      if (pos.y >= o.top - 0.04 || (this.vaultPass && this.vaultPass.includes(o))) continue;
      const dx = pos.x - o.cx, dz = pos.z - o.cz;
      const lx = dx * o.cs - dz * o.sn, lz = dx * o.sn + dz * o.cs;
      const ex = o.hx + r, ez = o.hz + r;
      if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) continue;
      let qx = lx, qz = lz;
      if (ex - Math.abs(lx) < ez - Math.abs(lz)) qx = Math.sign(lx || 1) * ex; else qz = Math.sign(lz || 1) * ez;
      pos.x = o.cx + qx * o.cs + qz * o.sn;
      pos.z = o.cz - qx * o.sn + qz * o.cs;
      hit = true;
    }
    return hit;
  }

  // (Mog City) The nearest low thing a body r m round, at (x, z) and going along (ux, uz) (a unit vector), meets
  // within `reach` m: { o, enter (m he goes before touching it), exit (m before he is clear of it), mid (m to where his
  // way crosses its middle), depth (m of it along his way) }, or null. y: his feet (the things below them don't count);
  // skip: ones not to count (an array)
  lowAhead(x, z, y, ux, uz, r, reach, skip = null) {
    let best = null;
    const slab = (p, v, h) => {
      if (Math.abs(v) < 1e-9) return Math.abs(p) < h ? [-Infinity, Infinity] : null;
      const a = (-h - p) / v, b = (h - p) / v;
      return a < b ? [a, b] : [b, a];
    };
    for (const o of this.lowObstacles(x + ux * reach * 0.5, z + uz * reach * 0.5, reach * 0.5 + r + 1)) {
      if (y >= o.top - 0.04 || (skip && skip.includes(o))) continue;
      const dx = x - o.cx, dz = z - o.cz;
      const lx = dx * o.cs - dz * o.sn, lz = dx * o.sn + dz * o.cs;
      const vx = ux * o.cs - uz * o.sn, vz = ux * o.sn + uz * o.cs;
      // (the slabs of the box grown by r, and of the box itself)
      const sx = slab(lx, vx, o.hx + r), sz = slab(lz, vz, o.hz + r);
      if (!sx || !sz) continue;
      const enter = Math.max(sx[0], sz[0]), exit = Math.min(sx[1], sz[1]);
      if (exit <= enter || exit <= 0 || enter > reach) continue;
      const ix = slab(lx, vx, o.hx), iz = slab(lz, vz, o.hz);
      const depth = ix && iz ? Math.max(0, Math.min(ix[1], iz[1]) - Math.max(ix[0], iz[0])) : 0;
      if (!best || enter < best.enter) best = { o, enter, exit, mid: (enter + exit) * 0.5, depth };
    }
    return best;
  }

  // (Mog City) Another solid box than c (solid(d), one of list) at (px, pz) in c's frame (centre cx, cz; turned by cs, sn)
  solidBeyond(c, cx, cz, cs, sn, px, pz, list, solid) {
    const x = cx + px * cs + pz * sn;
    const z = cz - px * sn + pz * cs;
    for (const d of list) {
      if (d === c || !solid(d) || x < d.minX || x > d.maxX || z < d.minZ || z > d.maxZ) continue;
      if (d.obb) {
        const o = d.obb, dx = x - o.cx, dz = z - o.cz;
        if (Math.abs(dx * o.cs - dz * o.sn) > o.hx || Math.abs(dx * o.sn + dz * o.cs) > o.hz) continue;
      }
      return true;
    }
    return false;
  }

  // (Mog City) Which face of box c (centre cx, cz; turned by cs, sn; half sizes hx, hz) to push a body out through: a
  // body at (lx, lz) in the box's frame, its half extents ex, ez there. The least deep face (0 -x, 1 +x, 2 -z, 3 +z),
  // unless another solid box stands just beyond it where the body touches it: two building parts meeting along a wall
  // share that face, and pushing out through it snagged anything sliding along the wall at every seam (a car scraping
  // a street wall bounced off each building it passed). If every face is shared, the least deep
  outFace(c, cx, cz, cs, sn, hx, hz, lx, lz, ex, ez, list, solid) {
    const depth = [lx + ex + hx, hx - (lx - ex), lz + ez + hz, hz - (lz - ez)];
    const order = [0, 1, 2, 3].sort((a, b) => depth[a] - depth[b]);
    const IN = 0.05, OUT = 0.1;
    // (along a face: the middle of where the body touches it, kept IN m inside the face's ends)
    const mid = (l, e, h) => Math.max(-h + IN, Math.min(h - IN, (Math.max(l - e, -h) + Math.min(l + e, h)) * 0.5));
    for (const k of order) {
      const px = k === 0 ? -hx - OUT : k === 1 ? hx + OUT : mid(lx, ex, hx);
      const pz = k === 2 ? -hz - OUT : k === 3 ? hz + OUT : mid(lz, ez, hz);
      if (!this.solidBeyond(c, cx, cz, cs, sn, px, pz, list, solid)) return k;
    }
    return order[0];
  }

  resolveHorizontalCollision(pos, radius, yHeight = 1.0, carEntity = null) {
    // The detailed island (the helicopter may roam out over the harbour & the boroughs)
    const heli = this.activeMode === 'helicopter';
    const m = heli ? 6000 : 0;
    pos.x = Math.max(ISLAND_BOUNDS.minX - m, Math.min(ISLAND_BOUNDS.maxX + m, pos.x));
    pos.z = Math.max(ISLAND_BOUNDS.minZ + (heli ? -6000 : 30), Math.min(ISLAND_BOUNDS.maxZ + m, pos.z));
    if (this.activeMode !== 'helicopter' && getIslandBoundsAtZ) {
      const shore = getIslandBoundsAtZ(pos.z);
      const minShoreX = shore.westX + 8.0;
      const maxShoreX = shore.eastX - 8.0;
      if (pos.x < minShoreX) {
        pos.x = minShoreX;
        if (carEntity && carEntity.speed) carEntity.speed *= 0.4;
      } else if (pos.x > maxShoreX) {
        pos.x = maxShoreX;
        if (carEntity && carEntity.speed) carEntity.speed *= 0.4;
      }
    }

    const sinH = carEntity ? Math.sin(carEntity.heading) : 0;
    const cosH = carEntity ? Math.cos(carEntity.heading) : 1;
    // (the car's half width & length against the walls: its own body's box when it has one (Dan's car, wagmi/game.js
    // car.body), else a taxi's)
    const body = carEntity && carEntity.body;
    const CAR_W = body ? body.hx : 0.95, CAR_L = body ? (body.z1 - body.z0) * 0.5 : 2.24;
    const extX = carEntity ? (Math.abs(cosH) * CAR_W + Math.abs(sinH) * CAR_L) : radius;
    const extZ = carEntity ? (Math.abs(sinH) * CAR_W + Math.abs(cosH) * CAR_L) : radius;
    // (round the body's own middle, a little ahead of the car's point when its nose is longer than its tail: moved
    // there for the walls, and back after)
    const CZ = body ? (body.z1 + body.z0) * 0.5 : 0;
    pos.x += sinH * CZ;
    pos.z += cosH * CZ;

    // (Mog City) The buildings are a collider per part (buildings.js, after Slop New York 49b2ef2): one that starts
    // above the body (an arcade, an overhang: minY) lets it under; and where two parts meet along a wall, the face
    // between them is no way out (see outFace)
    const top = heli ? yHeight + 3.2 : yHeight + 0.9;
    const solid = (c) => !(yHeight > c.maxY + 1.5 || (c.carOnly && !carEntity) || c.minY >= top);

    const reach = Math.max(extX, extZ) + 6;
    let gx = pos.x;
    let gz = pos.z;
    let near = this.nearColliders(gx, gz, reach);
    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      if (!solid(c)) continue;

      if (
        pos.x + extX > c.minX &&
        pos.x - extX < c.maxX &&
        pos.z + extZ > c.minZ &&
        pos.z - extZ < c.maxZ
      ) {
        let nx = 0;
        let nz = 0;
        if (c.obb) {
          // Oriented box (buildings along a non-grid street; min/max are its world bounds): push out in its own frame
          const o = c.obb;
          const dx = pos.x - o.cx;
          const dz = pos.z - o.cz;
          const lx = dx * o.cs - dz * o.sn;
          const lz = dx * o.sn + dz * o.cs;
          const ls = sinH * o.cs - cosH * o.sn; // heading in the box's frame
          const lc = sinH * o.sn + cosH * o.cs;
          const ex = carEntity ? (Math.abs(lc) * CAR_W + Math.abs(ls) * CAR_L) : radius;
          const ez = carEntity ? (Math.abs(ls) * CAR_W + Math.abs(lc) * CAR_L) : radius;
          if (lx + ex <= -o.hx || lx - ex >= o.hx || lz + ez <= -o.hz || lz - ez >= o.hz) continue;
          const k = this.outFace(c, o.cx, o.cz, o.cs, o.sn, o.hx, o.hz, lx, lz, ex, ez, near, solid);
          let qx = lx;
          let qz = lz;
          let mx = 0;
          let mz = 0;
          if (k === 0) { qx = -o.hx - ex; mx = -1; }
          else if (k === 1) { qx = o.hx + ex; mx = 1; }
          else if (k === 2) { qz = -o.hz - ez; mz = -1; }
          else { qz = o.hz + ez; mz = 1; }
          pos.x = o.cx + qx * o.cs + qz * o.sn;
          pos.z = o.cz - qx * o.sn + qz * o.cs;
          nx = mx * o.cs + mz * o.sn;
          nz = -mx * o.sn + mz * o.cs;
        } else {
          const hx = (c.maxX - c.minX) * 0.5;
          const hz = (c.maxZ - c.minZ) * 0.5;
          const cx = c.minX + hx;
          const cz = c.minZ + hz;
          const k = this.outFace(c, cx, cz, 1, 0, hx, hz, pos.x - cx, pos.z - cz, extX, extZ, near, solid);
          if (k === 0) {
            pos.x = c.minX - extX;
            nx = -1;
          } else if (k === 1) {
            pos.x = c.maxX + extX;
            nx = 1;
          } else if (k === 2) {
            pos.z = c.minZ - extZ;
            nz = -1;
          } else {
            pos.z = c.maxZ + extZ;
            nz = 1;
          }
        }

        // (Mog City: the wall against the car's whole velocity, once a contact: bounced a little off it, the rest along it
        // kept less the scrape, so a glancing hit glances and a square one stops; js/drive-model.js wallKnock. A probe of
        // the game's (a fake car entity, wagmi/game.js) is only put back out)
        const knock = carEntity && carEntity === this.entities.car ? DriveModel.wallKnock(carEntity, nx, nz) : null;
        if (knock && knock.knock) {
          const { vn, headOn, sideDot } = knock;
          {
            carEntity.pitchVel = (carEntity.pitchVel || 0) + (sinH * nx + cosH * nz) * Math.min(14.0, vn) * 0.16;
            carEntity.rollVel = (carEntity.rollVel || 0) - sideDot * Math.min(14.0, vn) * 0.22;
            carEntity.heaveVel = (carEntity.heaveVel || 0) + Math.min(1.4, vn * 0.11);
            // (Mog City: the crash's feel, wagmi/crash: how hard it hit, the wall's normal, how square on, where, and
            // what: a park's iron fence rings)
            if (carEntity.crash) carEntity.crash.wall(vn, nx, nz, headOn, pos.x - nx * extX * 0.92, pos.z - nz * extZ * 0.92, c);
            if (vn > 2.2) {
              carEntity.lastCollisionSpark = {
                x: pos.x - nx * extX * 0.92,
                y: 0.56,
                z: pos.z - nz * extZ * 0.92,
                nx,
                nz,
                speed: vn
              };
            }
          }
        }

        // A push that carried it far from where the candidates were gathered (dropped inside a building): gather
        // them again around where it is now, carrying on in the same order
        if (Math.abs(pos.x - gx) > 5 || Math.abs(pos.z - gz) > 5) {
          gx = pos.x;
          gz = pos.z;
          const order = c._order;
          near = this.nearColliders(gx, gz, reach);
          i = -1;
          while (i + 1 < near.length && near[i + 1]._order <= order) i++;
        }
      }
    }
    pos.x -= sinH * CZ;
    pos.z -= cosH * CZ;
    // (Mog City: the player on foot, by whatever moves him (his walk, the fight's footwork and moves, a dive out of
    // the car), is kept out of the low things too: fences, benches, the plazas' granite)
    if (!carEntity && pos === this.entities?.person?.position) this.resolveLowCollision(pos, radius);
  }

  // Pose the skinned characters once every entity has moved: the pedestrian's rig walks (or runs, turns, jumps) it to
  // where it now is, planting its feet on the ground; the cyclist sits on the bike, hands on the grips, feet on the
  // pedals, helmet on its head
  poseCharacters(dt) {
    const p = this.entities.person;
    const air = p.position.y - this.getGroundHeight(p.position.x, p.position.z, 'person');
    // (Mog City: a player model of its own animates itself; the procedural walker only without one)
    if (p.model) p.model.update(dt, p, air > 0.02 ? air : 0);
    else {
      p.rig.update(dt, p.position.x, p.position.z, p.heading, personGround, this, air > 0.02 ? air : 0);
      p.crowd.begin();
      p.crowd.add(p.rig, 0);
      p.crowd.end();
    }

    const b = this.entities.cyclist;
    b.riderRig.ride(b.leanPivot, b.pedalPhase, b.bikeFrame);
    b.riderCrowd.begin();
    b.riderCrowd.add(b.riderRig, 0);
    b.riderCrowd.end();
    b.helmet.quaternion.copy(b.riderRig.headQuaternion);
    b.helmet.position.set(0, 0.175, -0.012).applyQuaternion(b.helmet.quaternion).add(b.riderRig.headPosition);
  }

  update(dt, elapsed) {
    const heli = this.entities.helicopter;
    // (Mog City: heli.rotor, 0 still .. 1 full, for a story's spin-up and wind-down; the sandbox's always full)
    const spin = heli.rotor ?? 1;
    heli.mainRotorPivot.rotation.y += dt * 24.0 * spin;
    heli.tailRotorPivot.rotation.x += dt * 32.0 * spin;

    if (this.activeMode === 'person') {
      this.updatePerson(dt, elapsed);
    } else if (this.entities.person.inVehicle) {
      // (Mog City: the player is in the car, the body put away until they get out)
      this.entities.person.speed = 0;
    } else {
      // Keep the sidewalk pedestrian walking naturally when not actively controlled
      const p = this.entities.person;
      const walkSpeed = 1.48;
      p.speed = walkSpeed;
      p.position.x += Math.sin(p.heading) * walkSpeed * dt;
      p.position.z += Math.cos(p.heading) * walkSpeed * dt;
      if (p.position.z < -340) p.heading = 0;
      else if (p.position.z > 340) p.heading = Math.PI;
    }

    if (this.activeMode === 'car') {
      this.updateCar(dt, elapsed);
    } else if (this.activeMode === 'cyclist') {
      this.updateCyclist(dt, elapsed);
    } else if (this.activeMode === 'helicopter') {
      this.updateHelicopter(dt, elapsed);
    }

    for (const key of Object.keys(this.entities)) {
      const e = this.entities[key];
      e.mesh.position.copy(e.position);
      e.mesh.rotation.y = e.heading;
    }

    // Modulate clustered vehicle & bike lights by time of day (off during Midday & Golden Hour; fade in at Dusk & Night)
    const glow = cityUniforms && cityUniforms.uInteriorGlow ? cityUniforms.uInteriorGlow.value : 0.48;
    const beamScale = Math.min(1.28, Math.max(0.0, (glow - 0.60) * 1.45)) * (Number.isFinite(window.NYC && window.NYC.beamGate) ? window.NYC.beamGate : 1); // (a story clock's sun up: wagmi/storyrun/clock.js lampsAt)
    const car = this.entities.car;
    if (car.headLights) {
      // (the car's engine off, parked with no one at the wheel (the hero on foot), its low beams off: fade out over half a
      // second, back on as he gets in. Hotel Week's Night Two, s2r0-16: Jake's hatch parked on Geary with its beams lighting
      // a white wall of drizzle beside him. car.engineOn = true keeps a parked car's lamps lit)
      const want = this.activeMode === 'car' || car.engineOn === true ? 1 : 0;
      car.beamK = car.beamK == null ? want : car.beamK + (want - car.beamK) * Math.min(1, dt * 4);
      if (Math.abs(car.beamK - want) < 0.01) car.beamK = want;
      for (const spot of car.headLights) {
        // Accelerating does not change the headlamp output or range.
        spot.intensity = HEADLIGHTS.intensity * beamScale * car.beamK;
      }
    }
    const bike = this.entities.cyclist;
    if (bike.headLight) {
      const bikeActive = this.activeMode === 'cyclist';
      bike.headLight.intensity = bikeActive ? 115 * beamScale : 0;
    }

    this.poseCharacters(dt);
  }

  // (Mog City) On foot the move keys, the touch stick and a game pad's stick all point the way to go from the camera,
  // as in a modern third-person game: W (the stick up) away from the lens, S toward it, A and D to its left and right.
  // The same before, during and after a fight (the fight's footwork reads the keys the same way: wagmi/combat/hero.js).
  // This frame's, in this.footMove: { mag 0..1, x, z (the way in the world, unit), away (1: straight away from the
  // lens, 0: across it, -1: toward it) }, also read by the hurdle (wagmi/vault.js) and the fight's camera
  readFootMove() {
    const k = this.keys;
    const m = this.footMove;
    const f = (+k.forward || 0) - (+k.backward || 0), s = (+k.right || 0) - (+k.left || 0), L = Math.hypot(f, s);
    m.mag = Math.min(1, L);
    m.away = L > 1e-6 ? f / L : 0;
    const cs = (this._footCam = this.cameraSystem || window.__NYC_APP?.cameraSystem || null);
    if (L < 1e-6 || !cs) { m.x = 0; m.z = 0; return m; }
    cs.camera.getWorldDirection(_footView);
    const yaw = Math.atan2(_footView.x, _footView.z), fx = Math.sin(yaw), fz = Math.cos(yaw);
    // (along the view, and its screen right: (-cos, sin))
    const dx = fx * f - fz * s, dz = fz * f + fx * s, n = Math.hypot(dx, dz) || 1;
    m.x = dx / n; m.z = dz / n;
    return m;
  }

  // (Mog City) He turns briskly to the way he is sent. The view stays where it looks while he turns (the chase
  // camera follows his heading, so its orbit is turned back by as much) and comes round behind him only lazily, only
  // while he walks away from it and not soon after a look round (a drag, a game pad's right stick). Walking across the
  // view or toward it, it holds: A or D walks him across the screen, never round in circles. While another camera holds
  // the view itself (the fight's, a cutscene's: p.viewHeld()) its orbit is left to it. Returns the share of the walk he
  // makes this frame (less while turning right round)
  walkToward(p, mv, cs, dt) {
    const d = wrapAngle(Math.atan2(mv.x, mv.z) - p.heading);
    // (jh-drive round 2: his weight in the turn, brisk walking, wider at a run: js/drive-model.js footTurn)
    const turn = Math.sign(d) * Math.min(Math.abs(d), DriveModel.footTurn(p.speed) * dt);
    p.heading += turn;
    if (!(p.viewHeld && p.viewHeld())) {
      cs.orbitYawOffset = wrapAngle(cs.orbitYawOffset - turn);
      const w = Math.max(0, Math.min(1, (mv.away - 0.2) / 0.8));
      if (w > 0 && !cs.isDragging && cs.userOrbitTimer < 2.5) cs.orbitYawOffset *= Math.exp(-FOOT_FOLLOW * w * dt);
    }
    // (the chase camera's own quick swing back behind him held off; across the view or toward it, a fight's hand-back
    // too: wagmi/combat/camera.js lets go of it past 0.6)
    cs.userOrbitTimer = Math.max(cs.userOrbitTimer, mv.away > 0.6 ? 0.25 : 0.65);
    return Math.abs(d) > 2.2 ? 0.3 : 1;
  }

  updatePerson(dt) {
    const p = this.entities.person;
    const mv = this.readFootMove();
    // (Mog City: in a fight, or in the middle of a move, the fight moves him itself: footwork facing his man,
    // camera-relative, lunges, rolls; with the same collision and ground as below. True when it did)
    if (p.control && p.control(dt, this.keys, this)) return;
    const maxWalk = this.keys.boost ? 8.2 : 4.4;
    const turnRate = 2.6;

    let targetSpeed = 0;
    const cs = this._footCam;
    if (cs) {
      // (jh-drive round 2: the stick's tilt walks, jogs, then runs, DriveModel.gait; a key is a jog, Shift a run)
      if (mv.mag > 0.02) targetSpeed = DriveModel.gait(mv.mag, maxWalk) * this.walkToward(p, mv, cs, dt);
    } else {
      // (no camera to go by: the keys turn him)
      if (this.keys.forward) targetSpeed = maxWalk * this.keys.forward;
      else if (this.keys.backward) targetSpeed = -maxWalk * 0.65 * this.keys.backward;
      if (this.keys.left) p.heading += turnRate * dt * this.keys.left;
      if (this.keys.right) p.heading -= turnRate * dt * this.keys.right;
    }

    // (jh-drive round 2: his weight, getting going in about 0.3 s and stopping in a quarter of one, where it was 0.1 s
    // both ways: js/drive-model.js footSpeed)
    p.speed = DriveModel.footSpeed(p.speed, targetSpeed, dt);

    const wasX = p.position.x, wasZ = p.position.z;
    p.position.x += Math.sin(p.heading) * p.speed * dt;
    p.position.z += Math.cos(p.heading) * p.speed * dt;
    this.resolveHorizontalCollision(p.position, 0.48, p.position.y + 1.0);
    // (Mog City: what else is solid to him, his parked car)
    if (p.collide) p.collide(p.position, 0.48);
    // (Mog City: Central Park's water is the edge of the path: along it, never into it)
    if (this.inParkWater(p.position.x, p.position.z)) {
      if (!this.inParkWater(p.position.x, wasZ)) p.position.z = wasZ;
      else if (!this.inParkWater(wasX, p.position.z)) p.position.x = wasX;
      else { p.position.x = wasX; p.position.z = wasZ; }
    }

    const groundY = this.getGroundHeight(p.position.x, p.position.z, 'person');
    // (Mog City: a hurdle taken on Space (wagmi/vault.js) sets jumpHeld: no jump on landing till Space is let go)
    if (!this.keys.up) p.jumpHeld = false;
    if (this.keys.up && !p.jumpHeld && p.position.y <= groundY + 0.02) {
      p.verticalVel = 5.2;
    }
    p.verticalVel -= 14.5 * dt;
    p.position.y += p.verticalVel * dt;
    if (p.position.y < groundY) {
      p.position.y = groundY;
      p.verticalVel = 0;
    }
  }

  // (Mog City) Keyboard steering for a car with c.handling { rMin, yawMax, grip, rampIn: [slow, fast], rampOut, vRef }:
  // js/drive-model.js steer (moved there for both cities' controllers and the tests; as it was but in a handbrake spin)
  steerHandled(c, input, dt) {
    return DriveModel.steer(c, input, dt);
  }

  updateCar(dt) {
    const c = this.entities.car;
    // (put somewhere else since the last update (a teleport, a restart, the road again): no slide carried there)
    if (c._at && Math.hypot(c.position.x - c._at.x, c.position.z - c._at.z) > 6) c.slipV = 0;
    const heading0 = c.heading;
    // (Mog City: a car may bring its own pace: topSpeed, boostSpeed, accel, boostAccel; and how it slows: rolling, drag,
    // coast, brake, boostBrake. Its speed from them: driveSpeed, after Slop New York f3132b6, whose numbers are the
    // defaults; without a boostBrake, its brakes are the same either way)
    // (jh-drive round 2: a car limping on its damage, c.limp a share off its pace: js/drive-model.js DAMAGE)
    const lk = 1 - (c.limp || 0);
    const maxSpeed = (this.keys.boost ? (c.boostSpeed ?? 36.0) : (c.topSpeed ?? 23.5)) * lk;
    const brake = c.brake ?? 9.0;
    const drive = Object.assign(_drive, {
      speed: (c.topSpeed ?? 23.5) * lk, boostSpeed: (c.boostSpeed ?? 36.0) * lk, reverse: 0.45, accel: c.accel ?? 14.0, boostAccel: c.boostAccel ?? 21.0, boostLaunch: c.boostLaunch || 0,
      rolling: c.rolling ?? 0.18, drag: c.drag ?? 0.0012, coast: c.coast ?? 0.6, brake, boostBrake: c.boostBrake ?? brake, torque: c.torque || null
    });

    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -this.keys.backward;

    const speed0 = c.speed;
    c.speed = driveSpeed(c.speed, throttle, this.keys.boost, dt, drive);
    // (what the drive did to its speed, m/s^2: the chassis pitches with it, below)
    const acceleration = dt > 0 ? (c.speed - speed0) / dt : 0;

    let steerInput = 0;
    if (this.keys.left) steerInput = this.keys.left;
    if (this.keys.right) steerInput = -this.keys.right;
    const steerHeld = +steerInput; // (the player's steer as held: a key, the touch stick or the pad's stick, analog)

    // (Mog City: a car with its own handling, c.handling, steers for a keyboard: see steerHandled)
    let yawFull = 0;
    if (c.handling) {
      yawFull = this.steerHandled(c, steerInput, dt);
      steerInput = c.steerK;
    } else {
      c.steerAngle += (steerInput * 0.52 - c.steerAngle) * Math.min(1, dt * 10);
      if (Math.abs(c.speed) > 0.2) {
        const dirSign = c.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1.0, Math.abs(c.speed) / 8.0);
        c.heading += c.steerAngle * 2.4 * speedFactor * dirSign * dt;
      }
    }

    // Integrate collision yaw spin & lateral tire slip velocity with asphalt grip damping
    const tireGripDamp = Math.exp(-dt * 6.8);
    c.heading += c.angularVel * dt;
    // (Mog City: steering against a knock's spin catches it about twice as fast; the spin stays the knock's alone,
    // the steer only damps it)
    const counter = Math.abs(steerHeld) > 0.2 && steerHeld * (c.speed < 0 ? -1 : 1) * c.angularVel < 0;
    c.angularVel *= Math.exp(-dt * (counter ? 14 : 7.8));
    // (Mog City: a handled car on its tyres: its slide carried round with its turn and held by its grip, the handbrake
    // (Space, while it has no hop: wagmi/game.js car.noHandbrake) letting the back go: js/drive-model.js)
    const handbrake = !!this.keys.up && !(c.noHandbrake && c.noHandbrake());
    if (c.handling) DriveModel.tyreStep(c, DriveModel.wrap(c.heading - heading0), dt, { hb: handbrake, throttle, steer: c.steerK });
    else { c.slipV = 0; c._knockCool = Math.max(0, (c._knockCool || 0) - dt); } // (a car without handling: its wall contact still times out)

    const prevX = c.position.x;
    const prevZ = c.position.z;
    // In steps of at most half a metre, colliding after each, so a fast car never passes through anything thin (Mog
    // City: c.crash.step, what else it runs into: the traffic, the street furniture, the trees, wagmi/crash)
    const steps = Math.min(8, Math.max(1, Math.ceil((Math.abs(c.speed) + Math.abs(c.slipV) + Math.hypot(c.vx, c.vz)) * dt / 0.5)));
    for (let k = 0; k < steps; k++) {
      const sh = Math.sin(c.heading), ch = Math.cos(c.heading);
      c.position.x += (sh * c.speed + ch * c.slipV + c.vx) * dt / steps;
      c.position.z += (ch * c.speed - sh * c.slipV + c.vz) * dt / steps;
      this.resolveHorizontalCollision(c.position, 1.35, 1.0, c);
      if (c.crash) c.crash.step(dt / steps);
    }
    // (Mog City: nor does it drive into Central Park's water: stopped at its edge)
    if (this.inParkWater(c.position.x, c.position.z)) { c.position.x = prevX; c.position.z = prevZ; c.speed *= -0.15; c.vx = c.vz = c.slipV = 0; }
    c._at = c._at || { x: 0, z: 0 };
    c._at.x = c.position.x; c._at.z = c.position.z;
    c.vx *= tireGripDamp;
    c.vz *= tireGripDamp;

    // On the ground under its axles (the road, up the curb onto a sidewalk, a park's paving): up a step with a jolt
    // through the springs, down one falling to it
    const fx = Math.sin(c.heading) * (c.axle || 1.45), fz = Math.cos(c.heading) * (c.axle || 1.45);
    const gy = (this.getGroundHeight(c.position.x + fx, c.position.z + fz, 'car') + this.getGroundHeight(c.position.x - fx, c.position.z - fz, 'car')) * 0.5;
    // (Mog City, Goonstown C2: a car in the air, c.air { vy } set by a story's set piece (wagmi/storyrun/hyde-jump.js):
    // it flies on its own vertical speed under gravity, over any drop, until it meets the ground again. Without c.air the
    // ground follow below is exactly as it was)
    if (c.air) {
      c.air.vy -= 9.8 * dt; c.air.t = (c.air.t || 0) + dt;
      c.position.y += c.air.vy * dt;
      if (c.position.y <= gy && c.air.vy < 0) {
        const vy = c.air.vy; c.position.y = gy; c.fallVel = 0; c.heaveVel += Math.max(-6, vy * 0.35);
        const done = c.air; c.air = null; try { done.onLand?.(vy); } catch (e) { console.warn('[car] land', e); }
      }
    } else if (gy >= c.position.y || !(c.position.y - gy < 1.5)) {
      if (gy - c.position.y > 0.03 && gy - c.position.y < 1.5) c.heaveVel -= (gy - c.position.y) * Math.min(10, 3 + Math.abs(c.speed) * 0.4);
      c.position.y = gy;
      c.fallVel = 0;
    } else {
      c.fallVel = (c.fallVel || 0) + 9.8 * dt;
      c.position.y = Math.max(gy, c.position.y - c.fallVel * dt);
    }

    // 3-DOF Spring-Damper Chassis Suspension (Pitch, Roll & Vertical Heave)
    // (Mog City, after Slop New York f3132b6: nose up as it pulls, down as it slows, level at a steady cruise; full at
    // its accel)
    // (Hotel Week: soft springs squat and dive further, c.springs.squat x; none: 1)
    const targetPitch = -Math.max(-1, Math.min(1, acceleration / drive.accel)) * 0.026 * ((c.handling && c.springs && c.springs.squat) || 1);
    // (a handled car rolls with its tyres' sideways pull: 0.048 rad at 30 m/s², as the old way at its top speed)
    // (jh-drive round 2: a car with springs of its own, c.springs { roll, k, damp } from its sheet's class and weight
    // (wagmi/storyrun/ride.js weigh; Dan's in wagmi/game.js): its roll at its tyres' grip, how stiff, how damped)
    const SP = c.handling && c.springs;
    const targetRoll = SP ? -Math.max(-SP.rollMax, Math.min(SP.rollMax, (c.latF || 0) * SP.rollGain)) : c.handling ? -(c.latF || 0) * 0.0016 : -c.steerAngle * (c.speed / maxSpeed) * 0.092;
    const springK = SP ? SP.k : 68.0;
    const dampC = SP ? SP.damp : 11.2;
    c.pitchVel += ((targetPitch - c.chassisPivot.rotation.x) * springK - c.pitchVel * dampC) * dt;
    c.rollVel += ((targetRoll - c.chassisPivot.rotation.z) * springK - c.rollVel * dampC) * dt;
    c.chassisPivot.rotation.x = Math.max(-0.22, Math.min(0.22, c.chassisPivot.rotation.x + c.pitchVel * dt));
    // (Goonstown C2: in the air the set piece sets the body's pitch (+x: the nose down))
    if (c.air && Number.isFinite(c.air.pitch)) { c.chassisPivot.rotation.x = c.air.pitch; c.pitchVel = 0; }
    c.chassisPivot.rotation.z = Math.max(-0.26, Math.min(0.26, c.chassisPivot.rotation.z + c.rollVel * dt));

    c.heaveVel += (-c.heaveY * 85.0 - c.heaveVel * 12.0) * dt;
    c.heaveY = Math.max(-0.08, Math.min(0.14, c.heaveY + c.heaveVel * dt));
    c.chassisPivot.position.y = c.heaveY;
    if (c.onUpdate) c.onUpdate(dt, this.keys, throttle, steerInput);

    if (c.carState) {
      c.carState.value.x = throttle < 0 || Math.abs(c.speed) < 0.6 ? 1 : 0;
    }

    const forwardDist = (c.position.x - prevX) * Math.sin(c.heading) + (c.position.z - prevZ) * Math.cos(c.heading);
    const rawWheelStep = forwardDist / 0.35;
    const wheelStep = Math.sign(rawWheelStep) * Math.min(Math.abs(rawWheelStep), 0.48);
    c.wheelSpin = (c.wheelSpin + wheelStep) % (Math.PI * 2);
    for (const w of c.wheels) {
      w.tire.rotation.x = c.wheelSpin + (w.isFront ? 0.0 : 0.55);
      if (w.isFront) {
        w.steerPivot.rotation.y = c.steerAngle;
      }
    }
  }

  updateCyclist(dt) {
    const b = this.entities.cyclist;
    const maxSpeed = this.keys.boost ? 19.0 : 12.8;
    const accel = this.keys.boost ? 13.5 : 9.0;

    let throttle = 0;
    if (this.keys.forward) throttle = this.keys.forward;
    else if (this.keys.backward) throttle = -0.6 * this.keys.backward;

    if (throttle !== 0) {
      b.speed += throttle * accel * dt;
      b.speed = Math.max(-4.5, Math.min(maxSpeed, b.speed));
    } else {
      b.speed *= Math.max(0, 1 - dt * 2.4);
      if (Math.abs(b.speed) < 0.05) b.speed = 0;
    }

    let turnInput = 0;
    if (this.keys.left) turnInput = this.keys.left;
    if (this.keys.right) turnInput = -this.keys.right;

    if (Math.abs(b.speed) > 0.15) {
      const dirSign = b.speed >= 0 ? 1 : -1;
      b.heading += turnInput * 2.15 * dirSign * dt;
    }

    b.position.x += Math.sin(b.heading) * b.speed * dt;
    b.position.z += Math.cos(b.heading) * b.speed * dt;
    this.resolveHorizontalCollision(b.position, 0.65, 1.0);
    b.position.y = this.getGroundHeight(b.position.x, b.position.z, 'cyclist');

    const targetLean = -turnInput * Math.min(1.0, Math.abs(b.speed) / 9.0) * 0.34;
    b.leanAngle += (targetLean - b.leanAngle) * Math.min(1, dt * 9);
    b.leanPivot.rotation.z = b.leanAngle;

    const wheelDelta = (b.speed / 0.35) * dt;
    b.frontWheel.rotation.x += wheelDelta;
    b.rearWheel.rotation.x += wheelDelta;

    // The cranks turn with the rear wheel through the gears while pedalling (~110 rpm at cruising speed) and
    // freewheel otherwise; the rider's feet follow the pedals (see poseCharacters)
    if (throttle > 0 && wheelDelta > 0) b.pedalPhase += wheelDelta / 3.2;
    b.crankPivot.rotation.x = b.pedalPhase;
    for (const pedal of b.pedals) pedal.rotation.x = -b.pedalPhase;
  }

  updateHelicopter(dt, elapsed) {
    const h = this.entities.helicopter;
    const maxHorizSpeed = this.keys.boost ? 52.0 : 32.0;
    const maxVertSpeed = 16.0;

    let fwdInput = 0;
    if (this.keys.forward) fwdInput = this.keys.forward;
    else if (this.keys.backward) fwdInput = -this.keys.backward;

    let yawInput = 0;
    if (this.keys.left) yawInput = this.keys.left;
    if (this.keys.right) yawInput = -this.keys.right;

    let vertInput = 0;
    if (this.keys.up) vertInput = this.keys.up;
    else if (this.keys.down) vertInput = -this.keys.down;

    if (fwdInput !== 0) {
      h.speed += fwdInput * 24.0 * dt;
      h.speed = Math.max(-maxHorizSpeed * 0.6, Math.min(maxHorizSpeed, h.speed));
    } else {
      h.speed *= Math.max(0, 1 - dt * 1.8);
    }

    if (vertInput !== 0) {
      h.verticalSpeed += vertInput * 22.0 * dt;
      h.verticalSpeed = Math.max(-maxVertSpeed, Math.min(maxVertSpeed, h.verticalSpeed));
    } else {
      h.verticalSpeed *= Math.max(0, 1 - dt * 3.5);
    }

    h.heading += yawInput * 1.45 * dt;

    h.position.x += Math.sin(h.heading) * h.speed * dt;
    h.position.z += Math.cos(h.heading) * h.speed * dt;
    h.position.y += h.verticalSpeed * dt;

    h.position.y = Math.max(h.story ? -2 : 0.25, Math.min(380, h.position.y));
    // (Mog City story, h.story: a mission's helicopter (wagmi/mission/m4-heli.js). Its floor follows the ground under
    // its skids, the sidewalks, the parks' walks and lawns, as the SF controller's follows its hills (no skid sunk in a
    // kerb); h.ceil a soft ceiling; set down with no lift asked for, it is landed (h.landed): it sits on its skids, no
    // slide, no hover bob, level)
    let landed = false;
    if (h.story) {
      const sn = Math.sin(h.heading), cs = Math.cos(h.heading);
      let floorY = 0;
      for (const [ax, az] of [[0, 0], [1.1, 1.9], [-1.1, 1.9], [1.1, -1.6], [-1.1, -1.6]]) floorY = Math.max(floorY, this.getGroundHeight(h.position.x + ax * cs + az * sn, h.position.z - ax * sn + az * cs, 'person'));
      if (h.ceil && h.position.y > h.ceil) { h.position.y += (h.ceil - h.position.y) * Math.min(1, dt * 2); h.verticalSpeed = Math.min(h.verticalSpeed, 0); }
      if (h.position.y <= floorY + 0.02) {
        h.position.y = floorY;
        h.verticalSpeed = Math.max(h.verticalSpeed, 0);
        landed = vertInput <= 0;
        if (landed) { h.position.x -= Math.sin(h.heading) * h.speed * dt; h.position.z -= Math.cos(h.heading) * h.speed * dt; h.speed *= Math.max(0, 1 - dt * 8); }
      }
      h.floorY = floorY;
    }
    h.landed = landed;
    this.resolveHorizontalCollision(h.position, 4.5, h.position.y);

    const targetPitch = landed ? 0 : (h.speed / maxHorizSpeed) * 0.24;
    const targetRoll = landed ? 0 : -yawInput * 0.28;
    h.pitchAngle += (targetPitch - h.pitchAngle) * Math.min(1, dt * 5);
    h.rollAngle += (targetRoll - h.rollAngle) * Math.min(1, dt * 5);

    h.tiltPivot.rotation.x = h.pitchAngle;
    h.tiltPivot.rotation.z = h.rollAngle;
    // (the hover's bob eased out as it nears the ground in a story, none landed)
    const bob = h.story ? Math.min(1, Math.max(0, (h.position.y - (h.floorY || 0)) / 3)) : 1;
    h.tiltPivot.position.y = Math.sin(elapsed * 2.6) * 0.18 * bob;
  }
}

Object.assign(window.NYC, { ThirdPersonControllerManager });
})();
