import assert from 'node:assert/strict';
import test from 'node:test';
import {DoubleSide, Raycaster, Scene, Vector3} from 'three';
import {createSkyfallWorld} from '../src/courses/skyfall-world.ts';
import {getSkyfallEdgeLength, sampleSkyfallRoad, SKYFALL_COURSE} from '../src/courses/skyfall-archipelago.ts';

test('tapered textured cliff strips are scenery-only and remain out of all three flying corridors',()=>{
  const high=createSkyfallWorld(new Scene(),'high'), low=createSkyfallWorld(new Scene(),'low');
  try {
    for(const [edge,focus] of [['approach',245],['approach',1450],['descent',1000],['descent',1290]]){
      for(const w of [high,low]){
        w.setFocus([{edgeId:edge,localS:focus}]);
        w.group.updateMatrixWorld(true);
      }
      assert.equal(low.group.getObjectByName('Skyfall continuous cliff face'),undefined);
      const faces=[]; high.group.traverse(obj=>{if(obj.name==='Skyfall continuous cliff face')faces.push(obj);});
      const face=faces[0];
      assert.ok(face,edge+' must carry a single continuous cliff face');
      assert.equal(face.material.transparent,false);
      assert.equal(face.material,high.group.getObjectByName('Skyfall playable hanging island meshes').material);
      // Probe both triangle faces even though the render material is single-sided.
      const original=face.material.side;
      face.material.side=DoubleSide;
      assert.ok(faces.length<3 && faces.reduce((n,mesh)=>n+mesh.geometry.index.count,0)>400);
      let tested=0;
      const ray=new Raycaster(), drill=new Vector3(0,-1,0);
      for(const {id} of SKYFALL_COURSE.edges){
        const length=getSkyfallEdgeLength(id);
        for(let s=0;s<=length;s+=4){
          const f=sampleSkyfallRoad(id,s);
          for(const a of [-.53,-.25,0,.25,.53]){
            const l=f.width*a;
            ray.set(new Vector3(f.point.x+f.right[0]*l,f.point.y+500,f.point.z+f.right[2]*l),drill);
            assert.ok(ray.intersectObjects(faces,false).every(hit=>hit.point.y<f.point.y-8),edge+' intersects '+id+' at '+s+' m');
            tested++;
          }
        }
      }
      assert.ok(tested>20000);
      face.material.side=original;
      let freed=0;
      for(const mesh of faces)mesh.geometry.addEventListener('dispose',()=>freed++);
      high.setFocus([{edgeId:'midway-one',localS:800}]);
      assert.equal(freed,faces.length,'all cliff geometry leaves the render cache with its chunk');
      assert.equal(high.group.getObjectByName('Skyfall continuous cliff face'),undefined);
    }
  }finally{high.dispose();low.dispose();}
});

test('the return-road strata run on upstream without moving the verified descent tail',async()=>{
  const {Group,MeshStandardMaterial}=await import('three');
  const {addSkyfallCurvedCliff}=await import('../src/courses/skyfall-curved-cliff.ts');
  const material=new MeshStandardMaterial(), ring=30;
  const strip=(from,to)=>{const g=new Group();addSkyfallCurvedCliff(g,'descent',from,to,material);return g.children[0].geometry;};
  const upstream=strip(840,1260), tail=strip(1260,1680);
  try{
    const a=upstream.attributes.position.array, b=tail.attributes.position.array;
    assert.equal(a.length/ring,55,'882–1,260 m carries one ring every 7 m');
    assert.deepEqual(Array.from(a.slice(a.length-ring)),Array.from(b.slice(0,ring)),'the chunk seam shares one ring');
    assert.equal(b.length/ring,36);
    // The crest stays at full height across 1,260 m instead of the old tapered dip.
    const road=sampleSkyfallRoad('descent',1260).point.y;
    assert.ok(b[3*1+1]-road>28,'crest above the road at the seam');
  }finally{upstream.dispose();tail.dispose();material.dispose();}
});
