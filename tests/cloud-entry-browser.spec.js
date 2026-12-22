import { test, expect } from './helpers/test.js';

for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 568 }]) {
  test(`home cloud save entry opens account recovery at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const entry = page.locator('#cloud-open');
    await expect(entry).toBeVisible();
    await expect(entry).toBeInViewport();
    await expect(entry).toHaveAccessibleName('Cloud save');
    await expect(entry.locator('xpath=..')).toHaveClass('route-label');
    await entry.click();
    await expect(page.locator('#history-screen')).toBeVisible();
    await expect(page.locator('#cloud-login')).toBeFocused();
    await expect(page.locator('#cloud-login')).toHaveAccessibleName('Sign in with Google');
    await page.locator('#history-close').click();
    await expect(entry).toBeFocused();
  });
}

test('short landscape cloud shortcut opens the Cloud tab and Back restores its trigger', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  const entry = page.locator('#cloud-open');
  await expect(entry).toBeVisible();
  await expect(page.locator('#medal-chip')).toBeVisible();
  await entry.click();
  const dialog = page.locator('#history-screen');
  await expect(dialog.getByRole('tab', { name: 'Cloud save' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.locator('#cloud-export')).toBeVisible();
  await expect(dialog.locator('#history-runs')).toBeHidden();
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(entry).toBeFocused();
});

// signInWithPopup loads this script before window.open; loading it after the click let Chrome's popup blocker refuse
// a slow sign-in (auth/popup-blocked). Also guards the Firebase internal that prepareCloudSignIn relies on.
test('opening Cloud save loads the Google sign-in script before any click', async ({ page }) => {
  let requests = 0;
  await page.route('https://apis.google.com/**', route => { requests++; return route.abort(); });
  await page.goto('/');
  await expect(page.locator('#cloud-open')).toBeVisible();
  expect(requests, 'Home itself does not pay for sign-in').toBe(0);
  await page.locator('#cloud-open').click();
  await expect(page.locator('#cloud-login')).toBeFocused();
  await expect.poll(() => requests).toBeGreaterThan(0);
});
