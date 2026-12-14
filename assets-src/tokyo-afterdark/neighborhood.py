"""Two-storey Tokyo street frontages on the shared kit palette. Front faces -Y."""

from kit_pieces import panel


def condenser(piece, x, y, z):
    """Split-system outdoor unit with its fan grille facing the street."""
    piece.box((x, y, z), (.8, .34, .6), "c8c9c4")
    panel(piece, x - .12, y - .175, z, .42, .42, -1, "3a3f44")


def frontage(piece, style, *, medium=False):
    shop = style == "shop"
    width = 9.2 if shop else 8.4
    depth = 6.0
    front = -depth / 2
    plaster = {"gable": "b5ab99", "hip": "9b9c92", "shop": "9a8b77"}[style]
    timber = "584538"
    tile = "384453"
    piece.box((0, 0, 2.97), (width, depth, 5.94), plaster)
    piece.box((0, -.85, .1), (width + .7, depth + 2.65, .2), "8a8780")

    # A ridge parallel to the street, with overhanging eaves and clipped hips.
    x, y = width / 2 + .47, depth / 2 + .42
    ridge = x - (2.15 if style == "hip" else .05)
    if style == "hip":
        piece.add([(-x,-y,5.8), (x,-y,5.8), (x,y,5.8), (-x,y,5.8),
                   (-ridge,0,7.5), (ridge,0,7.5)],
                  [(0,1,5,4), (1,2,5), (2,3,4,5), (3,0,4), (3,2,1,0)], tile)
    else:
        # A thin tiled roof oversails plaster gable walls: the verges show their underside.
        w = width / 2
        piece.add([(-x,-y,5.8), (x,-y,5.8), (x,y,5.8), (-x,y,5.8), (-x,0,7.5), (x,0,7.5),
                   (-w,-y,5.8), (w,-y,5.8), (w,y,5.8), (-w,y,5.8), (-w,0,7.5), (w,0,7.5)],
                  [(0,1,5,4), (2,3,4,5), (9,8,7,6),
                   (0,4,10,6), (4,3,9,10), (1,7,11,5), (5,11,8,2)], tile)
        piece.add([(w,-y,5.8), (w,y,5.8), (w,0,7.5), (-w,y,5.8), (-w,-y,5.8), (-w,0,7.5)],
                  [(0,1,2), (3,4,5)], plaster)
    piece.box((0, 0, 7.52), (2 * ridge + .12, .26, .16), "505864")
    if not medium:
        # Front gutter under the eave tiles, with its downpipe at the corner.
        piece.box((0, -y - .03, 5.75), (2 * x, .13, .13), "4a5058")
        piece.box((width / 2 - .22, front - .08, 2.97), (.11, .11, 5.6), "4a5058", caps=False)
        # Follow the slope from the street-facing eave to the roof ridge.
        for i in range(-3, 4):
            bottom, top = i * x / 4.2, i * ridge / 4.2
            piece.add([(bottom - .055, -y, 5.826), (bottom + .055, -y, 5.826),
                       (top + .035, 0, 7.526), (top - .035, 0, 7.526)],
                      [(0, 1, 2, 3)], "586170")
    for side in (-1, 1):
        # Lead-in views expose the side walls before the front comes into view.
        wall = side * width / 2
        panel(piece, -.48, wall + side * .026, 4.32, 2.26, 1.35, side,
              timber, along_y=True)
        for offset, glass in ((-.53, "716454"), (.53, "bd9f75")):
            panel(piece, -.48 + offset, wall + side * .044, 4.32, .94, 1.15,
                  side, glass, along_y=True)
    for level in (1.6, 4.32):
        for center in (-width / 4, width / 4):
            if not shop and level < 3 and center > 0:
                continue  # the entrance door stands in this bay
            panel(piece, center, front - .02, level, 3.15, 1.55, -1, timber)
            for pane in (-1, 0, 1):
                panel(piece, center + pane * .95, front - .035, level,
                      .81, 1.37, -1, "dfab69" if pane != 0 else "845f43")
            if not medium and (not shop or level > 3):
                panel(piece, center, front - .063, level - .16, 2.85, .09, -1, timber)
                for screen in (-.96, -.48, .48, .96):
                    panel(piece, center + screen, front - .065, level, .065, 1.39, -1, timber)
    # Cantilevered lean-to eaves slope down to a timber fascia above the street.
    eave = width / 2 + .2
    far, near = front - .925, front + .125
    awning = [(-eave, far, 2.79), (eave, far, 2.79), (eave, far, 2.94),
              (-eave, far, 2.94), (-eave, near, 3.27), (eave, near, 3.27)]
    piece.add(awning, [(3, 2, 5, 4), (0, 3, 4), (1, 5, 2), (4, 5, 1, 0)], tile)
    piece.add(awning[:4], [(0, 1, 2, 3)], timber)
    if shop:
        for i in range(6):
            x = (i - 2.5) * .69
            panel(piece, x, front - .91, 2.37 + (i % 3) * .027, .65, .85, -1, "344761" if i % 2 else "27354a")
            if not medium:
                panel(piece, x, front - .922, 2.11, .56, .054, -1, "b8b196")
        piece.cylinder(width / 2 - .4, front - .85, 1.85, .23, .59, "ffb664", sides=6, light=2)
        piece.box((-2.75, front - .38, .93), (2.25, .56, .13), timber)
        if not medium:
            piece.box((-width / 2 + .36, front - .32, 3.65), (.63, .53, 1.66), "4a4a45")
            panel(piece, -width / 2 + .36, front - .60, 3.65, .46, 1.39, -1, "f3d4a6", 2)
            piece.box((1.8, front - 1.38, .47), (.86, .54, .09), "544d43")
            for dx in (-.36, .36):
                piece.box((1.8 + dx, front - 1.38, .23), (.065, .42, .46), "64675e")
    else:
        piece.box((-2.3, front - 1.85, .64), (3.8, .24, 1.1), "a09e92")
        piece.box((-2.3, front - 1.85, 1.21), (3.95, .34, .1), "626765")
        if not medium:
            for row, height in enumerate((.42, .68, .94)):
                panel(piece, -2.3, front - 1.981, height, 3.68, .018, -1, "6d7068")
                for x in range(5):
                    panel(piece, -3.71 + x * .60 + (row % 2) * .18, front - 1.982,
                          height - .12, .014, .22, -1, "77786d")
        piece.cylinder(-2.1, front - 1.25, .2, .53, 1.6, "405b43", top=.28, sides=6)
        panel(piece, 2.3, front - .05, 1.26, 1.22, 2.1, -1, timber)
        panel(piece, 3.13, front - .06, 2.3, .16, .26, -1, "fff1ce")
        if not medium:
            panel(piece, 2.3, front - .03, 1.33, 1.5, 2.3, -1, "3d3a36")
            panel(piece, 2.3, front - .07, 1.75, .5, .7, -1, "bd9f75")
    if style == "gable":
        # Upper-floor balcony over the street eave, with the air-conditioner condenser on its slab.
        bx, by = -width / 4, front - .4  # stays inside the street eave line
        piece.box((bx, by, 3.46), (3.6, 1, .12), "8a8780")
        piece.box((bx, by - .47, 3.71), (3.6, .06, .38), "c9c2b2")
        if not medium:
            condenser(piece, bx - 1.1, by + .1, 3.82)
            piece.box((bx, by - .47, 4.42), (3.6, .07, .07), "4a5058")
            for end in (-1, 1):
                piece.box((bx + end * 1.77, by, 4.42), (.07, 1, .07), "4a5058")
                piece.box((bx + end * 1.77, by - .47, 4.25), (.07, .07, .34), "4a5058", caps=False)
    elif not medium:
        condenser(piece, *((width / 2 - .45, front - .2, 3.7) if shop else (.55, front - .3, .52)))
    if style == "hip":
        # Set the concrete pole and transformer above the eaves, inside the frontage footprint.
        x, y = 3.25, front - 1.36
        piece.cylinder(x, y, 0, .24, 9.28, "9a9890", top=.13, sides=5)
        piece.box((x, y, 8.74), (1.68, .18, .15), "626765")
        if not medium:
            piece.cylinder(x - .46, y, 7.52, .29, .82, "626765", sides=5)
            for offset in (-.61, .61):
                panel(piece, x + offset, y - .07, 8.91, .18, .23, -1, "a09e92")
