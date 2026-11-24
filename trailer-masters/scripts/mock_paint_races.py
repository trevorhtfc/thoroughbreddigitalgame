# Stills: the great races introduced through the Jockey Club's paintings, each with the game's race card beneath it,
# in order of history (the year each was first run), over the Newmarket board; the last frame waits empty.
import math
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
from kit import *
import look, story, mock_draw as MD, mock_tatts as TT, mock_auc2 as A2, v17, v20
M = "/home/claude/mkt/"; P = M + "paint/"
RACES = [  # painting, the race card, the year it was first run
    ("p3", ("Group 1", "Middle", "The Derby", "3YO", "Open", "£500,000"), "EPSOM DOWNS", 1780),
    ("p2", ("Group 1", "Staying", "Gold Cup", "4YO+", "Open", "£300,000"), "ROYAL ASCOT", 1807),
    ("p5", ("Group 1", "Mile", "2000 Guineas Stakes", "3YO", "Open", "£300,000"), "THE ROWLEY MILE", 1809),
    ("p4", ("Handicap", "Mile", "Royal Hunt Cup", "3YO+", "Open", "£60,000"), "ROYAL ASCOT", 1843),
    ("p1", ("Group 1", "Sprint", "July Cup", "3YO+", "Open", "£300,000"), "THE JULY COURSE", 1876),
    ("p6", ("Group 1", "Middle", "Juddmonte International", "3YO+", "Open", "£300,000"), "YORK", 1972),
]
def bg():
    return v17.cache("prbg", lambda: ImageEnhance.Brightness(v17.jc_still().filter(ImageFilter.GaussianBlur(10))).enhance(0.45))
def gilt(pic, b=34):
    """A gilt frame in the board's soft painted manner: warm gold bands, a dark inner lip, a gentle sheen."""
    w, h = pic.size; f = Image.new("RGB", (w + 2 * b, h + 2 * b)); d = ImageDraw.Draw(f)
    for i in range(b):
        t = i / b; c = 0.55 + 0.45 * (0.5 + 0.5 * math.cos(t * math.pi * 2.6))
        d.rounded_rectangle([i, i, f.width - 1 - i, f.height - 1 - i], max(2, 10 - i // 4), outline=(int(178 * c + 40), int(138 * c + 26), int(64 * c + 10)))
    d.rectangle([b - 4, b - 4, f.width - b + 3, f.height - b + 3], outline=(60, 42, 18), width=4)
    f.paste(pic, (b, b)); return f
_PC = {}
def painting(key, w):
    k = (key, w)
    if k not in _PC:
        im = Image.open(P + key + ".png").convert("RGB"); h = int(w * im.height / im.width)
        _PC[k] = gilt(im.resize((w, h), Image.LANCZOS))
    return _PC[k]
def pair(img, i, x_off=0, a=1.0, empty=False):
    """One painting and its race card, centred at x_off from the middle."""
    if empty:
        pic = Image.new("RGB", (760, 570), (34, 52, 42)); fr = gilt(pic)
        fr = A2.glow(fr, fr.width // 2, fr.height // 2, 220, (120, 96, 50), 0.6)
    else:
        key, card, course, year = RACES[i]; fr = painting(key, 760 if key != "p6" else 470)
    x = W // 2 - fr.width // 2 + x_off; y = 330 + (620 - fr.height) // 2 if fr.height < 640 else 300
    img = TT.shadowed(img, fr.convert("RGBA"), x, y, op=int(200 * a))
    if a < 1: pass
    cy = 300 + 690
    if empty:
        look.kicker_line(img, "YOUR CHAPTER", cy + 10, size=34)
        m = look.text_mask(img.size, (W // 2 + x_off, cy + 70), "The next great champion", font("serif", 64), 0); look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.CREAM), 1.0)
        return img
    key, card, course, year = RACES[i]
    look.kicker_line(img, f"{course}  ·  FIRST RUN {year}", cy, size=28) if x_off == 0 else None
    c = v20.race_card(420, *card)
    return story.place(img, c, W // 2 - c.width // 2 + x_off, cy + 60, a)
def header(img): return MD.header(img, 1.0)
def s1():
    img = header(bg()); img = pair(img, 0)
    return TT.sub(img, "A place where centuries of tradition have shaped the sport of kings.")
def s2():
    img = header(bg()); img = pair(img, 1, -560, 0.6); img = pair(img, 2, 300, 0.9)
    return TT.sub(img, "Where legends have been made…")
def s3():
    img = header(bg()); img = pair(img, 4)
    return TT.sub(img, "Where legends have been made…")
def s4():
    img = header(bg()); img = pair(img, 5)
    return TT.sub(img, "Where legends have been made…")
def s5():
    img = header(bg()); img = pair(img, 0, empty=True)
    return TT.sub(img, "And the pursuit of the next great champion has never ceased.")
if __name__ == "__main__":
    S = [("1 The Derby, 1780", s1()), ("2 Sliding on through history", s2()), ("3 The July Cup, 1876", s3()), ("4 Juddmonte International, 1972", s4()), ("5 The frame still empty", s5())]
    for i, (_, im) in enumerate(S): im.save(M + f"shots/paintraces_{i+1}.jpg", quality=90)
    sh = Image.new("RGB", (5 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sh)
    for i, (lab, im) in enumerate(S):
        x = 10 + i * 430; sh.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 24), fill=(40, 40, 36))
    sh.save(M + "shots/mock_paint_races.jpg", quality=90)
