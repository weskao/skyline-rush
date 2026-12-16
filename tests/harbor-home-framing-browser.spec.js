import { test } from './helpers/gameplay-browser.js';
import { expect, waitForWorldFrame } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

test.describe('Harbor Home framing with Reduced Motion', () => {
  test.use({ viewport: { width: 390, height: 840 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', locale: 'zh-TW' });
  for (const fromPreview of [false, true]) {
    test(`keeps the crown and parked car visible with Rules expanded (${fromPreview ? 'Frostbite preview' : 'Classic'})`,
      async ({ gameplayPage: page }, info) => {
        test.setTimeout(ciTimeout(120_000));
        await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
        if (fromPreview) {
          await clickLobbyOption(page, '[data-upcoming-track="frostbite-canyon"]');
          await expect.poll(() => page.evaluate(() => window.gameScene.upcoming.activeTrack)).toBe('frostbite-canyon');
        }
        await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
        await page.locator('#circuit-rules > summary').click();
        await expect(page.locator('#circuit-rules')).toHaveJSProperty('open', true);
        await expect(page.locator('#circuit-laps')).toHaveValue('3');
        await waitForWorldFrame(page);
        let frame;
        try {
          await expect.poll(async () => {
            frame = await page.evaluate(async () => {
              const { scene, camera, player } = window.gameScene;
              const crown = scene.getObjectByName('Harbor beacon')?.children[1];
              if (!crown) return null;
              const p = crown.getWorldPosition(camera.position.clone()).project(camera);
              const { createCarBounds } = await import('/src/car-bounds.ts');
              const { projectedCarBounds } = createCarBounds(camera.clone(), camera, player, () => player.getObjectByName('Airflow showcase'));
              const aim = camera.getWorldDirection(camera.position.clone()).add(camera.position);
              const b = projectedCarBounds(camera.position, aim, true, undefined, camera.fov, true);
              const car = { left: (1 + b.minX) * innerWidth / 2, right: (1 + b.maxX) * innerWidth / 2,
                top: (1 - b.maxY) * innerHeight / 2, bottom: (1 - b.minY) * innerHeight / 2 };
              const rulesTop = document.querySelector('.lobby-setup').getBoundingClientRect().top;
              return { crown: p.toArray(), car, rulesTop, beacon: p.z > -1 && p.z < 1 && Math.abs(p.x) < .98 && Math.abs(p.y) < .98,
                carClear: car.left >= 0 && car.right <= innerWidth && car.top >= 0 && car.bottom <= rulesTop - 6 + .125 };
            });
            return frame;
          }, { timeout: ciTimeout(15_000) }).toMatchObject({ beacon: true, carClear: true });
        } finally {
          if (frame) {
            await info.attach('frame.json', { body: JSON.stringify(frame), contentType: 'application/json' });
            if (process.env.MOTORSPORT_VISUAL) console.log('HARBOR_REGRESSION ' + JSON.stringify({ fromPreview, ...frame }));
          }
          if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('harbor-rules.png'), scale: 'css' });
        }
      });
  }
});
