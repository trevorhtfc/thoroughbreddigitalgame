# Storyboard stills: the auction as the game plays it (the game's own bidding screen, big), the silver reveal and the
# stable strip; then the light to Your Stables, the bronze already in the yard, the stables screen, and the string
# with the races they're aimed at.
import glob, json, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
from kit import *
import look, story, hub, mock_trans as MT, mock_tatts as TT, mock_draw as MD, trans_jc_stud as TJ
M = "/home/claude/mkt/"
AUC = sorted(glob.glob(M + "frames/u4_auction/*.jpg")); STAB = sorted(glob.glob(M + "frames/u4_stables/*.jpg"))
J = json.load(open(M + "trails.json"))

def app(img, f, scale=0.84, y0=40):
    """The game's own screen, big, with a gold edge, over the background."""
    s = Image.open(f).convert("RGB"); w = int(W * scale); h = int(H * scale); s = s.resize((w, h), Image.LANCZOS)
    x0 = (W - w) // 2
    img = TT.shadowed(img, Image.merge("RGBA", [*s.split(), rounded_mask((w, h), 40)]), x0, y0)
    ImageDraw.Draw(img).rounded_rectangle([x0 - 3, y0 - 3, x0 + w + 3, y0 + h + 3], 42, outline=GOLD, width=3)
    return img, (x0, y0, w, h)

def tap(img, x, y, r=60, a=1.0):
    """A finger's tap: a soft ring pulsing out from the button."""
    lay = Image.new("RGB", img.size, (0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse([x - r, y - r, x + r, y + r], outline=(255, 244, 220), width=6); d.ellipse([x - 26, y - 26, x + 26, y + 26], fill=(255, 244, 220))
    return ImageChops.add(img, lay.filter(ImageFilter.GaussianBlur(4)).point(lambda v: int(v * 0.8 * a)))

def card_of(folder, width):
    c = Image.open(sorted(glob.glob(M + f"frames/{folder}/*.png"))[-1]).convert("RGBA"); c = c.crop(c.split()[3].getbbox())
    return c.resize((width, int(c.height * width / c.width)), Image.LANCZOS)

def reveal_still(folder, place_kick, name, sub_k):
    img = TT.tatts_bg(0.45) if "silver" in folder else story.backdrop(0, 95, 0.494, 0.8)
    look.kicker_line(img, place_kick, 150)
    c = card_of(folder, 860); img.paste(c.convert("RGB"), ((W - 860) // 2, 250), c.split()[3])
    y = 250 + c.height + 40
    look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), name, font("sans6", 72), 0.12), Image.new("RGB", img.size, look.CREAM), 1.0, blur=10, sh=200)
    look.kicker_line(img, sub_k, y + 96, size=32)
    return img

def a1():
    img, (x0, y0, w, h) = app(TT.ring_bg(0.35), AUC[0])
    return TT.sub(tap(img, W // 2, int(y0 + h * 0.758)), "…then hold your nerve.")
def a2():
    img, _ = app(TT.ring_bg(0.35), AUC[204]); return TT.sub(img, "…then hold your nerve.")
def a3():
    img, (x0, y0, w, h) = app(TT.ring_bg(0.35), AUC[560]); return TT.sub(img, "Knocked down to you.")
def a4(): return reveal_still("reveal_silver_full", "TATTERSALLS", "LANTERN HILL", "SILVER · 2YO COLT")
def a5():
    img = MT.map_at(80, 1.15, 0.494, 0.62, blur=3, dim=0.5); img = MT.dock(img, [True, True, False])
    return TT.sub(img, "A star, bought in the historic sale ring.")

def b1():
    """The light from Tattersalls to Your Stables (the game's own short route) and the name written in light."""
    S = 611; img = TJ.board_view(S, dim=0.55)
    img = TJ.comet(img, TJ.resample(J["trails"]["tatts>stables"], 60), S, tail=60)
    img = MT.dock(img, [True, True, False])
    img = MT.light_name(img, "YOUR STABLES", W // 2, 1180, 0.65)
    return TT.sub(img, "Behind the gates of your yard…")
def b2():
    img = story.backdrop(0, 95, 0.494, 0.8); look.kicker_line(img, "YOUR STABLES", 150)
    c = card_of("reveal_bronze_full", 560); img = story.place(img, c, (W - 560) // 2, 260, 1.0, glow_col=(196, 128, 72), glow=0.5)
    y = 260 + c.height + 30
    look.shadowed_mask_paste(img, look.text_mask(img.size, (W // 2, y), "HEDGE SPARROW", font("sans6", 60), 0.12), Image.new("RGB", img.size, look.CREAM), 1.0, blur=10, sh=200)
    look.kicker_line(img, "BRONZE · 3YO · ALREADY IN YOUR YARD", y + 80, size=28)
    img = MT.dock(img, [True, True, True])
    return TT.sub(img, "…your first horse is already waiting.")
def b3():
    img, _ = app(story.backdrop(0, 95, 0.494, 0.8), STAB[-1]); return TT.sub(img, "Nurture them. Shape their path.")
def b4():
    img = story.backdrop(0, 160, 0.494, 0.6); look.kicker_line(img, "YOUR STRING", 150)
    races = [("July Cup", "6f", "The July Course", 0), ("Prince of Wales's Stakes", "1m2f", "Royal Ascot", 2), ("Jockey Club Stakes", "1m4f", "The Rowley Mile", 3)]
    for i, (folder, (rn, dist, course, band)) in enumerate(zip(["reveal_gold_full", "reveal_silver_full", "reveal_bronze_full"], races)):
        x = 40 + i * 340; c = card_of(folder, 320); img = TT.shadowed(img, c, x, 260)
        rc = MD.race_card(320, "Group 1" if i < 2 else "Group 2", dist, rn, "", "", band)
        img = TT.shadowed(img, rc, x, 260 + c.height + 40)
        m = look.text_mask(img.size, (x + 160, 260 + c.height + 50 + rc.height), course, font("italic", 34), 0); look.shadowed_mask_paste(img, m, Image.new("RGB", img.size, look.KICK))
    return TT.sub(img, "Three horses. Three races. Your chapter starts here.")

if __name__ == "__main__":
    P = [("A1 The game's bidding: tap", a1()), ("A2 The duel", a2()), ("A3 Hammer down", a3()), ("A4 The reveal", a4()), ("A5 Into your stable", a5()),
         ("B1 The light to Your Stables", b1()), ("B2 The bronze is waiting", b2()), ("B3 The stables", b3()), ("B4 Your string", b4())]
    sheet = Image.new("RGB", (5 * 430 + 10, 2 * 800), (238, 234, 226)); d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(P):
        x = 10 + (i % 5) * 430; y = (i // 5) * 800; sheet.paste(im.resize((420, 747), Image.LANCZOS), (x, y + 50)); d.text((x, y + 12), lab, font=font("sans6", 24), fill=(40, 40, 36))
    sheet.save(M + "shots/mock_auc_stab.jpg", quality=90)
