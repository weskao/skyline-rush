import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import * as fixed from '../scripts/atlas-fixed-poses.mjs';
import { raceTrack } from '../src/race-tracks.ts';
import { createRace } from '../src/game.js';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { classicRoadPosition } from '../src/classic-road-position.ts';
import { trackPoint, trackRunoutFrame } from '../src/track-paths.ts';

function invalidPose(id,options,pattern) {
  const result=spawnSync(process.execPath,['scripts/verify-track-atlas-browser.mjs',id],{
    encoding:'utf8',timeout:15000,
    env:{...process.env,ATLAS_CHROMIUM:'/tmp/not-an-atlas-browser',...options},
  });
  assert.ifError(result.error);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,pattern);
}

test('a fixed visual probe refuses to silently label the finish line as later metres',()=>{
  invalidPose('cosmic',{ATLAS_FIXED_M:'9960,10250'},/past the course finish; opt in to a fixed runout review/);
});

test('fixed runout review requires a supported chase-only visual scenario with at least one post-finish pose',()=>{
  for(const [id,options,pattern] of [
    ['cosmic',{ATLAS_FIXED_M:'10250',ATLAS_FIXED_RUNOUT:'true'},/ATLAS_FIXED_RUNOUT accepts only 1/],
    ['cosmic',{ATLAS_FIXED_RUNOUT:'1'},/Runout review requires fixed chase poses on a supported point-to-point atlas track/],
    ['cosmic',{ATLAS_FIXED_M:'10250',ATLAS_FIXED_RUNOUT:'1',ATLAS_FIXED_CAMERA:'cockpit'},/Runout review requires fixed chase poses on a supported point-to-point atlas track/],
    ['tokyo',{ATLAS_FIXED_M:'10100',ATLAS_FIXED_RUNOUT:'1'},/Choose one track for fixed visual poses|Unknown atlas track|Runout review requires/],
    ['cosmic',{ATLAS_FIXED_M:'9960',ATLAS_FIXED_RUNOUT:'1'},/Runout review needs at least one post-finish pose and permits at most 400 m/],
    ['cosmic',{ATLAS_FIXED_M:'10401',ATLAS_FIXED_RUNOUT:'1'},/Runout review needs at least one post-finish pose and permits at most 400 m/],
  ]) invalidPose(id,options,pattern);
});

test('runout validation includes the 12 supported tracks but rejects unrelated routes',()=>{
  assert.equal(typeof fixed.supportsAtlasFixedRunout,'function');
  for(const id of ['cosmic','taipei','alpine','coastal','frostbite-canyon','monsoon-ruins','stormline-megacity','volcanic-crown','canyon','aurora','dune-tempest','skyfall-archipelago']){
    assert.equal(fixed.supportsAtlasFixedRunout(id),true,id);
  }
  for(const id of ['tokyo','unknown']){
    assert.equal(fixed.supportsAtlasFixedRunout(id),false,id);
  }
});

test('measured runout validation uses the renderer origin past the rounded timing line',()=>{
  assert.equal(typeof fixed.atlasRunoutExpectedPosition,'function');
  for(const id of ['frostbite-canyon','monsoon-ruins','stormline-megacity','volcanic-crown','cosmic']){
    const metres=raceTrack(id).length+50, lane=-7.5, altitude=6;
    const {point,right,up}=trackRunoutFrame(id,metres);
    const origin=trackPoint(id,metres);
    const expected=['x','y','z'].map((k,i)=>point[k]-origin[k]+right[i]*lane+up[i]*altitude);
    const position=fixed.atlasRunoutExpectedPosition(id,metres,lane,altitude);
    assert.deepEqual(position,expected,id);
  }
});


test('rolling-origin runs use the rendered finish gantry as the independent distance anchor',()=>{
  assert.equal(typeof fixed.atlasClassicRunoutExpectedOffset,'function');
  for (const id of ['canyon','aurora']) {
    const length=raceTrack(id).length, route=classicRoadRoute(id);
    for(const extra of [35,140,210]){
      const d=length+extra,x=4,altitude=3;
      const expected=classicRoadPosition(route,d,x,altitude,length);
      const measured=fixed.atlasClassicRunoutExpectedOffset(id,d,x,altitude);
      assert.deepEqual(measured,expected,id);
      assert.ok(Math.hypot(...measured)>extra*.85,id);
    }
  }
  assert.equal(fixed.atlasClassicRunoutExpectedOffset('cosmic',10050,0,0),null);
});


test('graph runout finishes at the actual terminal edge and advances by the requested separation',()=>{
  assert.equal(typeof fixed.atlasGraphRunoutPose,'function');
  for (const id of ['dune-tempest','skyfall-archipelago']) {
    const race=createRace(id,{mode:'classic'}), rt=race.course, graph=rt.spec.graph;
    const last=graph.groundRoute.at(-1), local=routeLength(graph,last);
    const end=sampleRoute(graph,last,local), lane=3, height=1.2, past=80;
    const wanted=end.forward.map((f,i)=>past*f+lane*end.right[i]+height*end.up[i]);
    const expected=fixed.atlasGraphRunoutPose(race,race.length+past,lane,height);
    assert.deepEqual(expected,wanted,id);
    const car=rt.cars.get('YOU');
    assert.ok(car.travel.finished,id);assert.equal(car.travel.currentEdgeId,last,id);
    assert.equal(car.travel.localS,local,id);assert.ok(Math.abs(car.runout-past)<.00001,id);
    assert.ok(car.pose.point.every((p,i)=>Math.abs(p-end.point[i]-wanted[i])<.00001),id);
    assert.equal(rt.rejections,0,id);
    assert.equal(race.player.distance,race.length+past,id);
  }
});
