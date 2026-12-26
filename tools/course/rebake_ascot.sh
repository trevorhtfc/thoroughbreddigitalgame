#!/bin/bash
# Ascot's stands and bank from their settings to the race view's files (run from the repo root):
#   bash tools/course/rebake_ascot.sh [samples, default 48] [bake|stand]
# "stand" also rebuilds the stand's geometry first (after a change to courses/ascot-grandstand-assembly.json or the pieces).
set -e
PY=${PY:-python3.11}; N=${1:-48}
if [ "$2" = stand ]; then
  $PY tools/course/build_ascot_layout.py
  $PY -c "exec(open('tools/blender/build_stand_modules.py').read())" | grep -E "^ascot|kit:|Error" || true
  $PY -c "exec(open('tools/blender/stand_accents.py').read())" | grep -E "awnings|Error" || true
fi
LOOK=model $PY -c "exec(open('tools/blender/bake_static_world.py').read())" "$N" | grep -E "baked|kit|done|exported|Error"
cp assets/models/baked/{stand,site,finish}_light.jpg assets/models/baked/ground.jpg race-view/assets/baked/raw/
cp assets/models/baked/{stand,site,finish}_light.jpg assets/models/baked/{ground.jpg,bake.json} race-view/assets/baked/
$PY tools/course/make_lightmap_masks.py
$PY tools/course/smooth_lightmaps.py
cp courses/ascot.json courses/ascot-view.json race-view/assets/course/
cp assets/models/architecture/ascot_main_stand_crowd_areas.json race-view/assets/architecture/
$PY tools/course/fix_ground_path.py
$PY tools/web/glb_to_web.py assets/models/baked/static_world.glb race-view/assets/baked static_world --meshopt
