import { CARS } from '../../src/car-catalog.ts';
import { RACE_TRACKS } from '../../src/race-tracks.ts';
import { createWave3LocalDemo } from '../../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../../src/wave3-demo-storage.ts';

export const GT_EARNED_STARS = { coast: 3, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3 };

export async function seedGtCareer(page) {
  await page.addInitScript(stars => {
    if (localStorage.getItem('skyline-rush-stars') === null)
      localStorage.setItem('skyline-rush-stars', JSON.stringify(stars));
  }, GT_EARNED_STARS);
}

/** Equipment matrices need both Career progress and the points cars in the active inventory. */
export async function seedAllCars(page, diamonds = 0) {
  const stars = Object.fromEntries(Object.keys(RACE_TRACKS).map(id => [id, 3]));
  const checkpoint = createWave3LocalDemo().getCheckpoint();
  const demoInventory = Object.keys(CARS).filter(id => CARS[id].stars === null);
  const snapshot = { ...checkpoint.snapshot, demoInventory, demoEconomy: { ...checkpoint.snapshot.demoEconomy, diamonds } };
  await page.addInitScript(entries => {
    for (const [key, value] of entries) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, [
    ['skyline-rush-stars', JSON.stringify(stars)],
    [WAVE3_DEMO_STORAGE_PREFIX + 'guest', encodeWave3DemoCheckpoint({ ...checkpoint, snapshot }, Date.now())],
  ]);
}
