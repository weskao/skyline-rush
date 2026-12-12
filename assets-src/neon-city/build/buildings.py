"""Close buildings of the Neon city kit: two glass towers, two podium blocks, two tile-roofed market shops.

Every builder takes (kit, lod): LOD 0 is the full module, LOD 1 drops relief and roof clutter, LOD 2 keeps the
lit faces and the silhouette. Footprints are centred on the origin, the street side is -y.
"""
import math

PITCH = math.tan(math.radians(28))      # market roof slope
# Podium shopfront cell of each tower and block; build.py measures its bay shape into summary.json.
PODIUM = {"tower_glass_a": "store_glass", "tower_glass_b": "store_violet", "block_retail_a": "store_arcade", "block_office_b": "store_violet"}


def band(k, w, d, z0, z1, cell, lod, proud=0.2, y=0.0):
    """Neon band around a w x d block: a proud ring at LOD 0, a bare shell beyond."""
    if lod:
        k.walls(w + 2 * proud, d + 2 * proud, z0, z1, cell, y=y)
        return
    x, yy = w / 2, d / 2
    for lo, hi, skip in (((-x - proud, y - yy - proud), (x + proud, y - yy), "b"), ((-x - proud, y + yy), (x + proud, y + yy + proud), "f"),
                         ((-x - proud, y - yy), (-x, y + yy), "rfb"), ((x, y - yy), (x + proud, y + yy), "lfb")):
        k.box((*lo, z0), (*hi, z1), cell, skip=skip)


def podium(k, module, w, d, back, y=0.0):
    """4.5 m shopfront podium: the module's PODIUM cell on the street face and both flanks, plain wall behind."""
    cell = PODIUM[module]
    k.walls(w, d, 0, 4.5, (cell, cell, back, cell), y=y)


def canopy(k, x0, x1, y0, y1, z0, z1, edge, lod):
    """Storefront canopy along the podium (frames 03, 08): a steel slab from the shopfront (y1) out to y0 with a lit
    front edge. LOD 1 shows each face once across; LOD 2 leaves it out."""
    if lod < 2:
        k.box((x0, y0, z0), (x1, y1, z1), {"f": edge, "*": "steel_dark"}, skip="b", fit=lod > 0)


def parapet(k, w, d, z0, z1, cell, t=0.3, y=0.0):
    """Parapet round a w x d roof standing on it at z0: outer faces flush with the walls below, inner faces and the
    coping seen from above (the kit material is single-sided)."""
    x, y0, y1 = w / 2, y - d / 2, y + d / 2
    k.box((-x, y0, z0), (x, y0 + t, z1), cell)
    k.box((-x, y1 - t, z0), (x, y1, z1), cell)
    k.box((-x, y0 + t, z0), (-x + t, y1 - t, z1), cell, skip="ufb")
    k.box((x - t, y0 + t, z0), (x, y1 - t, z1), cell, skip="ufb")


def plan_parapet(k, outer, inner, z0, z1, cell):
    """Parapet between two closed plans (counter-clockwise from above): outer and inner walls and the coping."""
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        k.wall(outer[i], outer[j], z0, z1, cell)
        k.wall(inner[j], inner[i], z0, z1, cell)
        k.quad((*outer[i], z1), (*outer[j], z1), (*inner[j], z1), (*inner[i], z1), cell)


# A glass tower's sun ledge: its faces the street lamp's warm swatch, a lit floor line (frame 03: "warm offices and floor
# lines"; dark and light steel both vanished on the night glass in the game, a metal mirrors the dark sky), its top and
# underside the solid dark-glass swatch (kit.box tiles a top by the cell's size even when fit, and a 2 m steel tile would
# cut a 23 m ledge into a dozen quads).
LEDGE = {"t": "glass_dark", "u": "glass_dark", "*": "lamp_warm"}


def ledges(k, x0, x1, face, proud, zs, cell, thick=0.2, fit=False):
    """Floor-line ledges proud of the street face (y = face) at each height in zs: they and the piers or fins set the
    windows back in bays, so the face is no flat sheet."""
    for z in zs:
        k.box((x0, face - proud, z), (x1, face, z + thick), cell, skip="b", fit=fit)


def setback(k, w, d, y, z0, z1, front, side, lod):
    """A storey set back on the roof, toward the back (frames 03, 06: the blocks step in above the cornice)."""
    k.walls(w, d, z0, z1, (front, side, side, side), y=y)
    k.floor(-w / 2, y - d / 2, w / 2, y + d / 2, z1, "roof_flat", fit=lod > 0)


def roof_units(k, spots):
    for x, y, w, d, h, z in spots:
        k.box((x - w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z + h), "steel_dark", fit=True)


def rounded_plan(half, r, segs):
    """Rounded-square plan centred on the origin, counter-clockwise from above: four quarter arcs of radius r in
    `segs` chords each, joined by flat runs of 2 (half - r); the last edge is the front (-y) run."""
    pts, c = [], half - r
    for q, (cx, cy) in enumerate(((c, -c), (c, c), (-c, c), (-c, -c))):
        for s in range(segs + 1):
            a = -math.pi / 2 + q * math.pi / 2 + math.pi / 2 * s / segs
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def plan_walls(k, pts, z0, z1, cell, voffs=None, run=True):
    """Walls round a closed plan. run: the cell runs on round the corners (u carries the distance walked), so
    mullions stay continuous; otherwise each face shows whole tiles (fewer cuts, far LODs). voffs[i] shifts edge i's
    cell by whole floors to break the repeat between faces."""
    walked = 0.0
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        k.wall(a, b, z0, z1, cell, uoff=walked % k.atlas.cells[cell].mw if run else 0.0, voff=voffs[i] if voffs else 0.0)
        walked += math.dist(a, b)


def plan_cap(k, pts, z, cell):
    """Flat roof over a plan, the cell fitted once across it."""
    half = max(abs(v) for p in pts for v in p)
    k.face([(x, y, z) for x, y in pts], cell, [(0.5 + 0.45 * x / half, 0.5 + 0.45 * y / half) for x, y in pts])


def tower_glass_a(k, lod):
    """Rounded glass tower of frame 03 (left of centre): dark blue wet glass with floor lines on a 23 m rounded-square
    plan, a cyan crown line round the roof edge, a setback glass penthouse, on a glazed podium."""
    podium(k, "tower_glass_a", 24, 24, "granite")
    k.floor(-12, -12, 12, 12, 4.5, "roof_flat", fit=lod > 0)
    segs, z0, z1 = (4, 2, 1)[lod], 4.5, 4.5 + 6 * 14.4
    plan = rounded_plan(11.5, 6.0, segs)
    # LOD 0: each side (flat run and the arc after it) starts its cell on another floor, so no two faces show the same
    # rooms side by side; the far LODs keep whole tiles.
    voffs = [(0.0, 7.2, 3.6, 10.8)[(i // (segs + 1)) % 4] for i in range(len(plan))] if lod == 0 else None
    plan_walls(k, plan, z0, z1, "curtain_a", voffs, run=lod == 0)
    crown = rounded_plan(11.8, 6.3, segs)
    for i, a in enumerate(crown):
        k.wall(a, crown[(i + 1) % len(crown)], z1 - 0.2, z1 + 1.2, "neon_cyan")
    plan_cap(k, crown, z1 + 1.2, "roof_flat")
    canopy(k, -11.0, 11.0, -13.4, -12.0, 3.45, 3.62, "neon_cyan", lod)
    if lod == 0:
        plan_parapet(k, crown, rounded_plan(11.5, 6.0, segs), z1 + 1.2, z1 + 2.2, "glass_dark")
        flat = 11.5 - 6.0  # each side's flat run: +-flat about its middle
        for z in (26.4, 48.0, 69.6):  # sun ledges on the floor spandrels (curtain_a: 3.6 m floors, 0.9 m spandrel)
            for a, b, o in (((-flat, -11.5), (flat, -11.5), (0, -1)), ((11.5, -flat), (11.5, flat), (1, 0)),
                            ((flat, 11.5), (-flat, 11.5), (0, 1)), ((-11.5, flat), (-11.5, -flat), (-1, 0))):
                lo = (min(a[0], b[0], a[0] + o[0] * 0.45), min(a[1], b[1], a[1] + o[1] * 0.45), z)
                hi = (max(a[0], b[0], a[0] + o[0] * 0.45), max(a[1], b[1], a[1] + o[1] * 0.45), z + 0.3)
                k.box(lo, hi, LEDGE, skip={(0, -1): "b", (1, 0): "l", (0, 1): "f", (-1, 0): "r"}[o], fit=True)
    if lod < 2:
        band(k, 24, 24, 4.5, 4.85, "neon_cyan", lod)
        top = rounded_plan(6.3, 3.3, 2)
        plan_walls(k, top, z1 + 1.2, z1 + 5.0, "glass_dark")
        plan_cap(k, top, z1 + 5.0, "roof_flat")
    if lod == 0:
        ring = rounded_plan(6.5, 3.5, 2)
        for i, a in enumerate(ring):
            k.wall(a, ring[(i + 1) % len(ring)], z1 + 4.5, z1 + 5.1, "neon_cyan")
        k.tube([(0, 0, z1 + 5.0), (0, 0, z1 + 14.0)], [0.25, 0.08], 5, "steel_dark")


def tower_glass_b(k, lod):
    """Rectangular glass tower of frame 03 (far left): dark wet glass with warm offices and floor lines, a pink neon
    line up each street corner and a pink crown."""
    # The shopfront stands 1.2 m back under the podium roof, which runs on over it as the canopy (frame 03 left).
    podium(k, "tower_glass_b", 28, 18.8, "granite", y=0.6)
    k.floor(-14, -10, 14, 10, 4.5, "roof_flat", fit=lod > 0)
    canopy(k, -14.0, 14.0, -10.0, -8.8, 4.2, 4.5, "neon_pink", lod)
    z1 = 4.5 + 5 * 14.4
    plan_walls(k, [(-12, -8), (12, -8), (12, 8), (-12, 8)], 4.5, z1, "curtain_b", (0.0, 7.2, 3.6, 10.8) if lod == 0 else None)
    for x in (-12.0, 12.0):  # pink corner lines up the street face
        k.box((x - 0.3, -8.35, 4.5), (x + 0.3, -8.0, z1), "neon_pink", skip="btu" if lod == 0 else "blrtu")
    if lod == 0:
        for x, skip in ((-12.35, "rtu"), (12.0, "ltu")):  # ... wrapping round onto the sides
            k.box((x, -8.0, 4.5), (x + 0.35, -7.4, z1), "neon_pink", skip=skip)
    band(k, 24, 16, z1 - 0.6, z1 + 0.3, "neon_pink", lod)
    k.floor(-12, -8, 12, 8, z1, "roof_flat", fit=lod > 0)
    if lod == 0:
        parapet(k, 24, 16, z1, z1 + 1.1, "glass_dark")
        spandrels = (19.2, 33.6, 48.0, 62.4)  # every fourth floor (curtain_b: 3.6 m floors)
        ledges(k, -11.7, 11.7, -8.0, 0.45, spandrels, LEDGE, thick=0.3, fit=True)
        for z in spandrels:  # ... round both flanks, behind the pink corner lines
            k.box((-12.45, -7.4, z), (-12.0, 8.0, z + 0.3), LEDGE, skip="r", fit=True)
            k.box((12.0, -7.4, z), (12.45, 8.0, z + 0.3), LEDGE, skip="l", fit=True)
    if lod < 2:
        band(k, 28, 20, 4.5, 4.85, "neon_pink", lod)
        k.walls(18, 11, z1, z1 + 4.0, "glass_dark")
        k.floor(-9, -5.5, 9, 5.5, z1 + 4.0, "roof_flat")
        band(k, 18, 11, z1 + 3.6, z1 + 4.1, "neon_pink", 1)
    if lod == 0:
        roof_units(k, [(-5, 0, 3, 3, 1.6, z1 + 4.0), (4, 1, 4, 2.5, 1.2, z1 + 4.0)])
        k.tube([(6, -2, z1 + 4.0), (6, -2, z1 + 15.0)], [0.22, 0.07], 5, "steel_dark")


def block_retail_a(k, lod):
    """Five-storey stone block: warm stone arcade, pink bands, violet-lit floors (frames 03 right, 08)."""
    podium(k, "block_retail_a", 24, 12, "granite")
    k.walls(24, 12, 4.5, 18.5, ("retail_upper", "retail_upper", "concrete", "retail_upper"))
    roof = 19.5 if lod == 2 else 19.1
    k.walls(24, 12, 18.5, 19.1 if lod == 0 else 19.5, "granite")  # LOD 0: the parapet carries the wall on up
    k.floor(-12, -6, 12, 6, roof, "roof_flat", fit=lod > 0)
    # The setback's roof is the rooftop screen's footing (src/neon-scenery-plan.ts ROOF): its legs, turned to the
    # oncoming driver about the pivot, land within 2.7 m of it.
    setback(k, 16, 8, 1.0, roof, 21.7, "retail_upper", "concrete", lod)
    canopy(k, -11.6, 11.6, -7.5, -6.0, 3.85, 4.03, "neon_pink", lod)  # clear of the arch crowns
    if lod < 2:
        band(k, 24, 12, 4.45, 4.8, "neon_pink", lod, proud=0.3)
        band(k, 24, 12, 19.1, 19.3, "neon_cyan", lod, proud=0.12)
    if lod == 0:
        band(k, 24, 12, 5.15, 5.3, "neon_pink", 0, proud=0.18)
        for i in range(7):  # stone piers between the 4 m bays
            x = -12 + i * 4
            k.box((x - 0.3, -6.22, 5.3), (x + 0.3, -6.0, 18.5), "granite", skip="btu")
        k.box((-12.25, -6.25, 18.5), (12.25, -6.0, 18.95), "granite", skip="b")
        parapet(k, 24, 12, 19.1, 20.2, "granite")
        ledges(k, -12.25, 12.25, -6.0, 0.5, (7.6, 11.1, 14.6), "granite")  # sill lines between the window rows
        for x in (-6.0, 6.0):  # balconies on the two middle bays, 5 cm over the ledge so no face lies on another
            for z in (11.05, 14.55):
                k.box((x - 1.7, -7.1, z), (x + 1.7, -6.0, z + 0.3), "granite", skip="b")
                k.box((x - 1.7, -7.1, z + 0.3), (x + 1.7, -7.0, z + 1.3), "glass_dark", skip="bu")
        roof_units(k, [(-5.5, 3.2, 3.2, 2.2, 1.5, 21.7), (5.0, 3.6, 2.2, 2.2, 1.2, 21.7), (9.8, 2.5, 3.0, 3.5, 2.0, 19.1)])


def block_office_b(k, lod):
    """Nine-storey concrete office block with punched windows and a cyan roof line (frame 03, right)."""
    podium(k, "block_office_b", 24, 12, "concrete")
    k.walls(24, 12, 4.5, 32.5, ("office_grid", "office_grid", "concrete", "office_grid"))
    roof = 33.5 if lod == 2 else 33.1
    k.walls(24, 12, 32.5, 33.1 if lod == 0 else 33.5, "concrete")  # LOD 0: the parapet carries the wall on up
    k.floor(-12, -6, 12, 6, roof, "roof_flat", fit=lod > 0)
    setback(k, 13, 8, 1.0, roof, 36.2, "office_grid", "concrete", lod)  # the rooftop screen's footing, as on the retail block
    canopy(k, -11.5, 11.5, -7.6, -6.0, 3.42, 3.6, "neon_violet", lod)
    if lod < 2:
        band(k, 24, 12, 33.1, 33.32, "neon_cyan", lod, proud=0.12)
        band(k, 24, 12, 4.5, 4.78, "neon_violet", lod, proud=0.25)
    if lod == 0:
        for i in range(5):  # concrete fins every second bay
            x = -12 + i * 6
            k.box((x - 0.35, -6.3, 4.78), (x + 0.35, -6.0, 32.5), "concrete", skip="btu")
        k.box((-12.3, -6.3, 32.5), (12.3, -6.0, 33.0), "concrete", skip="b")
        parapet(k, 24, 12, 33.1, 34.2, "concrete")
        ledges(k, -12.3, 12.3, -6.0, 0.5, (11.2, 18.2, 25.2), "concrete")  # every second floor line, across the fins
        roof_units(k, [(-6, -4.4, 5, 2.4, 2.4, 33.1), (2, -4.4, 2.4, 2.4, 1.4, 33.1), (4.5, 3.4, 3, 2, 1.2, 36.2), (9.5, 3.0, 2.4, 2.4, 1.4, 33.1)])
        k.prism(8, 1.5, 1.5, 33.5, 36.2, "steel_light", cap="steel_light", centre=(8.5, -2.5))  # water tank


def sign_stack(k, x, lod, cells):
    """Stacked box signs projecting from a shop front: faces along the street, three high."""
    for i, cell in enumerate(cells if lod < 2 else cells[:0]):
        z = 3.42 + i * 0.75
        k.box((x - 0.11, -4.35, z), (x + 0.11, -3.6, z + 0.7), {"l": cell, "r": cell, "*": "steel_dark"}, skip="b" if lod else "", fit=True)


def lanterns(k, spots, z):
    for x, y in spots:
        k.box((x - 0.17, y - 0.17, z), (x + 0.17, y + 0.17, z + 0.45), {"*": "lantern", "t": "steel_dark", "u": "steel_dark"}, skip="", fit=True)


def shop_shell(k, cell, lod):
    """Two-storey 8 x 7 m shop body: painted front, plank and plaster flanks, timber frame in relief."""
    k.quad((-4, -3.5, 0), (4, -3.5, 0), (4, -3.5, 6), (-4, -3.5, 6), cell)
    for a, b in (((4, -3.5), (4, 3.5)), ((4, 3.5), (-4, 3.5)), ((-4, 3.5), (-4, -3.5))):
        k.wall(a, b, 0, 3.3, "planks")
        k.wall(a, b, 3.3, 6.0, "plaster")
    if lod == 0:
        for x in (-3.85, 3.85):
            k.box((x - 0.15, -3.66, 0), (x + 0.15, -3.5, 6.0), "planks", skip="bu")
        k.box((-4, -3.7, 3.12), (4, -3.5, 3.34), "planks", skip="b")


def shop_market_a(k, lod):
    """Night-market shop, ridge along the street: grey tile roof, red awning, lanterns, stacked signs (frame 05)."""
    shop_shell(k, "market_front_a", lod)
    ridge, eave = 6.0 + 3.5 * PITCH, 6.0 - 0.7 * PITCH
    k.patch((-4.4, -4.2, eave), (8.8, 0, 0), (0, 4.2, ridge - eave), "rooftile")
    k.patch((4.4, 4.2, eave), (-8.8, 0, 0), (0, -4.2, ridge - eave), "rooftile")
    for x, flip in ((4.0, 1), (-4.0, -1)):  # gable ends
        pts = [(x, -3.5 * flip, 6.0), (x, 3.5 * flip, 6.0), (x, 0, ridge - 0.05)]
        k.face(pts, "plaster", ((0.05, 0.05), (0.95, 0.05), (0.5, 0.5)))
    if lod < 2:
        k.patch((-3.3, -4.8, 2.7), (6.6, 0, 0), (0, 1.3, 0.6), "awning")
        sign_stack(k, -3.55, lod, ("sign_small_a", "sign_small_b", "sign_small_c"))
    if lod == 0:
        k.patch((-3.3, -3.5, 3.27), (6.6, 0, 0), (0, -1.3, -0.6), "awning")                 # awning underside
        k.patch((-4.4, -3.5, 5.97), (8.8, 0, 0), (0, -0.7, eave - 6.0), "planks")           # eave soffit
        k.box((-4.4, -4.26, eave - 0.14), (4.4, -4.2, eave + 0.02), "planks", skip="b")
        k.tube([(-4.45, 0, ridge + 0.04), (4.45, 0, ridge + 0.04)], [0.16, 0.16], 6, "rooftile", caps=(True, True))
        for x in (-1.1, 0.7):
            k.box((x - 0.1, -3.62, 0), (x + 0.1, -3.5, 2.6), "planks", skip="bu")
        lanterns(k, [(-3.7, -4.3), (3.7, -4.3), (0.0, -4.95)], 2.2)


def shop_market_b(k, lod):
    """Night-market shop, gable to the street: tiled lean-to over the shopfront, lantern row, stacked signs."""
    shop_shell(k, "market_front_b", lod)
    ridge, eave = 6.0 + 4.0 * PITCH, 6.0 - 0.4 * PITCH
    k.patch((4.4, -4.2, eave), (0, 8.1, 0), (-4.4, 0, ridge - eave), "rooftile")
    k.patch((-4.4, 3.9, eave), (0, -8.1, 0), (4.4, 0, ridge - eave), "rooftile")
    for y, flip in ((-3.5, 1), (3.5, -1)):  # gables front and back
        pts = [(-4.0 * flip, y, 6.0), (4.0 * flip, y, 6.0), (0, y, ridge - 0.05)]
        k.face(pts, "plaster", ((0.05, 0.05), (0.95, 0.05), (0.5, 0.55)))
    k.patch((-4.2, -4.9, 2.75), (8.4, 0, 0), (0, 1.4, 0.62), "rooftile")                     # lean-to roof
    if lod < 2:
        sign_stack(k, 3.55, lod, ("sign_small_c", "sign_small_a", "sign_small_b"))
    if lod == 0:
        k.patch((-4.2, -3.5, 3.34), (8.4, 0, 0), (0, -1.4, -0.62), "planks")
        k.box((-4.2, -4.96, 2.62), (4.2, -4.9, 2.77), "planks", skip="b")
        for x, sx in ((4.4, -1), (-4.4, 1)):  # soffits of the gable overhang
            k.patch((x, -3.5 if sx < 0 else -4.2, eave - 0.03), (0, -0.7 * -sx, 0), (4.4 * sx, 0, ridge - eave), "planks")
        k.tube([(0, -4.25, ridge + 0.04), (0, 3.95, ridge + 0.04)], [0.16, 0.16], 6, "rooftile", caps=(True, True))
        for x in (-1.0, 0.9):
            k.box((x - 0.1, -3.62, 0), (x + 0.1, -3.5, 2.6), "planks", skip="bu")
        for x in (-3.0, -1.5, 0.0, 1.5, 3.0):
            k.prism(6, 0.17, 0.17, 2.12, 2.5, "lantern", cap="steel_dark", centre=(x, -4.75))
