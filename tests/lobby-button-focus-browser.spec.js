import { expect, gotoHome, test } from './helpers/test.js';

test('Start and regular buttons show keyboard focus inside their own faces', async ({ page }) => {
  await gotoHome(page);
  const start = page.locator('#start-button');
  const settings = page.locator('#settings-button');
  const outline = control => control.evaluate(el => {
    const style = getComputedStyle(el);
    return { color: style.outlineColor, offset: style.outlineOffset };
  });
  const face = () => start.evaluate(button => getComputedStyle(button, '::after').boxShadow);
  const startBounds = await start.boundingBox();
  await page.keyboard.press('Tab');
  await start.focus();
  await expect(start).toBeFocused();
  expect(await outline(start)).toEqual({ color: 'rgba(0, 0, 0, 0)', offset: '-3px' });
  expect(await face()).toContain('inset');
  expect(await start.boundingBox()).toEqual(startBounds);
  await settings.focus();
  expect(await outline(settings)).toEqual({ color: expect.not.stringMatching(/^rgba\(.+, 0\)$/), offset: '-3px' });
  await page.emulateMedia({ forcedColors: 'active' });
  await start.focus();
  expect(await outline(start)).toMatchObject({ offset: '-3px' });
  expect(await outline(start)).not.toHaveProperty('color', 'rgba(0, 0, 0, 0)');
  await page.emulateMedia({ forcedColors: 'none' });
  await page.mouse.click(2, 2);
  await start.focus();
  expect(await face()).toBe('none');
});
