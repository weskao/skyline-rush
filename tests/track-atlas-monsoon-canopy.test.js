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
