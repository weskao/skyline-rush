import { clickLobbyOption } from './helpers/home-lobby.js';
import { test } from './helpers/gameplay-browser.js';
import { expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const IDS=['coast','neon','canyon','aurora','spiral','taipei','tokyo','alpine','coastal','cosmic'];
const TOUR=new Set(['taipei','tokyo','alpine','coastal','cosmic']);

for(const id of IDS){
  test(`Endless ${id}: unlocked route, true continuation, bounded graphics and original scenery style`,
    async({gameplayPage:page},info)=>{
      test.setTimeout(ciTimeout(120000));
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.evaluate(ids=>localStorage.setItem('skyline-rush-unlocked',JSON.stringify(ids)),IDS);
      await page.reload();
      if(await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await clickLobbyOption(page, 'button[data-race-mode="endless"]');
      const choice=page.locator(`[data-track="${id}"]`);
      await expect(choice).toBeEnabled();
      await clickLobbyOption(page, `[data-track="${id}"]`);
      await expect(choice).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#track-length')).toContainText('ENDLESS');
      await expect(page.locator('#start-button')).toBeEnabled();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase','racing',{timeout:ciTimeout(15000)});
      const observations=[];
      for(const distance of [25000,50000,85000]){
        await page.evaluate(d=>{
          const car=window.gameplay.race.player;
          Object.assign(car,{distance:d,speed:60,x:0,altitude:0,cooldown:3});
        },distance);
        await expect.poll(()=>page.evaluate(()=>window.gameplay.race.player.distance)).toBeGreaterThan(distance);
        await page.waitForTimeout(140);
        observations.push(await page.evaluate(()=>{
          const race=window.gameplay.race,{scene,renderer}=window.gameScene;
          let nodes=0,chunkCount=0,visibleScenery=0;
          scene.traverse(obj=>{
            nodes++;
            if(obj.name?.includes('chunk-') && obj.name?.includes('world-tour-'))chunkCount++;
            if(obj.visible && obj.isMesh && obj.parent?.name?.includes('world-tour-'))visibleScenery++;
          });
          // Traffic is instanced (traffic-fleet.ts): the painted mesh of each style holds one instance per car drawn.
          const trafficRendered=scene.getObjectByName('Traffic').children.filter(mesh=>mesh.visible&&mesh.instanceColor)
            .reduce((sum,mesh)=>sum+mesh.count,0);
          return {nodes,chunkCount,visibleScenery,trafficRendered,geometries:renderer.info.memory.geometries,
            textures:renderer.info.memory.textures,programs:renderer.info.programs?.length,
            props:race.props?.length||0,traffic:race.traffic.length,pickups:race.pickups.length,rings:race.rings.length,
            phase:race.phase,trackId:race.trackId};
        }));
      }
      expect(observations.every(o=>o.phase==='racing'&&o.trackId===id)).toBe(true);
      // A 5-chunk window, per chunk at most 5 pickup runs of 4 and 3 rings + a 6-ring train + a 4-ring row (user,
      // 2026-11-03; same bounds as tests/endless-highway.test.js). The old 20/15 predated the 2026-11-02 trains.
      expect(observations.map(o=>[o.traffic,o.pickups,o.rings]).filter(([t,p,r])=>t>40||p>5*5*4||r>5*(3+6+4)),`${id} streamed items`).toEqual([]);
      expect(observations.every(o=>o.trafficRendered>0),
        `${id} must draw actual NPC cars past the finite sprint finish`).toBe(true);
      if(TOUR.has(id)){
        expect(observations.every(o=>o.chunkCount>0&&o.chunkCount<=15),`${id} scenes must keep streaming beyond finish`).toBe(true);
        expect(observations.every(o=>o.props<150),`${id} solid props must be bounded`).toBe(true);
      }
      const first=observations[1],last=observations[2];
      // Different 120 m scenery windows contain different numbers of authored
      // meshes. Node counts can fluctuate slightly even when old chunks are
      // evicted; GPU resources must still stay within the strict fixed budget.
      await page.screenshot({path:`test-results/race-mode-endless-${id}-85km.png`,animations:'disabled'});
      expect(last.nodes,`${id} scene nodes must remain bounded despite scenery variation`)
        .toBeLessThanOrEqual(Math.ceil(first.nodes*1.03));
      for(const field of ['geometries','textures','programs'])
        expect(last[field],`${id} ${field} must remain bounded as distance grows`).toBeLessThanOrEqual(first[field]+12);
      expect(errors).toEqual([]);
    });
}
