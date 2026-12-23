import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoadSafeFeedback, gaugeLaneOffset, pickPeripheralSlot } from '../src/race-feedback-placement.ts';
import { refreshFoldableViewport } from '../src/foldable-viewport.ts';

const rect = (left, top, right, bottom) => ({ left, top, right, bottom });
const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const box = (slot, width, height) => ({ left: slot.left, right: slot.left + width, top: slot.top, bottom: slot.top + height });

test('a phone portrait reward cannot obscure the forward road', () => {
  const slot = pickPeripheralSlot({ width: 390, height: 844 }, { width: 112, height: 28 }, [rect(0, 0, 390, 110)]);
  assert.ok(slot);
  assert.equal(intersects(box(slot, 112, 28), rect(126.75, 168.8, 263.25, 607.68)), false);
});
test('occupied left HUD sends reward to the right edge', () => {
  const slot = pickPeripheralSlot({ width: 844, height: 390 }, { width: 150, height: 26 }, [rect(0, 0, 220, 390)]);
  assert.ok(slot);
  assert.ok(slot.left > 600);
});
test('simulated fold hinge and steering controls stay clear', () => {
  const hinge = rect(410, 0, 434, 390), control = rect(0, 330, 170, 390);
  const slot = pickPeripheralSlot({ width: 844, height: 390 }, { width: 150, height: 26 }, [hinge, control]);
  assert.ok(slot);
  assert.equal(intersects(box(slot, 150, 26), hinge), false);
  assert.equal(intersects(box(slot, 150, 26), control), false);
});
test('a completely blocked edge returns no central fallback', () => {
  assert.equal(pickPeripheralSlot({ width: 390, height: 844 }, { width: 110, height: 26 },
    [rect(0, 0, 130, 844), rect(260, 0, 390, 844)]), null);
});
test('blocked edge columns fall back to a free gap beside an edge widget, still off the road', () => {
  // 568x320 short landscape after an impact: position/speed stats fill the left edge, flight telemetry and touch buttons the right.
  const obstacles = [rect(12, 27, 177, 56), rect(24, 70, 110, 167), rect(23, 176, 123, 208), rect(20, 176, 234, 320),
    rect(221, 19, 556, 63), rect(412, 64, 552, 94), rect(349, 101, 545, 172), rect(432, 190, 544, 302)];
  const slot = pickPeripheralSlot({ width: 568, height: 320 }, { width: 60, height: 30 }, obstacles, { preferred: 'right', targetY: 156 });
  assert.ok(slot);
  const chip = box(slot, 60, 30);
  assert.equal(intersects(chip, rect(184.6, 64, 383.4, 230.4)), false, 'road');
  for (const block of obstacles) assert.equal(intersects(chip, block), false, JSON.stringify(block));
});
test('a portrait collision chip with every edge column taken docks in the sky band above the road (opt-in)', () => {
  // 390x844 competitive, en: POSITION + three-row leaderboard on top, gauges, thumb pad, mode chip and buttons below the road.
  const obstacles = [rect(12, 26, 42, 56), rect(75, 19, 378, 63), rect(234, 70, 374, 100), rect(23, 102, 114, 212), rect(23, 70, 224, 95),
    rect(262, 102, 367, 144), rect(317, 270, 376, 342), rect(23, 546, 147, 664), rect(228, 628, 378, 658), rect(170, 508, 367, 624),
    rect(20, 464, 145, 844), rect(232, 686, 366, 820)];
  const size = { width: 121, height: 25 }, road = rect(126.75, 168.8, 263.25, 607.68);
  assert.equal(pickPeripheralSlot({ width: 390, height: 844 }, size, obstacles), null, 'still no central fallback by default');
  const slot = pickPeripheralSlot({ width: 390, height: 844 }, size, obstacles, { sky: true });
  assert.ok(slot);
  const chip = box(slot, size.width, size.height);
  assert.ok(chip.bottom <= road.top, 'above the road');
  for (const block of obstacles) assert.equal(intersects(chip, block), false, JSON.stringify(block));
});

test('a split viewport reserves the scene in its actual pane and still has peripheral slots', () => {
  const viewport = { width: 844, height: 390 };
  const size = { width: 180, height: 26 };
  const road = rect(567, 78, 711, 281);
  const occupiedEdges = [rect(0, 0, 214, 390), rect(734, 0, 844, 390)];
  const segments = [
    { left: 0, top: 0, width: 410, height: 390 },
    { left: 434, top: 0, width: 410, height: 390 },
  ];
  const slot = pickPeripheralSlot(viewport, size, occupiedEdges, { preferred: 'left', segments, road });
  assert.ok(slot);
  assert.ok(slot.left > 214 && slot.left + size.width <= 410);
  assert.equal(intersects(box(slot, size.width, size.height), road), false);
});

test('a left navigation dock does not borrow the opposite half or lower touch lane', () => {
  const viewport = { width: 844, height: 390 };
  const size = { width: 80, height: 104 };
  const options = { onlySide: 'left', maxBottom: 250, targetY: 150 };
  const rank = rect(40, 82, 116, 172);
  const leaders = rect(150, 82, 260, 130);
  const brake = rect(24, 280, 82, 337);
  const button = rect(94, 244, 152, 302);
  const slot = pickPeripheralSlot(viewport, size, [rank, leaders, brake, button], options);
  assert.ok(slot);
  const map = box(slot, size.width, size.height);
  assert.ok(map.right < viewport.width / 2 && map.bottom <= 250);
  for (const block of [rank, leaders, brake, button]) assert.equal(intersects(map, block), false);
  assert.equal(pickPeripheralSlot(viewport, size, [rect(0, 0, 273, 250)], options), null);
});

test('the speedometer yields vertically to a personalized button, without crossing its pane', () => {
  const gauge = rect(20, 210, 160, 292);
  const leftPane = rect(0, 12, 410, 378);
  const button = rect(32, 262, 80, 310);
  assert.deepEqual(gaugeLaneOffset(gauge, [button], [], leftPane), { x: 0, y: -36 });
  assert.deepEqual(gaugeLaneOffset(gauge, [rect(360, 240, 404, 300)], [], leftPane), { x: 0, y: 0 });
  assert.deepEqual(gaugeLaneOffset(gauge, [button], [rect(0, 12, 410, 260)], rect(0, 12, 410, 315)), { x: 0, y: 0 });
});


test('a packed vertical rail moves the speedometer into the next column without crossing its pane', () => {
  const gauge = rect(40, 155, 140, 210);
  const buttons = [rect(61, 153, 119, 212), rect(61, 224, 119, 282), rect(131, 224, 189, 282), rect(24, 315, 138, 372)];
  const obstacles = [rect(40, 82, 116, 172), rect(150, 82, 260, 130), rect(12, 16, 50, 54)];
  assert.deepEqual(gaugeLaneOffset(gauge, buttons, obstacles, rect(8, 8, 414, 382)), { x: 84, y: 0 });
  assert.deepEqual(gaugeLaneOffset(gauge, buttons, [...obstacles, rect(8, 8, 185, 152)], rect(8, 8, 185, 382)), { x: 0, y: 0 });
});

test('an aligned column beats the screen edge and a wider gap keeps its air', () => {
  const viewport = { width: 1440, height: 900 }, size = { width: 176, height: 30 };
  const rank = rect(40, 106, 191, 249), board = rect(213, 106, 429, 264), right = rect(1126, 98, 1440, 360), road = { preferred: 'right', targetY: 211 };
  const edge = pickPeripheralSlot(viewport, size, [rank, board, right], road);
  assert.equal(edge.left, 12, 'without align the chip hugs the screen edge');
  const aligned = pickPeripheralSlot(viewport, size, [rank, board, right], { ...road, align: 40, gap: 8 });
  assert.equal(aligned.left, 40);
  assert.ok(aligned.top - rank.bottom >= 8 && aligned.top - board.bottom >= 8);
});

test('the classic landscape map keeps its layout dock while pre-start CSS hides its paint', t => {
  const body = {
    dataset: { phase: 'countdown', raceMode: 'classic', hudMode: 'competitive' }, prestart: true, excluded: false,
    matches: () => body.excluded, hasAttribute: name => name === 'data-race-prestart' && body.prestart,
    append() {}, style: { setProperty() {}, removeProperty() {} },
  };
  const map = {
    id: 'race-route-map', dataset: {}, style: { visibility: 'hidden', display: 'block' }, hidden: false,
    matches: () => false, closest: () => null,
    getClientRects: () => map.style.display === 'none' ? [] : [map.getBoundingClientRect()],
    getBoundingClientRect: () => rect(660, 20, 840, 100),
  };
  const window = { innerWidth: 844, innerHeight: 390, addEventListener() {}, removeEventListener() {} };
  const globals = {
    window, innerWidth: 844, innerHeight: 390,
    matchMedia: query => ({ matches: query.includes('pointer: coarse') }),
    getComputedStyle: el => ({ ...el.style, getPropertyValue: () => body.dataset.hudMode === 'hybrid' ? '1' : '' }),
    MutationObserver: class { observe() {} disconnect() {} },
    document: { body, querySelectorAll: () => [map], querySelector: () => null, getElementById: () => null,
      createElement: () => ({ style: {} }) },
  };
  const saved = Object.entries(globals).map(([key, value]) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    return [key, descriptor];
  });
  t.after(() => {
    delete window.viewport;
    refreshFoldableViewport();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const chip = () => ({ dataset: {}, hidden: true });
  const { refresh } = createRoadSafeFeedback(chip(), chip());
  assert.equal(map.dataset.referenceDock, 'right', 'retain layout for a paint-hidden countdown map');

  map.hidden = true; refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'HTML-hidden map has no dock');
  map.hidden = false; map.style.display = 'none'; refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'display:none map has no dock');
  map.style.display = 'block'; body.excluded = true; refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'a map hidden by HUD settings has no dock');
  body.excluded = false; body.dataset.hudMode = 'hybrid'; refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'color cockpit owns its independent layout');
  body.dataset.hudMode = 'competitive';
  window.viewport = { segments: [
    { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
  ] };
  refreshFoldableViewport(); refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'the fold layout keeps its own dock');
  delete window.viewport; refreshFoldableViewport();

  body.prestart = false; body.dataset.phase = 'racing'; map.style.visibility = 'visible'; refresh();
  assert.equal(map.dataset.referenceDock, 'right', 'retain the same dock at GO');
  map.style.visibility = 'hidden'; refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'arbitrary race-time paint hiding is not pre-start');
  body.prestart = true; body.dataset.phase = 'paused'; refresh();
  assert.equal(map.dataset.referenceDock, undefined, 'pause retains its separate dock policy');
});
