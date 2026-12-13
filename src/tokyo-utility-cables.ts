import { Vector3 } from 'three';
import type { TokyoPlacement } from './tokyo-layout.ts';
import { tokyoLayout } from './tokyo-clearance.ts';
import { trackFrame } from './track-paths.ts';

const districts = [[535, 860], [1376, 3080], [4630, 5450], [7150, 8150]] as const;

export const tokyoUtilityDistrict = (at: number) =>
  districts.some(([from, to]) => from - 225 <= at && at < to + 125);

function crossarm(item: TokyoPlacement, offset: number) {
  const { point, right, up, forward } = trackFrame('tokyo', item.at, true);
  const [sx, sy, sz] = item.scale ?? [1, 1, 1];
  const yaw = item.yaw ?? 0;
  // The crossarm pins are in the Blender hip-roof module, above the street-facing eave.
  const x = (3.25 + offset) * sx, z = 4.43 * sz;
  return new Vector3(point.x, point.y, point.z)
    .addScaledVector(new Vector3(...right), item.lateral + Math.cos(yaw) * x + Math.sin(yaw) * z)
    .addScaledVector(new Vector3(...up), 9.025 * sy)
    .addScaledVector(new Vector3(...forward), Math.sin(yaw) * x - Math.cos(yaw) * z);
}

export function tokyoUtilityCableRuns(placements = tokyoLayout()): number[][][] {
  const runs: number[][][] = [];
  for (const side of [-1, 1]) {
    const poles = placements.filter(item => item.piece === 'house_hip' && !item.branch &&
      districts.some(([from, to]) => from <= item.at && item.at < to) && Math.sign(item.lateral) === side)
      .sort((a, b) => a.at - b.at);
    for (let i = 1; i < poles.length; i++) {
      const from = poles[i - 1]!, to = poles[i]!;
      const spacing = to.at - from.at;
      if (spacing > 67) continue; // Keep cross streets and the tower plaza visually open.
      for (const offset of [-.61, .61]) {
        const a = crossarm(from, offset), b = crossarm(to, offset);
        runs.push(Array.from({ length: 7 }, (_, step) => {
          const t = step / 6, p = a.clone().lerp(b, t);
          p.y -= .026 * spacing * 4 * t * (1 - t);
          return p.toArray();
        }));
      }
    }
  }
  return runs;
}
