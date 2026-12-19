"""Solar Vortex GT two-seat race cockpit (docs/designs/solar-vortex-gt-interior/ references 01-05), built into
the master by hardtop.py (solar_cockpit node) and hardware.py (door cards on the door_handle nodes).

Nodes under solar_cockpit: solar_cabin_tub (floor, sills, tunnel, centre stack, dash, binnacle, bulkheads,
harness bar, hardtop stowage tray, column, dead pedal), solar_seat_l / solar_seat_r (one mesh drawn twice),
solar_steering (wheel centre) and solar_pedals (brake pad centre). All on the solar_cabin atlas material.
Cabin limits are measured on the master: body inner wall x >= .68 (z -1.0) and >= .80 (z -.9 .. .9) below
y .55, door leaf inner face x >= .859, stowed roof y >= .779 over z .71 .. 1.34."""
from cabin_controls import (DASH_TOP, DASH_Z, PEDALS, STEERING, TUNNEL_TOP, TUNNEL_X, column, dead_pedal,
                            instruments, pedals, wheel)
from cabin_geom import Mesh, cabin_material, to_object
import cabin_seat
from roadster_geom import node

FLOOR_Y, FOOT_Z, REAR_Z = .16, -1.22, .60
CABIN_X, SILL = .62, (.62, .76, .312, (-.78, .30))   # sill inner x, outer x, top, z span
DASH_BOTTOM, TRAY = .62, (.70, .55, 1.30)            # stowage tray height, half width, rear end
SEAT_X = .403


def cuts(a, b, step):
    """Even cuts from a to b, no cell longer than step (keeps the tiling patterns at their texel density)."""
    n = max(1, round(abs(b - a) / step + .499))
    return [a + (b - a) * i / n for i in range(n + 1)]


def shell(m):
    """Floor, sills, tunnel, footwell and rear bulkheads, harness bar and the hardtop stowage tray."""
    m.sheet(lambda s, t: (s, FLOOR_Y, t), cuts(-CABIN_X, CABIN_X, .62), cuts(FOOT_Z, REAR_Z, .43), 'floor')
    x0, x1, top, (z0, z1) = SILL
    for side in (-1, 1):
        lo, hi = sorted((side * x0, side * x1))
        m.sheet(lambda s, t: (s, top, t), [lo, hi], [z0, -.35, -.05, z1],
                lambda s, t: 'sillplate' if -.35 < t < -.05 else 'carbon')
        m.box((lo, FLOOR_Y, z0), (hi, top, z1), 'carbon', skip=('-y', '+y', '+x' if side > 0 else '-x'))
    m.box((-TUNNEL_X, FLOOR_Y, -1.0), (TUNNEL_X, TUNNEL_TOP, .55), 'carbon', skip=('-y',))
    m.sheet(lambda s, t: (s, t, FOOT_Z), cuts(-.60, .60, .31), [FLOOR_Y, DASH_BOTTOM], 'carbon')
    m.sheet(lambda s, t: (s, t, REAR_Z), cuts(-CABIN_X, CABIN_X, .31), [FLOOR_Y, TRAY[0]], 'carbon')
    m.prism((-.60, .74, .565), (1, 0, 0), .02, 1.20, 6, 'steel', smooth=True)
    for side in (-1, 1):
        m.box((side * .58 - .02, .72, .565), (side * .58 + .02, .76, REAR_Z), 'plate', skip=('-z',))
    y, w, z = TRAY
    m.sheet(lambda s, t: (s, y, t), cuts(-w, w, .31), cuts(REAR_Z, z, .30), 'carbon')
    for side in (-1, 1):
        m.face([(side * w, y, REAR_Z), (side * w, y, z), (side * w, y + .04, z), (side * w, y + .04, REAR_Z)], 'carbon')
    m.face([(-w, y, z), (w, y, z), (w, y + .04, z), (-w, y + .04, z)], 'carbon')


def dash(m):
    """Carbon dash with air vents on its rear face, closing the footwell from above."""
    z0, z1 = DASH_Z
    vent = lambda s, t: 'vent' if .48 < abs(s) < .60 and t > .82 else 'carbon'
    m.sheet(lambda s, t: (s, t, z1), [-CABIN_X, -.60, -.48, -.31, 0, .31, .48, .60, CABIN_X], [DASH_BOTTOM, .82, DASH_TOP], vent)
    m.sheet(lambda s, t: (s, DASH_TOP, t), cuts(-CABIN_X, CABIN_X, .31), [z0, z1], 'carbon')
    m.sheet(lambda s, t: (s, DASH_BOTTOM, t), [-.60, .60], [FOOT_Z, z1], 'carbon')


def tub():
    m = Mesh()
    shell(m)
    dash(m)
    instruments(m)
    dead_pedal(m)
    column(m)
    return m


def build(collection):
    """The solar_cockpit node and its parts; returns it. Prints the triangle budget used."""
    mat = cabin_material()
    root = node('solar_cockpit', collection)
    body = tub()
    to_object('solar_cabin_tub', body, mat, collection, root)
    # Pivots are empties holding the mesh as a child: meshopt quantization rewrites a mesh node's own transform.
    pivot = lambda name, pos: node(name, collection, pos, root)
    seat = cabin_seat.build()
    left = to_object('solar_seat_l_shell', seat, mat, collection, pivot('solar_seat_l', (-SEAT_X, *cabin_seat.SEAT_NODE)))
    to_object('solar_seat_r_shell', seat, mat, collection, pivot('solar_seat_r', (SEAT_X, *cabin_seat.SEAT_NODE)),
              data=left.data)
    to_object('solar_steering_wheel', wheel(), mat, collection, pivot('solar_steering', STEERING))
    to_object('solar_pedal_box', pedals(), mat, collection, pivot('solar_pedals', PEDALS))
    print(f'solar cockpit tris: tub {body.tris()} seat {seat.tris()} x2 wheel {wheel().tris()} '
          f'pedals {pedals().tris()}')
    return root


def door_card(collection, handle, side):
    """Carbon door card with a pull strap: door_card_<s>, a sibling of the handle that the door carries
    (src/door-hardware.ts MOVING). Never the handle's child: quantization would split the handle mesh node."""
    m = Mesh()
    x_in = side * .78
    leaf = lambda z: side * (.942 + (.859 - .942) * (z + .70) - .01)   # door leaf inner face, measured
    z0, z1, y0, y1 = -.66, .26, .40, .70
    face = [(x_in, y0, z1), (x_in, y0, z0), (x_in, y1, z0), (x_in, y1, z1)]
    m.face(face if side > 0 else [face[1], face[0], face[3], face[2]], 'card',
           ((0, 0), (1, 0), (1, 1), (0, 1)) if side > 0 else ((1, 0), (0, 0), (0, 1), (1, 1)))
    rim = [(x_in, y0, z0), (x_in, y0, z1), (x_in, y1, z1), (x_in, y1, z0)]
    out = [(leaf(z), y, z) for _, y, z in rim]
    for i in range(4):
        j = (i + 1) % 4
        m.face([rim[i], rim[j], out[j], out[i]], 'carbon')
    s = side * .765
    strap = [(x_in, .55, -.56), (s, .53, -.52), (s, .53, -.30), (x_in, .55, -.26)]
    m.ribbon(strap, [(0, 1, 0)] * 4, .03, 'strap', period=.08)
    return to_object(f'door_card_{"l" if side < 0 else "r"}', m, cabin_material(), collection, handle.parent)
