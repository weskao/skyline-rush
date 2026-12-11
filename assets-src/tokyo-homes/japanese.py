"""Japanese house kit nodes, assembled from the editable masters jp-house.blend and jp-perimeter.blend (jp_masters.py).

  home_japanese         roof + body + base + details of jp-house.blend, joined (one draw)
  home_japanese_medium  roof + body + base: the details (gutters, step) are too thin to read at Medium range
  (jp_garden stays in the master only: its scanned leaves float and the kit has garden species; tokyo-jp-parcels.ts)
  jp_wall, jp_wall_corner, jp_pillar, jp_gate   the perimeter modules, unchanged
"""

from pathlib import Path

from mathutils import Vector

import bpy

HERE = Path(__file__).resolve().parent
HOUSE_PARTS = ("jp_house_roof", "jp_house_body", "jp_house_base", "jp_house_details")
PERIMETER = ("jp_wall", "jp_wall_corner", "jp_pillar", "jp_gate")


def bounds(model):
    mesh = model.data
    used = {index for face in mesh.polygons for index in face.vertices}
    axes = list(zip(*(mesh.vertices[index].co for index in used)))
    return Vector(map(min, axes)), Vector(map(max, axes))


def decimate(model, triangles):
    bpy.context.view_layer.objects.active = model
    model.data.calc_loop_triangles()
    modifier = model.modifiers.new("Roadside silhouette", "DECIMATE")
    modifier.ratio = triangles / len(model.data.loop_triangles)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    model.data.validate(clean_customdata=False)
    model.data.calc_loop_triangles()
    return len(model.data.loop_triangles)


def append(master, names, output):
    with bpy.data.libraries.load(str(HERE / master), link=False) as (source, imported):
        assert set(names) <= set(source.objects), (master, source.objects)
        imported.objects = list(names)
    for obj in imported.objects:
        output.objects.link(obj)
    return {obj.name: obj for obj in imported.objects}


def joined(parts, name, output):
    copies = []
    for part in parts:
        copy = part.copy()
        copy.data = part.data.copy()
        output.objects.link(copy)
        copies.append(copy)
    bpy.ops.object.select_all(action="DESELECT")
    for copy in copies:
        copy.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    copies[0].name = copies[0].data.name = name
    return copies[0]


def japanese_house(output):
    house = append("jp-house.blend", HOUSE_PARTS, output)
    whole = joined([house[name] for name in HOUSE_PARTS], "home_japanese", output)
    medium = joined([house[name] for name in HOUSE_PARTS[:3]], "home_japanese_medium", output)
    # The LOD swap must not move the silhouette: same box to the centimetre.
    assert all((a - b).length < .01 for a, b in zip(bounds(whole), bounds(medium))), (bounds(whole), bounds(medium))
    for name in HOUSE_PARTS:
        bpy.data.objects.remove(house[name], do_unlink=True)
    append("jp-perimeter.blend", PERIMETER, output)
    for name in ("home_japanese", "home_japanese_medium", *PERIMETER):
        model = bpy.data.objects[name]
        model.data.calc_loop_triangles()
        print(name, len(model.data.loop_triangles), tuple(round(v, 2) for v in (*bounds(model)[0], *bounds(model)[1])))
