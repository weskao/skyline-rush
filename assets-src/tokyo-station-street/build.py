"""Build the station street master and raw GLB with the existing Tokyo kit geometry."""

import os
from pathlib import Path
import sys

import bmesh
import bpy

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "tokyo-afterdark"), str(HERE.parent / "neon-landmarks" / "build")]

from kit_geometry import Piece, delivery_materials, srgb
from oldtown import lantern

NAVY = "253b55"
INK = "152637"
JADE = "397f71"
TILE = "b6ada0"
WOOD = "875633"
AMBER = 2
SIGN = 1


def stair_canopy(piece, width=4.5, depth=5.2, steps=7, *, detail=True):
    half = depth / 2
    profile = [(-half, 3.07), (-half * .72, 3.27), (0, 3.48), (half * .69, 3.43), (half, 3.28)]
    roof = [
        (x * width / 2, y, z + skin)
        for y, z in profile for skin in (-.13, 0) for x in (-1, 1)
    ]
    faces = [(0, 1, 3, 2), (16, 18, 19, 17)]
    for i in range(0, 16, 4):
        faces.extend([
            (i, i + 2, i + 6, i + 4), (i + 1, i + 5, i + 7, i + 3),
            (i, i + 4, i + 5, i + 1), (i + 2, i + 3, i + 7, i + 6),
        ])
    piece.add(roof, faces, NAVY)
    for step in range(steps):
        height = (step + 1) * .095
        run = .43 if step < steps - 1 else 1.16
        y = -1.98 + step * .43 + run / 2
        piece.box((0, y, height / 2), (width * .69, run, height), TILE if step % 2 else "a29b92")
        if detail:
            piece.box((0, y - run / 2 + .032, height + .006), (width * .67, .055, .012), INK)
    for side in (-1, 1):
        x = side * width * .405
        piece.box((x, .02, .30), (.40, 4.14, .60), "707785")
        piece.box((x, .02, .63), (.45, 4.20, .065), TILE)
        for y in (-1.79, 1.79):
            top = 3.36 if y > 0 else 3.22
            piece.box((x, y, (.60 + top) / 2), (.15, .19, top - .60), NAVY)
        piece.box((x, 0, .98), (.085, 3.46, .61), JADE)
        piece.box((x, 0, 1.31), (.14, 3.68, .075), INK)
    if detail:
        for side in (-1, 1):
            x = side * width * .325
            for step in (0, 3, 6):
                y = -1.80 + step * .43
                height = (step + 1) * .095
                piece.box((x, y, height + .40), (.055, .055, .80), "899b9b")
            piece.beam((x, -1.83, .895), (x, .80, 1.465), .065, "b6c4bc")
            piece.beam((x, .80, 1.465), (x, 1.52, 1.465), .065, "b6c4bc")
        for y in (.90, 1.02, 1.14):
            piece.box((0, y, steps * .095 + .008), (width * .62, .065, .016), "d5ab54")
        # Hanging exit panel below the leading fascia, legible beneath the eave.
        piece.box((0, -2.20, 2.81), (1.32, .09, .32), NAVY)
        for x in (-.53, .53):
            piece.box((x, -2.20, 2.99), (.035, .04, .19), INK)
        exit_sign(piece, -.05, -2.255, 2.81, .21)
        for x in (-1.35, -.67, 0, .67, 1.35):
            for (a, za), (b, zb) in zip(profile, profile[1:]):
                piece.beam((x, a, za + .014), (x, b, zb + .014), .034, INK)
        piece.box((0, -half + .05, 3.01), (width - .15, .12, .17), INK)
        piece.box((0, -half - .011, 3.012), (width * .65, .02, .045), JADE, SIGN)
        for y, z in ((-1.52, 3.13), (.95, 3.30)):
            piece.box((0, y, z), (2.68, .075, .055), INK, AMBER)


class KioskLantern:
    """Adapt the shared Neon barrel profile to Tokyo's vertex colour builder."""

    def __init__(self, piece):
        self.piece = piece

    def cyl(self, material, start, end, radius, *, n, caps=True, r1=None, lod, **_):
        if lod != (0, 0):
            return
        x, y, high = start
        low = end[2]
        # Each section stays closed in the mesh. Offset hidden internal caps by 1 mm.
        overlap = .001 if not caps else 0
        colour, light = (INK, 0) if material == "iron" else ("ffb664", AMBER)
        self.piece.cylinder(x, y, low - overlap, r1 or radius, high - low + 2 * overlap, colour,
                            top=radius, sides=n, light=light)


def kiosk(piece, width=3.5, depth=2.18, *, detail=True):
    front = -depth / 2
    piece.tier(0, (width + .1, depth + .12), .19, .08, INK)
    piece.box((0, .02, .59), (width, depth, .83), "8c9693")
    piece.box((0, depth / 2 - .10, 1.86), (width, .21, 1.75), "66584e")
    piece.box((0, .04, 2.68), (width, depth + .02, .34), NAVY)
    for side in (-1, 1):
        x = side * (width / 2 - .115)
        piece.box((x, .07, 1.82), (.23, depth - .08, 1.65), WOOD)
        piece.box((x, front - .04, 1.83), (.18, .13, 1.76), "a57852")
    piece.box((0, front + .66, 1.38), (width - .5, .11, .77), "583c2d")
    piece.box((0, front - .02, 1.047), (width + .14, .42, .13), WOOD)
    piece.box((0, front - .10, 2.54), (width + .30, .22, .29), INK)
    piece.box((0, front - .217, 2.55), (width * .56, .016, .076), JADE, SIGN)
    awning = [
        (x, y, z + skin)
        for y, z in ((front - .66, 2.69), (.94, 3.07))
        for skin in (-.075, 0) for x in (-(width + .65) / 2, (width + .65) / 2)
    ]
    piece.add(awning, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 2, 6, 4),
                       (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6)], JADE)
    if not detail:
        return
    for row in range(3):
        for col in range(7):
            x = (col - 3) * (width / 7)
            tone = ("c4bdb0", "bbbaa9", "a8b4ab", "d3c7b5")[(row * 3 + col * 7) % 4]
            piece.box((x, front - .005, .32 + row * .23), (width / 7 - .018, .045, .205), tone)
    for side in (-1, 1):
        for row in range(3):
            for col in range(4):
                piece.box((side * (width / 2 + .009), (col - 1.5) * .50, .32 + row * .23),
                          (.040, .48, .205), TILE)
    # Split noren panels fold forward from the rod and leave the counter open below.
    piece.box((0, front - .07, 2.39), (width - .36, .06, .065), WOOD)
    for index in range(5):
        x = (index - 2) * .57
        drop = (.35, .38, .36, .39, .35)[index]
        fold = .055 if index % 2 else .082
        cloth = [(x + dx, front - .09 - dy, 2.39 - dz)
                 for dy, dz in ((0, 0), (fold, drop))
                 for dx in (-.27, 0, .27)]
        # Thicken the cloth so its back and folded edges remain visible.
        back = [(a, b + .015, c) for a, b, c in cloth]
        cloth[4] = (x, cloth[4][1] - .045, cloth[4][2] + .035)
        back[4] = (x, back[4][1] - .045, back[4][2] + .035)
        faces = [(0, 3, 4, 1), (1, 4, 5, 2), (6, 7, 10, 9), (7, 8, 11, 10),
                 (0, 1, 7, 6), (1, 2, 8, 7), (2, 5, 11, 8), (5, 4, 10, 11),
                 (4, 3, 9, 10), (3, 0, 6, 9)]
        piece.add(cloth + back, faces, ("36526a", "426075")[index % 2])
    piece.box((0, front + .47, 1.78), (width - .64, .38, .075), WOOD)
    for x, height, tone in ((-1.06, .25, "a85938"), (-.76, .31, "e1ce9d"), (.92, .27, "718775")):
        piece.cylinder(x, front + .47, 1.82, .12, height, tone)
        piece.cylinder(x, front + .47, 1.82 + height, .125, .035, INK)
    for x in (-1.25, 0, 1.25):
        lantern(KioskLantern(piece), x, front - .47, 2.68, .51, "amber")
    for i in range(11):
        x = (i - 5) * (width + .42) / 11
        piece.beam((x, front - .65, 2.707), (x, .92, 3.082), .026, NAVY)
    for z in (1.23, 1.53, 1.83, 2.13):
        piece.box((0, -front + .012, z), (width * .77, .056, .15), WOOD)


def exit_sign(piece, x, y, z, size, facing=1):
    """Model the stroke groups of 出口 on a pedestrian-scale sign."""
    def bar(a, b, w, h):
        piece.box((x + facing * a * size, y, z + b * size),
                  (w * size, .012, h * size), TILE, SIGN)

    bar(-.47, 0, .11, .94)
    for level in (-.40, .02):
        bar(-.47, level, .69, .10)
        for post in (-.76, -.18):
            bar(post, level + .11, .10, .29)
    for post in (.14, .72):
        bar(post, 0, .10, .64)
    for level in (-.31, .31):
        bar(.43, level, .67, .10)


def wayfinding_pylon(piece, width=.76, height=2.66, *, detail=True):
    piece.tier(0, (width + .29, .68), .12, .12, "85857e")
    piece.tier(.12, (width + .11, .45), .14, .065, INK, top_size=(width, .34))
    piece.tier(.26, (width, .34), height - .33, .085, NAVY)
    piece.tier(height - .07, (width + .016, .357), .07, .082, JADE)
    for side in (-1, 1):
        y = side * .172
        piece.box((0, y, height - .33), (width * .82, .034, .37), JADE)
        piece.box((0, y, 1.56), (width * .80, .040, .94), INK)
        if not detail:
            continue
        y = side * .199
        piece.box((0, y, height - .32), (.45, .018, .24), INK)
        exit_sign(piece, 0, y + side * .018, height - .32, .185, -side)
        piece.box((0, y, 1.57), (.39, .02, .046), JADE, SIGN)
        for x in (-.18, 0, .18):
            piece.box((x, y + side * .015, 1.57), (.055, .020, .090), TILE, SIGN)
        x0, x1 = .115 * side, -.045 * side
        piece.beam((x0, y, 1.36), (x1, y, 1.49), .024, "d79854")
        piece.box((x1, y, 1.52), (.024, .024, .08), "d79854")
        for x, z in ((x0, 1.36), (x1, 1.49)):
            piece.box((x, y + side * .014, z), (.043, .016, .043), TILE)
        x = .155 * side
        piece.beam((x, y, 1.80), (x, y, 1.95), .031, TILE, SIGN)
        for offset in (-.059, .059):
            piece.beam((x, y, 1.96), (x + offset, y, 1.897), .029, TILE, SIGN)
        piece.box((0, y, .88), (width * .70, .022, .045), JADE)


BUILDERS = {
    "station_stair_canopy": stair_canopy,
    "station_kiosk": kiosk,
    "station_wayfinding_pylon": wayfinding_pylon,
}


def validate(mesh):
    topology = bmesh.new()
    try:
        topology.from_mesh(mesh)
        assert all(edge.is_manifold and edge.is_contiguous for edge in topology.edges), mesh.name
        assert all(face.calc_area() > 1e-8 for face in topology.faces), mesh.name
        assert all(vertex.link_faces for vertex in topology.verts), mesh.name
        assert topology.calc_volume(signed=True) > 0, mesh.name
        assert abs(min(vertex.co.z for vertex in topology.verts)) < 1e-6, mesh.name
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)
    finally:
        topology.free()


def station_palette(palette):
    materials = list(palette)
    signal = materials[SIGN] = palette[SIGN].copy()
    signal.name = "Jade wayfinding"
    signal.diffuse_color = (*srgb("67ccae"), 1)
    shader = next(node for node in signal.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = signal.diffuse_color
    shader.inputs["Emission Color"].default_value = signal.diffuse_color
    return materials


def build(blockout=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | station street prop kit"
    scene.unit_settings.system = "METRIC"
    palette = station_palette(delivery_materials())
    export = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(export)
    triangle_count = 0
    for name, builder in BUILDERS.items():
        piece = Piece(name + "_mesh", palette)
        builder(piece, detail=not blockout)
        obj = piece.save(export)
        root = bpy.data.objects.new(name, None)
        root.empty_display_size = .36
        export.objects.link(root)
        obj.parent = root
        triangles = validate(obj.data)
        print(f"{name}: {triangles} triangles", flush=True)
        triangle_count += triangles
    assert triangle_count <= 8000
    if blockout:
        from preview import render
        render(HERE / ".blockout.png", clay=True)
        return
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-station-street.blend"), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.environ["TOKYO_STREET_RAW"], export_format="GLB",
                              export_yup=True, export_vertex_color="MATERIAL")


if __name__ == "__main__":
    build(blockout="--blockout" in sys.argv)
