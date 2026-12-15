"""Rebuild the native Neon route edit scene from checked gameplay placement and model sources."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix,Vector

C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
CI=C.inverted()
def xyz(v):
    return (v[0],-v[2],v[1])
def matrix(flat):
    return C @ Matrix(tuple(tuple(flat[r+c*4] for c in range(4)) for r in range(4))) @ CI
def sha(path):
    b=path.read_bytes()
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def collection(name,parent=None):
    c=bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c
def make_object(name,data,c):
    o=bpy.data.objects.new(name,data)
    c.objects.link(o)
    return o
def edit_material(name,base,roughness=0.6,metalness=0.0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*base,1)
    m.use_nodes=True
    bsdf=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value=(*base,1)
    bsdf.inputs['Roughness'].default_value=roughness
    bsdf.inputs['Metallic'].default_value=metalness
    return m
def put_mesh(name,positions,polys,c,mat=None,uv=None):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(positions,[],polys)
    mesh.update()
    if mat:
        mesh.materials.append(mat)
    if uv:
        attr=mesh.uv_layers.new(name='Runtime metre UV (continuous)')
        for loop in mesh.loops:
            attr.data[loop.index].uv=uv[loop.vertex_index]
    o=make_object(name,mesh,c)
    o['export_role']='Native editable scene only; never loaded as race collisions'
    return o
def point_label(name,v,c):
    o=make_object(name,None,c)
    o.empty_display_type='SPHERE'
    o.empty_display_size=4
    o.location=xyz(v)
    o['export_role']='Locator only'
    return o
def line(name,points,c):
    curve=bpy.data.curves.new(name,'CURVE')
    curve.dimensions='3D'
    curve.resolution_u=1
    spline=curve.splines.new('POLY')
    spline.points.add(len(points)-1)
    for p,v in zip(spline.points,points,strict=True):
        p.co=(*xyz(v),1)
    return make_object(name,curve,c)
def import_kits(doc,master_root):
    expected={p['node'] for p in doc['placements']}
    assets={}
    native_meshes={}
    packed=[]
    for kit, metadata in doc['assets'].items():
        master=master_root/('neon-'+kit+'.blend') if master_root else Path(metadata['nativePath'])
        assert sha(master)==metadata['blend'],master
        with bpy.data.libraries.load(str(master),link=False) as (before,after):
            native_meshes[kit]=sorted(x for x in before.objects if x.endswith('_lod0'))
        candidates={p['node'] for p in doc['placements'] if p['kit']==kit}
        assert candidates==set(native_meshes[kit]),(kit,candidates.symmetric_difference(native_meshes[kit]))
        source=Path(doc['kits'][kit])
        assert sha(source)==metadata['blenderImportSha'],source
        previous=set(bpy.data.objects)
        op=bpy.ops.import_scene.gltf(filepath=str(source))
        assert 'FINISHED' in op,source
        imported=set(bpy.data.objects)-previous
        for o in imported:
            if o.type!='MESH' or o.name not in expected:
                continue
            assert o.data.vertices and o.name not in assets,o.name
            source_bounds=doc['meshBounds'][o.name]
            expected_min=(source_bounds['min'][0],-source_bounds['max'][2],source_bounds['min'][1])
            expected_max=(source_bounds['max'][0],-source_bounds['min'][2],source_bounds['max'][1])
            actual_min=tuple(min(v.co[i] for v in o.data.vertices) for i in range(3))
            actual_max=tuple(max(v.co[i] for v in o.data.vertices) for i in range(3))
            assert max(abs(a-b) for a,b in zip(actual_min+actual_max,expected_min+expected_max,strict=True))<.0002,(o.name,actual_min,actual_max,source_bounds)
            o.data.calc_loop_triangles()
            assert len(o.data.loop_triangles)==source_bounds['valid'],(o.name,len(o.data.loop_triangles),source_bounds)
            assets[o.name]=o.data
            o.data['native_authoring_library']=metadata['nativePath']
            o.data['native_master_relative_to_layout']='//../neon-'+kit+'/neon-'+kit+'.blend'
            o.data['source_relationship']='Shipping GLB runtime comparison copy, not a live Blender library link'
            o.data['live_export_asset']=metadata['runtimePath']
            o.data['runtime_node']=o.name
        for o in imported:
            bpy.data.objects.remove(o,do_unlink=True)
    assert set(assets)==expected,expected-set(assets)
    for image in bpy.data.images:
        if image.type!='IMAGE':
            continue
        assert image.size[0]>0 and image.size[1]>0,image.name
        if not image.packed_file:
            image.pack()
        packed.append(image.name)
    return assets,native_meshes,sorted(packed)

def build(doc,output,master_root):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.name='Neon Downtown | runtime source alignment'
    scene.unit_settings.system='METRIC'
    scene['source_revision']=doc['revision']
    scene['runtime_relation']='Derived source-only. Not an exported level or collision source.'
    scene['finite_race']='Single 10 km run; +180 m presentation runout wraps into the actual opening road.'
    scene['city_limits']='High LOD0 authoring view. No runtime shading, physics, dynamic VFX, traffic or gameplay state.'
    scene['source_flavor']=doc['mode']
    scene['source_textures']='Decoded packed shipping previews' if doc['mode']=='packed-preview' else 'Not bundled. Scalar material slots only; run the decoder without --compact for preview maps.'
    assets,masters,packed=import_kits(doc,master_root)
    assert len(packed)==(11 if doc['mode']=='packed-preview' else 0)
    layout=collection('01 | Exact mainline and runout surface')
    rows=doc['road']['rows']
    sections=[]
    # Keep the renderer's true strip rows; split only between original adjacent cells for edit handles.
    names=[name for _,name in doc['sectors']]
    start=0
    thresholds=[station for station,_ in doc['sectors']][1:]+[doc['finish'],rows[-1]['station']]
    pavement=edit_material('Neon asphalt | plain authoring surface, no rain shaders',(.045,.071,.094),.3,.5)
    for n,end in enumerate(thresholds):
        stop=next(i for i in range(start+1,len(rows)) if rows[i]['station']>=end)
        subset=rows[start:stop+1]
        sec=names[n] if n<len(names) else 'runout (continued authored asphalt)'
        name=f'{n+1:02} Asphalt | {sec}'
        positions=[xyz(row['xyz'][i:i+3]) for row in subset for i in [0,3]]
        uv=[(u,row['station']/doc['road']['uvMetres']) for row in subset for u in (0,1)]
        triangles=[t for i in range(0,len(positions)-2,2) for t in [(i,i+1,i+2),(i+1,i+3,i+2)]]
        obj=put_mesh(name,positions,triangles,layout,pavement,uv)
        obj['first_render_row_m']=subset[0]['station']
        obj['last_render_row_m']=subset[-1]['station']
        obj['surface']='Existing runtime exact rows; collection boundary label is not a new terrain seam'
        for polygon in obj.data.polygons:
            polygon.use_smooth=True
        obj.data.normals_split_custom_set_from_vertices([xyz(r['normal']) for r in subset for _ in (0,1)])
        sections.append((obj.name,len(triangles)))
        start=stop
    assert sum(count for _,count in sections)==(len(rows)-1)*2
    ground=doc['ground'];g=ground['xyz'];idx=ground['triangles'];u=ground['uv']
    land=put_mesh('Neon land | original city strips and yard quay',
        [xyz(g[i:i+3]) for i in range(0,len(g),3)],
        [tuple(idx[i:i+3]) for i in range(0,len(idx),3)],layout,
        edit_material('Quay pavement | plain authoring surface, no textures',(.10,.12,.13),.6),
        [tuple(u[i:i+2]) for i in range(0,len(u),2)])
    land['triangles_from_runtime']=len(idx)//3
    guides=collection('02 | Actual flight paths and renderer guides (not collisions)')
    # Existing runtime instances use Three's unit cube. Native display wireframe avoids implying a solid road.
    cube=[(x,y,z) for z in (-.5,.5) for y in (-.5,.5) for x in (-.5,.5)]
    faces=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
    b=put_mesh('Renderer guide source cube',[xyz(x) for x in cube],faces,guides)
    bound_box=b.data
    bpy.data.objects.remove(b,do_unlink=True)
    flight={s['from']:collection(f"Actual shortcut {s['from']}–{s['to']} m",guides) for s in doc['physical']['flight']}
    for row in doc['guides']:
        o=make_object(f"Runtime guide · {row['station']:07.2f} m",bound_box,flight[row['section']])
        o.matrix_world=matrix(row['matrix'])
        o.display_type='WIRE';o.hide_render=True
        o['physics_deck']=False
        o['source_runtime_visibility']='High translucent guide only; Medium touch may sparsify it'
    for s in doc['physical']['flight']:
        o=line(f"Actual stepped takeoff / shortcut / landing {s['from']}–{s['to']} m",[v['xyz'] for v in s['trace']],flight[s['from']])
        o['coverage_m']=s['metres'];o['landing_m']=s['landingAt'];o['flight_frames']=s['samples']
        o['geometry_created_by_gameplay']=False
    anchors=collection('03 | Runtime sector, finish and offset locators')
    index={station:label for station,label in doc['sectors']}
    index[doc['finish']]='FINISH • Actual timing gantry'
    # Exact social/visual locator anchors are supplied alongside native geometry; no fake chassis.
    for a in doc['anchors']:
        point_label(f"{index[a['station']]} • {a['station']} m",a['xyz'],anchors)
    for a in doc['physical']['runout']:
        o=point_label(f"+{a['after']} m • verified finished car",a['xyz'],anchors)
        o['phase']='finished';o['odometer_m']=doc['finish'];o['production_road_probe_m']=a['deckDistance']
    city=collection('04 | Shipping GLB comparison (one shared mesh per piece)')
    sectors={k:collection(k,city) for _,k in doc['sectors']}
    evidence={}
    for n,p in enumerate(doc['placements']):
        o=make_object(f"{p['piece']} {p['station']:08.2f} {n:04}",assets[p['node']],sectors[p['sector']])
        o.matrix_world=matrix(p['matrix'])
        o['station_m']=p['station'];o['lateral_m']=p['offset'];o['render_lod']='LOD0';o['kit_piece']=p['node'];o['runtime_art_sector']=p['artSector']
        evidence[o.name]=(p['matrix'],p['node'])
    info=collection('00 | Source provenance')
    for kit,data in doc['assets'].items():
        o=make_object(f"Separate {kit} native master (provenance locator)",None,info)
        o['native_master_relative_to_layout']='//../neon-'+kit+'/neon-'+kit+'.blend'
        o['link_kind']='Portable metadata pointer only; not a live Blender dependency'
        for k,v in data.items():
            if isinstance(v,str):o[k]=v
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type!='VIEW_3D':continue
            s=area.spaces.active
            s.clip_end=14000
            s.region_3d.view_distance=5800
            s.region_3d.view_location=Vector((1200,1300,0))
            s.region_3d.view_rotation=(1,0,0,0)
            s.region_3d.view_perspective='ORTHO'
    bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(output))
    observed=Counter()
    for name,(raw,piece) in evidence.items():
        o=bpy.data.objects[name];target=matrix(raw)
        assert o.data['runtime_node']==piece,(name,piece)
        assert max(abs(o.matrix_world[r][c]-target[r][c]) for r in range(4) for c in range(4))<.002,name
        observed[o.users_collection[0].name]+=1
    assert observed==Counter(doc['checks']['bySector']),(observed,doc['checks']['bySector'])
    assert len({bpy.data.objects[k].data for k in evidence})==len(assets)
    assert bpy.data.scenes['Neon Downtown | runtime source alignment']['source_revision']==doc['revision']
    assert all(bpy.data.images[n].packed_file for n in packed),packed
    return {'mode':doc['mode'],'native_masters':{k:len(v) for k,v in masters.items()},'sections':sections,'kitInstances':len(evidence),
            'sharedLOD0Meshes':len(assets),'checkedGLBLocalBoundsAndTriangles':len(assets),'blenderSkippedDuplicateFaces':sum(x['duplicate'] for x in doc['meshBounds'].values()),'blenderSkippedDegenerateFaces':sum(x['degenerate'] for x in doc['meshBounds'].values()),'packedMaps':packed,'groundTriangles':doc['checks']['groundTriangles'],
            'renderGuideBlocks':doc['checks']['guideBlocks'],'runoutOffsets':[x['after'] for x in doc['physical']['runout']],
            'runtimeMatrixComparisons':doc['checks']['comparedMatrices'],'sha256':hashlib.sha256(output.read_bytes()).hexdigest()}

p=argparse.ArgumentParser()
p.add_argument('layout',type=Path);p.add_argument('output',type=Path);p.add_argument('master_directory',type=Path,nargs='?')
a=p.parse_args(sys.argv[sys.argv.index('--')+1:])
doc=json.loads(a.layout.read_text())
print('NEON_NATIVE_ROUNDTRIP',json.dumps(build(doc,a.output.resolve(),a.master_directory.resolve() if a.master_directory else None),sort_keys=True))
