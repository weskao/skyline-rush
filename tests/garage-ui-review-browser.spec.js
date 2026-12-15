import { openGarageSection, openViewOptions } from './helpers/garage-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, openGarage, settled, test } from './helpers/test.js';

// Review captures for the Garage and Trial Shop UI pass. They render the real game (DOM + WebGL) at the
// viewports the UI brief names, in both shipped locales, and write PNGs and one WebM per run for a human
// review. Opt-in: GARAGE_UI_REVIEW=1 (the garage-ui-review workflow sets it); the regular suite skips them.
const REVIEW = process.env.GARAGE_UI_REVIEW === '1';
const LOCALES = (process.env.GARAGE_UI_REVIEW_LOCALES || 'en-US,zh-TW').split(',');

const HINGE = 24;
const VIEWPORTS = [
  { id: '320x740', width: 320, height: 740, touch: true },
  { id: '390x844', width: 390, height: 844, touch: true },
  { id: '568x320', width: 568, height: 320, touch: true },
  { id: '844x390', width: 844, height: 390, touch: true },
  { id: '820x1180', width: 820, height: 1180, touch: true },
  { id: '1180x820', width: 1180, height: 820, touch: true },
  { id: '1440x900', width: 1440, height: 900, touch: false },
  { id: 'fold-884x720', width: 884, height: 720, touch: true, segments: [
    { left: 0, top: 0, width: (884 - HINGE) / 2, height: 720 },
    { left: (884 + HINGE) / 2, top: 0, width: (884 - HINGE) / 2, height: 720 },
  ] },
];

// Video is a worker-level option, so it is set once for the whole file.
test.use({ video: REVIEW ? 'on' : 'off' });

const shot = (page, info, name) => page.screenshot({ path: info.outputPath(`garage-ui-review-${name}.png`), animations: 'disabled' });

for (const locale of LOCALES) for (const viewport of VIEWPORTS) {
  test.describe(`Garage UI review ${viewport.id} ${locale}`, () => {
    test.skip(!REVIEW, 'Review captures run only in the garage-ui-review workflow');
    test.use({
      viewport: { width: viewport.width, height: viewport.height }, locale, hasTouch: viewport.touch,
      isMobile: viewport.touch && viewport.width < 900, deviceScaleFactor: 1,
    });

    test('captures Garage, Studio and Trial Shop', async ({ page }, info) => {
      test.setTimeout(ciTimeout(240_000));
      if (viewport.segments) await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { value: { segments } }), viewport.segments);
      // Software GL in CI would otherwise pick low quality, which shows still effects; capture what phones show.
      await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false })));
      await gotoHome(page);
      await openGarage(page);
      const garage = page.locator('#garage-screen');
      const name = part => `${viewport.id}-${locale}-${part}`;
      await expect(garage.locator('#garage-preview')).toBeVisible();
      await page.waitForTimeout(1500);
      await shot(page, info, name('1-cars'));

      // The longest English car name drives the card and plate layout.
      const longest = garage.locator('.garage-car-options [data-car="cyan-widebody-gt"]');
      await longest.scrollIntoViewIfNeeded();
      // Hold the car's GLB so the loading wireframe stays on screen long enough to capture its scan.
      let release;
      const held = new Promise(resolve => { release = resolve; });
      const carFile = /\/models\/cars\/cyan-widebody-gt\/cyan-widebody-gt(?:-low)?\.glb$/;
      await page.route(carFile, async route => { await held; await route.continue(); });
      try {
        await longest.click();
        const loading = await expect(page.locator('#world')).toHaveAttribute('data-garage-car-arrival', 'loading', { timeout: ciTimeout(3_000) })
          .then(() => true, () => false);
        await page.waitForTimeout(400);
        await shot(page, info, name('2-car-switch-loading'));
        if (loading) {
          await page.waitForTimeout(700);
          await shot(page, info, name('2b-car-switch-loading-scan'));
        }
      } finally {
        release(); // the held request continues; the route stays, as the car is not downloaded again
      }
      await page.waitForTimeout(2500);
      await shot(page, info, name('3-car-switched'));

      const studio = garage.locator('#garage-studio-open');
      if (await studio.isVisible()) {
        await studio.click();
        await expect(garage).toHaveAttribute('data-page', 'studio');
        await page.waitForTimeout(1500);
        await shot(page, info, name('4-studio'));
        const zoomIn = garage.locator('#garage-zoom-in');
        if (await zoomIn.isVisible()) {
          for (let i = 0; i < 3; i++) await zoomIn.click();
          await page.waitForTimeout(900);
          await shot(page, info, name('5-studio-zoomed'));
        }
        if (await garage.locator('#garage-view-options-toggle').isVisible()) {
          await openViewOptions(page);
          await page.waitForTimeout(300);
          await shot(page, info, name('5b-studio-view-options'));
        }
        const back = garage.locator('#garage-studio-back');
        if (await back.isVisible()) await back.click();
      }

      for (const [index, section] of [['6', 'paints'], ['6b', 'effects'], ['7', 'store'], ['8', 'collection']]) {
        const tab = page.locator(`[data-garage-section="${section}"]`);
        if (!(await tab.isVisible())) continue;
        await openGarageSection(page, section);
        await page.waitForTimeout(900);
        await shot(page, info, name(`${index}-${section}`));
        if (section !== 'effects') continue;
        // The pinned category bar and the dense thruster cards, after a jump down the catalog.
        const thruster = garage.locator('.garage-vfx-index [aria-controls="garage-vfx-heading-thruster"]');
        if (await thruster.isVisible()) {
          await thruster.click();
          await page.waitForTimeout(500);
          await shot(page, info, name('6c-effects-thruster'));
        }
      }

      // Overlap and overflow summary, written next to the PNGs for the review.
      const report = await garage.evaluate(root => {
        const visible = [...root.querySelectorAll('button, [role="button"], a')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        });
        const small = visible.map(el => ({ label: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), ...el.getBoundingClientRect().toJSON() }))
          .filter(box => box.width < 44 || box.height < 44).map(({ label, width, height }) => ({ label, width, height }));
        return { buttons: visible.length, small, overflowX: root.scrollWidth - root.clientWidth };
      });
      await info.attach('garage-ui-review-report', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
      const { writeFileSync } = await import('node:fs');
      writeFileSync(info.outputPath(`garage-ui-review-${name('report')}.json`), JSON.stringify(report, null, 2));
      await settled(garage);
    });
  });
}
