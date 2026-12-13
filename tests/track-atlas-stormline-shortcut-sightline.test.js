import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene} from 'three';
import {createStormlineRaceScene} from '../src/stormline-megacity-race-scene.ts';
import {STORMLINE_TRACK,stormlineFrame} from '../src/courses/stormline-megacity-race.ts';

test('the first S Boulevard tower clears the other road and flight corridors',()=>{
  const scene=createStormlineRaceScene(new Scene()), matrix=new Matrix4(), boxes=[];
  try{
    scene.group.traverse(o=>{
      if(!o.isInstancedMesh||!o.name.startsWith('stormline:buildings:'))return;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix);
        const a=matrix.elements;
        boxes.push({chunk:o.parent.name,i,x:a[12],z:a[14],w:a[0]/2,d:a[10]/2});
      }
    });
    const tower=boxes.find(o=>o.chunk==='stormline:chunk:s-boulevard:0'&&o.i===0);
    assert.ok(tower);
    const separation=(x,z)=>Math.hypot(Math.max(0,Math.abs(tower.x-x)-tower.w),Math.max(0,Math.abs(tower.z-z)-tower.d));
    const shortcuts=STORMLINE_TRACK.sections.filter(s=>s.type==='shortcut');
    let minimum=Infinity;
    for(let s=0;s<=STORMLINE_TRACK.length;s+=5){
      const f=stormlineFrame(s);
      minimum=Math.min(minimum,separation(f.point.x,f.point.z));
      for(const span of shortcuts)if(s>=span.from-30&&s<=span.to+25)
        minimum=Math.min(minimum,separation(f.point.x+f.right[0]*span.x,f.point.z+f.right[2]*span.x));
    }
    assert.ok(minimum>20,`the nearest road or shortcut centre is only ${minimum.toFixed(2)} m away`);
    assert.ok(boxes.every(b=>b===tower||Math.abs(b.x-tower.x)>b.w+tower.w+1||Math.abs(b.z-tower.z)>b.d+tower.d+1),
      'the replacement footprint cannot overlap another authored building or streetside prop');
  }finally{scene.dispose();}
});
