"""Goodwood: the big Thoroughbred hoardings on the far side of the run-in, in one clean row (owner, 22 Nov 2026: "the
advert boards on that high straight are still wrong and hidden in the trees").

They were set (18 Nov) in angled pairs 13 to 17 m beyond the far (inside) rail, each pair turned towards the stands, on
the wooded slope: 92 trees stood within 18 m of them, so from the stand camera they read as boards lost among the trees,
stepping up the bank. Now:

  - one even row along the straight's inside rail, OFF metres beyond it, from FROM to TO metres out from the post;
  - every board turned part of the way from square-on to the track towards the stand camera (TOWARDS of the way, at
    most TURN_MAX degrees), so it reads from the stands as well as from the camera car; the same size as before (scale 2:
    12 m wide), with a gap between each (PITCH);
  - the trees cleared from the rail back to CLEAR metres beyond it along that stretch (in front of the boards and just
    behind them), so the row stands in front of the slope's planting, the woods still behind it as its backdrop.

The other (small, scale 1.4) boards round the course are left as they are.

    python3 tools/course/goodwood/run_in_boards.py race-view/assets/course/goodwood.json race-view/assets/course/goodwood-scenery.json
"""
import json, math, sys
from pathlib import Path

OFF = 11.0          # metres beyond the inside rail
SCALE = 2.0         # 12 m wide
PITCH = 20.0        # one every 20 m: 12 m of board, 8 m of gap
FROM, TO = 40.0, 500.0
CLEAR = OFF + 8.0   # trees cleared from the rail to this far beyond it, along the row (crowns clear of the boards)
TOWARDS, TURN_MAX = 0.5, 30.0   # each board turned this share of the way towards the stand camera, at most this many degrees
DESIGNS = ["green", "cream", "navy", "white"]


def rail_at(P, d0, sp, d):
    f = (d - d0) / sp; i = int(min(max(math.floor(f), 0), len(P) - 2)); u = f - i
    x = P[i][0] + (P[i + 1][0] - P[i][0]) * u; z = P[i][1] + (P[i + 1][1] - P[i][1]) * u
    tx, tz = P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]; l = math.hypot(tx, tz) or 1
    return x, z, tx / l, tz / l                       # the point, and the running direction (towards the post)


def main(course_file, scenery_file):
    c = json.loads(Path(course_file).read_text()); sc = json.loads(Path(scenery_file).read_text())
    r = c["routes"]["straight"]["pathRail"]; P, d0, sp = r["points"], r["d0"], r["spacing"]
    hand = c.get("hand", 1)
    v = json.loads(Path(course_file.replace(".json", "-view.json")).read_text()); cam = v["raceCameras"]["grandstand"]["at"]
    # beyond the inside rail is away from the track: the track lies on the horses' left (hand +1) or right (-1)
    def away(tx, tz):
        nx, nz = tz * hand, -tx * hand                 # across the track, from the inside rail towards the outer
        return -nx, -nz
    old = [b for b in sc["boards"] if (b[4] if len(b) > 4 else 1) > 1.5]
    keep = [b for b in sc["boards"] if (b[4] if len(b) > 4 else 1) <= 1.5]
    row, k, d = [], 0, FROM
    while d <= TO:
        x, z, tx, tz = rail_at(P, d0, sp, d); ax, az = away(tx, tz)
        bx, bz = x + ax * OFF, z + az * OFF
        square = math.degrees(math.atan2(-ax, -az))   # facing back across the track
        sx, _, sz = cam
        to_cam = math.degrees(math.atan2(sx - bx, sz - bz))
        dt = (to_cam - square + 180) % 360 - 180
        turn = square + max(-TURN_MAX, min(TURN_MAX, dt * TOWARDS))
        row.append([round(bx, 2), round(bz, 2), round(turn, 2), DESIGNS[k % 4], SCALE]); k += 1
        d += PITCH
    # the trees along the row, from the rail back to CLEAR m beyond it
    def in_band(px, pz):
        best = None
        for dd in range(int(FROM - 20), int(TO + 25), 5):
            x, z, tx, tz = rail_at(P, d0, sp, dd); ax, az = away(tx, tz)
            vx, vz = px - x, pz - z
            along = vx * tx + vz * tz; out = vx * ax + vz * az
            if abs(along) <= 2.6 and -2.0 <= out <= CLEAR: return True
        return False
    t0 = len(sc["trees"]); sc["trees"] = [t for t in sc["trees"] if not in_band(t[0], t[1])]
    sc["boards"] = keep + row
    Path(scenery_file).write_text(json.dumps(sc, separators=(",", ":")))
    print(f"   run-in hoardings: {len(old)} in angled pairs -> {len(row)} in one row, {OFF:.0f} m beyond the far rail; "
          f"{t0 - len(sc['trees'])} trees cleared behind them")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
