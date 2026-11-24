# Builds the Thoroughbred Ascot trailer (upright 1080x1920, 30 fps) from the filmed clips.
# python3 trailer.py main|short [--only N] [--still t]
import sys, os, subprocess, shutil
from layouts import *

M = "/home/claude/mkt/"
def clip(name, start=0, speed=1.0, hold=True):
    fs = frames_of(M + ("frames/" if not name.startswith("src/") else "") + name)
    def get(t):
        i = int(start + t * FPS * speed)
        if i >= len(fs): i = len(fs) - 1
        return Image.open(fs[max(0, i)]).convert("RGB")
    get.n = len(fs); return get

MY_SILKS = Image.open(M + "src/my_silks.png").convert("RGB")

SUB_AT = 2.3
def card_zoom(ui, t, kicker, title, sub=None, box=(640, 300, 1880, 1800)):
    """The foal's card, cut from the hi-res capture, large on the dark green."""
    img = bg_dark()
    c = ui.crop(box); w = 880; h = int(c.height * w / c.width); x0 = (W - w) // 2; y0 = 480
    s = shadow_layer(img.size, (x0, y0, x0 + w, y0 + h), 30, blur=34, opacity=150)
    img.paste(Image.new("RGB", img.size, (6, 12, 10)), (0, 0), s)
    img.paste(c.resize((w, h), Image.LANCZOS), (x0, y0), rounded_mask((w, h), 30))
    ImageDraw.Draw(img).rounded_rectangle([x0 - 2, y0 - 2, x0 + w + 2, y0 + h + 2], 32, outline=GOLD, width=3)
    caption_block(img, kicker, title, 170, t, dark=True)
    if sub:
        a = ease_out((t - SUB_AT) / 0.5)
        if a > 0: text_shadowed(img, (W // 2, y0 + h + 60), sub, font("italic", 54), GOLD_LT, 0.0, "c", alpha=a, sh_op=0)
    return img

LINE_X = 534
def photo_print(frame, t):
    """The photo-finish print: the frame at the line, toned like a print, with the line drawn and a stamp."""
    g = frame.convert("L")
    g = ImageEnhance.Contrast(g).enhance(1.25)
    tone = Image.merge("RGB", [g.point(lambda v: min(255, int(v * 1.02 + 6))), g.point(lambda v: int(v * 0.97 + 4)), g.point(lambda v: int(v * 0.88))])
    k = ease_out(t / 0.25)
    img = Image.blend(frame, tone, k)
    d = ImageDraw.Draw(img)
    if t > 0.15:
        a = ease_out((t - 0.15) / 0.3)
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(lay)
        dl.line([(LINE_X, 0), (LINE_X, H)], fill=(255, 255, 255, int(220 * a)), width=4)
        # the print's border and its caption strip
        dl.rectangle([28, 28, W - 28, H - 28], outline=(255, 255, 255, int(200 * a)), width=6)
        img.paste(lay, (0, 0), lay)
    if t > 0.35:
        a = ease_out((t - 0.35) / 0.35)
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(lay)
        dl.rectangle([28, 1560, W - 28, H - 28], fill=(14, 14, 12, int(235 * a)))
        tracked(dl, (W // 2, 1612), "PHOTOGRAPH", font("sans6", 70), (255, 255, 255, int(255 * a)), 0.42, "c")
        tracked(dl, (W // 2, 1716), "PRINCE OF WALES'S STAKES  ·  2:04.20", font("sans", 34), (210, 206, 196, int(255 * a)), 0.16, "c")
        img.paste(lay, (0, 0), lay)
    # flash at the start
    if t < 0.18:
        img = Image.blend(img, Image.new("RGB", img.size, (255, 255, 255)), (1 - t / 0.18) * 0.85)
    return img

def marker(img, t, x=520, y=945):
    """A TV-style pointer over your horse: your silks and its name."""
    a = ease_out(t / 0.35)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    sx, sy = 66, 92
    lay.paste(MY_SILKS.resize((sx, sy), Image.LANCZOS).convert("RGBA"), (x - sx // 2, y - 230))
    d.rectangle([x - sx // 2 - 3, y - 233, x + sx // 2 + 3, y - 230 + sy + 3], outline=(255, 255, 255, 255), width=3)
    d.polygon([(x - 22, y - 120), (x + 22, y - 120), (x, y - 92)], fill=GOLD_HI + (255,))
    lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0)); sh.putalpha(lay.split()[3].filter(ImageFilter.GaussianBlur(8)).point(lambda v: int(v * 0.5)))
    img.paste(sh, (0, 4), sh); img.paste(lay, (0, 0), lay)
    return img

def result_card(t, bg):
    img = bg.copy()
    grad_overlay(img, 0, 0.75)
    a = ease_out(t / 0.4)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    x0, y0, x1, y1 = 90, 1150, W - 90, 1760
    d.rounded_rectangle([x0, y0, x1, y1], 26, fill=PANEL + (int(246 * a),), outline=GOLD + (int(255 * a),), width=4)
    tracked(d, (W // 2, y0 + 48), "PRINCE OF WALES'S STAKES · GROUP 1", font("sans6", 30), GOLD + (int(255 * a),), 0.22, "c")
    tracked(d, (W // 2, y0 + 100), "You've won!", font("serif", 112), (GREEN) + (int(255 * a),), 0.0, "c")
    s = MY_SILKS.resize((120, 168), Image.LANCZOS)
    lay.paste(s.convert("RGBA"), (x0 + 70, y0 + 270))
    for c in [lay.getpixel((0, 0))]: pass
    tracked(d, (x0 + 230, y0 + 278), "Lantern Hill", font("serif", 76), INK + (int(255 * a),), 0.0, "l")
    tracked(d, (x0 + 232, y0 + 372), "1st, by a short head", font("read", 40), MUTED + (int(255 * a),), 0.0, "l")
    d.line([(x0 + 60, y0 + 470), (x1 - 60, y0 + 470)], fill=LINE + (int(255 * a),), width=2)
    tracked(d, (W // 2, y0 + 500), "Prize money  £500,000", font("sans6", 44), INK + (int(255 * a),), 0.06, "c")
    lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
    dy = int((1 - a) * 40)
    img.paste(lay, (0, dy), lay)
    return img

BOARD = Image.open("/tmp/site/assets/newmarket/newmarket-board.webp").convert("RGB")
def end_card(t, total=6.0):
    # the painted board, slowly drifting, darkened, under the title
    k = t / total
    bw = int(BOARD.width * 1.0); crop_w = int(BOARD.height * W / H * 1.05)
    x = int((BOARD.width - crop_w) * (0.25 + 0.35 * k))
    bg = BOARD.crop((x, 0, x + crop_w, BOARD.height)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.5))
    bg = Image.blend(bg, Image.new("RGB", (W, H), COVER_DK), 0.72)
    img = bg
    a1 = ease_out(t / 0.7); a2 = ease_out((t - 0.5) / 0.7); a3 = ease_out((t - 1.1) / 0.7)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    tracked(d, (W // 2, 470), "NEWMARKET · ROYAL ASCOT · ONE SEASON", font("sans6", 30), GOLD_LT + (int(255 * a1),), 0.26, "c")
    tracked(d, (W // 2, 550), "THOROUGHBRED", font("sans", 92), ON_DARK + (int(255 * a1),), 0.18, "c")
    # "Ascot" in the cover's gold, with a vertical gradient
    fa = font("serif", 300)
    m = Image.new("L", img.size, 0); tracked(ImageDraw.Draw(m), (W // 2, 630), "Ascot", fa, 255, 0.0, "c")
    grad = Image.new("RGB", (1, 400)); [grad.putpixel((0, y), tuple(int(GOLD_LT[i] + (GOLD[i] - GOLD_LT[i]) * y / 399) for i in range(3))) for y in range(400)]
    grad = grad.resize((W, 400)); gl = Image.new("RGB", img.size, GOLD); gl.paste(grad, (0, 690))
    img.paste(gl, (0, 0), m.point(lambda v: int(v * a1)))
    tracked(d, (W // 2, 1030), "Breed. Buy. Race.", font("italic", 76), ON_DARK + (int(255 * a2),), 0.0, "c")
    tracked(d, (W // 2, 1125), "Win the season at Royal Ascot.", font("italic", 52), GOLD_LT + (int(255 * a2),), 0.0, "c")
    bx0, by0, bx1, by1 = 190, 1330, W - 190, 1440
    d.rounded_rectangle([bx0, by0, bx1, by1], 12, fill=GREEN + (int(255 * a3),))
    tracked(d, (W // 2, by0 + 30), "Play free today", font("sans6", 46), ON_DARK + (int(255 * a3),), 0.04, "c")
    tracked(d, (W // 2, 1490), "On your phone or computer · link in bio", font("read", 34), (200, 196, 186) + (int(255 * a3),), 0.0, "c")
    img.paste(lay, (0, 0), lay)
    return img

# ---------------- the cut ----------------
def main_cut():
    nm = clip("src/newmarket-arrive", 0, 24 / 30)       # 24 fps clip played at its own pace
    aa = clip("src/ascot-arrive", 0, 24 / 30)
    story, mares, breed, auc = clip("u_story", 20), clip("u_mares", 10), clip("u_breed", 60), clip("u_auction", 120)
    off, bend, run1, run2, fin, photo = clip("off"), clip("bend"), clip("run1b"), clip("run2"), clip("fin"), clip("photo")
    X = {}
    S = [
        # (duration, fn(t) -> Image)
        (3.6, lambda t: plate(nm(t * 1.25), "A HORSE RACING GAME", "It starts in Newmarket", t, sub="Your own racing stable, from the first foal to Royal Ascot")),
        (2.6, lambda t: phone(story(t * 1.2), "STEP 1 · THE NATIONAL STUD", "Breed your string", t + 0.45)),
        (2.4, lambda t: phone(mares(t * 1.6), "STEP 1 · THE NATIONAL STUD", "Draw your mares", t)),
        (3.4, lambda t: card_zoom(breed(t * 1.9), t, "EVERY FOAL A GAMBLE", "Breed a champion", sub="Rated 117. A filly to dream on.")),
        (4.6, lambda t: phone(auc(t * 1.25), "STEP 2 · TATTERSALLS", "Outbid the big yards", t)),
        (3.0, lambda t: plate(aa(t * 1.2), "STEP 3 · ROYAL ASCOT", "Then race them", t, sub="Ten races. One week in June.")),
        (2.4, lambda t: full(zoom(off(t), 1.35 + 0.08 * t, 0.42, 0.47), "WEDNESDAY · GROUP 1 · 1M2F", "And they're off", t, size=110)),
        (2.6, lambda t: full(bend(t * 1.1))),
        (2.0, lambda t: marker(full(run1(t), "YOUR HORSE · LANTERN HILL", "Still eleventh…", t, size=96), t)),
        (2.2, lambda t: full(run2(t), None, "…and flying", t, size=110)),
        (1.95, lambda t: full(zoom(fin(t), 1.45 + 0.12 * t, 0.4, 0.53))),
        (0.7, lambda t: full(photo(t * 0.5))),                # slow motion to the line (photo clip filmed at 1/150), freeze on it
        (2.4, lambda t: photo_print(X.setdefault("pf", photo(10 / 30)), t)),
        (3.4, lambda t: result_card(t, X.setdefault("rbg", Image.blend(photo(20 / 30), Image.new("RGB", (W, H), (0, 0, 0)), 0.15)))),
        (5.5, lambda t: end_card(t, 5.5)),
    ]
    return S

def short_cut():
    nm = clip("src/newmarket-arrive", 40, 24 / 30)
    breed, auc = clip("u_breed", 140), clip("u_auction", 200)
    off, run2, fin, photo = clip("off", 6), clip("run2", 10), clip("fin", 10), clip("photo")
    X = {}
    return [
        (1.6, lambda t: plate(nm(t * 1.3), "A HORSE RACING GAME", "Breed. Buy. Race.", t + 0.2)),
        (1.8, lambda t: card_zoom(breed(t * 1.7), t + 0.2, "THE NATIONAL STUD", "Breed a champion")),
        (1.8, lambda t: phone(auc(t * 1.3), "TATTERSALLS", "Outbid the big yards", t + 0.2)),
        (1.5, lambda t: full(zoom(off(t), 1.35 + 0.08 * t, 0.42, 0.47), None, "And they're off", t + 0.1, size=110)),
        (1.5, lambda t: full(run2(t), None, "…and flying", t + 0.1, size=110)),
        (1.4, lambda t: full(zoom(fin(t), 1.5 + 0.12 * t, 0.4, 0.53))),
        (0.65, lambda t: full(photo(t * 0.5 + 0.02))),
        (2.0, lambda t: photo_print(X.setdefault("pf", photo(10 / 30)), t)),
        (3.6, lambda t: end_card(t + 0.3, 3.9)),
    ]

def render(cut, out, only=None, still=None):
    S = main_cut() if cut == "main" else short_cut()
    if still is not None:
        acc = 0
        for k, (d, fn) in enumerate(S):
            if still < acc + d: fn(still - acc).save(M + f"shots/still_{cut}_{still}.jpg", quality=90); return
            acc += d
    os.makedirs(out, exist_ok=True)
    starts = []; acc = 0
    for d, fn in S: starts.append(acc); acc += d
    print("total", round(acc, 2), "s")
    for k, (d, fn) in enumerate(S):
        if only is not None and k != only: continue
        sd = f"{out}/s{k:02d}"; shutil.rmtree(sd, ignore_errors=True); os.makedirs(sd)
        n = int(round(d * FPS))
        for i in range(n):
            im = fn(i / FPS)
            if i < 3 and k > 0: pass
            im.save(f"{sd}/{i:04d}.jpg", quality=93)
        tmp = f"{out}/s{k:02d}.tmp.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{sd}/%04d.jpg", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30", tmp], check=True)
        os.replace(tmp, f"{out}/s{k:02d}.mp4"); shutil.rmtree(sd)
        print("scene", k, "done", flush=True)
    with open(f"{out}/list.txt", "w") as f:
        for k in range(len(S)): f.write(f"file 's{k:02d}.mp4'\n")
    return starts

if __name__ == "__main__":
    cut = sys.argv[1]; only = None; still = None
    if "--only" in sys.argv: only = int(sys.argv[sys.argv.index("--only") + 1])
    if "--still" in sys.argv: still = float(sys.argv[sys.argv.index("--still") + 1])
    render(cut, M + f"out/{cut}", only, still)
