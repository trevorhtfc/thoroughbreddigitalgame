# The racegoers of the real-surfaces look (26 Dec 2026; owner: "I think the crowd is the big low point at the moment still").
# From people_natural.py (set 13), with: a face (brow, sockets, nose, eyes, mouth: small and plain), hair on every head,
# hats a third smaller with curled or tipped brims, flowers and feathers, sixteen people in place of ten, and things to do:
# a racecard held up, field glasses, clapping, a hat waved, arms folded. Ladies' dresses are their own material (fig_frock), so
# prints go on dresses and tweeds on coats. Everything on the head is named *_h: the race view turns heads to follow the horses.
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

REPO_ = os.environ.get("REPO", os.path.abspath("."))
exec(open(os.path.join(REPO_, "tools/blender/build_crowd_clay.py")).read().split("# ---------------------------------------------------------------------------------------- the figure")[0])
EXTRA = {"fig_lip": "#b06a5c", "fig_frock": "#b8a0c0", "fig_shirt": "#f2efe8", "fig_shoe": "#1d1b1a", "fig_grey": "#70727a", "fig_stone": "#d9d0ba", "fig_suit": "#333845"}
for n_, h_ in EXTRA.items():
    MATS.append(n_); m_ = bpy.data.materials.new(n_); m_.use_nodes = True
    m_.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb(h_)
    m_.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
    MAT[n_] = m_
# _h: on the head. _cr, _cl: the right and left arm of somebody clapping. _w: an arm waving. The race view moves each by its name.
for n_ in list(MATS):
    for x_ in ("_h", "_cr", "_cl", "_w"): MATS.append(n_ + x_); m_ = MAT[n_].copy(); m_.name = n_ + x_; MAT[n_ + x_] = m_
Fig.hd = False; Fig.sfx = ""
_F = Fig.F
Fig.F = lambda self, vs, mat: _F(self, vs, mat + ("_h" if self.hd else self.sfx))


def tube(F, ctrl, n, mat, per=3, cap0=True, cap1=True, ref=(0, 1, 0)):
    """A soft tube through control points (x, y, z, ra, rb): ra is its half-width across, rb its half-depth along
    'ref' (front to back for a limb). Rounded ends."""
    pts = spline(ctrl, per)
    P = [Vector(p[:3]) for p in pts]
    rows, u = [], None
    for i, p in enumerate(pts):
        T = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        base = u if u is not None else Vector(ref)
        uu = base - T * base.dot(T)
        if uu.length < 1e-5: uu = Vector((1, 0, 0)) - T * T.x
        u = uu.normalized(); r = u.cross(T)
        rows.append((P[i], T, u, r, p[3], p[4], [F.V(P[i] + r * (p[3] * math.sin(a)) + u * (p[4] * math.cos(a))) for a in (2 * math.pi * k / n for k in range(n))]))
    for a, b in zip(rows, rows[1:]):
        for k in range(n):
            j = (k + 1) % n
            F.F((a[6][k], a[6][j], b[6][j], b[6][k]), mat)
    for end, row, want in ((0, rows[0], cap0), (1, rows[-1], cap1)):
        if not want: continue
        Pc, T, u, r, ra, rb, vs = row
        d = -T if end == 0 else T; rm = min(ra, rb)
        mid = [F.V(Pc + d * rm * 0.55 + r * (ra * 0.75 * math.sin(a)) + u * (rb * 0.75 * math.cos(a))) for a in (2 * math.pi * k / n for k in range(n))]
        pole = F.V(Pc + d * rm * 0.9)
        for k in range(n):
            j = (k + 1) % n
            F.F((vs[k], vs[j], mid[j], mid[k]), mat); F.F((mid[k], mid[j], pole), mat)


def frame(d, side=(1, 0, 0)):
    """A matrix whose z runs along d and whose x stays as near 'side' as it can."""
    z = Vector(d).normalized(); x = Vector(side) - z * Vector(side).dot(z)
    if x.length < 1e-4: x = Vector((0, 1, 0)) - z * z.y
    x.normalize(); y = z.cross(x)
    m = Matrix.Identity(4)
    for i in range(3): m[i][0], m[i][1], m[i][2] = x[i], y[i], z[i]
    return m


# arms, right side, relative to the shoulder (x out, y forwards, z up): elbow, wrist
ARMS = {
    "down": [(0.035, -0.012, -0.30), (0.03, 0.045, -0.565)],
    "pocket": [(0.075, -0.045, -0.27), (0.0, 0.03, -0.49)],
    "hip": [(0.14, -0.05, -0.235), (0.0, 0.025, -0.43)],
    "card": [(0.03, 0.07, -0.285), (-0.085, 0.27, -0.2)],
    "glass": [(0.04, 0.06, -0.285), (-0.03, 0.255, -0.14)],
    "clasp": [(0.045, 0.04, -0.295), (-0.165, 0.15, -0.47)],
    "bag": [(0.03, 0.03, -0.295), (-0.03, 0.225, -0.3)],
    "wave": [(0.12, 0.07, 0.13), (0.09, 0.13, 0.40)],
    "binos": [(0.10, 0.17, -0.15), (-0.105, 0.17, 0.205)],
    "clap": [(0.07, 0.07, -0.255), (-0.135, 0.27, -0.11)],
    "fold": [(0.06, 0.05, -0.27), (-0.235, 0.165, -0.215)],
    "chest": [(0.05, 0.05, -0.285), (-0.10, 0.17, -0.06)],
    "back": [(0.05, -0.06, -0.29), (-0.11, -0.13, -0.47)],
}


_hat = hat
def hat2(F, kind, z, n, lite=False, var={}, lady=False):
    """The hats, a third smaller, their brims shaped: rolled at the sides (top hat, bowler), snapped (trilby), tipped and waved (ladies')."""
    if kind == "none": return
    wide = {"wide": 0.74, "picture": 0.66, "top": 0.93, "boater": 0.93, "bowler": 0.95, "trilby": 0.92}.get(kind, 1.0) * var.get("wide", 1.0)
    base = {"saucer": "boater", "pillbox": "boater"}.get(kind, kind)
    before = set(F.bm.verts)
    tip = var.get("tip", (0.0, 0.0))
    F.push(Matrix.Translation((0, 0, z)) @ Matrix.Rotation(tip[0], 4, "X") @ Matrix.Rotation(tip[1], 4, "Y"))
    if kind == "saucer":
        F.lathe([(0.0, 0, 0), (0.0, 0.085, 0.085), (-0.004, 0.158, 0.15), (0.004, 0.165, 0.157), (0.012, 0.156, 0.148), (0.012, 0.085, 0.08), (0.032, 0.07, 0.066), (0.038, 0.0, 0.0)], n, ["fig_hat"] * 5 + ["fig_trim", "fig_hat"])
    elif kind == "pillbox":
        F.lathe([(-0.012, 0, 0), (-0.012, 0.082, 0.078), (0.034, 0.084, 0.08), (0.044, 0.076, 0.072), (0.046, 0, 0)], n, "fig_hat")
    else:
        n0 = len(F.bm.faces)
        _hat(F, base, 0.0, n, s=0.88 if not lady else 0.86, tall=0.95, wide=wide, brim=0.7, lite=lite)
    if kind == "top":                                                             # (a dark silk band, so the waistcoat's colour can be a pale one)
        F.bm.faces.ensure_lookup_table()
        for f in F.bm.faces[n0:]:
            if MATS[f.material_index] == "fig_trim_h": f.material_index = MATS.index("fig_shoe_h")
    inv = F.stack[-1].inverted(); fw = F.stack[-1]
    rc = 0.092
    for v in F.bm.verts:
        if v in before: continue
        p = inv @ v.co; rr = math.hypot(p.x, p.y)
        if rr > rc * 1.12 and p.z < 0.03 and kind not in ("cloche", "fascinator", "pillbox"):
            t = min(1.0, (rr - rc) / 0.07); sx, sy = p.x / rr, p.y / rr
            if kind == "top": p.z += 0.026 * t * sx * sx - 0.010 * t * sy * sy
            elif kind == "bowler": p.z += 0.022 * t * sx * sx - 0.004 * t
            elif kind == "trilby": p.z += -0.024 * t * max(sy, 0) + 0.016 * t * max(-sy, 0) + 0.008 * t * sx * sx
            elif kind in ("wide", "picture", "saucer"):
                a = math.atan2(p.x, p.y); p.z += t * (0.016 * math.sin(2 * a + 0.6) - 0.018 + 0.010 * math.sin(3 * a + 2.0))
            v.co = fw @ p
        elif kind == "trilby" and p.z > 0.055:                                    # the pinch in the crown
            p.x *= 0.80 if p.y > 0 else 0.92; p.z -= 0.014 * max(0.0, 1 - abs(p.x) / 0.05); v.co = fw @ p
    if lady and not lite and kind in ("wide", "picture", "saucer", "boater", "cloche"):   # flowers at the side of the crown
        sd = var.get("flower", 1)
        for k, (a, q) in enumerate(((0.5, 0.026), (0.95, 0.03), (1.4, 0.024))):
            rr = 0.098 if kind != "cloche" else 0.112
            F.egg((sd * rr * math.sin(a), rr * math.cos(a), 0.018), q, q, q * 0.85, 6, 3, "fig_trim" if k != 1 else "fig_shirt")
    if kind in ("fascinator", "saucer") and not lite:                             # a curl of feather
        tube(F, [(0.05, -0.02, 0.02, 0.012, 0.004), (0.10, -0.06, 0.12, 0.016, 0.004), (0.06, -0.14, 0.17, 0.012, 0.003), (0.0, -0.19, 0.14, 0.004, 0.002)], 4, "fig_trim", per=2)
    F.pop()


def person(var):
    lady = var["lady"]
    n, nl = var.get("_n", 18), var.get("_nl", 12)
    global PER
    PER = var.get("_per", 3)                     # points between control points along the body and limbs
    far = var.get("_far", False)
    F = Fig(n)
    S = var.get("h", 1.0)
    F.push(Matrix.Scale(S, 4))
    lean = var.get("lean", 0.0)                  # weight on one leg: the hips go that way
    M, K, SH, SK_, HA = "fig_frock" if lady else "fig_main", "fig_skin", "fig_shirt", "fig_skin", "fig_hair"
    T = "fig_trim"

    if not lady:
        kind = var["outfit"]                     # morning | suit | blazer
        trou = {"morning": "fig_grey", "suit": "fig_suit", "blazer": "fig_stone"}[kind]
        # legs: hip, knee, ankle; the leg without the weight is a little bent and its foot turned out
        for sx in (-1, 1):
            free = (sx * lean < 0) and abs(lean) > 0
            hip = Vector((sx * 0.092 + lean * 0.02, 0.0, 0.93))
            knee = Vector((sx * 0.1 + lean * 0.01 + (sx * 0.015 if free else 0), 0.035 if free else 0.005, 0.51))
            ank = Vector((sx * 0.105 + (sx * 0.04 if free else 0), 0.03 if free else 0.0, 0.085))
            tube(F, [(*hip, 0.094, 0.104), (*((hip + knee) / 2), 0.088, 0.096), (*knee, 0.076, 0.082), (*((knee + ank) / 2 + Vector((0, -0.008, 0))), 0.07, 0.076), (*ank, 0.066, 0.074), (ank.x, ank.y + 0.012, 0.05, 0.068, 0.08)], nl, trou, per=1 if far else PER, cap0=True, cap1=True)
            toe = 0.16 + (0.3 if free else 0.0)
            F.push(Matrix.Translation((ank.x, ank.y, 0)) @ Matrix.Rotation(-sx * toe, 4, "Z"))
            if far: tube(F, [(0, -0.03, 0.04, 0.045, 0.04), (0, 0.16, 0.03, 0.045, 0.026)], 4, "fig_shoe", per=1, cap0=False, ref=(0, 0, 1))   # far off: a simple block of a shoe
            else: tube(F, [(0, -0.075, 0.04, 0.04, 0.036), (0, 0.0, 0.045, 0.047, 0.042), (0, 0.1, 0.036, 0.05, 0.033), (0, 0.185, 0.026, 0.04, 0.022)], nl, "fig_shoe", per=PER, ref=(0, 0, 1))
            F.pop()
        F.egg((lean * 0.02, -0.022, 0.91), 0.170, 0.100, 0.11, n, 3 if far else 5, trou)
        # the jacket
        z0 = 0.94 if kind == "morning" else 0.8
        ctrl = [(z0, 0.176, 0.12), (z0 + 0.03, 0.184, 0.126), (0.98, 0.176, 0.121), (1.08, 0.166, 0.115), (1.22, 0.18, 0.123),
                (1.34, 0.2, 0.127), (1.41, 0.214, 0.118), (1.455, 0.2, 0.1), (1.49, 0.13, 0.082), (1.512, 0.08, 0.068), (1.528, 0.058, 0.06)]
        ctrl = [c for c in ctrl if c[0] >= z0]
        if kind == "morning": ctrl = [(z0, 0.182, 0.122), (z0 + 0.03, 0.180, 0.123)] + [c for c in ctrl if c[0] > z0 + 0.05]
        if kind != "morning": ctrl = [(z, a * (1.13 if z < 0.9 else 1.10 if z < 1.0 else 1.03 if z < 1.1 else 1), b * (1.16 if z < 0.9 else 1.12 if z < 1.0 else 1.04 if z < 1.1 else 1)) for z, a, b in ctrl]    # (the jacket hangs outside the trousers)
        body = spline(ctrl, 1 if far else PER)
        F.push(Matrix.Translation((lean * 0.012, 0, 0)))
        F.lathe([(z0 - 0.012, 0, 0)] + body, n, M, cap1=True)
        def surf(z):
            for a, b in zip(body, body[1:]):
                if a[0] <= z <= b[0]:
                    t = (z - a[0]) / max(1e-6, b[0] - a[0])
                    return a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t
            return body[-1][1], body[-1][2]
        def front(x, z, out=0.0):
            rx, ry = surf(z)
            return (x, ry * math.sqrt(max(0.0, 1 - (x / rx) ** 2)) + out, z)
        if kind == "morning":
            F.pillow(surf, 1.0, 1.33, 0.07, T, thick=0.006, rows=4 if far else 7, cols=4 if far else 6)               # the waistcoat in the cut-away front
            F.pillow(surf, 1.27, 1.475, 0.055, SH, thick=0.012, rows=4 if far else 7, cols=4 if far else 6)            # shirt
            if not far: tube(F, [(*front(0, 1.465, 0.014), 0.02, 0.008), (*front(0, 1.38, 0.016), 0.026, 0.009), (*front(0, 1.3, 0.014), 0.02, 0.007)], 6, "fig_grey", per=2)
            tube(F, [(0, -0.05, 1.03, 0.182, 0.09), (0, -0.07, 0.9, 0.192, 0.08), (0, -0.09, 0.7, 0.168, 0.052), (0, -0.1, 0.53, 0.132, 0.03)], n, M, per=1 if far else PER)   # tails
            lap = (1.47, 1.3, 0.05)
        else:
            F.pillow(surf, 1.2, 1.475, 0.06, SH, thick=0.006, rows=4 if far else 7, cols=4 if far else 6)
            if not far: tube(F, [(*front(0, 1.465, 0.01), 0.016, 0.007), (*front(0, 1.36, 0.012), 0.021, 0.007), (*front(0, 1.24, 0.01), 0.024, 0.006)], 6, T, per=2)
            lap = (1.47, 1.21, 0.06)
        if not far:
            for sx in (-1, 1):                                                  # lapels down the edges of the V
                tube(F, [(*front(sx * lap[2], lap[0], 0.004), 0.02, 0.008), (*front(sx * lap[2] * 0.62, (lap[0] + lap[1]) / 2, 0.006), 0.024, 0.009), (*front(sx * 0.01, lap[1], 0.004), 0.014, 0.007)], 6, M, per=2)
            F.egg(front(0.098, 1.375, 0.008), 0.017, 0.012, 0.017, 6, 3, "fig_trim" if kind != "morning" else SH)         # a flower in the buttonhole
            F.ring(1.515, 0.05, 0.054, 0.013, n, SH, m=4, cy=0.004)            # shirt collar
        F.pop()
        sh, shz, ak = 0.178, 1.405, 1.0
        r_arm = (0.056, 0.049, 0.041); sleeve = "long"
        neck0, chin = 1.5, 1.543
        hs = 1.07
    else:
        hem = var.get("hem", 0.42); cut = var.get("cut", "aline")
        # legs and shoes below the hem
        for sx in (-1, 1):
            free = (sx * lean < 0) and abs(lean) > 0
            x = sx * 0.07 + lean * 0.015 + (sx * 0.03 if free else 0)
            y = 0.03 if free else 0.0
            if hem < 0.6:
                tube(F, [(sx * 0.08, 0.0, 0.62, 0.062, 0.064), (x * 0.95, y * 0.6, 0.47, 0.05, 0.052), (x, y - 0.012, 0.33, 0.047, 0.05), (x, y, 0.16, 0.034, 0.037), (x, y, 0.08, 0.03, 0.034)][::2 if far else 1], nl, K, per=1 if far else PER, cap0=not far, cap1=not far)
            F.push(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(-sx * (0.12 + (0.3 if free else 0)), 4, "Z"))
            if far: tube(F, [(0, -0.03, 0.05, 0.03, 0.03), (0, 0.13, 0.025, 0.032, 0.02)], 4, "fig_stone", per=1, cap0=False, ref=(0, 0, 1))
            else: tube(F, [(0, -0.055, 0.075, 0.026, 0.024), (0, 0.02, 0.052, 0.034, 0.028), (0, 0.1, 0.03, 0.037, 0.022), (0, 0.155, 0.02, 0.026, 0.016)], max(6, nl - 2), "fig_stone", per=PER, ref=(0, 0, 1))
            if not far: tube(F, [(0, -0.058, 0.07, 0.012, 0.012), (0, -0.062, 0.008, 0.009, 0.009)], 5, "fig_stone", per=1)
            F.pop()
        hemr = {"aline": (0.235, 0.205), "tea": (0.27, 0.235), "pencil": (0.168, 0.125), "long": (0.265, 0.235)}[cut]
        midz = hem + (0.88 - hem) * 0.55
        ctrl = [(hem, hemr[0] * 0.985, hemr[1] * 0.985, 0, 0), (hem + 0.02, hemr[0], hemr[1], 0, 0),
                (midz, (hemr[0] + 0.178) / 2 * (0.94 if cut != "pencil" else 1.02), (hemr[1] + 0.13) / 2 * (0.94 if cut != "pencil" else 1.02), 0, -0.004),
                (0.88, 0.178, 0.13, 0, -0.006), (0.97, 0.15, 0.108, 0, -0.002), (1.03, 0.127, 0.097, 0, 0.0), (1.1, 0.136, 0.106, 0, 0.004),
                (1.2, 0.156, 0.122, 0, 0.014), (1.275, 0.16, 0.11, 0, 0.008), (1.315, 0.156, 0.094, 0, 0.0)]
        body = spline(ctrl, 1 if far else PER)
        mats = [T if 1.0 < (a[0] + b[0]) / 2 < 1.06 else M for a, b in zip(body, body[1:])]
        F.push(Matrix.Translation((lean * 0.012, 0, 0)))
        rows_ = F.lathe([(hem + 0.004, 0, 0)] + body, n, [M] + mats, cap1=True)
        if not far and cut != "pencil":                                             # the skirt falls in folds
            c_ = F.stack[-1] @ Vector((0, 0, 0))
            for ro, bz in zip(rows_[1:], body):
                t = max(0.0, min(1.0, (0.86 - bz[0]) / (0.86 - hem)))
                for v in ro:
                    a = math.atan2(v.co.x - c_.x, v.co.y - c_.y); q = 1 + 0.105 * t * math.cos(5 * a + var.get("turn", 0) * 9)
                    v.co.x = c_.x + (v.co.x - c_.x) * q; v.co.y = c_.y + (v.co.y - c_.y) * q
        neckline = var.get("neck", "open")
        top = K if neckline == "open" else M
        F.lathe([(1.25, 0, 0)] + spline([(1.27, 0.152, 0.088), (1.315, 0.172, 0.088), (1.35, 0.15, 0.078), (1.375, 0.085, 0.062), (1.39, 0.05, 0.05), (1.4, 0.045, 0.048)], 1 if far else PER), n, top, cap1=True)
        F.pop()
        sh, shz, ak = 0.15, 1.305, 0.9
        r_arm = (0.043, 0.035, 0.028); sleeve = var.get("sleeve", "short")
        neck0, chin = 1.385, 1.432
        hs = 1.0

    # arms: shoulder, elbow, wrist; the sleeve, a cuff, a hand
    poses = var.get("arms", ("down", "down"))
    pa = 1 if far else PER
    for side, pose in ((1, poses[0]), (-1, poses[1])):
        F.sfx = {"clap": "_cr" if side > 0 else "_cl", "wave": "_w"}.get(pose, "")
        Sh = Vector((side * sh + lean * 0.012, 0.0, shz))
        e, w = (Vector((side * x * ak, y * ak, z * ak)) + Sh for x, y, z in ARMS[pose])
        if pose == "clasp": w.x = side * 0.035 + lean * 0.012
        el = Sh.lerp(e, 0.5); fo = e.lerp(w, 0.5)
        full = [(*Sh, r_arm[0], r_arm[0] * 1.04), (*el, r_arm[0] * 0.9, r_arm[0] * 0.94), (*e, r_arm[1], r_arm[1]), (*fo, (r_arm[1] + r_arm[2]) / 2, (r_arm[1] + r_arm[2]) / 2), (*w, r_arm[2], r_arm[2])]
        if lady and sleeve == "short":
            tube(F, full, nl, K, per=pa)
            tube(F, [(*Sh, r_arm[0] * 1.07, r_arm[0] * 1.1), (*Sh.lerp(e, 0.3), r_arm[0] * 1.06, r_arm[0] * 1.08), (*Sh.lerp(e, 0.5), r_arm[0] * 1.05, r_arm[0] * 1.06)], nl, M, per=1 if far else 2)
        elif lady and sleeve == "none":
            tube(F, full, nl, K, per=pa)
        else:
            tube(F, full, nl, M, per=pa)
        d = (w - e).normalized()
        if pose == "pocket": continue                 # the hand is in the pocket
        if not lady and not far: tube(F, [(*(w + d * 0.012), r_arm[2] * 0.93, r_arm[2] * 0.93), (*(w + d * 0.045), r_arm[2] * 0.9, r_arm[2] * 0.9)], nl, SH, per=1)
        hl = 0.085 * (0.88 if lady else 1.0)
        side_ax = (1, 0, 0) if abs(d.x) < 0.75 else (0, 1, 0)
        if not far:
            F.push(Matrix.Translation(w + d * (hl * 0.92 + (0.02 if not lady else 0.0))) @ frame(d, side_ax))
            F.egg((0, 0, 0), 0.021 * (0.85 if lady else 1), 0.043 * (0.85 if lady else 1), hl, max(6, nl - 2), 4, K)
            F.pop()
        hc = w + d * hl
        if far: continue
        if pose == "card":
            F.push(Matrix.Translation((hc.x, hc.y + 0.035, hc.z + 0.085)) @ Matrix.Rotation(-0.45, 4, "X"))
            F.lathe([(-0.085, 0.058, 0.004), (-0.08, 0.06, 0.006), (0.08, 0.06, 0.006), (0.085, 0.058, 0.004)], 4, SH, phase=0.5)
            F.pop()
        if pose == "wave":
            if var.get("inhand") == "hat":
                F.push(Matrix.Translation(hc + Vector((0, 0.02, 0.05))) @ Matrix.Rotation(0.5, 4, "X") @ Matrix.Rotation(-0.35, 4, "Y")); _hat(F, "top", 0.0, n, s=0.88, tall=0.95, wide=0.93, brim=0.7); F.pop()
            else:
                F.push(Matrix.Translation(hc + Vector((0, 0.01, 0.07))) @ Matrix.Rotation(-0.25, 4, "X") @ Matrix.Rotation(0.35, 4, "Z"))
                F.lathe([(-0.085, 0.052, 0.004), (-0.08, 0.054, 0.006), (0.08, 0.054, 0.006), (0.085, 0.052, 0.004)], 4, SH, phase=0.5); F.pop()
        if pose == "binos" and side > 0:
            for sx in (-1, 1): tube(F, [(sx * 0.031, 0.115, 1.672, 0.017, 0.017), (sx * 0.033, 0.16, 1.672, 0.02, 0.02), (sx * 0.036, 0.215, 1.674, 0.026, 0.026)], 7, "fig_shoe", per=1, ref=(0, 0, 1))
        if pose == "glass":
            F.lathe([(hc.z + 0.01, 0, 0, hc.x, hc.y + 0.03), (hc.z + 0.012, 0.012, 0.012, hc.x, hc.y + 0.03), (hc.z + 0.09, 0.006, 0.006, hc.x, hc.y + 0.03), (hc.z + 0.1, 0.026, 0.026, hc.x, hc.y + 0.03), (hc.z + 0.16, 0.032, 0.032, hc.x, hc.y + 0.03), (hc.z + 0.162, 0, 0, hc.x, hc.y + 0.03)], 6, SH)
        if pose == "bag":
            F.push(Matrix.Translation((hc.x - side * 0.02, hc.y + 0.02, hc.z - 0.12)))
            tube(F, [(-0.1, 0, 0, 0.07, 0.035), (0, 0, 0.01, 0.085, 0.04), (0.1, 0, 0, 0.07, 0.035)], 8, T, per=2, ref=(0, 1, 0))
            F.pop()

    # neck and head
    F.sfx = ""
    cxh = lean * 0.012
    tube(F, [(cxh, 0.0, neck0 - 0.03, 0.05 * hs, 0.052 * hs), (cxh, 0.008, chin + 0.03, 0.047 * hs, 0.05 * hs)], nl, K, per=1)
    tilt, turn = var.get("tilt", (0.0, 0.0)), var.get("turn", 0.0)
    F.hd = True
    F.push(Matrix.Translation((cxh, 0.012, chin)) @ Matrix.Rotation(turn * 0.5, 4, "Z") @ Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[1], 4, "Y") @ Matrix.Scale(hs, 4))
    jaw = 1.0 if not lady else 0.92
    ctrl = [(0.0, 0.018 * jaw, 0.026, 0, 0.050), (0.014, 0.034 * jaw, 0.044, 0, 0.032), (0.04, 0.051 * jaw, 0.066, 0, 0.012), (0.075, 0.062, 0.083, 0, 0.002), (0.105, 0.068, 0.089, 0, -0.002), (0.125, 0.071, 0.092, 0, -0.004),
            (0.165, 0.074, 0.096, 0, -0.008), (0.2, 0.066, 0.086, 0, -0.012), (0.225, 0.042, 0.056, 0, -0.014)]
    capped = var["hat"] in ("top", "boater", "bowler", "trilby", "wide", "picture", "cloche")
    if capped: ctrl = ctrl[:6] + [(0.160, 0.069, 0.088, 0, -0.008), (0.172, 0.052, 0.066, 0, -0.012), (0.176, 0.03, 0.04, 0, -0.014)]      # (the crown of the head stays inside the hat)
    nh = 6 if far else 16
    if far: ctrl = [ctrl[0], ctrl[2], ctrl[4], ctrl[6], ctrl[8]]
    else: ctrl = ctrl[:3] + [(0.056, 0.057 * jaw, 0.076, 0, 0.006)] + ctrl[3:4] + [(0.09, 0.065, 0.086, 0, 0.0)] + ctrl[4:5] + [(0.117, 0.070, 0.091, 0, -0.003)] + [(0.134, 0.072, 0.0925, 0, -0.005), (0.148, 0.073, 0.0925 if capped else 0.095, 0, -0.006)] + ctrl[6:]
    rows_ = F.lathe([(-0.003, 0, 0, 0, 0.052)] + ctrl + [(0.178 if capped else 0.236, 0, 0, 0, -0.014)], nh, K)
    fy = lambda x, z: next((a[4] + (b[4] - a[4]) * t + (a[2] + (b[2] - a[2]) * t) * math.sqrt(max(0.0, 1 - (x / (a[1] + (b[1] - a[1]) * t)) ** 2)) for a, b in zip(ctrl, ctrl[1:]) for t in [(z - a[0]) / (b[0] - a[0])] if 0 <= t <= 1), 0.08)
    if not far:
        inv, fw = F.stack[-1].inverted(), F.stack[-1]; g = lambda d: math.exp(-d)
        def push_in(x, z):                                                        # the face's shape: sockets, brow, cheeks, lips, chin
            y = 0.0
            for sx in (-1, 1):
                y -= 0.0105 * g(((x - sx * 0.030) / 0.020) ** 2 + ((z - 0.116) / 0.014) ** 2)
                y += 0.0035 * g(((x - sx * 0.040) / 0.018) ** 2 + ((z - 0.082) / 0.016) ** 2)
            y += 0.0045 * g((x / 0.050) ** 4 + ((z - 0.140) / 0.012) ** 2) + 0.004 * g((x / 0.026) ** 2 + ((z - 0.054) / 0.010) ** 2) + 0.005 * g((x / 0.024) ** 2 + ((z - 0.012) / 0.014) ** 2)
            return y - 0.004 * g((x / 0.03) ** 2 + ((z - 0.034) / 0.009) ** 2)
        for ro in rows_:
            for v in ro:
                p = inv @ v.co
                if p.y > 0.03: p.y += push_in(p.x, p.z); v.co = fw @ p
        tube(F, [(0, fy(0, 0.130) - 0.004, 0.130, 0.0075, 0.007), (0, fy(0, 0.105) + 0.008, 0.104, 0.009, 0.010), (0, fy(0, 0.085) + 0.0135, 0.086, 0.0135, 0.0105), (0, fy(0, 0.077) + 0.002, 0.076, 0.011, 0.006)], 6, K, per=1, ref=(0, 1, 0))   # nose
        for sx in (-1, 1):
            F.egg((sx * 0.074, -0.012, 0.108), 0.009, 0.017, 0.028, 6, 3, K)      # ears
            yy = fy(0.030, 0.116) + push_in(sx * 0.030, 0.116)
            F.egg((sx * 0.0300, yy - 0.0005, 0.1155), 0.0095, 0.0042, 0.0046, 6, 2, "fig_shoe")   # eyes, in the shade of the brow
            tube(F, [(sx * 0.017, fy(0.017, 0.133) + 0.0035, 0.1335, 0.0026, 0.003), (sx * 0.032, fy(0.032, 0.136) + 0.0035, 0.1358, 0.0030, 0.003), (sx * 0.046, fy(0.046, 0.131) + 0.002, 0.1312, 0.002, 0.002)], 3, HA, per=1, ref=(0, 0, 1))
        F.egg((0, fy(0, 0.052) + 0.0035, 0.0515), 0.0185, 0.0045, 0.0052 if lady else 0.0038, 6, 2, "fig_lip")
        if var.get("tache"): tube(F, [(-0.026, fy(0.026, 0.06) + 0.003, 0.058, 0.004, 0.004), (0, fy(0, 0.066) + 0.006, 0.065, 0.0065, 0.005), (0.026, fy(0.026, 0.06) + 0.003, 0.058, 0.004, 0.004)], 4, HA, per=1, ref=(0, 0, 1))
        if var.get("beard"): F.egg((0, 0.052, 0.018), 0.045, 0.040, 0.030, 8, 4, HA)
    hair = var.get("hair", "short")
    hm = 3 if far else 5
    if hair == "short":
        if capped: F.egg((0, -0.024, 0.135), 0.0785, 0.090, 0.075, n, hm, HA)
        else: F.egg((0, -0.018, 0.163), 0.0815, 0.100, 0.092, n if far else 20, hm if far else 9, HA)
    else:
        if capped: F.egg((0, -0.026, 0.135), 0.082, 0.094, 0.078, n, hm, HA)
        else: F.egg((0, -0.018, 0.163), 0.0845, 0.102, 0.097, n if far else 20, hm if far else 9, HA)
        if hair == "bun": F.egg((0, -0.115, 0.10), 0.05, 0.042, 0.048, 8, 4, HA)
        if hair == "bob":
            for sx in (-1, 1): F.egg((sx * 0.068, -0.012, 0.082), 0.022, 0.046, 0.062, 7, 3, HA)
            F.egg((0, -0.075, 0.078), 0.075, 0.034, 0.068, 8, 3, HA)
        if hair == "long":
            tube(F, [(0, -0.07, 0.16, 0.07, 0.05), (0, -0.09, 0.05, 0.078, 0.045), (0, -0.085, -0.06, 0.076, 0.035), (0, -0.07, -0.16, 0.05, 0.022)], max(6, nl - 2), HA, per=1 if far else PER)
    hz = {"fascinator": 0.205, "cloche": 0.19, "saucer": 0.222, "pillbox": 0.225}.get(var["hat"], 0.176)
    F.push(Matrix.Translation((0, -0.012, 0)) @ Matrix.Diagonal((0.98, 1.14, 1.0, 1.0)))
    hat2(F, var["hat"], hz, n, lite=far, var=var, lady=lady)
    F.pop()
    F.pop(); F.hd = False
    F.pop()
    F.finish()
    return F


G, L = False, True
PEOPLE = [   # eight gentlemen, eight ladies. w: how often each is seen, against the others (race view, crowdWeights)
    dict(lady=G, hat="top", outfit="morning", arms=("down", "back"), lean=1, tilt=(0.0, 0.02), turn=0.12, h=1.0),
    dict(lady=G, hat="top", outfit="morning", arms=("card", "pocket"), lean=-1, tilt=(-0.04, -0.02), turn=-0.1, h=0.97, tache=1),
    dict(lady=G, hat="top", outfit="morning", arms=("binos", "binos"), lean=1, tilt=(0.0, 0.0), turn=0.0, h=0.99),
    dict(lady=G, hat="none", outfit="morning", arms=("wave", "down"), inhand="hat", lean=-1, tilt=(0.03, 0.0), turn=0.1, h=1.01),
    dict(lady=G, hat="boater", outfit="blazer", arms=("hip", "glass"), lean=1, tilt=(0.0, 0.04), turn=0.2, h=0.985, tip=(0.0, 0.10)),
    dict(lady=G, hat="bowler", outfit="suit", arms=("fold", "fold"), lean=-1, tilt=(0.0, 0.0), turn=-0.15, h=0.96, tache=1),
    dict(lady=G, hat="trilby", outfit="suit", arms=("wave", "pocket"), lean=1, tilt=(0.02, -0.03), turn=0.1, h=1.0),
    dict(lady=G, hat="none", outfit="suit", arms=("clap", "clap"), lean=-1, tilt=(0.0, 0.03), turn=-0.1, h=0.98, beard=1),
    dict(lady=L, hat="wide", cut="aline", hem=0.44, sleeve="short", hair="bun", arms=("down", "bag"), lean=-1, tilt=(0.0, 0.03), turn=0.12, h=1.0, tip=(-0.10, 0.14), flower=-1),
    dict(lady=L, hat="picture", cut="tea", hem=0.3, sleeve="short", hair="bob", arms=("hip", "card"), lean=1, tilt=(0.0, -0.05), turn=-0.18, h=1.02, tip=(-0.05, -0.16)),
    dict(lady=L, hat="fascinator", cut="pencil", hem=0.5, sleeve="none", hair="long", arms=("clap", "clap"), lean=-1, tilt=(0.0, 0.04), turn=0.1, h=1.03),
    dict(lady=L, hat="cloche", cut="aline", hem=0.38, sleeve="long", neck="closed", hair="bob", arms=("clasp", "clasp"), lean=0, tilt=(0.02, -0.02), turn=-0.08, h=0.97),
    dict(lady=L, hat="boater", cut="long", hem=0.07, sleeve="long", neck="closed", hair="bun", arms=("down", "chest"), lean=1, tilt=(0.02, 0.05), turn=0.15, h=0.99, tip=(-0.12, 0.0)),
    dict(lady=L, hat="saucer", cut="tea", hem=0.36, sleeve="short", hair="bun", arms=("wave", "down"), lean=1, tilt=(0.0, 0.0), turn=0.1, h=1.01, tip=(-0.10, 0.36)),
    dict(lady=L, hat="wide", cut="tea", hem=0.34, sleeve="none", hair="long", arms=("glass", "down"), lean=-1, tilt=(0.0, 0.03), turn=-0.1, h=1.03, tip=(-0.14, -0.10), wide=1.08),
    dict(lady=L, hat="pillbox", cut="pencil", hem=0.48, sleeve="long", neck="closed", hair="bob", arms=("chest", "bag"), lean=1, tilt=(0.0, -0.02), turn=0.0, h=0.98, tip=(-0.15, 0.10)),
]
