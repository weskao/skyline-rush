import assert from 'node:assert/strict';
import test from 'node:test';
import { createVolcanicCrownChunk, VOLCANIC_CHUNK_METERS } from '../src/courses/volcanic-crown-scene.ts';
import { sampleVolcanicRoute, VOLCANIC_CROWN_EDGES, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';

const terrain=(chunk,side)=>chunk.group.getObjectByName(side+'-terrain');
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);

test('descent sections carry rooted, opaque and non-repetitive crater walls inside the existing left shoulder batch',()=>{
  for(const [edge,index] of [['ground-8',4],['ground-9',3]]){
    const chunk=createVolcanicCrownChunk(edge,index);
    try {
      const wall=terrain(chunk,'left'),g=wall.geometry,p=g.getAttribute('position');
      assert.ok(g.userData.descentWallSections?.length>=8,'a visible, connected crest replaces the empty skyline');
      assert.equal(wall.material.transparent,false);
      assert.equal(g.groups.length,0);
      const {descentWallStart:start,descentWallEnd:end,descentWallSections:sections}=g.userData;
      const width=(end-start)/sections.length;
      const heights=[];
      for(const [i,s] of sections.entries()){
        const f=sampleVolcanicRoute(edge,s);
        const get=(j)=>[p.getX(j),p.getY(j),p.getZ(j)].map((x,k)=>x-f.point[k]);
        const toe=get(start+i*width),lip=get(start+i*width+3),last=get(start+(i+1)*width-1);
        assert.ok(-dot(toe,f.right)>17+22 && -dot(last,f.right)<17+49);
        const shoulder=-1-(-dot(toe,f.right)-17-2)*18/48;
        assert.ok(dot(toe,f.up)<shoulder-.8,'the toe overlaps, not floats over, the original shoulder');
        heights.push(dot(lip,f.up));
      }
      assert.ok(Math.max(...heights)>15);
      assert.ok(Math.max(...heights)-Math.min(...heights)>8);
      assert.equal(terrain(chunk,'right').geometry.userData.descentWallStart,undefined);
      assert.equal(chunk.group.children.filter(x=>x.name==='left-terrain').length,1);
    } finally {chunk.dispose();}
  }
});

test('crater wall triangles stay outside all ground and flight corridors and share identical chunk edges',()=>{
  const routes=VOLCANIC_CROWN_EDGES.map(e=>{
    const length=volcanicEdgeLength(e.id);
    return { width:e.width, samples:Array.from({length:Math.ceil(length/4)+1},
      (_v,i)=>sampleVolcanicRoute(e.id,Math.min(length,i*4)).point) };
  });
  for(const edge of ['ground-8','ground-9']){
    let last;
    for(let i=0;i*VOLCANIC_CHUNK_METERS<volcanicEdgeLength(edge);i++){
      const chunk=createVolcanicCrownChunk(edge,i,'low');
      try{
        const g=terrain(chunk,'left').geometry,{descentWallStart:start,descentWallEnd:end,descentWallSections:sections}=g.userData;
        if(!sections) continue;
        const p=g.attributes.position;
        const width=(end-start)/sections.length;
        if(last) assert.deepEqual(p.array.slice(start*3,(start+width)*3),last);
        last=p.array.slice((end-width)*3,end*3);
        for(let face=0;face<g.index.count;face+=3){
          const corners=[0,1,2].map(j=>g.index.getX(face+j));
          if(!corners.every(k=>k>=start&&k<end))continue;
          // All triangles fit in a small horizontal bounding box; test that whole
          // box against each route, with 2 m margin for the spacing of samples.
          const xs=corners.map(j=>p.getX(j)),zs=corners.map(j=>p.getZ(j));
          const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
          for(const {width,samples} of routes) for(const [x,,z] of samples) {
            const dx=Math.max(0,x0-x,x-x1),dz=Math.max(0,z0-z,z-z1),limit=width/2+17;
            assert.ok(dx*dx+dz*dz>limit*limit,'no wall triangle may enter a playable corridor');
          }
        }
      }finally{chunk.dispose();}
    }
  }
});
