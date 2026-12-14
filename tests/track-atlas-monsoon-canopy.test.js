import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, IcosahedronGeometry, Vector3 } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('rainforest crown forms break up the spherical silhouette without adding foliage draws or triangles',()=>{
  const opts={from:480,to:720,quality:'medium'}, a=createMonsoonRuinsChunk(opts), b=createMonsoonRuinsChunk(opts);
  const trees=c=>c.group.children.filter(o=>o.name==='monsoon-mixed-rainforest-canopy');
  const shape=trees(a), source=new IcosahedronGeometry(1,1);
  try {
    assert.equal(shape.length,3);
    assert.equal(shape[1].geometry.attributes.position.count,source.attributes.position.count);
    for(const [i,tree] of shape.entries()){
      const c=tree.geometry.getAttribute('color');
      assert.equal(c.count,tree.geometry.attributes.position.count);
      assert.deepEqual(c.array,trees(b)[i].geometry.getAttribute('color').array);
    }
    const p=shape[1].geometry.getAttribute('position');
    const radii=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).length());
    assert.ok(Math.min(...radii)<.89 && Math.max(...radii)>1.09);
    assert.ok(Math.max(...radii)<1.23,'stay within the existing travel corridor margin');
    const canopy=shape[1], color=new Color();
    const colors=new Set(Array.from({length:canopy.count},(_,i)=>canopy.getColorAt(i,color).getHex()));
    assert.ok(colors.size>=4,'use multiple seed-stable tree tones in the same draw');
    assert.equal(canopy.instanceColor.version,1);
    a.update(22,false,'low');a.update(25,false,'high');
    assert.equal(canopy.instanceColor.version,1,'quality changes only the rendered instance count');
  } finally { a.dispose(); b.dispose(); source.dispose(); }
});

test('Monsoon streams independent tree transforms over one reference-counted forest kit',()=>{
  const a=createMonsoonRuinsChunk({from:480,to:720,quality:'high'});
  const b=createMonsoonRuinsChunk({from:720,to:960,quality:'medium'});
  const trees=c=>c.group.children.filter(o=>o.name==='monsoon-mixed-rainforest-canopy');
  const first=trees(a), second=trees(b);
  let disposedGeom=0,disposedMat=0,disposedInstances=0;
  try{
    assert.equal(first.length,3);
    for(let i=0;i<3;i++){
      assert.equal(first[i].geometry,second[i].geometry);
      assert.equal(first[i].material,second[i].material);
      assert.notEqual(first[i].instanceMatrix,second[i].instanceMatrix);
      first[i].geometry.addEventListener('dispose',()=>disposedGeom++);
      first[i].material.addEventListener('dispose',()=>disposedMat++);
      first[i].addEventListener('dispose',()=>disposedInstances++);
    }
    a.dispose();
    assert.equal(disposedInstances,3);
    assert.equal(disposedGeom,0);
    assert.equal(disposedMat,0);
    b.update(4,false,'low');
    assert.ok(second[1].count>0);
    b.dispose();
    assert.equal(disposedGeom,3);
    assert.equal(disposedMat,3);
    a.dispose();b.dispose();
    assert.equal(disposedGeom,3);
    const c=createMonsoonRuinsChunk({from:0,to:240,quality:'low'});
    try{assert.notEqual(trees(c)[0].geometry,first[0].geometry);}
    finally{c.dispose();}
  }finally{a.dispose();b.dispose();}
});

test('rainforest canopy tips read distinctly warmer and brighter than the shaded understorey at the same budget',()=>{
  const chunk=createMonsoonRuinsChunk({from:480,to:720,quality:'high'});
  try{
    const [_,leaves,fringe]=chunk.group.children.filter(o=>o.name==='monsoon-mixed-rainforest-canopy');
    for(const m of [leaves,fringe]){
      const g=m.geometry,pos=g.getAttribute('position'),rgb=g.getAttribute('color'),high=[],low=[];
      for(let i=0;i<pos.count;i++){
        const target=pos.getY(i)>.5?high:pos.getY(i)<-.5?low:null;
        if(target)target.push([rgb.getY(i),rgb.getX(i)/rgb.getY(i)]);
      }
      assert.ok(high.length&&low.length);
      const average=(rows,k)=>rows.reduce((s,x)=>s+x[k],0)/rows.length;
      assert.ok(average(high,0)-average(low,0)>=.24,'a lighter overcast crown and denser shaded underside');
      assert.ok(average(high,1)-average(low,1)>.08,'retain a warm crown above cooler dense green');
      assert.ok(Math.max(...rgb.array)<1.23,'avoid luminous hot spots from a purely diffuse color');
    }
  }finally{chunk.dispose();}
});
