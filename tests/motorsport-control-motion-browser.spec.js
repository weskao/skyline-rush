import { expect, gotoHome, test } from './helpers/test.js';

const cloud = page => page.locator('#cloud-export');
const feedback = locator => locator.evaluate(el => {
  const { boxShadow, transitionProperty, transitionDuration, borderTopColor, outlineColor, outlineStyle, outlineOffset } = getComputedStyle(el);
  return { boxShadow, transitionProperty, transitionDuration, borderTopColor, outlineColor, outlineStyle, outlineOffset };
});
const openCloud = async page => {
  await gotoHome(page);
  await page.locator('#cloud-open').click();
  await expect(page.locator('#history-panel-cloud')).toBeVisible();
  await cloud(page).scrollIntoViewIfNeeded();
};

test('desktop Cloud feedback responds without moving the button and honors visual comfort', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openCloud(page);

  const action = cloud(page);
  await expect(action).toHaveCSS('transition-property', /border-color/);
  const base = await feedback(action);
  const target = await action.boundingBox();
  await action.hover();
  await expect(action).not.toHaveCSS('border-top-color', base.borderTopColor);
  await page.mouse.down();
  await expect.poll(() => feedback(action).then(s => s.boxShadow)).toMatch(/rgba\(3, 12, 22, 0\.72\)/);
  expect(await action.boundingBox()).toEqual(target);
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(action).toHaveCSS('box-shadow', base.boxShadow);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(action).toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('body').evaluate(body => body.classList.add('vfx-comfort'));
  await expect(action).toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ forcedColors: 'active' });
  const point = await action.boundingBox();
  await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2);
  await page.mouse.down();
  await expect(action).toHaveCSS('outline-style', 'solid');
  await expect(action).toHaveCSS('outline-offset', '-3px');
  await page.mouse.move(0, 0);
  await page.mouse.up();
});

for (const [width, height] of [[390, 844], [844, 390]]) {
  test.describe('touch ' + width + 'x' + height, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('Cloud actions give tap feedback independently of motion', async ({ page }) => {
      await openCloud(page);
      const action = cloud(page);
      const original = await feedback(action);
      expect(original.transitionDuration).toBe('0s');
      await expect(action).toHaveCSS('-webkit-tap-highlight-color', 'rgba(160, 225, 244, 0.22)');
      // Freeze the paint sample in the trusted tap's click handler, before Chrome
      // clears :active. Capture on the panel so the test need not export data.
      await page.locator('#cloud-save-panel').evaluate(panel => {
        panel.addEventListener('click', event => {
          event.stopPropagation();
          event.target.closest('button').dataset.testTapShadow = getComputedStyle(event.target.closest('button')).boxShadow;
        }, { capture: true, once: true });
      });
      await action.tap();
      await expect(action).toHaveAttribute('data-test-tap-shadow', /rgba\(3, 12, 22, 0\.72\)/);
      await expect(action).toHaveCSS('box-shadow', original.boxShadow);
    });
  });
}
