"""Paint the Solar Vortex GT cockpit atlas (base colour + emission) from cabin-atlas.json.

Run from the repository root with Pillow: python3 assets-src/cars/solar-vortex-gt/cabin_atlas.py
Writes cabin-atlas.png and cabin-emission.png beside this file; build.py packs both into solar_cabin.
References: docs/designs/solar-vortex-gt-interior/details-gpt-image-2-6/ (01 seat pad and stitching,
04 cluster and switches, 05 floor, door card and pedals). The instruments are not wired to the game:
every display shows its standby page (dashes), never a sample gear or speed."""
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SPEC = json.loads((HERE / 'cabin-atlas.json').read_text())
RECTS = SPEC['rects']
YELLOW, RED, BLACK = (247, 190, 22), (206, 32, 30), (14, 15, 17)
STITCH = (226, 166, 18)


def font(size):
    return ImageFont.load_default(size=size)


def box(name, inset=0):
    x, y, w, h = RECTS[name]
    return x + inset, y + inset, x + w - 1 - inset, y + h - 1 - inset


def text(draw, xy, label, size, fill, anchor='la'):
    draw.text(xy, label, font=font(size), fill=fill, anchor=anchor)


def carbon(draw):
    """2x2 twill: alternating tows with a soft sheen, period 16 px."""
    x0, y0, x1, y1 = box('carbon')
    for y in range(y0, y1 + 1, 8):
        for x in range(x0, x1 + 1, 8):
            k = ((x - x0) // 8 + (y - y0) // 8) % 4
            warp = k < 2
            base = 34 if warp else 24
            draw.rectangle((x, y, x + 7, y + 7), fill=(base, base + 2, base + 5))
            if warp:
                draw.line((x + 1, y + 2, x + 6, y + 2), fill=(52, 55, 60))
            else:
                draw.line((x + 2, y + 1, x + 2, y + 6), fill=(44, 46, 51))


def stitched(draw, rect, step=12, inset=10):
    x0, y0, x1, y1 = rect
    x0, y0, x1, y1 = x0 + inset, y0 + inset, x1 - inset, y1 - inset
    for x in range(x0, x1 - 4, step):
        draw.line((x, y0, x + 6, y0), fill=STITCH, width=2)
        draw.line((x, y1, x + 6, y1), fill=STITCH, width=2)
    for y in range(y0, y1 - 4, step):
        draw.line((x0, y, x0, y + 6), fill=STITCH, width=2)
        draw.line((x1, y, x1, y + 6), fill=STITCH, width=2)


def fabric(draw, name, base):
    x0, y0, x1, y1 = box(name)
    draw.rectangle((x0, y0, x1, y1), fill=base)
    for y in range(y0, y1, 3):
        shade = base[0] + (3 if (y // 3) % 2 else -2)
        draw.line((x0, y, x1, y), fill=(shade, shade, shade + 2))


def quilt(canvas, draw, name):
    """Removable pad: black fabric, diamond quilting and a fine yellow double stitch.
    The diagonals are drawn on a tile so they never cross into a neighbouring rect."""
    fabric(draw, name, (22, 22, 25))
    x0, y0, x1, y1 = box(name)
    w, h = x1 - x0 + 1, y1 - y0 + 1
    tile = canvas.crop((x0, y0, x1 + 1, y1 + 1))
    pen = ImageDraw.Draw(tile)
    for k in range(-h, w + h, 36):
        for a, b in (((k, 0), (k + h, h)), ((k, 0), (k - h, h))):
            pen.line((a, b), fill=(44, 44, 48), width=3)
            pen.line((a, b), fill=STITCH, width=1)
    canvas.paste(tile, (x0, y0))
    stitched(draw, box(name), 10, 6)
    stitched(draw, box(name), 10, 12)


def perforated(draw):
    x0, y0, x1, y1 = box('perforated')
    draw.rectangle((x0, y0, x1, y1), fill=(26, 26, 29))
    for y in range(y0 + 6, y1, 10):
        for x in range(x0 + 6 + (y // 10 % 2) * 5, x1, 10):
            draw.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(8, 8, 9))


def floor(draw):
    """Anti-slip floor: dark rubber with raised diamond studs."""
    x0, y0, x1, y1 = box('floor')
    draw.rectangle((x0, y0, x1, y1), fill=(30, 31, 33))
    for y in range(y0 + 8, y1, 16):
        for x in range(x0 + 8 + (y // 16 % 2) * 8, x1, 16):
            draw.polygon([(x, y - 5), (x + 5, y), (x, y + 5), (x - 5, y)], fill=(58, 59, 62))
            draw.line((x - 4, y + 1, x, y + 5), fill=(18, 18, 20))


def bolt_head(draw, cx, cy, r):
    pts = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in [i * math.pi / 3 for i in range(6)]]
    draw.polygon(pts, fill=(150, 152, 156), outline=(70, 72, 76))
    draw.ellipse((cx - r * .45, cy - r * .45, cx + r * .45, cy + r * .45), fill=(96, 98, 102))


def door_card(draw):
    x0, y0, x1, y1 = box('card')
    for y in range(y0, y1 + 1, 8):
        for x in range(x0, x1 + 1, 8):
            k = ((x - x0) // 8 + (y - y0) // 8) % 4
            v = 32 if k < 2 else 23
            draw.rectangle((x, y, x + 7, y + 7), fill=(v, v + 2, v + 5))
    draw.rounded_rectangle((x0 + 40, y0 + 40, x1 - 40, y1 - 40), 18, outline=(12, 12, 14), width=6)
    draw.rounded_rectangle((x0 + 46, y0 + 46, x1 - 46, y1 - 46), 14, outline=(58, 60, 64), width=2)
    for cx in (x0 + 22, x1 - 22, (x0 + x1) // 2):
        for cy in (y0 + 22, y1 - 22):
            bolt_head(draw, cx, cy, 9)


def bar_display(draw, name):
    x0, y0, x1, y1 = box(name)
    draw.rectangle((x0, y0, x1, y1), fill=(10, 11, 13))
    draw.rectangle((x0 + 8, y0 + 8, x1 - 8, y1 - 8), fill=(4, 6, 8), outline=(40, 42, 46), width=2)
    return x0, y0, x1, y1


def cluster(draw, glow):
    """Driver cluster on standby: unlit shift-light row, empty gear, dashed speed and lap delta."""
    x0, y0, x1, y1 = bar_display(draw, 'display')
    colours = [(40, 190, 70)] * 5 + [(240, 180, 20)] * 4 + [(220, 40, 30)] * 3
    for i, colour in enumerate(colours):
        cx = x0 + 40 + i * 28
        glow.ellipse((cx - 8, y0 + 22, cx + 8, y0 + 38), fill=tuple(c // 5 for c in colour))
        draw.ellipse((cx - 8, y0 + 22, cx + 8, y0 + 38), fill=tuple(c // 3 for c in colour), outline=(60, 60, 64))
    mid = (x0 + x1) // 2
    for target, dim in ((draw, 1), (glow, 2)):
        tone = lambda c: tuple(v // dim for v in c)
        text(target, (mid, y0 + 118), '-', 96, tone((255, 255, 255)), 'mm')
        text(target, (mid, y0 + 60), 'GEAR', 18, tone((170, 172, 178)), 'mm')
        text(target, (x0 + 30, y0 + 120), '---', 44, tone((255, 255, 255)), 'lm')
        text(target, (x0 + 30, y0 + 160), 'KM/H', 18, tone((170, 172, 178)), 'lm')
        text(target, (x1 - 30, y0 + 120), '--.--', 34, tone(YELLOW), 'rm')
        text(target, (x1 - 30, y0 + 160), 'DELTA', 18, tone((170, 172, 178)), 'rm')
        text(target, (mid, y1 - 22), 'STANDBY', 18, tone((120, 200, 255)), 'mm')


def lap_display(draw, glow):
    x0, y0, x1, y1 = bar_display(draw, 'lap')
    for target, dim in ((draw, 1), (glow, 2)):
        text(target, (x0 + 22, (y0 + y1) // 2), 'LAP', 22, tuple(v // dim for v in YELLOW), 'lm')
        text(target, (x1 - 22, (y0 + y1) // 2), '--:--.---', 38, tuple(v // dim for v in (255, 255, 255)), 'rm')


SWITCHES = ['IGN', 'START', 'RAIN', 'LIGHTS', 'AUX', 'WIPER', 'PIT']


def switch_panel(draw, glow):
    x0, y0, x1, y1 = box('switches')
    draw.rectangle((x0, y0, x1, y1), fill=(20, 21, 24))
    pitch = (x1 - x0 - 120) / len(SWITCHES)
    for i, label in enumerate(SWITCHES):
        cx = x0 + 20 + pitch * (i + .5)
        draw.rounded_rectangle((cx - 16, y0 + 40, cx + 16, y0 + 92), 6, fill=(40, 42, 46), outline=(90, 92, 96))
        draw.rectangle((cx - 5, y0 + 46, cx + 5, y0 + 70), fill=(176, 178, 182))
        text(draw, (cx, y0 + 18), label, 14, (230, 230, 232), 'mm')
        glow.ellipse((cx - 4, y0 + 100, cx + 4, y0 + 108), fill=(10, 60, 20))
        draw.ellipse((cx - 4, y0 + 100, cx + 4, y0 + 108), fill=(30, 120, 40))
    cx, cy = x1 - 52, (y0 + y1) // 2
    draw.ellipse((cx - 40, cy - 40, cx + 40, cy + 40), fill=(240, 190, 20))
    draw.ellipse((cx - 26, cy - 26, cx + 26, cy + 26), fill=RED, outline=(90, 10, 10), width=3)
    text(draw, (cx, y0 + 12), 'MAIN CUT-OFF', 12, (240, 240, 240), 'mm')


def sill_plate(draw):
    x0, y0, x1, y1 = box('sillplate')
    for y in range(y0, y1 + 1):
        v = 120 + (y * 7 % 13)
        draw.line((x0, y, x1, y), fill=(v, v + 2, v + 5))
    text(draw, ((x0 + x1) // 2, (y0 + y1) // 2), 'SOLAR VORTEX GT', 22, (24, 24, 26), 'mm')
    for cx in (x0 + 12, x1 - 12):
        bolt_head(draw, cx, (y0 + y1) // 2, 6)


def webbing(draw, name):
    """Black ribbed webbing: a yellow stitch along each edge and yellow boxed bar tacks (reference 02)."""
    x0, y0, x1, y1 = box(name)
    draw.rectangle((x0, y0, x1, y1), fill=(24, 24, 27))
    for x in range(x0 + 2, x1, 4):
        draw.line((x, y0, x, y1), fill=(10, 10, 12))
    for x in (x0 + 7, x1 - 8):
        for y in range(y0, y1 - 6, 12):
            draw.line((x, y, x, y + 7), fill=STITCH, width=3)
    for y in range(y0 + 20, y1 - 90, 120):
        draw.rectangle((x0 + 15, y, x1 - 15, y + 34), outline=STITCH, width=2)
        for a, b in ((y, y + 34), (y + 34, y)):
            draw.line((x0 + 15, a, x1 - 15, b), fill=STITCH, width=2)


def pedal_face(draw, name, slots):
    x0, y0, x1, y1 = box(name)
    draw.rectangle((x0, y0, x1, y1), fill=(170, 172, 176))
    step = (y1 - y0) // (slots + 1)
    for i in range(1, slots + 1):
        y = y0 + i * step
        draw.rounded_rectangle((x0 + 14, y - 5, x1 - 14, y + 5), 5, fill=(36, 37, 40))
    for cx, cy in ((x0 + 9, y0 + 9), (x1 - 9, y0 + 9), (x0 + 9, y1 - 9), (x1 - 9, y1 - 9)):
        bolt_head(draw, cx, cy, 6)


def buckle(draw):
    """Six-point cam-lock buckle: alloy disc with a turn plate and a red release arrow."""
    x0, y0, x1, y1 = box('buckle')
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    draw.rectangle((x0, y0, x1, y1), fill=(120, 122, 126))
    draw.ellipse((x0 + 8, y0 + 8, x1 - 8, y1 - 8), fill=(196, 198, 202), outline=(70, 72, 76), width=3)
    draw.ellipse((x0 + 30, y0 + 30, x1 - 30, y1 - 30), fill=(150, 152, 156))
    draw.polygon([(cx - 6, cy + 18), (cx + 6, cy + 18), (cx, cy - 22)], fill=RED)


def rim(draw):
    """Wheel grip: black alcantara with a yellow 12 o'clock band."""
    fabric(draw, 'rim', (24, 24, 27))
    x0, y0, x1, y1 = box('rim')
    mid = (x0 + x1) // 2
    draw.rectangle((mid - 10, y0, mid + 10, y1), fill=YELLOW)


def vent(draw):
    x0, y0, x1, y1 = box('vent')
    draw.rectangle((x0, y0, x1, y1), fill=(16, 16, 18))
    for y in range(y0 + 6, y1 - 4, 9):
        draw.rectangle((x0 + 6, y, x1 - 6, y + 3), fill=(80, 82, 86))


def hub(draw):
    x0, y0, x1, y1 = box('hub')
    draw.rectangle((x0, y0, x1, y1), fill=(20, 20, 22))
    for cx in (x0 + 20, x1 - 20):
        draw.ellipse((cx - 12, y0 + 20, cx + 12, y0 + 44), fill=(200, 30, 28) if cx < x1 - 30 else (30, 120, 200))
    text(draw, ((x0 + x1) // 2, y1 - 12), 'PIT  N', 12, (230, 230, 232), 'mm')


SOLIDS = {
    'yellow': YELLOW, 'red': RED, 'rubber': (22, 22, 24), 'alloy': (160, 163, 168), 'plate': (96, 98, 103),
    'bolt': (176, 178, 182), 'steel': (128, 131, 136), 'glass': (12, 14, 16), 'blue': (30, 110, 200),
    'green': (40, 170, 70), 'amber': (240, 160, 20),
}


def paint():
    size = SPEC['size']
    base = Image.new('RGB', (size, size), BLACK)
    emit = Image.new('RGB', (size, size), (0, 0, 0))
    draw, glow = ImageDraw.Draw(base), ImageDraw.Draw(emit)
    for name, colour in SOLIDS.items():
        draw.rectangle(box(name), fill=colour)
    for name in ('blue', 'green', 'amber'):
        glow.rectangle(box(name), fill=tuple(c // 3 for c in SOLIDS[name]))
    carbon(draw)
    quilt(base, draw, 'pad')
    quilt(base, draw, 'quilt')
    fabric(draw, 'alcantara', (28, 28, 31))
    perforated(draw)
    floor(draw)
    door_card(draw)
    cluster(draw, glow)
    lap_display(draw, glow)
    switch_panel(draw, glow)
    sill_plate(draw)
    webbing(draw, 'webbing')
    webbing(draw, 'strap')
    pedal_face(draw, 'pedal', 4)
    pedal_face(draw, 'deadpedal', 6)
    buckle(draw)
    rim(draw)
    vent(draw)
    hub(draw)
    for name in ('plate', 'bolt'):
        x0, y0, x1, y1 = box(name)
        bolt_head(draw, (x0 + x1) // 2, (y0 + y1) // 2, min(x1 - x0, y1 - y0) // 4)
    return base, emit


if __name__ == '__main__':
    colour, emission = paint()
    colour.save(HERE / 'cabin-atlas.png', optimize=True)
    emission.save(HERE / 'cabin-emission.png', optimize=True)
    print('wrote', HERE / 'cabin-atlas.png', HERE / 'cabin-emission.png')
