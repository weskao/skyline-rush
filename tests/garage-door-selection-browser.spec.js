import { expect } from '@playwright/test';
import { test, captureHooks, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';

test('every owned car opens on the first Garage door press after a switch', async ({page,gameplayURL}) => {
  test.setTimeout(ciTimeout(95_000));
  await captureHooks(page);
  await widenModelDeadline(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(stars => localStorage.setItem('skyline-rush-stars',JSON.stringify(stars)),
    Object.fromEntries(Object.keys(RACE_TRACKS).map(id=>[id,3])));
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
  await select('crimson-gt');
  await openDoorOnce('Vantaire GT right door hinge');
  await select('cyan-widebody-gt');
  await openDoorOnce('Cyan GT right door hinge');
  await select('riftfin-t2');
  await openDoorOnce('Riftfin T2 right door hinge');
  await select('roadster');
  await openDoorOnce('Roadster right dihedral door');
});
