"""The eight branches (sprays.py) put into one picture for the race view, their greens brought to a summer wood's, and the
colour run out under the cut edges so nothing pale shows round a leaf.   SPRAYS=<folder> python3 pack.py"""
import os, sys, numpy as np, cv2
from PIL import Image
S = os.environ["SPRAYS"]; REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../..")); OUT = os.path.join(REPO, "race-view/assets/trees"); C = 512
GREEN = {"oak": (78, 99, 47), "beech": (67, 96, 46), "maple": (74, 102, 44), "hedge": (66, 89, 44)}     # mean of the leaves, sRGB
def spread(rgb, a, n):      # the leaves' own colour carried outwards into the clear
    rgb = rgb.astype(np.float32); w = (a > 0.5).astype(np.float32); acc, ws = rgb * w[..., None], w.copy()
    out = rgb.copy(); have = w > 0
    for k in (3, 7, 15, 31, 63, 127):
        b, bw = cv2.GaussianBlur(acc, (0, 0), k / 2.5), cv2.GaussianBlur(ws, (0, 0), k / 2.5); m = ~have & (bw > 0.02); out[m] = (b / np.maximum(bw, 1e-5)[..., None])[m]; have |= m
    out[~have] = rgb[w > 0].mean(0); return out
col, nor = np.zeros((C * 2, C * 4, 4), np.uint8), np.zeros((C * 2, C * 4, 3), np.uint8)
for i, sp in enumerate(GREEN):
    for j, v in enumerate(("side", "end")):
        a = np.asarray(Image.open(f"{S}/{sp}_{v}_c.png")).astype(np.float32); n = np.asarray(Image.open(f"{S}/{sp}_{v}_n.png")).astype(np.float32); al = a[..., 3] / 255; rgb = a[..., :3]
        g = (rgb[..., 1] > rgb[..., 0] * 1.02) & (al > 0.6); m = rgb[g].mean(0); k = np.array(GREEN[sp], np.float32) / m; w = np.clip((rgb[..., 1] / np.maximum(rgb[..., 0], 1) - 0.9) / 0.15, 0, 1)[..., None]
        rgb = np.clip(rgb * (w * k + (1 - w) * 0.8), 0, 255); lum = rgb.mean(2, keepdims=True) / np.mean(GREEN[sp]); rgb = np.clip(rgb * np.clip(lum, 0.15, 2.2) ** 0.45, 0, 255)      # (deeper gaps, brighter tips)
        rgb = spread(rgb, al, 1); n = np.where(al[..., None] > 0.5, n[..., :3], np.array([128, 128, 255], np.float32))
        z = lambda x: cv2.resize(x, (C, C), interpolation=cv2.INTER_AREA); y, x = j * C, i * C
        col[y:y + C, x:x + C, :3] = z(rgb); al2 = z(al); al2[:2] = al2[-2:] = 0; al2[:, :2] = al2[:, -2:] = 0; col[y:y + C, x:x + C, 3] = np.clip(al2 * 255, 0, 255); nor[y:y + C, x:x + C] = np.clip(z(n), 0, 255)
Image.fromarray(col, "RGBA").save(OUT + "/sprays.webp", quality=82, method=6, exact=True, alpha_quality=90)
Image.fromarray(nor).resize((C * 2, C), Image.LANCZOS).save(OUT + "/sprays_n.webp", quality=80, method=6)
B = os.environ.get("BARK")
if B:
    b = cv2.imread(f"{B}/Bark001/1K-JPG/Bark001_1K-JPG_Color.jpg"); b = cv2.resize(b, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32); g = b.mean(2, keepdims=True); b = g + (b - g) * 0.7; b *= np.array([70, 82, 92], np.float32) / b.mean((0, 1)); cv2.imwrite(OUT + "/bark.webp", np.clip(b, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
for f in ("sprays.webp", "sprays_n.webp", "bark.webp"): print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, "KB")
