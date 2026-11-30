# Contact sheet: many stills in one picture.  python3 sheet.py out.jpg COLS WxH "label|url" "label|url" ...
#   a url may end with "@@t,eff" to call window.__set(t, eff) first (horse studio)
import asyncio, sys, io
from PIL import Image, ImageDraw
import shot
from playwright.async_api import async_playwright
async def main():
    out, cols, size = sys.argv[1], int(sys.argv[2]), tuple(int(x) for x in sys.argv[3].split("x"))
    items = [a.split("|", 1) for a in sys.argv[4:]]
    shot.serve(); errs = []; ims = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        sem = asyncio.Semaphore(4)
        async def one(label, url):
            async with sem:
                pre = None
                if "@@" in url: url, pre = url.split("@@")
                ctx, pg = await shot.open_page(b, url, size, errs)
                try: await pg.wait_for_function("window.__ready === true", timeout=180000)
                except Exception as e: errs.append("NOT READY " + label)
                if pre:
                    if pre[0].isdigit(): await pg.evaluate(f"window.__set({pre})")
                    else: await pg.evaluate(pre)
                    await pg.wait_for_timeout(150)
                png = await pg.screenshot(); await ctx.close()
                return label, Image.open(io.BytesIO(png)).convert("RGB")
        ims = await asyncio.gather(*[one(l, u) for l, u in items])
        await b.close()
    w, h = size; rows = (len(ims) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * w, rows * h), "white"); d = ImageDraw.Draw(sheet)
    for k, (label, im) in enumerate(ims):
        x, y = (k % cols) * w, (k // cols) * h; sheet.paste(im, (x, y)); d.rectangle((x, y, x + 7 * len(label) + 8, y + 14), fill="white"); d.text((x + 4, y + 1), label, fill="black")
    sheet.save(out, quality=88)
    for e in sorted(set(errs))[:10]: print(e)
asyncio.run(main())
