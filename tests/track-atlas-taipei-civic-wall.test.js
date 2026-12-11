import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

test('the finite Taipei civic wall uses metric masonry on the same boxes, with the stock Low and Endless surfaces',()=>{
  const scenery=createSceneryKit(), kit=createTunnelKit(scenery);
  const walls = (low,finite)=>{
    const rows=[];
    kit.buildChunk('taipei',23,RACE_TRACKS.taipei.sections,false,low,finite).traverse(m=>{
      if(m.isMesh&&m.scale.x===2.4&&m.scale.y===12)rows.push(m);
    });
    return rows;
  };
  try{
    const high=walls(false,true), low=walls(true,true), endless=walls(false,false);
    assert.ok(high.length>5);
    const detailed=high[0].material, stock=low[0].material;
    assert.notEqual(detailed,stock);
    assert.equal(endless[0].material,stock);
    assert.ok(high.every(m=>m.material===detailed));
    assert.deepEqual(high.map(m=>m.geometry),low.map(m=>m.geometry));
    assert.deepEqual(high.map(m=>m.scale.toArray()),low.map(m=>m.scale.toArray()));
    assert.deepEqual(high.map(m=>m.parent.position.toArray()),low.map(m=>m.parent.position.toArray()));
    assert.ok(detailed.depthWrite&&!detailed.transparent&&detailed.map===null);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    detailed.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/taipeiCivicMortar/);
    assert.match(shader.fragmentShader,/fwidth\(/);
    assert.match(shader.vertexShader,/vTaipeiCivicWall = uv/);
    assert.deepEqual(new Set(kit.plainSamples('taipei').map(m=>m.material)),new Set([stock,detailed]));
  }finally{kit.dispose();scenery.dispose();}
});
