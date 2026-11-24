# Cut 20 (from 19, the owner's six notes): race cards drawn as the game's own (grade colours, the distance strip, age /
# sex / first prize), lower on the screen over the course photos, flicking faster through more races of every
# standard; stallion and mare cards as the game's, with the portrait kept; less literal lines; no red auction text;
# "three horses…" dropped; the painted race film replaced by the lights going out, then straight onto the course.
# python3 v20.py render [k,..] | sheet [k,..] [fractions]
import sys, os, json, glob, math, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance, ImageFont
from kit import *
import v16, v17, v18, v19
from v17 import seg, clamp, cache, name_in_light
import look, story, mock_draw as MD, mock_stud as MS, mock_auc2 as A2, mock_tatts as TT, trans_jc_stud as TJ, v15

M = "/home/claude/mkt/"; OUT = M + "out20/main"
SYM = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
CREAM = (251, 246, 234); INK = (36, 40, 34); GREY = (128, 124, 112); GREEN = (47, 107, 74); LIGHTG = (169, 201, 181); BEIGE = (232, 224, 204)

def lattice(im, x0, y0, x1, y1, col=(240, 232, 214), step=34):
    d = ImageDraw.Draw(im)
    for y in range(int(y0), int(y1) + step, step):
        for x in range(int(x0), int(x1) + step, step):
            off = step // 2 if (y // step) % 2 else 0
            cx, cy = x + off, y; r = step * 0.22
            if cx - r < x0 or cx + r > x1 or cy - r < y0 or cy + r > y1: continue
            d.polygon([(cx, cy - r), (cx + r * 0.7, cy), (cx, cy + r), (cx - r * 0.7, cy)], outline=col)

# ------------------------------------------------------------------ the race cards, as the game draws them
GRADE = {"Group 1": ((214, 176, 92), (160, 122, 44)), "Group 2": ((196, 202, 208), (106, 111, 116)), "Group 3": ((196, 202, 208), (106, 111, 116)),
         "Handicap": ((96, 118, 138), (60, 85, 112)), "Listed": ((96, 118, 138), (60, 85, 112))}
BANDS = ["Sprint", "Mile", "Middle", "Staying"]
_RC = {}
def race_card(w, grade, band, name, age, sex, prize):
    k = (w, grade, band, name)
    if k in _RC: return _RC[k]
    h = int(w * 0.86); pad = 16
    im = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rim, ink = GRADE[grade]
    if grade == "Group 1":       # the gold card glows a little in the game
        g = Image.new("L", im.size, 0); ImageDraw.Draw(g).rounded_rectangle([pad - 4, pad - 4, pad + w + 4, pad + h + 4], 14, fill=150)
        im.paste(Image.new("RGBA", im.size, (240, 200, 110, 255)), (0, 0), g.filter(ImageFilter.GaussianBlur(9)))
    d.rounded_rectangle([pad, pad, pad + w, pad + h], 12, fill=rim + (255,))
    d.rounded_rectangle([pad + 6, pad + 6, pad + w - 6, pad + h - 6], 8, fill=CREAM + (255,))
    lattice(im, pad + 8, pad + 8, pad + w - 8, pad + h - 8)
    d = ImageDraw.Draw(im); d.rounded_rectangle([pad + 12, pad + 12, pad + w - 12, pad + h - 12], 6, outline=(228, 216, 188, 255), width=1)
    cx = pad + w // 2
    tracked(d, (cx, pad + int(h * 0.09)), f"{grade.upper()} · {band.upper()}", font("sans6", int(w * 0.05)), ink + (255,), 0.16, "c")
    f = font("serif", int(w * 0.088)); lines = wrap(d, name, f, w - 60); y = pad + int(h * 0.24) - (len(lines) - 1) * int(w * 0.05)
    for ln in lines: tracked(d, (cx, y), ln, f, INK + (255,), 0.0, "c"); y += int(w * 0.1)
    # the distance strip: two little bars per band, the race's band in green
    by = pad + int(h * 0.52); bw = (w - 60) / 4; bi = BANDS.index(band)
    for i in range(4):
        for j in range(2):
            x0 = pad + 30 + i * bw + j * (bw / 2 - 2) + 2; col = GREEN if i == bi else (LIGHTG if abs(i - bi) == 1 and ((i < bi and j == 1) or (i > bi and j == 0)) else BEIGE)
            d.rounded_rectangle([x0, by, x0 + bw / 2 - 6, by + 9], 3, fill=col + (255,))
        lf = font("sans6" if i == bi else "sans", int(w * 0.036))
        tracked(d, (pad + 30 + i * bw + bw / 2, by + 16), BANDS[i], lf, (GREEN if i == bi else GREY) + (255,), 0.02, "c")
    ly = pad + int(h * 0.68); d.line([(pad + 26, ly), (pad + w - 26, ly)], fill=(222, 210, 184, 255), width=2)
    cw = (w - 52) / 3
    for i, (lab, val, col) in enumerate([("AGE", age, INK), ("♂", sex, INK), ("1ST", prize, GREEN)]):
        x = pad + 26 + cw * i + cw / 2
        if lab == "♂": d.text((x, ly + 10), lab, font=SYM, fill=GREY + (255,), anchor="mt")
        else: tracked(d, (x, ly + 12), lab, font("sans6", int(w * 0.036)), GREY + (255,), 0.14, "c")
        tracked(d, (x, ly + 46), val, font("serif", int(w * 0.062)), col + (255,), 0.0, "c")
        if i: d.line([(pad + 26 + cw * i, ly + 12), (pad + 26 + cw * i, ly + 92)], fill=(222, 210, 184, 255), width=2)
    _RC[k] = im; return im

RACES = [  # course photo, the label over the card, the race
    ("rowley", "THE ROWLEY MILE", ("Group 1", "Mile", "2000 Guineas Stakes", "3YO", "Open", "£300,000")),
    ("july", "THE JULY COURSE", ("Group 1", "Sprint", "July Cup", "3YO+", "Open", "£300,000")),
    ("epsom", "EPSOM DOWNS", ("Group 1", "Middle", "The Derby", "3YO", "Open", "£500,000")),
    ("ascot", "ROYAL ASCOT", ("Group 2", "Sprint", "Coventry Stakes", "2YO", "Open", "£200,000")),
    ("york", "YORK", ("Handicap", "Staying", "Ebor Handicap", "3YO+", "Open", "£100,000")),
    ("ascot", "ROYAL ASCOT", ("Handicap", "Mile", "Royal Hunt Cup", "3YO+", "Open", "£60,000")),
    ("york", "YORK", ("Group 1", "Middle", "Juddmonte International", "3YO+", "Open", "£300,000")),
    ("ascot", "ROYAL ASCOT", ("Group 1", "Staying", "Gold Cup", "4YO+", "Open", "£300,000")),
    ("ascot", "ROYAL ASCOT", ("Group 1", "Middle", "Prince of Wales's Stakes", "4YO+", "Open", "£300,000")),
]
LAST = len(RACES) - 1
CW = 400; CY = 1262
def game_carousel(img, p):
    """The cards in a row low on the screen, the centre one bright, its neighbours dimmer; the course over each."""
    for i, (crs, lab, r) in enumerate(RACES):
        k = i - p
        if abs(k) > 1.5: continue
        c = race_card(CW, *r)
        if abs(k) > 0.25:
            c = c.copy(); c = Image.merge("RGBA", [*ImageEnhance.Brightness(c.convert("RGB")).enhance(0.6).split(), c.split()[3]])
        x = int(W / 2 + k * (CW + 40) - c.width / 2); y = CY
        img = story.place(img, c, x, y, 1.0)
        a = clamp(1 - abs(k) / 0.5)
        if a > 0: look.kicker_line(img, lab, y - 38, alpha=a, size=30)
    return img
def course_bg(i): return cache(("cb", RACES[i][0]), lambda: MD.course_bg(RACES[i][0], dim=0.7))
MD.carousel = lambda img, centre, offset=0.0: game_carousel(img, (LAST if centre == 3 else centre) + offset)   # for the transitions that call it
TJ.CARDS_BG = MD.course_bg("ascot", dim=0.7)

def car_pos(t, hold=0.42, slide=0.32):
    p, t0 = 0.0, 0.0
    for i in range(1, len(RACES)):
        if t < t0 + hold: return p
        if t < t0 + hold + slide: return p + ease((t - t0 - hold) / slide)
        p = float(i); t0 += hold + slide
    return p
def s_races(t):
    p = car_pos(t); i0 = int(p); f = p - i0
    bg = course_bg(i0) if f < 0.01 else Image.blend(course_bg(i0), course_bg(min(LAST, i0 + 1)), f)
    return game_carousel(MD.header(bg, 1.0), p)
RACES_T = 0.42 * len(RACES) + 0.32 * (len(RACES) - 1) + 0.4

def s_jc_push(t):
    m = cache("jcstill", v17.jc_still)
    u = seg(t, 0.2, 1.6); sc = 1.0 - 0.14 * u
    bg = ImageEnhance.Brightness(m.filter(ImageFilter.GaussianBlur(1 + 17 * u))).enhance(1 - 0.65 * u)
    sm = m.resize((int(W * sc), int(H * sc)), Image.LANCZOS); sm = ImageEnhance.Brightness(sm.filter(ImageFilter.GaussianBlur(3 * u))).enhance(1 - 0.45 * u)
    bg.paste(sm, ((W - sm.width) // 2, (H - sm.height) // 2))
    img = MD.header(bg, seg(t, 0.9, 1.6))
    v = seg(t, 1.6, 3.2)
    if v > 0:
        img = Image.blend(img, MD.header(course_bg(0), 1.0), ease((t - 2.4) / 0.8))
        img = game_carousel(img, -(1 - v) * 1.6)
    return img

# ------------------------------------------------------------------ the stallion and mare cards, as the game's
HORSE = {"Barley Comet": ("S", "Middle distance", "can run mile to middle distance", "O-Line | JU", "Peaks 3YO", "Good, Quicker, Quick", 3, "£90,000"),
         "Fern Tower": ("S", "Mile", "can run sprint to middle distance", "O-Line | SH", "Peaks 4YO", "Softer, Good", 5, "£125,000"),
         "Juniper Monarch": ("S", "Middle distance", "can run mile to staying", "D-Line | SS", "Peaks 4YO", "Good, Quicker, Quick", 4, "£150,000"),
         "Bonny Ridge": ("S", "Sprint", "can run sprint to mile", "O-Line | SH", "Peaks 3YO", "Good, Quicker, Quick", 4, "£60,000"),
         "Clover Tide": ("M", "Mile", "can run sprint to mile", "P-Line | DA", "", "Softer, Good", 5, "Peaks 3YO")}
_HC = {}
def horse_card(n, w, a=1.0, chosen=False):
    name, pn = n; key = (name, w, chosen)
    if key not in _HC:
        kind, dist, can, line, peaks, ground, stars, right = HORSE[name]; h = int(w * 1.32)
        band = (31, 79, 58) if kind == "S" else (42, 95, 116)
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle([0, 0, w - 1, h - 1], 12, fill=((214, 176, 92) if chosen else band) + (255,))
        d.rounded_rectangle([3 + 2 * chosen, 3 + 2 * chosen, w - 4 - 2 * chosen, h - 4 - 2 * chosen], 10, fill=CREAM + (255,))
        lattice(im, 6, 6, w - 6, h - 6, col=(238, 230, 212), step=30)
        d = ImageDraw.Draw(im); hb = int(h * 0.125)
        d.rounded_rectangle([3 + 2 * chosen, 3 + 2 * chosen, w - 4 - 2 * chosen, hb], 10, fill=band + (255,)); d.rectangle([3 + 2 * chosen, hb - 12, w - 4 - 2 * chosen, hb], fill=band + (255,))
        bs = hb - 18; d.rectangle([12, 10, 12 + bs, 10 + bs], fill=(246, 240, 226, 255))
        tracked(d, (12 + bs / 2, 10 + bs * 0.08), kind, font("serif", int(bs * 0.8)), band + (255,), 0.0, "c")
        tracked(d, (22 + bs, 10 + bs * 0.18), name.upper(), font("sans6", int(w * 0.058)), (246, 240, 226, 255), 0.08, "l")
        # the portrait, whole (never cropped), on a soft light patch
        ph0 = int(h * 0.33); p0 = story.portrait(pn, 100); pw = int(ph0 * p0.width / p0.height); p = story.portrait(pn, pw)
        im.alpha_composite(p, ((w - p.width) // 2, hb + 6))
        y = hb + 10 + p.height - 6
        # stars (the game's little diamond stars) and the fee / peak
        for s in range(5):
            cx, cy, r = 22 + s * 22, y + 12, 8; filled = s < stars
            d.polygon([(cx, cy - r), (cx + r * 0.62, cy), (cx, cy + r), (cx - r * 0.62, cy)], fill=((214, 176, 92) if filled else (236, 228, 208)) + (255,), outline=(190, 156, 84, 255))
        tracked(d, (w - 16, y + 2), right, font("serif", int(w * 0.06)), INK + (255,), 0.0, "r")
        d.line([(14, y + 32), (w - 14, y + 32)], fill=(226, 214, 188, 255), width=1)
        tracked(d, (w // 2, y + 38), dist, font("sans6", int(w * 0.058)), INK + (255,), 0.0, "c")
        tracked(d, (w // 2, y + 38 + int(w * 0.068)), can, font("sans", int(w * 0.036)), GREY + (255,), 0.0, "c")
        y2 = y + 40 + int(w * 0.12); d.line([(14, y2), (w - 14, y2)], fill=(226, 214, 188, 255), width=1)
        tracked(d, (16 if peaks else w // 2, y2 + 6), line, font("sans6", int(w * 0.045)), INK + (255,), 0.0, "l" if peaks else "c")
        if peaks: tracked(d, (w - 16, y2 + 6), peaks, font("sans", int(w * 0.042)), INK + (255,), 0.0, "r")
        tracked(d, (w // 2, y2 + 8 + int(w * 0.06)), ground, font("sans", int(w * 0.04)), GREY + (255,), 0.0, "c")
        if kind == "S":
            fy = h - 4 - 2 * chosen - int(h * 0.085)
            d.rectangle([3 + 2 * chosen, fy, w - 4 - 2 * chosen, h - 14], fill=(222, 236, 226, 255)); d.rounded_rectangle([3 + 2 * chosen, fy, w - 4 - 2 * chosen, h - 4 - 2 * chosen], 10, fill=(222, 236, 226, 255))
            tracked(d, (w // 2, fy + int(h * 0.018)), "Outcross", font("sans6", int(w * 0.045)), (46, 100, 70, 255), 0.0, "c")
        else:
            fy = h - 4 - int(h * 0.085)
            d.rounded_rectangle([3, fy, w - 4, h - 4], 10, fill=(220, 232, 238, 255))
            tracked(d, (w // 2, fy + int(h * 0.02)), "YOUR MARE", font("sans6", int(w * 0.04)), (42, 95, 116, 255), 0.2, "c")
        _HC[key] = im
    im = _HC[key]
    if a < 1: im = im.copy(); im.putalpha(im.split()[3].point(lambda v: int(v * a)))
    return im
MS.stallion_card = horse_card
MS.mare = lambda img, y=820: story.place(img, horse_card(MS.DAM, 330), 620, y, 1.0)

# ------------------------------------------------------------------ the auction without the red words
_bar = A2.bar
def bar_quiet(img, label, status, button, tap=False, done=False):
    if status.startswith("Outbid"): status = ""
    return _bar(img, label, status, button, tap=tap, done=done)
A2.bar = bar_quiet
def s_ring(t):
    v16.SOLD_T = v17.SOLD
    return v16.s_ring(t)

# ------------------------------------------------------------------ the lights go out, then the course
OFF = sorted(glob.glob(M + "frames/off/*.jpg"))
def s_lights(t):
    src = v19.live(10.4 + t)
    cx, cy = v19.ph(1150, 300); img, cam, box = v19.view(src, cx, cy, 1.15, 0.64)
    bright = ImageEnhance.Brightness(src.resize((W, H), Image.BICUBIC, box=box)).enhance(1.06)
    for i in range(len(v19.BAN)):            # the banners go out, one after another, from the far end back
        ti = 0.15 + 0.08 * (len(v19.BAN) - 1 - i)
        img = v19.lit(img, bright, cam, i, 1 - seg(t, ti, ti + 0.1))
    sx, sy = v19.scr(v19.ph(*v19.SIGN), cam)
    img = name_in_light(img, "TO THE RACES", W // 2, int(sy) - 150, 1.0, seg(t, 0.85, 1.05))
    img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), seg(t, 0.95, 1.35))
    T_BOOM = 1.9
    if t < T_BOOM: return img
    f = Image.open(OFF[min(len(OFF) - 1, int((t - T_BOOM) * 30))]).convert("RGB")
    fl = 1 - seg(t, T_BOOM, T_BOOM + 0.35)
    return Image.blend(f, Image.new("RGB", f.size, (255, 250, 240)), 0.85 * fl)
LIGHTS_T = 1.9 + len(OFF) / 30

# ------------------------------------------------------------------ the cut
C = list(v19.CUT)
def sub_of(k, subs): C[k] = (C[k][0], C[k][1], C[k][2], subs)
C[2] = (3.2, s_jc_push, 0.0, [])
C[3] = (RACES_T, s_races, 0.0, C[3][3][:1] and [(0.4, RACES_T / 2, "Each one has crowned its champions…"), (RACES_T / 2 + 0.3, RACES_T - 0.1, "…and each one is waiting for the next.")])
C[12] = (C[12][0], s_ring, C[12][2], C[12][3])
sub_of(9, [(0.8, 4.0, "Bred for greatness. Home at last.")])
sub_of(16, [(0.9, 4.8, "And the yard has a new star.")])
C[19] = (C[19][0], C[19][1], 0.0, C[19][3])
C[20] = (LIGHTS_T, s_lights, 0.0, [])
CUT = C
STARTS = []; _acc = 0
for d, *_ in CUT: STARTS.append(_acc); _acc += d
TOTAL = _acc
v15.SUBS = [(STARTS[k] + a, STARTS[k] + b, s) for k, c in enumerate(CUT) for a, b, s in c[3]]

_NX = {}
def frame(k, t):
    d, fn, xin, _ = CUT[k]
    img = fn(t)
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    if xin and t > d - xin and k + 1 < len(CUT):
        if k not in _NX: _NX[k] = CUT[k + 1][1](0)
        img = Image.blend(img, _NX[k], ease((t - (d - xin)) / xin))
    if k == len(CUT) - 1 and t > d - 0.4: img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease((t - (d - 0.4)) / 0.4))
    return v15.subtitle(img, STARTS[k] + t)

def render_scene(k):
    d = CUT[k][0]; sd = f"{OUT}/s{k:02d}"; shutil.rmtree(sd, ignore_errors=True); os.makedirs(sd)
    for i in range(int(round(d * FPS))): frame(k, i / FPS).save(f"{sd}/{i:04d}.jpg", quality=92)
    tmp = f"{OUT}/s{k:02d}.tmp.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{sd}/%04d.jpg", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30", tmp], check=True)
    os.replace(tmp, f"{OUT}/s{k:02d}.mp4"); shutil.rmtree(sd); print("scene", k, "done", flush=True)

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "sheet":
        ks = [int(x) for x in sys.argv[2].split(",")]
        fr = [float(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else (0.08, 0.35, 0.62, 0.9)
        rows = [[frame(k, CUT[k][0] * f).resize((270, 480)) for f in fr] for k in ks]
        sh = Image.new("RGB", (len(fr) * 275, len(rows) * 485), (238, 234, 226))
        for r, row in enumerate(rows):
            for c, im in enumerate(row): sh.paste(im, (c * 275, r * 485))
        sh.save(M + "shots/v20_sheet.jpg", quality=85); print("total", TOTAL, [round(x, 1) for x in STARTS], [round(c[0], 2) for c in CUT])
    elif cmd == "render":
        os.makedirs(OUT, exist_ok=True)
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
