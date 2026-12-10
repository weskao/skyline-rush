import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCar, CAR_STYLES } from '../src/car-model.js';

test('photo-matched Roadster has separate satin pearl, smoked glass and dark sill responses',()=>{
  const roadster=makeCar(CAR_STYLES.roadster);
  const paint=roadster.userData.body.material;
  const glass=roadster.children.find(o=>o.geometry===CAR_STYLES.roadster.cabin)?.material;
  assert.equal(paint.color.getHexString(),'e6e9e7');
  assert.ok(paint.roughness>=.23&&paint.roughness<=.27);
  assert.ok(paint.clearcoat>=.72&&paint.clearcoatRoughness>=.13);
  assert.ok(glass.roughness<paint.roughness);
  assert.ok(glass.color.r>glass.color.b && glass.color.r<.025);
  assert.equal(makeCar(CAR_STYLES.nova).userData.body.material.isMeshPhysicalMaterial,undefined);
});
