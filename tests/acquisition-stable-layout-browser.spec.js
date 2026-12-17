import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';

test.use({ keepAcquisitionOpen: true });

const devices = [
  ['desktop', 1440, 900, null], ['portrait', 390, 844, null],
  ['compact portrait', 320, 568, null], ['landscape', 844, 390, null],
  ['tablet', 820, 1180, null], ['book fold', 884, 720, 'vertical'],
  ['tabletop fold', 720, 800, 'horizontal'],
];
for (const [label, width, height, fold] of devices) {
  test.describe(label, () => {
    test.use({ viewport: { width, height }, hasTouch: label !== 'desktop', reducedMotion: 'reduce' });
    test('mixed acquisition rewards retain the same visible frame and action footprint', async ({ page, gameplayURL }, info) => {
      const zh = label === 'desktop' || !!fold;
      await page.goto(gameplayURL + 'tests/fixtures/acquisition-reveal.html' + (zh ? '?zh' : ''));
      await page.evaluate(async ({ fold, width, height }) => {
        if (fold) {
          const pane = document.createElement('dialog');
          pane.id = 'garage-screen'; pane.open = true;
          pane.append(Object.assign(document.createElement('div'), { innerHTML: '<div data-demo-catalog></div>' }));
          document.body.append(pane);
          document.body.dataset.foldAxis = fold;
          const w = fold === 'vertical' ? (width - 24) / 2 : width, h = fold === 'horizontal' ? (height - 24) / 2 : height;
          const x = fold === 'vertical' ? width - w : 0, y = fold === 'horizontal' ? height - h : 0;
          for (const [k, v] of Object.entries({ width: w, height: h, left: x, top: y, right: 0, bottom: 0 }))
            document.documentElement.style.setProperty('--fold-home-' + k, v + 'px');
          for (const side of ['top', 'left', 'right', 'bottom']) document.documentElement.style.setProperty('--fold-gap-' + side, '8px');
        }
        const { presentAcquisition } = await import('/src/acquisition-reveal.ts');
        const named = (en, zh) => ({ en, 'zh-TW': zh });
        presentAcquisition({ id: 'mixed-geometry', items: [
          { id: 'aurora', kind: 'paint', status: 'unlocked', name: named('Aurora', '極光綠'),
            artwork: { src: 'feature-assets/garage-public/paint-cards/aurora@3x.webp', style: 'cover' },
            action: { kind: 'paint', apply: () => true } },
          { id: 'win', kind: 'medal', status: 'earned', name: named('First victory', '首場勝利'),
            description: named('Win your first race', '贏得你的第一場比賽') },
          { id: 'item', kind: 'equipment', status: 'earned', name: named('A longer equipment name for a narrow screen', '離子推進器'),
            artwork: { src: 'feature-assets/garage-vfx-skins/raster/thruster-ion@3x.webp', style: 'icon' },
            action: { kind: 'equip', apply: () => true } },
        ] });
      }, { fold, width, height });
      const dialog = page.locator('#acquisition-reveal');
      const get = () => dialog.evaluate(node => {
        const rect = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; };
        return [node, node.querySelector('.acquisition-hero'), node.querySelector('.acquisition-rewards'), node.querySelector('.acquisition-controls')].map(rect);
      });
      const title = dialog.getByRole('heading');
      await expect(title).toHaveText(zh ? '極光綠' : 'Aurora');
      await expect(dialog.getByRole('button', { name: zh ? '套用車漆' : 'Apply paint' })).toBeInViewport({ ratio: 1 });
      const baseline = await get();
      if (fold === 'vertical') expect(baseline[0].x).toBeGreaterThanOrEqual((width + 24) / 2);
      if (fold === 'horizontal') expect(baseline[0].y).toBeGreaterThanOrEqual((height + 24) / 2);
      if (label === 'desktop') await page.screenshot({ path: info.outputPath('paint.png') });
      for (const name of (zh ? ['首場勝利', '離子推進器', '極光綠'] : ['First victory', 'A longer equipment name for a narrow screen', 'Aurora'])) {
        const tab = dialog.getByRole('button', { name, exact: true });
        await tab[label === 'desktop' ? 'click' : 'tap']();
        await expect(title).toHaveText(name);
        await expect.poll(get).toEqual(baseline);
        await expect(dialog.getByRole('button', { name: zh ? '繼續' : 'Continue' })).toBeInViewport({ ratio: 1 });
        if (name === '首場勝利') {
          await expect(dialog.getByRole('button', { name: '套用車漆' })).toHaveCount(0);
          if (label === 'desktop') await page.screenshot({ path: info.outputPath('medal.png') });
        }
      }
    });
  });
}
