"""Turn the scan's smeared vinyl into flat paint with crisp edges, measured in master metres."""
import bpy
import numpy as np

import atlas
import tail
import vinyl

SIZE = 2048  # painted at twice the game texture, so a stripe's edge resolves inside one shipped texel
YELLOW = (1, .812, .0706)  # Solar Sprint's catalogue colour, sRGB
GRAPHITE = (.165, .168, .175)
PAINTS = {'black': (.075, .077, .082), 'graphite': GRAPHITE, 'gloss': (.03, .031, .035), 'chrome': (.62, .64, .67),
          'hole': (.012, .012, .014), 'rib': (.115, .117, .124)}
GRILLE_TOP = [(0, .44), (.45, .457), (.56, .474), (.63, .508), (.9, .524), (1.1, .54)]  # |lateral|, height: the bumper's crease


def measure(material, image, folder):
    """Keep the raw scan colour and the body coordinates of every texel, so paint can change without a new bake."""
    position, normal = tail.maps(material, SIZE)
    np.savez(folder / 'bake.npz', colour=tail.pixels(image), position=position.astype('f'), normal=normal.astype('f'))


def blur(field, sigma):
    radius = int(np.ceil(sigma * 2.5))
    kernel = np.exp(-.5 * (np.arange(-radius, radius + 1) / sigma) ** 2)
    for axis in (0, 1):
        field = sum(w * np.roll(field, i - radius, axis) for i, w in enumerate(kernel / kernel.sum()))
    return field


def widest(field, radius):
    """Largest value in the square around each texel."""
    for axis in (0, 1):
        reach = 1
        while reach <= radius:
            step = min(reach, radius - reach + 1)
            field = np.maximum.reduce([field, np.roll(field, step, axis), np.roll(field, -step, axis)])
            reach += step
    return field


def crisp(field, level=.5):
    """Cut a smeared field at `level` with an edge one texel wide, however soft the scan left it."""
    slope = np.hypot(*(np.roll(field, -1, axis) - np.roll(field, 1, axis) for axis in (0, 1))) / 2
    return np.clip((field - level) / np.maximum(slope, .02) + .5, 0, 1)


def keep_front(out, colour, position):
    """The bumper, fender tops and bonnet sides keep the scan's own shading and stripes, in the livery's yellow."""
    x, y, z = np.abs(position[:, :, 0]), position[:, :, 1], position[:, :, 2]
    side = tail.ramp(x, .37, .43)
    fender = side * np.maximum(tail.ramp(y, 1.05, 1.2) * tail.ramp(z, .74, .84), tail.ramp(y, 1.6, 1.7))
    bumper = tail.ramp(y, 1.6, 1.7) * tail.ramp(np.interp(x, *zip(*GRILLE_TOP)) - z, 0, .012)
    weight = np.maximum(fender, bumper) * (z > -.5)
    gold = np.minimum(colour[:, :, 0], colour[:, :, 1]) - colour[:, :, 2]
    own = np.median(colour[(weight > .5) & (gold > .45)], axis=0)
    tint = 1 + np.clip(gold / .45, 0, 1)[:, :, None] * (np.asarray(YELLOW, 'f') / own - 1)
    out += weight[:, :, None] * (np.clip(colour * tint, 0, 1) - out)


def compose(colour, position, normal):
    colour = tail.repaint(colour, position, normal)[:, :, :3]
    x, y, z = np.moveaxis(position, 2, 0)
    x = np.abs(x)
    r, g, b = np.moveaxis(colour, 2, 0)
    gold = blur(np.minimum(r, g) - b, 2.5)
    mask = crisp(gold / np.maximum(widest(gold, 14), .34))
    for _ in range(3):
        mask = crisp(blur(mask, 3))  # round off the teeth the scan's own pixels left along the slashes
    scanned = widest(mask, 5)
    gap = vinyl.lay(mask, position, normal)
    lens = crisp(blur(r - 2.2 * np.maximum(g, b), 1) / .3)
    # Dark panels: keep the scan's seams and vents, drop the reflections it baked in.
    light = colour.max(axis=2)
    plain = (1 - scanned) * (1 - lens) * (z > -.5)
    ground = blur(light * plain, 9) / np.maximum(blur(plain, 9), 1e-3)
    seam = 1 - (1 - scanned) * (1 - np.clip(light / np.maximum(ground, .02) * 1.12, .3, 1))
    lamp = (y < -1.9) & (x > .38) & (z > .84) & (z < 1) | (y < -2.3) & (x < .33) & (z > .99) & (z < 1.05)
    panel = np.where(lamp[:, :, None], colour, np.asarray(GRAPHITE, 'f') * seam[:, :, None])
    out = panel + mask[:, :, None] * (np.asarray(YELLOW, 'f') - panel)
    out += lens[:, :, None] * (np.asarray(tail.RED, 'f') - out)
    out *= 1 - .8 * gap[:, :, None]
    keep_front(out, colour, position)
    atlas.paint_card(out, position, PAINTS)
    return out


def paint(material, folder):
    with np.load(folder / 'bake.npz') as bake:
        out = compose(*(bake[name] for name in ('colour', 'position', 'normal')))
    image = next(n for n in material.node_tree.nodes if n.type == 'TEX_IMAGE').image
    half = SIZE // 2
    pixels = np.ones((half, half, 4), 'f')
    pixels[:, :, :3] = out.reshape(half, 2, half, 2, 3).mean(axis=(1, 3))
    image.scale(half, half)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
