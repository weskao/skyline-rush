// The race camera's look-at frame: `reach` metres down the road the car is driving (.claude/rules/shortcut-camera.md).
// A shortcut branch has its own centreline and its own lateral zero, so the frame follows the branch to its end and
// then the main road in the branch's lane. Looking along main-road stations instead swung the view 7 m sideways
// for the last `reach` metres of each Tokyo branch and snapped it back at the rejoin.
import { advanceTokyoCar, tokyoDriverFrame } from './tokyo-shortcuts.ts';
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
