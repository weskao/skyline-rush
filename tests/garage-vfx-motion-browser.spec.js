import { openGarageSection } from './helpers/garage-browser.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';

// Owner, 2026-12-15: an Effects category tab widens sideways to show its label when selected and
// folds back in when deselected (GarageHudTab expandOnSelect); the Info terms box grows out of its
// key and shrinks back on a press outside. Reduced motion changes both at once.

// Only the category widths depend on presented frames. Inspect the terms box's
// actual CSS transition by seeking it, so slow software WebGL cannot skip the samples.
const recordTabs = page => page.evaluate(() => {
  window.__vfxFrames = [];
  const frame = () => {
    window.__vfxFrames.push([...document.querySelectorAll('.garage-vfx-index button')]
      .map(tab => tab.getBoundingClientRect().width));
    if (window.__vfxFrames.length < 40) requestAnimationFrame(frame);
  };
  addEventListener('pointerdown', () => requestAnimationFrame(frame), { capture: true, once: true });
});
const frames = page => page.waitForFunction(() => window.__vfxFrames?.length >= 40 && window.__vfxFrames).then(h => h.jsonValue());
const sampleTerms = terms => terms.evaluate(panel => {
  const content = panel.querySelector('.garage-vfx-terms-content');
  const scale = () => {
    const transform = getComputedStyle(content).transform;
    return new DOMMatrixReadOnly(transform === 'none' ? undefined : transform).a;
  };
  scale(); // Resolve the starting style before the user's press.
  window.__vfxTermsMotion = null;
  const observer = new MutationObserver(() => {
    observer.disconnect();
    scale(); // Resolve the new style to create its CSS transition.
    const transition = content.getAnimations().find(animation => animation.transitionProperty === 'transform');
    if (!transition) {
      window.__vfxTermsMotion = { after: scale(), transition: false };
      return;
    }
    const { duration } = transition.effect.getTiming();
    transition.pause();
    const samples = [0, .5, 1].map(fraction => {
      transition.currentTime = fraction * duration;
      return scale();
    });
    transition.finish();
    window.__vfxTermsMotion = { duration, samples, transition: true };
  });
  observer.observe(panel, { attributes: true, attributeFilter: ['data-open'] });
});
const termsMotion = page => page.waitForFunction(() => window.__vfxTermsMotion).then(handle => handle.jsonValue());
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
      await recordTabs(page);
      await tap(page, pick, touch);
      await expect(pick).toHaveAttribute('aria-current', 'true');
      const opened = (await frames(page)).map(widths => widths[2]);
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
      await sampleTerms(terms);
      await tap(page, info, touch);
      await expect(info).toHaveAttribute('aria-expanded', 'true');
      const grow = await termsMotion(page);
      expect(grow).toMatchObject({ transition: true, duration: 220 });
      expect(grow.samples[0]).toBeCloseTo(.86, 2);
      expect(grow.samples[1]).toBeGreaterThan(grow.samples[0]);
      expect(grow.samples[1]).toBeLessThan(1);
      expect(grow.samples[2]).toBeCloseTo(1, 2);
      await expect(terms).toBeVisible();

      await sampleTerms(terms);
      await tapBlank(page, touch);
      await expect(info).toHaveAttribute('aria-expanded', 'false');
      const shrink = await termsMotion(page);
      expect(shrink).toMatchObject({ transition: true, duration: 150 });
      expect(shrink.samples[0]).toBeCloseTo(1, 2);
      expect(shrink.samples[1]).toBeLessThan(shrink.samples[0]);
      expect(shrink.samples[1]).toBeGreaterThan(.86);
      expect(shrink.samples[2]).toBeCloseTo(.86, 2);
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
    const info = page.locator('#garage-vfx-info'), terms = page.locator('#garage-vfx-terms');
    await sampleTerms(terms);
    await info.tap();
    expect(await termsMotion(page)).toEqual({ after: 1, transition: false });
    await tapBlank(page, true);
    await expect(terms).toBeHidden();
  });
});
