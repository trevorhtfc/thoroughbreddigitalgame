# Storyboard mock-up for the owner: from the map into the race draw at the Jockey Club, the season's race cards on a
# carousel over darkened course photographs, then on to the stud.
import glob
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from kit import *
import look, hub, story
M = "/home/claude/mkt/"

BAND = {"Group 1": ((150, 112, 40), (226, 190, 110)), "Group 2": ((150, 156, 162), (214, 218, 222)), "Listed": ((52, 98, 74), (70, 120, 92)), "Handicap": ((70, 80, 88), (96, 106, 114))}
CREAM_C = (250, 246, 236)

def race_card(w, grade, dist, name, ages, prize, band_mile=1):
    """The app's race card (as on the Jockey Club draw), drawn large: a coloured band, the name, the trip, age, prize."""
    h = int(w * 0.72); im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    s = w / 300
    d.rounded_rectangle([0, 0, w - 1, h - 1], int(10 * s), fill=CREAM_C + (255,), outline=BAND[grade][0] + (255,), width=max(2, int(2.5 * s)))
    bh = int(34 * s); a, b = BAND[grade]
    band = Image.new("RGB", (w, bh)); bd = ImageDraw.Draw(band)
    for x in range(w): bd.line([(x, 0), (x, bh)], fill=tuple(int(a[k] + (b[k] - a[k]) * (0.5 + 0.5 * __import__("math").sin(x / w * 3.14))) for k in range(3)))
    m = Image.new("L", (w, bh), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, bh + 20], int(10 * s), fill=255)
    im.paste(band, (0, 0), m)
    dark = grade in ("Group 1", "Group 2")
    tc = (40, 32, 16) if dark else (245, 242, 232)
    tracked(d, (int(12 * s), int(8 * s)), grade.upper(), font("sans6", int(15 * s)), tc + (255,), 0.12, "l")
    tracked(d, (w - int(12 * s), int(8 * s)), dist, font("sans6", int(15 * s)), tc + (255,), 0.0, "r")
    fn = font("serif", int(24 * s)); lines = wrap(d, name, fn, w - int(24 * s))
    for k, ln in enumerate(lines[:2]): tracked(d, (int(12 * s), int((46 + k * 26) * s)), ln, fn, (36, 40, 34, 255), 0.0, "l")
    y = int(108 * s); seg = (w - int(24 * s)) / 4
    for i, lab in enumerate(["Spr", "Mile", "Mid", "Stay"]):
        x0 = int(12 * s + i * seg)
        for j in range(3):
            on = (i == band_mile and j > 0) or (i == band_mile + 1 and j == 0) if band_mile < 3 else (i == 3)
            d.rounded_rectangle([x0 + j * seg / 3 + 2, y, x0 + (j + 1) * seg / 3 - 2, y + int(6 * s)], 3, fill=((60, 110, 80) if on else (214, 224, 214)) + (255,))
        tracked(d, (int(x0 + seg / 2), y + int(12 * s)), lab, font("read", int(11 * s)), ((60, 110, 80) if i == band_mile else (160, 160, 150)) + (255,), 0, "c")
    tracked(d, (int(12 * s), h - int(30 * s)), ages, font("sans6", int(15 * s)), (60, 60, 54, 255), 0.0, "l")
    tracked(d, (w - int(12 * s), h - int(30 * s)), prize, font("sans6", int(16 * s)), (36, 40, 34, 255), 0.0, "r")
    return im

RACES = [("rowley", "The Rowley Mile", "Group 1", "1m", "2000 Guineas Stakes", "3YO", "£300,000", 1),
         ("july", "The July Course", "Group 1", "6f", "July Cup", "3YO+", "£300,000", 0),
         ("york", "York", "Group 1", "1m2f", "Juddmonte International", "3YO+", "£300,000", 2),
         ("ascot", "Royal Ascot", "Group 1", "1m2f", "Prince of Wales's Stakes", "4YO+", "£300,000", 2)]

CX = {"rowley": 0.62, "july": 0.72, "york": 0.42, "ascot": 0.55}
def course_bg(name, dim=0.55):
    f = sorted(glob.glob(M + f"frames/course_{name}/*.jpg"))[10]
    im = Image.open(f).convert("RGB"); big = im.resize((int(im.width * H / im.height), H), Image.LANCZOS)
    x = int((big.width - W) * CX.get(name, 0.5))
    img = ImageEnhance.Brightness(big.crop((x, 0, x + W, H)).filter(ImageFilter.GaussianBlur(1.5))).enhance(dim)
    g = Image.new("L", (1, H))
    for y in range(H): g.putpixel((0, y), int(255 * (0.55 if y < 330 or y > 1550 else 0.15)))
    img.paste(Image.new("RGB", img.size, (8, 14, 11)), (0, 0), g.resize((W, H)).filter(ImageFilter.GaussianBlur(80)))
    return img

def header(img, a=1.0):
    look.kicker_line(img, "THE JOCKEY CLUB", 150, alpha=a)
    m = look.text_mask(img.size, (W // 2, 205), "The great races", font("serif", 88), 0); look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.CREAM), a)
    return img

def carousel(img, centre, offset=0.0):
    """Cards in a row; the centre one big and bright, its neighbours smaller and dimmer either side."""
    for i, r in enumerate(RACES):
        k = i - centre - offset
        if abs(k) > 1.6: continue
        sc = 1.0 - 0.28 * min(1, abs(k)); w = int(720 * sc)
        c = race_card(w, r[2], r[3], r[4], r[5], r[6], r[7])
        x = int(W / 2 + k * 640 - w / 2); y = int(640 + (1 - sc) * 160)
        if abs(k) > 0.3:
            c = Image.merge("RGBA", [*ImageEnhance.Brightness(c.convert("RGB")).enhance(0.55).split(), c.split()[3]])
        sh = shadow_layer(img.size, (x, y, x + c.width, y + c.height), 14, blur=30, opacity=160); img.paste(Image.new("RGB", img.size, (0, 0, 0)), (0, 0), sh)
        img.paste(c.convert("RGB"), (x, y), c.split()[3])
        if abs(k) < 0.3:
            m = look.text_mask(img.size, (W // 2, y + c.height + 50), r[1], font("italic", 66), 0); look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.KICK))
    return img

def sub(img, text):
    d = ImageDraw.Draw(img); lines = wrap(d, text, font("read", 50), W - 180)
    for k, ln in enumerate(lines): look.lede(img, ln, 1700 - (len(lines) - 1) * 34 + k * 66, size=50)
    return img

def f1():
    """The map pushed back behind the app: the draw begins."""
    m = hub.hub_frame(160, 1.0)
    sm = m.resize((int(W * 0.86), int(H * 0.86)), Image.LANCZOS)
    bg = ImageEnhance.Brightness(m.filter(ImageFilter.GaussianBlur(18))).enhance(0.35)
    bg.paste(ImageEnhance.Brightness(sm.filter(ImageFilter.GaussianBlur(3))).enhance(0.55), ((W - sm.width) // 2, (H - sm.height) // 2))
    img = header(bg)
    c = race_card(520, *RACES[0][2:]);  img.paste(c.convert("RGB"), (W - 380, 700), c.split()[3])
    return sub(img, "For generations, the great races have been planned here.")

def f_course(i, text):
    img = course_bg(RACES[i][0]); img = header(img)
    return sub(carousel(img, i), text)

def f5():
    img = Image.blend(course_bg("ascot", 0.3), story.backdrop(0, 5, 0.58, 0.46), 0.5)
    img = header(img, 0.4)
    look.kicker_line(img, "THE NATIONAL STUD", 760)
    return sub(img, "Now it's time to write your chapter.")

if __name__ == "__main__":
    P = [("1  Map pushed back, the draw", f1()), ("2  Rowley Mile", f_course(0, "Each one has crowned its champions…")),
         ("3  York", f_course(2, "…and each one is waiting for the next.")), ("4  Royal Ascot", f_course(3, "…and each one is waiting for the next.")),
         ("5  Then: the stud", f5())]
    sheet = Image.new("RGB", (5 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + i * 430; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 26), fill=(40, 40, 36))
        im.save(M + f"shots/mock_draw_{i}.jpg", quality=90)
    sheet.save(M + "shots/mock_draw.jpg", quality=90)
