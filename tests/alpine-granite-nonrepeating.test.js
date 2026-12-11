import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { setAlpineSlopeMask, styleAlpineGraniteBatch } from '../src/alpine-granite-relief.ts';

test('alpine granite breaks repeated ridges across the same opaque terrain batch',()=>{
 const geometry=new PlaneGeometry(20,20,1,1);
 geometry.userData.baseTerrainVertices=geometry.attributes.position.count;
 const material=new MeshStandardMaterial({vertexColors:true});
 const mesh=new Mesh(geometry,material),group=new Group(),materials=new Map();
 group.add(mesh);
 try{
  setAlpineSlopeMask(geometry);
  styleAlpineGraniteBatch(group,materials);
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <emissivemap_fragment>'};
  mesh.material.onBeforeCompile(shader,undefined);
  const glsl=shader.fragmentShader;
  assert.match(glsl,/alpineRockNoise\(alpineSurface/);
  assert.match(glsl,/fwidth\(alpineVeinPhase\)/);
  assert.doesNotMatch(glsl,/sin\(dot\(alpineRock\.xyz/);
  assert.match(glsl,/clamp\(-alpineRock\.w,0\.,1\.\)\*vec3\(\.38,\.19,\.045\)/);
  assert.equal(group.children.length,1);
  assert.equal(mesh.geometry,geometry);
  assert.equal(mesh.material.transparent,false);
 }finally{for(const m of materials.values())m.dispose();geometry.dispose();material.dispose();}
});
