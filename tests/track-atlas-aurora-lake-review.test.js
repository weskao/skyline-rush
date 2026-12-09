import assert from 'node:assert/strict';
import test from 'node:test';
import { makeAuroraIce } from '../src/aurora-lakeshore-ice.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { auroraLakeShoreX, createAuroraLakeReview } from '../assets-src/track-atlas-aurora/lake-review-mesh.mjs';

test('the editable Aurora lake samples the exact runtime shore and keeps ice and fractures beyond the road',()=>{
  const edge=makeAuroraIce().auroraIceEdge.value, road=classicRoadRoute('aurora');
  const [plate,apron,cracks]=createAuroraLakeReview();
  assert.ok(plate&&apron&&cracks,'authoring scene needs distinct editable plate, apron and pressure cracks');
  assert.deepEqual(edge.map(p=>auroraLakeShoreX(p.y)),edge.map(p=>p.x));
  const zMax=edge[0].y,zMin=edge.at(-1).y;
  for(const mesh of [plate,apron,cracks]){
    assert.equal(mesh.xyz.length,mesh.color.length);
    assert.ok(mesh.faces.length%3===0&&mesh.faces.length>90);
    assert.ok(mesh.faces.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.xyz.length/3));
    for(let i=0;i<mesh.xyz.length;i+=3){
      const [x,y,z]=mesh.xyz.slice(i,i+3);
      assert.ok(zMin<=z&&z<=zMax&&x>auroraLakeShoreX(z)+1&&y>=-6&&y<-5.5);
    }
  }
  for(let s=30;s<1950;s+=14){
    const [x,z]=road.point(s,11);
    assert.ok(auroraLakeShoreX(z)-x>=1.5);
  }
  const headings=[], lengths=new Set();
  for(let start=0;start<cracks.xyz.length;start+=18*3){
    const [a,b]=[start,start+10*3];
    const dx=cracks.xyz[b]-cracks.xyz[a], dz=cracks.xyz[b+2]-cracks.xyz[a+2];
    headings.push(dz);
    lengths.add(Math.round(Math.hypot(dx,dz)/8));
  }
  assert.ok(headings.some(z=>z>15)&&headings.some(z=>z<-15)&&lengths.size>=9,
    'pressure faults should vary in length and direction, not repeat a parallel stamp');
  const extent=(i)=>(plate.xyz[i]-auroraLakeShoreX(plate.xyz[i+2]));
  const row=plate.stride*3;
  assert.ok(extent(row-3)<extent(row*Math.floor(plate.xyz.length/row/2)-3)/2,'first cap tapers into the shore');
  assert.ok(extent(plate.xyz.length-3)<extent(row*Math.floor(plate.xyz.length/row/2)-3)/2,'last cap tapers into the shore');
});
