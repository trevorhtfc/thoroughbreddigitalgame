# Cut 18 (from 17): the card reveals slowed right down (the game's own action, frames 12-150, now about ten seconds,
# frames blended); no little cards in a strip: after the stud the card folds into the light, the light runs to Your
# Stables and Paper Kite joins your stables in full (big cards, the bronze simply there); then the light goes on to
# Tattersalls; after the sale Lantern Hill joins too; then Warren Hill and the growth graph.
# python3 v18.py render [k,..] | sheet [k,..] [fractions]
import sys, os, json, glob, math, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import v16, v17
from v17 import (cache, seg, clamp, card_at, stud_bg, tatts_bg, name_in_light, board_cam, to_scr, comet_scr, glow_poly_scr,
                 cam_x, chaikin, loop_from, trim_to, travel, FOLD, TIERS, CAM_ST, S_LOOP_R, SPOLY, TPOLY, J, K, T, GOLD_T, SILVER_T)
import look, story, mock_card as MC, mock_auc2 as A2, mock_auc_stab as AS, trans_jc_stud as TJ, v15

M = "/home/claude/mkt/"; OUT = M + "out18/main"

# ------------------------------------------------------------------ the reveals, slowly, as the game plays them
# filmed again in true slow motion (SPEED=0.6: every frame rendered by the game, the clock stepped 0.6 of a frame), so
# the action plays smoothly, frame by frame, with no blending; after it, the shimmer from the full-speed capture.
# filmed again with one virtual clock driving the card's timers, tweens and animations (film_reveal2.py), so it plays
# exactly at the game's own pace, frame for frame (about 17 s from the back of the card to the final shine)
REAL = {"reveal_gold_full": "rv2_gold", "reveal_silver_full": "rv2_silver"}
def frame_for(folder, t): return REAL[folder], min(599, int(t * 30))
def reveal(t, folder, bg, kicker, name, line, tint):
    img = bg.copy(); look.kicker_line(img, kicker, 150)
    ra = 0.2 + 0.8 * seg(t, 9.6, 10.8)
    img = ImageChops.add(img, Image.merge("RGB", [MC.rays(img.size, W // 2, 900, ra).point(lambda v, k=k: int(v * k)) for k in tint]))
    fo, i = frame_for(folder, t)
    c, pad = card_at(fo, i); img.paste(c.convert("RGB"), ((W - c.width) // 2, 250 - pad), c.split()[3])
    na = seg(t, 17.0, 17.6)
    if na > 0:
        y = 250 + AS.card_of(folder, 860).height + 40
        look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), name, font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=10, sh=200)
        look.kicker_line(img, line, y + 96, alpha=na, size=32)
    return img
REV = 18.2
def s_gold(t):
    img = reveal(t, "reveal_gold_full", stud_bg(), "THE NATIONAL STUD", "PAPER KITE", "GOLD · 2YO COLT", GOLD_T)
    if t < 0.6: img = Image.blend(A2.glow(img, 540, 940, 760, (255, 214, 140), 1.4), img, ease(t / 0.6))
    return img
def s_silver(t):
    img = reveal(t, "reveal_silver_full", tatts_bg(), "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT", SILVER_T)
    if t < 0.6: img = Image.blend(A2.glow(img, 540, 940, 760, (225, 232, 242), 1.3), img, ease(t / 0.6))
    return img

# ------------------------------------------------------------------ the routes
STUD_POLY = J["sites"]["stud"]
ST_ROUTE_RAW = J["trails"]["stud>tatts"][:-1] + J["trails"]["tatts>stables"]           # down the road, past the sale ring, into the yard
_r, _n = trim_to(ST_ROUTE_RAW, SPOLY); S_LOOP1 = loop_from(SPOLY, _n)
STUD_STABLES = TJ.resample(chaikin(_r + [S_LOOP1[0]], 3), 420); S_LOOP1_R = TJ.resample(chaikin(S_LOOP1, 2), 260)
_r, _n = trim_to(list(reversed(J["trails"]["tatts>stables"])), TPOLY); T_LOOP2 = loop_from(TPOLY, _n)
STABLES_TATTS = TJ.resample(chaikin(_r + [T_LOOP2[0]], 3), 200); T_LOOP2_R = TJ.resample(chaikin(T_LOOP2, 2), 260)
_r, _n = trim_to(J["trails"]["tatts>stables"], SPOLY); S_LOOP3 = loop_from(SPOLY, _n)
TATTS_STABLES = TJ.resample(chaikin(_r + [S_LOOP3[0]], 3), 160); S_LOOP3_R = TJ.resample(chaikin(S_LOOP3, 2), 260)
C_STUD = (cam_x(1192), 0, 1.0); C_TATTS = (cam_x(sum(p[0] for p in TPOLY) / len(TPOLY)), 0, 1.0)

# ------------------------------------------------------------------ the card folds into the light, which sets off
def s_fold(t, folder, bg, start_scr, tint):
    """The revealed card shrinks into a spark at the place on the map; the map comes back around it."""
    u = seg(t, 0.1, 1.1)
    img = Image.blend(bg, start_scr[1], ease((t - 0.3) / 0.8))
    c = AS.card_of(folder, 860); w = max(6, int(860 * (1 - u))); cc = c.resize((w, int(c.height * w / 860)), Image.LANCZOS)
    x0, y0 = (W - 860) // 2, 250; px, py = start_scr[0]
    cx = x0 + 430 + (px - (x0 + 430)) * u; cy = y0 + c.height / 2 + (py - (y0 + c.height / 2)) * u
    cc.putalpha(cc.split()[3].point(lambda v: int(v * (1 - 0.7 * u))))
    img = story.place(img, cc, int(cx - cc.width / 2), int(cy - cc.height / 2), 1.0)
    img = A2.glow(img, int(cx), int(cy), int(30 + 60 * u), tint, 0.4 + 0.8 * u)
    if u > 0.6: img = TJ.head(img, int(cx), int(cy))
    return img
def start_of(route, cam):
    img, c = board_cam(*cam); return (to_scr([route[0]], c)[0], img)
_ST = {}
def reveal_bg(folder, bg, kicker, name, line, tint, t):
    """The reveal's setting without the card (the card is drawn by the fold), its name fading away."""
    img = bg.copy(); look.kicker_line(img, kicker, 150)
    img = ImageChops.add(img, Image.merge("RGB", [MC.rays(img.size, W // 2, 900, 1.0).point(lambda v, k=k: int(v * k)) for k in tint]))
    na = 1 - seg(t, 0.0, 0.35)
    if na > 0:
        y = 250 + AS.card_of(folder, 860).height + 40
        look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), name, font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=10, sh=200)
        look.kicker_line(img, line, y + 96, alpha=na, size=32)
    return img
def fold_gold(t):
    if "g" not in _ST: _ST["g"] = start_of(STUD_STABLES, C_STUD)
    return s_fold(t, "reveal_gold_full", reveal_bg("reveal_gold_full", stud_bg(), "THE NATIONAL STUD", "PAPER KITE", "GOLD · 2YO COLT", GOLD_T, t), _ST["g"], (255, 214, 140))
def fold_silver(t):
    if "s" not in _ST: _ST["s"] = start_of(TATTS_STABLES, C_TATTS)
    return s_fold(t, "reveal_silver_full", reveal_bg("reveal_silver_full", tatts_bg(), "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT", SILVER_T, t), _ST["s"], (225, 232, 242))

def s_stud_to_stables(t):
    img, cam = travel(t, STUD_STABLES, S_LOOP1_R, (C_STUD, CAM_ST), 3.0, 1.1, 4.2, "YOUR STABLES", 860)
    return img
def s_stables_to_tatts(t):
    img, cam = travel(t, STABLES_TATTS, T_LOOP2_R, (CAM_ST, C_TATTS), 2.0, 1.1, 3.2, "TATTERSALLS", 720)
    return img
def s_tatts_to_stables(t):
    img, cam = travel(t, TATTS_STABLES, S_LOOP3_R, (C_TATTS, CAM_ST), 1.6, 1.45, 99, "", 0)
    return img

# ------------------------------------------------------------------ joining your stables: the cards in full
def layout():
    g = AS.card_of(FOLD[0], 460); s = AS.card_of(FOLD[1], 400)
    return {0: ((W - 460) // 2, 220, 460), 1: (70, 925, 400), 2: (W - 470, 925, 400)}, g.height, s.height
def yard_bg():
    img, cam = board_cam(*CAM_ST, dim=0.5); img = glow_poly_scr(img, to_scr(S_LOOP1_R, cam), 0.3)
    return ImageEnhance.Brightness(img.filter(ImageFilter.GaussianBlur(5))).enhance(0.75)
NAMES = ["PAPER KITE", "LANTERN HILL", "HEDGE SPARROW"]; SUBS = ["GOLD · 2YO", "SILVER · 2YO", "BRONZE · 3YO"]
def card_in_yard(img, i, u, a=1.0, named=1.0):
    L, gh, sh = layout(); x1, y1, w1 = L[i]
    s = 0.7 + 0.3 * ease(u); w = int(w1 * s)
    c = AS.card_of(FOLD[i], 860); c = c.resize((w, int(c.height * w / 860)), Image.LANCZOS)
    hgt = gh if i == 0 else sh
    x = x1 + (w1 - w) // 2; y = y1 + (hgt - c.height) // 2
    c.putalpha(c.split()[3].point(lambda v: int(v * a * ease(u))))
    img = story.place(img, c, x, y, 1.0, glow_col=T[TIERS[i]], glow=0.3 + 0.5 * (1 - ease(u)) * (u > 0))
    if named > 0:
        yy = y1 + hgt + 16
        look.shadowed_mask_paste(img, look.text_mask(img.size, (x1 + w1 // 2, yy), NAMES[i], font("sans6", 40 if i == 0 else 34), 0.12), Image.new("RGB", img.size, look.CREAM), named * a, blur=8, sh=200)
        look.kicker_line(img, SUBS[i], yy + (52 if i == 0 else 46), alpha=named * a, size=24)
    return img
def empty_stall(img, i, a=1.0):
    L, gh, sh = layout(); x1, y1, w1 = L[i]; hgt = gh if i == 0 else sh; rim = T[TIERS[i]]
    lay = img.copy(); d = ImageDraw.Draw(lay); x0, y0, x2, y2 = x1, y1, x1 + w1, y1 + hgt
    for k in range(int(x0), int(x2), 22): d.line([(k, y0), (min(x2, k + 11), y0)], fill=rim, width=3); d.line([(k, y2), (min(x2, k + 11), y2)], fill=rim, width=3)
    for k in range(int(y0), int(y2), 22): d.line([(x0, k), (x0, min(y2, k + 11))], fill=rim, width=3); d.line([(x2, k), (x2, min(y2, k + 11))], fill=rim, width=3)
    return Image.blend(img, lay, 0.6 * a)
def arrive(img, i, t, t0):
    """A card arriving out of the light: a spark at its place blooms into the card."""
    sp = seg(t, t0 - 0.5, t0); L, gh, sh = layout(); x1, y1, w1 = L[i]; hgt = gh if i == 0 else sh
    cx, cy = x1 + w1 // 2, y1 + hgt // 2
    if t < t0 + 0.4: img = A2.glow(img, cx, cy, int(40 + 300 * sp), (255, 220, 150) if i == 0 else (225, 232, 242), 0.6 + 0.8 * sp * (1 - seg(t, t0, t0 + 0.4)))
    return card_in_yard(img, i, seg(t, t0, t0 + 0.9), named=seg(t, t0 + 0.7, t0 + 1.2))
def s_join1(t):
    img = cache("yardbg3", yard_bg); look.kicker_line(img, "YOUR STABLES", 150, alpha=seg(t, 0, 0.5))
    img = card_in_yard(img, 2, 1.0, a=seg(t, 0, 0.6), named=seg(t, 0, 0.6))      # the bronze, simply there
    img = empty_stall(img, 1, seg(t, 0.2, 0.8))
    return arrive(img, 0, t, 0.8)
def s_join2(t):
    img = cache("yardbg3", yard_bg); look.kicker_line(img, "YOUR STABLES", 150, alpha=seg(t, 0, 0.5))
    img = card_in_yard(img, 2, 1.0, a=seg(t, 0, 0.6), named=seg(t, 0, 0.6))
    img = card_in_yard(img, 0, 1.0, a=seg(t, 0, 0.6), named=seg(t, 0, 0.6))
    img = empty_stall(img, 1, 1 - seg(t, 0.7, 1.0))
    return arrive(img, 1, t, 0.9)

# ------------------------------------------------------------------ the light from the yard to Warren Hill (as cut 17)
def s_warren(t): return v17.s_warren(t)

# ------------------------------------------------------------------ the cut
CUT = [
    (v17.T_END, v17.s_opening, 0.0, v17.CUT[0][3]),
    (7.0, v17.s_thread, 0.5, [(2.2, 6.9, "For generations, the great races have been planned here.")]),
    (3.2, v17.s_jc_push, 0.0, []),
    (7.0, v16.s_races, 0.0, [(0.5, 3.5, "Each one has crowned its champions…"), (3.9, 6.9, "…and each one is waiting for the next.")]),
    (7.6, v16.s_jc_stud, 0.0, [(0.5, 4.6, "Now it's time to write your chapter."), (6.7, 10.0, "Every champion is shaped by generations…")]),
    (12.0, v17.s_stud, 0.0, [(2.8, 4.8, "…their names written in the stud book…"), (5.2, 8.6, "…and the next one is yours to choose."), (9.0, 11.6, "Choose well…")]),
    (REV, s_gold, 0.0, []),
    (1.3, fold_gold, 0.0, []),
    (5.6, s_stud_to_stables, 0.5, [(0.6, 3.6, "Some champions you breed…")]),
    (4.2, s_join1, 0.5, [(0.8, 4.0, "Paper Kite joins your stables.")]),
    (6.0, s_stables_to_tatts, 0.5, [(0.4, 2.4, "…others you buy."), (3.0, 7.6, "For centuries, champions have changed hands at Tattersalls.")]),
    (7.2, v16.s_books, 0.5, [(1.7, 3.6, "Every horse in the sale has its page in the book…"), (3.8, 5.4, "…its pedigree, its promise…"), (5.6, 7.4, "Find the one the others have missed…")]),
    (13.4, v17.s_ring, 0.5, [(0.8, 11.0, "…then hold your nerve."), (11.5, 13.2, "Knocked down to you.")]),
    (REV, s_silver, 0.0, []),
    (1.3, fold_silver, 0.0, []),
    (3.0, s_tatts_to_stables, 0.5, [(0.3, 3.0, "A star, bought in the historic sale ring.")]),
    (5.0, s_join2, 0.5, [(0.9, 2.8, "Lantern Hill joins your stables."), (3.0, 5.0, "Three horses. Each with something to prove.")]),
    (11.0, s_warren, 0.5, [(5.2, 10.8, "Every morning, out on the Heath…")]),
    (5.8, v17.s_potential, 0.0, [(0.5, 5.2, "…until each one reaches its potential.")]),
]
STARTS = []; _acc = 0
for d, *_ in CUT: STARTS.append(_acc); _acc += d
TOTAL = _acc
v15.SUBS = [(STARTS[k] + a, STARTS[k] + b, s) for k, c in enumerate(CUT) for a, b, s in c[3]]

# warren starts from the stables camera, as before (v17.s_warren uses CAM_ST), with the yard melting into it
_NX = {}
def frame(k, t):
    d, fn, xin, _ = CUT[k]
    img = fn(t)
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    if xin and t > d - xin and k + 1 < len(CUT):
        if k not in _NX: _NX[k] = CUT[k + 1][1](0)
        img = Image.blend(img, _NX[k], ease((t - (d - xin)) / xin))
    if k == len(CUT) - 1 and t > d - 1.0: img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease((t - (d - 1.0)) / 1.0))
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
        ks = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else range(len(CUT))
        fr = [float(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else (0.08, 0.35, 0.62, 0.9)
        rows = [[frame(k, CUT[k][0] * f).resize((270, 480)) for f in fr] for k in ks]
        sh = Image.new("RGB", (len(fr) * 275, len(rows) * 485), (238, 234, 226))
        for r, row in enumerate(rows):
            for c, im in enumerate(row): sh.paste(im, (c * 275, r * 485))
        sh.save(M + "shots/v18_sheet.jpg", quality=85); print("total", TOTAL, [round(s, 1) for s in STARTS])
    elif cmd == "render":
        os.makedirs(OUT, exist_ok=True)
        ks = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else range(len(CUT))
        for k in ks: render_scene(k)
