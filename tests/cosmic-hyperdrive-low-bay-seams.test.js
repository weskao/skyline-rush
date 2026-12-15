import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCosmicHyperdriveMaterial,createCosmicHyperdriveShell } from '../src/cosmic-hyperdrive-shell.ts';

test('only the two inboard sloping machinery bands gain finished non-emissive bay seams',()=>{
  const mat=createCosmicHyperdriveMaterial();
  const high=createCosmicHyperdriveShell(5160,5280,5060,5500,mat,true,true);
  const low=createCosmicHyperdriveShell(5160,5280,5060,5500,mat,false,false);
  try{
    const highUv=high.geometry.attributes.uv,lowUv=low.geometry.attributes.uv;
    const expected=new Set();
    // Six indices for each profile quad; every full row has eleven profile and four cable quads.
    for(let row=0;row<16;row++)for(const col of [2,8])
      for(let k=0;k<6;k++)expected.add(high.geometry.index.getX(row*90+col*6+k));
    assert.equal(expected.size,128);
    const tagged=new Set();
    for(let i=0;i<highUv.count;i++)if(highUv.getX(i)<0){
      tagged.add(i);
      assert.ok(highUv.getY(i)>=1.11&&highUv.getY(i)<=4.31);
    }
    assert.deepEqual(tagged,expected);
    for(let i=0;i<lowUv.count;i++)assert.equal(lowUv.getX(i),0);
    for(const g of [high.geometry,low.geometry])assert.equal(g.index.count%3,0);
    const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    mat.onBeforeCompile(shader);
    const [surface,emissive]=shader.fragmentShader.split('#include <emissivemap_fragment>');
    assert.ok(surface.includes('vCosmicPanel.x < -.5')&&surface.includes('diffuseColor.rgb *= 1. - .66 * cosmicLowerBayJoint'));
    assert.ok(!emissive.includes('cosmicLowerBayJoint'));
  }finally{high.geometry.dispose();low.geometry.dispose();mat.dispose();}
});
