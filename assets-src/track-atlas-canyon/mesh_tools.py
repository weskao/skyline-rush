"""Small polygon compiler shared by the Canyon and Aurora scenery kits."""
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector


def rgb(hex_color):
    """Blender and glTF store vertex colors in linear space."""
    def channel(n):
        f = n / 255
        return f / 12.92 if f <= .04045 else ((f + .055) / 1.055) ** 2.4
    return tuple(channel(int(hex_color[i:i+2], 16)) for i in (0, 2, 4)) + (1.,)


class Kit:
    def __init__(self, seed):
        self.vertices, self.faces, self.colors = [], [], []
        self.rng = random.Random(seed)

    def solid(self, vertices, faces, colors):
        base = len(self.vertices)
        self.vertices.extend(vertices)
        self.faces.extend(tuple(base + i for i in face) for face in faces)
        self.colors.extend([colors] * len(faces) if isinstance(colors, str) else colors)

    def block(self, x, y, z, w, d, h, color):
        lx, rx, ly, ry, lz, rz = x-w/2, x+w/2, y-d/2, y+d/2, z, z+h
        self.solid(
            [(lx,ly,lz), (rx,ly,lz), (rx,ry,lz), (lx,ry,lz),
             (lx,ly,rz), (rx,ly,rz), (rx,ry,rz), (lx,ry,rz)],
            [(3,2,1,0), (4,5,6,7), (0,1,5,4), (1,2,6,5), (2,3,7,6), (3,0,4,7)], color)

    def rings(self, rings, palette):
        """Loft z-ascending rings with consistent outward face winding."""
        n = len(rings[0])
        verts = [v for ring in rings for v in ring]
        faces = [tuple(reversed(range(n)))]
        colors = [palette[0]]
        for r in range(len(rings)-1):
            for i in range(n):
                j, a, b = (i+1)%n, r*n, (r+1)*n
                faces.append((a+i,a+j,b+j,b+i))
                colors.append(self.rng.choice(palette))
        faces.append(tuple(range(len(verts)-n,len(verts))))
        colors.append(palette[-1])
        self.solid(verts, faces, colors)

    def rock(self, x, y, z, w, d, h, palette, sides=7, taper=.7):
        # Shared seeded rock recipe, with facet tones replacing texture draws.
        angle = self.rng.random() * math.tau
        radial = [self.rng.uniform(.8, 1.) for _ in range(sides)]
        step = math.tau/sides
        rings = []
        for level, scale in ((0.,.92),(.29,1.),(.78,.94),(1.,taper)):
            rings.append([
                (x + math.cos(angle+step*i)*w/2*radial[i]*scale + level*w*.08,
                 y + math.sin(angle+step*i)*d/2*radial[i]*scale,
                 z + h*level - (h*.08*self.rng.random() if level else 0.))
                for i in range(sides)])
        self.rings(rings, palette)

    def beam(self, start, end, width, depth, color):
        """Rectangular beam centered along a world-space line."""
        a, b = Vector(start), Vector(end)
        forward = (b-a).normalized()
        up = Vector((0,0,1)) if abs(forward.z)<.85 else Vector((0,1,0))
        u, v = up.cross(forward).normalized()*width/2, None
        v = forward.cross(u).normalized()*depth/2
        self.solid(
            [tuple(p+s*u+t*v) for p in (a,b) for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))],
            [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], color)

    def chevron(self, x,y,z, w,h, color):
        # Vertical X/Z sign! Blender -Y frontage becomes glTF +Z.
        shape = [(-.5,-.5),(-.13,-.5),(.5,0),(-.13,.5),(-.5,.5),(.08,0)]
        self.solid([(x+a*w,y,z+b*h) for a,b in shape], [(0,1,2,3,4,5)], color)

    def make(self, name, material):
        a = [min(v[i] for v in self.vertices) for i in range(3)]
        b = [max(v[i] for v in self.vertices) for i in range(3)]
        origin = ((a[0]+b[0])/2, (a[1]+b[1])/2, a[2])
        vertices = [tuple(v[i]-origin[i] for i in range(3)) for v in self.vertices]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(material)
        color = mesh.color_attributes.new(name="Tint", type="FLOAT_COLOR", domain="CORNER")
        for poly, hex_color in zip(mesh.polygons, self.colors, strict=True):
            lin = rgb(hex_color)
            for index in poly.loop_indices:
                color.data[index].color = lin
        assert not mesh.validate(), f"invalid generated mesh {name}"
        return obj


def export(kits, source_dir, roughness):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    mat = bpy.data.materials.new(source_dir.name + " opaque vertex tint")
    mat.use_nodes = True
    mat.use_backface_culling = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs['Roughness'].default_value = roughness
    color = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Tint"
    mat.node_tree.links.new(color.outputs["Color"], bsdf.inputs["Base Color"])
    for i, kit in enumerate(kits):
        obj = kit.make(f"station_{i}", mat)
        obj.select_set(True)
    path = source_dir.parents[1] / 'public' / 'models' / source_dir.name / f'{source_dir.name}.glb'
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True,
                             export_yup=True, export_cameras=False, export_lights=False)
    for i, obj in enumerate(sorted(bpy.context.selected_objects, key=lambda o:o.name)):
        obj.location.x = 22*i
    readme = bpy.data.texts.new("ASSET_GUIDE")
    readme.write("Four edit-ready stations displayed side by side. The reproducible GLB exporter writes the four station origins at zero for runtime placement. Blender units are metres.")
    bpy.ops.wm.save_as_mainfile(filepath=str(source_dir / f'{source_dir.name}.blend'), compress=True)
