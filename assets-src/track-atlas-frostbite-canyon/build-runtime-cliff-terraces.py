"""Export the actual canyon wall ledges without the underlying terrain tiles."""
import json
import sys
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
code = """
import {Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene());
const output=[], sceneRoot=race.group;
sceneRoot.updateMatrixWorld(true);
const append = (g, first, last, name) => {
  const points=[...g.attributes.position.array].slice(first*3,last*3);
  const colors=[...g.attributes.color.array].slice(first*3,last*3);
  const uv=[...g.attributes.uv.array].slice(first*2,last*2);
  const faces=[];
  for(let i=0;i<g.index.count;i+=3){
    const row=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
    if(row.every(v=>v<first||v>=last))continue;
    if(row.some(v=>v<first||v>=last))throw Error('ice face touches terrain index');
    faces.push(...row.map(v=>v-first));
  }
  output.push({name,points,colors,faces,uv});
};
sceneRoot.traverse(mesh=>{
  const g=mesh.geometry, first=g?.userData.cliffTerraceStart;
  if(first!==undefined)
    append(g,first,g.userData.shoulderAnchorStart??g.userData.iceBandVertex??g.userData.hairpinWallVertex??g.userData.waterfallSlateVertex??g.userData.basinHorizonVertex??g.attributes.position.count,
      'Frostbite cliff terraces · tile '+output.length);
});
sceneRoot.traverse(mesh=>{
  const g=mesh.geometry, shelf=g?.userData.hairpinWallVertex, slate=g?.userData.waterfallSlateVertex, band=g?.userData.iceBandVertex;
  if(shelf!==undefined)
    append(g,shelf,g.attributes.position.count,'5100 m left approach · stepped ice wall');
  if(slate!==undefined)
    append(g,slate,g.attributes.position.count,'3474–3930 m right waterfall bank · layered slate');
  if(band!==undefined)
    append(g,band,g.attributes.position.count,'Hairpin ice band · '+mesh.parent.name);
});
console.log(JSON.stringify(output));
race.dispose();
"""
data = json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                      text=True,capture_output=True,check=True).stdout)
def assign_mask(mesh, values, verify=False):
    channel = mesh.uv_layers.get('Runtime cliff shear')
    if channel is None and not verify:
        channel = mesh.uv_layers.new(name='Runtime cliff shear')
    assert channel is not None
    for loop in mesh.loops:
        i = loop.vertex_index * 2
        expected = Vector(values[i:i+2])
        if verify:
            assert (channel.data[loop.index].uv - expected).length < .00001
        else:
            channel.data[loop.index].uv = expected


def check_archive(rows, update):
    current = bpy.context.scene
    if '--layout' in sys.argv:
        source = 'frostbite-runtime-cliff-terraces.blend'
        objects = [obj for obj in current.objects if obj.get('source_file') == source]
    else:
        objects = list(current.objects)
    by_name = {obj.name.split('.')[0]: obj for obj in objects}
    assert len(by_name) == len(rows)
    for entry in rows:
        obj = by_name[entry['name']]
        points, faces = entry['points'], entry['faces']
        assert len(obj.data.vertices) == len(points) // 3
        assert len(obj.data.polygons) == len(faces) // 3
        colors = obj.data.color_attributes['AtlasColor'].data
        for i, color in enumerate(colors):
            assert (Vector(color.color[:3]) - Vector(entry['colors'][i*3:i*3+3])).length < .00001
        for i, vertex in enumerate(obj.data.vertices):
            x, y, z = points[i*3:i*3+3]
            assert (obj.matrix_world @ vertex.co - Vector((x, -z, y))).length < .002
        for i, poly in enumerate(obj.data.polygons):
            assert tuple(poly.vertices) == tuple(faces[i*3:i*3+3])
        assign_mask(obj.data, entry['uv'], verify=not update)
    if update:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath, compress=True)
    print(f'Checked {len(rows)} exact cliff tiles and their editable runtime UV mask.')


if '--layout' in sys.argv or '--verify' in sys.argv:
    check_archive(data, update='--verify' not in sys.argv)
    sys.exit(0)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
material=bpy.data.materials.new('Opaque blue ice and snow · same race colors')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.8
shader.inputs['Metallic'].default_value=.04
palette=material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])

total=0
for ridge in data:
    name=ridge['name']
    p,c,f=(ridge[key] for key in ('points','colors','faces'))
    points=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    triangles=list(zip(f[::3],f[1::3],f[2::3]))
    origin=points[0]
    points=[tuple(x-anchor for x,anchor in zip(point,origin)) for point in points]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],triangles)
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender changed the runtime geometry for {name}')
    mesh.update()
    assign_mask(mesh, ridge['uv'])
    color=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for vertex,rgb in zip(color.data,zip(c[::3],c[1::3],c[2::3])):
        vertex.color=(*rgb,1)
    assert len(mesh.vertices)==len(points)==len(color.data)
    assert len(mesh.polygons)==len(triangles)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location=origin
    obj.data.materials.append(material)
    total+=len(points)
scene['runtime_source']='src/courses/frostbite-cliff-terraces.ts, frostbite-hairpin-icewall.ts, frostbite-ice-band.ts and frostbite-waterfall-slate.ts'
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'frostbite-runtime-cliff-terraces.blend'),compress=True)
print(f'{len(scene.objects)} editable cliff terrace tiles with {total} runtime vertices and UV mask')

