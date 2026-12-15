import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultGarageCamera, garagePreset, garageSectionCamera } from '../src/garage-camera.ts';

test('Effects frames the car from the rear on Inspect entry, whatever effect was highlighted', () => {
  const posed = { ...defaultGarageCamera(), zoom: 1.3 };
  const effects = garageSectionCamera('effects', posed);
  assert.equal(effects.angle, 'rear');
  assert.equal(effects.camera.yaw, garagePreset('rear').yaw);
  assert.equal(effects.camera.pitch, garagePreset('rear').pitch);
  assert.equal(effects.camera.zoom, 1.3);
  assert.equal(garageSectionCamera.length, 2, 'no effect argument: an effect never picks the angle');
});

test('an effect tab or card only highlights: Garage and Inspect keep the camera, a new section starts unfocused', async () => {
  const { effectScope, watch } = await import('vue');
  const { followGarageEffect } = await import('../src/garage-effect-camera.ts');
  const { garageEffectFocus, garageSectionView } = await import('../src/garage-view-state.ts');
  assert.equal(followGarageEffect.length, 0, 'nothing to aim');
  const scope = effectScope();
  const seen = [];
  scope.run(() => {
    followGarageEffect();
    watch(garageEffectFocus, value => seen.push(value), { flush: 'sync' });
  });
  try {
    garageSectionView.value = 'effects';
    for (const effect of ['drift-trail', 'thruster', 'airflow', 'launch-flare']) garageEffectFocus.value = effect;
    assert.equal(garageEffectFocus.value, 'launch-flare');
    garageSectionView.value = 'paints';
    assert.equal(garageEffectFocus.value, '', 'a new section starts unfocused');
    assert.deepEqual(seen, ['drift-trail', 'thruster', 'airflow', 'launch-flare', '']);
  } finally {
    scope.stop();
    garageSectionView.value = 'cars';
    garageEffectFocus.value = '';
  }
});
