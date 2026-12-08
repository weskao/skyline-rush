// Tokyo kit pieces and streamed props share one street: no piece cuts into another on any tier or the fallback.
// The race's solid props never move; kit pieces give way along the road, then drop when no spot is clear.
import { RACE_TRACKS } from './race-tracks.ts';
import { clashDepth, createClashIndex, footprintBoxes, placedSlabs, TOKYO_CLASH_TOLERANCE, type LocalBox, type Slab } from './tokyo-clash.ts';
import { clearsTokyoShortcuts, clearsTokyoSideStreet, groundTokyoItem, TOKYO_CROSSING, tokyoPlacements, type TokyoPlacement } from './tokyo-layout.ts';
import { TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';
// Called at runtime only (world-tour-scene.js imports this module through tokyo-scenery.ts).
import { landmarkSafePlan } from './world-tour-scene.js';
import { detailSetPlan, isSolidProp, SCENERY_CHUNK_METRES, tokyoPropSlabs, tokyoRunOnShifts, tokyoSpanSlabs } from './world-tour-scenery.js';

type Streamed = { distance: number; side: number; offset: number; kind: string; size: number };
const UNPLACED = new Set(['tower', 'tower_far', 'commuter_car']);
const HOUSES = new Set(['house_gable', 'house_hip', 'noren_shop']);
const OFFICES = new Set(['office_mid', 'office_tall', 'retail_corner']);
const SMALL = new Set(['street_tree', 'street_planter', 'station_bicycle_rack']);
// Along-road shifts (m) per class: fixed structure, street houses, offices, small street dressing.
const SHIFTS = [[], [2, -2, 4, -4, 6, -6], [6, -6, 12, -12, 18, -18], [3, -3, 6, -6, 9, -9]] as const;
// Medium and High draw these streamed props, so the kit layout makes room for them.
const DRAWN_NON_SOLID = new Set(['vending', 'tokyo-lamp']);

function rank(item: TokyoPlacement): number {
  // The crossing's own corner blocks belong to the crossing structure.
  if (OFFICES.has(item.piece)) return Math.abs(item.at - TOKYO_CROSSING) <= 40 && Math.abs(item.lateral) < 40 ? 0 : 2;
  return HOUSES.has(item.piece) ? 1 : SMALL.has(item.piece) ? 3 : 0;
}
const slabsOf = (item: TokyoPlacement): Slab[] => placedSlabs(item, footprintBoxes(item.piece));
const chunks = () => Math.floor(RACE_TRACKS.tokyo.length / SCENERY_CHUNK_METRES) + 1;
// Static per chunk: the race track's chunks are kept (bounded by its length); Endless chunks past it are planned afresh.
const plans: Streamed[][] = [];
export const streamedPlan = (chunk: number): Streamed[] =>
  plans[chunk] ?? (chunk < chunks() ? plans[chunk] = landmarkSafePlan('tokyo', chunk, false, true) : landmarkSafePlan('tokyo', chunk, false, true));

function shifted(item: TokyoPlacement, along: number): TokyoPlacement {
  const { height: _height, ...rest } = item;
  const moved = { ...rest, at: item.at + along };
  groundTokyoItem(moved);
  return moved;
}

/** The drafted layout with every clash resolved, in draft order. */
export function resolveTokyoLayout(drafts: readonly TokyoPlacement[]): TokyoPlacement[] {
  const index = createClashIndex<TokyoPlacement | null>();
  for (let chunk = 0; chunk < chunks(); chunk++) {
    for (const item of streamedPlan(chunk)) {
      if (isSolidProp(item) || DRAWN_NON_SOLID.has(item.kind)) index.add(tokyoPropSlabs(item), null);
    }
  }
  const placed: (TokyoPlacement | undefined)[] = [...drafts];
  const order = drafts.map((_, i) => i).filter(i => !UNPLACED.has(drafts[i]!.piece))
    .sort((a, b) => rank(drafts[a]!) - rank(drafts[b]!) || a - b);
  for (const i of order) {
    const item = drafts[i]!, tier = rank(item);
    if (!tier) { index.add(slabsOf(item), item); continue; }
    placed[i] = undefined;
    for (const along of [0, ...item.branch ? [] : SHIFTS[tier]!]) {
      const candidate = along ? shifted(item, along) : item;
      if (along && !clearsTokyoShortcuts(candidate)) continue;
      if (tier === 1 && !clearsTokyoSideStreet(candidate)) continue;
      const slabs = slabsOf(candidate);
      if (index.clash(slabs) !== undefined) continue; // streamed props are indexed with a null owner
      index.add(slabs, candidate);
      placed[i] = candidate;
      break;
    }
  }
  return placed.filter(item => item !== undefined);
}

let layout: TokyoPlacement[] | undefined, layoutIndex: ReturnType<typeof createClashIndex<TokyoPlacement>> | undefined;
/** The shipped Tokyo layout, resolved once (static data, so it never goes stale). */
export const tokyoLayout = (): TokyoPlacement[] => layout ??= resolveTokyoLayout(tokyoPlacements());

// The resolved layout as a clash index, built once with it.
function kitIndex() {
  if (!layoutIndex) {
    layoutIndex = createClashIndex<TokyoPlacement>();
    for (const item of tokyoLayout()) if (!UNPLACED.has(item.piece)) layoutIndex.add(slabsOf(item), item);
  }
  return layoutIndex;
}

let shortcutClearance: ReturnType<typeof createClashIndex<boolean>> | undefined;
function shortcutIndex() {
  if (shortcutClearance) return shortcutClearance;
  shortcutClearance = createClashIndex<boolean>();
  const corridor: LocalBox = [-5.5, -.45, -4, 5.5, 3.2, 4];
  for (const { id: branch, from, to } of TOKYO_SHORTCUTS) {
    for (let at = from; at <= to; at += 6) {
      shortcutClearance.add(placedSlabs({ at, branch, lateral: 0 }, [corridor]), true);
    }
  }
  return shortcutClearance;
}

/** Clearance in one rail line's local frame. A grade-separated deck can still pass above it. */
export function tokyoShortcutBlocksRail(item: Streamed, boxes: readonly LocalBox[]): boolean {
  const { distance: at, side, offset, size } = item;
  return !!shortcutIndex().clash(placedSlabs({ at, lateral: side * offset, scale: [size, size, size] }, boxes));
}
/**
 * The run-on spans (`tokyoRunOnShifts`) a solid rail line draws. Movable kit pieces, street blocks and decorative props give
 * way to them; on each side the line stops before the first span that would cut into what never moves (a fixed kit
 * structure or another solid prop), so no line runs through a building.
 */
export function tokyoRunOn(item: Streamed): number[] {
  const { away, across } = tokyoRunOnShifts(item);
  if (!away.length) return [];
  const chunk = Math.floor(item.distance / SCENERY_CHUNK_METRES), fixed = kitIndex(), shortcuts = shortcutIndex();
  const solids = [chunk - 1, chunk, chunk + 1].flatMap(c => c < 0 ? [] : streamedPlan(c))
    .filter(other => other.distance !== item.distance && isSolidProp(other)).map(tokyoPropSlabs);
  const clear = (dx: number) => {
    const slabs = tokyoSpanSlabs(item, dx);
    return !shortcuts.clash(slabs) && fixed.clash(slabs, owner => rank(owner) > 0) === undefined
      && solids.every(other => clashDepth(slabs, other) <= TOKYO_CLASH_TOLERANCE);
  };
  const upTo = (run: number[]) => { const stop = run.findIndex(dx => !clear(dx)); return stop < 0 ? run : run.slice(0, stop); };
  return [...upTo(away), ...upTo(across)];
}

/** In the GLB scene a streamed prop that cuts into a fixed kit structure (rail deck, guard rail, fence) is not drawn. */
export const tokyoKitBlocks = (item: Streamed, high: boolean): boolean =>
  kitIndex().clash(tokyoPropSlabs(item), owner => !high && !!owner.highOnly) !== undefined;

const NEAR_CHUNKS = 32; // the High stream window is 14 chunks plus one neighbour each side
/** Detail props (billboards, vans, masts) also give way to the kit layout, the streamed props and the other details. */
export function tokyoDetailBlocker(base: (item: Streamed) => boolean) {
  // Each chunk's streamed props and details are planned once per blocker and shared by the three chunks that ask.
  // Owner: the scene's chunk set (track, tier and Endless change it); bound: NEAR_CHUNKS, oldest first.
  const index = kitIndex(), near = new Map<number, { distance: number; slabs: Slab[] }[]>();
  const others = (chunk: number) => {
    let found = near.get(chunk);
    if (!found) {
      found = [...streamedPlan(chunk), ...detailSetPlan('tokyo', chunk, 'high', null, true)]
        .map(other => ({ distance: other.distance, slabs: tokyoPropSlabs(other) }));
      if (near.size >= NEAR_CHUNKS) near.delete(near.keys().next().value!);
      near.set(chunk, found);
    }
    return found;
  };
  return (item: Streamed): boolean => {
    if (base(item)) return true;
    const slabs = tokyoPropSlabs(item);
    if (index.clash(slabs)) return true;
    // A detail that moves keeps its distance, so that distance names its own first spot.
    const chunk = Math.floor(item.distance / SCENERY_CHUNK_METRES);
    for (let c = chunk - 1; c <= chunk + 1; c++) {
      if (others(c).some(other => other.distance !== item.distance && clashDepth(slabs, other.slabs) > TOKYO_CLASH_TOLERANCE)) return true;
    }
    return false;
  };
}
