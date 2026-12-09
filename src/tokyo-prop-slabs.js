// Plan footprints of the streamed Tokyo props (world-tour-scenery.js) for the clash checks: what the procedural kit
// or the GLB roadside piece draws, a solid rail line's run-on spans included. Called at runtime only (import cycle).
import { clashDepth, footprintBoxes, partBoxes, placedSlabs, TOKYO_CLASH_TOLERANCE } from './tokyo-clash.ts';
import { isSolidProp, PROP_REACH, propParts } from './world-tour-scenery.js';
import { blocksTokyoShortcut } from './tokyo-shortcuts.ts';
import { trackFrame } from './track-paths.ts';

/** Placement-only clearance for streamed props. The race's solid objects stay on the main road. */
export function blocksTokyoBranch(item) {
  const frame = trackFrame('tokyo', item.distance, true), lateral = item.side * item.offset;
  const radius = Math.max(2, ...propParts(item.kind).map(b =>
    Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)))) * item.size;
  return blocksTokyoShortcut(frame.point.x + frame.right[0] * lateral, frame.point.z + frame.right[2] * lateral, radius);
}

// Medium and High draw these Tokyo kit pieces in place of the procedural prop, so both shapes count.
const TOKYO_ROADSIDE = { vending: 'street_vending', 'tokyo-lamp': 'street_lamp' };
/** Two streamed Tokyo props stand apart (they may touch). */
export const tokyoPropsApart = (a, b) => clashDepth(tokyoPropSlabs(a), tokyoPropSlabs(b)) <= TOKYO_CLASH_TOLERANCE;
/**
 * Local x shifts (size-1 units) of the not-solid spans a solid Tokyo rail line runs on with (tokyo-scenery.ts `roadside`),
 * each list outward: two on from its envelope away from the road, three across the road from its solid reach.
 */
export function tokyoRunOnShifts(item) {
  if ((item.kind !== 'train' && item.kind !== 'rail-viaduct') || !isSolidProp(item)) return { away: [], across: [] };
  const parts = propParts(item.kind), lo = Math.min(...parts.map(b => b.min.x)), hi = Math.max(...parts.map(b => b.max.x));
  const width = hi - lo, across = (PROP_REACH + item.offset) / item.size;
  return { away: [1, 2].map(k => item.side * k * width),
    across: [0, 1, 2].map(k => item.side > 0 ? -across - k * width - hi : across + k * width - lo) };
}
/** The local boxes of a streamed Tokyo prop's spans, moved `dx` along its local x. */
const tokyoSpanBoxes = (kind, dx) => partBoxes(propParts(kind)).map(([ax, ay, az, bx, by, bz]) => [ax + dx, ay, az, bx + dx, by, bz]);
const propPlace = item => ({ at: item.distance, lateral: item.side * item.offset, scale: [item.size, item.size, item.size] });
/** World slabs of a streamed Tokyo prop as the procedural kit or the GLB roadside piece draws it, a rail line's run-on included. */
export const tokyoPropSlabs = item => {
  const { away, across } = tokyoRunOnShifts(item);
  return placedSlabs(propPlace(item), [...[0, ...away, ...across].flatMap(dx => tokyoSpanBoxes(item.kind, dx)),
    ...(TOKYO_ROADSIDE[item.kind] ? footprintBoxes(TOKYO_ROADSIDE[item.kind]) : [])]);
};
/** World slabs of one span of a streamed Tokyo prop, `dx` along its local x. */
export const tokyoSpanSlabs = (item, dx) => placedSlabs(propPlace(item), tokyoSpanBoxes(item.kind, dx));
