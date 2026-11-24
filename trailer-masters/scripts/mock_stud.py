# Storyboard mock-up for the owner: the stud as a bloodline shaped by generations. The family tree runs fast through
# the older generations, slows at your choice: a carousel of stallions beside your mare, then the foal.
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
from kit import *
import look, story
from story import portrait, light_path, place, name_block, backdrop
M = "/home/claude/mkt/"

GEN4 = ["Holly Star", "Bell Charm", "Moss Brook", "Briar Hill", "Mill Sail", "Dawn Wind", "Hazel Crown", "Corn Queen"]
GEN3 = ["Thistle Rider", "Bramble Lute", "Orchard Spur", "Juniper Vale"]
GEN2 = ["Meadow Tower", "Flint Ribbon"]
DAM = ("Clover Tide", 6)
STALLIONS = [("Barley Comet", 3), ("Fern Tower", 1), ("Juniper Monarch", 9), ("Bonny Ridge", 11)]

def plate(img, x, y, name, a=1.0, w=230, glow=0.0, fs=21):
    """A small name plate in the tree: dark, gold-edged."""
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.rounded_rectangle([x - w // 2, y - 26, x + w // 2, y + 26], 12, fill=(16, 32, 26, int(230 * a)), outline=(201, 160, 80, int(255 * a)), width=2)
    img.paste(lay.convert("RGB"), (0, 0), lay.split()[3])
    m = look.text_mask(img.size, (x, y - fs // 2 - 2), name.upper(), font("sans6", fs), 0.06)
    look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.CREAM), a, blur=4, sh=120)
    if glow > 0:
        g = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(g).rounded_rectangle([x - w // 2, y - 26, x + w // 2, y + 26], 12, outline=(255, 200, 110), width=10)
        img = ImageChops.add(img, g.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * glow)))
    return img

def tree(img, upto, speed_blur=False, fade_old=0.0):
    """Generations 4 -> 2 as rows; the lines of light joining each pair to its child below."""
    rows = [(GEN4, 330, 250), (GEN3, 520, 250), (GEN2, 710, 330)]
    xs = {0: [70 + i * 134 for i in range(8)], 1: [160 + i * 253 for i in range(4)], 2: [300, 780]}
    for r in range(min(upto, 3)):
        names, y, w = rows[r]
        a = 1.0 - (fade_old if r < upto - 1 else 0)
        for i, n in enumerate(names):
            img = plate(img, xs[r][i], y, n, a=a, w=(126 if r == 0 else 236 if r == 1 else 330), fs=(13 if r == 0 else 19 if r == 1 else 24))
        if r > 0:
            py = rows[r - 1][1]
            for i in range(len(names)):
                for j in (2 * i, 2 * i + 1):
                    px = xs[r - 1][j]
                    img = light_path(img, [(px, py + 28), (px, (py + y) // 2), (xs[r][i], (py + y) // 2), (xs[r][i], y - 28)], 1.0, w=3)
    return img

def bg():
    return backdrop(0, 5, 0.58, 0.46)

def sub(img, text):
    d = ImageDraw.Draw(img); lines = wrap(d, text, font("read", 50), W - 180)
    for k, ln in enumerate(lines): look.lede(img, ln, 1700 - (len(lines) - 1) * 34 + k * 66, size=50)
    return img

def f1():
    img = bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    img = tree(img, 2)
    return sub(img, "Every champion is shaped by generations…")

def f2():
    img = bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    img = tree(img, 3, fade_old=0.45)
    # streaks: the older generations rushing past
    st = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(st)
    for k in range(9): d.line([(60 + k * 120, 260), (60 + k * 120, 420)], fill=(255, 210, 140), width=3)
    img = ImageChops.add(img, st.filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.6)))
    return sub(img, "…their names written in the stud book…")

def stallion_card(n, w, a=1.0, chosen=False):
    name, pn = n; h = int(w * 1.32)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], 20, fill=(16, 32, 26, 240), outline=((226, 186, 96) if chosen else (120, 140, 128)) + (255,), width=5 if chosen else 3)
    p0 = portrait(pn, 100); pw = min(w - 30, int(h * 0.70 * p0.width / p0.height))   # the whole head, never cropped
    p = portrait(pn, pw); im.alpha_composite(p, ((w - p.width) // 2, 12))
    tracked(d, (w // 2, int(h * 0.76)), name.upper(), font("sans6", int(w * 0.085)), look.CREAM + (255,), 0.1, "c")
    tracked(d, (w // 2, int(h * 0.86)), "STALLION", font("sans", int(w * 0.06)), look.KICK + (255,), 0.24, "c")
    if a < 1: im.putalpha(im.split()[3].point(lambda v: int(v * a)))
    return im

def carousel(img, centre, offset=0.0, chosen=False, y=820):
    for i, s in enumerate(STALLIONS):
        k = i - centre - offset
        if k > 0.45 or k < -1.4: continue
        sc = 1.0 - 0.3 * min(1, abs(k)); w = int(330 * sc)
        c = stallion_card(s, w, a=1.0 if abs(k) < 0.3 else 0.55, chosen=chosen and abs(k) < 0.3)
        x = int(300 + k * 300 - w / 2); yy = int(y + (1 - sc) * 120)
        img = place(img, c, x, yy, 1.0, glow_col=(220, 160, 60) if chosen and abs(k) < 0.3 else None, glow=0.8)
    return img

def mare(img, y=820):
    c = stallion_card(DAM, 330); d = ImageDraw.Draw(c)
    d.rectangle([20, int(c.height * 0.84), c.width - 20, c.height - 12], fill=(16, 32, 26, 240))
    tracked(d, (c.width // 2, int(c.height * 0.86)), "YOUR MARE", font("sans", 20), look.KICK + (255,), 0.24, "c")
    return place(img, c, 620, y, 1.0)

def f3():
    img = bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    img = tree(img, 3, fade_old=0.6)
    img = light_path(img, [(300, 740), (300, 805)], 1.0, w=3); img = light_path(img, [(780, 740), (780, 805)], 1.0, w=3)
    img = carousel(img, 1, offset=-0.35)
    img = mare(img)
    return sub(img, "…and the next one is yours to choose.")

def f4():
    img = bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    img = tree(img, 3, fade_old=0.6)
    img = light_path(img, [(300, 740), (300, 805)], 1.0, w=3); img = light_path(img, [(780, 740), (780, 805)], 1.0, w=3)
    img = carousel(img, 1, chosen=True)
    img = mare(img)
    img = light_path(img, [(300, 1265), (300, 1320), (540, 1320), (540, 1360)], 1.0)
    img = light_path(img, [(785, 1265), (785, 1320), (540, 1320)], 1.0)
    return sub(img, "…and the next one is yours to choose.")

def f5():
    img = bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    img = tree(img, 3, fade_old=0.75)
    img = carousel(img, 1, chosen=True, y=780); img = mare(img, y=780)
    img = light_path(img, [(300, 1225), (300, 1270), (540, 1270), (540, 1300)], 1.0)
    img = light_path(img, [(785, 1225), (785, 1270), (540, 1270)], 1.0)
    f = portrait(2, 300); img = place(img, f, W // 2 - 150, 1290, 1.0, glow_col=(220, 160, 60), glow=0.9)
    img = name_block(img, W // 2, 1600, "Paper Kite", "GOLD · RATED 120", 1.0, sub_col=(226, 186, 96), size=44)
    return img

if __name__ == "__main__":
    P = [("1  Generations", f1()), ("2  Racing through them", f2()), ("3  Your choice: stallions", f3()), ("4  The pick", f4()), ("5  The foal", f5())]
    sheet = Image.new("RGB", (5 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + i * 430; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 26), fill=(40, 40, 36))
        im.save(M + f"shots/mock_stud_{i}.jpg", quality=90)
    sheet.save(M + "shots/mock_stud.jpg", quality=90)
