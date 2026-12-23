"""Draw the fire vortex emblem: three flames wound into a white-hot heart, on a black disc with a gold rim.

Run from the repository root with Pillow: python3 assets-src/cars/solar-vortex-gt/emblem_art.py
Writes emblem.png and emblem-normal.png beside this file; emblem.py packs both.
Original artwork for this project. Lengths are fractions of the disc radius. Zero is up, angles run clockwise."""
import math
from pathlib import Path

ARMS, TWIST, RIM = 3, 2.4, .925  # twist: how tightly the flames wind; rim: its inner edge
SIZE, SCALE = 256, 4  # shipped pixels, supersampling
GOLD = 255, 207, 58
# Fire by temperature: soot, ember, red, orange, yellow, white-hot.
HEAT = [(0, 0x08070a), (.13, 0x2a0503), (.27, 0x8c1003), (.42, 0xd93206), (.58, 0xff6a08), (.74, 0xffa414), (.88, 0xffdc55),
        (1, 0xfffbe6)]


def paint():
    import numpy as np
    from PIL import Image

    def fade(low, high, x):
        t = np.clip((x - low) / (high - low), 0, 1)
        return t * t * (3 - 2 * t)

    def noise(turn, along, seed, cells, rate):
        """Four octaves of smooth noise that close on themselves after one turn."""
        total = 0
        for octave in range(4):
            wrap = cells * 2 ** octave
            table = np.random.default_rng(seed + octave).random((64, wrap))
            x, y = turn * wrap, along * rate * 2 ** octave + 17 * octave
            column, row = np.floor(x).astype(int), np.floor(y).astype(int)
            u, v = fade(0, 1, x - column), fade(0, 1, y - row)
            near, far = ((1 - u) * table[(row + k) % 64, column % wrap] + u * table[(row + k) % 64, (column + 1) % wrap]
                         for k in (0, 1))
            total = total + (near + (far - near) * v) * .5 ** octave / 1.875
        return total

    size = SIZE * SCALE
    yy, xx = np.mgrid[0:size, 0:size]
    x, y = ((v + .5 - size / 2) / (size / 2 - SCALE) for v in (xx, size - 1 - yy))  # one shipped texel of margin
    r = np.hypot(x, y)
    s = np.minimum(r / RIM, 1.2)
    turn = (np.arctan2(x, y) - TWIST * np.log(r / .1 + 1)) / math.tau % 1  # constant along a streamline of the vortex
    warp, fine = noise(turn, s, 5, ARMS * 2, 3) - .5, noise(turn, s, 25, ARMS * 6, 5) - .5
    streak, tongue = noise(turn, s, 45, ARMS * 10, 2.4), 1 - np.abs(2 * noise(turn, s, 65, ARMS * 5, 1.6) - 1)
    # Each flame has one clean leading edge and breaks into licks behind it, more so towards its tip.
    phase = (turn * ARMS + (.45 * warp + .16 * fine) * (.15 + s)) % 1
    width = .88 - .50 * s ** 1.5
    flame = fade(0, .09, phase) * (1 - fade(width * .25, width, phase + .75 * fine * (.25 + s)))
    heat = flame * (1.12 - .70 * s ** 1.25) * (.50 + .55 * streak + .28 * tongue)
    heat += .62 * np.exp(-(r / .2) ** 2) + .55 * np.exp(-(r / .085) ** 2)
    heat *= 1 - fade(.80, .90, r + .1 * (fine + warp))  # the licks die out before the rim
    heat = np.maximum(heat, .2 * np.exp(-((r - .3) / .42) ** 2) * (.3 + 1.1 * streak)).clip(0, 1)

    def save(channels, name):
        image = Image.fromarray(np.dstack(channels).round().clip(0, 255).astype('uint8'))
        image.resize((SIZE, SIZE), Image.LANCZOS).save(Path(__file__).with_name(name), optimize=True)

    inside = r < RIM  # the corners sit outside the mesh; gold keeps mips clean
    save([np.where(inside, np.interp(heat, [t for t, _ in HEAT], [(c >> shift) & 255 for _, c in HEAT]), gold)
          for shift, gold in zip((16, 8, 0), GOLD)], 'emblem.png')
    # The flames stand proud of the disc: a rounded body with the finer licks on top. +Y is up, as glTF wants.
    body = Image.fromarray((np.sqrt(heat) * 65535).astype('uint16')).resize((SIZE, SIZE), Image.BOX)
    height = np.asarray(body, float) / 65535
    soft = height
    for _ in range(3):
        soft = sum(np.roll(soft, (a, b), (0, 1)) for a in (-1, 0, 1) for b in (-1, 0, 1)) / 9
    down, right = np.gradient(5 * soft + 1.5 * height)
    length = np.sqrt(right ** 2 + down ** 2 + 1)
    normal = np.dstack([-right / length, down / length, 1 / length]) * 127.5 + 127.5
    Image.fromarray(normal.round().astype('uint8')).save(Path(__file__).with_name('emblem-normal.png'), optimize=True)


if __name__ == '__main__':
    paint()
