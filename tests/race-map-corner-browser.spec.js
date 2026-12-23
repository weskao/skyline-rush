import { test, expect, settled } from './helpers/test.js';
import { test as gameplayTest } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { clickLobbyOption } from './helpers/home-lobby.js';

// The live map is the race's progress readout: its orange trail is the bar and its caption carries the distance, so no
// separate progress strip sits on the road view. The map stays in the upper-right in landscape, portrait, and desktop.
const LANDSCAPE = [
  { width: 844, height: 390 }, { width: 740, height: 360 }, { width: 640, height: 360 },
  { width: 874, height: 339 }, { width: 812, height: 325 },
]; // Chromium cannot emulate env(safe-area-inset-*): the notch insets (map and toolbar both use max(12px, inset)) need a device.
const CLEAR = ['.brand', '.toolbar', '.aero-tools', '.flight-telemetry', '.mode-indicator', '.position-stat', '.leaderboard'];

const boxes = (page, selectors) => page.evaluate(list => Object.fromEntries(list.map(selector => {
  const el = document.querySelector(selector);
  if (!el || !el.checkVisibility({ visibilityProperty: true })) return [selector, null];
  const { left, top, right, bottom } = el.getBoundingClientRect();
  return [selector, { left, top, right, bottom }];
})), selectors);
const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function startRace(page, { navigate = true } = {}) {
  if (navigate) {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
    await page.goto('/');
  }
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(15_000) });
}

async function expectCaptionInMap(page) {
  await expect(page.locator('#progress-fill')).toHaveCount(0);
  await expect(page.locator('#race-route-map .route-travelled')).toHaveCount(1);
  await expect(page.locator('#race-status')).toBeHidden(); // the phase word shows only outside racing
  await expect(page.locator('#distance')).toBeVisible();
  const { map, caption } = await page.evaluate(() => ({
    map: document.querySelector('#race-route-map').getBoundingClientRect().toJSON(),
    caption: document.querySelector('#race-route-map > .progress-bar').getBoundingClientRect().toJSON(),
  }));
  expect(caption.left).toBeGreaterThanOrEqual(map.left);
  expect(caption.right).toBeLessThanOrEqual(map.right);
  expect(caption.bottom).toBeLessThanOrEqual(map.bottom + 0.5);
  const drawing = await page.locator('#race-route-map > svg').boundingBox();
  expect(drawing.y + drawing.height).toBeLessThanOrEqual(caption.top + 0.5);
  // The text itself (not just its box) must fit: the map clips overflow, which cut "2.81" to ".81" on a 59px portrait map.
  const text = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('#distance').parentElement);
    return range.getBoundingClientRect().toJSON();
  });
  expect(text.left).toBeGreaterThanOrEqual(map.left + 1);
  expect(text.right).toBeLessThanOrEqual(map.right - 1);
}

for (const locale of ['en', 'zh-TW']) {
  for (const { width, height } of LANDSCAPE) {
    test.describe(`${locale} ${width}x${height}`, () => {
      test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, locale });

      test('the live map holds its assigned dock and the top row stays clear', async ({ page }) => {
        await startRace(page);
        await expectCaptionInMap(page);
        const box = await boxes(page, ['.race-route-map', ...CLEAR]);
        const map = box['.race-route-map'];
        expect(map, 'map visible').not.toBeNull();
        expect(map.left).toBeGreaterThan(width * .65);
        const color = width >= 800 && width <= 999 && height >= 385 && height <= 500;
        const [mapWidth, mapHeight] = color ? [width * .22, height * .20]
          : width < 700 ? [67, 88] : width >= 800 && height >= 375 ? [80, 104] : [74, 96];
        expect(map.right - map.left).toBeCloseTo(mapWidth, 1);
        expect(map.bottom - map.top).toBeCloseTo(mapHeight, 1);
        if (color) {
          expect(map.top).toBeGreaterThan(box['.toolbar'].bottom + 2);
          expect(box['.flight-telemetry'].top).toBeGreaterThan(map.bottom + 4);
          expect(map.right).toBeCloseTo(width - 12, 0);
        } else {
          expect(map.top).toBeLessThanOrEqual(20);
          expect(Math.abs(width - 12 - map.right)).toBeLessThanOrEqual(1);
        }
        const hits = [];
        for (const [i, a] of CLEAR.entries()) for (const b of ['.race-route-map', ...CLEAR.slice(i + 1)])
          if (box[a] && box[b] && overlaps(box[a], box[b])) hits.push(`${a} x ${b}`);
        expect(hits).toEqual([]);

        await page.locator('#pause-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
        await expect(page.locator('#settings-button')).toBeVisible();
        await page.locator('#pause-route-map').click();
        const preview = page.locator('#route-map-preview');
        await expect(preview).toBeVisible();
        await expect(preview.locator('.route-overview-line')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(preview).toBeHidden();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
      });
    });
  }
}

// The legacy wide reference still put non-Classic modes on the opposite
// corner. Keep the timer and map in separate rows in the right-hand rail.
for (const [width, height, mode] of [[1440, 900, 'free'], [1920, 1080, 'time']]) {
  test.describe(`wide ${mode} route dock`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });
    test('keeps the live map above the road and clear of timing and instruments', async ({ page }, info) => {
      test.setTimeout(ciTimeout(65_000));
      await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
      await page.goto('/');
      await clickLobbyOption(page, '[data-race-mode="' + mode + '"]');
      await startRace(page, { navigate: false });
      await expect(page.locator('body')).toHaveAttribute('data-race-mode', mode);
      const mapSelector = '#race-route-map';
      const elements = ['.toolbar', '#race-clock', '.speedometer', '.flight-telemetry', '.aero-tools', '.leaderboard'];
      const measured = await boxes(page, [mapSelector, ...elements]);
      const map = measured[mapSelector];
      expect(map, 'the original live map is rendered').not.toBeNull();
      expect(map.left, 'the map stays in the right-hand rail').toBeGreaterThan(width * .7);
      expect(map.top, 'the map is in the upper part of the screen').toBeLessThan(height * .33);
      expect(map.right).toBeCloseTo(width - 40, 0);
      expect(measured['#race-clock'], 'mode timer appears in its own row').not.toBeNull();
      expect(map.top).toBeGreaterThanOrEqual(measured['#race-clock'].bottom + 5);
      expect(elements.filter(selector => measured[selector] && overlaps(map, measured[selector]))).toEqual([]);
      await expectCaptionInMap(page);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`wide-${mode}-right-map.png`), scale: 'css' });
    });
  });
}

// The tall hybrid cockpit uses separate left timing and right route lanes. Competitive retains the original dock.
// The wide Classic color cockpit stacks the right-hand map and charge beneath the tools.
const CORNER = [
  { width: 1440, height: 900, touch: false }, { width: 1280, height: 720, touch: false }, { width: 1024, height: 480, touch: false },
  { width: 1024, height: 768, touch: true }, { width: 820, height: 1180, touch: true }, { width: 884, height: 1104, touch: true },
  { width: 1104, height: 884, touch: true }, { width: 390, height: 844, touch: true }, { width: 430, height: 932, touch: true },
  { width: 344, height: 882, touch: true }, { width: 375, height: 667, touch: true }, { width: 320, height: 568, touch: true },
];
const CORNER_CLEAR = ['.toolbar', '.aero-tools', '.position-stat', '.leaderboard', '.mode-indicator', '.flight-telemetry', '.telemetry', '#touch-controls', '#race-clock'];
for (const { width, height, touch } of CORNER) {
  test.describe(`corner ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test('the live map keeps its assigned corner clear in both HUD modes', async ({ page }) => {
      for (const hud of ['hybrid', 'competitive']) {
        await page.addInitScript(mode => localStorage.setItem('skyline-rush-hud-mode', mode), hud);
        await startRace(page);
        const box = await boxes(page, ['.race-route-map', ...CORNER_CLEAR]);
        const map = box['.race-route-map'];
        expect(map, `${hud}: map visible`).not.toBeNull();
        const wideCockpit = !touch && width >= 1400 && height >= 880;
        const toolbar = box['.toolbar'];
        if (wideCockpit) {
          expect(map.right - map.left).toBeCloseTo(width * .19, 0);
          expect(map.bottom - map.top).toBeCloseTo(height * .16, 0);
          expect(map.right).toBeCloseTo(toolbar.right, 0);
          expect(map.top).toBeGreaterThan(toolbar.bottom + 6);
          expect(box['#race-clock'].right).toBeLessThan(width * .25);
          if (box['.flight-telemetry']) {
            expect(box['.flight-telemetry'].top).toBeGreaterThan(map.bottom + 5);
            expect(box['.flight-telemetry'].right).toBeCloseTo(map.right, 0);
          }
          // The telemetry grid spans the screen; measure its rendered widgets individually.
          const rendered = CORNER_CLEAR.filter(selector => selector !== '.telemetry');
          rendered.push('.speedometer');
          const widgets = await boxes(page, rendered);
          expect(rendered.filter(selector => widgets[selector] && overlaps(map, widgets[selector]))).toEqual([]);
          await expectCaptionInMap(page);
          continue;
        }
        const portraitColor = touch && hud === 'hybrid' && width >= 360 && width <= 480 && height >= 800;
        if (portraitColor) {
          expect(map.right - map.left).toBeCloseTo(width * .45, 0);
          expect(map.bottom - map.top).toBeCloseTo(94, 0);
          expect(map.right).toBeCloseTo(toolbar.right, 0);
          expect(map.top).toBeGreaterThan(toolbar.bottom + 3);
          expect(box['#race-clock'].right).toBeLessThan(map.left);
          expect(box['.leaderboard']).toBeNull();
          if (box['.flight-telemetry']) {
            expect(box['.flight-telemetry'].top).toBeGreaterThan(map.bottom + 4);
            expect(box['.flight-telemetry'].right).toBeCloseTo(map.right, 0);
          }
          expect(CORNER_CLEAR.filter(key => key !== '.telemetry' && box[key] && overlaps(map, box[key]))).toEqual([]);
          continue;
        }
        const [mapWidth, mapHeight] = touch
          ? width <= 360 ? [64, 78] : width <= 400 ? [76, 92] : width <= 760 ? [90, 106] : [139, 151]
          : height <= 500 ? [100.5, 109.5] : [174, 189];
        expect(map.right - map.left, `${hud}: map width`).toBeCloseTo(mapWidth, 1);
        expect(map.bottom - map.top, `${hud}: map height`).toBeCloseTo(mapHeight, 1);
        expect(map.left, `${hud}: map is on the right`).toBeGreaterThan(width * .65);
        if (touch && width >= 1000 && width <= 1400 && height >= 700 && width > height) {
          expect(map.right).toBeCloseTo(width - 12, 0);
          expect(map.bottom).toBeLessThanOrEqual(height * .38);
          expect(box['#race-clock'].right).toBeLessThan(map.left);
          const rendered = CORNER_CLEAR.filter(selector => selector !== '.telemetry');
          rendered.push('.speedometer', '.touch-pad', ...['fly', 'boost', 'nitro', 'throttle', 'brake', 'left', 'right']
            .map(action => `#touch-controls [data-control="${action}"]`));
          const widgets = await boxes(page, rendered);
          expect(rendered.filter(selector => widgets[selector] && overlaps(map, widgets[selector])), `${hud}: upper-right dock clear`).toEqual([]);
          await expectCaptionInMap(page);
          continue;
        }
        // AIRFLOW/VFX belong to the top row when they sit right under the toolbar (tablets drop them below POSITION).
        const rowBottom = toolbar.bottom;
        // The toolbar overruns its 12px margin on a 320px phone (ends 5px from the edge); the map keeps the 12px.
        expect(Math.abs(map.right - Math.min(toolbar.right, width - 12)), `${hud}: right-aligned with the toolbar`).toBeLessThanOrEqual(1);
        const portraitTimeDock = touch && width >= 360 && width <= 480 && height >= 800;
        if (portraitTimeDock) {
          const clock = box['#race-clock'];
          expect(clock.right).toBeCloseTo(map.right, 1);
          expect(clock.top - rowBottom, `${hud}: clock below toolbar`).toBeGreaterThanOrEqual(2);
          expect(clock.top - rowBottom).toBeLessThanOrEqual(14);
          expect(map.top - clock.bottom, `${hud}: map below clock`).toBeGreaterThanOrEqual(4);
          for (const key of ['.position-stat', '.mode-indicator', '.leaderboard']) {
            if (box[key]) expect(overlaps(clock, box[key]), `${hud}: separate from ${key}`).toBe(false);
          }
        } else {
          expect(map.top - rowBottom, `${hud}: right under the toolbar row`).toBeGreaterThanOrEqual(2);
          expect(map.top - rowBottom, `${hud}: right under the toolbar row`).toBeLessThanOrEqual(12);
        }
        const hits = CORNER_CLEAR.filter(selector => box[selector] && overlaps(map, box[selector]));
        expect(hits, `${hud}: map overlaps`).toEqual([]);
        if (box['.leaderboard']) expect(box['.leaderboard'].right, `${hud}: leaderboard left of the map`).toBeLessThan(map.left);
      }
    });
  });
}

// zh-TW lifts the caption to 10px (Han strokes blur below it), the width that overflowed the 59px portrait map.
for (const locale of ['en', 'zh-TW']) for (const { width, height, touch } of [{ width: 390, height: 844, touch: true }, { width: 1440, height: 900, touch: false }]) {
  gameplayTest.describe(`${locale} ${width}x${height}`, () => {
    gameplayTest.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale });

    gameplayTest('the distance caption lives inside the map and the trail grows with the race', async ({ gameplayPage: page }, info) => {
      await page.evaluate(() => { localStorage.setItem('skyline-rush-minimap-scope','full'); document.body.dataset.minimapScope='full'; });
      await startRace(page, { navigate: false });
      await page.evaluate(() => { const race = window.gameplay.race; race.player.distance = race.length * 0.56; }); // widest digits
      await expectCaptionInMap(page);
      const map = (await boxes(page, ['.race-route-map']))['.race-route-map'];
      if (touch) {
        expect(map.top).toBeLessThan(height / 2);
        expect(map.right).toBeGreaterThan(width - 60);
      } else {
        expect(map.top).toBeLessThan(height / 3);
        expect(width - map.right).toBeCloseTo(40, 0);
      }
      const trail = () => page.locator('#race-route-map .route-travelled').getAttribute('points').then(points => points.trim().split(/\s+/).length);
      const start = await trail();
      await page.evaluate(() => { window.gameplay.race.player.distance = window.gameplay.race.length * 0.9; }); // +34% of 200 trail samples
      await expect.poll(trail).toBeGreaterThan(start + 50);
      const radar = page.locator('#race-route-map');
      const getDock = () => boxes(page, ['.toolbar', '#race-clock', '#race-route-map']);
      const clean = await getDock();
      expect(clean['#race-route-map'].top).toBeGreaterThan(clean['.toolbar'].bottom);
      expect(clean['#race-clock'].right).toBeLessThan(clean['#race-route-map'].left);
      await expect(radar).toHaveCSS('border-top-left-radius', '3px');
      await page.screenshot({ path: info.outputPath('live-route-map.png'), scale: 'css' });
      await page.emulateMedia({ forcedColors: 'active' });
      const fallback = await getDock();
      expect(fallback['#race-route-map'].right).toBeCloseTo(clean['#race-route-map'].right, 0);
      expect(fallback['#race-route-map'].right - fallback['#race-route-map'].left).toBeLessThan(clean['#race-route-map'].right - clean['#race-route-map'].left);
      await expectCaptionInMap(page);
      if (!touch) {
        await page.emulateMedia({ forcedColors: 'none' });
        await page.locator('#pause-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
        await settled(page.locator('#race-overlay .overlay-content'));
        await page.locator('#settings-button').click();
        await page.locator('[data-settings-section="display"]').click();
        await page.locator('input[name="minimap-size"][value="large"]').check();
        await expect(page.locator('body')).toHaveAttribute('data-minimap-size', 'large');
        await page.locator('#settings-close').click();
        await page.locator('#resume-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
        const large = await radar.boundingBox();
        expect(large.width).toBeCloseTo((map.right - map.left) * 1.12, 0);
        await expectCaptionInMap(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        const compact = await radar.boundingBox();
        expect(compact.width).toBeLessThan(large.width);
        await expectCaptionInMap(page);
      }
    });
  });
}
