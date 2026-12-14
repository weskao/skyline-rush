import { test, expect, gotoHome, openGarage } from './helpers/test.js';

for (const [width, height, preference] of [[1440, 900, 'motion'], [390, 844, 'reduced'], [844, 390, 'comfort']]) {
  test.describe(`Garage arrival ${width}×${height} (${preference})`, () => {
    test.use({
      locale: 'zh-TW', viewport: { width, height },
      reducedMotion: preference === 'reduced' ? 'reduce' : 'no-preference',
      hasTouch: width < 1000,
    });
    test('the chosen car enters as a silhouette and yields to its real model', async ({ page }, info) => {
      if (preference !== 'reduced') await page.addInitScript(comfortable => {
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable }));
      }, preference === 'comfort');
      let release;
      const wait = new Promise(resolve => { release = resolve; });
      await page.route(/\/models\/cars\/cyan-widebody-gt\/cyan-widebody-gt(?:-low)?\.glb$/, async route => { await wait; await route.continue(); });
      await gotoHome(page);
      await openGarage(page, width < 1000 ? 'tap' : 'click');
      const garage = page.locator('#garage-screen');
      const car = garage.locator('[data-car="cyan-widebody-gt"]');
      try {
        await car.click();
        const scene = garage.locator('[data-garage-car-arrival="cyan-widebody-gt"]');
        await expect(scene).toBeVisible();
        await expect(car).toHaveAttribute('aria-pressed', 'true');
        await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('aria-pressed', 'false');
        await expect(scene).toContainText('正在載入 蒼鋒 GT');
        const art = scene.locator('img');
        await expect.poll(() => art.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
        const figure = scene.locator('.garage-car-silhouette');
        await expect(figure).toHaveCSS('animation-name', preference === 'motion' ? 'garage-car-silhouette-enter' : 'none');
        if (preference === 'motion') {
          const poses = await figure.evaluate(async element => {
            const motion = element.getAnimations().find(animation => animation.animationName === 'garage-car-silhouette-enter');
            const duration = motion.effect.getTiming().duration;
            motion.pause();
            motion.currentTime = duration * .28;
            const early = getComputedStyle(element).transform;
            motion.currentTime = duration;
            const end = getComputedStyle(element).transform;
            return { early, end, duration };
          });
          expect(poses.early).not.toBe(poses.end);
          expect(poses.duration).toBeLessThanOrEqual(550);
        }
        const bounds = await scene.evaluate(node => {
          const b = node.getBoundingClientRect();
          const t = node.querySelector('.garage-car-arrival-loading').getBoundingClientRect();
          const art = node.querySelector('img').getBoundingClientRect();
          const inside = b.left <= t.left && b.right >= t.right && b.top <= t.top &&
            b.bottom + 1 >= art.bottom && t.bottom <= art.top + 1;
          return { inside, stage: b.toJSON(), label: t.toJSON(), art: art.toJSON() };
        });
        expect(bounds.inside, JSON.stringify(bounds)).toBe(true);
        if (process.env.MOTORSPORT_VISUAL) await garage.locator('#garage-preview').screenshot({ path: info.outputPath('cyan-loading.png'), scale: 'css' });
      } finally { release(); }
      await expect(garage.locator('.garage-car-arrival')).toBeHidden();
      await expect(car).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#world')).toHaveAttribute('data-garage-model', 'model');
      if (process.env.MOTORSPORT_VISUAL) await garage.locator('#garage-preview').screenshot({ path: info.outputPath('cyan-ready.png'), scale: 'css' });
    });
  });
}
