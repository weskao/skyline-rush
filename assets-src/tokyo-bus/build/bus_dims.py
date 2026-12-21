"""TOK-BUS-01 shared dimensions and material palette (the contract every builder module reads; see ../SPEC.md).

Three.js car space: Y up, nose toward -Z, metres, origin on the ground at the body centre, passenger doors on the
left (-X), right-hand drive (driver at +X). Owned by the integration owner: a builder module never edits this file.
"""
DESTINATION = "渋谷駅"

# Measured on ref/left.png at 87.8 px per metre (overall height 3.3 m with the roof unit, asset-brief.md SCALE).
HALF_L, HALF_W = 5.0, 1.3          # PRE-phase (unscaled) half width; the body is built 2.6 m wide then fitted
WIDTH_SCALE = 2.49 / (2 * HALF_W)  # Isuzu Erga body width, excluding mirrors
HALF_W_TRUE = HALF_W * WIDTH_SCALE  # 1.245 m: the outer skin half width in true metres (POST phase)
FLOOR, ROOF, AC_TOP = 0.30, 2.96, 3.29   # body underside, roof skin, top of the A/C pod
GROUND = 0.02                      # tyre bottom, the Roadster's and the GT's ground offset
TYRE_R, TYRE_W = 0.48, 0.30
HUB_X = 1.10 * WIDTH_SCALE         # true-metre hub offset from the centreline
HUB_Y = GROUND + TYRE_R
AXLE_Z = {"f": -2.36, "r": 2.86}   # front overhang 2.64 m, wheelbase 5.22 m
ARCH_R = 0.56
WINDSCREEN_LO = 1.29              # bottom of the windscreen cut, behind the lower black strip
REAR_WINDOW = (1.11, 1.92, 2.66)  # glass half-width before width fitting, sill and head
SILL, HEAD = 1.39, 2.70            # side window band
BAND_LO, BAND_HI, BAND_AFT_LO = 0.805, 1.235, 0.92  # aft of the left middle door and on the tail
DOORS = ((-4.48, -3.12), (0.88, 2.10))   # left side: front entry, middle (exit, wheelchair) door
NOZZLE = (0.45, 4.97)              # rear nozzles (y, z)

# Interior envelope, true metres (POST phase). The body's cabin cut is x +-1.17 unscaled = +-1.12 true.
CABIN_HALF_W = 1.17 * WIDTH_SCALE  # inner wall face
CABIN_FLOOR = 0.44                 # low floor, nose to the middle door
TUB_TOP = 1.07                    # level seat plinth above the wheel tubs
CABIN_CEIL = 2.73                  # underside of the roof skin
PLATFORM_Y, PLATFORM_Z = 0.84, 2.30   # raised rear platform: from z 2.30 to the rear wall, two 0.20 m steps 2.10-2.30
DRIVER_X = 0.75                    # driver seat centre (right-hand drive)
DRIVER_FLOOR, DRIVER_SEAT_Z = 0.60, -3.95   # driver platform top; driver seat origin z (wheel hub at z -4.58)

# Floor-plan seat rows and poles share the same cabin centreline and aisle edges, in true metres.
SEAT_WALL_GAP, DOUBLE_SEAT_W = 0.03, 0.78
SEAT_ROW_X = CABIN_HALF_W - SEAT_WALL_GAP - DOUBLE_SEAT_W / 2
POLE_X = {1: 0.22, -1: -0.43}
STEP_Y = (CABIN_FLOOR + PLATFORM_Y) / 2
POLE_POSITIONS = (
    (1, -1.46, CABIN_FLOOR), (1, -0.36, CABIN_FLOOR), (1, 0.77, CABIN_FLOOR), (1, 2.13, STEP_Y),
    (1, 2.65, PLATFORM_Y), (1, 3.63, PLATFORM_Y), (1, 4.15, PLATFORM_Y),
    (-1, 2.24, STEP_Y), (-1, 4.15, PLATFORM_Y),
)

# name: (base colour rgb linear, metallic, roughness, extra). *_paint and *_light are driven by the runtime rig.
# Runtime: every non-emissive material is one instanced lit draw, every emissive one an unlit lamp draw
# (src/tokyo-traffic-models.ts SLOTS). Add a material only through the integration owner.
MATERIALS = {
    "bus_paint": ((0.76, 0.73, 0.64), 0.10, 0.32, {"coat": 0.6, "coat_rough": 0.12}),    # cream shell, inner panels
    "bus_livery": ((0.012, 0.065, 0.032), 0.10, 0.32, {"coat": 0.6, "coat_rough": 0.12}),  # dark green band
    "bus_glass": ((0.25, 0.39, 0.46), 0.16, 0.12, {"alpha": 0.31}),  # tinted safety glass (LOD0)
    "bus_glass_dark": ((0.09, 0.125, 0.145), 0.30, 0.10, {}),        # opaque window, LOD1 (FAR) only
    "bus_lens": ((0.02, 0.025, 0.03), 0.20, 0.05, {"alpha": 0.12}),   # lamp lenses, board cover: keeps the lit face hue
    "bus_cabin": ((0.52, 0.32, 0.10), 0.04, 0.42, {"emit": (1.0, 0.68, 0.30), "emit_strength": 0.44}),  # warm LEDs
    "bus_mirror": ((0.77, 0.84, 0.88), 0.94, 0.095, {}),           # mirror glass, chrome, lamp reflectors
    "bus_trim": ((0.015, 0.016, 0.018), 0.20, 0.50, {}),           # black plastic, rubber seals, dash
    "bus_tire": ((0.03, 0.03, 0.035), 0.0, 0.82, {}),
    "bus_rim": ((0.62, 0.63, 0.64), 0.80, 0.34, {}),               # brushed metal: rims, seat frames, fittings
    "bus_seat": ((0.010, 0.045, 0.026), 0.0, 0.86, {}),            # dark-green moquette
    "bus_seat_priority": ((0.025, 0.030, 0.090), 0.0, 0.86, {}),   # priority-seat moquette (blue)
    "bus_pole": ((0.80, 0.55, 0.02), 0.25, 0.38, {}),              # safety yellow: poles, edge markings
    "bus_floor": ((0.11, 0.115, 0.12), 0.0, 0.78, {}),             # grey non-slip floor
    "bus_light": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.03, 0.03), "emit_strength": 2.6}),
    "bus_lamp": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.93, 0.80), "emit_strength": 3.5}),
    "bus_led": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.42, 0.02), "emit_strength": 1.8}),  # amber
    "bus_display": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.42, 0.02), "emit_strength": 1.8}),  # LED board LOD0
    "bus_display_low": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.42, 0.02), "emit_strength": 1.8}),  # LOD1
    "bus_nozzle": ((0.30, 0.30, 0.32), 0.90, 0.26, {}),
    "bus_fan": ((0.165, 0.219, 0.254), 0.65, 0.45, {}),
}
