import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';
import {terrainHeight} from '../src/world-tour-terrain-profile.js';

test('coastal dune scrub is grounded, shares the bank draw and keeps Low and Endless untouched',()=>{
  const kit=createSceneryKit(),chunk=66;
  const setup=(c,low,finite)=>kit.terrain('coastal',c,low,true,null,true,finite);
  const models=[setup(chunk,false,true),setup(chunk,false,false),setup(chunk,true,true),setup(chunk,true,false),setup(22,false,true),setup(chunk+1,false,true),setup(chunk-1,false,false),setup(chunk+1,false,false)];
  try{
    const [bank,baseline,low,lowBaseline,other,next,prevBank,nextBank]=models.map(g=>g.children[0]);
    const geometry=bank.geometry,position=geometry.attributes.position;
    assert.equal(models[0].children.length,1);
    assert.equal(bank.material.transparent,false);
    assert.equal(bank.material.map,null);
    const baseCount=baseline.geometry.attributes.position.count;
    const groundDetails=geometry.userData.coastalBayBluff?.first??position.count;
    const groundFaces=geometry.userData.coastalBayBluff?.startIndex??geometry.index.count;
    assert.ok(position.count>baseCount);
    assert.deepEqual(position.array.slice(0,baseCount*3),baseline.geometry.attributes.position.array);
    assert.deepEqual(geometry.index.array.slice(0,baseline.geometry.index.count),baseline.geometry.index.array);
    assert.deepEqual(low.geometry.attributes.position.array,lowBaseline.geometry.attributes.position.array);
    assert.equal(other.geometry.userData.coastalScrubStations,undefined);
    assert.equal(geometry.attributes.coastalPathSite.count,position.count);
    for(let i=baseCount;i<groundDetails;i++){
      assert.ok(geometry.attributes.coastalPathSite.getX(i)<=0,'land dressing must not receive sand-path color');
      assert.equal(geometry.attributes.coastalPathSite.getY(i),0);
    }
    const stations=geometry.userData.coastalScrubStations;
    assert.ok(stations.length>=2 && stations.length<=4);
    assert.ok(stations.every(s=>s>=chunk*120 && s<(chunk+1)*120));
    assert.ok(stations.every(s=>!next.geometry.userData.coastalScrubStations.includes(s)));
    assert.ok((groundFaces-baseline.geometry.index.count)/3<=180);
    const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,4);
    let rooted=0, exposed=0;
    for(let i=baseCount;i<groundDetails;i++){
      const p=new Vector3().fromBufferAttribute(position,i);
      const f=stations.map(s=>({s,f:trackFrame('coastal',s,true)})).sort((a,b)=>
        Math.hypot(p.x-a.f.point.x,p.z-a.f.point.z)-Math.hypot(p.x-b.f.point.x,p.z-b.f.point.z))[0];
      ray.ray.origin.copy(p);
      ray.ray.origin.y+=2;
      const hit=ray.intersectObjects([prevBank,baseline,nextBank],false)[0];
      assert.ok(hit,'dune blade has a corresponding terrain surface beneath it');
      if((i-baseCount)%3!==2 && hit.point.y>=p.y-.05)rooted++;
      if((i-baseCount)%3===2 && hit.point.y<p.y-.05)exposed++;
      const rel=p.sub(new Vector3(f.f.point.x,f.f.point.y,f.f.point.z));
      const setback=-rel.dot(new Vector3(...f.f.right));
      const height=rel.dot(new Vector3(...f.f.up));
      assert.ok(setback>19 && setback<56);
      assert.ok(Math.abs(height-terrainHeight('coastal',f.s,-1,setback))<1.1);
    }
    // The coastline is tessellated, so test the physical triangles, not just the sampled height.
    assert.ok(rooted >= (groundDetails-baseCount)*.64);
    assert.ok(exposed >= (groundDetails-baseCount)*.29);
  }finally{
    for(const g of models)for(const mesh of g.children)mesh.geometry.dispose();
    kit.dispose();
  }
});
