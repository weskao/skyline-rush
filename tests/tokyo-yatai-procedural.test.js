// Low tier (no kit GLB) and a failed props load: the same pavement vendors as plain boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Scene } from 'three';
import { createCoastAssets } from '../src/coast-assets.ts';
import { trackPoint } from '../src/track-paths.ts';
import { clashDepth, placedSlabs, TOKYO_CLASH_TOLERANCE } from '../src/tokyo-clash.ts';
import { TOKYO_YATAI_BOXES, tokyoYataiPlan } from '../src/tokyo-yatai-plan.ts';
import { createTokyoVendorFallback, tokyoVendorFallbackPlan, tokyoVendorKit } from '../src/tokyo-yatai-procedural.ts';
import { streamedPlan } from '../src/tokyo-clearance.ts';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs } from '../src/world-tour-scenery.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const items = tokyoVendorFallbackPlan();
const stall = items.find(item => item.far);
const drawn = root => { let count = 0; root?.traverse(o => { if (o.isInstancedMesh && o.visible) count += o.count; }); return count; };
const layerOf = scene => scene.children.find(child => child.name === 'Tokyo Afterdark street vendors and props');

test('every box stand-in fits the clearance box its pose was planned with', () => {
  const kit = tokyoVendorKit();
  const nodes = new Set(items.flatMap(item => item.far ? [item.node, item.far] : [item.node]));
  for (const name of nodes) {
    const bounds = new Box3().setFromObject(kit.getObjectByName(name));
    const [minX, minY, minZ, maxX, maxY, maxZ] = TOKYO_YATAI_BOXES[name.replace(/_far$/, '')][0];
    assert.ok(bounds.min.x >= minX - .01 && bounds.min.y >= minY - .06 && bounds.min.z >= minZ - .01
      && bounds.max.x <= maxX + .01 && bounds.max.y <= maxY + .01 && bounds.max.z <= maxZ + .01, `${name} ${JSON.stringify(bounds)}`);
  }
});

test('only pavement vendors, and none stands in a prop the procedural street draws', () => {
  assert.ok(items.length > 100 && items.every(item => !item.host && tokyoYataiPlan().includes(item)), `${items.length}`);
  assert.ok(items.some(item => item.node === 'yatai_ramen') && items.some(item => item.node === 'yatai_oden'));
  const street = [];
  for (let chunk = 0; chunk <= RACE_TRACKS.tokyo.length / SCENERY_CHUNK_METRES; chunk++) {
    for (const prop of [...streamedPlan(chunk), ...detailSetPlan('tokyo', chunk, 'low', null, true)]) street.push([prop.kind, tokyoPropSlabs(prop)]);
  }
  for (const item of items) {
    const slabs = placedSlabs(item, TOKYO_YATAI_BOXES[item.node]);
    const hit = street.find(([, other]) => clashDepth(slabs, other) > TOKYO_CLASH_TOLERANCE);
    assert.equal(hit, undefined, `${item.node} at ${item.at.toFixed(0)} stands in ${hit?.[0]}`);
  }
});

test('built once outside a race, anchored to the road like the street, hidden when not needed and disposed', () => {
  const scene = new Scene(), dataset = {}, vendors = createTokyoVendorFallback(scene, dataset);
  assert.equal(vendors.update(false, stall.at, false, 'low', false, false), false);
  assert.equal(scene.children.length, 0, 'not needed: nothing is built');
  assert.equal(vendors.update(true, stall.at, false, 'low', true, false), false);
  assert.equal(scene.children.length, 0, 'never built mid-race');
  assert.equal(vendors.update(true, stall.at - 20, false, 'low', false, false), true, 'joined: the host warms the shaders');
  const layer = layerOf(scene), point = trackPoint('tokyo', stall.at - 20);
  assert.ok(layer.visible && drawn(layer) > 0);
  assert.deepEqual(layer.position.toArray(), [-point.x, -point.y, -point.z]);
  assert.equal(dataset.tokyoVendors, 'procedural');
  assert.equal(vendors.update(true, stall.at - 18, false, 'low', true, false), false);
  vendors.update(false, stall.at, false, 'high', false, false);
  assert.equal(layer.visible, false);
  assert.equal(dataset.tokyoVendors, 'off');
  vendors.dispose();
  assert.equal(scene.children.length, 0);
});

test('Low draws a shorter window than High, in few draws', () => {
  const scene = new Scene(), vendors = createTokyoVendorFallback(scene, {});
  let worstDraws = 0, low = 0, high = 0;
  for (let at = 0; at < RACE_TRACKS.tokyo.length; at += 64) {
    vendors.update(true, at, false, 'low', false, false);
    const layer = layerOf(scene);
    worstDraws = Math.max(worstDraws, layer.children.filter(mesh => mesh.visible).length);
    low += drawn(layer);
    vendors.update(true, at, false, 'high', false, false);
    high += drawn(layer);
  }
  assert.ok(low > 0 && low < high, `low ${low} high ${high}`);
  assert.ok(worstDraws <= 12, `${worstDraws} draws`);
  vendors.dispose();
});

test('the asset loader asks for the box vendors on Low and after a failed load, never beside or ahead of the kit', async () => {
  const calls = [];
  const vendors = { update: (...args) => (calls.push(args), false), dispose: () => calls.push('disposed') };
  const part = () => undefined;
  const tour = { road: { material: { color: new Color() } }, detailedLook: { attachKit: part, detachKit: part, show: part, pave: part, line: part, marks: part } };
  const scenery = { attachModel: part, detachModel: part };
  const model = { kind: 'model', instance: () => ({}), release: part };
  const lost = { kind: 'fallback', fallback: 'procedural-scenery', reason: 'network' };
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  const loader = result => createCoastAssets({ scenery, tour, vendors, cache: { load: async () => result } });
  const needed = () => calls.at(-1)[0];

  const good = loader(model);
  good.update('tokyo', 'low', false, 'track', false, undefined, 1500);
  assert.deepEqual(calls.at(-1).slice(0, 5), [true, 1500, false, 'low', false]);
  good.update('coast', 'low', false);
  assert.equal(needed(), false);
  good.update('tokyo', 'high', false);
  assert.equal(needed(), false, 'a loading kit is waited for');
  await tick();
  good.update('tokyo', 'high', false);
  assert.equal(needed(), false, 'the kit props are drawn');
  good.dispose();
  assert.equal(calls.at(-1), 'disposed');

  const failed = loader(lost);
  failed.update('tokyo', 'high', false);
  await tick();
  failed.update('tokyo', 'high', false, 'track', false, undefined, 10, 7);
  assert.deepEqual(calls.at(-1).slice(0, 3), [true, 10, true]);
  failed.dispose();
});
