import { test } from './helpers/gameplay-browser.js';
import { expect, openGarage, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const width of [1440, 1920]) {
  test.describe('desktop Garage poster '+width, () => {
    test.use({ viewport:{width,height:width===1440?900:1080},locale:'en-US',reducedMotion:'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
    });
    test('both cars keep painted bounds and genuine controls with the desktop poster framing', async ({gameplayPage:page},info) => {
      test.setTimeout(ciTimeout(160_000));
      await waitForHome(page);
      await openGarage(page);
      const garage=page.locator('#garage-screen'),preview=garage.locator('#garage-preview'),world=preview.locator('#world');
      await expect(garage).toHaveAttribute('data-showroom','true');
      await expect(world).toHaveAttribute('data-garage-model-instances',/"studio":/,{timeout:ciTimeout(18_000)});
      for (const car of ['roadster','crimson-gt']) {
        if (car!=='roadster'){
          const old=await world.getAttribute('data-garage-model-instances');
          await garage.locator('[data-car="crimson-gt"]').click();
          await expect.poll(()=>world.getAttribute('data-garage-model-instances'),{timeout:ciTimeout(22_000)}).not.toBe(old);
          await expect(world).toHaveAttribute('data-garage-model-instances',/"studio":/);
          await expect(garage.locator('.garage-showroom-brief')).toContainText('Preview');
        }
        await expect(preview).toHaveAttribute('data-car-bounds', /minX/);
        const measure=await preview.evaluate(el=>{
          const {minX,maxX,minY,maxY,inFrame}=JSON.parse(el.dataset.carBounds);
          const rail=parseFloat(getComputedStyle(el,'::after').height);
          return { minX,maxX,minY,maxY,inFrame, railClearance:el.clientHeight*(1-maxY)/2-rail,
            width:el.clientWidth, height:el.clientHeight, canvas:el.querySelectorAll('canvas').length };
        });
        expect((measure.maxX + measure.minX) / 2, 'the real car leads the right side of the poster').toBeGreaterThan(.28);
        expect(measure.inFrame,JSON.stringify(measure)).toBe(true);
        expect(measure.railClearance).toBeGreaterThan(16);
        expect(measure.canvas).toBe(1);
        await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('aria-pressed','true');
        await expect(garage.locator('#garage-close')).toBeInViewport({ratio:1});
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('garage-poster-'+car+'.png'), scale: 'css', animations: 'disabled' });
      }
      await garage.locator('#garage-studio-open').click();
      await expect(garage).toHaveAttribute('data-page','studio');
      await expect(garage.locator('.garage-showroom-brief')).toBeHidden();
      await expect(preview).toHaveAttribute('data-car-in-frame','true');
    });
  });
}
