import sys; sys.path.insert(0, "/home/claude/fig")
exec(open("/home/claude/fig/people.py").read()); from poses import *
C = lambda **k: {"fig_" + a: b for a, b in k.items()}
S = [dict(lady=False, hat="top", outfit="morning", heavy=0.15, old=0.3, dirs={**STAND, **arms("back", "card")}, tache=1, hold={"R": "card"}, c=C(main="#41444f", trim="#d9c795", hat="#2c2b2e", hair="#4a3426", skin="#dfae8a")),
     dict(lady=False, hat="trilby", outfit="suit", old=0.1, race=(0, 1, 0), dirs={**STAND, **arms("hip", "down")}, c=C(main="#6d7f96", suit="#5f7087", trim="#c8574d", hat="#8a8f96", hair="#241c18", skin="#8a5a3e")),
     dict(lady=True, hat="wide", cut="tea", hem=0.34, sleeve="short", hair="bun", dirs={**STAND, **arms("bag", "down")}, tip=(-0.02, 0.12), hold={"L": "bag"}, c=C(frock="#8fc3e0", trim="#eeb0bd", hat="#efe3cc", hair="#7a3f26", skin="#eac09c")),
     dict(lady=True, hat="cloche", cut="aline", hem=0.42, sleeve="long", neck="closed", hair="bob", race=(1, 0, 1), dirs={**STAND, **arms("clasp", "clasp")}, c=C(frock="#7fbd9c", trim="#f4e3b4", hat="#4d8f73", hair="#2b2320", skin="#e6bd98")),
     dict(lady=True, hat="boater", cut="aline", hem=0.42, sleeve="short", hair="bun", dirs={**SIT, "lowerleg01.L": (0.05, -1, 0.02), "upperleg01.L": (0.01, -0.08, 1), "upperleg01.R": (0.02, -0.08, 1), "lowerleg01.R": (0.06, -1, 0.05), **arms("lap", "lap")}, sit=1, tip=(-0.06, 0), c=C(frock="#eebf5c", trim="#fbf3e4", hat="#efe0b8", hair="#6b4a30", skin="#d9a27c")),
     dict(lady=False, hat="bowler", outfit="suit", heavy=0.4, old=0.6, dirs={**SIT, **arms("lap", "lap")}, sit=1, c=C(main="#8a6e54", suit="#8a6e54", trim="#46584a", hat="#5d5148", hair="#8f8a86", skin="#e2b48e"))]
exec(open("/home/claude/fig/shoot.py").read())
src = open("/home/claude/trevorhtfc/thoroughbreddigitalgame/tools/blender/people_racegoers.py").read(); exec("def person(var):" + src.split("def person(var):")[1]); OLD = [1, 6, 8, 11, 12, 5]
for i, p in enumerate(S):
    r, h, P, o = racegoer(p); n = lighten(r, "near"); f = lighten(r, "far"); print(i, sum(len(m.f) for _, m in n), sum(len(m.f) for _, m in f), flush=True)
    ob = to_object(n, "n%d" % i, p["c"]); ob.location = (i * 0.95, -0.45 if p.get("sit") else 0, 0); ob = to_object(f, "f%d" % i, p["c"]); ob.location = (i * 0.95, 0, -30)
    if p.get("sit"): bpy.ops.mesh.primitive_cube_add(size=1, location=(i * 0.95, 0.0, 0.215)); q = bpy.context.object; q.scale = (0.80, 0.42, 0.43 if p["lady"] else 0.46); q.location.z = q.scale.z / 2
    F = person(dict(PEOPLE[OLD[i]], _n=14, _nl=7, _per=2)); F.to_object("o%d" % i, bpy.context.scene.collection); q = bpy.data.objects["o%d" % i]; q.location = (i * 0.95, 0, 30); q.rotation_euler = (0, 0, math.pi)
    if p.get("sit"): q.scale = (1, 1, 0.7)
    for sl in q.material_slots:
        k = next((k for k in p["c"] if sl.material.name.startswith(k)), None)
        if k: sl.material = sl.material.copy(); sl.material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb(p["c"][k])
gy = lambda z: setattr(bpy.data.objects["gnd"], "location", (0, 0, z)) if "gnd" in bpy.data.objects else None
shoot("/tmp/fig1.png", (2.4, -9.5, 1.3), (2.4, 0, 0.90), 62, 1600, 640, 48); shoot("/tmp/fig2.png", (0.35, -2.6, 1.55), (0.45, 0, 1.35), 60, 1000, 760, 48); shoot("/tmp/fig3.png", (2.3, -2.6, 1.40), (2.4, 0, 1.22), 60, 1000, 760, 48); shoot("/tmp/fig4.png", (3.6, -3.6, 1.35), (4.25, -0.3, 0.85), 60, 1000, 760, 48); shoot("/tmp/fig5.png", (-1.6, 3.0, 1.55), (0.7, 0, 1.0), 45, 1000, 760, 48)
gy(30); shoot("/tmp/old1.png", (2.4, -9.5, 31.3), (2.4, 0, 30.90), 62, 1600, 640, 48)
