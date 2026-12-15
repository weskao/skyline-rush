import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { createCosmicDockingRail } from '../src/cosmic-docking-rail.ts';
import { trackFrame } from '../src/track-paths.ts';

const NAME='Cosmic docking runway guard rails';
const rail=(low,finite)=>createCosmicDockingRail(9000,9120,low,new MeshStandardMaterial(),finite).getObjectByName(NAME);

test('finite docking rails on every tier share a notched stepped plinth; Endless keeps the old panel',()=>{
  const detailed=rail(false,true), low=rail(true,true), endless=rail(false,false);
  const tris=g=>g.index.count/3;
  assert.equal(tris(endless.geometry),48,'Endless keeps the four-box panel');
  assert.equal(low.geometry,detailed.geometry,'all finite tiers share one prototype');
  assert.equal(tris(detailed.geometry),72,'two plinth steps add 24 triangles per span');
  assert.equal(rail(false,true).geometry,detailed.geometry,'one shared prototype');
  assert.equal(detailed.count,endless.count,'no extra instances or draws');
  assert.ok(low.count<detailed.count,'Low keeps its longer spans');
  const p=detailed.geometry.attributes.position;
  let plinthDepth=0;
  for(let i=endless.geometry.attributes.position.count;i<p.count;i++)plinthDepth=Math.max(plinthDepth,Math.abs(p.getZ(i)));
  assert.ok(plinthDepth<=.45+1e-6,'the plinth stops short of each span end, leaving a joint');
});

test('the plinth stays outside the 12 m road half-width on both sides',()=>{
  const detailed=rail(false,true), m=new Matrix4(), v=new Vector3();
  const p=detailed.geometry.attributes.position;
  for(let k=0;k<detailed.count;k++){
    detailed.getMatrixAt(k,m);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m);
      let best=Infinity;
      for(let s=8990;s<=9135;s+=1){
        const f=trackFrame('cosmic',s,true);
        const d=new Vector3(v.x-f.point.x,v.y-f.point.y,v.z-f.point.z);
        const lateral=Math.abs(d.x*f.right[0]+d.y*f.right[1]+d.z*f.right[2]);
        const along=Math.abs(d.x*f.forward[0]+d.y*f.forward[1]+d.z*f.forward[2]);
        if(along<.6)best=Math.min(best,lateral);
      }
      if(best<Infinity)assert.ok(best>12.5,`vertex ${i} of span ${k} is ${best.toFixed(2)} m from the centreline`);
    }
  }
});
