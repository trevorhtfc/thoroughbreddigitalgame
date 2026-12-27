# Crowd set 15: racegoers on real bodies (27 Dec 2026, in progress; not in the race view yet)

Bodies from MakeHuman (CC0): `git clone https://github.com/makehumancommunity/makehuman`, then `MH=<clone>/makehuman/data` (needs `3dobjs/base.obj`,
`rigs/default*`, `targets/macrodetails`). `body.py` shapes and poses them; `people.py` cuts the clothes round them and slims each figure (`lighten`: near
about 4,000 to 5,000 triangles, far about 650 to 890); hats come from `../people_racegoers.py`. `poses.py`: standing, sitting, arms. `first_six.py`: the six shown
to the owner beside set 14. Paths at the top of `people.py` and `first_six.py` point at the cloud box: change them. Needs `pip install bpy numpy`.
To do: the other people, clapping, waving and field glasses (names ending _cr, _cl, _w), then the glb files, as `build_crowd_racegoers.py` does for 14.
