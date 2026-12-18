import { GARAGE_DEVICES } from './helpers/garage-device-matrix.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

const devices = GARAGE_DEVICES.filter(({ id }) => [
  'desktop-1440x900', 'mobile-portrait-320x568', 'mobile-portrait-360x800', 'mobile-portrait-390x844',
  'mobile-portrait-430x932', 'mobile-landscape-844x390',
  'tablet-portrait-820x1180', 'tablet-landscape-1180x820',
  'foldable-vertical-hinge-884x720', 'foldable-horizontal-hinge-884x720',
].includes(id));
devices.push({ id: 'short-landscape-568x320', width: 568, height: 320, touch: true });

for (const device of devices) {
  test.describe(device.id, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, reducedMotion: 'reduce' });
    test('Garage keeps the live car, title and controls separate; Store labels remain reachable', async ({ page }) => {
      if (device.segments) {
        await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }), device.segments);
      }
      await gotoHome(page);
      await openGarage(page);
      const garage = page.locator('#garage-screen');
      const stage = garage.locator('.garage-visual');
      const scene = stage.locator('#garage-preview');
      if (device.axis) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', device.axis);
      for (const view of ['home', 'studio']) {
        await expect(garage).toHaveAttribute('data-page', view);
        await expect(scene.locator('canvas#world')).toBeAttached();
        const measurement = await stage.evaluate(el => {
          const canvasArea = el.querySelector('#garage-preview');
          const preview = canvasArea.getBoundingClientRect();
          const name = el.querySelector('.garage-stage-header .garage-showroom-brief h3').getBoundingClientRect();
          const hint = el.querySelector('.garage-hint');
          const rectsOverlap = (a, b) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          const obstruction = [...el.querySelectorAll('button')].filter(button => button.checkVisibility()).flatMap(button => {
            const box = button.getBoundingClientRect();
            const label = button.id || button.ariaLabel || button.textContent.trim();
            const reasons = [rectsOverlap(box, preview) && 'preview', rectsOverlap(box, name) && 'name'].filter(Boolean);
            return reasons.length ? [label + ': ' + reasons.join(', ')] : [];
          });
          const style = getComputedStyle(el);
          const inlineSize = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          return { narrow: inlineSize < 440, obstruction, stageOverflow: el.scrollWidth - el.clientWidth, nameInside: name.width > 0 &&
            name.left >= el.getBoundingClientRect().left - 1 && name.right <= el.getBoundingClientRect().right + 1,
          nameAbovePreview: name.bottom <= preview.top + 1,
          hintBelowPreview: hint.checkVisibility() ? hint.getBoundingClientRect().top >= preview.bottom - 1 : null,
          previewLabel: canvasArea.getAttribute('aria-label'), hintText: hint.textContent.trim(),
          previewHeight: preview.height, stageHeight: el.clientHeight };
        });
        expect(measurement.obstruction, view).toEqual([]);
        expect(measurement.nameInside, view).toBe(true);
        expect(measurement.nameAbovePreview, view).toBe(true);
        expect(measurement.hintText, view).not.toBe('');
        expect(measurement.previewLabel, view).toBe(measurement.hintText);
        const compactLandscape = device.width > device.height && device.height <= 420;
        // A narrow Inspect stage drops the gesture hint (the preview keeps it as its accessible name).
        expect(measurement.hintBelowPreview, view).toBe(view === 'studio' && !compactLandscape && !measurement.narrow ? true : null);
        expect(measurement.stageOverflow, view).toBeLessThanOrEqual(1);
        expect(measurement.previewHeight, view).toBeGreaterThanOrEqual(100);
        if (!device.touch) expect(measurement.previewHeight / measurement.stageHeight, view).toBeGreaterThan(.65);
        if (device.axis === 'horizontal') {
          const [box, catalog] = await Promise.all([scene.boundingBox(), garage.locator('.garage-collection').boundingBox()]);
          expect(box.y + box.height, 'the stage stays above the hinge').toBeLessThanOrEqual(device.segments[0].height + 1);
          expect(catalog.y, 'the inventory stays below the hinge').toBeGreaterThanOrEqual(device.segments[1].top - 1);
        }
        if (view === 'studio' && device.touch) {
          const doors = stage.locator('#garage-doors');
          await expect(doors).toBeVisible();
          await expect(doors).toHaveAttribute('aria-checked', 'false');
          const position = () => stage.locator('#garage-angle-name').textContent();
          const angle = await position();
          await doors.tap();
          await expect(doors).toHaveAttribute('aria-checked', 'true');
          expect(await position()).toBe(angle);
          await doors.tap();
          await expect(doors).toHaveAttribute('aria-checked', 'false');
        }
        if (view === 'studio' && device.width <= 430 && device.height > device.width) {
          const controls = await stage.locator('.garage-mode-controls button:visible').evaluateAll(buttons =>
            buttons.map(button => {
              const { top, bottom, width, height } = button.getBoundingClientRect();
              return { id: button.id, middle: (top + bottom) / 2, width, height };
            }));
          expect(controls.map(control => control.id), 'secondary switches fold behind View options')
            .toEqual(['garage-pose-ground', 'garage-pose-flight', 'garage-doors', 'garage-view-options-toggle']);
          const midpoints = controls.map(control => control.middle);
          expect(Math.max(...midpoints) - Math.min(...midpoints), 'no extra row for the lighting switch').toBeLessThanOrEqual(1);
          for (const { width, height } of controls) {
            expect(Math.min(width, height), 'each switch retains a 44px touch target').toBeGreaterThanOrEqual(44);
          }
        }
        if (view === 'home') await garage.locator('#garage-studio-open').click();
      }
      await garage.locator('#garage-studio-back').click();
      await openGarageSection(page, 'store');
      const offer = garage.locator('.demo-item-preview').last();
      await offer.scrollIntoViewIfNeeded();
      const label = offer.locator('.garage-skin-card-name');
      const price = offer.locator('.demo-price');
      await expect(label).toBeInViewport({ ratio: .98 });
      await expect(price).toBeInViewport({ ratio: .98 });
      await expect.poll(() => offer.evaluate(el => {
        const target = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(target.x + target.width / 2, target.y + target.height / 2));
      })).toBe(true);
      if (device.axis === 'vertical') {
        const heading = garage.locator('.demo-title h3');
        await expect(garage.locator('.wave3-demo-store')).toHaveAttribute('data-shop-compact', '');
        expect((await heading.boundingBox()).height, 'Shop title does not wrap one letter per line').toBeLessThan(65);
      }
      if (device.width <= 430 || device.axis === 'vertical') {
        await offer.click();
        const detail = garage.getByRole('dialog', { name: 'Cosmetic preview' });
        await expect(detail.locator('h4')).toBeInViewport({ ratio: .98 });
        await expect(detail.locator('.demo-detail-copy .demo-price')).toBeInViewport({ ratio: .98 });
        await expect(detail.getByRole('button', { name: 'Inspect preview', exact: true })).toBeInViewport({ ratio: .98 });
      }
    });
  });
}

test('inspection returns to a scrolled Shop offer without spending trial currency', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'store');
  const garage = page.locator('#garage-screen');
  const catalog = garage.locator('.demo-catalog');
  const offer = catalog.locator('.demo-item-preview').last();
  const wallet = garage.locator('.demo-wallet-grid');
  const initialWallet = await wallet.innerText();
  await offer.click();
  const offset = await catalog.evaluate(el => el.scrollTop);
  expect(offset).toBeGreaterThan(100);
  await garage.getByRole('button', { name: 'Inspect preview', exact: true }).click();
  await garage.locator('#garage-studio-back').click();
  await expect(offer).toBeFocused();
  await expect(offer).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => catalog.evaluate(el => el.scrollTop)).toBe(offset);
  await expect(wallet).toHaveText(initialWallet);
});
