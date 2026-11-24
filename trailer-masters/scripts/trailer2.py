# The second cut: "Thoroughbred", three horses, three courses.  python3 trailer2.py main|short [--only N] [--still t]
import sys, os, subprocess, shutil
from trailer import *          # clip, card_zoom, photo_print, marker, result_card helpers, MY_SILKS, BOARD …

TIER = {"bronze": (196, 128, 72), "silver": (205, 210, 216), "gold": GOLD_HI}
HORSES = [  # tier, name, rating, frames folder, course, race line
    ("bronze", "Hedge Sparrow", 93, "u_breed_bronze", "The Rowley Mile", "1m1f · Heavy"),
    ("gold", "Paper Kite", 119, "u_breed_gold", "The July Course", "1m · Good"),
    ("silver", "Lantern Hill", 102, "u_breed_silver", "Royal Ascot", "1m2f · Quick"),
]
CARD_BOX = (800, 360, 1720, 1300)      # the card's picture, rating and parents, from the 7x capture
def card_of(folder, frame=249):
    return Image.open(frames_of(M + "frames/" + folder)[frame]).convert("RGB").crop(CARD_BOX)

def tier_reveal(ui, t, tier, name, rating):
    """A foal's card turning over, large, with its tier and name over it."""
    img = bg_dark()
    c = ui.crop((640, 300, 1880, 1800)); w = 860; h = int(c.height * w / c.width); x0 = (W - w) // 2; y0 = 520
    s = shadow_layer(img.size, (x0, y0, x0 + w, y0 + h), 30, blur=34, opacity=150)
    img.paste(Image.new("RGB", img.size, (6, 12, 10)), (0, 0), s)
    img.paste(c.resize((w, h), Image.LANCZOS), (x0, y0), rounded_mask((w, h), 30))
    ImageDraw.Draw(img).rounded_rectangle([x0 - 2, y0 - 2, x0 + w + 2, y0 + h + 2], 32, outline=TIER[tier], width=5)
    caption_block(img, f"{tier.upper()} · RATED {rating}", name, 200, t, dark=True, kicker_col=TIER[tier])
    return img

CARDS = {}
def string_rows(t):
    """Your string: the three foals, each with the race it is aimed at, sliding in one after another."""
    img = bg_dark()
    caption_block(img, "THREE HORSES · THREE RACES", "Your string", 150, t, dark=True)
    for k, (tier, name, rating, folder, course, line) in enumerate(HORSES):
        if folder not in CARDS: CARDS[folder] = card_of(folder).resize((330, 337), Image.LANCZOS)
        a = ease_out((t - 0.25 - k * 0.35) / 0.45)
        if a <= 0: continue
        y = 500 + k * 440; x = 70 + int((1 - a) * 160)
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.rounded_rectangle([x, y, x + 940, y + 380], 24, fill=(20, 40, 35, 255), outline=TIER[tier] + (255,), width=3)
        lay.paste(CARDS[folder].convert("RGBA"), (x + 24, y + 22))
        tx = x + 390
        d.rounded_rectangle([tx, y + 40, tx + 22 + tw(d, tier.upper(), font("sans6", 28), 0.24), y + 86], 8, fill=TIER[tier] + (255,))
        tracked(d, (tx + 11, y + 48), tier.upper(), font("sans6", 28), (20, 30, 26, 255), 0.24, "l")
        tracked(d, (tx, y + 104), name, font("serif", 68), ON_DARK + (255,), 0.0, "l")
        tracked(d, (tx, y + 190), f"Rated {rating}", font("read", 38), (200, 196, 186, 255), 0.0, "l")
        tracked(d, (tx, y + 262), course, font("italic", 44), GOLD_LT + (255,), 0.0, "l")
        tracked(d, (tx + 4, y + 318), line.upper(), font("sans6", 24), (170, 166, 156, 255), 0.22, "l")
        lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
        img.paste(lay, (0, 0), lay)
    return img

def chip(img, t, top, main, sub=None, colour=GREEN, y=1480):
    """A small result panel in the game's style, rising in."""
    a = ease_out(t / 0.35)
    if a <= 0: return img
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    x0, x1 = 120, W - 120; h = 250 if sub else 190
    d.rounded_rectangle([x0, y, x1, y + h], 22, fill=PANEL + (246,), outline=GOLD + (255,), width=4)
    tracked(d, (W // 2, y + 34), top, font("sans6", 28), GOLD + (255,), 0.24, "c")
    tracked(d, (W // 2, y + 76), main, font("serif", 78), colour + (255,), 0.0, "c")
    if sub: tracked(d, (W // 2, y + 176), sub, font("read", 36), MUTED + (255,), 0.0, "c")
    lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
    img.paste(lay, (0, int((1 - a) * 30)), lay)
    return img

def race_title(frame, t, course, line, name, tier, size=104):
    """The first shot of each race: the course and going, then the horse."""
    img = frame.copy(); grad_overlay(img, 0.55, 0.6)
    a = ease_out(t / 0.4)
    text_shadowed(img, (W // 2, 150 + int((1 - a) * 16)), line.upper(), font("sans6", 34), GOLD_LT, 0.28, "c", alpha=a)
    text_shadowed(img, (W // 2, 200 + int((1 - a) * 16)), course, font("serif", 112), (255, 252, 244), 0.0, "c", alpha=a)
    b = ease_out((t - 0.5) / 0.4)
    if b > 0:
        text_shadowed(img, (W // 2, 1510 + int((1 - b) * 16)), f"OUR {tier.upper()}", font("sans6", 34), TIER[tier], 0.28, "c", alpha=b)
        text_shadowed(img, (W // 2, 1566 + int((1 - b) * 16)), name, font("italic", size), (255, 252, 244), 0.0, "c", alpha=b)
    return img

def end_card2(t, total=5.0):
    k = t / total
    crop_w = int(BOARD.height * W / H * 1.05); x = int((BOARD.width - crop_w) * (0.25 + 0.35 * k))
    bg = BOARD.crop((x, 0, x + crop_w, BOARD.height)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.5))
    img = Image.blend(bg, Image.new("RGB", (W, H), COVER_DK), 0.72)
    a1 = ease_out(t / 0.7); a2 = ease_out((t - 0.5) / 0.7); a3 = ease_out((t - 1.1) / 0.7)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    tracked(d, (W // 2, 560), "BREED · BUY · RACE", font("sans6", 34), GOLD_LT + (int(255 * a1),), 0.3, "c")
    fa = font("serif", 150)
    m = Image.new("L", img.size, 0); tracked(ImageDraw.Draw(m), (W // 2, 640), "Thoroughbred", fa, 255, 0.0, "c")
    grad = Image.new("RGB", (1, 300)); [grad.putpixel((0, y), tuple(int(GOLD_LT[i] + (GOLD[i] - GOLD_LT[i]) * y / 299) for i in range(3))) for y in range(300)]
    gl = Image.new("RGB", img.size, GOLD); gl.paste(grad.resize((W, 300)), (0, 650))
    img.paste(gl, (0, 0), m.point(lambda v: int(v * a1)))
    tracked(d, (W // 2, 930), "From the National Stud to the winning post.", font("italic", 52), ON_DARK + (int(255 * a2),), 0.0, "c")
    tracked(d, (W // 2, 1010), "NEWMARKET  ·  ROYAL ASCOT", font("sans6", 30), (200, 196, 186) + (int(255 * a2),), 0.28, "c")
    bx0, by0, bx1, by1 = 190, 1230, W - 190, 1340
    d.rounded_rectangle([bx0, by0, bx1, by1], 12, fill=GREEN + (int(255 * a3),))
    tracked(d, (W // 2, by0 + 30), "Play free today", font("sans6", 46), ON_DARK + (int(255 * a3),), 0.04, "c")
    tracked(d, (W // 2, 1390), "On your phone or computer · link in bio", font("read", 34), (200, 196, 186) + (int(255 * a3),), 0.0, "c")
    img.paste(lay, (0, 0), lay)
    return img

def result_card2(t, bg, name, line, prize, title="PRINCE OF WALES'S STAKES · GROUP 1"):
    img = bg.copy(); grad_overlay(img, 0, 0.75)
    a = ease_out(t / 0.4)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    x0, y0, x1, y1 = 90, 1150, W - 90, 1760
    d.rounded_rectangle([x0, y0, x1, y1], 26, fill=PANEL + (246,), outline=GOLD + (255,), width=4)
    tracked(d, (W // 2, y0 + 48), title, font("sans6", 30), GOLD + (255,), 0.22, "c")
    tracked(d, (W // 2, y0 + 100), "You've won!", font("serif", 112), GREEN + (255,), 0.0, "c")
    lay.paste(MY_SILKS.resize((120, 168), Image.LANCZOS).convert("RGBA"), (x0 + 70, y0 + 270))
    tracked(d, (x0 + 230, y0 + 278), name, font("serif", 76), INK + (255,), 0.0, "l")
    tracked(d, (x0 + 232, y0 + 372), line, font("read", 40), MUTED + (255,), 0.0, "l")
    d.line([(x0 + 60, y0 + 470), (x1 - 60, y0 + 470)], fill=LINE + (255,), width=2)
    tracked(d, (W // 2, y0 + 500), prize, font("sans6", 44), INK + (255,), 0.06, "c")
    lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
    img.paste(lay, (0, int((1 - a) * 40)), lay)
    return img

def main_cut():
    nm = clip("src/newmarket-arrive", 0, 24 / 30); aa = clip("src/ascot-arrive", 0, 24 / 30)
    story, mares, auc = clip("u_story", 20), clip("u_mares", 10), clip("u_auction", 150)
    bz, sv, gd = clip("u_breed_bronze", 110), clip("u_breed_silver", 110), clip("u_breed_gold", 60)
    r_off, r_pack, r_drive, r_fin = clip("nm_r_off"), clip("nm_r_pack"), clip("nm_r_drive"), clip("nm_r_fin")
    j_off, j_lead, j_wide, j_fin = clip("nm_j_off"), clip("nm_j_lead"), clip("nm_j_wide"), clip("nm_j_fin")
    off, bend, run1, run2, fin, photo = clip("off"), clip("bend"), clip("run1b"), clip("run2"), clip("fin"), clip("photo")
    X = {}
    return [
        # --- the stable
        (3.0, lambda t: plate(nm(t * 1.4), "A HORSE RACING GAME", "Thoroughbred", t, sub="Every season starts in Newmarket")),
        (2.2, lambda t: phone(story(t * 1.3), "THE NATIONAL STUD", "Breed your string", t + 0.45)),
        (2.0, lambda t: phone(mares(t * 1.8), "THE NATIONAL STUD", "Draw your mares", t)),
        (1.5, lambda t: tier_reveal(bz(t * 2.6), t, "bronze", "Hedge Sparrow", 93)),
        (1.5, lambda t: tier_reveal(sv(t * 2.6), t, "silver", "Lantern Hill", 102)),
        (2.4, lambda t: tier_reveal(gd(t * 2.4), t, "gold", "Paper Kite", 119)),
        (3.2, lambda t: phone(auc(t * 1.3), "TATTERSALLS", "Outbid the big yards", t)),
        (3.2, lambda t: string_rows(t)),
        # --- race 1: the bronze in the mud
        (1.7, lambda t: race_title(zoom(r_off(t), 1.25, 0.45, 0.5), t, "The Rowley Mile", "Newmarket · Heavy ground", "Hedge Sparrow", "bronze")),
        (1.5, lambda t: full(r_pack(t), None, "Loves the mud…", t, size=104)),
        (2.0, lambda t: full(r_drive(t), None, "…and makes every yard", t, size=96)),
        (2.9, lambda t: chip(full(r_fin(t)), t - 2.3, "THE ROWLEY MILE", "Won by 1¾ lengths", "Hedge Sparrow · 25/1")),
        # --- race 2: the gold, caught
        (1.6, lambda t: race_title(zoom(j_off(t), 1.45, 0.5, 0.47), t, "The July Course", "Newmarket · Good ground", "Paper Kite", "gold")),
        (1.9, lambda t: full(zoom(j_lead(t), 1.2, 0.35, 0.62), None, "Clear a furlong out…", t, size=104)),
        (2.9, lambda t: chip(full(j_fin(t * 0.95), None, "…caught on the line", t, size=96, y=260), t - 2.05, "THE JULY COURSE", "Second", "Beaten a short head", colour=MUTED, y=1500)),
        # --- race 3: the silver at Ascot
        (2.2, lambda t: plate(aa(t * 1.2), "ROYAL ASCOT", "Then the big one", t, sub="Prince of Wales's Stakes · Quick ground")),
        (1.8, lambda t: race_title(zoom(off(t), 1.35 + 0.08 * t, 0.42, 0.47), t, "Royal Ascot", "Group 1 · Quick ground", "Lantern Hill", "silver")),
        (1.8, lambda t: full(bend(t * 1.1))),
        (1.9, lambda t: marker(full(run1(t), "OUR SILVER · LANTERN HILL", "Still eleventh…", t, size=96), t)),
        (1.9, lambda t: full(run2(t), None, "…and flying", t, size=110)),
        (1.85, lambda t: full(zoom(fin(t + 0.1), 1.45 + 0.12 * t, 0.4, 0.53))),
        (0.7, lambda t: full(photo(t * 0.5))),
        (2.2, lambda t: photo_print(X.setdefault("pf", photo(10 / 30)), t)),
        (2.8, lambda t: result_card2(t, X.setdefault("rbg", Image.blend(photo(20 / 30), Image.new("RGB", (W, H), (0, 0, 0)), 0.15)), "Lantern Hill", "1st, by a short head", "Prize money  £500,000")),
        (4.8, lambda t: end_card2(t, 4.8)),
    ]

def short_cut():
    nm = clip("src/newmarket-arrive", 40, 24 / 30)
    gd = clip("u_breed_gold", 120)
    r_drive, j_fin = clip("nm_r_drive"), clip("nm_j_fin")
    run2, fin, photo = clip("run2", 10), clip("fin", 10), clip("photo")
    X = {}
    return [
        (1.5, lambda t: plate(nm(t * 1.3), "A HORSE RACING GAME", "Thoroughbred", t + 0.2)),
        (1.6, lambda t: tier_reveal(gd(t * 2.2), t + 0.2, "gold", "Paper Kite", 119)),
        (1.8, lambda t: string_rows(t + 1.0)),
        (1.6, lambda t: full(r_drive(t + 0.3), "THE ROWLEY MILE · HEAVY", "In the mud…", t + 0.1, size=104)),
        (1.6, lambda t: full(j_fin(t + 0.6), "THE JULY COURSE · GOOD", "…on the line…", t + 0.1, size=104)),
        (1.4, lambda t: full(run2(t), "ROYAL ASCOT · QUICK", "…and flying", t + 0.1, size=104)),
        (1.2, lambda t: full(zoom(fin(t + 0.6), 1.5 + 0.12 * t, 0.4, 0.53))),
        (0.65, lambda t: full(photo(t * 0.5 + 0.02))),
        (1.8, lambda t: photo_print(X.setdefault("pf", photo(10 / 30)), t)),
        (3.4, lambda t: end_card2(t + 0.3, 3.7)),
    ]

def render(cut, out, only=None, still=None):
    S = main_cut() if cut == "main" else short_cut()
    if still is not None:
        acc = 0
        for k, (d, fn) in enumerate(S):
            if still < acc + d: fn(still - acc).save(M + f"shots/still2_{cut}_{still}.jpg", quality=90); return
            acc += d
    os.makedirs(out, exist_ok=True)
    starts = []; acc = 0
    for d, fn in S: starts.append(round(acc, 3)); acc += d
    print("total", round(acc, 2), "s; starts", starts)
    for k, (d, fn) in enumerate(S):
        if only is not None and k not in only: continue
        sd = f"{out}/s{k:02d}"; shutil.rmtree(sd, ignore_errors=True); os.makedirs(sd)
        for i in range(int(round(d * FPS))):
            fn(i / FPS).save(f"{sd}/{i:04d}.jpg", quality=93)
        tmp = f"{out}/s{k:02d}.tmp.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{sd}/%04d.jpg", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30", tmp], check=True)
        os.replace(tmp, f"{out}/s{k:02d}.mp4"); shutil.rmtree(sd)
        print("scene", k, "done", flush=True)
    with open(f"{out}/list.txt", "w") as f:
        for k in range(len(S)): f.write(f"file 's{k:02d}.mp4'\n")
    return starts

if __name__ == "__main__":
    cut = sys.argv[1]; only = None; still = None
    if "--only" in sys.argv: only = [int(x) for x in sys.argv[sys.argv.index("--only") + 1].split(",")]
    if "--still" in sys.argv: still = float(sys.argv[sys.argv.index("--still") + 1])
    render(cut, M + f"out2/{cut}", only, still)
