"""The gallop's legs, drawn from the horse's anatomy instead of repaired from the generated clip (v4, 30 Nov 2026).

Read by tools/blender/build_racehorse_v2.py after gallop_balance.py (which gives the body its rocking and sets when and
where each hoof is down: GB_STANCE, GB_GROUND). It needs that script's bpy, arm, obj, scene, N.

Why (owner, 30 Nov, of two films of the gallop: "the feet / lower legs look spaghetti", and of the repaired one "not
really, no"). The generated clip turned the leg bones out of the horse's fore-and-aft plane (a hoof showing its sole to
the camera, legs changing length as they swung), folded joints further than a horse's go, and hung the hind legs from
a hip joint some 23 cm behind and 15 cm below where the horse's is, so no amount of repair made them move like legs.

What this does: every leg bone is placed afresh on every frame, starting from the model's rest pose and turning only
about the line across the horse, so nothing twists.
 - On the ground (GB_STANCE) the hoof is planted and travels back with the turf; the fetlock sinks under the weight
   and the heel comes up as the leg leaves (GL_PASTERN, GL_HEEL); a fore leg carries the horse on a straight knee.
 - In the air each joint follows its own curve, drawn from how a galloping horse carries its legs (GL_SWING: the hind
   leg trails out behind, folds and comes forward under the belly, and reaches; the fore leg folds up under the
   chest, unfolds and reaches out straight, then swings back to meet the ground), from the shape the stance leaves it
   in to the shape the next stance finds it in.
 - A hind leg's stifle and hock open and close together, as a horse's are tied to do (GL_HOCK); it hangs from the
   horse's own hip joint (GL_HIP), which the rig's thigh bone is carried round.
Angles are in the fore-and-aft plane: 0 = pointing forwards and level, -90 = straight down.
"""
import math
import numpy as np
from mathutils import Matrix, Vector

GL_HIP = (-0.145, 0.377)                                 # the hip joint in the rest pose (model units: forwards, up)
GL_STIFLE = (72.0, 156.0)                                # how far a stifle closes and opens (degrees between thigh and gaskin)
GL_HOCK = lambda S: min(162.0 + 1.12 * (S - 150.0), 168.0)   # the hock's angle that goes with a stifle's
GL_THIGH = (-120.0, -30.0)                               # and the thigh: it swings no further back or forward than this
# On the ground, by the share of the stance gone: the pastern's slope, and how far the heel has come up.
GL_PASTERN = {"F": [(0.0, -54.0), (0.18, -42.0), (0.45, -32.0), (0.66, -40.0), (0.82, -66.0), (0.92, -92.0), (1.0, -110.0)],
              "H": [(0.0, -56.0), (0.18, -45.0), (0.45, -36.0), (0.66, -42.0), (0.82, -68.0), (0.92, -94.0), (1.0, -112.0)]}
GL_HEEL = [(0.0, 0.0), (0.62, 0.0), (0.76, 12.0), (0.88, 42.0), (1.0, 74.0)]
GL_FETLOCK_MAX = 60.0                                    # the most a fetlock gives under the weight
# In the air, by the share of the swing gone: the slope of the thigh or upper arm, then how far the joint below is
# closed (hind: the stifle's angle, the hock following it; fore: the forearm's slope and the knee's fold from straight).
# Drawn from how a galloping horse carries its legs: a hind leg trails out long behind, folds as it comes forward low
# under the belly, and opens to reach; a fore leg flips its foot up behind, folds under the chest, the knee leading,
# then unfolds and reaches out straight before it lands. The first and last shapes come from the stances either side.
GL_SWING = {"H": [(0.12, -117.0, 146.0), (0.25, -112.0, 136.0), (0.40, -96.0, 110.0), (0.52, -74.0, 90.0),
                  (0.64, -56.0, 88.0), (0.76, -42.0, 108.0), (0.88, -33.0, 142.0)],
            "F": [(0.10, -150.0, -122.0, 36.0), (0.24, -140.0, -98.0, 84.0), (0.40, -128.0, -66.0, 98.0), (0.55, -118.0, -42.0, 92.0),
                  (0.68, -110.0, -26.0, 66.0), (0.79, -104.0, -20.0, 30.0), (0.88, -102.0, -25.0, 3.0)]}
# the fetlock's bend from straight (+ = sunk forward as when standing, - = folded back) and the hoof's own joint
GL_FOLD = {"H": [(0.12, -22.0), (0.25, -40.0), (0.60, -38.0), (0.80, -8.0), (0.90, 12.0)],
           "F": [(0.10, -22.0), (0.22, -38.0), (0.40, -40.0), (0.60, -34.0), (0.78, -12.0), (0.89, 8.0)]}
GL_HOOF = [(0.2, -8.0), (0.75, -6.0)]
GL_CLEAR = 0.012                                         # the least a hoof clears the turf by, mid-swing
GL_CARRY = 0.6                                           # how much of its speed off the ground a leg carries into the swing


def gl_dir(a):
    return np.array((math.cos(math.radians(a)), math.sin(math.radians(a))))


def gl_ang(v):
    return math.degrees(math.atan2(v[1], v[0]))


def gl_wrap(a):
    return (a + 180.0) % 360.0 - 180.0


def gl_curve(keys, m0=None, m1=None):
    """A smooth curve through (u, value...) keys (Catmull-Rom on uneven knots); m0, m1: its slope at either end."""
    U = np.array([k[0] for k in keys], float); V = np.array([k[1:] for k in keys], float)
    M = np.zeros_like(V)
    for i in range(len(U)):
        if 0 < i < len(U) - 1: M[i] = (V[i + 1] - V[i - 1]) / (U[i + 1] - U[i - 1])
    M[0] = (V[1] - V[0]) / (U[1] - U[0]) if m0 is None else np.array(m0, float)
    M[-1] = (V[-1] - V[-2]) / (U[-1] - U[-2]) if m1 is None else np.array(m1, float)
    def f(u):
        u = min(max(u, U[0]), U[-1])
        i = min(max(int(np.searchsorted(U, u, side="right")) - 1, 0), len(U) - 2)
        h = U[i + 1] - U[i]; t = (u - U[i]) / h
        return (2 * t**3 - 3 * t**2 + 1) * V[i] + (t**3 - 2 * t**2 + t) * h * M[i] + (-2 * t**3 + 3 * t**2) * V[i + 1] + (t**3 - t**2) * h * M[i + 1]
    return f


def gl_rest():
    """Each leg as a flat chain in the rest pose: its joints (x, z), lengths and slopes, its hoof's shape."""
    out = {}
    gi = {g.name: g.index for g in obj.vertex_groups}
    for leg, pre in GB_LEGS.items():
        B = [arm.data.bones[pre + str(k)] for k in range(5)]
        J = [b.head_local.copy() for b in B] + [B[4].tail_local.copy()]
        if leg[0] == "H": J[0] = Vector((GL_HIP[0], J[0].y, GL_HIP[1]))
        p = np.array([(j.x, j.z) for j in J])
        ell = [float(np.linalg.norm(p[k + 1] - p[k])) for k in range(5)]
        r = [gl_ang(p[k + 1] - p[k]) for k in range(5)]
        # the hoof: its points about its own joint; turned until its sole lies level
        idx = gi[pre + "4"]
        hp = np.array([((obj.matrix_world @ v.co).x, (obj.matrix_world @ v.co).z) for v in obj.data.vertices
                       if any(g.group == idx and g.weight > 0.5 for g in v.groups)]) - p[4]
        best = None
        for d in np.arange(-180.0, 180.0, 0.5):
            if not (-72.0 <= gl_wrap(r[4] + d) <= -34.0): continue
            c, s = math.cos(math.radians(d)), math.sin(math.radians(d))
            z = hp[:, 0] * s + hp[:, 1] * c
            score = float((z < z.min() + 0.004).sum()) - 40.0 * (np.quantile(z, 0.12) - z.min())
            if best is None or score > best[0]: best = (score, d)
        d = best[1]; c, s = math.cos(math.radians(d)), math.sin(math.radians(d))
        fx = hp[:, 0] * c - hp[:, 1] * s; fz = hp[:, 0] * s + hp[:, 1] * c
        low = fz < fz.min() + 0.006
        out[leg] = {"bones": B, "J": J, "p": p, "ell": ell, "r": r, "flat": gl_wrap(r[4] + d),
                    "toe": np.array((float(fx[low].max()), float(fz.min()))), "heel": np.array((float(fx[low].min()), float(fz.min()))),
                    "mid": np.array((float(fx[low].mean()), float(fz.min())))}
    return out


def gl_hind(R, H, F):
    """Thigh, gaskin and cannon slopes that put the fetlock at F from the hip H; and how far short it falls."""
    l0, l1, l2 = R["ell"][:3]
    def shape(S):
        a1 = -(180.0 - S); a2 = a1 + (180.0 - GL_HOCK(S))
        return l0 * gl_dir(0) + l1 * gl_dir(a1) + l2 * gl_dir(a2), a1, a2
    v = np.array(F) - np.array(H); d = float(np.linalg.norm(v))
    lo, hi = GL_STIFLE
    dlo = float(np.linalg.norm(shape(lo)[0])); dhi = float(np.linalg.norm(shape(hi)[0]))
    short = max(d - dhi, 0.0) - max(dlo - d, 0.0)
    if d >= dhi: S = hi
    elif d <= dlo: S = lo
    else:
        for _ in range(40):
            S = 0.5 * (lo + hi)
            if float(np.linalg.norm(shape(S)[0])) < d: lo = S
            else: hi = S
    E, a1, a2 = shape(S)
    a0 = gl_wrap(gl_ang(v) - gl_ang(E))
    if GL_THIGH[0] <= a0 <= GL_THIGH[1]:
        return [a0, a0 + a1, a0 + a2], short
    # the thigh stops at its limit; the gaskin and cannon do the rest (the hock still bending only backwards)
    a0 = min(max(a0, GL_THIGH[0]), GL_THIGH[1])
    st = np.array(H) + l0 * gl_dir(a0)
    w = np.array(F) - st; d2 = float(np.linalg.norm(w))
    dmax = math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * math.cos(math.radians(170.0)))
    d2c = min(max(d2, abs(l1 - l2) + 1e-5), dmax)
    K = math.degrees(math.acos(min(max((l1 * l1 + l2 * l2 - d2c * d2c) / (2 * l1 * l2), -1.0), 1.0)))
    g = math.degrees(math.acos(min(max((l1 * l1 + d2c * d2c - l2 * l2) / (2 * l1 * d2c), -1.0), 1.0)))
    a1 = gl_ang(w) - g
    return [a0, a1, a1 + (180.0 - K)], d2 - d2c


def gl_fore(R, H, F, c):
    """Upper arm, forearm and cannon slopes that put the fetlock at F from the point of the shoulder H, with the knee
    folded c degrees; and how far short it falls."""
    l0, l1, l2 = R["ell"][:3]
    v = np.array(F) - np.array(H); d = float(np.linalg.norm(v))
    def two(c_):
        Bv = l1 * gl_dir(0) + l2 * gl_dir(-c_); Lb = float(np.linalg.norm(Bv)); beta = gl_ang(Bv)
        dd = min(max(d, abs(l0 - Lb) + 1e-5), l0 + Lb - 1e-6)
        al = math.degrees(math.acos(min(max((l0 * l0 + dd * dd - Lb * Lb) / (2 * l0 * dd), -1.0), 1.0)))
        a0 = gl_ang(v) - al
        el = np.array(H) + l0 * gl_dir(a0)
        Ft = np.array(H) + v / max(d, 1e-9) * dd
        a1 = gl_ang(Ft - el) - beta
        return a0, a1, a1 - c_, d - dd
    a0, a1, a2, short = two(c)
    return [-131.0 + gl_wrap(a0 + 131.0), a1, a2], short


def gl_chain(R, H, a):
    """The joints' places for these slopes."""
    P = [np.array(H, float)]
    for k in range(5): P.append(P[-1] + R["ell"][k] * gl_dir(a[k]))
    return P


def gl_hoof_points(R, J4, a4):
    """Toe, heel and the sole's middle for a hoof whose joint is at J4 and whose bone slopes at a4."""
    d = math.radians(a4 - R["flat"]); c, s = math.cos(d), math.sin(d)
    rot = lambda v: np.array((v[0] * c - v[1] * s, v[0] * s + v[1] * c))
    return J4 + rot(R["toe"]), J4 + rot(R["heel"]), J4 + rot(R["mid"])


def gallop_pelvis(act, amp=5.0, peak=0.54, tail=1.3, report=True):
    """The quarters working with the hind legs (owner, 30 Nov, of the first v4 film: "the bottom and tail are a bit
    strangely steady"). The pelvis rocks at the loin: tucked under most (amp degrees) as the hind legs land, at 'peak'
    of the stride, and laid out flat as they trail behind; everything in front of the loin stays where it was. The tail
    is slow to follow, as a tail is: its dock gives against the rocking, a tenth of a stride late, so it rides up as
    the quarters drop and whips down after them.
    Run before gallop_legs, which hangs the hind legs from wherever the pelvis then is."""
    arm.animation_data.action = act
    pbs = arm.pose.bones
    root = pbs["tripo::Root"]; sp = pbs["tripo::Spine_0"]
    tails = [(pbs["bone_34"], 1.0), (pbs["bone_35"], 0.5), (pbs["bone_36"], 0.25)]
    for f in range(N + 1):
        scene.frame_set(f)
        ph = (f % N) / N
        keep = sp.matrix.copy(); loc = sp.location.copy()
        t = amp * math.cos(2 * math.pi * (ph - peak))
        root.matrix = gb_roty(keep.translation.copy(), t) @ root.matrix; bpy.context.view_layer.update()
        root.keyframe_insert("rotation_quaternion", frame=f); root.keyframe_insert("location", frame=f)
        sp.matrix = keep; bpy.context.view_layer.update(); sp.location = loc
        sp.keyframe_insert("rotation_quaternion", frame=f)
        for k, (tb, w) in enumerate(tails):
            d = tail * amp * w * math.cos(2 * math.pi * (ph - peak - 0.10 - 0.05 * k))
            rest = tb.bone.matrix_local.to_quaternion()
            tb.rotation_quaternion = tb.rotation_quaternion @ (rest.inverted() @ Matrix.Rotation(math.radians(d), 4, "Y").to_quaternion() @ rest)
            tb.keyframe_insert("rotation_quaternion", frame=f)
    gb_unflip(act)
    if report: print("pelvis rocks %.1f degrees either way in %s" % (amp, act.name))


def gallop_legs(act, report=True, only=None):
    arm.animation_data.action = act
    pbs = arm.pose.bones
    RS = gl_rest()
    # where each leg hangs from, every frame: carried by the bone above (the body's own movement, untouched)
    piv = {leg: [] for leg in GB_LEGS}; par = {}
    for f in range(N):
        scene.frame_set(f)
        for leg, R in RS.items():
            pr = pbs[R["bones"][0].name].parent
            D = pr.matrix @ pr.bone.matrix_local.inverted()
            par[(leg, f)] = D
            w = D @ R["J"][0]
            piv[leg].append(np.array((w.x, w.z)))
    notes = []; res = {}
    for leg, R in RS.items():
        if only and leg not in only: continue
        fore = leg[0] == "F"; kind = leg[0]
        td, x_td, dur = GB_STANCE[leg][:3]
        rel = (np.arange(N) - td) % N
        down = rel <= dur
        first = int(np.argmax(down & ~np.roll(down, 1))); last = int(np.argmax(down & ~np.roll(down, -1)))
        span = (first - last) % N
        pas = lambda s_: float(np.interp(s_, [k[0] for k in GL_PASTERN[kind]], [k[1] for k in GL_PASTERN[kind]]))
        heel = lambda s_: float(np.interp(s_, [k[0] for k in GL_HEEL], [k[1] for k in GL_HEEL]))
        solve = (lambda H, F, c=0.0: gl_fore(R, H, F, c)) if fore else (lambda H, F, c=0.0: gl_hind(R, H, F))
        A = np.zeros((N, 5)); lift = np.zeros(N)

        def stance(rel_k, H):
            """The leg at rel_k frames after its touch-down (also used a frame outside the stance, for the swing's ends)."""
            s_ = min(max(rel_k / dur, 0.0), 1.0)
            phi = heel(s_); aP = pas(s_); a4 = R["flat"] - phi
            toe0 = np.array((x_td - GB_GROUND * rel_k + (R["toe"][0] - R["mid"][0]), 0.0))
            up = 0.0
            for it in range(60):
                d = math.radians(-phi); c, s = math.cos(d), math.sin(d)
                J4 = toe0 + np.array((0.0, up)) - np.array((R["toe"][0] * c - R["toe"][1] * s, R["toe"][0] * s + R["toe"][1] * c))
                F = J4 - R["ell"][3] * gl_dir(aP)
                a, short = solve(H, F)
                over = gl_wrap(aP - a[2]) - GL_FETLOCK_MAX
                if over > 0.2: aP -= over; continue               # no fetlock gives more than a real one: the pastern steepens
                if short > 1e-5:                                  # out of reach: the heel comes up sooner; failing that the hoof leaves the turf
                    if phi < 80.0: phi = min(phi + 4.0, 80.0); aP = min(aP, -60.0 - 0.6 * phi); a4 = R["flat"] - phi
                    else: up += short * 0.8 + 1e-4
                    continue
                break
            return a + [aP, a4], F, up

        # 1. on the ground
        Fst = {}
        for k in range(N):
            if not down[k]: continue
            A[k], Fst[k], lift[k] = stance(rel[k], piv[leg][k])
        # 2. in the air: the joints' own curves, from how the stance leaves them to how the next one finds them
        rels = lambda a: np.array([a[0], gl_wrap(a[1] - a[0]), gl_wrap(a[2] - a[1]), gl_wrap(a[3] - a[2]), gl_wrap(a[4] - a[3])])
        r_lo = rels(A[last]); r_td = rels(A[first])
        r_b = rels(stance(rel[last] - 1.0, piv[leg][(last - 1) % N])[0]); r_a = rels(stance(rel[first] + 1.0, piv[leg][(first + 1) % N])[0])
        m_lo = np.array([gl_wrap(v) for v in (r_lo - r_b)]) * span; m_td = np.array([gl_wrap(v) for v in (r_a - r_td)]) * span
        if fore: keys = [(u_, a0_, gl_wrap(a1_ - a0_), -c_) for u_, a0_, a1_, c_ in GL_SWING["F"]]
        else: keys = [(u_, a0_, -(180.0 - S_), 180.0 - GL_HOCK(S_)) for u_, a0_, S_ in GL_SWING["H"]]
        near = lambda v, ref: ref + gl_wrap(v - ref)
        keys = [(0.0, r_lo[0], r_lo[1], r_lo[2])] + keys + [(1.0, r_td[0], r_td[1], r_td[2])]
        ku = [list(keys[0])]
        for kk in keys[1:]: ku.append([kk[0]] + [near(kk[j], ku[-1][j]) for j in (1, 2, 3)])   # each key on the turn nearest the one before
        upper = gl_curve(ku, m0=m_lo[:3] * GL_CARRY, m1=m_td[:3])
        fk = [[0.0, r_lo[3]]] + [list(k_) for k_ in GL_FOLD[kind]] + [[1.0, r_td[3]]]
        hk = [[0.0, r_lo[4]]] + [list(k_) for k_ in GL_HOOF] + [[1.0, r_td[4]]]
        fold = gl_curve(fk, m0=[m_lo[3] * GL_CARRY], m1=[m_td[3]]); hoof = gl_curve(hk)
        low = 9.0
        for i in range(1, span):
            k = (last + i) % N; u = i / span
            H = piv[leg][k]; r = np.array(upper(u)); r3 = float(fold(u)[0]); r4 = float(hoof(u)[0])
            need = GL_CLEAR * min(min(i, span - i) / 3.0, 1.0) ** 1.5
            for it in range(40):
                a = [r[0], r[0] + r[1], r[0] + r[1] + r[2]]; a3 = a[2] + r3; a4 = a3 + r4
                P = gl_chain(R, H, a + [a3, a4])
                toe, heel_, mid = gl_hoof_points(R, P[4], a4)
                lowest = min(toe[1], heel_[1], P[3][1] - 0.02)
                if lowest >= need - 1e-5: break
                best = None                                       # too low: the one small turn that lifts it most
                for dr in ((1.5, 0, 0), (-1.5, 0, 0), (0, 1.5, 0), (0, -1.5, 0), (0, 0, -1.5) if fore else (0, -1.5, 1.7)):
                    r2_ = r + np.array(dr); a_ = [r2_[0], r2_[0] + r2_[1], r2_[0] + r2_[1] + r2_[2]]
                    P_ = gl_chain(R, H, a_ + [a_[2] + r3, a_[2] + r3 + r4])
                    t_, h_, _m = gl_hoof_points(R, P_[4], a_[2] + r3 + r4)
                    lo_ = min(t_[1], h_[1], P_[3][1] - 0.02)
                    if best is None or lo_ > best[0]: best = (lo_, r2_)
                r = best[1]
            A[k] = a + [a3, a4]; low = min(low, lowest)
        # every slope on the turn nearest the frame before, so nothing spins the long way round
        for k in range(1, N):
            for j in range(5): A[k, j] = A[k - 1, j] + gl_wrap(A[k, j] - A[k - 1, j])
        res[leg] = A
        hup = float(lift[down].max())
        notes.append("%s lowest in the air %.3f%s" % (leg, low, ", leaves the turf early by %.3f" % hup if hup > 1e-4 else ""))
    # 3. set the bones: each from its rest pose, turned about the line across the horse
    for f in range(N + 1):
        k = f % N
        scene.frame_set(f)
        for leg, A in res.items():
            R = RS[leg]
            P = gl_chain(R, piv[leg][k], A[k])
            for j in range(5):
                b = pbs[R["bones"][j].name]
                J = R["J"][j]
                M = Matrix.Translation(Vector((P[j][0], J.y, P[j][1]))) @ Matrix.Rotation(math.radians(-(A[k, j] - R["r"][j])), 4, "Y") \
                    @ Matrix.Translation(-J) @ R["bones"][j].matrix_local
                b.matrix = M; bpy.context.view_layer.update()
                b.scale = (1.0, 1.0, 1.0)
                b.keyframe_insert("rotation_quaternion", frame=f); b.keyframe_insert("location", frame=f); b.keyframe_insert("scale", frame=f)
    gb_unflip(act)
    if report: print("legs drawn afresh for %s: %s" % (act.name, "; ".join(notes)))
    return res, RS, piv
