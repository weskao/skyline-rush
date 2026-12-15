import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../src/wave3-demo-storage.ts';

const cases = [
  { width: 1680, height: 900, locale: 'zh-TW', columns: 6 },
  { width: 390, height: 844, locale: 'en-US', columns: 2, touch: true },
  { width: 844, height: 390, locale: 'zh-TW', columns: 3, touch: true },
  { width: 820, height: 1180, locale: 'en-US', columns: 3, touch: true },
  { width: 884, height: 720, locale: 'en-US', columns: 2, touch: true, fold: true },
];
for (const { width, height, locale, columns, touch, fold } of cases) {
  test.describe(`Trial Collection ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: !!touch, locale, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    test('centers the artwork within compact readable cards', async ({ page }, info) => {
      const checkpoint = createWave3LocalDemo().getCheckpoint();
      const snapshot = { ...checkpoint.snapshot, demoInventory: ['thruster-ion'], equippedPreview: 'thruster-ion' };
      await page.addInitScript(({ key, value, fold }) => {
        localStorage.setItem(key, value);
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false }));
        if (fold) Object.defineProperty(window, 'viewport', { value: { segments: [
          { left: 0, top: 0, width: 430, height: 720 },
          { left: 454, top: 0, width: 430, height: 720 },
        ] } });
      }, { key: WAVE3_DEMO_STORAGE_PREFIX + snapshot.accountId,
        value: encodeWave3DemoCheckpoint({ ...checkpoint, snapshot }, Date.now()), fold });
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'collection');
      if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      const collection = page.locator('[data-wave3-demo-collection]');
      const cards = collection.locator('.collection-item');
      await expect(cards.first()).toBeVisible();
      const splitWords = await collection.locator('.collection-filters button > span:last-child').evaluateAll(labels => labels.flatMap(label => {
        const range = document.createRange();
        const node = label.firstChild;
        return [...label.textContent.matchAll(/[A-Za-z]{2,}/g)].filter(word => {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          return range.getClientRects().length > 1;
        }).map(word => word[0]);
      }));
      expect(splitWords).toEqual([]);
      const selected = cards.filter({ has: page.locator('.collection-equipped') });
      await expect(selected).toHaveCount(1);
      const measure = await cards.evaluateAll(els => els.slice(0, 12).map(card => {
        const box = node => node.getBoundingClientRect();
        const art = card.querySelector('.garage-vfx-art');
        const img = art.querySelector('.artwork-img');
        const name = card.querySelector('.garage-skin-card-name');
        const a = box(art), i = box(img), c = box(card);
        return { x: c.x, right: c.right, y: c.y, width: c.width, height: c.height,
          centeredX: Math.abs(a.x + a.width / 2 - i.x - i.width / 2),
          centeredY: Math.abs(a.y + a.height / 2 - i.y - i.height / 2),
          inside: i.left >= a.left && i.right <= a.right && i.top >= a.top && i.bottom <= a.bottom,
          contentFits: name.scrollWidth <= name.clientWidth + 1 && card.scrollWidth <= card.clientWidth + 1,
        };
      }));
      expect(measure.filter(card => Math.abs(card.y - measure[0].y) < 1).length).toBeGreaterThanOrEqual(columns);
      for (const card of measure) {
        expect(card.width).toBeGreaterThanOrEqual(44);
        expect(card.width).toBeLessThanOrEqual(265);
        expect(card.height).toBeGreaterThanOrEqual(44);
        expect(card.centeredX).toBeLessThanOrEqual(1);
        expect(card.centeredY).toBeLessThanOrEqual(1);
        expect(card.inside).toBe(true);
        expect(card.contentFits).toBe(true);
        if (fold) expect(card.right <= 430 || card.x >= 454, 'card must not cross the hinge').toBe(true);
      }
      await selected.click();
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect(collection.locator('.collection-detail')).toBeVisible();
      if (process.env.MOTORSPORT_VISUAL) {
        await selected.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath(`garage-collection-${width}x${height}.png`) });
      }
    });
  });
}
