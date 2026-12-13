import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';

test('the first drivable deck has a wet steel top and narrow guide only, without adding a mesh',()=>{
  const scene=createStormlineRaceScene(new Scene());
  try {
    const decks=scene.group.children.filter(node=>node.name==='shortcut-deck');
    assert.equal(decks.length,2);
    assert.equal(decks[0].material,decks[1].material);
    for(const [index,deck] of decks.entries()){
      const pos=deck.geometry.attributes.position, uv=deck.geometry.attributes.uv;
      const width=deck.geometry.attributes.stormlineDeckAcross;
      assert.ok(width?.normalized,`deck ${index} should have a compact cross-deck coordinate`);
      assert.equal(width.count,pos.count);
      assert.equal(width.array.BYTES_PER_ELEMENT,1);
      let top=0;
      for(let i=0;i<uv.count;i++)if(uv.getY(i)===4){
        assert.equal(width.getX(i),top%2);
        top++;
      }
      assert.ok(top>30);
    }
    const material=decks[0].material, source=ShaderLib.standard;
    const shader={vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/stormlineFirstTop\s*=\s*stormlineFirstDeck\s*&&/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\*=\s*\.18/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance[^;]*stormlineTopGuide/);
    scene.update(2460,0,false,'low');
    assert.equal(shader.uniforms.atlasStormlineSoffit.value,0);
    assert.equal(material.map,null);
  }finally{scene.dispose();}
});
