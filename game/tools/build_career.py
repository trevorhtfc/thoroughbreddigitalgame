"""Builds the career hub (prototype): game/career.html from game/src/career.src.html (the icons and the horse mark
dropped in, as tools/build.py does for the game's own page) and game/js/career/data.js (tools/career_data.py).
The hub loads the game's own board (js/board.js, js/life.js: run tools/build.py first if their sources changed).

python3 game/tools/build_career.py"""
import base64, json, re, runpy
from pathlib import Path
here = Path(__file__).resolve().parent.parent
src = here / "src"
runpy.run_path(str(here / "tools" / "career_data.py"))
icons = json.load(open(src / "icons.json"))
def icon(m):
    if m.group(1) not in icons: raise SystemExit(f"no icon {m.group(1)}")
    return icons[m.group(1)]
page = (src / "career.src.html").read_text()
page = page.replace("%%HORSE%%", "data:image/png;base64," + base64.b64encode((src / "horse-mark.png").read_bytes()).decode())
# only the icons the hub's screens use (js/career/ui.js: ico("...") and the to-do icons)
ui = (here / "js" / "career" / "ui.js").read_text()
used = sorted(set(re.findall(r'ico\("([a-z-]+)"\)', ui)) | set(re.findall(r'[a-z]+: "([a-z-]+)"', re.search(r"const TDI = \{(.*?)\}", ui).group(1))))
for k in used:
    if k not in icons: raise SystemExit(f"no icon {k}")
page = page.replace("%%ICONSET%%", ", ".join(f'"{k}": `{icons[k]}`' for k in used))
page = re.sub(r"%%ICON:([a-z-]+)%%", icon, page)
assert not re.findall(r"%%[A-Z]+[^%]*%%", page)
# (owner, 24 Nov: a new career "loaded to week 4" on his phone: it had kept an old copy of the career's scripts) every
# local script and stylesheet the page loads carries a version from its own contents, so a browser never runs an old
# copy beside a new page
import hashlib
def versioned(m):
    f = here / m.group(2)
    if not f.exists() or "?" in m.group(2): return m.group(0)
    return f'{m.group(1)}{m.group(2)}?v={hashlib.sha1(f.read_bytes()).hexdigest()[:10]}"'
page = re.sub(r'((?:src|href)=")((?:js|css)/[^"?]+\.(?:js|css))"', versioned, page)
page = re.sub(r'(src=")(silks-paint\.js)"', lambda m: f'{m.group(1)}{m.group(2)}?v={hashlib.sha1((here.parent / "race-view" / "silks-paint.js").read_bytes()).hexdigest()[:10]}"' if (here.parent / "race-view" / "silks-paint.js").exists() else m.group(0), page)
(here / "career.html").write_text(page)
print("career.html", len(page))
