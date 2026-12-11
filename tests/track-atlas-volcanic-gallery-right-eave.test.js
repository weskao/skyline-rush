import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { sampleVolcanicRoute, VOLCANIC_CROWN_EDGES } from '../src/courses/volcanic-crown.ts';

test('right gallery bays alternate side eaves and lava sightlines, never spanning the road',()=>{
  const edge='ground-2';
  const mid=createVolcanicCrownChunk(edge,5,'high');
  const low=createVolcanicCrownChunk(edge,5,'low');
  const exit=createVolcanicCrownChunk(edge,7,'medium');
  const half=VOLCANIC_CROWN_EDGES.find(e=>e.id===edge).width/2;
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,12);
  const hit=(chunk,s,x)=>{
    const {point,right,up}=sampleVolcanicRoute(edge,s);
    ray.ray.origin.set(...point).addScaledVector(new Vector3(...right),x).addScaledVector(new Vector3(...up),25);
    return ray.intersectObject(chunk.group.getObjectByName('right-terrain')).at(0);
  };
  try {
    for(let s=1215;s<1440;s+=30){
      const hasEave=Math.floor(s/30)%3!==0;
      assert.equal(Boolean(hit(mid,s,half+4.1)),hasEave);
      assert.equal(Boolean(hit(low,s,half+4.1)),hasEave,'solid scenery keeps the same silhouette across quality');
      for(const lane of [-half,-7,0,7,half])assert.equal(hit(mid,s,lane),undefined);
    }
    const tail=exit.group.getObjectByName('right-terrain').geometry.getAttribute('position');
    assert.ok(tail.count>0);
    for(const s of [1815,1845,1875])assert.equal(hit(exit,s,half+4.1),undefined);
    assert.equal(mid.group.children.filter(m=>m.name==='right-terrain').length,1);
  }finally{[mid,low,exit].forEach(view=>view.dispose());}
});
