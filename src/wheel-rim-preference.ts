import { isCar, type CarId } from './car-catalog.ts';
import { wheelRim, type WheelRimId, type WheelRimPick } from './wheel-rim-catalog.ts';

export type WheelRimPreferences = Readonly<Partial<Record<CarId, WheelRimId>>>;

/** Unknown/retired selections never invalidate the rest of a user's existing Demo wallet. */
export function normalizeRimPreferences(raw: unknown, inventory: readonly string[]): WheelRimPreferences {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([car, item]) =>
    isCar(car) && typeof item === 'string' && !!wheelRim(item) && inventory.includes(item)));
}

let preview: { car: CarId; style: WheelRimPick } | null = null;
export const previewWheelRim = (car: CarId, style: WheelRimPick): void => { preview = { car, style }; };
export const clearWheelRimPreview = (): void => { preview = null; };
export const previewedWheelRim = (car: CarId): WheelRimPick | undefined => preview?.car === car ? preview.style : undefined;
