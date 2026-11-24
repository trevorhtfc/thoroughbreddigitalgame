# Cut 19 (from 18): the bridge into the races. After the growth graph the light runs out along the banner avenue on
# the live board (frames/u13_avenue, flags rippling); each silks banner comes up into the light as it passes (gently,
# no beams); the view pulls back with all nine lit and the light writes TO THE RACES by the game's sign; the board
# opens into the game's painted race film (video/ascot-arrive.mp4), framed in gold, then full screen. The races next.
# python3 v19.py render [k,..] | sheet [k,..] [fractions]
import sys, os, json, glob, math, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import v17, v18
from v17 import seg, clamp, chaikin, name_in_light
import look, mock_auc2 as A2, mock_tatts as TT, trans_jc_stud as TJ, v15

M = "/home/claude/mkt/"; OUT = M + "out19/main"
AV = sorted(glob.glob(M + "frames/u13_avenue/*.jpg"))
BJ = json.load(open("/tmp/site/assets/newmarket/banners.json")); BAN = BJ["banners"]
S0, KP = 837, 2560 / 1086
def ph(bx, by): return ((bx - S0) * KP, by * KP)
ROUTE = TJ.resample(chaikin([tuple(p) for p in BJ["road"]], 3), 400)
SIGN = (1290, 232)
RISE = TJ.resample(chaikin([ROUTE[-1], (1330, 300), (1300, 250), SIGN], 3), 120)

def live(t):
    f = AV[min(len(AV) - 1, int(t * 30))] if AV else M + "frames/u13_day/0299.jpg"
    return Image.open(f).convert("RGB")
def view(src, cx, cy, z, dim):
    w, h = 1440 / z, 2560 / z; mg = 40; x0 = clamp(cx - w / 2, mg, 1440 - mg - w); y0 = clamp(cy - h / 2, mg, 2560 - mg - h)   # never the board's printed edge
    box = (x0, y0, x0 + w, y0 + h); im = src.resize((W, H), Image.BICUBIC, box=box)
    return ImageEnhance.Brightness(im).enhance(dim), (x0, y0, W / w), box
def scr(p, cam): x0, y0, k = cam; return ((p[0] - x0) * k, (p[1] - y0) * k)
def lit(img, bright, cam, i, a):
    """The banner comes up into the light out of the dimmed board, with the faintest warm halo."""
    if a <= 0: return img
    bx, by = BAN[i]; fx, fy = scr(ph(bx + 12, by - 22), cam); r = 30 * cam[2]
    m = Image.new("L", img.size, 0); ImageDraw.Draw(m).ellipse([fx - r, fy - r * 1.2, fx + r, fy + r * 1.2], fill=int(255 * a))
    img = Image.composite(bright, img, m.filter(ImageFilter.GaussianBlur(r * 0.35)))
    return A2.glow(img, int(fx), int(fy - 6 * cam[2]), int(14 * cam[2]), (255, 206, 130), 0.12 * a)
def comet(img, pts, cam, tail=70):
    return TJ.comet(img, [(x / TJ.K, y / TJ.K) for x, y in [scr(ph(*p), cam) for p in pts]], 0, tail=tail)

T_RUN0, T_RUN1, T_BACK0, T_BACK1, T_NAME = 0.4, 7.0, 6.8, 8.4, 8.3
def s_avenue(t):
    src = live(t)
    u = ease(clamp((t - T_RUN0) / (T_RUN1 - T_RUN0))); n = max(2, int(u * (len(ROUTE) - 1)) + 1); head = ROUTE[n - 1]
    hx, hy = ph(*head)
    b = ease(clamp((t - T_BACK0) / (T_BACK1 - T_BACK0)))
    cx0, cy0 = hx + 120, hy - 80; cx1, cy1 = ph(1150, 300)
    if t < T_RUN0: cx0, cy0 = ph(*ROUTE[0]); cx0 += 120; cy0 -= 80
    z = 2.4 + (1.15 - 2.4) * b; cx = cx0 + (cx1 - cx0) * b; cy = cy0 + (cy1 - cy0) * b
    img, cam, box = view(src, cx, cy, z, 0.64)
    bright = ImageEnhance.Brightness(src.resize((W, H), Image.BICUBIC, box=box)).enhance(1.06)
    for i, (bx, by) in enumerate(BAN):          # each banner lights as the light reaches it, and stays lit
        img = lit(img, bright, cam, i, seg(t, tp_eased(bx), tp_eased(bx) + 0.45))
    if t < T_RUN1:
        img = comet(img, ROUTE[:n], cam)
    elif t < T_NAME:
        v = ease((t - T_RUN1) / (T_NAME - T_RUN1)); m = max(2, int(v * (len(RISE) - 1)) + 1); img = comet(img, ROUTE[-30:] + RISE[:m], cam)
    else:
        sx, sy = scr(ph(*SIGN), cam)
        img = A2.glow(img, int(sx), int(sy), int(60 * cam[2]), (255, 214, 150), 0.5 * (1 - seg(t, T_NAME + 0.8, T_NAME + 1.6)))
        w = seg(t, T_NAME, T_NAME + 0.7); img = name_in_light(img, "TO THE RACES", W // 2, int(sy) - 150, w)
        if w < 1: img = TJ.head(img, int(W // 2 - 330 + 660 * w), int(sy) - 110)
    return img
_TP = {}
def tp_eased(bx):
    """When the eased head passes board x = bx."""
    if bx not in _TP:
        k = next((k for k, p in enumerate(ROUTE) if p[0] >= bx), len(ROUTE) - 1); f = k / (len(ROUTE) - 1)
        lo, hi = 0.0, 1.0
        for _ in range(30):
            mid = (lo + hi) / 2
            if ease(mid) < f: lo = mid
            else: hi = mid
        _TP[bx] = T_RUN0 + (T_RUN1 - T_RUN0) * lo
    return _TP[bx]

AA = sorted(glob.glob(M + "frames/aa/*.jpg"))
def s_film(t):
    """The board blurs back; the game's painted race film grows out of the light by the sign, framed, then full screen."""
    bg = v17.cache("avbg", lambda: ImageEnhance.Brightness(s_avenue(10.2).filter(ImageFilter.GaussianBlur(8))).enhance(0.6))
    tf = max(0.0, t - 0.3); f = Image.open(AA[min(len(AA) - 1, int(tf * 30))]).convert("RGB")
    g = seg(t, 0.0, 1.1); full = seg(t, 1.9, 3.0)
    fw0, fw1 = 120, 900
    fw = int(fw0 + (fw1 - fw0) * g); fh = int(f.height * fw / f.width)
    _, cam, _ = view(live(10.2), *ph(1150, 300), 1.15, 0.64); sx, sy = scr(ph(*SIGN), cam)
    x = int(sx + ((W - fw1) / 2 - sx) * g) if g < 1 else (W - fw1) // 2; y = int(sy + (700 - sy) * g) if g < 1 else 700
    if g < 1: x, y = int(x - fw / 2 * (1 - g)), int(y - fh / 2 * (1 - g))
    framed = bg.copy()
    framed = A2.glow(framed, x + fw // 2, y + fh // 2, int(fw * 0.6), (255, 214, 150), 0.6 * g)
    ff = f.resize((fw, fh), Image.LANCZOS)
    framed = TT.shadowed(framed, Image.merge("RGBA", [*ff.split(), rounded_mask(ff.size, int(24 * fw / fw1))]), x, y)
    ImageDraw.Draw(framed).rounded_rectangle([x - 3, y - 3, x + fw + 3, y + fh + 3], int(26 * fw / fw1), outline=(201, 154, 60), width=3)
    if full <= 0: return framed
    k = H / f.height; big = f.resize((int(f.width * k), H), Image.LANCZOS); bx = (big.width - W) // 2
    return Image.blend(framed, big.crop((bx, 0, bx + W, H)), full)

# ------------------------------------------------------------------ the cut: cut 18, then the avenue and the race film
CUT = list(v18.CUT)
CUT[-1] = (CUT[-1][0], CUT[-1][1], 0.6, CUT[-1][3])                       # the graph melts into the avenue
CUT += [
    (10.4, s_avenue, 0.5, [(0.6, 4.4, "Every champion needs a stage…"), (4.8, 10.6, "It's time to take on the best.")]),
    (5.6, s_film, 0.0, []),
]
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
    if k == len(CUT) - 1 and t > d - 0.8: img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease((t - (d - 0.8)) / 0.8))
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
        sh.save(M + "shots/v19_sheet.jpg", quality=85); print("total", TOTAL)
    elif cmd == "render":
        os.makedirs(OUT, exist_ok=True)
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
