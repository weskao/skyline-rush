// Framing studied on both catalog cars in Crucible. +Z is the rear, yaw < 0 puts the key light on the visible flank.
// Pose: yaw, pitch, bounds fill, longitudinal focus (half-lengths from centre), vertical FOV, key light azimuth
// (radians from the nose towards the visible flank; π is straight behind the car).
type Pose = readonly [number, number, number, number, number, number];
type Shot = { name: string; beat: string; end: number; to: Pose };
/** The studio key of the car premiere, high over the front-left wheel. */
const KEY = Math.atan2(3, 5);
// One continuous camera: each beat starts where the previous one landed, so the premiere has no cut.
// Detail on a long lens (lamp signature, flying along the flank to the outlets), then the side
// silhouette, then the destination three-quarter framing that holds under the title.
const OPENING: Pose = [-2.88, .115, 1.04, -.22, 30, KEY];
const shots = [
  { name: 'signature', beat: 'detail', end: 980, to: [-.43, .11, 1.13, .28, 32, KEY] },
  { name: 'thrusters', beat: 'detail', end: 2150, to: [-1.3, .2, 1, .12, 33, KEY] },
  { name: 'profile', beat: 'silhouette', end: 3580, to: [-1.89, .28, .87, -.07, 34, KEY] },
  { name: 'hero', beat: 'destination', end: 5800, to: [-2.42, .24, .79, 0, 37, KEY] },
] as const satisfies readonly Shot[];
// Paint premiere, same continuous camera on the car the player drives: a long lens tracks a cropped panel of the
// rear flank forward while the key sweeps from behind the car (the flake glints as the highlight crosses it), a
// low side silhouette lets the clearcoat reflection run the length of the body, then the car premiere's title.
// Tuned on real WebGL captures of the reveal, not in Crucible (its server did not connect): restudy there when it does.
const PAINT_OPENING: Pose = [-1.15, .17, 1.6, .4, 24, 2.7];
const paintShots = [
  { name: 'flake', beat: 'detail', end: 1700, to: [-1.45, .12, 1.4, .15, 26, 1.6] },
  { name: 'clearcoat', beat: 'silhouette', end: 3300, to: [-1.6, .05, .86, -.06, 30, .7] },
  { name: 'hero', beat: 'destination', end: 5200, to: shots[3].to },
] as const satisfies readonly Shot[];

export type CarRevealShot = typeof shots[number]['name'] | typeof paintShots[number]['name'];
export const CAR_REVEAL_MS = shots[shots.length - 1].end;
export const PAINT_REVEAL_MS = paintShots[paintShots.length - 1].end;
export const CAR_REVEAL_CUE_SECONDS: Readonly<Record<string, number | undefined>> = Object.fromEntries(
  shots.map((shot, i) => ['acquisition-car-' + shot.name, (shot.end - (shots[i - 1]?.end ?? 0)) / 1000]),
);

/**
 * A frame can span a whole detail/silhouette beat on a slow renderer or after a
 * background pause. Rebase just that gap to the next beat so it gets a drawn
 * frame and its cue. Ordinary frame spacing keeps the authored timing.
 */
export function advanceRevealFrame(elapsed: number, delta: number, paint = false): number {
  const table = paint ? paintShots : shots;
  const next = Math.min(paint ? PAINT_REVEAL_MS : CAR_REVEAL_MS, elapsed + Math.max(0, delta));
  const current = table.findIndex(shot => elapsed < shot.end);
  const following = current >= 0 ? table[current + 1] : undefined;
  return following && next >= following.end ? table[current]!.end : next;
}

/** settle: when the last move lands, so the title holds still until the end. */
function sample<S extends readonly Shot[]>(table: S, opening: Pose, settle: number, milliseconds: number) {
  const time = Math.max(0, milliseconds);
  const index = table.findIndex(shot => time < shot.end);
  const i = index < 0 ? table.length - 1 : index;
  const shot = table[i]! as S[number];
  const from: Pose = table[i - 1]?.to ?? opening;
  const start = table[i - 1]?.end ?? 0;
  const moveEnd = i === table.length - 1 ? settle : shot.end;
  const u = Math.min(1, (time - start) / (moveEnd - start));
  const ease = u * u * (3 - 2 * u);
  const at = (axis: 0 | 1 | 2 | 3 | 4 | 5) => from[axis] + (shot.to[axis] - from[axis]) * ease;
  return { name: shot.name as S[number]['name'], beat: shot.beat, yaw: at(0), pitch: at(1), fill: at(2), focus: at(3), fov: at(4), key: at(5) };
}

export const carRevealShot = (milliseconds: number) => sample(shots, OPENING, 5050, milliseconds);
export const paintRevealShot = (milliseconds: number) => sample(paintShots, PAINT_OPENING, 4500, milliseconds);
