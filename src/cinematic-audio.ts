import type { EngineCar } from './audio-engine-mix.ts';
import type { FEEDBACK_SOUNDS } from './feedback-sounds.ts';
import { driftTier } from './drive-rules.ts';
import { landingImpulse, vehicleBoosting } from './race-audio-events.ts';

type Accent = Extract<keyof typeof FEEDBACK_SOUNDS, `cinematic-${string}`>;
type Cue = Accent | 'boost' | 'lift' | `pickup-${string}`;

/** Editorial accents only. Driving sounds belong to the car that was actually drawn. */
export const OPENING_CUES: Readonly<Partial<Record<string, Accent>>> = {
  '01-awakening': 'cinematic-ignite',
  '03-vehicle-reveal': 'cinematic-reveal',
  '11-logo-reveal': 'cinematic-logo',
};

export interface OpeningAudioCar extends EngineCar {
  boosting?: boolean;
  nitroTime?: number;
  landing?: { speed: number } | null;
}
export interface OpeningAudioFrame {
  shot: string;
  car: OpeningAudioCar | null;
  pickup?: { tier?: string; taken?: boolean };
}

/** Consume edges even while muted. Keep a snapshot, not an actor the next trial draw might mutate. */
export function createOpeningAudioState() {
  const car: EngineCar = { speed: 0, altitude: 0, thrusting: false, braking: false, drift: null };
  const mix = { car, active: false, boosting: false, skidTier: 0 };
  const events: (Cue | ReturnType<typeof landingImpulse>)[] = [];
  const drift = { time: 0 };
  let shot: string | null = null, thrusting = false, boost: 'nitro' | 'boost' | false = false;
  let landing: OpeningAudioCar['landing'], pickup: OpeningAudioFrame['pickup'];
  function reset() {
    shot = null; landing = pickup = undefined;
    thrusting = boost = mix.active = mix.boosting = false;
    car.speed = car.altitude = mix.skidTier = 0;
    car.thrusting = car.braking = false;
    car.drift = null;
    events.length = 0;
  }
  return {
    mix, reset,
    present(frame: OpeningAudioFrame) {
      events.length = 0;
      const actor = frame.car, nextThrust = !!actor?.thrusting;
      // A slow frame can skip the off bit between the separately drawn NITRO and BOOST.
      const nextBoost = actor && vehicleBoosting(actor) ? (actor.nitroTime ? 'nitro' : 'boost') : false;
      const accent = OPENING_CUES[frame.shot];
      if (frame.shot !== shot && accent) events.push(accent);
      if (nextBoost && nextBoost !== boost) events.push('boost');
      if (nextThrust && !thrusting) events.push('lift');
      if (actor?.landing && actor.landing !== landing) events.push(landingImpulse(actor.landing.speed));
      if (frame.pickup?.taken && frame.pickup !== pickup) events.push(`pickup-${frame.pickup.tier ?? 'cell'}`);
      if (frame.pickup?.taken) pickup = frame.pickup;
      shot = frame.shot; thrusting = nextThrust; boost = nextBoost; landing = actor?.landing;
      car.speed = actor?.speed ?? 0;
      car.altitude = actor?.altitude ?? 0;
      car.thrusting = nextThrust; car.braking = !!actor?.braking;
      if (actor?.drift) { drift.time = actor.drift.time; car.drift = drift; }
      else car.drift = null;
      mix.active = car.speed > .01 || nextThrust;
      mix.boosting = !!nextBoost;
      mix.skidTier = car.drift ? driftTier(car.drift.time) : 0;
      return events;
    },
  };
}
