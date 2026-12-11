import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { coastalScrubGeometry } from '../src/coastal-bay-scrub.ts';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('readable marram fans have broader leaf blades without adding stations or triangles',()=>{
 const {points,col,stations}=coastalScrubGeometry(7920,8040);
 assert.ok(stations.length>=2&&stations.length<=4);
 assert.equal(points.length/9,stations.length*3*7,'a blade is still one triangle');
 assert.equal(points.length,col.length);
 for(let i=0;i<points.length;i+=9){
  // The first two vertices anchor the leaf width to the terrain.
  const width=Math.hypot(points[i+3]-points[i],points[i+4]-points[i+1],points[i+5]-points[i+2]);
  assert.ok(width>.34&&width<.40,'broader blades remain under 0.4 m at the base');
 }
});


test('all native marram roots are anchored and the wind-bent tips clear the actual bank',()=>{
 const kit=createSceneryKit(),ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,5);
 const banks=new Map();
 const surface=chunk=>{
  if(!banks.has(chunk))banks.set(chunk,kit.terrain('coastal',chunk,false,true,null,true,false).children[0]);
  return banks.get(chunk);
 };
 let roots=0,tips=0,tufts=0;
 try{
  for(let chunk=63;chunk<86;chunk++){
   const {points,stations}=coastalScrubGeometry(chunk*120,(chunk+1)*120);
   if(!points.length)continue;
   tufts+=stations.length;
   const local=[surface(chunk-1),surface(chunk),surface(chunk+1)];
   for(let i=0;i<points.length;i+=3){
    const [x,y,z]=points.slice(i,i+3);
    ray.ray.origin.set(x,y+2,z);
    const hit=ray.intersectObjects(local,false)[0];
    assert.ok(hit,'the plant is over the original bank surface');
    if(i%9===6){
     tips++;
     assert.ok(hit.point.y<y-.05,`a blade tip is buried in chunk ${chunk}`);
    }else{
     roots++;
     assert.ok(hit.point.y>=y-.05,`a root is suspended in chunk ${chunk}`);
    }
   }
  }
  assert.deepEqual({tufts,roots,tips},{tufts:54,roots:2268,tips:1134});
 }finally{
  for(const mesh of banks.values())mesh.geometry.dispose();
  kit.dispose();
 }
});
