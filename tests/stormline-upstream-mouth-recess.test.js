import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineFloodway } from '../src/courses/stormline-floodway.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

test('the first floodway opening is recessed away from the approaching camera without touching Low or the downstream mouth',()=>{
  const asset=createStormlineFloodway();
  try{
    const g=asset.mesh.geometry,p=g.attributes.position, [upstream,downstream]=g.userData.floodMouths;
    const a=sampleStormlineRoad('flood-street',0).point,b=sampleStormlineRoad('flood-street',1).point;
    const d=Math.hypot(a[0]-b[0],a[2]-b[2]), x=(a[0]-b[0])/d,z=(a[2]-b[2])/d;
    const station=i=>(p.getX(i)-a[0])*x+(p.getZ(i)-a[2])*z;
    const stock=p.array.slice(), index=g.index.array.slice(), rear=upstream.to-4;
    const stockRear=station(rear);
    assert.ok(stockRear-station(upstream.from)>1.8,'cold Low keeps the original bank');
    asset.update(0,1,false,'high');
    assert.ok(station(upstream.from+7)-station(rear)>1.8,'the rear sits behind the approach lip rather than covering it');
    const after=p.array.slice(), edited=[];
    for(let i=0;i<p.count;i++){
      assert.equal(after[i*3+1],stock[i*3+1]);
      if(after[i*3]!==stock[i*3]||after[i*3+2]!==stock[i*3+2])edited.push(i);
    }
    assert.deepEqual(edited,[rear,rear+1,rear+2,rear+3]);
    assert.ok(downstream.from>rear+3);
    assert.deepEqual(g.index.array,index);
    const version=p.version;
    asset.update(1,2,true,'medium');
    assert.equal(p.version,version,'no position upload while staying in detailed modes');
    assert.deepEqual(p.array,after);
    asset.update(2,3,true,'low');
    assert.deepEqual(p.array,stock,'switching back to Low restores the original positions');
  }finally{asset.dispose();}
});
