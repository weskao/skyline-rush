import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createSkyScene } from '../src/sky-scene.js';
import { SKY_JUMPS, skyGapAt } from '../src/sky-track.ts';


function fixture(factory){
  const scene = new Scene(), course = factory(scene);
  const rail = course.parts.group.children.find(n=>n.isInstancedMesh&&n.material===course.parts.trim.rails);
  assert.ok(rail);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  rail.material.onBeforeCompile(shader);
  return {course,rail,shader};
}
test('only real takeoff and landing rail rows receive a narrow shader-only warning band in detailed finite modes',()=>{
  const {course,rail,shader}=fixture(createSkyScene);
  assert.ok(shader.uniforms.skyGapRailStream,'no selective rail warning program');
  assert.match(shader.vertexShader,/gl_InstanceID\s*\/\s*2/);
  assert.match(shader.fragmentShader,/vSkyRailPaint\.w > \.5/);
  const ranges=[...shader.vertexShader.matchAll(/skyRailRow\s*>=\s*(\d+)\.0\s*&&\s*skyRailRow\s*<\s*(\d+)\.0/g)]
    .map(([,first,end])=>[Number(first),Number(end)]);
  const expected=SKY_JUMPS.flatMap(({gapFrom,gapTo})=>{
    const before=Array.from({length:4},(_,i)=>Math.floor(gapFrom/10)-3+i)
      .filter(row=>row*10>=gapFrom-20 && row*10<gapFrom && !skyGapAt(row*10+1));
    return [[before[0],before.at(-1)+1],[Math.round(gapTo/10),Math.round(gapTo/10)+2]];
  });
  assert.deepEqual(ranges,expected);
  const v=shader.uniforms.skyGapRailStream.value;
  course.update(4694,'medium');assert.deepEqual(v.toArray(),[455,1]);
  course.update(4694,'low');assert.deepEqual(v.toArray(),[455,0]);
  course.update(4694,'high',true);assert.deepEqual(v.toArray(),[455,0]);
  course.update(4704,'high');assert.deepEqual(v.toArray(),[456,1]);
  assert.equal(rail.material.map,null);assert.equal(rail.instanceColor,null);
  course.dispose();
});

