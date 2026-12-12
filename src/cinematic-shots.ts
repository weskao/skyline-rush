import type { CinematicImpact } from './cinematic-impact.ts';

/** Camera offsets: [right, height, forward] in metres relative to the featured car. FOV is vertical. */
type Offset = readonly [number, number, number];
export interface CinematicPose { eye: Offset; target: Offset; fov: number }
export interface CinematicShot {
  id: string;
  ms: number;
  from: CinematicPose;
  to: CinematicPose;
  via?: CinematicPose;
  easing?: 'in' | 'out' | 'smooth' | 'linear';
  live?: boolean;
  /** Preserve the real camera and projection; the actor moves into its framing. */
  liveOnly?: boolean;
  compactClearance?: number;
  outsideGridLane?: boolean;
  keepRoadSide?: boolean;
  /** A change of location or car position needs an editorial dip, not an extra scene render. */
  dipOnEntry?: boolean;
  /** Time to leave the live driving camera rather than snapping to the first film pose. */
  easeFromLiveMs?: number;
  /** Camera hits (shake, kick, lens punch) in shot time; applied only when motion effects are allowed. */
  impact?: readonly CinematicImpact[];
}
const pose = (eye: Offset, target: Offset, fov: number): CinematicPose => ({ eye, target, fov });
const shot = (id: string, ms: number, from: CinematicPose, to: CinematicPose, easing: CinematicShot['easing'] = 'smooth', live = false): CinematicShot => ({
  id, ms, from, to, easing, live,
});

const hero = pose([-5.7, 1.65, 5.4], [0, .65, 0], 43);
// Edits inside an act share one pose and one fit, so the move never breaks; an act changes on a light dip.
const studioFit = { compactClearance: .93 };
const lampEnd = pose([1.98, .63, 3.73], [.49, .65, 2.514], 28);
const wheelEnd = pose([3.4, .71, 1.22], [1.08, .46, 1.29], 30);
const studioHero = pose([5.05, 1.37, 5.6], [0, .62, 0], 39);
const rearQuarter = pose([3.8, 1.42, -6.9], [0, .7, -.36], 46);
const towerFit = { compactClearance: .15 };
const towerStart = pose([3.2, 1.82, -8.15], [0, .94, 4.15], 55);
const tokyoDriftExit = pose([5.6, 1.35, -5.3], [0, .8, -.6], 51);
const tokyoChase = pose([.1, 1.75, -5.5], [0, .75, 2.6], 58);
const tokyoStepFit = { compactClearance: .43, keepRoadSide: true };
const coastFlightEnd = pose([7.05, .82, -8.2], [0, .95, -1.25], 54);
const coastTitleStart = pose([4.65, 2.2, -8.45], [0, .92, 1.35], 47);
const coastFit = { compactClearance: .39, keepRoadSide: true };

export const OPENING = [
  // Act 1, ignition. The authored Roadster blade is at Z -2.514 in model units. Aim through
  // its off-centre segment; the fender can enter without revealing the rear.
  { ...shot('01-awakening', 1200, pose([2.2, .66, 3.96], [.49, .66, 2.514], 30), lampEnd, 'out'), ...studioFit },
  // The same move leaves the lamp and tracks the painted fender back to the wheel.
  { ...shot('02-wheel-detail', 1200, lampEnd, wheelEnd), ...studioFit },
  { ...shot('03-vehicle-reveal', 1200, wheelEnd, studioHero, 'out'), ...studioFit, via: pose([5.9, 1.25, 6.25], [0, .6, 0], 41) },
  // The orbit turns the body through the key light (the paint beat) and settles low on the lit rear quarter.
  { ...shot('04-orbital-camera', 2000, studioHero, rearQuarter), ...studioFit, via: pose([7.5, 2.5, -.97], [0, .55, .12], 43) },
  // Act 2, speed. A match cut on the rear quarter: the car pulls away and the camera rises into the establishing wide.
  { ...shot('05-launch', 1100, rearQuarter, towerStart, 'in'), ...towerFit, dipOnEntry: true },
  { ...shot('06-tokyo-night', 1200, towerStart, pose([4.6, 3.1, -11.2], [0, 1.2, 6.5], 57), 'out'), ...towerFit },
  { ...shot('07-drift', 1250, pose([6.9, .8, -4.95], [0, .7, -.2], 50), tokyoDriftExit), ...tokyoStepFit, dipOnEntry: true },
  { ...shot('08-nitro', 1200, tokyoDriftExit, tokyoChase), ...tokyoStepFit,
    impact: [{ at: 120, ms: 520, shake: .05, kick: .32, punch: 5 }] },
  // The hit drops the camera from the chase to the low rear quarter, where the boost jets burn.
  { ...shot('08b-boost', 1250, tokyoChase, pose([3.3, .75, -5.6], [-.35, .7, .6], 46)), ...tokyoStepFit,
    impact: [{ at: 400, ms: 480, shake: .07, kick: .22, punch: 6 }] },
  // Act 3, flight.
  { ...shot('09-rocket-flight', 1500, pose([6.8, .48, -6.35], [0, .83, -1.3], 51), coastFlightEnd), ...coastFit, dipOnEntry: true,
    impact: [{ at: 60, ms: 520, shake: .06, kick: .28, punch: 4.5 }] },
  { ...shot('10-skyline-reveal', 2100, coastFlightEnd, coastTitleStart), ...coastFit, via: pose([10.3, 9.4, -13.2], [0, .78, 3.5], 57),
    impact: [{ at: 1750, ms: 330, shake: .09, kick: .12, punch: 2 }] },
  // Act 4, title and arrival.
  { ...shot('11-logo-reveal', 1200, coastTitleStart, pose([4.2, 1.83, -7.1], [0, .90, 1.12], 46), 'out'), ...coastFit },
  { ...shot('12-main-menu', 1600, hero, hero, 'linear', true), liveOnly: true, dipOnEntry: true },
] as const satisfies readonly CinematicShot[];

function editPoints(shots: readonly CinematicShot[]): number[] {
  let elapsed = 0;
  const cuts: number[] = [];
  for (const shot of shots) {
    if (shot.dipOnEntry) cuts.push(elapsed);
    elapsed += shot.ms;
  }
  return cuts;
}

function cutShade(cuts: readonly number[], elapsed: number | null, peak: number, outMs: number, inMs: number): number {
  if (elapsed === null || !Number.isFinite(elapsed)) return 0;
  for (const at of cuts) {
    const offset = elapsed - at;
    const distance = Math.abs(offset) / (offset < 0 ? outMs : inMs);
    if (distance >= 1) continue;
    const u = 1 - distance;
    return peak * u * u * (3 - 2 * u);
  }
  return 0;
}

export const PRE_RACE = [
  shot('16-race-preparation', 1050, pose([-11, 14, -14], [0, .25, 23], 57), pose([-5.7, 6.3, -9.5], [0, .5, 13], 54)),
  // Track across the outside front quarter, keeping the nose readable until the chase cut.
  { ...shot('17-starting-grid', 800, pose([-8.2, 1.18, 7.2], [0, .68, .24], 45), pose([-7.65, 1.35, 4.2], [0, .70, .18], 47), 'out'), compactClearance: .72, outsideGridLane: true, dipOnEntry: true },
  { ...shot('18-race-countdown', 700, pose([-3.9, 1.4, -5.55], [0, .9, 17], 50), pose([0, 2.5, -9.5], [0, 1.1, 21], 56)), dipOnEntry: true },
  shot('19-gameplay-handoff', 450, pose([0, 2.5, -9.5], [0, 1.1, 21], 56), pose([0, 2.5, -9.5], [0, 1.1, 21], 56), 'out', true),
] as const satisfies readonly CinematicShot[];

const openingCuts = editPoints(OPENING), gridCuts = editPoints(PRE_RACE);
/** Lighting follows the camera clock without changing the race or screenplay duration. */
export const openingCutShade = (elapsed: number | null): number => cutShade(openingCuts, elapsed, .72, 150, 190);
export const preRaceCutShade = (elapsed: number | null): number => cutShade(gridCuts, elapsed, .46, 110, 150);

function createCutPlayback(points: readonly number[], sample: (elapsed: number) => number, recovery: number, lookbackMs: number) {
  let shown: number | null = null, rescuedAt: number | null = null, lastAuthored = 0, shade = 0;
  return (elapsed: number | null): number => {
    if (elapsed === null || !Number.isFinite(elapsed) || elapsed < 0) {
      shown = rescuedAt = null;
      lastAuthored = shade = 0;
      return 0;
    }
    if (elapsed === shown) return shade;
    if (shown !== null && elapsed < shown) {
      shown = rescuedAt = null;
      lastAuthored = 0;
    }
    const authored = sample(elapsed), prior = shown;
    if (prior !== null && !lastAuthored && !authored
        && points.some(at => prior < at && at < elapsed && elapsed - at <= lookbackMs)) {
      // The first submitted image after a late cut still gets a brief fade.
      // No extra render, replayed frame or pause of either clock.
      rescuedAt = elapsed;
    }
    const remaining = rescuedAt === null ? 0 : Math.max(0, 1 - (elapsed - rescuedAt) / 140);
    lastAuthored = authored;
    shown = elapsed;
    shade = Math.max(authored, recovery * remaining * remaining);
    return shade;
  };
}

export const createOpeningCutPlayback = () => createCutPlayback(openingCuts, openingCutShade, .44, 330);
export const createGridCutPlayback = () => createCutPlayback(gridCuts, preRaceCutShade, .28, 290);

function finishSequence(approach: CinematicPose, pass: CinematicPose, hero: CinematicPose, compactClearance?: number) {
  return [
    { ...shot('20-finish-line', 1350, approach, pass), compactClearance, easeFromLiveMs: compactClearance ? undefined : 460 },
    { ...shot('21-post-race', 2150, pass, hero), compactClearance },
  ] as const satisfies readonly CinematicShot[];
}

// Follow the car from a wide, road-facing view to its flank, then float back
// into the shared rear-quarter portrait; all tracks use the actual car pose.
export const POST_RACE = finishSequence(
  pose([5.7, 1.55, -8.65], [0, .72, 3.8], 51),
  pose([7.25, 1.8, -2.9], [0, .70, .95], 46),
  pose([5.8, 2.55, -7.75], [0, 1.02, 2.55], 49),
);
const compactFinish = finishSequence(
  pose([7.3, 1.6, -7.4], [0, .68, 3.0], 51),
  pose([7.5, 1.92, -3.65], [0, .70, 1.15], 48),
  pose([6.8, 2.55, -7.2], [0, .98, 2.7], 49),
  .65,
);
export const finishShotsForViewport = (aspect: number, split: boolean): readonly CinematicShot[] =>
  split || aspect < .82 ? compactFinish : POST_RACE;

export function sampleCinematic(shots: readonly CinematicShot[], ms: number) {
  if (!Number.isFinite(ms)) return null;
  let remaining = Math.max(0, ms);
  for (const [index, shot] of shots.entries()) {
    if (!Number.isFinite(shot.ms) || shot.ms <= 0) continue;
    if (remaining < shot.ms) {
      const u = remaining / shot.ms;
      const progress = shot.easing === 'linear' ? u : shot.easing === 'in' ? u * u : shot.easing === 'out' ? 1 - (1 - u) ** 3 : u * u * (3 - 2 * u);
      return { shot, index, progress, shotElapsed: remaining };
    }
    remaining -= shot.ms;
  }
  return null;
}
