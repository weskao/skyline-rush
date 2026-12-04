import { ciTimeout } from './helpers/ci.js';
import {test,expect,gotoHome,openGarage} from './helpers/test.js';
test.skip(!process.env.MOTORSPORT_GARAGE_VISUAL, 'opt-in Garage reference viewport and real-model checks');
for(const [width,height,locale,touch] of [[1200,760,'zh-TW',false],[1920,1080,'zh-TW',false],[820,1180,'zh-TW',true]]){
  test.describe(width+'x'+height,()=>{
    test.use({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
    test('showroom and both real models keep the requested device framing',async({page},info)=>{
      test.setTimeout(ciTimeout(50_000));
      await page.addInitScript(locale=>{localStorage.setItem('skyline-rush-locale',locale);localStorage.setItem('skyline-rush-music','off')},locale);
      await gotoHome(page);
      await openGarage(page,touch?'tap':'click');
      const garage=page.locator('#garage-screen');
      const brief=garage.locator('.garage-showroom-brief');
      const preview=garage.locator('#garage-preview');
      const rail = () => preview.evaluate(el => {
        const style = getComputedStyle(el, '::after');
        const car = JSON.parse(el.getAttribute('data-car-bounds') || 'null');
        return { visible: style.content !== 'none',
          clearance: car ? el.clientHeight * (1 - car.maxY) / 2 - parseFloat(style.height) : 0 };
      });
      if(touch){
        await expect(brief).toBeHidden();
        await expect(garage.locator('#garage-showroom-switch')).toBeHidden();
        expect((await rail()).visible).toBe(false);
      }
      else {
        await expect(garage).toHaveAttribute('data-showroom','true');
        await expect(brief).toContainText('天航 R2');
        const canvas=page.locator('#world');
        await expect(canvas).toHaveAttribute('data-garage-model-instances',/"studio":/,{timeout:ciTimeout(22_000)});
        const initialModel=await canvas.getAttribute('data-garage-model-instances');
        await expect(preview).toHaveAttribute('data-car-in-frame','true');
        await expect(preview).toHaveAttribute('data-car-bounds',/minX/);
        const b=await preview.getAttribute('data-car-bounds');
        console.log(width,height,'roadster',b);
        expect(JSON.parse(b).inFrame,b).toBe(true);
        expect((await rail()).clearance).toBeGreaterThan(16);
        await garage.locator('[data-car="crimson-gt"]').click();
        await expect(brief).toContainText('夜鋒 GT');
        await expect.poll(async () => {
          const mounted=await canvas.getAttribute('data-garage-model-instances');
          return mounted && mounted.includes('"studio":') && mounted!==initialModel;
        },{timeout:ciTimeout(22_000)}).toBe(true);
        await expect(preview).toHaveAttribute('data-car-in-frame','true');
        const c=await preview.getAttribute('data-car-bounds');
        console.log(width,height,'GT',c);
        expect(JSON.parse(c).inFrame,c).toBe(true);
        expect((await rail()).clearance).toBeGreaterThan(16);
        await page.emulateMedia({ forcedColors: 'active' });
        await expect.poll(async () => (await rail()).visible).toBe(false);
        await page.emulateMedia({ forcedColors: 'none' });
        await expect.poll(async () => (await rail()).visible).toBe(true);
      }
      await expect(garage.locator('canvas')).toHaveCount(1);
      await page.screenshot({path:info.outputPath('garage-device.png'),scale:'css'});
    });
  });
}
