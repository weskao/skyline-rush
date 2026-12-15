import { test } from './helpers/gameplay-browser.js';
import { expect, openGarage, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const width of [1440, 1920]) {
  test.describe('desktop Garage poster '+width, () => {
    test.use({ viewport:{width,height:width===1440?900:1080},locale:'en-US',reducedMotion:'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
    });
    test('both cars keep painted bounds and genuine controls with the desktop stage framing', async ({gameplayPage:page},info) => {
      test.setTimeout(ciTimeout(160_000));
      await waitForHome(page);
      await openGarage(page);
      const garage=page.locator('#garage-screen'),preview=garage.locator('#garage-preview'),world=preview.locator('#world');
      const vehicleDetails = garage.locator('.garage-stage-header');
      await expect(vehicleDetails).toBeVisible();
      await expect.poll(async () => (await vehicleDetails.boundingBox()).y + (await vehicleDetails.boundingBox()).height).toBeLessThanOrEqual((await preview.boundingBox()).y);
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
          const railStyle=getComputedStyle(el,'::after');
          const rail=railStyle.display === 'none' ? 0 : parseFloat(railStyle.height);
          return { minX,maxX,minY,maxY,inFrame, railClearance:el.clientHeight*(1-maxY)/2-rail,
            width:el.clientWidth, height:el.clientHeight, canvas:el.querySelectorAll('canvas').length };
        });
        expect(Math.abs((measure.maxX + measure.minX) / 2), 'the car stays centred below the separate stage header').toBeLessThan(.17);
        expect(measure.inFrame,JSON.stringify(measure)).toBe(true);
        expect(measure.railClearance).toBeGreaterThan(16);
        expect(measure.canvas).toBe(1);
        await expect(garage.locator(`[data-car="${car}"]`)).toHaveAttribute('aria-pressed','true');
        await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('data-car-equipped','true');
        await expect(garage.locator('#garage-close')).toBeInViewport({ratio:1});
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('garage-poster-'+car+'.png'), scale: 'css', animations: 'disabled' });
      }
      await garage.locator('#garage-studio-open').click();
      await expect(garage).toHaveAttribute('data-page','studio');
      await expect(vehicleDetails).toBeVisible();
      await expect.poll(async () => (await vehicleDetails.boundingBox()).y + (await vehicleDetails.boundingBox()).height).toBeLessThanOrEqual((await preview.boundingBox()).y);
      await expect(preview).toHaveAttribute('data-car-in-frame','true');
    });
  });
}
