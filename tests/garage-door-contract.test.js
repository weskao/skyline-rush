import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Mesh } from 'three';
import { CARS, hasDoors } from '../src/car-catalog.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';
import { GARAGE_DOOR_MODELS } from '../src/roadster-doors.ts';
import { parseGlb } from '../scripts/assets/check-glb.mjs';

for (const [id, car] of Object.entries(CARS)) {
  const manifest = MODEL_MANIFEST[car.model];
  for (const url of [manifest.url, ...manifest.lods.map(lod => lod.url)]) {
    test(`Garage doors open and close on ${url}`, async () => {
      assert.ok(hasDoors(id), `${id} must expose the Garage door switch`);
      const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
      const body = scene.getObjectByName('body');
      assert.ok(body instanceof Mesh);
      addPlayerCarTrim(scene, car.model);
      const root = body.parent;
      const roadster = car.model === 'roadster2';
      const profile = GARAGE_DOOR_MODELS.get(car.model);
      assert.ok(profile?.fit.style, `${id} must declare its own opening style`);
      const preview = profile.create();
      const original = body.geometry;
      const handles = roadster ? [] : ['l', 'r'].map(side => {
        const handle = root.getObjectByName(`door_handle_${side}`);
        assert.ok(handle instanceof Mesh, `${id} must ship a door handle on side ${side}`);
        return handle;
      });
      const handlePositions = handles.map(handle => handle.position.clone());
      try {
        preview.update(root, profile.meshes.map(name => root.getObjectByName(name)).filter(node => node instanceof Mesh), 1);
        assert.notEqual(body.geometry, original);
        assert.equal(profile.fit.hinges.length, 2);
        for (const [i, name] of profile.fit.hinges.entries()) {
          const hinge = root.getObjectByName(name);
          assert.ok(hinge?.children.some(node => node instanceof Mesh && node.geometry.attributes.position.count > 0));
          assert.ok(hinge.quaternion.angleTo(hinge.quaternion.clone().identity()) > 0.1);
          if (handles[i]) assert.equal(handles[i].parent, hinge);
        }
        preview.update(root, [], 0);
        assert.equal(body.geometry, original);
        handles.forEach((handle, i) => {
          assert.equal(handle.parent, root);
          assert.ok(handle.position.distanceTo(handlePositions[i]) < 1e-6);
        });
      } finally {
        preview.dispose();
      }
    });
  }
}
