# Heavy-ground weather for the Rowley Mile clips: darker, colder, misty, with rain driving through the frame.
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
W, H = 1080, 1920
def grade(img):
    img = ImageEnhance.Color(img).enhance(0.78)                         # owner, 21 Nov: "Newmarket is too dark": lighter, still plainly a wet day
    img = ImageEnhance.Brightness(img).enhance(1.04).point(lambda v: int(255 * (v / 255) ** 0.82))
    img = ImageEnhance.Contrast(img).enhance(1.08)
    cool = Image.new("RGB", img.size, (92, 104, 118))
    img = Image.blend(img, cool, 0.09)
    # heavier sky: darken the top of the frame
    g = Image.linear_gradient("L").resize(img.size).point(lambda v: int(max(0, 150 - v) * 0.3))
    return Image.composite(Image.new("RGB", img.size, (150, 158, 168)), img, g)
_DROPS = {}
def drops(seed, n, near):
    k = (seed, n, near)
    if k not in _DROPS:
        r = random.Random(seed); _DROPS[k] = [(r.uniform(-200, W + 200), r.uniform(0, H), r.uniform(0.7, 1.3)) for _ in range(n)]
    return _DROPS[k]
def streaks(t, seed, n, length, width, speed, alpha, slant):
    lay = Image.new("L", (W, H), 0); d = ImageDraw.Draw(lay)
    for x, y, s in drops(seed, n, length):
        yy = (y + speed * s * t) % (H + length) - length; xx = x + slant * (yy / H) * 200 + slant * speed * s * t * 0.18
        xx = (xx + 200) % (W + 400) - 200
        d.line([(xx, yy), (xx + slant * length * 0.18, yy + length * s)], fill=int(alpha * 255), width=width)
    return lay
def rain(img, t):
    img = grade(img)
    far = streaks(t, 3, 700, 46, 1, 2600, 0.30, 0.35).filter(ImageFilter.GaussianBlur(0.6))
    near = streaks(t, 9, 90, 150, 3, 3400, 0.22, 0.35).filter(ImageFilter.GaussianBlur(1.6))
    m = ImageChops.lighter(far, near)
    img = Image.composite(Image.new("RGB", img.size, (212, 220, 228)), img, m)
    mist = Image.new("RGB", img.size, (150, 158, 166))
    return Image.blend(img, Image.new("RGB", img.size, (176, 182, 188)), 0.06)
