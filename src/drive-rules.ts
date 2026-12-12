import { physicalGap } from './circuit-track.ts';

// The one set of speed and fuel rules every racer drives by: the player (game.js) and the rivals
// (rival-driver.ts) read the same numbers, so a rival can never out-accelerate or out-run the player's car.
export const MAX_SPEED = 88; // m/s on the throttle alone
export const AUTO_MAX_SPEED = 80; // m/s (288 km/h) after the player leaves AUTO driving on its own
const AUTO_IDLE_SECONDS = 5;
export const BOOST_CAP_BONUS = 14; // m/s added to the cap while BOOST (or a mini boost) runs
export const NITRO_CAP_BONUS = 30; // m/s added to the cap during NITRO
export const THROTTLE_ACCEL = 15; // m/s²
export const BOOST_ACCEL = 12; // m/s² on top of the throttle
export const NITRO_ACCEL = 40; // m/s² on top of the throttle
export const OVER_CAP_DECEL = 18; // m/s² shed while above the current cap

interface AutoThrottleInput { autoThrottle?: boolean; brake?: boolean; fly?: boolean; boost?: boolean; nitro?: boolean }

export function playerSpeedLimit(car: { trick?: { done: boolean } | null; autoIdleTime?: number }, input: AutoThrottleInput, steer: number, nitro: boolean, boosted: boolean, dt: number): number {
  const rolling = car.trick?.done === false;
  const idle = input.autoThrottle === true && steer === 0 && !input.brake && !input.fly && !input.boost && !input.nitro && !rolling;
  // Keep manual-only race state identical for deterministic replays.
  const autoIdleTime = idle ? Math.min(AUTO_IDLE_SECONDS, (car.autoIdleTime ?? 0) + dt) : 0;
  if (idle || car.autoIdleTime) car.autoIdleTime = autoIdleTime;
  if (nitro) return MAX_SPEED + NITRO_CAP_BONUS;
  if (boosted) return MAX_SPEED + BOOST_CAP_BONUS;
  return autoIdleTime >= AUTO_IDLE_SECONDS ? AUTO_MAX_SPEED : MAX_SPEED;
}

export const NITRO_TIME = 2.5; // seconds one charge lasts
export const NITRO_EXTEND = NITRO_TIME; // seconds a press during NITRO adds: a full charge, so chaining wastes no time
/** One NITRO press, the same for the player and the rivals: spends a charge, starts a burst or extends the running
 * one without stacking speed. True when a new burst began. */
export function pressNitro(car: { nitro: number; nitroTime: number; nitroUses: number }): boolean {
  car.nitro -= 1;
  if (car.nitroTime > 0) { car.nitroTime += NITRO_EXTEND; return false; }
  car.nitroTime = NITRO_TIME;
  car.nitroUses++;
  return true;
}
export const FLY_DRAIN = 15; // fuel/s while thrusting (Phase 1: more room to fly while preserving ground recharge)
export const BOOST_DRAIN = 10; // fuel/s while boosting on the road
export const TOKYO_HYPERDRIVE_REGEN = 4; // fuel/s while moving on Tokyo's powered road; BOOST still has a net drain
/** Fuel after this frame's BOOST drain, then Tokyo's powered-road regen (order matters for replay determinism). */
export function boostFuel(trackId: string, car: { fuel: number; thrusting: boolean; section?: string; altitude: number; speed: number }, boost: boolean, dt: number): number {
  let fuel = car.fuel;
  // AIR DASH: combined drain is 18/s (15 FLY + 3 BOOST), rather than adding 10/s to FLY.
  if (boost) fuel = Math.max(0, fuel - (car.thrusting ? 3 : BOOST_DRAIN) * dt);
  if (trackId === 'tokyo' && car.section === 'boost-tunnel' && car.altitude < .1 && car.speed >= 20) fuel = Math.min(100, fuel + TOKYO_HYPERDRIVE_REGEN * dt);
  return fuel;
}
/** Every mini-boost source goes through here: refresh the boost (never shortened) and record one event for the
 * start cue (mini-boost-cue.ts). `tier`: the drift tier that paid (1-3), 0 for the other sources. */
export function grantMiniBoost(car: { miniBoost: number; miniBoostEvent: unknown }, seconds: number, time: number, tier = 0): void {
  car.miniBoost = Math.max(car.miniBoost, seconds);
  car.miniBoostEvent = { time, tier };
}
export const GROUND_FUEL_REGEN = 13; // fuel/s on the road with FLY and BOOST released
export const UPHILL_FUEL_REGEN = 6.5; // fuel/s on an uphill section
export const GLIDE_FUEL_REGEN = 4; // fuel/s while airborne with FLY and boost released
// DRIFT: brake + steer on the ground at speed; tuning in docs/superpowers/specs/2026-11-13-drift-balance-design.md.
export const DRIFT_MIN_SPEED = 45; // m/s needed to start or hold a drift
export const DRIFT_BLEED = 1.5; // m/s^2 lost while drifting (normal braking is 35)
// Share of the steering slide kept while drifting (user, 2026-11-14, revised): at 1 a full-lock drift crossed the 20 m
// road at 9 m/s and hit the far rail before the 2 s tier; 0.8 felt too slow, 0.9 leaves ~16 m over 2 s.
export const DRIFT_LATERAL = 0.9;
export const DRIFT_FLIP_GRACE = 0.2; // s of neutral steer a drift survives while flipping sides; earns no drift time
// Per threshold: seconds drifted, total NITRO charges by then (credited as each tier is reached), mini-boost seconds on release.
export const DRIFT_REWARDS = [{ time: 2, nitro: 0.35, boost: 1.6 }, { time: 1.2, nitro: 0.22, boost: 1.1 }, { time: 0.6, nitro: 0.1, boost: 0.7 }] as const;
/** Only the next tier is pending. Earlier tiers are already in the tank. */
export function pendingDriftNitro(drift: { time: number; nitro: number } | null): number {
  if (!drift) return 0;
  const next = DRIFT_REWARDS[DRIFT_REWARDS.length - 1 - driftTier(drift.time)];
  return next ? next.nitro - drift.nitro : 0;
}

/** NITRO a drift is still owed for the tiers it has reached; marks it credited. */
export function driftCredit(drift: { time: number; nitro: number }): number {
  const total = DRIFT_REWARDS.find(reward => drift.time >= reward.time)?.nitro ?? 0;
  const owed = total - drift.nitro;
  drift.nitro = total;
  return owed;
}
/** Reward tiers (0-3) a drift held `time` seconds has reached; read per frame, so it allocates nothing. */
export const DRIFT_FIRST_TIER = DRIFT_REWARDS[DRIFT_REWARDS.length - 1].time; // s until a drift pays anything
export const driftTier =(time: number): number => DRIFT_REWARDS.reduce((tier, reward) => tier + Number(time >= reward.time), 0);

// SLIPSTREAM: right behind a rival or traffic car (same lane, in draft range) long enough pays once per engagement.
export const SLIPSTREAM_TIME = 1.5; // seconds in the draft before it pays
export const SLIPSTREAM_CAP_BONUS = 6; // m/s added to the speed cap while the draft is active
export const SLIPSTREAM_NITRO = 0.25; // charges, once per engagement (leave the draft to re-arm)
export const SLIPSTREAM_LATERAL = 1.9; // m, max sideways offset from the car ahead
export const SLIPSTREAM_MIN_GAP = 4.4; // m behind; closer is a collision
export const SLIPSTREAM_MAX_GAP = 14; // m behind
export const SLIPSTREAM_ALTITUDE = 1.8; // m, max altitude difference
interface DraftCar { distance: number; x: number; altitude?: number }
export interface Slipstream { time: number; active: boolean; paid: boolean }
export const inDraft = (trackId: string, car: DraftCar, other: DraftCar): boolean => {
  const gap = physicalGap(trackId, car.distance, other.distance);
  return gap >= SLIPSTREAM_MIN_GAP && gap <= SLIPSTREAM_MAX_GAP && Math.abs(other.x - car.x) < SLIPSTREAM_LATERAL &&
    Math.abs((other.altitude || 0) - (car.altitude || 0)) < SLIPSTREAM_ALTITUDE;
};
/** One step of the draft timer, judged on last step's positions; true on the step it pays SLIPSTREAM_NITRO. */
export function stepSlipstream(slip: Slipstream, drafted: boolean, dt: number): boolean {
  slip.time = drafted ? slip.time + dt : 0;
  slip.active = drafted && slip.time >= SLIPSTREAM_TIME;
  if (!drafted) slip.paid = false;
  else if (slip.active && !slip.paid) return (slip.paid = true);
  return false;
}
