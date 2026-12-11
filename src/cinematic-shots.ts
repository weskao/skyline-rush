/** Camera offsets: [right, height, forward] in metres relative to the featured car. FOV is vertical. */
type Offset = readonly [number, number, number];
export interface CinematicPose { eye: Offset; target: Offset; fov: number }
export interface CinematicShot {
  id: string;
  ms: number;
  from: CinematicPose;
  to: CinematicPose;
  easing?: 'in' | 'out' | 'smooth';
  live?: boolean;
  compactClearance?: number;
  outsideGridLane?: boolean;
  keepRoadSide?: boolean;
}
const pose = (eye: Offset, target: Offset, fov: number): CinematicPose => ({ eye, target, fov });
const shot = (id: string, ms: number, from: CinematicPose, to: CinematicPose, easing: CinematicShot['easing'] = 'smooth', live = false): CinematicShot => ({
  id, ms, from, to, easing, live,
});

const hero = pose([-5.7, 1.65, 5.4], [0, .65, 0], 43);
export const OPENING = [
  // The authored Roadster blade is at Z -2.514 in model units. Aim through
  // its off-centre segment; the fender can enter without revealing the rear.
  shot('01-awakening', 1450, pose([2.2, .66, 3.96], [.49, .66, 2.514], 30), pose([1.98, .63, 3.73], [.49, .65, 2.514], 28), 'out'),
  shot('02-wheel-detail', 1550, pose([3.6, .60, 2.15], [1.12, .48, 1.35], 31), pose([3.4, .71, 1.22], [1.08, .46, 1.29], 30)),
  shot('03-vehicle-reveal', 1450, pose([5.9, 1.25, 6.25], [0, .6, 0], 41), pose([5.05, 1.37, 5.6], [0, .62, 0], 39), 'out'),
  shot('04-orbital-camera', 1550, pose([7.4, 3.35, -2.15], [0, .5, 0], 43), pose([5.55, 4.3, -5.55], [0, .5, 0], 44)),
  shot('05-launch', 1200, pose([-1.6, .72, -6], [0, 1.3, 10], 47), pose([1.1, .82, -7.9], [0, 1.7, 18], 49), 'in'),
  { ...shot('06-tokyo-night', 1250, pose([3.2, 1.82, -8.15], [0, .94, 4.15], 55), pose([3, 1.62, -7.7], [0, .88, 3.92], 54), 'out'), compactClearance: .15 },
  { ...shot('07-drift', 1250, pose([6.4, 1.48, -5.3], [0, .79, -.85], 51), pose([7, 1.65, -5.9], [0, .84, -.9], 52)), compactClearance: .43, keepRoadSide: true },
  shot('08-nitro', 1300, pose([-.4, 1.5, -6.4], [0, .6, 8], 50), pose([-.05, 1.7, -6.8], [0, 1.2, 18], 61), 'in'),
  { ...shot('09-rocket-flight', 1850, pose([6.8, .48, -6.35], [0, .83, -1.3], 51), pose([7.05, .82, -8.2], [0, .95, -1.25], 54)), compactClearance: .39, keepRoadSide: true },
  shot('10-skyline-reveal', 2150, pose([-8.2, 4.6, -10.6], [0, .4, 6.4], 53), pose([-12.6, 8.4, -14.3], [0, .4, 9.1], 56), 'out'),
  { ...shot('11-logo-reveal', 1400, pose([-4.65, 2.2, -8.45], [0, .92, 1.35], 47), pose([-4.2, 1.83, -7.1], [0, .90, 1.12], 46), 'out'), compactClearance: .30 },
  shot('12-main-menu', 1600, hero, hero, 'smooth', true),
] as const satisfies readonly CinematicShot[];

export const PRE_RACE = [
  shot('16-race-preparation', 1050, pose([-11, 14, -14], [0, .25, 23], 57), pose([-5.7, 6.3, -9.5], [0, .5, 13], 54)),
  // Track across the outside front quarter, keeping the nose readable until the chase cut.
  { ...shot('17-starting-grid', 800, pose([-8.2, 1.18, 7.2], [0, .68, .24], 45), pose([-7.65, 1.35, 4.2], [0, .70, .18], 47), 'out'), compactClearance: .72, outsideGridLane: true },
  shot('18-race-countdown', 700, pose([-3.9, 1.4, -5.55], [0, .9, 17], 50), pose([0, 2.5, -9.5], [0, 1.1, 21], 56)),
  shot('19-gameplay-handoff', 450, pose([0, 2.5, -9.5], [0, 1.1, 21], 56), pose([0, 2.5, -9.5], [0, 1.1, 21], 56), 'out', true),
] as const satisfies readonly CinematicShot[];

export const POST_RACE = [
  shot('20-finish-line', 1350, pose([5.8, 1.25, 4.85], [0, .55, .7], 47), pose([6.5, 1.85, -3.2], [0, .68, 1.3], 47), 'out'),
  shot('21-post-race', 2150, pose([6.5, 1.85, -3.2], [0, .68, 1.3], 47), pose([4.8, 2.3, -7.1], [0, 1, 3.1], 49), 'smooth', true),
] as const satisfies readonly CinematicShot[];

// On a tall phone or a split screen the car stays in frame through the cut to Results.
const compactFinish = [
  { ...shot('20-finish-line', 1350, pose([7.2, 1.5, 4.85], [0, .63, .5], 47), pose([7.6, 1.94, -3.4], [0, .70, .45], 48), 'out'), compactClearance: .65 },
  { ...shot('21-post-race', 2150, pose([7.6, 1.94, -3.4], [0, .70, .45], 48), pose([6.6, 2.55, -7.1], [0, .85, .7], 49)), compactClearance: .65 },
] as const satisfies readonly CinematicShot[];
export const finishShotsForViewport = (aspect: number, split: boolean): readonly CinematicShot[] =>
  split || aspect < .82 ? compactFinish : POST_RACE;

export function sampleCinematic(shots: readonly CinematicShot[], ms: number) {
  if (!Number.isFinite(ms)) return null;
  let remaining = Math.max(0, ms);
  for (const [index, shot] of shots.entries()) {
    if (!Number.isFinite(shot.ms) || shot.ms <= 0) continue;
    if (remaining < shot.ms) {
      const u = remaining / shot.ms;
      const progress = shot.easing === 'in' ? u * u : shot.easing === 'out' ? 1 - (1 - u) ** 3 : u * u * (3 - 2 * u);
      return { shot, index, progress };
    }
    remaining -= shot.ms;
  }
  return null;
}
