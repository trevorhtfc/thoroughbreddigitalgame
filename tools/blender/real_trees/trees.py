"""The race view's real trees: lobed crowns on a trunk and boughs, dressed with the photographed branches (sprays.py, pack.py).

    python3 trees.py <out.glb>;  python3 tools/web/glb_to_web.py <out.glb> race-view/assets/trees trees_real --meshopt

The same names, heights and widths as the soft kit (tools/blender/export_soft_trees.py), so every course's planting picks
them up as it stands. Colour: red, how open the spot is to the sky (worked out by looking through the crown's own lobes);
green, a number for each branch; blue, how near the outside it is (light comes through there, and the wind moves it).
"""
import sys, json, struct, math, numpy as np
UP = np.array([0, 1.0, 0]); norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
SPECIES = {"oak": 0, "beech": 1, "maple": 2, "hedge": 3}
def cell(sp, end): c = SPECIES[sp]; return c / 4, (0.5 if end else 0.0), 0.25, 0.5

class Mass:
    """a crown as a handful of rounded lobes; how much leaf a line passes through is worked out from them"""
    def __init__(s, C, R): s.C, s.R = np.array(C, float), np.array(R, float)            # centres, radii (x,y,z)
    def through(s, P, D):                                                                # metres of leaf along each line
        o = (P[:, None] - s.C[None]) / s.R[None]; d = D[:, None] / s.R[None]; a = (d * d).sum(-1); b = (o * d).sum(-1); c = (o * o).sum(-1) - 1; q = b * b - a * c; r = np.sqrt(np.maximum(q, 0)); t0, t1 = np.maximum((-b - r) / a, 0), np.maximum((-b + r) / a, 0)
        return np.where(q > 0, t1 - t0, 0).sum(1)
    def inside(s, P, but=-1):                                                            # how deep inside the other lobes (1 at a middle)
        d = 1 - np.linalg.norm((P[:, None] - s.C[None]) / s.R[None], axis=-1)
        if but >= 0: d[:, but] = -9
        return d.max(1)
    def sky(s, P, lean, r, sigma=0.42, n=28):
        k = np.arange(n) + 0.5; h = np.sqrt(1 - k / n * 0.94); a = k * 2.39996; D = np.stack([np.sqrt(1 - h * h) * np.cos(a), h, np.sqrt(1 - h * h) * np.sin(a)], 1); out = np.zeros(len(P)); w = 0
        for d in D: f = np.maximum(0.15, 0.55 + 0.45 * (lean @ d)); out += np.exp(-sigma * s.through(P + lean * 0.12, np.repeat(d[None], len(P), 0))) * f; w += f
        return out / w

class Mesh:
    def __init__(s): s.p, s.n, s.u, s.c, s.i = [], [], [], [], []
    def add(s, p, n, u, c, i): k = sum(map(len, s.p)); s.p.append(p); s.n.append(n); s.u.append(u); s.c.append(c); s.i.append(np.asarray(i) + k)
    def done(s): return [np.concatenate(x).astype(np.float32) for x in (s.p, s.n, s.u, s.c)] + [np.concatenate(s.i).astype(np.uint32)]

def cards(mass, picks, size, sp, r, centre, bend=True, thin=1.0, floor=None, drop=0.35, two=None, reach=0.46):
    """hang branches on the lobes: some end-on, facing out; some laid over the lobe like tiles, drooping at the tip; the rest
    reaching out past it, so the outline is twigs and leaves with sky between them, never a smooth ball"""
    m = Mesh(); made = 0; tries = 0; share = np.array([np.prod(mass.R[k]) ** (2 / 3) for k in picks]); share /= share.sum()
    while made < size[0] and tries < size[0] * 30:
        tries += 1; k = picks[r.choice(len(picks), p=share)]; d = norm(r.normal(size=3) + UP * 0.25); p = mass.C[k] + d * mass.R[k] * r.uniform(0.74, 1.0)
        if mass.inside(p[None], k)[0] > 0.16 and r.random() < 0.93: continue
        if floor is not None and p[1] < floor: continue
        out = norm(p - centre); w = r.random(); far_out = w < reach; end = w > 0.70; S = size[1] * r.uniform(0.68, 1.22)
        if far_out: t = norm(d * 0.9 + out * 0.35 + UP * 0.10 + r.normal(size=3) * 0.38); p = mass.C[k] + d * mass.R[k] * r.uniform(0.62, 0.92); face = norm(np.cross(t, norm(r.normal(size=3) + UP * 0.2))); face = face if face @ (UP * 0.6 + out * 0.4) > 0 else -face
        else: face = norm(d * 0.75 + out * 0.45 + r.normal(size=3) * 0.42)
        t = t if far_out else norm(np.cross(face, r.normal(size=3))) if end else norm(norm(np.cross(np.cross(face, UP * -drop + out * 0.55 + r.normal(size=3) * 0.8), face)))
        b = np.cross(t, face); sp1 = two if two and r.random() < 0.3 else sp; u0, v0, du, dv = cell(sp1, end); flip = r.random() < 0.5
        rows = (0, 0.5, 1) if bend and not far_out else (0, 1); P, U = [], []
        for y in rows:
            for x in (0, 1):
                q = p + b * (x - 0.5) * S + t * ((y - 0.5) if end else (y - (0.22 if far_out else 0.42))) * S
                q = q - face * S * (0.16 * (2 * y - 1) ** 2 if len(rows) > 2 else 0) - UP * S * (0.10 * y * y if not end else 0); P.append(q); U.append((u0 + du * ((1 - x) if flip else x), v0 + dv * (1 - y)))
        P = np.array(P); I = [i for j in range(len(rows) - 1) for i in (2 * j, 2 * j + 1, 2 * j + 3, 2 * j, 2 * j + 3, 2 * j + 2)]
        ld = norm((P - mass.C[k]) / mass.R[k]); cd = norm(P - centre); N = norm(ld * 0.62 + cd * 0.34 + UP * 0.12 + face * 0.07)
        m.add(P, N, np.array(U), np.tile([0, r.random(), 0], (len(P), 1)), I); made += 1
    p, n, u, c, i = m.done(); c[:, 0] = np.clip(mass.sky(p, norm(n + UP * 0.35), r), 0, 1); c[:, 2] = np.exp(-0.55 * mass.through(p, norm(p - centre) * 1.0)); return p, n, u, c, i

def tube(m, pts, rad, sides, mass, vscale=0.55, twist=0.0):
    pts = np.array(pts); u = None; L = 0; rows = []; around = max(1, round(2 * math.pi * rad[0] / 0.8))
    for i, q in enumerate(pts):
        d = norm(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]); u = norm(np.cross(d, [0, 0, 1] if abs(d[2]) < 0.9 else [1, 0, 0])) if u is None else norm(u - d * (u @ d)); v = np.cross(d, u); L += np.linalg.norm(q - pts[i - 1]) if i else 0
        a = np.arange(sides + 1) * 2 * math.pi / sides; n = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; rr = rad[i] * (1 + (0.14 * np.sin(a * 3 + 1) + 0.09 * np.sin(a * 5) if i < 2 and sides > 6 else 0)); rows.append((q + n * np.reshape(rr, (-1, 1)), n, np.stack([a / (2 * math.pi) * around, np.full(sides + 1, L * vscale)], 1)))
    P, N, U = (np.concatenate([r[k] for r in rows]) for k in range(3)); I = [i for j in range(len(pts) - 1) for k in range(sides) for i in (j * (sides + 1) + k, (j + 1) * (sides + 1) + k, (j + 1) * (sides + 1) + k + 1, j * (sides + 1) + k, (j + 1) * (sides + 1) + k + 1, j * (sides + 1) + k + 1)]
    ao = np.clip(mass.sky(P, norm(N + UP * 0.3), None, 0.30), 0.10, 1); m.add(P, N, U, np.stack([ao, ao * 0 + 0.5, ao * 0], 1), I)

def tree(seed, H, W, low, sp, two=None, tall=False, near=(760, 1.36), far=(290, 1.85)):
    """H high, W the crown's half width, low the height its skirt hangs to"""
    r = np.random.default_rng(seed); cy = low + (H - low) * (0.46 if not tall else 0.5); hy = (H - low) / 2; C, R = [], []; n = 30 if not tall else 24; ph = r.uniform(0, 6.28, 3); base = np.array([0, cy, 0])
    for i in range(n):                                   # lobes over an uneven dome, fuller low down on the outside, and no two alike
        y = 1 - (i + 0.5) / n * (1.52 if not tall else 1.9); a = i * 2.39996 + r.uniform(-0.35, 0.35); s = math.sqrt(max(0, 1 - y * y)); un = 1 + 0.15 * math.sin(a + ph[0]) + 0.12 * math.sin(2 * a + ph[1]) + r.uniform(-0.24, 0.12)
        big = r.uniform(0.17, 0.36) * (1 - 0.2 * max(0, y)); rx = big * W * (1.0 if not tall else 1.25); ry = rx * r.uniform(0.66, 0.86) * (1 if not tall else 1.5)
        ex = max(0.1, W * un - rx) ; ey = hy * (1 if y > 0 else 0.92) * r.uniform(0.84, 1.04) - ry * 0.9; C.append([math.cos(a) * s * ex, cy + y * ey * (1 + 0.05 * math.sin(a * 3 + ph[2])), math.sin(a) * s * ex]); R.append([rx, ry, rx])
    for y in ((0.05, 0.42) if not tall else (-0.4, 0.1, 0.5)): C.append([0, cy + y * hy, 0]); R.append([W * 0.40, hy * 0.32, W * 0.40])     # the full middle
    mass = Mass(C, R); top = max(c[1] + q[1] for c, q in zip(C, R)); k = H / top; mass.C *= [1, k, 1]; mass.R *= [1, k, 1]; picks = list(range(n)); centre = np.array([0, cy - hy * 0.25, 0])
    crown = cards(mass, picks, near, sp, r, centre, False, two=two, floor=low * 0.55); cfar = cards(mass, picks, far, sp, np.random.default_rng(seed + 50), centre, False, two=two, floor=low * 0.55)
    w = Mesh(); lean = r.uniform(-0.25, 0.25, 2); th = H * 0.72; R0 = 0.036 * H * (1 if not tall else 0.8); T = lambda t: np.array([lean[0] * math.sin(t * 2.6), th * t, lean[1] * math.sin(t * 3.4)])
    tube(w, [T(0) - UP * 0.25, T(0.04), T(0.12), T(0.34), T(0.62), T(1)], [R0 * 1.75, R0 * 1.24, R0 * 1.0, R0 * 0.84, R0 * 0.5, R0 * 0.12], 8, mass)
    for i in sorted(picks, key=lambda i: -np.linalg.norm(mass.C[i][[0, 2]]))[:15]:      # (the longest boughs; the rest are never seen)
        c = mass.C[i]; h = np.linalg.norm(c[[0, 2]])
        t0 = np.clip((c[1] - h * (0.85 if not tall else 2.0)) / th, low / th * 0.62, 0.86); a = T(t0); e = c + norm(c - a) * mass.R[i][0] * 0.35; mid = a * 0.5 + e * 0.5 + np.array([0, -0.06 * h, 0]) + r.normal(size=3) * 0.12
        tube(w, [a, mid, e], [R0 * (0.44 - 0.18 * t0), R0 * 0.22, R0 * 0.05], 4, mass)
    return crown, cfar, w.done()

def thicket(seed, sp, two):
    """the wood's lower storey: bushes and young trees of different heights standing together, about 9 m across and 6 high"""
    r = np.random.default_rng(seed); C, R = [], []; n = 13
    for i in range(n): a = i * 2.39996 + r.uniform(-0.3, 0.3); d = 3.3 * math.sqrt((i + 0.3) / n) * r.uniform(0.9, 1.1); top = r.uniform(3.2, 5.9) * (1 - 0.2 * d / 3.3); rx = r.uniform(0.95, 1.6); ry = top * r.uniform(0.34, 0.46); C.append([math.cos(a) * d, top - ry, math.sin(a) * d]); R.append([rx, ry, rx])
    for i in range(7): a = i * 0.8976 + r.uniform(-0.2, 0.2); C.append([math.cos(a) * 3.1, r.uniform(0.7, 1.2), math.sin(a) * 3.1]); R.append([1.35, 1.1, 1.35])
    mass = Mass(C, R); centre = np.array([0, 0.6, 0]); lv = cards(mass, list(range(len(C))), (130, 1.62), sp, r, centre, False, two=two, floor=0.25)
    m = Mesh(); k = 9; P = [[2.7 * math.cos(a), -0.3, 2.7 * math.sin(a)] for a in np.arange(k) * 2 * math.pi / k] + [[1.9 * math.cos(a), 2.0, 1.9 * math.sin(a)] for a in (np.arange(k) + 0.5) * 2 * math.pi / k] + [[0, 3.0, 0]]
    I = [i for j in range(k) for i in (j, k + j, (j + 1) % k, (j + 1) % k, k + j, k + (j + 1) % k, k + j, 2 * k, k + (j + 1) % k)]; P = np.array(P); m.add(P, norm(P * [0.25, 0, 0.25] + UP), P[:, :2] * 0, np.tile([0.035, 0.035, 0.035], (len(P), 1)), I); return lv, m.done()

def tuft(seed, sp, two, lift=5.0):
    """a bit of bush about 2 m across for dressing hedges and low planting (stood 5 m up, as the game expects)"""
    r = np.random.default_rng(seed); C = [[r.uniform(-0.3, 0.3), 0.10, r.uniform(-0.3, 0.3)], [0.5, r.uniform(-0.1, 0.25), 0.1], [-0.42, r.uniform(-0.1, 0.25), -0.25]]; R = [[0.72, 0.62, 0.72], [0.5, 0.46, 0.5], [0.52, 0.48, 0.52]]
    mass = Mass(C, R); p, n, u, c, i = cards(mass, [0, 1, 2], (8, 1.15), sp, r, np.array([0, -0.9, 0]), False, two=two, drop=-0.3)
    c[:, 0] = np.clip(0.30 + 0.55 * (p[:, 1] + 0.55) / 1.3, 0.16, 1.0); c[:, 2] = np.clip(0.2 + 0.7 * (p[:, 1] + 0.3), 0, 0.8); p[:, 1] += lift; return p, n, u, c, i

def bush(seed, sp, two):
    """one garden bush, 2.4 m across and about 1.6 high, leaves right down to the grass"""
    r = np.random.default_rng(seed); C, R = [[0, 0.62, 0]], [[0.80, 0.66, 0.80]]
    for i in range(7): a = i * 0.9 + r.uniform(-0.3, 0.3); q = r.uniform(0.30, 0.52); C.append([math.cos(a) * 0.62, r.uniform(0.28, 0.85), math.sin(a) * 0.62]); R.append([q, q * 0.9, q])
    mass = Mass(C, R); p, n, u, c, i = cards(mass, list(range(8)), (34, 0.95), sp, r, np.array([0, 0.1, 0]), False, two=two, drop=0.1, floor=0.16, reach=0.32)
    c[:, 0] = np.clip(0.34 + 0.62 * p[:, 1] / 1.3, 0.25, 1); c[:, 2] = np.clip(p[:, 1] / 1.6, 0, 0.8); p[:, 1] = np.maximum(p[:, 1], -0.05); return p, n, u, c, i

def write(path, parts):
    bv, ac, meshes, nodes, blob = [], [], [], [], b""
    def put(a, tgt, ct, ty, mm=False, nz=False):
        nonlocal blob; blob += b"\0" * (-len(blob) % 4); bv.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": tgt}); blob += a.tobytes(); d = {"bufferView": len(bv) - 1, "componentType": ct, "count": len(a), "type": ty}
        if mm: d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
        if nz: d["normalized"] = True
        ac.append(d); return len(ac) - 1
    for name, (p, n, u, c, i) in parts:
        c4 = np.concatenate([np.clip(c, 0, 1) * 255, np.full((len(c), 1), 255)], 1).round().astype(np.uint8)
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": put(p.astype("<f4"), 34962, 5126, "VEC3", True), "NORMAL": put(norm(n).astype("<f4"), 34962, 5126, "VEC3"), "TEXCOORD_0": put(u.astype("<f4"), 34962, 5126, "VEC2"), "COLOR_0": put(c4, 34962, 5121, "VEC4", nz=True)}, "indices": put(i.astype("<u4")[:, None], 34963, 5125, "SCALAR")}]}); nodes.append({"name": name, "mesh": len(meshes) - 1})
        print(f"{name:20s} {len(i) // 3:5d} triangles   {p.min(0).round(1)} to {p.max(0).round(1)}   open to the sky {c[:, 0].mean():.2f}")
    blob += b"\0" * (-len(blob) % 4); j = json.dumps({"asset": {"version": "2.0", "generator": "real_trees/trees.py"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes, "accessors": ac, "bufferViews": bv, "buffers": [{"byteLength": len(blob)}]}).encode(); j += b" " * (-len(j) % 4)
    open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(blob)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(blob), 0x004E4942) + blob)

if __name__ == "__main__":
    P = []
    for name, a in {"oak_a": dict(seed=1, H=11, W=5.0, low=1.5, sp="oak"), "oak_b": dict(seed=2, H=11, W=4.7, low=1.9, sp="beech"), "oak_c": dict(seed=3, H=11, W=4.8, low=1.4, sp="oak", two="hedge"),
                    "wide_a": dict(seed=4, H=10.4, W=5.6, low=1.3, sp="maple"), "wide_b": dict(seed=5, H=10.4, W=6.1, low=1.5, sp="oak", near=(840, 1.42)), "poplar_a": dict(seed=6, H=13.8, W=2.6, low=2.0, sp="beech", tall=True, near=(520, 1.2), far=(190, 1.55))}.items():
        c, f, w = tree(**a); P += [(name + "_crown", c), (name + "_crown_far", f), (name + "_trunk", w)]
    for n, s, sp, two in (("thicket_a", 21, "hedge", "beech"), ("thicket_b", 22, "beech", "hedge")): l, k = thicket(s, sp, two); P += [(n + "_leaves", l), (n + "_core", k)]
    for n, s in (("tuft_a", 31), ("tuft_b", 32), ("tuft_c", 33)): P.append((n, tuft(s, "hedge", "beech")))
    for n, s, sp, two in (("bush_a", 41, "hedge", "beech"), ("bush_b", 42, "beech", "hedge"), ("bush_c", 43, "hedge", None)): P.append((n, bush(s, sp, two)))
    write(sys.argv[1], P)
