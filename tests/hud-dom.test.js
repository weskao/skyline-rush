import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTextIfChanged, setHiddenIfChanged, createAnimationGate, createAnimationBatch, setTransformIfChanged, createSpeedReadoutUpdater, createSpeedTickUpdater, createNitroSegmentUpdater } from '../src/hud-dom.ts';

// A DOM-like setter is enough to prove that high-frequency HUD updates do not
// reassign properties when their displayed value is already current.
function observed(initial) {
  let value = initial;
  let writes = 0;
  return {
    get value() { return value; },
    get writes() { return writes; },
    get textContent() { return value; },
    set textContent(next) { writes++; value = next; },
  };
}

test('steady HUD text writes are idempotent; locale/value changes still render', () => {
  const node = observed('RACING');
  setTextIfChanged(node, 'RACING');
  assert.equal(node.writes, 0);
  setTextIfChanged(node, '比賽中');
  assert.equal(node.value, '比賽中');
  assert.equal(node.writes, 1);
  setTextIfChanged(node, '比賽中');
  assert.equal(node.writes, 1);
});

test('steady HUD visibility does not thrash the DOM', () => {
  let hidden = true, writes = 0;
  const node = {
    get hidden() { return hidden; },
    set hidden(next) { hidden = next; writes++; },
  };
  setHiddenIfChanged(node, true);
  assert.equal(writes, 0);
  setHiddenIfChanged(node, false);
  assert.equal(writes, 1);
  setHiddenIfChanged(node, false);
  assert.equal(writes, 1);
});

test('callout gate cancels only its own animation and never queries computed animation state', () => {
  let reads = 0, cancelled = 0, unrelated = 0;
  const owned = { cancel: () => cancelled++ };
  const node = { animate: () => owned, getAnimations: () => { reads++; return [owned, { cancel: () => unrelated++ }]; } };
  const gate = createAnimationGate(node);
  for (let frame = 0; frame < 100; frame++) gate.cancel();
  assert.equal(reads, 0);
  assert.equal(gate.animate([{ opacity: 0 }, { opacity: 1 }], 100), owned);
  for (let frame = 0; frame < 100; frame++) gate.cancel();
  assert.equal(reads, 0, 'cancel owned animation without a style flush');
  assert.equal(cancelled, 1);
  assert.equal(unrelated, 0);
  gate.animate([{ opacity: 0 }, { opacity: 1 }], 100);
  gate.animate([{ opacity: 1 }, { opacity: 0 }], 100);
  assert.equal(cancelled, 2, 'replacement releases the previous animation');
  gate.cancel();
  assert.equal(cancelled, 3);
});

test('an unchanged HUD attribute is not rewritten: a same-value setAttribute still queues a mutation record', async () => {
  const { setAttributeIfChanged } = await import('../src/hud-dom.ts');
  const attributes = new Map();
  let writes = 0;
  const node = { getAttribute: name => attributes.get(name) ?? null, setAttribute: (name, value) => { writes++; attributes.set(name, value); } };
  setAttributeIfChanged(node, 'aria-pressed', 'false');
  setAttributeIfChanged(node, 'aria-pressed', 'false');
  assert.equal(writes, 1);
  setAttributeIfChanged(node, 'aria-pressed', 'true');
  assert.equal(writes, 2);
  assert.equal(attributes.get('aria-pressed'), 'true');
});

test('rank animations cancel only their own recorded animations without scanning the DOM on idle ticks', () => {
  const hud = readFileSync(new URL('../src/race-hud.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(hud, /\.getAnimations\(/);
  assert.match(hud, /leaderboardMotion\.cancel\(\);\s+ui\.leaderboard!\.innerHTML/);
  const batch = createAnimationBatch();
  let cancels = 0;
  const row = { animate: () => ({ cancel: () => cancels++ }) };
  for (let i = 0; i < 100; i++) batch.cancel();
  assert.equal(cancels, 0);
  batch.animate(row, [{ opacity: 0 }, { opacity: 1 }], 100);
  batch.animate(row, [{ opacity: 1 }, { opacity: 0 }], 100);
  for (let i = 0; i < 100; i++) batch.cancel();
  assert.equal(cancels, 2);
  batch.animate(row, [{ opacity: 0 }, { opacity: 1 }], 100);
  batch.cancel();
  assert.equal(cancels, 3);
});

test('stationary gauges do not rewrite transforms and changing telemetry remains exact', () => {
  let value = '', writes = 0;
  const node = { style: { get transform() { return value; }, set transform(next) { writes++; value = next; } } };
  for (let i = 0; i < 100; i++) setTransformIfChanged(node, 'scaleX(0.5)');
  assert.equal(writes, 1);
  setTransformIfChanged(node, 'scaleX(0.75)');
  assert.equal(value, 'scaleX(0.75)');
  assert.equal(writes, 2);
  setTransformIfChanged(node, 'scaleX(0)');
  assert.equal(value, 'scaleX(0)');
  assert.equal(writes, 3);
  const hud = readFileSync(new URL('../src/race-hud.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(hud, /\.style\.transform\s*=/);
});

test('CSSOM precision and calc normalization do not defeat transform caching; external writes invalidate the cache', () => {
  for (const [requested, serialized] of [
    ['scaleX(0.123456789)', 'scaleX(0.123457)'],
    ['rotate(-12.123456789deg)', 'rotate(-12.1235deg)'],
    ['translate(calc(20.32123123px - 50%), calc(50px - 50%))', 'translate(calc(-50% + 20.3212px), calc(-50% + 50px))'],
  ]) {
    let value = '', writes = 0;
    const node = { style: { get transform() { return value; }, set transform(next) { writes++; value = next === requested ? serialized : next; } } };
    for (let i = 0; i < 100; i++) setTransformIfChanged(node, requested);
    assert.equal(writes, 1);
    value = 'none';
    setTransformIfChanged(node, requested);
    assert.equal(writes, 2);
    assert.equal(value, serialized);
  }
});

test('the shared speed readout keeps the real number and clamps only the needle sweep', () => {
  const number = observed('0');
  const needle = { style: { transform: '' } };
  const update = createSpeedReadoutUpdater(number, needle, 100);
  update(287 / 3.6);
  assert.equal(number.value, '287');
  assert.notEqual(needle.style.transform, 'rotate(-96deg)');
  update(287 / 3.6);
  assert.equal(number.writes, 1);
  update(120);
  assert.equal(number.value, '432');
  assert.equal(needle.style.transform, 'rotate(96deg)');
});

test('speed ticks only update the changed range and retain the exact original threshold', () => {
  let writes = 0;
  const ticks = Array.from({ length: 24 }, () => ({
    active: false,
    classList: { toggle(name, active) { assert.equal(name, 'active'); this.owner.active = active; writes++; } },
  }));
  ticks.forEach(tick => { tick.classList.owner = tick; });
  const update = createSpeedTickUpdater(ticks);
  update(0);
  writes = 0;
  for (let i = 0; i < 100; i++) update(0);
  assert.equal(writes, 0);
  update(51);
  assert.equal(writes, 12);
  update(52);
  assert.equal(writes, 13);
  update(51);
  assert.equal(writes, 14);
  update(0);
  assert.equal(writes, 26);
  for (const speed of [-1, 0, 0.000001, ...Array.from({length:24}, (_, i) => i / 24 * 102).flatMap(v => [v - 1e-9, v, v + 1e-9]), 102, 120, NaN, Infinity, 0]) {
    update(speed);
    assert.deepEqual(ticks.map(tick => tick.active), ticks.map((_, i) => i / 24 < speed / 102));
  }
});

test('nitro refill owns one animation per segment, cancels when motion is disabled and preserves fill', () => {
  let starts = 0, cancels = 0, active = false;
  const node = { firstElementChild: { style: { transform: '' } },
    classList: { toggle(name, value) { assert.equal(name, 'is-full'); active = value; } },
    animate() { starts++; return { cancel() { cancels++; } }; } };
  const update = createNitroSegmentUpdater(node);
  update(1, true, true);
  assert.equal(starts, 1);
  update(0.6, false, true);
  update(1, true, true);
  assert.equal(starts, 2);
  assert.equal(cancels, 1, 'refill replaces the prior animation');
  for (let i = 0; i < 100; i++) update(1, false, false);
  assert.equal(cancels, 2, 'calm/pause cancels exactly once');
  update(0.5, false, false);
  assert.equal(active, false);
  assert.equal(node.firstElementChild.style.transform, 'scaleX(0.5)');
  update(1, true, false);
  assert.equal(starts, 2);
  assert.equal(active, true);
  assert.equal(node.firstElementChild.style.transform, 'scaleX(1)');
  update(1, false, true);
  assert.equal(starts, 2, 'returning to motion does not replay a refill');
});

test('drift preview shows only the unbanked part of the next tier', async () => {
  const { pendingDriftNitro } = await import('../src/drive-rules.ts');
  assert.equal(pendingDriftNitro(null), 0);
  assert.equal(pendingDriftNitro({ time: .3, nitro: 0 }), .1);
  assert.equal(pendingDriftNitro({ time: .6, nitro: .1 }), .12);
  assert.ok(Math.abs(pendingDriftNitro({ time: 1.2, nitro: .22 }) - .13) < 1e-9);
  assert.equal(pendingDriftNitro({ time: 2, nitro: .35 }), 0);
});

test('drift targets cross segments, clear on cancellation and convert overflow to fuel', async () => {
  const { setDriftPreview } = await import('../src/hud-dom.ts');
  const { fuelAfterNitro } = await import('../src/ring-layout.ts');
  let width = '';
  const rail = { style: { getPropertyValue: () => width, setProperty: (_, value) => { width = value; } } };
  setDriftPreview(rail, .95, .1);
  assert.equal(width, '100%');
  setDriftPreview(rail, -.05, .1);
  assert.equal(width, '5%');
  setDriftPreview(rail, -.05, 0);
  assert.equal(width, '');
  setDriftPreview(rail, 1, .1);
  assert.equal(width, '');
  assert.equal(fuelAfterNitro(60, 2, .1), 62);
  assert.equal(fuelAfterNitro(60, 3, .1), 63.2);
  assert.equal(fuelAfterNitro(99, 3, .1), 100);
});
