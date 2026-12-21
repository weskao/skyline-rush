// Contact continuity during the handoff between overlapping Tokyo road frames.
// This is deliberately independent of race ranking, drafting and following gaps.
import { Vector3 } from 'three';
import { tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { trackFrame } from './track-paths.ts';

type Pose = { distance: number; x: number; altitude?: number; tokyoShortcut?: string };
type Size = { halfWidth: number; front: number; rear: number; height?: number };

function roadBody(car: Pose, size: Size) {
  const f = tokyoDriverFrame(car.tokyoShortcut, car.distance) ?? trackFrame('tokyo', car.distance);
  const axes = [new Vector3(...f.right), new Vector3(...f.up), new Vector3(...f.forward)] as const;
  const [right, up, forward] = axes, height = size.height ?? 1.8;
  const center = new Vector3(f.point.x, f.point.y, f.point.z)
    .addScaledVector(right, car.x).addScaledVector(up, (car.altitude ?? 0) + height / 2)
    .addScaledVector(forward, (size.front - size.rear) / 2);
  return { axes, center, halfWidth: size.halfWidth, halfHeight: height / 2, halfLength: (size.front + size.rear) / 2 };
}

/** The interval of lateral movement in a's road frame for which the two boxes intersect. */
export function tokyoLateralContactWindow(a: Pose, aSize: Size, b: Pose, bSize: Size, margin = 0) {
  const first = roadBody(a, aSize), second = roadBody(b, bSize);
  const delta = second.center.clone().sub(first.center), right = first.axes[0];
  const axes = [...first.axes, ...second.axes, ...first.axes.flatMap(x => second.axes.map(y => x.clone().cross(y)))];
  const support = (body: typeof first, axis: Vector3) =>
    Math.abs(axis.dot(body.axes[0])) * body.halfWidth +
    Math.abs(axis.dot(body.axes[1])) * body.halfHeight +
    Math.abs(axis.dot(body.axes[2])) * body.halfLength;
  let lower = -Infinity, upper = Infinity;
  for (const axis of axes) {
    if (axis.lengthSq() <= 1e-16) continue;
    const n = axis.clone().normalize(), slope = n.dot(right);
    const reach = support(first, n) + support(second, n) + margin, gap = delta.dot(n);
    if (Math.abs(slope) <= 1e-10) {
      if (Math.abs(gap) > reach) return null;
      continue;
    }
    const lo = (gap - reach) / slope, hi = (gap + reach) / slope;
    lower = Math.max(lower, Math.min(lo, hi));
    upper = Math.min(upper, Math.max(lo, hi));
    if (lower > upper) return null;
  }
  return { lower, upper };
}
