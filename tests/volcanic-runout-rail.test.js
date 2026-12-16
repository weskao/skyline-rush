import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Scene } from 'three';
import { createVolcanicCrownRaceScene } from '../src/volcanic-crown-race-scene.ts';

test('Volcanic finish rails keep the existing barrier but read as subdued warm metal', () => {
  const made = createVolcanicCrownRaceScene(new Scene());
  try {
    const runout = made.group.getObjectByName('road-runout');
    const rails = runout.children.filter(part => part.name === 'road-runout-rail');
    assert.equal(rails.length, 2);
    assert.equal(rails[0].material, rails[1].material);
    assert.equal(rails[0].material.isMeshBasicMaterial, true);
    assert.deepEqual(rails.map(part => [part.geometry.parameters.width, part.geometry.parameters.height]), [[.35,.9],[.35,.9]]);
    assert.equal(rails[0].material.color.getHex(), new Color('#8f7565').getHex());
    assert.equal(runout.getObjectByName('road-runout-marks').material.color.getHex(), new Color('#d9c9b8').getHex());
  } finally {
    made.dispose();
  }
});
