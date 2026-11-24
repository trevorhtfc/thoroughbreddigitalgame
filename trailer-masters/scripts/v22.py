# Cut 22: the races. Cut 21 up to the banner avenue, then: the lights go out → before the off (three quiet courses:
# "Different courses. / Different conditions. / Different tests.") → the gates crash open → one surge across five
# courses (up the hill at Epsom, back to the stands at Goodwood, over the festival, the low head-on flicked across every
# course, Tattenham Corner, the turn in at Goodwood, behind the field at York, the crowds with the track in view) →
# "For on these storied grounds… greatness is earned." → the final race at Ascot (round the bend to the stand, the still
# head-on, the still camera at the line as they glide past in slow motion, gold confetti) → "History is waiting… / For its next
# chapter." → THOROUGHBRED.
# python3 v22.py render [k,..] | sheet [k,..] [fractions]
import sys, os, glob, math, random, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from kit import *
import v21, v15, look, confetti as CF, rain as RN
from v17 import seg

M = "/home/claude/mkt/"; OUT = M + "out22/main"; CLIPS = M + "frames/clips/"
_FR = {}
ZOOM = {"f_line": (1.3, 0.5, 0.5), "m_ascot_crowd": (1.2, 0.42, 0.42)}     # (zoom, centre x, centre y) for a tighter frame
def clip(name, i):
    fs = _FR.get(name) or sorted(glob.glob(CLIPS + name + "/*.jpg")); _FR[name] = fs
    im = Image.open(fs[max(0, min(len(fs) - 1, i))]).convert("RGB")
    z, cx, cy = ZOOM.get(name, (1.0, 0.5, 0.5)); w, h = im.width / z, im.height / z
    x0 = min(max(0, cx * im.width - w / 2), im.width - w); y0 = min(max(0, cy * im.height - h / 2), im.height - h)
    im = im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h)).filter(ImageFilter.UnsharpMask(1.2, 40, 2))
    if "rowley" in name: im = RN.rain(im, i / FPS)          # heavy ground: obviously foul weather
    return im

def reel(shots, t, xfade=0.0):
    """shots: (clip, seconds, first frame). Hard cuts, or a dissolve of xfade seconds into each next shot."""
    t0 = 0.0
    for k, (name, d, f0) in enumerate(shots):
        if t < t0 + d or k == len(shots) - 1:
            lt = t - t0; img = clip(name, f0 + int(lt * FPS))
            if xfade and k + 1 < len(shots) and lt > d - xfade:
                n2, _, g0 = shots[k + 1]
                img = Image.blend(img, clip(n2, g0 + int((lt - d) * FPS)), ease((lt - (d - xfade)) / xfade))
            return img, k, lt
        t0 += d

# ------------------------------------------------------------------ 16 the lights go out (cut 21's finale, up to black)
T_LIGHTS = 2.0
def s_lights(t): return v21.s_finale(min(t, 1.69)) if t < 1.7 else Image.new("RGB", (W, H), (0, 0, 0))

# ------------------------------------------------------------------ 17 before the off: three quiet courses
PRE = [("p_ascot_up", 2.4, 0), ("p_rowley_turf", 2.4, 0), ("p_epsom_stalls", 2.5, 0)]
T_PRE = sum(d for _, d, _ in PRE)
def s_pre(t):
    img, k, lt = reel(PRE, t, xfade=0.45)
    if t < 0.8: img = Image.blend(Image.new("RGB", img.size, (0, 0, 0)), img, ease(t / 0.8))
    return img

# ------------------------------------------------------------------ 18 the off, the surge, the final race
RACE = [("o_epsom_gates", 1.8, 0),
        ("m_epsom_hill", 1.8, 6), ("m_gw_back", 1.6, 4), ("m_epsom_fest", 1.6, 4), ("m_york_drone", 1.4, 4),
        ("low_rowley", 0.7, 4), ("low_ascot", 0.7, 4), ("low_york", 0.7, 4), ("low_goodwood", 0.7, 4), ("low_epsom", 0.7, 4),
        ("m_epsom_tatt", 1.8, 6), ("m_epsom_tatt_hi", 1.6, 4), ("m_gw_turn", 1.6, 4), ("m_york_behind", 1.5, 2),
        ("m_ascot_crowd", 1.4, 4), ("m_york_fest", 1.4, 4), ("m_gw_tent", 1.4, 4), ("m_rowley_terr", 1.6, 8), ("m_rowley_legs", 1.3, 4),
        ("f_flyby", 1.4, 10), ("f_bend", 2.0, 0), ("f_headon", 1.4, 20), ("f_duel", 0.9, 2), ("f_crowd", 0.7, 2), ("f_legs", 0.7, 2), ("f_heads", 0.9, 2)]
T_RACE = sum(d for _, d, _ in RACE)
CUTS = [sum(d for _, d, _ in RACE[:k]) for k in range(len(RACE))]
AT = {n: CUTS[k] for k, (n, _, _) in enumerate(RACE)}
CF.COLS[:] = [(231, 196, 108), (247, 236, 200), (207, 169, 85), (250, 246, 232), (190, 150, 70)]    # gold and cream only
def gold_confetti(img, t, alpha=1.0):
    return CF.confetti(img, t * 0.62, seed=7, n=120, alpha=alpha)
def s_race(t):
    img, k, lt = reel(RACE, t)
    if t < 0.4: img = Image.blend(img, Image.new("RGB", img.size, (255, 250, 240)), 0.9 * (1 - t / 0.4))     # boom
    if RACE[k][0].startswith('low_') and lt < 0.07: img = ImageEnhance.Brightness(img).enhance(1.35)                          # the flick
    if k >= RACE.index(('f_bend', 2.0, 0)) and lt < 0.06: img = ImageEnhance.Brightness(img).enhance(1.25)                         # the cuts quicken
    return img

# ------------------------------------------------------------------ 19 the photograph
LINE_F, P_SLOW, P_FREEZE, P_PRINT, P_RESULT = 18, 1.5, 0.4, 2.4, 1.7
T_PHOTO = P_SLOW + P_FREEZE + P_PRINT + P_RESULT
T_FREEZE = P_SLOW; T_PRINT = P_SLOW + P_FREEZE; T_RESULT = T_PRINT + P_PRINT
def toned(img):
    g = ImageEnhance.Contrast(img.convert("L")).enhance(1.3)
    return Image.merge("RGB", [g.point(lambda v: min(255, int(v * 1.02 + 6))), g.point(lambda v: int(v * 0.97 + 4)), g.point(lambda v: int(v * 0.88))])
def s_photo(t):
    if t < T_FREEZE:                               # slow, slower, to the line
        u = t / T_FREEZE; f = 5 + (LINE_F - 5) * (1 - (1 - u) ** 1.6); i = int(f)
        return Image.blend(clip("f_photo", i), clip("f_photo", min(LINE_F, i + 1)), f - i)
    img = clip("f_photo", LINE_F)
    if t < T_PRINT: return ImageEnhance.Brightness(img).enhance(1 - 0.15 * seg(t, T_FREEZE, T_PRINT))     # held: a breath
    lt = t - T_PRINT
    img = Image.blend(img, toned(img), seg(lt, 0, 0.25))
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(lay)
    a = seg(lt, 0.15, 0.45)
    dl.line([(W // 2, 0), (W // 2, H)], fill=(255, 255, 255, int(225 * a)), width=4)
    dl.rectangle([28, 28, W - 28, H - 28], outline=(255, 255, 255, int(200 * a)), width=6)
    b = seg(lt, 0.4, 0.75)
    dl.rectangle([28, 1480, W - 28, H - 28], fill=(14, 14, 12, int(235 * b)))
    tracked(dl, (W // 2, 1560), "PHOTOGRAPH", font("sans6", 70), (255, 255, 255, int(255 * b)), 0.42, "c")
    r = seg(t, T_RESULT, T_RESULT + 0.35)
    if r > 0:
        tracked(dl, (W // 2, 1672), "1ST  ·  PAPER KITE", font("sans6", 52), GOLD + (int(255 * r),), 0.22, "c")
        tracked(dl, (W // 2, 1752), "BY A NOSE", font("sans", 36), (226, 222, 210, int(255 * r)), 0.3, "c")
    img.paste(lay, (0, 0), lay)
    if lt < 0.2: img = Image.blend(img, Image.new("RGB", img.size, (255, 255, 255)), (1 - lt / 0.2) * 0.9)       # the shutter
    if 0 < t - T_RESULT < 0.25: img = Image.blend(img, Image.new("RGB", img.size, (255, 246, 222)), 0.35 * (1 - (t - T_RESULT) / 0.25))
    return img

# ------------------------------------------------------------------ 20 the winner: the roar and gold confetti
T_WIN = 2.2
def s_win(t):
    img = clip("f_after", int(t * FPS) + 8)
    return gold_confetti(img, t + 0.3)
T_RACE_ALL = T_RACE + T_PHOTO + T_WIN

# ------------------------------------------------------------------ 19 history is waiting… THOROUGHBRED
T_END = 7.0
def s_end(t):
    img = clip("f_after", int(T_WIN * FPS) + 8)
    img = gold_confetti(img, T_WIN + 0.3 + t, alpha=1 - seg(t, 0.5, 1.6))
    img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), 0.88 * seg(t, 0.0, 1.2))
    a = seg(t, 4.0, 5.0)
    if a > 0: img = look.lockup(img, 900, None, alpha=a, scale=1.05)
    return img

# ------------------------------------------------------------------ the cut
CUT = v21.CUT[:16] + [
    (T_LIGHTS, s_lights, 0.0, []),
    (T_PRE, s_pre, 0.0, [(0.6, 2.2, "Different courses."), (2.8, 4.6, "Different conditions."), (5.1, 7.0, "Different tests.")]),
    (T_RACE, s_race, 0.0, [(1.9, 3.4, "Of speed."), (3.7, 5.1, "Of courage."), (5.4, 6.9, "Of resolve."),
                           (AT["m_epsom_tatt"] + 0.1, AT["m_gw_turn"] - 0.1, "“Round the turn, pressed on every side—”"),
                           (AT["m_gw_turn"] + 0.1, AT["m_ascot_crowd"] - 0.1, "“A tremendous run—”"),
                           (AT["m_ascot_crowd"] + 0.2, AT["m_gw_tent"] + 0.1, "For on these storied grounds…"), (AT["m_gw_tent"] + 0.3, AT["m_rowley_legs"] + 0.2, "Greatness is earned."),
                           (AT["f_bend"] + 0.3, AT["f_headon"], "“They're racing towards the final furlong—”"),
                           (AT["f_headon"] + 0.1, AT["f_crowd"] + 0.2, "“Inside the final hundred yards—”"),
                           (AT["f_crowd"] + 0.3, T_RACE + 0.6, "“It's going to be very close…”")]),
    (T_PHOTO, s_photo, 0.0, []),
    (T_WIN, s_win, 0.0, []),
    (T_END, s_end, 0.0, [(0.6, 2.4, "History is waiting…"), (2.7, 4.2, "For its next chapter.")]),
]
COPY = {k: f"{M}out21/main/s{k:02d}.mp4" for k in range(16)}
STARTS = []; _acc = 0
for d, *_ in CUT: STARTS.append(_acc); _acc += d
TOTAL = _acc
v15.SUBS = [(STARTS[k] + a, STARTS[k] + b, s) for k, c in enumerate(CUT) for a, b, s in c[3]]

def frame(k, t):
    d, fn, xin, _ = CUT[k]
    img = fn(t)
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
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
        sh.save(M + "shots/v22_sheet.jpg", quality=85); print("total", TOTAL, [round(x, 2) for x in STARTS])
    elif cmd == "info":
        print("total", round(TOTAL, 2), "race", round(T_RACE, 2), [round(x, 2) for x in STARTS[16:]], [round(c, 2) for c in CUTS])
    elif cmd == "render":
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
