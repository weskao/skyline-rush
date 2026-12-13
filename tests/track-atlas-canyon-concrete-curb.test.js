import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderLib } from 'three';
import { createClassicRoadRender } from '../src/classic-road-render.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

test('the intentional concrete jersey pattern uses the existing curb draw and remains available on touch High',()=>{
  const segments=6, geo=new BoxGeometry(1,1,1), material=new MeshStandardMaterial();
  const road=new Mesh(new BufferGeometry(),material);
  for(const [label,size] of [['position',3],['normal',3],['uv',2]])
    road.geometry.setAttribute(label,new Float32BufferAttribute(Array((segments+1)*2*size).fill(0),size));
  road.geometry.setIndex(Array(segments*6).fill(0));
  const m=()=>new InstancedMesh(geo,new MeshBasicMaterial(),segments*3);
  const curbs=new InstancedMesh(geo,material,segments*2), mats={
    road,curbs,laneLines:m(), edgeLines:m(),railLights:m(),tunnelRoofs:m(),tunnelWalls:m(),shortcutDeck:m(),surfaceMarks:m()
  };
  const shapes=[];
  const renderer=createClassicRoadRender(mats,segments,(mesh,...args)=>{if(mesh===curbs)shapes.push(args)},.2);
  const at=(id,visible,touch=true)=>renderer.update(id,classicRoadRoute(id),675,RACE_TRACKS[id].sections,touch,true,true,false,0,visible);
  try{
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    const key=material.customProgramCacheKey(), version=material.version;
    assert.match(shader.fragmentShader,/concreteCurbJoint/);
    assert.match(shader.fragmentShader,/concreteCurbAmber/);
    const enabled=shader.uniforms.atlasCanyonCurbFace;
    assert.equal(enabled.value,0);
    at('canyon',false);
    const before=shapes.splice(0);
    at('canyon',true);
    assert.equal(enabled.value,1,'touch only affects the sparse budget, not curb quality when High');
    assert.equal(material.customProgramCacheKey(),key);
    assert.equal(material.version,version);
    assert.equal(curbs.geometry,geo);
    assert.equal(curbs.count,segments*2);
    assert.deepEqual(shapes,[],'changing the face does not rebuild the physical transforms');
    assert.equal(before.length,segments*2);
    at('aurora',true);assert.equal(enabled.value,0);
    at('canyon',false);assert.equal(enabled.value,0);
  }finally{
    for(const m of Object.values(mats))m.material.dispose();
    geo.dispose();road.geometry.dispose();
  }
});
