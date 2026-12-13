import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createWorldTourScene, roadObstacles } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';

test('Cosmic curb guide lights live in the existing shoulder material and switch off in Low and Endless',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene);
  const marks=()=>scene.getObjectByName('World Tour sidewalk');
  const run=(track,quality,endless)=>tour.update(track,6360,quality,RACE_TRACKS[track].sections,0,false,endless);
  try {
    const obstacles=roadObstacles('cosmic');
    run('cosmic','low',false);
    const mesh=marks(),material=mesh.material,geometry=mesh.geometry,count=mesh.count;
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.atlasCosmicCurbLamps?.value,0,'Low installs the shader silently for first-frame warmup');
    const version=material.version;
    run('cosmic','high',false);
    assert.equal(shader.uniforms.atlasCosmicCurbLamps.value,1,'finite cosmic high enables the inserts');
    assert.equal(material.version,version,'changing quality does not replace or recompile the curb program');
    assert.match(shader.vertexShader,/length\(instanceMatrix\[1\].xyz\)/);
    assert.match(shader.fragmentShader,/cosmicCurbRecess/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=\s*cosmicCurbLamps/);
    for(const [id,q,unbounded,state] of [
      ['cosmic','medium',false,1],['cosmic','low',false,0],['cosmic','high',true,0],
      ['taipei','high',false,0],['cosmic','high',false,1],
    ]){
      run(id,q,unbounded);
      assert.equal(shader.uniforms.atlasCosmicCurbLamps.value,state);
      assert.equal(marks(),mesh);
      assert.equal(mesh.geometry,geometry);
      assert.equal(mesh.material,material);
      assert.equal(mesh.count,count);
    }
    assert.equal(roadObstacles('cosmic'),obstacles);
  }finally{tour.dispose();}
});
