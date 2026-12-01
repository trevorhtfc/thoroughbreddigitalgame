# The horse's head and neck through the gallop, drawn from a real horse (v5, 1 Dec 2026).
#
# Owner, 1 Dec, of the gallop then live: "They just don't look natural ... it feels like it's just legs and not the
# whole horse", with three films of real horses. Measured on his film of a racehorse cantering past a green screen
# (229 px to the metre, 146 frames, three strides folded onto one):
#   - the poll (top of the head) keeps its height above the saddle to within 4 cm, though the body under it rocks
#     through 8 degrees: the neck gives against the body's rocking, and the head rides level with the saddle. The
#     game's head nodded through 37 cm.
#   - what the neck does do is reach: the poll goes 13 cm forward of the saddle in a tenth of a second as the hind
#     feet land and the fore legs stretch out, stays out while the fore feet are down, and draws back through the
#     push-off and the time in the air.
#   - as the neck reaches the face comes 5 degrees nearer the vertical (the nose travels less than the poll).
# So the neck is solved each frame: the joint behind the skull is put at a point carried by the saddle, plus the reach,
# and the skull is then turned to its own angle in space. exec'd by build_racehorse_v2.py after the legs are drawn.

GH_NECK = ["tripo::Spine_8", "tripo::Head_0", "tripo::Head_1", "tripo::Head_2", "tripo::Head_3", "tripo::Head_4"]
GH_LOW = (0.30, 0.30, 0.25, 0.10, 0.05, 0.00)             # how the base of the neck shares its turn
GH_UP = (0.00, 0.00, 0.10, 0.30, 0.35, 0.25)              # and the top of the neck
GH_SKULL = "tripo::Head_5"
GH_LET = (0.0, 0.2, 0.2, 0.2, 0.2, 0.15, 0.05)           # how the joints share the neck's letting out (the last is the skull)
GH_REF = Vector((0.07, 0.0, 0.42))                        # the middle of the saddle cloth (rides on Spine_4)
F_ = lambda f: (f % 48) / 48.0
# the reach, 0 (drawn back) to 1 (stretched out), by the game's own frame count (hind feet land at 26.5)
GH_REACH = [(F_(25), 0.0), (F_(28), 0.10), (F_(30.3), 0.42), (F_(32.6), 0.84), (F_(35), 1.0), (F_(38), 0.86), (F_(41.5), 0.70), (F_(45), 0.68),
            (F_(1), 0.66), (F_(5), 0.50), (F_(9), 0.32), (F_(13), 0.22), (F_(18), 0.12), (F_(22), 0.05)]
GH_LIFT_PEAK = F_(20.5)                                   # the poll's small rise above the saddle is greatest in mid-air


def gallop_head(act, reach=0.040, lift=0.0065, tuck=5.5, fwd=0.0, low=0.0, nose=0.0, stiff=6e-4, let_cost=0.12, let_max=0.030, report=True):
    """reach, lift: the poll's travel forward and up against the saddle, model units (peak to peak for reach; half
    of it for lift). tuck: degrees the face comes nearer the vertical at full reach. fwd, low: where the poll is
    carried, on average, forward of and below where the model's rest pose has it. nose: degrees the nose is poked out."""
    arm.animation_data.action = act
    pbs = arm.pose.bones
    names = GH_NECK + [GH_SKULL]
    rest = {n: arm.data.bones[n].matrix_local.copy() for n in names + ["tripo::Spine_7", "tripo::Spine_4"]}
    def turn(n, deg):
        q = rest[n].to_quaternion()
        return q.inverted() @ Quaternion(Vector((0, 1, 0)), math.radians(deg)) @ q
    def fk(M7, a, b, c=0.0, s=0.0):
        # s: the neck let out (or drawn in) along its own length, shared between its joints. A horse's neck does
        # this: the curve at its base straightens as it reaches. Without it the poll could only reach by dropping.
        M, par, out = M7, "tripo::Spine_7", {}
        for i, n in enumerate(GH_NECK):
            M = M @ (rest[par].inverted() @ rest[n]) @ Matrix.Translation((0, s * GH_LET[i], 0)) @ turn(n, a * GH_LOW[i] + b * GH_UP[i]).to_matrix().to_4x4()
            out[n] = M; par = n
        out[GH_SKULL] = M @ (rest[par].inverted() @ rest[GH_SKULL]) @ Matrix.Translation((0, s * GH_LET[-1], 0)) @ turn(GH_SKULL, c).to_matrix().to_4x4()
        return out
    slope = lambda M: math.degrees(math.atan2((M.to_3x3() @ Vector((0, 1, 0))).z, (M.to_3x3() @ Vector((0, 1, 0))).x))
    rc = gb_periodic(GH_REACH); rc_mean = float(np.mean([rc(i / 200) for i in range(200)]))
    P0 = rest[GH_SKULL].translation.copy(); A0 = slope(rest[GH_SKULL])
    worst = 0.0; rows = []
    def solve(M7, T, v, v0, mu):
        """Damped: the poll is brought to T by the two turns and the letting out, each held towards the neck's own
        carriage v0 so that it is never forced into a knot for the sake of a last centimetre."""
        v = list(v); W_ = (mu, mu, let_cost)
        for _ in range(14):
            p = fk(M7, v[0], v[1], 0.0, v[2])[GH_SKULL].translation
            cols = []
            for j, h in enumerate((0.5, 0.5, 0.002)):
                u = list(v); u[j] += h; q = fk(M7, u[0], u[1], 0.0, u[2])[GH_SKULL].translation
                cols.append([(q.x - p.x) / h, (q.z - p.z) / h] + [W_[j] if i == j else 0.0 for i in range(3)])
            J_ = np.array(cols).T
            e = np.array([T.x - p.x, T.z - p.z] + [W_[j] * (v0[j] - v[j]) for j in range(3)])
            d = np.linalg.lstsq(J_, e, rcond=None)[0]
            d[:2] = np.clip(d[:2], -6, 6); d[2] = np.clip(d[2], -0.01, 0.01)
            v = [v[j] + float(d[j]) for j in range(3)]; v[2] = max(-0.012, min(let_max, v[2]))
            if abs(d[0]) + abs(d[1]) + 100 * abs(d[2]) < 1e-3: break
        return v
    frames = []
    for f in range(N):
        scene.frame_set(f)
        M7 = pbs["tripo::Spine_7"].matrix.copy()
        S = pbs["tripo::Spine_4"].matrix @ rest["tripo::Spine_4"].inverted() @ GH_REF
        r = float(rc(f / N))
        T = P0 + (S - GH_REF) + Vector((fwd + reach * (r - rc_mean), 0.0, -low + lift * math.cos(2 * math.pi * (f / N - GH_LIFT_PEAK))))
        frames.append((M7, T, r))
    # the carriage the neck keeps: the one that puts the poll on its average mark with the least bending
    v0 = [0.0, 0.0, 0.0]
    for _ in range(6):
        vs = np.array([solve(M7, T, v0, v0, 2e-4) for M7, T, r in frames]); v0 = [float(vs[:, 0].mean()), float(vs[:, 1].mean()), 0.0]
    a0, b0 = v0[0], v0[1]; v = list(v0)
    for f in range(N + 1):
        k = f % N
        scene.frame_set(f)
        M7, T, r = frames[k]
        v = solve(M7, T, v, v0, stiff); a, b, st = v
        out = fk(M7, a, b, 0.0, st)
        worst = max(worst, (Vector((T.x, 0, T.z)) - Vector((out[GH_SKULL].translation.x, 0, out[GH_SKULL].translation.z))).length)
        # the skull's own angle in space: its rest angle, the nose poked out by 'nose', tucked in as the neck reaches
        c = slope(out[GH_SKULL]) - (A0 + nose - tuck * (r - rc_mean))
        for i, n in enumerate(GH_NECK):
            pbs[n].rotation_quaternion = turn(n, a * GH_LOW[i] + b * GH_UP[i]); pbs[n].location = (0, st * GH_LET[i], 0)
        pbs[GH_SKULL].rotation_quaternion = turn(GH_SKULL, c); pbs[GH_SKULL].location = (0, st * GH_LET[-1], 0)
        for n in names:
            pbs[n].keyframe_insert("rotation_quaternion", frame=f); pbs[n].keyframe_insert("location", frame=f)
        rows.append((f, a, b, c, st))
    if report:
        A = np.array(rows)
        print("head and neck solved for %s: carried at %.1f and %.1f; base of the neck %.1f to %.1f degrees, top %.1f to %.1f, skull %.1f to %.1f, let out %.4f to %.4f; furthest from its mark %.4f" % (
            act.name, a0, b0, A[:, 1].min(), A[:, 1].max(), A[:, 2].min(), A[:, 2].max(), A[:, 3].min(), A[:, 3].max(), A[:, 4].min(), A[:, 4].max(), worst))
