import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,ShaderLib,Vector3} from 'three';
import {createWorldTourScene} from '../src/world-tour-scene.js';
import {createTaipeiRiverGeometry,TAIPEI_RIVER_NAME,TAIPEI_RIVER_WATER_Y} from '../src/taipei-riverbank.ts';
import {trackFrame} from '../src/track-paths.ts';
import {RACE_TRACKS} from '../src/game.js';

test('Taipei river, quay and recessed amber fittings use one opaque mesh with a level river',()=>{
  const {geometry,ranges}=createTaipeiRiverGeometry();
  try {
    const xyz=geometry.attributes.position, code=geometry.attributes.riverCode;
    assert.equal(code.count,xyz.count);
    assert.ok(geometry.index.count<20000&&ranges.length>25);
    assert.equal(ranges.at(-1),geometry.index.count);
    let river=0,lights=0;
    for(let i=0;i<xyz.count;i++){
      const s=code.getX(i),kind=code.getZ(i),p=new Vector3().fromBufferAttribute(xyz,i);
      const f=trackFrame('taipei',s,true);
      const dx=p.x-f.point.x,dz=p.z-f.point.z;
      assert.ok(dx*f.right[0]+dz*f.right[2]>18.2);
      if(kind===1){river++;assert.ok(Math.abs(p.y-TAIPEI_RIVER_WATER_Y)<1e-4);}
      if(kind===-1)lights++;
    }
    assert.ok(river>200&&lights>200);
  }finally{geometry.dispose();}
});

test('Taipei river streams by draw range and freezes ripples without rebuilding on Low',()=>{
  const scene=new Scene(), tour=createWorldTourScene(scene), sections=RACE_TRACKS.taipei.sections;
  try{
    tour.update('taipei',2500,'high',sections,2,false);
    assert.equal(scene.getObjectByName(TAIPEI_RIVER_NAME),undefined);
    const sample=scene.getObjectByName('Taipei river shader sample');
    assert.equal(sample.parent.visible,false,'the sample only draws in the warmup pass');
    assert.equal(sample.geometry.attributes.riverCode.count,3);
    tour.update('taipei',7600,'high',sections,3,false);
    const mesh=scene.getObjectByName(TAIPEI_RIVER_NAME);
    assert.ok(mesh.visible && mesh.material.depthWrite && !mesh.material.transparent);
    const geo=mesh.geometry, material=mesh.material;
    assert.equal(sample.material,material,'warmup and streamed water share the exact variant');
    const first=geo.drawRange.start;
    assert.ok(geo.drawRange.count<geo.index.count);
    const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader,undefined);
    assert.equal(shader.uniforms.taipeiRiverTime.value,3);
    tour.update('taipei',8450,'low',sections,9,true);
    assert.equal(mesh.geometry,geo);
    assert.equal(mesh.material,material);
    assert.ok(geo.drawRange.start>first);
    assert.equal(shader.uniforms.taipeiRiverTime.value,0);
    tour.update('taipei',8450,'high',sections,9,false,true);
    assert.equal(mesh.visible,false);
  } finally {tour.dispose();}
});
