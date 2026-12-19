import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

// Garage redesign (overhaul 18-02): hover and press paint inside the card face,
// a tab change is immediate, effect categories sit in a compact chip row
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

  test('car hover lights its face and lifts the artwork without selecting it', async ({ page }, testInfo) => {
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'cars');
    const card = page.locator('[data-car="riftfin-t2"]');
    const equipped = page.locator('[data-car-equipped="true"]');
    const art = card.locator('.garage-car-art');
    const face = () => card.evaluate(el => Number(getComputedStyle(el, '::before').opacity));
    await card.scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    const before = await rect(card);
    const garage = page.locator('#garage-screen');
    await garage.screenshot({ path: testInfo.outputPath('car-picker-rest.png') });
    await card.hover();
    await expect.poll(face).toBe(1);
    await expect(art).not.toHaveCSS('transform', 'none');
    await garage.screenshot({ path: testInfo.outputPath('car-picker-hover.png') });
    await expect.poll(() => rect(card)).toEqual(before);
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await expect(card).toHaveAttribute('data-car-preview', 'false');
    await expect(equipped).toHaveAttribute('data-car', 'roadster');
    await page.mouse.move(2, 2);
    await expect.poll(face).toBe(0);
    await expect(art).toHaveCSS('transform', 'none');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await card.hover();
    await expect.poll(face).toBe(1);
    await expect(art).toHaveCSS('transform', 'none');
    await expect.poll(() => card.evaluate(el => getComputedStyle(el, '::before').transitionDuration)).toBe('0s');
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(card).toHaveCSS('outline-style', 'dashed');
    await page.keyboard.press('Tab');
    await card.focus();
    await expect(card).toBeFocused();
    await expect(card).toHaveCSS('outline-style', 'solid');
  });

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

  test('a tab change displays the new section directly without a selection animation', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await recordAnimations(page);
    const tab = page.locator('#garage-screen [data-garage-section="paints"]');
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(tab).toHaveCSS('animation-name', 'none');
    const timing = await tab.evaluate(el => {
      const style = getComputedStyle(el.querySelector('.garage-hud-tab-light'), '::after');
      return { property: style.transitionProperty, duration: parseFloat(style.transitionDuration) * 1000 };
    });
    expect(timing.property).toContain('opacity');
    expect(timing.duration).toBeGreaterThanOrEqual(120);
    expect(timing.duration).toBeLessThanOrEqual(240);
    const section = page.locator('#garage-screen .garage-paints');
    await expect(section).toBeVisible();
    await expect(section).toHaveCSS('animation-name', 'none');
    expect(await page.evaluate(() => window.__garageAnimations)).toEqual([]);
  });

  test('paint and effect equip feedback remains, while car selection is immediate', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-stars', JSON.stringify({ coast: 3, neon: 3, canyon: 3, aurora: 3 })));
    await gotoHome(page);
    await openGarage(page);
    await page.locator('#garage-screen').evaluate(garage => {
      window.__garageEquipAnimations = [];
      garage.addEventListener('animationstart', event => {
        if (event.animationName !== 'garage-equip-in' || !event.target.matches('.garage-paint-badge, .garage-skin-equipped, .garage-car-badge')) return;
        const { paint, skin, car } = event.target.closest('[data-paint], [data-skin], [data-car]').dataset;
        window.__garageEquipAnimations.push(paint || skin || car);
      });
    });
    const recorded = () => page.evaluate(() => window.__garageEquipAnimations);
    const equip = page.locator('#garage-equip');
    await openGarageSection(page, 'paints');
    const crimson = page.locator('[data-paint="crimson"]');
    await crimson.click();
    await equip.click();
    await expect(crimson).toHaveAttribute('data-state', 'equipped');
    await expect.poll(recorded).toContain('crimson');

    await openGarageSection(page, 'effects');
    const ion = page.locator('[data-skin="thruster-ion"]');
    await ion.locator('.garage-skin-action').click();
    await expect(ion).toHaveAttribute('data-state', 'equipped');
    await expect.poll(recorded).toContain('thruster-ion');

    await openGarageSection(page, 'cars');
    const t2 = page.locator('[data-car="riftfin-t2"]');
    await t2.click();
    await expect(t2).toHaveAttribute('aria-pressed', 'true');
    await expect(t2).toHaveAttribute('data-car-preview', 'false');
    await expect(t2).toHaveCSS('animation-name', 'none');
    await expect(t2.locator('.garage-car-badge')).toHaveCSS('animation-name', 'none');
    expect(await recorded()).not.toContain('riftfin-t2');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { window.__garageEquipAnimations.length = 0; });
    await openGarageSection(page, 'paints');
    const pearl = page.locator('[data-paint="pearl"]');
    await pearl.click();
    await equip.click();
    await expect(pearl).toHaveAttribute('data-state', 'equipped');
    await expect(pearl.locator('.garage-paint-badge')).toHaveCSS('animation-name', 'none');
    expect(await recorded()).toEqual([]); // settled: equipped state and the motion preference are applied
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
    expect(await tab.evaluate(el => getComputedStyle(el.querySelector('.garage-hud-tab-light'), '::after').transitionDuration)).toBe('0s');
  });
});

for (const { name, viewport } of [
  { name: 'phone portrait', viewport: { width: 390, height: 844 } },
  { name: 'phone landscape', viewport: { width: 844, height: 390 } },
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('touch car selection has no lingering hover', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page, 'tap');
      await openGarageSection(page, 'cars');
      const card = page.locator('[data-car="riftfin-t2"]');
      const art = card.locator('.garage-car-art');
      const face = () => card.evaluate(el => getComputedStyle(el, '::before').content);
      await card.hover();
      await expect.poll(face).toBe('none');
      await expect(art).toHaveCSS('transform', 'none');
      await card.tap();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(face).toBe('none');
      await expect(art).toHaveCSS('transform', 'none');
    });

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
