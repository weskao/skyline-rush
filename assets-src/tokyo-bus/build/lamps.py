"""Lamps and LED destination boards owner (SPEC.md "Owners"): head, position, fog, turn, side marker, tail, brake,
reverse, plate lamps and the 渋谷駅 boards. Blinking lamps live under turn_signal_l / turn_signal_r (runtime mounts).
"""
from bus_dims import HALF_L
from bus_geom import box, cylinder, destination, merge, part
from roadster_geom import node


def pre(cols, mats):
    c, front, rear = cols["SHELL"], -HALF_L, HALF_L
    lamps = [cylinder((s * x, y, front - 0.014), (s * x, y, front), r, r, 12) for s in (-1, 1) for x, y, r in ((0.78, 0.69, 0.085), (1.00, 0.69, 0.085), (0.92, 0.42, 0.05))]
    part("headlamp", c, *merge(*lamps), mats["bus_lamp"])
    part("tail_light", c, *merge(*[box(s * 1.08, s * 1.22, 0.78, 1.34, rear - 0.01, rear + 0.016) for s in (-1, 1)]), mats["bus_light"])
    signals = node("turn_signals", c)
    for s, side in ((-1, "l"), (1, "r")):
        part("turn_signal_" + side, c, *box(s * 1.08, s * 1.22, 1.36, 1.62, rear - 0.01, rear + 0.016), mats["bus_led"], signals)
    destination("destination_front", c, mats["bus_led"], (0, 2.73, front - 0.018), 0.30, True)
    destination("destination_rear", c, mats["bus_led"], (0, 2.64, rear + 0.020), 0.20, False)
