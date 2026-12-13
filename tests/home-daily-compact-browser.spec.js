import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

const testDate = new Date('2026-12-05T12:00:00Z'); // Tokyo Afterdark · Double traffic
const layouts = [
  [568, 320, []],
  [756, 265, []],
  [844, 390, []],
  [320, 568, []],
  [844, 390, [[0, 0, 410, 390], [434, 0, 410, 390]]],
  [600, 900, [[0, 0, 600, 430], [0, 460, 600, 440]]],
];

for (const [locale, routeName, modifier, title] of [
  ['en', 'Tokyo Afterdark', 'Double traffic', 'Daily challenge'],
  ['zh-TW', '東京夜行', '雙倍車流', '每日挑戰'],
]) {
  test.describe(locale, () => {
    test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', timezoneId: 'UTC' });

    test('Daily keeps its real route visible and both actions reachable on constrained Home', async ({ page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await page.clock.setFixedTime(testDate);
      await page.addInitScript(lang => {
        localStorage.setItem('skyline-rush-locale', lang);
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type.startsWith('webgl') ? null : context.call(this, type, ...args);
        };
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [] } });
      }, locale);
      await gotoHome(page);
      await page.evaluate(() => document.fonts.ready);
      const body = page.locator('body');
      const details = page.locator('#daily-card-open');
      const route = page.locator('#daily-card-route');
      await expect(route).toHaveText(`${routeName} · ${modifier}`);
      await expect(details).toHaveAccessibleName(title);
      await expect(details).toHaveAccessibleDescription(`${routeName} · ${modifier}`);
      await expect(page.locator('#daily-card-start')).toHaveAccessibleDescription(`${routeName} · ${modifier}`);

      for (const [width, height, segments] of layouts) {
        await test.step(`${width}×${height}${segments.length ? ' segmented' : ''}`, async () => {
          await page.setViewportSize({ width, height });
          await page.evaluate(raw => {
            window.viewport.segments = raw.map(([left, top, w, h]) => ({ left, top, width: w, height: h }));
            window.dispatchEvent(new Event('resize'));
          }, segments);
          if (segments.length) await expect(body).toHaveAttribute('data-fold-axis', width > height ? 'vertical' : 'horizontal');
          else await expect(body).not.toHaveAttribute('data-fold-axis', /.+/);
          const scrolledPortrait = width < height && !segments.length;
          // Short portrait has a separately scrollable setup panel. Check each
          // control after revealing its part of that panel, not through the pinned deck.
          if (scrolledPortrait) await page.locator('#daily-card').scrollIntoViewIfNeeded();
          const info = await page.locator('#daily-card').evaluate((card, name) => {
            const el = id => document.getElementById(id);
            const text = el('daily-card-route'), routeText = text.querySelector('.daily-card-route-name') ?? text;
            const open = el('daily-card-open'), play = el('daily-card-start'), start = el('start-button'), camera = el('showcase-camera-dock');
            const rect = e => e.getBoundingClientRect().toJSON();
            const range = document.createRange();
            const node = [...routeText.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.includes(name));
            const from = node.textContent.indexOf(name);
            range.setStart(node, from);
            range.setEnd(node, from + name.length);
            const inside = (inner, outer) => inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1 &&
              inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
            const hit = (element, x, y) => element.contains(document.elementFromPoint(x, y));
            const rBox = rect(text), pBox = rect(play), oBox = rect(open);
            const textRects = [...range.getClientRects()].map(r => r.toJSON());
            const cap = document.createRange();
            cap.selectNodeContents(open);
            const titleRects = [...cap.getClientRects()];
            return {
              routeFits: textRects.length > 0 && textRects.every(r => inside(r, rBox) && inside(r, rect(card)) && r.right <= pBox.left + 1),
              route: rBox, text: textRects, card: rect(card), play: pBox,
              captionLines: new Set(titleRects.map(r => r.top.toFixed(1))).size,
              detailsWidth: oBox.width, detailsHeight: oBox.height, playWidth: pBox.width, playHeight: pBox.height,
              headingHits: hit(open, oBox.x + oBox.width / 2, oBox.y + Math.min(8, oBox.height / 2)),
              playHits: hit(play, pBox.x + pBox.width / 2, pBox.y + pBox.height / 2),
              startHits: hit(start, rect(start).x + rect(start).width / 2, rect(start).y + rect(start).height / 2),
              cameraHits: [el('showcase-camera-prev'), el('showcase-camera-next')].every(arrow => {
                const r = rect(arrow);
                return rect(camera).width > 0 && hit(arrow, r.x + r.width / 2, r.y + r.height / 2);
              }),
            };
          }, routeName);
          expect(info.routeFits, `${width}×${height} ${JSON.stringify(info)}`).toBe(true);
          expect(info.headingHits && info.playHits && info.startHits, JSON.stringify(info)).toBe(true);
          if (scrolledPortrait) {
            for (const selector of ['#showcase-camera-prev', '#showcase-camera-next']) {
              const arrow = page.locator(selector);
              await arrow.scrollIntoViewIfNeeded();
              expect(await arrow.evaluate(el => {
                const { x, y, width, height } = el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
              })).toBe(true);
            }
          } else expect(info.cameraHits, JSON.stringify(info)).toBe(true);
          expect(Math.min(info.playWidth, info.playHeight)).toBeGreaterThanOrEqual(44);
          if (width > height || segments.length) {
            expect(info.captionLines).toBe(1);
            expect(Math.min(info.detailsWidth, info.detailsHeight)).toBeGreaterThanOrEqual(44);
          }
        });
      }
      // The unchanged details trigger still shows the whole challenge: track and day's modifier.
      await details.tap();
      const history = page.locator('#history-screen');
      await settled(history);
      await expect(history.locator('#history-panel-daily')).toContainText(routeName);
      await expect(history.locator('#history-panel-daily')).toContainText(modifier);
      await history.locator('#history-close').tap();
      await expect(history).toBeHidden();
    });
  });
}
