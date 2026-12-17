import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { checkGlb, parseGlb, summarize } from '../scripts/assets/check-glb.mjs';
import { rearPortsOf } from '../src/rear-ports.ts';
import { PAINTS, paintCarModel } from '../src/appearance.ts';

test('Solar Vortex retains its livery, editable paint, four grounded wheels and working ports at both LODs', async () => {
  const entry = MODEL_MANIFEST['solar-vortex-gt'];
  assert.ok(entry);
  let triangles = 60_001;
  for (const url of [entry.url, entry.lods[0].url]) {
    const bytes = await readFile(new URL('../public/' + url, import.meta.url));
    const stats = await summarize(bytes);
    assert.deepEqual(checkGlb(stats, entry), []);
    assert.ok(stats.triangles < triangles);
    triangles = stats.triangles;
    const { scene } = await parseGlb(bytes);
    const body = scene.getObjectByName('body');
    assert.ok(body.material.map && body.geometry.attributes.uv);
    for (const paint of Object.values(PAINTS)) {
      paintCarModel(scene, paint);
      assert.equal('#' + body.material.color.getHexString(), paint.paint);
      assert.equal(body.material.roughness, paint.roughness);
      const shader = { fragmentShader: "#include <map_fragment>" };
      body.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader, /solarMask/, "repaint the gold without tinting glass and carbon");
      assert.equal(shader.fragmentShader.split("solarMask =").length, 2, "install once across paint changes");
    }
    scene.updateMatrixWorld(true);
    for (const corner of ['fl','fr','rl','rr']) {
      const tire = scene.getObjectByName('wheel_' + corner + '_tire');
      const box = new Box3().setFromObject(tire, true);
      assert.ok(Math.abs(box.min.y) < .006, corner + ' touches the road');
      assert.ok(box.max.y > .75);
    }
    assert.equal(rearPortsOf(scene).length, 4);
    for (let i = 1; i <= 4; i++) {
      const port = scene.getObjectByName('nozzle_rear_0' + i);
      assert.ok(port.children.length && port.position.z > 2.1);
      assert.ok(scene.getObjectByName('lift_fan_0' + i).children.length);
    }
  }
});
