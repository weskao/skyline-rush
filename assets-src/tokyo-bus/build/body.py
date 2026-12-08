"""Body shell owner (SPEC.md "Owners"): hull, arch and aperture cuts, livery, window glass and frames, doors, bumpers.

PRE phase (unscaled x, HALF_W 1.3; build.py fits the width afterwards). Returns the `body` object (the collision hull
bounds.json measures). Frames, doors and bumpers are in body_trim.py; measurements and decisions are in
docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/tok-bus-01-fidelity/body/notes.md.
"""
import bmesh
import bpy

from bus_dims import ARCH_R, AXLE_Z, DOORS, HALF_L, HEAD, HUB_Y, SILL
from bus_geom import box, cut, cylinder, extrude, hull_n, merge, part, plan_corner, side_panel, wrap
import body_trim

# Livery band measured on ref/left.png (bus_dims BAND_LO/BAND_HI are 0.76/1.22): local until bus_dims carries them.
BAND_TOP, BAND_BOT, BAND_BOT_AFT = 1.235, 0.805, 0.92
# Hull stations (z, half width, sill, roof, roof-corner r, sill r) from each end face inward: plan corners r 0.10,
# front face flat to the header top (D's board) under a 0.12 roof round, rear roof round r 0.21, rear skirt rising.
FRONT = [(-5.000, 1.200, 0.34, 2.84, 0.10, 0.05), (-4.987, 1.249, 0.32, 2.894, 0.13, 0.06),
         (-4.950, 1.287, 0.30, 2.937, 0.16, 0.06), (-4.900, 1.300, 0.30, 2.958, 0.19, 0.06),
         (-4.830, 1.300, 0.30, 2.960, 0.20, 0.06)]
REAR = [(5.000, 1.200, 0.40, 2.75, 0.12, 0.05), (4.987, 1.249, 0.40, 2.80, 0.15, 0.06),
        (4.950, 1.287, 0.40, 2.87, 0.17, 0.06), (4.900, 1.300, 0.40, 2.925, 0.19, 0.06),
        (4.850, 1.300, 0.40, 2.950, 0.20, 0.06), (4.770, 1.300, 0.40, 2.960, 0.20, 0.06),
        (4.200, 1.300, 0.30, 2.960, 0.20, 0.06)]
# Top edge of the swoosh (z, y) traced on ref/left.png: the tip leaves the band bottom behind the front arch.
SWOOSH = [(-1.780, BAND_BOT), (-1.743, 0.851), (-1.697, 0.908), (-1.640, 0.962), (-1.583, 1.010), (-1.526, 1.052),
          (-1.469, 1.092), (-1.355, 1.146), (-1.241, 1.190), (-1.128, 1.217), (-1.000, BAND_TOP)]


def _shell(c, P, arches):
    front, rear = -HALF_L, HALF_L
    body = part("body", c, *hull_n(FRONT + REAR[::-1], 3), P)
    cut(body, c, arches, P)
    cut(body, c, [box(-1.17, 1.17, 0.44, 2.73, front + 0.05, rear - 0.05)], P)
    cut(body, c, [box(-1.4, 1.4, SILL, HEAD, front + 0.35, rear - 0.25)], P)
    cut(body, c, [box(-1.15, 1.15, 1.29, 2.53, front - 0.05, front + 0.12),
                  box(-1.05, 1.05, 2.12, 2.59, rear - 0.12, rear + 0.05)], P)
    cut(body, c, [box(-1.4, -1.12, 0.42, 2.46, z0, z1) for z0, z1 in DOORS], P)
    return body


def _livery(c, L, arches):
    """Green: the front mask (band round the nose, deeper centre panel, the tapered tip on each flank), the side band
    with its swoosh, broken by the middle door and stepped up behind it (left), unbroken to the rear (right), the rear
    band."""
    front = -HALF_L
    nose = plan_corner(FRONT[:4], 0, -4.86)
    mask = [(-1.18, 1.0), (-0.80, 0.93), (-0.78, BAND_BOT), (0.78, BAND_BOT), (0.80, 0.93), (1.18, 1.0)]
    tip = [(-4.86, 1.0), (-4.78, 1.035), (-4.70, 1.09), (-4.62, 1.155), (-4.56, 1.20), (-4.86, 1.20)]
    ends = [wrap(nose, 1.0, 1.20, 0.006),
            extrude([(x, y, front + 0.004) for x, y in mask + [(1.18, 1.01), (-1.18, 1.01)]], (0, 0, -0.010)),
            wrap(plan_corner(REAR[:4], 0, 4.86), BAND_BOT_AFT, BAND_TOP, 0.006)] + [side_panel(s, tip, 0.006) for s in (-1, 1)]
    z_mid, z_aft = DOORS[1][0] - 0.04, DOORS[1][1] + 0.02       # left: the band breaks at the middle door
    # Right: unbroken to the rear, dropping to the rear band's depth behind the grille to meet the rear wrap.
    flanks = [side_panel(-1, SWOOSH + [(z_mid, BAND_TOP), (z_mid, BAND_BOT)], 0.006),
              side_panel(-1, [(z_aft, BAND_BOT_AFT), (4.86, BAND_BOT_AFT), (4.86, BAND_TOP), (z_aft, BAND_TOP)], 0.006),
              side_panel(1, SWOOSH + [(4.86, BAND_TOP), (4.86, BAND_BOT_AFT), (4.70, BAND_BOT_AFT), (4.70, BAND_BOT)], 0.006)]
    band = part("livery", c, *merge(*flanks), L)
    # Only the flank panels meet the arches. The outlines come in both windings, and EXACT reads an inside-out piece
    # as a hole (dropped panel or filled arch); the end pieces join after the cut, since faces they share with the
    # flanks would come out of EXACT as open edges.
    bm = bmesh.new()
    bm.from_mesh(band.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(band.data)
    bm.free()
    cut(band, c, arches, L)
    end_ob = part("livery_ends", c, *merge(*ends), L)
    with bpy.context.temp_override(active_object=band, selected_editable_objects=[band, end_ob]):
        bpy.ops.object.join()


def _glass(cols, mats):
    """One glazing set: windscreen, rear window, each flank's window band, the two door leaves below it (left)."""
    front, rear = -HALF_L, HALF_L
    glass = [box(-1.16, 1.16, 1.36, 2.45, front - 0.014, front - 0.009), box(-1.11, 1.11, 1.92, 2.66, rear + 0.009, rear + 0.014)]
    for side in (-1, 1):
        glass.append(side_panel(side, [(-4.86, 1.36), (4.77, 1.36), (4.77, 2.80), (-4.86, 2.80)], 0.007))
    glass += [side_panel(-1, [(z0, 0.42), (z1, 0.42), (z1, 1.40), (z0, 1.40)], 0.007) for z0, z1 in DOORS]
    verts, faces = merge(*glass)
    part("glass", cols["NEAR"], verts, faces, mats["bus_glass"])                  # see-through on LOD0, the cabin behind it
    part("glass_far", cols["FAR"], verts, faces, mats["bus_glass_dark"])   # opaque on LOD1: no cabin is drawn


def pre(cols, mats):
    c = cols["SHELL"]
    arches = [cylinder((s * 0.85, HUB_Y, z), (s * 1.5, HUB_Y, z), ARCH_R, ARCH_R, 24) for z in AXLE_Z.values() for s in (-1, 1)]
    body = _shell(c, mats["bus_paint"], arches)
    _livery(c, mats["bus_livery"], arches)
    _glass(cols, mats)
    body_trim.build(cols, mats, FRONT, REAR)
    return body
