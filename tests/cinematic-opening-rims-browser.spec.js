import { expect } from '@playwright/test';
import { sceneHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { installDrawProbe, replaceFrameHook } from './helpers/film-probe.js';
import { OPENING } from '../src/cinematic-shots.ts';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint } from '../src/wave3-demo-storage.ts';

test.use({ startupSeen: false, cinematicSeen: false, lowGraphics: false });
const onShot = (id, progress) => {
  const index = OPENING.findIndex(shot => shot.id === id);
  return OPENING.slice(0, index).reduce((sum, shot) => sum + shot.ms, OPENING[index].ms * progress);
};
const key = 'skyline-rush-wave3-demo:v1:guest';

for (const viewport of [{ width: 1058, height: 652 }, { width: 390, height: 844 }]) {
  const touch = viewport.width < 500;
  test.describe(`opening wheels ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });
    test('the filmed paint changes display real four-wheel swaps and never equip them', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(105_000));
      await sceneHooks(page);
      await installDrawProbe(page.context(), `
      {
        const live = submit;
        submit = () => {
          if (opening.active && frame?.venue === 'garage') {
            const swaps = [], equipped = [];
            frame.actor?.traverse(part => {
              if (part.visible && part.name === 'opening_wheel_rim') swaps.push(part.geometry.uuid);
              if (part.visible && part.name === 'custom_wheel_rim') equipped.push(part.geometry.uuid);
            });
            window.rimFilmFrame = { time: window.rimFilmTime, swaps, equipped };
          }
          return live();
        };
      }`);
      const demo = createWave3LocalDemo(), original = demo.getCheckpoint();
      demo.restoreCheckpoint({ ...original, snapshot: { ...original.snapshot,
        demoInventory: ['rim-bridge-5'], equippedWheelRims: { roadster: 'rim-bridge-5' },
      } });
      const saved = encodeWave3DemoCheckpoint(demo.getCheckpoint(), Date.now());
      await page.addInitScript(({ key, saved, time }) => {
        if (!/^https?:$/.test(location.protocol)) return;
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true, comfortable: false }));
        if (!localStorage.getItem(key)) localStorage.setItem(key, saved);
        window.rimFilmTime = time;
      }, { key, saved, time: onShot('03-vehicle-reveal', .72) });
      await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
        const response = await route.fetch(), at = 'at(now) {', watchdog = 'remaining(now) {';
        const held = replaceFrameHook(await response.text(), at, at + ' return previous + window.rimFilmTime;');
        await route.fulfill({ response, body: replaceFrameHook(held, watchdog, watchdog + ' now = started;') });
      });
      const assets = [], rimRequest = /\/models\/wheel-rims\/(fork-6|arc-3)\.glb$/;
      page.on('response', response => { if (response.ok() && rimRequest.test(response.url())) assets.push(response.url()); });
      await page.goto(gameplayURL);
      const enter = page.getByRole('button', { name: 'Enter game', exact: true });
      await (touch ? enter.tap() : enter.click());
      const overlay = page.locator('#cinematic-opening'), canvas = page.locator('#world');
      const frame = () => page.evaluate(() => window.rimFilmFrame);
      await expect(overlay).toHaveAttribute('data-shot', '03-vehicle-reveal');
      await expect(page.locator('#startup')).toBeHidden();
      await expect(canvas).toHaveAttribute('data-wheel-rim-studio', 'rim-bridge-5');
      await expect.poll(() => assets.length).toBe(2);
      await expect.poll(async () => (await frame())?.equipped.length).toBe(4);
      const originalGeometry = (await frame()).equipped;
      const sample = async (progress, count) => {
        const time = onShot('04-orbital-camera', progress);
        await page.evaluate(time => { window.rimFilmTime = time; }, time);
        await expect.poll(async () => { const entry = await frame(); return entry?.time === time ? entry.swaps.length : -1; }).toBe(count);
        return frame();
      };
      const first = await sample(.34, 4);
      expect(first.equipped).toEqual([]);
      expect(new Set(first.swaps).size).toBe(1);
      await page.screenshot({ path: info.outputPath('opening-champagne-rims.png'), scale: 'css' });
      const second = await sample(.60, 4);
      expect(second.equipped).toEqual([]);
      expect(new Set(second.swaps).size).toBe(1);
      expect(second.swaps[0]).not.toBe(first.swaps[0]);
      await page.screenshot({ path: info.outputPath('opening-blue-titanium-rims.png'), scale: 'css' });
      expect((await sample(.94, 0)).equipped).toEqual(originalGeometry);
      await sample(.34, 4);
      await (touch ? overlay.getByRole('button', { name: 'Skip opening' }).tap() : page.keyboard.press('Escape'));
      await expect(overlay).toBeHidden();
      expect(await page.evaluate(() => window.gameScene.composer.passes[0].scene.getObjectByName('opening_wheel_rim') === undefined)).toBe(true);
      expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(saved);
    });
  });
}
