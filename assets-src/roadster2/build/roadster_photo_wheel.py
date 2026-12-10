"""Reuse the same faceted wheel geometry and colour profile across both Blender LODs."""
import json
from pathlib import Path
import bpy

from roadster_geom import cylinder, part

PROFILE = json.loads((Path(__file__).resolve().parent.parent / "wheel-photo-profile.json").read_text())


def linear_channel(x):
    s = int(x, 16) / 255
    return s / 12.92 if s <= .04045 else ((s + .055) / 1.055) ** 2.4


def photo_wheel_finishes(collection, wheel_name, side, cache, parent=None):
    result = []
    for kind in ("inset", "blades", "hub"):
        vertices, faces, swatches = PROFILE[kind]
        name = f"{wheel_name}_{kind}"
        if kind not in cache:
            mat = bpy.data.materials.new("roadster_photo_wheel_" + kind)
            mat.use_nodes = True
            preview = .62 if kind == "inset" else .038
            mat.diffuse_color = (preview, preview, preview, 1)
            shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            shader.inputs["Metallic"].default_value = .62 if kind == "inset" else .61
            shader.inputs["Roughness"].default_value = .32 if kind == "inset" else .29
            inputs = mat.node_tree.nodes.new("ShaderNodeVertexColor")
            inputs.layer_name = "Color"
            mat.node_tree.links.new(inputs.outputs["Color"], shader.inputs["Base Color"])
            ob = part(name, collection, vertices, faces, mat, parent)
            mesh = ob.data
            color = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
            for i, hex_color in enumerate(swatches):
                color.data[i].color = (*(linear_channel(hex_color[j:j+2]) for j in (1,3,5)), 1.0)
            mesh.color_attributes.active_color = color
            for polygon in mesh.polygons:
                polygon.use_smooth = True
            cache[kind] = mesh
        else:
            ob = bpy.data.objects.new(name, cache[kind])
            collection.objects.link(ob)
            ob.parent = parent
        ob.scale.x = side
        result.append(ob)
    return result


def photo_static_wheel(collection, wheel_name, mats, cache, parent=None):
    """Retain the tyre envelope, but open both sidewalls and the alloy barrel."""
    tire, tire_faces, _ = PROFILE["tire"]
    barrel, barrel_faces = cylinder((-.12, 0, 0), (.12, 0, 0), .354, .354, 32, cap=False)
    tyre_shader = mats["roadster_tire"].node_tree.nodes.get("Principled BSDF")
    tyre_shader.inputs["Base Color"].default_value = (.007, .007, .008, 1)
    for kind, vertices, faces, mat in [("tire", tire, tire_faces, "roadster_tire"),
                                      ("barrel", barrel, barrel_faces, "roadster_rim")]:
        name = f"{wheel_name}_{kind}"
        if kind not in cache:
            ob = part(name, collection, vertices, faces, mats[mat], parent)
            for polygon in ob.data.polygons:
                polygon.use_smooth = True
            cache[kind] = ob.data
        else:
            ob = bpy.data.objects.new(name, cache[kind])
            collection.objects.link(ob)
            ob.parent = parent


def replace_review_wheel_finishes(collection):
    """Replace the editable rim faces without changing wheel pivots or tire meshes."""
    cache = {}
    for tag in ("fl", "fr", "rl", "rr"):
        wheel = f"wheel_{tag}"
        parent = collection.objects[f"{wheel}_inset"].parent
        for kind in ("inset", "blades", "hub"):
            old = collection.objects[f"{wheel}_{kind}"]
            mesh = old.data
            assert old.parent == parent
            bpy.data.objects.remove(old, do_unlink=True)
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)
        photo_wheel_finishes(collection, wheel, -1 if tag.endswith("l") else 1, cache, parent)
