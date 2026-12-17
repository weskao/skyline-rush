import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { monsoonTerrainMesh, setMonsoonDrainQuality } from '../src/courses/monsoon-terrain-mesh.ts';
import { MONSOON_RUINS_COURSE, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
test('the wet entrance reuses the left bank for rooted, broken retaining courses clear of the racing lane',()=>{
  const mat=new MeshStandardMaterial({vertexColors:true});
  const palette={mud:'#595a43',jungle:'#244e36'};
  const build=(a,b,side,detail=true)=>monsoonTerrainMesh(a,b,side,mat,palette,detail);
  const entire=build(960,1440,-1), first=build(960,1200,-1), last=build(1200,1440,-1);
  const right=build(960,1440,1), low=build(960,1440,-1,false);
  const all=[entire,first,last,right,low];
  const ranges=mesh=>mesh.geometry.userData.entryRetainingWall??[];
  const {length,roadWidth,branches}=MONSOON_RUINS_COURSE;
  const centres=(edge,from,to,width)=>Array.from({length:Math.ceil((to-from)/8)+1},(_,i)=>({
    at:sampleMonsoonRoute(edge,Math.min(to,from+i*8)).point,clearance:width/2+2.1
  }));
  const allCorridors=[...centres('ground',0,length,roadWidth),...branches.flatMap(b=>centres(b.id,b.from,b.to,b.width))];
  try{
    assert.deepEqual(ranges(entire).map(r=>r.station),[1185,1222],'two actual left-bank stretches are present');
    assert.deepEqual(ranges(right),[]);
    assert.deepEqual(ranges(low),[]);
    const base=new Vector3(), down=new Vector3(0,-1,0);
    for(const [i,r] of ranges(entire).entries()){
      assert.ok(r.faces>=70 && r.faces<=120);
      const paired=ranges([first,last][i])[0];
      const points=(mesh,range)=>mesh.geometry.attributes.position.array.slice(3*range.firstVertex,3*(range.firstVertex+range.vertices));
      const xyz=points(entire,r);
      assert.deepEqual(xyz,points([first,last][i],paired),'station ownership across real chunk boundaries');
      const road=Array.from({length:101},(_,i)=>sampleMonsoonRoute('ground',r.station-50+i).point);
      for(let j=0;j<xyz.length;j+=3){
        const x=xyz[j], z=xyz[j+2];
        assert.ok(Math.min(...road.map(([a,,b])=>Math.hypot(a-x,b-z)))>15.6,'all wall vertices stay outside the road');
        assert.ok(allCorridors.every(({at:[a,,b],clearance})=>Math.hypot(a-x,b-z)>clearance),
          'the wall also stays outside the three alternate corridors and other mainline sections');
      }
      const f=sampleMonsoonRoute('ground',r.station);
      base.set(f.point[0]-f.right[0]*19,f.point[1]+25,f.point[2]-f.right[2]*19);
      const ray=new Raycaster(base,down,0,60);
      const ground=ray.intersectObject(low,false);
      const visible=ray.intersectObject(entire,false);
      assert.ok(ground.length>0 && visible.length>0);
      assert.ok(visible[0].point.y>ground[0].point.y+1.7,'course projects above the actual rendered slope');
    }
    const unfiltered=entire.geometry.index.count;
    setMonsoonDrainQuality([entire],true,false);
    assert.ok(ranges(entire).every(r=>r.firstFace*3>=entire.geometry.drawRange.count),'distant banks omit decorative faces');
    setMonsoonDrainQuality([entire],false);
    assert.ok(ranges(entire).every(r=>r.firstFace*3>=entire.geometry.drawRange.count),'warm Low excludes the same faces as fresh Low');
    setMonsoonDrainQuality([entire],true);
    assert.equal(entire.geometry.drawRange.count,Infinity);
    assert.ok(unfiltered > entire.geometry.userData.accentFirstIndex);
  }finally{all.forEach(m=>m.geometry.dispose());mat.dispose();}
});

test('retaining courses carry weathering only on the exposed approach-facing quads in their owning detail chunks',()=>{
  for(const [from,to,station] of [[960,1200,1185],[1200,1440,1222]]){
    const chunk=createMonsoonRuinsChunk({from,to,quality:'high'});
    const low=createMonsoonRuinsChunk({from,to,quality:'low'});
    const banks=o=>o.group.children.filter(node=>node.name==='monsoon-jungle-river-valley-terrain');
    try{
      const [left,right]=banks(chunk);
      const [range]=left.geometry.userData.entryRetainingWall;
      assert.equal(range.station,station);
      const mask=left.geometry.attributes.monsoonCourtyardWeathering?.array;
      assert.ok(mask,'visible retaining courses do not yet carry a material weathering mask');
      const expected=new Set();
      // The walls are DoubleSide with inward winding. During entry, the
      // near and upstream faces are visible from the racing lane.
      const {right:roadRight,forward}=sampleMonsoonRoute('ground',station);
      const n=left.geometry.attributes.normal;
      for(let i=range.firstVertex;i<range.firstVertex+range.vertices;i++){
        const towardLane=n.getX(i)*roadRight[0]+n.getZ(i)*roadRight[2];
        const downstream=n.getX(i)*forward[0]+n.getZ(i)*forward[2];
        if(towardLane<-.72||downstream>.72)expected.add(i);
      }
      assert.equal(expected.size,80,'near and upstream quads on lower and upper stones');
      assert.deepEqual(Array.from(mask.keys()).filter(i=>mask[i]),[...expected],
        'no terrain, ledge caps, hidden faces or other art get a wall texture');
      assert.ok(right.geometry.attributes.monsoonCourtyardWeathering?.array.every(x=>x===0));
      assert.ok(banks(low).every(o=>!o.geometry.attributes.monsoonCourtyardWeathering));
      const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
      left.material.onBeforeCompile(shader,{});
      assert.match(shader.fragmentShader,/entryWallJoint/,'chunk actually selects the shader path for the covered faces');
      assert.equal(shader.uniforms.monsoonGroundMix.value,1);
      chunk.update(1,false,'low');
      assert.equal(shader.uniforms.monsoonGroundMix.value,0,'a warm switch to Low disables the wall treatment');
    }finally{chunk.dispose();low.dispose();}
  }
});
