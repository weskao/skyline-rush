// Falling off the road: through a missing bridge section (gap) or out of a span corridor over a chasm.
// Shared by every track's player car in the one 1D engine (`game.js`).
import type { TrackSection } from './game-types.ts';

export const SHORTCUT_HALF_WIDTH = 3; // m either side of the corridor centre
export const SHORTCUT_TOLERANCE = 2.5; // m above or below the corridor altitude (also the pylon height)
export const DECK_DEPTH = .45; // m: a solid shortcut deck's slab under its top (the corridor floor)
export const SPAN_LANDING = 60; // m: a span's last stretch eases down to its corridor; sinking there rests on the deck

/** On a span corridor's deck or above it, inside its sides: where a span car stays and span objects are drawn. */
export const overSpan = (section: TrackSection, x: number, altitude: number): boolean =>
  Math.abs(x - (section.x ?? 0)) < SHORTCUT_HALF_WIDTH && altitude > (section.altitude ?? 0) - SHORTCUT_TOLERANCE;

export interface TokyoRailResetAnchor { distance: number; x: number; upper: boolean }
export interface DeckResetAnchor { distance:number; x:number; upper:boolean; from:number; to:number; center:number; height:number; halfWidth?:number; underside?:number; span?:true }

export interface RecoverySeat {
  distance: number;
  course?: { edgeId: string; localS: number; checkpoint?:number };
  coursePad?: {edgeId:string; localS:number; x:number; from:number; to:number; halfWidth:number; edgeStart:number; distance:number; checkpoint:number};
  tokyoRail?: TokyoRailResetAnchor;
  deckLayer?: DeckResetAnchor;
  placement?: {x:number; altitude:number; drop:number};
}

export interface TrainImpact {
  forward: number; lateral: number; lift: number;
}

// A train's mass dominates the contact. Use signed relative velocity, with a bounded
// oblique ejection and vertical impulse rather than simulating a deformable vehicle.
export function trainImpactImpulse(speed: number, trainSpeed: number, drift: number, side: number): TrainImpact {
  const relative = Math.hypot(trainSpeed - speed, drift);
  const strength = Math.min(1, relative / 55);
  return {
    forward: drift ? Math.max(8, Math.min(22, speed * .55)) : Math.max(-28, Math.min(22, (trainSpeed - speed) * .65)),
    lateral: drift ? Math.sign(drift) * (12 + 10 * strength) : side * (9 + 9 * strength),
    lift: 3 + 3 * strength,
  };
}

export interface RoadRecovery {
  reason: 'fall' | 'reset';
  falling: boolean;
  impact?: TrainImpact;
  /** The thrown car's drawn offset (m) and velocity (m/s) from where it was hit; `impact-clearance.ts` keeps it out of solids. */
  slide?: { forward: number; lateral: number; vf: number; vl: number };
  assisted?: boolean; // automatic rescue after three consecutive failures on the same classic gap
  seat: RecoverySeat;
  elapsed: number;
  transferAt: number;
  reseated: boolean;
  waitingForSafeSeat?: boolean;
  speed: number;
  startAltitude: number;
  startVerticalSpeed: number;
  roll: number;
}

export interface FallingCar {
  distance: number; x: number; altitude: number; verticalSpeed: number; speed: number; cooldown: number; combo: number;
  drift: unknown; driftHold?: unknown; trick: unknown; poweredFlightTime: number; flightBoosted: boolean; falls: number;
  fall: { from: number; distance: number; time: number } | null; span?: boolean; recovery?: RoadRecovery;
  steering?: number; heading?: number; steerSign?: number; flick?: unknown; thrusting?: boolean; boosting?: boolean; braking?: boolean;
  cleanDistance?: number; flyBuffer?: number; nitroTime?: number; miniBoost?: number;
}

const FALL_TIME = .76;
const RESET_FADE_TIME = .18;
const IMPACT_TIME = 1.2;
const IMPACT_GRAVITY = 9.81;
const IMPACT_DRAG = 2.2;
export const LAND_TIME = .46; // s from the reseat to touchdown
const GRAVITY = 24;
export const LAND_HEIGHT = 2.2; // m above the road at the reseat
export const RESET_BACKTRACK = 28; // m, before searching for a safer approach

export function startRoadRecovery(car: FallingCar, seat: RecoverySeat, from: number, time: number, slowdown: number, reason: RoadRecovery['reason'] = 'fall', falling = reason === 'fall', impact?: TrainImpact): void {
  car.recovery = {
    reason, falling, seat, elapsed: 0, transferAt: impact ? IMPACT_TIME : falling ? FALL_TIME : RESET_FADE_TIME, reseated: false,
    speed: car.speed, startAltitude: car.altitude, startVerticalSpeed: Math.min(0, car.verticalSpeed),
    roll: Math.sign(car.steering || car.x) || 1,
  };
  if (impact) {
    car.recovery.impact = impact;
    car.recovery.slide = { forward: 0, lateral: 0, vf: impact.forward, vl: impact.lateral };
  }
  if (reason === 'fall') {
    car.falls++;
    car.fall = { from, distance: seat.distance, time };
  }
  car.recovery.speed *= slowdown;
  car.speed = 0;
  car.combo = car.cleanDistance = 0;
  car.drift = car.driftHold = car.trick = car.flick = null;
  car.poweredFlightTime = car.steerSign = car.steering = car.heading = car.flyBuffer = 0;
  car.flightBoosted = car.thrusting = car.boosting = car.braking = false;
  car.nitroTime = car.miniBoost = 0;
}

/** Step only the recovery pose. Return the seat once, at the covered camera cut. */
export function advanceRoadRecovery(car: FallingCar, dt: number): RecoverySeat | undefined {
  const recovery = car.recovery!;
  const slide = recovery.slide, slid = Math.min(dt, recovery.transferAt - recovery.elapsed);
  if (slide && slid > 0) {
    // Damped momentum, integrated exactly so 30/60/120 Hz agree: v·e^(-kt), offset += v·(1 - e^(-kt))/k.
    const decay = Math.exp(-IMPACT_DRAG * slid), travel = (1 - decay) / IMPACT_DRAG;
    slide.forward += slide.vf * travel; slide.lateral += slide.vl * travel;
    slide.vf *= decay; slide.vl *= decay;
  }
  recovery.elapsed += dt;
  const after = recovery.elapsed - recovery.transferAt;
  if (after < 0) {
    if (recovery.impact) {
      const t = recovery.elapsed, lift = recovery.impact.lift;
      const height = lift * t - IMPACT_GRAVITY * t ** 2 / 2;
      car.altitude = recovery.startAltitude + Math.max(0, height);
      car.verticalSpeed = height > 0 ? lift - IMPACT_GRAVITY * t : 0;
    } else if (recovery.falling) {
      car.verticalSpeed = recovery.startVerticalSpeed - GRAVITY * recovery.elapsed;
      car.altitude = recovery.startAltitude + recovery.startVerticalSpeed * recovery.elapsed - GRAVITY * recovery.elapsed ** 2 / 2;
    }
    return;
  }

  const settling = Math.min(1, after / LAND_TIME);
  const { x = 0, altitude = 0, drop = LAND_HEIGHT } = recovery.seat.placement ?? {};
  car.altitude = altitude + drop * (1 - settling ** 2);
  car.verticalSpeed = -2 * drop * settling / LAND_TIME;
  if (!recovery.reseated) {
    recovery.reseated = true;
    car.distance = recovery.seat.distance;
    car.x = x;
    car.span = recovery.seat.deckLayer?.span === true;
    car.cooldown = 1.5;
    return recovery.seat;
  }
  if (settling === 1) {
    car.altitude = altitude; car.verticalSpeed = 0;
    car.speed = recovery.speed;
    delete car.recovery;
  }
}

const smooth = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export function roadRecoveryFade(recovery: RoadRecovery): number {
  if(recovery.waitingForSafeSeat)return 1;
  const t = recovery.elapsed - recovery.transferAt;
  return t < 0 ? smooth(1 + t / (recovery.falling ? .24 : RESET_FADE_TIME)) : 1 - smooth(t / .20);
}

export function roadFallPose(recovery: RoadRecovery) {
  if (recovery.impact && recovery.slide) {
    const t = Math.min(recovery.elapsed, recovery.transferAt), impulse = recovery.impact, { forward, lateral } = recovery.slide;
    const side = Math.sign(lateral) || Math.sign(impulse.lateral);
    return {
      forward, lateral,
      yaw: -side * Math.min(3, Math.abs(lateral) * .22),
      pitch: -impulse.forward * .045 * Math.sin(Math.min(Math.PI, t * 4)),
      roll: -side * Math.min(3.1, Math.abs(lateral) * .32),
    };
  }
  const t = recovery.elapsed / recovery.transferAt;
  return {
    lateral: 0, yaw: 0,
    forward: Math.min(12, recovery.speed * .6) * (1 - (1 - t) ** 2),
    pitch: .38 * t ** 2,
    roll: -.45 * recovery.roll * t ** 2,
  };
}

export const roadFallInProgress = (recovery: RoadRecovery | undefined): recovery is RoadRecovery =>
  !!recovery && !recovery.reseated && (recovery.falling || !!recovery.impact);

/**
 * Span corridor: reaching its band puts the car on the span; above it the car stays on. Sinking below its deck or
 * leaving its sides before the end is a failed jump: back to the corridor start on the ground road, never ahead.
 * On the landing ramp (last SPAN_LANDING m) a sinking car rests on the deck and rolls off at the end.
 */
export function stepSpan(car: FallingCar, section: TrackSection | undefined, time: number, slowdown: number): void {
  if (!section?.span || car.distance >= section.to) { car.span = false; return; }
  const over = overSpan(section, car.x, car.altitude);
  const floor = (section.altitude ?? 0) - SHORTCUT_TOLERANCE, ramp = car.distance >= section.to - SPAN_LANDING;
  if (car.span && ramp && !over && Math.abs(car.x - (section.x ?? 0)) < SHORTCUT_HALF_WIDTH) { car.altitude = floor; car.verticalSpeed = Math.max(0, car.verticalSpeed); }
  else if (car.span && !over) startRoadRecovery(car, { distance: section.from }, section.from, time, slowdown);
  else if (over && car.altitude < (section.altitude ?? 0) + SHORTCUT_TOLERANCE) car.span = true;
}

export const CAR_HALF_WIDTH = .85; // m: half the car-vs-car box (|Δx| < 1.7)
/**
 * Solid deck (`section.deck`): a car body never sits inside the slab. Whichever side the car came from wins:
 * from below its roof stops at the underside, from above it rests on the top and drops off past the end or a side.
 */
export function stepDeck(car: Pick<FallingCar, 'distance' | 'x' | 'altitude' | 'verticalSpeed'>, section: TrackSection | undefined, previousAltitude: number, carHeight: number): void {
  if (!section?.deck || car.distance >= section.to || Math.abs(car.x - (section.x ?? 0)) >= SHORTCUT_HALF_WIDTH + CAR_HALF_WIDTH) return;
  const top = (section.altitude ?? 0) - SHORTCUT_TOLERANCE;
  solidSlab(car, top, top - DECK_DEPTH, previousAltitude, carHeight);
}

/** A solid slab from `under` to `top` that the car overlaps laterally (stepDeck, Tokyo's run-on girder in neon-roof.ts). */
export function solidSlab(car: Pick<FallingCar, 'altitude' | 'verticalSpeed'>, top: number, under: number, previousAltitude: number, carHeight: number): void {
  if (car.altitude + carHeight <= under || car.altitude >= top) return;
  if (previousAltitude + carHeight / 2 < (top + under) / 2) { car.altitude = under - carHeight; car.verticalSpeed = Math.min(0, car.verticalSpeed); }
  else { car.altitude = top; car.verticalSpeed = Math.max(0, car.verticalSpeed); }
}

/** A rival's scripted hop (a time cycle, no vertical speed) obeys the same solid decks, from its last clamped altitude. */
export function stepRivalDeck(rival: { distance: number; x: number; altitude: number }, sections: readonly TrackSection[], previousAltitude: number, carHeight: number): void {
  if (!rival.altitude && !previousAltitude) return; // grounded, the common case: no section lookup
  const car = { distance: rival.distance, x: rival.x, altitude: rival.altitude, verticalSpeed: 0 };
  stepDeck(car, sections.find(s => car.distance >= s.from && car.distance < s.to), previousAltitude, carHeight);
  rival.altitude = car.altitude;
}
