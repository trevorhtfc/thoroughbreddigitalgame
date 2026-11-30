# A film of the race view, made of stepped stills.
#   python3 film.py out.mp4 "final-furlong.html?still=1&t=..." --frames 150 --fps 30 [--size 1280x720] [--strip 8] [--step 0.0333]
#   --strip N: also saves out-strip.jpg, N frames evenly spaced, for a quick look
#   --pre "js": run once the page is ready (e.g. hide the bar)
import asyncio, sys, os, io, argparse, subprocess, shutil
from PIL import Image
import shot
from playwright.async_api import async_playwright

HIDE = "document.querySelectorAll('.bar, .show, #dock, .dock, .tv, .diag').forEach(e => e.style.display='none')"

async def film(a):
    size = tuple(int(x) for x in a.size.split("x"))
    tmp = a.out + ".frames"; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    shot.serve() if not a.noserve else None
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx, pg = await shot.open_page(b, a.url, size, errs)
        await pg.wait_for_function("window.__ready === true", timeout=240000)
        if not a.keepui: await pg.evaluate(HIDE)
        if a.pre: await pg.evaluate(a.pre)
        step = a.step or 1 / a.fps
        for k in range(a.frames):
            await pg.evaluate(f"window.__advance({step})")
            await pg.screenshot(path=f"{tmp}/f{k:04d}.jpg", type="jpeg", quality=92)
        await b.close()
    for e in sorted(set(errs))[:8]: print(e)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(a.fps), "-i", f"{tmp}/f%04d.jpg", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", a.out], check=True)
    if a.strip:
        n = a.strip; idx = [round(i * (a.frames - 1) / (n - 1)) for i in range(n)] if not a.stripfirst else list(range(n))
        ims = [Image.open(f"{tmp}/f{i:04d}.jpg") for i in idx]
        cols = a.stripcols or n; w, h = ims[0].size; sc = a.stripw / w; tw, th = int(w * sc), int(h * sc)
        sheet = Image.new("RGB", (cols * tw, ((n + cols - 1) // cols) * th))
        for k, im in enumerate(ims): sheet.paste(im.resize((tw, th)), ((k % cols) * tw, (k // cols) * th))
        sheet.save(a.out.replace(".mp4", "-strip.jpg"), quality=86)
    if not a.keep: shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("url")
    ap.add_argument("--frames", type=int, default=90); ap.add_argument("--fps", type=int, default=30); ap.add_argument("--step", type=float, default=0)
    ap.add_argument("--size", default="1280x720"); ap.add_argument("--strip", type=int, default=0); ap.add_argument("--stripcols", type=int, default=0)
    ap.add_argument("--stripw", type=int, default=480); ap.add_argument("--stripfirst", action="store_true")
    ap.add_argument("--pre", default=None); ap.add_argument("--keep", action="store_true"); ap.add_argument("--keepui", action="store_true"); ap.add_argument("--noserve", action="store_true")
    asyncio.run(film(ap.parse_args()))
