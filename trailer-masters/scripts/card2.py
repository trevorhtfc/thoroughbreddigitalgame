# The compact horse card, rebuilt 19 Nov (owner: the first one "looked a bit bodged").
# It is the game's own card (img/base.webp) with the stats panel shortened to a name plate, laid out as the game lays
# its card out: rating and age centred at the top in Figtree, the portrait bottom-left on the picture band, the verdict
# coin on the right, the outer edge in the tier's metal and the inner rim left dark green.
# Nothing is painted over: the panel is cut out by shape and refilled with the card's own diamond pattern.
import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont
from scipy import ndimage as ndi
from kit import font
IMG = "/tmp/site2/img/"
FD = "/home/claude/mkt/fonts/"
def fig(w, size): return ImageFont.truetype(FD + f"figtree-latin-{w}-normal.ttf", size)
INK = (33, 54, 54); SOFT = (104, 112, 100)
TIER = {"gold": ((247, 219, 140), (158, 114, 38)), "silver": ((238, 241, 245), (124, 131, 144)), "bronze": ((232, 170, 116), (120, 70, 36))}
KEEP_TOP, SKIP_TO = 700, 915            # rows 700–915 of the game's card are left out (both cuts on the straight sides)
PANEL_Y = 636                           # where the picture band ends and the name plate begins
_B = {}
def _splice(a): return np.concatenate([a[:KEEP_TOP], a[SKIP_TO:]], 0)
def _tile(b, shape, y0=0, x0=0):
    """The card's own cream diamond pattern, repeated (a clean patch of the top field: two rows by five columns)."""
    t = b[190:400, 36:301, :3]; yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    return t[(yy - y0) % t.shape[0], (xx - x0) % t.shape[1]]
def parts():
    """The shortened card (RGBA array), the name plate's shape, and each pixel's distance in from the outline."""
    if not _B:
        b = np.asarray(Image.open(IMG + "base.webp").convert("RGBA")).copy()
        lum = b[..., :3].mean(-1); yy = np.mgrid[0:b.shape[0], 0:b.shape[1]][0]
        lab, _ = ndi.label((lum > 150) & (yy >= PANEL_Y) & (b[..., 3] > 200))
        panel = ndi.binary_fill_holes(lab == lab[800, 375])                 # the stats panel, its lettering included
        c = _splice(b); p = _splice(panel)
        inner = ndi.binary_erosion(p, iterations=2)                         # keep the panel's own soft edge
        c[..., :3][inner] = _tile(b, c.shape[:2], PANEL_Y + 8, 46)[inner]
        _B["c"] = c; _B["p"] = p; _B["b"] = b
        _B["d"] = ndi.distance_transform_edt(np.pad(c[..., 3] > 128, 1))[1:-1, 1:-1]      # the picture's own edge counts as outside
    return _B["c"].copy(), _B["p"], _B["d"]
def metal(shape, tier):
    hi, lo = TIER[tier]; h, w = shape; yy, xx = np.mgrid[0:h, 0:w]
    u = (xx * 0.8 + yy * 0.6) / (w * 0.8 + h * 0.6)
    k = 0.5 + 0.5 * np.cos(2 * np.pi * (u * 1.7 + 0.08)); k = k ** 1.4
    return np.array(lo) + (np.array(hi) - np.array(lo)) * k[..., None]
def rim(c, d, tier):
    """The card's cream outer edge becomes the tier's metal (as in the game); its soft edges are kept."""
    a = c.astype(float); lum = a[..., :3].mean(-1); t = np.clip((lum - 60) / 175, 0, 1)[..., None]
    m = (d <= 17) & (a[..., 3] > 0)
    col = np.array(INK) + (metal(lum.shape, tier) - np.array(INK)) * t
    a[..., :3][m] = col[m]
    return a.clip(0, 255).astype("uint8")
def coin(tier, r=58, ss=4):
    """The verdict coin: the tier's metal, a dotted ring, a dark star."""
    hi, lo = TIER[tier]; R = r * ss; s = 2 * R + 24 * ss; cx = cy = s / 2
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    g = metal((s, s), tier); yy, xx = np.mgrid[0:s, 0:s]; rr = np.hypot(xx - cx, yy - cy)
    face = np.dstack([g, np.where(rr <= R, 255, 0)]).astype("uint8")
    im.alpha_composite(Image.fromarray(face, "RGBA"))
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=tuple(int(v * 0.72) for v in lo) + (255,), width=3 * ss)
    d.ellipse([cx - R + 5 * ss, cy - R + 5 * ss, cx + R - 5 * ss, cy + R - 5 * ss], outline=hi + (255,), width=2 * ss)
    n = 44; rd = R - 13 * ss
    for i in range(n):
        a = 2 * math.pi * i / n; x = cx + rd * math.cos(a); y = cy + rd * math.sin(a)
        d.ellipse([x - 1.2 * ss, y - 1.2 * ss, x + 1.2 * ss, y + 1.2 * ss], fill=tuple(int(v * 0.8) for v in lo) + (255,))
    S = R * 0.5
    st = [(cx + (S if i % 2 == 0 else S * 0.4) * math.cos(-math.pi / 2 + i * math.pi / 5), cy + (S if i % 2 == 0 else S * 0.4) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)]
    d.polygon(st, fill=INK + (255,))
    im = im.resize((s // ss, s // ss), Image.LANCZOS)
    sh = Image.new("RGBA", im.size, (0, 0, 0, 0)); sh.putalpha(im.split()[3].filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v * 0.45)))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0)); out.alpha_composite(sh, (0, 4)); out.alpha_composite(im); return out
def diamond(d, x, y, r, fill):
    d.polygon([(x, y - r), (x + r * 0.72, y), (x, y + r), (x - r * 0.72, y)], fill=fill)
def card(tier, portrait, rating, age, name, sire, dam):
    c, panel, dist = parts(); im = Image.fromarray(rim(c, dist, tier), "RGBA"); d = ImageDraw.Draw(im)
    # the portrait, as the game places it: bottom-left, standing on the band's lower edge, cut by the rim
    p = Image.open(IMG + f"p{portrait:02d}.webp").convert("RGBA").resize((376, 564), Image.LANCZOS)
    lay = Image.new("RGBA", im.size, (0, 0, 0, 0)); lay.alpha_composite(p, (30, PANEL_Y - 564 + 5))               # its own outline along the cut edges is trimmed off
    clip = Image.new("L", im.size, 0); ImageDraw.Draw(clip).rectangle([35, 0, 714, PANEL_Y - 1], fill=255)
    lay.putalpha(ImageChops.multiply(lay.split()[3], clip)); im.alpha_composite(lay)
    # rating and age, centred
    d.text((375, 128), str(rating), font=fig(800, 128), fill=INK + (255,), anchor="mm")
    d.text((375, 204), "Rating", font=fig(500, 27), fill=SOFT + (255,), anchor="mm")
    d.text((375, 246), age, font=fig(500, 46), fill=INK + (255,), anchor="mm")
    d.text((375, 284), "Age", font=fig(500, 25), fill=SOFT + (255,), anchor="mm")
    co = coin(tier); im.alpha_composite(co, (586 - co.width // 2, 512 - co.height // 2))
    # the name plate
    d.text((375, 700), name, font=font("serif", 66), fill=INK + (255,), anchor="mm")
    f = fig(500, 29); gap = 22; ws, wd = d.textlength(sire, font=f), d.textlength(dam, font=f); x0 = 375 - (ws + wd + 2 * gap + 14) / 2
    d.text((x0, 762), sire, font=f, fill=INK + (255,), anchor="lm"); diamond(d, x0 + ws + gap + 7, 763, 10, INK + (255,))
    d.text((x0 + ws + 2 * gap + 14, 762), dam, font=f, fill=INK + (255,), anchor="lm")
    return im
CARDS = {"gold": ("gold", 2, 120, "2YO", "PAPER KITE", "Fern Tower", "Clover Tide"),
         "silver": ("silver", 4, 116, "2YO", "LANTERN HILL", "Barley Comet", "Fern Spark"),
         "bronze": ("bronze", 8, 106, "3YO", "HEDGE SPARROW", "Juniper Vale", "Holly Brook"),
         "gold3": ("gold", 2, 132, "3YO", "PAPER KITE", "Fern Tower", "Clover Tide"),
         # the rest of the yard, for the stables carousel (invented names)
         "y1": ("silver", 1, 114, "3YO", "QUIET HARBOUR", "Barley Comet", "Corn Queen"),
         "y2": ("bronze", 3, 104, "2YO", "COPPER LANE", "Bonny Ridge", "Moss Pilot"),
         "y3": ("silver", 5, 112, "4YO", "MISTY VALE", "Juniper Monarch", "Holly Brook"),
         "y4": ("gold", 6, 121, "4YO", "AMBER CROSSING", "Silver Knight", "Cedar Verse"),
         "y5": ("bronze", 7, 101, "2YO", "WILLOW REACH", "Kestrel Melody", "Corn Queen"),
         "y6": ("silver", 9, 110, "3YO", "STONE CHAPEL", "Fern Tower", "Moss Pilot"),
         "y7": ("bronze", 10, 103, "2YO", "SILK MEADOW", "Barley Comet", "Cedar Verse"),
         "y8": ("silver", 11, 115, "3YO", "RIVER ASH", "Juniper Vale", "Fern Spark"),
         "y9": ("bronze", 12, 100, "2YO", "ORCHARD BELL", "Bonny Ridge", "Fern Spark")}
_C = {}
def get(key, width):
    k = (key, width)
    if k not in _C:
        c = card(*CARDS[key]); _C[k] = c.resize((width, int(c.height * width / c.width)), Image.LANCZOS)
    return _C[k]
def back_full():
    """The back, as the game's: dark green with the faint diamonds, a fine pale edge, THOROUGHBRED between two rules."""
    c, panel, dist = parts(); b = _B["b"]; h, w = c.shape[:2]
    t = _tile(b, (h, w)).astype(float).mean(-1); t = t - np.median(t)
    g = np.array((30, 51, 51), float) + (-t)[..., None] * np.array((0.5, 0.62, 0.6))            # the diamonds a shade lighter
    out = np.dstack([g.clip(0, 255), c[..., 3].astype(float)])
    edge = np.clip(1.6 - np.abs(dist - 2.2), 0, 1)[..., None]                                    # the hairline round the edge
    out[..., :3] = out[..., :3] * (1 - edge) + np.array((236, 226, 196)) * edge
    im = Image.fromarray(out.clip(0, 255).astype("uint8"), "RGBA"); d = ImageDraw.Draw(im)
    pale = (236, 226, 196, 255); cy = h // 2 - 6; f = font("sans", 54); txt = "THOROUGHBRED"; sp = 9
    ws = [d.textlength(ch, font=f) for ch in txt]; tw = sum(ws) + sp * (len(txt) - 1); x = 375 - tw / 2
    for ch, cw in zip(txt, ws): d.text((x, cy), ch, font=f, fill=pale, anchor="lm"); x += cw + sp
    for yy in (cy - 52, cy + 54):
        d.line([(375 - tw / 2 + 30, yy), (375 - 20, yy)], fill=pale, width=2); d.line([(375 + 20, yy), (375 + tw / 2 - 30, yy)], fill=pale, width=2)
        diamond(d, 375, yy, 8, pale)
    return im
def back(width):
    k = ("back", width)
    if k not in _C:
        c = back_full(); _C[k] = c.resize((width, int(c.height * width / c.width)), Image.LANCZOS)
    return _C[k]
if __name__ == "__main__":
    ims = [card(*CARDS[k]) for k in ("gold", "silver", "bronze")] + [back_full()]
    s = Image.new("RGB", (4 * 770 + 20, ims[0].height + 40), (46, 56, 50))
    for i, im in enumerate(ims): s.paste(im, (20 + i * 770, 20), im)
    s.save("/tmp/cards2.png")
    s.resize((s.width // 2, s.height // 2), Image.LANCZOS).save("/tmp/cards2.jpg", quality=92)
    ims[0].crop((0, 560, 750, 910)).save("/tmp/card_low.png"); ims[0].crop((0, 0, 750, 420)).save("/tmp/card_top.png")
