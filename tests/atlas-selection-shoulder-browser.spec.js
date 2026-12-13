import { expect, gotoHome, settled, test } from './helpers/test.js';

async function openAtlas(page, touch) {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
    };
  });
  const activate = touch ? 'tap' : 'click';
  await gotoHome(page);
  await page.locator('#lobby-tracks-toggle')[activate]();
  const atlas = page.locator('#track-chooser');
  await settled(atlas);
  return atlas;
}

for (const [width, height, touch, markWidth] of [
  [1920, 1080, false, 40],
  [1440, 900, false, 40],
  [390, 844, true, 32],
  [844, 390, true, 32],
]) {
  test.describe(`Atlas selection shoulder ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('joins both card edges and centers a high-contrast check without adding a control', async ({ page }, info) => {
      const activate = touch ? 'tap' : 'click';
      const atlas = await openAtlas(page, touch);
      const card = atlas.locator('[data-track="neon"]');
      await card[activate]();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      const badge = card.locator('.track-selection-mark');
      await expect(atlas.locator('.track-selection-mark:visible')).toHaveCount(1);
      await expect(badge).toHaveAttribute('aria-hidden', 'true');
      await expect(badge).toHaveCSS('pointer-events', 'none');
      const geometry = await badge.evaluate(el => {
        const card = el.parentElement.getBoundingClientRect();
        const shoulder = el.getBoundingClientRect();
        const svg = el.querySelector('svg');
        const shape = svg.querySelector('path').getBBox();
        const center = new DOMPoint(shape.x + shape.width / 2, shape.y + shape.height / 2)
          .matrixTransform(svg.getScreenCTM());
        return {
          width: shoulder.width, top: shoulder.top - card.top, right: card.right - shoulder.right,
          dx: center.x - shoulder.x - shoulder.width / 2,
          dy: center.y - shoulder.y - shoulder.height / 2,
          hit: el.parentElement.contains(document.elementFromPoint(center.x, center.y)),
        };
      });
      expect(geometry.width).toBeCloseTo(markWidth, 0);
      expect(geometry.top).toBeGreaterThanOrEqual(0);
      expect(geometry.top).toBeLessThanOrEqual(1.1); // no photo gap, only the native button border
      expect(geometry.right).toBeGreaterThanOrEqual(0);
      expect(geometry.right).toBeLessThanOrEqual(1.1);
      expect(Math.abs(geometry.dx)).toBeLessThan(.6);
      expect(Math.abs(geometry.dy)).toBeLessThan(.6);
      expect(geometry.hit).toBe(true);
      const contrast = await badge.evaluate(el => {
        const s = getComputedStyle(el);
        const luminance = rgb => rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => x / 255)
          .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
          .reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
        const ink = luminance(s.color);
        return Math.min(...Array.from(s.backgroundImage.matchAll(/rgb\([^)]+\)/g), ([color]) => {
          const surface = luminance(color);
          return (Math.max(ink, surface) + .05) / (Math.min(ink, surface) + .05);
        }));
      });
      expect(Number.isFinite(contrast)).toBe(true);
      expect(contrast).toBeGreaterThan(4.5);
      await expect(atlas.locator('[data-track="coast"]')).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');
      await expect(atlas.locator('#track-choose-confirm')).toBeInViewport();
      if (process.env.MOTORSPORT_VISUAL) {
        await card.screenshot({ path: info.outputPath('atlas-selection-shoulder.png'), animations: 'disabled', scale: 'css' });
      }
      await page.emulateMedia({ forcedColors: 'active' });
      await expect(badge).toHaveCSS('forced-color-adjust', 'none');
      await expect(badge.locator('svg')).toHaveCSS('animation-name', 'none');
      await expect(badge.locator('svg')).toBeVisible();
    });
  });
}

for (const touch of [false, true]) {
  test.describe(touch ? 'Atlas tap rim replay' : 'Atlas keyboard rim replay', () => {
    test.use({ viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });

    test('each explicit staging replays once and honors both motion settings', async ({ page }) => {
      const atlas = await openAtlas(page, touch);
      const card = atlas.locator('[data-track="neon"]');
      const original = atlas.locator('[data-track="coast"]');
      const motion = (target = card) => target.evaluate((node, isTouch) => {
        const style = getComputedStyle(node, isTouch ? null : '::before');
        return [style.animationName, style.animationIterationCount];
      }, touch);
      const name = touch ? 'atlas-selected-compact-rim' : 'atlas-selected-rim';
      const activate = () => touch ? card.tap() : card.press('Enter');

      expect((await motion(original))[0]).toBe('none');
      await activate();
      await expect(card).toHaveAttribute('data-track-rim', 'a');
      expect(await motion()).toEqual([name, '1']);
      await activate();
      await expect(card).toHaveAttribute('data-track-rim', 'b');
      expect(await motion()).toEqual([name + '-repeat', '1']);
      await expect(original).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');

      await page.evaluate(() => document.body.dataset.vfxEnabled = 'false');
      await activate();
      expect((await motion())[0]).toBe('none');
      await page.evaluate(() => {
        document.body.dataset.vfxEnabled = 'true';
        document.body.classList.add('vfx-comfort');
      });
      await activate();
      expect((await motion())[0]).toBe('none');
      await page.evaluate(() => document.body.classList.remove('vfx-comfort'));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await activate();
      expect((await motion())[0]).toBe('none');
      await expect(card.locator('.track-selection-mark')).toBeVisible();
    });
  });
}
