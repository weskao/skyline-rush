"""Build lightweight exact Sky Spiral authoring snapshot, then reopen and verify."""
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix,Vector

MAPPING=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
MASTER_REL="//../spiral-landmarks/spiral-landmarks.blend"
GS="Sky Spiral | independently linked kit"
GUIDES="Sky Spiral | editable flight and station guides"
ROADS="Sky Spiral | exact streamed pavement"
OUTLETS="Sky Spiral | native model outlets"
LOCATORS="Sky Spiral | exact route frame locators"
NORMALS="Runtime Road Frame | source float32"
UV="Runtime Asphalt | continuous station UV"
def h(data):
    return hashlib.sha256(data).hexdigest()
def xyz(p):
    return Vector((p[0],-p[2],p[1]))
def matrix(flat):
    return MAPPING @ Matrix(tuple(tuple(flat[r+c*4] for c in range(4)) for r in range(4))) @ MAPPING.inverted()
def basis(frame):
    m=Matrix(tuple(xyz(frame[k]) for k in ("right","forward","up"))).transposed().to_4x4()
    m.translation=xyz(frame["point"])
    assert abs(m.to_3x3().determinant()-1)<2e-5
    return m
def err(a,b):
    return max(abs(a[i][j]-b[i][j]) for i in range(4) for j in range(4))
def collection(name,parent=None):
    c=bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c
def register(c,name,data):
    o=bpy.data.objects.new(name,data)
    c.objects.link(o)
    return o

def soundless(object):
    object["runtime_collision"]=False
    object["baked_animated_content"]=False

def build_roads(doc):
    c=collection(ROADS)
    material=bpy.data.materials.new("Sky Spiral | daylight layout asphalt (untextured proxy)")
    rgb=(.07036,.09084,.12477,1) # #4b5563 decoded to linear, authoring preview only
    material.diffuse_color=rgb
    material.use_nodes=True
    shader=next(n for n in material.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value=rgb
    shader.inputs["Roughness"].default_value=doc["material"]["roughness"]
    shader.inputs["Metallic"].default_value=doc["material"]["metalness"]
    for deck in doc["decks"]:
        positions=[xyz(row["xyz"][i:i+3]) for row in deck["rows"] for i in (0,3)]
        colors=[xyz(row["n"]) for row in deck["rows"] for _ in (0,1)]
        indices=deck["triangles"]
        mesh=bpy.data.meshes.new(deck["name"]+" | exact runtime cells")
        mesh.from_pydata(positions,[],[tuple(indices[i:i+3]) for i in range(0,len(indices),3)])
        mesh.update()
        for face in mesh.polygons:
            face.use_smooth=True
        mesh.normals_split_custom_set_from_vertices(colors)
        attribute=mesh.attributes.new(NORMALS,"FLOAT_VECTOR","POINT")
        for p,n in zip(attribute.data,colors,strict=True):
            p.vector=n
        uv=mesh.uv_layers.new(name=UV)
        for loop in mesh.loops:
            v=loop.vertex_index
            uv.data[loop.index].uv=(v%2,deck["rows"][v//2]["s"]/doc["track"]["uvMetres"])
        mesh.materials.append(material)
        o=register(c,deck["name"],mesh)
        o["world_station_from_m"]=deck["from"]
        o["world_station_to_m"]=deck["to"]
        o["runtime_export_kind"]="renderer asphalt only; no physical collision export"

def build_guides(doc):
    c=collection(GUIDES)
    f=doc["track"]["flight"]
    for g in doc["guides"]:
        curve=bpy.data.curves.new(g["label"],"CURVE")
        curve.dimensions="3D"
        curve.bevel_depth=0
        curve.resolution_u=1
        spl=curve.splines.new("POLY")
        spl.points.add(len(g["points"])-1)
        for p,row in zip(spl.points,g["points"],strict=True):
            p.co=(*xyz(row["xyz"]),1)
        o=register(c,g["label"],curve)
        o.hide_render=True
        o.show_in_front=True
        o.color=(.21,.8,.77,1) if g["label"].startswith("Flight") else (.27,.50,.7,1)
        o["world_station_from_m"]=g["points"][0]["s"]
        o["world_station_to_m"]=g["points"][-1]["s"]
        if g["label"].startswith("Flight"):
            o["corridor_lateral_m"]=f["lane"]
            o["corridor_altitude_m"]=f["altitude"]
        soundless(o)
    c=collection(LOCATORS)
    for f in doc["track"]["axisWitness"]:
        o=register(c,"Frame | %.3f km"%(f["s"]/1000),None)
        o.empty_display_type="ARROWS"
        o.empty_display_size=8
        o.matrix_world=basis(f)
        o["odometer_m"]=f["s"]
        o["bank_radians"]=f["bank"]
        o.hide_render=True
        soundless(o)

def axis_bounds(obj):
    points=[obj.matrix_world@v.co for v in obj.data.vertices]
    return [[min(v[k] for v in points) for k in range(3)],[max(v[k] for v in points) for k in range(3)]]
def converted_bounds(b):
    u,v=xyz(b["min"]), xyz(b["max"])
    return [[min(u[k],v[k]) for k in range(3)],[max(u[k],v[k]) for k in range(3)]]
def extent_error(a,b):
    return max(abs(x-y) for p,q in zip(a,b,strict=True) for x,y in zip(p,q,strict=True))
def build_outlets(doc):
    links=doc["landmark"]
    sources=collection(GS)
    group=collection(OUTLETS)
    clouds=collection("Volumetric cloud model outlets | switchable viewport reference",group)
    far=collection("Tower far LOD outlet | alternate, not duplicate",group)
    shell=register(sources,"Canonical native landmark master | model index",None)
    shell.hide_render=True
    shell["canonical_relative_repository_path"]=links["masterSource"]
    shell["expected_library_sha256"]=links["masterSHA"]
    shell["runtime_glb_path"]=links["glb"]
    shell["runtime_glb_sha256"]=links["glbSHA"]
    with bpy.data.libraries.load(MASTER_REL,link=True,relative=True) as (existing,linked):
        assert set(links["nodes"])<=set(existing.objects)
        linked.objects=list(links["nodes"])
    native={o.name:o for o in linked.objects}
    bounds={}
    for node,obj in native.items():
        assert obj and obj.type=="MESH" and obj.library
        shell["source_"+node]=obj
        proper_basis=err(obj.matrix_world,Matrix.Identity(4))<1e-6
        master=axis_bounds(obj)
        game=converted_bounds(links["glbBounds"][node])
        deviation=extent_error(master,game)
        size=max(q-p for p,q in zip(*game,strict=True))
        suitable=proper_basis and deviation<=max(.04,.0035*size)
        bounds[node]=float(deviation),bool(suitable)
    for p in links["proxies"]:
        name="Outlet %03d | %s"%(p["id"],p["node"])
        node=p["node"]
        error,suitable=bounds[node]
        target=clouds if node.startswith("cloud_") else far if node=="tower_far" else group
        o=register(target,name,native[node].data if suitable else None)
        o.matrix_world=matrix(p["placement"])
        o["source_native_library_object"]=native[node]
        o["runtime_glb_node"]=node
        o["runtime_asset_matrix_column_major"]=p["runtimeAssetMatrix"]
        o["native_master_to_runtime_glb_max_bounds_delta_m"]=error
        o["native_linked_mesh_is_geometry_approximation_not_GLB"]=suitable
        # Neither authored route guides nor linked art props are engine colliders.
        soundless(o)
        if o.type=="EMPTY":
            o.empty_display_type="PLAIN_AXES"
            o.empty_display_size=8
        if node.startswith("cloud_") or node=="tower_far":
            o.hide_set(True)
            o.hide_render=True
    bpy.context.scene["landmark_rendered_outlets_native_equivalence"]=json.dumps(bounds,separators=(",",":"))
    print("Native AABB agreement vs decoded game GLB; bounds deltas in meters:",bounds)

def verify_native(doc,digest):
    scene=bpy.context.scene
    assert scene.unit_settings.system=="METRIC" and scene.unit_settings.scale_length==1.0
    assert scene["snapshot_sha256"]==digest
    assert scene["route_odometer_m"]==10000
    bpy.context.view_layer.update()
    tris=0
    vertex_error=norm_error=uv_error=0
    for deck in doc["decks"]:
        o=bpy.data.objects[deck["name"]]
        assert err(o.matrix_world,Matrix.Identity(4))<1e-8
        pos=[xyz(row["xyz"][i:i+3]) for row in deck["rows"] for i in (0,3)]
        assert len(o.data.vertices)==len(pos)
        for actual, p in zip(o.data.vertices,pos,strict=True):vertex_error=max(vertex_error,(actual.co-p).length)
        normals=o.data.attributes[NORMALS]
        assert o.data.has_custom_normals
        for i,n in enumerate(normals.data):
            norm_error=max(norm_error,(n.vector-xyz(deck["rows"][i//2]["n"])).length)
        indices=deck["triangles"]
        for i,p in enumerate(o.data.polygons):assert tuple(p.vertices)==tuple(indices[i*3:i*3+3])
        tris+=len(o.data.polygons)
        for loop in o.data.loops:
            v=loop.vertex_index
            expected=(v%2,deck["rows"][v//2]["s"]/doc["track"]["uvMetres"])
            actual=o.data.uv_layers[UV].data[loop.index].uv
            uv_error=max(uv_error,max(abs(x-y) for x,y in zip(actual,expected,strict=True)))
        assert o["world_station_from_m"]==deck["from"] and o["world_station_to_m"]==deck["to"]
        for gap in doc["track"]["gaps"]:
            assert deck["to"]<=gap["gapFrom"] or deck["from"]>=gap["gapTo"],'paved into gap'
    assert vertex_error==0 and norm_error==0 and uv_error<.0001
    curve_error=0
    for g in doc["guides"]:
        o=bpy.data.objects[g["label"]]
        assert o.type=="CURVE" and o.hide_render and o.data.bevel_depth==0 and o["runtime_collision"] is False
        for x,y in zip(o.data.splines[0].points,g["points"],strict=True):
            curve_error=max(curve_error,(x.co.xyz-xyz(y["xyz"])).length)
    assert curve_error<1e-6
    loc_error=0
    for f in doc["track"]["axisWitness"]:
        o=bpy.data.objects["Frame | %.3f km"%(f["s"]/1000)]
        loc_error=max(loc_error,err(o.matrix_world,basis(f)))
        assert abs(o["bank_radians"]-f["bank"])<1e-7
    assert loc_error<1e-6,loc_error
    shell=bpy.data.objects["Canonical native landmark master | model index"]
    actual_source_node_ids=[shell["source_"+node] for node in doc["landmark"]["nodes"]]
    libs={obj.library for obj in actual_source_node_ids}
    assert len(libs)==1
    lib=next(iter(libs))
    assert lib.filepath==MASTER_REL,(lib.filepath,MASTER_REL)
    master=Path(bpy.path.abspath(lib.filepath)).resolve()
    assert h(master.read_bytes())==doc["landmark"]["masterSHA"]
    proxy_error=0;linked_meshes=0
    for p in doc["landmark"]["proxies"]:
        o=bpy.data.objects["Outlet %03d | %s"%(p["id"],p["node"])]
        source=o["source_native_library_object"]
        assert source==shell["source_"+p["node"]] and source.library==lib
        proxy_error=max(proxy_error,err(o.matrix_world,matrix(p["placement"])))
        assert o["runtime_glb_node"]==p["node"]
        assert tuple(o["runtime_asset_matrix_column_major"])==tuple(p["runtimeAssetMatrix"])
        if o.type=="MESH":
            assert o.data==source.data and o.data.library==lib
            linked_meshes+=1
    assert proxy_error<1e-6,proxy_error
    print(f"REOPENED exact Sky Spiral: {tris} verified pavement triangles; vertex {vertex_error:g} m; normal {norm_error:g}; UV {uv_error:g}; guides {curve_error:g} m; locator matrix error {loc_error:g}; model outlets {len(doc['landmark']['proxies'])}, native linked geometry {linked_meshes}, matrix error {proxy_error:g}, exact external native master.")

if __name__=="__main__":
    args=sys.argv[sys.argv.index("--")+1:]
    assert len(args)==2 or args[2:]==["--verify-only"]
    source,target=map(lambda x:Path(x).resolve(),args[:2])
    raw=source.read_bytes();digest=h(raw);doc=json.loads(raw)
    assert doc["format"]=="skyline-rush-spiral-editable-route-v1"
    expected=target.parent.parent/"spiral-landmarks"/"spiral-landmarks.blend"
    assert h(expected.read_bytes())==doc["landmark"]["masterSHA"],"Stage exact unchanged master at canonical relative path"
    if len(args)==2:
        assert not target.exists(),"Do not overwrite an existing native authoring file"
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version=0
        scene=bpy.context.scene
        scene.unit_settings.system="METRIC";scene.unit_settings.scale_length=1
        scene["snapshot_sha256"]=digest
        scene["source_revision"]=doc["revision"]
        scene["route_odometer_m"]=doc["track"]["raceLength"]
        scene["runout_snapshot_end_m"]=doc["track"]["exportRunoutTo"]
        scene["layout_scope"]="exact pavement/flight guides/linked landmark outlets; no shaders or final art completion"
        target.parent.mkdir(parents=True,exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(target))
        build_roads(doc)
        build_guides(doc)
        build_outlets(doc)
        bpy.ops.wm.save_as_mainfile(filepath=str(target),relative_remap=False)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    verify_native(doc,digest)
