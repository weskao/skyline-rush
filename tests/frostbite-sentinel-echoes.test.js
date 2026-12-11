import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Scene} from 'three';
import {FROSTBITE_CANYON_GRAPH as graph} from '../src/courses/frostbite-canyon.ts';
import {routeLength,sampleRoute} from '../src/course-route-frame.ts';
import {createCorridorHeight,createFrostbiteRaceScene} from '../src/frostbite-race-scene.ts';

test('right-side Frostbite sentinels root outside the road and reuse the original single batch',()=>{
  const world=createFrostbiteRaceScene(new Scene());
  try{
    const sentinels=world.group.getObjectByName('crystal-sentinels');
    const mesh=sentinels.children[0],g=mesh.geometry;
    assert.equal(sentinels.children.length,1);
    world.update(1065,'low');
    const lowCount=Math.min(g.index.count,g.drawRange.count);
    const lowSphere=g.boundingSphere.clone();
    assert.equal(lowCount,594);
    world.update(1065,'high');
    assert.equal(g.index.count,1089,'five sculpted satellites share the six existing sentinel crystals');
    assert.equal(Math.min(g.index.count,g.drawRange.count),1089);
    assert.equal(sentinels.children[0],mesh);
    const nearest=graph.edges.flatMap(edge=>{
      const len=routeLength(graph,edge.id);
      return Array.from({length:Math.ceil(len/8)+1},(_,k)=>sampleRoute(graph,edge.id,Math.min(len,k*8)).point);
    });
    const p=g.attributes.position,ground=createCorridorHeight();
    for(let i=120;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(nearest.every(([rx,,rz])=>(x-rx)**2+(z-rz)**2>36**2),'keep the added facets outside all route corridors');
      if((i-120)%20<5)assert.ok(Math.abs(ground(x,z)-y-1.35)<.001,'every new basal vertex is buried in the existing terrain');
      else assert.ok(y>ground(x,z),'the silhouette above the snow is visible');
    }
    const old=new BufferGeometry();
    old.setAttribute('position',new Float32BufferAttribute(p.array.slice(0,360),3));
    old.computeBoundingSphere();
    assert.ok(lowSphere.equals(old.boundingSphere),'Low retains the old culling bound');
    old.dispose();
    world.update(1065,'medium');
    assert.equal(Math.min(g.index.count,g.drawRange.count),1089);
    world.update(1065,'low');
    assert.equal(g.drawRange.count,594);
    assert.ok(g.boundingSphere.equals(lowSphere));
  }finally{world.dispose();}
});
