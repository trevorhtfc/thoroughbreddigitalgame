# The current script and the crib sheet of scenes, as one PDF (owner, 20 Nov 21:40).  python3 script_pdf.py
import sys, os; _a = sys.argv; sys.argv = ["x"]
import profile_sheet as P, v26
sys.argv = _a
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image as RLImage, NextPageTemplate, KeepTogether
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import mm
from PIL import Image
FD = "/home/claude/mkt/fonts/"
for n, f in (("Jost", "jost-latin-500-normal.ttf"), ("JostB", "jost-latin-600-normal.ttf"), ("Crimson", "crimson-pro-latin-700-normal.ttf"), ("CrimsonI", "crimson-pro-latin-600-italic.ttf"), ("Nunito", "nunito-latin-600-normal.ttf")):
    pdfmetrics.registerFont(TTFont(n, FD + f))
OUT = "/home/claude/mkt/deliver/Thoroughbred-trailer-script-and-scenes.pdf"
GREEN = colors.HexColor("#24443a"); GOLD = colors.HexColor("#8a6420"); INK = colors.HexColor("#2a2a24"); SOFT = colors.HexColor("#6b6a60"); LINE = colors.HexColor("#ddd5c2")
st = {"title": ParagraphStyle("t", fontName="Crimson", fontSize=30, leading=34, textColor=INK, spaceAfter=4),
      "sub": ParagraphStyle("s", fontName="Jost", fontSize=10.5, leading=14, textColor=SOFT, spaceAfter=10),
      "h": ParagraphStyle("h", fontName="JostB", fontSize=12.5, leading=16, textColor=GOLD, spaceBefore=12, spaceAfter=6),
      "cell": ParagraphStyle("c", fontName="Jost", fontSize=9, leading=11.5, textColor=INK),
      "code": ParagraphStyle("k", fontName="JostB", fontSize=9.5, leading=11.5, textColor=GOLD),
      "vo": ParagraphStyle("v", fontName="CrimsonI", fontSize=10.5, leading=12.5, textColor=GREEN),
      "snd": ParagraphStyle("n", fontName="Jost", fontSize=8.5, leading=11, textColor=SOFT),
      "note": ParagraphStyle("o", fontName="Jost", fontSize=9.5, leading=13, textColor=INK, leftIndent=10, bulletIndent=0, spaceAfter=3)}
def mmss(t): return f"{int(t // 60)}:{t % 60:04.1f}"
story = [Paragraph("Thoroughbred: trailer script", st["title"]),
         Paragraph(f"Cut 26, as it stands on 20 November 2026 · {mmss(v26.TOTAL)} long · 9:16 for Instagram · narrator: Jase (Runway voice). "
                   "Each clip's reference number matches the crib sheet at the back and the numbers on screen in story26_coded.mp4.", st["sub"])]
for code, title, clips in P.SECTIONS:
    rows = [[Paragraph("<b>Ref</b>", st["snd"]), Paragraph("<b>Time</b>", st["snd"]), Paragraph("<b>On screen</b>", st["snd"]), Paragraph("<b>Words</b>", st["snd"]), Paragraph("<b>Sound</b>", st["snd"])]]
    for i, (a, b, name, says, note) in enumerate(clips):
        rows.append([Paragraph(f"{code}.{i + 1}", st["code"]), Paragraph(f"{mmss(a)}<br/>{b - a:.1f} s", st["snd"]), Paragraph(name, st["cell"]),
                     Paragraph(says, st["vo"]) if says else "", Paragraph(note, st["snd"]) if note else ""])
    t = Table(rows, colWidths=[13 * mm, 17 * mm, 62 * mm, 56 * mm, 34 * mm], repeatRows=1)
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE), ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                           ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 4)]))
    story += [Paragraph(f"SECTION {code} · {title}", st["h"]), t]
story += [Paragraph("STILL TO DO", st["h"])]
for n in ["The narration, the race commentary and the auctioneer were all recorded on 22 Nov (one narrator take for the whole script, so it all matches).",
          "There is no animation of the winning jockey raising an arm; the winner gallops out under the confetti."]:
    story.append(Paragraph(n, st["note"], bulletText="•"))
# the crib sheets: one page per section, each its own height
crib = [f"/home/claude/mkt/deliver/profile/section-{c}.jpg" for c, _, _ in P.SECTIONS]
class Doc(BaseDocTemplate):
    pass
doc = Doc(OUT, pagesize=A4, leftMargin=14 * mm, rightMargin=14 * mm, topMargin=14 * mm, bottomMargin=14 * mm, title="Thoroughbred trailer: script and scenes", author="Thoroughbred")
fr = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
tmpls = [PageTemplate(id="script", frames=[fr], pagesize=A4)]
for k, path in enumerate(crib):
    w, h = Image.open(path).size; pw = A4[0]; ph = pw * h / w
    tmpls.append(PageTemplate(id=f"crib{k}", frames=[Frame(0, 0, pw, ph, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)], pagesize=(pw, ph)))
doc.addPageTemplates(tmpls)
for k, path in enumerate(crib):
    w, h = Image.open(path).size; pw = A4[0]; ph = pw * h / w
    story += [NextPageTemplate(f"crib{k}"), PageBreak(), RLImage(path, width=pw, height=ph)]
doc.build(story)
print(OUT, os.path.getsize(OUT) // 1024, "KB")
