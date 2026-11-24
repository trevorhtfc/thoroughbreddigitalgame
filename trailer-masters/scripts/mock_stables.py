# Stables storyboard: the three horses in the yard, out on the Heath at first light, developed (tap, the card grows
# 2YO 120 -> 3YO 122), each rising to its potential in its own time, then the string and its races.
import glob, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, story, mock_trans as MT, mock_tatts as TT, mock_auc_stab as AS, mock_auc2 as A2
M = "/home/claude/mkt/"
DAWN = Image.open(sorted(glob.glob(M + "frames/u5_dawn/*"))[-1]).convert("RGB")
T = story.TIER; GREEN = (44, 110, 76)

def heath(dim=0.8, warm=True):
    """The Gallops and Warren Hill fields from the live board at first light, filling the screen."""
    im = DAWN.crop((0, 300, 900, 1900)).resize((W, H), Image.LANCZOS)
    if warm:
        sun = Image.new("RGB", im.size, (0, 0, 0)); ImageDraw.Draw(sun).ellipse([-500, -700, 900, 500], fill=(120, 80, 30))
        im = ImageChops.add(ImageEnhance.Brightness(im).enhance(dim), sun.filter(ImageFilter.GaussianBlur(260)))
    fade = Image.linear_gradient("L").resize((W, 420)); m = Image.new("L", im.size, 0); m.paste(fade, (0, H - 420))
    return Image.composite(Image.new("RGB", im.size, (8, 14, 11)), im, m.point(lambda v: int(v * 0.8)))

def lot(img, pts, col, name, label_side=1):
    """One of our horses working up the hill: a light with a fading trail, and its name."""
    glow = Image.new("RGB", img.size, (0, 0, 0)); g = ImageDraw.Draw(glow); n = len(pts)
    for i in range(1, n):
        f = i / n; g.line([pts[i - 1], pts[i]], fill=tuple(int(c * f) for c in col), width=int(3 + 10 * f))
    img = ImageChops.add(img, glow.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * 0.7)))
    d = ImageDraw.Draw(img)
    for i in range(1, n):
        f = i / n; d.line([pts[i - 1], pts[i]], fill=tuple(int(250 * f + 20 * (1 - f)) for _ in range(3)), width=max(1, int(4 * f)))
    x, y = pts[-1]; img = A2.glow(img, int(x), int(y), 30, col, 0.7); d = ImageDraw.Draw(img)
    d.ellipse([x - 8, y - 8, x + 8, y + 8], fill=(255, 252, 244))
    f = font("sans6", 30); tw = d.textlength(name, font=f); bx = x + 30 if label_side > 0 else x - 30 - tw - 36; by = y - 26
    d.rounded_rectangle([bx, by, bx + tw + 36, by + 50], 25, fill=(14, 26, 21), outline=col, width=3)
    d.text((bx + 18, by + 8), name, font=f, fill=col); return img

def bar(img, label, status, button, tap=False, y=1380):
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([90, y, W - 90, y + 210], 30, fill=(250, 245, 234), outline=(201, 154, 60), width=3)
    d.text((130, y + 26), label, font=font("sans6", 30), fill=(60, 54, 44))
    d.text((W - 130 - d.textlength(status, font=font("sans6", 30)), y + 26), status, font=font("sans6", 30), fill=GREEN)
    d.rounded_rectangle([130, y + 86, W - 130, y + 176], 22, fill=GREEN)
    f = font("sans6", 44); d.text(((W - d.textlength(button, font=f)) / 2, y + 104), button, font=f, fill=(255, 255, 255))
    if tap: img = AS.tap(img, W - 210, y + 131)
    return img

def s1():
    """The yard: the three of them together."""
    img = MT.map_at(80, 1.15, 0.494, 0.8, blur=2, dim=0.5); look.kicker_line(img, "YOUR STABLES", 150)
    for folder, tier, x, rot in [("reveal_silver_full", "silver", 40, 5), ("reveal_bronze_full", "bronze", 720, -5), ("reveal_gold_full", "gold", 370, 0)]:
        c = AS.card_of(folder, 330).rotate(rot, expand=True, resample=Image.BICUBIC)
        img = story.place(img, c, x, 330 if tier == "gold" else 380, 1.0, glow_col=T[tier], glow=0.25)
    img = MT.dock(img, [True, True, True])
    return TT.sub(img, "Three horses. Each with something to prove.")

def s2():
    img = heath()
    img = lot(img, [(140 + 30 * i, 1250 - 52 * i) for i in range(10)], T["silver"], "LANTERN HILL", -1 + 2)
    img = lot(img, [(330 + 34 * i, 1290 - 56 * i) for i in range(12)], T["gold"], "PAPER KITE")
    img = lot(img, [(250 + 26 * i, 1330 - 44 * i) for i in range(8)], T["bronze"], "HEDGE SPARROW", -1)
    return TT.sub(img, "Every morning, out on the Heath…")

def card_scene(folder, tier, label, status, button, tap, sub, bloom=0.0):
    img = heath(0.5)
    c = AS.card_of(folder, 700)
    img = story.place(img, c, (W - 700) // 2, 230, 1.0, glow_col=T[tier], glow=0.4 + 0.3 * bloom)
    if bloom:
        lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).ellipse([W // 2 - 330, 200, W // 2 + 330, 1150], outline=(255, 210, 120), width=30)
        img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * 0.5 * bloom)))
        d = ImageDraw.Draw(img); f = font("sans6", 56)
        d.rounded_rectangle([W // 2 + 170, 260, W // 2 + 310, 340], 40, fill=GREEN); d.text((W // 2 + 196, 266), "+2", font=f, fill=(255, 255, 255))
    img = bar(img, label, status, button, tap)
    return TT.sub(img, sub)

def s3(): return card_scene("reveal_gold_full", "gold", "PAPER KITE · 2YO · rated 120", "Potential 126", "Develop to 3YO", True, "…nurture them…")
def s4(): return card_scene("reveal_gold3_full", "gold", "PAPER KITE · 3YO · rated 122", "Best 1m–1m1f", "Developed", False, "…bring out what's inside them…", bloom=0.8)

def s5():
    """Each one grows in its own time: three lines of light rising across the seasons, a star at each one's peak."""
    img = MT.map_at(160, 1.15, 0.494, 0.6, blur=8, dim=0.3); look.kicker_line(img, "REACHING THEIR POTENTIAL", 150)
    d = ImageDraw.Draw(img); X = [360, 640, 920]; Y0, Y1 = 1180, 380; lo, hi = 102, 124
    yv = lambda r: Y0 - (r - lo) / (hi - lo) * (Y0 - Y1)
    for k, x in enumerate(X):
        d.line([(x, Y1 - 30), (x, Y0 + 20)], fill=(90, 96, 80), width=2)
        look.kicker_line(img, ["2YO", "3YO", "4YO"][k], Y0 + 50, size=30) if False else None
        m = look.text_mask(img.size, (x, Y0 + 44), ["2YO", "3YO", "4YO"][k], font("sans6", 34), 0.12); img.paste(Image.new("RGB", img.size, look.KICK), (0, 0), m)
    for tier, pn, name, rs, peak in [("gold", 2, "PAPER KITE", [120, 122, 121], 1), ("silver", 4, "LANTERN HILL", [116, 119, 118], 1), ("bronze", 8, "HEDGE SPARROW", [104, 109, 115], 2)]:
        pts = [(X[k], yv(r)) for k, r in enumerate(rs)]
        fine = []
        for k in range(2):
            for j in range(20):
                u = j / 20; s = u * u * (3 - 2 * u); fine.append((pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * s))
        fine.append(pts[-1])
        lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).line(fine, fill=T[tier], width=16, joint="curve")
        img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(10)))
        ImageDraw.Draw(img).line(fine, fill=tuple(min(255, c + 30) for c in T[tier]), width=5, joint="curve")
        sx, sy = pts[peak]; img = A2.glow(img, int(sx), int(sy), 46, T[tier], 1.0); d = ImageDraw.Draw(img)
        star = [(sx + (24 if i % 2 == 0 else 10) * math.cos(-math.pi / 2 + i * math.pi / 5), sy + (24 if i % 2 == 0 else 10) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)]
        d.polygon(star, fill=(255, 250, 236))
        d.text((sx + 30, sy - 62), str(rs[peak]), font=font("sans6", 34), fill=T[tier])
    for k, (tier, pn, name) in enumerate([("gold", 2, "PAPER KITE"), ("silver", 4, "LANTERN HILL"), ("bronze", 8, "HEDGE SPARROW")]):
        x = 240 + k * 300; p = story.portrait(pn, 100); img = story.place(img, p, x - 50, 1290, 1.0, glow_col=T[tier], glow=0.3)
        m = look.text_mask(img.size, (x, 1450), name, font("sans6", 26), 0.12); img.paste(Image.new("RGB", img.size, T[tier]), (0, 0), m)
    d = ImageDraw.Draw(img); t = "Paper Kite peaks at three. Hedge Sparrow, the late bloomer, at four."
    d.text(((W - d.textlength(t, font=font("italic", 30))) / 2, 1510), t, font=font("italic", 30), fill=look.KICK)
    return TT.sub(img, "…until each one reaches its potential.")

if __name__ == "__main__":
    P = [("1 The yard", s1()), ("2 First light on the Heath", s2()), ("3 Develop · tap", s3()), ("4 He grows", s4()), ("5 Each in its own time", s5()), ("6 Your string", AS.b4())]
    for i, (_, im) in enumerate(P): im.save(M + f"shots/stab_{i+1}.jpg", quality=90)
    sheet = Image.new("RGB", (3 * 430 + 10, 2 * 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + (i % 3) * 430; y = (i // 3) * 800; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, y + 50)); d.text((x, y + 12), lab, font=font("sans6", 24), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_stables.jpg", quality=90)
