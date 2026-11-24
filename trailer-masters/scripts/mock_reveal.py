# Mock-up stills: the game's own reveal over the dimmed stud map, with the name set into the card's empty lower panel.
import glob
from PIL import Image, ImageDraw
from kit import *
import look, mock_card as MC, mock_stud as MS
M = "/home/claude/mkt/"
FS = sorted(glob.glob(M + "frames/reveal_gold_full/*.png"))
def frame(i, rays=0.8, name_a=0.0):
    img = MS.bg(); look.kicker_line(img, "THE NATIONAL STUD", 150)
    from PIL import ImageChops
    img = ImageChops.add(img, Image.merge("RGB", [MC.rays(img.size, W // 2, 900, rays).point(lambda v: int(v * k)) for k in (1.0, 0.75, 0.35)]))
    c = Image.open(FS[i]).convert("RGBA"); c = c.crop(c.split()[3].getbbox() or (0, 0, c.width, c.height))
    k = 860 / c.width; c = c.resize((860, int(c.height * k)), Image.LANCZOS)
    y0 = 250; img.paste(c.convert("RGB"), ((W - c.width) // 2, y0), c.split()[3])
    if name_a > 0:
        y = y0 + c.height + 40
        look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), "PAPER KITE", font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), name_a, blur=10, sh=200)
        look.kicker_line(img, "GOLD · 2YO COLT", y + 96, alpha=name_a, size=32)
    return img
if __name__ == "__main__":
    P = [("6  Power-up, the turn", frame(35, 0.3)), ("7  Face up, rating counts", frame(130, 0.5)), ("8  Gold: burst and shine", frame(200, 1.0)), ("9  The tag, the name", frame(410, 0.7, 1.0))]
    sheet = Image.new("RGB", (4 * 430 + 10, 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + i * 430; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, 50)); d.text((x, 12), lab, font=font("sans6", 26), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_reveal.jpg", quality=90)
