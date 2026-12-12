import { createRace } from './game.js';
import { garagePreset } from './garage-camera.ts';
import { isOpeningRoad, type OpeningLocation } from './cinematic-locations.ts';
import { createStagedEffects } from './cinematic-staged-effects.ts';

const studio = { ...garagePreset('front'), showroom: true } as const;

/** Preview-only actors are isolated from Home selection and from the live race lifecycle. */
export function createCinematicRehearsal() {
  const roads = new Map<'coast' | 'tokyo', ReturnType<typeof createRace>>(), stage = createStagedEffects();
  function road(location: OpeningLocation | null) {
    if (!isOpeningRoad(location)) return null;
    let race = roads.get(location.venue);
    if (!race) {
      race = createRace(location.venue);
      roads.set(location.venue, race);
    }
    const { distance, x, speed, altitude, verticalSpeed, steering, boosting, thrusting } = location;
    const drift = location.venue === 'tokyo' && steering > .35
      ? { time: .4, dir: 1, grace: 0, nitro: 0 } : null;
    Object.assign(race.player, { distance, x, speed, altitude, verticalSpeed, steering, boosting, thrusting, drift, nitroTime: location.nitro ? 1 : 0 });
    stage(race, location);
    return race;
  }
  return { road, studio, clear: () => roads.clear() };
}
