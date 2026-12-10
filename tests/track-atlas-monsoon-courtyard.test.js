import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTempleClearing } from '../src/courses/monsoon-temple-clearing.ts';
import { Matrix4, Vector3 } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

test('the Monsoon guardian approach opens a low courtyard only on the temple side',()=>{
  assert.equal(monsoonTempleClearing(5220,-105),1);
  assert.equal(monsoonTempleClearing(5220,105),0);
  assert.equal(monsoonTempleClearing(5220,-10),0);
  assert.equal(monsoonTempleClearing(5800,-105),0);
  assert.ok(monsoonTempleClearing(5050,-105)>0 && monsoonTempleClearing(5050,-105)<1);
  const court=createMonsoonRuinsChunk({from:5170,to:5410,quality:'medium'});
  const forest=createMonsoonRuinsChunk({from:4200,to:4440,quality:'medium'});
  try {
    const a=court.group.getObjectByName('monsoon-mixed-rainforest-canopy');
    const b=forest.group.getObjectByName('monsoon-mixed-rainforest-canopy');
    assert.equal(a.count,b.count,'keep the exact existing draw and instance budgets');
    const matrix=new Matrix4(),height=new Vector3();
    let lowTrees=0;
    for(let i=0;i<a.count;i++){
      a.getMatrixAt(i,matrix);height.setFromMatrixScale(matrix);
      if(height.y<5)lowTrees++;
      b.getMatrixAt(i,matrix);height.setFromMatrixScale(matrix);
      assert.ok(height.y>=12);
    }
    assert.ok(lowTrees>4);
  } finally {court.dispose();forest.dispose();}
});

test('broken courtyard ashlar stays on the temple bank and seats into the original slope',()=>{
  const holders=[createMonsoonRuinsChunk({from:5040,to:5280,quality:'high'}),
    createMonsoonRuinsChunk({from:5280,to:5520,quality:'low'}),
    createMonsoonRuinsChunk({from:5520,to:5760,quality:'high'})];
  try {
    const banks=holder=>holder.group.children.filter(part=>part.name==='monsoon-jungle-river-valley-terrain');
    const parts=holders.flatMap((holder,index)=>{
      const [left,right]=banks(holder);
      assert.equal(right.geometry.userData.courtyardAshlar,undefined);
      const ranges=left.geometry.userData.courtyardAshlar ?? [];
      if(index<2)assert.ok(ranges.length>0,'both actual streaming chunks carry temple-bank masonry');
      for(const {station,firstVertex,vertices,firstFace,faces} of ranges){
        const p=left.geometry.attributes.position, ids=left.geometry.index.array;
        const route=sampleMonsoonRoute('ground',station);
        let buried=Infinity, exposed=-Infinity;
        for(let i=firstVertex;i<firstVertex+vertices;i++){
          const x=p.getX(i)-route.point[0], z=p.getZ(i)-route.point[2];
          const lateral=x*route.right[0]+z*route.right[2];
          const s=station+x*route.forward[0]+z*route.forward[2];
          assert.ok(lateral<-15.1,'outside the 13.5 m road edge with clearance');
          const height=p.getY(i)-monsoonTerrainHeight(s,lateral);
          buried=Math.min(buried,height);
          exposed=Math.max(exposed,height);
        }
        assert.ok(buried<-.4 && exposed>1.5 && exposed<5.5);
        assert.ok([...ids.slice(firstFace*3,(firstFace+faces)*3)].every(i=>i>=firstVertex && i<firstVertex+vertices));
      }
      return ranges;
    });
    assert.deepEqual(parts.map(group=>group.station),[5184,5229,5288,5326]);
    assert.ok(parts.reduce((total,group)=>total+group.faces,0)<=720,'bounded triangle budget for the existing draws');
  } finally { holders.forEach(holder=>holder.dispose()); }
});
