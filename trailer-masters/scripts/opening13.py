# Opening v6 (was v5): "Thoroughbred" over the live board in the half light, then the board folds up into Newmarket (the game's
# own arrival film, played forwards and slowed), the light warming and softening into day as it does.
import glob
from PIL import Image, ImageChops, ImageEnhance, ImageDraw, ImageFilter
from trailer3 import *
import look

ARR = sorted(glob.glob(M + "frames/arrive48/*.jpg"))         # as the game plays it: the landscape first, landing on the board
DAY = sorted(glob.glob(M + "frames/u12_day/*.jpg"))   # the live board in the morning, panning to the gallops
PRE = (168, 160, 196)
START = (-1166.7, 0.0, 3413.3, 1920.0)      # the landscape filling the phone
END = (-324.3, 59.1, 3205.4, 1803.0)    # landing with the board scrolled to its left edge       # the film's board frame lying exactly over the live board (scrolled to 0.5)
T_X = 3.0                                    # the live board melts into the film
XF = 0.5
SLOW = 0.625                                 # the 48 fps film shown frame for frame at 30 fps
T_FOLD = len(ARR) / 30.0                     # 6.7 s
T_END_FOLD = T_X + T_FOLD
TOTAL = 18.8
F0 = 0.0                                     # the fold-out starts after the night sequence
DARK = sorted(glob.glob(M + "frames/u8_dark/*.jpg"))

def night_k(img, k):
    if k <= 0: return img
    dark = ImageEnhance.Brightness(img).enhance(1 - 0.72 * k)
    return Image.blend(dark, Image.new("RGB", img.size, (18, 30, 62)), 0.3 * k)

_G = {}
def glow(img, a):
    """Low warm sunlight from the horizon, added over the picture."""
    if a <= 0: return img
    if "g" not in _G:
        g = Image.new("L", (W, H), 0); d = ImageDraw.Draw(g)
        d.ellipse([-W * 0.6, -H * 0.55, W * 1.6, H * 0.5], fill=255)
        _G["g"] = g.filter(ImageFilter.GaussianBlur(260))
    warm = Image.new("RGB", (W, H), (255, 196, 120))
    lit = ImageChops.screen(img, warm)
    return Image.composite(lit, img, _G["g"].point(lambda v: int(v * a)))


SPEED = 0.5
T_LAND = (len(ARR) - 1) / (48 * SPEED)      # 8.33 s
XF = 0.5
TOTAL = 18.8
F0 = 0.0                                     # the fold-out starts after the night sequence
DARK = sorted(glob.glob(M + "frames/u8_dark/*.jpg"))

def board(t):
    i = max(0, min(len(DAY) - 1, int(round((t - (F0 + T_LAND - XF)) * 30))))
    return Image.open(DAY[i]).convert("RGB").resize((W, H), Image.LANCZOS)

_F = {}
def arr(i):
    if i not in _F:
        if len(_F) > 6: _F.clear()
        _F[i] = Image.open(ARR[i]).convert("RGB")
    return _F[i]

def film_at(t):
    """The film slowed to half speed, in-between frames blended so it stays smooth, placed as the game places it."""
    s = min(len(ARR) - 1.0, t * 48 * SPEED); i = int(s); f = s - i
    c = arr(i) if f < 0.01 or i + 1 >= len(ARR) else Image.blend(arr(i), arr(i + 1), f)
    u = s / (len(ARR) - 1); e = 2 * u * u if u < 0.5 else 1 - (-2 * u + 2) ** 2 / 2
    x, y, w, h = (START[k] + (END[k] - START[k]) * e for k in range(4))
    return c.resize((int(round(w)), int(round(h))), Image.LANCZOS), (int(round(x)), int(round(y)))

def day(t):
    return ease((t - 0.8) / 7.2)

def title(img, t, t_in, t_out):
    a = min(ease_out((t - t_in) / 0.9), 1 - ease((t - t_out) / 0.7))
    if a <= 0: return img
    dy = int((1 - ease_out((t - t_in) / 0.9)) * 18)
    text_shadowed(img, (W // 2, 820 + dy), "Thoroughbred", font("serif", 150), (255, 250, 236), 0.0, "c", alpha=a, sh_op=235, blur=18)
    return img

def fade_line(img, text, t, t_in, t_out, y, size=78):
    a = min(ease_out((t - t_in) / 0.7), 1 - ease((t - t_out) / 0.6))
    if a <= 0: return img
    dy = int((1 - ease_out((t - t_in) / 0.7)) * 14)
    text_shadowed(img, (W // 2, y + dy), text, font("italic", size), (255, 252, 244), 0.0, "c", alpha=a, sh_op=210)
    return img

def opening_fold(t):
    b = board(t)
    tf = t - F0
    if tf < T_LAND:
        c, pos = film_at(max(0.0, tf))
        img = b.copy(); img.paste(c, pos)
        if tf > T_LAND - XF: img = Image.blend(img, b, ease((tf - (T_LAND - XF)) / XF))
    else:
        img = b
    dk = day(tf)
    tint = tuple(int(PRE[i] + (255 - PRE[i]) * dk) for i in range(3))
    img = ImageChops.multiply(img, Image.new("RGB", img.size, tint))
    img = night_k(img, 0.32 * (1 - dk))
    img = glow(img, 0.34 * ease((tf - 2.0) / 3.0) * (1 - 0.6 * ease((tf - 6.5) / 3.5)))
    return img

MAP_Y = 380
SITES = [(197, 428), (445, 620), (662, 651), (913, 693), (912, 903), (1192, 503), (1122, 343)]   # board px, in light order
FW, FH = 2172, 1629
def to_frame(bx, by): return bx * 1.552, by * 1.552 - 57
def cam(t):
    """Where the camera looks on the night map: following the running light from place to place, then pulling back."""
    f = t * 30; x = (f - 15 - 20) / 32
    i = int(max(0, min(len(SITES) - 1, x))); fr = max(0.0, min(1.0, x - i)) if 0 <= x < len(SITES) - 1 else 0.0
    a = SITES[i]; b = SITES[min(i + 1, len(SITES) - 1)]; e = ease(fr / 0.36)
    cx, cy = to_frame(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e)
    z = 1.6 - 0.6 * ease((t - 7.6) / 1.6)
    if t < 0.9: z = 1.6 + 0.15 * (1 - ease(t / 0.9))
    w, h = FW / z, FH / z
    cx = cx * (1 - ease((t - 7.6) / 1.6)) + FW / 2 * ease((t - 7.6) / 1.6)
    cy = cy * (1 - ease((t - 7.6) / 1.6)) + FH / 2 * ease((t - 7.6) / 1.6)
    x0 = max(0, min(FW - w, cx - w / 2)); y0 = max(0, min(FH - h, cy - h / 2))
    return (x0, y0, x0 + w, y0 + h)

_MASK = {}
def night_map(t):
    """The whole board in the dark, the places lit one by one by a running light; the title beneath."""
    i = max(0, min(len(DARK) - 1, int(t * 30)))
    m = Image.open(DARK[i]).convert("RGB").resize((1080, 810), Image.LANCZOS, box=cam(t))
    # bloom only from the warm light (the outlines and lamps), not the pale labels
    r, g, b = m.split()
    warm = ImageChops.subtract(r, b).point(lambda v: max(0, v - 90) * 1.3).filter(ImageFilter.GaussianBlur(12))
    m = ImageChops.add(m, Image.merge("RGB", (warm, warm.point(lambda v: int(v * 0.7)), warm.point(lambda v: int(v * 0.25)))))
    img = Image.new("RGB", (W, H), (0, 0, 0))
    if "m" not in _MASK:
        mk = Image.new("L", (1080, 810), 0); ImageDraw.Draw(mk).rectangle([60, 60, 1020, 750], fill=255)
        _MASK["m"] = mk.filter(ImageFilter.GaussianBlur(40))
    img.paste(m, (0, MAP_Y), _MASK["m"])
    a = min(ease_out((t - 8.4) / 1.0), 1.0)
    if a > 0:
        text_shadowed(img, (W // 2, 1330 + int((1 - a) * 18)), "Thoroughbred", font("serif", 150), (255, 250, 236), 0.0, "c", alpha=a, sh_op=200, blur=18)
    return img

def opening(t):
    img = opening_fold(t)
    t_end = T_LAND - XF + (len(DAY) - 1) / 30.0           # the pan has arrived at the National Stud: dive into it
    if t > t_end:
        u = ease((t - t_end) / (TOTAL - t_end)); z = 1 + 0.06 * u
        cx, cy = 0.58, 0.46
        im = Image.open(DAY[-1]).convert("RGB"); w, h = 1440 / z, 2560 / z
        x0 = max(0, min(1440 - w, 1440 * cx - w / 2)); y0 = max(0, min(2560 - h, 2560 * cy - h / 2))
        img = im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))
        img = glow(img, 0.34 * (1 - 0.6))
    if t < 1.0: img = Image.blend(Image.new("RGB", img.size, (0, 0, 0)), img, ease(t / 1.0))
    a = min(ease_out((t - 0.6) / 0.9), 1 - ease((t - 3.2) / 0.7))
    return look.lockup(img, 820 + int((1 - ease_out((t - 0.6) / 0.9)) * 16), None, alpha=a, scale=1.15) if a > 0 else img

if __name__ == "__main__":
    import sys
    for s in sys.argv[1:]:
        t = float(s); opening(t).resize((360, 640)).save(M + f"shots/op13_{s}.jpg", quality=88)
