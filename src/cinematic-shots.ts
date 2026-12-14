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
  /** A wide-frame midpoint accent; it blends out before both joins and does not affect narrow panes. */
  wideHero?: CinematicPose;
  easing?: 'in' | 'out' | 'smooth' | 'linear' | 'settle';
  live?: boolean;
  /** Preserve the real camera and projection; the actor moves into its framing. */
  liveOnly?: boolean;
  compactClearance?: number;
  /** Least horizontal field, in degrees, across the active view: a narrow frame widens its lens to hold two far landmarks. */
  minSpan?: number;
  /** Clearance reached by the end of the move, when a whole-car fit tightens into a detail. */
  compactClearanceTo?: number;
  outsideGridLane?: boolean;
  keepRoadSide?: boolean;
  /** Work from the road-centre side of the car, so the lens stays inside the guardrails. */
  towardRoadCentre?: boolean;
  /** A change of location or car position needs an editorial dip, not an extra scene render. */
  dipOnEntry?: boolean;
  /** Time to leave the live driving camera rather than snapping to the first film pose. */
  easeFromLiveMs?: number;
  /** A race started from Home leaves the camera Home presented over this long (shot time), inside the shot. */
  departFromHomeMs?: number;
  /** Camera hits (shake, kick, lens punch) in shot time; applied only when motion effects are allowed. */
  impact?: readonly CinematicImpact[];
  /** A road pickup on the film's own road, taken `at` ms into the shot with the real collect VFX; never a race item. */
  pickup?: { at: number; tier: 'cell' | 'can' | 'tank' | 'overcharge' };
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
// The wide frames both the Tower (left of the road) and the line train crossing ahead-right, about 35° apart.
const towerFit = { compactClearance: .15, minSpan: 44 };
const towerStart = pose([.6, 1.82, -8.8], [.6, .94, 4.15], 55);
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
  // Glide away from the lamp early enough to hold the full wheel before the pullback.
  { ...shot('02-wheel-detail', 1200, lampEnd, wheelEnd, 'settle'), ...studioFit },
  // One pullback into the hero pose. An exterior waypoint made the camera
  // fall back past the portrait, then push in before the orbit.
  { ...shot('03-vehicle-reveal', 1200, wheelEnd, studioHero, 'out'), ...studioFit, via: pose([4.98, 1.35, 5.45], [0, .62, 0], 38.5) },
  // The orbit turns the body through the key light (the paint beat) and settles low on the lit rear quarter.
  { ...shot('04-orbital-camera', 2000, studioHero, rearQuarter), ...studioFit, via: pose([7.5, 2.5, -.97], [0, .55, .12], 43) },
  // Act 2, speed. A match cut on the rear quarter: the car pulls away and the camera rises into the establishing wide.
  { ...shot('05-launch', 1100, rearQuarter, towerStart, 'in'), ...towerFit, dipOnEntry: true },
  { ...shot('06-tokyo-night', 1200, towerStart, pose([-.3, 3.1, -11.2], [2.1, 1.2, 6.1], 57), 'out'), ...towerFit },
  { ...shot('07-drift', 1250, pose([6.9, .8, -4.95], [0, .7, -.2], 50), tokyoDriftExit), ...tokyoStepFit, dipOnEntry: true },
  { ...shot('08-nitro', 1200, tokyoDriftExit, tokyoChase), ...tokyoStepFit,
    impact: [{ at: 120, ms: 520, shake: .05, kick: .32, punch: 5 }] },
  // The hit drops the camera from the chase to the low rear quarter, where the boost jets burn.
  { ...shot('08b-boost', 1250, tokyoChase, pose([3.3, .75, -5.6], [-.35, .7, .6], 46)), ...tokyoStepFit,
    impact: [{ at: 400, ms: 480, shake: .07, kick: .22, punch: 6 }], pickup: { at: 200, tier: 'tank' } },
  // Act 3, flight.
  { ...shot('09-rocket-flight', 1500, pose([6.8, .48, -6.35], [0, .83, -1.3], 51), coastFlightEnd), ...coastFit, dipOnEntry: true,
    wideHero: pose([5.85, .66, -6.65], [-.75, .5, -1.65], 47),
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

const gridFit = { compactClearance: .72, outsideGridLane: true };
const gridPassEnd = pose([-7.65, 1.35, 4.2], [0, .70, .18], 47);
// Wheel height behind the outside rear corner: wheel, exhaust and mounted effects, with the field beyond.
const gridDetail = pose([-2.75, .5, -4.7], [-.5, .42, -1.9], 36);
const gridDetailFit = { compactClearance: .3, outsideGridLane: true };

// A long aerial and one dip, then a single move: nose pass, down the flank to the tail detail, up into the driver's rig.
export const PRE_RACE = [
  // Any clearance fits the shot to the active pane: on a fold the aerial is composed inside the scene pane.
  { ...shot('16-race-preparation', 1050, pose([-11, 14, -14], [0, .25, 23], 57), pose([-5.7, 6.3, -9.5], [0, .5, 13], 54)), compactClearance: .01,
    // From Home: a match cut on the car (same framing, now on the grid), then a crane around and up into this aerial.
    departFromHomeMs: 900 },
  // Track across the outside front quarter, keeping the nose readable before the flank move.
  { ...shot('17-starting-grid', 800, pose([-8.2, 1.18, 7.2], [0, .68, .24], 45), gridPassEnd, 'out'), ...gridFit, dipOnEntry: true,
    impact: [{ at: 40, ms: 260, shake: .035, kick: .1, punch: 1.5 }] },
  { ...shot('18-race-countdown', 650, gridPassEnd, gridDetail), ...gridFit, compactClearanceTo: gridDetailFit.compactClearance },
  // The film pose lifts over the tail while the real rig, lens and projection take over.
  // The engine-blip hit is over by 300 ms, so the last frames are the untouched live rig.
  { ...shot('19-gameplay-handoff', 500, gridDetail, pose([-1.5, 3, -4.2], [0, 1, 0], 50), 'smooth', true), ...gridDetailFit,
    impact: [{ at: 0, ms: 300, shake: .03, kick: .1, punch: 1.5 }] },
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
    if (prior !== null && Math.max(lastAuthored, authored) < recovery
        && points.some(at => prior < at && at < elapsed && elapsed - at <= lookbackMs)) {
      // A dropped frame can skip the peak even if both samples catch the faint edges.
      // Give the first submitted view a short fade without another render or pausing either clock.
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

type FinishMove = { approach: CinematicPose; low: CinematicPose; flank: CinematicPose; fit?: Pick<CinematicShot, 'compactClearance' | 'keepRoadSide'> };
// One move out of the driving rig in every layout: low behind the tail, up the flank, back to a rear-quarter hero.
function finishSequence({ approach, low, flank, fit }: FinishMove, hero: CinematicPose, heroImpact?: CinematicShot['impact']) {
  return [
    // Crossing the line, then the whoosh as the lens passes low behind the tail.
    { ...shot('20-finish-line', 1350, approach, flank), via: low, ...fit, towardRoadCentre: true, easeFromLiveMs: 460,
      impact: [{ at: 0, ms: 420, shake: .06, kick: .18, punch: 3 }, { at: 675, ms: 420, shake: .05, kick: .2, punch: 3 }] },
    // Any hero hit ends before the hold, so the pose kept behind Results is the authored one.
    { ...shot('21-post-race', 2150, flank, hero), ...fit, towardRoadCentre: true, impact: heroImpact },
  ] as const satisfies readonly CinematicShot[];
}

const wideFinish: FinishMove = {
  approach: pose([1.6, 2.1, -8.2], [0, .9, 3.5], 54),
  low: pose([3.6, .55, -5.6], [0, .62, 1.2], 50),
  flank: pose([6.9, 1.45, -1.6], [0, .72, .5], 45),
};
// Narrow frames and fold panes see the same move more end-on, so the whole car stays large inside the pane.
const compactFinish: FinishMove = {
  approach: pose([1.3, 2.1, -7.4], [-.3, .8, -.2], 54),
  low: pose([2.6, .5, -6.5], [-.35, .6, -.2], 50),
  flank: pose([3.3, 2.5, -6.3], [-.35, .75, -.2], 47),
  fit: { compactClearance: .05, keepRoadSide: true },
};
// Places other than first settle level and close; the winner's last move rises to a wider frame.
const levelHero = pose([5.3, 2, -6.9], [0, .98, 2.3], 47), winnerHero = pose([6.2, 3.1, -8.4], [0, 1, 2.6], 50);
const compactLevelHero = pose([3.6, 2.1, -7.5], [-.35, .85, -.2], 47), compactWinnerHero = pose([4.3, 3.5, -8.9], [-.35, .9, -.2], 50);
const winnerHit = [{ at: 1600, ms: 450, shake: .04, kick: .15, punch: 2.5 }] as const;
export const POST_RACE = finishSequence(wideFinish, levelHero);
const finishTables = [POST_RACE, finishSequence(wideFinish, winnerHero, winnerHit),
  finishSequence(compactFinish, compactLevelHero), finishSequence(compactFinish, compactWinnerHero, winnerHit)];
/** `winner` is the recorded place read from the result; the film never writes it. */
export const finishShotsForViewport = (aspect: number, split: boolean, winner = false): readonly CinematicShot[] =>
  finishTables[(split || aspect < .82 ? 2 : 0) + (winner ? 1 : 0)];

export function sampleCinematic(shots: readonly CinematicShot[], ms: number) {
  if (!Number.isFinite(ms)) return null;
  let remaining = Math.max(0, ms);
  for (const [index, shot] of shots.entries()) {
    if (!Number.isFinite(shot.ms) || shot.ms <= 0) continue;
    if (remaining < shot.ms) {
      const u = remaining / shot.ms;
      const smooth = u * u * (3 - 2 * u);
      const progress = shot.easing === 'linear' ? u : shot.easing === 'in' ? u * u : shot.easing === 'out' ? 1 - (1 - u) ** 3
        : shot.easing === 'settle' ? smooth * (2 - smooth) : smooth;
      return { shot, index, progress, shotElapsed: remaining };
    }
    remaining -= shot.ms;
  }
  return null;
}
