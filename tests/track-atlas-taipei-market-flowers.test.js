import assert from 'node:assert/strict';
import test from 'node:test';
import {DoubleSide,Group,Raycaster,Vector3} from 'three';
import {trackFrame} from '../src/track-paths.ts';
import {createTaipeiMarketFlowerGeometry} from '../src/taipei-market-flowers.ts';
import {createTaipeiRaceRoadside} from '../src/taipei-race-roadside.ts';
import {TAIPEI_MARKET_BARRIER_WINDOWS} from '../src/taipei-market-barriers.ts';
import {blocksLandmark,detailPlan,WORLD_THEMES} from '../src/world-tour-scene.js';
import {detailSetPlan,propParts} from '../src/world-tour-scenery.js';

/** Metres along a barrier run where something stands behind it, higher than the barrier. */
function planted(mesh,from,to,side){
  const ray=new Raycaster(),rows=[];
  mesh.material.side=DoubleSide;
  for(let s=from;s<to;s+=.25){
    const f=trackFrame('taipei',s,true),out=new Vector3(...f.right).multiplyScalar(side),up=new Vector3(...f.up);
    ray.set(new Vector3().copy(f.point).addScaledVector(out,14.95).addScaledVector(up,1.25),out);
    ray.far=1.5;
    if(ray.intersectObject(mesh)[0])rows.push(s);
  }
  return rows;
}

test('flowering pots stand behind the market barriers of the art, clear of stalls and street furniture',()=>{
  const root=new Group(),roadside=createTaipeiRaceRoadside(root);
  try{
    roadside.update('taipei',5200,'high',0,false,false);
    const mesh=root.getObjectByName('Taipei temple market ground');
    const blocked=item=>WORLD_THEMES.taipei.landmarks.some(l=>blocksLandmark('taipei',l,item));
    const props=['medium','high'].flatMap(q=>Array.from({length:9},(_,i)=>[...detailPlan('taipei',40+i,q,true,true),
      ...detailSetPlan('taipei',40+i,q,blocked,true,true)]).flat());
    for(const [from,to,side] of TAIPEI_MARKET_BARRIER_WINDOWS){
      const rows=planted(mesh,from,to,side);
      const pots=rows.filter((s,i)=>!i||s-rows[i-1]>1).length;
      assert.ok(pots>=Math.floor((to-from)/8)-2,`${from}-${to}: ${pots} pots`);
      for(const item of props)if(item.side===side)for(const b of propParts(item.kind)){
        const x=[b.min.x,b.max.x].map(e=>Math.abs(item.offset+e*item.size));
        if(Math.max(...x)<15.1||Math.min(...x)>16.4)continue;
        const a=item.distance-b.max.z*item.size,z=item.distance-b.min.z*item.size;
        for(const s of rows)assert.ok(s<a||s>z,`${item.kind} at ${item.distance} m stands in the pot at ${s} m`);
      }
    }
    assert.deepEqual(planted(mesh,5141,5169,1),[],'the temple front stays open');
    assert.ok(mesh.geometry.index.count/3<3600,'the pots stay a small part of the ground batch');
  }finally{roadside.dispose();}
});

test('a pot shows leaves and an uneven blossom head over the barrier, not a bare cone',()=>{
  const {geometry,sections}=createTaipeiMarketFlowerGeometry();
  const p=geometry.getAttribute('position'),c=geometry.getAttribute('color'),{from,to,side,start}=sections[0];
  const count=Math.round((to-from)/8),f=trackFrame('taipei',from+.5*(to-from)/count,true),up=new Vector3(...f.up);
  const over=[];
  for(let i=start;i<start+60;i++){
    const d=new Vector3().fromBufferAttribute(p,i).sub(f.point);
    if(Math.abs(d.dot(new Vector3(...f.forward)))>1)continue;
    const y=d.dot(up);
    if(y>1.08)over.push({y,out:side*d.dot(new Vector3(...f.right)),green:c.getY(i)>c.getX(i)});
  }
  geometry.dispose();
  assert.ok(over.filter(v=>v.green).length>=5,'leaves show above the barrier');
  const head=over.filter(v=>!v.green),top=Math.max(...head.map(v=>v.y)),outs=head.filter(v=>v.y>top-.3).map(v=>v.out);
  assert.ok(Math.max(...outs)-Math.min(...outs)>.4,'the head is broad near its top');
  assert.ok(new Set(head.map(v=>v.y.toFixed(2))).size>=3,'the blossoms stand at different heights');
});
