// The paved, terraced forecourt between Tokyo's left pavement and the tower (references:
// docs/designs/3d-pipeline/track-profiles/tokyo/detail-construction-grade.webp, left half). Plain quads for the streets
// mesh (tokyo-streets.ts) like the roadside blocks: no kit triangle, no draw call, nothing solid, nothing over 1 m tall
// on the driver's sightline to the tower base, and an opening in every planter row on the tower axis.
import { TOKYO_TOWER, tokyoPlacements } from './tokyo-layout.ts';
import { trackFrame } from './track-paths.ts';
import type { RoadsideQuads } from './tokyo-roadside.ts';

/** Absolute 8 m cells, on the same grid as the High streets mesh, so the paving runs parallel to its ground band. */
export const TOKYO_PLAZA = { from: 3872, to: 4168, cell: 8, opening: 8 } as const;
export type PlazaKind = 'paving' | 'planter' | 'bollard' | 'pool';
/** `at`/`length` along the road, `near`/`far` metres left of the centre line, `top` metres above the road frame. */
export interface PlazaPart { kind: PlazaKind; at: number; length: number; near: number; far: number; top: number; key: number }

const PAVING = { near: 24.8, far: 104.8, column: 4, height: -.07 } as const;
// Planter rows parallel to the road, between and beyond the plaza's two tree rows (38-47 m and 57-73 m).
const PLANTERS = [{ near: 51, depth: 2.2, top: .5 }, { near: 76, depth: 2.2, top: .7 }, { near: 93, depth: 2.4, top: .9 }] as const;
const BOLLARD = { width: .22, top: .85, head: .16 } as const;
// Linear vertex colours (the streets palette's sRGB hexes convert to these): granite setts, a lighter promenade.
const STONE = [.1, .097, .088] as const, PROMENADE = [.135, .128, .112] as const;
const CONCRETE = [.25, .25, .23] as const, HEDGE = [.025, .07, .03] as const, POST = [.04, .04, .045] as const;
const LAMP = [.78, .55, .27] as const, POOL = [.2, .13, .055] as const; // unlit, under the bloom threshold
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

let taken: { at: number; lateral: number; radius: number }[] | undefined; // kit pieces already standing on the plaza
// The authored placements, not the resolved layout: tokyo-clearance.ts imports the scene, which imports the streets.
const kit = () => taken ??= tokyoPlacements()
  .filter(item => !item.branch && item.lateral < -20 && item.at > TOKYO_PLAZA.from - 30 && item.at < TOKYO_PLAZA.to + 30)
  .map(item => ({ at: item.at, lateral: -item.lateral, radius: item.piece === 'street_tree' ? 3 : 9.5 }));
const clear = (part: PlazaPart) => kit().every(item => Math.hypot(
  Math.max(part.at - item.at, item.at - part.at - part.length, 0),
  Math.max(part.near - item.lateral, item.lateral - part.far, 0)) > item.radius);

/** The stretch of the cell [at, at + cell) a planter keeps: the tower axis opening is cut out of it. */
function planterSpans(at: number): [number, number][] {
  const end = at + TOKYO_PLAZA.cell, gap = [TOKYO_TOWER.at - TOKYO_PLAZA.opening / 2 - 2, TOKYO_TOWER.at + TOKYO_PLAZA.opening / 2 + 2];
  const spans: [number, number][] = [[at, Math.min(end, gap[0]!)], [Math.max(at, gap[1]!), end]];
  return spans.filter(([from, to]) => to - from > .5);
}

function cellParts(index: number): PlazaPart[] {
  const at = TOKYO_PLAZA.from + index * TOKYO_PLAZA.cell, parts: PlazaPart[] = [];
  // Full depth to the tower base around its axis, stepping back toward the plaza's ends.
  const reach = PAVING.far - Math.max(0, Math.abs(at + TOKYO_PLAZA.cell / 2 - TOKYO_TOWER.at) - 48) * .55;
  for (let column = 0; PAVING.near + (column + 1) * PAVING.column <= reach; column++) {
    const near = PAVING.near + column * PAVING.column;
    parts.push({ kind: 'paving', at, length: TOKYO_PLAZA.cell, near, far: near + PAVING.column, top: 0, key: index * 64 + column });
  }
  for (const [row, { near, depth, top }] of PLANTERS.entries()) {
    if (near + depth > reach) continue; // the terraces stand on the paving only
    for (const [from, to] of planterSpans(at)) {
      parts.push({ kind: 'planter', at: from, length: to - from, near, far: near + depth, top, key: index * 64 + row });
    }
  }
  // Bollards line the forecourt's road edge every other cell and both sides of the tower axis promenade.
  const axis = at <= TOKYO_TOWER.at && TOKYO_TOWER.at < at + TOKYO_PLAZA.cell;
  const lights: [number, number][] = index % 2 || axis ? [] : [[at + 4, 26.5]];
  if (axis) {
    for (let lateral = 31; lateral < PAVING.far - 2; lateral += 6) {
      if (PLANTERS.some(row => lateral > row.near - 1 && lateral < row.near + row.depth + .5)) continue;
      lights.push([TOKYO_TOWER.at - 6.5, lateral], [TOKYO_TOWER.at + 6, lateral]);
    }
  }
  for (const [row, [station, lateral]] of lights.entries()) {
    const bollard: PlazaPart = { kind: 'bollard', at: station, length: BOLLARD.width, near: lateral, far: lateral + BOLLARD.width,
      top: BOLLARD.top, key: index * 64 + 32 + row };
    if (!clear(bollard)) continue;
    parts.push(bollard, { ...bollard, kind: 'pool', at: station - .6, length: 1.2, near: lateral - .5, far: lateral + .7, top: 0 });
  }
  return parts.filter(part => part.kind === 'paving' || part.kind === 'pool' || clear(part));
}

/** The plaza parts whose station lies in [start, end), whatever range asks. */
export function tokyoPlazaParts(start: number, end: number): PlazaPart[] {
  const { from, to, cell } = TOKYO_PLAZA, parts: PlazaPart[] = [];
  const first = Math.max(0, Math.floor((start - from) / cell) - 1), last = Math.min((to - from) / cell, Math.ceil((end - from) / cell));
  for (let index = first; index < last; index++) {
    for (const part of cellParts(index)) if (part.at >= start && part.at < end) parts.push(part);
  }
  return parts;
}

type Frame = ReturnType<typeof trackFrame>;
type Rgb = readonly number[];

/** Writes one part's quads; corners are interpolated between its cell's two frames so the plaza follows the road grade. */
function emit(part: PlazaPart, frames: readonly [Frame, Frame], wall: RoadsideQuads, lit: RoadsideQuads): void {
  const cellAt = TOKYO_PLAZA.from + Math.floor((part.at - TOKYO_PLAZA.from) / TOKYO_PLAZA.cell) * TOKYO_PLAZA.cell;
  const corner = (station: number, lateral: number, height: number): number[] => [0, 1, 2].map(axis => {
    const along = (station - cellAt) / TOKYO_PLAZA.cell;
    const at = ({ point, right, up }: Frame) => (axis ? axis === 1 ? point.y : point.z : point.x)
      - right[axis]! * lateral + up[axis]! * height;
    return at(frames[0]) + (at(frames[1]) - at(frames[0])) * along;
  });
  const quad = (to: RoadsideQuads, rgb: Rgb, shade: number, corners: number[][]) => {
    for (const point of corners) {
      to.positions.push(...point);
      to.colors.push(rgb[0]! * shade, rgb[1]! * shade, rgb[2]! * shade);
    }
  };
  const a0 = part.at, a1 = part.at + part.length, { near, far } = part;
  const flat = (height: number) => [corner(a0, near, height), corner(a1, near, height), corner(a0, far, height), corner(a1, far, height)];
  const face = (lateral: number, low: number, high: number, s0 = a0, s1 = a1) =>
    [corner(s0, lateral, low), corner(s1, lateral, low), corner(s0, lateral, high), corner(s1, lateral, high)];
  const ground = -.12;
  if (part.kind === 'paving') {
    const promenade = Math.abs(a0 + part.length / 2 - TOKYO_TOWER.at) < TOKYO_PLAZA.opening * 1.5;
    const checker = (Math.round((a0 - TOKYO_PLAZA.from) / TOKYO_PLAZA.cell) + Math.round(near / PAVING.column)) % 2;
    quad(wall, promenade ? PROMENADE : STONE, (checker ? .88 : 1) * (.95 + .1 * hash(part.key, 1)), flat(PAVING.height));
  } else if (part.kind === 'pool') {
    quad(lit, POOL, 1, flat(PAVING.height + .03));
  } else if (part.kind === 'planter') {
    quad(wall, CONCRETE, 1, face(near, ground, part.top));
    quad(wall, HEDGE, .9 + .2 * hash(part.key, 2), flat(part.top));
    quad(wall, CONCRETE, .8, face(far, ground, part.top));
    // Step lights set into the face every 4 m, 2 cm proud of it so they never depth-fight the concrete.
    for (let light = a0 + 2; light < a1 - 1; light += 4) {
      quad(lit, LAMP, .9, face(near - .02, part.top - .32, part.top - .2, light - .3, light + .3));
    }
  } else {
    quad(wall, POST, 1, face(near, ground, part.top - BOLLARD.head));
    quad(lit, LAMP, 1, face(near, part.top - BOLLARD.head, part.top));
  }
}

/** Four corners per quad (two triangles 0-1-2, 1-3-2): `wall` is lit by the scene, `lit` is drawn unlit. Left side only. */
export function tokyoPlazaQuads(start: number, end: number, side: number): { wall: RoadsideQuads; lit: RoadsideQuads } {
  const wall: RoadsideQuads = { positions: [], colors: [] }, lit: RoadsideQuads = { positions: [], colors: [] };
  if (side >= 0) return { wall, lit };
  const frames = new Map<number, readonly [Frame, Frame]>();
  for (const part of tokyoPlazaParts(start, end)) {
    const cellAt = TOKYO_PLAZA.from + Math.floor((part.at - TOKYO_PLAZA.from) / TOKYO_PLAZA.cell) * TOKYO_PLAZA.cell;
    if (!frames.has(cellAt)) {
      frames.set(cellAt, [trackFrame('tokyo', cellAt, true), trackFrame('tokyo', cellAt + TOKYO_PLAZA.cell, true)]);
    }
    emit(part, frames.get(cellAt)!, wall, lit);
  }
  return { wall, lit };
}
