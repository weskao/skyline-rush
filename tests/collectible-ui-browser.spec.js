import { readdirSync } from 'node:fs';
import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { openGarage } from './helpers/test.js';

const artwork = new URL('../public/feature-assets/collectible-ui/', import.meta.url);
const icons = readdirSync(artwork).filter(file => file.endsWith('.webp'))
  .map(file => 'collectible-ui/' + file);
icons.push('wave3-demo/raster/wallet-coin@3x.webp', 'wave3-demo/raster/wallet-diamond@3x.webp');
test.use({ reducedMotion: 'reduce', keepAcquisitionOpen: true });

test('collectible controls have complete transparent artwork at native three times size', async ({ page, gameplayURL }) => {
  await page.goto(gameplayURL + 'tests/fixtures/acquisition-reveal.html');
  const checked = await page.evaluate(async paths => Promise.all(paths.map(async path => {
    const icon = new Image();
    icon.src = '/feature-assets/' + path;
    await icon.decode();
    const canvas = document.createElement('canvas');
    const size = icon.naturalWidth;
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(icon, 0, 0);
    const { data } = ctx.getImageData(0, 0, size, size);
    let border = size, visible = 0, gold = 0, opaque = 0;
    for (let pixel = 0; pixel < size * size; pixel++) {
      if (data[pixel * 4 + 3] <= 16) continue;
      const x = pixel % size, y = Math.floor(pixel / size);
      border = Math.min(border, x, y, size - 1 - x, size - 1 - y);
      visible++;
      const [red, green, blue, alpha] = data.subarray(pixel * 4, pixel * 4 + 4);
      if (alpha < 224) continue;
      opaque++;
      if (red >= 145 && green >= 65 && red > green + 12 && green > blue + 22) gold++;
    }
    return { name: path.split('/').at(-1), size, height: icon.naturalHeight, border, visible, goldShare: gold / opaque };
  })), icons);
  expect(checked.length).toBeGreaterThan(35);
  for (const icon of checked) {
    const specialSize = { 'cart-panel@3x.webp': 156, 'mission-panel@3x.webp': 120,
      'wallet-coin@3x.webp': 144, 'wallet-diamond@3x.webp': 144 };
    const expected = specialSize[icon.name] ?? (icon.name.endsWith('-panel@3x.webp') ? 216 : 72);
    expect(icon.size, icon.name).toBe(expected);
    expect(icon.height, icon.name).toBe(expected);
    expect(icon.border, icon.name).toBeGreaterThanOrEqual(Math.floor(expected * .07));
    expect(icon.visible, icon.name).toBeGreaterThan(expected * expected * .12);
    if (['currency@3x.webp', 'wallet-coin@3x.webp'].includes(icon.name)) {
      expect(icon.goldShare, icon.name + ' should read as yellow gold').toBeGreaterThan(.65);
    }
  }
});

test('reward tabs distinguish demo coins, points and diamonds with their own icons', async ({ page, gameplayURL }) => {
  await page.goto(gameplayURL + 'tests/fixtures/acquisition-reveal.html');
  await page.evaluate(async () => {
    const { presentAcquisition } = await import('/src/acquisition-reveal.ts');
    const { demoAcquisitionItems } = await import('/src/acquisition-demo-items.ts');
    const items = demoAcquisitionItems({ status: 'completed', deltaDemoCoins: 40, deltaDemoPoints: 15, deltaDemoDiamonds: 1 });
    presentAcquisition({ id: 'icon-check', items });
  });
  const reveal = page.getByRole('dialog', { name: 'Reward reveal' });
  // Demo currencies keep the approved A-03 Wave 3 artwork.
  for (const [label, name, art] of [['Demo coins', 'wallet-coin', 'wallet-coin'], ['Demo points', 'demo-points', 'demo-points'], ['Demo diamonds', 'diamond', 'wallet-diamond']]) {
    const reward = reveal.getByRole('button', { name: label, exact: true });
    await reward.click();
    await expect(reward).toHaveAttribute('aria-pressed', 'true');
    await expect(reward.locator('img')).toHaveAttribute('data-collectible-icon', name);
    await expect(reward.locator('img')).toHaveAttribute('src', new RegExp(`/feature-assets/wave3-demo/raster/${art}@3x\\.webp$`));
  }
  const diamondArt = /\/feature-assets\/wave3-demo\/raster\/wallet-diamond@3x\.webp$/;
  await expect(reveal.getByRole('button', { name: 'Demo diamonds' }).locator('img')).toHaveAttribute('src', diamondArt);
  await expect(reveal.locator('.acquisition-art')).toHaveAttribute('src', diamondArt);
});

test('Garage and Store icons fit their controls and change with the selected tab', async ({ gameplayPage: page }) => {
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  const cars = garage.locator('[data-garage-section="cars"]');
  const paints = garage.locator('[data-garage-section="paints"]');
  const inspect = garage.locator('#garage-studio-open');
  const store = garage.locator('[data-garage-section="store"]');
  await expect(inspect.locator('img')).toHaveJSProperty('naturalWidth', 72);
  await expect(paints.locator('img')).toHaveJSProperty('naturalWidth', 72);
  await expect(cars).toHaveAttribute('aria-pressed', 'true');
  const before = await cars.locator('.collectible-icon').evaluate(icon => getComputedStyle(icon).filter);
  await store.click();
  await expect(garage.locator('[data-demo-balance="diamonds"] img'))
    .toHaveAttribute('src', /\/feature-assets\/wave3-demo\/raster\/wallet-diamond@3x\.webp$/);
  await expect(cars).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => cars.locator('.collectible-icon').evaluate(icon => getComputedStyle(icon).filter)).not.toBe(before);
  const filter = garage.locator('.demo-filters button').first();
  await expect(filter.locator('img')).toHaveJSProperty('naturalWidth', 72);
  const rims = garage.getByRole('button', { name: 'Wheel rims', exact: true });
  await expect(rims).toHaveCount(1);
  await expect(rims.locator('img')).toHaveJSProperty('naturalWidth', 72);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 740 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await expect(store).toBeInViewport();
    await expect(filter.locator('img')).toBeInViewport();
    const controls = await garage.locator('.garage-section-nav button:visible, .demo-filters button:visible')
      .evaluateAll((buttons, { compact, portrait }) => buttons.map(button => {
        const rect = button.getBoundingClientRect();
        const icon = button.querySelector('.collectible-icon')?.getBoundingClientRect();
        // The existing Garage navigation uses 16px icons on the smallest phones.
        // The portrait Store column uses 20px art with the same 44px targets.
        const size = button.closest('.demo-filters') ? (portrait ? 20 : 24)
          : (compact ? 16 : 24);
        return { label: button.textContent.trim(), expectedIcon: size,
          button: [rect.x, rect.y, rect.width, rect.height], icon: icon && [icon.x, icon.y, icon.width, icon.height],
          fits: !!icon && icon.width === size && icon.height === size && rect.height >= 44
            && icon.left >= rect.left && icon.right <= rect.right && icon.top >= rect.top && icon.bottom <= rect.bottom };
      }), { compact: viewport.width <= 360, portrait: viewport.width < viewport.height });
    expect(controls.length).toBeGreaterThan(0);
    expect(controls.filter(item => !item.fits), `${viewport.width}×${viewport.height} icon geometry`).toEqual([]);
  }
});
