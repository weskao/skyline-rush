import { ciTimeout } from './helpers/ci.js';
import {test, expect} from '@playwright/test';
import {gotoHome, markStartupSeen, waitForWorldFrame} from './helpers/test.js';
test.skip(!process.env.MOTORSPORT_NATIVE_FOLD, 'native Chromium CDP display-feature replay');
test.use({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
test('browser-native fold and hinge shift keep both Home controls within a pane',async({page},info)=>{
  test.setTimeout(ciTimeout(45_000));
  await markStartupSeen(page);
  await page.addInitScript(()=>{
    localStorage.setItem('skyline-rush-whats-new-seen-v1','999.0.0');
    localStorage.setItem('skyline-rush-music','off');
  });
  const cdp=await page.context().newCDPSession(page);
  const metrics={width:844,height:390,screenWidth:844,screenHeight:390,deviceScaleFactor:1,mobile:true};
  const set=offset=>cdp.send('Emulation.setDeviceMetricsOverride',{...metrics,displayFeature:{orientation:'vertical',offset,maskLength:24}});
  const read=()=>page.evaluate(()=>{
    const root=getComputedStyle(document.body);
    const paneA=root.getPropertyValue('--fold-pane-left-end').trim();
    const paneB=root.getPropertyValue('--fold-pane-right-start').trim();
    return {
      width:innerWidth,
      axis:document.body.dataset.foldAxis??null,
      panes:window.viewport?.segments?.map(({x,width})=>[x,width])??null,
      paneA,paneB,
      targets:['#start-button','#showcase-camera-next'].map(selector=>{
        const button=document.querySelector(selector);
        const {left,top,right,width,height}=button.getBoundingClientRect();
        return {selector,left,right,width,height,hit:button.contains(document.elementFromPoint(left+width/2,top+height/2))};
      }),
    };
  });
  await gotoHome(page);
  await waitForWorldFrame(page);
  await set(410);
  await cdp.send('Emulation.setDevicePostureOverride',{posture:{type:'folded'}});
  await expect.poll(async()=> (await read()).panes).toEqual([[0,410],[434,410]]);
  await expect.poll(async()=> (await read()).axis).toBe('vertical');
  const first=await read();
  await set(370);
  await expect.poll(async()=> (await read()).panes).toEqual([[0,370],[394,450]]);
  await expect.poll(async()=> (await read()).paneA).toBe('370px');
  const moved=await read();
  await cdp.send('Emulation.setDeviceMetricsOverride',metrics);
  await cdp.send('Emulation.clearDisplayFeaturesOverride');
  await cdp.send('Emulation.clearDevicePostureOverride');
  await expect.poll(async()=> (await read()).axis).toBe(null);
  const unfolded=await read();
  await info.attach('fold-native', {body:JSON.stringify({first,moved,unfolded}),contentType:'application/json'});
  for(const [sample,left,right] of [[first,410,434],[moved,370,394]]){
    expect.soft(sample.width).toBe(844);
    expect.soft(sample.axis).toBe('vertical');
    expect.soft(sample.paneA).toBe(left+'px');
    expect.soft(sample.paneB).toBe(right+'px');
    for(const button of sample.targets){
      expect.soft(button.height,button.selector).toBeGreaterThanOrEqual(44);
      expect.soft(button.hit,button.selector).toBe(true);
      expect.soft(button.right<=left||button.left>=right,button.selector+' away from hinge').toBe(true);
    }
  }
});

test.describe('native tabletop', () => {
  test.use({ viewport: { width: 600, height: 900 } });

  test('native horizontal hinge movement refreshes the top and bottom pane boundaries', async ({ page }) => {
    test.setTimeout(ciTimeout(45_000));
    await markStartupSeen(page);
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
      localStorage.setItem('skyline-rush-music', 'off');
    });
    const cdp = await page.context().newCDPSession(page);
    const metrics = { width: 600, height: 900, screenWidth: 600, screenHeight: 900, deviceScaleFactor: 1, mobile: true };
    const fold = offset => cdp.send('Emulation.setDeviceMetricsOverride', {
      ...metrics, displayFeature: { orientation: 'horizontal', offset, maskLength: 30 },
    });
    const read = () => page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return {
        height: innerHeight,
        axis: document.body.dataset.foldAxis ?? null,
        panes: window.viewport?.segments?.map(({ y, height }) => [y, height]) ?? null,
        paneA: style.getPropertyValue('--fold-pane-top-end').trim(),
        paneB: style.getPropertyValue('--fold-pane-bottom-start').trim(),
      };
    });
    await gotoHome(page);
    await waitForWorldFrame(page);
    await fold(435);
    await cdp.send('Emulation.setDevicePostureOverride', { posture: { type: 'folded' } });
    await expect.poll(read).toEqual({
      height: 900, axis: 'horizontal', panes: [[0, 435], [465, 435]], paneA: '435px', paneB: '465px',
    });
    await fold(395);
    await expect.poll(read).toEqual({
      height: 900, axis: 'horizontal', panes: [[0, 395], [425, 475]], paneA: '395px', paneB: '425px',
    });
    const start = await page.locator('#start-button').boundingBox();
    expect(start.height).toBeGreaterThanOrEqual(44);
    expect(start.y >= 425 || start.y + start.height <= 395).toBe(true);
    await cdp.send('Emulation.setDeviceMetricsOverride', metrics);
    await cdp.send('Emulation.clearDevicePostureOverride');
    await expect.poll(read).toEqual({
      height: 900, axis: null, panes: [[0, 900]], paneA: '', paneB: '',
    });
  });
});
