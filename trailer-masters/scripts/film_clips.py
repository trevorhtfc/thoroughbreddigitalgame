import json
# Moving clips for the race montage (cut 22). python3 film_clips.py <clip|course ...>
# -> frames/clips/<clip>/0000.jpg ... (W x H portrait). Same filming hook as film_epsom2.py.
import sys, os, time, json, urllib.parse
from pw_common import *
from film_epsom2 import HOOK

W, H = int(os.environ.get("CW", 720)), int(os.environ.get("CH", 1280))
COURSES = {
  "rowley":   dict(port=8802, going="Heavy",   q="set=rowley&course=newmarket&race=1m4f&going=Heavy&n=14&seed=860&mine=6&mcoat=2"),
  "ascot":    dict(port=8802, going="Quick",   q="set=ascot&course=ascot&race=1m2f&going=Quick&n=14&seed=6&mine=11"),
  "ascotpk":  dict(port=8802, going="Quick",   q="set=ascot&course=ascot&race=1m2f&going=Quick&n=14&seed=6&mine=11&mcoat=3&c9=2"),
  "ascotm":   dict(port=8802, going="Quick",   q="set=ascot&course=ascot&race=mile&going=Quick&n=14&seed=6&mine=11"),
  "york":     dict(port=8802, going="Good",    q="set=rowley&course=york&race=1m2f&going=Good&n=12&seed=7&mine=3&mcoat=1"),
  "epsom":    dict(port=8802, going="Quicker", q="set=rowley&course=epsom&race=1m4f10y&going=Quicker&n=14&seed=7&mine=3&mcoat=1"),
  "goodwood": dict(port=8803, going="Quick",   q="set=rowley&course=goodwood&race=1m4f&going=Quick&n=12&seed=11&mine=4&mcoat=0"),
}
LOW = dict(a=16, v="L", dv=0.5, h=0.9, la=-6, lv="L", lh=1.4, fov=20)          # the low head-on, same on every course
# name: (course, cam, when (metres to go, or "tN" = start at N s), frames, dt, spec, spec at the end (camera move), hide horses)
CLIPS = {
  # before the off
  "p_ascot_up":    ("ascotm", "free", "t0.02", 66, 0.0004, dict(post=1, a=10, v=14, h=38, la=-1560, lv=0, lh=0, fov=26), dict(fov=20), False),
  "p_rowley_turf": ("rowley", "free", "t175", 66, 1/30, dict(post=1, a=-130, v=-3, h=0.32, la=40, lv=8, lh=5, fov=52), dict(a=-112, h=0.42), True),
  "p_epsom_stalls":("epsom", "free", "t0.02", 66, 0.0004, dict(a=9, v="L", dv=-7, h=1.5, la=-1, lv="L", dlv=4, lh=1.4, fov=48), dict(dv=1), False),
  # the off
  "o_epsom_gates": ("epsom", "free", "t0.0", 54, 1/30, dict(a=16, v="L", dv=-5, h=1.6, la=-2, lv="L", dlv=4, lh=1.3, fov=48), None, False),
  # the surge
  "m_epsom_hill":  ("epsom", "rail_1", 2180, 60, 1/30, None, None, False),
  "m_gw_back":     ("goodwood", "free", 2150, 54, 1/30, dict(away=[130, 45], back=30, side=0, h=5, ahead=80, lh=4, fov=30), None, False),
  "m_epsom_fest":  ("epsom", "free", 2150, 54, 1/30, dict(away=[60, -70], back=30, side=0, h=5, ahead=80, lh=3, fov=34), None, False),
  "m_york_drone":  ("york", "drone_straight", 400, 48, 1/30, None, None, False),
  "m_york_behind": ("york", "free", 520, 48, 1/30, dict(a=-14, v="L", dv=-2, h=2.6, la=200, lv="L", lh=8, fov=32), None, False),
  "low_rowley":    ("rowley", "free", 260, 30, 1/30, LOW, None, False),
  "low_ascot":     ("ascot", "free", 260, 30, 1/30, LOW, None, False),
  "low_york":      ("york", "free", 260, 30, 1/30, LOW, None, False),
  "low_goodwood":  ("goodwood", "free", 260, 30, 1/30, LOW, None, False),
  "low_epsom":     ("epsom", "free", 260, 30, 1/30, LOW, None, False),
  "m_epsom_tatt":  ("epsom", "headon_3", 770, 60, 1/30, None, None, False),
  "m_epsom_tatt_hi": ("epsom", "free", 790, 54, 1/30, dict(a=70, v="L", dv=34, h=24, la=-8, lv="L", lh=0, fov=34), None, False),
  "m_gw_turn":     ("goodwood", "free", 700, 54, 1/30, dict(a=-14, v="L", dv=-2, h=2.6, la=170, lv="L", lh=5, fov=34), None, False),
  "m_ascot_crowd": ("ascot", "free", 360, 48, 1/30, dict(post=1, a=20, v=60, h=35, la=-480, lv=0, lh=0, fov=40), None, False),
  "m_york_fest":   ("york", "free", 150, 48, 1/30, dict(weye=[60, 18, -50], wat="L", lh=1, fov=46), None, False),
  "m_gw_tent":     ("goodwood", "free", 160, 48, 1/30, dict(weye=[130, 15, 38], wat="L", lh=1, fov=48), None, False),
  "m_rowley_legs": ("rowley", "free", 560, 42, 1/30, dict(a=6, v="L", dv=2.6, h=0.6, la=-4, lv="L", lh=1.2, fov=38), None, False),
  # the final race: Ascot
  "f_bend":        ("ascotpk", "free", 600, 66, 1/30, dict(a=-14, v="L", dv=0, h=3.0, la=40, lv="L", lh=1.2, fov=40), None, False),
  "f_fairlady":    ("ascot", "free", 260, 54, 1/30, dict(post=1, a=-260, v=-27, h=3.4, la=-260, lv=35, lh=3.5, fov=52), None, False),
  "f_headon":      ("ascotpk", "free", 110, 72, 1/30, dict(a=40, v="L", dv=0, h=1.5, la=-4, lv="L", lh=1.6, fov=18), None, False),
  "f_line":        ("ascot", "free", 0, 90, 1/90, dict(post=1, a=0, v=30, h=3, la=0, lv=0, lh=1.5, fov=30), None, False),
  "f_line2":       ("ascot", "free", 0, 90, 1/90, dict(post=1, a=0, v=-19, h=1.7, la=0, lv=30, lh=3.5, fov=38), None, False),
  "f_duel":        ("ascotpk", "free", 80, 30, 1/30, dict(a=0.5, v="L", dv=-5.5, h=1.3, la=0.5, lv="L", lh=1.4, fov=34), None, False),
  "f_crowd":       ("ascotpk", "free", 55, 24, 1/30, dict(post=1, a=8, v=24, h=4.8, la=-150, lv=0, lh=0, fov=30), None, False),
  "f_legs":        ("ascotpk", "free", 70, 24, 1/30, dict(a=6, v="L", dv=2.6, h=0.6, la=-4, lv="L", lh=1.2, fov=38), None, False),
  "f_heads":       ("ascotpk", "free", 38, 30, 1/30, dict(a=60, v="L", dv=0, h=1.6, la=0, lv="L", lh=1.5, fov=7), None, False),
  "f_photo":       ("ascotpk", "free", "t123.96", 66, 1/150, dict(weye=[0, 1.7, 31], wat=[0, 1.2, 5], fov=13), None, False),
  "f_flyby":       ("ascotpk", "free", 780, 45, 1/30, dict(post=1, a=-780, v=-17.5, h=0.45, la=-805, lv=6, lh=1.0, fov=62), None, False),
  "m_rowley_terr": ("rowley", "free", 380, 54, 1/30, dict(weye=[8, 5.0, 93], wat="L", lh=1, fov=28), None, False),
  "f_after":       ("ascotpk", "free", -45, 54, 1/30, dict(a=9, v="L", dv=-1.5, h=1.3, la=0, lv="L", lh=1.8, fov=30), None, False),
}

def lerp_spec(a, b, k):
    if not b: return a
    out = dict(a)
    for key, v in b.items():
        v0 = a[key]
        out[key] = [x + (y - x) * k for x, y in zip(v0, v)] if isinstance(v0, list) else v0 + (v - v0) * k
    return out

def film_course(course, names):
    C = COURSES[course]
    with sync_playwright() as p:
        b = launch(p); ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1.0)
        pg = ctx.new_page(); pg.set_default_timeout(1800000); t0 = time.time()
        pg.goto(f"http://localhost:{C['port']}/film-race.html?" + C["q"] + "&extra=" + urllib.parse.quote(f"still=1&quality=high&dock=0&t=1&going={C['going']}"))
        fr = None
        while not fr:
            pg.wait_for_timeout(500); fr = next((f for f in pg.frames if "final-furlong" in f.url), None)
        fr.wait_for_function("window.__ready===true", timeout=1800000)
        fr.add_style_tag(content=".bar,#cams,.ctl{display:none!important} body>*:not(#scene):not(canvas){visibility:hidden!important} .call,#dock,#toRun,#terr{display:none!important}")
        fr.evaluate(HOOK)
        if os.environ.get("NUDGE"): fr.evaluate("n=>{window.__nudge=n}", json.loads(os.environ["NUDGE"]))    # e.g. NUDGE='{"11":0.32}' moves runner 11 forward (photo finish only)
        trace = fr.evaluate("__camTrace(0, 400, 0.25)")
        print(course, "load", round(time.time() - t0), flush=True)
        def t_at(w):
            for row in trace:
                if row[4] <= w: return row[0]
            return trace[-1][0]
        for name in names:
            _, cam, when, n, dt, spec, spec1, hide = CLIPS[name]
            out = f"/home/claude/mkt/frames/clips/{name}"; os.makedirs(out, exist_ok=True)
            ts = float(when[1:]) if isinstance(when, str) else max(0, t_at(when) - n * dt / 2)
            if cam == "free": fr.evaluate("s=>{window.__spec=s; __setCam('auto')}", spec)
            else: fr.evaluate("id=>{window.__spec=null; __setCam(id)}", cam)
            fr.evaluate("h=>{for (const k of ['horses','kick']) for (const o of __layers[k]) o.visible=!h}", hide)
            fr.evaluate(f"__seek({ts})"); fr.wait_for_function("window.__ready===true", timeout=1800000)
            for k in range(3): fr.evaluate(f"__advance({dt})")
            if hide: fr.evaluate("()=>{for (const k of ['horses','kick']) for (const o of __layers[k]) o.visible=false}")
            t1 = time.time()
            for i in range(n):
                if cam == "free" and spec1: fr.evaluate("s=>{window.__spec=s}", lerp_spec(spec, spec1, i / max(1, n - 1)))
                pg.screenshot(path=f"{out}/{i:04d}.jpg", type="jpeg", quality=92)
                fr.evaluate(f"__advance({dt})")
            print(" ", name, round(ts, 2), n, "frames", round((time.time() - t1) / n, 1), "s/frame", flush=True)
        b.close()

if __name__ == "__main__":
    want = sys.argv[1:]
    names = [k for k in CLIPS if k in want or CLIPS[k][0] in want]
    order = []
    for k in names:
        if CLIPS[k][0] not in order: order.append(CLIPS[k][0])
    for c in order: film_course(c, [k for k in names if CLIPS[k][0] == c])
    print("done", flush=True)
