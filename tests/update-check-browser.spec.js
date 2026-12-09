import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false });
test('a newer served build never interrupts Startup and reloads an idle Home only once', async ({ page }) => {
  let fetches = 0;
  await page.route('**/', async route => {
    const response = await route.fetch();
    if (route.request().resourceType() !== 'fetch') return route.fulfill({ response });
    fetches++;
    const body = (await response.text()).replace(/(<script[^>]*type="module"[^>]*src=")([^"]+)(")/, (_, start, src, end) =>
      start + src.replace(/[^/]+\.js$/, 'index-NEWBUILD.js') + end);
    return route.fulfill({ response, body });
  });
  await page.goto('/', { waitUntil: 'commit' });
  const navigationType = () => page.evaluate(() => performance.getEntriesByType('navigation')[0]?.type).catch(() => null);
  await expect(page.locator('#startup-enter')).toBeVisible({ timeout: ciTimeout(30000) });
  const before = fetches;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(fetches).toBe(before);
  expect(await navigationType()).toBe('navigate');
  await page.locator('#startup-enter').click();
  await expect(page.locator('#startup')).toBeHidden();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(navigationType).toBe('reload');
  await expect(page.locator('#startup-enter')).toBeVisible({ timeout: ciTimeout(30000) });
  const served = await page.evaluate(() => sessionStorage.getItem('skyline-rush-reloaded-for'));
  expect(served).toContain('NEWBUILD.js');
  await page.locator('#startup-enter').click();
  await expect(page.locator('#startup')).toBeHidden();
  const afterReload = fetches;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => fetches).toBeGreaterThan(afterReload);
  expect(await page.evaluate(() => sessionStorage.getItem('skyline-rush-reloaded-for'))).toBe(served);
  await expect(page.locator('#startup')).toBeHidden();
});
