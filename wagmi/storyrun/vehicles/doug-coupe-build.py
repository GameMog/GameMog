# Det. Doug's own car (Hotel Week, Mission 10 on): the hero coupe, modelled from nothing in this script (Blender 5.3,
# headless; no downloaded model, scan, texture, HDRI or font beyond Blender's own built-in one).
#   blender -b --factory-startup --python doug-coupe-build.py -- <out-dir> [variants=desk,phone,lod1,lod2]
#           [render=<shots-dir>] [shots=front34,side,rear34,wheel] [samples=128] [res=1920x1080] [prefix=coupe]
# Writes <out-dir>/doug-coupe-<variant>.raw.glb (desk: the LOD0 hero; phone: the phone copy; lod1; lod2), then
# HotelWeek/vehicles/pack-cars.sh packs them (the Character Forge diet: quantized, meshopt-compressed; names, pivots
# and materials kept) to assets/vehicles/hotel-week/doug-coupe[-phone|-lod1|-lod2].glb.
#
# The look (the owner, 30 Nov): a look-alike of the Training Day detective car, the black 1978-80 personal-luxury coupe,
# at the 1979 car's size (2.746 m wheelbase, 5.09 m, 1.82 m wide, 1.37 m stock, here ~5 cm down): the windscreen's foot
# just behind the front arch, an upright chrome egg-crate grille standing proud as a prow, single rectangular lamps in
# deep chrome bezels with clear-over-amber corner lamps wrapping the fenders, a plain stand-up hood ornament, chrome blade
# bumpers with rubber strips and guards, a long formal notch roof (thin B post, an opera window, a sunroof), horizontal
# tail lamps either side of the plate; slammed on chrome 72-spoke reverse wire wheels with thin whitewalls; deep
# gloss-black clearcoat, bright chrome, dark glass.
# No maker's name, badge, crest, emblem or model lettering anywhere; the plate is invented.
#
# Frame and names as hotel-week-build.py (so hotel-cars.js takes it as it takes the others): Blender x across (+x the
# car's left, the driver's side), -y forward (the nose), z up, metres; the axles' middle on x = y = 0, the tyres on z = 0
# (the glTF export turns it to y up, nose +z). Nodes:
#   body                                  every static part, one primitive per material
#   wheel_FL / wheel_FR / wheel_BL / wheel_BR   each pivoted on its hub (spin about x, the front pair steers)
#   seat_driver / seat_passenger / seat_rear    empties at the hip point
# Materials (glTF names): Paint (clearcoat), Chrome, Glass, Trim (vertex-coloured: rubber, black trim, the cabin, the
# plates), Headlight, Tail_light, Tire (vertex-coloured: rubber, whitewall, drums). ~15 draws at LOD0.
import bpy, bmesh, sys, json, math, os, time
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/doug-coupe'
OPT = dict(a.split('=', 1) for a in argv[1:] if '=' in a)
VARIANTS = OPT.get('variants', 'desk,phone,lod1,lod2').split(',')
PI = math.pi
WHITE = (1.0, 1.0, 1.0, 1.0)

# ------------------------------------------------------------------------------------------------ the car's numbers
WB = 2.746; AXF, AXR = -WB / 2, WB / 2        # 108.1 in
TR, TW, TRACK = 0.292, 0.185, 1.49          # tyre radius (13-inch wire wheels, small tyres), width, front track
TRACK_R = 1.46                              # the rear track, a little in: the back tapers (the owner: slim the back)
YN, YT = -2.373, 2.353                      # bumper faces: 4.73 m overall; 1.00 m front overhang, 0.98 m rear (the owner: a much shorter back)
YNb, YTb = -2.285, 2.293                    # the body's own nose and tail faces (the chrome bumpers and the grille stand proud)
HW = 0.905                                  # half width at the body side (1.81 m; 1.82 over the bumper ends)
COWL, RF, RR, DK = -0.86, -0.15, 1.22, 1.57  # windscreen foot, roof front, roof back, back glass foot
YB0, YB1 = 0.45, 0.495                      # the B post (thin, chrome-edged)
QW0 = 0.63                                 # the opera window's front; its back edge slants (QB at the belt, QT up top)
QB, QT = 0.88, 0.82
F0Q, F1Q = 0.22, 0.80                       # the opera window's foot and top, as shares of the sail's height
DOOR0, DOOR1 = -0.825, 0.495                # the door's shut lines
XR = 0.675                                  # the roof's half width at the drip rail
ZM = 0.53                                   # the side's widest line (the side moulding runs on it)
RA, ZA = 0.345, TR + 0.012                  # wheel arch radius and centre height (front)
RA_R, ZA_R = 0.335, TR - 0.004              # the rear arch: lower and tighter (a lowrider sits low at the back)
def arch(ya): return (RA, ZA) if ya < 0 else (RA_R, ZA_R)
XCUT = 0.60                                 # the wheel houses' inner wall
F = 0.25                                    # the cabin floor

VAR = {
  'desk':  dict(lod=0, step=0.05, sub=(2, 3, 3, 4, 6, 3, 6, 3, 10), wseg=40, spokes=72, sps=5, cabin='full', det=2, cut=96, alpha=0.72, shut=True, text=True),
  'phone': dict(lod=0, step=0.16, sub=(1, 1, 1, 1, 2, 1, 3, 1, 4), wseg=14, spokes=24, sps=3, cabin='simple', det=1, cut=28, alpha=0.72, shut=False, text=False),
  'lod1':  dict(lod=1, step=0.24, sub=(1, 1, 1, 1, 2, 1, 1, 1, 2), wseg=12, spokes=0, sps=0, cabin=None, det=0, cut=16, alpha=1.0, shut=False, text=False),
  'lod2':  dict(lod=2, step=1.00, sub=(1, 1, 1, 1, 1, 1, 1, 1, 1), wseg=6, spokes=0, sps=0, cabin=None, det=-1, cut=8, alpha=1.0, shut=False, text=False),
}
Q = None   # the variant being built

# ------------------------------------------------------------------------------------------------ small maths
def clamp(x, a, b): return max(a, min(b, x))
def sstep(t): t = clamp(t, 0.0, 1.0); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def lerp2(a, b, t): return (lerp(a[0], b[0], t), lerp(a[1], b[1], t))

def curve1d(pts, y):
    # a smooth curve (cubic Hermite, finite-difference slopes) through (y, v) points
    if y <= pts[0][0]: return pts[0][1]
    if y >= pts[-1][0]: return pts[-1][1]
    n = len(pts)
    def slope(i):
        if i == 0: return (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0])
        if i == n - 1: return (pts[-1][1] - pts[-2][1]) / (pts[-1][0] - pts[-2][0])
        return (pts[i + 1][1] - pts[i - 1][1]) / (pts[i + 1][0] - pts[i - 1][0])
    for i in range(n - 1):
        y0, v0 = pts[i]; y1, v1 = pts[i + 1]
        if y0 <= y <= y1:
            h = y1 - y0; t = (y - y0) / h
            t2, t3 = t * t, t * t * t
            return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * h * slope(i + 1)
    return pts[-1][1]

# ------------------------------------------------------------------------------------------------ the body's lines
def halfw(y):
    w = HW
    if y < YNb + 0.22: t = (YNb + 0.22 - y) / 0.22; w -= 0.06 * t * t
    # (the back tapers in from the doors: 3 cm narrower at the rear axle, 7.5 cm at the tail, the corners well rounded)
    w -= 0.075 * sstep((y - 0.75) / (YTb - 0.75))
    if y > YTb - 0.30: t = (y - (YTb - 0.30)) / 0.30; w -= 0.10 * t * t
    return w

# the shoulder: the front fenders' peaks high over the lamps, a level waist, the rear quarter's hip over the back wheel
BELT = [(YNb, 0.815), (YNb + 0.20, 0.832), (-1.3, 0.842), (COWL, 0.852), (0.0, 0.857), (0.6, 0.859), (1.1, 0.857),
        (1.6, 0.852), (YTb, 0.842)]   # (level, a hair down at the tail: the deck no higher than the hood)
def belt(y): return curve1d(BELT, y)

def zbot(y):
    z = 0.17
    if y < YNb + 0.36: t = (YNb + 0.36 - y) / 0.36; z += 0.13 * t * t
    if y > YTb - 0.42: t = (y - (YTb - 0.42)) / 0.42; z += 0.15 * t * t
    return z

ROOF = [(RF, 1.292), (0.30, 1.318), (0.85, 1.322), (RR, 1.306)]   # 1.32 m: 53.9 in stock, 2 in down
def roofz(y): return curve1d(ROOF, clamp(y, RF, RR))

def crown(y):
    # the hood's and the deck's crown over their edges (none on the sloped nose)
    return 0.034

def duck(y):
    # the ducktail: the deck's last 10 cm lift into a lip
    return 0.0

def zone(y):
    if y < COWL: return 'hood'
    if y < RF: return 'ws'
    if y < RR: return 'roof'
    if y < DK: return 'bl'
    return 'deck'

def flat_top(y, bl, p6x, cr, inset8=0.07, drop=0.0):
    # the hood or the deck at y: the shut-line gap (P6-P7), its edge (P8), its middle (P9); drop: the hood sits down
    # between the fenders' peaks
    p7 = (p6x - 0.006, bl - 0.007 - drop)
    p8 = (p7[0] - inset8, bl - 0.002 - drop + cr * 0.15)
    p9 = (0.0, bl + cr - drop)
    return p7, p8, p9

def ctrl(y):
    # the half section at y: ten control points (x, z) from the bottom's middle round the left side to the top's middle
    hw, zb, bl = halfw(y), zbot(y), belt(y)
    zm = min(ZM, bl - 0.09)
    P0 = (0.0, zb); P1 = (hw - 0.11, zb); P2 = (hw - 0.032, zb + 0.032)
    P4 = (hw, zm); P3 = (hw - 0.006, min(zb + 0.11, zm - 0.035))
    th = sstep((y - 0.6) / 1.2)   # (more tumblehome over the rear quarters)
    P5 = (hw - 0.009 - 0.010 * th, bl - 0.038); P6 = (hw - 0.040 - 0.022 * th, bl)
    z = zone(y)
    if z == 'hood':
        P7, P8, P9 = flat_top(y, bl, P6[0], crown(y), drop=0.018)
    elif z == 'deck':
        cr = 0.012; d = duck(y)
        a7, a8, a9 = flat_top(y, bl, P6[0], cr)
        # (the back glass's foot is narrower than the deck: P8 eases out over the first 30 cm of the deck)
        k = sstep((y - DK) / 0.30)
        P7 = (a7[0], a7[1] + d * 0.6); P8 = (lerp(0.55, a8[0], k), a8[1] + d); P9 = (0.0, a9[1] + d)
    elif z == 'ws':
        t = (y - COWL) / (RF - COWL)
        hb = belt(COWL); h6 = halfw(COWL) - 0.040
        a7, a8, a9 = flat_top(COWL, hb, h6, crown(COWL), drop=0.018)
        rz = roofz(RF)
        b7, b8, b9 = (XR, rz - 0.036), (XR - 0.062, rz - 0.010), (0.0, rz)
        bulge = 0.016 * math.sin(PI * t)
        P7 = lerp2(a7, b7, t); P8 = lerp2(a8, b8, t); P9 = lerp2(a9, b9, t)
        P8 = (P8[0], P8[1] + bulge * 0.5); P9 = (P9[0], P9[1] + bulge)
    elif z == 'roof':
        rz = roofz(y)
        inset = 0.062 + 0.063 * sstep((y - (RR - 0.30)) / 0.30)
        P7 = (XR - 0.008 * sstep((y - 0.6) / 0.6), rz - 0.036); P8 = (P7[0] - inset, rz - 0.010); P9 = (0.0, rz)
    else:  # 'bl': the back glass, formal and fairly upright
        t = (y - RR) / (DK - RR)
        rz = roofz(RR)
        x7 = XR - 0.008
        a7, a8, a9 = (x7, rz - 0.036), (x7 - 0.125, rz - 0.010), (0.0, rz)
        db = belt(DK); d6 = halfw(DK) - 0.040
        b7, b8, b9 = (d6 - 0.006, db - 0.007), (0.55, db - 0.002 + 0.002), (0.0, db + 0.012)
        tt = sstep(t) * 0.25 + t * 0.75
        P7 = lerp2(a7, b7, tt); P8 = lerp2(a8, b8, t); P9 = lerp2(a9, b9, t)
    P = [P0, P1, P2, P3, P4, P5, P6, P7, P8, P9]
    # the nose's top edge: a roll over into the front face
    if y < YNb + 0.03:
        s = (YNb + 0.03 - y) / 0.03
        P = [P[0], P[1], P[2], P[3], P[4]] + [(p[0], p[1] - 0.012 * s * s) for p in P[5:]]
    # the tail's top edge: a small roll over into the tail face
    if y > YTb - 0.03:
        s = (y - (YTb - 0.03)) / 0.03
        P = [P[0], P[1], P[2], P[3], P[4]] + [(p[0], p[1] - 0.010 * s * s) for p in P[5:]]
    return P

CORNERS = {1, 6, 7, 8}
def section(y, sub=None):
    sub = sub or Q['sub']
    P = ctrl(y); n = len(P)
    def nrm(v):
        l = math.hypot(v[0], v[1]); return (v[0] / l, v[1] / l) if l > 1e-9 else (0.0, 0.0)
    def d(i, side):
        if i == 0: return (1.0, 0.0)
        if i == n - 1: return (-1.0, 0.0)
        if i in CORNERS:
            return nrm((P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])) if side == 'out' else nrm((P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
        return nrm((P[i + 1][0] - P[i - 1][0], P[i + 1][1] - P[i - 1][1]))
    out = [P[0]]
    for c in range(n - 1):
        A, B = P[c], P[c + 1]; L = math.hypot(B[0] - A[0], B[1] - A[1])
        mA = d(c, 'out'); mB = d(c + 1, 'in')
        for k in range(1, sub[c] + 1):
            t = k / sub[c]; t2, t3 = t * t, t * t * t
            h00, h10, h01, h11 = 2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2
            out.append((h00 * A[0] + h10 * L * mA[0] + h01 * B[0] + h11 * L * mB[0], h00 * A[1] + h10 * L * mA[1] + h01 * B[1] + h11 * L * mB[1]))
    return out

def idx_of(c, sub=None):
    sub = sub or Q['sub']; return sum(sub[:c])

def surfpt(y, c, f, side=1, sub=None):
    # a point on the body at y: f of the way along control segment c (c 0..8), on the left (side 1) or right (-1)
    sub = sub or Q['sub']
    S = section(y, sub)
    fi = clamp(idx_of(c, sub) + f * sub[min(c, 8)], 0, len(S) - 1)
    i0 = min(int(math.floor(fi)), len(S) - 2); t = fi - i0
    x = lerp(S[i0][0], S[i0 + 1][0], t); z = lerp(S[i0][1], S[i0 + 1][1], t)
    return Vector((side * x, y, z))

def surfnorm(y, c, f, side=1):
    e = 0.004
    dy = surfpt(y + e, c, f, side) - surfpt(y - e, c, f, side)
    ds = surfpt(y, c, f + 0.03, side) - surfpt(y, c, f - 0.03, side)
    n = ds.cross(dy)
    p = surfpt(y, c, f, side)
    if n.dot(p - Vector((0, y, 0.62))) < 0: n = -n
    return n.normalized()

def side_x(y, z):
    # the body's outer x at (y, z) on its side (P1..P6)
    S = section(y); a, b = idx_of(1), idx_of(6)
    best = None
    for i in range(a, b):
        (x0, z0), (x1, z1) = S[i], S[i + 1]
        if min(z0, z1) <= z <= max(z0, z1) and abs(z1 - z0) > 1e-7:
            x = x0 + (x1 - x0) * (z - z0) / (z1 - z0)
            best = x if best is None else max(best, x)
    return best if best is not None else halfw(y)

# ------------------------------------------------------------------------------------------------ Blender helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
def principled(m):
    m.use_nodes = True
    return m.node_tree.nodes['Principled BSDF']

def set_in(b, name, v):
    if name in b.inputs: b.inputs[name].default_value = v

def material(name, color=(0.5, 0.5, 0.5), metal=0.0, rough=0.5, emit=None, strength=1.0, alpha=1.0, double=False,
             coat=0.0, coat_rough=0.03, spec=0.5, vcol=False):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); b = principled(m)
    set_in(b, 'Base Color', (*color, 1)); set_in(b, 'Metallic', metal); set_in(b, 'Roughness', rough)
    set_in(b, 'Specular IOR Level', spec)
    if coat > 0:
        set_in(b, 'Coat Weight', coat); set_in(b, 'Coat Roughness', coat_rough); set_in(b, 'Coat IOR', 1.5)
    if emit:
        set_in(b, 'Emission Color', (*emit, 1)); set_in(b, 'Emission Strength', strength)
    if alpha < 1:
        set_in(b, 'Alpha', alpha)
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    if vcol:
        nt = m.node_tree; ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Color'
        nt.links.new(ca.outputs['Color'], b.inputs['Base Color'])
    m.use_backface_culling = not double
    m.diffuse_color = (*color, alpha)
    MATS[name] = m; return m

def mats():
    # (deep black under a hard, glassy clearcoat: the reflections do the work; the chrome a mirror)
    M = {}
    M['Paint'] = material('Paint', (0.012, 0.012, 0.013), 0.0, 0.18, coat=1.0, coat_rough=0.01, spec=0.08)
    M['Chrome'] = material('Chrome', (0.96, 0.96, 0.97), 1.0, 0.035)
    # (the C pillars' padded vinyl: black, satin, no clearcoat: it reads as trim, never as glass)
    M['Vinyl'] = material('Vinyl', (0.006, 0.006, 0.0065), 0.0, 0.48, spec=0.18)
    M['Glass'] = material('Glass', (0.004, 0.0052, 0.0062), 0.0, 0.02, alpha=Q['alpha'], double=True, spec=0.6)
    M['Trim'] = material('Trim', (1, 1, 1), 0.0, 0.55, vcol=True, double=False)
    M['Headlight'] = material('Headlight', (0.30, 0.31, 0.33), 0.5, 0.10, emit=(1.0, 0.96, 0.88), strength=0.22)
    M['Tail_light'] = material('Tail_light', (0.28, 0.004, 0.006), 0.0, 0.08, emit=(1.0, 0.03, 0.02), strength=1.2)
    M['Tire'] = material('Tire', (1, 1, 1), 0.0, 0.80, vcol=True, spec=0.25)
    M['Marker'] = material('Marker', (0.55, 0.22, 0.01), 0.0, 0.08, emit=(1.0, 0.45, 0.02), strength=0.35)
    return M

# the Trim colours (linear)
C_BLACK = (0.010, 0.010, 0.011, 1); C_RUBBER = (0.014, 0.014, 0.015, 1); C_SATIN = (0.022, 0.022, 0.024, 1)
C_LEATHER = (0.030, 0.026, 0.024, 1); C_CARPET = (0.012, 0.012, 0.012, 1); C_DASH = (0.020, 0.020, 0.021, 1)
C_PLATE = (0.78, 0.78, 0.76, 1); C_INK = (0.012, 0.025, 0.14, 1); C_LENS = (0.55, 0.56, 0.58, 1); C_GAUGE = (0.006, 0.006, 0.007, 1)
C_TYRE = (0.017, 0.017, 0.018, 1); C_WW = (0.80, 0.80, 0.78, 1); C_DRUM = (0.045, 0.045, 0.047, 1)

PARTS = []
def newbm():
    bm = bmesh.new(); bm.loops.layers.color.new('Color'); return bm

def paint(bm, faces, col):
    lay = bm.loops.layers.color.get('Color') or bm.loops.layers.color.new('Color')
    for f in faces:
        for l in f.loops: l[lay] = col

def obj(name, bm, mlist, col=WHITE, keep=False, smooth=40, recalc=True):
    if not keep: paint(bm, bm.faces, col)
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for mt in mlist: me.materials.append(mt)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o['smooth'] = smooth
    PARTS.append(o); return o

def faces_since(bm, n0): return list(bm.faces)[n0:]

def box(bm, size, at, mi=0, rot=None):
    n0 = len(bm.faces)
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']:
        co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if rot is not None: co = rot @ co
        v.co = co + Vector(at)
    fs = faces_since(bm, n0)
    for f in fs: f.material_index = mi
    return fs

def cyl(bm, r, depth, at, axis='x', seg=24, mi=0, r2=None):
    n0 = len(bm.faces)
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    R = Matrix.Identity(3)
    if axis == 'x': R = Matrix.Rotation(PI / 2, 3, 'Y')
    elif axis == 'y': R = Matrix.Rotation(PI / 2, 3, 'X')
    for v in res['verts']: v.co = R @ v.co + Vector(at)
    fs = faces_since(bm, n0)
    for f in fs: f.material_index = mi
    return fs

def lathe(bm, prof, seg, mi=0, cols=None, phase=0.0):
    # revolve a closed profile [(r, x), ...] about the x axis; cols[j]: the colour of the band from point j to j+1
    rings = []
    for k in range(seg):
        a = 2 * PI * k / seg + phase
        rings.append([bm.verts.new((x, r * math.cos(a), r * math.sin(a))) for (r, x) in prof])
    n = len(prof); out = []
    lay = bm.loops.layers.color.get('Color')
    for k in range(seg):
        r0, r1 = rings[k], rings[(k + 1) % seg]
        for j in range(n):
            j2 = (j + 1) % n
            f = bm.faces.new((r0[j], r1[j], r1[j2], r0[j2])); f.material_index = mi
            if cols and lay is not None:
                for l in f.loops: l[lay] = cols[j]
            out.append(f)
    return out

def sweep(bm, pts, nrms, prof, closed=False, mi=0, up=False):
    # a profile [(u, v)] (u along the normal given, v across) swept along a path; capped unless closed
    n = len(pts); rings = []; lastT = Vector((0, 1, 0))
    for i in range(n):
        if closed: T = pts[(i + 1) % n] - pts[(i - 1) % n]
        else: T = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        if T.length < 1e-9: T = lastT
        T = T.normalized(); lastT = T
        N = nrms[i] - T * T.dot(nrms[i])
        if N.length < 1e-9: N = Vector((0, 0, 1))
        N.normalize(); B = T.cross(N)
        if up and B.z < 0: B = -B
        rings.append([bm.verts.new(pts[i] + N * u + B * v) for (u, v) in prof])
    m = len(prof); fs = []
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(m):
            f = bm.faces.new((a[j], b[j], b[(j + 1) % m], a[(j + 1) % m])); f.material_index = mi; fs.append(f)
    if not closed:
        for ring in (rings[0], rings[-1]):
            try: f = bm.faces.new(ring); f.material_index = mi; fs.append(f)
            except ValueError: pass
    return fs

def tube(bm, a, b, r, sides, mi=0):
    a, b = Vector(a), Vector(b); t = (b - a).normalized()
    ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
    prof = [(r * math.cos(2 * PI * k / sides), r * math.sin(2 * PI * k / sides)) for k in range(sides)]
    return sweep(bm, [a, b], [ref, ref], prof, mi=mi)

def strip_prof(w, h, lo):
    if lo: return [(-0.002, -w / 2), (h, -w / 2), (h, w / 2), (-0.002, w / 2)]
    return [(-0.002, -w / 2), (h * 0.55, -w / 2), (h, -w * 0.22), (h, w * 0.22), (h * 0.55, w / 2), (-0.002, w / 2)]

def mirror_bm_into(dst, build):
    # build(bm, side) for side in (1, -1)
    for s in (1, -1): build(dst, s)

def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(False)
    o.select_set(True)
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)

def bevel(o, w, seg=2, ang=40):
    md = o.modifiers.new('bv', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(ang)
    apply_mods(o)

def repaint(o, by_mat, default=WHITE):
    me = o.data
    ca = me.color_attributes.get('Color')
    if ca is None or ca.domain != 'CORNER' or ca.data_type != 'BYTE_COLOR':
        if ca is not None: me.color_attributes.remove(ca)
        ca = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    names = [m.name if m else '' for m in me.materials]
    for p in me.polygons:
        c = by_mat.get(names[p.material_index] if p.material_index < len(names) else '', default)
        for li in p.loop_indices: ca.data[li].color = c
    me.color_attributes.active_color = ca

# ------------------------------------------------------------------------------------------------ the body shell
def stations():
    step = Q['step']
    key = [YNb, YNb + 0.008, YNb + 0.018, YNb + 0.03, YNb + 0.06, YNb + 0.11, YNb + 0.17, COWL, RF, RR, DK, YB0, YB1,
           YTb - 0.10, YTb - 0.05, YTb - 0.03, YTb - 0.015, YTb - 0.006, YTb]
    if Q['lod'] >= 1: key = [YNb, YNb + 0.03, YNb + 0.12, COWL, RF, RR, DK, YB0, YB1, YTb - 0.06, YTb]
    if Q['lod'] == 2: key = [YNb, YNb + 0.10, COWL, RF, RR, DK, YTb - 0.08, YTb]
    if Q['shut']:
        for d in (DOOR0, DOOR1, COWL - 0.05, DK + 0.075): key += [d, d + 0.006]
    ys = []; y = YNb
    while y < YTb: ys.append(y); y += step
    keyset = sorted(set(round(k, 4) for k in key))
    base = [v for v in ys if all(abs(v - k) > step * 0.3 for k in keyset)]
    out = sorted(set([round(v, 4) for v in base] + keyset))
    return [v for v in out if YNb <= v <= YTb]

def shut_v(ym): return Q['shut'] and any(d < ym < d + 0.006 for d in (DOOR0, DOOR1))
def shut_t(ym): return Q['shut'] and any(d < ym < d + 0.006 for d in (COWL - 0.05, DK + 0.075))

def shell_mat(c, r, ns, y0, y1):
    # 0 Paint, 1 Glass, 2 Trim
    ym = (y0 + y1) / 2; z = zone(ym)
    if c == 0: return 2
    if c in (1, 2, 3, 4, 5): return 2 if shut_v(ym) else 0
    if c == 6:
        if z == 'hood': return 0
        if z == 'deck': return 2
        if YB0 <= ym < YB1: return 2                       # the B pillar, black
        if ym < YB0 and z in ('ws', 'roof'): return 1       # the door glass
        return 3                                            # the C pillar: satin black vinyl, one small opera window (a panel over it)
    if c == 7:
        if z in ('hood', 'deck'): return 2 if shut_t(ym) else 0
        if z == 'bl': return 3                              # the C pillar's flank, vinyl
        return 0
    if c == 8:
        if z in ('hood', 'deck'): return 2 if shut_t(ym) else 0
        if z in ('ws', 'bl'): return 1
        return 0
    return 0

def build_shell(M):
    sub = Q['sub']; ys = stations()
    seg_info = []
    for c in range(9):
        for r in range(sub[c]): seg_info.append((c, r, sub[c]))
    Mh = len(seg_info)
    bm = newbm(); rings = []
    for y in ys:
        L = section(y)
        coords = [(x, y, z) for (x, z) in L] + [(-x, y, z) for (x, z) in reversed(L[1:-1])]
        rings.append([bm.verts.new(c) for c in coords])
    n = len(rings[0])
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]; y0, y1 = ys[i], ys[i + 1]
        for j in range(n):
            jj = j if j < Mh else 2 * Mh - 1 - j
            c, r, ns = seg_info[jj]
            f = bm.faces.new((a[j], b[j], b[(j + 1) % n], a[(j + 1) % n]))
            f.material_index = shell_mat(c, r, ns, y0, y1)
    for ring in (rings[0], rings[-1]):
        f = bm.faces.new(ring); f.material_index = 0
        bmesh.ops.poke(bm, faces=[f])
    o = obj('shell', bm, [M['Paint'], M['Glass'], M['Trim'], M['Vinyl']], smooth=34)
    # the wheel arches: a cylinder each side of each axle, cut from the wheel houses' wall outward
    for ya in (AXF, AXR):
        for s in (1, -1):
            cb = newbm()
            ra, za = arch(ya)
            res = bmesh.ops.create_cone(cb, cap_ends=True, cap_tris=False, segments=Q['cut'], radius1=ra, radius2=ra, depth=0.8)
            R = Matrix.Rotation(PI / 2, 3, 'Y')
            for v in res['verts']: v.co = R @ v.co + Vector((s * (XCUT + 0.4), ya, za))
            cut = obj('cut', cb, [M['Trim']], col=C_BLACK)
            PARTS.remove(cut)
            md = o.modifiers.new('arch', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cut
            try: md.solver = 'EXACT'
            except Exception: pass
            try: md.material_mode = 'TRANSFER'
            except Exception: pass
            apply_mods(o)
            bpy.data.objects.remove(cut)
    repaint(o, {'Trim': C_BLACK})
    return o

# ------------------------------------------------------------------------------------------------ chrome and trim lines
def line_pts(ys, c, f, side, lift=0.0):
    pts, nrm = [], []
    for y in ys:
        n = surfnorm(y, c, f, side); pts.append(surfpt(y, c, f, side) + n * lift); nrm.append(n)
    return pts, nrm

def frange(a, b, step):
    n = max(1, int(math.ceil((b - a) / step))); return [a + (b - a) * k / n for k in range(n + 1)]

def build_trim(M):
    det = Q['det']; lo = det < 2
    st = 0.035 if det >= 2 else 0.09 if det == 1 else 0.2
    ch = newbm()       # chrome
    tr = newbm()       # black rubber and trim
    pt = newbm()       # body-colour pieces (the bumper covers, the arch lips)
    for s in ((1, -1) if det >= 0 else ()):
        # the belt: the glass's foot, cowl to the quarter window's back
        ys = frange(COWL + 0.01, QB + 0.02, st)
        pts, nr = [], []
        for y in ys:
            n = (surfnorm(y, 5, 0.9, s) + surfnorm(y, 6, 0.1, s)).normalized()
            pts.append(surfpt(y, 6, 0.0, s)); nr.append(n)
        sweep(ch, pts, nr, strip_prof(0.016, 0.006, lo))
        # the drip rail: up the A pillar and along the roof's edge to the back glass
        ys = frange(COWL + 0.004, RR + 0.10, st)
        pts, nr = [], []
        for y in ys:
            n = (surfnorm(y, 6, 0.95, s) + surfnorm(y, 7, 0.05, s)).normalized()
            pts.append(surfpt(y, 7, 0.0, s)); nr.append(n)
        sweep(ch, pts, nr, strip_prof(0.014, 0.007, lo))
        if det >= 1:
            # the rub strip: chrome with a black insert, along the widest line, broken by the arches
            for (a, b) in ((YNb + 0.30, AXF - RA - 0.03), (AXF + RA + 0.03, AXR - RA - 0.03), (AXR + RA + 0.03, YTb - 0.30)):
                ys = frange(a, b, st * 1.5)
                pts = [Vector((s * (side_x(y, ZM) + 0.001), y, ZM)) for y in ys]; nr = [Vector((s, 0, 0))] * len(ys)
                sweep(ch, pts, nr, strip_prof(0.024, 0.006, lo))
                pts2 = [p + Vector((s * 0.005, 0, 0)) for p in pts]
                sweep(tr, pts2, nr, strip_prof(0.010, 0.004, True))
            # the bright rocker moulding between the arches
            ys = frange(AXF + RA + 0.02, AXR - RA - 0.02, st * 2)
            zr = zbot(0.0) + 0.05
            pts = [Vector((s * (side_x(y, zr) + 0.001), y, zr)) for y in ys]; nr = [Vector((s, 0, 0))] * len(ys)
            sweep(ch, pts, nr, strip_prof(0.022, 0.005, lo))
            # the arch lips: a rolled body-colour lip round each wheel house
            for ya in (AXF, AXR):
                ra_, za_ = arch(ya)
                zmin = zbot(ya) + 0.01
                a0 = math.asin(clamp((zmin - za_) / ra_, -1, 1))
                nseg = 28 if det >= 2 else 12 if det == 1 else 8
                pts, nr = [], []
                for k in range(nseg + 1):
                    ph = a0 + (PI - 2 * a0) * k / nseg         # from the back round over the top to the front
                    y = ya + ra_ * math.cos(ph); z = za_ + ra_ * math.sin(ph)
                    pts.append(Vector((s * (side_x(y, z) - 0.004), y, z))); nr.append(Vector((s, 0, 0)))
                prof = [(-0.006, -0.012), (0.004, -0.010), (0.010, 0.004), (0.006, 0.022), (-0.006, 0.024)] if det >= 1 else [(-0.006, -0.01), (0.008, -0.01), (0.008, 0.02), (-0.006, 0.02)]
                sweep(pt, pts, nr, [(u, v * s) for (u, v) in prof])
        if det >= 1:
            # the quarter window: its glass a panel over the sail, its chrome surround
            q = quarter_outline(s)
            build_quarter_glass(s, M)
            sweep(ch, [p for p, n in q], [n for p, n in q], strip_prof(0.016, 0.006, lo), closed=True)
            # the door handle: a flush chrome pull
            y, z = DOOR1 - 0.17, belt(DOOR1 - 0.17) - 0.075
            x = side_x(y, z)
            box(ch, (0.010, 0.14, 0.026), (s * (x + 0.002), y, z))
            # the B pillar's edges
            for yy in (YB0, YB1):
                pts = [surfpt(yy, 6, f, s) for f in frange(0.02, 0.98, 0.24)]; nr = [surfnorm(yy, 6, f, s) for f in frange(0.02, 0.98, 0.24)]
                sweep(ch, pts, nr, strip_prof(0.008, 0.004, True))
    # the windscreen's and back glass's reveals: a loop each
    for (ya, yb) in (((COWL + 0.004, RF - 0.004), (RR + 0.004, DK - 0.004)) if det >= 0 else ()):
        loop = []
        stp = st
        for y in frange(ya, yb, stp): loop.append((surfpt(y, 8, 0.0, 1), (surfnorm(y, 7, 0.95, 1) + surfnorm(y, 8, 0.05, 1)).normalized()))
        for f in frange(0.0, 1.0, 0.12 if det >= 2 else 0.34)[1:]: loop.append((surfpt(yb, 8, f, 1), surfnorm(yb, 8, f, 1)))
        for f in reversed(frange(0.0, 1.0, 0.12 if det >= 2 else 0.34)[:-1]): loop.append((surfpt(yb, 8, f, -1), surfnorm(yb, 8, f, -1)))
        for y in reversed(frange(ya, yb, stp)[1:-1]): loop.append((surfpt(y, 8, 0.0, -1), (surfnorm(y, 7, 0.95, -1) + surfnorm(y, 8, 0.05, -1)).normalized()))
        for f in frange(0.0, 1.0, 0.12 if det >= 2 else 0.34)[:-1]: loop.append((surfpt(ya, 8, f, -1), surfnorm(ya, 8, f, -1)))
        for f in reversed(frange(0.0, 1.0, 0.12 if det >= 2 else 0.34)[1:]): loop.append((surfpt(ya, 8, f, 1), surfnorm(ya, 8, f, 1)))
        sweep(ch, [p for p, n in loop], [n for p, n in loop], strip_prof(0.018, 0.006, lo), closed=True)
    build_front(ch, tr, pt, M)
    build_rear(ch, tr, pt, M)
    if det >= 1:
        build_mirrors(ch, M)
        # the sunroof: a dark glass panel in a chrome frame, ahead of the B post
        sr = newbm(); y0, y1, hx = -0.02, 0.40, 0.34
        nr_ = 4 if det >= 2 else 1
        grid = []
        for i in range(nr_ + 1):
            y = lerp(y0, y1, i / nr_)
            grid.append([sr.verts.new(Vector((x, y, roofz(y) + 0.003 - 0.0 * x))) for x in (hx, hx / 2, 0.0, -hx / 2, -hx)])
        for i in range(nr_):
            for j in range(4): sr.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
        bmesh.ops.reverse_faces(sr, faces=sr.faces) if list(sr.faces)[0].calc_center_median() and False else None
        sr.normal_update()
        if list(sr.faces)[0].normal.z < 0: bmesh.ops.reverse_faces(sr, faces=sr.faces)
        obj('sunroof', sr, [M['Glass']], recalc=False, smooth=60)
        loop = [Vector((hx, y0, 0)), Vector((hx, y1, 0)), Vector((-hx, y1, 0)), Vector((-hx, y0, 0))]
        pts = []
        for k in range(4):
            a_, b_ = loop[k], loop[(k + 1) % 4]
            for t in frange(0, 1, 0.25)[:-1]:
                q = a_.lerp(b_, t) if hasattr(a_, 'lerp') else a_ + (b_ - a_) * t
                pts.append(Vector((q.x, q.y, roofz(q.y))))
        sweep(ch, pts, [Vector((0, 0, 1))] * len(pts), strip_prof(0.018, 0.005, lo), closed=True)
        # the stand-up hood ornament: a plain chrome oval on a post (no emblem)
        yo = YNb + 0.10; zo = belt(yo) + crown(yo) - 0.018
        cyl(ch, 0.010, 0.03, (0, yo, zo + 0.012), 'z', 10)
        orn = newbm(); n_ = 16
        ring = [orn.verts.new(Vector((0, yo + 0.018 * math.cos(2 * PI * k / n_), zo + 0.06 + 0.032 * math.sin(2 * PI * k / n_)))) for k in range(n_)]
        me = bpy.data.meshes.new('t'); orn.to_mesh(me); orn.free()
        pts = [Vector((0, yo + 0.020 * math.cos(2 * PI * k / n_), zo + 0.062 + 0.034 * math.sin(2 * PI * k / n_))) for k in range(n_)]
        sweep(ch, pts, [Vector((0, math.cos(2 * PI * k / n_), math.sin(2 * PI * k / n_))) for k in range(n_)], [(-0.003, -0.004), (0.003, -0.004), (0.003, 0.004), (-0.003, 0.004)], closed=True)
        bpy.data.meshes.remove(me)
    if det >= 2:
        # the aerial on the right front fender, and the wipers at the windscreen's foot
        x = -(side_x(-1.05, belt(-1.05) - 0.02) - 0.07)
        tube(ch, (x, -1.05, belt(-1.05) - 0.01), (x + 0.0, -1.0, belt(-1.05) + 0.78), 0.0028, 6)
        cyl(ch, 0.012, 0.03, (x, -1.05, belt(-1.05)), 'z', 10)
        for sx in (0.42, -0.08):
            p0 = surfpt(COWL + 0.03, 8, 0.0, 1); p0 = Vector((sx + 0.25, COWL + 0.02, belt(COWL) + 0.02))
            box(tr, (0.50, 0.012, 0.010), (sx, COWL + 0.03, belt(COWL) + 0.045), rot=Matrix.Rotation(-0.08, 3, 'Z'))
    obj('trim_chrome', ch, [M['Chrome']], smooth=50)
    obj('trim_black', tr, [M['Trim']], col=C_RUBBER, smooth=45)
    obj('trim_paint', pt, [M['Paint']], smooth=50)

def quarter_outline(s):
    # the quarter window's outline on the sail (front edge at QW0, back edge slanting from QB at the belt to QT up top),
    # inset a little from the belt and the drip rail; [(point, normal)] round it
    f0, f1 = F0Q, F1Q
    def yb(f): return lerp(QB, QT, f)
    out = []
    nf = 8 if Q['det'] >= 2 else 3
    for f in frange(f0, f1, (f1 - f0) / nf): out.append((surfpt(QW0, 6, f, s), surfnorm(QW0, 6, f, s)))           # up the front
    for y in frange(QW0, yb(f1), 0.05)[1:]: out.append((surfpt(y, 6, f1, s), surfnorm(y, 6, f1, s)))              # along the top
    for f in reversed(frange(f0, f1, (f1 - f0) / nf)[:-1]): out.append((surfpt(yb(f), 6, f, s), surfnorm(yb(f), 6, f, s)))  # down the back
    for y in reversed(frange(QW0, yb(f0), 0.05)[1:-1]): out.append((surfpt(y, 6, f0, s), surfnorm(y, 6, f0, s)))  # along the foot
    return out

def build_quarter_glass(s, M):
    bm = newbm(); f0, f1 = F0Q, F1Q
    nr, nc = (6, 8) if Q['det'] >= 2 else (2, 3)
    grid = []
    for i in range(nr + 1):
        f = lerp(f0, f1, i / nr); y1 = lerp(QB, QT, f)
        row = []
        for j in range(nc + 1):
            y = lerp(QW0, y1, j / nc)
            row.append(bm.verts.new(surfpt(y, 6, f, s) + surfnorm(y, 6, f, s) * 0.003))
        grid.append(row)
    for i in range(nr):
        for j in range(nc):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    # (one-sided faces: turn them to face out)
    me_faces = list(bm.faces); bm.normal_update()
    c = sum((f.calc_center_median() for f in me_faces), Vector()) / len(me_faces)
    if me_faces[0].normal.dot(Vector((s, 0, 0.2))) < 0: bmesh.ops.reverse_faces(bm, faces=me_faces)
    obj(f'quarter_glass_{"L" if s > 0 else "R"}', bm, [M['Glass']], recalc=False, smooth=60)

# ------------------------------------------------------------------------------------------------ the nose and the tail
def face_box(bm, size, x, z, y0, mi=0):
    # a box on the vertical nose face: size (across, deep, tall), its back at y0 (+y: into the car)
    return box(bm, size, (x, y0 - size[1] / 2, z), mi)

def frame(bm, w, h, x, z, y0, depth, bar):
    # a chrome surround: four bars round a w x h opening, standing depth proud of y0
    face_box(bm, (w + 2 * bar, depth, bar), x, z + h / 2 + bar / 2, y0)
    face_box(bm, (w + 2 * bar, depth, bar), x, z - h / 2 - bar / 2, y0)
    face_box(bm, (bar, depth, h), x + w / 2 + bar / 2, z, y0)
    face_box(bm, (bar, depth, h), x - w / 2 - bar / 2, z, y0)

def build_front(ch, tr, pt, M):
    det = Q['det']
    hl = newbm(); amb = newbm()
    y0 = YNb + 0.004
    # the grille: a tall upright chrome egg crate standing proud of the nose like a prow, its frame deep, black behind
    gw, gh, gz = 0.56, 0.30, 0.618
    gd = 0.075 if det >= 1 else 0.05
    face_box(tr, (gw, 0.02, gh), 0, gz, y0 - 0.012)
    if det >= 1:
        frame(ch, gw, gh, 0, gz, y0, gd, 0.028)
        nv, nh = (14, 6) if det >= 2 else (7, 3)
        for k in range(1, nv): face_box(ch, (0.007, gd - 0.02, gh), -gw / 2 + gw * k / nv, gz, y0 - 0.012)
        for k in range(1, nh): face_box(ch, (gw, gd - 0.025, 0.007), 0, gz - gh / 2 + gh * k / nh, y0 - 0.012)
        # the header over it: a chrome lip under the hood's nose
        face_box(ch, (gw + 0.06, 0.02, 0.012), 0, gz + gh / 2 + 0.035, y0)
    else:
        face_box(ch, (gw + 0.04, gd, gh + 0.04), 0, gz, y0)
    # the headlamps: one rectangular lamp each side in a deep chrome bezel; outboard the corner lamps, clear over amber,
    # wrapping round onto the fender
    lw, lh, lz = 0.205, 0.150, 0.628
    for sx in (1, -1):
        lx = sx * 0.455
        face_box(tr, (lw + 0.03, 0.03, lh + 0.03), lx, lz, y0 - 0.004)        # the dark bucket behind the lens
        face_box(hl, (lw, 0.012, lh), lx, lz, y0 - 0.034)                     # the lens, set back in the bezel
        if det >= 1: frame(ch, lw + 0.004, lh + 0.004, lx, lz, y0, 0.058, 0.024)
        else: face_box(ch, (lw + 0.05, 0.03, lh + 0.05), lx, lz, y0 + 0.008)
        cx, cw = sx * 0.700, 0.15
        if det < 0: continue
        face_box(hl, (cw, 0.014, 0.075), cx, lz + 0.040, y0 - 0.006)
        face_box(amb, (cw, 0.014, 0.075), cx, lz - 0.040, y0 - 0.006)
        if det >= 1: frame(ch, cw, 0.155, cx, lz, y0, 0.024, 0.012)
        # the wrap onto the fender's side
        yw = YNb + 0.07; xw = side_x(yw, lz)
        box(amb, (0.012, 0.11, 0.075), (sx * (xw + 0.001), yw, lz - 0.040))
        box(hl, (0.012, 0.11, 0.075), (sx * (xw + 0.001), yw, lz + 0.040))
    # the bumper: a chrome blade wrapping the corners, a black rubber strip, two rubber-faced guards, a black valance under it
    path, nrm = bumper_path(front=True)
    zc = 0.36
    prof = [(-0.06, -0.10), (0.0, -0.10), (0.02, -0.09), (0.032, -0.06), (0.036, -0.02), (0.036, 0.03), (0.030, 0.07), (0.016, 0.092), (0.0, 0.098), (-0.06, 0.098)]
    if det < 1: prof = [(-0.06, -0.10), (0.03, -0.09), (0.036, 0.0), (0.03, 0.09), (-0.06, 0.098)]
    pts = [p + Vector((0, 0, zc)) for p in path]
    sweep(ch, pts, nrm, prof, up=True)
    if det >= 0:
        sweep(tr, [p + n * 0.033 for p, n in zip(pts, nrm)], nrm, [(-0.004, -0.019), (0.012, -0.017), (0.016, 0.0), (0.012, 0.017), (-0.004, 0.019)], up=True)
        pd = [p + Vector((0, 0, -0.135)) + n * (-0.025) for p, n in zip(pts, nrm)]
        sweep(tr, pd, nrm, [(-0.05, -0.04), (0.012, -0.04), (0.02, 0.035), (-0.05, 0.035)], up=True)
        for sx in (1, -1):
            gy = YN + 0.04 + 0.03 * (0.33 / 0.62) ** 2
            box(ch, (0.07, 0.07, 0.19), (sx * 0.33, gy - 0.02, zc))
            box(tr, (0.06, 0.02, 0.17), (sx * 0.33, gy - 0.06, zc))
    obj('lamps_Headlight', hl, [M['Headlight']], smooth=30)
    if det >= 0: obj('lamps_Marker', amb, [M['Marker']], smooth=30)
    else: amb.free()
    if det >= 0: plate(tr, Vector((0, YN - 0.014, zc)), 'front', M)

def bumper_path(front=True):
    # the bumper's line in plan, at z = 0, with its outward normals: across the face, round the corners, back along the sides
    if front:
        yf = YN + 0.04; xc, rc = 0.66, 0.20; yside = YNb + 0.30
    else:
        yf = YT - 0.035; xc, rc = 0.58, 0.20; yside = YTb - 0.30
    sg = -1 if front else 1
    XS = (HW if front else halfw(YTb - 0.30)) - 0.012
    pts = []
    xs = frange(-xc, xc, 0.08 if Q['det'] >= 1 else 0.4)
    def face_y(x): return yf + sg * -0.035 * (x / xc) ** 2
    ncorner = 10 if Q['det'] >= 2 else 5 if Q['det'] >= 1 else 3
    # right side (x -) from the back of the wrap to the front, across, and round the left
    for y in frange(yside, face_y(xc) - sg * rc, 0.1)[::-1] if False else []: pass
    left = []
    cy = face_y(xc) - sg * rc
    for k in range(ncorner + 1):
        a = (PI / 2) * k / ncorner
        left.append(Vector((xc + (XS - xc) * math.sin(a), cy + sg * rc * math.cos(a), 0)))
    left.append(Vector((XS, yside, 0)))
    mid = [Vector((x, face_y(x), 0)) for x in xs]
    right = [Vector((-p.x, p.y, 0)) for p in left]
    path = list(reversed(right)) + mid[1:-1] + left
    nrm = []
    for i in range(len(path)):
        a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        T = (b - a); n = Vector((T.y, -T.x, 0)).normalized()
        c = Vector((0, (YNb + 0.8) if front else (YTb - 0.8), 0))
        if n.dot(path[i] - c) < 0: n = -n
        nrm.append(n)
    return path, nrm

def plate(bm_tr, at, facing, M):
    pb = newbm(); box(pb, (0.305, 0.008, 0.152), at); obj('plate_' + facing, pb, [M['Trim']], col=C_PLATE, smooth=30)
    if Q['text']:
        text_geom('plate_ink_' + facing, '4LOW778', 0.062, at + Vector((0, -0.006 if facing == 'front' else 0.006, -0.008)), facing, M)

def text_geom(name, s, size, at, facing, M):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = 0.0012; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.resolution_u = 2
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (PI / 2, 0, 0) if facing == 'front' else (PI / 2, 0, PI)
    o.location = at
    bpy.context.view_layer.update()
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active; o.name = name
    o.data.materials.clear(); o.data.materials.append(M['Trim'])
    repaint(o, {}, default=C_INK); o['smooth'] = 30
    PARTS.append(o)

def build_rear(ch, tr, pt, M):
    det = Q['det']
    tl = newbm(); y = YTb
    # the tail lamps: a wide red lens each side, chrome-framed, ribbed with chrome bars, a clear reverse lamp at its inner end;
    # the plate between them; a chrome bumper under, rubber strip and guards; twin tips
    x0, x1, z0, z1 = 0.19, halfw(YTb) - 0.06, 0.615, 0.705
    for sx in (1, -1):
        xa, xb = x0 + 0.11, x1
        box(tl, (xb - xa, 0.014, z1 - z0), (sx * (xa + xb) / 2, y + 0.005, (z0 + z1) / 2))
        if det >= 0: rv = newbm(); box(rv, (0.10, 0.014, z1 - z0), (sx * (x0 + 0.055), y + 0.005, (z0 + z1) / 2)); obj('reverse_lamp', rv, [M['Trim']], col=C_LENS, smooth=30)
        if det >= 1:
            for zz in (z0 - 0.008, z1 + 0.008): box(ch, (x1 - x0 + 0.03, 0.022, 0.014), (sx * (x0 + x1) / 2, y + 0.008, zz))
            for xx in (x0 - 0.008, x1 + 0.006, x0 + 0.105): box(ch, (0.012, 0.022, z1 - z0), (sx * xx, y + 0.008, (z0 + z1) / 2))
            for k in range(1, 3 if det >= 1 else 1): box(ch, (xb - xa, 0.018, 0.008), (sx * (xa + xb) / 2, y + 0.010, z0 + (z1 - z0) * k / 3))
        else:
            box(ch, (x1 - x0 + 0.03, 0.006, z1 - z0 + 0.03), (sx * (x0 + x1) / 2, y + 0.001, (z0 + z1) / 2))
        # the side marker round the corner
        if det >= 1:
            yw = YTb - 0.16; xw = side_x(yw, 0.66)
            box(tl, (0.012, 0.10, 0.045), (sx * (xw + 0.001), yw, 0.66))
    path, nrm = bumper_path(front=False)
    zc = 0.37
    # (a slimmer blade than the front's: 15 cm tall, 2.6 cm proud)
    prof = [(-0.05, -0.075), (0.0, -0.075), (0.016, -0.066), (0.025, -0.044), (0.028, -0.012), (0.028, 0.022), (0.023, 0.052), (0.012, 0.069), (0.0, 0.074), (-0.05, 0.074)]
    if det < 1: prof = [(-0.05, -0.075), (0.022, -0.066), (0.028, 0.0), (0.022, 0.066), (-0.05, 0.074)]
    pts = [p + Vector((0, 0, zc)) for p in path]
    sweep(ch, pts, nrm, prof, up=True)
    if det >= 0:
        sweep(tr, [p + n * 0.026 for p, n in zip(pts, nrm)], nrm, [(-0.004, -0.015), (0.010, -0.013), (0.013, 0.0), (0.010, 0.013), (-0.004, 0.015)], up=True)
        for sx in (1, -1):
            box(ch, (0.06, 0.05, 0.14), (sx * 0.34, YT - 0.025, zc))
            box(tr, (0.05, 0.016, 0.12), (sx * 0.34, YT + 0.005, zc))
            sg = 16 if det >= 2 else 8
            cyl(ch, 0.032, 0.16, (sx * 0.52, YT - 0.07, 0.235), 'y', sg)
            cyl(tr, 0.025, 0.02, (sx * 0.52, YT + 0.006, 0.235), 'y', sg)
        plate(tr, Vector((0, y + 0.010, (z0 + z1) / 2 + 0.005)), 'back', M)
    obj('lamps_Tail_light', tl, [M['Tail_light']], smooth=30)

def build_mirrors(ch, M):
    for s in (1, -1):
        y = COWL + 0.16; z = belt(y) + 0.08; x = side_x(y, belt(y) - 0.02) + 0.085
        sph = newbm()
        bmesh.ops.create_uvsphere(sph, u_segments=16 if Q['det'] >= 2 else 8, v_segments=8 if Q['det'] >= 2 else 5, radius=1.0)
        for v in sph.verts:
            v.co = Vector((v.co.x * 0.075, v.co.y * 0.060 if v.co.y < 0 else v.co.y * 0.018, v.co.z * 0.048)) + Vector((s * x, y, z))
        me = bpy.data.meshes.new('t'); sph.to_mesh(me); sph.free(); ch.from_mesh(me); bpy.data.meshes.remove(me)
        tube(ch, (s * (x - 0.06), y + 0.01, z - 0.04), (s * (x - 0.01), y + 0.005, z - 0.01), 0.010, 6)

# ------------------------------------------------------------------------------------------------ the wheels
def build_wheel(name, ya, s, M):
    det = Q['det']; seg = Q['wseg']
    bm = newbm()
    ch_faces = []
    if det >= 1:
        T = [(0.172, -0.078), (0.200, -0.088), (0.235, -0.092), (0.262, -0.087), (0.280, -0.075), (0.289, -0.058),
             (0.292, -0.040), (0.292, -0.031), (0.287, -0.028), (0.287, -0.017), (0.292, -0.014), (0.292, 0.014), (0.287, 0.017), (0.287, 0.028), (0.292, 0.031),
             (0.292, 0.040), (0.289, 0.058), (0.280, 0.075), (0.262, 0.087), (0.242, 0.0915), (0.229, 0.0925), (0.214, 0.0925), (0.198, 0.089), (0.182, 0.083), (0.172, 0.078)]
        if det == 1:
            T = [(0.172, -0.078), (0.235, -0.092), (0.280, -0.075), (0.292, -0.040), (0.292, 0.040), (0.280, 0.075), (0.242, 0.0915), (0.229, 0.0925), (0.214, 0.0925), (0.182, 0.083), (0.172, 0.078)]
        cols = []
        for j in range(len(T)):
            a, b = T[j], T[(j + 1) % len(T)]
            cols.append(C_WW if (a[0] == 0.229 and b[0] == 0.214) else C_TYRE)
        lathe(bm, T, seg, 0, cols)
        # the rim: a deep chrome lip and barrel
        R = [(0.168, 0.074), (0.176, 0.080), (0.183, 0.088), (0.182, 0.096), (0.176, 0.100), (0.168, 0.098), (0.162, 0.090),
             (0.157, 0.066), (0.154, 0.035), (0.153, 0.0), (0.153, -0.04), (0.156, -0.076), (0.165, -0.079), (0.166, 0.0)]
        if det == 1: R = [(0.168, 0.074), (0.183, 0.090), (0.176, 0.100), (0.162, 0.090), (0.153, 0.04), (0.153, -0.076), (0.166, -0.079)]
        n0 = len(bm.faces)
        lathe(bm, R, seg, 1)
        ch_faces += faces_since(bm, n0)
        # the hub and its knock-off: an octagon nut and two ears (no centre cap lettering)
        n0 = len(bm.faces)
        H = [(0.038, 0.012), (0.050, 0.020), (0.054, 0.040), (0.054, 0.068), (0.049, 0.080), (0.040, 0.088), (0.030, 0.092), (0.002, 0.093), (0.002, 0.012)]
        lathe(bm, H, 24 if det >= 2 else 10, 1)
        K = [(0.002, 0.090), (0.034, 0.090), (0.037, 0.098), (0.033, 0.112), (0.024, 0.118), (0.002, 0.120)]
        lathe(bm, K, 8, 1, phase=PI / 8)
        for sg in (1, -1):
            ear = newbm()
            box(ear, (0.012, 0.070, 0.020), (0.110, sg * 0.062, 0.0))
            for v in ear.verts:
                v.co.z *= 1.0 - 0.35 * max(0.0, (abs(v.co.y) - 0.03) / 0.07)
            me = bpy.data.meshes.new('t'); ear.to_mesh(me); ear.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        for f in bm.faces[n0:] if False else faces_since(bm, n0): f.material_index = 1
        ch_faces += faces_since(bm, n0)
        # the spokes: three rows laced across from the hub's flanges to the rim, a cone toward the face
        ns = Q['spokes']
        for k in range(ns):
            ar = 2 * PI * k / ns
            row = k % 3
            xr = (-0.040, -0.018, 0.004)[row]
            xh = (0.022, 0.044, 0.066)[row]
            ah = ar + (0.42 if (k // 3) % 2 == 0 else -0.42) * (1 if k % 2 == 0 else -1)
            pr = (xr, 0.151 * math.cos(ar), 0.151 * math.sin(ar)); ph = (xh, 0.046 * math.cos(ah), 0.046 * math.sin(ah))
            fs = tube(bm, ph, pr, 0.0026 if ns > 30 else 0.004, Q['sps'], mi=1)
            ch_faces += fs
        # the drum and backing plate, dark, behind the spokes
        n0 = len(bm.faces)
        D = [(0.002, -0.090), (0.152, -0.090), (0.152, -0.084), (0.128, -0.080), (0.128, -0.030), (0.110, -0.022), (0.040, -0.022), (0.040, 0.012), (0.002, 0.012)]
        lathe(bm, D, 24 if det >= 2 else 10, 0, [C_DRUM] * len(D))
    else:
        T = [(0.17, -0.085), (0.292, -0.08), (0.292, 0.08), (0.24, 0.092), (0.22, 0.092), (0.17, 0.085)] if det == 0 else [(0.17, -0.085), (0.292, -0.085), (0.292, 0.085), (0.17, 0.085)]
        cols = [C_TYRE] * len(T)
        if det == 0: cols[3] = C_WW
        lathe(bm, T, seg, 0, cols)
        n0 = len(bm.faces)
        R = [(0.17, 0.085), (0.17, 0.092), (0.10, 0.05), (0.03, 0.10), (0.002, 0.10), (0.002, 0.0), (0.17, 0.0)] if det == 0 else [(0.17, 0.085), (0.002, 0.07), (0.002, 0.0), (0.17, 0.0)]
        lathe(bm, R, seg, 1)
        ch_faces += faces_since(bm, n0)
    for f in ch_faces:
        f.material_index = 1
        lay = bm.loops.layers.color.get('Color')
        for l in f.loops: l[lay] = WHITE
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if s < 0:
        for v in bm.verts: v.co.x = -v.co.x
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    w = obj(name, bm, [M['Tire'], M['Chrome']], keep=True, recalc=False, smooth=40)
    w.location = (s * (TRACK if ya < 0 else TRACK_R) / 2, ya, TR)
    return w

# ------------------------------------------------------------------------------------------------ the cabin
def build_cabin(M):
    full = Q['cabin'] == 'full'
    sc = bpy.context.scene
    xi = 0.79
    lea, dsh, car_, hl_ = newbm(), newbm(), newbm(), newbm()
    # floor and tunnel, the firewall, the door cards and the rear quarters, the parcel shelf and the bulkhead
    box(car_, (xi * 2, DK - COWL + 0.05, 0.03), (0, (COWL + DK) / 2, F - 0.015))
    box(car_, (0.26, 1.10, 0.12), (0, COWL + 0.55, F + 0.06))
    box(dsh, (xi * 2, 0.04, 0.42), (0, COWL - 0.03, F + 0.21))
    for s in (1, -1):
        y0, y1 = DOOR0 + 0.03, YB1
        xx = side_x(0.2, 0.62) - 0.07
        box(dsh, (0.035, y1 - y0, belt(0.2) - F - 0.03), (s * xx, (y0 + y1) / 2, (belt(0.2) + F) / 2 - 0.015))
        if full: box(lea, (0.08, 0.50, 0.05), (s * (xx - 0.05), 0.20, 0.62))   # the armrest
        y0, y1 = YB1, DK
        xq = side_x(1.0, 0.65) - 0.15
        box(dsh, (0.035, y1 - y0, belt(1.1) - F - 0.02), (s * xq, (y0 + y1) / 2, (belt(1.1) + F) / 2 - 0.01))
    box(dsh, (1.50, 0.22, 0.02), (0, DK - 0.10, belt(DK) - 0.03))
    for s in (1, -1): box(dsh, (0.03, RR - 0.05 - YB0, 0.24), (s * 0.63, (YB0 + RR - 0.05) / 2, 1.05))
    box(dsh, (1.50, 0.03, belt(DK) - F - 0.04), (0, DK - 0.20, (belt(DK) + F) / 2 - 0.03))
    # the dash: a deep padded shelf under the windscreen, the driver's binnacle, gauges, the column and wheel
    dash = newbm()
    box(dash, (xi * 2 - 0.04, 0.42, 0.24), (0, COWL + 0.18, 0.72))
    box(dash, (0.46, 0.12, 0.17), (0.37, COWL + 0.36, 0.76))
    o = obj('dash', dash, [M['Trim']], col=C_DASH, smooth=40)
    if full: bevel(o, 0.03, 2)
    ws = newbm()
    for gx in (0.29, 0.45):
        cyl(ws, 0.052, 0.02, (gx, COWL + 0.425, 0.77), 'y', 20 if full else 8)
    obj('gauges', ws, [M['Trim']], col=C_GAUGE, smooth=30)
    chm = newbm()
    if full:
        for gx in (0.29, 0.45):
            t = newbm(); R0, r0 = 0.056, 0.004
            # a chrome ring round each gauge (a thin torus in the x-z plane)
            ring = []
            for k in range(20):
                a = 2 * PI * k / 20
                ring.append([t.verts.new((gx + (R0 + r0 * math.cos(b)) * math.cos(a), COWL + 0.438 + r0 * math.sin(b), 0.77 + (R0 + r0 * math.cos(b)) * math.sin(a))) for b in [2 * PI * j / 6 for j in range(6)]])
            for k in range(20):
                for j in range(6):
                    t.faces.new((ring[k][j], ring[(k + 1) % 20][j], ring[(k + 1) % 20][(j + 1) % 6], ring[k][(j + 1) % 6]))
            me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); chm.from_mesh(me); bpy.data.meshes.remove(me)
    # the steering wheel: a small chrome rim (a lowrider's), three spokes, its hub and column
    sw = newbm(); R0, r0 = 0.165, 0.013
    NS, NR = (36, 8) if full else (12, 4)
    rings_ = []
    for k in range(NS):
        a = 2 * PI * k / NS
        rings_.append([sw.verts.new((math.cos(a) * (R0 + r0 * math.cos(2 * PI * j / NR)), r0 * math.sin(2 * PI * j / NR), math.sin(a) * (R0 + r0 * math.cos(2 * PI * j / NR)))) for j in range(NR)])
    for k in range(NS):
        for j in range(NR):
            sw.faces.new((rings_[k][j], rings_[(k + 1) % NS][j], rings_[(k + 1) % NS][(j + 1) % NR], rings_[k][(j + 1) % NR]))
    box(sw, (0.31, 0.012, 0.022), (0, 0, -0.01)); box(sw, (0.022, 0.012, 0.15), (0, 0, -0.085))
    swc = (0.37, COWL + 0.52, 0.80); rot = Matrix.Rotation(math.radians(24), 3, 'X')
    for v in sw.verts: v.co = rot @ v.co + Vector(swc)
    me = bpy.data.meshes.new('t'); sw.to_mesh(me); sw.free(); chm.from_mesh(me); bpy.data.meshes.remove(me)
    hub = newbm()
    cyl(hub, 0.05, 0.05, (0, 0.025, 0), 'y', 16 if full else 8)
    cyl(hub, 0.028, 0.34, (0, -0.19, 0), 'y', 10 if full else 6)
    for v in hub.verts: v.co = rot @ v.co + Vector(swc)
    if full:
        # the shifter on the tunnel, the mirror, the visors
        box(hub, (0.03, 0.03, 0.20), (0, COWL + 0.66, F + 0.22), rot=Matrix.Rotation(0.25, 3, 'X'))
        box(hub, (0.24, 0.025, 0.065), (0, RF + 0.05, roofz(RF) - 0.14))
        box(hub, (0.02, 0.02, 0.06), (0, RF + 0.04, roofz(RF) - 0.05))
        for s in (1, -1): box(hub, (0.38, 0.17, 0.016), (s * 0.36, RF + 0.10, roofz(RF) - 0.055), rot=Matrix.Rotation(-0.35, 3, 'X'))
    obj('column', hub, [M['Trim']], col=C_SATIN, smooth=40)
    if full: cyl(chm, 0.03, 0.04, (0, COWL + 0.66, F + 0.36), 'z', 12)
    obj('cabin_chrome', chm, [M['Chrome']], smooth=50)
    # the seats: two buckets and a bench, rolled edges
    yf = COWL + 0.90; yr = yf + 0.70
    for x in (0.37, -0.37):
        box(lea, (0.52, 0.52, 0.14), (x, yf, F + 0.21))
        box(lea, (0.50, 0.12, 0.64), (x, yf + 0.30, F + 0.58), rot=Matrix.Rotation(-0.16, 3, 'X'))
    box(lea, (1.36, 0.48, 0.15), (0, yr, F + 0.20))
    box(lea, (1.36, 0.12, 0.52), (0, yr + 0.24, F + 0.50), rot=Matrix.Rotation(-0.24, 3, 'X'))
    o = obj('seats', lea, [M['Trim']], col=C_LEATHER, smooth=45)
    if full: bevel(o, 0.04, 3)
    o = obj('cabin_panels', dsh, [M['Trim']], col=C_DASH, smooth=40)
    obj('carpet', car_, [M['Trim']], col=C_CARPET, smooth=40)
    # the headliner: under the roof, from the windscreen's top to the back glass's
    n = 6 if full else 2
    for i in range(n + 1): pass
    ys = frange(RF - 0.02, RR + 0.04, 0.15 if full else 0.5)
    fs = frange(0.0, 1.0, 0.25 if full else 1.0)
    grid = []
    for y in ys:
        row = []
        for s in (1, -1):
            for f in (fs if s > 0 else list(reversed(fs))):
                for c in (7, 8):
                    pass
        pts = [surfpt(y, 7, 0.0, 1)] + [surfpt(y, 8, f, 1) for f in fs] + [surfpt(y, 8, f, -1) for f in reversed(fs[:-1])] + [surfpt(y, 7, 0.0, -1)]
        grid.append([hl_.verts.new(Vector((p.x * 0.955, p.y, p.z - 0.035))) for p in pts])
    for i in range(len(grid) - 1):
        for j in range(len(grid[0]) - 1):
            hl_.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    o = obj('headliner', hl_, [M['Trim']], col=(0.06, 0.058, 0.055, 1), smooth=40, recalc=False)
    md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.01; apply_mods(o)
    # the seat marks (the driver on the left, +x)
    for (nm, x, y, z) in (('driver', 0.37, yf + 0.04, F + 0.285), ('passenger', -0.37, yf + 0.04, F + 0.285), ('rear', 0.0, yr + 0.04, F + 0.28)):
        e = bpy.data.objects.new(f'seat_{nm}', None); e.location = (x, y, z); sc.collection.objects.link(e)

# ------------------------------------------------------------------------------------------------ build, merge, export
def shade(o, ang):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.scene.objects: x.select_set(False)
    o.select_set(True)
    for p in o.data.polygons: p.use_smooth = True
    try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang), keep_sharp_edges=True)
    except Exception as e: print('shade', e)

def build(variant):
    global Q
    Q = VAR[variant]
    reset(); MATS.clear(); PARTS.clear()
    M = mats()
    build_shell(M)
    build_trim(M)
    for (nm, ya, s) in (('wheel_FL', AXF, 1), ('wheel_FR', AXF, -1), ('wheel_BL', AXR, 1), ('wheel_BR', AXR, -1)):
        build_wheel(nm, ya, s, M)
    if Q['cabin']: build_cabin(M)
    if Q['lod'] == 2:
        for o in list(bpy.context.scene.objects):
            if o.type == 'MESH' and not o.name.startswith('wheel_') and o.name != 'shell':
                n = sum(len(p.vertices) - 2 for p in o.data.polygons)
                if n > 120:
                    md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = 0.15; apply_mods(o)
    return M

def finish(path):
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH': shade(o, o.get('smooth', 40) or 40)
    pre = {}
    for o in bpy.context.scene.objects:
        if o.type == 'MESH': k = o.name.split('.')[0]; pre[k] = pre.get(k, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('PARTS', json.dumps(dict(sorted(pre.items(), key=lambda kv: -kv[1]))))
    still = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('wheel_')]
    bpy.ops.object.select_all(action='DESELECT')
    shell = bpy.context.scene.objects.get('shell')
    for o in still: o.select_set(True)
    bpy.context.view_layer.objects.active = shell
    if len(still) > 1: bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active; body.name = 'body'; body.data.name = 'body'
    # (one slot per material: the join keeps duplicates apart)
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
    try: bpy.ops.object.material_slot_remove_unused()
    except Exception: pass
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            ca = o.data.color_attributes.get('Color')
            if ca: o.data.color_attributes.active_color = ca; o.data.color_attributes.render_color_index = o.data.color_attributes.find('Color')
    tris = 0; per = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); tris += n; per[o.name] = n
    prims = sum(len({p.material_index for p in o.data.polygons}) for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=False, export_normals=True,
        export_materials='EXPORT', export_extras=False, export_cameras=False, export_lights=False, export_animations=False, export_vertex_color='ACTIVE')
    return {'tris': tris, 'draws': prims, 'bytes': os.path.getsize(path), 'parts': per}

# ------------------------------------------------------------------------------------------------ the beauty renders
def studio(samples, res, look='studio'):
    sc = bpy.context.scene
    for o in [o for o in sc.objects if o.get('studio')]: bpy.data.objects.remove(o)
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'METAL'; pr.get_devices()
        for d in pr.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('gpu', e)
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 8; sc.cycles.glossy_bounces = 6; sc.cycles.transparent_max_bounces = 12; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    w, h = [int(v) for v in res.split('x')]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.image_settings.file_format = 'PNG'
    try:
        sc.view_settings.view_transform = 'AgX'
        for lk in ('AgX - Punchy', 'AgX - High Contrast', 'Punchy'):
            try: sc.view_settings.look = lk; break
            except Exception: pass
    except Exception: pass
    # the sky: a studio-street gradient (dark ground, a hot horizon band, a cool sky darkening up) - the paint's contrast
    wd = bpy.data.worlds.new('studio'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree
    for nd in list(nt.nodes): nt.nodes.remove(nd)
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange')
    ramp = nt.nodes.new('ShaderNodeValToRGB'); bg = nt.nodes.new('ShaderNodeBackground'); out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
    nt.links.new(mr.outputs['Result'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bg.inputs['Color']); nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
    cr = ramp.color_ramp; cr.interpolation = 'EASE'
    stops = [(0.0, (0.002, 0.002, 0.002)), (0.488, (0.004, 0.004, 0.004)), (0.498, (0.06, 0.055, 0.05)), (0.502, (1.0, 0.97, 0.92)),
             (0.508, (0.12, 0.13, 0.16)), (0.56, (0.02, 0.022, 0.03)), (1.0, (0.006, 0.007, 0.01))]
    if look == 'street':
        # night after rain: a near-black sky, a low sodium glow on the horizon
        stops = [(0.0, (0.001, 0.001, 0.001)), (0.48, (0.004, 0.0035, 0.003)), (0.497, (0.03, 0.022, 0.014)), (0.503, (0.16, 0.11, 0.06)),
                 (0.515, (0.04, 0.035, 0.04)), (0.6, (0.008, 0.010, 0.016)), (1.0, (0.002, 0.003, 0.006))]
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]:
        e = cr.elements.new(p); e.color = (*c, 1)
    bg.inputs['Strength'].default_value = 1.0
    # the lights: a big soft key overhead (the long white stripe on the hood and the roof), a long low strip down the near
    # side (the line along the doors), a rim from behind; each seen in the paint, none by the camera
    def area(name, size, loc, rot, energy, color=(1, 1, 1), diffuse=False):
        # (a black car is lit by what it reflects: the softboxes are seen in the paint, the chrome and the glass, and light
        # nothing else, so the floor stays dark and the body reads black; one diffuse fill shows the tyres and the street)
        ld = bpy.data.lights.new(name, 'AREA'); ld.shape = 'RECTANGLE'; ld.size, ld.size_y = size; ld.energy = energy; ld.color = color
        lo = bpy.data.objects.new(name, ld); lo.location = loc; lo.rotation_euler = rot; sc.collection.objects.link(lo); lo['studio'] = 1
        for k, v in (('visible_camera', False), ('visible_diffuse', diffuse), ('visible_transmission', False), ('visible_volume_scatter', False)):
            try: setattr(lo, k, v)
            except Exception: pass
        return lo
    if look == 'street':
        area('key', (0.6, 8.0), (0.2, 0.3, 5.0), (0, 0, 0), 700, (0.95, 0.97, 1.0))
        area('strip_L', (0.25, 10.0), (4.2, 0.0, 1.5), (0, math.radians(90), 0), 650, (0.95, 0.97, 1.0))
        area('strip_L2', (0.4, 10.0), (3.4, 0.0, 3.2), (0, math.radians(50), 0), 500, (0.85, 0.9, 1.0))
        area('rim', (5.0, 0.8), (0.0, 7.0, 2.2), (math.radians(-75), 0, 0), 600, (0.6, 0.75, 1.0))
        area('fill', (6.0, 6.0), (2.5, -3.0, 6.0), (math.radians(25), math.radians(15), 0), 220, (1.0, 0.9, 0.75), diffuse=True)
        # sodium street lamps down the block, seen
        em = bpy.data.materials.new('sodium'); b = principled(em); set_in(b, 'Emission Color', (1.0, 0.55, 0.18, 1)); set_in(b, 'Emission Strength', 40.0); set_in(b, 'Base Color', (0, 0, 0, 1))
        for k, (x, y) in enumerate(((-3.6, -14), (-3.6, -2), (-3.6, 10), (-3.6, 22), (6.5, 4), (6.5, 16))):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.18, location=(x, y, 6.0)); o = bpy.context.active_object; o.data.materials.append(em); o['studio'] = 1
            pl = bpy.data.lights.new('sod', 'POINT'); pl.energy = 900; pl.color = (1.0, 0.6, 0.25); pl.shadow_soft_size = 0.2
            po = bpy.data.objects.new('sod', pl); po.location = (x, y, 5.8); sc.collection.objects.link(po); po['studio'] = 1
    else:
        area('key', (2.2, 7.5), (0.4, 0.1, 5.2), (0, 0, 0), 2400, (1.0, 0.98, 0.95))
        area('strip_L', (0.35, 9.0), (4.6, 0.0, 1.55), (0, math.radians(90), 0), 900)
        area('strip_L2', (0.25, 9.0), (3.8, 0.0, 3.6), (0, math.radians(55), 0), 500)
        area('strip_R', (0.4, 9.0), (-4.6, 0.0, 1.7), (0, math.radians(-90), 0), 500)
        area('rim', (4.0, 1.5), (0.0, 6.5, 2.6), (math.radians(-70), 0, 0), 900, (0.9, 0.95, 1.0))
        area('front', (4.0, 1.2), (0.0, -6.5, 2.2), (math.radians(70), 0, 0), 500)
        area('fill', (3.0, 3.0), (1.6, -1.4, 4.5), (math.radians(20), math.radians(15), 0), 260, (1.0, 0.98, 0.95), diffuse=True)
    # the street: dark fine-grained asphalt, a lane line, a kerb and pavement behind
    gm = bpy.data.materials.new('asphalt'); b = principled(gm)
    nt = gm.node_tree; tx = nt.nodes.new('ShaderNodeTexNoise'); tx.inputs['Scale'].default_value = 260; tx.inputs['Detail'].default_value = 8
    cr2 = nt.nodes.new('ShaderNodeValToRGB'); cr2.color_ramp.elements[0].color = (0.005, 0.005, 0.006, 1); cr2.color_ramp.elements[1].color = (0.016, 0.016, 0.015, 1)
    nt.links.new(tx.outputs['Fac'], cr2.inputs['Fac']); nt.links.new(cr2.outputs['Color'], b.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.55; rr.inputs['To Max'].default_value = 0.85
    if look == 'street':
        # wet: broad puddles (a large noise) mirror-smooth, the rest a damp sheen; darker
        pud = nt.nodes.new('ShaderNodeTexNoise'); pud.inputs['Scale'].default_value = 0.6; pud.inputs['Detail'].default_value = 3
        rr.inputs['To Min'].default_value = 0.02; rr.inputs['To Max'].default_value = 0.42
        mr2 = nt.nodes.new('ShaderNodeMapRange'); mr2.inputs['From Min'].default_value = 0.42; mr2.inputs['From Max'].default_value = 0.58
        nt.links.new(pud.outputs['Fac'], mr2.inputs['Value']); nt.links.new(mr2.outputs['Result'], rr.inputs['Value'])
        cr2.color_ramp.elements[0].color = (0.006, 0.006, 0.007, 1); cr2.color_ramp.elements[1].color = (0.02, 0.02, 0.02, 1)
    else:
        nt.links.new(tx.outputs['Fac'], rr.inputs['Value'])
    nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; nt.links.new(tx.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0)); g = bpy.context.active_object; g.name = 'ground'; g.data.materials.append(gm); g['studio'] = 1
    lm = bpy.data.materials.new('lane'); b = principled(lm); set_in(b, 'Base Color', (0.7, 0.68, 0.6, 1)); set_in(b, 'Roughness', 0.6)
    for k in range(-6, 7):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(2.35, k * 3.0, 0.002)); p = bpy.context.active_object; p.scale = (0.06, 0.9, 1); p.data.materials.append(lm); p['studio'] = 1
    cm = bpy.data.materials.new('concrete'); b = principled(cm); set_in(b, 'Base Color', (0.22, 0.215, 0.20, 1)); set_in(b, 'Roughness', 0.85)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-2.6 - 2.0, 0, 0.075)); k_ = bpy.context.active_object; k_.scale = (4.0, 60, 0.15); k_.data.materials.append(cm); k_['studio'] = 1

def cam(name, loc, target, lens, dof=None):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new(name); cd.lens = lens; co = bpy.data.objects.new(name, cd); sc.collection.objects.link(co)
    co.location = loc
    d = Vector(target) - Vector(loc); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if dof:
        cd.dof.use_dof = True; cd.dof.focus_distance = d.length; cd.dof.aperture_fstop = dof
    return co

SHOTS = {
    'front34': ((4.3, -5.6, 1.15), (0.05, -0.35, 0.55), 38, None),
    'side':    ((9.6, 0.10, 0.78), (0.0, 0.10, 0.62), 55, None),
    'rear34':  ((-4.2, 5.9, 1.30), (0.0, 0.40, 0.55), 38, None),
    'wheel':   ((1.95, -2.35, 0.38), (0.80, -1.40, 0.30), 55, 2.8),
    'top34':   ((5.5, -6.5, 3.4), (0.0, 0.0, 0.5), 50, None),
    'hero':    ((3.3, -5.3, 0.62), (0.15, -0.55, 0.62), 32, None),
    'rear':    ((0.0, 9.6, 0.95), (0.0, 0.0, 0.62), 45, None),
}

def render(prefix, names, outdir, samples, res):
    os.makedirs(outdir, exist_ok=True)
    out = []; cur = None
    for nm in sorted(names, key=lambda n: n == 'hero'):
        look = 'street' if nm == 'hero' else 'studio'
        if look != cur: studio(samples, res, look); cur = look
        loc, tgt, lens, dof = SHOTS[nm]
        c = cam('cam_' + nm, loc, tgt, lens, dof); c['studio'] = 1; bpy.context.scene.camera = c
        p = os.path.join(outdir, f'{prefix}-{nm}.png'); bpy.context.scene.render.filepath = p
        t0 = time.time(); bpy.ops.render.render(write_still=True); out.append((p, round(time.time() - t0, 1)))
        print('RENDER', p, out[-1][1])
    return out

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    log = {}
    rdir = OPT.get('render'); samples = int(OPT.get('samples', '128')); res = OPT.get('res', '1920x1080')
    prefix = OPT.get('prefix', 'coupe'); shots = OPT.get('shots', 'front34,side,rear34,wheel').split(',')
    phone_shots = OPT.get('phone_shots', 'front34').split(',')
    for v in VARIANTS:
        t0 = time.time()
        build(v)
        r = finish(os.path.join(OUT, f'doug-coupe-{v}.raw.glb'))
        r['secs'] = round(time.time() - t0, 1)
        log[v] = r
        print('VEHICLE', v, json.dumps({k: r[k] for k in ('tris', 'draws', 'bytes', 'secs')}), json.dumps(r['parts']))
        if rdir and v == 'desk': log[v]['renders'] = render(prefix, shots, rdir, samples, res)
        if rdir and v == 'phone' and phone_shots != ['']: log[v]['renders'] = render(prefix + '-phone', phone_shots, rdir, samples, res)
    with open(os.path.join(OUT, 'build-log.json'), 'a') as f: f.write(json.dumps(log) + '\n')
