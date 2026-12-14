import { hasDoors } from './car-catalog.ts';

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
