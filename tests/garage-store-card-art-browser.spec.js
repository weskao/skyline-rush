import { GARAGE_DEVICES } from './helpers/garage-device-matrix.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// Store offer art draws at its native 96 CSS px (288 px source) on every layout. The compact
// phone well was 70 px tall with 3 px padding (64 px art), the narrow landscape card's 8 px
// padding squeezed it below 96. The horizontal fold keeps its one-row strip: art fills its column.
const devices = [
  { id: 'phone-portrait-320x740', width: 320, height: 740, touch: true },
  { id: 'short-landscape-568x320', width: 568, height: 320, touch: true },
  ...GARAGE_DEVICES.filter(({ id }) => [
    'mobile-portrait-390x844', 'mobile-landscape-844x390', 'tablet-portrait-820x1180',
    'foldable-horizontal-hinge-884x720', 'desktop-1440x900',
  ].includes(id)),
];

for (const device of devices) {
  test.describe(device.id, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, reducedMotion: 'reduce' });
    test('Store offer art shows whole at native size', async ({ page }) => {
      if (device.segments) {
        await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }), device.segments);
      }
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'store');
      await page.locator('[data-demo-filter="launch-flare"]').click();
      const offer = page.locator('[data-demo-id="launch-flare-gold"]');
      await offer.scrollIntoViewIfNeeded();
      await expect.poll(() => offer.evaluate((button, native) => {
        const img = button.querySelector('.garage-vfx-art .artwork-img');
        if (!img?.complete || !img.naturalWidth) return 'loading';
        const box = node => node.getBoundingClientRect();
        const [art, image, card] = [box(button.querySelector('.garage-vfx-art')), box(img), box(button.parentElement)];
        const inside = (a, b) => a.left >= b.left - .5 && a.right <= b.right + .5 && a.top >= b.top - .5 && a.bottom <= b.bottom + .5;
        const drawn = Math.min(image.width, image.height), well = Math.min(art.width, art.height);
        const hit = document.elementFromPoint(image.left + image.width / 2, image.top + image.height / 2);
        return { drawn: drawn >= Math.min(95.99, well - .5) ? 'fills' : drawn, native: drawn >= 95.99 || !native,
          inArt: inside(image, art), inCard: inside(art, card), uncovered: button.contains(hit) };
      }, !device.segments), { timeout: ciTimeout(10_000) }).toEqual({ drawn: 'fills', native: true, inArt: true, inCard: true, uncovered: true });
    });
  });
}
