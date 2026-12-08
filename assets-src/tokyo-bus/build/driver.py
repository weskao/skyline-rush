"""Driver area and front entry owner (SPEC.md "Owners"): RHD wheel and column, dash, cluster, pedals, switches,
interior mirrors, partition, fare machine, IC reader, entry handrails and step. NEAR (LOD0 only). The driver seat
itself comes from seat.py (the seat owner's `seat(kind="driver")`), placed here.
"""
import math

from bus_geom import box, cylinder, merge, part


def pre(cols, mats):
    driver = [box(0.41, 1.10, 1.13, 1.52, -4.86, -4.52)]
    hub = (0.72, 1.60, -4.58)
    for i in range(10):
        a, b = (2 * math.pi * j / 10 for j in (i, i + 1))
        ends = [(hub[0] + 0.18 * math.cos(angle), hub[1] + 0.13 * math.sin(angle),
                 hub[2] + 0.12 * math.sin(angle)) for angle in (a, b)]
        driver.append(cylinder(*ends, 0.018, 0.018, 4, cap=False))
    part("driver_station", cols["NEAR"], *merge(*driver), mats["bus_trim"])
