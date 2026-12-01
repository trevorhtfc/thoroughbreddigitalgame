# Rebuilding the horse from the original model (started 1 Dec 2026)

The original (Tripo) model is one fused skin of horse, rider and tack, frozen mid-gallop. These scripts take it apart
and stand the horse square on real joints, as the base for a better model. Nothing here is used by the game yet.

Run in an empty working folder, in this order (plain Python with numpy, scipy, scikit-image, matplotlib; only dump.py needs Blender's bpy):

1. `STOP=zones python -c "exec(open('tools/blender/build_racehorse_v2.py').read())"` writes the zone-sorted model over
   `assets/models/master/racehorse_v2.blend` (copy it aside as `zones.blend`, then `git checkout` the master back).
2. `dump.py` (edit the path to `zones.blend` at its top) -> `model.npz`, `bones.json`.
3. `step1.py` -> `horse1.npz`, `rider1.npz`, `tack1.npz` and `step1_check.png`. Cuts rider and tack off; lays the covered
   stretch of the trunk afresh as a tube of rings (radius read from the skin where it exists, filled smoothly elsewhere).
4. `step2.py` -> `horse2.npz`, `joints2.json`, `step2_check.png`. Stands the horse square: each leg a chain of joints,
   each vertex turning by its share of the nearest joint's turn; hind legs placed by two-bone reach.
5. `step2c.py 0.003 5 1.6 body 0.016 12 2 3 0.0` -> `horse3.npz`, `step2c_check.png`. One clean closed skin (solid fill on a 3 mm
   grid, re-skinned, slid back onto the old surface); mane and tail hair kept aside as separate pieces.

See the project doc `claude/horse-rebuild-handover.md` for what is done, what is rough and what comes next.
