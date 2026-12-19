"""Blender-built R2 corner lamps with separate painted lids and lit optical inserts."""
from math import cos, pi, sqrt

import bpy
from mathutils import Vector

from roadster_geom import to_blender
from roadster_materials import make_materials

# Shared shut line fitted to the open and closed 1536 x 1024 concept plates.
TRIANGLE = ((404, 286), (1204, 193), (763, 803))


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def build_corner_lamps(collection, body):
    """Inferred depths follow the editable fender. Both sides share one draw per finish."""
    mats = make_materials({
        "r2_seal": ((.009, .011, .015), .27, .49, {}),
        "r2_optics_lamp": ((1, 1, 1), .42, .21, {
            "coat": .52, "coat_rough": .14, "emit": (.42, .55, .73), "emit_strength": 1,
        }),
        "r2_cover_paint": ((.86, .87, .865), .10, .34, {"coat": .45, "coat_rough": .22}),
        "r2_led_lamp": ((.62, .78, 1), .1, .18, {"emit": (.77, .89, 1), "emit_strength": 1}),
    })
    vertices, faces, tones, normals = [], [], [], []

    def strip(a, b, c, d, steps, offset, shade, radius=0, shoulder=False):
        # Follow the shell along both edges so the brow cannot cut through the fender crest.
        for side in (-1, 1):
            for i in range(steps + 1):
                t = (1 - cos(pi * i / steps)) / 2 if radius else i / steps
                for edge, (u, v) in enumerate((mix(a, b, t), mix(c, d, t))):
                    if radius:
                        dx = max(0, radius - (b[0] - a[0]) * min(t, 1-t))
                        v += (1 - 2*edge) * (radius - sqrt(radius**2 - dx**2))
                    if shade is None:
                        v += (1 - abs(2*t-1)) * (744-v) * .06
                    x, y = side * (.791 + (u - 768) * .0002235), .630 + (798 - v) * .00022
                    hit, point, _, _ = body.ray_cast((abs(x), 3, y), (0, -1, 0))
                    assert hit and point.y > 1.6, (x, y)
                    # Keep the hood crease out of the continuous lens reflection.
                    across = .32 + .34 * (abs(x) - .791) / .09
                    up = .45 + 2 * (.715 - y)
                    # Bridge the fender ridge with a gently bowed brow. Fade the
                    # shoulder back into the original shell outside the shut line.
                    dy = y - .735
                    brow = 2.296 - 3.15 * dy - 12 * min(dy, 0)**2 - .8 * (abs(x) - .796)**2
                    weight = min(1, max(0, (u - 330) / 80))
                    depth = offset + weight * max(0, brow - point.y)
                    if shoulder and not edge:
                        depth = -.002
                    tone = shade
                    if shade is None:
                        # Alternate polished faces along a row, ridges tilted towards the sky.
                        ridge = 1 - abs(2*t - 1)
                        depth += .001 * (i % 2 - edge)
                        up += 1.25 * (1 - edge) + .34 * (i % 2)
                        tone = (.53 + .47 * ridge**2) * (.26 if edge else 1) * (1 if i % 2 else .54)
                    elif shade == 1:
                        up += .82 + .22 * edge if shoulder else .82
                    vertices.append(to_blender((x, y, -point.y - depth)))
                    normals.append(Vector((side * across, 1, up)).normalized())
                    tones.append(tone)
                if i:
                    n = len(vertices)
                    face = (n-4, n-2, n-1, n-3)
                    faces.append(face if side > 0 else face[::-1])

    def finish(name, material):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces, shade_flat=False)
        mesh.normals_split_custom_set_from_vertices(normals)
        mat = mats[material]
        if name == "r2_optics":
            colors = mesh.color_attributes.new(name="Tones", type="BYTE_COLOR", domain="POINT")
            for entry, value in zip(colors.data, tones, strict=True):
                entry.color = (value * .84, value * .92, value, 1)
            tree = mat.node_tree
            color = tree.nodes.new("ShaderNodeVertexColor")
            color.layer_name = colors.name
            shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
            tree.links.new(color.outputs[0], shader.inputs["Base Color"])
        mesh.materials.append(mat)
        collection.objects.link(bpy.data.objects.new(name, mesh))
        vertices.clear()
        faces.clear()
        tones.clear()
        normals.clear()

    def inner(p, k):
        return mix(p, (795, 426), k)

    def rim(start, end, depth, tone, shoulder=False):
        for a, b in zip(TRIANGLE, TRIANGLE[1:] + TRIANGLE[:1]):
            strip(inner(a, start), inner(b, start), inner(a, end), inner(b, end), 20, depth, tone, shoulder=shoulder)

    rim(-.025, 0, .008, 1, shoulder=True)
    finish("r2_surround", "r2_cover_paint")
    rim(0, .021, .008, .008)
    strip(TRIANGLE[0], (212, -16), (414, 286), (222, -16), 40, .009, .008)
    finish("r2_seam", "r2_seal")
    rim(.018, .06, .011, .008)
    rim(.06, .082, .011, .38)
    rim(.082, .125, .011, .022)

    def fill(inset, depth, shade):
        a, b, c = [inner(p, inset) for p in TRIANGLE]
        for j in range(12):
            start, end = j / 12, min((j + 1) / 12, .99999)
            strip(mix(a, c, start), mix(b, c, start), mix(a, c, end), mix(b, c, end),
                  max(2, 24 - 2*j), depth, shade)

    fill(.107, .009, .033)

    def edge(k):
        return mix((496, 364), (763, 744), k), mix((1037, 354), (763, 744), k)

    # Fewer prisms near the tip keep a uniform pitch and avoid moiré.
    for j in range(24):
        strip(*edge(j/24), *edge((j+.96)/24), max(4, 72 - 2 * (3*j//2)), .014, None)
    strip((483, 321), (1061, 303), (483, 356), (1061, 338), 44, .014, .12, radius=16)
    strip((504, 327), (1044, 311), (504, 352), (1044, 336), 44, .015, .46, radius=12)
    finish("r2_optics", "r2_optics_lamp")
    strip((515, 331), (1037, 317), (515, 347), (1037, 333), 48, .017, 1, radius=7)
    finish("r2_led", "r2_led_lamp")
    rim(.018, .048, .009, 1)
    fill(.045, .008, 1)
    finish("r2_cover", "r2_cover_paint")
