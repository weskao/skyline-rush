import { expect, gotoHome, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { recentReleases, releaseText } from '../src/release-notes.ts';

const release = recentReleases().find(entry => entry.highlights.some(item => item.id === 'countdown-tail-light-sweep'));
for (const [layout, width, height, touch] of [
  ['desktop', 1440, 900, false], ['portrait', 390, 844, true], ['landscape', 844, 390, true],
]) for (const locale of ['en', 'zh-TW']) test.describe(`${layout} ${locale}`, () => {
  test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  test('bundled announcement media loads and plays', async ({ page }, info) => {
    test.skip(!release, 'The December announcement is no longer in the visible release history.');
    test.setTimeout(ciTimeout(75_000));
    await page.addInitScript(language => localStorage.setItem('skyline-rush-locale', language), locale);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await gotoHome(page);
    await page.locator('#whats-new-open').click();
    const notes = page.locator('#whats-new-screen');
    const tab = notes.locator(`[data-version="${release.version}"]`);
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(notes.locator('.release-entry')).toHaveCount(release.highlights.length);
    const viewer = page.locator('#release-media-viewer');

    for (const highlight of release.highlights) {
      const card = notes.locator('.release-entry').filter({ has: page.getByText(releaseText(highlight.title, locale), { exact: true }) });
      const variant = layout === 'portrait' ? 'mobile' : 'desktop';
      const clip = highlight.video?.[variant];
      const image = clip?.poster ?? highlight.responsiveImages?.[layout] ?? highlight.image;
      if (!image) continue;
      const thumbnail = card.locator('img');
      await thumbnail.scrollIntoViewIfNeeded();
      await expect.poll(() => thumbnail.evaluate(img => [img.complete, img.naturalWidth > 0])).toEqual([true, true]);
      expect(await thumbnail.evaluate(img => new URL(img.currentSrc).pathname)).toContain(releaseText(image, locale));
      if (highlight === release.highlights[0]) await page.screenshot({ path: info.outputPath(`announcement-${layout}-${locale}.png`) });
      if (['track-poster-gallery', 'tokyo-afterdark-rebuilt', 'garage-inspection-workshop'].includes(highlight.id)) {
        const zoom = card.locator('.release-zoom');
        await zoom.click();
        const enlarged = viewer.locator('img.ready');
        await expect(enlarged).toBeVisible();
        expect(await enlarged.evaluate(img => [img.currentSrc, img.naturalWidth > 0])).toEqual([await thumbnail.evaluate(img => img.currentSrc), true]);
        await page.keyboard.press('Escape');
        await expect(zoom).toBeFocused();
      }
      if (!clip) continue;

      const play = card.locator('.release-play');
      await play.click();
      const video = viewer.locator('video');
      await expect(video).toBeVisible();
      const source = releaseText(clip.src, locale);
      expect(await video.getAttribute('data-source')).toContain(source);
      await expect.poll(() => video.evaluate(el => !el.paused && el.currentTime > 0 && el.videoWidth > 0)).toBe(true);
      if (['countdown-tail-light-sweep', 'first-place-confetti'].includes(highlight.id)) {
        await page.screenshot({ path: info.outputPath(`${highlight.id}-${layout}-${locale}.png`), animations: 'disabled' });
      }
      await page.keyboard.press('Escape');
      await expect(viewer).toBeHidden();
      await expect(play).toBeFocused();
    }
    expect(errors).toEqual([]);
  });
});
