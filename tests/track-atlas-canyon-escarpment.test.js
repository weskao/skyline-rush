import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { updateClassicCliffs } from '../src/classic-cliffs.ts';
import { canyonCliffAt, createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('finite Canyon replaces the old cone layer without touching endless or Aurora', () => {
  const scene = new THREE.Scene();
  const legacy = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshBasicMaterial(), 40);
  const aurora = createAuroraEscarpment(scene);
  const route = classicRoadRoute('canyon');
  let active = false;
  const canyon = { update: () => { active = true; }, hide: () => { active = false; } };
  const update = (id, finite, r = route) => updateClassicCliffs(legacy, aurora, id, r, 90, 'low', finite,
    () => [0, 0, 0], (_, x) => x, canyon);
  try {
    update('canyon', true);
    assert.equal(legacy.visible, false, 'old cones should not be drawn behind the authored Canyon escarpment');
    assert.equal(active, true);
    update('canyon', false);
    assert.equal(legacy.visible, true);
    assert.equal(active, false);
    update('aurora', true, classicRoadRoute('aurora'));
    assert.equal(active, false);
    assert.equal(legacy.visible, false);
    assert.ok(scene.children.some(x => x.name === 'Aurora snow-layered escarpment' && x.visible));
  } finally { aurora.dispose(); legacy.dispose(); legacy.geometry.dispose(); legacy.material.dispose(); }
});

test('layered sandstone stays in one cached batch outside the flight path and the last vista', () => {
  const scene = new THREE.Scene(), route = classicRoadRoute('canyon');
  const cliffs = createCanyonEscarpment(scene);
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  let draws = 0;
  try {
    cliffs.update(route, 3670, 'high');
    const mesh = scene.children[0];
    assert.equal(scene.children.length, 1);
    assert.ok(mesh.isInstancedMesh && mesh.material.vertexColors && !mesh.material.transparent);
    assert.ok(mesh.geometry.index.count / 3 <= 80);
    assert.equal(mesh.count, 40);
    const version = mesh.instanceMatrix.version;
    const origin = mesh.position.clone();
    cliffs.update(route, 3671, 'high');
    assert.equal(mesh.instanceMatrix.version, version, 'no upload within a bay');
    assert.notDeepEqual(mesh.position.toArray(), origin.toArray(), 'keep the camera origin continuous');
    const positions = mesh.geometry.getAttribute('position');
    const ray = new THREE.Raycaster();
    let measuredHairpinVertices = 0;
    for (const distance of [75, 3672, 3810, 5200, 5900, 7850, 9980, 10100]) {
      cliffs.update(route, distance, 'medium');
      assert.equal(mesh.count, 30);
      const first = Math.max(0, Math.floor(distance / 75) - 2);
      for (let i=0;i<mesh.count;i++) {
        const side = i%2 ? 1 : -1;
        const rock = canyonCliffAt(first+Math.floor(i/2), side);
        const isCloserHairpin = side === 1 && rock.metres > 5025 && rock.metres < 6525;
        mesh.getMatrixAt(i, matrix);
        if (rock.metres >= 7550 && rock.lane > 0) assert.ok(rock.height < 24);
        const [ox,oz] = route.point(rock.metres);
        const [ix,iz] = route.point(rock.metres, Math.sign(rock.lane));
        for (let v=0;v<positions.count;v++) {
          point.fromBufferAttribute(positions,v).applyMatrix4(matrix);
          const away = (point.x-ox)*(ix-ox)+(point.z-oz)*(iz-oz);
          if (isCloserHairpin) {
            // The published right bank deliberately closes the visual gap.
            // Check its actual nearest road offset, not the legacy distant shelf.
            assert.ok(route.offset(point.x, point.z, 128) >= 13, 'inner cut stays beyond the road edge');
            measuredHairpinVertices++;
          } else {
            assert.ok(away > (rock.metres>=3450&&rock.metres<=4100 ? 55 : 28), 'mesh stays behind the rock shelf');
          }
        }
      }
      if (distance === 5200 || distance === 5900) {
        mesh.updateMatrixWorld(true);
        const [x,z] = route.point(distance), y = route.elevation(distance);
        const [from, to] = distance === 5200 ? [5025, 5700] : [5700, 6525];
        for (let s = from; s <= to; s += 5) {
          const [ax,az] = route.point(s,-10.2), [bx,bz] = route.point(s,10.2);
          for (const height of [0,1,3,6,8]) {
            const h = route.elevation(s)-y+height;
            const start = new THREE.Vector3(ax-x,h,az-z), finish = new THREE.Vector3(bx-x,h,bz-z);
            const delta = finish.sub(start);
            ray.set(start, delta.clone().normalize());
            ray.far = delta.length();
            assert.equal(ray.intersectObject(mesh).length, 0, `inner cut enters road at ${s} m, height ${height}`);
          }
        }
      }
      draws += scene.children.filter(x => x.visible).length;
    }
    assert.equal(draws, 8);
    assert.ok(measuredHairpinVertices > 0, 'exercise the authored inner wall');
    cliffs.hide();
    assert.equal(mesh.visible, false);
  } finally { cliffs.dispose(); }
  assert.equal(scene.children.length, 0);
});

test('Canyon sandstone has stable quality-controlled strata without a second draw',()=>{
  const scene=new THREE.Scene(),route=classicRoadRoute('canyon'),cliffs=createCanyonEscarpment(scene);
  try{
    cliffs.update(route,980,'high');
    const mesh=scene.children[0],geometry=mesh.geometry,material=mesh.material;
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    material.onBeforeCompile(shader,undefined);
    const strength=shader.uniforms.atlasSandstoneDetail;
    assert.equal(strength?.value,1);
    assert.match(shader.vertexShader,/instanceMatrix\s*\*\s*vec4/);
    assert.match(shader.fragmentShader,/fwidth/);
    const cache=material.customProgramCacheKey();
    cliffs.update(route,995,'low');
    assert.equal(strength.value,0);
    cliffs.update(route,1012,'medium');
    assert.equal(strength.value,.65);
    assert.equal(material.customProgramCacheKey(),cache);
    assert.strictEqual(mesh.geometry,geometry);
    assert.equal(scene.children.length,1);
  }finally{cliffs.dispose();}
});

test('near Canyon rock layers share one strength and leave rails and other styles unchanged',()=>{
  const scene=new THREE.Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
  const probe=material=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    material.onBeforeCompile(shader,undefined);
    return shader.uniforms.atlasSandstoneDetail;
  };
  try{
    scenery.update('canyon',route,980,'high');
    const [body,trim,accent,rail]=scenery.groups.canyon.children;
    const strength=probe(body.material);
    assert.equal(strength.value,1);
    assert.strictEqual(probe(trim.material),strength);
    assert.strictEqual(probe(accent.material),strength);
    assert.equal(probe(rail.material),undefined);
    assert.equal(probe(scenery.groups.aurora.children[0].material),undefined);
    assert.equal(probe(scenery.groups.neon.children[0].material),undefined);
    scenery.update('canyon',route,980,'low');
    assert.equal(strength.value,0);
  }finally{scenery.dispose();}
});

test('the right bank frames the existing Canyon bend after the shortcut without reuploading steady batches',()=>{
 const bay=81, stock=canyonCliffAt(bay,1,false), detailed=canyonCliffAt(bay,1,true);
 assert.ok(detailed.lane<stock.lane-5,'the high detail cliff should frame the inside bend');
 assert.ok(detailed.height>stock.height+7);
 assert.ok(detailed.lane>=54,'the closer cliff base stays outboard');
 for(const b of [76,85,100])assert.deepEqual(canyonCliffAt(b,1,true),canyonCliffAt(b,1,false));
 assert.deepEqual(canyonCliffAt(bay,-1,true),canyonCliffAt(bay,-1,false));
 const scene=new THREE.Scene(),route=classicRoadRoute('canyon'),cliff=createCanyonEscarpment(scene);
 try{
   cliff.update(route,6040,'low','low');
   const mesh=scene.children[0],g=mesh.geometry,initial=mesh.instanceMatrix.version;
   const low=Array.from(mesh.instanceMatrix.array);
   cliff.update(route,6040,'low','medium');
   assert.ok(mesh.instanceMatrix.version>initial);
   assert.notDeepEqual(Array.from(mesh.instanceMatrix.array),low);
   const changed=mesh.instanceMatrix.version;
   cliff.update(route,6041,'low','medium');
   assert.equal(mesh.instanceMatrix.version,changed);
   assert.equal(mesh.geometry,g);
   assert.equal(scene.children.length,1);
 }finally{cliff.dispose();}
});
