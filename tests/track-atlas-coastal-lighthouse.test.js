import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Raycaster, Scene, Vector3 } from 'three';
import { makeLandmark } from '../src/world-tour-landmarks.js';
import { createWorldTourScene, roadObstacles, WORLD_THEMES } from '../src/world-tour-scene.js';
import { ROAD_LIMIT, RACE_TRACKS } from '../src/game.js';
import { trackPoint } from '../src/track-paths.ts';
import { terrainHeight, TERRAIN_VISTAS } from '../src/world-tour-terrain-profile.js';

test('Coastal lighthouse uses an attached keeper wing, wraparound balcony and real approach steps',()=>{
  const beacon=makeLandmark('lighthouse');
  beacon.updateMatrixWorld(true);
  const wing=beacon.children.find(o=>o.name==='atlas-keeper-house');
  assert.ok(wing);
  const bounds=new Box3().setFromObject(wing);
  assert.ok(bounds.min.y>0 && bounds.max.y>9);
  assert.ok(bounds.min.x<13 && bounds.max.x>34);
  const posts=beacon.children.filter(o=>o.name==='atlas-balcony');
  assert.equal(posts.length,12);
  assert.ok(posts.some(p=>p.position.x>5)&&posts.some(p=>p.position.x< -5));
  assert.ok(posts.some(p=>p.position.z>5)&&posts.some(p=>p.position.z< -5));
  const groundAt=z=>new Raycaster(new Vector3(0,6,z),new Vector3(0,-1,0)).intersectObject(beacon)[0].point.y;
  assert.ok(groundAt(13.2)>groundAt(14.2));
  assert.ok(groundAt(14.2)>groundAt(15.2));
});

test('the quality-independent coastal landmark stays beyond the race and has no extra draw pass',()=>{
  const scene=new Scene(), tour=createWorldTourScene(scene);
  try {
    const entry=WORLD_THEMES.coastal.landmarks.find(x=>x.kind==='lighthouse');
    const geometry=new Box3().setFromObject(makeLandmark('lighthouse'));
    assert.ok(entry.offset-geometry.max.z*entry.scale>ROAD_LIMIT+30);
    for(const tier of ['low','medium','high']){
      tour.update('coastal',entry.at,tier,RACE_TRACKS.coastal.sections,0,true);
      const lighthouse=tour.landmarks().find(x=>x.userData.entry===entry);
      assert.ok(lighthouse.visible);
      scene.updateMatrixWorld(true);
      const mounted=new Box3().setFromObject(lighthouse), origin=trackPoint('coastal',entry.at);
      for(let s=0;s<=RACE_TRACKS.coastal.length;s+=10){
        const p=trackPoint('coastal',s), x=p.x-origin.x, z=p.z-origin.z;
        const dx=Math.max(mounted.min.x-x,0,x-mounted.max.x), dz=Math.max(mounted.min.z-z,0,z-mounted.max.z);
        assert.ok(Math.hypot(dx,dz)>ROAD_LIMIT+15,'enlarged lighthouse remains clear of the full course at '+s);
      }
      const terrain=tour.sceneryLayer.children.flatMap(chunk=>{
        const bank=chunk.getObjectByName('coastal sculpted left terrain');
        return chunk.userData.chunkIndex!==undefined && bank ? [bank] : [];
      });
      const down=new Vector3(0,-1,0).transformDirection(lighthouse.matrixWorld);
      for(const x of [-12,43])for(const z of [-12,12]){
        const ray=new Raycaster(lighthouse.localToWorld(new Vector3(x,10,z)),down);
        const hit=ray.intersectObjects(terrain,false)[0];
        assert.ok(hit,`${tier}: lighthouse platform must be over the headland`);
        const ground=lighthouse.worldToLocal(hit.point).y;
        assert.ok(ground>=-.85 && ground<=.55,`${tier}: platform joins the bank at ${ground}`);
      }
      let count=0,triangles=0;
      lighthouse.traverse(o=>{
        if(!o.isMesh)return;
        count++;
        assert.ok(o.material.depthWrite&&!o.material.transparent);
        triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      });
      assert.equal(count,5);
      assert.ok(triangles<=1050);
    }
    assert.deepEqual(roadObstacles('coastal'),[]);
  } finally { tour.dispose(); }
});

test('the lighthouse approach has a low inland terrace with no road-edge discontinuity',()=>{
  const [vista] = TERRAIN_VISTAS.coastal;
  const near = (vista.from + vista.to) / 2;
  assert.ok(terrainHeight('coastal',near,-1,92)<13,'the outer bank stays below the keeper-wing sightline');
  assert.ok(terrainHeight('coastal',near,1,92)<0,'the opposite bank still falls toward the sea');
  for (const edge of [vista.from,vista.to]) {
    assert.ok(Math.abs(terrainHeight('coastal',edge-.01,-1,92)-terrainHeight('coastal',edge+.01,-1,92))<.02);
  }
});
