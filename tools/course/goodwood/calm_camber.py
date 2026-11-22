"""Goodwood: calm the slope across the track (owner, 22 Nov 2026: "the topography is great for the context and the track
but the cambers are too intense in areas the final straight is wild in its slope across the track").

The race view lays Goodwood's turf on the real ground (AWS Terrain Tiles, a height every 20 m), so the slope across the
track was the hillside's own: 6 to 7% on average, up to 16% on the run-in and 25% just past the post. A raced camber is
nearer 1 to 3%. This reshapes the ground grid under and beside the track only:

  - the grid is first made finer (10 m, the same surface: bilinear), so the reshaping can follow the rails;
  - across the track the ground keeps CAMBER_KEEP of its real slope from the middle of the track, and never more than
    CAMBER_MAX: the middle stays at the route's own height (the race engine's 'heights'), so every rise and fall along
    the course is exactly as before;
  - beyond the rails it eases back into the real hillside over FEATHER metres, so the wider ground, the slopes and the
    long views are untouched.

The grid is rewritten in place (course['ground']); 'calmed' records the settings. Running it again on a calmed file does
nothing unless --force (it would calm the calmed ground further). to_race_view.py calls apply() on a fresh build.

    python3 tools/course/goodwood/calm_camber.py race-view/assets/course/goodwood.json
"""
import json, math, sys
from pathlib import Path
import numpy as np

CAMBER_KEEP = 0.25      # the share of the real slope across the track that stays
CAMBER_MAX = 0.03       # and never steeper than this across the track (3%)
EDGE_PAD = 3.0          # metres beyond each rail still treated as track (the rail walk, the tracking car's verge)
FEATHER = 35.0          # metres over which the ground eases back into the real hillside
CELL = 10.0             # the finer grid


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def upsample(g, cell):
    """the same surface (bilinear) on a grid 'cell' apart from the same corner"""
    H = np.array(g["h"], float).reshape(g["nz"], g["nx"])
    k = g["cell"] / cell
    nx, nz = int(round((g["nx"] - 1) * k)) + 1, int(round((g["nz"] - 1) * k)) + 1
    fx, fz = np.arange(nx) / k, np.arange(nz) / k
    i = np.clip(np.floor(fx).astype(int), 0, g["nx"] - 2); a = np.clip(fx - i, 0, 1)
    j = np.clip(np.floor(fz).astype(int), 0, g["nz"] - 2); b = np.clip(fz - j, 0, 1)
    top = H[j][:, i] * (1 - a) + H[j][:, i + 1] * a
    bot = H[j + 1][:, i] * (1 - a) + H[j + 1][:, i + 1] * a
    return top * (1 - b)[:, None] + bot * b[:, None], nx, nz


def centre_samples(course):
    """every route's middle-of-the-track points, with the route's own height there and the way across"""
    W, hand = course["trackWidth"], course.get("hand", 1)
    out = []
    for r in course["routes"].values():
        P = np.array(r["pathRail"]["points"], float); d0, sp = r["pathRail"]["d0"], r["pathRail"]["spacing"]
        hs = r.get("heights")
        for i in range(len(P)):
            p, q = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]
            t = (p - q) / (np.hypot(*(p - q)) or 1.0)
            n = np.array([t[1], -t[0]]) * hand                 # from the inside rail across the track
            c = P[i] + n * W / 2
            d = d0 + sp * i
            if hs:
                f = (d - hs["from"]) / hs["spacing"]; k = int(min(max(math.floor(f), 0), len(hs["h"]) - 2)); u = min(max(f - k, 0), 1)
                hc = hs["h"][k] * (1 - u) + hs["h"][k + 1] * u
            else:
                hc = None
            out.append((c[0], c[1], n[0], n[1], hc))
    return np.array([[s if s is not None else np.nan for s in row] for row in out], float)


def apply(course, force=False):
    g = course["ground"]
    if g.get("calmed") and not force:
        print("   goodwood ground: already calmed, left as it is"); return course
    H0, nx, nz = upsample(g, CELL)
    W = course["trackWidth"]
    C = centre_samples(course)
    xs = g["x0"] + np.arange(nx) * CELL; zs = g["z0"] + np.arange(nz) * CELL
    X, Z = np.meshgrid(xs, zs)
    pts = np.stack([X.ravel(), Z.ravel()], 1)
    # the nearest middle-of-the-track point to every grid point (in chunks: 45 000 points x 3 000 samples)
    best = np.full(len(pts), np.inf); idx = np.zeros(len(pts), int)
    for s in range(0, len(C), 400):
        cc = C[s:s + 400, :2]
        d2 = ((pts[:, None, :] - cc[None, :, :]) ** 2).sum(-1)
        k = d2.argmin(1); v = d2[np.arange(len(pts)), k]
        m = v < best; best[m] = v[m]; idx[m] = k[m] + s
    S = C[idx]
    across = np.abs((pts[:, 0] - S[:, 0]) * S[:, 2] + (pts[:, 1] - S[:, 1]) * S[:, 3])
    dist = np.sqrt(best)
    h0 = H0.ravel()
    # the middle's height: the route's own (the race engine's), else the ground's own under the middle
    hc = np.where(np.isnan(S[:, 4]), h0, S[:, 4])
    off = h0 - hc
    lim = CAMBER_MAX * np.maximum(across, 0.0)
    calm = hc + np.clip(off * CAMBER_KEEP, -lim, lim)
    edge = W / 2 + EDGE_PAD
    w = smooth((dist - edge) / FEATHER)                       # 0 on the track, 1 out on the real hillside
    h = calm * (1 - w) + h0 * w
    changed = np.abs(h - h0)
    print(f"   goodwood ground: {nx} x {nz} at {CELL:.0f} m; moved {int((changed > 0.05).sum())} points, most {changed.max():.1f} m")
    g.update({"cell": CELL, "nx": nx, "nz": nz, "h": [round(float(v), 2) for v in h],
              "calmed": {"keep": CAMBER_KEEP, "max": CAMBER_MAX, "feather": FEATHER, "edgePad": EDGE_PAD,
                         "note": "tools/course/goodwood/calm_camber.py (owner, 22 Nov 2026: cambers too intense): the slope across the "
                                 "track keeps 'keep' of the real ground's and never more than 'max'; the middle stays at each route's "
                                 "own height; the ground eases back to the real hillside over 'feather' m beyond the rails"}})
    return course


def height_at(g):
    """the ground grid's height at (x, z), bilinear, as the race view reads it (groundY)"""
    H = np.array(g["h"], float).reshape(g["nz"], g["nx"])
    def at(x, z):
        fx, fz = (x - g["x0"]) / g["cell"], (z - g["z0"]) / g["cell"]
        i = min(max(int(math.floor(fx)), 0), g["nx"] - 2); j = min(max(int(math.floor(fz)), 0), g["nz"] - 2)
        a = min(max(fx - i, 0.0), 1.0); b = min(max(fz - j, 0.0), 1.0)
        return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b
    return at


def follow(scenery, old_at, new_at):
    """what stands at a fixed height (the crowd; stands that share one level) moves with the ground under it"""
    P = scenery.get("people") or []; n = 0
    for i in range(0, len(P), 4):
        d = new_at(P[i], P[i + 2]) - old_at(P[i], P[i + 2])
        if abs(d) > 0.005: P[i + 1] = round(P[i + 1] + d, 2); n += 1
    m = 0
    for it in scenery.get("pieces") or []:
        if len(it) > 7 and it[7] is not None:
            d = new_at(it[2], it[3]) - old_at(it[2], it[3])
            if abs(d) > 0.005: it[7] = round(it[7] + d, 2); m += 1
    print(f"   goodwood scenery: {n} people and {m} level-set pieces moved with the ground")


if __name__ == "__main__":
    # calm_camber.py goodwood.json [goodwood-scenery.json] [--force]
    force = "--force" in sys.argv
    files = [Path(a) for a in sys.argv[1:] if not a.startswith("--")]
    c = json.loads(files[0].read_text()); old_at = height_at(dict(c["ground"]))
    apply(c, force)
    files[0].write_text(json.dumps(c, separators=(",", ":"))); print("wrote", files[0].name, round(files[0].stat().st_size / 1024), "KB")
    if len(files) > 1:
        sc = json.loads(files[1].read_text()); follow(sc, old_at, height_at(c["ground"]))
        files[1].write_text(json.dumps(sc, separators=(",", ":"))); print("wrote", files[1].name, round(files[1].stat().st_size / 1024), "KB")
