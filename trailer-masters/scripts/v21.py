# Cut 21: the owner's cinematic script, start to end, with the gallery of legends.
# Opening (no title: the story's last word is THOROUGHBRED) → NEWMARKET gathers into the golden thread → the Jockey Club
# → the gallery of legends (paintings in order of history, the empty frame, the race cards flicking, the dive) → the
# thread to the stud → bloodlines and the pick → the gold reveal (silent, heartbeat) → the light straight on to
# Tattersalls (no first stables visit) → the books → the sale ring → the silver reveal → the light to the yard, where
# Paper Kite and Lantern Hill arrive beside Hedge Sparrow → Warren Hill → potential → the banner avenue → the lights
# go out → the stalls open → THOROUGHBRED.
# python3 v21.py render [k,..] | sheet [k,..] [fractions]
import sys, os, json, glob, math, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import v16, v17, v18, v19, v20
from v17 import seg, clamp, cache, name_in_light
import look, story, opening13, mock_auc2 as A2, mock_tatts as TT, trans_jc_stud as TJ, v15
import paint_races as PR

M = "/home/claude/mkt/"; OUT = M + "out21/main"

# ------------------------------------------------------------------ 0 the opening, without the title
def s_opening(t):
    img = opening13.opening_fold(t)
    if t < 1.0: img = Image.blend(Image.new("RGB", img.size, (0, 0, 0)), img, ease(t / 1.0))
    z = 1.045; w, h = W / z, H / z
    return img.resize((W, H), Image.BICUBIC, box=((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2))
T_OPEN = v17.T_END

# ------------------------------------------------------------------ 1 NEWMARKET gathers into the golden thread
def newmarket_layer():
    lay = Image.new("RGB", (W, H), (0, 0, 0))
    m = look.text_mask(lay.size, (W // 2, 250), "NEWMARKET", font("sans6", int(84 * 0.95)), 0.2)
    look.shadowed_mask_paste(lay, m, Image.new("RGB", lay.size, look.CREAM), 1.0, blur=14, sh=0)
    return lay
v17.lockup_layer = newmarket_layer
v17.s_opening = s_opening                 # the thread's first moment melts from this opening's last frame

# ------------------------------------------------------------------ 2 the gallery of legends, then the thread to the stud
GAL = PR.T_DIVE1 + 5.8
def s_gallery(t): return PR.frame(t)

# ------------------------------------------------------------------ 6 the light straight on to Tattersalls
def s_to_tatts(t):
    c0 = (v17.cam_x(1192), 0, 1.0); c1 = (v17.cam_x(sum(p[0] for p in v17.TPOLY) / len(v17.TPOLY)), 0, 1.0)
    img, cam = v17.travel(t, v17.T_ROUTE, v17.T_LOOP_R, (c0, c1), 3.0, 1.1, 4.2, "TATTERSALLS", 720, dock=None)
    return img

def _layout():
    g = v18.AS.card_of(v18.FOLD[0], 460); s = v18.AS.card_of(v18.FOLD[1], 400)
    return {0: ((W - 460) // 2, 200, 460), 1: (70, 975, 400), 2: (W - 470, 975, 400)}, g.height, s.height
v18.layout = _layout
# ------------------------------------------------------------------ 12 a stable takes shape: both arrive beside the bronze
def s_join(t):
    img = cache("yardbg3", v18.yard_bg); look.kicker_line(img, "YOUR STABLES", 150, alpha=seg(t, 0, 0.5))
    img = v18.card_in_yard(img, 2, 1.0, a=seg(t, 0, 0.6), named=seg(t, 0, 0.6))
    img = v18.arrive(img, 0, t, 0.8)
    img = v18.arrive(img, 1, t, 1.5)
    return img

# ------------------------------------------------------------------ 16 the lights go out, the stalls open, THOROUGHBRED
OFF = sorted(glob.glob(M + "frames/off/*.jpg"))
T_BLACK, T_BOOM, T_TITLE, T_FIN = 1.7, 3.2, 4.3, 8.0
def s_finale(t):
    if t < T_BOOM:
        src = v19.live(10.4 + min(t, 0.5))
        cx, cy = v19.ph(1150, 300); img, cam, box = v19.view(src, cx, cy, 1.15, 0.64)
        bright = ImageEnhance.Brightness(src.resize((W, H), Image.BICUBIC, box=box)).enhance(1.06)
        for i in range(len(v19.BAN)):        # the banners go out, one by one, from the far end back
            ti = 0.2 + 0.14 * (len(v19.BAN) - 1 - i)
            img = v19.lit(img, bright, cam, i, 1 - seg(t, ti, ti + 0.12))
        sx, sy = v19.scr(v19.ph(*v19.SIGN), cam)
        img = name_in_light(img, "TO THE RACES", W // 2, int(sy) - 150, 1.0, seg(t, 1.2, 1.5))
        return Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), seg(t, 1.3, T_BLACK))
    f = Image.open(OFF[min(len(OFF) - 1, int((t - T_BOOM) * 30))]).convert("RGB")
    if t > T_BOOM + len(OFF) / 30:            # hold the last moment, pushing in very gently
        z = 1 + 0.04 * seg(t, T_BOOM + len(OFF) / 30, T_FIN); w, h = W / z, H / z
        f = f.resize((W, H), Image.BICUBIC, box=((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2))
    fl = 1 - seg(t, T_BOOM, T_BOOM + 0.35)
    img = Image.blend(f, Image.new("RGB", f.size, (255, 250, 240)), 0.85 * fl)
    a = seg(t, T_TITLE, T_TITLE + 1.0)
    if a > 0:
        img = Image.blend(img, ImageEnhance.Brightness(img).enhance(0.45), 0.8 * a)
        img = look.lockup(img, 880, None, alpha=a, scale=1.05)
    return img

# ------------------------------------------------------------------ the cut: (seconds, scene, melt into the next, lines)
CUT = [
    (T_OPEN, s_opening, 0.0, [(1.2, 4.2, "Greatness is measured in moments."), (4.6, 7.6, "But it is made across generations."),
                              (8.0, 11.4, "Before the crowds gather… before the roar of the grandstands…"), (11.8, 14.2, "There is Newmarket."),
                              (14.6, 17.6, "The home of British racing.")]),
    (7.0, v17.s_thread, 0.5, []),
    (GAL, s_gallery, 0.0, [(0.4, 5.0, "For generations, the great races have made legends."), (5.4, 7.7, "“They're turning for home!”"),
                           (7.9, PR.T_EMPTY - 0.2, "“What a finish! An extraordinary finish!”"), (PR.T_EMPTY + 0.3, PR.T_FLICK0, "But history is still being written."),
                           (PR.T_FLICK0 + 0.2, PR.T_DIVE1 + 0.2, "And racing's greatest stages await their next champion."),
                           (PR.T_DIVE1 + 0.5, PR.T_DIVE1 + 3.2, "For every thoroughbred carries a legacy."),
                           (PR.T_DIVE1 + 3.5, GAL + 1.6, "A lineage stretching back through generations.")]),
    (12.0, v17.s_stud, 0.0, [(2.0, 4.8, "The strength of those who came before."), (5.2, 8.0, "The promise of those yet to come."),
                             (8.4, 10.2, "And somewhere, within those bloodlines…"), (10.4, 11.9, "The possibility of something extraordinary.")]),
    (v18.REV, v18.s_gold, 0.4, []),
    (1.3, v18.fold_gold, 0.0, []),
    (6.6, s_to_tatts, 0.5, [(0.2, 2.1, "Some you breed."), (2.4, 4.2, "Some you buy."),
                            (4.5, 8.6, "And for generations, the search for the extraordinary has led to Tattersalls.")]),
    (7.2, v16.s_books, 0.5, [(2.8, 5.0, "Where fortunes have changed hands…"), (5.3, 7.4, "And dreams of greatness have found their beginning.")]),
    (13.4, v20.s_ring, 0.5, [(0.6, 3.2, "For some, it is a question of pedigree."), (3.5, 6.0, "For others, a question of price."),
                             (6.3, 8.6, "But for those who dare to dream…"), (8.9, 11.0, "It is a question of what might be.")]),
    (v18.REV, v18.s_silver, 0.4, []),
    (1.3, v18.fold_silver, 0.0, []),
    (3.0, v18.s_tatts_to_stables, 0.5, [(0.3, 2.9, "From the stud and the sale ring…")]),
    (5.0, s_join, 0.5, [(0.7, 2.7, "A stable takes shape."), (3.0, 5.0, "And with it… a dream of greatness.")]),
    (11.0, v17.s_warren, 0.5, [(0.4, 2.8, "But promise alone is not enough."), (3.0, 5.2, "For greatness must be earned."),
                               (5.6, 8.2, "On the ancient gallops of Warren Hill…"), (8.5, 11.3, "Through dedication, patience, and the relentless pursuit of perfection…")]),
    (5.8, v17.s_potential, 0.6, [(1.2, 5.4, "Potential becomes purpose.")]),
    (10.4, v19.s_avenue, 0.0, [(0.5, 3.2, "And beyond the Heath…"), (3.6, 6.8, "The great stages of British racing await."),
                               (7.2, 10.4, "Where generations have chased immortality.")]),
    (T_FIN, s_finale, 0.0, [(0.2, 1.6, "History is waiting…"), (1.8, 3.1, "For its next chapter.")]),
]
COPY = {4: (M + "out20/main/s06.mp4"), 5: (M + "out20/main/s07.mp4"), 9: (M + "out20/main/s13.mp4"), 10: (M + "out20/main/s14.mp4")}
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
    os.makedirs(OUT, exist_ok=True)
    if k in COPY: shutil.copy(COPY[k], f"{OUT}/s{k:02d}.mp4"); print("scene", k, "copied", flush=True); return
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
        sh.save(M + "shots/v21_sheet.jpg", quality=85); print("total", TOTAL, [round(x, 2) for x in STARTS], [round(c[0], 2) for c in CUT])
    elif cmd == "render":
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
