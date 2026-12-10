import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Raycaster, Scene, Vector3 } from 'three';
import { makeLandmark } from '../src/world-tour-landmarks.js';
import { createWorldTourScene, roadObstacles, WORLD_THEMES } from '../src/world-tour-scene.js';
import { trackFrame } from '../src/track-paths.ts';
import { RACE_TRACKS, ROAD_LIMIT } from '../src/game.js';

test('Taipei office has open stone arches, recessed wings and a deeper entrance at its central tower', () => {
  const source = makeLandmark('office');
  source.updateMatrixWorld(true);
  const arch = source.children.filter(m => m.name==='taipei-office-wing-arch');
  assert.equal(arch.length,8);
  assert.ok(arch.every(mesh => mesh.geometry===arch[0].geometry));
  const depth = (x,y) => new Raycaster(new Vector3(x,y,45),new Vector3(0,0,-1)).intersectObject(source)[0]?.point.z;
  for (const x of [-45,-35,-25,-15,15,25,35,45]) {
    assert.ok(depth(x,3)<6,'bay is open to the back wall');
    assert.ok(depth(x+3.3,3)>12,'slender stone pier stands at the street side');
    assert.ok(depth(x,7)>12,'the arch crown meets the upper masonry');
  }
  assert.ok(depth(0,5)<7,'the central door is deep inside the covered portico');
  assert.ok(depth(6,5)>12,'open porch retains masonry and columns at the face');
});

test('the larger office arcade keeps five opaque material draws and does not approach the drivable corridor', () => {
  const scene=new Scene(), tour=createWorldTourScene(scene);
  try {
    const entry=WORLD_THEMES.taipei.landmarks.find(l=>l.kind==='office');
    tour.update('taipei',entry.at,'high',RACE_TRACKS.taipei.sections);
    scene.updateMatrixWorld(true);
    const office=tour.landmarks().find(root=>root.userData.entry===entry);
    const frame=trackFrame('taipei',entry.at);
    const towardRoad=new Vector3(...frame.right);
    const centre=office.getWorldPosition(new Vector3()).clone();
    const bounds=new Box3().setFromObject(office);
    let draws=0, triangles=0, farthest=-Infinity;
    office.traverse(mesh=>{
      if (!mesh.isMesh) return;
      draws++;
      triangles+=(mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count)/3;
      assert.ok(mesh.material.depthWrite && !mesh.material.transparent);
      const p=mesh.geometry.getAttribute('position');
      for(let i=0;i<p.count;i++) farthest=Math.max(farthest,new Vector3().fromBufferAttribute(p,i)
        .applyMatrix4(mesh.matrixWorld).sub(centre).dot(towardRoad));
    });
    assert.ok(office.visible && !bounds.isEmpty());
    assert.equal(draws,5);
    assert.ok(triangles<=3000);
    assert.ok(entry.offset-farthest > ROAD_LIMIT+9);
    assert.equal(roadObstacles('taipei').length,41);
  } finally { tour.dispose(); }
});
