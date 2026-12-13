import { prepareCoastalTerrainBank } from "../src/coastal-cliff-relief.ts";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coastalSlipway, COASTAL_SLIPWAY_STATION, slipwayBankHeight } from '../src/coastal-slipway.ts';
import { COASTAL_OUTER_BANK, COASTAL_SEA_LEVEL } from '../src/coastal-waterline.ts';
import { trackFrame, trackPoint } from '../src/track-paths.ts';
import { terrainHeight } from '../src/world-tour-terrain-profile.js';

const start=6240,end=6360,rows=11;
function bank(begin=start) {
  return Array.from({length:rows},(_,row)=>{
    const s=begin+row*12,f=trackFrame('coastal',s,true),p=trackPoint('coastal',s,true);
    return [15,25,48,COASTAL_OUTER_BANK].flatMap(x=>{
      const h=terrainHeight('coastal',s,1,x);
      return [p.x,p.y,p.z].map((v,j)=>Math.fround(v+f.right[j]*x+f.up[j]*h));
    });
  }).flat();
}
test('a single sea-facing slab descends from the existing bank to below the tide',()=>{
  const mesh=coastalSlipway(start,end,rows,bank());
  assert.ok(mesh.indices.length>0 && mesh.indices.length<=180);
  assert.equal(mesh.points.length,mesh.colors.length);
  const points=Array.from({length:mesh.points.length/3},(_,i)=>mesh.points.slice(i*3,i*3+3));
  assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<points.length));
  const f=trackFrame('coastal',COASTAL_SLIPWAY_STATION,true), p=f.point;
  const offsets=points.map(([x,,z])=>(x-p.x)*f.right[0]+(z-p.z)*f.right[2]);
  assert.ok(Math.min(...offsets)>=24 && Math.max(...offsets)>COASTAL_OUTER_BANK);
  assert.ok(points.every(v=>v.every(Number.isFinite)&&v[1]<p.y-4));
  assert.ok(points.some(v=>v[1]>COASTAL_SEA_LEVEL+12));
  assert.ok(points.filter((_,i)=>offsets[i]>112).every(v=>v[1]<COASTAL_SEA_LEVEL));
  assert.ok(points.filter((_,i)=>offsets[i]>112).length>=4);
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map(j=>points[j]);
    const u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]);
    assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.002);
  }
});
test('the adjacent banks cannot introduce a second slab',()=>{
  for(const begin of [6120,6360,6480]){
    assert.deepEqual(coastalSlipway(begin,begin+120,rows,bank(begin)),{points:[],indices:[],colors:[]});
  }
});
test('only the finite seaward bank adds the slipway to its existing geometry',()=>{
  const mesh=coastalSlipway(start,end,rows,bank());
  const baseCount=rows*4;
  for(const [side,finite] of [[1,true],[1,false],[-1,true]]){
    const input=bank(), index=[];
    const colors=prepareCoastalTerrainBank(input,index,start,end,side,rows,finite);
    assert.equal(input.length,colors.count*3);
    if(side===1&&finite){
      assert.deepEqual(input.slice(-mesh.points.length),mesh.points);
      assert.deepEqual(index.slice(-mesh.indices.length).map(i=>i-(colors.count-mesh.points.length/3)),mesh.indices);
    }else if(!finite)assert.equal(colors.count,baseCount);
    else assert.notDeepEqual(input.slice(-mesh.points.length),mesh.points);
  }
});
test('the concrete stays a continuous surface over the rock and into the surf',()=>{
  const input=bank(),mesh=coastalSlipway(start,end,rows,input);
  const total=(mesh.points.length/3-4)/3;
  const slab=Array.from({length:total},(_,i)=>mesh.points.slice(i*3,i*3+3));
  for(let i=2;i<slab.length;i++){
    const [x,y,z]=slab[i], ground=slipwayBankHeight(input,rows,x,z);
    if(ground!==undefined)assert.ok(y-ground>.12,'uncovered concrete across the final bank');
    assert.ok(slab[i-2][1]>y,'no uphill step in the slab');
  }
});
test('the packed terrain preserves one draw and keeps the slipway off other quality tiers',async()=>{
  const {createSceneryKit}=await import('../src/world-tour-scenery.js');
  const kit=createSceneryKit();
  try{
    const build=(low,finite)=>kit.terrain('coastal',52,low,false,null,true,finite);
    const high=build(false,true), endlessLook=build(false,false), low=build(true,true);
    assert.deepEqual([high.children.length,endlessLook.children.length,low.children.length],[1,1,1]);
    // The nearby inland retaining surface warms one finite program for this
    // paired bank, but its per-vertex mask must not paint the seaward slipway.
    assert.match(high.children[0].material.customProgramCacheKey(),/coastal-retaining-concrete/);
    assert.equal(low.children[0].material,endlessLook.children[0].material);
    const geom=high.children[0].geometry;
    const slab=coastalSlipway(start,end,rows,bank());
    const n=slab.points.length;
    assert.deepEqual(Array.from(geom.getAttribute('position').array.slice(-n)),slab.points.map(Math.fround));
    assert.ok(geom.getAttribute('coastalWallSite').array.slice(-n).every(x=>x===0));
    assert.equal(geom.index.array.length%3,0);
    assert.notDeepEqual(Array.from(low.children[0].geometry.attributes.position.array.slice(-n)),slab.points.map(Math.fround));
    assert.notDeepEqual(Array.from(endlessLook.children[0].geometry.attributes.position.array.slice(-n)),slab.points.map(Math.fround));
    for(const group of [high,endlessLook,low])group.children[0].geometry.dispose();
  }finally{kit.dispose();}
});
test('no existing shore prop is placed in or immediately above the concrete lane',async()=>{
  const {sceneryPlan}=await import('../src/world-tour-scenery.js');
  for(const chunk of [51,52,53]){
    for(const prop of sceneryPlan('coastal',chunk,false,false)){
      if(prop.side!==1||prop.offset<23||prop.offset>116)continue;
      assert.ok(Math.abs(prop.distance-COASTAL_SLIPWAY_STATION)>(prop.kind==='pier'?22:10),
        `${prop.kind} overlaps the slipway landing`);
    }
  }
});
