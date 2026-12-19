import { CARS, carAccess, equippedCar, equipCar, hasTrial, isCar, isCarAvailable, savedCar, savedTrial, setGaragePreviewCar, startTrial, trialEndsAt,
  type CarAccess, type CarId, type TrialCar } from './car-catalog.ts';
import { garageCars } from './garage-view-state.ts';
import type { Wave3ExperiencePort } from './wave3-experience-contract.ts';

/** New purchases only grant access. A profile restore can also restore its saved selection. */
export function watchCarInventory(
  port: Wave3ExperiencePort & { ready(): Promise<void> | null }, refresh: () => void, adoptCar: () => void,
) {
  let previous = port.getSnapshot();
  return port.subscribe(snapshot => {
    const before = previous;
    previous = snapshot;
    const gained = snapshot.demoInventory.filter(id => isCar(id) && !before.demoInventory.includes(id));
    const lost = before.demoInventory.filter(id => isCar(id) && !snapshot.demoInventory.includes(id));
    if (!gained.length && !lost.length) return;
    const restoring = before.accountId !== snapshot.accountId || (gained.length > 0 && port.ready() !== null);
    const saved = restoring ? savedCar() : undefined;
    if (lost.includes(equippedCar()) || (saved && gained.includes(saved))) adoptCar();
    else refresh();
  });
}

interface CarActions {
  getStars(): number;
  syncProgress(): Promise<unknown>;
  preview(id: CarId): void;
  selected(changed: boolean, wasPreview: boolean, playSound: boolean): void;
  onTrialExpired(): void;
}

export function setupGarageCarActions(panel: HTMLDialogElement, actions: CarActions) {
  let expiry: ReturnType<typeof setTimeout> | undefined;

  function refresh(): void {
    clearTimeout(expiry);
    const stars = actions.getStars(), now = Date.now();
    const access = {} as Record<CarId, CarAccess>, trials: Partial<Record<TrialCar, number>> = {};
    let ends = Infinity; // the soonest live trial's end: one timer for the open Garage
    for (const id of Object.keys(CARS) as CarId[]) {
      const startedAt = hasTrial(id) ? (trials[id] = savedTrial(id)) : undefined;
      access[id] = carAccess(id, stars, startedAt, now);
      if (access[id] === 'trial' && startedAt !== undefined) ends = Math.min(ends, trialEndsAt(startedAt));
    }
    Object.assign(garageCars, { stars, trials, access });
    if (panel.open && ends < Infinity)
      expiry = setTimeout(actions.onTrialExpired, ends - now);
  }

  function clearPreview(): boolean {
    const wasPreview = garageCars.previewCar !== null;
    garageCars.previewCar = null;
    setGaragePreviewCar(null);
    return wasPreview;
  }

  function equip(id: CarId, playSound = true): boolean {
    const changing = id !== equippedCar();
    if (changing && !equipCar(id, undefined, actions.getStars())) return false;
    garageCars.trialError = false;
    const wasPreview = clearPreview();
    if (changing || wasPreview) actions.selected(changing, wasPreview, playSound);
    return true;
  }

  function select(id: CarId): void {
    if (!isCarAvailable(id) || equip(id)) return;
    garageCars.trialError = false;
    garageCars.previewCar = id;
    setGaragePreviewCar(id);
    actions.preview(id);
    refresh();
  }

  panel.addEventListener('close', () => { if (!panel.open) clearTimeout(expiry); });
  panel.addEventListener('click', event => {
    const target = event.target as Element;
    const trialCar = target.closest<HTMLElement>('[data-car-trial]')?.dataset.carTrial;
    if (isCar(trialCar) && hasTrial(trialCar)) {
      if (!startTrial(trialCar, actions.getStars())) { refresh(); garageCars.trialError = garageCars.trials[trialCar] === undefined; return; }
      select(trialCar);
      panel.querySelector<HTMLButtonElement>(`[data-car="${trialCar}"]`)?.focus({ preventScroll: true });
      void actions.syncProgress();
      return;
    }
    const id = target.closest<HTMLElement>('[data-car]')?.dataset.car;
    if (isCar(id)) select(id);
  });
  return { refresh, clearPreview, equip };
}
