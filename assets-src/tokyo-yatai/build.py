"""Build the Tokyo yatai set: shared small species (species.py) and the food stalls (stalls.py).
Run: blender -b --factory-startup -P assets-src/tokyo-yatai/build.py   Export/optimize with scripts/assets."""

from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
KIT = HERE.parent / "tokyo-afterdark"
for folder in (HERE, KIT):
    sys.path.insert(0, str(folder))

from kit_geometry import Piece, delivery_materials, srgb
from ramen_counter import BRUSHED_STEEL
import species as sp

BUILDERS = {
    "paper_lantern": sp.paper_lantern,
    "paper_lantern_round": lambda p: sp.paper_lantern(p, round_=True, radius=.24, height=.5),
    "paper_lantern_izakaya": lambda p: sp.paper_lantern(
        p, radius=.194, height=.51, inscription="居酒屋"),
    "noren_curtain": sp.noren_curtain,
    "noren_curtain_short": lambda p: sp.noren_curtain(p, width=1.0, drop=.55, leaves=2, color="6e2a2a"),
    "noren_curtain_izakaya": lambda p: sp.noren_curtain(
        p, width=.98, drop=.59, leaves=3, color="202a43", trim="2a3855", crest=False, folded=True),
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
MOUNTED = {name for name in BUILDERS if name.startswith(("paper_lantern", "noren_curtain", "shop_sign"))}
import stalls

BUILDERS.update(stalls.BUILDERS)


class VendorPiece(Piece):
    """Keep moving pieces on their original mounting axes in the GLB."""

    def __init__(self, name, palette):
        super().__init__(name, palette, cull=True)
        self.mounts = []

    def mount(self, name, at, draw, *, fixed_pivot=False, **options):
        piece = Piece(f"{self.name}_{name}", self.palette, cull=True)
        draw(piece, **options)
        self.mounts.append((piece, at, fixed_pivot))


def surface_shader(material):
    shader = material.node_tree.nodes.get("Principled BSDF")
    surface = material.node_tree.nodes.new("ShaderNodeVertexColor")
    surface.layer_name = "Surface"
    material.node_tree.links.new(surface.outputs["Color"], shader.inputs["Base Color"])
    return shader


def build(blend=HERE / "tokyo-yatai.blend"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | yatai"
    scene.unit_settings.system = "METRIC"
    palette = delivery_materials()
    glass = bpy.data.materials.new("Display glazing")
    glass.use_nodes = True
    glass.surface_render_method = "BLENDED"
    glass.use_backface_culling = True
    shader = surface_shader(glass)
    shader.inputs["Roughness"].default_value = .2
    shader.inputs["Alpha"].default_value = .18
    palette.append(glass)
    paper = bpy.data.materials.new("Lantern paper")
    paper.use_nodes = True
    paper.use_backface_culling = True
    shader = surface_shader(paper)
    shader.inputs["Roughness"].default_value = .76
    shader.inputs["Emission Color"].default_value = (*srgb("ff765f"), 1)
    shader.inputs["Emission Strength"].default_value = 1.85
    palette.append(paper)
    steel = bpy.data.materials.new("Brushed stainless steel")
    steel.use_nodes = True
    steel.use_backface_culling = True
    shader = surface_shader(steel)
    shader.inputs["Roughness"].default_value = .35
    shader.inputs["Metallic"].default_value = .46
    assert len(palette) == BRUSHED_STEEL
    palette.append(steel)
    output = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(output)
    for name, make in BUILDERS.items():
        piece = VendorPiece(name, palette)
        make(piece)
        obj = piece.save(output)
        obj.data.calc_loop_triangles()
        triangles = len(obj.data.loop_triangles)
        for part, at, fixed_pivot in piece.mounts:
            child = part.save(output)
            if fixed_pivot:
                # Meshopt re-centres quantized meshes. The empty keeps the animated hinge at the rail.
                hinge = bpy.data.objects.new(child.name + "_hinge", None)
                output.objects.link(hinge)
                child.name += "_fabric"
                hinge.name = part.name
                hinge.parent = obj
                hinge.location = at
                child.parent = hinge
            else:
                child.parent = obj
                child.location = at
            child.data.calc_loop_triangles()
            triangles += len(child.data.loop_triangles)
        floor = -2 if name in MOUNTED else -.05
        assert obj.data.loop_triangles and all(v.co.z >= floor for v in obj.data.vertices), name
        print("TRIS", name, triangles)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))


if __name__ == "__main__":
    build()
