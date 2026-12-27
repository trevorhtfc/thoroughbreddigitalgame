# Crowd set 15 as glb files, near and far:  python3 build15.py   then tools/web/glb_to_web.py for each (see README)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "people.py")).read()); from set15 import SET15, NAMES
OUT15 = os.environ.get("GAME", "/home/claude/trevorhtfc/thoroughbreddigitalgame") + "/assets/models/architecture"
for far in (0, 1):
    obs = []
    for i, p in enumerate(SET15):
        if not far: r = racegoer(p)[0]; SET15[i]["_r"] = r
        n = lighten(p["_r"], "far" if far else "near"); print(NAMES[i], far, sum(len(m.f) for _, m in n), "top %.2f" % max(m.v[:, 1].max() for _, m in n), flush=True); obs.append(to_object(n, NAMES[i], game=True))
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in obs]
    bpy.ops.export_scene.gltf(filepath=OUT15 + "/crowd_set_15%s.glb" % ("_far" if far else ""), export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False)
    for o in obs: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
import pickle; pickle.dump([[(a, m.v, m.f, m.m) for a, m in lighten(p["_r"], "near")] for p in SET15], open("/tmp/set15.pkl", "wb"))
