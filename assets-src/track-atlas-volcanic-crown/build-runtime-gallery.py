"""Export the game-authored gallery shoulders, hardware and steam-carrier UVs."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {Color} from 'three';
import {volcanicEdgeLength} from './src/courses/volcanic-crown.ts';
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from './src/courses/volcanic-crown-scene.ts';
import {hasVolcanicGallery} from './src/courses/volcanic-vent-gallery.ts';
const output = [];
const edge = 'ground-2', end = volcanicEdgeLength(edge);
const array = (attribute) => Array.from(attribute.array);
for (let number = 0; number * VOLCANIC_CHUNK_METERS < end; number++) {
  const from = number * VOLCANIC_CHUNK_METERS, to = Math.min(end, from + VOLCANIC_CHUNK_METERS);
  if (!hasVolcanicGallery(edge, from, to)) continue;
  const chunk = createVolcanicCrownChunk(edge, number, 'medium');
  try {
    const solids = [];
    for (const side of ['left', 'right']) {
      const {geometry} = chunk.group.getObjectByName(side + '-terrain');
      const {position, color} = geometry.attributes;
      if (geometry.index || position.count % 3 !== 0 || color.count !== position.count) {
        throw Error('Expected the non-indexed runtime shoulder triangles with vertex color');
      }
      const paint = [];
      for (let i = 0; i < color.count; i += 3) {
        const rgb = new Color(color.getX(i), color.getY(i), color.getZ(i));
        for (let j = i + 1; j < i + 3; j++) {
          if (color.getX(j) !== rgb.r || color.getY(j) !== rgb.g || color.getZ(j) !== rgb.b) {
            throw Error('Mixed-color shoulder triangle cannot be assigned to a gallery material');
          }
        }
        paint.push(rgb.getHexString());
      }
      solids.push({side, points: array(position), paint});
    }
    const {geometry} = chunk.group.getObjectByName('volcanic-gallery-steam');
    output.push({from, to, solids, vapor: {
      points: array(geometry.attributes.position), uv: array(geometry.attributes.uv), indices: array(geometry.index)
    }});
  } finally { chunk.dispose(); }
}
console.log(JSON.stringify(output));
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code],
                          cwd=here.parent.parent, check=True, capture_output=True, text=True).stdout)


names = {"1b1b20": "Shoulder stone", "242027": "Basalt ribs", "362b2b": "Weathered ribs and eaves",
         "524849": "Iron ducts and supports", "72605a": "Flanges and vent mouths",
         "211a1b": "Cold-bank deep basalt", "2d2221": "Cold-bank exposed rock",
         "42302b": "Cold-bank weathered seam", "423532": "Curb inner basalt",
         "55443c": "Curb crest basalt", "342a2b": "Curb outer basalt"}


def paint(name, rgb=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .94
    if rgb:
        # The exporter supplies runtime sRGB hex swatches; Blender's shader takes linear values.
        srgb = [int(rgb[i:i+2], 16)/255 for i in (0, 2, 4)]
        linear = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in srgb]
        shader.inputs["Base Color"].default_value = (*linear, 1)
    return mat


def add_mesh(collection, name, points, faces, material, uv=None):
    coords = [(x, -z, y) for x, y, z in zip(points[::3], points[1::3], points[2::3])]
    origin = coords[0]
    mesh = bpy.data.meshes.new(name)
    # Keep topology and winding from Three.js, including the genuinely open duct faces.
    mesh.from_pydata([tuple(p[i]-origin[i] for i in range(3)) for p in coords], [], faces)
    if mesh.validate():
        raise ValueError("Invalid mesh: " + name)
    mesh.update()
    if uv:
        layout = mesh.uv_layers.new(name="Runtime steam UV")
        for loop in mesh.loops:
            i = loop.vertex_index*2
            layout.data[loop.index].uv = uv[i:i+2]
    obj = bpy.data.objects.new(name, mesh)
    obj.location = origin
    obj.data.materials.append(material)
    collection.objects.link(obj)
    return obj


def build():
    sectors = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    assert len(sectors) == 4
    materials = {key: paint(name, key) for key, name in names.items()}
    carrier_material = paint("Runtime steam carrier (guide only)")
    solid_faces = 0
    for chunk in sectors:
        section = bpy.data.collections.new(f"ground-2 · {chunk['from']}–{chunk['to']} m")
        scene.collection.children.link(section)
        static = bpy.data.collections.new("Rock and iron")
        section.children.link(static)
        for solid in chunk["solids"]:
            # Weld by exact world-space equality within each swatch to make surfaces
            # editable without snapping coordinates or moving any triangle.
            groups = {}
            for i, swatch in enumerate(solid["paint"]):
                pts, faces, keys = groups.setdefault(swatch, ([], [], {}))
                face = []
                for j in range(3):
                    start = i*9 + j*3
                    point = tuple(solid["points"][start:start+3])
                    if point not in keys:
                        keys[point] = len(pts)//3
                        pts.extend(point)
                    face.append(keys[point])
                faces.append(face)
            for swatch, (pts, faces, _) in groups.items():
                solid_faces += len(faces)
                obj = add_mesh(static, f"{solid['side']} · {names[swatch]}", pts, faces, materials[swatch])
                obj["runtime_gallery_key"] = f"{chunk['from']}|{solid['side']}|{swatch}"
        previews = bpy.data.collections.new("Steam shader guides (hidden)")
        previews.hide_render = True
        section.children.link(previews)
        vapor = chunk["vapor"]
        faces = list(zip(vapor["indices"][::3], vapor["indices"][1::3], vapor["indices"][2::3]))
        assert len(vapor["points"]) == 24 and len(faces) == 4
        obj = add_mesh(previews, "Two vent carriers", vapor["points"], faces, carrier_material, vapor["uv"])
        obj["runtime_gallery_key"] = f"{chunk['from']}|steam"
        obj.hide_render = True
        previews.hide_viewport = True

    assert sum(len(o.data.polygons) for o in scene.objects) == solid_faces + len(sectors) * 4
    scene["runtime_source"] = "src/courses/volcanic-vent-gallery.ts"
    scene.unit_settings.system = "METRIC"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "volcanic-crown-runtime-gallery.blend"), compress=True)
    print(f"Saved {len(scene.objects)} objects, {solid_faces} opaque triangles, {len(sectors) * 2} UV steam carriers.")


if __name__ == "__main__":
    build()
