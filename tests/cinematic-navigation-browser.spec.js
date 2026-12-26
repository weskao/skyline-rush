import { test, expect, gotoHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { CARS } from '../src/car-catalog.ts';

test.use({ lowGraphics: false, viewport: { width: 1180, height: 780 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false })));
});

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true], [844, 390, true]]) {
  test.describe(`Garage entry ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });
    test('the Garage keeps the live canvas, cuts directly to the car and restores Home focus on exit', async ({ page }) => {
      test.setTimeout(ciTimeout(120_000));
      await gotoHome(page);
      const opener = page.locator('#garage-button');
      const garage = page.locator('#garage-screen');
      await expect(page.locator('#world')).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
      await expect(opener).toBeEnabled();
      await page.locator('#world').evaluate(el => {
        window.navCamera = { canvas: el, visits: [] };
        // Canvas can be detached or portal-mounted without telling the studio camera where it lives.
        const closest = el.closest.bind(el);
        el.closest = selector => selector === '#garage-screen' ? null : closest(selector);
        const observer = new MutationObserver(() => {
          if (el.dataset.cinematicNavigation) window.navCamera.visits.push(el.dataset.cinematicNavigation);
        });
        observer.observe(el, { attributes: true, attributeFilter: ['data-cinematic-navigation'] });
      });
      await opener[touch ? 'tap' : 'click']();
      await expect(garage).toBeVisible();
      await expect(garage.locator('#garage-showroom-switch')).toHaveAttribute('aria-pressed', 'true');
      await expect(garage.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
      expect(await page.evaluate(() => window.navCamera.visits)).toEqual([]);
      await page.locator('#garage-close')[touch ? 'tap' : 'click']();
      await expect(garage).toBeHidden();
      await expect(opener).toBeFocused();
      await expect.poll(() => page.evaluate(() => window.navCamera.visits.includes('home')), { timeout: ciTimeout(25_000) }).toBe(true);
      expect(await page.evaluate(() => window.navCamera.canvas === document.querySelector('#world'))).toBe(true);
    });
  });
}

for (const [surface, width, height, launcher, panelId, closer, translate] of [
  ['Track', 1280, 800, '#lobby-tracks-toggle', '#track-chooser', '#track-choose-close', '18px 0'],
  ['Mode', 390, 844, '#lobby-modes-toggle', '#lobby-mode-options', '#mode-gallery-back', '0 8px'],
]) {
  test(`${surface} returns to the original control with its directional cut`, async ({ page }) => {
    test.setTimeout(ciTimeout(90_000));
    await page.setViewportSize({ width, height });
    await gotoHome(page);
    const opener = page.locator(launcher), panel = page.locator(panelId);
    await opener.click();
    await expect(panel).toBeVisible();
    await panel.evaluate(el => {
      const animate = el.animate.bind(el);
      el.animate = (frames, opts) => {
        if (Array.isArray(frames) && frames.at(-1)?.opacity === 0) window.menuReturnEnd = frames.at(-1).translate;
        return animate(frames, opts);
      };
    });
    const close = panel.locator(closer);
    await close.click();
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await page.evaluate(() => window.menuReturnEnd)).toBe(translate);
  });
}

test('Garage Inspect retains its move while Paint and Effects tabs keep the live canvas and camera', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await gotoHome(page);
  const canvas = page.locator('#world');
  await expect(canvas).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
  await page.locator('#garage-button').click();
  const garage = page.locator('#garage-screen');
  await expect(garage).toBeVisible();
  await canvas.evaluate(el => {
    window.customizationCuts = { canvas: el, names: [] };
    new MutationObserver(() => {
      const cut = el.dataset.cinematicNavigation;
      if (cut && cut !== window.customizationCuts.names.at(-1)) window.customizationCuts.names.push(cut);
    }).observe(el, { attributes: true, attributeFilter: ['data-cinematic-navigation'] });
  });
  await garage.locator('#garage-studio-open').click();
  await expect(garage).toHaveAttribute('data-page', 'studio');
  const cuts = () => page.evaluate(() => window.customizationCuts.names);
  await expect.poll(cuts, { timeout: ciTimeout(25_000) }).toContain('inspect');
  const preview = garage.locator('#garage-preview');
  const yaw = await preview.getAttribute('data-camera-yaw');
  const paint = garage.locator('[data-garage-section=paints]');
  await paint.click();
  await expect(paint).toHaveAttribute('aria-pressed', 'true');
  await expect(garage.locator('.paint-options')).toBeVisible();
  await expect(canvas).not.toHaveAttribute('data-cinematic-navigation', /.+/);
  await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
  const effects = garage.locator('[data-garage-section=effects]');
  await effects.click();
  await expect(effects).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).not.toHaveAttribute('data-cinematic-navigation', /.+/);
  await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
  expect(await cuts()).toEqual(['inspect']);
  expect(await page.evaluate(() => window.customizationCuts.canvas === document.querySelector('#world'))).toBe(true);
  await garage.locator('#garage-studio-back').click();
  await expect(garage.locator('#garage-studio-open')).toBeFocused();
});

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true], [844, 390, true]]) {
  test.describe(`direct Garage selection ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });
    test('all available tabs and car choices keep the current inspect camera', async ({ page }, info) => {
      test.setTimeout(ciTimeout(120_000));
      await gotoHome(page);
      const garage = page.locator('#garage-screen'), canvas = page.locator('#world');
      await expect(canvas).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
      await page.locator('#garage-button').click();
      await garage.locator('#garage-studio-open').click();
      await expect(garage).toHaveAttribute('data-page', 'studio');
      const preview = garage.locator('#garage-preview');
      await preview.focus();
      await preview.press('ArrowLeft');
      await expect(canvas).not.toHaveAttribute('data-cinematic-navigation', /.+/, { timeout: ciTimeout(10_000) });
      const yaw = await preview.getAttribute('data-camera-yaw');
      const zoom = await preview.getAttribute('data-camera-zoom');
      await canvas.evaluate(el => {
        window.directGarage = { canvas: el, moves: [] };
        new MutationObserver(records => {
          for (const record of records) if (record.oldValue) window.directGarage.moves.push(record.oldValue);
          if (el.dataset.cinematicNavigation) window.directGarage.moves.push(el.dataset.cinematicNavigation);
        }).observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ['data-cinematic-navigation'] });
      });
      for (const id of ['paints', 'effects', 'missions', 'store', 'collection', 'cars']) {
        const tab = garage.locator(`[data-garage-section="${id}"]`);
        if (!await tab.isVisible()) continue;
        if (touch) await tab.tap(); else await tab.click();
        await expect(tab).toHaveAttribute('aria-pressed', 'true');
        await expect(tab).toHaveCSS('animation-name', 'none');
        await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
        await expect(preview).toHaveAttribute('data-camera-zoom', zoom);
      }
      for (const id of Object.keys(CARS).reverse()) {
        const car = garage.locator(`[data-car="${id}"]`);
        if (touch) await car.tap(); else await car.click();
        await expect(car).toHaveCSS('animation-name', 'none');
        await expect(car.locator('.garage-car-badge')).toHaveCSS('animation-name', 'none');
        await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
        await expect(preview).toHaveAttribute('data-camera-zoom', zoom);
      }
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.evaluate(() => ({ moves: window.directGarage.moves, sameCanvas: window.directGarage.canvas === document.querySelector('#world') }))).toEqual({ moves: [], sameCanvas: true });
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('direct-garage.png') });
    });

    test('effect tabs and effect cards keep the car view still on Garage Home and in Inspect', async ({ page }) => {
      test.setTimeout(ciTimeout(120_000));
      await gotoHome(page);
      const garage = page.locator('#garage-screen'), canvas = page.locator('#world');
      await expect(canvas).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(45_000) });
      await page.locator('#garage-button').click();
      await expect(garage).toBeVisible();
      await canvas.evaluate(el => {
        window.effectTabs = { moves: [] };
        new MutationObserver(() => {
          if (el.dataset.cinematicNavigation) window.effectTabs.moves.push(el.dataset.cinematicNavigation);
        }).observe(el, { attributes: true, attributeFilter: ['data-cinematic-navigation'] });
      });
      const preview = garage.locator('#garage-preview');
      const tabs = garage.locator('.garage-vfx-index button');
      const sweep = async () => {
        const section = garage.locator('[data-garage-section="effects"]');
        if (await section.getAttribute('aria-pressed') !== 'true') await (touch ? section.tap() : section.click());
        await expect(tabs).toHaveCount(5);
        const yaw = await preview.getAttribute('data-camera-yaw');
        // Low side (drift, airflow) and rear (thruster, trails) alternate, so every switch used to re-aim.
        for (const i of [4, 0, 2, 1, 3, 0]) {
          const tab = tabs.nth(i);
          await (touch ? tab.tap() : tab.click());
          await expect(tab).toHaveAttribute('aria-current', 'true');
          await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
        }
        // Card previews too: wheel/body-flow cards (first, drift) and rear cards alike keep the pose.
        const cards = garage.locator('.garage-skin-preview-hitarea');
        for (const card of [cards.first(), cards.last(), cards.first()]) {
          await card.scrollIntoViewIfNeeded();
          await (touch ? card.tap() : card.click());
          await expect(card).toHaveAttribute('aria-pressed', 'true');
          await expect(preview).toHaveAttribute('data-camera-yaw', yaw);
        }
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      };
      await sweep();
      expect(await page.evaluate(() => window.effectTabs.moves)).toEqual([]); // settled: two frames after the last tab
      await garage.locator('#garage-studio-open').click();
      await expect(garage).toHaveAttribute('data-page', 'studio');
      await expect(canvas).not.toHaveAttribute('data-cinematic-navigation', /.+/, { timeout: ciTimeout(10_000) });
      await sweep();
      expect(await page.evaluate(() => window.effectTabs.moves)).toEqual(['inspect']); // settled: two frames after the last tab
    });
  });
}
