import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { createTaipeiDusk } from '../src/taipei-boulevard-dusk.ts';

test('Taipei warms only the default office approach and smoothly restores the unaltered palette', () => {
  const weight={value:0}, sunlight={color:new Color('#c3c9c5')};
  const update=createTaipeiDusk(weight,sunlight.color);
  const original=sunlight.color.clone();
  update('taipei','track',550,false);
  assert.equal(weight.value,1);
  assert.ok(sunlight.color.r>original.r && sunlight.color.b<original.b);
  update('taipei','track',1560,false);
  assert.ok(weight.value>.2&&weight.value<.8);
  update('taipei','track',1840,false);
  assert.equal(weight.value,0);
  assert.ok(sunlight.color.equals(original));
  update('taipei','track',300,false);
  update('taipei','night',300,false);
  assert.ok(sunlight.color.equals(original));
  update('taipei','track',200,true);
  assert.equal(weight.value,0);
  update('taipei','track',300,false);
  sunlight.color.set('#b5c2c1');
  update('alpine','track',300,false);
  assert.equal(weight.value,0);
  assert.ok(sunlight.color.equals(new Color('#b5c2c1')));
});
