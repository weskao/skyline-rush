import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createCanyonEscarpment} from '../src/canyon-escarpment.ts';

test('Canyon can retain authored rock detail at the touchscreen geometry cap',()=>{
  const scene=new THREE.Scene(), canyon=createCanyonEscarpment(scene);
  const road={point:(s,x=0)=>[x,-s],elevation:()=>0,heading:()=>0};
  try {
    canyon.update(road,1720,'low','low');
    const mesh=scene.getObjectByName('Canyon layered sandstone escarpment');
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    mesh.material.onBeforeCompile(shader);
    const strength=shader.uniforms.atlasSandstoneDetail;
    const version=mesh.instanceMatrix.version;
    const geometry=mesh.geometry;
    assert.equal(mesh.count,20);
    assert.equal(strength.value,0);
    canyon.update(road,1720,'low','medium');
    assert.equal(strength.value,.65,'the touchscreen cap must not suppress explicitly selected Medium shading');
    canyon.update(road,1720,'low','high');
    assert.equal(strength.value,1);
    assert.equal(mesh.count,20);
    assert.equal(mesh.instanceMatrix.version,version);
    assert.equal(mesh.geometry,geometry);
    assert.equal(scene.children.length,1);
    canyon.update(road,1720,'low');
    assert.equal(strength.value,0,'Low retains the existing vertex colors');
  } finally {canyon.dispose();}
});
