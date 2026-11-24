# The Newmarket map as the trailer's hub: between the gameplay sections we come back to the lit map, glide to the next
# place and dive into it, the way you tap a place in the game.
import glob
from PIL import Image
from trailer3 import *

HUB = sorted(glob.glob(M + "frames/u11_hub/*.jpg"))      # 1440x2560; holds on the stud, Tattersalls/stables, Jockey Club
SW, SH = 1440, 2560
# where each place sits on screen (as a fraction of the frame) when the board is held on it
AT = {"stud": (0.58, 0.46), "tatts": (0.494, 0.638), "stables": (0.494, 0.80), "jockey": (0.494, 0.60)}

def hub_frame(i, z=1.0, cx=0.5, cy=0.5):
    im = Image.open(HUB[max(0, min(len(HUB) - 1, int(i)))]).convert("RGB")
    w, h = SW / z, SH / z
    x0 = max(0, min(SW - w, SW * cx - w / 2)); y0 = max(0, min(SH - h, SH * cy - h / 2))
    return im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))

def dive(t, dur, f0, f1, place, push=0.75, z_max=2.4, frm=None, tilt=None):
    """Glide across the lit map (hub frames f0 -> f1), then push in on a place. `tilt` eases the framing from another
    place's height first (used to go from Tattersalls down to the stables)."""
    glide = dur - push
    if t < glide:
        i = f0 + (f1 - f0) * t / glide
        if tilt:
            u = ease(t / glide); a, b = AT[tilt], AT[place]
            return hub_frame(i, 1.0 + 0.25 * u, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
        return hub_frame(i)
    u = ease((t - glide) / push)
    cx, cy = AT[place]
    z0 = 1.25 if tilt else 1.0
    z = z0 + (z_max - z0) * u * u
    # the framing drifts from the middle onto the place as we go in
    sx = 0.5 + (cx - 0.5) * min(1, u * 1.6) if not tilt else cx
    sy = 0.5 + (cy - 0.5) * min(1, u * 1.6) if not tilt else cy
    return hub_frame(f1, z, sx, sy)
