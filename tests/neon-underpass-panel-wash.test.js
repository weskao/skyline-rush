import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Group, Mesh, MeshStandardMaterial, BoxGeometry } from 'three';
import { createNeonScenery } from '../src/neon-scenery.ts';
import { NEON_PIECES } from '../src/neon-scenery-plan.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
test('only the native underpass wall pool owns the finite-race panel wash', () => {
  const kit = createNeonScenery(new Scene()), root = new Group(), base = new MeshStandardMaterial();
  for (const [piece, spec] of Object.entries(NEON_PIECES)) {
    if (spec.kit !== 'landmarks') continue;
    for (let i = 0; i < spec.lods; i++) {
      const node = new Mesh(new BoxGeometry(), base); node.name = piece+'_lod'+i; root.add(node);
    }
  }
  kit.attachKit('landmarks', root);
  try {
    const get = n => kit.group.getObjectByName(n);
    const near = get('rail_segment:near'), far = get('rail_segment:far'), mat = near.material;
    assert.notEqual(mat, base);
    assert.equal(far.material, mat);
    assert.equal(get('rail_portal:near').material, base);
    assert.equal(mat.emissiveIntensity, base.emissiveIntensity);
    assert.equal(near.geometry, root.getObjectByName('rail_segment_lod0').geometry);
    assert.equal(far.geometry, root.getObjectByName('rail_segment_lod1').geometry);
    const shader = {uniforms:{},vertexShader:'void main(){\n#include <begin_vertex>\n}',fragmentShader:'void main(){\n#include <emissivemap_fragment>\n}'};
    mat.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /\.950\b/);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance/);
    const route = classicRoadRoute('neon');
    kit.update(route, 800, 'high');
    assert.equal(shader.uniforms.neonUnderpassFinite.value, 1);
    const before = Array.from(near.instanceMatrix.array);
    kit.update(route, 800, 'high', 0); // explicit seed 0 is Endless, not finite
    assert.equal(shader.uniforms.neonUnderpassFinite.value, 0);
    kit.update(route, 800, 'high');
    assert.deepEqual(Array.from(near.instanceMatrix.array), before);
    kit.update(route, 800, 'low'); assert.equal(kit.group.visible, false);
  } finally { kit.dispose(); }
});
