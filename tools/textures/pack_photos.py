"""The photographed surfaces and skies of the race view's test look (26 Dec 2026, from the owner's list: PBR textures, HDRI sky, wet ground).
All CC0 (public domain): ambientCG (Grass005, PaintedWood009C, WoodSiding009, PaintedPlaster017, Fabric028, Ground050) and Poly Haven
(kloofendal_48d_partly_cloudy_puresky, kloofendal_overcast_puresky, both by Greg Zaal). Taken from the mirror github.com/zuujis-cc0.

    python3 tools/textures/pack_photos.py <folder of the originals> race-view/assets/photo

Each surface becomes one picture: red how light it is against its own average (0.5 = average), green and blue which way it faces.
The turf keeps its colour too (as a share of its average). Skies: the upper half only, in the brightness the race view's finish expects."""
import sys, glob, os
import cv2, numpy as np
from PIL import Image
S, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True)
def find(n): return cv2.imread(sorted(glob.glob(S + "/**/" + n, recursive=True))[0], -1)
lin = lambda a: (a.astype(np.float32) / 255) ** 2.2
def save(a, n, q):
    os.makedirs(O + "/small", exist_ok=True); h, w = a.shape[:2]; b = cv2.resize(a.astype(np.float32), (w // 2, h // 2), interpolation=cv2.INTER_AREA)      # (half the size, for the lighter version)
    Image.fromarray(np.clip(b * 255 + 0.5, 0, 255).astype(np.uint8)).save(f"{O}/small/{n}.webp", quality=q, method=6)
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(f"{O}/{n}.webp", quality=q, method=6); print(n, a.shape, os.path.getsize(f"{O}/{n}.webp") // 1024, "KB")
def flat(L, s):      # the slow drift of light and dark across the photograph taken out, so its repeats don't show from far off
    p = L.shape[0]; T = np.tile(L, (3, 3)); b = cv2.resize(cv2.GaussianBlur(cv2.resize(T, (p * 3 // 4, p * 3 // 4)), (0, 0), s / 4), (p * 3, p * 3)); return L / np.maximum(b[p:2 * p, p:2 * p], 1e-4)
def pack(n, out, size, drift=0, q=88):
    c, nn = lin(find(f"{n}_1K-JPG_Color.jpg"))[..., ::-1], find(f"{n}_1K-JPG_NormalGL.jpg")[..., ::-1] / 255.0
    if c.shape[0] * 2 == c.shape[1]: c, nn = np.tile(c, (2, 1, 1)), np.tile(nn, (2, 1, 1))      # (a photograph twice as wide as it is high)
    L = c @ np.array([0.3, 0.59, 0.11], np.float32); L = flat(L, drift) if drift else L / L.mean()
    save(cv2.resize(np.dstack([np.sqrt(np.clip(L, 0, 4)) / 2, nn[..., 0], nn[..., 1]]).astype(np.float32), (size, size), interpolation=cv2.INTER_AREA), out, q); return c, L
c, L = pack("Grass005", "turf_n", 1024, 90)
b = c.mean((0, 1)); save(np.sqrt(np.clip(c / b * (L / np.maximum(c @ np.array([0.3, 0.59, 0.11], np.float32) / (c @ np.array([0.3, 0.59, 0.11], np.float32)).mean(), 1e-3))[..., None], 0, 4)) / 2, "turf_c", 86)
pack("PaintedWood009C", "wood", 1024, 120); pack("WoodSiding009", "siding", 1024); pack("PaintedPlaster017", "plaster", 1024, 120); pack("Fabric028", "cloth", 512, 60); pack("Ground050", "mud", 1024)
def sky(n, out, w, gain, cool, q=88):
    a = find(n)[..., ::-1].astype(np.float32); h = a.shape[0] // 2; a = a[:h]; L = a @ np.array([0.3, 0.59, 0.11], np.float32)
    if cool: blue = np.clip((a[..., 2] / np.maximum(a[..., 0], 1e-4) - 1.15) / 1.2, 0, 1)[..., None]; a = a * (1 + blue * (np.array([-0.12, 0.13, 0.02], np.float32)))      # (the photograph's blue leans to violet; ours is a clear sky blue)
    a = a * gain; a = a * np.minimum(1, 9 / np.maximum(a.max(2, keepdims=True), 1e-3)); y = 1.055 * a / (1 + a); print(out, "median", np.median(y, (0, 1)), "bright", np.percentile(y, 97, (0, 1)))
    y = cv2.resize(np.clip(y, 0, 1) ** (1 / 2.2), (w, w // 4), interpolation=cv2.INTER_AREA); y += (np.random.default_rng(1).random(y.shape[:2])[..., None] - 0.5) * 2.4 / 255      # (a grain too fine to see, or a smooth sky goes into bands)
    save(y, out, q)
sky("kloofendal_48d_partly_cloudy_puresky_4k.hdr", "sky_fair", 4096, 2.0, True, 93); sky("kloofendal_overcast_puresky_2k.hdr", "sky_wet", 2048, 0.75, False, 97)
