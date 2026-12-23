import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { seedAllCars } from './helpers/gt-progress.js';

for (const [locale, width, height] of [['en', 390, 844], ['zh-TW', 360, 800], ['zh-TW', 480, 932]]) {
  test.describe(`${locale} ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
    // The authored Wave 3 wallet is exposed in the dev fixture, not in the locked production bundle.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(locale => localStorage.setItem('skyline-rush-locale', locale), locale);
      await page.emulateMedia({ reducedMotion: 'reduce' });
    });
    test('the tall phone masthead, utility controls and briefing stay independent', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await waitForHome(page);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      const wallet = page.locator('#intro .home-resource-strip');
      const briefing = page.locator('#home-mode-preview');
      const hero = page.locator('.lobby-race-heading');
      const brand = page.locator('.topbar .brand');
      const brandType = brand.locator('[lang="en"]');
      const airflow = page.locator('#home-airflow-toggle');
      const settings = page.locator('#settings-button');
      await expect(brand).toBeInViewport({ ratio: 1 });
      await expect(brandType).toHaveCSS('display', 'grid');
      await expect(brandType).toHaveCSS('font-style', 'italic');
      const [brandRect, airflowRect, settingsRect] = await Promise.all([brand, airflow, settings].map(locator => locator.boundingBox()));
      expect(brandRect.height).toBeGreaterThanOrEqual(44);
      expect(brandRect.x + brandRect.width).toBeLessThan(airflowRect.x);
      expect(airflowRect.x + airflowRect.width).toBeLessThan(settingsRect.x);
      expect(settingsRect.x + settingsRect.width).toBeLessThanOrEqual(width);
      await expect(wallet).toBeInViewport({ ratio: 1 });
      await expect(briefing).toBeVisible();
      const [walletRect, briefingRect, heroRect] = await Promise.all([wallet.boundingBox(), briefing.boundingBox(), hero.boundingBox()]);
      expect(briefingRect.y, 'briefing starts below the last masthead chip').toBeGreaterThanOrEqual(walletRect.y + walletRect.height + 4);
      expect(briefingRect.y + briefingRect.height, 'briefing stays above the race setup').toBeLessThan(heroRect.y);
      await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
      expect(brandRect.y + brandRect.height).toBeLessThanOrEqual(walletRect.y);
      await page.screenshot({path: info.outputPath('portrait-masthead.png'), scale: 'css'});
      await settings.tap();
      await expect(page.locator('#settings-panel')).toBeVisible();
      await page.locator('#settings-close').tap();
      await expect(page.locator('#settings-panel')).toBeHidden();
      await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
      await expect(brandType).toHaveCSS('display', 'flex');
      await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' });
      await page.setViewportSize({ width: height, height: width });
      await expect(brandType).not.toHaveCSS('display', 'grid');
    });
  });
}

// The roof control joins this row only for a car with a moving roof. At 320 px it was drawn past the screen edge, which
// a page-overflow check cannot see (the row clips); so measure every button against the masthead's own gutter.
for (const [locale, name] of [['en', 'AIRFLOW'], ['zh-TW', '氣流']]) {
  test.describe(`${locale} Solar Vortex GT roof control`, () => {
    test.use({ viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true });
    test.beforeEach(async ({ page }) => {
      await seedAllCars(page);
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-car', '"solar-vortex-gt"');
      }, locale);
      await page.emulateMedia({ reducedMotion: 'reduce' });
    });
    test('every masthead button fits beside it on phones from 320 px', async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(90_000));
      await waitForHome(page);
      const roof = page.locator('#race-roof'), airflow = page.locator('#home-airflow-toggle');
      await expect(roof).toBeVisible({ timeout: ciTimeout(30_000) });
      for (const [width, height] of [[320, 740], [320, 568], [344, 882], [360, 800], [375, 812], [390, 844]]) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => {
          const topbar = document.querySelector('.topbar'), style = getComputedStyle(topbar), box = topbar.getBoundingClientRect();
          const buttons = [...topbar.querySelectorAll('.toolbar button')].filter(button => button.checkVisibility());
          let left = topbar.querySelector('.brand').getBoundingClientRect().right;
          const faults = buttons.length === 3 ? [] : [`${buttons.length} buttons`];
          for (const button of buttons) {
            const rect = button.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
            if (rect.width < 44 || rect.height < 44) faults.push(`${button.id} is ${rect.width} x ${rect.height}`);
            if (rect.left < left) faults.push(`${button.id} overlaps the control before it`);
            if (rect.right > box.right - parseFloat(style.paddingRight) + .5) faults.push(`${button.id} ends at ${rect.right}`);
            if (!button.contains(hit)) faults.push(`${button.id} cannot be tapped`);
            left = rect.right;
          }
          return [innerWidth, ...faults];
        }), `${width} x ${height}`).toEqual([width]);
        await expect(airflow).toHaveAccessibleName(name);
        await expect.poll(() => airflow.evaluate(button => button.firstElementChild.getBoundingClientRect().width), 'its icon stays drawn').toBeGreaterThan(15);
      }
      // The label is hidden only where the row cannot hold it.
      await expect.poll(() => airflow.locator('[data-i18n]').evaluate(label => label.getBoundingClientRect().width)).toBeGreaterThan(20);
      await page.setViewportSize({ width: 320, height: 740 });
      const open = await roof.getAttribute('aria-pressed');
      await roof.tap();
      await expect(roof).toHaveAttribute('aria-pressed', open === 'true' ? 'false' : 'true');
    });
  });
}
