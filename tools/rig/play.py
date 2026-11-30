# Plays the race view live (not stills) for a while and reports errors.  python3 play.py "final-furlong.html?..." [seconds]
import asyncio, sys, shot
from playwright.async_api import async_playwright
async def main():
    url, secs = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 20
    shot.serve(); errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx, pg = await shot.open_page(b, url, (960, 540), errs)
        pg.on("console", lambda m: errs.append("warn: " + m.text) if m.type == "warning" and "life" in m.text.lower() else None)
        await pg.wait_for_function("document.getElementById('loading') && document.getElementById('loading').hidden", timeout=240000)
        await pg.wait_for_timeout(int(secs * 1000))
        print("problems:", await pg.evaluate("JSON.stringify(window.__problems || [])"), "| stage:", await pg.evaluate("window.__stage"))
        if len(sys.argv) > 3: await pg.screenshot(path=sys.argv[3])
        await b.close()
    print("errors:", sorted(set(errs))[:10])
asyncio.run(main())
