import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { createTaipeiRiverbank, createTaipeiRiverGeometry } from '../src/taipei-riverbank.ts';

test('the static Taipei quay light wash is tagged only on the road-facing panels around emitted brass insets', () => {
  const {geometry:g}=createTaipeiRiverGeometry();
  try {
    const {position:p,riverCode:c}=g.attributes;
    assert.equal(p.count,12496);
    assert.equal(g.index.count,18744);
    const nearly=(a,b)=>Math.abs(a-b)<.002;
    const lenses=[];
    const faces=[];
    for(let i=0;i<c.count;i+=4){
      if(c.getZ(i)===-2){
        const mid=(c.getX(i)+c.getX(i+1))/2;
        if(mid>=9160&&mid<9380)lenses.push(mid);
        continue;
      }
      if(c.getZ(i)!==5.25)continue;
      assert.ok([1,2,3].every(j=>c.getZ(i+j)===5.25));
      const span=c.getX(i+1);
      assert.ok(span>2 && nearly(c.getX(i),-span));
      assert.ok([-.10,-.10,.82,.82].every((n,j)=>nearly(c.getY(i+j),n)));
      const midpoint=candidates=>candidates.find(mid=>nearPoint(mid-span,0)&&nearPoint(mid+span,1));
      const nearPoint=(station,j)=>{
        const f=trackFrame('taipei',station,true);
        return nearly(p.getX(i+j),f.point.x+f.right[0]*12.84)
          &&nearly(p.getZ(i+j),f.point.z+f.right[2]*12.84);
      };
      faces.push({midpoint});
    }
    assert.ok(lenses.length>10);
    assert.equal(faces.length,lenses.length);
    const paired=faces.map(f=>f.midpoint(lenses));
    assert.ok(paired.every(Number.isFinite));
    assert.equal(new Set(paired).size,lenses.length);
    assert.ok(paired.some(m=>nearly(m,9214.9))&&paired.some(m=>nearly(m,9242)));
  } finally{g.dispose();}
});

test('the quay material enables only static Mid/High lamp bounce and preserves the existing river clock and quality uniform', () => {
  const parent=new Group(), river=createTaipeiRiverbank(parent);
  try {
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <emissivemap_fragment>'};
    const sample=river.shaderSample();
    sample.material.onBeforeCompile(shader,null);
    assert.deepEqual(Object.keys(shader.uniforms),['taipeiRiverTime','taipeiRiverShimmer']);
    const fragment=shader.fragmentShader;
    assert.match(fragment,/taipeiRiverV\.z > 5\.20 && taipeiRiverV\.z < 5\.30 && taipeiRiverShimmer > \.9/);
    const bounce=fragment.slice(fragment.indexOf('5.20'),fragment.indexOf('taipeiRiverV.z < -0.5'));
    assert.match(bounce,/totalEmissiveRadiance \+= vec3/);
    assert.doesNotMatch(bounce,/taipeiRiverTime/);
    river.update('taipei',9230,'medium',72,true,false);
    assert.equal(shader.uniforms.taipeiRiverTime.value,0);
    assert.equal(shader.uniforms.taipeiRiverShimmer.value,1);
    river.update('taipei',9230,'high',27,false,false);
    assert.equal(shader.uniforms.taipeiRiverTime.value,27);
    assert.equal(shader.uniforms.taipeiRiverShimmer.value,1);
    river.update('taipei',9230,'low',27,false,false);
    assert.equal(shader.uniforms.taipeiRiverTime.value,0);
    assert.equal(shader.uniforms.taipeiRiverShimmer.value,.42);
    sample.geometry.dispose();
  } finally {river.dispose();}
});
