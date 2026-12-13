import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('Monsoon sanctuary relief is a bounded recess in the existing opaque pillars',()=>{
  const chunk=createMonsoonRuinsChunk({from:5250,to:5430});
  try{
    const root=chunk.group.getObjectByName('monsoon-colossal-guardian-temple');
    const columns=root.children.filter(m=>m.name==='carved temple pillar');
    assert.equal(columns.length,4);
    for(const mesh of columns) {
      const g=mesh.geometry, p=g.getAttribute('position'), n=g.getAttribute('normal'), colors=g.getAttribute('color');
      assert.ok(mesh.material.vertexColors&&!mesh.material.transparent);
      assert.equal(colors.count,p.count);
      assert.ok(g.index.count/3<650);
      g.computeBoundingBox();
      assert.deepEqual(g.boundingBox.min.toArray(),[-2.5,-11,-3]);
      assert.deepEqual(g.boundingBox.max.toArray(),[2.5,11,3]);
      for(const facing of [-1,1]){
        let recessed=0;
        for(let i=0;i<p.count;i++) if(n.getZ(i)*facing>.6&&p.getZ(i)*facing<2.90)recessed++;
        assert.ok(recessed>=8,'missing inset silhouette on the exposed face');
      }
    }
  }finally{chunk.dispose();}
});

test('eroded sanctuary stairs reuse their original six bounded opaque meshes',()=>{
  const chunk=createMonsoonRuinsChunk({from:5250,to:5430});
  try {
    const root=chunk.group.getObjectByName('monsoon-colossal-guardian-temple');
    const tiers=root.children.filter(mesh=>mesh.name==='moss-covered stepped sanctuary');
    assert.equal(tiers.length,6);
    for(const mesh of tiers){
      const g=mesh.geometry, p=g.getAttribute('position');
      assert.ok(!mesh.material.transparent && g.index.count/3<=108);
      g.computeBoundingBox();
      assert.equal(g.boundingBox.max.y,1.75);
      assert.equal(g.boundingBox.min.y,-1.75);
      assert.ok(Array.from({length:p.count},(_,i)=>p.getY(i)).some(y=>y>.85&&y<1.65));
    }
  }finally{chunk.dispose();}
});
