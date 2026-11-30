# Stills rig: serves race-view/ locally, answers the CDN from the npm copy of three, opens a page in headless
# Chrome and saves a picture.   python3 shot.py out.png "horse-studio.html?still=1&..." [--size 1280x720] [--js "..."]
#   --sets "t,eff;t,eff"  : horse studio only, one picture per (t, eff): out-0.png, out-1.png ...
import asyncio, sys, os, threading, http.server, functools, argparse, mimetypes
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("RV_ROOT", os.path.join(HERE, "..", "..", "race-view"))      # the folder served (RV_ROOT: another copy, e.g. a frozen worktree)
NPM = os.environ.get("RV_NPM", os.path.join(HERE, "node_modules"))                 # npm i three@0.170.0 es-module-shims@1.10.0  (here, or point RV_NPM at it)
PORT = int(os.environ.get("RV_PORT", "8765"))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    h = functools.partial(Quiet, directory=ROOT)
    s = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

async def cdn(route):
    url = route.request.url
    p = url.split("/npm/", 1)[1].split("?")[0]
    pkg, rest = p.split("/", 1)
    name = pkg.split("@")[0]
    path = os.path.join(NPM, name, rest)
    if not os.path.exists(path):
        print("CDN MISS", url); await route.abort(); return
    body = open(path, "rb").read()
    await route.fulfill(body=body, content_type="application/javascript", headers={"access-control-allow-origin": "*"})

async def open_page(b, url, size, errs):
    w, h = size
    ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
    pg = await ctx.new_page()
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type in ("error",) else None)
    await pg.route("**/cdn.jsdelivr.net/**", cdn)
    await pg.goto(f"http://127.0.0.1:{PORT}/{url}")
    return ctx, pg

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("url")
    ap.add_argument("--size", default="1280x720"); ap.add_argument("--js", default=None)
    ap.add_argument("--sets", default=None); ap.add_argument("--wait", type=int, default=120000)
    a = ap.parse_args()
    size = tuple(int(x) for x in a.size.split("x"))
    serve(); errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx, pg = await open_page(b, a.url, size, errs)
        try:
            await pg.wait_for_function("window.__ready === true", timeout=a.wait)
        except Exception as e:
            print("NOT READY:", e)
        if a.js: print("js ->", await pg.evaluate(a.js))
        if a.sets:
            for k, s in enumerate(a.sets.split(";")):
                t, e = (float(x) for x in s.split(","))
                await pg.evaluate(f"window.__set({t}, {e})")
                await pg.screenshot(path=a.out.replace(".png", f"-{k}.png"))
        else:
            await pg.screenshot(path=a.out)
        await b.close()
    for e in errs[:12]: print(e)

if __name__ == "__main__":
    asyncio.run(main())
