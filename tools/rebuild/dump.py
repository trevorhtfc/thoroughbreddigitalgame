# dump.py : the zone-sorted model out of Blender as plain arrays (triangles, zones, bone weights)
import bpy, numpy as np
bpy.ops.wm.open_mainfile(filepath="/home/claude/work/gal/zones.blend")
obj = [o for o in bpy.data.objects if o.type == "MESH" and len(o.data.polygons) > 5000][0]; me = obj.data
me.calc_loop_triangles(); names = [m.name[2:] for m in me.materials]
co = np.array([v.co[:] for v in me.vertices]); tri = np.array([t.vertices[:] for t in me.loop_triangles]); tz = np.array([names[me.polygons[t.polygon_index].material_index] for t in me.loop_triangles])
gn = [g.name for g in obj.vertex_groups]; W = np.zeros((len(co), len(gn)), np.float32)
for v in me.vertices:
    for g in v.groups: W[v.index, g.group] = g.weight
arm = bpy.data.objects["Armature"]; bones = {b.name: (list(b.head_local), list(b.tail_local), b.parent.name if b.parent else "") for b in arm.data.bones}
import json; json.dump(bones, open("bones.json", "w"))
np.savez("model.npz", co=co, tri=tri, tz=tz, W=W, gn=np.array(gn)); print(len(co), len(tri), len(gn))
