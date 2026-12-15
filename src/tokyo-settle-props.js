import { clashDepth, TOKYO_CLASH_TOLERANCE } from './tokyo-clash.ts';
import { tokyoPropSlabs } from './tokyo-prop-slabs.js';

// Decorative Tokyo props settle in distance order: one that cuts into a solid prop or a settled earlier one
// steps out to a spot that also leaves the later props' spots free. Solid props never move, so the race's
// obstacles and the per-chunk count stay as they were.
// A few metres along the road clear a cross-street train or a deep shop; farther out comes after.
const SETTLE_STEPS = [[0, 4], [0, -4], [0, 8], [0, -8], [8, 0], [16, 0], [24, 0], [32, 0]];
export function settleTokyoProps(items, chunk, endless, rawSceneryPlan, isSolidProp) {
  // shortcut: the window starts two chunks back, so a chain of steps longer than that could still meet;
  // tests/tokyo-clearance.test.js checks every pair on the track.
  const near = [chunk - 2, chunk - 1, chunk, chunk + 1].flatMap(c => rawSceneryPlan('tokyo', c, false, endless))
    .sort((a, b) => a.distance - b.distance)
    .map(item => ({ raw: item, item, solid: isSolidProp(item), slabs: tokyoPropSlabs(item) }));
  // Scan the same ordered neighbours without copying two arrays per entry.
  const clear = (slabs, index, before) => {
    for (let j = 0; j < near.length; j++) {
      const o = near[j];
      if ((before ? j < index || o.solid : j > index && !o.solid)
          && !(clashDepth(slabs, o.slabs) <= TOKYO_CLASH_TOLERANCE)) return false;
    }
    return true;
  };
  near.forEach((entry, i) => {
    if (entry.solid || clear(entry.slabs, i, true)) return;
    for (const [out, along] of SETTLE_STEPS) {
      const item = { ...entry.raw, offset: entry.raw.offset + out, distance: entry.raw.distance + along };
      const slabs = tokyoPropSlabs(item);
      if (clear(slabs, i, true) && clear(slabs, i, false)) return Object.assign(entry, { item, slabs });
    }
    // shortcut: no clear step within 32 m keeps the spot; the clearance test names any such pair.
  });
  return items.map(item => near.find(o => o.raw.distance === item.distance && o.raw.side === item.side).item);
}
