import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {spruceGeometry} from '../src/aurora-fir-profile.ts';

test('finite firs have pockets of snow and exposed needles rather than three solid snow bands',()=>{
  const m=new MeshStandardMaterial(), needle=new Mesh(spruceGeometry(false,true),m);
  const snow=new Mesh(spruceGeometry(true,true),m), endless=spruceGeometry(true,false);
  try{
    assert.deepEqual(snow.geometry.index.array,endless.index.array,'same indexed cone budget');
    for(const y of [-.226,.048,.33]){
      let snowHits=0, greenHits=0;
      for(let i=0;i<56;i++){
        const a=i/56*2*Math.PI,d=new Vector3(Math.cos(a),0,Math.sin(a));
        const ray=new Raycaster(d.clone().multiplyScalar(1.9).setY(y),d.clone().negate(),0,4);
        const hit=ray.intersectObjects([needle,snow])[0];
        assert.ok(hit,'the crown still has a solid silhouette from each direction');
        if(hit.object===snow)snowHits++;else greenHits++;
      }
      assert.ok(snowHits>=11&&greenHits>=11,`vary exposed snow across each ring at ${y}: ${snowHits}/${greenHits}`);
    }
  }finally{needle.geometry.dispose();snow.geometry.dispose();endless.dispose();m.dispose();}
});
