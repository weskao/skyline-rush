// Warm light from lit shopfronts and windows pooled on Tokyo's pavement. Plain vertex-coloured cells appended to the
// streets mesh (tokyo-streets.ts): no draw call, no material. Each cell is keyed by its absolute station on a fixed
// grid, so a chunk gets the same cells whatever range asks. Pure placement and geometry; the caller supplies the
// colour of the paving under a station, which every cell fades back to at its rim.
import { TOKYO_RAIL, TOKYO_SIDE_STREETS, tokyoPlacements } from './tokyo-layout.ts';
import { TOKYO_ROADSIDE, tokyoRoadsideBlocks } from './tokyo-roadside.ts';
import { TOKYO_WORKSITE } from './tokyo-worksite.ts';
import { trackFrame } from './track-paths.ts';

/** Cell length (m), lateral rows inside the 17.68-21.9 m pavement band, and the height 1.2 cm above it. */
export const TOKYO_SPILL = { cell: 3, rows: [17.85, 20.4, 21.85], height: -.013, fade: 6 } as const;
const ROW_WEIGHT = [0, 1, 0] as const; // both long edges carry the plain paving colour
const WARM = [.3, .19, .07] as const; // added to the paving at full warmth; the result stays well under bloom

// Lit frontages within reach of the pavement: half the lit width along the road (m) and how strongly it spills.
const LIT: Partial<Record<string, { half: number; warmth: number }>> = {
  noren_shop: { half: 4.4, warmth: 1 },
  house_gable: { half: 3.8, warmth: .7 },
  house_hip: { half: 3.8, warmth: .7 },
  retail_corner: { half: 9, warmth: .8 },
  crossing_podium: { half: 10, warmth: .9 },
};
const REACH = 40; // a frontage set further back than this lights its own forecourt, not the pavement
const BLOCK_WARMTH = .5; // a roadside block's ground floor, about half its windows lit

// No frontage faces the pavement in the tunnels and Hyperdrive sections (race-tracks.ts); TOKYO_ROADSIDE.tunnel is
// added at runtime (tokyo-roadside.ts sits in an import cycle with this module through the streamed scenery).
const COVERED = [[TOKYO_RAIL.from, TOKYO_RAIL.to], [5450, 6090], [8220, 8900]] as const;

interface Light { at: number; side: number; half: number; warmth: number }
let lights: Light[] | undefined;
// The authored placements, not the resolved layout: tokyo-clearance.ts imports the scene, which imports the streets.
const allLights = () => lights ??= [
  ...tokyoPlacements().flatMap(item => {
    const lit = LIT[item.piece];
    if (!lit || item.branch || Math.abs(item.lateral) > REACH) return [];
    return [{ at: item.at, side: Math.sign(item.lateral), half: lit.half * (item.scale?.[0] ?? 1), warmth: lit.warmth }];
  }),
  ...tokyoRoadsideBlocks(0, TOKYO_ROADSIDE.until + TOKYO_ROADSIDE.bay)
    .map(block => ({ at: block.at, side: block.side, half: block.length / 2, warmth: BLOCK_WARMTH })),
];

const closed = (side: number): readonly (readonly [number, number])[] => [
  TOKYO_ROADSIDE.tunnel, ...COVERED,
  ...TOKYO_SIDE_STREETS.filter(link => link.side === side).map(link => [link.from, link.to] as const),
  ...side > 0 ? [[TOKYO_WORKSITE.from, TOKYO_WORKSITE.to] as const] : [], // the graded side replaces the pavement
];

/** Warmth 0..1 at a station: the brightest lit frontage in reach, faded out a cell before any closed stretch. */
function warmthAt(at: number, side: number, near: readonly Light[]): number {
  let clear = 1;
  for (const [from, to] of closed(side)) {
    const gap = Math.max(from - at, at - to) - TOKYO_SPILL.cell;
    clear = Math.min(clear, Math.max(0, gap / TOKYO_SPILL.fade));
  }
  if (!clear) return 0;
  let best = 0;
  for (const light of near) {
    const reach = Math.abs(at - light.at) / light.half;
    if (light.side === side && reach < 1) best = Math.max(best, light.warmth * (1 + Math.cos(reach * Math.PI)) / 2);
  }
  return best * clear;
}

export interface SpillCell { at: number; side: number; warmth: readonly [number, number] }

/** The lit cells whose start station lies in [start, end), both sides, ordered by station then side. */
export function tokyoSpillCells(start: number, end: number): SpillCell[] {
  const { cell } = TOKYO_SPILL, cells: SpillCell[] = [];
  const near = allLights().filter(light => light.at + light.half > start && light.at - light.half < end + cell);
  for (let index = Math.max(0, Math.ceil(start / cell)); index * cell < end; index++) {
    const at = index * cell;
    for (const side of [-1, 1]) {
      const warmth = [warmthAt(at, side, near), warmthAt(at + cell, side, near)] as const;
      if (warmth[0] > 0 || warmth[1] > 0) cells.push({ at, side, warmth });
    }
  }
  return cells;
}

export interface SpillQuads { positions: number[]; colors: number[]; indices: number[] }

/** One side's cells as triangles (indices from 0), wound like the pavement; `ground` is the paving colour there. */
export function tokyoSpillQuads(start: number, end: number, side: number,
  ground: (station: number) => readonly number[]): SpillQuads {
  const out: SpillQuads = { positions: [], colors: [], indices: [] };
  const { cell, rows, height } = TOKYO_SPILL;
  for (const { at, side: cellSide, warmth } of tokyoSpillCells(start, end)) {
    if (cellSide !== side) continue;
    const base = out.positions.length / 3;
    for (const [column, station] of [at, at + cell].entries()) {
      const { point, right, up } = trackFrame('tokyo', station, true);
      const paving = ground(station);
      for (const [row, lateral] of rows.entries()) {
        out.positions.push(point.x + right[0] * side * lateral + up[0] * height,
          point.y + right[1] * side * lateral + up[1] * height,
          point.z + right[2] * side * lateral + up[2] * height);
        const glow = warmth[column]! * ROW_WEIGHT[row]!;
        for (const channel of [0, 1, 2]) out.colors.push(paving[channel]! + WARM[channel]! * glow);
      }
    }
    for (let row = 0; row < rows.length - 1; row++) {
      // Near and far corners at the cell's start (column 0) and end (column 1).
      const n0 = base + row, f0 = n0 + 1, n1 = n0 + rows.length, f1 = n1 + 1;
      if (side > 0) out.indices.push(n0, f0, n1, f0, f1, n1);
      else out.indices.push(n0, n1, f0, f0, n1, f1);
    }
  }
  return out;
}
