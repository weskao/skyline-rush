import { seedGtCareer } from './helpers/gt-progress.js';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { expect, gotoHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { installPlumeProbes } from './helpers/plume-probe.js';

// Trap (2026-11-14, .claude/rules/sprint-plume.md): the fat jet carried the thin cone's HDR gain over its whole width;
// two faces per jet and the overlapping neighbours summed past the bloom threshold. Paused, the frame read well; racing,
// the NITRO bloom boost spread it into a white wash over the car's rear on a landscape phone and merged the four jets. The same live frame is drawn without and with the exhaust;
// the car's rear face above the nozzles must stay close to its bare colour on every selectable car.
// `veil` (0-255 RGB distance): 268 Roadster / 296 GT with the white-out, 50-58 with the jets' mouths in front of the
// lower bumper, 9-17 for the old thin cone. 80 leaves room for a software renderer.
const VEIL = 80;
// One pixel per CSS pixel keeps the landscape layout and High bloom on software WebGL.
test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: process.env.CI ? 1 : 2, isMobile: true, hasTouch: true });

for (const car of ['roadster', 'crimson-gt']) test(`NITRO on High leaves the ${car}'s rear readable on a landscape phone`, async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await captureHooks(page);
  if (car === 'crimson-gt') await seedGtCareer(page);
  await page.addInitScript(car => {
    localStorage.setItem('skyline-rush-car', JSON.stringify(car));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
  }, car);
  await gotoHome(page, gameplayURL);
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', 'high');
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  if (car === 'crimson-gt') await expect(page.locator('#world')).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20000) });
  await page.locator('#start-button').click();
  // On High, scenery, model and shader warmup can occupy most of the software renderer's startup budget.
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
  await installPlumeProbes(page);
  await page.keyboard.down('w');
  const contrast = await page.evaluate(async () => {
    const race = window.gameplay.race, player = race.player, until = race.elapsed + 1.5;
    while (race.elapsed < until) { Object.assign(player, { x: 0, speed: 118, nitroTime: 30 }); player.effects.ghost = 5; await new Promise(requestAnimationFrame); }
    return window.plumeContrast();
  });
  await page.keyboard.up('w');
  test.info().annotations.push({ type: 'plume', description: JSON.stringify(contrast) });
  expect(contrast.vsRoad, 'the plume still stands off the road').toBeGreaterThanOrEqual(40);
  expect(contrast.veil, `the exhaust moves the rear face from ${contrast.rearBare} to ${contrast.rear}`).toBeLessThanOrEqual(VEIL);
  expect(errors).toEqual([]);
});
