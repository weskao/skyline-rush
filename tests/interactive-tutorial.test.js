import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, DRIFT_MIN_SPEED, DRIFT_REWARDS } from '../src/game.js';
import { createInteractiveTutorial, prepareTutorialInput, TUTORIAL_STEPS } from '../src/interactive-tutorial.ts';
import { DRIFT_ENTRY_KMH } from './helpers/tutorial-practice.js';

const DT = 1 / 60;
function tick(session, action = {}, dt = DT) {
  const input = { ...action };
  if (session.step !== 'throttle' && !(session.step === 'brake' && input.brake)) input.throttle = true;
  const before = session.race.player.speed, index = session.index;
  stepRace(session.race, input, dt);
  session.update(input, dt);
  session.onTick?.(before, index);
}
function performDrift(session) {
  const start = session.index;
  const car = session.race.player;
  // The brake lesson hands over at crawl speed: like a player, pick speed back up (the old
  // 65 m/s lesson start) so the 2 s hold below outlasts the drift's speed bleed.
  for (let i = 0; i < 600 && car.speed < 65; i++) tick(session);
  assert.ok(car.speed >= 65 && car.speed > DRIFT_MIN_SPEED);
  // Earlier one-way steering may leave the car on a rail; drive back to centre first.
  for (let i = 0; i < 300 && Math.abs(car.x) > 1; i++) tick(session, { steer: -Math.sign(car.x) });
  assert.equal(session.index, start, 'steering alone is not drifting');
  const nitroBefore = car.nitro;
  // Keep the car away from the guardrail: sustained one-way steering hits the
  // rail, which correctly cancels a real drift in the physics engine.
  for (let i = 0; i < 130; i++) tick(session, { brake: true, steer: Math.floor(i / 10) % 2 ? 1 : -1 });
  assert.equal(session.index, start, 'drift is paid only on release');
  tick(session, { throttle: true });
  assert.ok(car.nitro >= nitroBefore + 0.3 - 1e-6, 'two-second drift pays NITRO');
  assert.ok(car.miniBoost > 0, 'release grants a real mini boost');
  assert.equal(session.index, start, 'the lesson waits while the mini boost plays out');
  assert.equal(session.coachPhase, 'finishing');
  for (let i = 0; i < 120 && session.index === start; i++) tick(session);
  assert.equal(session.index, start + 1, 'real drift payout advances the lesson once its boost ends');
  assert.equal(car.miniBoost, 0);
}
function performAirChain(session) {
  const start = session.index;
  for (let i = 0; i < 42; i++) tick(session, { fly: true, boost: true });
  for (let i = 0; i < 250 && session.index === start; i++) tick(session);
  assert.equal(session.index, start + 1, 'air chain requires a real powered-flight landing');
}
function performBarrelRoll(session) {
  const start = session.index;
  for (let i = 0; i < 30; i++) tick(session, { fly: true });
  for (let i = 0; i < 3; i++) tick(session, { fly: true, steer: -1 });
  for (let i = 0; i < 3; i++) tick(session, { fly: true, steer: 1 });
  // Releasing thrust after the flick keeps the landing gentle while the roll finishes.
  for (let i = 0; i < 250 && session.index === start; i++) tick(session);
  assert.equal(session.index, start + 1, 'barrel roll requires an actual paid gentle landing');
}
function perform(session, action) {
  if (session.step === 'drift') performDrift(session);
  const initial = session.index;
  for (let frame = 0; frame < 600 && session.index === initial; frame++) tick(session, action);
  assert.equal(session.index, initial + 1, `did not complete ${session.step}`);
}

test('real driving completes all eleven lessons without producing a race result or changing normal races', () => {
  const normal = createRace();
  const session = createInteractiveTutorial();
  assert.equal(session.race.mode, 'free');
  assert.equal(session.race.phase, 'racing');
  assert.equal(session.race.rivals.length + session.race.traffic.length + session.race.pickups.length + session.race.rings.length, 0);
  assert.equal(session.race.player.speed, 0);
  const lessons = [
    ['throttle', { throttle: true }], ['left', { steer: -1 }],
    ['right', { steer: 1 }], ['brake', { brake: true }],
    ['drift', null], ['fly', { fly: true }], ['land', { fly: false }],
    ['boost', { boost: true }], ['airChain', null], ['barrelRoll', null], ['nitro', { nitro: true }],
  ];
  for (const [name, action] of lessons) {
    assert.equal(session.step, name);
    if (name === 'land') assert.ok(session.race.player.altitude > 1, 'landing must start from actual flight');
    if (name === 'nitro') assert.equal(session.race.player.nitro, 1);
    if (name === 'drift') performDrift(session);
    else if (name === 'airChain') performAirChain(session);
    else if (name === 'barrelRoll') performBarrelRoll(session);
    else perform(session, action);
  }
  assert.equal(session.complete, true);
  assert.equal(session.progress, 1);
  assert.equal(session.race.player.nitroUses, 1);
  assert.equal(session.race.phase, 'racing');
  assert.equal(session.race.result, null);
  assert.equal(normal.player.nitro, 0);
  assert.equal(normal.player.speed, 0);
});

test('BARREL ROLL awards the real payout after releasing FLY before steering in a controlled glide', () => {
  const session = createInteractiveTutorial();
  for (const action of [
    { throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true },
    { fly: true }, { fly: false }, { boost: true },
  ]) perform(session, action);
  performAirChain(session);
  assert.equal(session.step, 'barrelRoll');
  for (let i = 0; i < 30; i++) tick(session, { fly: true });
  assert.ok(session.race.player.altitude > 1.5, 'takeoff must come from the real flight physics');
  for (let i = 0; i < 3; i++) tick(session, { steer: -1 });
  for (let i = 0; i < 3; i++) tick(session, { steer: 1 });
  assert.ok(session.race.player.trick, 'opposite airborne steering creates the real engine roll');
  for (let i = 0; i < 250 && session.step === 'barrelRoll'; i++) tick(session);
  assert.equal(session.step, 'nitro', 'the roll must complete and land gently before advancing');
  assert.ok(session.race.player.trickPayout?.nitro > 0, 'the engine must award a genuine payout');
  assert.equal(session.race.player.trickPayout.hard, false, 'a hard landing never counts');
});

test('new air-chain and barrel-roll lessons cannot inherit old flight or flick inputs', () => {
  const session = createInteractiveTutorial();
  for (const action of [
    { throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true },
    { fly: true }, { fly: false },
  ]) perform(session, action);
  assert.equal(session.step, 'boost');
  const car = session.race.player;
  // Regression: the prior tutorial lesson could leave in-flight credit even
  // after the next lesson reset the altitude, producing a false chain cue.
  car.poweredFlightTime = 6;
  car.flightBoosted = true;
  perform(session, { boost: true });
  assert.equal(session.step, 'airChain');
  assert.equal(car.poweredFlightTime, 0, 'new chain attempt has no prior powered flight');
  assert.equal(car.flightBoosted, false, 'prior boost credit must not leak');
  performAirChain(session);
  assert.equal(session.step, 'barrelRoll');
  assert.equal(car.flick, null, 'previous steering edges do not start this lesson');
});

test('holding steering across an earned AIR→ROAD landing never fabricates a new flick', () => {
  const session = createInteractiveTutorial();
  for (const action of [
    { throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true },
    { fly: true }, { fly: false }, { boost: true },
  ]) perform(session, action);
  assert.equal(session.step, 'airChain');
  for (let i = 0; i < 42; i++) tick(session, { fly: true, boost: true });
  const car = session.race.player;
  let holding = false;
  for (let i = 0; i < 400 && session.step === 'airChain'; i++) {
    // Start a genuine steering hold just before the engine landing event and keep it through the chain boost.
    holding ||= car.altitude > 0 && car.verticalSpeed < 0 && car.altitude < 0.5;
    tick(session, { steer: holding ? -1 : 0 });
  }
  assert.equal(session.step, 'barrelRoll');
  assert.equal(car.steerSign, -1, 'lesson change must preserve a physically held key');
  assert.equal(car.flick, null, 'the previous lesson flick has no credit in the new lesson');
  tick(session, { steer: -1, fly: true });
  assert.equal(car.flick, null, 'still holding left cannot be interpreted as a new press');
});

test('missing a target gate names the miss, re-arms a gate ahead and never advances', () => {
  const session = createInteractiveTutorial();
  perform(session, { throttle: true });
  assert.equal(session.step, 'left');
  const car = session.race.player;
  const gate = session.race.rings[0];
  assert.ok(gate.x < 0 && gate.distance > car.distance, 'a left-lane gate waits ahead');
  assert.equal(session.guide, 'left', 'the HUD arrow points at the gate');
  for (let i = 0; i < 600 && car.distance <= gate.distance; i++) tick(session, { steer: 1 });
  assert.equal(session.step, 'left', 'driving past on the wrong side is not the lesson');
  assert.equal(session.coachPhase, 'retry');
  assert.equal(session.coachReason, 'missed');
  tick(session, { steer: 1 });
  assert.ok(session.race.rings[0].distance > car.distance, 'a fresh gate is armed ahead');
  for (let i = 0; i < 100; i++) session.update({ steer: -1 }, DT);
  assert.equal(session.step, 'left', 'repeated evaluation without simulated driving cannot pass a gate');
  perform(session, { steer: -1 });
});

test('pausing and invalid time or input cannot advance the tutorial', () => {
  const session = createInteractiveTutorial();
  const car = session.race.player;
  session.race.phase = 'paused';
  for (let i = 0; i < 120; i++) tick(session, { throttle: true });
  assert.equal(session.step, 'throttle');
  assert.equal(session.progress, 0);
  session.race.phase = 'racing';
  for (const dt of [0, -1, NaN, Infinity]) {
    session.update({ throttle: true }, dt);
    assert.equal(session.progress, 0);
  }
  for (const input of [null, undefined, false, 4, 'throttle', { throttle: 'yes' }]) {
    stepRace(session.race, {}, DT);
    session.update(input, DT);
  }
  assert.equal(session.index, 0);
  car.speed = 10;
  tick(session, { throttle: true }, .1);
  assert.ok(session.progress > 0 && session.progress <= .125 + 1e-9, 'a stalled frame contributes at most 50 ms');
});

test('held FLY cannot complete the landing lesson and no charge cannot complete NITRO', () => {
  const session = createInteractiveTutorial();
  for (const action of [{ throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true }, { fly: true }]) perform(session, action);
  for (let i = 0; i < 60; i++) tick(session, { fly: true });
  assert.equal(session.step, 'land');
  perform(session, { fly: false });
  perform(session, { boost: true });
  performAirChain(session);
  performBarrelRoll(session);
  session.race.player.nitro = 0;
  for (let i = 0; i < 60; i++) tick(session, { nitro: true });
  assert.equal(session.complete, false);
  assert.equal(session.step, 'nitro');
});

test('NITRO activation alone does not finish practice; sprint and steering stay live', () => {
  const session = createInteractiveTutorial();
  for (const action of [
    { throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true },
    { fly: true }, { fly: false }, { boost: true },
  ]) perform(session, action);
  performAirChain(session);
  performBarrelRoll(session);
  const car = session.race.player;
  assert.equal(session.step, 'nitro');
  tick(session, { nitro: true });
  assert.equal(session.complete, false, 'a single NITRO press must not complete practice');
  assert.equal(session.coachPhase, 'sprinting');
  for (let i = 0; i < 12; i++) tick(session, { steer: -1 });
  assert.ok(car.steering < 0, 'real steering remains responsive throughout NITRO');
  for (let i = 0; i < 60; i++) tick(session);
  assert.equal(session.complete, false, 'less than 1.6s of sprint is insufficient');
  for (let i = 0; i < 120 && !session.complete; i++) tick(session);
  assert.equal(session.complete, true);
  assert.equal(session.race.phase, 'racing', 'simulation remains live until UI acknowledges completion');
});

test('a completed practice keeps a live, player-steered free cruise on a road that never ends', () => {
  const session = createInteractiveTutorial();
  for (const action of [
    { throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true },
  ]) perform(session, action);
  performDrift(session);
  for (const action of [{ fly: true }, { fly: false }, { boost: true }]) perform(session, action);
  performAirChain(session);
  performBarrelRoll(session);
  perform(session, { nitro: true });
  assert.equal(session.complete, true);
  const car = session.race.player;
  const distance = car.distance;
  for (let i = 0; i < 60; i++) tick(session);
  assert.ok(car.distance > distance + 5, 'the car keeps cruising after the last lesson');
  for (let i = 0; i < 20; i++) tick(session, { steer: 1 });
  assert.ok(car.steering > 0, 'the player still steers during the free cruise');
  car.distance = session.race.length - 50;
  for (let i = 0; i < 120; i++) tick(session);
  assert.ok(car.distance > session.race.length, 'the endless road carries on past the old track end');
  assert.equal(session.race.traffic.length + session.race.pickups.length + session.race.rings.length, 0,
    'practice borrows the endless road without its traffic, pickups or rings');
  car.collisions = 9;
  tick(session);
  assert.equal(session.race.phase, 'racing', 'the Endless collision limit never ends practice');
  assert.equal(session.race.result, null);
  assert.equal(session.complete, true);
});

test('an interrupted NITRO lesson refills only after release and remains player-controlled', () => {
  const session = createInteractiveTutorial();
  for (const action of [
    { throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true },
    { fly: true }, { fly: false }, { boost: true },
  ]) perform(session, action);
  performAirChain(session);
  performBarrelRoll(session);
  const car = session.race.player;
  const previousUses = car.nitroUses;
  // Real players read the coach first: auto-throttle gains speed before NITRO is pressed.
  for (let i = 0; i < 30; i++) tick(session);
  tick(session, { nitro: true, brake: true });
  assert.equal(session.coachPhase, 'retry', 'braking interrupts practice on the first simulation tick');
  assert.equal(car.nitroTime, 0, 'practice-only braking cancels the active sprint');
  for (let i = 1; i < 180; i++) tick(session, { nitro: true, brake: true });
  assert.equal(session.step, 'nitro', 'braking during activation must not fake a sprint');
  assert.equal(car.nitroUses, previousUses + 1, 'one real charge was spent');
  assert.ok(car.nitro < 1, 'holding NITRO must not grant another charge');
  assert.equal(session.coachPhase, 'retry', 'the coach exposes the required release');
  tick(session);
  assert.equal(car.nitro, 1, 'practice-only charge refilled after actual release');
  assert.equal(session.coachPhase, 'ready');
  tick(session, { nitro: true });
  for (let i = 0; i < 180 && !session.complete; i++) tick(session);
  assert.equal(session.complete, true, 'a new real NITRO sprint can finish the lesson');
  assert.equal(car.nitroUses, previousUses + 2, 'second attempt must consume a real charge');
});

test('passing the old track length keeps the lesson and the car where they are', () => {
  const session = createInteractiveTutorial();
  assert.equal(session.race.endless?.practice, true);
  session.race.player.distance = session.race.length;
  tick(session, { throttle: true });
  assert.ok(session.race.player.distance >= session.race.length, 'no teleport back to the start');
  assert.equal(session.step, 'throttle');
  perform(session, { throttle: true });
  const distance = session.race.player.distance;
  perform(session, { steer: -1 });
  assert.ok(session.race.player.distance > distance, 'normal lesson changes must not teleport the car');
});

test('braking remains learnable after waiting long enough for the car to coast to a stop', () => {
  const session = createInteractiveTutorial();
  for (const action of [{ throttle: true }, { steer: -1 }, { steer: 1 }]) perform(session, action);
  for (let i = 0; i < 900; i++) tick(session);
  assert.equal(session.step, 'brake');
  assert.equal(session.progress, 0);
  perform(session, { brake: true });
});

test('malformed steering cannot count residual steering momentum as an action', () => {
  const session = createInteractiveTutorial();
  perform(session, { throttle: true });
  for (let i = 0; i < 10; i++) tick(session, { steer: -1 });
  tick(session, { steer: '-1' });
  assert.equal(session.progress, 0);
});

test('the steering lesson preserves the car position and steering when advancing', () => {
  const session = createInteractiveTutorial();
  perform(session, { throttle: true });
  let before = null;
  for (let frame = 0; frame < 400 && session.step === 'left'; frame++) {
    tick(session, { steer: -1 });
    if (session.step === 'left') before = { x: session.race.player.x, steering: session.race.player.steering };
  }
  assert.equal(session.step, 'right');
  assert.ok(before && before.x < -0.3, 'real left steering moves the player');
  assert.ok(Math.abs(session.race.player.x - before.x) < 0.25, 'step changes must not teleport the car sideways');
  assert.ok(session.race.player.steering < -0.5, 'step changes must not discard held steering momentum');
});

test('neutral tutorial controls do not pull left and wrong-step steering still obeys the player', () => {
  const session = createInteractiveTutorial();
  const car = session.race.player;
  const startX = car.x;
  const advance = (action = {}) => {
    const input = { ...action, laneAssist: true };
    prepareTutorialInput(input, true);
    assert.equal(input.laneAssist, false, 'practice must not add unrequested steering');
    stepRace(session.race, input, DT);
    session.update(input, DT);
  };
  for (let frame = 0; frame < 180; frame++) advance({ throttle: true });
  assert.equal(session.step, 'left');
  assert.ok(Math.abs(car.x - startX) < 0.001, 'no steering should retain the same lateral position');

  for (let frame = 0; frame < 18; frame++) advance({ steer: 1 });
  assert.equal(session.step, 'left', 'steering opposite the lesson must not skip it');
  assert.ok(car.x > startX + 0.3, 'players can turn right even during the left tutorial step');
  // Kart handling: the nose keeps the direction it was given, so the car runs on along it and nothing brings it back.
  for (let frame = 0; frame < 30; frame++) advance();
  const nose = car.heading;
  assert.ok(nose > 0, 'the press turned the nose right');
  for (let frame = 0; frame < 20; frame++) {
    const x = car.x;
    advance();
    assert.ok(car.x > x, 'once steering settles, the car must not auto-center');
  }
  assert.equal(car.heading, nose, 'and the nose keeps its direction');
});

test('the keyboard practice drift entry speed outlasts the first payout tier before the rail', () => {
  const session = createInteractiveTutorial(), car = session.race.player;
  for (const action of [{ throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true }]) perform(session, action);
  assert.equal(session.step, 'drift');
  // The browser spec holds BRAKE until it sees the lesson, then waits for auto-throttle to reach the entry speed.
  while (car.speed * 3.6 >= DRIFT_ENTRY_KMH) tick(session, { brake: true });
  while (car.speed * 3.6 < DRIFT_ENTRY_KMH) tick(session);
  let frames = 0;
  const firstTier = Math.min(...DRIFT_REWARDS.map(reward => reward.time));
  while (!(car.drift?.time >= firstTier)) {
    tick(session, { brake: true, steer: -1 });
    assert.ok(++frames < 90, 'the drift ended below DRIFT_MIN_SPEED before the first payout tier');
  }
  // Six frames (0.1 s) of runner latency between the charged progress bar and the BRAKE release.
  for (let i = 0; i < 6; i++) tick(session, { brake: true, steer: -1 });
  tick(session);
  assert.ok(car.miniBoost > 0 && session.coachPhase === 'finishing', 'a held one-way drift still pays before it reaches the rail');
  for (let i = 0; i < 120 && session.step === 'drift'; i++) tick(session);
  assert.equal(session.step, 'fly', 'the next lesson starts once the mini boost ends');
});

test('drift cannot complete without a real payout and must not reward a crash', () => {
  const session = createInteractiveTutorial();
  for (const action of [{ throttle: true }, { steer: -1 }, { steer: 1 }, { brake: true }]) perform(session, action);
  assert.equal(session.step, 'drift');
  for (let i = 0; i < 80; i++) tick(session, { steer: -1 });
  assert.equal(session.step, 'drift', 'steering alone is not drifting');
  for (let i = 0; i < 30; i++) tick(session, { brake: true, steer: -1 });
  tick(session);
  assert.equal(session.step, 'drift', 'less than one second earns no payout');
  performDrift(session);
});

test('practice speed only changes through the driving physics, never a lesson snap', () => {
  const session = createInteractiveTutorial();
  const car = session.race.player;
  let worst = { jump: 0 };
  // One tick of full throttle + NITRO is well under 2 m/s; a snap to a lesson speed is ~30 m/s.
  // Watched where the controller sets speed: lesson changes and the brake crawl (rail knocks are physics).
  session.onTick = (before, index) => {
    if (index === session.index && session.step !== 'brake') return;
    const jump = Math.abs(car.speed - before);
    if (jump > worst.jump) worst = { jump, from: TUTORIAL_STEPS[index], to: session.step, before, after: car.speed };
  };
  perform(session, { throttle: true });
  assert.ok(worst.jump < 2, `throttle → left jumped ${JSON.stringify(worst)}`);
  assert.ok(car.speed < 20, 'the first lesson clears from a standing start');
  for (const action of [{ steer: -1 }, { steer: 1 }]) perform(session, action);
  // Released brake while crawling short of the gate: the car accelerates back up instead of snapping to cruise.
  assert.equal(session.step, 'brake');
  for (let i = 0; i < 100; i++) tick(session, { brake: true });
  assert.equal(session.step, 'brake', 'still short of the red gate');
  assert.ok(car.speed < 30, 'the held brake crawls');
  for (let i = 0; i < 30; i++) tick(session);
  perform(session, { brake: true });
  for (const action of [{ fly: true }, { fly: false }, { boost: true }]) perform(session, action); // drift runs first
  assert.ok(worst.jump < 2, `lesson flow jumped ${JSON.stringify(worst)}`);
});

// Practice is a Free Drive race, yet it keeps the race 3-2-1 (src/main.js beginTutorial); Free Drive alone skips it.
test('practice counts down 3-2-1 with ticks and GO although it runs in Free Drive', async () => {
  const { advanceCountdown } = await import('../src/frame-pacing.ts');
  const { createRaceAudioEvents } = await import('../src/race-audio-events.ts');
  const { race } = createInteractiveTutorial(), audio = createRaceAudioEvents();
  race.phase = 'countdown';
  assert.deepEqual(audio.update(race, true).sounds, ['tick']);
  advanceCountdown(race, 1);
  assert.equal(race.phase, 'countdown', 'one second in, the lights still read 2');
  advanceCountdown(race, race.countdown);
  assert.equal(race.phase, 'racing');
  assert.equal(race.player.speed, 0, 'a standing start: THROTTLE rolls the car, not GO');
  assert.ok(audio.update(race, true).sounds.includes('go'));
});
