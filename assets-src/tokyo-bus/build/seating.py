"""Seats owner (SPEC.md "Owners"): the parametric seat builder lives in seat.py (to be written by the seat owner) and
this module places every seat per the floor plan. NEAR (LOD0 only); LOD1 and LOD2 carry no seats.
"""
from bus_geom import box, merge, part


def pre(cols, mats):
    seats = []
    for z in (-2.55, -1.45, -0.35, 2.55, 3.65):
        for x in (-0.84, 0.84):
            seats += [box(x - 0.25, x + 0.25, 1.07, 1.21, z - 0.33, z + 0.08),
                      box(x - 0.23, x + 0.23, 1.19, 1.78, z, z + 0.13)]
    seats += [box(0.45, 0.97, 1.08, 1.22, -4.16, -3.69), box(0.45, 0.97, 1.21, 1.98, -3.79, -3.64)]   # driver
    part("cabin_seats", cols["NEAR"], *merge(*seats), mats["bus_seat"])
