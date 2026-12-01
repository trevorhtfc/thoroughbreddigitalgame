# Tack that reads as tack (1 Dec 2026). exec'd by build_racehorse_v2.py where the main texture is composed.
#
# The bridle, reins and neck strap are only painted on the model's grey texture, as thin darker lines inside the coat's
# zone, so they took every horse's coat colour. The texture is cut into thousands of scraps, so the lines cannot be
# found on the flat picture: instead every texel of the head, neck and chest is given its place on the horse, and a
# texel is leather if it is clearly lighter than the coat within a few centimetres of it (the straps are the pale lines
# on the neutral texture) and the light is a narrow run, not a broad pale patch. Those texels are painted leather brown; the game's shader shows a coloured texel in
# the coat's zone as painted.
import numpy as np
from scipy import ndimage as _ndi
def leather_texels(pos, lum, cell=0.004, reach=5, rise=0.16, floor=0.84, broad=0.36, wide=8):
    """pos: each texel's place on the horse; lum: its brightness. Returns which texels are tack.
    (On the neutral grey texture the straps are the LIGHT lines: near white on a mid-grey coat.)"""
    lo = pos.min(0) - cell * (reach + 2); ijk = np.floor((pos - lo) / cell).astype(int); shape = ijk.max(0) + reach + 3
    flat = np.ravel_multi_index(ijk.T, shape); n = np.bincount(flat, minlength=int(np.prod(shape))).reshape(shape).astype(np.float32)
    mean = np.bincount(flat, weights=lum, minlength=int(np.prod(shape))).reshape(shape).astype(np.float32) / np.maximum(n, 1)
    occ = n > 0; k = 2 * reach + 1; occf = _ndi.uniform_filter(occ.astype(np.float32), size=k)
    around = _ndi.uniform_filter(np.where(occ, mean, 0.0), size=k) / np.maximum(occf, 1e-6)            # the coat's own brightness near by
    light = occ & ((mean - around) > rise) & (mean > floor)
    kw_ = 2 * wide + 1; share = _ndi.uniform_filter(light.astype(np.float32), size=kw_) / np.maximum(_ndi.uniform_filter(occ.astype(np.float32), size=kw_), 1e-6)
    strap = light & (share < broad)                                                      # a narrow run, not a broad pale patch
    lab, m = _ndi.label(strap, structure=np.ones((3, 3, 3))); size = _ndi.sum(strap, lab, np.arange(1, m + 1)); strap = np.isin(lab, 1 + np.where(size >= 14)[0])
    strap = _ndi.binary_dilation(strap, iterations=1) & occ
    return strap.ravel()[flat] & ((lum - around.ravel()[flat]) > 0.45 * rise)
def texel_places(tris_uv, tris_pos, S):
    """Every texel inside the given triangles: (row, column) and its place on the horse."""
    R, C, P = [], [], []
    for u, p in zip(tris_uv, tris_pos):
        px = u[:, 0] * S; py = (1 - u[:, 1]) * S
        x0, x1 = int(np.floor(px.min())), int(np.ceil(px.max())); y0, y1 = int(np.floor(py.min())), int(np.ceil(py.max()))
        if x1 - x0 > 400 or y1 - y0 > 400: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        d = (py[1] - py[2]) * (px[0] - px[2]) + (px[2] - px[1]) * (py[0] - py[2])
        if abs(d) < 1e-9: continue
        a = ((py[1] - py[2]) * (xs - px[2]) + (px[2] - px[1]) * (ys - py[2])) / d; b = ((py[2] - py[0]) * (xs - px[2]) + (px[0] - px[2]) * (ys - py[2])) / d; c = 1 - a - b
        ins = (a >= -0.02) & (b >= -0.02) & (c >= -0.02)
        if not ins.any(): continue
        R.append(ys[ins].astype(int)); C.append(xs[ins].astype(int)); P.append(a[ins][:, None] * p[0] + b[ins][:, None] * p[1] + c[ins][:, None] * p[2])
    R, C, P = np.concatenate(R), np.concatenate(C), np.vstack(P); ok = (R >= 0) & (R < S) & (C >= 0) & (C < S)
    return R[ok], C[ok], P[ok]

# Where the bridle runs on this model (read off its own painted texture, in the model's rest pose, side view x, z):
# straight straps, the same on both sides, so each is a line in the side view and every texel within half a strap's
# width of it is leather. The texture alone cannot find them on the head (the coat there is as pale as the straps).
TACK_PATHS = [((0.357, 0.537), (0.418, 0.414), 0.0045),        # cheekpiece: from behind the ear down to the bit
              ((0.376, 0.512), (0.349, 0.432), 0.0042),        # throat lash
              ((0.404, 0.431), (0.464, 0.454), 0.0050),        # noseband
              ((0.418, 0.413), (0.200, 0.448), 0.0052)]        # rein, from the bit back along the neck to his hands
def seg_dist(P2, a, b):
    a, b = np.array(a), np.array(b); ab = b - a; t = np.clip(((P2 - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P2 - (a + t[:, None] * ab), axis=1)
def tack_texels(pos, lum):
    P2 = pos[:, [0, 2]]; out = np.zeros(len(pos), bool)
    for a, b, hw in TACK_PATHS: out |= seg_dist(P2, a, b) <= hw
    out |= np.linalg.norm(P2 - np.array(TACK_PATHS[0][1]), axis=1) <= 0.0075                       # the bit's ring
    return out
