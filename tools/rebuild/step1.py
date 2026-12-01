# step1.py : the fused model cut into horse, rider and tack; the horse's skin closed where they covered it.
import numpy as np, json
from h3lib import *
d = np.load('model.npz'); co, tri, tz, W, gn = d['co'], d['tri'], d['tz'], d['W'], list(d['gn'])
tc = co[tri].mean(1); x, y, z = tc.T
RIDER_Z = {"body", "left", "right", "cap", "natural", "collar", "glove", "kit"}
limb_t = np.zeros(len(co))
for k, n in enumerate(gn):
    if "Limb" in n: limb_t += W[:, k]
limb_tri = limb_t[tri].max(1)
rider = np.isin(tz, list(RIDER_Z))
span = (x > -0.125) & (x < 0.185)                         # the stretch of the horse the saddle, cloth, girth and rider sit on
boot_box = (np.abs(y) > 0.085) & (z > 0.28) & (z < 0.47) & (x > -0.01) & (x < 0.17)
tack = (tz == "tack") & (z > 0.13) & (x > -0.14) & (x < 0.21)
seat_back = (tz == "tack") & (z > 0.447) & (np.abs(y) < 0.048) & (x < 0.02)       # the back of his seat, sorted with the tack
boot = boot_box & (np.isin(tz, ["kit"]) | ((tz == "tack") & (np.abs(y) > 0.108)))
rider |= seat_back | boot; tack &= ~rider
# in that stretch nothing dark is the horse's own (saddle, leathers, shadows under the flaps), unless it is a leg
other = span & (tz == "points") & (limb_tri < 0.5) & (z > 0.2)
upper = other & (z > 0.47) & (np.abs(y) < 0.075)
rider |= upper; tack |= other & ~upper
# (owner, 1 Dec: "the jockey's hand I think has been left behind") whatever the old skeleton moved with his arms is his
jk = [k for k, g in enumerate(gn) if g.startswith("jockey_")]
arm_w = W[:, jk].sum(1)[tri].max(1); rider |= arm_w > 0.15; tack &= ~rider
horse = ~(rider | tack)
# keep only the horse's one big piece (drops scraps left floating where his hands and feet were)
def pieces(mask):
    idx = np.where(mask)[0]; par = {}
    def find(a):
        while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in idx:
        a, b, c = tri[t]; ra = find(a); par[find(b)] = ra; par[find(c)] = ra
    r = np.array([find(tri[t][0]) for t in idx]); return idx, r
idx, r = pieces(horse); ids, cnt = np.unique(r, return_counts=True)
scraps = idx[np.isin(r, ids[cnt < 300])]; horse[scraps] = False; print('horse pieces kept:', sorted(cnt[cnt >= 300]))
print("triangles: horse %d, rider %d, tack %d, scraps dropped %d" % (horse.sum(), rider.sum(), tack.sum(), len(scraps)))

# ---- the horse's skin under the saddle, cloth, girth and rider: the trunk as rings of radius about its centre line,
# the missing part filled in smoothly from the skin all round it
limb = np.zeros(len(co)); 
for k, n in enumerate(gn):
    if "Limb" in n: limb += W[:, k]
XS = np.arange(-0.19, 0.245, 0.006); NT = 72; ZCEN = 0.365
R = np.full((len(XS), NT), np.nan)
ht = np.where(horse & (tz == "coat"))[0]
# sample points over the horse's coat triangles (trunk only: not the legs, not the neck above the shoulder)
a, b, c = co[tri[ht, 0]], co[tri[ht, 1]], co[tri[ht, 2]]; lw = limb[tri[ht]].max(1)
u = np.random.default_rng(1).random((6, len(ht), 2)); s = np.sqrt(u[..., 0]); P = ((1 - s)[..., None] * a + (s * (1 - u[..., 1]))[..., None] * b + (s * u[..., 1])[..., None] * c).reshape(-1, 3); lw = np.tile(lw, 6)
ok = (lw < 0.25) & (P[:, 0] > XS[0] - 0.003) & (P[:, 0] < XS[-1] + 0.003) & ~((P[:, 0] > 0.17) & (P[:, 2] > 0.40 + 1.3 * (P[:, 0] - 0.17)))
P = P[ok]; i = np.clip(np.round((P[:, 0] - XS[0]) / 0.006).astype(int), 0, len(XS) - 1)
th = np.arctan2(P[:, 2] - ZCEN, P[:, 1]); j = np.floor((th + np.pi) / (2 * np.pi) * NT).astype(int) % NT; rad = np.hypot(P[:, 1], P[:, 2] - ZCEN)
for ii, jj, rr in zip(i, j, rad):
    if not (R[ii, jj] >= rr): R[ii, jj] = rr
known = ~np.isnan(R)
# no skin is trusted where the tack sat on top of it or beside it: wipe the rings the tack touched in its own sector
tk = co[tri[tack | rider]].reshape(-1, 3); ti = np.clip(np.round((tk[:, 0] - XS[0]) / 0.006).astype(int), 0, len(XS) - 1); tj = np.floor((np.arctan2(tk[:, 2] - ZCEN, tk[:, 1]) + np.pi) / (2 * np.pi) * NT).astype(int) % NT
covered = np.zeros_like(known); covered[ti, tj] = True
covered[:, :] = covered | np.roll(covered, 1, 1) | np.roll(covered, -1, 1)
known &= ~covered
F = np.where(known, R, np.nanmean(R))
for it in range(4000):                                   # harmonic fill (round the ring; held at the ends)
    G = 0.25 * (np.roll(F, 1, 1) + np.roll(F, -1, 1) + np.vstack([F[:1], F[:-1]]) + np.vstack([F[1:], F[-1:]]))
    F = np.where(known, R, G)
print("rings %d x %d; cells read from the horse's own skin %d, filled in %d" % (len(XS), NT, known.sum(), (~known).sum()))
# the whole of that stretch of the trunk is laid afresh as one clean tube from those rings (the skin's own shape where
# it was there to read, the fill where it was not); the old trunk skin in that stretch is dropped, the legs kept
X0, X1 = -0.135, 0.195
old = horse & (limb_tri < 0.25) & (x > X0) & (x < X1) & ~((x > 0.17) & (z > 0.40 + 1.3 * (x - 0.17))) & (tz == "coat")
horse &= ~old
use = np.where((XS >= X0 - 0.026) & (XS <= X1 + 0.02))[0]
tha = -np.pi + (np.arange(NT) + 0.5) * 2 * np.pi / NT
Rg = F.copy(); Rg[use[:4]] -= 0.002; Rg[use[-3:]] -= 0.002          # the two ends tucked a hair under the skin they meet
pv = np.stack([np.repeat(XS, NT), (Rg * np.cos(tha)[None, :]).ravel(), ZCEN + (Rg * np.sin(tha)[None, :]).ravel()], axis=1)
pt = []
for ii in use[:-1]:
    for jj in range(NT):
        j2 = (jj + 1) % NT; q = [ii * NT + jj, ii * NT + j2, (ii + 1) * NT + j2, (ii + 1) * NT + jj]; pt += [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
pt = np.array(pt); print("old trunk skin dropped: %d triangles; new tube: %d" % (old.sum(), len(pt)))
# the horse on its own: its vertices, triangles, zone of each triangle ("new" for the tube) and the old skeleton's weights
hv = np.vstack([co, pv]); ht_ = np.vstack([tri[horse], pt + len(co)]); hz = np.concatenate([tz[horse], np.full(len(pt), "new")])
hW = np.vstack([W, np.zeros((len(pv), W.shape[1]), np.float32)])
usedv = np.unique(ht_); remap = -np.ones(len(hv), int); remap[usedv] = np.arange(len(usedv))
np.savez("horse1.npz", co=hv[usedv], tri=remap[ht_], tz=hz, W=hW[usedv], gn=np.array(gn))
ru = np.unique(tri[rider]); rm = -np.ones(len(co), int); rm[ru] = np.arange(len(ru)); np.savez("rider1.npz", co=co[ru], tri=rm[tri[rider]], tz=tz[rider], W=W[ru], gn=np.array(gn))
tu = np.unique(tri[tack]); tm = -np.ones(len(co), int); tm[tu] = np.arange(len(tu)); np.savez("tack1.npz", co=co[tu], tri=tm[tri[tack]], tz=tz[tack], W=W[tu], gn=np.array(gn))
hco = np.vstack([co, pv]); htri = np.vstack([tri[horse], pt + len(co)]); hcol = np.vstack([np.array([ZC_ for ZC_ in [(0.62, 0.40, 0.25)] * horse.sum()]), np.tile((0.75, 0.55, 0.38), (len(pt), 1))])
pts = tz[horse] == "points"; hcol[:horse.sum()][pts] = (0.15, 0.13, 0.12)
rc = np.array([ZC[z_] for z_ in tz]); L = (-0.5, 0.5, -0.02, 0.64)
sheet("step1_check.png", [("horse, near side", hco, htri, hcol, "side", L), ("horse, far side", hco, htri, hcol, "far", L), ("horse from above", hco, htri, hcol, "top", (-0.5, 0.5, -0.2, 0.2)), ("horse, three-quarter", hco, htri, hcol, "q"),
                          ("rider", co, tri[rider], rc[rider], "side", (-0.1, 0.3, 0.25, 0.64)), ("tack", co, tri[tack], rc[tack], "side", (-0.2, 0.3, 0.1, 0.55))], cols=2, size=(9, 5), dpi=62)
