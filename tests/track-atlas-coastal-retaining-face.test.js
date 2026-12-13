import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { buildShaderRack } from '../src/world-tour-shader-rack.ts';
import { createTunnelKit } from '../src/world-tour-tunnels.js';

test('finite seawall uses metre-anchored formwork only on the old retaining faces, never the two banks',()=>{
 const kit=createSceneryKit(), roots=[];
 try {
  const terrain=(i,low=false,finite=true)=>{
   const root=kit.terrain('coastal',i,low,true,null,true,finite);roots.push(root);
   assert.equal(root.children.length,1);return root.children[0];
  };
  const west=terrain(41), east=terrain(42), mid=terrain(46), finish=terrain(53);
  assert.ok(west.material.customProgramCacheKey().includes('coastal-retaining-concrete'));
  assert.equal(west.material,east.material);assert.equal(west.material,mid.material);assert.equal(west.material,finish.material);
  assert.equal(west.material.map,null);assert.equal(west.material.transparent,false);assert.equal(west.material.depthWrite,true);
  const attribute=mesh=>mesh.geometry.getAttribute('coastalWallSite');
  const a=attribute(west),b=attribute(east);
  assert.equal(a.count,west.geometry.getAttribute('position').count);
  assert.ok(a.array.subarray(0,44*3).every(x=>x===0),'bank vertices untouched');
  assert.equal(a.getX(44),4920);assert.equal(b.getX(44),5040);
  assert.deepEqual(Array.from(a.array.subarray(44*3,(44+4)*3)).filter((_,i)=>i%3!==0).map(x=>Math.round(x*1000)/1000),[0,0,.045,0,.94,0,1,0]);
  assert.ok(a.getZ(44+5)>0&&a.getZ(44+5)<.1,'the colour follows the start taper without patching the original height');
  assert.equal(b.getZ(45),1,'mid-run already shares full retaining finish');
  assert.ok(Math.abs(a.getX(44+20*4)-b.getX(44))<.00001,'panel phase is continuous across adjacent tiles');
  assert.ok(a.array.subarray((44+84+40)*3).every(x=>x===0),'seaward forces and original packed bank untouched');
  assert.equal(attribute(terrain(40)),undefined);
  assert.equal(attribute(terrain(42,true)),undefined);
  assert.equal(attribute(terrain(42,false,false)),undefined);
  const sh={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  west.material.onBeforeCompile(sh);
  assert.match(sh.fragmentShader,/fwidth\(wallPanel\)/);
  assert.match(sh.fragmentShader,/saltStreak/);
  assert.doesNotMatch(sh.fragmentShader,/texture\(|\bdiscard\s*;/);
 }finally{for(const r of roots)r.traverse(m=>{if(m.isMesh&&m.userData.ownGeometry)m.geometry.dispose()});kit.dispose();}
});

test('the new seawall shader compiles on an existing hidden rack bank, without adding a warm-up geometry',()=>{
 const kit=createSceneryKit(), tunnels=createTunnelKit(kit);
 try{
  const rack=buildShaderRack('coastal',kit,tunnels);
  const warm=rack.getObjectByName('terrain:coastal:0');
  assert.equal(rack.visible,false);
  assert.equal(rack.getObjectByName('terrain:coastal:42'),undefined);
  assert.equal(warm?.children.length,2);
  assert.ok(warm.children[0].material.customProgramCacheKey().includes('coastal-retaining-concrete'));
  assert.doesNotMatch(warm.children[1].material.customProgramCacheKey(),/coastal-retaining-concrete/);
  const mask=warm.children[0].geometry.attributes.coastalWallSite;
  assert.equal(mask.count,warm.children[0].geometry.attributes.position.count);
  assert.ok(mask.array.every(v=>v===0));
 }finally{kit.dispose();tunnels.dispose();}
});
