import { expect, gotoHome, test } from './helpers/test.js';
import { openSettingsSection } from './helpers/settings-browser.js';
import { dailyChallenge } from '../src/game.js';
import { roadRecordLayout } from '../src/record-layout.ts';

const layouts = [
  ['desktop', 1440, 900, 'en-US'],
  ['tablet', 820, 1180, 'en-US'],
  ['phone portrait', 320, 568, 'zh-TW'],
  ['phone landscape', 743, 340, 'en-US'],
  ['foldable', 844, 390, 'zh-TW', [
    { left: 0, top: 0, width: 410, height: 390 },
    { left: 434, top: 0, width: 410, height: 390 },
  ]],
];

async function expectFullDensityArt(nav) {
  const images = nav.locator('[data-art-icon] img');
  await expect(images).toHaveCount(4);
  await expect.poll(() => images.evaluateAll(els => els.every(img =>
    img.naturalWidth === 72 && img.naturalHeight === 72 && img.offsetWidth === 24 &&
    img.getAttribute('data-loaded') === 'true' && img.alt === ''))).toBe(true);
}

async function expectContained(scroller) {
  await expect(scroller).toBeVisible();
  expect(await scroller.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
}

async function expectUsable(target) {
  await target.scrollIntoViewIfNeeded();
  await expect(target).toBeInViewport({ ratio: .98 });
  expect(await target.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.height >= 43.9 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
}

for (const [name, width, height, locale, segments] of layouts) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, locale, timezoneId: 'UTC', reducedMotion: 'reduce', hasTouch: name !== 'desktop' });
    test('settings presents all four readable sections with independently reachable controls', async ({ page }, info) => {
      await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
      if (segments) await page.addInitScript(value => Object.defineProperty(window, 'viewport', { value: { segments: value } }), segments);
      await gotoHome(page);
      const dialog = page.locator('#settings-panel');
      await openSettingsSection(page, 'driving');
      const close = dialog.locator('#settings-close');
      const { y: headerTop } = await close.boundingBox();
      const tabs = dialog.locator('.settings-sections');
      await expectFullDensityArt(tabs);
      if (name === 'phone portrait' || name === 'phone landscape') {
        const positions = await tabs.getByRole('button').evaluateAll(buttons => buttons.map(button => {
          const { x, y, width, height } = button.getBoundingClientRect();
          return { x, y, width, height };
        }));
        const axis = name === 'phone portrait' ? 'y' : 'x';
        expect(new Set(positions.map(rect => Math.round(rect[axis]))).size).toBe(1);
        expect(positions.every(rect => rect.width >= 43.9 && rect.height >= 43.9)).toBe(true);
      }
      for (const [section, control] of [['driving', '#guide-open'], ['display', '#target-fps + .custom-select > button'], ['audio', '#mute-all'], ['language', '#locale-select + .custom-select > button']]) {
        await openSettingsSection(page, section);
        await expect(dialog.locator(`#settings-${section} .dialog-section-intro h3`)).toBeVisible();
        await expectContained(dialog.locator('.settings-content'));
        await expectUsable(dialog.locator(control));
        await expect(close).toBeInViewport({ ratio: .99 });
        expect((await close.boundingBox()).y).toBeCloseTo(headerTop, 0);
        if (section === 'audio') {
          const label = await dialog.locator('#mute-all').innerText();
          await dialog.locator('#mute-all').click();
          await expect(dialog.locator('#mute-all')).not.toHaveText(label);
        }
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ scale: 'css', path: info.outputPath(`settings-${section}.png`) });
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#settings-button')).toBeFocused();
    });

    test('progress keeps filters, records, daily action and cloud backup reachable inside its scrolling pane', async ({ page }, info) => {
      const fixtureDate = new Date('2026-12-05T12:00:00.000Z');
      await page.clock.setFixedTime(fixtureDate);
      const challenge = dailyChallenge(new Date(2026, 11, 5, 12));
      const saved = { ...challenge, layout: roadRecordLayout(challenge.track), date: fixtureDate.toISOString() };
      await page.addInitScript(({ segments, layout, saved }) => {
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-history', JSON.stringify([{ track: 'coast', layout, date: '2026-12-05T04:00:00.000Z',
          position: 1, time: 51.88, collisions: 0, nearMisses: 3, rings: 34, perfectLines: 1, nitroUses: 2, longestCombo: 2,
          score: 550, fuelOuts: 0, gapFalls: 0, distance: 15000 }]));
        if (saved) localStorage.setItem('skyline-rush-daily', JSON.stringify([
          { ...saved, time: 68.57, position: 2, score: 73 },
          { ...saved, time: 42.38, position: 1, score: 446 },
        ]));
        if (segments) Object.defineProperty(window, 'viewport', { value: { segments } });
      }, { segments, layout: roadRecordLayout('coast'), saved: name === 'desktop' ? saved : null });
      await gotoHome(page);
      const opener = page.locator('#intro .history-button');
      await opener.click();
      const dialog = page.locator('#history-screen');
      const scroller = dialog.locator('.history-content');
      const close = dialog.locator('#history-close');
      const { y: headerTop } = await close.boundingBox();
      await expectFullDensityArt(dialog.locator('#history-tabs'));
      const run = dialog.locator('.history-run').first();
      await expect(run).toContainText('00:51.88');
      await expectContained(scroller);
      await expect(dialog.locator('#history-panel-races .dialog-interior-card')).toHaveCount(3);
      await expectUsable(dialog.locator('#history-track + .custom-select > button'));
      const course = dialog.locator('.history-course-preview');
      await expect(course.locator('svg')).toHaveCount(1);
      await expect(course.locator('.route-overview-line').first()).toHaveAttribute('points', /\d[, .-]+\d/);
      await expect(course.locator('.route-driver')).toHaveCount(0);
      if (name === 'desktop') {
        const track = dialog.locator('#history-track');
        const change = id => track.evaluate((control, value) => {
          control.value = value;
          control.dispatchEvent(new Event('change', { bubbles: true }));
        }, id);
        await change('neon');
        await expect(course).toHaveAttribute('data-preview-track', 'neon');
        await expect(course.locator('svg.theme-neon')).toHaveCount(1);
        await expect(dialog.locator('#history-empty')).toBeVisible();
        await change('coast');
        await expect(course.locator('svg.theme-coast')).toHaveCount(1);
      }
      await run.locator('summary').click();
      await expect(run).toHaveAttribute('open', '');
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ scale: 'css', path: info.outputPath('progress-history.png') });

      await dialog.locator('#history-tab-races').focus();
      for (const [section, control] of [['daily', '#daily-start'], ['medals', null], ['cloud', '#cloud-export']]) {
        await page.keyboard.press('ArrowRight');
        const tab = dialog.locator(`#history-tab-${section}`);
        await expect(tab).toBeFocused();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expectContained(scroller);
        if (control) await expectUsable(dialog.locator(control));
        if (section === 'daily') {
          await expect(dialog.locator('#history-panel-daily .history-course-preview')).toHaveAttribute('data-preview-track', challenge.track);
          await expect(dialog.locator('#daily-start')).toHaveAttribute('aria-describedby', 'daily-status');
          if (name === 'desktop') {
            const rows = dialog.locator('#daily-board ol > li');
            await expect(rows).toHaveCount(2);
            await expect(dialog.locator('#daily-board p')).toBeHidden();
            await expect(rows.first().locator('strong')).toHaveText('00:42.38');
            await expect(rows.last().locator('strong')).toHaveText('01:08.57');
            await expect(rows.first()).toContainText('446');
          } else {
            await expect(dialog.locator('#daily-board p')).toBeVisible();
            await expect(dialog.locator('#daily-board p')).toContainText(locale === 'zh-TW' ? '今天還沒有' : 'No challenge runs');
          }
        }
        if (!control) await expect(dialog.locator('[data-medal="first-win"]')).toBeVisible();
        await expect(close).toBeInViewport({ ratio: .99 });
        expect((await close.boundingBox()).y).toBeCloseTo(headerTop, 0);
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ scale: 'css', path: info.outputPath(`progress-${section}.png`) });
      }
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    });
  });
}
