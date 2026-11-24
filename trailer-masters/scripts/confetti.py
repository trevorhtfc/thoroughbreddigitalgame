# Confetti and ticker tape for the winning moments, drawn over the race frames.
import math, random
from PIL import Image, ImageDraw
W, H = 1080, 1920
COLS = [(231, 196, 108), (247, 236, 200), (243, 164, 61), (52, 61, 84), (255, 255, 255), (207, 169, 85), (200, 120, 60)]
_P = {}
def particles(seed, n=170):
    if seed in _P: return _P[seed]
    r = random.Random(seed); ps = []
    for i in range(n):
        ps.append(dict(x=r.uniform(-60, W + 60), y=r.uniform(-900, -20), vx=r.uniform(-60, 60), vy=r.uniform(380, 720),
                       w=r.uniform(14, 26), h=r.uniform(7, 12), rot=r.uniform(0, 6.28), vr=r.uniform(-7, 7),
                       sway=r.uniform(20, 70), ph=r.uniform(0, 6.28), fr=r.uniform(1.5, 3.2), c=r.choice(COLS)))
    _P[seed] = ps; return ps
def confetti(img, t, seed=1, n=170, alpha=1.0):
    if t <= 0: return img
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for p in particles(seed, n):
        y = p["y"] + p["vy"] * t
        if y > H + 40: continue
        x = p["x"] + p["vx"] * t + p["sway"] * math.sin(p["ph"] + p["fr"] * t)
        a = p["rot"] + p["vr"] * t; flip = abs(math.cos(p["ph"] + 3.1 * t))   # the flake turning over
        hw, hh = p["w"] / 2, p["h"] / 2 * (0.25 + 0.75 * flip)
        pts = [(x + ux * math.cos(a) - uy * math.sin(a), y + ux * math.sin(a) + uy * math.cos(a)) for ux, uy in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
        shade = 0.75 + 0.25 * flip
        d.polygon(pts, fill=tuple(int(c * shade) for c in p["c"]) + (int(235 * alpha),))
    img.paste(lay, (0, 0), lay)
    return img
