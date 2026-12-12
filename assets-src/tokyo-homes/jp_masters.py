"""Decompose the Japanese house scan into two editable masters (metres, Z up, front facing -Y):

  jp-house.blend      collections roof, body, base, details, garden: one object each, all pivoted on the lot's
                      ground centre so they recombine at identity; one shared 512 colour atlas.
  jp-perimeter.blend  jp_wall (2 m straight), jp_wall_corner, jp_pillar, jp_gate: retopologized boxes, each pivoted
                      on its bottom centre, baked from the scan's own front wall, gate and gate post (512 atlas).

  $BLENDER_BIN --background --factory-startup --python assets-src/tokyo-homes/jp_masters.py

Reads the packed Tripo scan in docs/designs/3d-pipeline/track-profiles/tokyo/jp_house.blend (never written) and its
front-exterior sub-model only. Inferred faces are listed in asset-brief.md ("Japanese house masters").
"""

from pathlib import Path
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from japanese import bounds, decimate  # noqa: E402

REFERENCE = HERE.parents[1] / "docs/designs/3d-pipeline/track-profiles/tokyo/jp_house.blend"
S = 22.0  # metres per scan unit: door 1.87 m, lower eave 2.6 m, ridge 6.1 m above the lot
Z0 = .385  # scan height of the lot ground at the house
# Inside of the scan's wall ring (wall faces measured by ray probes); everything outside is enclosure or street.
LOT = (-.405, .006, -.212, .19)  # x0, x1, y0, y1
ORIGIN = Vector(((LOT[0] + LOT[1]) / 2, (LOT[2] + LOT[3]) / 2, Z0))
HOUSE_PARTS = ("roof", "body", "base", "details", "garden")


def load_scan():
    with bpy.data.libraries.load(str(REFERENCE), link=False) as (source, imported):
        assert len(source.objects) == 1, source.objects
        imported.objects = source.objects
    scan, = imported.objects
    bpy.context.scene.collection.objects.link(scan)
    return scan


def crop(scan, name, low, high):
    """Copy of the scan's faces inside a box (scan units)."""
    topology = bmesh.new()
    topology.from_mesh(scan.data)
    inside = lambda co: all(low[i] <= co[i] <= high[i] for i in range(3))
    bmesh.ops.delete(topology, geom=[f for f in topology.faces if not all(inside(v.co) for v in f.verts)],
                     context="FACES")
    mesh = bpy.data.meshes.new(name)
    topology.to_mesh(mesh)
    topology.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


class Colours:
    """Scan base colour at the nearest scan surface point."""

    def __init__(self, scan):
        image = next(i for i in bpy.data.images if "basecolor" in i.name)
        self.size = image.size
        self.pixels = np.array(image.pixels[:], dtype=np.float32).reshape(self.size[1], self.size[0], 4)
        self.topology = bmesh.new()
        self.topology.from_mesh(scan.data)
        self.topology.faces.ensure_lookup_table()
        self.uv = self.topology.loops.layers.uv.active
        self.tree = BVHTree.FromBMesh(self.topology)

    def at(self, point):
        hit, _, index, _ = self.tree.find_nearest(point)
        face = self.topology.faces[index]
        corners = face.loops[:3]
        uv = barycentric_transform(hit, *(c.vert.co for c in corners), *(c[self.uv].uv.to_3d() for c in corners))
        x = min(self.size[0] - 1, max(0, int(uv.x * self.size[0])))
        y = min(self.size[1] - 1, max(0, int(uv.y * self.size[1])))
        return self.pixels[y, x, :3]


MAPLE = (-.12, .006, -.212, -.15)  # the autumn maple inside the front wall, right of the entrance


def foliage(rgb, point):
    """Green leaves anywhere, orange leaves in the maple's plan; brown timber (same hue as the maple) never."""
    r, g, b = rgb
    high = max(r, g, b)
    saturation = (high - min(r, g, b)) / max(high, 1e-6)
    green = g > r and g > b and saturation > .3
    maple = r > g > b and saturation > .45 and r > .35 and inside(point, MAPLE) and point.z > Z0 + .025
    return green or maple


def inside(point, box, pad=0.):
    return box[0] - pad <= point.x <= box[1] + pad and box[2] - pad <= point.y <= box[3] + pad


def keep_faces(obj, keep):
    topology = bmesh.new()
    topology.from_mesh(obj.data)
    topology.faces.ensure_lookup_table()
    bmesh.ops.delete(topology, geom=[f for f in topology.faces if not keep(f)], context="FACES")
    # Cut fragments (wall stubs, hedge tips) left as loose islands.
    unseen, drop = set(topology.faces), []
    while unseen:
        island = [unseen.pop()]
        for face in island:
            for edge in face.edges:
                for other in edge.link_faces:
                    if other in unseen:
                        unseen.remove(other)
                        island.append(other)
        if len(island) < 8:
            drop.extend(island)
    bmesh.ops.delete(topology, geom=drop, context="FACES")
    topology.to_mesh(obj.data)
    topology.free()


def set_parts(obj, part_of):
    topology = bmesh.new()
    topology.from_mesh(obj.data)
    layer = topology.faces.layers.int.new("part")
    for face in topology.faces:
        face[layer] = part_of(face)
    topology.to_mesh(obj.data)
    topology.free()


def lot_pad(name):
    """Ground quad over the whole lot (inferred: the scan's ground there is tilted, holed and hidden).

    No skirt below the origin: the runtime sinks a piece to the lowest ground under its corners."""
    x0, x1, y0, y1 = LOT
    top = Z0 + .002
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x0, y0, top), (x1, y0, top), (x1, y1, top), (x0, y1, top)], [], [(0, 1, 2, 3)])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_parts(obj, lambda face: 2)
    return obj


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]


def emission_source(scan):
    nodes = scan.data.materials[0].node_tree
    shader = next(node for node in nodes.nodes if node.type == "BSDF_PRINCIPLED")
    output = next(node for node in nodes.nodes if node.type == "OUTPUT_MATERIAL")
    emission = nodes.nodes.new("ShaderNodeEmission")
    nodes.links.new(shader.inputs["Base Color"].links[0].from_socket, emission.inputs["Color"])
    nodes.links.new(emission.outputs["Emission"], output.inputs["Surface"])


def baked_material(name, image_name, size):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.use_backface_culling = True
    shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = .85
    colour = material.node_tree.nodes.new("ShaderNodeTexImage")
    colour.image = bpy.data.images.new(image_name, size, size, alpha=False)
    material.node_tree.nodes.active = colour
    material.node_tree.links.new(colour.outputs["Color"], shader.inputs["Base Color"])
    return material, colour.image


def bake(scan, target, material, *, smart_uv):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = target
    target.select_set(True)
    if smart_uv:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(island_margin=.004)
        bpy.ops.object.mode_set(mode="OBJECT")
    target.data.materials.clear()
    target.data.materials.append(material)
    scan.select_set(True)
    bpy.ops.object.bake(type="EMIT", use_selected_to_active=True, cage_extrusion=.012, max_ray_distance=.04, margin=4)


def to_metres(obj, origin):
    for vertex in obj.data.vertices:
        vertex.co = (vertex.co - origin) * S


def split(obj, layer_name, names, collections):
    """One object per face-layer value; the shared edges stay coincident because they are split after decimation."""
    parts = []
    for index, name in enumerate(names):
        mesh = obj.data.copy()
        topology = bmesh.new()
        topology.from_mesh(mesh)
        layer = topology.faces.layers.int[layer_name]
        bmesh.ops.delete(topology, geom=[f for f in topology.faces if f[layer] != index], context="FACES")
        # The scan crop leaves vertices no face uses; they would land in every part.
        bmesh.ops.delete(topology, geom=[v for v in topology.verts if not v.link_faces], context="VERTS")
        topology.faces.layers.int.remove(layer)
        topology.to_mesh(mesh)
        topology.free()
        mesh.name = name
        part = bpy.data.objects.new(name, mesh)
        collections[index].objects.link(part)
        mesh.calc_loop_triangles()
        assert mesh.loop_triangles, name
        assert len(mesh.vertices) == len({v for poly in mesh.polygons for v in poly.vertices}), f"{name}: loose vertices"
        parts.append(part)
    return parts


def save(path, title, collections):
    """Save only this master (its collections, meshes, material, packed atlas): the scan and helpers are removed
    first, so the session ends here and the next master starts from factory settings."""
    keep = {obj for collection in collections for obj in collection.objects}
    for obj in list(bpy.data.objects):
        if obj not in keep:
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.scene.name = title
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)


# Retopologized house volumes (scan units), measured from the scan's wall planes and roof heights (asset-brief.md):
# the scan's own surface is a remeshed shell full of holes and shards at any game budget, so only its colour is kept.
GROUND = (-.39, .005, -.165, .13)  # ground-storey walls (simplified: the back-right notch is filled)
STOREY = (-.35, -.066, -.114, .117)  # upper-storey walls
SKIRT = (-.415, .012, -.20, .165)  # lower (skirt) roof eave
HIP = (-.385, -.035, -.152, .148)  # upper roof eave
PLINTH_TOP, GROUND_TOP, SKIRT_TOP, STOREY_TOP, RIDGE = Z0 + .012, .485, .52, .592, .655
RIDGE_X, RIDGE_Y = (-.32, -.10), -.002
GARDEN_TRIANGLES = 900


def cuboid(x0, x1, y0, y1, z0, z1, top=True, bottom=False):
    corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    vertices = [(x, y, z0) for x, y in corners] + [(x, y, z1) for x, y in corners]
    faces = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
    return vertices, faces + [(4, 5, 6, 7)] * top + [(3, 2, 1, 0)] * bottom


def frustum(outer, z0, inner, z1):
    """Sloped roof from an eave rectangle up to an inner rectangle (or a ridge line), with its soffit."""
    x0, x1, y0, y1 = outer
    u0, u1, v0, v1 = inner
    vertices = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
                (u0, v0, z1), (u1, v0, z1), (u1, v1, z1), (u0, v1, z1)]
    faces = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(3, 2, 1, 0)]
    return vertices, faces


def solid(name, pieces, part):
    vertices, faces = [], []
    for piece_vertices, piece_faces in pieces:
        faces += [tuple(len(vertices) + i for i in face) for face in piece_faces]
        vertices += piece_vertices
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    topology = bmesh.new()
    topology.from_mesh(mesh)
    bmesh.ops.remove_doubles(topology, verts=topology.verts, dist=1e-6)  # hip ends: quads to triangles at the ridge
    topology.to_mesh(mesh)
    topology.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_parts(obj, lambda face: part)
    return obj


def house_volumes():
    g, s = GROUND, STOREY
    ridge = (RIDGE_X[0], RIDGE_X[1], RIDGE_Y, RIDGE_Y)
    roof = solid("jp_roof", [frustum(SKIRT, GROUND_TOP, s, SKIRT_TOP), frustum(HIP, STOREY_TOP, ridge, RIDGE)], 0)
    body = solid("jp_body", [cuboid(*g, PLINTH_TOP, GROUND_TOP, top=False),
                             cuboid(*s, SKIRT_TOP - .005, STOREY_TOP, top=False)], 1)
    base = solid("jp_base", [cuboid(g[0] - .006, g[1] + .006, g[2] - .006, g[3] + .006, Z0, PLINTH_TOP)], 2)
    gutter = lambda eave, y, z: cuboid(eave[0], eave[1], y, y + .005, z - .007, z)
    details = solid("jp_details", [  # inferred: entrance step and eave gutters, too thin for the scan to resolve
        cuboid(-.225, -.175, g[2] - .015, g[2], Z0, Z0 + .007),
        gutter(SKIRT, SKIRT[2] - .005, GROUND_TOP), gutter(SKIRT, SKIRT[3], GROUND_TOP),
        gutter(HIP, HIP[2] - .005, STOREY_TOP), gutter(HIP, HIP[3], STOREY_TOP)], 3)
    return [roof, body, base, details]


def garden_scan(scan, colours):
    """The lot's plants, cut from the scan (remeshed, then decimated) by colour and plan."""
    region = crop(scan, "jp_garden", (LOT[0] - .004, LOT[2] - .004, Z0 - .03), (LOT[1] + .004, LOT[3] + .004, .70))
    bpy.context.view_layer.objects.active = region
    region.data.remesh_voxel_size = .004
    bpy.ops.object.voxel_remesh()
    decimate(region, GARDEN_TRIANGLES * 20)

    def plant(face):
        c = face.calc_center_median()
        return c.z >= Z0 + .004 and inside(c, LOT) and not inside(c, GROUND, -.004) and foliage(colours.at(c), c)

    keep_faces(region, plant)
    decimate(region, GARDEN_TRIANGLES)
    region.data.polygons.foreach_set("use_smooth", [True] * len(region.data.polygons))
    set_parts(region, lambda face: 4)
    return region


def drop_right_wall(scan):
    """The scan's right perimeter wall runs 1 cm outside the house wall: without it the bake ray finds the house."""
    topology = bmesh.new()
    topology.from_mesh(scan.data)
    wall = lambda c: c.x > GROUND[1] + .0055 and c.z < .44 and c.y > LOT[2] - .03
    bmesh.ops.delete(topology, geom=[f for f in topology.faces if wall(f.calc_center_median())], context="FACES")
    topology.to_mesh(scan.data)
    topology.free()


def house_master(scan, colours):
    garden = garden_scan(scan, colours)
    drop_right_wall(scan)
    whole = join([*house_volumes(), garden, lot_pad("jp_lot_pad")], "jp_house_bake")
    material, image = baked_material("Japanese house plaster and tile", "Japanese house base colour", 512)
    bake(scan, whole, material, smart_uv=True)
    to_metres(whole, ORIGIN)
    collections = []
    for name in HOUSE_PARTS:
        collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(collection)
        collections.append(collection)
    names = [f"jp_house_{name}" for name in HOUSE_PARTS[:4]] + ["jp_garden"]
    parts = split(whole, "part", names, collections)
    for part in parts:
        low, high = bounds(part)
        print(part.name, len(part.data.loop_triangles), tuple(round(v, 2) for v in (*low, *high)))
    image.pack()
    save(HERE / "jp-house.blend", "Japanese house master", collections)


# Perimeter modules (metres, local frame): length along X centred, outer face at -Y, bottom at Z 0.
# Each has the scan point its outer face is baked from (scan units, measured by ray probes on the front wall).
WALL = dict(size=(2.0, .22, 1.36), source=(-.0695, -.232, .364))  # breeze-block run right of the gate
PILLAR = dict(size=(.33, .33, 1.45), source=(-.284, -.205, .364))  # left gate post
GATE = dict(size=(1.4, .06, 1.23), source=(-.231, -.207, .364))  # lattice gate leaves
CORNER = dict(size=(.30, .30, 1.36))  # inferred: the scan's corners are skewed and hedged
ATLAS = {  # baked rects (u0, v0, u1, v1) in the 512 perimeter atlas
    "wall": (0, 0, 1, .5), "wall_top": (0, .52, 1, .58),
    "gate": (0, .6, .55, 1), "pillar": (.6, .6, .75, 1), "pillar_top": (.8, .6, .9, .66),
}
SCRAP = (.95, .95, 1, 1)  # inferred faces bake here first, then take a baked rect


def box_faces(sx, sy, sz):
    """Five faces (no bottom) of a box on its bottom centre: name, corners (bottom-left, bottom-right, top-right,
    top-left as seen from outside), horizontal span and height for UV mapping."""
    x, y = sx / 2, sy / 2
    return [
        ("front", [(-x, -y, 0), (x, -y, 0), (x, -y, sz), (-x, -y, sz)]),
        ("back", [(x, y, 0), (-x, y, 0), (-x, y, sz), (x, y, sz)]),
        ("left", [(-x, y, 0), (-x, -y, 0), (-x, -y, sz), (-x, y, sz)]),
        ("right", [(x, -y, 0), (x, y, 0), (x, y, sz), (x, -y, sz)]),
        ("top", [(-x, -y, sz), (x, -y, sz), (x, y, sz), (-x, y, sz)]),
    ]


def rect_uv(rect, s0=0., s1=1., t0=0., t1=1.):
    u0, v0, u1, v1 = rect
    lerp = lambda a, b, k: a + (b - a) * k
    us, vs = (lerp(u0, u1, s0), lerp(u0, u1, s1)), (lerp(v0, v1, t0), lerp(v0, v1, t1))
    return [(us[0], vs[0]), (us[1], vs[0]), (us[1], vs[1]), (us[0], vs[1])]


def module(name, spec, uv_for, collection):
    """A box module. Baked faces map to their atlas rect; uv_for(face, sx, sy, sz) gives the final UVs."""
    sx, sy, sz = spec["size"]
    mesh = bpy.data.meshes.new(name)
    topology = bmesh.new()
    uv = topology.loops.layers.uv.new("UVMap")
    for face_name, corners in box_faces(sx, sy, sz):
        face = topology.faces.new([topology.verts.new(c) for c in corners])
        for loop, coords in zip(face.loops, uv_for(face_name, sx, sy, sz)):
            loop[uv].uv = coords
    bmesh.ops.remove_doubles(topology, verts=topology.verts, dist=1e-5)
    topology.to_mesh(mesh)
    topology.free()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    return obj


def perimeter_master(scan):
    collection = bpy.data.collections.new("perimeter")
    bpy.context.scene.collection.children.link(collection)
    material, image = baked_material("Japanese perimeter wall", "Japanese perimeter base colour", 512)
    wall_end = lambda sy: sy / WALL["size"][0]

    def wall_uv(face, sx, sy, sz):
        return {"front": rect_uv(ATLAS["wall"]), "top": rect_uv(ATLAS["wall_top"]),
                "back": rect_uv(SCRAP)}.get(face, rect_uv(SCRAP))

    def pillar_uv(face, sx, sy, sz):
        return {"front": rect_uv(ATLAS["pillar"]), "top": rect_uv(ATLAS["pillar_top"])}.get(face, rect_uv(SCRAP))

    def gate_uv(face, sx, sy, sz):
        return rect_uv(ATLAS["gate"]) if face == "front" else rect_uv(SCRAP)

    baked = []
    for name, spec, uv_for in (("jp_wall", WALL, wall_uv), ("jp_pillar", PILLAR, pillar_uv),
                               ("jp_gate", GATE, gate_uv)):
        obj = module(name, spec, uv_for, collection)
        # Bake in place on the scan: outer (front) face on the measured plane.
        sx, sy, _ = spec["size"]
        source = Vector(spec["source"]) + Vector((0, sy / 2 / S, 0))
        for vertex in obj.data.vertices:
            vertex.co = source + vertex.co / S
        baked.append(obj)
    bake_target = join(baked, "jp_perimeter_bake")
    bake(scan, bake_target, material, smart_uv=False)
    image.pack()
    # Re-create clean modules in metres with final UVs (inferred faces reuse a baked rect, mirrored where seen
    # from behind). The joined bake object only served to write the atlas.
    bpy.data.objects.remove(bake_target, do_unlink=True)
    material.use_fake_user = True  # keep the atlas through the purge of the bake meshes (their names are reused)
    bpy.data.orphans_purge(do_recursive=True)
    material.use_fake_user = False

    def final_wall(face, sx, sy, sz):
        if face == "front":
            return rect_uv(ATLAS["wall"])
        if face == "back":  # inferred: inside face hidden by hedges in the scan
            return rect_uv(ATLAS["wall"], 1, 0)
        if face == "top":
            return rect_uv(ATLAS["wall_top"])
        return rect_uv(ATLAS["wall"], 0, wall_end(sy))  # inferred: block ends

    def final_corner(face, sx, sy, sz):  # inferred: whole module from the wall's block face and coping
        if face == "top":
            return rect_uv(ATLAS["wall_top"], 0, sx / WALL["size"][0])
        return rect_uv(ATLAS["wall"], 0, sx / WALL["size"][0], 0, sz / WALL["size"][2])

    def final_pillar(face, sx, sy, sz):
        if face == "top":
            return rect_uv(ATLAS["pillar_top"])
        return rect_uv(ATLAS["pillar"], *((1, 0) if face == "back" else (0, 1)))  # inferred: sides and back

    def final_gate(face, sx, sy, sz):
        if face in ("front", "back"):  # inferred: back is the front leaves seen from inside
            return rect_uv(ATLAS["gate"], *((1, 0) if face == "back" else (0, 1)))
        return rect_uv(ATLAS["pillar"], 0, .1)  # inferred: leaf edges in the post's dark paint

    modules = [module("jp_wall", WALL, final_wall, collection), module("jp_wall_corner", CORNER, final_corner, collection),
               module("jp_pillar", PILLAR, final_pillar, collection), module("jp_gate", GATE, final_gate, collection)]
    for obj in modules:
        obj.data.materials.append(material)
        obj.data.calc_loop_triangles()
        low, high = bounds(obj)
        print(obj.name, len(obj.data.loop_triangles), tuple(round(v, 2) for v in (*low, *high)))
    save(HERE / "jp-perimeter.blend", "Japanese perimeter kit master", [collection])


def fresh_scan(sample=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    scan = load_scan()
    colours = Colours(scan) if sample else None  # before the emission rewire: it reads the packed base colour image
    emission_source(scan)
    return scan, colours


def build():
    perimeter_master(fresh_scan(sample=False)[0])
    house_master(*fresh_scan())


if __name__ == "__main__":
    build()
