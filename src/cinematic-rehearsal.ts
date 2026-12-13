import { createRace } from './game.js';
import { garagePreset } from './garage-camera.ts';
import { isOpeningRoad, type OpeningLocation } from './cinematic-locations.ts';
import { createStagedEffects } from './cinematic-staged-effects.ts';

const studio = { ...garagePreset('front'), showroom: true } as const;
// A staged rival drives straight on the road: nothing it carries from the grid lifts, slides or lights it.
const STAGED = { altitude: 0, verticalSpeed: 0, steering: 0, drift: null, boosting: false, thrusting: false, nitroTime: 0 } as const;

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
    // The track's own seed: with the film's scene clock, what the trains show is a pure function of film time.
    race.layoutSeed = race.seed;
    location.rivals?.forEach((car, i) => { if (car && race.rivals[i]) Object.assign(race.rivals[i], car, STAGED); });
    return race;
  }
  const drawn: (ReturnType<typeof createRace>['rivals'][number] | null)[] = [];
  /** The real grid rivals standing in for the film's staged cars by index (null keeps that Home slot), or null while none is staged. One reused array. */
  function stagedRivals(location: OpeningLocation | null) {
    if (!isOpeningRoad(location) || !location.rivals) return null;
    const staged = location.rivals, race = roads.get(location.venue);
    if (!race) return null;
    drawn.length = staged.length;
    for (let i = 0; i < drawn.length; i++) drawn[i] = staged[i] ? race.rivals[i] ?? null : null;
    return drawn;
  }
  return { road, studio, stagedRivals, clear: () => roads.clear() };
}
