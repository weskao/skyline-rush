"""Build the editable Tokyo roadside blocks kit. Export and optimize with scripts/assets (id `tokyo-roadside`).

Five block variants (the procedural silhouettes and floor counts of src/tokyo-roadside-facade.ts) at two LODs:
`roadside_<variant>` for High and Ultra, `roadside_<variant>_medium` for Medium. Shares the Tokyo kit's geometry
helpers and the shop kit's two materials ("Street structure", "Shop glow"), so the GLB adds no shader program.
"""

from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "tokyo-afterdark")]

from kit_geometry import Piece, delivery_materials
from roadside import BASE, DEPTH, LENGTH, facade_top, roadside_block

# Variant name: (facade, floors, seed). Floors are every count facadeFloors() can return.
VARIANTS = {"shop2": (0, 2, 1), "apt3": (1, 3, 2), "apt4": (1, 4, 3), "office2": (2, 2, 4), "office3": (2, 3, 5)}
LIMITS = {False: 1_800, True: 260}  # triangles per node: High, Medium (the Medium gate has ~5k of headroom)


def check(obj, name, facade, floors):
    data = obj.data
    data.calc_loop_triangles()
    xs, ys, zs = ([v.co[i] for v in data.vertices] for i in range(3))
    # Inside the clearance box the game measures (roadsideBox) at the nominal size, sunk BASE into the pavement.
    assert -LENGTH / 2 - 1e-4 <= min(xs) and max(xs) <= LENGTH / 2 + 1e-4, (name, min(xs), max(xs))
    assert -DEPTH / 2 - 1e-4 <= min(ys) and max(ys) <= DEPTH / 2 + 1e-4, (name, min(ys), max(ys))
    assert abs(min(zs) + BASE) < 1e-4 and max(zs) <= facade_top(facade, floors) + 1e-4, (name, min(zs), max(zs))
    return len(data.loop_triangles)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | roadside blocks"
    scene.unit_settings.system = "METRIC"
    materials = delivery_materials()
    structure = materials[0]
    glow = materials[-1].copy()  # "Tower wash": white emission that reads the corner colours (exported as COLOR_0)
    glow.name = "Shop glow"
    for material in materials[1:]:
        bpy.data.materials.remove(material)
    output = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(output)
    for variant, (facade, floors, seed) in VARIANTS.items():
        for medium in (False, True):
            name = f"roadside_{variant}" + ("_medium" if medium else "")
            piece = Piece(name + "_mesh", (structure, glow), cull=True)
            roadside_block(piece, facade, floors, seed=seed, medium=medium)
            pivot = bpy.data.objects.new(name, None)
            output.objects.link(pivot)
            obj = piece.save(output)
            obj.parent = pivot
            count = check(obj, name, facade, floors)
            assert 0 < count <= LIMITS[medium], (name, count)
            print(name, count, flush=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-roadside.blend"))


if __name__ == "__main__":
    build()
