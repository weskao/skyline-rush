import { expect } from '@playwright/test';
import { GARAGE_SKINS } from '../src/garage-skin-catalog.ts';
import { openGarageSection } from './helpers/garage-browser.js';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

const capture = Boolean(process.env.PROPULSION_CAPTURE);
test.use({ unlockedAccess: true });
test.beforeEach(async ({ page }) => {
  if (!capture) return;
  // Evidence only: retain the actual WebGL frame for canvas readback. Do not change the app's GL options in CI.
  await page.route(url => url.pathname === '/src/webgl-renderer.ts', async route => {
    const response = await route.fetch();
    const source = await response.text();
    if (!source.includes('antialias: false,')) throw new Error('Missing WebGL readback anchor');
    await route.fulfill({ response, body: source.replace('antialias: false,', 'antialias: false, preserveDrawingBuffer: true,') });
  });
});

test('Preview Studio renders each thruster and NITRO trail independently on the real car', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(100000));
  const shaderErrors = [];
  page.on('console', message => {
    if (/shader error|validate_status|gl_invalid/i.test(message.text())) shaderErrors.push(message.text());
  });
  await page.locator('#garage-button').click();
  await page.locator('#garage-studio-open').click();
  await openGarageSection(page, 'effects');
  const preview = page.locator('#garage-preview'), canvas = preview.locator('#world');
  const next = page.locator('#garage-angle-next'), angle = page.locator('#garage-angle-name');
  for (let i = 0; i < 5 && await angle.getAttribute('data-angle') !== 'rear'; i++) await next.click();
  await expect(angle).toHaveAttribute('data-angle', 'rear');
  await expect(canvas).toBeVisible();
  await expect(preview).toHaveAttribute('data-gpu-effects-visible', 'true');

  const inspect = async (category, tier, attribute) => {
    await page.locator(`[data-sprint-tier="${tier}"]`).click();
    await expect(page.locator('#garage-preview-tier')).toHaveAttribute('data-preview-tier', tier);
    for (const [index, skin] of GARAGE_SKINS.filter(s => s.category === category).entries()) {
      const option = page.locator(`#garage-vfx-catalog [data-skin="${skin.id}"]`);
      await option.locator('.garage-skin-preview-hitarea').click();
      await expect(preview).toHaveAttribute(attribute, String(index));
      await expect(option).toHaveAttribute('data-preview-active', 'true');
      if (category === 'thruster') await expect(preview).toHaveAttribute('data-gpu-void-beams', String(skin.id === 'thruster-void'));
      if (capture) {
        const png = await canvas.evaluate(el => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(el.toDataURL())))));
        await test.info().attach(skin.id, { body: Buffer.from(png.split(',')[1], 'base64'), contentType: 'image/png' });
      }
    }
  };
  await inspect('thruster', 'boost', 'data-gpu-thruster-pattern');
  await page.locator('[data-skin="thruster-basic"] .garage-skin-preview-hitarea').click();
  await expect(preview).toHaveAttribute('data-gpu-void-beams', 'false');
  await inspect('nitro-trail', 'nitro', 'data-gpu-trail-pattern');
  expect(shaderErrors).toEqual([]);
});
