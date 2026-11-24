# The story graphics that carry "building a stable" between the game's own screens, over the lit Newmarket map:
#  bloodlines(t)  - sire and dam, their lines of light running down into the foal: Paper Kite, gold 120
#  stable(t, n)   - your stable: three stalls filling as the horses come in (n = 1, 2, 3; 3 adds each horse's race)
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
from kit import *
M = "/home/claude/mkt/"
from look import KICK, CREAM, text_mask, shadowed_mask_paste, kicker_line
import hub

TIER = {"gold": (226, 186, 96), "silver": (205, 210, 216), "bronze": (196, 128, 72)}
HORSES = [  # tier, name, rating, portrait, how, race
    ("gold", "Paper Kite", 120, 2, "Bred at the National Stud", "The July Course"),
    ("silver", "Lantern Hill", 116, 4, "Bought at Tattersalls", "Royal Ascot"),
    ("bronze", "Hedge Sparrow", 106, 8, "Bred at the National Stud", "The Rowley Mile"),
]
SIRE, DAM = ("Fern Tower", 1), ("Clover Tide", 6)

_P = {}
def portrait(n, w):
    k = (n, w)
    if k not in _P:
        p = Image.open(f"/tmp/site/img/p{n:02d}.webp").convert("RGBA")
        p = p.resize((w, int(p.height * w / p.width)), Image.LANCZOS)
        # the neck fades away rather than ending on a straight edge
        g = Image.new("L", (1, p.height))
        for y in range(p.height): g.putpixel((0, y), int(255 * min(1, max(0, (p.height - y) / (p.height * 0.32)))))
        p.putalpha(ImageChops.multiply(p.split()[3], g.resize(p.size)))
        _P[k] = p
    return _P[k]

def backdrop(t, frame, cx, cy, z=1.35):
    """The lit map behind, dimmed and softened, drifting very slowly."""
    im = hub.hub_frame(frame + t * 4, z + 0.02 * t, cx, cy)
    im = ImageEnhance.Brightness(im.filter(ImageFilter.GaussianBlur(3))).enhance(0.42)
    return Image.blend(im, Image.new("RGB", im.size, (12, 26, 20)), 0.35)

def heading(img, t, kick, title=None, y=150, t0=0.0):
    a = ease_out((t - t0) / 0.5)
    if a <= 0: return img
    return kicker_line(img, kick, y, alpha=a)

def place(img, sprite, x, y, a, glow_col=None, glow=0.0):
    """Paste an RGBA sprite with fade a; an optional soft coloured glow behind it."""
    if a <= 0: return img
    if glow_col and glow > 0:
        m = sprite.split()[3].filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(min(255, v * 1.6) * glow * a))
        lay = Image.new("RGB", img.size, (0, 0, 0)); lay.paste(Image.new("RGB", sprite.size, glow_col), (x, y), m)
        img = ImageChops.add(img, lay)
    al = sprite.split()[3].point(lambda v: int(v * a))
    img.paste(sprite.convert("RGB"), (x, y), al)
    return img

def light_path(img, pts, u, col=(255, 196, 110), w=5):
    """A line of light drawn along pts up to fraction u, brightest at its head."""
    if u <= 0: return img
    segs = list(zip(pts, pts[1:])); L = [((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 for a, b in segs]; tot = sum(L)
    left = tot * min(1, u); drawn = [pts[0]]
    for (a, b), l in zip(segs, L):
        if left <= 0: break
        f = min(1, left / l); drawn.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)); left -= l
    lay = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(lay); d.line(drawn, fill=col, width=w * 5, joint="curve")
    img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(img); d.line(drawn, fill=(255, 244, 220), width=w, joint="curve")
    hx, hy = drawn[-1]
    if u < 1:
        hl = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(hl).ellipse([hx - 18, hy - 18, hx + 18, hy + 18], fill=(255, 230, 170))
        img = ImageChops.add(img, hl.filter(ImageFilter.GaussianBlur(10)))
    return img

def name_block(img, x, y, name, sub, a, col=CREAM, sub_col=KICK, size=40):
    if a <= 0: return img
    m = text_mask(img.size, (x, y), name.upper(), font("sans6", size), 0.12); shadowed_mask_paste(img, m, Image.new("RGB", img.size, col), a, blur=8, sh=210)
    m = text_mask(img.size, (x, y + size + 12), sub, font("sans", int(size * 0.66)), 0.24); shadowed_mask_paste(img, m, Image.new("RGB", img.size, sub_col), a, blur=8, sh=210)
    return img

def bloodlines(t):
    img = backdrop(t, 5, 0.58, 0.46)
    img = heading(img, t, "THE NATIONAL STUD")
    # sire and dam slide in
    a1 = ease_out((t - 0.25) / 0.6)
    s = portrait(SIRE[1], 330); d_ = portrait(DAM[1], 330)
    img = place(img, s, 75 - int((1 - a1) * 80), 250, a1)
    img = place(img, d_.transpose(Image.FLIP_LEFT_RIGHT), 675 + int((1 - a1) * 80), 250, a1)
    img = name_block(img, 240, 770, SIRE[0], "STALLION", a1, size=36)
    img = name_block(img, 840, 770, DAM[0], "MARE", a1, size=36)
    # the two lines of light run down and meet
    u = ease((t - 1.0) / 1.0)
    img = light_path(img, [(240, 870), (240, 940), (540, 940), (540, 1010)], u)
    img = light_path(img, [(840, 870), (840, 940), (540, 940)], min(1, u * 1.35))
    # the foal, in a pool of gold
    a2 = ease_out((t - 1.9) / 0.7)
    f = portrait(HORSES[0][3], int(340 + 30 * a2))
    img = place(img, f, W // 2 - f.width // 2 + 10, 1000, a2, glow_col=(220, 160, 60), glow=0.9)
    if a2 > 0:
        r = int(100 + 20 * ease((t - 2.1) / 0.9))
        img = name_block(img, W // 2, 1560, "Paper Kite", f"GOLD · RATED {r}", a2, sub_col=TIER["gold"], size=50)
    return img

def stall(img, x, y, w, h, tier, horse, a_in, extra=None, a_extra=0.0):
    """One stall: a dark panel with a coloured rim; the horse's head, name and how you got it."""
    d = ImageDraw.Draw(img)
    rim = TIER[tier]
    if horse is None or a_in <= 0:
        for k in range(0, w, 24):
            d.line([(x + k, y), (x + min(w, k + 12), y)], fill=rim, width=3); d.line([(x + k, y + h), (x + min(w, k + 12), y + h)], fill=rim, width=3)
        for k in range(0, h, 24):
            d.line([(x, y + k), (x, y + min(h, k + 12))], fill=rim, width=3); d.line([(x + w, y + k), (x + w, y + min(h, k + 12))], fill=rim, width=3)
        if horse is None or a_in <= 0:
            m = text_mask(img.size, (x + w // 2, y + h // 2 - 70), "?", font("serif", 120), 0); shadowed_mask_paste(img, m, Image.new("RGB", img.size, rim), 0.8)
            return img
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(lay)
    dl.rounded_rectangle([x, y, x + w, y + h], 22, fill=(16, 32, 26, 235), outline=rim + (255,), width=5)
    img.paste(lay.convert("RGB"), (0, 0), lay.split()[3].point(lambda v: int(v * a_in)))
    tier_n, name, rating, pn, how, race = horse
    ph = int(h * 0.6); pw = min(w - 30, int(ph * 360 / 540))
    p = portrait(pn, pw)
    img = place(img, p, x + (w - p.width) // 2, y + 14 + int((1 - a_in) * -40), a_in, glow_col=rim, glow=0.35)
    # tier badge
    if a_in > 0.6:
        b = (a_in - 0.6) / 0.4
        bd = Image.new("RGBA", img.size, (0, 0, 0, 0)); db = ImageDraw.Draw(bd)
        bw = 26 + tw(db, f"{tier.upper()} {rating}", font("sans6", 24), 0.18)
        db.rounded_rectangle([x + w // 2 - bw // 2, y + int(h * 0.62) - 22, x + w // 2 + bw // 2, y + int(h * 0.62) + 22], 10, fill=rim + (255,))
        tracked(db, (x + w // 2, y + int(h * 0.62) - 14), f"{tier.upper()} {rating}", font("sans6", 24), (22, 26, 22, 255), 0.18, "c")
        img.paste(bd.convert("RGB"), (0, 0), bd.split()[3].point(lambda v: int(v * b)))
    img = name_block(img, x + w // 2, y + int(h * 0.62) + 40, name, "", a_in, size=28)
    m = text_mask(img.size, (x + w // 2, y + int(h * 0.62) + 92), how, font("read", 22), 0); shadowed_mask_paste(img, m, Image.new("RGB", img.size, (205, 200, 190)), a_in, blur=6)
    if extra and a_extra > 0:
        m = text_mask(img.size, (x + w // 2, y + h + 26), extra, font("italic", 38), 0); shadowed_mask_paste(img, m, Image.new("RGB", img.size, KICK), a_extra, blur=8, sh=220)
    return img

def stable(t, n, frame=70, cx=0.5, cy=0.62):
    """Your stable with n horses; the n-th one arrives during this shot."""
    img = backdrop(t, frame, cx, cy)
    img = heading(img, t, f"YOUR STABLE · {n} OF 3")
    w, h, y = 310, 700, 330
    xs = [35, 385, 735]
    for i in range(3):
        horse = HORSES[i] if i < n else None
        if i < n - 1: a = 1.0
        elif i == n - 1: a = ease_out((t - 0.45) / 0.7)
        else: a = 0.0
        extra = HORSES[i][5] if n == 3 else None
        a_ex = ease_out((t - 1.5 - i * 0.25) / 0.5) if n == 3 else 0.0
        img = stall(img, xs[i], y, w, h, HORSES[i][0], horse, a, extra, a_ex)
    return img

if __name__ == "__main__":
    import sys
    shots = [bloodlines(0.6), bloodlines(1.6), bloodlines(3.5), stable(1.8, 1, 5, 0.58, 0.46), stable(2.0, 2), stable(2.8, 3, 90, 0.5, 0.75)]
    sheet = Image.new("RGB", (6 * 360, 640))
    for i, im in enumerate(shots): sheet.paste(im.resize((360, 640), Image.LANCZOS), (i * 360, 0))
    sheet.save(M + "shots/story.jpg", quality=90)
