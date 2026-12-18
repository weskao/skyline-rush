import { GARAGE_DEVICES } from "./helpers/garage-device-matrix.js";
import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openViewOptions } from './helpers/garage-browser.js';

for (const [width,height,touch,locale] of [
  [1440,900,false,'en'], [390,844,true,'zh-TW'], [320,740,true,'en'],
  [844,390,true,'zh-TW'], [820,1180,true,'en'],
]) {
  test.describe(`Inspection station ${width}x${height} ${locale}`, () => {
    test.use({ viewport:{width,height}, hasTouch:touch, isMobile:touch, reducedMotion:'reduce' });
    test('keeps the live car, controls and catalog reachable', async ({page}, info) => {
      await page.addInitScript(locale=>localStorage.setItem('skyline-rush-locale',locale),locale);
      await gotoHome(page);
      await openGarage(page,touch?'tap':'click');
      const garage=page.locator('#garage-screen'), canvas=garage.locator('#world');
      await canvas.evaluate(el=>{window.__inspectCanvas=el;});
      const start=garage.locator('#garage-studio-open');
      await start[touch?'tap':'click']();
      const preview=garage.locator('#garage-preview'), camera=garage.locator('.garage-camera-controls'), pose=garage.locator('.garage-preview-controls');
      await expect(garage).toHaveAttribute('data-page','studio');
      await expect(preview).toHaveAttribute('data-car-in-frame','true');
      await expect(canvas).toHaveCount(1);
      expect(await canvas.evaluate(el=>el===window.__inspectCanvas)).toBe(true);
      const [car,controls,vehicle]=await Promise.all([preview.boundingBox(),camera.boundingBox(),pose.boundingBox()]);
      expect(controls.y,'camera dock stays outside the live car').toBeGreaterThanOrEqual(car.y+car.height-1);
      expect(vehicle.y,'vehicle controls follow the camera dock').toBeGreaterThanOrEqual(controls.y+controls.height-1);
      if (width === 820) {
        expect(car.height / car.width, 'portrait tablet shows a useful working area, not a letterbox').toBeGreaterThanOrEqual(.44);
        await expect(garage.locator('.garage-car-options button').first()).toBeInViewport({ratio:.95});
      }
      const advance=garage.locator('#garage-angle-next');
      for (const button of [advance,garage.locator('#garage-zoom-in'),garage.locator('#garage-pose-ground'),garage.locator('#garage-pose-flight')]) {
        await expect(button).toBeInViewport({ratio:.95});
        const box=await button.boundingBox(); expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
      }
      await page.screenshot({path:info.outputPath('inspection.png'),scale:'css'});
      await advance[touch?'tap':'click']();
      await expect(garage.locator('#garage-angle-name')).toHaveAttribute('data-angle','front');
      await expect(preview).toHaveAttribute('data-car-in-frame','true');
      await openViewOptions(page);
      for (const selector of ['#garage-auto-rotate', '#garage-zoom-in', '#garage-angle-next']) {
        const button=garage.locator(selector);
        await button.scrollIntoViewIfNeeded();
        await expect(button).toBeInViewport({ratio:.95});
        await expect.poll(() => button.evaluate(button => {
          const { x, y, width, height } = button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(x+width/2,y+height/2));
        }), { message: selector + ' remains touchable with View options open' }).toBe(true);
      }
      const tab=garage.locator('[data-garage-section="paints"]');
      await tab[touch?'tap':'click']();
      await expect(tab).toHaveAttribute('aria-pressed','true');
      await expect(garage.locator('[data-paint="pearl"]')).toBeVisible();
      expect(await canvas.evaluate(el=>el===window.__inspectCanvas)).toBe(true);
    });
  });
}

for (const { id, width, height, axis, segments } of GARAGE_DEVICES.filter(device => device.segments)) {
  test.describe(id, () => {
    test.use({ viewport:{width,height}, hasTouch:true, reducedMotion:'reduce' });
    test('the inspection car and camera targets stay on a usable pane', async ({page}) => {
      await page.addInitScript(segments=>Object.defineProperty(window,'viewport',{value:{segments}}),segments);
      await gotoHome(page);
      await openGarage(page,'tap');
      await expect(page.locator('body')).toHaveAttribute('data-fold-axis',axis);
      await page.locator('#garage-studio-open').tap();
      const garage=page.locator('#garage-screen'), preview=garage.locator('#garage-preview');
      await expect(preview).toHaveAttribute('data-car-in-frame','true');
      const fitsPane = b => segments.some(pane =>
        b.x >= pane.left-1 && b.y >= pane.top-1 && b.x+b.width <= pane.left+pane.width+1 && b.y+b.height <= pane.top+pane.height+1);
      expect(fitsPane(await preview.boundingBox()), 'the live car fits an uninterrupted pane').toBe(true);
      for (const selector of ['#garage-zoom-in','#garage-angle-next']) {
        const control=garage.locator(selector);
        await control.scrollIntoViewIfNeeded();
        const b=await control.boundingBox();
        expect(fitsPane(b),selector).toBe(true);
        expect(b.height).toBeGreaterThanOrEqual(44);
        await control.tap();
      }
      await expect(garage.locator('#garage-angle-name')).toHaveAttribute('data-angle','front');
      await expect(preview).toHaveAttribute('data-car-in-frame','true');
    });
  });
}
