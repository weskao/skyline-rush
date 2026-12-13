import { PAINTS } from './appearance.ts';
import { equippedCar, isCar, type CarId } from './car-catalog.ts';
import type { AcquisitionActionFor } from './acquisition-reveal.ts';

/** The shared reveal's Garage actions: a new car can be driven and a new paint applied, through the Garage's equip paths. */
export function acquisitionGarageActions(garage: {
  equipCar(id: CarId): boolean; equipPaint(id: string): boolean; equippedPaint(): string;
}): AcquisitionActionFor {
  return item => {
    const { id } = item;
    if (item.kind === 'car' && isCar(id)) {
      return { kind: 'drive', apply: () => garage.equipCar(id), isApplied: () => equippedCar() === id };
    }
    if (item.kind === 'paint' && Object.hasOwn(PAINTS, id)) {
      return { kind: 'paint', apply: () => garage.equipPaint(id), isApplied: () => garage.equippedPaint() === id };
    }
    return undefined;
  };
}
