# Racegoers on real bodies: clothes cut from the body itself, eased, smoothed and hung; hats and things in the hand from people_racegoers.py.
import os, sys, math, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else "/home/claude/fig")
import numpy as np, bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import body as B
REPO = "/home/claude/trevorhtfc/thoroughbreddigitalgame"; os.environ["REPO"] = REPO
exec(open(REPO + "/tools/blender/people_racegoers.py").read().split("def person(var):")[0])      # Fig, tube, frame, hat2, MATS, MAT
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
wsum = lambda pat: B.W[:, [i for i, b in enumerate(B.BONES) if B.re.match(pat, b)]].sum(1)
ARM, HAND = wsum(r"(upperarm|lowerarm|wrist|finger|metacarpal)"), wsum(r"(wrist|finger|metacarpal)")
LEG, FOOT = wsum(r"(upperleg|lowerleg|foot|toe)"), wsum(r"(foot|toe)")
HEAD = wsum(r"(head|neck03|jaw|oris|eye|oculi|levator|orbicularis|risorius|special|temporalis|tongue)")
NECK = wsum(r"neck")
TG = B.GROUPS["helper-tights"]; TI = np.array(sorted({i for f in TG for i in f})); BODY = [f for f in B.GROUPS["body"]]

def curl(J, s, a):                                      # fingers a little bent
    w, i, p = J["wrist.%s____head" % s], J["finger2-1.%s____head" % s], J["finger5-1.%s____head" % s]
    n = np.cross(i - w, p - w) * (1 if s == "L" else -1); n /= np.linalg.norm(n); T = {}
    for f in range(2, 6):
        for k in (1, 2, 3):
            b = "finger%d-%d.%s" % (f, k, s); d = J[B.SK["bones"][b]["tail"]] - J[B.SK["bones"][b]["head"]]
            T[b] = B.rot(np.cross(d, n), a * (0.8 + 0.12 * f)) @ (B.rot(n, (f - 3) * -0.11 * (1 if s == 'L' else -1)) if k == 1 else np.eye(3))
    d = J[B.SK["bones"]["finger1-2.%s" % s]["tail"]] - J[B.SK["bones"]["finger1-2.%s" % s]["head"]]; to = i - J["finger1-2.%s____head" % s]
    T["finger1-2." + s] = B.rot(np.cross(d, to), 0.45); return T

class Mesh:                                             # points at rest, faces, a material a face, and the weights
    def __init__(s, v, f, mat, w=None): s.v = np.asarray(v, float); s.f = [tuple(x) for x in f]; s.m = [mat] * len(s.f) if isinstance(mat, str) else list(mat); s.w = w
def sub(V, faces, keep, mat):
    fs = [f for f in faces if keep(f)]; ids = np.array(sorted({i for f in fs for i in f})); ix = {j: k for k, j in enumerate(ids)}
    return Mesh(V[ids], [[ix[i] for i in f] for f in fs], mat, B.W[ids].copy()), ids
def bm_of(M):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in M.v]
    for f, m in zip(M.f, M.m):
        try: x = bm.faces.new([vs[i] for i in f]); x.material_index = MATS.index(m)
        except ValueError: pass
    bm.normal_update(); return bm
def from_bm(bm, V):
    bm.verts.index_update(); bm.normal_update(); M = Mesh([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], [MATS[f.material_index] for f in bm.faces]); bm.free(); return M
def near_w(V):                                          # weights for anything sewn on: from the body's own surface near by
    kd = KDTree(len(TI)); [kd.insert(V[i], k) for k, i in enumerate(TI)]; kd.balance()
    def go(P):
        out = np.zeros((len(P), len(B.BONES)))
        for k, p in enumerate(P):
            n = kd.find_n(p, 5); q = np.array([1 / (d + 1e-3) ** 2 for _, _, d in n]); q /= q.sum(); out[k] = sum(a * B.W[TI[j]] for a, (_, j, _) in zip(q, n))
        return out
    return go
def smooth(v, faces, it, lam=0.5, hold=None):
    n = len(v); a, b = [], []
    for f in faces:
        for i in range(len(f)): a += [f[i], f[(i + 1) % len(f)]]; b += [f[(i + 1) % len(f)], f[i]]
    a, b = np.array(a), np.array(b); c = np.bincount(a, minlength=n).astype(float); v = v.copy()
    for _ in range(it):
        s = np.stack([np.bincount(a, weights=v[b, k], minlength=n) for k in range(3)], 1) / np.maximum(c, 1)[:, None]
        d = (s - v) * lam; v += d if hold is None else d * hold[:, None]
    return v
def normals(v, faces):
    n = np.zeros_like(v)
    for f in faces:
        p = v[list(f)]; q = np.cross(p[2] - p[0], p[-1] - p[1]) if len(f) == 4 else np.cross(p[1] - p[0], p[2] - p[0]); n[list(f)] += q
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
def limb(v, w, line, prof, least, mix=0.75):            # cloth round a limb: a soft tube of its own, never tighter than the limb
    line = np.array(line); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; best = np.full(len(v), 9.0); C = np.zeros_like(v); S = np.zeros(len(v))
    for k in range(len(line) - 1):
        d = line[k + 1] - line[k]; t = np.clip((v - line[k]) @ d / (d @ d), 0 if k else -0.3, 1 if k < len(line) - 2 else 1.3); c = line[k] + t[:, None] * d; r = np.linalg.norm(v - c, axis=1); q = r < best; best[q] = r[q]; C[q] = c[q]; S[q] = L[k] + t[q] * (L[k + 1] - L[k])
    r = np.maximum(best * (1 - mix) + np.interp(S / L[-1], *zip(*prof)) * mix, best + least); return v + (C + (v - C) / np.maximum(best, 1e-4)[:, None] * r[:, None] - v) * w[:, None], S / L[-1]
def loop_at(bm):                                        # the open edge lowest down, in order round
    e = [x for x in bm.edges if x.is_boundary]; seen, loops = set(), []
    for x in e:
        if x in seen: continue
        lp, v, cur = [], x.verts[0], x
        while cur and cur not in seen: seen.add(cur); lp.append(v); v = cur.other_vert(v); cur = next((q for q in v.link_edges if q.is_boundary and q not in seen), None)
        loops.append(lp)
    return min((l for l in loops if len(l) > 8), key=lambda l: sum(v.co.y for v in l) / len(l))
def cut(bm, co, no, keep_below=False):                  # keep what lies on the +no side
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=co, plane_no=no, clear_inner=True)

def split(M, fn):                                       # cut a mesh cleanly where fn(points) crosses nought; says which side each face lies on
    v = [tuple(q) for q in M.v]; w = list(M.w) if M.w is not None else None; s = list(fn(np.array(M.v))); memo, F, G, S = {}, [], [], []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in memo:
            t = s[a] / (s[a] - s[b]); t = min(max(t, 0.02), 0.98); v.append(tuple(np.array(v[a]) * (1 - t) + np.array(v[b]) * t)); s.append(0.0); memo[k] = len(v) - 1
            if w is not None: w.append(w[a] * (1 - t) + w[b] * t)
        return memo[k]
    for f, m in zip(M.f, M.m):
        sg = [s[i] > 0 for i in f]
        if all(sg) or not any(sg): F.append(f); G.append(m); S.append(sg[0]); continue
        P, N = [], []
        for k in range(len(f)):
            a, b = f[k], f[(k + 1) % len(f)]; (P if s[a] > 0 else N).append(a)
            if (s[a] > 0) != (s[b] > 0): c = mid(a, b); P.append(c); N.append(c)
        for q, side in ((P, True), (N, False)):
            if len(q) >= 3: F.append(tuple(q)); G.append(m); S.append(side)
    return Mesh(v, F, G, np.array(w) if w is not None else None), np.array(S)
def clip(M, fn): N, S = split(M, fn); N.f = [f for f, k in zip(N.f, S) if k]; N.m = [m for m, k in zip(N.m, S) if k]; return N
def paint(M, fn, mat, only=None): N, S = split(M, fn); N.m = [mat if k and (only is None or m in only) else m for m, k in zip(N.m, S)]; return N
def fig_mesh(F):                                        # a Fig's own mesh, turned to this file's axes
    F.bm.verts.index_update(); return Mesh([(v.co.x, v.co.z, v.co.y) for v in F.bm.verts], [[v.index for v in reversed(f.verts)] for f in F.bm.faces], [MATS[f.material_index] for f in F.bm.faces])

def racegoer(p):
    lady = p["lady"]; V = B.shape(lady, p.get("old", 0), p.get("heavy", 0), p.get("muscle", 0), p.get("tall", 0), p.get("race", (1, 0, 0))); J = B.joints(V); jh = lambda b, e="head": J[B.SK["bones"][b][e]]
    top = V[:13380, 1].max(); K = top / 1.748; out = []; nw = near_w(V); Wd = B.W
    for s in "LR": pass
    SHO, ELB, WRI = [{s: jh(b + "." + s) for s in "LR"} for b in ("upperarm01", "lowerarm01", "wrist")]; HIP, KNE, ANK = [{s: jh(b + "." + s) for s in "LR"} for b in ("upperleg01", "lowerleg01", "foot")]
    ey_ = np.mean([V[i] for f in B.GROUPS['helper-l-eye'] for i in f], 0); mc = np.exp(-((np.abs(V[:, 0]) - 0.027 * K) / 0.011) ** 2 - ((V[:, 1] - (ey_[1] - 0.066 * K)) / 0.012) ** 2) * (V[:, 2] > ey_[2] - 0.03) * (np.arange(len(V)) < 13380); V[:, 1] += 0.0068 * mc; V[:, 0] += np.sign(V[:, 0]) * 0.0025 * mc      # the start of a smile
    crotch = V[TI][(np.abs(V[TI][:, 0]) < 0.012) & (V[TI][:, 1] < HIP["L"][1])][:, 1].min(); waist = jh("spine04", "tail")[1]
    # ---- skin: head and neck, hands, and what a dress leaves bare
    fw = lambda A: (lambda f: min(A[i] for i in f))
    kind = p.get("outfit"); tails = kind == "morning"
    # ---- trousers
    if not lady:
        tr, ti = sub(V, TG, lambda f: max(V[i, 1] for i in f) < waist + 0.03 and max(ARM[i] for i in f) < 0.1 and max(FOOT[i] for i in f) < 0.75, {"morning": "fig_grey", "suit": "fig_suit", "shirt": "fig_suit", "blazer": "fig_stone"}[kind]); lw = sm(0.3, 0.9, LEG[ti]) * sm(crotch + 0.03, crotch - 0.06, tr.v[:, 1]); vv = smooth(tr.v, tr.f, 8, 0.5, 1 - lw); vv += normals(vv, tr.f) * (0.008 * (1 - lw))[:, None]
        for s in "LR": vv, _ = limb(vv, lw * (vv[:, 0] * (1 if s == "L" else -1) > 0), [HIP[s] + (0, -0.05, 0), KNE[s], ANK[s] + (0, -0.01, 0.0)], [(0, 0.090 * K), (0.5, 0.082 * K), (1, 0.088 * K)], 0.007, 0.8)
        low = vv[:, 1] < ANK["L"][1] + 0.02; vv[:, 1] = np.where(low, np.maximum(vv[:, 1], 0.040), vv[:, 1]); tr.v = vv; 
        tr = clip(tr, lambda q: (waist + 0.02 if tails or kind == "shirt" else crotch + 0.02) - q[:, 1]); out.append(("trousers", tr))
    # ---- the cloth of the upper body, sleeves and all
    side = {i: ("L" if V[i, 0] > 0 else "R") for i in TI}
    up, ids = sub(V, TG, lambda f: min(V[i, 1] for i in f) > crotch - 0.02 and max(FOOT[i] for i in f) < 0.1, "fig_frock" if lady else "fig_main")
    arm = sm(0.35, 0.95, ARM[ids]); v = up.v; hold = 1 - arm
    v = smooth(v, up.f, 10 if lady else 26, 0.5, hold); v += normals(v, up.f) * ((0.007 if lady else 0.020) * hold)[:, None]
    if not lady:                                        # shoulders squared a little, chest full, waist gently in
        y = v[:, 1]; v[:, 1] += 0.010 * hold * sm(0.10, 0.17, np.abs(v[:, 0])) * sm(SHO["L"][1] - 0.05, SHO["L"][1] + 0.02, y)
    sl = p.get("sleeve", "long")
    along = np.zeros(len(v))
    for s in "LR":
        w = arm * ((ids >= 0) & (v[:, 0] * (1 if s == "L" else -1) > 0))
        prof = [(0, 0.046 * K), (0.16, 0.053 * K), (0.45, 0.052 * K), (0.55, 0.051 * K), (1.0, 0.041 * K)] if not lady else [(0, 0.052), (0.3, 0.050), (0.55, 0.043), (1, 0.030)]
        v, a = limb(v, w, [SHO[s], ELB[s], WRI[s]], prof, 0.006 if lady else 0.009, 0.8 if not lady else 0.6); along = np.where(w > 0.2, a, along)
    if not lady:
        q = tr.v; q = q[(q[:, 1] > crotch - 0.06) & (q[:, 1] < crotch + 0.08)]; hx, hz1, hz0 = np.abs(q[:, 0]).max() + 0.014, q[:, 2].max() + 0.016, q[:, 2].min() - 0.030
        y = v[:, 1]; b0 = (hold > 0.9) & (np.abs(y - waist) < 0.03); wx, wz1, wz0 = np.abs(v[b0][:, 0]).max(), v[b0][:, 2].max(), v[b0][:, 2].min(); t = np.clip((waist - y) / (waist - crotch - 0.02), 0, 1) ** 0.8      # below the waist the cloth hangs as one smooth oval, clear of the trousers
        X, Z1, Z0 = wx + (hx - wx) * t, wz1 + (hz1 - wz1) * t, wz0 + (hz0 - wz0) * t; zc_ = (Z1 + Z0) / 2; dz = (Z1 - Z0) / 2; an = np.arctan2(v[:, 0] / X, (v[:, 2] - zc_) / dz); k = sm(waist + 0.04, waist - 0.05, y) * hold; pw = 0.92
        ox = np.sign(np.sin(an)) * np.abs(np.sin(an)) ** pw * X; oz = zc_ + np.sign(np.cos(an)) * np.abs(np.cos(an)) ** pw * dz; v[:, 0] += (ox - v[:, 0]) * k; v[:, 2] += (oz - v[:, 2]) * k
    up.v = v; lim = {"long": 0.985, "short": 0.30, "none": 0.03, "elbow": 0.52}[sl]
    hem0 = crotch + (0.125 if lady else 0.045); neckY = jh("neck01")[1]
    if lim < 9: up.w = None; keep = along.copy(); up = clip(up, lambda q: lim - (np.r_[keep, np.zeros(len(q) - len(keep))]))
    if lady and p.get("neck", "open") == "open":
        up.w = None; sx_ = SHO["L"][0]
        up = clip(up, lambda q: (0.085 if sl != "none" else 0.075) ** 2 * 0 + np.where(q[:, 1] > neckY - 0.20, np.sqrt((q[:, 0] / (sx_ - 0.020)) ** 2 + ((q[:, 1] - (neckY + 0.03)) / (0.135 if True else 0) * np.where(q[:, 2] > 0.0, 1, 1.5)) ** 2) - 1, 1.0))
    bm = bm_of(up)
    kind = p.get("outfit"); tails = kind == "morning"
    if lady:                                            # the neckline: a shallow scoop, or up to the throat
        if p.get("neck", "open") != "open": cut(bm, (0, neckY + 0.012, 0), (0, -1, 0))
    else: cut(bm, (0, neckY + 0.010, 0.0), (0, -1, 0.25))
    cut(bm, (0, hem0, 0), (0, 1, 0))
    [bm.verts.remove(x) for x in list(bm.verts) if not x.link_faces]
    lp = loop_at(bm); base = np.array([x.co[:] for x in lp]); cen = np.array([0, 0, (base[:, 2].max() + base[:, 2].min()) / 2]); ang = np.arctan2(base[:, 0], base[:, 2] - cen[2]); y0 = base[:, 1].mean(); rows = [lp]; info = {}
    if lady: hem = p.get("hem", 0.40) * K; fl = {"aline": 0.50, "tea": 0.75, "pencil": 0.02, "long": 0.60}[p.get("cut", "aline")]; nr = 9 if hem > 0.2 else 12; nf = 7
    else: hem = (0.50 if tails else crotch - 0.045) ; fl = 0.10 if tails else 0.035; nr = 7 if tails else 3; nf = 0
    mi = MATS.index("fig_frock" if lady else "fig_main")
    for r in range(1, nr + 1):
        t = r / nr; yy = y0 + (hem - y0) * t; row = []
        for q, a in zip(base, ang):
            g = 1 + fl * (t ** 0.85 if lady else t) + (0.075 * t * math.cos(nf * a + p.get("seed", 0)) + 0.03 * t * math.cos((nf * 2 + 1) * a + 1.7) if nf and p.get("cut") != "pencil" else 0)
            if lady and p.get("cut") == "pencil": g *= 1 - 0.03 * t
            row.append(bm.verts.new((q[0] * g, yy + (0.012 * t * math.cos(nf * a) if nf else 0), cen[2] + (q[2] - cen[2]) * g * (1.0 if not lady else 1.0 + 0.10 * t))))
        for k in range(len(lp)):
            j = (k + 1) % len(lp); am = (ang[k] + ang[j]) / 2 if abs(ang[k] - ang[j]) < 3 else math.pi
            f = None
            for vs in ((rows[-1][k], rows[-1][j], row[j], row[k]),):
                try: f = bm.faces.new(vs); f.material_index = mi
                except ValueError: pass
        rows.append(row)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); [bm.verts.remove(x) for x in list(bm.verts) if not x.link_faces]
    # ---- the front of a gentleman's coat: shirt and tie in the opening, a waistcoat below
    if not lady:
        vt, vb, vw = neckY + 0.02, (waist + 0.16 if not tails else waist + 0.10), 0.075
    coat = from_bm(bm, V)
    if not lady:
        inV = lambda q: np.where(q[:, 2] > 0.02, vw * (q[:, 1] - vb) / (vt - vb) - np.abs(q[:, 0]), -1.0)
        coat = paint(coat, inV, "fig_shirt", ("fig_main",))
        if tails:
            coat = paint(coat, lambda q: np.where(q[:, 2] > 0.02, waist + 0.235 - q[:, 1], -1.0), "fig_trim", ("fig_shirt",)); yb = waist + 0.085
            zo = np.mean([coat.v[k][2] for k in range(len(coat.v)) if abs(coat.v[k][1] - waist) < 0.04])
            wc = clip(clip(Mesh(coat.v - normals(coat.v, coat.f) * 0.005, coat.f, "fig_trim"), lambda q: np.where(np.abs(q[:, 0]) < 0.19, q[:, 1] - (waist - 0.045 - 0.10 * np.maximum(0.06 - np.abs(q[:, 0]), 0)), -1.0)), lambda q: np.minimum(yb + 0.03 - q[:, 1], q[:, 2] - zo)); wc.w = nw(wc.v); out.append(("waistcoat", wc))
            th = lambda y: 0.02 + 2.15 * np.clip((yb - y) / (yb - 0.50), 0, 1) ** 0.62      # a morning coat curves away from its one button to the tails
            coat = clip(coat, lambda q: np.where(q[:, 1] > yb, 1.0, np.abs(np.arctan2(q[:, 0], q[:, 2] - zo)) - th(q[:, 1])))
    if kind == "shirt": coat.m = ["fig_shirt"] * len(coat.m); coat = clip(coat, lambda q: q[:, 1] - (waist - 0.035))
    coat.w = nw(coat.v)
    drop = sm(hem0 + 0.02, hem0 - 0.10, coat.v[:, 1])    # below the hips cloth follows both thighs, and past the knee the shins
    if (lady or not tails) :
        L_, R_ = [sum(np.outer(np.ones(1), 0) for _ in ()) if 0 else None for _ in "LR"]
        t = sm(-0.10, 0.10, coat.v[:, 0]) if lady else sm(-0.17, 0.17, coat.v[:, 0]); kn = sm(KNE["L"][1] + 0.07, KNE["L"][1] - 0.07, coat.v[:, 1]); w2 = np.zeros_like(coat.w)
        for s, ww in (("L", t), ("R", 1 - t)): w2[:, B.BI["upperleg02." + s]] += ww * (1 - kn); w2[:, B.BI["lowerleg01." + s]] += ww * kn
        coat.w = coat.w * (1 - drop)[:, None] + w2 * drop[:, None]
    else: w2 = np.zeros_like(coat.w); w2[:, B.BI["pelvis.L"]] = w2[:, B.BI["pelvis.R"]] = 0.5; d2 = sm(waist, waist - 0.06, coat.v[:, 1]) * (np.abs(coat.v[:, 0]) < 0.26); coat.w = coat.w * (1 - d2)[:, None] + w2 * d2[:, None]
    out.append(("coat", coat))
    bv = BVHTree.FromPolygons([Vector(q) for q in coat.v], coat.f)
    def front(x, y, o=0.0): h = bv.ray_cast(Vector((x, y, 0.6)), Vector((0, 0, -1))); return (x, (h[0].z if h[0] else 0.1) + o, y)       # (in Fig's axes)
    F = Fig(18)
    if not lady:
        tube(F, [(*front(0, vt - 0.03, 0.006), 0.017, 0.010), (*front(0, vt - 0.055, 0.007), 0.013, 0.008), (*front(0, (vt + vb) / 2, 0.006), 0.024, 0.006), (*front(0, vb + 0.02, 0.003), 0.027, 0.005)], 6, "fig_grey" if tails else "fig_trim", per=2)
        for sx in (() if kind == "shirt" else (-1, 1)):
            e = lambda t, o: front(sx * (vw * (1 - t) + 0.012), vt + (vb - vt) * t, o)
            tube(F, [(*e(0.09, 0.004), 0.010, 0.004), (*e(0.24, 0.007), 0.026, 0.005), (*e(0.42, 0.008), 0.030, 0.006), (*e(0.7, 0.007), 0.020, 0.006), (*e(1.0, 0.004), 0.008, 0.005)], 6, "fig_main", per=2)
        if kind != "shirt": F.egg(front(0.085, vt - 0.13, 0.010), 0.016, 0.012, 0.016, 7, 3, "fig_trim" if not tails else "fig_shirt")
        if kind == "suit" or kind == "blazer": [F.egg(front(0.0, vb - 0.02 - 0.09 * k, 0.004), 0.008, 0.005, 0.008, 6, 2, "fig_shoe") for k in range(2)]
    else:
        by = waist + 0.005; q = [(0.0, 0, 0)]
    if F.bm.faces:
        x = fig_mesh(F); x.w = nw(x.v); out.append(("trim", x))
    if lady and p.get("belt", True):                    # a sash at the waist
        c2 = Mesh(coat.v + normals(coat.v, coat.f) * 0.004, coat.f, "fig_trim", coat.w); c2.f = [f for f in coat.f if abs(np.mean([coat.v[i][1] for i in f]) - waist - 0.01) < 0.030 and max(abs(coat.v[i][0]) for i in f) < 0.20]; c2.m = ["fig_trim"] * len(c2.f); out.append(("belt", c2))
    if not lady:
        nk, ni = sub(V, BODY, lambda f: neckY - 0.06 < np.mean([V[i, 1] for i in f]) < neckY + 0.11 and max(abs(V[i, 0]) for i in f) < 0.10, "fig_shirt"); nk.v = smooth(nk.v, nk.f, 6); nk.v += normals(nk.v, nk.f) * 0.010
        nk = clip(clip(nk, lambda q: (neckY + 0.032 * K) - (q[:, 1] + (q[:, 2] - 0.02) * 0.30)), lambda q: (q[:, 1] + (q[:, 2] - 0.02) * 0.30) - (neckY - 0.012)); out.append(("collar", nk))
    for s, sx in (("L", 1), ("R", -1)):
        F = Fig(12); a = ANK[s]; F.push(Matrix.Translation((a[0], a[2] - 0.02, 0)) @ Matrix.Rotation(-sx * 0.14, 4, "Z"))
        if lady:
            tube(F, [(0, -0.030, 0.066, 0.027, 0.026), (0, 0.03, 0.050, 0.033, 0.028), (0, 0.105, 0.028, 0.037, 0.021), (0, 0.170, 0.018, 0.024, 0.014)], 10, "fig_stone", per=3, ref=(0, 0, 1)); tube(F, [(0, -0.040, 0.06, 0.013, 0.013), (0, -0.044, 0.006, 0.010, 0.010)], 6, "fig_stone", per=1)
        else: tube(F, [(0, -0.065, 0.045, 0.036, 0.040), (0, 0.0, 0.050, 0.045, 0.046), (0, 0.10, 0.036, 0.050, 0.034), (0, 0.165, 0.028, 0.044, 0.026), (0, 0.205, 0.022, 0.030, 0.018)], 12, "fig_shoe", per=3, ref=(0, 0, 1))
        F.pop(); x = fig_mesh(F); x.w = np.zeros((len(x.v), len(B.BONES))); x.w[:, B.BI["foot." + s]] = 1; out.append(("shoe", x))
    # ---- skin
    def bare(f):
        c = np.mean([V[i] for i in f], 0); a = np.mean([ARM[i] for i in f]); h = np.mean([HAND[i] for i in f]); g = np.mean([LEG[i] for i in f]); ft = max(FOOT[i] for i in f)
        if c[1] > neckY - (0.12 if lady and p.get("neck", "open") == "open" else 0.0) and a < 0.4 and abs(c[0]) < 0.19: return True
        if h > 0.35: return True
        if lady and a >= 0.4 and sl != "long": return True
        return lady and g > 0.5 and c[1] > 0.045 and c[2] < ANK['L'][2] + 0.05 and c[1] < hem + (0.10 if p.get('cut') != 'pencil' else 0.015)
    zc = (lambda q: (q[:, 2].max() + q[:, 2].min()) / 2)(V[:13380][(HEAD[:13380] > 0.5) & (V[:13380, 1] > jh("head")[1] - 0.10)])
    hairy = lambda f: min(HEAD[i] for i in f) > 0.3 and (lambda c: c[1] > top - np.interp((c[2] - zc) / 0.10, [-1, -0.35, 0.05, 0.35, 0.62, 1], [0.215 if lady else 0.185, 0.19 if lady else 0.165, 0.135 if lady else 0.120, 0.082, 0.060, 0.045]) * K)(np.mean([V[i] for i in f], 0))
    hf = [tuple(f) for f in BODY if hairy(f)]; ec = {}
    for f in hf:
        for k in range(len(f)): e = tuple(sorted((f[k], f[(k + 1) % len(f)]))); ec[e] = ec.get(e, 0) + 1
    ev = {i for e, c in ec.items() if c == 1 for i in e}; core = {f for f in hf if not any(i in ev for i in f)}      # (no scalp under the hair, or it shows through on the lighter figures)
    sk, si = sub(V, BODY, lambda f: bare(f) and tuple(f) not in core, "fig_skin")
    if lady and p.get("neck", "open") == "open":
        inn = np.sqrt((sk.v[:, 0] / (SHO["L"][0] - 0.020)) ** 2 + ((sk.v[:, 1] - (neckY + 0.03)) / 0.135 * np.where(sk.v[:, 2] > 0, 1, 1.5)) ** 2); near_ = (sk.v[:, 1] < neckY + 0.02) & (np.abs(sk.v[:, 0]) < SHO["L"][0] + 0.03) & (sk.v[:, 1] > neckY - 0.20) & (ARM[si] < 0.5); tuck = near_ * sm(0.98, 1.09, inn); sk.v = sk.v - normals(sk.v, sk.f) * (0.014 * tuck)[:, None]
    hi = (HEAD[si] > 0.5) & (V[si][:, 1] > jh("head")[1] - 0.10)
    # (inside the mouth and behind the eyes: nobody sees it)
    bb = BVHTree.FromPolygons([Vector(q) for q in sk.v], sk.f); nn = normals(sk.v, sk.f); kf = []
    for f in sk.f:
        c = np.mean([sk.v[i] for i in f], 0); n = np.mean([nn[i] for i in f], 0); n /= np.linalg.norm(n) + 1e-9
        if c[1] > jh("head")[1] - 0.06 and c[2] > 0.05 and abs(c[0]) < 0.06:
            free = 0
            for d in ((0, 0, 1), (0.5, 0.2, 1), (-0.5, 0.2, 1), (0, 0.6, 1), (0, -0.6, 1)):
                free += bb.ray_cast(Vector(c + n * 0.0015), Vector(d), 0.3)[0] is None
            if not free: continue
        kf.append(f)
    sk.f = kf; hd = jh("head"); mz = V[:13380][np.abs(V[:13380, 0]) < 0.01]; eye = V[B.GROUPS["helper-l-eye"][0][0]]
    EY = np.mean([V[i] for f in B.GROUPS["helper-l-eye"] for i in f], 0); lipy = jh("oris05" if "oris05" in B.SK["bones"] else "jaw", "tail")[1]
    zc = (V[si][hi][:, 2].max() + V[si][hi][:, 2].min()) / 2
    M = []
    for f in sk.f:
        c = np.mean([sk.v[i] for i in f], 0); isl = c[2] > EY[2] + 0.002 and abs(c[0]) < 0.026 and abs(c[1] - (EY[1] - 0.0655 * K)) < 0.0085 * (1 - (abs(c[0]) / 0.030) ** 2)
        M.append("fig_lip_h" if isl and lady else "fig_skin_h" if c[1] > hd[1] - 0.075 else "fig_skin")
    sk.m = M; hz = top - {"fascinator": 0.012, "saucer": 0.004, "pillbox": 0.002, "cloche": 0.012, "wide": 0.050, "picture": 0.050}.get(p["hat"], 0.060) * K; low_ = p["hat"] in ("top", "boater", "bowler", "trilby", "wide", "picture", "cloche"); tp = p.get("tip", (0, 0)); zc0 = zc
    under = lambda q: np.where(q[:, 1] > EY[1], hz - 0.006 - q[:, 1] + math.tan(-tp[0]) * -(q[:, 2] - zc0) * 1.0 - math.tan(tp[1]) * q[:, 0], 1.0)
    if low_: sk = clip(sk, under)
    cy = np.array([np.mean([sk.v[i] for i in f], 0) for f in sk.f]); which = np.where(cy[:, 1] > neckY + 0.02, "face", np.where(np.abs(cy[:, 0]) > SHO["L"][0] * 1.02, "hand", "limb"))
    for n in ("face", "hand", "limb"):
        ix = [k for k in range(len(sk.f)) if which[k] == n]
        if n == "limb": ix += [k for k in range(len(sk.f)) if which[k] == "face" and cy[k, 1] < neckY + 0.055]      # (lapped over the neck, so no seam opens where the two are lightened apart)
        for sd in ((-1, 1) if n == "hand" else (0,)):
            fs = [sk.f[k] for k in ix if sd * cy[k][0] >= 0 or sd == 0]; ms = [sk.m[k] for k in ix if sd * cy[k][0] >= 0 or sd == 0]
            if fs: out.append((n, Mesh(sk.v, fs, ms, sk.w)))
    F = Fig(12); F.hd = True
    for sx in (-1, 1):
        F.egg((sx * EY[0], EY[2] + 0.001, EY[1]), 0.0135, 0.0135, 0.0118, 10, 6, "fig_shirt"); F.egg((sx * EY[0], EY[2] + 0.0095, EY[1] - 0.0005), 0.0062, 0.0055, 0.0066, 8, 3, "fig_shoe")
        bw = BVHTree.FromPolygons([Vector(q) for q in sk.v], sk.f); fr = lambda x, y, o: (x, (lambda h: h[0].z if h[0] else EY[2])(bw.ray_cast(Vector((x, y, 0.6)), Vector((0, 0, -1)))) + o, y)
        tube(F, [(*fr(sx * (EY[0] - 0.017), EY[1] + 0.0185, 0.0008), 0.0032, 0.0022), (*fr(sx * EY[0], EY[1] + 0.0225, 0.0010), 0.0036, 0.0024), (*fr(sx * (EY[0] + 0.020), EY[1] + 0.0180, 0.0005), 0.0020, 0.0016)], 4, "fig_hair", per=2, ref=(0, 0, 1))
    if p.get("tache"): tube(F, [(*fr(-0.026, EY[1] - 0.056 * K, 0.002), 0.004, 0.004), (*fr(0, EY[1] - 0.050 * K, 0.003), 0.007, 0.005), (*fr(0.026, EY[1] - 0.056 * K, 0.002), 0.004, 0.004)], 5, "fig_hair", per=2, ref=(0, 0, 1))
    # ---- hair: grown from the scalp, with a hairline of its own
    hairv, hh = sub(V, BODY, hairy, "fig_hair_h")
    edge = np.zeros(len(hh)); cnt = {}
    for f in hairv.f:
        for k in range(len(f)): e = tuple(sorted((f[k], f[(k + 1) % len(f)]))); cnt[e] = cnt.get(e, 0) + 1
    for e, c in cnt.items():
        if c == 1: edge[list(e)] = 1
    hs = smooth(hairv.v, hairv.f, 6, 0.5, 1 - edge); hairv.v = hs + normals(hs, hairv.f) * (np.where(edge > 0, 0.003, np.where((hs[:, 1] > top - 0.075 * K) & (p['hat'] not in ('none', 'fascinator', 'saucer', 'pillbox')), 0.001, 0.016 if lady else 0.010) * (0.75 + 0.35 * np.sin(hs[:, 0] * 60) * np.sin(hs[:, 1] * 45 + 1))))[:, None]; hairv = clip(hairv, under) if low_ else hairv; out.append(("hair", hairv))
    back = (0, zc - 0.10 * K, top - 0.135 * K); hr = p.get("hair", "short")
    if hr == "bun": F.egg((0, back[1] - 0.022, back[2] - 0.02), 0.046, 0.036, 0.042, 12, 6, "fig_hair")
    if hr == "bob":
        for sx in (-1, 1): F.egg((sx * 0.070, zc - 0.025, top - 0.165 * K), 0.018, 0.050, 0.052, 10, 5, "fig_hair")
        F.egg((0, zc - 0.075, top - 0.175 * K), 0.068, 0.032, 0.050, 12, 5, "fig_hair")
    if hr == "long": tube(F, [(0, zc - 0.060, top - 0.13 * K, 0.070, 0.036), (0, zc - 0.082, top - 0.20 * K, 0.070, 0.032), (0, zc - 0.085, top - 0.27 * K, 0.066, 0.026), (0, zc - 0.090, top - 0.335 * K, 0.050, 0.016)], 9, "fig_hair", per=2, ref=(0, 1, 0))
    if p.get("beard"): bx = V[si][hi]; F.egg((0, EY[2] - 0.012, EY[1] - 0.105 * K), 0.040, 0.030, 0.026, 9, 4, "fig_hair")
    if "binos" in p.get("hold", {}).values():
        for sx in (-1, 1): tube(F, [(sx * 0.031, EY[2] + 0.022, EY[1], 0.016, 0.016), (sx * 0.033, EY[2] + 0.06, EY[1], 0.019, 0.019), (sx * 0.036, EY[2] + 0.11, EY[1] + 0.002, 0.025, 0.025)], 7, "fig_shoe", per=1, ref=(0, 0, 1))
    if p["hat"] != "none":
        
        F.push(Matrix.Translation((0, zc - 0.006, 0)) @ Matrix.Diagonal((1.06 * K, 1.24 * K, 1.0, 1.0))); hat2(F, p["hat"], hz, 22, var=p, lady=lady); F.pop()
    x = fig_mesh(F); x.w = np.zeros((len(x.v), len(B.BONES))); x.w[:, B.BI["head"]] = 1; out.append(("head", x))
    # ---- stand, sit, and what the hands do
    dirs, turns = dict(p.get("dirs", {})), {**curl(J, "L", p.get("curlL", 0.30)), **curl(J, "R", p.get("curlR", 0.30)), **{k: B.rot(*v) for k, v in p.get("turns", {}).items()}}
    P = B.Pose(V, dirs, turns); low = min(P.at("foot." + s, "tail")[1] - jh("foot." + s, "tail")[1] for s in "LR")
    res = []
    mv = p.get("moves", {}); AB = {s: [B.BI[b] for b in B.BONES if B.re.match(r"(upperarm|lowerarm|wrist|finger|metacarpal).*\." + s, b)] for s in "LR"}
    for n, m in out:
        for s, x in mv.items():
            if n in ("coat", "hand", "limb") and m.w is not None:
                aw = m.w[:, AB[s]].sum(1); sel = [np.mean(aw[list(f)]) > 0.6 for f in m.f]; m.m = [(q + x if k and not q.endswith(("_h", "_cl", "_cr", "_w")) else q) for q, k in zip(m.m, sel)]
        res.append((n, Mesh(P(m.v, m.w), m.f, m.m)))
    c = P.at("head"); off = np.array([P.at("head")[0], low, P.at("head")[2] - 0.02]) if not p.get("sit") else np.array([P.at("head")[0], low, 0])
    for _, m in res: m.v = m.v - off
    hands = {s: (P.at("finger3-1." + s) - off, P.at("wrist." + s) - off) for s in "LR"}
    F = Fig(8)
    for sd, what in p.get("hold", {}).items():
        a, w = hands[sd]; d = (a - w) / np.linalg.norm(a - w); c = a + d * 0.045
        if what == "card": F.push(Matrix.Translation((c[0], c[2] + 0.015, c[1] + 0.055)) @ Matrix.Rotation(-0.55, 4, "X") @ Matrix.Rotation(0.12, 4, "Y")); F.lathe([(-0.10, 0.072, 0.003), (-0.098, 0.074, 0.005), (0.098, 0.074, 0.005), (0.10, 0.072, 0.003)], 4, "fig_shirt", phase=0.5); F.pop()
        if what == "hat": F.push(Matrix.Translation((c[0], c[2], c[1] + 0.02)) @ Matrix.Rotation(0.5, 4, "X") @ Matrix.Rotation(-0.35, 4, "Y") @ Matrix.Diagonal((1.0, 1.15, 1.0, 1.0))); hat2(F, "top", 0.0, 18, var={}, lady=False); F.pop()
        if what == "wcard": F.push(Matrix.Translation((c[0], c[2], c[1] + 0.05)) @ Matrix.Rotation(-0.25, 4, "X") @ Matrix.Rotation(0.35, 4, "Z")); F.lathe([(-0.09, 0.056, 0.003), (-0.088, 0.058, 0.005), (0.088, 0.058, 0.005), (0.09, 0.056, 0.003)], 4, "fig_shirt", phase=0.5); F.pop()
        if what == "glass": F.lathe([(c[1] - 0.05, 0, 0, c[0], c[2] + 0.012), (c[1] - 0.048, 0.024, 0.024, c[0], c[2] + 0.012), (c[1] - 0.042, 0.005, 0.005, c[0], c[2] + 0.012), (c[1] + 0.035, 0.005, 0.005, c[0], c[2] + 0.012), (c[1] + 0.05, 0.022, 0.022, c[0], c[2] + 0.012), (c[1] + 0.13, 0.027, 0.027, c[0], c[2] + 0.012), (c[1] + 0.131, 0, 0, c[0], c[2] + 0.012)], 7, "fig_shirt")
        if what == "bag":
            c = w + d * 0.02; F.push(Matrix.Translation((c[0], c[2], c[1]))); tube(F, [(-0.055, 0, -0.17, 0.005, 0.005), (-0.035, 0, -0.05, 0.005, 0.005), (0, 0, 0.005, 0.005, 0.005), (0.035, 0, -0.05, 0.005, 0.005), (0.055, 0, -0.17, 0.005, 0.005)], 4, "fig_trim", per=2); tube(F, [(-0.088, 0, -0.225, 0.050, 0.018), (-0.075, 0, -0.225, 0.062, 0.028), (0.075, 0, -0.225, 0.062, 0.028), (0.088, 0, -0.225, 0.050, 0.018)], 8, "fig_trim", per=1, ref=(0, 1, 0)); F.pop()
        if F.bm.faces: x = fig_mesh(F); x.m = [re.sub("_h$", "", q) + mv.get(sd, "") for q in x.m]; res.append(("held", x)); F = Fig(8)
    return res, hands, P, off

def to_object(res, name, col=None, game=False):      # game: facing +y in Blender, as the race view expects
    me = bpy.data.meshes.new(name); vs, fs, ms = [], [], []
    for _, m in res:
        o = len(vs); vs += [(-q[0], q[2], q[1]) if game else (q[0], -q[2], q[1]) for q in m.v]; fs += [[i + o for i in f] for f in m.f]; ms += m.m      # Blender: z up, facing -y
    me.from_pydata(vs, [], fs); used = sorted(set(ms), key=MATS.index)
    for u in used:
        q = MAT[u]; k = next((k for k in (col or {}) if u.startswith(k)), None)
        if k: q = q.copy(); q.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb(col[k])
        me.materials.append(q)
    me.polygons.foreach_set("material_index", [used.index(q) for q in ms]); me.polygons.foreach_set("use_smooth", [True] * len(fs)); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

BUDGET = {"near": {"coat": 1000, "trim": 330, "belt": 90, "collar": 70, "trousers": 380, "shoe": 90, "face": 1000, "hand": 280, "limb": 300, "waistcoat": 90, "hair": 200, "head": 640, "held": 190},
          "far": {"coat": 185, "trim": 30, "belt": 24, "collar": 14, "trousers": 56, "shoe": 12, "face": 76, "hand": 20, "limb": 36, "waistcoat": 12, "hair": 46, "head": 84, "held": 18}}
def lighten(res, level):                                # each part brought down to what the race view can carry
    out = []
    for n, m in res:
        if not m.f: continue
        me = bpy.data.meshes.new("t"); me.from_pydata([tuple(q) for q in m.v], [], [list(f) for f in m.f]); used = sorted(set(m.m), key=MATS.index); [me.materials.append(MAT[u]) for u in used]; me.polygons.foreach_set("material_index", [used.index(q) for q in m.m])
        bm = bmesh.new(); bm.from_mesh(me); [bm.verts.remove(x) for x in list(bm.verts) if not x.link_faces]; bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.triangulate(bm, faces=bm.faces[:]); nt = len(bm.faces); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(ob); want = BUDGET[level][n]
        if n == "coat" and "fig_shirt" in used: want = int(want * 1.35)
        if nt > want: d = ob.modifiers.new("d", "DECIMATE"); d.ratio = want / nt; d.use_collapse_triangulate = True
        ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); out.append((n, Mesh([v.co[:] for v in ev.vertices], [list(q.vertices) for q in ev.polygons], [used[q.material_index] for q in ev.polygons])))
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return out
