# The horse's shape drawn towards a racehorse's (1 Dec 2026). exec'd by build_racehorse_v2.py just before the detail levels.
#
# Measured against the owner's film of a real racehorse, the model's head is short from the eye to the nostril, its
# belly hangs about 8 cm too deep behind the girth, and its legs below the knee and hock are thick, even tubes. Nothing
# is re-skinned here: the model's own surface is kept and its vertices are moved, in the rest pose, by smooth fields.
# No bone moves and no clip changes: the face grows beyond the eye (the skull's joint and the ears stay put), the belly
# is drawn up between the girth and the stifle, and each leg bone's flesh is drawn in towards the bone between its joints.
# (owner, 1 Dec 2026, 22:09: the horses "looked deformed" in a race; he asked for the old horse back, keeping the new
# colours and detailing.) The three shape changes are OFF by default (SH_FACE, SH_TUCK, SH_LEG = 0): the horse's shape is
# the model's own again. Only the combing of the mane and tail still runs.
import numpy as np
CF = lambda k, d: float(os.environ.get(k, d))
_me = obj.data; _n = len(_me.vertices)
_co = np.array([v.co[:] for v in _me.vertices]); _gi = {g.index: g.name for g in obj.vertex_groups}
_W = {}
for v in _me.vertices:
    for g in v.groups:
        _W.setdefault(_gi[g.group], np.zeros(_n))[v.index] = g.weight
_w = lambda n: _W.get(n, np.zeros(_n))
_sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
_bone = lambda n: (np.array(arm.data.bones[n].head_local), np.array(arm.data.bones[n].tail_local))
_new = _co.copy()

# 1. the face: longer from the eye forward
FACE = CF("SH_FACE", 0.0)                                # how much longer the face is made beyond the eye (owner, 1 Dec: at 0.27 "the head is too long now")
if FACE:
    P = _bone("tripo::Head_5")[0]; N = np.array([0.488, 0.0, 0.405]); a = (N - P) / np.linalg.norm(N - P)
    rel = _co - P; s = rel @ a; off = np.linalg.norm(rel - np.outer(s, a), axis=1)
    S0, S1 = CF("SH_FACE_S0", 0.050), CF("SH_FACE_S1", 0.085)       # the stretch comes in between here (just in front of the eye)
    u = np.clip((s - S0) / (S1 - S0), 0, 1); grow = (S1 - S0) * (u ** 3 - u ** 4 / 2) + np.maximum(s - S1, 0) * 1.0      # the integral of the stretch (0 behind the eye, 1 beyond S1)
    near = (1 - _sm((off - 0.075) / 0.03)) * (_co[:, 0] > 0.33)
    _new += np.outer(FACE * grow * near, a)
    DEEP = CF("SH_FACE_DEEP", 0.06)                      # and a touch deeper through the jaw and muzzle
    perp = rel - np.outer(s, a); _new += perp * (DEEP * _sm((s - 0.02) / 0.05) * near)[:, None]
    print("face: %d vertices moved, the nose %.3f further out" % (int((FACE * grow * near > 1e-4).sum()), float((FACE * grow * near).max())))

# 2. the belly: tucked up behind the girth
TUCK = CF("SH_TUCK", 0.0)
if TUCK:
    limb = sum(_w(n) for n in _W if "Limb" in n)
    x, y, z = _co.T
    along = _sm((0.11 - x) / 0.14) * (0.45 + 0.55 * _sm((x + 0.235) / 0.11))     # nothing at the girth, most in front of the stifle, less between the thighs
    down = _sm((CF("SH_TUCK_Z", 0.335) - z) / 0.085)
    amt = TUCK * along * down * (1 - _sm((limb - 0.15) / 0.5)) * (x > -0.26) * (z > 0.15)
    _new[:, 2] += amt; _new[:, 1] *= 1 - 0.35 * amt / max(TUCK, 1e-9) * CF("SH_TUCK_IN", 0.10)       # and drawn in a little at the flank
    print("belly: %d vertices moved, up to %.3f" % (int((amt > 1e-4).sum()), float(amt.max())))

# 3. the legs: finer between the joints
LEG = CF("SH_LEG", 0.0)
if LEG:
    moved = np.zeros(_n)
    for pre in ("tripo::0_Left_Limb_", "tripo::0_Right_Limb_", "tripo::1_Left_Limb_", "tripo::1_Right_Limb_"):
        fore = pre.startswith("tripo::0")
        for k, shape in ((1, "taper"), (2, "shaft"), (3, "shaft"), (4, "hoof")):
            h, t = _bone(pre + str(k)); ax = (t - h) / np.linalg.norm(t - h); L = np.linalg.norm(t - h)
            rel = _co - h; tt = np.clip((rel @ ax) / L, 0, 1); rad = rel - np.outer(rel @ ax, ax)
            if shape == "taper": f = -CF("SH_LEG_ARM", 0.10) * _sm((tt - 0.25) / 0.6)                       # the forearm and gaskin: drier towards the knee and hock
            elif shape == "shaft": f = -(CF("SH_LEG_CANNON", 0.17) if k == 2 else CF("SH_LEG_PASTERN", 0.08)) * np.sin(np.pi * tt) ** 0.8   # the cannon and pastern: fine in the shaft, the joints left full
            else: f = CF("SH_LEG_HOOF", 0.07) * _sm(tt / 0.5)                                               # the hoof a little bigger
            wk = _w(pre + str(k)); _new += rad * (LEG * f * wk)[:, None]; moved = np.maximum(moved, np.abs(f) * wk)
    print("legs: %d vertices moved" % int((moved > 1e-3).sum()))

# 3b. the hind legs: a proper second thigh. (owner, 1 Dec, 22:27: "the horses back legs still look odd to me it might be the
# front legs are so much more powerful looking"; then his film of a galloping chestnut, "try to match it".) On the film
# the hind leg is deep from front to back all the way from the stifle to just above the hock; the model's was a thin
# post from the stifle down. Deeper front to back only (a horse's second thigh is flat from side to side), fullest
# just below the stifle and running out before the hock; the lower end of the thigh is filled to meet it.
GASKIN = CF("SH_GASKIN", 0.42)
if GASKIN:
    moved = 0
    for pre in ("tripo::1_Left_Limb_", "tripo::1_Right_Limb_"):
        h0, t0 = _bone(pre + "0"); h1, t1 = _bone(pre + "1")
        for (h, t, prof, k) in ((h1, t1, lambda u: _sm(u / 0.12) ** 0.5 * (1 - _sm((u - 0.30) / 0.62)), 1), (h0, t0, lambda u: CF("SH_GASKIN_TH", 0.45) * _sm((u - 0.45) / 0.5), 0)):
            ax = (t - h) / np.linalg.norm(t - h); L = np.linalg.norm(t - h)
            rel = _co - h; u = np.clip((rel @ ax) / L, 0, 1); rad = rel - np.outer(rel @ ax, ax)
            fa = np.cross(ax, np.array([0.0, 1.0, 0.0])); fa /= np.linalg.norm(fa)                 # across the bone, in the horse's side plane
            wk = _w(pre + str(k)); amt = GASKIN * prof(u) * wk
            _new += np.outer((rad @ fa) * amt, fa); moved += int((amt > 0.01).sum())
    print("second thighs: %d vertices moved" % moved)

# 3c. the tail: a long plume. On the owner's film the tail streams out about half as long again as the model's short
# fan, and is slimmer for its length. The hair is drawn out along the tail's own line and drawn in a little across it.
TAIL_LONG = CF("SH_TAIL_LONG", 0.45); TAIL_SLIM = CF("SH_TAIL_SLIM", 0.18)
if TAIL_LONG or TAIL_SLIM:
    tw_ = sum(_w("bone_%d" % k) for k in range(34, 41)); d0 = _bone("bone_34")[0]; d1 = _bone("bone_40")[1]; ax = (d1 - d0) / np.linalg.norm(d1 - d0); Lt = np.linalg.norm(d1 - d0)
    rel = _co - d0; s_ = rel @ ax; perp = rel - np.outer(s_, ax); u = np.clip(s_ / Lt, 0, 1.3)
    on = _sm((tw_ - 0.35) / 0.4) * (s_ > 0)
    _new += np.outer(on * TAIL_LONG * s_ * _sm(u / 0.5), ax) - perp * (on * TAIL_SLIM * _sm(u / 0.3))[:, None]
    print("tail: %d vertices drawn out" % int((on > 0.01).sum()))

for v, p in zip(_me.vertices, _new): v.co = p
_me.update()
print("shape: furthest any vertex moved %.4f" % float(np.linalg.norm(_new - _co, axis=1).max()))

# 4. the mane and tail: combed. They are modelled as rows of sharp spikes; the spikes are eased out (smoothing that
# does not shrink the whole) so the hair reads as a flowing mass with soft locks, not thorns. Hair only: the skin it
# grows from is held.
COMB = int(CF("SH_COMB", 14))
# (owner, 1 Dec, 22:27: "the tails also look a little odd still") the tail is left as the model has it; only the mane is combed
COMB_TAIL = CF("SH_COMB_TAIL", 1) > 0
if COMB:
    _co2 = np.array([v.co[:] for v in _me.vertices]); _pts = _w("__none__")
    hairf = np.zeros(_n, bool); skinf = np.zeros(_n, bool)
    _tailw = sum(_w("bone_%d" % k) for k in range(34, 41))
    col_layer = _me.color_attributes.get("Color")
    for p in _me.polygons:
        c_ = p.center; z_ = FACE_ZONE[p.index] if p.index < len(FACE_ZONE) else ""
        # (only the mane, the forelock and the tail itself: not the dark of the muzzle, the ears or the hind legs)
        is_hair = z_ == "points" and ((c_.z > 0.40 and 0.10 < c_.x < 0.365) or (c_.z > 0.535 and 0.365 <= c_.x < 0.41 and abs(c_.y) < 0.018) or (COMB_TAIL and all(_tailw[v] > 0.5 for v in p.vertices)))
        for v in p.vertices:
            if is_hair: hairf[v] = True
            else: skinf[v] = True
    free = hairf & ~skinf
    nb = [[] for _ in range(_n)]
    for e in _me.edges:
        a_, b_ = e.vertices
        if hairf[a_] and hairf[b_]: nb[a_].append(b_); nb[b_].append(a_)
    idx = np.where(free)[0]; rows = np.repeat(idx, [len(nb[i]) for i in idx]); cols = np.concatenate([nb[i] for i in idx]) if len(idx) else np.array([], int)
    P = _co2.copy(); deg_ = np.maximum(np.bincount(rows, minlength=_n), 1)[:, None]
    for it in range(COMB):
        for lam in (CF("SH_COMB_L", 0.55), -CF("SH_COMB_M", 0.50)):
            avg = np.zeros_like(P); np.add.at(avg, rows, P[cols]); avg /= deg_
            P[idx] = P[idx] + lam * (avg[idx] - P[idx])
    for i in idx: _me.vertices[i].co = P[i]
    _me.update(); print("hair combed: %d vertices, furthest moved %.4f" % (len(idx), float(np.linalg.norm(P - _co2, axis=1).max())))

# 5. the pale patch round the root of the tail: the coat's and the tail's colour masks did not add up to one there, so
# the grey texture showed through between them. The coat's mask is made up to the full.
_ca = _me.color_attributes.get("Color")
if _ca is not None and CF("SH_DOCK", 1):
    fixed = 0
    if _ca.domain == "CORNER":
        for p in _me.polygons:
            if FACE_ZONE[p.index] == "tack" and all(_me.vertices[vi].co.x < -0.14 and _me.vertices[vi].co.z > 0.28 for vi in p.vertices):
                for li in p.loop_indices: _ca.data[li].color = (1.0, 0.0, 0.0, _ca.data[li].color[3])       # (faces behind the saddle cloth that had been left untinted)
                fixed += len(p.loop_indices); continue
            if FACE_ZONE[p.index] not in ("coat", "points"): continue
            for li, vi in zip(p.loop_indices, p.vertices):
                c_ = _me.vertices[vi].co
                if c_.x < -0.14 and c_.z > 0.28:
                    col = _ca.data[li].color
                    if col[0] + col[1] < 0.995 and col[2] < 0.05: _ca.data[li].color = (1.0 - col[1], col[1], col[2], col[3]); fixed += 1
    else:
        for v in _me.vertices:
            if v.co.x < -0.14 and v.co.z > 0.28:
                col = _ca.data[v.index].color
                if col[0] + col[1] < 0.995 and col[2] < 0.05: _ca.data[v.index].color = (1.0 - col[1], col[1], col[2], col[3]); fixed += 1
    print("dock: %d colour entries made up (%s)" % (fixed, _ca.domain))
