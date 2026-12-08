"""Seats owner (SPEC.md "Seats (F)"): places every seat from the overhead floor plan's layout, each built by seat.py.

POST phase (true metres). NEAR only (LOD0); LOD1 carries no seats. Every seat is the node `seat_<variant>_<nn>` (or
`driver_seat`) under the NEAR empty `cabin_seats`, origin on the floor it stands on at its footprint centre, facing -Z
(the fold-up faces the aisle). Layout decisions against the references are listed in
docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/tok-bus-01-fidelity/seats/notes.md.
"""
import math

from bus_dims import AXLE_Z, CABIN_FLOOR, CABIN_HALF_W, DOORS, DRIVER_FLOOR, DRIVER_SEAT_Z, DRIVER_X, PLATFORM_Y, \
    PLATFORM_Z
from roadster_geom import node
from seat import seat, weave_texture

# Wheel-tub top: the tyre top is at 0.98, so the housing tops out at 1.07 (cabin.py's tubs). The cutaway draws the arch
# top 0.47 m over its own (higher) floor, which cannot clear the model's tyre: the seats over a tub stand on a plinth to
# this height. The rear platform seats use the same plinth top, so the rear row reads level (cutaway).
TUB_TOP = 1.07
WALL_GAP = 0.03                  # seat end to the inner wall face
DOUBLE = 0.78                    # a double seat; aisle 0.62 m between cushions, 0.566 m between armrests (>= 0.55)
X_ROW = CABIN_HALF_W - WALL_GAP - DOUBLE / 2
FLOOR_SEAT = {"seat_h": 0.44, "back_h": 0.40}                      # cutaway: cushion 0.45, back top 0.84 over floor
PLINTH_SEAT = {"seat_h": 0.18, "back_h": 0.40, "mount": "plinth"}  # cutaway: cushion just above the plinth

# (variant, side: +1 right / -1 left, z, floor y, knobs), front to rear. Floor plan order: right row 3 front units then
# the fold-up in the wheelchair area opposite the middle door, then the platform; left row 3 units between the front tub
# and the middle door, then the platform. The first right unit sits over the front tub (cutaway).
LAYOUT = (
    ("standard", 1, AXLE_Z["f"] + 0.16, CABIN_FLOOR, {**PLINTH_SEAT, "plinth": TUB_TOP - CABIN_FLOOR}),
    ("standard", 1, -0.95, CABIN_FLOOR, FLOOR_SEAT),
    ("standard", 1, 0.20, CABIN_FLOOR, FLOOR_SEAT),
    ("priority", -1, -1.40, CABIN_FLOOR, FLOOR_SEAT),
    ("priority", -1, -0.60, CABIN_FLOOR, FLOOR_SEAT),
    ("priority", -1, 0.20, CABIN_FLOOR, FLOOR_SEAT),
    ("rear", 1, PLATFORM_Z + 0.30, PLATFORM_Y, {**PLINTH_SEAT, "plinth": TUB_TOP - PLATFORM_Y}),
    ("rear", 1, PLATFORM_Z + 0.90, PLATFORM_Y, {**PLINTH_SEAT, "plinth": TUB_TOP - PLATFORM_Y}),
    ("rear", 1, PLATFORM_Z + 1.50, PLATFORM_Y, {**PLINTH_SEAT, "plinth": TUB_TOP - PLATFORM_Y}),
    ("rear", -1, PLATFORM_Z + 0.90, PLATFORM_Y, {**PLINTH_SEAT, "plinth": TUB_TOP - PLATFORM_Y}),
    ("rear", -1, PLATFORM_Z + 1.50, PLATFORM_Y, {**PLINTH_SEAT, "plinth": TUB_TOP - PLATFORM_Y}),
)
BENCH = {"width": 2 * (CABIN_HALF_W - WALL_GAP), "places": 5, "depth": 0.55, "seat_h": 0.41, "back_h": 0.40,
         "recline": 0.12, "grab": False, "armrest": False, "mount": "bench"}
BENCH_Z = 4.95 - 0.05 - 0.07 - BENCH["depth"] / 2   # body cabin cut at 4.95, inner panel, reclined back
FOLDUP = {"width": 0.80, "depth": 0.40, "seat_h": 0.46, "back_h": 0.42}
DRIVER = {"width": 0.50, "depth": 0.50, "places": 1, "seat_h": 0.50, "back_h": 0.42, "recline": 0.21,
          "headrest": True, "grab": False, "mount": "driver", "plinth": 0.20, "bolster": 0.03, "piping": 0.0}


def post(cols, mats):
    c = cols["NEAR"]
    weave_texture(mats)
    root = node("cabin_seats", c)
    count = {}
    for variant, side, z, y, knobs in LAYOUT:
        count[variant] = count.get(variant, 0) + 1
        seat(c, mats, "seat_%s_%02d" % (variant, count[variant]), (side * X_ROW, y, z), parent=root,
             variant=variant, aisle=-side, width=DOUBLE, **knobs)
    seat(c, mats, "seat_rear_%02d" % (count["rear"] + 1), (0.0, PLATFORM_Y, BENCH_Z), parent=root, variant="rear",
         **BENCH)
    wheelchair = (DOORS[1][0] + DOORS[1][1]) / 2      # opposite the middle (wheelchair) door
    seat(c, mats, "seat_foldup_01", (CABIN_HALF_W - 0.13, CABIN_FLOOR, wheelchair), yaw=math.pi / 2, parent=root,
         variant="foldup", **FOLDUP)
    seat(c, mats, "driver_seat", (DRIVER_X, DRIVER_FLOOR, DRIVER_SEAT_Z), parent=root, variant="driver_seat",
         aisle=-1, **DRIVER)
