import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const phones = [
  { name: 'portrait slide AUTO', width: 390, height: 844, steer: 'slide', hand: 'left', auto: true, locale: 'en', mapSize: 'large' },
  { name: 'portrait buttons manual', width: 430, height: 932, steer: 'buttons', hand: 'right', auto: false, locale: 'zh-TW' },
  { name: 'notched portrait AUTO large map', width: 390, height: 844, steer: 'slide', hand: 'left', auto: true, locale: 'zh-TW', mapSize: 'large', notch: true },
  { name: 'narrow notched portrait manual large map', width: 360, height: 800, steer: 'slide', hand: 'left', auto: false, locale: 'zh-TW', mapSize: 'large', notch: true },
  { name: 'landscape slide AUTO', width: 844, height: 390, steer: 'slide', hand: 'left', auto: true, locale: 'zh-TW' },
  { name: 'landscape buttons manual', width: 812, height: 393, steer: 'buttons', hand: 'left', auto: false, locale: 'en' },
];

for (const phone of phones) {
  const { name, width, height, steer, hand, auto, locale, mapSize, notch } = phone;
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: notch ? 'no-preference' : 'reduce', gameplaySearch: '?seed=12345' });
    test.beforeEach(async ({ page, context }) => {
      if (notch) {
        const session = await context.newCDPSession(page);
        await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
      }
      // Warm the real world, but keep the first numeral stable across slow WebGL frames.
      await page.route(url => url.pathname === '/src/frame-pacing.ts', async route => {
        const response = await route.fetch();
        const source = await response.text();
        const clock = 'race.countdown = Math.max(0, race.countdown - elapsed);';
        if (source.split(clock).length !== 2) throw new Error('Expected one countdown clock');
        await route.fulfill({ response, body: source.replace(clock, 'if (!globalThis.__holdPhoneHudCountdown) ' + clock) });
      });
      await page.addInitScript(({ steer, hand, auto, locale, mapSize }) => {
        window.__holdPhoneHudCountdown = true;
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-sound', 'off');
        localStorage.setItem('skyline-rush-auto', auto ? 'on' : 'off');
        if (mapSize) localStorage.setItem('skyline-rush-minimap-size', mapSize);
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: steer, size: 'M', hand }));
      }, { steer, hand, auto, locale, mapSize });
    });

    test('keeps the live gauge and charge in separate peripheral lanes from countdown through flight', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(85_000));
      await waitForHome(page);
      await waitForWorldFrame(page);
      await expect(page.locator('#assist-button')).toHaveAttribute('aria-pressed', String(auto));
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
      await expect(page.locator('#countdown')).toBeVisible();
      await expect(page.locator('#countdown-number')).toHaveText('3');
      if (mapSize) await expect(page.locator('body')).toHaveAttribute('data-minimap-size', mapSize);
      await expect(page.locator('#countdown')).not.toHaveAttribute('data-step', 'loading');
      await expect(page.locator('#touch-controls')).toHaveAttribute('data-steer-mode', steer);

      const snap = () => page.evaluate(() => {
        const box = el => el.getBoundingClientRect().toJSON();
        const read = selector => box(document.querySelector(selector));
        const shown = el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible';
        const energy = getComputedStyle(document.querySelector('.flight-telemetry'));
        const separator = getComputedStyle(document.querySelector('.altitude-stat'));
        return {
          rank: read('.race-place'), time: read('#race-clock'), map: read('#race-route-map'),
          speed: read('#live-speedometer'), energy: read('.flight-telemetry'),
          countdown: shown(document.querySelector('#countdown')) ? read('#countdown') : null,
          controls: [...document.querySelectorAll('#touch-controls button[data-control]')].filter(shown).map(el => ({
            ...box(el), control: el.dataset.control,
          })),
          energyBacking: energy.backgroundImage,
          energyShadow: energy.boxShadow,
          paintedEnergyEdges: ['top', 'right', 'bottom', 'left'].filter(side =>
            parseFloat(energy.getPropertyValue('border-' + side + '-width')) > 0
            && energy.getPropertyValue('border-' + side + '-color') !== 'rgba(0, 0, 0, 0)'),
          energySeparator: [separator.borderInlineEndWidth, separator.borderInlineEndColor],
          visibleEnergyReadings: ['#altitude', '#fuel-meter'].every(selector => shown(document.querySelector(selector))),
        };
      });
      const intersects = (a, b) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const check = (label, g) => {
        expect(g.speed.right, label + ': speed stays in the left gutter').toBeLessThan(width * .52);
        expect(g.energy.left, label + ': charge keeps to the right').toBeGreaterThan(width * .5);
        expect(g.energy.top - g.map.bottom, label + ': air between map and charge').toBeGreaterThanOrEqual(4);
        // The charge rail keeps its own legible glass, not an outer box around the readings.
        expect(g.energyBacking, label + ': distinct radial charge backing').toMatch(/^radial-gradient/);
        expect(g.energyShadow, label + ': no secondary outer shadow frame').toBe('none');
        expect(g.paintedEnergyEdges, label + ': no painted outer border').toEqual([]);
        expect(parseFloat(g.energySeparator[0]), label + ': inner divider thickness').toBeGreaterThan(0);
        expect(g.energySeparator[1], label + ': visible inner divider').not.toBe('rgba(0, 0, 0, 0)');
        expect(g.visibleEnergyReadings, label + ': altitude and fuel readings visible').toBe(true);
        expect(g.time.left, label + ': time stays with rank').toBeLessThan(width * .2);
        expect(g.time.top, label + ': time stays below rank').toBeGreaterThanOrEqual(g.rank.bottom - 1);
        expect(g.map.left, label + ': map remains on the toolbar side').toBeGreaterThan(width * .5);
        for (const instrument of [g.time, g.map, g.speed, g.energy]) {
          expect(instrument.left).toBeGreaterThanOrEqual(0);
          expect(instrument.right).toBeLessThanOrEqual(width + 1);
          expect(instrument.bottom).toBeLessThanOrEqual(height + 1);
        }
        for (const field of ['speed', 'energy']) {
          const instrument = g[field];
          for (const obstacle of ['time', 'map', 'countdown'].filter(key => g[key]))
            expect(intersects(instrument, g[obstacle]), JSON.stringify({ label, field, obstacle, instrument, bounds: g[obstacle] })).toBe(false);
          for (const control of g.controls) {
            expect(control.width, control.control).toBeGreaterThanOrEqual(43.9);
            expect(control.height, control.control).toBeGreaterThanOrEqual(43.9);
            expect(intersects(instrument, control), label + ': instrument keeps clear of ' + control.control).toBe(false);
          }
        }
      };
      const capture = async stage => {
        if (process.env.MOTORSPORT_VISUAL)
          await page.screenshot({ path: info.outputPath(stage + '.png'), scale: 'css', animations: 'disabled' });
      };

      const grid = await snap();
      await capture('countdown');
      check('countdown', grid);
      await page.evaluate(() => {
        window.__holdPhoneHudCountdown = false;
        window.gameplay.race.countdown = .01;
      });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      const race = await snap();
      await capture('racing');
      check('racing', race);
      expect(race.speed.left).toBeCloseTo(grid.speed.left, 0);
      expect(race.speed.width).toBeCloseTo(grid.speed.width, 0);
      expect(race.energy.left).toBeCloseTo(grid.energy.left, 0);

      await page.evaluate(() => { window.gameplay.race.player.speed = 63; });
      await page.keyboard.down('Space');
      try {
        await expect.poll(() => page.evaluate(() => window.gameplay.race.player.altitude)).toBeGreaterThan(3);
        check('flight', await snap());
        await expect(page.locator('#fuel-meter')).toHaveAttribute('aria-valuenow', /^\d+$/);
        await expect(page.locator('#race-route-map svg')).toBeVisible();
        await capture('flight');
      } finally {
        if (!page.isClosed()) await page.keyboard.up('Space');
      }
    });
  });
}
