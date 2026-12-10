"""Fit the visible front lamps in the editable photo review (reference photo 05)."""

import bmesh

from roadster_geom import _resample, part, to_blender
from roadster_photo_lighting import NOSE_X, ribbon

# Longitudinal lens taper seen from the front, in (x, lower z, upper z) Blender view coordinates.
CORNER = (
    (.824, .715, .718), (.846, .703, .733), (.892, .701, .746),
    (.943, .709, .756), (.996, .722, .763), (1.023, .740, .762), (1.036, .751, .754),
)


def _fit_corner(body, side, inset, band, stand_off):
    """Sweep a narrow lens surface over the fender without flattening its curve."""
    vertices, faces = [], []
    columns = 5
    for x, lower, upper in _resample(CORNER, 5, False):
        x = side * (.930 + (x - .930) * (1 - inset))
        for j in range(columns):
            t = band[0] + (band[1] - band[0]) * j / (columns - 1)
            z = lower + (upper - lower) * t
            hit, position, _, _ = body.ray_cast((x, 3, z), (0, -1, 0))
            assert hit and position.y > 1.85, ("lamp footprint missed the nose", x, z)
            vertices.append((x, z, -position.y - stand_off))
    for a in range(len(vertices) - columns):
        if (a + 1) % columns:
            face = (a, a + 1, a + 1 + columns, a + columns)
            faces.append(face if side > 0 else face[::-1])
    return vertices, faces


def refine_review_nose(collection):
    """Replace the double black lip with a slim DRL and two editable corner lenses."""
    if collection.objects.get("review_headlamp_left") is not None:
        return
    body = collection.objects["body"]
    drl = collection.objects["headlamp"]
    trim = collection.objects["lamp_pockets"]
    trim_faces = bmesh.new()
    trim_faces.from_mesh(trim.data)
    # The intake and rear trim share this mesh. Keep the rear component's original geometry.
    rails = [v for v in trim_faces.verts if v.co.y > 2.45 and v.co.z > .60]
    bmesh.ops.delete(trim_faces, geom=rails, context="VERTS")
    for vertex in trim_faces.verts:
        if vertex.co.y > 2.45:
            half_width = .841 if vertex.co.z < .40 else .819
            vertex.co.x *= half_width / .70
            vertex.co.y -= .005
    trim_faces.to_mesh(trim.data)
    trim_faces.free()

    xs = [x * .790 / NOSE_X[-1] for x in NOSE_X]
    center = lambda edge: .597 + .003 * edge**2
    vertices, _ = ribbon(xs, center, lambda edge: -2.490 + .003 * edge**2,
                         .005, -.005, nose=True)
    for vertex, position in zip(drl.data.vertices, vertices, strict=True):
        vertex.co = to_blender(position)
    drl.data.update()

    fascia, faces = ribbon(xs, center, lambda edge: -2.487 + .002 * edge**2,
                           -.004, -.117, nose=True)
    for i in range(1, len(fascia), 2):
        x, y, z = fascia[i]
        fascia[i] = (x * .826 / .790, y, z)
    carbon = collection.objects["splitter"].data.materials[0]
    part("review_nose_fascia", collection, fascia, faces, carbon)

    lens_material = drl.data.materials[0].copy()
    lens_material.name = "roadster_review_headlamp_lens"
    shader = lens_material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (.23, .34, .39, 1)
    shader.inputs["Roughness"].default_value = .24
    shader.inputs["Emission Strength"].default_value = .08
    for side, label in ((-1, "left"), (1, "right")):
        stem = f"review_headlamp_{label}"
        part(stem + "_pocket", collection,
             *_fit_corner(body, side, 0, (0, 1), .005), trim.data.materials[0])
        part(stem, collection,
             *_fit_corner(body, side, .065, (.12, .88), .009), lens_material)
        part(stem + "_blade", collection,
             *_fit_corner(body, side, .13, (.53, .73), .013), drl.data.materials[0])
