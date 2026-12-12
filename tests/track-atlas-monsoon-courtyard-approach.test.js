import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial} from 'three';
import {monsoonTerrainMesh,setMonsoonDrainQuality} from '../src/courses/monsoon-terrain-mesh.ts';
import { sampleMonsoonRoute,monsoonTerrainHeight } from '../src/courses/monsoon-ruins.ts';

const palette={mud:'#595a43',jungle:'#244e36'};
test('receding courtyard steps lead toward the existing guardian and stay off the playable roads',()=>{
  const mat=new MeshStandardMaterial();
  const left=monsoonTerrainMesh(5000,5240,-1,mat,palette,true);
  const right=monsoonTerrainMesh(5000,5240,1,mat,palette,true);
  const old=monsoonTerrainMesh(5000,5240,-1,mat,palette,false);
  try{
    const g=left.geometry;
    const sections=g.userData.courtyardApproach;
    assert.deepEqual(sections?.map(x=>x.station),[5038,5098,5168]);
    assert.equal(right.geometry.userData.courtyardApproach,undefined);
    const probes=Array.from({length:211},(_,i)=>sampleMonsoonRoute('ground',4930+i*2).point);
    let high=0,buried=0;
    for(const {station,firstVertex,vertices,firstFace,faces} of sections){
      assert.ok(firstFace*3>=g.userData.drainFirstIndex&&faces>=60&&faces<200);
      const frame=sampleMonsoonRoute('ground',station);
      const p=g.attributes.position;
      for(let i=firstVertex;i<firstVertex+vertices;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const u=(x-frame.point[0])*frame.right[0]+(z-frame.point[2])*frame.right[2];
        assert.ok(u< -17.25 && probes.every(([a,,b])=>Math.hypot(a-x,b-z)>17.25));
        const grade=monsoonTerrainHeight(station,u);
        if(y>grade+2.5)high++;
        if(y<grade-.7)buried++;
      }
    }
    assert.ok(high>25&&buried>35);
    setMonsoonDrainQuality([left],false);
    assert.equal(g.drawRange.count,old.geometry.index.count);
    assert.deepEqual(g.index.array.slice(0,g.drawRange.count),old.geometry.index.array);
  }finally{
    for(const mesh of [left,right,old])mesh.geometry.dispose();
    mat.dispose();
  }
});
