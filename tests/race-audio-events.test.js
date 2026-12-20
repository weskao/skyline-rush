import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRace, requestRaceReset, stepRace, RACE_TRACKS } from '../src/game.js';
import { startRoadRecovery } from '../src/road-falls.ts';
import { createRaceAudioEvents } from '../src/race-audio-events.ts';
import { createPresentation } from '../src/presentation.ts';

const racing = () => { const race = createRace(); race.phase = 'racing'; race.player.speed = 40; return race; };
const cues = frame => frame.sounds.filter(sound => typeof sound === 'string');
const impulses = frame => frame.sounds.filter(sound => typeof sound !== 'string');

test('incoming attacks cue impact and final recovery once, including EMP over an active Freeze', () => {
  const events = createRaceAudioEvents(), race = racing();
  const frame = () => cues(events.update(race, true));
  frame();
  race.player.freezeUntil = 2;
  assert.deepEqual(frame(), ['freeze-hit']);
  assert.deepEqual(frame(), []);
  race.player.empUntil = 1.5;
  assert.deepEqual(frame(), ['emp-hit']);
  race.elapsed = 1.5;
  assert.deepEqual(frame(), [], 'the remaining Freeze is already active');
  race.elapsed = 2;
  assert.deepEqual(frame(), ['freeze-thaw']);
  assert.deepEqual(frame(), []);
  race.player.empUntil = 3.5;
  assert.deepEqual(frame(), ['emp-hit']);
  race.elapsed = 3.5;
  assert.deepEqual(frame(), ['emp-clear']);
});

test('muting and pausing consume old attack cues and a fresh race clears the previous hit', () => {
  const events = createRaceAudioEvents(), race = racing();
  events.update(race, true);
  race.player.empUntil = 1.5;
  assert.deepEqual(cues(events.update(race, false)), []);
  assert.deepEqual(cues(events.update(race, true)), []);
  race.phase = 'paused';
  assert.equal(events.update(race, true).silence, true);
  race.phase = 'racing';
  assert.deepEqual(cues(events.update(race, true)), []);
  assert.deepEqual(cues(events.update(racing(), true)), []);
});

test('cue detection has one home: the synth engine keeps no race-transition bookkeeping', () => {
  const engine = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
  assert.doesNotMatch(engine, /collectedPickups|lastNearMiss|wasThrusting|lowCharge/);
});

test('three distinct grid cues fire once each and GO fires once on the switch to racing', () => {
  const events = createRaceAudioEvents();
  const race = createRace();
  race.phase = 'countdown'; race.countdown = 2.5;
  assert.deepEqual(cues(events.update(race, true)), ['grid-3']);
  race.countdown = 2.1;
  assert.deepEqual(cues(events.update(race, true)), []);
  race.countdown = 1.9;
  assert.deepEqual(cues(events.update(race, true)), ['grid-2']);
  race.countdown = .9;
  assert.deepEqual(cues(events.update(race, true)), ['grid-1']);
  race.phase = 'racing';
  assert.deepEqual(cues(events.update(race, true)), ['go']);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('the starting light waits for scenery and never repeats a held or paused beat', () => {
  const events = createRaceAudioEvents(), race = createRace('neon');
  race.phase = 'countdown';
  assert.deepEqual(cues(events.update(race, true, null, false, true)), []);
  assert.deepEqual(cues(events.update(race, true, null, false, false)), ['grid-3']);
  assert.deepEqual(cues(events.update(race, true, null, false, true)), []);
  assert.deepEqual(cues(events.update(race, true)), []);
  race.phase = 'paused';
  const paused = events.update(race, true);
  assert.equal(paused.silence, true);
  assert.deepEqual(cues(paused), []);
  race.phase = 'countdown';
  assert.deepEqual(cues(events.update(race, true)), [], 'do not replay the interrupted signal');
  race.countdown = 1.8;
  assert.deepEqual(cues(events.update(race, false)), []);
  assert.deepEqual(cues(events.update(race, true)), [], 'do not replay a muted beat');
  race.countdown = .8;
  assert.deepEqual(cues(events.update(race, true)), ['grid-1']);
});

test('Free Drive has no countdown audio while it waits for scenery', () => {
  const events = createRaceAudioEvents(), race = createRace('neon', { mode: 'free' });
  race.phase = 'countdown';
  assert.deepEqual(cues(events.update(race, true, null, false, true)), []);
  race.phase = 'racing';
  assert.deepEqual(cues(events.update(race, true, null, false, false)), []);
});

test('a new race asks for silence once and does not replay pickups already taken', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  race.pickups[0].taken = true;
  const first = events.update(race, true);
  assert.equal(first.silence, true);
  assert.deepEqual(cues(first), []);
  assert.equal(events.update(race, true).silence, false);
});

test('a pickup collected while muted is consumed and never cues after unmuting', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  race.pickups[0].taken = true;
  assert.deepEqual(cues(events.update(race, false)), []);
  assert.deepEqual(cues(events.update(race, true)), []);
  race.pickups[1].taken = true;
  assert.deepEqual(cues(events.update(race, true)), [`pickup-${race.pickups[1].tier}`]);
});

const ringAt = (race, type) => { const ring = { type, hit: false, distance: 500, x: 0, altitude: 0, radius: 4.8, group: 0 }; race.rings.push(ring); return ring; };

test('each ring type cues once when the player takes it, named for its type', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  for (const type of ['charge', 'nitro', 'slipstream', 'risk', 'mystery', 'speed-pad']) {
    const ring = ringAt(race, type);
    assert.deepEqual(cues(events.update(race, true)), [], `${type} untouched is silent`);
    ring.hit = true;
    assert.deepEqual(cues(events.update(race, true)), [`ring-${type}`], `${type} takes cue`);
    assert.deepEqual(cues(events.update(race, true)), [], `${type} never repeats`);
  }
});

test('a ring taken while muted, paused or before this race started never cues later', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  race.rings[0].hit = true;
  assert.deepEqual(cues(events.update(race, true)), [], 'already-hit ring in a fresh race');
  const muted = ringAt(race, 'charge');
  muted.hit = true;
  assert.deepEqual(cues(events.update(race, false)), []);
  assert.deepEqual(cues(events.update(race, true)), [], 'consumed while muted');
  race.phase = 'paused';
  ringAt(race, 'nitro').hit = true;
  assert.deepEqual(cues(events.update(race, true)), []);
  race.phase = 'racing';
  assert.deepEqual(cues(events.update(race, true)), [], 'consumed while paused');
});

test('a 6-ring train cues six times, one per ring', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  const train = Array.from({ length: 6 }, () => ringAt(race, 'charge'));
  let heard = 0;
  for (const ring of train) { ring.hit = true; heard += cues(events.update(race, true)).length; }
  assert.equal(heard, 6);
});

test('a chain landing adds one chain-land cue on top of the touchdown; plain or muted landings do not', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  race.elapsed = 5;
  race.player.landing = { time: 4.95, speed: 6 };
  assert.deepEqual(cues(events.update(race, true)), []);
  race.player.landing = { time: 4.97, speed: 6, chain: true };
  const frame = events.update(race, true);
  assert.deepEqual(cues(frame), ['chain-land']);
  assert.equal(impulses(frame).length, 1, 'the touchdown thump still plays');
  assert.deepEqual(cues(events.update(race, true)), [], 'no replay next frame');
  race.player.landing = { time: 4.99, speed: 6, chain: true };
  assert.deepEqual(cues(events.update(race, false)), []);
  assert.deepEqual(cues(events.update(race, true)), [], 'muted chain is consumed');
});

test('fresh impacts and landings become impulses in order, sized like before', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  race.elapsed = 5;
  race.player.impact = { time: 4.9, intensity: 0.7, kind: 'barrier' };
  race.player.landing = { time: 4.95, speed: 28 };
  assert.deepEqual(impulses(events.update(race, true)), [
    { intensity: 0.7, landing: false, barrier: true },
    { intensity: 1, landing: true, barrier: false },
  ]);
  assert.deepEqual(impulses(events.update(race, true)), [], 'the same impact never repeats');
});

test('entering pause asks for silence once', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  race.phase = 'paused';
  assert.equal(events.update(race, true).silence, true);
  assert.equal(events.update(race, true).silence, false);
});

test('low charge warns once below 20 % and re-arms only after recovering to 30 %', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  race.player.fuel = 15;
  assert.deepEqual(cues(events.update(race, true)), ['low']);
  race.player.fuel = 25;
  assert.deepEqual(cues(events.update(race, true)), []);
  race.player.fuel = 15;
  assert.deepEqual(cues(events.update(race, true)), [], 'no re-arm between 20 and 30');
  race.player.fuel = 35; events.update(race, true);
  race.player.fuel = 15;
  assert.deepEqual(cues(events.update(race, true)), ['low']);
});

test('the frame reports racing and boosting state for the engine mix', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  race.player.nitroTime = 1;
  assert.deepEqual([events.update(race, true).active, events.update(race, true).boosting], [true, true]);
  race.phase = 'ready'; race.player.nitroTime = 0;
  assert.deepEqual([events.update(race, true).active, events.update(race, true).boosting], [false, false]);
});

test('ITEM-12: a shield blocking a hit plays its own cue once, and never a crash impulse', () => {
  const events = createRaceAudioEvents();
  const race = racing();
  events.update(race, true);
  race.player.shieldBlock = { distance: 100, x: 0, altitude: 0, time: race.elapsed };
  const frame = events.update(race, true);
  assert.deepEqual([cues(frame), impulses(frame)], [['shield-block'], []]);
  assert.deepEqual(cues(events.update(race, true)), []);
});


test('each road supply selects its own cue once at collection', () => {
  const events = createRaceAudioEvents(), race = racing();
  events.update(race, true);
  for (const tier of ['cell', 'can', 'tank', 'overcharge']) {
    const pickup = { tier, taken: false };
    race.pickups.push(pickup);
    assert.deepEqual(cues(events.update(race, true)), []);
    pickup.taken = true;
    assert.deepEqual(cues(events.update(race, true)), [`pickup-${tier}`]);
    assert.deepEqual(cues(events.update(race, true)), []);
  }
});

test('drift payout has its own release sound in place of generic boost', () => {
  const race = racing(), events = createRaceAudioEvents();
  events.update(race, true);
  race.player.driftPayout = { time: race.elapsed, nitro: .25 };
  race.player.miniBoost = 2;
  assert.deepEqual(cues(events.update(race, true)), ['drift-release']);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('NITRO extension, slipstream reward and boost tunnel have distinct transition sounds', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.player.nitroTime = 2;
  events.update(race, true);
  race.player.nitroTime = 3;
  assert.deepEqual(cues(events.update(race, true)), ['nitro-extend']);
  race.player.slipstream.paid = true;
  assert.deepEqual(cues(events.update(race, true)), ['draft-reward']);
  race.player.boostTunnelEvent = { time: race.elapsed, distance: race.player.distance };
  assert.deepEqual(cues(events.update(race, true)), ['tunnel-boost']);
});

test('Perfect Line replaces only the final ring chime and keeps other rings audible', () => {
  const race = racing(), events = createRaceAudioEvents();
  const a = ringAt(race, 'charge'), b = ringAt(race, 'nitro');
  events.update(race, true);
  a.hit = b.hit = true;
  race.player.perfectLines++;
  assert.deepEqual(cues(events.update(race, true)), ['ring-charge', 'perfect-line']);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('entering a shortcut cues once per section', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.sections = [{ type:'shortcut', from: 10, to: 100 }];
  race.player.distance = 20;
  events.update(race, true);
  race.player.inShortcut = true;
  assert.deepEqual(cues(events.update(race, true)), ['shortcut-entry']);
  race.player.inShortcut = false;
  events.update(race, true);
  race.player.inShortcut = true;
  assert.deepEqual(cues(events.update(race, true)), []);
});

for (const [kind, cue] of [['gap', 'recovery-fall'], ['reset', 'recovery-reset'], ['reseated after a rejected sweep', 'recovery-rescue']]) {
  test(`${kind} gets its own opening, one return cue and one touchdown at the physics transitions`, () => {
    const race = createRace(kind === 'gap' ? 'canyon' : 'coast'), events = createRaceAudioEvents();
    race.phase = 'racing';
    race.rivals = race.traffic = race.rings = race.pickups = [];
    Object.assign(race.player, { distance: 250, speed: 50 });
    const read = (enabled = true) => cues(events.update(race, enabled)).filter(name => name.startsWith('recovery-'));
    read();
    if (kind === 'gap') {
      race.player.distance = RACE_TRACKS.canyon.sections.find(s => s.type === 'gap').from - .1;
      stepRace(race, {}, 1 / 60);
    } else if (kind === 'reset') {
      assert.equal(requestRaceReset(race), true);
      assert.equal(requestRaceReset(race), false);
    } else startRoadRecovery(race.player, { distance: 200 }, 250, race.elapsed, .4, 'fall', false);
    assert.deepEqual(read(), [cue]);
    assert.deepEqual(read(), []);
    const sequence = [];
    for (let i = 0; i < 120 && race.player.recovery; i++) {
      stepRace(race, {}, 1 / 60);
      const effects = read();
      if (effects.length) sequence.push([effects, Boolean(race.player.recovery?.reseated), race.player.altitude]);
    }
    assert.equal(sequence.length, 2);
    assert.deepEqual(sequence[0][0], ['recovery-return']);
    assert.equal(sequence[0][1], true);
    assert.ok(sequence[0][2] > 0);
    assert.deepEqual(sequence[1], [['recovery-touchdown'], false, 0]);
    assert.deepEqual(read(), []);
  });
}

test('recovery audio honors pause and mute and never replays cues from a discarded race', () => {
  const race = racing(), events = createRaceAudioEvents();
  const read = (enabled = true, current = race) => cues(events.update(current, enabled)).filter(name => name.startsWith('recovery-'));
  read();
  requestRaceReset(race);
  assert.deepEqual(read(false), []);
  race.phase = 'paused';
  assert.equal(events.update(race, true).silence, true);
  race.phase = 'racing';
  assert.deepEqual(read(), []);
  while (race.player.recovery && !race.player.recovery.reseated) { stepRace(race, {}, 1 / 60); read(false); }
  assert.deepEqual(read(), []);
  assert.deepEqual(read(true, racing()), []);
});

test('a gap warning plays once per gap and consumes a warning while muted', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.player.fuel = 22;
  events.update(race, true, null);
  assert.deepEqual(cues(events.update(race, true, 80)), ['gap-warning']);
  events.update(race, true, null);
  assert.deepEqual(cues(events.update(race, true, 80)), []);
  events.update(race, false, 380);
  assert.deepEqual(cues(events.update(race, true, 380)), []);
});

test('nearby elimination risk sounds once per round, then the rival knockout sounds once', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.mode = 'elimination';
  race.elimination = { nextAt:10, eliminated:[], outcome:null };
  race.player.distance = 200;
  race.rivals = [{ name:'NOVA', distance:210 }, { name:'ORBIT', distance:220 }];
  race.elapsed = 6.9;
  events.update(race, true);
  race.elapsed = 7.1;
  assert.deepEqual(cues(events.update(race, true)), ['elimination-warning']);
  assert.deepEqual(cues(events.update(race, true)), []);
  race.elapsed = 10;
  race.elimination.nextAt = 20;
  race.elimination.eliminated.push('NOVA');
  assert.deepEqual(cues(events.update(race, true)), ['rival-eliminated']);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('final lap and first invalidation distinguish the normal lap sound', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.mode = 'circuit';
  race.circuit = { laps:3, player:{ completed:1, valid:true } };
  events.update(race, true);
  race.circuit.player.completed++;
  assert.deepEqual(cues(events.update(race, true)), ['final-lap']);
  race.circuit.player.valid = false;
  assert.deepEqual(cues(events.update(race, true)), ['objective-invalid']);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('clean trial invalidation plays once and consumes changes while paused', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.mode = 'time';
  race.config = { clean:true };
  events.update(race, true);
  race.player.collisions++;
  assert.deepEqual(cues(events.update(race, true)), ['objective-invalid']);
  race.player.collisions++;
  assert.deepEqual(cues(events.update(race, true)), []);
  const other = { ...race, player: { ...race.player, collisions:0 } };
  events.update(other, true);
  other.phase = 'paused'; other.player.collisions++;
  events.update(other, true);
  other.phase = 'racing';
  assert.deepEqual(cues(events.update(other, true)), []);
});

test('collision-limit ending is audible without the ordinary success melody', () => {
  const race = racing(), events = createRaceAudioEvents();
  race.mode = 'endless';
  events.update(race, true);
  race.phase = 'finished'; race.result = { success:true, endReason:'collisions' };
  assert.deepEqual(cues(events.update(race, true)), ['endless-ended']);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('entering a CourseGraph branch sounds only when the player leaves the normal route', () => {
  const race = racing(), events = createRaceAudioEvents();
  const travel = { currentEdgeId:'ground-a' };
  race.course = { cars:new Map([['YOU',{ travel }]]), spec:{ graph:{ groundRoute:['ground-a','ground-b'] } } };
  events.update(race, true);
  travel.currentEdgeId = 'flight';
  assert.deepEqual(cues(events.update(race, true)), ['shortcut-entry']);
  travel.currentEdgeId = 'ground-b';
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('halfway sound follows the shared presentation event and consumes it when muted', () => {
  const events = createRaceAudioEvents(), presentation = createPresentation(), race = racing();
  const update = enabled => cues(events.update(race, enabled, null, presentation.update(race, .016).halfwayStarted));
  race.player.distance = race.length / 2 - 1;
  assert.deepEqual(update(true), []);
  race.player.distance += 2;
  assert.deepEqual(cues(events.update(race, true, null, false)), [], 'audio must not run a second distance detector');
  assert.deepEqual(update(true), ['halfway']);
  race.player.distance += 100;
  assert.deepEqual(update(true), []);

  const muted = racing(), mutedPresentation = createPresentation();
  const updateMuted = enabled => cues(events.update(muted, enabled, null, mutedPresentation.update(muted, .016).halfwayStarted));
  muted.player.distance = muted.length / 2 - 1;
  updateMuted(false);
  muted.player.distance += 2;
  assert.deepEqual(updateMuted(false), []);
  assert.deepEqual(updateMuted(true), []);
});

test('train collision has a dedicated strength-scaled impulse and a single physical contact before reset', () => {
  const race = racing(), events = createRaceAudioEvents(), read = (enabled = true) => [...events.update(race, enabled).sounds];
  read();
  startRoadRecovery(race.player, { distance: 20 }, 30, 0, .3, 'reset', false, { forward: 15, lateral: 12, lift: 4 });
  race.player.impact = { time: race.elapsed, intensity: .8, kind: 'barrier' };
  assert.deepEqual(read(), [{ intensity: .8, landing: false, barrier: true, train: true }]);
  assert.deepEqual(read(), []);
  race.player.recovery.elapsed = .85;
  assert.deepEqual(read(), ['train-crash-contact']);
  assert.deepEqual(read(), []);
  race.player.recovery.reseated = true;
  assert.deepEqual(read(), ['recovery-return']);
  race.player.recovery = undefined;
  assert.deepEqual(read(), ['recovery-touchdown']);
});

test('muting during the train contact consumes it instead of replaying it', () => {
  const race = racing(), events = createRaceAudioEvents();
  events.update(race, true);
  startRoadRecovery(race.player, { distance: 20 }, 30, 0, .3, 'reset', false, { forward: 15, lateral: 12, lift: 4 });
  events.update(race, false);
  race.player.recovery.elapsed = .85;
  assert.deepEqual(cues(events.update(race, false)), []);
  assert.deepEqual(cues(events.update(race, true)), []);
});

test('train contact is not lost when a slow frame crosses the reseat boundary', () => {
  const race = racing(), events = createRaceAudioEvents();
  const read = () => cues(events.update(race, true));
  read();
  assert.equal(requestRaceReset(race, { forward: 15, lateral: 12, lift: 6 }), true);
  read();
  const recovery = race.player.recovery;
  recovery.elapsed = recovery.transferAt - .06;
  assert.deepEqual(read(), []);
  // One render may contain several simulation steps. Contact and return must retain their chronological order.
  recovery.elapsed = recovery.transferAt + .02;
  recovery.reseated = true;
  assert.deepEqual(read(), ['train-crash-contact', 'recovery-return']);
  assert.deepEqual(read(), []);
});

test('the start call follows the racing-game pattern: identical counts, GO an octave up, brighter and longer', async () => {
  const { RACE_START_CALLS: calls } = await import('../src/race-start-audio.ts');
  const counts = ['grid-3', 'grid-2', 'grid-1'].map(key => calls[key]);
  // Identical counts (bell, chord, drum), so the launch is read from the pitch jump alone.
  assert.equal(new Set(counts.map(call => JSON.stringify([call.bell, call.stab, call.timpani, call.cymbal]))).size, 1);
  const [count] = counts;
  assert.equal(calls.go.bell.hz, count.bell.hz * 2);
  assert.ok(calls.go.bell.level > count.bell.level && calls.go.bell.decay >= count.bell.decay);
  assert.ok(calls.go.stab.hold >= 3 * count.stab.hold && calls.go.stab.notes.length > count.stab.notes.length,
    'GO opens the count chord into a fuller major chord');
  assert.ok(calls.go.cymbal > 0 && count.cymbal === 0, 'only GO crashes');
  assert.ok(count.stab.hold <= .2 && count.bell.decay <= .25, 'counts stay short so each second reads as a beat');
});

test('the grid builds tension with the crowd and instruments only: no car sounds, a short cheer at GO', async () => {
  const { RACE_START_CALLS: calls } = await import('../src/race-start-audio.ts');
  const order = ['grid-3', 'grid-2', 'grid-1'].map(key => calls[key]);
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i].crowd.from >= order[i - 1].crowd.to - 1e-9, 'the crowd bed never drops between counts');
    assert.ok(order[i].crowd.to > order[i - 1].crowd.to);
  }
  assert.ok(order.every(call => call.crowd.roar === 0));
  assert.ok(calls.go.crowd.roar > 0);
  // Owner, 2026-12-20: no extra racing-car layers (rival revs, launch, tyres) in the start call.
  for (const call of Object.values(calls)) assert.deepEqual(Object.keys(call).sort(), ['bell', 'crowd', 'cymbal', 'duck', 'seconds', 'stab', 'timpani']);
});
