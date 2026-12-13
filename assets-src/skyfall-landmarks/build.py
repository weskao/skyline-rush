"""Builds the Skyfall Archipelago landmark kit: eleven modelled pieces on one material and one atlas.

  python3 -I assets-src/skyfall-landmarks/fetch_sources.py   (once: the CC0 scans, outside the repo)
  blender --background --factory-startup --python assets-src/skyfall-landmarks/build.py

Writes skyfall-landmarks.blend, textures/ and contract.json next to this file. build/atlas.py composes the atlas from
the scans, build/pieces.py models the pieces with Sky Spiral's mesh builder (assets-src/spiral-landmarks/build/mesh.py) in the game's axes, each in the local space of the
procedural part it replaces (src/courses/skyfall-kit.ts draws it with that part's own matrix); this file wires the
one material, checks every piece against that part's envelope and saves. The .blend's bytes differ on every save,
so a rebuild is followed by export, optimise, check and new hashes in the manifest.
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "build"))
# Sky Spiral's mesh builder, by file: its build/ also holds an atlas.py and a pieces.py that must not shadow ours
_spec = importlib.util.spec_from_file_location("mesh", HERE.parent / "spiral-landmarks" / "build" / "mesh.py")
sys.modules["mesh"] = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sys.modules["mesh"])
import atlas  # noqa: E402
from pieces import CAPS, RING_RADII, build_all  # noqa: E402

MATERIAL = "skyfall_landmarks"
UNIT_BOX = "BoxGeometry(1, 1, 1): drawn with the procedural box's matrix (scale = width, length along +Y, depth)"
PLACE = {**{f"sky_ring_{r}": f"TorusGeometry({r}, 8) in the XY plane: the ring group's matrix, rim on +Z" for r in RING_RADII},
         "checkpoint_ring": "TorusGeometry(22, 1.8): the checkpoint ring mesh's matrix",
         "finish_ring": "TorusGeometry(22, 1.8): the finish ring mesh's matrix",
         "bridge_rib": "TorusGeometry(1, 0.12, .., PI): the rib instance matrix (scale deck width x 0.44, 5.4, 4)",
         "relic_pillar": "CylinderGeometry(0.7, 1, 1, 6): the relic instance matrix (scale 3.5, 10, 3.5)",
         "bridge_beam": UNIT_BOX, "bridge_pylon": UNIT_BOX, "bridge_socket": UNIT_BOX, "bridge_cable": UNIT_BOX}


def delivery_material(images):
    """The shipped material, wired the way the glTF exporter maps 1:1 (the Sky Spiral kit's wiring, copied: one
    kit's build never imports another's)."""
    mat = bpy.data.materials.new(MATERIAL)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")

    def image(img):
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        return node.outputs["Color"]

    nt.links.new(image(images["base"]), bsdf.inputs["Base Color"])
    nt.links.new(image(images["emissive"]), bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.0
    split = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(image(images["orm"]), split.inputs["Color"])
    nt.links.new(split.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(split.outputs["Blue"], bsdf.inputs["Metallic"])
    group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    occlusion = nt.nodes.new("ShaderNodeGroup")
    occlusion.node_tree = group
    nt.links.new(split.outputs["Red"], occlusion.inputs["Occlusion"])
    bump = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(image(images["normal"]), bump.inputs["Color"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def inside(name, p, eps=1e-3):
    """True when a vertex lies inside the procedural part it replaces (the same footprint and lane clearance)."""
    if name.startswith("sky_ring_"):
        r = int(name.rsplit("_", 1)[1])
        return math.hypot(p.x, p.y) <= r + 8 + eps and abs(p.z) <= 8.1 + eps   # tube 8, rim torus to z 8.1
    if name.endswith("_ring"):
        return 20.2 - eps <= math.hypot(p.x, p.y) <= 23.8 + eps and abs(p.z) <= 1.8 + eps
    if name == "bridge_rib":
        return abs(p.x) <= 1.12 + eps and -0.12 - eps <= p.y <= 1.12 + eps and abs(p.z) <= 0.12 + eps
    if name == "relic_pillar":   # the hexagonal frustum's corner radius, 1 at y = -0.5 to 0.7 at y = 0.5
        return abs(p.y) <= 0.5 + eps and math.hypot(p.x, p.z) <= 1 - 0.3 * (p.y + 0.5) + eps
    return all(abs(c) <= 0.5 + eps for c in p)


def check(name, m):
    lo, hi = m.bounds()
    assert m.triangles() <= CAPS[name], f"{name}: {m.triangles()} triangles is over {CAPS[name]}"
    out = [p for p in m.verts if not inside(name, p)]
    assert not out, f"{name}: {len(out)} vertices outside the procedural envelope, e.g. {tuple(out[0])}"
    return dict(triangles=m.triangles(), triangle_cap=CAPS[name], min=lo, max=hi, place=PLACE[name])


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    images, stats = atlas.build(MATERIAL)
    material = delivery_material(images)
    nodes = {}
    for m in build_all():
        nodes[m.name] = check(m.name, m)
        scene.collection.objects.link(m.build(material))
        print(f"{m.name}: {m.triangles()} triangles, {nodes[m.name]['min']} .. {nodes[m.name]['max']}", flush=True)
    assert list(nodes) == list(CAPS), "a piece is missing or out of order"
    (HERE / "contract.json").write_text(json.dumps(dict(
        glb="public/models/skyfall-landmarks/skyfall-landmarks.glb", material=MATERIAL,
        axes="Y up, metres; each node is in the local space of the procedural part it replaces",
        emissive="the rings' crystal, beacon and gold only; `lamps` gives each stored linear colour and luminance "
                 "(0.2126, 0.7152, 0.0722). The runtime's SKYFALL_KIT_EMISSIVE multiplies it.",
        **stats, nodes=nodes), indent=2) + "\n", encoding="utf-8")
    # libraries.write keeps the file free of UI state and of the absolute paths a normal save records
    path = str(HERE / "skyfall-landmarks.blend")
    bpy.data.libraries.write(path, {scene}, path_remap="RELATIVE", compress=False)
    print("saved", Path(path).name, sum(n["triangles"] for n in nodes.values()), "triangles")


main()
