import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial} from 'three';
import {monsoonTerrainMesh,setMonsoonDrainQuality} from '../src/courses/monsoon-terrain-mesh.ts';
import {sampleMonsoonRoute,monsoonTerrainHeight} from '../src/courses/monsoon-ruins.ts';

const palette={mud:'#595a43',jungle:'#244e36'};
test('entrance understory has grounded leaves outside original drains and hides in Low without another batch',()=>{
  const m=new MeshStandardMaterial();
  const detail=[-1,1].map(side=>monsoonTerrainMesh(480,720,side,m,palette,true));
  const low=[-1,1].map(side=>monsoonTerrainMesh(480,720,side,m,palette,false));
  try{
    const front=Array.from({length:181},(_,i)=>sampleMonsoonRoute('ground',420+i*2).point);
    let patches=0,faces=0;
    for(const [i,mesh] of detail.entries()){
      const g=mesh.geometry,ranges=g.userData.entryUnderstory;
      assert.ok(ranges?.length>=3,'extend leafy foreground on both banks');
      const pos=g.attributes.position, idx=g.index.array;
      patches+=ranges.length;
      for(const range of ranges){
        faces+=range.faces;
        assert.equal(range.faces,20);
        assert.equal(range.vertices,25);
        assert.ok(range.firstFace*3>=g.userData.drainFirstIndex);
        assert.ok([...idx.slice(range.firstFace*3,(range.firstFace+range.faces)*3)].every(j=>j>=range.firstVertex&&j<range.firstVertex+range.vertices));
        const f=sampleMonsoonRoute('ground',range.station);
        const root=monsoonTerrainHeight(range.station,range.lateral);
        assert.ok(pos.getY(range.firstVertex)<root,'seats under existing bank');
        for(let j=range.firstVertex;j<range.firstVertex+range.vertices;j++){
          const x=pos.getX(j),z=pos.getZ(j);
          assert.ok(front.every(([a,,b])=>Math.hypot(a-x,b-z)>17),'plants never enter the road or channel');
          assert.ok((x-f.point[0])*f.right[0]*range.lateral+(z-f.point[2])*f.right[2]*range.lateral>0);
        }
      }
      setMonsoonDrainQuality([mesh],false);
      assert.equal(g.drawRange.count,low[i].geometry.index.count);
      assert.deepEqual(g.index.array.slice(0,g.drawRange.count),low[i].geometry.index.array);
    }
    assert.equal(patches,8);
    assert.equal(faces,160);
  }finally{
    detail.concat(low).forEach(x=>x.geometry.dispose());
    m.dispose();
  }
});
