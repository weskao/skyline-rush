import { expect, gotoHome, openGarage, test } from './helpers/test.js';

for (const [width, height, locale] of [
  [1440, 900, 'en'], [390, 844, 'zh-TW'], [844, 390, 'en'], [320, 740, 'en'],
]) {
  test.describe(`Studio pose choices ${width}×${height} ${locale}`, () => {
    const mobile = width < 900;
    test.use({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
    test('direct pose choices, visible doors and in-flow options stay usable', async ({ page }, info) => {
      await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
      await gotoHome(page);
      await openGarage(page, mobile ? 'tap' : 'click');
      await page.locator('#garage-studio-open').click();
      const preview = page.locator('#garage-preview');
      await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('studio-before-checks.png'), scale: 'css' });

      const ground = page.locator('#garage-pose-ground');
      const flight = page.locator('#garage-pose-flight');
      const door = page.locator('#garage-doors');
      const options = page.locator('#garage-view-options-toggle');
      const panel = page.locator('#garage-view-options');
      const chinese = locale === 'zh-TW';
      await expect(ground).toHaveAccessibleName(chinese ? '地面' : 'Ground');
      await expect(flight).toHaveAccessibleName(chinese ? '飛行' : 'Flight');
      await expect(door).toHaveAccessibleName(chinese ? '車門' : 'Doors');
      await expect(options).toHaveAccessibleName(chinese ? '視角選項' : 'View options');
      const boxes = await Promise.all([ground, flight, door, options].map(async control => {
        await expect(control).toBeInViewport({ ratio: .99 });
        return control.evaluate(button => {
          const { x, y, width, height, right, bottom } = button.getBoundingClientRect();
          return { x, y, width, height, right, bottom,
            hit: button.contains(document.elementFromPoint(x + width / 2, y + height / 2)) };
        });
      }));
      for (const [i, box] of boxes.entries()) {
        expect(box.hit).toBe(true);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(Math.abs(box.y + box.height / 2 - boxes[0].y - boxes[0].height / 2)).toBeLessThanOrEqual(1);
        if (i) expect(box.x).toBeGreaterThanOrEqual(boxes[i - 1].right - .01);
      }
      await expect(ground).toHaveCSS('border-top-right-radius', '0px');
      await expect(flight).toHaveCSS('border-top-left-radius', '0px');
      await expect(door.locator('.garage-door-label')).toBeVisible();
      if (width === 320) await expect(options.locator('.garage-view-options-label')).toBeHidden();
      else await expect(options.locator('.garage-view-options-label')).toBeVisible();

      const assertMode = async mode => {
        await expect(ground).toHaveAttribute('aria-pressed', String(mode === 'ground'));
        await expect(flight).toHaveAttribute('aria-pressed', String(mode === 'flight'));
        await expect(preview).toHaveAttribute('data-garage-mode', mode);
      };
      const activate = async control => {
        if (mobile) await control.tap();
        else { await control.focus(); await control.press('Space'); }
      };
      await assertMode('ground');
      const angle = await preview.getAttribute('data-camera-yaw');
      await activate(ground);
      await assertMode('ground');
      await activate(flight);
      await assertMode('flight');
      await expect(door).toBeDisabled();
      await expect(door.locator('.garage-door-label')).toBeVisible();
      await activate(flight);
      await assertMode('flight');
      await activate(ground);
      await assertMode('ground');
      await expect(door).toBeEnabled();
      await activate(door);
      await expect(door).toHaveAttribute('aria-checked', 'true');
      await expect(preview).toHaveAttribute('data-camera-yaw', angle);
      await activate(door);
      await expect(door).toHaveAttribute('aria-checked', 'false');
      await expect(panel).toBeHidden();
      await activate(options);
      await expect(options).toHaveAttribute('aria-expanded', 'true');
      await expect(panel).toBeVisible();
      await expect(panel.getByText(chinese ? '視角選項' : 'View options', { exact: true })).toBeVisible();
      const [panelBounds, optionsBounds, carBounds] = await Promise.all([panel.boundingBox(), options.boundingBox(), preview.boundingBox()]);
      expect(panelBounds.y).toBeGreaterThanOrEqual(optionsBounds.y + optionsBounds.height - 1);
      expect(panelBounds.y).toBeGreaterThanOrEqual(carBounds.y + carBounds.height);
      await options.press('Escape');
      await expect(panel).toBeHidden();
      await expect(options).toBeFocused();
      await activate(options);
      await panel.locator('#garage-lighting').focus();
      await panel.locator('#garage-lighting').press('Escape');
      await expect(panel).toBeHidden();
      await expect(options).toBeFocused();
    });
  });
}
