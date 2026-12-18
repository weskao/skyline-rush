import { test, expect, openGarage } from './helpers/test.js';
import { chooseGarageAngle } from './helpers/garage-angle.js';

const sizes = [
  { width: 1440, height: 900 }, { width: 390, height: 844 },
  { width: 320, height: 740 }, { width: 844, height: 390 },
];
for (const size of sizes) {
  test(`Garage Home and Studio reclaim viewport ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await openGarage(page);

    const measure = () => page.evaluate(() => {
      const rect = sel => {
        const { x, y, width, height, right, bottom } = document.querySelector(sel).getBoundingClientRect();
        return { x, y, width, height, right, bottom };
      };
      const angles = document.querySelector('.garage-camera-angles');
      return {
        screen: rect('#garage-screen'),
        preview: rect('#garage-preview'),
        header: rect('.garage-heading'),
        entry: rect('#garage-studio-open'),
        collection: rect('#garage-screen .garage-collection'),
        angleWrap: getComputedStyle(angles).flexWrap,
        collectionScrollable: getComputedStyle(document.querySelector('#garage-catalog-scroll')).overflowY,
      };
    });

    const home = await measure();
    expect(home.screen.width).toBeGreaterThanOrEqual(size.width - 2);
    const portrait = size.width < size.height;
    // Studio's catalog rail and lower dock deliberately reserve more space.
    expect(home.preview.width).toBeGreaterThan(size.width * (portrait ? .85 : .52));
    expect(home.preview.height).toBeGreaterThan(size.height * (portrait ? .27 : .38));
    expect(home.entry.bottom).toBeLessThanOrEqual(home.header.bottom + 2);
    const homeImage = test.info().outputPath(`garage-dense-home-${size.width}x${size.height}.png`);
    await page.screenshot({ path: homeImage });
    await test.info().attach('actual-Garage-Home-WebGL', { path: homeImage });

    await page.locator('#garage-studio-open').click();
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
    const studio = await measure();
    expect(studio.preview.width).toBeGreaterThan(size.width * (portrait ? .85 : .52));
    expect(studio.preview.height).toBeGreaterThan(size.height * .31);
    expect(studio.angleWrap).toBe('nowrap');
    expect(studio.collectionScrollable).toBe('auto');
    const flight = page.locator('#garage-pose-flight');
    await expect(flight).toHaveAttribute('aria-pressed', 'false');
    await flight.click();
    await expect(flight).toHaveAttribute('aria-pressed', 'true');
    await chooseGarageAngle(page, 'side');
    await expect(page.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
    const flightImage = test.info().outputPath(`garage-dense-flight-${size.width}x${size.height}.png`);
    await page.screenshot({ path: flightImage });
    await test.info().attach('actual-Garage-Studio-Flight-WebGL', { path: flightImage });
    const viewport = await page.locator('#garage-preview').boundingBox();
    expect(viewport.x).toBeGreaterThanOrEqual(-1);
    expect(viewport.right ?? viewport.x + viewport.width).toBeLessThanOrEqual(size.width + 1);
  });
}

for (const size of sizes) {
  test(`Garage category and paint controls stay available while the catalog scrolls at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await openGarage(page);
    const preview = page.locator('#garage-preview');
    const cars = page.getByRole('button', { name: 'Cars', exact: true });
    const paints = page.getByRole('button', { name: 'Paints', exact: true });
    const effects = page.getByRole('button', { name: 'Effects', exact: true });
    await expect(cars).toHaveAttribute('aria-pressed', 'true');
    const selectedGlow = button => button.locator('.garage-hud-tab-light').evaluate(
      light => getComputedStyle(light, '::after').opacity,
    );
    await expect.poll(() => selectedGlow(cars)).toBe('1');
    await expect.poll(() => selectedGlow(paints)).toBe('0');
    await expect(page.locator('[data-paint="pearl"]')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Missions', exact: true })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Demo Store', exact: true })).toBeInViewport();
    const original = await preview.boundingBox();
    expect(original.height).toBeGreaterThan(size.height * (size.width < size.height ? .27 : .38));
    const dock = page.getByRole('navigation', { name: 'Garage sections' });
    const catalog = page.locator('#garage-catalog-scroll');
    const expectDockBelowWorkspace = async () => {
      const nav = await dock.boundingBox();
      const stage = await preview.boundingBox();
      const list = await catalog.boundingBox();
      expect(nav.y).toBeGreaterThanOrEqual(Math.max(stage.y + stage.height, list.y + list.height) - 1);
      await expect(paints).toBeInViewport({ ratio: .99 });
    };
    await expectDockBelowWorkspace();
    await paints.click();
    await expectDockBelowWorkspace();
    await expect(paints).toHaveAttribute('aria-pressed', 'true');
    await expect(cars).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => selectedGlow(paints)).toBe('1');
    await expect.poll(() => selectedGlow(cars)).toBe('0');
    await expect(page.locator('[data-car="roadster"]')).toBeHidden();
    await page.locator('[data-paint="obsidian"]').click();
    await expect(page.locator('#garage-status')).toContainText(/unlocks at \d+ stars/);
    await expect(page.locator('#garage-equip')).toBeInViewport({ ratio: .99 });
    await expect(page.locator('#garage-equip')).toBeDisabled();
    await expect(preview).toBeInViewport({ ratio: .99 });
    await effects.click();
    await expect(page.locator('[data-paint="obsidian"]')).toBeHidden();
    await expect(page.locator('#garage-vfx-catalog')).toBeVisible();
  });
}
