# Cut 24: the same film, tighter (owner, 19 Nov 10:48: "slightly too long… still introduce all the elements of
# Newmarket but cut out some of the extra bits… make it clear this is a game and it's about us building a stable —
# subtle nods"). Every story scene plays a little quicker (the board, the gallery and the transitions sped up; the game's
# own card reveals kept at the game's pace but entered later), the race shots trimmed, one narration line dropped; the
# narrator's lines and the subtitles laid together from the real voice lengths. Nods: "Your stable takes shape.", the
# game's race badge (course, furlongs to run) over the final race, the prize money on the win, "BREED · BUY · TRAIN ·
# RACE" over THOROUGHBRED.  python3 v24.py render [k,..] | sheet [k,..] | info
import sys, os, glob, json, shutil, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from kit import *
import v22, v21, v18, v15, look
from v17 import seg
M = "/home/claude/mkt/"; OUT = M + "out24/main"; A = M + "audio/"

# ------------------------------------------------------------------ the race, trimmed
RK = 0.85
v22.RACE[:] = [(n, round(d * RK, 3), f0) for n, d, f0 in v22.RACE]
v22.T_RACE = sum(d for _, d, _ in v22.RACE)
v22.CUTS[:] = [sum(d for _, d, _ in v22.RACE[:k]) for k in range(len(v22.RACE))]
AT = {n: v22.CUTS[k] for k, (n, _, _) in enumerate(v22.RACE)}; v22.AT.clear(); v22.AT.update(AT)
DUR_OF = {n: d for n, d, _ in v22.RACE}
TOGO = {"f_flyby": (780, 45, 10), "f_bend": (600, 66, 0), "f_headon": (110, 72, 20)}   # centre metres to go, frames, first frame
SPEED_MS = 16.6
def hud(img, togo, alpha=1.0):
    """The game's race badge, top left: Thoroughbred / the course and race / furlongs to run."""
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    x0, y0, w, h = 44, 70, 520, 132
    d.rounded_rectangle([x0 + 4, y0 + 6, x0 + w + 4, y0 + h + 6], 14, fill=(0, 0, 0, int(60 * alpha)))
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 14, fill=(250, 244, 226, int(240 * alpha)), outline=(183, 144, 66, int(255 * alpha)), width=3)
    d.text((x0 + 26, y0 + 18), "Thoroughbred", font=font("serif", 50), fill=(26, 66, 44, int(255 * alpha)))
    d.text((x0 + 28, y0 + 84), "Royal Ascot · 1m2f", font=font("sans", 27), fill=(90, 96, 84, int(255 * alpha)))
    d.line([(x0 + 360, y0 + 20), (x0 + 360, y0 + h - 20)], fill=(183, 144, 66, int(160 * alpha)), width=2)
    f = max(0.0, togo / 201.17)
    d.text((x0 + 440, y0 + 26), f"{f:.1f}f", font=font("sans6", 48), fill=(26, 66, 44, int(255 * alpha)), anchor="ma")
    d.text((x0 + 440, y0 + 86), "TO RUN", font=font("sans6", 22), fill=(120, 110, 80, int(255 * alpha)), anchor="ma")
    img.paste(lay, (0, 0), lay); return img
def s_race(t):
    img, k, lt = v22.reel(v22.RACE, t)
    name = v22.RACE[k][0]
    if t < 0.4: img = Image.blend(img, Image.new("RGB", img.size, (255, 250, 240)), 0.9 * (1 - t / 0.4))
    if name.startswith("low_") and lt < 0.07: img = ImageEnhance.Brightness(img).enhance(1.35)
    if t >= AT["f_bend"] and lt < 0.06: img = ImageEnhance.Brightness(img).enhance(1.25)
    if name in TOGO:                                              # the game's badge over the final race
        c, n, f0 = TOGO[name]; ct = (f0 + lt * FPS - n / 2) / FPS
        a = seg(t, AT["f_flyby"], AT["f_flyby"] + 0.3)
        img = hud(img, c - SPEED_MS * ct, a)
    return img
v22.s_race = s_race

# ------------------------------------------------------------------ the photograph a touch quicker; the prize; the end
v22.P_PRINT, v22.P_RESULT = 2.0, 1.5
v22.T_PRINT = v22.P_SLOW + v22.P_FREEZE; v22.T_RESULT = v22.T_PRINT + v22.P_PRINT
v22.T_PHOTO = v22.P_SLOW + v22.P_FREEZE + v22.P_PRINT + v22.P_RESULT
def s_win(t):
    img = v22.clip("f_after", int(t * FPS) + 8)
    img = v22.gold_confetti(img, t + 0.3)
    a = seg(t, 0.2, 0.6) * (1 - seg(t, 1.8, 2.2))                 # the prize money, as the game shows it
    if a > 0:
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay); y = int(300 - 40 * seg(t, 0.2, 0.6))
        d.rounded_rectangle([W // 2 - 250, y, W // 2 + 250, y + 112], 56, fill=(250, 244, 226, int(240 * a)), outline=(183, 144, 66, int(255 * a)), width=3)
        d.ellipse([W // 2 - 220, y + 26, W // 2 - 160, y + 86], fill=(214, 176, 98, int(255 * a)), outline=(150, 112, 40, int(255 * a)), width=3)
        d.text((W // 2 - 190, y + 56), "£", font=font("sans6", 34), fill=(110, 80, 20, int(255 * a)), anchor="mm")
        d.text((W // 2 + 40, y + 58), "+£500,000", font=font("sans6", 56), fill=(26, 66, 44, int(255 * a)), anchor="mm")
        img.paste(lay, (0, 0), lay)
    return img
T_END = 5.5
def s_end(t):
    img = v22.clip("f_after", int(2.2 * FPS) + 8)
    img = v22.gold_confetti(img, 2.5 + t, alpha=1 - seg(t, 0.5, 1.6))
    img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), 0.88 * seg(t, 0.0, 1.0))
    a = seg(t, 3.3, 4.2)
    if a > 0:
        look.kicker_line(img, "BREED  ·  BUY  ·  TRAIN  ·  RACE", 790, alpha=a, size=30)
        img = look.lockup(img, 900, None, alpha=a, scale=1.05)
    return img

# ------------------------------------------------------------------ the reveals: the game's own pace, entered later
G0, G1 = 1.8, 17.4; S0, S1 = 10.0, 17.6
def s_gold(t):
    img = v18.reveal(t + G0, "reveal_gold_full", v18.stud_bg(), "THE NATIONAL STUD", "PAPER KITE", "GOLD · 2YO COLT", v18.GOLD_T)
    if t < 0.6: img = Image.blend(v18.A2.glow(img, 540, 940, 760, (255, 214, 140), 1.4), img, ease(t / 0.6))
    return img
def s_silver(t):
    img = v18.reveal(t + S0, "reveal_silver_full", v18.tatts_bg(), "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT", v18.SILVER_T)
    if t < 0.7: img = Image.blend(v18.A2.glow(img, 540, 940, 760, (225, 232, 242), 1.3), img, ease(t / 0.7))
    return img

# ------------------------------------------------------------------ the cut: each story scene sped up by k
SPEED = {0: 1.2, 1: 1.2, 2: 1.25, 3: 1.15, 6: 1.2, 7: 1.25, 8: 1.22, 11: 1.0, 12: 1.0, 13: 1.15, 14: 1.25, 15: 1.12}
DROP = {"A lineage stretching back through generations."}
SWAP = {"A stable takes shape.": "Your stable takes shape."}
def scaled(fn, k): return (lambda t: fn(t * k)) if k != 1 else fn
CUT = []
for i, (d, fn, xin, lines) in enumerate(v22.CUT[:16]):
    if i == 4: CUT.append((G1 - G0, s_gold, 0.0, [])); continue
    if i == 9: CUT.append((S1 - S0, s_silver, 0.4, [])); continue
    k = SPEED.get(i, 1.0)
    CUT.append((d / k, scaled(fn, k), xin, [(a / k, b / k, SWAP.get(s, s)) for a, b, s in lines if s not in DROP]))
CUT += [
    (1.6, v22.s_lights, 0.0, []),
    (None, v22.s_pre, 0.0, [(0.5, 0, "Different courses."), (2.4, 0, "Different conditions."), (4.3, 0, "Different tests.")]),
    (None, s_race, 0.0, [(1.6, 0, "Of speed."), (3.1, 0, "Of courage."), (4.5, 0, "Of resolve."),
                         (AT["m_epsom_tatt"] + 0.1, 0, "“Round the turn, pressed on every side—”"),
                         (AT["m_gw_turn"] + 0.1, 0, "“A tremendous run—”"),
                         (AT["m_ascot_crowd"] + 0.1, 0, "For on these storied grounds…"), (AT["m_gw_tent"] + 0.2, 0, "Greatness is earned."),
                         (AT["f_bend"] + 0.2, 0, "“They're racing towards the final furlong—”"),
                         (AT["f_headon"] + 0.1, 0, "“Inside the final hundred yards—”"),
                         (AT["f_crowd"] + 0.1, 0, "“It's going to be very close…”")]),
    (None, v22.s_photo, 0.0, []),
    (2.2, s_win, 0.0, []),
    (T_END, s_end, 0.0, [(0.5, 0, "History is waiting…"), (2.0, 0, "For its next chapter.")]),
]
v22.PRE[:] = [(n, d * 0.88, f0) for n, d, f0 in v22.PRE]; v22.T_PRE = sum(d for _, d, _ in v22.PRE)
FILL = {17: v22.T_PRE, 18: v22.T_RACE, 19: v22.T_PHOTO}
CUT = [(FILL.get(i, d), fn, xin, lines) for i, (d, fn, xin, lines) in enumerate(CUT)]
STARTS = []; _acc = 0
for d, *_ in CUT: STARTS.append(_acc); _acc += d
TOTAL = _acc

# ------------------------------------------------------------------ the voices: each line where it's wanted, never overlapping
NS = json.load(open(A + "narration_segs.json")); CS = json.load(open(A + "calls_segs.json"))
VL = json.load(open(M + "vo_lines.json"))
NARR = {s: ("narration", NS[i]) for i, s in enumerate(VL["lines"])}
NARR["Your stable takes shape."] = ("stable", json.load(open(A + "stable_segs.json"))[0]) if os.path.exists(A + "stable_segs.json") else ("stable", [0, 1.5])
CALL = {s: ("calls", CS[i]) for i, s in enumerate(VL["com"])}
PLAN = []; last = -1
for k, (d, fn, xin, lines) in enumerate(CUT):
    for a, b, s in lines:
        src, (s0, s1) = (CALL[s] if s.startswith("“") else NARR[s])
        at = max(STARTS[k] + a + 0.1, last + 0.22); PLAN.append(dict(at=at, src=src, s0=s0, s1=s1, text=s, want=STARTS[k] + a)); last = at + (s1 - s0)
v15.SUBS = [(p["at"] - 0.1, p["at"] + (p["s1"] - p["s0"]) + 0.5, p["text"]) for p in PLAN]
for i in range(len(v15.SUBS) - 1):                     # a line's text clears just before the next one comes up
    a, b, s = v15.SUBS[i]; v15.SUBS[i] = (a, min(b, v15.SUBS[i + 1][0] - 0.05), s)

def frame(k, t):
    d, fn, xin, _ = CUT[k]
    img = fn(t)
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    if xin and t > d - xin and k + 1 < len(CUT):
        if ("nx", k) not in v22._FR: v22._FR[("nx", k)] = CUT[k + 1][1](0)
        img = Image.blend(img, v22._FR[("nx", k)], ease((t - (d - xin)) / xin))
    if k == len(CUT) - 1 and t > d - 0.8: img = Image.blend(img, Image.new("RGB", img.size, (0, 0, 0)), ease((t - (d - 0.8)) / 0.8))
    return v15.subtitle(img, STARTS[k] + t)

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
        sh.save(M + "shots/v24_sheet.jpg", quality=85)
    elif cmd == "render":
        for k in [int(x) for x in sys.argv[2].split(",")]: render_scene(k)
