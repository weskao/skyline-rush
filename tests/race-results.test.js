import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { settleRace } from '../src/race-results.ts';
import { loadSessionProgress } from '../src/session-progress.ts';
import { createGhostStore } from '../src/ghost-store.ts';
import { createSprintSeries } from '../src/sprint-series.ts';
import { RACE_TRACKS, createRace, stepRace } from '../src/game.js';
import { CIRCUIT_ID } from '../src/circuit-track.ts';
import { recordTrackId } from '../src/record-layout.ts';
import { loadHistory } from '../src/history-classic.ts';
import { MODE_NAMES, mergeModeBests } from '../src/cloud-mode-bests.ts';
import { readLocalModeBests } from '../src/cloud-progress.ts';
import { validateCourse, compileCourse } from '../src/event-lab.ts';
import { availablePaints } from '../src/access/production.ts';
import { loadMedals, loadStars } from '../src/history-achievements.ts';

beforeEach(() => {
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
});
afterEach(() => { delete globalThis.localStorage; });

const classic = (result, extra = {}) => ({ phase: 'finished', mode: 'classic', trackId: 'coast', length: 5000, elapsed: result.time, modifier: null, config: {},
  styleAttack: null, result: { position: 1, time: 61.5, score: 500, stars: 2, collisions: 0, nearMisses: 1, ...result }, ...extra });
const settle = (race, overrides = {}) => {
  const context = { series: { sprintSeries: null, cup: null, stunt: null }, progress: loadSessionProgress(['coast']), ghosts: createGhostStore(),
    daily: null, trace: null, ...overrides };
  return { context, settlement: settleRace(race, context) };
};

test('race settlement lives in race-results.ts, not inside phaseUI', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const moved of [/recordMedals\(/, /recordBest\(/, /recordModeRace\(/, /recordDaily\(/, /addCupResult\(/, /LEGACY_BEST_KEY/])
    assert.doesNotMatch(main, moved);
});

test('a podium Classic finish unlocks the next track, offers NEXT and saves the first time as a record', () => {
  const { context, settlement } = settle(classic({ position: 2, time: 61.5 }));
  assert.equal(settlement.next, 'neon');
  assert.ok(context.progress.unlocked.has('neon'));
  assert.deepEqual([settlement.best, settlement.record], [61.5, true]);
  assert.equal(context.progress.bests[recordTrackId('coast')], 61.5, 'Coast bests live under its current layout record id');
  assert.equal(context.progress.stars.coast, 2);
  assert.equal(context.progress.history.length, 1);
});

test('a new Career best crossing 12 stars unlocks the Riftfin once', () => {
  const progress = loadSessionProgress(['coast']);
  Object.assign(progress.stars, { coast: 2, neon: 3, canyon: 3, aurora: 3 });
  assert.deepEqual(settle(classic({ stars: 2 }), { progress }).settlement.unlockedCars, []);
  assert.deepEqual(settle(classic({ stars: 3 }, { mode: 'time' }), { progress }).settlement.unlockedCars, []);
  assert.deepEqual(settle(classic({ stars: 3 }), { progress }).settlement.unlockedCars, ['riftfin-t2']);
  assert.deepEqual(settle(classic({ stars: 3 }), { progress }).settlement.unlockedCars, []);
});

test('a new Career best crossing 18 stars unlocks the GT once', () => {
  const progress = loadSessionProgress(['coast']);
  Object.assign(progress.stars, { coast: 2, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3 });
  assert.equal(settle(classic({ stars: 2 }), { progress }).settlement.unlockedCars.length, 0);
  assert.equal(settle(classic({ stars: 3 }, { mode: 'time' }), { progress }).settlement.unlockedCars.length, 0);
  assert.equal(progress.stars.coast, 2);
  assert.deepEqual(settle(classic({ stars: 3 }), { progress }).settlement.unlockedCars, ['crimson-gt']);
  assert.equal(settle(classic({ stars: 3 }), { progress }).settlement.unlockedCars.length, 0);
});

test('a new Career best crossing 24 stars unlocks the Cyan Widebody GT once', () => {
  const progress = loadSessionProgress(['coast']);
  Object.assign(progress.stars, { coast: 2, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3, tokyo: 3, alpine: 3 });
  assert.deepEqual(settle(classic({ stars: 3 }), { progress }).settlement.unlockedCars, ['cyan-widebody-gt']);
  assert.deepEqual(settle(classic({ stars: 3 }), { progress }).settlement.unlockedCars, []);
});

test('fourth place records the run but neither unlocks nor offers the next track', () => {
  const { context, settlement } = settle(classic({ position: 4 }));
  assert.equal(settlement.next, null);
  assert.equal(context.progress.unlocked.has('neon'), false);
  assert.equal(context.progress.history.length, 1);
});

test('a slower Classic run keeps the session best even when storage forgot it', () => {
  const progress = loadSessionProgress(['coast']);
  progress.bests[recordTrackId('coast')] = 55;
  const { settlement } = settle(classic({ time: 61.5 }), { progress });
  assert.deepEqual([settlement.best, settlement.record], [55, false]);
});

test('a Classic record saves a ghost only with this race\'s own trace', () => {
  const length = RACE_TRACKS.coast.length;
  const progress = loadSessionProgress(['coast']);
  const withoutTrace = createGhostStore();
  settle(classic({ time: 70 }), { progress, ghosts: withoutTrace, trace: null });
  assert.equal(withoutTrace.classic('coast'), null, 'a record whose trace belongs to another race saves no ghost');
  const samples = Array.from({ length: 691 }, (_, i) => [i / 690 * length, 0, 0]);
  const ghosts = createGhostStore();
  settle(classic({ time: 69 }), { progress, ghosts, trace: samples });
  assert.equal(ghosts.classic('coast')?.time, 69);
});

test('a failed mode run is a retry: its time shows but is never saved as a best', () => {
  const race = classic({ success: false, time: 40 }, { mode: 'checkpoint', elapsed: 40, config: { mode: 'checkpoint' } });
  const { context, settlement } = settle(race);
  assert.deepEqual([settlement.best, settlement.record], [40, false]);
  assert.equal(context.progress.modeHistory.length, 0);
  assert.deepEqual(settlement.challengeMedals, [], 'failed attempts do not award personal medals');
});

test('a clean Time Attack awards one personal medal independently of Career medals', () => {
  const progress = loadSessionProgress(['coast']);
  const timeRace = () => classic({ success: true, collisions: 0 }, { mode: 'time', config: { mode: 'time' } });
  const first = settle(timeRace(), { progress }).settlement;
  assert.deepEqual(first.challengeMedals, ['time-clean']);
  assert.deepEqual(progress.medals, {}, 'personal medals do not change the four Career awards');
  assert.deepEqual(settle(timeRace(), { progress }).settlement.challengeMedals, [], 'an earned medal is not announced twice');
});

test('completed Stunt runs retain aerial peaks from earlier heats and award only at the end', () => {
  const progress = loadSessionProgress(['coast']);
  const stunt = { duration: 120, elapsed: 0, score: 0, heats: 0, maxCombo: 0, airTime: 0, trackId: 'coast' };
  const series = { sprintSeries: null, cup: null, stunt };
  const heat = (endReason, longestFlight, maxAerialCombo) => classic({ success: true, time: 60, score: 1000, endReason }, {
    mode: 'stunt', config: { mode: 'stunt', duration: 120 },
    styleAttack: { maxCombo: 4, airTime: longestFlight, longestFlight, maxAerialCombo },
  });
  const first = settle(heat('route', 9, 4), { progress, series }).settlement;
  assert.equal(first.intermediateStage, true);
  assert.deepEqual(first.challengeMedals, []);
  const final = settle(heat('timer', 1, 1), { progress, series }).settlement;
  assert.equal(final.intermediateStage, false);
  assert.deepEqual(final.challengeMedals, ['long-flight', 'aerial-combo']);
});

test('a Stunt timer clips the final telemetry tick to the completed heat time', () => {
  const stunt = { duration: 120, elapsed: 0, score: 0, heats: 0, maxCombo: 0, airTime: 0, trackId: 'coast' };
  const race = classic({ success: true, time: 120, score: 1000, endReason: 'timer' }, {
    mode: 'stunt', config: { mode: 'stunt', duration: 120 },
    styleAttack: { maxCombo: 0, airTime: 120.02, longestFlight: 120.02, maxAerialCombo: 0 },
  });
  const { context, settlement } = settle(race, { series: { sprintSeries: null, cup: null, stunt } });
  assert.deepEqual(settlement.challengeMedals, ['long-flight']);
  assert.equal(context.progress.challengeMedals.longestFlight, 120);
});

test('an unfinished sprint series is an intermediate stage with no individual best', () => {
  const race = classic({ time: 30 }, { mode: 'custom', config: { mode: 'custom', stages: 3 } });
  const { settlement } = settle(race, { series: { sprintSeries: createSprintSeries(3), cup: null, stunt: null } });
  assert.equal(settlement.intermediateStage, true);
  assert.deepEqual([settlement.best, settlement.record], [0, false]);
  assert.equal(settlement.series.sprintSeries.results.length, 1);
});

test('an intermediate Custom heat saves its own compatible Ghost without awarding a series best', () => {
  const race = classic({ time: 70 }, { mode: 'custom', config: { mode: 'custom', stages: 3 } });
  const ghosts = createGhostStore();
  const trace = Array.from({ length: 701 }, (_, i) => [i / 700 * 5000, 0, 0]);
  const { context, settlement } = settle(race, { ghosts, trace,
    series: { sprintSeries: createSprintSeries(3), cup: null, stunt: null } });
  assert.equal(ghosts.mode(race)?.time, 70);
  assert.equal(settlement.intermediateStage, true);
  assert.equal(settlement.record, false);
  assert.equal(context.progress.modeHistory.length, 0);
  assert.equal(context.progress.history.length, 0);
  assert.equal(context.progress.unlocked.has('neon'), false);
});

test('a stunt heat adds its time, score and air time to the running stunt total', () => {
  const stunt = { duration: 60, elapsed: 0, score: 0, heats: 0, maxCombo: 0, airTime: 0, trackId: 'coast' };
  const race = classic({ time: 20, score: 300, endReason: 'route' }, { mode: 'stunt', config: { mode: 'stunt', duration: 60 }, styleAttack: { airTime: 3, maxCombo: 4 } });
  const { settlement } = settle(race, { series: { sprintSeries: null, cup: null, stunt } });
  assert.deepEqual(settlement.series.stunt, { duration: 60, elapsed: 20, score: 300, heats: 1, maxCombo: 4, airTime: 3, trackId: 'coast' });
  assert.equal(settlement.intermediateStage, true, 'time is left, so the next heat follows');
});

test('settling the same finished race twice writes its result and rewards once', () => {
  const race = classic({ position: 1, time: 61.5, stars: 3 });
  const { context, settlement } = settle(race);
  const again = settleRace(race, context);
  assert.equal(again, settlement, 'a repeated settle returns the first settlement');
  assert.equal(context.progress.history.length, 1);
  assert.equal(loadHistory().length, 1, 'stored history holds one run');
});

test('a repeated stunt settle never counts the same heat twice', () => {
  const stunt = { duration: 60, elapsed: 0, score: 0, heats: 0, maxCombo: 0, airTime: 0, trackId: 'coast' };
  const race = classic({ time: 20, score: 300, endReason: 'route' }, { mode: 'stunt', config: { mode: 'stunt', duration: 60 }, styleAttack: { airTime: 3, maxCombo: 4 } });
  const { context } = settle(race, { series: { sprintSeries: null, cup: null, stunt } });
  settleRace(race, context);
  assert.deepEqual([stunt.heats, stunt.elapsed, stunt.score], [1, 20, 300]);
});

function drivenCircuitLap() {
  const race = createRace(CIRCUIT_ID, { mode: 'circuit', laps: 1 });
  race.phase = 'racing'; race.pickups = []; race.rings = []; race.player.x = 2.5;
  while (race.phase === 'racing' && race.elapsed < 120) stepRace(race, { throttle: true }, 1 / 60);
  assert.equal(race.phase, 'finished');
  return race;
}

// A winning finish each mode can settle: Endless ends on its fifth collision with no stars, and Circuit
// records validate real lap times, so it settles a lap actually driven on its own route.
function finishedRaceFor(mode) {
  if (mode === 'circuit') return drivenCircuitLap();
  const result = mode === 'endless' ? { distance: 12000, stars: 0, collisions: 5, endReason: 'collisions' } : {};
  return classic({ position: 1, time: 50, stars: 3, nearMisses: 40, ...result }, { mode, config: { mode } });
}

test('a Free Drive finish settles as practice: no best, record, history or Classic progress', () => {
  const race = createRace('coast', { mode: 'free' });
  race.phase = 'racing'; race.player.distance = race.length - 0.1; race.player.speed = 85;
  stepRace(race, { throttle: true }, 1 / 60);
  assert.equal(race.phase, 'finished');
  const progress = loadSessionProgress(['coast']);
  const { settlement } = settle(race, { progress });
  assert.deepEqual([settlement.best, settlement.record, settlement.next], [race.elapsed, false, null]);
  assert.equal(progress.modeHistory.length, 0);
  assert.equal(progress.history.length, 0);
});

test('no non-Classic finish touches Classic unlocks, stars, medals, bests, history or the Daily board', () => {
  const classicState = progress => {
    const { unlocked, modeHistory, ...rest } = progress, { modeHistory: stored, ...saved } = loadSessionProgress([]);
    return JSON.stringify({ unlocked: [...unlocked], ...rest, saved: { ...saved, unlocked: null } });
  };
  for (const mode of MODE_NAMES) {
    const store = new Map();
    globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
    const progress = loadSessionProgress(['coast']);
    const before = classicState(progress);
    settle(finishedRaceFor(mode), { progress });
    assert.equal(classicState(progress), before, `${mode} finish left Classic progress unchanged`);
    assert.equal(progress.modeHistory.length, 1, `${mode} finish is recorded in its own mode history`);
  }
});

test('an Event Lab finish never touches Classic progress and its records stay on this device', () => {
  const access = new Set(['coast']);
  const document = validateCourse({ version: 1, label: 'Isolation', trackId: 'coast', seed: 321, modifier: 'standard',
    objects: [{ kind: 'barrier', distance: 300, lane: 2 }] }, access);
  const race = compileCourse(createRace('coast', { mode: 'custom', rivals: 0, traffic: 'off' }), document, access);
  race.phase = 'finished';
  race.elapsed = 80;
  race.result = { position: 1, time: 80, score: 20, stars: 3, collisions: 0, nearMisses: 0, success: true };
  const progress = loadSessionProgress(['coast']);
  const classicState = () => JSON.stringify({ ...progress, unlocked: [...progress.unlocked], modeHistory: null, saved: { ...loadSessionProgress([]), unlocked: null, modeHistory: null } });
  const before = classicState();
  const { settlement } = settle(race, { progress });
  assert.equal(classicState(), before, 'Classic unlocks, stars, medals, bests, history and Daily untouched');
  assert.deepEqual([settlement.best, progress.modeHistory.at(-1).mode], [80, 'eventlab'], 'recorded locally as its own course');
  // A Custom finish next to it proves the cloud payload is not empty by accident.
  settle(classic({ time: 70 }, { mode: 'custom', config: { mode: 'custom' } }), { progress });
  const modes = bests => Object.keys(bests).map(key => JSON.parse(key)[1].mode);
  assert.ok(modes(readLocalModeBests().bests).includes('eventlab'), 'the course best is kept on this device');
  const cloud = modes(mergeModeBests(readLocalModeBests()).bests);
  assert.ok(cloud.includes('custom'), 'other modes still reach the cloud payload');
  assert.ok(!cloud.includes('eventlab'), 'Event Lab bests never reach cloud mode bests');
});

test('10C: every re-render of a finished race (pause, restart, exit, mode switch, dialog close) writes and awards once, per mode', () => {
  for (const mode of ['classic', ...MODE_NAMES]) {
    const writes = new Map(), store = new Map();
    globalThis.localStorage = { getItem: key => store.get(key) ?? null, removeItem: key => store.delete(key),
      setItem: (key, value) => { writes.set(key, (writes.get(key) ?? 0) + 1); store.set(key, value); } };
    const race = finishedRaceFor(mode);
    const { context, settlement } = settle(race, { progress: loadSessionProgress(['coast']) });
    const once = JSON.stringify([...writes]), awarded = JSON.stringify({ ...context.progress, unlocked: [...context.progress.unlocked] });
    assert.ok(writes.size > 0, `${mode} finish wrote its result`);
    for (const event of ['pause', 'restart', 'exit', 'mode switch', 'dialog close']) {
      assert.equal(settleRace(race, context), settlement, `${mode} ${event} reuses the first settlement`);
      assert.equal(JSON.stringify([...writes]), once, `${mode} ${event} writes nothing more`);
      assert.equal(JSON.stringify({ ...context.progress, unlocked: [...context.progress.unlocked] }), awarded, `${mode} ${event} awards nothing more`);
    }
  }
});

test('a Custom, Time Attack or Cup finish leaves Garage paints, achievements and the Daily board as they were', () => {
  // Paints unlock from the summed best stars; achievements are the Classic medals. Both stored and in-session.
  const daily = { id: 'daily-test-001', track: 'coast', modifier: 'gold-rings' };
  const board = progress => ({ stored: localStorage.getItem('skyline-rush-daily'), session: JSON.stringify(progress.daily) });
  const career = progress => {
    const sum = stars => Object.values(stars).reduce((a, b) => a + b, 0);
    return { paints: availablePaints(sum(loadStars())), sessionPaints: availablePaints(sum(progress.stars)),
      medals: Object.keys(loadMedals()).sort(), sessionMedals: Object.keys(progress.medals).sort() };
  };
  const control = loadSessionProgress(['coast']), start = career(control);
  settle(classic({ position: 1, time: 50, stars: 3, nearMisses: 40 }), { progress: control });
  const earned = career(control), boardBefore = board(control);
  settle(classic({ position: 1, time: 52 }, { modifier: daily.modifier }), { progress: control, daily });
  assert.equal(control.daily.at(-1).id, daily.id, 'a Classic Daily finish records to the session board');
  assert.notEqual(board(control).stored, boardBefore.stored, 'and to the stored board');
  assert.ok(earned.paints.length > start.paints.length && earned.medals.length > start.medals.length,
    'the same winning finish in Classic unlocks a paint and medals, so the check below can see a change');
  for (const mode of ['custom', 'time', 'cup']) {
    const store = new Map();
    globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
    const progress = loadSessionProgress(['coast']), before = career(progress), dailyBefore = board(progress);
    settle({ ...finishedRaceFor(mode), modifier: daily.modifier }, { progress, daily });
    assert.deepEqual(career(progress), before, `${mode} finish leaves Garage paints and achievements unchanged`);
    assert.deepEqual(board(progress), dailyBefore, `${mode} finish with a Daily modifier leaves the Daily board unchanged`);
    assert.deepEqual(progress.stars, {}, `${mode} finish earns no Classic stars`);
  }
});

test('a real Checkpoint, Gauntlet or Stunt settlement adopts its own personal medals and leaves Career untouched', () => {
  const gates = [{ passed: true, missed: false }, { passed: true, missed: false }];
  const stunt = () => ({ duration: 120, elapsed: 0, score: 0, heats: 0, maxCombo: 0, airTime: 0, trackId: 'coast' });
  const cases = [
    ['checkpoint', { checkpoint: { passed: 2, missed: 0, gates } }, ['checkpoint-clean']],
    ['gauntlet', { hazards: [{ passed: true, hit: false }] }, ['gauntlet-clear']],
    ['stunt', { styleAttack: { maxCombo: 0, airTime: 9, longestFlight: 9, maxAerialCombo: 3 } }, ['long-flight', 'aerial-combo']],
  ];
  for (const [mode, extra, ids] of cases) {
    const store = new Map(); // each mode starts from an empty ledger
    globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
    const progress = loadSessionProgress(['coast']);
    const race = classic({ success: true, time: 119.95, score: 100, endReason: 'timer' }, { mode, config: { mode, duration: 120 }, ...extra });
    const { settlement } = settle(race, { progress, series: { sprintSeries: null, cup: null, stunt: mode === 'stunt' ? stunt() : null } });
    assert.deepEqual(settlement.challengeMedals, ids, `${mode} awards its own medal set`);
    assert.deepEqual(Object.keys(progress.challengeMedals.awards), ids, `${mode} stores exactly that set`);
    assert.deepEqual(progress.medals, {}, `${mode} leaves the Career medals empty`);
  }
});

const trackIds = Object.keys(RACE_TRACKS);
const podium = trackId => classic({ position: 1 }, { trackId });

test('NEXT stays hidden once every track was already unlocked', () => {
  const progress = loadSessionProgress(trackIds);
  assert.equal(settle(podium('coast'), { progress }).settlement.next, null);
});

test('NEXT appears for the final unlock and hides on the last track', () => {
  const [last, beforeLast] = [trackIds.at(-1), trackIds.at(-2)];
  const progress = loadSessionProgress(trackIds.slice(0, -1));
  assert.equal(settle(podium(beforeLast), { progress }).settlement.next, last);
  assert.ok(progress.unlocked.has(last), 'the final track is unlocked by that podium');
  assert.equal(settle(podium(last), { progress }).settlement.next, null);
});

test('only the first unlock of a track earns the unlock sound', () => {
  const { context, settlement } = settle(classic({ position:2 }));
  assert.equal(settlement.unlockedTrack, true);
  const replay = settle(classic({ position:2 }), { progress:context.progress }).settlement;
  assert.equal(replay.next, 'neon');
  assert.equal(replay.unlockedTrack, false);
});

test('settlement reports only paint thresholds crossed by new Classic stars', () => {
  const progress = loadSessionProgress(['coast', 'neon']);
  progress.stars.neon = 3;
  const race = classic({ stars: 3 });
  assert.deepEqual(settle(race, { progress }).settlement.unlockedPaints, ['glacier']);
  assert.deepEqual(settle(classic({ stars: 2 }), { progress }).settlement.unlockedPaints, []);
  assert.deepEqual(settle(classic({ stars: 3 }, { mode: 'free' }), { progress }).settlement.unlockedPaints, []);
});

test('the first Classic finish reaching 18 stars awards Vantaire GT in the race settlement', () => {
  localStorage.setItem('skyline-rush-stars', JSON.stringify({
    coast: 2, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3,
  }));
  const progress = loadSessionProgress(['coast']);
  const race = classic({ stars: 3 });
  const { context, settlement } = settle(race, { progress });
  assert.equal(loadStars().coast, 3);
  assert.deepEqual(settlement.unlockedCars, ['crimson-gt']);
  assert.equal(settleRace(race, context), settlement);
  assert.deepEqual(settle(classic({ stars: 3, time: 70 }), { progress }).settlement.unlockedCars, []);
});

test('an equipped Vantaire GT on trial still earns the permanent unlock at 18 stars', () => {
  localStorage.setItem('skyline-rush-car', JSON.stringify('crimson-gt'));
  localStorage.setItem('skyline-rush-gt-trial-started-at', JSON.stringify(Date.now()));
  localStorage.setItem('skyline-rush-stars', JSON.stringify({
    coast: 2, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3,
  }));
  assert.deepEqual(settle(classic({ stars: 3 })).settlement.unlockedCars, ['crimson-gt']);
});
