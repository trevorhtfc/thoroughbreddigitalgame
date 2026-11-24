# Third cut: dawn over Newmarket, the biggest races, the stud, Tattersalls, the stables, Ascot, three winning finishes.
# python3 trailer3.py main|short [--only N,..] [--still t]
import sys, os, subprocess, shutil
from trailer2 import *          # kit, layouts, clip, photo_print, marker, chip, end_card2, string_rows …
from confetti import confetti

def fit_full(im):
    return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)

def night(img, t, until=3.6):
    """The opening grade: deep blue night lifting into the dawn the board paints."""
    k = 1 - ease(t / until)
    if k <= 0: return img
    dark = ImageEnhance.Brightness(img).enhance(1 - 0.78 * k)
    blue = Image.new("RGB", img.size, (18, 30, 62))
    return Image.blend(dark, blue, 0.32 * k)

def dawn_frame(get, t, total):
    im = fit_full(get(t))
    z = 1.18 - 0.12 * (t / total)                # a slow pull back as the light comes up
    im = zoom(im, z, 0.45, 0.42)
    return night(im, t)

def caption_line(img, text, t, y=1460, size=78, kicker=None, col=(255, 252, 244)):
    a = ease_out(t / 0.6)
    if a <= 0: return img
    if kicker: text_shadowed(img, (W // 2, y - 60 + int((1 - a) * 14)), kicker, font("sans6", 32), GOLD_LT, 0.3, "c", alpha=a)
    text_shadowed(img, (W // 2, y + int((1 - a) * 14)), text, font("italic", size), col, 0.0, "c", alpha=a, sh_op=190)
    return img

def place_label(img, t, name):
    a = ease_out(t / 0.4)
    text_shadowed(img, (W // 2, 1640 + int((1 - a) * 12)), name.upper(), font("sans6", 40), (255, 252, 244), 0.34, "c", alpha=a, sh_op=200)
    return img

def winner_moment(img, t, confetti_at=0.0, seed=1, label=None):
    img = confetti(img, t - confetti_at, seed)
    if label:
        a = ease_out((t - confetti_at - 0.2) / 0.4)
        if a > 0: text_shadowed(img, (W // 2, 1520 + int((1 - a) * 14)), label, font("serif", 120), GOLD_LT, 0.04, "c", alpha=a, sh_op=210)
    return img

TATTS = Image.open("/tmp/site/img/tatts.webp").convert("RGB")
def tatts_plate(t):
    src = TATTS.crop((int(40 * t), int(40 * t), 1024 - int(40 * t), 1024 - int(40 * t))).resize((1024, 1024), Image.LANCZOS)
    img = paper(seed=4)
    pw = 960; x0 = (W - pw) // 2; y0 = 640
    d = ImageDraw.Draw(img)
    s = shadow_layer(img.size, (x0, y0, x0 + pw, y0 + pw), 8, blur=26, opacity=90, offset=(0, 14)); img.paste(Image.new("RGB", img.size, (60, 46, 30)), (0, 0), s)
    d.rectangle([x0 - 22, y0 - 22, x0 + pw + 22, y0 + pw + 22], fill=PANEL, outline=GOLD, width=3)
    d.rectangle([x0 - 10, y0 - 10, x0 + pw + 10, y0 + pw + 10], outline=LINE, width=2)
    img.paste(src.resize((pw, pw), Image.LANCZOS), (x0, y0))
    caption_block(img, "TATTERSALLS", "The historic sale ring", 330, t, dark=False, title_size=92)
    return img

CARD5 = (520, 240, 1280, 1300)     # the card in the 5x captures (stud and sale ring)
def reveal(ui, t, tier, name, rating, kick=None):
    img = bg_dark()
    c = ui.crop(CARD5); w = 760; h = int(c.height * w / c.width); x0 = (W - w) // 2; y0 = 500
    s = shadow_layer(img.size, (x0, y0, x0 + w, y0 + h), 30, blur=34, opacity=150)
    img.paste(Image.new("RGB", img.size, (6, 12, 10)), (0, 0), s)
    img.paste(c.resize((w, h), Image.LANCZOS), (x0, y0), rounded_mask((w, h), 30))
    ImageDraw.Draw(img).rounded_rectangle([x0 - 2, y0 - 2, x0 + w + 2, y0 + h + 2], 32, outline=TIER[tier], width=5)
    caption_block(img, kick or f"{tier.upper()} · RATED {rating}", name, 200, t, dark=True, kicker_col=TIER[tier])
    return img


CARDS3 = {
    "gold": (M + "frames/u4_stables/0300.jpg", (430, 170, 1010, 1015)),
    "silver": (M + "shots/card3_silver.jpg", (537, 212, 1262, 1268)),
    "bronze": (M + "shots/card3_bronze.jpg", (537, 212, 1262, 1268)),
}
STRING3 = [  # tier, name, rating at 3, how, course
    ("gold", "Paper Kite", 122, "Bred at the National Stud", "The July Course"),
    ("silver", "Lantern Hill", 116, "Bought at Tattersalls", "Royal Ascot"),
    ("bronze", "Hedge Sparrow", 106, "Bred at the National Stud", "The Rowley Mile"),
]
_C3 = {}
def string_rows3(t):
    img = bg_dark()
    caption_block(img, "THREE HORSES · THREE RACES", "Your string", 150, t, dark=True)
    for k, (tier, name, rating, how, course) in enumerate(STRING3):
        if tier not in _C3:
            f, box = CARDS3[tier]; _C3[tier] = Image.open(f).convert("RGB").crop(box).resize((232, 338), Image.LANCZOS)
        a = ease_out((t - 0.2 - k * 0.3) / 0.45)
        if a <= 0: continue
        y = 470 + k * 450; x = 70 + int((1 - a) * 160)
        lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.rounded_rectangle([x, y, x + 940, y + 400], 24, fill=(20, 40, 35, 255), outline=TIER[tier] + (255,), width=3)
        lay.paste(_C3[tier].convert("RGBA"), (x + 30, y + 31))
        tx = x + 300
        d.rounded_rectangle([tx, y + 48, tx + 22 + tw(d, tier.upper(), font("sans6", 28), 0.24), y + 94], 8, fill=TIER[tier] + (255,))
        tracked(d, (tx + 11, y + 56), tier.upper(), font("sans6", 28), (20, 30, 26, 255), 0.24, "l")
        tracked(d, (tx, y + 112), name, font("serif", 70), ON_DARK + (255,), 0.0, "l")
        tracked(d, (tx, y + 200), f"Rated {rating}", font("read", 38), (200, 196, 186, 255), 0.0, "l")
        tracked(d, (tx, y + 252), how, font("read", 32), (170, 166, 156, 255), 0.0, "l")
        tracked(d, (tx, y + 314), course, font("italic", 46), GOLD_LT + (255,), 0.0, "l")
        lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
        img.paste(lay, (0, 0), lay)
    return img

def reveal_still(card, t, tier, name, kick):
    """A finished card from the game, presented like the reveal: it scales up into place with a sweep of light."""
    img = bg_dark()
    a = ease_out(t / 0.6); w = int(560 * (0.86 + 0.14 * a)); h = int(card.height * w / card.width)
    x0 = (W - w) // 2; y0 = 480 + int((1 - a) * 40)
    s = shadow_layer(img.size, (x0, y0, x0 + w, y0 + h), 20, blur=34, opacity=int(150 * a))
    img.paste(Image.new("RGB", img.size, (6, 12, 10)), (0, 0), s)
    c = card.resize((w, h), Image.LANCZOS)
    g = (t - 0.5) / 0.7                              # the glint
    if 0 < g < 1:
        gl = Image.new("L", c.size, 0); d = ImageDraw.Draw(gl); xg = int(-w * 0.4 + g * w * 1.8)
        d.polygon([(xg, 0), (xg + 90, 0), (xg - 160, h), (xg - 250, h)], fill=110)
        c = Image.composite(Image.new("RGB", c.size, (255, 250, 235)), c, gl.filter(ImageFilter.GaussianBlur(18)))
    m = Image.new("L", c.size, 0); m.paste(int(255 * a), (0, 0, c.size[0], c.size[1]))
    img.paste(c, (x0, y0), m)
    caption_block(img, kick, name, 200, t, dark=True, kicker_col=TIER[tier])
    return img

RACECARD = None
def racecard(t):
    im = fit_full(Image.open(M + "frames/v3_a_card/0000.jpg").convert("RGB"))
    return zoom(im, 1.0 + 0.05 * t, 0.5, 0.45)

def main_cut():
    dawn = clip("u3_dawn", 2, 1.0)
    nm = clip("src/newmarket-arrive", 0, 24 / 30); aa = clip("src/ascot-arrive", 0, 24 / 30)
    deal, stud, auc, stables = clip("u_deal", 0), clip("u3_stud", 10), clip("u4_auction", 0), clip("u4_stables", 0)
    a_est, a_stand, r_est, j_est = clip("v3_a_est_terr"), clip("v3_a_est_stand"), clip("v3_r_est"), clip("v3_j_est")
    off, bend, run1, run2, fin, photo = clip("off"), clip("bend"), clip("run1b"), clip("run2"), clip("fin"), clip("photo")
    r_off, r_pack, r_drive, r_fin, r_head, r_cel = clip("nm_r_off"), clip("nm_r_pack"), clip("nm_r_drive"), clip("nm_r_fin"), clip("v3_r_headon"), clip("v3_r_celeb")
    j_off, j_mid, j_fin, j_cel = clip("v3_j_off"), clip("v3_j_mid"), clip("v3_j_track_fin"), clip("v3_j_celeb")
    a_cel = clip("v3_a_celeb")
    X = {}
    return [
        # 1 — dawn over Newmarket, the map lights up, and we dive into the National Stud
        (18.8, lambda t: __import__("opening11").opening(t)),
        # 2 — the stud
        (4.4, lambda t: phone(stud(t * 1.45), "THE NATIONAL STUD", "Run your stud", t, sub="Pick the mare. Pick the stallion.")),
        (3.0, lambda t: reveal(stud(195 / 30 + t * 2.8), t, "gold", "Paper Kite", 120, "BREED CHAMPIONS · GOLD · 120")),
        # 3 — back to the map, across to Tattersalls
        (2.2, lambda t: __import__("hub").dive(t, 2.2, 10, 65, "tatts")),
        (1.8, lambda t: tatts_plate(t)),
        (4.8, lambda t: phone(auc(t * 4.1), "TATTERSALLS", "Battle it out for a star", t)),
        (2.4, lambda t: reveal_still(X.setdefault("sv", Image.open(CARDS3["silver"][0]).convert("RGB").crop(CARDS3["silver"][1])), t, "silver", "Lantern Hill", "KNOCKED DOWN TO YOU · SILVER")),
        # 4 — the map again, down to your stables
        (1.6, lambda t: __import__("hub").dive(t, 1.6, 70, 100, "stables", push=0.7, tilt="tatts")),
        (4.2, lambda t: phone(stables((20 + t * 30) / 30 if t < 1.0 else (160 + (t - 1.0) * 68) / 30), "YOUR STABLES", "Nurture them. Shape their path.", t)),
        (2.8, lambda t: string_rows3(t + 0.1)),
        # 5 — the map again, across to the Jockey Club: the programme and the big races
        (2.2, lambda t: __import__("hub").dive(t, 2.2, 110, 160, "jockey")),
        (2.2, lambda t: phone(deal(t * 1.6 + 0.3), "THE PROGRAMME", "Take on the biggest races", t)),
        (1.4, lambda t: place_label(zoom(fit_full(a_cel(t * 0.3)), 2.3 + 0.08 * t, 0.5, 0.22), t, "Royal Ascot")),
        (1.4, lambda t: place_label(zoom(fit_full(r_est(t)), 1.75 + 0.05 * t, 0.29, 0.53), t, "The Rowley Mile")),
        (1.4, lambda t: place_label(zoom(fit_full(j_est(t)), 1.3 + 0.04 * t, 0.4, 0.62), t, "The July Course")),
        # 6 — before taking on the best
        (2.2, lambda t: plate(aa(t * 1.2), "ROYAL ASCOT", "Before taking on the best…", t)),
        (1.6, lambda t: zoom(fit_full(a_est(t)), 1.6 + 0.05 * t, 0.5, 0.585)),
        (2.2, lambda t: racecard(t)),
        # 7 — the races, cut together
        (1.2, lambda t: zoom(off(t), 1.35 + 0.08 * t, 0.42, 0.47)),
        (1.0, lambda t: zoom(r_off(t + 0.3), 1.25, 0.45, 0.5)),
        (1.0, lambda t: zoom(j_off(t + 0.3), 1.4, 0.5, 0.47)),
        (1.2, lambda t: r_pack(t)),
        (1.4, lambda t: bend(t * 1.1)),
        (1.0, lambda t: zoom(r_head(t + 1.0), 1.35, 0.5, 0.5)),
        (1.1, lambda t: j_mid(t + 0.2)),
        (1.2, lambda t: r_drive(t + 0.3)),
        (1.4, lambda t: marker(run1(t), t)),
        # finishes: the July Course on the TV camera, the Rowley Mile head-on, then the Ascot photo
        (2.8, lambda t: winner_moment(zoom(j_fin(t + 0.55), 1.5 + 0.1 * t, 0.5, 0.45), t, 2.0, 10)),
        (2.0, lambda t: winner_moment(r_fin(t + 0.85), t, 1.55, 12)),
        (1.3, lambda t: winner_moment(r_cel(t), t + 0.3, 0.0, 13)),
        (1.2, lambda t: run2(t + 0.5)),
        (1.6, lambda t: zoom(fin(t + 0.3), 1.45 + 0.12 * t, 0.4, 0.53)),
        (0.7, lambda t: photo(t * 0.5)),
        (2.0, lambda t: photo_print(X.setdefault("pf", photo(10 / 30)), t)),
        (2.6, lambda t: winner_moment(a_cel(t * 0.58), t, 0.0, 14, "Winner")),
        # 8 — the title
        (3.6, lambda t: end_card3(t, 3.6)),
    ]

XFADE_INTO = {0: 0.35, 3: 0.3, 7: 0.3, 10: 0.3}     # scene k melts into scene k+1's first frame over its last s seconds
XFADE_FROM = {3: 0.25, 7: 0.25, 10: 0.25}           # scene k comes out of scene k-1's last frame over its first s seconds
def with_fades(S):
    out = []
    for k, (d, fn) in enumerate(S):
        def g(t, k=k, d=d, fn=fn):
            img = fit_full(fn(t))
            if k in XFADE_INTO and t > d - XFADE_INTO[k]:
                nxt = fit_full(S[k + 1][1](0)); img = Image.blend(img, nxt, ease((t - (d - XFADE_INTO[k])) / XFADE_INTO[k]))
            if k in XFADE_FROM and t < XFADE_FROM[k]:
                pd, pfn = S[k - 1]; prv = fit_full(pfn(pd - 1 / 30)); img = Image.blend(prv, img, ease(t / XFADE_FROM[k]))
            return img
        out.append((d, g))
    return out

def end_card3(t, total):
    k = t / total
    crop_w = int(BOARD.height * W / H * 1.05); x = int((BOARD.width - crop_w) * (0.3 + 0.25 * k))
    bg = BOARD.crop((x, 0, x + crop_w, BOARD.height)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.5))
    img = Image.blend(bg, Image.new("RGB", (W, H), COVER_DK), 0.72)
    a1 = ease_out(t / 0.6); a3 = ease_out((t - 0.7) / 0.6)
    fa = font("serif", 150)
    m = Image.new("L", img.size, 0); tracked(ImageDraw.Draw(m), (W // 2, 700), "Thoroughbred", fa, 255, 0.0, "c")
    grad = Image.new("RGB", (1, 300)); [grad.putpixel((0, y), tuple(int(GOLD_LT[i] + (GOLD[i] - GOLD_LT[i]) * y / 299) for i in range(3))) for y in range(300)]
    gl = Image.new("RGB", img.size, GOLD); gl.paste(grad.resize((W, 300)), (0, 710))
    img.paste(gl, (0, 0), m.point(lambda v: int(v * a1)))
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    tracked(d, (W // 2, 620), "BREED · BUY · RACE", font("sans6", 32), GOLD_LT + (int(255 * a1),), 0.3, "c")
    bx0, by0, bx1, by1 = 230, 1020, W - 230, 1130
    d.rounded_rectangle([bx0, by0, bx1, by1], 12, fill=GREEN + (int(255 * a3),))
    tracked(d, (W // 2, by0 + 30), "Play today", font("sans6", 48), ON_DARK + (int(255 * a3),), 0.04, "c")
    tracked(d, (W // 2, 1180), "Free · on your phone or computer · link in bio", font("read", 32), (200, 196, 186) + (int(255 * a3),), 0.0, "c")
    img.paste(lay, (0, 0), lay)
    return img

def short_cut():
    dawn = clip("u3_dawn", 2, 1.0)
    stud, auc = clip("u3_stud", 10), clip("u4_auction", 0)
    j_fin, j_cel, r_fin, a_cel = clip("v3_j_track_fin"), clip("v3_j_celeb"), clip("nm_r_fin"), clip("v3_a_celeb")
    run2, fin, photo = clip("run2", 10), clip("fin", 10), clip("photo")
    X = {}
    return [
        (2.4, lambda t: caption_line(dawn_frame(dawn, 1.0 + t * 2.4, 6.6), "Newmarket. Sunrise.", t - 0.5, y=1440)),
        (1.6, lambda t: reveal(stud(205 / 30 + 1.6 + t * 2.4), t, "gold", "Paper Kite", 120, "BREED · GOLD · 120")),
        (1.8, lambda t: phone(auc(10 + t * 2.6), "TATTERSALLS", "Battle it out", t)),
        (1.6, lambda t: winner_moment(zoom(j_fin(t + 1.2), 1.55 + 0.1 * t, 0.5, 0.45), t, 1.35, 21)),
        (1.4, lambda t: winner_moment(r_fin(t + 1.1), t, 1.25, 22)),
        (1.2, lambda t: zoom(fin(t + 0.6), 1.5 + 0.12 * t, 0.4, 0.53)),
        (0.65, lambda t: photo(t * 0.5 + 0.02)),
        (1.6, lambda t: photo_print(X.setdefault("pf", photo(10 / 30)), t)),
        (1.6, lambda t: winner_moment(a_cel(t * 0.9), t, 0.0, 23, "Winner")),
        (3.0, lambda t: end_card3(t + 0.2, 3.2)),
    ]

def render(cut, out, only=None, still=None):
    S = with_fades(main_cut()) if cut == "main" else short_cut()
    if still is not None:
        acc = 0
        for k, (d, fn) in enumerate(S):
            if still < acc + d: fn(still - acc).save(M + f"shots/still3_{cut}_{still}.jpg", quality=90); return
            acc += d
    os.makedirs(out, exist_ok=True)
    starts = []; acc = 0
    for d, fn in S: starts.append(round(acc, 3)); acc += d
    print("total", round(acc, 2), "s; starts", starts)
    for k, (d, fn) in enumerate(S):
        if only is not None and k not in only: continue
        sd = f"{out}/s{k:02d}"; shutil.rmtree(sd, ignore_errors=True); os.makedirs(sd)
        for i in range(int(round(d * FPS))):
            fit_full(fn(i / FPS)).save(f"{sd}/{i:04d}.jpg", quality=93)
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
    render(cut, M + f"out3/{cut}", only, still)
