# Cut 26 (owner, 19 Nov 13:58): a tighter hook (no literal pan); the gallery as it is; breeding simplified — the stud
# app clip played properly, the bloodline lines kept, no stallion carousel, a simple card reveal (a new compact card:
# portrait, rating, age, the tier's icon, no empty panel); the sale is just the app callout (no ring painting, no
# silver card); BUILD your stable in the yard with the three compact cards; Warren Hill, then TRAIN with the potential
# graph on an app screen; the races as cut 25.  python3 v26.py render [k,..] | sheet [k,..] | info
import sys, os, glob, json, math, shutil, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
from kit import *
import v25, v24, v22, v21, v20, v19, v18, v17, v16, v15, look, story, card2
from v17 import seg, clamp
M = "/home/claude/mkt/"; OUT = M + "out26/main"; A = M + "audio/"
MS, A2, MC, TJ = v17.MS, v17.A2, v17.MC, v17.TJ
words, zoomblur, framed, ui_at = v25.words, v25.zoomblur, v25.framed, v25.ui_at

# ------------------------------------------------------------------ app callouts (longer, the game's screen playing through)
def app_scene(bg_fn, key, verb, obj, dur, k0, k1, ywords=1560):
    def fn(t):
        base = ImageEnhance.Brightness(bg_fn().filter(ImageFilter.GaussianBlur(6))).enhance(0.5)
        img = framed(base.copy(), ui_at(key, t / dur, k0, k1), rise=30 * (1 - ease_out(min(1, t / 0.4))))
        img = words(img, verb, obj, ywords, t - 0.15)
        if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))
        if t > dur - 0.18: img = zoomblur(img, 0.7 * (t - (dur - 0.18)) / 0.18)
        return img
    return fn
T_BREED, T_BID = 3.4, 5.2
s_breed = app_scene(v16.stud_bg, "breed", "BREED", "your champion", T_BREED, 0.12, 0.86)
s_bid = app_scene(v16.tatts_bg, "bid", "BID", "for a star", T_BID, 0.02, 0.83)

# ------------------------------------------------------------------ the bloodlines, without the carousel
def s_stud2(t):
    """The family tree as before; then only the chosen stallion beside your mare, the lines joining, the spark."""
    to = t if t < 3.0 else 8.0 + (t - 3.0)                            # skip the carousel's travel
    img = v16.stud_bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    g3 = seg(to, 1.0, 2.4); fade = 0.45 * g3 + 0.15 * seg(to, 2.6, 3.4)
    t2 = MS.tree(img.copy(), 2); img = t2
    if g3 > 0:
        t3 = MS.tree(v16.stud_bg_k(), 3, fade_old=fade); img = t3 if g3 >= 1 else Image.blend(t2, t3, g3)
        if to < 3.0:
            st = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(st); off = int((to * 700) % 240)
            for k in range(9): d.line([(60 + k * 120, 200 + off), (60 + k * 120, 360 + off)], fill=(255, 210, 140), width=3)
            img = ImageChops.add(img, st.filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.5 * g3 * (1 - seg(to, 2.4, 3.0)))))
    dl = seg(t, 2.4, 3.0)
    img = story.light_path(img, [(300, 740), (300, 805)], dl, w=3); img = story.light_path(img, [(780, 740), (780, 805)], dl, w=3)
    ca = seg(t, 2.6, 3.2)
    if ca > 0:
        ch = seg(t, 3.4, 3.9)
        if t > 3.9: ch = 0.7 + 0.3 * (0.5 + 0.5 * math.cos((t - 3.9) * 2 * math.pi / 0.9))
        lay = img.copy(); c = MS.stallion_card(MS.STALLIONS[1], 330, a=1.0, chosen=ch > 0.5)
        lay = story.place(lay, c, 300 - 165, 820, 1.0, glow_col=(220, 160, 60), glow=0.8 * ch); lay = MS.mare(lay)
        img = Image.blend(img, lay, ca)
    jl = seg(to, 8.8, 10.2)
    if jl > 0:
        img = story.light_path(img, [(300, 1265), (300, 1320), (540, 1320), (540, 1360)], jl)
        img = story.light_path(img, [(785, 1265), (785, 1320), (540, 1320)], jl)
    sw = seg(to, 10.0, 11.4)
    if sw > 0:
        r = 40 + 60 * sw + 640 * seg(to, 11.2, 12.0); y = 1360 - int(420 * seg(to, 11.2, 12.0))
        img = A2.glow(img, 540, y, int(r), (255, 214, 140), 0.6 + 0.9 * seg(to, 11.0, 12.0))
    return img
T_STUD = 7.0

# ------------------------------------------------------------------ the simple reveal: back, flip, the card
CW = 700; CY = 230
GOLD_T = v18.GOLD_T
def card_frame(t, key, show_name=True):
    """0–0.9 s the back spins in; 0.9–1.4 the flip; then the card, a shine across it, the icon popping."""
    if t < 1.4:
        u = clamp((t - 0.9) / 0.5); ang = math.pi * ease(u)
        face = card2.back(CW) if ang < math.pi / 2 else card2.get(key, CW)
        sx = abs(math.cos(ang)); w = max(4, int(CW * sx))
        s = 0.86 + 0.14 * ease_out(min(1, t / 0.9))
        c = face.resize((max(4, int(w * s)), int(face.height * s)), Image.LANCZOS)
    else:
        c = card2.get(key, CW).copy()
        sh = seg(t, 1.5, 2.3)                                          # a shine sweeping across
        if 0 < sh < 1:
            lay = Image.new("L", c.size, 0); d = ImageDraw.Draw(lay); x = int(-300 + (c.width + 600) * sh)
            d.polygon([(x, 0), (x + 120, 0), (x - 280, c.height), (x - 400, c.height)], fill=120)
            lay = ImageChops.multiply(lay.filter(ImageFilter.GaussianBlur(30)), c.split()[3])
            c = Image.composite(Image.new("RGBA", c.size, (255, 248, 224, 255)), c, lay.point(lambda v: v))
    return c
def reveal_scene(bg_fn, kicker, key, name, line, tint, glow):
    def fn(t):
        img = bg_fn().copy(); look.kicker_line(img, kicker, 150)
        ra = 0.15 + 0.85 * seg(t, 1.0, 1.6)
        img = ImageChops.add(img, Image.merge("RGB", [MC.rays(img.size, W // 2, CY + 420, ra).point(lambda v, k=k: int(v * k)) for k in tint]))
        if 0.85 < t < 1.6: img = A2.glow(img, W // 2, CY + 420, int(380 + 300 * seg(t, 0.85, 1.2)), glow, 1.2 * (1 - seg(t, 1.1, 1.6)))
        c = card_frame(t, key)
        img = story.place(img, c, (W - c.width) // 2, CY + (card2.get(key, CW).height - c.height) // 2, 1.0)
        na = seg(t, 1.9, 2.5)
        if na > 0:
            y = CY + card2.get(key, CW).height + 70
            look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), name, font("sans6", 66), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=10, sh=200)
            look.kicker_line(img, line, y + 90, alpha=na, size=30)
        if t < 0.5: img = Image.blend(A2.glow(img, 540, 760, 760, glow, 1.4), img, ease(t / 0.5))
        return img
    return fn
T_REV = 3.6
s_gold = reveal_scene(v16.stud_bg, "THE NATIONAL STUD", "gold", "PAPER KITE", "GOLD · 2YO COLT", GOLD_T, (255, 214, 140))
def s_fold_gold(t):
    """The card shrinks into a spark at the stud, and the light sets off for Tattersalls."""
    if "g" not in v18._ST: v18._ST["g"] = v18.start_of(v18.STUD_STABLES, v18.C_STUD)
    (px, py), board = v18._ST["g"]
    bg = v16.stud_bg().copy(); bg = ImageChops.add(bg, Image.merge("RGB", [MC.rays(bg.size, W // 2, CY + 420, 1 - seg(t, 0, 0.5)).point(lambda v, k=k: int(v * k)) for k in GOLD_T]))
    u = seg(t, 0.05, 1.0)
    img = Image.blend(bg, board, ease((t - 0.25) / 0.75))
    c = card2.get("gold", CW); w = max(6, int(CW * (1 - u))); cc = c.resize((w, int(c.height * w / CW)), Image.LANCZOS)
    cx = W / 2 + (px - W / 2) * u; cy = CY + c.height / 2 + (py - (CY + c.height / 2)) * u
    cc.putalpha(cc.split()[3].point(lambda v: int(v * (1 - 0.7 * u))))
    img = story.place(img, cc, int(cx - cc.width / 2), int(cy - cc.height / 2), 1.0)
    img = A2.glow(img, int(cx), int(cy), int(30 + 60 * u), (255, 214, 140), 0.4 + 0.8 * u)
    if u > 0.6: img = TJ.head(img, int(cx), int(cy))
    return img
T_FOLD = 1.0

# ------------------------------------------------------------------ BUILD your stable: the three cards arrive in the yard
YW = [(400, (W - 400) // 2, 175), (330, 95, 690), (330, W - 95 - 330, 690)]
KEYS = ["gold", "silver", "bronze"]
T_BUILD = 4.4
def s_build(t):
    img = v17.cache("yardbg3", v18.yard_bg).copy(); look.kicker_line(img, "YOUR STABLES", 120, alpha=seg(t, 0, 0.4))
    for i, k in enumerate([2, 0, 1]):                                 # the bronze is already there; the gold, then the silver arrive
        t0 = [0.0, 0.5, 1.0][i]; u = seg(t, t0, t0 + 0.55)
        if u <= 0: continue
        w, x, y = YW[k]; s = 0.75 + 0.25 * ease_out(u); ww = int(w * s)
        c = card2.get(KEYS[k], w).resize((ww, int(card2.get(KEYS[k], w).height * s)), Image.LANCZOS)
        cx, cy = x + w // 2, y + card2.get(KEYS[k], w).height // 2
        img = story.place(img, c, cx - ww // 2, cy - c.height // 2 + int(40 * (1 - ease_out(u))), ease(u),
                          glow_col=card2.TIER[KEYS[k]][0], glow=0.5 * (1 - seg(t, t0 + 0.4, t0 + 1.2)))
    img = words(img, "BUILD", "your stable", 1440, t - 1.6)
    if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))
    if t > T_BUILD - 0.18: img = zoomblur(img, 0.7 * (t - (T_BUILD - 0.18)) / 0.18)
    return img

# ------------------------------------------------------------------ TRAIN: the potential graph on the game's screen
T_TRAIN = 4.4
APP_G, APP_BG = (54, 90, 82), (244, 239, 225)
def potential_screen(t, w=760, h=1180):
    """An app screen in the game's style: green header (YOUR STRING · Outlook), the three lines rising, the faces."""
    s = Image.new("RGB", (w, h), APP_BG); d = ImageDraw.Draw(s)
    d.rectangle([0, 0, w, 170], fill=APP_G)
    d.text((40, 52), "YOUR STRING", font=font("sans6", 26), fill=(214, 196, 150))
    d.text((40, 88), "Outlook", font=font("serif", 56), fill=(246, 240, 226))
    X = [190, 380, 570]; Y0, Y1 = 900, 320; lo, hi = 102, 124
    yv = lambda r: Y0 - (r - lo) / (hi - lo) * (Y0 - Y1)
    for k, x in enumerate(X):
        d.line([(x, Y1 - 40), (x, Y0 + 20)], fill=(214, 208, 192), width=2)
        d.text((x, Y0 + 56), ["2YO", "3YO", "4YO"][k], font=font("sans6", 30), fill=(110, 106, 96), anchor="mm")
    T = {"gold": (198, 152, 52), "silver": (150, 156, 168), "bronze": (176, 110, 58)}
    for j, (tier, pn, name, rs, peak) in enumerate([("gold", 2, "PAPER KITE", [120, 122, 121], 1), ("silver", 4, "LANTERN HILL", [116, 119, 118], 1), ("bronze", 8, "HEDGE SPARROW", [104, 109, 115], 2)]):
        u = seg(t, 0.4 + j * 0.2, 2.4 + j * 0.2); pts = [(X[k], yv(r)) for k, r in enumerate(rs)]; fine = []
        for k in range(2):
            for q in range(20):
                v = q / 20; e = v * v * (3 - 2 * v); fine.append((pts[k][0] + (pts[k + 1][0] - pts[k][0]) * v, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * e))
        fine.append(pts[-1]); n = int(u * (len(fine) - 1)) + 1
        if u > 0 and n >= 2: d.line(fine[:n], fill=T[tier], width=8, joint="curve")
        if u >= peak / 2 - 0.001:
            sx, sy = pts[peak]; R = 18
            st = [(sx + (R if i % 2 == 0 else R * 0.42) * math.cos(-math.pi / 2 + i * math.pi / 5), sy + (R if i % 2 == 0 else R * 0.42) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)]
            d.polygon(st, fill=T[tier]); d.text((sx + 26, sy - 46), str(rs[peak]), font=font("sans6", 30), fill=T[tier])
        x = 130 + j * 250; p = story.portrait(pn, 96)
        bgc = Image.new("RGB", (110, 110), (226, 220, 204)); s.paste(bgc, (x - 55, 990)); s.paste(p.convert("RGB"), (x - 48, 997), p.split()[3])
        d.text((x, 1130), name, font=font("sans6", 22), fill=T[tier], anchor="mm")
    return s
def s_train(t):
    base = ImageEnhance.Brightness(v17.s_warren(10.9).filter(ImageFilter.GaussianBlur(6))).enhance(0.5)
    img = framed(base.copy(), potential_screen(t), rise=30 * (1 - ease_out(min(1, t / 0.4))))
    img = words(img, "TRAIN", "your string", 1560, t - 0.15)
    if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))
    if t > T_TRAIN - 0.18: img = zoomblur(img, 0.7 * (t - (T_TRAIN - 0.18)) / 0.18)
    return img

# ------------------------------------------------------------------ the empty frame: NOW it's your turn
def framed_words(img, verb, obj, y, t, alpha=1.0):
    """Big words without the dark band: the verb slams in, the gold line rises after it."""
    a = seg(t, 0.0, 0.16) * alpha; b = seg(t, 0.14, 0.34) * alpha
    if a > 0:
        fv = font("sans6", 210); s = 1.0 + 0.35 * (1 - ease_out(seg(t, 0.0, 0.16)))
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.text((W // 2 + 6, y + 8), verb, font=fv, fill=(0, 0, 0, 140), anchor="ms"); d.text((W // 2, y), verb, font=fv, fill=(246, 240, 226, 255), anchor="ms")
        if s > 1.001:
            lay = lay.resize((int(W * s), int(H * s)), Image.BICUBIC); ox, oy = (lay.width - W) // 2, int((lay.height - H) * y / H)
            lay = lay.crop((ox, oy, ox + W, oy + H)).filter(ImageFilter.GaussianBlur(6 * (1 - seg(t, 0.0, 0.16))))
        lay.putalpha(lay.split()[3].point(lambda v: int(v * a))); img.paste(lay, (0, 0), lay)
    if b > 0:
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.text((W // 2, y + 120 + int(30 * (1 - ease_out(seg(t, 0.14, 0.34))))), obj, font=font("italic", 110), fill=GOLD_LT + (int(255 * b),), anchor="ms")
        img.paste(lay, (0, 0), lay)
    return img
# ------------------------------------------------------------------ THE OPENING (owner, 20 Nov 00:20)
# "Newmarket. The home of British racing." / the paintings with fragments of commentary / "Generations of legends." /
# "Centuries of history." / "Now, your chapter awaits." / a big bass hit, a pause, then THOROUGHBRED.
import opening13
opening13.END = opening13.START                              # owner, 20 Nov 11:15: the fold-out stays centred (it used to drift left as it landed)
CAM0 = (800.0, 100.0, 1.12)                                  # where the centred fold-out lands on the board (matched to its last frame)
T_TXT = 3.5                                                 # NEWMARKET lands with the narrator
T_PUSH0, T_BOOM1, T_NM = 1.9, 4.70, 6.6
T_DROP = T_BOOM1 + 0.65                                              # the word has been said: the hit, then the title is left to stand                      # the camera starts towards the Jockey Club; the boom and THOROUGHBRED; the scene's length
def nm_layer():
    lay = Image.new("RGB", (W, H), (0, 0, 0))
    m = look.text_mask(lay.size, (W // 2, 640), "NEWMARKET", font("sans6", 112), 0.2)
    look.shadowed_mask_paste(lay, m, Image.new("RGB", lay.size, look.CREAM), 1.0, blur=16, sh=0); return lay
def s_fold(t):
    img = v21.s_opening(t * 1.56); a = seg(t, T_TXT, T_TXT + 0.3)
    if t > T_TXT - 0.2:
        img = ImageEnhance.Brightness(img).enhance(1 - 0.45 * seg(t, T_TXT - 0.2, T_TXT + 0.7))
        if a > 0: img = ImageChops.add(img, v17.cache("nm_lockup", nm_layer).point(lambda v: int(v * a)))
    return img
def _jc_xy():
    p = v17.JPOLY; return sum(q[0] for q in p) / len(p) * v17.K, sum(q[1] for q in p) / len(p) * v17.K
def cam_jc(z):
    """The camera with the Jockey Club held at the same place on the screen, at zoom z."""
    jx, jy = _jc_xy(); return (jx - W / z / 2, jy - H / z * 0.56, z)
def s_newmarket(t):
    """NEWMARKET fades as the camera moves towards the Jockey Club; "And home, to the… Thoroughbred": the gold title
    writes itself as he says it (owner, 21 Nov: no boom and no pause any more)."""
    camj = cam_jc(1.75)
    u = ease(clamp((t - T_PUSH0) / (T_DROP - T_PUSH0)))
    cam0 = tuple(a + (b - a) * u for a, b in zip(CAM0, camj)); k = ease(seg(t, T_BOOM1 - 0.5, T_BOOM1 + 0.6)); kb = ease(seg(t, T_BOOM1 + 0.3, T_DROP))
    img, cam = v17.board_cam(*cam0, dim=(0.55 - 0.43 * k) * (1 - kb))          # owner, 21 Nov 09:41: the pause is on black, after he has said the title
    ta = 1 - seg(t, 2.7, 3.2)                                          # NEWMARKET stays until "…British racing" is said
    if ta > 0: img = ImageChops.add(img, v17.cache("nm_lockup", nm_layer).point(lambda v: int(v * ta)))
    w = seg(t, T_BOOM1, T_BOOM1 + 0.6)
    full = lambda: gold_name(Image.new("RGB", (W, H), (0, 0, 0)), "THOROUGHBRED", W // 2, 880, 100, 1.0)
    if w >= 1:
        img = ImageChops.add(img, v17.cache("tb_gold", full))
        p = math.exp(-max(0.0, t - T_DROP) * 3.2) if t >= T_DROP else 0.0                         # on the hit the name flares, then settles
        if p > 0.03: img = ImageChops.add(img, v17.cache("tb_gold_glow", lambda: v17.cache("tb_gold", full).filter(ImageFilter.GaussianBlur(14))).point(lambda v: int(min(255, v * 1.5 * p))))
    elif w > 0: img = ImageChops.add(img, gold_name(Image.new("RGB", (W, H), (0, 0, 0)), "THOROUGHBRED", W // 2, 880, 100, w))
    return img
# owner, 20 Nov 20:46: "the pacing of the Jockey Club bit is all off… all just chopping and not organic". Now one
# continuous move: the camera keeps drifting in on the Jockey Club; the gold title gathers into the light, which takes
# its time to the club, goes round it and writes its name; the map then softens behind as the paintings glide past.
T_JC = 5.05
J_G0, J_G1, J_RUN1, J_LAP1, J_NAME1, J_SOFT0 = 0.15, 0.75, 2.2, 3.0, 3.75, 4.5
def s_jc_raw(t):
    z = 1.75 + 0.12 * ease(clamp(t / T_JC)); cam0 = cam_jc(z); K = v17.K
    img, cam = v17.board_cam(*cam0, dim=0.55 * ease(seg(t, 0.25, 1.7)))           # the map comes back up out of the black
    lay = v17.cache("tb_gold", lambda: gold_name(Image.new("RGB", (W, H), (0, 0, 0)), "THOROUGHBRED", W // 2, 880, 100, 1.0))
    bb = lay.convert("L").point(lambda v: 255 if v > 8 else 0).getbbox(); g = seg(t, J_G0, J_G1); b = bb[2] - (bb[2] - bb[0]) * g
    if b > bb[0] + 2:                                                     # the title gathers, right to left, into the light
        cut = lay.copy(); ImageDraw.Draw(cut).rectangle([int(b), 0, W, H], fill=(0, 0, 0)); img = ImageChops.add(img, cut)
    hy = (bb[1] + bb[3]) // 2
    if J_G0 <= t < J_G1: return TJ.head(img, int(b), hy)
    jl = v17.loop_from(v17.JPOLY, (680, 580))
    sx, sy = bb[0], hy; start_b = ((sx / cam[2] + cam[0]) / K, (sy / cam[2] + cam[1]) / K)
    route = TJ.resample(v17.chaikin([start_b, (start_b[0] + 25, (start_b[1] + jl[0][1]) / 2), (jl[0][0] - 20, jl[0][1] - 45), jl[0]], 3), 220)
    sp = v17.to_scr(jl, cam); top = min(p[1] for p in sp)
    if t < J_RUN1:
        v = ease((t - J_G1) / (J_RUN1 - J_G1)); n = max(2, int(v * (len(route) - 1)) + 1); img = v17.comet_scr(img, v17.to_scr(route[:n], cam))
    elif t < J_LAP1:
        loop = TJ.resample(jl, 180); v = (t - J_RUN1) / (J_LAP1 - J_RUN1); n = max(2, int(v * (len(loop) - 1)) + 1)
        img = v17.glow_poly_scr(img, sp, 0.6 * v); img = v17.comet_scr(img, v17.to_scr(loop[:n], cam), tail=70)
    else:
        img = v17.glow_poly_scr(img, sp, 0.6)
        w = seg(t, J_LAP1, J_NAME1); ny = int(top) - 150; img = v17.name_in_light(img, "THE JOCKEY CLUB", W // 2, ny, w)
        if w < 1: img = TJ.head(img, int(W // 2 - 400 + 800 * w), ny + 40)
    return img
_JCC = {}
def s_jc(t):
    img = with_cards(s_jc_raw, C_JC)(t)
    s_ = seg(t, J_SOFT0, T_JC)                                           # the map softens and dims into the gallery's backdrop
    if s_ > 0: img = Image.blend(img, gal_bg(), ease(s_))
    return img
def gal_bg():
    if "bg" not in _JCC: _JCC["bg"] = ImageEnhance.Brightness(with_cards(s_jc_raw, C_JC)(T_JC).filter(ImageFilter.GaussianBlur(12))).enhance(0.42)
    return _JCC["bg"]

# ------------------------------------------------------------------ the gallery: five paintings, the empty frame, the hit, THOROUGHBRED
GK = 1.7
PRm = v21.PR
RACES = [("p1", "The Derby", "EPSOM DOWNS", 1780), ("p2", "Gold Cup", "ROYAL ASCOT", 1807), ("p5", "2000 Guineas Stakes", "NEWMARKET", 1809),
         ("p6", "Juddmonte International", "YORK", 1972)]            # owner, 21 Nov 01:39: one painting out; the galloping picture (was the Sussex Stakes) takes the first place
P_GAL, C_GAL0, A_GAL, SP_GAL = 1.95, 1.4, 0.72, 880                 # a painting every 1.95 s, the first in the middle at 1.4 s; slows to 28% as each passes
CEN = [C_GAL0 + i * P_GAL for i in range(len(RACES))]
T_WORDS = CEN[-1] + 1.05                                               # the big words, as the last painting glides away
AR = CEN + [T_WORDS]
T_PAINT = T_WORDS + 4.1                                                         # the paintings give way to the thread leaving for the stud
SL = 0.32
T_D0, T_BOOM = 12.3, 13.0                                              # the push into the frame; black, and the hit
T_TI, T_TE = 13.9, 16.2                                                # THOROUGHBRED comes up after the pause; the thread leaves for the stud
GT = 1.1; T_TAIL = 4.35                                                  # the thread to the stud: slower, then its name held
T_GAL = T_PAINT + T_TAIL
CARD_Y = PRm.CARD_Y
def gpos(t):
    u = (t - C_GAL0) / P_GAL; return u - A_GAL / (2 * math.pi) * math.sin(2 * math.pi * u)
_SRCP = {}
def _pair(img, i, x_off, t):
    """A painting in its gilt frame, pushing in very slowly while it is on screen; the race's name beneath."""
    key, name, course, year = RACES[i]
    if key not in _SRCP: _SRCP[key] = Image.open(M + f"paint/{key}.png").convert("RGB")
    src = _SRCP[key]; w = 760 if src.width >= src.height else 470; h = int(w * src.height / src.width)
    z = 1 + 0.06 * clamp((t - CEN[i] + 1.4) / 2.8)
    bw, bh = src.width / z, src.height / z; x0 = (src.width - bw) * 0.5; y0 = (src.height - bh) * 0.55
    fr = PRm.PR.gilt(src.resize((w, h), Image.BILINEAR, box=(x0, y0, x0 + bw, y0 + bh)))
    x = W // 2 - fr.width // 2 + int(x_off); y = 330 + (620 - fr.height) // 2 if fr.height < 640 else 300
    img = PRm.TT.shadowed(img, fr.convert("RGBA"), x, y, op=200)
    a = max(0.0, 1 - abs(x_off) / 400)
    if a > 0:
        m = look.text_mask(img.size, (W // 2 + int(x_off), CARD_Y + 10), name, font("serif", 70), 0)
        look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.CREAM), a)
        look.kicker_line(img, f"{course}  ·  FIRST RUN {year}", CARD_Y + 110, alpha=a, size=28)
    return img
def frame_words(img, t, alpha=1.0):
    """After the paintings, in the big action type: NOW, then THE NEXT GENERATION / IS YOURS TO SHAPE (as the narrator says it)."""
    img = words(img, "NOW", "", 900, t)
    for k, (txt, y) in enumerate((("THE NEXT GENERATION", 1040), ("IS YOURS TO SHAPE", 1150))):
        t0 = 0.95 + 0.22 * k; b = seg(t, t0, t0 + 0.3) * alpha
        if b <= 0: continue
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay); yy = y + int(26 * (1 - ease_out(seg(t, t0, t0 + 0.3)))); f = font("sans6", 88)
        d.text((W // 2 + 4, yy + 5), txt, font=f, fill=(0, 0, 0, 130), anchor="ms"); d.text((W // 2, yy), txt, font=f, fill=(246, 240, 226, 255), anchor="ms")
        lay.putalpha(lay.split()[3].point(lambda v: int(v * b))); img.paste(lay, (0, 0), lay)
    return img
def gold_name(img, text, cx, cy, size, u, track=0.16):
    """A name written in gold light, left to right: the same light as the place names, a touch more golden."""
    if u <= 0: return img
    m = look.text_mask(img.size, (cx, cy), text, font("sans6", size), track); bb = m.getbbox(); b = bb[0] + (bb[2] - bb[0]) * u
    m2 = m.copy(); ImageDraw.Draw(m2).rectangle([b, 0, W, H], fill=0)
    glow = m2.filter(ImageFilter.GaussianBlur(16))
    img = ImageChops.add(img, Image.merge("RGB", [glow.point(lambda v, k=k: int(v * k)) for k in (1.0, 0.70, 0.28)]))
    img.paste(Image.new("RGB", img.size, (255, 226, 150)), (0, 0), m2)
    if u < 1: img = TJ.head(img, int(b), cy + 44)
    return img
def gal_frame(t):
    img = gal_bg().copy(); look.kicker_line(img, "THE JOCKEY CLUB", 150, alpha=ease(min(1, t / 0.6)))
    p = gpos(t); fa = ease(clamp(t / 0.5))
    for i in range(len(RACES)):
        xo = (i - p) * SP_GAL
        if abs(xo) > W * 1.05: continue
        if fa < 1:
            lay = _pair(img.copy(), i, xo, t); img = Image.blend(img, lay, fa)
        else: img = _pair(img, i, xo, t)
    if t > T_WORDS - 0.15: img = frame_words(img, t - T_WORDS + 0.15)
    return img
def title_card(a, board=0.0):
    img = Image.new("RGB", (W, H), (0, 0, 0))
    if board > 0: img = Image.blend(img, ImageEnhance.Brightness(TJ.frame(1.8)).enhance(0.5), board)
    return gold_name(img, "THOROUGHBRED", W // 2, 880, 100, a) if a > 0 else img
def s_gallery2(t):
    if t >= T_PAINT: return TJ.frame(min(5.7, 1.8 + (t - T_PAINT) * GT))      # the golden thread leaves the Jockey Club for the stud
    img = gal_frame(t)
    if t > T_PAINT - 0.6: img = Image.blend(img, TJ.frame(1.8), ease((t - (T_PAINT - 0.6)) / 0.6))
    return img

# ------------------------------------------------------------------ BREED / BUY / TRAIN (owner's notes of 20 Nov 10:41)
# BREED is now a simplified stud screen drawn here in the game's manner, with portraits on the cards (the real screen
# has none): your mares, tap one, the stallions come up, scroll a row, tap one, Breed.  Then the breeding tree.
v20.HORSE.update({
    "Cedar Verse": ("M", "Sprint", "can run sprint to mile", "S-Line | LW", "", "Good, Quicker, Quick", 4, "Peaks 2YO"),
    "Moss Pilot": ("M", "Middle distance", "can run mile to staying", "D-Line | IS", "", "Softer, Good", 3, "Peaks 3YO"),
    "Corn Queen": ("M", "Mile", "can run sprint to mile", "P-Line | AR", "", "Good, Quicker", 3, "Peaks 2YO"),
    "Silver Knight": ("S", "Mile", "can run sprint to middle distance", "S-Line | GA", "Peaks 3YO", "Good, Quicker", 5, "£200,000"),
    "Kestrel Melody": ("S", "Staying", "can run middle distance to staying", "D-Line | AC", "Peaks 4YO", "Softer, Good", 5, "£200,000")})
MARES = [("Clover Tide", 6), ("Cedar Verse", 7), ("Moss Pilot", 10), ("Corn Queen", 12)]
SIRES = [("Barley Comet", 3), ("Bonny Ridge", 11), ("Fern Tower", 1), ("Juniper Monarch", 9), ("Silver Knight", 5), ("Kestrel Melody", 7)]
PW, PH = 760, 1180; CWD = 340; CHT = int(CWD * 1.32); GX = (PW - 2 * CWD - 24) // 2; APP_BG = (238, 234, 225); TEAL = (42, 95, 116); GREEN = (31, 79, 58)
def _hdr():
    return v17.cache("stud_hdr", lambda: Image.open(v25._frames("u3_stud")[0]).convert("RGB").crop((0, 0, 1800, 622)).resize((PW, int(622 * PW / 1800)), Image.LANCZOS))
def _label(d, y, text, col): tracked(d, (GX + 4, y), text, font("sans6", 26), col + (255,), 0.14, "l")
T_BREED = 5.2
B_TAP1, B_SW, B_SC0, B_SC1, B_TAP2, B_TAP3 = 1.05, 1.35, 2.3, 3.2, 3.6, 4.55
def stud_screen(t):
    hd = _hdr(); im = Image.new("RGBA", (PW, PH), APP_BG + (255,)); d = ImageDraw.Draw(im); top = hd.height
    u = ease(clamp((t - B_SW) / 0.55))                                       # 0: your mares; 1: breeding Clover Tide, the stallions
    if u < 1:                                                               # your mares, two by two
        lay = Image.new("RGBA", (PW, PH), (0, 0, 0, 0)); dl = ImageDraw.Draw(lay); _label(dl, top + 30, "YOUR MARES", TEAL)
        for i, m in enumerate(MARES):
            a = ease_out(clamp((t - 0.12 * i) / 0.35)); x = GX + (i % 2) * (CWD + 24); y = top + 78 + (i // 2) * (CHT + 22) + int(30 * (1 - a))
            if i == 0 and u > 0: continue
            c = v20.horse_card(m, CWD, chosen=(i == 0 and t > B_TAP1 + 0.1)).copy(); c.putalpha(c.split()[3].point(lambda v: int(v * a)))
            lay.alpha_composite(c, (x, y))
        lay.putalpha(lay.split()[3].point(lambda v: int(v * (1 - u)))); im.alpha_composite(lay)
    if u > 0:                                                               # the stallions come up; they scroll a row
        sc = (CHT + 22) * ease(clamp((t - B_SC0) / (B_SC1 - B_SC0))); y0 = top + 330 + int(260 * (1 - u))
        lay = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        for i, sr in enumerate(SIRES):
            x = GX + (i % 2) * (CWD + 24); y = int(y0 + 48 + (i // 2) * (CHT + 22) - sc)
            if y > PH or y + CHT < top + 300: continue
            lay.alpha_composite(v20.horse_card(sr, CWD, chosen=(i == 2 and t > B_TAP2 + 0.1)), (x, y))
        clip = Image.new("L", (PW, PH), 0); ImageDraw.Draw(clip).rectangle([0, top + 316, PW, PH], fill=int(255 * u))
        lay.putalpha(ImageChops.multiply(lay.split()[3], clip)); im.alpha_composite(lay); d = ImageDraw.Draw(im)
        d.rectangle([0, top, PW, top + 316], fill=APP_BG + (255,)); _label(d, top + 276, "STALLIONS", GREEN)
    # the chosen mare: full size among the mares, then small beside "Breeding Clover Tide"
    if t > 0:
        w = int(CWD + (150 - CWD) * u); c = v20.horse_card(MARES[0], CWD, chosen=t > B_TAP1 + 0.1)
        c = c.resize((w, int(c.height * w / c.width)), Image.LANCZOS) if w != CWD else c
        a = ease_out(clamp(t / 0.35)); c = c.copy(); c.putalpha(c.split()[3].point(lambda v: int(v * a)))
        im.alpha_composite(c, (GX, int(top + 78 + (top + 62 - (top + 78)) * u + 30 * (1 - a) * (1 - u))))
    if u > 0:
        lay = Image.new("RGBA", (PW, PH), (0, 0, 0, 0)); dl = ImageDraw.Draw(lay); _label(dl, top + 22, "BREEDING", TEAL)
        dl.text((GX + 176, top + 92), "Clover Tide", font=font("serif", 54), fill=(36, 44, 40, 255)); dl.text((GX + 178, top + 164), "Tap a stallion to breed her", font=font("read", 26), fill=(107, 106, 96, 255))
        lay.putalpha(lay.split()[3].point(lambda v: int(v * u))); im.alpha_composite(lay)
    im.paste(hd, (0, 0))
    bar = ease_out(clamp((t - B_TAP2 - 0.15) / 0.35))                      # the pairing and the Breed button slide up
    if bar > 0:
        y = PH - int(170 * bar); d = ImageDraw.Draw(im); d.rectangle([0, y, PW, PH], fill=(26, 50, 44, 255))
        tracked(d, (30, y + 36), "FERN TOWER  ×  CLOVER TIDE", font("sans6", 25), (246, 240, 226, 255), 0.06, "l")
        d.text((30, y + 84), "Stud fee £125,000", font=font("read", 26), fill=(200, 205, 196, 255))
        hot = t > B_TAP3 + 0.08; d.rounded_rectangle([PW - 216, y + 44, PW - 30, y + 126], 14, fill=((240, 206, 120) if hot else (214, 176, 92)) + (255,))
        d.text((PW - 123, y + 86), "Breed", font=font("sans6", 36), fill=(36, 44, 40, 255), anchor="mm")
    return im.convert("RGB")
def ripple(img, x, y, u):
    if not 0 < u < 1: return img
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay); r = 18 + 70 * ease_out(u); a = int(230 * (1 - u))
    d.ellipse([x - r, y - r, x + r, y + r], outline=(255, 226, 150, a), width=7); d.ellipse([x - 16, y - 16, x + 16, y + 16], fill=(255, 240, 200, int(a * 0.9)))
    img.paste(lay, (0, 0), lay); return img
YWORD = 1540                                                            # the big words sit a little higher, so the narrator's subtitle fits under them
def s_breed(t):
    base = ImageEnhance.Brightness(v16.stud_bg().filter(ImageFilter.GaussianBlur(6))).enhance(0.5)
    img = framed(base.copy(), stud_screen(t), rise=30 * (1 - ease_out(min(1, t / 0.4)))); ox, oy = (W - PW) // 2, 150; top = _hdr().height
    for tt, x, y in ((B_TAP1, GX + CWD // 2, top + 78 + CHT // 2), (B_TAP2, GX + CWD // 2, top + 378 + CHT // 2), (B_TAP3, PW - 123, PH - 84)):
        img = ripple(img, ox + x, oy + y, (t - tt) / 0.5)
    img = words(img, "BREED", "", YWORD, t - 0.15)
    if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))
    if t > T_BREED - 0.18: img = zoomblur(img, 0.7 * (t - (T_BREED - 0.18)) / 0.18)
    return img
T_BID = 2.7; K_BID0, K_BID1 = 0.47, 0.83; T_GAVEL = (0.776 - K_BID0) / (K_BID1 - K_BID0) * T_BID      # the app joined with the bidding under way
s_buy = app_scene(v16.tatts_bg, "bid", "BUY", "", T_BID, K_BID0, K_BID1, ywords=YWORD)
T_TREE = 3.1
def s_tree(t): return s_stud2(3.7 + t)                                 # at its own pace, not sped: only the build-up before it is cut                          # the tree complete, the pair chosen: the lines join, the pulse builds
REV_OFF = 0.3; T_REV2 = T_REV - REV_OFF; T_FACE = 0.95                 # the reveal entered a touch later; the face lands T_FACE in
def s_books2(t): return v16.s_books(1.65 + t * 1.6)                    # only Book 1 lifting out and opening
T_BOOKS = 1.45
s_gold = reveal_scene(v16.stud_bg, "THE NATIONAL STUD", "gold", "PAPER KITE", "GOLD · 2YO COLT", GOLD_T, (255, 214, 140))
s_silver = reveal_scene(v16.tatts_bg, "TATTERSALLS", "silver", "LANTERN HILL", "SILVER · 2YO COLT", v18.SILVER_T, (225, 232, 242))
T_FOLD2 = 1.0
def s_fold2(t):
    """The card you bought gathers into the light at Tattersalls, ready to run to the yard."""
    if "t" not in v18._ST: v18._ST["t"] = v18.start_of(v18.TATTS_STABLES, v18.C_TATTS)
    (px, py), board = v18._ST["t"]
    bg = v16.tatts_bg().copy(); bg = ImageChops.add(bg, Image.merge("RGB", [MC.rays(bg.size, W // 2, CY + 420, 1 - seg(t, 0, 0.4)).point(lambda v, k=k: int(v * k)) for k in v18.SILVER_T]))
    u = seg(t, 0.05, 0.85); img = Image.blend(bg, board, ease((t - 0.2) / 0.65))
    c = card2.get("silver", CW); w = max(6, int(CW * (1 - u))); cc = c.resize((w, int(c.height * w / CW)), Image.LANCZOS)
    cx = W / 2 + (px - W / 2) * u; cy = CY + c.height / 2 + (py - (CY + c.height / 2)) * u
    cc.putalpha(cc.split()[3].point(lambda v: int(v * (1 - 0.7 * u))))
    img = story.place(img, cc, int(cx - cc.width / 2), int(cy - cc.height / 2), 1.0)
    img = A2.glow(img, int(cx), int(cy), int(30 + 60 * u), (255, 214, 140), 0.4 + 0.8 * u)
    if u > 0.6: img = TJ.head(img, int(cx), int(cy))
    return img
T_ZIPY = 4.25
def s_to_yard(t):
    """The light runs to the yard, goes round it and writes YOUR STABLES, held a moment like every other place."""
    img, cam = v17.travel(t, v18.TATTS_STABLES, v18.S_LOOP3_R, (v18.C_TATTS, v18.CAM_ST), 1.6, 1.1, 2.75, "YOUR STABLES", 620)
    return img
T_YARD = 3.0
def s_yard(t):
    """Your stables: the three horses together (no big word here; TRAIN covers the stables and the gallops)."""
    img = v17.cache("yardbg3", v18.yard_bg).copy(); look.kicker_line(img, "YOUR STABLES", 120, alpha=seg(t, 0, 0.4))
    for i, k in enumerate([2, 0, 1]):
        t0 = [0.0, 0.35, 0.7][i]; u = seg(t, t0, t0 + 0.5)
        if u <= 0: continue
        w, x, y = YW[k]; y += 120; sc_ = 0.75 + 0.25 * ease_out(u); ww = int(w * sc_)
        c = card2.get(KEYS[k], w).resize((ww, int(card2.get(KEYS[k], w).height * sc_)), Image.LANCZOS)
        cx, cy = x + w // 2, y + card2.get(KEYS[k], w).height // 2
        img = story.place(img, c, cx - ww // 2, cy - c.height // 2 + int(40 * (1 - ease_out(u))), ease(u),
                          glow_col=card2.TIER[KEYS[k]][0], glow=0.5 * (1 - seg(t, t0 + 0.4, t0 + 1.2)))
    return img
WK = 1.65; W_IN = 0.8; T_W1 = (4.4 - W_IN) / WK; T_WAR = T_W1 + 1.8     # W_IN: the first part of the road is cut, the pace is not changed
v17.train_dock = lambda img, a: img                                   # no three-name strip: the light, the horses up the hill, straight to the app
def s_warren2(t):
    """The light runs from the yard to Warren Hill (slower now), then the strings at work under its name."""
    return v17.s_warren(W_IN + t * WK) if t < T_W1 else v17.s_warren(4.4 + (t - T_W1) * 1.2)
def s_train2(t):
    base = ImageEnhance.Brightness(v17.s_warren(10.9).filter(ImageFilter.GaussianBlur(6))).enhance(0.5)
    img = framed(base.copy(), potential_screen(t), rise=30 * (1 - ease_out(min(1, t / 0.4))))
    img = words(img, "TRAIN", "", YWORD, t - 0.15)
    if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))
    if t > T_TRAIN - 0.18: img = zoomblur(img, 0.7 * (t - (T_TRAIN - 0.18)) / 0.18)
    return img
AVK = 1.25; AV_RUN1 = v19.T_RUN1 / AVK; AV_NAME = AV_RUN1 - 0.15; T_AVE = AV_NAME + 1.5
def _av_view(t):
    """The avenue as before, but the camera stays with the light along the flags (no pulling back)."""
    tt = min(t * AVK, v19.T_RUN1); src = v19.live(tt)
    u = ease(clamp((tt - v19.T_RUN0) / (v19.T_RUN1 - v19.T_RUN0))); n = max(2, int(u * (len(v19.ROUTE) - 1)) + 1); head = v19.ROUTE[n - 1]
    hx, hy = v19.ph(*head); cx, cy = hx + 120, hy - 80
    if tt < v19.T_RUN0: cx, cy = v19.ph(*v19.ROUTE[0]); cx += 120; cy -= 80
    img, cam, box = v19.view(src, cx, cy, 2.4, 0.64)
    bright = ImageEnhance.Brightness(src.resize((W, H), Image.BICUBIC, box=box)).enhance(1.06)
    return img, cam, bright, n
def s_avenue2(t):
    img, cam, bright, n = _av_view(t)
    for i, (bx, by) in enumerate(v19.BAN): img = v19.lit(img, bright, cam, i, seg(t * AVK, v19.tp_eased(bx), v19.tp_eased(bx) + 0.45))
    if t < AV_RUN1: img = v19.comet(img, v19.ROUTE[:n], cam)
    w = seg(t, AV_NAME, AV_NAME + 0.7)                                   # TO THE RACES, written as the light reaches the last flag
    if w > 0:
        img = v19.name_in_light(img, "TO THE RACES", W // 2, 560, w)
        if w < 1: img = TJ.head(img, int(W // 2 - 330 + 660 * w), 600)
    return img
def s_lights2(t):
    """The flags go out, last first, in the same view, and the screen goes to black."""
    img, cam, bright, n = _av_view(AV_RUN1 + 0.01)
    for i in range(len(v19.BAN)):
        ti = 0.05 + 0.08 * (len(v19.BAN) - 1 - i); img = v19.lit(img, bright, cam, i, 1 - seg(t, ti, ti + 0.12))
    img = v19.name_in_light(img, "TO THE RACES", W // 2, 560, 1.0, seg(t, 0.2, 0.7))
    img = with_cards(lambda q: img, C_AVE)(T_AVE + 1)
    return Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease(seg(t, 0.45, 1.3)))

# ------------------------------------------------------------------ the game's cards thrown onto the board (owner, 20 Nov 16:55)
# As each place is named, a couple of its cards land on the map in the background: race cards at the Jockey Club, a
# stallion and a mare at the stud, a catalogue and a card at Tattersalls, horse cards at the yard, race cards at the sign.
def _dim(c, k=0.8):
    r, g, b, a = c.split(); return Image.merge("RGBA", [ch.point(lambda v: int(v * k)) for ch in (r, g, b)] + [a])
MET = {"gold": ["#8a6420", "#e8c770", "#fff3c4", "#c99a3c", "#f5dc8e", "#9c7426"], "silver": ["#5f656b", "#d4d8dc", "#ffffff", "#9aa0a6", "#eceef0", "#767c82"],
       "bronze": ["#5e3818", "#cf955f", "#ffe1c4", "#a2663a", "#e6b088", "#71441f"]}
MK = {"gold": (138, 100, 32), "silver": (90, 96, 102), "bronze": (134, 83, 42)}
TRIPS = ["5f", "6f", "7f", "1m", "1m1f", "1m2f", "1m4f", "1m6f", "2m+"]; KIND = [0, 0, 1, 1, 1, 2, 2, 3, 3]; KINDS = [("Sprint", 0, 2), ("Mile", 2, 5), ("Middle", 5, 7), ("Staying", 7, 9)]
def _hex(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def board_race_card(w, tier, grade, trip, course, name, age, sexw, prize):
    """The board game's race card, as the game draws it (game.css .rcd): a metal frame for the class, a cream mat, a
    white card with a trellis fading down from the top, the name in Crimson, the trip on the ladder of every trip, and
    Age | sex | 1st prize along the foot. Drawn at 560 wide and scaled to w."""
    W2, H2 = 560, 440; im = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    yy, xx = np.mgrid[0:H2, 0:W2]; u = (xx + yy) / (W2 + H2); stops = [0, .2, .31, .44, .6, .8, 1.0]; cols = [_hex(c) for c in MET[tier]] + [_hex(MET[tier][1])]
    metal = np.zeros((H2, W2, 3))
    for c in range(3): metal[..., c] = np.interp(u, stops, [col[c] for col in cols])
    fm = Image.new("L", (W2, H2), 0); ImageDraw.Draw(fm).rounded_rectangle([0, 0, W2 - 1, H2 - 1], 14, fill=255)
    im.paste(Image.fromarray(metal.astype("uint8")), (0, 0), fm); d = ImageDraw.Draw(im); b = 10
    d.rectangle([b, b, W2 - b, H2 - b], fill=(245, 235, 201, 255)); p = b + 9
    d.rectangle([p, p, W2 - p, H2 - p], fill=(255, 254, 250, 255))
    tr = Image.new("L", (W2, H2), 0); td = ImageDraw.Draw(tr)                                            # the trellis, fading down
    for k in range(-H2, W2 + H2, 22):
        td.line([(k, p), (k + 200, p + 200)], fill=255, width=3); td.line([(k, p), (k - 200, p + 200)], fill=255, width=3)
    fade = Image.linear_gradient("L").resize((W2, 150)).point(lambda v: 255 - v); fm2 = Image.new("L", (W2, H2), 0); fm2.paste(fade, (0, p))
    cut = Image.new("L", (W2, H2), 0); ImageDraw.Draw(cut).rectangle([p, p, W2 - p, H2 - p], fill=255)
    tr = ImageChops.multiply(ImageChops.multiply(tr, fm2), cut).point(lambda v: int(v * 0.6))
    im.paste(Image.new("RGBA", (W2, H2), (239, 233, 218, 255)), (0, 0), tr); d = ImageDraw.Draw(im)
    cx = W2 // 2; mk = MK[tier] + (255,); ink = (42, 42, 36, 255)
    tracked(d, (cx, p + 20), f"{grade} · {trip} · {course}".upper(), font("serif", 26), mk, 0.1, "c")
    f = font("serif", 52); lines = [name]
    if d.textlength(name, font=f) > W2 - 2 * p - 30:
        ws = name.split(); h = (len(ws) + 1) // 2; lines = [" ".join(ws[:h]), " ".join(ws[h:])]; f = font("serif", 46)
    ny = p + 112 - (len(lines) - 1) * 25
    for k, ln in enumerate(lines): d.text((cx, ny + k * 50), ln, font=f, fill=ink, anchor="mm")
    ly = p + 196; gx0, gx1 = p + 26, W2 - p - 26; cw = (gx1 - gx0 - 6 * 4 - 3 * 8) / 9; x = gx0; hit = TRIPS.index(trip) if trip in TRIPS else 8; xs = []
    for i in range(9):
        if i and KIND[i] != KIND[i - 1]: x += 8
        col = (61, 113, 83, 255) if i == hit else (188, 211, 195, 255) if KIND[i] == KIND[hit] else (235, 228, 211, 255)
        d.rounded_rectangle([x, ly, x + cw, ly + 12], 4, fill=col); xs.append((x, x + cw)); x += cw + 4
    for k, (nm, a, bb) in enumerate(KINDS):
        on = KIND[hit] == k; mx = (xs[a][0] + xs[bb - 1][1]) / 2
        d.text((mx, ly + 36), nm, font=font("sans6" if on else "sans", 20), fill=(61, 113, 83, 255) if on else (170, 161, 137, 255), anchor="mm")
    fy = p + 274; d.line([(p + 14, fy), (W2 - p - 14, fy)], fill=(229, 221, 201, 255), width=2)
    third = (W2 - 2 * p) / 3
    for k, (lab, val, colr) in enumerate((("AGE", age, ink), ("SEX", sexw, (110, 106, 92, 255)), ("1ST", prize, (61, 113, 83, 255)))):
        mx = p + third * (k + 0.5)
        if k: d.line([(p + third * k, fy + 16), (p + third * k, H2 - p - 14)], fill=(229, 221, 201, 255), width=2)
        tracked(d, (mx, fy + 18), lab, font("sans", 18), (154, 136, 102, 255), 0.12, "c")
        d.text((mx, fy + 80), val, font=font("serif", 36), fill=colr, anchor="mm")
    return im.resize((w, int(H2 * w / W2)), Image.LANCZOS)
def _rc(*race): return lambda: board_race_card(300, *race)

def _hc(n): return lambda: _dim(v20.horse_card(n, 236).convert("RGBA"))
def _cv():
    c = PRm.TT.cover(520, 700, "Book 1", "Top pedigrees").convert("RGBA"); return _dim(c.resize((236, int(236 * c.height / c.width)), Image.LANCZOS))
def _c2(key): return lambda: _dim((card2.back(224) if key == "back" else card2.get(key, 224)).convert("RGBA"))
T_TOSS = 0.5
def toss(img, key, make, x, y, rot, u):
    """One card tossed gently onto the board: it comes in from a little above and to the side, turning a few degrees,
    and settles (a touch of squash as it lands); its shadow tightens as it meets the board. u: 0 to 1 over the throw."""
    if u <= 0: return img
    c = v17.cache(("toss", key), make); uu = min(1.0, u); e = 1 - (1 - uu) ** 3
    settle = 0.02 * math.sin(math.pi * clamp((u - 0.8) / 0.35)) if u > 0.8 else 0.0
    sc = 1.0 + 0.16 * (1 - e) - settle; ang = rot + (9 if x < W / 2 else -9) * (1 - e)
    side = -1 if x < W / 2 else 1; cx = x + side * 140 * (1 - e); cy = y - 170 * (1 - e)
    if u >= 1.15:
        cc = v17.cache(("toss_l", key, rot), lambda: c.rotate(rot, resample=Image.BICUBIC, expand=True))
    else:
        cc = c.resize((int(c.width * sc), int(c.height * sc)), Image.BILINEAR).rotate(ang, resample=Image.BICUBIC, expand=True)
        cc.putalpha(cc.split()[3].point(lambda v: int(v * min(1.0, uu * 4))))
    sh = Image.new("L", img.size, 0); off = int(8 + 34 * (1 - e)); px, py = int(cx - cc.width / 2), int(cy - cc.height / 2)
    sh.paste(cc.split()[3].point(lambda v: int(v * (0.32 + 0.25 * e))), (px + off, py + off + 4))
    img = Image.composite(Image.new("RGB", img.size, (0, 0, 0)), img, sh.filter(ImageFilter.GaussianBlur(6 + 16 * (1 - e))))
    img.paste(cc, (px, py), cc); return img
def with_cards(fn, cards, t_off=0.0):
    """cards: (key, maker, x, y, rot, t0): each lands 0.5 s after its t0 and stays."""
    def f(t):
        img = fn(t)
        for key, make, x, y, rot, t0 in cards: img = toss(img, key, make, x, y, rot, (t - t_off - t0) / T_TOSS)
        return img
    return f
DERBY = ("gold", "Group 1", "1m4f", "Epsom", "The Derby", "3YO", "Open", "£500k"); GUINEAS = ("gold", "Group 1", "1m", "Newmarket", "2000 Guineas", "3YO", "Colts", "£300k")
GOLDCUP = ("gold", "Group 1", "2m+", "Ascot", "Gold Cup", "4YO+", "Open", "£300k"); JULYCUP = ("gold", "Group 1", "6f", "Newmarket", "July Cup", "3YO+", "Open", "£300k")
KINGGEO = ("gold", "Group 1", "1m4f", "Ascot", "King George VI", "3YO+", "Open", "£300k")
C_JC = []   # (owner, 21 Nov: the cards thrown onto the board are all removed; was: [("rc1", _rc(*DERBY), 215, 1450, -12, 2.85), ("rc2", _rc(*GUINEAS), 862, 1510, 9, 3.05), ("rc3", _rc(*GOLDCUP), 880, 300, 7, 3.25)])
C_STUD = []   # (owner, 21 Nov: the cards thrown onto the board are all removed; was: [("hs", _hc(("Fern Tower", 1)), 225, 1420, -11, 2.65), ("hm", _hc(("Clover Tide", 6)), 855, 1480, 9, 2.85)])
C_TATT = []   # (owner, 21 Nov: the cards thrown onto the board are all removed; was: [("cv", _cv, 235, 1420, -9, 2.85), ("cb", _c2("back"), 850, 1490, 12, 3.05)])
C_YARD = []   # (owner, 21 Nov: the cards thrown onto the board are all removed; was: [("c2b", _c2("bronze"), 215, 1440, -8, 3.1), ("cb2", _c2("back"), 870, 1500, 10, 3.3)])
C_AVE = []   # (owner, 21 Nov: the cards thrown onto the board are all removed; was: [("rc4", _rc(*JULYCUP), 215, 1490, -11, 5.45), ("rc5", _rc(*KINGGEO), 865, 1560, 9, 5.65)])

# ------------------------------------------------------------------ TEST (owner, 20 Nov 18:54): the stables carousel and the training screen
# Stables: a carousel of the yard's cards across the middle of the screen, slowing to our two new horses.
YARD_SEQ = ["y3", "y1", "y7", "y4", "y2", "y8", "bronze", "y5", "y6", "y9", "y1", "y4", "gold", "silver", "y2", "y6"]
CAR_W, CAR_SP, CAR_CY = 400, 440, 860
I_PAIR = YARD_SEQ.index("gold"); CAR_D, CAR_T1, T_CAR = 9.0, 2.4, 3.3
CAR_IN = 0.9                                                           # cut in with the cards already sweeping past
def car_off(t):
    """Where the carousel is (in cards): fast at first, easing to a stop with the pair in the middle."""
    end = I_PAIR + 0.5; u = clamp(t / CAR_T1); return end - CAR_D * (1 - u) ** 3, 3 * CAR_D * (1 - u) ** 2 / CAR_T1
def s_carousel(t):
    img = v17.cache("yardbg3", v18.yard_bg).copy(); look.kicker_line(img, "YOUR STABLES", 120, alpha=seg(t, 0, 0.4))
    o, spd = car_off(t); land = seg(t, CAR_T1 - 0.2, CAR_T1 + 0.4)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); front = []
    for i, key in enumerate(YARD_SEQ):
        cx = W / 2 + (i - o) * CAR_SP
        if cx < -CAR_W or cx > W + CAR_W: continue
        pair = key in ("gold", "silver") and abs(i - I_PAIR) <= 1
        c = card2.get(key, CAR_W)
        if not pair and land > 0:                                      # the rest of the yard steps back once the pair lands
            k = 1 - 0.14 * land; c = c.resize((int(c.width * k), int(c.height * k)), Image.LANCZOS)
            c = _dim(c, 1 - 0.55 * land)
        (front if pair else [None]).append(None)
        if pair: front.append((c, cx))
        else: lay.alpha_composite(c, (int(cx - c.width / 2), int(CAR_CY - c.height / 2)))
    for item in front:
        if item: c, cx = item; lay.alpha_composite(c, (int(cx - c.width / 2), int(CAR_CY - c.height / 2)))
    px = spd * CAR_SP / 30                                              # motion blur: smeared sideways by the distance moved in a frame
    if px > 3:
        k = max(1, int(px / 3)); lay = lay.resize((max(1, W // k), H), Image.BILINEAR).resize((W, H), Image.BILINEAR)
    if land > 0:
        for key, cx in (("gold", W / 2 - CAR_SP / 2), ("silver", W / 2 + CAR_SP / 2)):
            img = A2.glow(img, int(cx), CAR_CY, 330, card2.TIER[key][0], 0.55 * land * (1 - 0.4 * seg(t, CAR_T1 + 0.4, T_CAR)))
    img.paste(lay, (0, 0), lay)
    return img

# The training screen: as the game's own develop screen, Paper Kite's card with his attributes rising 2YO to 3YO.
DIST = ["7f", "1m", "1m1f", "1m2f", "1m4f", "1m6f"]
R2 = [115, 120, 115, 110, 105, 100]                                     # as a 2-year-old
R3 = [122, 127, 132, 132, 127, 122]                                     # owner: 132 at 1m1f and 1m2f, 127 at 1m, 122 at 7f
RP = [125, 130, 135, 135, 130, 125]                                     # his potential, the dashed line
TC = {"gold": ((236, 200, 104), (176, 132, 44)), "silver": ((232, 234, 238), (150, 156, 168)), "bronze": ((214, 150, 96), (150, 88, 44))}
fig = card2.fig
def _tier(r): return "gold" if r >= 120 else "silver" if r >= 110 else "bronze"
def _back(p, c=1.7): return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2      # the game's ease.back (a little overshoot)
def _inout(p): return 4 * p ** 3 if p < 0.5 else 1 - (-2 * p + 2) ** 3 / 2
def _st_hdr():
    return v17.cache("stab_hdr", lambda: Image.open(v25._frames("u4_stables")[60]).convert("RGB").crop((0, 0, 1440, 440)).resize((PW, int(440 * PW / 1440)), Image.LANCZOS))
_PKC = {}
def pk_card(r, age):
    if (r, age) not in _PKC: _PKC[(r, age)] = card2.card("gold", 2, r, age, "PAPER KITE", "Fern Tower", "Clover Tide").resize((330, 400), Image.LANCZOS)
    return _PKC[(r, age)]
# the timings follow the game's develop(): the age changes, the rating counts up while the bars grow (here one after
# another, left to right, with the game's little overshoot), the rating pulses, the best distances get their crown,
# then the potential line grows across and its peak star pops; then the game's note.
D_TAP = 0.9; D_AGE = 1.05; D_BAR = 1.35; D_BST = 0.11; D_BLEN = 0.6; D_CNT = (1.35, 2.75); D_PULSE = 2.8; D_CROWN = 3.15; D_GHOST = (3.45, 4.45); D_PEAK = 4.45; D_NOTE = 4.75
T_TRAIN = 5.5
def _diamond(d, x, y, r, fill, outline=None):
    d.polygon([(x, y - r), (x + r * 0.7, y), (x, y + r), (x - r * 0.7, y)], fill=fill, outline=outline)
def _star4(d, x, y, r, fill, outline):
    pts = []
    for i in range(8):
        a = -math.pi / 2 + i * math.pi / 4; rr = r if i % 2 == 0 else r * 0.32; pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(pts, fill=fill, outline=outline)
def train_screen(t):
    hd = _st_hdr(); im = Image.new("RGBA", (PW, PH), APP_BG + (255,)); d = ImageDraw.Draw(im); top = hd.height + 22
    cu = 1 - (1 - clamp((t - D_CNT[0]) / (D_CNT[1] - D_CNT[0]))) ** 4     # the rating counts up (the game's ease-out)
    r = int(round(120 + 12 * cu)); age3 = t > D_AGE + 0.13
    c = pk_card(r, "3YO" if age3 else "2YO")
    pulse = math.sin(math.pi * clamp((t - D_PULSE) / 0.42))
    if pulse > 0.001: k = 1 + 0.06 * pulse; c = c.resize((int(330 * k), int(400 * k)), Image.LANCZOS)
    im.alpha_composite(c, (26 + 165 - c.width // 2, top + 200 - c.height // 2)); d = ImageDraw.Draw(im)
    x0 = 384
    d.rounded_rectangle([x0, top + 14, x0 + 330, top + 74], 30, outline=(198, 160, 72, 255), width=4, fill=(251, 249, 244, 255))
    tracked(d, (x0 + 165, top + 31), "GOLD · CHAMPION", fig(800, 26), (36, 44, 40, 255), 0.12, "c")
    af = 1 - abs(clamp((t - D_AGE) / 0.26) * 2 - 1) if D_AGE < t < D_AGE + 0.26 else 1.0          # the age line dips out and back as it changes
    tracked(d, (x0 + 4, top + 104), ("3-YEAR-OLD COLT" if age3 else "2-YEAR-OLD COLT"), fig(500, 24), (110, 106, 96, int(255 * af)), 0.16, "l")
    d.text((x0 + 2, top + 140), "PAPER KITE", font=font("serif", 50), fill=(36, 44, 40, 255))
    d.text((x0 + 4, top + 222), "Rated", font=fig(500, 28), fill=(110, 106, 96, 255))
    fr = fig(800, int(120 * (1 + 0.1 * max(0, pulse)))); d.text((x0, top + 252 - int(6 * max(0, pulse))), str(r), font=fr, fill=(36, 44, 40, 255))
    pa = seg(t, D_PULSE, D_PULSE + 0.35)
    if pa > 0:
        pill = Image.new("RGBA", (110, 56), (0, 0, 0, 0)); ImageDraw.Draw(pill).rounded_rectangle([0, 0, 109, 55], 28, fill=(61, 113, 83, 255))
        ImageDraw.Draw(pill).text((55, 28), "+12", font=fig(800, 32), fill=(246, 240, 226, 255), anchor="mm")
        k = 0.6 + 0.4 * _back(pa); pill = pill.resize((max(1, int(110 * k)), max(1, int(56 * k))), Image.LANCZOS); pill.putalpha(pill.split()[3].point(lambda v: int(v * min(1, pa * 2))))
        im.alpha_composite(pill, (x0 + 262 - pill.width // 2, top + 300 - pill.height // 2)); d = ImageDraw.Draw(im)
    # the bars
    py0 = top + 424; d.rounded_rectangle([20, py0, PW - 20, py0 + 340], 22, fill=(251, 249, 244, 255), outline=(222, 214, 196, 255), width=2)
    tracked(d, (44, py0 + 26), "RATING BY DISTANCE", fig(600, 22), (110, 106, 96, 255), 0.16, "l")
    bx = [80 + k * 120 for k in range(6)]; base = py0 + 296; lo, hi = 90, 140; yv = lambda v: base - (v - lo) / (hi - lo) * 140
    crown = seg(t, D_CROWN, D_CROWN + 0.26)
    vals = []
    for k, x in enumerate(bx):
        p = clamp((t - (D_BAR + D_BST * k)) / D_BLEN); v = R2[k] + (R3[k] - R2[k]) * _back(p) if p > 0 else R2[k]; vals.append(v)
        shown = R2[k] + (R3[k] - R2[k]) * (1 - (1 - p) ** 3)                # the number climbs without the overshoot
        opt = (R3[k] == 132 and crown > 0) if t > D_BAR else (R2[k] == 120)
        tier = _tier(round(shown)); a_, b_ = TC[tier]; y = yv(v); h = int(base - y)
        bar = Image.new("RGBA", (64, h), (0, 0, 0, 0)); bd = ImageDraw.Draw(bar)
        for yy in range(h):
            f = yy / max(1, h - 1); bd.line([(0, yy), (63, yy)], fill=tuple(int(a_[i] + (b_[i] - a_[i]) * f) for i in range(3)) + (255,))
        m = Image.new("L", bar.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, 63, h + 10], 10, fill=255); bar.putalpha(m)
        if opt:                                                         # the best distances: a pale gold edge and a soft glow
            g = Image.new("RGBA", (104, h + 40), (0, 0, 0, 0)); ImageDraw.Draw(g).rounded_rectangle([14, 14, 90, h + 30], 14, fill=(243, 217, 139, int(160 * (crown if t > D_BAR else 1))))
            g = g.filter(ImageFilter.GaussianBlur(9)); im.alpha_composite(g, (x - 52, int(y) - 20))
        im.alpha_composite(bar, (x - 32, int(y))); d = ImageDraw.Draw(im)
        if opt: d.rounded_rectangle([x - 34, int(y) - 2, x + 34, base + 2], 11, outline=(243, 217, 139, int(255 * (crown if t > D_BAR else 1))), width=5)
        d.text((x, y - 12), str(int(round(shown))), font=fig(800 if opt else 600, 30), fill=(36, 44, 40, 255), anchor="ms")
        d.text((x, base + 32), DIST[k], font=fig(800 if opt else 500, 26), fill=(36, 44, 40, 255), anchor="ms")
        if opt: _diamond(d, x, y - 56, 10, (214, 176, 92, int(255 * (crown if t > D_BAR else 1))))
    # the potential: shown, fades while he develops, then grows again from the bar tops up to where he could get to
    if t < D_BAR: gv, ga, gu = RP, 0.85, 1.0
    elif t < D_GHOST[0]: gv, ga, gu = RP, 0.85 * max(0, 1 - (t - D_BAR) / 0.5), 1.0
    else:
        q = _inout(clamp((t - D_GHOST[0]) / (D_GHOST[1] - D_GHOST[0]))); gv = [v + (p - v) * q for v, p in zip(vals, RP)]; ga = 0.85 * min(1, q * 1.6); gu = q
    if ga > 0.01:
        pts = [(x, yv(v) - 66) for x, v in zip(bx, gv)]; fine = []
        for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
            for q in range(14):
                f = q / 14; e = f * f * (3 - 2 * f); fine.append((xa + (xb - xa) * f, ya + (yb - ya) * e))
        fine.append(pts[-1]); n = max(2, int(len(fine) * (gu if t >= D_GHOST[0] else 1)))
        col = (150, 146, 136, int(255 * ga))
        for j in range(0, n - 1, 2): d.line([fine[j], fine[j + 1]], fill=col, width=4)
    ps = seg(t, D_PEAK, D_PEAK + 0.3)
    if ps > 0 or t < D_BAR:                                             # the peak star
        k = 2 if t >= D_BAR else 1; sx, sy = bx[k], yv(RP[k]) - 66 - 24; sc = _back(ps) if t >= D_BAR else 0.85
        _star4(d, sx, sy, int(22 * sc), (232, 207, 142, 255), (150, 118, 52, 255))
    d.text((PW - 44, py0 + 26), "- -  Potential", font=fig(500, 22), fill=(130, 126, 116, 255), anchor="ra")
    by = py0 + 362; na = seg(t, D_NOTE, D_NOTE + 0.3)
    if na < 1:
        d.rounded_rectangle([20, by, PW - 20, by + 92], 16, fill=(61, 113, 83, int(255 * (1 - na)))); d.text((PW // 2, by + 46), "Develop to 3YO", font=fig(600, 36), fill=(246, 240, 226, int(255 * (1 - na))), anchor="mm")
    if na > 0:
        g = (46, 90, 66, int(255 * na)); d.rounded_rectangle([20, by, PW - 20, by + 92], 16, fill=(226, 238, 228, int(255 * na)))
        f1 = fig(500, 28); f2 = fig(800, 28); a1, a2 = "Developed to 3: rated 120", "132, best 1m1f–1m2f"; w1, w2 = d.textlength(a1, font=f1), d.textlength(a2, font=f2)
        x = PW // 2 - (w1 + 54 + w2) / 2
        d.text((x, by + 46), a1, font=f1, fill=g, anchor="lm"); ax = x + w1 + 12
        d.line([(ax, by + 47), (ax + 28, by + 47)], fill=g, width=4); d.polygon([(ax + 30, by + 47), (ax + 20, by + 39), (ax + 20, by + 55)], fill=g)
        d.text((ax + 42, by + 46), a2, font=f2, fill=g, anchor="lm")
    im.paste(hd, (0, 0))
    return im.convert("RGB")
_TB = {}
def s_train3(t):
    if "b" not in _TB: _TB["b"] = ImageEnhance.Brightness(v17.s_warren(10.9).filter(ImageFilter.GaussianBlur(6))).enhance(0.5)
    img = framed(_TB["b"].copy(), train_screen(t), rise=30 * (1 - ease_out(min(1, t / 0.4))))
    img = ripple(img, (W - PW) // 2 + PW // 2, 150 + _st_hdr().height + 22 + 424 + 362 + 46, (t - D_TAP) / 0.5)
    img = words(img, "TRAIN", "", YWORD, t - 0.15)
    if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))
    if t > T_TRAIN - 0.18: img = zoomblur(img, 0.7 * (t - (T_TRAIN - 0.18)) / 0.18)
    return img

# ------------------------------------------------------------------ THE RACES, to the owner's script of 20 Nov 22:05
# The great racecourses (the sweep, with two distant fragments of commentary), the final race (one commentator, clear),
# the photo finish, the closing moment. The shots run nearly their full filmed length now, to give the words room.
v22.RACE[:] = [("o_epsom_gates", 1.7, 0),
    ("m_epsom_hill", 2.0, 0), ("m_gw_back", 1.7, 2), ("m_york_drone", 1.6, 0), ("m_epsom_fest", 1.7, 2),
    ("low_rowley", 0.6, 4), ("low_ascot", 0.6, 4), ("low_york", 0.6, 4), ("low_goodwood", 0.6, 4), ("low_epsom", 0.6, 4),
    ("m_epsom_tatt", 1.9, 2), ("m_epsom_tatt_hi", 1.5, 4), ("m_gw_turn", 1.7, 2),
    ("m_york_fest", 1.5, 2), ("m_gw_tent", 1.5, 2), ("m_york_behind", 1.5, 2), ("m_rowley_terr", 1.7, 2), ("m_rowley_legs", 1.3, 2),
    ("f_flyby", 1.1, 12), ("f_bend", 2.2, 0), ("f_headon", 1.6, 24), ("f_duel", 1.0, 0), ("f_crowd", 0.7, 2), ("f_legs", 0.7, 2), ("f_heads", 1.0, 0)]
v22.T_RACE = sum(d for _, d, _ in v22.RACE)
v22.CUTS[:] = [sum(d for _, d, _ in v22.RACE[:k]) for k in range(len(v22.RACE))]
RAT = {n: v22.CUTS[k] for k, (n, _, _) in enumerate(v22.RACE)}
for _d in (v22.AT, v24.AT, v25.AT): _d.clear(); _d.update(RAT)
def s_race2(t):
    img = v24.s_race(t); h = RAT["m_epsom_hill"]
    if 0.35 < t < h + 0.12:                                             # RACE, as the gates open (the fourth big word)
        img = words(img, "RACE", "", YWORD, t - 0.35)
        if t > h - 0.15: img = zoomblur(img, 0.6 * clamp((t - (h - 0.15)) / 0.27))
    return img
T_WIN = 2.6
v22.LINE_F = 15                                                       # the photo finish re-filmed 21 Nov with Paper Kite moved 0.32 m forward (NUDGE in film_clips.py): his nose is on the line in frame 15
R_1 = "Beyond Newmarket… a world of racing awaits."
R_2 = "Each course with its own character."
R_3 = "Each contest with its own challenges."
R_4 = "And every rival… with dreams of glory."
R_5 = "For all the preparation."
R_6 = "All the promise."
R_7 = "Everything you've built… comes down to this."
R_8 = "And in that moment…"
R_9 = "History is made."
RACE_LINES = [R_1, R_2, R_3, R_4, R_5, R_6, R_7, R_8, R_9]                # not recorded yet: shown as subtitles, silent
# the commentary, in the script's words; until it is recorded, the nearest of the old takes stands in (heard, not subtitled)
K_1 = "“…as they turn for home…”"; K_2 = "“…he's beginning to make ground…”"
K_3 = "“…as they make the turn for home…”"; K_4 = "“…the leaders coming under pressure now…”"; K_5 = "“…very little between two champions as they come to the line!”"
STANDIN = {K_1: ("callsd", 0), K_2: ("callsd", 3), K_3: ("calls", 4), K_4: ("calls", 5), K_5: ("calls", 6)}

# ------------------------------------------------------------------ the cut
def sp(fn, k): return lambda t: fn(t * k)
L_A = "Every great stable begins with ambition."
L_B = "At the stud, generations of bloodlines hold the promise of greatness."
L_C = "At Tattersalls, fortunes are wagered on the champions of tomorrow."
N_A = "To build a stable capable of taking on the best…"            # the owner's rewrite of breed and buy (20 Nov 12:28)
N_B = "Some you will breed, drawing on generations of illustrious bloodlines."
N_C = "Where the choices of today may shape the champions of tomorrow."
N_D = "Others you will buy, in the historic sales ring at Tattersalls."
N_E = "Where fortunes are made, and an eye for greatness can change everything."
L_D = "But promise alone is never enough."
L_E1 = "In the stables, and on the historic gallops of Warren Hill…"
L_E2 = "Potential is nurtured, talent is honed, and champions are made."
L_F = "Until at last… the great stages of racing await."
N_H = "And home, to the…"
N_T = "Thoroughbred."
N_HT = "And home, to the Thoroughbred."                                  # the title line as one sentence (audio/titleA.mp3)                                                  # spoken on the boom, as the title lands (not subtitled)
N_N = "And now… the next generation of racehorses is yours to shape."
CUT = [
    (5.0, s_fold, 0.5, [(3.1, "Newmarket."), (5.9, "The home of British racing.")]),       # owner, 21 Nov 23:27: each half in a silence of the score
    (T_NM, s_newmarket, 0.0, [(3.30, N_HT)]),                           # re-recorded as one sentence (21 Nov 23:43); "Thoroughbred" lands as the score stops
    (T_JC, s_jc, 0.0, []),
    (T_GAL, s_gallery2, 0.0, [(CEN[0] - 0.5, "Generations of legends."), (CEN[1] - 0.5, "“What an exceptional horse!”"), (CEN[2] - 0.3, "Centuries of history."), (CEN[3] - 0.5, "“A true racing great!”"), (T_WORDS + 0.65, N_N)]),
    (T_BREED, s_breed, 0.25, [(0.1, N_B)]),
    (T_TREE, s_tree, 0.0, [(T_TREE + T_FACE - 2.06, N_C)]),             # so "the champions of tomorrow" lands as the card turns over
    (T_REV2, lambda t: s_gold(t + REV_OFF), 0.0, []),
    (T_FOLD, s_fold_gold, 0.0, []),
    (6.05 / 1.35, sp(v21.s_to_tatts, 1.35), 0.0, [(0.5, N_D)]),
    (T_BOOKS, s_books2, 0.0, [(0.25, N_E)]),                             # runs through the bidding and ends as the silver card turns
    (T_BID, s_buy, 0.0, [(T_GAVEL - 1.42, "“Going twice… Sold!”")]),      # "Sold!" on the gavel
    (T_REV2, lambda t: s_silver(t + REV_OFF), 0.0, []),
    (T_FOLD2, s_fold2, 0.0, [(0.1, L_D)]),
    (T_ZIPY, s_to_yard, 0.0, [(T_ZIPY - 0.6, L_E1)]),                    # "In the stables…" as YOUR STABLES holds; "…Warren Hill…" ends as the light leaves for it
    (T_CAR - CAR_IN, lambda t: s_carousel(t + CAR_IN), 0.3, []),
    (T_WAR, s_warren2, 0.0, [(T_WAR + D_CNT[1] - 4.24, L_E2)]),         # so "champions are made" lands as the rating reaches 132
    (T_TRAIN, s_train3, 0.0, []),
    (T_AVE, s_avenue2, 0.0, [(0.5, L_F)]),
    (1.4, s_lights2, 0.0, []),
    (v22.T_PRE, v25.CUT[18][1], 0.0, [(0.1, R_1)]),
    (v22.T_RACE, s_race2, 0.0, [(RAT["m_epsom_hill"] + 0.15, R_2), (RAT["m_gw_back"] + 0.9, R_3), (RAT["m_epsom_fest"] + 0.3, R_4),
                                (RAT["m_epsom_tatt"] + 0.15, K_1), (RAT["m_york_fest"] + 0.1, K_2),
                                (RAT["m_gw_tent"] + 0.2, R_5), (RAT["m_york_behind"] + 0.55, R_6), (RAT["m_rowley_terr"] + 0.4, R_7),
                                (RAT["f_bend"] + 0.1, K_3), (RAT["f_headon"] + 0.4, K_4), (RAT["f_duel"] + 1.2, K_5)]),
    (v25.CUT[20][0], v25.CUT[20][1], 0.0, []),
    (T_WIN, lambda t: v22.gold_confetti(v22.clip("f_after", int(t * 30) + 8), t + 0.3), 0.0, [(0.4, R_8)]),      # the winner under the confetti; no prize label (owner, 21 Nov)
    (4.8, v25.CUT[22][1], 0.0, [(0.3, R_9)]),
]
NAMES = ["fold", "nm", "jc", "gal", "breed", "tree", "rev", "foldg", "zipt", "books", "buy", "rev2", "fold2", "zipy", "yard", "war", "train", "ave", "lights", "pre", "race", "photo", "win", "end"]
assert len(NAMES) == len(CUT)
IDX = {n: i for i, n in enumerate(NAMES)}
I_NM, I_JC, I_GAL, I_BREED, I_TREE, I_REV, I_FOLDG, I_ZIPT, I_BOOKS, I_BUY, I_REV2, I_FOLD, I_ZIPY, I_YARD, I_WAR, I_TRAIN, I_AVE, I_LIGHTS, I_PRE, I_RACE, I_PHOTO, I_WIN, I_END = range(1, 24)
TOSSES = []   # for the sound of each card landing
NO_SUB = {"“What an exceptional horse!”", "“A true racing great!”", "“Simply magnificent!”", "Now, your chapter awaits.", N_T, N_N, K_1, K_2, K_3, K_4, K_5}     # commentary is heard, not subtitled; the last is the big type itself
TITLES = set()                                                         # the narrator is subtitled over the big words too now                                                    # app callouts: no subtitles over the big words
STARTS = []; _acc = 0
for d, *_ in CUT: STARTS.append(_acc); _acc += d
TOTAL = _acc

NS = json.load(open(A + "narration_segs.json")); CS = json.load(open(A + "calls_segs.json")); VL = json.load(open(M + "vo_lines.json"))
NARR = {s: ("narration", NS[i]) for i, s in enumerate(VL["lines"])}; NARR["Your stable takes shape."] = ("stable", json.load(open(A + "stable_segs.json"))[0])
CALL = {s: ("calls", CS[i]) for i, s in enumerate(VL["com"])}
C2 = json.load(open(A + "calls2_segs_raw.json")); C2T = ["“What an exceptional horse!”", "“A true racing great!”", "“Simply magnificent!”"]
CALL.update({s: ("calls2", [C2[i][0], C2[i][0] + 1.6]) for i, s in enumerate(C2T)})     # planned 1.5 s each: their echoes overlap a little
CALL2_END = {C2[i][0]: C2[i][1] for i in range(3)}
VOICE = os.environ.get("VOICE", "A")                                    # the opening's narrator: take A or B
_o = json.load(open(A + f"open{VOICE}_segs_raw.json"))
OPEN = {"Newmarket.": _o[0], "The home of British racing.": _o[1], "Newmarket. The home of British racing.": [_o[0][0], _o[1][1]], "Generations of legends.": _o[2], "Centuries of history.": _o[3], "Now, your chapter awaits.": [_o[4][0], _o[5][1]]}
NARR.update({s: ("open", v) for s, v in OPEN.items()})
if os.path.exists(A + f"mid{VOICE}_segs.json"):
    NARR.update({s: ("mid", v) for s, v in zip([L_A, L_B, L_C, L_D, L_E1, L_E2, L_F], json.load(open(A + f"mid{VOICE}_segs.json")))})
else:
    NARR.update({s: ("mid", [0, 0.25 + 0.062 * len(s)]) for s in [L_A, L_B, L_C, L_D, L_E1, L_E2, L_F]})     # until recorded: a guess at each length
NARR.update({s: ("bb", v) for s, v in zip([N_A, N_B, N_C, N_D, N_E], json.load(open(A + f"bb{VOICE}_segs.json")))})
NARR[N_HT] = ("title", [0.04, 1.86])
_o3 = json.load(open(A + f"o3{VOICE}_segs.json")); NARR.update({N_H: ("o3", [0.12, 1.74]), N_T: ("o3", [3.12, 3.98]), N_N: ("o3", _o3[2])})     # the two halves butted together: no gap before "Thoroughbred"
NARR.update({s_: ("tbd", [0.0, 0.3 + 0.065 * len(s_) + (0.4 if "… " in s_ else 0)]) for s_ in RACE_LINES})      # a guess at each length until recorded
CALL.update({k_: (src_, CS[i_]) for k_, (src_, i_) in STANDIN.items()})
# 22 Nov 00:11: the whole narration re-recorded in one take (audio/full22.mp3, same narrator), the race commentary
# (comfin22: one commentator for the final race; comdist22: the two distant fragments, another voice) and the
# auctioneer (auct22). Lines found by split_vo.py (vo_lines.json keys full22, comfin22, comdist22).
NARR.update({s_: ("full22", v_) for s_, v_ in zip(VL["full22"], json.load(open(A + "full22_segs.json")))})
_cf = json.load(open(A + "comfin22_segs.json")); _cd = json.load(open(A + "comdist22_segs.json"))
CALL.update({K_1: ("comdist22", _cd[0]), K_2: ("comdist22", _cd[1]), K_3: ("comfin22", _cf[0]), K_4: ("comfin22", _cf[1]), K_5: ("comfin22", _cf[2])})
AUCT = "“Going twice… Sold!”"; CALL[AUCT] = ("auct22", [0.08, 1.96]); NO_SUB.add(AUCT)       # heard in the room, under the narrator
PLAN = []; last = -1
for k, (d, fn, xin, lines) in enumerate(CUT):
    for a, s in lines:
        src, (s0, s1) = (CALL[s] if s.startswith("“") else NARR[s])
        if s == AUCT: PLAN.append(dict(at=STARTS[k] + a + 0.1, src=src, s0=s0, s1=s1, text=s, want=STARTS[k] + a)); continue   # may sit under the narrator
        at = max(STARTS[k] + a + 0.1, last + (0.0 if s == N_T else 0.2)); PLAN.append(dict(at=at, src=src, s0=s0, s1=s1, text=s, want=STARTS[k] + a)); last = at + (s1 - s0)
v15.SUBS = [(p["at"] - 0.1, p["at"] + (p["s1"] - p["s0"]) + 0.45, p["text"]) for p in PLAN if p["text"] not in NO_SUB]
for i in range(len(v15.SUBS) - 1):
    a, b, s = v15.SUBS[i]; v15.SUBS[i] = (a, min(b, v15.SUBS[i + 1][0] - 0.05), s)
# the subtitle sits under the big words in BUILD (they are set higher there)
v25.TITLES.clear(); v25.TITLES.update(TITLES)

_NX = {}
def frame(k, t):
    d, fn, xin, _ = CUT[k]
    img = fn(t)
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    if xin and t > d - xin and k + 1 < len(CUT):
        if k not in _NX: _NX[k] = CUT[k + 1][1](0)
        img = Image.blend(img, _NX[k], ease((t - (d - xin)) / xin))
    if t < 0.6 and k == 0: img = Image.blend(Image.new("RGB", img.size, (0, 0, 0)), img, ease(t / 0.6))
    if k == len(CUT) - 1 and t > d - 0.7: img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease((t - (d - 0.7)) / 0.7))
    return img if k in TITLES else v15.subtitle(img, STARTS[k] + t)

if os.environ.get("NOSUB"):                                              # clean scene files without the burnt-in subtitles (24 Nov, for the HD rebuild)
    OUT = M + "out26/nosub"; v15.SUBS = []
def render_scene(k):
    os.makedirs(OUT, exist_ok=True)
    d = CUT[k][0]; sd = f"{OUT}/s{k:02d}"; shutil.rmtree(sd, ignore_errors=True); os.makedirs(sd)
    for i in range(int(round(d * FPS))): frame(k, i / FPS).save(f"{sd}/{i:04d}.jpg", quality=92)
    tmp = f"{OUT}/s{k:02d}.tmp.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{sd}/%04d.jpg", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30", tmp], check=True)
    os.replace(tmp, f"{OUT}/s{k:02d}.mp4"); shutil.rmtree(sd); print("scene", k, "done", flush=True)

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "info":
        print("total", round(TOTAL, 1), [round(c[0], 2) for c in CUT])
        for p in PLAN: print(f"{p['at']:7.2f} late {p['at'] - p['want']:4.2f}  {p['text']}")
    elif cmd == "sheet":
        ks = [int(x) for x in sys.argv[2].split(",")]
        fr = [float(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else (0.08, 0.35, 0.62, 0.9)
        rows = [[frame(k, CUT[k][0] * f).resize((270, 480)) for f in fr] for k in ks]
        sh = Image.new("RGB", (len(fr) * 275, len(rows) * 485), (238, 234, 226))
        for r, row in enumerate(rows):
            for c, im in enumerate(row): sh.paste(im, (c * 275, r * 485))
        sh.save(M + "shots/v26_sheet.jpg", quality=85)
    elif cmd == "render":
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
