# The great races beat: each course's great race as a painting with the game's race card, in order of history, over
# the Newmarket board; then the empty frame, the cards flicking under it faster and faster, and a dive through the
# frame into the National Stud.  python3 paint_races.py preview
import math, os, sys, shutil, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
from kit import *
import look, story, mock_draw as MD, mock_tatts as TT, mock_auc2 as A2, v17, v20, trans_jc_stud as TJ, v15
import mock_paint_races as PR
TJ.sub = lambda img, text, a: img
M = "/home/claude/mkt/"
RACES = [  # painting, race card, course, first run
    ("p3", ("Group 1", "Middle", "The Derby", "3YO", "Open", "£500,000"), "EPSOM DOWNS", 1780),
    ("p2", ("Group 1", "Staying", "Gold Cup", "4YO+", "Open", "£300,000"), "ROYAL ASCOT", 1807),
    ("p5", ("Group 1", "Mile", "2000 Guineas Stakes", "3YO", "Open", "£300,000"), "NEWMARKET", 1809),
    ("p1", ("Group 1", "Mile", "Sussex Stakes", "3YO+", "Open", "£300,000"), "GOODWOOD", 1841),
    ("p6", ("Group 1", "Middle", "Juddmonte International", "3YO+", "Open", "£300,000"), "YORK", 1972),
]
BANK = [("Group 1", "Middle", "The Oaks", "3YO", "Fillies", "£300,000"), ("Group 1", "Staying", "St Leger", "3YO", "Open", "£300,000"),
        ("Group 1", "Sprint", "July Cup", "3YO+", "Open", "£300,000"), ("Group 2", "Staying", "Goodwood Cup", "3YO+", "Open", "£200,000"),
        ("Handicap", "Staying", "Ebor Handicap", "3YO+", "Open", "£100,000"), ("Group 1", "Sprint", "Nunthorpe Stakes", "2YO+", "Open", "£300,000"),
        ("Group 1", "Middle", "King George VI", "3YO+", "Open", "£300,000"), ("Group 2", "Sprint", "Coventry Stakes", "2YO", "Open", "£200,000"),
        ("Handicap", "Mile", "Royal Hunt Cup", "3YO+", "Open", "£60,000"), ("Group 1", "Middle", "Champion Stakes", "3YO+", "Open", "£300,000"),
        ("Handicap", "Mile", "Cambridgeshire", "3YO+", "Open", "£60,000"), ("Handicap", "Sprint", "Stewards' Cup", "3YO+", "Open", "£60,000"),
        ("Group 1", "Mile", "1000 Guineas", "3YO", "Fillies", "£300,000"), ("Group 1", "Middle", "Prince of Wales's Stakes", "4YO+", "Open", "£300,000"),
        ("Group 1", "Middle", "Nassau Stakes", "3YO+", "Fillies", "£300,000"), ("Handicap", "Staying", "Cesarewitch", "3YO+", "Open", "£60,000")]
CARD_Y = 990
def pair(img, i, x_off):
    key, card, course, year = RACES[i]
    fr = PR.painting(key, 760 if key != "p6" else 470)
    x = W // 2 - fr.width // 2 + int(x_off); y = 330 + (620 - fr.height) // 2 if fr.height < 640 else 300
    img = TT.shadowed(img, fr.convert("RGBA"), x, y, op=200)
    a = max(0.0, 1 - abs(x_off) / 400)
    if a > 0:
        m = look.text_mask(img.size, (W // 2 + int(x_off), CARD_Y + 10), card[2], font("serif", 70), 0)
        look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.CREAM), a)
        look.kicker_line(img, f"{course}  ·  FIRST RUN {year}", CARD_Y + 110, alpha=a, size=28)
    return img
_EF = {}
def empty_frame(inner=None):
    pic = Image.new("RGB", (760, 570), (34, 52, 42)) if inner is None else inner
    fr = PR.gilt(pic)
    if inner is None: fr = A2.glow(fr, fr.width // 2, fr.height // 2, 220, (120, 96, 50), 0.6)
    return fr
HOLD, SLIDE = 1.6, 0.4
T0 = 0.3                                   # the first painting slides in
T_EMPTY = T0 + len(RACES) * (HOLD + SLIDE)  # the empty frame is in place
T_FLICK0, T_FLICK1 = T_EMPTY + 2.6, T_EMPTY + 6.2
T_DIVE0, T_DIVE1 = T_FLICK1 - 0.3, T_FLICK1 + 1.0
TOTAL = T_DIVE1 + 4.6
def pos(t):
    """Where the row of paintings is: 0 = the first centred; it steps on one at a time."""
    if t < T0: return -1 + ease(t / T0)
    if t >= T_EMPTY - 0.001: return float(len(RACES))
    k = (t - T0) // (HOLD + SLIDE); f = (t - T0) - k * (HOLD + SLIDE)
    return k + (ease((f - HOLD) / SLIDE) if f > HOLD else 0)
def flick_offset(t):
    """How far the flicking cards have run: slow, then faster and faster (cards travelled)."""
    u = max(0.0, t - T_FLICK0); d = T_FLICK1 - T_FLICK0
    return 0.7 * u + 3.0 * (u / d) ** 3 * d * 3
def frame(t):
    if t >= T_DIVE1: return TJ.frame(1.8 + (t - T_DIVE1))           # through the frame: the golden thread leaves the Jockey Club for the stud
    img = MD.header(PR.bg().copy(), ease(t / 0.6))
    p = pos(t)
    for i in range(len(RACES) + 1):
        xo = (i - p) * (W * 0.95)
        if abs(xo) > W * 1.1: continue
        if i < len(RACES): img = pair(img, i, xo)
        else:
            fr = empty_frame(); x = W // 2 - fr.width // 2 + int(xo)
            img = TT.shadowed(img, fr.convert("RGBA"), x, 330, op=200)
            if abs(xo) < 400:
                look.kicker_line(img, "YOUR CHAPTER", CARD_Y, alpha=1 - abs(xo) / 400, size=28)
    if t >= T_FLICK0 - 0.3 and t < T_DIVE0 + 0.35:
        # the race cards flick through under the empty frame, faster and faster, blurring as they go
        off = flick_offset(t); spd = max(0.0, (flick_offset(t + 0.03) - off) / 0.03)
        strip = Image.new("RGBA", (W, 420), (0, 0, 0, 0))
        for j in range(int(off) - 2, int(off) + 3):
            c = v20.race_card(420, *BANK[j % len(BANK)]); x = int(W / 2 - c.width / 2 + (j - off) * 470)
            strip.alpha_composite(c, (x, 0)) if -c.width < x < W else None
        if spd > 3: strip = strip.filter(ImageFilter.BoxBlur(min(40, int(spd * 1.6)))) if spd < 30 else strip.resize((W // 4, 105)).resize((W, 420), Image.BILINEAR)
        a = ease((t - (T_FLICK0 - 0.3)) / 0.3) * (1 - ease((t - T_DIVE0) / 0.35))
        img.paste(strip.convert("RGB"), (0, CARD_Y + 60), strip.split()[3].point(lambda v: int(v * a)))
    if t >= T_DIVE0:
        # the dive: the camera pushes into the empty frame; the stud shows inside it, then fills the screen
        u = ease((t - T_DIVE0) / (T_DIVE1 - T_DIVE0)); stud = TJ.frame(1.8)
        fx0, fy0, fw, fh = W // 2 - 414, 330, 828, 638      # the frame on the screen
        cx, cy = fx0 + fw / 2, fy0 + fh / 2; z = 1 + (3.6 - 1) * u ** 2.2
        inner = stud.resize((760, 570), Image.LANCZOS, box=(0, 1150 - 405, W, 1150 + 405))
        scene = img.copy(); fr = empty_frame(Image.blend(Image.new("RGB", (760, 570), (34, 52, 42)), inner, min(1, u * 2.5)))
        scene.paste(fr, (fx0, fy0))
        px, py = cx + (W / 2 - cx) * u, cy + (H / 2 - cy) * u          # the frame's centre glides to the screen's centre as we go in
        scene = scene.transform((W, H), Image.AFFINE, (1 / z, 0, cx - px / z, 0, 1 / z, cy - py / z), Image.BICUBIC)
        img = Image.blend(scene, stud, ease((u - 0.75) / 0.25))
    return img
SUBS = [(0.4, 5.0, "For generations, the great races have made legends."), (5.4, 7.7, "“They're turning for home!”"),
        (7.9, T_EMPTY - 0.2, "“What a finish! An extraordinary finish!”"), (T_EMPTY + 0.3, T_FLICK0, "But history is still being written."),
        (T_FLICK0 + 0.2, T_DIVE1 + 0.2, "And racing's greatest stages await their next champion."), (T_DIVE1 + 0.6, TOTAL, "For every thoroughbred carries a legacy…")]

def ticks_wav(path):
    SR = 44100; n = int(TOTAL * SR) + SR; x = np.zeros(n); rng = np.random.default_rng(3)
    def add(sig, at, v):
        i = int(at * SR); x[i:i + len(sig)] += sig[:max(0, n - i)] * v
    tk = (np.sin(2 * np.pi * 2200 * np.arange(1200) / SR) * np.exp(-np.arange(1200) / 120)) + 0.3 * rng.standard_normal(1200) * np.exp(-np.arange(1200) / 60)
    prev = None
    for k in range(int(TOTAL * 200)):
        t = T_FLICK0 + k / 200
        if t >= T_DIVE1: break
        c = int(flick_offset(t))
        if c != prev and prev is not None: add(tk, t, 0.12)
        prev = c
    m = int(1.4 * SR); nz = rng.standard_normal(m); y = np.zeros(m); acc = 0
    a = np.linspace(0.01, 0.2, m)
    for i in range(m): acc += a[i] * (nz[i] - acc); y[i] = acc
    add(y * np.sin(np.pi * np.linspace(0, 1, m)) ** 1.2 * 2.2, T_DIVE0, 1.0)
    for f, v in ((440, 0.18), (880, 0.1), (1320, 0.05)):
        tt = np.arange(int(3 * SR)) / SR; add(np.sin(2 * np.pi * f * tt) * np.exp(-tt / 1.2), T_DIVE1, v)
    x = np.stack([x, x], 1); x /= max(1, np.abs(x).max() / 0.8)
    with wave.open(path, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())

if __name__ == "__main__":
    out = M + "out_pr"; shutil.rmtree(out, ignore_errors=True); os.makedirs(out); v15.SUBS = SUBS
    for i in range(int(TOTAL * FPS)):
        t = i / FPS; v15.subtitle(frame(t), t).save(f"{out}/{i:04d}.jpg", quality=90)
    ticks_wav(out + "/fx.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{out}/%04d.jpg", "-i", f"{out}/fx.wav", "-i", M + "out20/main/synth.wav",
        "-i", "/tmp/site/assets/sound/crowd-excited.mp3",
        "-filter_complex", f"[2:a]atrim=18:{18+TOTAL},asetpts=PTS-STARTPTS,afade=t=in:d=1[p];[3:a]atrim=4:{4 + T_EMPTY - 4.2},asetpts=PTS-STARTPTS,afade=t=in:d=1.2,afade=t=out:st={T_EMPTY - 5.4}:d=1.4,volume=0.55,adelay=4800|4800[c];[1:a][p][c]amix=inputs=3:normalize=0,afade=t=out:st={TOTAL-0.8}:d=0.8[a]",
        "-map", "0:v", "-map", "[a]", "-vf", "scale=720:1280", "-c:v", "libx264", "-crf", "22", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", M + "web/paint_preview.mp4"], check=True)
    print("done", TOTAL)
