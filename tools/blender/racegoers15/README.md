# Crowd set 15: racegoers on real bodies (27 Dec 2026). In the test look only (?surf=1&deep=12)

Twenty-seven people (`set15.py`): 0-15 standing, as set 14; 16-21 seated; 22-26 bare-headed or in shirtsleeves (from the owner's photograph of Ascot).
Bodies from MakeHuman (CC0): `git clone https://github.com/makehumancommunity/makehuman`, then `MH=<clone>/makehuman/data`. `body.py` shapes and poses
them, `people.py` cuts the clothes round them and slims each one (`BUDGET`: near about 4,000 to 5,100 triangles, far about 510 to 680), `poses.py` has the
poses. Hats: `../people_racegoers.py`. Names ending _cl, _cr clap and _w wave in the race view.
Build: `python3 build15.py` (GAME=<repo>), then for crowd_set_15 and crowd_set_15_far, from the repo root:
`python3 tools/web/glb_to_web.py assets/models/architecture/<name>.glb race-view/assets/architecture <name> --meshopt`. `sheet15.py` draws the line-up.
Paths at the top of people.py point at the cloud box: change them. Needs `pip install bpy numpy`.
Who stands where, and what they wear: `race-view/crowd-mass.js`.
