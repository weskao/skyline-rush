import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

async function openEffects(page) {
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'effects');
  return { trigger: page.locator('#garage-vfx-info'), panel: page.locator('#garage-vfx-terms') };
}

async function measureDisclosure(panel) {
  return panel.evaluate(el => {
    const { transitionDuration, transitionProperty, transitionTimingFunction } = getComputedStyle(el);
    const { height, top } = el.getBoundingClientRect();
    return { height, top, transitionProperty, transitionTimingFunction,
      duration: parseFloat(transitionDuration) * 1000 };
  });
}

test('VFX trial disclosure resizes from the top in both directions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const { trigger, panel } = await openEffects(page);
  await expect(panel).toBeHidden();
  const closed = await measureDisclosure(panel);
  expect(closed.height).toBeLessThanOrEqual(1);
  expect(closed.transitionProperty).toContain('grid-template-rows');
  expect(closed.duration).toBeGreaterThan(0);
  expect(closed.transitionTimingFunction).toContain('ease-in');

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => (await measureDisclosure(panel)).height).toBeGreaterThan(40);
  const opened = await measureDisclosure(panel);
  expect(opened.transitionTimingFunction).toContain('ease-out');
  expect(opened.duration).toBeGreaterThanOrEqual(closed.duration);
  expect(opened.duration).toBeLessThanOrEqual(250);
  expect(Math.abs(opened.top - closed.top)).toBeLessThanOrEqual(1);

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();
  expect((await measureDisclosure(panel)).height).toBeLessThanOrEqual(1);
});

test.describe('motion-reduced phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: 'zh-TW', hasTouch: true, reducedMotion: 'reduce' });
  test('trial disclosure closes outside or with Escape, not when reading the panel', async ({ page }) => {
    const { trigger, panel } = await openEffects(page);
    await trigger.tap();
    await expect(panel).toBeVisible();
    expect(await panel.evaluate(el => el.getAnimations().length)).toBe(0);
    await panel.locator('p').first().tap();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.garage-vfx-live-loadout h4').tap();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await trigger.tap();
    await trigger.press('Escape');
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('#garage-screen')).toBeVisible();
  });
});

for (const [width, height] of [[390, 844], [844, 390]]) {
  test.describe(`mobile Garage edges ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    test('missions keep top and bottom controls off the viewport edge', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page);
      const garage = page.locator('#garage-screen');
      await garage.locator('#garage-studio-open').tap();
      await expect(garage).toHaveAttribute('data-page', 'studio');
      await openGarageSection(page, 'missions');
      const gap = await garage.evaluate(el => {
        const header = el.querySelector('.garage-heading');
        const close = header.querySelector('#garage-close').getBoundingClientRect();
        const tabs = [...el.querySelectorAll('.garage-section-nav button')].filter(b => b.checkVisibility());
        const image = header.querySelector('img');
        const logo = image.getBoundingClientRect();
        const actions = [...header.querySelectorAll('button')].filter(button => button.checkVisibility());
        return { top: close.top, bottom: innerHeight - Math.max(...tabs.map(b => b.getBoundingClientRect().bottom)),
          targets: tabs.map(b => b.getBoundingClientRect().height), largerLogo: logo.width >= 145 && logo.height >= 15,
          loaded: image.complete && image.naturalWidth > 0,
          noOverlap: actions.every(button => button.getBoundingClientRect().left >= logo.right - 1) };
      });
      expect(gap.top).toBeGreaterThanOrEqual(6);
      expect(gap.bottom).toBeGreaterThanOrEqual(6);
      expect(gap.targets).toHaveLength(6);
      expect(Math.min(...gap.targets)).toBeGreaterThanOrEqual(44);
      expect(gap.largerLogo).toBe(true);
      expect(gap.loaded).toBe(true);
      expect(gap.noOverlap).toBe(true);
    });
  });
}
