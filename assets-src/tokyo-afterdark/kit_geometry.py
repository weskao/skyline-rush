"""Build metre-scale kit meshes with corner colours and a small emissive palette."""

from math import cos, pi, sin

import bpy
from mathutils import Vector


def srgb(hex_color):
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in rgb)


PALETTE = {
    "Street structure": None,
    "Cyan signage": ("53befe", .68),
    "Amber fixtures": ("ffb664", 2.7),
    "Vermilion light": ("ff5128", 1.85),
    # The tower's floodlit steel: its light is baked per corner (tower.py `floodlight`); this is only the gain.
    "Tower wash": ("ffffff", 1.5),
}
BAKED = {"Street structure", "Tower wash"}  # materials whose corner colours are exported (COLOR_0)


def delivery_materials():
    result = []
    for name, emission in PALETTE.items():
        mat = bpy.data.materials.new(name)
        mat.use_backface_culling = True
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
        shader.inputs["Roughness"].default_value = .48
        shader.inputs["Metallic"].default_value = .14
        if emission:
            color, power = emission
            mat.diffuse_color = (*srgb(color), 1)
            shader.inputs["Base Color"].default_value = mat.diffuse_color
            shader.inputs["Emission Color"].default_value = mat.diffuse_color
            shader.inputs["Emission Strength"].default_value = power
        if name in BAKED:
            # The exporter writes real corner colours only for a material that reads them; otherwise COLOR_0 is white.
            attribute = nodes.new("ShaderNodeVertexColor")
            attribute.layer_name = "Surface"
            mat.node_tree.links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
        result.append(mat)
    return result


def _planes(vertices, faces):
    planes = []
    for face in faces:
        a, b, c = (Vector(vertices[i]) for i in face[:3])
        normal = (b - a).cross(c - a)
        if normal.length > 1e-9:
            normal.normalize()
            planes.append((normal, normal.dot(a)))
    return planes


class Piece:
    """cull=True drops faces nobody can see: ground faces at z 0 (pieces sink but never float) and faces lying
    inside another closed part of the same piece. Pixels are unchanged; the triangles go to visible relief."""

    def __init__(self, name, palette, *, cull=False):
        self.name = name
        self.palette = palette
        self.cull = cull
        self.vertices = []
        self.faces = []
        self.surfaces = []
        self.parts = []  # (first face, face count, half-spaces or None) per added part

    def add(self, vertices, faces, color, light=0, *, convex=False):
        base = len(self.vertices)
        self.parts.append((len(self.faces), len(faces), _planes(vertices, faces) if convex else None))
        self.vertices.extend(vertices)
        self.faces.extend(tuple(base + index for index in face) for face in faces)
        self.surfaces.extend([(light, (*srgb(color), 1))] * len(faces))

    def _hidden(self, first, count, face):
        points = [Vector(self.vertices[i]) for i in face]
        normal = (points[1] - points[0]).cross(points[2] - points[0])
        if normal.length < 1e-12:
            return False
        normal.normalize()
        if normal.z < -.99 and all(abs(p.z) < 1e-4 for p in points):
            return True
        for start, size, planes in self.parts:
            if planes is None or start == first:
                continue
            if all(n.dot(p) - d <= 1e-4 for n, d in planes for p in points):
                # On the other part's skin and facing out, the face still shows.
                if not any(n.dot(normal) > .99 and all(abs(n.dot(p) - d) <= 1e-4 for p in points) for n, d in planes):
                    return True
        return False

    def visible(self):
        """Indices of the faces to export."""
        if not self.cull:
            return range(len(self.faces))
        keep = []
        for first, count, _ in self.parts:
            keep.extend(i for i in range(first, first + count) if not self._hidden(first, count, self.faces[i]))
        return keep

    def box(self, center, size, color, light=0, rotation=None, caps=True):
        x, y, z = (value * .5 for value in size)
        offsets = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
                   (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
        vertices = [Vector(center) + (rotation @ Vector(point) if rotation else Vector(point)) for point in offsets]
        faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self.add(vertices, faces if caps else faces[2:], color, light, convex=caps)

    def beam(self, start, end, width, color, light=0, *, caps=True):
        """caps=False drops the two end faces of a member whose ends are buried in a joint."""
        start, end = Vector(start), Vector(end)
        axis = end - start
        self.box((start + end) * .5, (width, width, axis.length), color, light, axis.to_track_quat("Z", "Y"), caps)

    def strap(self, start, end, width, normal, color, light=0):
        """Flat two-sided member lying across `normal`: lattice bracing at a third of a beam's triangles."""
        start, end = Vector(start), Vector(end)
        side = (end - start).cross(Vector(normal)).normalized() * (width * .5)
        points = [start - side, start + side, end + side, end - side]
        # The back face gets its own corners: the glTF exporter drops a face that reuses another's in reverse.
        self.add(points + points, [(0, 1, 2, 3), (7, 6, 5, 4)], color, light)

    def tier(self, z, size, height, corner, color, *, top_size=None, light=0, at=(0, 0)):
        def outline(dimensions, level):
            x, y = (value / 2 for value in dimensions)
            c = min(corner, x * .8, y * .8)
            around = [(-x + c, -y), (x - c, -y), (x, -y + c), (x, y - c),
                      (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c)]
            return [(a + at[0], b + at[1], level) for a, b in around]

        vertices = outline(size, z) + outline(top_size or size, z + height)
        faces = [tuple(reversed(range(8))), tuple(range(8, 16))]
        faces.extend((i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8))
        self.add(vertices, faces, color, light, convex=True)

    def cylinder(self, x, y, z, radius, height, color, *, top=None, sides=8, light=0):
        def ring(r, level):
            return [(x + r * cos(2 * pi * i / sides), y + r * sin(2 * pi * i / sides), level) for i in range(sides)]

        vertices = ring(radius, z) + ring(top or radius, z + height)
        faces = [tuple(reversed(range(sides))), tuple(range(sides, sides * 2))]
        faces.extend((i, (i + 1) % sides, (i + 1) % sides + sides, i + sides) for i in range(sides))
        self.add(vertices, faces, color, light, convex=True)

    def extrude(self, profile, start, end, color, light=0, *, axis="y", caps=True):
        """Sweep a closed (a, b) section from `start` to `end` along kit `axis`: rails, kerbs, coping, sheeting, wheels.
        axis "y": (a, b) is (x, z); axis "x": (a, b) is (y, z). Faces are wound outward whatever the section's order."""
        if sum(a0 * b1 - a1 * b0 for (a0, b0), (a1, b1) in zip(profile, profile[1:] + profile[:1])) < 0:
            profile = profile[::-1]
        n = len(profile)
        point = (lambda a, b, t: (a, t, b)) if axis == "y" else (lambda a, b, t: (t, a, b))
        vertices = [point(a, b, start) for a, b in profile] + [point(a, b, end) for a, b in profile]
        sides = [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
        ends = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] if caps else []
        # The (x, z) and (y, z) frames have opposite handedness, so the x sweep needs the other winding.
        flip = (axis == "x") == (end > start)
        faces = [face[::-1] if flip else face for face in sides + ends]
        turns = [(b1 - b0) * (a2 - a1) - (a1 - a0) * (b2 - b1) for (a0, b0), (a1, b1), (a2, b2)
                 in zip(profile, profile[1:] + profile[:1], profile[2:] + profile[:2])]
        self.add([Vector(v) for v in vertices], faces, color, light, convex=caps and all(t <= 1e-9 for t in turns))

    def save(self, collection):
        data = bpy.data.meshes.new(self.name)
        keep = self.visible()
        faces, surfaces = [self.faces[i] for i in keep], [self.surfaces[i] for i in keep]
        used = sorted({v for face in faces for v in face})
        remap = {v: i for i, v in enumerate(used)}
        data.from_pydata([self.vertices[v] for v in used], [], [tuple(remap[v] for v in face) for face in faces])
        colors = data.color_attributes.new(name="Surface", type="BYTE_COLOR", domain="CORNER")
        data.color_attributes.active_color = colors
        palette_indices = sorted({index for index, _ in surfaces})
        for index in palette_indices:
            data.materials.append(self.palette[index])
        for polygon, (index, rgba) in zip(data.polygons, surfaces):
            polygon.material_index = palette_indices.index(index)
            for corner, i in enumerate(polygon.loop_indices):
                # One colour per face, or one per corner where a light is baked in.
                colors.data[i].color = rgba[corner] if isinstance(rgba[0], tuple) else rgba
        data.update()
        obj = bpy.data.objects.new(self.name, data)
        collection.objects.link(obj)
        return obj
