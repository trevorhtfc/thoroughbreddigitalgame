# Storyboard stills: Tattersalls. The light writes the name; the sale's books (the catalogues) introduced as books;
# pages riffling through the lots and stopping at ours; the ring and the bidding; sold; the game's silver reveal; the
# card into the stable strip.
import glob, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, story, mock_trans as MT, mock_reveal as MR
M = "/home/claude/mkt/"
PAPER_C = (246, 240, 226); INK_C = (44, 40, 34); GREEN_CLOTH = (30, 58, 46); GILT = (214, 178, 98)
RING = Image.open("/tmp/site/img/tatts.webp").convert("RGB")

def tatts_bg(dim=0.42):
    return story.backdrop(0, 75, 0.494, 0.638).point(lambda v: int(v * dim / 0.42))

def ring_bg(dim=0.4, z=1.0):
    s = RING.resize((H, H), Image.LANCZOS); x = (H - W) // 2
    im = s.crop((x, 0, x + W, H)).filter(ImageFilter.GaussianBlur(3))
    return ImageEnhance.Brightness(im).enhance(dim)

def sub(img, text, a=1.0):
    d = ImageDraw.Draw(img); lines = wrap(d, text, font("read", 50), W - 180)
    for k, ln in enumerate(lines): look.lede(img, ln, 1700 - (len(lines) - 1) * 34 + k * 66, alpha=a, size=50)
    return img

def cover(w, h, book, note, z=0):
    """A sale catalogue: green cloth, gilt lettering, a ruled border."""
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], 10, fill=GREEN_CLOTH + (255,))
    d.rectangle([0, 0, int(w * 0.06), h], fill=(22, 44, 35, 255))                        # the spine edge
    d.rectangle([int(w * 0.12), int(h * 0.05), w - int(w * 0.06), h - int(h * 0.05)], outline=GILT + (255,), width=3)
    d.rectangle([int(w * 0.14), int(h * 0.065), w - int(w * 0.08), h - int(h * 0.065)], outline=GILT + (200,), width=1)
    cx = int(w * 0.53)
    tracked(d, (cx, int(h * 0.2)), "TATTERSALLS", font("serif", int(w * 0.105)), GILT + (255,), 0.06, "c")
    d.line([(cx - w * 0.25, h * 0.33), (cx + w * 0.25, h * 0.33)], fill=GILT + (255,), width=2)
    tracked(d, (cx, int(h * 0.38)), "NEWMARKET", font("sans6", int(w * 0.05)), GILT + (255,), 0.3, "c")
    tracked(d, (cx, int(h * 0.55)), book, font("serif", int(w * 0.14)), GILT + (255,), 0.0, "c")
    tracked(d, (cx, int(h * 0.71)), note, font("italic", int(w * 0.065)), GILT + (230,), 0.0, "c")
    return im

def shadowed(img, sprite, x, y, blur=28, op=170, off=(0, 18)):
    sh = shadow_layer(img.size, (x, y, x + sprite.width, y + sprite.height), 10, blur=blur, opacity=op, offset=off)
    img.paste(Image.new("RGB", img.size, (0, 0, 0)), (0, 0), sh)
    img.paste(sprite.convert("RGB"), (x, y), sprite.split()[3]); return img

def page(w, h, lot, sex, sire, dam, sire2, dam2, mark=False):
    """A catalogue page: the lot number, the horse, its pedigree in brackets."""
    im = Image.new("RGBA", (w, h), PAPER_C + (255,)); d = ImageDraw.Draw(im)
    for y in range(0, h, 4): d.line([(0, y), (w, y)], fill=(242, 235, 220, 255))
    tracked(d, (w // 2, int(h * 0.06)), f"LOT {lot}", font("serif", int(w * 0.13)), INK_C + (255,), 0.04, "c")
    tracked(d, (w // 2, int(h * 0.19)), sex, font("sans6", int(w * 0.05)), (120, 96, 52, 255), 0.24, "c")
    d.line([(w * 0.12, h * 0.26), (w * 0.88, h * 0.26)], fill=(180, 160, 120, 255), width=2)
    x0, x1 = int(w * 0.1), int(w * 0.5); ys, yd = int(h * 0.36), int(h * 0.56)
    fs = font("serif6", int(w * 0.062)); fs2 = font("read", int(w * 0.042))
    tracked(d, (x0, ys), sire, fs, INK_C + (255,), 0.0, "l"); tracked(d, (x0, yd), dam, fs, INK_C + (255,), 0.0, "l")
    for y, (a, b) in ((ys, sire2), (yd, dam2)):
        d.line([(x1, y + 18), (x1 + 18, y + 18)], fill=INK_C + (255,), width=2)
        d.line([(x1 + 18, y - 22), (x1 + 18, y + 58)], fill=INK_C + (255,), width=2)
        tracked(d, (x1 + 30, y - 34), a, fs2, (80, 76, 66, 255), 0.0, "l"); tracked(d, (x1 + 30, y + 40), b, fs2, (80, 76, 66, 255), 0.0, "l")
    for k in range(5):
        y = int(h * (0.72 + k * 0.045)); d.line([(w * 0.1, y), (w * (0.9 - (k % 2) * 0.2), y)], fill=(200, 190, 170, 255), width=3)
    if mark:     # a pencil ring round the lot number, as a buyer marks the book
        d.ellipse([w * 0.24, h * 0.03, w * 0.76, h * 0.19], outline=(176, 40, 32, 255), width=5)
    return im

def open_book(img, left, right, y=380, flip=None):
    """Two pages side by side with a gutter; `flip` (0..1) is a page turning from right to left over them."""
    pw, ph = left.width, left.height; x0 = W // 2 - pw
    base = Image.new("RGBA", (pw * 2 + 40, ph + 40), (0, 0, 0, 0)); bd = ImageDraw.Draw(base)
    bd.rounded_rectangle([0, 0, base.width - 1, base.height - 1], 14, fill=GREEN_CLOTH + (255,))
    base.alpha_composite(left, (20, 20)); base.alpha_composite(right, (20 + pw, 20))
    g = Image.new("L", (80, ph), 0)
    for x in range(80): ImageDraw.Draw(g).line([(x, 0), (x, ph)], fill=int(120 * (1 - abs(x - 40) / 40) ** 2))
    base.paste(Image.new("RGBA", (80, ph), (60, 40, 20, 255)), (20 + pw - 40, 20), g)
    if flip is not None:
        fw = int(pw * abs(math.cos(flip * math.pi)))
        side = right if flip < 0.5 else left
        f = side.resize((max(4, fw), ph)); fx = 20 + pw if flip < 0.5 else 20 + pw - fw
        sh = Image.new("RGBA", f.size, (0, 0, 0, int(90 * math.sin(flip * math.pi)))); f.alpha_composite(sh)
        base.alpha_composite(f, (fx, 20))
    return shadowed(img, base, x0 - 20, y)

LOTS = [(14, "BAY FILLY", "Moss Pilot", "Hazel Lady", ("Plume Rider", "Thistle Story"), ("Candle Rider", "Moss Rose")),
        (7, "CHESTNUT COLT", "Juniper Vale", "Holly Brook", ("Meadow Drum", "Birch Rose"), ("Bell Spire", "Dawn Wind")),
        (1, "GREY COLT", "Barley Comet", "Fern Spark", ("Orchard Gate", "Silver Hollow"), ("Clover Crown", "Briar Rose"))]

def t1():
    img = MT.map_at(80, 1.15, 0.494, 0.62, dim=0.55); img = MT.dock(img, [True, False, False])
    img = MT.light_name(img, "TATTERSALLS", W // 2, 720, 1.0)
    return sub(img, "For centuries, champions have changed hands at Tattersalls.")

def t2():
    img = tatts_bg(0.45)
    for i, (b, n, dx, rot) in enumerate([("Book 3", "Cheap and cheerful", 190, -9), ("Book 2", "The solid middle", -170, 7), ("Book 1", "Top pedigrees", 0, -2)]):
        c = cover(520, 700, b, n).rotate(rot, resample=Image.BICUBIC, expand=True)
        img = shadowed(img, c, W // 2 - c.width // 2 + dx, 470 - (2 - i) * 40)
    look.kicker_line(img, "TATTERSALLS · THE SALES", 150)
    return sub(img, "Every horse in the sale has its page in the book…")

def t3():
    img = tatts_bg(0.4); look.kicker_line(img, "BOOK 1 · TOP PEDIGREES", 150)
    l = page(470, 660, *LOTS[0]); r = page(470, 660, *LOTS[1])
    img = open_book(img, l, r, flip=0.3)
    st = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(st)
    for k in range(6): d.line([(620 + k * 40, 380), (560 + k * 50, 1060)], fill=(255, 230, 190), width=2)
    img = ImageChops.add(img, st.filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v * 0.35)))
    return sub(img, "…its pedigree, its promise…")

def t4():
    img = tatts_bg(0.4); look.kicker_line(img, "BOOK 1 · TOP PEDIGREES", 150)
    l = page(470, 660, *LOTS[1]); r = page(470, 660, *LOTS[2], mark=True)
    img = open_book(img, l, r)
    p = story.portrait(4, 240); img = story.place(img, p, W // 2 + 150, 1070, 1.0, glow_col=(205, 210, 216), glow=0.6)
    return sub(img, "Find the one the others have missed…")

def t5():
    img = ring_bg(0.55)
    look.kicker_line(img, "LOT 1 · IN THE RING", 150)
    m = look.text_mask(img.size, (W // 2, 760), "£190,000", font("serif", 170), 0); look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.CREAM), 1.0, blur=18, sh=230)
    look.kicker_line(img, "YOU HOLD THE BID", 980, size=36)
    return sub(img, "…then hold your nerve.")

def t6():
    img = ring_bg(0.45)
    m = look.text_mask(img.size, (W // 2, 640), "SOLD", font("serif", 260), 0.06)
    glow = m.filter(ImageFilter.GaussianBlur(16)); img = ImageChops.add(img, Image.merge("RGB", [glow.point(lambda v: int(v * k)) for k in (0.9, 0.7, 0.3)]))
    img.paste(Image.new("RGB", img.size, (255, 246, 226)), (0, 0), m)
    look.kicker_line(img, "KNOCKED DOWN TO YOU · £225,000", 980, size=34)
    return img

def t7():
    fs = sorted(glob.glob(M + "frames/reveal_silver_full/*.png"))
    img = tatts_bg(0.45); look.kicker_line(img, "TATTERSALLS", 150)
    if fs:
        c = Image.open(fs[-1]).convert("RGBA"); c = c.crop(c.split()[3].getbbox()); c = c.resize((860, int(c.height * 860 / c.width)), Image.LANCZOS)
        img.paste(c.convert("RGB"), ((W - 860) // 2, 250), c.split()[3])
        y = 250 + c.height + 40
        look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), "LANTERN HILL", font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), 1.0, blur=10, sh=200)
        look.kicker_line(img, "SILVER · 2YO COLT", y + 96, size=32)
    return img

def t8():
    img = MT.map_at(80, 1.15, 0.494, 0.62, blur=3, dim=0.5); img = MT.dock(img, [True, True, False])
    return sub(img, "A star, bought in the historic sale ring.")

if __name__ == "__main__":
    P = [("1 The light writes the name", t1()), ("2 The books", t2()), ("3 Through the lots", t3()), ("4 Our lot", t4()),
         ("5 The ring, the bidding", t5()), ("6 Sold", t6()), ("7 The game's reveal", t7()), ("8 Into your stable", t8())]
    sheet = Image.new("RGB", (4 * 430 + 10, 2 * 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + (i % 4) * 430; y = (i // 4) * 800; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, y + 50)); d.text((x, y + 12), lab, font=font("sans6", 24), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_tatts.jpg", quality=90)
