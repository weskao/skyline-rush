"""Build the editable Tokyo back-street homes kit. Export and optimize with scripts/assets (id `tokyo-homes`).

Shares the Tokyo kit's geometry helpers and delivery materials (read only), so the GLB adds no shader program.
"""

from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "tokyo-afterdark")]

from kit_geometry import Piece, delivery_materials
from homes import apartment, flat, kominka, shed
from japanese import japanese_house
from yard import alley_lane, garden_hedge, garden_maple, garden_pine, wall_block, wall_board, wall_gate

HOMES = {"home_kominka": kominka, "home_flat": flat, "home_shed": shed, "home_apartment": apartment}
BUILDERS = {
    **HOMES,
    **{f"{name}_medium": (lambda make: lambda p: make(p, medium=True))(make) for name, make in HOMES.items()},
    "wall_block": wall_block,
    "wall_board": wall_board,
    "wall_gate": wall_gate,
    "garden_pine": garden_pine,
    "garden_maple": garden_maple,
    "garden_hedge": garden_hedge,
    "alley_lane": alley_lane,
}


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | homes kit"
    scene.unit_settings.system = "METRIC"
    palette = delivery_materials()
    output = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(output)
    for name, make in BUILDERS.items():
        piece = Piece(name, palette, cull=True)
        make(piece)
        obj = piece.save(output)
        obj.data.calc_loop_triangles()
        # Ground contact: nothing below the lot, nothing floating.
        low = min(vertex.co.z for vertex in obj.data.vertices)
        assert obj.data.loop_triangles and -1e-4 <= low <= .05, (name, low)
        print(name, len(obj.data.loop_triangles))
    reference = HERE.parents[1] / "docs/designs/3d-pipeline/track-profiles/tokyo/jp_house.blend"
    japanese_house(output, reference)
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-homes.blend"))


if __name__ == "__main__":
    build()
