import assert from 'node:assert/strict';
import test from 'node:test';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('only the current relief mask reveals warm-gray stone while Low remains untextured',()=>{
 const kit=createSceneryKit();
 const rock=kit.terrain('coastal',34,false,true,null,true,true);
 const low=kit.terrain('coastal',34,true,true,null,true,true);
 try {
  const mesh=rock.children[0], attr=mesh.geometry.getAttribute('coastalRelief');
  assert.ok(attr&&attr.array.some(v=>v>0));
  assert.equal(rock.children.length,1);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',
   fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'};
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/vec3 coastalExposedStone = mix/);
  assert.match(shader.fragmentShader,/diffuseColor.rgb = mix\(diffuseColor.rgb, coastalExposedStone, clamp\(facing\*/);
  assert.doesNotMatch(shader.fragmentShader,/uniform\s+sampler2D|\bdiscard\b/);
  assert.equal(low.children[0].geometry.getAttribute('coastalRelief'),undefined);
 }finally{
  for(const g of [rock,low])for(const obj of g.children)obj.geometry.dispose();
  kit.dispose();
 }
});
