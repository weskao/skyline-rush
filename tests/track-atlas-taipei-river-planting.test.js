import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {trackFrame} from '../src/track-paths.ts';
import {createTaipeiRaceRoadside} from '../src/taipei-race-roadside.ts';
import {blocksLandmark,detailPlan,WORLD_THEMES} from '../src/world-tour-scene.js';
import {detailSetPlan,propParts} from '../src/world-tour-scenery.js';

const NAME='Taipei river street planting';

test('the land side of the river street has a hedge row clear of the furniture, the walk and the road',()=>{
  const root=new Group(),roadside=createTaipeiRaceRoadside(root);
  try{
    roadside.update('taipei',8300,'high',0,false,false);
    const mesh=root.getObjectByName(NAME);
    assert.ok(mesh?.visible,'the river street has hedges');
    assert.ok(mesh.material.depthWrite&&!mesh.material.transparent);
    assert.ok(mesh.geometry.index.count/3<4200,'one bounded batch');
    const pos=mesh.geometry.attributes.position,p=new Vector3(),v=new Vector3(),axis=new Vector3();
    const frames=Array.from({length:2300},(_,i)=>trackFrame('taipei',7260+i,true)),rows=new Set();
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i);
      let near=Infinity,at=0;
      for(const [k,f] of frames.entries()){const d=p.distanceToSquared(f.point);if(d<near){near=d;at=k;}}
      const f=frames[at];
      const left=-v.copy(p).sub(f.point).dot(axis.fromArray(f.right));
      assert.ok(left>16.1&&left<18.7,`${7260+at} m: ${left}`);
      rows.add(7260+at);
    }
    for(let s=7330;s<9480;s+=60)assert.ok([...rows].some(r=>r>=s&&r<s+60),`planted between ${s} and ${s+60} m`);
    const blocked=item=>WORLD_THEMES.taipei.landmarks.some(l=>blocksLandmark('taipei',l,item));
    for(const quality of ['medium','high'])for(let chunk=60;chunk<80;chunk++)
      for(const item of [...detailPlan('taipei',chunk,quality,true,true),...detailSetPlan('taipei',chunk,quality,blocked,true,true)]){
        if(item.side>0)continue;
        for(const b of propParts(item.kind)){
          const x=[b.min.x,b.max.x].map(e=>Math.abs(item.offset+e*item.size));
          if(Math.max(...x)<16.2||Math.min(...x)>18.55)continue;
          const from=item.distance-b.max.z*item.size-.2,to=item.distance-b.min.z*item.size+.2;
          for(const s of rows)assert.ok(s<from||s>to,`${item.kind} at ${item.distance} m stands in the hedge at ${s} m`);
        }
      }
  }finally{roadside.dispose();}
});

test('the river hedges are only in finite Medium and High rides near the river',()=>{
  const root=new Group(),roadside=createTaipeiRaceRoadside(root),get=()=>root.getObjectByName(NAME);
  try{
    roadside.update('taipei',8300,'low',0,false,false);
    assert.equal(get(),undefined);
    roadside.update('taipei',5000,'high',0,false,false);
    assert.equal(get(),undefined,'not built before the river street');
    roadside.update('taipei',8300,'medium',0,true,false);
    assert.ok(get().visible);
    roadside.update('taipei',9900,'medium',0,true,false);
    assert.equal(get().visible,false);
    roadside.update('taipei',8300,'high',0,false,true);
    assert.equal(get(),undefined);
  }finally{roadside.dispose();}
});
