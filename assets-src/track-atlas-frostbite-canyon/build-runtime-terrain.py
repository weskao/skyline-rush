"""Build native Frostbite base tiles without duplicating standalone scenery overlays."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
EXTRACT = """
import {Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene());
const layers=['waterfallFirstVertex','basinIceFirstVertex','cliffTerraceStart','shoulderAnchorStart','iceBandVertex','basinHorizonVertex'];
const tiles=[];
try {
  race.group.traverse(mesh=>{
    if(mesh.name!=='canyon-terrain')return;
    const g=mesh.geometry, pos=g.attributes.position, col=g.attributes.color;
    const count=Math.min(pos.count,...layers.map(k=>g.userData[k]).filter(Number.isInteger));
    const faces=[];
    for(let i=0;i<g.index.count;i+=3){
      const face=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
      const local=face.filter(v=>v<count).length;
      if(local===3)faces.push(...face);
      else if(local!==0)throw Error('Overlay crosses a source terrain index');
    }
    if(!faces.length||!col)throw Error('Incomplete base terrain');
    tiles.push({tile:mesh.parent.name, points:Array.from(pos.array.slice(0,count*3)),
      colors:Array.from(col.array.slice(0,count*3)), faces});
  });
} finally {race.dispose();}
if(!tiles.length||new Set(tiles.map(t=>t.tile)).size!==tiles.length)throw Error('Missing or duplicate terrain tiles');
console.log(JSON.stringify(tiles));
"""


def load_tiles():
    result = run(["node", "--input-type=module", "-e", EXTRACT],
                 cwd=here.parent.parent, text=True, capture_output=True, check=True)
    return json.loads(result.stdout)


def build():
    data = load_tiles()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/frostbite-race-scene.ts"
    material = bpy.data.materials.new("Frostbite terrain · race vertex colours")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .8
    bsdf.inputs["Metallic"].default_value = .04
    palette = nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    material.node_tree.links.new(palette.outputs["Color"], bsdf.inputs["Base Color"])
    for row in data:
        p, c, f = (row[key] for key in ("points", "colors", "faces"))
        origin = (p[0], -p[2], 0)
        points = [(x-origin[0], -z-origin[1], y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        triangles = list(zip(f[::3], f[1::3], f[2::3]))
        mesh = bpy.data.meshes.new(row["tile"])
        mesh.from_pydata(points, [], triangles)
        if mesh.validate():
            raise ValueError(f"Blender modified {row['tile']}")
        mesh.update()
        colours = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
        for vertex, rgb in zip(colours.data, zip(c[::3], c[1::3], c[2::3]), strict=True):
            vertex.color = (*rgb, 1)
        obj = bpy.data.objects.new(row["tile"], mesh)
        obj["runtime_tile"] = row["tile"]
        obj.location = origin
        obj.data.materials.append(material)
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "frostbite-runtime-terrain.blend"), compress=True)
    print(f"Exported {len(data)} editable Frostbite terrain tiles.")


if __name__ == "__main__":
    build()
