import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

async function openUninstalledTrack(page) {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'neon']));
    const original = window.fetch.bind(window);
    let release;
    window.holdTrackTransfer = () => {
      const result = new Promise(resolve => { window.releaseTrackTransfer = resolve; });
      release = () => result;
    };
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input), document.baseURI);
      if (release && url.searchParams.has('__srpack_download')) {
        const proceed = release();
        release = undefined;
        if (!await proceed) return new Response('', { status: 503 });
      }
      return original(input, init);
    };
  });
  await gotoHome(page);
  await expect(page.locator('#lobby-hero-map')).toHaveAttribute('data-theme', 'coast');
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  await chooser.locator('[data-track="neon"]').click();
  const confirm = chooser.locator('#track-choose-confirm');
  await expect(confirm).toHaveAttribute('data-confirm-state', 'missing', { timeout: ciTimeout(12_000) });
  return { chooser, confirm };
}

async function beginHeldDownload(page, confirm) {
  await page.evaluate(() => window.holdTrackTransfer());
  await confirm.click();
  await expect(confirm).toHaveAttribute('data-confirm-state', 'downloading');
  await expect(confirm).toHaveText(/Downloading 0%|下載中 0%/);
  const status = page.locator('#track-choose-pack-summary');
  await expect(status).toHaveText(/opens on Home when ready|完成後將在首頁載入賽道/);
  await expect(status).toBeFocused();
}

async function clickPosition(page, locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test.describe('download and select modal', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('holds the original Home and chooser open until a verified pack is installed', async ({ page }) => {
    test.setTimeout(ciTimeout(55_000));
    const { chooser, confirm } = await openUninstalledTrack(page);
    await beginHeldDownload(page, confirm);
    await clickPosition(page, chooser.locator('[data-track="coast"]'));
    await clickPosition(page, chooser.locator('#track-choose-map'));
    await clickPosition(page, chooser.locator('#track-choose-download-all'));
    await clickPosition(page, chooser.locator('#track-choose-close'));
    await page.mouse.click(2, 2);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(chooser).toBeVisible();
    await expect(page.locator('#route-map-preview')).toBeHidden();
    await expect(chooser.locator('[data-track="neon"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.locator('[data-track="coast"]')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#lobby-hero-map')).toHaveAttribute('data-theme', 'coast');
    await page.evaluate(() => new Promise(resolve => {
      window.addEventListener('popstate', () => resolve(), { once: true });
      history.back();
    }));
    await expect(chooser).toBeVisible();
    await expect(confirm).toBeDisabled();
    await page.evaluate(() => window.releaseTrackTransfer(true));
    await expect(chooser).toBeHidden({ timeout: ciTimeout(20_000) });
    await expect(page.locator('#lobby-hero-map')).toHaveAttribute('data-theme', 'neon');
    const opener = page.locator('#lobby-tracks-toggle');
    await expect(opener).toBeFocused();
    await opener.click();
    await expect(chooser.locator('[data-track="neon"]')).toHaveAttribute('aria-current', 'true');
    await expect(confirm).toBeEnabled();
    await chooser.locator('#track-choose-close').click();
    await expect(chooser).toBeHidden();
  });
});

for (const [orientation, viewport, locale] of [
  ['portrait', { width: 390, height: 844 }, 'zh-TW'],
  ['short landscape', { width: 568, height: 320 }, 'en-US'],
]) test.describe(`download failure on a phone · ${orientation}`, () => {
  test.use({ viewport, hasTouch: true, isMobile: true, locale, reducedMotion: 'reduce' });

  test('returns focus to Retry and keeps the staged map until a retry succeeds', async ({ page }) => {
    test.setTimeout(ciTimeout(55_000));
    const { chooser, confirm } = await openUninstalledTrack(page);
    await beginHeldDownload(page, confirm);
    if (orientation === 'short landscape') {
      const fit = await chooser.evaluate(dialog => {
        const footer = dialog.querySelector('.track-chooser-footer');
        const bounds = selector => footer.querySelector(selector).getBoundingClientRect();
        const brief = bounds('div');
        const status = bounds('#track-choose-pack-summary');
        return {
          noExtraScroll: footer.scrollHeight <= footer.clientHeight + 1,
          briefStartsInside: bounds('#track-choose-selection').top >= brief.top - 1,
          copyClearsStatus: bounds('#track-choose-pack-version').bottom <= status.top + 1,
          confirmInside: bounds('#track-choose-confirm').bottom <= footer.getBoundingClientRect().bottom + 1,
        };
      });
      expect(fit).toEqual({ noExtraScroll: true, briefStartsInside: true, copyClearsStatus: true, confirmInside: true });
    }
    await page.keyboard.press('Escape');
    await expect(chooser).toBeVisible();
    await page.evaluate(() => window.releaseTrackTransfer(false));
    await expect(confirm).toHaveAttribute('data-confirm-state', 'error');
    await expect(confirm).toBeEnabled();
    await expect(confirm).toBeFocused();
    await expect(chooser.locator('[data-track="neon"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lobby-hero-map')).toHaveAttribute('data-theme', 'coast');
    const route = page.locator('#route-map-preview');
    await chooser.locator('#track-choose-map').click();
    await expect(route).toBeVisible();
    await route.getByRole('button').click();
    await expect(route).toBeHidden();
    await beginHeldDownload(page, confirm);
    await page.evaluate(() => window.releaseTrackTransfer(true));
    await expect(chooser).toBeHidden({ timeout: ciTimeout(20_000) });
    await expect(page.locator('#lobby-hero-map')).toHaveAttribute('data-theme', 'neon');
  });
});
