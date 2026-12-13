import { CARS } from '../src/car-catalog.ts';
import { ciTimeout } from './helpers/ci.js';
import { seedGtCareer } from './helpers/gt-progress.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, openGarage, waitForHome, waitForWorldFrame } from './helpers/test.js';

// Observe the same layer and visibility tests as the real renderer, during its
// showroom pass. After that pass the camera mask is restored for the road.
async function observeHomeCar(page) {
  await page.evaluate(() => {
    const { camera, player, renderer, scene } = window.gameScene;
    const render = renderer.render.bind(renderer);
    const showroom = document.getElementById('world');
    const read = root => {
      let count = 0;
      root.traverseVisible(node => { if (node.isMesh && camera.layers.test(node.layers)) count++; });
      return count;
    };
    window.homeCarFrames = { current: null, mixed: [] };
    renderer.render = (view, lens) => {
      if (view === scene && lens === camera && showroom.dataset.homeShowroom && camera.layers.isEnabled(29)) {
        const models = player.children.filter(root => root.userData.garageModel && read(root))
          .map(root => root.userData.garageModel);
        const { body, wheels } = player.userData;
        const hull = read(body), wheelMeshes = wheels.reduce((sum, wheel) => sum + read(wheel), 0);
        const current = { models, hull, wheelMeshes };
        window.homeCarFrames.current = current;
        if (models.length > 1 || models.length === 1 && (hull || wheelMeshes)) {
          if (window.homeCarFrames.mixed.length < 8) window.homeCarFrames.mixed.push(current);
        }
      }
      return render(view, lens);
    };
  });
}

for (const { width, height, touch, showroom } of [
  { width: 1920, height: 900, touch: false, showroom: 'desktop' },
  { width: 390, height: 844, touch: true, showroom: 'active' },
]) {
  test.describe(`Home car replacement ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', locale: 'zh-TW', deviceScaleFactor: .25 });
    test.beforeEach(async ({ page }) => {
      page.on('pageerror', error => console.error('Home page error:', error.message));
      await seedGtCareer(page);
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-locale', 'zh-TW');
        localStorage.setItem('skyline-rush-music', 'off');
      });
    });

    test('selecting another car in Garage keeps only its authored body and wheels in the Home hero', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(100_000));
      await waitForHome(page);
      await waitForWorldFrame(page);
      const canvas = page.locator('#world');
      const garage = page.locator('#garage-screen');
      await observeHomeCar(page);
      const frames = () => page.evaluate(() => window.homeCarFrames);
      const click = locator => touch ? locator.tap() : locator.click();
      async function expectCar(id, shot) {
        await expect(canvas).toHaveAttribute('data-home-showroom', showroom, { timeout: ciTimeout(15_000) });
        await expect.poll(async () => (await frames()).current?.models, { timeout: ciTimeout(20_000) }).toEqual([CARS[id].model]);
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(shot + '.png'), scale: 'css' });
        expect((await frames()).current).toEqual({ models: [CARS[id].model], hull: 0, wheelMeshes: 0 });
      }
      async function equip(id) {
        await openGarage(page);
        const target = garage.locator(`[data-car="${id}"]`);
        await click(target);
        await expect(target).toHaveAttribute('aria-pressed', 'true');
        await click(garage.locator('#garage-close'));
        await expect(garage).toBeHidden();
      }

      await expectCar('roadster', 'home-roadster-initial');
      await equip('crimson-gt');
      await expectCar('crimson-gt', 'home-gt');
      await openGarage(page);
      for (const id of ['roadster', 'crimson-gt', 'roadster']) {
        const target = garage.locator(`[data-car="${id}"]`);
        await click(target);
        await expect(target).toHaveAttribute('aria-pressed', 'true');
      }
      await click(garage.locator('#garage-close'));
      await expectCar('roadster', 'home-roadster-restored');
      expect((await frames()).mixed).toEqual([]);
      await expect(canvas).toHaveCount(1);
      await click(page.locator('#start-button'));
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(22_000) });
      await expect(canvas).not.toHaveAttribute('data-home-showroom');
      await expect.poll(() => page.evaluate(() => window.gameScene.camera.layers.mask)).toBe(1);
    });
  });
}
