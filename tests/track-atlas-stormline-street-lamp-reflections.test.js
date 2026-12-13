import assert from 'node:assert/strict';
import test from 'node:test';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

const compile=mesh=>{
  const s={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>\n#include <lights_fragment_end>\n#include <emissivemap_fragment>'};
  mesh.material.onBeforeCompile(s,undefined);
  return s;
};
test('wet amber reflections follow real alternating curbside lamp pods across a chunk seam',()=>{
  const edge='night-start', mode={value:1};
  const build=(start,end,quality='high')=>createStormlineChunk(edge,start,end,sampleStormlineRoad,quality,undefined,mode);
  const chunks=[build(40,100),build(100,124),build(185,220),build(390,451),build(40,100,'low')];
  const mesh=chunk=>chunk.group.getObjectByName('stormline:road:'+edge);
  const [first,following,unlit,opposite,low]=chunks.map(mesh);
  try{
    const a=compile(first),b=compile(following),c=compile(unlit),d=compile(opposite);
    const sites=s=>s.uniforms.atlasStreetWarmLamps?.value.map(v=>v.toArray());
    assert.deepEqual(sites(a),[[84,.18]],'bind the 84 m right lamp to its adjacent wet lane');
    assert.deepEqual(sites(b),sites(a),'the second chunk retains the first chunk lamp phase');
    assert.deepEqual(sites(d),[[420,.82]],'the next real lamp sits on the opposite side');
    assert.equal(sites(c),undefined,'no extra wet reflection shader at a distant unlit chunk');
    assert.ok(a.fragmentShader.includes('atlasStreetLampReflection'));
    assert.doesNotMatch(a.fragmentShader,/sampler2D|\\bdiscard\\b/);
    assert.equal(a.uniforms.atlasStreetDrainEnabled,mode,'manual atmosphere still bypasses street detail');
    assert.equal(low.geometry.hasAttribute('atlasStormCurveStation'),false);
    const get=o=>o.geometry.getAttribute('atlasStormCurveStation');
    assert.equal(get(first).getX(get(first).count-1),get(following).getX(0));
    assert.equal(first.geometry.index.count,low.geometry.index.count);
    assert.equal(first.material.transparent,false);
  }finally{chunks.forEach(chunk=>chunk.dispose());}
});
