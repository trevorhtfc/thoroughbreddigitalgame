# Epsom angle probes for the montage (owner, 18 Nov 23:52): up the hill with the landscape, down and round Tattenham
# Corner, from the helter skelter, back across the festival to the stands, and two modern stand views.
# python3 film_epsom2.py [shot ...]  -> frames/crib/epsom2/<shot>.jpg (720x1280)
import sys, os, time, json, urllib.parse
from pw_common import *

Q = "set=rowley&course=epsom&race=1m4f10y&going=Quicker&n=14&seed=7&mine=3&mcoat=1"
STANDS = [60, -70]
# (shot, cam id or "free", when: "tN" race seconds or metres to go, spec)
SHOTS = [
  ("start_2s", "auto", "t2", None), ("hill_12s", "auto", "t12", None), ("hill1", "rail_1", 2180, None),
  ("hill2", "rail_2", 1925, None), ("hill3", "rail_3", 1695, None), ("top", "top", 1530, None),
  ("back_festival", "free", 2150, dict(away=STANDS, back=30, side=0, h=5, ahead=80, lh=3, fov=34)),
  ("back_festival_high", "free", 1880, dict(away=STANDS, back=45, side=8, h=16, ahead=120, lh=0, fov=40)),
  ("down_hill", "headon_1", 1225, None), ("bend", "headon_2", 975, None),
  ("tattenham", "headon_3", 770, None), ("tattenham_side", "side_3", 745, None),
  ("tattenham_high", "free", 790, dict(a=70, v="L", dv=34, h=24, la=-8, lv="L", lh=0, fov=34)),
  ("helter_field", "free", 520, dict(weye=[388, 22, 28], wat="L", lh=1, fov=34)),
  ("helter_stands", "free", 430, dict(weye=[402, 14, 52], wat=[150, 6, -45], fov=44)),
  ("behind_to_stands", "free", 430, dict(a=-18, v="L", dv=3, h=3.2, la=200, lv="L", dlv=4, lh=8, fov=32)),
  ("infield_to_stand", "free", 170, dict(post=1, a=-120, v=-13, h=4.5, la=-30, lv=26, lh=8, fov=46)),
  ("straight_high", "straight_high", 480, None),
]
HOOK = """window.__spec = null;
window.__cam = (t, now, toWorld, hd, DIST) => {
  let li = 0; for (let i = 1; i < now.length; i++) if (now[i][0] > now[li][0]) li = i;
  window.__lead = now[li][0]; window.__dist = DIST;
  const S = window.__spec; if (!S) return null;
  const g = window.__groundY, L = toWorld(now[li][0], now[li][1]);
  if (S.away) {                       // beyond the leader on the line from the stands: the field with the stands behind
    let dx = L[0] - S.away[0], dz = L[1] - S.away[1]; const n = Math.hypot(dx, dz); dx /= n; dz /= n;
    const ex = L[0] + dx * S.back - dz * S.side, ez = L[1] + dz * S.back + dx * S.side;
    const ax = L[0] - dx * S.ahead, az = L[1] - dz * S.ahead;
    return { eye: [ex, g(ex, ez) + S.h, ez], at: [ax, g(ax, az) + S.lh, az], fov: S.fov, id: "free" };
  }
  if (S.weye) {
    const e = S.weye, a = S.wat === "L" ? [L[0], S.lh, L[1]] : S.wat;
    return { eye: [e[0], g(e[0], e[2]) + e[1], e[2]], at: [a[0], g(a[0], a[2]) + a[1], a[2]], fov: S.fov, id: "free" };
  }
  const base = S.post ? DIST : now[li][0];
  const ev = S.v === "L" ? now[li][1] + (S.dv || 0) : S.v, lv = S.lv === "L" ? now[li][1] + (S.dlv || 0) : S.lv;
  const e = toWorld(base + S.a, ev), a = toWorld(base + S.la, lv);
  return { eye: [e[0], g(e[0], e[1]) + S.h, e[1]], at: [a[0], g(a[0], a[1]) + S.lh, a[1]], fov: S.fov, id: "free" };
};
0;"""

def main(only):
    out = "/home/claude/mkt/frames/crib/epsom2"; os.makedirs(out, exist_ok=True)
    with sync_playwright() as p:
        b = launch(p); ctx = b.new_context(viewport={"width": 720, "height": 1280}, device_scale_factor=1.0)
        pg = ctx.new_page(); pg.set_default_timeout(1800000); t0 = time.time()
        pg.goto("http://localhost:8802/film-race.html?" + Q + "&extra=" + urllib.parse.quote("still=1&quality=high&dock=0&t=1&going=Quicker"))
        fr = None
        while not fr:
            pg.wait_for_timeout(500); fr = next((f for f in pg.frames if "final-furlong" in f.url), None)
        fr.wait_for_function("window.__ready===true", timeout=1800000)
        fr.add_style_tag(content=".bar,#cams,.ctl{display:none!important} body>*:not(#scene):not(canvas){visibility:hidden!important} .call,#dock,#toRun,#terr{display:none!important}")
        fr.evaluate(HOOK)
        trace = fr.evaluate("__camTrace(0, 400, 0.25)")
        print("load", round(time.time() - t0), flush=True)
        def t_for(w):
            if isinstance(w, str): return float(w[1:])
            for row in trace:
                if row[4] <= w: return row[0]
            return trace[-1][0]
        for shot, cam, when, spec in SHOTS:
            if only and shot not in only: continue
            if cam == "free": fr.evaluate("s=>{window.__spec=s; __setCam('auto')}", spec)
            else: fr.evaluate("id=>{window.__spec=null; __setCam(id)}", cam)
            ts = t_for(when)
            fr.evaluate(f"__seek({ts})"); fr.wait_for_function("window.__ready===true", timeout=1800000)
            for k in range(3): fr.evaluate("__advance(1/30)")
            pg.screenshot(path=f"{out}/{shot}.jpg", type="jpeg", quality=90)
            print(" ", shot, ts, round(time.time() - t0), flush=True)
        b.close()

if __name__ == "__main__":
    main(set(sys.argv[1:])); print("done", flush=True)
