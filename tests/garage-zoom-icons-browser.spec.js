import { expect, gotoHome, openGarage, test } from './helpers/test.js';

for (const [width, height, locale] of [[1440, 900, 'en-US'], [390, 844, 'zh-TW'], [844, 390, 'en-US'], [320, 740, 'en-US']]) {
  test.describe(`Garage zoom glyphs ${width}×${height} ${locale}`, () => {
    const touch = width < 900;
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale, reducedMotion: 'reduce' });

    test('the same high-contrast plus and minus fit the live zoom buttons', async ({ page }, info) => {
      await gotoHome(page);
      await openGarage(page, touch ? 'tap' : 'click');
      const studio = page.locator('#garage-studio-open');
      await (touch ? studio.tap() : studio.click());
      const preview = page.locator('#garage-preview');
      await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
      const zoom = ['out', 'in'].map(id => page.locator(`#garage-zoom-${id}`));
      for (const [i, button] of zoom.entries()) {
        await expect(button).toHaveAccessibleName((locale === 'zh-TW' ? ['縮小', '放大'] : ['Zoom out', 'Zoom in'])[i]);
        await expect(button).toBeInViewport({ ratio: .99 });
        const icon = button.locator('img');
        await expect(icon).toHaveAttribute('src', new RegExp(`/zoom-${i ? 'in' : 'out'}@3x[.]webp$`));
        const art = await icon.evaluate(async image => {
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
          let margin = Infinity, opaque = 0, white = 0, neutral = 0;
          for (let p = 0; p < data.length; p += 4) {
            const alpha = data[p + 3];
            if (alpha <= 16) continue;
            const x = (p / 4) % canvas.width, y = Math.floor(p / 4 / canvas.width);
            margin = Math.min(margin, x, y, canvas.width - 1 - x, canvas.height - 1 - y);
            if (alpha < 240) continue;
            opaque++;
            const channels = [data[p], data[p + 1], data[p + 2]];
            if (Math.max(...channels) - Math.min(...channels) <= 34) neutral++;
            if (data[p] >= 228 && data[p + 1] >= 238 && data[p + 2] >= 248) white++;
          }
          const glyph = image.getBoundingClientRect();
          const hit = image.closest('button').getBoundingClientRect();
          return {
            width: canvas.width, height: canvas.height, margin, whiteShare: white / opaque, neutralShare: neutral / opaque,
            upperMark: data[(23 * canvas.width + 30) * 4 + 3],
            lowerMark: data[(38 * canvas.width + 30) * 4 + 3],
            center: data[(30 * canvas.width + 30) * 4 + 3],
            display: [glyph.width, glyph.height], hit: [hit.width, hit.height],
            fits: glyph.left >= hit.left && glyph.right <= hit.right && glyph.top >= hit.top && glyph.bottom <= hit.bottom,
          };
        });
        expect(art).toMatchObject({ width: 72, height: 72, display: [24, 24], fits: true });
        expect(Math.min(...art.hit)).toBeGreaterThanOrEqual(44);
        expect(art.margin).toBeGreaterThanOrEqual(5);
        expect(art.neutralShare).toBeGreaterThan(.99);
        expect(art.whiteShare).toBeGreaterThan(.35);
        expect(art.center).toBeGreaterThan(240);
        if (i === 1) {
          expect(art.upperMark).toBeGreaterThan(240);
          expect(art.lowerMark).toBeGreaterThan(240);
        } else {
          expect(art.upperMark).toBeLessThan(16);
          expect(art.lowerMark).toBeLessThan(16);
        }
      }
      if (process.env.MOTORSPORT_VISUAL) await page.locator('.garage-camera-controls').screenshot({
        path: info.outputPath('garage-zoom.png'), scale: 'css',
      });
      const initial = Number(await preview.getAttribute('data-camera-zoom'));
      await (touch ? zoom[1].tap() : zoom[1].click());
      await expect.poll(async () => Number(await preview.getAttribute('data-camera-zoom'))).toBeLessThan(initial);
      const closer = Number(await preview.getAttribute('data-camera-zoom'));
      await (touch ? zoom[0].tap() : zoom[0].click());
      await expect.poll(async () => Number(await preview.getAttribute('data-camera-zoom'))).toBeGreaterThan(closer);
    });
  });
}
