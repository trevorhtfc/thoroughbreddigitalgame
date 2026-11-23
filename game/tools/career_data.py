"""Writes game/js/career/data.js: everything the career hub (career.html) reads, as one script.
  - the racing year: tools/calendar/calendar.json (the agreed draft calendar: 416 meetings, 2,836 races)
  - the week-by-week notes: tools/calendar/sheet.py (NOTES)
  - the stallions and mares: js/rules.js (PROFILE_ROWS, the board game's snapshot)
  - the rival stables: assets/newmarket/silks.json (the opposition silks and their tiers 1 to 4)
python3 game/tools/career_data.py"""
import ast, json, re, datetime as dt
from pathlib import Path
game = Path(__file__).resolve().parent.parent
repo = game.parent
J = json.load(open(repo / "tools/calendar/calendar.json"))
D = dt.date.fromisoformat
notes = ast.literal_eval(re.search(r"NOTES = (\{.*?\n\})", (repo / "tools/calendar/sheet.py").read_text(), re.S).group(1))

WINTER = [("Winter 1", "November"), ("Winter 2", "December"), ("Winter 3", "January"), ("Winter 4", "February"), ("Winter 5", "March")]
WSTART = [dt.date(2026, 11, 9), dt.date(2026, 12, 7), dt.date(2027, 1, 4), dt.date(2027, 2, 1), dt.date(2027, 3, 1)]
WEND = [dt.date(2026, 12, 6), dt.date(2027, 1, 3), dt.date(2027, 1, 31), dt.date(2027, 2, 28), dt.date(2027, 3, 21)]
def span(w):
    if w <= 33:
        a = dt.date(2026, 3, 23) + dt.timedelta(days=7 * (w - 1)); return a, a + dt.timedelta(days=6)
    return WSTART[w - 34], WEND[w - 34]
PHASE = lambda w: "Spring" if w <= 6 else "Early summer" if w <= 12 else "High summer" if w <= 22 else "Autumn" if w <= 30 else "Back end" if w <= 33 else "Winter"

# RACING ABROAD (step 9; owner, 20 Nov: "big Group races abroad only: Ireland, the Arc meeting at Longchamp and key French
# Group 1s, the Japan Cup, the Dubai festival, the Breeders' Cup, no American dirt racing"). The big days, on the 2026
# dates, added to the agreed calendar here (its own file is left as it is). Winner's prize in pounds, roughly the real one.
# Each course races in 3D on a built course of a like shape (its stand-in), and is shown by its own name.
ABROAD_COURSES = {   # name: (region, stand-in, straight furlongs)
    "The Curragh": ("Ireland", "Newmarket", 6), "Leopardstown": ("Ireland", "York", 5),
    "ParisLongchamp": ("France", "Ascot", 5), "Chantilly": ("France", "Sandown", 5), "Deauville": ("France", "Newmarket", 7), "Saint-Cloud": ("France", "Doncaster", 5),
    "Meydan": ("Dubai", "York", 6), "Tokyo": ("Japan", "York", 5), "Keeneland": ("USA", "Chester", 5), "Flemington": ("Australia", "York", 6)}
G1, G1Y, G2 = "110–125", "100–115", "105–118"
ABROAD = [   # date, course, meeting, [(time, race, type, ages, sex, trip, furlongs, prize, ratings, field, note)]
    ("2026-03-28", "Meydan", "Dubai World Cup night", [("5:40pm", "Dubai Gold Cup", "Group 2", "4yo+", "", "2m", 16, 450000, G2, "6–14", "The stayers' night out"),
        ("7:15pm", "Al Quoz Sprint", "Group 1", "3yo+", "", "6f", 6, 550000, G1, "6–14", "World Cup night's sprint"),
        ("8:35pm", "Dubai Turf", "Group 1", "4yo+", "", "1m1f", 9, 1700000, G1, "6–14", "World Cup night's mile and a furlong"),
        ("9:15pm", "Dubai Sheema Classic", "Group 1", "4yo+", "", "1m4f", 12, 2000000, G1, "6–14", "World Cup night's richest turf race")]),
    ("2026-05-10", "ParisLongchamp", "The French Guineas", [("3:05pm", "Poule d'Essai des Pouliches", "Group 1", "3yo", "F", "1m", 8, 300000, G1, "6–14", "The French 1000 Guineas"),
        ("3:45pm", "Poule d'Essai des Poulains", "Group 1", "3yo", "C", "1m", 8, 300000, G1, "6–14", "The French 2000 Guineas")]),
    ("2026-05-23", "The Curragh", "Irish Guineas Festival: Saturday", [("4:15pm", "Irish 2000 Guineas", "Group 1", "3yo", "C", "1m", 8, 250000, G1, "6–14", "The Irish Classic for colts")]),
    ("2026-05-24", "The Curragh", "Irish Guineas Festival: Sunday", [("3:40pm", "Tattersalls Gold Cup", "Group 1", "4yo+", "", "1m2f", 10, 200000, G1, "6–14", ""),
        ("4:15pm", "Irish 1000 Guineas", "Group 1", "3yo", "F", "1m", 8, 250000, G1, "6–14", "The Irish Classic for fillies")]),
    ("2026-06-07", "Chantilly", "Prix du Jockey Club day", [("4:20pm", "Prix du Jockey Club", "Group 1", "3yo", "C", "1m2f", 10, 700000, G1, "6–14", "The French Derby")]),
    ("2026-06-14", "Chantilly", "Prix de Diane day", [("4:20pm", "Prix de Diane", "Group 1", "3yo", "F", "1m2f", 10, 500000, G1, "6–14", "The French Oaks")]),
    ("2026-06-27", "The Curragh", "Irish Derby Festival: Derby day", [("4:45pm", "Irish Derby", "Group 1", "3yo", "CF", "1m4f", 12, 650000, G1, "6–14", "The Irish Classic: Epsom's horses come on here")]),
    ("2026-06-28", "The Curragh", "Irish Derby Festival: Sunday", [("3:30pm", "Pretty Polly Stakes", "Group 1", "3yo+", "F", "1m2f", 10, 200000, G1, "6–14", "")]),
    ("2026-07-05", "Saint-Cloud", "Grand Prix de Saint-Cloud day", [("3:30pm", "Grand Prix de Saint-Cloud", "Group 1", "4yo+", "", "1m4f", 12, 300000, G1, "6–14", "")]),
    ("2026-07-18", "The Curragh", "Irish Oaks day", [("4:15pm", "Irish Oaks", "Group 1", "3yo", "F", "1m4f", 12, 300000, G1, "6–14", "The Irish Classic for staying fillies")]),
    ("2026-08-09", "The Curragh", "Phoenix Stakes day", [("3:15pm", "Phoenix Stakes", "Group 1", "2yo", "CF", "6f", 6, 150000, G1Y, "6–14", "Ireland's first two-year-old Group 1")]),
    ("2026-08-09", "Deauville", "Prix Maurice de Gheest day", [("3:20pm", "Prix Maurice de Gheest", "Group 1", "3yo+", "", "7f", 7, 200000, G1, "6–14", "On Deauville's straight")]),
    ("2026-08-16", "Deauville", "Prix Jacques le Marois day", [("3:40pm", "Prix Jacques le Marois", "Group 1", "3yo+", "", "1m", 8, 500000, G1, "6–14", "Deauville's big mile")]),
    ("2026-08-23", "Deauville", "Prix Morny day", [("3:05pm", "Prix Morny", "Group 1", "2yo", "CF", "6f", 6, 200000, G1Y, "6–14", "France's top two-year-old sprint")]),
    ("2026-09-12", "Leopardstown", "Irish Champions Festival: Leopardstown", [("4:15pm", "Matron Stakes", "Group 1", "3yo+", "F", "1m", 8, 200000, G1, "6–14", ""),
        ("5:25pm", "Irish Champion Stakes", "Group 1", "3yo+", "", "1m2f", 10, 900000, G1, "6–14", "One of the year's great races")]),
    ("2026-09-13", "The Curragh", "Irish Champions Festival: The Curragh", [("2:40pm", "Moyglare Stud Stakes", "Group 1", "2yo", "F", "7f", 7, 250000, G1Y, "6–14", ""),
        ("3:15pm", "National Stakes", "Group 1", "2yo", "CF", "7f", 7, 250000, G1Y, "6–14", "Ireland's top two-year-old race"),
        ("3:50pm", "Flying Five Stakes", "Group 1", "3yo+", "", "5f", 5, 200000, G1, "6–14", ""),
        ("4:25pm", "Irish St Leger", "Group 1", "3yo+", "", "1m6f", 14, 250000, G1, "6–14", "")]),
    ("2026-09-13", "ParisLongchamp", "Arc trials day", [("3:10pm", "Prix Niel", "Group 2", "3yo", "CF", "1m4f", 12, 90000, G2, "6–14", "The three-year-olds' Arc trial"),
        ("4:20pm", "Prix Vermeille", "Group 1", "3yo+", "F", "1m4f", 12, 250000, G1, "6–14", "The fillies' Arc trial")]),
    ("2026-10-04", "ParisLongchamp", "Arc day", [("1:20pm", "Prix Marcel Boussac", "Group 1", "2yo", "F", "1m", 8, 250000, G1Y, "6–14", ""),
        ("1:55pm", "Prix Jean-Luc Lagardère", "Group 1", "2yo", "CF", "7f", 7, 250000, G1Y, "6–14", ""),
        ("2:30pm", "Prix de l'Opéra", "Group 1", "3yo+", "F", "1m2f", 10, 300000, G1, "6–14", ""),
        ("3:05pm", "Prix du Cadran", "Group 1", "4yo+", "", "2m4f", 20, 200000, G1, "6–14", "France's Gold Cup"),
        ("3:40pm", "Prix de l'Abbaye", "Group 1", "2yo+", "", "5f", 5, 200000, G1, "6–20", "The fastest five furlongs in France"),
        ("4:20pm", "Prix de l'Arc de Triomphe", "Group 1", "3yo+", "CF", "1m4f", 12, 2400000, G1, "10–20", "Europe's greatest race"),
        ("5:00pm", "Prix de la Forêt", "Group 1", "3yo+", "", "7f", 7, 250000, G1, "6–14", "")]),
    ("2026-10-30", "Keeneland", "Breeders' Cup: Future Stars Friday", [("6:05pm", "Breeders' Cup Juvenile Fillies Turf", "Group 1", "2yo", "F", "1m", 8, 350000, G1Y, "6–14", "On turf, in Kentucky"),
        ("7:15pm", "Breeders' Cup Juvenile Turf", "Group 1", "2yo", "CF", "1m", 8, 350000, G1Y, "6–14", "On turf, in Kentucky")]),
    ("2026-10-31", "Keeneland", "Breeders' Cup: Saturday", [("5:35pm", "Breeders' Cup Turf Sprint", "Group 1", "3yo+", "", "5f", 5, 350000, G1, "6–14", ""),
        ("6:45pm", "Breeders' Cup Filly & Mare Turf", "Group 1", "3yo+", "F", "1m2f", 10, 700000, G1, "6–14", ""),
        ("7:55pm", "Breeders' Cup Mile", "Group 1", "3yo+", "", "1m", 8, 700000, G1, "6–14", ""),
        ("9:05pm", "Breeders' Cup Turf", "Group 1", "3yo+", "", "1m4f", 12, 1500000, G1, "6–14", "The richest turf race in America")]),
    # (owner, 23 Nov: "Melbourne Cup would be the other to stick in": the first Tuesday in November, a handicap over two miles)
    ("2026-11-03", "Flemington", "Melbourne Cup day", [("4:00am", "Melbourne Cup", "Group 1 handicap", "3yo+", "", "2m", 16, 2200000, "100–120", "12–24", "The race that stops a nation: a handicap over two miles")]),
    ("2026-11-29", "Tokyo", "Japan Cup day", [("3:40pm", "Japan Cup", "Group 1", "3yo+", "", "1m4f", 12, 2500000, G1, "10–18", "The world comes to Tokyo")]),
]
def week_of(d):
    for w in range(1, 39):
        a, b = span(w)
        if a <= D(d) <= b: return w
    raise SystemExit("no week for " + d)
for c, (reg, sb, st) in ABROAD_COURSES.items():
    J["courses"][c] = dict(name=c, level="A", surface="Turf", trips=[5, 6, 7, 8, 10, 12, 16], straight=st, field=20, tier="abroad", standin=sb, region=reg, scenery="")
for d, c, mt, rs in ABROAD:
    J["fixtures"].append(dict(date=d, course=c, meeting=mt, kind="Abroad", evening=False, week=week_of(d)))
    for i, (tm, nm, ty, ag, sx, dist, f, prize, ratings, field, note) in enumerate(rs):
        J["races"].append(dict(week=week_of(d), date=d, course=c, track=c, meeting=mt, kind="Abroad", no=i + 1, time=tm, race=nm, type=ty, cls=1, band="0-125" if "handicap" in ty else "", ages=ag, sex=sx,
                               dist=dist, f=f, course_type="Round" if f > 6 else "Straight", prize=prize, field=field, ratings=ratings, big=True, note=note))
# (added at the end: the races and meetings already in saved careers keep their numbers)
fx = J["fixtures"]; idx = {(f["date"], f["course"]): i for i, f in enumerate(fx)}
meetings = [[f["date"], f["course"], f["meeting"], f["kind"], 1 if f["evening"] else 0, f["week"]] for f in fx]
races = []
for r in J["races"]:
    lo, hi = [int(x) for x in r["field"].split("–")]
    races.append([idx[(r["date"], r["course"])], r["time"], r["race"], r["type"], r["cls"], r["band"], r["ages"], r["sex"], r["f"], r["dist"],
                  1 if r["course_type"] == "Straight" else 0, r["prize"], lo, hi, r["ratings"], 1 if r["big"] else 0, r["note"]])
# the week's headline, as a racing fan would call it
TITLE = {1: "The Lincoln", 2: "All-Weather Finals Day", 3: "Spring gets going", 4: "The Craven Meeting", 5: "The Classic trials", 6: "The Guineas",
         7: "Chester's May Festival", 8: "The Dante and the Lockinge", 9: "Goodwood and the Temple Stakes", 10: "The Brigadier Gerard evening", 11: "The Derby",
         12: "The week before Ascot", 13: "Royal Ascot", 14: "The Northumberland Plate", 15: "The Eclipse", 16: "The July Festival", 17: "Super Sprint week",
         18: "The King George", 19: "Glorious Goodwood", 20: "The Shergar Cup", 21: "Hungerford Day", 22: "The Ebor Festival", 23: "The Celebration Mile",
         24: "The Sprint Cup", 25: "The St Leger", 26: "The Ayr Gold Cup", 27: "The Cambridgeshire", 28: "Sun Chariot Day", 29: "Future Champions",
         30: "Champions Day", 31: "The Futurity Trophy", 32: "Newmarket's Final Meeting", 33: "The November Handicap", 34: "Winter on the all-weather",
         35: "Christmas racing", 36: "New Year: everyone a year older", 37: "The Winter Derby", 38: "The last of winter"}
weeks = []
for w in range(1, 39):
    a, b = span(w)
    fw = [f for f in fx if f["week"] == w]
    heads = []
    for f in sorted(fw, key=lambda f: f["date"]):
        if f["kind"] in ("Festival", "Premier"):
            m = re.sub(r",? ?(day \d|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday).*$", "", f["meeting"].split(":")[0]).strip()
            m = m if f["course"].split(" ")[0] in m or "Royal Ascot" in m or "Glorious" in m else f"{m}, {f['course']}"
            if m not in heads: heads.append(m)
    g1 = [r["race"] for r in J["races"] if r["week"] == w and r["type"] == "Group 1"]
    label = f"Week {w}" if w <= 33 else WINTER[w - 34][0]
    weeks.append(dict(w=w, label=label, title=TITLE[w], a=a.isoformat(), b=b.isoformat(), phase=PHASE(w), note=notes.get(w, ""), heads=heads[:4], g1=g1,
                      n=len(fw), winter=w > 33))
# the generic course each course races on in 3D until it has its own build (owner, 23 Nov: "any course that hasn't been
# built needs to use a generic course for now"; the choices are courses/generic/stand-ins.json, 19 and 20 Nov)
GEN = json.load(open(repo / "courses/generic/stand-ins.json"))
gen_of = {k: v["generic"] for k, v in GEN["courses"].items()}
for k, v in GEN.get("overseas", {}).items():
    if isinstance(v, dict) and "generic" in v: gen_of[k.split(" (")[0]] = v["generic"]
gen_of.update({"The Curragh": "gen-park-r-big", "Leopardstown": "gen-park-l-big", "Flemington": "gen-park-l-big", "Keeneland": "gen-ring-l-us"})   # (not in the list: like shapes)
courses = {k: dict(level=c["level"], surface=c["surface"], straight=c["straight"], standin=c["standin"], tier=c["tier"], region=c["region"], field=c["field"], generic=gen_of.get(k, "gen-park-l-big"))
           for k, c in J["courses"].items()}
missing = sorted(k for k in J["courses"] if k not in gen_of); print("no generic chosen (the Park, left-handed):", missing)

rules = (game / "js/rules.js").read_text()
rows = json.loads(re.search(r"const PROFILE_ROWS = (\[.*?\]);", rules, re.S).group(1))
retired = set(json.loads(re.search(r"const RETIRED = new Set\((\[.*?\])\)", rules).group(1)))
five = {"Night of Thunder", "No Nay Never"}          # 5 stars in the digital game (owner, 15 Nov)
stallions, mares = [], []
for row in rows:
    name, st, stars, base, opt, mn, mx, peak, ground, vers, fee, line, code, blocked = row.split("|")
    fee = int(re.sub(r"[^\d]", "", fee) or 0)
    rec = dict(name=name, stars=5 if name in five else int(stars), opt=opt, min=mn, max=mx, peak=peak, ground=ground.split("/"), fee=fee,
               line=line, code=code, blocked=[b for b in blocked.split("/") if b])   # (the live game's breeding rules use these: rules.js -> pairProblem, lotMatch)
    if st == "1":
        if name not in retired: stallions.append(rec)
    else: mares.append(rec)
A = json.loads(re.search(r"const NAME_A = (\[.*?\]);", rules).group(1)); B = json.loads(re.search(r"const NAME_B = (\[.*?\]);", rules).group(1))
silks = json.load(open(game / "assets/newmarket/silks.json"))
rivals = [dict(name=s["name"], tier=s["tier"], pic=s["menu"], silk=s["id"]) for s in silks["silks"]]   # silk: its 3D colours in the race view (assets/silks-3d/<id>.png)

out = dict(weeks=weeks, meetings=meetings, races=races, courses=courses, stallions=stallions, mares=mares, rivals=rivals, nameA=A, nameB=B)
text = "// Built by game/tools/career_data.py from tools/calendar/calendar.json, js/rules.js and the silks. Don't edit by hand.\nwindow.CAREER_DATA = " + json.dumps(out, separators=(",", ":"), ensure_ascii=False) + ";\n"
(game / "js/career/data.js").write_text(text)
print("data.js", len(text), len(weeks), "weeks", len(meetings), "meetings", len(races), "races", len(stallions), "stallions", len(mares), "mares", len(rivals), "rivals")
