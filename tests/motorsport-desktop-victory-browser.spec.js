import { ciTimeout } from './helpers/ci.js';
import {test} from './helpers/gameplay-browser.js';
import {expect,settled,waitForHome,waitForWorldFrame} from './helpers/test.js';
test.skip(!process.env.MOTORSPORT_VICTORY_VISUAL, 'opt-in verification of the desktop victory-only imagery');
const locale = process.env.MOTORSPORT_VICTORY_LOCALE === 'zh-TW' ? 'zh-TW' : 'en';
test.use({viewport:{width:1440,height:900},hasTouch:false,reducedMotion:'reduce'});
test.beforeEach(async({page})=>page.addInitScript(locale=>{
  performance.setResourceTimingBufferSize(2000);
  localStorage.setItem('skyline-rush-locale',locale);
  localStorage.setItem('skyline-rush-music','off');
  localStorage.setItem('skyline-rush-sound','off');
},locale));
test('capture desktop victory and ordinary result with real settlement',async({gameplayPage:page},info)=>{
  test.setTimeout(ciTimeout(60_000));
  const body = page.locator('body');
  await waitForHome(page);
  await waitForWorldFrame(page);
  const imageryRequests = () => page.evaluate(() =>
    performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.endsWith('/victory-driver@3x.webp')).length);
  const laurelRequests = () => page.evaluate(() =>
    performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.endsWith('/victory-laurel.svg')).length);
  expect(await imageryRequests()).toBe(0);
  expect(await laurelRequests()).toBe(0);
  const overlay = page.locator('#race-overlay');
  const content = overlay.locator('.overlay-content');
  const stage = overlay.locator(':scope > .result-winner-hero');
  const podiumStyle = () => stage.evaluate(element => {
    const art = getComputedStyle(element, '::after');
    return {image:art.backgroundImage,size:art.backgroundSize,content:art.content,hit:art.pointerEvents};
  });
  for (const [kind,opener] of [['victory','#start-button'],['complete','#again-button']]) {
    await page.locator(opener).click();
    await expect(body).toHaveAttribute('data-phase',/countdown|racing/);
    await page.evaluate(()=>window.gameplay.race.countdown=.01);
    await expect(body).toHaveAttribute('data-phase','racing',{timeout:ciTimeout(30_000)});
    await page.evaluate(kind=>{
      const race=window.gameplay.race;
      race.elapsed=80;
      Object.assign(race.player,{distance:race.length-10,speed:60});
      if(kind==='complete') for(const rival of race.rivals) rival.finishTime=1;
    },kind);
    await expect(body).toHaveAttribute('data-phase','finished');
    await settled(page.locator('#race-overlay .overlay-content'));
    await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome',kind);
    await expect(page.locator('#again-button')).toBeInViewport({ratio:1});
    const art = await podiumStyle();
    const stats = page.locator('#result-stats');
    // The first-place rank cell is visually hidden (screen readers only); the emblem shows the rank.
    const textFits = await stats.locator(':scope > div:not(:first-child) > strong').evaluateAll(values => values.every(value => {
      const enclosing = value.closest('div').getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(value);
      const measured = range.getBoundingClientRect();
      return measured.left >= enclosing.left - 0.5 && measured.right <= enclosing.right + 0.5;
    }));
    expect(textFits).toBe(true);
    if(kind==='victory') {
      expect(art.image).toContain('/victory-driver@3x.webp');
      expect(art.hit).toBe('none');
      expect(art.size.split(',')[0]).toBe('contain');
      expect(art.image).toContain('radial-gradient');
      expect(art.content).toBe('""');
      await expect.poll(imageryRequests).toBeGreaterThanOrEqual(1);
      expect(await stage.evaluate(async element => {
        const url = getComputedStyle(element,'::after').backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
        if (!url) return null;
        const img = new Image();
        img.src = url;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      })).toEqual([1020,1320]);
      const rank = stats.locator(':scope > div').first().locator('strong');
      await expect(rank).toHaveText(/1\s*\/\s*8/);
      const hero = stats.locator('.desktop-result-winning-emblem');
      await expect(hero).toHaveAttribute('aria-hidden','true');
      const headline = hero.locator('strong');
      await expect(headline).toHaveText(await rank.textContent());
      const winnerEmblem = await headline.evaluate(node => {
        const rankBox = node.getBoundingClientRect(), row = node.parentElement.getBoundingClientRect();
        const left = getComputedStyle(node, '::before'), right = getComputedStyle(node, '::after');
        return {
          size: parseFloat(getComputedStyle(node).fontSize), width: rankBox.width,
          fits: rankBox.left >= row.left && rankBox.right <= row.right,
          sides: [left, right].map(style => ({ source: style.backgroundImage, hit: style.pointerEvents })),
        };
      });
      expect(winnerEmblem.size).toBeGreaterThanOrEqual(136);
      expect(winnerEmblem.fits).toBe(true);
      expect(winnerEmblem.width).toBeGreaterThanOrEqual(300);
      for (const side of winnerEmblem.sides) {
        expect(side.source).toContain('/victory-laurel.svg');
        expect(side.hit).toBe('none');
      }
      await expect.poll(laurelRequests).toBe(1);
      const next = overlay.locator('#next-button');
      await expect(next).toBeInViewport({ratio:1});
      await expect(overlay).toHaveAttribute('data-action-rail','');
      const rail = overlay.locator('.overlay-buttons');
      const track = rail.locator('#choose-track');
      const history = rail.locator('[data-open-history]');
      const again = rail.locator('#again-button');
      const [chooseBox,againBox,nextBox,statsBox] = await Promise.all([
        track.boundingBox(),again.boundingBox(),next.boundingBox(),stats.boundingBox(),
      ]);
      expect(chooseBox.x+chooseBox.width).toBeLessThan(againBox.x);
      expect(againBox.x+againBox.width).toBeLessThan(nextBox.x);
      expect(againBox.y).toBeCloseTo(nextBox.y,0);
      expect(nextBox.y).toBeGreaterThan(statsBox.y+statsBox.height);
      expect(nextBox.height).toBeGreaterThanOrEqual(44);
      const signIn = overlay.locator('#result-cloud-login');
      if (await signIn.isVisible()) await expect(signIn).toBeInViewport({ratio:1});
      expect(await next.evaluate(button => {
        const rect=button.getBoundingClientRect();
        return getComputedStyle(button,'::before').clipPath.startsWith('polygon(') &&
          button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
      })).toBe(true);
      await track.focus();
      await page.keyboard.press('Tab');
      await expect(history).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(again).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(next).toBeFocused();
      await page.setViewportSize({width:1100,height:720});
      await expect(overlay).not.toHaveAttribute('data-action-rail','');
      await expect(hero).toBeVisible();
      await expect(next).toBeFocused();
      await page.setViewportSize({width:1440,height:900});
      await expect(overlay).toHaveAttribute('data-action-rail','');
      await expect(hero).toBeVisible();
      await expect(next).toBeFocused();
    } else {
      await expect(overlay).not.toHaveAttribute('data-action-rail','');
      expect(art.image).toBe('none');
      await expect(stats.locator('.result-trophy-art')).toHaveCount(0);
      await expect(stats.locator('.desktop-result-winning-emblem')).toHaveCount(0);
      const rank = stats.locator(':scope > div').first().locator('strong');
      await expect(rank).toHaveText(/8\s*\/\s*8/);
      expect(await rank.evaluate(node => getComputedStyle(node, '::before').backgroundImage)).toBe('none');
    }
    await page.screenshot({path:info.outputPath('desktop-results-'+kind+'.png'),scale:'css'});
  }
});
