// Framing studied on both catalog cars in Crucible. +Z is the rear, yaw < 0 puts the key light on the visible flank.
// Pose: yaw, pitch, bounds fill, longitudinal focus (half-lengths from centre), vertical FOV.
type Pose = readonly [number, number, number, number, number];
// One continuous camera: each beat starts where the previous one landed, so the premiere has no cut.
// Detail on a long lens (lamp signature, flying along the flank to the outlets), then the side
// silhouette, then the destination three-quarter framing that holds under the title.
const OPENING: Pose = [-2.88, .115, 1.04, -.22, 30];
const shots = [
  { name: 'signature', beat: 'detail', end: 980, to: [-.43, .11, 1.13, .28, 32] },
  { name: 'thrusters', beat: 'detail', end: 2150, to: [-1.3, .2, 1, .12, 33] },
  { name: 'profile', beat: 'silhouette', end: 3580, to: [-1.89, .28, .87, -.07, 34] },
  { name: 'hero', beat: 'destination', end: 5800, to: [-2.42, .24, .79, 0, 37] },
] as const satisfies readonly { name: string; beat: string; end: number; to: Pose }[];

export type CarRevealShot = typeof shots[number]['name'];
export const CAR_REVEAL_MS = shots[shots.length - 1].end;
export const CAR_REVEAL_CUE_SECONDS: Readonly<Record<string, number | undefined>> = Object.fromEntries(
  shots.map((shot, i) => ['acquisition-car-' + shot.name, (shot.end - (shots[i - 1]?.end ?? 0)) / 1000]),
);

export function carRevealShot(milliseconds: number) {
  const time = Math.max(0, milliseconds);
  const index = shots.findIndex(shot => time < shot.end);
  const i = index < 0 ? shots.length - 1 : index;
  const shot = shots[i]!;
  const from: Pose = shots[i - 1]?.to ?? OPENING;
  const start = shots[i - 1]?.end ?? 0;
  const moveEnd = shot.name === 'hero' ? 5050 : shot.end;
  const u = Math.min(1, (time - start) / (moveEnd - start));
  const ease = u * u * (3 - 2 * u);
  const at = (axis: 0 | 1 | 2 | 3 | 4) => from[axis] + (shot.to[axis] - from[axis]) * ease;
  return { name: shot.name, beat: shot.beat, yaw: at(0), pitch: at(1), fill: at(2), focus: at(3), fov: at(4) };
}
