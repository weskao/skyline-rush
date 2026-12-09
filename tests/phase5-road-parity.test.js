import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RACE_TRACKS } from '../src/game.js';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { trackLocalPosition, trackFrame } from '../src/track-paths.ts';

// The renderer must use the exact physics centreline and road frame at both
// road edges — even at tunnel transitions, steep grades and finish boundaries.
test('Phase 5 World Tour ribbon and physics centreline agree for five tracks and three tiers',()=>{
  const scene=new THREE.Scene(),visual=createWorldTourScene(scene);
  const root=scene.getObjectByName('World Tour authored scenery');
  const road=root.children.find(mesh=>mesh.isMesh&&mesh.geometry?.index);
  assert.ok(road,'actual indexed road mesh exists');
  const qualities=['low','medium','high'];
  try {
    for(const id of ['tokyo','alpine','taipei','coastal','cosmic']){
      const length=RACE_TRACKS[id].length,sections=RACE_TRACKS[id].sections;
      for(const [index,distance] of [0,1100,3300,length-48].entries()){
        const quality=qualities[index%3];
        visual.update(id,distance,quality,sections,0,true);
        const origin=Math.floor(Math.max(0,distance)/12)*12;
        const start=Math.max(0,origin-160);
        const positions=road.geometry.getAttribute('position');
        const normals=road.geometry.getAttribute('normal');
        for(const row of [0,1,30,78,130,138]){
          // Past the finish the drawn road runs on along the route's continuation (rules/road-runout.md).
          const s=Math.max(0,start+row*12),past=s>length;
          const up=trackFrame(id,s,past).up;
          for(const [side,lateral] of [-12,12].entries()){
            const vertex=row*2+side;
            const expected=trackLocalPosition(id,s,lateral,0,origin,past);
            const actual=[positions.getX(vertex),positions.getY(vertex),positions.getZ(vertex)];
            const error=Math.hypot(...actual.map((n,i)=>n-expected[i]));
            assert.ok(error<.005,`${id}/${quality}/${distance}m row ${row}: road vs physics ${error}`);
            for(let axis=0;axis<3;axis++){
              const normal=[normals.getX(vertex),normals.getY(vertex),normals.getZ(vertex)][axis];
              assert.ok(Math.abs(normal-up[axis])<.0001,`${id} road normal mismatch`);
            }
          }
        }
      }
    }
  }finally{visual.dispose();}
});

test('Tokyo keeps road paint on the asphalt, clears the crossing and carries the edge lines past the finish', () => {
  const scene = new THREE.Scene(), visual = createWorldTourScene(scene);
  const root = scene.getObjectByName('World Tour authored scenery');
  const crossing = root.getObjectByName('Tokyo scramble crossing');
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  try {
    for (const quality of ['low', 'medium', 'high']) {
      for (const [distance, at, lateral, painted] of [
        [648, 666, 0, false],
        [648, 681, 0, true],
        [648, 691, 0, true],
        [648, 693, 0, false],
        [648, 704, 0, false],
        [3480, 3514, -11.55, true],
        [9960, 10050, 11.55, true],
      ]) {
        visual.update('tokyo', distance, quality, RACE_TRACKS.tokyo.sections, 0, true);
        scene.updateMatrixWorld(true);
        ray.set(new THREE.Vector3(...trackLocalPosition('tokyo', at, lateral, 1, distance, at > 10000)), down);
        const paint = root.children.filter(mesh => mesh.visible && mesh !== crossing &&
          (mesh.material === crossing.material || mesh.name === 'Tokyo lane and edge paint'));
        const surface = ray.intersectObject(visual.road, false)[0];
        assert.ok(surface, `${at}m: the painted point lands on the course mesh`);
        const hit = ray.intersectObjects(paint, false)[0];
        if (painted) {
          assert.ok(hit && Math.abs(hit.point.y - surface.point.y) < .04, `${quality} at ${at}m: paint lies flush with asphalt`);
        } else {
          assert.ok(!hit, `${quality} at ${at}m: the dash gap and crossing remain clear`);
        }
      }
    }
  } finally {
    visual.dispose();
  }
});

test('Tokyo stencil meshes stream on Low, reuse the atlas, and release departed chunks', () => {
  const tour = createWorldTourScene(new THREE.Scene()), sections = RACE_TRACKS.tokyo.sections;
  const paint = () => tour.sceneryLayer.getObjectsByProperty('name', 'Tokyo road markings')
    .filter(mesh => mesh.parent.name.startsWith('world-tour-tokyo-chunk-'));
  try {
    tour.update('tokyo', 650, 'low', sections);
    const [approach] = paint();
    assert.ok(approach, 'the crossing approach has stencils in playable Low');
    const atlas = approach.material;
    let released = false;
    approach.geometry.addEventListener('dispose', () => { released = true; });
    tour.update('tokyo', 9130, 'low', sections);
    assert.ok(released, 'evicting the crossing frees its buffer');
    assert.equal(paint()[0]?.material, atlas, 'the terminal boulevard shares the same atlas');
    tour.update('taipei', 650, 'low', RACE_TRACKS.taipei.sections);
    assert.deepEqual(paint(), []);
  } finally {
    tour.dispose();
  }
});

test('road signs track the streamed origin and disappear outside finite Tokyo', () => {
  const scene = new THREE.Scene(), tour = createWorldTourScene(scene);
  const origin = new THREE.Vector3();
  try {
    for (const distance of [650, 3060, 9145]) {
      tour.update('tokyo', distance, 'medium', RACE_TRACKS.tokyo.sections);
      const signs = scene.getObjectByName('Tokyo roadside traffic signs');
      assert.ok(signs?.visible);
      signs.getWorldPosition(origin);
      const { point } = trackFrame('tokyo', distance, true);
      assert.ok(origin.distanceTo(new THREE.Vector3(-point.x, -point.y, -point.z)) < .001);
      assert.ok(signs.children.some(mesh => mesh.visible && mesh.geometry.drawRange.count > 0));
    }
    tour.update('tokyo', 650, 'medium', [], 0, false, true);
    assert.equal(scene.getObjectByName('Tokyo roadside traffic signs').visible, false);
    tour.update('taipei', 650, 'medium', RACE_TRACKS.taipei.sections);
    assert.equal(scene.getObjectByName('Tokyo roadside traffic signs').visible, false);
  } finally {
    tour.dispose();
  }
});
