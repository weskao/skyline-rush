import { isCarContentAvailable } from './car-release-availability.ts';
// Player cars (Task 7). Every car drives on the same simulation, pivots and VFX ports; a car only changes what is drawn.
// The equipped car is saved on the device and rides Cloud Save as the optional `car` field (cloud-progress-merge.ts,
// firestore.rules); each car's paint is a local save, like the equipped paint.
import { loadPaint, loadStars, savePaint } from './history-achievements.ts';
import { starTotal } from './history-stats.ts';
import { readStored, writeStored, type HistoryStorage } from './history-storage.ts';
import { garagePlaytestStorage } from '#garage-playtest-storage';

export const GT_UNLOCK_STARS = 18;
/** The Riftfin T2 is a starter car beside the Roadster (owner, 2026-12-18); the Cyan Widebody GT took its 24-star slot. */
export const CYAN_UNLOCK_STARS = 24;
export const SOLAR_VORTEX_PRICE = 1_400;
/** model: MODEL_MANIFEST id drawn over the procedural fallback.
 *  defaultPaint: a shared paint shown until the player picks one for this car.
 *  No size field: car-display-size.ts measures each GLB and shows it at the Roadster's size. */
type CarEntry = { model: string; defaultPaint: string } & ({ stars: number } | { stars: null; points: number });
export const CARS = Object.freeze({
  roadster: { model: 'roadster2', defaultPaint: 'pearl', stars: 0 },
  'crimson-gt': { model: 'crimson-gt', defaultPaint: 'crimson', stars: GT_UNLOCK_STARS },
  'riftfin-t2': { model: 'riftfin-t2', defaultPaint: 'matte-gray', stars: 0 },
  'cyan-widebody-gt': { model: 'cyan-widebody-gt', defaultPaint: 'matte-gray', stars: CYAN_UNLOCK_STARS },
  'solar-vortex-gt': { model: 'solar-vortex-gt', defaultPaint: 'eclipse-yellow', stars: null, points: SOLAR_VORTEX_PRICE },
} satisfies Record<string, CarEntry>);
export type CarId = keyof typeof CARS;
/** Release availability is separate from identity: cloud saves and model tools retain the full catalog. */
export const isCarAvailable = (id: unknown): id is CarId => isCar(id) && isCarContentAvailable(id);
export const AVAILABLE_CARS = Object.freeze(Object.fromEntries(
  Object.entries(CARS).filter(([id]) => isCarContentAvailable(id)),
)) as Readonly<Partial<typeof CARS>>;
export const CAR_KEY = 'skyline-rush-car';
export const GT_TRIAL_KEY = 'skyline-rush-gt-trial-started-at';
/** Cars with a one-time 24-hour test drive: device key and Cloud Save field. The GT keeps its original names.
 *  The Riftfin T2 is now a starter car, so its trial can never start; its entry stays so Cloud Save and
 *  firestore.rules keep carrying `riftfinTrialStartedAt` from saves made while it needed stars. */
export const CAR_TRIALS = Object.freeze({
  'crimson-gt': { key: GT_TRIAL_KEY, cloud: 'gtTrialStartedAt' },
  'riftfin-t2': { key: 'skyline-rush-riftfin-t2-trial-started-at', cloud: 'riftfinTrialStartedAt' },
} as const satisfies Partial<Record<CarId, { key: string; cloud: string }>>);
export type TrialCar = keyof typeof CAR_TRIALS;
export type TrialField = typeof CAR_TRIALS[TrialCar]['cloud'];
export const hasTrial = (id: CarId): id is TrialCar => Object.hasOwn(CAR_TRIALS, id);
const TRIAL_MS = 24 * 60 * 60 * 1000;
export type CarAccess = 'locked' | 'trial' | 'owned';

export function validTrialStart(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
export function savedTrial(id: TrialCar, storage?: HistoryStorage): number | undefined {
  const value = readStored(CAR_TRIALS[id].key, storage);
  return validTrialStart(value) ? value : undefined;
}
/** Every saved trial start on this device, keyed by its Cloud Save field. */
export function savedTrials(storage?: HistoryStorage): Partial<Record<TrialField, number>> {
  const trials: Partial<Record<TrialField, number>> = {};
  for (const id of Object.keys(CAR_TRIALS) as TrialCar[]) {
    const startedAt = savedTrial(id, storage);
    if (startedAt !== undefined) trials[CAR_TRIALS[id].cloud] = startedAt;
  }
  return trials;
}
/** Every trial field unset: spread under a save so a field it lacks removes that trial from the device. */
export const NO_TRIALS: Readonly<Record<TrialField, undefined>> = Object.freeze({ gtTrialStartedAt: undefined, riftfinTrialStartedAt: undefined });
export function trialEndsAt(startedAt: number): number {
  return startedAt + TRIAL_MS;
}
export function startTrial(id: TrialCar, stars: number, storage?: HistoryStorage, now = Date.now()): boolean {
  if (!validTrialStart(now) || stars >= CARS[id].stars || savedTrial(id, storage) !== undefined) return false;
  writeStored(CAR_TRIALS[id].key, now, storage);
  return savedTrial(id, storage) === now;
}
const CAR_PAINTS_KEY = 'skyline-rush-car-paints'; // { [car]: paint id }; the Roadster keeps the older single-paint key

export const isCar = (id: unknown): id is CarId => typeof id === 'string' && Object.hasOwn(CARS, id);
/** Every selectable car has two real doors (`GARAGE_DOOR_MODELS`); the contract test keeps a new car honest. */
export const hasDoors = (id: string): boolean => isCar(id);
export const defaultPaint = (car: CarId): string => CARS[car].defaultPaint;
export const carArtwork = (id: CarId): string => `feature-assets/garage-public/car-picker/${id}@3x.webp`;
export const earnedCars = (stars: number): CarId[] =>
  Object.keys(CARS).filter(isCarAvailable).filter(id => CARS[id].stars !== null && stars >= CARS[id].stars);

// Only the active Wave 3 checkpoint grants points cars. Locked builds never bind an inventory.
let inventory: readonly string[] = [];
export function syncCarInventory(snapshot: { demoInventory: readonly string[] }): void {
  inventory = snapshot.demoInventory;
}

/** The car this device's player picked; undefined until they pick one. */
export function savedCar(storage?: HistoryStorage): CarId | undefined {
  const id = readStored(CAR_KEY, storage);
  return isCar(id) ? id : undefined;
}
/** trialStart: this car's own trial start (savedTrial), if it has one. */
export function carAccess(id: CarId, stars: number, trialStart?: number, now = Date.now()): CarAccess {
  if (!isCarAvailable(id)) return 'locked';
  const need = CARS[id].stars;
  if (garagePlaytestStorage || (need === null ? inventory.includes(id) : stars >= need)) return 'owned';
  return hasTrial(id) && trialStart !== undefined && trialStart <= now && now < trialEndsAt(trialStart) ? 'trial' : 'locked';
}
function canUseCar(id: CarId, stars: number, storage?: HistoryStorage): boolean {
  return carAccess(id, stars, hasTrial(id) ? savedTrial(id, storage) : undefined) !== 'locked';
}

/** A legacy selection by itself conveys no eligibility. Keep it for a future qualified restore. */
export function loadCar(storage?: HistoryStorage, stars = starTotal(loadStars(storage))): CarId {
  const testPick = garagePlaytestStorage && savedCar(garagePlaytestStorage);
  const id = testPick ?? savedCar(storage) ?? 'roadster';
  return canUseCar(id, stars, storage) ? id : 'roadster';
}

export function loadCarPaint(car: CarId, owned: readonly string[], storage?: HistoryStorage): string {
  owned = owned.filter(isCarContentAvailable);
  storage = garagePlaytestStorage ?? storage;
  if (car === 'roadster') return loadPaint(owned, storage);
  const saved = readStored(CAR_PAINTS_KEY, storage);
  const id = saved !== null && typeof saved === 'object' && Object.hasOwn(saved, car) ? (saved as Record<string, unknown>)[car] : null;
  // Older GT saves used a private ID for the same red finish.
  if (car === 'crimson-gt' && id === 'factory') return 'crimson';
  return typeof id === 'string' && owned.includes(id) ? id : defaultPaint(car);
}
export function saveCarPaint(car: CarId, id: string, storage?: HistoryStorage): void {
  storage = garagePlaytestStorage ?? storage;
  if (car === 'roadster') { savePaint(id, storage); return; }
  const saved = readStored(CAR_PAINTS_KEY, storage);
  writeStored(CAR_PAINTS_KEY, { ...(saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}), [car]: id }, storage);
}

let equipped: CarId | undefined;
/** Read once from storage, then held here: the world asks every frame (garage-model.ts). */
export const equippedCar = (): CarId => equipped ??= loadCar();
export const equippedCarModel = (): string => CARS[equippedCar()].model;
/** Cloud Save or a backup import wrote the car into storage (cloud-progress.ts): hold that one. */
export const reloadCar = (storage?: HistoryStorage, stars?: number): CarId => equipped = loadCar(storage, stars);

/** Re-evaluate time-limited access at a new race boundary, outside the renderer's frame loop. */
export function validateEquippedCar(stars: number, storage?: HistoryStorage): CarId {
  if (!canUseCar(equippedCar(), stars, storage)) equipped = 'roadster';
  return equippedCar();
}
export function equipCar(id: CarId, storage?: HistoryStorage, stars = starTotal(loadStars(storage))): boolean {
  if (!isCar(id) || !canUseCar(id, stars, storage)) return false;
  equipped = id;
  writeStored(CAR_KEY, id, garagePlaytestStorage ?? storage);
  return true;
}

let garagePreview: CarId | null = null;
export const setGaragePreviewCar = (id: CarId | null): void => { garagePreview = isCarAvailable(id) ? id : null; };
export const garagePreviewModel = (): string | undefined => garagePreview ? CARS[garagePreview].model : undefined;
