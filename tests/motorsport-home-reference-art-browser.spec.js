import { test, expect, gotoHome, markStartupSeen, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const namedViewports = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, locale: 'en-US' },
  { name: 'phone-portrait', viewport: { width: 390, height: 844 }, locale: 'zh-TW' },
  { name: 'phone-small', viewport: { width: 320, height: 568 }, locale: 'en-US' },
  { name: 'phone-landscape', viewport: { width: 844, height: 390 }, locale: 'en-US' },
  { name: 'tablet-portrait', viewport: { width: 820, height: 1180 }, locale: 'zh-TW' },
  { name: 'tablet-landscape', viewport: { width: 1180, height: 820 }, locale: 'en-US' },
  {
    name: 'fold-book', viewport: { width: 844, height: 390 }, locale: 'zh-TW', axis: 'vertical',
    panes: [{ left: 0, top: 0, width: 412, height: 390 }, { left: 432, top: 0, width: 412, height: 390 }],
  },
  {
    name: 'fold-tabletop', viewport: { width: 600, height: 900 }, locale: 'en-US', axis: 'horizontal',
    panes: [{ left: 0, top: 0, width: 600, height: 435 }, { left: 0, top: 465, width: 600, height: 435 }],
  },
];

async function artwork(locator, filename) {
  return locator.evaluate(async (control, file) => {
    const css = [getComputedStyle(control), getComputedStyle(control, '::before')]
      .find(layer => layer.backgroundImage.includes(file));
    const url = [...(css?.backgroundImage ?? '').matchAll(/url\("([^"]+)"\)/g)].find(match => match[1].endsWith(file))?.[1];
    if (!url) return null;
    const img = new Image();
    img.src = url;
    await img.decode();
    return { native: [img.naturalWidth, img.naturalHeight], displayed: css.backgroundSize.includes('144px 48px') };
  }, filename);
}

for (const { name, viewport, locale, axis, panes } of namedViewports) {
  test.describe(name, () => {
    test.use({ viewport, locale, hasTouch: name !== 'desktop', reducedMotion: 'reduce' });

    test('reference finish preserves playable Home controls and native 3x artwork', async ({ page }, info) => {
      test.setTimeout(ciTimeout(85_000));
      if (panes) await page.addInitScript(segments => {
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      }, panes);
      await markStartupSeen(page);
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-sound', 'off');
      });
      await gotoHome(page);
      await waitForWorldFrame(page);
      if (axis) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', axis);
      const start = page.locator('#start-button');
      const filename = name + '.png';
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(filename), animations: 'disabled', scale: 'css' });
      await expect(start).toBeInViewport({ ratio: 1 });
      await expect(start).toBeEnabled();
      const box = await start.boundingBox();
      if (panes) expect(panes.some(pane => box.x >= pane.left - 1 && box.y >= pane.top - 1 &&
        box.x + box.width <= pane.left + pane.width + 1 && box.y + box.height <= pane.top + pane.height + 1)).toBe(true);
      expect(box.height).toBeGreaterThanOrEqual(44);
      if (name === 'fold-book') {
        const version = page.locator('#whats-new-open');
        await expect(version).toBeInViewport();
        const versionBox = await version.boundingBox();
        expect(panes.some(pane => versionBox.x >= pane.left - 1 &&
          versionBox.x + versionBox.width <= pane.left + pane.width + 1), 'the version entry does not straddle the hinge').toBe(true);
        const clear = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x ||
          a.y + a.height <= b.y || b.y + b.height <= a.y;
        const shortcuts = await page.locator('#intro :is(.garage-button, .history-button, .practice-button)').all();
        for (const control of [start, ...shortcuts]) expect(clear(versionBox, await control.boundingBox())).toBe(true);
      }
      const checkerInlay = await start.evaluate(el =>
        getComputedStyle(el, '::after').backgroundImage.includes('repeating-conic-gradient('));
      expect(checkerInlay, 'every viewport uses the same Start checker inlay').toBe(true);
      expect(await start.evaluate(el => {
        const box = el.getBoundingClientRect(), cs = getComputedStyle(el, '::before');
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) &&
          cs.clipPath.startsWith('polygon(') && cs.pointerEvents === 'none';
      })).toBe(true);
      for (const [selector, asset] of [['#lobby-modes-toggle','mode-checkered@3x.webp'], ['#daily-card','daily-grid@3x.webp']]) {
        const element = page.locator(selector);
        if (!(await element.isVisible())) continue;
        expect(await artwork(element, asset), selector).toEqual({ native: [432, 144], displayed: true });
      }
      if (name === 'phone-portrait') {
        const mode = page.locator('#lobby-modes-toggle');
        const paint = await mode.evaluate(control => {
          const css = getComputedStyle(control);
          const photo = getComputedStyle(control, '::before');
          return { gradients: [...css.backgroundImage.matchAll(/linear-gradient/g)].length,
            normalBlend: css.backgroundBlendMode === 'normal', art: photo.backgroundImage.includes('mode-checkered@3x.webp'),
            softEdges: photo.maskImage.startsWith('linear-gradient'), decorative: photo.pointerEvents === 'none' };
        });
        expect(paint).toEqual({ gradients: 1, normalBlend: true, art: true, softEdges: true, decorative: true });
        await mode.click();
        await expect(mode).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press('Escape');
        await expect(mode).toHaveAttribute('aria-expanded', 'false');
      }
      const family = await page.locator('#intro').evaluate(intro => {
        const elements = [...intro.querySelectorAll('.intro-actions :is(.garage-button, .history-button, .practice-button)')];
        const skin = elements.map(button => {
          const state = getComputedStyle(button);
          return { rim: state.borderTopColor, radius: state.borderRadius, face: state.backgroundImage,
            inline: Math.round(button.getBoundingClientRect().width) };
        });
        return { skin, hasSharedPaint: getComputedStyle(intro).getPropertyValue('--home-action-steel').trim().startsWith('linear-gradient') };
      });
      expect(family.hasSharedPaint).toBe(true);
      expect(family.skin).toHaveLength(3);
      for (const action of await page.locator('#intro .intro-actions :is(.garage-button, .history-button, .practice-button)').all()) {
        const glyph = action.locator('.lobby-action-art');
        const label = action.locator('[data-i18n]');
        await expect.poll(() => glyph.evaluate(el => el.naturalWidth)).toBe(72);
        const [buttonBox, glyphBox, labelBox] = await Promise.all([action.boundingBox(), glyph.boundingBox(), label.boundingBox()]);
        expect(buttonBox.height).toBeGreaterThanOrEqual(44);
        expect(glyphBox.height).toBeGreaterThanOrEqual(16);
        expect(glyphBox.height).toBeLessThanOrEqual(24);
        expect(glyphBox.y + glyphBox.height, 'icon is above the label').toBeLessThanOrEqual(labelBox.y + 1);
        expect(Math.abs(glyphBox.x + glyphBox.width / 2 - (buttonBox.x + buttonBox.width / 2))).toBeLessThanOrEqual(2);
        expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(buttonBox.y + buttonBox.height - 2);
      }
      for (const { rim, radius, face, inline } of family.skin) {
        expect([rim, radius, face]).toEqual([family.skin[0].rim, family.skin[0].radius, family.skin[0].face]);
        if (inline) expect(inline).toBeGreaterThanOrEqual(44);
      }
      const glass = await page.locator('#intro').evaluate(intro => {
        const supported = CSS.supports('backdrop-filter', 'blur(5px)') || CSS.supports('-webkit-backdrop-filter', 'blur(5px)');
        const faces = [...intro.querySelectorAll('.lobby-race-heading, #lobby-modes-toggle, #daily-card, .intro-actions :is(.garage-button, .history-button, .practice-button)')];
        return {
          supported,
          faces: faces.filter(face => face.getClientRects().length).map(face => [face.id || face.className, getComputedStyle(face).backdropFilter]),
          badge: intro.querySelector('#garage-button .garage-new-tag')?.textContent.trim(),
          start: getComputedStyle(intro.querySelector('#start-button')).backdropFilter,
        };
      });
      expect(glass.badge).toBe('NEW');
      await expect(page.locator('#garage-button .garage-new-tag')).toBeVisible();
      expect(glass.start).toBe('none');
      if (glass.supported) {
        expect(glass.faces.length).toBeGreaterThanOrEqual(5);
        for (const [face, filter] of glass.faces) expect(filter, face).toContain('blur(5px)');
        expect(family.skin[0].face).toMatch(/rgba?\([^)]*(?:0\.\d+)[^)]*\)/);
      }
      if (name === 'desktop' || name === 'phone-portrait') {
        const media = await page.context().newCDPSession(page);
        await media.send('Emulation.setEmulatedMedia', { features: [
          { name: 'prefers-reduced-transparency', value: 'reduce' },
          { name: 'prefers-reduced-motion', value: 'reduce' },
        ] });
        expect(await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)).toBe(true);
        const fallback = page.locator('#garage-button');
        await expect(fallback).toHaveCSS('backdrop-filter', 'none');
        await expect(fallback.locator('.garage-new-tag')).toBeVisible();
        await media.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      }
      if (name === 'desktop') {
        const actionFaces = [
          ['#lobby-tracks-toggle', '.lobby-race-heading'],
          ['#lobby-modes-toggle', '#lobby-modes-toggle'],
          ['#garage-button', '#garage-button'],
          ['#intro .history-button', '#intro .history-button'],
          ['#practice-button', '#practice-button'],
          ['#daily-card-open', '#daily-card'],
        ];
        for (const [action, face] of actionFaces) {
          const button = page.locator(action);
          const skin = page.locator(face);
          const before = await button.boundingBox();
          const resting = await skin.evaluate(el => getComputedStyle(el).boxShadow);
          await button.hover();
          await expect.poll(() => skin.evaluate(el => getComputedStyle(el).boxShadow), { message: action }).not.toBe(resting);
          expect(await button.boundingBox(), action + ' keeps its hit area').toEqual(before);
          await page.mouse.move(viewport.width / 2, viewport.height / 2);
        }
        const startBox = await start.boundingBox();
        await start.hover();
        await expect.poll(() => start.evaluate(el => getComputedStyle(el, '::after').filter)).toContain('brightness');
        expect(await start.boundingBox()).toEqual(startBox);
        await page.mouse.move(viewport.width / 2, viewport.height / 2);
      }
      await start.focus();
      await expect(start).toBeFocused();
      if (name === 'desktop' || name === 'phone-portrait') {
        await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
        await expect(start).toBeVisible();
        expect(await start.evaluate(el => getComputedStyle(el, '::before').clipPath)).toBe('none');
        await expect(start).toBeFocused();
      }
    });
  });
}
