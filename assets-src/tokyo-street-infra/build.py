"""Build the Tokyo street infrastructure master and raw GLB with the Tokyo kit's `Piece` builder.

One parametric builder per species (prop-reuse.md). Every piece is drawn for the right-hand kerb at yaw 0:
-Y faces approaching drivers, +X points away from the road centre; the runtime turns it half round for the
left kerb. A shape that must not flip with that turn has a second node.

Knobs:
    signal_mast(arm, height, lamp_z)         arm length over the road, pole height, head centre height
    ped_signal(height)                       pole height
    curve_mirror(height, radius)             pole height, mirror radius
    utility_pole(height, transformer)        concrete height, transformer drum on or off
    bus_shelter(length, depth)               shelter length along the road, depth across it
    bus_stop_sign(height)                    pole height
    utility_box(width, height)               cabinet size along the road and its height
    guardrail_w(length, posts)               segment length, posts per segment
    corner_drain_guard(run, rail_length)     gutter length and flanged pedestrian rail length
    tactile_pad(rows, cols)                  30 cm tiles across and along the kerb
    kerb_return(alley, run)                  side the side street opens to (+1 ahead, -1 behind), kerb run length
Variant nodes:
    signal_mast, signal_mast_red, signal_mast_amber, signal_mast_green, signal_mast_stop, signal_mast_walk,
    ped_signal, ped_signal_stop, ped_signal_walk, curve_mirror, utility_pole, bus_shelter, bus_stop_sign,
    utility_box, guardrail_w, corner_drain_guard, tactile_pad, kerb_return_ahead, kerb_return_behind
Used by:
    src/tokyo-street-infra-plan.ts, src/tokyo-street-infra-planner.ts (placement), src/tokyo-street-infra.ts (drawing)
"""

from math import cos, pi, sin
import os
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "tokyo-afterdark")]

from kit_geometry import Piece, delivery_materials, srgb
from street_furniture import sidewalk_guard

STEEL = "8d9497"       # galvanised poles and housings
DARK = "2a3034"        # signal housings, visors
CONCRETE = "8b8a84"
ORANGE = "e2671c"      # curve mirror post and hood
ROAD_WHITE = "dfe2df"
KERB = "9c9d98"
TACTILE = "d9a92c"
AMBER = 2
CYAN = 1
GREEN, YELLOW, RED = 5, 6, 7
# Lens materials: the runtime draws each lit or dark per instance; the GLB colour is the lit state.
SIGNALS = {"Signal green": ("37e3a1", 2.4), "Signal amber": ("ffb21f", 2.4), "Signal red": ("ff3b25", 2.4)}


def disc(piece, x, y, z, radius, depth, color, light=0, sides=10):
    """A lens or plate facing -Y, centred at (x, z), front face at y."""
    ring = [(x + radius * cos(2 * pi * i / sides), z + radius * sin(2 * pi * i / sides)) for i in range(sides)]
    piece.extrude(ring, y, y + depth, color, light)


def walker(piece, x, y, z, light, color, walking):
    """A lit pedestrian figure on a dark panel, facing -X, 0.24 m tall, centred at z."""
    piece.box((x, y, z + .085), (.012, .05, .05), color, light)
    piece.box((x, y, z + .015), (.012, .06, .09), color, light)
    for side in (-1, 1):
        spread = .03 if walking else .012
        piece.box((x, y + side * spread, z - .065), (.012, .026, .085), color, light)
        piece.box((x, y + side * (.045 if walking else .038), z + .02), (.012, .02, .07), color, light)


def ped_head(piece, x, z, lens=None):
    """Two-lamp pedestrian head facing -X, its pole side at +X. lens: None draws the housing, else 'stop'/'walk'."""
    if lens is None:
        piece.box((x, 0, z), (.22, .34, .66), DARK)
        for dz in (.165, -.165):
            piece.box((x - .14, 0, z + dz + .12), (.06, .34, .03), DARK)
        return
    dz, light, color = (.165, RED, "ff3b25") if lens == "stop" else (-.165, GREEN, "37e3a1")
    walker(piece, x - .116, 0, z + dz, light, color, lens == "walk")


def signal_mast(piece, arm=4.75, height=7.0, lamp_z=5.65, *, lens=None):
    """Japanese horizontal vehicle signal on a cantilever, with a pedestrian head facing the crossing (-X)."""
    head_x = -arm + .45
    if lens in ("stop", "walk"):
        return ped_head(piece, -.36, 2.65, lens)
    if lens:
        order = {"red": (-.43, RED, "ff3b25"), "amber": (0, YELLOW, "ffb21f"), "green": (.43, GREEN, "37e3a1")}
        dx, light, color = order[lens]
        disc(piece, head_x + dx, -.228, lamp_z, .145, .03, color, light, sides=12)
        return
    piece.box((0, 0, .02), (.5, .5, .04), "5c6463")
    piece.cylinder(0, 0, .04, .15, height - .04, STEEL, top=.11, sides=10)
    piece.cylinder(0, 0, height, .125, .06, DARK, sides=10)
    for z in (1.1, 2.15, 3.15, 4.4, lamp_z + .2):
        piece.cylinder(0, 0, z, .165 - z * .004, .05, "6f777a", sides=10)
    # Cantilever arm, its tie rod and the head's hanger.
    piece.beam((-.05, 0, lamp_z + .32), (head_x - .62, 0, lamp_z + .32), .11, STEEL)
    piece.beam((0, 0, height - .25), (head_x * .55, 0, lamp_z + .37), .035, STEEL)
    piece.box((head_x, 0, lamp_z + .3), (.08, .08, .1), DARK)
    # Three-lamp head: housing, back plate and a hood over each lens.
    piece.tier(lamp_z - .24, (1.42, .32), .48, .1, "9aa0a2", at=(head_x, 0))
    for dx in (-.43, 0, .43):
        piece.box((head_x + dx, -.29, lamp_z + .17), (.34, .16, .025), DARK)
        for side in (-1, 1):
            piece.box((head_x + dx + side * .165, -.29, lamp_z + .03), (.02, .16, .26), DARK)
        disc(piece, head_x + dx, -.21, lamp_z, .155, .045, "1c2124")
    # Control cabinet on the back of the pole and the pedestrian head facing the crossing.
    piece.box((.26, 0, 3.15), (.24, .42, .62), "a3a8a6")
    piece.box((.39, 0, 3.15), (.03, .34, .5), "8b9092")
    piece.beam((-.13, 0, 2.65), (-.25, 0, 2.65), .06, STEEL)
    ped_head(piece, -.36, 2.65)


def ped_signal(piece, height=3.6, *, lens=None):
    """Pedestrian signal post: two-lamp head facing the crossing (-X)."""
    if lens:
        return ped_head(piece, -.3, 2.65, lens)
    piece.box((0, 0, .02), (.34, .34, .04), "5c6463")
    piece.cylinder(0, 0, .04, .085, height - .04, STEEL, top=.07, sides=8)
    piece.cylinder(0, 0, height, .08, .04, DARK, sides=8)
    piece.beam((-.07, 0, 2.65), (-.19, 0, 2.65), .05, STEEL)
    ped_head(piece, -.3, 2.65)


def curve_mirror(piece, height=3.2, radius=.4):
    """Orange convex traffic mirror on a slim post, the glass facing -Y."""
    piece.box((0, 0, .02), (.26, .26, .04), ORANGE)
    piece.cylinder(0, 0, .04, .038, height - radius - .1, ORANGE, sides=8)
    centre = height - radius
    piece.box((0, .03, centre - radius - .02), (.1, .09, .14), "c55a18")
    disc(piece, 0, -.06, centre, radius + .03, .09, ORANGE, sides=16)
    disc(piece, 0, -.075, centre, radius - .005, .02, "c9d3d8", sides=16)
    # Hood over the upper rim.
    for i in range(5):
        a0, a1 = pi * (.1 + .16 * i), pi * (.1 + .16 * (i + 1))
        r = radius + .05
        piece.beam((r * cos(a0), -.1, centre + r * sin(a0)), (r * cos(a1), -.1, centre + r * sin(a1)), .07, ORANGE)


def utility_pole(piece, height=11.0, transformer=True):
    """Concrete utility pole: guard sleeve, meter box, crossarm with insulator pins, pole-top transformer (+X)."""
    piece.cylinder(0, 0, 0, .23, .14, "6f6e69", sides=12)
    piece.cylinder(0, 0, .14, .175, height - .14, CONCRETE, top=.12, sides=12)
    piece.cylinder(0, 0, height, .11, .05, "75746f", sides=12)
    piece.cylinder(0, 0, 1.2, .19, 1.0, "202224", top=.187, sides=12)
    for i in range(6):
        a = 2 * pi * (i + .5) / 6
        piece.box((.19 * cos(a), .19 * sin(a), 1.7), (.06, .06, .96), TACTILE,
                  rotation=Matrix.Rotation(a, 3, "Z"))
    piece.box((-.05, -.24, 2.15), (.26, .12, .36), "c9c6b9")
    piece.beam((-.05, -.2, 1.95), (-.05, -.2, .6), .04, "3a3d3f")
    for z in (3.4, 5.6, 7.9):
        piece.cylinder(0, 0, z, .17 - z * .004, .06, "5a5d5f", sides=12)
    top = height - .45
    piece.box((0, 0, top), (1.6, .1, .1), "4a4e50")
    piece.beam((-.07, 0, top - .45), (-.55, 0, top - .05), .04, "4a4e50")
    piece.beam((.07, 0, top - .45), (.55, 0, top - .05), .04, "4a4e50")
    for x in (-.7, -.25, .25, .7):
        piece.cylinder(x, 0, top + .05, .035, .12, "e3e0d6", top=.025, sides=6)
    if transformer:
        z = height - 3.3
        piece.box((.2, 0, z + .55), (.16, .16, 1.25), "4a4e50")
        piece.cylinder(.48, 0, z, .24, .95, "9aa19f", sides=10)
        piece.cylinder(.48, 0, z + .95, .25, .05, "6d7472", sides=10)
        for dx in (-.08, .08):
            piece.cylinder(.48 + dx, 0, z + 1.0, .03, .14, "e3e0d6", sides=6)


def bus_shelter(piece, length=3.6, depth=1.5):
    """Bus shelter open to the road (-X): steel frame, smoked back and side panels, bench, lit roof edge."""
    half = length / 2
    back = depth / 2 - .06
    piece.box((0, 0, .02), (depth + .1, length + .1, .04), "6f7275")
    for y in (-half + .06, half - .06):
        for x in (-back + .05, back):
            piece.box((x, y, 1.27), (.08, .08, 2.46), "54585c")
    roof = [(-depth / 2 - .25, 2.62), (depth / 2 + .05, 2.48), (depth / 2 + .05, 2.58), (-depth / 2 - .25, 2.72)]
    piece.extrude(roof, -half - .1, half + .1, "5e6266")
    piece.box((-depth / 2 - .22, 0, 2.6), (.04, length + .2, .05), "fff2d8", AMBER)
    piece.box((-.2, 0, 2.47), (.8, length - .3, .03), "f2e8d4", AMBER)
    # Smoked glass: rear wall and the two ends, a rail at mid-height.
    piece.box((back, 0, 1.3), (.025, length - .2, 2.1), "3d4c55")
    for y in (-half + .06, half - .06):
        piece.box((0, y, 1.3), (depth - .25, .025, 2.1), "3d4c55")
    piece.box((back - .03, 0, .95), (.04, length - .2, .05), "8a9094")
    # Bench and its two legs.
    piece.box((back - .32, 0, .44), (.38, length * .62, .05), "9a6a3c")
    piece.box((back - .1, 0, .7), (.05, length * .62, .26), "9a6a3c")
    for y in (-length * .27, length * .27):
        piece.box((back - .3, y, .21), (.05, .05, .42), "3c4044")
    piece.box((back - .1, 0, 1.75), (.03, 1.1, .7), "f4efe2", CYAN)


def bus_stop_sign(piece, height=2.3):
    """Bus stop marker: round-topped blue and white head with a lit timetable, readable both ways along the road."""
    piece.cylinder(0, 0, 0, .19, .08, "5c6463", sides=10)
    piece.cylinder(0, 0, .08, .04, height - .9, "c9ccc9", sides=8)
    piece.box((0, 0, height - .45), (.42, .1, .9), "e9ecea")
    disc(piece, 0, -.052, height - .2, .17, .104, "1f5fae", sides=12)
    for side in (-1, 1):
        disc(piece, 0, -.06 if side < 0 else .045, height - .2, .09, .015, "f4f6f7", sides=10)
        piece.box((0, side * .056, height - .6), (.32, .012, .4), "fff8e8", CYAN)


def utility_box(piece, width=1.0, height=1.3):
    """Roadside signal or telecom cabinet on a concrete plinth, doors toward the road (-X)."""
    piece.box((0, 0, .06), (.68, width + .1, .12), "7a7a74")
    piece.box((0, 0, .12 + height / 2), (.55, width, height), "c3c1b4")
    piece.box((0, 0, .12 + height + .03), (.62, width + .06, .06), "a9a79b")
    piece.box((-.276, 0, .12 + height / 2), (.01, .015, height - .12), "8f8d82")
    for y in (-.12, .12):
        piece.box((-.282, y, .12 + height * .55), (.02, .03, .1), "55585a")
    piece.box((-.278, -width * .3, .12 + height * .82), (.008, .22, .1), "e5e2d6")


def guardrail_w(piece, length=4.0, posts=2):
    """White W-beam roadside barrier on round posts, the beam on the road side (-X)."""
    w = [(-.02, 0), (-.06, .08), (-.02, .16), (-.06, .24), (-.02, .32), (0, .32), (-.04, .24), (0, .16),
         (-.04, .08), (0, 0)]
    piece.extrude([(a - .14, b + .5) for a, b in w], -length / 2, length / 2, "e8ebe8")
    step = length / posts
    for i in range(posts):
        y = -length / 2 + step * (i + .5)
        piece.cylinder(0, y, 0, .07, .95, "d9dcd9", sides=8)
        piece.box((-.09, y, .66), (.1, .07, .12), "b9bcb9")
    piece.box((-.06, 0, .9), (.02, length - .2, .02), "c62828", 0)


def corner_drain_guard(piece, run=5.2, rail_length=2.8):
    """Bolted sidewalk rail and slotted gutter from closeup-street-corner.webp, in one shared-material mesh."""
    # The gutter and sidewalk are 0.125 m apart in the road profile. The gutter lip follows the crossfall.
    sidewalk_guard(piece, length=rail_length, base=.125, bolts=True)
    channels = (
        ([(-.67, 0), (-.45, 0), (-.45, .011), (-.67, .027)], "181d21"),
        ([(-.67, .025), (-.653, .024), (-.653, .033), (-.67, .034)], "69716f"),
        ([(-.467, .012), (-.45, .010), (-.45, .019), (-.467, .021)], "69716f"),
    )
    for profile, color in channels:
        piece.extrude(profile, -run / 2, run / 2, color)
    slat = [(-.654, .024), (-.466, .010), (-.466, .019), (-.654, .033)]
    for i in range(9):
        y = -run / 2 + .30 + i * .09
        piece.extrude(slat, y - .013, y + .013, "6e7578")


def tactile_pad(piece, rows=2, cols=4):
    """Yellow warning tactile block (dots) laid on the pavement; rows across the kerb, cols along it."""
    tile = .3
    piece.box((0, 0, .006), (rows * tile, cols * tile, .012), TACTILE)
    for r in range(rows):
        for c in range(cols):
            x0, y0 = (r - (rows - 1) / 2) * tile, (c - (cols - 1) / 2) * tile
            piece.box((x0, y0, .013), (tile - .012, tile - .012, .002), "c8981f")
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    piece.cylinder(x0 + i * .085, y0 + j * .085, .014, .022, .008, TACTILE, top=.014, sides=4)


def kerb_return(piece, alley=1, run=5.8):
    """Kerb transition where a side street opens off the main road (ahead of the piece for alley=+1).

    The main kerb (x 0 to 0.27) ends where the pavement ends at y = 0. A rounded nose on that corner turns the
    kerb into the side street, and a kerb run along the alley side caps the pavement's end face. Origin: the
    corner at alley level."""
    s, nose = alley, .27
    piece.box(((run + nose) / 2, s * .125, .065), (run - nose, .25, .13), KERB)
    piece.box(((run + nose) / 2, s * .125, .1325), (run - nose - .02, .23, .005), "b3b4ae")
    arc = [(nose + nose * cos(pi / 2 + pi / 2 * i / 6), s * nose * sin(pi / 2 + pi / 2 * i / 6)) for i in range(7)]
    outline = [(nose, 0)] + arc
    if s < 0:
        outline.reverse()
    n = len(outline)
    vertices = [(x, y, 0) for x, y in outline] + [(x, y, .13) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces.extend((i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n))
    piece.add(vertices, faces, KERB)


def mirrored(builder, **knobs):
    return lambda piece, **extra: builder(piece, **knobs, **extra)


BUILDERS = {
    "signal_mast": signal_mast,
    "signal_mast_red": mirrored(signal_mast, lens="red"),
    "signal_mast_amber": mirrored(signal_mast, lens="amber"),
    "signal_mast_green": mirrored(signal_mast, lens="green"),
    "signal_mast_stop": mirrored(signal_mast, lens="stop"),
    "signal_mast_walk": mirrored(signal_mast, lens="walk"),
    "ped_signal": ped_signal,
    "ped_signal_stop": mirrored(ped_signal, lens="stop"),
    "ped_signal_walk": mirrored(ped_signal, lens="walk"),
    "curve_mirror": curve_mirror,
    "utility_pole": utility_pole,
    "bus_shelter": bus_shelter,
    "bus_stop_sign": bus_stop_sign,
    "utility_box": utility_box,
    "guardrail_w": guardrail_w,
    "corner_drain_guard": corner_drain_guard,
    "tactile_pad": tactile_pad,
    "kerb_return_ahead": mirrored(kerb_return, alley=1),
    "kerb_return_behind": mirrored(kerb_return, alley=-1),
}
LENSES = {name for name in BUILDERS if name.rsplit("_", 1)[-1] in ("red", "amber", "green", "stop", "walk")}


def validate(mesh, grounded):
    topology = bmesh.new()
    try:
        topology.from_mesh(mesh)
        assert all(edge.is_manifold and edge.is_contiguous for edge in topology.edges), mesh.name
        assert all(face.calc_area() > 1e-8 for face in topology.faces), mesh.name
        assert all(vertex.link_faces for vertex in topology.verts), mesh.name
        assert topology.calc_volume(signed=True) > 0, mesh.name
        if grounded:
            assert abs(min(vertex.co.z for vertex in topology.verts)) < 1e-6, mesh.name
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)
    finally:
        topology.free()


def infra_palette():
    materials = delivery_materials()
    for name, (color, power) in SIGNALS.items():
        material = materials[CYAN].copy()
        material.name = name
        material.diffuse_color = (*srgb(color), 1)
        shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
        shader.inputs["Base Color"].default_value = material.diffuse_color
        shader.inputs["Emission Color"].default_value = material.diffuse_color
        shader.inputs["Emission Strength"].default_value = power
        materials.append(material)
    return materials


def build(blockout=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | street infrastructure kit"
    scene.unit_settings.system = "METRIC"
    palette = infra_palette()
    export = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(export)
    triangle_count = 0
    for name, builder in BUILDERS.items():
        piece = Piece(name + "_mesh", palette)
        builder(piece)
        obj = piece.save(export)
        root = bpy.data.objects.new(name, None)
        root.empty_display_size = .36
        export.objects.link(root)
        obj.parent = root
        triangles = validate(obj.data, name not in LENSES)
        print(f"{name}: {triangles} triangles", flush=True)
        triangle_count += triangles
    print(f"total: {triangle_count} triangles", flush=True)
    assert triangle_count <= 14000
    if blockout:
        return
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-street-infra.blend"), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.environ["TOKYO_STREET_INFRA_RAW"], export_format="GLB",
                              export_yup=True, export_vertex_color="MATERIAL")


if __name__ == "__main__":
    build(blockout="--blockout" in sys.argv)
