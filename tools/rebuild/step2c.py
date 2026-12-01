# step2c.py : the standing horse given one clean, closed skin (no overlaps, no seams, no fused scraps), its mane and
# tail hair set aside as separate pieces. The body is filled solid on a fine grid, smoothed a little and skinned afresh.
import numpy as np, sys
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage import measure
from h3lib import *
d = np.load('horse2.npz'); V, tri, tz = d['co'], d['tri'], d['tz']
H = float(sys.argv[1]) if len(sys.argv) > 1 else 0.004; CLOSE = int(sys.argv[2]) if len(sys.argv) > 2 else 3; SIG = float(sys.argv[3]) if len(sys.argv) > 3 else 0.9; PLUG = float(sys.argv[5]) if len(sys.argv) > 5 else 0.012; EASE = int(sys.argv[6]) if len(sys.argv) > 6 else 3; OPEN_B = int(sys.argv[7]) if len(sys.argv) > 7 else 2; OPEN_H = int(sys.argv[8]) if len(sys.argv) > 8 else 3; SLIDE = float(sys.argv[9]) if len(sys.argv) > 9 else 0.0
c = V[tri].mean(1)
mane = (tz == "points") & (c[:, 2] > 0.40) & (c[:, 0] > 0.10)
tail = (tz == "points") & (c[:, 0] < -0.265) & (c[:, 2] > 0.18)
MODE = sys.argv[4] if len(sys.argv) > 4 else "body"
body = ~(mane | tail) if MODE == "body" else (~tail if MODE == "mane" else (~mane if MODE == "tail" else np.ones(len(tri), bool)))
def samples(T, step):
    a, b, cc = T[:, 0], T[:, 1], T[:, 2]; area = 0.5 * np.linalg.norm(np.cross(b - a, cc - a), axis=1); n = np.maximum(1, np.ceil(area / (step * step) * 2).astype(int))
    idx = np.repeat(np.arange(len(T)), n); rng = np.random.default_rng(3); u = rng.random((len(idx), 2)); s = np.sqrt(u[:, 0])
    return np.vstack([(1 - s)[:, None] * a[idx] + (s * (1 - u[:, 1]))[:, None] * b[idx] + (s * u[:, 1])[:, None] * cc[idx], a, b, cc])
P = samples(V[tri[body]], H * 0.45); lo = P.min(0) - H * (CLOSE + 4); shape = np.ceil((P.max(0) - lo) / H).astype(int) + CLOSE + 5
g = np.zeros(shape, bool); ij = np.floor((P - lo) / H).astype(int); g[ij[:, 0], ij[:, 1], ij[:, 2]] = True
if MODE == "body":
    # the neck's skin was never closed under the mane (they were one surface): the mane's very root is left in as a plug
    Pm = samples(V[tri[mane | tail]], H * 0.45); dist, _ = cKDTree(P).query(Pm); Pm = Pm[dist < PLUG]
    ij = np.floor((Pm - lo) / H).astype(int); g[ij[:, 0], ij[:, 1], ij[:, 2]] = True
ball = lambda r: (lambda z: (z[0] ** 2 + z[1] ** 2 + z[2] ** 2) <= r * r + 0.5)(np.ogrid[-r:r + 1, -r:r + 1, -r:r + 1])
shell = ndi.binary_dilation(g, ball(CLOSE)); solid = ndi.binary_fill_holes(shell); core = ndi.binary_erosion(solid, ball(CLOSE)) | g
print("grid", shape, "skin cells %d, closed %d, solid %d, after shrinking back %d" % (g.sum(), shell.sum(), solid.sum(), core.sum()), "(a leak would leave 'solid' about equal to 'closed')")
# (owner, 1 Dec: "loads of bumps and warts and lumps. The headgear / reins etc is a mess") Everything narrow that stands
# proud of the skin is taken off: the solid is shrunk and grown back, which leaves broad shapes alone and removes straps,
# reins, fins and warts. Harder on the head and neck, where the bridle and reins are; not at all on the ears or below
# the knees and hocks, which are themselves narrow.
gx = lo[0] + (np.arange(shape[0]) + 0.5) * H; gz = lo[2] + (np.arange(shape[2]) + 0.5) * H
X3 = gx[:, None, None] * np.ones(shape); Z3 = gz[None, None, :] * np.ones(shape)
opened = lambda m, r: ndi.binary_dilation(ndi.binary_erosion(m, ball(r)), ball(r))
ztop = Z3[core & (X3 > 0.3)].max(); ears = (X3 > 0.33) & (Z3 > ztop - 0.052); low = Z3 < 0.135
o_body, o_head = opened(core, OPEN_B), opened(core, OPEN_H)
neck = (X3 > 0.215) | ((X3 > 0.10) & (Z3 > 0.47))
clean = np.where(neck, o_head, o_body); clean = np.where(ears | low, core, clean)
lab, nlab = ndi.label(clean); clean = lab == (np.bincount(lab.ravel())[1:].argmax() + 1)          # (anything the shrinking cut loose is dropped)
print("taken off as narrow lumps and straps: %d cells of %d" % (core.sum() - clean.sum(), core.sum())); core = clean
f = ndi.gaussian_filter(core.astype(np.float32), SIG)
vs, fs, _, _ = measure.marching_cubes(f, 0.5); vs = lo + (vs + 0.5) * H; fs = fs[:, ::-1]
# keep the one big piece
import scipy.sparse as sp, scipy.sparse.csgraph as cg
n = len(vs); A = sp.coo_matrix((np.ones(len(fs) * 3), (np.r_[fs[:, 0], fs[:, 1], fs[:, 2]], np.r_[fs[:, 1], fs[:, 2], fs[:, 0]])), shape=(n, n)); k, lab = cg.connected_components(A, directed=False)
big = np.bincount(lab).argmax(); keepf = lab[fs[:, 0]] == big; fs = fs[keepf]; used = np.unique(fs); rm = -np.ones(n, int); rm[used] = np.arange(len(used)); vs = vs[used]; fs = rm[fs]
print("new skin: %d vertices, %d triangles, in 1 piece (of %d found)" % (len(vs), len(fs), k))
# the grid leaves faint steps and blurs fine shape: each new vertex is slid along its own normal back onto the old skin
# where the old skin is right beside it, then the whole is eased a little (smoothing that does not shrink)
def vnormals(v, f):
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); out = np.zeros_like(v)
    for k in range(3): np.add.at(out, f[:, k], n)
    return out / (np.linalg.norm(out, axis=1)[:, None] + 1e-12)
ptree = cKDTree(P); nrm = vnormals(vs, fs); dist, near_p = ptree.query(vs); off = ((P[near_p] - vs) * nrm).sum(1); okp = dist < 0.75 * H
vs = vs + nrm * (SLIDE * off * okp)[:, None]
nb = sp.coo_matrix((np.ones(len(fs) * 6), (np.r_[fs[:, 0], fs[:, 1], fs[:, 2], fs[:, 1], fs[:, 2], fs[:, 0]], np.r_[fs[:, 1], fs[:, 2], fs[:, 0], fs[:, 0], fs[:, 1], fs[:, 2]])), shape=(len(vs), len(vs))).tocsr(); nb.data[:] = 1
degn = np.asarray(nb.sum(1)).ravel()[:, None]
for it in range(EASE):
    for lam in (0.5, -0.53): vs = vs + lam * (nb @ vs / degn - vs)
print("slid back onto the old skin: %d of %d vertices" % (okp.sum(), len(vs)))
# each new triangle takes its zone (coat, or the dark of the lower legs) from the old skin beside it
tree = cKDTree(c[body]); _, near = tree.query(vs[fs].mean(1)); nz = np.where((tz[body][near] == "points") & (vs[fs].mean(1)[:, 2] < 0.27), "points", "coat")
np.savez("horse3.npz", co=vs, tri=fs, tz=nz, mane_co=V, mane_tri=tri[mane], tail_tri=tri[tail])
col = np.where((nz == "points")[:, None], (0.15, 0.13, 0.12), (0.62, 0.40, 0.25)); hair = np.vstack([tri[mane], tri[tail]])
allco = np.vstack([vs, V]); alltri = np.vstack([fs, hair + len(vs)]); allcol = np.vstack([col, np.tile((0.12, 0.10, 0.09), (len(hair), 1))])
L_ = (-0.52, 0.52, -0.02, 0.62)
sheet("step2c_check.png", [("one clean skin, near side", allco, alltri, allcol, "side", L_), ("far side", allco, alltri, allcol, "far", L_), ("three-quarter front", allco, alltri, allcol, "q"), ("three-quarter behind", allco, alltri, allcol, "rq"),
                           ("from above", vs, fs, col, "top", (-0.5, 0.5, -0.2, 0.2)), ("head", vs, fs, col, "side", (0.22, 0.54, 0.36, 0.62))], cols=2, size=(9, 5.4), dpi=62)
