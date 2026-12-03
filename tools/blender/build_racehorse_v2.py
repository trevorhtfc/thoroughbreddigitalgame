"""Build the second-generation racehorse (v2) beside the first, without touching it.

Run headless from the repo root (Blender as a Python module, bpy 5.2):

    python -c "exec(open('tools/blender/build_racehorse_v2.py').read())"

Reads (never writes):
    assets/models/master/racehorse_master.blend    the v1 master: mesh, rig, gallop, walk
    assets/models/tint_masks/build-mask.png        the v1 colour masks (coat, points, silks)

Writes:
    assets/models/master/racehorse_v2.blend        the v2 master
    assets/models/racehorse_v2.glb                 the v2 model, three detail levels, all clips
    assets/models/racehorse_v2_rig.json            what the clips are and how to blend them

What changes from v1 (see the handover, "Horse and jockey v2"):
 1. Clean colour zones. Every face is given one zone: coat, points (mane, tail, lower legs), tack,
    the jockey's skin, his kit (breeches, boots, gloves, goggles), and the silks (body, sleeves,
    cap). Coat, points and skin are carried as vertex colours (R, G, B) on the main material instead
    of a texture mask, so a colour stops exactly where its zone stops: no coat on the jockey's chin,
    no cap colour down his neck, no sleeve colour on his gloves, no jacket flecks on his breeches,
    no grey speckles in the mane.
 2. A new silks layout with room between the zones (body, two sleeves, cap as a disc), painted by
    tools/silks/make_silks_v2.py, so colours can't bleed from one zone into the next.
 3. A new, smooth cap with a proper peak, replacing the blocky one.
 4. The jockey's jacket and breeches smoothed (the crumpled facets ironed out).
 5. A jockey rig: hips, back, neck, head, arms, hands and a whip, with riding clips (quiet, push,
    drive, whip) and small "variety" poses, so each jockey can sit a little differently.
 6. A better gallop: tail swing, a stronger head and neck nod, more weight through the back, and
    variety poses for head carriage.
 7. Three detail levels: close (smoothed, more triangles), race, and far (light).
"""
import bpy, bmesh, sys, os, math, json, struct, io
import numpy as np
from mathutils import Vector, Quaternion, Matrix
from mathutils.bvhtree import BVHTree
from PIL import Image

ROOT = os.path.abspath(os.environ.get("REPO", "."))
SRC = os.path.join(ROOT, "assets/models/master/racehorse_master.blend")
ORIG = os.path.join(ROOT, "assets/models/source/racehorse_3d_model_Clone1.glb")      # the untouched Tripo model
NEUTRAL = os.path.join(ROOT, "race-view/assets/model/racehorse-3d-model-clone1-basecolor.jpg")   # v1's grey texture
OUT_TEX = os.path.join(ROOT, "assets/models/racehorse_v2_basecolor.jpg")
OUT_SHADE = os.path.join(ROOT, "assets/models/racehorse_v2_silks_shading.png")
MASK = os.path.join(ROOT, "assets/models/tint_masks/build-mask.png")
OUT_BLEND = os.path.join(ROOT, os.environ.get("OUT_BLEND", "assets/models/master/racehorse_v2.blend"))
OUT_GLB = os.path.join(ROOT, os.environ.get("OUT_GLB", "assets/models/racehorse_v2.glb"))
OUT_RIG = os.path.join(ROOT, "assets/models/racehorse_v2_rig.json")
STOP = os.environ.get("STOP", "")          # stop after a stage, for checking: zones, rig, anim
N, CYCLE = 48, 0.48                        # one stride: 48 frames at 100 fps

# Silks atlas (u right, v down from the top of the image; the glTF uv has v down too).
# Each zone has its own island with a gutter round it; make_silks_v2.py paints the same layout.
ATLAS = {
    "body":  (0.0, 0.0, 1.0, 0.47),          # x0, y0, w, h: u wraps right round the torso
    "left":  (0.04, 0.53, 0.26, 0.43),       # left sleeve: u round the arm, v shoulder -> cuff
    "right": (0.37, 0.53, 0.26, 0.43),
    "cap":   (0.82, 0.745, 0.155, 0.0),      # disc: centre x, centre y, radius (in u)
}

bpy.ops.wm.open_mainfile(filepath=SRC)
bpy.context.preferences.filepaths.save_version = 0      # no .blend1 backups
scene = bpy.context.scene
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
src_obj = [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("tripo")][0]
for o in list(bpy.data.objects):
    if o.name == "Icosphere":
        bpy.data.objects.remove(o)

# Work on a copy, in the rest pose.
arm.animation_data.action = None
for pb in arm.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
obj = src_obj.copy(); obj.data = src_obj.data.copy(); obj.name = "racehorse_v2"
scene.collection.objects.link(obj)
bpy.data.objects.remove(src_obj)
me = obj.data
me.name = "racehorse_v2"
SILK = [i for i, m in enumerate(me.materials) if m.name == "silks"][0]

# ------------------------------------------------------------------ 1. weld and read the v1 zones
mask = np.asarray(Image.open(MASK).convert("RGB")).astype(float) / 255.0
MH = mask.shape[0]
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)       # the mesh came in many small patches
bm.to_mesh(me); bm.free()
if me.has_custom_normals:
    me.normals_split_custom_set([(0, 0, 0)] * len(me.loops))
for p in me.polygons:
    p.use_smooth = True
print("welded:", len(me.vertices), "verts,", len(me.polygons), "faces")


def face_data():
    uv = me.uv_layers["UVMap"].data
    C = np.array([p.center[:] for p in me.polygons])
    MI = np.array([p.material_index for p in me.polygons])
    return uv, C, MI


def mask_votes(p, uv):
    """Sample the v1 mask inside a face (away from its edges, where the gutters are)."""
    us = [uv[l].uv[:] for l in p.loop_indices]
    c = np.mean(us, axis=0)
    pts = [c] + [c + (np.array(a) - c) * 0.5 for a in us]
    r = g = b = 0
    for u, v in pts:
        m = mask[int((1 - v) % 1 * MH) % MH, int(u % 1 * MH) % MH]
        r += m[0] > 0.5; g += m[1] > 0.5 and m[0] <= 0.5; b += m[2] > 0.5 and m[0] <= 0.5 and m[1] <= 0.5
    return r, g, b, len(pts)


def adjacency():
    adj = [[] for _ in me.polygons]
    ef = {}
    for p in me.polygons:
        for ek in p.edge_keys:
            ef.setdefault(ek, []).append(p.index)
    for fs in ef.values():
        for a in fs:
            adj[a] += [b for b in fs if b != a]
    return adj


# ------------------------------------------------------------------ 2. jockey cuts: clean seams
def nrm(v):
    v = np.array(v, float); return v / np.linalg.norm(v)

HEAD = np.array((0.198, 0.0, 0.565))
RIM = ((0.20, 0.0, 0.551), nrm((-0.10, 0.0, 1.0)))           # cap rim, a little lower at the back
def wrist(s):                                                 # cuff seam, square to the forearm
    e, w = np.array((0.128, 0.074 * s, 0.488)), np.array((0.168, 0.050 * s, 0.450))
    return (tuple(w - (w - e) * 0.08), nrm(w - e))
CUTS = [RIM, wrist(1), wrist(-1)]
bm = bmesh.new(); bm.from_mesh(me)
for co_, no_ in CUTS:
    faces = [f for f in bm.faces if np.linalg.norm(np.array(f.calc_center_median()[:]) - np.array(co_)) < 0.09]
    geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co_, plane_no=no_, dist=1e-6)
bm.to_mesh(me); bm.free()

# Every face's place on the original texture, found on the untouched Tripo model (same shape, same place).
blob = open(ORIG, "rb").read()
jl = struct.unpack("<I", blob[12:16])[0]; gj = json.loads(blob[20:20 + jl]); bin0 = 28 + jl
def glb_image(name_part):
    for im in gj["images"]:
        if name_part in (im.get("name") or "") or name_part in (im.get("uri") or ""):
            bv = gj["bufferViews"][im["bufferView"]]
            return Image.open(io.BytesIO(blob[bin0 + bv.get("byteOffset", 0): bin0 + bv.get("byteOffset", 0) + bv["byteLength"]])).convert("RGB")
ORIG_TEX = glb_image("basecolor")
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=ORIG)
imported = [o for o in bpy.data.objects if o not in before]
src = [o for o in imported if o.type == "MESH" and o.name.startswith("tripo")][0]
bpy.context.view_layer.update()
sm = src.data; mw = src.matrix_world
s_co = [mw @ v.co for v in sm.vertices]
s_uv = sm.uv_layers.active.data
s_tri = [tuple(p.vertices) for p in sm.polygons]
s_luv = [[tuple(s_uv[l].uv) for l in p.loop_indices] for p in sm.polygons]
s_tree = BVHTree.FromPolygons(s_co, s_tri)
def bary(P, A, B, Cc):
    v0, v1, v2 = B - A, Cc - A, P - A
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01 or 1e-12
    b1 = (d11 * d20 - d01 * d21) / den; b2 = (d00 * d21 - d01 * d20) / den
    return 1 - b1 - b2, b1, b2
ORIG_UV = {}                                    # loop index -> uv on the original texture
for p in me.polygons:
    hit = s_tree.find_nearest(Vector(p.center))
    if hit[2] is None: continue
    fi = hit[2]; A, B, Cc = (s_co[k] for k in s_tri[fi][:3]); ua, ub, uc = (Vector(t) for t in s_luv[fi][:3])
    for l in p.loop_indices:
        w0, w1, w2 = bary(me.vertices[me.loops[l].vertex_index].co, A, B, Cc)
        ORIG_UV[l] = tuple(ua * w0 + ub * w1 + uc * w2)
for o in imported:
    bpy.data.objects.remove(o, do_unlink=True)


uv, C, MI = face_data()
nF = len(me.polygons)
side = lambda P, plane: (P - np.array(plane[0])) @ plane[1]
adj = adjacency()

# v1 silks zones from where each silk face sits in the v1 layout
v1zone = np.full(nF, "", dtype=object)
for p in me.polygons:
    if p.material_index != SILK:
        continue
    r = 1 - np.mean([uv[l].uv[1] for l in p.loop_indices])
    v1zone[p.index] = "body" if r < 0.51 else "left" if r < 0.71 else "right" if r < 0.91 else "cap"

vg = {g.name: g.index for g in obj.vertex_groups}
# The jockey: the same selection pin_jockey.py used to bind him to the horse's back (silks, head, body)
co = np.array([v.co[:] for v in me.vertices])
vx, vy, vz = co.T
horse_v = np.zeros(len(me.vertices), bool); silk_v = np.zeros(len(me.vertices), bool)
for p in me.polygons:
    if p.material_index == SILK:
        silk_v[list(p.vertices)] = True; continue
    u_, v_ = np.mean([uv[l].uv[:] for l in p.loop_indices], axis=0)
    m = mask[int((1 - v_) % 1 * MH) % MH, int(u_ % 1 * MH) % MH]
    if m[0] > 0.5 or m[1] > 0.5:
        horse_v[list(p.vertices)] = True
mane_v = ~silk_v & (np.abs(vy) < 0.025) & (((vx > 0.16) & (vz < 0.48)) | ((vx > 0.185) & (np.abs(vz - (0.49 + (vx - 0.2) * 0.55)) < 0.022)))
crest_v = (np.abs(vy) < 0.04) & (vz < 0.49 + (vx - 0.2) * 0.55 + 0.03)
head_v = (np.linalg.norm(co - np.array([0.205, 0.0, 0.555]), axis=1) < 0.075) & (vz > 0.5) & ~crest_v & ~mane_v
body_v = ~horse_v & ~mane_v & (vz > 0.455) & (vx > -0.02) & (vx < 0.25) & (np.abs(vy) < 0.11)
# his body stops at his chest; further forward only his hands (on the reins) are his, not the horse's neck
_hands = np.array([[0.192, 0.045, 0.438], [0.168, 0.050, 0.450], [0.192, -0.045, 0.438], [0.168, -0.050, 0.450]])
_near_hand = np.min(np.linalg.norm(co[:, None, :] - _hands[None], axis=2), axis=1) < 0.035
body_v &= (vx < 0.19) | _near_hand
v_jockey = silk_v | head_v | body_v
v_head = head_v
x, y, z = C.T
lum = None
base = bpy.data.images["racehorse_3d_model_Clone1_basecolor"]
_px = np.array(base.pixels[:]).reshape(base.size[1], base.size[0], 4)[:, :, :3]
BH = _px.shape[0]
def tex_lum(p):
    u, v = np.mean([uv[l].uv[:] for l in p.loop_indices], axis=0)
    c = _px[int(v % 1 * BH) % BH, int(u % 1 * BH) % BH]      # Blender images are stored bottom row first
    return float(c @ np.array([0.2126, 0.7152, 0.0722]))

zone = np.full(nF, "", dtype=object)
face_head = np.zeros(nF, bool)
for p in me.polygons:
    i = p.index
    vs = list(p.vertices)
    if p.material_index == SILK:
        zone[i] = v1zone[i]
    elif v_jockey[vs].mean() > 0.5:
        zone[i] = "jockey"
        face_head[i] = v_head[vs].mean() > 0.5
    else:
        zone[i] = "horse"

# The helmet and face stay exactly as the original model has them (owner, 4 Nov, with his reference picture).
# The helmet: the old cap zone above the rim, plus his own head faces above the rim at the front (the peak's
# underside); recoloured by the cap's silks. Below the rim at the back is the jacket's collar.
old_cap = zone == "cap"
above_rim = side(C, RIM) > 0
near_head = np.linalg.norm(C - HEAD, axis=1) < 0.075
zone[old_cap & ~above_rim] = "collar"
zone[(zone == "jockey") & above_rim & face_head] = "cap"
# Gloves: sleeve beyond the cuff seam, and any silk on his hands
for s, nm in ((1, "left"), (-1, "right")):
    beyond = side(C, wrist(s)) > 0
    zone[(zone == nm) & beyond] = "glove"
    zone[(zone == "body") & beyond & (y * s > 0.0) & (x > 0.16) & (z < 0.47)] = "glove"

# Tidy: each silk zone keeps only its biggest connected piece; stray flecks take their neighbours' zone
def components(sel):
    seen = np.zeros(nF, bool); comps = []
    for i in np.where(sel)[0]:
        if seen[i]: continue
        st = [i]; seen[i] = True; c = []
        while st:
            a = st.pop(); c.append(a)
            for b in adj[a]:
                if sel[b] and not seen[b]: seen[b] = True; st.append(b)
        comps.append(c)
    return sorted(comps, key=len, reverse=True)

for nm in ("body", "left", "right"):
    comps = components(zone == nm)
    print(nm, "pieces", [len(c) for c in comps[:6]])
    for c in comps[1:]:
        for i in c:
            zone[i] = "jockey"                      # back to his kit: breeches, gloves or collar
# His own (non-silk) faces: skin on the face and neck, kit for the rest
for p in me.polygons:
    i = p.index
    if zone[i] != "jockey":
        continue
    if face_head[i]:
        zone[i] = "natural"                         # face, goggles, chin strap: the original painting
    else:
        zone[i] = "kit"

# Round his head, the original painting decides: the helmet is the painted helmet (blue, with its black band
# and peak edge), reached from the crown; jacket colours touching his jacket are the collar; skin and the
# dark of the goggles, strap and hair stay painted. (Faces, not pixels: the dark band is shared, so where a
# face is half helmet and half hair it still looks right, as the helmet's shading map keeps the dark.)
import colorsys
from collections import deque, Counter
OT = np.asarray(ORIG_TEX, np.float32) / 255.0; OH = OT.shape[0]
def orig_at(u, v):
    return OT[int((1 - v % 1) * OH) % OH, int(u % 1 * OH) % OH]
def orig_rgb(p):
    ls = [l for l in p.loop_indices if l in ORIG_UV]
    if not ls: return None
    uvs = np.array([ORIG_UV[l] for l in ls]); c = uvs.mean(0)
    return np.median([orig_at(*c)] + [orig_at(*(0.6 * q + 0.4 * c)) for q in uvs], axis=0)
def paint_class(rgb):
    h, s, v = colorsys.rgb_to_hsv(*rgb); h *= 360
    if v < 0.2 or (v < 0.3 and s < 0.35): return "dark"
    if 185 <= h <= 250 and s > 0.3: return "blue"
    if 20 <= h <= 50 and s > 0.6 and v > 0.5: return "orange"
    if ((h < 20 or h > 340) and s > 0.7) or 260 <= h <= 340: return "pinkred"
    return "skin"
hreg = (np.linalg.norm(C - HEAD, axis=1) < 0.09) & np.isin(zone, ["cap", "natural", "collar", "kit"])
pcls = {}
for i in np.where(hreg)[0]:
    rgb = orig_rgb(me.polygons[int(i)])
    if rgb is not None: pcls[int(i)] = paint_class(rgb)
crown = max((i for i, k in pcls.items() if k == "blue" and above_rim[i]), key=lambda i: C[i, 2])
helmet = {crown: 0}; q = deque([crown])
while q:                                            # blue, and up to two faces of dark beyond it (band, peak edge)
    a = q.popleft()
    for b in adj[a]:
        if b in helmet or b not in pcls or not above_rim[b]: continue
        if pcls[b] == "blue": d = 0
        elif pcls[b] == "dark" and helmet[a] < 2: d = helmet[a] + 1
        else: continue
        helmet[b] = d; q.append(b)
jacketish = {i for i, k in pcls.items() if i not in helmet and k in ("blue", "orange", "pinkred")}
collar = set(); seen = set()
for i in jacketish:                                 # a patch of jacket colour joins the collar only if it meets the jacket
    if i in seen: continue
    comp, st = [], [i]; seen.add(i)
    while st:
        a = st.pop(); comp.append(a)
        for b in adj[a]:
            if b in jacketish and b not in seen: seen.add(b); st.append(b)
    if any(zone[b] in ("body", "left", "right") for a in comp for b in adj[a]):
        collar.update(comp)
for i in pcls:
    zone[i] = "cap" if i in helmet else "collar" if i in collar else "natural"
for _ in range(2):                                  # lone faces take their neighbours' zone
    flip = {}
    for i in pcls:
        nb = [zone[b] for b in adj[i] if b in pcls]
        if nb:
            k, n = Counter(nb).most_common(1)[0]
            if k != zone[i] and n >= max(2, len(nb) - 1): flip[i] = k
    for i, k in flip.items(): zone[i] = k
print("head by the painting:", dict(Counter(zone[i] for i in pcls)), "painted classes:", dict(Counter(pcls.values())))

# Horse: coat, points or tack, from the v1 mask sampled inside each face, then tidied by neighbours
hz = np.full(nF, "", dtype=object)
for p in me.polygons:
    if zone[p.index] != "horse":
        continue
    r, g, b, n = mask_votes(p, uv)
    hz[p.index] = "coat" if r >= n / 2 else "points" if g >= n / 2 else "tack"
# The mane: all hair along the crest of the neck is points (v1 left much of it untinted, so dark
# horses showed pale manes). The jockey's face and hands are kept out of it.
mane = np.isin(zone, ["horse", "kit"]) & ~face_head & (np.abs(y) < 0.034) & (x > 0.155) & (x < 0.40) & (z > 0.445 + (x - 0.155) * 0.3)
zone[mane] = "horse"
# ...but only the hair: the band is wider than the mane, and the skin on top of the neck under it is coat. The
# original painting tells them apart (the mane is painted black and grey, the neck bay brown); dark mane on top of
# the neck caught the sun as a pale grey patch.
def paint_coat(rgb):                                 # warm brown, not the mane's black and grey highlights
    h, s_, v = colorsys.rgb_to_hsv(*rgb)
    return v > 0.2 and s_ > 0.35 and (h * 360 < 50 or h * 360 > 345)
_neck = 0
for i in np.where(mane)[0]:
    rgb = orig_rgb(me.polygons[int(i)])
    if rgb is not None and paint_coat(rgb):
        hz[i] = "coat"; mane[i] = False; _neck += 1
    else:
        hz[i] = "points"
print("mane band: hair", int(mane.sum()), "neck under it (coat)", _neck)
# The tail: everything bound to the tail bones
TAIL = {vg["bone_%d" % k] for k in range(34, 41)}
for p in me.polygons:
    if zone[p.index] != "horse":
        continue
    tw = 0.0
    for v in p.vertices:
        tw += sum(g.weight for g in me.vertices[v].groups if g.group in TAIL)
    if tw / len(p.vertices) > 0.6:
        hz[p.index] = "points"
# Untinted patches on the neck, head and quarters were gaps in v1's mask, not tack: the tack that stays
# untinted (saddle, saddle cloth, girth, number cloth) is all round the middle of the horse.
hz[(zone == "horse") & (hz == "tack") & ((x > 0.17) | (x < -0.17)) & ~mane] = "coat"
# His boots (dark, outside the horse's flanks under the saddle) are his kit: no coat colour on them.
for p in me.polygons:
    i = p.index
    if zone[i] == "horse" and -0.03 < x[i] < 0.17 and 0.26 < z[i] < 0.47 and abs(y[i]) > 0.07 and tex_lum(p) < 0.2:
        zone[i] = "kit"
keep = mane.copy()
for _ in range(4):                                   # majority of the neighbours wins, a few times over
    new = hz.copy()
    for i in np.where((zone == "horse") & ~keep)[0]:
        nb = [hz[j] for j in adj[i] if zone[j] == "horse"]
        if len(nb) >= 2:
            vals, cnt = np.unique(nb, return_counts=True)
            if cnt.max() >= len(nb) * 0.66 and vals[cnt.argmax()] != hz[i]:
                new[i] = vals[cnt.argmax()]
    hz = new
for i in np.where(zone == "horse")[0]:
    zone[i] = hz[i]
from collections import Counter
print("zones:", dict(Counter(zone)))

# His chin and throat sit on the mane's crest line, so the mane band above took them. The faces joined to his
# face and above the top of the mane are his again (painted, and on his head bone); the cut further down
# parts them from the mane, so his head can move without dragging a dark web of mane under his chin.
def chin_box(i):
    return zone[i] in ("points", "coat", "tack") and abs(y[i]) < 0.012 and 0.175 < x[i] < 0.245 and z[i] > 0.49 + (x[i] - 0.2) * 0.55 + 0.012
chin = [i for i in range(nF) if chin_box(i) and any(zone[j] == "natural" for j in adj[i])]
q = deque(chin); chin = set(chin)
while q:
    a = q.popleft()
    for b in adj[a]:
        if b not in chin and chin_box(b): chin.add(b); q.append(b)
for i in chin:
    zone[i] = "natural"
print("chin and throat faces back from the mane:", len(chin))
# White flecks in his jacket: a few faces of his own mesh (an armpit, inside an elbow) sit in the silks but
# were never part of them. Small islands of kit with only silks round them join the silks, borrowing the
# silks mapping and fabric creases from their neighbours at each shared corner.
uvd = me.uv_layers["UVMap"].data; col0 = me.color_attributes["Color"]
at_vert = {}
for p in me.polygons:
    if p.material_index == SILK and zone[p.index] in ("body", "left", "right"):
        for l in p.loop_indices:
            at_vert.setdefault((zone[p.index], me.loops[l].vertex_index), (tuple(uvd[l].uv), tuple(col0.data[l].color)))
islands = 0
for comp in components(zone == "kit"):
    if len(comp) > 10: continue
    ring = Counter(zone[b] for a in comp for b in adj[a] if zone[b] != "kit")
    if not ring or sum(ring[k] for k in ("body", "left", "right")) < 0.8 * sum(ring.values()): continue
    k = max(("body", "left", "right"), key=lambda q: ring[q])
    for a in comp:
        p = me.polygons[a]
        got = [at_vert.get((k, me.loops[l].vertex_index)) for l in p.loop_indices]
        known = [g for g in got if g]
        if not known: continue
        mu = tuple(np.mean([g[0] for g in known], axis=0)); mc = tuple(np.mean([g[1] for g in known], axis=0))
        for l, g in zip(p.loop_indices, got):
            uvd[l].uv = g[0] if g else mu; col0.data[l].color = g[1] if g else mc
        p.material_index = SILK; zone[a] = k
    islands += 1
print("kit islands in the silks joined them:", islands)


# ------------------------------------------------------------------ 3. remove the old cap, move faces to their materials
mat_main = me.materials[1 - SILK]; mat_main.name = "racehorse_v2_main"
mat_silk = me.materials[SILK]; mat_silk.name = "racehorse_v2_silks"
MAIN = 1 - SILK
# a plain dark and a plain light spot on the main texture, for faces that leave the silks
def spot(pred):
    best = None
    for p in me.polygons:
        if p.material_index == MAIN and pred(p) and p.area > 2e-5:
            l = tex_lum(p)
            if best is None or abs(l - pred.want) < best[0]:
                best = (abs(l - pred.want), tuple(np.mean([uv[q].uv[:] for q in p.loop_indices], axis=0)))
    return best[1]
class Want:
    def __init__(self, zn, want): self.zn, self.want = zn, want
    def __call__(self, p): return zone[p.index] == self.zn
# (1 Dec 2026) a fleck of his jacket's colour sat on the seat of his breeches (a few faces sorted with the jacket)
for p in me.polygons:
    if zone[p.index] in ("body", "left", "right") and p.center.x < 0.035 and p.center.z < 0.505 and abs(p.center.y) < 0.06: zone[p.index] = "kit"
DARK = spot(Want("kit", 0.05))
LIGHT = spot(Want("kit", 0.92))
for p in me.polygons:
    zn = zone[p.index]
    if zn == "natural":                                   # his face: back to its place on the painting
        p.material_index = MAIN
        for l in p.loop_indices:
            if l in ORIG_UV: uv[l].uv = ORIG_UV[l]
    elif p.material_index == SILK and zn not in ("body", "left", "right", "cap", "collar"):
        p.material_index = MAIN
        target = DARK if zn == "glove" else LIGHT
        for l in p.loop_indices:
            uv[l].uv = target

# vertex colours: main = (coat, points, skin) masks; silks = crease shade (kept from v1)
col = me.color_attributes["Color"]
shade = np.array([c.color[:] for c in col.data])
for p in me.polygons:
    zn = zone[p.index]
    if p.material_index == MAIN:
        m = (1.0 if zn == "coat" else 0.0, 1.0 if zn == "points" else 0.0, 1.0 if zn == "natural" else 0.0, 1.0)
        for l in p.loop_indices:
            col.data[l].color = m

# Soft colour edges between coat and points (lower legs, mane), where the two meet on the horse:
# average the corner masks at each shared vertex, horse faces only.
uv, C, MI = face_data()
col = me.color_attributes["Color"]
cd = np.array([c.color[:] for c in col.data])
acc, cnt = {}, {}
lv = np.array([l.vertex_index for l in me.loops])
for p in me.polygons:
    if zone[p.index] in ("coat", "points"):              # tack doesn't dilute the coat (no pale halo round the reins)
        for l in p.loop_indices:
            k = lv[l]; acc[k] = acc.get(k, 0) + cd[l, :2]; cnt[k] = cnt.get(k, 0) + 1
for p in me.polygons:
    if zone[p.index] in ("coat", "points"):
        for l in p.loop_indices:
            k = lv[l]; a = acc[k] / cnt[k]
            col.data[l].color = (a[0], a[1], 0.0, 1.0)


# ------------------------------------------------------------------ 4. silks layout v2 and a smoother jacket
# Body and sleeves keep v1's unwrap (round the torso, round each arm), moved into their own islands.
uv = me.uv_layers["UVMap"].data
for p in me.polygons:
    zn = zone[p.index]
    if zn not in ("body", "left", "right"):
        continue
    r0, r1 = {"body": (0.0, 0.5), "left": (0.52, 0.70), "right": (0.72, 0.90)}[zn]
    X0, Y0, W, Hh = ATLAS[zn]
    for l in p.loop_indices:
        u_, bv = uv[l].uv
        t = ((1 - bv) - r0) / (r1 - r0)                  # 0 waist/shoulder .. 1 collar/cuff
        uv[l].uv = (X0 + W * u_, 1 - (Y0 + Hh * t))

# Iron the crumpled jacket and breeches: smooth his torso, arms and legs, keeping volume, and leaving
# alone every vertex that touches his face, his hands or the horse (so no seam opens).
bm = bmesh.new(); bm.from_mesh(me)
bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
cloth = {"body", "left", "right", "kit"}
movable = []
for v in bm.verts:
    zs = {zone[f.index] for f in v.link_faces}
    if (zs and zs <= cloth and v.co.z > 0.43 and v.co.x < 0.2 and v.is_manifold and not v.is_boundary
            and all(e.is_manifold for e in v.link_edges)):
        movable.append(v)
for _ in range(2):
    bmesh.ops.smooth_vert(bm, verts=movable, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(me); bm.free()
print("smoothed jockey vertices:", len(movable))

# ------------------------------------------------------------------ 4a. clean joins, and silks laid out afresh
# (owner, 13 Nov: "even cleaner silks where the patterns etc join")
# Where the jacket met the breeches, and each sleeve met the body, the join followed the model's triangles: a
# saw-tooth edge. Each join is now a smooth line: a flat cut fitted to the old join, allowed to dip and rise
# gently round the body (JOIN_WAVES), and the mesh is cut along it, so the edge is clean however close you look.
JOIN_WAVES = 2
def clean_join(bm, zl, A, B, ZN, band=0.012, where=None):
    ia, ib = ZN.index(A), ZN.index(B)
    pts, wts = [], []
    on_join = lambda e: len(e.link_faces) == 2 and {f[zl] for f in e.link_faces} == {ia, ib} and (where is None or where(np.array(((e.verts[0].co + e.verts[1].co) / 2)[:])))
    for e in bm.edges:
        if on_join(e):
            pts.append(((e.verts[0].co + e.verts[1].co) / 2)[:]); wts.append(e.calc_length())
    if len(pts) < 8:
        print("join %s/%s: too short to tidy" % (A, B)); return
    X = np.array(pts); w = np.array(wts) / sum(wts)
    c = (X * w[:, None]).sum(0)
    _, _, vt = np.linalg.svd((X - c) * np.sqrt(w)[:, None], full_matrices=False)
    n = vt[2]; e1, e2 = vt[0], vt[1]
    ca = np.mean([f.calc_center_median()[:] for f in bm.faces if f[zl] == ia and np.linalg.norm(np.array(f.calc_center_median()[:]) - c) < 0.08], axis=0)
    cb = np.mean([f.calc_center_median()[:] for f in bm.faces if f[zl] == ib and np.linalg.norm(np.array(f.calc_center_median()[:]) - c) < 0.08], axis=0)
    if (cb - ca) @ n < 0: n = -n
    def basis(P):
        d = np.atleast_2d(P) - c; ph = np.arctan2(d @ e2, d @ e1)
        return np.stack([np.ones_like(ph)] + [fn(k * ph) for k in range(1, JOIN_WAVES + 1) for fn in (np.cos, np.sin)], axis=1), d @ n
    Bm, r = basis(X)
    Wd = np.diag(w)
    coef = np.linalg.solve(Bm.T @ Wd @ Bm + np.eye(Bm.shape[1]) * 1e-4, Bm.T @ Wd @ r)
    def sgn(P):                                   # < 0 on A's side of the join, > 0 on B's
        Bq, d = basis(P); return d - Bq @ coef
    rad = np.linalg.norm((X - c) - np.outer((X - c) @ n, n), axis=1).max() * 1.35 + 0.01
    before = float(np.sqrt((sgn(X) ** 2 * w).sum()))
    def near(f):
        q = np.array(f.calc_center_median()[:]) - c
        return f[zl] in (ia, ib) and np.linalg.norm(q - (q @ n) * n) < rad and abs(q @ n) < band + 0.03
    region = [f for f in bm.faces if near(f)]
    # only the faces joined to the old line through the band (not, say, a knee that happens to lie on the cut)
    reg = set(region); seed = [f for f in region if any(on_join(e) for e in f.edges)]
    keep = set(seed); st = list(seed)
    sval = {}
    def sv(v):
        if v not in sval: sval[v] = float(sgn(np.array(v.co[:]))[0])
        return sval[v]
    while st:
        f = st.pop()
        for e in f.edges:
            for g in e.link_faces:
                if g in reg and g not in keep and min(abs(sv(v)) for v in g.verts) < band:
                    keep.add(g); st.append(g)
    edges = {e for f in keep for e in f.edges}
    on_line = set()
    for e in list(edges):
        a, b_ = e.verts; sa, sb = sv(a), sv(b_)
        if abs(sa) < 2e-4: on_line.add(a)
        if abs(sb) < 2e-4: on_line.add(b_)
        if sa * sb < 0 and abs(sa) >= 2e-4 and abs(sb) >= 2e-4:
            faces_before = set(e.link_faces)
            _, nv = bmesh.utils.edge_split(e, a, sa / (sa - sb))
            sval[nv] = 0.0; on_line.add(nv)
            keep |= {f for f in nv.link_faces if f in faces_before or any(g in keep for g in faces_before)}
    made = 0
    for f in list(keep):
        if not f.is_valid: continue
        vs = [v for v in f.verts if v in on_line]
        if len(vs) == 2 and not any(set(e.verts) == set(vs) for e in f.edges):
            try:
                nf, _ = bmesh.utils.face_split(f, vs[0], vs[1])
                if nf is not None: keep.add(nf); made += 1
            except Exception:
                pass
    moved = 0
    for f in keep:
        if not f.is_valid: continue
        side = float(sgn(np.array(f.calc_center_median()[:]))[0])
        if abs(side) > band: continue
        want = ib if side > 0 else ia
        if f[zl] != want: f[zl] = want; moved += 1
    print("join %s/%s: saw-tooth of %.1f mm (at the view's scale) cut clean; %d faces cut, %d changed sides" % (A, B, before * 3000, made, moved))

bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
ZN = sorted(set(zone))
zl = bm.faces.layers.int.new("zone_id"); z0 = bm.faces.layers.int.new("zone_was"); ol = bm.loops.layers.uv.new("orig_uv")
for f in bm.faces:
    f[zl] = f[z0] = ZN.index(zone[f.index])
    for l in f.loops:
        l[ol].uv = ORIG_UV.get(l.index, (-10.0, -10.0))
# The jacket meets the breeches along a long wandering line (across his back at the waist, then forward under each
# side of his chest where it rests on his thighs), so no flat cut fits it. There the line itself is ironed: each
# point on it slides, on the surface, towards the middle of its two neighbours along the line, until the teeth are gone.
def iron_join(bm, zl, A, B, ZN, passes=40, most=0.016):
    ia, ib = ZN.index(A), ZN.index(B)
    nb = {}
    for e in bm.edges:
        if len(e.link_faces) == 2 and {f[zl] for f in e.link_faces} == {ia, ib}:
            a, b_ = e.verts
            nb.setdefault(a, []).append(b_); nb.setdefault(b_, []).append(a)
    line = [v for v, ns in nb.items() if len(ns) == 2]          # ends and forks stay where they are
    if not line:
        return
    tree = BVHTree.FromBMesh(bm)
    home = {v: v.co.copy() for v in nb}
    def rough():
        return 3000 * float(np.mean([(v.co - (nb[v][0].co + nb[v][1].co) / 2).length for v in line]))
    before = rough()
    for _ in range(passes):
        new = {v: v.co * 0.5 + (nb[v][0].co + nb[v][1].co) * 0.25 for v in line}
        for v, c_ in new.items():
            d = c_ - home[v]
            if d.length > most: c_ = home[v] + d * (most / d.length)
            hit = tree.find_nearest(c_)
            v.co = hit[0] if hit[0] is not None else c_
    print("join %s/%s ironed: %d points, teeth %.1f mm -> %.1f mm (at the view's scale)" % (A, B, len(line), before, rough()))
iron_join(bm, zl, "kit", "body", ZN)
clean_join(bm, zl, "body", "left", ZN)
clean_join(bm, zl, "body", "right", ZN)
bm.faces.ensure_lookup_table(); bm.faces.index_update()
new_zone = [ZN[f[zl]] for f in bm.faces]; was_zone = [ZN[f[z0]] for f in bm.faces]
orig_l = [tuple(l[ol].uv) for f in bm.faces for l in f.loops]
bm.faces.layers.int.remove(zl); bm.faces.layers.int.remove(bm.faces.layers.int["zone_was"]); bm.loops.layers.uv.remove(bm.loops.layers.uv["orig_uv"])
bm.to_mesh(me); bm.free()
zone = np.array(new_zone, dtype=object); nF = len(me.polygons)
ORIG_UV = {i: t for i, t in enumerate(orig_l) if t[0] > -5}
uv = me.uv_layers["UVMap"].data; col = me.color_attributes["Color"]
for p in me.polygons:
    zn, zw = zone[p.index], was_zone[p.index]
    p.use_smooth = True
    if zn == zw: continue
    if zn == "kit":                                 # jacket that is now breeches
        p.material_index = MAIN
        for l in p.loop_indices:
            uv[l].uv = LIGHT; col.data[l].color = (0.0, 0.0, 0.0, 1.0)
    elif zw == "kit":                               # breeches that are now jacket
        p.material_index = SILK
        for l in p.loop_indices:
            col.data[l].color = (1.0, 1.0, 1.0, 1.0)

# The silks' layout, measured afresh from the jockey's shape instead of carried over from v1's unwrap (which
# wandered, so stripes wobbled and a sash broke into patches). Body: round the line of his back (0 his right side,
# a quarter his chest, a half his left side, three quarters his back), and along it from the hem to the collar.
# Sleeves: round each arm from the outside, and along it from the shoulder to the cuff.
co = np.array([v.co[:] for v in me.vertices])
lv = np.array([l.vertex_index for l in me.loops])
def put(face_ids, U, T, island):
    X0, Y0, W_, Hh = ATLAS[island]
    for i in face_ids:
        p = me.polygons[i]; ls = list(p.loop_indices)
        us = np.array([U[lv[l]] for l in ls])
        if us.max() - us.min() > 0.5: us = np.where(us < 0.5, us + 1.0, us)       # a face across the back seam
        for l, u_ in zip(ls, us):
            uv[l].uv = (X0 + W_ * float(u_), 1 - (Y0 + Hh * float(T[lv[l]])))
bf = [i for i in range(nF) if zone[i] == "body"]
bv = sorted({v for i in bf for v in me.polygons[i].vertices})
A0 = np.array((0.000, 0.0, 0.495)); A1 = np.array((0.150, 0.0, 0.545)); ax = (A1 - A0) / np.linalg.norm(A1 - A0)   # his hips to the top of his chest
lat = np.array((0.0, 1.0, 0.0)); upn = np.cross(ax, lat); upn /= np.linalg.norm(upn)
if upn[2] < 0: upn = -upn                                    # out of his back
tt = (co - A0) @ ax; nn = (co - A0) @ upn; yy = co[:, 1]
mid = np.polyfit(tt[bv], nn[bv], 2)                          # the line of his back curves a little
nn_c = nn - np.polyval(mid, tt)
U_body = (np.arctan2(-nn_c, -yy) / (2 * math.pi)) % 1.0
t_lo, t_hi = np.percentile(tt[bv], 1.5), np.percentile(tt[bv], 99.5)
T_body = np.clip((tt - t_lo) / (t_hi - t_lo), 0.0, 1.0)
put(bf, U_body, T_body, "body")
print("body laid out: %d faces, hem to collar %.0f mm" % (len(bf), (t_hi - t_lo) * 3000))
# Each sleeve is a bent tube (his arms are folded), so it is measured along the cloth itself: "along" is a smooth
# field over the sleeve that is 0 on the shoulder join and 1 on the cuff (so a hoop is a ring round the arm wherever
# the arm bends); the middle line of the tube is found from rings of it; "round" is the angle about that line.
vfz = [set() for _ in me.vertices]
for p in me.polygons:
    for v in p.vertices: vfz[v].add(zone[p.index])
for isl, sg in (("left", 1.0), ("right", -1.0)):
    sf = [i for i in range(nF) if zone[i] == isl]
    svs = sorted({v for i in sf for v in me.polygons[i].vertices}); ix = {v: k for k, v in enumerate(svs)}
    nbr = [set() for _ in svs]
    for i in sf:
        vs = list(me.polygons[i].vertices)
        for a_, b_ in zip(vs, vs[1:] + vs[:1]):
            nbr[ix[a_]].add(ix[b_]); nbr[ix[b_]].add(ix[a_])
    fixed = {}
    for v in svs:
        if "glove" in vfz[v]: fixed[ix[v]] = 1.0
        elif "body" in vfz[v]: fixed[ix[v]] = 0.0
    n_ = len(svs); Lm = np.zeros((n_, n_)); rhs = np.zeros(n_)
    for k in range(n_):
        if k in fixed: Lm[k, k] = 1.0; rhs[k] = fixed[k]
        else:
            Lm[k, k] = len(nbr[k])
            for j in nbr[k]: Lm[k, j] = -1.0
    tf = np.clip(np.linalg.solve(Lm + np.eye(n_) * 1e-9, rhs), 0, 1)
    P = co[svs]
    # the middle line: the centres of 10 rings of the tube, smoothed
    edges_ = np.linspace(0, 1, 11); cen, tc = [], []
    for k in range(10):
        m_ = (tf >= edges_[k] - 0.04) & (tf <= edges_[k + 1] + 0.04)
        if m_.sum() >= 6: cen.append(P[m_].mean(0)); tc.append(tf[m_].mean())
    cen, tc = np.array(cen), np.array(tc)
    fit = [np.polyfit(tc, cen[:, d_], 3) for d_ in range(3)]
    mid_at = lambda t_: np.stack([np.polyval(f_, t_) for f_ in fit], axis=-1)
    dir_at = lambda t_: np.stack([np.polyval(np.polyder(f_), t_) for f_ in fit], axis=-1)
    axis = dir_at(tf); axis /= np.linalg.norm(axis, axis=1)[:, None]
    d = P - mid_at(tf); d -= axis * (d * axis).sum(1)[:, None]
    side_ = np.array((0.0, sg, 0.0))
    out0 = side_[None] - axis * (axis @ side_)[:, None]; out0 /= np.linalg.norm(out0, axis=1)[:, None]
    out1 = np.cross(axis, out0)
    ang = (np.arctan2((d * out1).sum(1), (d * out0).sum(1)) / (2 * math.pi)) % 1.0
    # evenly spaced along the arm's own length
    ts = np.linspace(0, 1, 41); seg = np.linalg.norm(np.diff(mid_at(ts), axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)]) / seg.sum()
    U_s = np.zeros(len(co)); T_s = np.zeros(len(co))
    U_s[svs] = ang; T_s[svs] = np.interp(tf, ts, cum)
    put(sf, U_s, T_s, isl)
    print("%s sleeve laid out: %d faces, shoulder to cuff %.0f mm, %d points on the shoulder join, %d on the cuff" % (isl, len(sf), seg.sum() * 3000, sum(1 for v_ in fixed.values() if v_ == 0.0), sum(1 for v_ in fixed.values() if v_ == 1.0)))

# ------------------------------------------------------------------ 4b. helmet and collar on the silks
# The helmet keeps its own shape; its faces take the cap's disc in the silks layout (crown in the middle, the
# rim round the edge, the peak at the rim's colour). The collar under the back of the helmet takes the top
# of the body's band.
uv = me.uv_layers["UVMap"].data
C = np.array([p.center[:] for p in me.polygons])
capf = [p for p in me.polygons if zone[p.index] == "cap"]
capv = sorted({v for p in capf for v in p.vertices})
cco = np.array([me.vertices[v].co[:] for v in capv])
Hc = np.array([cco[:, 0].mean() - 0.004, 0.0, RIM[0][2] - 0.004])
def sph(P):
    d = np.asarray(P) - Hc
    return np.arctan2(d[..., 1], d[..., 0]), np.arccos(np.clip(d[..., 2] / np.linalg.norm(d, axis=-1), -1, 1))
# the rim: helmet vertices shared with his face or collar, angle from the crown at each bearing round the head
other = {v for p in me.polygons if zone[p.index] in ("natural", "collar", "kit") for v in p.vertices}
rimv = np.array([me.vertices[v].co[:] for v in capv if v in other])
rph, rth = sph(rimv)
bins = np.linspace(-math.pi, math.pi, 37)
med = np.array([np.median(rth[(rph >= bins[k]) & (rph < bins[k + 1])]) if ((rph >= bins[k]) & (rph < bins[k + 1])).any() else np.nan for k in range(36)])
ok = ~np.isnan(med); cen = (bins[:-1] + bins[1:]) / 2
med = np.interp(cen, cen[ok], med[ok], period=2 * math.pi)
def th_rim(ph):
    return np.interp(ph, cen, med, period=2 * math.pi)
CXd, CYd, CRd = ATLAS["cap"][0], ATLAS["cap"][1], ATLAS["cap"][2]
for p in capf:
    p.material_index = SILK
    for l in p.loop_indices:
        P = np.array(me.vertices[me.loops[l].vertex_index].co[:])
        ph, th = sph(P)
        vv = float(min(1.0, th / th_rim(ph)))
        uv[l].uv = (CXd + CRd * vv * math.sin(ph), 1 - (CYd + CRd * vv * math.cos(ph)))
X0b, Y0b, Wb, Hb = ATLAS["body"]
for p in me.polygons:
    if zone[p.index] != "collar":
        continue
    p.material_index = SILK
    us = []
    for l in p.loop_indices:
        P = me.vertices[me.loops[l].vertex_index].co
        a = math.atan2(P.y, -(P.z - 0.51)) / (2 * math.pi)
        us.append((a + 0.25) % 1.0)
    if max(us) - min(us) > 0.5:
        us = [u_ + 1 if u_ < 0.5 else u_ for u_ in us]
    for l, u_ in zip(p.loop_indices, us):
        uv[l].uv = (X0b + Wb * u_, 1 - (Y0b + Hb * 0.985))
print("helmet faces:", len(capf), "collar faces:", int((zone == "collar").sum()))

# ------------------------------------------------------------------ 4c. textures: the face's painting back, and the silks' shading
# (1) The main texture: v1's grey texture, with the face, goggles and chin strap painted back from the original.
from PIL import ImageDraw, ImageFilter
base = Image.open(NEUTRAL).convert("RGB"); S_ = base.size[0]
orig_s = ORIG_TEX.resize(base.size, Image.LANCZOS)
mask = Image.new("L", base.size, 0); dr = ImageDraw.Draw(mask)
for p in me.polygons:
    if zone[p.index] == "natural":
        dr.polygon([(uv[l].uv[0] * S_, (1 - uv[l].uv[1]) * S_) for l in p.loop_indices], fill=255)
mask = mask.filter(ImageFilter.MaxFilter(5))
# where the painting shows the original jacket's or helmet's colours inside his face faces (a fleck of orange
# behind an ear, a stripe at the collar's edge), it is darkened to his hair's colour, so no owner sees them
fo = np.asarray(orig_s, dtype=np.float32) / 255.0
mx, mn = fo.max(2), fo.min(2); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
r_, g_, b_ = fo[..., 0], fo[..., 1], fo[..., 2]
hue = np.degrees(np.arctan2(np.sqrt(3) * (g_ - b_), 2 * r_ - g_ - b_)) % 360
key = (((hue > 15) & (hue < 50) & (sat > 0.65) & (mx > 0.55)) | ((hue > 260) & (hue < 340) & (sat > 0.35) & (mx > 0.35))
       | ((hue > 185) & (hue < 250) & (sat > 0.45) & (mx > 0.3)) | (((hue < 15) | (hue > 345)) & (sat > 0.72) & (mx > 0.45))) & (np.asarray(mask) > 0)
fo[key] = (0.13, 0.11, 0.10)
print("face texels darkened from jacket or helmet colours:", int(key.sum()))
orig_s = Image.fromarray((fo * 255).astype(np.uint8), "RGB")
main_tex = Image.composite(orig_s, base, mask)
if os.environ.get("LEATHER", "1") != "0":
    # (1 Dec 2026) Tack that reads as tack. The bridle, reins and neck strap are painted on the grey texture as thin
    # darker lines inside the coat's zone, so they took every horse's coat colour (a chestnut bridle on a chestnut, a
    # grey one on a grey). Here those lines are found (thin and darker than the coat around them, on the head, neck
    # and chest) and painted leather brown; the game's shader shows any coloured texel in the coat's zone as it is.
    exec(open(os.path.join(ROOT, "tools/blender/leather_tack.py")).read())
    t_uv, t_pos = [], []
    for p in me.polygons:
        c_ = p.center
        if zone[p.index] == "coat" and c_.x > 0.12 and c_.z > 0.27 and len(p.vertices) == 3:
            t_uv.append([uv[l].uv[:] for l in p.loop_indices]); t_pos.append([me.vertices[v].co[:] for v in p.vertices])
    rr, cc_, pp = texel_places(np.array(t_uv), np.array(t_pos), S_)
    A_ = np.asarray(main_tex, dtype=np.float32) / 255.0; L_ = (A_ @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[rr, cc_]
    if os.environ.get("LEATHER_DUMP"): np.savez(os.environ["LEATHER_DUMP"], pos=pp, lum=L_, rr=rr, cc=cc_)
    is_tack = tack_texels(pp, L_)
    leather = np.array([0.215, 0.115, 0.06], dtype=np.float32)[None, :] * (0.6 + 0.45 * L_[is_tack])[:, None]      # dark havana, keeping a little of the painted light and shade
    A_ = A_.copy(); A_[rr[is_tack], cc_[is_tack]] = leather
    main_tex = Image.fromarray((np.clip(A_, 0, 1) * 255).astype(np.uint8), "RGB")
    print("tack painted leather: %d of %d texels on the head, neck and chest" % (int(is_tack.sum()), len(rr)))
main_tex.save(OUT_TEX, quality=92, subsampling=0)
print("main texture with the face painted back:", OUT_TEX)
fa = np.asarray(orig_s, dtype=np.float32)[np.asarray(mask) > 128] / 255.0
fa = fa[fa @ np.array([0.2126, 0.7152, 0.0722]) > 0.3]       # skin, not goggles or strap
print("face skin, average (horse-v2.js SKIN_REF): #%02x%02x%02x" % tuple(int(round(c * 255)) for c in np.median(fa, axis=0)))

# (2) The silks' shading: one shared grey map in the silks layout, multiplied with any owner's silks. Only the
# helmet is painted on it: the original's light and shade, so the helmet keeps its seams, dark rim band and peak
# edge as in the reference. The jacket and sleeves keep v1's crease shading in their vertex colours (the
# original's texture there is its orange and blue stripes, which would print through every owner's silks).
orig_np = np.asarray(ORIG_TEX, dtype=np.float32) / 255.0
lumw = np.array([0.2126, 0.7152, 0.0722], np.float32)
SH = 1024
shade = np.zeros((SH, SH), np.float32); have = np.zeros((SH, SH), bool); zid = np.full((SH, SH), -1, np.int8)
ZI = {"cap": 2}
def sample(img, U, V):
    h, w = img.shape[:2]
    xs = np.clip((U % 1.0) * w, 0, w - 1).astype(int); ys = np.clip((1 - V % 1.0) * h, 0, h - 1).astype(int)
    return img[ys, xs] @ lumw
for p in me.polygons:
    zn = zone[p.index]
    if zn not in ZI or p.material_index != SILK: continue
    ls = list(p.loop_indices)
    if any(l not in ORIG_UV for l in ls): continue
    img = orig_np
    for k in range(1, len(ls) - 1):
        tri = [ls[0], ls[k], ls[k + 1]]
        D = np.array([(uv[l].uv[0] * SH, (1 - uv[l].uv[1]) * SH) for l in tri])
        Sv = np.array([ORIG_UV[l] for l in tri])
        x0, y0 = np.floor(D.min(0)).astype(int); x1, y1 = np.ceil(D.max(0)).astype(int)
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        px, py = xs.ravel() + 0.5, ys.ravel() + 0.5
        (ax, ay), (bx, by), (cx, cy) = D
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den
        w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den
        w2 = 1 - w0 - w1
        inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not inside.any(): continue
        U = w0 * Sv[0, 0] + w1 * Sv[1, 0] + w2 * Sv[2, 0]; V = w0 * Sv[0, 1] + w1 * Sv[1, 1] + w2 * Sv[2, 1]
        X = xs.ravel()[inside] % SH; Y = np.clip(ys.ravel()[inside], 0, SH - 1)
        shade[Y, X] = sample(img, U[inside], V[inside]); have[Y, X] = True; zid[Y, X] = ZI[zn]
for k in range(4):                                  # each zone to about 1 on its usual fabric, darker in the creases and bands
    sel = have & (zid == k)
    if sel.any():
        shade[sel] = np.clip(shade[sel] / np.percentile(shade[sel], 80), 0.12, 1.0)
for _ in range(24):                                 # fill the gutters from the nearest painted texel
    if have.all(): break
    acc = np.zeros_like(shade); cnt = np.zeros_like(shade)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        acc += np.roll(np.roll(np.where(have, shade, 0), dy, 0), dx, 1); cnt += np.roll(np.roll(have, dy, 0), dx, 1)
    grow = ~have & (cnt > 0)
    shade[grow] = acc[grow] / cnt[grow]; have |= grow
shade[~have] = 1.0
yy, xx = np.mgrid[0:SH, 0:SH]
shade[np.hypot((xx + 0.5) / SH - CXd, (yy + 0.5) / SH - CYd) > CRd + 0.02] = 1.0   # only the helmet's disc
Image.fromarray((shade * 255).astype(np.uint8), "L").save(OUT_SHADE, optimize=True)
print("silks shading map:", OUT_SHADE)
col = me.color_attributes["Color"]
# (owner, 1 Dec 2026: "Saddle cloth should be navy with white number") The saddle cloth's faces are marked in the vertex
# colours' fourth channel (0 on the cloth, 1 everywhere else), so the game's shader can colour the cloth and nothing else.
n_cloth = 0
for p in me.polygons:
    c_ = p.center
    lum_ = tex_lum(p)
    if (zone[p.index] in ("tack", "coat", "points") and (zone[p.index] == "tack" or sum(col.data[l].color[0] + col.data[l].color[1] for l in p.loop_indices) < 0.05) and -0.09 < c_.x < 0.17 and 0.29 < c_.z < 0.434 and abs(c_.y) > 0.035 and lum_ > 0.30) or \
       (zone[p.index] == "kit" and -0.09 < c_.x < 0.17 and 0.29 < c_.z < 0.41 and 0.035 < abs(c_.y) < 0.125 and lum_ > 0.40):      # (above 0.434 is the underside of his seat; a few scraps of cloth by his boot were sorted with his kit)
        for l in p.loop_indices:
            q_ = col.data[l].color; col.data[l].color = (q_[0], q_[1], q_[2], 0.0)
        n_cloth += 1
    else:
        for l in p.loop_indices:
            q_ = col.data[l].color
            if q_[3] < 1.0: col.data[l].color = (q_[0], q_[1], q_[2], 1.0)
print("saddle cloth faces marked:", n_cloth)
for p in me.polygons:                               # helmet: plain white (its shade is on the map)
    if p.material_index == SILK and zone[p.index] == "cap":
        for l in p.loop_indices:
            col.data[l].color = (1.0, 1.0, 1.0, 1.0)
    elif p.material_index == SILK and zone[p.index] == "collar":
        for l in p.loop_indices:                    # collar: dark at each corner where the painting has the strap or shadow
            f = 1.0
            if l in ORIG_UV:
                f = float(np.clip(max(orig_at(*ORIG_UV[l])) / 0.35, 0.1, 1.0))
            g = f ** 2.2                                # vertex colours are linear
            col.data[l].color = (g, g, g, 1.0)

FACE_ZONE = list(zone)
if STOP == "zones":
    for nm, c in (("body", (0.85, 0.1, 0.1)), ("left", (0.1, 0.7, 0.1)), ("right", (0.95, 0.85, 0.1)), ("natural", (1, 0.75, 0.6)), ("collar", (0.6, 0.1, 0.4)),
                  ("kit", (0.95, 0.95, 0.95)), ("coat", (0.6, 0.35, 0.2)), ("points", (0.1, 0.08, 0.07)), ("tack", (0.5, 0.5, 0.6)), ("cap", (0.1, 0.3, 1.0)), ("glove", (0.2, 0.2, 0.2))):
        m = bpy.data.materials.new("z_" + nm); m.diffuse_color = c + (1,); me.materials.append(m)
    names = [m.name for m in me.materials]
    for p in me.polygons:
        p.material_index = names.index("z_" + FACE_ZONE[p.index])
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print("saved zones check", OUT_BLEND); raise SystemExit


# ------------------------------------------------------------------ 5. the jockey's rig
# Bones ride on the horse's back (Spine_4), as v1's jockey did. His legs stay in the irons (on Spine_4);
# his seat, back, head, arms, hands and whip move. v1's two arm bones are replaced.
J = {   # name: (head, tail, parent)
    "jky_hips":   ((0.000, 0.0, 0.495), (0.070, 0.0, 0.522), "tripo::Spine_4"),
    "jky_chest":  ((0.070, 0.0, 0.522), (0.150, 0.0, 0.545), "jky_hips"),
    "jky_head":   ((0.168, 0.0, 0.540), (0.205, 0.0, 0.585), "jky_chest"),
}
ARMP = {}
for sd, s_ in (("L", 1), ("R", -1)):
    S0 = Vector((0.150, 0.062 * s_, 0.535)); E0 = Vector((0.128, 0.074 * s_, 0.488))
    W0 = Vector((0.168, 0.050 * s_, 0.450)); T0 = Vector((0.192, 0.045 * s_, 0.438))
    ARMP[sd] = (S0, E0, W0, T0)
    J["jky_arm." + sd] = (S0[:], E0[:], "jky_chest")
    J["jky_forearm." + sd] = (E0[:], W0[:], "jky_arm." + sd)
    J["jky_hand." + sd] = (W0[:], T0[:], "jky_forearm." + sd)
# the whip: held in his right fist, the shaft down and back across the horse's shoulder
WHIP_GRIP = Vector((0.186, -0.047, 0.441))
WHIP_DIR = Vector((-0.55, -0.22, -0.80)).normalized()
WHIP_LEN = 0.205
J["jky_whip"] = (WHIP_GRIP[:], (WHIP_GRIP + WHIP_DIR * WHIP_LEN)[:], "jky_hand.R")

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
for old in [b for b in eb if b.name.startswith("jockey_")]:
    eb.remove(old)
for name, (h, t, par) in J.items():
    b = eb.new(name); b.head, b.tail = Vector(h), Vector(t); b.parent = eb[par]; b.use_connect = False
    b.roll = 0.0
bpy.ops.object.mode_set(mode="OBJECT")
for a in [a for a in bpy.data.actions if a.name.startswith("ride_")]:
    bpy.data.actions.remove(a)                                  # v1's arm-only riding clips
for g in [g for g in obj.vertex_groups if g.name.startswith("jockey_")]:
    obj.vertex_groups.remove(g)

# The whip itself: a tapered shaft with a small leather flap, bound to the whip bone.
wb = bmesh.new()
wuv = wb.loops.layers.uv.new("UVMap"); wcol = wb.loops.layers.color.new("Color")
side_v = WHIP_DIR.orthogonal().normalized(); side_w = WHIP_DIR.cross(side_v).normalized()
rings = []
for k, (t, r) in enumerate([(-0.012, 0.0028), (0.0, 0.0026), (0.35, 0.0019), (0.75, 0.0013), (0.95, 0.0011)]):
    c = WHIP_GRIP + WHIP_DIR * (WHIP_LEN * t)
    rings.append([wb.verts.new(c + (side_v * math.cos(a) + side_w * math.sin(a)) * r) for a in np.linspace(0, 2 * math.pi, 7)[:-1]])
for k in range(len(rings) - 1):
    for i in range(6):
        wb.faces.new((rings[k][i], rings[k][(i + 1) % 6], rings[k + 1][(i + 1) % 6], rings[k + 1][i]))
cap_a = wb.verts.new(WHIP_GRIP + WHIP_DIR * (WHIP_LEN * -0.016)); cap_b = wb.verts.new(WHIP_GRIP + WHIP_DIR * (WHIP_LEN * 0.95))
for i in range(6):
    wb.faces.new((rings[0][(i + 1) % 6], rings[0][i], cap_a)); wb.faces.new((rings[-1][i], rings[-1][(i + 1) % 6], cap_b))
fl = [WHIP_GRIP + WHIP_DIR * (WHIP_LEN * 0.95) + side_v * a + WHIP_DIR * b for a, b in ((-0.004, 0), (0.004, 0), (0.004, 0.028), (-0.004, 0.028))]
fv = [wb.verts.new(q) for q in fl]
wb.faces.new(fv); wb.faces.new(list(reversed([wb.verts.new(q + side_w * 0.0005) for q in fl])))
for f in wb.faces:
    for l in f.loops:
        l[wuv].uv = DARK; l[wcol] = (0, 0, 0, 1)
whip_me = bpy.data.meshes.new("whip"); wb.to_mesh(whip_me); wb.free()
whip_obj = bpy.data.objects.new("whip", whip_me); scene.collection.objects.link(whip_obj)
whip_me.materials.append(mat_main); whip_me.materials.append(mat_silk)
for p in whip_me.polygons:
    p.material_index = 0; p.use_smooth = True
gw = whip_obj.vertex_groups.new(name="jky_whip"); gw.add(list(range(len(whip_me.vertices))), 1.0, "REPLACE")
n_before = len(me.polygons)
bpy.ops.object.select_all(action="DESELECT")
whip_obj.select_set(True); obj.select_set(True); bpy.context.view_layer.objects.active = obj
bpy.ops.object.join()
FACE_ZONE += ["whip"] * (len(me.polygons) - n_before)
me = obj.data

# His hands were modelled fused to the reins and mane: cut them apart, so a hand can push, or lift the
# whip, without dragging a sheet of rein or mane with it.
fz = np.array(FACE_ZONE, dtype=object)
HORSEZ = {"coat", "points", "tack"}
def hand_seg_d(P, sd):
    S0, E0, W0, T0 = [np.array(q[:]) for q in ARMP[sd]]
    a, b = W0 - (W0 - E0) * 0.5, T0 + (T0 - W0) * 0.8
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
FC = np.array([p.center[:] for p in me.polygons])
arm_face = np.isin(fz, ["left", "right", "glove"])
for sd, sg in (("L", 1), ("R", -1)):
    arm_face |= (fz == "kit") & (hand_seg_d(FC, sd) < 0.03) & (FC[:, 1] * sg > 0.012)
FACE_ARM = arm_face
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
cut = [e for e in bm.edges if len(e.link_faces) >= 2 and
       {("a" if arm_face[f.index] else "x" if fz[f.index] in ("left", "right", "body", "glove") else "h") for f in e.link_faces} >= {"h", "a"}]
# and his head (face, helmet, collar) from the horse's mane and neck, where they were modelled touching
HEADZ = {"natural", "cap", "collar"}
cut2 = [e for e in bm.edges if len(e.link_faces) >= 2 and {fz[f.index] for f in e.link_faces} & HEADZ and {fz[f.index] for f in e.link_faces} & HORSEZ]
bmesh.ops.split_edges(bm, edges=list(set(cut) | set(cut2)))
bm.to_mesh(me); bm.free()
print("hand/rein edges cut:", len(cut), "head/mane edges cut:", len(cut2))

# Weights. Head (cap, face, neck under the cap) on the head bone; sleeves and gloves along each arm;
# the jacket and seat between hips and chest; his legs stay with the horse (Spine_4).
fz = np.array(FACE_ZONE, dtype=object)
co = np.array([v.co[:] for v in me.vertices])
vzones = [set() for _ in me.vertices]
for p in me.polygons:
    for v in p.vertices:
        vzones[v].add(fz[p.index])
vg = {g.name: g for g in obj.vertex_groups}
for name in J:
    if name not in vg:
        vg[name] = obj.vertex_groups.new(name=name)
spine4 = vg["tripo::Spine_4"]
def seg_t(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return t, np.linalg.norm(p - (a + t[:, None] * ab), axis=1)
sm = lambda e0, e1, x: np.clip((x - e0) / (e1 - e0), 0, 1) ** 2 * (3 - 2 * np.clip((x - e0) / (e1 - e0), 0, 1))
jockey_v = np.array([bool(z_ & {"body", "left", "right", "cap", "collar", "natural", "glove"}) or
                     (("kit" in z_) and v_ok) for z_, v_ok in zip(vzones, (co[:, 2] > 0.43) & (co[:, 0] > -0.06) & (co[:, 0] < 0.25) & (np.abs(co[:, 1]) < 0.12))])
seat_back = np.zeros(len(co), dtype=bool)
if os.environ.get("GALLOP", "v4") == "v5" and os.environ.get("R_HINGE", "0") == "1":
    # (v5) the back of his seat was sorted with the tack (it was modelled against the saddle): it is his, and now that
    # his seat lifts clear of the saddle it has to go with him
    seat_back = np.array([("tack" in z_) for z_ in vzones]) & (co[:, 0] > float(os.environ.get("SB_X0", -0.05))) & (co[:, 0] < float(os.environ.get("SB_X1", 0.02))) & (co[:, 2] > float(os.environ.get("SB_Z0", 0.447))) & (co[:, 2] < 0.53) & (np.abs(co[:, 1]) < 0.048)
    jockey_v = jockey_v | seat_back
whip_v = np.array(["whip" in z_ for z_ in vzones])
W = {n: np.zeros(len(co)) for n in J}
W["tripo::Spine_4"] = np.zeros(len(co))
x_, y_, z_ = co.T
headish = np.array([bool(zz & {"cap", "natural"}) for zz in vzones]) | (jockey_v & (np.linalg.norm(co - np.array([0.198, 0, 0.553]), axis=1) < 0.05) & (x_ > 0.158))
# arms: nearest arm, distance along it
armw = {}
for sd in ("L", "R"):
    S0, E0, W0, T0 = [np.array(q[:]) for q in ARMP[sd]]
    sgn = 1 if sd == "L" else -1
    tu, du = seg_t(co, S0, E0); tf, df = seg_t(co, E0, W0); th, dh = seg_t(co, W0, T0 + (T0 - W0) * 0.6)
    sleeve = np.array([bool(zz & {"left" if sd == "L" else "right"}) for zz in vzones])
    glove = np.array(["glove" in zz for zz in vzones])
    d = np.stack([du, df, dh]); k = d.argmin(0); dmin = d.min(0)
    armface_v = np.zeros(len(co), bool)
    for p in me.polygons:
        if FACE_ARM[p.index]:
            for v in p.vertices: armface_v[v] = True
    on_arm = armface_v & (y_ * sgn > 0.0) & ~headish & ~np.array([z_set <= HORSEZ for z_set in vzones])
    # distance along the arm (shoulder 0 -> fingertips); joints blend over a couple of centimetres either
    # side, so the crease of the elbow and the wrist bend smoothly whichever bone is nearer
    la, lb = np.linalg.norm(E0 - S0), np.linalg.norm(W0 - E0)
    sarm = np.where(k == 0, tu * la, np.where(k == 1, la + tf * lb, la + lb + th * np.linalg.norm(T0 - W0) * 1.6))
    un = lambda v: v / np.linalg.norm(v)
    n_el = un(un(W0 - E0) - un(S0 - E0)); n_wr = un(un(T0 - W0) - un(E0 - W0))    # planes halving each joint's angle
    w_fo_in = sm(-0.014, 0.014, (co - E0) @ n_el); w_ha_in = sm(-0.008, 0.010, (co - W0) @ n_wr)
    w_up = 1 - w_fo_in; w_ha = w_ha_in; w_fo = w_fo_in * (1 - w_ha_in)
    fade = sm(0.0, 0.3 * la, sarm)                    # the top of the sleeve fades into the chest
    armw[sd] = (on_arm, w_up * fade, w_fo, w_ha, (1 - fade) * w_up)
for sd in ("L", "R"):
    on_arm, wu, wf, wh, wc = armw[sd]
    W["jky_arm." + sd][on_arm] = wu[on_arm]; W["jky_forearm." + sd][on_arm] = wf[on_arm]; W["jky_hand." + sd][on_arm] = wh[on_arm]
    W["jky_chest"][on_arm] += wc[on_arm]
any_arm = armw["L"][0] | armw["R"][0]
torso = jockey_v & ~any_arm & ~headish & ~whip_v
legs = sm(0.462, 0.482, z_) * (1 - sm(0.115, 0.14, x_) * (z_ < 0.49))        # thighs and knees stay with the irons
if os.environ.get("GALLOP", "v4") == "v5" and os.environ.get("R_HINGE", "0") == "1":
    # (v5) His seat now rises and sinks over the saddle while his feet stay in the irons, so the thigh has to hinge
    # at the knee: its share of the seat's movement grows from nothing at the knee to all of it at the hip.
    TH_K = (float(os.environ.get("TH_KX", 0.125)), float(os.environ.get("TH_KZ", 0.455))); TH_H = (float(os.environ.get("TH_HX", 0.005)), float(os.environ.get("TH_HZ", 0.500)))
    th_d = (TH_H[0] - TH_K[0], TH_H[1] - TH_K[1]); th_l = math.hypot(*th_d)
    th_t = np.clip(((x_ - TH_K[0]) * th_d[0] + (z_ - TH_K[1]) * th_d[1]) / th_l ** 2, 0, 1)
    th_below = -((x_ - TH_K[0]) * th_d[1] - (z_ - TH_K[1]) * th_d[0]) / th_l
    # (owner, 1 Dec, of the first v5 film: "the jockey is bloating rather than gently bobbing": the underside of his
    # seat had stayed on the saddle while the rest of him rose, so he swelled.) His seat and jacket now move as one
    # piece; only his breeches hinge, along the thigh, and nothing of him below the knee moves at all.
    breeches = np.array(["kit" in zz for zz in vzones]) | seat_back
    # (the lower rim of his seat reaches down to the saddle behind the thigh: it goes with him; further forward the
    # cut-off is higher, to leave the knee and the top of the boot where they are)
    rim = 0.415 + 0.021 * sm(0.045, 0.075, x_)
    legs = np.where(breeches, sm(0.05, 0.95, th_t) * sm(0.0, 0.016, z_ - rim), sm(0.0, 0.015, z_ - rim - 0.004))
hips_chest = sm(0.03, 0.11, x_)
W["jky_chest"][torso] += (legs * hips_chest)[torso]
W["jky_hips"][torso] += (legs * (1 - hips_chest))[torso]
W["tripo::Spine_4"][torso] += (1 - legs)[torso]
# the collar between chest and head
neckb = sm(0.150, 0.170, x_) * (z_ > 0.52)
W["jky_head"][headish] = 1.0
coll = torso & (neckb > 0)
for n in ("jky_chest", "jky_hips", "tripo::Spine_4"):
    W[n][coll] *= (1 - neckb[coll])
W["jky_head"][coll] += neckb[coll]
W["jky_whip"][whip_v] = 1.0
moved = jockey_v | whip_v
tot = sum(W.values())
print("jockey vertices re-bound:", int(moved.sum()), "unbound:", int((moved & (tot < 1e-6)).sum()))
ids = np.where(moved)[0]
for g in obj.vertex_groups:
    g.remove(ids.tolist())
for n, w in W.items():
    for i in ids:
        if w[i] > 1e-4 and tot[i] > 1e-6:
            vg[n].add([int(i)], float(w[i] / tot[i]), "REPLACE")
    lost = ids[tot[ids] < 1e-6]
spine4.add([int(i) for i in ids[tot[ids] < 1e-6]], 1.0, "REPLACE")

# ------------------------------------------------------------------ 6. riding clips and variety poses
G5 = os.environ.get("GALLOP", "v4") == "v5"
# (owner, 1 Dec, 22:12: "The jockey movement is good though. But the horses look alien".) So the rider keeps his new
# movement (his back working over the horse: give(), below) on the old horse. RIDER=old: the rider as he was too.
RIDER5 = os.environ.get("RIDER", "v5") == "v5"
# (owner, 1 Dec, 12:07, after the bloating, the locked arms and the stretched trousers: "it's consistently just poor
# that you are not picking up on some of these items ... Just make it better".) Seen close, lifting his seat off a
# saddle he was modelled as one piece with tore the underside of his breeches and crumpled his inner thigh, however
# the weights were drawn. So his seat stays where the model has it (R_HINGE=1 brings the lifting seat back): he is
# brought to life by what his rig does cleanly: his back gives against the horse's rocking, his elbows work, his
# seat moves no more than it does in the live game.
HINGE = os.environ.get("R_HINGE", "0") == "1"
SEAT = os.environ.get("R_SEAT", "1") == "1" and not HINGE   # (3 Dec) his seat gives again, clear of the saddle
# (v5) his back's pumping now falls in step with the horse's own rise and fall (he is lowest when it is), so it is
# taken down: the two together would have his head travelling a quarter of a metre
PUMP5 = float(os.environ.get("R_PUMP", 0.65)) if RIDER5 else 1.0
PEAK = float(os.environ.get("R_PEAK", 0.90)) if G5 else 0.12   # when his hands are furthest forward and he is lowest: v5, while the fore feet are down and the horse is at full stretch
                                                       # (he comes up and back as it gathers itself in the air); before, at the head nod's lowest
pb = arm.pose.bones
REST = {n: arm.data.bones[n].matrix_local.copy() for n in J}
def about(p, axis, deg):
    p = Vector(p)
    return Matrix.Translation(p) @ Matrix.Rotation(math.radians(deg), 4, Vector(axis)) @ Matrix.Translation(-p)
def aim(rest, head, d0, d1):
    """Armature-space matrix for a bone whose rest matrix is 'rest', moved to 'head' and turned so its
    rest direction d0 now points along d1."""
    q = Vector(d0).normalized().rotation_difference(Vector(d1).normalized()) @ rest.to_quaternion()
    return Matrix.Translation(Vector(head)) @ q.to_matrix().to_4x4()
def ik(S, a, b, T, pole):
    d = (T - S); L = min(d.length, a + b - 1e-4); u = d.normalized()
    v = (pole - S); v = (v - u * v.dot(u)).normalized()
    ca = (a * a + L * L - b * b) / (2 * a * L); sa = math.sqrt(max(0.0, 1 - ca * ca))
    return S + (u * ca + v * sa) * a, S + u * L
def set_pose(P):
    """P: hips (dx, dz, pitch), chest pitch, twist (cy, to his left +) and roll (cr), head pitch, turn (dy) and
    tilt (dr), hand targets L/R (offsets from rest, horse frame), elbow out L/R (metres), whip turn (degrees),
    hand turn R."""
    Dh = Matrix.Translation(Vector((P["hx"], 0, P["hz"]))) @ about(J["jky_hips"][0], (0, 1, 0), P["hp"])
    Dc = Dh @ about(J["jky_chest"][0], (0, 1, 0), P["cp"]) @ about(J["jky_chest"][0], (0, 0, 1), P.get("cy", 0.0)) @ about(J["jky_chest"][0], (1, 0, 0), P.get("cr", 0.0))
    Dhd = Dc @ about(J["jky_head"][0], (0, 1, 0), P["dp"]) @ about(J["jky_head"][0], (0, 0, 1), P.get("dy", 0.0)) @ about(J["jky_head"][0], (1, 0, 0), P.get("dr", 0.0))
    pb["jky_hips"].matrix = Dh @ REST["jky_hips"]; bpy.context.view_layer.update()
    pb["jky_chest"].matrix = Dc @ REST["jky_chest"]; bpy.context.view_layer.update()
    pb["jky_head"].matrix = Dhd @ REST["jky_head"]; bpy.context.view_layer.update()
    for sd in ("L", "R"):
        S0, E0, W0, T0 = ARMP[sd]
        S = Dc @ S0
        Wt = W0 + Vector(P["w" + sd])
        a, b = (E0 - S0).length, (W0 - E0).length
        pole = Dc @ (E0 + Vector((-0.02, 0.0, 0.0)) + Vector((0, 1 if sd == "L" else -1, 0)) * (0.02 + P["eo" + sd]))
        E, Wr = ik(S, a, b, Wt, pole)
        pb["jky_arm." + sd].matrix = aim(REST["jky_arm." + sd], S, E0 - S0, E - S); bpy.context.view_layer.update()
        pb["jky_forearm." + sd].matrix = aim(REST["jky_forearm." + sd], E, W0 - E0, Wr - E); bpy.context.view_layer.update()
        hd = (T0 - W0)
        hm = aim(REST["jky_hand." + sd], Wr, hd, (Matrix.Rotation(math.radians(P.get("ht" + sd, 0.0)), 3, Vector((0, 1, 0))) @ ((Wr - E).normalized() * 0.3 + hd.normalized())))
        pb["jky_hand." + sd].matrix = hm; bpy.context.view_layer.update()
    # whip: turned about the fist (relative to the hand)
    wr = REST["jky_whip"]; hand = pb["jky_hand.R"].matrix @ REST["jky_hand.R"].inverted()
    wm = hand @ about(WHIP_GRIP, (0, 1, 0), P["wh"]) @ about(WHIP_GRIP, (0, 0, 1), P.get("wy", 0.0)) @ wr
    if P.get("wmix", 0.0) > 0:                 # the stick pointed where it should go (horse's frame), whatever the fist is doing
        carried = (wm.to_3x3() @ (wr.to_3x3().inverted() @ WHIP_DIR)).normalized()
        want = carried.lerp(Vector(P["wdir"]).normalized(), P["wmix"]).normalized()
        wm = aim(wr, hand @ WHIP_GRIP, WHIP_DIR, want)
        wm.translation = (hand @ WHIP_GRIP) + (wm.to_3x3() @ (wr.to_3x3().inverted() @ (Vector(wr.translation) - WHIP_GRIP)))
    pb["jky_whip"].matrix = wm
    bpy.context.view_layer.update()
BASE = dict(hx=0.0, hz=0.0, hp=0.0, cp=0.0, dp=0.0, wL=(0, 0, 0), wR=(0, 0, 0), eoL=0.0, eoR=0.0, wh=0.0)
JKEYS = list(J)
def key_all(f):
    for n in JKEYS:
        pb[n].keyframe_insert("rotation_quaternion", frame=f)
        pb[n].keyframe_insert("location", frame=f)
def new_action(name):
    a = bpy.data.actions.new(name); a.use_fake_user = True
    arm.animation_data.action = a
    return a
NECK = Vector((0.85, 0.0, -0.45)).normalized()          # along the horse's neck, forward and down
sstep = lambda a, b_, x: (lambda t: t * t * (3 - 2 * t))(min(1.0, max(0.0, (x - a) / (b_ - a))))
def ride(name, push, pump, lower, head_drop, float_=0.0, rock=0.0, whip=False, strides=1, tall=0.0):
    """One riding clip. push: how far his hands go up the neck with each stride. pump: how hard his back and
    elbows work. lower: how low he gets. float_: how much his seat and back give against the horse's rise, fall
    and rocking under him (RIDE_BOB, RIDE_ROCK: read from the gallop), so that he travels level while the horse
    moves. rock: his shoulders rolling with the push. whip: 2 strides: a stroke in the first, pushing through the second."""
    new_action(name)
    for f in range(N * strides + 1):
        ph = (f / N) % 1.0; k_ = f % N
        c = math.cos(2 * math.pi * (ph - PEAK))          # 1 when the head is lowest: hands furthest forward
        s_ = math.sin(2 * math.pi * (ph - PEAK))
        late = math.cos(2 * math.pi * (ph - PEAK - 0.09))  # his back follows his hands
        P = dict(BASE)
        # tall: standing in his irons with a straighter back, his hands sitting back on the withers (cruising)
        P["hz"] = -lower + 0.014 * tall - 0.0030 * pump * (1 + late) - max(-0.009, min(0.009, float_ * RIDE_BOB[k_]))
        P["hx"] = 0.004 * pump * c - 0.4 * lower - 0.006 * tall
        P["hp"] = 2.4 * pump * late * PUMP5 + float_ * 0.75 * RIDE_ROCK[k_] - 7.0 * tall      # (+ tips him forward: against the horse's forehand coming up)
        P["cp"] = 4.0 * lower / 0.006 + 5.5 * pump * late * PUMP5 - 13.0 * tall      # the back pumps with the push
        P["cr"] = rock * s_                                     # the shoulders roll through the push
        P["cy"] = 0.5 * rock * math.sin(2 * math.pi * (ph - PEAK - 0.2))
        P["dp"] = -0.72 * P["cp"] - 0.6 * (P["hp"]) + head_drop + 1.2 * pump * math.cos(2 * math.pi * (ph - PEAK - 0.2))   # head kept looking forward, with a little nod
        P["dr"] = -0.8 * P["cr"]; P["dy"] = -0.8 * P["cy"]
        hand = NECK * (push * c) + Vector((0, 0, -0.005 * pump * (1 - c))) + Vector((-0.020, 0.0, 0.014)) * tall
        P["wL"] = tuple(hand + Vector((0, 0.004 * rock / 4 * s_, 0))); P["wR"] = tuple(hand - Vector((0, 0.004 * rock / 4 * s_, 0)))
        P["eoL"] = P["eoR"] = 0.004 + 0.011 * pump * (0.5 - 0.5 * c) + 0.008 * tall        # elbows out as the hands come back
        if whip:
            # two strides. The first: his right hand leaves the rein, the arm goes out and back with the stick
            # upright, and comes down across the quarters as the hind legs push; the second: back to the rein,
            # both hands pushing, the stick carried. (A stroke every stride looked like flailing.)
            u = f / N                                         # 0..2
            lift = sstep(0.02, 0.42, u) * (1 - sstep(0.60, 0.74, u))             # arm raised
            hit = sstep(0.56, 0.70, u) * (1 - sstep(0.80, 1.22, u))              # down on the quarters, then back to the rein
            away = max(lift, hit)
            up = Vector((-0.088, -0.074, 0.100))              # fist out beside his shoulder
            down = Vector((-0.125, -0.050, 0.020))            # fist back beside his seat
            off = (up * lift + down * hit) / max(1.0, lift + hit)
            P["wR"] = tuple(Vector(P["wR"]) * (1 - away) + off * away)
            P["eoR"] = P["eoR"] + 0.030 * lift + 0.012 * hit
            w_up, w_hit = Vector((-0.42, -0.26, 0.87)), Vector((-0.93, 0.20, -0.30))     # upright beside him; laid back along the quarters
            bounce = sstep(0.70, 0.78, u) * (1 - sstep(0.78, 0.95, u))
            P["wdir"] = tuple((w_up * (lift * (1 - hit)) + (w_hit + Vector((0, 0, 0.22 * bounce))) * hit) / max(1e-6, lift * (1 - hit) + hit))
            P["wmix"] = max(lift, hit)
            P["cy"] = P["cy"] - 9.0 * lift - 15.0 * hit       # his shoulders open towards the stick
            P["cr"] = P["cr"] + 4.0 * hit
            P["dy"] = P["dy"] + 7.0 * lift + 11.0 * hit       # but he keeps looking where he is going
            P["wL"] = tuple(Vector(P["wL"]) + NECK * (0.006 * away))   # the rein hand takes both reins a touch shorter
        give(P, k_); set_pose(P); key_all(f)
def give(P, k_, back=0.0):
    """(v5) The rider travels level while the horse rises, sinks, surges and rocks under him: his seat gives against
    the saddle's own movement (measured on the owner's film: the rider's helmet rose and fell 2 cm through the stride
    while the saddle under him rose and fell 16)."""
    if not RIDER5: return
    # (owner, 1 Dec, 22:27: "The jockey movement is also created a loss of smoothness between the edges ... jagged edges
    # where there are colours meeting".) Moving or tipping his seat sheared the narrow band where his breeches meet
    # the saddle and cloth. His seat and hips now move exactly as they always did; only his back (from the chest up)
    # and his arms do the new work. (R_HINGE=1: the old experiment with a lifting seat.)
    # (owner, 3 Dec: "I also thought we agreed on some slight movement of the jockeys? But to just smooth out the silks
    # at edges", "They're very stationary now".) His seat gives again, as it did when he said "The jockey movement is
    # good" (1 Dec, 22:12), but exactly as then. The stepped edges he saw then (1 Dec, 22:27) were the silks' own, made by the decimation of the detail
    # levels (fixed in section 8), not his seat. R_SEAT=0: his seat held, as 2 Dec.
    if HINGE or SEAT:
        dz_ = -RIDE_GIVE[0] * RIDE_HZ[k_] + (RIDE_GIVE[0] * max(RIDE_HZ) * 0.5 if HINGE else 0.0)
        dx_ = -RIDE_GIVE[1] * RIDE_HX[k_]; dr_ = RIDE_GIVE[2] * RIDE_ROCK[k_]
        if HINGE:
            th_len = math.hypot(TH_H[0] - TH_K[0], TH_H[1] - TH_K[1]); up_ = max(0.1 * th_len, min(TH_H[1] + P["hz"] + dz_ - TH_K[1], 0.98 * th_len))
            dx_ += (TH_K[0] - math.sqrt(th_len ** 2 - up_ ** 2)) - (TH_H[0] + P["hx"] + dx_)
        P["hz"] += dz_; P["hx"] += dx_; P["hp"] += dr_
        D_ = Matrix.Translation(Vector((dx_, 0, dz_))) @ about(J["jky_hips"][0], (0, 1, 0), dr_)
        for sd in ("L", "R"):
            S0 = ARMP[sd][0]; P["w" + sd] = tuple(Vector(P["w" + sd]) + RIDE_HANDS * ((D_ @ S0) - S0))
    # and his back is not held like a board: he folds down over the withers as the horse comes up under him and sits
    # taller as it sinks, so his head travels less than the horse does (on the owner's film the rider's back worked
    # through 8 degrees and his helmet stayed all but level). His back and shoulders do this cleanly; his seat cannot.
    w_ = RIDE_BACK * (0.4 + 0.6 * back) * RIDE_HZ[k_] / max(RIDE_HZ)
    P["cp"] += w_; P["dp"] -= 0.75 * w_
    if SEAT: P["hp"] += 0.35 * w_
    for sd in ("L", "R"):                                 # his hands give half of what his shoulders do, so the elbows work without snatching
        S0 = ARMP[sd][0]; P["w" + sd] = tuple(Vector(P["w" + sd]) + 0.5 * ((about(J["jky_chest"][0], (0, 1, 0), w_) @ S0) - S0))
FLAT_BACK = float(os.environ.get("FLAT_BACK", "16"))       # degrees his back is tipped level while cruising
FLAT_LIFT = float(os.environ.get("FLAT_LIFT", "0.030"))    # how far his seat comes up to do it (model units)
def ride_as_before(name, push, pump, lower, head_drop, flat=0.0):
    """The riding as it was before 13 Nov: the same crouch at every effort, only the push growing.
    flat (owner, 13 Nov, of the no-effort seat: "if you just pulled the jockey's bottom up a bit such his back
    became flat that would be ideal"): his seat lifted off the saddle and his back tipped level, his shoulders,
    hands and head staying where they were."""
    new_action(name)
    for f in range(N + 1):
        ph = f / N
        c = math.cos(2 * math.pi * (ph - PEAK))          # 1 when the head is lowest: hands furthest forward
        P = dict(BASE)
        P["hz"] = -lower - 0.0025 * pump * (1 + math.cos(2 * math.pi * (ph - PEAK - 0.08)))
        P["hx"] = 0.003 * pump * c
        P["hp"] = 2.0 * pump * c * PUMP5
        P["cp"] = 4.0 * lower / 0.006 + 5.0 * pump * c * PUMP5     # the back pumps with the push
        P["dp"] = -0.7 * P["cp"] + head_drop              # head kept looking forward
        hand = NECK * (push * c) + Vector((0, 0, -0.004 * pump * (1 - c)))
        P["wL"] = tuple(hand); P["wR"] = tuple(hand)
        P["eoL"] = P["eoR"] = 0.006 * pump * (1 - c)
        if flat:
            P["hz"] += FLAT_LIFT * flat; P["hp"] += FLAT_BACK * flat; P["dp"] -= 0.85 * FLAT_BACK * flat
        give(P, f % N, back=max(0.0, 1.0 - 0.5 * pump)); set_pose(P); key_all(f)
# Owner, 13 Nov (midday), on the film: "the previous horse and jockey shape were better"; asked which, he chose the
# jockey back as he was and the new gallop kept. So the jockey's seat and riding are as before ("before"); the
# tall-then-low seat he had asked for overnight is kept here, switched off ("story"), in case it is wanted again.
JOCKEY_SEAT = os.environ.get("JOCKEY_SEAT", "before")
def ride_clips():
    if JOCKEY_SEAT == "story":
        # tall and still in his irons while the horse just gallops, then down low and flat as he asks for an
        # effort, lowest of all in a drive
        ride("ride_quiet", push=0.006, pump=0.2, lower=0.0, head_drop=0.0, float_=0.6, rock=0.0, tall=1.0)
        ride("ride_push", push=0.030, pump=1.0, lower=0.006, head_drop=-2.0, float_=0.35, rock=2.2)
        ride("ride_drive", push=0.050, pump=1.9, lower=0.012, head_drop=-5.0, float_=0.2, rock=4.0)
        ride("ride_whip", push=0.042, pump=1.7, lower=0.011, head_drop=-4.0, float_=0.2, rock=3.0, whip=True, strides=2)
        return
    ride_as_before("ride_quiet", push=0.004, pump=0.2, lower=0.0, head_drop=0.0, flat=1.0)
    ride_as_before("ride_push", push=0.022, pump=1.0, lower=0.003, head_drop=-2.0)
    ride_as_before("ride_drive", push=0.036, pump=1.9, lower=0.006, head_drop=-4.0)
    # the whip keeps its new stroke (up beside him, down onto the quarters, once in two strides), on the old crouch
    ride("ride_whip", push=0.030, pump=1.6, lower=0.006, head_drop=-4.0, whip=True, strides=2)

def ramp_pose(name, P1, bones):
    """A variety pose as a short ramp from the rest pose (frame 0) to the pose (frame N): engines play it
    additively, held at its end, scaled per jockey (see racehorse_v2_rig.json)."""
    new_action(name)
    for f, P in ((0, dict(BASE)), (N, P1)):
        set_pose(P)
        for n in bones:
            pb[n].keyframe_insert("rotation_quaternion", frame=f); pb[n].keyframe_insert("location", frame=f)
JB = ["jky_hips", "jky_chest", "jky_head"] + [n for n in J if n.startswith(("jky_arm", "jky_forearm", "jky_hand"))]
ramp_pose("jky_crouch_low", dict(BASE, hz=-0.006, cp=6.0, dp=-5.0, hp=2.0), JB)
ramp_pose("jky_crouch_high", dict(BASE, hz=0.006, cp=-6.0, dp=5.0, hp=-2.0), JB)
ramp_pose("jky_elbows_out", dict(BASE, eoL=0.03, eoR=0.03), JB)
ramp_pose("jky_hands_long", dict(BASE, wL=tuple(NECK * 0.02), wR=tuple(NECK * 0.02)), JB)
# a look round for dangers (each way), and standing in the irons to pull up after the line
ramp_pose("jky_look_left", dict(BASE, dy=52.0, dr=-6.0, dp=-3.0, cy=13.0, cr=-3.0, cp=-3.0), JB)
ramp_pose("jky_look_right", dict(BASE, dy=-52.0, dr=6.0, dp=-3.0, cy=-13.0, cr=3.0, cp=-3.0), JB)
if JOCKEY_SEAT == "story":            # (the tall seat is already partway up)
    ramp_pose("jky_stand", dict(BASE, hz=0.010, hx=-0.004, hp=-6.0, cp=-12.0, dp=10.0, wL=(-0.016, 0.0, 0.014), wR=(-0.016, 0.0, 0.014), eoL=0.008, eoR=0.008), JB)
else:
    ramp_pose("jky_stand", dict(BASE, hz=0.016, hx=-0.006, hp=-9.0, cp=-17.0, dp=14.0, wL=(-0.030, 0.0, 0.022), wR=(-0.030, 0.0, 0.022), eoL=0.012, eoR=0.012), JB)
# the winner's salute, past the post (owner, 30 Nov: jockeys that ride the race): his whip hand up, punching the air,
# the stick upright; his shoulders open a little towards it. Only the arm, chest and head: the viewer adds it to
# whatever else he is doing (standing in his irons). All of it or none: part-way the arm and stick are not a pose.
SALUTE = [float(x) for x in os.environ.get("SALUTE", "0.030,-0.034,0.100").split(",")]     # the fist from the shoulder (forward, to his left, up)
ramp_pose("jky_salute", dict(BASE, cy=-7.0, cr=3.0, dy=5.0, dp=4.0, wR=tuple((ARMP["R"][0] + Vector(SALUTE)) - ARMP["R"][2]), eoR=0.018,
                             wdir=(-0.22, -0.10, 1.0), wmix=1.0), JB + ["jky_whip"])
for pbn in pb:
    pbn.rotation_quaternion = (1, 0, 0, 0); pbn.location = (0, 0, 0)

# ------------------------------------------------------------------ 6b. the lower legs' skin (30 Nov 2026)
# The model's skin was shared smoothly between the leg bones (half the cannon's points were part pastern or part
# forearm), so a leg bent like a hose instead of at its joints. From the middle of the forearm or gaskin down, each
# point now follows the one bone it lies along, and is shared only within a short band at each joint: knee or hock,
# fetlock, and the hoof's own joint.
def sharpen_legs(ob, bands=(0.016, 0.009, 0.006)):
    gi = {g.name: g.index for g in ob.vertex_groups}
    sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(max((x - a) / (b - a), 0.0), 1.0))
    moved = 0
    for pre in ("tripo::0_Left_Limb_", "tripo::0_Right_Limb_", "tripo::1_Left_Limb_", "tripo::1_Right_Limb_"):
        J = [arm.data.bones[pre + str(k)].head_local.copy() for k in range(5)] + [arm.data.bones[pre + "4"].tail_local.copy()]
        d = [(J[k + 1] - J[k]).normalized() for k in range(5)]
        ax = {j: (d[j - 1] + d[j]).normalized() for j in (2, 3, 4)}
        idx = [gi[pre + str(k)] for k in range(5)]
        for v in ob.data.vertices:
            w = {g.group: g.weight for g in v.groups}
            W = sum(w.get(idx[k], 0.0) for k in range(1, 5))
            if W < 0.02: continue
            P = ob.matrix_world @ v.co
            s2, s3, s4 = (sm(-bands[j - 2], bands[j - 2], (P - J[j]).dot(ax[j])) for j in (2, 3, 4))
            new = (W * (1 - s2), W * s2 * (1 - s3), W * s2 * s3 * (1 - s4), W * s2 * s3 * s4)
            for k in range(1, 5):
                if abs(new[k - 1] - w.get(idx[k], 0.0)) > 0.02: moved += 1
                if new[k - 1] > 1e-4: ob.vertex_groups[idx[k]].add([v.index], new[k - 1], "REPLACE")
                elif idx[k] in w: ob.vertex_groups[idx[k]].remove([v.index])
    print("lower legs' skin: %d weights changed" % moved)
if os.environ.get("LEGSKIN", "1") == "1": sharpen_legs(obj)

# ------------------------------------------------------------------ 7. the horse: a better gallop and variety poses
def rot_about(pbn, axis, deg):
    rest = pbn.bone.matrix_local.to_quaternion()
    return rest.inverted() @ Quaternion(Vector(axis).normalized(), math.radians(deg)) @ rest
TAILB = ["bone_%d" % k for k in range(34, 41)]
NECKB = ["tripo::Spine_7", "tripo::Spine_8", "tripo::Head_0", "tripo::Head_1", "tripo::Head_2", "tripo::Head_3"]
BACKB = ["tripo::Spine_0", "tripo::Spine_1", "tripo::Spine_2", "tripo::Spine_3"]
# (owner, 1 Dec 2026, 22:09, of the v5 motion live in a race: "these horses move so weird. I preferred the old ones.
# Just rewind ... The new colours and detailing is good but the motion is horrible they looked deformed".) The default
# is the old motion again (v4, as live on 30 Nov). v5 is kept for reference only: GALLOP=v5.
GALLOP = os.environ.get("GALLOP", "v4")                 # (30 Nov 2026) v4: the legs drawn afresh (gallop_legs.py); v3: the generated clip repaired; v2: as it was
E_Q = [float(x) for x in os.environ.get("G_QUARTERS", "0.415,0.30").split(",")]
V3 = GALLOP in ("v3", "v4", "v5"); V4 = GALLOP in ("v4", "v5"); V5 = GALLOP == "v5"   # (1 Dec 2026) v5: the whole horse and its rider moving as a real pair does (gallop_head.py, GB_BOB, the rider's give)
# (v4) The quarters' skin. The thigh bone now swings about the horse's own hip joint (gallop_legs.py: GL_HIP), up under
# the croup, so skin that follows it rigidly is carried a long way: with the leg out behind, the rump went square.
# From the stifle's height up to the croup the skin is now shared between the thigh and the pelvis, all thigh at the
# bottom and all pelvis at the top, so the quarters keep their round shape while the leg works under them.
def soften_quarters(ob, top=E_Q[0], bottom=E_Q[1]):
    gi = {g.name: g.index for g in ob.vertex_groups}
    root = ob.vertex_groups["tripo::Root"]
    moved = 0
    for pre in ("tripo::1_Left_Limb_", "tripo::1_Right_Limb_"):
        g0 = ob.vertex_groups[pre + "0"]
        for v in ob.data.vertices:
            w = {g.group: g.weight for g in v.groups}
            w0 = w.get(g0.index, 0.0)
            if w0 < 1e-4: continue
            z = (ob.matrix_world @ v.co).z
            t = min(max((top - z) / (top - bottom), 0.0), 1.0); t = t * t * (3 - 2 * t)      # the thigh's share at this height
            if t > 0.999: continue
            g0.add([v.index], w0 * t, "REPLACE"); root.add([v.index], w.get(root.index, 0.0) + w0 * (1 - t), "REPLACE")
            moved += 1
    print("quarters' skin: %d points shared with the pelvis" % moved)
if V4: soften_quarters(obj)

def ease_flank(ob, rounds=int(os.environ.get("G_FLANK", 14)), x0=-0.235, x1=-0.035, z0=0.20, z1=0.445, ymin=0.02, zones=("coat",), what="flank"):
    """(1 Dec 2026, from close stills of the time in the air) As a hind leg comes forward its thigh rode over the flank
    as a hard-edged pleat behind the saddle cloth: the skin there changed from 'all thigh' to 'all body' across one
    row of points. The weights are eased across the flank (each point takes its neighbours' average, several times
    over), so the skin stretches between the two instead of folding. The horse's coat only, the sides only."""
    me_ = ob.data; n = len(me_.vertices); G = len(ob.vertex_groups)
    co_ = np.array([v.co[:] for v in me_.vertices]); tackv = np.zeros(n, bool)
    for p in me_.polygons:
        if FACE_ZONE[p.index] not in zones:
            for v in p.vertices: tackv[v] = True
    sm_ = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    x, y, z = co_.T
    m = sm_((x - x0) / 0.03) * sm_((x1 - x) / 0.03) * sm_((z - z0) / 0.03) * sm_((z1 - z) / 0.03) * (sm_((np.abs(y) - ymin) / 0.02) if ymin is not None else 1.0) * (~tackv)
    zone = np.where(m > 0.01)[0]; ring = set(zone.tolist())
    nb = {int(i): [] for i in zone}
    for e in me_.edges:
        a_, b_ = e.vertices
        if a_ in nb and not tackv[b_]: nb[a_].append(b_)
        if b_ in nb and not tackv[a_]: nb[b_].append(a_)
    for i in list(nb): ring.update(nb[i])
    ring = sorted(ring); idx = {v: k for k, v in enumerate(ring)}
    Wm = np.zeros((len(ring), G))
    for v in ring:
        for g in me_.vertices[v].groups: Wm[idx[v], g.group] = g.weight
    rows = np.array([idx[i] for i in zone]); nbi = [np.array([idx[j] for j in nb[int(i)]]) for i in zone]; lam = (0.6 * m[zone])[:, None]
    for it in range(rounds):
        avg = np.stack([Wm[j].mean(0) if len(j) else Wm[r] for r, j in zip(rows, nbi)])
        Wm[rows] = Wm[rows] * (1 - lam) + avg * lam
    Wm[rows] /= np.maximum(Wm[rows].sum(1, keepdims=True), 1e-9)
    groups = list(ob.vertex_groups)
    for r, v in zip(rows, zone):
        for g in groups:
            w_ = float(Wm[r, g.index])
            if w_ > 0.004: g.add([int(v)], w_, "REPLACE")
            else:
                try: g.remove([int(v)])
                except RuntimeError: pass
    print("%s eased: %d points" % (what, len(zone)))
if V5 and float(os.environ.get("G_FLANK", 14)) > 0: ease_flank(obj)
# (1 Dec 2026, 22:40) Under the root of the tail a single row of faces joined the tail's hair to the skin between the
# quarters; as the tail lifted they were drawn out into a dark strand hanging below it. The weights are eased there
# so the stretch is shared by the skin around and no strand shows.
if float(os.environ.get("G_DOCK", 10)) > 0: ease_flank(obj, rounds=int(float(os.environ.get("G_DOCK", 10))), x0=-0.32, x1=-0.17, z0=0.27, z1=0.43, ymin=None, zones=("coat", "points"), what="under the tail")

def horse_clip(src, name, nod, neck_low, tail_lift, tail_swing, reach, back=1.6, bob=0.0, tail_phase=0.30, nod_peak=None):
    act = bpy.data.actions[src].copy(); act.name = name; act.use_fake_user = True
    arm.animation_data.action = act
    for f in range(N + 1):
        scene.frame_set(f)
        ph = f / N
        c = math.cos(2 * math.pi * (ph - (PEAK if nod_peak is None else nod_peak)))
        rots = {}
        for k, bn in enumerate(NECKB):                         # head and neck: a fuller nod, carried a little lower
            w = (0.6, 0.8, 1.0, 1.0, -0.6, -0.9)[k]
            rots[bn] = rots.get(bn, 0) + nod * w * c + neck_low * (0.8, 0.8, 0.6, 0.4, -0.4, -0.6)[k]
        for k, bn in enumerate(BACKB):                         # weight through the back: the loin flexes with the hind legs
            rots[bn] = rots.get(bn, 0) + back * math.sin(2 * math.pi * (ph - 0.62)) * (0.5 + 0.5 * k / 3)
        for bn, deg in rots.items():
            p_ = arm.pose.bones[bn]
            p_.rotation_quaternion = p_.rotation_quaternion @ rot_about(p_, (0, 1, 0), deg)
            p_.keyframe_insert("rotation_quaternion", frame=f)
        if bob:                                                # the whole horse rises through the time in the air and sinks onto its fore legs
            r_ = arm.pose.bones["tripo::Root"]
            r_.matrix = Matrix.Translation((0, 0, bob * math.cos(2 * math.pi * (ph - 0.40)))) @ r_.matrix
            bpy.context.view_layer.update()
            r_.keyframe_insert("location", frame=f)
        for bn, land in (("tripo::0_Right_Limb_0", 0.06), ("tripo::0_Left_Limb_0", 0.94)):   # fore legs reach further out
            sw = (((ph - land) % 1.0) - 0.25) / 0.75                  # 0..1 through the swing (rebuild_gallop.py's footfall)
            wwin = math.sin(math.pi * min(max((sw - 0.45) / 0.5, 0.0), 1.0)) ** 2 if sw > 0 else 0.0
            if wwin > 0:
                p_ = arm.pose.bones[bn]
                p_.rotation_quaternion = p_.rotation_quaternion @ rot_about(p_, (0, 1, 0), -reach * wwin)
                p_.keyframe_insert("rotation_quaternion", frame=f)
        for k, bn in enumerate(TAILB):                         # tail: carried up off the quarters, swinging behind the stride
            lag = 0.07 * k
            up = tail_lift * (1.0 if k < 2 else 0.35) + tail_swing * (0.4 + 0.25 * k) * math.sin(2 * math.pi * (ph - tail_phase - lag))
            # (owner, 3 Dec: the tails "wagging like a dog", still so after the live sway in horse-life.js was taken out:
            # this was the wag, a sideways swing once a stride, adding up down the bones) TAIL_SWAY 0: none
            sway = E("TAIL_SWAY", 0.0) * (0.3 + 0.2 * k) * math.sin(2 * math.pi * (ph * 1.0 - 0.1 - lag))
            p_ = arm.pose.bones[bn]
            p_.rotation_quaternion = p_.rotation_quaternion @ rot_about(p_, (0, 1, 0), up) @ rot_about(p_, (0, 0, 1), sway)
            p_.keyframe_insert("rotation_quaternion", frame=f)
    return act
E = lambda k, d: float(os.environ.get(k, d))
if V5:
    # the old smooth nod (a little less of it, as the body under it now rises and falls); the tail is carried lower, streaming behind
    # as the real horse's does, and swings sooner (the real tail lags the croup: highest as the hind feet land, lowest
    # as the fore legs throw the body up)
    horse_clip("gallop", "gallop_v2", nod=E("G_NOD", 2.6), neck_low=E("G_NECK", 5.5), tail_lift=E("G_TAILUP", -6.0), tail_swing=E("G_TAILWAVE", 6.0), reach=0.0, back=E("G_BACK", 1.2), bob=0.0, tail_phase=E("G_TAILPH", 0.18), nod_peak=E("G_NODPH", 0.02))
    horse_clip("gallop_drive", "gallop_v2_drive", nod=E("G_NOD", 2.6) + 0.9, neck_low=E("G_NECK", 5.5) + 2.0, tail_lift=E("G_TAILUP", -6.0) + 2.0, tail_swing=E("G_TAILWAVE", 6.0) + 2.0, reach=0.0, back=E("G_BACK", 1.2) + 0.3, bob=0.0, tail_phase=E("G_TAILPH", 0.18), nod_peak=E("G_NODPH", 0.02))
elif V4:
    # carried lower and reaching, a deeper nod; the back held nearly level
    # (G_TAILUP4: how high the tail is carried; owner's film of a galloping chestnut, 1 Dec 22:34: it streams out level)
    # (owner, 3 Dec 22:56: "the horses heads are coming too far down and legs are not quite extending far enough") the
    # head carried higher and nodding less (G_NECK 5.5 -> 4.0, G_NOD 3.4 -> 3.0; "very minor"), and the fore legs reaching a little further
    # out before they land (G_REACH 0 -> 3 degrees, the drive 1 more)
    horse_clip("gallop", "gallop_v2", nod=E("G_NOD", 3.0), neck_low=E("G_NECK", 4.0), tail_lift=E("G_TAILUP4", 1.0), tail_swing=E("G_TAILWAVE", 6.0), reach=E("G_REACH", 3.0), back=E("G_BACK", 0.8), bob=0.0)
    horse_clip("gallop_drive", "gallop_v2_drive", nod=E("G_NOD", 3.0) + 0.9, neck_low=E("G_NECK", 4.0) + 2.0, tail_lift=E("G_TAILUP4", 1.0) + 1.0, tail_swing=E("G_TAILWAVE", 6.0) + 2.0, reach=E("G_REACH", 3.0) + 1.0, back=E("G_BACK", 0.8) + 0.3, bob=0.0)
elif V3:
    # carried lower and reaching, a deeper nod, more flex through the loin, a little rise and fall
    horse_clip("gallop", "gallop_v2", nod=E("G_NOD", 3.4), neck_low=E("G_NECK", 5.5), tail_lift=9.0, tail_swing=4.0, reach=7.0, back=E("G_BACK", 2.0), bob=E("G_BOB", 0.004))
    horse_clip("gallop_drive", "gallop_v2_drive", nod=E("G_NOD", 3.4) + 0.9, neck_low=E("G_NECK", 5.5) + 2.0, tail_lift=12.0, tail_swing=6.0, reach=9.0, back=E("G_BACK", 2.0) + 0.6, bob=E("G_BOB", 0.004))
else:
    horse_clip("gallop", "gallop_v2", nod=2.2, neck_low=0.0, tail_lift=9.0, tail_swing=4.0, reach=7.0)
    horse_clip("gallop_drive", "gallop_v2_drive", nod=3.0, neck_low=2.0, tail_lift=12.0, tail_swing=6.0, reach=9.0)
# The body's rocking put in step with the legs, and every hoof planted (see gallop_balance.py: the horse no longer
# looks to be tipping onto its front). Under pressure it runs a little flatter and rocks a little more.
exec(open(os.path.join(ROOT, "tools/blender/gallop_balance.py")).read())
if V3 and not V4: GB_WARP.update({"F": E("G_WARP_F", 0.4), "H": E("G_WARP_H", 0.45)})
if V5:
    # the body's rise and fall and its rocking, as measured on the real horse (GB_BOB, GB_PITCH_V5)
    rebalance(bpy.data.actions["gallop_v2"], level=E("G_LEVEL", 1.5), swing=E("G_SWING", 3.6), rise=E("G_RISE", 0.0), lift=E("G_LIFT", 0.02), bob=E("G_BOB5", 0.038), keys=GB_PITCH_V5)
    rebalance(bpy.data.actions["gallop_v2_drive"], level=E("G_LEVEL", 1.5) - 0.4, swing=E("G_SWING", 3.6) + 0.4, rise=E("G_RISE", 0.0), lift=E("G_LIFT", 0.02), bob=E("G_BOB5", 0.038), keys=GB_PITCH_V5)
else:
    rebalance(bpy.data.actions["gallop_v2"], level=E("G_LEVEL", 1.5), swing=E("G_SWING", 2.8), rise=E("G_RISE", 0.6) if V4 else 1.0, lift=E("G_LIFT", 0.02) if V4 else 0.0)
    rebalance(bpy.data.actions["gallop_v2_drive"], level=E("G_LEVEL", 1.5) - 0.4, swing=E("G_SWING", 2.8) + 0.5, rise=E("G_RISE", 0.6) if V4 else 1.0, lift=E("G_LIFT", 0.02) if V4 else 0.0)
if V4:
    # the legs drawn afresh from the horse's anatomy (owner, 30 Nov: "the feet / lower legs look spaghetti")
    exec(open(os.path.join(ROOT, "tools/blender/gallop_legs.py")).read())
    for k_, v_ in os.environ.items():
        if k_.startswith("GLX_"): exec(v_)                # checking aid: GLX_1="GL_CLEAR = 0.02" and the like
    for a_, more in (("gallop_v2", 0.0), ("gallop_v2_drive", 1.0)):
        gallop_pelvis(bpy.data.actions[a_], amp=E("G_TUCK", 5.0) + more, tail=E("G_TAIL", 1.3))
        gallop_legs(bpy.data.actions[a_])
    # (owner, 1 Dec, 11:52: "the nodding of the head is too jolty. The older nodding was better": the solved head and its
    # sudden reach are switched off, and the old smooth nod is back in horse_clip, timed to the body's own rise and fall)
    if V5 and E("G_HEAD", 0):
        # the head and neck: riding level with the saddle, reaching as the fore legs reach; under pressure carried
        # lower and further out (owner, 1 Dec: "the extension of the neck increases with the speed")
        exec(open(os.path.join(ROOT, "tools/blender/gallop_head.py")).read())
        gallop_head(bpy.data.actions["gallop_v2"], reach=E("G_REACH", 0.040), lift=E("G_HLIFT", 0.004), tuck=E("G_TUCK5", 5.5), fwd=E("G_HFWD", 0.022), low=E("G_HLOW", 0.012), nose=E("G_NOSE", 4.0))
        gallop_head(bpy.data.actions["gallop_v2_drive"], reach=E("G_REACH", 0.040) + 0.010, lift=E("G_HLIFT", 0.004), tuck=E("G_TUCK5", 5.5), fwd=E("G_HFWD", 0.022) + E("G_DFWD", 0.018), low=E("G_HLOW", 0.012) + E("G_DLOW", 0.022), nose=E("G_NOSE", 4.0) + E("G_DNOSE", 4.0))
elif V3:
    for a_ in ("gallop_v2", "gallop_v2_drive"):
        gb_refine(bpy.data.actions[a_], point=E("G_POINT", 14.0))
# What the jockey sits on: his saddle's rise and fall and the back's rocking through the stride (about their
# means), read from the gallop. The riding clips give against them.
arm.animation_data.action = bpy.data.actions["gallop_v2"]
_z, _r = [], []
for f in range(N):
    scene.frame_set(f)
    m_ = arm.pose.bones["tripo::Spine_4"].matrix
    d_ = m_.to_3x3() @ Vector((0, 1, 0))
    _z.append(m_.translation.z); _r.append(math.degrees(math.atan2(d_.z, d_.x)))
RIDE_BOB = [z_ - sum(_z) / N for z_ in _z]; RIDE_ROCK = [r_ - sum(_r) / N for r_ in _r]
# (v5) where his seat would be carried if he sat like a sack: the riding clips give against it (give())
_hx, _hz = [], []
for f in range(N):
    scene.frame_set(f)
    q_ = arm.pose.bones["tripo::Spine_4"].matrix @ arm.data.bones["tripo::Spine_4"].matrix_local.inverted() @ Vector(J["jky_hips"][0])
    _hx.append(q_.x); _hz.append(q_.z)
RIDE_HX = [v - sum(_hx) / N for v in _hx]; RIDE_HZ = [v - sum(_hz) / N for v in _hz]
RIDE_GIVE = (E("R_GIVEZ", 0.4 if HINGE else 0.12), E("R_GIVEX", 0.3 if HINGE else 0.12), E("R_GIVER", 0.8)); RIDE_BACK = E("R_BACK", 4.0); RIDE_HANDS = E("R_HANDS", 0.8)
print("seat: carried %.3f up and down, %.3f to and fro" % (max(RIDE_HZ) - min(RIDE_HZ), max(RIDE_HX) - min(RIDE_HX)))
print("saddle: rise and fall %.3f, rocking %.1f degrees" % (max(RIDE_BOB) - min(RIDE_BOB), max(RIDE_ROCK) - min(RIDE_ROCK)))
arm.animation_data.action = None
for pbn in pb:
    pbn.rotation_quaternion = (1, 0, 0, 0); pbn.location = (0, 0, 0)
bpy.context.view_layer.update()
ride_clips()
for pbn in pb:
    pbn.rotation_quaternion = (1, 0, 0, 0); pbn.location = (0, 0, 0)
def horse_ramp(name, degs):
    new_action(name)
    for f, s_ in ((0, 0.0), (N, 1.0)):
        for bn, d in degs.items():
            p_ = arm.pose.bones[bn]
            p_.rotation_quaternion = rot_about(p_, (0, 1, 0), d * s_)
            p_.keyframe_insert("rotation_quaternion", frame=f)
    for bn in degs:
        arm.pose.bones[bn].rotation_quaternion = (1, 0, 0, 0)
horse_ramp("horse_head_high", {"tripo::Spine_7": -4, "tripo::Spine_8": -5, "tripo::Head_0": -4, "tripo::Head_2": 3, "tripo::Head_3": 4})
horse_ramp("horse_head_low", {"tripo::Spine_7": 4, "tripo::Spine_8": 5, "tripo::Head_0": 4, "tripo::Head_2": -3, "tripo::Head_3": -4})
# (1 Dec 2026, 22:50: in a race the high-tailed horses flew their tails like flags, 50 degrees up; the film's horse streams its tail level)
horse_ramp("horse_tail_high", {"bone_34": E("G_TAILVAR", 5), "bone_35": 2, "bone_36": 1})
for name in ("gallop", "gallop_drive"):                   # v2 has its own; v1's stay in v1
    bpy.data.actions.remove(bpy.data.actions[name])
arm.animation_data.action = bpy.data.actions["gallop_v2"]
scene.frame_set(0)
if STOP == "rig":
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND); print("saved rig check", OUT_BLEND); raise SystemExit

# ------------------------------------------------------------------ 8. detail levels
arm.animation_data.action = None
for pbn in arm.pose.bones:
    pbn.rotation_quaternion = (1, 0, 0, 0); pbn.location = (0, 0, 0)
arm.data.pose_position = "REST"
# (1 Dec 2026) the shape drawn towards a racehorse's: longer face, belly tucked up, finer legs (conformation.py). SHAPE=0: as it was.
if os.environ.get("SHAPE", "1") != "0":
    bpy.context.view_layer.update()
    exec(open(os.path.join(ROOT, "tools/blender/conformation.py")).read())
def lod_copy(name):
    o = obj.copy(); o.data = obj.data.copy(); o.name = name; o.data.name = name
    scene.collection.objects.link(o); return o
def apply_first(o, mod):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
        bpy.ops.object.modifier_apply(modifier=mod.name)
# (owner, 3 Dec, of the jockey film: "is he now clashing heads with the horse?") He was, and had been in the live game
# too: the model has his chin and goggles resting in the mane, and through a stride his head comes within 2-5 mm of it
# at every effort. A galloping horse's mane lies flat along the crest, so the hair under his head is laid down to
# MANE_CLEAR below the lowest point of his head (smoothly, over MANE_R round it), never into the neck itself.
# MANE_CLEAR=0: as before.
MANE_CLEAR = float(os.environ.get("MANE_CLEAR", "0.025"))
if MANE_CLEAR > 0:
    _me = obj.data; _n = len(_me.vertices)
    _ca = _me.color_attributes["Color"]; _vc = np.zeros((_n, 4)); _ct = np.zeros(_n)
    if _ca.domain == "CORNER":
        for _l in _me.loops: _vc[_l.vertex_index] += _ca.data[_l.index].color[:]; _ct[_l.vertex_index] += 1
        _vc /= np.maximum(_ct, 1)[:, None]
    else: _vc = np.array([c.color[:] for c in _ca.data])
    _gn = {g.index: g.name for g in obj.vertex_groups}
    _top = lambda v: _gn[max(v.groups, key=lambda g: g.weight).group] if v.groups else ""
    _P = np.array([v.co[:] for v in _me.vertices])
    _jk = np.array([_top(v).startswith("jky") for v in _me.vertices])
    _hd = np.array([any(_gn[g.group] == "jky_head" and g.weight > 0.5 for g in v.groups) for v in _me.vertices])
    _si = [k for k, m_ in enumerate(_me.materials) if m_ is mat_silk][0]; _sv = np.zeros(_n, bool)
    for p_ in _me.polygons:
        if p_.material_index == _si: _sv[list(p_.vertices)] = True
    _mane = ~_jk & ~_sv & (_vc[:, 1] > 0.6) & (_vc[:, 0] < 0.4)
    _coat = ~_jk & ~_sv & (_vc[:, 0] > 0.6)
    H = _P[_hd]; MANE_R = float(os.environ.get("MANE_R", "0.05"))
    _moved = 0
    for i in np.nonzero(_mane)[0]:
        x, y, z = _P[i]
        dh = np.hypot(H[:, 0] - x, H[:, 1] - y)
        near = dh < MANE_R
        if not near.any(): continue
        floor = H[near, 2].min() - MANE_CLEAR
        if z <= floor: continue
        cn = _coat & (np.hypot(_P[:, 0] - x, _P[:, 1] - y) < 0.008)
        neck = _P[cn, 2].max() + 0.0015 if cn.any() else floor
        fall = 1.0 - min(1.0, dh.min() / MANE_R) ** 2
        _P[i, 2] = z - fall * (z - max(floor, neck)); _moved += 1
    for i in np.nonzero(_mane)[0]: _me.vertices[i].co.z = _P[i, 2]
    print("mane laid down under his head: %d hairs' points" % _moved)
# (owner, 3 Dec: jagged edges where the silks' colours meet, "the arms and shoulders in particular … even in higher
# quality".) The silks were laid out with care in 4a, then each detail level's decimation collapsed their triangles
# anyway, dragging the layout with them: a stripe's or a hoop's edge came out stepped. The jockey's silks are now kept
# out of the close and race levels' decimation (vertex group "keep_silks"), and those levels' ratios raised so the horse
# keeps the triangles it had (the far level, a few pixels tall, as before); KEEP_SILKS=0 decimates them as before.
KEEP_SILKS = os.environ.get("KEEP_SILKS", "0") == "1"   # (tried 3 Dec: no clear gain, lumpier shoulders; off)
if KEEP_SILKS:
    _si = [k for k, m_ in enumerate(obj.data.materials) if m_ is mat_silk][0]
    _vg = obj.vertex_groups.new(name="keep_silks")
    _vg.add(sorted({v for p_ in obj.data.polygons if p_.material_index == _si for v in p_.vertices}), 1.0, "REPLACE")
def keep(m_):
    if KEEP_SILKS: m_.vertex_group = "keep_silks"; m_.invert_vertex_group = True; m_.vertex_group_factor = 1.0
close = lod_copy("racehorse_v2_close")
m = close.modifiers.new("smooth", "SUBSURF"); m.levels = 1; m.render_levels = 1; m.uv_smooth = "PRESERVE_BOUNDARIES"; m.quality = 3
apply_first(close, m)
m = close.modifiers.new("lighten", "DECIMATE"); m.decimate_type = "COLLAPSE"; m.ratio = float(os.environ.get("CLOSE_RATIO", "0.421" if KEEP_SILKS else "0.36")); m.use_collapse_triangulate = True; keep(m)
apply_first(close, m)
far = lod_copy("racehorse_v2_far")
m = far.modifiers.new("lighten", "DECIMATE"); m.decimate_type = "COLLAPSE"; m.ratio = float(os.environ.get("FAR_RATIO", "0.33")); m.use_collapse_triangulate = True
apply_first(far, m)
mt = obj.modifiers.new("tri", "TRIANGULATE"); apply_first(obj, mt)
# the race level: a little lighter than v1's horse, which it replaces in a full field
m = obj.modifiers.new("lighten", "DECIMATE"); m.decimate_type = "COLLAPSE"; m.ratio = float(os.environ.get("RACE_RATIO", "0.886" if KEEP_SILKS else "0.86")); m.use_collapse_triangulate = True; keep(m)
apply_first(obj, m)
arm.data.pose_position = "POSE"
LOD_OBJECTS = [close, obj, far]
for o_ in LOD_OBJECTS:                                   # the helper group is not for export
    if "keep_silks" in o_.vertex_groups: o_.vertex_groups.remove(o_.vertex_groups["keep_silks"])
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in LOD_OBJECTS}
print("detail levels (triangles):", tris)

# ------------------------------------------------------------------ rig notes for engines
rig = {
    "about": "racehorse_v2: how to play the clips. Every clip is one stride (0.48 s) unless noted; play them together and in step. Scale playback by speed / 14.6 m/s (model scaled x3).",
    "detailLevels": {"racehorse_v2_close": "within about 25 m of the camera (or the horse fills a quarter of the screen)", "racehorse_v2": "the race view", "racehorse_v2_far": "beyond about 80 m"},
    "triangles": tris,
    "horse": {"gallop_v2": "normal galloping (rebalanced 13 Nov: forehand up as the hind legs push, hooves planted at 14.6 m/s)", "gallop_v2_drive": "under pressure: neck lower, deeper nod, tail higher, a little flatter; blend in a beat after the jockey asks",
              "walk": "walking / standing in the stalls (from v1)"},
    "jockey": {"ride_quiet": "effort 0: sitting still, hands on the neck", "ride_push": "effort 1: hands and heels, arms pushing with the stride, back pumping",
               "ride_drive": "effort 2: the same, bigger and lower", "ride_whip": "effort 3, TWO strides (0.96 s): a stroke with the stick in his right hand in the first stride, both hands pushing through the second"},
    "effort": "timeline effort 0..3. Weights: quiet = max(0, 1 - e); push = max(0, 1 - |e - 1|); drive = max(0, 1 - |e - 2|); whip = max(0, e - 2). The horse: gallop_v2_drive = min(1, e / 2) of a copy of e delayed about 0.4 s.",
    "variety": {
        "additive": "ramp clips: rest at the start, the pose at the end. Play additively, held at the end, weight 0..1, chosen once per runner from its seed.",
        "jky_crouch_low": [0, 1], "jky_crouch_high": [0, 1], "jky_elbows_out": [0, 1], "jky_hands_long": [0, 1],
        "horse_head_high": [0, 1], "horse_head_low": [0, 1], "horse_tail_high": [0, 1],
        "stride": "cadence x0.95..1.05 per horse; the jockey's clips run 0..0.04 s off the horse's stride per jockey",
    },
    "moments": {
        "additive": "ramp clips like the variety poses, but faded in and out by the viewer rather than held",
        "jky_look_left": "a look round over his left shoulder (about 1.5 s: round, hold, back), now and then while he sits quietly", "jky_look_right": "the same, to his right",
        "jky_stand": "standing in his irons to pull up, once past the post",
        "jky_salute": "the winner's salute, past the post: his whip hand punching the air (play at weight 1; fade in over about 0.4 s)",
    },
    "colours": "main material: vertex colour R = coat, G = points (mane, tail, lower legs), B = jockey's skin. Multiply the grey texture's light and shade by the chosen colour inside each. Silks material: the owner's v2 silks texture times the vertex colour (fabric creases).",
}
json.dump(rig, open(OUT_RIG, "w"), indent=1)

# ------------------------------------------------------------------ 9. export
def export(path, images=True):
    bpy.ops.object.select_all(action="DESELECT")
    for o in (arm,) + tuple(LOD_OBJECTS):
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_frame_step=1, export_anim_single_armature=True, export_def_bones=False,
        export_skins=True, export_morph=False, export_yup=True,
        export_image_format="AUTO" if images else "NONE",
        export_vertex_color="ACTIVE", export_apply=False)
    print("exported", path, "%.2f MB" % (os.path.getsize(path) / 1e6))


def finish():
    # the silks material shows the five-zone test in the stand-alone model; engines swap in the owner's silks
    zimg = bpy.data.images.load(os.path.join(ROOT, "silks/textures-v2/zones.png"))
    zimg.name = "silks_v2_zones"
    for n in mat_silk.node_tree.nodes:
        if n.type == "TEX_IMAGE":
            n.image = zimg
    zimg.pack()
    bimg = bpy.data.images.load(OUT_TEX)                   # the main texture with the face painted back
    bimg.name = "racehorse_v2_basecolor"
    for n in mat_main.node_tree.nodes:
        if n.type == "TEX_IMAGE" and any(l.to_socket.name == "Base Color" for l in n.outputs[0].links):
            n.image = bimg
    bimg.pack()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
    export(OUT_GLB, images=True)
    web = os.environ.get("WEB_GLB", "/tmp/racehorse_v2_web.glb")
    export(web, images=False)

finish()
