// The race camera's look-at frame: `reach` metres down the road the car is driving (.claude/rules/shortcut-camera.md).
// A shortcut branch has its own centreline and its own lateral zero, so the frame follows the branch to its end and
// then the main road in the branch's lane. Looking along main-road stations instead swung the view 7 m sideways
// for the last `reach` metres of each Tokyo branch and snapped it back at the rejoin.
import { FROSTBITE_ID, frostbiteSpanLift } from './courses/frostbite-race.ts';
import type { Vec3 } from './sky-track.ts';
import { TOKYO_BRANCH_LANE, advanceTokyoCar, tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { limitLookReach, lookAheadDistance, trackFrame } from './track-paths.ts';

type Probe = { distance: number; altitude: number; x: number; tokyoShortcut?: 'A' | 'B' };
const probe: Probe = { distance: 0, altitude: 0, x: 0 }; // per-frame scratch, never kept

/** `span`: Frostbite's Rift span. `branch`: the car's `tokyoShortcut`. The caller adds the car's own lateral x. */
export function roadLookAhead(trackId: string, distance: number, reach: number, extended: boolean, span: boolean, branch?: string) {
  if (!branch) return trackFrame(trackId, distance + lookAheadDistance(trackId, distance, reach, extended), extended, span);
  const at = (metres: number) => {
    probe.distance = distance; probe.x = 0; probe.tokyoShortcut = branch as Probe['tokyoShortcut'];
    advanceTokyoCar(probe, metres); // the same odometer the simulation drives, so the rejoin lands where the car will
    const onBranch = tokyoDriverFrame(probe.tokyoShortcut, probe.distance);
    if (onBranch) return onBranch;
    const frame = trackFrame(trackId, probe.distance, extended, span), r = frame.right, p = frame.point;
    return { ...frame, point: { x: p.x + r[0] * probe.x, y: p.y, z: p.z + r[2] * probe.x } };
  };
  return at(limitLookReach(metres => at(metres).forward, reach));
}

const still: Vec3 = [0, 0, 0], lift: Vec3 = [0, 0, 0]; // read by the caller the same frame, never kept

/** How far the road under the car has left the scene origin (the main road at `distance`). The rig is eased in that
 *  space, so world.js moves it by this offset's change each frame: a road that leaves the main one (Frostbite's
 *  Rift span, a Tokyo branch) keeps the rig's lag at the main road's. Zero where a branch joins the road. */
export function roadLift(trackId: string, distance: number, extended: boolean, span: boolean, branch?: string): Vec3 {
  if (trackId === FROSTBITE_ID && !extended) return frostbiteSpanLift(distance, span);
  const on = branch ? tokyoDriverFrame(branch, distance) : undefined;
  if (!on) return still;
  const road = trackFrame(trackId, distance, extended, span), r = road.right;
  lift[0] = on.point.x - road.point.x - r[0] * TOKYO_BRANCH_LANE; lift[1] = on.point.y - road.point.y; lift[2] = on.point.z - road.point.z - r[2] * TOKYO_BRANCH_LANE;
  return lift;
}
