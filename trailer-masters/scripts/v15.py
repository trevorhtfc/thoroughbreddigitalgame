# Cut 15 (from 14): one place lit at a time on the pan; Newmarket as the backstage, the great courses as the stage.
# Cut 14: the story told in text, one calm line per Newmarket place (after the owner's "Discover Newmarket" reference).
# The lit map sits behind everything; the game's own screens in a phone; story graphics between them.
# python3 v14.py [--only N,..] [--still t]
import sys, os, subprocess, shutil, glob
from trailer3 import *
import story, look, hub
from story import backdrop
from PIL import ImageEnhance

OUT = M + "out15/main"

# ---- the narration, on one timeline (absolute seconds): (in, out, text)
SUBS = [
    (3.9, 7.6, "Before the world wakes, Newmarket stirs."),
    (8.1, 11.7, "Welcome to the home of British racing."),
    (12.2, 18.4, "Every corner of the Heath has a story to tell."),
    (19.2, 27.3, "At the National Stud, the bloodlines of champions are made."),
    (27.8, 29.8, "The first horse in your stable."),
    (30.3, 36.6, "At Tattersalls, a single bid can change everything."),
    (37.0, 39.0, "A star, bought in the historic sale ring."),
    (39.5, 43.2, "Behind the gates of your yard, champions are raised."),
    (43.7, 46.6, "Three horses. Three races."),
    (47.1, 49.6, "In Newmarket, champions are prepared."),
    (50.0, 56.0, "On the great racecourses, they are crowned."),
]

_SHADE = {}
def shade(img, a, top=False):
    """A soft dark fall-off behind the text so it reads on bright shots."""
    k = "t" if top else "b"
    if k not in _SHADE:
        g = Image.new("L", (1, H))
        for y in range(H):
            u = (1 - y / 420) if top else (y - 1440) / 480
            g.putpixel((0, y), int(255 * 0.62 * max(0, min(1, u)) ** 1.2))
        _SHADE[k] = g.resize((W, H))
    img.paste(Image.new("RGB", img.size, (6, 12, 9)), (0, 0), _SHADE[k].point(lambda v: int(v * a)))
    return img

def subtitle(img, t):
    """The narration line: the game's body type (Nunito), cream, low in the frame, fading in and out."""
    for t0, t1, text in SUBS:
        a = min(ease_out((t - t0) / 0.6), 1 - ease((t - (t1 - 0.5)) / 0.5))
        if a <= 0: continue
        shade(img, a)
        d = ImageDraw.Draw(img); f = font("read", 50); lines = wrap(d, text, f, W - 180)
        y = 1700 - (len(lines) - 1) * 34
        for k, ln in enumerate(lines):
            look.lede(img, ln, y + k * 66, alpha=a, size=50)
    return img

def mapped_phone(ui, kicker, t, frame, cx, cy):
    """A game screen in a phone over the dimmed map, with the place's name above it."""
    bg = backdrop(t, frame, cx, cy)
    img = phone(ui, None, None, t, scale=0.6, y0=270, bg=bg)
    return look.kicker_line(img, kicker, 150, alpha=ease_out(t / 0.5))

def painting(src, kicker, t, frame, cx, cy, zoom_t=40):
    """The sale-ring painting, framed in gold over the map."""
    img = backdrop(t, frame, cx, cy)
    sz = 900; s = src.crop((int(zoom_t * t), int(zoom_t * t), src.width - int(zoom_t * t), src.height - int(zoom_t * t))).resize((sz, sz), Image.LANCZOS)
    x0, y0 = (W - sz) // 2, 330
    sh = shadow_layer(img.size, (x0, y0, x0 + sz, y0 + sz), 8, blur=30, opacity=170); img.paste(Image.new("RGB", img.size, (4, 8, 6)), (0, 0), sh)
    ImageDraw.Draw(img).rectangle([x0 - 14, y0 - 14, x0 + sz + 14, y0 + sz + 14], fill=(16, 30, 24), outline=GOLD, width=3)
    img.paste(s, (x0, y0))
    return look.kicker_line(img, kicker, 150, alpha=ease_out(t / 0.5))

def framed(src, kicker, t):
    """A storybook clip framed in gold over a dimmed, blurred copy of itself."""
    bg = ImageEnhance.Brightness(src.resize((W * 720 // 1280 * 1920 // W, 1920)).filter(ImageFilter.GaussianBlur(20))).enhance(0.35) if False else None
    big = src.resize((int(src.width * H / src.height), H), Image.LANCZOS); x = (big.width - W) // 2
    img = ImageEnhance.Brightness(big.crop((x, 0, x + W, H)).filter(ImageFilter.GaussianBlur(18))).enhance(0.38)
    pw = 980; ph = int(src.height * pw / src.width); x0 = (W - pw) // 2; y0 = 640
    sh = shadow_layer(img.size, (x0, y0, x0 + pw, y0 + ph), 8, blur=30, opacity=170); img.paste(Image.new("RGB", img.size, (4, 8, 6)), (0, 0), sh)
    ImageDraw.Draw(img).rectangle([x0 - 14, y0 - 14, x0 + pw + 14, y0 + ph + 14], fill=(16, 30, 24), outline=GOLD, width=3)
    img.paste(src.resize((pw, ph), Image.LANCZOS), (x0, y0))
    return look.kicker_line(img, kicker, 150, alpha=ease_out(t / 0.5))

_CF = {}
def course_shot(name, t, title):
    """A wide course photograph from the race view: landscape, full width, over a blurred dark copy of itself; the
    course's name in the game's serif on the sky; a quick flash of light on the cut in."""
    fs = _CF.setdefault(name, sorted(glob.glob(M + f"frames/course_{name}/*.jpg")))
    im = Image.open(fs[min(len(fs) - 1, int(t * 30 * len(fs) / 48))]).convert("RGB")
    z = 1.0 + 0.05 * t                                            # a slow push in
    w, h = im.width / z, im.height / z; x0, y0 = (im.width - w) / 2, (im.height - h) / 2
    pic = im.resize((W, int(W * 9 / 16)), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))
    big = im.resize((int(im.width * H / im.height), H), Image.LANCZOS); bx = (big.width - W) // 2
    img = ImageEnhance.Brightness(big.crop((bx, 0, bx + W, H)).filter(ImageFilter.GaussianBlur(26))).enhance(0.32)
    py = (H - pic.height) // 2 - 60
    img.paste(pic, (0, py))
    m = look.text_mask(img.size, (W // 2, py + 34), title, font("serif6", 84), 0.0)
    img.paste(Image.new("RGB", img.size, (28, 32, 30)), (0, 0), m.point(lambda v: int(v * ease_out(t / 0.35))))
    f = 1 - ease(t / 0.12)                                         # the flash
    if f > 0: img = Image.blend(img, Image.new("RGB", img.size, (255, 250, 238)), 0.55 * f)
    return img

def course(img, t, name):
    a = ease_out(t / 0.4)
    shade(img, a, top=True)
    look.kicker_line(img, name.upper(), 160 + int((1 - a) * 10), alpha=a, size=40)
    return img

def end_card(t, total):
    k = t / total
    crop_w = int(BOARD.height * W / H * 1.05); x = int((BOARD.width - crop_w) * (0.3 + 0.25 * k))
    bg = BOARD.crop((x, 0, x + crop_w, BOARD.height)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.5))
    img = Image.blend(bg, Image.new("RGB", (W, H), COVER_DK), 0.72)
    a1 = ease_out(t / 0.6); a3 = ease_out((t - 0.7) / 0.6)
    img = look.lockup(img, 760, None, alpha=a1, scale=1.15)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    bx0, by0, bx1, by1 = 260, 960, W - 260, 1066
    d.rounded_rectangle([bx0, by0, bx1, by1], 10, fill=GREEN + (int(255 * a3),))
    tracked(d, (W // 2, by0 + 28), "Play today", font("sans6", 46), ON_DARK + (int(255 * a3),), 0.04, "c")
    tracked(d, (W // 2, 1110), "Free · on your phone or computer · link in bio", font("read", 32), (200, 196, 186) + (int(255 * a3),), 0.0, "c")
    img.paste(lay, (0, 0), lay)
    return img

TATTS_SRC = Image.open("/tmp/site/img/tatts.webp").convert("RGB")

def cut():
    deal, stud, auc, stables = clip("u_deal", 0), clip("u3_stud", 10), clip("u4_auction", 0), clip("u4_stables", 0)
    aa = clip("src/ascot-arrive", 0, 24 / 30)
    a_est, r_est, j_est = clip("v3_a_est_terr"), clip("v3_r_est"), clip("v3_j_est")
    off, bend, run1, run2, fin, photo = clip("off"), clip("bend"), clip("run1b"), clip("run2"), clip("fin"), clip("photo")
    r_off, r_pack, r_drive, r_fin, r_head, r_cel = clip("nm_r_off"), clip("nm_r_pack"), clip("nm_r_drive"), clip("nm_r_fin"), clip("v3_r_headon"), clip("v3_r_celeb")
    j_off, j_mid, j_fin = clip("v3_j_off"), clip("v3_j_mid"), clip("v3_j_track_fin")
    a_cel = clip("v3_a_celeb")
    X = {}
    return [
        (18.8, lambda t: __import__("opening13").opening(t)),                                                     # 0
        (4.4, lambda t: mapped_phone(stud(t * 1.45), "THE NATIONAL STUD", t, 5, 0.58, 0.46)),                   # 1
        (4.4, lambda t: story.bloodlines(t)),                                                                    # 2
        (2.4, lambda t: story.stable(t, 1, 5, 0.58, 0.46)),                                                      # 3
        (2.0, lambda t: painting(TATTS_SRC, "TATTERSALLS", t, 70, 0.494, 0.638)),                               # 4
        (4.8, lambda t: mapped_phone(auc(t * 4.1), "TATTERSALLS", t, 75, 0.494, 0.638)),                         # 5
        (2.4, lambda t: story.stable(t, 2, 80, 0.494, 0.638)),                                                   # 6
        (4.2, lambda t: mapped_phone(stables((20 + t * 30) / 30 if t < 1.0 else (160 + (t - 1.0) * 68) / 30), "YOUR STABLES", t, 90, 0.494, 0.8)),  # 7
        (3.4, lambda t: story.stable(t, 3, 95, 0.494, 0.8)),                                                     # 8
        (3.0, lambda t: mapped_phone(deal(t * 1.3 + 0.3), "THE JOCKEY CLUB", t, 160, 0.494, 0.6)),             # 9
        (1.6, lambda t: course_shot("rowley", t, "The Rowley Mile")),                                           # 10
        (1.6, lambda t: course_shot("july", t, "The July Course")),                                             # 11
        (1.6, lambda t: course_shot("york", t, "York")),                                                        # 12
        (1.6, lambda t: course_shot("ascot", t, "Royal Ascot")),                                                # 13
        (3.6, lambda t: end_card(t, 3.6)),
    ]

XIN = {0: 0.4, 1: 0.3, 2: 0.3, 3: 0.3, 4: 0.3, 5: 0.3, 6: 0.3, 7: 0.3, 8: 0.3}   # scene k melts into k+1 over its last s

def scenes():
    S = cut(); starts = []; acc = 0
    for d, fn in S: starts.append(acc); acc += d
    out = []
    for k, (d, fn) in enumerate(S):
        def g(t, k=k, d=d, fn=fn):
            img = fit_full(fn(t))
            if k in XIN and t > d - XIN[k]:
                img = Image.blend(img, fit_full(S[k + 1][1](0)), ease((t - (d - XIN[k])) / XIN[k]))
            return subtitle(img, starts[k] + t)
        out.append((d, g))
    return out, starts

def render(only=None, still=None):
    S, starts = scenes()
    if still is not None:
        for k, (d, fn) in enumerate(S):
            if still < starts[k] + d: fn(still - starts[k]).save(M + f"shots/v14_{still}.jpg", quality=90); return
    os.makedirs(OUT, exist_ok=True)
    print("total", round(sum(d for d, f in S), 2), "starts", [round(s, 2) for s in starts], flush=True)
    for k, (d, fn) in enumerate(S):
        if only is not None and k not in only: continue
        sd = f"{OUT}/s{k:02d}"; shutil.rmtree(sd, ignore_errors=True); os.makedirs(sd)
        for i in range(int(round(d * FPS))): fn(i / FPS).save(f"{sd}/{i:04d}.jpg", quality=93)
        tmp = f"{OUT}/s{k:02d}.tmp.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{sd}/%04d.jpg", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30", tmp], check=True)
        os.replace(tmp, f"{OUT}/s{k:02d}.mp4"); shutil.rmtree(sd)
        print("scene", k, "done", flush=True)
    with open(f"{OUT}/list.txt", "w") as f:
        for k in range(len(S)): f.write(f"file 's{k:02d}.mp4'\n")

if __name__ == "__main__":
    only = [int(x) for x in sys.argv[sys.argv.index("--only") + 1].split(",")] if "--only" in sys.argv else None
    still = float(sys.argv[sys.argv.index("--still") + 1]) if "--still" in sys.argv else None
    render(only, still)
