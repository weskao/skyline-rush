import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { PAINTS } from '../src/appearance.ts';
import { createOpeningPaint, openingPaintAt, OPENING_PAINT_SHOT } from '../src/cinematic-paint.ts';
import { OPENING } from '../src/cinematic-shots.ts';

function car() {
  const hero = new Object3D();
  const body = new Mesh(undefined, new MeshStandardMaterial({ color: '#f3f6f8', metalness: .55, roughness: .3 }));
  const glb = new Object3D();
  glb.userData.garageModel = true;
  const shell = new Mesh(undefined, new MeshStandardMaterial({ name: 'body_paint', color: '#f3f6f8', metalness: .55, roughness: .3 }));
  const glass = new Mesh(undefined, new MeshStandardMaterial({ name: 'glass', color: '#101418' }));
  glb.add(shell, glass);
  hero.add(body, glb);
  hero.userData.body = body;
  return { hero, paints: [body.material, shell.material], glass: glass.material };
}
const hex = material => `#${material.color.getHexString()}`;

test('the paint beat belongs to the orbit and passes through two finishes before returning to the player\'s own', () => {
  assert.ok(OPENING.some(shot => shot.id === OPENING_PAINT_SHOT));
  assert.equal(openingPaintAt(0), 0);
  assert.equal(openingPaintAt(1), 3, 'own paint again before the match cut on the tail');
  const stages = Array.from({ length: 201 }, (_, i) => openingPaintAt(i / 200));
  for (let i = 1; i < stages.length; i++) {
    assert.ok(stages[i] >= stages[i - 1], 'never steps back');
    assert.ok(stages[i] - stages[i - 1] < .08, 'a reveal across several frames, never a pop');
  }
  for (const held of [1, 2]) assert.ok(stages.filter(stage => stage === held).length > 20, `finish ${held} is held long enough to read`);
});

test('the film paints the real body inside the draw only and restores the player\'s finish', () => {
  const { hero, paints, glass } = car(), paint = createOpeningPaint(hero);
  const own = paints.map(material => [hex(material), material.metalness, material.roughness]);
  const seen = progress => paint.draw(OPENING_PAINT_SHOT, progress, () => paints.map(hex));
  assert.deepEqual(seen(0), own.map(([color]) => color), 'the orbit starts on the equipped paint');
  const first = seen(.34), second = seen(.6);
  assert.deepEqual(first, paints.map(() => `#${new Color(PAINTS.crimson.paint).getHexString()}`));
  assert.deepEqual(second, paints.map(() => `#${new Color(PAINTS.cobalt.paint).getHexString()}`));
  assert.deepEqual(seen(1), own.map(([color]) => color));
  assert.deepEqual(paints.map(material => [hex(material), material.metalness, material.roughness]), own, 'restored after every draw');
  assert.equal(hex(glass), '#101418', 'only paint materials change');
  assert.deepEqual(paint.draw('03-vehicle-reveal', .5, () => paints.map(hex)), own.map(([color]) => color), 'no other shot is repainted');
});

test('a failed draw still returns the player\'s paint, and a late model is picked up', () => {
  const { hero, paints } = car(), paint = createOpeningPaint(hero), own = paints.map(hex);
  assert.throws(() => paint.draw(OPENING_PAINT_SHOT, .34, () => { throw Error('context lost'); }), /context lost/);
  assert.deepEqual(paints.map(hex), own);
  const late = new Object3D(), shell = new Mesh(undefined, new MeshStandardMaterial({ name: 'gt_paint', color: '#ffffff' }));
  late.userData.garageModel = true;
  late.add(shell);
  hero.remove(hero.children[1]);
  hero.add(late);
  assert.equal(paint.draw(OPENING_PAINT_SHOT, .34, () => hex(shell.material)), `#${new Color(PAINTS.crimson.paint).getHexString()}`);
  assert.equal(hex(shell.material), '#ffffff');
});

test('the paint beat allocates nothing per frame', () => {
  const { hero } = car(), paint = createOpeningPaint(hero), submit = () => 0;
  paint.draw(OPENING_PAINT_SHOT, .3, submit);
  const original = Color.prototype.clone;
  Color.prototype.clone = () => { throw Error('allocated a colour in the frame'); };
  try { for (let i = 0; i <= 100; i++) paint.draw(OPENING_PAINT_SHOT, i / 100, submit); } finally { Color.prototype.clone = original; }
});
