import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('Aurora draws exposed fir bark, not white trunks, only on the authored medium/high route', () => {
  const scene = new Scene();
  const scenery = createClassicTrackScenery(scene);
  const route = classicRoadRoute('aurora');
  const group = scenery.groups.aurora;
  const [, trunks] = group.children;
  const { material, geometry } = trunks;
  const legacy = material.color.clone();
  assert.ok(legacy.g > .25, 'legacy trunk color is pale');
  try {
    for (const [quality, finite, bark] of [
      ['low', true, false], ['medium', true, true], ['high', true, true],
      ['high', false, false], ['medium', true, true], ['low', true, false],
    ]) {
      scenery.update('aurora', route, 2460, quality, finite);
      if (bark) {
        assert.ok(material.color.g < .10 && material.color.r > material.color.b, 'reference stems are dark exposed bark');
      } else {
        assert.ok(material.color.equals(legacy), 'existing low and endless keep their palette');
      }
      assert.equal(trunks.geometry, geometry);
      assert.equal(trunks.material, material);
      assert.equal(group.children.length, 4);
    }
  } finally { scenery.dispose(); }
});
