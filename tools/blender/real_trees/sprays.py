"""Leafy branches made of real photographed leaves (ambientCG LeafSet, CC0), pictured from above for the race view's trees.

    LEAVES=<folder with LeafSetNNN/2K-JPG> OUT=<folder> python3 sprays.py [cell ...]

Each cell is one branch: a twig dividing, a few hundred leaves folded and tilted, one over another, lit evenly from all
round so each shades those beneath. Two pictures of each: colour, and which way every leaf faces. pack.py puts them together.
"""
import bpy, os, sys, math, random, glob
import numpy as np, cv2
LEAVES, OUT = os.environ["LEAVES"], os.environ["OUT"]; SIZE = int(os.environ.get("SIZE", 640)); os.makedirs(OUT, exist_ok=True)

def leaves_of(name):
    """each leaf's box in the sheet (u0,v0,u1,v1, wide/long), stalk at the bottom"""
    a = cv2.imread(glob.glob(f"{LEAVES}/{name}/2K-JPG/*_Opacity.jpg")[0], 0); n, _, st, _ = cv2.connectedComponentsWithStats((a > 110).astype(np.uint8)); H, W = a.shape
    return [(x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H, w / h) for x, y, w, h, s in st[1:] if s > 6000 and h > w * 0.9]

def material(name, normals):
    m = bpy.data.materials.new(name + ("_n" if normals else "")); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    uv = N("ShaderNodeUVMap"); al = N("ShaderNodeTexImage"); al.image = bpy.data.images.load(glob.glob(f"{LEAVES}/{name}/2K-JPG/*_Opacity.jpg")[0], check_existing=True); al.image.colorspace_settings.name = "Non-Color"; L(uv.outputs[0], al.inputs[0])
    out = N("ShaderNodeOutputMaterial"); mix = N("ShaderNodeMixShader"); tr = N("ShaderNodeBsdfTransparent")
    if normals:
        g = N("ShaderNodeNewGeometry"); fl = N("ShaderNodeVectorMath"); fl.operation = "MULTIPLY_ADD"; fl.inputs[1].default_value = (0.5,) * 3; fl.inputs[2].default_value = (0.5,) * 3; L(g.outputs["Normal"], fl.inputs[0]); e = N("ShaderNodeEmission"); L(fl.outputs[0], e.inputs[0]); body = e
    else:
        c = N("ShaderNodeTexImage"); c.image = bpy.data.images.load(glob.glob(f"{LEAVES}/{name}/2K-JPG/*_Color.jpg")[0], check_existing=True); L(uv.outputs[0], c.inputs[0])
        at = N("ShaderNodeAttribute"); at.attribute_name = "tone"; mul = N("ShaderNodeMixRGB"); mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1; L(c.outputs[0], mul.inputs[1]); L(at.outputs["Color"], mul.inputs[2])
        body = N("ShaderNodeBsdfDiffuse"); L(mul.outputs[0], body.inputs[0])
    st = N("ShaderNodeMath"); st.operation = "GREATER_THAN"; st.inputs[1].default_value = 0.42; L(al.outputs[0], st.inputs[0])
    L(st.outputs[0], mix.inputs[0]); L(tr.outputs[0], mix.inputs[1]); L(body.outputs[0], mix.inputs[2]); L(mix.outputs[0], out.inputs[0]); return m

class Spray:
    def __init__(s, seed, name): s.r = random.Random(seed); s.boxes = leaves_of(name); s.v, s.f, s.uv, s.tone, s.wood = [], [], [], [], []
    def leaf(s, x, y, z, ang, L, tilt=0.6):
        r = s.r; u0, v0, u1, v1, asp = r.choice(s.boxes); w = L * asp; fold, curl, roll, pitch = r.uniform(0.1, 0.42), r.uniform(-0.2, 0.5), r.gauss(0, tilt), r.gauss(-0.12, tilt * 0.6); k = len(s.v); ca, sa = math.cos(ang), math.sin(ang); t = r.uniform(0.58, 1.22); yel = r.uniform(-0.05, 0.09)
        for j in range(4):
            b = j / 3
            for i in range(3):
                a = i / 2 - 0.5; px, py, pz = a * w, b * L, abs(a) * w * 2 * fold * 0.5 - curl * L * b * b * 0.5
                px, pz = px * math.cos(roll) - pz * math.sin(roll), px * math.sin(roll) + pz * math.cos(roll); py, pz = py * math.cos(pitch) - pz * math.sin(pitch), py * math.sin(pitch) + pz * math.cos(pitch)
                s.v.append((x + px * ca + py * sa, y - px * sa + py * ca, z + pz)); s.uv.append((u0 + (u1 - u0) * (a + 0.5), v0 + (v1 - v0) * b)); s.tone.append((t * (1 + yel), t, t * (1 - yel)))
        for j in range(3):
            for i in range(2): o = k + j * 3 + i; s.f.append((o, o + 1, o + 4, o + 3))
    def twig(s, x, y, ang, L, r0, depth, leaf, z=0.0):
        """a twig running at ang (0 = up the picture), its leaves alternate, thickest towards the tip"""
        r = s.r; n = max(3, int(L / 0.021)); pts = [(x, y, z)]; a = ang; bend = r.uniform(-0.5, 0.5)
        for i in range(n):
            a += (bend / n) + r.gauss(0, 0.05); x += math.sin(a) * L / n; y += math.cos(a) * L / n; z += r.gauss(0, 0.004) - 0.0012; pts.append((x, y, z)); t = (i + 1) / n; sd = 1 if i % 2 else -1; sw = 1 if (i // 4) % 2 else -1
            if depth > 0 and t > 0.10 and i % 4 == 0 and t < 0.95: s.twig(x, y, a + sw * r.uniform(0.6, 1.0), L * r.uniform(0.30, 0.62) * (1.05 - 0.5 * t) * (0.75 + 0.5 * math.sin(math.pi * min(1, t * 1.15))), r0 * 0.55, depth - 1, leaf, z + r.uniform(-0.03, 0.03))
            if depth < 2 or t > 0.35:
                for q in range(2 if r.random() < 0.72 else 1): s.leaf(x, y, z + r.uniform(0, 0.03), a + (sd if q == 0 else -sd) * r.uniform(0.45, 1.25), leaf * r.uniform(0.72, 1.15))
        for q in (-0.5, 0.05, 0.55): s.leaf(x, y, z + 0.01, a + q + r.gauss(0, 0.1), leaf * r.uniform(0.8, 1.1))
        s.wood.append((pts, r0))
    def build(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); uvl = me.uv_layers.new(name="UVMap"); idx = np.array([l.vertex_index for l in me.loops]); uvl.data.foreach_set("uv", np.array(s.uv, np.float32)[idx].ravel())
        c = me.color_attributes.new("tone", "FLOAT_COLOR", "POINT"); t = np.ones((len(s.v), 4), np.float32); t[:, :3] = s.tone; c.data.foreach_set("color", t.ravel())
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        cu = bpy.data.curves.new("twigs", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1; cu.bevel_resolution = 1
        for pts, r0 in s.wood:
            sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
            for i, (q, p) in enumerate(zip(sp.points, pts)): q.co = (*p[:2], p[2] - 0.004, 1); q.radius = r0 * (1 - 0.75 * i / (len(pts) - 1))
        w = bpy.data.objects.new("twigs", cu); bpy.context.scene.collection.objects.link(w); return o, w

def branch(seed, name, leaf, spread=1.0):      # a branch from the side: stalk at the bottom of the picture, tip at the top
    s = Spray(seed, name); s.twig(0, 0.01, 0.0, 0.80, 0.0085, 2, leaf)
    for q, a in ((0.02, 0.62), (0.02, -0.66), (0.13, 1.05), (0.15, -1.0)): s.twig(0, q, a * spread, 0.45 + s.r.uniform(-0.05, 0.03), 0.0055, 1, leaf, -0.03)
    return s
def cluster(seed, name, leaf):                 # the end of a bough coming towards you: twigs every way from the middle
    s = Spray(seed, name); n = 10
    for i in range(n): a = i * 2 * math.pi / n + s.r.uniform(-0.25, 0.25); s.twig(0, 0.5, a, s.r.uniform(0.24, 0.45), 0.006, 1, leaf, 0.05 * s.r.random())
    for i in range(6): a = s.r.uniform(0, 6.28); s.twig(0.04 * math.sin(a), 0.5 + 0.04 * math.cos(a), a, s.r.uniform(0.10, 0.2), 0.004, 1, leaf, 0.10)
    return s
CELLS = {"oak_side": lambda: (branch(3, "LeafSet016", 0.056), "LeafSet016"), "oak_end": lambda: (cluster(11, "LeafSet016", 0.055), "LeafSet016"),
         "beech_side": lambda: (branch(5, "LeafSet024", 0.047), "LeafSet024"), "beech_end": lambda: (cluster(12, "LeafSet024", 0.046), "LeafSet024"),
         "maple_side": lambda: (branch(8, "LeafSet010", 0.060), "LeafSet010"), "maple_end": lambda: (cluster(13, "LeafSet010", 0.058), "LeafSet010"),
         "hedge_side": lambda: (branch(9, "LeafSet001", 0.053), "LeafSet001"), "hedge_end": lambda: (cluster(14, "LeafSet001", 0.052), "LeafSet001")}

def main(names):
    for cell in names:
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sp, leafset = CELLS[cell](); o, w = sp.build(cell)
        sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 48; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
        wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); wd.node_tree.nodes["Background"].inputs[1].default_value = 1.0
        cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 1.0; co = bpy.data.objects.new("c", cam); co.location = (0, 0.5, 3); sc.collection.objects.link(co); sc.camera = co
        bark = bpy.data.materials.new("bark"); bark.use_nodes = True; bark.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.12, 0.085, 0.05, 1); bark.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
        for tag, nrm in (("c", False), ("n", True)):
            o.data.materials.clear(); o.data.materials.append(material(leafset, nrm)); w.data.materials.clear()
            if nrm:
                m = bark.copy(); nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (0.5, 0.5, 1, 1); q = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], q.inputs[0]); w.data.materials.append(m)
            else: w.data.materials.append(bark)
            sc.view_settings.view_transform = "Raw" if nrm else "Standard"; sc.cycles.samples = 24 if nrm else 64; sc.render.filepath = f"{OUT}/{cell}_{tag}.png"; bpy.ops.render.render(write_still=True)
        print("SPRAY", cell, len(sp.f) // 6, "leaves", flush=True)
if __name__ == "__main__": main(sys.argv[1:] or list(CELLS))
