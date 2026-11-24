# Cut 17 (from 16, owner's 12 notes): opening without the board's frame edges; every medal green (u13_day); THOROUGHBRED
# unravels into the golden thread that runs to the Jockey Club; the Derby (Epsom) in place of the July Cup; a slower,
# building stud and gold reveal; cards stay cards in the stable strip, the bronze already in it; a clean light to
# Tattersalls; slower bidding (going once, going twice); a slower silver reveal with a silver glow; Your Stables zoomed
# in and the three cards laid out over the full screen; the light to Warren Hill and the live strings galloping, with
# a training dock; then the growth through the ages, and the end for now.
# python3 v17.py render [k,..] | sheet [k,..] | still t
import sys, os, json, glob, math, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import v16
from v16 import cache, seg, clamp, card_at, reveal_frame, stud_bg, stud_bg_k, tatts_bg, poly_glow, name_in_light, ST_TR as _old
import look, story, hub, opening13
import mock_draw as MD, mock_stud as MS, mock_card as MC, mock_trans as MT, mock_tatts as TT, mock_auc2 as A2, mock_stables as SB
import trans_jc_stud as TJ, mock_auc_stab as AS
import v15

M = "/home/claude/mkt/"; OUT = M + "out17/main"
J = json.load(open(M + "trails.json")); T = story.TIER; K = TJ.K

# ------------------------------------------------------------------ the races: the Derby in place of the July Cup
MD.RACES[:] = [("rowley", "The Rowley Mile", "Group 1", "1m", "2000 Guineas Stakes", "3YO", "£300,000", 1),
               ("epsom", "Epsom Downs", "Group 1", "1m4f", "The Derby", "3YO", "£300,000", 3),
               ("york", "York", "Group 1", "1m2f", "Juddmonte International", "3YO+", "£300,000", 2),
               ("ascot", "Royal Ascot", "Group 1", "1m2f", "Prince of Wales's Stakes", "4YO+", "£300,000", 2)]
MD.CX["epsom"] = 0.5

# ------------------------------------------------------------------ smooth paths
def chaikin(pts, n=3):
    for _ in range(n):
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            out += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        out.append(pts[-1]); pts = out
    return pts
def loop_from(poly, near):
    """The outline as a closed loop starting at the corner nearest `near` (so the light runs straight on round it)."""
    i = min(range(len(poly)), key=lambda k: (poly[k][0] - near[0]) ** 2 + (poly[k][1] - near[1]) ** 2)
    p = poly[i:] + poly[:i]; return p + [p[0]]
def trim_to(pts, poly):
    """Stop a route where it first comes within reach of the place's outline (no hook into the gate)."""
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
    best = min(range(len(pts)), key=lambda k: min((pts[k][0] - q[0]) ** 2 + (pts[k][1] - q[1]) ** 2 for q in poly))
    return pts[:best + 1], min(poly, key=lambda q: (pts[best][0] - q[0]) ** 2 + (pts[best][1] - q[1]) ** 2)

# ------------------------------------------------------------------ a board camera that can zoom: (x0, y0, z) in screen-board pixels
BIG = TJ.BOARD                                              # the board at K (1920 high)
def board_cam(x0, y0, z, dim=0.55):
    w, h = W / z, H / z; x0 = clamp(x0, 0, BIG.width - w); y0 = clamp(y0, 0, BIG.height - h)
    im = BIG.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + w, y0 + h)) if z != 1 else BIG.crop((int(x0), 0, int(x0) + W, H))
    return ImageEnhance.Brightness(im).enhance(dim), (x0, y0, z)
def to_scr(pts, cam):
    x0, y0, z = cam; return [((x * K - x0) * z, (y * K - y0) * z) for x, y in pts]
def comet_scr(img, spts, tail=90, w=5):
    return TJ.comet(img, [(x / K, y / K) for x, y in spts], 0, tail=tail, w=w)
def glow_poly_scr(img, spts, a):
    if a <= 0: return img
    lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).line(spts, fill=(255, 190, 100), width=14, joint="curve")
    img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * a)))
    ImageDraw.Draw(img).line(spts, fill=tuple(int(v * a) for v in (255, 236, 200)), width=3, joint="curve"); return img
def cam_x(bx): return clamp(bx * K - W / 2, 0, BIG.width - W)

def travel(t, route, poly, cams, t_go, t_loop, t_name, name, name_y, dock=None, dim=0.55):
    """The light's journey: along the route (camera from cams[0] to cams[1]), round the place, then its name in light."""
    c0, c1 = cams
    u = ease(clamp(t / t_go)); uc = ease(clamp(t / (t_go + 0.4)))
    cam = tuple(c0[i] + (c1[i] - c0[i]) * uc for i in range(3))
    img, cam = board_cam(*cam, dim=dim)
    if t < t_go:
        n = max(2, int(u * (len(route) - 1)) + 1); img = comet_scr(img, to_scr(route[:n], cam))
    elif t < t_go + t_loop:
        v = (t - t_go) / t_loop; n = max(2, int(v * (len(poly) - 1)) + 1)
        img = glow_poly_scr(img, to_scr(poly, cam), 0.6 * v); img = comet_scr(img, to_scr(route[-40:] + poly[:n], cam) if n < 40 else to_scr(poly[:n], cam))
    else:
        img = glow_poly_scr(img, to_scr(poly, cam), 0.6 * (1 - seg(t, t_go + t_loop + 0.6, t_go + t_loop + 1.4)))
        w = seg(t, t_name, t_name + 0.7); img = name_in_light(img, name, W // 2, name_y, w)
        if w < 1: img = TJ.head(img, int(W // 2 - 360 + 720 * w), name_y + 40)
    if dock is not None: img = dock2(img, dock)
    return img, cam

# ------------------------------------------------------------------ the stable strip: the game's cards in their stalls
FOLD = ["reveal_gold_full", "reveal_silver_full", "reveal_bronze_full"]; TIERS = ["gold", "silver", "bronze"]
DY = 1300; SW = 150
def slot_xy(i):
    c = AS.card_of(FOLD[i], SW); cx = W // 2 + (i - 1) * 290
    return cx - SW // 2, DY + 64, c
def dock2(img, filled, a=1.0):
    if a <= 0: return img
    lay = img.copy(); d = ImageDraw.Draw(lay)
    d.rounded_rectangle([70, DY, W - 70, DY + 300], 26, fill=(14, 26, 21), outline=(201, 154, 60), width=3)
    look.kicker_line(lay, "YOUR STABLE", DY + 22, size=24)
    for i in range(3):
        x, y, c = slot_xy(i); rim = T[TIERS[i]]
        if filled[i]:
            lay = story.place(lay, c, x, y, 1.0, glow_col=rim, glow=0.25)
        else:
            dd = ImageDraw.Draw(lay); x0, y0, x1, y1 = x - 10, y - 8, x + SW + 10, y + c.height + 8
            for k in range(int(x0), int(x1), 18): dd.line([(k, y0), (min(x1, k + 9), y0)], fill=rim, width=2); dd.line([(k, y1), (min(x1, k + 9), y1)], fill=rim, width=2)
            for k in range(int(y0), int(y1), 18): dd.line([(x0, k), (x0, min(y1, k + 9))], fill=rim, width=2); dd.line([(x1, k), (x1, min(y1, k + 9))], fill=rim, width=2)
    return lay if a >= 1 else Image.blend(img, lay, a)
def into_stall(img, i, u, x0=None, y0=250, w0=860):
    """A revealed card shrinking into its stall, still a card all the way."""
    x1, y1, c1 = slot_xy(i)
    w = int(w0 + (SW - w0) * u); c = AS.card_of(FOLD[i], 860).resize((w, int(AS.card_of(FOLD[i], 860).height * w / 860)), Image.LANCZOS)
    xs = (W - w0) // 2 if x0 is None else x0
    x = int(xs + (x1 - xs) * u); y = int(y0 + (y1 - y0) * u)
    return story.place(img, c, x, y, 1.0, glow_col=T[TIERS[i]], glow=0.4 * (1 - u))

# ------------------------------------------------------------------ 0 the opening, without the frame's edges
opening13.DAY[:] = sorted(glob.glob(M + "frames/u13_day/*.jpg")) or opening13.DAY
T_END = opening13.T_LAND - opening13.XF + (len(opening13.DAY) - 1) / 30.0
def s_opening(t):
    img = opening13.opening(t)
    z = 1.045; w, h = W / z, H / z
    return img.resize((W, H), Image.BICUBIC, box=((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2))

# ------------------------------------------------------------------ 1 THOROUGHBRED unravels into the thread to the Jockey Club
JPOLY = J["sites"]["jockey"]
def lockup_layer():
    lay = Image.new("RGB", (W, H), (0, 0, 0)); return look.lockup(lay, 250, None, alpha=1.0, scale=0.9)
def s_thread(t):
    S_end = BIG.width - W; S_jc = cam_x(662)
    # the live board's last look, melting into the painting
    u = ease(clamp((t - 2.6) / 1.9)); x0 = S_end + (S_jc - S_end) * u
    img, cam = board_cam(x0, 0, 1.0, dim=0.55 - 0.05 * u)
    if t < 0.6:
        live = s_opening(T_END - 0.01); img = Image.blend(live, img, ease(t / 0.6))
    lay = cache("lockup", lockup_layer); m = lay.convert("L").point(lambda v: 255 if v > 8 else 0); bb = m.getbbox()
    ta = seg(t, 0.3, 1.0)
    # the letters gather from the right into a spark at the start of the name
    g = seg(t, 1.7, 2.6); b = bb[2] - (bb[2] - bb[0]) * g
    if ta > 0 and b > bb[0] + 2:
        cut = lay.copy(); ImageDraw.Draw(cut).rectangle([int(b), 0, W, H], fill=(0, 0, 0))
        img = ImageChops.add(img, cut.point(lambda v: int(v * ta)))
    hy = (bb[1] + bb[3]) // 2; hx = b if g < 1 else bb[0]
    # the thread: from the name down across the board to the Jockey Club, the camera following
    start_b = ((bb[0] + S_end) / K, hy / K)             # where the spark leaves the name, in board pixels
    jl = loop_from(JPOLY, (680, 580))
    route = chaikin([start_b, ((start_b[0] + jl[0][0]) / 2, 330), (jl[0][0] + 30, jl[0][1] - 90), jl[0]], 3)
    route = TJ.resample(route, 220)
    if 1.7 <= t < 2.6: img = TJ.head(img, int(hx), int(hy))
    if 2.6 <= t < 4.5:
        v = ease((t - 2.6) / 1.9); n = max(2, int(v * (len(route) - 1)) + 1)
        img = comet_scr(img, to_scr(route[:n], cam))
    elif 4.5 <= t < 5.5:
        loop = TJ.resample(jl, 160); v = (t - 4.5) / 1.0; n = max(2, int(v * (len(loop) - 1)) + 1)
        img = glow_poly_scr(img, to_scr(jl, cam), 0.6 * v); img = comet_scr(img, to_scr(loop[:n], cam), tail=60)
    elif t >= 5.5:
        img = glow_poly_scr(img, to_scr(jl, cam), 0.6)
        w = seg(t, 5.5, 6.2); img = name_in_light(img, "THE JOCKEY CLUB", W // 2, 560, w)
        if w < 1: img = TJ.head(img, int(W // 2 - 400 + 800 * w), 600)
    return img

# ------------------------------------------------------------------ 2 the map pushed back, the first card
def jc_still():
    img, cam = board_cam(cam_x(662), 0, 1.0, dim=0.5)
    img = glow_poly_scr(img, to_scr(loop_from(JPOLY, (680, 580)), cam), 0.6)
    return name_in_light(img, "THE JOCKEY CLUB", W // 2, 560, 1.0)
def s_jc_push(t):
    m = cache("jcstill", jc_still)
    u = seg(t, 0.2, 1.6); sc = 1.0 - 0.14 * u
    bg = ImageEnhance.Brightness(m.filter(ImageFilter.GaussianBlur(1 + 17 * u))).enhance(1 - 0.65 * u)
    sm = m.resize((int(W * sc), int(H * sc)), Image.LANCZOS); sm = ImageEnhance.Brightness(sm.filter(ImageFilter.GaussianBlur(3 * u))).enhance(1 - 0.45 * u)
    bg.paste(sm, ((W - sm.width) // 2, (H - sm.height) // 2))
    img = MD.header(bg, seg(t, 0.9, 1.6))
    v = seg(t, 1.6, 3.2)
    if v > 0:
        img = Image.blend(img, MD.header(v16.course(0), 1.0), ease((t - 2.4) / 0.8))
        img = MD.carousel(img, 0, offset=-(1 - v) * 1.6)
    return img

# ------------------------------------------------------------------ 5 the stud, slower, building
def stud_o(t):
    if t < 4.8: return 3.0
    if t < 5.7: return 3.0 - ease((t - 4.8) / 0.9)
    if t < 6.7: return 2.0
    if t < 7.8: return 2.0 - ease((t - 6.7) / 1.1)
    return 1.0
def s_stud(t):
    img = stud_bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    g3 = seg(t, 1.0, 2.4); fade = 0.45 * g3 + 0.15 * seg(t, 2.6, 3.4)
    t2 = MS.tree(img.copy(), 2)
    img = t2
    if g3 > 0:
        t3 = MS.tree(stud_bg_k(), 3, fade_old=fade); img = t3 if g3 >= 1 else Image.blend(t2, t3, g3)
        if t < 3.0:
            st = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(st); off = int((t * 700) % 240)
            for k in range(9): d.line([(60 + k * 120, 200 + off), (60 + k * 120, 360 + off)], fill=(255, 210, 140), width=3)
            img = ImageChops.add(img, st.filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.5 * g3 * (1 - seg(t, 2.4, 3.0)))))
    dl = seg(t, 2.8, 3.6)
    img = story.light_path(img, [(300, 740), (300, 805)], dl, w=3); img = story.light_path(img, [(780, 740), (780, 805)], dl, w=3)
    ca = seg(t, 3.3, 4.0)
    if ca > 0:
        ch = seg(t, 8.0, 8.6)
        if t > 8.6: ch = 0.7 + 0.3 * (0.5 + 0.5 * math.cos((t - 8.6) * 2 * math.pi / 0.9))      # a heartbeat
        lay = v16.stud_carousel(img.copy(), stud_o(t), chosen=ch); lay = MS.mare(lay)
        img = Image.blend(img, lay, ca)
    jl = seg(t, 8.8, 10.2)
    if jl > 0:
        img = story.light_path(img, [(300, 1265), (300, 1320), (540, 1320), (540, 1360)], jl)
        img = story.light_path(img, [(785, 1265), (785, 1320), (540, 1320)], jl)
    sw = seg(t, 10.0, 11.4)
    if sw > 0:      # the spark where the lines meet, gathering, then swelling into the light of the reveal
        r = 40 + 60 * sw + 640 * seg(t, 11.2, 12.0); y = 1360 - int(420 * seg(t, 11.2, 12.0))
        img = A2.glow(img, 540, y, int(r), (255, 214, 140), 0.6 + 0.9 * seg(t, 11.0, 12.0))
    return img

# ------------------------------------------------------------------ 6 / 12 the reveals, nearer the game's own speed
def reveal(t, folder, bg, kicker, name, line, tint, speed=40.0, t_name=9.2):
    img = bg.copy(); look.kicker_line(img, kicker, 150)
    i = int(min(419, t * speed)); burst = 200 / speed
    ra = 0.25 + 0.75 * seg(t, burst - 0.6, burst + 0.6)
    img = ImageChops.add(img, Image.merge("RGB", [MC.rays(img.size, W // 2, 900, ra).point(lambda v, k=k: int(v * k)) for k in tint]))
    c, pad = card_at(folder, i); img.paste(c.convert("RGB"), ((W - c.width) // 2, 250 - pad), c.split()[3])
    na = seg(t, t_name, t_name + 0.7)
    if na > 0:
        y = 250 + AS.card_of(folder, 860).height + 40
        look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), name, font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=10, sh=200)
        look.kicker_line(img, line, y + 96, alpha=na, size=32)
    return img
GOLD_T = (1.0, 0.75, 0.35); SILVER_T = (0.80, 0.85, 0.95)
def s_gold(t):
    img = reveal(t, "reveal_gold_full", stud_bg(), "THE NATIONAL STUD", "PAPER KITE", "GOLD · 2YO COLT", GOLD_T)
    if t < 0.6: img = Image.blend(A2.glow(img, 540, 940, 760, (255, 214, 140), 1.4), img, ease(t / 0.6))
    return img
def s_silver(t):
    img = reveal(t, "reveal_silver_full", tatts_bg(), "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT", SILVER_T)
    if t < 0.6: img = Image.blend(A2.glow(img, 540, 940, 760, (225, 232, 242), 1.3), img, ease(t / 0.6))
    return img

# ------------------------------------------------------------------ 7 / 13 into the stalls (the bronze is already there)
def s_stall1(t):
    img = cache("s1bg", lambda: story.backdrop(0, 5, 0.58, 0.46))
    img = dock2(img, [t > 1.55, False, True], a=seg(t, 0, 0.4))
    u = seg(t, 0.2, 1.6)
    return into_stall(img, 0, u) if t <= 1.6 else img
def s_stall2(t):
    img = v16.map80(); img = dock2(img, [True, t > 1.55, True], a=seg(t, 0, 0.4))
    u = seg(t, 0.2, 1.6)
    return into_stall(img, 1, u) if t <= 1.6 else img

# ------------------------------------------------------------------ 8 the light down the road to Tattersalls (clean)
TPOLY = J["sites"]["tatts"]
_r, _near = trim_to(J["trails"]["stud>tatts"], TPOLY)
T_LOOP = loop_from(TPOLY, _near); T_ROUTE = TJ.resample(chaikin(_r + [T_LOOP[0]], 3), 360); T_LOOP_R = TJ.resample(chaikin(T_LOOP, 2), 260)
def s_to_tatts(t):
    c0 = (cam_x(1192), 0, 1.0); c1 = (cam_x(sum(p[0] for p in TPOLY) / len(TPOLY)), 0, 1.0)
    img, cam = travel(t, T_ROUTE, T_LOOP_R, (c0, c1), 3.0, 1.1, 4.2, "TATTERSALLS", 720, dock=[True, False, True])
    return img

# ------------------------------------------------------------------ 10 the sale ring, slower, going once, going twice
v16.BIDS[:] = [(2.0, 100000, "you"), (3.3, 120000, "a"), (4.4, 140000, "you"), (5.5, 160000, "b"), (6.6, 170000, "you"), (7.8, 200000, "b"), (9.0, 225000, "you")]
SOLD = 11.2
def s_ring(t):
    # play the cut-16 ring on a stretched clock for the bidding, with our own hammer timing
    v16.SOLD_T = SOLD
    img = v16.s_ring(t)
    if 9.6 <= t < SOLD:       # the auctioneer: going once, going twice
        word = "Going once…" if t < 10.4 else "Going twice…"
        a = seg(t, 9.6 if t < 10.4 else 10.4, (9.6 if t < 10.4 else 10.4) + 0.2)
        d = ImageDraw.Draw(img); f = font("sans6", 30); y = 1380
        d.rounded_rectangle([W - 130 - 300, y + 18, W - 120, y + 64], 10, fill=(250, 245, 234))
        d.text((W - 130 - d.textlength(word, font=f), y + 26), word, font=f, fill=(150, 40, 40))
    return img

# ------------------------------------------------------------------ 14 the light to Your Stables, zoomed in so it sits mid-screen
SPOLY = J["sites"]["stables"]
_r2, _near2 = trim_to(J["trails"]["tatts>stables"], SPOLY)
S_LOOP = loop_from(SPOLY, _near2); S_ROUTE = TJ.resample(chaikin(_r2 + [S_LOOP[0]], 3), 160); S_LOOP_R = TJ.resample(chaikin(S_LOOP, 2), 260)
SCX = sum(p[0] for p in SPOLY) / len(SPOLY) * K; SCY = sum(p[1] for p in SPOLY) / len(SPOLY) * K
ZS = 1.7; CAM_ST = (SCX - W / ZS / 2, SCY - H / ZS / 2 - 80, ZS)
def s_to_stables(t):
    c0 = (cam_x(sum(p[0] for p in TPOLY) / len(TPOLY)), 0, 1.0)
    img, cam = travel(t, S_ROUTE, S_LOOP_R, (c0, CAM_ST), 1.4, 1.1, 2.6, "YOUR STABLES", 860, dock=None)
    return dock2(img, [True, True, True], a=1 - seg(t, 0.0, 0.8))

# ------------------------------------------------------------------ 15 the yard: the three cards over the full screen
def layout():
    g = AS.card_of(FOLD[0], 460); s = AS.card_of(FOLD[1], 400)
    return {0: ((W - 460) // 2, 200, 460), 1: (70, 905, 400), 2: (W - 470, 905, 400)}, g.height, s.height
def yard_bg():
    img, cam = board_cam(*CAM_ST, dim=0.5); img = glow_poly_scr(img, to_scr(S_LOOP_R, cam), 0.3)
    return ImageEnhance.Brightness(img.filter(ImageFilter.GaussianBlur(5))).enhance(0.75)
def s_yard(t):
    img = cache("yardbg2", yard_bg); look.kicker_line(img, "YOUR STABLES", 150, alpha=seg(t, 0, 0.5))
    L, gh, sh = layout()
    order = [(2, 0.2), (0, 1.6), (1, 1.85)]            # the bronze first: it was already here
    for i, t0 in order:
        u = seg(t, t0, t0 + 1.0); x1, y1, w1 = L[i]
        sx, sy, _ = slot_xy(i)
        x = sx + (x1 - sx) * u; y = sy + (y1 - sy) * u; w = int(SW + (w1 - SW) * u)
        c = AS.card_of(FOLD[i], 860); c = c.resize((w, int(c.height * w / 860)), Image.LANCZOS)
        pulse = 0.35 + 0.15 * math.sin(t * 3.0) if i == 2 else 0.3
        img = story.place(img, c, int(x), int(y), 1.0, glow_col=T[TIERS[i]], glow=pulse * (0.4 + 0.6 * u))
        na = seg(t, t0 + 0.8, t0 + 1.3)
        if na > 0:
            nm = ["PAPER KITE", "LANTERN HILL", "HEDGE SPARROW"][i]; sub = ["GOLD · 2YO", "SILVER · 2YO", "BRONZE · 3YO"][i]
            yy = y1 + (gh if i == 0 else sh) + 16
            look.shadowed_mask_paste(img, look.text_mask(img.size, (x1 + w1 // 2, yy), nm, font("sans6", 40 if i == 0 else 34), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=8, sh=200)
            look.kicker_line(img, sub, yy + (52 if i == 0 else 46), alpha=na, size=24)
    if t < 2.6:   # the strip lets them go, then folds away
        img = dock2(img, [t < 1.6, t < 1.85, t < 0.2], a=1 - seg(t, 2.0, 2.6))
    return img

# ------------------------------------------------------------------ 16 the light to Warren Hill, then the strings on the gallops
WPOLY = J["sites"]["warren"]
_r3, _near3 = trim_to(J["trails"]["stables>warren"], WPOLY)
W_LOOP = loop_from(WPOLY, _near3); W_ROUTE = TJ.resample(chaikin(_r3 + [W_LOOP[0]], 3), 380); W_LOOP_R = TJ.resample(chaikin(W_LOOP, 2), 300)
WAR = sorted(glob.glob(M + "frames/u13_warren/*.jpg"))
WCROP = (20, 330, 900, 1894)
def warren_frame(t, z):
    if not WAR: return Image.new("RGB", (W, H), (40, 50, 40))
    f = WAR[min(len(WAR) - 1, int(t * 30))]; im = Image.open(f).convert("RGB")
    x0, y0, x1, y1 = WCROP; cw, ch = (x1 - x0) / z, (y1 - y0) / z; cx, cy = (x0 + x1) / 2 + 40 * (z - 1), (y0 + y1) / 2 - 60 * (z - 1)
    im = im.resize((W, H), Image.BICUBIC, box=(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2))
    return ImageEnhance.Brightness(ImageEnhance.Contrast(im).enhance(1.12)).enhance(0.88)
def train_dock(img, a):
    if a <= 0: return img
    lay = img.copy(); d = ImageDraw.Draw(lay); y = 1420
    d.rounded_rectangle([70, y, W - 70, y + 170], 26, fill=(14, 26, 21), outline=(201, 154, 60), width=3)
    look.kicker_line(lay, "IN TRAINING · WARREN HILL", y + 20, size=24)
    for i, (nm, tier, pn) in enumerate([("PAPER KITE", "gold", 2), ("LANTERN HILL", "silver", 4), ("HEDGE SPARROW", "bronze", 8)]):
        cx = W // 2 + (i - 1) * 300; col = T[tier]
        d = ImageDraw.Draw(lay); d.rounded_rectangle([cx - 135, y + 64, cx + 135, y + 146], 41, fill=(20, 40, 32), outline=col, width=3)
        p = story.portrait(pn, 46); lay = story.place(lay, p, cx - 120, y + 70, 1.0)
        f = font("sans6", 24 if len(nm) < 12 else 21); d = ImageDraw.Draw(lay)
        d.text((cx - 64, y + 90), nm, font=f, fill=col)
    return Image.blend(img, lay, a) if a < 1 else lay
def s_warren(t):
    c0 = (CAM_ST[0], CAM_ST[1], CAM_ST[2]); wcx = sum(p[0] for p in WPOLY) / len(WPOLY) * K; wcy = sum(p[1] for p in WPOLY) / len(WPOLY) * K
    c1 = (wcx - W / 1.25 / 2, wcy - H / 1.25 / 2, 1.25)
    if t < 5.0:
        img, cam = travel(t, W_ROUTE, W_LOOP_R, (c0, c1), 2.2, 1.1, 3.3, "WARREN HILL", 420)
    if t >= 4.4:      # into the live board: the strings working up the hill
        z = 1.0 + 0.08 * seg(t, 4.4, 11.0)
        live = warren_frame(t - 4.4, z)
        img = live if t >= 5.0 else Image.blend(img, live, ease((t - 4.4) / 0.6))
        if t < 6.0: img = name_in_light(img, "WARREN HILL", W // 2, 420, 1.0, seg(t, 5.0, 6.0))
    return train_dock(img, seg(t, 5.4, 6.0))

# ------------------------------------------------------------------ 17 each to its potential (the end, for now)
def s_potential(t): return v16.s_potential(t)

# ------------------------------------------------------------------ the cut
CUT = [
    (T_END, s_opening, 0.0, [(3.9, 7.6, "Before the world wakes, Newmarket stirs."), (8.1, 11.7, "Welcome to the home of British racing."), (12.2, 17.6, "Every corner of the Heath has a story to tell.")]),
    (7.0, s_thread, 0.5, [(2.2, 6.9, "For generations, the great races have been planned here.")]),
    (3.2, s_jc_push, 0.0, []),
    (7.0, v16.s_races, 0.0, [(0.5, 3.5, "Each one has crowned its champions…"), (3.9, 6.9, "…and each one is waiting for the next.")]),
    (7.6, v16.s_jc_stud, 0.0, [(0.5, 4.6, "Now it's time to write your chapter."), (6.7, 10.0, "Every champion is shaped by generations…")]),
    (12.0, s_stud, 0.0, [(2.8, 4.8, "…their names written in the stud book…"), (5.2, 8.6, "…and the next one is yours to choose."), (9.0, 11.6, "Choose well…")]),
    (10.6, s_gold, 0.4, []),
    (1.9, s_stall1, 0.0, [(0.2, 2.6, "Some champions you breed…")]),
    (6.6, s_to_tatts, 0.5, [(1.0, 3.4, "…others you buy."), (4.4, 8.0, "For centuries, champions have changed hands at Tattersalls.")]),
    (7.2, v16.s_books, 0.5, [(1.7, 3.6, "Every horse in the sale has its page in the book…"), (3.8, 5.4, "…its pedigree, its promise…"), (5.6, 7.4, "Find the one the others have missed…")]),
    (13.4, s_ring, 0.5, [(0.8, 11.0, "…then hold your nerve."), (11.5, 13.2, "Knocked down to you.")]),
    (10.6, s_silver, 0.4, []),
    (1.9, s_stall2, 0.0, [(0.2, 2.8, "A star, bought in the historic sale ring.")]),
    (4.8, s_to_stables, 0.5, [(1.4, 4.6, "Behind the gates of your yard…")]),
    (5.6, s_yard, 0.5, [(0.4, 2.0, "…your first horse has been waiting."), (2.4, 5.4, "Three horses. Each with something to prove.")]),
    (11.0, s_warren, 0.5, [(5.2, 10.8, "Every morning, out on the Heath…")]),
    (5.8, s_potential, 0.0, [(0.5, 5.2, "…until each one reaches its potential.")]),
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
        rows = []
        for k in ks:
            d = CUT[k][0]; rows.append([frame(k, d * f).resize((270, 480)) for f in fr])
        sh = Image.new("RGB", (len(fr) * 275, len(rows) * 485), (238, 234, 226))
        for r, row in enumerate(rows):
            for c, im in enumerate(row): sh.paste(im, (c * 275, r * 485))
        sh.save(M + "shots/v17_sheet.jpg", quality=85); print("total", TOTAL, [round(s, 1) for s in STARTS])
    elif cmd == "render":
        os.makedirs(OUT, exist_ok=True)
        ks = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else range(len(CUT))
        for k in ks: render_scene(k)
