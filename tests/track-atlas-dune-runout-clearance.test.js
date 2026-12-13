import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

test('the sand stays below the drawn Dune runway after the finish, not above the car and camera',()=>{
  const land=createDuneTerrain(), last=graph.groundRoute.at(-1), end=sampleRoute(graph,last,routeLength(graph,last));
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,800);
  try{
    land.group.updateMatrixWorld(true);
    const tiles=land.group.children.map(m=>({m,b:new Box3().setFromObject(m)}));
    assert.equal(tiles.length,205,'reuse all existing terrain tiles');
    const probe=(ahead,lane)=>{
      const p=end.point.map((x,i)=>x+end.forward[i]*ahead+end.right[i]*lane);
      ray.ray.origin.set(p[0],400,p[2]);
      const tile=tiles.filter(({b})=>b.min.x<=p[0]&&b.max.x>=p[0]&&b.min.z<=p[2]&&b.max.z>=p[2]).map(x=>x.m);
      return ray.intersectObjects(tile,false)[0]?.point.y-p[1];
    };
    for(const ahead of [20,35,55,80,105,140,165,180,210]) for(const lane of [-34,-30,-22,0,22,30,34]){
      const clearance=probe(ahead,lane);
      assert.ok(Number.isFinite(clearance) && clearance<=-.39,`runway +${ahead} m at lane ${lane}: sand is ${clearance} m relative to deck`);
    }
    assert.ok(probe(80,-83)>0,'the surrounding dune is not flattened across the whole view');
  }finally{land.dispose();}
});
