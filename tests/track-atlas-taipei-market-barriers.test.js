import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Vector3} from 'three';
import {trackFrame} from '../src/track-paths.ts';
import {TAIPEI_MARKET_BARRIER_WINDOWS,createTaipeiMarketBarrierGeometry} from '../src/taipei-market-barriers.ts';
import {createTaipeiRaceRoadside} from '../src/taipei-race-roadside.ts';

test('Taipei temple race barriers are visible red-and-white markings outside the driving lane',()=>{
 const {geometry,segments}=createTaipeiMarketBarrierGeometry();
 try{
  assert.ok(TAIPEI_MARKET_BARRIER_WINDOWS.some(([a,b,side])=>side===1&&b<5150));
  assert.ok(TAIPEI_MARKET_BARRIER_WINDOWS.filter(([, ,side])=>side===1).every(([a,b])=>b<=5140||a>=5170),
    'the temple frontage must remain open');
  assert.equal(segments.length,TAIPEI_MARKET_BARRIER_WINDOWS.length);
  assert.ok(geometry.index.count/3<1300);
  assert.equal(geometry.attributes.position.count,geometry.attributes.color.count);
  for(const {from,to,side,start,end} of segments){
   const frames=Array.from({length:Math.ceil(to-from)+3},(_,i)=>trackFrame('taipei',from-1+i,true));
   const p=new Vector3(),v=new Vector3(),axis=new Vector3();
   const reds=new Set(),c=geometry.attributes.color;
   for(let j=start;j<end;j++){
    reds.add(c.getY(j));
    p.fromBufferAttribute(geometry.attributes.position,j);
    let best=[Infinity,0];
    for(const f of frames){
     v.copy(p).sub(f.point);const along=Math.abs(v.dot(axis.fromArray(f.forward)));
     if(along<best[0])best=[along,v.dot(axis.fromArray(f.right))*side];
    }
    assert.ok(best[1]>13.4,`barrier enters the race surface at ${best[1]} m`);
   }
   assert.ok(reds.size>=4,'look like painted blocks rather than a single stripe');
  }
 }finally{geometry.dispose();}
});

test('One shared barricade draw is reused across the chase window, never Endless or another map',()=>{
 const scene=new Group(),d=createTaipeiRaceRoadside(scene,scene);
 try{
  d.update('taipei',3510,'high',1,false,false);
  assert.equal(scene.getObjectByName('Taipei festival barriers'),undefined);
  d.update('taipei',5100,'high',2,false,false);
  const mesh=scene.getObjectByName('Taipei festival barriers');
  assert.ok(mesh.visible&&!mesh.material.transparent&&mesh.material.depthWrite);
  const geo=mesh.geometry;
  d.update('taipei',5620,'low',9,true,false);
  assert.equal(scene.getObjectByName('Taipei festival barriers'),mesh);
  assert.equal(mesh.geometry,geo);
  d.update('taipei',5620,'high',9,false,true);
  assert.equal(scene.getObjectByName('Taipei festival barriers'),undefined);
  d.update('alpine',5620,'high',9,false,false);
  assert.equal(scene.getObjectByName('Taipei festival barriers'),undefined);
 }finally{d.dispose();}
});

test('a run of barriers has panels of one length, with no cut-off stub at its free end',()=>{
 const {geometry,segments}=createTaipeiMarketBarrierGeometry();
 try{
  const a=new Vector3(),b=new Vector3(),pos=geometry.attributes.position;
  for(const {from,to,start,end} of segments){
   const lengths=[];
   for(let i=start;i<end;i+=12)lengths.push(a.fromBufferAttribute(pos,i).distanceTo(b.fromBufferAttribute(pos,i+6)));
   assert.ok(Math.min(...lengths)>.85*Math.max(...lengths),`${from}-${to}: ${lengths.map(v=>v.toFixed(1))}`);
   assert.ok(Math.min(...lengths)>6.5&&Math.max(...lengths)<9.5,'still panels of about 8 m');
  }
 }finally{geometry.dispose();}
});
