"""Export selected Dune terrain tiles with their exact race colors."""
import json
import sys
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
scope = sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "opening"
tag, title, mesh_prefix, filename = {
    "opening": ("dustFrontCut", "Windward sandstone", "Dust front", "dune-tempest-runtime-dust-front.blend"),
    "basin": ("basinOutcrop", "Sheltered basin outcrops", "Basin outcrop", "dune-tempest-runtime-basin-outcrops.blend"),
    "remaining": (None, "Whole route", "Base sand tile", "dune-tempest-runtime-terrain.blend"),
    "descent": ("descentScour", "Wind-eroded descent", "Descent scour", "dune-tempest-runtime-descent-scour.blend"),
}[scope]
script = """
import { createDuneTerrain } from './src/courses/dune-tempest-terrain.ts';
const terrain=createDuneTerrain();
const mode=__SCOPE__;
// Keep other scopes at stock; only the archived basin needs the finite High crown.
if(mode==='basinOutcrop')terrain.update(100,-5734,'high',{edgeId:'stone-ring-outlet',localS:521.383088});
const tiles=terrain.group.children.filter(m=>{
 const {dustFrontCut,basinOutcrop,descentScour}=m.userData;
 if(mode===null)return !dustFrontCut&&!basinOutcrop&&!descentScour;
 return m.userData[mode]&&(mode!=='descentScour'||(!dustFrontCut&&!basinOutcrop));
}).map(mesh=>{
  const g=mesh.geometry, v=g.attributes.position, tint=mesh.material.color.toArray();
  return {x:mesh.position.x,z:mesh.position.z,
    positions:[...v.array],triangles:[...g.index.array],
    colors:[...g.attributes.color.array].map((c,i)=>c*tint[i%3])};
});
console.log(JSON.stringify(tiles));terrain.dispose();
""".replace("__SCOPE__", json.dumps(tag))
tiles = json.loads(run(["node", "--input-type=module", "-e", script], cwd=here.parent.parent,
                       capture_output=True, check=True, text=True).stdout)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/dune-tempest-terrain.ts"
group = bpy.data.collections.new(f"{title} · race tiles")
scene.collection.children.link(group)
material = bpy.data.materials.new("Dune opening · exact vertex colors" if scope == "opening" else f"{title} · exact vertex colors")
material.use_nodes = True
tree = material.node_tree
shader = tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = 1
node = tree.nodes.new("ShaderNodeVertexColor")
node.layer_name = "AtlasColor"
tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])

for tile in tiles:
    name = f"{mesh_prefix} · {tile['x']:+05d} {tile['z']:+05d}"
    p, i, c = (tile[k] for k in ("positions", "triangles", "colors"))
    points = [(x, -z, y) for (x, y, z) in zip(p[0::3], p[1::3], p[2::3])]
    faces = list(zip(i[0::3], i[1::3], i[2::3]))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    if mesh.validate() or len(mesh.polygons) != len(faces):
        raise ValueError(name)
    mesh.update()
    layer = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for vertex, rgb in zip(layer.data, zip(c[0::3], c[1::3], c[2::3])):
        vertex.color = (*rgb, 1)
    obj = bpy.data.objects.new(name, mesh)
    group.objects.link(obj)
    obj.location = (tile["x"], -tile["z"], 0)
    obj.data.materials.append(material)

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / filename), compress=True)
print(len(tiles), "existing terrain tiles;", sum(len(tile["triangles"]) // 3 for tile in tiles), "triangles")
