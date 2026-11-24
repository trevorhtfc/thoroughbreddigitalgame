# Example transition: the end of the race cards (the Jockey Club) to the National Stud. The cards slide away, the map
# comes back, a spark of light leaves the Jockey Club and travels the roads (the game's own route, board.js
# TRAILS["jockey>stud"]) with the camera following, laps the stud's outline, unfolds into its name, folds back into the
# light, and the light drops to begin the bloodline tree.  python3 trans_jc_stud.py
import json, math, os, subprocess, shutil
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, mock_draw as MD, mock_stud as MS
M = "/home/claude/mkt/"
J = json.load(open(M + "trails.json"))
ROUTE = J["trails"]["jockey>stud"]; STUD = J["sites"]["stud"] + [J["sites"]["stud"][0]]
K = 1920 / 1086                                     # board px -> screen px (the board fills the phone's height)
BOARD = Image.open("/tmp/site/assets/newmarket/newmarket-board.webp").convert("RGB").resize((int(1448 * K), 1920), Image.LANCZOS)
VIEW = W / K                                        # board px across the screen
FPS = 30; TOTAL = 7.6

def resample(pts, n):
    L = [0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    out = []
    for i in range(n):
        d = L[-1] * i / (n - 1); k = max(j for j in range(len(L)) if L[j] <= d) if d < L[-1] else len(L) - 2
        k = min(k, len(pts) - 2); u = (d - L[k]) / max(1e-6, L[k + 1] - L[k])
        out.append((pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u))
    return out
R = resample(ROUTE, 240); S_LOOP = resample(STUD, 160)

def cam_for(bx):
    return max(0, min(1448 - VIEW, bx - VIEW / 2))

def board_view(S, dim=0.62, blur=0):
    x = int(S * K); im = BOARD.crop((x, 0, x + W, H))
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur))
    return ImageEnhance.Brightness(im).enhance(dim)

def comet(img, pts, S, tail=38, w=5):
    """A bright head with a tapering, fading tail, along the last `tail` points (board px)."""
    if not pts: return img
    sp = [((x - S) * K, y * K) for x, y in pts[-tail:]]
    glow = Image.new("RGB", img.size, (0, 0, 0)); g = ImageDraw.Draw(glow); core = ImageDraw.Draw(img)
    n = len(sp)
    for i in range(1, n):
        f = i / n
        g.line([sp[i - 1], sp[i]], fill=tuple(int(c * f) for c in (255, 190, 100)), width=int(4 + 22 * f))
    img = ImageChops.add(img, glow.filter(ImageFilter.GaussianBlur(12)))
    core = ImageDraw.Draw(img)
    for i in range(1, n):
        f = i / n; c = tuple(int(v * f + 30 * (1 - f)) for v in (255, 246, 226))
        core.line([sp[i - 1], sp[i]], fill=c, width=max(1, int(w * f)))
    hx, hy = sp[-1]; hl = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(hl).ellipse([hx - 30, hy - 30, hx + 30, hy + 30], fill=(255, 226, 160))
    img = ImageChops.add(img, hl.filter(ImageFilter.GaussianBlur(16)))
    ImageDraw.Draw(img).ellipse([hx - 7, hy - 7, hx + 7, hy + 7], fill=(255, 252, 242))
    return img

def outline_glow(img, S, a):
    if a <= 0: return img
    sp = [((x - S) * K, y * K) for x, y in STUD]
    lay = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(lay); d.line(sp, fill=(255, 190, 100), width=14, joint="curve")
    img = ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * a)))
    ImageDraw.Draw(img).line(sp, fill=tuple(int(v * a) for v in (255, 236, 200)), width=3, joint="curve")
    return img

NAME = "THE NATIONAL STUD"
def light_name(img, cx, cy, u_in, u_out):
    """Letters written in light from left to right (u_in), then gathered back from the right (u_out)."""
    m = look.text_mask(img.size, (cx, cy), NAME, font("sans6", 74), 0.16); bb = m.getbbox()
    left, right = bb[0], bb[2]
    a = left; b = left + (right - left) * u_in
    if u_out > 0: b = right - (right - left) * u_out
    if b <= a + 1: return img, None
    m2 = m.copy(); d = ImageDraw.Draw(m2); d.rectangle([0, 0, a - 1, H], fill=0); d.rectangle([b, 0, W, H], fill=0)
    glow = m2.filter(ImageFilter.GaussianBlur(12))
    img = ImageChops.add(img, Image.merge("RGB", [glow.point(lambda v: int(v * k)) for k in (1.0, 0.72, 0.32)]))
    img.paste(Image.new("RGB", img.size, (255, 248, 232)), (0, 0), m2)
    return img, (b, cy + 40)

def head(img, x, y):
    hl = Image.new("RGB", img.size, (0, 0, 0)); ImageDraw.Draw(hl).ellipse([x - 30, y - 30, x + 30, y + 30], fill=(255, 226, 160))
    img = ImageChops.add(img, hl.filter(ImageFilter.GaussianBlur(16)))
    ImageDraw.Draw(img).ellipse([x - 7, y - 7, x + 7, y + 7], fill=(255, 252, 242)); return img

def sub(img, text, a):
    if a <= 0: return img
    d = ImageDraw.Draw(img); lines = wrap(d, text, font("read", 50), W - 180)
    for k, ln in enumerate(lines): look.lede(img, ln, 1700 - (len(lines) - 1) * 34 + k * 66, alpha=a, size=50)
    return img

CARDS_BG = MD.course_bg("ascot")
def frame(t):
    S_jc = cam_for(662); S_stud = cam_for(1192)
    # ---- 0–1.6 s: the last race card over Royal Ascot, the cards sliding away left as the map comes back
    if t < 1.8:
        u = ease((t - 0.4) / 1.2)
        cards = MD.header(CARDS_BG.copy(), 1 - u)
        cards = MD.carousel(cards, 3, offset=u * 1.6)
        mp = board_view(S_jc, dim=0.62)
        img = Image.blend(cards, mp, ease((t - 0.8) / 1.0))
        if t > 1.4: img = comet(img, R[:2], S_jc)
    # ---- 1.8–4.0 s: the spark travels the roads; the camera follows it
    elif t < 4.0:
        u = ease((t - 1.8) / 2.2); n = max(2, int(u * (len(R) - 1)) + 1)
        bx = R[n - 1][0]; S = S_jc + (cam_for(bx) - S_jc) * min(1, u * 1.15)
        img = board_view(S, dim=0.6, blur=0)
        img = comet(img, R[:n], S)
    # ---- 4.0–5.0 s: it laps the stud's outline, the outline glowing behind it
    elif t < 5.0:
        u = (t - 4.0) / 1.0; n = max(2, int(u * (len(S_LOOP) - 1)) + 1)
        img = board_view(S_stud, dim=0.58)
        img = outline_glow(img, S_stud, 0.6 * u)
        img = comet(img, S_LOOP[:n], S_stud, tail=50)
    # ---- 5.0–6.2 s: the light writes the name, holds, gathers back into the spark
    elif t < 6.4:
        img = board_view(S_stud, dim=0.5)
        img = outline_glow(img, S_stud, 0.6 * (1 - ease((t - 5.6) / 0.8)))
        img, hp = light_name(img, W // 2, 820, ease((t - 5.0) / 0.55), ease((t - 5.85) / 0.45))
        if hp and t < 5.55: img = head(img, *hp)
        if hp and t > 5.85: img = head(img, *hp)
        if not hp: img = head(img, W // 2 - 420, 860)
    # ---- 6.4–7.6 s: the light drops to the top and draws the bloodline tree as the map dims to the stud
    else:
        u = ease((t - 6.4) / 0.6)
        img = Image.blend(board_view(S_stud, dim=0.5), MS.bg(), u)
        look.kicker_line(img, "THE NATIONAL STUD", 150, alpha=u)
        tree = MS.tree(img.copy(), 2)
        reveal = Image.new("L", img.size, 0); ImageDraw.Draw(reveal).rectangle([0, 0, W, int(200 + 400 * ease((t - 6.6) / 0.9))], fill=255)
        img.paste(tree, (0, 0), reveal.filter(ImageFilter.GaussianBlur(30)))
        if t < 7.4: img = head(img, int(70 + 940 * ease((t - 6.5) / 0.9)), 300)
    img = sub(img, "Now it's time to write your chapter.", min(ease((t - 0.5) / 0.6), 1 - ease((t - 4.4) / 0.6)))
    img = sub(img, "Every champion is shaped by generations…", ease((t - 6.7) / 0.6))
    return img

if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == "stills":
        ts = [1.0, 2.6, 3.6, 4.6, 5.4, 6.1, 7.4]; sheet = Image.new("RGB", (len(ts) * 300, 534))
        for i, t in enumerate(ts): sheet.paste(frame(t).resize((300, 534)), (i * 300, 0))
        sheet.save(M + "shots/trans_stills.jpg", quality=88); sys.exit()
    out = M + "out_trans/jc_stud"; shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    for i in range(int(TOTAL * FPS)): frame(i / FPS).save(f"{out}/{i:04d}.jpg", quality=92)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", f"{out}/%04d.jpg", "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", M + "web/trans_jc_stud.tmp.mp4"], check=True)
    os.replace(M + "web/trans_jc_stud.tmp.mp4", M + "web/trans_jc_stud.mp4"); print("done")
