import { expect, gotoHome, openGarage, settled, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const cases = [
  ['narrow phone', 320, 740, 'en', true], ['narrow phone', 320, 740, 'zh-TW', true],
  ['phone', 390, 844, 'en', true], ['phone', 390, 844, 'zh-TW', true],
  ['phone', 375, 812, 'en', true], ['phone', 375, 812, 'zh-TW', true],
  ['phone', 414, 896, 'en', true], ['phone', 414, 896, 'zh-TW', true],
  ['short phone', 568, 320, 'en', true], ['car rail 800', 800, 390, 'en', true],
  ['car rail 844', 844, 390, 'zh-TW', true], ['ultrashort', 756, 265, 'en', true],
  ['tablet portrait', 820, 1180, 'en', true], ['tablet landscape', 1180, 820, 'zh-TW', true],
  ['split window', 430, 840, 'en', false], ['desktop', 1440, 900, 'en', false],
  ['book fold', 884, 720, 'zh-TW', true, 'vertical'], ['tabletop fold', 390, 844, 'en', true, 'horizontal'],
];

async function verifyDock(nav, variant, keepWords = false) {
  const metrics = await nav.locator('button:visible').evaluateAll(buttons => buttons.map(button => {
    const face = button.getBoundingClientRect();
    const label = button.querySelector('.garage-section-label');
    const art = button.querySelector('.garage-section-icon').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(label);
    const text = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0);
    const labelText = label.firstChild;
    const brokenWords = labelText?.nodeType === Node.TEXT_NODE ? [...labelText.textContent.matchAll(/[A-Za-z]{2,}/g)]
      .filter(word => {
        range.setStart(labelText, word.index);
        range.setEnd(labelText, word.index + word[0].length);
        return [...range.getClientRects()].filter(r => r.width > 0).length > 1;
      }).map(word => word[0]) : [];
    const paint = getComputedStyle(button, '::after');
    const clip = paint.clipPath.match(/^polygon\(([\d.]+)px/);
    const slant = clip ? Number(clip[1]) : 0;
    const inset = Number.parseFloat(paint.top) || 0;
    const h = Math.max(1, face.height - 2 * inset);
    const minClearance = Math.min(...text.map(r => Math.min(
      r.left - face.left - inset - slant * (face.bottom - inset - r.top) / h,
      face.right - inset - r.right - slant * (r.bottom - face.top - inset) / h,
    )));
    const center = document.elementFromPoint(face.x + face.width / 2, face.y + face.height / 2);
    return {
      name: button.getAttribute('aria-label'), text: label.textContent.trim(), brokenWords,
      width: face.width, height: face.height, lines: text.length, minClearance,
      fitsVertically: text.every(r => r.top >= face.top + 2 && r.bottom <= face.bottom - 2),
      artGap: Math.min(...text.map(r => Math.max(art.top - r.bottom, r.top - art.bottom, art.left - r.right, r.left - art.right))),
      hit: button.contains(center),
    };
  }));
  expect(metrics.length).toBeGreaterThanOrEqual(5);
  for (const m of metrics) {
    const label = `${variant}: ${m.name} (${m.lines} lines)`;
    expect.soft(m.width, label).toBeGreaterThanOrEqual(43.99);
    expect.soft(m.height, label).toBeGreaterThanOrEqual(43.99);
    expect.soft(m.lines, label).toBeGreaterThan(0);
    expect.soft(m.minClearance, label).toBeGreaterThanOrEqual(.75);
    expect.soft(m.artGap, label).toBeGreaterThanOrEqual(-.01);
    expect.soft(m, label).toMatchObject({ fitsVertically: true, hit: true });
    if (variant !== 'expanded text') expect.soft(m.text, label).toBe(m.name);
    if (keepWords) expect.soft(m.brokenWords, label).toEqual([]);
  }
}

for (const [device, width, height, locale, hasTouch, fold] of cases) {
  test.describe(`Garage tab RWD: ${device} ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch, locale, reducedMotion: 'reduce' });
    test('complete labels remain inside the painted face in Garage and Inspect', async ({ page }, info) => {
      test.setTimeout(ciTimeout(160000));
      await page.addInitScript(({ locale, fold }) => {
        localStorage.setItem('skyline-rush-locale', locale);
        if (!fold) return;
        const segments = fold === 'vertical'
          ? [{ left: 0, top: 0, width: 430, height: 720 }, { left: 454, top: 0, width: 430, height: 720 }]
          : [{ left: 0, top: 0, width: 390, height: 410 }, { left: 0, top: 434, width: 390, height: 410 }];
        Object.defineProperty(window, 'viewport', { value: { segments } });
      }, { locale, fold });
      await gotoHome(page);
      if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', fold);
      const action = hasTouch ? 'tap' : 'click';
      await openGarage(page, action);
      const garage = page.locator('#garage-screen');
      const dock = garage.locator('.garage-section-nav');
      await page.evaluate(() => document.fonts.ready);
      await verifyDock(dock, 'Garage', device === 'phone');
      await garage.locator('#garage-studio-open')[action]();
      await expect(garage).toHaveAttribute('data-page', 'studio');
      await settled(dock);
      await verifyDock(dock, 'Inspect', device === 'phone');
      if (process.env.GARAGE_RWD_CAPTURE && device === 'car rail 800') {
        const cdp = await page.context().newCDPSession(page);
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
        const { writeFile } = await import('node:fs/promises');
        await writeFile(process.env.GARAGE_RWD_CAPTURE, Buffer.from(data, 'base64'));
      }
      if (device === 'car rail 800' || device === 'split window') {
        await page.addStyleTag({ content: '#garage-screen .garage-section-label { font-size: 1.25em; }' });
        const labels = dock.locator('.garage-section-label');
        await labels.evaluateAll(list => { for (const label of list) label.textContent += ' Extraübertragung'; });
        await verifyDock(dock, 'expanded text');
      }
      if (device === 'desktop') {
        const paints = dock.locator('[data-garage-section="paints"]');
        await paints.focus();
        await expect(paints).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(paints).toHaveAttribute('aria-pressed', 'true');
      }
    });
  });
}
