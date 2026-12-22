import { expect } from '@playwright/test';
import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { seedAllCars } from './helpers/gt-progress.js';
import { CARS } from '../src/car-catalog.ts';
import { GARAGE_DOOR_MODELS } from '../src/roadster-doors.ts';

test('every owned car opens on the first Garage door press after a switch', async ({page,gameplayURL}) => {
  test.setTimeout(ciTimeout(95_000));
  await captureHooks(page);
  await widenModelDeadline(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await seedAllCars(page);
  await page.goto(gameplayURL);
  await page.locator('#garage-button').click();
  const select = id => page.locator(`#garage-screen [data-car="${id}"]`).click();
  const doors = page.locator('#garage-doors');
  const inspect = name => page.evaluate(name => {
    const hinge = window.gameScene.composer.passes[0].scene.getObjectByName(name);
    return !!hinge && hinge.quaternion.angleTo(hinge.quaternion.clone().identity()) > .25;
  },name);
  async function openDoorOnce(name) {
    await expect(doors).toHaveAttribute('aria-checked','false');
    await doors.click();
    await expect(doors).toHaveAttribute('aria-checked','true',{timeout:ciTimeout(2000)});
    await expect.poll(()=>inspect(name),{timeout:ciTimeout(15_000)}).toBe(true);
  }
  // The page opens on the Roadster, so it goes last: every selection is a real switch.
  for (const [id, { model }] of Object.entries(CARS).reverse()) await test.step(id, async () => {
    await select(id);
    await openDoorOnce(GARAGE_DOOR_MODELS.get(model).fit.hinges.find(name => name.includes('right')));
  });
});
