"""Build the Tokyo yatai set: shared small species (species.py) and the food stalls (stalls.py).
Run: blender -b --factory-startup -P assets-src/tokyo-yatai/build.py   Export/optimize with scripts/assets."""

from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
KIT = HERE.parent / "tokyo-afterdark"
for folder in (HERE, KIT):
    sys.path.insert(0, str(folder))

from kit_geometry import Piece, delivery_materials
import species as sp

BUILDERS = {
    "paper_lantern": sp.paper_lantern,
    "paper_lantern_round": lambda p: sp.paper_lantern(p, round_=True, radius=.24, height=.5),
    "noren_curtain": sp.noren_curtain,
    "noren_curtain_short": lambda p: sp.noren_curtain(p, width=1.0, drop=.55, leaves=2, color="6e2a2a"),
    "vending_machine": sp.vending_machine,
    "vending_machine_wide": lambda p: sp.vending_machine(p, units=2, accent="3e7aa0"),
    "ac_unit": sp.ac_unit,
    "potted_plant": sp.potted_plant,
    "potted_plant_tall": lambda p: sp.potted_plant(p, tall=True, crown=.7),
    "menu_board": sp.menu_board,
    "shop_sign": sp.shop_sign,
    "shop_sign_wide": lambda p: sp.shop_sign(p, width=1.6, height=.5, tone="2f6f8a"),
}
# Mount-origin pieces hang below their node origin (hook, rod or bracket); the rest stand on z 0.
MOUNTED = {"paper_lantern", "paper_lantern_round", "noren_curtain", "noren_curtain_short", "shop_sign", "shop_sign_wide"}
try:
    import stalls
    BUILDERS.update(stalls.BUILDERS)
except ImportError:
    pass


class VendorPiece(Piece):
    """Keep moving pieces on their original mounting axes in the GLB."""

    def __init__(self, name, palette):
        super().__init__(name, palette, cull=True)
        self.mounts = []

    def mount(self, name, at, draw, **options):
        piece = Piece(f"{self.name}_{name}", self.palette, cull=True)
        draw(piece, **options)
        self.mounts.append((piece, at))


def build(blend=HERE / "tokyo-yatai.blend"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | yatai"
    scene.unit_settings.system = "METRIC"
    palette = delivery_materials()
    output = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(output)
    for name, make in BUILDERS.items():
        piece = VendorPiece(name, palette)
        make(piece)
        obj = piece.save(output)
        for part, at in piece.mounts:
            child = part.save(output)
            child.parent = obj
            child.location = at
        obj.data.calc_loop_triangles()
        floor = -2 if name in MOUNTED else -.05
        assert obj.data.loop_triangles and all(v.co.z >= floor for v in obj.data.vertices), name
        print("TRIS", name, len(obj.data.loop_triangles))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))


if __name__ == "__main__":
    build()
