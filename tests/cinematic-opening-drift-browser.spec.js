import { expect } from '@playwright/test';
import { sceneHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { installDrawProbe, replaceFrameHook } from './helpers/film-probe.js';
import { OPENING } from '../src/cinematic-shots.ts';
import { driftTrailIndex } from '../src/garage-drift-styles.ts';

test.use({ startupSeen: false, cinematicSeen: false, lowGraphics: false });
const at = (id, progress) => {
  const i = OPENING.findIndex(shot => shot.id === id);
  return OPENING.slice(0, i).reduce((ms, shot) => ms + shot.ms, OPENING[i].ms * progress);
};
const flame = driftTrailIndex('drift-trail-flame');

for (const viewport of [{ width: 1058, height: 652 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  const touch = viewport.width !== 1058;
  test.describe(`opening drift ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });
    test('the filmed Tokyo slide draws the shared Embercut ribbon and embers then clears them on Skip', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(105_000));
      await sceneHooks(page);
      await installDrawProbe(page.context(), `
        {
          const live = submit;
          submit = () => {
            const scene = window.gameScene?.composer.passes[0].scene;
            const ribbon = scene?.getObjectByName('Drift trail'), sparks = scene?.getObjectByName('Drift trail accents');
            window.driftFilmFrame = {
              time: window.driftFilmTime, shot: opening.shot,
              style: ribbon?.material.uniforms.style.value ?? -1,
              ribbon: ribbon?.visible ? ribbon.geometry.drawRange.count : 0,
              sparks: sparks?.visible ? sparks.geometry.instanceCount : 0,
            };
            return live();
          };
        }`);
      await page.addInitScript(time => {
        window.driftFilmTime = time;
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
      }, at('07-drift', .35));
      await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
        const response = await route.fetch(), time = 'at(now) {', watchdog = 'remaining(now) {';
        const held = replaceFrameHook(await response.text(), time, time + ' return previous + window.driftFilmTime;');
        await route.fulfill({ response, body: replaceFrameHook(held, watchdog, watchdog + ' now = started;') });
      });
      await page.goto(gameplayURL);
      const enter = page.getByRole('button', { name: 'Enter game', exact: true });
      await (touch ? enter.tap() : enter.click());
      const overlay = page.locator('#cinematic-opening');
      await expect(overlay).toHaveAttribute('data-shot', '07-drift');
      await expect(page.locator('#startup')).toBeHidden();
      for (let i = 1; i <= 12; i++) {
        const time = at('07-drift', .35) + 17 * i;
        await page.evaluate(ms => { window.driftFilmTime = ms; }, time);
        await expect.poll(() => page.evaluate(() => window.driftFilmFrame?.time)).toBe(time);
      }
      await expect.poll(() => page.evaluate(() => window.driftFilmFrame?.style)).toBe(flame);
      await expect.poll(() => page.evaluate(() => Math.min(window.driftFilmFrame?.ribbon, window.driftFilmFrame?.sparks))).toBeGreaterThan(0);
      await page.screenshot({ path: info.outputPath('opening-embercut.png'), scale: 'css' });
      await (touch ? overlay.getByRole('button', { name: 'Skip opening' }).tap() : page.keyboard.press('Escape'));
      await expect(overlay).toBeHidden();
      await expect.poll(() => page.evaluate(() => {
        const scene = window.gameScene.composer.passes[0].scene;
        return ['Drift trail', 'Drift trail accents'].every(name => !scene.getObjectByName(name)?.visible);
      })).toBe(true);
    });
  });
}
