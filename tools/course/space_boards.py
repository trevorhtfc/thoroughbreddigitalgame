"""Re-space a course's advert boards so none overlap (owner, 21 Nov 2026: "the advert boards are overlapping and
flashing").

The course scripts set boards 8.4 m wide (6 m at scale 1.4) every 6 m along their lines, so each overlapped the next by
2.4 m in the same plane and the two flickered through each other. The scripts now space them 8.8 m apart; this tool does
the same to a scenery file that is already built, without rebuilding the rest of the course:

  - the boards are taken in the order the script wrote them; a run is boards one after another, each within 7.5 m of
    the last, of the same size, facing much the same way;
  - each run whose boards overlap is laid out again along the same line, edge to edge (a board's width + 0.4 m), centred
    on the run, each new board facing as the original nearest to it did, the four designs in turn as before;
  - lastly any board still overlapping another (where two runs cross at a corner) is left out.

Boards already far enough apart (the big hoardings, every 40 m) are left exactly as they were.

    python3 tools/course/space_boards.py race-view/assets/course/doncaster-scenery.json [...]
"""
import json, math, sys
from pathlib import Path

DESIGNS = ["green", "cream", "navy", "white"]
GAP = 0.4


def width(b):
    return 6.0 * (b[4] if len(b) > 4 and b[4] else 1.0)


def turn_diff(a, b):
    return abs((a - b + 180.0) % 360.0 - 180.0)


def runs_of(boards):
    runs, cur = [], []
    for b in boards:
        if cur:
            p = cur[-1]
            if math.hypot(b[0] - p[0], b[1] - p[1]) > 7.5 or width(b) != width(p) or turn_diff(b[2], p[2]) > 50.0:
                runs.append(cur); cur = []
        cur.append(b)
    if cur: runs.append(cur)
    return runs


def relay(run):
    w = width(run[0]); pitch = w + GAP
    if len(run) < 2 or all(math.hypot(a[0] - b[0], a[1] - b[1]) >= w for a, b in zip(run, run[1:])):
        return run
    s = [0.0]
    for a, b in zip(run, run[1:]): s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    L = s[-1]; m = int(L // pitch) + 1; off = (L - (m - 1) * pitch) / 2
    d0 = DESIGNS.index(run[0][3]) if run[0][3] in DESIGNS else 0
    out = []
    for i in range(m):
        t = off + i * pitch
        j = max(k for k in range(len(s)) if s[k] <= t + 1e-9); j = min(j, len(run) - 2)
        f = (t - s[j]) / ((s[j + 1] - s[j]) or 1.0)
        x = run[j][0] + (run[j + 1][0] - run[j][0]) * f; z = run[j][1] + (run[j + 1][1] - run[j][1]) * f
        near = run[j] if f < 0.5 else run[j + 1]
        nb = [round(x, 2), round(z, 2), near[2], DESIGNS[(d0 + i) % 4]] + list(run[0][4:])
        out.append(nb)
    return out


def space(boards):
    laid = [b for r in runs_of(boards) for b in relay(r)]
    kept = []
    for b in laid:
        if all(math.hypot(b[0] - o[0], b[1] - o[1]) >= (width(b) + width(o)) / 2 - 0.05 for o in kept): kept.append(b)
    return kept


def overlaps(boards):
    n = 0
    for i, a in enumerate(boards):
        for b in boards[i + 1:]:
            if math.hypot(a[0] - b[0], a[1] - b[1]) < (width(a) + width(b)) / 2 - 0.05: n += 1
    return n


if __name__ == "__main__":
    for f in sys.argv[1:]:
        p = Path(f); text = p.read_text(); d = json.loads(text)
        B = d.get("boards") or []
        before = overlaps(B)
        if not before:
            print(f"{p.name}: {len(B)} boards, none overlapping: unchanged"); continue
        d["boards"] = space(B)
        p.write_text(json.dumps(d, separators=(",", ":")))                    # (the scenery files are all written compact)
        print(f"{p.name}: {len(B)} boards, {before} overlapping pairs -> {len(d['boards'])} boards, {overlaps(d['boards'])} overlapping")
