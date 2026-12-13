import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultGarageCamera, garagePreset, garageSectionCamera } from '../src/garage-camera.ts';

test('Effects frames the selected vehicle-mounted VFX: rear for exhaust and trails, low side for wheels and body flow', () => {
  const posed = { ...defaultGarageCamera(), zoom: 1.3 };
  for (const effect of [undefined, '', 'thruster', 'nitro-trail', 'launch-flare']) {
    assert.deepEqual(garageSectionCamera('effects', posed, effect), garageSectionCamera('effects', posed), String(effect));
  }
  for (const effect of ['drift-trail', 'airflow']) {
    const low = garageSectionCamera('effects', posed, effect);
    assert.equal(low.angle, 'side');
    assert.equal(low.camera.yaw, garagePreset('side').yaw);
    assert.ok(low.camera.pitch < garagePreset('side').pitch, 'low enough to see the tyres and underbody');
    assert.equal(low.camera.zoom, 1.3);
  }
  assert.deepEqual(garageSectionCamera('paints', posed, 'drift-trail'), garageSectionCamera('paints', posed));
});

test('the Studio re-aims only when the previewed effect changes between rear and low side', async () => {
  const { effectScope } = await import('vue');
  const { followGarageEffect } = await import('../src/garage-effect-camera.ts');
  const { garageEffectFocus, garageSectionView } = await import('../src/garage-view-state.ts');
  const aimed = [];
  let inspecting = true;
  const scope = effectScope();
  scope.run(() => followGarageEffect(() => inspecting, effect => aimed.push(effect)));
  try {
    garageSectionView.value = 'effects';
    garageEffectFocus.value = 'thruster';
    garageEffectFocus.value = 'nitro-trail';
    assert.deepEqual(aimed, [], 'rear to rear keeps a manually adjusted camera');
    garageEffectFocus.value = 'drift-trail';
    garageEffectFocus.value = 'airflow';
    garageEffectFocus.value = 'launch-flare';
    assert.deepEqual(aimed, ['drift-trail', 'launch-flare']);
    inspecting = false;
    garageEffectFocus.value = 'drift-trail';
    assert.equal(aimed.length, 2, 'Garage Home and a closed Garage never move the Studio');
    inspecting = true;
    garageSectionView.value = 'paints';
    assert.equal(garageEffectFocus.value, '', 'a new section starts unfocused');
    garageEffectFocus.value = 'drift-trail';
    assert.equal(aimed.length, 2, 'only the Effects section follows the effect');
  } finally {
    scope.stop();
    garageSectionView.value = 'cars';
    garageEffectFocus.value = '';
  }
});
