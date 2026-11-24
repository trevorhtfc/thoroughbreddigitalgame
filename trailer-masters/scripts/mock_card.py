# Mock-up: after the pick, the foal's card spins out glowing, pared back to the essentials, with a tag.
import math
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from kit import *
import look, story, mock_stud as MS
M = "/home/claude/mkt/"
GOLDC = (226, 186, 96)

def horse_card(w=600):
    """The foal's card, pared back: gold rim, the portrait on deep green, the rating, the name, its parents."""
    h = int(w * 1.45); im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], 34, fill=(14, 30, 24, 255), outline=GOLDC + (255,), width=8)
    d.rounded_rectangle([18, 18, w - 19, h - 19], 24, outline=(150, 118, 52, 255), width=2)
    p = story.portrait(2, int(w * 0.92)); p = p.crop((0, 0, p.width, int(h * 0.6)))
    im.alpha_composite(p, ((w - p.width) // 2 + 10, int(h * 0.1)))
    tracked(d, (w // 2, int(h * 0.04)), "120", font("serif", int(w * 0.2)), GOLDC + (255,), 0.0, "c")
    tracked(d, (w // 2, int(h * 0.71)), "PAPER KITE", font("sans6", int(w * 0.09)), look.CREAM + (255,), 0.12, "c")
    tracked(d, (w // 2, int(h * 0.8)), "by Fern Tower · out of Clover Tide", font("italic", int(w * 0.055)), look.KICK + (255,), 0.0, "c")
    # the tag
    tw_ = int(w * 0.72); tx, ty = (w - tw_) // 2, int(h * 0.88)
    d.rounded_rectangle([tx, ty, tx + tw_, ty + int(w * 0.1)], 12, fill=GOLDC + (255,))
    tracked(d, (w // 2, ty + int(w * 0.018)), "FUTURE SUPERSTAR", font("sans6", int(w * 0.055)), (30, 24, 10, 255), 0.18, "c")
    return im

def rays(size, cx, cy, a):
    lay = Image.new("L", size, 0); d = ImageDraw.Draw(lay)
    for k in range(18):
        ang = k / 18 * 6.283 + 0.2
        d.polygon([(cx, cy), (cx + 1400 * math.cos(ang - 0.05), cy + 1400 * math.sin(ang - 0.05)), (cx + 1400 * math.cos(ang + 0.05), cy + 1400 * math.sin(ang + 0.05))], fill=int(90 * a))
    return lay.filter(ImageFilter.GaussianBlur(30))

def frame(spin, a_glow, tag=True):
    img = MS.bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    img = ImageChops.add(img, Image.merge("RGB", [rays(img.size, W // 2, 900, a_glow).point(lambda v: int(v * k)) for k in (1.0, 0.75, 0.35)]))
    c = horse_card(600)
    sx = abs(math.cos(spin)); cw = max(8, int(c.width * sx))
    cc = c.resize((cw, c.height), Image.LANCZOS)
    if math.cos(spin) < 0:            # the back of the card while it turns
        back = Image.new("RGBA", cc.size, (0, 0, 0, 0)); ImageDraw.Draw(back).rounded_rectangle([0, 0, cw - 1, cc.height - 1], 30, fill=(30, 60, 46, 255), outline=GOLDC + (255,), width=8)
        cc = back
    x, y = W // 2 - cw // 2, 900 - cc.height // 2
    img = story.place(img, cc, x, y, 1.0, glow_col=(230, 170, 70), glow=a_glow)
    return img

if __name__ == "__main__":
    P = [("5  The pick (as before)", Image.open(M + "shots/mock_stud_3.jpg").convert("RGB")), ("6  The card spins out", frame(2.2, 1.0)), ("7  …and lands", frame(0.0, 0.7))]
    sheet = Image.new("RGB", (3 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + i * 430; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 26), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_card.jpg", quality=90)
