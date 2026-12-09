"""Small deterministic distance-oriented atlas prop mesh builder (metres, Blender Z-up)."""
from math import pi, sin, cos, sqrt
import bpy

class Kit:
    def __init__(self):
        self.vertices, self.faces, self.colors, self.glows = [], [], [], []

    def shell(self, pts, faces, color, glow=False):
        n = len(self.vertices)
        self.vertices.extend(pts)
        self.faces.extend(tuple(n + i for i in face) for face in faces)
        self.colors.extend([color] * len(faces))
        self.glows.extend([glow] * len(faces))

    def box(self, x,y,z,w,d,h,c,a=0,glow=False):
        pts = [
            (x+u*cos(a)-v*sin(a), y+u*sin(a)+v*cos(a), z+q)
            for q in (0,h) for u,v in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))
        ]
        self.shell(pts, [(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)], c, glow)

    def pipe(self, x,y,z,r,h,c,top=None,n=12,glow=False):
        pts = [(x+q*cos(2*pi*i/n),y+q*sin(2*pi*i/n),z+dz)
               for q,dz in [(r,0),(top if top is not None else r,h)] for i in range(n)]
        self.shell(pts, [tuple(range(n-1,-1,-1)),tuple(range(n,n*2))] +
                   [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)], c,glow)

    def beam(self, start, end, width, depth, c, glow=False):
        # Square section, width viewed in X/Z, depth across Y. Most rails/frames lie in X/Z.
        x,y,z=start
        X,Y,Z=end
        dx,dz=X-x,Z-z
        length=sqrt(dx*dx+dz*dz)
        if length < .0001:
            return
        px,pz=(-dz/length*width/2,dx/length*width/2)
        pts=[(u+s*px,v+t*depth/2,q+s*pz) for u,v,q in [start,end]
             for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        self.shell(pts,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],c,glow)

    def arch(self, cx,y,base,opening,height,reach,depth,c,segments=12):
        # Each radial voussoir is an independently coloured watertight solid.
        for i in range(segments):
            a,b=pi*(i+.022)/segments,pi*(i+.978)/segments
            pts=[(cx+(opening+u)*cos(q),y+t*depth/2,base+(height+u)*sin(q))
                 for t in (-1,1) for q,u in [(a,0),(a,reach),(b,reach),(b,0)]]
            self.shell(pts,[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],
                       shade(c,i))

    def masonry(self,y,z,w,h,base,c,brick=(1.2,.48), thickness=.62, relief=True):
        self.box(0,y,z,w,thickness,h,base)
        nx=max(1,round(w/brick[0]))
        nz=max(1,round(h/brick[1]))
        for i in range(nz):
            for j in range(nx+(i%2)):
                left=max(-w/2,(j-i%2*.5)*w/nx-w/2)
                right=min(w/2,(j+1-i%2*.5)*w/nx-w/2)
                if right-left < .1: continue
                px, py, pz = (left+right)/2, y-thickness*.52, z+h*i/nz+.023
                half, height = (right-left-.038)/2, h/nz-.046
                tint = shade(c,131*i+7*j)
                if relief:
                    self.box(px,py,pz,half*2,.12,height,tint)
                else:
                    # The backing wall is continuous; paint the small bricks on its
                    # opaque face instead of paying six surfaces per individual brick.
                    self.shell([(px-half,py,pz),(px+half,py,pz),
                                (px+half,py,pz+height),(px-half,py,pz+height)],[(0,1,2,3)],tint)

    def realize(self,node,label,materials):
        x1,x2=min(v[0] for v in self.vertices),max(v[0] for v in self.vertices)
        y1,y2=min(v[1] for v in self.vertices),max(v[1] for v in self.vertices)
        z1=min(v[2] for v in self.vertices)
        v=[(x-(x1+x2)/2,y-(y1+y2)/2,z-z1) for x,y,z in self.vertices]
        m=bpy.data.meshes.new(label)
        m.from_pydata(v,[],self.faces); m.update(); m.validate()
        for mat in materials: m.materials.append(mat)
        c=m.color_attributes.new(name="Color",type="BYTE_COLOR",domain="CORNER")
        for p,color,glow in zip(m.polygons,self.colors,self.glows):
            p.material_index=int(glow)
            for i in p.loop_indices: c.data[i].color_srgb=(*color,1.0)
        o=bpy.data.objects.new(node,m); bpy.context.collection.objects.link(o)
        o['atlas_panel']=label
        bpy.context.view_layer.objects.active=o
        o.select_set(True)
        # Correct outward normals before saving (including trapezoidal voussoirs).
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
        o.select_set(False)
        return o


def shade(c,i):
    f=1+(((i*73+17)%37)-18)*.008
    return tuple(max(0,min(1,x*f)) for x in c)


def material(name,glow,emission):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    n=m.node_tree.nodes
    t=n.new('ShaderNodeVertexColor');t.layer_name='Color'
    bs=n.get('Principled BSDF')
    m.node_tree.links.new(t.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.24 if glow else .76
    if glow:
        bs.inputs['Emission Color'].default_value=(*emission,1)
        bs.inputs['Emission Strength'].default_value=.72
    return m
