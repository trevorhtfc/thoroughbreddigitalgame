# Simpler auction: the sale ring itself comes alive full-screen (spotlight on our lot, bids lighting up around the
# stands, the price on the board), with one small bidding bar instead of the game's full screen.
import math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, mock_tatts as TT, mock_auc_stab as AS, mock_trans as MT
M = "/home/claude/mkt/"
SC = 1920 / 1024; OX = int((1920 - W) / 2)
BASE = TT.RING.resize((1920, 1920), Image.LANCZOS).crop((OX, 0, OX + W, H))
BOARD = (int(390 * SC) - OX, int(45 * SC), int(615 * SC) - OX, int(166 * SC))
LOTXY = (int(506 * SC) - OX, int(586 * SC))
def _grey_lot():
    """Our lot is the grey colt: turn the spotlit horse grey (a soft mask of the horse's brown pixels only)."""
    x0, y0 = LOTXY; box = (x0 - 100, y0 - 90, x0 + 100, y0 + 70); reg = BASE.crop(box)
    mk = Image.new("L", reg.size, 0); pm = mk.load(); pr = reg.load()
    for x in range(reg.width):
        for y in range(reg.height):
            r, g, b = pr[x, y]
            if r > 40 and g < 0.66 * r and b < 0.55 * r: pm[x, y] = 255
    mk = mk.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))
    lum = reg.convert("L")
    grey = Image.merge("RGB", [lum.point(lambda v: min(255, int(v * 1.5 + 70 + k))) for k in (0, 3, 9)])
    BASE.paste(Image.composite(grey, reg, mk), box[:2])
GOLDC = (240, 200, 110); GREEN = (44, 110, 76)

def glow(img, x, y, r, col, a=1.0, blur=None):
    lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).ellipse([x - r, y - r, x + r, y + r], fill=col)
    return ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(blur or r * 0.6)).point(lambda v: int(v * a)))

def ring(dim=0.62, spot=1.0):
    """The ring, warmer and darker round the edges, a spotlight on our lot."""
    im = ImageEnhance.Brightness(BASE).enhance(dim)
    vig = Image.new("L", im.size, 0); ImageDraw.Draw(vig).ellipse([-300, 200, W + 300, H - 100], fill=255)
    im = Image.composite(im, ImageEnhance.Brightness(im).enhance(0.45), vig.filter(ImageFilter.GaussianBlur(220)))
    im = glow(im, *LOTXY, 170, (120, 96, 50), spot)
    ImageDraw.Draw(im).ellipse([LOTXY[0] - 95, LOTXY[1] - 40, LOTXY[0] + 95, LOTXY[1] + 50], outline=(255, 236, 190), width=3)
    fade = Image.linear_gradient("L").resize((W, 420)); m = Image.new("L", im.size, 0); m.paste(fade, (0, H - 420))
    im = Image.composite(Image.new("RGB", im.size, (8, 14, 11)), im, m.point(lambda v: int(v * 0.85)))
    return im

def board(img, top, big, col=GOLDC):
    x0, y0, x1, y1 = BOARD; d = ImageDraw.Draw(img)
    img = glow(img, (x0 + x1) // 2, (y0 + y1) // 2, 230, (60, 48, 20), 0.9)
    d = ImageDraw.Draw(img); d.rounded_rectangle([x0 - 20, y0, x1 + 20, y1], 14, fill=(12, 22, 18), outline=(201, 154, 60), width=3)
    look.kicker_line(img, top, y0 + 26, size=26)
    m = look.text_mask(img.size, ((x0 + x1) // 2, y0 + 78), big, font("sans6", 92), 0.04)
    img = ImageChops.add(img, Image.merge("RGB", [m.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * k)) for k in (0.9, 0.7, 0.3)]))
    img.paste(Image.new("RGB", img.size, col), (0, 0), m); return img

def paddle(img, x, y, text, you=False, a=1.0):
    """A bid lighting up in the stands: a glow on the bidder and a little tag."""
    col = (120, 230, 160) if you else (255, 214, 140)
    img = glow(img, x, y, 46, col, 0.9 * a); d = ImageDraw.Draw(img)
    d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(255, 250, 236))
    f = font("sans6", 34); tw = d.textlength(text, font=f); bx = min(max(40, x - tw / 2 - 22), W - 40 - tw - 44); by = y - 92
    d.rounded_rectangle([bx, by, bx + tw + 44, by + 56], 28, fill=GREEN if you else (250, 244, 230))
    d.text((bx + 22, by + 9), text, font=f, fill=(255, 255, 255) if you else (40, 34, 26)); return img

def bar(img, label, status, button, tap=False, done=False):
    """The one small bidding bar: lot, status, one button."""
    y = 1380; d = ImageDraw.Draw(img)
    d.rounded_rectangle([90, y, W - 90, y + 210], 30, fill=(250, 245, 234), outline=(201, 154, 60), width=3)
    d.text((130, y + 26), label, font=font("sans6", 30), fill=(60, 54, 44))
    d.text((W - 130 - d.textlength(status, font=font("sans6", 30)), y + 26), status, font=font("sans6", 30), fill=(170, 46, 40) if status.startswith("Outbid") else GREEN)
    d.rounded_rectangle([130, y + 86, W - 130, y + 176], 22, fill=(150, 40, 40) if done else GREEN)
    f = font("sans6", 44); d.text(((W - d.textlength(button, font=f)) / 2, y + 104), button, font=f, fill=(255, 255, 255))
    if tap: img = AS.tap(img, W - 210, y + 131)
    return img

def c1():
    img = board(ring(), "LOT 1 · IN THE RING", "£100,000")
    img = bar(img, "LOT 1 · Barley Comet × Fern Spark", "Opening bid", "Bid £100,000", tap=True)
    return TT.sub(img, "…then hold your nerve.")
def c2():
    img = board(ring(), "LOT 1 · IN THE RING", "£170,000")
    img = paddle(img, 170, 640, "£140,000"); img = paddle(img, 900, 720, "£160,000"); img = paddle(img, 120, 1080, "£170,000 · YOU", you=True)
    img = bar(img, "LOT 1 · Barley Comet × Fern Spark", "You're the top bidder", "Bid £180,000")
    return TT.sub(img, "…then hold your nerve.")
def c3():
    img = board(ring(), "LOT 1 · IN THE RING", "£200,000")
    img = paddle(img, 900, 720, "£200,000"); img = paddle(img, 120, 1080, "£225,000 · YOU", you=True, a=0.6)
    img = bar(img, "LOT 1 · Barley Comet × Fern Spark", "Outbid!", "Bid £225,000", tap=True)
    return TT.sub(img, "…then hold your nerve.")
def c4():
    img = ring(0.75, 1.6)
    lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).ellipse([140, 760, W - 140, 1440], outline=(255, 210, 120), width=26)
    img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(18)))
    img = board(img, "SOLD", "£225,000")
    img = paddle(img, 120, 1080, "YOURS", you=True)
    img = bar(img, "LOT 1 · Barley Comet × Fern Spark", "−£225,000 budget", "Knocked down to you", done=False)
    return TT.sub(img, "Knocked down to you.")

if __name__ == "__main__":
    P = [("A The ring wakes · tap", c1()), ("B Bids light up the stands", c2()), ("C Outbid · tap again", c3()), ("D Sold", c4())]
    for i, (_, im) in enumerate(P): im.save(M + f"shots/auc2_{i+1}.jpg", quality=90)
    sheet = Image.new("RGB", (4 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + i * 430; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 24), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_auc2.jpg", quality=90)
