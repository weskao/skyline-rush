import { AVAILABLE_PAINTS as PAINTS } from './appearance.ts';
import { carArtwork, equippedCar, isCarAvailable, type CarId } from './car-catalog.ts';
import { t } from './i18n.ts';
import { demoAcquisitionId } from './acquisition-demo-items.ts';
import { ACQUISITION_KIND, type AcquisitionActionFor, type AcquisitionBatch, type AcquisitionItem } from './acquisition-reveal.ts';
import { sameDemoScope, type DemoOperationScope, type ExperienceResult, type Wave3ExperiencePort } from './wave3-experience-contract.ts';

export function carAcquisitionItem(id: CarId): AcquisitionItem {
  return {
    id, kind: ACQUISITION_KIND.CAR, status: 'unlocked',
    name: { en: t('car.' + id, undefined, 'en'), 'zh-TW': t('car.' + id, undefined, 'zh-TW') },
    artwork: { src: carArtwork(id), style: 'cutout' },
  };
}

export function demoCarAcquisitionBatch(
  id: CarId, scope: DemoOperationScope, receipt: Pick<ExperienceResult, 'status' | 'operationId' | 'snapshot'>,
  port: Pick<Wave3ExperiencePort, 'getOperationScope'>,
): AcquisitionBatch | undefined {
  const isCurrent = () => sameDemoScope(scope, port.getOperationScope());
  if (!isCarAvailable(id) || receipt.status !== 'completed' || !receipt.operationId || !receipt.snapshot.demoInventory.includes(id) || !isCurrent()) return;
  return { id: demoAcquisitionId('store', scope, receipt.operationId),
    items: [{ ...carAcquisitionItem(id), scope: 'demo', isCurrent }] };
}

/** The shared reveal's Garage actions: a new car can be driven and a new paint applied, through the Garage's equip paths. */
export function acquisitionGarageActions(garage: {
  equipCar(id: CarId): boolean; equipPaint(id: string): boolean; equippedPaint(): string;
}): AcquisitionActionFor {
  return item => {
    const { id } = item;
    if (item.kind === 'car' && isCarAvailable(id)) {
      return { kind: 'drive', apply: () => (item.isCurrent?.() ?? true) && garage.equipCar(id),
        isApplied: () => equippedCar() === id && (item.isCurrent?.() ?? true) };
    }
    if (item.kind === 'paint' && Object.hasOwn(PAINTS, id)) {
      return { kind: 'paint', apply: () => garage.equipPaint(id), isApplied: () => garage.equippedPaint() === id };
    }
    return undefined;
  };
}
