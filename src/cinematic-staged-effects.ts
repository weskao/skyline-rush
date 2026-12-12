import type { OpeningLocation } from './cinematic-locations.ts';

type Road = Extract<OpeningLocation, { distance: number }>;
type Item = { tier: string; distance: number; x: number; altitude: number; taken: boolean };
interface StageRace { pickups: unknown[]; player: { landing: unknown } }

/**
 * Puts the film's own pickup and touchdown on a rehearsal race, where effects.js draws them with the race's
 * real paths. The rehearsal race is never stepped, so nothing is scored, paid or timed.
 */
export function createStagedEffects() {
  let item: Item | null = null;
  const landings = new WeakMap<object, object>();
  return (race: StageRace, location: Road) => {
    const pickup = location.pickup;
    race.pickups.length = 0;
    if (pickup) {
      // A replay brings a fresh item: the collect VFX plays once per item and take.
      if (!item || item.taken && !pickup.taken) item = { tier: pickup.tier, distance: pickup.distance, x: pickup.x, altitude: 0, taken: false };
      item.taken = pickup.taken;
      race.pickups.push(item);
    }
    const touchdown = location.touchdown;
    let landing = touchdown && landings.get(touchdown);
    // time -Infinity: the film's own landing hit moves the camera, so the live rig's landing sink stays at rest.
    if (touchdown && !landing) landings.set(touchdown, landing = { ...touchdown, x: location.x, chain: false, time: -Infinity });
    race.player.landing = landing ?? null;
  };
}
