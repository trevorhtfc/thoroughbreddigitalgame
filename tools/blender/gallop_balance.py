"""Rebalance a gallop clip: the body's rocking put in step with the legs, and every hoof planted on the turf.

Read by tools/blender/build_racehorse_v2.py (exec'd there, after the head, back and tail have been added to a
clip). It needs that script's bpy, arm, obj (the race mesh), scene, N.

Why (owner, 13 Nov: "the horse in full gallop looks a tiny bit like they are going to fall over their fronts"):
 - The body's rocking was out of step with the legs. It dipped its nose furthest (5 degrees) just as the fore
   legs reached out to land, and was nose-down right through the hind legs' push. A real galloper is the other
   way about: the forehand is up while the hind legs push and the fore legs reach, and the nose is down only
   while the fore legs are under the body, carrying it.
 - The fore hooves sank up to 12 cm (at the view's scale) into the ground as they landed, and then stood
   still under the horse for a few frames before sweeping back, so the front end looked to be stumbling.

What this does, frame by frame:
 1. Turns the whole horse about its middle to a new rocking curve (PITCH): up most in the middle of the hind
    legs' push, down most in the middle of the fore legs' stance, level as the fore legs land.
 2. Lets the neck take up part of that, so the head doesn't swing with the body.
 3. Gives each hoof a path: on the ground and travelling back at the ground's speed from touch-down to
    lift-off (STANCE), and the clip's own swing in between, eased into both ends. Each leg's joints are then
    turned by the least that puts the hoof on its path with the sole flat while it is down.
"""
import math
import numpy as np
from mathutils import Matrix, Vector

GB_LEGS = {"FL": "tripo::0_Left_Limb_", "FR": "tripo::0_Right_Limb_", "HL": "tripo::1_Left_Limb_", "HR": "tripo::1_Right_Limb_"}
GB_REF = {"FL": 2, "FR": 8, "HL": 31, "HR": 35}          # a frame where the clip has each hoof squarely down: its sole and "flat" are read here
# For each leg: the new touch-down frame, the hoof's place then (model units ahead of the model's origin) and the
# frames it stays on the ground; then where the clip itself has that leg start and end its sweep back. Each leg
# is re-timed from the clip's own sweep and swing to the new ones, so it keeps its own action.
GB_STANCE = {"HL": (26.5, 0.012, 9.5, 26.5, 36.5), "HR": (31.0, 0.045, 8.5, 32.0, 38.5),
             "FL": (43.5, 0.410, 8.5, 46.0, 54.5), "FR": (49.5, 0.385, 8.0, 52.0, 60.5)}
GB_GROUND = 14.6 * 0.48 / 3.0 / 48                       # the ground's speed under the horse: model units a frame
# how freely each joint gives (shoulder or hip, elbow or stifle, knee or hock, fetlock, hoof)
GB_GIVE = {"F": (1.0, 1.0, 0.2, 0.5, 0.35), "H": (1.0, 1.0, 0.7, 0.5, 0.35)}
GB_PIVOT = Vector((0.02, 0.0, 0.33))                     # the horse's middle
# (v3, 30 Nov 2026: "slightly more realistic in its motions") How much sooner each leg gets on with its swing after
# lifting off (0 = the clip's own even timing; 1 would double its speed at lift-off and stop it dead at landing).
# Hind: the leg trailed out straight behind for a tenth of a second after pushing off, like a rocking horse; a real
# one snatches it up at once. Fore: it stayed folded under the chest until just before landing; a real one unfolds
# and reaches while the hind legs are still on the ground.
GB_WARP = {"F": 0.0, "H": 0.0}
GB_NECK = {"tripo::Spine_7": 0.16, "tripo::Spine_8": 0.16, "tripo::Head_0": 0.10, "tripo::Head_1": 0.06}


def gb_periodic(points):
    """A smooth closed curve through (phase, value) points; phase 0..1."""
    ph = np.array([p for p, _ in points]); val = np.array([v for _, v in points])
    o = np.argsort(ph); ph, val = ph[o], val[o]
    P = np.concatenate([ph - 1, ph, ph + 1]); V = np.concatenate([val, val, val])
    def f(x):
        x = x % 1.0
        k = np.searchsorted(P, x) - 1
        # Catmull-Rom on uneven knots
        p0, p1, p2, p3 = P[k - 1], P[k], P[k + 1], P[k + 2]; v0, v1, v2, v3 = V[k - 1], V[k], V[k + 1], V[k + 2]
        t = (x - p1) / (p2 - p1)
        m1 = (v2 - v0) / (p2 - p0) * (p2 - p1); m2 = (v3 - v1) / (p3 - p1) * (p2 - p1)
        return (2 * t**3 - 3 * t**2 + 1) * v1 + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * v2 + (t**3 - t**2) * m2
    return f


GB_PITCH = [(0.06, -1.0), (0.30, -0.40), (0.50, 0.40), (0.69, 1.0), (0.88, 0.10)]
# (v5, 1 Dec 2026, measured from the owner's film of a real horse) The forehand is highest just after the hind feet
# land and lowest as the last fore foot leaves the ground: it comes up through the time in the air.
GB_PITCH_V5 = [(0.20, -1.0), (0.33, -0.62), (0.47, 0.10), (0.60, 0.80), (0.70, 1.0), (0.82, 0.62), (0.96, 0.0), (0.09, -0.66)]
def gb_pitch_curve(level=1.5, swing=2.8, keys=None):
    """The body's rock, degrees, nose up positive, against the model's rest pose."""
    c = gb_periodic(keys or GB_PITCH)
    return lambda ph: level + swing * float(c(ph))


# (v5) The whole horse's rise and fall through the stride, 0..1: thrown up by the fore legs, level across the time in
# the air (only the 3 cm that gravity allows in a sixth of a second), sinking through the hind legs' stance and
# lowest between the two fore feet landing. Measured on the real horse: 13 to 16 cm at the saddle.
GB_BOB = [(10 / 48, 0.76), (14 / 48, 0.94), (18.5 / 48, 1.0), (23 / 48, 0.94), (26.5 / 48, 0.78), (31 / 48, 0.52), (36 / 48, 0.28), (41 / 48, 0.09), (46 / 48, 0.0), (2.5 / 48, 0.10), (6 / 48, 0.38)]


def gb_roty(p, deg):
    """Turn about the line through p across the horse; positive lifts whatever is in front of p."""
    return Matrix.Translation(p) @ Matrix.Rotation(math.radians(-deg), 4, "Y") @ Matrix.Translation(-Vector(p))


def gb_soles():
    """Each hoof's sole (a point in its hoof bone's own space) and the hoof bone's angle when flat on the ground."""
    out = {}
    gi = {g.name: g.index for g in obj.vertex_groups}
    for leg, pre in GB_LEGS.items():
        idx = gi[pre + "4"]
        vs = [v.index for v in obj.data.vertices if any(g.group == idx and g.weight > 0.6 for g in v.groups)]
        scene.frame_set(GB_REF[leg])
        dg = bpy.context.evaluated_depsgraph_get(); ev = obj.evaluated_get(dg); me_ = ev.to_mesh()
        co = np.array([(obj.matrix_world @ me_.vertices[i].co)[:] for i in vs]); ev.to_mesh_clear()
        low = co[co[:, 2] <= np.quantile(co[:, 2], 0.2)]
        sole_w = Vector((float(low[:, 0].mean()), float(co[:, 1].mean()), float(co[:, 2].min())))
        M = arm.matrix_world @ arm.pose.bones[pre + "4"].matrix
        d = M.to_3x3() @ Vector((0, 1, 0))
        out[leg] = (M.inverted() @ sole_w, math.atan2(d.z, d.x))
    return out


def gb_solve(Ms, sole_l, target, flat_w, flat_angle, give):
    """Ms: the five leg bones' armature matrices. Turn the joints (in the horse's fore-and-aft plane) by the least
    that brings the sole to target (x, z), and, by flat_w (0..1), the hoof to its flat angle."""
    Ms = [m.copy() for m in Ms]
    Wi = np.diag(give)
    for it in range(30):
        heads = [m.translation.copy() for m in Ms]
        s = Ms[4] @ sole_l
        d = Ms[4].to_3x3() @ Vector((0, 1, 0)); ang = math.atan2(d.z, d.x)
        e = np.array([target[0] - s.x, target[1] - s.z, 0.0])
        # an angle step of +1 about gb_roty lifts the front: the hoof's angle rises by the same
        e[2] = flat_w * ((flat_angle - ang + math.pi) % (2 * math.pi) - math.pi) * 0.04
        if abs(e[0]) + abs(e[1]) < 2e-5 and abs(e[2]) < 2e-5:
            break
        J = np.zeros((3, 5))
        for j in range(5):
            r = s - heads[j]
            J[0, j] = -r.z; J[1, j] = r.x; J[2, j] = flat_w * 0.04      # d(sole)/d(angle), radians
        A = J @ Wi @ J.T + np.eye(3) * 1e-7
        dq = Wi @ J.T @ np.linalg.solve(A, e)
        dq = np.clip(dq, -0.25, 0.25)
        for j in range(5):
            R = gb_roty(heads[j], math.degrees(dq[j]))
            for k in range(j, 5):
                Ms[k] = R @ Ms[k]
            heads = [m.translation.copy() for m in Ms]
    s = Ms[4] @ sole_l
    return Ms, math.hypot(target[0] - s.x, target[1] - s.z)


def gb_clip_time(leg, f, n):
    """Where in the clip a leg takes its pose from, for frame f of the new stride."""
    td, _, dur, td_o, lo_o = GB_STANCE[leg]
    rel = (f - td) % n
    if rel <= dur:
        return td_o + (lo_o - td_o) * rel / dur
    u = (rel - dur) / (n - dur)
    u = u + GB_WARP.get(leg[0], 0.0) * math.sin(math.pi * u) / math.pi      # (v3) early in the swing sooner, the end of it gentler
    return lo_o + (td_o + n - lo_o) * u


def gb_paths(at, n):
    """Hoof paths for one stride. at(leg, t) gives the clip's own sole position (x, z) at clip time t."""
    out = {}
    fr = np.arange(n)
    for leg, (td, x_td, dur, td_o, lo_o) in GB_STANCE.items():
        lo = td + dur
        rel = (fr - td) % n                                   # frames since touch-down
        down = rel <= dur
        x_line = x_td - GB_GROUND * rel
        o = np.array([at(leg, gb_clip_time(leg, f, n)) for f in fr])
        e_td = np.array((x_td, 0.0)) - np.array(at(leg, td_o)); e_lo = np.array((x_td - GB_GROUND * dur, 0.0)) - np.array(at(leg, lo_o))
        since_lo = (fr - lo) % n; to_td = (td - fr) % n       # frames into the swing, frames left of it
        ease = lambda d, span: np.where(d < span, 0.5 + 0.5 * np.cos(np.pi * np.clip(d / span, 0, 1)), 0.0)
        x = o[:, 0] + e_lo[0] * ease(since_lo, 7.0) + e_td[0] * ease(to_td, 7.0)
        z = o[:, 1] + e_lo[1] * ease(since_lo, 5.0) + e_td[1] * ease(to_td, 5.0)
        lift = lambda d: 0.014 * np.clip(d / 3.0, 0, 1) ** 1.5
        z = np.maximum(z, np.minimum(lift(since_lo), lift(to_td)))       # clear of the turf, but no leaping off it
        for _ in range(2):                                    # a light smoothing of the swing, the stance kept exact
            x = np.where(down, x_line, (np.roll(x, 1) + 2 * x + np.roll(x, -1)) / 4)
            z = np.where(down, 0.0, (np.roll(z, 1) + 2 * z + np.roll(z, -1)) / 4)
        x = np.where(down, x_line, x); z = np.where(down, 0.0, np.maximum(z, 0.0))
        flat = np.where(down, np.clip(np.minimum(rel, dur - rel) / 2.0, 0.25, 1.0), 0.0)
        out[leg] = (x, z, flat)
    return out


def rebalance(act, level=1.5, swing=2.8, neck=1.0, report=True, rise=1.0, lift=0.0, bob=0.0, keys=None):
    arm.animation_data.action = act
    pbs = arm.pose.bones
    soles = gb_soles()
    root = pbs["tripo::Root"]
    rest_q = arm.data.bones["tripo::Root"].matrix_local.to_quaternion()
    chain = {leg: [pbs[pre + str(k)] for k in range(5)] for leg, pre in GB_LEGS.items()}
    # 1. the clip as it is: the body's own rock, and each leg's pose and sole at the clip time it will be taken from
    own = np.zeros(N); own_z = np.zeros(N)
    for f in range(N):
        scene.frame_set(f)
        fwd = (root.matrix.to_quaternion() @ rest_q.inverted()) @ Vector((1, 0, 0))
        own[f] = math.degrees(math.atan2(fwd.z, fwd.x)); own_z[f] = root.matrix.translation.z
    def clip_leg(leg, t):
        t = t % N
        scene.frame_set(int(math.floor(t)), subframe=t - math.floor(t))
        return [b.matrix.copy() for b in chain[leg]]
    def clip_sole(leg, t):
        s = clip_leg(leg, t)[4] @ soles[leg][0]
        return (s.x, s.z)
    paths = gb_paths(clip_sole, N)
    pose = {leg: [clip_leg(leg, gb_clip_time(leg, f, N)) for f in range(N)] for leg in GB_LEGS}
    want = gb_pitch_curve(level, swing, keys)
    bobc = gb_periodic(GB_BOB); bob_mean = float(np.mean([bobc(i / 200) for i in range(200)]))
    worst = 0.0
    log = []
    for f in range(N + 1):
        k = f % N
        scene.frame_set(f)
        turn = want(k / N) - own[k]
        # rise: how much of the clip's own rise and fall the whole horse keeps (v4: it bounded 11 cm into the air each
        # stride, where a racehorse's body travels nearly level). lift: the whole horse carried this much higher (v4: it
        # ran so low that its legs had no room to straighten under it).
        # bob (v5): the rise and fall drawn from the real horse (GB_BOB), in model units, in place of the clip's own
        root.matrix = Matrix.Translation((0, 0, lift + (rise - 1.0) * (own_z[k] - float(own_z.mean())) + bob * (float(bobc(k / N)) - bob_mean))) @ gb_roty(GB_PIVOT, turn) @ root.matrix
        bpy.context.view_layer.update()
        root.keyframe_insert("rotation_quaternion", frame=f); root.keyframe_insert("location", frame=f)
        for bn, share in GB_NECK.items():                     # the neck gives back part of the body's turn
            p_ = pbs[bn]
            p_.matrix = gb_roty(p_.matrix.translation, -turn * share * neck) @ p_.matrix
            bpy.context.view_layer.update()
            p_.keyframe_insert("rotation_quaternion", frame=f)
        row = [f, want(k / N)]
        for leg in GB_LEGS:
            bones = chain[leg]
            # start from the leg as the clip had it against the ground at its own time, hung from where the
            # shoulder or hip now is (not carried round with the body)
            Ms = pose[leg][k]
            shift = Matrix.Translation(bones[0].matrix.translation - Ms[0].translation)
            Ms = [shift @ m for m in Ms]
            x, z, flat = paths[leg]
            Ms, miss = gb_solve(Ms, soles[leg][0], (x[k], z[k]), flat[k], soles[leg][1], GB_GIVE[leg[0]])
            worst = max(worst, miss)
            for b, m in zip(bones, Ms):
                loc = b.location.copy()
                b.matrix = m; bpy.context.view_layer.update()
                b.location = loc
                b.keyframe_insert("rotation_quaternion", frame=f)
            row += [x[k], z[k], miss]
        log.append(row)
    # quaternions kept on one side from key to key, so nothing spins the long way round between frames
    quats = {}
    for fc in gb_fcurves(act):
        if fc.data_path.endswith("rotation_quaternion"):
            quats.setdefault(fc.data_path, {})[fc.array_index] = fc
    for path, fcs in quats.items():
        if len(fcs) < 4 or len({len(fcs[i].keyframe_points) for i in range(4)}) != 1:
            continue
        prev = None
        for k in range(len(fcs[0].keyframe_points)):
            q = [fcs[i].keyframe_points[k].co[1] for i in range(4)]
            if prev is not None and sum(a * b for a, b in zip(q, prev)) < 0:
                q = [-a for a in q]
                for i in range(4):
                    kp = fcs[i].keyframe_points[k]
                    kp.co[1] = q[i]; kp.handle_left[1] = -kp.handle_left[1]; kp.handle_right[1] = -kp.handle_right[1]
            prev = q
        for i in range(4):
            fcs[i].update()
    down = {leg: max(r[4 + 3 * j] for r in log if paths[leg][2][int(r[0]) % N] > 0) for j, leg in enumerate(GB_LEGS)}
    if report:
        print("rebalanced %s: worst hoof miss %.4f in the air, %.5f on the ground (model units)" % (act.name, worst, max(down.values())))
    return {"pitch": [want(k / N) for k in range(N)], "paths": paths, "log": log, "down": down}


def gb_fcurves(act):
    try:
        return list(act.fcurves)
    except Exception:
        out = []
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    out += list(bag.fcurves)
        return out


def gb_unflip(act):
    """Quaternions kept on one side from key to key (as at the end of rebalance)."""
    quats = {}
    for fc in gb_fcurves(act):
        if fc.data_path.endswith("rotation_quaternion"):
            quats.setdefault(fc.data_path, {})[fc.array_index] = fc
    for path, fcs in quats.items():
        if len(fcs) < 4 or len({len(fcs[i].keyframe_points) for i in range(4)}) != 1:
            continue
        prev = None
        for k in range(len(fcs[0].keyframe_points)):
            q = [fcs[i].keyframe_points[k].co[1] for i in range(4)]
            if prev is not None and sum(a * b for a, b in zip(q, prev)) < 0:
                q = [-a for a in q]
                for i in range(4):
                    kp = fcs[i].keyframe_points[k]
                    kp.co[1] = q[i]; kp.handle_left[1] = -kp.handle_left[1]; kp.handle_right[1] = -kp.handle_right[1]
            prev = q
        for i in range(4):
            fcs[i].update()


# (v3) What the lower legs do. Owner, 30 Nov 2026, of the gallop film: "the feet / lower legs look spaghetti". Measured:
# the clip folded the hind pasterns right back along the cannon bones (150 degrees and more; a real fetlock gives
# about 70), curled the hooves a further 40, bent the fore knees backwards by up to 56 degrees while they carried the
# horse, and kept each hoof flat on the grass like a ski as its leg left the ground. So the lower leg is now placed,
# not left to the solver:
#  - on the ground the pastern's slope and the hoof's tilt follow GB_PASTERN and GB_HEEL through the stance (landing
#    reaching forward; sunk in the middle under the weight; then the heel coming up and the hoof rolling over its toe),
#    the fore knee is straight, and only the joints above turn to carry the horse over the hoof;
#  - in the air the fetlock and the hoof's own joint keep within what a horse's can do (GB_SWING_LIMIT).
# Angles are in the horse's fore-and-aft plane: 0 = pointing forwards and level, -90 = straight down.
GB_PASTERN = [(0.0, -40.0), (0.2, -30.0), (0.45, -24.0), (0.65, -38.0), (0.82, -70.0), (0.92, -95.0), (1.0, -112.0)]
GB_HEEL = [(0.0, 0.0), (0.6, 0.0), (0.75, 12.0), (0.88, 45.0), (1.0, 80.0)]     # degrees the heel has come up
GB_FETLOCK_MAX = 66.0                                    # the most a fetlock gives under the weight (degrees from straight)
# In the air: the fetlock's fold through the swing (hind, fore; degrees from straight, at these parts of the swing),
# and the hoof's own joint a little closed. Both run from how the stance left them to how the next one finds them.
GB_SWING_FETLOCK = {"H": [(0.14, -55.0), (0.3, -85.0), (0.62, -72.0), (0.88, -12.0)], "F": [(0.15, -35.0), (0.35, -58.0), (0.65, -48.0), (0.88, -8.0)]}
GB_SWING_HOOF = [(0.2, -12.0), (0.7, -10.0)]             # against the hoof's angle on a standing leg
# how high a hind fetlock is carried above the straight line between its two stances, through the swing: snatched up
# behind, then carried forward lower under the belly (model units)
GB_SWING_LIFT = [(0.0, 0.0), (0.1, 0.04), (0.22, 0.075), (0.4, 0.05), (0.6, 0.03), (0.8, 0.015), (1.0, 0.0)]
GB_SWING_OVER = 0.03                                     # how far past its landing place a hind leg reaches before coming back to land
GB_SWING_TRAIL = 0.03                                    # how far a hind leg follows through behind after pushing off
GB_TOE = 0.018                                           # the toe ahead of the sole's middle (model units)


def gb_ang(M):
    d = M.to_3x3() @ Vector((0, 1, 0))
    return math.degrees(math.atan2(d.z, d.x))


def gb_wrap(a):
    return (a + 180.0) % 360.0 - 180.0


def gb_turn(Ms, j, deg):
    """Joint j and everything below it, about joint j."""
    R = gb_roty(Ms[j].translation.copy(), deg)
    for k in range(j, 5):
        Ms[k] = R @ Ms[k]


def gb_set(Ms, j, a):
    gb_turn(Ms, j, gb_wrap(a - gb_ang(Ms[j])))


def gb_reach(Ms, target, give, lock_knee=False, lim0=None):
    """The joints above the fetlock turned by the least that brings the fetlock (bone 3's head) to target (x, z).
    lim0: the slopes the top bone (thigh) may take; at either end it stops and the joints below do the rest."""
    cols = [0, 1] if lock_knee else [0, 1, 2]
    for it in range(80):
        if lim0 is not None and 0 in cols:
            a0 = gb_ang(Ms[0])
            if a0 < lim0[0] - 1e-3 or a0 > lim0[1] + 1e-3:
                gb_turn(Ms, 0, min(max(a0, lim0[0]), lim0[1]) - a0)
                cols = [c for c in cols if c != 0]
        W = np.diag([give[j] for j in cols])
        p = Ms[3].translation
        e = np.array([target[0] - p.x, target[1] - p.z])
        if abs(e[0]) + abs(e[1]) < 1e-6:
            break
        J = np.zeros((2, len(cols)))
        for c, j in enumerate(cols):
            r = p - Ms[j].translation
            J[0, c] = -r.z; J[1, c] = r.x
        dq = W @ J.T @ np.linalg.solve(J @ W @ J.T + np.eye(2) * 1e-8, e)
        dq = np.clip(dq, -0.2, 0.2)
        for c, j in enumerate(cols):
            gb_turn(Ms, j, math.degrees(dq[c]))
    p = Ms[3].translation
    return math.hypot(target[0] - p.x, target[1] - p.z)


def gb_refine(act, point=14.0, blend=6.0, report=True):
    """(v3) The lower legs' shape and the hind legs' swing, on a clip that rebalance has already planted.
    point: degrees the shoulder opens late in a fore leg's swing: the leg reaches out above the ground before it lands.
    blend: frames either side of a fore leg's stance over which its swing meets it."""
    arm.animation_data.action = act
    pbs = arm.pose.bones
    soles = gb_soles()
    chain = {leg: [pbs[pre + str(k)] for k in range(5)] for leg, pre in GB_LEGS.items()}
    pas = lambda s_: float(np.interp(s_, [p_[0] for p_ in GB_PASTERN], [p_[1] for p_ in GB_PASTERN]))
    heel = lambda s_: float(np.interp(s_, [p_[0] for p_ in GB_HEEL], [p_[1] for p_ in GB_HEEL]))
    def angles(Ms):                                           # bone 0's slope, then each joint's bend from the bone above
        a = [gb_ang(m) for m in Ms]
        return [a[0]] + [gb_wrap(a[k] - a[k - 1]) for k in range(1, 5)]
    def near(a, ref):                                         # the same angles, each on the turn nearest ref's
        return np.array([ref[j] + gb_wrap(a[j] - ref[j]) for j in range(5)])
    # 1. the clip as rebalance left it
    old = {leg: [] for leg in GB_LEGS}; mats = {leg: [] for leg in GB_LEGS}
    for f in range(N):
        scene.frame_set(f)
        for leg in GB_LEGS:
            Ms = [b.matrix.copy() for b in chain[leg]]
            mats[leg].append(Ms); old[leg].append(angles(Ms))
    worst = 0.0; low = {}
    for leg in GB_LEGS:
        td, _, dur, _, _ = GB_STANCE[leg]
        fore = leg[0] == "F"
        rel = (np.arange(N) - td) % N
        down = rel <= dur
        first = int(np.argmax(down & ~np.roll(down, 1))); last = int(np.argmax(down & ~np.roll(down, -1)))
        span = (first - last) % N
        q0 = np.array(old[leg])
        for j in range(1, 5):                                 # unwrapped from the first frame on the ground
            r_ = np.roll(q0[:, j], -first); r_ = np.degrees(np.unwrap(np.radians(r_))); q0[:, j] = np.roll(r_, first)
        q = q0.copy()
        flat_a = math.degrees(soles[leg][1])
        def build(k, ang):                                    # frame k's bones turned to these angles
            Ms = [m.copy() for m in mats[leg][k]]
            gb_set(Ms, 0, ang[0])
            for j in range(1, 5): gb_set(Ms, j, gb_ang(Ms[j - 1]) + ang[j])
            return Ms
        # 2. on the ground
        for k in range(N):
            if not down[k]: continue
            s_ = rel[k] / dur
            Ms = [m.copy() for m in mats[leg][k]]
            phi = heel(s_); aP = pas(s_); aH = flat_a - phi
            s0 = Ms[4] @ soles[leg][0]
            T = (s0.x + GB_TOE * (1 - math.cos(math.radians(phi))), GB_TOE * math.sin(math.radians(phi)))
            if fore: gb_set(Ms, 2, gb_ang(Ms[1]))             # a fore leg carries the horse on a straight knee
            for it in range(4):
                gb_set(Ms, 3, aP); gb_set(Ms, 4, aH)
                s1 = Ms[4] @ soles[leg][0]
                F = (Ms[3].translation.x + T[0] - s1.x, Ms[3].translation.z + T[1] - s1.z)
                miss = gb_reach(Ms, F, (1.0, 1.0, 0.7), lock_knee=fore)
                gb_set(Ms, 3, aP); gb_set(Ms, 4, aH)
                over = gb_wrap(aP - gb_ang(Ms[2])) - GB_FETLOCK_MAX      # no fetlock gives more than a real one:
                if over <= 0.2: break                                    # the pastern steepens instead
                aP -= over
            worst = max(worst, miss)
            q[k] = near(angles(Ms), q0[k])
        # 3. in the air
        if fore:
            for k in range(N):
                if down[k]: continue
                u = ((k - last) % N) / span
                q[k, 0] += point * math.sin(math.pi * min(max((u - 0.45) / 0.55, 0.0), 1.0)) ** 2
            # the swing meets the new stance at both ends: what the stance changed at its last and first frames
            # fades out over 'blend' frames of the swing
            sw_first = (last + 1) % N; sw_last = (first - 1) % N
            d_lo = q[last] - q0[last]; d_td = q[first] - q0[first]
            d_lo[3:] = 0.0; d_td[3:] = 0.0
            for k in range(N):
                if down[k]: continue
                since = (k - last) % N; to = (first - k) % N
                e_lo = 0.5 + 0.5 * math.cos(math.pi * min(since / blend, 1.0)); e_td = 0.5 + 0.5 * math.cos(math.pi * min(to / blend, 1.0))
                q[k] = q[k] + d_lo * e_lo + d_td * e_td
        else:
            # A hind leg's swing is drawn afresh (the clip's relied on the folded-back pastern to clear the ground, and
            # the left leg's bones jumped about): the fetlock is carried from where the stance leaves it to where the
            # next one finds it, up and forward under the belly, and the joints above follow it, each frame from the
            # one before.
            a0s = np.array([gb_wrap(v) for v in q0[:, 0]]); thigh = (float(a0s.min()) - 4.0, float(a0s.max()) + 4.0)   # the thigh keeps to the slopes the clip gave it
            A = build(last, q[last]); B = build(first, q[first])
            Plo = A[3].translation.copy(); Ptd = B[3].translation.copy()
            prev = q[last].copy()
            path = []
            for i in range(0, span + 1):
                u = i / span
                ug = min(max((u - 0.1) / 0.9, 0.0), 1.0); gx = ug * ug * (3 - 2 * ug)      # up first, then forward
                x = Plo.x + (Ptd.x - Plo.x) * gx + GB_SWING_OVER * math.sin(math.pi * min(max((u - 0.55) / 0.45, 0.0), 1.0)) \
                    - GB_SWING_TRAIL * (u / 0.12) * math.exp(1 - u / 0.12)
                z = Plo.z + (Ptd.z - Plo.z) * u + float(np.interp(u, [a_ for a_, _ in GB_SWING_LIFT], [b_ for _, b_ in GB_SWING_LIFT]))
                path.append((x, z))
            path = np.array(path)
            for _ in range(4): path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
            for i in range(1, span):
                k = (last + i) % N
                x, z = path[i]
                Ms = build(k, prev)
                worst = max(worst, gb_reach(Ms, (x, z), (0.35, 1.0, 1.0), lim0=thigh))
                prev = near(angles(Ms), prev)
                q[k, :3] = prev[:3]
            d_td = np.array([gb_wrap(q[first, j] - prev[j]) for j in range(3)])      # meeting the stance: over the last frames
            for i in range(1, span):
                k = (last + i) % N; to = span - i
                q[k, :3] += d_td * (0.5 + 0.5 * math.cos(math.pi * min(to / 10.0, 1.0)))
        # the fetlock and the hoof through the air: from the stance's end, folded, and out again to meet the next stance
        c_n = flat_a + 50.0                                   # the hoof's joint on a standing leg (pastern at 50 degrees, sole flat)
        fk = [(0.0, gb_wrap(q[last, 3]))] + GB_SWING_FETLOCK[leg[0]] + [(1.0, gb_wrap(q[first, 3]))]
        hk = [(0.0, c_n + gb_wrap(q[last, 4] - c_n))] + [(u_, c_n + v_) for u_, v_ in GB_SWING_HOOF] + [(1.0, c_n + gb_wrap(q[first, 4] - c_n))]
        sw = [(last + i) % N for i in range(1, span)]
        us = [i / span for i in range(1, span)]
        f3 = np.interp(us, [a_ for a_, _ in fk], [b_ for _, b_ in fk]); f4 = np.interp(us, [a_ for a_, _ in hk], [b_ for _, b_ in hk])
        f3 = np.concatenate([[fk[0][1]], f3, [fk[-1][1]]]); f4 = np.concatenate([[hk[0][1]], f4, [hk[-1][1]]])
        for _ in range(3):                                    # the corners rounded, the ends kept
            f3[1:-1] = (f3[:-2] + 2 * f3[1:-1] + f3[2:]) / 4; f4[1:-1] = (f4[:-2] + 2 * f4[1:-1] + f4[2:]) / 4
        for i, k in enumerate(sw): q[k, 3] = f3[i + 1]; q[k, 4] = f4[i + 1]
        # 4. set the bones
        Bf = build(first, q[first]); toe0 = Bf[4].to_translation() + Bf[4].to_3x3() @ Vector((0, chain[leg][4].bone.length, 0))
        zs = []
        for f in range(N + 1):
            k = f % N
            scene.frame_set(f)
            Ms = [b.matrix.copy() for b in chain[leg]]
            gb_set(Ms, 0, q[k, 0])
            for j in range(1, 5): gb_set(Ms, j, gb_ang(Ms[j - 1]) + q[k, j])
            if not down[k]:
                # clear of the turf, toe as well as sole: if not, the joints above lift the leg
                since = (k - last) % N; to = (first - k) % N
                need = 0.014 * min(min(since, to) / 3.0, 1.0) ** 1.5
                for _ in range(20):
                    sp = Ms[4] @ soles[leg][0]
                    toe = Ms[4].to_translation() + Ms[4].to_3x3() @ Vector((0, chain[leg][4].bone.length, 0))
                    lowp, lowz = (sp, sp.z) if sp.z <= toe.z - toe0.z else (toe, toe.z - toe0.z)
                    if lowz >= need - 1e-5: break
                    Jz = np.array([(lowp - Ms[j].translation).x for j in range(3)]); Wz = np.array([0.5, 1.0, 1.0])
                    dq = Wz * Jz * (need - lowz) / (float((Jz * Wz * Jz).sum()) + 1e-9)
                    dq = np.clip(dq, -0.15, 0.15)
                    for j in range(3): gb_turn(Ms, j, math.degrees(dq[j]))
                    gb_set(Ms, 3, gb_ang(Ms[2]) + q[k, 3]); gb_set(Ms, 4, gb_ang(Ms[3]) + q[k, 4])
                zs.append((Ms[4] @ soles[leg][0]).z)
            for b, m in zip(chain[leg], Ms):
                loc = b.location.copy()
                b.matrix = m; bpy.context.view_layer.update()
                b.location = loc
                b.keyframe_insert("rotation_quaternion", frame=f)
        low[leg] = min(zs)
    gb_unflip(act)
    if report: print("refined %s: worst fetlock miss %.5f; lowest a sole comes in the air %s (model units)" % (act.name, worst, {l_: round(v, 3) for l_, v in low.items()}))
