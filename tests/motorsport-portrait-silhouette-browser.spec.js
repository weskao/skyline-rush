import { ciTimeout } from './helpers/ci.js';
import {test,HERO_MODEL} from './helpers/gameplay-browser.js';
import {expect,waitForHome,waitForWorldFrame} from './helpers/test.js';
test.skip(!process.env.MOTORSPORT_PORTRAIT_VISUAL, 'opt-in live portrait framing evidence');
const target = process.env.SKYL_PORTRAIT_PICK;
for(const [width,height,locale] of [[390,844,'en'],[360,800,'zh-TW'],[480,932,'zh-TW']]){
  test.describe(width+'x'+height,()=>{
    test.skip(target && target!==String(width),'select one probe viewport');
    test.use({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    test.beforeEach(async({page})=>page.addInitScript(locale=>{
      localStorage.setItem('skyline-rush-locale',locale);
      localStorage.setItem('skyline-rush-music','off');
    },locale));
    test('projects only visible car geometry against the actual portrait Home controls',async({gameplayPage:page},info)=>{
      test.setTimeout(ciTimeout(50_000));
      await waitForHome(page);
      await waitForWorldFrame(page);
      const world=page.locator('#world');
      await expect(world).toHaveAttribute('data-home-hero','true');
      await expect.poll(()=>page.evaluate(()=>Math.abs(window.gameScene.player.userData.wheels[0].rotation.z))).toBeLessThan(.04);
      await expect.poll(()=>page.evaluate(model=>window.gameScene.player.children.some(el=>el.userData.garageModel===model),HERO_MODEL),{timeout:ciTimeout(22_000)}).toBe(true);
      const measure=()=>page.evaluate(model=>{
        const {player,camera} = window.gameScene;
        const v=player.position.clone();
        const bounds={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
        const current=player.children.find(el=>el.userData.garageModel===model);
        current.updateWorldMatrix(true,true);
        current.traverseVisible(mesh=>{
          if(!mesh.isMesh||!mesh.layers.test(camera.layers)||!mesh.geometry.attributes.position)return;
          const positions=mesh.geometry.attributes.position;
          for(let i=0;i<positions.count;i++){
            mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).project(camera);
            const x=(v.x+1)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
            bounds.left=Math.min(bounds.left,x);bounds.right=Math.max(bounds.right,x);
            bounds.top=Math.min(bounds.top,y);bounds.bottom=Math.max(bounds.bottom,y);
          }
        });
        const top=document.getElementById('home-mode-preview').getBoundingClientRect();
        const bottom=document.querySelector('.lobby-race-heading').getBoundingClientRect();
        return {bounds,coverage:(bounds.right-bounds.left)/innerWidth,topGap:bounds.top-top.bottom,bottomGap:bottom.top-bounds.bottom};
      },HERO_MODEL);
      const minCoverage = width===390 && HERO_MODEL==='roadster2' ? .78 : .63;
      await expect.poll(async()=>{
        const m=await measure();
        if(m.coverage<minCoverage||m.bounds.left<=5||m.bounds.right>=width-5||m.topGap<=5||m.bottomGap<=18)
          return JSON.stringify(m);
        return 'fits';
      },{timeout:ciTimeout(10_000)}).toBe('fits');
      const m=await measure();
      await info.attach('geometry.json',{body:JSON.stringify(m),contentType:'application/json'});
      console.log(width,height,m);
      const markers=()=>page.evaluate(()=>window.gameScene.scene.getObjectByName('Nitro pickups').children.filter(mesh=>mesh.visible).length);
      expect(await markers()).toBe(0);
      const route=await page.locator('#daily-card-route').boundingBox();
      const daily=await page.locator('#daily-card-start').boundingBox();
      expect(route.width).toBeGreaterThan(100);
      expect(route.x+route.width).toBeLessThan(daily.x);
      await expect(page.locator('#start-button')).toBeInViewport({ratio:1});
      await page.screenshot({path:info.outputPath('real-home-'+width+'.png'),scale:'css'});
      if(width===480){
        await page.locator('#start-button').tap();
        await expect(page.locator('body')).toHaveAttribute('data-phase','racing',{timeout:ciTimeout(22_000)});
        await expect.poll(markers).toBeGreaterThan(0);
      }
    });
  });
}
