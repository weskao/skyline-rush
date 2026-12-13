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


test('Alpine ridge descent and runoff replace four isolated non-solid huts with seated granite',()=>{
  const sites=new Map([[8623,3],[8691,1],[9976,0],[10027,2]]);
  const kit=createSceneryKit(), seen=new Set(), medium=new Set();
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,300);
  let contacts=0;
  try{
    for(const chunk of [71,72,83]){
      const natural=detailPlan('alpine',chunk,'high',true,false);
      const slots=natural.filter(x=>x.side<0&&sites.get(Math.round(x.distance))===x.slot);
      const pending=[chunk-1,chunk,chunk+1].map(n=>kit.terrain('alpine',n,false,true,null,true,true));
      for(const bank of pending)bank.updateMatrixWorld(true);
      try{
        for(const anchor of slots){
          const station=Math.round(anchor.distance);
          assert.equal(anchor.kind,'maintenance-hut');
          const select=x=>x.side===anchor.side&&x.distance===anchor.distance;
          const replacement=detailPlan('alpine',chunk,'high',true,true).find(select);
          assert.deepEqual(replacement,{...anchor,kind:'rock-cut'});
          assert.deepEqual(solidParts('alpine',anchor),[]);
          assert.deepEqual(solidParts('alpine',replacement),[]);
          seen.add(station);
          const ordinary=detailPlan('alpine',chunk,'medium',true,true).find(select);
          if(ordinary){assert.deepEqual(ordinary,replacement);medium.add(station);}
          assert.deepEqual(detailPlan('alpine',chunk,'low',true,true).find(select),
            detailPlan('alpine',chunk,'low',true,false).find(select));
          const rock=kit.build('alpine','rock-cut',anchor.size,true);
          kit.place(rock,'alpine',anchor.distance,anchor.side*anchor.offset,
            terrainHeight('alpine',anchor.distance,anchor.side,anchor.offset),true);
          rock.updateMatrixWorld(true);
          for(const x of [-.48,0,.48])for(const z of [-.48,0,.48]){
            const foot=rock.children[3].localToWorld(new Vector3(x,.5,z));
            ray.ray.origin.set(foot.x,foot.y+200,foot.z);
            const hit=ray.intersectObjects(pending,true)[0];
            assert.ok(hit&&hit.point.y-foot.y>.25,`footing above the drawn slope at ${station} m`);
            contacts++;
          }
        }
      }finally{
        for(const bank of pending)bank.traverse(x=>x.geometry?.dispose());
      }
    }
    assert.deepEqual(seen,new Set(sites.keys()));
    assert.deepEqual(medium,new Set([8691,9976,10027]));
    assert.equal(contacts,36);
    assert.equal(detailPlan('alpine',72,'high').find(x=>Math.round(x.distance)===8664).kind,'maintenance-hut');
  }finally{kit.dispose();}
});


test('the existing rock cut behind the Alpine finish no longer exposes a vertical plinth',()=>{
  const kit=createSceneryKit(), levels=[82,83,84].map(i=>kit.terrain('alpine',i,false,true,null,true,true));
  try{
    const find=x=>x.side===-1&&Math.round(x.distance)===10004;
    const old=detailPlan('alpine',83,'high',true,false).find(find);
    const item=detailPlan('alpine',83,'high',true,true).find(find);
    assert.equal(old.kind,'rock-cut');
    assert.deepEqual(old,item,'move only the visible base, not the scenery anchor');
    assert.deepEqual(solidParts('alpine',item),[]);
    const rise=terrainHeight('alpine',item.distance,item.side,item.offset);
    const make=(finite,facets=true)=>{
      const rock=kit.build('alpine','rock-cut',item.size,facets);
      kit.place(rock,'alpine',item.distance,item.side*item.offset,rise,finite);
      rock.updateMatrixWorld(true);
      return rock;
    };
    const rock=make(true), endless=make(false), base=rock.children[3];
    assert.ok(base.position.y+base.scale.y/2<endless.children[3].position.y+endless.children[3].scale.y/2-1,
      'the stock plinth must retain its old height only in Endless');
    const matrices=g=>g.children.map(x=>[...x.matrixWorld.elements]);
    assert.deepEqual(matrices(make(true,false)),matrices(make(false,false)),'Low keeps the old surfaces');
    for(const bank of levels)bank.updateMatrixWorld(true);
    for(const x of [-.48,0,.48])for(const z of [-.48,0,.48]){
      const foot=base.localToWorld(new Vector3(x,.5,z));
      const hit=new Raycaster(new Vector3(foot.x,foot.y+200,foot.z),new Vector3(0,-1,0)).intersectObjects(levels,true)[0];
      assert.ok(hit&&hit.point.y-foot.y>.25,'bury the actual plinth behind the visible slope');
    }
  }finally{
    for(const bank of levels)bank.traverse(x=>x.geometry?.dispose());
    kit.dispose();
  }
});
