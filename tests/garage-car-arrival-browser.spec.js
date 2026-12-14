import { test, expect, gotoHome, openGarage } from './helpers/test.js';
test.use({ locale:'zh-TW', viewport:{width:390,height:844}, reducedMotion:'reduce', hasTouch:true });
test('real production Garage shows the requested Cyan artwork, then its loaded 3D model', async ({page},info)=>{
  let release; const wait = new Promise(r => { release=r; });
  await page.route(/\/models\/cars\/cyan-widebody-gt\/cyan-widebody-gt(?:-low)?\.glb$/, async r => { await wait; await r.continue(); });
  await gotoHome(page);
  await openGarage(page,'tap');
  const g=page.locator('#garage-screen');
  const c=g.locator('[data-car="cyan-widebody-gt"]');
  try {
    await c.tap();
    const box=g.locator('[data-garage-car-arrival="cyan-widebody-gt"]');
    await expect(box).toBeVisible();
    await expect(c).toHaveAttribute('aria-pressed','true');
    await expect(g.locator('[data-car="roadster"]')).toHaveAttribute('aria-pressed','false');
    await expect(box).toContainText('正在載入 蒼鋒 GT');
    const img=box.locator('img');
    await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth>0)).toBe(true);
    const a=await box.evaluate(n=>{
      const b=n.getBoundingClientRect(), t=n.querySelector('.garage-car-arrival-loading').getBoundingClientRect(), i=n.querySelector('img').getBoundingClientRect();
      return [b.left<=t.left&&b.right>=t.right&&b.top<=t.top&&b.bottom>=i.bottom&&t.bottom<=i.top,getComputedStyle(n,'::after').animationName];
    });
    expect(a).toEqual([true,'none']);
    if (process.env.MOTORSPORT_VISUAL) await g.locator('#garage-preview').screenshot({path:info.outputPath('cyan-loading.png'),scale:'css'});
  } finally { release(); }
  await expect(g.locator('.garage-car-arrival')).toBeHidden();
  await expect(c).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#world')).toHaveAttribute('data-garage-model','model');
  if (process.env.MOTORSPORT_VISUAL) await g.locator('#garage-preview').screenshot({path:info.outputPath('cyan-ready.png'),scale:'css'});
});
