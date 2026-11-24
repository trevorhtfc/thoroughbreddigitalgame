import os, re, time
from playwright.sync_api import sync_playwright
NPM = "/home/claude/npm/node_modules"
def route_cdn(ctx):
    def handle(route):
        url = route.request.url
        m = re.search(r"cdn\.jsdelivr\.net/npm/(three|es-module-shims)@[^/]+/(.*)$", url)
        if not m: return route.abort()
        path = os.path.join(NPM, m.group(1), m.group(2).split("?")[0])
        if not os.path.exists(path): return route.fulfill(status=404, body="")
        ct = "application/javascript" if path.endswith(".js") else "application/octet-stream"
        route.fulfill(path=path, headers={"content-type": ct, "access-control-allow-origin": "*"})
    ctx.route("**/cdn.jsdelivr.net/**", handle)
    ctx.route(re.compile(r"https://fonts\.googleapis\.com/.*"), lambda r: r.fulfill(path="/home/claude/mkt/fonts.css", headers={"content-type":"text/css","access-control-allow-origin":"*"}))
def launch(p):
    return p.chromium.launch(channel="chrome", args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
