import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('finite windward inland rock has staggered facets in the existing bank pass',()=>{
  const kit=createSceneryKit(),banks=[];
  const make=(chunk,low=false,finite=true)=>{
    const root=kit.terrain('coastal',chunk,low,true,null,true,finite);
    banks.push(...root.children); return root.children[0];
  };
  try {
    const bank=make(28), next=make(29), old=make(28,false,false), low=make(28,true), cape=make(12);
    const relief=mesh=>mesh.geometry.getAttribute('coastalRelief');
    const pos=bank.geometry.getAttribute('position'), idx=bank.geometry.index;
    assert.equal(bank.material,next.material);
    assert.equal(bank.material,cape.material);
    assert.equal(bank.material.map,null);
    assert.equal(bank.material.transparent,false);
    assert.equal(bank.material.depthWrite,true);
    assert.equal(pos.count,relief(bank).count);
    assert.equal(relief(low),undefined);
    const w=relief(bank),b=relief(next);
    assert.ok(w.array.subarray(0,44).some(x=>x<-.8),'landward finite face carries a distinct rock mask');
    assert.ok(w.array.subarray(44,88).some(x=>x>.8),'seaward slope keeps the existing mask');
    const ledgesStart=bank.geometry.userData.coastalWindwardLedges.first;
    assert.equal(ledgesStart,88+24,'the anchor block is still present in full');
    assert.ok(w.array.subarray(88,ledgesStart).every(x=>x===0),'embedded anchors never receive rock tint');
    assert.ok(w.array.subarray(ledgesStart,bank.geometry.userData.coastalWindwardParapet?.first).every(x=>x<0),'new ledges shade as inland stone, not anchors');
    assert.ok(relief(old).array.every(x=>x>=0),'legacy Endless unchanged');
    assert.ok(relief(cape).array.every(x=>x>=0),'lighthouse cape retains its earlier rock detail');
    for(let i=0;i<88;i+=4)assert.equal(w.getX(i),0,'road-facing shoulder stays outside the effect');
    assert.deepEqual(w.array.slice(40,44),b.array.slice(0,4));
    assert.deepEqual(w.array.slice(84,88),b.array.slice(44,48));
    assert.deepEqual(pos.array.slice(0,88*3),old.geometry.getAttribute('position').array);
    assert.deepEqual(idx.array.slice(0,old.geometry.index.count),old.geometry.index.array);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    bank.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/abs\(cliffPoint\.w\)/);
    assert.match(shader.fragmentShader,/fwidth\(coastalCoarseVein\)/);
    assert.match(shader.fragmentShader,/coastalStoneFace/);
    assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
  } finally {
    banks.forEach(mesh=>mesh.geometry.dispose());kit.dispose();
  }
});

test('weathered inland slate breaks up layer seams with world-anchored staggered faulting',()=>{
  const kit=createSceneryKit();
  const [bank]=kit.terrain('coastal',28,false,true,null,true,true).children;
  try {
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    bank.material.onBeforeCompile(shader);
    const code=shader.fragmentShader;
    assert.match(code,/coastalBeddingRow\s*=\s*floor\(coastalCoarseVein\)/);
    assert.match(code,/coastalBeddingOffset\s*=\s*fract\(coastalBeddingRow/);
    assert.match(code,/coastalCrossJoint\s*=\s*coastalJointLine\s*\+\s*coastalBeddingOffset/);
    assert.match(code,/fwidth\(coastalJointLine\)/);
    assert.match(code,/grain=[^;]+;[\s\S]*?bedding\*coastalBrokenLayer/);
    assert.match(code,/float crossWidth=.*?[\s\S]*?if \(cliffPoint\.w < -\.035\)/);
    assert.doesNotMatch(code,/texture\(|\bdiscard\s*;/);
  } finally { bank.geometry.dispose(); kit.dispose(); }
});
