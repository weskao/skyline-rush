import test from 'node:test';
import { coastalScrubGeometry } from '../src/coastal-bay-scrub.ts';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('Coastal headland strata read in the same opaque draw and fade into untouched shoulders',()=>{
  const kit=createSceneryKit();
  const chunks=[];
  try {
    const get=(id,chunk,low=false)=>{
      const group=kit.terrain(id,chunk,low,true,null,true);
      if(group)chunks.push(group);
      assert.equal(group.children.length,1);
      return group.children[0];
    };
    const headland=get('coastal',30),next=get('coastal',31),base=get('coastal',11),low=get('coastal',30,true);
    assert.equal(headland.material,next.material);
    assert.equal(headland.material.transparent,false);
    assert.equal(headland.material.depthWrite,true);
    assert.equal(headland.material.map,null);
    assert.match(headland.material.customProgramCacheKey(),/coastal-cliff-relief/);
    assert.doesNotMatch(base.material.customProgramCacheKey(),/coastal-cliff-relief/);
    assert.doesNotMatch(low.material.customProgramCacheKey(),/coastal-cliff-relief/);
    assert.doesNotMatch(get('alpine',30).material.customProgramCacheKey(),/coastal-cliff-relief/);
    const a=headland.geometry.getAttribute('coastalRelief'),b=next.geometry.getAttribute('coastalRelief');
    assert.equal(a.count,headland.geometry.getAttribute('position').count);
    assert.equal(low.geometry.getAttribute('coastalRelief'),undefined);
    for(let i=0;i<a.count;i+=4)assert.equal(a.getX(i),0);
    assert.ok(a.array.some(x=>x>.8));
    for(let surface=0;surface<2;surface++) {
      const start=(a.count/2)*surface;
      for(let i=0;i<4;i++)assert.equal(a.getX(start+a.count/2-4+i),b.getX(start+i));
    }
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    headland.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/fwidth\(veinField\)/);
    assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
  } finally { chunks.forEach(group=>group.children.forEach(mesh=>mesh.geometry.dispose()));kit.dispose(); }
});

test('finite Coastal seawall slopes reuse the vertex palette and leave pavement, the Bay upper bank and Low untouched',()=>{
  const kit=createSceneryKit(), roots=[];
  const get=(chunk,low=false,finite=true)=>{
    const group=kit.terrain('coastal',chunk,low,true,null,true,finite);roots.push(group);
    return group.children[0];
  };
  try{
    const wall=get(45),next=get(46),old=get(45,false,false),low=get(45,true,true),
      lowOld=get(45,true,false),bay=get(57),bayOld=get(57,false,false);
    assert.equal(wall.material,old.material);
    assert.equal(wall.material.map,null);
    const a=wall.geometry.attributes.color,b=next.geometry.attributes.color,original=old.geometry.attributes.color;
    const baseCount=original.count;
    // The existing two banks each have four rings; the tidal skirt adds three
    // more rings per along-road sample after (not instead of) the original banks.
    const cliffCount=baseCount/8*3;
    assert.equal(a.count,baseCount+cliffCount);
    const inlandWallCount=(2*(baseCount/8-1)+1)*4+(baseCount/8-1)*4;
    assert.equal(b.count,baseCount+cliffCount+inlandWallCount);
    assert.ok(a.array.subarray(0,original.array.length).some((v,i)=>v<original.array[i]-.045),
      'the original wet bands stay visible after the base material tint is baked');
    assert.deepEqual(low.geometry.attributes.color.array,lowOld.geometry.attributes.color.array);
    const originalBay=bayOld.geometry.attributes.color.array;
    assert.deepEqual(bay.geometry.attributes.color.array.subarray(0,originalBay.length),originalBay);
    // The bay bluff follows the original bank and the dune marram appended before it.
    assert.equal(bay.geometry.userData.coastalBayBluff.first,originalBay.length/3+coastalScrubGeometry(57*120,58*120).points.length/3);
    const originalPositions=old.geometry.attributes.position.array,originalIndices=old.geometry.index.array;
    assert.deepEqual(wall.geometry.attributes.position.array.subarray(0,originalPositions.length),originalPositions,
      'original road-facing and upper shoreline positions are byte-identical');
    assert.deepEqual(wall.geometry.index.array.subarray(0,originalIndices.length),originalIndices);
    const cliffIndices=wall.geometry.index.array.subarray(originalIndices.length);
    assert.ok(cliffIndices.length>0 && cliffIndices.every(i=>i>=baseCount),'new triangles address only the tidal skirt');
    for(let i=0;i<baseCount;i+=4){
      assert.equal(a.getX(i),original.getX(i));
      assert.equal(a.getY(i),original.getY(i));
      assert.equal(a.getZ(i),original.getZ(i));
    }
    for(let side=0;side<2;side++)for(let ring=0;ring<4;ring++){
      const x=(side+1)*baseCount/2-4+ring,y=side*(baseCount/2+inlandWallCount)+ring;
      assert.deepEqual([a.getX(x),a.getY(x),a.getZ(x)],[b.getX(y),b.getY(y),b.getZ(y)]);
    }
  }finally{roots.forEach(g=>g.children.forEach(mesh=>mesh.geometry.dispose()));kit.dispose();}
});
