import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { makeCar, CAR_STYLES } from '../src/car-model.js';
import { createEffects } from '../src/effects.js';
import { createRace } from '../src/game.js';
import { drawnMarkers } from '../src/marker-pool.js';
import { createCinematicRehearsal } from '../src/cinematic-rehearsal.ts';
import { openingLocation } from '../src/cinematic-locations.ts';
import { OPENING } from '../src/cinematic-shots.ts';
import { vfxSettings } from '../src/vfx-settings.ts';
import { createHomeArrivalEffects, homeArrivalCue } from '../src/cinematic-home-arrival.ts';

// Film time of a moment inside a shot, so retiming the table moves the sample with it.
const filmMs = (id, ms) => OPENING.slice(0, OPENING.findIndex(shot => shot.id === id)).reduce((sum, shot) => sum + shot.ms, 0) + ms;
const boost = OPENING.find(shot => shot.id === '08b-boost'), flight = OPENING.find(shot => shot.id === '10-skyline-reveal');

function bench(t) {
  const dpr = globalThis.devicePixelRatio;
  globalThis.devicePixelRatio = 1;
  t.after(() => { if (dpr === undefined) delete globalThis.devicePixelRatio; else globalThis.devicePixelRatio = dpr; });
  const scene = new Scene(), car = makeCar(CAR_STYLES.roadster), effects = createEffects(scene, () => 0, { player: car });
  scene.add(car);
  const opts = vfxSettings({ quality: 'high', enabled: true });
  const alpha = scene.children.find(node => node.isPoints).geometry.attributes.alpha.array;
  return {
    effects, scene, opts,
    pickups: () => drawnMarkers(scene.getObjectByName('Nitro pickups')).length,
    collecting: () => scene.getObjectByName('Pickup collect VFX').children.some(node => node.visible),
    alive: () => alpha.reduce((sum, a) => sum + (a > 0), 0),
    // world.js draws the film road with its Home hero pose set, so clearCarBay is on whenever the film is.
    draw: (race, { film = true, dt = 1 / 60, options = opts, bay = film } = {}) =>
      effects.update(race, dt, 0, true, false, [car, car], options, null, bay, film),
  };
}

test('the boost beat stages one road pickup, collected just before BOOST fires', () => {
  const { pickup } = boost;
  assert.ok(pickup && pickup.at < boost.impact[0].at, 'the pickup is taken before the BOOST hit');
  const ahead = openingLocation(filmMs('08-nitro', 600)), take = openingLocation(filmMs('08b-boost', pickup.at));
  assert.equal(ahead.pickup.taken, false);
  assert.ok(ahead.pickup.distance > ahead.distance, 'drawn ahead of the car in the chase');
  assert.equal(take.pickup.taken, true);
  assert.ok(Math.abs(take.pickup.distance - take.distance) < 1e-9, 'taken where the car passes it');
  assert.equal(take.pickup.x, take.x, 'in the car\'s lane');
  assert.equal(take.boosting, false, 'BOOST is still to come');
  assert.equal(openingLocation(filmMs('08b-boost', boost.impact[0].at)).boosting, true);
  for (const id of ['05-launch', '06-tokyo-night', '09-rocket-flight', '10-skyline-reveal']) {
    assert.equal(openingLocation(filmMs(id, 300)).pickup, undefined, `${id} stages no pickup`);
  }
});

test('touchdown is staged on the landing hit, and only once the car is down', () => {
  const hit = flight.impact.at(-1).at;
  assert.equal(openingLocation(filmMs('10-skyline-reveal', hit - 1)).touchdown, undefined);
  const down = openingLocation(filmMs('10-skyline-reveal', hit)), later = openingLocation(filmMs('11-logo-reveal', 300));
  assert.equal(down.landed, true);
  assert.ok(down.touchdown.speed > 2, 'the car still has weight when it lands');
  assert.equal(later.touchdown, down.touchdown, 'one touchdown, not one per frame');
  assert.ok(Math.abs(down.touchdown.distance - down.distance) < 1, 'dust rises where the wheels meet the road');
});

test('the film road draws its staged pickup with the real models and fires the real collect burst', t => {
  const { draw, pickups, collecting } = bench(t);
  const rehearsal = createCinematicRehearsal(), at = ms => rehearsal.road(openingLocation(ms));
  const before = filmMs('08b-boost', boost.pickup.at - 20);
  const road = at(filmMs('08-nitro', 600));
  const pure = [road.phase, road.elapsed, road.player.nitro, road.player.fuel];
  draw(road);
  assert.equal(pickups(), 1, 'one staged pickup, never the rehearsal race\'s seeded layout');
  draw(at(before));
  assert.equal(collecting(), false);
  draw(at(filmMs('08b-boost', boost.pickup.at)));
  assert.equal(collecting(), true, 'the real collect VFX plays');
  for (let i = 1; i <= 30; i++) draw(at(filmMs('08b-boost', boost.pickup.at + i * 17)));
  assert.equal(pickups(), 0, 'the real absorb draws the model into the car, then it is gone');
  assert.deepEqual([road.phase, road.elapsed, road.player.nitro, road.player.fuel], pure, 'no reward is paid');
  // Settings replay plays it again.
  draw(at(filmMs('08-nitro', 600)));
  assert.equal(pickups(), 1);
  for (let i = 0; i < 90; i++) draw(at(before));
  assert.equal(collecting(), false);
  draw(at(filmMs('08b-boost', boost.pickup.at)));
  assert.equal(collecting(), true, 'a replay collects again');
});

test('the film landing raises the real dust burst once', t => {
  const { draw, alive } = bench(t);
  const rehearsal = createCinematicRehearsal(), hit = flight.impact.at(-1).at;
  const at = ms => rehearsal.road(openingLocation(filmMs('10-skyline-reveal', ms)));
  for (let i = 0; i < 120; i++) draw(at(hit - 40));
  assert.equal(alive(), 0, 'nothing before the wheels touch');
  draw(at(hit));
  const dust = alive();
  assert.ok(dust >= 65, `the landing burst is drawn (${dust} particles)`);
  draw(at(hit + 20));
  assert.ok(alive() <= dust, 'it fires once');
  const road = at(hit + 20);
  assert.deepEqual([road.phase, road.elapsed], ['ready', 0], 'the race clock does not move');
});

test('Comfort, VFX Off and a Home preview draw neither film beat', t => {
  const { draw, pickups, collecting, alive, opts } = bench(t);
  const rehearsal = createCinematicRehearsal(), hit = flight.impact.at(-1).at;
  const take = filmMs('08b-boost', boost.pickup.at);
  for (const mode of [{ options: { ...opts, comfortable: true } }, { options: { ...opts, enabled: false } }, { film: false }]) {
    draw(rehearsal.road(openingLocation(take - 20)), mode);
    draw(rehearsal.road(openingLocation(take)), mode);
    assert.equal(collecting(), false, JSON.stringify(mode));
    draw(rehearsal.road(openingLocation(filmMs('10-skyline-reveal', hit - 20))), mode);
    draw(rehearsal.road(openingLocation(filmMs('10-skyline-reveal', hit))), mode);
    assert.equal(alive(), 0, JSON.stringify(mode));
  }
  draw(rehearsal.road(openingLocation(filmMs('08-nitro', 600))), { film: false });
  assert.equal(pickups(), 0, 'a Home preview of the film road shows no staged pickup');
});

test('a real race keeps its pickup and landing paths: nothing on the grid, the same burst when racing', t => {
  const { draw, collecting, alive } = bench(t);
  const race = createRace('coast');
  race.pickups = [{ tier: 'tank', x: 0, altitude: 0, distance: race.player.distance + 50 }];
  const real = () => draw(race, { film: false });
  real();
  race.pickups[0].taken = true;
  race.player.landing = { speed: 6, time: race.elapsed, distance: race.player.distance, x: 0, chain: false };
  real(); real();
  assert.equal(collecting(), false, 'a pickup taken on the ready grid plays nothing');
  assert.equal(alive(), 0, 'a landing on the ready grid raises no dust');
  const racing = bench(t), live = createRace('coast');
  live.phase = 'racing';
  live.pickups = [{ tier: 'tank', x: 0, altitude: 0, distance: live.player.distance + 50 }];
  const go = () => racing.effects.update(live, 1 / 60, 0, false, false, undefined, racing.opts);
  go();
  live.pickups[0].taken = true;
  live.player.landing = { speed: 6, time: live.elapsed, distance: live.player.distance, x: 0, chain: false };
  go();
  assert.equal(racing.collecting(), true);
  const dust = racing.alive();
  assert.ok(dust >= 65);
  go();
  assert.ok(racing.alive() <= dust, 'a racing landing still bursts once');
});


test('the Home arrival cuts away inherited lift vapor and stops the showcase flyer without losing the hero trail', t => {
  const { effects, scene, opts } = bench(t);
  const player = scene.children.find(node => node.userData.jets);
  const flyer = makeCar(CAR_STYLES.roadster);
  scene.add(flyer);
  player.userData.jets.visible = false;
  flyer.position.set(0, 5, -8);
  flyer.userData.jets.visible = true;
  const race = createRace('coast');
  const vehicles = [player, flyer];
  const { alpha, kind } = effects.previewParticles.geometry.attributes;
  const cores = scene.getObjectByName('Lift gas cores').children;
  const visible = filter => alpha.array.some((value, index) => value > 0 && filter(kind.getX(index)));
  const frame = (state, film) => effects.update(state, 1 / 60, 0, true, false, vehicles, opts, null, true, film);
  for (let i = 0; i < 10; i++) frame(race, true);
  assert.ok(visible(particle => particle === 1), 'the preceding road shot leaves live lift exhaust');
  assert.ok(cores.some(core => core.visible));

  const arrival = createHomeArrivalEffects(() => {});
  for (let i = 0; i < 7; i++) {
    frame(arrival.begin(race, homeArrivalCue(.18)), 'home-arrival');
    assert.ok(!visible(particle => particle === 1), 'no lift exhaust survives or respawns in the Home shot');
    assert.ok(cores.every(core => !core.visible), 'lift cores disappear on the first submitted Home frame');
  }
  assert.ok(visible(particle => particle !== 1), 'hero NITRO sparks are still submitted');
  for (let i = 0; i < 10; i++) frame(arrival.begin(race, homeArrivalCue(.63)), 'home-arrival');
  assert.ok(visible(particle => particle === 2), 'hero drift mist still plays');
  arrival.stop();
  for (let i = 0; i < 10; i++) frame(race, false);
  assert.ok(visible(particle => particle === 1), 'ordinary live Home still shows the flyer');
});
