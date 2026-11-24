# Drawing kit for the Thoroughbred Ascot trailer: the game's colours and type, frames, captions.
import os, glob, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageEnhance

W, H, FPS = 1080, 1920, 30
F = "/home/claude/mkt/fonts/"
def font(name, size):
    files = {"serif": "crimson-pro-latin-700-normal.ttf", "serif6": "crimson-pro-latin-600-normal.ttf", "italic": "crimson-pro-latin-600-italic.ttf",
             "sans": "jost-latin-500-normal.ttf", "sans6": "jost-latin-600-normal.ttf", "sans4": "jost-latin-400-normal.ttf", "read": "nunito-latin-600-normal.ttf"}
    return ImageFont.truetype(F + files[name], size)

# the game's palette (css/game.css)
BAND, BAND_DK, BAND_XDK = (68, 111, 102), (54, 90, 82), (34, 64, 58)
GREEN = (61, 113, 83)
GOLD, GOLD_HI, GOLD_LT = (183, 144, 66), (207, 169, 85), (232, 207, 142)
BG, PANEL, LINE, INK, MUTED, ON_DARK = (243, 239, 231), (251, 249, 244), (216, 210, 196), (51, 51, 43), (107, 106, 96), (242, 238, 231)
PEN, PAPER, PAPER_DK = (58, 44, 30), (242, 236, 223), (232, 224, 205)
COVER_DK = (20, 30, 26)

_rnd = random.Random(3)
def grain(size, amount=10, seed=0):
    r = random.Random(seed)
    g = Image.effect_noise(size, 40).filter(ImageFilter.GaussianBlur(0.6))
    return g
_GRAIN = {}
def paper(size=(W, H), base=PAPER, amount=0.06, seed=0):
    key = (size, base, amount, seed)
    if key in _GRAIN: return _GRAIN[key].copy()
    im = Image.new("RGB", size, base)
    n = Image.effect_noise(size, 64).convert("L").filter(ImageFilter.GaussianBlur(0.7))
    dark = Image.new("RGB", size, tuple(int(c * 0.86) for c in base))
    im = Image.composite(dark, im, n.point(lambda v: int(max(0, v - 128) * amount * 4)))
    # soft vignette
    v = Image.new("L", size, 0); d = ImageDraw.Draw(v)
    d.ellipse([-size[0] * 0.25, -size[1] * 0.12, size[0] * 1.25, size[1] * 1.12], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(size[0] * 0.18))
    edge = Image.new("RGB", size, tuple(int(c * 0.82) for c in base))
    im = Image.composite(im, edge, v)
    _GRAIN[key] = im
    return im.copy()

def tracked(draw, xy, text, fnt, fill, spacing=0.0, anchor="l"):
    """Text with letter-spacing (spacing in em). anchor l/c/r on x, y is the top."""
    x, y = xy
    em = fnt.size
    widths = [draw.textlength(ch, font=fnt) for ch in text]
    total = sum(widths) + spacing * em * (len(text) - 1)
    if anchor == "c": x -= total / 2
    elif anchor == "r": x -= total
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += w + spacing * em
    return total

def tw(draw, text, fnt, spacing=0.0):
    return sum(draw.textlength(ch, font=fnt) for ch in text) + spacing * fnt.size * (len(text) - 1)

def wrap(draw, text, fnt, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def ease(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def ease_out(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3

def rounded_mask(size, r):
    m = Image.new("L", size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], r, fill=255); return m

def shadow_layer(size, box, r, blur=30, opacity=110, offset=(0, 18)):
    s = Image.new("L", size, 0); d = ImageDraw.Draw(s)
    x0, y0, x1, y1 = box; d.rounded_rectangle([x0 + offset[0], y0 + offset[1], x1 + offset[0], y1 + offset[1]], r, fill=opacity)
    return s.filter(ImageFilter.GaussianBlur(blur))

def fit_cover(im, size):
    """Scale and centre-crop to fill size."""
    sw, sh = size; iw, ih = im.size; k = max(sw / iw, sh / ih)
    im = im.resize((round(iw * k), round(ih * k)), Image.LANCZOS)
    x, y = (im.width - sw) // 2, (im.height - sh) // 2
    return im.crop((x, y, x + sw, y + sh))

def frames_of(d):
    return sorted(glob.glob(d + "/*.jpg"))

def text_shadowed(base, xy, text, fnt, fill=(255, 255, 255), spacing=0.0, anchor="l", blur=10, sh_op=150, alpha=1.0):
    """Draw text with a soft dark shadow onto an RGB image (alpha 0..1 fades it)."""
    lay = Image.new("RGBA", base.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    tracked(d, xy, text, fnt, fill + (255,), spacing, anchor)
    a = lay.split()[3]
    sh = Image.new("RGBA", base.size, (10, 18, 14, 0)); sh.putalpha(a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * sh_op / 255 * alpha)))
    base.paste(sh, (0, 3), sh)
    lay.putalpha(a.point(lambda v: int(v * alpha)))
    base.paste(lay, (0, 0), lay)

def zoom(im, k, cx=0.5, cy=0.5):
    """Digital push-in: crop by factor k around (cx, cy) and scale back to full size."""
    w, h = im.width / k, im.height / k
    x0 = max(0, min(im.width - w, im.width * cx - w / 2)); y0 = max(0, min(im.height - h, im.height * cy - h / 2))
    return im.crop((int(x0), int(y0), int(x0 + w), int(y0 + h))).resize(im.size, Image.LANCZOS)
