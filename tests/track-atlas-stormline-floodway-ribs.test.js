import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineFloodway } from '../src/courses/stormline-floodway.ts';
import { STORMLINE_MEGACITY } from '../src/courses/stormline-megacity.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';

test('six high-water buttresses stitch into the outside bank without blocking the open channel or adding a draw',()=>{
  const f=createStormlineFloodway(), mesh=f.mesh, g=mesh.geometry;
  try{
    const props=g.userData.retainingRibs;
    assert.equal(props?.length,6,'the exterior wall needs reference-matched visible support intervals');
    assert.ok(!mesh.material.transparent&&mesh.material.depthWrite);
    assert.equal(mesh.children.length,0);
    const roads=STORMLINE_MEGACITY.edges.flatMap(({id,width})=>{
      const length=stormlineRoadLength(id), n=Math.ceil(length/6);
      return Array.from({length:n+1},(_,i)=>({point:sampleStormlineRoad(id,length*i/n).point,half:width/2}));
    });
    const p=g.attributes.position, flow=g.attributes.stormlineFloodFlow;
    const start=props[0].firstIndex;
    f.update(380,0,false,'low');
    assert.ok(g.drawRange.count<start);
    const low=g.drawRange.count;
    let dry=0;
    for(const o of props){
      assert.ok(o.lastIndex-o.firstIndex<=24*3 && o.lastIndex>o.firstIndex);
      for(let i=o.from;i<o.to;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        assert.ok(roads.every(({point:[rx,,rz],half})=>Math.hypot(x-rx,z-rz)>half+36));
        assert.ok(y>=2&&y<11&&flow.getX(i)===0,'retaining stone, never part of the animated water');
        if(y<3.1)dry++;
      }
    }
    assert.ok(dry>=12,'buttress foot fits into the existing far slope');
    f.update(380,1,false,'high'); assert.equal(g.drawRange.count,g.index.count);
    f.update(380,1,true,'low'); assert.equal(g.drawRange.count,low);
  } finally { f.dispose(); }
});
