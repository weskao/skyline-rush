import { test, expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const cases = [
  { width: 360, height: 800, hand: 'right', size: 'L', locale: 'zh-TW' },
  { width: 390, height: 844, hand: 'left', size: 'M', locale: 'en-US' },
  { width: 480, height: 932, hand: 'right', size: 'S', locale: 'en-US' },
];

for (const { width, height, hand, size, locale } of cases) {
  test.describe(`${width}x${height} ${hand} ${size}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', locale });
    test('the portrait action row keeps the real steering, pedals and sprint controls operable', async ({ page, context }, info) => {
      test.setTimeout(ciTimeout(75_000));
      await page.addInitScript(({ hand, size }) => {
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-auto', 'off');
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand, size }));
      }, { hand, size });
      await page.goto('/');
      await waitForHome(page);
      await page.locator('#start-button').tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      const buttons = page.locator('#touch-controls');
      await expect(buttons).toHaveAttribute('data-hand', hand);
      const read = () => buttons.locator('[data-control]').evaluateAll(elements => Object.fromEntries(elements.map(el => {
        const box = el.getBoundingClientRect();
        return [el.dataset.control, {
          x: box.x, y: box.y, right: box.right, bottom: box.bottom, w: box.width, h: box.height,
          visible: el.checkVisibility({ visibilityProperty: true }),
          hit: el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)),
        }];
      })));
      const manual = await read();
      expect(manual.left.right).toBeLessThan(manual.right.x);
      if (hand === 'left') {
        expect(manual.right.right).toBeLessThan(manual.throttle.x);
        expect(manual.throttle.right).toBeLessThan(manual.brake.x);
      } else {
        expect(manual.brake.right).toBeLessThan(manual.throttle.x);
        expect(manual.throttle.right).toBeLessThan(manual.left.x);
      }
      expect(manual.nitro.y).toBeCloseTo(manual.boost.y, 0);
      expect(manual.boost.y).toBeCloseTo(manual.fly.y, 0);
      const seam = hand === 'left' ? manual.fly.x - manual.boost.right : manual.boost.x - manual.fly.right;
      expect(seam).toBeGreaterThanOrEqual(0);
      expect(seam).toBeLessThanOrEqual(8);
      const charge = await page.locator('.flight-telemetry').boundingBox();
      expect(charge.y + charge.height).toBeLessThan(manual.boost.y);
      for (const [name, rect] of Object.entries(manual)) {
        expect(rect.hit, name).toBe(true);
        expect(rect.w, name).toBeGreaterThanOrEqual(44);
        expect(rect.h, name).toBeGreaterThanOrEqual(44);
      }

      // Exercise actual touch ownership for the new positions, not just a DOM click.
      const input = await context.newCDPSession(page);
      for (const name of ['left', 'throttle', 'brake']) {
        const target = buttons.locator(`[data-control="${name}"]`);
        const { x, y, w, h } = manual[name];
        await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: x + w / 2, y: y + h / 2 }] });
        await expect(target).toHaveClass(/\bis-held\b/);
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect(target).not.toHaveClass(/\bis-held\b/);
      }
      await page.screenshot({ path: info.outputPath('manual-portrait-actions.png'), scale: 'css' });
      await page.keyboard.press('F2');
      await expect(page.locator('#assist-button')).toHaveAttribute('aria-pressed', 'true');
      const auto = await read();
      expect(auto.boost).toEqual(manual.boost);
      expect(auto.fly).toEqual(manual.fly);
      expect(auto.throttle.visible).toBe(false);
      expect(auto.brake.hit).toBe(true);
      expect(auto.brake.w).toBeGreaterThan(manual.brake.w);
      expect(auto.nitro).toEqual(manual.nitro);
    });
  });
}
