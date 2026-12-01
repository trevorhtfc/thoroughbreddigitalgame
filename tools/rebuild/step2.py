# step2.py : the horse stood square from its frozen gallop, on a new skeleton with real joints.
# Each leg is a chain of joints; every vertex of a leg knows which bone it lies along and how far it is from the joint at
# either end, and near a joint it turns by its share of that joint's own turn (an arc, not a crease).
import numpy as np, json, sys
from scipy.spatial.transform import Rotation as Rot
from h3lib import *
d = np.load('horse1.npz'); V, tri, tz, W, gn = d['co'].astype(float), d['tri'], d['tz'], d['W'], list(d['gn']); B = json.load(open('bones.json'))
sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
LEGS = {"FL": "tripo::0_Left_Limb_", "FR": "tripo::0_Right_Limb_", "HL": "tripo::1_Left_Limb_", "HR": "tripo::1_Right_Limb_"}
ROOT0, ROOT1 = float(sys.argv[1]) if len(sys.argv) > 1 else 0.12, float(sys.argv[2]) if len(sys.argv) > 2 else 0.70
HIP = (-0.145, 0.377)                                    # the true hip joint, in the middle of the quarters (from gallop_legs.py)
deg = np.radians
def unit(a): a = np.asarray(a, float); return a / np.linalg.norm(a)
def along(a_deg): return np.array([np.cos(deg(a_deg)), 0.0, np.sin(deg(a_deg))])     # a direction in the horse's side plane, degrees up from forward
# how each bone lies when the horse stands square (degrees: -90 is straight down, -125 is down and back)
STAND = {"F": [-125.0, -90.0, -90.0, -52.0, -52.0], "H": [None, None, -90.0, -54.0, -54.0]}
BLEND = {"F": [0.0, 0.055, 0.022, 0.013, 0.008], "H": [0.0, 0.060, 0.026, 0.013, 0.008]}     # half-width of the bend at each joint (root, elbow/stifle, knee/hock, fetlock, coffin)
legW = {L: np.stack([W[:, gn.index(p + str(k))] for k in range(5)], axis=1) for L, p in LEGS.items()}
tot = {L: legW[L].sum(1) for L in LEGS}
def joints(L):
    p = LEGS[L]; J = [np.array(B[p + str(k)][0]) for k in range(5)] + [np.array(B[p + "4"][1])]
    if L[0] == "H": J[0] = np.array([HIP[0], J[0][1], HIP[1]])
    return J
def rot_between(a, b):
    a, b = unit(a), unit(b); ax = np.cross(a, b); s = np.linalg.norm(ax); c = float(a @ b)
    return Rot.identity() if s < 1e-9 else Rot.from_rotvec(ax / s * np.arctan2(s, c))
def pose_leg(L, J, dirs):
    """dirs: the direction each of the five bones is to point. Returns each bone's turn (about the joint at its head,
    in the rest pose's own frame, as a rotation vector) and the chain of whole-bone moves."""
    G = []; Rg = Rot.identity(); jn = J[0].copy(); rv = []
    for k in range(5):
        dk = J[k + 1] - J[k]; S = rot_between(Rg.apply(dk), dirs[k])                 # the world turn that puts this bone on its mark
        Rn = S * Rg; q = Rg.inv() * Rn                                               # the same turn seen in the rest pose (about J[k])
        rv.append(q.as_rotvec()); G.append((Rn, jn.copy(), J[k].copy()))             # the bone as a whole: x -> jn + Rn (x - J[k])
        jn = jn + Rn.apply(dk); Rg = Rn
    return rv, G
def bind(L, J):
    """Which bone each of the leg's vertices lies along, and its share (0..1) of the turn at the joint nearer to it."""
    m = np.where(tot[L] > 0.06)[0]; k = legW[L][m].argmax(1); P = V[m]
    bis = []                                                                         # the plane halving each joint's angle; normal points down the leg
    for j in range(1, 5): bis.append(unit(unit(J[j] - J[j - 1]) + unit(J[j + 1] - J[j])))
    joint = np.zeros(len(m), int); share = np.ones(len(m))
    for i in range(len(m)):
        kk = k[i]
        dp = (P[i] - J[kk]) @ bis[kk - 1] if kk >= 1 else 9.0                        # how far past the joint at the bone's head
        dd = (J[kk + 1] - P[i]) @ bis[kk] if kk <= 3 else 9.0                        # how far short of the joint at its tail
        hp = BLEND[L[0]][kk]; hd = BLEND[L[0]][kk + 1] if kk <= 3 else 1.0
        if kk >= 1 and dp < hp and dp / hp <= dd / hd: joint[i] = kk; share[i] = sm((dp + hp) / (2 * hp))
        elif kk <= 3 and dd < hd: joint[i] = kk + 1; share[i] = 1.0 - sm((dd + hd) / (2 * hd))
        else: joint[i] = kk; share[i] = 1.0
    root = sm((tot[L][m] - ROOT0) / ROOT1)                                              # how much of the leg's first turn the shoulder or quarter's skin takes
    share = np.where(joint == 0, root, share)
    return m, joint, share, root
def apply(P, J, rv, G, joint, share):
    out = np.empty_like(P)
    for j in range(5):
        s = joint == j
        if not s.any(): continue
        x = P[s]; part = Rot.from_rotvec(np.outer(share[s], rv[j]))                  # its share of this joint's turn, about the joint
        y = J[j] + part.apply(x - J[j])
        if j > 0: Rn, jn, j0 = G[j - 1]; y = jn + Rn.apply(y - j0)                   # then carried by the bone above
        out[s] = y
    return out
def ik2(S, a, b, T, fwd=1.0):
    """Two bones a, b from S to T in the side plane; the middle joint on the forward (fwd=1) or backward side."""
    dv = T - S; L = min(np.linalg.norm(dv), a + b - 1e-6); u = dv / np.linalg.norm(dv); n = np.array([-u[2], 0, u[0]]) * (1 if (-u[2]) * fwd > 0 else -1)
    ca = (a * a + L * L - b * b) / (2 * a * L); return S + a * (ca * u + np.sqrt(max(0, 1 - ca * ca)) * n)
bound = {L: bind(L, joints(L)) for L in LEGS}
def stand(V0, hock_drop=None, report=False):
    Vn = V0.copy(); info = {}
    for L in LEGS:
        J = joints(L); m, joint, share, root = bound[L]; lens = [np.linalg.norm(J[k + 1] - J[k]) for k in range(5)]
        if L[0] == "F": dirs = [along(a) for a in STAND["F"]]
        else:
            # the hock is put straight below a point a little behind the hip, at the height that stands the foot on the ground; the stifle falls where it must
            hock = np.array([J[0][0] - 0.085, J[0][1], J[0][2] - hock_drop[L]])
            st = ik2(J[0], lens[0], lens[1], hock, fwd=1.0)
            dirs = [unit(st - J[0]), unit(hock - st)] + [along(a) for a in STAND["H"][2:]]
        dirs = [np.array([v[0], 0.0, v[2]]) / np.hypot(v[0], v[2]) for v in dirs]     # legs straight under the horse, no splay
        rv, G = pose_leg(L, J, dirs)
        # skin that is only partly the leg's (the web behind the elbow, the fold of the flank) goes only part of the way
        part = sm((tot[L][m] - ROOT0) / ROOT1)[:, None]
        Vn[m] = V0[m] + part * (apply(V0[m], J, rv, G, joint, np.where(joint == 0, 1.0, share)) - V0[m])
        foot = m[(joint >= 3)]; info[L] = (float(Vn[foot, 2].min()), [np.degrees(np.linalg.norm(r)) for r in rv])
        info[L + "_J"] = [J[0]] + [g[1] + g[0].apply(J[k + 1] - g[2]) for k, g in enumerate(G)]
    return Vn, info
# the hind legs' reach found by standing them twice
drop = {"HL": 0.20, "HR": 0.20}
for it in range(6):
    Vn, info = stand(V, drop); fore = min(info["FL"][0], info["FR"][0])
    for L in ("HL", "HR"): drop[L] += (info[L][0] - fore)
Vn[:, 2] -= fore
for L in LEGS: print(L, "foot's lowest point %.4f; turns at root, elbow/stifle, knee/hock, fetlock, coffin: %s" % (info[L][0] - fore, " ".join("%.0f" % a for a in info[L][1])))
print("height at the withers and croup now: %.3f, %.3f (was %.3f, %.3f)" % (Vn[(np.abs(Vn[:, 0] - 0.2) < 0.02), 2].max(), Vn[(np.abs(Vn[:, 0] + 0.17) < 0.02), 2].max(), V[(np.abs(V[:, 0] - 0.2) < 0.02), 2].max(), V[(np.abs(V[:, 0] + 0.17) < 0.02), 2].max()))
Jn = {L: [(np.array(p) - np.array([0, 0, fore])).tolist() for p in info[L + "_J"]] for L in LEGS}
np.savez("horse2.npz", co=Vn, tri=tri, tz=tz, W=W, gn=np.array(gn)); json.dump(Jn, open("joints2.json", "w"))
col = np.where((tz == "points")[:, None], (0.15, 0.13, 0.12), np.where((tz == "new")[:, None], (0.66, 0.44, 0.28), (0.62, 0.40, 0.25)))
L_ = (-0.52, 0.52, -0.02, 0.62)
if len(sys.argv) > 3:
    sheet(sys.argv[3], [("near fore", Vn, tri, col, "side", (0.0, 0.42, 0.0, 0.5), True), ("far fore", Vn, tri, col, "far", (-0.42, 0.0, 0.0, 0.5), True), ("near hind", Vn, tri, col, "side", (-0.4, 0.0, 0.0, 0.5), True), ("far hind", Vn, tri, col, "far", (0.0, 0.4, 0.0, 0.5), True)], cols=4, size=(5, 6), dpi=60)
else:
    sheet("step2_check.png", [("stood square, near side", Vn, tri, col, "side", L_), ("far side", Vn, tri, col, "far", L_), ("from the front", Vn, tri, col, "front", (-0.3, 0.3, -0.02, 0.62)), ("from behind", Vn, tri, col, "back", (-0.3, 0.3, -0.02, 0.62)),
                          ("three-quarter", Vn, tri, col, "q"), ("as it was", V, tri, col, "side", L_)], cols=2, size=(9, 5.4), dpi=62)
