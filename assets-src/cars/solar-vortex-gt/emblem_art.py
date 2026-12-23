"""Draw the sun vortex emblem: nine flames swept round a burning core on a black disc with a gold rim.

Run from the repository root with Pillow: python3 assets-src/cars/solar-vortex-gt/emblem_art.py
Writes emblem.png beside this file; emblem.py packs it and raises the same flames in relief.
Original artwork for this project. Lengths are fractions of the disc radius."""
import math
from pathlib import Path

FLAMES, RIM, CORE = 9, .925, .2  # rim: its inner edge; core: outer edge of the pale ring
SIZE, SCALE = 256, 8  # shipped pixels, supersampling
FIRE = [(0, 0xfffbe0), (.3, 0xffd21f), (.55, 0xff7a00), (.78, 0xff1f4b), (.95, 0xb01cff)]
HEART = [(0, 0xffffff), (.06, 0xfff0a8), (.11, 0xffb300)]
GOLD, PALE, DARK = (255, 207, 58), (255, 232, 154), (10, 11, 16)


def flame(index, t):
    """Radius, spine angle and half width (radians) at t along a flame. Zero is up, angles run clockwise."""
    half = .30 * math.sin(math.pi * t ** .62) ** .9 * (1 - .45 * t) if 0 < t < 1 else 0
    return .24 + .66 * t, index * math.tau / FLAMES + 1.35 * t ** 1.15, half


def paint():
    import numpy as np
    from PIL import Image, ImageChops, ImageDraw, ImageFilter
    size = SIZE * SCALE
    radius = size / 2 - SCALE  # one shipped texel of margin
    yy, xx = np.mgrid[0:size, 0:size]
    distance = np.hypot(xx - size / 2, yy - size / 2) / radius

    def ramp(stops):
        channels = [np.interp(distance, [s for s, _ in stops], [(c >> shift) & 255 for _, c in stops]) for shift in (16, 8, 0)]
        return Image.fromarray(np.dstack(channels).astype('uint8'))

    def at(r, angle):
        return size / 2 + radius * r * math.sin(angle), size / 2 - radius * r * math.cos(angle)

    def disc(r, fill):
        draw.ellipse([size / 2 - radius * r, size / 2 - radius * r, size / 2 + radius * r, size / 2 + radius * r], fill=fill)

    image = Image.new('RGB', (size, size), GOLD)  # the corners sit outside the mesh; gold keeps mips clean
    draw = ImageDraw.Draw(image)
    disc(RIM, DARK)
    flames, spines = Image.new('L', image.size), Image.new('L', image.size)
    for i in range(FLAMES):
        points = [flame(i, k / 40) for k in range(41)]
        ImageDraw.Draw(flames).polygon([at(r, a + w) for r, a, w in points] + [at(r, a - w) for r, a, w in points[::-1]], fill=255)
        ImageDraw.Draw(spines).line([at(r, a) for r, a, _ in points[4:-4]], fill=190, width=int(.013 * radius), joint='curve')
    fire, inside = ramp(FIRE), Image.new('L', image.size)
    ImageDraw.Draw(inside).ellipse([size / 2 - radius * RIM, size / 2 - radius * RIM, size / 2 + radius * RIM, size / 2 + radius * RIM], fill=255)
    halo = flames.filter(ImageFilter.GaussianBlur(.03 * radius)).point(lambda v: v * .55)
    image.paste(fire, mask=ImageChops.multiply(halo, inside))
    image.paste(fire, mask=flames)
    image.paste((255, 246, 208), mask=spines)
    disc(CORE, PALE)
    disc(CORE - .035, DARK)
    heart = Image.new('L', image.size)
    ImageDraw.Draw(heart).ellipse([size / 2 - radius * .11, size / 2 - radius * .11, size / 2 + radius * .11, size / 2 + radius * .11], fill=255)
    image.paste(ramp(HEART), mask=heart)
    image.resize((SIZE, SIZE), Image.LANCZOS).save(Path(__file__).with_name('emblem.png'), optimize=True)


if __name__ == '__main__':
    paint()
