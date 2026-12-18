import { expect } from '@playwright/test';

/** The live race remains visible through a contrast-safe, blur-free result surface. */
export async function expectResultScene(page, edgeAlpha) {
  const overlay = page.locator('#race-overlay');
  await expect(page.locator('#world')).toBeVisible();
  await expect(overlay).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(overlay).toHaveCSS('backdrop-filter', 'none');
  await expect(overlay).toHaveCSS('opacity', '1');
  const paint = await overlay.evaluate(node => getComputedStyle(node).backgroundImage);
  expect(paint).toContain(`rgba(8, 17, 30, ${edgeAlpha})`);
  expect(paint).toContain('rgba(8, 17, 30, 0.86)');
}
