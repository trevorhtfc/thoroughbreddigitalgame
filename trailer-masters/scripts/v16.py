# Cut 16: the story stage, start to "Your chapter starts here".
# Opening (Thoroughbred, the board folds out, the pan) -> the Jockey Club and the great races (carousel over the courses)
# -> the light to the National Stud -> bloodlines, the stallions, the pick -> the game's gold reveal -> stall 1 -> the
# light down the road to Tattersalls -> the books -> our lot -> the sale ring comes alive (the bidding) -> the silver
# reveal -> stall 2 -> the light to Your Stables -> the bronze already waiting -> the yard -> the Heath at first light
# -> develop -> each to its potential -> your string and its races.
# python3 v16.py render [k,k..] | still t | sheet
import sys, os, json, glob, math, shutil, subprocess
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, story, hub
import mock_draw as MD, mock_stud as MS, mock_card as MC, mock_trans as MT, mock_tatts as TT
import mock_auc_stab as AS, mock_auc2 as A2, mock_stables as SB, trans_jc_stud as TJ
import v15

M = "/home/claude/mkt/"; OUT = M + "out16/main"
J = json.load(open(M + "trails.json"))
T = story.TIER
TJ.sub = lambda img, text, a: img          # subtitles come from one timeline here
AS.card_of = lru_cache(maxsize=64)(AS.card_of)

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def seg(t, a, b): return ease((t - a) / (b - a))

# ------------------------------------------------------------------ cached backgrounds
_C = {}
def cache(key, fn):
    if key not in _C: _C[key] = fn()
    return _C[key].copy()
def stud_bg(): return cache("stud", MS.bg)
def tatts_bg(): return cache("tatts", lambda: TT.tatts_bg(0.45))
def map80(dim=0.5, blur=3, cy=0.62): return cache(("m80", dim, blur, cy), lambda: MT.map_at(80, 1.15, 0.494, cy, blur=blur, dim=dim))
def yard_bg(): return cache("yard", lambda: story.backdrop(0, 95, 0.494, 0.8))
def course(i): return cache(("c", i), lambda: MD.course_bg(MD.RACES[i][0]))

def reveal_frame(folder, i, width=860):
    fs = sorted(glob.glob(M + f"frames/{folder}/*.png")); c = Image.open(fs[min(len(fs) - 1, i)]).convert("RGBA")
    bb = c.split()[3].getbbox() or (0, 0, c.width, c.height)
    return c, bb

# the game's reveal is ~14 s; we play it at about twice the speed, holding the end
def reveal_index(t):
    if t < 1.2: return int(t / 1.2 * 60)
    if t < 3.6: return int(60 + (t - 1.2) / 2.4 * 160)
    return int(min(419, 220 + (t - 3.6) / 2.6 * 199))

_BB = {}
def card_at(folder, i, width=860):
    """Frame i of a filmed reveal, cropped to the final card's box so it doesn't jump about while it spins."""
    if folder not in _BB:
        c, bb = reveal_frame(folder, 419); _BB[folder] = bb
    c, _ = reveal_frame(folder, i); bb = _BB[folder]
    pad = 60; box = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(c.width, bb[2] + pad), min(c.height, bb[3] + pad))
    c = c.crop(box); k = (width + 2 * pad * width / (bb[2] - bb[0])) / c.width
    c = c.resize((int(c.width * k), int(c.height * k)), Image.LANCZOS)
    return c, int(pad * width / (bb[2] - bb[0]))

def reveal_scene(t, bg, folder, kicker, name, line, y0=250):
    img = bg.copy(); look.kicker_line(img, kicker, 150)
    ra = 0.25 + 0.75 * seg(t, 2.6, 3.6)
    img = ImageChops.add(img, Image.merge("RGB", [MC.rays(img.size, W // 2, 900, ra).point(lambda v: int(v * k)) for k in (1.0, 0.75, 0.35)]))
    c, pad = card_at(folder, reveal_index(t))
    img.paste(c.convert("RGB"), ((W - c.width) // 2, y0 - pad), c.split()[3])
    na = seg(t, 4.6, 5.3)
    if na > 0:
        fc = AS.card_of(folder, 860); y = y0 + fc.height + 40
        look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), name, font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=10, sh=200)
        look.kicker_line(img, line, y + 96, alpha=na, size=32)
    return img

def shrink_to_stall(img, folder, u, slot):
    """The revealed card shrinking down into its stall in the strip."""
    c = AS.card_of(folder, 860)
    w = int(860 * (1 - 0.8 * u)); c = c.resize((w, int(c.height * w / c.width)), Image.LANCZOS)
    tx = 180 + slot * 250 + 95
    x = int(W / 2 - w / 2 + (tx - W / 2) * u); y = int(250 + (1450 - 250) * u)
    img.paste(c.convert("RGB"), (x, y), c.split()[3].point(lambda v: int(v * (1 - 0.6 * ease((u - 0.75) / 0.25)))))
    return img

def poly_glow(img, poly, S, a, u=1.0):
    if a <= 0: return img
    sp = [((x - S) * TJ.K, y * TJ.K) for x, y in poly + [poly[0]]]
    lay = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(lay); d.line(sp, fill=(255, 190, 100), width=14, joint="curve")
    img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * a)))
    ImageDraw.Draw(img).line(sp, fill=tuple(int(v * a) for v in (255, 236, 200)), width=3, joint="curve")
    return img

def name_in_light(img, name, x, y, u_in, u_out=0.0):
    """The light writes the place's name, then (u_out) the letters fade back into a soft glow."""
    if u_in <= 0: return img
    if u_out <= 0: return MT.light_name(img, name, x, y, u_in)
    lay = MT.light_name(Image.new("RGB", img.size, (0, 0, 0)), name, x, y, 1.0)
    return ImageChops.add(img, lay.point(lambda v: int(v * (1 - u_out))))

# ------------------------------------------------------------------ 0 opening (as cut 15)
import opening13
def s_opening(t): return opening13.opening(t)

# ------------------------------------------------------------------ 1 the Jockey Club: the map pushed back
def s_jc_push(t):
    m = hub.hub_frame(160, 1.0)
    u = seg(t, 0.2, 1.6); sc = 1.0 - 0.14 * u
    bg = ImageEnhance.Brightness(m.filter(ImageFilter.GaussianBlur(1 + 17 * u))).enhance(1 - 0.65 * u)
    sm = m.resize((int(W * sc), int(H * sc)), Image.LANCZOS)
    sm = ImageEnhance.Brightness(sm.filter(ImageFilter.GaussianBlur(3 * u))).enhance(1 - 0.45 * u)
    bg.paste(sm, ((W - sm.width) // 2, (H - sm.height) // 2))
    img = MD.header(bg, seg(t, 0.9, 1.6))
    # the first race card glides in from the right, and the Rowley Mile comes up behind as the map goes
    v = seg(t, 1.6, 3.2)
    if v > 0:
        img = Image.blend(img, MD.header(course(0), 1.0), ease((t - 2.4) / 0.8))
        img = MD.carousel(img, 0, offset=-(1 - v) * 1.6)
    return img

# ------------------------------------------------------------------ 2 the great races: the carousel
def car_pos(t):
    p, t0 = 0.0, 0.0
    for hold, i in ((1.3, 1), (1.2, 2), (1.2, 3)):
        if t < t0 + hold: return p
        if t < t0 + hold + 0.6: return p + ease((t - t0 - hold) / 0.6)
        p = float(i); t0 += hold + 0.6
    return p
def s_races(t):
    p = car_pos(t); i0 = int(p); f = p - i0
    bg = course(i0) if f < 0.01 else Image.blend(course(i0), course(min(3, i0 + 1)), f)
    img = MD.header(bg, 1.0)
    return MD.carousel(img, 0, offset=p)

# ------------------------------------------------------------------ 3 the light to the stud (approved transition)
def s_jc_stud(t): return TJ.frame(t)

# ------------------------------------------------------------------ 4 the stud: bloodlines, the stallions, the pick
def stud_carousel(img, o, chosen=0.0, y=820):
    for i, s in enumerate(MS.STALLIONS):
        k = i - o
        if k > 0.6 or k < -1.4: continue
        a = clamp((0.6 - k) / 0.4) * clamp((k + 1.4) / 0.3)
        sc = 1.0 - 0.3 * min(1, abs(k)); w = int(330 * sc)
        on = abs(k) < 0.3
        c = MS.stallion_card(s, w, a=(1.0 if on else 0.55) * a, chosen=on and chosen > 0.5)
        x = int(300 + k * 300 - w / 2); yy = int(y + (1 - sc) * 120)
        img = story.place(img, c, x, yy, 1.0, glow_col=(220, 160, 60) if on and chosen > 0 else None, glow=0.8 * chosen)
    return img

def s_stud(t):
    img = stud_bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    g3 = seg(t, 0.5, 1.4); fade = 0.45 * g3 + 0.15 * seg(t, 1.6, 2.4)
    t2 = MS.tree(img.copy(), 2)
    if g3 < 1: img = t2
    if g3 > 0:
        t3 = MS.tree(stud_bg_k(), 3, fade_old=fade)
        img = t3 if g3 >= 1 else Image.blend(t2, t3, g3)
        if t < 2.0:          # the older generations rushing past
            st = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(st); off = int((t * 900) % 240)
            for k in range(9): d.line([(60 + k * 120, 200 + off), (60 + k * 120, 360 + off)], fill=(255, 210, 140), width=3)
            img = ImageChops.add(img, st.filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.5 * g3 * (1 - seg(t, 1.5, 2.0)))))
    dl = seg(t, 1.8, 2.4)
    img = story.light_path(img, [(300, 740), (300, 805)], dl, w=3); img = story.light_path(img, [(780, 740), (780, 805)], dl, w=3)
    ca = seg(t, 2.0, 2.6)
    if ca > 0:
        o = 1.0 + 2.0 * (1 - seg(t, 2.2, 4.4))          # Bonny Ridge -> Juniper Monarch -> Fern Tower
        lay = stud_carousel(img.copy(), o, chosen=seg(t, 4.5, 5.0))
        lay = MS.mare(lay)
        img = Image.blend(img, lay, ca)
    jl = seg(t, 5.0, 5.8)
    if jl > 0:
        img = story.light_path(img, [(300, 1265), (300, 1320), (540, 1320), (540, 1360)], jl)
        img = story.light_path(img, [(785, 1265), (785, 1320), (540, 1320)], jl)
    fl = seg(t, 5.7, 6.6)
    if fl > 0:   # the spark where the lines meet swells into the light of the reveal
        img = A2.glow(img, 540, 1360 - int(420 * fl), int(60 + 700 * fl), (255, 214, 140), fl * 1.4)
    return img
def stud_bg_k():
    im = stud_bg(); look.kicker_line(im, "THE NATIONAL STUD", 150); return im

# ------------------------------------------------------------------ 5 the gold reveal; 6 into stall 1
def s_gold(t):
    bg = cache("gold_bg", lambda: stud_bg())
    img = reveal_scene(t, bg, "reveal_gold_full", "THE NATIONAL STUD", "PAPER KITE", "GOLD · 2YO COLT")
    if t < 0.5: img = Image.blend(A2.glow(img, 540, 940, 760, (255, 214, 140), 1.4), img, ease(t / 0.5))
    return img
def s_stall1(t):
    img = cache("s1bg", lambda: story.backdrop(0, 5, 0.58, 0.46)); img = MT.dock(img, [t > 1.25, False, False])
    return shrink_to_stall(img, "reveal_gold_full", seg(t, 0.1, 1.35), 0)

# ------------------------------------------------------------------ 7 the light down the road to Tattersalls
ST_TR = TJ.resample(J["trails"]["stud>tatts"], 170)
TPOLY = J["sites"]["tatts"]; TLOOP = TJ.resample(TPOLY + [TPOLY[0]], 120)
def s_to_tatts(t):
    S0 = TJ.cam_for(1192); S1 = TJ.cam_for(sum(p[0] for p in TPOLY) / len(TPOLY))
    if t < 2.8:
        u = ease(t / 2.8); n = max(2, int(u * (len(ST_TR) - 1)) + 1)
        S = S0 + (S1 - S0) * ease(t / 2.6)
        img = TJ.board_view(S, dim=0.56); img = TJ.comet(img, ST_TR[:n], S, tail=50)
    elif t < 3.8:
        u = (t - 2.8) / 1.0; n = max(2, int(u * (len(TLOOP) - 1)) + 1)
        img = TJ.board_view(S1, dim=0.54); img = poly_glow(img, TPOLY, S1, 0.6 * u); img = TJ.comet(img, TLOOP[:n], S1, tail=50)
    else:
        img = TJ.board_view(S1, dim=0.5 - 0.1 * seg(t, 5.0, 6.0)); img = poly_glow(img, TPOLY, S1, 0.6 * (1 - seg(t, 4.4, 5.2)))
        img = name_in_light(img, "TATTERSALLS", W // 2, 720, seg(t, 3.8, 4.5))
        if t < 4.5: img = TJ.head(img, int(W // 2 - 330 + 660 * seg(t, 3.8, 4.5)), 760)
    return MT.dock(img, [True, False, False])

# ------------------------------------------------------------------ 8 the books
FILL = [(31, "BAY COLT", "Orchard Gate", "Silver Hollow", ("Plume Rider", "Moss Rose"), ("Bell Spire", "Dawn Wind")),
        (22, "CHESTNUT FILLY", "Candle Rider", "Thistle Story", ("Meadow Drum", "Birch Rose"), ("Clover Crown", "Briar Rose"))]
_PG = {}
def pg(lot, mark=False):
    k = (lot[0], mark)
    if k not in _PG: _PG[k] = TT.page(470, 660, *lot, mark=mark)
    return _PG[k]
def ring_mark(page_im, u):
    im = page_im.copy(); d = ImageDraw.Draw(im); w, h = im.size
    if u > 0: d.arc([w * 0.24, h * 0.03, w * 0.76, h * 0.19], -200, -200 + 360 * u, fill=(176, 40, 32, 255), width=5)
    return im
def s_books(t):
    img = tatts_bg(); look.kicker_line(img, "TATTERSALLS · THE SALES" if t < 2.8 else "BOOK 1 · TOP PEDIGREES", 150, alpha=min(seg(t, 0.2, 0.7), 1 - seg(t, 2.4, 2.8)) if t < 2.8 else seg(t, 2.8, 3.2))
    if t < 3.0:
        a_all = 1 - seg(t, 2.5, 3.0)
        for i, (b, n, dx, rot) in enumerate([("Book 3", "Cheap and cheerful", 190, -9), ("Book 2", "The solid middle", -170, 7), ("Book 1", "Top pedigrees", 0, -2)]):
            u = seg(t, 0.15 + i * 0.3, 0.85 + i * 0.3)
            if u <= 0: continue
            c = cache(("cov", i), lambda b=b, n=n, rot=rot: TT.cover(520, 700, b, n).rotate(rot, resample=Image.BICUBIC, expand=True))
            if i == 2 and t > 2.0: z = 1 + 0.12 * seg(t, 2.0, 3.0); c = c.resize((int(c.width * z), int(c.height * z)), Image.LANCZOS)
            a = a_all if i < 2 else 1 - seg(t, 2.75, 3.0)
            c.putalpha(c.split()[3].point(lambda v: int(v * a)))
            x = W // 2 - c.width // 2 + dx; y = 470 - (2 - i) * 40 + int((1 - u) * 900)
            img = TT.shadowed(img, c, x, y, op=int(170 * a))
        return img
    # the book open, pages riffling back to ours
    seq = [(FILL[0], FILL[1]), (FILL[1], TT.LOTS[0]), (TT.LOTS[0], TT.LOTS[1]), (TT.LOTS[1], TT.LOTS[2])]
    a = seg(t, 3.0, 3.4); k = 0; flip = None; tt = t - 3.4
    if tt > 0:
        k = min(3, int(tt / 0.55)); f = (tt - k * 0.55) / 0.55
        if k < 3: flip = f
    l, r = seq[k]
    mark = seg(t, 5.5, 6.2)
    rp = ring_mark(pg(r), mark) if k == 3 else pg(r)
    if flip is not None:
        nl, nr = seq[k + 1]
        book = TT.open_book(img.copy(), pg(l), pg(r), flip=flip) if flip < 0.5 else TT.open_book(img.copy(), pg(nl), pg(nr) if k + 1 < 3 else ring_mark(pg(nr), 0), flip=flip)
    else:
        book = TT.open_book(img.copy(), pg(l), rp)
    img = Image.blend(img, book, a)
    pa = seg(t, 6.1, 6.7)
    if pa > 0:
        p = story.portrait(4, 240); img = story.place(img, p, W // 2 + 150, 1070 + int((1 - pa) * 30), pa, glow_col=T["silver"], glow=0.6)
    return img

# ------------------------------------------------------------------ 9 the sale ring comes alive
BIDS = [(1.4, 100000, "you"), (2.1, 120000, "a"), (2.7, 140000, "you"), (3.3, 160000, "b"), (3.9, 170000, "you"), (4.7, 200000, "b"), (5.5, 225000, "you")]
WHERE = {"you": (120, 1080), "a": (170, 640), "b": (900, 720)}
SOLD_T = 6.6
def s_ring(t):
    spot = seg(t, 0.3, 1.2); flood = seg(t, SOLD_T, SOLD_T + 0.5) * (1 - 0.4 * seg(t, SOLD_T + 0.8, SOLD_T + 2.0))
    r0 = cache("r0", lambda: A2.ring(0.62, 0.0)); r1 = cache("r1", lambda: A2.ring(0.62, 1.0)); r2 = cache("r2", lambda: A2.ring(0.75, 1.6))
    img = Image.blend(r0, r1, spot) if t < SOLD_T else Image.blend(r1, r2, flood)
    if flood > 0:
        lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).ellipse([140, 760, W - 140, 1440], outline=(255, 210, 120), width=26)
        img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * flood)))
    past = [b for b in BIDS if b[0] <= t]
    price = past[-1][1] if past else 100000
    if past and t - past[-1][0] < 0.25 and len(past) > 1:      # the board rolls up to the new price
        prev = past[-2][1]; price = int((prev + (price - prev) * ease((t - past[-1][0]) / 0.25)) / 1000) * 1000
    img = A2.board(img, "SOLD" if t >= SOLD_T else "LOT 1 · IN THE RING", f"£{price:,}")
    for tb, p, who in BIDS[1:]:
        age = t - tb
        if age < 0: continue
        last_you = who == "you" and tb == BIDS[-1][0]
        a = ease(age / 0.15) * (1.0 if last_you else 1 - seg(age, 1.0, 1.4))
        if who == "you" and not last_you and any(b[2] == "you" and b[0] > tb and b[0] <= t for b in BIDS): a *= 1 - seg(age, 0.4, 0.6)
        if a <= 0: continue
        x, y = WHERE[who]
        text = ("YOURS" if t >= SOLD_T and last_you else f"£{p:,}" + (" · YOU" if who == "you" else ""))
        img = A2.paddle(img, x, y, text, you=who == "you", a=a)
    z = 1 + 0.05 * seg(t, 0, 8.4)
    if z > 1.001:
        cx, cy = A2.LOTXY; w, h = W / z, H / z; x0 = clamp(cx - w / 2, 0, W - w); y0 = clamp(cy - h / 2 - 200, 0, H - h)
        img = img.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + w, y0 + h))
    # the one small bar
    lab = "LOT 1 · Barley Comet × Fern Spark"
    if t >= SOLD_T: img = A2.bar(img, lab, "−£225,000 budget", "Knocked down to you")
    else:
        last = past[-1] if past else None
        nxt = [b for b in BIDS if b[0] > t and b[2] == "you"]
        if last is None: status, btn = "Opening bid", "Bid £100,000"
        elif last[2] == "you": status, btn = "You're the top bidder", f"Bid £{last[1] + 10000:,}" if last[1] < 225000 else "You hold the bid"
        else: status, btn = "Outbid!", f"Bid £{nxt[0][1]:,}" if nxt else "Bid"
        tap = any(-0.35 < t - b[0] < 0.05 for b in BIDS if b[2] == "you")
        img = A2.bar(img, lab, status, btn, tap=tap)
    return img

# ------------------------------------------------------------------ 10 silver reveal; 11 into stall 2
def s_silver(t):
    img = reveal_scene(t, tatts_bg(), "reveal_silver_full", "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT")
    if t < 0.5: img = Image.blend(A2.glow(img, 540, 940, 760, (255, 240, 220), 1.3), img, ease(t / 0.5))
    return img
def s_stall2(t):
    img = map80(); img = MT.dock(img, [True, t > 1.35, False])
    return shrink_to_stall(img, "reveal_silver_full", seg(t, 0.1, 1.45), 1)

# ------------------------------------------------------------------ 12 the light to Your Stables
TS_TR = TJ.resample(J["trails"]["tatts>stables"], 70)
SPOLY = J["sites"]["stables"]; SLOOP = TJ.resample(SPOLY + [SPOLY[0]], 110)
def s_to_stables(t):
    S = 611
    if t < 1.1:
        n = max(2, int(ease(t / 1.1) * (len(TS_TR) - 1)) + 1); img = TJ.board_view(S, dim=0.55); img = TJ.comet(img, TS_TR[:n], S, tail=50)
    elif t < 2.1:
        u = (t - 1.1) / 1.0; n = max(2, int(u * (len(SLOOP) - 1)) + 1)
        img = TJ.board_view(S, dim=0.54); img = poly_glow(img, SPOLY, S, 0.6 * u); img = TJ.comet(img, SLOOP[:n], S, tail=50)
    else:
        img = TJ.board_view(S, dim=0.5); img = poly_glow(img, SPOLY, S, 0.6 * (1 - seg(t, 2.8, 3.6)))
        img = name_in_light(img, "YOUR STABLES", W // 2, 1180, seg(t, 2.1, 2.8))
        if t < 2.8: img = TJ.head(img, int(W // 2 - 340 + 680 * seg(t, 2.1, 2.8)), 1220)
    return MT.dock(img, [True, True, False])

# ------------------------------------------------------------------ 13 the bronze is already waiting
def s_bronze(t):
    img = yard_bg(); look.kicker_line(img, "YOUR STABLES", 150, alpha=seg(t, 0, 0.5))
    a = seg(t, 0.2, 1.0); sh = 1 - seg(t, 2.8, 4.0)
    if sh > 0.02:
        u = 1 - sh
        c = AS.card_of("reveal_bronze_full", 560); w = int(560 * (1 - 0.7 * u)); c = c.resize((w, int(c.height * w / c.width)), Image.LANCZOS)
        tx = 180 + 2 * 250 + 95; x = int(W / 2 - w / 2 + (tx - W / 2) * u); y = int(260 + (1450 - 260) * u)
        pulse = 0.35 + 0.25 * math.sin(t * 3.0)
        c.putalpha(c.split()[3].point(lambda v: int(v * a * (1 - 0.6 * ease((u - 0.75) / 0.25)))))
        img = story.place(img, c, x, y + int((1 - a) * 40), 1.0, glow_col=T["bronze"], glow=pulse * (1 - u))
        na = seg(t, 0.9, 1.5) * (1 - seg(t, 2.6, 3.0))
        if na > 0:
            y2 = 260 + AS.card_of("reveal_bronze_full", 560).height + 30
            look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y2), "HEDGE SPARROW", font("sans6", 60), 0.12), Image.new("RGB", img.size, look.CREAM), na, blur=10, sh=200)
            look.kicker_line(img, "BRONZE · 3YO · ALREADY IN YOUR YARD", y2 + 80, alpha=na, size=28)
    return MT.dock(img, [True, True, t > 3.9])

# ------------------------------------------------------------------ 14 the yard: the three together
def s_yard(t):
    img = cache("yardmap", lambda: MT.map_at(80, 1.15, 0.494, 0.8, blur=2, dim=0.5)); look.kicker_line(img, "YOUR STABLES", 150)
    img = MT.dock(img, [True, True, True])
    for k, (folder, tier, x, rot, slot) in enumerate([("reveal_silver_full", "silver", 40, 5, 1), ("reveal_bronze_full", "bronze", 720, -5, 2), ("reveal_gold_full", "gold", 370, 0, 0)]):
        u = seg(t, 0.1 + k * 0.18, 0.9 + k * 0.18)
        if u <= 0: continue
        c = cache(("yc", tier), lambda folder=folder, rot=rot: AS.card_of(folder, 330).rotate(rot, expand=True, resample=Image.BICUBIC))
        s = 0.3 + 0.7 * u; c = c.resize((int(c.width * s), int(c.height * s)), Image.LANCZOS)
        y1 = 330 if tier == "gold" else 380; sx = 180 + slot * 250 + 95 - c.width // 2; sy = 1460
        img = story.place(img, c, int(sx + (x - sx) * u), int(sy + (y1 - sy) * u), 1.0, glow_col=T[tier], glow=0.25 * u)
    return img

# ------------------------------------------------------------------ 15 first light on the Heath
LANES = [("silver", "LANTERN HILL", (90, 1250), (30, -52), -1), ("gold", "PAPER KITE", (330, 1290), (34, -56), 1), ("bronze", "HEDGE SPARROW", (580, 1380), (26, -44), 1)]
def s_heath(t):
    big = cache("heathbig", lambda: SB.heath().resize((int(W * 1.08), int(H * 1.08)), Image.LANCZOS))
    dx = int(40 * (1 - t / 4.6)); dy = int(60 + 40 * (1 - t / 4.6))
    img = big.crop((dx, dy, dx + W, dy + H))
    for tier, name, (x0, y0), (vx, vy), side in LANES:
        p = 4 + t * (2.4 if tier == "gold" else 2.1 if tier == "silver" else 1.8)
        n = int(p); pts = [(x0 + vx * i, y0 + vy * i) for i in range(n)] + [(x0 + vx * p, y0 + vy * p)]
        img = SB.lot(img, pts[-10:], T[tier], name, side)
    return img

# ------------------------------------------------------------------ 16 develop: tap, and the card grows
def s_develop(t):
    img = cache("hdim", lambda: SB.heath(0.5))
    TAP = 1.7; FLIP0, FLIP1 = 1.9, 2.5
    f = seg(t, FLIP0, FLIP1)
    after = f >= 0.5
    c = AS.card_of("reveal_gold3_full" if after else "reveal_gold_full", 700)
    sx = abs(math.cos(f * math.pi)) if 0 < f < 1 else 1.0
    cw = max(8, int(700 * sx)); cs = c.resize((cw, c.height), Image.LANCZOS)
    bloom = seg(t, 2.4, 3.0) * (1 - 0.4 * seg(t, 4.0, 6.0))
    img = story.place(img, cs, (W - cw) // 2, 230, 1.0, glow_col=T["gold"], glow=0.4 + 0.3 * bloom)
    if bloom > 0:
        lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).ellipse([W // 2 - 330, 200, W // 2 + 330, 1150], outline=(255, 210, 120), width=30)
        img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * 0.5 * bloom)))
    pp = seg(t, 2.7, 2.95)
    if pp > 0:
        d = ImageDraw.Draw(img); fz = int(56 * (0.6 + 0.4 * pp))
        d.rounded_rectangle([W // 2 + 170, 260, W // 2 + 170 + int(140 * (0.6 + 0.4 * pp)), 260 + int(80 * (0.6 + 0.4 * pp))], 40, fill=SB.GREEN)
        d.text((W // 2 + 196, 266), "+2", font=font("sans6", fz), fill=(255, 255, 255))
    if not after: img = SB.bar(img, "PAPER KITE · 2YO · rated 120", "Potential 126", "Develop to 3YO", tap=TAP - 0.3 < t < TAP + 0.1)
    else: img = SB.bar(img, "PAPER KITE · 3YO · rated 122", "Best 1m–1m1f", "Developed")
    return img

# ------------------------------------------------------------------ 17 each to its potential
def s_potential(t):
    img = cache("potbg", lambda: MT.map_at(160, 1.15, 0.494, 0.6, blur=8, dim=0.3)); look.kicker_line(img, "REACHING THEIR POTENTIAL", 150, alpha=seg(t, 0, 0.5))
    d = ImageDraw.Draw(img); X = [360, 640, 920]; Y0, Y1 = 1180, 380; lo, hi = 102, 124
    yv = lambda r: Y0 - (r - lo) / (hi - lo) * (Y0 - Y1)
    ax = seg(t, 0.1, 0.6)
    for k, x in enumerate(X):
        d.line([(x, Y1 - 30), (x, Y0 + 20)], fill=tuple(int(c * ax) for c in (90, 96, 80)), width=2)
        m = look.text_mask(img.size, (x, Y0 + 44), ["2YO", "3YO", "4YO"][k], font("sans6", 34), 0.12); img.paste(Image.new("RGB", img.size, look.KICK), (0, 0), m.point(lambda v: int(v * ax)))
    for j, (tier, pn, name, rs, peak) in enumerate([("gold", 2, "PAPER KITE", [120, 122, 121], 1), ("silver", 4, "LANTERN HILL", [116, 119, 118], 1), ("bronze", 8, "HEDGE SPARROW", [104, 109, 115], 2)]):
        u = seg(t, 0.6 + j * 0.25, 3.2 + j * 0.25)
        pts = [(X[k], yv(r)) for k, r in enumerate(rs)]
        fine = []
        for k in range(2):
            for q in range(20):
                v = q / 20; s = v * v * (3 - 2 * v); fine.append((pts[k][0] + (pts[k + 1][0] - pts[k][0]) * v, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * s))
        fine.append(pts[-1]); n = int(u * (len(fine) - 1)) + 1
        if u > 0 and n >= 2:
            seg_pts = fine[:n]
            lay = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(lay).line(seg_pts, fill=T[tier], width=16, joint="curve")
            img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(10)))
            ImageDraw.Draw(img).line(seg_pts, fill=tuple(min(255, c + 30) for c in T[tier]), width=5, joint="curve")
            if u < 1: img = A2.glow(img, int(seg_pts[-1][0]), int(seg_pts[-1][1]), 26, T[tier], 0.9)
        reached = u >= peak / 2 - 0.001
        if reached:
            tp = 0.6 + j * 0.25 + (peak / 2) * 2.6; sa = ease((t - tp) / 0.3)
            sx, sy = pts[peak]; img = A2.glow(img, int(sx), int(sy), int(46 * (1 + 0.6 * (1 - sa))), T[tier], sa); d = ImageDraw.Draw(img)
            R = 24 * (0.5 + 0.5 * sa)
            star = [(sx + (R if i % 2 == 0 else R * 0.42) * math.cos(-math.pi / 2 + i * math.pi / 5), sy + (R if i % 2 == 0 else R * 0.42) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)]
            d.polygon(star, fill=(255, 250, 236)); d.text((sx + 30, sy - 62), str(rs[peak]), font=font("sans6", 34), fill=tuple(int(c * sa) for c in T[tier]))
        pa = seg(t, 0.2 + j * 0.15, 0.8 + j * 0.15)
        x = 240 + j * 300; p = story.portrait(pn, 100); img = story.place(img, p, x - 50, 1290, pa, glow_col=T[tier], glow=0.3)
        m = look.text_mask(img.size, (x, 1450), name, font("sans6", 26), 0.12); img.paste(Image.new("RGB", img.size, T[tier]), (0, 0), m.point(lambda v: int(v * pa)))
    na = seg(t, 3.9, 4.5)
    if na > 0:
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay); tx = "Paper Kite peaks at three. Hedge Sparrow, the late bloomer, at four."
        d.text(((W - d.textlength(tx, font=font("italic", 30))) / 2, 1510), tx, font=font("italic", 30), fill=look.KICK + (int(255 * na),))
        img.paste(lay.convert("RGB"), (0, 0), lay.split()[3])
    return img

# ------------------------------------------------------------------ 18 your string
STR_RACES = [("July Cup", "6f", "The July Course", 0), ("Prince of Wales's Stakes", "1m2f", "Royal Ascot", 2), ("Jockey Club Stakes", "1m4f", "The Rowley Mile", 3)]
def s_string(t):
    img = cache("strbg", lambda: story.backdrop(0, 160, 0.494, 0.6)); look.kicker_line(img, "YOUR STRING", 150, alpha=seg(t, 0, 0.5))
    for i, (folder, (rn, dist, crs, band)) in enumerate(zip(["reveal_gold3_full", "reveal_silver_full", "reveal_bronze_full"], STR_RACES)):
        x = 40 + i * 340
        c = cache(("sc", i), lambda folder=folder: AS.card_of(folder, 320))
        u = seg(t, 0.1 + i * 0.15, 0.8 + i * 0.15)
        if u > 0:
            cc = c.copy(); cc.putalpha(cc.split()[3].point(lambda v: int(v * u))); img = TT.shadowed(img, cc, x, 260 - int((1 - u) * 120), op=int(170 * u))
        v = seg(t, 0.9 + i * 0.2, 1.6 + i * 0.2)
        if v > 0:
            rc = cache(("rc", i), lambda rn=rn, dist=dist, band=band, i=i: MD.race_card(320, "Group 1" if i < 2 else "Group 2", dist, rn, "", "", band))
            rr = rc.copy(); rr.putalpha(rr.split()[3].point(lambda q: int(q * v)))
            img = TT.shadowed(img, rr, x, 260 + c.height + 40 + int((1 - v) * 140), op=int(170 * v))
            m = look.text_mask(img.size, (x + 160, 260 + c.height + 50 + rc.height), crs, font("italic", 34), 0)
            look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.KICK), seg(t, 1.5 + i * 0.2, 2.0 + i * 0.2))
    return img

# ------------------------------------------------------------------ the cut
CUT = [  # (seconds, scene, melt into the next over the last s, subtitles in scene time)
    (18.8, s_opening, 0.5, [(3.9, 7.6, "Before the world wakes, Newmarket stirs."), (8.1, 11.7, "Welcome to the home of British racing."), (12.2, 18.4, "Every corner of the Heath has a story to tell.")]),
    (3.2, s_jc_push, 0.0, [(0.5, 3.4, "For generations, the great races have been planned here.")]),
    (7.0, s_races, 0.0, [(0.5, 3.5, "Each one has crowned its champions…"), (3.9, 6.9, "…and each one is waiting for the next.")]),
    (7.6, s_jc_stud, 0.0, [(0.5, 4.6, "Now it's time to write your chapter."), (6.7, 9.6, "Every champion is shaped by generations…")]),
    (6.6, s_stud, 0.0, [(2.4, 4.2, "…their names written in the stud book…"), (4.4, 6.8, "…and the next one is yours to choose.")]),
    (6.6, s_gold, 0.4, []),
    (1.6, s_stall1, 0.0, [(0.2, 2.6, "Some champions you breed…")]),
    (6.2, s_to_tatts, 0.5, [(1.0, 3.2, "…others you buy."), (3.9, 7.6, "For centuries, champions have changed hands at Tattersalls.")]),
    (7.2, s_books, 0.5, [(1.7, 3.6, "Every horse in the sale has its page in the book…"), (3.8, 5.4, "…its pedigree, its promise…"), (5.6, 7.4, "Find the one the others have missed…")]),
    (8.6, s_ring, 0.5, [(0.6, 6.2, "…then hold your nerve."), (6.8, 8.4, "Knocked down to you.")]),
    (6.6, s_silver, 0.4, []),
    (1.8, s_stall2, 0.0, [(0.2, 2.8, "A star, bought in the historic sale ring.")]),
    (4.4, s_to_stables, 0.5, [(1.4, 4.6, "Behind the gates of your yard…")]),
    (4.4, s_bronze, 0.5, [(0.4, 4.0, "…your first horse is already waiting.")]),
    (3.4, s_yard, 0.5, [(0.4, 3.4, "Three horses. Each with something to prove.")]),
    (4.6, s_heath, 0.5, [(0.4, 4.4, "Every morning, out on the Heath…")]),
    (6.2, s_develop, 0.5, [(0.3, 2.4, "…nurture them…"), (2.8, 6.0, "…bring out what's inside them…")]),
    (5.2, s_potential, 0.5, [(0.5, 5.0, "…until each one reaches its potential.")]),
    (5.4, s_string, 0.0, [(1.0, 5.0, "Three horses. Three races. Your chapter starts here.")]),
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
        nxt = _NX[k]
        img = Image.blend(img, nxt, ease((t - (d - xin)) / xin))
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
    if cmd == "sheet":       # a few frames from each scene to check before the full render
        ks = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else range(len(CUT))
        rows = []
        for k in ks:
            d = CUT[k][0]; ts = [d * f for f in (0.08, 0.35, 0.62, 0.9)]
            rows.append([frame(k, t).resize((270, 480)) for t in ts])
        sh = Image.new("RGB", (4 * 275, len(rows) * 485), (238, 234, 226))
        for r, row in enumerate(rows):
            for c, im in enumerate(row): sh.paste(im, (c * 275, r * 485))
        sh.save(M + "shots/v16_sheet.jpg", quality=85); print("total", TOTAL)
    elif cmd == "still":
        t = float(sys.argv[2])
        for k in range(len(CUT)):
            if t < STARTS[k] + CUT[k][0]: frame(k, t - STARTS[k]).save(M + f"shots/v16_{t}.jpg", quality=90); break
    elif cmd == "render":
        os.makedirs(OUT, exist_ok=True)
        ks = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else range(len(CUT))
        for k in ks: render_scene(k)
