# A human body from MakeHuman's base mesh (CC0), shaped by its body-type targets and posed by its skeleton.
import json, math, os, re
import numpy as np
MH = os.environ.get("MH", "/home/claude/mh/mh/makehuman/data")
def _load():
    V, G, g = [], {}, None
    for l in open(MH + "/3dobjs/base.obj"):
        if l.startswith("v "): V.append([float(t) for t in l.split()[1:4]])
        elif l.startswith("g "): g = l[2:].strip()
        elif l.startswith("f "): G.setdefault(g, []).append([int(t.split("/")[0]) - 1 for t in l.split()[1:]])
    return np.array(V), G
V0, GROUPS = _load()
SK = json.load(open(MH + "/rigs/default.mhskel")); WT = json.load(open(MH + "/rigs/default_weights.mhw"))["weights"]
BONES = []
def _ord(b):
    if b in BONES: return
    p = SK["bones"][b]["parent"]
    if p: _ord(p)
    BONES.append(b)
for b in SK["bones"]: _ord(b)
BI = {b: i for i, b in enumerate(BONES)}
W = np.zeros((len(V0), len(BONES)), np.float32)
for b, l in WT.items():
    for v, w in l: W[int(v), BI[b]] += w
_s = W.sum(1); W[_s < 1e-6, BI["root"]] = 1; W /= W.sum(1, keepdims=True)
_T = {}
def target(name):
    if name not in _T:
        i, d = [], []
        for l in open(MH + "/targets/macrodetails/" + name + ".target"):
            p = l.split()
            if len(p) == 4 and p[0][0] != "#": i.append(int(p[0])); d.append([float(t) for t in p[1:]])
        _T[name] = (np.array(i, int), np.array(d, float).reshape(-1, 3))
    return _T[name]
def shape(lady=False, old=0.0, heavy=0.0, muscle=0.0, tall=0.0, race=(1, 0, 0)):
    """old, heavy, tall, muscle: 0 average; heavy, tall, muscle -1..1, old 0..1. Metres, y up, facing +z, feet on 0."""
    V = V0.copy(); g = "female" if lady else "male"; rs = np.array(race, float); rs = rs / rs.sum()
    def add(n, w):
        if abs(w) > 1e-4: i, d = target(n); V[i] += d * w
    for age, a in (("young", 1 - old), ("old", old)):
        for r, w in zip(("caucasian", "african", "asian"), rs): add("%s-%s-%s" % (r, g, age), a * w)
        for ms, mw in (("average", 1 - abs(muscle)), ("max" if muscle > 0 else "min", abs(muscle))):
            for ws, ww in (("average", 1 - abs(heavy)), ("max" if heavy > 0 else "min", abs(heavy))): add("universal-%s-%s-%smuscle-%sweight" % (g, age, ms, ws), a * mw * ww)
        if tall: add("height/%s-%s-averagemuscle-averageweight-%sheight" % (g, age, "max" if tall > 0 else "min"), a * abs(tall))
    V *= 0.1; V[:, 1] -= V[:13380, 1].min(); return V
def joints(V): return {k: V[ids].mean(0) for k, ids in SK["joints"].items()}
def align(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -0.9999: v = np.array([0, 0, 1.0]); return 2 * np.outer(v, v) - np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def rot(ax, a):
    ax = np.array(ax, float); ax /= np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
class Pose:
    """dirs: bone -> the way it should point in the world; turns: bone -> an extra turn (3x3) in its own standing frame."""
    def __init__(s, V, dirs={}, turns={}, move=(0, 0, 0)):
        J = joints(V); s.J = J; s.M = {}
        for b in BONES:
            d = SK["bones"][b]; h, t = J[d["head"]], J[d["tail"]]; P = s.M[d["parent"]] if d["parent"] else (np.eye(3), np.array(move, float))
            R = np.eye(3)
            nx = {"upperleg01": "lowerleg01", "lowerleg01": "foot", "upperarm01": "lowerarm01", "lowerarm01": "wrist"}.get(b[:-2])      # (a limb is aimed joint to joint)
            if b in dirs: R = align((J[SK["bones"][nx + b[-2:]]["head"]] if nx else t) - h, P[0].T @ np.array(dirs[b], float))
            if b in turns: R = R @ turns[b] if b in dirs else turns[b]
            Rw = P[0] @ R; s.M[b] = (Rw, P[0] @ h + P[1] - Rw @ h)
        s.R = np.stack([s.M[b][0] for b in BONES]); s.t = np.stack([s.M[b][1] for b in BONES])
    def __call__(s, V, w): return np.einsum("vb,bij,vj->vi", w, s.R, V) + w @ s.t
    def at(s, b, end="head"): p = s.J[SK["bones"][b][end]]; R, t = s.M[b]; return R @ p + t
