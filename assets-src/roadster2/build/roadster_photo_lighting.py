"""Observed 2026 Roadster light ribbons, in Three.js car coordinates.

The corner lenses shown active in Tesla's night vehicle are not part of the
parked emitter mesh. Supply these two meshes as replacements for the existing
headlamp / tail_light nodes; no hinges, ray projectors, or lamp actuator is
inferred from the photo.
"""
from roadster_geom import merge, part

NOSE_X = [-.875, -.66, -.44, -.22, 0, .22, .44, .66, .875]
TAIL_X = [-.96, -.80, -.60, -.40, -.20, 0, .20, .40, .60, .80, .96]


def ribbon(xs, y, z, upper, lower, nose=False):
    front = []
    for x in xs:
        edge = abs(x) / xs[-1]
        front.extend([(x, y(edge) + upper, z(edge)), (x, y(edge) + lower, z(edge))])
    faces = [(i, i + 1, i + 3, i + 2) for i in range(0, len(front) - 2, 2)]
    if nose:
        faces = [f[::-1] for f in faces]
    return front, faces


def nose_drl():
    """Single compact rectangle across the low wedge nose, concealed corners."""
    return ribbon(NOSE_X, lambda edge: .619 + .004 * edge**2,
                  lambda edge: -2.515 + .037 * edge**2, .005, -.005, nose=True)


def nose_slit_lips():
    """Optional trim geometry to replace the broad black front-lamp pockets."""
    def rail(upper, lower):
        return ribbon(NOSE_X, lambda edge: .619 + .004 * edge**2,
                      lambda edge: -2.518 + .037 * edge**2, upper, lower, nose=True)
    return merge(rail(.015, .005), rail(-.005, -.017))


def rear_light_bar():
    """One level, slightly swept red lens above the white tail shelf."""
    return ribbon(TAIL_X, lambda _edge: .972, lambda edge: 2.401 - .022 * edge**2,
                  .005, -.005)


def tune_photo_lamp_materials(materials):
    front = materials["roadster_lamp"].node_tree.nodes.get("Principled BSDF")
    front.inputs["Base Color"].default_value = (.72, .82, .84, 1)
    front.inputs["Emission Color"].default_value = (.74, .84, .86, 1)
    front.inputs["Emission Strength"].default_value = .72
    rear = materials["roadster_light"].node_tree.nodes.get("Principled BSDF")
    rear.inputs["Base Color"].default_value = (.70, .010, .015, 1)
    rear.inputs["Emission Color"].default_value = (.94, .009, .014, 1)
    rear.inputs["Emission Strength"].default_value = 1.0


def add_photo_light_nodes(collection, materials):
    """Export only the two named light nodes for the existing High/Low GLBs."""
    tune_photo_lamp_materials(materials)
    return [
        part("headlamp", collection, *nose_drl(), materials["roadster_lamp"]),
        part("tail_light", collection, *rear_light_bar(), materials["roadster_light"]),
    ]
