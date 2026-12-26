"""The height of the sloping bank in front of Ascot's stands (owner, 26 Dec 2026), from courses/ascot.json -> grandstand.bank.

One place for the shape, used by the ground bake (tools/blender/bake_static_world.py) and the stand build; the race view's
bankY() (final-furlong.html) is the same sum. Level by the rail, an even slope with a soft toe and crown, level again in
front of the stands and under them; past each end of the stands it eases down to the flat.
"""


def ease(t):
    t = max(0.0, min(1.0, t))
    return 0.55 * t + 0.45 * t * t * (3 - 2 * t)          # mostly an even slope, softened at the toe and the crown


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def height(b, x, z):
    if not b or z <= b["z0"] or z >= b["back"] + 1.0: return 0.0
    out = max(b["xWest"] - x, x - b["xEast"], 0.0)
    h = b["h"] * ease((z - b["z0"]) / (b["z1"] - b["z0"])) * (1.0 - smooth(out / b["ends"]))
    return h * (1.0 if z <= b["back"] else 1.0 - (z - b["back"]))
