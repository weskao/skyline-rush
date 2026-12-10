"""Fit the visible front lamps in the editable photo review (reference photo 05)."""

import bmesh

from roadster_geom import part, to_blender
from roadster_photo_lighting import NOSE_X, ribbon

# The game's corner-lamp footprint, with the lens enlarged to match the bright opening in photo 05.
POCKET = ((.840, .750), (1.035, .760), (.950, .580))
LENS = ((.863, .728), (1.007, .734), (.947, .612))


def _fit_corner(body, points, side, stand_off):
    """Project the triangular footprint onto the existing fender's facets."""
    divisions = 18
    (x0, z0), (x1, z1), (x2, z2) = points
    vertices, faces, rows = [], [], []
    for i in range(divisions + 1):
        row = []
        for j in range(divisions + 1 - i):
            x = side * (x0 + (i * (x1 - x0) + j * (x2 - x0)) / divisions)
            z = z0 + (i * (z1 - z0) + j * (z2 - z0)) / divisions
            hit, position, _, _ = body.ray_cast((x, 3, z), (0, -1, 0))
            assert hit and position.y > 1.85, ("lamp footprint missed the nose", x, z)
            row.append(len(vertices))
            vertices.append((x, z, -position.y - stand_off))
        rows.append(row)
    for row, next_row in zip(rows, rows[1:]):
        for j in range(len(next_row)):
            faces.append((row[j], next_row[j], row[j + 1]))
            if j + 1 < len(next_row):
                faces.append((row[j + 1], next_row[j], next_row[j + 1]))
    return vertices, faces if side > 0 else [face[::-1] for face in faces]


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
    shader.inputs["Base Color"].default_value = (.64, .80, .88, 1)
    shader.inputs["Emission Strength"].default_value = 1.1
    for side, label in ((-1, "left"), (1, "right")):
        part(f"review_headlamp_{label}_pocket", collection,
             *_fit_corner(body, POCKET, side, .007), trim.data.materials[0])
        part(f"review_headlamp_{label}", collection,
             *_fit_corner(body, LENS, side, .012), lens_material)
