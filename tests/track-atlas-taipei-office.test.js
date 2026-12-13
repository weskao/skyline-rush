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

test('the office flag is secured above the tower and uses the existing three colour batches', () => {
  const office=makeLandmark('office');
  office.updateMatrixWorld(true);
  const pole=office.getObjectByName('taipei-office-flagpole');
  const field=office.getObjectByName('taipei-office-flag-field');
  const canton=office.getObjectByName('taipei-office-flag-canton');
  const sun=office.getObjectByName('taipei-office-flag-sun');
  assert.ok(pole&&field&&canton&&sun,'the rooftop silhouette has a pole, cloth, canton and white sun');
  const [poleBounds,clothBounds,cantonBounds,sunBounds]=[pole,field,canton,sun].map(mesh=>new Box3().setFromObject(mesh));
  assert.ok(poleBounds.min.y<68.51&&poleBounds.max.y>=clothBounds.max.y);
  assert.ok(clothBounds.min.y>70&&clothBounds.max.x-poleBounds.max.x<7);
  assert.ok(Math.abs(clothBounds.min.x-poleBounds.max.x)<.08,'the cloth starts at the mast');
  assert.ok(cantonBounds.max.x<=clothBounds.getCenter(new Vector3()).x+.01&&cantonBounds.min.y>clothBounds.getCenter(new Vector3()).y-.2);
  assert.ok(cantonBounds.min.x<sunBounds.min.x&&cantonBounds.max.x>sunBounds.max.x&&
    cantonBounds.min.y<sunBounds.min.y&&cantonBounds.max.y>sunBounds.max.y);
  const correctBatch=(mesh,name)=>assert.ok(office.children.some(child=>!child.name.startsWith('taipei-office-flag')
    && child.material===mesh.material),name);
  correctBatch(field,'reuse existing red brick material');
  correctBatch(canton,'reuse existing navy material');
  correctBatch(sun,'reuse existing limestone material');
});

test('the tower flag advances only during normal medium/high motion and does not move a landmark batch', () => {
  const scene=new Scene(), tour=createWorldTourScene(scene), sections=RACE_TRACKS.taipei.sections;
  try {
    tour.update('taipei',1320,'high',sections,1.2);
    const office=tour.landmarks().find(hero=>hero.userData.entry.kind==='office');
    const phase=office.userData.officeFlagTime, transforms=office.children.map(mesh=>mesh.matrix.toArray());
    assert.equal(phase.value,1.2);
    tour.update('taipei',1320,'medium',sections,5.5);
    assert.equal(phase.value,5.5);
    tour.update('taipei',1320,'medium',sections,13,true);
    assert.equal(phase.value,0,'reduced motion returns to the exact editable still pose');
    tour.update('taipei',1320,'low',sections,15);
    assert.equal(phase.value,0,'Low does not animate the cloth');
    assert.deepEqual(office.children.map(mesh=>mesh.matrix.toArray()),transforms);
  } finally {tour.dispose();}
});
