import { AVAILABLE_PAINTS as PAINTS } from './appearance.ts';
import { isCarAvailable, type CarId } from './car-catalog.ts';
import type { AcquisitionItem } from './acquisition-reveal.ts';

/** What the reveal stage draws. Stage-only: the stage paints its own model copy, so nothing is equipped or saved,
 *  and the player's loadout needs no restore on skip, finish, error or context loss. */
export type RevealLoadout = Readonly<{ car: CarId; paint?: string }>;

/** A new car on its factory paint; a new paint on the car the player drives. */
export function revealLoadout(item: Pick<AcquisitionItem, 'id' | 'kind'>, equipped: () => CarId): RevealLoadout | undefined {
  if (item.kind === 'car') return isCarAvailable(item.id) ? { car: item.id } : undefined;
  if (item.kind === 'paint' && Object.hasOwn(PAINTS, item.id)) return { car: equipped(), paint: item.id };
  return undefined;
}
