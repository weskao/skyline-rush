"""Build and optionally render the Tokyo Afterdark storefront kit headless."""

from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
# tokyo-yatai holds the shared small species (species.py: ac_unit, potted_plant) the storefronts reuse.
sys.path[:0] = [str(ROOT), str(ROOT.parent / "tokyo-afterdark"), str(ROOT.parent / "tokyo-yatai")]
from kit_geometry import Piece, delivery_materials
from kit_pieces import panel
from izakaya import frontage_roof, izakaya, lower_shell
from ramen import ramen_front
from shopfronts import MODELS, build_detail


WALL = "afa097"
ROOF = "29394d"
WOOD = "65422d"
FRAME = "34231d"
STONE = "5f5c57"
DARK = "202830"
GLOW = 1
FRONT = -2.67
PIECES = {
    "shop_ramen": ("a34b37", "ffd39a", "らーめん"),
    "shop_konbini": ("3a986f", "ffecbc", ""),
    "shop_izakaya": ("763328", "efaa60", "酒"),
    "arcade_canopy": ("3e6759", "ffe8b4", "商店街"),
    "shop_shutter": ("487075", "ffce88", ""),
    "shop_soba": ("314965", "ffca82", "そば"),
    "shop_koban": ("314965", "d8e4ef", "交番"),
}


def face(piece, x, z, width, height, color, *, y=FRONT, light=0):
    panel(piece, x, y, z, width, height, -1, color, light)


def glyph(piece, font, text, x, y, z, width, height, *, color="fff2d2", light=GLOW):
    curve = bpy.data.curves.new("Sign lettering", "FONT")
    curve.body, curve.font, curve.resolution_u = text, font, 1
    obj = bpy.data.objects.new("Sign lettering", curve)
    bpy.context.scene.collection.objects.link(obj)
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    try:
        points = [v.co for v in mesh.vertices]
        left, right = min(v.x for v in points), max(v.x for v in points)
        bottom, top = min(v.y for v in points), max(v.y for v in points)
        scale = min(width / (right - left), height / (top - bottom))
        piece.add([(x + (v.x - (left + right) / 2) * scale, y, z + (v.y - (top + bottom) / 2) * scale)
                   for v in points], [tuple(p.vertices) for p in mesh.polygons], color, light)
    finally:
        bpy.data.meshes.remove(mesh)
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(curve)


def roof(piece, accent, medium, shutter):
    # Closed roof and pent profiles keep the side-view overhangs at both LODs.
    piece.extrude([(-2.94, 5.71), (2.82, 5.71), (2.82, 5.89),
                   (0, 6.65), (-2.94, 5.95)], -4.12, 4.12, ROOF, axis="x")
    piece.extrude([(-3.56, 2.72), (-2.54, 2.98), (-2.54, 3.14),
                   (-3.56, 2.85)], -4, 4, accent if shutter else ROOF, axis="x")
    if medium:
        return
    piece.box((0, 0, 6.64), (8.22, .24, .14), "3e4a58")
    for y, z in [(-2.7, 6.01), (-2.05, 6.18), (-1.39, 6.33), (-.72, 6.49)]:
        piece.box((0, y, z), (8.28, .12, .12), "344556")
    profile = [(-3.55, 2.85), (-2.6, 3.14), (-2.6, 3.21), (-3.55, 2.92)]
    for x in (-3.65, -2.9, -2.15, -1.4, -.65, .1, .85, 1.6, 2.35, 3.1, 3.85):
        piece.extrude(profile, x - .035, x + .035, "587274" if shutter else "455469", axis="x")
    piece.box((0, -2.75, 3.71), (5.4, .36, .12), FRAME)


def window(piece, x, z, width, height, tint, bars, *, y=FRONT):
    face(piece, x, z, width + .16, height + .16, WOOD, y=y)
    face(piece, x, z, width, height, tint, y=y - .02, light=GLOW)
    face(piece, x, z - height / 2 + .26, width, .095, FRAME, y=y - .04)
    for index in range(1, bars + 1):
        face(piece, x - width / 2 + index * width / (bars + 1), z, .095, height, FRAME, y=y - .045)


def streetfront(piece, kind, accent, tint, medium):
    konbini = kind == "shop_konbini"
    shutter = kind == "shop_shutter"
    tint = "b98554" if kind == "shop_soba" else tint
    face(piece, 0, 1.32, 7.48, 2.37, DARK if konbini or shutter else FRAME)
    front = FRONT - .06
    if shutter:
        face(piece, 1.02, 1.26, 4.84, 2.12, "859297", y=front)
        for index in range(5 if medium else 18):
            z = .31 + index * (1.87 / (4 if medium else 17))
            face(piece, 1.02, z, 4.81, .032, "515d62", y=front - .015)
    else:
        window(piece, .95 if not konbini else 0, 1.39, 4.2 if not konbini else 6.4, 1.94, tint, 3 if medium else 10 if not konbini else 6, y=FRONT - .012)
        if konbini:
            # Two cool refrigerator silhouettes against the warm baked glazing.
            for x in (-2.05, 2.05):
                face(piece, x, 1.24, 1.16, 1.5, "3c5869", y=FRONT - .049)
                face(piece, x, 1.34, .98, 1.11, "a5bfc7", y=FRONT - .051, light=GLOW)
                if not medium:
                    for z in (.98, 1.25, 1.52):
                        face(piece, x, z, .98, .06, "637e87", y=FRONT - .053)
        elif not medium:
            for i in range(3):
                face(piece, .9, .85 + i * .38, 3.85, .09, "8e5d3d", y=front)
    if not konbini:
        face(piece, -2.48, 1.25, 1.42, 2.13, WOOD, y=front)
        face(piece, -2.48, 1.64, 1.11, 1.14, "595955" if shutter else "a77348", y=front - .02, light=0 if shutter else GLOW)
        for i in range(1 if medium else 5):
            face(piece, -2.9 + i * .21, 1.64, .065, 1.14, FRAME, y=front - .04)
        face(piece, -1.98, 1.05, .095, .18, "ba9d60", y=front - .05)
    face(piece, -3.33, 2.28, .26, .32, "ffbe71", y=front - .06, light=GLOW)
    if not medium:
        face(piece, 3.31, 2.28, .22, .32, "ffbe71", y=front - .06, light=GLOW)
        for x in (-3.53, -1.63, 3.52):
            piece.box((x, -2.72, 1.32), (.13, .2, 2.28), WOOD)
    if konbini:
        piece.box((0, -3.51, 2.63), (7.68, .17, .66), DARK)
        for z, color, height in [(2.63, "fff0d0", .62), (2.63, accent, .22), (2.4, "b1d6ba", .085)]:
            face(piece, 0, z, 7.64, height, color, y=-3.62 if color != "fff0d0" else -3.6, light=GLOW)


def canopy(piece, accent, tint, font, text, medium):
    profile = [(-3.8, 3.28), (-2.4, 3.79), (-.5, 4.08), (1.4, 3.79), (2.8, 3.28)]
    sheet = profile + [(y, z - .13) for y, z in reversed(profile)]
    piece.extrude(sheet, -4.08, 4.08, accent, axis="x")
    for x in (-3.62, 3.62):
        for y in (-3.36, 2.37):
            piece.box((x, y, 1.64), (.22, .25, 3.28), "5f6c66")
    piece.box((0, -3.6, 3.34), (7.55, .16, .28), "6d8882")
    piece.box((0, -3.42, 3.03), (3.3, .17, .62), "294746")
    face(piece, 0, 3.04, 3.12, .47, accent, y=-3.52)
    for x in (-2.33, 2.33):
        face(piece, x, 3.15, .38, .15, tint, y=-3.56, light=GLOW)
    if medium:
        return
    glyph(piece, font, text, 0, -3.54, 3.04, 2.4, .4)
    rib = [(y, z - .045) for y, z in sheet]
    for x in (-3.8, -2.52, -1.26, 0, 1.26, 2.52, 3.8):
        piece.extrude(rib, x - .04, x + .04, "759089", axis="x", caps=False)
    for x in (-3.61, 3.61):
        piece.beam((x, -3.35, 2.55), (x, -2.78, 3.48), .1, "839691")
        piece.beam((x, 2.36, 2.55), (x, 1.77, 3.51), .1, "839691")


def police_box(piece, *, medium, font, accent, tint, text):
    piece.box((0, 0, .08), (4.8, 3.8, .16), STONE)
    piece.box((0, 0, 1.49), (4.6, 3.5, 2.66), "d3c9b9")
    piece.box((0, -.16, 2.9), (5.1, 4.2, .26), accent)
    piece.box((0, -1.81, 2.44), (4.52, .21, .50), accent)
    glyph(piece, font, text, -.85, -1.924, 2.44, .91, .33)
    face(piece, 1.18, 1.26, 1.31, 2.12, accent, y=-1.755)
    face(piece, 1.18, 1.32, 1.08, 1.79, tint, y=-1.76, light=GLOW)
    face(piece, -.85, 1.5, 2.35, 1.03, accent, y=-1.755)
    face(piece, -.85, 1.5, 2.22, .89, "849aa2", y=-1.76, light=GLOW)
    face(piece, 1.18, 2.44, .24, .16, "ffbd79", y=-1.924, light=GLOW)
    if not medium:
        face(piece, 1.62, 1.22, .06, .22, accent, y=-1.766)
        face(piece, -.85, 1.5, .08, .89, accent, y=-1.766)
        piece.box((-.83, -1.79, .96), (2.46, .16, .09), STONE)
        piece.box((1.18, -1.93, .10), (1.55, .43, .2), STONE)
        face(piece, -1.94, .60, .35, .43, "eee7d2", y=-1.76)


def shop(piece, kind, *, medium, font):
    accent, tint, text = PIECES[kind]
    if kind == "shop_koban":
        police_box(piece, medium=medium, font=font, accent=accent, tint=tint, text=text)
        return
    if kind == "arcade_canopy":
        canopy(piece, accent, tint, font, text, medium)
        return
    if kind == "shop_izakaya":
        izakaya(piece, medium)
        return
    if kind == "shop_ramen":
        lower_shell(piece)
        frontage_roof(piece, medium)
        ramen_front(piece, medium, lambda *args: glyph(piece, font, *args, color="332520", light=0))
        return
    shutter = kind == "shop_shutter"
    piece.box((0, 0, .115), (7.93, 5.66, .23), STONE)
    piece.box((0, .02, 2.96), (7.6, 5.34, 5.48), "9e9f97" if shutter else WALL)
    roof(piece, accent, medium, shutter)
    window(piece, 0, 4.59, 4.84, 1.43, "bb8553" if not shutter else "7d715e", 3 if medium else 15)
    streetfront(piece, kind, accent, tint, medium)
    if kind == "shop_konbini":
        glyph(piece, font, "24h", 2.9, -3.63, 2.64, .92, .28)
        return
    piece.box((0, -3.43, 2.58), (3.84, .14, .54), accent)
    if text and not medium:
        glyph(piece, font, text, 0, -3.51, 2.58, 3.3, .43)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    materials = delivery_materials()
    structure = materials[0]
    glow = materials[-1].copy()
    glow.name = "Shop glow"
    for material in materials[1:]:
        bpy.data.materials.remove(material)
    font_file = Path(bpy.utils.resource_path("LOCAL")) / "datafiles" / "fonts" / "Noto Sans CJK Regular.woff2"
    font = bpy.data.fonts.load(str(font_file))
    for kind in (*PIECES, *("shop_detail_" + name for name in MODELS)):
        for medium in (False, True):
            name = kind + ("_lod1" if medium else "")
            piece = Piece(name + "_mesh", (structure, glow), cull=kind not in PIECES)
            if kind in PIECES:
                shop(piece, kind, medium=medium, font=font)
                limit = 148 if medium else 520
            else:
                def letter(text, x, y, z, width, height, color, light):
                    glyph(piece, font, text, x, y, z, width, height, color=color, light=light)

                build_detail(piece, kind.removeprefix("shop_detail_"), medium, letter)
                limit = 1300 if medium else 3400
            pivot = bpy.data.objects.new(name, None)
            scene.collection.objects.link(pivot)
            mesh = piece.save(scene.collection)
            mesh.parent = pivot
            if kind in PIECES:
                # Normalize the planar coordinates within the kit envelope for meshopt quantization.
                uv = mesh.data.uv_layers.new(name="Planar")
                for polygon in mesh.data.polygons:
                    axis = max(range(3), key=lambda i: abs(polygon.normal[i]))
                    for i in polygon.loop_indices:
                        point = mesh.data.vertices[mesh.data.loops[i].vertex_index].co
                        uv.data[i].uv = tuple((point[(axis + offset) % 3] + 4.5) / 12 for offset in (1, 2))
            mesh.data.calc_loop_triangles()
            count = len(mesh.data.loop_triangles)
            assert 0 < count <= limit, (name, count)
            assert min(v.co.z for v in mesh.data.vertices) == 0, name
            validate_parts(piece)
            print(name, count, flush=True)
    bpy.data.fonts.remove(font)
    bpy.context.preferences.filepaths.save_version = 0
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    output = Path(args[args.index("--output") + 1]) if "--output" in args else ROOT / "tokyo-shops.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()))


def validate_parts(piece):
    # Filled signs and glazing are intentional single-sided surfaces.
    for first, count, planes in piece.parts:
        if planes is None:
            continue
        faces = piece.faces[first:first + count]
        edge_uses = {}
        for face in faces:
            for a, b in zip(face, face[1:] + face[:1]):
                edge = tuple(sorted((a, b)))
                edge_uses[edge] = edge_uses.get(edge, 0) + 1
        assert all(uses == 2 for uses in edge_uses.values()), (piece.name, first)


def review():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.color_type = "VERTEX"
    shading.light = "STUDIO"
    shading.show_shadows = True
    shading.show_cavity = True
    shading.cavity_type = "BOTH"
    shading.background_type = "WORLD"
    camera = bpy.data.objects.new("Review camera", bpy.data.cameras.new("Review camera"))
    scene.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    scene.camera = camera
    scene.render.resolution_x = 1500
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    for kind in MODELS:
        for suffix in ("", "_lod1"):
            for child in scene.objects["shop_detail_" + kind + suffix].children:
                child.hide_render = True
    for medium in (False, True):
        for i, kind in enumerate(PIECES):
            for lod in (False, True):
                pivot = scene.objects[kind + ("_lod1" if lod else "")]
                pivot.location.x = (i - (len(PIECES) - 1) / 2) * 9.35
                for child in pivot.children:
                    child.hide_render = lod != medium
        for view, position, scale in (
            ("front", (0, -75, 7), 67),
            ("three-quarter", (30, -75, 28), 67),
            ("rear", (-30, 75, 25), 67),
        ):
            if medium and view == "rear":
                continue
            camera.location = position
            camera.rotation_euler = (Vector((0, 0, 3.3)) - camera.location).to_track_quat("-Z", "Y").to_euler()
            camera.data.ortho_scale = scale
            scene.render.filepath = str(ROOT / "review" / (("medium-" if medium else "high-") + view + ".png"))
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build()
    if "--review" in sys.argv:
        review()
