import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { auroraFirCompanions } from '../src/aurora-forest-bands.ts';

const finishStations = [8979,9030,9094,9145,9417,9472,9523,9587,9808,9859,9910,9931];

test('Aurora uses seated two-sided finish firs in existing layers without affecting Low or Endless', () => {
  const route=classicRoadRoute('aurora'),scene=new Scene(),terrain=createAuroraEscarpment(scene);
  const kit=createClassicTrackScenery(scene),matrix=new Matrix4(),ray=new Raycaster();
  const lanes=auroraFirCompanions(8640,10020,'high');
  try {
    assert.deepEqual(lanes.map(t=>t.station),finishStations,'include the surveyed finish approach');
    assert.ok(lanes.filter(t=>t.lane<0).length>=6&&lanes.filter(t=>t.lane>0).length>=5);
    assert.equal(auroraFirCompanions(8640,10020,'medium').length,6);
    assert.deepEqual(auroraFirCompanions(8640,10020,'low'),[]);
    kit.update('aurora',route,8760,'high',true);
    const layers=kit.groups.aurora.children;
    assert.deepEqual(layers.map(layer=>layer.count),[36,36,36,24],'reuse the four existing instancing layers');
    const roots=lanes.map(a=>route.point(a.station,a.lane));
    for(const [i,t] of lanes.entries()){
      const [x,z]=roots[i], [ox,oz]=route.point(t.station);
      const stock=Array.from({length:26},(_,slot)=>8400+60*slot).map(station=>{
        const bay=Math.abs(Math.round(station/60)),side=bay%2?1:-1;
        return route.point(station,side*(49+bay*11%33));
      });
      assert.ok(Math.abs(t.lane)-t.radius>=30,'keep silhouettes beyond the playable shoulder');
      assert.ok(stock.every(([sx,sz])=>Math.hypot(sx-x,sz-z)>t.radius+10),'new crowns do not replace the current tree row');
      assert.ok(roots.slice(0,i).every(([px,pz],j)=>Math.hypot(px-x,pz-z)>lanes[j].radius+t.radius+4));
      terrain.update(route,t.station,'high');
      scene.updateMatrixWorld(true);
      const escarpment=scene.getObjectByName('Aurora snow-layered escarpment');
      layers[1].getMatrixAt(24+i,matrix);
      const p=new Vector3().setFromMatrixPosition(matrix);
      assert.ok(Math.hypot(p.x-x,p.z-z)<.002);
      const bottom=p.y-route.elevation(t.station)-t.trunkHeight/2;
      for(let j=0;j<33;j++){
        const angle=j*Math.PI/16,r=j===32?0:t.trunkWidth*.28;
        ray.set(new Vector3(x-ox+Math.cos(angle)*r,85,z-oz+Math.sin(angle)*r),new Vector3(0,-1,0));
        const hit=ray.intersectObject(escarpment,false)[0];
        assert.ok(hit&&hit.point.y-bottom>.10&&hit.point.y-bottom<1.10,`root stays seated at ${t.station} m`);
      }
    }
    kit.update('aurora',route,8760,'high',false);
    assert.deepEqual(layers.map(layer=>layer.count),[24,24,24,24]);
  } finally {
    terrain.dispose(); kit.dispose();
  }
});

test('Aurora buffers fit the busiest possible tree window instead of all course trees', () => {
  const kit=createClassicTrackScenery(new Scene()),route=classicRoadRoute('aurora');
  try {
    const layers=kit.groups.aurora.children;
    const peak=Math.max(...Array.from({length:175},(_,i)=>{
      const first=i*60-120;
      return auroraFirCompanions(first,first+23*60,'high').length;
    }));
    assert.deepEqual(layers.map(layer=>layer.instanceMatrix.count),[24+peak,24+peak,24+peak,24],
      'allocate only slots that can appear together');
    for(let metres=0;metres<=10080;metres+=60){
      kit.update('aurora',route,metres,'high',true);
      assert.ok(layers.every(layer=>layer.count<=layer.instanceMatrix.count));
    }
  }finally{kit.dispose();}
});
