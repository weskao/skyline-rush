"""Exterior details owner (SPEC.md "Owners"): mirrors, wipers, engine grilles, lids, roof A/C and hatches, wheels.

pre(): PRE phase (unscaled x). post(): POST phase, true metres (wheels, details_wheel.py, on the playable-car rig).
Lamps, markers and the boards are lamps.py's; the black areas they sit on are body_trim.py's.
"""
from bus_dims import AC_TOP, HALF_L, ROOF
from bus_geom import box, cut, cylinder, hull_n, merge, part, side_panel
import details_wheel
from roadster_parts import WHEELS, WHEEL_Y

AC_Y1 = AC_TOP + 0.006          # A/C lid top: the bus's highest point, bounds.json height 3.296
# A/C louvre blocks on the lid (top view): |x| span, (z0, z1, cell dividers) per block.
LOUVRE_X = (0.28, 0.65)
LOUVRES = [(-1.60, -0.40, (-1.36, -1.12, -0.88, -0.64)), (-0.34, 0.23, (-0.15, 0.04))]
# Rear engine-bay grilles per flank (z0, z1): upper block in the band, lower block below it (ref/left.png).
GRILLE = {-1: (4.25, 4.69), 1: (4.30, 4.67)}
GRILLE_BLOCKS = ((1.00, 1.215, 8), (0.55, 0.95, 12))
# Small hatches and lids (side, z0, z1, y0, y1) on the flanks.
LIDS = [(-1, -0.36, -0.28, 0.58, 0.66), (-1, 2.25, 2.33, 1.27, 1.35), (-1, 2.24, 2.31, 0.90, 0.97), (-1, 2.24, 2.31, 0.80, 0.87),
        (-1, -3.04, -2.96, 1.26, 1.34), (1, -3.04, -2.96, 1.26, 1.34), (1, -1.66, -1.58, 0.58, 0.66)]


def _rbox(cx, cy, z0, z1, hw, hh, r):
    """Rounded block (mirror head) centred at (cx, cy), running z0..z1."""
    verts, faces = hull_n([(z0, hw, cy - hh, cy + hh, r, r), (z1, hw, cy - hh, cy + hh, r, r)], 2)
    return [(x + cx, y, z) for x, y, z in verts], faces


def _mirrors(cols, mats):
    """Forward "rabbit-ear" mirrors: housing on the header, an arm forward past the nose bending out and down to the
    head; the kerb under-mirror on the door side. Lenses face back (+Z) into one polished mesh.
    Knobs: side (mirrored in x); side < 0 adds the under-mirror.
    Variant nodes: mirror_l, mirror_r (SHELL), mirror_lenses (SHELL, all lenses).
    Used by: pre()."""
    c, lenses = cols["SHELL"], []
    for side, name in ((-1, "mirror_l"), (1, "mirror_r")):
        s = side
        arm = [(s * 1.30, 2.57, -4.37), (s * 1.335, 2.57, -5.02), (s * 1.43, 2.56, -5.13), (s * 1.435, 2.40, -5.14)]
        parts = [box(s * 1.29, s * 1.345, 2.50, 2.64, -4.45, -4.30), _rbox(s * 1.435, 2.20, -5.20, -5.075, 0.115, 0.22, 0.05)]
        parts += [cylinder(a, b, 0.022, 0.022, 5) for a, b in zip(arm, arm[1:])]
        lenses.append(box(s * 1.335, s * 1.535, 2.01, 2.39, -5.075, -5.068))
        if side < 0:
            parts += [cylinder((-1.27, 1.95, -4.97), (-1.32, 1.66, -5.02), 0.016, 0.016, 5), _rbox(-1.32, 1.45, -5.06, -4.99, 0.04, 0.20, 0.03)]
            lenses.append(box(-1.35, -1.29, 1.28, 1.62, -4.99, -4.984))
        part(name, c, *merge(*parts), mats["bus_trim"])
    part("mirror_lenses", c, *merge(*lenses), mats["bus_mirror"])


def _wipers():
    """Two parked wipers in a V below the windscreen centre (ref/front.png): arm from the pivot, blade along the glass."""
    out, z = [], -HALF_L - 0.034
    for s in (-1, 1):
        out.append(cylinder((s * 0.72, 1.255, z), (s * 0.115, 1.80, z), 0.011, 0.011, 4))
        out.append(cylinder((s * 0.42, 1.235, z + 0.006), (s * 0.41, 1.55, z), 0.012, 0.009, 4))
    return out


def _grilles(c_near, mats):
    """Engine-bay louvres aft of the rear arch: a dark plate per block (SHELL), cream slats over it (NEAR)."""
    plates, slats = [], []
    for side, (z0, z1) in GRILLE.items():
        for y0, y1, n in GRILLE_BLOCKS:
            plates.append(side_panel(side, [(z0, y0), (z1, y0), (z1, y1), (z0, y1)], 0.008))
            pitch = (y1 - y0) / n
            slats += [side_panel(side, [(z0, y), (z1, y), (z1, y + pitch * 0.48), (z0, y + pitch * 0.48)], 0.014)
                      for y in (y0 + pitch * (i + 0.5) for i in range(n - 1))]
    part("grille_slats", c_near, *merge(*slats), mats["bus_paint"])
    return plates


def _roof(cols, mats):
    """Roof A/C unit (2.83 m to 6.13 m behind the nose) with recessed louvre blocks and the two roof hatches;
    NEAR (roof_slats, or returned for detail_seams): louvre slats, the dark louvre beds, the front and rear intake
    slots, hatch seals, the rear roof vents, side split lines."""
    c, wall = cols["SHELL"], ROOF - 0.05
    hatches = [box(-0.20, 0.20, ROOF - 0.03, ROOF + 0.05, z - 0.20, z + 0.20) for z in (-3.03, 2.42)]
    unit = part("roof_unit", c, *merge(hull_n([(-2.17, 0.82, wall, 3.17, 0.10, 0.02), (-2.12, 0.90, wall, 3.26, 0.14, 0.02),
                                              (-2.04, 0.92, wall, AC_Y1, 0.16, 0.02), (1.04, 0.92, wall, AC_Y1, 0.16, 0.02),
                                              (1.10, 0.90, wall, 3.26, 0.14, 0.02), (1.13, 0.82, wall, 3.17, 0.10, 0.02)], 3), *hatches),
                mats["bus_paint"])
    blocks = [(sx * LOUVRE_X[0], sx * LOUVRE_X[1], z0, z1, dividers) for sx in (-1, 1) for z0, z1, dividers in LOUVRES]
    cut(unit, c, [box(x0, x1, AC_Y1 - 0.02, AC_Y1 + 0.1, z0, z1) for x0, x1, z0, z1, _ in blocks], mats["bus_paint"])
    seals = [box(x0, x1, AC_Y1 - 0.03, AC_Y1 - 0.016, z0, z1) for x0, x1, z0, z1, _ in blocks]
    seals += [box(x, x + 0.23, 3.17, 3.265, z - 0.05, z + 0.05) for x in (-0.50, -0.24, 0.02, 0.28) for z in (-2.15, 1.11)]
    near = []
    for x0, x1, z0, z1, dividers in blocks:
        lo, hi = min(x0, x1), max(x0, x1)
        near += [box(lo + (hi - lo) * (i + 0.5) / 6, lo + (hi - lo) * (i + 0.5) / 6 + 0.02, AC_Y1 - 0.02, AC_Y1 - 0.003, z0, z1) for i in range(6)]
        near += [box(lo, hi, AC_Y1 - 0.02, AC_Y1 - 0.003, d - 0.012, d + 0.012) for d in dividers]
    vents = [box(s * 0.97, s * 0.87, ROOF - 0.02, ROOF + 0.035, 3.85, 3.99) for s in (-1, 1)]
    part("roof_slats", cols["NEAR"], *merge(*near, *vents), mats["bus_paint"])
    seals += [box(-0.215, 0.215, ROOF - 0.03, ROOF + 0.008, z - 0.215, z + 0.215) for z in (-3.03, 2.42)]
    seals += [box(s * 0.925, s * 0.915, wall, 3.25, z - 0.004, z + 0.004) for s in (-1, 1) for z in (-1.70, 0.27)]
    return seals


def _lids():
    """Small service lids: a dark seam outline (returned) under a cream lid (NEAR)."""
    outline = [side_panel(s, [(z0 - 0.006, y0 - 0.006), (z1 + 0.006, y0 - 0.006), (z1 + 0.006, y1 + 0.006), (z0 - 0.006, y1 + 0.006)], 0.003)
               for s, z0, z1, y0, y1 in LIDS]
    lids = [side_panel(s, [(z0, y0), (z1, y0), (z1, y1), (z0, y1)], 0.006) for s, z0, z1, y0, y1 in LIDS]
    return outline, lids


def pre(cols, mats):
    _mirrors(cols, mats)
    seals = _roof(cols, mats)
    outline, lids = _lids()
    part("exterior_trim", cols["SHELL"], *merge(*_grilles(cols["NEAR"], mats)), mats["bus_trim"])
    part("detail_seams", cols["NEAR"], *merge(*_wipers(), *seals, *outline), mats["bus_trim"])
    part("body_lids", cols["NEAR"], *merge(*lids), mats["bus_paint"])


def post(cols, mats):
    details_wheel.post(cols, mats, WHEELS, WHEEL_Y)
