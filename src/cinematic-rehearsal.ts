import { createRace } from './game.js';
import { garagePreset } from './garage-camera.ts';
import { isOpeningRoad, type OpeningLocation } from './cinematic-locations.ts';

const studio = { ...garagePreset('front'), showroom: true } as const;

/** Preview-only actors are isolated from Home selection and from the live race lifecycle. */
export function createCinematicRehearsal() {
  const roads = new Map<'coast' | 'tokyo', ReturnType<typeof createRace>>();
  function road(location: OpeningLocation | null) {
    if (!isOpeningRoad(location)) return null;
    let race = roads.get(location.venue);
    if (!race) {
      race = createRace(location.venue);
      roads.set(location.venue, race);
    }
    const { venue: _venue, ...pose } = location;
    const drift = location.venue === 'tokyo' && location.steering > .35
      ? { time: .4, dir: 1, grace: 0, nitro: 0 } : null;
    Object.assign(race.player, pose, { drift, nitroTime: location.boosting ? 1 : 0 });
    return race;
  }
  return { road, studio, clear: () => roads.clear() };
}
