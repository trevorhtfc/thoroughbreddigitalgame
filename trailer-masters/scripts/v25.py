# Cut 25: the two-minute version (owner, 19 Nov 13:25, after the Football Manager trailer: "this is a game, this is what
# you do… snappier"; keep the light running round the map). Big action titles over the game's own screens — BREED your
# champion / BID for a star / TRAIN your string / RACE the greats — each hit with a whip-zoom; the story scenes faster,
# the books and the potential graph out, the reveals entered at the burst, half the narration lines (the titles do the
# telling), the race montage tightened.  python3 v25.py render [k,..] | sheet [k,..] | info
import sys, os, glob, json, shutil, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
from kit import *
import v24, v22, v21, v20, v19, v18, v17, v16, v15, look
from v17 import seg
M = "/home/claude/mkt/"; OUT = M + "out25/main"; A = M + "audio/"; F = M + "frames/"

# ------------------------------------------------------------------ the action titles
def _frames(d): return sorted(glob.glob(F + d + "/*"))
UI = {k: _frames(d) for k, d in (("breed", "u_mares"), ("bid", "u4_auction"), ("train", "u4_stables"))}
def ui_at(key, u, k0=0.55, k1=0.95):
    fs = UI[key]; return Image.open(fs[int((k0 + (k1 - k0) * u) * (len(fs) - 1))]).convert("RGB")
def framed(base, ui, y0=150, w=760, rise=0.0):
    s = ui.resize((w, int(ui.height * w / ui.width)), Image.LANCZOS); crop = s.crop((0, 0, w, min(s.height, 1180)))
    x0 = (W - w) // 2; y0 = int(y0 + rise)
    sh = Image.new("L", base.size, 0); ImageDraw.Draw(sh).rounded_rectangle([x0 - 10, y0 - 10, x0 + w + 10, y0 + crop.height + 10], 40, fill=200)
    base.paste(Image.new("RGB", base.size, (0, 0, 0)), (12, 20), sh.filter(ImageFilter.GaussianBlur(24)))
    m = Image.new("L", crop.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w, crop.height], 34, fill=255)
    base.paste(crop, (x0, y0), m)
    ImageDraw.Draw(base).rounded_rectangle([x0 - 2, y0 - 2, x0 + w + 2, y0 + crop.height + 2], 36, outline=GOLD, width=4)
    return base
def words(img, verb, obj, y, t):
    """The verb slams in (big, cream), the object slides up after it (gold italic)."""
    a = seg(t, 0.0, 0.16); b = seg(t, 0.14, 0.34)
    band = Image.new("L", img.size, 0); ImageDraw.Draw(band).rectangle([0, y - 230, W, y + 260], fill=int(190 * max(a, b)))
    img.paste(Image.new("RGB", img.size, (10, 18, 14)), (0, 0), band.filter(ImageFilter.GaussianBlur(90)))
    if a > 0:
        fv = font("sans6", 230); d0 = ImageDraw.Draw(img)
        while d0.textlength(verb, font=fv) > W - 90: fv = font("sans6", fv.size - 8)
        s = 1.0 + 0.35 * (1 - ease_out(a))                                  # slams in from bigger
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.text((W // 2 + 8, y + 8), verb, font=fv, fill=(0, 0, 0, 120), anchor="ms"); d.text((W // 2, y), verb, font=fv, fill=(246, 240, 226, 255), anchor="ms")
        if s > 1.001:
            lay = lay.resize((int(W * s), int(H * s)), Image.BICUBIC); ox, oy = (lay.width - W) // 2, int((lay.height - H) * y / H)
            lay = lay.crop((ox, oy, ox + W, oy + H)).filter(ImageFilter.GaussianBlur(6 * (1 - a)))
        lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
        img.paste(lay, (0, 0), lay)
    if b > 0:
        fo = font("italic", 150); d0 = ImageDraw.Draw(img)
        while d0.textlength(obj, font=fo) > W - 110: fo = font("italic", fo.size - 6)
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.text((W // 2, y + 150 + int(40 * (1 - ease_out(b)))), obj, font=fo, fill=GOLD_LT + (int(255 * b),), anchor="ms")
        img.paste(lay, (0, 0), lay)
    return img
def zoomblur(img, amount):
    """A whip: the picture streaks outward from the centre."""
    if amount <= 0.01: return img
    small = img.resize((W // 2, H // 2), Image.BILINEAR); w2, h2 = small.size
    acc = np.zeros((h2, w2, 3)); n = 16
    for k in range(n):
        z = 1 + amount * k / (n - 1); w, h = w2 / z, h2 / z
        acc += np.asarray(small.resize((w2, h2), Image.BILINEAR, box=((w2 - w) / 2, (h2 - h) / 2, (w2 + w) / 2, (h2 + h) / 2)), dtype=float)
    out = Image.fromarray((acc / n).astype("uint8")).resize((W, H), Image.BILINEAR)
    return Image.blend(img, out, min(1.0, amount * 4))
T_TITLE = 2.1
def title_scene(bg_fn, key, verb, obj):
    def fn(t):
        base = ImageEnhance.Brightness(bg_fn().filter(ImageFilter.GaussianBlur(6))).enhance(0.5)
        img = framed(base.copy(), ui_at(key, t / T_TITLE), rise=30 * (1 - ease_out(min(1, t / 0.4))))
        img = words(img, verb, obj, 1560, t - 0.15)
        if t < 0.2: img = zoomblur(img, 0.5 * (1 - t / 0.2))                                    # whip in
        if t > T_TITLE - 0.18: img = zoomblur(img, 0.7 * (t - (T_TITLE - 0.18)) / 0.18)            # whip out
        return img
    return fn
s_breed = title_scene(v16.stud_bg, "breed", "BREED", "your champion")
s_bid = title_scene(v16.tatts_bg, "bid", "BID", "for a star")
s_train = title_scene(lambda: v17.cache("yardbg3", v18.yard_bg), "train", "TRAIN", "your string")

# ------------------------------------------------------------------ the race, tighter, with RACE the greats over the hill
v22.RACE[:] = [("o_epsom_gates", 1.4, 0), ("m_epsom_hill", 1.4, 6), ("m_gw_back", 1.2, 4), ("m_epsom_fest", 1.2, 4),
    ("low_rowley", 0.55, 4), ("low_ascot", 0.55, 4), ("low_york", 0.55, 4), ("low_goodwood", 0.55, 4), ("low_epsom", 0.55, 4),
    ("m_epsom_tatt", 1.4, 6), ("m_epsom_tatt_hi", 1.2, 4), ("m_gw_turn", 1.2, 4), ("m_york_fest", 1.1, 4), ("m_gw_tent", 1.1, 4),
    ("m_rowley_terr", 1.2, 8), ("m_rowley_legs", 1.0, 4),
    ("f_flyby", 1.1, 12), ("f_bend", 1.6, 0), ("f_headon", 1.1, 24), ("f_duel", 0.7, 2), ("f_crowd", 0.5, 2), ("f_legs", 0.5, 2), ("f_heads", 0.8, 2)]
v22.T_RACE = sum(d for _, d, _ in v22.RACE)
v22.CUTS[:] = [sum(d for _, d, _ in v22.RACE[:k]) for k in range(len(v22.RACE))]
AT = {n: v22.CUTS[k] for k, (n, _, _) in enumerate(v22.RACE)}; v24.AT.clear(); v24.AT.update(AT); v22.AT.clear(); v22.AT.update(AT)
v24.TOGO.update({"f_flyby": (780, 45, 12), "f_headon": (110, 72, 24)})
def s_race(t):
    img = v24.s_race(t)
    if 1.6 < t < AT["m_epsom_fest"] + 0.3:                       # RACE the greats, over the climb and the turn for home
        lt = t - 1.6; img = words(img, "RACE", "the greats", 1380, lt)
        if t > AT["m_epsom_fest"] + 0.1: img = zoomblur(img, 0.6 * (t - AT["m_epsom_fest"] - 0.1) / 0.2)
    return img
v22.P_SLOW, v22.P_FREEZE, v22.P_PRINT, v22.P_RESULT = 1.4, 0.35, 1.8, 1.4
v22.T_FREEZE = v22.P_SLOW; v22.T_PRINT = v22.P_SLOW + v22.P_FREEZE; v22.T_RESULT = v22.T_PRINT + v22.P_PRINT
v22.T_PHOTO = v22.T_RESULT + v22.P_RESULT
v22.PRE[:] = [("p_ascot_up", 1.45, 0), ("p_rowley_turf", 1.45, 0), ("p_epsom_stalls", 1.5, 0)]; v22.T_PRE = 4.4

# ------------------------------------------------------------------ the reveals, entered at the burst
G0, G1, S0, S1 = 9.2, 17.4, 12.6, 17.6
def s_gold(t):
    img = v18.reveal(t + G0, "reveal_gold_full", v16.stud_bg(), "THE NATIONAL STUD", "PAPER KITE", "GOLD · 2YO COLT", v18.GOLD_T)
    if t < 0.5: img = Image.blend(v18.A2.glow(img, 540, 940, 760, (255, 214, 140), 1.4), img, ease(t / 0.5))
    return img
def s_silver(t):
    img = v18.reveal(t + S0, "reveal_silver_full", v16.tatts_bg(), "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT", v18.SILVER_T)
    if t < 0.5: img = Image.blend(v18.A2.glow(img, 540, 940, 760, (225, 232, 242), 1.3), img, ease(t / 0.5))
    return img
def s_warren2(t):                                                 # Warren Hill, then the climb of the potential lines in it
    return v17.s_warren(t)

# ------------------------------------------------------------------ the cut: (seconds, scene, melt, [(wanted start, line)])
def sp(fn, k): return lambda t: fn(t * k)
O, TH, GA, SU, TT, RI, TS, JO, WA, AV = 1.5, 1.4, 1.7, 1.5, 1.3, 1.6, 1.3, 1.2, 1.5, 1.4
CUT = [
    (17.8 / O, sp(v21.s_opening, O), 0.0, [(0.9, "Greatness is measured in moments."), (3.4, "But it is made across generations."), (7.6, "There is Newmarket."), (9.3, "The home of British racing.")]),
    (7.0 / TH, sp(v17.s_thread, TH), 0.4, []),
    (v21.GAL / GA, sp(v21.s_gallery, GA), 0.0, [(0.3, "For generations, the great races have made legends."), (4.0, "“They're turning for home!”"), (5.5, "“What a finish! An extraordinary finish!”"), (9.0, "But history is still being written.")]),
    (T_TITLE, s_breed, 0.0, []),
    (12.0 / SU, sp(v17.s_stud, SU), 0.0, [(2.4, "And somewhere, within those bloodlines…"), (5.0, "The possibility of something extraordinary.")]),
    (G1 - G0, s_gold, 0.3, []),
    (1.3, v18.fold_gold, 0.0, []),
    (6.6 / TT, sp(v21.s_to_tatts, TT), 0.0, [(0.2, "Some you breed."), (1.6, "Some you buy.")]),
    (T_TITLE, s_bid, 0.0, []),
    (13.4 / RI, sp(v20.s_ring, RI), 0.4, [(0.4, "For some, it is a question of pedigree."), (2.7, "For others, a question of price."), (5.2, "It is a question of what might be.")]),
    (S1 - S0, s_silver, 0.3, []),
    (1.3, v18.fold_silver, 0.0, []),
    (3.0 / TS, sp(v18.s_tatts_to_stables, TS), 0.4, []),
    (5.0 / 1.1, sp(v21.s_join, 1.1), 0.0, [(0.3, "Your stable takes shape."), (2.0, "And with it… a dream of greatness.")]),
    (T_TITLE, s_train, 0.0, []),
    (11.0 / WA, sp(v17.s_warren, WA), 0.5, [(2.2, "On the ancient gallops of Warren Hill…"), (4.9, "Potential becomes purpose.")]),
    (10.4 / AV, sp(v19.s_avenue, AV), 0.0, [(0.4, "And beyond the Heath…"), (2.0, "The great stages of British racing await.")]),
    (1.4, v22.s_lights, 0.0, []),
    (v22.T_PRE, v22.s_pre, 0.0, [(0.3, "Different courses."), (1.5, "Different conditions."), (2.9, "Different tests.")]),
    (v22.T_RACE, s_race, 0.0, [(AT["m_epsom_fest"] + 0.2, "Of speed."), (AT["m_epsom_fest"] + 1.1, "Of courage."), (AT["low_york"], "Of resolve."),
                              (AT["m_epsom_tatt"] + 0.1, "“Round the turn, pressed on every side—”"),
                              (AT["m_york_fest"] + 0.1, "For on these storied grounds…"), (AT["m_rowley_terr"], "Greatness is earned."),
                              (AT["f_bend"] + 0.1, "“They're racing towards the final furlong—”"), (AT["f_headon"] + 0.2, "“Inside the final hundred yards—”"),
                              (AT["f_crowd"], "“It's going to be very close…”")]),
    (v22.T_PHOTO, v22.s_photo, 0.0, []),
    (2.0, v24.s_win, 0.0, []),
    (4.8, v24.s_end, 0.0, [(0.4, "History is waiting…"), (1.9, "For its next chapter.")]),
]
v24.T_END = 4.8
STARTS = []; _acc = 0
for d, *_ in CUT: STARTS.append(_acc); _acc += d
TOTAL = _acc

# ------------------------------------------------------------------ the voices on the picture, never overlapping
NS = json.load(open(A + "narration_segs.json")); CS = json.load(open(A + "calls_segs.json")); VL = json.load(open(M + "vo_lines.json"))
NARR = {s: ("narration", NS[i]) for i, s in enumerate(VL["lines"])}; NARR["Your stable takes shape."] = ("stable", json.load(open(A + "stable_segs.json"))[0])
CALL = {s: ("calls", CS[i]) for i, s in enumerate(VL["com"])}
PLAN = []; last = -1
for k, (d, fn, xin, lines) in enumerate(CUT):
    for a, s in lines:
        src, (s0, s1) = (CALL[s] if s.startswith("“") else NARR[s])
        at = max(STARTS[k] + a + 0.1, last + 0.2); PLAN.append(dict(at=at, src=src, s0=s0, s1=s1, text=s, want=STARTS[k] + a)); last = at + (s1 - s0)
v15.SUBS = [(p["at"] - 0.1, p["at"] + (p["s1"] - p["s0"]) + 0.45, p["text"]) for p in PLAN]
for i in range(len(v15.SUBS) - 1):
    a, b, s = v15.SUBS[i]; v15.SUBS[i] = (a, min(b, v15.SUBS[i + 1][0] - 0.05), s)
SCN = {"opening": 0, "gallery": 2, "breed": 3, "stud": 4, "gold": 5, "tatts": 7, "bid": 8, "ring": 9, "silver": 10, "yard": 12,
       "join": 13, "train": 14, "warren": 15, "avenue": 16, "lights": 17, "pre": 18, "race": 19, "photo": 20, "win": 21, "end": 22}

_NX = {}
def frame(k, t):
    d, fn, xin, _ = CUT[k]
    img = fn(t)
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    if xin and t > d - xin and k + 1 < len(CUT):
        if k not in _NX: _NX[k] = CUT[k + 1][1](0)
        img = Image.blend(img, _NX[k], ease((t - (d - xin)) / xin))
    if k == len(CUT) - 1 and t > d - 0.7: img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease((t - (d - 0.7)) / 0.7))
    return img if k in TITLES else v15.subtitle(img, STARTS[k] + t)
TITLES = {3, 8, 14}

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
        sh.save(M + "shots/v25_sheet.jpg", quality=85)
    elif cmd == "render":
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
