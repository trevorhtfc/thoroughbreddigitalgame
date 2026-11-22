"""Put a course's furlong poles back beside its track, from the course file's own rails (owner, 22 Nov 2026, Doncaster:
"furlong posts randomly scattered in the middle of the track").

The poles had been set a fixed 27 m off the x axis, k furlongs up it: right where the home straight lies along x, but
on the track where it doesn't (Doncaster's straight ran 1.15 degrees off it) and out in the fields where the run-in
bends within 4f (Chester's poles stood up to 400 m from the course). tools/course/real/to_race_view.py now places them
this way itself; this mends the courses built before, without building them again:

    python3 tools/course/fix_poles.py newbury chester gen-ring-l-big ...

Each pole: on the course's default route, k furlongs out, just beyond the turf's outer edge across from there (past a
second course alongside), turned along the rail; 'line' is where the painted line goes across the track.
"""
import json, math, sys
from pathlib import Path
from shapely.geometry import Polygon, Point

OUT = Path(__file__).resolve().parents[2] / "race-view/assets/course"
F, GAP = 201.168, 0.4


def poles_for(C):
    W, hand = C["trackWidth"], C.get("hand", -1)
    rings = C["track"]["surface"]; turf = Polygon(rings[0], rings[1:]).buffer(0.05)
    R = C["pathRail"]; P = R["points"]; out = []
    for k in range(1, 5):
        f = (k * F - R["d0"]) / R["spacing"]; i = int(f); kk = f - i
        if i < 1 or i + 2 >= len(P): break
        (ax, az), (bx, bz) = P[i], P[i + 1]
        px, pz = ax + (bx - ax) * kk, az + (bz - az) * kk
        tx, tz = P[i - 1][0] - P[i + 1][0], P[i - 1][1] - P[i + 1][1]; l = math.hypot(tx, tz) or 1; tx, tz = tx / l, tz / l
        cx, cz = (-tz, tx) if hand < 0 else (tz, -tx)
        o = W - 2.0
        while o < W + 80.0 and turf.contains(Point(px + cx * o, pz + cz * o)): o += 0.25
        if o >= W + 80.0: o = W
        o += GAP + 0.7
        out.append({"furlongs": k, "at": [round(px + cx * o, 2), round(pz + cz * o, 2)], "turn": round(math.degrees(math.atan2(tz, -tx)), 1),
                    "line": [round(px, 2), round(pz, 2), round(cx, 4), round(cz, 4), round(o - GAP - 0.7, 2)]})
    return out


if __name__ == "__main__":
    for cid in sys.argv[1:]:
        p = OUT / f"{cid}.json"; C = json.loads(p.read_text())
        old = C["straightMile"]["furlongPoles"]; new = poles_for(C)
        C["straightMile"]["furlongPoles"] = new
        p.write_text(json.dumps(C, separators=(",", ":")))      # (as the build scripts write them)
        moved = [round(math.hypot(n["at"][0] - o["at"][0], n["at"][1] - (o["at"][1] if "turn" in o else o["at"][1] - GAP - 0.7)), 1) for n, o in zip(new, old)]
        print(cid, "poles moved, m:", moved)
