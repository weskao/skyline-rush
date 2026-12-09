"""Original, texture-free brush strokes for ラーメン, おでん and 居酒屋."""

from math import hypot

# Letter coordinates run from 0 to 1, from lower left to upper right.
GLYPHS = {
    "ラ": (((.18, .82), (.72, .88)), ((.1, .60), (.79, .66), (.72, .46), (.55, .28), (.30, .12))),
    "ー": (((.14, .50), (.85, .52)),),
    "メ": (((.17, .69), (.50, .50), (.80, .30)), ((.78, .86), (.63, .58), (.42, .32), (.16, .16))),
    "ン": (((.15, .77), (.36, .64)), ((.18, .22), (.34, .20), (.58, .38), (.84, .72))),
    "お": (((.12, .67), (.60, .72)), ((.42, .87), (.37, .30), (.26, .18), (.14, .28), (.25, .45),
                                    (.54, .55), (.76, .44), (.75, .27), (.59, .18)), ((.68, .80), (.87, .65))),
    "で": (((.12, .67), (.78, .73)), ((.62, .71), (.43, .51), (.40, .33), (.50, .22), (.66, .15)),
           ((.68, .57), (.76, .47)), ((.82, .62), (.90, .52))),
    "ん": (((.57, .86), (.37, .50), (.18, .16)), ((.30, .36), (.45, .47), (.54, .38), (.56, .20),
                                                (.70, .16), (.83, .26), (.89, .42))),
    "居": (((.26, .87), (.84, .87), (.84, .68), (.26, .68)), ((.26, .87), (.24, .45), (.12, .13)),
           ((.32, .49), (.86, .49)), ((.59, .65), (.59, .34)),
           ((.40, .12), (.40, .34), (.78, .34), (.78, .12), (.40, .12))),
    "酒": (((.14, .83), (.26, .73)), ((.10, .60), (.23, .48)), ((.11, .20), (.26, .35)),
           ((.37, .85), (.88, .85)), ((.39, .15), (.39, .65), (.86, .65), (.86, .15), (.39, .15)),
           ((.55, .85), (.55, .47), (.45, .37)), ((.69, .85), (.69, .43), (.82, .43)),
           ((.43, .29), (.82, .29))),
    "屋": (((.26, .87), (.84, .87), (.84, .69), (.26, .69)), ((.26, .87), (.24, .44), (.12, .12)),
           ((.33, .54), (.84, .54)), ((.53, .54), (.39, .37), (.77, .39)), ((.72, .46), (.81, .37)),
           ((.35, .24), (.81, .24)), ((.57, .35), (.57, .09)), ((.30, .09), (.88, .09))),
}


def _clip(points, x, side):
    result = []
    for (x0, z0), (x1, z1) in zip(points, points[1:] + points[:1]):
        here, there = side * (x0 - x) >= 0, side * (x1 - x) >= 0
        if here:
            result.append((x0, z0))
        if here != there:
            result.append((x, z0 + (z1 - z0) * (x - x0) / (x1 - x0)))
    return result


def glyph(piece, letter, x, z, width, height, surface, color, *, crease=None, bold=1):
    """Draw connected tapered brush ribbons, mapping X/Z into the printable surface."""
    scale = min(width, height)
    for index, stroke in enumerate(GLYPHS[letter]):
        # Separate crossing brush ribbons at glTF position precision.
        relief = index * scale * .005
        points = [(x + (u - .5) * width, z + (v - .5) * height) for u, v in stroke]
        strip = []
        for i, (px, pz) in enumerate(points):
            x0, z0 = points[max(0, i - 1)]
            x1, z1 = points[min(i + 1, len(points) - 1)]
            dx, dz = x1 - x0, z1 - z0
            weight = scale * (.053 if i < len(points) - 1 else .035) * bold / hypot(dx, dz)
            for side in (1, -1):
                vx, vz = px - side * dz * weight, pz + side * dx * weight
                strip.append((vx, vz))
        for i in range(0, len(strip) - 2, 2):
            quad = [strip[j] for j in (i, i + 1, i + 3, i + 2)]
            crosses = crease is not None and min(px for px, _ in quad) < crease < max(px for px, _ in quad)
            for face in (_clip(quad, crease, -1), _clip(quad, crease, 1)) if crosses else (quad,):
                piece.add([(px, surface(px, pz) - relief, pz) for px, pz in face], [tuple(range(len(face)))], color)
