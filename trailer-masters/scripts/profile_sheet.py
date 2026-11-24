# The film clip by clip, number-coded by section, for the owner to mark up (20 Nov).  python3 profile_sheet.py
import subprocess, os, textwrap
from PIL import Image, ImageDraw
from kit import font
M = "/home/claude/mkt/"; VID = M + "web/story26.mp4"; OUT = M + "deliver/profile/"; os.makedirs(OUT, exist_ok=True)
import sys; _argv = sys.argv; sys.argv = ["x"]
import v26, v22
sys.argv = _argv
ST = dict(zip(v26.NAMES, v26.STARTS)); G = ST["gal"]; AR = v26.AR; R = ST["race"]; C = v22.CUTS; NM = ST["nm"]
_D = {n: d for n, d, _ in v22.RACE}
RACE_ROWS = [
 ("o_epsom_gates", _D["o_epsom_gates"], "The gates burst open (Epsom); RACE in the big type", "", "A thud, the off; the heartbeat doubles"),
 ("m_epsom_hill", _D["m_epsom_hill"], "Epsom: up the hill", "Each course with its own character.", ""),
 ("m_gw_back", _D["m_gw_back"], "Goodwood: looking back up the hill", "", ""),
 ("m_york_drone", _D["m_york_drone"], "York from above", "Each contest with its own challenges.", ""),
 ("m_epsom_fest", _D["m_epsom_fest"], "Epsom: across the festival to the stands", "And every rival… with dreams of glory.", ""),
 ("low_rowley", sum(_D[k] for k in ("low_rowley", "low_ascot", "low_york", "low_goodwood", "low_epsom")), "Low head-on, flicked across five courses", "(line finishes here)", "Hooves; a thud on each cut"),
 ("m_epsom_tatt", _D["m_epsom_tatt"], "Tattenham Corner, head-on", "“…as they turn for home…” (distant commentary)", ""),
 ("m_epsom_tatt_hi", _D["m_epsom_tatt_hi"], "Tattenham Corner from above", "", ""),
 ("m_gw_turn", _D["m_gw_turn"], "Goodwood: sweeping towards the straight", "", ""),
 ("m_york_fest", _D["m_york_fest"], "York: the crowd between the stands and the festival", "“…he's beginning to make ground…” (distant commentary)", ""),
 ("m_gw_tent", _D["m_gw_tent"], "Goodwood from the tent stand", "For all the preparation.", ""),
 ("m_york_behind", _D["m_york_behind"], "York: behind the field, driving up the straight", "All the promise.", ""),
 ("m_rowley_terr", _D["m_rowley_terr"], "Rowley Mile terraces in the rain", "Everything you've built… comes down to this.", ""),
 ("m_rowley_legs", _D["m_rowley_legs"], "Rowley Mile: among the legs, rain", "(line finishes here)", ""),
 ("f_flyby", _D["f_flyby"], "The final race, Ascot: the field flies past on the bend", "", "The commentary comes forward; strings and heartbeat build to the line"),
 ("f_bend", _D["f_bend"], "Round the turn for home", "“…as they make the turn for home…” (commentator)", ""),
 ("f_headon", _D["f_headon"], "Head-on: the leaders are challenged", "“…the leaders coming under pressure now…”", ""),
 ("f_duel", _D["f_duel"], "Two draw alongside, side-on", "", ""),
 ("f_crowd", _D["f_crowd"] + _D["f_legs"], "The crowd; hooves", "“…very little between two champions as they come to the line!”", ""),
 ("f_heads", _D["f_heads"], "Heads, long lens, to the line", "", ""),
]
def rc(a, b, name, says="", note=""): return (R + a, R + b, name, says, note)
SECTIONS = [
 ("1", "THE OPENING", [
  (0.0, v26.T_TXT, "The painted landscape unfolds into Newmarket (centred)", "Newmarket. (in the score's first silence)", "A deep bass pulse; short phrases with silence between"),
  (v26.T_TXT, NM + v26.T_PUSH0, "NEWMARKET over the map", "The home of British racing. (in the next silence)", "Phrase, silence, phrase"),
  (NM + v26.T_PUSH0, NM + v26.T_BOOM1, "The name fades; the camera moves towards the Jockey Club", "And home, to the… (over a phrase; one take, re-recorded 21 Nov)", "A phrase"),
  (NM + v26.T_BOOM1, ST["jc"], "THOROUGHBRED writes itself in gold as he says it, with no gap before the word; then the map goes to black and the title stands alone", "Thoroughbred. (as the music stops)", "Silence: the name is said in it, then black"),
 ]),
 ("2", "THE GALLERY", [
  (ST["jc"], ST["jc"] + v26.J_NAME1, "The title gathers into the light, which runs slowly to the Jockey Club, goes round it and writes its name, which holds for a moment", "", "The score comes back"),
  (ST["jc"] + v26.J_NAME1, G, "The map softens behind", "", ""),
  (G, G + (v26.CEN[0] + v26.CEN[1]) / 2, "Four paintings glide past, easing as each passes the middle: The Derby (the galloping picture)", "Generations of legends.", "Distant crowd and a soft heartbeat under the paintings"),
  (G + (v26.CEN[0] + v26.CEN[1]) / 2, G + (v26.CEN[1] + v26.CEN[2]) / 2, "Gold Cup", "“What an exceptional horse!” (commentary, no subtitle)", ""),
  (G + (v26.CEN[1] + v26.CEN[2]) / 2, G + (v26.CEN[2] + v26.CEN[3]) / 2, "2000 Guineas", "Centuries of history.", ""),
  (G + (v26.CEN[2] + v26.CEN[3]) / 2, G + v26.T_WORDS, "Juddmonte International", "“A true racing great!” (commentary, no subtitle)", "The crowd swells"),
  (G + v26.T_WORDS, G + v26.T_PAINT, "NOW / THE NEXT GENERATION / IS YOURS TO SHAPE in the big type", "And now… the next generation of racehorses is yours to shape.", ""),
 ]),
 ("3", "THE NATIONAL STUD: BREED", [
  (G + v26.T_PAINT, ST["breed"], "The light leaves the gallery for the National Stud and writes its name", "", ""),
  (ST["breed"], ST["tree"], "BREED: your mares (with portraits), tap one; the stallions come up, scroll a row, tap one; Breed", "Some you will breed, drawing on generations of illustrious bloodlines.", "Whoosh in, a hit on the word"),
  (ST["tree"], ST["rev"], "Straight to the finished breeding tree: Fern Tower beside Clover Tide, the lines join, a golden pulse builds", "Where the choices of today may shape the champions of tomorrow.", ""),
  (ST["rev"], ST["zipt"], "The gold card: Paper Kite 120, turning over on “the champions of tomorrow”; it gathers into the light", "(line finishes on the card)", "Whoosh and a thump on the flip; the strings lift"),
 ]),
 ("4", "TATTERSALLS: BUY", [
  (ST["zipt"], ST["books"], "The light runs to Tattersalls and writes its name", "Others you will buy, in the historic sales ring at Tattersalls.", ""),
  (ST["books"], ST["buy"], "Book 1 lifts out of the catalogues and opens", "Where fortunes are made, and an eye for greatness can change everything.", ""),
  (ST["buy"], ST["rev2"], "BUY: only the end of the bidding: the last bid and the hammer", "(line continues; the auctioneer in the room: “Going twice… Sold!” on the gavel)", "Sale-ring murmur, a gavel"),
  (ST["rev2"], ST["fold2"], "The silver card: Lantern Hill 116", "(the line finishes as the card turns)", "Whoosh and a thump on the flip; the strings lift"),
 ]),
 ("5", "TRAIN", [
  (ST["fold2"], ST["yard"], "The card gathers into the light, which runs to the yard and writes YOUR STABLES; the name holds", "But promise alone is never enough. / In the stables, and on the historic gallops of Warren Hill…", ""),
  (ST["yard"], ST["war"], "Your stables: cut in with the cards already sweeping past, slowing to Paper Kite and Lantern Hill", "(line finishes here)", ""),
  (ST["war"], ST["war"] + v26.T_W1, "The light, already on its way, reaches Warren Hill and writes its name", "", ""),
  (ST["war"] + v26.T_W1, ST["train"], "The gallops: horses up the hill, then straight onto the app", "Potential is nurtured, talent is honed, and champions are made.", "Hooves"),
  (ST["train"], ST["ave"], "TRAIN: the app's develop screen: Paper Kite 120 to 132, bars growing across, best 1m1f–1m2f", "(“…champions are made” lands as the rating reaches 132)", "A tap; a thump as the rating lands"),
  (ST["ave"], ST["lights"], "The light runs along the banner avenue, lighting each flag; TO THE RACES", "Until at last… the great stages of racing await.", "The score builds to its peak and a hit as the name is written"),
 ]),
 ("6", "THE RACES", [
  (ST["lights"], ST["pre"], "The flags go out, last first, and the screen goes to black", "", "The music is cut: silence"),
  (ST["pre"], R, "From black: Ascot's straight, hoof-marked turf, the stalls come into view", "Beyond Newmarket… a world of racing awaits.", "Part two of the score kicks off, half as fast again; crowd murmur"),
] + [(R + v26.RAT[n], R + v26.RAT[n] + d, desc, says, snd) for (n, d, desc, says, snd) in RACE_ROWS] + [
  (ST["photo"], ST["win"], "The photo finish: slow, freeze, the print, PAPER KITE BY A NOSE", "", "Silence, a heartbeat, the shutter; then the crowd erupts and the strings swell"),
  (ST["win"], ST["end"], "The winner, confetti, +£500,000", "And in that moment…", ""),
  (ST["end"], v26.TOTAL, "BREED · BUY · TRAIN · RACE / THOROUGHBRED; fade to black", "History is made.", "The music resolves; one low note under THOROUGHBRED"),
 ]),
]
def mmss(t): return f"{int(t // 60)}:{t % 60:04.1f}"
def grab(t, h):
    p = "/tmp/_g.jpg"; subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", VID, "-frames:v", "1", "-vf", f"scale=-2:{h}", p], check=True)
    return Image.open(p).convert("RGB")
W = 1200; BG = (24, 33, 27); CREAM = (242, 236, 223); GOLD = (214, 178, 96); SOFT = (168, 172, 160)
def page(code, title, clips):
    RH = 270; TH = 240; NW = 420; img = Image.new("RGB", (W + NW, 130 + RH * len(clips) + 20), BG); d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W + NW, 104], fill=(36, 60, 54)); d.text((W + 24, 52), "YOUR NOTES", font=font("sans6", 26), fill=GOLD, anchor="lm"); d.text((36, 52), f"SECTION {code}", font=font("sans6", 30), fill=GOLD, anchor="lm")
    d.text((250, 52), title, font=font("sans6", 34), fill=CREAM, anchor="lm")
    d.text((W - 36, 52), f"{mmss(clips[0][0])} – {mmss(clips[-1][1])}", font=font("sans", 28), fill=SOFT, anchor="rm")
    for i, (a, b, name, says, note) in enumerate(clips):
        y = 124 + i * RH; dur = b - a
        if i: d.line([(30, y - 12), (W + NW - 30, y - 12)], fill=(52, 66, 58), width=2)
        d.rounded_rectangle([W + 10, y + 2, W + NW - 30, y + TH - 2], 14, fill=(238, 233, 220), outline=(120, 124, 112), width=2)       # a pale box to write in
        ts = [a + dur * 0.5] if dur < 1.5 else [a + min(0.6, dur * 0.25), b - min(0.5, dur * 0.2)]
        x = 30
        for t in ts:
            th = grab(t, TH); img.paste(th, (x, y)); x += th.width + 8
        tx = 30 + 2 * 135 + 8 + 26
        d.text((tx, y + 2), f"{code}.{i + 1}", font=font("sans6", 44), fill=GOLD)
        d.text((tx + 120, y + 14), f"{mmss(a)} – {mmss(b)}   ·   {dur:.1f} s", font=font("sans", 26), fill=SOFT)
        yy = y + 62
        for ln in textwrap.wrap(name, 46): d.text((tx, yy), ln, font=font("sans6", 30), fill=CREAM); yy += 38
        yy += 6
        if says:
            for ln in textwrap.wrap("Says: " + says, 56): d.text((tx, yy), ln, font=font("italic", 30), fill=(232, 207, 142)); yy += 36
        if note:
            for ln in textwrap.wrap("Sound: " + note, 60): d.text((tx, yy + 4), ln, font=font("sans", 24), fill=SOFT); yy += 30
    img.save(f"{OUT}section-{code}.jpg", quality=88); print(code, img.size)
if __name__ == "__main__":
    for code, title, clips in SECTIONS: page(code, title, clips)
    pages = [Image.open(f"{OUT}section-{c}.jpg") for c, _, _ in SECTIONS]
    pages[0].save(OUT + "thoroughbred-trailer-clips.pdf", save_all=True, append_images=pages[1:], resolution=110)
