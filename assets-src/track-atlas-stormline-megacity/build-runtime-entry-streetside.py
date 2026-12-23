"""Extract the exact live Stormline entry signals, signal pods and block outlets to editable Blender objects."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
ARCHIVE = "stormline-runtime-entry-streetside.blend"
SOURCE = """
import { Color, Matrix4, Scene } from 'three';
import { createStormlineRaceScene } from './src/stormline-megacity-race-scene.ts';
const race = createStormlineRaceScene(new Scene()), poses = [], matrix = new Matrix4(), tint = new Color();
let prototype;
try {
  race.group.traverse(obj => {
    const { entryStreetsideStations: pods = [], entryStreetsideFirstInstance: podStart,
      entryDrainStations: drains = [], entryDrainFirstInstance: drainStart,
      entryBlockParts: blocks = [], entryBlockFirstInstance: blockStart } = obj.userData;
    if (!pods.length && !drains.length && !blocks.length) return;
    const g = obj.geometry, end = drains.length ? drainStart : obj.count;
    if (pods.length && end - podStart !== pods.length * 9) throw Error('Incomplete Stormline streetside instance batch');
    if (drains.length && obj.count - drainStart !== drains.length * 5) throw Error('Incomplete Stormline outlet batch');
    prototype ??= { pos: [...g.attributes.position.array], index: [...g.index.array] };
    const push = (i, station, part, outlet) => {
      obj.getMatrixAt(i, matrix);
      obj.getColorAt(i, tint);
      poses.push({ edge: obj.name.slice('stormline:buildings:'.length), station, part, outlet,
        matrix: matrix.toArray(), rgb: tint.multiply(obj.material.color).toArray() });
    };
    for (let i = 0; i < pods.length * 9; i++) push(podStart + i, pods[Math.floor(i / 9)], i % 9, false);
    // Collector-only outlets reuse the pod's last five pieces (foundation, frame and three slots).
    for (let i = 0; i < drains.length * 5; i++) push(drainStart + i, drains[Math.floor(i / 5)], 4 + i % 5, true);
    // The blocks between: a signal is a pod's first four pieces, an outlet its last five plus a headwall.
    const pieces = ['foot', 'mast', 'casing', 'lens', 'bed', 'frame', 'slot', 'slot', 'slot', 'headwall', 'mouth', 'band'];
    for (let i = 0; i < blocks.length; i++) {
      const { station, piece } = blocks[i];
      let part = pieces.indexOf(piece);
      if (piece === 'slot') while (i > part - 6 && blocks[i - (part - 5)].piece === 'slot') part++;
      push(blockStart + i, station, part, part > 3);
    }
  });
  console.log(JSON.stringify({ prototype, poses }));
} finally { race.dispose(); }
"""
BASIS = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE = BASIS.inverted()
PARTS = ("Concrete foot", "Signal mast", "Signal casing", "Amber lens", "Collector foundation",
         "Grate frame", "Grate slot A", "Grate slot B", "Grate slot C",
         "Outlet headwall", "Outlet mouth", "Outlet marker")
COUNT = 199


def extract():
    return json.loads(run(["node", "--input-type=module", "-e", SOURCE], cwd=HERE.parents[1],
                          text=True, capture_output=True, check=True).stdout)


def matrix_for(values):
    return BASIS @ Matrix([values[i::4] for i in range(4)]) @ INVERSE


def build():
    data = extract()
    assert len(data["poses"]) == COUNT, "Missing runtime streetside batch"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Stormline · editable streetside signals and collectors"
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/courses/stormline-entry-streetside.ts"
    p,f = (data["prototype"][k] for k in ("pos", "index"))
    mesh = bpy.data.meshes.new("Streetside assembly · shared runtime box")
    mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])), [], list(zip(f[::3],f[1::3],f[2::3])))
    assert not mesh.validate()
    mesh.update()
    mat = bpy.data.materials.new("Streetside metal · live object colours")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    mat.node_tree.links.new(nodes.new("ShaderNodeObjectInfo").outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = .26
    bsdf.inputs["Metallic"].default_value = .58
    mesh.materials.append(mat)

    sites = {}
    for row in data["poses"]:
        edge, station, part = row["edge"], row["station"], row["part"]
        key = edge, station
        label = f"{edge} · {station:04d} m"
        if key not in sites:
            kind = "Outlet" if row["outlet"] else "Entry"
            sites[key] = bpy.data.collections.new(f"{kind} · {label}")
            scene.collection.children.link(sites[key])
        obj = bpy.data.objects.new(f"{PARTS[part]} · {label}", mesh)
        sites[key].objects.link(obj)
        obj["race_edge_id"], obj["edge_station_m"], obj["entry_streetside_piece"] = edge, station, part
        obj["entry_block_outlet"] = row["outlet"]
        obj.matrix_world = matrix_for(row["matrix"])
        obj.color = (*row["rgb"], 1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                viewport = area.spaces.active
                viewport.shading.color_type = "OBJECT"
                viewport.region_3d.view_location = sites["night-start",84].objects[1].location
                viewport.region_3d.view_distance = 12
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / ARCHIVE), compress=True)
    print(f"Exported {len(data['poses'])} exact streetside objects across {len(sites)} sites.")


if __name__ == "__main__":
    build()
