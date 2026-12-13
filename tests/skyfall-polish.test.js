import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKYFALL_GRAPH, SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';
import { routeSampleDistances, sampleRoute, sampleVisualRoute } from '../src/course-route-frame.ts';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { skyfallVisualFrame, skyfallVisualSurface, skyfallSharedPad, skyfallDeckHeightAt } from '../src/courses/skyfall-visual-surface.ts';
import { SKYFALL_ARCHIPELAGO_RACE } from '../src/courses/skyfall-archipelago-race.ts';
import { createCourseRuntime, placeCourseCar } from '../src/course-race.ts';
import { graphRenderTravel, graphOrigin, graphCarVisual } from '../src/course-render-pose.ts';
import { skyfallWheelContactLift } from '../src/courses/skyfall-wheel-contact.ts';
import { orientCarOnRoad } from '../src/vehicle-pose.ts';

test('Skyfall rendered road frame stays continuous across every arc-length knot', () => {
  for (const edge of SKYFALL_GRAPH.edges) {
    const knots = routeSampleDistances(SKYFALL_GRAPH, edge.id);
    for (const s of knots.slice(1, -1)) {
      const a = sampleVisualRoute(SKYFALL_GRAPH, edge.id, s - .0001);
      const b = sampleVisualRoute(SKYFALL_GRAPH, edge.id, s + .0001);
      for (const axis of ['forward', 'right', 'up']) {
        assert.ok(Math.hypot(...a[axis].map((x, i) => x - b[axis][i])) < .001,
          edge.id + ' ' + s + ' ' + axis);
      }
      const p = sampleSkyfallRoad(edge.id, s);
      assert.deepEqual([p.point.x, p.point.y, p.point.z], sampleRoute(SKYFALL_GRAPH, edge.id, s).point);
    }
  }
});

test('Skyfall streams opaque lane edges and deck sides on every supported approach', () => {
  const env = createSkyfallWorld(new THREE.Scene(), 'low');
  try {
    for (const edge of SKYFALL_COURSE.edges) {
      env.setFocus([{edgeId: edge.id, localS: 90}]);
      for (const name of ['drive boundary', 'outer edge', 'deck fascia']) {
        const mesh = env.group.getObjectByName('Skyfall ' + edge.id + ' ' + name);
        // Shared pads use the ground deck's guidance.
        if (edge.mode === 'air' && !mesh) continue;
        assert.ok(mesh?.isMesh, edge.id + ' ' + name);
        assert.equal(mesh.material.transparent, false);
        assert.equal(mesh.material.depthWrite, true);
      }
      if (edge.mode === 'air') {
        env.setFocus([{edgeId: edge.id, localS: getSkyfallEdgeLength(edge.id) / 2}]);
        const gap = edge.gaps[0];
        for (const chunk of env.group.children) {
          if (!chunk.name.startsWith('Skyfall streamed chunk ' + edge.id + ':')) continue;
          const index = Number(chunk.name.split(':').at(-1));
          const from = index * 420, to = Math.min(from + 420, getSkyfallEdgeLength(edge.id));
          if (from > gap.from && to < gap.to) {
            assert.equal(chunk.getObjectByName('Skyfall ' + edge.id + ' drive boundary'), undefined);
            assert.equal(chunk.getObjectByName('Skyfall ' + edge.id + ' banked playable road').geometry.getAttribute('position').count, 0);
          }
        }
      }
    }
  } finally { env.dispose(); }
});

test('Skyfall decorative terrace objects are instanced and below the local road', () => {
  const env = createSkyfallWorld(new THREE.Scene(), 'low');
  try {
    for (const name of ['Skyfall island terrace groves', 'Skyfall ancient terrace relics']) {
      const mesh = env.group.getObjectByName(name);
      assert.ok(mesh?.isInstancedMesh, name);
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(0, matrix);
      const p = new THREE.Vector3().setFromMatrixPosition(matrix);
      assert.ok(p.y < sampleSkyfallRoad('approach', 100).point.y - 5);
    }
  } finally { env.dispose(); }
});

test('shared fork platforms project the air deck onto the same visible ground surface', () => {
  for (const edge of SKYFALL_COURSE.edges.filter(e=>e.mode==='air')) {
    const length=getSkyfallEdgeLength(edge.id);
    let count=0;
    for(let s=0;s<length;s+=5) {
      if(!skyfallSharedPad(edge.id,s))continue;
      count++;
      const car=skyfallVisualSurface(edge.id,s), deck=skyfallVisualSurface(edge.id,s,0,true);
      assert.ok(Math.abs(car[1]-deck[1])<.3,edge.id+' '+s);
      assert.ok(Math.abs(skyfallDeckHeightAt(edge.id,s,car[0],car[2],car[1])-car[1])<1e-6);
      const f=skyfallVisualFrame(edge.id,s);
      for(const axis of ['forward','right','up'])assert.ok(Math.abs(Math.hypot(...f[axis])-1)<1e-6);
      assert.ok(f.up[1]>.5,edge.id+' upright deck at '+s);
    }
    assert.ok(count>5,edge.id+' should have a common platform');
  }
});
test('graph render interpolation uses the selected route and never mutates race state', () => {
  const rt=createCourseRuntime(SKYFALL_ARCHIPELAGO_RACE,[{id:'YOU',distance:0,x:0}]);
  const length=getSkyfallEdgeLength('approach');
  placeCourseCar(rt,'YOU','approach',length-2,{distance:length-2,x:2,altitude:0});
  const prior={...graphRenderTravel(rt,'YOU'),id:'YOU',race:rt};
  placeCourseCar(rt,'YOU','a-air',2,{distance:length+2,x:2,altitude:0});
  const before=JSON.stringify(rt.cars.get('YOU'));
  const a=graphRenderTravel(rt,'YOU',prior,.25),b=graphRenderTravel(rt,'YOU',prior,.75);
  assert.equal(a.edgeId,'approach'); assert.equal(b.edgeId,'a-air');
  assert.ok(Math.abs(a.localS-(length-1))<1e-5);
  assert.ok(Math.abs(b.localS-1)<1e-5);
  const view=graphCarVisual(rt,'YOU',graphOrigin(rt,b),b);
  const surface=skyfallVisualSurface(b.edgeId,b.localS,b.lateral);
  assert.ok(Math.hypot(...view.position.map((v,i)=>v+graphOrigin(rt,b)[i]-surface[i]))<1e-6);
  assert.equal(JSON.stringify(rt.cars.get('YOU')),before);
  placeCourseCar(rt,'YOU','c-ground',100,{distance:6000,x:0,altitude:0});
  assert.equal(graphRenderTravel(rt,'YOU',prior,.1).edgeId,'c-ground','recovery must snap, never lerp across unrelated branches');
});
test('rendered ribbon agrees with projected lane surface using actual triangle raycasts', () => {
  const env=createSkyfallWorld(new THREE.Scene(),'low'), ray=new THREE.Raycaster();
  try {
    for(const edge of SKYFALL_COURSE.edges) {
      const length=getSkyfallEdgeLength(edge.id);
      const distances=[25,100,length*.45,length*.8,length-25].filter(s=>s>0&&s<length&&!edge.gaps.some(g=>s>g.from&&s<g.to));
      for(const s of distances) {
        env.setFocus([{edgeId:edge.id,localS:s}]);env.group.updateMatrixWorld(true);
        const roads=[];
        const ids=new Set([edge.id, ...(edge.mode==='air'?[edge.id.replace('-air','-ground')]:[])]);
        env.group.traverse(o=>{if(o.isMesh && [...ids].some(id=>o.name===`Skyfall ${id} banked playable road`))roads.push(o)});
        for(const lane of [-8,0,8]) {
          const p=skyfallVisualSurface(edge.id,s,lane);
          ray.set(new THREE.Vector3(p[0],p[1]+20,p[2]),new THREE.Vector3(0,-1,0));
          const hits=ray.intersectObjects(roads,false);
          assert.ok(hits.some(hit=>Math.abs(hit.point.y-p[1])<.12),edge.id+' '+s+' lane '+lane);
        }
      }
    }
  } finally {env.dispose();}
});

test('grounded tyre penetration is measured against the deck, not hidden by a constant lift', () => {
  const edgeId='approach',localS=400,frame=skyfallVisualFrame(edgeId,localS);
  const car=new THREE.Group(),wheel=new THREE.Group(), tire=new THREE.Mesh(new THREE.CylinderGeometry(.44,.44,.27,16),new THREE.MeshBasicMaterial());
  tire.rotation.z=Math.PI/2;
  wheel.position.set(1.05,.46,1.42);wheel.add(tire);car.add(wheel);car.userData.wheels=[wheel];
  const travel={edgeId,localS,lateral:0,altitude:0,runout:0,finished:false};
  const origin=frame.point;
  orientCarOnRoad(car,{right:[...frame.right],up:[...frame.up],forward:[...frame.forward]});
  car.position.addScaledVector(new THREE.Vector3(...frame.up),-.13);
  const lift=skyfallWheelContactLift(car,travel,origin,frame);
  assert.ok(lift>.05&&lift<.2,'measured penetration '+lift);
  car.position.addScaledVector(new THREE.Vector3(...frame.up),lift);
  assert.ok(skyfallWheelContactLift(car,travel,origin,frame)<.01);
  assert.equal(skyfallWheelContactLift(car,{...travel,altitude:2},origin,frame),0,'flight unchanged');
  assert.ok(Math.abs(skyfallDeckHeightAt(edgeId,localS,origin[0],origin[2],origin[1])-origin[1])<.05);
  tire.geometry.dispose();tire.material.dispose();
});

test('solo flight retains its ground-owned shared takeoff and landing platform',()=>{
  const env=createSkyfallWorld(new THREE.Scene(),'low');
  try{
    for(const id of ['a-air','b-air','c-air']){
      const twin=id.replace('-air','-ground'),len=getSkyfallEdgeLength(id);
      for(const s of [30,len-30]){
        env.setFocus([{edgeId:id,localS:s}]);
        assert.ok(env.group.getObjectByName(`Skyfall ${twin} banked playable road`),id+' '+s);
      }
    }
  }finally{env.dispose();}
});
