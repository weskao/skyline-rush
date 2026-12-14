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

test('the Stormline entrances add opaque podium lighting without changing the finish or Low', () => {
  const chunks = [
    createStormlineChunk('night-start', 0, 300, sampleStormlineRoad, 'high'),
    createStormlineChunk('s-boulevard', 0, 300, sampleStormlineRoad, 'medium'),
    createStormlineChunk('skyline-finish', 0, 300, sampleStormlineRoad, 'high'),
    createStormlineChunk('night-start', 0, 300, sampleStormlineRoad, 'low'),
  ];
  try {
    const [entry, boulevard, finish, low] = chunks.map(c => c.group.children.find(o => o.name.startsWith('stormline:buildings:')));
    const programs = [entry, boulevard, finish, low].map(mesh => {
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
      mesh.material.onBeforeCompile(shader, undefined);
      return { ...shader, key: mesh.material.customProgramCacheKey() };
    });
    for (const i of [0, 1]) {
      assert.match(programs[i].fragmentShader, /atlasPodiumBelt/);
      assert.match(programs[i].fragmentShader, /atlasGlazingSpine/);
      assert.match(programs[i].fragmentShader, /fwidth\(grid\)/);
      assert.notEqual(programs[i].key, programs[2].key);
      assert.ok(programs[i].uniforms.atlasStormFacadeEnabled);
      assert.equal([entry, boulevard][i].material.transparent, false);
      assert.equal(chunks[i].group.children.filter(o => o.isInstancedMesh).length, 1);
    }
    assert.doesNotMatch(programs[2].fragmentShader, /atlasPodiumBelt|atlasGlazingSpine/);
    assert.doesNotMatch(programs[3].fragmentShader, /atlasPodiumBelt|atlasGlazingSpine/);
    assert.equal(details(low), undefined);
  } finally { chunks.forEach(c => c.dispose()); }
});

test('the downcity service blocks reuse the existing podium treatment without adding draws, materials or geometry',()=>{
  const candidate=createStormlineChunk('downcity-s',480,760,sampleStormlineRoad,'high');
  const exit=createStormlineChunk('hairpin-east',480,760,sampleStormlineRoad,'high');
  const low=createStormlineChunk('downcity-s',480,760,sampleStormlineRoad,'low');
  try{
    const [a,b,c]=[candidate,exit,low].map(world=>world.group.children.find(o=>o.name.startsWith('stormline:buildings:')));
    const shader={...THREE.ShaderLib.standard,uniforms:{}};
    a.material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/atlasPodiumBelt/);
    assert.match(shader.fragmentShader,/atlasGlazingSpine/);
    assert.match(shader.fragmentShader,/atlasCanopySoffitInsert/,'existing warm canopy underside still compiles');
    assert.equal(a.material.transparent,false);
    assert.ok(a.geometry instanceof THREE.BoxGeometry);
    assert.equal(candidate.group.children.filter(o=>o.name.startsWith('stormline:buildings:')).length,1);
    assert.doesNotMatch(b.material.customProgramCacheKey(),/street-frontage/);
    assert.equal(details(c),undefined);
    assert.doesNotMatch(c.material.customProgramCacheKey(),/street-frontage/);
  }finally{[candidate,exit,low].forEach(x=>x.dispose());}
});
