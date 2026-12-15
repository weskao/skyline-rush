import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { garageNavPlacement, resolveGarageLayoutTier } from '../src/garage-device-layout.ts';
import { openGarageSection } from './helpers/garage-browser.js';
import { GARAGE_DEVICES, GARAGE_TABS, deviceFold } from './helpers/garage-device-matrix.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

// 19 device setups × 6 tabs, including both hinge directions. Set GARAGE_QA_SCREENSHOTS=1 to
// write one PNG per device and tab into the design folder's implementation-qa evidence.
const QA_DIR = fileURLToPath(new URL('../docs/designs/motorsport-ui-overhaul/implementation-qa/', import.meta.url));

/** True when a box straddles the gap between two display segments. */
const crossesHinge = (box, device) => {
  if (!device.segments) return false;
  const [a, b] = device.segments;
  return device.axis === 'vertical'
    ? box.x < a.left + a.width - 1 && box.x + box.width > b.left + 1
    : box.y < a.top + a.height - 1 && box.y + box.height > b.top + 1;
};

for (const device of GARAGE_DEVICES) {
  test.describe(`Garage on ${device.id}`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, reducedMotion: 'reduce' });

    test('every tab keeps one active tab, reachable 44px targets, no overflow and a hinge-safe layout', async ({ page }) => {
      if (device.segments) {
        await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }), device.segments);
      }
      await gotoHome(page);
      await openGarage(page);
      const garage = page.locator('#garage-screen');
      const layout = { width: device.width, height: device.height, coarse: device.touch, fold: deviceFold(device) };
      await expect(garage).toHaveAttribute('data-garage-layout', resolveGarageLayoutTier(layout));
      await expect(garage).toHaveAttribute('data-garage-nav', garageNavPlacement(layout));
      if (device.axis) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', device.axis);

      for (const tab of GARAGE_TABS) {
        await openGarageSection(page, tab);
        const tabButton = page.locator(`[data-garage-section="${tab}"]`);
        await expect(tabButton).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('nav.garage-section-nav [aria-pressed="true"]')).toHaveCount(1);

        const stage = garage.locator('.garage-visual');
        const isCatalogOnly = ['missions', 'store', 'collection'].includes(tab);
        if (isCatalogOnly) {
          await expect(stage).toBeHidden();
          await expect(stage.locator('#garage-preview, #garage-pose-action, .garage-showroom-brief, #showcase-camera-dock').filter({ visible: true })).toHaveCount(0);
          const catalog = garage.locator('#garage-catalog-scroll');
          await expect(catalog).toBeVisible();
          const [viewport, panel] = await Promise.all([garage.boundingBox(), catalog.boundingBox()]);
          expect(panel.width, `${tab}: fills its workspace`).toBeGreaterThanOrEqual(viewport.width * .9);
          expect(panel.height, `${tab}: readable scroll area`).toBeGreaterThan(40);
          expect(crossesHinge(panel, device), `${tab}: catalog crosses the hinge`).toBe(false);
          const contentIsReachable = await catalog.evaluate(el => {
            const { left, right, top, bottom } = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
          });
          expect(contentIsReachable, `${tab}: catalog is not covered`).toBe(true);
          if (tab === 'store') await expect(garage.locator('[data-wave3-demo-store]')).toBeVisible();
        } else {
          await expect(stage).toBeVisible();
          await expect(stage.locator('#garage-pose-action')).toBeVisible();
        }

        const targets = await page.locator('nav.garage-section-nav button:visible').evaluateAll(buttons => buttons.map(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          const hit = document.elementFromPoint(x + width / 2, y + height / 2);
          return { name: el.dataset.garageSection, x, y, width, height, reachable: el.contains(hit) };
        }));
        expect(targets.length, `${tab}: visible tabs`).toBe(GARAGE_TABS.length);
        for (const target of targets) {
          expect(target.width, `${tab}/${target.name} width`).toBeGreaterThanOrEqual(44);
          expect(target.height, `${tab}/${target.name} height`).toBeGreaterThanOrEqual(44);
          expect(target.x, `${tab}/${target.name} left`).toBeGreaterThanOrEqual(0);
          expect(target.x + target.width, `${tab}/${target.name} right`).toBeLessThanOrEqual(device.width + 1);
          expect(target.reachable, `${tab}/${target.name} covered`).toBe(true);
          expect(crossesHinge(target, device), `${tab}/${target.name} crosses the hinge`).toBe(false);
        }

        // Wide screens use their width for products instead of leaving a two-card shelf.
        const minimumColumns = { ultrawide: 4, desktop: 3 }[resolveGarageLayoutTier(layout)];
        if (tab === 'store' && minimumColumns) {
          const catalogColumns = await garage.locator('.demo-catalog > *').evaluateAll(cards =>
            new Set(cards.map(card => Math.round(card.getBoundingClientRect().left))).size);
          expect(catalogColumns, 'store catalog columns').toBeGreaterThanOrEqual(minimumColumns);
        }

        const overflow = await garage.evaluate(el => el.scrollWidth - el.clientWidth);
        expect(overflow, `${tab}: horizontal overflow`).toBeLessThanOrEqual(1);

        const controls = await garage.locator('button:visible').evaluateAll(buttons => buttons.map(el => {
          const rect = el.getBoundingClientRect();
          const rail = el.closest('.demo-filters');
          // An off-screen category can straddle the hinge in layout coordinates but is only
          // painted inside the scroll rail. Measure those bounds, not the raw off-screen box.
          const clip = rail && ['auto', 'scroll'].includes(getComputedStyle(rail).overflowX)
            ? rail.getBoundingClientRect().left + rail.clientLeft : null;
          const x = clip === null ? rect.left : Math.max(rect.left, clip);
          const right = clip === null ? rect.right : Math.min(rect.right, clip + rail.clientWidth);
          return { label: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 40),
            x, y: rect.top, width: right - x, height: rect.height };
        }).filter(box => box.width > 0 && box.height > 0));
        for (const box of controls) expect(crossesHinge(box, device), `${tab}: "${box.label}" crosses the hinge`).toBe(false);

        if (process.env.GARAGE_QA_SCREENSHOTS) {
          const dir = `${QA_DIR}${device.id}/`;
          mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: `${dir}${tab}.png`, scale: 'css', animations: 'disabled' });
        }
        if (tab === 'store' && device.axis === 'vertical') {
          const flare = garage.getByRole('button', { name: 'Launch flares', exact: true });
          await flare.scrollIntoViewIfNeeded();
          const box = await flare.boundingBox();
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.x + box.width).toBeLessThanOrEqual(device.segments[0].left + device.segments[0].width);
          await flare.tap();
          await expect(flare).toHaveAttribute('aria-pressed', 'true');
        }
      }
      await openGarageSection(page, 'cars');
      await expect(garage.locator('#garage-preview')).toBeVisible();
      await expect(garage.locator('#garage-pose-action')).toBeVisible();
    });
  });
}
