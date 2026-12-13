"""Texture-free, per-face PBR station kit authoring (metres, Blender Z up)."""
from math import cos, sin, tau
from pathlib import Path
import sys
import bpy
from mathutils import Vector


def rgba(code):
    def linear(x):
        return x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4
    return (*[linear(int(code[i:i+2], 16)/255) for i in (0, 2, 4)], 1.0)


class Station:
    def __init__(self, index, description):
        self.index, self.description = index, description
        self.verts, self.faces, self.colors = [], [], []

    def part(self, points, faces, tones):
        start = len(self.verts)
        self.verts.extend(points)
        self.faces.extend(tuple(start + p for p in face) for face in faces)
        self.colors.extend([tones] * len(faces) if isinstance(tones, str) else tones)

    def box(self, x, y, z, w, d, h, tone, turn=0):
        c, s = cos(turn), sin(turn)
        points = [(x+c*u-s*v, y+s*u+c*v, z+t) for u,v,t in
                  [(-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0),
                   (-w/2,-d/2,h),(w/2,-d/2,h),(w/2,d/2,h),(-w/2,d/2,h)]]
        self.part(points,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],tone)

    def beam(self, start, end, width, depth, tone):
        s, e = Vector(start), Vector(end)
        a = (e-s).normalized()
        x = a.cross(Vector((0, 1, 0)))
        if x.length < .001:
            x = a.cross(Vector((1, 0, 0)))
        x.normalize()
        y = x.cross(a)
        points = []
        for p in (s,e):
            points.extend(tuple(p + x*u*width/2 + y*v*depth/2) for u,v in
                          ((-1,-1),(1,-1),(1,1),(-1,1)))
        self.part(points,[(0,1,2,3),(7,6,5,4),(4,5,1,0),(5,6,2,1),(6,7,3,2),(7,4,0,3)],tone)

    def prism(self, x, y, z, rx, ry, h, n, tones, lean=(0,0), taper=.8, theta=0):
        ring = [(cos(theta+i*tau/n),sin(theta+i*tau/n)) for i in range(n)]
        p = [(x+a*rx,y+b*ry,z) for a,b in ring]
        p += [(x+lean[0]+a*rx*taper,y+lean[1]+b*ry*taper,z+h*(.92+.08*cos(2*theta+i*2.3)))
              for i,(a,b) in enumerate(ring)]
        faces = [tuple(reversed(range(n))),tuple(range(n,2*n))]
        for i in range(n):
            j=(i+1)%n
            faces += [(i,j,j+n),(i,j+n,i+n)]
        colors = [tones[0], tones[-1]]+[tones[(j//2)%len(tones)] for j in range(2*n)]
        self.part(p,faces,colors)

    def pipe(self, start, end, r, n, tone):
        s, e = Vector(start), Vector(end)
        a = (e-s).normalized()
        x = a.cross(Vector((0, 0, 1)))
        if x.length < .001:
            x = a.cross(Vector((0, 1, 0)))
        x.normalize()
        y = a.cross(x)
        points = [tuple(p + r*(cos(j*tau/n)*x + sin(j*tau/n)*y))
                  for p in (s,e) for j in range(n)]
        faces = [tuple(reversed(range(n))),tuple(range(n,2*n))]
        faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        self.part(points,faces,tone)

    def bake(self, material):
        low = [min(v[i] for v in self.verts) for i in range(3)]
        high = [max(v[i] for v in self.verts) for i in range(3)]
        mesh = bpy.data.meshes.new(self.description)
        vertices = [(x-(low[0]+high[0])/2,y-(low[1]+high[1])/2,z-low[2])
                    for x,y,z in self.verts]
        mesh.from_pydata(vertices, [], self.faces)
        mesh.validate()
        mesh.update()
        assert len(mesh.polygons) == len(self.colors)
        colors = mesh.color_attributes.new(name="Albedo", type='BYTE_COLOR', domain='CORNER')
        for f, tone in zip(mesh.polygons,self.colors):
            value = rgba(tone)
            for i in f.loop_indices:
                colors.data[i].color = value
        mesh.materials.append(material)
        obj = bpy.data.objects.new("station_"+str(self.index),mesh)
        obj["detail"] = self.description
        bpy.context.collection.objects.link(obj)
        return obj


def save_kit(script, stations, roughness, metalness):
    src = Path(script).resolve().parent
    public = src.parent.parent / "public" / "models" / src.name
    public.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat = bpy.data.materials.new("Atlas painted surface")
    mat.use_nodes = True
    mat.use_backface_culling = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metalness
    colors = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    colors.layer_name = "Albedo"
    mat.node_tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
    objects = [station.bake(mat) for station in stations]
    bpy.ops.export_scene.gltf(filepath=str(public/(src.name+".glb")), export_format='GLB',
                              export_apply=False, export_yup=True, export_cameras=False,
                              export_lights=False, export_extras=False, export_texcoords=False)
    for i,obj in enumerate(objects):
        obj.location.x = (i%2)*27
        obj.location.y = (i//2)*22
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(src/(src.name+".blend")),compress=True)
    if '--' in sys.argv:
        preview_dir = Path(sys.argv[sys.argv.index('--')+1])
        preview_dir.mkdir(parents=True,exist_ok=True)
        preview(objects,preview_dir)


def preview(objects, target):
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=10
    scene.cycles.use_denoising=False
    scene.render.resolution_x=530
    scene.render.resolution_y=360
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new("Review ambient")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.11,.15,.20,1)
    scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.6
    scene.view_settings.view_transform='AgX'
    lib=bpy.data.lights
    for name,position,power,color,size in [
        ("Softbox",(7,-7,14),2600,(1,.83,.69),9),
        ("Cold rim",(-5,9,11),4300,(.52,.73,1),8),
        ("Fill",(-9,-6,8),1300,(.61,.82,1),10)
    ]:
        d=lib.new(name,'AREA')
        d.energy=power
        d.color=color
        d.size=size
        ob=bpy.data.objects.new(name,d)
        bpy.context.collection.objects.link(ob)
        ob.location=position
        ob.rotation_euler=(Vector((0,0,2))-ob.location).to_track_quat('-Z','Y').to_euler()
    d=bpy.data.cameras.new('Review')
    d.type='ORTHO'
    cam=bpy.data.objects.new('Review',d)
    bpy.context.collection.objects.link(cam)
    scene.camera=cam
    for i,obj in enumerate(objects):
        for o in objects:o.hide_render = (o != obj)
        obj.location=(0,0,0)
        points=[v.co for v in obj.data.vertices]
        h=max(v.z for v in points)
        width=max(v.x for v in points)-min(v.x for v in points)
        cam.location=(width*.9,-max(14,width*1.4),h*.9+4)
        cam.rotation_euler=(Vector((0,0,h*.48))-cam.location).to_track_quat('-Z','Y').to_euler()
        d.ortho_scale=max(width*1.28,h*1.7)
        scene.render.filepath=str(target/f"station_{i}.png")
        bpy.ops.render.render(write_still=True)
