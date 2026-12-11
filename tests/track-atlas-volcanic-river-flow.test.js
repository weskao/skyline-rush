import assert from 'node:assert/strict';
import test from 'node:test';
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from '../src/courses/volcanic-crown-scene.ts';
import {volcanicEdgeLength} from '../src/courses/volcanic-crown.ts';

test('cooling crust belongs to the opaque river only and river animation retains the reduced-motion pose',()=>{
  const edge='ground-4', ch=createVolcanicCrownChunk(edge,Math.floor(volcanicEdgeLength(edge)*.75/VOLCANIC_CHUNK_METERS),'medium');
  try{
    const river=ch.group.getObjectByName('lava-river').material, pool=ch.group.getObjectByName('crater-lava').material;
    assert.notEqual(river,pool);
    assert.equal(river.transparent,false);
    assert.equal(river.depthWrite,true);
    assert.equal(pool.uniforms.uRiverDetail,undefined);
    assert.equal(river.uniforms.uTime,pool.uniforms.uTime);
    assert.equal(river.uniforms.uRiverDetail.value,1);
    ch.update(1.25,false,true); assert.equal(river.uniforms.uTime.value,1.25);
    ch.update(5,true,true); assert.equal(river.uniforms.uTime.value,0);
    assert.equal(river.uniforms.uRiverDetail.value,1,'frozen crust stays visible');
    ch.update(5,false,false); assert.equal(river.uniforms.uRiverDetail.value,0);
    ch.update(5,false,true); assert.equal(river.uniforms.uRiverDetail.value,1);
  }finally{ch.dispose();}
});

test('river detail follows the same phase across the join of two route edges',()=>{
  const edge='ground-7', next='ground-8', last=Math.ceil(volcanicEdgeLength(edge)/VOLCANIC_CHUNK_METERS)-1;
  const a=createVolcanicCrownChunk(edge,last), b=createVolcanicCrownChunk(next,0);
  try{
    const one=a.group.getObjectByName('lava-river'), two=b.group.getObjectByName('lava-river');
    const withOrigin=(o,i)=>o.geometry.attributes.uv.getY(i)+o.material.uniforms.uDistanceOrigin.value;
    assert.ok(Math.abs(withOrigin(one,one.geometry.attributes.uv.count-1)-withOrigin(two,0))<1e-6);
    assert.equal(a.group.children.filter(o=>o.name==='lava-river').length,1);
  }finally{a.dispose(); b.dispose();}
});
