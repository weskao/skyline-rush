import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

test('Coastal sea pergola shares its weathered sidewall material without changing the open boost shelter', () => {
  const scenery=createSceneryKit(), kit=createTunnelKit(scenery), sections=RACE_TRACKS.coastal.sections;
  function snapshot(low,finite) {
    const found=[], walls=[];
    for(const i of [48,49,50]){
      kit.buildChunk('coastal',i,sections,false,low,finite).traverse(node=>{
        if(!node.isMesh)return;
        found.push([node.geometry,...node.position.toArray(),...node.scale.toArray(),...node.parent.position.toArray()]);
        if(node.scale.x===2&&node.scale.y===6&&node.scale.z===24)walls.push(node);
      });
    }
    return {found,walls};
  }
  try{
    const hi=snapshot(false,true),lo=snapshot(true,true),endless=snapshot(false,false);
    assert.ok(hi.walls.length>20);
    const fine=hi.walls[0].material,stock=lo.walls[0].material;
    assert.notEqual(fine,stock,'only the finite detailed wall uses the stone finish');
    assert.ok(hi.walls.every(m=>m.material===fine));
    assert.ok(endless.walls.every(m=>m.material===stock));
    assert.deepEqual(hi.found,lo.found);
    assert.deepEqual(hi.found,endless.found);
    assert.ok(fine.depthWrite&&!fine.transparent&&fine.map===null);
    assert.deepEqual(new Set(kit.plainSamples('coastal').map(m=>m.material)),new Set([stock,fine]));
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    fine.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/coastalPergolaUv = uv/);
    assert.match(shader.vertexShader,/coastalPergolaSide = abs\(normal.x\)/);
    assert.match(shader.fragmentShader,/fwidth\(panel\)/);
    assert.match(shader.fragmentShader,/saltTrace/);
    assert.match(shader.fragmentShader,/coastalPergolaSide/);
  } finally{kit.dispose();scenery.dispose();}
});
