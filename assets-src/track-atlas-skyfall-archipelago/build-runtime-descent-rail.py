"""Build two editable Skyfall descent guard pieces without changing the road or physics."""
from pathlib import Path
from runpy import run_path

import bpy

HERE = Path(__file__).resolve().parent
LIT = {"a-ground", "midway-one"}

def build_outer_rail(edge):
    rows = run_path(str(HERE / "descent-rail-runtime-data.py"))["read_outer_rail"](edge)
    swatches = {"b0bec2": "Brushed upper rail", "617681": "Lower rail and posts",
                "777e7d": "Stone mounting lip", "83dce9": "Cyan inset reflectors"}
    if edge in LIT:
        swatches["e8c07a"] = "Warm lamp lenses"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/courses/skyfall-descent-rail.ts"
    material = bpy.data.materials.new("Skyfall · descent steel and slate")
    material.use_nodes = True
    graph = material.node_tree
    shader = graph.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .72
    shader.inputs["Metallic"].default_value = .25
    paint = graph.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "AtlasColor"
    graph.links.new(paint.outputs["Color"], shader.inputs["Base Color"])
    for row in rows:
        p,c,f = (row[k] for k in ("p","c","f"))
        world = [(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        origin = world[0]
        local = [tuple(x-y for x,y in zip(v,origin)) for v in world]
        name = f"{edge.capitalize()} outer rail {row['id']:02d}"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(local, [], list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate(), name
        mesh.update()
        attr = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
        for vertex, color in zip(attr.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            vertex.color = (*color,1)
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name,mesh)
        obj.location = origin
        obj[f"{edge}_chunk"] = row["id"]
        scene.collection.objects.link(obj)
        for palette, label in swatches.items():
            indices = [idx for idx,key in enumerate(row["parts"]) if key==palette]
            assert indices, palette
            obj.vertex_groups.new(name=label).add(indices,1,"REPLACE")
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / f"skyfall-runtime-{edge}-rail.blend"),compress=True)
    print(f"{len(rows)} editable pieces with {len(swatches)} material masks.")


if __name__ == "__main__":
    build_outer_rail("descent")
