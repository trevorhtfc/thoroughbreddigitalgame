# The game's cover type, for the trailer: a spaced gold kicker, THOROUGHBRED in spaced capitals, a gold serif word.
from PIL import Image, ImageDraw, ImageFilter
from kit import *

KICK = (232, 207, 142)          # .menu-k #e8cf8e
CREAM = (246, 241, 230)         # .menu #f6f1e6
GOLD_STOPS = [(138, 100, 32), (232, 199, 112), (201, 154, 60), (156, 116, 38)]   # --gold, 135deg

def gold_fill(size):
    """The cover's gold: a 135-degree gradient #8a6420 -> #e8c770 (30%) -> #c99a3c (60%) -> #9c7426."""
    w, h = size; g = Image.new("RGB", (w, h))
    px = g.load(); stops = [0, 0.3, 0.6, 1.0]
    for y in range(h):
        for x in range(0, w, 2):
            u = (x / w * 0.7 + y / h * 0.3)
            for i in range(3):
                if u <= stops[i + 1]:
                    a = (u - stops[i]) / (stops[i + 1] - stops[i]); c = tuple(int(GOLD_STOPS[i][k] + (GOLD_STOPS[i + 1][k] - GOLD_STOPS[i][k]) * a) for k in range(3)); break
            px[x, y] = c
            if x + 1 < w: px[x + 1, y] = c
    return g

def text_mask(size, xy, text, fnt, spacing, anchor="c"):
    m = Image.new("L", size, 0); tracked(ImageDraw.Draw(m), xy, text, fnt, 255, spacing, anchor); return m

def shadowed_mask_paste(img, mask, fill_img, alpha=1.0, blur=14, sh=150, dy=4):
    if alpha <= 0: return img
    s = mask.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * sh / 255 * alpha))
    img.paste(Image.new("RGB", img.size, (8, 16, 12)), (0, dy), s)
    img.paste(fill_img, (0, 0), mask.point(lambda v: int(v * alpha)))
    return img

_GF = {}
def lockup(img, y, word, alpha=1.0, kicker=None, scale=1.0):
    """kicker / THOROUGHBRED / gold serif word, centred, top at y."""
    W_, H_ = img.size
    if kicker:
        m = text_mask(img.size, (W_ // 2, y), kicker, font("sans", int(34 * scale)), 0.24)
        shadowed_mask_paste(img, m, Image.new("RGB", img.size, KICK), alpha, blur=10, sh=180)
        y += int(66 * scale)
    m = text_mask(img.size, (W_ // 2, y), "THOROUGHBRED", font("sans6", int(84 * scale)), 0.2)
    shadowed_mask_paste(img, m, Image.new("RGB", img.size, CREAM), alpha, blur=14, sh=190)
    if word:
        y += int(78 * scale)
        if img.size not in _GF: _GF[img.size] = gold_fill(img.size)
        m = text_mask(img.size, (W_ // 2, y), word, font("serif", int(210 * scale)), -0.01)
        shadowed_mask_paste(img, m, _GF[img.size], alpha, blur=18, sh=200, dy=8)
    return img

def lede(img, text, y, alpha=1.0, size=44):
    """The cover's lede: Nunito, cream at 85%."""
    m = text_mask(img.size, (img.size[0] // 2, y), text, font("read", size), 0.0)
    return shadowed_mask_paste(img, m, Image.new("RGB", img.size, (226, 222, 212)), alpha, blur=10, sh=200)

def kicker_line(img, text, y, alpha=1.0, size=34):
    m = text_mask(img.size, (img.size[0] // 2, y), text, font("sans", size), 0.24)
    return shadowed_mask_paste(img, m, Image.new("RGB", img.size, KICK), alpha, blur=10, sh=200)
