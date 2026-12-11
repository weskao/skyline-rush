import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {createSceneryKit,terrainHeight} from '../src/world-tour-scenery.js';
import {detailPlan} from '../src/world-tour-scene.js';
import {solidParts} from '../src/world-tour-solid-parts.js';

test('upper Alpine approach retains both anchors and terrain sightlines instead of massive hut footings',()=>{
  const sites=new Map([[1008,1],[1059,-1],[1182,1],[1219,1],[1251,1],[1296,1],[1344,-1],[1388,1]]);
  const seen=new Map();
  for(let c=6;c<=14;c++){
    const stock=detailPlan('alpine',c,'high',false,false);
    const high=detailPlan('alpine',c,'high',false,true);
    for(const source of stock){
      const station=Math.round(source.distance);
      if(sites.get(station)!==source.side||source.kind!=='maintenance-hut')continue;
      const candidate=high.find(o=>o.distance===source.distance&&o.side===source.side);
      assert.deepEqual(candidate,{...source,kind:'rock-cut'}, 'existing footprint becomes an exposed rock face');
      assert.deepEqual(solidParts('alpine',source),[]);
      assert.deepEqual(solidParts('alpine',candidate),[]);
      seen.set(station,source.side);
    }
    const low=detailPlan('alpine',c,'low',false,true);
    assert.ok(low.filter(o=>o.kind==='maintenance-hut').every(o=>stock.some(s=>s.distance===o.distance&&s.kind===o.kind)));
  }
  assert.deepEqual(seen,sites);
  assert.ok(detailPlan('alpine',12,'high').some(o=>o.kind==='maintenance-hut'&&Math.round(o.distance)===1458));
});

test('the uphill granite feet meet the actual streamed Alpine terrain',()=>{
  const kit=createSceneryKit();
  let contacts=0;
  try{
    for(let chunk=7;chunk<=11;chunk++){
      const old=detailPlan('alpine',chunk,'high',true,false);
      const banks=[chunk-1,chunk,chunk+1].map(i=>kit.terrain('alpine',i,false,true,null,true,true));
      for(const bank of banks)bank.updateMatrixWorld(true);
      try{
        for(const item of detailPlan('alpine',chunk,'high',true,true)){
          if(item.kind!=='rock-cut'||!old.some(o=>o.kind==='maintenance-hut'&&o.distance===item.distance&&o.side===item.side))continue;
          const rock=kit.build('alpine',item.kind,item.size,true);
          kit.place(rock,'alpine',item.distance,item.side*item.offset,terrainHeight('alpine',item.distance,item.side,item.offset),true);
          rock.updateMatrixWorld(true);
          for(const x of [-.48,0,.48])for(const z of [-.48,0,.48]){
            const foot=rock.children[3].localToWorld(new Vector3(x,.5,z));
            const ray=new Raycaster(new Vector3(foot.x,foot.y+200,foot.z),new Vector3(0,-1,0));
            const hit=ray.intersectObjects(banks,true)[0];
            assert.ok(hit&&hit.point.y-foot.y>.25, 'the top lip of the support must also be buried so no large dark slab is visible');
            contacts++;
          }
        }
      } finally {
        for(const bank of banks)bank.traverse(o=>o.geometry?.dispose());
      }
    }
    assert.equal(contacts,72);
  } finally{kit.dispose();}
});
