import { ciTimeout } from './helpers/ci.js';
import { dressedAs, HERO_MODEL, test } from './helpers/gameplay-browser.js';
import { decodePngRgba } from './helpers/png-rgba.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test('the desktop showroom projects warm window light onto the metal floor', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await waitForHome(page);
  const canvas = page.locator('#world');
  await expect(canvas).toHaveAttribute('data-home-showroom', 'desktop', { timeout: ciTimeout(10_000) });

  await expect.poll(() => dressedAs(page), { timeout: ciTimeout(20_000) }).toBe(HERO_MODEL);

  const shot = await canvas.screenshot({ path: info.outputPath('home-window-floor.png'), scale: 'css' });
  const { width, height, pixels } = decodePngRgba(shot, { allowRgb: true });
  const sample = (x, y) => {
    const [r, g, b] = [0, 1, 2].map(channel => {
      let sum = 0;
      for (let row = -3; row <= 3; row++) for (let col = -3; col <= 3; col++) {
        sum += pixels[((Math.floor(y * height) + row) * width + Math.floor(x * width) + col) * 4 + channel];
      }
      return sum / 49;
    });
    return { r, g, b };
  };
  // The showroom's larger car can occlude the old y=.72 samples. Check
  // the exposed floor just below its front bumper, where the same ridge
  // crosses x≈.883. Do not measure silver paint as warm reflected light.
  const lit = sample(.882, .769);
  const shade = sample(.938, .769);
  // The revised nose occludes the old inner sample; stay on the exposed floor.
  const innerEdge = sample(.869, .785);
  const foreground = sample(.905, .83);
  expect(lit.r - shade.r, 'a distinct warm streak rather than a uniform blue-grey floor').toBeGreaterThan(19);
  expect(lit.r - lit.b, 'warm reflected glass contrasts with blue steel').toBeGreaterThan(10);
  expect(lit.r - foreground.r, 'the sheen subsides before the action deck').toBeGreaterThan(25);
  expect(innerEdge.r - innerEdge.b, 'the copper sheen extends inward across the floor').toBeGreaterThan(9);
  expect(shade.b - shade.r, 'steel next to the sheen stays cool').toBeGreaterThan(9);
  await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#start-button')).toBeEnabled();
});
