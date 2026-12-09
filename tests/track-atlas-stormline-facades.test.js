import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

const id='skyline-finish';
const make=(from,to,quality)=>createStormlineChunk(id,from,to,sampleStormlineRoad,quality);
const batch=c=>c.group.getObjectByName('stormline:buildings:'+id);
const details=b=>b.geometry.getAttribute('atlasStormFacade');
const layout=b=> {
  const a=details(b), m=new THREE.Matrix4();
  const towers=b.userData.substationFirstInstance??b.count;
  return Array.from({length:towers},(_,i)=>{
    b.getMatrixAt(i,m);
    return [m.elements[12],m.elements[14],a.getX(i),a.getY(i),a.getZ(i)].join(',');
  });
};

test('facade detail stays stable through streaming and never touches the yard instances',()=>{
  const chunks=[make(0,640,'high'),make(0,335,'medium'),make(335,640,'medium'),make(0,640,'low')];
  try {
    const [full,left,right,low]=chunks.map(batch);
    assert.deepEqual(layout(full),[...layout(left),...layout(right)]);
    assert.equal(details(full).count,full.count);
    for(let i=0;i<full.count;i++){
      const a=details(full);
      if(i<full.userData.substationFirstInstance){
        assert.ok(a.getX(i)>=4 && a.getY(i)>=8 && a.getZ(i)>0);
      }else assert.deepEqual([a.getX(i),a.getY(i),a.getZ(i)],[0,0,0]);
    }
    assert.equal(details(low),undefined);
    assert.equal(chunks[0].group.children.filter(o=>o.isInstancedMesh).length,1);
    assert.equal(full.material.depthWrite,true);
    assert.equal(full.material.transparent,false);
    assert.ok(full.geometry instanceof THREE.BoxGeometry);
    assert.equal(full.material.customProgramCacheKey(),left.material.customProgramCacheKey());
    assert.notEqual(full.material.customProgramCacheKey(),low.material.customProgramCacheKey());
  } finally { chunks.forEach(c=>c.dispose()); }
});

test('live Low tier mutes cached tower facades and restores detail without rebuilding the scene',()=>{
  const live=createStormlineRaceScene(new THREE.Scene());
  try {
    const towers=[];
    live.group.traverse(o=>{
      if(o.isInstancedMesh&&o.geometry.getAttribute('atlasStormFacade')) towers.push(o);
    });
    assert.ok(towers.length>10);
    const shaders=towers.slice(0,2).map(o=>{
      const shader={...THREE.ShaderLib.standard,uniforms:{}};
      o.material.onBeforeCompile(shader,undefined);
      return shader.uniforms.atlasStormFacadeEnabled;
    });
    assert.equal(shaders[0],shaders[1]);
    assert.equal(shaders[0].value,1);
    const mesh=towers[0], geo=mesh.geometry, material=mesh.material;
    live.update(660,0,false,'low');
    assert.equal(shaders[0].value,0);
    live.update(660,0,false,'medium');
    assert.equal(shaders[0].value,1);
    assert.equal(mesh.geometry,geo);
    assert.equal(mesh.material,material);
  } finally { live.dispose(); }
});
