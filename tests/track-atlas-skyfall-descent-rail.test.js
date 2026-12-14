import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';

test('the waterfall descent gets a continuous outer rail in only two streamed batches, off the playable surface', () => {
  const high=createSkyfallWorld(new Scene(),'high');
  const low=createSkyfallWorld(new Scene(),'low');
  try{
    const focus={edgeId:'descent',localS:1260};
    high.setFocus([focus]);low.setFocus([focus]);
    const rails=[];
    high.group.traverse(o=>{if(o.name==='Skyfall descent outer rail')rails.push(o);});
    assert.equal(rails.length,2,'visible descent guard spans two contiguous streamed sections');
    assert.equal(rails[0].material,rails[1].material,'the existing opaque bridge palette is reused');
    assert.equal(rails[0].material.transparent,false);
    assert.equal(low.group.getObjectByName('Skyfall descent outer rail'),undefined);
    const frame=sampleSkyfallRoad('descent',1260);
    const center=new Vector3(frame.point.x,frame.point.y,frame.point.z);
    const right=new Vector3(...frame.right),up=new Vector3(...frame.up);
    const seam=center.clone().addScaledVector(right,frame.width*.5+.65-.095).addScaledVector(up,.98-.065);
    // GPU buffer coordinates are Float32 even at large signed world metres.
    const packedSeam=new Vector3(...seam.toArray().map(Math.fround));
    const v=new Vector3();
    for(const rail of rails){
      const a=rail.geometry.attributes.position;
      assert.ok(a.count>50 && rail.geometry.attributes.color.count===a.count);
      assert.ok(Array.from({length:a.count},(_,i)=>v.fromBufferAttribute(a,i).equals(packedSeam)).some(Boolean),
        'both streamed pieces must contain the exact same endpoint section');
      assert.ok(rail.geometry.index.count/3<1200);
      const from=Number(rail.parent.name.split(':').at(-1))*420;
      const stations=Array.from({length:421},(_,i)=>sampleSkyfallRoad('descent',from+i));
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i);
        const nearest=stations.reduce((best,f)=>{
          const distance=(v.x-f.point.x)**2+(v.z-f.point.z)**2;
          return distance<best[0]?[distance,f]:best;
        },[Infinity,stations[0]])[1];
        const rel=v.clone().sub(new Vector3(nearest.point.x,nearest.point.y,nearest.point.z));
        const lowerMount=rel.dot(new Vector3(...nearest.up)) < -.045;
        const margin=lowerMount?-.14:.20;
        assert.ok(rel.dot(new Vector3(...nearest.right))>nearest.width*.5+margin,
          'only the mounting lip may reach under the edge; rail and markers remain outside the lane');
      }
    }
    let released=0;
    for(const mesh of rails)mesh.geometry.addEventListener('dispose',()=>released++);
    high.setFocus([{edgeId:'approach',localS:0}]);
    assert.equal(released,2,'no rail geometry kept when the streamed sections leave');
  } finally { high.dispose();low.dispose(); }
});
