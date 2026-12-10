import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace,RACE_TRACKS } from '../src/game.js';
import { previewDistance,previewRival,previewPlayer,HERO_PREVIEWS,showcaseCameraPose } from '../src/track-preview.ts';
import { WORLD_THEMES } from '../src/world-tour-scene.js';
import { SKY_SPIRAL } from '../src/sky-track.ts';

for(const id of ['taipei','tokyo','alpine','coastal','cosmic']) {
  test(id+' showcase retains the original home-camera distance and hovering vehicle scale',()=>{
    const info=HERO_PREVIEWS[id],d=previewDistance(id),race=createRace(id);
    assert.ok(d>500&&d<RACE_TRACKS[id].length);
    assert.equal(info.cameraSide,8.3);
    assert.equal(info.cameraBack,11.8);
    assert.equal(info.cameraHeight,3.5);
    const player=previewPlayer(id,race.player,3,false,false);
    assert.ok(player.altitude>1.4&&player.altitude<1.8);
    assert.equal(player.thrusting,true);
    const others=race.rivals.slice(0,3).map((r,i)=>previewRival(id,i,r,3,false));
    assert.deepEqual(others.map(r=>r.distance-d),[12,27,42]);
    assert.ok(others[0].altitude>4&&others[0].altitude<5);
    assert.equal(others[0].thrusting,true);
    assert.ok(others.slice(1).every(r=>r.altitude===0&&!r.thrusting));
  });
  test(id+' hover animation respects reduced motion while preserving vehicle positioning',()=>{
    const race=createRace(id);
    const flying=previewPlayer(id,race.player,0,false);
    const later=previewPlayer(id,race.player,1,false);
    assert.notEqual(flying.altitude,later.altitude);
    const stopped=previewPlayer(id,race.player,1,true);
    assert.equal(stopped.altitude,1.6);
    assert.equal(stopped.thrusting,false);
    assert.equal(previewRival(id,0,race.rivals[0],1,true).thrusting,false);
  });
}
// Regression: AIRFLOW is a grounded aerodynamic showroom on every map,
// including landmark-curated and future (uncurated) routes. The normal hero
// remains airborne until the player explicitly enables AIRFLOW.
test('AIRFLOW grounds the preview player on all ten routes and new routes',()=>{
  const sample = createRace('coast').player;
  for (const id of [...Object.keys(RACE_TRACKS), 'future-road']) {
    const flying=previewPlayer(id,sample,3,false,false);
    const grounded=previewPlayer(id,sample,3,false,true);
    assert.ok(flying.altitude>1.4, `${id}: non-AIRFLOW keeps the airborne hero`);
    assert.equal(flying.thrusting,true, `${id}: airborne hero uses jet effects`);
    assert.equal(grounded.altitude,0, `${id}: AIRFLOW must put wheels on road`);
    assert.equal(grounded.thrusting,false, `${id}: no hover jets in AIRFLOW`);
    assert.equal(grounded.x,sample.x, `${id}: keep lateral lane position`);
  }
});

for(const [id,kind] of [['taipei','office'],['tokyo','tower'],['alpine','mountain'],['coastal','lighthouse'],['cosmic','cosmic-gate']]) {
  test(id+' home showcase frames its signature landmark from open road',()=>{
    const info=HERO_PREVIEWS[id],landmark=WORLD_THEMES[id].landmarks.find(l=>l.kind===kind);
    assert.equal(info.landmark,kind);
    const ahead=landmark.at-info.distance;
    assert.ok(ahead>150&&ahead<600,'landmark must sit ahead of the showcase camera');
    // Neither the camera (12 m behind the car) nor the landmark may sit in a
    // tunnel or shortcut, and the plaza keeps props out of the sightline.
    // Crosswind / uphill stretches are open road and do not hide the view.
    for(const s of RACE_TRACKS[id].sections.filter(s=>['tunnel','boost-tunnel','shortcut'].includes(s.type))){
      assert.ok(info.distance-info.cameraBack-5>=s.to||info.distance+5<=s.from,`${id} camera inside ${s.type}`);
      assert.ok(landmark.at>=s.to||landmark.at<=s.from,`${id} landmark inside ${s.type}`);
    }
    assert.ok(landmark.at-landmark.plaza<=info.distance,'plaza must start at the showcase');
  });
}
for(const [id,kind] of [['taipei','office'],['tokyo','tower'],['alpine','mountain'],['coastal','lighthouse'],['cosmic','cosmic-gate']]) {
  test(id+' hero station stands past its landmark on open road, with the field behind the player',()=>{
    const info=HERO_PREVIEWS[id],landmark=WORLD_THEMES[id].landmarks.find(l=>l.kind===kind),d=previewDistance(id,true);
    assert.equal(d,info.heroDistance);
    // The front three-quarter hero looks back down the road: the landmark stands behind the car.
    assert.ok(d>landmark.at&&d-landmark.at<=700,`${id} hero ${d} must stand past the landmark at ${landmark.at}`);
    // Neither the camera (up to 10 m ahead), the car nor its rivals (24 m behind) sit in a tunnel or shortcut.
    for(const s of RACE_TRACKS[id].sections.filter(s=>['tunnel','boost-tunnel','shortcut'].includes(s.type)))
      assert.ok(d-30>=s.to||d+15<=s.from,`${id} hero inside ${s.type} ${s.from}-${s.to}`);
    const race=createRace(id),rivals=race.rivals.slice(0,3).map((r,i)=>previewRival(id,i,r,3,false,true));
    assert.deepEqual(rivals.map(r=>d-r.distance),[8,16,24]);
    assert.ok(rivals.every(r=>Math.abs(r.x)<=10.2),'hero rivals stay on the road');
    assert.ok(rivals[0].altitude>4&&rivals[0].thrusting&&rivals.slice(1).every(r=>r.altitude===0&&!r.thrusting));
  });
}
test('a track without a hero station keeps its preview station for the hero',()=>{
  assert.equal(previewDistance('frostbite-canyon',true),previewDistance('frostbite-canyon'));
  assert.equal(previewDistance('canyon',true),340);
  assert.equal(previewDistance('future-track',true),340);
});
test('Sky Spiral home preview starts on the continuous tower approach', () => {
  const distance = previewDistance('spiral');
  const ahead = SKY_SPIRAL.start - distance;
  assert.ok(ahead > 150 && ahead < 600, `the rebuilt helix starts ${ahead} m beyond the home camera`);
  assert.equal(HERO_PREVIEWS.spiral.landmark, 'sky-tower');
  for (const portrait of [false, true]) {
    assert.ok(showcaseCameraPose('spiral', 'drive', 0, portrait).cameraSide < 0,
      'the showroom camera is across the road from the right-hand tower');
  }
});
test('all original tracks retain their original player/rival animation and home preview distance',()=>{
  const r=createRace('coast');
  assert.equal(previewDistance('coast'),340);
  assert.equal(previewPlayer('coast',r.player,0,false,false).thrusting,true);
  assert.equal(previewPlayer('coast',r.player,0,false,true).altitude,0);
  const rival=previewRival('coast',0,r.rivals[0]);
  assert.equal(rival.distance,375);
  assert.equal(rival.altitude,5);
  assert.equal(rival.thrusting,true);
});

// The full WebGL camera regression exposed near misses at 1777x863 Alpine
// (car edge at NDC .036–.039, must exceed .04) and 390x844 Coastal AIRFLOW
// (car top .352, must be >= .36). Preserve the shared six-angle contract.
test('fixed-angle showroom camera gives the landscape panel a safe gap on every map', () => {
  for (const id of [...Object.keys(RACE_TRACKS), 'harbor-circuit']) {
    for (const view of ['rear','right','front','left']) {
      const pose = showcaseCameraPose(id, view, 0, false);
      assert.ok(Math.hypot(pose.lookSide,pose.lookAhead) >= 4.25,
        `${id}/${view}: enough landscape aim offset for the complete Roadster silhouette`);
    }
  }
});
test('portrait fixed showroom angles leave extra AIRFLOW telemetry headroom', () => {
  for (const id of [...Object.keys(RACE_TRACKS), 'harbor-circuit']) {
    for (const view of ['rear','right','front','left']) {
      const pose = showcaseCameraPose(id,view,0,true);
      assert.ok(pose.cameraHeight >= 3.9,
        `${id}/${view}: raised camera keeps the enlarged Roadster beneath telemetry`);
      assert.equal(pose.lookSide,0);
      assert.equal(pose.lookAhead,0);
    }
  }
});

// Garage home pose buttons (ground / flight / open wing) drive the showcase car on every route.
test('Garage pose overrides the AIRFLOW pose and opens the wing on every route',()=>{
  const sample = createRace('coast').player;
  for (const id of [...Object.keys(RACE_TRACKS), 'future-road']) {
    const ground=previewPlayer(id,sample,3,false,false,{ mode:'ground', wing:false });
    assert.equal(ground.altitude,0);
    assert.equal(ground.thrusting,false);
    assert.ok(!ground.braking);
    const flight=previewPlayer(id,sample,3,false,true,{ mode:'flight', wing:true });
    assert.ok(flight.altitude>1.4&&flight.altitude<1.8);
    assert.equal(flight.thrusting,true);
    assert.equal(flight.braking,true); // the wing blade opens as an airbrake
    assert.equal(previewPlayer(id,sample,1,true,false,{ mode:'flight', wing:false }).thrusting,false); // reduced motion
  }
});
