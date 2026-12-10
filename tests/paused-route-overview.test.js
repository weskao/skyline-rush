import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preparePausedRouteOverview } from '../src/route-map-preview.ts';

function fixture(streaming = false) {
  const attributes = new Map([['viewBox', '0 0 112 112'], ['data-minimap-scope', 'nearby']]);
  if (streaming) attributes.set('data-streaming', 'true');
  const nodes = ['route-overview-line', 'route-travelled', 'route-driver', 'route-player-pointer', 'route-nearby', 'route-navigation-travelled'];
  const svg = { hasAttribute: key => attributes.has(key), removeAttribute: key => attributes.delete(key),
    setAttribute: (key, value) => attributes.set(key, value),
    querySelectorAll: selector => nodes.filter(node => selector.split(', ').includes('.' + node)).map(node => ({ remove: () => nodes.splice(nodes.indexOf(node), 1) })) };
  return { attributes, nodes, svg };
}
test('paused finite overview removes the nearby layer and driver markers', () => {
  const f = fixture();
  preparePausedRouteOverview(f.svg);
  assert.equal(f.attributes.get('viewBox'), '0 0 100 100');
  assert.equal(f.attributes.has('data-minimap-scope'), false);
  assert.deepEqual(f.nodes, ['route-overview-line']);
});
test('paused streaming overview keeps its local road geometry and viewport, not live markers', () => {
  const f = fixture(true);
  preparePausedRouteOverview(f.svg);
  assert.equal(f.attributes.get('viewBox'), '0 0 112 112');
  assert.equal(f.attributes.get('data-minimap-scope'), 'nearby');
  assert.ok(f.nodes.includes('route-nearby'));
  assert.ok(!f.nodes.includes('route-player-pointer'));
  assert.ok(!f.nodes.includes('route-navigation-travelled'));
});
