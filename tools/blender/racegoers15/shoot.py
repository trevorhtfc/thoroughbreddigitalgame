COL = {"fig_main": "#3d4f73", "fig_skin": "#d9a27c", "fig_hat": "#37363a", "fig_trim": "#c85f6e", "fig_hair": "#4a3426", "fig_lip": "#a8564c", "fig_frock": "#8fc3e0", "fig_shirt": "#eae6da", "fig_shoe": "#1b1917", "fig_grey": "#6b6d74", "fig_stone": "#cfc4a8", "fig_suit": "#343c4d"}
for n, m in MAT.items():
    k = next((k for k in COL if n.startswith(k)), None)
    if k: m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb(COL[k])
def shoot(path, eye, at, lens, w, h, spp=24):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = spp; sc.cycles.use_denoising = False
    if "gnd" not in bpy.data.objects:
        bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object; g.name = "gnd"; m = bpy.data.materials.new("g"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.45, 0.36, 0.19, 1); g.data.materials.append(m)
        L = bpy.data.lights.new("s", "SUN"); L.energy = 3.6; L.angle = 0.03; L.color = (1, 0.93, 0.82); o = bpy.data.objects.new("s", L); sc.collection.objects.link(o); o.rotation_euler = (0.95, 0.0, -0.75)
        W_ = bpy.data.worlds.new("w"); sc.world = W_; W_.use_nodes = True; W_.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.70, 0.92, 1); W_.node_tree.nodes["Background"].inputs[1].default_value = 0.75
        c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); sc.collection.objects.link(o); sc.camera = o; sc.view_settings.view_transform = "Standard"
    c = sc.camera; c.location = eye; c.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat("-Z", "Y").to_euler(); c.data.lens = lens; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
