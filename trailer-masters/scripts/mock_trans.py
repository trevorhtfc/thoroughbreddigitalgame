# Mock-up of transition ideas: the card docking into a stable strip, and a guiding light that travels the map between
# places, runs round the next place, unfolds into its name and folds back into the light.
import glob, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, hub, story, mock_reveal as MR
M = "/home/claude/mkt/"
FS = sorted(glob.glob(M + "frames/reveal_gold_full/*.png"))

def map_at(frame, z=1.15, cx=0.5, cy=0.6, blur=0, dim=0.75):
    im = hub.hub_frame(frame, z, cx, cy)
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur))
    return ImageEnhance.Brightness(im).enhance(dim)

def glowline(img, pts, w=4, a=1.0):
    lay = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(lay); d.line(pts, fill=(255, 196, 110), width=w * 6, joint="curve")
    img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(16)).point(lambda v: int(v * a)))
    ImageDraw.Draw(img).line(pts, fill=(255, 246, 222), width=w, joint="curve"); return img

def spark(img, x, y, r=26):
    hl = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(hl).ellipse([x - r, y - r, x + r, y + r], fill=(255, 230, 170))
    img = ImageChops.add(img, hl.filter(ImageFilter.GaussianBlur(14)))
    ImageDraw.Draw(img).ellipse([x - 7, y - 7, x + 7, y + 7], fill=(255, 252, 240)); return img

def dock(img, filled, y=1390):
    """The stable strip along the bottom: three small stalls that the cards drop into."""
    d = ImageDraw.Draw(img); d.rounded_rectangle([110, y, W - 110, y + 230], 24, fill=(14, 26, 21), outline=(201, 154, 60), width=3)
    look.kicker_line(img, "YOUR STABLE", y + 22, size=24)
    for i, (tier, pn) in enumerate([("gold", 2), ("silver", 4), ("bronze", 8)]):
        x = 180 + i * 250; rim = story.TIER[tier]
        if i < len(filled) and filled[i]:
            p = story.portrait(pn, 88)          # the whole head, never cropped
            d.rounded_rectangle([x, y + 66, x + 190, y + 210], 14, fill=(20, 40, 32), outline=rim, width=4); img.paste(p.convert("RGB"), (x + 51, y + 74), p.split()[3])
        else:
            for k in range(0, 190, 18): d.line([(x + k, y + 66), (x + k + 9, y + 66)], fill=rim, width=2); d.line([(x + k, y + 210), (x + k + 9, y + 210)], fill=rim, width=2)
            for k in range(0, 144, 18): d.line([(x, y + 66 + k), (x, y + 75 + k)], fill=rim, width=2); d.line([(x + 190, y + 66 + k), (x + 190, y + 75 + k)], fill=rim, width=2)
    return img

def card_shrinking(img, u):
    c = Image.open(FS[-1]).convert("RGBA"); c = c.crop(c.split()[3].getbbox())
    w = int(860 * (1 - 0.8 * u)); c = c.resize((w, int(c.height * w / c.width)), Image.LANCZOS)
    x = int(W / 2 - w / 2 + (180 + 95 - W / 2) * u); y = int(250 + (1600 - 250) * u)
    img.paste(c.convert("RGB"), (x, y), c.split()[3].point(lambda v: int(v * (1 - 0.3 * u)))); return img

def light_name(img, name, x, y, u):
    """The light unfolding into the place's name: letters revealed left to right, glowing."""
    m = look.text_mask(img.size, (x, y), name, font("sans6", 70), 0.18)
    bb = m.getbbox(); cut = int(bb[0] + (bb[2] - bb[0]) * u)
    m2 = m.copy(); ImageDraw.Draw(m2).rectangle([cut, 0, W, H], fill=0)
    glow = m2.filter(ImageFilter.GaussianBlur(10))
    img = ImageChops.add(img, Image.merge("RGB", [glow.point(lambda v: int(v * k)) for k in (1.0, 0.75, 0.35)]))
    img.paste(Image.new("RGB", img.size, (255, 248, 230)), (0, 0), m2)
    if u < 1: img = spark(img, cut, y + 36)
    return img

def f1():
    img = map_at(5, 1.0, 0.58, 0.46, blur=3, dim=0.5); img = dock(img, [False, False, False])
    return card_shrinking(img, 0.45)

def f2():
    img = map_at(40, 1.12, 0.55, 0.55, blur=6, dim=0.6)     # the map gliding from the stud towards Tattersalls
    img = dock(img, [True, False, False])
    img = glowline(img, [(820, 560), (760, 640), (700, 700), (640, 780), (600, 860)], w=3, a=0.8)
    return spark(img, 600, 860)

def f3():
    img = map_at(80, 1.15, 0.494, 0.62, dim=0.7); img = dock(img, [True, False, False])
    # the light running round Tattersalls' outline (sketched as an ellipse here)
    pts = [(540 + 230 * math.cos(a / 30 * 6.283), 760 + 130 * math.sin(a / 30 * 6.283)) for a in range(0, 22)]
    return spark(glowline(img, pts, w=3), *pts[-1])

def f4():
    img = map_at(80, 1.15, 0.494, 0.62, dim=0.55); img = dock(img, [True, False, False])
    return light_name(img, "TATTERSALLS", W // 2, 720, 0.7)

def f5():
    img = map_at(80, 1.15, 0.494, 0.62, dim=0.55); img = dock(img, [True, False, False])
    return light_name(img, "TATTERSALLS", W // 2, 720, 1.0)

if __name__ == "__main__":
    P = [("A  Card drops into your stable", f1()), ("B  Map glides, the light travels", f2()), ("C  Light runs round the place", f3()),
         ("D  …unfolds into its name", f4()), ("E  Name held, then back to light", f5())]
    sheet = Image.new("RGB", (5 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + i * 430; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 24), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_trans.jpg", quality=90)
