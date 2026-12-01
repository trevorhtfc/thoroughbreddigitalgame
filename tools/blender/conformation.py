# The horse's shape drawn towards a racehorse's (1 Dec 2026). exec'd by build_racehorse_v2.py just before the detail levels.
#
# Measured against the owner's film of a real racehorse, the model's head is short from the eye to the nostril, its
# belly hangs about 8 cm too deep behind the girth, and its legs below the knee and hock are thick, even tubes. Nothing
# is re-skinned here: the model's own surface is kept and its vertices are moved, in the rest pose, by smooth fields.
# No bone moves and no clip changes: the face grows beyond the eye (the skull's joint and the ears stay put), the belly
# is drawn up between the girth and the stifle, and each leg bone's flesh is drawn in towards the bone between its joints.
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
FACE = CF("SH_FACE", 0.27)                               # how much longer the face is made beyond the eye (0.30: the head a fifth longer)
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
TUCK = CF("SH_TUCK", 0.032)
if TUCK:
    limb = sum(_w(n) for n in _W if "Limb" in n)
    x, y, z = _co.T
    along = _sm((0.11 - x) / 0.14) * (0.45 + 0.55 * _sm((x + 0.235) / 0.11))     # nothing at the girth, most in front of the stifle, less between the thighs
    down = _sm((CF("SH_TUCK_Z", 0.335) - z) / 0.085)
    amt = TUCK * along * down * (1 - _sm((limb - 0.15) / 0.5)) * (x > -0.26) * (z > 0.15)
    _new[:, 2] += amt; _new[:, 1] *= 1 - 0.35 * amt / max(TUCK, 1e-9) * CF("SH_TUCK_IN", 0.10)       # and drawn in a little at the flank
    print("belly: %d vertices moved, up to %.3f" % (int((amt > 1e-4).sum()), float(amt.max())))

# 3. the legs: finer between the joints
LEG = CF("SH_LEG", 1.0)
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

for v, p in zip(_me.vertices, _new): v.co = p
_me.update()
print("shape: furthest any vertex moved %.4f" % float(np.linalg.norm(_new - _co, axis=1).max()))
