import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from "three";
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { detailPlan, landmarkSafePlan, roadObstacles } from "../src/world-tour-scene.js";
import { isSolidProp } from "../src/world-tour-scenery.js";

test('Coastal Horizon cliff-side anchor assemblies add only geometry to the existing paired bank',()=>{
  const kit=createSceneryKit(), chunk=28, station=3384;
  const fresh=(low=false,runout=false,finiteDetails=!runout)=>kit.terrain('coastal',chunk,low,runout,null,true,finiteDetails);
  const roots=[fresh(),fresh(true),fresh(false,true),fresh(false,true,true)];
  try{
    const [main,low,endless,finiteWithRunout]=roots.map(root=>{
      assert.equal(root.children.length,1,'one existing paired bank pass');
      return root.children[0].geometry;
    });
    const base=88;
    const anchorsEnd=main.userData.coastalWindwardLedges.first;
    assert.equal(anchorsEnd,base+24,'one three-part rail foot/anchor before the rock ledges');
    assert.equal(main.attributes.color.count,main.attributes.position.count);
    assert.equal(main.attributes.coastalRelief.count,main.attributes.position.count);
    assert.ok(main.attributes.coastalRelief.array.slice(base,anchorsEnd).every(x=>x===0),'do not shade metal as cliff rock');
    assert.equal(low.attributes.position.count,56);
    assert.equal(endless.attributes.position.count,base);
    assert.deepEqual(finiteWithRunout.attributes.position.array,main.attributes.position.array,
      'finite race keeps its anchors while streaming the road beyond the finish');
    const route=trackFrame('coastal',station,true),p=main.attributes.position;
    const local=(i,v)=> (p.getX(i)-route.point.x)*v[0]+(p.getY(i)-route.point.y)*v[1]+(p.getZ(i)-route.point.z)*v[2];
    const points=Array.from({length:24},(_,j)=>j+base);
    assert.ok(points.every(i=>local(i,route.right)>13.3),'be certain all anchors remain outside the driving ribbon');
    const bottom=Math.min(...points.slice(0,8).map(i=>local(i,route.up)));
    assert.ok(bottom<terrainHeight('coastal',station,1,16.5)-.25,'foot sinks below the underlying seaward rock');
  }finally{
    roots.forEach(r=>r.children.forEach(mesh=>mesh.geometry.dispose()));
    kit.dispose();
  }
});

test('finite inshore rockfall nets share the packed pass, hug exact ground, and leave both legacy tiers unchanged',()=>{
  const kit=createSceneryKit();
  try {
    const starts=[];
    for(let i=24;i<=39;i++){
      const fresh=(low=false,endless=false)=>kit.terrain('coastal',i,low,endless,null,true,!endless);
      const [main,low,endless]=[fresh(),fresh(true),fresh(false,true)].map(root=>{
        assert.equal(root.children.length,1);
        return root.children[0];
      });
      assert.equal(main.material.transparent,false);
      assert.equal(low.geometry.userData.coastalNetStations,undefined);
      assert.equal(endless.geometry.userData.coastalNetStations,undefined);
      const {coastalNetStations,coastalNetStart}=main.geometry.userData;
      if(!coastalNetStations)continue;
      starts.push(...coastalNetStations);
      const ground=kit.terrain('coastal',i).children[0];
      const f=trackFrame('coastal',coastalNetStations[0],true);
      const p=main.geometry.getAttribute('position');
      const netEnd=main.geometry.userData.coastalWindwardParapet?.first??p.count;
      const net=Array.from({length:netEnd-coastalNetStart},(_,j)=>j+coastalNetStart);
      const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0)), point=new Vector3();
      for(const j of net){
        point.fromBufferAttribute(p,j);
        const sideways=(point.x-f.point.x)*f.right[0]+(point.z-f.point.z)*f.right[2];
        assert.ok(sideways<-17 && sideways>-36);
        ray.ray.origin.copy(point).y+=3;
        const [hit]=ray.intersectObject(ground,false);
        assert.ok(hit&&point.y-hit.point.y>.08&&point.y-hit.point.y<.20,'the net sits above the exact rock face');
        assert.equal(main.geometry.getAttribute('coastalRelief').getX(j),0);
      }
    }
    assert.deepEqual(starts,[3132,3524,3932,4406]);
  }finally{kit.dispose();}
});

test('remove only misplaced non-solid inland piers from the finite headland render plan',()=>{
  let removed=0;
  for(let chunk=24;chunk<40;chunk++){
    const original=landmarkSafePlan('coastal',chunk,false,true);
    const live=detailPlan('coastal',chunk,'high',true,true);
    const viewOnly=item=>item.kind==='pier'&&item.side===-1&&item.distance>=2900&&item.distance<4700&&!isSolidProp(item);
    assert.deepEqual(detailPlan('coastal',chunk,'high',true,false),original);
    assert.deepEqual(detailPlan('coastal',chunk,'low',true,true),detailPlan('coastal',chunk,'low',true,false));
    const headland=item=>item.distance<4700;
    assert.deepEqual(live.filter(headland),original.filter(headland).filter(item=>!viewOnly(item)));
    removed+=original.filter(headland).length-live.filter(headland).length;
  }
  assert.equal(removed,10);
  assert.deepEqual(roadObstacles('coastal'),[]);
});
