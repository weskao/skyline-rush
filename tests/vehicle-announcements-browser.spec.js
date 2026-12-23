import { expect, gotoHome, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { recentReleases, releaseText } from '../src/release-notes.ts';

const vehicles = [
  ['riftfin-t2', 'New car: Riftfin T2', '新車登場：裂鰭 T2'],
  ['cyan-widebody-gt', 'New car: Cyan Widebody GT', '新車登場：蒼鋒 GT'],
];
const announcing = id => recentReleases().find(release => release.highlights.some(item => item.id === id));
async function openNotes(page, release) {
  await page.locator('#whats-new-open').click();
  const notes = page.locator('#whats-new-screen');
  await notes.locator(`[role="tab"][data-version="${release.version}"]`).click();
  return notes;
}

for (const [width, height, touch, variant, locale] of [
  [1440, 900, false, 'desktop', 'en'],
  [390, 844, true, 'mobile', 'zh-TW'],
]) test.describe(`vehicle announcement ${variant}`, () => {
  test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

  // Its picture and clip are recorded right before the release; then it joins `vehicles` above.
  test('Solar Vortex GT is announced in the player\'s language', async ({ page }) => {
    const release = announcing('solar-vortex-gt');
    test.skip(!release, 'No longer in the visible release history.');
    await page.addInitScript(lang => localStorage.setItem('skyline-rush-locale', lang), locale);
    await gotoHome(page);
    const notes = await openNotes(page, release);
    const item = release.highlights.find(entry => entry.id === 'solar-vortex-gt');
    for (const field of ['title', 'description']) {
      const text = notes.getByText(releaseText(item[field], locale), { exact: true });
      await text.scrollIntoViewIfNeeded();
      await expect(text).toBeInViewport({ ratio: 1 });
    }
  });

  test('both cars play their own responsive showcase and return focus', async ({ page }) => {
    // Newer notes move these cars to an older tab, so find the release by its content.
    const release = recentReleases().find(note => vehicles.every(([id]) => note.highlights.some(item => item.id === id)));
    test.skip(!release, 'The vehicle launch is no longer available in the visible release history.');
    await page.addInitScript(lang => localStorage.setItem('skyline-rush-locale', lang), locale);
    await gotoHome(page);
    const notes = await openNotes(page, release);
    const viewer = page.locator('#release-media-viewer');
    for (const [slug, en, zh] of vehicles) {
      const card = notes.locator('.release-entry').filter({
        has: page.getByText(locale === 'en' ? en : zh, { exact: true }),
      });
      const play = card.locator('.release-play');
      const poster = play.locator('img');
      const stem = `${slug}.${variant}.${locale}`;
      await poster.scrollIntoViewIfNeeded();
      await expect.poll(() => poster.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      expect(await poster.getAttribute('src')).toContain(`${stem}.jpg`);
      await play.click();
      const video = viewer.locator('video');
      await expect(video).toBeVisible();
      const heading = viewer.getByRole('heading', { name: locale === 'en' ? en : zh, exact: true });
      await expect(heading).toBeInViewport({ ratio: 1, timeout: ciTimeout(5000) });
      const [headerBox, videoBox] = await Promise.all([heading.boundingBox(), video.boundingBox()]);
      expect(headerBox.y + headerBox.height).toBeLessThanOrEqual(videoBox.y);
      expect(await video.getAttribute('data-source')).toContain(`${stem}.mp4`);
      await expect.poll(() => video.evaluate(el => el.currentTime > 0 && el.videoWidth > 0)).toBe(true);
      await page.keyboard.press('Escape');
      await expect(viewer).toBeHidden();
      await expect(play).toBeFocused();
    }
  });
});
