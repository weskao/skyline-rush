import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { monsoonTerrainMesh } from '../src/courses/monsoon-terrain-mesh.ts';
import { sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

test('early temple remains have a lane-safe dominant entrance and are stable through a terrain split',()=>{
 const mat=new MeshStandardMaterial({vertexColors:true});
 const mesh=(a,b,side)=>monsoonTerrainMesh(a,b,side,mat,{mud:'#595a43',jungle:'#244e36'},true);
 const whole=mesh(0,1000,-1), chunks=[mesh(0,144,-1),mesh(144,350,-1),mesh(350,1000,-1)];
 try{
   const parts=mesh=>(mesh.geometry.userData.monsoonPortalSurfaces??[]).map(range=>({
     ...range, points:mesh.geometry.attributes.position.array.slice(3*range.firstVertex,3*(range.firstVertex+range.vertices)),
   }));
   assert.ok(parts(whole).some(p=>p.station<180),'first station must show an actual portal');
   assert.deepEqual(parts(whole).map(p=>p.station),chunks.flatMap(chunk=>parts(chunk).map(p=>p.station)));
   for(const p of parts(whole)){
    const frames=Array.from({length:61},(_,i)=>sampleMonsoonRoute('ground',p.station-30+i));
    assert.ok(p.faces>=70&&p.faces<=180);
    assert.ok(p.points.length>0&&p.points.every(Number.isFinite));
    const paired=chunks.flatMap(parts).find(x=>x.station===p.station);
    assert.deepEqual(paired.points,p.points);
    for(let i=0;i<p.points.length;i+=3){
      const [x,y,z]=p.points.slice(i,i+3);
      const closest=Math.min(...frames.map(f=>Math.hypot(x-f.point[0],z-f.point[2])));
      assert.ok(closest>16.2,`portal at ${p.station} joined the 27 m lane`);
      assert.ok(Number.isFinite(y));
    }
   }
 }finally{[whole,...chunks].forEach(o=>o.geometry.dispose());mat.dispose();}
});
