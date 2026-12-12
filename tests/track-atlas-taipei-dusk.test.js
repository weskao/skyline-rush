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

test('the riverside warms independently, retains dusk through the finish and respects preset overrides',()=>{
  const weight={value:0},light=new Color('#c3c9c5'), original=light.clone();
  const apply=createTaipeiDusk(weight,light);
  apply('taipei','track',5900,false);
  assert.equal(weight.value,0);
  apply('taipei','track',7210,false);
  assert.ok(weight.value>.3&&weight.value<.75);
  assert.ok(light.r>original.r && light.b<original.b);
  apply('taipei','track',8100,false);
  const full=weight.value;
  assert.ok(full>.82 && full<.95);
  apply('taipei','track',10_010,false);
  assert.ok(weight.value>.62&&weight.value<full);
  apply('taipei','night',8100,false);
  assert.ok(light.equals(original));
  assert.equal(weight.value,0);
  apply('taipei','track',8100,true);
  assert.equal(weight.value,0);
});

test('Taipei gate uses its own soft twilight window without altering another lighting preset',()=>{
  const weight={value:0},light=new Color('#c3c9c5');
  const apply=createTaipeiDusk(weight,light);
  apply('taipei','track',1840,false);
  assert.equal(weight.value,0);
  apply('taipei','track',1930,false);
  assert.ok(weight.value>0&&weight.value<.6);
  apply('taipei','track',2070,false);
  assert.ok(weight.value>.55&&weight.value<.8);
  apply('taipei','track',2560,false);
  assert.ok(weight.value>0&&weight.value<.6);
  apply('taipei','track',2780,false);
  assert.equal(weight.value,0);
  apply('taipei','night',2070,false);
  assert.equal(weight.value,0);
  apply('taipei','track',2070,true);
  assert.equal(weight.value,0);
});

test('the temple market uses a smooth dusk window with no new preset side effects',()=>{
  const weight={value:0},light=new Color('#c3c9c5'), neutral=light.clone();
  const apply=createTaipeiDusk(weight,light);
  apply('taipei','track',4410,false); assert.equal(weight.value,0);
  apply('taipei','track',4660,false); assert.ok(weight.value>.08&&weight.value<.62);
  apply('taipei','track',5085,false); assert.ok(weight.value>.62&&weight.value<.9);
  assert.ok(light.r>neutral.r && light.b<neutral.b);
  apply('taipei','track',5850,false); assert.ok(weight.value>=0&&weight.value<.08);
  apply('taipei','track',5900,false); assert.equal(weight.value,0);
  apply('taipei','night',5085,false); assert.ok(neutral.equals(light));
  apply('taipei','track',5085,true); assert.ok(neutral.equals(light));
});
