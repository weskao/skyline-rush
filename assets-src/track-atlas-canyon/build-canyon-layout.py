"""Build the portable Canyon Skyway layout from the game coordinates and authoring kits."""
from pathlib import Path
from runpy import run_path
from math import tau

import bpy


def paint_canyon_asphalt(road):
    """Preview the runtime's lane-following tire wear on the same editable road."""
    mesh = road.data
    station = mesh.attributes["RaceStationM"].data
    uv = mesh.uv_layers.new(name="AtlasCanyonAsphaltUV").uv
    for loop in mesh.loops:
        index = loop.vertex_index
        uv[loop.index].vector = (index % 2, station[index].value / 24)

    name = "Canyon asphalt · editable wheel wear"
    material = bpy.data.materials.get(name)
    if material is not None:
        mesh.materials[0] = material
        return
    material = mesh.materials[0].copy()
    material.name = name
    mesh.materials[0] = material
    graph = material.node_tree
    nodes, links = graph.nodes, graph.links

    def connect(socket, value):
        if isinstance(value, (int, float)):
            socket.default_value = value
        else:
            links.new(value, socket)

    def math(label, operation, a, b=0, at=(0, 0)):
        node = nodes.new("ShaderNodeMath")
        node.name = node.label = label
        node.operation, node.location = operation, at
        connect(node.inputs[0], a)
        connect(node.inputs[1], b)
        return node.outputs[0]

    road_uv = nodes.new("ShaderNodeUVMap")
    road_uv.name = road_uv.label = "Route-aligned asphalt UV"
    road_uv.uv_map, road_uv.location = "AtlasCanyonAsphaltUV", (-1620, 200)
    uv_parts = nodes.new("ShaderNodeSeparateXYZ")
    uv_parts.location = (-1420, 200)
    links.new(road_uv.outputs["UV"], uv_parts.inputs["Vector"])
    u, v = uv_parts.outputs["X"], uv_parts.outputs["Y"]
    phase = math("Longitudinal variation · 192 m", "MULTIPLY", v, tau / 8, (-1230, -220))
    turn = math("Gently wandering tread", "SINE", phase, at=(-1040, -220))
    offset = math("Cross-road offset", "MULTIPLY", turn, .01, (-850, -220))
    centre = math("Centre the road", "SUBTRACT", u, .5, (-1230, 220))
    lateral = math("Shift the worn path", "ADD", centre, offset, (-660, 220))
    distance = math("Mirror across the road", "ABSOLUTE", lateral, at=(-470, 220))
    lane = math("Inside lane centre", "SUBTRACT", distance, .104, (-280, 220))
    lane = math("Left and right tread", "ABSOLUTE", lane, at=(-90, 220))
    track = math("Wheel spacing", "SUBTRACT", lane, .033, (100, 220))
    width = math("Tread width", "ABSOLUTE", track, at=(290, 220))
    mask = nodes.new("ShaderNodeMapRange")
    mask.name = mask.label = "Wheel path mask"
    mask.location = (480, 220)
    mask.clamp = True
    mask.interpolation_type = "SMOOTHERSTEP"
    for key, value in (("Value", width), ("From Min", .008), ("From Max", .024),
                       ("To Min", .89), ("To Max", 0)):
        connect(mask.inputs[key], value)
    density = math("Wear opacity", "MULTIPLY_ADD", turn, .19, (480, -220))
    density.node.inputs[2].default_value = .58
    visible = math("Weathered tire traces", "MULTIPLY", mask.outputs["Result"], density, (710, 120))
    mixed = nodes.new("ShaderNodeMixRGB")
    mixed.name = mixed.label = "Dry asphalt and rubber"
    mixed.blend_type, mixed.location = "MIX", (900, 120)
    links.new(visible, mixed.inputs[0])
    mixed.inputs[1].default_value = material.diffuse_color
    mixed.inputs[2].default_value = tuple(channel * .68 for channel in material.diffuse_color[:3]) + (1,)
    shader = nodes.get("Principled BSDF")
    shader.location = (1100, 120)
    nodes.get("Material Output").location = (1460, 120)
    links.new(mixed.outputs[0], shader.inputs["Base Color"])
    preview = Path(__file__).resolve().with_name("canyon_paint_preview.py")
    run_path(str(preview))["paint_canyon_centrelines"](material)


def add_canyon_preview(scene):
    files = Path(__file__).resolve().parent
    run_path(str(files / "canyon_ground_preview.py"))["canyon_ground_preview"](scene)
    run_path(str(files / "canyon_chevron_preview.py"))["canyon_chevron_preview"](scene)


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "canyon",
    "title": "Canyon Skyway",
    "closeup_title": "Bridge gap inspection",
    "road_preview": paint_canyon_asphalt,
    "layout_preview": add_canyon_preview,
    "archives": [
        ("01 · Entry road cut", "canyon-runtime-entry-cut.blend"),
        ("02 · Broken bridge and ravine", "canyon-runtime-bridge-ravine.blend"),
        ("03 · All-route curb furniture", "canyon-runtime-hairpin-shoulder.blend"),
        ("04 · Hairpin drainage", "canyon-runtime-runoff.blend"),
        ("05 · Final mesa strata", "canyon-runtime-mesa-sweep.blend"),
        ("06 · Right-hand finish shelf", "canyon-runtime-finish-shelf.blend"),
        ("07 · Outer sandstone skyline", "canyon-runtime-escarpment.blend"),
        ("08 · Bridge landing shelves", "canyon-runtime-landing-apron.blend"),
        ("09 · Fallen rock at the landing walls", "canyon-runtime-scree.blend"),
    ],
})
