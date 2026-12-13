// A Tokyo bus is solid up to its measured roof, and the roof is a moving surface: the player or a rival comes down
// onto it with the ordinary touchdown, rides it, and drops off its end under gravity. Nothing passes through it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { setLayoutSeed, stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { stepRaceWorld } from '../src/race-rivals.js';
import { RIVAL_HOP_PERIOD } from '../src/rival-items.ts';
import { TRAFFIC_VEHICLES } from '../src/tokyo-traffic-vehicles.ts';
import { vehicleContactSize } from '../src/vehicle-contact-size.js';

const BUS = TRAFFIC_VEHICLES['tokyo-bus'], TOP = BUS.height;
function scene() {
  setLayoutSeed(() => 7);
  let race;
  try { race = createRace('tokyo', {}); } finally { setLayoutSeed(); }
  const bus = race.traffic.find(car => car.kind === 'tokyo-bus');
  Object.assign(race, { phase: 'racing', elapsed: 30, rivals: [], props: [], traffic: [bus], pickups: [], rings: [], hazards: [], moveProps: undefined });
  Object.assign(bus, { distance: race.length - 600, x: 2.5, homeX: 2.5, speed: 20, cruise: 20, cooldown: 0 });
  return { race, bus, player: race.player };
}
// How far the player's contact box reaches into the bus's (metres, 0 when clear), counting height.
function inside(race, car, bus) {
  const a = vehicleContactSize(race, car), b = BUS.body, gap = car.distance - bus.distance;
  return Math.max(0, Math.min(a.halfWidth + b.halfWidth - Math.abs(car.x - bus.x), a.rear + b.front - gap, b.rear + a.front + gap, TOP - (car.altitude || 0)));
}

for (const hz of [30, 60, 120]) {
  test(`${hz} Hz: the player comes down onto the bus roof and rests there, carried at the bus's speed`, () => {
    const { race, bus, player } = scene();
    Object.assign(player, { distance: bus.distance, x: bus.x, altitude: 5, verticalSpeed: 0, speed: bus.speed, cooldown: 0 });
    let worst = 0, landed;
    for (let t = 0; t < 4; t += 1 / hz) {
      stepRace(race, {}, 1 / hz);
      worst = Math.max(worst, inside(race, player, bus));
      if (player.landing && landed === undefined) landed = player.distance - bus.distance;
    }
    assert.ok(worst <= 0.02, `drawn ${worst.toFixed(2)} m inside the bus`);
    assert.equal(player.impact, null, 'a touchdown, not a crash');
    assert.ok(player.landing, 'the ordinary touchdown');
    assert.equal(player.altitude, TOP, 'resting on the roof');
    const drift = player.distance - bus.distance - landed;
    assert.ok(Math.abs(drift) < 0.05, `slid ${drift.toFixed(2)} m along the roof after landing; it rides with the bus`);
  });

  test(`${hz} Hz: a car resting on the roof moves sideways with the bus as it changes lane`, () => {
    const { race, bus, player } = scene();
    Object.assign(player, { distance: bus.distance, x: bus.x, altitude: TOP, verticalSpeed: 0, speed: bus.speed, cooldown: 0 });
    bus.homeX = -2.5; // the bus pulls over a lane
    for (let t = 0; t < 2; t += 1 / hz) stepRace(race, {}, 1 / hz);
    assert.ok(bus.x < 0, 'the bus changed lane');
    assert.equal(player.altitude, TOP, 'still on the roof');
    assert.ok(Math.abs(player.x - bus.x) < 0.2, `${(player.x - bus.x).toFixed(2)} m off the bus's centre`);
  });

  test(`${hz} Hz: the player drives off the bus's front and falls to the road under gravity, never through the bus`, () => {
    const { race, bus, player } = scene();
    Object.assign(player, { distance: bus.distance, x: bus.x, altitude: TOP, verticalSpeed: 0, speed: bus.speed, cooldown: 0 });
    let worst = 0, previous = TOP, fastest = 0;
    for (let t = 0; t < 3; t += 1 / hz) {
      stepRace(race, { throttle: true }, 1 / hz);
      worst = Math.max(worst, inside(race, player, bus));
      fastest = Math.max(fastest, previous - player.altitude);
      previous = player.altitude;
    }
    assert.ok(worst <= 0.02, `drawn ${worst.toFixed(2)} m inside the bus`);
    assert.equal(player.altitude, 0, 'back on the road');
    assert.ok(player.distance > bus.distance + BUS.body.front, 'past the bus');
    assert.ok(fastest < 12 / hz, `fell ${fastest.toFixed(2)} m in one step: a drop, not a teleport`);
  });

  test(`${hz} Hz: a player flying lower than the bus roof meets its back, not its inside`, () => {
    const { race, bus, player } = scene();
    Object.assign(player, { distance: bus.distance - 8, x: bus.x, altitude: 2.6, verticalSpeed: 0, speed: 40, cooldown: 0 });
    let worst = 0;
    for (let t = 0; t < 0.6 && !player.recovery; t += 1 / hz) {
      stepRace(race, {}, 1 / hz);
      worst = Math.max(worst, inside(race, player, bus));
    }
    assert.equal(player.impact?.kind, 'vehicle', 'the bus body is solid above 1.8 m');
    assert.ok(worst <= 0.02, `drawn ${worst.toFixed(2)} m inside the bus`);
  });
}

test('a rival coming down from its hop lands on the bus roof instead of sinking into it', () => {
  const { race, bus } = scene();
  const rival = createRace('tokyo', {}).rivals[0], period = RIVAL_HOP_PERIOD[rival.name] ?? 13;
  const altitudeAt = cycle => Math.sin((cycle - 6) / 5 * Math.PI) * 5; // stepRaceRivals' hop, rival 0
  const landing = 6 + 5 * (Math.PI - Math.asin(3.2 / 5)) / Math.PI; // the hop passes 3.2 m (under the roof) here
  Object.assign(rival, { distance: bus.distance, x: bus.x, homeX: bus.x, altitude: altitudeAt(landing - 0.05), cooldown: 0 });
  race.rivals = [rival];
  race.elapsed = landing * period / 13;
  bus.speed = bus.cruise = rival.speed;
  stepRaceWorld(race, 1 / 60);
  assert.equal(rival.altitude, TOP, 'on the roof');
  for (let i = 0; i < 6; i++) { race.elapsed += 1 / 60; stepRaceWorld(race, 1 / 60); }
  assert.ok(Math.abs(rival.distance - bus.distance) < BUS.body.front, 'still over the bus');
  assert.equal(rival.altitude, TOP, 'resting on the roof as its hop ends');
});

test('a rival leaving the bus roof falls under gravity rather than snapping to the road', () => {
  const { race, bus } = scene();
  const rival = createRace('tokyo', {}).rivals[0], period = RIVAL_HOP_PERIOD[rival.name] ?? 13;
  Object.assign(rival, { distance: bus.distance + BUS.body.front - 0.2, x: bus.x, homeX: bus.x, altitude: TOP, cooldown: 0 });
  race.rivals = [rival];
  race.elapsed = 2 * period / 13; // hop cycle 2: the script has it on the road
  bus.speed = bus.cruise = 0;
  let previous = TOP, fastest = 0;
  for (let i = 0; i < 90; i++) {
    race.elapsed += 1 / 60; stepRaceWorld(race, 1 / 60);
    fastest = Math.max(fastest, previous - rival.altitude); previous = rival.altitude;
  }
  assert.equal(rival.altitude, 0, 'back on the road');
  assert.ok(fastest < 0.2, `fell ${fastest.toFixed(2)} m in one step: a drop, not a teleport`);
});
