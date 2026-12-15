import assert from 'node:assert/strict';
import test from 'node:test';
import {ShaderLib} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';

test('only the Alpine rack-facing vertical fascia receives continuous stone course stations',()=>{
  const scenery=createSceneryKit(), groups=[];
  const terrain=(i,low=false,finite=true)=>{
    const t=scenery.terrain('alpine',i,low,true,null,true,finite);
    groups.push(t);
    return t.children[0];
  };
  try{
    for(const [chunk,a,b,count] of [[26,3180,3240,8],[27,3240,3360,15],[40,4800,4920,15]]){
      const high=terrain(chunk),stock=terrain(chunk,false,false),g=high.geometry,i=g.index;
      const mask=g.getAttribute('alpineSlope');
      const rows=[a];
      for(let s=(Math.floor(a/8)+1)*8;s<b;s+=8)rows.push(s);
      rows.push(b);
      assert.equal(rows.length,count+1);
      const owns=new Map();
      for(let row=0;row<count;row++){
        const face=180+66*row;
        const verts=[i.getX(face),i.getX(face+1),i.getX(face+2),i.getX(face+4)];
        assert.equal(new Set(verts).size,4);
        for(let j=0;j<4;j++) owns.set(verts[j],rows[row+j%2]+2);
        assert.equal(mask.getX(i.getX(face+6)),0,'rail ballast top remains ungraded');
      }
      assert.equal(mask.array.filter(v=>v>1.5).length,4*count);
      for(const [v,expected] of owns) assert.ok(Math.abs(mask.getX(v)-expected)<.001);
      assert.deepEqual(g.getAttribute('position').array,stock.geometry.attributes.position.array);
      assert.deepEqual(g.index.array,stock.geometry.index.array);
      assert.deepEqual(g.attributes.color.array,stock.geometry.attributes.color.array);
    }
    assert.equal(terrain(41).geometry.getAttribute('alpineSlope').array.filter(v=>v>1.5).length,0);
    assert.equal(terrain(26,true).geometry.getAttribute('alpineSlope'),undefined);
    const mat=terrain(40).material;
    assert.equal(mat.map,null);
    assert.equal(mat.transparent,false);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mat.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/if \(alpineRock\.w > 1\.5\)/);
    assert.match(shader.fragmentShader,/fwidth\(alpineMortarPhase\)/);
  }finally{
    for(const g of groups)for(const o of g.children)o.geometry.dispose();
    scenery.dispose();
  }
});
