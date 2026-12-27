import sys, pickle, random; sys.path.insert(0, "/home/claude/fig"); exec(open("/home/claude/fig/people.py").read()); from set15 import *; exec(open("/home/claude/fig/shoot.py").read())
random.seed(4); C = lambda **k: {"fig_" + a: b for a, b in k.items()}; Z = pickle.load(open("/tmp/set15.pkl", "rb"))
MEN = ["#20283c", "#3a3d45", "#5c4a3b", "#6b7078"]; LAD = ["#e2c3bb", "#aec6d6", "#24304a", "#c4454f", "#a9bda4", "#e9dfcd", "#b7a5c4", "#3d8a78"]
class M: pass
for i, p in enumerate(SET15):
    r = []; 
    for a, v, f, m in Z[i]: q = Mesh(v, f, m); r.append((a, q))
    top = p["hat"] == "top" or i == 3; m = LAD[i % 8] if p["lady"] else "#1c1d22" if top else MEN[i % 4]
    c = C(main=m, frock=m, suit=m, trim="#d8d0bc" if top else random.choice(["#5c2430", "#efe7d6", "#8a8c93"]), hat="#1e1e21" if top else "#e4d7bb", hair=random.choice(["#2b2320", "#6b4a30", "#8f8a86"]), skin="#8a5a3e" if p.get("race") == Af else random.choice(["#e2b48e", "#efc6a4"]))
    row, k = divmod(i, 9); ob = to_object(r, NAMES[i], c); ob.location = (k * 0.86, -0.4 if p.get("sit") else 0, row * 30)
shoot("/tmp/x.png", (0, -5, 1), (0, 0, 1), 50, 64, 64, 1)
for r in (int(x) for x in sys.argv[1:] or (0, 1, 2)): bpy.data.objects["gnd"].location = (0, 0, r * 30); shoot("/tmp/s%d.png" % r, (3.45, -9.0, r * 30 + 1.35), (3.45, 0, r * 30 + 0.98), 41, 1600, 480, 24)
