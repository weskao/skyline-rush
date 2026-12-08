// The streamed Tokyo props a vendor must not stand in: what `resolveTokyoLayout` (tokyo-clearance.ts) already makes room
// for (solid props, the drawn vending machines and lamps, read from its cached per-chunk plans) plus the detail props
// (billboards, vans, masts) that give way to the kit.
import type { Slab } from './tokyo-clash.ts';
import { streamedPlan } from './tokyo-clearance.ts';
// Called at runtime only, like tokyo-clearance.ts (world-tour-scenery.js imports the Tokyo kit through tokyo-scenery.ts).
import { detailSetPlan, isSolidProp, SCENERY_CHUNK_METRES, tokyoPropSlabs } from './world-tour-scenery.js';

const DRAWN_NON_SOLID = new Set(['vending', 'tokyo-lamp']);

export function tokyoStreamedSlabs(length: number): Slab[][] {
  const out: Slab[][] = [];
  for (let chunk = 0; chunk <= Math.floor(length / SCENERY_CHUNK_METRES); chunk++) {
    for (const item of streamedPlan(chunk)) {
      if (isSolidProp(item) || DRAWN_NON_SOLID.has(item.kind)) out.push(tokyoPropSlabs(item));
    }
    for (const item of detailSetPlan('tokyo', chunk, 'high', null, true)) out.push(tokyoPropSlabs(item));
  }
  return out;
}
