import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';

const cases = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'tablet', viewport: { width: 768, height: 1024 }, hasTouch: true },
  { name: 'short portrait', viewport: { width: 320, height: 740 }, hasTouch: true, zh: true },
  { name: 'mobile landscape', viewport: { width: 844, height: 390 }, hasTouch: true },
  { name: 'dual pane', viewport: { width: 844, height: 390 }, hasTouch: true, segments: [
    { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
  ] },
  { name: 'tabletop fold', viewport: { width: 600, height: 900 }, hasTouch: true, segments: [
    { left: 0, top: 0, width: 600, height: 438 }, { left: 0, top: 462, width: 600, height: 438 },
  ] },
];

for (const { name, viewport, hasTouch, zh, segments } of cases) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch });
    test('preserves real Garage targets, jumps and preview state', async ({ page }) => {
      if (segments) await page.addInitScript(segments => {
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      }, segments);
      await gotoHome(page);
      if (segments) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', name === 'dual pane' ? 'vertical' : 'horizontal');
      if (zh) await selectLocale(page, 'zh-TW');
      await openGarage(page);

      const dialog = page.locator('#garage-screen');
      const catalog = dialog.locator('#garage-catalog-scroll');
      const brief = dialog.locator('.garage-showroom-brief');
      if (!hasTouch) {
        await expect(brief).toBeVisible();
        await expect(brief.getByText('Pearl', { exact: true })).toBeVisible();
        await expect(brief.getByText('Standard issue', { exact: true })).toBeVisible();
      }
      const tab = section => dialog.locator(`[data-garage-section="${section}"]`);
      const tabGeometry = () => dialog.locator('.garage-section-nav button:visible').evaluateAll(nodes => nodes.map(el => {
        const bounds = el.getBoundingClientRect();
        const center = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, clickable: el.contains(center), scroll: el.scrollWidth - el.clientWidth };
      }));
      const checkGeometry = async () => {
        for (const box of await tabGeometry()) {
          expect(box.width).toBeGreaterThanOrEqual(43.5);
          expect(box.height).toBeGreaterThanOrEqual(43.5);
          expect(box.clickable).toBe(true);
          expect(box.scroll).toBeLessThanOrEqual(1);
          if (segments) expect(segments.some(pane => box.x >= pane.left - .5 && box.y >= pane.top - .5
            && box.x + box.width <= pane.left + pane.width + .5
            && box.y + box.height <= pane.top + pane.height + .5)).toBe(true);
        }
      };
      await checkGeometry();

      const location = dialog.locator('#garage-desktop-nav .garage-section-nav');
      if (name === 'desktop') {
        const preview = dialog.locator('#garage-preview');
        await expect(location).toBeVisible();
        const bounds = await location.boundingBox(), stage = await preview.boundingBox();
        expect(bounds.y + bounds.height).toBeLessThan(stage.y);
        await tab('cars').focus();
        await page.setViewportSize({ width: 1100, height: 720 });
        await expect(location).toHaveCount(0);
        await expect(tab('cars')).toBeFocused();
        await page.setViewportSize(viewport);
        await expect(location).toBeVisible();
        await expect(tab('cars')).toBeFocused();
        await checkGeometry();
      } else {
        await expect(location).toHaveCount(0);
        const host = name === 'short portrait' ? '#garage-portrait-nav' : '.garage-collection';
        await expect(dialog.locator(`${host} .garage-section-nav`)).toBeVisible();
      }

      await tab('effects').focus();
      await page.keyboard.press('Enter');
      await expect(tab('effects')).toHaveAttribute('aria-pressed', 'true');
      await expect(tab('effects')).toBeFocused();
      await checkGeometry();
      const effectCatalog = catalog.locator('#garage-vfx-catalog');
      const mode = await effectCatalog.getAttribute('data-release-mode');
      expect(['coming-soon', 'trial', 'released']).toContain(mode);
      if (process.env.MOTORSPORT_GARAGE_EXPECT_MODE) expect(mode).toBe(process.env.MOTORSPORT_GARAGE_EXPECT_MODE);
      const jump = catalog.getByRole('navigation', { name: zh ? '跳至特效分類' : 'Jump to effect category' });
      if (mode === 'coming-soon') {
        await expect(effectCatalog.getByRole('status')).toBeVisible();
        await expect(jump).toHaveCount(0);
      } else {
        const airflow = jump.getByRole('button', { name: zh ? '氣流' : 'Airflow', exact: true });
        const heading = catalog.locator('#garage-vfx-heading-airflow');
        const originalScroll = await catalog.evaluate(el => el.scrollTop);
        await expect(airflow).toHaveAttribute('aria-controls', 'garage-vfx-heading-airflow');
        await airflow.focus();
        await page.keyboard.press('Enter');
        await expect(heading).toBeFocused();
        await expect(heading).toBeInViewport();
        expect(await catalog.evaluate(el => el.scrollTop)).toBeGreaterThan(originalScroll);
        await expect(heading.locator('..').locator('.garage-skin-preview-hitarea').first()).toBeInViewport();
      }

      await tab('paints').click();
      await expect(tab('paints')).toHaveAttribute('aria-pressed', 'true');
      await expect(catalog).toHaveJSProperty('scrollTop', 0);
      await catalog.locator('[data-paint="obsidian"]').click();
      await expect(dialog.locator('#garage-equip')).toBeDisabled();
      await expect(dialog.locator('#garage-equip')).toBeInViewport();
      await expect(dialog.locator('#garage-status')).not.toBeEmpty();
      if (!hasTouch) await expect(brief.getByText('Obsidian', { exact: true })).toBeVisible();

      await tab('missions').click();
      await expect(tab('missions')).toHaveAttribute('aria-pressed', 'true');
      await expect(catalog.locator('.garage-mission-board')).toBeVisible();
      await tab('effects').click();
      await expect(catalog).toHaveJSProperty('scrollTop', 0);

      if (!hasTouch) {
        await expect(dialog.locator('#garage-studio-open img')).toHaveJSProperty('naturalWidth', 72);
        const available = ['cars', 'paints', 'effects', 'missions', 'store'];
        if (await tab('collection').isVisible()) available.push('collection');
        for (const section of available) {
          await expect(tab(section).locator('img')).toHaveJSProperty('naturalWidth', 72);
        }
        await page.emulateMedia({ forcedColors: 'active' });
        await tab('paints').focus();
        await page.keyboard.press('Tab');
        await expect(tab('effects')).toBeFocused();
        await expect.poll(() => tab('effects').evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
        await checkGeometry();
      }
    });
  });
}
