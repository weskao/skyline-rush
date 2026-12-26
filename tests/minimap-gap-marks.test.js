import test from 'node:test';
import assert from 'node:assert/strict';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { COURSE_RUNTIMES } from '../src/course-runtimes.ts';
import { createCourseRouteProjection } from '../src/course-route-map.ts';
import { routeMarker } from '../src/route-map.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';

// Minimal SVG DOM: createRouteMap only needs element creation, attributes and append.
class FakeNode {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; this.textContent = ''; }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return key in this.attrs ? this.attrs[key] : null; }
  append(...nodes) { this.children.push(...nodes); }
  get firstChild() { return this.children[0] ?? null; }
  remove() {}
  find(cls) { return this.children.filter(n => (n.attrs.class ?? '').split(' ').includes(cls)); }
}
async function withFakeDom(run) {
  const original = globalThis.document;
  globalThis.document = { createElementNS: (_ns, tag) => new FakeNode(tag) };
  try { return await run(); } finally { globalThis.document = original; }
}
const subpaths = d => d.split('M').slice(1).map(part => part.trim().split(/ L ?/).map(p => p.trim().split(',').map(Number)));
const near = (actual, expected, label) => {
  assert.ok(Math.abs(actual[0] - expected.x) < .011 && Math.abs(actual[1] - expected.y) < .011,
    `${label}: ${actual} vs ${expected.x.toFixed(2)},${expected.y.toFixed(2)}`);
};

// The physics' own gap data: classic `type: 'gap'` sections (Sky Spiral's come from SKY_JUMPS)
// and each course runtime's `noRoad` spans. Never a second table.
const classicGaps = id => RACE_TRACKS[id].sections.filter(s => s.type === 'gap').map(s => [s.from, s.to]);
const courseGaps = id => Object.entries(COURSE_RUNTIMES[id].spec.noRoad).flatMap(([edge, spans]) => spans.map(([from, to]) => ({ edge, from, to })));
const MAP_IDS = [...Object.keys(RACE_TRACKS), ...Object.keys(UPCOMING_TRACKS)];
const gapCount = id => RACE_TRACKS[id] ? classicGaps(id).length : COURSE_RUNTIMES[id] ? courseGaps(id).length : 0;

test('inventory: Canyon, Sky Spiral, Skyfall and Dune are the tracks whose road has a gap', () => {
  assert.deepEqual(Object.fromEntries(MAP_IDS.filter(gapCount).map(id => [id, gapCount(id)])),
    { canyon: 1, spiral: 3, 'dune-tempest': 1, 'skyfall-archipelago': 3 });
});

test('every gap the physics drops the car into is a break with end caps on the minimap', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    for (const id of MAP_IDS) {
      for (const live of [false, true]) {
        const { element } = createRouteMap(id, { live });
        const mask = element.children.find(n => n.tag === 'defs')?.children.find(n => n.tag === 'mask');
        const [cut, ...extraCut] = (mask ?? element).find('route-gap-cut');
        const [dots] = element.find('route-gap-dots');
        const [caps] = element.find('route-gap-caps');
        if (!gapCount(id)) {
          assert.ok(!cut && !dots && !caps, `${id} has no gap and draws exactly as before`);
          continue;
        }
        assert.ok(cut && dots && caps && !extraCut.length, `${id} draws one cut, one dotted jump and one cap path`);
        assert.equal(dots.attrs.d, cut.attrs.d, `${id} dotted jump follows the cut`);
        const spans = subpaths(cut.attrs.d);
        assert.equal(spans.length, gapCount(id), `${id} marks every gap`);
        assert.equal(subpaths(caps.attrs.d).length, 2 * gapCount(id), `${id} caps both ends of every gap`);
        // Under every driver marker, above the road it breaks.
        const index = node => element.children.indexOf(node);
        const firstRacer = element.children.findIndex(n => 'data-racer' in n.attrs);
        if (live) assert.ok(index(caps) < firstRacer, `${id} drivers stay above the gap marks`);
        const lastRoad = Math.max(...element.children.map((n, i) => (n.attrs.class ?? '').includes('route-overview-line') ? i : -1));
        if (live) {
          const [roads] = element.find('route-road-layer');
          assert.equal(roads.attrs.mask, `url(#${mask.attrs.id})`, `${id} real mask, not background paint`);
          assert.ok(roads.find('route-overview-line').length && roads.find('route-travelled').length);
          assert.equal(mask.children[0].attrs.fill, 'white');
          assert.match(cut.attrs.style, /stroke:black/);
          assert.ok(index(roads) < index(dots) && index(dots) < index(caps), `${id} layer order`);
        } else {
          assert.ok(index(cut) > lastRoad && index(cut) < index(dots) && index(dots) < index(caps), `${id} layer order`);
        }
      }
    }
  });
});

test('concurrent live maps keep their own gap masks', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    const build = id => createRouteMap(id, { live: true }).element.find('route-road-layer')[0].attrs.mask;
    assert.notEqual(build('canyon'), build('canyon'));
    assert.notEqual(build('canyon'), build('spiral'));
  });
});

test('classic gap marks sit at the exact gap distances on the drawn route', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    for (const id of ['canyon', 'spiral']) {
      const spans = subpaths(createRouteMap(id).element.find('route-gap-cut')[0].attrs.d);
      classicGaps(id).forEach(([from, to], i) => {
        near(spans[i][0], routeMarker(id, from), `${id} gap ${i} start`);
        near(spans[i].at(-1), routeMarker(id, to), `${id} gap ${i} end`);
      });
    }
  });
});

test('course gap marks sit on the noRoad span of their own graph edge', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    for (const id of ['dune-tempest', 'skyfall-archipelago']) {
      const projection = createCourseRouteProjection(COURSE_RUNTIMES[id].spec.graph, 64);
      const at = (edge, s) => { const p = projection.marker(edge, s); return { x: p.x * 100, y: p.y * 100 }; };
      const spans = subpaths(createRouteMap(id).element.find('route-gap-cut')[0].attrs.d);
      courseGaps(id).forEach(({ edge, from, to }, i) => {
        near(spans[i][0], at(edge, from), `${id} ${edge} start`);
        near(spans[i].at(-1), at(edge, to), `${id} ${edge} end`);
      });
    }
  });
});

test('Endless and Elimination streaming maps have no gap, so draw no gap marks', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    for (const id of ['canyon', 'spiral']) {
      const { element } = createRouteMap(id, { live: true, streaming: true });
      assert.equal(element.find('route-gap-cut').length + element.find('route-gap-caps').length, 0, id);
    }
  });
});

test('gap geometry is computed once per track, not per map or frame', async () => {
  const { routeGapPaths } = await import('../src/route-map.ts');
  assert.strictEqual(routeGapPaths('canyon'), routeGapPaths('canyon'));
  assert.strictEqual(routeGapPaths('coast'), null);
});

test('nearby navigation is forward-up, uses a fixed viewport, and restores full scope', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    document.body = { dataset: { minimapScope: 'nearby' } };
    for (const id of ['coast', 'canyon', 'spiral', 'harbor-circuit', 'dune-tempest', 'skyfall-archipelago']) {
      const map = createRouteMap(id, { live: true });
      const children = [...map.element.children];
      const navigation = map.element.find('route-nearby')[0];
      const world = navigation.find('route-navigation-world')[0];
      const path = world.find('route-navigation-road')[0];
      const d = path.getAttribute('d'), start = world.getAttribute('transform');
      assert.ok(d.startsWith('M'), id);
      assert.equal(map.element.getAttribute('data-minimap-scope'), 'nearby');
      assert.equal(map.element.getAttribute('viewBox'), '0 0 112 112');
      map.updateDrivers([{ id: 'YOU', distance: 1800 }]);
      assert.notEqual(world.getAttribute('transform'), start, id);
      assert.equal(path.getAttribute('d'), d, 'finite path geometry is reused');
      assert.deepEqual(map.element.children, children, id);
      const pointer = map.element.find('route-player-pointer')[0];
      assert.equal(pointer.getAttribute('transform'), 'translate(56.00 76.00) rotate(0)');
      const you = map.element.children.find(n => n.attrs['data-racer'] === 'YOU');
      assert.equal(you.getAttribute('cx'), '56.00');
      assert.equal(you.getAttribute('cy'), '76.00');
      if (gapCount(id)) {
        assert.equal(subpaths(world.find('route-navigation-jump')[0].getAttribute('d')).length, gapCount(id), id);
        assert.equal(subpaths(world.find('route-navigation-caps')[0].getAttribute('d')).length, 2 * gapCount(id), id);
      }
      document.body.dataset.minimapScope = 'full';
      map.updateDrivers([{ id: 'YOU', distance: 1800 }]);
      assert.equal(map.element.getAttribute('viewBox'), '-6 -6 112 112');
      assert.equal(navigation.getAttribute('display'), 'none');
      document.body.dataset.minimapScope = 'nearby';
      assert.equal(createRouteMap(id).element.getAttribute('viewBox'), '0 0 100 100', 'preview remains full');
    }
    document.body.dataset.minimapScope = 'full';
    const streaming = createRouteMap('coast', { live: true, streaming: true });
    assert.equal(streaming.element.getAttribute('data-minimap-scope'), 'nearby');
    assert.equal(streaming.element.getAttribute('viewBox'), '0 0 112 112');
    const world = streaming.element.find('route-nearby')[0].find('route-navigation-world')[0];
    const path = world.find('route-navigation-road')[0];
    const initial = path.getAttribute('d');
    streaming.updateDrivers([{id:'YOU',distance:50}]);
    assert.equal(path.getAttribute('d'), initial, 'within-sector streaming geometry stays stable');
    streaming.updateDrivers([{id:'YOU',distance:150}]);
    assert.notEqual(path.getAttribute('d'), initial, 'new sector refreshes only the local window');
  });
});

test('nearby trail shares road samples, advances, and never fills the actual gap', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    document.body={dataset:{minimapScope:'nearby'}};
    const map=createRouteMap('canyon',{live:true});
    const world=map.element.find('route-nearby')[0].find('route-navigation-world')[0];
    const road=world.find('route-navigation-road')[0], trail=world.find('route-navigation-travelled')[0];
    const [from,to]=classicGaps('canyon')[0];
    const roadD=road.getAttribute('d');
    assert.equal(trail.getAttribute('d'),'');
    map.updateDrivers([{id:'YOU',distance:from}]);
    const before=trail.getAttribute('d');
    assert.ok(before.startsWith('M'));
    assert.equal(before.split('M').length,2,'only first solid road span');
    map.updateDrivers([{id:'YOU',distance:to+100}]);
    assert.equal(trail.getAttribute('d').split('M').length,3,'gap remains a break');
    assert.equal(road.getAttribute('d'),roadD);
    map.updateDrivers([{id:'YOU',distance:0}]);
    assert.equal(trail.getAttribute('d'),'');
    const stream=createRouteMap('coast',{live:true,streaming:true});
    const streamTrail=stream.element.find('route-nearby')[0].find('route-navigation-world')[0].find('route-navigation-travelled')[0];
    stream.updateDrivers([{id:'YOU',distance:1500}]);
    assert.ok(streamTrail.getAttribute('d').startsWith('M'));
  });
});

test('the nearby road sits on a dark casing that breaks at every gap with it', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    document.body = { dataset: { minimapScope: 'nearby' } };
    for (const [id, streaming] of [['coast', false], ['canyon', false], ['dune-tempest', false], ['coast', true]]) {
      const map = createRouteMap(id, { live: true, streaming });
      const world = map.element.find('route-nearby')[0].find('route-navigation-world')[0];
      const casing = world.find('route-navigation-casing')[0], road = world.find('route-navigation-road')[0];
      assert.equal(world.children.indexOf(casing), 0, `${id}: casing is painted first`);
      for (const distance of [50, 1800]) {
        map.updateDrivers([{ id: 'YOU', distance }]);
        assert.equal(casing.getAttribute('d'), road.getAttribute('d'), `${id} at ${distance} m`);
      }
    }
  });
});

test('Tokyo finite maps show both shortcut roads, both charge zones and the tower', async () => {
  const { createRouteMap } = await import('../src/route-map.ts');
  await withFakeDom(() => {
    for (const live of [false, true]) {
      const map = createRouteMap('tokyo', { live }).element;
      const group = map.find('route-tokyo-features')[0];
      assert.deepEqual(group.find('route-tokyo-shortcut').map(n => n.attrs['data-branch']), ['A', 'B']);
      assert.equal(group.find('route-tokyo-charge').length, 2);
      assert.equal(group.find('route-tokyo-tower').length, 1);
      if (live) {
        const nearby = map.find('route-nearby')[0].find('route-navigation-world')[0];
        assert.equal(nearby.find('route-tokyo-features')[0].find('route-tokyo-shortcut').length, 2);
      }
    }
    assert.equal(createRouteMap('tokyo', { live: true, streaming: true }).element.find('route-tokyo-features').length, 0);
  });
});

test('Tokyo records the chosen trail across a rejoin and clears it for a new race', async () => {
  const { tokyoBranchHistory, tokyoMapGeometry, branchMarker } = await import('../src/tokyo-route-map.ts');
  const history = tokyoBranchHistory();
  const at = 2400;
  const shortcut = branchMarker('A',at), main = routeMarker('tokyo',at);
  assert.ok(Math.hypot(shortcut.x-main.x,shortcut.y-main.y)>1);
  assert.equal(history(at,'A')('main-A'),0);
  const after = history(3200);
  assert.equal(after('A'),3200);
  assert.equal(after('main-A'),0);
  history(0);
  assert.equal(history(at)('main-A'),at);
  assert.equal(history(at)('A'),0);
  for (const scope of [true,false]) assert.equal(tokyoMapGeometry(scope),tokyoMapGeometry(scope));
});
