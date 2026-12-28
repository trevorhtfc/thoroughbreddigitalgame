# Trees, bushes and hedges in real leaves (28 Dec 2026). In the test look only (?surf=1&deep=12; &leaves=0 for the old ones)

1. Leaves and bark: ambientCG, CC0, from github.com/zuujis-cc0/ambientcg-atlases (LeafSet001, 010, 016, 024 at 2K) and ambientcg-materials-bark (Bark001 at 1K).
2. `LEAVES=<ambientcg-atlases> OUT=<folder> python3 sprays.py` builds eight leafy branches from those leaves and pictures them (needs `pip install bpy opencv-python-headless`).
3. `SPRAYS=<folder> BARK=<ambientcg-materials-bark> python3 pack.py` makes race-view/assets/trees/sprays.webp, sprays_n.webp, bark.webp. The greens are set there (`GREEN`).
4. `python3 trees.py ../../../assets/models/trees/trees_real.glb`, then from the repo root `python3 tools/web/glb_to_web.py assets/models/trees/trees_real.glb race-view/assets/trees trees_real --meshopt`.

Same names and sizes as trees_soft, so every course's planting uses it as it stands; bush_a to bush_c are new (low festival planting). How they are lit: `race-view/foliage.js`.
