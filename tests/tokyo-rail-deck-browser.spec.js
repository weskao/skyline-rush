import { test } from './helpers/gameplay-browser.js';
import { frames, hold, raceTokyo } from './helpers/tokyo-race.js';
import { expect } from '@playwright/test';
import { saveArtifact } from './helpers/artifact.js';
import { ciTimeout } from './helpers/ci.js';
import { CAR_HEIGHT, TUNNEL_CEILING } from '../src/game.js';
import { RACE_CAMERA } from '../src/race-camera.ts';
import { TOKYO_TRAIN, tokyoTrainParts } from '../src/tokyo-layout.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS } from '../src/tokyo-shortcuts.ts';

// Real WebGL evidence for .claude/rules/drivable-structures.md and .claude/rules/shortcut-camera.md: the deck the
// physics holds the car on is the surface drawn under it (kit GLB and fallback), the train on it is solid, and the
// camera looks where the car will be at the end of a Tokyo branch and past the rejoin.
const DECK = TOKYO_TRAIN.height, [nose] = tokyoTrainParts(), [branch] = TOKYO_SHORTCUTS;

/** Metres from the car's origin down to the first drawn surface below it, and that surface's name. */
const surfaceBelow = page => page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  const { player, scene } = window.gameScene;
  scene.updateMatrixWorld(true);
  const own = new Set(); player.traverse(o => own.add(o));
  const surfaces = [];
  // Opaque drawn meshes only: the car's blob shadow and VFX planes follow the car and would always "hit".
  scene.traverseVisible(o => { if (o.isMesh && !o.isSprite && !own.has(o) && !o.material.transparent && o.material.visible !== false) surfaces.push(o); });
  const hits = new THREE.Raycaster(player.position.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, -1, 0)).intersectObjects(surfaces, false), hit = hits[0];
  const names = []; for (let o = hit?.object; o; o = o.parent) if (o.name) names.push(o.name);
  // `slab`: everything drawn within 0.2 m under the first surface (flat relief such as sleepers lies on the deck it belongs to).
  const slab = hits.filter(h => h.distance - hit.distance < .2).map(h => h.object.name);
  return { gap: hit ? +(hit.distance - 1).toFixed(3) : null, names: names.slice(0, 3), slab, altitude: window.gameplay.race.player.altitude };
});

const VIEWPORTS = [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone-portrait', { width: 390, height: 844 }, true],
  ['phone-landscape', { width: 844, height: 390 }, true],
];

for (const [name, viewport, hasTouch] of VIEWPORTS) test.describe(`tokyo rail deck ${name}`, () => {
  test.use({ viewport, hasTouch });

  test('the car lands on the drawn deck, is stopped by the train and stays under the ceiling inside', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(120_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await raceTokyo(page, 'high'); // the kit GLB's deck; the fallback tier has its own test below

    // Dropped from the air beside the train: only distance, lane and speed are held, so the deck itself carries the car.
    await hold(page, { distance: nose.from - 14, x: 4, speed: 0, altitude: 9 });
    await expect.poll(async () => (await surfaceBelow(page)).altitude, { timeout: ciTimeout(15_000) }).toBeCloseTo(DECK, 2);
    await frames(page, 20);
    const onDeck = await surfaceBelow(page);
    expect(onDeck.altitude).toBeCloseTo(DECK, 2);
    expect(onDeck.slab, `the kit deck, not the fallback slab: ${JSON.stringify(onDeck)}`).toContain('rail_span');
    expect(Math.abs(onDeck.gap), `drawn surface under the wheels: ${JSON.stringify(onDeck)}`).toBeLessThan(0.15); // the slab between the rail heads; 0.20 m before the relief pass
    await saveArtifact(page, { path: `artifacts/tokyo-rail-deck/${name}-on-deck.jpeg`, quality: 70 });

    // The train passes on race time (tokyo-train-motion.ts): jump the clock to the next pass running forward with its
    // tail on the deck at `tail`, and drive into it from behind: a barrier hit, never through the first car; then the
    // impact animation plays and the automatic reset puts it back on the same rail deck.
    const crash = await page.evaluate(async ({ tail, lane, deck }) => {
      cancelAnimationFrame(window.deckPin);
      const { tokyoTrainState } = await import('/src/tokyo-train-motion.ts');
      const { race } = window.gameplay, car = race.player, before = car.collisions;
      let t = race.elapsed;
      for (let state = null; !(state && state.speed > 0 && state.tail >= tail); t += 1 / 60) state = tokyoTrainState(race.layoutSeed, t);
      race.elapsed = t;
      Object.assign(car, { distance: tail - 20, x: lane, speed: 40, altitude: deck, verticalSpeed: 0, cooldown: 0 });
      const until = race.elapsed + 5, train = () => race.props.filter(p => p.kind === 'train' && p.bottom === deck);
      while (car.collisions === before && race.elapsed < until) { car.x = lane; await new Promise(requestAnimationFrame); }
      const hit = { hits: car.collisions - before, distance: car.distance, altitude: car.recovery?.startAltitude, trainFrom: Math.min(...train().map(p => p.from)) };
      let animated = false, reset = false, visibleImpact = false, rotation = 0;
      const mesh = window.gameScene.player, startRotation = mesh.quaternion.clone();
      while (!(reset && !car.recovery) && race.elapsed < until + 5) {
        const crashing = !!car.recovery?.impact && !car.recovery.reseated;
        animated ||= crashing;
        reset ||= !!car.recovery?.reseated;
        if (crashing) {
          const cue = document.querySelector('#race-recovery');
          visibleImpact ||= cue?.dataset.stage === 'impact' && Number(cue.style.getPropertyValue('--recovery-fade')) < .1;
          rotation = Math.max(rotation, mesh.quaternion.angleTo(startRotation));
        }
        await new Promise(requestAnimationFrame);
      }
      return { ...hit, animated, reset, visibleImpact, rotation, settledAltitude: car.altitude };
    }, { tail: nose.from + 60, lane: TOKYO_TRAIN.lateral, deck: DECK });
    expect(crash.hits, JSON.stringify(crash)).toBe(1);
    expect(crash.distance, JSON.stringify(crash)).toBeLessThan(crash.trainFrom);
    expect(crash.altitude).toBeCloseTo(DECK, 2);
    expect(crash.settledAltitude).toBeCloseTo(DECK, 2);
    expect(crash.animated && crash.reset, `animated, then reset: ${JSON.stringify(crash)}`).toBe(true);
    expect(crash.visibleImpact, 'the unmasked impact stage is drawn').toBe(true);
    expect(crash.rotation, 'the rendered vehicle actually tumbles').toBeGreaterThan(.2);

    // On the road beneath, a climbing car meets the ceiling: the deck above is not reachable from inside.
    await hold(page, { distance: nose.from + 6, x: 3, speed: 0, altitude: 2, verticalSpeed: 9 });
    await frames(page, 30);
    const inside = await page.evaluate(() => window.gameplay.race.player.altitude);
    expect(inside).toBeLessThanOrEqual(TUNNEL_CEILING - CAR_HEIGHT + 1e-6);
    await saveArtifact(page, { path: `artifacts/tokyo-rail-deck/${name}-under-deck.jpeg`, quality: 70 });
    await page.evaluate(() => cancelAnimationFrame(window.deckPin));
    expect(errors).toEqual([]);
  });

  test('the camera looks where the car will be at the end of a branch and past the rejoin', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    await raceTokyo(page);
    /** Metres between the camera's sightline and the car's own position `ahead` metres on, on the ground plane. */
    const sightlineMiss = ahead => page.evaluate(async reach => {
      const { advanceTokyoCar, tokyoDriverFrame } = await import('/src/tokyo-shortcuts.ts');
      const { trackFrame, trackPoint } = await import('/src/track-paths.ts');
      const car = window.gameplay.race.player, { camera } = window.gameScene;
      const probe = { distance: car.distance, x: car.x, altitude: 0, tokyoShortcut: car.tokyoShortcut };
      advanceTokyoCar(probe, reach);
      const f = tokyoDriverFrame(probe.tokyoShortcut, probe.distance) ?? trackFrame('tokyo', probe.distance), o = trackPoint('tokyo', car.distance);
      const qx = f.point.x - o.x + f.right[0] * probe.x, qz = f.point.z - o.z + f.right[2] * probe.x;
      const d = camera.getWorldDirection(camera.position.clone()), length = Math.hypot(d.x, d.z);
      return Math.abs((qx - camera.position.x) * d.z - (qz - camera.position.z) * d.x) / length;
    }, ahead);
    const SPOTS = [
      ['before', { distance: branch.from - 60, x: TOKYO_BRANCH_LANE }],
      ['branch-end', { distance: branch.to - 14, x: 1, tokyoShortcut: branch.id }], // the look-at is already on the main road
      ['after', { distance: branch.to + 20, x: TOKYO_BRANCH_LANE + 1 }],
    ];
    for (const [mode, view] of [['chase', viewport.height > viewport.width ? RACE_CAMERA.chasePortrait : RACE_CAMERA.chase], ['first', RACE_CAMERA.first]]) {
      if (mode === 'first') await page.locator('#camera-button').click();
      for (const [spot, state] of SPOTS) {
        await hold(page, { ...state, speed: 0, altitude: 0 });
        let last = Infinity; // the rig eases to its target: wait until the sightline stops moving
        await expect.poll(async () => { await frames(page, 12); const miss = await sightlineMiss(view.ahead), settled = Math.abs(miss - last) < 0.02; last = miss; return settled; },
          { timeout: ciTimeout(20_000) }).toBe(true);
        expect(last, `${name} ${mode} ${spot}: sightline misses the car's own path by ${last.toFixed(2)} m`).toBeLessThan(1.5);
        if (spot !== 'before') await saveArtifact(page, { path: `artifacts/tokyo-shortcut-camera/${name}-${mode}-${spot}.jpeg`, quality: 70 });
      }
    }
    await page.evaluate(() => cancelAnimationFrame(window.deckPin));
  });

  test('the camera carries the car through a branch at speed as it does on the road', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(150_000));
    await raceTokyo(page);
    // The rig is smoothed in main-road space, which a branch car leaves: a standing check cannot see the lag.
    const carried = await page.evaluate(async ({ from, lane }) => {
      const { race } = window.gameplay, car = race.player, { camera, player } = window.gameScene;
      Object.assign(car, { distance: from - 80, x: lane, speed: 85, altitude: 0, verticalSpeed: 0, tokyoShortcut: undefined });
      const behind = () => Math.hypot(camera.position.x - player.position.x, camera.position.z - player.position.z);
      const onScreen = () => Math.abs(player.position.clone().project(camera).x);
      let road = 0, trail = 0, edge = 0, entered = false;
      while (race.phase === 'racing' && car.distance < from + 200) {
        car.speed = 85; // AUTO would otherwise set the pace
        await new Promise(requestAnimationFrame);
        entered ||= !!car.tokyoShortcut;
        if (car.distance < from - 10) road = behind(); // settled on the main road
        else if (car.tokyoShortcut) { trail = Math.max(trail, Math.abs(behind() - road)); edge = Math.max(edge, onScreen()); }
      }
      return { road: +road.toFixed(2), trail: +trail.toFixed(2), edge: +edge.toFixed(3), entered };
    }, { from: branch.from, lane: TOKYO_BRANCH_LANE });
    test.info().annotations.push({ type: 'carried', description: JSON.stringify(carried) });
    expect(carried.entered, JSON.stringify(carried)).toBe(true);
    expect(carried.trail, `${name}: on the branch the rig trails the car ${carried.trail} m off its road distance (${carried.road} m)`).toBeLessThan(1); // 0.32-0.34 carried by roadLift; 2.97-3.86 before
    expect(carried.edge, `${name}: the car drifts to ${carried.edge} of the half screen width`).toBeLessThan(0.4); // 0.04-0.17; 0.96-2.6 before (at or past the screen edge)
  });
});

test.describe('tokyo rail deck fallback', () => {
  test('without the kit GLB the fallback draws the deck the physics uses', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(120_000));
    await page.route('**/tokyo-afterdark.glb', route => route.abort());
    await raceTokyo(page);
    await hold(page, { distance: nose.from - 14, x: 4, speed: 0, altitude: 9 });
    await expect.poll(async () => (await surfaceBelow(page)).altitude, { timeout: ciTimeout(15_000) }).toBeCloseTo(DECK, 2);
    await frames(page, 20);
    const onDeck = await surfaceBelow(page);
    expect(onDeck.names, 'the fallback slab (batched), not the kit span').not.toContain('rail_span');
    expect(Math.abs(onDeck.gap), `fallback surface under the wheels: ${JSON.stringify(onDeck)}`).toBeLessThan(0.05);
    await saveArtifact(page, { path: 'artifacts/tokyo-rail-deck/desktop-fallback-on-deck.jpeg', quality: 70 });
    await page.evaluate(() => cancelAnimationFrame(window.deckPin));
  });
});

test('R and the reset button both keep the player on the original Tokyo rail level', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(100_000));
  await raceTokyo(page, 'low');
  for (const [altitude, input] of [[DECK, 'key'], [0, 'key'], [DECK, 'button'], [0, 'button']]) {
    const distance = 5010;
    await page.evaluate(({distance,altitude})=>{
      const {race}=window.gameplay;
      Object.assign(race.player,{distance,altitude,x:6,speed:0,verticalSpeed:0,tokyoShortcut:undefined});
    },{distance,altitude});
    if(input==='key')await page.keyboard.press('r');
    else {
      const reset=page.locator('#vehicle-reset-button');
      await expect(reset).toBeEnabled();
      await reset.click();
    }
    await expect.poll(()=>page.evaluate(({distance})=>{
      const car=window.gameplay.race.player;
      return !car.recovery&&car.distance<distance-10;
    },{distance}),{timeout:ciTimeout(15_000)}).toBe(true);
    const seat=await page.evaluate(()=>({altitude:window.gameplay.race.player.altitude,distance:window.gameplay.race.player.distance}));
    expect(seat.altitude).toBeCloseTo(altitude,2);
    expect(seat.distance).toBeGreaterThan(4880);
    if(process.env.UPDATE_ARTIFACTS)await saveArtifact(page,{path:`artifacts/tokyo-rail-deck/reset-${input}-${altitude?'upper':'lower'}.jpeg`,quality:85});
  }
});
