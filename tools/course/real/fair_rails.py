"""Fair a real course's rails (owner, 22 Nov 2026, on Sandown: "the shape is all bent and wobbly and not realistic"; on
Doncaster: "the course has some odd shape where the course meets the straight").

The routes come from OpenStreetMap's outline of the turf moved in by an offset, and OSM's line wanders by a few metres:
the rails turned the wrong way for 50 to 100 m at a time (an S in the back straight, a kink before the home bend). Called
by to_race_view.py when the course's "view" has "fairRails":

    "fairRails": {"straight": ["straight"], "align": "straight", "order": ["straight", "round", ...]}

  align     the world turned about the post so that route's straight lies exactly along x (Doncaster's straight mile ran
            1.15 degrees off it, so the stands, the lawn and the furlong poles, which are laid along x, crept onto the turf)
  straight  routes drawn as one straight line from the post (the straight mile)
  the rest  the heading along the rail smoothed, then made to turn one way only (a right-handed course never turns left):
            the closest such heading to the original (isotonic regression), smoothed again over 'post' metres, and the rail
            drawn again from the post. Lengths are kept exactly (every point still its metres from the post).
  order     the routes in turn; where a route runs on a rail already faired (the round course and the loop share the
            run-in), it takes that rail's points, so the strips lie on top of each other

Afterwards each route's heights (the ground across the middle of the track) and bends (for the race engine) are worked
out again from the faired rail, as layout.py does.
"""
import math
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree


def pav(y):
    """the closest non-decreasing sequence (least squares)"""
    vals, wts, lens = [], [], []
    for yi in np.asarray(y, float):
        vals.append(yi); wts.append(1.0); lens.append(1)
        while len(vals) > 1 and vals[-2] > vals[-1]:
            v = (vals[-2] * wts[-2] + vals[-1] * wts[-1]) / (wts[-2] + wts[-1])
            vals[-2:] = [v]; wts[-2:] = [wts[-2] + wts[-1]]; lens[-2:] = [lens[-2] + lens[-1]]
    return np.repeat(vals, lens)


def draw(th, i0, p0, sp):
    """a rail from its heading at every point, through p0 at index i0"""
    n = len(th); Q = np.empty((n, 2)); Q[i0] = p0
    seg = np.stack([np.cos(th), np.sin(th)], 1) * sp
    for i in range(i0 + 1, n): Q[i] = Q[i - 1] + 0.5 * (seg[i - 1] + seg[i])
    for i in range(i0 - 1, -1, -1): Q[i] = Q[i + 1] - 0.5 * (seg[i + 1] + seg[i])
    return Q


def fair_bends(P, i0, sp, pre=10.0, post=20.0, anchor=None):
    """anchor: (index, point, heading): the rail already fixed up to that index (a run-in shared with a route done
    before), so this one carries on from there, its heading eased onto it over the next 100 m"""
    t = np.gradient(P, axis=0); th = np.unwrap(np.arctan2(t[:, 1], t[:, 0]))
    th = gaussian_filter1d(th, pre / sp, mode="nearest")
    sd = 1.0 if th[-1] >= th[0] else -1.0
    th = gaussian_filter1d(sd * pav(sd * th), post / sp, mode="nearest")
    if anchor is None: return draw(th, i0, P[i0], sp)
    j, pj, hj = anchor
    dh = (hj - th[j] + math.pi) % (2 * math.pi) - math.pi
    fade = np.clip(1.0 - (np.arange(len(th)) - j) * sp / 100.0, 0.0, 1.0); fade[:j] = 1.0
    return draw(th + dh * fade, j, pj, sp)


def fair_straight(P, i0, sp):
    A = P[i0:] - P[i0]
    u = A[-1] / (np.hypot(*A[-1]) or 1.0)
    u = np.linalg.svd(A, full_matrices=False)[2][0]; u = u if u @ A[-1] > 0 else -u     # the best line through the post
    return P[i0] + (np.arange(len(P)) - i0)[:, None] * sp * u[None, :]


def fair_routes(C, LY, cfg, W, hand):
    """C: the draft course (world x, z), changed in place; LY: layout.py's Course (its world axes are turned with 'align').
    Returns a note."""
    R = C["routes"]; note = {}
    pre, post = cfg.get("pre", 10.0), cfg.get("post", 20.0)
    # ---- turn the world so the straight lies along x
    al = cfg.get("align")
    if al:
        r = R[al]; P = np.array(r["insideRail"], float); i0 = int(round(-r["d0"] / r["spacing"]))
        u = fair_straight(P, i0, r["spacing"]); d = u[-1] - u[i0]; phi = math.atan2(d[1], d[0])
        c, s = math.cos(phi), math.sin(phi)
        rot = lambda q: [q[0] * c + q[1] * s, -q[0] * s + q[1] * c]
        for rr in R.values(): rr["insideRail"] = [rot(q) for q in rr["insideRail"]]
        XH, ZH = LY.XH.copy(), LY.ZH.copy()
        LY.XH, LY.ZH = c * XH + s * ZH, -s * XH + c * ZH
        note["turned, degrees"] = round(math.degrees(phi), 2)
    # ---- fair each route in turn
    order = cfg.get("order") or list(R)
    order = [rn for rn in order if rn in R] + [rn for rn in R if rn not in order]
    done = []                                     # (original points, faired points) of the routes already done
    for rn in order:
        r = R[rn]; sp = r["spacing"]; P = np.array(r["insideRail"], float); i0 = int(round(-r["d0"] / sp))
        share = np.zeros(len(P)); Qs = P.copy()
        for P2, Q2 in done:                        # where it runs on a rail already faired, that rail's points
            dist, idx = cKDTree(P2).query(P)
            on = dist < 1.5
            share[on] = 1.0; Qs[on] = Q2[idx[on]] + (P[on] - P2[idx[on]])
        j = i0
        while j + 1 < len(P) and share[j + 1] and share[i0]: j += 1          # the shared run from the post outwards
        if rn in cfg.get("straight", []): Q = fair_straight(P, i0, sp)
        elif share[i0] and j > i0 + 2:
            hj = math.atan2(*(Qs[j] - Qs[j - 1])[::-1])
            Q = fair_bends(P, i0, sp, pre, post, anchor=(j, Qs[j], hj)); Q[:j + 1] = Qs[:j + 1]
        else: Q = fair_bends(P, i0, sp, pre, post)
        s2 = share.copy()
        if share[i0]: s2[:j + 1] = 0.0
        if s2.any():                               # any other shared stretch (the loop's second time up the run-in): onto
            on = np.nonzero(s2)[0]                 # it, the difference eased in over about 30 m either side
            D = (Qs - Q)[on][np.abs(np.arange(len(P))[:, None] - on[None, :]).argmin(1)]
            m = np.maximum(np.clip(gaussian_filter1d(s2, 30.0 / sp, mode="nearest") * 2.0, 0, 1), s2)
            Q = Q + D * m[:, None]
        shift = np.hypot(*(Q - P).T)
        note[rn] = {"moved, m (most)": round(float(shift.max()), 1), "at m to go": round(float(r["d0"] + shift.argmax() * sp))}
        done.append((P, Q))
        r["insideRail"] = [[round(float(a), 2), round(float(b), 2)] for a, b in Q]
    # ---- heights and bends again, from the faired rails (as layout.py: the ground across the middle of the track)
    def EN(q): return LY.POST + q[0] * LY.XH + q[1] * LY.ZH
    for rn, r in R.items():
        Q = np.array(r["insideRail"]); n = len(Q)
        t = np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
        run = -t                                    # the running direction (towards the post)
        acr = np.stack([-run[:, 1], run[:, 0]], 1) if hand < 0 else np.stack([run[:, 1], -run[:, 0]], 1)
        h = np.array([LY.ground(EN(q + a * W / 2)) for q, a in zip(Q, acr)])
        k = 9; h = np.convolve(np.pad(h, k // 2, mode="edge"), np.ones(k) / k, mode="valid") - LY.POST_GROUND
        old = np.array(r["heights"]["h"][:n])
        r["heights"] = dict(r["heights"], h=[round(float(v), 2) for v in h])
        samp = [(EN(q), round(float(r["d0"] + i * r["spacing"]), 2)) for i, q in enumerate(Q)]
        r["bends"] = LY.bends_of(samp)
        note[rn]["heights changed, m (most)"] = round(float(np.abs(h[:len(old)] - old).max()), 2)
        note[rn]["bends"] = r["bends"]
    return note
