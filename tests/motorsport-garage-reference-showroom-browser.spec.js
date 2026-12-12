import {test,expect,gotoHome,openGarage,waitForWorldFrame} from './helpers/test.js';
import {ciTimeout} from './helpers/ci.js';

test.use({ viewport:{width:1440,height:900}, reducedMotion:'reduce' });
test('desktop landing frames the actual car and leaves the road camera and Studio available',async({page},info)=>{
  test.setTimeout(ciTimeout(120_000));
  await gotoHome(page);
  const canvas = await page.locator('#world').elementHandle();
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  const preview = garage.locator('#garage-preview');
  const brief = garage.locator('.garage-showroom-brief');
  const toggle = garage.locator('#garage-showroom-switch');
  const dock = garage.locator('#showcase-camera-dock');
  await expect(garage).toHaveAttribute('data-showroom','true');
  await expect(brief).toContainText('Stratosway R2');
  await expect(brief).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed','true');
  await expect(preview).toHaveAttribute('data-car-bounds',/minX/);
  const bounds = JSON.parse(await preview.getAttribute('data-car-bounds'));
  expect(bounds.inFrame, JSON.stringify(bounds)).toBe(true);
  expect((bounds.maxX+bounds.minX)/2).toBeGreaterThan(.15);
  expect((bounds.maxX-bounds.minX)/2).toBeGreaterThan(.43);
  expect(await canvas.evaluate(el=>el.parentElement?.id)).toBe('garage-preview');
  const trim = () => preview.evaluate(el => {
    const style = getComputedStyle(el, '::after');
    const bounds = JSON.parse(el.getAttribute('data-car-bounds'));
    return { visible: style.content !== 'none', height: parseFloat(style.height),
      clearance: el.clientHeight * (1 - bounds.maxY) / 2 - parseFloat(style.height),
      pointerEvents: style.pointerEvents, background: style.backgroundImage };
  });
  const rail = await trim();
  expect(rail.visible).toBe(true);
  expect(rail.height).toBeGreaterThan(80);
  expect(rail.clearance).toBeGreaterThan(16);
  expect(rail.pointerEvents).toBe('none');
  expect(rail.background).toContain('repeating-linear-gradient');
  await page.screenshot({path:info.outputPath('showroom-wide-real.png'),scale:'css'});
  await garage.locator('[data-car="crimson-gt"]').click();
  await expect(brief).toContainText('Vantaire GT');
  await expect(brief).toContainText('Preview');
  await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('aria-pressed','true');
  await expect(preview).toHaveAttribute('data-car-in-frame','true');
  await toggle.click();
  await expect(garage).not.toHaveAttribute('data-showroom','true');
  await expect(dock).toBeVisible();
  await toggle.click();
  await expect(garage).toHaveAttribute('data-showroom','true');
  await garage.locator('#showcase-camera-next').click();
  await expect(garage).not.toHaveAttribute('data-showroom','true');
  await garage.locator('#garage-studio-open').click();
  await expect(garage).toHaveAttribute('data-page','studio');
  await expect(brief).toBeHidden();
  // Studio deliberately clears the Home bounds while its own first frame is being drawn.
  await expect.poll(() => preview.evaluate(el => getComputedStyle(el, '::after').content)).toBe('none');
  await expect(toggle).toBeHidden();
  await expect(preview).toHaveAttribute('data-car-in-frame','true');
  await garage.locator('#garage-close').click();
  await expect(garage).toBeHidden();
  await expect.poll(() => canvas.evaluate(el=>el.parentElement?.id)).toBe('app');
  await expect(page.locator('#garage-button')).toBeFocused();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase','racing',{timeout:ciTimeout(40_000)});
  await expect(page.locator('#countdown')).toBeHidden();
  await waitForWorldFrame(page);
  await page.screenshot({path:info.outputPath('first-race-after-showroom.png'),scale:'css'});
});
