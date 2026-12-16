import { expect } from '@playwright/test';
import { sceneHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { installDrawProbe, replaceFrameHook } from './helpers/film-probe.js';
import { OPENING } from '../src/cinematic-shots.ts';

test.use({ startupSeen: false, cinematicSeen: false, lowGraphics: false });

const last = OPENING.at(-1), homeStart = OPENING.slice(0, -1).reduce((sum, shot) => sum + shot.ms, 0);
const arrivalTime = homeStart + Math.round(last.ms * .39);
const layouts = [
  { width: 1440, height: 900, touch: false },
  { width: 390, height: 844, touch: true },
  { width: 844, height: 390, touch: true },
];
for (const { width, height, touch } of layouts) {
  test.describe(`live arrival ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    test('the submitted Home shot shows hero NITRO without the background lift exhaust', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(105_000));
      await sceneHooks(page);
      await installDrawProbe(page.context(), `
      {
        const live = submit;
        submit = () => {
          if (opening.active && opening.shot === '12-main-menu' && frame?.venue === 'home') {
            const scene = window.gameScene.composer.passes[0].scene;
            const cores = scene.getObjectByName('Lift gas cores');
            const pool = scene.children.find(o => o.isPoints && o.geometry.getAttribute('kind'));
            const a = pool?.geometry.getAttribute('alpha'), k = pool?.geometry.getAttribute('kind');
            const lift = a ? a.array.filter((alpha, i) => alpha > 0 && k.getX(i) === 1).length : null;
            const own = a ? a.array.filter((alpha, i) => alpha > 0 && k.getX(i) !== 1).length : null;
            (window.arrivalFrames ??= []).push({ lift, own, cores: cores?.children.filter(o => o.visible).length ?? null });
          }
          return live();
        };
      }`);
      await page.addInitScript(time => {
        localStorage.setItem('skyline-rush-last-track', 'coast');
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true, comfortable: false }));
        window.entryFilmSampleAt = time;
      }, arrivalTime);
      await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
        const response = await route.fetch();
        const at = 'at(now) {', watchdog = 'remaining(now) {';
        const held = replaceFrameHook(await response.text(), at, at + ' return previous + window.entryFilmSampleAt;');
        // We hold a real submitted frame for optical inspection; ordinary playback tests exercise the watchdog.
        await route.fulfill({ response, body: replaceFrameHook(held, watchdog, watchdog + ' now = started;') });
      });
      await page.goto(gameplayURL);
      await page.getByRole('button', { name: 'Enter game', exact: true }).click();
      await expect(page.locator('#cinematic-opening')).toHaveAttribute('data-shot', '12-main-menu');
      await expect(page.locator('#startup')).toBeHidden();
      await expect.poll(() => page.evaluate(() => window.arrivalFrames?.length ?? 0)).toBeGreaterThanOrEqual(6);
      const frames = await page.evaluate(() => window.arrivalFrames);
      expect(frames.every(frame => frame.cores === 0 && frame.lift === 0), JSON.stringify(frames.slice(0, 12))).toBe(true);
      expect(frames.some(frame => frame.own > 0), 'hero sparks are visible in the same submitted shot').toBe(true);
      await page.screenshot({ path: info.outputPath('home-entry-no-background-jet.png'), scale: 'css' });
      await page.keyboard.press('Escape');
      await expect(page.locator('#cinematic-opening')).toBeHidden();
      await expect(page.locator('#start-button')).toBeFocused();
    });
  });
}
