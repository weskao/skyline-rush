import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial } from 'three';
import { GARAGE_LOADING_LOOK, GARAGE_LOADING_COLORS, garageLoadingColors, createGarageCarShimmer, createGarageLoadingWire } from '../src/garage-car-shimmer.ts';
import { createGarageShimmerGeometry } from '../src/garage-shimmer-car-data.ts';
import { CARS } from '../src/car-catalog.ts';

test('each car uses one indexed, texture-free silhouette geometry', () => {
  for (const { model } of Object.values(CARS)) {
    const shape = createGarageShimmerGeometry(model);
    assert.ok(shape, model);
    assert.ok(shape.index?.count > 30, model);
    assert.equal(shape.index.count % 3, 0);
    assert.ok(Math.max(...shape.index.array) < shape.attributes.position.count, model);
    assert.equal(shape.groups.length, 0);
    assert.equal(shape.attributes.uv, undefined);
    shape.computeBoundingBox();
    assert.ok(shape.boundingBox.min.z < 0 && shape.boundingBox.max.z > 0, model);
    assert.ok(shape.boundingBox.min.x < 0 && shape.boundingBox.max.x > 0, model);
    shape.dispose();
  }
  assert.equal(createGarageShimmerGeometry('pipeline-probe'), undefined);
});

test('shimmer follows the live host and never moves it; rapid switches restore old layers', () => {
  const scenery = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  const actor = new Group(), first = { car: actor };
  const oldBody = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  actor.rotation.y = .83;
  actor.add(oldBody);
  const shimmer = createGarageCarShimmer();
  try {
    assert.ok(shimmer.show(first, 'crimson-gt', 1, true));
    const proxy = actor.getObjectByName('Garage loading silhouette');
    assert.equal(proxy.userData.garageShimmer, 'crimson-gt');
    assert.equal(proxy.parent, actor);
    assert.equal(actor.rotation.y, .83);
    assert.equal(oldBody.layers.mask, 2 ** 31);
    assert.equal(scenery.layers.mask, 1);
    shimmer.show(first, 'crimson-gt', 3, false);
    assert.equal(actor.getObjectByName('Garage loading silhouette'), proxy);
    assert.equal(proxy.material.uniforms.flowEnabled.value, 0);
    const next = { car: new Group() };
    shimmer.show(next, 'riftfin-t2', 4, true);
    assert.equal(oldBody.layers.mask, 1);
    assert.equal(actor.children.length, 1);
    assert.equal(next.car.getObjectByName('Garage loading silhouette'), proxy);
    assert.equal(proxy.userData.garageShimmer, 'riftfin-t2');
    assert.ok(proxy.material.uniforms.lineColor.value.equals(new Color(GARAGE_LOADING_COLORS['riftfin-t2'].lineColor)), 'switching recolours the wire');
    shimmer.release(next);
    assert.equal(next.car.children.length, 0);
  } finally {
    shimmer.dispose();
    oldBody.geometry.dispose(); oldBody.material.dispose();
    scenery.geometry.dispose(); scenery.material.dispose();
  }
});

// Two triangles sharing the edge (0,0,0)-(1,0,1); `lift` bends the second one out of plane.
function hinge(lift) {
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, lift, 1]), 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  shape.computeVertexNormals();
  return shape;
}
// For each triangle, which of its three edges stay drawn (an edge is hidden when its coordinate never reaches 0).
function drawnEdges(wire) {
  const edge = wire.getAttribute('edge'), out = [];
  for (let t = 0; t < edge.count; t += 3) {
    out.push([0, 1, 2].filter(k => [0, 1, 2].some(v => edge.getComponent(t + v, k) === 0)).length);
  }
  return out;
}

test('the loading look lives in one frozen config; the neon green is only the fallback', () => {
  assert.ok(Object.isFrozen(GARAGE_LOADING_LOOK));
  const line = new Color(GARAGE_LOADING_LOOK.lineColor);
  assert.ok(line.g > .8 && line.g > line.r * 2 && line.g > line.b, 'green glow');
  const fill = new Color(GARAGE_LOADING_LOOK.fillColor);
  assert.ok(fill.r + fill.g + fill.b < .2, 'dark body so the lines read');
  assert.deepEqual(garageLoadingColors('pipeline-probe'), { lineColor: GARAGE_LOADING_LOOK.lineColor, fillColor: GARAGE_LOADING_LOOK.fillColor });
  for (const key of ['featureAngleDegrees', 'lineWidthPx', 'contourSpacing', 'scanSeconds', 'holdFraction', 'scanFrontWidth']) {
    assert.ok(GARAGE_LOADING_LOOK[key] > 0, key);
  }
  assert.ok(GARAGE_LOADING_LOOK.holdFraction < 1);
});

test('every selectable car has its own designed loading colours, distinct from the others and the fallback', () => {
  assert.ok(Object.isFrozen(GARAGE_LOADING_COLORS));
  const lines = new Set([GARAGE_LOADING_LOOK.lineColor]);
  for (const { model } of Object.values(CARS)) {
    const look = GARAGE_LOADING_COLORS[model];
    assert.ok(look, `${model} needs an entry in GARAGE_LOADING_COLORS`);
    assert.ok(!lines.has(look.lineColor), `${model} line colour must differ from the other cars and the green fallback`);
    lines.add(look.lineColor);
    const line = new Color(look.lineColor), fill = new Color(look.fillColor);
    assert.ok(Math.max(line.r, line.g, line.b) > .8, `${model} wire glows`);
    assert.ok(fill.r + fill.g + fill.b < .2, `${model} dark body so the lines read`);
  }
});

test('wire lines keep the outline and creases but drop flat triangle seams', () => {
  const flat = createGarageLoadingWire(hinge(0));
  assert.equal(flat.index, null);
  assert.equal(flat.getAttribute('position').count, 6);
  assert.deepEqual(drawnEdges(flat), [2, 2], 'the shared diagonal of a flat quad is hidden');
  const folded = createGarageLoadingWire(hinge(1));
  assert.deepEqual(drawnEdges(folded), [3, 3], 'a sharp crease stays drawn');
  for (const { model } of Object.values(CARS)) {
    const shape = createGarageShimmerGeometry(model);
    const wire = createGarageLoadingWire(shape);
    const drawn = drawnEdges(wire).reduce((a, b) => a + b, 0);
    assert.equal(wire.getAttribute('position').count, shape.index.count, model);
    assert.ok(drawn > 0 && drawn < shape.index.count, model);
    assert.equal(wire.groups.length, 0);
    shape.dispose(); wire.dispose();
  }
});

test('switching shows the selected car as one opaque wire mesh at once; reduced motion is a still, fully drawn car', () => {
  const actor = new Group(), host = { car: actor };
  const shimmer = createGarageCarShimmer();
  try {
    assert.ok(shimmer.show(host, 'cyan-widebody-gt', 10, true));
    const proxy = actor.getObjectByName('Garage loading silhouette');
    assert.equal(actor.children.length, 1, 'a single draw call');
    assert.ok(proxy.geometry.getAttribute('edge'));
    const { uniforms, transparent } = proxy.material;
    assert.equal(transparent, false);
    assert.ok(uniforms.lineColor.value.equals(new Color(GARAGE_LOADING_COLORS['cyan-widebody-gt'].lineColor)));
    assert.ok(uniforms.fillColor.value.equals(new Color(GARAGE_LOADING_COLORS['cyan-widebody-gt'].fillColor)));
    assert.equal(uniforms.time.value, 0, 'the scan starts the moment the car is picked');
    const [from, to] = uniforms.scanRange.value.toArray();
    assert.ok(from < 0 && to > 0 && from < to);
    shimmer.show(host, 'cyan-widebody-gt', 10.5, true);
    assert.equal(uniforms.time.value, .5);
    assert.equal(uniforms.flowEnabled.value, 1);
    shimmer.show(host, 'cyan-widebody-gt', 11, false);
    assert.equal(uniforms.flowEnabled.value, 0);
    assert.match(proxy.material.fragmentShader, /flowEnabled/);
  } finally {
    shimmer.dispose();
  }
});

test('the scan reveal uses ordered smoothstep edges and fades toward the unscanned side', () => {
  const actor = new Group();
  const shimmer = createGarageCarShimmer();
  try {
    assert.ok(shimmer.show({ car: actor }, 'crimson-gt', 1, true));
    const shader = actor.getObjectByName('Garage loading silhouette').material.fragmentShader;
    // GLSL leaves smoothstep undefined when its lower edge is not less than its upper edge.
    assert.match(shader, /revealed\s*=\s*1\.0\s*-\s*smoothstep\(\s*front\s*-\s*scanFrontWidth\s*\*\s*\.5,\s*front\s*\+\s*scanFrontWidth\s*\*\s*\.5,\s*localPoint\.z\s*\)/);
  } finally {
    shimmer.dispose();
  }
});
