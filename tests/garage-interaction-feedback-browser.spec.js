import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

// Garage redesign (overhaul 18-02): hover and press paint inside the card face,
// a tab change plays one short fade, effect categories sit in a compact chip row
// and folded details expand with the shared duration. Calm modes stay immediate.

const rect = locator => locator.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x, y, width, height };
});

async function recordAnimations(page) {
  await page.locator('#garage-catalog-scroll').evaluate(scroll => {
    window.__garageAnimations = [];
    scroll.addEventListener('animationstart', event => {
      if (event.animationName === 'garage-section-in') window.__garageAnimations.push(event.animationName);
    });
  });
}

test.describe('desktop fine pointer', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('paint card hover brightens its edge without moving the hit box', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'paints');
    const card = page.locator('#garage-screen .paint-options button').nth(1);
    await expect(card).toBeVisible();
    await page.mouse.move(2, 2);
    const before = await rect(card);
    const border = await card.evaluate(el => getComputedStyle(el).borderTopColor);
    await card.hover();
    await expect.poll(() => card.evaluate(el => getComputedStyle(el).borderTopColor)).not.toBe(border);
    await expect.poll(() => card.evaluate(el => getComputedStyle(el).transform)).toBe('none');
    await expect.poll(() => rect(card)).toEqual(before);
    await expect.poll(() => card.evaluate(el => getComputedStyle(el).boxShadow)).toContain('inset');
  });

  test('a tab change fades the new section in and animates the selected tab', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await recordAnimations(page);
    const tab = page.locator('#garage-screen [data-garage-section="paints"]');
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => window.__garageAnimations)).toContain('garage-section-in');
    const timing = await tab.evaluate(el => {
      const style = getComputedStyle(el);
      return { property: style.transitionProperty, duration: parseFloat(style.transitionDuration) * 1000 };
    });
    expect(timing.property).toContain('box-shadow');
    expect(timing.duration).toBeGreaterThanOrEqual(120);
    expect(timing.duration).toBeLessThanOrEqual(240);
    const section = page.locator('#garage-screen .garage-paints');
    const duration = await section.evaluate(el => parseFloat(getComputedStyle(el).animationDuration) * 1000);
    expect(duration).toBeGreaterThanOrEqual(120);
    expect(duration).toBeLessThanOrEqual(240);
  });

  test('effect categories form a compact chip row with full touch targets', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const chips = page.locator('#garage-screen .garage-vfx-index button');
    await expect(chips.first()).toBeVisible();
    const boxes = await chips.evaluateAll(list => list.map(el => {
      const box = el.getBoundingClientRect();
      return { top: Math.round(box.top), height: box.height };
    }));
    expect(new Set(boxes.map(box => box.top)).size).toBeLessThanOrEqual(2);
    for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(44);
  });

  test('folded Garage details expand with the shared duration', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    const motion = await page.locator('#garage-screen details').first().evaluate(el => {
      const style = getComputedStyle(el, '::details-content');
      return { property: style.transitionProperty, duration: parseFloat(style.transitionDuration) * 1000 };
    });
    expect(motion.property).toContain('block-size');
    expect(motion.duration).toBeGreaterThanOrEqual(120);
    expect(motion.duration).toBeLessThanOrEqual(240);
  });
});

test.describe('calm motion', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('reduced motion and Comfort change tabs immediately', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await recordAnimations(page);
    for (const id of ['paints', 'effects']) {
      const tab = page.locator(`#garage-screen [data-garage-section="${id}"]`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
    }
    await page.evaluate(() => new Promise(requestAnimationFrame));
    expect(await page.evaluate(() => window.__garageAnimations)).toEqual([]); // settled: absence after two rendered tab changes
    const details = await page.locator('#garage-screen details').first()
      .evaluate(el => getComputedStyle(el, '::details-content').transitionDuration);
    expect(details).toBe('0s');
  });
});

test.describe('Comfort effects', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('VFX Comfort changes tabs immediately', async ({ page }) => {
    await gotoHome(page);
    await page.evaluate(() => document.body.classList.add('vfx-comfort'));
    await openGarage(page);
    await recordAnimations(page);
    const tab = page.locator('#garage-screen [data-garage-section="missions"]');
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => new Promise(requestAnimationFrame));
    expect(await page.evaluate(() => window.__garageAnimations)).toEqual([]); // settled: absence after a rendered tab change
    expect(await tab.evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
  });
});

for (const { name, viewport } of [
  { name: 'phone portrait', viewport: { width: 390, height: 844 } },
  { name: 'phone landscape', viewport: { width: 844, height: 390 } },
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('touch press insets the paint card face without shrinking it', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'paints');
      const card = page.locator('#garage-screen .paint-options button').nth(1);
      await card.scrollIntoViewIfNeeded();
      const before = await rect(card);
      await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
      await page.mouse.down();
      await expect.poll(() => card.evaluate(el => getComputedStyle(el).boxShadow)).toContain('inset');
      await expect.poll(() => card.evaluate(el => getComputedStyle(el).transform)).toBe('none');
      await expect.poll(() => rect(card)).toEqual(before);
      await page.mouse.up();
    });

    test('effect categories stay within two chip rows', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'effects');
      const chips = page.locator('#garage-screen .garage-vfx-index button');
      await expect(chips).toHaveCount(5);
      await chips.first().scrollIntoViewIfNeeded();
      const boxes = await chips.evaluateAll(list => list.map(el => {
        const { width, height, top } = el.getBoundingClientRect();
        return { width, height, top: Math.round(top), overflow: el.scrollWidth - el.clientWidth };
      }));
      expect(new Set(boxes.map(box => box.top)).size).toBeLessThanOrEqual(2);
      for (const box of boxes) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.overflow).toBeLessThanOrEqual(1);
      }
    });
  });
}
