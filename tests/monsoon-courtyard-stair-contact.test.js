import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial} from 'three';
import {monsoonTerrainMesh,setMonsoonDrainQuality} from '../src/courses/monsoon-terrain-mesh.ts';
import {setupMonsoonGroundPatina} from '../src/courses/monsoon-terrain-patina.ts';
test('the existing courtyard byte tags only the bases of road-facing stair risers', () => {
 const material=new MeshStandardMaterial({vertexColors:true});
 const palette={mud:'#383c31',jungle:'#46543a'};
 const right=monsoonTerrainMesh(5280,5460,1,material,palette,true);
 const left=monsoonTerrainMesh(5280,5460,-1,material,palette,true);
 const low=monsoonTerrainMesh(5280,5460,1,material,palette,false);
 try{
  const g=right.geometry,[stair]=g.userData.courtyardStairs, attr=g.getAttribute('monsoonCourtyardWeathering');
  assert.equal(attr.normalized,true);
  assert.equal(attr.itemSize,1);
  assert.equal(stair.faces,260);
  assert.equal(stair.treadCount,19);
  const starts=new Set(Array.from({length:stair.treadCount*2},(_,i)=>stair.firstVertex+Math.floor(i/2)*20+12+i%2));
  for(let i=0;i<attr.count;i++){
    const v=i-stair.firstVertex;
    const step=v>=0&&v<stair.vertices;
    assert.equal(attr.array[i],starts.has(i)?148:step?v<20*stair.treadCount?224:250:0);
  }
  const masonry=left.geometry.getAttribute('monsoonCourtyardWeathering').array;
  assert.ok(masonry.includes(255)); assert.ok(masonry.every(v=>v===0||v===255));
  assert.ok(low.geometry.getAttribute('monsoonCourtyardWeathering').array.every(v=>v===0));
  setMonsoonDrainQuality([right],false);
  assert.ok(g.drawRange.count<=stair.firstFace*3,'Low still excludes the entire staircase');
  setMonsoonDrainQuality([right],true);
  assert.equal(g.drawRange.count,Infinity);
 }finally{for(const mesh of [right,left,low])mesh.geometry.dispose();material.dispose();}
});
test('the wet courtyard shader decodes the contact band only inside existing High/Medium weathering',()=>{
 const material=new MeshStandardMaterial({vertexColors:true});
 const mode=setupMonsoonGroundPatina(material,false,true);
 const s={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
 material.onBeforeCompile(s,null);
 assert.equal(s.uniforms.monsoonGroundMix.value,0);
 mode(true);assert.equal(s.uniforms.monsoonGroundMix.value,1);
 assert.match(s.fragmentShader,/if \(vMonsoonCourtyardWeathering > \.5\)/);
 assert.match(s.fragmentShader,/float stairContact[\s\S]+mix\(washed,moss,courtyardMoss\*\.80\)\*\(1\.-\.28\*stairContact\)/);
 assert.equal(Object.keys(s.uniforms).length,1);
 material.dispose();
});
