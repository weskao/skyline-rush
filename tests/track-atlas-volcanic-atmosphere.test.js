import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,ShaderLib} from 'three';
import {createMeasuredCourseScenes} from '../src/measured-course-scenes.ts';
import {VOLCANIC_ID} from '../src/courses/volcanic-crown-race.ts';
import {createVolcanicCrownChunk} from '../src/courses/volcanic-crown-scene.ts';

test('soft volcanic ash, embers and haze keep the original depth-consistent draws',()=>{
  const hi=createVolcanicCrownChunk('ground-4',1,'high');
  const twin=createVolcanicCrownChunk('ground-4',2,'high');
  const low=createVolcanicCrownChunk('ground-4',1,'low');
  try{
    const defined=[['volcanic-ash','ash',32,ShaderLib.points],['volcanic-embers','ember',36,ShaderLib.points],['heat-shimmer','heat',4,ShaderLib.basic]];
    for(const [name,kind,num,source] of defined){
      const a=hi.group.getObjectByName(name),b=twin.group.getObjectByName(name);
      assert.ok(a&&b);
      assert.equal(a.material.customProgramCacheKey(),`volcanic-${kind}-shape-v${kind==='ember'?2:1}`);
      assert.equal(a.material.customProgramCacheKey(),b.material.customProgramCacheKey());
      assert.equal(a.geometry.attributes.position.count,num);
      assert.equal(a.material.transparent,true);
      assert.equal(a.material.depthWrite,false);
      assert.equal(a.material.depthTest,true);
      const shader={vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,uniforms:{}};
      a.material.onBeforeCompile(shader,undefined);
      assert.match(shader.fragmentShader,/diffuseColor\.a \*= volcanoCoverage/);
      assert.match(shader.fragmentShader,/smoothstep/);
      assert.equal(low.group.getObjectByName(name),undefined);
    }
    const haze=hi.group.getObjectByName('heat-shimmer');
    assert.equal(haze.material.forceSinglePass,true);
    hi.update(4,true);
    for(const [name] of defined)assert.equal(hi.group.getObjectByName(name).visible,false);
    hi.update(4,false);
    for(const [name] of defined)assert.equal(hi.group.getObjectByName(name).visible,true);
  }finally{[hi,twin,low].forEach(x=>x.dispose());}
});


test('live volcanic Low hides atmosphere and skips ember uploads without rebuilding the cached chunk',()=>{
  const scene=new Scene(), world=createMeasuredCourseScenes(scene);
  try {
    const distance=6650;
    world.update(VOLCANIC_ID,distance,1,false,'medium');
    const chunk=scene.getObjectByName('volcanic-ground-4-1');
    const fx=['volcanic-ash','volcanic-embers','heat-shimmer'].map(name=>chunk.getObjectByName(name));
    assert.ok(chunk.visible && fx.every(x=>x.visible));
    const gpu=fx[1].geometry.attributes.position, version=gpu.version;
    world.update(VOLCANIC_ID,distance,2,false,'low');
    assert.ok(fx.every(x=>!x.visible));
    world.update(VOLCANIC_ID,distance,3,false,'low');
    assert.equal(gpu.version,version);
    world.update(VOLCANIC_ID,distance,4,false,'medium');
    assert.ok(fx.every(x=>x.visible && chunk.getObjectByName(x.name)===x));
    assert.equal(gpu.version,version,'even active embers only update a shader clock');
    const shader={vertexShader:ShaderLib.points.vertexShader,fragmentShader:ShaderLib.points.fragmentShader,uniforms:{}};
    fx[1].material.onBeforeCompile(shader,undefined);
    assert.equal(shader.uniforms.atlasEmberClock.value,4);
    assert.ok(scene.getObjectByName('pooled-lava-light').intensity>0);
  } finally {world.dispose();}
});
