import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

// Owner, 2026-12-15: an Effects category tab widens sideways to show its label when selected and
// folds back in when deselected (GarageHudTab expandOnSelect); the Info terms box grows out of its
// key and shrinks back on a press outside. Reduced motion changes both at once.

// Records, per frame from the press, the width of every tab and the terms box's scale.
const record = page => page.evaluate(() => {
  window.__vfxFrames = [];
  const frame = () => {
    const tabs = [...document.querySelectorAll('.garage-vfx-index button')].map(tab => tab.getBoundingClientRect().width);
    const terms = document.querySelector('#garage-vfx-terms');
    const content = terms?.querySelector('.garage-vfx-terms-content');
    const shown = content && getComputedStyle(terms).visibility === 'visible';
    const transform = shown ? getComputedStyle(content).transform : 'none';
    const scale = shown ? new DOMMatrixReadOnly(transform === 'none' ? undefined : transform).a : 0;
    window.__vfxFrames.push({ tabs, scale });
    if (window.__vfxFrames.length < 40) requestAnimationFrame(frame);
  };
  addEventListener('pointerdown', () => requestAnimationFrame(frame), { capture: true, once: true });
});
const frames = page => page.waitForFunction(() => window.__vfxFrames?.length >= 40 && window.__vfxFrames).then(h => h.jsonValue());
const tap = (page, locator, touch) => touch ? locator.tap() : locator.click();
// A blank point: the catalog's own grid gap beside the toolbar, which no control covers.
async function tapBlank(page, touch) {
  const point = await page.locator('.garage-vfx-catalog').evaluate(catalog => {
    const box = catalog.getBoundingClientRect(), bar = catalog.querySelector('.garage-vfx-toolbar').getBoundingClientRect();
    for (let y = bar.bottom + 2; y < Math.min(box.bottom, innerHeight) - 2; y += 4) for (const x of [box.left + 3, box.right - 3]) {
      const hit = document.elementFromPoint(x, y);
      if (hit && !hit.closest('button, a, input, [role="button"], #garage-vfx-terms')) return { x, y };
    }
    return null;
  });
  expect(point, 'a blank point outside the terms box').toBeTruthy();
  if (touch) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
}

for (const [width, height, touch] of [[390, 844, true], [884, 720, true], [1440, 900, false]]) {
  test.describe(`Effects motion ${width}×${height}`, () => {
    test.use({ hasTouch: touch, viewport: { width, height }, reducedMotion: 'no-preference', lowGraphics: false });
    test('a selected tab widens smoothly and the terms box grows, then shrinks on an outside press', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'effects');
      await expect(page.locator('body')).not.toHaveAttribute('data-vfx-enabled', 'false');
      const tabs = page.locator('.garage-vfx-index button');
      await expect(tabs).toHaveCount(5);
      const widths = () => tabs.evaluateAll(all => all.map(tab => tab.getBoundingClientRect().width));
      const before = await widths();
      const pick = tabs.nth(2);
      await record(page);
      await tap(page, pick, touch);
      await expect(pick).toHaveAttribute('aria-current', 'true');
      const opened = (await frames(page)).map(f => f.tabs[2]);
      const after = await widths();
      const labelled = await pick.locator('.garage-hud-tab-label-text').evaluate(label => label.getBoundingClientRect().width);
      if (after[2] > before[2] + 4) {
        // The label had room to open: it passes through in-between widths instead of jumping.
        expect(opened.some(w => w > before[2] + 2 && w < after[2] - 2), `in-between widths ${opened}`).toBe(true);
        expect(labelled).toBeGreaterThan(8);
      } else {
        // Every label already shows (wide) or none can (narrowest): selection must not move the bar.
        expect(after.map(Math.round)).toEqual(before.map(Math.round));
      }

      const info = page.locator('#garage-vfx-info'), terms = page.locator('#garage-vfx-terms');
      await record(page);
      await tap(page, info, touch);
      await expect(info).toHaveAttribute('aria-expanded', 'true');
      const grow = (await frames(page)).map(f => f.scale).filter(Boolean);
      // Require several intermediate scale values.
      expect(grow.filter(s => s < .98).length, `growing scales ${grow}`).toBeGreaterThanOrEqual(3);
      expect(grow.at(-1)).toBeCloseTo(1, 2);
      await expect(terms).toBeVisible();

      await record(page);
      await tapBlank(page, touch);
      await expect(info).toHaveAttribute('aria-expanded', 'false');
      const shrink = (await frames(page)).map(f => f.scale);
      expect(shrink.some(s => s > 0 && s < .95), `shrinking scales ${shrink}`).toBe(true);
      await expect(terms).toBeHidden();
      await expect(pick, 'an outside press changes no category').toHaveAttribute('aria-current', 'true');
    });
  });
}

test.describe('Effects motion under reduced motion', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  test('the label and the terms box change at once', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'effects');
    const pick = page.locator('.garage-vfx-index button').nth(2);
    await pick.tap();
    await expect(pick).toHaveAttribute('aria-current', 'true');
    expect(await pick.locator('.garage-hud-tab-label').evaluate(label => getComputedStyle(label).transitionDuration))
      .toMatch(/^0s/); // settled: computed style, not a transition in flight
    const info = page.locator('#garage-vfx-info');
    await record(page);
    await info.tap();
    const scales = (await frames(page)).map(f => f.scale).filter(Boolean);
    expect(scales.length).toBeGreaterThan(0);
    expect(scales.every(s => Math.abs(s - 1) < .01), `scales ${scales}`).toBe(true);
    await tapBlank(page, true);
    await expect(page.locator('#garage-vfx-terms')).toBeHidden();
  });
});
