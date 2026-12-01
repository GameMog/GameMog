# Hotel Week vehicles: every car modelled from nothing in this script (no downloaded model, no texture, no maker's badge).
#   blender -b --factory-startup --python build.py -- <out-dir> <id> [<id> ...]      (ids: see CARS below; 'all' for every car)
# Writes <out-dir>/<id>.glb (LOD0: the hero, named parts, cabin), <id>-lod1.glb (~4k tris, no cabin), <id>-lod2.glb (<1k).
# Frame (the Kastell's, MogCity tools/vehicles/gwagon/build.py): Blender x across (+x the car's left), -y forward (the nose),
# z up, metres; the axles' middle on x = y = 0, the tyres on z = 0. The glTF export turns it to y up, nose +z.
# Parts are named <part>_<Material> or by role, and every material carries a real PBR look so the GLB stands alone in any
# viewer, with the Kastell's material vocabulary (Paint, Glass, Trim, Chrome, Headlight, Tail_light, Tire, Rim, Interior,
# Leather, Carpet, Headliner, Screen, Plate) so a gwagon.js-style finisher can take it over by name. Nodes the engine drives:
#   wheel_FL / wheel_FR / wheel_BL / wheel_BR   (each one mesh, spin about its own x axis, front pair steers)
#   beacon_red / beacon_blue                    (emissive; strobe them: hidden grille/visor lights or the roof bar)
#   lidar_spin                                  (the robotaxi's lidar puck: spin it about z)
#   seat_driver / seat_passenger / seat_rear    (empties at the hip point for the cast's seat marks)
# Livery words are geometry painted on the body (never a HUD label). The police department, its crest, the robotaxi brand
# Driftline and every plate are invented.
import bpy, bmesh, sys, json, math, os
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:]
OUTDIR = args[0]
IDS = args[1:]
PI = math.pi

# ------------------------------------------------------------------------------------------------ the cars
# body: the loft's keypoints along y (nose at -), as (y, top z) for the top line; belt z; the greenhouse's y range
# paint: base colour; two: a second colour on the doors (two-tone), etc.
CARS = {
  'doug-sedan': dict(title="Doug's unmarked task-force sedan", kind='sedan',
    L=5.06, W=1.98, WB=2.98, TR=0.355, TW=0.255, TRACK=1.70, FO=0.98, ZC=0.15,
    hood=0.95, belt=0.99, roof=1.42, deck=1.05, cowl=-0.62, rf=0.06, rr=0.92, dk=1.50, nose_top=0.80, tail_top=1.01,
    paint=(0.012, 0.014, 0.018), metal=0.6, rough=0.28, rim=(0.03, 0.03, 0.03), glass_tint=(0.02, 0.025, 0.03), privacy=True,
    beacons='hidden', pushbar=True, spotlight=True, plate='7HWK214', cabin=True, wheel_style='multi', aggressive=True),
  'patrol-cruiser': dict(title='Marked patrol cruiser (invented department)', kind='sedan',
    L=5.06, W=1.98, WB=2.98, TR=0.355, TW=0.255, TRACK=1.70, FO=0.98, ZC=0.15,
    hood=0.98, belt=1.00, roof=1.46, deck=1.06, cowl=-0.55, rf=-0.02, rr=0.95, dk=1.55, nose_top=0.86, tail_top=1.02,
    paint=(0.86, 0.87, 0.88), two=(0.018, 0.035, 0.085), metal=0.1, rough=0.35, rim=(0.55, 0.56, 0.58), glass_tint=(0.05, 0.06, 0.07), privacy=False,
    beacons='roofbar', pushbar=True, spotlight=True, plate='EXEMPT', cabin=True, livery='patrol', unit='214', wheel_style='steel'),
  'driftline-robotaxi': dict(title='Driftline robotaxi (invented brand): white EV crossover', kind='crossover',
    L=4.70, W=2.01, WB=2.99, TR=0.37, TW=0.245, TRACK=1.66, FO=0.86, ZC=0.17,
    hood=1.04, belt=1.08, roof=1.58, deck=1.14, cowl=-0.62, rf=-0.12, rr=0.98, dk=1.42, nose_top=0.92, tail_top=1.12,
    paint=(0.90, 0.91, 0.91), metal=0.15, rough=0.25, rim=(0.10, 0.10, 0.11), glass_tint=(0.015, 0.02, 0.025), privacy=True, blackroof=True,
    beacons=None, plate='DRFT 042', cabin=True, livery='driftline', sensors=True, wheel_style='aero', fastback=True),
  'mercer-sedan': dict(title="Mercer's unmarked chase car (an older boxy sedan)", kind='sedan',
    L=4.95, W=1.88, WB=2.85, TR=0.34, TW=0.235, TRACK=1.60, FO=0.97, ZC=0.15,
    hood=0.93, belt=0.96, roof=1.44, deck=1.00, cowl=-0.60, rf=-0.10, rr=0.88, dk=1.42, nose_top=0.86, tail_top=0.98,
    paint=(0.085, 0.095, 0.085), metal=0.35, rough=0.45, rim=(0.35, 0.36, 0.37), glass_tint=(0.04, 0.05, 0.05), privacy=False,
    beacons='grille', plate='5RTM803', cabin=True, wheel_style='steel', boxy=True),
  'gray-van': dict(title='Gray panel van (the van from the port)', kind='van',
    L=5.40, W=2.02, WB=3.40, TR=0.36, TW=0.225, TRACK=1.72, FO=0.92, ZC=0.18,
    hood=1.08, belt=1.18, roof=2.30, deck=2.20, cowl=-1.25, rf=-0.85, rr=2.10, dk=2.30, nose_top=0.96, tail_top=2.22,
    paint=(0.32, 0.335, 0.35), metal=0.1, rough=0.5, rim=(0.25, 0.25, 0.26), glass_tint=(0.04, 0.05, 0.05), privacy=False,
    beacons=None, plate='8VNP227', cabin=True, wheel_style='steel', van=True),
  'white-van': dict(title='White panel van (Mission 03, the first pursuit)', kind='van',
    L=5.40, W=2.02, WB=3.40, TR=0.36, TW=0.225, TRACK=1.72, FO=0.92, ZC=0.18,
    hood=1.08, belt=1.18, roof=2.30, deck=2.20, cowl=-1.25, rf=-0.85, rr=2.10, dk=2.30, nose_top=0.96, tail_top=2.22,
    paint=(0.74, 0.745, 0.735), metal=0.05, rough=0.36, rim=(0.25, 0.25, 0.26), glass_tint=(0.04, 0.05, 0.05), privacy=False,
    beacons=None, plate='6WVN510', cabin=True, wheel_style='steel', van=True),
  'price-saloon': dict(title="Nolan Price's luxury saloon", kind='sedan',
    L=5.30, W=1.95, WB=3.17, TR=0.37, TW=0.255, TRACK=1.66, FO=0.95, ZC=0.13,
    hood=0.96, belt=0.99, roof=1.46, deck=1.04, cowl=-0.45, rf=0.08, rr=1.10, dk=1.72, nose_top=0.84, tail_top=1.01,
    paint=(0.020, 0.045, 0.036), metal=0.85, rough=0.18, rim=(0.62, 0.63, 0.65), glass_tint=(0.02, 0.025, 0.03), privacy=True,
    beacons=None, plate='NP 1', cabin=True, wheel_style='multi', chrome_belt=True),
  'jake-hatch': dict(title="Jake's own car (Mission 14): a deep-blue hatchback", kind='hatch',
    L=4.30, W=1.80, WB=2.64, TR=0.33, TW=0.225, TRACK=1.55, FO=0.86, ZC=0.14,
    hood=0.95, belt=0.98, roof=1.45, deck=1.10, cowl=-0.55, rf=-0.05, rr=0.95, dk=1.30, nose_top=0.84, tail_top=1.10,
    paint=(0.030, 0.075, 0.20), metal=0.7, rough=0.22, rim=(0.50, 0.51, 0.53), glass_tint=(0.03, 0.035, 0.04), privacy=False,
    beacons=None, plate='HTLGUY', cabin=True, wheel_style='multi', hatch=True),
  # (30 Nov, the owner: Det. Doug's own car from Mission 10 on, a look-alike of the Training Day car: a black late-1970s
  # two-door personal-luxury coupe lowrider on chrome wire wheels, no badges or logos. A STAND-IN until the owner buys a
  # model: a long hood, a short deck, a formal roof with a quarter window, chrome belt and bumpers, slammed low)
  'doug-coupe': dict(title="Det. Doug's own car (stand-in): a black late-70s two-door coupe lowrider, chrome wire wheels", kind='sedan',
    L=5.40, W=1.96, WB=2.95, TR=0.335, TW=0.205, TRACK=1.60, FO=1.16, ZC=0.09,
    hood=0.88, belt=0.91, roof=1.37, deck=0.94, cowl=-0.52, rf=-0.02, rr=1.02, dk=1.58, nose_top=0.80, tail_top=0.92,
    paint=(0.006, 0.006, 0.007), metal=0.55, rough=0.12, rim=(0.86, 0.86, 0.88), glass_tint=(0.015, 0.018, 0.02), privacy=True,
    beacons=None, plate='4LOW778', cabin=True, wheel_style='wire', coupe=True, chrome_belt=True, chrome_bumpers=True),
}

# ------------------------------------------------------------------------------------------------ helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)

MATS = {}
# (draw calls: near-identical looks share one material, so one mesh each after the merge; PREP's hero-car budget is 12-16 draws)
ALIAS = {'Under': 'Trim', 'Glass_front': 'Glass', 'Carpet': 'Interior', 'Headliner': 'Interior', 'Plate_ink': 'Trim',
         'Livery_silver': 'Chrome', 'Sensor_glass': 'Trim', 'Livery_navy': 'Paint_two'}
def material(name, color=(0.5, 0.5, 0.5), metal=0.0, rough=0.5, emit=None, alpha=1.0, double=False, strength=4.0):
    name = ALIAS.get(name, name)
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
        try: m.blend_method = 'BLEND'
        except Exception: pass
    m.use_backface_culling = not double
    m.diffuse_color = (*color, alpha)
    MATS[name] = m; return m

PARTS = []   # (name, object)
def obj(name, bm, mats, smooth=None):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for mt in mats: me.materials.append(mt)
    if len(me.color_attributes):
        me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if smooth is not None:
        for p in me.polygons: p.use_smooth = True
        o['smooth'] = smooth
    PARTS.append(o); return o

def bm_box(size, at, bm=None, mi=0):
    bm = bm or bmesh.new()
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r['verts']
    for v in vs: v.co = Vector((v.co.x * size[0] + at[0], v.co.y * size[1] + at[1], v.co.z * size[2] + at[2]))
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi
    return bm

def bm_cyl(r, depth, at, axis='x', seg=24, bm=None, mi=0, r2=None):
    bm = bm or bmesh.new()
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r2 if r2 is not None else r, depth=depth)
    vs = res['verts']
    R = Matrix.Identity(3)
    if axis == 'x': R = Matrix.Rotation(PI / 2, 3, 'Y')
    elif axis == 'y': R = Matrix.Rotation(PI / 2, 3, 'X')
    for v in vs: v.co = R @ v.co + Vector(at)
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi
    return bm

def bevel(o, w, seg=2, ang=40):
    md = o.modifiers.new('bv', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(ang)
    apply_mods(o)

def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(False)
    o.select_set(True)
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)

def lerp_pts(pts, y):
    # piecewise linear through (y, v) points sorted by y
    if y <= pts[0][0]: return pts[0][1]
    for (y0, v0), (y1, v1) in zip(pts, pts[1:]):
        if y0 <= y <= y1:
            t = (y - y0) / (y1 - y0) if y1 > y0 else 0
            t = t * t * (3 - 2 * t) if True else t
            return v0 + (v1 - v0) * t
    return pts[-1][1]

# ------------------------------------------------------------------------------------------------ the body loft
def build(car_id, lod=0):
    C = CARS[car_id]
    reset(); MATS.clear(); PARTS.clear()
    sc = bpy.context.scene
    L, W, WB, TR, TW, TRACK, FO, ZC = (C[k] for k in ('L', 'W', 'WB', 'TR', 'TW', 'TRACK', 'FO', 'ZC'))
    AXF, AXR = -WB / 2, WB / 2
    YN = AXF - FO; YT = YN + L
    HW = W / 2 - 0.03            # the body's half width at the shoulder (mirrors outside W)
    van, boxy = C.get('van'), C.get('boxy')
    # materials
    MP = material('Paint', C['paint'], C['metal'], C['rough'])
    MP2 = material('Paint_two', C.get('two', C['paint']), C['metal'], C['rough'])
    MG = material('Glass', C['glass_tint'], 0.0, 0.04, alpha=0.42 if not C.get('privacy') else 0.62, double=True)
    MGF = material('Glass_front', (0.03, 0.04, 0.05), 0.0, 0.02, alpha=0.40, double=True)
    MT = material('Trim', (0.018, 0.018, 0.02), 0.0, 0.55)
    MCH = material('Chrome', (0.8, 0.8, 0.82), 1.0, 0.12)
    MU = material('Under', (0.01, 0.01, 0.01), 0.0, 0.9)
    MI = material('Interior', (0.035, 0.035, 0.038), 0.0, 0.7, double=True)
    MH = material('Headlight', (0.9, 0.92, 0.95), 0.2, 0.1, emit=(1.0, 0.97, 0.9), strength=2.5)
    # (the coupe's: dimmer and a deeper red. Its wide lamps at strength 2 bloomed to an orange slab across the bottom of the
    # chase camera's view in the rain drive, 30 Nov check)
    MTL = material('Tail_light', (0.35, 0.0, 0.0), 0.1, 0.2, emit=(1.0, 0.0, 0.0) if C.get('coupe') else (1.0, 0.02, 0.01), strength=0.7 if C.get('coupe') else (0.6 if C.get('van') else 2.0))
    MI = material('Interior', (0.035, 0.035, 0.038), 0.0, 0.7, double=True)
    MW = material('Wheel', (1, 1, 1), 0.85 if C.get('wheel_style') == 'wire' else 0.25, 0.18 if C.get('wheel_style') == 'wire' else 0.45)
    nt = MW.node_tree; ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Color'
    nt.links.new(ca.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    # station list: dense near the arches and the door cuts
    ys = []
    y = YN
    while y < YT: ys.append(y); y += 0.11 if lod < 2 else 0.35
    ys.append(YT)
    RA = TR + 0.055
    for ya in (AXF, AXR):
        for k in range(-6, 7): ys.append(ya + RA * math.sin(k / 6 * PI / 2) * 1.0)
    door_cuts = []
    if lod < 2:
        if van:
            door_cuts = [C['cowl'] + 0.05, C['rf'] + 0.62, C['rf'] + 0.68, C['rf'] + 1.78]
        else:
            door_cuts = [C['cowl'] + 0.08, (C['rf'] + C['rr']) / 2 - 0.02, AXR - RA - 0.05]
            if C.get('hatch'): door_cuts = [C['cowl'] + 0.08, (C['rf'] + C['rr']) / 2 - 0.05, AXR - RA - 0.04]
            if C.get('coupe'): door_cuts = [C['cowl'] + 0.08, (C['rf'] + C['rr']) / 2 + 0.30]
        for d in door_cuts: ys += [d, d + 0.007]
    ys = sorted(set(round(v, 4) for v in ys if YN <= v <= YT))
    # keypoint lines
    nose_top, hood, cowl, rf, rr, dk, deck, tail_top, roof, belt = (C[k] for k in ('nose_top', 'hood', 'cowl', 'rf', 'rr', 'dk', 'deck', 'tail_top', 'roof', 'belt'))
    if van:
        top_pts = [(YN, nose_top), (YN + 0.35, hood - 0.02), (cowl, hood), (rf, roof - 0.04), (rf + 0.25, roof), (YT - 0.05, roof), (YT, tail_top)]
    elif C.get('hatch') or C.get('fastback'):
        top_pts = [(YN, nose_top), (YN + 0.30, hood - 0.03), (cowl, hood), (rf, roof), (rr, roof - 0.02), (YT - 0.12, deck + (0.18 if C.get('hatch') else 0.06)), (YT, tail_top)]
    else:
        top_pts = [(YN, nose_top), (YN + 0.28, hood - 0.04), (cowl, hood), (rf, roof), (rr, roof - 0.01), (dk, deck), (YT - 0.12, deck - 0.005), (YT, tail_top)]
    def zone(y):
        if y < cowl: return 'hood'
        if y < rf: return 'ws'
        if y < rr: return 'roof'
        if van: return 'roof'
        if y < (dk if not (C.get('hatch') or C.get('fastback')) else YT - 0.12): return 'rw'
        return 'deck'
    def gh(y): return cowl <= y <= (YT - 0.12 if (C.get('hatch') or C.get('fastback')) else dk) and not (van and y > YT - 0.05)
    def bottom(y):
        z = ZC
        for ya in (AXF, AXR):
            d = abs(y - ya)
            if d < RA: z = max(z, TR + math.sqrt(RA * RA - d * d) * 0.92)
        # the nose and tail tuck up
        if y < YN + 0.25: z = max(z, ZC + (YN + 0.25 - y) * 0.6)
        if y > YT - 0.3: z = max(z, ZC + (y - (YT - 0.3)) * 0.5)
        return z
    def halfw(y, at):
        # plan view: rounded nose and tail
        e = 0.0
        if y < YN + 0.45: t = (YN + 0.45 - y) / 0.45; e = (0.16 if not van else 0.08) * t * t
        if y > YT - 0.35: t = (y - (YT - 0.35)) / 0.35; e = max(e, (0.12 if not van else 0.04) * t * t)
        return max(0.2, at - e)
    # cross-section (half): 8 points bottom-centre -> top-centre
    secs = []
    for y in ys:
        zt = lerp_pts(top_pts, y); zb = bottom(y); g = gh(y) and lod < 3
        if y < YN + 0.14: zt -= 0.06 * ((YN + 0.14 - y) / 0.14) ** 2
        if y > YT - 0.10 and not van: zt -= 0.04 * ((y - (YT - 0.10)) / 0.10) ** 2
        zbelt = belt if g else min(zt - 0.03, max(belt, zt - 0.03))
        if van and g: zbelt = belt
        wmax = halfw(y, HW); wb_ = wmax - (0.05 if not boxy else 0.02); wbelt = wmax - (0.035 if not van else 0.01)
        tumble = 0.16 if not (van or boxy) else 0.07
        wtop = wbelt - tumble if g else wbelt - 0.02
        zmid = max(zb + 0.06, min(zbelt - 0.06, (ZC + belt) / 2 + 0.06))
        if g:
            pts = [(0, zb), (wb_ - 0.05, zb), (wb_, min(zb + 0.04, zmid - 0.02)), (wmax, zmid), (wbelt, zbelt), (wtop, zt - 0.07), (wtop - 0.09, zt), (0, zt + 0.012)]
        else:
            zt2 = max(zt, zbelt + 0.01)
            pts = [(0, zb), (wb_ - 0.05, zb), (wb_, min(zb + 0.04, zmid - 0.02)), (wmax, zmid), (wbelt, zbelt), (wbelt - 0.03, zt2 - 0.005), (wbelt * 0.55, zt2 + 0.008), (0, zt2 + 0.014)]
        # enforce order in z
        for i in range(1, 8):
            if i <= 4 and pts[i][1] < pts[i - 1][1]: pts[i] = (pts[i][0], pts[i - 1][1] + 0.002)
        secs.append((y, pts, g))
    # mesh: full ring = left half (x+) then right half mirrored
    bm = bmesh.new()
    rings = []
    for (y, pts, g) in secs:
        left = [Vector((x, y, z)) for (x, z) in pts]
        right = [Vector((-x, y, z)) for (x, z) in reversed(pts[1:-1])]
        ring = [bm.verts.new(v) for v in left + right]
        rings.append(ring)
    n = len(rings[0])   # 8 + 6 = 14
    mats_l = [MP, MP2, MG, MT, MU, MGF]
    def seg_mat(j, y0, y1, g0, g1):
        # j: segment index around the left half 0..6 (0 bottom, 1 rocker, 2 lower side, 3 upper side, 4 greenhouse side, 5 roof edge, 6 top)
        ym = (y0 + y1) / 2
        z = zone(ym)
        thin = (y1 - y0) < 0.01
        if j == 0: return 4
        if thin and j in (1, 2, 3) and lod < 2: return 3                 # a shut line
        if j == 1: return 3 if not C.get('van') else 0                   # the rocker: black
        if j in (2, 3):
            if C.get('two') and door_cuts and door_cuts[0] <= ym <= door_cuts[-1] + 0.01: return 1
            return 0
        if j == 4:
            if g0 and g1 and not thin:
                # pillars: A at the cowl, B mid, C at the rear
                if ym < cowl + 0.10: return 3 if not van else 0
                bpil = (C['rf'] + C['rr']) / 2 if not van else C['rf'] + 0.65
                if abs(ym - bpil) < 0.06: return 3
                if van and ym > C['rf'] + 0.68: return 0                     # a panel van: no glass behind the cab
                if ym > (dk if not (C.get('hatch') or C.get('fastback')) else YT - 0.12) - 0.12: return 3 if not C.get('fastback') else 2
                return 2
            return 0
        if j == 5:
            if z == 'ws' and g0 and g1: return 5
            if z == 'rw' and g0 and g1: return 2
            if z == 'roof' and C.get('blackroof'): return 2
            if z in ('roof',) and g0 and g1: return 0 if not van else 0
            return 0
        if j == 6:
            if z == 'ws' and g0 and g1: return 5
            if z == 'rw' and g0 and g1: return 2
            if z == 'roof' and C.get('blackroof') and g0 and g1: return 2
            return 0
        return 0
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        y0, y1 = secs[i][0], secs[i + 1][0]; g0, g1 = secs[i][2], secs[i + 1][2]
        for j in range(n - 1):
            f = bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
            jj = j if j < 7 else (n - 2 - j)   # mirror index for the right half
            f.material_index = seg_mat(jj, y0, y1, g0, g1)
        f = bm.faces.new((a[n - 1], b[n - 1], b[0], a[0])); f.material_index = 4
    # end caps
    for ring, rev in ((rings[0], True), (rings[-1], False)):
        f = bm.faces.new(list(reversed(ring)) if rev else ring); f.material_index = 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    body = obj('body', bm, mats_l)
    for p in body.data.polygons: p.use_smooth = True
    body['smooth'] = 50

    def side_x(y, z):
        # the body's outer x at (y, z) on the left side (from the section list)
        best = None
        for (yy, pts, g) in secs:
            if best is None or abs(yy - y) < abs(best[0] - y): best = (yy, pts)
        pts = best[1]; x = 0
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            if min(z0, z1) <= z <= max(z0, z1) and abs(z1 - z0) > 1e-6:
                x = max(x, x0 + (x1 - x0) * (z - z0) / (z1 - z0))
        return x

    # ------------------------------------------------------------------ lamps, grille, bumpers, mirrors, plates
    zlamp = (nose_top + ZC) / 2 + 0.1 if not van else 0.85
    hlw = 0.32 if not boxy else 0.26
    bmh = bmesh.new()
    zlamp = lerp_pts(top_pts, YN + 0.02) - (0.11 if not van else 0.16)
    for sx in (1, -1):
        xx = sx * (halfw(YN, HW) - hlw / 2 - 0.03)
        hh = 0.09 if not C.get('aggressive') else 0.06
        if C.get('fastback'): hh = 0.045
        bm_box((hlw, 0.05, hh), (xx, YN - 0.012, zlamp), bmh, 0)
        # the DRL light-strip under the lamp
        bm_box((hlw * 0.9, 0.03, 0.014), (xx, YN - 0.012, zlamp - hh / 2 - 0.025), bmh, 0)
    obj('lamps_Headlight', bmh, [MH])
    bmt = bmesh.new()
    zt_ = lerp_pts(top_pts, YT) - (0.10 if not van else 1.1)
    for sx in (1, -1):
        xx = sx * (halfw(YT, HW) - 0.2)
        if van: pass   # (a van's tail clusters are built with its rear, below)
        else: bm_box((0.36, 0.05, 0.08), (xx, YT + 0.012, zt_), bmt, 0)
    if (C.get('fastback') or C.get('chrome_belt')) and not C.get('coupe'):
        bm_box((halfw(YT, HW) * 1.6, 0.04, 0.025), (0, YT + 0.012, zt_ + 0.03), bmt, 0)   # a full-width light bar
    obj('lamps_Tail_light', bmt, [MTL])
    # grille and bumpers (Trim), plates
    bmg = bmesh.new()
    gw = 0.62 if not boxy else 0.85
    if not C.get('fastback'):
        bm_box((gw, 0.04, 0.16 if not C.get('aggressive') else 0.20), (0, YN - 0.008, zlamp - 0.06 if not van else 0.78), bmg, 0)
    else:
        bm_box((0.9, 0.04, 0.05), (0, YN + 0.04, 0.42), bmg, 0)   # an EV: a closed nose, a low intake
    if C.get('chrome_bumpers'):
        # (a late-70s coupe: full-width chrome blade bumpers front and back, an egg-crate chrome grille. Round 2 (30 Nov
        # check): the front blade hung below the nose, clear of the body, and the mirror chrome read as a bright orange slab
        # in the rain drive (the sky's warm horizon in a mirror finish). Each blade now sits right under its lamps, sunk
        # 6 cm into the body, and the finish is a satin chrome, less a mirror)
        MCS = material('Chrome_satin', (0.66, 0.67, 0.70), 0.7, 0.3)
        bmc = bmesh.new()
        zfb = zlamp - 0.205
        bm_box((W * 0.98, 0.17, 0.15), (0, YN + 0.03, zfb), bmc, 0)
        bm_box((W * 0.98, 0.17, 0.15), (0, YT - 0.03, max(ZC + 0.30, tail_top - 0.42)), bmc, 0)
        bm_box((gw + 0.10, 0.03, 0.22), (0, YN - 0.030, zlamp - 0.02), bmc, 0)
        cb = obj('bumpers_Chrome', bmc, [MCS])
        if lod == 0: bevel(cb, 0.02, 2)
    bm_box((W * 0.86, 0.10, 0.10), (0, YN + 0.02, ZC + 0.12), bmg, 0)          # front bumper lip
    if not van: bm_box((W * 0.86, 0.10, 0.12), (0, YT - 0.02, ZC + 0.14), bmg, 0)          # rear bumper
    # mirrors
    if lod < 2:
        for sx in (1, -1):
            x0 = sx * (side_x(cowl + 0.12, belt + 0.06) + 0.10)
            bm_box((0.16, 0.08, 0.10), (x0, cowl + 0.16, belt + 0.10), bmg, 0)
    trim = obj('trim_Trim', bmg, [MT]);
    if lod == 0: bevel(trim, 0.012, 2)
    if lod < 2:
        MPL = material('Plate', (0.92, 0.92, 0.9), 0.0, 0.4)
        bmp = bmesh.new()
        bm_box((0.52, 0.012, 0.11), (0, YN - 0.035, ZC + 0.24), bmp, 0)
        zpl, ypl = (0.355, YT + 0.135) if van else (ZC + 0.32, YT + 0.035)
        bm_box((0.52, 0.012, 0.11), (0, ypl, zpl), bmp, 0)
        obj('plates_Plate', bmp, [MPL])
        if lod == 0 and C.get('plate'):
            text_geom('plate_text', C['plate'], 0.055, (0, ypl + 0.007, zpl), 'back', material('Plate_ink', (0.05, 0.08, 0.25), 0, 0.5))
            text_geom('plate_text_f', C['plate'], 0.055, (0, YN - 0.042, ZC + 0.24), 'front', material('Plate_ink'))
    # door handles (Trim or Chrome), the chrome belt
    if lod == 0 and door_cuts:
        bmh2 = bmesh.new()
        for sx in (1, -1):
            for dy in (door_cuts[0] + 0.62, door_cuts[1] + 0.5 if len(door_cuts) > 1 and not C.get('coupe') else None):
                if dy is None or (van and dy > C['rf'] + 0.7): continue
                x0 = side_x(dy, belt - 0.08)
                bm_box((0.02, 0.16, 0.025), (sx * (x0 + 0.008), dy, belt - 0.09), bmh2, 0)
            if C.get('chrome_belt'):
                for k in range(len(ys) - 1):
                    yy = ys[k]
                    if cowl + 0.1 < yy < dk - 0.1:
                        bm_box((0.012, ys[k + 1] - yy + 0.002, 0.012), (sx * (side_x(yy, belt) + 0.002), (yy + ys[k + 1]) / 2, belt + 0.005), bmh2, 0)
        obj('handles_Chrome', bmh2, [MCH])

    # ------------------------------------------------------------------ a panel van's rear (s2 round 2, places: in 14 the
    # van's back was a flat white slab with two orange quads, the brightest thing in the frame): barn doors standing a
    # few mm proud of the body on a dark shut line (the centre seam and the door outline read as gaps), the rear glass in
    # rubber surrounds, hinges, the grab handle and lock, a swage line, a step bumper with its anti-slip ribs, tail-light
    # clusters on the corner posts (red, amber, the clear reverse lens) and a high brake light
    if van and lod < 2:
        rx = halfw(YT, HW) - 0.02           # the rear face's half width
        z0d, z1d, xd = 0.47, 2.09, rx - 0.15 # the doors' bottom, top and outer edge
        MAM = material('Indicator', (0.55, 0.22, 0.02), 0.1, 0.18)
        bmr = bmesh.new(); bmrt = bmesh.new(); bmrg = bmesh.new(); bmrc = bmesh.new(); bmrl = bmesh.new(); bmra = bmesh.new()
        # (the shut line: a dark backing a little larger than the two leaves, so 9 mm of it shows round them and at the seam)
        bm_box((2 * xd + 0.018, 0.004, z1d - z0d + 0.018), (0, YT + 0.002, (z0d + z1d) / 2), bmrt, 0)
        for sx in (1, -1):
            # the leaf, 8 mm proud, and its swage line at the belt
            bm_box((xd - 0.0045, 0.008, z1d - z0d), (sx * (xd + 0.0045) / 2, YT + 0.008, (z0d + z1d) / 2), bmr, 0)
            bm_box((xd - 0.05, 0.004, 0.022), (sx * (xd + 0.0045) / 2, YT + 0.014, 1.16), bmr, 0)
            # its window: a rubber surround and the glass over it (the dark rubber shows through the tint)
            wx = sx * (xd / 2 + 0.01)
            bm_box((xd - 0.15, 0.006, 0.50), (wx, YT + 0.0145, 1.70), bmrt, 0)
            bm_box((xd - 0.19, 0.004, 0.46), (wx, YT + 0.0185, 1.70), bmrg, 0)
            # the tail cluster on the corner post: a black housing, red over amber over the clear reverse lens, a reflector
            cx = sx * (rx - 0.07)
            bm_box((0.115, 0.035, 0.80), (cx, YT + 0.006, 0.95), bmrt, 0)
            bm_box((0.095, 0.012, 0.34), (cx, YT + 0.026, 1.15), bmrl, 0)
            bm_box((0.095, 0.012, 0.15), (cx, YT + 0.026, 0.88), bmra, 0)
            bm_box((0.095, 0.012, 0.14), (cx, YT + 0.026, 0.72), bmrc, 0)
            bm_box((0.08, 0.012, 0.05), (cx, YT + 0.026, 0.595), bmrl, 0)
            if lod == 0:
                # three hinges on each outer edge
                for hz in (0.70, 1.30, 1.92):
                    bm_box((0.06, 0.03, 0.075), (sx * (xd - 0.01), YT + 0.02, hz), bmrt, 0)
                    bm_cyl(0.011, 0.09, (sx * (xd + 0.012), YT + 0.03, hz), 'z', 8, bmrc, 0)
        if lod == 0:
            # the grab handle on the right leaf (seen from behind: -x), the lock, and the left leaf's flush pull
            bm_box((0.035, 0.03, 0.17), (-0.075, YT + 0.026, 1.02), bmrt, 0)
            bm_box((0.05, 0.006, 0.22), (-0.075, YT + 0.0135, 1.02), bmrt, 0)
            bm_cyl(0.011, 0.012, (-0.075, YT + 0.019, 1.16), 'y', 10, bmrc, 0)
            bm_box((0.11, 0.008, 0.03), (0.08, YT + 0.0155, 1.04), bmrt, 0)
            # the high brake light over the doors
            bm_box((0.30, 0.03, 0.05), (0, YT + 0.006, 2.155), bmrt, 0)
            bm_box((0.27, 0.012, 0.03), (0, YT + 0.022, 2.155), bmrl, 0)
        # the step bumper: a deep black bumper the width of the body, its top a step with anti-slip ribs, the plate on it
        bm_box((2 * rx + 0.04, 0.17, 0.17), (0, YT + 0.045, 0.355), bmrt, 0)
        bm_box((0.70, 0.21, 0.035), (0, YT + 0.065, 0.455), bmrt, 0)
        if lod == 0:
            for k in range(6): bm_box((0.66, 0.012, 0.008), (0, YT - 0.02 + k * 0.03, 0.476), bmrc, 0)
        obj('rear_Paint', bmr, [MP]); obj('rear_Trim', bmrt, [MT]); obj('rear_Glass', bmrg, [MG])
        obj('rear_Chrome', bmrc, [MCH]); obj('rear_Tail_light', bmrl, [MTL]); obj('rear_Indicator', bmra, [MAM])

    # ------------------------------------------------------------------ wheels: one mesh each, tyre + rim by vertex colour
    for (nm, yy, sx) in (('wheel_FL', AXF, 1), ('wheel_FR', AXF, -1), ('wheel_BL', AXR, 1), ('wheel_BR', AXR, -1)):
        bmw = bmesh.new()
        seg = 28 if lod == 0 else (16 if lod == 1 else 8)
        # tyre: a lathe of the section round x
        prof = [(TR * 0.70, -TW / 2), (TR * 0.93, -TW / 2), (TR, -TW / 2 + 0.03), (TR, TW / 2 - 0.03), (TR * 0.93, TW / 2), (TR * 0.70, TW / 2)]
        if lod == 2: prof = [(TR * 0.7, -TW / 2), (TR, -TW / 2), (TR, TW / 2), (TR * 0.7, TW / 2)]
        ringsw = []
        for k in range(seg):
            a = 2 * PI * k / seg
            ringsw.append([bmw.verts.new((xo, math.cos(a) * r, math.sin(a) * r)) for (r, xo) in prof])
        for k in range(seg):
            r0, r1 = ringsw[k], ringsw[(k + 1) % seg]
            for j in range(len(prof) - 1): bmw.faces.new((r0[j], r1[j], r1[j + 1], r0[j + 1]))
        tyre_faces = list(bmw.faces)
        # rim: an outer disc face with spokes (as a dished disc and raised spokes)
        RIMR = TR * 0.70
        if lod < 2:
            style = C.get('wheel_style', 'multi')
            # (a wire wheel's barrel set back inside the tyre, so the spokes stand in front of it)
            rr_ = bm_cyl(RIMR, TW * 0.8, (-0.03 if style == 'wire' else 0, 0, 0), 'x', seg, bmw, 0)
            nsp = {'multi': 10, 'aero': 5, 'steel': 0, 'wire': 0}.get(style, 6)
            if lod == 0 and style == 'wire':
                # (wire wheels: 40 thin spokes laced from the hub to the rim's lip, alternately dished in and out, and a
                # two-eared knock-off cap: chrome all of it, by the car's rim colour)
                for k in range(40):
                    a = 2 * PI * k / 40; lean = 0.035 if k % 2 else -0.02
                    bm_spoke = bmesh.new()
                    for v in bmesh.ops.create_cube(bm_spoke, size=1.0)['verts']:
                        v.co = Vector((v.co.x * 0.012, v.co.y * 0.012, v.co.z * RIMR * 0.80))
                        v.co = Matrix.Rotation(0.32 if k % 4 < 2 else -0.32, 3, 'X') @ v.co
                        v.co = Matrix.Rotation(a, 3, 'X') @ (v.co + Vector((0, 0, RIMR * 0.50))) + Vector((TW * 0.46 + lean, 0, 0))
                    me_tmp = bpy.data.meshes.new('t'); bm_spoke.to_mesh(me_tmp); bm_spoke.free()
                    bmw.from_mesh(me_tmp); bpy.data.meshes.remove(me_tmp)
                bm_cyl(RIMR * 1.0, TW * 0.12, (TW * 0.50, 0, 0), 'x', seg, bmw, 0, r2=RIMR * 0.92)   # the rim's lip
                bm_cyl(0.075, 0.07, (TW * 0.5 + 0.03, 0, 0), 'x', 12, bmw, 0, r2=0.05)                # the hub
                bm_box((0.02, 0.20, 0.035), (TW * 0.5 + 0.07, 0, 0), bmw, 0)                         # the knock-off's ears
            if lod == 0:
                for k in range(nsp):
                    a = 2 * PI * k / nsp
                    bm_spoke = bmesh.new()
                    for v in bmesh.ops.create_cube(bm_spoke, size=1.0)['verts']:
                        v.co = Vector((v.co.x * 0.03, v.co.y * (0.05 if style != 'aero' else 0.11), v.co.z * RIMR * 0.92))
                        v.co = Matrix.Rotation(a, 3, 'X') @ (v.co + Vector((0, 0, RIMR * 0.46))) + Vector((TW * 0.4 + 0.01, 0, 0))
                    me_tmp = bpy.data.meshes.new('t'); bm_spoke.to_mesh(me_tmp); bm_spoke.free()
                    bmw.from_mesh(me_tmp); bpy.data.meshes.remove(me_tmp)
                if style == 'steel':
                    bm_cyl(RIMR * 0.55, 0.02, (TW * 0.4 + 0.012, 0, 0), 'x', seg, bmw, 0)   # a plain hubcap
                bm_cyl(0.06, 0.04, (TW * 0.4 + 0.02, 0, 0), 'x', 12, bmw, 0)
        # colours: tyre near black, rim the car's rim colour
        col = bmw.loops.layers.color.new('Color')
        rimc = (*C['rim'], 1.0)
        for f in bmw.faces:
            c = (0.025, 0.025, 0.027, 1.0) if f in tyre_faces else rimc
            for l in f.loops: l[col] = c
        if sx < 0:
            for v in bmw.verts: v.co.x = -v.co.x
            bmesh.ops.reverse_faces(bmw, faces=bmw.faces)
        for v in bmw.verts: v.co += Vector((sx * (TRACK / 2), yy, TR))
        bmesh.ops.recalc_face_normals(bmw, faces=bmw.faces)
        w = obj(nm, bmw, [MW], smooth=35)
        # the wheel's pivot at its centre (spins about its own x)
        me = w.data
        for v in me.vertices: v.co -= Vector((sx * (TRACK / 2), yy, TR))
        w.location = (sx * (TRACK / 2), yy, TR)

    # ------------------------------------------------------------------ the cabin (LOD0 only): floor, dash, seats, wheel, screen
    if lod == 0 and C.get('cabin'):
        MLE = material('Leather', (0.045, 0.04, 0.038) if car_id != 'price-saloon' else (0.30, 0.20, 0.13), 0.0, 0.55, double=True)
        if car_id == 'driftline-robotaxi': MLE = material('Leather', (0.55, 0.56, 0.57), 0.0, 0.6, double=True)
        MCA = material('Carpet', (0.03, 0.03, 0.03), 0.0, 0.95)
        MHL = material('Headliner', (0.16, 0.16, 0.16) if car_id != 'driftline-robotaxi' else (0.75, 0.75, 0.74), 0.0, 0.9, double=True)
        MSC = material('Screen', (0.02, 0.03, 0.05), 0.0, 0.2, emit=(0.15, 0.35, 0.55), strength=1.5)
        zf = ZC + 0.18
        xin = min(side_x(yy, belt - 0.1) for yy in [cowl + 0.1 + k * 0.1 for k in range(int(((dk if not van else C['rf'] + 0.6) - cowl - 0.2) / 0.1))]) - 0.06
        bmc = bmesh.new()
        bm_box((xin * 2, (rr if not van else C['rf'] + 0.65) - cowl + 0.2, 0.04), (0, ((rr if not van else C['rf'] + 0.65) + cowl) / 2, zf), bmc, 0)
        obj('floor_Carpet', bmc, [MCA])
        # door cards (inside the sides, belt down) and the headliner (under the roof)
        bmi = bmesh.new()
        y0c, y1c = cowl + 0.05, (dk - 0.05 if not van else C['rf'] + 0.62)
        for sx in (1, -1):
            bm_box((0.04, y1c - y0c, belt - zf - 0.02), (sx * (xin + 0.01), (y0c + y1c) / 2, (belt + zf) / 2), bmi, 0)
        # dash: a deep slab under the windscreen's base, the console between the front seats
        bm_box((xin * 2, 0.42, 0.20), (0, cowl + 0.24, belt - 0.13), bmi, 0)
        bm_box((0.22, 0.75, 0.16), (0, cowl + 0.65, zf + 0.12), bmi, 0)
        dash = obj('cabin_Interior', bmi, [MI]); bevel(dash, 0.02, 2)
        bmh_ = bmesh.new()
        zr = lerp_pts(top_pts, (rf + rr) / 2) - 0.05
        hwl = side_x((rf + rr) / 2, zr - 0.03) - 0.05
        yh0, yh1 = (rf - 0.05, rr + 0.05) if not van else (rf, C['rf'] + 0.62)
        bm_box((hwl * 2, yh1 - yh0, 0.02), (0, (yh0 + yh1) / 2, zr), bmh_, 0)
        obj('headliner_Headliner', bmh_, [MHL])
        # seats
        yseat_f = cowl + 0.95 if not van else cowl + 0.85
        seats = [('driver', xin * 0.48, yseat_f), ('passenger', -xin * 0.48, yseat_f)]
        if not van: seats.append(('rear', 0.0, yseat_f + 0.92))
        bms = bmesh.new()
        for (nm, x, y) in seats:
            wide = 1.25 if nm == 'rear' else 0.52
            # (a coupe's low roof: its rear bench back cut down, so it doesn't fill the rear glass from the chase camera)
            bh = 0.40 if (nm == 'rear' and C.get('coupe')) else 0.62
            bm_box((wide, 0.52, 0.14), (x, y, zf + 0.28), bms, 0)                    # cushion
            bm_box((wide, 0.12, bh), (x, y + 0.30, zf + 0.31 + bh / 2), bms, 0)      # back (tilted below)
            if nm != 'rear': bm_box((0.26, 0.09, 0.2), (x, y + 0.33, zf + 1.02), bms, 0)   # headrest
            e = bpy.data.objects.new(f'seat_{nm}', None); e.location = (x, y + 0.05, zf + 0.36); sc.collection.objects.link(e)
        seat = obj('seats_Leather', bms, [MLE]); bevel(seat, 0.035, 3)
        # steering wheel (driver: +x, the left side): a rim (a torus in the x-z plane), three spokes, a hub, its column
        tor = bmesh.new()
        R0, r0, NS, NR = 0.185, 0.017, 32, 8
        rings_ = []
        for k in range(NS):
            a_ = 2 * PI * k / NS; cx_, cz_ = math.cos(a_), math.sin(a_)
            ring_ = []
            for j in range(NR):
                b_ = 2 * PI * j / NR
                rr_ = R0 + r0 * math.cos(b_)
                ring_.append(tor.verts.new((cx_ * rr_, r0 * math.sin(b_), cz_ * rr_)))
            rings_.append(ring_)
        for k in range(NS):
            r1_, r2_ = rings_[k], rings_[(k + 1) % NS]
            for j in range(NR): tor.faces.new((r1_[j], r2_[j], r2_[(j + 1) % NR], r1_[(j + 1) % NR]))
        bm_box((0.34, 0.025, 0.035), (0, 0, -0.01), tor, 0)          # the horizontal spokes
        bm_box((0.035, 0.025, 0.17), (0, 0, -0.095), tor, 0)          # the lower spoke
        bm_cyl(0.055, 0.05, (0, 0.02, 0), 'y', 16, tor, 0)            # the hub
        bm_cyl(0.03, 0.32, (0, 0.18, 0), 'y', 10, tor, 0)             # the column, into the dash
        ang = math.radians(-24)
        for v in tor.verts: v.co = Matrix.Rotation(ang, 3, 'X') @ v.co + Vector((xin * 0.48, cowl + 0.56, belt - 0.02))
        bmesh.ops.recalc_face_normals(tor, faces=tor.faces)
        # the dash's face: four vents and, in a police car, the radio stack and a laptop on a pole by the console
        for vx in (xin * 0.80, xin * 0.18, -xin * 0.18, -xin * 0.80):
            bm_box((0.11, 0.02, 0.045), (vx, cowl + 0.45, belt - 0.07), tor, 0)
        if C.get('beacons'):
            bm_box((0.2, 0.12, 0.1), (0, cowl + 0.55, zf + 0.30), tor, 0)                # the radio stack
            bm_cyl(0.015, 0.36, (0.04, cowl + 0.78, zf + 0.42), 'z', 8, tor, 0)          # the laptop's pole
            lap = bmesh.new(); bm_box((0.34, 0.24, 0.02), (0, 0, 0), lap, 0)
            for v in lap.verts: v.co = Matrix.Rotation(math.radians(-55), 3, 'X') @ v.co + Vector((0.10, cowl + 0.74, zf + 0.66))
            me_tmp = bpy.data.meshes.new('t'); lap.to_mesh(me_tmp); lap.free(); tor.from_mesh(me_tmp); bpy.data.meshes.remove(me_tmp)
        obj('steering_Trim', tor, [MT])
        # the dash screen
        bmscr = bmesh.new(); bm_box((0.30, 0.015, 0.13), (0.0, cowl + 0.46, belt - 0.02), bmscr, 0)
        bm_box((0.26, 0.012, 0.10), (xin * 0.48, cowl + 0.42, belt - 0.01), bmscr, 0)     # the driver's cluster behind the wheel
        if C.get('beacons'):
            lsc = bmesh.new(); bm_box((0.31, 0.012, 0.2), (0, -0.007, 0.0), lsc, 0)       # the laptop's screen, facing the driver
            for v in lsc.verts: v.co = Matrix.Rotation(math.radians(-55), 3, 'X') @ Matrix.Rotation(math.radians(90), 3, 'X') @ v.co + Vector((0.10, cowl + 0.74, zf + 0.66))
            me_tmp = bpy.data.meshes.new('t'); lsc.to_mesh(me_tmp); lsc.free(); bmscr.from_mesh(me_tmp); bpy.data.meshes.remove(me_tmp)
        if car_id == 'driftline-robotaxi':
            for x in (xin * 0.48, -xin * 0.48):   # the passengers' screens on the front seat backs
                bm_box((0.24, 0.012, 0.15), (x, yseat_f + 0.37, zf + 0.78), bmscr, 0)
        obj('Screen', bmscr, [MSC])

    # ------------------------------------------------------------------ the police kit
    beac = C.get('beacons')
    # (dark lenses when off: the colour is in the emission, which the game strobes)
    MBR = material('Beacon_red', (0.10, 0.012, 0.012), 0.0, 0.15, emit=(1.0, 0.02, 0.02), strength=6.0)
    MBB = material('Beacon_blue', (0.012, 0.02, 0.10), 0.0, 0.15, emit=(0.05, 0.25, 1.0), strength=6.0)
    if beac and lod < 2:
        br, bb = bmesh.new(), bmesh.new()
        if beac in ('hidden', 'grille'):
            # hidden: a pair in the grille, a visor bar inside the top of the windscreen, a pair on the rear shelf
            for sx, b_ in ((1, br), (-1, bb)):
                bm_box((0.11, 0.02, 0.035), (sx * 0.17, YN - 0.03, zlamp - 0.05), b_, 0)
            if beac == 'hidden':
                zv = lerp_pts(top_pts, rf - 0.12) - 0.05
                for sx, b_ in ((1, br), (-1, bb)):
                    bm_box((0.24, 0.025, 0.025), (sx * 0.17, rf - 0.12, zv), b_, 0)
                    bm_box((0.26, 0.03, 0.03), (sx * 0.24, dk - 0.18, deck + 0.04), b_, 0)
        elif beac == 'roofbar':
            zr = roof + 0.012
            yb = (rf + rr) / 2 - 0.25
            base = bmesh.new(); bm_box((1.24, 0.30, 0.025), (0, yb, zr + 0.012), base, 0)
            for k in range(4):
                bm_box((0.06, 0.06, 0.05), (0.5 - k * 0.333, yb, zr - 0.012), base, 0)
            obj('lightbar_Trim', base, [MT])
            for k in range(6):
                x = 0.52 - k * 0.208
                b_ = br if x > 0 else bb
                bm_box((0.19, 0.26, 0.07), (x, yb, zr + 0.06), b_, 0)
            # a white take-down light in the middle and the wig-wags in the grille
            for sx, b_ in ((1, br), (-1, bb)):
                bm_box((0.10, 0.02, 0.03), (sx * 0.16, YN - 0.03, zlamp - 0.05), b_, 0)
        ob = obj('beacon_red', br, [MBR]); ob2 = obj('beacon_blue', bb, [MBB])
        if beac == 'roofbar' and lod == 0:
            for o_ in (ob, ob2): bevel(o_, 0.01, 1)
    if C.get('pushbar') and lod < 2:
        bmpb = bmesh.new()
        for sx in (1, -1):
            bm_box((0.05, 0.06, 0.42), (sx * 0.38, YN - 0.10, ZC + 0.42), bmpb, 0)
            bm_box((0.05, 0.16, 0.05), (sx * 0.38, YN - 0.03, ZC + 0.25), bmpb, 0)
        bm_box((0.86, 0.06, 0.05), (0, YN - 0.10, ZC + 0.62), bmpb, 0)
        bm_box((0.86, 0.06, 0.05), (0, YN - 0.10, ZC + 0.30), bmpb, 0)
        pb = obj('pushbar_Trim', bmpb, [MT])
        if lod == 0: bevel(pb, 0.01, 2)
    if C.get('spotlight') and lod == 0:
        bmsp = bmesh.new()
        x0 = side_x(cowl + 0.1, belt + 0.1) + 0.05
        bm_cyl(0.065, 0.13, (x0, cowl + 0.05, belt + 0.12), 'y', 16, bmsp, 0, r2=0.075)
        bm_cyl(0.012, 0.12, (x0 - 0.04, cowl + 0.1, belt + 0.05), 'x', 8, bmsp, 0)
        obj('spotlight_Chrome', bmsp, [MCH])

    # ------------------------------------------------------------------ the livery (geometry painted on the doors)
    if C.get('livery') == 'patrol' and lod < 2:
        MLW = material('Livery_white', (0.92, 0.93, 0.94), 0.0, 0.4)
        MLG = material('Livery_gold', (0.72, 0.56, 0.22), 0.6, 0.3)
        mid_y = (door_cuts[0] + door_cuts[-1]) / 2 if door_cuts else 0
        if lod == 0:
            for sx in (1, -1):
                text_geom(f'livery_word_{"L" if sx > 0 else "R"}', 'PATROL', 0.15, (sx * (side_x(mid_y + 0.25, belt - 0.24) + 0.004), mid_y + 0.25, belt - 0.24), 'left' if sx > 0 else 'right', MLW)
                text_geom(f'livery_unit_{"L" if sx > 0 else "R"}', C.get('unit', '00'), 0.10, (sx * (side_x(YT - 0.55, belt - 0.12) + 0.004), YT - 0.55, belt - 0.12), 'left' if sx > 0 else 'right', MATS['Livery_white'])
                crest(sx, door_cuts[0] + 0.30, belt - 0.22, side_x(door_cuts[0] + 0.30, belt - 0.22), MLG)
            # the unit number on the roof, for the helicopter
            text_geom('livery_roof', C.get('unit', '00'), 0.32, (0, rr - 0.25, roof + 0.016), 'up', MATS['Livery_white'] if False else material('Livery_navy', (0.02, 0.035, 0.085), 0, 0.4))
            # a silver stripe along the waist
        bmst = bmesh.new()
        for sx in (1, -1):
            for k in range(len(ys) - 1):
                yy = ys[k]
                if YN + 0.3 < yy < YT - 0.25:
                    bm_box((0.006, ys[k + 1] - yy + 0.001, 0.035), (sx * (side_x(yy, belt - 0.03) + 0.002), (yy + ys[k + 1]) / 2, belt - 0.03), bmst, 0)
        obj('livery_stripe', bmst, [material('Livery_silver', (0.6, 0.62, 0.65), 0.8, 0.25)])
    if C.get('livery') == 'driftline' and lod < 2:
        MTE = material('Livery_teal', (0.0, 0.42, 0.42), 0.1, 0.35)
        if lod == 0:
            for sx in (1, -1):
                yw = (door_cuts[0] + door_cuts[1]) / 2 + 0.05
                text_geom(f'livery_word_{"L" if sx > 0 else "R"}', 'Driftline', 0.12, (sx * (side_x(yw, belt - 0.2) + 0.004), yw, belt - 0.2), 'left' if sx > 0 else 'right', MTE)
                wave(sx, yw - 0.55, belt - 0.2, side_x(yw - 0.55, belt - 0.2), MTE)
        # the teal sill line
        bmst = bmesh.new()
        for sx in (1, -1):
            for k in range(len(ys) - 1):
                yy = ys[k]
                if AXF + RA + 0.05 < yy < AXR - RA - 0.05:
                    bm_box((0.006, ys[k + 1] - yy + 0.001, 0.03), (sx * (side_x(yy, ZC + 0.3) + 0.003), (yy + ys[k + 1]) / 2, ZC + 0.3), bmst, 0)
        obj('livery_sill', bmst, [MTE])

    # ------------------------------------------------------------------ the robotaxi's sensors
    if C.get('sensors'):
        MSW = material('Sensor_white', (0.88, 0.89, 0.9), 0.1, 0.3)
        MSD = material('Sensor_glass', (0.01, 0.012, 0.015), 0.3, 0.08)
        ydome = rf + 0.25
        zr = lerp_pts(top_pts, ydome)
        seg = 32 if lod == 0 else 12
        bmd = bmesh.new()
        bm_box((1.05, 0.12, 0.05), (0, ydome, zr + 0.02), bmd, 0)                         # the roof rack's crossbar
        bm_cyl(0.22, 0.20, (0, ydome, zr + 0.14), 'z', seg, bmd, 0, r2=0.21)             # the dome's body
        dome = obj('sensor_dome_Sensor_white', bmd, [MSW])
        bmd2 = bmesh.new(); bm_cyl(0.215, 0.07, (0, ydome, zr + 0.17), 'z', seg, bmd2, 0)  # its dark window band
        obj('sensor_band_Sensor_glass', bmd2, [MSD])
        # the spinning lidar: a puck with a dark window and a bright marker so its spin reads
        bml = bmesh.new()
        bm_cyl(0.13, 0.12, (0, 0, 0.06), 'z', seg, bml, 0, r2=0.115)
        bm_box((0.05, 0.02, 0.07), (0, -0.125, 0.06), bml, 1)
        lid = obj('lidar_spin', bml, [MSD, material('Lidar_mark', (0.1, 0.8, 0.8), 0.0, 0.2, emit=(0.1, 0.9, 1.0), strength=3.0)])
        lid.location = (0, ydome, zr + 0.24)
        # cameras: pods on the front fenders and the rear quarters, a bumper radar
        if lod < 2:
            bmc = bmesh.new()
            for sx in (1, -1):
                for (yy, zz) in ((AXF + 0.55, belt + 0.02), (AXR + 0.25, belt + 0.06)):
                    x0 = side_x(yy, zz - 0.04) + 0.03
                    bm_box((0.07, 0.10, 0.08), (sx * x0, yy, zz), bmc, 0)
            bm_box((0.18, 0.03, 0.06), (0, YN - 0.01, ZC + 0.36), bmc, 0)
            pods = obj('cameras_Sensor_white', bmc, [MSW])
            if lod == 0: bevel(pods, 0.015, 2)
            bmcl = bmesh.new()
            for sx in (1, -1):
                for (yy, zz) in ((AXF + 0.55, belt + 0.02), (AXR + 0.25, belt + 0.06)):
                    x0 = side_x(yy, zz - 0.04) + 0.03
                    bm_box((0.072, 0.03, 0.05), (sx * x0, yy - 0.04 * (1 if yy < 0 else -1), zz), bmcl, 0)
            obj('camera_lenses_Sensor_glass', bmcl, [MSD])
    return C

def text_geom(name, s, size, at, facing, mat):
    # livery words as thin geometry (Blender's built-in font), standing on the body's side, the back, or the roof
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = 0.0012; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.resolution_u = 3
    try: cu.font = bpy.data.fonts.load('<builtin>')
    except Exception: pass
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    # turn the text: it is made in x-y, facing +z
    if facing == 'left': o.rotation_euler = (PI / 2, 0, PI / 2)       # reads along -y on the +x side (the nose to the reader's left)... see below
    elif facing == 'right': o.rotation_euler = (PI / 2, 0, -PI / 2)
    elif facing == 'back': o.rotation_euler = (PI / 2, 0, PI)
    elif facing == 'front': o.rotation_euler = (PI / 2, 0, 0)
    elif facing == 'up': o.rotation_euler = (0, 0, PI)
    o.location = at
    bpy.context.view_layer.update()
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active; o.name = name
    o.data.materials.clear(); o.data.materials.append(mat)
    PARTS.append(o); return o

def crest(sx, y, z, x, mat):
    # the invented department's crest: a shield with two towers and a span between them (no real badge or star)
    bm = bmesh.new()
    pts = [(-0.10, 0.11), (0.10, 0.11), (0.10, -0.02), (0.0, -0.12), (-0.10, -0.02)]
    vs = [bm.verts.new((0, py, pz)) for (py, pz) in pts]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]);
    for v in [e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.x += 0.003
    inner = bmesh.new()
    for (py, h) in ((-0.045, 0.15), (0.045, 0.15)):
        bm_box((0.004, 0.018, h), (0.0045, py, -0.005), inner, 0)
    bm_box((0.004, 0.12, 0.012), (0.0045, 0.0, 0.035), inner, 0)
    me_tmp = bpy.data.meshes.new('t'); inner.to_mesh(me_tmp); inner.free(); bm.from_mesh(me_tmp); bpy.data.meshes.remove(me_tmp)
    for v in bm.verts: v.co = Vector((sx * (x + 0.002 + v.co.x), y + v.co.y * (-1 if sx > 0 else -1), z + v.co.z))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj(f'livery_crest_{"L" if sx > 0 else "R"}', bm, [mat])

def wave(sx, y, z, x, mat):
    # the Driftline mark: a wave of small boxes in a sine
    bm = bmesh.new()
    for k in range(14):
        t = k / 13
        bm_box((0.004, 0.03, 0.022), (sx * (x + 0.004), y + (t - 0.5) * 0.36, z + math.sin(t * 2 * PI) * 0.04), bm, 0)
    obj(f'livery_mark_{"L" if sx > 0 else "R"}', bm, [mat])

# ------------------------------------------------------------------------------------------------ export
def merge_by_material(keep_names):
    # one mesh per material for everything the engine never moves apart (draw calls); the named movers kept alone
    from collections import defaultdict
    groups = defaultdict(list)
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH': continue
        if any(o.name.startswith(k) for k in keep_names): continue
        if len(o.data.materials) != 1: continue
        groups[o.data.materials[0].name].append(o)
    for mname, objs in groups.items():
        if len(objs) < 2:
            if objs: objs[0].name = f'part_{mname}' if objs[0].name != 'body' else objs[0].name
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = f'part_{mname}'; o.data.name = o.name

def finish_and_export(car_id, lod, path):
    keep = ['wheel_', 'beacon_', 'lidar_spin', 'body', 'Screen', 'seat_']
    merge_by_material(keep)
    # then everything the engine never moves apart joins the body: one primitive per material (the draws), the movers alone
    still = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not any(o.name.startswith(k) for k in ('wheel_', 'beacon_', 'lidar_spin'))]
    for o in still:
        if o.get('smooth'):
            pass
    bpy.ops.object.select_all(action='DESELECT')
    body = bpy.context.scene.objects.get('body')
    for o in still:
        o.select_set(True)
        for p in o.data.polygons: p.use_smooth = True
    bpy.context.view_layer.objects.active = body
    if len(still) > 1: bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active; body.name = 'body'; body.data.name = 'body'; body['smooth'] = 40
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            bpy.context.view_layer.objects.active = o
            for x in bpy.context.scene.objects: x.select_set(False)
            o.select_set(True)
            try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(o.get('smooth', 35) or 35), keep_sharp_edges=True)
            except Exception: pass
    tris = 0; per = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); tris += n; per[o.name] = n
    draws = sum(len([m for m in o.data.materials]) for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=True, export_normals=True,
        export_materials='EXPORT', export_extras=False, export_cameras=False, export_lights=False, export_animations=False, export_vertex_color='ACTIVE')
    return {'tris': tris, 'meshes': len(per), 'draws': draws, 'bytes': os.path.getsize(path), 'top': sorted(per.items(), key=lambda kv: -kv[1])[:6]}

if __name__ == '__main__':
    ids = list(CARS) if IDS == ['all'] else IDS
    os.makedirs(OUTDIR, exist_ok=True)
    log = {}
    for cid in ids:
        for lod in (0, 1, 2):
            C = build(cid, lod)
            if lod == 2:
                # the far copy: everything joined into a few meshes, decimated under 1k
                for o in list(bpy.context.scene.objects):
                    if o.type == 'MESH' and o.data.polygons and sum(len(p.vertices) - 2 for p in o.data.polygons) > 300 and not o.name.startswith('wheel_'):
                        md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = 0.35; apply_mods(o)
            suffix = '' if lod == 0 else f'-lod{lod}'
            r = finish_and_export(cid, lod, os.path.join(OUTDIR, f'{cid}{suffix}.glb'))
            log[f'{cid}{suffix}'] = r
            print('VEHICLE', cid + suffix, json.dumps(r))
    with open(os.path.join(OUTDIR, 'build-log.json'), 'a') as f: f.write(json.dumps(log) + '\n')
