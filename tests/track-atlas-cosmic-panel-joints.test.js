import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {createTunnelKit} from '../src/world-tour-tunnels.js';
import {RACE_TRACKS} from '../src/game.js';

test('Cosmic wall seams use matching panel coordinates across streamed metal, without changing Low or the opaque shell',()=>{
  const kit=createSceneryKit(),tunnels=createTunnelKit(kit), sections=RACE_TRACKS.cosmic.sections;
  const get=(i,low=false,finite=true)=>tunnels.buildChunk('cosmic',i,sections,false,low,finite).children[0];
  try{
    const a=get(42),b=get(43),low=get(42,true),stock=get(42,false,false);
    assert.equal(a.material,b.material);
    assert.equal(a.material,low.material);
    assert.equal(a.material.transparent,false);
    assert.equal(a.material.map,null);
    for(const key of ['position','color','normal']) assert.deepEqual(stock.geometry.attributes[key].array,low.geometry.attributes[key].array);
    assert.deepEqual(stock.geometry.index.array,low.geometry.index.array);
    assert.ok(a.geometry.attributes.uv.array.some(v=>v>0));
    const panel=(mesh,value)=>{
      const {uv,position}=mesh.geometry.attributes;
      assert.ok(uv&&uv.count===position.count);
      return new Set(Array.from({length:uv.count},(_,i)=>i).filter(i=>uv.getX(i)===value)
        .map(i=>[position.getX(i),position.getY(i),position.getZ(i),uv.getY(i)].join(',')));
    };
    const one=panel(a,101),two=panel(b,101);
    assert.ok(one.size>=6);
    assert.deepEqual(one,two);
    assert.ok(low.geometry.attributes.uv.array.every(v=>v===0));
    const shader={...ShaderLib.standard,uniforms:{}};
    a.material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/vCosmicPanel/);
    assert.match(shader.fragmentShader,/cosmicPanelJoint/);
  }finally{tunnels.dispose();kit.dispose();}
});
