import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { test, watchRequests } from './helpers/gameplay-browser.js';
import { frames, hold, raceTokyo } from './helpers/tokyo-race.js';
import { tokyoHomesPlan } from '../src/tokyo-homes.ts';
import { TOKYO_HOMES_WINDOW } from '../src/tokyo-homes-layer.ts';
import { TOKYO_JP_PARCELS } from '../src/tokyo-jp-parcels.ts';

const shots = process.env.TOKYO_HOUSE_SHOTS;
const lots = tokyoHomesPlan().items.filter(item => item.piece === 'home_japanese');
const site = TOKYO_JP_PARCELS.find(([, , kind]) => kind === 'open')[0];
const views = [
  ['desktop', 'high', 1440, 900, 1949],
  ['portrait', 'medium', 390, 844, 1939],
  ['landscape', 'ultra', 844, 390, 1949],
  ['low-fallback', 'low', 844, 390, 1949],
];

for (const [label, quality, width, height, approach] of views) {
  test.describe(label, () => {
    test.use({ viewport: { width, height }, hasTouch: label !== 'desktop' });
    test('Tokyo Japanese houses are submitted by the driving camera at the selected tier', async ({ gameplayPage: page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(120_000));
      const requests = quality === 'low' ? await watchRequests(page, /\/tokyo-homes\.glb$/) : [];
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      if (quality === 'low') await page.goto(gameplayURL);
      await raceTokyo(page, quality);
      const name = quality === 'low' ? 'Tokyo homes fallback bodies'
        : quality === 'medium' ? 'home_japanese_medium' : 'home_japanese';
      if (quality !== 'low') await expect(page.locator('#world')).toHaveAttribute('data-tokyo-homes', 'attached');
      for (const distance of shots && quality !== 'low' ? new Set([approach, 1929, 1939]) : [approach]) {
        const origin = Math.floor(distance / TOKYO_HOMES_WINDOW.cell) * TOKYO_HOMES_WINDOW.cell;
        const inWindow = lots.filter(lot => lot.at >= origin - TOKYO_HOMES_WINDOW.back
          && lot.at <= origin + (TOKYO_HOMES_WINDOW.ahead[quality] ?? TOKYO_HOMES_WINDOW.ahead.high));
        const index = inWindow.findIndex(lot => lot.at === site);
        await hold(page, { distance, x: -8, speed: 0, altitude: 0 });
        await expect(page.locator('#countdown')).toBeHidden();
        await frames(page, 12);
        const stats = await page.evaluate(async ({ name, index }) => {
          const { scene, camera, renderer } = window.gameScene;
          const root = scene.getObjectByName('Tokyo residential lanes');
          const mesh = root.getObjectByName(name);
          let submitted = 0;
          if (!mesh) return { submitted };
          mesh.onBeforeRender = (_renderer, _scene, view) => { if (view === camera) submitted++; };
          for (let tick = 0; tick < 4; tick++) await new Promise(requestAnimationFrame);
          mesh.onBeforeRender = () => {};
          let center;
          if (name.startsWith('home_japanese') && index >= 0 && index < mesh.count) {
            const matrix = mesh.matrixWorld.clone();
            mesh.getMatrixAt(index, matrix);
            mesh.geometry.computeBoundingBox();
            const point = mesh.geometry.boundingBox.min.clone();
            mesh.geometry.boundingBox.getCenter(point).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld).project(camera);
            center = [point.x, point.y, point.z];
          }
          return { submitted, center, instances: mesh.count, webgl: renderer.getContext() instanceof WebGL2RenderingContext };
        }, { name, index });
        expect(stats.webgl).toBe(true);
        expect(stats.submitted).toBeGreaterThan(0);
        if (quality === 'low') {
          expect(requests).toHaveLength(0);
          expect(await page.evaluate(() => !window.gameScene.scene.getObjectByName('home_japanese')?.visible)).toBe(true);
          break;
        }
        expect(stats.instances).toBe(inWindow.length);
        expect(stats.center?.every(coordinate => Math.abs(coordinate) < 1)).toBe(true);
        if (shots) {
          const path = `${shots}/${label}-${distance}.jpg`;
          await page.screenshot({ path, quality: 92 });
          console.log(label, distance, stats.center);
          await info.attach(`${label}-${distance}`, { path, contentType: 'image/jpeg' });
        }
      }
      expect(errors).toEqual([]);
    });
  });
}
