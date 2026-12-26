"""Crowd set 14: the racegoers of the real-surfaces look (people_racegoers.py), near and far.

    python3 -c "exec(open('tools/blender/build_crowd_racegoers.py').read())"
"""
import json, os
import bpy

exec(open(os.path.join(os.path.abspath("."), "tools/blender/people_racegoers.py")).read())

N_NEAR, NL_NEAR = int(os.environ.get("N_NEAR", 14)), int(os.environ.get("NL_NEAR", 7))
N_FAR, NL_FAR = int(os.environ.get("N_FAR", 6)), int(os.environ.get("NL_FAR", 3))
PER_NEAR = int(os.environ.get("PER_NEAR", 2))
summary_path = os.path.join(OUT, "crowd_sets.json")
summary = json.load(open(summary_path)) if os.path.exists(summary_path) else {"sets": {}}
for far in (False, True):
    tag = "14" + ("_far" if far else "")
    coll = bpy.data.collections.new("crowd_set_" + tag)
    bpy.context.scene.collection.children.link(coll)
    counts = {}
    for i, var in enumerate(PEOPLE):
        F = person(dict(var, _n=N_FAR if far else N_NEAR, _nl=NL_FAR if far else NL_NEAR, _per=PER_NEAR, _far=far))
        name = "%s_%02d_%s" % ("lady" if var["lady"] else "gent", i, var["hat"])
        counts[name] = F.tris()
        F.to_object(name, coll)
    vals = list(counts.values())
    summary["sets"][tag] = {"style": "racegoers" + (" (far)" if far else ""), "figures": counts, "mean": round(sum(vals) / len(vals)), "max": max(vals)}
    print("set %s: triangles %d..%d (mean %d)" % (tag, min(vals), max(vals), sum(vals) / len(vals)), flush=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in coll.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "crowd_set_%s.glb" % tag), export_format="GLB", use_selection=True,
                              export_yup=True, export_apply=False, export_animations=False)
    for o in list(coll.objects):
        me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
json.dump(summary, open(summary_path, "w"), indent=1)
print("done", flush=True)
