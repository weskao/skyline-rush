import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Raycaster, Vector3 } from 'three';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';

test('detailed basin talus has one opaque batch anchored in the existing sand and is absent on Low',()=>{
  const terrain=createDuneTerrain(),name='Dune basin sandstone talus';
  try {
    const frame={edgeId:'stone-ring-outlet',localS:455};
    terrain.update(0,0,'low',frame);
    assert.equal(terrain.group.getObjectByName(name),undefined);
    terrain.update(0,0,'high',{edgeId:'dune-s-bends',localS:100});
    assert.equal(terrain.group.getObjectByName(name),undefined);
    terrain.update(0,0,'high',frame);
    const talus=terrain.group.getObjectByName(name);
    assert.ok(talus?.isInstancedMesh,'the sheltered basin should render seated rocks in one batch');
    assert.ok(talus.visible&&talus.count>=38&&talus.count<=90&&!talus.material.transparent);
    assert.ok(talus.geometry.attributes.position.count<=64);
    assert.equal(talus.material.map,null);
    terrain.group.updateMatrixWorld(true);
    const grid=terrain.group.children.filter(node=>node.name==='Dune sand terrain');
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,200);
    const route=graph.edges.flatMap(edge=>{
      const length=routeLength(graph,edge.id),n=Math.ceil(length/5);
      return Array.from({length:n+1},(_,i)=>({p:sampleRoute(graph,edge.id,length*i/n).point,w:edge.width/2}));
    });
    const m=new Matrix4(),center=new Vector3(),p=new Vector3();
    for(let i=0;i<talus.count;i++){
      talus.getMatrixAt(i,m);center.setFromMatrixPosition(m);
      ray.ray.origin.set(center.x,center.y+100,center.z);
      const bank=ray.intersectObjects(grid,true)[0];
      assert.ok(bank,`missing rendered basin soil at rock ${i}`);
      const positions=talus.geometry.attributes.position;
      let lo=Infinity,hi=-Infinity;
      for(let v=0;v<positions.count;v++){
        p.fromBufferAttribute(positions,v).applyMatrix4(m);
        lo=Math.min(lo,p.y);hi=Math.max(hi,p.y);
        for(const {p:[x,,z],w} of route)
          assert.ok(Math.hypot(p.x-x,p.z-z)>w+8,`rock ${i} reached a road shoulder`);
      }
      assert.ok(lo<bank.point.y-.07&&hi>bank.point.y+.38,`rock ${i} must be partly buried in the real terrain`);
    }
    terrain.update(0,0,'low',frame);
    assert.equal(talus.visible,false);
    terrain.update(0,0,'medium',frame);
    assert.equal(terrain.group.getObjectByName(name),talus);
    assert.equal(talus.visible,true);
    terrain.update(0,0,'high',{edgeId:'finish-sprint',localS:900});
    assert.equal(talus.visible,false);
    let releases=0;
    talus.geometry.addEventListener('dispose',()=>releases++);
    terrain.dispose();
    assert.equal(releases,1);
    assert.equal(talus.parent,null);
  }finally{terrain.dispose();}
});
