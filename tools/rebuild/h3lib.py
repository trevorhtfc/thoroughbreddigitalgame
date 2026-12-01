import numpy as np
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
VIEWS = {"side": ((1, 0, 0), (0, 0, 1), (0, -1, 0)), "far": ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), "top": ((1, 0, 0), (0, 1, 0), (0, 0, 1)), "front": ((0, 1, 0), (0, 0, 1), (1, 0, 0)), "back": ((0, -1, 0), (0, 0, 1), (-1, 0, 0)),
         "q": ((0.8, 0.6, 0), (0, 0, 1), (0.6, -0.8, 0)), "rq": ((0.8, -0.6, 0), (0, 0, 1), (-0.6, -0.8, 0)), "under": ((1, 0, 0), (0, -1, 0), (0, 0, -1))}
def render(ax, co, tri, col, view="side", lim=None, light=(0.35, -0.6, 0.7), edge=False):
    """Flat-shaded picture of triangles. col: one colour (r,g,b) per triangle. The view's third vector points at the eye."""
    r, u, e = [np.array(v, float) / np.linalg.norm(v) for v in VIEWS[view]]
    T = co[tri]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    L = np.array(light, float); L = L[0] * r + L[2] * u - L[1] * e if False else (r * 0.35 + u * 0.7 + e * 0.6); L /= np.linalg.norm(L)
    sh = 0.35 + 0.65 * np.clip(n @ L, 0, 1); front = n @ e > -0.05
    d = (T @ e).mean(1); o = np.argsort(d); o = o[front[o]]
    P = np.stack([T[o] @ r, T[o] @ u], axis=2); C = np.clip(np.asarray(col, float)[o] * sh[o][:, None], 0, 1)
    ax.add_collection(PolyCollection(P, facecolors=C, edgecolors=(C * 0.8 if edge else "face"), linewidths=0.2 if edge else 0.3))
    if lim is None: lim = (P[..., 0].min() - 0.02, P[..., 0].max() + 0.02, P[..., 1].min() - 0.02, P[..., 1].max() + 0.02)
    ax.set_xlim(lim[0], lim[1]); ax.set_ylim(lim[2], lim[3]); ax.set_aspect("equal"); ax.axis("off")
def sheet(path, panels, cols=2, size=(8, 5), dpi=75, bg="#eef0ea"):
    """panels: list of (title, co, tri, col, view, lim)"""
    rows = (len(panels) + cols - 1) // cols; fig, axs = plt.subplots(rows, cols, figsize=(size[0] * cols, size[1] * rows), squeeze=False); fig.patch.set_facecolor(bg)
    for a in axs.ravel(): a.axis("off")
    for a, p in zip(axs.ravel(), panels):
        render(a, *p[1:4], view=p[4], lim=p[5] if len(p) > 5 else None, edge=p[6] if len(p) > 6 else False); a.set_title(p[0], fontsize=15)
    plt.tight_layout(); plt.savefig(path, dpi=dpi, facecolor=bg); plt.close(fig)
ZC = {"coat": (0.62, 0.40, 0.25), "points": (0.15, 0.13, 0.12), "tack": (0.45, 0.50, 0.75), "kit": (0.55, 0.85, 0.95), "body": (0.9, 0.25, 0.2), "left": (0.2, 0.7, 0.3), "right": (0.95, 0.8, 0.2), "cap": (0.2, 0.3, 0.9), "natural": (1.0, 0.75, 0.65), "collar": (0.6, 0.2, 0.6), "glove": (1.0, 0.5, 0.0)}
