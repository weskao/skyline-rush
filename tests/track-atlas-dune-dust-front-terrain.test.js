import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDuneTerrain} from '../src/courses/dune-tempest-terrain.ts';
import {PLAYABLE_COURSE_GRAPH as graph} from '../src/courses/dune-tempest-runtime-adapter.ts';
import {sampleRoute,routeLength} from '../src/course-route-frame.ts';

const size=192, segments=24;
test('the dust-front approach has high layered rock only on the left, with continuous sand and safe shoulders',()=>{
  const terrain=createDuneTerrain();
  try{
    terrain.group.updateMatrixWorld(true);
    const byTile=new Map(terrain.group.children.map(mesh=>[`${Math.floor(mesh.position.x/size)},${Math.floor(mesh.position.z/size)}`,mesh]));
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    const hit=(f,lateral)=>{
      const p=new THREE.Vector3(...f.point).addScaledVector(new THREE.Vector3(...f.right),lateral);
      ray.ray.origin.copy(p);ray.ray.origin.y+=230;
      const mesh=byTile.get(`${Math.floor(p.x/size)},${Math.floor(p.z/size)}`);
      const row=ray.intersectObject(mesh)[0];
      return {height:row.point.y-p.y,green:mesh.geometry.attributes.color.getY(row.face.a),mesh};
    };
    let high=0,gaps=0,colored=0;
    for(const id of graph.groundRoute.slice(0,3)){
      const width=graph.edges.find(x=>x.id===id).width/2;
      for(let s=380;s<routeLength(graph,id)-80;s+=42){
        const f=sampleRoute(graph,id,s);
        for(const side of [-1,1]){
          const curb=hit(f,side*(width+5));
          assert.ok(curb.height<-.20);
          assert.equal(curb.green,1);
        }
        const a=hit(f,-(width+76)),b=hit(f,width+76);
        if(a.height>b.height+21)high++;
        if(a.height<b.height+12)gaps++;
        if(a.green<.70&&b.green===1)colored++;
      }
    }
    assert.ok(high>=8&&gaps>=4&&colored>=8,`need left cliff teeth and interleaved wind gaps: ${high}/${gaps}/${colored}`);
    assert.equal(new Set(terrain.group.children.map(mesh=>mesh.material)).size,1);
    let joins=0;
    for(const [key,a] of byTile){
      if(!a.userData.dustFrontCut)continue;
      const [x,z]=key.split(',').map(Number);
      const b=byTile.get(`${x+1},${z}`);
      if(!b)continue;
      const first=a.geometry.attributes,second=b.geometry.attributes;
      for(let row=0;row<=segments;row++){
        const left=row*(segments+1)+segments,right=row*(segments+1);
        assert.equal(first.position.getY(left),second.position.getY(right));
        assert.equal(first.color.getY(left),second.color.getY(right));
      }
      joins++;
    }
    assert.ok(joins>=3,'check real streamed seams through the cut');
  }finally{terrain.dispose();}
});
