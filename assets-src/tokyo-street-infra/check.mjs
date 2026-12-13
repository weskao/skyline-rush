import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { Box3 } from 'three';
import { checkGlb, glbJson, parseGlb, summarize } from '../../scripts/assets/check-glb.mjs';

const lenses = ['signal_mast_red', 'signal_mast_amber', 'signal_mast_green', 'signal_mast_stop', 'signal_mast_walk',
  'ped_signal_stop', 'ped_signal_walk'];
const names = ['signal_mast', 'ped_signal', 'curve_mirror', 'utility_pole', 'bus_shelter', 'bus_stop_sign',
  'utility_box', 'guardrail_w', 'corner_drain_guard', 'tactile_pad', 'kerb_return_ahead', 'kerb_return_behind', ...lenses];
const entry = { nodes: names, materials: ['Street structure', 'Cyan signage', 'Amber fixtures', 'Signal green',
  'Signal amber', 'Signal red'], budgets: { triangles: 6000, bytes: 120000, textureMaxPx: 0 } };
const source = new URL('./tokyo-street-infra.blend', import.meta.url);
const asset = new URL('../../public/models/tokyo-street-infra/tokyo-street-infra.glb', import.meta.url);
const record = new URL('./bounds.json', import.meta.url);
const buffer = readFileSync(asset);
const json = glbJson(buffer);
const summary = await summarize(buffer);
assert.deepEqual(checkGlb(summary, entry), []);
assert.ok(json.extensionsRequired.includes('EXT_meshopt_compression'));
assert.ok(json.bufferViews.some(view => view.extensions?.EXT_meshopt_compression));
assert.equal(summary.animationNames.length, 0);
assert.equal(json.cameras?.length ?? 0, 0);
assert.equal(json.extensions?.KHR_lights_punctual?.lights.length ?? 0, 0);
const { scene } = await parseGlb(buffer);
assert.deepEqual(scene.children.map(node => node.name).sort(), [...names].sort());
const rounded = values => values.map(value => Number(value.toFixed(4)) + 0);
const nodes = Object.fromEntries(names.map(name => {
  const node = scene.getObjectByName(name);
  assert.deepEqual(node.position.toArray(), [0, 0, 0], name);
  assert.deepEqual(node.scale.toArray(), [1, 1, 1], name);
  assert.deepEqual(node.quaternion.toArray(), [0, 0, 0, 1], name);
  const { min, max } = new Box3().setFromObject(node, true);
  // A lens hangs in its housing's frame; every other piece stands on its origin.
  const grounded = lenses.includes(name) ? min.y > 2 : Math.abs(min.y) < 0.001 && max.y > 0.01;
  assert.ok(grounded && max.x > min.x && max.z > min.z, name);
  let triangles = 0;
  let draws = 0;
  node.traverse(mesh => {
    if (!mesh.isMesh) return;
    const { index, attributes } = mesh.geometry;
    assert.ok(attributes.position.array.every(Number.isFinite), name);
    assert.ok(attributes.normal.array.every(Number.isFinite), name);
    triangles += (index?.count ?? attributes.position.count) / 3;
    draws++;
  });
  assert.ok(triangles > 0 && Number.isInteger(triangles), name);
  return [name, { min: rounded(min.toArray()), max: rounded(max.toArray()), triangles, draws }];
}));
assert.equal(Object.values(nodes).reduce((sum, node) => sum + node.triangles, 0), summary.triangles);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const measured = {
  units: 'metres', axes: 'glTF Y-up, front +Z', pivot: 'ground centre',
  sourceSha256: sha256(readFileSync(source)), glbSha256: sha256(buffer),
  bytes: summary.bytes, triangles: summary.triangles, draws: summary.draws,
  materials: summary.usedMaterials, budgets: entry.budgets, nodes,
};
if (process.argv.includes('--record')) writeFileSync(record, JSON.stringify(measured, null, 2) + '\n');
else assert.deepEqual(measured, JSON.parse(readFileSync(record)));
console.log(`Meshopt round trip passed: ${measured.triangles} triangles, ${measured.bytes} bytes, ${measured.draws} draws.`);
