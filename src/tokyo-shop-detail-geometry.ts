import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, OctahedronGeometry, PlaneGeometry, Shape, ShapeGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOKYO_SHOP_LETTERING } from './tokyo-shop-lettering.ts';
import type { TokyoShopVariant } from './tokyo-shop-variants.ts';

// Local +Z faces the road; sizes are metres inside the original cleared house plots.
const FRAME = '#292c32', ROOF = '#26394e', WARM = '#efad64';
const DESIGNS = {
  konbini: { width: 6.2, height: 7.65, wall: '#394954', trim: '#25333e', sign: '#e5f2ff', ink: '#124cbb', glass: '#e8c98c', floors: 2 },
  pharmacy: { width: 6.55, height: 5.95, wall: '#a9b8c1', trim: '#244e85', sign: '#f0f7fa', ink: '#185ea6', glass: '#e4c89a', floors: 1 },
  kissaten: { width: 6.1, height: 5.45, wall: '#82483a', trim: '#563826', sign: '#563a28', ink: '#ffdda6', glass: WARM, floors: 1 },
  greengrocer: { width: 7.4, height: 5.75, wall: '#594235', trim: '#335c52', sign: '#a87a46', ink: '#292523', glass: '#e8ad5e', floors: 1 },
  bookshop: { width: 5.9, height: 5.3, wall: '#7e7970', trim: '#744638', sign: '#b78d60', ink: '#322821', glass: '#c69a60', floors: 1 },
  bakery: { width: 5.35, height: 7.4, wall: '#757a80', trim: '#844d43', sign: '#824a3e', ink: '#ffdda6', glass: '#ffc17b', floors: 2 },
} as const;

function colored(geometry: BufferGeometry, hex: string) {
  const color = new Color(hex);
  const values = new Float32Array(geometry.attributes.position!.count * 3);
  for (let i = 0; i < values.length; i += 3) color.toArray(values, i);
  geometry.setAttribute('color', new BufferAttribute(values, 3));
  return geometry;
}

function batch(parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts);
  for (const geometry of parts) geometry.dispose();
  if (!merged) throw new Error('Invalid Tokyo detailed shop geometry');
  merged.computeBoundingBox();
  return merged;
}

function kit() {
  const solid: BufferGeometry[] = [], glow: BufferGeometry[] = [];
  const put = (g: BufferGeometry, c: string, light = false) => {
    // Octahedra arrive unindexed; join all primitives in the same indexed batches.
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position!.count }, (_, i) => i));
    (light ? glow : solid).push(colored(g, c));
  };
  const box = (c: string, w: number, h: number, d: number, x: number, y: number, z: number, light = false, tilt = 0) =>
    put(new BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), c, light);
  const panel = (c: string, w: number, h: number, x: number, y: number, z: number, light = false) =>
    put(new PlaneGeometry(w, h).translate(x, y, z), c, light);
  const pipe = (c: string, radius: number, length: number, x: number, y: number, z: number, segments = 6) =>
    put(new CylinderGeometry(radius, radius, length, segments).translate(x, y, z), c);
  return { put, box, panel, pipe, finish: () => ({ body: batch(solid), glow: batch(glow) }) };
}
type Kit = ReturnType<typeof kit>;
type Design = typeof DESIGNS[TokyoShopVariant];

function arch(kit: Kit, color: string, w: number, h: number, x: number, y: number, z: number, light: boolean, medium: boolean) {
  const s = new Shape(), r = w / 2;
  s.moveTo(-r, -h / 2);
  s.lineTo(r, -h / 2);
  s.lineTo(r, h / 2 - r);
  s.absarc(0, h / 2 - r, r, 0, Math.PI, false);
  s.lineTo(-r, -h / 2);
  kit.put(new ShapeGeometry(s, medium ? 3 : 6).translate(x, y, z), color, light);
}

function upperWindows(k: Kit, kind: TokyoShopVariant, d: Design, medium: boolean) {
  for (let floor = 0; floor < d.floors; floor++) {
    const y = 4.12 + floor * 2.05;
    const w = d.width * .30, h = kind === 'kissaten' ? 1.65 : 1.28;
    for (const x of [-d.width * .25, d.width * .25]) {
      if (kind === 'kissaten') {
        arch(k, FRAME, w + .18, h + .16, x, y, 2.352, false, medium);
        arch(k, d.glass, w, h, x, y, 2.365, true, medium);
      } else {
        k.box(d.trim, w + .18, h + .16, .12, x, y, 2.35);
        k.panel(floor === 1 && x > 0 ? '#716453' : d.glass, w, h, x, y, 2.42, true);
      }
      k.box(FRAME, .075, h * .85, .07, x, y - .07, 2.45);
      k.box(FRAME, w, .075, .07, x, y - .14, 2.45);
      if (!medium) {
        k.box(d.trim, w + .20, .11, .16, x, y - h / 2 - .08, 2.43);
        k.panel('#715b46', w * .18, h * .80, x - w * .36, y, 2.44);
        k.panel('#71604d', w * .18, h * .80, x + w * .36, y, 2.44);
      }
    }
    // Side and rear windows have actual geometry rather than a blank box façade.
    for (const side of [-1, 1]) {
      const x = side * (d.width / 2 + .014);
      const g = new PlaneGeometry(1.14, .91).rotateY(side * Math.PI / 2).translate(x, y, -.55);
      k.put(g, '#b99763', true);
      if (!medium) k.box(FRAME, .09, .96, .07, x, y, -.55);
    }
    k.put(new PlaneGeometry(1.3, .85).rotateY(Math.PI).translate(-d.width * .19, y, -2.365), '#9e805c', true);
  }
}

function roof(k: Kit, kind: TokyoShopVariant, d: Design, medium: boolean) {
  const pitched = kind === 'kissaten' || kind === 'greengrocer' || kind === 'bookshop';
  if (pitched) {
    const slope = .27, length = 2.78;
    for (const side of [-1, 1]) {
      k.box(ROOF, d.width + .48, .21, length, 0, d.height + .37, side * 1.33, false, side * slope);
      if (!medium) for (let i = 1; i < 13; i++)
        k.box('#314c65', .12, .13, 2.60, (d.width + .37) * (i / 13 - .5), d.height + .48, side * 1.33, false, side * slope);
      if (!medium) for (let i = 0; i < 5; i++) {
        const z = side * (.27 + i * .53);
        k.box('#405367', d.width + .46, .085, .12, 0, d.height + .79 - Math.abs(z) * .27, z);
      }
    }
    k.box('#344758', d.width + .50, .19, .2, 0, d.height + .79, 0);
    // Fill the two gable ends beneath the pitched roof.
    const gable = new Shape();
    gable.moveTo(-2.45, 0); gable.lineTo(2.45, 0); gable.lineTo(0, .68); gable.closePath();
    for (const side of [-1, 1])
      k.put(new ShapeGeometry(gable).rotateY(side * Math.PI / 2).translate(side * (d.width / 2 - .015), d.height - .03, 0), d.wall);
  } else {
    k.box(ROOF, d.width + .24, .18, 4.98, 0, d.height + .04, 0);
    for (const z of [-2.4, 2.4]) k.box(d.trim, d.width + .13, .29, .12, 0, d.height + .25, z);
    for (const side of [-1, 1]) k.box(d.trim, .12, .29, 4.7, side * d.width / 2, d.height + .25, 0);
    if (!medium) k.box('#545d63', .85, .32, .77, -d.width * .27, d.height + .33, -.8);
    if (kind === 'bakery' && !medium) {
      k.box(FRAME, d.width, .06, .065, 0, d.height + .66, 2.35);
      for (const x of [-d.width * .44, 0, d.width * .44]) k.box(FRAME, .05, .43, .05, x, d.height + .47, 2.35);
      for (const side of [-1, 1]) k.box(FRAME, .065, .06, 4.7, side * d.width / 2, d.height + .66, 0);
    }
  }
}

function sign(k: Kit, kind: TokyoShopVariant, d: Design) {
  const board = d.width * .83, y = 2.83, z = 2.56;
  k.box(d.trim, board + .14, .64, .20, 0, y, z);
  k.panel(d.sign, board, .54, 0, y, z + .105, kind === 'konbini' || kind === 'pharmacy');
  const text = TOKYO_SHOP_LETTERING[kind];
  const scale = Math.min(.43 / text.height, (board - .6) / text.width);
  for (const [a, b, c, e] of text.rects) {
    k.panel(d.ink, (b! - a!) * scale, (e! - c!) * scale,
      ((a! + b!) / 2 - text.width / 2) * scale, y + (text.height / 2 - (c! + e!) / 2) * scale, z + .108,
      kind !== 'konbini' && kind !== 'pharmacy');
  }
  if (kind === 'konbini') for (const dy of [-.223, .223]) k.panel('#1d5dc5', board, .065, 0, y + dy, z + .107);
  if (kind === 'pharmacy') {
    k.panel(d.ink, .30, .10, -board * .36, y, z + .108);
    k.panel(d.ink, .10, .30, -board * .36, y, z + .109);
  }
}

function awning(k: Kit, kind: TokyoShopVariant, d: Design, medium: boolean) {
  if (kind === 'konbini' || kind === 'kissaten') return;
  const width = d.width + .12;
  k.box(d.trim, width, .105, .99, 0, 2.51, 2.94, false, .21);
  k.box(d.trim, width, .18, .09, 0, 2.32, 3.42);
  if (!medium) for (let i = 1; i <= 7; i++)
    k.box(kind === 'bookshop' ? '#9c7462' : '#737e76', .035, .045, .99, width * (i / 8 - .5), 2.57, 2.94, false, .21);
  for (const x of [-width * .43, width * .43]) k.box(FRAME, .075, .075, .84, x, 2.39, 2.84);
}

function interior(k: Kit, kind: TokyoShopVariant, width: number, medium: boolean) {
  const w = width - .8, glass = 2.35;
  // Real open doorway and a lit room behind the framing. No transparent pane over the opening.
  k.box('#5c5549', w, .10, 2.45, 0, .22, 1.06);
  k.panel(kind === 'bookshop' ? '#92724c' : '#d9ae77', w, 2.03, 0, 1.39, -.14, true);
  k.box('#343037', w, .15, .15, 0, 2.45, glass);
  k.box(FRAME, w, .12, .14, 0, .33, glass);
  for (const x of [-w / 2, -w * .17, w * .17, w / 2]) k.box(FRAME, .12, 2.1, .16, x, 1.39, glass);
  k.box(FRAME, w * .33, .07, .11, 0, 2.14, glass + .045);
  if (kind === 'bookshop') {
    k.box('#87929a', w * .49, 1.24, .10, -w * .25, 1.84, 2.42);
    for (let j = 0; j < (medium ? 5 : 13); j++)
      k.panel('#58646c', w * .48, .024, -w * .25, 1.25 + j * (medium ? .24 : .093), 2.478);
  }
  if (kind === 'kissaten') {
    // Small wood-and-glass coffee house, not a convenience-store shelf layout.
    k.box('#63412b', w * .43, .91, .60, -w * .19, .73, 1.05);
    k.box('#ad8053', w * .45, .09, .67, -w * .19, 1.23, 1.05);
    k.box('#3b2c28', .48, .40, .36, -w * .28, 1.46, 1.06);
    k.box('#b9ab8b', .25, .20, .22, -w * .12, 1.40, 1.1);
    k.box('#553927', w * .34, .62, .12, w * .32, .61, glass);
    k.box('#65452e', .14, 2.02, .12, w * .32, 1.39, glass);
    for (const x of [-w * .15, w * .16]) {
      k.box('#6e4b32', .64, .075, .47, x, .90, 1.72);
      k.box('#4a3226', .08, .65, .08, x, .54, 1.72);
    }
    return;
  }
  if (kind === 'bakery') {
    // Lower counter displays and glowing bread trays are visible through the real shop opening.
    for (const x of [-w * .30, w * .30]) {
      k.box('#6f5038', w * .30, .70, .60, x, .56, 1.40);
      k.box('#bb9261', w * .32, .075, .68, x, .95, 1.40);
      if (!medium) for (const edge of [-1, 1]) k.box(FRAME, .045, .62, .045, x + edge * w * .15, 1.25, 1.66);
      for (const y of medium ? [1.12] : [1.12, 1.46]) {
        k.box('#ac8c65', w * .28, .04, .44, x, y, 1.40);
        for (let i = 0; i < (medium ? 1 : 5); i++)
          k.put(new OctahedronGeometry(.11).scale(1.5, .62, .85).translate(x + (i - (medium ? 0 : 2)) * .23, y + .09, 1.47), '#e3a65c', true);
      }
    }
    return;
  }
  if (kind === 'greengrocer') {
    for (const x of [-w * .32, w * .32]) {
      k.box('#795331', w * .29, .55, .8, x, .44, 2.83);
      k.box('#bd9364', w * .28, .07, .75, x, .74, 2.83);
      for (let row = 0; row < 2; row++) for (let i = 0; i < (medium ? 3 : 6); i++) {
        const c = ['#cc982b', '#b84834', '#81994a'][row + i % 2]!;
        k.put(new OctahedronGeometry(.14).scale(.95, .78, 1).translate(x + (i - (medium ? 1 : 2.5)) * .26, .87, 2.60 + row * .29), c);
      }
    }
  } else {
    const products = ['#c77d4b', '#849e8d', '#e0be76', '#a5b1b8'];
    for (const x of [-w * .31, w * .31]) {
      k.box(kind === 'konbini' ? '#587482' : '#5b4230', w * .28, 1.52, .23, x, 1.11, .74);
      for (let j = 0; j < (medium ? 2 : 4); j++) {
        const y = .63 + j * (medium ? .6 : .35);
        k.box('#ad9671', w * .27, .075, .33, x, y, .91);
        if (!medium) for (let i = 0; i < 5; i++)
          k.box(products[(i + j) % products.length]!, .13, .17, .16, x + (i - 2) * .22, y + .13, .96);
      }
    }
  }
}

function facadeDetails(k: Kit, kind: TokyoShopVariant, d: Design, medium: boolean) {
  const upper = d.height - 3.08;
  if (kind === 'kissaten' || kind === 'pharmacy' || kind === 'greengrocer') {
    const mortar = kind === 'kissaten' ? '#6d4a40' : kind === 'pharmacy' ? '#85949e' : '#3b302b';
    if (kind !== 'greengrocer') for (let i = 1; i <= (medium ? 4 : 12); i++)
      k.panel(mortar, d.width - .03, .018, 0, 3.08 + i * upper / (medium ? 5 : 13), 2.351);
    if (kind === 'kissaten') {
      const courses = medium ? 5 : 13, columns = medium ? 5 : 14;
      for (let row = 0; row < courses; row++) for (let col = 1; col < columns; col++) {
        const x = d.width * ((col + (row % 2) * .5) / columns - .5);
        k.panel(mortar, .017, upper / courses - .016, x, 3.08 + (row + .5) * upper / courses, 2.3505);
      }
    } else for (let i = 1; i <= (medium ? 5 : 15); i++)
      k.panel(mortar, .025, upper - .03, d.width * (i / (medium ? 6 : 16) - .5), 3.08 + upper / 2, 2.3505);
  } else {
    for (const y of [3.16, 5.23, ...(d.floors === 2 ? [7.28] : [])]) {
      if (y < d.height) k.panel('#414952', d.width, .032, 0, y, 2.351);
    }
  }
  if (kind === 'bakery' || kind === 'greengrocer') {
    for (let f = 0; f < d.floors; f++) {
      const y = 3.43 + 2.05 * f;
      k.box(d.trim, d.width * .83, .13, .58, 0, y, 2.64);
      k.box(FRAME, d.width * .83, .07, .075, 0, y + .62, 2.90);
      for (let i = 0; i <= (medium ? 3 : 10); i++) {
        const x = d.width * .83 * (i / (medium ? 3 : 10) - .5);
        k.box(FRAME, .055, .62, .055, x, y + .32, 2.90);
      }
    }
  }
  if (!medium && (kind === 'greengrocer' || kind === 'bookshop')) {
    for (const side of [-1, 1]) for (let i = 1; i < 12; i++)
      k.put(new PlaneGeometry(.023, d.height - .3).rotateY(side * Math.PI / 2)
        .translate(side * (d.width / 2 + .002), d.height / 2, 4.55 * (i / 12 - .5)), '#342f2c');
  }
  if (!medium) {
    for (const x of [-d.width / 2 + .09, d.width / 2 - .09]) {
      k.pipe('#3a4650', .055, d.height - .24, x, d.height / 2, 2.44);
      for (const y of [1.1, 3.4, 5.1]) k.box('#69737a', .18, .06, .12, x, y, 2.44);
    }
    const x = -d.width * .33;
    k.box('#788389', .68, .46, .25, x, 3.60, 2.49);
    k.put(new CylinderGeometry(.16, .16, .025, 10).rotateX(Math.PI / 2).translate(x, 3.60, 2.627), '#374752');
    k.box('#3b4145', .60, .075, .31, x, 3.32, 2.48);
  }
}

function bakeryStairs(k: Kit, medium: boolean) {
  const x = 3.17, steps = medium ? 4 : 14;
  for (let floor = 0; floor < 2; floor++) {
    const direction = floor === 0 ? 1 : -1;
    const low = .18 + 2.75 * floor;
    for (let i = 0; i < steps; i++) {
      const z = direction * (1.74 - i * 3.25 / steps);
      k.box('#394650', .86, .095, .35, x, low + (i + 1) * 2.75 / steps, z);
      if (!medium && i % 3 === 0) k.box(FRAME, .05, .63, .05, x + .39, low + (i + 1) * 2.75 / steps + .34, z);
    }
    k.box('#45535c', .86, .14, .62, x, low + 2.75, -direction * 1.88);
    // Sloping stringers and handrail align to the stair rise, not floating independently.
    const angle = direction * Math.atan2(2.75, 3.25);
    for (const edge of medium ? [.39] : [-.39, .39]) k.box(FRAME, .11, .15, 4.22, x + edge, low + 1.4, .11, false, angle);
    k.box(FRAME, .06, .065, 4.22, x + .39, low + 2.04, .11, false, angle);
    for (const z of medium ? [-direction * 1.88] : [-1.88, 1.88]) k.box(FRAME, .07, 2.75, .07, x + .40, low + 1.38, z);
  }
}

export function buildTokyoShopDetail(kind: TokyoShopVariant, medium: boolean) {
  const k = kit(), d = DESIGNS[kind], w = d.width;
  k.box('#64635d', w + .40, .16, 5.30, 0, .08, .0);
  k.box(d.wall, w, d.height - 3.04, 4.7, 0, (d.height + 3.04) / 2, 0);
  // Lower wall leaves a genuine recessed entry between the front piers.
  k.box(d.wall, w, 2.89, .25, 0, 1.60, -2.225);
  for (const side of [-1, 1]) {
    k.box(d.wall, .33, 2.89, 4.47, side * (w / 2 - .165), 1.60, .115);
    k.box(kind === 'kissaten' ? '#c4b6a4' : d.wall, .39, 2.89, .18, side * (w / 2 - .195), 1.60, 2.29);
  }
  k.box(d.wall, w, .50, .37, 0, 2.79, 2.22);
  facadeDetails(k, kind, d, medium);
  upperWindows(k, kind, d, medium);
  interior(k, kind, w, medium);
  roof(k, kind, d, medium);
  sign(k, kind, d);
  awning(k, kind, d, medium);
  if (kind === 'bakery') bakeryStairs(k, medium);
  return k.finish();
}
