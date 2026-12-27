# Crowd set 15: sixteen standing (same order and doings as set 14, so they are seen as often) and six seated.
from poses import *
G, L = False, True; Cc, Af, As = (1, 0, 0), (0, 1, 0), (0.7, 0, 1)
CL = dict(moves={"L": "_cl", "R": "_cr"}); WR = dict(moves={"R": "_w"})
def P_(**k): return k
SET15 = [
 P_(lady=G, hat="top", outfit="morning", dirs={**STAND, **arms("down", "back")}, heavy=0.1, old=0.4),
 P_(lady=G, hat="top", outfit="morning", dirs={**STAND2, **arms("pocket", "card")}, hold={"R": "card"}, heavy=0.45, old=0.7, tache=1),
 P_(lady=G, hat="top", outfit="morning", dirs={**STAND3, **arms("binos", "binos")}, hold={"R": "binos"}, tall=0.08),
 P_(lady=G, hat="none", outfit="morning", dirs={**STAND, **arms("down", "wave")}, hold={"R": "hat"}, old=0.2, **WR),
 P_(lady=G, hat="boater", outfit="blazer", dirs={**STAND2, **arms("hip", "glass")}, hold={"R": "glass"}, heavy=-0.2, tip=(0.0, 0.10)),
 P_(lady=G, hat="bowler", outfit="suit", dirs={**STAND3, **arms("fold", "foldb")}, heavy=0.6, old=0.8, tall=-0.12, tache=1),
 P_(lady=G, hat="trilby", outfit="suit", dirs={**STAND, **arms("pocket", "wave")}, hold={"R": "wcard"}, race=Af, **WR),
 P_(lady=G, hat="none", outfit="suit", dirs={**STAND2, **arms("clap", "clap")}, old=0.5, race=As, **CL),
 P_(lady=L, hat="wide", cut="aline", hem=0.40, sleeve="short", hair="bun", dirs={**STAND, **arms("bag", "down")}, hold={"L": "bag"}, tip=(-0.04, 0.12)),
 P_(lady=L, hat="picture", cut="tea", hem=0.34, sleeve="short", hair="bob", dirs={**LADY, **arms("hip", "card")}, hold={"R": "card"}, race=Af, tip=(-0.02, -0.14), seed=1),
 P_(lady=L, hat="fascinator", cut="pencil", hem=0.48, sleeve="none", hair="long", dirs={**LADY, **arms("clap", "clap")}, tall=0.10, seed=2, **CL),
 P_(lady=L, hat="cloche", cut="aline", hem=0.42, sleeve="long", neck="closed", hair="bob", dirs={**STAND, **arms("clasp", "clasp")}, race=As, old=0.3, seed=3),
 P_(lady=L, hat="boater", cut="long", hem=0.22, sleeve="long", neck="closed", hair="bun", dirs={**LADY, **arms("down", "chest")}, heavy=0.4, old=0.7, tip=(-0.08, 0.0), seed=4),
 P_(lady=L, hat="saucer", cut="tea", hem=0.38, sleeve="short", hair="bun", dirs={**STAND2, **arms("down", "wave")}, tip=(-0.10, 0.30), seed=5, **WR),
 P_(lady=L, hat="wide", cut="tea", hem=0.36, sleeve="none", hair="long", dirs={**STAND2, **arms("down", "glass")}, hold={"R": "glass"}, tall=0.06, tip=(-0.08, -0.10), seed=6),
 P_(lady=L, hat="pillbox", cut="pencil", hem=0.46, sleeve="long", neck="closed", hair="bob", dirs={**LADY, **arms("bag", "clasp")}, hold={"L": "bag"}, old=0.4, tip=(-0.12, 0.10), seed=7),
 P_(lady=G, hat="top", outfit="morning", dirs={**SIT, **arms("lap", "lap")}, sit=1, heavy=0.4, old=0.6, tache=1),
 P_(lady=G, hat="trilby", outfit="suit", dirs={**SIT, **arms("knee", "card")}, sit=1, hold={"R": "card"}, race=As),
 P_(lady=G, hat="none", outfit="suit", dirs={**SIT, **arms("slap", "slap")}, sit=1, old=0.3, **CL),
 P_(lady=L, hat="wide", cut="aline", hem=0.42, sleeve="short", hair="bun", dirs={**SITL, **arms("lap", "lap")}, sit=1, tip=(-0.04, 0.10), seed=1),
 P_(lady=L, hat="cloche", cut="aline", hem=0.42, sleeve="long", neck="closed", hair="bob", dirs={**SITL, **arms("lap", "card")}, sit=1, hold={"R": "card"}, old=0.5, seed=2),
 P_(lady=L, hat="fascinator", cut="aline", hem=0.44, sleeve="none", hair="long", dirs={**SITL, **arms("slap", "slap")}, sit=1, race=Af, seed=3, **CL),
 # (from his photograph of Ascot, 27 Dec: outside the top-hat enclosure most men are bare-headed, some in shirtsleeves, and half the ladies wear no hat)
 P_(lady=G, hat="none", outfit="suit", dirs={**STAND, **arms("pocket", "down")}, old=0.2, heavy=0.2),
 P_(lady=G, hat="none", outfit="suit", dirs={**STAND3, **arms("fold", "foldb")}, old=0.6, heavy=0.5),
 P_(lady=G, hat="none", outfit="shirt", dirs={**STAND2, **arms("hip", "glass")}, hold={"R": "glass"}, old=0.1),
 P_(lady=L, hat="none", cut="tea", hem=0.42, sleeve="none", hair="long", dirs={**LADY, **arms("down", "glass")}, hold={"R": "glass"}, seed=8),
 P_(lady=L, hat="none", cut="aline", hem=0.46, sleeve="short", hair="long", dirs={**STAND2, **arms("bag", "chest")}, hold={"L": "bag"}, old=0.2, seed=9)]
NAMES = ["%s_%02d_%s%s" % ("lady" if p["lady"] else "gent", i, p["hat"], "_sit" if p.get("sit") else "") for i, p in enumerate(SET15)]

# hands that clap meet in the middle when they are still (the race view opens them): bend the forearms in until they do
import body as B
def meet(p):
    V = B.shape(p["lady"], p.get("old", 0), p.get("heavy", 0), 0, p.get("tall", 0), p.get("race", (1, 0, 0))); lo, hi = 0.0, 1.6
    for _ in range(14):
        m = (lo + hi) / 2
        for sd, sg in (("L", 1), ("R", -1)): d = p["dirs"]["lowerarm01." + sd]; p["dirs"]["lowerarm01." + sd] = (-sg * m, d[1], d[2]); w = p["dirs"]["wrist." + sd]; p["dirs"]["wrist." + sd] = (-sg * 0.10, w[1], w[2])
        x = B.Pose(V, p["dirs"]).at("finger3-1.L")[0]; lo, hi = (m, hi) if x > 0.022 else (lo, m)
for p in SET15:
    if "_cl" in p.get("moves", {}).values(): meet(p)
