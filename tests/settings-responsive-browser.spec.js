import { expect, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { openSettingsSection } from './helpers/settings-browser.js';

const layouts = [
  ['desktop', 1440, 900],
  ['portrait', 390, 844],
  ['landscape', 844, 390],
  ['fold-book', 844, 390, [{ left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }]],
  ['fold-tabletop', 600, 900, [{ left: 0, top: 0, width: 600, height: 430 }, { left: 0, top: 460, width: 600, height: 440 }]],
];

for (const [name, width, height, segments] of layouts) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: name !== 'desktop', isMobile: name !== 'desktop',
      locale: name === 'portrait' || name === 'fold-tabletop' ? 'zh-TW' : 'en-US', reducedMotion: 'reduce' });
    test('settings reach every section without crossing the viewport or the hinge', async ({ page }, info) => {
      await page.addInitScript(segments => {
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      }, segments);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const gear = page.locator('#settings-button');
      await expect(gear).toBeVisible();
      for (const selector of ['#assist-button', '#airflow-toggle', '#controls-button', '#settings-language'])
        await expect(page.locator(selector)).toBeHidden();
      if (name === 'portrait' || name === 'fold-book') {
        await page.locator('#lobby-tracks-toggle').click();
        const card = page.locator('[data-track="coast"]');
        await expect(card).toBeVisible();
        await expect(card.locator('.track-preview')).toHaveCSS('position', 'absolute');
        await expect(card.locator('.track-route-map')).toHaveCSS('position', 'relative');
        await page.locator('#track-choose-close').click();
      }
      await openSettingsSection(page, 'display');
      const dialog = page.locator('#settings-panel');
      const airflow = dialog.locator('#airflow-toggle');
      await expect(airflow).toHaveCSS('background-color', 'rgb(21, 43, 64)');
      await expect(airflow).toHaveCSS('color', 'rgb(239, 247, 250)');
      const rect = await dialog.boundingBox();
      const panes = segments || [{ left: 0, top: 0, width, height }];
      expect(panes.some(pane => rect.x >= pane.left && rect.y >= pane.top &&
        rect.x + rect.width <= pane.left + pane.width && rect.y + rect.height <= pane.top + pane.height)).toBe(true);
      const overflow = await dialog.locator('.settings-content').evaluate(el => ({
        x: el.scrollWidth > el.clientWidth,
        y: el.scrollHeight > el.clientHeight,
      }));
      expect(overflow).toEqual({ x: false, y: true });
      if (process.env.UI_OVERHAUL_SHOTS) await page.screenshot({ path: info.outputPath('settings.png'), timeout: ciTimeout(12000) });
      await openSettingsSection(page, 'driving');
      await expect(dialog.locator('#controls-panel')).toBeVisible();
      await openSettingsSection(page, 'audio');
      await expect(dialog.locator('#mute-all')).toBeVisible();
      await openSettingsSection(page, 'language');
      const language = dialog.locator('#locale-select + .custom-select > button');
      await language.click();
      await expect(language).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(language).toHaveAttribute('aria-expanded', 'false');
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(gear).toBeFocused();
    });
  });
}

async function expectToolbarArt(button, name, size) {
  const art = button.locator('.toolbar-artwork > img');
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute('src', new RegExp(`/${name}@3x\\.webp$`));
  expect(await art.evaluate(async img => {
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const frame = img.getBoundingClientRect();
    const buttonFrame = img.closest('button').getBoundingClientRect();
    return {
      pixels: [img.naturalWidth, img.naturalHeight],
      css: [img.offsetWidth, img.offsetHeight],
      transparentCorners: [[0, 0], [canvas.width - 1, 0], [0, canvas.height - 1], [canvas.width - 1, canvas.height - 1]]
        .every(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] === 0),
      inside: frame.left >= buttonFrame.left && frame.right <= buttonFrame.right &&
        frame.top >= buttonFrame.top && frame.bottom <= buttonFrame.bottom,
    };
  })).toEqual({ pixels: [size * 3, size * 3], css: [size, size], transparentCorners: true, inside: true });
}

for (const [width, height] of [[1366, 768], [390, 844], [844, 390], [820, 1180]]) {
  test.describe(`toolbar artwork ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1000, isMobile: width < 1000, reducedMotion: 'reduce' });
    test('shows transparent 3× artwork without changing Settings or Airflow actions', async ({ page }) => {
      test.setTimeout(ciTimeout(60_000));
      await page.goto('/');
      const homeAirflow = page.locator('#home-airflow-toggle');
      const settings = page.locator('#settings-button');
      await expectToolbarArt(homeAirflow, 'airflow', 18);
      await expectToolbarArt(settings, 'settings', 22);
      await homeAirflow.click();
      await expect(homeAirflow).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('v');
      await expect(homeAirflow).toHaveAttribute('aria-pressed', 'false');
      await openSettingsSection(page, 'display');
      await expect(settings).toHaveAttribute('aria-expanded', 'true');
      await expectToolbarArt(page.locator('#airflow-toggle'), 'airflow', 18);
      await page.locator('#settings-close').click();
      await expect(settings).toBeFocused();
    });
  });
}

test('toolbar artwork keeps a high-contrast text fallback on failed downloads and in forced colors', async ({ page }) => {
  await page.route('**/motorsport-icons/airflow@3x.webp', route => route.fulfill({ status: 404 }));
  await page.goto('/');
  const airflow = page.locator('#home-airflow-toggle');
  const settings = page.locator('#settings-button');
  await expect(airflow.locator('.toolbar-artwork .motorsport-art-fallback')).toBeVisible();
  await expect(settings.locator('.toolbar-artwork > img')).toBeVisible();
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(settings.locator('.toolbar-artwork > img')).toBeHidden();
  await expect(settings.locator('.toolbar-artwork .motorsport-art-fallback')).toBeVisible();
  await settings.click();
  await expect(page.locator('#settings-panel')).toBeVisible();
});
