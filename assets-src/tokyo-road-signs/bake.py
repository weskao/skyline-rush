"""Bake the original Tokyo roadsign faces using Pillow and Noto Sans CJK JP Bold."""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[2]
TILE, PAD, SCALE = 256, 12, 3
FACE = TILE - 2 * PAD
WHITE, RED, BLUE, YELLOW, BLACK = '#f9f7ed', '#d52c31', '#11629f', '#f7c934', '#202327'


def face(fill, width=232, height=232):
    canvas = Image.new('RGB', (width * SCALE, height * SCALE), fill)
    draw = ImageDraw.Draw(canvas)

    def poly(points, color):
        draw.polygon([(x * SCALE, y * SCALE) for x, y in points], fill=color)

    def line(points, color, weight):
        draw.line([(x * SCALE, y * SCALE) for x, y in points], fill=color, width=weight * SCALE, joint='curve')

    def circle(x, y, radius, color):
        draw.ellipse(tuple(int(p * SCALE) for p in (x - radius, y - radius, x + radius, y + radius)), fill=color)

    def rect(x0, y0, x1, y1, color):
        draw.rectangle(tuple(p * SCALE for p in (x0, y0, x1, y1)), fill=color)

    return canvas, draw, poly, line, circle, rect


def label(draw, font_path, content, x, y, size, color):
    font = ImageFont.truetype(font_path, size * SCALE)
    draw.text((x * SCALE, y * SCALE), content, font=font, fill=color, anchor='mm', language='ja')


def triangle(font, slow=False):
    canvas, draw, poly, _, _, _ = face(RED)
    poly([(7, 4), (225, 4), (116, 224)], WHITE)
    poly([(12, 8), (220, 8), (116, 219)], RED)
    if slow:
        poly([(25, 18), (207, 18), (116, 196)], WHITE)
    color = BLUE if slow else WHITE
    label(draw, font, '徐行' if slow else '止まれ', 116, 57, 50 if slow else 42, color)
    label(draw, font, 'SLOW' if slow else 'STOP', 116, 104, 25 if slow else 30, color)
    return canvas


def regulatory(font, speed=None, stop=False):
    canvas, draw, _, line, circle, _ = face(RED)
    circle(116, 116, 114, WHITE)
    circle(116, 116, 110, RED)
    circle(116, 116, 81, WHITE if speed else BLUE)
    if speed:
        label(draw, font, speed, 116, 116, 103, BLUE)
    else:
        line([(46, 66), (186, 166)], RED, 24)
        if stop:
            line([(46, 166), (186, 66)], RED, 24)
    return canvas


def one_way(left):
    canvas, _, poly, _, _, rect = face(BLUE, 320, 187)
    rect(5, 5, 315, 182, WHITE)
    rect(10, 10, 310, 177, BLUE)
    arrow = [(31, 94), (131, 29), (131, 71), (291, 71), (291, 117), (131, 117), (131, 159)]
    poly(arrow if left else [(320 - x, y) for x, y in arrow], WHITE)
    return canvas


def crossing():
    canvas, _, poly, _, circle, rect = face(BLUE)
    poly([(116, 8), (226, 162), (226, 226), (6, 226), (6, 162)], WHITE)
    poly([(116, 16), (220, 164), (220, 219), (12, 219), (12, 164)], BLUE)
    circle(119, 64, 12, WHITE)
    poly([(113, 81), (127, 83), (143, 107), (163, 121), (158, 131), (134, 117), (124, 103),
          (120, 130), (141, 152), (155, 196), (142, 200), (128, 163), (111, 146), (97, 172),
          (83, 200), (71, 197), (82, 164), (95, 137), (101, 108), (87, 120), (83, 143),
          (72, 141), (75, 113), (99, 86)], WHITE)
    rect(23, 184, 62, 191, WHITE)
    rect(170, 184, 209, 191, WHITE)
    rect(19, 205, 213, 212, WHITE)
    return canvas


def guide(font, jp, en):
    canvas, _, poly, _, _, rect = face(BLUE, 608, 232)
    rect(5, 5, 603, 227, WHITE)
    rect(10, 10, 598, 222, BLUE)
    poly([(94, 43), (150, 109), (113, 109), (113, 190), (75, 190), (75, 109), (38, 109)], WHITE)
    draw = ImageDraw.Draw(canvas)
    label(draw, font, jp, 372, 92, 60, WHITE)
    label(draw, font, en, 372, 153, 39, WHITE)
    return canvas


def warning(kind):
    canvas, _, poly, line, circle, _ = face(YELLOW)
    poly([(116, 4), (228, 116), (116, 228), (4, 116)], BLACK)
    poly([(116, 11), (221, 116), (116, 221), (11, 116)], YELLOW)
    if kind == 'works':
        circle(102, 77, 9, BLACK)
        poly([(103, 88), (114, 92), (120, 104), (137, 108), (133, 114), (114, 111), (106, 104),
              (101, 124), (117, 141), (125, 167), (116, 167), (106, 146), (92, 136), (89, 149),
              (83, 169), (75, 169), (79, 143), (85, 119), (91, 94)], BLACK)
        line([(111, 102), (151, 149)], BLACK, 4)
        poly([(142, 143), (154, 149), (157, 158), (149, 162), (144, 153)], BLACK)
        poly([(129, 169), (136, 160), (143, 163), (152, 157), (163, 158), (178, 169)], BLACK)
        line([(66, 171), (166, 171)], BLACK, 5)
    elif kind == 'merge':
        line([(118, 184), (118, 52)], BLACK, 16)
        line([(64, 145), (91, 128), (109, 109), (118, 90)], BLACK, 13)
    else:
        path = [(81, 161), (84, 145), (91, 129), (103, 115), (119, 104), (141, 96)]
        head = [(132, 76), (167, 91), (143, 123)]
        turn = lambda points: points if kind == 'right' else [(232 - x, y) for x, y in points]
        line(turn(path), BLACK, 17)
        poly(turn(head), BLACK)
    return canvas


def bake(font, output):
    faces = [triangle(font), triangle(font, slow=True), regulatory(font, '30'), regulatory(font, '40'),
             regulatory(font, '50'), one_way(True), one_way(False), crossing(), regulatory(font),
             regulatory(font, stop=True), guide(font, '東京タワー', 'Tokyo Tower'), guide(font, '駅前', 'Station'),
             warning('works'), warning('left'), warning('right'), warning('merge')]
    atlas = Image.new('RGB', (4 * TILE, 4 * TILE))
    for i, artwork in enumerate(faces):
        x, y = (i % 4) * TILE, (i // 4) * TILE
        # Repeat substrate beyond the UV area so signs retain a clean edge at distance.
        atlas.paste(artwork.getpixel((0, 0)), (x, y, x + TILE, y + TILE))
        atlas.paste(artwork.resize((FACE, FACE), Image.Resampling.LANCZOS), (x + PAD, y + PAD))
    draw = ImageDraw.Draw(atlas)
    for i, color in enumerate(('#838b90', '#a3a9ac', '#b3b9bb')):
        draw.rectangle((i * 11, 0, i * 11 + 10, 11), fill=color)
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, lossless=True, method=6)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--font', type=Path, required=True, help='NotoSansCJKjp-Bold.otf')
    parser.add_argument('--output', type=Path, default=ROOT / 'public/materials/tokyo-road-signs/faces.webp')
    args = parser.parse_args()
    bake(str(args.font), args.output)
