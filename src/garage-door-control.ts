import { hasDoors, type CarId } from './car-catalog.ts';
import { updateGarageStudioView } from './garage-view-state.ts';

/** Door intent, not a camera state. Switching the car or leaving ground clears it. */
export function createGarageDoorControl() {
  let car: string | undefined, allowed = false, open = false;
  return {
    get open() { return open; },
    reset() { open = false; },
    sync(nextCar: string, ground: boolean) {
      if (car !== nextCar || !ground) open = false;
      car = nextCar;
      allowed = ground && hasDoors(nextCar);
    },
    toggle(): boolean {
      if (!allowed) return false;
      open = !open;
      return true;
    },
  };
}

export function syncGarageDoorView(control: ReturnType<typeof createGarageDoorControl>, car: CarId, ground: boolean, preview: HTMLElement) {
  control.sync(car, ground);
  const open = control.open;
  updateGarageStudioView({ doorsOpen: open });
  preview.dataset.doorsOpen = String(open);
  return ground ? { car, open } : null;
}
