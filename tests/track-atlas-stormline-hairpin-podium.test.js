import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

const get = (edge,start,end,quality)=>createStormlineChunk(edge,start,end,sampleStormlineRoad,quality);
test('only the two existing hairpin towers encode a road-facing podium, independent of chunk splits',()=>{
  for(const quality of ['medium','high'])for(const [start,end,selected] of [[0,300,[]],[300,600,[0]],
    [600,900,[4]],[900,1200,[]],[304,330,[0]],[768,790,[0]]]){
    const chunk=get('hairpin-east',start,end,quality);
    try{
      const mesh=chunk.group.getObjectByName('stormline:buildings:hairpin-east');
      const data=mesh.geometry.getAttribute('atlasStormFacade');
      const marked=[];
      for(let i=0;i<data.count;i++)if(data.getX(i)<0){marked.push(i);assert.ok(data.getY(i)>=8&&data.getZ(i)>0);}
      assert.deepEqual(marked,selected);
      assert.ok(data.array.every(Number.isFinite));
      assert.equal(mesh.material.transparent,false);
    }finally{chunk.dispose();}
  }
  for(const [edge,start,end,quality] of [['hairpin-east',300,900,'low'],['downcity-s',300,900,'medium']]){
    const chunk=get(edge,start,end,quality);
    try{
      const a=chunk.group.getObjectByName('stormline:buildings:'+edge).geometry.getAttribute('atlasStormFacade');
      if(quality==='low')assert.equal(a,undefined);else for(let i=0;i<a.count;i++)assert.ok(a.getX(i)>=0);
    }finally{chunk.dispose();}
  }
});
test('entrance sign is exposed on +X only, with original absolute column grid and the same canopy program variant',()=>{
  const chunk=get('hairpin-east',600,900,'medium');
  try{
    const m=chunk.group.getObjectByName('stormline:buildings:hairpin-east').material;
    assert.equal(m.customProgramCacheKey(),'stormline-tower-facade-v3-canopy');
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>\n#include <lights_fragment_end>'};
    m.onBeforeCompile(shader,undefined);
    assert.match(shader.vertexShader,/normal\.x > 0\.5 \? atlasStormFacade\.x : abs\(atlasStormFacade\.x\)/);
    assert.match(shader.fragmentShader,/facadeSize = vec2\(abs\(atlasFacadeCoords\.z\), atlasFacadeCoords\.w\)/);
    assert.match(shader.fragmentShader,/if \(atlasFacadeCoords\.z < -0\.5\)/);
    assert.match(shader.fragmentShader,/serviceLamp/);
  }finally{chunk.dispose();}
});
test('a street lamp or the key light never burns a white patch over the tower windows: its direct highlight peaks at 0.09',()=>{
  const chunk=get('north-arterial',0,300,'high');
  try{
    const m=chunk.group.getObjectByName('stormline:buildings:north-arterial').material;
    assert.match(m.customProgramCacheKey(),/^stormline-tower-facade-v3/);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    m.onBeforeCompile(shader,undefined);
    const [,after]=shader.fragmentShader.split('#include <lights_fragment_end>');
    assert.match(after,/^\s*if \(atlasStormFacadeEnabled > 0\.5 && abs\(atlasFacadeCoords\.z\) > 0\.5\) \{/,
      'only the tower sides, after every light is summed');
    assert.match(after,/reflectedLight\.directSpecular \*= min\(1\.0, 0\.09 \/ max\(facadeGlare, 0\.0001\)\)/);
    // The sky's reflection turned whole windowless sides white; it is held down the same way, window light is not.
    assert.match(after,/reflectedLight\.indirectSpecular \*= min\(1\.0, 0\.09 \/ max\(facadeSky, 0\.0001\)\)/);
    assert.doesNotMatch(after.slice(0,after.indexOf('#include')),/totalEmissiveRadiance/);
  }finally{chunk.dispose();}
  const low=get('north-arterial',0,300,'low');
  try{
    const m=low.group.getObjectByName('stormline:buildings:north-arterial').material;
    assert.doesNotMatch(m.customProgramCacheKey(),/facade/,'Low keeps its plain towers');
  }finally{low.dispose();}
});
